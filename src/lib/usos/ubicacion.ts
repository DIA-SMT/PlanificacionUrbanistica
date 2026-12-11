// Consulta por ubicación: qué dicen las planillas de usos para una actividad en cada distrito,
// y qué planos de cuadrante corresponden a una calle del nomenclador. Módulo puro y probado.
//
// El portal no georreferencia direcciones (los planos son láminas sin coordenadas): el distrito
// lo identifica la persona en el plano. Acá sólo se cruzan datos que ya están en las planillas.
import type { Actividad, ColumnaUso, EntradaLeyenda } from "@/lib/data/types";
import { clasificarUso, type EstadoUso, type ResultadoUso } from "./clasificar";

export interface UsoEnDistrito {
  codigo: string;
  nombre: string;
  resultado: ResultadoUso;
}

/** Resultado de la actividad en cada distrito, en el orden recibido. */
export function usoPorDistrito(
  actividad: Pick<Actividad, "celdas">,
  columnas: ColumnaUso[],
  distritos: { codigo: string; nombre: string }[],
  leyenda: EntradaLeyenda[],
): UsoEnDistrito[] {
  return distritos.map((d) => {
    const col = columnas.find((c) => c.distritos.includes(d.codigo));
    return { codigo: d.codigo, nombre: d.nombre, resultado: clasificarUso(col ? actividad.celdas[col.clave] : undefined, leyenda, Boolean(col)) };
  });
}

/** Orden en que se muestran los estados en el resumen. */
export const ORDEN_ESTADOS: EstadoUso[] = ["permitido", "condicionado", "sin_simbolo", "requiere_evaluacion", "sin_informacion"];

/** Agrupa los distritos por estado, sin grupos vacíos y en ORDEN_ESTADOS. */
export function agruparPorEstado(lista: UsoEnDistrito[]): { estado: EstadoUso; distritos: UsoEnDistrito[] }[] {
  return ORDEN_ESTADOS.map((estado) => ({ estado, distritos: lista.filter((u) => u.resultado.estado === estado) })).filter((g) => g.distritos.length > 0);
}

/**
 * Planos de cuadrante (NO, NE, SE, SO) donde buscar una calle según el cuadrante del nomenclador.
 * Las calles de los ejes figuran con una sola letra (N, S, E, O; también EE y OO): se devuelven
 * los dos cuadrantes que comparten esa orientación. Sin cuadrante, lista vacía.
 */
export function planosDeCuadrante(cuadrante: string): string[] {
  const c = cuadrante.trim().toUpperCase();
  if (["NO", "NE", "SE", "SO"].includes(c)) return [c];
  const eje = c.length === 2 && c[0] === c[1] ? c[0] : c;
  const pares: Record<string, string[]> = { N: ["NO", "NE"], S: ["SO", "SE"], E: ["NE", "SE"], O: ["NO", "SO"] };
  return pares[eje] ?? [];
}
