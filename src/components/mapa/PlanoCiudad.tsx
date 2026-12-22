"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "leaflet/dist/leaflet.css";
import type { LayerGroup, Map as LeafletMap, TileLayer } from "leaflet";
import { ArrowRight, MousePointerClick, Search } from "lucide-react";
import meta from "@data/plano-ciudad.json";
import { campo, btn } from "@/components/ui/primitivas";
import { nombreNatural } from "@/lib/data/calles";
import { buscarDireccion, codigoDelPlano, ubicarAltura, type Punto, type RotulosPlano } from "@/lib/mapa/plano-ciudad";
import { distritoEnPixel, indicePorColor, type DistritosPlano, type DistritoTocado, type InfoDistritoPlano } from "@/lib/mapa/distritos-plano";

const NARANJA = "#ea580c";
let rotulos: Promise<RotulosPlano> | null = null;
const cargarRotulos = () =>
  (rotulos ??= fetch("/planos/ciudad/rotulos.json").then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }));

// Mosaicos de colores de los distritos al detalle máximo, para leer el color del lugar tocado.
const mosaicos = new Map<string, Promise<ImageData | null>>();
function mosaicoDistritos(z: number, x: number, y: number): Promise<ImageData | null> {
  const clave = `${z}/${y}/${x}`;
  let p = mosaicos.get(clave);
  if (!p) {
    p = (async () => {
      try {
        const img = new Image();
        img.src = `/planos/ciudad/distritos/${clave}.png`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = c.height = 256;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, 256, 256);
      } catch {
        mosaicos.delete(clave);
        return null;
      }
    })();
    mosaicos.set(clave, p);
  }
  return p;
}

/** Distrito en un punto del plano (píxeles del plano a detalle máximo). */
async function leerDistrito(p: Punto, d: DistritosPlano, indice: ReturnType<typeof indicePorColor>): Promise<DistritoTocado | null> {
  // Los mosaicos de distritos tienen la mitad de resolución que los del plano.
  const x = Math.round(p[0] / 2);
  const y = Math.round(p[1] / 2);
  const R = 6;
  const tiles = new Map<string, ImageData | null>();
  const pedidos: Promise<void>[] = [];
  for (let ty = (y - R) >> 8; ty <= (y + R) >> 8; ty++)
    for (let tx = (x - R) >> 8; tx <= (x + R) >> 8; tx++)
      if (tx >= 0 && ty >= 0) pedidos.push(mosaicoDistritos(d.zMax, tx, ty).then((t) => void tiles.set(`${tx},${ty}`, t)));
  await Promise.all(pedidos);
  return distritoEnPixel(
    x,
    y,
    (a, b) => {
      const t = a >= 0 && b >= 0 ? tiles.get(`${a >> 8},${b >> 8}`) : null;
      if (!t) return null;
      const i = ((b & 255) * 256 + (a & 255)) * 4;
      return [t.data[i], t.data[i + 1], t.data[i + 2], t.data[i + 3]];
    },
    indice,
    R,
  );
}

// Los colores se mezclan en «multiply» (globals.css): de lejos más intensos, de cerca más suaves
// para leer calles y numeración.
const opacidadColores = (z: number) => Math.max(0.45, Math.min(0.68, 0.68 - (z - 3) * 0.06));

interface Tocado {
  distrito: DistritoTocado | null;
  origen: "clic" | "cuadra" | "busqueda";
}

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
export function PlanoCiudad({
  buscar = "",
  alto = "h-[68vh] min-h-[26rem]",
  rueda = true,
  distritos,
  vincular,
}: {
  buscar?: string;
  alto?: string;
  /** Zoom con la rueda del mouse (no conviene si el plano está en medio de una página que se desplaza). */
  rueda?: boolean;
  /** Colores de los distritos y sus usos: si viene, el plano se pinta y se puede tocar un distrito. */
  distritos?: DistritosPlano;
  /**
   * Para la consulta por ubicación: el distrito que se reconoce en el plano se elige solo, yendo a
   * `base` con ?distrito=X. `actual` es el que ya está elegido (la cuadra no lo pisa; un toque sí).
   */
  vincular?: { base: string; actual?: string };
}) {
  const router = useRouter();
  const vinc = useRef(vincular);
  useEffect(() => {
    vinc.current = vincular;
  });
  const ruedaInicial = useRef(rueda);
  const dist = useRef(distritos);
  const indice = useMemo(() => (distritos ? indicePorColor(distritos) : null), [distritos]);
  const indiceRef = useRef(indice);
  const capaColores = useRef<TileLayer | null>(null);
  const marca = useRef<LayerGroup | null>(null);
  const [colores, setColores] = useState(true);
  const [tocado, setTocado] = useState<Tocado | null>(null);
  const ficha = useRef<HTMLDivElement>(null);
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

  // Globito en el punto tocado: el distrito a la vista, sin tener que bajar hasta la ficha.
  const globo = useCallback(
    (p: Punto, inf: InfoDistritoPlano | undefined) => {
      const L = leaflet.current;
      const m = mapa.current;
      if (!L || !m) return;
      const el = document.createElement("div");
      el.className = "globo-distrito";
      const titulo = el.appendChild(document.createElement("strong"));
      if (inf) {
        const muestra = titulo.appendChild(document.createElement("span"));
        muestra.style.backgroundColor = inf.color;
        titulo.append(`${inf.codigo} · ${inf.nombre}`);
        el.appendChild(document.createElement("span")).textContent = inf.usos ? `${inf.usos.permitidas} actividades permitidas` : "Sus usos los evalúa la Dirección";
        const b = el.appendChild(document.createElement("button"));
        b.type = "button";
        b.textContent = "Ver el detalle ↓";
        b.onclick = () => ficha.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else titulo.textContent = "Acá el plano no marca un distrito";
      L.popup({ closeButton: false, autoPan: false, offset: [0, -6] }).setLatLng(aLatLng(p)).setContent(el).openOn(m);
    },
    [aLatLng],
  );

  // En la consulta por ubicación, el distrito reconocido pasa al paso 3.
  const elegirDistrito = useCallback(
    (codigo: string, origen: Tocado["origen"]) => {
      const v = vinc.current;
      if (!v || codigo === v.actual || (origen === "cuadra" && v.actual)) return;
      const u = new URL(v.base, window.location.href);
      u.searchParams.set("distrito", codigo);
      u.searchParams.set("desde", "plano");
      router.replace(`${u.pathname}${u.search}`, { scroll: false });
    },
    [router],
  );

  // Qué distrito marca el plano en un punto (tocado o la cuadra encontrada).
  const identificar = useCallback(
    async (p: Punto, origen: Tocado["origen"]) => {
      const d = dist.current;
      const ind = indiceRef.current;
      if (!d || !ind) return;
      if (origen === "clic") {
        marca.current?.clearLayers();
        if (marca.current) leaflet.current!.circleMarker(aLatLng(p), { radius: 7, color: "#ffffff", weight: 3, fillColor: "#111827", fillOpacity: 1 }).addTo(marca.current);
      }
      const distrito = await leerDistrito(p, d, ind);
      setTocado({ distrito, origen });
      globo(p, distrito ? d.info[distrito.codigo] : undefined);
      if (distrito) elegirDistrito(distrito.codigo, origen);
    },
    [aLatLng, elegirDistrito, globo],
  );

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
        marca.current?.clearLayers();
        void identificar(cuadra.punto, "cuadra");
        setMensaje({
          texto: dist.current ? (
            <>
              {calle}: la cuadra del {cuadra.numero} según la numeración del plano, marcada con el círculo naranja. Abajo, el distrito que marca el plano ahí.
            </>
          ) : (
            <>
              {calle}: la cuadra del {cuadra.numero} según la numeración del plano, marcada con el círculo naranja. El distrito es el código del polígono azul que encierra esa cuadra. Si la cuadra está justo sobre un límite, consultalo con la Dirección.
            </>
          ),
          otras,
          altura,
        });
        return;
      }
      setTocado(null);
      if (puntos.length) m.fitBounds(L.latLngBounds(puntos.map(aLatLng)), { padding: [40, 40], maxZoom: meta.zMax - 2, animate: false });
      setMensaje({
        texto:
          altura !== null ? (
            <>
              El plano no tiene rotulada la altura {altura} junto a {calle}. Te marcamos dónde aparece el nombre de la calle: seguí la numeración en rojo sobre las cuadras.
            </>
          ) : (
            <>
              Te marcamos dónde aparece {calle} en el plano. Acercate para leer la numeración en rojo de cada cuadra{dist.current ? "; tocá la cuadra para ver su distrito" : " y el código del distrito"}.
            </>
          ),
        otras,
        altura,
      });
    },
    [aLatLng, identificar],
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
        marca.current?.clearLayers();
        const ficha = dist.current?.info[codigo];
        setTocado(ficha ? { distrito: { codigo: ficha.codigo, aproximado: false, vecinos: [] }, origen: "busqueda" } : null);
        if (ficha) elegirDistrito(ficha.codigo, "busqueda");
        setMensaje({ texto: <>El plano rotula el distrito <strong>{codigo}</strong> en {puntos.length} {puntos.length === 1 ? "lugar, marcado" : "lugares, marcados"} en naranja. Cada rótulo está dentro de su polígono azul.</>, otras: [], altura: null });
        return;
      }
      const r = buscarDireccion(rot, t);
      if (!r.calles.length) {
        capa.current!.clearLayers();
        marca.current?.clearLayers();
        setTocado(null);
        setMensaje({ texto: <>No encontramos «{t}» en los rótulos del plano. Probá sólo con el apellido o el nombre de la calle (por ejemplo, «Alberdi» o «Mate de Luna 2300»).</>, otras: [], altura: null });
        return;
      }
      mostrarCalle(rot, r.calles[0], r.direccion.altura, r.calles.slice(1, 6));
    },
    [aLatLng, mostrarCalle, elegirDistrito],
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
      const d = dist.current;
      if (d) {
        // Mosaicos de colores a la mitad de resolución: cada uno cubre 512 px del plano, un nivel abajo.
        capaColores.current = L.tileLayer("/planos/ciudad/distritos/{z}/{y}/{x}.png", { tileSize: meta.mosaico * 2, zoomOffset: -1, noWrap: true, bounds: limites, minZoom: 0, minNativeZoom: 1, maxNativeZoom: d.zMax + 1, maxZoom: meta.zMax + 1, opacity: opacidadColores(m.getZoom()), className: "capa-distritos", errorTileUrl: "/planos/ciudad/blank.png", keepBuffer: 2 }).addTo(m);
        m.on("zoomend", () => capaColores.current?.setOpacity(opacidadColores(m.getZoom())));
        marca.current = L.layerGroup().addTo(m);
        m.on("click", (e) => {
          const p = L.CRS.Simple.latLngToPoint(e.latlng, meta.zMax);
          void identificar([p.x, p.y], "clic");
        });
      }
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
  }, [ejecutar, identificar]);

  const cambiarColores = (ver: boolean) => {
    setColores(ver);
    const m = mapa.current;
    const c = capaColores.current;
    if (!m || !c) return;
    if (ver) c.addTo(m);
    else c.remove();
  };

  const info = tocado?.distrito ? distritos?.info[tocado.distrito.codigo] : undefined;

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
      {distritos && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2.5 text-sm">
          <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 font-bold text-ink">
            <input type="checkbox" checked={colores} onChange={(e) => cambiarColores(e.target.checked)} className="size-4 accent-primary" />
            Colores por distrito
          </label>
          <span className="inline-flex items-center gap-1.5 text-ink-soft">
            <MousePointerClick className="size-4 text-accion" aria-hidden /> Tocá una zona del plano para ver qué distrito es y qué usos permite.
          </span>
        </div>
      )}
      <div ref={cont} role="application" aria-label={`Plano de la ciudad. Usá ${rueda ? "la rueda del mouse o " : ""}las teclas + y − para acercar y las flechas para desplazarte.${distritos ? " Tocá una zona para ver su distrito." : ""}`} className={`plano-ciudad w-full bg-white ${alto}`} />
      {distritos && (
        <div ref={ficha} role="status" aria-live="polite" className={tocado ? "scroll-mt-24 border-t border-line" : "sr-only"}>
          {tocado && !tocado.distrito && (
            <p className="px-4 py-3 text-sm text-ink">
              Acá el plano no marca un distrito: puede ser una calle, el río o una zona sin rótulo. Tocá dentro de una zona de color.
            </p>
          )}
          {tocado?.distrito && info && <FichaDistrito info={info} tocado={tocado.distrito} origen={tocado.origen} todos={distritos.info} enConsulta={Boolean(vincular)} />}
        </div>
      )}
      {distritos && <Referencias info={distritos.info} elegir={(c) => { setConsulta(c); void ejecutar(c); }} />}
    </div>
  );
}

function Muestra({ color, className = "size-4" }: { color: string; className?: string }) {
  return <span aria-hidden className={`inline-block shrink-0 rounded-[0.2rem] ring-1 ring-black/15 ${className}`} style={{ backgroundColor: color }} />;
}

function FichaDistrito({ info, tocado, origen, todos, enConsulta }: { info: InfoDistritoPlano; tocado: DistritoTocado; origen: Tocado["origen"]; todos: DistritosPlano["info"]; enConsulta: boolean }) {
  const u = info.usos;
  return (
    <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-start">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">{origen === "cuadra" ? "Distrito de esa cuadra" : origen === "busqueda" ? "Distrito buscado" : "Distrito en el punto tocado"}</p>
        <p className="mt-1.5 flex items-center gap-3">
          <Muestra color={info.color} className="size-9" />
          <span>
            <strong className="block text-xl font-extrabold leading-tight text-ink">
              {info.codigo} · {info.nombre}
            </strong>
            <span className="text-sm text-ink-soft">{info.grupo}</span>
          </span>
        </p>
        {u ? (
          <>
            <dl className="mt-4 grid max-w-md grid-cols-2 gap-2">
              <div className="rounded-md bg-finalizado-bg p-3">
                <dd className="text-3xl font-extrabold leading-none text-finalizado">{u.permitidas}</dd>
                <dt className="mt-1 text-xs font-bold text-finalizado">actividades permitidas</dt>
              </div>
              <div className="rounded-md bg-ejecucion-bg p-3">
                <dd className="text-3xl font-extrabold leading-none text-ejecucion">{u.condicionadas}</dd>
                <dt className="mt-1 text-xs font-bold text-ejecucion">con condiciones</dt>
              </div>
            </dl>
            {u.categorias.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Rubros con más actividades permitidas">
                {u.categorias.slice(0, 6).map((c) => (
                  <li key={c.nombre} className="rounded-full bg-canvas px-3 py-1 text-xs font-bold text-ink">
                    {c.nombre} <span className="text-ink-soft">· {c.n}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <p className="mt-3 max-w-xl text-sm text-ink">No tiene columna en las planillas de usos del suelo: sus usos los evalúa la Dirección en cada caso.</p>
        )}
        {(tocado.aproximado || tocado.vecinos.length > 0) && (
          <p className="mt-3 max-w-xl text-sm text-ink-soft">
            {tocado.aproximado && "En esta parte el plano no cierra del todo el límite: tomamos el rótulo más cercano. "}
            {tocado.vecinos.length > 0 && (
              <>
                Está junto al límite con{" "}
                {tocado.vecinos.map((v, i) => (
                  <span key={v}>
                    {i > 0 && ", "}
                    <strong className="text-ink">{v}</strong>
                    {todos[v] ? ` (${todos[v].nombre})` : ""}
                  </span>
                ))}
                . Si el lugar está justo sobre la línea, confirmalo con la Dirección.
              </>
            )}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2 sm:min-w-56">
        {enConsulta && (
          <a href="#paso-distrito" className={btn.primario}>
            Ver el resultado <ArrowRight className="size-4" aria-hidden />
          </a>
        )}
        {u && !enConsulta && (
          <Link href={`/uso-del-suelo?distrito=${encodeURIComponent(info.codigo)}&permitidas=1`} className={btn.primario}>
            Ver las permitidas <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
        <Link href={`/distritos/${encodeURIComponent(info.codigo)}`} className={btn.neutro}>
          Ficha del distrito
        </Link>
      </div>
    </div>
  );
}

function Referencias({ info, elegir }: { info: DistritosPlano["info"]; elegir: (codigo: string) => void }) {
  const grupos = new Map<string, InfoDistritoPlano[]>();
  for (const d of Object.values(info)) grupos.set(d.grupo, [...(grupos.get(d.grupo) ?? []), d]);
  return (
    <details className="border-t border-line px-4 py-3 text-sm">
      <summary className="min-h-8 cursor-pointer font-bold text-ink">Referencias de colores</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[...grupos].map(([grupo, ds]) => (
          <div key={grupo}>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">{grupo}</p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {ds.map((d) => (
                <li key={d.codigo}>
                  <button type="button" onClick={() => elegir(d.codigo)} title={d.nombre} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 font-bold text-ink hover:border-primary">
                    <Muestra color={d.color} className="size-3.5" /> {d.codigo}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink-soft">Tocá un código para ubicarlo en el plano. Las zonas sin color son calles, el río o partes donde el plano no rotula un distrito.</p>
    </details>
  );
}
