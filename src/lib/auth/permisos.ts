// Matriz de roles y permisos del panel de administración.
//
// Módulo PURO: no importa Supabase ni nada de Next, así se puede usar en el servidor,
// en el cliente (para mostrar u ocultar acciones) y en los tests.
//
// IMPORTANTE: esta matriz tiene que ser idéntica a la del seed SQL
// (supabase/migrations/20261202120200_seguridad.sql). El test tests/permisos.test.ts
// compara ambas y falla si se desincronizan. Acá sólo se decide qué se MUESTRA y se
// corta temprano; la autorización real la hace la base (RLS + triggers).
import type { EstadoContenido } from "@/lib/data/types";

export const ROLES = ["superadministrador", "administrador_direccion", "editor_contenidos", "revisor_tecnico", "consulta_interna"] as const;
export type Rol = (typeof ROLES)[number];

export const ROLES_INFO: Record<Rol, { nombre: string; descripcion: string }> = {
  superadministrador: { nombre: "Superadministrador", descripcion: "Acceso total. Es el único que puede asignar o quitar el rol de superadministrador." },
  administrador_direccion: { nombre: "Administrador de la Dirección", descripcion: "Publica normativa y cartografía, confirma datos institucionales y gestiona usuarios." },
  editor_contenidos: { nombre: "Editor de contenidos", descripcion: "Carga y corrige contenidos, importa documentos y los envía a revisión. No valida ni publica." },
  revisor_tecnico: { nombre: "Revisor técnico", descripcion: "Valida el contenido pendiente de revisión o lo devuelve a borrador. No publica." },
  consulta_interna: { nombre: "Consulta interna", descripcion: "Sólo lectura: ve el panel, las métricas y el contenido todavía no publicado." },
};

export const PERMISOS = {
  "panel.ver": "Entrar al panel de administración",
  "metricas.ver": "Ver las métricas de uso del portal",
  "contenido.ver_no_publicado": "Ver contenido que todavía no está publicado",
  "normativa.editar": "Crear y editar normativa, usos, edificación y nomenclador, y enviarlos a revisión",
  "normativa.revisar": "Validar normativa o devolverla a borrador",
  "normativa.publicar": "Publicar, retirar y archivar normativa",
  "cartografia.editar": "Crear y editar capas y planos, y enviarlos a revisión",
  "cartografia.revisar": "Validar cartografía o devolverla a borrador",
  "cartografia.publicar": "Publicar, retirar y archivar cartografía",
  "contenidos.editar": "Crear y editar novedades, preguntas frecuentes y trámites, y enviarlos a revisión",
  "contenidos.revisar": "Validar novedades, preguntas frecuentes y trámites",
  "contenidos.publicar": "Publicar, retirar y archivar novedades, preguntas frecuentes y trámites",
  "documentos.importar": "Subir documentos originales e iniciar una importación",
  "institucional.editar": "Editar y confirmar datos institucionales y horarios de atención",
  "migue.configurar": "Configurar el asistente Migue",
  "usuarios.gestionar": "Dar de alta usuarios, asignar roles y activar o desactivar cuentas",
  "usuarios.asignar_superadministrador": "Asignar o quitar el rol de superadministrador",
  "auditoria.ver": "Ver el registro de auditoría",
} as const;
export type Permiso = keyof typeof PERMISOS;

const TODOS = Object.keys(PERMISOS) as Permiso[];
const LECTURA: Permiso[] = ["panel.ver", "metricas.ver", "contenido.ver_no_publicado"];

export const PERMISOS_POR_ROL: Record<Rol, readonly Permiso[]> = {
  superadministrador: TODOS,
  administrador_direccion: TODOS.filter((p) => p !== "usuarios.asignar_superadministrador"),
  editor_contenidos: [...LECTURA, "normativa.editar", "cartografia.editar", "contenidos.editar", "documentos.importar"],
  revisor_tecnico: [...LECTURA, "normativa.revisar", "cartografia.revisar", "contenidos.revisar", "auditoria.ver"],
  consulta_interna: LECTURA,
};

export const esRol = (valor: unknown): valor is Rol => typeof valor === "string" && (ROLES as readonly string[]).includes(valor);

export const permisosDe = (rol: Rol | null | undefined): readonly Permiso[] => (rol && esRol(rol) ? PERMISOS_POR_ROL[rol] : []);

/** ¿El rol tiene el permiso? Sin rol (o con un rol desconocido) la respuesta es siempre no. */
export function puede(rol: Rol | null | undefined, permiso: Permiso): boolean {
  return permisosDe(rol).includes(permiso);
}

// ---------------------------------------------------------------------------
// Flujo de publicación: Borrador → Pendiente de revisión → Validado → Publicado → Archivado
// ---------------------------------------------------------------------------

/** Familias de contenido: cada una tiene sus permisos `<familia>.editar|revisar|publicar`. */
export const TIPOS_CONTENIDO = ["normativa", "cartografia", "contenidos"] as const;
export type TipoContenido = (typeof TIPOS_CONTENIDO)[number];

export type Capacidad = "editar" | "revisar" | "publicar";

export const ESTADOS: readonly EstadoContenido[] = ["borrador", "pendiente_revision", "validado", "publicado", "archivado"];

export const ESTADOS_ETIQUETA: Record<EstadoContenido, string> = {
  borrador: "Borrador",
  pendiente_revision: "Pendiente de revisión",
  validado: "Validado",
  publicado: "Publicado",
  archivado: "Archivado",
};

export interface Transicion {
  de: EstadoContenido;
  a: EstadoContenido;
  requiere: Capacidad;
  /** Texto del botón en el panel. */
  etiqueta: string;
}

/**
 * Únicas transiciones válidas. No existe ningún camino de borrador (ni de pendiente de
 * revisión) a publicado que no pase por "validado".
 * Idéntica a la función SQL public.transicion_permitida().
 */
export const TRANSICIONES: readonly Transicion[] = [
  { de: "borrador", a: "pendiente_revision", requiere: "editar", etiqueta: "Enviar a revisión" },
  { de: "borrador", a: "archivado", requiere: "editar", etiqueta: "Descartar" },
  { de: "pendiente_revision", a: "validado", requiere: "revisar", etiqueta: "Validar" },
  { de: "pendiente_revision", a: "borrador", requiere: "revisar", etiqueta: "Devolver a borrador" },
  { de: "validado", a: "publicado", requiere: "publicar", etiqueta: "Publicar" },
  { de: "validado", a: "pendiente_revision", requiere: "revisar", etiqueta: "Reabrir revisión" },
  { de: "validado", a: "archivado", requiere: "publicar", etiqueta: "Archivar" },
  { de: "publicado", a: "validado", requiere: "publicar", etiqueta: "Retirar de publicación" },
  { de: "publicado", a: "archivado", requiere: "publicar", etiqueta: "Archivar" },
  { de: "archivado", a: "borrador", requiere: "publicar", etiqueta: "Restaurar como borrador" },
];

export const permisoDe = (tipo: TipoContenido, capacidad: Capacidad) => `${tipo}.${capacidad}` as Permiso;

export const esEstado = (valor: unknown): valor is EstadoContenido => typeof valor === "string" && (ESTADOS as readonly string[]).includes(valor);

export const esTipoContenido = (valor: unknown): valor is TipoContenido => typeof valor === "string" && (TIPOS_CONTENIDO as readonly string[]).includes(valor);

/** ¿Puede este rol pasar un contenido de la familia `tipo` del estado `de` al estado `a`? */
export function puedeTransicionar(rol: Rol | null | undefined, tipo: TipoContenido, de: EstadoContenido, a: EstadoContenido): boolean {
  if (!esTipoContenido(tipo)) return false;
  const t = TRANSICIONES.find((x) => x.de === de && x.a === a);
  return t ? puede(rol, permisoDe(tipo, t.requiere)) : false;
}

/** Transiciones que el rol puede ejecutar desde un estado dado (para armar los botones). */
export function transicionesDisponibles(rol: Rol | null | undefined, tipo: TipoContenido, de: EstadoContenido): Transicion[] {
  return TRANSICIONES.filter((t) => t.de === de && puedeTransicionar(rol, tipo, t.de, t.a));
}

/**
 * ¿Puede editar el CONTENIDO (sin cambiar el estado) de un registro en ese estado?
 * Lo ya validado, publicado o archivado sólo lo toca quien puede publicar.
 */
export function puedeEditarEnEstado(rol: Rol | null | undefined, tipo: TipoContenido, estado: EstadoContenido): boolean {
  if (estado === "borrador") return puede(rol, permisoDe(tipo, "editar")) || puede(rol, permisoDe(tipo, "publicar"));
  if (estado === "pendiente_revision") return (["editar", "revisar", "publicar"] as const).some((c) => puede(rol, permisoDe(tipo, c)));
  return puede(rol, permisoDe(tipo, "publicar"));
}

/** Roles que `rol` puede asignar a otra persona. */
export function rolesAsignables(rol: Rol | null | undefined): Rol[] {
  if (!puede(rol, "usuarios.gestionar")) return [];
  return ROLES.filter((r) => r !== "superadministrador" || puede(rol, "usuarios.asignar_superadministrador"));
}
