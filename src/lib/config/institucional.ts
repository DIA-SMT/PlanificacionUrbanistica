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
  direccion: { valor: null, estado: "pendiente" },
  horarios: { valor: null, estado: "pendiente" },
  coordenadas: { valor: null, estado: "pendiente" },
  telefono: { valor: "4-242140", estado: "pendiente", fuente: "Circular N.º 01" },
  email: { valor: "dpuanormativa@gmail.com", estado: "pendiente", fuente: "Circular N.º 01" },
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

export const AVISO_ORIENTATIVO = "La información brindada es orientativa y no sustituye la evaluación técnica ni los procedimientos administrativos correspondientes.";
