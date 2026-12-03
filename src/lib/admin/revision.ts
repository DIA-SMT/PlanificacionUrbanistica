// Configuración de la vista "Revisión y publicación" y de las transiciones de estado.
// Módulo PURO: define qué tabla corresponde a cada tipo de contenido, a qué familia de
// permisos pertenece y cómo se muestra cada registro. Las claves coinciden con las que
// devuelve la función SQL public.resumen_estados().
import type { TipoContenido } from "@/lib/auth/permisos";

export type Fila = Record<string, unknown>;

export interface TipoRevision {
  etiqueta: string;
  descripcion: string;
  tabla: string;
  familia: TipoContenido;
  /** Columnas a traer (siempre incluye id y estado). */
  seleccion: string;
  orden: { columna: string; ascendente: boolean };
  /** Filtro fijo sobre la tabla (p. ej. sólo circulares). */
  filtro?: { columna: string; operador: "eq" | "neq"; valor: string };
  titulo: (f: Fila) => string;
  detalle: (f: Fila) => string;
  /** "hoja_usos": la transición arrastra actividades y celdas de la hoja (RPC transicionar_hojas_usos). */
  cascada?: "hoja_usos";
  /** Rutas del panel a refrescar además de /admin/revision. */
  ruta?: string;
}

const txt = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const lista = (v: unknown) => (Array.isArray(v) ? v.map(txt).filter(Boolean) : []);
const origen = (f: Fila) => {
  const partes: string[] = [];
  if (f.hoja != null) partes.push(`hoja ${txt(f.hoja)}`);
  if (f.diapositiva != null) partes.push(`diapositiva ${txt(f.diapositiva)}`);
  if (f.articulo != null) partes.push(`art. ${txt(f.articulo)}`);
  return partes.join(" · ");
};
const unir = (...partes: string[]) => partes.filter(Boolean).join(" · ");
const aRevisar = (f: Fila) => {
  const n = lista(f.revisar).length;
  return n ? `${n} ${n === 1 ? "observación" : "observaciones"} de la extracción` : "";
};

const BASE = "id, estado, validado_el, publicado_el, actualizado_el";

export const TIPOS_REVISION = {
  distritos: {
    etiqueta: "Distritos",
    descripcion: "Distritos de zonificación del Código.",
    tabla: "districts",
    familia: "normativa",
    seleccion: `${BASE}, codigo, nombre, grupo, diapositiva, articulo, revisar`,
    orden: { columna: "codigo", ascendente: true },
    titulo: (f) => `${txt(f.codigo)} — ${txt(f.nombre)}`,
    detalle: (f) => unir(txt(f.grupo), origen(f), aRevisar(f)),
  },
  usos: {
    etiqueta: "Planillas de usos",
    descripcion: "Se revisan por hoja: la hoja, sus actividades y todas sus celdas cambian de estado juntas.",
    tabla: "land_use_sheets",
    familia: "normativa",
    seleccion: `${BASE}, numero, categoria, diapositiva, notas, ordenanzas_modificatorias, revisar`,
    orden: { columna: "numero", ascendente: true },
    titulo: (f) => `Hoja ${txt(f.numero)} de usos${f.categoria ? ` — ${txt(f.categoria)}` : ""}`,
    detalle: (f) => unir(f.diapositiva != null ? `diapositiva ${txt(f.diapositiva)}` : "", lista(f.ordenanzas_modificatorias).length ? `modificada por Ord. ${lista(f.ordenanzas_modificatorias).join(", ")}` : "", aRevisar(f)),
    cascada: "hoja_usos",
  },
  edificacion: {
    etiqueta: "Planillas de edificación",
    descripcion: "Una fila por hoja de planilla o perfil. Los indicadores tipados quedan vacíos hasta validarse.",
    tabla: "building_rules",
    familia: "normativa",
    seleccion: `${BASE}, clave, tipo, planillas, perfiles, distritos, grupo, hoja, diapositiva, revisar`,
    orden: { columna: "diapositiva", ascendente: true },
    titulo: (f) => `${txt(f.tipo) === "perfil" ? "Perfil" : "Planilla"} ${[...lista(f.planillas), ...lista(f.perfiles)].join(", ") || txt(f.clave)}`,
    detalle: (f) => unir(lista(f.distritos).length ? `distritos ${lista(f.distritos).join(", ")}` : "", origen(f), aRevisar(f)),
  },
  nomenclador: {
    etiqueta: "Nomenclador de calles",
    descripcion: "Calles del nomenclador, con el código y el cuadrante tal como figuran en el original.",
    tabla: "streets",
    familia: "normativa",
    seleccion: `${BASE}, orden, nombre, codigo, cuadrante, tipo, tramo, diapositiva, revisar`,
    orden: { columna: "orden", ascendente: true },
    titulo: (f) => txt(f.nombre),
    detalle: (f) => unir(txt(f.tipo), f.codigo ? `código ${txt(f.codigo)}` : "", f.cuadrante ? `cuadrante ${txt(f.cuadrante)}` : "", f.tramo ? `tramo ${txt(f.tramo)}` : "", origen(f), aRevisar(f)),
  },
  normas: {
    etiqueta: "Normativa",
    descripcion: "Código de Planeamiento Urbano y ordenanzas anexas.",
    tabla: "regulations",
    familia: "normativa",
    seleccion: `${BASE}, clave, tipo, numero, titulo, norma, diapositiva`,
    orden: { columna: "clave", ascendente: true },
    filtro: { columna: "tipo", operador: "neq", valor: "circular" },
    titulo: (f) => txt(f.titulo),
    detalle: (f) => unir(txt(f.norma), origen(f)),
  },
  articulos: {
    etiqueta: "Artículos",
    descripcion: "Artículos del Código, con el texto tal como fue digitalizado.",
    tabla: "regulation_articles",
    familia: "normativa",
    seleccion: `${BASE}, numero, titulo, capitulo, diapositiva, revisar`,
    orden: { columna: "numero", ascendente: true },
    titulo: (f) => `Art. ${txt(f.numero)}${f.titulo ? ` — ${txt(f.titulo)}` : ""}`,
    detalle: (f) => unir(f.capitulo ? `capítulo ${txt(f.capitulo)}` : "", f.diapositiva != null ? `diapositiva ${txt(f.diapositiva)}` : "", aRevisar(f)),
  },
  circulares: {
    etiqueta: "Circulares",
    descripcion: "Circulares de la Dirección.",
    tabla: "regulations",
    familia: "normativa",
    seleccion: `${BASE}, clave, tipo, numero, titulo, norma`,
    orden: { columna: "clave", ascendente: true },
    filtro: { columna: "tipo", operador: "eq", valor: "circular" },
    titulo: (f) => txt(f.titulo),
    detalle: (f) => unir(f.numero ? `N.º ${txt(f.numero)}` : "", txt(f.norma)),
  },
  planos: {
    etiqueta: "Planos por cuadrante",
    descripcion: "Planos de distritos por cuadrante de la presentación original.",
    tabla: "quadrants",
    familia: "cartografia",
    seleccion: `${BASE}, codigo, nombre, diapositiva`,
    orden: { columna: "codigo", ascendente: true },
    titulo: (f) => `Cuadrante ${txt(f.nombre)} (${txt(f.codigo)})`,
    detalle: (f) => origen(f),
  },
  capas: {
    etiqueta: "Capas cartográficas",
    descripcion: "Capas del plano base y otras capas cartográficas.",
    tabla: "map_layers",
    familia: "cartografia",
    seleccion: `${BASE}, clave, nombre, tipo, origen, orden`,
    orden: { columna: "orden", ascendente: true },
    titulo: (f) => txt(f.nombre),
    detalle: (f) => unir(txt(f.tipo), txt(f.origen)),
  },
  documentos: {
    etiqueta: "Documentos originales",
    descripcion: "Documentos fuente. La búsqueda de Migue sólo usa fragmentos de documentos validados o publicados.",
    tabla: "documents",
    familia: "normativa",
    seleccion: `${BASE}, clave, titulo, tipo, version, vigencia, archivo`,
    orden: { columna: "clave", ascendente: true },
    titulo: (f) => txt(f.titulo),
    detalle: (f) => unir(txt(f.version), txt(f.vigencia) === "sin_confirmar" ? "vigencia sin confirmar" : txt(f.vigencia), txt(f.archivo)),
  },
} satisfies Record<string, TipoRevision>;

export type ClaveRevision = keyof typeof TIPOS_REVISION;
export const CLAVES_REVISION = Object.keys(TIPOS_REVISION) as ClaveRevision[];
export const esClaveRevision = (v: unknown): v is ClaveRevision => typeof v === "string" && Object.hasOwn(TIPOS_REVISION, v);

/** Tablas con flujo de publicación que se transicionan desde sus propios módulos (no desde "Revisión"). */
export const TIPOS_MODULO = {
  novedades: { tabla: "announcements", familia: "contenidos", ruta: "/admin/novedades" },
  preguntas: { tabla: "frequently_asked_questions", familia: "contenidos", ruta: "/admin/preguntas" },
  tramites: { tabla: "procedures", familia: "contenidos", ruta: "/admin/tramites" },
  importaciones: { tabla: "document_imports", familia: "normativa", ruta: "/admin/importacion" },
} as const satisfies Record<string, { tabla: string; familia: TipoContenido; ruta: string }>;

export type ClaveModulo = keyof typeof TIPOS_MODULO;
export const esClaveModulo = (v: unknown): v is ClaveModulo => typeof v === "string" && Object.hasOwn(TIPOS_MODULO, v);

/** Resuelve tabla y familia de cualquier tipo transicionable. */
export function resolverTipo(clave: string): { tabla: string; familia: TipoContenido; cascada?: "hoja_usos"; filtro?: TipoRevision["filtro"]; ruta: string } | null {
  if (esClaveRevision(clave)) {
    const t: TipoRevision = TIPOS_REVISION[clave];
    return { tabla: t.tabla, familia: t.familia, cascada: t.cascada, filtro: t.filtro, ruta: "/admin/revision" };
  }
  if (esClaveModulo(clave)) return TIPOS_MODULO[clave];
  return null;
}

export const TAMANO_PAGINA = 25;

/** Número de página (base 1) a partir de un parámetro de la URL. */
export function leerPagina(valor: string | string[] | undefined): number {
  const n = Number.parseInt(Array.isArray(valor) ? valor[0] : (valor ?? "1"), 10);
  return Number.isFinite(n) && n >= 1 && n <= 100000 ? n : 1;
}

export const rango = (pagina: number, tamano = TAMANO_PAGINA) => ({ desde: (pagina - 1) * tamano, hasta: pagina * tamano - 1 });
