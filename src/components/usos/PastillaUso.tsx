import type { ReactNode } from "react";
import type { EstadoUso } from "@/lib/usos/clasificar";

/** Colores de cada estado de uso (pastillas, celdas y chips). */
export const COLOR_USO: Record<EstadoUso, string> = {
  permitido: "bg-finalizado-bg text-finalizado",
  condicionado: "bg-ejecucion-bg text-ejecucion",
  sin_simbolo: "bg-canvas text-ink-soft",
  requiere_evaluacion: "bg-especial-bg text-especial",
  sin_informacion: "bg-canvas text-ink-soft",
};

/** Color fuerte de cada estado, para puntos sobre fondo blanco. */
export const MARCADOR_USO: Record<EstadoUso, string> = {
  permitido: "bg-finalizado-marcador",
  condicionado: "bg-ejecucion-marcador",
  sin_simbolo: "bg-trazo-fuerte",
  requiere_evaluacion: "bg-especial-marcador",
  sin_informacion: "bg-trazo-fuerte",
};

export function PastillaUso({ estado, children }: { estado: EstadoUso; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${COLOR_USO[estado]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}
