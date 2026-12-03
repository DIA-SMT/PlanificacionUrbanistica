"use client";

import { useId, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Download, Search, X } from "lucide-react";
import { btn, campo, EmptyState } from "@/components/ui/primitivas";
import { coincide, normalizar, puntaje } from "@/lib/search/normalizar";

export interface CalleFila {
  id: number;
  nombre: string;
  codigo: string;
  cuadrante: string;
  tramo: string;
  tipo: string;
  slide: number;
}

const POR_PAGINA = 50;

const csv = (filas: CalleFila[]) =>
  "﻿" + ["Nombre;Código;Cuadrante;Tramo;Tipo", ...filas.map((c) => [c.nombre, c.codigo, c.cuadrante, c.tramo, c.tipo].map((v) => `"${v.replace(/"/g, '""')}"`).join(";"))].join("\r\n");

export function BuscadorCalles({ calles }: { calles: CalleFila[] }) {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [cuadrante, setCuadrante] = useState("");
  const [tipo, setTipo] = useState("");
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  const listaId = useId();

  const cuadrantes = useMemo(() => [...new Set(calles.map((c) => c.cuadrante).filter(Boolean))].sort(), [calles]);
  const tipos = useMemo(() => [...new Set(calles.map((c) => c.tipo).filter(Boolean))].sort(), [calles]);
  const nombres = useMemo(() => [...new Set(calles.map((c) => c.nombre))], [calles]);

  const filtradas = useMemo(() => {
    const base = calles.filter((c) => (!cuadrante || c.cuadrante === cuadrante) && (!tipo || c.tipo === tipo));
    const t = q.trim();
    if (!t) return base;
    const porCodigo = normalizar(t);
    return base
      .map((c) => ({ c, p: normalizar(c.codigo) === porCodigo ? 1000 : coincide(c.nombre, t) ? puntaje(c.nombre, t) : 0 }))
      .filter((x) => x.p > 0)
      .sort((a, b) => b.p - a.p || a.c.nombre.localeCompare(b.c.nombre, "es"))
      .map((x) => x.c);
  }, [calles, q, cuadrante, tipo]);

  const sugerencias = useMemo(() => {
    const t = q.trim();
    if (t.length < 2) return [];
    return nombres.filter((n) => coincide(n, t)).slice(0, 12);
  }, [nombres, q]);

  const descargar = () => {
    const url = URL.createObjectURL(new Blob([csv(filtradas)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "nomenclador-calles.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibles = filtradas.slice(0, mostrar);
  const hayFiltros = Boolean(q || cuadrante || tipo);

  return (
    <div>
      <div className="rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-6">
        <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr]">
          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Nombre o código de la calle</span>
            <span className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" aria-hidden />
              <input
                type="search"
                className={`${campo} pl-9`}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setMostrar(POR_PAGINA);
                }}
                placeholder="Ej.: San Martín, Mate de Luna, 24 de Septiembre"
                list={listaId}
                autoComplete="off"
              />
              <datalist id={listaId}>
                {sugerencias.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </span>
          </label>
          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Cuadrante</span>
            <select className={campo} value={cuadrante} onChange={(e) => setCuadrante(e.target.value)}>
              <option value="">Todos</option>
              {cuadrantes.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Tipo</span>
            <select className={campo} value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="">Todos</option>
              {tipos.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-soft" role="status" aria-live="polite">
            <strong className="text-ink">{filtradas.length}</strong> de {calles.length} registros
          </p>
          <div className="flex flex-wrap gap-2">
            {hayFiltros && (
              <button
                type="button"
                className={btn.neutro}
                onClick={() => {
                  setQ("");
                  setCuadrante("");
                  setTipo("");
                }}
              >
                <X className="size-4" aria-hidden /> Limpiar
              </button>
            )}
            <button type="button" className={btn.suave} onClick={descargar} disabled={!filtradas.length}>
              <Download className="size-4" aria-hidden /> Descargar listado (CSV)
            </button>
          </div>
        </div>
      </div>

      {filtradas.length === 0 ? (
        <div className="mt-6">
          <EmptyState title="No encontramos calles con esos datos">Probá con otra forma de escribir el nombre (sin “Av.” o “Pje.”) o quitá los filtros. La búsqueda no distingue mayúsculas ni tildes.</EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-6 overflow-x-auto rounded-2xl bg-white shadow-[var(--shadow-soft)] ring-1 ring-line/70">
            <table className="w-full min-w-[40rem] border-collapse text-sm">
              <caption className="sr-only">Nomenclador de calles: nombre, código, cuadrante, tramo y tipo</caption>
              <thead>
                <tr className="bg-canvas text-left text-xs font-bold uppercase tracking-wide text-ink-soft">
                  <th scope="col" className="px-4 py-3">Nombre</th>
                  <th scope="col" className="px-4 py-3">Código</th>
                  <th scope="col" className="px-4 py-3">Cuadrante</th>
                  <th scope="col" className="px-4 py-3">Tramo</th>
                  <th scope="col" className="px-4 py-3">Tipo</th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((c) => (
                  <tr key={c.id} className="border-t border-line">
                    <th scope="row" className="px-4 py-2.5 text-left font-bold text-ink">{c.nombre}</th>
                    <td className="px-4 py-2.5 tabular-nums text-ink">{c.codigo || <span aria-label="Sin dato">—</span>}</td>
                    <td className="px-4 py-2.5 text-ink">{c.cuadrante || <span aria-label="Sin dato">—</span>}</td>
                    <td className="px-4 py-2.5 text-ink-soft">{c.tramo || <span aria-label="Sin dato">—</span>}</td>
                    <td className="px-4 py-2.5 text-ink-soft">{c.tipo || <span aria-label="Sin dato">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtradas.length > mostrar && (
            <div className="mt-4 text-center">
              <button type="button" className={btn.secundario} onClick={() => setMostrar((m) => m + 100)}>
                Ver más ({filtradas.length - mostrar} restantes)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
