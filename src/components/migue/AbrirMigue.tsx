"use client";

import type { ReactNode } from "react";

/** Nombre del evento con el que cualquier parte del portal abre el panel de Migue. */
export const EVENTO_ABRIR_MIGUE = "migue:abrir";

export interface DetalleAbrirMigue {
  pregunta?: string;
}

/** Botón que abre el asistente Migue (y, si se indica, envía una pregunta inicial). */
export function AbrirMigue({ className, children, pregunta }: { className?: string; children?: ReactNode; pregunta?: string }) {
  return (
    <button
      type="button"
      className={className}
      aria-haspopup="dialog"
      onClick={() => window.dispatchEvent(new CustomEvent<DetalleAbrirMigue>(EVENTO_ABRIR_MIGUE, { detail: pregunta ? { pregunta } : {} }))}
    >
      {children ?? "Preguntale a Migue"}
    </button>
  );
}
