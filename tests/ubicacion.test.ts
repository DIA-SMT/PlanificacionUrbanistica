import { describe, expect, it } from "vitest";
import type { DatosUsos, Distrito } from "@/lib/data/types";
import { agruparPorEstado, ORDEN_ESTADOS, planosDeCuadrante, usoPorDistrito } from "@/lib/usos/ubicacion";
import usosJson from "@data/usos.json";
import distritosJson from "@data/distritos.json";

const usos = usosJson as unknown as DatosUsos;
const distritos = distritosJson.distritos as unknown as Distrito[];
const leyendaDe = (hoja: number) => usos.hojas.find((h) => h.hoja === hoja)?.leyenda ?? [];

describe("consulta por ubicación", () => {
  const consultorios = usos.actividades.find((a) => a.nombre === "Estudios y consultorios profesionales")!;
  const lista = usoPorDistrito(consultorios, usos.columnas, distritos, leyendaDe(consultorios.hoja));
  const de = (cod: string) => lista.find((u) => u.codigo === cod)!.resultado;

  it("da un resultado por cada distrito", () => {
    expect(lista.map((u) => u.codigo)).toEqual(distritos.map((d) => d.codigo));
  });

  it("los distritos que comparten columna leen la misma celda", () => {
    // C1a y C1b comparten la columna C1 de las planillas.
    expect(de("C1a")).toEqual(de("C1b"));
    expect(de("C1a").estado).toBe("permitido");
  });

  it("una celda vacía queda sin símbolo, nunca permitida ni prohibida", () => {
    expect(consultorios.celdas.AE1).toBeUndefined();
    expect(de("AE1").estado).toBe("sin_simbolo");
  });

  it("los distritos sin columna en las planillas los evalúa la Dirección", () => {
    for (const cod of ["LE1", "LE2", "CC", "GE", "PU"]) expect(de(cod).estado).toBe("requiere_evaluacion");
  });

  it("agrupa por estado en orden y sin grupos vacíos", () => {
    const grupos = agruparPorEstado(lista);
    expect(grupos.map((g) => g.estado)).toEqual(ORDEN_ESTADOS.filter((e) => lista.some((u) => u.resultado.estado === e)));
    expect(grupos.reduce((n, g) => n + g.distritos.length, 0)).toBe(lista.length);
  });

  it("lleva cada cuadrante del nomenclador a sus planos", () => {
    expect(planosDeCuadrante("NO")).toEqual(["NO"]);
    expect(planosDeCuadrante(" se ")).toEqual(["SE"]);
    expect(planosDeCuadrante("N")).toEqual(["NO", "NE"]);
    expect(planosDeCuadrante("S")).toEqual(["SO", "SE"]);
    expect(planosDeCuadrante("EE")).toEqual(["NE", "SE"]);
    expect(planosDeCuadrante("OO")).toEqual(["NO", "SO"]);
    expect(planosDeCuadrante("")).toEqual([]);
    expect(planosDeCuadrante("X")).toEqual([]);
  });
});
