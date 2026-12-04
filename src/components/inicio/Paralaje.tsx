"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * Profundidad sutil que sigue al puntero dentro del hero ([data-hero]).
 * Sólo corre con puntero fino y sin "menos movimiento"; escribe variables CSS en el elemento dentro de
 * requestAnimationFrame, sin renders de React por evento.
 */
export function Paralaje({ children, className = "" }: { children: ReactNode; className?: string }) {
  const capa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = capa.current;
    const zona = el?.closest<HTMLElement>("[data-hero]");
    if (!zona || !el) return;
    const finoSinReducir = window.matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)");
    let cuadro = 0;
    let x = 0;
    let y = 0;
    const pintar = () => {
      cuadro = 0;
      el.style.setProperty("--px", `${(x * 9).toFixed(2)}px`);
      el.style.setProperty("--py", `${(y * 7).toFixed(2)}px`);
      el.style.setProperty("--pr", `${(x * 0.8).toFixed(3)}deg`);
    };
    const mover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !finoSinReducir.matches) return;
      const r = zona.getBoundingClientRect();
      x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
      if (!cuadro) cuadro = requestAnimationFrame(pintar);
    };
    const salir = () => {
      x = 0;
      y = 0;
      if (!cuadro) cuadro = requestAnimationFrame(pintar);
    };
    zona.addEventListener("pointermove", mover);
    zona.addEventListener("pointerleave", salir);
    return () => {
      zona.removeEventListener("pointermove", mover);
      zona.removeEventListener("pointerleave", salir);
      if (cuadro) cancelAnimationFrame(cuadro);
    };
  }, []);

  return (
    <div ref={capa} className={`eu-paralaje ${className}`}>
      {children}
    </div>
  );
}
