import { describe, expect, it } from "vitest";
import { esAlquilada, modeloNota, porcentaje, REQUISITOS_GENERALES, requisitosPara, validarSolicitud, type DatosSolicitud } from "@/lib/factibilidad/reglas";
import circular from "@data/circular.json";

const base: DatosSolicitud = { tipo: "nueva", relacion: "propietario", propiedadAlquilada: false, actividad: "Kiosco" };
const ids = (d: DatosSolicitud) => requisitosPara(d).map((r) => r.id);

describe("reglas de factibilidad (Circular N.º 01)", () => {
  it("los requisitos generales coinciden en cantidad con los de la circular", () => {
    expect(REQUISITOS_GENERALES).toHaveLength(circular.requisitosGenerales.length);
    expect(REQUISITOS_GENERALES).toHaveLength(7);
  });

  it("siempre incluye los siete requisitos generales, primero y en orden", () => {
    for (const tipo of ["nueva", "traslado", "transferencia"] as const)
      for (const relacion of ["propietario", "inquilino", "representante"] as const)
        expect(ids({ ...base, tipo, relacion }).slice(0, 7)).toEqual(REQUISITOS_GENERALES.map((r) => r.id));
  });

  it("nueva actividad pedida por el propietario: generales + título de propiedad", () => {
    expect(ids(base)).toEqual([...REQUISITOS_GENERALES.map((r) => r.id), "titulo-propiedad"]);
  });

  it("traslado suma la habilitación vigente y no los antecedentes", () => {
    const l = ids({ ...base, tipo: "traslado" });
    expect(l).toContain("habilitacion-vigente");
    expect(l).not.toContain("antecedentes-habilitacion");
  });

  it("transferencia suma los antecedentes de habilitación y no la habilitación vigente", () => {
    const l = ids({ ...base, tipo: "transferencia" });
    expect(l).toContain("antecedentes-habilitacion");
    expect(l).not.toContain("habilitacion-vigente");
  });

  it("si no pide el titular: autorización escrita, y nunca el título de propiedad", () => {
    for (const relacion of ["inquilino", "representante"] as const) {
      const l = ids({ ...base, relacion });
      expect(l).toContain("autorizacion-titular");
      expect(l).not.toContain("titulo-propiedad");
    }
  });

  it("propiedad alquilada: contrato de alquiler (el inquilino siempre cuenta como alquilada)", () => {
    expect(ids({ ...base, relacion: "inquilino", propiedadAlquilada: undefined })).toContain("contrato-alquiler");
    expect(ids({ ...base, relacion: "representante", propiedadAlquilada: true })).toContain("contrato-alquiler");
    expect(ids({ ...base, propiedadAlquilada: true })).toContain("contrato-alquiler");
    expect(ids(base)).not.toContain("contrato-alquiler");
    expect(esAlquilada({ relacion: "representante", propiedadAlquilada: false })).toBe(false);
  });

  it("no hay requisitos repetidos y cada condicional explica por qué aplica", () => {
    const l = requisitosPara({ tipo: "traslado", relacion: "inquilino", actividad: "Bar" });
    expect(new Set(l.map((r) => r.id)).size).toBe(l.length);
    for (const r of l.filter((x) => x.origen === "condicional")) expect(r.motivo).toBeTruthy();
  });

  it("valida los datos mínimos", () => {
    expect(validarSolicitud({})).toHaveLength(3);
    expect(validarSolicitud({ ...base })).toEqual([]);
    expect(validarSolicitud({ tipo: "nueva", relacion: "propietario", actividad: "Kiosco" })).toHaveLength(1);
    expect(validarSolicitud({ tipo: "nueva", relacion: "inquilino", actividad: "Kiosco" })).toEqual([]);
    expect(validarSolicitud({ ...base, actividad: "x".repeat(201) })).toHaveLength(1);
    expect(validarSolicitud({ ...base, actividad: "  a " })).toHaveLength(1);
  });

  it("calcula el porcentaje de avance sin pasarse de 100", () => {
    expect(porcentaje(8, 0)).toBe(0);
    expect(porcentaje(8, 4)).toBe(50);
    expect(porcentaje(8, 8)).toBe(100);
    expect(porcentaje(8, 12)).toBe(100);
    expect(porcentaje(0, 0)).toBe(0);
  });

  it("la nota modelo usa la destinataria configurada y no afirma una aprobación", () => {
    const nota = modeloNota(base, "Sra. Directora de Prueba").join("\n");
    expect(nota).toContain("Sra. Directora de Prueba");
    expect(nota).toContain("Kiosco");
    expect(nota).not.toMatch(/aprobad|certific|expediente n/i);
  });
});
