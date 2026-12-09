import { describe, expect, it } from "vitest";
import { enlaceComoLlegar, INFO_POR_DEFECTO, mapaEmbebido, type InfoInstitucional } from "@/lib/config/institucional";

const con = (cambios: Partial<InfoInstitucional>): InfoInstitucional => ({ ...INFO_POR_DEFECTO, ...cambios });

describe("ubicación de la Dirección", () => {
  it("con dirección confirmada, el mapa y el enlace buscan calle y número, sin piso ni aclaraciones", () => {
    const info = con({ direccion: { valor: "Av. Sáenz Peña 56, 2.º piso (ex Terminal de Ómnibus)", estado: "confirmado" }, coordenadas: { valor: null, estado: "pendiente" } });
    const consulta = encodeURIComponent("Av. Sáenz Peña 56, San Miguel de Tucumán");
    expect(mapaEmbebido(info)).toBe(`https://www.google.com/maps?q=${consulta}&z=17&hl=es&output=embed`);
    expect(enlaceComoLlegar(info)).toBe(`https://www.google.com/maps/search/?api=1&query=${consulta}`);
  });

  it("con coordenadas confirmadas, usa el punto exacto", () => {
    const info = con({ coordenadas: { valor: { lat: -26.83, lng: -65.2 }, estado: "confirmado" } });
    expect(mapaEmbebido(info)).toContain(`q=${encodeURIComponent("-26.83,-65.2")}`);
  });

  it("sin dirección ni coordenadas confirmadas no hay mapa: nunca se estima una ubicación", () => {
    const info = con({ direccion: { valor: "Av. Sáenz Peña 56", estado: "pendiente" }, coordenadas: { valor: null, estado: "pendiente" } });
    expect(mapaEmbebido(info)).toBeNull();
    expect(enlaceComoLlegar(info)).toBeNull();
  });
});
