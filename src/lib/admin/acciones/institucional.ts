"use server";

// Datos institucionales, horarios de atención y configuración de Migue (tabla office_information).
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CLAVES_MIGUE, getDatoInstitucional } from "@/lib/admin/institucional";
import type { EstadoAccion } from "@/lib/admin/tipos";
import { autorizar, errorDeBase, errorDeValidacion, texto } from "@/lib/auth/servidor";

const esquemaDato = z.object({
  clave: z.string().min(1),
  estado: z.enum(["pendiente", "confirmado"], "Elegí un estado."),
  publicado: z.boolean(),
});

const esquemaCoordenadas = z.object({
  lat: z.coerce.number("La latitud tiene que ser un número.").min(-90, "Latitud fuera de rango.").max(90, "Latitud fuera de rango."),
  lng: z.coerce.number("La longitud tiene que ser un número.").min(-180, "Longitud fuera de rango.").max(180, "Longitud fuera de rango."),
});

function refrescarPublico() {
  // Los datos institucionales aparecen en todo el portal (barra de atención, pie, contacto).
  revalidatePath("/", "layout");
}

export async function guardarDatoInstitucional(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar("institucional.editar");
  if (!auth.ok) return auth.estado;

  const r = esquemaDato.safeParse({ clave: texto(datos, "clave"), estado: texto(datos, "estado"), publicado: datos.get("publicado") === "on" });
  if (!r.success) return errorDeValidacion(r.error);
  const def = getDatoInstitucional(r.data.clave);
  if (!def) return { ok: false, mensaje: "Ese dato institucional no existe." };

  let valor: string | { lat: number; lng: number } | null = null;
  if (def.tipo === "coordenadas") {
    const lat = texto(datos, "lat");
    const lng = texto(datos, "lng");
    if (lat || lng) {
      const c = esquemaCoordenadas.safeParse({ lat: lat.replace(",", "."), lng: lng.replace(",", ".") });
      if (!c.success || !lat || !lng) return c.success ? { ok: false, mensaje: "Completá latitud y longitud, o dejá las dos vacías." } : errorDeValidacion(c.error);
      valor = c.data;
    }
  } else {
    const v = texto(datos, "valor");
    if (v.length > 1000) return { ok: false, mensaje: "El texto es demasiado largo (máximo 1000 caracteres).", errores: { valor: ["Máximo 1000 caracteres."] } };
    if (v && def.tipo === "email" && !z.email().safeParse(v).success) return { ok: false, mensaje: "Ingresá un correo electrónico válido.", errores: { valor: ["No es un correo válido."] } };
    valor = v || null;
  }

  // Nada se confirma ni se publica vacío.
  if (valor === null && r.data.estado === "confirmado") return { ok: false, mensaje: "No se puede confirmar un dato vacío. Completá el valor o dejalo como pendiente." };
  if (valor === null && r.data.publicado) return { ok: false, mensaje: "No se puede publicar un dato vacío." };

  const { error } = await auth.db
    .from("office_information")
    .upsert({ clave: def.clave, valor, estado: r.data.estado, publicado: r.data.publicado }, { onConflict: "clave" });
  if (error) return errorDeBase(error);

  revalidatePath("/admin/institucional");
  refrescarPublico();
  return { ok: true, mensaje: `${def.etiqueta}: guardado${r.data.publicado ? " y visible en el portal" : " (no visible en el portal)"}.` };
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const esquemaHorario = z
  .object({
    id: z.uuid().optional(),
    dia_semana: z.coerce.number().int().min(0, "Elegí un día.").max(6, "Elegí un día."),
    abre: z.string().regex(HORA, "Indicá la hora de apertura (hh:mm)."),
    cierra: z.string().regex(HORA, "Indicá la hora de cierre (hh:mm)."),
    modalidad: z.string().max(120).optional(),
    notas: z.string().max(300).optional(),
    estado: z.enum(["pendiente", "confirmado"]),
    publicado: z.boolean(),
  })
  .refine((d) => d.cierra > d.abre, { path: ["cierra"], message: "El cierre tiene que ser posterior a la apertura." });

export async function guardarHorario(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar("institucional.editar");
  if (!auth.ok) return auth.estado;

  const r = esquemaHorario.safeParse({
    id: texto(datos, "id") || undefined,
    dia_semana: texto(datos, "dia_semana"),
    abre: texto(datos, "abre").slice(0, 5),
    cierra: texto(datos, "cierra").slice(0, 5),
    modalidad: texto(datos, "modalidad") || undefined,
    notas: texto(datos, "notas") || undefined,
    estado: texto(datos, "estado") || "pendiente",
    publicado: datos.get("publicado") === "on",
  });
  if (!r.success) return errorDeValidacion(r.error);

  const { id, ...fila } = r.data;
  const registro = { ...fila, modalidad: fila.modalidad ?? null, notas: fila.notas ?? null };
  const consulta = id ? auth.db.from("office_schedules").update(registro).eq("id", id).select("id") : auth.db.from("office_schedules").insert(registro).select("id");
  const { data, error } = await consulta;
  if (error) return error.code === "23505" ? { ok: false, mensaje: "Ya hay una franja cargada para ese día a esa hora." } : errorDeBase(error);
  if (!data?.length) return { ok: false, mensaje: "La franja horaria ya no existe." };

  revalidatePath("/admin/institucional");
  refrescarPublico();
  return { ok: true, mensaje: id ? "Franja horaria actualizada." : "Franja horaria agregada." };
}

export async function eliminarHorario(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar("institucional.editar");
  if (!auth.ok) return auth.estado;
  const id = z.uuid().safeParse(texto(datos, "id"));
  if (!id.success) return { ok: false, mensaje: "Franja horaria inválida." };
  const { error } = await auth.db.from("office_schedules").delete().eq("id", id.data);
  if (error) return errorDeBase(error, "No se pudo eliminar.");
  revalidatePath("/admin/institucional");
  refrescarPublico();
  return { ok: true, mensaje: "Franja horaria eliminada." };
}

const esquemaMigue = z.object({
  habilitado: z.boolean(),
  bienvenida: z.string().max(600, "Máximo 600 caracteres."),
  instrucciones: z.string().max(4000, "Máximo 4000 caracteres."),
});

export async function guardarConfiguracionMigue(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar("migue.configurar");
  if (!auth.ok) return auth.estado;

  const r = esquemaMigue.safeParse({ habilitado: datos.get("habilitado") === "on", bienvenida: texto(datos, "bienvenida"), instrucciones: texto(datos, "instrucciones") });
  if (!r.success) return errorDeValidacion(r.error);

  // "habilitado" y "bienvenida" son públicos (los necesita el widget). Las instrucciones
  // adicionales NO se publican: sólo las lee el servidor del asistente.
  const filas = [
    { clave: CLAVES_MIGUE.habilitado, valor: r.data.habilitado, estado: "confirmado", publicado: true },
    { clave: CLAVES_MIGUE.bienvenida, valor: r.data.bienvenida || null, estado: "confirmado", publicado: Boolean(r.data.bienvenida) },
    { clave: CLAVES_MIGUE.instrucciones, valor: r.data.instrucciones || null, estado: "confirmado", publicado: false },
  ];
  const { error } = await auth.db.from("office_information").upsert(filas, { onConflict: "clave" });
  if (error) return errorDeBase(error);

  revalidatePath("/admin/migue");
  refrescarPublico();
  return { ok: true, mensaje: `Configuración guardada. Migue queda ${r.data.habilitado ? "habilitado" : "deshabilitado"}.` };
}
