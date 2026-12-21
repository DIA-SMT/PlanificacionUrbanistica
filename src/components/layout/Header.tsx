"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AbrirMigue } from "@/components/migue/AbrirMigue";
import { MigueAvatar } from "@/components/migue/MigueAvatar";
import { BotonTema } from "@/components/layout/BotonTema";

/**
 * Encabezado mínimo, como lo pidió la Dirección: arriba sólo el contacto y Migue (más el botón de
 * tema). Las secciones se recorren desde los botones principales de la portada y desde el pie.
 */
export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const enContacto = pathname === "/contacto";

  return (
    <header className={`sticky top-0 z-50 border-b bg-surface/90 backdrop-blur-xl transition-[border-color,box-shadow] duration-300 ${scrolled ? "border-trazo-fuerte/70 shadow-header" : "border-trazo"}`}>
      <div className="mx-auto flex h-[var(--header-h)] max-w-[88rem] items-center gap-3 px-4 sm:px-6 lg:px-10">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="Planificación Urbanística — Inicio">
          <Image src="/brand/logo-smt.png" alt="Ciudad San Miguel de Tucumán" width={409} height={121} priority className="h-9 w-auto sm:h-10 oscuro:hidden" />
          {/* Versión negativa oficial del logo, para el tema oscuro. */}
          <Image src="/brand/logo-smt-neg.png" alt="Ciudad San Miguel de Tucumán" width={910} height={297} priority className="hidden h-9 w-auto sm:h-10 oscuro:block" />
          <span className="hidden h-8 w-px bg-trazo-fuerte md:block" aria-hidden />
          <span className="hidden min-w-0 md:block">
            <span className="block truncate text-[1.02rem] font-extrabold leading-tight tracking-tight text-tinta">Dirección de Planificación Urbanística</span>
            <span className="block truncate text-[0.7rem] font-medium text-ink-soft">Municipalidad de San Miguel de Tucumán</span>
          </span>
        </Link>

        <nav aria-label="Principal" className="ml-auto flex items-center gap-1 sm:gap-3">
          <Link href="/contacto" aria-current={enContacto ? "page" : undefined} className={`flex min-h-11 items-center whitespace-nowrap px-2 text-[0.92rem] font-semibold transition hover:text-accion ${enContacto ? "text-accion" : "text-tinta"}`}>
            Contacto
          </Link>
          <BotonTema className="grid size-11 place-items-center rounded-full text-tinta transition hover:bg-marfil hover:text-accion" />
          <AbrirMigue className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-tinta py-1 pl-1.5 pr-4 text-[0.92rem] font-bold text-sobre-solido shadow-sm transition hover:bg-accion sm:pr-5">
            <MigueAvatar tamano={32} />
            <span className="sm:hidden">Migue</span>
            <span className="hidden sm:inline">Migue te orienta</span>
          </AbrirMigue>
        </nav>
      </div>
    </header>
  );
}
