// Búsqueda de texto completo sobre la biblioteca normativa (artículos, ordenanzas anexas y documentos).
import "server-only";
import { codigo } from "@/lib/data";
import { DOCUMENTOS } from "@/lib/data/fuentes";
import { expandir } from "./normalizar";

export type TipoNorma = "articulo" | "ordenanza" | "documento";

export interface EntradaNormativa {
  tipo: TipoNorma;
  titulo: string;
  href: string;
  detalle: string;
  capitulo?: string | null;
  /** Fragmento del texto donde aparece la consulta. */
  fragmento?: string;
  puntos: number;
}

interface Fuente extends Omit<EntradaNormativa, "puntos" | "fragmento"> {
  parrafos: string[];
}

let cache: Fuente[] | null = null;

function fuentes(): Fuente[] {
  if (cache) return cache;
  const cap = (n: string | null) => codigo.capitulos.find((c) => c.numero === n);
  cache = [
    ...codigo.articulos.map<Fuente>((a) => ({
      tipo: "articulo",
      titulo: `Art. ${a.numero}.º — ${a.titulo}`,
      href: `/normativa/codigo/articulo-${a.numero}`,
      detalle: a.capitulo ? `Capítulo ${a.capitulo}: ${cap(a.capitulo)?.titulo ?? ""}` : "Código de Planeamiento Urbano",
      capitulo: a.capitulo,
      parrafos: a.parrafos.map((p) => p.text),
    })),
    ...codigo.anexos.map<Fuente>((o) => ({ tipo: "ordenanza", titulo: `Ordenanza N.º ${o.numero}`, href: `/normativa/ordenanzas/${o.id}`, detalle: "Anexo de ordenanzas del Código", parrafos: o.parrafos.map((p) => p.text) })),
    ...DOCUMENTOS.map<Fuente>((d) => ({ tipo: "documento", titulo: d.titulo, href: `/normativa/documentos/${d.id}`, detalle: `${d.tipo} · ${d.version}`, parrafos: [d.descripcion] })),
  ];
  return cache;
}

const recortar = (texto: string, max = 220) => (texto.length > max ? texto.slice(0, max).replace(/\s+\S*$/, "") + "…" : texto);

export function buscarNormativa(consulta: string, tipo?: TipoNorma, capitulo?: string): EntradaNormativa[] {
  const palabras = expandir(consulta).split(" ").filter((p) => p.length > 1);
  const base = fuentes().filter((f) => (!tipo || f.tipo === tipo) && (!capitulo || f.capitulo === capitulo));
  if (!palabras.length) return base.map((f) => ({ tipo: f.tipo, titulo: f.titulo, href: f.href, detalle: f.detalle, capitulo: f.capitulo, puntos: 0 }));
  const out: EntradaNormativa[] = [];
  for (const { parrafos, ...f } of base) {
    const titulo = " " + expandir(f.titulo);
    let puntos = palabras.every((p) => titulo.includes(" " + p)) ? 50 : 0;
    let fragmento: string | undefined;
    let ancla = "";
    const todo = " " + expandir(parrafos.join(" "));
    if (palabras.every((p) => todo.includes(" " + p))) {
      puntos += 10;
      // mejor párrafo: el que reúne más palabras de la consulta
      let mejor = -1;
      let max = 0;
      parrafos.forEach((t, i) => {
        const n = " " + expandir(t);
        const c = palabras.filter((p) => n.includes(" " + p)).length;
        if (c > max) [max, mejor] = [c, i];
      });
      if (mejor >= 0) {
        fragmento = recortar(parrafos[mejor]);
        if (f.tipo !== "documento") ancla = `#p-${mejor + 1}`;
        puntos += max;
      }
    }
    if (puntos > 0) out.push({ ...f, href: f.href + ancla, fragmento, puntos });
  }
  return out.sort((a, b) => b.puntos - a.puntos);
}
