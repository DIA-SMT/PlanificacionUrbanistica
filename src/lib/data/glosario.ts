// Glosario y parámetros de edificación. Las definiciones son texto oficial del Código (Capítulo II);
// las "explicaciones del portal" son aclaraciones propias en lenguaje sencillo y se rotulan como tales.
import "server-only";
import { codigo } from "./index";
import type { HojaEdificacion } from "./types";

export interface Definicion {
  termino: string;
  definicion: string;
  articulo: number;
}

let cache: Definicion[] | null = null;

/** Definiciones del Capítulo II (Arts. 4.º a 8.º): párrafos con la forma "Término: definición". */
export function glosario(): Definicion[] {
  if (cache) return cache;
  const out: Definicion[] = [];
  for (const a of codigo.articulos.filter((x) => x.numero >= 4 && x.numero <= 8))
    for (const p of a.parrafos) {
      const m = /^([A-ZÁÉÍÓÚ"“][^:.]{2,70}):\s+(.{20,})$/.exec(p.text);
      if (m && m[1] !== "NOTA") out.push({ termino: m[1].replace(/["“”]/g, "").trim(), definicion: m[2].trim(), articulo: a.numero });
    }
  return (cache = out.sort((x, y) => x.termino.localeCompare(y.termino, "es")));
}

export const definir = (termino: string) => glosario().find((d) => d.termino.toLowerCase() === termino.toLowerCase());

export interface Parametro {
  clave: string;
  nombre: string;
  /** Explicación del portal en lenguaje sencillo (no es texto normativo). */
  sencillo: string;
  /** Artículo del Código donde se regula o define. */
  articulo?: number;
  patron: RegExp;
}

export const PARAMETROS: Parametro[] = [
  { clave: "fos", nombre: "F.O.S. — Factor de Ocupación del Suelo", sencillo: "Indica qué parte de la superficie del terreno puede ocuparse con edificación. En las planillas se expresa en porcentaje.", articulo: 28, patron: /F\.O\.S/ },
  { clave: "fot", nombre: "F.O.T. — Factor de Ocupación Total", sencillo: "Coeficiente que, multiplicado por la superficie de la parcela, da la superficie total edificable (Art. 25.º).", articulo: 25, patron: /F\.O\.T/ },
  { clave: "division", nombre: "División parcelaria mínima", sencillo: "Frente y superficie mínimos que debe tener una parcela nueva en el distrito.", articulo: 36, patron: /DIVISION PARC/ },
  { clave: "tipologia", nombre: "Tipología edilicia", sencillo: "Forma de implantación del edificio en el terreno: entre medianeras, de perímetro libre o de semiperímetro libre, y tipo de vivienda.", articulo: 5, patron: /TIPOLOGIA/ },
  { clave: "altura", nombre: "Altura de edificación", sencillo: "Altura máxima permitida, medida desde la cota de la parcela. Puede expresarse en metros o en cantidad de pisos.", articulo: 5, patron: /ALTURA/ },
  { clave: "basamento", nombre: "Basamento", sencillo: "Parte baja del edificio que puede ocupar total o parcialmente la parcela, con una altura máxima propia.", articulo: 28, patron: /BASAMENTO|DE BAS\./ },
  { clave: "retiros", nombre: "Retiros", sencillo: "Distancias obligatorias entre la edificación y el frente, los laterales o el fondo del terreno.", articulo: 25, patron: /RETIRO/ },
  { clave: "saliente", nombre: "Cuerpo saliente", sencillo: "Volumen cerrado que avanza en voladizo sobre la línea de edificación, con voladizo y altura máximos.", articulo: 30, patron: /CUERPO SALIENTE/ },
  { clave: "perfil", nombre: "Perfil edilicio", sencillo: "Gráfico que muestra el volumen máximo edificable (alturas y retiros) visto en corte.", articulo: 36, patron: /PERFIL/ },
];

/** Parámetros que efectivamente aparecen en una planilla (no se listan los que no están). */
export function parametrosDe(h: HojaEdificacion): Parametro[] {
  const texto = h.grid.flat().map((c) => c.t).join(" ");
  return PARAMETROS.filter((p) => p.patron.test(texto));
}

/** Abreviaturas de las "REFERENCIAS" que traen las propias planillas. */
export const REFERENCIAS_PLANILLAS = [
  { sigla: "N.P.", texto: "no permitido" },
  { sigla: "S.R.", texto: "sin restricciones" },
  { sigla: "N.O.", texto: "no obligatorio" },
  { sigla: "L.E.", texto: "Línea de Edificación" },
  { sigla: "L.M.", texto: "Línea Municipal" },
];
