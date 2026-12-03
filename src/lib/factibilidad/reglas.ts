// Reglas de la Circular N.º 01: documentación para solicitar la factibilidad de uso permitido.
// Módulo puro (sin UI ni red) para poder probarlo. Los textos reproducen la circular;
// no se agregan requisitos que el documento no contenga.

export type TipoSolicitud = "nueva" | "traslado" | "transferencia";
export type RelacionPropiedad = "propietario" | "inquilino" | "representante";

export interface DatosSolicitud {
  tipo: TipoSolicitud;
  relacion: RelacionPropiedad;
  /** Para propietario o representante: ¿la actividad se realiza en una propiedad alquilada? El inquilino siempre lo implica. */
  propiedadAlquilada?: boolean;
  actividad: string;
}

export interface Requisito {
  id: string;
  titulo: string;
  /** Aclaración tomada de la circular. */
  detalle?: string;
  origen: "general" | "condicional";
  /** Por qué aplica a este caso (sólo condicionales). */
  motivo?: string;
}

export const REQUISITOS_GENERALES: Requisito[] = [
  { id: "nota", titulo: "Nota por triplicado dirigida a la Directora de Planificación Urbanística", detalle: "Consigná en la nota un número de celular de contacto.", origen: "general" },
  { id: "sellado", titulo: "Sellado administrativo para presentación de nota", detalle: "Se realiza en la Dirección de Ingresos Municipales, 24 de Setiembre N.º 334 (no es la sede de Planificación Urbanística).", origen: "general" },
  { id: "dni", titulo: "Copia del DNI del titular de la propiedad", origen: "general" },
  { id: "padron", titulo: "Número de padrón municipal y/o provincial", origen: "general" },
  { id: "croquis-ubicacion", titulo: "Croquis de ubicación de la propiedad", origen: "general" },
  { id: "croquis-propiedad", titulo: "Croquis de la propiedad", detalle: "De la construcción con sus respectivas medidas y/o del terreno con medidas generales, con la denominación de los locales.", origen: "general" },
  { id: "descripcion", titulo: "Descripción de la actividad a realizar", origen: "general" },
];

const CONDICIONALES = {
  habilitacionVigente: { id: "habilitacion-vigente", titulo: "Habilitación vigente", origen: "condicional", motivo: "Porque pedís el traslado de la actividad." },
  antecedentes: { id: "antecedentes-habilitacion", titulo: "Antecedentes de habilitación", origen: "condicional", motivo: "Porque pedís la transferencia de titularidad." },
  autorizacion: { id: "autorizacion-titular", titulo: "Autorización escrita del titular para tramitar la factibilidad", origen: "condicional", motivo: "Porque el pedido no lo realiza el titular de la propiedad." },
  titulo: { id: "titulo-propiedad", titulo: "Título de propiedad", origen: "condicional", motivo: "Porque el pedido lo realiza el titular de la propiedad." },
  contrato: { id: "contrato-alquiler", titulo: "Fotocopia del contrato de alquiler", origen: "condicional", motivo: "Porque la actividad se realiza en una propiedad alquilada." },
} satisfies Record<string, Requisito>;

export const esAlquilada = (d: Pick<DatosSolicitud, "relacion" | "propiedadAlquilada">) => d.relacion === "inquilino" || d.propiedadAlquilada === true;

/** Devuelve el listado personalizado de documentación: generales + condicionales que apliquen. */
export function requisitosPara(d: DatosSolicitud): Requisito[] {
  const lista: Requisito[] = [...REQUISITOS_GENERALES];
  if (d.tipo === "traslado") lista.push(CONDICIONALES.habilitacionVigente);
  if (d.tipo === "transferencia") lista.push(CONDICIONALES.antecedentes);
  if (d.relacion === "propietario") lista.push(CONDICIONALES.titulo);
  else lista.push(CONDICIONALES.autorizacion);
  if (esAlquilada(d)) lista.push(CONDICIONALES.contrato);
  return lista;
}

export function validarSolicitud(d: Partial<DatosSolicitud>): string[] {
  const errores: string[] = [];
  if (!d.tipo) errores.push("Elegí el tipo de solicitud.");
  if (!d.relacion) errores.push("Indicá tu relación con la propiedad.");
  if (d.relacion && d.relacion !== "inquilino" && d.propiedadAlquilada === undefined) errores.push("Indicá si la propiedad está alquilada.");
  const act = (d.actividad ?? "").trim();
  if (act.length < 3) errores.push("Describí la actividad que querés realizar.");
  if (act.length > 200) errores.push("La descripción de la actividad no puede superar los 200 caracteres.");
  return errores;
}

export const porcentaje = (total: number, reunidos: number) => (total <= 0 ? 0 : Math.round((Math.min(reunidos, total) / total) * 100));

export const ETIQUETA_TIPO: Record<TipoSolicitud, string> = { nueva: "Nueva actividad", traslado: "Traslado de actividad", transferencia: "Transferencia de titularidad" };
export const ETIQUETA_RELACION: Record<RelacionPropiedad, string> = { propietario: "Propietario", inquilino: "Inquilino", representante: "Representante autorizado" };

/** Modelo orientativo de nota. La autoridad destinataria se configura desde administración. */
export function modeloNota(d: DatosSolicitud, autoridad: string): string[] {
  const caracter = { propietario: "titular de la propiedad", inquilino: "inquilino/a de la propiedad", representante: "representante autorizado/a" }[d.relacion];
  const pedido = { nueva: "para una nueva actividad", traslado: "para el traslado de la actividad", transferencia: "para la transferencia de titularidad de la actividad" }[d.tipo];
  return [
    "San Miguel de Tucumán, ____ de ______________ de 20____",
    "",
    `A la ${autoridad}`,
    "S / D",
    "",
    `Quien suscribe, ________________________________, DNI N.º ______________, en carácter de ${caracter} del inmueble ubicado en ________________________________, padrón municipal y/o provincial N.º ______________, se dirige a usted a fin de solicitar la FACTIBILIDAD DE USO PERMITIDO ${pedido} que se describe a continuación:`,
    "",
    `Actividad: ${d.actividad.trim()}`,
    "",
    "Número de celular de contacto: ______________________",
    "",
    "Se adjunta la siguiente documentación:",
    ...requisitosPara(d)
      .filter((r) => r.id !== "nota")
      .map((r) => `• ${r.titulo}.`),
    "",
    "Sin otro particular, saluda atentamente.",
    "",
    "",
    "Firma: ______________________     Aclaración: ______________________",
  ];
}
