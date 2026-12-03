#!/usr/bin/env node
// Indexa los fragmentos de Migue en Supabase (tabla document_chunks) con sus embeddings.
//
//   node scripts/indexar-chunks.mjs                 genera embeddings y sube todo
//   node scripts/indexar-chunks.mjs --simular       sólo arma los fragmentos y muestra el resumen (no necesita credenciales)
//   node scripts/indexar-chunks.mjs --sin-embeddings sube título/contenido/metadata sin vector (búsqueda textual del RPC)
//   node scripts/indexar-chunks.mjs --podar         además borra los fragmentos que este script subió antes y ya no existen
//
// Es idempotente: cada fragmento se identifica por (documento, ref) y se actualiza si ya existe.
// Los fragmentos se construyen con la MISMA función que usa la aplicación (src/lib/migue/chunks-base.mjs),
// leyendo data/extracted/*.json. El único fragmento que no se indexa es el de datos institucionales:
// se arma en cada consulta con la configuración vigente (puede cambiar desde administración).
//
// Variables de entorno: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, OPENAI_API_KEY,
// MIGUE_EMBEDDINGS_MODEL y, opcional, OPENAI_BASE_URL. Se leen también de .env.local si existe.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { construirChunks, FUENTES_BASE } from "../src/lib/migue/chunks-base.mjs";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
for (const archivo of [".env.local", ".env"]) {
  const ruta = path.join(raiz, archivo);
  if (existsSync(ruta) && typeof process.loadEnvFile === "function") process.loadEnvFile(ruta);
}

const args = new Set(process.argv.slice(2));
const SIMULAR = args.has("--simular");
const SIN_EMBEDDINGS = args.has("--sin-embeddings");
const PODAR = args.has("--podar");
const DIMENSIONES = 1536;
const LOTE = 64;
// Marca en metadata de los fragmentos que escribe este script: la poda sólo toca los propios.
const ORIGEN = "migue-indexador";

const env = (k) => (process.env[k] ?? "").trim();
const leer = (nombre) => JSON.parse(readFileSync(path.join(raiz, "data", "extracted", nombre), "utf8"));

function terminar(mensaje) {
  console.error(`\n[indexar-chunks] ${mensaje}\n`);
  process.exit(1);
}

// 1. Fragmentos (misma lógica que la aplicación).
const chunks = construirChunks(
  {
    usos: leer("usos.json"),
    codigo: leer("codigo.json"),
    hojasEdificacion: leer("edificacion.json").hojas,
    distritos: leer("distritos.json").distritos,
    circular: leer("circular.json"),
    autoridadNota: null, // la destinataria de la nota queda sin nombre propio (cambia con cada gestión)
  },
  FUENTES_BASE,
);
const claveDocumento = (c) => (c.tipo === "circular" ? "circular-01" : "codigo-2017");
const porTipo = chunks.reduce((acc, c) => ({ ...acc, [c.tipo]: (acc[c.tipo] ?? 0) + 1 }), {});
console.log(`[indexar-chunks] ${chunks.length} fragmentos:`, porTipo);

if (SIMULAR) {
  const largo = chunks.reduce((s, c) => s + c.contenido.length, 0);
  console.log(`[indexar-chunks] Simulación: ${largo.toLocaleString("es-AR")} caracteres en total; no se llamó a ningún servicio.`);
  process.exit(0);
}

// 2. Credenciales.
const faltantes = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", ...(SIN_EMBEDDINGS ? [] : ["OPENAI_API_KEY", "MIGUE_EMBEDDINGS_MODEL"])].filter((k) => !env(k));
if (faltantes.length) {
  terminar(
    `Faltan variables de entorno: ${faltantes.join(", ")}.\n` +
      "  Definilas en .env.local o en el entorno y volvé a correr el script.\n" +
      "  Para revisar los fragmentos sin credenciales usá --simular; para subirlos sin vectores, --sin-embeddings.",
  );
}

// 3. Embeddings (API de OpenAI o compatible), por lotes.
async function embeber(textos) {
  const base = (env("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/+$/, "");
  const pedir = (conDimensiones) =>
    fetch(`${base}/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("OPENAI_API_KEY")}` },
      body: JSON.stringify({ model: env("MIGUE_EMBEDDINGS_MODEL"), input: textos, ...(conDimensiones ? { dimensions: DIMENSIONES } : {}) }),
    });
  let res = await pedir(true);
  if (res.status === 400) res = await pedir(false); // modelos que no aceptan `dimensions`
  if (!res.ok) terminar(`El servicio de embeddings respondió HTTP ${res.status}. Revisá OPENAI_API_KEY, OPENAI_BASE_URL y MIGUE_EMBEDDINGS_MODEL.`);
  const data = await res.json();
  const vectores = (data.data ?? []).sort((a, b) => a.index - b.index).map((d) => d.embedding);
  if (vectores.length !== textos.length || vectores.some((v) => v.length !== DIMENSIONES)) {
    terminar(`El modelo de embeddings no devolvió vectores de ${DIMENSIONES} dimensiones (la columna es vector(${DIMENSIONES})).`);
  }
  return vectores;
}

// 4. Subida a Supabase con la service role (saltea RLS: no usar esta clave en el navegador).
const { createClient } = await import("@supabase/supabase-js");
const db = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

const claves = [...new Set(chunks.map(claveDocumento))];
const { data: documentos, error: errorDocs } = await db.from("documents").select("id, clave").in("clave", claves);
if (errorDocs) terminar(`No pude leer la tabla documents: ${errorDocs.message}`);
const idDocumento = new Map((documentos ?? []).map((d) => [d.clave, d.id]));
const sinDocumento = claves.filter((c) => !idDocumento.has(c));
if (sinDocumento.length) terminar(`No existen en la tabla documents las claves: ${sinDocumento.join(", ")}. Cargá primero la semilla de documentos.`);

let subidos = 0;
for (let i = 0; i < chunks.length; i += LOTE) {
  const lote = chunks.slice(i, i + LOTE);
  const vectores = SIN_EMBEDDINGS ? null : await embeber(lote.map((c) => `${c.titulo}\n${c.contenido}`));
  const filas = lote.map((c, j) => ({
    document_id: idDocumento.get(claveDocumento(c)),
    ref: c.ref,
    titulo: c.titulo,
    contenido: c.contenido,
    metadata: { tipo: c.tipo, url: c.url, fuente: c.fuente, origen: ORIGEN },
    ...(vectores ? { embedding: vectores[j] } : {}),
  }));
  const { error } = await db.from("document_chunks").upsert(filas, { onConflict: "document_id,ref" });
  if (error) terminar(`Error al guardar el lote ${i / LOTE + 1}: ${error.message}`);
  subidos += filas.length;
  process.stdout.write(`\r[indexar-chunks] ${subidos}/${chunks.length} fragmentos guardados`);
}
process.stdout.write("\n");

// 5. Poda opcional de fragmentos que ya no existen.
if (PODAR) {
  const vigentes = new Set(chunks.map((c) => `${idDocumento.get(claveDocumento(c))}|${c.ref}`));
  const obsoletos = [];
  for (const id of idDocumento.values()) {
    for (let desde = 0; ; desde += 1000) {
      const { data, error } = await db.from("document_chunks").select("id, ref, metadata").eq("document_id", id).range(desde, desde + 999);
      if (error) terminar(`No pude listar los fragmentos existentes: ${error.message}`);
      for (const fila of data ?? []) if (fila.metadata?.origen === ORIGEN && !vigentes.has(`${id}|${fila.ref}`)) obsoletos.push(fila.id);
      if (!data || data.length < 1000) break;
    }
  }
  for (let i = 0; i < obsoletos.length; i += 200) {
    const { error } = await db.from("document_chunks").delete().in("id", obsoletos.slice(i, i + 200));
    if (error) terminar(`No pude borrar fragmentos obsoletos: ${error.message}`);
  }
  console.log(`[indexar-chunks] Poda: ${obsoletos.length} fragmentos obsoletos eliminados.`);
}

console.log(`[indexar-chunks] Listo. ${SIN_EMBEDDINGS ? "Sin embeddings (sólo búsqueda textual)." : `Embeddings: ${env("MIGUE_EMBEDDINGS_MODEL")}.`}`);
console.log("[indexar-chunks] Recordá: el RPC buscar_chunks_hibrido sólo devuelve fragmentos de documentos en estado publicado o validado.");
