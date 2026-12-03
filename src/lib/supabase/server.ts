// Cliente Supabase del lado del servidor (Server Components, Server Actions y route handlers).
// Usa las cookies de la sesión: todas las consultas corren con la identidad de la persona
// que inició sesión y por lo tanto respetan Row Level Security.
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { esRol, permisosDe, type Permiso, type Rol } from "@/lib/auth/permisos";
import { isSupabaseConfigured, supabaseEnv } from "./env";

/** Crea un cliente por request. No lo guardes en una variable global. */
export async function crearClienteServidor() {
  const { url, anonKey } = supabaseEnv();
  const almacen = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll(lista) {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // Desde un Server Component no se pueden escribir cookies: el proxy (src/proxy.ts)
          // ya refrescó la sesión antes de llegar acá, así que se puede ignorar.
        }
      },
    },
  });
}

export type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>;

export interface Sesion {
  usuario: { id: string; email: string | null };
  nombre: string | null;
  /** null = la cuenta existe pero todavía no tiene rol (o está desactivada): no entra al panel. */
  rol: Rol | null;
  activo: boolean;
  permisos: readonly Permiso[];
}

/**
 * Usuario autenticado + rol + permisos. Devuelve null si no hay sesión o no hay base configurada.
 * Valida el token contra el servidor de Auth (getUser), no confía en la cookie.
 * Memorizada por request: llamarla desde el layout, la página y la acción no repite consultas.
 */
export const getSesion = cache(async (): Promise<Sesion | null> => {
  if (!isSupabaseConfigured()) return null;
  try {
    const db = await crearClienteServidor();
    const { data, error } = await db.auth.getUser();
    if (error || !data.user) return null;
    const { data: perfil } = await db.from("profiles").select("nombre, rol, activo").eq("id", data.user.id).maybeSingle();
    const activo = perfil?.activo === true;
    const rol = activo && esRol(perfil?.rol) ? (perfil.rol as Rol) : null;
    return {
      usuario: { id: data.user.id, email: data.user.email ?? null },
      nombre: typeof perfil?.nombre === "string" && perfil.nombre.trim() ? perfil.nombre : null,
      rol,
      activo,
      permisos: permisosDe(rol),
    };
  } catch {
    return null;
  }
});
