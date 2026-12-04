// Lectura pública de contenidos editables desde administración (Supabase).
// Todas las funciones devuelven null / [] si no hay base configurada o si la consulta falla:
// el portal público nunca depende de la base para mostrar la normativa.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { InfoInstitucional } from "@/lib/config/institucional";
import { isSupabaseConfigured, supabaseEnv } from "./env";

/** Cliente anónimo de sólo lectura (respeta Row Level Security: sólo ve contenido publicado). */
export function clientePublico() {
  if (!isSupabaseConfigured()) return null;
  const { url, anonKey } = supabaseEnv();
  return createClient(url, anonKey, { auth: { persistSession: false } });
}

export interface Novedad {
  id: string;
  titulo: string;
  cuerpo: string;
  tipo: "novedad" | "aviso_atencion" | "feriado";
  publicado_el: string;
  vigente_hasta: string | null;
}

export interface PreguntaFrecuente {
  id: string;
  pregunta: string;
  respuesta: string;
  categoria: string | null;
  orden: number;
}

export async function leerInfoInstitucional(): Promise<Partial<InfoInstitucional> | null> {
  const db = clientePublico();
  if (!db) return null;
  const { data, error } = await db.from("office_information").select("clave, valor, estado, fuente").eq("publicado", true);
  if (error || !data) return null;
  const out: Record<string, unknown> = {};
  for (const fila of data) {
    if (["direccion", "horarios", "coordenadas", "telefono", "email", "autoridadNota"].includes(fila.clave)) {
      out[fila.clave] = { valor: fila.valor, estado: fila.estado === "confirmado" ? "confirmado" : "pendiente", ...(fila.fuente ? { fuente: fila.fuente } : {}) };
    }
    else if (["diasAtencion", "zona"].includes(fila.clave) && typeof fila.valor === "string") out[fila.clave] = fila.valor;
  }
  return out as Partial<InfoInstitucional>;
}

export async function leerNovedades(limite = 6): Promise<Novedad[]> {
  const db = clientePublico();
  if (!db) return [];
  const { data } = await db.from("announcements").select("id, titulo, cuerpo, tipo, publicado_el, vigente_hasta").eq("estado", "publicado").order("publicado_el", { ascending: false }).limit(limite);
  return (data as Novedad[] | null) ?? [];
}

export async function leerPreguntasFrecuentesAdmin(): Promise<PreguntaFrecuente[]> {
  const db = clientePublico();
  if (!db) return [];
  const { data } = await db.from("frequently_asked_questions").select("id, pregunta, respuesta, categoria, orden").eq("estado", "publicado").order("orden");
  return (data as PreguntaFrecuente[] | null) ?? [];
}
