import type { Metadata } from "next";
import { Campo, Formulario } from "@/components/admin/Formulario";
import { Encabezado, Etiqueta, Tarjeta } from "@/components/admin/ui";
import { campo } from "@/components/ui/primitivas";
import { cambiarClave, guardarMiNombre } from "@/lib/admin/acciones/sesion";
import { PERMISOS, ROLES_INFO } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";

export const metadata: Metadata = { title: "Mi cuenta" };

export default async function CuentaPage() {
  const sesion = await requerirPermisoPagina("panel.ver");
  const rol = sesion.rol ? ROLES_INFO[sesion.rol] : null;

  return (
    <>
      <Encabezado titulo="Mi cuenta" descripcion="Tus datos en el panel, tu rol y tu contraseña." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta titulo="Mis datos">
          <dl className="mb-5 space-y-3 text-sm">
            <div>
              <dt className="font-bold text-ink">Email</dt>
              <dd className="break-all text-ink-soft">{sesion.usuario.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-bold text-ink">Rol</dt>
              <dd className="mt-1">
                <Etiqueta tono="azul">{rol?.nombre ?? "Sin rol"}</Etiqueta>
                {rol && <p className="mt-1.5 leading-relaxed text-ink-soft">{rol.descripcion}</p>}
              </dd>
            </div>
          </dl>
          <Formulario accion={guardarMiNombre} textoBoton="Guardar nombre">
            <Campo etiqueta="Nombre y apellido" nombre="nombre" ayuda="Es el nombre que ve el resto del equipo. El email y el rol los cambia quien administra los usuarios.">
              <input className={campo} type="text" name="nombre" required minLength={2} maxLength={120} autoComplete="name" defaultValue={sesion.nombre ?? ""} />
            </Campo>
          </Formulario>
        </Tarjeta>

        <Tarjeta titulo="Cambiar contraseña" descripcion="Te pedimos la contraseña actual aunque tengas la sesión abierta. El cambio queda registrado en la auditoría (no la contraseña).">
          <Formulario accion={cambiarClave} textoBoton="Cambiar contraseña" textoPendiente="Cambiando…" reiniciar>
            {/* Ayuda a los gestores de contraseñas a asociar el cambio con la cuenta. */}
            <input type="text" name="username" autoComplete="username" defaultValue={sesion.usuario.email ?? ""} readOnly hidden />
            <Campo etiqueta="Contraseña actual" nombre="actual">
              <input className={campo} type="password" name="actual" required maxLength={200} autoComplete="current-password" />
            </Campo>
            <Campo etiqueta="Contraseña nueva" nombre="nueva" ayuda="Mínimo 12 caracteres.">
              <input className={campo} type="password" name="nueva" required minLength={12} maxLength={200} autoComplete="new-password" />
            </Campo>
            <Campo etiqueta="Repetí la contraseña nueva" nombre="repetida">
              <input className={campo} type="password" name="repetida" required minLength={12} maxLength={200} autoComplete="new-password" />
            </Campo>
          </Formulario>
        </Tarjeta>

        <Tarjeta titulo="Qué podés hacer" descripcion="Permisos que te da tu rol. Si necesitás otro, pedíselo a quien administra los usuarios." className="lg:col-span-2">
          {sesion.permisos.length === 0 ? (
            <p className="text-sm text-ink-soft">Tu cuenta no tiene permisos asignados.</p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {sesion.permisos.map((p) => (
                <li key={p} className="rounded-2xl bg-canvas px-4 py-3 text-sm leading-relaxed text-ink">
                  {PERMISOS[p]}
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  );
}
