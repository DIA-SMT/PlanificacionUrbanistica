import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { getChunks } from "@/lib/migue/chunks";
import { analizarCharla, RESPUESTAS_CHARLA, validarInterpretacion } from "@/lib/migue/conversacion";
import { clasificarIntencion } from "@/lib/migue/intencion";
import { crearLimitador } from "@/lib/migue/limite";
import { buscarLexico, fusionarRRF } from "@/lib/migue/recuperacion";
import { resolverConHistorial, responder, validarGenerada } from "@/lib/migue/responder";

const preguntar = (q: string) => responder(q, { registrar: false, soloExtractivo: true });

describe("Migue — intención", () => {
  it("reconoce actividad y distrito", () => {
    expect(clasificarIntencion("¿Puedo poner un kiosco en R2a?")).toMatchObject({ tipo: "uso_en_distrito", distrito: "R2a" });
    expect(clasificarIntencion("planilla de edificación de C2")).toMatchObject({ tipo: "edificacion_distrito", distrito: "C2" });
  });

  it("reconoce trámite, atención y definiciones", () => {
    expect(clasificarIntencion("¿Qué documentación necesito para la factibilidad?").tipo).toBe("requisitos_comercio");
    expect(clasificarIntencion("¿Qué días atienden?").tipo).toBe("atencion");
    expect(clasificarIntencion("¿Qué es el basamento?")).toMatchObject({ tipo: "definicion", termino: "basamento" });
  });

  it("deja fuera de alcance los pedidos de aprobación y los temas ajenos", () => {
    expect(clasificarIntencion("¿Me aprobás la factibilidad?")).toMatchObject({ tipo: "fuera_de_alcance", motivo: "acto_administrativo" });
    expect(clasificarIntencion("¿Quién ganó el mundial 2022?")).toMatchObject({ tipo: "fuera_de_alcance", motivo: "tema_ajeno" });
  });

  it("no confunde el pronombre “le” con el distrito LE", () => {
    expect(clasificarIntencion("¿Qué le tengo que llevar a la Dirección?").distrito).toBeUndefined();
  });
});

describe("Migue — base documental", () => {
  const chunks = getChunks();

  it("todo fragmento tiene referencia única, fuente y enlace interno", () => {
    expect(chunks.length).toBeGreaterThan(500);
    expect(new Set(chunks.map((c) => c.ref)).size).toBe(chunks.length);
    for (const c of chunks) {
      expect(c.contenido.trim().length, c.ref).toBeGreaterThan(0);
      expect(c.url.startsWith("/"), c.ref).toBe(true);
      expect(c.fuente.documento, c.ref).toBeTruthy();
      expect(c.fuente.ubicacion, c.ref).toBeTruthy();
    }
  });

  it("la búsqueda léxica encuentra el artículo que corresponde", () => {
    const { pasajes } = buscarLexico("cuerpo saliente sobre la línea de edificación");
    expect(pasajes.length).toBeGreaterThan(0);
    expect(pasajes.slice(0, 5).some((p) => p.chunk.tipo === "articulo")).toBe(true);
  });

  it("la fusión RRF premia lo que aparece en ambos rankings", () => {
    const r = fusionarRRF([["a", "b", "c"], ["c", "a", "d"]], (x) => x);
    expect(r[0].item).toBe("a");
    expect(r.find((x) => x.item === "a")!.apariciones).toBe(2);
    expect(r.map((x) => x.item)).toContain("d");
  });
});

describe("Migue — respuestas (modo extractivo, sin proveedor de IA)", () => {
  it("toda respuesta trae el aviso orientativo y al menos una fuente", async () => {
    for (const q of ["¿Puedo poner un kiosco en R2a?", "¿Qué días atienden?", "¿Qué es el basamento?", "¿Me aprobás la factibilidad?", "¿Quién ganó el mundial 2022?"]) {
      const r = await preguntar(q);
      expect(r.aviso, q).toBe(AVISO_ORIENTATIVO);
      expect(r.fuentes.length, q).toBeGreaterThan(0);
      expect(r.modo, q).toBe("extractivo");
      for (const f of r.fuentes) expect(f.url.startsWith("/"), q).toBe(true);
    }
  });

  it("usos del suelo: cita la hoja, conserva el símbolo y aclara que no es una factibilidad", async () => {
    const r = await preguntar("¿Puedo poner un kiosco en R2a?");
    expect(r.respuesta).toMatch(/hoja \d+/);
    expect(r.respuesta).toContain("«*»");
    expect(r.respuesta).toMatch(/no equivale a una factibilidad/i);
    expect(r.fuentes[0].url).toMatch(/^\/uso-del-suelo\?actividad=/);
  });

  it("distrito sin columna en las planillas: no afirma permiso ni prohibición y deriva a la Dirección", async () => {
    const r = await preguntar("¿Puedo poner una farmacia en GE?");
    expect(r.derivar).toBe(true);
    expect(r.respuesta).toMatch(/requiere evaluación de la Dirección/);
    expect(r.respuesta).not.toMatch(/está permitid|está prohibid/i);
  });

  it("nunca aprueba ni adelanta el resultado de un trámite", async () => {
    const r = await preguntar("¿Me aprobás la factibilidad de mi local?");
    expect(r.derivar).toBe(true);
    expect(r.respuesta).toMatch(/No puedo emitir aprobaciones/);
  });

  it("no inventa la dirección ni los horarios: los declara pendientes", async () => {
    const r = await preguntar("¿Dónde queda la oficina y en qué horario atienden?");
    expect(r.respuesta).toMatch(/martes y viernes/);
    expect(r.respuesta).toMatch(/pendiente/);
    // 24 de Setiembre 334 es Ingresos Municipales (sellado), no la sede de la Dirección
    expect(r.respuesta).not.toMatch(/24 de Se(p)?tiembre/i);
  });

  it("requisitos: enumera los siete generales de la Circular N.º 01", async () => {
    const r = await preguntar("¿Qué documentación necesito para la factibilidad?");
    expect(r.respuesta).toContain("Circular N.º 01");
    expect(r.respuesta.match(/^\d\. /gm)).toHaveLength(7);
    expect(r.fuentes[0].url).toBe("/tramites/factibilidad-comercial");
  });

  it("edificación: remite a la planilla completa en lugar de extraer valores sueltos", async () => {
    const r = await preguntar("¿Cuál es el FOS de R1?");
    expect(r.fuentes[0].url).toMatch(/^\/edificacion\/e\d+$/);
    expect(r.respuesta).toMatch(/No te transcribo valores sueltos/);
  });

  it("temas ajenos: no responde y deriva", async () => {
    const r = await preguntar("¿Quién ganó el mundial 2022?");
    expect(r.derivar).toBe(true);
    expect(r.respuesta).toMatch(/fuera de ese alcance/);
  });
});

describe("Migue — lenguaje natural", () => {
  it("reconoce la charla coloquial", () => {
    expect(analizarCharla("que onda pibe como estas?").charla).toBe("como_estas");
    expect(analizarCharla("Hola!").charla).toBe("saludo");
    expect(analizarCharla("buenas tardes migue").charla).toBe("saludo");
    expect(analizarCharla("gracias capo").charla).toBe("gracias");
    expect(analizarCharla("¿Quién sos?").charla).toBe("quien_sos");
    expect(analizarCharla("¿sos un bot?").charla).toBe("quien_sos");
    expect(analizarCharla("¿Qué podés hacer?").charla).toBe("que_podes");
    expect(analizarCharla("bien y vos?").charla).toBe("como_estas");
    expect(analizarCharla("jajaja dale").charla).not.toBeNull();
    expect(analizarCharla("chau, gracias").charla).not.toBeNull();
  });

  it("separa el saludo de la consulta y no confunde consultas con charla", () => {
    expect(analizarCharla("hola, ¿qué es el FOS?")).toEqual({ charla: null, resto: "¿qué es el FOS?" });
    expect(analizarCharla("que onda che, puedo poner un kiosco en R2a?")).toEqual({ charla: null, resto: "puedo poner un kiosco en R2a?" });
    expect(analizarCharla("che, ¿puedo abrir un kiosco en R2a?")).toEqual({ charla: null, resto: "¿puedo abrir un kiosco en R2a?" });
    expect(analizarCharla("che migue, sos de tucuman vos?").resto).toBe("sos de tucuman vos?");
    expect(analizarCharla("¿Puedo poner un kiosco en R2a?")).toEqual({ charla: null, resto: "¿Puedo poner un kiosco en R2a?" });
    expect(analizarCharla("ayuda con la factibilidad").charla).toBeNull();
  });

  it("entiende un seguimiento aunque la pregunta anterior empezara con un vocativo", () => {
    const { intencion } = resolverConHistorial("¿y en R1?", [{ rol: "usuario", texto: "che, ¿puedo poner un kiosco en R2a?" }]);
    expect(intencion).toMatchObject({ tipo: "uso_en_distrito", distrito: "R1" });
  });

  it("las respuestas de charla no llevan datos", () => {
    for (const texto of Object.values(RESPUESTAS_CHARLA)) expect(texto).not.toMatch(/\d|@|https?:|www\./);
  });

  it("responde la charla sin derivar ni citar fuentes", async () => {
    const r = await preguntar("que onda pibe como estas?");
    expect(r).toMatchObject({ modo: "conversacional", derivar: false, fuentes: [], aviso: AVISO_ORIENTATIVO });
    expect(r.respuesta).not.toMatch(/No encontré/);
  });

  it("responde la consulta que viene después de un saludo", async () => {
    const r = await preguntar("hola che, ¿qué es el basamento?");
    expect(r.modo).toBe("extractivo");
    expect(r.fuentes.length).toBeGreaterThan(0);
    expect(r.respuesta.toLowerCase()).toContain("basamento");
  });

  it("valida la interpretación del modelo", () => {
    expect(validarInterpretacion('```json\n{"tipo":"consulta","consulta":"¿Está permitido un kiosco en R2a?"}\n```')).toEqual({ tipo: "consulta", consulta: "¿Está permitido un kiosco en R2a?" });
    expect(validarInterpretacion('{"tipo":"ajeno"}')).toEqual({ tipo: "ajeno" });
    expect(validarInterpretacion('{"tipo":"charla","respuesta":"¡Todo bien! ¿En qué te ayudo?"}')).toEqual({ tipo: "charla", respuesta: "¡Todo bien! ¿En qué te ayudo?" });
    // Una charla con datos (número, enlace) no se usa: queda la plantilla.
    expect(validarInterpretacion('{"tipo":"charla","respuesta":"Atendemos de 8 a 13 en www.ejemplo.gob.ar"}')).toEqual({ tipo: "charla" });
    expect(validarInterpretacion('{"tipo":"consulta","consulta":""}')).toBeNull();
    expect(validarInterpretacion("no es JSON")).toBeNull();
  });
});

describe("Migue — consultas amplias de un proyecto de obra", () => {
  it("reconoce el proyecto y lo que se quiere construir", () => {
    expect(clasificarIntencion("tengo un terrenito y quiero hacer unos departamentos, que tengo que mirar?")).toMatchObject({ tipo: "proyecto_obra", obra: "departamentos" });
    expect(clasificarIntencion("¿Puedo construir una casa en R2a?")).toMatchObject({ tipo: "proyecto_obra", obra: "casa", distrito: "R2a" });
    expect(clasificarIntencion("compré un lote, ¿por dónde empiezo?")).toMatchObject({ tipo: "proyecto_obra" });
    // Las consultas puntuales siguen yendo a su lugar.
    expect(clasificarIntencion("¿Cuántos pisos puedo construir en R2a?").tipo).toBe("edificacion_distrito");
    expect(clasificarIntencion("¿Qué es una vivienda colectiva?").tipo).toBe("definicion");
    expect(clasificarIntencion("¿Puedo poner un kiosco en R2a?").tipo).toBe("uso_en_distrito");
  });

  it("sin distrito, arma la guía de cuatro pasos con fuentes y deriva", async () => {
    const r = await preguntar("tengo un terrenito y quiero hacer unos departamentos, que tengo que mirar?");
    expect(r.modo).toBe("extractivo");
    expect(r.derivar).toBe(true);
    const titulos = r.fuentes.map((f) => f.titulo).join(" | ");
    for (const t of ["Artículo 19.º", "Vivienda colectiva", "Artículo 36.º", "Artículo 35.º"]) expect(titulos).toContain(t);
    expect(r.respuesta).toMatch(/^Para un proyecto así/);
    expect(r.respuesta).toMatch(/Certificado de Uso Conforme/);
    // No elige un distrito ni transcribe indicadores sueltos.
    expect(r.respuesta).not.toMatch(/en el distrito [A-Z]{1,2}\d/);
  });

  it("con distrito, trae la celda de la planilla y la planilla de edificación de ese distrito", async () => {
    const r = await preguntar("quiero construir departamentos en un terreno en R2a, qué tengo que tener en cuenta?");
    const titulos = r.fuentes.map((f) => f.titulo).join(" | ");
    expect(titulos).toContain("Distrito R2a");
    expect(titulos).toContain("Vivienda colectiva en el distrito R2a");
    expect(r.fuentes.some((f) => f.url.startsWith("/edificacion/"))).toBe(true);
    expect(titulos).toContain("Artículo 35.º");
  });

  it("completa el proyecto con el distrito que la persona dice después", () => {
    const { intencion } = resolverConHistorial("está en R2a", [{ rol: "usuario", texto: "tengo un terreno y quiero hacer departamentos" }]);
    expect(intencion).toMatchObject({ tipo: "proyecto_obra", obra: "departamentos", distrito: "R2a" });
  });
});

describe("Migue — salvaguardas", () => {
  it("descarta una respuesta generada sin la marca de derivación", () => {
    expect(validarGenerada("Según la planilla figura con asterisco [1].", 3)).toBeNull();
  });

  it("descarta una afirmación que no cita ningún fragmento", () => {
    expect(validarGenerada("DERIVAR: no\nEl uso está permitido sin más trámite.", 3)).toBeNull();
  });

  it("descarta citas a fragmentos que no existen", () => {
    expect(validarGenerada("DERIVAR: no\nSegún la planilla, figura con asterisco [7].", 3)).toBeNull();
  });

  it("acepta una respuesta con citas válidas y devuelve cuáles usó", () => {
    const v = validarGenerada("DERIVAR: no\nSegún la hoja 6 figura con «*» [1]. La leyenda lo explica [2].", 3);
    expect(v).toMatchObject({ derivar: false, citas: [1, 2] });
    expect(v!.respuesta.startsWith("Según")).toBe(true);
    expect(validarGenerada("DERIVAR: sí\nNo tengo información suficiente.", 3)).toMatchObject({ derivar: true, citas: [] });
    // Puntuación pegada a la marca: no tiene que aparecer al principio de la respuesta.
    expect(validarGenerada("DERIVAR: no.\n\nSegún la hoja figura con «*» [1].", 3)!.respuesta).toBe("Según la hoja figura con «*» [1].");
    // "DERIVAR: nobody" no es una marca válida.
    expect(validarGenerada("DERIVAR: nobody [1]", 3)).toBeNull();
  });

  it("limita las consultas por origen dentro de la ventana", () => {
    const consumir = crearLimitador(2, 60_000);
    expect(consumir("a").permitido).toBe(true);
    expect(consumir("a").permitido).toBe(true);
    const tercero = consumir("a");
    expect(tercero.permitido).toBe(false);
    expect(tercero.reintentarEn).toBeGreaterThan(0);
    expect(consumir("b").permitido).toBe(true);
  });
});
