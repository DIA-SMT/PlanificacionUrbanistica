// Registro de métricas reales de uso (tabla search_events). Sin Supabase no registra nada:
// el panel muestra "sin datos" en lugar de estadísticas ficticias.
// No se guarda IP ni ningún dato personal: sólo el tipo de evento y el texto buscado.
import "server-only";
import { clientePublico } from "./contenidos";

export interface EventoUso {
  tipo: "visita" | "busqueda" | "consulta_actividad" | "consulta_distrito" | "descarga" | "migue";
  /** Texto buscado o pregunta (se recorta a 200 caracteres). */
  consulta?: string;
  /** Identificador del recurso: código de distrito, id de actividad, id de documento, ruta. */
  referencia?: string;
  sinRespuesta?: boolean;
}

export async function registrarEvento(e: EventoUso): Promise<void> {
  const db = clientePublico();
  if (!db) return;
  try {
    await db.from("search_events").insert({ tipo: e.tipo, consulta: e.consulta?.slice(0, 200) ?? null, referencia: e.referencia ?? null, sin_respuesta: e.sinRespuesta ?? false });
  } catch {
    // las métricas nunca deben romper la navegación pública
  }
}
