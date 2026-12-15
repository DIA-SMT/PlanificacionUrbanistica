// Distritos sobre el plano de la ciudad: tipos y lectura del color de los mosaicos. Sin datos del
// servidor (se usa en el cliente). El resumen de cada distrito lo arma resumenDistritosPlano().

export interface InfoDistritoPlano {
  codigo: string;
  nombre: string;
  grupo: string;
  color: string;
  /** null si el distrito no tiene columna en las planillas de usos. */
  usos: { permitidas: number; condicionadas: number; categorias: { nombre: string; n: number }[] } | null;
}

export interface DistritosPlano {
  zMax: number;
  colores: Record<string, string>;
  aproximados: Record<string, string>;
  info: Record<string, InfoDistritoPlano>;
}

export interface DistritoTocado {
  codigo: string;
  /** El dibujo no cierra bien el límite en esa parte: el distrito sale del rótulo más cercano. */
  aproximado: boolean;
  /** Otros distritos a pocos metros (la calle puede ser el límite). */
  vecinos: string[];
}

/** Color «#rrggbb» de los mosaicos → código, y si es la variante de límite aproximado. */
export function indicePorColor(d: Pick<DistritosPlano, "colores" | "aproximados">): Map<number, { codigo: string; aproximado: boolean }> {
  const m = new Map<number, { codigo: string; aproximado: boolean }>();
  for (const [codigo, h] of Object.entries(d.colores)) m.set(parseInt(h.slice(1), 16), { codigo, aproximado: false });
  for (const [codigo, h] of Object.entries(d.aproximados)) m.set(parseInt(h.slice(1), 16), { codigo, aproximado: true });
  return m;
}

/**
 * Distrito en un punto, leyendo los píxeles de alrededor (radio en píxeles del mosaico). `leer`
 * devuelve el color [r, g, b, a] de un píxel o null si no hay. El centro manda; si cae sobre una
 * línea, el color más cercano. Los demás códigos del radio son los vecinos.
 */
export function distritoEnPixel(
  x: number,
  y: number,
  leer: (x: number, y: number) => [number, number, number, number] | null,
  indice: Map<number, { codigo: string; aproximado: boolean }>,
  radio = 10,
): DistritoTocado | null {
  const hallados: { codigo: string; aproximado: boolean; d: number }[] = [];
  for (let dy = -radio; dy <= radio; dy++)
    for (let dx = -radio; dx <= radio; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > radio) continue;
      const p = leer(x + dx, y + dy);
      if (!p || p[3] < 128) continue;
      const e = indice.get((p[0] << 16) | (p[1] << 8) | p[2]);
      if (e) hallados.push({ ...e, d });
    }
  if (!hallados.length) return null;
  hallados.sort((a, b) => a.d - b.d);
  const centro = hallados[0];
  const vecinos = [...new Set(hallados.map((h) => h.codigo))].filter((c) => c !== centro.codigo);
  return { codigo: centro.codigo, aproximado: centro.aproximado, vecinos };
}
