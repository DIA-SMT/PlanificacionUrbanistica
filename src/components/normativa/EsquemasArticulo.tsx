import Image from "next/image";
import { ChevronDown, Expand, Shapes } from "lucide-react";
import { medios } from "@/lib/data";
import type { Articulo } from "@/lib/data/types";

/**
 * Esquemas del original de un artículo, como opción desplegable (cerrada por defecto).
 * Son los gráficos que en la presentación están en WMF, convertidos a imagen sin cambiar su contenido.
 */
export function EsquemasArticulo({ esquemas }: { esquemas: NonNullable<Articulo["esquemas"]> }) {
  const visibles = esquemas.flatMap((e) => {
    const m = medios[e.media];
    return m?.archivo ? [{ ...e, src: `/esquemas/${m.archivo}`, w: m.w, h: m.h }] : [];
  });
  if (!visibles.length) return null;
  return (
    <details className="group mt-6 rounded-md bg-canvas/60 border border-trazo">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-bold text-ink sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2.5">
          <Shapes className="size-5 shrink-0 text-primary" aria-hidden />
          Ver {visibles.length === 1 ? "el esquema" : `los ${visibles.length} esquemas`} del original
        </span>
        <ChevronDown className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="grid gap-6 border-t border-line/70 p-4 sm:p-5">
        {visibles.map((e) => (
          <figure key={e.media} className="overflow-hidden rounded-md bg-surface border border-trazo">
            <a href={e.src} target="_blank" rel="noopener" className="block" aria-label={`Abrir en tamaño completo: ${e.titulo}`}>
              {/* Sin optimizar: son WebP sin pérdida de menos de 25 KB y recomprimirlos ensucia las líneas finas. */}
              <Image src={e.src} alt={`Esquema del Código: ${e.titulo}`} width={e.w} height={e.h} unoptimized className="mx-auto h-auto max-h-[60rem] w-auto max-w-full" />
            </a>
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 px-4 py-3 text-sm">
              <span>
                <span className="font-bold text-ink">{e.titulo}</span>
                <span className="text-ink-soft"> · diapositiva {e.slide} del original</span>
              </span>
              <a href={e.src} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center gap-1.5 font-bold text-primary">
                <Expand className="size-4" aria-hidden /> Tamaño completo
              </a>
            </figcaption>
          </figure>
        ))}
        <p className="text-xs leading-relaxed text-ink-soft">Gráficos convertidos desde el formato original de la presentación (WMF), sin cambios en su contenido. Ante cualquier duda, consultá el documento original.</p>
      </div>
    </details>
  );
}
