"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import type { ResultadoBusqueda } from "@/lib/search/indice";

interface Grupo {
  categoria: string;
  total: number;
  resultados: ResultadoBusqueda[];
}

const SUGERENCIAS = ["kiosco", "R2a", "24 de Setiembre", "FOS", "factibilidad", "Ordenanza 2648"];

/**
 * Buscador general con resultados agrupados por categoría. `variante="hero"` es la versión destacada;
 * `variante="estudio"` es la de la portada "Estudio urbano" (líneas finas, botón de envío). En todas,
 * Enter y el botón hacen exactamente lo mismo.
 */
export function Buscador({ autoFocus = false, variante = "panel" }: { autoFocus?: boolean; variante?: "panel" | "hero" | "estudio" }) {
  const id = useId();
  const [q, setQ] = useState("");
  const [grupos, setGrupos] = useState<Grupo[] | null>(null);
  const [estado, setEstado] = useState<"inactivo" | "cargando" | "error">("inactivo");
  const ultimo = useRef(0);
  const consulta = q.trim();

  useEffect(() => {
    if (consulta.length < 2) return;
    const n = ++ultimo.current;
    const t = setTimeout(async () => {
      setEstado("cargando");
      try {
        const res = await fetch(`/api/buscar?q=${encodeURIComponent(consulta)}`);
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { grupos: Grupo[] };
        if (n === ultimo.current) {
          setGrupos(data.grupos);
          setEstado("inactivo");
        }
      } catch {
        if (n === ultimo.current) setEstado("error");
      }
    }, 220);
    return () => clearTimeout(t);
  }, [consulta]);

  const registrar = () => {
    if (consulta.length >= 2) void fetch(`/api/buscar?q=${encodeURIComponent(consulta)}&registrar=1`).catch(() => {});
  };

  const hero = variante === "hero";
  const estudio = variante === "estudio";
  const visibles = consulta.length >= 2 ? grupos : null;
  return (
    <div className="relative">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          registrar();
        }}
      >
        <label htmlFor={id} className={estudio ? "mb-2.5 block text-[0.95rem] font-bold text-tinta" : hero ? "mb-2 block text-sm font-bold text-ink" : "sr-only"}>
          {estudio ? "¿Qué necesitás consultar?" : "Buscá calles, distritos, actividades, ordenanzas, artículos, planillas o trámites"}
        </label>
        <div className="relative">
          <Search className={`pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 ${estudio ? "text-tinta" : "text-primary"}`} aria-hidden />
          <input
            id={id}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus={autoFocus}
            autoComplete="off"
            placeholder={estudio ? "Buscá una calle, distrito, actividad o trámite…" : "Ej.: panadería, C1a, Av. Mate de Luna, artículo 21…"}
            aria-describedby={`${id}-estado`}
            className={
              estudio
                ? "h-14 w-full rounded-md border border-trazo-fuerte bg-white pl-12 pr-[4.25rem] text-[1.02rem] text-tinta placeholder:text-ink-soft/80 focus:border-accion focus:outline-none focus:ring-2 focus:ring-accion/25"
                : `w-full rounded-full border border-line bg-white pl-12 pr-5 text-ink placeholder:text-ink-soft/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 ${hero ? "h-14 text-[1.05rem] shadow-[var(--shadow-soft)]" : "h-12"}`
            }
          />
          {estudio && (
            <button type="submit" className="absolute inset-y-0 right-0 grid w-14 place-items-center rounded-r-md bg-tinta text-white transition hover:bg-accion">
              <ArrowRight className="eu-flecha size-5" aria-hidden />
              <span className="sr-only">Buscar</span>
            </button>
          )}
        </div>
      </form>

      {consulta.length < 2 &&
        (estudio ? (
          <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
            <span>Probá con:</span>
            {SUGERENCIAS.map((s) => (
              <button key={s} type="button" onClick={() => setQ(s)} className="eu-subrayado min-h-8 font-semibold text-tinta hover:text-accion">
                {s}
              </button>
            ))}
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Probá con:</span>
            {SUGERENCIAS.map((s) => (
              <button key={s} type="button" onClick={() => setQ(s)} className="min-h-9 rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink transition hover:border-primary/40 hover:text-primary">
                {s}
              </button>
            ))}
          </div>
        ))}

      <p id={`${id}-estado`} role="status" className="sr-only">
        {estado === "cargando" ? "Buscando…" : visibles ? `${visibles.reduce((a, g) => a + g.total, 0)} resultados` : ""}
      </p>

      {consulta.length >= 2 && (
        <div className={`mt-3 max-h-[60vh] overflow-y-auto bg-white p-2 ${estudio ? "absolute inset-x-0 z-30 rounded-md border border-trazo shadow-[var(--shadow-lift)]" : `rounded-[1.25rem] ring-1 ring-line/70 ${hero ? "absolute inset-x-0 z-30 shadow-[var(--shadow-lift)]" : ""}`}`}>
          {estado === "error" && <p className="px-3 py-4 text-sm text-pendiente">No pudimos buscar en este momento. Probá de nuevo.</p>}
          {!visibles && estado !== "error" && (
            <div className="grid gap-2 p-2" aria-hidden>
              <div className="skeleton h-10" />
              <div className="skeleton h-10" />
              <div className="skeleton h-10" />
            </div>
          )}
          {visibles && visibles.length === 0 && estado !== "error" && (
            <p className="px-3 py-4 text-sm text-ink-soft">
              No encontramos resultados para <strong className="text-ink">“{consulta}”</strong>. Revisá la escritura o consultá a la Dirección.
            </p>
          )}
          {visibles?.map((g) => (
            <section key={g.categoria} aria-label={g.categoria} className="pb-1">
              <h3 className="flex items-center gap-2 px-3 pb-1 pt-3 text-xs font-bold uppercase tracking-wide text-ink-soft">
                {g.categoria}
                <span className="rounded-full bg-canvas px-2 py-0.5 text-[0.7rem] text-ink-soft">{g.total}</span>
              </h3>
              <ul>
                {g.resultados.map((r) => (
                  <li key={r.href + r.titulo}>
                    <Link href={r.href} onClick={registrar} className="block rounded-xl px-3 py-2 transition hover:bg-canvas">
                      <span className="block font-bold text-ink">{r.titulo}</span>
                      {r.detalle && <span className="block text-sm text-ink-soft">{r.detalle}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
