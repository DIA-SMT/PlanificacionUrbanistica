// Datos institucionales editables (tabla office_information). Módulo PURO.
// Las claves coinciden con las que lee el portal público en src/lib/supabase/contenidos.ts.

export interface DatoInstitucional {
  clave: string;
  etiqueta: string;
  ayuda: string;
  tipo: "texto" | "texto_largo" | "email" | "coordenadas";
  /** Los datos "simples" se publican como texto plano, sin estado de confirmación en el portal. */
  simple?: boolean;
}

export const DATOS_INSTITUCIONALES: DatoInstitucional[] = [
  { clave: "direccion", etiqueta: "Dirección exacta", ayuda: "Calle, número, piso y oficina de la Dirección.", tipo: "texto" },
  { clave: "horarios", etiqueta: "Horarios de atención", ayuda: "Texto que se muestra en el portal, por ejemplo el rango horario de atención al público.", tipo: "texto_largo" },
  { clave: "diasAtencion", etiqueta: "Días de atención", ayuda: "Se muestra tal cual en la barra de atención del portal.", tipo: "texto", simple: true },
  { clave: "zona", etiqueta: "Zona de referencia", ayuda: "Referencia general de ubicación mientras no esté confirmada la dirección exacta.", tipo: "texto", simple: true },
  { clave: "telefono", etiqueta: "Teléfono", ayuda: "Todavía no hay un teléfono habilitado (está en trámite). El de la Circular N.º 01 no se publica.", tipo: "texto" },
  { clave: "email", etiqueta: "Correo electrónico", ayuda: "Correo informado por la Dirección. Reemplaza al de la Circular N.º 01.", tipo: "email" },
  { clave: "autoridadNota", etiqueta: "Autoridad destinataria de la nota", ayuda: "A quién se dirige la nota de factibilidad. Cambia con cada gestión: confirmalo antes de publicarlo.", tipo: "texto_largo" },
  { clave: "coordenadas", etiqueta: "Coordenadas de la oficina", ayuda: "Latitud y longitud en grados decimales, para ubicar la oficina en el mapa.", tipo: "coordenadas" },
];

export const getDatoInstitucional = (clave: string) => DATOS_INSTITUCIONALES.find((d) => d.clave === clave);

export const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;

/** Claves de configuración del asistente (también en office_information). */
export const CLAVES_MIGUE = {
  habilitado: "migue.habilitado",
  bienvenida: "migue.bienvenida",
  instrucciones: "migue.instrucciones",
} as const;
