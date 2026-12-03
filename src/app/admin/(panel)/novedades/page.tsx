import type { Metadata } from "next";
import { Megaphone } from "lucide-react";
import { BotonAccion, Campo, Formulario } from "@/components/admin/Formulario";
import { AccionesFlujo, FiltroEstados, Plegable, leerEstado, selector, type ParametrosBusqueda } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, EstadoFlujo, Etiqueta, Paginacion, Tarjeta, areaTexto } from "@/components/admin/ui";
import { Aviso, EmptyState, campo, tarjeta } from "@/components/ui/primitivas";
import { eliminarContenido, guardarNovedad } from "@/lib/admin/acciones/contenidos";
import { aCampoFechaHora, formatearFechaHora } from "@/lib/admin/fechas";
import { leerPagina, rango } from "@/lib/admin/revision";
import { esEstado, puede, puedeEditarEnEstado } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import type { EstadoContenido } from "@/lib/data/types";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Novedades y avisos" };

const TAMANO = 15;

const TIPOS: Record<string, string> = { novedad: "Novedad", aviso_atencion: "Aviso de atención", feriado: "Feriado o día sin atención" };

interface Novedad {
  id: string;
  titulo: string;
  cuerpo: string;
  tipo: string;
  publicado_el: string | null;
  vigente_hasta: string | null;
  estado: EstadoContenido;
  actualizado_el: string | null;
}

function FormularioNovedad({ novedad }: { novedad?: Novedad }) {
  return (
    <Formulario accion={guardarNovedad} textoBoton={novedad ? "Guardar cambios" : "Crear novedad"} reiniciar={!novedad} variante={novedad ? "azul" : "primario"}>
      {novedad && <input type="hidden" name="id" value={novedad.id} />}
      <div className="grid gap-4 sm:grid-cols-[1fr_16rem]">
        <Campo etiqueta="Título" nombre="titulo">
          <input className={campo} type="text" name="titulo" required minLength={3} maxLength={160} defaultValue={novedad?.titulo ?? ""} />
        </Campo>
        <Campo etiqueta="Tipo" nombre="tipo">
          <select className={selector} name="tipo" defaultValue={novedad?.tipo ?? "novedad"}>
            {Object.entries(TIPOS).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </select>
        </Campo>
      </div>
      <Campo etiqueta="Texto" nombre="cuerpo">
        <textarea className={areaTexto} name="cuerpo" rows={5} required maxLength={5000} defaultValue={novedad?.cuerpo ?? ""} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Fecha de la novedad" nombre="publicado_el" ayuda="Hora de Tucumán. Si la dejás vacía se usa el momento en que guardás.">
          <input className={campo} type="datetime-local" name="publicado_el" defaultValue={aCampoFechaHora(novedad?.publicado_el)} />
        </Campo>
        <Campo etiqueta="Vigente hasta (opcional)" nombre="vigente_hasta" ayuda="Para avisos con vencimiento, por ejemplo un día sin atención.">
          <input className={campo} type="datetime-local" name="vigente_hasta" defaultValue={aCampoFechaHora(novedad?.vigente_hasta)} />
        </Campo>
      </div>
    </Formulario>
  );
}

export default async function NovedadesPage({ searchParams }: { searchParams: ParametrosBusqueda }) {
  const sesion = await requerirPermisoPagina("contenido.ver_no_publicado");
  const params = await searchParams;
  const estado = leerEstado(params.estado);
  const pagina = leerPagina(params.pagina);
  const puedeCrear = puedeEditarEnEstado(sesion.rol, "contenidos", "borrador");

  const db = await crearClienteServidor();
  const { desde, hasta } = rango(pagina, TAMANO);
  let consulta = db.from("announcements").select("id, titulo, cuerpo, tipo, publicado_el, vigente_hasta, estado, actualizado_el", { count: "exact" });
  if (estado) consulta = consulta.eq("estado", estado);
  const { data, error, count } = await consulta.order("publicado_el", { ascending: false, nullsFirst: false }).order("id").range(desde, hasta);
  const novedades = (error ? [] : (data ?? [])).filter((n) => esEstado(n.estado)) as Novedad[];

  return (
    <>
      <Encabezado
        titulo="Novedades y avisos"
        descripcion="Noticias de la Dirección, avisos de atención y días sin atención. Cada novedad nace como borrador y se publica recién después de la revisión."
      />

      <div className="space-y-6">
        {puedeCrear ? (
          <Tarjeta titulo="Nueva novedad" descripcion="Se guarda como borrador. Nadie la ve en el portal hasta que se valide y se publique.">
            <FormularioNovedad />
          </Tarjeta>
        ) : (
          <Aviso>Tu rol no puede crear novedades. Podés ver las existentes{puede(sesion.rol, "contenidos.revisar") ? " y validar las que estén pendientes de revisión." : "."}</Aviso>
        )}

        <section aria-labelledby="titulo-listado" className="space-y-4">
          <h2 id="titulo-listado" className="text-lg font-extrabold tracking-[-0.01em] text-ink">
            Novedades cargadas
          </h2>
          <FiltroEstados ruta="/admin/novedades" actual={estado} />

          {error ? (
            <ErrorDeLectura />
          ) : novedades.length === 0 ? (
            <EmptyState icon={<Megaphone className="size-6" aria-hidden />} title={estado ? "No hay novedades en ese estado" : "Todavía no hay novedades"}>
              {estado ? "Probá con otro estado o quitá el filtro." : "El portal no muestra ninguna novedad hasta que se cargue y se publique la primera."}
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-4">
                {novedades.map((n) => {
                  const editable = puedeEditarEnEstado(sesion.rol, "contenidos", n.estado);
                  const eliminable = puede(sesion.rol, "contenidos.publicar") || (n.estado === "borrador" && puede(sesion.rol, "contenidos.editar"));
                  return (
                    <li key={n.id} className={tarjeta}>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <h3 className="break-words text-base font-extrabold text-ink">{n.titulo}</h3>
                          <p className="mt-1 text-xs text-ink-soft">
                            Fecha: {formatearFechaHora(n.publicado_el)}
                            {n.vigente_hasta ? ` · vigente hasta ${formatearFechaHora(n.vigente_hasta)}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Etiqueta>{TIPOS[n.tipo] ?? n.tipo}</Etiqueta>
                          <EstadoFlujo estado={n.estado} />
                        </div>
                      </div>
                      <p className="mt-3 line-clamp-4 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">{n.cuerpo}</p>

                      {editable && (
                        <div className="mt-4">
                          <Plegable titulo="Editar">
                            <FormularioNovedad novedad={n} />
                          </Plegable>
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-4">
                        <AccionesFlujo rol={sesion.rol} tipo="novedades" familia="contenidos" id={n.id} estado={n.estado} />
                        {eliminable && (
                          <BotonAccion accion={eliminarContenido} campos={{ tipo: "novedades", id: n.id }} variante="peligro" confirmar="¿Eliminar esta novedad? No se puede deshacer.">
                            Eliminar
                          </BotonAccion>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <Paginacion ruta="/admin/novedades" parametros={{ estado: estado ?? undefined }} pagina={pagina} total={count ?? 0} tamano={TAMANO} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
