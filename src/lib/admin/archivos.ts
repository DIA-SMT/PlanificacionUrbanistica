// Validación de archivos de la importación documental. Módulo PURO (se prueba en tests/admin-archivos.test.ts).
// Se valida tres veces: en el navegador (comodidad), en el servidor antes de autorizar la carga
// (extensión + MIME + tamaño declarados) y en el servidor después de la carga (tamaño y firma reales).
// Además, el bucket limita tamaño y tipos MIME por su cuenta.

export const BUCKET_ORIGINALES = "documentos-originales";

/** 100 MB: igual al file_size_limit del bucket (supabase/migrations/20261202120400_storage.sql). */
export const TAMANO_MAXIMO_BYTES = 100 * 1024 * 1024;

export type ExtensionPermitida = "pdf" | "ppsx" | "pptx" | "docx" | "csv" | "xlsx";

interface TipoArchivo {
  etiqueta: string;
  /** MIME canónico, el que se guarda y se envía al bucket. */
  mime: string;
  /** Otros MIME que los navegadores informan para esa extensión. */
  alternativos: string[];
  firma: "pdf" | "zip" | "texto";
}

export const TIPOS_ARCHIVO: Record<ExtensionPermitida, TipoArchivo> = {
  pdf: { etiqueta: "PDF", mime: "application/pdf", alternativos: [], firma: "pdf" },
  ppsx: { etiqueta: "PowerPoint (presentación con diapositivas)", mime: "application/vnd.openxmlformats-officedocument.presentationml.slideshow", alternativos: [], firma: "zip" },
  pptx: { etiqueta: "PowerPoint", mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", alternativos: [], firma: "zip" },
  docx: { etiqueta: "Word", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", alternativos: [], firma: "zip" },
  xlsx: { etiqueta: "Excel", mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", alternativos: [], firma: "zip" },
  // Windows suele informar los CSV como planilla de Excel o como texto plano.
  csv: { etiqueta: "CSV", mime: "text/csv", alternativos: ["application/csv", "text/plain", "application/vnd.ms-excel"], firma: "texto" },
};

export const EXTENSIONES_PERMITIDAS = Object.keys(TIPOS_ARCHIVO) as ExtensionPermitida[];

/** Valor para el atributo accept del <input type="file">. */
export const ACEPTA = EXTENSIONES_PERMITIDAS.map((e) => `.${e}`).join(",");

export function extensionDe(nombre: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(nombre.trim());
  return m ? m[1].toLowerCase() : "";
}

export type ResultadoArchivo = { ok: true; extension: ExtensionPermitida; mime: string } | { ok: false; error: string };

/** Valida nombre, tipo MIME y tamaño DECLARADOS. Devuelve el MIME canónico a usar en la carga. */
export function validarArchivoDeclarado(archivo: { nombre: string; tipo: string; bytes: number }): ResultadoArchivo {
  const nombre = archivo.nombre.trim();
  if (!nombre || nombre.length > 180) return { ok: false, error: "El nombre del archivo está vacío o es demasiado largo (máximo 180 caracteres)." };
  if (/[\\/\u0000-\u001f]/.test(nombre)) return { ok: false, error: "El nombre del archivo tiene caracteres no permitidos." };
  const ext = extensionDe(nombre);
  if (!(EXTENSIONES_PERMITIDAS as string[]).includes(ext)) {
    return { ok: false, error: `Tipo de archivo no permitido. Se aceptan: ${EXTENSIONES_PERMITIDAS.map((e) => e.toUpperCase()).join(", ")}.` };
  }
  const tipo = TIPOS_ARCHIVO[ext as ExtensionPermitida];
  const declarado = archivo.tipo.trim().toLowerCase();
  // Algunos navegadores no informan el tipo (queda vacío): en ese caso manda la extensión
  // y la firma real se verifica después de la carga.
  if (declarado && declarado !== tipo.mime && !tipo.alternativos.includes(declarado)) {
    return { ok: false, error: `El contenido declarado (${declarado}) no coincide con la extensión .${ext}.` };
  }
  if (!Number.isSafeInteger(archivo.bytes) || archivo.bytes <= 0) return { ok: false, error: "El archivo está vacío." };
  if (archivo.bytes > TAMANO_MAXIMO_BYTES) return { ok: false, error: `El archivo supera el máximo de ${formatearBytes(TAMANO_MAXIMO_BYTES)}.` };
  return { ok: true, extension: ext as ExtensionPermitida, mime: tipo.mime };
}

/** Verifica los primeros bytes REALES del archivo contra lo que promete la extensión. */
export function firmaCoincide(extension: ExtensionPermitida, inicio: Uint8Array): boolean {
  const firma = TIPOS_ARCHIVO[extension].firma;
  if (firma === "pdf") return inicio.length >= 5 && inicio[0] === 0x25 && inicio[1] === 0x50 && inicio[2] === 0x44 && inicio[3] === 0x46 && inicio[4] === 0x2d; // %PDF-
  if (firma === "zip") return inicio.length >= 4 && inicio[0] === 0x50 && inicio[1] === 0x4b && inicio[2] === 0x03 && inicio[3] === 0x04; // PK\x03\x04 (OOXML)
  // CSV: texto. No debe tener bytes nulos ni empezar como un binario conocido.
  if (inicio.length === 0) return false;
  if (inicio[0] === 0x25 && inicio[1] === 0x50 && inicio[2] === 0x44 && inicio[3] === 0x46) return false;
  if (inicio[0] === 0x50 && inicio[1] === 0x4b) return false;
  return !inicio.includes(0);
}

/** Nombre seguro para la ruta dentro del bucket (sin tildes, espacios ni separadores). */
export function nombreSeguro(nombre: string): string {
  const ext = extensionDe(nombre);
  const base = nombre
    .trim()
    .replace(/\.[a-z0-9]+$/i, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .toLowerCase();
  return `${base || "documento"}.${ext}`;
}

/** Ruta del original dentro del bucket. La carpeta "importaciones" es la única habilitada por la política de Storage. */
export const rutaDeImportacion = (importacionId: string, nombre: string) => `importaciones/${importacionId}/${nombreSeguro(nombre)}`;

export function formatearBytes(bytes: number | null | undefined): string {
  if (bytes == null || !Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString("es-AR", { maximumFractionDigits: 1 })} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("es-AR", { maximumFractionDigits: 1 })} MB`;
}

// ---------------------------------------------------------------------------
// Flujo de una importación: Carga → Extracción → Revisión → Validación técnica → Publicación
// ---------------------------------------------------------------------------

export const ETAPAS_IMPORTACION = ["Carga", "Extracción", "Revisión", "Validación técnica", "Publicación"] as const;

export interface ImportacionFlujo {
  estado: "borrador" | "pendiente_revision" | "validado" | "publicado" | "archivado";
  carga_confirmada_el: string | null;
  extraccion_registrada_el: string | null;
}

export type SituacionEtapa = "hecha" | "actual" | "pendiente";

/**
 * Situación de cada una de las cinco etapas, deducida de datos reales de la importación.
 * Ninguna etapa figura como hecha si no hay un registro que lo respalde.
 */
export function etapasDeImportacion(i: ImportacionFlujo): SituacionEtapa[] {
  const cargada = Boolean(i.carga_confirmada_el);
  const extraida = cargada && Boolean(i.extraccion_registrada_el);
  const enviada = extraida && ["pendiente_revision", "validado", "publicado"].includes(i.estado);
  const validada = extraida && ["validado", "publicado"].includes(i.estado);
  const publicada = extraida && i.estado === "publicado";
  const hechas = [cargada, extraida, enviada, validada, publicada];
  const actual = hechas.indexOf(false);
  return hechas.map((h, idx) => (h ? "hecha" : idx === actual && i.estado !== "archivado" ? "actual" : "pendiente"));
}
