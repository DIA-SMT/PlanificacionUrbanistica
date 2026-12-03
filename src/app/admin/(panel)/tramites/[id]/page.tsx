import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ListChecks, SearchX } from "lucide-react";
import { BotonAccion, Campo, Formulario } from "@/components/admin/Formulario";
import { FormularioTramite, type TramiteEditable } from "@/components/admin/FormularioTramite";
import { AccionesFlujo, Plegable, selector } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, EstadoFlujo, Etiqueta, Tarjeta, areaTexto } from "@/components/admin/ui";
import { Aviso, EmptyState, btn, campo } from "@/components/ui/primitivas";
import { eliminarContenido, eliminarRequisito, guardarRequisito } from "@/lib/admin/acciones/contenidos";
import { formatearFechaHora } from "@/lib/admin/fechas";
import { esEstado, puede, puedeEditarEnEstado } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import type { EstadoContenido } from "@/lib/data/types";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Trámite" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Tramite extends TramiteEditable {
  estado: EstadoContenido;
  validado_el: string | null;
  publicado_el: string | null;
  actualizado_el: string | null;
}

interface Requisito {
  id: string;
  tipo: "general" | "condicional";
  orden: number;
  texto: string;
  texto_original: string | null;
  requirement_conditions: { condicion: string; detalle: string | null; orden: number }[] | null;
}

function Volver() {
  return (
    <Link href="/admin/tramites" className={btn.neutro}>
      <ArrowLeft className="size-4" aria-hidden />
      Volver a trámites
    </Link>
  );
}

function FormularioRequisito({ tramiteId, requisito, siguienteOrden = 1 }: { tramiteId: string; requisito?: Requisito; siguienteOrden?: number }) {
  const condicion = requisito?.requirement_conditions?.slice().sort((a, b) => a.orden - b.orden)[0];
  return (
    <Formulario accion={guardarRequisito} textoBoton={requisito ? "Guardar requisito" : "Agregar requisito"} reiniciar={!requisito} variante={requisito ? "azul" : "secundario"}>
      {requisito && <input type="hidden" name="id" value={requisito.id} />}
      <input type="hidden" name="procedure_id" value={tramiteId} />
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <Campo etiqueta="Tipo" nombre="tipo" ayuda="General: se pide siempre. Condicional: sólo en un caso particular.">
          <select className={selector} name="tipo" defaultValue={requisito?.tipo ?? "general"}>
            <option value="general">General</option>
            <option value="condicional">Condicional</option>
          </select>
        </Campo>
        <Campo etiqueta="Orden" nombre="orden" ayuda="No se repite dentro del mismo tipo.">
          <input className={campo} type="number" name="orden" min={0} max={999} step={1} defaultValue={requisito?.orden ?? siguienteOrden} />
        </Campo>
      </div>
      <Campo etiqueta="Requisito" nombre="texto" ayuda="Qué hay que presentar, tal como lo pide la Dirección.">
        <textarea className={areaTexto} name="texto" rows={3} required minLength={3} maxLength={1500} defaultValue={requisito?.texto ?? ""} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="En qué caso aplica" nombre="condicion" ayuda="Obligatorio si el requisito es condicional.">
          <input className={campo} type="text" name="condicion" maxLength={500} defaultValue={condicion?.condicion ?? ""} />
        </Campo>
        <Campo etiqueta="Detalle de la condición (opcional)" nombre="detalle">
          <input className={campo} type="text" name="detalle" maxLength={1000} defaultValue={condicion?.detalle ?? ""} />
        </Campo>
      </div>
    </Formulario>
  );
}

export default async function TramitePage({ params }: { params: Promise<{ id: string }> }) {
  const sesion = await requerirPermisoPagina("contenido.ver_no_publicado");
  const { id } = await params;

  const noExiste = (
    <>
      <Encabezado titulo="Trámite" accion={<Volver />} />
      <EmptyState icon={<SearchX className="size-6" aria-hidden />} title="Ese trámite no existe">
        Puede que lo hayan eliminado o que el enlace esté mal copiado.
      </EmptyState>
    </>
  );
  if (!UUID.test(id)) return noExiste;

  const db = await crearClienteServidor();
  const [lecturaTramite, lecturaRequisitos] = await Promise.all([
    db.from("procedures").select("id, clave, titulo, descripcion, autoridad_destinataria, orden, estado, validado_el, publicado_el, actualizado_el").eq("id", id).maybeSingle(),
    db.from("procedure_requirements").select("id, tipo, orden, texto, texto_original, requirement_conditions(condicion, detalle, orden)").eq("procedure_id", id).order("tipo", { ascending: false }).order("orden"),
  ]);

  if (lecturaTramite.error) {
    return (
      <>
        <Encabezado titulo="Trámite" accion={<Volver />} />
        <ErrorDeLectura />
      </>
    );
  }
  if (!lecturaTramite.data || !esEstado(lecturaTramite.data.estado)) return noExiste;

  const tramite = lecturaTramite.data as Tramite;
  const requisitos = (lecturaRequisitos.data ?? []) as unknown as Requisito[];
  const editable = puedeEditarEnEstado(sesion.rol, "contenidos", tramite.estado);
  const eliminable = puede(sesion.rol, "contenidos.publicar") || (tramite.estado === "borrador" && puede(sesion.rol, "contenidos.editar"));
  // Igual que la función SQL puede_editar_tramite(): los requisitos los toca quien publica, o quien edita mientras
  // el trámite está en borrador o pendiente de revisión (el permiso de revisar no alcanza).
  const requisitosEditables = puede(sesion.rol, "contenidos.publicar") || ((tramite.estado === "borrador" || tramite.estado === "pendiente_revision") && puede(sesion.rol, "contenidos.editar"));
  const grupos = [
    { tipo: "general" as const, titulo: "Requisitos generales", vacio: "No hay requisitos generales cargados." },
    { tipo: "condicional" as const, titulo: "Requisitos condicionales", vacio: "No hay requisitos condicionales cargados." },
  ];
  const siguiente = (tipo: string) => Math.max(0, ...requisitos.filter((r) => r.tipo === tipo).map((r) => r.orden)) + 1;

  return (
    <>
      <Encabezado
        titulo={tramite.titulo}
        descripcion={
          <span className="flex flex-wrap items-center gap-2">
            <EstadoFlujo estado={tramite.estado} />
            <span className="break-all text-sm">{tramite.clave}</span>
            <span className="text-sm">· última modificación: {formatearFechaHora(tramite.actualizado_el)}</span>
          </span>
        }
        accion={<Volver />}
      />

      <div className="space-y-6">
        {!editable && (
          <Aviso>
            {tramite.estado === "borrador" || tramite.estado === "pendiente_revision"
              ? "Tu rol puede ver este trámite, pero no modificarlo."
              : "En el estado actual, el trámite y sus requisitos sólo puede modificarlos quien tiene permiso de publicación."}
          </Aviso>
        )}

        <Tarjeta titulo="Estado y publicación" descripcion="Los requisitos no tienen estado propio: se publican y se retiran junto con el trámite.">
          <div className="flex flex-wrap items-start gap-2">
            <AccionesFlujo rol={sesion.rol} tipo="tramites" familia="contenidos" id={tramite.id} estado={tramite.estado} />
            {eliminable && (
              <BotonAccion accion={eliminarContenido} campos={{ tipo: "tramites", id: tramite.id }} variante="peligro" confirmar="¿Eliminar este trámite con todos sus requisitos? No se puede deshacer.">
                Eliminar trámite
              </BotonAccion>
            )}
          </div>
          {(tramite.validado_el || tramite.publicado_el) && (
            <p className="mt-3 text-sm text-ink-soft">
              {tramite.validado_el ? `Validado el ${formatearFechaHora(tramite.validado_el)}. ` : ""}
              {tramite.publicado_el ? `Publicado el ${formatearFechaHora(tramite.publicado_el)}.` : ""}
            </p>
          )}
        </Tarjeta>

        {editable ? (
          <Tarjeta titulo="Datos del trámite">
            <FormularioTramite tramite={tramite} />
          </Tarjeta>
        ) : (
          (tramite.descripcion || tramite.autoridad_destinataria) && (
            <Tarjeta titulo="Datos del trámite">
              {tramite.descripcion && <p className="whitespace-pre-line break-words leading-relaxed text-ink-soft">{tramite.descripcion}</p>}
              {tramite.autoridad_destinataria && (
                <p className="mt-3 text-sm text-ink-soft">
                  <span className="font-bold text-ink">Autoridad destinataria:</span> {tramite.autoridad_destinataria}
                </p>
              )}
            </Tarjeta>
          )
        )}

        {lecturaRequisitos.error ? (
          <ErrorDeLectura>No se pudieron leer los requisitos de este trámite.</ErrorDeLectura>
        ) : (
          <>
            {requisitos.length === 0 && (
              <EmptyState icon={<ListChecks className="size-6" aria-hidden />} title="Este trámite todavía no tiene requisitos">
                {requisitosEditables ? "Agregá el primero con el formulario de abajo." : "Cuando se carguen, aparecen acá."}
              </EmptyState>
            )}

            {requisitos.length > 0 &&
              grupos.map((g) => {
                const lista = requisitos.filter((r) => r.tipo === g.tipo);
                return (
                  <Tarjeta key={g.tipo} titulo={g.titulo}>
                    {lista.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm font-bold text-ink-soft">{g.vacio}</p>
                    ) : (
                      <ol className="space-y-3">
                        {lista.map((r) => {
                          const condiciones = (r.requirement_conditions ?? []).slice().sort((a, b) => a.orden - b.orden);
                          return (
                            <li key={r.id} className="rounded-2xl bg-canvas p-4">
                              <div className="flex items-start gap-3">
                                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-xs font-extrabold text-ink ring-1 ring-line tabular-nums" aria-label={`Orden ${r.orden}`}>
                                  {r.orden}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <p className="whitespace-pre-line break-words leading-relaxed text-ink">{r.texto}</p>
                                  {condiciones.map((c) => (
                                    <p key={c.orden} className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                                      <span className="font-bold text-ink">Aplica cuando:</span> {c.condicion}
                                      {c.detalle ? ` — ${c.detalle}` : ""}
                                    </p>
                                  ))}
                                  {g.tipo === "condicional" && condiciones.length === 0 && (
                                    <p className="mt-1.5">
                                      <Etiqueta tono="pendiente">Falta indicar en qué caso aplica</Etiqueta>
                                    </p>
                                  )}
                                  {r.texto_original && r.texto_original !== r.texto && (
                                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                                      <span className="font-bold">Redacción del documento original:</span> {r.texto_original}
                                    </p>
                                  )}
                                </div>
                              </div>
                              {requisitosEditables && (
                                <div className="mt-3 space-y-3">
                                  <Plegable titulo="Editar requisito">
                                    <FormularioRequisito tramiteId={tramite.id} requisito={r} />
                                  </Plegable>
                                  <BotonAccion accion={eliminarRequisito} campos={{ id: r.id, procedure_id: tramite.id }} variante="peligro" confirmar="¿Eliminar este requisito?">
                                    Eliminar requisito
                                  </BotonAccion>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </Tarjeta>
                );
              })}

            {requisitosEditables && (
              <Tarjeta titulo="Agregar un requisito" descripcion="Escribí sólo lo que la Dirección pide. No se cargan documentos de personas: el portal informa los requisitos, no los recibe.">
                <FormularioRequisito tramiteId={tramite.id} siguienteOrden={siguiente("general")} />
              </Tarjeta>
            )}
          </>
        )}
      </div>
    </>
  );
}
