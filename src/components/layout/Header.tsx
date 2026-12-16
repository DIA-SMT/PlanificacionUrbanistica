"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, Search, X } from "lucide-react";
import { NAV_GRUPOS, NAV_SECUNDARIA, type ItemNav } from "@/lib/config/navegacion";

/** Items de un grupo agrupados por su sección (columna del menú). */
function porSeccion(items: ItemNav[]) {
  const m = new Map<string, ItemNav[]>();
  for (const it of items) m.set(it.seccion ?? "", [...(m.get(it.seccion ?? "") ?? []), it]);
  return [...m];
}
import { AbrirMigue } from "@/components/migue/AbrirMigue";
import { MigueAvatar } from "@/components/migue/MigueAvatar";
import { Buscador } from "@/components/busqueda/Buscador";
import { BotonTema } from "@/components/layout/BotonTema";

export function Header() {
  const pathname = usePathname();
  const base = useId();
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  const [buscar, setBuscar] = useState(false);
  /** Grupo desplegado en el menú de escritorio (se abre con clic, toque o teclado; no sólo con hover). */
  const [grupo, setGrupo] = useState<string | null>(null);
  const primerLink = useRef<HTMLAnchorElement>(null);
  const botonMenu = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const botonesGrupo = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Al cambiar de página se cierra todo (ajuste de estado durante el render).
  const [rutaPrevia, setRutaPrevia] = useState(pathname);
  if (rutaPrevia !== pathname) {
    setRutaPrevia(pathname);
    setMenu(false);
    setBuscar(false);
    setGrupo(null);
  }

  useEffect(() => {
    if (!menu && !buscar) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (menu) botonMenu.current?.focus();
      setMenu(false);
      setBuscar(false);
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

  // Desplegable de escritorio: Escape devuelve el foco al botón; un clic afuera lo cierra.
  useEffect(() => {
    if (!grupo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        botonesGrupo.current[grupo]?.focus();
        setGrupo(null);
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!nav.current?.contains(e.target as Node)) setGrupo(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [grupo]);

  const activo = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const idGrupo = (g: string) => `${base}-${g.replace(/\s+/g, "-").toLowerCase()}`;

  return (
    <header className={`sticky top-0 z-50 border-b bg-surface/95 backdrop-blur transition-[border-color,box-shadow] duration-300 ${scrolled || menu || buscar ? "border-trazo-fuerte/70 shadow-header" : "border-transparent"}`}>
      <div className="mx-auto flex h-[var(--header-h)] max-w-[88rem] items-center gap-3 px-4 sm:px-6 lg:px-10">
        <Link href="/" className="flex min-w-0 items-center gap-3" aria-label="Planificación Urbanística — Inicio">
          <Image src="/brand/logo-smt.png" alt="Ciudad San Miguel de Tucumán" width={409} height={121} priority className="h-9 w-auto sm:h-10 oscuro:hidden" />
          {/* Versión negativa oficial del logo, para el tema oscuro. */}
          <Image src="/brand/logo-smt-neg.png" alt="Ciudad San Miguel de Tucumán" width={910} height={297} priority className="hidden h-9 w-auto sm:h-10 oscuro:block" />
          <span className="hidden h-8 w-px bg-trazo-fuerte sm:block" aria-hidden />
          <span className="hidden min-w-0 sm:block">
            <span className="block truncate text-[1.02rem] font-extrabold leading-tight tracking-tight text-tinta">Planificación Urbanística</span>
            <span className="block truncate text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-ink-soft">Secretaría de Obras Públicas</span>
          </span>
        </Link>

        <nav ref={nav} aria-label="Principal" className="ml-auto hidden xl:block">
          <ul className="flex items-center gap-0.5">
            {NAV_GRUPOS.map((n) => {
              if ("href" in n) {
                const sel = activo(n.href);
                return (
                  <li key={n.href}>
                    <Link href={n.href} aria-current={sel ? "page" : undefined} className={`relative flex min-h-11 items-center whitespace-nowrap px-2 text-[0.9rem] 2xl:px-3 2xl:text-[0.93rem] font-semibold transition hover:text-accion ${sel ? "text-accion" : "text-tinta"}`}>
                      {n.label}
                      {sel && <span className="absolute inset-x-2 bottom-1 h-0.5 bg-accion 2xl:inset-x-3" aria-hidden />}
                    </Link>
                  </li>
                );
              }
              const abierto = grupo === n.grupo;
              const sel = n.items.some((i) => activo(i.href));
              return (
                <li
                  key={n.grupo}
                  className="relative"
                  onBlur={(e) => {
                    if (abierto && !e.currentTarget.contains(e.relatedTarget as Node | null)) setGrupo(null);
                  }}
                >
                  <button
                    ref={(el) => {
                      botonesGrupo.current[n.grupo] = el;
                    }}
                    type="button"
                    aria-expanded={abierto}
                    aria-controls={idGrupo(n.grupo)}
                    onClick={() => setGrupo(abierto ? null : n.grupo)}
                    className={`relative flex min-h-11 items-center gap-1 whitespace-nowrap px-2 text-[0.9rem] 2xl:px-3 2xl:text-[0.93rem] font-semibold transition hover:text-accion ${sel || abierto ? "text-accion" : "text-tinta"}`}
                  >
                    {n.grupo}
                    <ChevronDown className={`size-4 transition-transform duration-200 ${abierto ? "rotate-180" : ""}`} aria-hidden />
                    {sel && <span className="absolute inset-x-2 bottom-1 h-0.5 bg-accion 2xl:inset-x-3" aria-hidden />}
                  </button>
                  <div id={idGrupo(n.grupo)} hidden={!abierto} className={`absolute left-0 top-full mt-2 rounded-md border border-trazo bg-surface p-2 shadow-[0_18px_40px_-22px_rgb(9_36_74/0.5)] ${porSeccion(n.items).length > 1 ? "w-[40rem]" : "w-80"}`}>
                    {n.titulo && <p className="px-3 pb-1 pt-2 text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">{n.titulo}</p>}
                    <div className={porSeccion(n.items).length > 1 ? "grid grid-cols-2 gap-2" : ""}>
                      {porSeccion(n.items).map(([seccion, items]) => (
                        <div key={seccion}>
                          {seccion && <p className="px-3 pb-1 pt-2 text-sm font-extrabold text-accion">{seccion}</p>}
                          <ul>
                            {items.map((it) => (
                              <li key={it.href}>
                                <Link href={it.href} aria-current={activo(it.href) ? "page" : undefined} onClick={() => setGrupo(null)} className="block rounded px-3 py-2 transition hover:bg-marfil">
                                  <span className={`block font-bold ${activo(it.href) ? "text-accion" : "text-tinta"}`}>{it.label}</span>
                                  {it.detalle && <span className="block text-sm text-ink-soft">{it.detalle}</span>}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1.5 xl:ml-2">
          <button
            type="button"
            onClick={() => {
              setBuscar((v) => !v);
              setMenu(false);
            }}
            aria-expanded={buscar}
            aria-controls="buscador-general"
            className="grid size-11 place-items-center rounded-md text-tinta transition hover:bg-marfil hover:text-accion"
          >
            {buscar ? <X className="size-5" aria-hidden /> : <Search className="size-5" aria-hidden />}
            <span className="sr-only">{buscar ? "Cerrar buscador" : "Buscar en el portal"}</span>
          </button>
          <BotonTema className="grid size-11 place-items-center rounded-md text-tinta transition hover:bg-marfil hover:text-accion" />
          <AbrirMigue className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-amarillo-eu py-1 pl-1.5 pr-4 text-[0.92rem] font-bold text-tinta-fija transition hover:-translate-y-0.5 hover:shadow-glow-sm sm:pr-5">
            <MigueAvatar tamano={32} />
            <span className="sm:hidden xl:inline 2xl:hidden">Migue</span>
            <span className="hidden sm:inline xl:hidden 2xl:inline">Preguntale a Migue</span>
          </AbrirMigue>
          <button
            ref={botonMenu}
            type="button"
            onClick={() => {
              setMenu((v) => !v);
              setBuscar(false);
            }}
            aria-expanded={menu}
            aria-controls="menu-movil"
            className="grid size-11 place-items-center rounded-md text-tinta transition hover:bg-marfil xl:hidden"
          >
            {menu ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
            <span className="sr-only">{menu ? "Cerrar menú" : "Abrir menú"}</span>
          </button>
        </div>
      </div>

      {buscar && (
        <div id="buscador-general" className="absolute inset-x-0 top-full border-t border-trazo bg-surface shadow-header">
          <div className="mx-auto max-w-3xl px-4 py-5 sm:px-6">
            <Buscador autoFocus />
          </div>
        </div>
      )}

      {menu && (
        <nav id="menu-movil" aria-label="Menú" className="absolute inset-x-0 top-full h-[calc(100dvh-var(--header-h))] overflow-y-auto border-t border-trazo bg-surface px-4 pb-10 pt-4 xl:hidden">
          <ul className="grid gap-5">
            {NAV_GRUPOS.map((n, i) =>
              "href" in n ? (
                <li key={n.href}>
                  <Link ref={i === 0 ? primerLink : undefined} href={n.href} aria-current={activo(n.href) ? "page" : undefined} className={`flex min-h-12 items-center rounded-md px-4 text-lg font-bold ${activo(n.href) ? "bg-marfil text-accion" : "text-tinta hover:bg-marfil"}`}>
                    {n.label}
                  </Link>
                </li>
              ) : (
                <li key={n.grupo}>
                  <p className="px-4 text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">{n.titulo ?? n.grupo}</p>
                  <ul className="mt-1 grid gap-0.5">
                    {n.items.map((it, j) => (
                      <li key={it.href}>
                        {it.seccion && it.seccion !== n.items[j - 1]?.seccion && <p className="px-4 pb-0.5 pt-2 text-sm font-extrabold text-accion">{it.seccion}</p>}
                        <Link ref={i === 0 && j === 0 ? primerLink : undefined} href={it.href} aria-current={activo(it.href) ? "page" : undefined} className={`flex min-h-12 items-center rounded-md px-4 text-lg font-bold ${activo(it.href) ? "bg-marfil text-accion" : "text-tinta hover:bg-marfil"}`}>
                          {it.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ),
            )}
          </ul>
          <p className="mt-6 px-4 text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">Más</p>
          <ul className="mt-1 grid gap-0.5">
            {NAV_SECUNDARIA.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="flex min-h-12 items-center rounded-md px-4 font-semibold text-tinta hover:bg-marfil">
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
