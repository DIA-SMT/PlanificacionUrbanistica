// Guardas de autorización del lado del servidor para el panel.
// Toda página y toda Server Action de /admin pasa por acá: la interfaz sólo oculta botones,
// la decisión se toma siempre en el servidor (y la base la vuelve a tomar con RLS y triggers).
import "server-only";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { EstadoAccion } from "@/lib/admin/tipos";
import { crearClienteServidor, getSesion, type ClienteServidor, type Sesion } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { puede, type Permiso } from "./permisos";

/** Para páginas: exige sesión con acceso al panel; si no, redirige al ingreso. */
export async function requerirSesionPanel(): Promise<Sesion> {
  const sesion = await getSesion();
  if (!sesion) redirect("/admin/ingresar");
  // Sin rol asignado el layout del panel muestra el aviso correspondiente.
  if (!puede(sesion.rol, "panel.ver")) redirect("/admin");
  return sesion;
}

/** Para páginas: exige además un permiso (cualquiera de la lista). Sin permiso vuelve al inicio del panel. */
export async function requerirPermisoPagina(permiso: Permiso | Permiso[]): Promise<Sesion> {
  const sesion = await requerirSesionPanel();
  const lista = Array.isArray(permiso) ? permiso : [permiso];
  if (!lista.some((p) => puede(sesion.rol, p))) redirect("/admin?sin_permiso=1");
  return sesion;
}

export type Autorizacion = { ok: true; sesion: Sesion; db: ClienteServidor } | { ok: false; estado: EstadoAccion };

/**
 * Para Server Actions: verifica sesión y permiso (cualquiera de la lista) y devuelve el cliente
 * de base ya asociado a la persona. Nunca lanza: devuelve un estado de error para mostrar en el formulario.
 */
export async function autorizar(permiso: Permiso | Permiso[]): Promise<Autorizacion> {
  if (!isSupabaseConfigured()) return { ok: false, estado: { ok: false, mensaje: "La base de datos no está configurada." } };
  const sesion = await getSesion();
  if (!sesion) return { ok: false, estado: { ok: false, mensaje: "Tu sesión venció. Volvé a ingresar." } };
  const lista = Array.isArray(permiso) ? permiso : [permiso];
  if (!puede(sesion.rol, "panel.ver") || !lista.some((p) => puede(sesion.rol, p))) {
    return { ok: false, estado: { ok: false, mensaje: "No tenés permiso para hacer esta acción." } };
  }
  return { ok: true, sesion, db: await crearClienteServidor() };
}

/** Convierte un error de zod en un estado de formulario con los mensajes por campo. */
export function errorDeValidacion(error: z.ZodError): EstadoAccion {
  const plano = z.flattenError(error);
  const errores: Record<string, string[]> = {};
  for (const [campo, mensajes] of Object.entries(plano.fieldErrors as Record<string, string[] | undefined>)) {
    if (mensajes?.length) errores[campo] = mensajes;
  }
  return { ok: false, mensaje: plano.formErrors[0] ?? "Revisá los campos marcados.", errores };
}

/** Traduce un error de PostgREST/Postgres a un mensaje para la persona, sin exponer detalles internos. */
export function errorDeBase(error: { message?: string; code?: string } | null | undefined, porDefecto = "No se pudo guardar. Probá de nuevo."): EstadoAccion {
  const codigo = error?.code ?? "";
  const mensaje = error?.message ?? "";
  // 42501: permiso insuficiente. Los mensajes en castellano los generan nuestros propios triggers.
  if (codigo === "42501") {
    const propio = /^(No |Sólo |Transición |Todo |El contenido )/.test(mensaje);
    return { ok: false, mensaje: propio ? mensaje : "No tenés permiso para hacer esta acción." };
  }
  if (codigo === "23505") return { ok: false, mensaje: "Ya existe un registro con ese identificador." };
  if (codigo === "23503") return { ok: false, mensaje: "No se puede completar: hay registros relacionados." };
  if (codigo === "23514") return { ok: false, mensaje: "Los datos no cumplen una regla de validación de la base." };
  if (codigo === "PGRST116") return { ok: false, mensaje: "El registro no existe o no tenés permiso para modificarlo." };
  return { ok: false, mensaje: porDefecto };
}

/** Deja constancia en audit_logs de una acción que no es un cambio de fila. Nunca interrumpe la acción principal. */
export async function registrarAuditoria(db: ClienteServidor, accion: string, tabla?: string | null, registroId?: string | null, detalle?: Record<string, unknown>) {
  try {
    await db.rpc("registrar_auditoria", { p_accion: accion, p_tabla: tabla ?? null, p_registro_id: registroId ?? null, p_detalle: detalle ?? null });
  } catch {
    // la auditoría explícita no debe romper la operación; los cambios de fila ya los audita la base
  }
}

/** Lee un campo de texto de un FormData (nunca devuelve un File). */
export const texto = (datos: FormData, campo: string): string => {
  const v = datos.get(campo);
  return typeof v === "string" ? v.trim() : "";
};
