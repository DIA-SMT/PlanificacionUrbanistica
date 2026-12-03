"use server";

// Ingreso, salida y cambio de contraseña del panel. No hay registro público:
// las cuentas las crea quien tiene el permiso usuarios.gestionar.
import { redirect } from "next/navigation";
import { z } from "zod";
import type { EstadoAccion } from "@/lib/admin/tipos";
import { errorDeValidacion, registrarAuditoria, texto } from "@/lib/auth/servidor";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { crearClienteServidor, getSesion } from "@/lib/supabase/server";

const esquemaIngreso = z.object({
  email: z.email("Ingresá un email válido.").max(254),
  clave: z.string().min(1, "Ingresá tu contraseña.").max(200),
});

/** Sólo se aceptan destinos internos del panel (evita redirecciones abiertas). */
function destinoSeguro(valor: string): string {
  return /^\/admin(\/[A-Za-z0-9\-_/]*)?$/.test(valor) && !valor.startsWith("/admin/ingresar") ? valor : "/admin";
}

export async function ingresar(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  if (!isSupabaseConfigured()) return { ok: false, mensaje: "La base de datos no está configurada." };
  const r = esquemaIngreso.safeParse({ email: texto(datos, "email").toLowerCase(), clave: datos.get("clave") });
  if (!r.success) return errorDeValidacion(r.error);

  const db = await crearClienteServidor();
  const { error } = await db.auth.signInWithPassword({ email: r.data.email, password: r.data.clave });
  if (error) {
    // No se distingue entre "no existe" y "contraseña incorrecta" para no revelar qué cuentas existen.
    if (error.status === 429) return { ok: false, mensaje: "Demasiados intentos. Esperá unos minutos y probá de nuevo." };
    if (error.code === "email_not_confirmed") return { ok: false, mensaje: "La cuenta todavía no fue confirmada. Pedile a un administrador que la active." };
    if (error.status && error.status >= 500) return { ok: false, mensaje: "No pudimos conectar con el servicio de ingreso. Probá de nuevo en un momento." };
    return { ok: false, mensaje: "Email o contraseña incorrectos." };
  }

  await registrarAuditoria(db, "ingreso");
  redirect(destinoSeguro(texto(datos, "siguiente")));
}

export async function cerrarSesion(): Promise<void> {
  if (isSupabaseConfigured()) {
    const db = await crearClienteServidor();
    await registrarAuditoria(db, "salida");
    await db.auth.signOut();
  }
  redirect("/admin/ingresar");
}

const esquemaClave = z
  .object({
    actual: z.string().min(1, "Ingresá tu contraseña actual.").max(200),
    nueva: z.string().min(12, "La contraseña nueva tiene que tener al menos 12 caracteres.").max(200),
    repetida: z.string().max(200),
  })
  .refine((d) => d.nueva === d.repetida, { path: ["repetida"], message: "Las contraseñas no coinciden." })
  .refine((d) => d.nueva !== d.actual, { path: ["nueva"], message: "La contraseña nueva tiene que ser distinta de la actual." });

export async function cambiarClave(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const sesion = await getSesion();
  if (!sesion?.usuario.email) return { ok: false, mensaje: "Tu sesión venció. Volvé a ingresar." };
  const r = esquemaClave.safeParse({ actual: datos.get("actual"), nueva: datos.get("nueva"), repetida: datos.get("repetida") });
  if (!r.success) return errorDeValidacion(r.error);

  const db = await crearClienteServidor();
  // Se vuelve a pedir la contraseña actual: una sesión abierta no alcanza para cambiarla.
  const { error: errorActual } = await db.auth.signInWithPassword({ email: sesion.usuario.email, password: r.data.actual });
  if (errorActual) return { ok: false, mensaje: "La contraseña actual no es correcta.", errores: { actual: ["No es correcta."] } };

  const { error } = await db.auth.updateUser({ password: r.data.nueva });
  if (error) return { ok: false, mensaje: error.code === "weak_password" ? "La contraseña nueva es demasiado débil. Usá una más larga y variada." : "No se pudo cambiar la contraseña. Probá de nuevo." };

  await registrarAuditoria(db, "cambio_de_clave", "profiles", sesion.usuario.id);
  return { ok: true, mensaje: "Listo: tu contraseña fue actualizada." };
}

const esquemaNombre = z.object({ nombre: z.string().min(2, "Ingresá tu nombre.").max(120) });

export async function guardarMiNombre(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const sesion = await getSesion();
  if (!sesion) return { ok: false, mensaje: "Tu sesión venció. Volvé a ingresar." };
  const r = esquemaNombre.safeParse({ nombre: texto(datos, "nombre") });
  if (!r.success) return errorDeValidacion(r.error);
  const db = await crearClienteServidor();
  const { error } = await db.from("profiles").update({ nombre: r.data.nombre }).eq("id", sesion.usuario.id);
  if (error) return { ok: false, mensaje: "No se pudo guardar el nombre." };
  const { revalidatePath } = await import("next/cache");
  revalidatePath("/admin", "layout");
  return { ok: true, mensaje: "Nombre actualizado." };
}
