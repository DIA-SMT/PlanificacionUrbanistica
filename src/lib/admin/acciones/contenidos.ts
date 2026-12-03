"use server";

// Novedades y avisos, preguntas frecuentes, trámites y requisitos.
// Todo contenido nuevo nace como borrador; la publicación pasa por el flujo de revisión
// (ver acciones/revision.ts). La base vuelve a controlar cada cambio con RLS y triggers.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { deCampoFechaHora } from "@/lib/admin/fechas";
import type { EstadoAccion } from "@/lib/admin/tipos";
import { autorizar, errorDeBase, errorDeValidacion, texto, type Autorizacion } from "@/lib/auth/servidor";
import { esEstado, puedeEditarEnEstado } from "@/lib/auth/permisos";

type Autorizado = Extract<Autorizacion, { ok: true }>;

const PERMISOS_EDICION = ["contenidos.editar", "contenidos.revisar", "contenidos.publicar"] as const;

/** Verifica que el rol pueda editar el registro en el estado en que está HOY (leído de la base, no del formulario). */
async function verificarEdicion(auth: Autorizado, tabla: string, id: string): Promise<EstadoAccion | null> {
  const { data, error } = await auth.db.from(tabla).select("estado").eq("id", id).maybeSingle();
  if (error) return errorDeBase(error);
  if (!data || !esEstado(data.estado)) return { ok: false, mensaje: "El registro ya no existe." };
  if (!puedeEditarEnEstado(auth.sesion.rol, "contenidos", data.estado)) {
    return { ok: false, mensaje: "En el estado actual, este contenido sólo puede modificarlo quien tiene permiso de publicación." };
  }
  return null;
}

function refrescar(...rutas: string[]) {
  for (const r of rutas) revalidatePath(r);
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------------------
// Novedades y avisos
// ---------------------------------------------------------------------------
const esquemaNovedad = z.object({
  id: z.uuid().optional(),
  titulo: z.string().min(3, "El título es obligatorio.").max(160, "Máximo 160 caracteres."),
  cuerpo: z.string().min(1, "Escribí el texto de la novedad.").max(5000, "Máximo 5000 caracteres."),
  tipo: z.enum(["novedad", "aviso_atencion", "feriado"], "Elegí un tipo."),
});

export async function guardarNovedad(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar([...PERMISOS_EDICION]);
  if (!auth.ok) return auth.estado;

  const r = esquemaNovedad.safeParse({ id: texto(datos, "id") || undefined, titulo: texto(datos, "titulo"), cuerpo: texto(datos, "cuerpo"), tipo: texto(datos, "tipo") });
  if (!r.success) return errorDeValidacion(r.error);

  const crudoFecha = texto(datos, "publicado_el");
  const crudoHasta = texto(datos, "vigente_hasta");
  const publicado_el = deCampoFechaHora(crudoFecha);
  const vigente_hasta = deCampoFechaHora(crudoHasta);
  if (crudoFecha && !publicado_el) return { ok: false, mensaje: "La fecha de la novedad no es válida.", errores: { publicado_el: ["Fecha inválida."] } };
  if (crudoHasta && !vigente_hasta) return { ok: false, mensaje: "La fecha de fin de vigencia no es válida.", errores: { vigente_hasta: ["Fecha inválida."] } };
  if (publicado_el && vigente_hasta && vigente_hasta <= publicado_el) return { ok: false, mensaje: "El fin de vigencia tiene que ser posterior a la fecha de la novedad.", errores: { vigente_hasta: ["Tiene que ser posterior."] } };

  const { id, ...campos } = r.data;
  const fila = { ...campos, publicado_el: publicado_el ?? new Date().toISOString(), vigente_hasta };

  if (id) {
    const bloqueo = await verificarEdicion(auth, "announcements", id);
    if (bloqueo) return bloqueo;
    const { data, error } = await auth.db.from("announcements").update(fila).eq("id", id).select("id");
    if (error) return errorDeBase(error);
    if (!data?.length) return { ok: false, mensaje: "No se pudo modificar: el registro no existe o no tenés permiso." };
  } else {
    if (!puedeEditarEnEstado(auth.sesion.rol, "contenidos", "borrador")) return { ok: false, mensaje: "No tenés permiso para crear novedades." };
    const { error } = await auth.db.from("announcements").insert(fila);
    if (error) return errorDeBase(error);
  }

  refrescar("/admin/novedades");
  return { ok: true, mensaje: id ? "Novedad actualizada." : "Novedad creada como borrador. Enviala a revisión cuando esté lista." };
}

// ---------------------------------------------------------------------------
// Preguntas frecuentes
// ---------------------------------------------------------------------------
const esquemaPregunta = z.object({
  id: z.uuid().optional(),
  pregunta: z.string().min(5, "Escribí la pregunta.").max(300, "Máximo 300 caracteres."),
  respuesta: z.string().min(1, "Escribí la respuesta.").max(5000, "Máximo 5000 caracteres."),
  categoria: z.string().max(80, "Máximo 80 caracteres.").optional(),
  orden: z.coerce.number("El orden tiene que ser un número.").int("El orden tiene que ser un número entero.").min(0).max(9999),
});

export async function guardarPregunta(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar([...PERMISOS_EDICION]);
  if (!auth.ok) return auth.estado;

  const r = esquemaPregunta.safeParse({
    id: texto(datos, "id") || undefined,
    pregunta: texto(datos, "pregunta"),
    respuesta: texto(datos, "respuesta"),
    categoria: texto(datos, "categoria") || undefined,
    orden: texto(datos, "orden") || "0",
  });
  if (!r.success) return errorDeValidacion(r.error);

  const { id, ...campos } = r.data;
  const fila = { ...campos, categoria: campos.categoria ?? null };

  if (id) {
    const bloqueo = await verificarEdicion(auth, "frequently_asked_questions", id);
    if (bloqueo) return bloqueo;
    const { data, error } = await auth.db.from("frequently_asked_questions").update(fila).eq("id", id).select("id");
    if (error) return errorDeBase(error);
    if (!data?.length) return { ok: false, mensaje: "No se pudo modificar: el registro no existe o no tenés permiso." };
  } else {
    if (!puedeEditarEnEstado(auth.sesion.rol, "contenidos", "borrador")) return { ok: false, mensaje: "No tenés permiso para crear preguntas frecuentes." };
    const { error } = await auth.db.from("frequently_asked_questions").insert(fila);
    if (error) return errorDeBase(error);
  }

  refrescar("/admin/preguntas");
  return { ok: true, mensaje: id ? "Pregunta actualizada." : "Pregunta creada como borrador. Enviala a revisión cuando esté lista." };
}

// ---------------------------------------------------------------------------
// Trámites
// ---------------------------------------------------------------------------
const esquemaTramite = z.object({
  id: z.uuid().optional(),
  clave: z
    .string()
    .min(3, "El identificador es obligatorio.")
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Usá sólo minúsculas, números y guiones (por ejemplo: factibilidad-comercial)."),
  titulo: z.string().min(3, "El título es obligatorio.").max(200),
  descripcion: z.string().max(3000, "Máximo 3000 caracteres.").optional(),
  autoridad_destinataria: z.string().max(300, "Máximo 300 caracteres.").optional(),
  orden: z.coerce.number("El orden tiene que ser un número.").int().min(0).max(9999),
});

export async function guardarTramite(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar([...PERMISOS_EDICION]);
  if (!auth.ok) return auth.estado;

  const r = esquemaTramite.safeParse({
    id: texto(datos, "id") || undefined,
    clave: texto(datos, "clave"),
    titulo: texto(datos, "titulo"),
    descripcion: texto(datos, "descripcion") || undefined,
    autoridad_destinataria: texto(datos, "autoridad_destinataria") || undefined,
    orden: texto(datos, "orden") || "0",
  });
  if (!r.success) return errorDeValidacion(r.error);

  const { id, ...campos } = r.data;
  const fila = { ...campos, descripcion: campos.descripcion ?? null, autoridad_destinataria: campos.autoridad_destinataria ?? null };

  if (id) {
    const bloqueo = await verificarEdicion(auth, "procedures", id);
    if (bloqueo) return bloqueo;
    const { data, error } = await auth.db.from("procedures").update(fila).eq("id", id).select("id");
    if (error) return error.code === "23505" ? { ok: false, mensaje: "Ya existe un trámite con ese identificador.", errores: { clave: ["Ya está en uso."] } } : errorDeBase(error);
    if (!data?.length) return { ok: false, mensaje: "No se pudo modificar: el trámite no existe o no tenés permiso." };
  } else {
    if (!puedeEditarEnEstado(auth.sesion.rol, "contenidos", "borrador")) return { ok: false, mensaje: "No tenés permiso para crear trámites." };
    const { error } = await auth.db.from("procedures").insert(fila);
    if (error) return error.code === "23505" ? { ok: false, mensaje: "Ya existe un trámite con ese identificador.", errores: { clave: ["Ya está en uso."] } } : errorDeBase(error);
  }

  refrescar("/admin/tramites");
  return { ok: true, mensaje: id ? "Trámite actualizado." : "Trámite creado como borrador. Ahora podés cargarle los requisitos." };
}

const esquemaRequisito = z.object({
  id: z.uuid().optional(),
  procedure_id: z.uuid("Trámite inválido."),
  tipo: z.enum(["general", "condicional"], "Elegí el tipo de requisito."),
  orden: z.coerce.number("El orden tiene que ser un número.").int().min(0).max(999),
  texto: z.string().min(3, "Escribí el requisito.").max(1500, "Máximo 1500 caracteres."),
  condicion: z.string().max(500, "Máximo 500 caracteres.").optional(),
  detalle: z.string().max(1000, "Máximo 1000 caracteres.").optional(),
});

export async function guardarRequisito(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar([...PERMISOS_EDICION]);
  if (!auth.ok) return auth.estado;

  const r = esquemaRequisito.safeParse({
    id: texto(datos, "id") || undefined,
    procedure_id: texto(datos, "procedure_id"),
    tipo: texto(datos, "tipo"),
    orden: texto(datos, "orden") || "0",
    texto: texto(datos, "texto"),
    condicion: texto(datos, "condicion") || undefined,
    detalle: texto(datos, "detalle") || undefined,
  });
  if (!r.success) return errorDeValidacion(r.error);
  if (r.data.tipo === "condicional" && !r.data.condicion) {
    return { ok: false, mensaje: "Un requisito condicional necesita indicar en qué caso aplica.", errores: { condicion: ["Indicá en qué caso aplica."] } };
  }

  const bloqueo = await verificarEdicion(auth, "procedures", r.data.procedure_id);
  if (bloqueo) return bloqueo;

  const fila = { procedure_id: r.data.procedure_id, tipo: r.data.tipo, orden: r.data.orden, texto: r.data.texto };
  let requisitoId = r.data.id;
  if (requisitoId) {
    // El requisito tiene que pertenecer al trámite indicado.
    const { data, error } = await auth.db.from("procedure_requirements").update(fila).eq("id", requisitoId).eq("procedure_id", r.data.procedure_id).select("id");
    if (error) return error.code === "23505" ? { ok: false, mensaje: "Ya hay un requisito de ese tipo con ese número de orden.", errores: { orden: ["Ya está en uso."] } } : errorDeBase(error);
    if (!data?.length) return { ok: false, mensaje: "No se pudo modificar: el requisito no existe o no tenés permiso." };
  } else {
    const { data, error } = await auth.db.from("procedure_requirements").insert(fila).select("id").single();
    if (error) return error.code === "23505" ? { ok: false, mensaje: "Ya hay un requisito de ese tipo con ese número de orden.", errores: { orden: ["Ya está en uso."] } } : errorDeBase(error);
    requisitoId = data.id as string;
  }

  // Condición asociada (una por requisito desde el panel).
  if (r.data.tipo === "condicional" && r.data.condicion) {
    const { error } = await auth.db
      .from("requirement_conditions")
      .upsert({ requirement_id: requisitoId, orden: 0, condicion: r.data.condicion, detalle: r.data.detalle ?? null }, { onConflict: "requirement_id,orden" });
    if (error) return errorDeBase(error, "El requisito se guardó, pero no su condición. Probá de nuevo.");
  } else {
    const { error } = await auth.db.from("requirement_conditions").delete().eq("requirement_id", requisitoId);
    if (error) return errorDeBase(error, "El requisito se guardó, pero no se pudo quitar su condición anterior.");
  }

  refrescar("/admin/tramites", `/admin/tramites/${r.data.procedure_id}`);
  return { ok: true, mensaje: r.data.id ? "Requisito actualizado." : "Requisito agregado." };
}

export async function eliminarRequisito(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar([...PERMISOS_EDICION]);
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(texto(datos, "id"));
  const tramite = z.uuid().safeParse(texto(datos, "procedure_id"));
  if (!id.success || !tramite.success) return { ok: false, mensaje: "Requisito inválido." };

  const bloqueo = await verificarEdicion(auth, "procedures", tramite.data);
  if (bloqueo) return bloqueo;
  const { data, error } = await auth.db.from("procedure_requirements").delete().eq("id", id.data).eq("procedure_id", tramite.data).select("id");
  if (error) return errorDeBase(error, "No se pudo eliminar.");
  if (!data?.length) return { ok: false, mensaje: "El requisito ya no existe o no tenés permiso para eliminarlo." };

  refrescar("/admin/tramites", `/admin/tramites/${tramite.data}`);
  return { ok: true, mensaje: "Requisito eliminado." };
}

// ---------------------------------------------------------------------------
// Eliminación de borradores (novedades, preguntas y trámites)
// ---------------------------------------------------------------------------
const TABLAS_ELIMINABLES = {
  novedades: { tabla: "announcements", ruta: "/admin/novedades" },
  preguntas: { tabla: "frequently_asked_questions", ruta: "/admin/preguntas" },
  tramites: { tabla: "procedures", ruta: "/admin/tramites" },
} as const;

export async function eliminarContenido(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar(["contenidos.editar", "contenidos.publicar"]);
  if (!auth.ok) return auth.estado;
  const tipo = texto(datos, "tipo") as keyof typeof TABLAS_ELIMINABLES;
  const id = z.uuid().safeParse(texto(datos, "id"));
  if (!Object.hasOwn(TABLAS_ELIMINABLES, tipo) || !id.success) return { ok: false, mensaje: "Registro inválido." };
  const { tabla, ruta } = TABLAS_ELIMINABLES[tipo];

  // La política de la base sólo deja borrar borradores (o cualquier estado a quien publica).
  const { data, error } = await auth.db.from(tabla).delete().eq("id", id.data).select("id");
  if (error) return errorDeBase(error, "No se pudo eliminar.");
  if (!data?.length) return { ok: false, mensaje: "No se eliminó: sólo se pueden borrar borradores, salvo que tengas permiso de publicación." };

  refrescar(ruta);
  return { ok: true, mensaje: "Registro eliminado." };
}
