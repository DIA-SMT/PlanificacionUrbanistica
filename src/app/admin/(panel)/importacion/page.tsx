import type { Metadata } from "next";
import { Check, Download, FileUp } from "lucide-react";
import { CargaDocumento, ReintentarVerificacion } from "@/components/admin/CargaDocumento";
import { BotonAccion, Casilla, Campo, Formulario } from "@/components/admin/Formulario";
import { AccionesFlujo, FiltroEstados, Plegable, leerEstado, type ParametrosBusqueda } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, EstadoFlujo, Paginacion, Tarjeta, areaTexto } from "@/components/admin/ui";
import { Aviso, EmptyState, btn, tarjeta } from "@/components/ui/primitivas";
import { descartarImportacion, registrarExtraccion } from "@/lib/admin/acciones/importacion";
import { BUCKET_ORIGINALES, ETAPAS_IMPORTACION, etapasDeImportacion, formatearBytes, type SituacionEtapa } from "@/lib/admin/archivos";
import { formatearFechaHora } from "@/lib/admin/fechas";
import { leerPagina, rango } from "@/lib/admin/revision";
import { esEstado, puede } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import type { EstadoContenido } from "@/lib/data/types";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Importación documental" };

const TAMANO = 10;

interface Importacion {
  id: string;
  titulo: string;
  nombre_archivo: string;
  extension: string;
  bytes: number;
  ruta_storage: string;
  notas: string | null;
  estado: EstadoContenido;
  carga_confirmada_el: string | null;
  extraccion_registrada_el: string | null;
  extraccion_notas: string | null;
  rechazo_motivo: string | null;
  creado_por: string | null;
  creado_el: string;
  validado_el: string | null;
  publicado_el: string | null;
}

const ESTILO_ETAPA: Record<SituacionEtapa, { caja: string; marca: string; texto: string }> = {
  hecha: { caja: "bg-finalizado-bg", marca: "bg-finalizado text-white", texto: "text-finalizado" },
  actual: { caja: "bg-tono-azul ring-1 ring-primary/30", marca: "bg-primary text-white", texto: "text-tono-azul-fg" },
  pendiente: { caja: "bg-canvas", marca: "bg-white text-ink-soft ring-1 ring-line", texto: "text-ink-soft" },
};
const ROTULO_ETAPA: Record<SituacionEtapa, string> = { hecha: "hecha", actual: "paso actual", pendiente: "pendiente" };

function Etapas({ importacion }: { importacion: Importacion }) {
  const situaciones = etapasDeImportacion(importacion);
  return (
    <ol className="grid gap-2 sm:grid-cols-5" aria-label="Etapas de la importación">
      {ETAPAS_IMPORTACION.map((nombre, i) => {
        const s = situaciones[i];
        const e = ESTILO_ETAPA[s];
        return (
          <li key={nombre} className={`flex items-center gap-2.5 rounded-2xl px-3 py-2.5 sm:flex-col sm:items-start sm:gap-1.5 ${e.caja}`}>
            <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-extrabold ${e.marca}`} aria-hidden>
              {s === "hecha" ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span className={`text-sm font-bold leading-tight ${e.texto}`}>
              {nombre}
              <span className="sr-only"> ({ROTULO_ETAPA[s]})</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default async function ImportacionPage({ searchParams }: { searchParams: ParametrosBusqueda }) {
  const sesion = await requerirPermisoPagina("contenido.ver_no_publicado");
  const params = await searchParams;
  const estado = leerEstado(params.estado);
  const pagina = leerPagina(params.pagina);
  const puedeImportar = puede(sesion.rol, "documentos.importar");

  const db = await crearClienteServidor();
  const { desde, hasta } = rango(pagina, TAMANO);
  let consulta = db
    .from("document_imports")
    .select("id, titulo, nombre_archivo, extension, bytes, ruta_storage, notas, estado, carga_confirmada_el, extraccion_registrada_el, extraccion_notas, rechazo_motivo, creado_por, creado_el, validado_el, publicado_el", { count: "exact" });
  if (estado) consulta = consulta.eq("estado", estado);
  const { data, error, count } = await consulta.order("creado_el", { ascending: false }).range(desde, hasta);
  const importaciones = (error ? [] : (data ?? [])).filter((i) => esEstado(i.estado)) as Importacion[];

  // Enlaces de descarga de corta duración para quien revisa (el bucket es privado).
  const conArchivo = importaciones.filter((i) => i.carga_confirmada_el && i.estado !== "archivado").map((i) => i.ruta_storage);
  const enlaces = new Map<string, string>();
  if (conArchivo.length > 0) {
    const { data: firmados } = await db.storage.from(BUCKET_ORIGINALES).createSignedUrls(conArchivo, 600);
    for (const f of firmados ?? []) if (f.path && f.signedUrl && !f.error) enlaces.set(f.path, f.signedUrl);
  }

  return (
    <>
      <Encabezado
        titulo="Importación documental"
        descripcion={
          <>
            Cada documento original recorre cinco etapas: {ETAPAS_IMPORTACION.join(" → ")}. El panel guarda el archivo y deja constancia de cada paso; la extracción se ejecuta con el importador del proyecto y nada se publica sin revisión.
          </>
        }
      />

      <div className="space-y-6">
        {puedeImportar ? (
          <Tarjeta titulo="Cargar un documento original" descripcion="El archivo se guarda en un almacenamiento privado. Después de subirlo se verifica que el contenido coincida con el tipo declarado.">
            <CargaDocumento />
          </Tarjeta>
        ) : (
          <Aviso>Tu rol puede ver las importaciones, pero no cargar documentos nuevos.</Aviso>
        )}

        <section aria-labelledby="titulo-importaciones" className="space-y-4">
          <div className="flex flex-col gap-3">
            <h2 id="titulo-importaciones" className="text-lg font-extrabold tracking-[-0.01em] text-ink">
              Importaciones
            </h2>
            <FiltroEstados ruta="/admin/importacion" actual={estado} />
          </div>

          {error ? (
            <ErrorDeLectura />
          ) : importaciones.length === 0 ? (
            <EmptyState icon={<FileUp className="size-6" aria-hidden />} title={estado ? "No hay importaciones en ese estado" : "Todavía no se cargó ningún documento"}>
              {estado ? "Probá con otro estado o quitá el filtro." : puedeImportar ? "Cuando cargues el primero, vas a ver acá en qué etapa está." : "Cuando alguien cargue un documento, vas a ver acá en qué etapa está."}
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-4">
                {importaciones.map((i) => {
                  const cargada = Boolean(i.carga_confirmada_el);
                  const extraida = cargada && Boolean(i.extraccion_registrada_el);
                  const enBorrador = i.estado === "borrador";
                  const esPropia = i.creado_por === sesion.usuario.id;
                  const enlace = enlaces.get(i.ruta_storage);
                  return (
                    <li key={i.id} className={tarjeta}>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <h3 className="break-words text-base font-extrabold text-ink">{i.titulo}</h3>
                          <p className="mt-1 break-all text-sm text-ink-soft">
                            {i.nombre_archivo} · {formatearBytes(Number(i.bytes))}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-soft">Iniciada el {formatearFechaHora(i.creado_el)}</p>
                        </div>
                        <EstadoFlujo estado={i.estado} />
                      </div>

                      <div className="mt-4">
                        <Etapas importacion={i} />
                      </div>

                      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="font-bold text-ink">Carga</dt>
                          <dd className="text-ink-soft">{cargada ? `Verificada el ${formatearFechaHora(i.carga_confirmada_el)}` : "Sin confirmar"}</dd>
                        </div>
                        <div>
                          <dt className="font-bold text-ink">Extracción</dt>
                          <dd className="text-ink-soft">{extraida ? `Registrada el ${formatearFechaHora(i.extraccion_registrada_el)}` : "Sin registrar"}</dd>
                        </div>
                        {i.validado_el && (
                          <div>
                            <dt className="font-bold text-ink">Validación técnica</dt>
                            <dd className="text-ink-soft">{formatearFechaHora(i.validado_el)}</dd>
                          </div>
                        )}
                        {i.publicado_el && (
                          <div>
                            <dt className="font-bold text-ink">Publicación</dt>
                            <dd className="text-ink-soft">{formatearFechaHora(i.publicado_el)}</dd>
                          </div>
                        )}
                      </dl>

                      {i.notas && <p className="mt-3 whitespace-pre-line rounded-2xl bg-canvas px-4 py-3 text-sm leading-relaxed text-ink-soft">{i.notas}</p>}
                      {i.extraccion_notas && (
                        <div className="mt-3 rounded-2xl bg-canvas px-4 py-3 text-sm leading-relaxed">
                          <p className="font-bold text-ink">Resultado informado de la extracción</p>
                          <p className="mt-1 whitespace-pre-line text-ink-soft">{i.extraccion_notas}</p>
                        </div>
                      )}
                      {i.rechazo_motivo && (
                        <Aviso tipo="advertencia" className="mt-3">
                          {i.rechazo_motivo}
                        </Aviso>
                      )}

                      {enBorrador && !cargada && (
                        <Aviso tipo="advertencia" className="mt-3">
                          La carga del archivo no quedó confirmada. {esPropia ? "Si el archivo llegó a subirse, verificalo de nuevo; si no, descartá la importación y empezá otra vez." : "Sólo quien la inició puede verificarla de nuevo."}
                        </Aviso>
                      )}

                      {enBorrador && cargada && !extraida && puedeImportar && (
                        <div className="mt-4">
                          <Plegable titulo="Registrar la extracción">
                            <Formulario accion={registrarExtraccion} textoBoton="Registrar extracción" textoPendiente="Registrando…">
                              <input type="hidden" name="id" value={i.id} />
                              <Campo
                                etiqueta="Qué se extrajo y con qué resultado"
                                nombre="notas"
                                ayuda="La extracción no se ejecuta desde el panel: se corre con el importador del proyecto (npm run datos). Acá sólo queda constancia de que se hizo."
                              >
                                <textarea className={areaTexto} name="notas" rows={3} required minLength={10} maxLength={2000} />
                              </Campo>
                              <Casilla nombre="confirmo" requerida etiqueta="Confirmo que la extracción se ejecutó con el importador" />
                            </Formulario>
                          </Plegable>
                        </div>
                      )}

                      <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-4">
                        {enlace && (
                          <a href={enlace} className={btn.neutro} rel="noopener">
                            <Download className="size-4" aria-hidden />
                            Descargar original
                          </a>
                        )}
                        {enBorrador && !cargada && esPropia && puedeImportar && <ReintentarVerificacion importacionId={i.id} />}
                        {/* De borrador sólo se avanza con carga y extracción registradas (lo exige también la base). */}
                        {(!enBorrador || extraida) && <AccionesFlujo rol={sesion.rol} tipo="importaciones" familia="normativa" id={i.id} estado={i.estado} omitir={enBorrador ? ["archivado"] : []} />}
                        {enBorrador && puedeImportar && (
                          <BotonAccion accion={descartarImportacion} campos={{ id: i.id }} variante="peligro" confirmar="¿Descartar esta importación? El archivo se borra del almacenamiento y la importación queda archivada.">
                            Descartar
                          </BotonAccion>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <Paginacion ruta="/admin/importacion" parametros={{ estado: estado ?? undefined }} pagina={pagina} total={count ?? 0} tamano={TAMANO} />
            </>
          )}
        </section>
      </div>
    </>
  );
}
