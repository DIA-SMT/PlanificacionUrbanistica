// Interpretación de las celdas de las planillas de usos. Módulo puro y probado.
// Criterio: se conserva el símbolo original y se lo explica con la leyenda de la propia hoja.
// Una celda vacía NO se convierte en "prohibido": se informa que no tiene símbolo y qué dice la leyenda.
import type { EntradaLeyenda } from "@/lib/data/types";

export type EstadoUso = "permitido" | "condicionado" | "sin_simbolo" | "requiere_evaluacion" | "sin_informacion";

export interface ResultadoUso {
  estado: EstadoUso;
  etiqueta: string;
  /** Valor original de la celda ("" si está vacía). */
  valor: string;
  explicacion: string;
  /** Entradas de la leyenda de la hoja que explican el valor. */
  referencias: EntradaLeyenda[];
}

export const ETIQUETAS_USO: Record<EstadoUso, string> = {
  permitido: "Uso permitido",
  condicionado: "Uso condicionado",
  sin_simbolo: "Sin símbolo en la planilla",
  requiere_evaluacion: "Requiere evaluación",
  sin_informacion: "Información no disponible",
};

const limpiar = (s: string) => s.replace(/\s+/g, " ").trim();

/** Llamadas contenidas en un valor: "(1)", "(*)", "(++)"… */
export const llamadasDe = (valor: string) => valor.match(/\([^)]{1,5}\)/g) ?? [];

/**
 * @param valor      texto original de la celda (undefined o "" = vacía)
 * @param leyenda    leyenda de la hoja donde está la actividad
 * @param enPlanilla false si el distrito no tiene columna en las planillas (LE, GE, PU, CC)
 */
export function clasificarUso(valor: string | undefined, leyenda: EntradaLeyenda[], enPlanilla = true): ResultadoUso {
  if (!enPlanilla)
    return {
      estado: "requiere_evaluacion",
      etiqueta: ETIQUETAS_USO.requiere_evaluacion,
      valor: "",
      explicacion: "Este distrito no figura como columna en las planillas de usos del suelo. Sus usos se rigen por disposiciones particulares y los evalúa la Dirección.",
      referencias: [],
    };
  const v = limpiar(valor ?? "");
  if (v === "") {
    const blanco = leyenda.find((l) => l.simbolo === "");
    return {
      estado: "sin_simbolo",
      etiqueta: ETIQUETAS_USO.sin_simbolo,
      valor: "",
      explicacion: blanco
        ? `La planilla no consigna ningún símbolo para este distrito. La leyenda de la hoja asigna a la celda en blanco el significado “${blanco.texto.replace(/\.$/, "")}”. Confirmalo con la Dirección.`
        : "La planilla no consigna ningún símbolo para este distrito y la hoja no explica la celda en blanco. Consultá a la Dirección.",
      referencias: blanco ? [blanco] : [],
    };
  }
  if (v === "*") {
    const ref = leyenda.find((l) => l.simbolo === "*");
    return { estado: "permitido", etiqueta: ETIQUETAS_USO.permitido, valor: v, explicacion: ref ? `“*”: ${ref.texto}` : "“*”: permitido sin restricciones, según la simbología general de las planillas.", referencias: ref ? [ref] : [] };
  }
  const referencias = llamadasDe(v)
    .map((ll) => leyenda.find((l) => l.simbolo === ll))
    .filter((x): x is EntradaLeyenda => Boolean(x));
  const superficie = /^(\d+)\s*m2$/i.exec(v);
  let explicacion: string;
  if (referencias.length) explicacion = referencias.map((r) => `“${r.simbolo}”: ${r.texto}`).join(" ");
  else if (superficie) explicacion = `La planilla consigna “${superficie[1]} m²” en lugar del símbolo de permitido. La hoja no explica el alcance de ese valor: consultá a la Dirección.`;
  else explicacion = `La planilla consigna “${v}”. La hoja no incluye una explicación para este valor: consultá a la Dirección.`;
  return { estado: "condicionado", etiqueta: ETIQUETAS_USO.condicionado, valor: v, explicacion, referencias };
}

/** Explica el requerimiento de estacionamiento o de carga y descarga con la leyenda de la hoja. */
export function explicarRequerimiento(valor: string, leyenda: EntradaLeyenda[], tipo: "estacionamiento" | "carga"): string {
  const v = limpiar(valor);
  if (!v) return "La planilla no consigna requerimiento.";
  // La planilla lo escribe de varias formas (“N.O.”, “N.O:”, “N.O.-”, “N.O”): todas son la misma referencia.
  if (/^N\.?\s*O[.:\-\s]*$/i.test(v)) return "N.O.: no obligatorio (según la referencia de la planilla).";
  if (tipo === "carga" && v.includes("#")) {
    const ref = leyenda.find((l) => l.simbolo === "#");
    return `#: ${ref ? ref.texto : "en el interior de la parcela, según Art. 21.º"}`;
  }
  if (tipo === "estacionamiento" && /^\d$/.test(v)) {
    const ref = leyenda.find((l) => l.simbolo && /^1\s*[aá]\s*7$/i.test(l.simbolo));
    return `Categoría ${v} — ${ref ? ref.texto : "ver Art. 21.º del Código"}`;
  }
  return `Valor original de la planilla: “${v}”.`;
}
