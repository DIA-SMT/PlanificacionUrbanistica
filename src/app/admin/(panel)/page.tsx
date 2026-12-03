import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3, Bot, Download, Eye, FileClock, Search } from "lucide-react";
import { Encabezado, ErrorDeLectura, Tarjeta } from "@/components/admin/ui";
import { Aviso, btn } from "@/components/ui/primitivas";
import { formatearFecha, formatearFechaHora } from "@/lib/admin/fechas";
import { TIPOS_REVISION, esClaveRevision } from "@/lib/admin/revision";
import { puede } from "@/lib/auth/permisos";
import { requerirSesionPanel } from "@/lib/auth/servidor";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inicio y métricas" };

interface ItemTop {
  referencia?: string;
  nombre?: string | null;
  consulta?: string;
  pregunta?: string;
  total: number;
  sin_resultados?: number;
  ultima?: string;
}

/** Respuesta de la función SQL public.metricas_panel(). Todo sale de registros reales. */
interface Metricas {
  dias: number;
  desde: string;
  primer_evento: string | null;
  visitas: number;
  consultas: number;
  descargas: number;
  busquedas_top: ItemTop[];
  actividades_top: ItemTop[];
  distritos_top: ItemTop[];
  documentos_top: ItemTop[];
  migue: { origen: "ai_conversations" | "search_events"; total: number; sin_respuesta_total: number; frecuentes: ItemTop[]; sin_respuesta: ItemTop[] };
  importaciones_en_curso: number;
  pendientes: Record<string, number>;
}

const PERIODOS = [
  { dias: 7, etiqueta: "7 días" },
  { dias: 30, etiqueta: "30 días" },
  { dias: 90, etiqueta: "90 días" },
  { dias: 365, etiqueta: "12 meses" },
];

const SIN_REGISTROS = "Todavía no hay registros";

function Indicador({ icono, etiqueta, valor, nota }: { icono: React.ReactNode; etiqueta: string; valor: number; nota?: string }) {
  return (
    <div className="rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-tono-azul text-tono-azul-fg">{icono}</span>
        <p className="text-sm font-bold text-ink-soft">{etiqueta}</p>
      </div>
      {valor > 0 ? <p className="mt-3 text-[2rem] font-extrabold leading-none tracking-[-0.02em] text-ink tabular-nums">{valor.toLocaleString("es-AR")}</p> : <p className="mt-3 text-base font-bold text-ink-soft">{SIN_REGISTROS}</p>}
      {nota && valor > 0 && <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{nota}</p>}
    </div>
  );
}

function Ranking({ titulo, descripcion, items, rotulo }: { titulo: string; descripcion: string; items: ItemTop[]; rotulo: (i: ItemTop) => { principal: string; secundario?: string } }) {
  const maximo = Math.max(1, ...items.map((i) => i.total));
  return (
    <Tarjeta titulo={titulo} descripcion={descripcion}>
      {items.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm font-bold text-ink-soft">{SIN_REGISTROS}</p>
      ) : (
        <ol className="space-y-3">
          {items.map((i, idx) => {
            const r = rotulo(i);
            return (
              <li key={`${r.principal}-${idx}`}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 text-sm font-bold text-ink">
                    <span className="break-words">{r.principal}</span>
                    {r.secundario && <span className="ml-2 font-semibold text-ink-soft">{r.secundario}</span>}
                  </p>
                  <p className="shrink-0 text-sm font-extrabold text-ink tabular-nums">{i.total.toLocaleString("es-AR")}</p>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-canvas" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, (i.total / maximo) * 100)}%` }} />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Tarjeta>
  );
}

export default async function InicioPanel({ searchParams }: { searchParams: Promise<{ [clave: string]: string | string[] | undefined }> }) {
  const sesion = await requerirSesionPanel();
  const params = await searchParams;
  const pedido = Number.parseInt(typeof params.dias === "string" ? params.dias : "30", 10);
  const dias = PERIODOS.some((p) => p.dias === pedido) ? pedido : 30;

  const db = await crearClienteServidor();
  const { data, error } = await db.rpc("metricas_panel", { p_dias: dias });
  const m = (error ? null : data) as Metricas | null;

  const pendientes = m ? Object.entries(m.pendientes).filter(([clave, n]) => n > 0 && esClaveRevision(clave)) : [];
  const totalPendientes = pendientes.reduce((s, [, n]) => s + n, 0);
  const hayEventos = Boolean(m?.primer_evento);

  return (
    <>
      <Encabezado
        titulo="Inicio y métricas"
        descripcion={<>Uso real del portal y contenido que espera validación. Los números salen de los registros de la base: si algo no tiene datos, se indica así.</>}
        accion={
          <nav aria-label="Período" className="flex flex-wrap gap-1.5">
            {PERIODOS.map((p) => (
              <Link
                key={p.dias}
                href={p.dias === 30 ? "/admin" : `/admin?dias=${p.dias}`}
                aria-current={p.dias === dias ? "true" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-bold transition ${p.dias === dias ? "bg-primary text-white" : "border border-line bg-white text-ink hover:border-primary/40"}`}
              >
                {p.etiqueta}
              </Link>
            ))}
          </nav>
        }
      />

      {params.sin_permiso && (
        <Aviso tipo="advertencia" className="mb-5">
          Tu rol no tiene acceso a esa sección del panel.
        </Aviso>
      )}

      {!m ? (
        <ErrorDeLectura>No se pudieron calcular las métricas. Verificá que las migraciones de la base estén aplicadas (función metricas_panel).</ErrorDeLectura>
      ) : (
        <div className="space-y-6">
          {!hayEventos && (
            <Aviso>
              Todavía no se registró ninguna visita ni consulta. Las métricas se completan solas a medida que la gente usa el portal; acá nunca se muestran números de ejemplo.
            </Aviso>
          )}
          {hayEventos && (
            <p className="text-sm text-ink-soft">
              Período: desde el {formatearFecha(m.desde)}. Primer registro de uso: {formatearFecha(m.primer_evento)}.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Indicador icono={<Eye className="size-5" aria-hidden />} etiqueta="Visitas" valor={m.visitas} nota="Páginas vistas del portal público." />
            <Indicador icono={<Search className="size-5" aria-hidden />} etiqueta="Consultas realizadas" valor={m.consultas} nota="Búsquedas y consultas de actividades y distritos." />
            <Indicador icono={<Download className="size-5" aria-hidden />} etiqueta="Documentos descargados" valor={m.descargas} />
            <Indicador
              icono={<Bot className="size-5" aria-hidden />}
              etiqueta="Preguntas a Migue"
              valor={m.migue.total}
              nota={m.migue.sin_respuesta_total > 0 ? `${m.migue.sin_respuesta_total.toLocaleString("es-AR")} sin respuesta.` : "Ninguna quedó sin respuesta."}
            />
          </div>

          <Tarjeta
            titulo="Pendiente de validación"
            descripcion="Estado actual del contenido digitalizado (no depende del período elegido)."
            className={totalPendientes > 0 ? "ring-ejecucion/30" : ""}
          >
            {totalPendientes === 0 && m.importaciones_en_curso === 0 ? (
              <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm font-bold text-ink-soft">No hay contenido esperando validación.</p>
            ) : (
              <>
                <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {pendientes.map(([clave, n]) => (
                    <li key={clave}>
                      <Link
                        href={`/admin/revision?tipo=${clave}&estado=pendiente_revision`}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-ejecucion-bg px-4 py-3 text-sm font-bold text-ejecucion transition hover:ring-2 hover:ring-ejecucion/30"
                      >
                        <span>{esClaveRevision(clave) ? TIPOS_REVISION[clave].etiqueta : clave}</span>
                        <span className="text-base font-extrabold tabular-nums">{n.toLocaleString("es-AR")}</span>
                      </Link>
                    </li>
                  ))}
                  {m.importaciones_en_curso > 0 && (
                    <li>
                      <Link href="/admin/importacion" className="flex items-center justify-between gap-3 rounded-2xl bg-tono-azul px-4 py-3 text-sm font-bold text-tono-azul-fg transition hover:ring-2 hover:ring-primary/30">
                        <span>Importaciones en curso</span>
                        <span className="text-base font-extrabold tabular-nums">{m.importaciones_en_curso.toLocaleString("es-AR")}</span>
                      </Link>
                    </li>
                  )}
                </ul>
                {puede(sesion.rol, "contenido.ver_no_publicado") && (
                  <div className="mt-4">
                    <Link href="/admin/revision" className={btn.azul}>
                      <FileClock className="size-4" aria-hidden />
                      Ir a revisión y publicación
                    </Link>
                  </div>
                )}
              </>
            )}
          </Tarjeta>

          <div className="grid gap-6 lg:grid-cols-2">
            <Ranking
              titulo="Actividades más buscadas"
              descripcion="Actividades cuya ficha de usos del suelo se consultó más veces."
              items={m.actividades_top}
              rotulo={(i) => ({ principal: i.nombre ?? i.referencia ?? "—", secundario: i.nombre ? i.referencia : undefined })}
            />
            <Ranking
              titulo="Distritos más consultados"
              descripcion="Distritos de zonificación con más consultas."
              items={m.distritos_top}
              rotulo={(i) => ({ principal: i.referencia ?? "—", secundario: i.nombre ?? undefined })}
            />
            <Ranking
              titulo="Búsquedas más frecuentes"
              descripcion="Texto que la gente escribió en el buscador del portal."
              items={m.busquedas_top}
              rotulo={(i) => ({ principal: i.consulta ?? "—", secundario: i.sin_resultados ? `${i.sin_resultados} sin resultados` : undefined })}
            />
            <Ranking
              titulo="Documentos descargados"
              descripcion="Descargas de los documentos originales."
              items={m.documentos_top}
              rotulo={(i) => ({ principal: i.nombre ?? i.referencia ?? "—" })}
            />
            <Ranking
              titulo="Preguntas frecuentes a Migue"
              descripcion={m.migue.origen === "ai_conversations" ? "Preguntas más repetidas en las conversaciones con el asistente." : "Preguntas más repetidas, según los eventos que registra el asistente."}
              items={m.migue.frecuentes}
              rotulo={(i) => ({ principal: i.pregunta ?? "—" })}
            />
            <Tarjeta titulo="Consultas sin respuesta de Migue" descripcion="Preguntas que el asistente no pudo responder con la normativa disponible. Sirven para detectar qué falta cargar o aclarar.">
              {m.migue.sin_respuesta.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm font-bold text-ink-soft">{m.migue.total > 0 ? "Ninguna pregunta quedó sin respuesta en este período." : SIN_REGISTROS}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {m.migue.sin_respuesta.map((i, idx) => (
                    <li key={`${i.pregunta}-${idx}`} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="break-words text-sm font-bold text-ink">{i.pregunta}</p>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {i.total > 1 ? `${i.total} veces · ` : ""}última vez: {formatearFechaHora(i.ultima)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Tarjeta>
          </div>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-soft">
            <BarChart3 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Las métricas no guardan direcciones IP ni datos personales: sólo el tipo de evento, el texto buscado y el recurso consultado.
          </p>
        </div>
      )}
    </>
  );
}
