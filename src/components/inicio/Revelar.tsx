"use client";

import { type ReactNode, type RefObject, useEffect, useRef } from "react";

/**
 * Revela el elemento la primera vez que entra en pantalla (una sola vez).
 * Sin JS, con "menos movimiento" o si ya está a la vista al cargar, no se oculta nunca:
 * el contenido útil no depende de la animación.
 */
export function useRevelar(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    el.dataset.revelar = "oculto";
    const io = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          el.dataset.revelar = "visible";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      el.dataset.revelar = "visible";
    };
  }, [ref]);
}

export function Revelar({ children, className = "", i = 0, as: Tag = "div" }: { children: ReactNode; className?: string; i?: number; as?: "div" | "li" | "section" }) {
  const ref = useRef<HTMLElement>(null);
  useRevelar(ref);
  return (
    <Tag ref={ref as never} data-revelar="visible" className={className} style={{ ["--i" as string]: i }}>
      {children}
    </Tag>
  );
}
