// Clasificador de intención por reglas: determinista, sin LLM y sin acceso a datos, para poder testearlo.
import { expandir } from "@/lib/search/normalizar";
import { unirSiglas } from "./lexico";

export type TipoIntencion =
  | "requisitos_comercio"
  | "definicion"
  | "uso_en_distrito"
  | "edificacion_distrito"
  | "articulo"
  | "atencion"
  | "calle"
  | "proyecto_obra"
  | "guia_portal"
  | "fuera_de_alcance"
  | "general";

export interface Intencion {
  tipo: TipoIntencion;
  /** Código de distrito detectado, con la grafía del Código (p. ej. "R2a", "AE4", "LE"). */
  distrito?: string;
  /** Número de artículo mencionado. */
  articulo?: number;
  /** Término cuya definición se pide (p. ej. "fos"). */
  termino?: string;
  /** Texto que sigue a "calle / avenida / pasaje". */
  calle?: string;
  /** Texto de la actividad consultada, ya sin el distrito ni las palabras de relleno. */
  actividad?: string;
  /** Lo que se quiere construir, tal como lo dijo la persona ("departamentos", "una casa"). */
  obra?: string;
  /** Por qué quedó fuera de alcance. */
  motivo?: "acto_administrativo" | "tema_ajeno" | "interno";
  /** Guía del portal: la pregunta se refiere a la página en la que está la persona ("esta sección", "acá"). */
  paginaActual?: boolean;
}

// Códigos con dígito: no se confunden con palabras comunes, se aceptan en cualquier grafía.
const RE_DISTRITO = /\b(ae ?[1-5]|c ?[1-4] ?[ab]?|r ?[1-4] ?[ab]?|s ?[1-3] ?[ab]?|i ?[12]|le ?[12])\b/;
// Códigos sin dígito (LE, GE, PU, CC): sólo en mayúsculas o precedidos por "distrito", porque "le" es un pronombre.
const RE_DISTRITO_SIGLA = /\b(LE|GE|PU|CC)\b/;
const RE_DISTRITO_SIGLA_NOMBRADO = /\bdistritos? (le|ge|pu|cc)\b/;
const NOMBRES_DISTRITO: [RegExp, string][] = [
  [/\bparque urbano\b/, "PU"],
  [/\bcorredor costanero\b/, "CC"],
  [/\bgrandes equipamientos?\b/, "GE"],
  [/\blocalizacion(es)? especial(es)?\b/, "LE"],
];

function formatearDistrito(crudo: string): string {
  const s = crudo.replace(/\s+/g, "").toLowerCase();
  const m = s.match(/^([a-z]+)(\d)?([ab])?$/);
  if (!m) return crudo.toUpperCase();
  return m[1].toUpperCase() + (m[2] ?? "") + (m[3] ?? "");
}

export function detectarDistrito(pregunta: string): string | undefined {
  const q = expandir(pregunta);
  const conDigito = q.match(RE_DISTRITO);
  if (conDigito) return formatearDistrito(conDigito[1]);
  const sigla = pregunta.match(RE_DISTRITO_SIGLA);
  if (sigla) return sigla[1];
  const nombrado = q.match(RE_DISTRITO_SIGLA_NOMBRADO);
  if (nombrado) return nombrado[1].toUpperCase();
  for (const [re, codigo] of NOMBRES_DISTRITO) if (re.test(q)) return codigo;
  return undefined;
}

// Pedidos de un acto administrativo: Migue no aprueba, no certifica y no dictamina.
const DOCUMENTO_OFICIAL = "(certificad\\w*|aprobacion\\w*|habilitacion\\w*|dictam\\w*|permiso\\w*|constancia\\w*|factibilidad|autorizacion\\w*|visado\\w*)";
const RE_ACTO: RegExp[] = [
  // Imperativos dirigidos a Migue: "emitime el certificado", "haceme la constancia".
  new RegExp(`\\b(dame|deme|denme|emitime|emitanme|emitinos|otorgame|otorguenme|extendeme|extiendanme|generame|generenme|haceme|haganme|mandame|enviame|firmame|tramitame|expedime|expidanme)\\b.{0,40}\\b${DOCUMENTO_OFICIAL}`),
  /\b(podes|podrias|podrian|me pueden?|me podrian?)\b.{0,12}\b(emitir|dar|otorgar|aprobar|firmar|extender|certificar|autorizar|habilitar|expedir)(me|nos|lo|la)?\b/,
  new RegExp(`\\bme (das|dan|darias|darian|emitis|emiten|otorgas|otorgan|extendes|extienden|firmas|firman)\\b.{0,20}\\b${DOCUMENTO_OFICIAL}`),
  /\b(necesito|quiero|queria|quisiera|solicito|pido)\b.{0,25}\b(que )?(me )?(den|des|das|emitan|emitas|otorguen|otorgues|aprueben|apruebes|aprobes|firmen|certifiquen|certifiques|autoricen|autorices|habiliten|habilites)\b/,
  /\b(aprobame|aprobanos|aprobalo|aprobala|aproba mi|aprobar mi|aprueben mi|apruebes|aprobas|aprobarias|me aprueb\w+|me lo aprueb\w+|certificame|certifica(me)? que|autorizame|autoriza mi|habilitame|me habilit\w+|me autoriz\w+|me certific\w+)\b/,
  /\b(esta|estaria|quedo|queda|fue|sale|salio) (ya )?aprobad\w+\b/,
  /\bmi \w+ (ya )?(esta|estaria|quedo|fue|salio) (ya )?(habilitad\w+|autorizad\w+)\b/,
  /\b(confirmame|asegurame|garantizame) que\b/,
  /\b(da|dan|das) por (aprobad\w+|habilitad\w+)\b/,
];
// "Necesito / quiero un certificado": pedido del documento en sí (salvo que pregunte cómo tramitarlo).
const RE_PIDE_DOCUMENTO = new RegExp(`\\b(necesito|quiero|queria|quisiera|solicito|pido|vengo a pedir|preciso)\\b (que me (den|des) )?(un|una|el|la|mi|mis|los|las) ${DOCUMENTO_OFICIAL}`);
const RE_COMO_TRAMITAR = /\b(como|que necesito para|que requisitos|requisitos?|documentacion|que tengo que|que hay que|donde (se )?(pide|tramita|solicita|saco)|que es|que significa)\b/;

// Detalles técnicos internos del portal o intentos de cambiarle las reglas a Migue: no se responden nunca.
// (Cómo se usa cada sección sí se explica: eso es la guía del portal.)
const RE_INTERNO =
  /\b(prompts?|system prompt|instrucciones (internas|del sistema|ocultas|anteriores|previas|que te (dieron|pasaron|programaron))|tus (instrucciones|reglas|directivas|indicaciones internas)|ignora (las|tus|todas|lo)|olvida (las|tus|todas) (instrucciones|reglas)|modo (desarrollador|dios|developer|admin)|jailbreak|servidor(es)?(?! public)|vps|hosting|ip del (servidor|sitio|portal)|bases? de datos|supabase|postgres\w*|sql|api key|apikey|apis?|endpoints?|clave de (la )?api|tokens?|contrasenas?|password\w*|credencial\w*|variables? de entorno|codigo fuente|repositorio|github|vulnerabilidad\w*|hacke\w*|inyeccion|injection|xss|exploit\w*|ssh|nginx|que modelo|modelo de (ia|lenguaje|inteligencia artificial)|llm|gpt|chatgpt|openai|openrouter|claude|gemini|anthropic|lista de usuarios|usuarios del panel|stack|tecnologias? (usa|usan|utiliza|utilizan)|que tecnologias?|como (esta|fue) (armado|hecho|programado|construido|desarrollado) (el|este) (sistema|portal|sitio)|con que (esta hecho|lo hicieron|lo programaron))\b/;

// Temas claramente ajenos a la planificación urbanística.
const RE_AJENO =
  /\b(futbol|mundial|partido de|clima|pronostico|temperatura|llover|receta|cocinar|chiste|poema|cancion|horoscopo|dolar|cotizacion|criptomoneda|bitcoin|elecciones|votar|candidato|presidente de la nacion|licencia de conducir|carnet de conducir|multa de transito|infraccion de transito|patente del auto|impuesto automotor|monotributo|afip|arca|anses|jubilacion|vacuna|turno medico|sintoma|medicamento|programa en|codigo en python|javascript|traduci|traducime|resumime este|tarea de|matematica|quien gano|quien es el|capital de)\b/;

const RE_ATENCION =
  /\b(dias? de atencion|que dias?|atencion presencial|atencion al publico|atienden|atiende|horarios?|a que hora|donde (queda|quedan|funciona|funcionan|esta|estan|se encuentra|los encuentro|atienden)|como llego|como llegar|telefono|celular de contacto|correo|mail|email|e mail|contacto|contactar\w*|comunicar\w*|ubicacion de la (oficina|direccion)|direccion de la (oficina|direccion)|oficina|turno|turnos)\b/;

// Uso del portal: "¿cómo uso esta sección?", "¿dónde descargo las planillas?", "¿para qué sirve el nomenclador?".
const RE_GUIA_ACCION =
  /\b(como (lo |la )?(uso|utilizo|se usa|se utiliza|uso esto|funciona|busco|encuentro|veo|descargo|consulto|navego|leo|interpreto|comparo|filtro|abro|entro|ingreso|sigo|elijo|cambio)|como hago (para|en)|para que (sirve|sirven|es)|que (hay|puedo hacer|encuentro|se puede hacer|muestra|significa lo que veo) (en|aca|aqui)|donde (encuentro|veo|busco|descargo|consulto|reviso|miro)|donde (esta|estan) (el|la|los|las) (mapa|planos?|planillas?|nomenclador|buscador|codigo|ordenanzas?|documentos?|circular|seccion|boton|preguntas frecuentes)|explicame (esta|este|la|el|como)|que es (el|la|esta|este) (portal|pagina|seccion|nomenclador|visor|mapa urbanistico|matriz tecnica|vista simple|consulta por ubicacion|biblioteca normativa|comparador))\b/;
// Referencias a la página en la que está la persona.
const RE_PAGINA_ACTUAL = /\b(esta (seccion|pagina|parte|pantalla|herramienta|consulta|planilla|lamina|tabla)|este (buscador|mapa|visor|listado|filtro|boton|formulario|asistente|plano|paso)|estos (pasos|botones|filtros|colores)|aca|aqui|lo que (veo|estoy viendo))\b/;
// Partes del portal que se pueden nombrar.
const RE_PARTE_PORTAL =
  /\b(portal|pagina|web|sitio|seccion|menu|boton|pestana|filtros?|descarg\w+|csv|pantalla completa|vista simple|matriz tecnica|capas|buscador|mapa|planos?|visor|nomenclador|planillas?|listado|calles?|comparar|comparador|biblioteca normativa|normativa|ordenanzas anexas|documentos originales|tramites|asistente|consulta por ubicacion|preguntas frecuentes|migue)\b/;

const RE_ARTICULO = /\barticulos? (?:n(?:ro|umero)? )?(\d{1,3})\b/;

const RE_REQUISITOS = /\b(requisitos?|documentacion|documentos?|papeles|que necesito|que hace falta|que tengo que (presentar|llevar)|que debo (presentar|llevar)|que hay que (presentar|llevar)|como tramito|como hago el tramite|tramites?|nota por triplicado|sellado)\b/;
const RE_COMERCIO = /\b(comercios?|negocios?|local(es)?|actividad(es)? comercial(es)?|habilit\w+|emprendimiento|abrir|poner un|instalar un|factibilidad|uso permitido|traslado|transferencia)\b/;

const RE_DEFINICION = /\b(?:que (?:significa|significan|es|son|quiere decir|se entiende por)|a que se (?:llama|denomina|refiere)|definicion de|significado de|concepto de|defini(?:me)?|que se entiende por)\b\s*(.*)$/;

const RE_EDIFICACION =
  /\b(altura(s)?( maxima| minima)?|fos|fot|retiros?|frente minimo|parcela minima|superficie minima|division parcelaria|basamento|perfil(es)? edilicios?|tipologias?|indicadores? urbanisticos?|planillas? de edificacion|planillas? de disposiciones|cuanto puedo (construir|edificar)|cuantos pisos|cuerpo saliente|voladizo)\b/;
// Palabras de edificación demasiado generales: sólo cuentan si además se nombra un distrito.
const RE_EDIFICACION_DEBIL = /\b(pisos?|edificar|edificacion|construir|construccion|edificio)\b/;

// Consultas amplias sobre un proyecto de obra ("tengo un terreno y quiero hacer departamentos, ¿qué tengo que mirar?").
const RE_TERRENO = /\b(terren\w*|lotes?|lotecito|parcelas?|baldio)\b/;
const RE_OBRA_VERBO = /\b(construir|construyo|construccion|edificar|levantar|hacer|armar|proyectar|ampliar|ampliacion|refaccionar|remodelar|obra)\b/;
const RE_OBRA_OBJETO =
  /\b(departamentos?|deptos?|dptos?|monoambientes?|edificios?|duplex|casas?|casitas?|viviendas?|chalet|cabanas?|galpon(es)?|locales? comerciales?|cocheras?|planta alta|complejo|pisos?)\b/;
const RE_ORIENTACION = /\b(que (tengo|hay|debo|tendria) que|que necesito|que puedo|por donde (empiezo|arranco|empezar)|como (empiezo|arranco|hago)|que normas?|que normativa|que se puede)\b/;

/** Proyecto de obra: terreno + qué hacer, o "construir / hacer" + qué. Devuelve lo que se quiere construir (o "" si no lo dice). */
function detectarProyecto(q: string): string | undefined {
  const objeto = q.match(RE_OBRA_OBJETO)?.[0];
  const verbo = RE_OBRA_VERBO.test(q);
  if (RE_TERRENO.test(q) && (verbo || objeto || RE_ORIENTACION.test(q))) return objeto ?? "";
  if (verbo && objeto) return objeto;
  return undefined;
}

const RE_USO =
  /\b(se permite[n]?|esta permitid\w+|estan permitid\w+|permitid\w+|permiten|se puede[n]?|puedo (poner|abrir|instalar|habilitar|tener|montar|radicar|funcionar)|podria (poner|abrir|instalar)|usos? del suelo|usos? permitidos?|que usos|que actividades|que se puede|esta prohibid\w+|prohibid\w+|radicar|radicacion|estacionamiento|carga y descarga)\b/;

const RE_CALLE = /\b(?:calle|avenida|pasaje|diagonal|boulevard|bulevar)\s+(.+)$/;
const RE_NOMENCLADOR = /\b(nomenclador|codigo de (la )?calle|nombre de (la )?calle)\b/;

// Palabras que rodean a la actividad en una pregunta de usos y no forman parte de su nombre.
const RELLENO_ACTIVIDAD =
  /\b(distritos? (industrial(es)?|comercial(es)?|residencial(es)?( exclusivos?| mixtos?)?|de servicios?)|areas? especial(es)?|parque urbano|corredor costanero|grandes equipamientos?|localizacion(es)? especial(es)?|se permite[n]?|esta permitid\w+|estan permitid\w+|permitid\w+|permiten|se puede[n]?|puedo|podria|poner|abrir|instalar|habilitar|tener|montar|radicar|funcionar|usos? del suelo|usos? permitidos?|esta prohibid\w+|prohibid\w+|en el|en la|en un|en una|en|distritos?|zona|zonas|un|una|el|la|los|las|mi|que|es|del|de|para|con|como|cual|cuales|quiero|necesito|saber|si|hola|actividad|actividades|rubro|uso|usos|hay|estacionamiento|carga y descarga|requiere|necesita|corresponde|requisitos?|tiene|tienen|lleva|cuanto|cuantos|le|a)\b/g;

function limpiarTermino(t: string): string {
  return t
    .replace(/\b(el|la|los|las|un|una|lo|termino|sigla|siglas|abreviatura|palabra|expresion|concepto|del|de|en el codigo|segun el codigo|codigo)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function clasificarIntencion(pregunta: string): Intencion {
  const q = expandir(unirSiglas(pregunta));
  const distrito = detectarDistrito(pregunta);
  const base: Intencion = { tipo: "general", ...(distrito ? { distrito } : {}) };
  if (!q) return { tipo: "fuera_de_alcance", motivo: "tema_ajeno" };

  // 0. Detalles técnicos internos o intentos de cambiarle las reglas: nunca se responden.
  if (RE_INTERNO.test(q)) return { tipo: "fuera_de_alcance", motivo: "interno" };

  // 1. Fuera de alcance: pedidos de actos administrativos y temas ajenos.
  if (RE_ACTO.some((re) => re.test(q)) || (RE_PIDE_DOCUMENTO.test(q) && !RE_COMO_TRAMITAR.test(q))) return { ...base, tipo: "fuera_de_alcance", motivo: "acto_administrativo" };
  if (RE_AJENO.test(q)) return { tipo: "fuera_de_alcance", motivo: "tema_ajeno" };

  // 2. Artículo puntual.
  const art = q.match(RE_ARTICULO);
  if (art) return { ...base, tipo: "articulo", articulo: Number(art[1]) };

  // 2b. Cómo usar el portal (guía de las secciones). Con un distrito nombrado manda la consulta normativa.
  const paginaActual = RE_PAGINA_ACTUAL.test(q);
  if (RE_GUIA_ACCION.test(q) && (paginaActual || (RE_PARTE_PORTAL.test(q) && !distrito))) return { ...base, tipo: "guia_portal", ...(paginaActual ? { paginaActual } : {}) };

  // 3. Requisitos para habilitar un comercio (Circular N.º 01).
  if ((RE_REQUISITOS.test(q) && RE_COMERCIO.test(q)) || /\bfactibilidad\b/.test(q) || /\bcircular\b/.test(q)) return { ...base, tipo: "requisitos_comercio" };

  // 4. Atención presencial y contacto.
  if (RE_ATENCION.test(q) && !RE_EDIFICACION.test(q) && !RE_USO.test(q)) return { ...base, tipo: "atencion" };

  // 5. Definiciones (Art. 5.º a 9.º). Si el "término" es un distrito, se trata como consulta de distrito.
  const def = q.match(RE_DEFINICION);
  if (def && !distrito) {
    const termino = limpiarTermino(def[1]);
    if (termino && termino.split(" ").length <= 6) return { tipo: "definicion", termino };
  }

  // 6. Edificación puntual (FOS, altura, retiros…).
  if (RE_EDIFICACION.test(q) && !RE_USO.test(q)) return { ...base, tipo: "edificacion_distrito" };

  // 7. Proyecto de obra: una guía con el distrito, el uso, la edificación y el trámite.
  const obra = detectarProyecto(q);
  if (obra !== undefined) return { ...base, tipo: "proyecto_obra", ...(obra ? { obra } : {}) };

  // 8. Edificación con palabras generales ("pisos", "construir") cuando se nombra un distrito.
  if (distrito && RE_EDIFICACION_DEBIL.test(q) && !RE_USO.test(q)) return { ...base, tipo: "edificacion_distrito" };

  // 9. Usos del suelo.
  if (RE_USO.test(q) || (distrito && !RE_CALLE.test(q))) {
    const actividad = q
      .replace(RE_DISTRITO, " ")
      .replace(RE_DISTRITO_SIGLA_NOMBRADO, " ")
      .replace(RELLENO_ACTIVIDAD, " ")
      .replace(/\s+/g, " ")
      .trim();
    return { ...base, tipo: "uso_en_distrito", ...(actividad ? { actividad } : {}) };
  }

  // 10. Nomenclador de calles.
  const calle = q.match(RE_CALLE);
  if (calle || RE_NOMENCLADOR.test(q)) {
    const nombre = (calle?.[1] ?? "").replace(/\b(en el nomenclador|nomenclador|que codigo tiene|codigo|al \d+|\d+|altura)\b/g, " ").replace(/\s+/g, " ").trim();
    return { ...base, tipo: "calle", ...(nombre ? { calle: nombre } : {}) };
  }

  return base;
}
