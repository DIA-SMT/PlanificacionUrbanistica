import type { Metadata } from "next";
import { HelpCircle } from "lucide-react";
import { BotonAccion, Campo, Formulario } from "@/components/admin/Formulario";
import { AccionesFlujo, FiltroEstados, Plegable, leerEstado, type ParametrosBusqueda } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, EstadoFlujo, Etiqueta, Paginacion, Tarjeta, areaTexto } from "@/components/admin/ui";
import { Aviso, EmptyState, campo, tarjeta } from "@/components/ui/primitivas";
import { eliminarContenido, guardarPregunta } from "@/lib/admin/acciones/contenidos";
import { leerPagina, rango } from "@/lib/admin/revision";
import { esEstado, puede, puedeEditarEnEstado } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import type { EstadoContenido } from "@/lib/data/types";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Preguntas frecuentes" };

const TAMANO = 20;

interface Pregunta {
  id: string;
  pregunta: string;
  respuesta: string;
  categoria: string | null;
  orden: number;
  estado: EstadoContenido;
}

function FormularioPregunta({ pregunta }: { pregunta?: Pregunta }) {
  return (
    <Formulario accion={guardarPregunta} textoBoton={pregunta ? "Guardar cambios" : "Crear pregunta"} reiniciar={!pregunta} variante={pregunta ? "azul" : "primario"}>
      {pregunta && <input type="hidden" name="id" value={pregunta.id} />}
      <Campo etiqueta="Pregunta" nombre="pregunta">
        <input className={campo} type="text" name="pregunta" required minLength={5} maxLength={300} defaultValue={pregunta?.pregunta ?? ""} />
      </Campo>
      <Campo etiqueta="Respuesta" nombre="respuesta" ayuda="Si la respuesta depende de la normativa, citá el artículo o la planilla. No des por permitido o prohibido nada que no figure en el Código.">
        <textarea className={areaTexto} name="respuesta" rows={5} required maxLength={5000} defaultValue={pregunta?.respuesta ?? ""} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <Campo etiqueta="Categoría (opcional)" nombre="categoria" ayuda="Agrupa las preguntas en el portal.">
          <input className={campo} type="text" name="categoria" maxLength={80} defaultValue={pregunta?.categoria ?? ""} />
        </Campo>
        <Campo etiqueta="Orden" nombre="orden" ayuda="Las de número más bajo van primero.">
          <input className={campo} type="number" name="orden" min={0} max={9999} step={1} defaultValue={pregunta?.orden ?? 0} />
        </Campo>
      </div>
    </Formulario>
  );
}

export default async function PreguntasPage({ searchParams }: { searchParams: ParametrosBusqueda }) {
  const sesion = await requerirPermisoPagina("contenido.ver_no_publicado");
  const params = await searchParams;
  const estado = leerEstado(params.estado);
  const pagina = leerPagina(params.pagina);
  const puedeCrear = puedeEditarEnEstado(sesion.rol, "contenidos", "borrador");

  const db = await crearClienteServidor();
  const { desde, hasta } = rango(pagina, TAMANO);
  let consulta = db.from("frequently_asked_questions").select("id, pregunta, respuesta, categoria, orden, estado", { count: "exact" });
  if (estado) consulta = consulta.eq("estado", estado);
  const { data, error, count } = await consulta.order("orden").order("id").range(desde, hasta);
  const preguntas = (error ? [] : (data ?? [])).filter((p) => esEstado(p.estado)) as Pregunta[];

  return (
    <>
      <Encabezado
        titulo="Preguntas frecuentes"
        descripcion="Preguntas y respuestas que se suman a las del portal. Cada una nace como borrador y se publica recién después de la revisión."
      />

      <div className="space-y-6">
        {puedeCrear ? (
          <Tarjeta titulo="Nueva pregunta" descripcion="Se guarda como borrador. Nadie la ve en el portal hasta que se valide y se publique.">
            <FormularioPregunta />
          </Tarjeta>
        ) : (
          <Aviso>Tu rol no puede crear preguntas frecuentes. Podés ver las existentes{puede(sesion.rol, "contenidos.revisar") ? " y validar las que estén pendientes de revisión." : "."}</Aviso>
        )}

        <section aria-labelledby="titulo-listado" className="space-y-4">
          <h2 id="titulo-listado" className="text-lg font-extrabold tracking-[-0.01em] text-ink">
            Preguntas cargadas
          </h2>
          <FiltroEstados ruta="/admin/preguntas" actual={estado} />

          {error ? (
            <ErrorDeLectura />
          ) : preguntas.length === 0 ? (
            <EmptyState icon={<HelpCircle className="size-6" aria-hidden />} title={estado ? "No hay preguntas en ese estado" : "Todavía no hay preguntas cargadas desde el panel"}>
              {estado ? "Probá con otro estado o quitá el filtro." : "Cuando se cargue y se publique la primera, aparece en el portal."}
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-4">
                {preguntas.map((p) => {
                  const editable = puedeEditarEnEstado(sesion.rol, "contenidos", p.estado);
                  const eliminable = puede(sesion.rol, "contenidos.publicar") || (p.estado === "borrador" && puede(sesion.rol, "contenidos.editar"));
                  return (
                    <li key={p.id} className={tarjeta}>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <h3 className="min-w-0 break-words text-base font-extrabold text-ink">{p.pregunta}</h3>
                        <div className="flex flex-wrap gap-1.5">
                          {p.categoria && <Etiqueta>{p.categoria}</Etiqueta>}
                          <Etiqueta>Orden {p.orden}</Etiqueta>
                          <EstadoFlujo estado={p.estado} />
                        </div>
                      </div>
                      <p className="mt-3 line-clamp-4 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">{p.respuesta}</p>

                      {editable && (
                        <div className="mt-4">
                          <Plegable titulo="Editar">
                            <FormularioPregunta pregunta={p} />
                          </Plegable>
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-4">
                        <AccionesFlujo rol={sesion.rol} tipo="preguntas" familia="contenidos" id={p.id} estado={p.estado} />
                        {eliminable && (
                          <BotonAccion accion={eliminarContenido} campos={{ tipo: "preguntas", id: p.id }} variante="peligro" confirmar="¿Eliminar esta pregunta? No se puede deshacer.">
                            Eliminar
                          </BotonAccion>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <Paginacion ruta="/admin/preguntas" parametros={{ estado: estado ?? undefined }} pagina={pagina} total={count ?? 0} tamano={TAMANO} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
