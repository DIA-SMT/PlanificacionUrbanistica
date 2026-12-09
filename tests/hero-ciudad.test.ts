import { describe, expect, it } from "vitest";
import { celdasDeEdificio } from "@/components/inicio/hero-ciudad.celdas";
import { PIEZAS_HERO } from "@/components/inicio/hero-ciudad.datos";

const edificio = (id: string) => PIEZAS_HERO.find((p) => p.id === id)!;

describe("celdasDeEdificio", () => {
  it("arma la grilla de pisos y columnas de cada cara, sin el remate de arriba", () => {
    // edificio-02: 7 líneas de piso (8 franjas, la de arriba es el remate) y 2 columnas en la cara izquierda.
    const celdas = celdasDeEdificio(edificio("edificio-02"));
    // Cara izquierda: 7 pisos × 3 columnas; cara derecha: 7 pisos × 1.
    expect(celdas).toHaveLength(7 * 3 + 7 * 1);
  });

  it("cada celda es un cuadrilátero dentro de la cara", () => {
    for (const p of PIEZAS_HERO.filter((x) => x.tipo === "edificio")) {
      const celdas = celdasDeEdificio(p);
      expect(celdas.length, p.id).toBeGreaterThan(0);
      for (const c of celdas) expect(c.split(" ")).toHaveLength(4);
    }
  });
});
