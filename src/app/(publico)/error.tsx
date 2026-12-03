"use client";

import Link from "next/link";
import { btn, Container } from "@/components/ui/primitivas";

export default function ErrorPublico({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Container className="py-16 sm:py-24">
      <div role="alert">
        <h1 className="text-[1.9rem] font-extrabold tracking-[-0.02em] text-ink">
          <span className="leaf mr-3 align-middle" aria-hidden />
          No pudimos mostrar esta página
        </h1>
        <p className="mt-3 max-w-xl text-[1.05rem] text-ink-soft">Ocurrió un problema al cargar el contenido. Probá de nuevo; si sigue fallando, volvé al inicio.</p>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className={btn.azul}>
          Reintentar
        </button>
        <Link href="/" className={btn.secundario}>
          Ir al inicio
        </Link>
      </div>
    </Container>
  );
}
