// Tipos compartidos de Migue Urbanístico (asistente institucional con RAG).

export type TipoChunk = "articulo" | "ordenanza" | "actividad" | "hoja_usos" | "usos_general" | "planilla" | "planillas_indice" | "distrito" | "circular" | "institucional" | "calle" | "guia";

export interface FuenteChunk {
  /** Título del documento institucional de origen. */
  documento: string;
  /** Versión o fecha del documento, tal como la informa la Dirección. */
  version: string;
  /** Artículo, hoja o diapositiva dentro del documento. */
  ubicacion: string;
}

/** Fragmento indexable: unidad mínima que Migue puede citar. */
export interface Chunk {
  ref: string;
  titulo: string;
  contenido: string;
  tipo: TipoChunk;
  url: string;
  fuente: FuenteChunk;
}

/** Registro estructurado: un chunk armado a medida de la pregunta, con un resumen de plantilla. */
export interface Registro extends Chunk {
  /** Texto determinista (plantilla) que se muestra en modo extractivo. */
  resumen: string;
  /** El dato exige confirmación o evaluación del personal de la Dirección. */
  requiereDireccion?: boolean;
}

export interface Pasaje {
  chunk: Chunk;
  puntaje: number;
  origen: "lexica" | "semantica" | "hibrida";
  /** Fracción de los términos de la pregunta presentes en el fragmento (0 a 1). Sólo en resultados léxicos. */
  cobertura?: number;
}

export interface FuenteCitada {
  n: number;
  titulo: string;
  documento: string;
  ubicacion: string;
  version: string;
  url: string;
}

export interface RespuestaMigue {
  respuesta: string;
  fuentes: FuenteCitada[];
  /** "conversacional": saludo o charla, sin afirmaciones normativas (no lleva fuentes). */
  modo: "generativo" | "extractivo" | "conversacional";
  derivar: boolean;
  aviso: string;
}

export interface TurnoHistorial {
  rol: "usuario" | "migue";
  texto: string;
}

/** Metadatos mínimos de los documentos fuente que necesita el armado de chunks. */
export interface FuentesBase {
  codigo: { titulo: string; version: string };
  circular: { titulo: string; version: string };
}
