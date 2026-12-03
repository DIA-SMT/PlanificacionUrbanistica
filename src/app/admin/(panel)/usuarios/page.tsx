import type { Metadata } from "next";
import { Users } from "lucide-react";
import { Campo, Casilla, Formulario } from "@/components/admin/Formulario";
import { Plegable, selector, type ParametrosBusqueda } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, Etiqueta, Paginacion, Tarjeta } from "@/components/admin/ui";
import { Aviso, EmptyState, campo, tarjeta } from "@/components/ui/primitivas";
import { asignarRol, crearUsuario } from "@/lib/admin/acciones/usuarios";
import { formatearFecha } from "@/lib/admin/fechas";
import { leerPagina, rango } from "@/lib/admin/revision";
import { PERMISOS, PERMISOS_POR_ROL, ROLES, ROLES_INFO, esRol, rolesAsignables } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Usuarios y permisos" };

const TAMANO = 20;

interface Perfil {
  id: string;
  email: string | null;
  nombre: string | null;
  rol: string | null;
  activo: boolean;
  creado_el: string;
}

export default async function UsuariosPage({ searchParams }: { searchParams: ParametrosBusqueda }) {
  const sesion = await requerirPermisoPagina("usuarios.gestionar");
  const params = await searchParams;
  const pagina = leerPagina(params.pagina);
  const asignables = rolesAsignables(sesion.rol);
  const altaDisponible = isAdminConfigured();

  const db = await crearClienteServidor();
  const { desde, hasta } = rango(pagina, TAMANO);
  const { data, error, count } = await db.from("profiles").select("id, email, nombre, rol, activo, creado_el", { count: "exact" }).order("creado_el", { ascending: true }).order("id").range(desde, hasta);
  const perfiles = (error ? [] : (data ?? [])) as Perfil[];

  return (
    <>
      <Encabezado
        titulo="Usuarios y permisos"
        descripcion="No hay registro público: las cuentas del panel se crean desde acá. Sin un rol asignado, una cuenta no puede entrar. Todos los cambios quedan en la auditoría."
      />

      <div className="space-y-6">
        <section aria-labelledby="titulo-cuentas" className="space-y-4">
          <h2 id="titulo-cuentas" className="text-lg font-extrabold tracking-[-0.01em] text-ink">
            Cuentas
          </h2>
          {error ? (
            <ErrorDeLectura />
          ) : perfiles.length === 0 ? (
            <EmptyState icon={<Users className="size-6" aria-hidden />} title="No hay cuentas para mostrar" />
          ) : (
            <>
              <ul className="space-y-3">
                {perfiles.map((p) => {
                  const rol = esRol(p.rol) ? p.rol : null;
                  const esPropia = p.id === sesion.usuario.id;
                  // No se puede modificar a alguien cuyo rol actual no podés asignar (un superadministrador, si no lo sos).
                  const modificable = !esPropia && (rol === null || asignables.includes(rol));
                  return (
                    <li key={p.id} className={tarjeta}>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="break-words text-base font-extrabold text-ink">
                            {p.nombre ?? p.email ?? "Sin nombre"}
                            {esPropia && <span className="ml-2 text-sm font-bold text-ink-soft">(vos)</span>}
                          </p>
                          {p.nombre && p.email && <p className="break-all text-sm text-ink-soft">{p.email}</p>}
                          <p className="mt-0.5 text-xs text-ink-soft">Cuenta creada el {formatearFecha(p.creado_el)}</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Etiqueta tono={rol ? "azul" : "pendiente"}>{rol ? ROLES_INFO[rol].nombre : "Sin rol"}</Etiqueta>
                          <Etiqueta tono={p.activo ? "ok" : "neutro"}>{p.activo ? "Activa" : "Desactivada"}</Etiqueta>
                        </div>
                      </div>

                      {esPropia ? (
                        <p className="mt-3 text-sm text-ink-soft">No podés cambiar tu propio rol ni desactivar tu propia cuenta.</p>
                      ) : !modificable ? (
                        <p className="mt-3 text-sm text-ink-soft">Sólo un superadministrador puede modificar a otro superadministrador.</p>
                      ) : (
                        <div className="mt-4">
                          <Plegable titulo="Cambiar rol o estado de la cuenta">
                            <Formulario accion={asignarRol} textoBoton="Guardar">
                              <input type="hidden" name="usuario_id" value={p.id} />
                              <Campo etiqueta="Rol" nombre="rol" ayuda="Sin rol, la cuenta no entra al panel.">
                                <select className={selector} name="rol" defaultValue={rol ?? ""}>
                                  <option value="">Sin rol</option>
                                  {asignables.map((r) => (
                                    <option key={r} value={r}>
                                      {ROLES_INFO[r].nombre}
                                    </option>
                                  ))}
                                </select>
                              </Campo>
                              <Casilla nombre="activo" marcada={p.activo} etiqueta="Cuenta activa" ayuda="Una cuenta desactivada conserva su historial, pero no puede entrar al panel." />
                            </Formulario>
                          </Plegable>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <Paginacion ruta="/admin/usuarios" pagina={pagina} total={count ?? 0} tamano={TAMANO} />
            </>
          )}
        </section>

        <Tarjeta titulo="Nueva cuenta" descripcion="La persona entra con el email y la contraseña inicial que definas acá, y después la cambia desde “Mi cuenta”.">
          {!altaDisponible && (
            <Aviso tipo="advertencia" className="mb-4">
              Para crear cuentas desde el panel falta configurar <code className="font-bold">SUPABASE_SERVICE_ROLE_KEY</code> en el servidor. Mientras tanto, creá la cuenta desde el panel de Supabase (Authentication → Users) y asignale el rol en
              la lista de arriba.
            </Aviso>
          )}
          <Formulario accion={crearUsuario} textoBoton="Crear cuenta" textoPendiente="Creando…" variante="primario" reiniciar>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre y apellido" nombre="nombre">
                <input className={campo} type="text" name="nombre" required minLength={2} maxLength={120} autoComplete="off" />
              </Campo>
              <Campo etiqueta="Email" nombre="email">
                <input className={campo} type="email" name="email" required maxLength={254} autoComplete="off" inputMode="email" />
              </Campo>
              <Campo etiqueta="Rol" nombre="rol">
                <select className={selector} name="rol" defaultValue="" required>
                  <option value="" disabled>
                    Elegí un rol
                  </option>
                  {asignables.map((r) => (
                    <option key={r} value={r}>
                      {ROLES_INFO[r].nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <Campo etiqueta="Contraseña inicial" nombre="clave" ayuda="Mínimo 12 caracteres. Pasásela por un canal seguro: el panel no la envía por correo.">
                <input className={campo} type="password" name="clave" required minLength={12} maxLength={200} autoComplete="new-password" />
              </Campo>
            </div>
          </Formulario>
        </Tarjeta>

        <Tarjeta titulo="Qué puede hacer cada rol" descripcion="La matriz de permisos se define en el código y en la base, y se cambia por migración: desde el panel sólo se asignan roles.">
          <ul className="space-y-3">
            {ROLES.map((r) => (
              <li key={r} className="rounded-2xl bg-canvas p-4">
                <p className="font-extrabold text-ink">{ROLES_INFO[r].nombre}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-ink-soft">{ROLES_INFO[r].descripcion}</p>
                <details className="mt-2">
                  <summary className="cursor-pointer text-sm font-bold text-primary">Ver los {PERMISOS_POR_ROL[r].length} permisos</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-soft">
                    {PERMISOS_POR_ROL[r].map((permiso) => (
                      <li key={permiso}>{PERMISOS[permiso]}</li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
        </Tarjeta>
      </div>
    </>
  );
}
