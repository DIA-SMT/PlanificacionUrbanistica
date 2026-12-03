"use client";

import { Printer } from "lucide-react";
import { btn } from "./primitivas";

/** Abre el diálogo de impresión del navegador (permite guardar la ficha como PDF). */
export function BotonImprimir({ children = "Imprimir" }: { children?: React.ReactNode }) {
  return (
    <button type="button" onClick={() => window.print()} className={btn.neutro}>
      <Printer className="size-4" aria-hidden /> {children}
    </button>
  );
}
