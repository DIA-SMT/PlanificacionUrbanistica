// Fragmentos indexables de Migue, construidos una sola vez por proceso a partir de @/lib/data.
import "server-only";
import { circular, codigo, distritos, hojasEdificacion, usos } from "@/lib/data";
import { DOCUMENTOS } from "@/lib/data/fuentes";
import { INFO_POR_DEFECTO, type InfoInstitucional } from "@/lib/config/institucional";
import { construirChunks, FUENTES_BASE } from "./chunks-base.mjs";
import { chunksGuia } from "./guia-portal.mjs";
import type { Chunk, FuentesBase } from "./tipos";

/** Metadatos de documentos tomados de la lista oficial de fuentes (con respaldo si cambia algún id). */
export function fuentesBase(): FuentesBase {
  const cod = DOCUMENTOS.find((d) => d.id === "codigo-2017");
  const cir = DOCUMENTOS.find((d) => d.id === "circular-01");
  return {
    codigo: cod ? { titulo: cod.titulo, version: cod.version } : FUENTES_BASE.codigo,
    circular: cir ? { titulo: cir.titulo, version: cir.version } : FUENTES_BASE.circular,
  };
}

export const REF_INSTITUCIONAL = "institucional";

const pendiente = (estado: "confirmado" | "pendiente") => (estado === "confirmado" ? "" : " (dato pendiente de confirmación por la Dirección)");

/** Texto de los datos de atención. Lo que la Dirección no confirmó se informa como pendiente, nunca se completa. */
export function textoInstitucional(info: InfoInstitucional): string {
  const l: string[] = [
    `${info.nombre} — ${info.dependencia}, ${info.municipio}.`,
    `Días de atención presencial: ${info.diasAtencion}.`,
    `Zona: ${info.zona}.`,
    info.direccion.valor && info.direccion.estado === "confirmado" ? `Dirección: ${info.direccion.valor}.` : "Dirección exacta: pendiente de confirmación por la Dirección.",
    info.horarios.valor && info.horarios.estado === "confirmado" ? `Horarios: ${info.horarios.valor}.` : "Horarios de atención: pendientes de confirmación por la Dirección.",
  ];
  if (info.telefono.valor) l.push(`Teléfono: ${info.telefono.valor}${pendiente(info.telefono.estado)}${info.telefono.fuente ? ` — fuente: ${info.telefono.fuente}` : ""}.`);
  if (info.email.valor) l.push(`Correo electrónico: ${info.email.valor}${pendiente(info.email.estado)}${info.email.fuente ? ` — fuente: ${info.email.fuente}` : ""}.`);
  return l.join("\n");
}

/** Chunk de datos institucionales. El contenido se arma con los datos vigentes en cada consulta. */
export function chunkInstitucional(info: InfoInstitucional = INFO_POR_DEFECTO): Chunk {
  return {
    ref: REF_INSTITUCIONAL,
    titulo: `Atención presencial y contacto — ${info.nombre}`,
    contenido: textoInstitucional(info),
    tipo: "institucional",
    url: "/contacto",
    fuente: { documento: "Datos institucionales del portal", version: "Configuración vigente del portal", ubicacion: "Contacto y atención" },
  };
}

let cache: Chunk[] | null = null;

/** Todos los chunks (cacheados en el módulo). El institucional usa los valores por defecto como texto indexable. */
export function getChunks(): Chunk[] {
  if (!cache) {
    const base = construirChunks({ usos, codigo, hojasEdificacion, distritos, circular, autoridadNota: INFO_POR_DEFECTO.autoridadNota.valor }, fuentesBase());
    const inst = chunkInstitucional();
    // Palabras con las que la gente pregunta por la oficina, para que la búsqueda léxica la encuentre.
    inst.contenido += "\nConsultas: dónde queda la oficina, dónde funciona, cómo llegar, ubicación, horario de atención, teléfono, correo, mail, contacto, turnos.";
    // La guía de uso del portal también se indexa: "¿dónde descargo las planillas?" la encuentra sin regla especial.
    cache = [...base, ...(chunksGuia() as Chunk[]), inst];
  }
  return cache;
}

export const getChunk = (ref: string): Chunk | undefined => getChunks().find((c) => c.ref === ref);
