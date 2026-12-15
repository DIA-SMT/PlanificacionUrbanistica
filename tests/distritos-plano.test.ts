import { describe, expect, it, vi } from "vitest";
import { distritoEnPixel, indicePorColor } from "@/lib/mapa/distritos-plano";

vi.mock("server-only", () => ({}));

const d = { colores: { R2a: "#7cb342", C2: "#e65100" }, aproximados: { R2a: "#7cb344", C2: "#e65102" } };
const ind = indicePorColor(d);
const rgba = (h: string): [number, number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];

describe("distritos sobre el plano", () => {
  it("el color exacto del mosaico da el código; la variante, el límite aproximado", () => {
    expect(distritoEnPixel(0, 0, () => rgba("#7cb342"), ind)).toEqual({ codigo: "R2a", aproximado: false, vecinos: [] });
    expect(distritoEnPixel(0, 0, () => rgba("#e65102"), ind)?.aproximado).toBe(true);
  });

  it("sin color (calle, río) no inventa un distrito", () => {
    expect(distritoEnPixel(0, 0, () => null, ind)).toBeNull();
    expect(distritoEnPixel(0, 0, () => [10, 20, 30, 255], ind)).toBeNull();
  });

  it("manda el centro; el otro distrito del radio es vecino", () => {
    // R2a a la izquierda de x = 3, C2 desde x = 3.
    const r = distritoEnPixel(0, 0, (x) => rgba(x < 3 ? "#7cb342" : "#e65100"), ind, 6);
    expect(r).toEqual({ codigo: "R2a", aproximado: false, vecinos: ["C2"] });
  });

  it("si el punto cae sobre una línea, toma el color más cercano", () => {
    const r = distritoEnPixel(0, 0, (x, y) => (Math.abs(x) <= 1 && Math.abs(y) <= 1 ? null : rgba("#e65100")), ind, 6);
    expect(r?.codigo).toBe("C2");
  });

  it("el resumen cuenta las actividades con «*» como en la ficha del distrito", async () => {
    const { resumenDistritosPlano } = await import("@/lib/mapa/resumen-distritos");
    const { usos } = await import("@/lib/data");
    const r = resumenDistritosPlano();
    const r2a = r.info.R2a;
    expect(r2a.color).toMatch(/^#[0-9a-f]{6}$/);
    const col = usos.columnas.find((c) => c.distritos.includes("R2a"))!;
    const esperadas = usos.actividades.filter((a) => (a.celdas[col.clave] ?? "").trim() === "*").length;
    expect(r2a.usos?.permitidas).toBe(esperadas);
    expect(r2a.usos!.categorias.reduce((s, c) => s + c.n, 0)).toBe(esperadas);
    // Todos los códigos tienen un color distinto.
    expect(new Set(Object.values(r.colores)).size).toBe(Object.keys(r.colores).length);
  });
});
