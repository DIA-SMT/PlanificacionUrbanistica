"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import type { ResultadoBusqueda } from "@/lib/search/indice";

interface Grupo {
  categoria: string;
  total: number;
  resultados: ResultadoBusqueda[];
}

const SUGERENCIAS = ["kiosco", "R2a", "24 de Setiembre", "FOS", "factibilidad", "Ordenanza 2648"];

/** Buscador general con resultados agrupados por categoría. `variante="hero"` es la versión destacada de la portada. */
export function Buscador({ autoFocus = false, variante = "panel" }: { autoFocus?: boolean; variante?: "panel" | "hero" }) {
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
        <label htmlFor={id} className={hero ? "mb-2 block text-sm font-bold text-ink" : "sr-only"}>
          Buscá calles, distritos, actividades, ordenanzas, artículos, planillas o trámites
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-primary" aria-hidden />
          <input
            id={id}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus={autoFocus}
            autoComplete="off"
            placeholder="Ej.: panadería, C1a, Av. Mate de Luna, artículo 21…"
            aria-describedby={`${id}-estado`}
            className={`w-full rounded-full border border-line bg-white pl-12 pr-5 text-ink placeholder:text-ink-soft/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 ${hero ? "h-14 text-[1.05rem] shadow-[var(--shadow-soft)]" : "h-12"}`}
          />
        </div>
      </form>

      {consulta.length < 2 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-soft">Probá con:</span>
          {SUGERENCIAS.map((s) => (
            <button key={s} type="button" onClick={() => setQ(s)} className="min-h-9 rounded-full border border-line bg-white px-3 text-sm font-semibold text-ink transition hover:border-primary/40 hover:text-primary">
              {s}
            </button>
          ))}
        </div>
      )}

      <p id={`${id}-estado`} role="status" className="sr-only">
        {estado === "cargando" ? "Buscando…" : visibles ? `${visibles.reduce((a, g) => a + g.total, 0)} resultados` : ""}
      </p>

      {consulta.length >= 2 && (
        <div className={`mt-3 max-h-[60vh] overflow-y-auto rounded-[1.25rem] bg-white p-2 ring-1 ring-line/70 ${hero ? "absolute inset-x-0 z-30 shadow-[var(--shadow-lift)]" : ""}`}>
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
