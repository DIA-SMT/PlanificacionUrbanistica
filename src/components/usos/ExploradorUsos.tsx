"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, LayoutList, MapPinned, Search, Table2, X } from "lucide-react";
import type { Actividad, CategoriaUso, ColumnaUso, EntradaLeyenda } from "@/lib/data/types";
import { coincide } from "@/lib/search/normalizar";
import { clasificarUso, explicarRequerimiento } from "@/lib/usos/clasificar";
import { COLOR_USO as COLOR, PastillaUso as Pastilla } from "@/components/usos/PastillaUso";
import { Aviso, btn, campo, EmptyState } from "@/components/ui/primitivas";

export interface HojaResumen {
  hoja: number;
  slide: number;
  leyenda: EntradaLeyenda[];
  llamadasColumna: Record<string, string[]>;
  notas: string[];
}

interface Props {
  actividades: Actividad[];
  columnas: ColumnaUso[];
  categorias: CategoriaUso[];
  hojas: HojaResumen[];
  /** Distritos sin columna en las planillas (requieren evaluación). */
  fueraDePlanilla: { codigo: string; nombre: string }[];
}

const POR_PAGINA = { simple: 15, matriz: 40 };

export function ExploradorUsos({ actividades, columnas, categorias, hojas, fueraDePlanilla }: Props) {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [categoria, setCategoria] = useState(params.get("categoria") ?? "");
  const [distrito, setDistrito] = useState(params.get("distrito") ?? "");
  // Desde el plano de la ciudad se llega con ?distrito=X&permitidas=1.
  const [soloPermitidas, setSoloPermitidas] = useState(params.get("permitidas") === "1");
  const [vista, setVista] = useState<"simple" | "matriz">("simple");
  const [pagina, setPagina] = useState(0);
  const [abierta, setAbierta] = useState<string | null>(params.get("actividad"));

  const hojaDe = useMemo(() => new Map(hojas.map((h) => [h.hoja, h])), [hojas]);
  const columnaDe = (cod: string) => columnas.find((c) => c.distritos.includes(cod));
  const todosDistritos = useMemo(() => [...columnas.flatMap((c) => c.distritos.map((d) => ({ codigo: d, grupo: c.grupo }))), ...fueraDePlanilla.map((d) => ({ codigo: d.codigo, grupo: "Sin columna en las planillas" }))], [columnas, fueraDePlanilla]);

  const filtradas = useMemo(() => {
    const idDirecto = params.get("actividad");
    const colDistrito = distrito && soloPermitidas ? columnas.find((c) => c.distritos.includes(distrito)) : undefined;
    return actividades.filter((a) => {
      if (distrito && soloPermitidas && (!colDistrito || (a.celdas[colDistrito.clave] ?? "").trim() !== "*")) return false;
      if (q.trim() && !(coincide(`${a.nombre} ${a.categoria ?? ""} ${a.rubro ?? ""} ${a.observaciones}`, q) || a.id === q.trim())) return false;
      if (categoria && a.categoriaId !== categoria) return false;
      if (!q.trim() && !categoria && idDirecto && abierta === idDirecto && a.id !== idDirecto) return false;
      return true;
    });
  }, [actividades, q, categoria, params, abierta, distrito, soloPermitidas, columnas]);

  const porPagina = POR_PAGINA[vista];
  const paginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const pag = Math.min(pagina, paginas - 1);
  const visibles = filtradas.slice(pag * porPagina, (pag + 1) * porPagina);
  const reset = () => setPagina(0);

  const resultado = (a: Actividad, cod: string) => {
    const col = columnaDe(cod);
    return clasificarUso(col ? a.celdas[col.clave] : undefined, hojaDe.get(a.hoja)?.leyenda ?? [], Boolean(col));
  };

  return (
    <div>
      <div className="rounded-lg bg-surface p-4 shadow-eu border border-trazo sm:p-6">
        <div className="grid gap-3 lg:grid-cols-[1.6fr_1fr_1fr]">
          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Actividad, rubro o palabra clave</span>
            <span className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary" aria-hidden />
              <input className={`${campo} pl-9`} type="search" value={q} onChange={(e) => { setQ(e.target.value); reset(); }} placeholder="Ej.: panadería, taller, consultorio…" />
            </span>
          </label>
          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Categoría</span>
            <select className={campo} value={categoria} onChange={(e) => { setCategoria(e.target.value); reset(); }}>
              <option value="">Todas las categorías</option>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1">
            <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Distrito</span>
            <select className={campo} value={distrito} onChange={(e) => { setDistrito(e.target.value); reset(); }}>
              <option value="">Sin elegir (ver todos)</option>
              {todosDistritos.map((d) => (
                <option key={d.codigo} value={d.codigo}>
                  {d.codigo} — {d.grupo}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p role="status" className="text-sm text-ink-soft">
            <strong className="text-ink">{filtradas.length}</strong> {filtradas.length === 1 ? "actividad" : "actividades"}
            {distrito && (
              <>
                {" "}
                · consultando el distrito <strong className="text-ink">{distrito}</strong>
              </>
            )}
          </p>
          {distrito && (
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-bold text-ink">
              <input type="checkbox" checked={soloPermitidas} onChange={(e) => { setSoloPermitidas(e.target.checked); reset(); }} className="size-4 accent-primary" />
              Sólo las permitidas (*) en {distrito}
            </label>
          )}
          {(q || categoria || distrito) && (
            <button type="button" className={btn.neutro} onClick={() => { setQ(""); setCategoria(""); setDistrito(""); setSoloPermitidas(false); setAbierta(null); reset(); }}>
              <X className="size-4" aria-hidden /> Limpiar
            </button>
          )}
          <div className="ml-auto flex rounded-md border border-trazo bg-surface p-1" role="group" aria-label="Tipo de vista">
            <button type="button" aria-pressed={vista === "simple"} onClick={() => { setVista("simple"); reset(); }} className={`inline-flex min-h-9 items-center gap-1.5 rounded-[0.3rem] px-3 text-sm font-bold ${vista === "simple" ? "bg-tinta text-sobre-solido" : "text-ink-soft"}`}>
              <LayoutList className="size-4" aria-hidden /> Vista simple
            </button>
            <button type="button" aria-pressed={vista === "matriz"} onClick={() => { setVista("matriz"); reset(); }} className={`inline-flex min-h-9 items-center gap-1.5 rounded-[0.3rem] px-3 text-sm font-bold ${vista === "matriz" ? "bg-tinta text-sobre-solido" : "text-ink-soft"}`}>
              <Table2 className="size-4" aria-hidden /> Matriz técnica
            </button>
          </div>
        </div>
      </div>

      {filtradas.length === 0 ? (
        <div className="mt-6">
          <EmptyState icon={<Search className="size-6" aria-hidden />} title="No encontramos esa actividad en las planillas">
            Probá con otra palabra o elegí una categoría. Si la actividad no figura, el Art. 22.º del Código trata los usos no consignados:{" "}
            <Link href="/normativa/codigo/articulo-22" className="font-bold text-primary hover:underline">
              leer el artículo
            </Link>
            .
          </EmptyState>
        </div>
      ) : vista === "simple" ? (
        <ul className="mt-6 grid gap-3">
          {visibles.map((a) => {
            const h = hojaDe.get(a.hoja);
            const abiertaAhora = abierta === a.id;
            const r = distrito ? resultado(a, distrito) : null;
            return (
              <li key={a.id} className="rounded-md bg-surface shadow-eu border border-trazo">
                <button type="button" aria-expanded={abiertaAhora} onClick={() => setAbierta(abiertaAhora ? null : a.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-md p-4 text-left transition hover:bg-canvas/60 sm:p-5">
                  <span className="min-w-0 flex-1 basis-64">
                    <span className="block font-extrabold text-ink">{a.nombre}</span>
                    <span className="block text-sm text-ink-soft">{[a.categoria, a.rubro].filter(Boolean).join(" · ")}</span>
                  </span>
                  {r ? <Pastilla estado={r.estado}>{r.estado === "condicionado" ? `${r.etiqueta}: ${r.valor}` : r.etiqueta}</Pastilla> : <span className="text-sm text-ink-soft">Figura con símbolo en {Object.keys(a.celdas).length} de {columnas.length} columnas</span>}
                  <ChevronRight className={`size-5 shrink-0 text-primary transition ${abiertaAhora ? "rotate-90" : ""}`} aria-hidden />
                </button>
                {abiertaAhora && (
                  <div className="border-t border-line p-4 sm:p-5">
                    {r && <Aviso tipo={r.estado === "condicionado" ? "advertencia" : "info"} className="mb-4"><strong>Distrito {distrito}:</strong> {r.explicacion}</Aviso>}
                    <h3 className="text-sm font-bold uppercase tracking-wide text-ink-soft">Qué dice la planilla en cada distrito</h3>
                    <ul className="mt-3 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
                      {columnas.map((c) => {
                        const res = clasificarUso(a.celdas[c.clave], h?.leyenda ?? []);
                        return (
                          <li key={c.clave} className={`flex items-center justify-between gap-2 rounded-md px-3 py-2 ${distrito && c.distritos.includes(distrito) ? "ring-2 ring-primary" : ""} ${COLOR[res.estado]}`}>
                            <span className="font-bold">{c.etiqueta}</span>
                            <span className="text-right text-xs font-semibold">{res.estado === "permitido" ? "Permitido (*)" : res.estado === "condicionado" ? `Condicionado: ${res.valor}` : "Sin símbolo"}</span>
                          </li>
                        );
                      })}
                    </ul>
                    <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-3">
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Estacionamiento</dt>
                        <dd className="mt-1 text-ink">{explicarRequerimiento(a.estacionamiento, h?.leyenda ?? [], "estacionamiento")}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Carga y descarga</dt>
                        <dd className="mt-1 text-ink">{explicarRequerimiento(a.carga, h?.leyenda ?? [], "carga")}</dd>
                      </div>
                      <div>
                        <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Observaciones</dt>
                        <dd className="mt-1 text-ink">{a.observaciones || "Sin observaciones en la planilla."}</dd>
                      </div>
                    </dl>
                    {h && h.leyenda.length > 0 && (
                      <details className="mt-4 rounded-md bg-canvas px-4 py-3 text-sm">
                        <summary className="cursor-pointer font-bold text-ink">Referencias y notas de la hoja {a.hoja}/63</summary>
                        <ul className="mt-2 grid gap-1.5 text-ink-soft">
                          {h.leyenda.map((l, i) => (
                            <li key={i}>
                              <strong className="text-ink">{l.simbolo === "" ? "(celda en blanco)" : l.simbolo ?? "—"}</strong> {l.texto}
                            </li>
                          ))}
                          {h.notas.map((n) => (
                            <li key={n} className="font-semibold">
                              {n}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    {a.revisar.length > 0 && <p className="mt-3 text-xs text-ejecucion">En revisión: {a.revisar.join(" ")}</p>}
                    <p className="mt-3 text-xs text-ink-soft">
                      <strong>Fuente:</strong> Planillas de usos del suelo, hoja {a.hoja}/63 (diapositiva {a.slide}) — Código de Planeamiento Urbano, Ordenanza N.º 2648/98.{" "}
                      <Link href={`/uso-del-suelo/hoja/${a.hoja}`} className="font-bold text-primary hover:underline">
                        Ver la hoja completa
                      </Link>
                    </p>
                    <Link href={`/uso-del-suelo/ubicacion?actividad=${a.id}#paso-ubicacion`} className={`${btn.suave} mt-4`}>
                      <MapPinned className="size-4" aria-hidden /> ¿Se permite en mi ubicación?
                    </Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="relative mt-6 overflow-x-auto rounded-md bg-surface shadow-eu border border-trazo">
          <table className="w-max min-w-full border-collapse text-xs">
            <caption className="sr-only">Matriz de usos del suelo por distrito con los símbolos originales de las planillas</caption>
            <thead>
              <tr className="bg-canvas text-ink">
                <th scope="col" className="sticky left-0 z-10 min-w-56 bg-canvas px-3 py-2 text-left font-bold">Actividad</th>
                {columnas.map((c) => (
                  <th key={c.clave} scope="col" title={c.grupo} className={`px-1.5 py-2 text-center font-bold ${distrito && c.distritos.includes(distrito) ? "bg-tono-azul text-primary" : ""}`}>
                    {c.etiqueta}
                  </th>
                ))}
                <th scope="col" className="px-2 py-2 font-bold">Estac.</th>
                <th scope="col" className="px-2 py-2 font-bold">Carga</th>
                <th scope="col" className="px-2 py-2 font-bold">Hoja</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((a) => (
                <tr key={a.id} className="border-t border-line">
                  <th scope="row" className="sticky left-0 z-10 max-w-64 bg-surface px-3 py-1.5 text-left font-semibold text-ink">
                    <button type="button" className="text-left hover:text-primary hover:underline" onClick={() => { setVista("simple"); setQ(a.nombre); setAbierta(a.id); reset(); }}>
                      {a.nombre}
                    </button>
                  </th>
                  {columnas.map((c) => {
                    const v = a.celdas[c.clave] ?? "";
                    return (
                      <td key={c.clave} className={`px-1.5 py-1.5 text-center font-bold ${v === "*" ? "text-finalizado" : v ? "bg-ejecucion-bg text-ejecucion" : "text-line"} ${distrito && c.distritos.includes(distrito) ? "bg-tono-azul/60" : ""}`}>
                        {v || <span aria-label="sin símbolo">·</span>}
                      </td>
                    );
                  })}
                  <td className="px-2 py-1.5 text-center text-ink">{a.estacionamiento}</td>
                  <td className="px-2 py-1.5 text-center text-ink">{a.carga}</td>
                  <td className="px-2 py-1.5 text-center">
                    <Link href={`/uso-del-suelo/hoja/${a.hoja}`} className="font-bold text-primary hover:underline">
                      {a.hoja}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {paginas > 1 && (
        <nav aria-label="Paginación" className="mt-5 flex items-center justify-center gap-3">
          <button type="button" disabled={pag === 0} onClick={() => setPagina(pag - 1)} className={`${btn.neutro} disabled:opacity-40`}>
            <ChevronLeft className="size-4" aria-hidden /> Anterior
          </button>
          <span className="text-sm font-semibold text-ink-soft">
            Página {pag + 1} de {paginas}
          </span>
          <button type="button" disabled={pag >= paginas - 1} onClick={() => setPagina(pag + 1)} className={`${btn.neutro} disabled:opacity-40`}>
            Siguiente <ChevronRight className="size-4" aria-hidden />
          </button>
        </nav>
      )}
    </div>
  );
}
