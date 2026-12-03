// Preguntas frecuentes iniciales. Cada respuesta se apoya en un documento entregado por la Dirección
// (se indica la fuente). Desde administración se pueden agregar, editar o despublicar.
export interface Faq {
  id: string;
  pregunta: string;
  respuesta: string;
  fuente: string;
  enlace?: { href: string; label: string };
}

export const FAQ_INICIALES: Faq[] = [
  {
    id: "documentacion-comercio",
    pregunta: "¿Qué documentación necesito para pedir la factibilidad de uso de un comercio?",
    respuesta: "La Circular N.º 01 pide: nota por triplicado dirigida a la Directora de Planificación Urbanística (con un celular de contacto), sellado administrativo, copia del DNI del titular de la propiedad, número de padrón municipal y/o provincial, croquis de ubicación, croquis de la propiedad con medidas y denominación de locales, y la descripción de la actividad. Según el caso se suman otros documentos (habilitación vigente, antecedentes, autorización del titular, título de propiedad o contrato de alquiler).",
    fuente: "Circular N.º 01",
    enlace: { href: "/tramites/factibilidad-comercial", label: "Armá tu listado paso a paso" },
  },
  {
    id: "factibilidad-vs-habilitacion",
    pregunta: "¿La factibilidad de uso es lo mismo que la habilitación comercial?",
    respuesta: "No. La factibilidad de uso permitido es una evaluación urbanística previa que se solicita para la habilitación de una actividad comercial. No reemplaza la habilitación ni la otorga.",
    fuente: "Circular N.º 01",
  },
  {
    id: "sellado",
    pregunta: "¿Dónde se paga el sellado administrativo?",
    respuesta: "Según la Circular N.º 01, el sellado para la presentación de la nota se realiza en la Dirección de Ingresos Municipales, 24 de Setiembre N.º 334. Esa dirección no es la sede de Planificación Urbanística.",
    fuente: "Circular N.º 01",
  },
  {
    id: "dias-atencion",
    pregunta: "¿Qué días atienden consultas presenciales?",
    respuesta: "Las consultas presenciales se atienden los martes y viernes. La Dirección funciona en la zona del Bajo de San Miguel de Tucumán; la dirección exacta y los horarios se publicarán cuando estén confirmados.",
    fuente: "Dirección de Planificación Urbanística",
    enlace: { href: "/contacto", label: "Ver atención y contacto" },
  },
  {
    id: "donde-usos",
    pregunta: "¿Cómo sé si una actividad está contemplada en un distrito?",
    respuesta: "Las Planillas de Usos del Suelo (63 hojas del Código de Planeamiento Urbano) indican, para cada actividad, qué figura en cada distrito, además de los requerimientos de estacionamiento y de carga y descarga. Podés buscar por actividad, rubro o distrito. El resultado es orientativo: la evaluación la hace la Dirección.",
    fuente: "Código de Planeamiento Urbano, Art. 20.º y planillas de usos",
    enlace: { href: "/uso-del-suelo", label: "Consultar usos del suelo" },
  },
  {
    id: "donde-edificacion",
    pregunta: "¿Dónde consulto las planillas de edificación?",
    respuesta: "Cada distrito tiene su planilla de disposiciones particulares relativas a la edificación (división parcelaria, tipologías, alturas, retiros, perfiles). Están digitalizadas por distrito y podés comparar hasta tres.",
    fuente: "Código de Planeamiento Urbano, Art. 36.º y planillas de edificación",
    enlace: { href: "/edificacion", label: "Ver planillas de edificación" },
  },
  {
    id: "vigencia",
    pregunta: "¿La normativa publicada acá es la vigente?",
    respuesta: "El portal publica el Código de Planeamiento Urbano (Ordenanza N.º 2648/98) según el texto ordenado a mayo de 2014 incluido en la presentación identificada como 2017. La Dirección está validando el contenido digitalizado; hasta entonces cada ficha se muestra como “pendiente de validación”. Ante cualquier duda, consultá a la Dirección.",
    fuente: "Portal de Planificación Urbanística",
    enlace: { href: "/normativa", label: "Ir a la biblioteca normativa" },
  },
];
