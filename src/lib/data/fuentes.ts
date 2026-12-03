// Documentos oficiales entregados por la Dirección: única fuente de datos normativos del portal.
export interface DocumentoFuente {
  id: string;
  titulo: string;
  tipo: "Código" | "Plano" | "Circular";
  archivo: string;
  /** Ruta de descarga del original (servido por /api/documentos/[id]). */
  descarga: string;
  version: string;
  anio: number | null;
  descripcion: string;
  /** La vigencia nunca se presume: queda sin confirmar hasta que la Dirección la valide. */
  vigencia: "sin_confirmar" | "vigente" | "derogado";
}

export const DOCUMENTOS: DocumentoFuente[] = [
  {
    id: "codigo-2017",
    titulo: "Código de Planeamiento Urbano — Ordenanza N.º 2648/98",
    tipo: "Código",
    archivo: "CODIGO 2017 planificacionUrbana.ppsx",
    descarga: "/api/documentos/codigo-2017",
    version: "Texto ordenado a mayo de 2014 · presentación identificada como 2017",
    anio: 2017,
    descripcion: "Presentación interactiva de 169 diapositivas: texto del Código, anexo de ordenanzas, 63 hojas de usos del suelo, planillas de edificación, planos de distritos por cuadrante y nomenclador de calles.",
    vigencia: "sin_confirmar",
  },
  {
    id: "plano-base-2023",
    titulo: "Plano base de la ciudad — octubre de 2023",
    tipo: "Plano",
    archivo: "PLANO BASE OCTUBRE 2023-Model planificacion urbana.pdf",
    descarga: "/api/documentos/plano-base-2023",
    version: "Octubre de 2023 · archivo ploteado el 29/05/2025",
    anio: 2023,
    descripcion: "Lámina única ploteada desde AutoCAD (29 capas), con manzanas, calles, espacios verdes, cursos de agua, límites y códigos de distrito. Sin georreferenciación.",
    vigencia: "sin_confirmar",
  },
  {
    id: "circular-01",
    titulo: "Circular N.º 01 — Documentación para solicitar factibilidad de uso permitido",
    tipo: "Circular",
    archivo: "CIRCULAR planificacionUrbana.docx",
    descarga: "/api/documentos/circular-01",
    version: "Sin fecha en el documento",
    anio: null,
    descripcion: "Requisitos para pedir la factibilidad de uso permitido para la habilitación de una actividad comercial.",
    vigencia: "sin_confirmar",
  },
];

export const getDocumento = (id: string) => DOCUMENTOS.find((d) => d.id === id);

/** Referencia breve a la fuente, para mostrar junto a cada dato normativo. */
export const refDiapositiva = (slide: number) => `Código de Planeamiento Urbano (presentación 2017), diapositiva ${slide}`;
