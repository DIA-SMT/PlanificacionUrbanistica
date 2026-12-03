import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { clasificarCelda, COLUMNAS_USO, parseHojaUsos } from "../scripts/lib/usos.mjs";
import { clasificarUso, llamadasDe } from "@/lib/usos/clasificar";
import type { DatosUsos } from "@/lib/data/types";
import usosJson from "@data/usos.json";
import edificacionJson from "@data/edificacion.json";
import nomencladorJson from "@data/nomenclador.json";

const usos = usosJson as unknown as DatosUsos;
const claves = new Set<string>(COLUMNAS_USO.map((c: { clave: string }) => c.clave));
const rawPath = path.join(process.cwd(), "data", "raw", "slides.json");
const hayRaw = fs.existsSync(rawPath);

describe("importación de planillas de usos del suelo", () => {
  it("están las 63 hojas, numeradas sin saltos, en las diapositivas 70 a 132", () => {
    expect(usos.totalHojas).toBe(63);
    expect(usos.hojas.map((h) => h.hoja)).toEqual(Array.from({ length: 63 }, (_, i) => i + 1));
    expect(usos.hojas.map((h) => h.slide)).toEqual(Array.from({ length: 63 }, (_, i) => 70 + i));
  });

  it("hay 22 columnas de distrito y cada actividad sólo usa esas columnas", () => {
    expect(usos.columnas).toHaveLength(22);
    for (const a of usos.actividades) for (const k of Object.keys(a.celdas)) expect(claves.has(k), `${a.id}: columna ${k}`).toBe(true);
  });

  it("las celdas vacías no se guardan: nunca se convierten en permitido ni en prohibido", () => {
    for (const a of usos.actividades) for (const v of Object.values(a.celdas)) expect(v.trim()).not.toBe("");
    const a = usos.actividades.find((x) => Object.keys(x.celdas).length < usos.columnas.length)!;
    const vacia = usos.columnas.find((c) => !(c.clave in a.celdas))!;
    const r = clasificarUso(a.celdas[vacia.clave], usos.hojas[a.hoja - 1].leyenda);
    expect(r.estado).toBe("sin_simbolo");
    expect(r.estado).not.toBe("permitido");
  });

  it("los identificadores de actividad son únicos y remiten a su hoja y diapositiva", () => {
    expect(new Set(usos.actividades.map((a) => a.id)).size).toBe(usos.actividades.length);
    for (const a of usos.actividades) {
      expect(a.hoja).toBeGreaterThanOrEqual(1);
      expect(a.hoja).toBeLessThanOrEqual(63);
      expect(a.slide).toBe(69 + a.hoja);
      expect(a.estado).toBe("pendiente_revision");
    }
  });

  it("se conservan los símbolos originales (no sólo asteriscos)", () => {
    const valores = Object.keys(usos.valoresCeldas);
    expect(valores).toContain("*");
    expect(valores.length).toBeGreaterThan(1);
  });

  it("clasifica la celda sin alterar su valor", () => {
    expect(clasificarCelda("")).toBe("sin_simbolo");
    expect(clasificarCelda("  ")).toBe("sin_simbolo");
    expect(clasificarCelda("*")).toBe("permitido");
    expect(clasificarCelda("300m2")).toBe("condicionado");
    expect(clasificarCelda("(1)")).toBe("condicionado");
  });

  it.runIf(hayRaw)("reprocesar la diapositiva 70 reproduce la hoja 1 publicada", () => {
    const raw = JSON.parse(fs.readFileSync(rawPath, "utf8"));
    const h = parseHojaUsos(raw.slides[69]);
    expect(h.hoja).toBe(1);
    expect(h.issues.filter((i: { nivel: string }) => i.nivel === "error")).toEqual([]);
    const acts = (h.items as { tipo: string; nombre: string; celdas?: Record<string, string> }[]).filter((i) => i.tipo === "actividad");
    const publicadas = usos.actividades.filter((a) => a.hoja === 1);
    expect(acts.map((a) => a.nombre)).toEqual(publicadas.map((a) => a.nombre));
    expect(acts.map((a) => a.celdas)).toEqual(publicadas.map((a) => a.celdas));
  });

  // Casos detectados en el cruce con la extracción geométrica del PDF 2014 (docs/cruce-planillas-urbania.md).
  describe("actividades con el nombre repartido en dos renglones", () => {
    const buscar = (hoja: number, inicio: string) => usos.actividades.filter((a) => a.hoja === hoja && a.nombre.startsWith(inicio));

    it("un renglón con sólo estacionamiento no corta la actividad (hojas 6 y 14)", () => {
      const [oficina] = buscar(6, "Maquinarias y equipos para oficina");
      expect(oficina.nombre).toBe("Maquinarias y equipos para oficina: máquinas de escribir,calcular,etc.");
      expect(oficina.celdas.C1).toBe("*");
      expect(oficina.estacionamiento).toBe("N.O.");
      const [reparacion] = buscar(14, "Reparación de aparatos y accesorios");
      expect(reparacion.nombre).toContain("eléctricos de uso comercial");
      expect(Object.keys(reparacion.celdas).length).toBeGreaterThan(0);
    });

    it("una fila con marcas en dos renglones queda como una sola actividad (hoja 7)", () => {
      const semillerias = buscar(7, "Semillerías");
      expect(semillerias).toHaveLength(1);
      expect(semillerias[0].nombre).toMatch(/para jardín$/);
      expect(semillerias[0].celdas).toMatchObject({ AE4: "200 m2", AE5: "300 m2", R1: "200 m2", C1: "*", S2: "*" });
      expect(usos.actividades.some((a) => a.hoja === 7 && /^para jardín/i.test(a.nombre))).toBe(false);
    });

    it("las dos elaboraciones de hielo son filas distintas con su propio nombre (hoja 36)", () => {
      const [amoniaco] = buscar(36, "Elaboración de hielo (con amoníaco)");
      const [freon] = buscar(36, "Elaboración de hielo (con freón)");
      expect(amoniaco.nombre).toBe("Elaboración de hielo (con amoníaco), excepto hielo seco");
      expect(freon.nombre).toBe("Elaboración de hielo (con freón), excepto hielo seco");
      expect(amoniaco.celdas.S2).toBe("*");
      expect(freon.celdas.S2).toBe("300m2");
    });

    it("ningún nombre de actividad empieza en minúscula", () => {
      for (const a of usos.actividades) expect(a.nombre, a.id).not.toMatch(/^[a-záéíóúñ]/);
    });
  });
});

describe("interpretación de símbolos para el ciudadano", () => {
  const leyenda = [
    { simbolo: "*", texto: "Permitido sin restricciones." },
    { simbolo: "", texto: "No permitido." },
    { simbolo: "(1)", texto: "Sólo sobre avenidas." },
  ];

  it("asterisco = permitido, citando la leyenda", () => {
    const r = clasificarUso("*", leyenda);
    expect(r.estado).toBe("permitido");
    expect(r.explicacion).toContain("Permitido sin restricciones");
  });

  it("otros valores = condicionado, con el valor original y su llamada", () => {
    const r = clasificarUso("* (1)", leyenda);
    expect(r.estado).toBe("condicionado");
    expect(r.valor).toBe("* (1)");
    expect(r.explicacion).toContain("Sólo sobre avenidas");
    expect(clasificarUso("300m2", leyenda).estado).toBe("condicionado");
    expect(llamadasDe("* (1) (++)")).toEqual(["(1)", "(++)"]);
  });

  it("celda vacía = sin símbolo: cita lo que dice la leyenda y pide confirmar", () => {
    const r = clasificarUso(undefined, leyenda);
    expect(r.estado).toBe("sin_simbolo");
    expect(r.explicacion).toMatch(/Confirmalo con la Dirección/);
    expect(clasificarUso("", []).explicacion).toMatch(/Consultá a la Dirección/);
  });

  it("distrito sin columna (LE, GE, PU, CC) = requiere evaluación, aunque haya valor", () => {
    expect(clasificarUso("*", leyenda, false).estado).toBe("requiere_evaluacion");
  });
});

describe("importación de planillas de edificación y nomenclador", () => {
  it("29 hojas de edificación con grilla e identificador único", () => {
    const hojas = edificacionJson.hojas;
    expect(hojas).toHaveLength(29);
    expect(new Set(hojas.map((h) => h.id)).size).toBe(29);
    for (const h of hojas) {
      expect(h.slide).toBeGreaterThanOrEqual(134);
      expect(h.slide).toBeLessThanOrEqual(162);
      expect(h.distritos.length).toBeGreaterThan(0);
    }
  });

  it("no se publican las hojas eliminadas (3, 5, 20, 22 y 25)", () => {
    const numeros = edificacionJson.hojas.map((h) => h.hoja);
    for (const n of [3, 5, 20, 22, 25]) expect(numeros).not.toContain(n);
  });

  it("677 calles con nombre y los cinco campos del original", () => {
    const calles = nomencladorJson.calles;
    expect(calles).toHaveLength(677);
    for (const c of calles) {
      expect(c.nombre.trim().length).toBeGreaterThan(0);
      for (const k of ["codigo", "cuadrante", "tramo", "tipo"] as const) expect(typeof c[k]).toBe("string");
    }
  });
});
