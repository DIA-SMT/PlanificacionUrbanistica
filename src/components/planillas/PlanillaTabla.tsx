import type { CeldaPlanilla } from "@/lib/data/types";

/** Reconstrucción fiel de una planilla original (celdas combinadas incluidas). Sólo muestra lo que está en el documento. */
export function PlanillaTabla({ grid, caption, compacta = false }: { grid: CeldaPlanilla[][]; caption: string; compacta?: boolean }) {
  return (
    <div className="relative overflow-x-auto rounded-md bg-surface p-3 border border-trazo" tabIndex={0} role="region" aria-label={caption}>
      <table className={`planilla ${compacta ? "" : "min-w-[56rem]"} w-full text-ink`}>
        <caption className="sr-only">{caption}</caption>
        <tbody>
          {grid.map((fila, i) => (
            <tr key={i}>
              {fila.map((c, j) => (
                <td key={j} colSpan={c.cs} rowSpan={c.rs} className={c.b ? "font-bold" : undefined}>
                  {c.t}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
