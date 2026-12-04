// Construcción de los fragmentos indexables de Migue. Es JavaScript puro (sin imports) a propósito:
// lo usan tanto la aplicación (src/lib/migue/chunks.ts, con los datos de @/lib/data) como
// scripts/indexar-chunks.mjs (que lee data/extracted/*.json directamente). Una sola lógica, dos entradas.

/**
 * Metadatos de los documentos fuente para cuando no se puede importar src/lib/data/fuentes.ts
 * (script de indexación). tests/migue-recuperacion.test.ts verifica que coincidan con DOCUMENTOS.
 * @type {import('./tipos').FuentesBase}
 */
export const FUENTES_BASE = {
  codigo: {
    titulo: "Código de Planeamiento Urbano — Ordenanza N.º 2648/98",
    version: "Texto ordenado a mayo de 2014 · presentación identificada como 2017",
  },
  circular: {
    titulo: "Circular N.º 01 — Documentación para solicitar factibilidad de uso permitido",
    version: "Sin fecha en el documento",
  },
};

/** Distritos que el Código excluye de las planillas de usos (se rigen por Art. 15–18 y 36–38). */
export const NOTA_SIN_COLUMNA =
  "no figura en las Planillas de Reglamentaciones Particulares sobre Usos del Suelo; se rige por lo dispuesto en los Capítulos III (artículos 15 a 18) y VI (artículos 36 a 38) y requiere evaluación de la Dirección";

/** Frase obligatoria para las celdas en blanco: se cita la leyenda, no se afirma una prohibición propia. */
export const FRASE_CELDA_VACIA =
  "la planilla no consigna símbolo para ese distrito; según la leyenda de la hoja, la celda en blanco corresponde a «no permitido»; confirmalo con la Dirección";

const limpiar = (/** @type {string} */ s) => String(s ?? "").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();

/**
 * Parte una lista de párrafos en bloques de ~max caracteres. Cada bloque nuevo repite el último
 * párrafo del anterior (si es corto) para no cortar una idea por la mitad.
 * @param {string[]} parrafos
 * @param {number} [max]
 * @param {number} [solape]
 * @returns {string[]}
 */
export function partirEnBloques(parrafos, max = 1200, solape = 300) {
  /** @type {string[]} */
  const unidades = [];
  for (const p of parrafos.map(limpiar).filter(Boolean)) {
    if (p.length <= max) {
      unidades.push(p);
      continue;
    }
    // Párrafo muy largo: se corta por oraciones.
    let actual = "";
    for (const oracion of p.split(/(?<=[.;:])\s+/)) {
      if (actual && actual.length + oracion.length + 1 > max) {
        unidades.push(actual);
        actual = "";
      }
      actual = actual ? `${actual} ${oracion}` : oracion;
      while (actual.length > max) {
        unidades.push(actual.slice(0, max));
        actual = actual.slice(max);
      }
    }
    if (actual) unidades.push(actual);
  }
  /** @type {string[]} */
  const bloques = [];
  /** @type {string[]} */
  let actual = [];
  let largo = 0;
  for (const u of unidades) {
    if (actual.length && largo + u.length + 1 > max) {
      bloques.push(actual.join("\n"));
      const ultimo = actual[actual.length - 1];
      actual = ultimo.length <= solape ? [ultimo] : [];
      largo = actual.reduce((s, x) => s + x.length + 1, 0);
    }
    actual.push(u);
    largo += u.length + 1;
  }
  if (actual.length) bloques.push(actual.join("\n"));
  return bloques;
}

/**
 * Entradas de la leyenda de una hoja que explican el valor original de una celda.
 * No interpreta nada: sólo empareja símbolos con el texto de la leyenda.
 * @param {string} valor
 * @param {{simbolo: string|null, texto: string}[]} leyenda
 * @returns {{simbolo: string, texto: string}[]}
 */
export function entradasLeyenda(valor, leyenda) {
  const v = String(valor ?? "").trim();
  const norm = (/** @type {string|null} */ s) => String(s ?? "").replace(/\s+/g, "").toLowerCase();
  /** @type {{simbolo: string, texto: string}[]} */
  const out = [];
  const agregar = (/** @type {(e: {simbolo: string|null, texto: string}) => boolean} */ pred) => {
    const e = leyenda.find(pred);
    if (e && !out.some((x) => x.simbolo === (e.simbolo ?? ""))) out.push({ simbolo: e.simbolo ?? "", texto: e.texto });
  };
  if (v === "") {
    agregar((e) => (e.simbolo ?? "") === "");
    return out;
  }
  // Coincidencia exacta primero (p. ej. "(1)", "N.O.", "#", "*").
  agregar((e) => norm(e.simbolo) === norm(v) && norm(e.simbolo) !== "");
  if (out.length) return out;
  // Valores compuestos como "*(1)": cada parte por separado.
  const partes = v.match(/\([^)]*\)|\*|#/g) ?? [];
  for (const parte of partes) agregar((e) => norm(e.simbolo) === norm(parte));
  // Módulos de estacionamiento "1" a "7" → entrada "1 a 7".
  if (/^[1-7]$/.test(v)) agregar((e) => /^1[aá]7$/.test(norm(e.simbolo)));
  return out;
}

/**
 * Describe el valor de una celda de la planilla de usos siguiendo la regla de interpretación del portal.
 * @param {string} valor valor original ("" si la celda está en blanco)
 * @param {{simbolo: string|null, texto: string}[]} leyenda leyenda de la hoja
 * @returns {{clase: 'permitido'|'condicionado'|'sin_simbolo', texto: string}}
 */
export function describirCelda(valor, leyenda) {
  const v = String(valor ?? "").trim();
  const entradas = entradasLeyenda(v, leyenda);
  const citas = entradas.map((e) => `«${e.simbolo}»: "${limpiar(e.texto)}"`).join("; ");
  if (v === "") return { clase: "sin_simbolo", texto: FRASE_CELDA_VACIA };
  if (v === "*") {
    return { clase: "permitido", texto: `figura con el símbolo «*»; según la leyenda de la hoja, ${citas || '«*»: "permitido sin restricciones."'}` };
  }
  return {
    clase: "condicionado",
    texto: citas
      ? `figura con el valor original «${v}» (uso condicionado); según la leyenda de la hoja, ${citas}`
      : `figura con el valor original «${v}» (uso condicionado); la leyenda de la hoja no trae una entrada específica para ese valor: confirmá su alcance con la Dirección`,
  };
}

/** @param {{t: string}[][]} grid */
export function aplanarGrilla(grid) {
  return (grid ?? [])
    .map((fila) => fila.map((c) => limpiar(c.t)).filter(Boolean).join(" | "))
    .filter(Boolean);
}

/**
 * Arma todos los fragmentos indexables a partir de los datos digitalizados.
 * @param {{
 *   usos: import('../data/types').DatosUsos,
 *   codigo: import('../data/types').DatosCodigo,
 *   hojasEdificacion: import('../data/types').HojaEdificacion[],
 *   distritos: import('../data/types').Distrito[],
 *   circular: import('../data/types').Circular,
 *   autoridadNota?: string | null,
 * }} datos
 * @param {import('./tipos').FuentesBase} [fuentes]
 * @returns {import('./tipos').Chunk[]}
 */
export function construirChunks(datos, fuentes = FUENTES_BASE) {
  const { usos, codigo, hojasEdificacion, distritos, circular } = datos;
  /** @type {import('./tipos').Chunk[]} */
  const chunks = [];
  const fCodigo = (/** @type {string} */ ubicacion) => ({ documento: fuentes.codigo.titulo, version: fuentes.codigo.version, ubicacion });

  // 1. Artículos del Código (los largos se parten por párrafos).
  for (const a of codigo.articulos) {
    const textos = a.parrafos.map((p) => p.text);
    for (const t of a.tablas ?? []) textos.push(aplanarGrilla(t.grid).join("\n"));
    const bloques = partirEnBloques(textos);
    const titulo = `Artículo ${a.numero}.º — ${limpiar(a.titulo)}`;
    const cap = a.capitulo ? `, Capítulo ${a.capitulo}` : "";
    bloques.forEach((contenido, i) => {
      chunks.push({
        ref: bloques.length > 1 ? `art-${a.numero}-p${i + 1}` : `art-${a.numero}`,
        titulo: bloques.length > 1 ? `${titulo} (parte ${i + 1} de ${bloques.length})` : titulo,
        contenido,
        tipo: "articulo",
        url: `/normativa/codigo/articulo-${a.numero}`,
        fuente: fCodigo(`Art. ${a.numero}.º${cap} · diapositiva ${a.slideInicio}`),
      });
    });
  }

  // 2. Ordenanzas anexas.
  for (const o of codigo.anexos) {
    const bloques = partirEnBloques(o.parrafos.map((p) => p.text));
    const titulo = `Ordenanza N.º ${o.numero} (anexo del Código)`;
    bloques.forEach((contenido, i) => {
      chunks.push({
        ref: bloques.length > 1 ? `${o.id}-p${i + 1}` : o.id,
        titulo: bloques.length > 1 ? `${titulo} (parte ${i + 1} de ${bloques.length})` : titulo,
        contenido,
        tipo: "ordenanza",
        url: `/normativa/ordenanzas/${o.id}`,
        fuente: fCodigo(`Anexo de ordenanzas, Ordenanza N.º ${o.numero} · diapositiva ${o.slideInicio}`),
      });
    });
  }

  // 3. Usos del suelo: introducción, hojas (leyenda y notas) y una ficha por actividad.
  const hojaPorNumero = new Map(usos.hojas.map((h) => [h.hoja, h]));
  chunks.push({
    ref: "usos-intro",
    titulo: "Planillas de usos del suelo según distritos — cómo se leen",
    contenido: limpiar(
      `${usos.introduccion}\nColumnas de las planillas: ${usos.columnas.map((c) => c.etiqueta).join(", ")}.\n` +
        `Simbología general: «*» = "permitido sin restricciones."; celda en blanco = "no permitido." según la leyenda de cada hoja. ` +
        `Los valores como 300m2, (1) o compl. indican un uso condicionado: vale el valor original y la leyenda de la hoja correspondiente.`,
    ),
    tipo: "usos_general",
    url: "/normativa/codigo/articulo-20",
    fuente: fCodigo("Planillas de usos del suelo, introducción"),
  });
  for (const h of usos.hojas) {
    const leyenda = h.leyenda.map((e) => `${e.simbolo ? `«${e.simbolo}»` : "(celda en blanco)"}: ${limpiar(e.texto)}`);
    const llamadas = Object.entries(h.llamadasColumna ?? {}).map(([col, ll]) => `columna ${col}: ${ll.join(" ")}`);
    chunks.push({
      ref: `usos-hoja-${h.hoja}`,
      titulo: `Planilla de usos del suelo, hoja ${h.hoja} de ${usos.totalHojas}${h.categoria ? ` — ${limpiar(h.categoria)}` : ""}`,
      contenido: limpiar(
        [`Leyenda de la hoja ${h.hoja}:`, ...leyenda, llamadas.length ? `Llamadas en columnas: ${llamadas.join("; ")}.` : "", ...h.notas].filter(Boolean).join("\n"),
      ),
      tipo: "hoja_usos",
      url: `/uso-del-suelo/hoja/${h.hoja}`,
      fuente: fCodigo(`Planilla de usos, hoja ${h.hoja} · diapositiva ${h.slide}`),
    });
  }
  for (const a of usos.actividades) {
    const hoja = hojaPorNumero.get(a.hoja);
    const leyenda = hoja?.leyenda ?? usos.simbologia;
    const conValor = usos.columnas.filter((c) => (a.celdas[c.clave] ?? "") !== "");
    const sinValor = usos.columnas.filter((c) => (a.celdas[c.clave] ?? "") === "");
    const lineas = [
      `Actividad: ${limpiar(a.nombre)}.`,
      a.categoria ? `Categoría: ${limpiar(a.categoria)}${a.rubro ? ` · rubro ${limpiar(a.rubro)}` : ""}.` : "",
      conValor.length ? `Valores por distrito (valor original de la planilla): ${conValor.map((c) => `${c.etiqueta}: ${a.celdas[c.clave]}`).join("; ")}.` : "",
      sinValor.length ? `Sin símbolo en la planilla (la leyenda de la hoja asigna "no permitido" a la celda en blanco): ${sinValor.map((c) => c.etiqueta).join(", ")}.` : "",
      `Distritos que no figuran en estas planillas (LE, GE, PU, CC): requieren evaluación de la Dirección.`,
      `Estacionamiento: ${a.estacionamiento || "sin dato en la planilla"}${a.estacionamiento ? citasLeyenda(a.estacionamiento, leyenda) : ""}.`,
      `Carga y descarga: ${a.carga || "sin dato en la planilla"}${a.carga ? citasLeyenda(a.carga, leyenda) : ""}.`,
      a.observaciones ? `Observaciones: ${a.observaciones}${citasLeyenda(a.observaciones, leyenda)}.` : "",
    ];
    chunks.push({
      ref: `uso-${a.id}`,
      titulo: `Uso del suelo — ${limpiar(a.nombre)}`,
      contenido: limpiar(lineas.filter(Boolean).join("\n")),
      tipo: "actividad",
      url: `/uso-del-suelo?actividad=${a.id}`,
      fuente: fCodigo(`Planilla de usos, hoja ${a.hoja} · diapositiva ${a.slide}`),
    });
  }

  // 4. Planillas de edificación (texto aplanado de la grilla + notas).
  /** @type {string[]} */
  const indice = [];
  for (const h of hojasEdificacion) {
    const nombre = h.tipo === "perfil" ? `Perfil edilicio ${h.perfiles.join(", ") || h.id}` : `Planilla de edificación ${h.planillas.join(", ") || h.id}`;
    const titulo = `${nombre} — distrito${h.distritos.length > 1 ? "s" : ""} ${h.distritos.join(", ")}`;
    indice.push(`${nombre}: distritos ${h.distritos.join(", ")}.`);
    const lineas = [...aplanarGrilla(h.grid), ...(h.textosSueltos ?? []), ...(h.notas ?? [])];
    const bloques = partirEnBloques(lineas, 1500, 0);
    bloques.forEach((contenido, i) => {
      chunks.push({
        ref: bloques.length > 1 ? `edif-${h.id}-p${i + 1}` : `edif-${h.id}`,
        titulo: bloques.length > 1 ? `${titulo} (parte ${i + 1} de ${bloques.length})` : titulo,
        contenido: `${titulo}.\n${contenido}`,
        tipo: "planilla",
        url: `/edificacion/${h.id}`,
        fuente: fCodigo(`${nombre}${h.hoja ? `, hoja ${h.hoja}` : ""} · diapositiva ${h.slide}`),
      });
    });
  }
  chunks.push({
    ref: "edif-indice",
    titulo: "Planillas de edificación — dónde consultarlas",
    contenido: limpiar(
      `Las planillas de disposiciones particulares relativas a la edificación para cada distrito (Art. 36.º) están digitalizadas en el portal: ` +
        `cada ficha de distrito enlaza su planilla y sus perfiles edilicios.\n${indice.join("\n")}`,
    ),
    tipo: "planillas_indice",
    url: "/normativa/codigo/articulo-36",
    fuente: fCodigo("Art. 36.º y planillas de edificación"),
  });

  // 5. Distritos.
  for (const d of distritos) {
    const col = d.columnaUsos ? usos.columnas.find((c) => c.clave === d.columnaUsos) : null;
    chunks.push({
      ref: `distrito-${d.codigo}`,
      titulo: `Distrito ${d.codigo} — ${limpiar(d.nombre)}`,
      contenido: limpiar(
        [
          `Distrito ${d.codigo}: ${d.nombre}.`,
          d.grupo ? `Grupo: ${d.grupo}.` : "",
          d.articulo ? `Lo define el Artículo ${d.articulo}.º del Código.` : "",
          col ? `En las planillas de usos del suelo le corresponde la columna «${col.etiqueta}».` : `El distrito ${d.codigo} ${NOTA_SIN_COLUMNA}.`,
          d.notaUsos ?? "",
          d.hojasEdificacion.length ? `Planillas y perfiles de edificación: ${d.hojasEdificacion.join(", ")}.` : "No tiene planilla de edificación digitalizada.",
        ]
          .filter(Boolean)
          .join("\n"),
      ),
      tipo: "distrito",
      url: `/distritos/${d.codigo}`,
      fuente: fCodigo(d.articulo ? `Art. ${d.articulo}.º y planillas del distrito ${d.codigo}` : `Planillas del distrito ${d.codigo}`),
    });
  }

  // 6. Circular N.º 01.
  chunks.push({
    ref: "circular-01",
    titulo: "Circular N.º 01 — Documentación para solicitar factibilidad de uso permitido (habilitación de actividad comercial)",
    contenido: textoCircular(circular, datos.autoridadNota ?? null),
    tipo: "circular",
    url: "/tramites/factibilidad-comercial",
    fuente: { documento: fuentes.circular.titulo, version: fuentes.circular.version, ubicacion: "Circular N.º 01, texto completo" },
  });

  return chunks;
}

/** @param {string} valor @param {{simbolo: string|null, texto: string}[]} leyenda */
function citasLeyenda(valor, leyenda) {
  const e = entradasLeyenda(valor, leyenda);
  return e.length ? ` (leyenda de la hoja: ${e.map((x) => `«${x.simbolo}» "${limpiar(x.texto)}"`).join("; ")})` : "";
}

/**
 * Requisitos de la circular con la destinataria de la nota tomada de la configuración institucional:
 * el nombre propio que figura en el documento original cambia con cada gestión y no se repite.
 * @param {import('../data/types').Circular} circular
 * @param {string | null} autoridadNota
 * @returns {{generales: string[], condicionales: string[]}}
 */
export function requisitosCircular(circular, autoridadNota) {
  const original = circular.autoridadDestinataria ?? "";
  // Sin el nombre propio: se corta en la primera coma seguida de un título profesional.
  const sinNombre = original.replace(/,\s*(Arq|Ing|Dr|Dra|Lic|Sr|Sra)\.?\s.*$/i, "");
  const destinataria = autoridadNota || sinNombre;
  const reemplazar = (/** @type {string} */ r) => (original && destinataria && r.includes(original) ? r.replace(original, destinataria) : r);
  return { generales: circular.requisitosGenerales.map(reemplazar), condicionales: circular.requisitosCondicionales.map(reemplazar) };
}

/** @param {import('../data/types').Circular} circular @param {string | null} autoridadNota */
export function textoCircular(circular, autoridadNota) {
  const { generales, condicionales } = requisitosCircular(circular, autoridadNota);
  return limpiar(
    [
      `Circular N.º ${circular.numero ?? "01"}: ${circular.titulo ?? "documentación a presentar para solicitar factibilidad de uso permitido"}.`,
      "Requisitos generales (documentación a presentar para abrir o habilitar un comercio o actividad comercial):",
      ...generales.map((r, i) => `${i + 1}. ${r}`),
      "Requisitos según el caso:",
      ...condicionales.map((r) => `- ${r}`),
      // El contacto de la circular (teléfono y correo) quedó desactualizado: el vigente sale de los datos
      // institucionales (fragmento "Atención presencial y contacto"), así Migue no repite el viejo.
    ]
      .filter(Boolean)
      .join("\n"),
  );
}
