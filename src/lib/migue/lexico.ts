// Índice léxico BM25 propio, sin dependencias. Tokeniza con `normalizar` (sin tildes ni signos),
// descarta palabras vacías del español y reduce cada palabra a una raíz aproximada (singular + prefijo).
import { expandir } from "@/lib/search/normalizar";

const STOPWORDS = new Set(
  (
    "a al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bien cada como con contra cual cuales cuando de del desde donde dos el ella ellas ello ellos en entre era eran es esa esas ese eso esos esta estan estar estas este esto estos fue fueron ha hace hacer hacia han hasta hay la las le les lo los mas me mi mis mucho muy nada ni no nos o os otra otras otro otros para pero poco por porque que quien quienes se sea segun ser si sido sin sobre solo son su sus tambien tan tanto te tengo tiene tienen todo todos tu tus un una unas uno unos usted ustedes va van vos y ya yo " +
    "queria quiero quisiera necesito saber decime contame podes podrias puedo puede favor hola gracias buen buenas buenos dia dias tardes consulta pregunta significa significan significado quiere decir dice"
  )
    .split(/\s+/)
    .filter(Boolean),
);

/** Une siglas con puntos o espacios: "F.O.S." → "FOS", "F. O. T." → "FOT". */
export const unirSiglas = (s: string) => s.replace(/\b((?:[A-Za-zÁÉÍÓÚÑáéíóúñ]\.\s?){2,})/g, (m) => m.replace(/[.\s]/g, "") + " ");

const singular = (t: string) => {
  if (/\d/.test(t)) return t;
  if (t.length > 5 && t.endsWith("es") && !t.endsWith("ses")) return t.slice(0, -2);
  if (t.length > 3 && t.endsWith("s")) return t.slice(0, -1);
  return t;
};

/** Raíz aproximada: singular y, en palabras largas, los primeros 7 caracteres ("calcula" = "calculará", "edificar" ≈ "edificación"). */
const raiz = (t: string) => {
  const s = singular(t);
  return s.length > 7 && !/[0-9]/.test(s) ? s.slice(0, 7) : s;
};

/** Texto → términos indexables. */
export function tokenizar(texto: string): string[] {
  return expandir(unirSiglas(texto))
    .split(/[ /]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t))
    .map(raiz)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

export interface ResultadoLexico {
  /** Posición del documento en el arreglo original. */
  indice: number;
  puntaje: number;
  /** Fracción (ponderada por IDF) de los términos de la consulta presentes en el documento: 0 a 1. */
  cobertura: number;
}

export interface DocumentoLexico {
  titulo: string;
  contenido: string;
}

/** BM25 clásico (k1 = 1,4; b = 0,75). El título pesa el triple que el cuerpo. */
export class IndiceBM25 {
  private readonly frecuencias: Map<string, number>[] = [];
  private readonly largos: number[] = [];
  private readonly df = new Map<string, number>();
  private readonly postings = new Map<string, number[]>();
  private largoMedio = 0;
  private static readonly K1 = 1.4;
  private static readonly B = 0.75;
  private static readonly PESO_TITULO = 3;

  constructor(docs: DocumentoLexico[]) {
    let total = 0;
    docs.forEach((d, i) => {
      const tf = new Map<string, number>();
      for (const t of tokenizar(d.titulo)) tf.set(t, (tf.get(t) ?? 0) + IndiceBM25.PESO_TITULO);
      for (const t of tokenizar(d.contenido)) tf.set(t, (tf.get(t) ?? 0) + 1);
      let largo = 0;
      for (const [t, n] of tf) {
        largo += n;
        this.df.set(t, (this.df.get(t) ?? 0) + 1);
        const p = this.postings.get(t);
        if (p) p.push(i);
        else this.postings.set(t, [i]);
      }
      this.frecuencias.push(tf);
      this.largos.push(largo);
      total += largo;
    });
    this.largoMedio = docs.length ? total / docs.length : 0;
  }

  get tamano() {
    return this.frecuencias.length;
  }

  /** ¿El término aparece en algún documento del índice? */
  conoce(termino: string): boolean {
    return this.df.has(termino);
  }

  idf(termino: string): number {
    const n = this.df.get(termino) ?? 0;
    return Math.log(1 + (this.tamano - n + 0.5) / (n + 0.5));
  }

  buscar(consulta: string, limite = 8, filtro?: (indice: number) => boolean): ResultadoLexico[] {
    const terminos = [...new Set(tokenizar(consulta))];
    if (!terminos.length || !this.tamano) return [];
    const puntajes = new Map<number, number>();
    const cubierto = new Map<number, number>();
    let idfTotal = 0;
    for (const t of terminos) {
      const idf = this.idf(t);
      idfTotal += idf;
      for (const i of this.postings.get(t) ?? []) {
        if (filtro && !filtro(i)) continue;
        const tf = this.frecuencias[i].get(t) ?? 0;
        const norma = tf + IndiceBM25.K1 * (1 - IndiceBM25.B + (IndiceBM25.B * this.largos[i]) / (this.largoMedio || 1));
        puntajes.set(i, (puntajes.get(i) ?? 0) + (idf * tf * (IndiceBM25.K1 + 1)) / norma);
        cubierto.set(i, (cubierto.get(i) ?? 0) + idf);
      }
    }
    return [...puntajes.entries()]
      .map(([indice, puntaje]) => ({ indice, puntaje, cobertura: idfTotal ? (cubierto.get(indice) ?? 0) / idfTotal : 0 }))
      .sort((a, b) => b.puntaje - a.puntaje || a.indice - b.indice)
      .slice(0, limite);
  }
}
