import type { Metadata } from "next";
import { Clock } from "lucide-react";
import { BotonAccion, Campo, Casilla, Formulario } from "@/components/admin/Formulario";
import { Plegable, selector } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, Etiqueta, Tarjeta, areaTexto } from "@/components/admin/ui";
import { Aviso, EmptyState, campo, tarjeta } from "@/components/ui/primitivas";
import { eliminarHorario, guardarDatoInstitucional, guardarHorario } from "@/lib/admin/acciones/institucional";
import { formatearFechaHora } from "@/lib/admin/fechas";
import { DATOS_INSTITUCIONALES, DIAS_SEMANA, type DatoInstitucional } from "@/lib/admin/institucional";
import { puede } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import { INFO_POR_DEFECTO } from "@/lib/config/institucional";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Datos institucionales" };

interface FilaDato {
  clave: string;
  valor: unknown;
  estado: "pendiente" | "confirmado";
  publicado: boolean;
  fuente: string | null;
  actualizado_el: string | null;
}

interface FilaHorario {
  id: string;
  dia_semana: number;
  abre: string;
  cierra: string;
  modalidad: string | null;
  notas: string | null;
  estado: "pendiente" | "confirmado";
  publicado: boolean;
}

type Coordenadas = { lat: number; lng: number };
const esCoordenadas = (v: unknown): v is Coordenadas => typeof v === "object" && v !== null && typeof (v as Coordenadas).lat === "number" && typeof (v as Coordenadas).lng === "number";

/** Valor que el portal usa hoy si la base no tiene el dato (sale de los documentos entregados, no se inventa). */
function porDefecto(clave: string): { valor: string | null; fuente?: string } {
  const info = INFO_POR_DEFECTO as unknown as Record<string, unknown>;
  const v = info[clave];
  if (typeof v === "string") return { valor: v };
  if (typeof v === "object" && v !== null && "valor" in v) {
    const d = v as { valor: unknown; fuente?: string };
    return { valor: typeof d.valor === "string" ? d.valor : null, fuente: d.fuente };
  }
  return { valor: null };
}

const mostrar = (def: DatoInstitucional, valor: unknown): string | null => {
  if (def.tipo === "coordenadas") return esCoordenadas(valor) ? `${valor.lat}, ${valor.lng}` : null;
  return typeof valor === "string" && valor.trim() ? valor : null;
};

const hora = (h: string) => h.slice(0, 5);

function CamposEstado({ estado, publicado }: { estado: "pendiente" | "confirmado"; publicado: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:items-end">
      <Campo etiqueta="Estado del dato" nombre="estado" ayuda="“Confirmado” sólo cuando la Dirección lo validó.">
        <select className={selector} name="estado" defaultValue={estado}>
          <option value="pendiente">Pendiente de confirmación</option>
          <option value="confirmado">Confirmado por la Dirección</option>
        </select>
      </Campo>
      <div className="pb-1">
        <Casilla nombre="publicado" marcada={publicado} etiqueta="Mostrar en el portal público" ayuda="Si es un dato pendiente, el portal lo muestra aclarando que falta confirmarlo." />
      </div>
    </div>
  );
}

function FormularioHorario({ horario }: { horario?: FilaHorario }) {
  return (
    <Formulario accion={guardarHorario} textoBoton={horario ? "Guardar franja" : "Agregar franja"} reiniciar={!horario} variante={horario ? "azul" : "secundario"}>
      {horario && <input type="hidden" name="id" value={horario.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo etiqueta="Día" nombre="dia_semana">
          <select className={selector} name="dia_semana" defaultValue={horario ? String(horario.dia_semana) : ""} required>
            {!horario && (
              <option value="" disabled>
                Elegí un día
              </option>
            )}
            {DIAS_SEMANA.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </Campo>
        <Campo etiqueta="Abre" nombre="abre">
          <input className={campo} type="time" name="abre" defaultValue={horario ? hora(horario.abre) : ""} required />
        </Campo>
        <Campo etiqueta="Cierra" nombre="cierra">
          <input className={campo} type="time" name="cierra" defaultValue={horario ? hora(horario.cierra) : ""} required />
        </Campo>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Modalidad (opcional)" nombre="modalidad" ayuda="Para qué es esa franja: atención al público, mesa de entradas, etc.">
          <input className={campo} type="text" name="modalidad" maxLength={120} defaultValue={horario?.modalidad ?? ""} />
        </Campo>
        <Campo etiqueta="Notas (opcional)" nombre="notas">
          <input className={campo} type="text" name="notas" maxLength={300} defaultValue={horario?.notas ?? ""} />
        </Campo>
      </div>
      <CamposEstado estado={horario?.estado ?? "pendiente"} publicado={horario?.publicado ?? false} />
    </Formulario>
  );
}

export default async function InstitucionalPage() {
  const sesion = await requerirPermisoPagina("contenido.ver_no_publicado");
  const editable = puede(sesion.rol, "institucional.editar");

  const db = await crearClienteServidor();
  const [datos, horarios] = await Promise.all([
    db.from("office_information").select("clave, valor, estado, publicado, fuente, actualizado_el").not("clave", "like", "migue.%"),
    db.from("office_schedules").select("id, dia_semana, abre, cierra, modalidad, notas, estado, publicado").order("dia_semana").order("abre"),
  ]);
  const porClave = new Map(((datos.data ?? []) as FilaDato[]).map((f) => [f.clave, f]));
  const franjas = (horarios.data ?? []) as FilaHorario[];

  return (
    <>
      <Encabezado
        titulo="Datos institucionales"
        descripcion={
          <>
            Dirección, horarios y contacto que muestra el portal. Cada dato tiene su propio estado: mientras figure como pendiente, el portal lo presenta sin darlo por confirmado. Acá no se completa nada por aproximación: si un dato no se
            conoce, queda vacío.
          </>
        }
      />

      {!editable && (
        <Aviso className="mb-5">Tu rol puede ver estos datos, pero no modificarlos.</Aviso>
      )}

      <div className="space-y-8">
        <section aria-labelledby="titulo-datos">
          <h2 id="titulo-datos" className="mb-4 text-lg font-extrabold tracking-[-0.01em] text-ink">
            Datos de la Dirección
          </h2>
          {datos.error ? (
            <ErrorDeLectura />
          ) : (
            <ul className="grid gap-4 xl:grid-cols-2">
              {DATOS_INSTITUCIONALES.map((def) => {
                const fila = porClave.get(def.clave);
                const defecto = porDefecto(def.clave);
                const actual = fila ? mostrar(def, fila.valor) : null;
                const coordenadas = fila && esCoordenadas(fila.valor) ? fila.valor : null;
                // Sin fila en la base, el formulario arranca con lo que el portal ya muestra (dato de los documentos entregados).
                const inicial = fila ? (typeof fila.valor === "string" ? fila.valor : "") : (defecto.valor ?? "");
                return (
                  <li key={def.clave} className={tarjeta}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="text-base font-extrabold text-ink">{def.etiqueta}</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {fila ? (
                          <>
                            <Etiqueta tono={fila.estado === "confirmado" ? "ok" : "pendiente"}>{fila.estado === "confirmado" ? "Confirmado" : "Pendiente de confirmación"}</Etiqueta>
                            <Etiqueta tono={fila.publicado ? "azul" : "neutro"}>{fila.publicado ? "Visible en el portal" : "Sin publicar"}</Etiqueta>
                          </>
                        ) : (
                          <Etiqueta tono="pendiente">Sin cargar en el panel</Etiqueta>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{def.ayuda}</p>

                    <div className="mt-3 rounded-2xl bg-canvas px-4 py-3 text-sm leading-relaxed">
                      {fila ? (
                        <>
                          <p className={`whitespace-pre-line break-words ${actual ? "font-bold text-ink" : "text-ink-soft"}`}>{actual ?? "Sin valor cargado."}</p>
                          <p className="mt-1 text-xs text-ink-soft">
                            {fila.fuente ? `Fuente: ${fila.fuente} · ` : ""}Última modificación: {formatearFechaHora(fila.actualizado_el)}
                          </p>
                          {!fila.publicado && (
                            <p className="mt-1 text-xs text-ink-soft">
                              {defecto.valor
                                ? `Mientras no se publique, el portal sigue mostrando el valor inicial${defecto.fuente ? ` (${defecto.fuente})` : ""}: ${defecto.valor}`
                                : "Mientras no se publique, el portal lo indica como pendiente y no muestra ningún valor."}
                            </p>
                          )}
                        </>
                      ) : defecto.valor ? (
                        <>
                          <p className="whitespace-pre-line break-words font-bold text-ink">{defecto.valor}</p>
                          <p className="mt-1 text-xs text-ink-soft">
                            Es lo que el portal muestra hoy{defecto.fuente ? ` (fuente: ${defecto.fuente})` : ""}. Todavía nadie lo revisó desde el panel.
                          </p>
                        </>
                      ) : (
                        <p className="text-ink-soft">Dato pendiente: el portal lo indica como “pendiente de confirmación” y no muestra ningún valor.</p>
                      )}
                    </div>

                    {editable && (
                      <div className="mt-4">
                        <Plegable titulo={fila ? "Editar" : "Cargar este dato"}>
                          <Formulario accion={guardarDatoInstitucional}>
                            <input type="hidden" name="clave" value={def.clave} />
                            {def.tipo === "coordenadas" ? (
                              <div className="grid gap-4 sm:grid-cols-2">
                                <Campo etiqueta="Latitud" nombre="lat" ayuda="En grados decimales. Dejá las dos vacías si todavía no se conocen.">
                                  <input className={campo} type="text" name="lat" inputMode="decimal" defaultValue={coordenadas ? String(coordenadas.lat) : ""} />
                                </Campo>
                                <Campo etiqueta="Longitud" nombre="lng">
                                  <input className={campo} type="text" name="lng" inputMode="decimal" defaultValue={coordenadas ? String(coordenadas.lng) : ""} />
                                </Campo>
                              </div>
                            ) : (
                              <Campo etiqueta="Valor" nombre="valor" ayuda="Dejalo vacío si todavía no se conoce.">
                                {def.tipo === "texto_largo" ? (
                                  <textarea className={areaTexto} name="valor" rows={3} maxLength={1000} defaultValue={inicial} />
                                ) : (
                                  <input className={campo} type={def.tipo === "email" ? "email" : "text"} name="valor" maxLength={1000} defaultValue={inicial} />
                                )}
                              </Campo>
                            )}
                            <CamposEstado estado={fila?.estado ?? "pendiente"} publicado={fila?.publicado ?? false} />
                          </Formulario>
                        </Plegable>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <Tarjeta
          titulo="Horarios de atención por día"
          descripcion="Franjas horarias estructuradas (día, apertura y cierre). Se cargan sólo cuando la Dirección las informa; cada franja tiene su estado de confirmación. Hoy el portal muestra el texto de “Horarios de atención” de arriba: estas franjas quedan guardadas para cuando el portal las incorpore."
        >
          {horarios.error ? (
            <ErrorDeLectura />
          ) : franjas.length === 0 ? (
            <EmptyState icon={<Clock className="size-6" aria-hidden />} title="No hay franjas horarias cargadas">
              Los horarios de atención todavía no fueron informados. No se muestra ningún horario de ejemplo.
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {franjas.map((h) => (
                <li key={h.id} className="rounded-2xl bg-canvas p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-extrabold text-ink">
                        {DIAS_SEMANA[h.dia_semana] ?? "—"} · <span className="tabular-nums">{hora(h.abre)} a {hora(h.cierra)}</span>
                      </p>
                      {(h.modalidad || h.notas) && <p className="mt-0.5 text-sm text-ink-soft">{[h.modalidad, h.notas].filter(Boolean).join(" · ")}</p>}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Etiqueta tono={h.estado === "confirmado" ? "ok" : "pendiente"}>{h.estado === "confirmado" ? "Confirmado" : "Pendiente de confirmación"}</Etiqueta>
                      <Etiqueta tono={h.publicado ? "azul" : "neutro"}>{h.publicado ? "Publicado" : "Sin publicar"}</Etiqueta>
                    </div>
                  </div>
                  {editable && (
                    <div className="mt-3 space-y-3">
                      <Plegable titulo="Editar franja">
                        <FormularioHorario horario={h} />
                      </Plegable>
                      <BotonAccion accion={eliminarHorario} campos={{ id: h.id }} variante="peligro" confirmar="¿Eliminar esta franja horaria?">
                        Eliminar
                      </BotonAccion>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {editable && !horarios.error && (
            <div className="mt-5">
              <Plegable titulo="Agregar una franja horaria">
                <FormularioHorario />
              </Plegable>
            </div>
          )}
        </Tarjeta>
      </div>
    </>
  );
}
