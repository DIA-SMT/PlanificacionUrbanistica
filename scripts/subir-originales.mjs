#!/usr/bin/env node
// Sube los documentos originales (docs/originales) al bucket privado "documentos-originales" y completa en
// la tabla documents la ruta, el tamaño y el SHA-256 de cada uno. Correr después del seed.
//
//   node scripts/subir-originales.mjs
//
// · Es idempotente: si el archivo ya está en el bucket con el mismo tamaño, no lo vuelve a subir.
// · No cambia el estado ni la vigencia de ningún documento: sólo los datos del archivo.
// · Usa la service role (sólo en el servidor). Lee NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY de .env.local.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { SOURCES, ROOT } from "./lib/sources.mjs";

for (const archivo of [".env.local", ".env"]) {
  const ruta = path.join(ROOT, archivo);
  if (existsSync(ruta) && typeof process.loadEnvFile === "function") process.loadEnvFile(ruta);
}
const env = (k) => (process.env[k] ?? "").trim();
const faltantes = ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"].filter((k) => !env(k));
if (faltantes.length) {
  console.error(`[originales] Faltan variables de entorno: ${faltantes.join(", ")}.`);
  process.exit(1);
}

const { createClient } = await import("@supabase/supabase-js");
const db = createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false, autoRefreshToken: false } });
const BUCKET = "documentos-originales";
const MIME = {
  pdf: "application/pdf",
  ppsx: "application/vnd.openxmlformats-officedocument.presentationml.slideshow",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
const mb = (b) => `${(b / 1024 / 1024).toFixed(1)} MB`;

let errores = 0;
for (const fuente of Object.values(SOURCES)) {
  const extension = path.extname(fuente.file).slice(1).toLowerCase();
  const ruta = `originales/${fuente.id}.${extension}`;
  const contenido = readFileSync(fuente.path);
  const sha256 = createHash("sha256").update(contenido).digest("hex");

  const { data: listado, error: errorListado } = await db.storage.from(BUCKET).list("originales", { search: `${fuente.id}.${extension}` });
  if (errorListado) {
    console.error(`[originales] ${fuente.file}: no pude leer el bucket (${errorListado.message}).`);
    errores++;
    continue;
  }
  const previo = listado?.find((o) => o.name === `${fuente.id}.${extension}`);
  if (previo?.metadata?.size === contenido.length) {
    console.log(`[originales] ${fuente.file}: ya estaba en el bucket (${mb(contenido.length)}).`);
  } else {
    const { error } = await db.storage.from(BUCKET).upload(ruta, contenido, { contentType: MIME[extension], upsert: true });
    if (error) {
      const limite = /maximum allowed size|too large|413/i.test(`${error.message} ${error.statusCode ?? ""}`);
      console.error(
        `[originales] ${fuente.file} (${mb(contenido.length)}): no se pudo subir — ${error.message}.` +
          (limite ? " El proyecto de Supabase limita el tamaño por archivo (en el plan gratuito, 50 MB): subí el límite en Storage → Settings o pasá a un plan pago." : ""),
      );
      errores++;
      continue;
    }
    console.log(`[originales] ${fuente.file}: subido (${mb(contenido.length)}).`);
  }

  const { data, error } = await db.from("documents").update({ archivo: fuente.file, ruta_storage: ruta, bytes: contenido.length, sha256 }).eq("clave", fuente.id).select("id");
  if (error || data?.length !== 1) {
    console.error(`[originales] ${fuente.file}: subido, pero no pude actualizar documents (${error?.message ?? `${data?.length ?? 0} filas`}).`);
    errores++;
  }
}

if (!errores) {
  await db.rpc("registrar_auditoria", { p_accion: "carga_de_originales", p_tabla: "documents", p_registro_id: null, p_detalle: { script: "scripts/subir-originales.mjs", bucket: BUCKET, archivos: Object.values(SOURCES).map((s) => s.file) } });
}
console.log(errores ? `[originales] Terminó con ${errores} problema(s).` : "[originales] Listo: los tres originales están en el bucket privado y enlazados en documents.");
process.exitCode = errores ? 1 : 0;
