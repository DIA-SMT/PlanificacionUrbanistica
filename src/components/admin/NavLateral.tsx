"use client";

// Navegación lateral del panel. En pantallas chicas se pliega detrás de un botón de menú.
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, Building2, ClipboardCheck, FileUp, HelpCircle, History, LayoutDashboard, ListChecks, Megaphone, Menu, UserRound, Users, X, type LucideIcon } from "lucide-react";

const ICONOS = {
  inicio: LayoutDashboard,
  revision: ClipboardCheck,
  importacion: FileUp,
  institucional: Building2,
  novedades: Megaphone,
  preguntas: HelpCircle,
  tramites: ListChecks,
  migue: Bot,
  usuarios: Users,
  auditoria: History,
  cuenta: UserRound,
} satisfies Record<string, LucideIcon>;

export type IconoNav = keyof typeof ICONOS;

export interface ItemNav {
  href: string;
  etiqueta: string;
  icono: IconoNav;
  grupo: string;
}

export function NavLateral({ items, pie }: { items: ItemNav[]; pie: ReactNode }) {
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);

  // Escape cierra el menú móvil.
  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abierto]);

  const activo = (href: string) => (href === "/admin" ? ruta === "/admin" : ruta === href || ruta.startsWith(`${href}/`));
  const grupos = [...new Set(items.map((i) => i.grupo))];

  return (
    <>
      {/* Barra superior (sólo móvil) */}
      <div className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 lg:hidden">
        <Link href="/admin" className="flex items-center gap-2.5 font-extrabold text-ink">
          <span className="leaf h-3 w-5" aria-hidden />
          Administración
        </Link>
        <button
          type="button"
          onClick={() => setAbierto((v) => !v)}
          aria-expanded={abierto}
          aria-controls="nav-admin"
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold text-ink"
        >
          {abierto ? <X className="size-4" aria-hidden /> : <Menu className="size-4" aria-hidden />}
          {abierto ? "Cerrar" : "Menú"}
        </button>
      </div>

      {abierto && <button type="button" aria-label="Cerrar el menú" tabIndex={-1} onClick={() => setAbierto(false)} className="fixed inset-0 z-40 bg-institucional/40 lg:hidden" />}

      <aside
        id="nav-admin"
        className={`${abierto ? "flex" : "hidden"} fixed inset-y-0 left-0 z-50 w-[19rem] max-w-[88vw] flex-col border-r border-line bg-white shadow-[var(--shadow-lift)] lg:sticky lg:top-0 lg:z-auto lg:flex lg:h-dvh lg:w-72 lg:shrink-0 lg:shadow-none`}
      >
        <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5">
          <Link href="/admin" className="block">
            <span className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.14em] text-primary">
              <span className="leaf h-3 w-5" aria-hidden />
              Administración
            </span>
            <span className="mt-1 block text-lg font-extrabold leading-tight tracking-[-0.01em] text-ink">Planificación Urbanística</span>
          </Link>
          <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar el menú" className="grid size-10 place-items-center rounded-full border border-line text-ink lg:hidden">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <nav aria-label="Secciones del panel" className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4">
          {grupos.map((grupo) => (
            <div key={grupo} className="mt-4 first:mt-1">
              <p className="px-3 pb-1.5 text-[0.7rem] font-bold uppercase tracking-[0.12em] text-ink-soft">{grupo}</p>
              <ul className="space-y-0.5">
                {items
                  .filter((i) => i.grupo === grupo)
                  .map((i) => {
                    const Icono = ICONOS[i.icono];
                    const esActivo = activo(i.href);
                    return (
                      <li key={i.href}>
                        <Link
                          href={i.href}
                          aria-current={esActivo ? "page" : undefined}
                          onClick={() => setAbierto(false)}
                          className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[0.95rem] font-bold transition ${esActivo ? "bg-tono-azul text-tono-azul-fg" : "text-ink hover:bg-canvas"}`}
                        >
                          <Icono className={`size-[1.15rem] shrink-0 ${esActivo ? "text-primary" : "text-ink-soft"}`} aria-hidden />
                          {i.etiqueta}
                        </Link>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-line p-4">{pie}</div>
      </aside>
    </>
  );
}
