"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LeafletMap } from "leaflet";
import { Search } from "lucide-react";
import meta from "@data/plano-ciudad.json";
import { campo, btn } from "@/components/ui/primitivas";
import { nombreNatural } from "@/lib/data/calles";
import { buscarDireccion, codigoDelPlano, ubicarAltura, type Punto, type RotulosPlano } from "@/lib/mapa/plano-ciudad";

const NARANJA = "#ea580c";
let rotulos: Promise<RotulosPlano> | null = null;
const cargarRotulos = () =>
  (rotulos ??= fetch("/planos/ciudad/rotulos.json").then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }));

interface Mensaje {
  texto: React.ReactNode;
  otras: string[];
  altura: number | null;
}

/**
 * El plano base de 2023 entero, en mosaicos: se acerca hasta leer calles y numeración. El
 * buscador usa los rótulos del plano para llevar a una calle, a la cuadra de una dirección o a
 * los rótulos de un distrito.
 */
export function PlanoCiudad({ buscar = "", alto = "h-[68vh] min-h-[26rem]", rueda = true }: { buscar?: string; alto?: string; /** Zoom con la rueda del mouse (no conviene si el plano está en medio de una página que se desplaza). */ rueda?: boolean }) {
  const ruedaInicial = useRef(rueda);
  const id = useId();
  const cont = useRef<HTMLDivElement>(null);
  const mapa = useRef<LeafletMap | null>(null);
  const capa = useRef<LayerGroup | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const [consulta, setConsulta] = useState(buscar);
  const [mensaje, setMensaje] = useState<Mensaje | null>(null);
  const [listo, setListo] = useState(false);
  // Se busca una vez, al armar el mapa: si cambia la búsqueda, quien lo usa cambia la `key`.
  const inicial = useRef(buscar);

  const aLatLng = useCallback((p: Punto) => leaflet.current!.CRS.Simple.pointToLatLng(leaflet.current!.point(p[0], p[1]), meta.zMax), []);

  const mostrarCalle = useCallback(
    (rot: RotulosPlano, nombre: string, altura: number | null, otras: string[]) => {
      const L = leaflet.current!;
      const m = mapa.current!;
      capa.current!.clearLayers();
      const puntos = rot.calles[nombre] ?? [];
      for (const p of puntos) L.circleMarker(aLatLng(p), { radius: 11, color: NARANJA, weight: 2, fillOpacity: 0.08 }).addTo(capa.current!);
      const cuadra = altura !== null ? ubicarAltura(puntos, rot.numeros, altura) : null;
      const calle = <strong>{nombreNatural(nombre)}</strong>;
      if (cuadra) {
        L.circleMarker(aLatLng(cuadra.punto), { radius: 24, color: NARANJA, weight: 4, fillColor: NARANJA, fillOpacity: 0.12 }).addTo(capa.current!);
        m.setView(aLatLng(cuadra.punto), meta.zMax - 1, { animate: false });
        setMensaje({
          texto: (
            <>
              {calle}: la cuadra del {cuadra.numero} según la numeración del plano, marcada con el círculo naranja. El distrito es el código del polígono azul que encierra esa cuadra. Si la cuadra está justo sobre un límite, consultalo con la Dirección.
            </>
          ),
          otras,
          altura,
        });
        return;
      }
      if (puntos.length) m.fitBounds(L.latLngBounds(puntos.map(aLatLng)), { padding: [40, 40], maxZoom: meta.zMax - 2, animate: false });
      setMensaje({
        texto:
          altura !== null ? (
            <>
              El plano no tiene rotulada la altura {altura} junto a {calle}. Te marcamos dónde aparece el nombre de la calle: seguí la numeración en rojo sobre las cuadras.
            </>
          ) : (
            <>
              Te marcamos dónde aparece {calle} en el plano. Acercate para leer la numeración en rojo de cada cuadra y el código del distrito.
            </>
          ),
        otras,
        altura,
      });
    },
    [aLatLng],
  );

  const ejecutar = useCallback(
    async (texto: string) => {
      const t = texto.trim();
      if (!t || !mapa.current) return;
      let rot: RotulosPlano;
      try {
        rot = await cargarRotulos();
      } catch {
        rotulos = null;
        setMensaje({ texto: "No pudimos cargar el índice del plano. Probá de nuevo en un momento.", otras: [], altura: null });
        return;
      }
      const L = leaflet.current!;
      const codigo = codigoDelPlano(rot, t);
      if (codigo) {
        capa.current!.clearLayers();
        const puntos = rot.codigos[codigo];
        for (const p of puntos) L.circleMarker(aLatLng(p), { radius: 22, color: NARANJA, weight: 3, fillOpacity: 0.1 }).addTo(capa.current!);
        mapa.current.fitBounds(L.latLngBounds(puntos.map(aLatLng)), { padding: [40, 40], animate: false });
        setMensaje({ texto: <>El plano rotula el distrito <strong>{codigo}</strong> en {puntos.length} lugares, marcados en naranja. Cada rótulo está dentro de su polígono azul.</>, otras: [], altura: null });
        return;
      }
      const r = buscarDireccion(rot, t);
      if (!r.calles.length) {
        capa.current!.clearLayers();
        setMensaje({ texto: <>No encontramos «{t}» en los rótulos del plano. Probá sólo con el apellido o el nombre de la calle (por ejemplo, «Alberdi» o «Mate de Luna 2300»).</>, otras: [], altura: null });
        return;
      }
      mostrarCalle(rot, r.calles[0], r.direccion.altura, r.calles.slice(1, 6));
    },
    [aLatLng, mostrarCalle],
  );

  useEffect(() => {
    let cancelado = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelado || !cont.current) return;
      leaflet.current = L;
      const esquina = (x: number, y: number) => L.CRS.Simple.pointToLatLng(L.point(x, y), meta.zMax);
      const limites = L.latLngBounds(esquina(0, meta.h), esquina(meta.w, 0));
      const m = L.map(cont.current, { crs: L.CRS.Simple, minZoom: 0, maxZoom: meta.zMax + 1, zoomSnap: 0.5, attributionControl: false, fadeAnimation: false, scrollWheelZoom: ruedaInicial.current, maxBounds: limites.pad(0.1), maxBoundsViscosity: 0.8 });
      L.tileLayer("/planos/ciudad/{z}/{y}/{x}.webp", { tileSize: meta.mosaico, noWrap: true, bounds: limites, minZoom: 0, maxNativeZoom: meta.zMax, maxZoom: meta.zMax + 1, errorTileUrl: "/planos/ciudad/blank.png", keepBuffer: 3 }).addTo(m);
      m.fitBounds(limites);
      m.setMinZoom(Math.max(0, m.getZoom() - 0.5));
      capa.current = L.layerGroup().addTo(m);
      mapa.current = m;
      setListo(true);
      // La búsqueda que llega en la URL (desde el nomenclador o la consulta por ubicación).
      if (inicial.current) void ejecutar(inicial.current);
    })();
    return () => {
      cancelado = true;
      mapa.current?.remove();
      mapa.current = null;
    };
  }, [ejecutar]);

  const elegir = async (nombre: string) => {
    const rot = await cargarRotulos();
    const altura = mensaje?.altura ?? null;
    const resto = (mensaje?.otras ?? []).filter((n) => n !== nombre);
    setConsulta(`${nombreNatural(nombre)}${altura !== null ? ` ${altura}` : ""}`);
    mostrarCalle(rot, nombre, altura, resto);
  };

  return (
    <div>
      <form
        className="flex flex-wrap items-end gap-2 border-b border-line bg-canvas p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void ejecutar(consulta);
        }}
      >
        <label htmlFor={id} className="w-full text-sm font-bold text-ink">
          Buscá una dirección, una calle o un distrito
        </label>
        <span className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-accion" aria-hidden />
          <input id={id} type="search" autoComplete="off" value={consulta} onChange={(e) => setConsulta(e.target.value)} placeholder="Ej.: Av. Sáenz Peña 56, Mate de Luna 2300, R2a" className={`${campo} pl-9`} />
        </span>
        <button type="submit" className={btn.primario} disabled={!listo}>
          Buscar
        </button>
      </form>
      <div role="status" className={mensaje ? "border-b border-line px-4 py-3 text-sm leading-relaxed text-ink" : "sr-only"}>
        {mensaje?.texto}
        {mensaje && mensaje.otras.length > 0 && (
          <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-ink-soft">
            ¿Era otra calle?
            {mensaje.otras.map((n) => (
              <button key={n} type="button" onClick={() => void elegir(n)} className="min-h-8 font-bold text-accion hover:underline">
                {nombreNatural(n)}
              </button>
            ))}
          </span>
        )}
      </div>
      <div ref={cont} role="application" aria-label={`Plano de la ciudad. Usá ${rueda ? "la rueda del mouse o " : ""}las teclas + y − para acercar y las flechas para desplazarte.`} className={`w-full bg-white ${alto}`} />
    </div>
  );
}
