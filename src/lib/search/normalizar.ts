/** Normaliza para buscar: minúsculas, sin tildes ni signos, espacios simples. */
export const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9ñ/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Abreviaturas y variantes de escritura frecuentes en nombres de calles y actividades.
const VARIANTES: [RegExp, string][] = [
  [/\bavda?\b|\bav\b/g, "avenida"],
  [/\bpje\b|\bpsje\b/g, "pasaje"],
  [/\bgral\b/g, "general"],
  [/\bcnel\b/g, "coronel"],
  [/\bdr\b/g, "doctor"],
  [/\bsgto\b|\bsarg\b/g, "sargento"],
  [/\bpte\b/g, "presidente"],
  [/\bing\b/g, "ingeniero"],
  [/\bsta\b/g, "santa"],
  [/\bsto\b/g, "santo"],
  [/\bseptiembre\b/g, "setiembre"],
  [/\bart\b/g, "articulo"],
  [/\bord\b/g, "ordenanza"],
];

export const expandir = (s: string) => VARIANTES.reduce((acc, [re, to]) => acc.replace(re, to), normalizar(s));

/** ¿Todas las palabras de la consulta aparecen (como prefijo de palabra) en el texto? */
export function coincide(texto: string, consulta: string): boolean {
  const t = " " + expandir(texto);
  const palabras = expandir(consulta).split(" ").filter(Boolean);
  return palabras.length > 0 && palabras.every((p) => t.includes(" " + p));
}

/** Puntaje simple: coincidencia exacta > comienza con > contiene todas las palabras. */
export function puntaje(texto: string, consulta: string): number {
  const t = expandir(texto);
  const q = expandir(consulta);
  if (!q) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if ((" " + t).includes(" " + q)) return 60;
  return coincide(texto, consulta) ? 40 : 0;
}
