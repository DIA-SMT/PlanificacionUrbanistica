// Guía de uso del portal: qué hay en cada sección pública y cómo se usa. Es la fuente que cita Migue
// cuando le preguntan por el portal ("¿cómo uso esta sección?", "¿dónde descargo las planillas?").
//
// JavaScript puro, sin imports (como chunks-base.mjs), para poder usarla también desde scripts.
//
// Regla: sólo funciones públicas que existen en el portal, con los rótulos tal como se ven en pantalla.
// Nada técnico interno (servidores, bases de datos, proveedores, claves, rutas de la API, panel de
// administración): tests/migue-guia.test.ts lo controla.

/**
 * @typedef {{ id: string, rutas: string[], url?: string, titulo: string, texto: string[], claves: string }} EntradaGuia
 * rutas: patrones de la ruta pública; ":x" es un segmento variable y "*" al final acepta cualquier resto.
 * Sin rutas, la entrada no es una página (buscador, Migue, acceso del personal): url indica a dónde enlaza.
 */

/** @type {EntradaGuia[]} */
export const GUIA_PORTAL = [
  {
    id: "inicio",
    rutas: ["/"],
    titulo: "Inicio del portal",
    texto: [
      "Para qué sirve: es la puerta de entrada para consultar usos del suelo, edificación y normativa de San Miguel de Tucumán.",
      "Cómo se usa: 1. Escribí en el buscador «¿Qué necesitás consultar?» una calle, un distrito, una actividad o un trámite (o tocá una sugerencia de «Probá con:»). 2. Usá los botones «Explorar mapa» y «Consultar normativa». 3. Entrá por las tres tarjetas, que son los ejes de la Dirección: Normativa según el Código («¿Se permite en mi ubicación?», mapa de distritos, edificación y factibilidades), Proyectos de gestión municipal y Asesoramiento técnico barrial. Las mismas tres pestañas están en el menú de arriba, junto con Contacto. 4. Más abajo están las preguntas frecuentes, los documentos de origen y los datos de atención presencial.",
      "Tené en cuenta: la ilustración de la ciudad es conceptual, no es un mapa.",
    ],
    claves: "inicio portada pagina principal empezar por donde empiezo que hay en el portal",
  },
  {
    id: "buscador",
    rutas: [],
    url: "/consultas",
    titulo: "Buscador general",
    texto: [
      "Para qué sirve: busca a la vez calles, distritos, actividades, ordenanzas, artículos del Código, planillas, documentos y trámites.",
      "Cómo se usa: 1. Tocá la lupa del encabezado (también está en el inicio y en Consultas). 2. Escribí al menos dos letras: busca mientras escribís y no distingue mayúsculas ni tildes. 3. Los resultados aparecen agrupados por categoría. Una actividad te lleva a la consulta «¿Se permite en mi ubicación?» con la actividad ya elegida; una calle, al nomenclador; un distrito, a su ficha; un artículo, a su texto.",
      "Tené en cuenta: si no aparece nada, revisá la escritura o probá con otra palabra.",
    ],
    claves: "buscador lupa buscar busqueda encontrar resultados categorias",
  },
  {
    id: "migue",
    rutas: [],
    url: "/consultas",
    titulo: "Migue, el asistente",
    texto: [
      "Para qué sirve: orienta sobre la normativa urbanística y sobre cómo usar el portal, respondiendo sólo con la documentación de la Dirección y mostrando la fuente.",
      "Cómo se usa: 1. Abrilo con el botón «Preguntale a Migue» del encabezado o con el botón flotante «Migue». 2. Escribí tu consulta con tus palabras (hasta 500 caracteres) y enviala con Enter. 3. Cada respuesta trae citas numeradas y la lista «Fuentes» con enlaces al documento.",
      "Tené en cuenta: no ingreses datos personales. Migue no aprueba trámites, no emite certificados ni factibilidades y no reemplaza a la Dirección.",
    ],
    claves: "migue asistente chat preguntar consultar ayuda",
  },
  {
    id: "mapa",
    rutas: ["/mapa"],
    titulo: "Mapa urbanístico",
    texto: [
      "Para qué sirve: muestra toda la ciudad en un solo plano (el plano base de octubre de 2023), pintado con un color por distrito, con los nombres de las calles y la numeración en rojo de cada cuadra. También están las láminas de distritos del Código 2017 por cuadrante y sector.",
      "Cómo se usa: 1. En «Plano de la ciudad», escribí una dirección (por ejemplo, «Av. Sáenz Peña 56»), una calle o un código de distrito en «Buscá una dirección, una calle o un distrito» y tocá «Buscar»: el plano se acerca y marca en naranja la cuadra, la calle o los rótulos del distrito. Si hay varias calles con ese nombre, «¿Era otra calle?» ofrece las demás. 2. Acercá y mové con el mouse, el dedo o las teclas + / − y las flechas. 3. Tocá cualquier zona de color: abajo aparece qué distrito es, cuántas actividades permite y cuántas con condiciones, los rubros principales y los botones «Ver las permitidas» y «Ficha del distrito». «Colores por distrito» prende o apaga los colores y «Referencias de colores» muestra qué color es cada distrito. 4. «Láminas del Código 2017» muestra las láminas originales por cuadrante y sector. 5. «Pantalla completa» agranda el visor. Debajo, los códigos de distrito abren la ficha de cada uno, y el pie del visor tiene el enlace al documento original.",
      "Tené en cuenta: el plano no tiene coordenadas geográficas: el buscador usa los rótulos del plano (calles y numeración) para llevarte a la cuadra, y el distrito sale de los polígonos y rótulos del plano 2023. Si el plano no rotula esa altura junto a la calle, marca la calle entera. Las zonas sin color son calles, el río o partes sin rótulo. Todavía no se puede ubicar un padrón; si el lugar está sobre un límite, o es para un trámite, confirmalo con la Dirección.",
    ],
    claves: "mapa planos plano lamina cuadrante sector visor zoom capas pantalla completa plano base plano de la ciudad buscar direccion altura cuadra numeracion colores tocar distrito usos permitidos",
  },
  {
    id: "distritos",
    rutas: ["/distritos"],
    titulo: "Distritos urbanísticos",
    texto: [
      "Para qué sirve: lista los distritos en que el Código divide a la ciudad, agrupados, con sus planillas.",
      "Cómo se usa: 1. Tocá la tarjeta de un distrito (código y nombre) para abrir su ficha. 2. Cada tarjeta indica si tiene planilla de usos («Con planilla de usos» o «Usos: evaluación particular») y cuántas hojas de edificación tiene. 3. Para ver dónde está cada distrito, abrí los planos de distritos en el Mapa.",
      "Tené en cuenta: la delimitación oficial de los distritos es la del Art. 19.º del Código.",
    ],
    claves: "distritos zonificacion zonas listado codigos de distrito",
  },
  {
    id: "distrito-ficha",
    rutas: ["/distritos/:codigo"],
    titulo: "Ficha de un distrito",
    texto: [
      "Para qué sirve: reúne lo que dice el Código sobre un distrito, sus usos del suelo y su edificación.",
      "Cómo se usa: 1. «Qué dice el Código» cita el artículo que lo nombra; «Leer el Art. completo» abre el texto. 2. «Usos del suelo» indica la columna de la planilla y cuenta las actividades con «*», con condición o llamada y sin símbolo; «Consultar actividades en …» abre Usos del suelo con ese distrito elegido. 3. «Edificación» enlaza a cada hoja o perfil de edificación. 4. «Ver en los planos» abre el Mapa e «Imprimir ficha» permite imprimirla o guardarla en PDF.",
      "Tené en cuenta: una celda sin símbolo no se interpreta como prohibición. Los distritos sin columna en las planillas requieren evaluación de la Dirección.",
    ],
    claves: "ficha del distrito imprimir ficha columna contadores",
  },
  {
    id: "nomenclador",
    rutas: ["/nomenclador"],
    titulo: "Nomenclador de calles",
    texto: [
      "Para qué sirve: lista las calles, pasajes y avenidas con su código, cuadrante, tramo y tipo, tal como figuran en el nomenclador del Código.",
      "Cómo se usa: 1. Escribí el nombre o el código en «Nombre o código de la calle» (sin «Av.» ni «Pje.» si no la encontrás). 2. Filtrá por «Cuadrante» y «Tipo»; «Limpiar» quita los filtros. 3. En la columna Ubicación, «Ver en el plano» abre el plano de la ciudad con esa calle marcada y «¿Qué se permite acá?» abre la consulta por ubicación con la calle elegida. 4. «Descargar listado (CSV)» baja el listado filtrado. Se muestran 50 calles y «Ver más» agrega el resto.",
      "Tené en cuenta: cada calle aparece como se dice («General Mariano de Acha») y, debajo, como la escribe el nomenclador, por apellido («Acha, General Mariano de»); se puede buscar de las dos formas. El nomenclador indica el cuadrante y el tramo, no el distrito urbanístico; una misma calle puede atravesar varios distritos.",
    ],
    claves: "nomenclador calles calle pasaje avenida codigo de calle cuadrante tramo csv descargar listado",
  },
  {
    id: "usos",
    rutas: ["/uso-del-suelo"],
    titulo: "Usos del suelo",
    texto: [
      "Para qué sirve: muestra qué actividades contemplan las planillas de usos del suelo para cada distrito, con el símbolo original y su leyenda.",
      "Cómo se usa: 1. Buscá en «Actividad, rubro o palabra clave» y, si querés, filtrá por «Categoría» y «Distrito». 2. En «Vista simple», tocá una actividad para desplegarla: verás «Qué dice la planilla en cada distrito», estacionamiento, carga y descarga, observaciones y las referencias de la hoja. Con un distrito elegido aparece el resultado para ese distrito. 3. «Matriz técnica» muestra la tabla con los símbolos originales. 4. «Recorrer las planillas hoja por hoja» abre las 63 hojas, y «¿Se permite en mi ubicación?» lleva a la consulta en tres pasos.",
      "Cómo leer los símbolos: «*» es permitido según la leyenda; un valor con llamada es condicionado; una celda vacía se muestra como «sin símbolo» y el portal no la convierte en prohibición; los distritos sin columna los evalúa la Dirección.",
      "Tené en cuenta: el resultado de esta consulta no es una factibilidad de uso.",
    ],
    claves: "usos del suelo actividades rubro categoria vista simple matriz tecnica simbolos leyenda permitido condicionado sin simbolo",
  },
  {
    id: "usos-hoja",
    rutas: ["/uso-del-suelo/hoja/:n"],
    titulo: "Hoja de la planilla de usos",
    texto: [
      "Para qué sirve: reproduce una de las 63 hojas de las planillas de usos del suelo, como en el original.",
      "Cómo se usa: 1. La tabla tiene las actividades agrupadas por rubro, una columna por distrito, estacionamiento, carga y descarga y observaciones. 2. Tocá el nombre de una actividad para verla en Usos del suelo. 3. Pasá de hoja con «Hoja anterior» y «Hoja siguiente». 4. Debajo están las referencias de la hoja y las notas y ordenanzas modificatorias.",
      "Tené en cuenta: una celda sin símbolo se muestra con un punto «·».",
    ],
    claves: "hoja planilla de usos tabla original referencias notas hoja anterior siguiente",
  },
  {
    id: "ubicacion",
    rutas: ["/uso-del-suelo/ubicacion"],
    titulo: "¿Se permite mi actividad en esta ubicación?",
    texto: [
      "Para qué sirve: lleva de la actividad a la ubicación en tres pasos y muestra qué dicen las planillas de usos para el distrito elegido.",
      "Cómo se usa: 1. «¿Qué actividad querés desarrollar?»: buscá la actividad o el rubro y elegila; verás en qué distritos figura como permitida, condicionada, sin símbolo o a evaluar por la Dirección. 2. «¿Dónde queda?»: escribí la dirección (calle y altura, por ejemplo «Av. Sáenz Peña 56») y elegí la calle; abajo aparece el plano de la ciudad pintado por distrito, con la cuadra marcada en naranja, y el distrito de esa cuadra queda elegido solo. Sin escribir la calle, también podés tocar tu zona en el plano. 3. «¿En qué distrito está?»: muestra el distrito reconocido; si no es, tocá otra zona del plano o «Cambiar distrito» para elegirlo de la lista. 4. El resultado muestra el estado, estacionamiento, carga y descarga, observaciones y botones a la ficha del distrito, la hoja de la planilla, la factibilidad y la Dirección. Si ya sabés el distrito, podés saltear el paso 2; «Cambiar actividad» y «Cambiar calle» reinician cada paso.",
      "Tené en cuenta: el plano no tiene coordenadas geográficas, así que el distrito no se calcula solo: lo leés vos en el plano, en la cuadra marcada. Una misma calle puede atravesar varios distritos: mirá la cuadra exacta.",
    ],
    claves: "se permite mi actividad ubicacion donde se permite tres pasos paso 1 paso 2 paso 3 actividad calle distrito resultado zona puedo poner",
  },
  {
    id: "edificacion",
    rutas: ["/edificacion"],
    titulo: "Indicadores de edificación",
    texto: [
      "Para qué sirve: reúne las planillas de disposiciones particulares de edificación de cada distrito, reconstruidas tal como figuran en el original.",
      "Cómo se usa: 1. Buscá el distrito en la lista por grupo: cada uno indica qué parámetros trae y enlaza a sus planillas o perfiles. 2. Para comparar, elegí «Distrito 1», «Distrito 2» y opcionalmente «Distrito 3» y tocá «Comparar». 3. «Qué significa cada parámetro» explica F.O.S., F.O.T., división parcelaria, tipología, altura, basamento, retiros, cuerpo saliente y perfil edilicio, con el texto oficial o el artículo.",
      "Tené en cuenta: las explicaciones sencillas no son texto normativo, y la calculadora de superficie edificable todavía no está disponible.",
    ],
    claves: "edificacion planillas de edificacion indicadores fos fot altura retiros parametros comparar",
  },
  {
    id: "edificacion-hoja",
    rutas: ["/edificacion/:id"],
    titulo: "Planilla o perfil de edificación",
    texto: [
      "Para qué sirve: muestra una planilla o un perfil de edificación reconstruido del original, con su hoja dentro de las 34.",
      "Cómo se usa: 1. Revisá la tabla original y, si las hay, las cotas, textos del gráfico y notas. 2. «Parámetros que trae esta planilla» explica cada uno y enlaza a su artículo. 3. Los botones de distrito llevan a su ficha, «Hojas relacionadas» a las otras hojas del mismo distrito, e «Imprimir o guardar la ficha» permite imprimirla.",
      "Tené en cuenta: si algún dato está a revisar, la página ofrece descargar el documento original para confirmarlo.",
    ],
    claves: "planilla de edificacion perfil edilicio hoja tabla imprimir",
  },
  {
    id: "comparar",
    rutas: ["/edificacion/comparar"],
    titulo: "Comparar distritos",
    texto: [
      "Para qué sirve: muestra lado a lado qué parámetros de edificación trae la planilla de cada distrito, hasta tres.",
      "Cómo se usa: 1. La tabla indica, por parámetro, si «Figura en la planilla» o «No figura en la planilla»; el encabezado de cada columna abre la ficha del distrito. 2. Debajo están las planillas originales completas. 3. «Elegir otros distritos» vuelve a elegir.",
      "Tené en cuenta: los valores se leen en las planillas originales; el portal no los resume para no alterar notas ni excepciones. Hacen falta al menos dos distritos.",
    ],
    claves: "comparar comparador distritos lado a lado",
  },
  {
    id: "normativa",
    rutas: ["/normativa"],
    titulo: "Biblioteca normativa",
    texto: [
      "Para qué sirve: reúne el Código de Planeamiento Urbano, sus ordenanzas anexas y los documentos originales, con búsqueda en el texto completo.",
      "Cómo se usa: 1. Escribí en «Buscar en el texto», elegí «Tipo» (artículos, ordenanzas o documentos) y «Capítulo», y tocá «Buscar»; «Limpiar búsqueda» vuelve al inicio. 2. Si lo que buscás es una actividad, aparece el botón «Consultar por ubicación». 3. «Abrir el índice» lleva al índice del Código por capítulos. 4. Más abajo están las ordenanzas anexas y los documentos originales, cada uno con «Ver ficha» y «Descargar».",
      "Tené en cuenta: que un texto no aparezca en la búsqueda no significa que no esté regulado.",
    ],
    claves: "normativa biblioteca buscar en el texto ordenanzas documentos descargar codigo",
  },
  {
    id: "codigo",
    rutas: ["/normativa/codigo"],
    titulo: "Índice del Código de Planeamiento Urbano",
    texto: [
      "Para qué sirve: muestra el índice por capítulos y artículos del Código (Ordenanza N.º 2648/98).",
      "Cómo se usa: 1. Usá la columna «Capítulos» para saltar a cada capítulo o al anexo de ordenanzas. 2. Tocá un artículo para leer su texto. 3. «Documento original» descarga el archivo completo.",
    ],
    claves: "indice del codigo capitulos articulos codigo de planeamiento urbano",
  },
  {
    id: "articulo",
    rutas: ["/normativa/codigo/:articulo"],
    titulo: "Artículo del Código",
    texto: [
      "Para qué sirve: muestra el texto oficial digitalizado de un artículo, con sus tablas y esquemas cuando existen.",
      "Cómo se usa: 1. Pasá al artículo anterior o siguiente, o volvé al «Índice». 2. «Imprimir» permite imprimirlo. 3. La fuente indica la diapositiva del documento original.",
      "Tené en cuenta: si el original tiene gráficos que no se pudieron reproducir, la página ofrece descargar el documento original.",
    ],
    claves: "articulo texto oficial imprimir anterior siguiente",
  },
  {
    id: "ordenanza",
    rutas: ["/normativa/ordenanzas/:id"],
    titulo: "Ordenanza anexa",
    texto: [
      "Para qué sirve: muestra el texto oficial digitalizado de una ordenanza del anexo del Código.",
      "Cómo se usa: leé el texto, usá «Imprimir» si lo necesitás en papel y consultá la fuente con su diapositiva.",
    ],
    claves: "ordenanza anexa texto",
  },
  {
    id: "documento",
    rutas: ["/normativa/documentos/:id"],
    titulo: "Ficha de un documento original",
    texto: [
      "Para qué sirve: presenta un documento original de la Dirección (el Código, el plano base o la Circular N.º 01) con su versión y su descarga.",
      "Cómo se usa: 1. «Descargar original» baja el archivo. 2. El plano base se ve dentro de la página y la circular muestra su texto con los requisitos; el Código hay que descargarlo. 3. «En el portal» enlaza a las secciones donde ese documento está digitalizado.",
      "Tené en cuenta: el teléfono y el correo que figuran en la circular no están actualizados: usá los de Atención y contacto.",
    ],
    claves: "documento original ficha descargar original plano base circular",
  },
  {
    id: "tramites",
    rutas: ["/tramites"],
    titulo: "Factibilidades",
    texto: [
      "Para qué sirve: reúne las factibilidades del eje «Normativa según el Código»: la de habilitación de una actividad comercial y la de proyectos.",
      "Cómo se usa: 1. La tarjeta «Factibilidad de habilitación de una actividad comercial» resume el trámite en tres pasos; «Armar mi listado» abre el asistente. 2. «Factibilidad de proyectos» todavía está pendiente de carga por la Dirección. 3. Abajo están los datos de atención presencial. El texto original de la Circular N.º 01 está en Normativa.",
      "Tené en cuenta: los trámites se presentan en forma presencial; el portal no inicia expedientes ni emite certificados.",
    ],
    claves: "tramites factibilidades factibilidad habilitacion proyectos tramite presencial",
  },
  {
    id: "factibilidad",
    rutas: ["/tramites/factibilidad-comercial"],
    titulo: "Asistente de factibilidad de uso permitido",
    texto: [
      "Para qué sirve: arma, según tu caso, el listado de documentación para pedir la factibilidad de uso permitido de una actividad comercial (Circular N.º 01). No cargás documentos: todo queda en tu dispositivo.",
      "Cómo se usa: 1. «Tipo de solicitud»: nueva actividad, traslado o transferencia de titularidad. 2. «Relación con la propiedad»: propietario, inquilino o representante autorizado. 3. «Actividad»: describila brevemente, sin datos personales. 4. «Tu documentación»: marcá lo que ya reuniste. Desde ahí podés «Descargar checklist (PDF)», bajar el «Modelo de nota», o «Imprimir». «Empezar de nuevo» borra lo marcado.",
      "Tené en cuenta: el asistente no inicia el trámite ni confirma la factibilidad; la solicitud se presenta en la Dirección. El sellado se paga en la Dirección de Ingresos Municipales, que no es la sede de la Dirección de Planificación Urbanística.",
    ],
    claves: "asistente factibilidad checklist listado de documentacion modelo de nota comercio habilitacion pasos",
  },
  {
    id: "consultas",
    rutas: ["/consultas"],
    titulo: "Consultas y preguntas frecuentes",
    texto: [
      "Para qué sirve: reúne el buscador general, las preguntas frecuentes y el acceso a Migue.",
      "Cómo se usa: 1. Buscá en todo el portal con el buscador. 2. Desplegá una pregunta de «Lo que más nos consultan» para leer la respuesta y su fuente. 3. «Abrir el asistente» abre a Migue.",
    ],
    claves: "consultas preguntas frecuentes",
  },
  {
    id: "institucional",
    rutas: ["/institucional"],
    titulo: "La Dirección",
    texto: [
      "Para qué sirve: presenta a la Dirección de Planificación Urbanística y explica de dónde sale la información del portal.",
      "Cómo se usa: revisá «La norma que aplica», las cifras de lo digitalizado y las fichas de los tres documentos de origen.",
      "Tené en cuenta: la misión y funciones todavía están pendientes de carga.",
    ],
    claves: "la direccion institucional de donde sale la informacion fuentes datos",
  },
  {
    id: "asesoramiento-barrial",
    rutas: ["/asesoramiento-barrial"],
    titulo: "Asesoramiento técnico barrial",
    texto: [
      "Para qué sirve: es uno de los tres ejes del portal. Presenta lo que la Dirección propone sumar y que todavía no está vigente: la consulta técnica barrial y el soporte técnico al profesional y al vecino.",
      "Cómo se usa: 1. Cada propuesta lleva la etiqueta «Propuesta · todavía no vigente». 2. El soporte técnico tendría dos modalidades: digital para profesionales y personal para vecinos, pensada para quienes no usan la web. 3. Mientras tanto, «Preguntarle a Migue» abre el asistente y «Atención y contacto» muestra cómo llegar a la Dirección.",
      "Tené en cuenta: estas propuestas todavía no se pueden pedir; cuando se aprueben, la página va a explicar cómo hacerlo.",
    ],
    claves: "asesoramiento tecnico barrial propuestas consulta tecnica barrial barrio soporte tecnico profesional vecino no vigente",
  },
  {
    id: "proyectos",
    rutas: ["/proyectos"],
    titulo: "Proyectos de gestión municipal",
    texto: [
      "Para qué sirve: es uno de los tres ejes del portal. Agrupa los proyectos de la Dirección en cuatro categorías: plazas, proyectos urbanos, edificios y proyectos participativos.",
      "Cómo se usa: cada categoría tiene su tarjeta. Por ahora todas dicen «Pendiente de carga por la Dirección»; para consultar por un proyecto, «acercate a la Dirección» lleva a Atención y contacto.",
      "Tené en cuenta: todavía no hay proyectos cargados.",
    ],
    claves: "proyectos gestion municipal plazas proyectos urbanos edificios participativos",
  },
  {
    id: "factibilidad-proyectos",
    rutas: ["/tramites/factibilidad-proyectos"],
    titulo: "Factibilidad de proyectos",
    texto: [
      "Para qué sirve: es la página de la factibilidad de proyectos, dentro de Factibilidades.",
      "Cómo se usa: mientras la Dirección no cargue los requisitos, la página ofrece «Ver el distrito en el mapa», «Indicadores de edificación» y «Usos del suelo» para revisar qué permite el Código en un terreno.",
      "Tené en cuenta: la documentación de este trámite está pendiente de carga por la Dirección.",
    ],
    claves: "factibilidad de proyectos proyecto obra construir terreno",
  },
  {
    id: "contacto",
    rutas: ["/contacto"],
    titulo: "Atención y contacto",
    texto: [
      "Para qué sirve: reúne la atención presencial y los datos de contacto de la Dirección.",
      "Cómo se usa: 1. La tarjeta de atención muestra días, dirección, horarios, teléfono y correo, con los botones «Escribir un correo» y «Cómo llegar». 2. «Cómo llegar» muestra la dirección y un mapa. 3. «Antes de acercarte» recuerda qué llevar y dónde se paga el sellado.",
      "Tené en cuenta: el portal no gestiona turnos.",
    ],
    claves: "contacto atencion como llegar mapa correo telefono antes de acercarte",
  },
  {
    id: "acceso-personal",
    rutas: [],
    url: "/",
    titulo: "Acceso del personal",
    texto: [
      "Para qué sirve: el enlace «Acceso del personal», al pie de página, es el ingreso del personal de la Dirección que tiene una cuenta asignada. El público no lo necesita para consultar el portal.",
      "Tené en cuenta: las cuentas las asigna quien administra el portal en la Dirección; si sos parte del personal y no podés ingresar, pedile ayuda a esa persona.",
    ],
    claves: "acceso del personal ingreso personal cuenta",
  },
];

const FUENTE = { documento: "Guía de uso del portal", version: "Versión vigente del portal" };

/** Ruta enlazable de un patrón: "/distritos/:codigo" → "/distritos". */
const urlDe = (/** @type {string} */ patron) => patron.replace(/\/[:*][^/]*$/, "") || "/";

/** Fragmentos citables de la guía, uno por sección. */
export function chunksGuia() {
  return GUIA_PORTAL.map((e) => ({
    ref: `guia-${e.id}`,
    titulo: `Guía del portal — ${e.titulo}`,
    contenido: [...e.texto, `Palabras clave: ${e.claves}.`].join("\n"),
    tipo: "guia",
    url: e.url ?? urlDe(e.rutas[0] ?? "/"),
    fuente: { ...FUENTE, ubicacion: e.titulo },
  }));
}

/** @param {string} patron @param {string} ruta */
function coincideRuta(patron, ruta) {
  const p = patron.split("/").filter(Boolean);
  const r = ruta.split("/").filter(Boolean);
  if (p.at(-1) === "*") return r.length >= p.length - 1 && p.slice(0, -1).every((s, i) => s.startsWith(":") || s === r[i]);
  return p.length === r.length && p.every((s, i) => s.startsWith(":") || s === r[i]);
}

/**
 * Entrada de la guía para una ruta pública (sin query ni ancla). Gana la ruta más específica.
 * @param {string} ruta
 * @returns {EntradaGuia | undefined}
 */
export function entradaDeRuta(ruta) {
  const limpia = String(ruta).split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  let mejor;
  let largo = -1;
  for (const e of GUIA_PORTAL)
    for (const patron of e.rutas) {
      if (!coincideRuta(patron, limpia)) continue;
      // Más segmentos fijos = más específica.
      const fijos = patron.split("/").filter((s) => s && !s.startsWith(":") && s !== "*").length;
      if (fijos > largo) {
        mejor = e;
        largo = fijos;
      }
    }
  return mejor;
}
