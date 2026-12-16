// Las pestañas siguen los ejes de funciones de la Dirección: normativa según el Código de
// Planeamiento (consultas y factibilidades), proyectos de gestión municipal y asesoramiento
// técnico barrial.

export const NAV_PRINCIPAL = [
  { href: "/uso-del-suelo/ubicacion", label: "¿Se permite en mi ubicación?" },
  { href: "/mapa", label: "Mapa" },
  { href: "/uso-del-suelo", label: "Usos del suelo" },
  { href: "/edificacion", label: "Edificación" },
  { href: "/tramites", label: "Factibilidades" },
  { href: "/proyectos", label: "Proyectos municipales" },
  { href: "/asesoramiento-barrial", label: "Asesoramiento barrial" },
  { href: "/contacto", label: "Contacto" },
] as const;

export type ItemNav = { href: string; label: string; detalle?: string; /** Columna dentro del menú desplegable. */ seccion?: string };

/** Navegación agrupada del encabezado. */
export type EntradaNav = { href: string; label: string; detalle?: string } | { grupo: string; titulo?: string; items: ItemNav[] };

export const NAV_GRUPOS: EntradaNav[] = [
  {
    grupo: "Normativa",
    titulo: "Normativa según el Código de Planeamiento",
    items: [
      { seccion: "Consultas de normativa", href: "/uso-del-suelo/ubicacion", label: "¿Se permite en mi ubicación?", detalle: "Tu actividad en tu dirección, en tres pasos" },
      { seccion: "Consultas de normativa", href: "/mapa", label: "Mapa de distritos", detalle: "Tocá una zona y mirá qué permite" },
      { seccion: "Consultas de normativa", href: "/uso-del-suelo", label: "Usos del suelo", detalle: "Actividades por distrito" },
      { seccion: "Consultas de normativa", href: "/edificacion", label: "Indicadores de edificación", detalle: "Alturas, retiros, tipologías y perfiles" },
      { seccion: "Consultas de normativa", href: "/distritos", label: "Distritos" },
      { seccion: "Consultas de normativa", href: "/nomenclador", label: "Calles" },
      { seccion: "Consultas de normativa", href: "/normativa", label: "Código y documentos" },
      { seccion: "Factibilidades", href: "/tramites/factibilidad-comercial", label: "Factibilidad de habilitación", detalle: "Documentación para habilitar una actividad comercial" },
      { seccion: "Factibilidades", href: "/tramites/factibilidad-proyectos", label: "Factibilidad de proyectos", detalle: "Pendiente de carga por la Dirección" },
    ],
  },
  { href: "/proyectos", label: "Proyectos municipales" },
  { href: "/asesoramiento-barrial", label: "Asesoramiento barrial" },
  { href: "/contacto", label: "Contacto" },
];

export const NAV_SECUNDARIA = [
  { href: "/consultas", label: "Consultas y preguntas frecuentes" },
  { href: "/institucional", label: "La Dirección" },
  { href: "/tramites", label: "Todas las factibilidades" },
  { href: "/normativa/codigo", label: "Código de Planeamiento Urbano" },
] as const;
