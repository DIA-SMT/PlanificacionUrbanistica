// Tipos de los conjuntos de datos generados por scripts/build-data.mjs (data/extracted).

/** Flujo de publicación: Carga → Extracción → Revisión → Validación técnica → Publicación. */
export type EstadoContenido = "borrador" | "pendiente_revision" | "validado" | "publicado" | "archivado";

export interface Calle {
  id: number;
  nombre: string;
  codigo: string;
  cuadrante: string;
  tramo: string;
  tipo: string;
  slide: number;
  revisar: string[];
  estado: EstadoContenido;
}

export interface ColumnaUso {
  col: number;
  clave: string;
  etiqueta: string;
  distritos: string[];
  grupo: string;
}

export interface Actividad {
  id: string;
  nombre: string;
  categoria: string | null;
  categoriaId: string | null;
  rubro: string | null;
  hoja: number;
  slide: number;
  filas: number[];
  /** clave de columna → valor original de la celda. Las celdas vacías no figuran. */
  celdas: Record<string, string>;
  estacionamiento: string;
  carga: string;
  observaciones: string;
  revisar: string[];
  estado: EstadoContenido;
}

export interface EntradaLeyenda {
  simbolo: string | null;
  texto: string;
  hojas?: number[];
}

export interface HojaUsos {
  hoja: number;
  slide: number;
  categoria: string | null;
  llamadasColumna: Record<string, string[]>;
  leyenda: EntradaLeyenda[];
  notas: string[];
  ordenanzasModificatorias: string[];
  actividades: string[];
  estado: EstadoContenido;
}

export interface CategoriaUso {
  id: string;
  nombre: string;
  hojaInicio: number;
  observaciones: string;
  rubros: string[];
}

export interface DatosUsos {
  fuente: string;
  totalHojas: number;
  columnas: ColumnaUso[];
  introduccion: string;
  categorias: CategoriaUso[];
  simbologia: EntradaLeyenda[];
  valoresCeldas: Record<string, number>;
  hojas: HojaUsos[];
  actividades: Actividad[];
}

export interface CeldaPlanilla {
  t: string;
  cs?: number;
  rs?: number;
  b?: 1;
}

export interface HojaEdificacion {
  id: string;
  slide: number;
  hoja: number | null;
  tipo: "planilla" | "perfil";
  planillas: string[];
  perfiles: string[];
  distritos: string[];
  grupo: string;
  grid: CeldaPlanilla[][];
  textosSueltos: string[];
  notas: string[];
  ordenanzasModificatorias: string[];
  revisar: string[];
  estado: EstadoContenido;
}

export interface Distrito {
  codigo: string;
  nombre: string;
  grupo: string | null;
  columnaUsos: string | null;
  hojasEdificacion: string[];
  slideIndice: number | null;
  articulo: number | null;
  notaUsos?: string;
  estado: EstadoContenido;
}

export interface Parrafo {
  text: string;
  bold: boolean;
  slide: number;
}

export interface Articulo {
  numero: number;
  titulo: string;
  capitulo: string | null;
  slideInicio: number;
  slides: number[];
  parrafos: Parrafo[];
  tablas?: { slide: number; grid: CeldaPlanilla[][] }[];
  graficosPendientes?: { slide: number; cantidad: number }[];
  /** Esquemas del original convertidos desde WMF (public/esquemas). `media` es la clave en medios.json. */
  esquemas?: { slide: number; media: string; titulo: string }[];
  revisar?: string[];
  estado: EstadoContenido;
}

export interface Capitulo {
  numero: string;
  titulo: string;
  slide: number;
  preambulo?: Parrafo[];
}

export interface OrdenanzaAnexa {
  id: string;
  numero: string;
  titulo: string;
  slideInicio: number;
  parrafos: Parrafo[];
  estado: EstadoContenido;
}

export interface DatosCodigo {
  titulo: string;
  norma: string;
  version: string;
  introduccion: Parrafo[];
  capitulos: Capitulo[];
  articulos: Articulo[];
  anexoIndice: string[];
  anexos: OrdenanzaAnexa[];
}

export interface SectorPlano {
  slide: number;
  media: string;
  recorte: { l: number; t: number; r: number; b: number } | null;
  zona: { x: number; y: number; w: number; h: number } | null;
}

export interface Cuadrante {
  id: "NO" | "NE" | "SO" | "SE";
  nombre: string;
  slide: number;
  media: string;
  sectores: SectorPlano[];
}

export interface Medio {
  archivo: string | null;
  w: number;
  h: number;
  capasPdf?: string[];
}

export interface Circular {
  numero: string | null;
  titulo: string | null;
  encabezado: string[];
  requisitosGenerales: string[];
  requisitosCondicionales: string[];
  contacto: { textoOriginal: string; telefono: string | null; email: string | null };
  autoridadDestinataria: string | null;
  estado: EstadoContenido;
}

export interface Inconsistencia {
  modulo: string;
  ref: string;
  nivel: "aviso" | "error";
  detalle: string;
}
