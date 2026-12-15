"use client";

import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap } from "leaflet";
import { ArrowLeft, Download, Layers, Lock, Maximize2, Minimize2 } from "lucide-react";
import { btn } from "@/components/ui/primitivas";
import { PlanoCiudad } from "./PlanoCiudad";
import type { DistritosPlano } from "@/lib/mapa/distritos-plano";

export interface ZonaActiva {
  /** Fracciones (0–1) sobre la imagen, con origen arriba a la izquierda. */
  x: number;
  y: number;
  w: number;
  h: number;
  destino: string;
  etiqueta: string;
}

export interface VistaPlano {
  id: string;
  titulo: string;
  grupo: "ciudad" | "general" | "cuadrante" | "sector";
  cuadrante?: string;
  padre?: string;
  url: string;
  w: number;
  h: number;
  /** Recorte de la lámina que corresponde a esta vista (fracciones desde cada borde). */
  recorte?: { l: number; t: number; r: number; b: number } | null;
  zonas: ZonaActiva[];
  fuente: string;
  fecha: string;
  descarga: string;
}

const CAPAS_SIN_DATOS = ["Parcelas y padrones", "Restricciones y afectaciones", "Patrimonio"];

export function VisorPlanos({ vistas, inicial, capasPdf, buscar = "", distritos }: { vistas: VistaPlano[]; inicial: string; capasPdf: string[]; buscar?: string; distritos?: DistritosPlano }) {
  const [vistaId, setVistaId] = useState(inicial);
  const [completa, setCompleta] = useState(false);
  const [panel, setPanel] = useState(false);
  const [zonasVisibles, setZonasVisibles] = useState(true);
  const cont = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const mapa = useRef<LeafletMap | null>(null);
  const vista = vistas.find((v) => v.id === vistaId) ?? vistas[0];

  useEffect(() => {
    let cancelado = false;
    // El plano de la ciudad tiene su propio mapa (PlanoCiudad).
    if (vista.grupo === "ciudad") return;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelado || !cont.current) return;
      mapa.current?.remove();
      const { w, h } = vista;
      const total: [[number, number], [number, number]] = [
        [0, 0],
        [h, w],
      ];
      const rc = vista.recorte;
      // Coordenadas locales de la imagen (CRS.Simple): no hay georreferenciación.
      const area: [[number, number], [number, number]] = rc
        ? [
            [h * rc.b, w * rc.l],
            [h * (1 - rc.t), w * (1 - rc.r)],
          ]
        : total;
      // zoomAnimation: false → al cambiar de lámina el mapa se destruye y una animación en curso fallaría.
      const m = L.map(cont.current, { crs: L.CRS.Simple, minZoom: -5, maxZoom: 2, zoomSnap: 0.25, attributionControl: false, zoomAnimation: false, maxBounds: area, maxBoundsViscosity: 0.9 });
      L.imageOverlay(vista.url, total, { alt: vista.titulo }).addTo(m);
      m.fitBounds(area);
      m.setMinZoom(m.getZoom() - 0.5);
      if (zonasVisibles)
        for (const z of vista.zonas) {
          const r = L.rectangle(
            [
              [h * (1 - z.y - z.h), w * z.x],
              [h * (1 - z.y), w * (z.x + z.w)],
            ],
            { color: "#0066ff", weight: 2, fillColor: "#f4dc00", fillOpacity: 0.12 },
          ).addTo(m);
          r.bindTooltip(z.etiqueta, { sticky: true });
          r.on("click", () => setVistaId(z.destino));
          const el = r.getElement() as HTMLElement | undefined;
          if (el) {
            el.setAttribute("tabindex", "0");
            el.setAttribute("role", "button");
            el.setAttribute("aria-label", z.etiqueta);
            el.addEventListener("keydown", (e) => {
              if ((e as KeyboardEvent).key === "Enter" || (e as KeyboardEvent).key === " ") setVistaId(z.destino);
            });
          }
        }
      mapa.current = m;
    })();
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, [vista, zonasVisibles]);

  useEffect(() => {
    const alCambiar = () => {
      setCompleta(document.fullscreenElement === marco.current);
      setTimeout(() => mapa.current?.invalidateSize(), 80);
    };
    document.addEventListener("fullscreenchange", alCambiar);
    return () => document.removeEventListener("fullscreenchange", alCambiar);
  }, []);

  const alternarCompleta = () => (document.fullscreenElement ? document.exitFullscreen() : marco.current?.requestFullscreen?.());
  const cuadrantes = vistas.filter((v) => v.grupo === "cuadrante");
  const hermanos = vista.grupo === "sector" ? vistas.filter((v) => v.padre === vista.padre) : vistas.filter((v) => v.padre === vista.id);
  const chip = (activo: boolean) => `inline-flex min-h-10 items-center rounded-md px-4 text-sm font-bold transition ${activo ? "bg-accion text-sobre-solido" : "border border-trazo bg-surface text-tinta hover:border-accion"}`;

  return (
    // `isolate`: las capas de Leaflet (z-index 400–1000) quedan contenidas y no tapan el encabezado fijo.
    <div ref={marco} className="isolate flex flex-col overflow-hidden rounded-lg bg-surface shadow-eu border border-trazo">
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <button type="button" className={chip(vista.grupo === "ciudad")} aria-pressed={vista.grupo === "ciudad"} onClick={() => setVistaId("ciudad")}>
          Plano de la ciudad
        </button>
        <button type="button" className={chip(vista.grupo !== "ciudad")} aria-pressed={vista.grupo !== "ciudad"} onClick={() => setVistaId("general")}>
          <span className="sm:hidden">Láminas 2017</span>
          <span className="hidden sm:inline">Láminas del Código 2017</span>
        </button>
        <span className="ml-auto flex gap-2">
          <button type="button" className={btn.neutro} aria-expanded={panel} onClick={() => setPanel((p) => !p)}>
            <Layers className="size-4" aria-hidden /> Capas
          </button>
          <button type="button" className={btn.neutro} onClick={alternarCompleta}>
            {completa ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
            <span className="hidden sm:inline">{completa ? "Salir" : "Pantalla completa"}</span>
            <span className="sr-only sm:hidden">{completa ? "Salir de pantalla completa" : "Pantalla completa"}</span>
          </button>
        </span>
      </div>

      {vista.grupo !== "ciudad" && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-canvas px-3 py-2">
          <span className="mr-1 text-xs font-bold uppercase tracking-wide text-ink-soft">Lámina</span>
          <button type="button" className={chip(vista.grupo === "general")} aria-pressed={vista.grupo === "general"} onClick={() => setVistaId("general")}>
            Cuadrantes
          </button>
          {cuadrantes.map((c) => (
            <button key={c.id} type="button" className={chip(vista.id === c.id || vista.padre === c.id)} aria-pressed={vista.id === c.id || vista.padre === c.id} onClick={() => setVistaId(c.id)}>
              <span className="sm:hidden">{c.cuadrante}</span>
              <span className="hidden sm:inline">{c.titulo.replace("Cuadrante ", "")}</span>
            </button>
          ))}
        </div>
      )}

      {hermanos.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-canvas px-3 py-2">
          {vista.grupo === "sector" && vista.padre && (
            <button type="button" className={`${btn.texto} mr-2 text-sm`} onClick={() => setVistaId(vista.padre!)}>
              <ArrowLeft className="size-4" aria-hidden /> Cuadrante
            </button>
          )}
          <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Sectores</span>
          {hermanos.map((s, i) => (
            <button key={s.id} type="button" aria-label={s.titulo} aria-pressed={s.id === vista.id} onClick={() => setVistaId(s.id)} className={`grid size-9 place-items-center rounded-md text-sm font-bold ${s.id === vista.id ? "bg-primary text-sobre-solido" : "bg-surface text-ink border border-trazo hover:ring-primary/50"}`}>
              {i + 1}
            </button>
          ))}
        </div>
      )}

      <div className="relative">
        {vista.grupo === "ciudad" ? (
          <PlanoCiudad buscar={buscar} distritos={distritos} alto={completa ? "h-[calc(100vh-15rem)]" : "h-[68vh] min-h-[26rem]"} />
        ) : (
        <div ref={cont} role="application" aria-label={`Visor del plano: ${vista.titulo}. Usá las teclas + y − para acercar y las flechas para desplazarte.`} className={`w-full bg-canvas ${completa ? "h-[calc(100vh-11rem)]" : "h-[68vh] min-h-[26rem]"}`} />
        )}
        {panel && (
          <div className="absolute right-3 top-3 z-[1000] w-[min(20rem,calc(100%-1.5rem))] rounded-md bg-surface p-4 text-sm shadow-[var(--shadow-lift)] border border-trazo">
            <p className="font-extrabold text-ink">Capas</p>
            <label className="mt-2 flex items-center gap-2 font-semibold text-ink">
              <input type="checkbox" checked readOnly disabled className="size-4 accent-primary" /> {vista.grupo === "ciudad" ? "Plano base 2023 con distritos, calles y numeración" : "Lámina original (imagen)"}
            </label>
            {vista.grupo !== "ciudad" && (
            <label className={`mt-1.5 flex items-center gap-2 font-semibold ${vista.zonas.length ? "text-ink" : "text-ink-soft"}`}>
              <input type="checkbox" checked={zonasVisibles && vista.zonas.length > 0} disabled={!vista.zonas.length} onChange={(e) => setZonasVisibles(e.target.checked)} className="size-4 accent-primary" /> Sectores del cuadrante
            </label>
            )}
            <p className="mt-3 text-xs font-bold uppercase tracking-wide text-ink-soft">Sin datos todavía</p>
            <ul className="mt-1 grid gap-1">
              {CAPAS_SIN_DATOS.map((c) => (
                <li key={c} className="flex items-center gap-2 text-ink-soft">
                  <Lock className="size-3.5 shrink-0" aria-hidden /> {c}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-soft">Estas capas se habilitan cuando la Dirección entregue cartografía georreferenciada. El buscador usa los rótulos del plano (calles, numeración y códigos de distrito); no estima coordenadas.</p>
            {vista.grupo === "ciudad" && capasPdf.length > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer font-bold text-primary">Capas del archivo original ({capasPdf.length})</summary>
                <ul className="mt-1 max-h-40 overflow-y-auto text-xs text-ink-soft">
                  {capasPdf.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-ink-soft">En el portal el plano se muestra con todas sus capas juntas; para activarlas por separado, abrí el PDF original.</p>
              </details>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm">
        <p className="text-ink-soft">
          <strong className="text-ink">{vista.titulo}</strong> · {vista.fuente} · {vista.fecha}
        </p>
        <a href={vista.descarga} className={btn.suave}>
          <Download className="size-4" aria-hidden /> Documento original
        </a>
      </div>
    </div>
  );
}
