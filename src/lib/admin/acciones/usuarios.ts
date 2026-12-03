"use server";

// Usuarios y permisos. No hay registro público: las cuentas se crean desde acá.
// El cambio de rol se hace con la sesión de quien administra (no con la service role), así
// la base aplica sus propias reglas (trigger proteger_perfil) y lo deja en la auditoría.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { EstadoAccion } from "@/lib/admin/tipos";
import { ROLES, ROLES_INFO, esRol, rolesAsignables } from "@/lib/auth/permisos";
import { autorizar, errorDeBase, errorDeValidacion, registrarAuditoria, texto } from "@/lib/auth/servidor";
import { clienteAdmin } from "@/lib/supabase/admin";

const esquemaRol = z.object({
  usuario_id: z.uuid("Usuario inválido."),
  rol: z.union([z.enum(ROLES), z.literal("")]),
  activo: z.boolean(),
});

export async function asignarRol(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar("usuarios.gestionar");
  if (!auth.ok) return auth.estado;

  const r = esquemaRol.safeParse({ usuario_id: texto(datos, "usuario_id"), rol: texto(datos, "rol"), activo: datos.get("activo") === "on" });
  if (!r.success) return errorDeValidacion(r.error);
  if (r.data.usuario_id === auth.sesion.usuario.id) return { ok: false, mensaje: "No podés cambiar tu propio rol ni desactivar tu propia cuenta." };

  const { data: actual, error: errorActual } = await auth.db.from("profiles").select("rol, activo, email").eq("id", r.data.usuario_id).maybeSingle();
  if (errorActual) return errorDeBase(errorActual);
  if (!actual) return { ok: false, mensaje: "El usuario no existe." };

  const asignables = rolesAsignables(auth.sesion.rol);
  const nuevoRol = r.data.rol === "" ? null : r.data.rol;
  // Ni tocar a un superadministrador ni otorgar ese rol sin el permiso específico.
  if (esRol(actual.rol) && !asignables.includes(actual.rol)) return { ok: false, mensaje: "Sólo un superadministrador puede modificar a otro superadministrador." };
  if (nuevoRol && !asignables.includes(nuevoRol)) return { ok: false, mensaje: `No podés asignar el rol “${ROLES_INFO[nuevoRol].nombre}”.` };

  const { data, error } = await auth.db.from("profiles").update({ rol: nuevoRol, activo: r.data.activo }).eq("id", r.data.usuario_id).select("id");
  if (error) return errorDeBase(error, "No se pudo actualizar el usuario.");
  if (!data?.length) return { ok: false, mensaje: "No se pudo actualizar el usuario." };

  revalidatePath("/admin/usuarios");
  return { ok: true, mensaje: `${actual.email ?? "Usuario"}: ${nuevoRol ? ROLES_INFO[nuevoRol].nombre : "sin rol"}${r.data.activo ? "" : " (cuenta desactivada)"}.` };
}

const esquemaAlta = z.object({
  email: z.email("Ingresá un email válido.").max(254),
  nombre: z.string().min(2, "Ingresá el nombre de la persona.").max(120),
  rol: z.enum(ROLES, "Elegí un rol."),
  clave: z.string().min(12, "La contraseña inicial tiene que tener al menos 12 caracteres.").max(200),
});

export async function crearUsuario(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar("usuarios.gestionar");
  if (!auth.ok) return auth.estado;

  const r = esquemaAlta.safeParse({ email: texto(datos, "email").toLowerCase(), nombre: texto(datos, "nombre"), rol: texto(datos, "rol"), clave: datos.get("clave") });
  if (!r.success) return errorDeValidacion(r.error);
  if (!rolesAsignables(auth.sesion.rol).includes(r.data.rol)) return { ok: false, mensaje: `No podés asignar el rol “${ROLES_INFO[r.data.rol].nombre}”.` };

  // Crear la cuenta en Supabase Auth requiere la service role (sólo en el servidor).
  const admin = clienteAdmin();
  if (!admin) {
    return { ok: false, mensaje: "Falta configurar SUPABASE_SERVICE_ROLE_KEY en el servidor. Mientras tanto, creá la cuenta desde el panel de Supabase (Authentication → Users) y asignale el rol acá." };
  }

  const { data: alta, error: errorAlta } = await admin.auth.admin.createUser({
    email: r.data.email,
    password: r.data.clave,
    email_confirm: true,
    user_metadata: { nombre: r.data.nombre },
  });
  if (errorAlta || !alta.user) {
    if (errorAlta?.code === "email_exists" || errorAlta?.status === 422) return { ok: false, mensaje: "Ya existe una cuenta con ese email.", errores: { email: ["Ya está registrado."] } };
    if (errorAlta?.code === "weak_password") return { ok: false, mensaje: "La contraseña inicial es demasiado débil.", errores: { clave: ["Demasiado débil."] } };
    return { ok: false, mensaje: "No se pudo crear la cuenta. Probá de nuevo." };
  }

  // El perfil lo crea un trigger; el rol se asigna con la sesión de quien administra.
  const { data, error } = await auth.db.from("profiles").update({ rol: r.data.rol, nombre: r.data.nombre, activo: true }).eq("id", alta.user.id).select("id");
  await registrarAuditoria(auth.db, "alta_de_usuario", "profiles", alta.user.id, { email: r.data.email, rol: r.data.rol });
  revalidatePath("/admin/usuarios");
  if (error || !data?.length) {
    return { ok: false, mensaje: "La cuenta se creó, pero no se pudo asignar el rol. Asignalo desde la lista de usuarios." };
  }
  return { ok: true, mensaje: `Cuenta creada para ${r.data.email} con rol ${ROLES_INFO[r.data.rol].nombre}. Pasale la contraseña inicial por un canal seguro y pedile que la cambie en “Mi cuenta”.` };
}
