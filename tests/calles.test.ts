import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { calles } from "@/lib/data";
import { nombreNatural } from "@/lib/data/calles";

describe("Nomenclador — nombre en orden natural", () => {
  it("da vuelta el nombre en la coma, como se dice", () => {
    expect(nombreNatural("Acha, General Mariano de")).toBe("General Mariano de Acha");
    expect(nombreNatural("Abogados, De los")).toBe("De los Abogados");
    expect(nombreNatural("Alvarez Condarco, Antonio")).toBe("Antonio Alvarez Condarco");
    expect(nombreNatural("Alberdi, Juan Bautista")).toBe("Juan Bautista Alberdi");
  });

  it("deja la aclaración entre paréntesis al final", () => {
    expect(nombreNatural("Allende, Salvador (Diagonal Sur)")).toBe("Salvador Allende (Diagonal Sur)");
    expect(nombreNatural("Leguizamo, Irineo (A)")).toBe("Irineo Leguizamo (A)");
    expect(nombreNatural("Cáceres, Capitán  (P. 9 de Julio)")).toBe("Capitán Cáceres (P. 9 de Julio)");
  });

  it("no cambia los nombres sin coma", () => {
    expect(nombreNatural("Alemania")).toBe("Alemania");
    expect(nombreNatural("24 de Septiembre")).toBe("24 de Septiembre");
    expect(nombreNatural("Avenida de Circunvalación")).toBe("Avenida de Circunvalación");
  });

  it("en todo el nomenclador conserva las mismas palabras, sin comas ni espacios dobles", () => {
    const palabras = (s: string) => s.replace(/[,]/g, " ").split(/\s+/).filter(Boolean).sort().join(" ");
    for (const c of calles) {
      const n = nombreNatural(c.nombre);
      expect(n, c.nombre).not.toMatch(/,|\s{2}|^\s|\s$/);
      expect(palabras(n), c.nombre).toBe(palabras(c.nombre));
    }
  });
});
