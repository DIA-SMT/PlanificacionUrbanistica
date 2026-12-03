// Cliente con la service role key: saltea Row Level Security.
// SÓLO para el servidor y sólo para lo que no se puede hacer con la sesión de la persona
// (alta de usuarios en Supabase Auth). Antes de usarlo, verificá sesión y permiso.
// La clave nunca llega al navegador: este módulo no puede importarse desde un Client Component.
import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseEnv } from "./env";

export const isAdminConfigured = () => {
  const { url, serviceRoleKey } = supabaseEnv();
  return Boolean(url && serviceRoleKey);
};

/** Devuelve null si falta SUPABASE_SERVICE_ROLE_KEY. */
export function clienteAdmin() {
  if (!isAdminConfigured()) return null;
  const { url, serviceRoleKey } = supabaseEnv();
  return createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}
