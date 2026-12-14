export const NAV_PRINCIPAL = [
  { href: "/mapa", label: "Mapa" },
  { href: "/uso-del-suelo", label: "Usos del suelo" },
  { href: "/edificacion", label: "Edificación" },
  { href: "/distritos", label: "Distritos" },
  { href: "/nomenclador", label: "Calles" },
  { href: "/normativa", label: "Normativa" },
  { href: "/tramites", label: "Trámites" },
  { href: "/contacto", label: "Contacto" },
] as const;

/** Navegación agrupada del encabezado. Incluye todos los destinos de NAV_PRINCIPAL. */
export type EntradaNav = { href: string; label: string; detalle?: string } | { grupo: string; items: { href: string; label: string; detalle?: string }[] };

export const NAV_GRUPOS: EntradaNav[] = [
  {
    grupo: "Territorio",
    items: [
      { href: "/mapa", label: "Mapa urbanístico", detalle: "Plano de la ciudad con distritos y buscador de direcciones" },
      { href: "/distritos", label: "Distritos", detalle: "Qué es cada distrito y sus planillas" },
      { href: "/nomenclador", label: "Nomenclador de calles", detalle: "Calles, pasajes y avenidas con su código" },
    ],
  },
  {
    grupo: "Consultas urbanísticas",
    items: [
      { href: "/uso-del-suelo", label: "Usos del suelo", detalle: "Actividades por distrito" },
      { href: "/uso-del-suelo/ubicacion", label: "¿Se permite en mi ubicación?", detalle: "Actividad, calle y distrito en tres pasos" },
      { href: "/edificacion", label: "Indicadores de edificación", detalle: "Alturas, retiros, tipologías y perfiles" },
      { href: "/consultas/propuestas", label: "Propuestas de la Dirección", detalle: "Consulta técnica barrial y soporte técnico (todavía no vigentes)" },
    ],
  },
  { href: "/normativa", label: "Normativa" },
  { href: "/tramites", label: "Trámites" },
  { href: "/contacto", label: "Contacto" },
];

export const NAV_SECUNDARIA = [
  { href: "/consultas", label: "Consultas y preguntas frecuentes" },
  { href: "/institucional", label: "La Dirección" },
  { href: "/tramites/factibilidad-comercial", label: "Factibilidad de uso permitido" },
  { href: "/normativa/codigo", label: "Código de Planeamiento Urbano" },
] as const;
