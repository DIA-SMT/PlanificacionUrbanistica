import type { Parrafo } from "@/lib/data/types";

/** Reproduce el texto oficial párrafo por párrafo. Cada párrafo tiene ancla propia (#p-N) para enlazarlo. */
export function TextoOficial({ parrafos }: { parrafos: Parrafo[] }) {
  return (
    <div className="texto-oficial text-[1rem] text-ink">
      {parrafos.map((p, i) => (
        <p key={i} id={`p-${i + 1}`} className={`scroll-mt-28 target:rounded-lg target:bg-tono-amarillo target:px-2 ${p.bold ? "font-bold" : ""}`}>
          {p.text}
        </p>
      ))}
    </div>
  );
}

export const VIGENCIA = {
  sin_confirmar: { label: "Vigencia sin confirmar", cls: "bg-ejecucion-bg text-ejecucion" },
  vigente: { label: "Vigente", cls: "bg-finalizado-bg text-finalizado" },
  derogado: { label: "Derogado", cls: "bg-pendiente-bg text-pendiente" },
} as const;

/**
 * Estado de vigencia de un documento. Sólo se muestra cuando la Dirección lo marcó (vigente o derogado):
 * "sin confirmar" no se rotula en el portal público.
 */
export function VigenciaBadge({ vigencia }: { vigencia: keyof typeof VIGENCIA }) {
  if (vigencia === "sin_confirmar") return null;
  const v = VIGENCIA[vigencia];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${v.cls}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {v.label}
    </span>
  );
}
