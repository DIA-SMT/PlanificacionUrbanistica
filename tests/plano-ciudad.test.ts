import { describe, expect, it } from "vitest";
import rotulosJson from "../public/planos/ciudad/rotulos.json";
import { buscarDireccion, callesDelPlano, codigoDelPlano, separarDireccion, ubicarAltura, type RotulosPlano } from "@/lib/mapa/plano-ciudad";

const rotulos = rotulosJson as unknown as RotulosPlano;

describe("Plano de la ciudad — dirección", () => {
  it("separa la calle de la altura y saca el tipo de vía", () => {
    expect(separarDireccion("av. saenz peña 56")).toEqual({ calle: "saenz pena", altura: 56 });
    expect(separarDireccion("Mate de Luna al 2300")).toEqual({ calle: "mate de luna", altura: 2300 });
    expect(separarDireccion("Pje. Acevedo")).toEqual({ calle: "acevedo", altura: null });
  });

  it("no confunde un nombre que empieza con número con una altura", () => {
    expect(separarDireccion("24 de Setiembre")).toEqual({ calle: "24 de setiembre", altura: null });
    expect(separarDireccion("24 de Setiembre 500")).toEqual({ calle: "24 de setiembre", altura: 500 });
  });
});

describe("Plano de la ciudad — rótulos", () => {
  it("el índice tiene calles, numeración y códigos de distrito", () => {
    expect(Object.keys(rotulos.calles).length).toBeGreaterThan(1000);
    expect(rotulos.numeros.length).toBeGreaterThan(2000);
    expect(Object.keys(rotulos.codigos)).toEqual(expect.arrayContaining(["R1", "R2a", "C2", "PU", "GE"]));
  });

  it("encuentra la calle con el nombre del nomenclador aunque el plano abrevie", () => {
    expect(callesDelPlano(rotulos, "Acha, General Mariano de")[0]).toBe("Acha, Gral. Mariano de");
    expect(callesDelPlano(rotulos, "Sáenz Peña, Presidente Roque")[0]).toBe("Sáenz Peña, Roque");
  });

  it("con altura, elige la calle que tiene ese número rotulado", () => {
    const r = buscarDireccion(rotulos, "av. saenz peña 56");
    expect(r.calles[0]).toBe("Sáenz Peña, Roque");
    expect(r.cuadra?.numero).toBe(0);
  });

  it("ubica la cuadra por la numeración que sigue a lo largo de la calle", () => {
    expect(buscarDireccion(rotulos, "Belgrano 1500").cuadra?.numero).toBe(1500);
    expect(buscarDireccion(rotulos, "Mate de Luna 2300").cuadra?.numero).toBe(2300);
  });

  it("si el plano no rotula esa altura junto a la calle, no inventa una cuadra", () => {
    expect(ubicarAltura(rotulos.calles["Sáenz Peña, Roque"], rotulos.numeros, 9900)).toBeNull();
    // Junto a Alsina hay un 900 y un 1000, pero son de dos calles que la cruzan: no es Alsina 900.
    expect(buscarDireccion(rotulos, "Alsina 900").cuadra).toBeNull();
  });

  it("reconoce un código de distrito", () => {
    expect(codigoDelPlano(rotulos, "r2a")).toBe("R2a");
    expect(codigoDelPlano(rotulos, "Alberdi")).toBeNull();
  });
});
