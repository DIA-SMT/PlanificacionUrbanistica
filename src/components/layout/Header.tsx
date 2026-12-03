"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { NAV_PRINCIPAL, NAV_SECUNDARIA } from "@/lib/config/navegacion";
import { AbrirMigue } from "@/components/migue/AbrirMigue";
import { MigueAvatar } from "@/components/migue/MigueAvatar";
import { Buscador } from "@/components/busqueda/Buscador";

export function Header() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [buscar, setBuscar] = useState(false);
  const primerLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Al cambiar de página se cierran el menú y el buscador (ajuste de estado durante el render).
  const [rutaPrevia, setRutaPrevia] = useState(pathname);
  if (rutaPrevia !== pathname) {
    setRutaPrevia(pathname);
    setMenu(false);
    setBuscar(false);
  }

  useEffect(() => {
    if (!menu && !buscar) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenu(false);
        setBuscar(false);
      }
    };
    document.addEventListener("keydown", onKey);
    if (menu) {
      document.body.style.overflow = "hidden";
      primerLink.current?.focus();
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menu, buscar]);

  const activo = (href: string) => pathname === href || pathname.startsWith(href + "/");

  return (
    <header className={`sticky top-0 z-50 border-b transition-[box-shadow,background-color,border-color] duration-300 ${scrolled || menu || buscar ? "border-line bg-white/95 shadow-header backdrop-blur" : "border-transparent bg-white"}`}>
      <div className="mx-auto flex h-[var(--header-h)] max-w-[88rem] items-center gap-3 px-4 sm:px-6 lg:px-10">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="Planificación Urbanística — Inicio">
          <Image src="/brand/logo-smt.png" alt="Ciudad San Miguel de Tucumán" width={409} height={121} priority className="h-9 w-auto sm:h-10" />
          <span className="hidden h-8 w-px bg-line sm:block" aria-hidden />
          <span className="hidden min-w-0 sm:block">
            <span className="block truncate text-[1.02rem] font-extrabold leading-tight tracking-tight text-ink">Planificación Urbanística</span>
            <span className="block truncate text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-soft xl:tracking-[0.1em] 2xl:tracking-[0.14em]">Secretaría de Obras Públicas</span>
          </span>
        </Link>

        <nav aria-label="Principal" className="ml-auto hidden xl:block">
          <ul className="flex items-center">
            {NAV_PRINCIPAL.map((n) => (
              <li key={n.href}>
                <Link href={n.href} aria-current={activo(n.href) ? "page" : undefined} className={`relative block whitespace-nowrap rounded-lg px-2 py-2 text-[0.92rem] font-semibold transition hover:text-primary 2xl:px-2.5 ${activo(n.href) ? "text-primary" : "text-ink"}`}>
                  {n.label}
                  {activo(n.href) && <span className="absolute inset-x-2 -bottom-0.5 h-[3px] rounded-full bg-primary 2xl:inset-x-2.5" aria-hidden />}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 xl:ml-2">
          <button type="button" onClick={() => { setBuscar((v) => !v); setMenu(false); }} aria-expanded={buscar} aria-controls="buscador-general" className="grid size-11 place-items-center rounded-xl text-ink transition hover:bg-canvas hover:text-primary">
            {buscar ? <X className="size-5" aria-hidden /> : <Search className="size-5" aria-hidden />}
            <span className="sr-only">{buscar ? "Cerrar buscador" : "Buscar en el portal"}</span>
          </button>
          {/* Con el menú de escritorio a la vista (xl a 2xl) el texto largo no entra: queda "Migue" con su cara. */}
          <AbrirMigue className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-amarillo py-1 pl-1.5 pr-4 text-[0.92rem] font-bold text-ink shadow-glow-sm transition hover:-translate-y-0.5 hover:shadow-glow-hover sm:pr-5">
            <MigueAvatar tamano={32} />
            <span className="sm:hidden xl:inline 2xl:hidden">Migue</span>
            <span className="hidden sm:inline xl:hidden 2xl:inline">Preguntale a Migue</span>
          </AbrirMigue>
          <button type="button" onClick={() => { setMenu((v) => !v); setBuscar(false); }} aria-expanded={menu} aria-controls="menu-movil" className="grid size-11 place-items-center rounded-xl text-ink transition hover:bg-canvas xl:hidden">
            {menu ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
            <span className="sr-only">{menu ? "Cerrar menú" : "Abrir menú"}</span>
          </button>
        </div>
      </div>

      {buscar && (
        <div id="buscador-general" className="absolute inset-x-0 top-full border-t border-line bg-white shadow-header">
          <div className="mx-auto max-w-3xl px-4 py-5 sm:px-6">
            <Buscador autoFocus />
          </div>
        </div>
      )}

      {menu && (
        <nav id="menu-movil" aria-label="Menú" className="absolute inset-x-0 top-full h-[calc(100dvh-var(--header-h))] overflow-y-auto border-t border-line bg-white px-4 pb-10 pt-4 xl:hidden">
          <ul className="grid gap-1">
            {NAV_PRINCIPAL.map((n, i) => (
              <li key={n.href}>
                <Link ref={i === 0 ? primerLink : undefined} href={n.href} aria-current={activo(n.href) ? "page" : undefined} className={`flex min-h-12 items-center rounded-xl px-4 text-lg font-semibold ${activo(n.href) ? "bg-tono-azul text-primary" : "text-ink hover:bg-canvas"}`}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6 px-4 text-xs font-bold uppercase tracking-wide text-ink-soft">Más</p>
          <ul className="mt-1 grid gap-1">
            {NAV_SECUNDARIA.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="flex min-h-12 items-center rounded-xl px-4 font-semibold text-ink hover:bg-canvas">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
