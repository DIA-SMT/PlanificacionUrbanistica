#!/usr/bin/env node
/**
 * Convierte la ilustración vectorial del hero (hero-completo.svg del paquete
 * "Hero Estudio Urbano por elementos") en datos para el componente HeroCiudad.
 *
 * Uso: node scripts/generar-hero-ciudad.mjs <ruta/a/hero-completo.svg>
 *
 * Conserva el orden de pintado, el viewBox y la geometría de cada pieza. Para cada edificio calcula
 * además la línea de suelo (el contorno inferior en V de su base) y su altura, que el componente usa
 * para que el edificio "salga del piso" sin deformarse.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const origen = process.argv[2];
if (!origen) {
  console.error("Uso: node scripts/generar-hero-ciudad.mjs <ruta/a/hero-completo.svg>");
  process.exit(1);
}
const svg = readFileSync(origen, "utf8");
const destino = resolve("src/components/inicio/hero-ciudad.datos.ts");

const atributo = (tag, nombre) => tag.match(new RegExp(` ${nombre}="([^"]*)"`))?.[1];
const redondear = (n) => Math.round(n * 100) / 100;

const piezas = [];
for (const g of svg.matchAll(/<g id="([^"]+)" class="pieza ([a-z]+)" style="--delay:([\d.]+)s">(.*?)<\/g>/gs)) {
  const [, id, tipo, retardo, cuerpo] = g;
  const caminos = [...cuerpo.matchAll(/<path [^>]*\/>/g)].map(([tag]) => {
    const clase = atributo(tag, "class");
    const camino = { d: atributo(tag, "d") };
    if (clase === "relleno") camino.relleno = atributo(tag, "fill");
    else {
      camino.trazo = atributo(tag, "stroke");
      camino.grosor = Number(atributo(tag, "stroke-width"));
    }
    return camino;
  });
  const pieza = { id, tipo, retardo: Number(retardo), caminos };

  if (tipo === "edificio") {
    // Puntos absolutos de los rellenos (sólo usan M/L/Z con coordenadas absolutas).
    const puntos = caminos
      .filter((c) => c.relleno)
      .flatMap((c) => [...c.d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]));
    const xs = puntos.map((p) => p[0]);
    const ys = puntos.map((p) => p[1]);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const abajo = (x) => Math.max(...puntos.filter((p) => Math.abs(p[0] - x) < 0.01).map((p) => p[1]));
    const frente = puntos.find((p) => p[1] === maxY);
    const m = 3; // margen para el trazo
    pieza.suelo = [
      [minX - m, -10],
      [maxX + m, -10],
      [maxX + m, abajo(maxX) + 1],
      [frente[0], frente[1] + 1],
      [minX - m, abajo(minX) + 1],
    ]
      .map(([x, y]) => `${redondear(x)},${redondear(y)}`)
      .join(" ");
    pieza.alto = Math.ceil(maxY - minY + 4);
  }
  piezas.push(pieza);
}

if (piezas.length === 0) {
  console.error("No se encontraron piezas en el SVG.");
  process.exit(1);
}

const viewBox = svg.match(/viewBox="([^"]+)"/)[1];
const salida = `// Generado por scripts/generar-hero-ciudad.mjs a partir de hero-completo.svg. No editar a mano.
// Recreación vectorial conceptual: no representa un lugar real.

export interface CaminoHero {
  d: string;
  /** Color de relleno (pieza.relleno). */
  relleno?: string;
  /** Color de trazo (pieza.trazo). */
  trazo?: string;
  grosor?: number;
}

export interface PiezaHero {
  id: string;
  tipo: "guia" | "base" | "edificio" | "arbol";
  /** Segundos desde el inicio de la secuencia; el orden del array es el orden de pintado. */
  retardo: number;
  caminos: CaminoHero[];
  /** Sólo edificios: polígono que deja ver lo que está por encima de la base (la "línea de suelo"). */
  suelo?: string;
  /** Sólo edificios: cuánto sube desde abajo del suelo, en unidades del viewBox. */
  alto?: number;
}

export const VIEWBOX_HERO = ${JSON.stringify(viewBox)};

export const PIEZAS_HERO: PiezaHero[] = ${JSON.stringify(piezas, null, 2)};
`;
writeFileSync(destino, salida);
console.log(`${piezas.length} piezas → ${destino}`);
for (const p of piezas.filter((p) => p.tipo === "edificio")) console.log(`  ${p.id}: alto ${p.alto}, suelo ${p.suelo}`);
