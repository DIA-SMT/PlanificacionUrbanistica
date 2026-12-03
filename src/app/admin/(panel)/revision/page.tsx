import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { Casilla, Formulario } from "@/components/admin/Formulario";
import { AccionesFlujo, FiltroEstados, leerEstado, unParametro, type ParametrosBusqueda } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, EstadoFlujo, Paginacion, Tarjeta, tabla } from "@/components/admin/ui";
import { Aviso, EmptyState } from "@/components/ui/primitivas";
import { transicionarLote } from "@/lib/admin/acciones/revision";
import { formatearFechaHora } from "@/lib/admin/fechas";
import { CLAVES_REVISION, TAMANO_PAGINA, TIPOS_REVISION, esClaveRevision, leerPagina, rango, type ClaveRevision, type Fila, type TipoRevision } from "@/lib/admin/revision";
import { ESTADOS_ETIQUETA, esEstado, transicionesDisponibles } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import type { EstadoContenido } from "@/lib/data/types";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Revisión y publicación" };

type Totales = Partial<Record<EstadoContenido, number>>;

export default async function RevisionPage({ searchParams }: { searchParams: ParametrosBusqueda }) {
  const sesion = await requerirPermisoPagina("contenido.ver_no_publicado");
  const params = await searchParams;
  const pedido = unParametro(params.tipo);
  const clave: ClaveRevision = esClaveRevision(pedido) ? pedido : "distritos";
  const tipo: TipoRevision = TIPOS_REVISION[clave];
  const estado = leerEstado(params.estado);
  const pagina = leerPagina(params.pagina);

  const db = await crearClienteServidor();

  // Totales por tipo y estado (función SQL resumen_estados). Si falla, la pantalla sigue sin contadores.
  const { data: resumen, error: errorResumen } = await db.rpc("resumen_estados");
  const totales: Partial<Record<ClaveRevision, Totales>> = {};
  if (!errorResumen && Array.isArray(resumen)) {
    for (const r of resumen as { tipo: string; estado: string; total: number }[]) {
      if (!esClaveRevision(r.tipo) || !esEstado(r.estado)) continue;
      (totales[r.tipo] ??= {})[r.estado] = Number(r.total) || 0;
    }
  }

  const { desde, hasta } = rango(pagina);
  let consulta = db.from(tipo.tabla).select(tipo.seleccion, { count: "exact" });
  if (tipo.filtro) consulta = tipo.filtro.operador === "eq" ? consulta.eq(tipo.filtro.columna, tipo.filtro.valor) : consulta.neq(tipo.filtro.columna, tipo.filtro.valor);
  if (estado) consulta = consulta.eq("estado", estado);
  const { data, error, count } = await consulta.order(tipo.orden.columna, { ascending: tipo.orden.ascendente }).order("id", { ascending: true }).range(desde, hasta);
  const filas = (error ? [] : (data ?? [])) as unknown as Fila[];
  const total = count ?? 0;

  const enLote = estado ? transicionesDisponibles(sesion.rol, tipo.familia, estado) : [];

  return (
    <>
      <Encabezado
        titulo="Revisión y publicación"
        descripcion={
          <>
            Todo el contenido digitalizado pasa por el mismo camino: borrador, pendiente de revisión, validado y publicado. Nada llega al portal sin validación previa. Los botones que ves dependen de tu rol.
          </>
        }
      />

      <nav aria-label="Tipo de contenido" className="mb-5 flex flex-wrap gap-1.5">
        {CLAVES_REVISION.map((c) => {
          const pendientes = totales[c]?.pendiente_revision ?? 0;
          const activo = c === clave;
          return (
            <Link
              key={c}
              href={`/admin/revision?tipo=${c}`}
              aria-current={activo ? "page" : undefined}
              className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition ${activo ? "bg-tono-azul text-tono-azul-fg ring-1 ring-primary/30" : "border border-line bg-white text-ink hover:border-primary/40"}`}
            >
              {TIPOS_REVISION[c].etiqueta}
              {pendientes > 0 && (
                <span className="rounded-full bg-ejecucion-bg px-2 py-0.5 text-xs font-extrabold text-ejecucion tabular-nums" title="Pendientes de revisión">
                  {pendientes.toLocaleString("es-AR")}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-5">
        <Tarjeta titulo={tipo.etiqueta} descripcion={tipo.descripcion}>
          <FiltroEstados ruta="/admin/revision" parametros={{ tipo: clave }} actual={estado} totales={errorResumen ? undefined : (totales[clave] ?? {})} />

          <div className="mt-5">
            {error ? (
              <ErrorDeLectura />
            ) : filas.length === 0 ? (
              <EmptyState icon={<ClipboardCheck className="size-6" aria-hidden />} title={estado ? `No hay registros en “${ESTADOS_ETIQUETA[estado]}”` : "Todavía no hay registros de este tipo"}>
                {estado ? "Probá con otro estado o quitá el filtro." : "Los datos digitalizados se cargan en la base con el script de carga inicial (node scripts/seed-supabase.mjs)."}
              </EmptyState>
            ) : (
              <>
                <div className={tabla.envoltorio}>
                  <table className={tabla.tabla}>
                    <thead>
                      <tr>
                        <th scope="col" className={tabla.th}>
                          Registro
                        </th>
                        <th scope="col" className={tabla.th}>
                          Estado
                        </th>
                        <th scope="col" className={tabla.th}>
                          Última modificación
                        </th>
                        <th scope="col" className={tabla.th}>
                          Acciones
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filas.map((f) => {
                        const id = String(f.id);
                        const estadoFila = esEstado(f.estado) ? f.estado : null;
                        const detalle = tipo.detalle(f);
                        return (
                          <tr key={id}>
                            <td className={tabla.td}>
                              <p className="font-bold text-ink">{tipo.titulo(f) || "—"}</p>
                              {detalle && <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{detalle}</p>}
                            </td>
                            <td className={tabla.td}>
                              {estadoFila ? <EstadoFlujo estado={estadoFila} /> : "—"}
                              {typeof f.validado_el === "string" && <p className="mt-1.5 text-xs text-ink-soft">Validado: {formatearFechaHora(f.validado_el)}</p>}
                              {typeof f.publicado_el === "string" && <p className="mt-0.5 text-xs text-ink-soft">Publicado: {formatearFechaHora(f.publicado_el)}</p>}
                            </td>
                            <td className={`${tabla.td} whitespace-nowrap text-ink-soft`}>{formatearFechaHora(typeof f.actualizado_el === "string" ? f.actualizado_el : null)}</td>
                            <td className={tabla.td}>
                              {estadoFila ? (
                                transicionesDisponibles(sesion.rol, tipo.familia, estadoFila).length > 0 ? (
                                  <AccionesFlujo rol={sesion.rol} tipo={clave} familia={tipo.familia} id={id} estado={estadoFila} />
                                ) : (
                                  <span className="text-xs text-ink-soft">Sin acciones para tu rol</span>
                                )
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Paginacion ruta="/admin/revision" parametros={{ tipo: clave, estado: estado ?? undefined }} pagina={pagina} total={total} tamano={TAMANO_PAGINA} />
              </>
            )}
          </div>
        </Tarjeta>

        {estado && enLote.length > 0 && total > 0 && !error && (
          <Tarjeta
            titulo="Cambio en lote"
            descripcion={
              <>
                Aplica el cambio a <strong className="text-ink">los {total.toLocaleString("es-AR")} registros</strong> de “{tipo.etiqueta}” que hoy están en “{ESTADOS_ETIQUETA[estado]}”, no sólo a los de esta página. Queda asentado en la
                auditoría.
              </>
            }
          >
            {tipo.cascada === "hoja_usos" && (
              <Aviso className="mb-4">Cada hoja de usos cambia de estado junto con todas sus actividades y celdas.</Aviso>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              {enLote.map((t) => (
                <div key={t.a} className="rounded-2xl bg-canvas p-4">
                  <p className="mb-3 text-sm font-bold text-ink">
                    {t.etiqueta}: pasar todo a “{ESTADOS_ETIQUETA[t.a]}”
                  </p>
                  <Formulario accion={transicionarLote} textoBoton={`${t.etiqueta} (todos)`} textoPendiente="Aplicando…" variante="secundario">
                    <input type="hidden" name="tipo" value={clave} />
                    <input type="hidden" name="de" value={t.de} />
                    <input type="hidden" name="a" value={t.a} />
                    <Casilla nombre="confirmo" requerida etiqueta={`Revisé los registros y confirmo el cambio a “${ESTADOS_ETIQUETA[t.a]}”`} />
                  </Formulario>
                </div>
              ))}
            </div>
          </Tarjeta>
        )}
      </div>
    </>
  );
}
