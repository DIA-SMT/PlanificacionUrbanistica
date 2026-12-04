#!/usr/bin/env node
// Carga inicial de los datos digitalizados (data/extracted/*.json) en Supabase.
//
//   node scripts/seed-supabase.mjs             carga o actualiza todo
//   node scripts/seed-supabase.mjs --simular   arma las filas y muestra el resumen (no necesita credenciales ni toca la base)
//
// Reglas:
//   · Todo registro NUEVO entra en estado "pendiente_revision": el seed nunca valida ni publica.
//   · Es idempotente: cada registro se identifica por su clave natural (clave, código, número de hoja…)
//     y, si ya existe, se actualiza en lugar de duplicarse.
//   · Nunca cambia el estado de un registro que ya existe, y NO toca los que ya están validados,
//     publicados o archivados: lo que la Dirección revisó no lo pisa una nueva corrida.
//   · No inventa datos: sólo copia lo que está en los JSON. Los conjuntos que no tienen tabla en el
//     esquema se informan al final en vez de forzarlos en una tabla que no corresponde.
//
// Usa la service role (saltea RLS; los triggers la reconocen como servicio): no usar esa clave en el navegador.
// Variables de entorno: NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. Se leen también de .env.local si existe.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
for (const archivo of [".env.local", ".env"]) {
  const ruta = path.join(raiz, archivo);
  if (existsSync(ruta) && typeof process.loadEnvFile === "function") process.loadEnvFile(ruta);
}

const SIMULAR = process.argv.slice(2).includes("--simular");
const ESTADO_INICIAL = "pendiente_revision";
/** Estados en los que el seed puede refrescar el contenido de un registro existente. */
const ESTADOS_EDITABLES = new Set(["borrador", "pendiente_revision"]);
/** Tablas con flujo de publicación (columna estado). Ver supabase/migrations/20261202120100_esquema.sql. */
const CON_FLUJO = new Set([
  "documents", "regulations", "regulation_versions", "regulation_articles", "districts", "quadrants", "streets", "map_layers",
  "activity_categories", "activities", "land_use_columns", "land_use_sheets", "land_use_rules", "building_rules", "procedures",
]);

const env = (k) => (process.env[k] ?? "").trim();

function terminar(mensaje) {
  console.error(`\n[seed] ${mensaje}\n`);
  process.exit(1);
}

function leer(nombre) {
  const ruta = path.join(raiz, "data", "extracted", nombre);
  if (!existsSync(ruta)) terminar(`No existe data/extracted/${nombre}. Generá los datos con "npm run datos" antes de correr el seed.`);
  try {
    return JSON.parse(readFileSync(ruta, "utf8"));
  } catch (e) {
    terminar(`data/extracted/${nombre} no es un JSON válido: ${e instanceof Error ? e.message : e}`);
  }
}

// ---------------------------------------------------------------------------
// 1. Credenciales
// ---------------------------------------------------------------------------
let db = null;
if (!SIMULAR) {
  const faltantes = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter((k) => !env(k));
  if (faltantes.length) {
    terminar(
      `Faltan variables de entorno: ${faltantes.join(", ")}.\n` +
        "  Definilas en .env.local (podés copiar .env.example) o en el entorno y volvé a correr el script.\n" +
        "  SUPABASE_SERVICE_ROLE_KEY es la clave de servicio del proyecto: sólo se usa en el servidor.\n" +
        "  Para revisar qué se cargaría sin tocar ninguna base, usá --simular.",
    );
  }
  const { createClient } = await import("@supabase/supabase-js");
  db = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
}

// ---------------------------------------------------------------------------
// 2. Datos de origen
// ---------------------------------------------------------------------------
const inventario = leer("inventario.json");
const codigo = leer("codigo.json");
const circular = leer("circular.json");
const distritos = leer("distritos.json");
const usos = leer("usos.json");
const edificacion = leer("edificacion.json");
const nomenclador = leer("nomenclador.json");
const planos = leer("planos.json");
const medios = leer("medios.json");
const inconsistencias = leer("inconsistencias.json");
const paginas = leer("paginas.json");

// ---------------------------------------------------------------------------
// 3. Sincronización genérica
// ---------------------------------------------------------------------------
/** @type {{ tabla: string, origen: string, nuevos: number, actualizados: number, protegidos: number, sinCambios: number }[]} */
const resumen = [];
let simulados = 0;

const claveDe = (fila, conflicto) => conflicto.map((c) => String(fila[c])).join("|");

function explicar(tabla, error) {
  const codigoError = error?.code ?? "";
  const mensaje = error?.message ?? String(error);
  if (codigoError === "42P01" || codigoError === "PGRST205" || /does not exist|schema cache/i.test(mensaje)) {
    return `La tabla "${tabla}" no existe o no coincide con el esquema esperado (${mensaje}). Aplicá las migraciones de supabase/migrations antes de correr el seed.`;
  }
  if (codigoError === "PGRST204" || codigoError === "42703") return `La tabla "${tabla}" no tiene una columna que el seed necesita (${mensaje}). Verificá que las migraciones estén al día.`;
  if (/fetch failed|ENOTFOUND|ECONNREFUSED/i.test(mensaje)) return `No pude conectar con Supabase (${mensaje}). Revisá NEXT_PUBLIC_SUPABASE_URL y la conexión.`;
  if (/JWT|api key|401|403/i.test(mensaje)) return `Supabase rechazó la clave (${mensaje}). Revisá SUPABASE_SERVICE_ROLE_KEY.`;
  return `Error en la tabla "${tabla}": ${mensaje}`;
}

/** Lee todas las filas existentes de la tabla (id + clave natural + estado), de a 1000. */
async function existentes(tabla, conflicto) {
  const columnas = ["id", ...conflicto, ...(CON_FLUJO.has(tabla) ? ["estado"] : [])].join(", ");
  const mapa = new Map();
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await db.from(tabla).select(columnas).order("id").range(desde, desde + 999);
    if (error) terminar(explicar(tabla, error));
    for (const f of data ?? []) mapa.set(claveDe(f, conflicto), { id: f.id, estado: f.estado ?? null });
    if (!data || data.length < 1000) break;
  }
  return mapa;
}

/**
 * Inserta las filas nuevas y actualiza las existentes que todavía no fueron validadas.
 * Devuelve Map(clave natural → id) con TODAS las filas (nuevas y existentes), para resolver claves foráneas.
 * @param {string} tabla
 * @param {string} origen       de qué JSON sale (para el resumen)
 * @param {Record<string, unknown>[]} filas
 * @param {string[]} conflicto  columnas de la restricción unique que identifica cada fila
 * @param {{ lote?: number, soloNuevos?: boolean }} [opciones]
 */
async function sincronizar(tabla, origen, filas, conflicto, opciones = {}) {
  const lote = opciones.lote ?? 500;
  const conFlujo = CON_FLUJO.has(tabla);
  const ids = new Map();

  const repetidas = filas.length - new Set(filas.map((f) => claveDe(f, conflicto))).size;
  if (repetidas > 0) terminar(`Los datos de origen para "${tabla}" tienen ${repetidas} filas con la misma clave (${conflicto.join(", ")}). Revisá ${origen}.`);

  if (SIMULAR) {
    for (const f of filas) ids.set(claveDe(f, conflicto), `simulado-${++simulados}`);
    resumen.push({ tabla, origen, nuevos: filas.length, actualizados: 0, protegidos: 0, sinCambios: 0 });
    return ids;
  }

  const previas = await existentes(tabla, conflicto);
  const nuevas = [];
  const aActualizar = [];
  let protegidos = 0;
  let sinCambios = 0;
  for (const f of filas) {
    const previa = previas.get(claveDe(f, conflicto));
    if (!previa) nuevas.push(conFlujo ? { ...f, estado: ESTADO_INICIAL } : f);
    else {
      ids.set(claveDe(f, conflicto), previa.id);
      if (opciones.soloNuevos) sinCambios++;
      else if (conFlujo && !ESTADOS_EDITABLES.has(previa.estado)) protegidos++;
      else aActualizar.push(f); // sin la columna estado: el estado de un registro existente no se toca
    }
  }

  const seleccion = ["id", ...conflicto].join(", ");
  const subir = async (grupo, etiqueta) => {
    for (let i = 0; i < grupo.length; i += lote) {
      const { data, error } = await db.from(tabla).upsert(grupo.slice(i, i + lote), { onConflict: conflicto.join(",") }).select(seleccion);
      if (error) terminar(explicar(tabla, error));
      for (const f of data ?? []) ids.set(claveDe(f, conflicto), f.id);
      process.stdout.write(`\r[seed] ${tabla}: ${etiqueta} ${Math.min(i + lote, grupo.length)}/${grupo.length}   `);
    }
  };
  await subir(nuevas, "nuevos");
  await subir(aActualizar, "actualizados");
  if (nuevas.length + aActualizar.length > 0) process.stdout.write("\n");

  resumen.push({ tabla, origen, nuevos: nuevas.length, actualizados: aActualizar.length, protegidos, sinCambios });
  return ids;
}

const idDe = (mapa, clave, que) => {
  const id = mapa.get(String(clave));
  if (!id) terminar(`No encontré ${que} "${clave}" al resolver una referencia. Los JSON de data/extracted no son consistentes entre sí.`);
  return id;
};
const vacioANulo = (v) => (typeof v === "string" && v.trim() === "" ? null : (v ?? null));

// ---------------------------------------------------------------------------
// 4. Carga, en orden de dependencias
// ---------------------------------------------------------------------------
console.log(`[seed] ${SIMULAR ? "Simulación: no se conecta a ninguna base." : `Destino: ${env("NEXT_PUBLIC_SUPABASE_URL")}`}`);

// 4.1 Documentos originales (inventario.json). La vigencia queda en "sin_confirmar" (valor por defecto de la tabla).
const tipoDocumento = (clave) => (/^codigo/.test(clave) ? "codigo" : /^plano/.test(clave) ? "plano" : /^circular/.test(clave) ? "circular" : "otro");
const idDocumentos = await sincronizar(
  "documents",
  "inventario.json",
  inventario.documentos.map((d) => ({ clave: d.id, titulo: d.titulo, tipo: tipoDocumento(d.id), archivo: d.archivo ?? null, version: d.version ?? null, bytes: d.bytes ?? null })),
  ["clave"],
);
const docCodigo = idDe(idDocumentos, codigo.fuente, "el documento");
const docCircular = idDe(idDocumentos, circular.fuente, "el documento");

// 4.1 bis Páginas de cada documento: texto literal por diapositiva (PPSX) o página (circular, plano base).
// No tienen estado propio: heredan la visibilidad del documento.
await sincronizar(
  "document_pages",
  "paginas.json",
  paginas.map((p) => ({
    document_id: idDe(idDocumentos, p.documento, "el documento"), numero: p.numero, tipo: p.tipo, seccion: p.seccion ?? null,
    titulo: p.titulo ?? null, texto: p.texto ?? null, imagen: p.imagen ?? null,
  })),
  ["document_id", "numero"],
  { lote: 50 },
);

// 4.2 Normas: el Código, las ordenanzas anexas y la circular.
const numeroCodigo = /(\d+\/\d+)/.exec(codigo.norma ?? "")?.[1] ?? null;
const claveCodigo = numeroCodigo ? `cpu-${numeroCodigo.replace("/", "-")}` : "cpu";
const claveCircular = `circular-${circular.numero}`;
const idNormas = await sincronizar(
  "regulations",
  "codigo.json, circular.json",
  [
    {
      clave: claveCodigo, tipo: "codigo", numero: numeroCodigo, titulo: codigo.titulo, norma: codigo.norma ?? null,
      contenido: codigo.introduccion ?? [], capitulos: codigo.capitulos ?? [], document_id: docCodigo, diapositiva: codigo.diapositivas?.[0] ?? null,
    },
    ...codigo.anexos.map((a) => ({
      clave: a.id, tipo: "ordenanza_anexa", numero: a.numero ?? null, titulo: a.titulo, norma: null,
      contenido: a.parrafos ?? [], capitulos: [], document_id: docCodigo, diapositiva: a.slideInicio ?? null,
    })),
    {
      clave: claveCircular, tipo: "circular", numero: circular.numero ?? null, titulo: circular.titulo, norma: null,
      contenido: (circular.encabezado ?? []).map((text) => ({ text })), capitulos: [], document_id: docCircular, diapositiva: null,
    },
  ],
  ["clave"],
  { lote: 5 },
);
const idCodigo = idDe(idNormas, claveCodigo, "la norma");

// 4.3 Versión del texto del Código. "es_vigente" queda en null: la vigencia no se presume.
const idVersiones = codigo.version
  ? await sincronizar("regulation_versions", "codigo.json", [{ regulation_id: idCodigo, etiqueta: codigo.version, document_id: docCodigo }], ["regulation_id", "etiqueta"])
  : new Map();
const idVersion = codigo.version ? idDe(idVersiones, `${idCodigo}|${codigo.version}`, "la versión") : null;

// 4.4 Artículos del Código.
await sincronizar(
  "regulation_articles",
  "codigo.json",
  codigo.articulos.map((a) => ({
    regulation_id: idCodigo,
    numero: a.numero,
    titulo: a.titulo ?? null,
    capitulo: a.capitulo ?? null,
    texto: (a.parrafos ?? []).map((p) => p.text).join("\n"),
    parrafos: a.parrafos ?? [],
    tablas: a.tablas ?? [],
    graficos_pendientes: a.graficosPendientes ?? [],
    diapositivas: a.slides ?? [],
    revisar: a.revisar ?? [],
    document_id: docCodigo,
    version_id: idVersion,
    diapositiva: a.slideInicio ?? null,
    articulo: a.numero,
  })),
  ["regulation_id", "numero"],
  { lote: 10 },
);

// 4.5 Distritos.
const docDistritos = idDe(idDocumentos, distritos.fuente, "el documento");
await sincronizar(
  "districts",
  "distritos.json",
  distritos.distritos.map((d) => ({
    codigo: d.codigo, nombre: d.nombre, grupo: d.grupo ?? null, columna_usos: d.columnaUsos ?? null, hojas_edificacion: d.hojasEdificacion ?? [],
    nota_usos: d.notaUsos ?? null, revisar: d.revisar ?? [], document_id: docDistritos, diapositiva: d.slideIndice ?? null, articulo: d.articulo ?? null,
  })),
  ["codigo"],
);

// 4.6 Planos por cuadrante.
const docPlanos = idDe(idDocumentos, planos.fuente, "el documento");
await sincronizar(
  "quadrants",
  "planos.json",
  planos.cuadrantes.map((c) => ({ codigo: c.id, nombre: c.nombre, imagen: c.media ?? null, sectores: c.sectores ?? [], document_id: docPlanos, diapositiva: c.slide ?? null })),
  ["codigo"],
);

// 4.7 Nomenclador de calles. Código y cuadrante se guardan tal como figuran.
const docNomenclador = idDe(idDocumentos, nomenclador.fuente, "el documento");
await sincronizar(
  "streets",
  "nomenclador.json",
  nomenclador.calles.map((c) => ({
    orden: c.id, nombre: c.nombre, codigo: vacioANulo(c.codigo), cuadrante: vacioANulo(c.cuadrante), tramo: vacioANulo(c.tramo), tipo: vacioANulo(c.tipo),
    revisar: c.revisar ?? [], document_id: docNomenclador, diapositiva: c.slide ?? null,
  })),
  ["orden"],
);

// 4.8 Capas del plano base (lista de capas del PDF original, sin geometría).
const capas = [];
for (const [clave, medio] of Object.entries(medios)) {
  if (!Array.isArray(medio?.capasPdf) || !idDocumentos.has(clave)) continue;
  const archivo = inventario.documentos.find((d) => d.id === clave)?.archivo ?? null;
  medio.capasPdf.forEach((nombre, i) =>
    capas.push({ clave: `${clave}-capa-${String(i + 1).padStart(2, "0")}`, nombre, tipo: "pdf", origen: archivo, orden: i + 1, document_id: idDocumentos.get(clave) }),
  );
}
if (capas.length) await sincronizar("map_layers", "medios.json (capasPdf)", capas, ["clave"]);

// 4.9 Usos del suelo: categorías, columnas, hojas, actividades y celdas.
const docUsos = idDe(idDocumentos, usos.fuente, "el documento");
const idCategorias = await sincronizar(
  "activity_categories",
  "usos.json",
  usos.categorias.map((c) => ({ clave: c.id, nombre: c.nombre, hoja_inicio: c.hojaInicio ?? null, observaciones: vacioANulo(c.observaciones), rubros: c.rubros ?? [], document_id: docUsos })),
  ["clave"],
);
await sincronizar(
  "land_use_columns",
  "usos.json",
  usos.columnas.map((c) => ({ clave: c.clave, col: c.col, etiqueta: c.etiqueta, distritos: c.distritos ?? [], grupo: c.grupo ?? null, document_id: docUsos })),
  ["clave"],
);
await sincronizar(
  "land_use_sheets",
  "usos.json",
  usos.hojas.map((h) => ({
    numero: h.hoja, categoria: h.categoria ?? null, leyenda: h.leyenda ?? [], notas: h.notas ?? [], llamadas_columna: h.llamadasColumna ?? {},
    ordenanzas_modificatorias: h.ordenanzasModificatorias ?? [], revisar: h.revisar ?? [], document_id: docUsos, hoja: h.hoja, diapositiva: h.slide ?? null,
  })),
  ["numero"],
  { lote: 50 },
);
const idActividades = await sincronizar(
  "activities",
  "usos.json",
  usos.actividades.map((a) => ({
    clave: a.id, nombre: a.nombre, category_id: a.categoriaId ? idDe(idCategorias, a.categoriaId, "la categoría de usos") : null, rubro: a.rubro ?? null, filas: a.filas ?? [],
    estacionamiento: vacioANulo(a.estacionamiento), carga: vacioANulo(a.carga), observaciones: vacioANulo(a.observaciones), revisar: a.revisar ?? [],
    document_id: docUsos, hoja: a.hoja ?? null, diapositiva: a.slide ?? null,
  })),
  ["clave"],
);

// Una fila por actividad × columna, INCLUIDAS las celdas vacías. La clasificación es la misma regla textual
// del extractor (scripts/lib/usos.mjs): vacía → sin_simbolo, "*" → permitido, cualquier otro valor → condicionado.
// Una celda vacía nunca se convierte en "prohibido". La nota al pie (nota_pie) no se deduce: queda en null.
const limpiar = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const clasificar = (v) => (v === "" ? "sin_simbolo" : v === "*" ? "permitido" : "condicionado");
const celdas = [];
for (const a of usos.actividades) {
  const activity_id = idDe(idActividades, a.id, "la actividad");
  for (const c of usos.columnas) {
    const valor = limpiar(a.celdas?.[c.clave]);
    const superficie = /^(\d+(?:[.,]\d+)?)\s*(m2)$/i.exec(valor);
    celdas.push({
      activity_id,
      columna: c.clave,
      distritos: c.distritos ?? [],
      valor_original: valor,
      clasificacion: clasificar(valor),
      superficie_maxima: superficie ? Number(superficie[1].replace(",", ".")) : null,
      unidad: superficie ? superficie[2].toLowerCase() : null,
      llamadas: valor.match(/\([^)]{1,5}\)/g) ?? [],
      fila: a.filas?.[0] ?? null,
      document_id: docUsos,
      hoja: a.hoja ?? null,
      diapositiva: a.slide ?? null,
    });
  }
}
await sincronizar("land_use_rules", "usos.json (celdas)", celdas, ["activity_id", "columna"]);

// 4.10 Planillas de edificación: grilla original celda por celda. Los indicadores tipados (FOS, FOT, alturas…)
// quedan en NULL: los completa la Dirección al validar, no se deducen de la grilla.
const docEdificacion = idDe(idDocumentos, edificacion.fuente, "el documento");
await sincronizar(
  "building_rules",
  "edificacion.json",
  edificacion.hojas.map((h) => ({
    clave: h.id, tipo: h.tipo, planillas: h.planillas ?? [], perfiles: h.perfiles ?? [], distritos: h.distritos ?? [], grupo: h.grupo ?? null, grilla: h.grid ?? [],
    textos_sueltos: h.textosSueltos ?? [], notas: h.notas ?? [], ordenanzas_modificatorias: h.ordenanzasModificatorias ?? [], revisar: h.revisar ?? [],
    document_id: docEdificacion, hoja: h.hoja ?? null, diapositiva: h.slide ?? null,
  })),
  ["clave"],
  { lote: 5 },
);

// 4.11 Trámite de la circular y sus requisitos (texto literal del documento).
const CLAVE_TRAMITE = "factibilidad-comercial"; // la misma ruta que usa el portal: /tramites/factibilidad-comercial
const idTramites = await sincronizar(
  "procedures",
  "circular.json",
  [{
    clave: CLAVE_TRAMITE, titulo: circular.titulo, regulation_id: idDe(idNormas, claveCircular, "la norma"), autoridad_destinataria: circular.autoridadDestinataria ?? null,
    contacto: circular.contacto ?? {}, document_id: docCircular,
  }],
  ["clave"],
);
const idTramite = idDe(idTramites, CLAVE_TRAMITE, "el trámite");
// Los requisitos no tienen estado propio (heredan el del trámite): sólo se agregan los que faltan, para no pisar
// correcciones hechas desde el panel. Las condiciones de los requisitos condicionales no se separan del texto:
// eso es una interpretación y se completa desde /admin/tramites.
await sincronizar(
  "procedure_requirements",
  "circular.json",
  [
    ...(circular.requisitosGenerales ?? []).map((texto, i) => ({ procedure_id: idTramite, tipo: "general", orden: i + 1, texto, texto_original: texto, document_id: docCircular })),
    ...(circular.requisitosCondicionales ?? []).map((texto, i) => ({ procedure_id: idTramite, tipo: "condicional", orden: i + 1, texto, texto_original: texto, document_id: docCircular })),
  ],
  ["procedure_id", "tipo", "orden"],
  { soloNuevos: true },
);

// ---------------------------------------------------------------------------
// 5. Resumen
// ---------------------------------------------------------------------------
const ancho = Math.max(...resumen.map((r) => r.tabla.length));
console.log(`\n[seed] ${SIMULAR ? "Filas que se cargarían" : "Resumen"} por tabla:`);
console.log(`  ${"tabla".padEnd(ancho)}  ${"nuevos".padStart(7)}  ${"actualiz.".padStart(9)}  ${"protegidos".padStart(10)}  ${"sin tocar".padStart(9)}  origen`);
for (const r of resumen) {
  console.log(`  ${r.tabla.padEnd(ancho)}  ${String(r.nuevos).padStart(7)}  ${String(r.actualizados).padStart(9)}  ${String(r.protegidos).padStart(10)}  ${String(r.sinCambios).padStart(9)}  ${r.origen}`);
}
const total = (k) => resumen.reduce((s, r) => s + r[k], 0);
console.log(`  ${"TOTAL".padEnd(ancho)}  ${String(total("nuevos")).padStart(7)}  ${String(total("actualizados")).padStart(9)}  ${String(total("protegidos")).padStart(10)}  ${String(total("sinCambios")).padStart(9)}`);
console.log("\n  nuevos      registros que no existían: entran en estado “pendiente_revision”.");
console.log("  actualiz.   ya existían en borrador o pendiente de revisión: se refrescó el contenido, sin cambiar su estado.");
console.log("  protegidos  ya validados, publicados o archivados: no se tocaron.");
console.log("  sin tocar   ya existían en tablas donde el seed sólo agrega lo que falta.");

console.log("\n[seed] Datos de data/extracted que NO se cargan y por qué:");
const noCargado = [
  [`inconsistencias.json (${inconsistencias.length} observaciones de la extracción)`, "no hay una tabla para ellas en el esquema. Las observaciones por registro sí viajan en la columna “revisar” de cada tabla."],
  ["inventario.json → secciones y totales", "no hay tabla (las secciones sí viajan en document_pages.seccion)."],
  ["medios.json → dimensiones de las imágenes", "no hay tabla (sólo la lista de capas del plano base va a map_layers)."],
  ["usos.json → simbología general, introducción e índice", "no hay tabla; la leyenda de cada hoja sí va en land_use_sheets.leyenda."],
  ["edificacion.json → índice · planos.json → plano general · codigo.json → índice del anexo", "no hay tabla para esos índices."],
  ["circular.json → teléfono y correo de contacto", "se guardan dentro del trámite (procedures.contacto). No se copian a office_information: se confirman a mano en /admin/institucional."],
  ["street_segments, district_geometries", "quedan vacías: los originales no traen tramos ni geometrías georreferenciadas."],
  ["document_chunks", "los carga otro script: node scripts/indexar-chunks.mjs (después de este)."],
  ["announcements, frequently_asked_questions, office_schedules", "quedan vacías: no hay datos de origen; se cargan desde el panel."],
];
for (const [que, porque] of noCargado) console.log(`  · ${que}: ${porque}`);

if (SIMULAR) {
  console.log("\n[seed] Simulación terminada: no se escribió nada.");
  process.exit(0);
}

// La corrida queda asentada en la auditoría (las cargas con la service role no generan una fila por registro).
const { error: errorAuditoria } = await db.rpc("registrar_auditoria", {
  p_accion: "carga_inicial",
  p_tabla: null,
  p_registro_id: null,
  p_detalle: { script: "scripts/seed-supabase.mjs", tablas: Object.fromEntries(resumen.map((r) => [r.tabla, { nuevos: r.nuevos, actualizados: r.actualizados, protegidos: r.protegidos }])) },
});
if (errorAuditoria) console.warn(`[seed] Aviso: la carga terminó bien, pero no se pudo asentar en la auditoría (${errorAuditoria.message}).`);

console.log("\n[seed] Listo. Todo lo nuevo quedó en “pendiente de revisión”: se valida y se publica desde /admin/revision.");
console.log("[seed] Paso siguiente opcional: node scripts/indexar-chunks.mjs (fragmentos para la búsqueda de Migue).");
