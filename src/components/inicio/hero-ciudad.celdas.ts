import type { PiezaHero } from "./hero-ciudad.datos";

type Punto = [number, number];

const puntosDe = (d: string): Punto[] => [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const fmt = (p: Punto) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;

/**
 * Cuadraditos de las fachadas de un edificio, para poder pintarlos.
 *
 * En el SVG las fachadas son dos caras (rellenos de 4 vértices con dos aristas verticales) y la grilla son
 * líneas: los pisos cruzan la cara de lado a lado y las columnas la recorren de arriba abajo. Cada cara se
 * parametriza con u (horizontal, 0 a 1) y v (vertical, 0 a 1, desde el borde superior); los cortes de la
 * grilla dan las celdas. Se descartan las franjas mucho más finas que un piso (el remate de arriba) y la
 * puerta, que no cruza la cara.
 */
export function celdasDeEdificio(pieza: PiezaHero): string[] {
  const rellenos = pieza.caminos.filter((c) => c.relleno);
  const trazos = pieza.caminos.filter((c) => c.trazo).map((c) => puntosDe(c.d));
  const celdas: string[] = [];

  // Las dos primeras son las caras laterales; la tercera, el techo.
  for (const cara of rellenos.slice(0, 2)) {
    const v = puntosDe(cara.d);
    if (v.length !== 4) continue;
    const xs = v.map((p) => p[0]);
    const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
    const ancho = x1 - x0;
    if (ancho < 1) continue;
    const borde = (x: number) => v.filter((p) => Math.abs(p[0] - x) < 0.05).map((p) => p[1]);
    const [izq, der] = [borde(x0), borde(x1)];
    if (izq.length !== 2 || der.length !== 2) continue;
    const arribaIzq = Math.min(...izq);
    const arribaDer = Math.min(...der);
    const alto = Math.max(...izq) - arribaIzq;
    const arriba = (x: number) => arribaIzq + ((x - x0) / ancho) * (arribaDer - arribaIzq);
    const aUV = ([x, y]: Punto) => [(x - x0) / ancho, (y - arriba(x)) / alto] as const;
    const deUV = (u: number, w: number): Punto => {
      const x = x0 + u * ancho;
      return [x, arriba(x) + w * alto];
    };

    const cortesU = new Set<number>([0, 1]);
    const cortesV = new Set<number>([0, 1]);
    for (const linea of trazos)
      for (let i = 0; i + 1 < linea.length; i++) {
        const [ua, va] = aUV(linea[i]);
        const [ub, vb] = aUV(linea[i + 1]);
        const dentro = [ua, ub].every((u) => u > -0.01 && u < 1.01) && [va, vb].every((w) => w > -0.01 && w < 1.01);
        if (!dentro) continue;
        // Columna: u constante y recorre casi toda la altura. Piso: v constante y cruza toda la cara.
        if (Math.abs(ua - ub) < 0.01 && Math.abs(va - vb) > 0.6 && ua > 0.02 && ua < 0.98) cortesU.add(Math.round(ua * 1000) / 1000);
        if (Math.abs(va - vb) < 0.01 && Math.abs(ua - ub) > 0.95 && va > 0.01 && va < 0.99) cortesV.add(Math.round(va * 1000) / 1000);
      }

    const us = [...cortesU].sort((a, b) => a - b);
    const vs = [...cortesV].sort((a, b) => a - b);
    const franjas = vs.slice(1).map((w, i) => w - vs[i]);
    const piso = [...franjas].sort((a, b) => a - b)[Math.floor(franjas.length / 2)] ?? 0;
    for (let j = 0; j + 1 < vs.length; j++) {
      if (franjas[j] < piso * 0.6) continue;
      for (let i = 0; i + 1 < us.length; i++)
        celdas.push([deUV(us[i], vs[j]), deUV(us[i + 1], vs[j]), deUV(us[i + 1], vs[j + 1]), deUV(us[i], vs[j + 1])].map(fmt).join(" "));
    }
  }
  return celdas;
}
