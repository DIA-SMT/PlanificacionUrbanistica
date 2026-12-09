// Datos institucionales por defecto. Sólo contienen lo que figura en los documentos
// entregados o en el pedido de la Dirección; lo demás queda explícitamente pendiente.
// Con Supabase configurado, el panel de administración puede sobrescribir cada campo
// (tabla office_information) sin tocar código.
import { isSupabaseConfigured } from "@/lib/supabase/env";

export interface DatoConfirmable<T> {
  valor: T | null;
  /** "confirmado" sólo cuando la Dirección lo validó desde administración. */
  estado: "confirmado" | "pendiente";
  fuente?: string;
}

export interface InfoInstitucional {
  nombre: string;
  dependencia: string;
  municipio: string;
  diasAtencion: string;
  zona: string;
  direccion: DatoConfirmable<string>;
  horarios: DatoConfirmable<string>;
  coordenadas: DatoConfirmable<{ lat: number; lng: number }>;
  telefono: DatoConfirmable<string>;
  email: DatoConfirmable<string>;
  /** Destinataria de la nota de factibilidad (configurable: cambia con cada gestión). */
  autoridadNota: DatoConfirmable<string>;
  sellado: { organismo: string; direccion: string; fuente: string };
}

export const INFO_POR_DEFECTO: InfoInstitucional = {
  nombre: "Dirección de Planificación Urbanística",
  dependencia: "Secretaría de Obras Públicas",
  municipio: "Municipalidad de San Miguel de Tucumán",
  diasAtencion: "martes y viernes",
  zona: "Zona del Bajo, San Miguel de Tucumán",
  // Dirección y correo: informados por la Dirección el 04/12/2026 (reemplazan al correo de la Circular N.º 01).
  direccion: { valor: "Av. Sáenz Peña 56, 2.º piso (ex Terminal de Ómnibus)", estado: "confirmado", fuente: "la Dirección de Planificación Urbanística" },
  horarios: { valor: null, estado: "pendiente" },
  coordenadas: { valor: null, estado: "pendiente" },
  // La Dirección todavía no tiene teléfono (está en trámite). El número de la Circular N.º 01 no se publica.
  telefono: { valor: null, estado: "pendiente" },
  email: { valor: "smt.dpu@gmail.com", estado: "confirmado", fuente: "la Dirección de Planificación Urbanística" },
  autoridadNota: {
    valor: "Sra. Directora de la Dirección de Planificación Urbanística de la Municipalidad de San Miguel de Tucumán",
    estado: "pendiente",
    fuente: "Circular N.º 01",
  },
  sellado: { organismo: "Dirección de Ingresos Municipales", direccion: "24 de Setiembre N.º 334", fuente: "Circular N.º 01" },
};

/** Devuelve los datos institucionales vigentes (administración → valores por defecto). */
export async function getInfoInstitucional(): Promise<InfoInstitucional> {
  if (!isSupabaseConfigured()) return INFO_POR_DEFECTO;
  try {
    const { leerInfoInstitucional } = await import("@/lib/supabase/contenidos");
    const override = await leerInfoInstitucional();
    return override ? { ...INFO_POR_DEFECTO, ...override } : INFO_POR_DEFECTO;
  } catch {
    return INFO_POR_DEFECTO;
  }
}

/**
 * Enlace "Cómo llegar": con coordenadas confirmadas, indicaciones a ese punto; si no, búsqueda de la dirección
 * confirmada como texto en Google Maps (no se estiman coordenadas). Sin dirección confirmada, null.
 */
export function enlaceComoLlegar(info: InfoInstitucional): string | null {
  const c = info.coordenadas.estado === "confirmado" ? info.coordenadas.valor : null;
  if (c) return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}`;
  const calle = calleParaBuscar(info);
  return calle ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(calle)}` : null;
}

/**
 * Mapa embebido de Google Maps (sin clave de API) con el mismo criterio que "Cómo llegar": el punto
 * confirmado o, si no hay, la dirección confirmada como texto. Sin dirección confirmada, null.
 */
export function mapaEmbebido(info: InfoInstitucional): string | null {
  const c = info.coordenadas.estado === "confirmado" ? info.coordenadas.valor : null;
  const consulta = c ? `${c.lat},${c.lng}` : calleParaBuscar(info);
  return consulta ? `https://www.google.com/maps?q=${encodeURIComponent(consulta)}&z=17&hl=es&output=embed` : null;
}

/** Calle y número de la dirección confirmada, sin piso ni aclaraciones entre paréntesis (lo que entiende el buscador). */
function calleParaBuscar(info: InfoInstitucional): string | null {
  const d = info.direccion.estado === "confirmado" ? info.direccion.valor : null;
  if (!d) return null;
  const calle = d.replace(/\s*\(.*?\)/g, "").replace(/,?\s*\d+\s*\.?º?\s*piso\b.*$/i, "").trim();
  return `${calle}, San Miguel de Tucumán`;
}

export const AVISO_ORIENTATIVO = "La información brindada es orientativa y no sustituye la evaluación técnica ni los procedimientos administrativos correspondientes.";
