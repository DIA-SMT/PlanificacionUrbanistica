"use server";

// Importación documental: Carga → Extracción → Revisión → Validación técnica → Publicación.
//
// Carga en tres pasos, porque los originales pesan decenas de MB y no deben pasar por una
// Server Action (límite de 1 MB por defecto):
//   1. prepararCarga   valida lo declarado (extensión + MIME + tamaño), crea la fila en
//                      document_imports (estado borrador) y devuelve una URL firmada de carga.
//   2. el navegador sube el archivo directo al bucket privado con esa URL de un solo uso.
//   3. confirmarCarga  vuelve a validar contra el archivo REAL (tamaño, tipo y firma de los
//                      primeros bytes). Si no coincide, borra el archivo y descarta la importación.
//
// La extracción NO se ejecuta acá: la hace el importador del proyecto (npm run datos).
// El panel sólo deja constancia de que se corrió. Nada se publica sin revisión.
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { BUCKET_ORIGINALES, TIPOS_ARCHIVO, firmaCoincide, rutaDeImportacion, validarArchivoDeclarado, type ExtensionPermitida } from "@/lib/admin/archivos";
import type { EstadoAccion } from "@/lib/admin/tipos";
import { autorizar, errorDeBase, errorDeValidacion, registrarAuditoria, texto, type Autorizacion } from "@/lib/auth/servidor";

type Autorizado = Extract<Autorizacion, { ok: true }>;

const esquemaPreparar = z.object({
  titulo: z.string().trim().min(3, "Poné un título que identifique el documento.").max(200),
  notas: z.string().trim().max(1000, "Máximo 1000 caracteres.").optional(),
  nombre: z.string().min(1).max(180),
  tipo: z.string().max(150),
  bytes: z.number().int().positive(),
});

export type ResultadoPreparar = { ok: true; importacionId: string; ruta: string; token: string; mime: string } | { ok: false; mensaje: string; errores?: Record<string, string[]> };

export async function prepararCarga(entrada: { titulo: string; notas?: string; nombre: string; tipo: string; bytes: number }): Promise<ResultadoPreparar> {
  const auth = await autorizar("documentos.importar");
  if (!auth.ok) return { ok: false, mensaje: auth.estado.mensaje };

  const r = esquemaPreparar.safeParse(entrada);
  if (!r.success) {
    const e = errorDeValidacion(r.error);
    return { ok: false, mensaje: e.mensaje, errores: e.errores };
  }
  const archivo = validarArchivoDeclarado({ nombre: r.data.nombre, tipo: r.data.tipo, bytes: r.data.bytes });
  if (!archivo.ok) return { ok: false, mensaje: archivo.error };

  const importacionId = randomUUID();
  const ruta = rutaDeImportacion(importacionId, r.data.nombre);

  const { error } = await auth.db.from("document_imports").insert({
    id: importacionId,
    titulo: r.data.titulo,
    notas: r.data.notas || null,
    nombre_archivo: r.data.nombre.trim(),
    extension: archivo.extension,
    tipo_mime: archivo.mime,
    bytes: r.data.bytes,
    ruta_storage: ruta,
  });
  if (error) return { ok: false, mensaje: errorDeBase(error, "No se pudo iniciar la importación.").mensaje };

  const { data: firmada, error: errorFirma } = await auth.db.storage.from(BUCKET_ORIGINALES).createSignedUploadUrl(ruta);
  if (errorFirma || !firmada?.token) {
    await auth.db.from("document_imports").delete().eq("id", importacionId);
    return { ok: false, mensaje: "No se pudo preparar la carga en el almacenamiento. Verificá que exista el bucket “documentos-originales” y que tengas permiso para importar." };
  }

  revalidatePath("/admin/importacion");
  return { ok: true, importacionId, ruta, token: firmada.token, mime: archivo.mime };
}

/** Borra el archivo y deja la importación descartada (archivada) con el motivo. */
async function rechazar(auth: Autorizado, id: string, ruta: string, motivo: string): Promise<EstadoAccion> {
  await auth.db.storage.from(BUCKET_ORIGINALES).remove([ruta]);
  await auth.db.from("document_imports").update({ estado: "archivado", rechazo_motivo: motivo }).eq("id", id).eq("estado", "borrador");
  await registrarAuditoria(auth.db, "carga_rechazada", "document_imports", id, { motivo });
  revalidatePath("/admin/importacion");
  return { ok: false, mensaje: `Carga rechazada: ${motivo} El archivo fue eliminado.` };
}

export async function confirmarCarga(importacionId: string): Promise<EstadoAccion> {
  const auth = await autorizar("documentos.importar");
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(importacionId);
  if (!id.success) return { ok: false, mensaje: "Importación inválida." };

  // Todo se lee de la base: del navegador sólo se acepta el identificador.
  const { data: imp, error } = await auth.db
    .from("document_imports")
    .select("id, ruta_storage, extension, tipo_mime, bytes, estado, carga_confirmada_el, creado_por")
    .eq("id", id.data)
    .maybeSingle();
  if (error) return errorDeBase(error);
  if (!imp) return { ok: false, mensaje: "La importación no existe." };
  if (imp.creado_por !== auth.sesion.usuario.id) return { ok: false, mensaje: "Sólo quien inició la importación puede confirmar la carga." };
  if (imp.carga_confirmada_el) return { ok: true, mensaje: "La carga ya estaba confirmada." };
  if (imp.estado !== "borrador") return { ok: false, mensaje: "La importación ya no está en borrador." };

  const ruta = imp.ruta_storage as string;
  const extension = imp.extension as ExtensionPermitida;
  const corte = ruta.lastIndexOf("/");
  const almacen = auth.db.storage.from(BUCKET_ORIGINALES);

  const { data: listado, error: errorListado } = await almacen.list(ruta.slice(0, corte), { search: ruta.slice(corte + 1), limit: 10 });
  const objeto = listado?.find((o) => o.name === ruta.slice(corte + 1));
  if (errorListado || !objeto) return { ok: false, mensaje: "El archivo todavía no llegó al almacenamiento. Si la carga se interrumpió, descartá esta importación y empezá de nuevo." };

  const meta = (objeto.metadata ?? {}) as { size?: number; mimetype?: string };
  if (typeof meta.size !== "number" || meta.size !== Number(imp.bytes)) {
    return rechazar(auth, id.data, ruta, "el tamaño del archivo recibido no coincide con el declarado.");
  }
  const tipo = TIPOS_ARCHIVO[extension];
  if (meta.mimetype && meta.mimetype !== tipo.mime && !tipo.alternativos.includes(meta.mimetype)) {
    return rechazar(auth, id.data, ruta, "el tipo del archivo recibido no coincide con su extensión.");
  }

  // Firma real: se leen sólo los primeros bytes mediante una URL firmada de corta duración.
  const { data: enlace, error: errorEnlace } = await almacen.createSignedUrl(ruta, 60);
  if (errorEnlace || !enlace?.signedUrl) return { ok: false, mensaje: "No se pudo verificar el archivo. Probá confirmar la carga de nuevo." };
  let inicio: Uint8Array;
  try {
    const respuesta = await fetch(enlace.signedUrl, { headers: { Range: "bytes=0-1023" }, cache: "no-store" });
    if (!respuesta.ok || !respuesta.body) throw new Error("sin cuerpo");
    // Por si el servidor ignora el Range: se lee sólo el primer bloque y se corta.
    const lector = respuesta.body.getReader();
    const { value } = await lector.read();
    await lector.cancel();
    inicio = (value ?? new Uint8Array()).slice(0, 1024);
  } catch {
    return { ok: false, mensaje: "No se pudo verificar el archivo. Probá confirmar la carga de nuevo." };
  }
  if (!firmaCoincide(extension, inicio)) {
    return rechazar(auth, id.data, ruta, `el contenido no corresponde a un archivo ${extension.toUpperCase()} válido.`);
  }

  const { data: actualizado, error: errorConfirmar } = await auth.db
    .from("document_imports")
    .update({ carga_confirmada_el: new Date().toISOString() })
    .eq("id", id.data)
    .eq("estado", "borrador")
    .select("id");
  if (errorConfirmar || !actualizado?.length) return errorDeBase(errorConfirmar, "No se pudo confirmar la carga.");

  await registrarAuditoria(auth.db, "carga_de_documento", "document_imports", id.data, { ruta, bytes: meta.size, extension });
  revalidatePath("/admin/importacion");
  revalidatePath("/admin");
  return { ok: true, mensaje: "Archivo cargado y verificado. El paso siguiente es la extracción con el importador (npm run datos)." };
}

const esquemaExtraccion = z.object({
  id: z.uuid("Importación inválida."),
  notas: z.string().min(10, "Describí brevemente qué se extrajo y con qué resultado (mínimo 10 caracteres).").max(2000, "Máximo 2000 caracteres."),
});

/**
 * Deja constancia de que la extracción se ejecutó con el importador del proyecto.
 * No ejecuta ni simula ninguna extracción: sólo registra quién lo informó, cuándo y qué resultado tuvo.
 */
export async function registrarExtraccion(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar("documentos.importar");
  if (!auth.ok) return auth.estado;
  const r = esquemaExtraccion.safeParse({ id: texto(datos, "id"), notas: texto(datos, "notas") });
  if (!r.success) return errorDeValidacion(r.error);
  if (datos.get("confirmo") !== "on") return { ok: false, mensaje: "Marcá la casilla para confirmar que la extracción se ejecutó con el importador." };

  const { data: imp, error: errorImp } = await auth.db.from("document_imports").select("estado, carga_confirmada_el").eq("id", r.data.id).maybeSingle();
  if (errorImp) return errorDeBase(errorImp);
  if (!imp) return { ok: false, mensaje: "La importación no existe." };
  if (!imp.carga_confirmada_el) return { ok: false, mensaje: "Primero tiene que estar confirmada la carga del archivo." };
  if (imp.estado !== "borrador") return { ok: false, mensaje: "La extracción sólo se registra mientras la importación está en borrador." };

  const { data, error } = await auth.db
    .from("document_imports")
    .update({ extraccion_registrada_el: new Date().toISOString(), extraccion_registrada_por: auth.sesion.usuario.id, extraccion_notas: r.data.notas })
    .eq("id", r.data.id)
    .eq("estado", "borrador")
    .select("id");
  if (error) return errorDeBase(error);
  if (!data?.length) return { ok: false, mensaje: "No se pudo registrar la extracción." };

  revalidatePath("/admin/importacion");
  return { ok: true, mensaje: "Extracción registrada. Revisá el resultado y enviá la importación a revisión." };
}

/** Descarta una importación en borrador: borra el archivo del bucket y la deja archivada. */
export async function descartarImportacion(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar("documentos.importar");
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(texto(datos, "id"));
  if (!id.success) return { ok: false, mensaje: "Importación inválida." };

  const { data: imp, error } = await auth.db.from("document_imports").select("ruta_storage, estado").eq("id", id.data).maybeSingle();
  if (error) return errorDeBase(error);
  if (!imp) return { ok: false, mensaje: "La importación no existe." };
  if (imp.estado !== "borrador") return { ok: false, mensaje: "Sólo se descartan importaciones en borrador. Las demás se archivan desde el flujo de revisión." };

  const { data, error: errorEstado } = await auth.db
    .from("document_imports")
    .update({ estado: "archivado", rechazo_motivo: "Descartada desde el panel." })
    .eq("id", id.data)
    .eq("estado", "borrador")
    .select("id");
  if (errorEstado) return errorDeBase(errorEstado, "No se pudo descartar.");
  if (!data?.length) return { ok: false, mensaje: "No se pudo descartar." };

  // El archivo se borra después de archivar: si el borrado falla, queda registrado en la auditoría.
  const { error: errorArchivo } = await auth.db.storage.from(BUCKET_ORIGINALES).remove([imp.ruta_storage as string]);
  await registrarAuditoria(auth.db, "importacion_descartada", "document_imports", id.data, { archivo_eliminado: !errorArchivo });
  revalidatePath("/admin/importacion");
  return { ok: true, mensaje: errorArchivo ? "Importación descartada. El archivo no se pudo borrar del almacenamiento: avisale a un administrador." : "Importación descartada y archivo eliminado." };
}
