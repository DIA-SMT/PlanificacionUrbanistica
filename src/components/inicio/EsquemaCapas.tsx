"use client";

import { type KeyboardEvent, useId, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useRevelar } from "./Revelar";

export interface CapaInfo {
  id: "territorio" | "edificacion" | "usos";
  nombre: string;
  titulo: string;
  texto: string;
  enlaces: { href: string; label: string }[];
}

// Proyección isométrica de una placa: (u, v) ∈ [0,1]² → coordenadas del SVG, con centro vertical c.
const X0 = 250;
const ANCHO = 190;
const ALTO = 64;
const P = (u: number, v: number, c: number, h = 0): [number, number] => [X0 + (u - v) * ANCHO, c - ALTO + (u + v) * ALTO - h];
const pts = (lista: [number, number][]) => lista.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
const rombo = (u0: number, v0: number, u1: number, v1: number, c: number, h = 0) => pts([P(u0, v0, c, h), P(u1, v0, c, h), P(u1, v1, c, h), P(u0, v1, c, h)]);

/** Centro vertical de cada placa (de arriba hacia abajo: usos, edificación, territorio). */
const CENTRO = { usos: 112, edificacion: 212, territorio: 312 } as const;
const ORDEN_VERTICAL: CapaInfo["id"][] = ["usos", "edificacion", "territorio"];

function Placa({ c }: { c: number }) {
  // Placa con un canto de 6 px para dar espesor.
  const [a, b, d, e] = [P(1, 0, c), P(1, 1, c), P(0, 1, c), P(0, 0, c)];
  return (
    <>
      <polygon points={pts([d, b, [b[0], b[1] + 6], [d[0], d[1] + 6]])} fill="var(--esq-lado-a)" stroke="var(--eu-trazo-fuerte)" strokeWidth="1" />
      <polygon points={pts([b, a, [a[0], a[1] + 6], [b[0], b[1] + 6]])} fill="var(--esq-lado-b)" stroke="var(--eu-trazo-fuerte)" strokeWidth="1" />
      <polygon points={pts([e, a, b, d])} fill="var(--esq-cara)" stroke="var(--eu-tinta)" strokeOpacity="0.55" strokeWidth="1" />
    </>
  );
}

function Territorio({ c }: { c: number }) {
  const lineas: string[] = [];
  for (const t of [0.22, 0.44, 0.66, 0.84]) {
    lineas.push(`M${pts([P(t, 0.04, c)])} L${pts([P(t, 0.96, c)])}`);
    lineas.push(`M${pts([P(0.04, t, c)])} L${pts([P(0.96, t, c)])}`);
  }
  const [r0, r1, r2, r3] = [P(0, 0.12, c), P(0.4, 0.3, c), P(0.55, 0.75, c), P(1, 0.9, c)];
  return (
    <>
      <Placa c={c} />
      <path d={lineas.join(" ")} stroke="var(--eu-trazo-fuerte)" strokeWidth="1" fill="none" />
      <path d={`M${pts([P(0.05, 0.95, c)])} L${pts([P(0.95, 0.05, c)])}`} stroke="var(--eu-tinta)" strokeOpacity="0.55" strokeWidth="2" fill="none" />
      <path d={`M${pts([r0])} C${pts([r1])} ${pts([r2])} ${pts([r3])}`} stroke="var(--eu-accion)" strokeOpacity="0.7" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  );
}

const EDIFICIOS: [number, number, number, number, number, boolean?][] = [
  [0.08, 0.1, 0.3, 0.3, 38],
  [0.4, 0.08, 0.6, 0.26, 58],
  [0.7, 0.12, 0.9, 0.34, 30],
  [0.1, 0.42, 0.28, 0.62, 26],
  [0.42, 0.4, 0.64, 0.62, 44, true],
  [0.74, 0.46, 0.92, 0.66, 34],
  [0.12, 0.72, 0.32, 0.9, 20],
  [0.46, 0.74, 0.66, 0.92, 28],
  [0.76, 0.76, 0.92, 0.92, 16],
];

function Edificacion({ c }: { c: number }) {
  return (
    <>
      <Placa c={c} />
      {[...EDIFICIOS]
        .sort((a, b) => a[0] + a[1] - (b[0] + b[1]))
        .map(([u0, v0, u1, v1, h, destacado]) => {
          const caraV = pts([P(u0, v1, c), P(u1, v1, c), P(u1, v1, c, h), P(u0, v1, c, h)]);
          const caraU = pts([P(u1, v0, c), P(u1, v1, c), P(u1, v1, c, h), P(u1, v0, c, h)]);
          return (
            <g key={`${u0}-${v0}`} stroke="var(--eu-tinta)" strokeOpacity="0.7" strokeWidth="0.9" strokeLinejoin="round">
              <polygon points={caraV} fill={destacado ? "#e9c800" : "var(--esq-pieza-a)"} />
              <polygon points={caraU} fill={destacado ? "#d4b600" : "var(--esq-pieza-b)"} />
              <polygon points={rombo(u0, v0, u1, v1, c, h)} fill={destacado ? "var(--eu-amarillo)" : "var(--esq-cara)"} />
            </g>
          );
        })}
    </>
  );
}

function Usos({ c, idPatron }: { c: number; idPatron: string }) {
  const zonas: [number, number, number, number, string][] = [
    [0.04, 0.04, 0.48, 0.46, "var(--esq-azul)"],
    [0.52, 0.04, 0.96, 0.32, `url(#${idPatron})`],
    [0.52, 0.36, 0.96, 0.96, "var(--esq-amarillo)"],
    [0.04, 0.5, 0.48, 0.96, `url(#${idPatron})`],
  ];
  return (
    <>
      <Placa c={c} />
      {zonas.map(([u0, v0, u1, v1, fill]) => (
        <polygon key={`${u0}-${v0}`} points={rombo(u0, v0, u1, v1, c)} fill={fill} stroke="var(--eu-tinta)" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="4 3" />
      ))}
    </>
  );
}

/**
 * Esquema conceptual de tres capas (territorio, edificación, usos del suelo) con pestañas accesibles.
 * Es una ilustración: no representa ningún lugar real ni es un mapa georreferenciado.
 */
export function EsquemaCapas({ capas }: { capas: CapaInfo[] }) {
  const base = useId();
  const idPatron = `${base}-rayado`;
  const [activa, setActiva] = useState<CapaInfo["id"]>(capas[0].id);
  const pestanas = useRef<(HTMLButtonElement | null)[]>([]);
  const esquema = useRef<HTMLDivElement>(null);
  useRevelar(esquema);

  const indiceActiva = ORDEN_VERTICAL.indexOf(activa);
  const capa = capas.find((c) => c.id === activa) ?? capas[0];

  const teclado = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const destino = e.key === "ArrowRight" || e.key === "ArrowDown" ? (i + 1) % capas.length : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (i - 1 + capas.length) % capas.length : e.key === "Home" ? 0 : e.key === "End" ? capas.length - 1 : -1;
    if (destino < 0) return;
    e.preventDefault();
    setActiva(capas[destino].id);
    pestanas.current[destino]?.focus();
  };

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
      <div ref={esquema} data-revelar="visible" className="eu-esquema relative mx-auto w-full max-w-[34rem]">
        <svg viewBox="0 0 640 410" className="h-auto w-full" role="img" aria-label={`Esquema conceptual de tres capas: territorio, edificación y usos del suelo. Capa destacada: ${capa.nombre}.`}>
          <defs>
            <pattern id={idPatron} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
              <rect width="7" height="7" fill="var(--esq-patron)" />
              <line x1="0" y1="0" x2="0" y2="7" stroke="var(--eu-accion)" strokeOpacity="0.35" strokeWidth="1.4" />
            </pattern>
          </defs>
          {/* De atrás hacia adelante: territorio (abajo), edificación, usos (arriba). */}
          {[...ORDEN_VERTICAL].reverse().map((id) => {
            const i = ORDEN_VERTICAL.indexOf(id);
            const desplazo = i < indiceActiva ? -18 : i > indiceActiva ? 18 : 0;
            const junta = i === 0 ? 34 : i === 2 ? -34 : 0;
            const c = CENTRO[id];
            const info = capas.find((x) => x.id === id)!;
            const esActiva = id === activa;
            return (
              <g key={id} className="eu-capa" style={{ ["--desplazo" as string]: `${desplazo}px`, ["--junta" as string]: `${junta}px` }}>
                <g className="eu-capa-contenido" style={{ opacity: esActiva ? 1 : 0.38 }}>
                  {id === "territorio" ? <Territorio c={c} /> : id === "edificacion" ? <Edificacion c={c} /> : <Usos c={c} idPatron={idPatron} />}
                </g>
                {/* Rótulo: no se atenúa, cambia de peso y lleva una marca cuando la capa está activa. */}
                <path d={`M${X0 + ANCHO + 6} ${c} H${X0 + ANCHO + 52}`} stroke="var(--eu-tinta)" strokeOpacity="0.5" strokeWidth="1" />
                <circle cx={X0 + ANCHO + 52} cy={c} r={esActiva ? 4 : 2.5} fill={esActiva ? "var(--eu-accion)" : "var(--eu-tinta)"} />
                <text x={X0 + ANCHO + 62} y={c + 5} fontSize="17" fontWeight={esActiva ? 800 : 500} fill="var(--eu-tinta)">
                  {info.nombre}
                </text>
                {esActiva && <path d={`M${X0 + ANCHO + 62} ${c + 11} h${info.nombre.length * 8.6}`} stroke="var(--eu-amarillo)" strokeWidth="3" />}
              </g>
            );
          })}
        </svg>
        <p className="mt-1 text-xs italic text-ink-soft">Esquema conceptual: no es un mapa ni representa un lugar real.</p>
      </div>

      <div>
        <div role="tablist" aria-label="Capas de información" className="flex flex-wrap gap-2">
          {capas.map((c, i) => {
            const sel = c.id === activa;
            return (
              <button
                key={c.id}
                ref={(el) => {
                  pestanas.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${c.id}`}
                aria-selected={sel}
                aria-controls={`${base}-panel`}
                tabIndex={sel ? 0 : -1}
                onClick={() => setActiva(c.id)}
                onKeyDown={(e) => teclado(e, i)}
                className={`min-h-11 rounded-md border px-4 text-sm font-bold transition ${sel ? "border-tinta bg-tinta text-sobre-solido" : "border-trazo bg-surface text-tinta hover:border-accion hover:text-accion"}`}
              >
                <span className="mr-1.5 font-serif text-xs opacity-70">{String(i + 1).padStart(2, "0")}</span>
                {c.nombre}
              </button>
            );
          })}
        </div>
        <div id={`${base}-panel`} role="tabpanel" aria-labelledby={`${base}-tab-${capa.id}`} className="mt-6 border-l-2 border-amarillo-eu pl-5">
          <h3 className="eu-titular text-2xl sm:text-[1.75rem]">{capa.titulo}</h3>
          <p className="mt-3 max-w-prose leading-relaxed text-ink-soft">{capa.texto}</p>
          <ul className="mt-5 grid gap-1">
            {capa.enlaces.map((e) => (
              <li key={e.href}>
                <Link href={e.href} className="inline-flex min-h-11 items-center gap-2 font-bold text-accion">
                  <span className="eu-subrayado">{e.label}</span>
                  <ArrowRight className="eu-flecha size-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
