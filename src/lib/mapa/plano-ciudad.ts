// Búsqueda en el plano de la ciudad (plano base de octubre de 2023). Módulo puro y probado.
//
// El plano no está georreferenciado: lo que se busca son sus rótulos (nombres de calles, números
// de altura y códigos de distrito), con la posición en que AutoCAD los dejó en el PDF. Una
// dirección se ubica en la cuadra cuyo número de altura está rotulado junto a esa calle; el
// distrito lo muestra el plano en ese lugar.
import { expandir } from "@/lib/search/normalizar";

export type Punto = [x: number, y: number];

export interface RotulosPlano {
  w: number;
  h: number;
  /** Nombre como figura en el plano («Sáenz Peña, Roque») → posiciones de sus rótulos. */
  calles: Record<string, Punto[]>;
  /** [número de altura, x, y] */
  numeros: [number, number, number][];
  codigos: Record<string, Punto[]>;
}

export interface Direccion {
  calle: string;
  altura: number | null;
}

const TIPOS = /^(avenida|calle|pasaje|diagonal|boulevard|bulevar|bv|bvar|peatonal)\b\s*/;

/** «av. saenz peña 56» → { calle: "saenz pena", altura: 56 }. También «Mate de Luna al 2300», «Alsina N° 900». */
export function separarDireccion(texto: string): Direccion {
  let t = expandir(texto);
  let altura: number | null = null;
  const m = t.match(/(?:\s+al|\s+n|\s+nro|\s+numero)?\s+(\d{1,5})$/);
  // «24 de Setiembre» y «9 de Julio» empiezan con número: sólo se toma la altura al final.
  if (m && m.index! > 0) {
    altura = Number(m[1]);
    t = t.slice(0, m.index).trim();
  }
  t = t.replace(TIPOS, "").trim();
  return { calle: t, altura };
}

const VACIAS = new Set(["de", "del", "la", "las", "los", "el", "y"]);
const palabras = (s: string) => expandir(s).split(" ").filter((p) => p && !VACIAS.has(p));
const esta = (p: string, en: string[]) => en.some((e) => e === p || (p.length >= 3 && e.startsWith(p)));

/**
 * Calles del plano que corresponden a lo buscado, la mejor primero. Coincide si todas las palabras
 * buscadas están en el rótulo («saenz peña»), o si el apellido del rótulo está completo en lo
 * buscado y al menos un nombre también (el nomenclador escribe «Presidente Roque» y el plano «Roque»).
 */
export function callesDelPlano(rotulos: Pick<RotulosPlano, "calles">, consulta: string): string[] {
  const q = palabras(consulta);
  if (!q.length) return [];
  const puntaje = (nombre: string) => {
    const l = palabras(nombre);
    if (q.every((p) => esta(p, l))) return 2 + q.length / l.length;
    const [apellido, resto = ""] = nombre.split(",");
    const a = palabras(apellido);
    const r = palabras(resto);
    if (a.length && a.every((p) => esta(p, q)) && (!r.length || r.some((p) => esta(p, q)))) return 1 + r.filter((p) => esta(p, q)).length / (r.length || 1);
    return 0;
  };
  const conPuntaje = Object.keys(rotulos.calles)
    .map((nombre) => ({ nombre, p: puntaje(nombre) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p || a.nombre.localeCompare(b.nombre, "es"));
  return conPuntaje.map((x) => x.nombre);
}

const dist = (a: Punto, b: Punto) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Distancia de p al segmento ab y cuánto queda afuera de sus extremos (0 si cae entre a y b). */
function aSegmento(p: Punto, a: Punto, b: Punto): { perp: number; afuera: number } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const largo = Math.hypot(dx, dy);
  if (!largo) return { perp: dist(p, a), afuera: 0 };
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / largo;
  const perp = Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / largo;
  return { perp, afuera: t < 0 ? -t : t > largo ? t - largo : 0 };
}

/** Rótulos de una calle ordenados a lo largo de ella (por su dirección principal). */
function ordenar(puntos: Punto[]): Punto[] {
  if (puntos.length < 3) return puntos;
  const cx = puntos.reduce((s, p) => s + p[0], 0) / puntos.length;
  const cy = puntos.reduce((s, p) => s + p[1], 0) / puntos.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of puntos) {
    sxx += (x - cx) ** 2;
    syy += (y - cy) ** 2;
    sxy += (x - cx) * (y - cy);
  }
  const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const proy = (p: Punto) => (p[0] - cx) * Math.cos(ang) + (p[1] - cy) * Math.sin(ang);
  return [...puntos].sort((a, b) => proy(a) - proy(b));
}

// En píxeles del nivel más cercano (escala 5 del PDF): una cuadra mide unos 125 px y los
// números de altura quedan a menos de 50 px del eje de su calle.
const CERCA_DEL_EJE = 55;
const MAS_ALLA_DEL_ULTIMO = 300;
const VECINA_A_MENOS_DE = 260; // poco más de una cuadra
const RADIO_UN_ROTULO = 160;

/**
 * Número de altura rotulado junto a la calle para la cuadra de `altura` (la del 0 al 99, del 100
 * al 199…). Devuelve la posición del rótulo o null si el plano no lo tiene cerca de esa calle.
 */
export function ubicarAltura(puntosCalle: Punto[], numeros: RotulosPlano["numeros"], altura: number): { numero: number; punto: Punto } | null {
  if (!puntosCalle.length) return null;
  const cuadra = Math.floor(altura / 100) * 100;
  const linea = ordenar(puntosCalle);
  // Distancia al eje de la calle y dirección del tramo más cercano (null si no está junto a la calle).
  const cercania = (p: Punto): { d: number; dir: Punto | null } | null => {
    if (linea.length === 1) {
      const d = dist(p, linea[0]);
      return d <= RADIO_UN_ROTULO ? { d, dir: null } : null;
    }
    let mejor: { d: number; dir: Punto | null } | null = null;
    for (let i = 0; i < linea.length - 1; i++) {
      const { perp, afuera } = aSegmento(p, linea[i], linea[i + 1]);
      const extremo = i === 0 || i === linea.length - 2;
      if (perp > CERCA_DEL_EJE || afuera > (extremo ? MAS_ALLA_DEL_ULTIMO : 0)) continue;
      const largo = dist(linea[i], linea[i + 1]) || 1;
      if (!mejor || perp < mejor.d) mejor = { d: perp, dir: [(linea[i + 1][0] - linea[i][0]) / largo, (linea[i + 1][1] - linea[i][1]) / largo] };
    }
    return mejor;
  };
  const junto = numeros.flatMap(([n, x, y]) => {
    const c = cercania([x, y]);
    return c ? [{ numero: n, punto: [x, y] as Punto, ...c }] : [];
  });
  // Continuidad: la numeración sigue por la cuadra de al lado (800 o 1000 junto al 900), en la
  // dirección de la calle. Un número suelto, o con su vecina atravesada, es de la calle que cruza.
  const conVecina = (c: (typeof junto)[number]) =>
    junto.some((v) => {
      const salto = Math.abs(v.numero - c.numero);
      const d = dist(v.punto, c.punto);
      if (v === c || salto < 50 || salto > 100 || d < 40 || d > VECINA_A_MENOS_DE) return false;
      if (!c.dir) return true;
      const alLargo = Math.abs((v.punto[0] - c.punto[0]) * c.dir[0] + (v.punto[1] - c.punto[1]) * c.dir[1]);
      return alLargo >= 0.85 * d;
    });
  const candidatos = junto
    .filter((c) => c.numero >= cuadra && c.numero < cuadra + 100 && c.numero <= Math.max(altura, cuadra) && conVecina(c))
    .sort((a, b) => b.numero - a.numero || a.d - b.d);
  return candidatos[0] ? { numero: candidatos[0].numero, punto: candidatos[0].punto } : null;
}

/** Código de distrito escrito como en el plano («r2a» → «R2a»), o null. */
export function codigoDelPlano(rotulos: Pick<RotulosPlano, "codigos">, consulta: string): string | null {
  const q = consulta.trim().toLowerCase();
  return Object.keys(rotulos.codigos).find((c) => c.toLowerCase() === q) ?? null;
}

export interface ResultadoDireccion {
  direccion: Direccion;
  /** Calles del plano que coinciden, la elegida primero. */
  calles: string[];
  /** Cuadra encontrada en la calle elegida, si se pidió una altura. */
  cuadra: { numero: number; punto: Punto } | null;
}

/**
 * Busca una dirección en el plano. Con altura, entre las calles que coinciden se elige la primera
 * que tiene ese número rotulado («Sáenz Peña 56» → Roque, no Luis).
 */
export function buscarDireccion(rotulos: RotulosPlano, texto: string): ResultadoDireccion {
  const direccion = separarDireccion(texto);
  let calles = callesDelPlano(rotulos, direccion.calle);
  let cuadra: ResultadoDireccion["cuadra"] = null;
  if (direccion.altura !== null) {
    for (const nombre of calles.slice(0, 8)) {
      cuadra = ubicarAltura(rotulos.calles[nombre], rotulos.numeros, direccion.altura);
      if (cuadra) {
        calles = [nombre, ...calles.filter((c) => c !== nombre)];
        break;
      }
    }
  }
  return { direccion, calles, cuadra };
}
