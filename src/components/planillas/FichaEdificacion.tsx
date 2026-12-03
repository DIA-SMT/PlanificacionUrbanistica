import Link from "next/link";
import { PlanillaTabla } from "./PlanillaTabla";
import { Aviso, EstadoBadge, Fuente } from "@/components/ui/primitivas";
import { parametrosDe } from "@/lib/data/glosario";
import type { HojaEdificacion } from "@/lib/data/types";

export const tituloHoja = (h: HojaEdificacion) => (h.tipo === "perfil" ? `Perfil${h.perfiles.length ? ` ${h.perfiles.join(" · ")}` : ""} — ${h.distritos.join(" / ")}` : `Planilla ${h.planillas.join(" / ")}`);

/** Ficha técnica de una hoja de edificación: planilla original reconstruida + parámetros presentes + notas. */
export function FichaEdificacion({ hoja, compacta = false, encabezado = true }: { hoja: HojaEdificacion; compacta?: boolean; encabezado?: boolean }) {
  const params = parametrosDe(hoja);
  return (
    <article className="rounded-[1.6rem] bg-white p-4 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-6">
      {encabezado && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold text-ink">
              <Link href={`/edificacion/${hoja.id}`} className="hover:text-primary hover:underline">
                {tituloHoja(hoja)}
              </Link>
            </h2>
            <p className="text-sm text-ink-soft">
              {hoja.grupo}
              {hoja.hoja ? ` · hoja ${hoja.hoja}/34` : ""}
            </p>
          </div>
          <EstadoBadge estado={hoja.estado} />
        </header>
      )}
      {params.length > 0 && (
        <ul className="mb-4 flex flex-wrap gap-1.5" aria-label="Parámetros que trae esta planilla">
          {params.map((p) => (
            <li key={p.clave} className="rounded-full bg-tono-azul px-2.5 py-1 text-xs font-bold text-tono-azul-fg">
              {p.nombre.split(" — ")[0]}
            </li>
          ))}
        </ul>
      )}
      <PlanillaTabla grid={hoja.grid} caption={`${tituloHoja(hoja)} — reproducción de la planilla original`} compacta={compacta} />
      {hoja.textosSueltos.length > 0 && (
        <div className="mt-3 rounded-xl bg-canvas px-4 py-3 text-sm text-ink-soft">
          <p className="font-bold text-ink">Cotas y textos del gráfico</p>
          <p className="mt-1">{hoja.textosSueltos.join(" · ")}</p>
        </div>
      )}
      {hoja.revisar.length > 0 && (
        <Aviso tipo="advertencia" className="mt-3">
          {hoja.revisar.join(" ")}{" "}
          <a href="/api/documentos/codigo-2017" className="font-bold underline">
            Descargar el documento original
          </a>{" "}
          (diapositiva {hoja.slide}).
        </Aviso>
      )}
      {hoja.notas.length > 0 && (
        <ul className="mt-3 grid gap-1 text-sm font-semibold text-ink">
          {hoja.notas.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <Fuente slide={hoja.slide} className="mt-3">
        Planillas de disposiciones particulares relativas a la edificación{hoja.hoja ? `, hoja ${hoja.hoja}/34` : ""} — Código de Planeamiento Urbano, Ordenanza N.º 2648/98
      </Fuente>
    </article>
  );
}
