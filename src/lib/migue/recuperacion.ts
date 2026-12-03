// Recuperación documental híbrida: léxica siempre (BM25 local) y semántica cuando hay embeddings
// y Supabase configurados. Los dos rankings se fusionan con Reciprocal Rank Fusion (RRF).
import "server-only";
import { clientePublico } from "@/lib/supabase/contenidos";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getChunks } from "./chunks";
import type { Intencion } from "./intencion";
import { IndiceBM25 } from "./lexico";
import { embeber, hayEmbeddings } from "./proveedor";
import type { Chunk, Pasaje, TipoChunk } from "./tipos";

let indice: IndiceBM25 | null = null;
const getIndice = () => (indice ??= new IndiceBM25(getChunks().map((c) => ({ titulo: c.titulo, contenido: c.contenido }))));

// Vocabulario de la gente → vocabulario de los documentos. Sólo agrega términos de búsqueda; no cambia la respuesta.
const EXPANSIONES: [RegExp, string][] = [
  [/\b(abrir|poner|habilitar|instalar)\b.*\b(comercio|negocio|local|kiosco|emprendimiento)\b|\bhabilitacion comercial\b/i, "factibilidad uso permitido habilitación actividad comercial documentación presentar circular"],
  [/\b(papeles|documentaci[oó]n|requisitos)\b/i, "documentación presentar requisitos"],
  [/\bfos\b/i, "F.O.S. factor de ocupación del suelo"],
  [/\bfot\b/i, "F.O.T. factor de ocupación total"],
  [/\b(altura|pisos)\b/i, "altura máxima edificación planilla"],
  [/\bplanillas? de edificaci[oó]n\b/i, "planillas disposiciones particulares edificación distrito"],
  [/\b(multa|sanci[oó]n|penalidad)/i, "penalidades"],
  [/\bcochera/i, "estacionamiento"],
];

export const expandirConsulta = (pregunta: string) => EXPANSIONES.reduce((q, [re, extra]) => (re.test(pregunta) ? `${q} ${extra}` : q), pregunta);

// Tipos de fragmento que conviene privilegiar según la intención (multiplicador suave del puntaje).
const PREFERENCIAS: Partial<Record<Intencion["tipo"], TipoChunk[]>> = {
  requisitos_comercio: ["circular"],
  definicion: ["articulo"],
  uso_en_distrito: ["actividad", "hoja_usos", "usos_general", "distrito"],
  edificacion_distrito: ["planilla", "planillas_indice", "distrito", "articulo"],
  articulo: ["articulo"],
  atencion: ["institucional", "circular"],
};

export interface ResultadoRecuperacion {
  pasajes: Pasaje[];
  /** 0 a 1: qué parte de los términos de la pregunta (ponderados por rareza) cubre el mejor fragmento. */
  confianza: number;
  semantica: boolean;
}

/** Sólo búsqueda léxica (determinista, sin red). */
export function buscarLexico(pregunta: string, intencion?: Intencion, limite = 8): { pasajes: Pasaje[]; confianza: number } {
  const chunks = getChunks();
  const preferidos = new Set(intencion ? PREFERENCIAS[intencion.tipo] ?? [] : []);
  const esDefinicion = intencion?.tipo === "definicion";
  // La cobertura se mide con la pregunta original; el ranking, con la consulta expandida.
  const cobertura = new Map(getIndice().buscar(pregunta, 60).map((r) => [r.indice, r.cobertura]));
  const res = getIndice()
    .buscar(expandirConsulta(pregunta), 40)
    .map((r) => {
      const c = chunks[r.indice];
      let factor = preferidos.has(c.tipo) ? 1.35 : 1;
      // Las definiciones viven en los Art. 5.º a 9.º.
      if (esDefinicion && /^art-[5-9](-|$)/.test(c.ref)) factor *= 1.5;
      if (intencion?.distrito && (c.ref === `distrito-${intencion.distrito}` || c.titulo.includes(` ${intencion.distrito}`))) factor *= 1.3;
      return { chunk: c, puntaje: r.puntaje * factor, cob: cobertura.get(r.indice) ?? 0 };
    })
    .sort((a, b) => b.puntaje - a.puntaje);
  const top = res.slice(0, limite);
  return {
    pasajes: top.map((r) => ({ chunk: r.chunk, puntaje: r.puntaje, origen: "lexica" as const, cobertura: r.cob })),
    // La expansión de la consulta puede dejar arriba un fragmento afín pero incompleto: se mira todo el top.
    confianza: top.reduce((m, r) => Math.max(m, r.cob), 0),
  };
}

interface FilaHibrida {
  ref: string;
  titulo: string;
  contenido: string;
  metadata: Record<string, unknown> | null;
  puntaje: number;
}

/** Búsqueda en Supabase (pgvector + texto). Devuelve null si no está disponible o falla: nunca rompe la respuesta. */
async function buscarSemantico(pregunta: string, limite: number): Promise<Chunk[] | null> {
  if (!isSupabaseConfigured() || !hayEmbeddings()) return null;
  try {
    const db = clientePublico();
    if (!db) return null;
    const vectores = await embeber([pregunta]);
    if (!vectores) return null;
    const { data, error } = await db.rpc("buscar_chunks_hibrido", { consulta: pregunta, consulta_embedding: vectores[0], limite });
    if (error || !Array.isArray(data)) return null;
    const locales = new Map(getChunks().map((c) => [c.ref, c]));
    const out: Chunk[] = [];
    for (const fila of data as FilaHibrida[]) {
      // Si el fragmento existe en el índice local se usa esa versión: es la que corresponde al código desplegado.
      const local = locales.get(fila.ref);
      if (local) out.push(local);
      else {
        const m = fila.metadata ?? {};
        const fuente = (m.fuente ?? {}) as Record<string, unknown>;
        // Un fragmento sin fuente completa no se puede citar: se descarta.
        if (typeof m.url !== "string" || typeof fuente.documento !== "string") continue;
        out.push({
          ref: fila.ref,
          titulo: fila.titulo,
          contenido: fila.contenido,
          tipo: (typeof m.tipo === "string" ? m.tipo : "articulo") as TipoChunk,
          url: m.url,
          fuente: { documento: fuente.documento, version: String(fuente.version ?? ""), ubicacion: String(fuente.ubicacion ?? "") },
        });
      }
    }
    return out;
  } catch {
    return null;
  }
}

/** Reciprocal Rank Fusion: puntaje(d) = Σ 1 / (k + posición de d en cada ranking). */
export function fusionarRRF<T>(rankings: T[][], clave: (x: T) => string, k = 60): { item: T; puntaje: number; apariciones: number }[] {
  const acc = new Map<string, { item: T; puntaje: number; apariciones: number }>();
  for (const ranking of rankings) {
    ranking.forEach((item, pos) => {
      const id = clave(item);
      const previo = acc.get(id);
      if (previo) {
        previo.puntaje += 1 / (k + pos + 1);
        previo.apariciones += 1;
      } else acc.set(id, { item, puntaje: 1 / (k + pos + 1), apariciones: 1 });
    });
  }
  return [...acc.values()].sort((a, b) => b.puntaje - a.puntaje);
}

export async function recuperar(pregunta: string, intencion?: Intencion, limite = 8): Promise<ResultadoRecuperacion> {
  const lexico = buscarLexico(pregunta, intencion, limite);
  const semantico = await buscarSemantico(pregunta, limite);
  if (!semantico?.length) return { ...lexico, semantica: false };
  const refsLexicas = new Set(lexico.pasajes.map((p) => p.chunk.ref));
  const refsSemanticas = new Set(semantico.map((c) => c.ref));
  const fusion = fusionarRRF([lexico.pasajes.map((p) => p.chunk), semantico], (c) => c.ref).slice(0, limite);
  return {
    pasajes: fusion.map((f) => ({
      chunk: f.item,
      // Coincidir en los dos rankings vale como cobertura suficiente para citarlo.
      cobertura: f.apariciones > 1 ? 1 : lexico.pasajes.find((p) => p.chunk.ref === f.item.ref)?.cobertura ?? 0,
      puntaje: f.puntaje,
      origen: refsLexicas.has(f.item.ref) && refsSemanticas.has(f.item.ref) ? ("hibrida" as const) : refsLexicas.has(f.item.ref) ? ("lexica" as const) : ("semantica" as const),
    })),
    // Un fragmento que aparece en los dos rankings es una señal fuerte aunque comparta pocas palabras con la pregunta.
    confianza: Math.max(lexico.confianza, fusion.slice(0, 3).some((f) => f.apariciones > 1) ? 0.6 : 0),
    semantica: true,
  };
}
