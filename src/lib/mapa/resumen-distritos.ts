import "server-only";
import distritosPlano from "@data/distritos-plano.json";
import { distritos, usos } from "@/lib/data";
import type { DistritosPlano, InfoDistritoPlano } from "./distritos-plano";

const tipo = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

let cache: DistritosPlano | null = null;

/**
 * Colores del plano y, por distrito, cuántas actividades permite según las planillas de usos
 * («*», permitido según la leyenda) o con condición o llamada, y en qué categorías.
 */
export function resumenDistritosPlano(): DistritosPlano {
  if (cache) return cache;
  const info: Record<string, InfoDistritoPlano> = {};
  for (const d of distritos) {
    const columna = d.columnaUsos ? usos.columnas.find((c) => c.clave === d.columnaUsos) : undefined;
    let resumen: InfoDistritoPlano["usos"] = null;
    if (columna) {
      let permitidas = 0;
      let condicionadas = 0;
      const porCategoria = new Map<string, number>();
      for (const a of usos.actividades) {
        const v = (a.celdas[columna.clave] ?? "").trim();
        if (v === "*") {
          permitidas++;
          porCategoria.set(a.categoria ?? "Otras", (porCategoria.get(a.categoria ?? "Otras") ?? 0) + 1);
        } else if (v) condicionadas++;
      }
      const categorias = [...porCategoria].map(([nombre, n]) => ({ nombre: tipo(nombre), n })).sort((a, b) => b.n - a.n);
      resumen = { permitidas, condicionadas, categorias };
    }
    info[d.codigo] = { codigo: d.codigo, nombre: d.nombre, grupo: tipo(d.grupo ?? ""), color: distritosPlano.colores[d.codigo as keyof typeof distritosPlano.colores] ?? "#888888", usos: resumen };
  }
  cache = { zMax: distritosPlano.zMax, colores: distritosPlano.colores, aproximados: distritosPlano.aproximados, info };
  return cache;
}
