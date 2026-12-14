// Recuperación de registros estructurados según la intención. Cada registro trae:
//  - `contenido`: el dato tal como figura en la fuente (lo que se le pasa al LLM como fragmento), y
//  - `resumen`: una redacción de plantilla, determinista, para el modo extractivo.
// Acá no se interpreta ni se completa nada: se transcribe el valor original y la leyenda de la hoja.
import "server-only";
import { calles, circular, codigo, distritos, getArticulo, getDistrito, hojasEdificacion, usos } from "@/lib/data";
import type { Actividad, ColumnaUso, Distrito } from "@/lib/data/types";
import type { InfoInstitucional } from "@/lib/config/institucional";
import { expandir, puntaje } from "@/lib/search/normalizar";
import { describirCelda, entradasLeyenda, NOTA_SIN_COLUMNA, requisitosCircular } from "./chunks-base.mjs";
import { chunkInstitucional, fuentesBase, getChunk, textoInstitucional } from "./chunks";
import type { Intencion } from "./intencion";
import { IndiceBM25, tokenizar, unirSiglas } from "./lexico";
import type { Chunk, Registro } from "./tipos";
import { nombreNatural } from "@/lib/data/calles";

const recortar = (s: string, max = 520) => (s.length <= max ? s : s.slice(0, s.lastIndexOf(" ", max)).replace(/[,;:]$/, "") + "…");
const fuenteCodigo = (ubicacion: string) => ({ documento: fuentesBase().codigo.titulo, version: fuentesBase().codigo.version, ubicacion });

// ---------- Actividades ----------

let indiceActividades: IndiceBM25 | null = null;

/** Actividades cuyo nombre coincide con el texto consultado (mejores primero). */
export function buscarActividades(texto: string, limite = 3): Actividad[] {
  // Sólo se busca en el nombre de la actividad: la categoría ("INDUSTRIAS…") coincide con cientos de filas.
  indiceActividades ??= new IndiceBM25(usos.actividades.map((a) => ({ titulo: a.nombre, contenido: "" })));
  const indice = indiceActividades;
  // Las planillas dicen "Fabricación de…": se acepta "fábrica de…" como la misma palabra.
  const consulta = expandir(texto).replace(/\bfabricas?\b/g, "fabricacion");
  // Las palabras que no figuran en ningún nombre de actividad ("requisitos", "tiene") son relleno de la pregunta.
  const terminos = [...new Set(tokenizar(consulta))];
  const conocidos = terminos.filter((t) => indice.conoce(t));
  // …pero si lo desconocido es buena parte de lo pedido ("parque urbano"), no hay coincidencia confiable.
  if (!conocidos.length || terminos.length - conocidos.length > terminos.length / 3) return [];
  // Tienen que coincidir (casi) todos los términos: con "taller mecánico" no alcanza con que diga "mecánico".
  const res = indice.buscar(conocidos.join(" "), 40).filter((r) => r.cobertura >= 0.75);
  // Un término genérico ("industrial", "venta") coincide con muchas actividades: no se elige ninguna al azar.
  if (!res.length || res.length > 6) return [];
  const mejor = res[0].puntaje;
  return res
    .filter((r) => r.puntaje >= mejor * 0.6)
    .slice(0, limite)
    .map((r) => usos.actividades[r.indice]);
}

const columnaDe = (d: Distrito): ColumnaUso | undefined => (d.columnaUsos ? usos.columnas.find((c) => c.clave === d.columnaUsos) : undefined);
const leyendaDe = (a: Actividad) => usos.hojas.find((h) => h.hoja === a.hoja)?.leyenda ?? usos.simbologia;

function citaLeyenda(valor: string, a: Actividad): string {
  const e = entradasLeyenda(valor, leyendaDe(a));
  return e.length ? ` (leyenda de la hoja: ${e.map((x) => `«${x.simbolo}» "${x.texto.trim()}"`).join("; ")})` : "";
}

function registroActividadEnDistrito(a: Actividad, d: Distrito): Registro {
  const col = columnaDe(d);
  const base = {
    ref: `uso-${a.id}@${d.codigo}`,
    titulo: `Uso del suelo — ${a.nombre.trim()} en el distrito ${d.codigo}`,
    tipo: "actividad" as const,
    url: `/uso-del-suelo?actividad=${a.id}`,
    fuente: fuenteCodigo(`Planilla de usos, hoja ${a.hoja} · diapositiva ${a.slide}`),
  };
  if (!col) {
    const texto = `El distrito ${d.codigo} (${d.nombre}) ${NOTA_SIN_COLUMNA}.`;
    return { ...base, contenido: `Actividad «${a.nombre.trim()}». ${texto}`, resumen: `${texto} Por eso no puedo indicarte un valor de planilla para «${a.nombre.trim()}» en ese distrito.`, requiereDireccion: true };
  }
  const valor = (a.celdas[col.clave] ?? "").trim();
  const hoja = usos.hojas.find((h) => h.hoja === a.hoja);
  const celda = describirCelda(valor, leyendaDe(a));
  const llamadas = (hoja?.llamadasColumna?.[col.clave] ?? []).map((ll) => {
    const e = entradasLeyenda(ll, leyendaDe(a));
    return e.length ? `La columna ${col.etiqueta} lleva la llamada ${ll}: "${e[0].texto.trim()}"` : `La columna ${col.etiqueta} lleva la llamada ${ll}`;
  });
  const extras = [
    ...llamadas,
    a.estacionamiento ? `Estacionamiento: ${a.estacionamiento}${citaLeyenda(a.estacionamiento, a)}` : "",
    a.carga ? `Carga y descarga: ${a.carga}${citaLeyenda(a.carga, a)}` : "",
    a.observaciones ? `Observaciones: ${a.observaciones}${citaLeyenda(a.observaciones, a)}` : "",
  ].filter(Boolean);
  const principal =
    celda.clase === "sin_simbolo"
      ? `Para «${a.nombre.trim()}» en la columna ${col.etiqueta} (hoja ${a.hoja} de la planilla de usos), ${celda.texto}.`
      : `En la planilla de usos (hoja ${a.hoja}), «${a.nombre.trim()}» ${celda.texto}, para la columna ${col.etiqueta}.`;
  const texto = [principal, ...extras.map((e) => `${e}.`)].join(" ");
  return {
    ...base,
    contenido: texto,
    resumen: `${texto} Este dato no equivale a una factibilidad ni a una habilitación: eso lo resuelve la Dirección.`,
    requiereDireccion: celda.clase !== "permitido",
  };
}

function registroActividad(a: Actividad): Registro {
  const chunk = getChunk(`uso-${a.id}`);
  const conValor = usos.columnas.filter((c) => (a.celdas[c.clave] ?? "") !== "");
  const sinValor = usos.columnas.filter((c) => (a.celdas[c.clave] ?? "") === "");
  const resumen = [
    `«${a.nombre.trim()}» figura en la hoja ${a.hoja} de la planilla de usos${a.categoria ? ` (${a.categoria.trim()})` : ""}.`,
    conValor.length ? `Valores originales por columna: ${conValor.map((c) => `${c.etiqueta}: ${a.celdas[c.clave]}`).join("; ")}.` : "",
    sinValor.length ? `Sin símbolo en la planilla para: ${sinValor.map((c) => c.etiqueta).join(", ")} (según la leyenda de la hoja, la celda en blanco corresponde a «no permitido»; confirmalo con la Dirección).` : "",
    "Decime el distrito y te muestro el valor con la leyenda que le corresponde.",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    ref: `uso-${a.id}`,
    titulo: `Uso del suelo — ${a.nombre.trim()}`,
    contenido: chunk?.contenido ?? resumen,
    tipo: "actividad",
    url: `/uso-del-suelo?actividad=${a.id}`,
    fuente: fuenteCodigo(`Planilla de usos, hoja ${a.hoja} · diapositiva ${a.slide}`),
    resumen,
  };
}

function registroDistrito(d: Distrito): Registro {
  const chunk = getChunk(`distrito-${d.codigo}`)!;
  const col = columnaDe(d);
  const resumen = [
    `El distrito ${d.codigo} es el «${d.nombre}»${d.articulo ? `, definido en el Artículo ${d.articulo}.º del Código` : ""}.`,
    col ? `En las planillas de usos del suelo le corresponde la columna ${col.etiqueta}.` : `El distrito ${d.codigo} ${NOTA_SIN_COLUMNA}.`,
    d.hojasEdificacion.length ? "En su ficha están enlazadas sus planillas de edificación." : "",
  ]
    .filter(Boolean)
    .join(" ");
  return { ...chunk, resumen, requiereDireccion: !col };
}

// ---------- Edificación ----------

function registrosEdificacion(d: Distrito | undefined, pregunta: string): Registro[] {
  if (!d) {
    // Sin distrito, el índice de planillas sólo responde a "¿dónde las consulto?"; el resto se busca en el articulado.
    if (!/\b(planillas?|donde|perfil(es)?)\b/.test(expandir(pregunta))) return [];
    const indice = getChunk("edif-indice")!;
    return [
      {
        ...indice,
        resumen:
          "Las planillas de edificación (disposiciones particulares para cada distrito, Art. 36.º del Código) están digitalizadas en el portal: cada ficha de distrito enlaza su planilla y sus perfiles edilicios. Decime el código del distrito (por ejemplo R1 o C2) y te paso el enlace directo a su planilla.",
      },
    ];
  }
  const hojas = hojasEdificacion.filter((h) => d.hojasEdificacion.includes(h.id));
  if (!hojas.length) return [{ ...registroDistrito(d), resumen: `No encontré una planilla de edificación digitalizada para el distrito ${d.codigo}.`, requiereDireccion: true }];
  return hojas.slice(0, 4).map((h) => {
    const chunk = getChunk(`edif-${h.id}`) ?? getChunk(`edif-${h.id}-p1`)!;
    const nombre = h.tipo === "perfil" ? `el perfil edilicio ${h.perfiles.join(", ") || h.id}` : `la planilla de edificación ${h.planillas.join(", ") || h.id}`;
    const notas = h.notas.length ? ` Nota de la hoja: "${recortar(h.notas.join(" "), 220)}"` : "";
    return {
      ...chunk,
      ref: `edif-${h.id}`,
      resumen: `Los indicadores de edificación del distrito ${d.codigo} están en ${nombre}. No te transcribo valores sueltos: la planilla es una grilla y cada valor depende de su sector y tipología, así que conviene leerla completa en el enlace.${notas}`,
    };
  });
}

// ---------- Artículos y definiciones ----------

function registroArticulo(n: number): Registro | null {
  const a = getArticulo(n);
  if (!a) return null;
  const chunk = getChunk(`art-${n}`) ?? getChunk(`art-${n}-p1`)!;
  const partes = !getChunk(`art-${n}`);
  return {
    ...chunk,
    ref: `art-${n}`,
    titulo: `Artículo ${n}.º — ${a.titulo.trim()}`,
    resumen: `El Artículo ${n}.º del Código trata sobre «${a.titulo.trim()}». ${partes ? "Comienza así" : "Dice"}: "${recortar(chunk.contenido)}"${partes ? " El texto completo está en el enlace." : ""}`,
  };
}

function registroArticuloInexistente(n: number): Registro {
  const numeros = codigo.articulos.map((a) => a.numero);
  const [primero, ultimo] = [Math.min(...numeros), Math.max(...numeros)];
  return {
    ref: "codigo-indice",
    titulo: "Código de Planeamiento Urbano — índice de artículos",
    contenido: codigo.articulos.map((a) => `Art. ${a.numero}.º: ${a.titulo.trim()}`).join("\n"),
    tipo: "articulo",
    url: `/normativa/codigo/articulo-${primero}`,
    fuente: fuenteCodigo("Índice de artículos"),
    resumen: `No encontré un Artículo ${n}.º en el Código digitalizado: el texto cargado tiene los artículos ${primero}.º a ${ultimo}.º. Si la referencia viene de otra norma, consultalo con la Dirección.`,
    requiereDireccion: true,
  };
}

const cabezaDefinicion =(texto: string, articulo: number): string => {
  if (articulo === 9) {
    const m = unirSiglas(texto).match(/^([A-ZÁÉÍÓÚÑ]{1,6})\s/);
    return m ? m[1] : "";
  }
  const i = texto.indexOf(":");
  return i > 0 && i < 80 ? texto.slice(0, i) : "";
};

/** Busca el término entre las definiciones de los Art. 5.º a 9.º (términos técnicos y abreviaturas). */
export function buscarDefiniciones(termino: string): Registro[] {
  const t = expandir(unirSiglas(termino));
  if (!t) return [];
  const out: { r: Registro; p: number }[] = [];
  for (const a of codigo.articulos.filter((x) => x.numero >= 5 && x.numero <= 9)) {
    for (const parrafo of a.parrafos) {
      for (const linea of parrafo.text.split("\n")) {
        const cabeza = cabezaDefinicion(linea.trim(), a.numero);
        if (!cabeza) continue;
        // En el Art. 9.º se acepta tanto la sigla ("FOS") como su significado exacto ("línea municipal").
        const significado = a.numero === 9 ? expandir(unirSiglas(linea).trim().slice(cabeza.length)) : "";
        const p = Math.max(puntaje(unirSiglas(cabeza), t), significado && significado === t ? 100 : 0);
        if (p < 60) continue;
        const cita = linea.trim();
        out.push({
          p,
          r: {
            ref: `art-${a.numero}#${expandir(cabeza).replace(/ /g, "-")}`,
            titulo: `Artículo ${a.numero}.º — ${a.titulo.trim()}`,
            contenido: cita,
            tipo: "articulo",
            url: `/normativa/codigo/articulo-${a.numero}`,
            fuente: fuenteCodigo(`Art. ${a.numero}.º${a.capitulo ? `, Capítulo ${a.capitulo}` : ""} · diapositiva ${parrafo.slide}`),
            resumen:
              a.numero === 9
                ? `El Artículo 9.º del Código (abreviaturas y denominaciones abreviadas) consigna: "${recortar(cita)}". El Código no agrega ahí una definición más extensa.`
                : `El Artículo ${a.numero}.º del Código define: "${recortar(cita)}"`,
          },
        });
      }
    }
  }
  return out
    .sort((x, y) => y.p - x.p)
    .slice(0, 3)
    .map((x) => x.r);
}

// ---------- Circular, atención y calles ----------

const CASOS_CIRCULAR: [RegExp, RegExp][] = [
  [/\btraslad/, /traslado/i],
  [/\btransfer/, /transferencia/i],
  [/\b(alquil|inquilin|locatari|contrato)/, /alquilada/i],
  [/\b(no soy (el |la )?titular|tercero|apoderad|autorizacion|en nombre de)/, /no sea realizado por el titular/i],
  [/\b(soy (el |la )?(titular|duen)|propietari|titulo de propiedad)/, /lo realiza el titular/i],
];

function registroCircular(pregunta: string, info: InfoInstitucional): Registro {
  const chunk = getChunk("circular-01")!;
  const { generales, condicionales } = requisitosCircular(circular, info.autoridadNota.valor);
  const q = expandir(pregunta);
  const aplicables = condicionales.filter((c) => CASOS_CIRCULAR.some(([enPregunta, enRequisito]) => enPregunta.test(q) && enRequisito.test(c)));
  const lista = (aplicables.length ? aplicables : condicionales).map((c) => `• ${c}`);
  const resumen = [
    "Según la Circular N.º 01, para solicitar la factibilidad de uso permitido (paso previo a habilitar una actividad comercial) hay que presentar:",
    ...generales.map((r, i) => `${i + 1}. ${r}`),
    aplicables.length ? "Por lo que contás, además te corresponde:" : "Según el caso, además:",
    ...lista,
    "La circular no indica plazos ni costos: consultalos con la Dirección.",
  ].join("\n");
  return { ...chunk, contenido: [chunk.contenido.split("\n")[0], "Requisitos generales:", ...generales.map((r, i) => `${i + 1}. ${r}`), "Requisitos según el caso:", ...condicionales.map((c) => `- ${c}`)].join("\n"), resumen };
}

export function registroAtencion(info: InfoInstitucional): Registro {
  const chunk = chunkInstitucional(info);
  const direccion = info.direccion.valor && info.direccion.estado === "confirmado" ? `Dirección: ${info.direccion.valor}.` : "La dirección exacta todavía está pendiente de confirmación por la Dirección, así que no puedo indicártela.";
  const horarios = info.horarios.valor && info.horarios.estado === "confirmado" ? `Horarios: ${info.horarios.valor}.` : "Los horarios todavía están pendientes de confirmación.";
  const contacto = textoContacto(info);
  return {
    ...chunk,
    contenido: textoInstitucional(info),
    resumen: [`La ${info.nombre} atiende de manera presencial los ${info.diasAtencion}, en la ${info.zona}.`, direccion, horarios, contacto].filter(Boolean).join(" "),
  };
}

/** Teléfono y correo con su estado de confirmación. */
export function textoContacto(info: InfoInstitucional): string {
  const partes: string[] = [];
  if (info.telefono.valor) partes.push(`teléfono ${info.telefono.valor}`);
  if (info.email.valor) partes.push(`correo ${info.email.valor}`);
  if (!partes.length) return "";
  const sinConfirmar = [info.telefono, info.email].filter((d) => d.valor && d.estado !== "confirmado");
  const origen = sinConfirmar.find((d) => d.fuente)?.fuente;
  return `Contacto: ${partes.join(" · ")}${sinConfirmar.length ? ` (${origen ? `según ${origen}, ` : ""}pendiente de confirmación)` : ""}.`;
}

function registroCalle(nombre: string | undefined): Registro {
  const base = {
    tipo: "calle" as const,
    fuente: fuenteCodigo("Nomenclador de calles"),
  };
  const candidatas = nombre
    ? calles
        .map((c) => ({ c, p: Math.max(puntaje(c.nombre, nombre), puntaje(c.nombre.split(",").reverse().join(" "), nombre)) }))
        .filter((x) => x.p > 0)
        .sort((a, b) => b.p - a.p)
        .slice(0, 5)
        .map((x) => x.c)
    : [];
  if (!candidatas.length) {
    return {
      ...base,
      ref: "nomenclador",
      titulo: "Nomenclador de calles",
      url: nombre ? `/nomenclador?q=${encodeURIComponent(nombre)}` : "/nomenclador?q=",
      contenido: "El nomenclador de calles del Código lista cada calle con su tipo, código y cuadrante.",
      resumen: nombre
        ? `No encontré «${nombre}» en el nomenclador de calles digitalizado. Probá con otra grafía en el buscador del nomenclador o consultalo con la Dirección.`
        : "Decime el nombre de la calle y la busco en el nomenclador del Código (tipo, código y cuadrante).",
      requiereDireccion: Boolean(nombre),
    };
  }
  // Como se dice («General Mariano de Acha») y como figura en el nomenclador («Acha, General Mariano de»).
  const comoFigura = (n: string) => (nombreNatural(n) !== n ? ` (en el nomenclador, «${n}»)` : "");
  const lineas = candidatas.map((c) => `${c.tipo ? `${c.tipo} ` : ""}${nombreNatural(c.nombre)}${comoFigura(c.nombre)}: código ${c.codigo}, cuadrante ${c.cuadrante}${c.tramo ? `, tramo ${c.tramo}` : ""}`);
  return {
    ...base,
    ref: `calle-${candidatas[0].id}`,
    titulo: `Nomenclador de calles — ${nombreNatural(candidatas[0].nombre)}`,
    url: `/nomenclador?q=${encodeURIComponent(nombre ?? candidatas[0].nombre)}`,
    fuente: fuenteCodigo(`Nomenclador de calles · diapositiva ${candidatas[0].slide}`),
    contenido: lineas.join("\n"),
    resumen: `En el nomenclador de calles del Código figura: ${lineas.join("; ")}. El nomenclador no indica a qué distrito pertenece cada cuadra: para eso mirá el mapa de distritos o consultalo con la Dirección.`,
  };
}

// ---------- Proyecto de obra (consultas amplias) ----------

// Qué filas de la planilla de usos corresponden a lo que la persona dice que quiere construir.
// Sólo vivienda, con los nombres de la hoja «RESIDENCIA» (definidos en el Art. 7.º). Lo demás se busca por nombre.
const OBRAS_RESIDENCIALES: [RegExp, string[]][] = [
  [/\b(casas?|casitas?|chalet|vivienda)\b/, ["Vivienda individual"]],
  [/\b(departamentos?|deptos?|dptos?|monoambientes?|edificios?|duplex|viviendas|complejo|cabanas?)\b/, ["Vivienda colectiva", "Vivienda agrupada"]],
];

function actividadesDeObra(obra: string | undefined): Actividad[] {
  if (!obra) return [];
  const o = expandir(obra);
  const nombres = OBRAS_RESIDENCIALES.find(([re]) => re.test(o))?.[1];
  if (nombres) return nombres.map((n) => usos.actividades.find((a) => a.nombre.trim() === n)).filter((a): a is Actividad => Boolean(a));
  return buscarActividades(o, 2);
}

/** El texto de un artículo como registro (todos sus fragmentos unidos), con un resumen propio. */
function registroArticuloCon(n: number, resumen: string, extra: Partial<Registro> = {}): Registro | null {
  const a = getArticulo(n);
  const chunk = getChunk(`art-${n}`) ?? getChunk(`art-${n}-p1`);
  if (!a || !chunk) return null;
  return { ...chunk, ref: `art-${n}`, titulo: `Artículo ${n}.º — ${a.titulo.trim()}`, contenido: a.parrafos.map((p) => p.text).join("\n"), resumen, ...extra };
}

/** Resumen corto de una actividad sin distrito: cuántas columnas llevan «*», los otros valores y las celdas en blanco. */
function resumenCompactoActividad(a: Actividad): string {
  const valor = (c: ColumnaUso) => (a.celdas[c.clave] ?? "").trim();
  const conAsterisco = usos.columnas.filter((c) => valor(c) === "*");
  const otros = usos.columnas.filter((c) => valor(c) && valor(c) !== "*");
  const sinValor = usos.columnas.filter((c) => !valor(c));
  return [
    `En la hoja ${a.hoja} de la planilla de usos, «${a.nombre.trim()}» figura con «*» en ${conAsterisco.length} de las ${usos.columnas.length} columnas de distritos.`,
    otros.length ? `Con otro valor: ${otros.map((c) => `${c.etiqueta}: ${valor(c)}`).join("; ")}.` : "",
    sinValor.length ? `Sin símbolo para: ${sinValor.map((c) => c.etiqueta).join(", ")} (según la leyenda de la hoja, la celda en blanco corresponde a «no permitido»; confirmalo con la Dirección).` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

const minuscula = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Guía para un proyecto de obra: distrito, uso del suelo, edificación y trámite, cada paso con su fuente. */
function registrosProyecto(d: Distrito | undefined, obra: string | undefined): Registro[] {
  const out: Registro[] = [];

  // 1. Distrito.
  if (d) {
    const r = registroDistrito(d);
    out.push({ ...r, resumen: `Distrito: ${minuscula(r.resumen)}` });
  } else {
    const r = registroArticuloCon(
      19,
      "Distrito: todo depende del distrito donde está el terreno. Según el Art. 19.º del Código, los distritos se delimitan en los Planos de Zonificación; en la sección Mapa del portal están esos planos por cuadrante, y el nomenclador de calles te dice en qué cuadrante está tu calle. Si no te queda claro, la Dirección te lo confirma.",
      { url: "/mapa" },
    );
    if (r) out.push(r);
  }

  // 2. Uso del suelo: la actividad (vivienda colectiva, individual…) tiene que estar admitida en el distrito.
  const actividades = actividadesDeObra(obra);
  if (actividades.length) {
    const definicion = buscarDefiniciones(actividades[0].nombre.trim())[0];
    const def = definicion ? ` El ${definicion.titulo.split(" — ")[0]} del Código la define así: "${recortar(definicion.contenido, 360)}"` : "";
    actividades.forEach((a, i) => {
      const r = d ? registroActividadEnDistrito(a, d) : registroActividad(a);
      const resumen = d ? r.resumen : resumenCompactoActividad(a);
      out.push({ ...r, contenido: i === 0 ? r.contenido + def : r.contenido, resumen: `Uso del suelo: ${minuscula(resumen)}${i === 0 ? def : ""}` });
    });
  } else {
    const intro = getChunk("usos-intro");
    if (intro)
      out.push({
        ...intro,
        url: "/uso-del-suelo",
        resumen: `Uso del suelo: el destino de la obra tiene que figurar como admitido para el distrito en las planillas de usos del suelo (Art. 20.º).${obra ? ` No encontré en las planillas una actividad que coincida con «${obra}»: buscala en la sección Uso del suelo o decime qué uso le vas a dar.` : " Contame qué vas a construir (vivienda, local, depósito…) y te busco la fila de la planilla."}`,
      });
  }

  // 3. Edificación: los indicadores (FOS, altura, retiros…) están en la planilla de cada distrito.
  if (d) {
    out.push(...registrosEdificacion(d, "planilla").slice(0, 1).map((r) => ({ ...r, resumen: `Edificación: ${minuscula(r.resumen)}` })));
  } else {
    const r = registroArticuloCon(
      36,
      "Edificación: cada distrito tiene su planilla de disposiciones particulares (Art. 36.º), que regula el factor de ocupación del suelo (FOS), la parcela y el frente mínimos, la altura de edificación, los retiros, los cuerpos salientes y los perfiles edilicios. Cuando sepas el distrito, te paso el enlace a su planilla.",
      { url: "/edificacion" },
    );
    if (r) out.push(r);
  }

  // 4. Trámite: el Certificado de Uso Conforme es requisito para iniciar el expediente de obra.
  const tramite = registroArticuloCon(
    35,
    "Trámite: según el Art. 35.º, para iniciar todo expediente de obra hay que adjuntar el Certificado de Uso Conforme. La solicitud especifica, entre otros datos, la ubicación de la parcela, sus medidas y superficie, la superficie cubierta y proyectada y la actividad a desarrollar. Plazos, costos y la evaluación de tu caso los define la Dirección.",
    { requiereDireccion: true },
  );
  if (tramite) out.push(tramite);

  // Como máximo cinco registros: el generativo suma después el fragmento de atención.
  return out.slice(0, 5);
}

// ---------- Entrada principal ----------

export function recuperarEstructurado(pregunta: string, intencion: Intencion, info: InfoInstitucional): Registro[] {
  const d = intencion.distrito ? getDistrito(intencion.distrito) ?? distritosPorPrefijo(intencion.distrito)[0] : undefined;
  switch (intencion.tipo) {
    case "requisitos_comercio":
      return [registroCircular(pregunta, info)];
    case "atencion":
      return [registroAtencion(info)];
    case "articulo": {
      if (!intencion.articulo) return [];
      return [registroArticulo(intencion.articulo) ?? registroArticuloInexistente(intencion.articulo)];
    }
    case "definicion":
      return intencion.termino ? buscarDefiniciones(intencion.termino) : [];
    case "edificacion_distrito":
      return registrosEdificacion(d, pregunta);
    case "calle":
      return [registroCalle(intencion.calle)];
    case "proyecto_obra":
      return registrosProyecto(d, intencion.obra);
    case "uso_en_distrito": {
      const actividades = intencion.actividad ? buscarActividades(intencion.actividad) : [];
      // Distrito sin columna en las planillas: un solo registro, no uno por actividad.
      if (actividades.length && d && !columnaDe(d)) return [registroActividadEnDistrito(actividades[0], d)];
      if (actividades.length && d) return actividades.map((a) => registroActividadEnDistrito(a, d));
      if (actividades.length) return actividades.map(registroActividad);
      // Se nombró una actividad pero no coincide con ninguna fila de las planillas: se avisa, no se elige otra parecida.
      const pedida = intencion.actividad && tokenizar(intencion.actividad).length ? intencion.actividad : "";
      const aviso = pedida
        ? `No encontré en las planillas de usos una actividad que coincida con «${pedida}»: probá con otro nombre (por ejemplo «kiosco» o «farmacia») o buscala en la sección Uso del suelo.`
        : "Decime qué actividad querés consultar (por ejemplo «kiosco» o «farmacia») y busco su valor en la planilla de usos.";
      if (d) {
        const r = registroDistrito(d);
        return [{ ...r, resumen: columnaDe(d) ? `${r.resumen} ${aviso}` : r.resumen }];
      }
      // Sin distrito ni actividad reconocible: decide la búsqueda documental.
      return [];
    }
    case "general":
      return d ? [registroDistrito(d)] : [];
    default:
      return [];
  }
}

/** "LE" → LE1, LE2; "C1" → C1a, C1b (cuando el código exacto no existe). */
function distritosPorPrefijo(codigoDistrito: string): Distrito[] {
  const c = codigoDistrito.toLowerCase();
  return distritos.filter((x) => x.codigo.toLowerCase().startsWith(c));
}

export type { Chunk };
