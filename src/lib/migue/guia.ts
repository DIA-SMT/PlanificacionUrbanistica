// Guía de uso del portal para Migue: elige qué secciones explicar según la pregunta y la página actual.
import "server-only";
import { chunksGuia, entradaDeRuta } from "./guia-portal.mjs";
import type { Intencion } from "./intencion";
import { IndiceBM25 } from "./lexico";
import type { Chunk, Registro } from "./tipos";

let cache: { chunks: Chunk[]; indice: IndiceBM25 } | null = null;
function base() {
  if (!cache) {
    const chunks = chunksGuia() as Chunk[];
    cache = { chunks, indice: new IndiceBM25(chunks.map((c) => ({ titulo: c.titulo, contenido: c.contenido }))) };
  }
  return cache;
}

/** Fragmento de la guía de la página en la que está la persona (si es una página pública conocida). */
export function chunkDePagina(pagina?: string): Chunk | undefined {
  const entrada = pagina ? entradaDeRuta(pagina) : undefined;
  return entrada ? base().chunks.find((c) => c.ref === `guia-${entrada.id}`) : undefined;
}

// Las palabras clave sólo sirven para encontrar la sección: no se muestran ni se le pasan al modelo.
const sinClaves = (contenido: string) => contenido.replace(/\n?Palabras clave:[^\n]*$/, "");
const aRegistro = (c: Chunk): Registro => {
  const contenido = sinClaves(c.contenido);
  // En la respuesta sin modelo, cada paso numerado ("1. … 2. …") va en su propia línea.
  const legible = contenido.replace(/:? (\d)\. /g, (m, n: string) => `${m.startsWith(":") ? ":" : ""}\n${n}. `);
  return { ...c, contenido, resumen: `${c.fuente.ubicacion}.\n${legible}` };
};

/**
 * Secciones a explicar (como mucho dos):
 *  - "esta sección" / "acá" → sólo la página actual;
 *  - si no, las que mejor coinciden con la pregunta; sin coincidencias, la página actual.
 */
export function registrosGuia(consulta: string, intencion: Intencion, pagina?: string): Registro[] {
  const { chunks, indice } = base();
  const actual = chunkDePagina(pagina);
  const encontrados = indice
    .buscar(consulta, 4)
    .filter((r) => r.puntaje > 0 && r.cobertura >= 0.3)
    .map((r) => chunks[r.indice]);
  let elegidos: Chunk[];
  if (intencion.paginaActual && actual) elegidos = [actual];
  else elegidos = encontrados.slice(0, 2);
  if (!elegidos.length && actual) elegidos = [actual];
  return elegidos.map(aRegistro);
}
