import Link from "next/link";
import { ArrowRight, Car, CheckCircle2, ChevronDown, ClipboardList, HelpCircle, MessageSquareText, TriangleAlert, Truck, type LucideIcon } from "lucide-react";
import { btn, Fuente } from "@/components/ui/primitivas";
import type { Actividad, Distrito, EntradaLeyenda } from "@/lib/data/types";
import { explicarRequerimiento, type EstadoUso, type ResultadoUso } from "@/lib/usos/clasificar";

// El veredicto, grande y con color: lo primero que se lee.
const VEREDICTO: Record<EstadoUso, { titulo: string; icono: LucideIcon; caja: string; icono_: string }> = {
  permitido: { titulo: "Sí, está permitido", icono: CheckCircle2, caja: "bg-finalizado-bg text-finalizado", icono_: "bg-finalizado-marcador" },
  condicionado: { titulo: "Permitido con condiciones", icono: TriangleAlert, caja: "bg-ejecucion-bg text-ejecucion", icono_: "bg-ejecucion-marcador" },
  sin_simbolo: { titulo: "La planilla no lo marca", icono: HelpCircle, caja: "bg-canvas text-ink", icono_: "bg-trazo-fuerte" },
  requiere_evaluacion: { titulo: "Lo evalúa la Dirección", icono: ClipboardList, caja: "bg-especial-bg text-especial", icono_: "bg-especial-marcador" },
  sin_informacion: { titulo: "No hay información", icono: HelpCircle, caja: "bg-canvas text-ink", icono_: "bg-trazo-fuerte" },
};

/** Los nombres de las planillas vienen sin espacio después de la coma («Kioscos,venta de…»). */
export const conEspacios = (s: string) => s.replace(/,(?=\S)/g, ", ");

export function ResultadoConsulta({ actividad, distrito, resultado, leyenda, color }: { actividad: Actividad; distrito: Distrito; resultado: ResultadoUso; leyenda: EntradaLeyenda[]; color?: string }) {
  const v = VEREDICTO[resultado.estado];
  const Icono = v.icono;
  // Si el distrito trae su propia nota (los que no tienen columna), esa nota es la explicación.
  const nota = resultado.estado === "requiere_evaluacion" ? null : distrito.notaUsos;
  const detalle = resultado.estado === "requiere_evaluacion" && distrito.notaUsos ? distrito.notaUsos : resultado.estado === "permitido" ? `La planilla lo marca con «*»${resultado.referencias[0] ? `: ${resultado.referencias[0].texto.replace(/\.$/, "")}` : ""}.` : resultado.explicacion;
  const usados = new Set(resultado.referencias.map((r) => r.simbolo));
  const datos = [
    { icono: Car, titulo: "Estacionamiento", texto: explicarRequerimiento(actividad.estacionamiento, leyenda, "estacionamiento") },
    { icono: Truck, titulo: "Carga y descarga", texto: explicarRequerimiento(actividad.carga, leyenda, "carga") },
    { icono: MessageSquareText, titulo: "Observaciones", texto: actividad.observaciones || "Sin observaciones en la planilla." },
  ];

  return (
    <div className="overflow-hidden rounded-lg border border-trazo bg-surface shadow-eu">
      <div className="p-5 sm:p-6">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-accion">Resultado</p>
        <h2 id="resultado-title" className="eu-titular mt-2 text-[1.5rem] leading-tight text-ink sm:text-[1.8rem]">
          {conEspacios(actividad.nombre)}
        </h2>
        <p className="mt-2 flex items-center gap-2 text-ink-soft">
          {color && <span aria-hidden className="size-4 rounded-[0.2rem] ring-1 ring-black/15" style={{ backgroundColor: color }} />}
          en el distrito <strong className="text-ink">{distrito.codigo}</strong> · {distrito.nombre}
        </p>

        <div className={`mt-5 flex items-start gap-4 rounded-lg p-4 sm:p-5 ${v.caja}`}>
          <span className={`grid size-12 shrink-0 place-items-center rounded-full text-white ${v.icono_}`} aria-hidden>
            <Icono className="size-7" />
          </span>
          <div>
            <p className="text-xl font-extrabold leading-tight sm:text-2xl">{v.titulo}</p>
            <p className="mt-1 text-[0.95rem] leading-relaxed text-ink">{detalle}</p>
            {nota && <p className="mt-1.5 text-sm text-ink-soft">{nota}</p>}
          </div>
        </div>

        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          {datos.map(({ icono: I, titulo, texto }) => (
            <li key={titulo} className="flex gap-3 rounded-md border border-trazo p-3.5">
              <I className="mt-0.5 size-5 shrink-0 text-accion" aria-hidden />
              <span>
                <span className="block text-xs font-bold uppercase tracking-wide text-ink-soft">{titulo}</span>
                <span className="mt-0.5 block text-sm text-ink">{texto}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-3">
          {(resultado.estado === "permitido" || resultado.estado === "condicionado") && (
            <Link href="/tramites/factibilidad-comercial" className={btn.primario}>
              Armá la documentación de la factibilidad <ArrowRight className="eu-flecha size-4" aria-hidden />
            </Link>
          )}
          <Link href={`/distritos/${distrito.codigo}`} className={btn.suave}>
            Ficha del distrito {distrito.codigo}
          </Link>
          {leyenda.length === 0 && (
            <Link href={`/uso-del-suelo/hoja/${actividad.hoja}`} className={btn.suave}>
              Hoja {actividad.hoja}/63 de la planilla
            </Link>
          )}
          <Link href="/contacto" className={btn.suave}>
            Consultar a la Dirección
          </Link>
        </div>
      </div>

      {leyenda.length > 0 && (
        <details className="group border-t border-trazo text-sm">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-5 font-bold text-ink hover:text-accion sm:px-6 [&::-webkit-details-marker]:hidden">
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
            Referencias de la planilla (texto original)
          </summary>
          <dl className="grid gap-2 px-5 pb-5 sm:px-6">
            {leyenda.map((l, i) => (
              <div key={i} className={`grid grid-cols-[5.5rem_1fr] gap-3 rounded px-2 py-1 ${usados.has(l.simbolo) ? "bg-tono-amarillo" : ""}`}>
                <dt className="font-extrabold text-ink">{l.simbolo === "" ? "(celda en blanco)" : l.simbolo}</dt>
                <dd className="text-ink-soft">{l.texto}</dd>
              </div>
            ))}
          </dl>
          <p className="px-5 pb-5 sm:px-6">
            <Link href={`/uso-del-suelo/hoja/${actividad.hoja}`} className={btn.texto}>
              Ver la hoja {actividad.hoja}/63 de la planilla
            </Link>
          </p>
        </details>
      )}

      <div className="border-t border-trazo px-5 py-4 sm:px-6">
        <Fuente slide={actividad.slide}>Planillas de usos del suelo, hoja {actividad.hoja}/63 — Código de Planeamiento Urbano, Ordenanza N.º 2648/98</Fuente>
      </div>
    </div>
  );
}
