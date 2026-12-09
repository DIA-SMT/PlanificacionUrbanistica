"use client";

import type { MouseEvent, ReactNode } from "react";

/** Cantidad de colores de las celdas (data-color 1 a 5, ver globals.css). */
const COLORES = 5;

/** Color al azar, siempre distinto del que ya tiene la celda, así cada toque se nota. */
function colorAlAzar(actual: number): number {
  const otro = 1 + Math.floor(Math.random() * (actual ? COLORES - 1 : COLORES));
  return actual && otro >= actual ? otro + 1 : otro;
}

/**
 * Juego del hero: tocar un cuadradito de fachada ([data-celda]) le pone un color al azar y tocar un árbol
 * ([data-arbol]) lo pone verde (o lo devuelve). Un solo manejador delegado: el SVG sigue siendo de
 * servidor y el estado vive en atributos que pinta el CSS.
 */
export function CiudadInteractiva({ children }: { children: ReactNode }) {
  const tocar = (e: MouseEvent<HTMLDivElement>) => {
    const el = (e.target as Element).closest("[data-celda], [data-arbol]");
    if (!el) return;
    if (el.hasAttribute("data-celda")) {
      el.setAttribute("data-color", String(colorAlAzar(Number(el.getAttribute("data-color") ?? 0))));
    } else {
      el.setAttribute("data-verde", el.getAttribute("data-verde") === "si" ? "no" : "si");
    }
  };
  return <div onClick={tocar}>{children}</div>;
}
