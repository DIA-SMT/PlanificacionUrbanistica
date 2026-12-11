import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { buscar } from "@/lib/search/indice";
import { buscarNormativa } from "@/lib/search/normativa";
import { coincide, expandir, normalizar, puntaje } from "@/lib/search/normalizar";

describe("normalización de texto", () => {
  it("ignora mayúsculas, tildes y signos", () => {
    expect(normalizar("  San  MARTÍN, Gral. ")).toBe("san martin gral");
    expect(normalizar("Ordenanza N.º 2648/98")).toContain("2648/98");
    expect(normalizar("Ñuñorco")).toBe(normalizar("nunorco"));
  });

  it("expande abreviaturas y variantes de escritura", () => {
    expect(expandir("Av. Mate de Luna")).toBe("avenida mate de luna");
    expect(expandir("Pje. Gral. Paz")).toBe("pasaje general paz");
    expect(expandir("24 de Septiembre")).toBe("24 de setiembre");
  });

  it("coincide por prefijo de palabra, con todas las palabras", () => {
    expect(coincide("Avenida Mate de Luna", "av mate")).toBe(true);
    expect(coincide("San Martín", "san martin")).toBe(true);
    expect(coincide("San Martín", "martin lorenzo")).toBe(false);
    expect(coincide("San Martín", "")).toBe(false);
  });

  it("ordena exacto > empieza con > contiene", () => {
    expect(puntaje("San Martín", "san martin")).toBeGreaterThan(puntaje("San Martín Norte", "san martin"));
    expect(puntaje("San Martín Norte", "san martin")).toBeGreaterThan(puntaje("General San Martín", "san martin"));
    expect(puntaje("Belgrano", "san martin")).toBe(0);
  });
});

describe("buscador global", () => {
  const categorias = (q: string) => buscar(q).map((g) => g.categoria);

  it("no devuelve nada con consultas vacías o de un carácter", () => {
    expect(buscar("")).toEqual([]);
    expect(buscar(" a ")).toEqual([]);
  });

  it("encuentra calles sin importar tildes", () => {
    const g = buscar("san martin").find((x) => x.categoria === "Calles");
    expect(g).toBeDefined();
    expect(g!.resultados[0].href).toMatch(/^\/nomenclador\?q=/);
  });

  it("encuentra distritos por código y arma la ruta de la ficha", () => {
    const g = buscar("R2a").find((x) => x.categoria === "Distritos");
    expect(g?.resultados[0].href).toBe("/distritos/R2a");
  });

  it("encuentra actividades, artículos y trámites", () => {
    expect(categorias("farmacia")).toContain("Actividades");
    expect(categorias("penalidades")).toContain("Artículos");
    expect(categorias("factibilidad")).toContain("Trámites");
  });

  it("una actividad lleva a la consulta por ubicación con esa actividad elegida", () => {
    const g = buscar("consultorio").find((x) => x.categoria === "Actividades");
    expect(g?.resultados.length).toBeGreaterThan(0);
    for (const r of g!.resultados) expect(r.href).toMatch(/^\/uso-del-suelo\/ubicacion\?actividad=u\d+-\d+#paso-ubicacion$/);
    const t = buscar("dónde se permite").find((x) => x.categoria === "Trámites");
    expect(t?.resultados.map((r) => r.href)).toContain("/uso-del-suelo/ubicacion");
  });

  it("agrupa por categoría y respeta el máximo por grupo", () => {
    for (const g of buscar("de", 3)) {
      expect(g.resultados.length).toBeLessThanOrEqual(3);
      expect(g.total).toBeGreaterThanOrEqual(g.resultados.length);
    }
  });

  it("todas las rutas devueltas son internas", () => {
    for (const g of buscar("comercio")) for (const r of g.resultados) expect(r.href.startsWith("/")).toBe(true);
  });
});

describe("búsqueda en la biblioteca normativa", () => {
  it("sin consulta lista todo y permite filtrar por tipo y capítulo", () => {
    expect(buscarNormativa("", "ordenanza")).toHaveLength(6);
    expect(buscarNormativa("", "articulo")).toHaveLength(50);
    expect(buscarNormativa("", "articulo", "III").every((r) => r.capitulo === "III")).toBe(true);
  });

  it("busca en el texto completo y enlaza al párrafo", () => {
    const r = buscarNormativa("cuerpo saliente");
    expect(r.length).toBeGreaterThan(0);
    expect(r.some((x) => /#p-\d+$/.test(x.href))).toBe(true);
    expect(r[0].fragmento).toBeTruthy();
  });

  it("devuelve vacío cuando el texto no figura", () => {
    expect(buscarNormativa("xilofonista zzzz")).toEqual([]);
  });
});
