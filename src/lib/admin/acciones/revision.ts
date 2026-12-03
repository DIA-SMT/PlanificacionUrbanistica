"use server";

// Transiciones del flujo de publicación:
//   Borrador → Pendiente de revisión → Validado → Publicado → Archivado
// La regla vive en tres capas que tienen que coincidir: puedeTransicionar() (acá, para
// cortar temprano y dar un mensaje claro), la política RLS de cada tabla y el trigger
// controlar_flujo() de la base, que es el que realmente decide.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { resolverTipo } from "@/lib/admin/revision";
import type { EstadoAccion } from "@/lib/admin/tipos";
import { ESTADOS_ETIQUETA, TRANSICIONES, esEstado, puedeTransicionar } from "@/lib/auth/permisos";
import { autorizar, errorDeBase, registrarAuditoria, texto } from "@/lib/auth/servidor";

const PERMISOS_FLUJO = [
  "normativa.editar", "normativa.revisar", "normativa.publicar",
  "cartografia.editar", "cartografia.revisar", "cartografia.publicar",
  "contenidos.editar", "contenidos.revisar", "contenidos.publicar",
] as const;

function refrescar(ruta: string) {
  revalidatePath(ruta);
  revalidatePath("/admin");
  // Publicar o retirar contenido cambia lo que ve el público.
  revalidatePath("/", "layout");
}

/** Cambia el estado de UN registro (o de una hoja de usos completa). */
export async function transicionar(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar([...PERMISOS_FLUJO]);
  if (!auth.ok) return auth.estado;

  const clave = texto(datos, "tipo");
  const tipo = resolverTipo(clave);
  const id = z.uuid().safeParse(texto(datos, "id"));
  const de = texto(datos, "de");
  const a = texto(datos, "a");
  if (!tipo || !id.success || !esEstado(de) || !esEstado(a)) return { ok: false, mensaje: "Pedido inválido." };

  if (!puedeTransicionar(auth.sesion.rol, tipo.familia, de, a)) {
    const existe = TRANSICIONES.some((t) => t.de === de && t.a === a);
    return {
      ok: false,
      mensaje: existe
        ? `Tu rol no puede pasar este contenido de “${ESTADOS_ETIQUETA[de]}” a “${ESTADOS_ETIQUETA[a]}”.`
        : `No existe el paso de “${ESTADOS_ETIQUETA[de]}” a “${ESTADOS_ETIQUETA[a]}”: nada se publica sin validación previa.`,
    };
  }

  if (tipo.cascada === "hoja_usos") {
    // La hoja se lee de la base: el número no viene del formulario.
    const { data: hoja, error: errorHoja } = await auth.db.from("land_use_sheets").select("numero, estado").eq("id", id.data).maybeSingle();
    if (errorHoja) return errorDeBase(errorHoja);
    if (!hoja) return { ok: false, mensaje: "La hoja ya no existe." };
    if (hoja.estado !== de) return { ok: false, mensaje: "La hoja cambió de estado mientras tanto. Actualizá la página." };
    const { data, error } = await auth.db.rpc("transicionar_hojas_usos", { p_de: de, p_a: a, p_hoja: hoja.numero });
    if (error) return errorDeBase(error, "No se pudo cambiar el estado de la hoja.");
    if (!data) return { ok: false, mensaje: "La hoja cambió de estado mientras tanto. Actualizá la página." };
    refrescar(tipo.ruta);
    return { ok: true, mensaje: `Hoja ${hoja.numero} de usos: ahora está en “${ESTADOS_ETIQUETA[a]}”, con todas sus actividades y celdas.` };
  }

  // El filtro por estado de origen evita pisar un cambio que hizo otra persona.
  const { data, error } = await auth.db.from(tipo.tabla).update({ estado: a }).eq("id", id.data).eq("estado", de).select("id");
  if (error) {
    if (error.code === "23514" && tipo.tabla === "document_imports") {
      return { ok: false, mensaje: "La importación no puede avanzar: falta confirmar la carga del archivo o dejar constancia de la extracción." };
    }
    return errorDeBase(error, "No se pudo cambiar el estado.");
  }
  if (!data?.length) return { ok: false, mensaje: "El registro cambió de estado mientras tanto (o no tenés permiso). Actualizá la página." };

  refrescar(tipo.ruta);
  return { ok: true, mensaje: `Estado actualizado: ahora está en “${ESTADOS_ETIQUETA[a]}”.` };
}

/** Cambia el estado de TODOS los registros de un tipo que estén en el estado de origen. Pide confirmación explícita. */
export async function transicionarLote(_previo: EstadoAccion, datos: FormData): Promise<EstadoAccion> {
  const auth = await autorizar([...PERMISOS_FLUJO]);
  if (!auth.ok) return auth.estado;

  const clave = texto(datos, "tipo");
  const tipo = resolverTipo(clave);
  const de = texto(datos, "de");
  const a = texto(datos, "a");
  if (!tipo || tipo.ruta !== "/admin/revision" || !esEstado(de) || !esEstado(a)) return { ok: false, mensaje: "Pedido inválido." };
  if (datos.get("confirmo") !== "on") return { ok: false, mensaje: "Para aplicar el cambio en lote tenés que marcar la casilla de confirmación." };
  if (!puedeTransicionar(auth.sesion.rol, tipo.familia, de, a)) {
    return { ok: false, mensaje: `Tu rol no puede pasar este contenido de “${ESTADOS_ETIQUETA[de]}” a “${ESTADOS_ETIQUETA[a]}”.` };
  }

  let cantidad = 0;
  if (tipo.cascada === "hoja_usos") {
    const { data, error } = await auth.db.rpc("transicionar_hojas_usos", { p_de: de, p_a: a, p_hoja: null });
    if (error) return errorDeBase(error, "No se pudo aplicar el cambio en lote.");
    cantidad = typeof data === "number" ? data : 0;
  } else {
    let consulta = auth.db.from(tipo.tabla).update({ estado: a }).eq("estado", de);
    if (tipo.filtro) consulta = tipo.filtro.operador === "eq" ? consulta.eq(tipo.filtro.columna, tipo.filtro.valor) : consulta.neq(tipo.filtro.columna, tipo.filtro.valor);
    const { data, error } = await consulta.select("id");
    if (error) return errorDeBase(error, "No se pudo aplicar el cambio en lote.");
    cantidad = data?.length ?? 0;
  }

  if (cantidad === 0) return { ok: false, mensaje: "No había registros en ese estado para cambiar." };
  // Además del registro fila por fila que hace la base, queda una entrada que resume el lote.
  await registrarAuditoria(auth.db, "transicion_en_lote", tipo.tabla, null, { tipo: clave, de, a, cantidad });
  refrescar(tipo.ruta);
  return { ok: true, mensaje: `${cantidad} ${cantidad === 1 ? "registro pasó" : "registros pasaron"} a “${ESTADOS_ETIQUETA[a]}”.` };
}
