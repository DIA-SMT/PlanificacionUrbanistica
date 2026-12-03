import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import { selector, unParametro, type ParametrosBusqueda } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, Etiqueta, Paginacion, Tarjeta, tabla } from "@/components/admin/ui";
import { EmptyState, btn, campo } from "@/components/ui/primitivas";
import { formatearFechaHora } from "@/lib/admin/fechas";
import { leerPagina, rango } from "@/lib/admin/revision";
import { ROLES_INFO, esRol } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Auditoría" };

const TAMANO = 30;

interface Registro {
  id: number;
  usuario_email: string | null;
  rol: string | null;
  accion: string;
  tabla: string | null;
  registro_id: string | null;
  antes: Record<string, unknown> | null;
  despues: Record<string, unknown> | null;
  detalle: Record<string, unknown> | null;
  creado_el: string;
}

const ACCIONES = {
  INSERT: "Alta",
  UPDATE: "Modificación",
  DELETE: "Baja",
  app: "Acciones del panel",
} as const;
type FiltroAccion = keyof typeof ACCIONES;
const esFiltroAccion = (v: string): v is FiltroAccion => Object.hasOwn(ACCIONES, v);

/** Rótulo legible de la acción: las de la base son INSERT/UPDATE/DELETE; las del panel llevan el prefijo "app:". */
function rotuloAccion(accion: string): { texto: string; tono: "ok" | "pendiente" | "azul" | "neutro" } {
  if (accion === "INSERT") return { texto: "Alta", tono: "ok" };
  if (accion === "UPDATE") return { texto: "Modificación", tono: "azul" };
  if (accion === "DELETE") return { texto: "Baja", tono: "pendiente" };
  return { texto: accion.replace(/^app:/, "").replaceAll("_", " "), tono: "neutro" };
}

const comoTexto = (v: unknown): string => {
  if (v === null || v === undefined) return "—";
  if (typeof v === "string") return v.length > 300 ? `${v.slice(0, 300)}…` : v;
  const s = JSON.stringify(v);
  return s.length > 300 ? `${s.slice(0, 300)}…` : s;
};

function Cambios({ r }: { r: Registro }) {
  const claves = [...new Set([...Object.keys(r.antes ?? {}), ...Object.keys(r.despues ?? {})])].sort();
  const estadoAntes = r.antes?.estado;
  const estadoDespues = r.despues?.estado;
  return (
    <>
      {r.accion === "UPDATE" && typeof estadoAntes === "string" && typeof estadoDespues === "string" && (
        <p className="text-xs font-bold text-ink">
          Estado: {estadoAntes} → {estadoDespues}
        </p>
      )}
      {r.detalle && <p className="break-words text-xs text-ink-soft">{comoTexto(r.detalle)}</p>}
      {claves.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs font-bold text-primary">
            {r.accion === "UPDATE" ? `Ver ${claves.length} ${claves.length === 1 ? "campo modificado" : "campos modificados"}` : "Ver el registro"}
          </summary>
          <dl className="mt-2 max-w-md space-y-1.5 text-xs">
            {claves.map((k) => (
              <div key={k} className="rounded-xl bg-canvas px-3 py-2">
                <dt className="font-bold text-ink">{k}</dt>
                <dd className="break-words text-ink-soft">
                  {r.accion === "UPDATE" ? (
                    <>
                      {comoTexto(r.antes?.[k])} → {comoTexto(r.despues?.[k])}
                    </>
                  ) : (
                    comoTexto((r.despues ?? r.antes)?.[k])
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      {!r.detalle && claves.length === 0 && <span className="text-xs text-ink-soft">—</span>}
    </>
  );
}

export default async function AuditoriaPage({ searchParams }: { searchParams: ParametrosBusqueda }) {
  await requerirPermisoPagina("auditoria.ver");
  const params = await searchParams;
  const pagina = leerPagina(params.pagina);
  const tablaPedida = unParametro(params.tabla).trim().toLowerCase();
  const filtroTabla = /^[a-z_]{1,80}$/.test(tablaPedida) ? tablaPedida : "";
  const accionPedida = unParametro(params.accion);
  const filtroAccion = esFiltroAccion(accionPedida) ? accionPedida : "";

  const db = await crearClienteServidor();
  const { desde, hasta } = rango(pagina, TAMANO);
  let consulta = db.from("audit_logs").select("id, usuario_email, rol, accion, tabla, registro_id, antes, despues, detalle, creado_el", { count: "exact" });
  if (filtroTabla) consulta = consulta.eq("tabla", filtroTabla);
  if (filtroAccion === "app") consulta = consulta.like("accion", "app:%");
  else if (filtroAccion) consulta = consulta.eq("accion", filtroAccion);
  const { data, error, count } = await consulta.order("creado_el", { ascending: false }).order("id", { ascending: false }).range(desde, hasta);
  const registros = (error ? [] : (data ?? [])) as Registro[];
  const hayFiltros = Boolean(filtroTabla || filtroAccion);

  return (
    <>
      <Encabezado
        titulo="Auditoría"
        descripcion="Quién hizo qué y cuándo. La base registra sola cada alta, modificación y baja hecha por una persona; el panel suma los ingresos, las cargas de archivos y los cambios en lote. El registro no se puede editar."
      />

      <Tarjeta>
        <form method="get" action="/admin/auditoria" className="mb-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-ink">Acción</span>
            <select className={selector} name="accion" defaultValue={filtroAccion}>
              <option value="">Todas</option>
              {Object.entries(ACCIONES).map(([valor, etiqueta]) => (
                <option key={valor} value={valor}>
                  {etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-ink">Tabla</span>
            <input className={campo} type="text" name="tabla" defaultValue={filtroTabla} placeholder="Por ejemplo: districts" maxLength={80} autoCapitalize="none" spellCheck={false} />
          </label>
          <div className="flex gap-2">
            <button type="submit" className={btn.azul}>
              Filtrar
            </button>
            {hayFiltros && (
              <Link href="/admin/auditoria" className={btn.neutro}>
                Quitar filtros
              </Link>
            )}
          </div>
        </form>

        {error ? (
          <ErrorDeLectura />
        ) : registros.length === 0 ? (
          <EmptyState icon={<History className="size-6" aria-hidden />} title={hayFiltros ? "Ningún registro coincide con esos filtros" : "Todavía no hay registros de auditoría"}>
            {hayFiltros ? "Probá con otros filtros." : "Se van a ir sumando solos a medida que el equipo use el panel."}
          </EmptyState>
        ) : (
          <>
            <div className={tabla.envoltorio}>
              <table className={tabla.tabla}>
                <thead>
                  <tr>
                    <th scope="col" className={tabla.th}>
                      Fecha
                    </th>
                    <th scope="col" className={tabla.th}>
                      Quién
                    </th>
                    <th scope="col" className={tabla.th}>
                      Acción
                    </th>
                    <th scope="col" className={tabla.th}>
                      Sobre qué
                    </th>
                    <th scope="col" className={tabla.th}>
                      Detalle
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {registros.map((r) => {
                    const accion = rotuloAccion(r.accion);
                    return (
                      <tr key={r.id}>
                        <td className={`${tabla.td} whitespace-nowrap text-ink-soft`}>{formatearFechaHora(r.creado_el)}</td>
                        <td className={tabla.td}>
                          <p className="break-all font-bold text-ink">{r.usuario_email ?? "—"}</p>
                          {r.rol && <p className="text-xs text-ink-soft">{esRol(r.rol) ? ROLES_INFO[r.rol].nombre : r.rol}</p>}
                        </td>
                        <td className={tabla.td}>
                          <Etiqueta tono={accion.tono}>{accion.texto}</Etiqueta>
                        </td>
                        <td className={tabla.td}>
                          {r.tabla ? (
                            <>
                              <p className="font-bold text-ink">{r.tabla}</p>
                              {r.registro_id && <p className="break-all text-xs text-ink-soft">{r.registro_id}</p>}
                            </>
                          ) : (
                            <span className="text-ink-soft">—</span>
                          )}
                        </td>
                        <td className={tabla.td}>
                          <Cambios r={r} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginacion
              ruta="/admin/auditoria"
              parametros={{ accion: filtroAccion || undefined, tabla: filtroTabla || undefined }}
              pagina={pagina}
              total={count ?? 0}
              tamano={TAMANO}
            />
          </>
        )}
      </Tarjeta>
    </>
  );
}
