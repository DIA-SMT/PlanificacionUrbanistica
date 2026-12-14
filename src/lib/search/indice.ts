// Buscador general del portal: calles, distritos, actividades, ordenanzas, artículos, planillas y trámites.
import "server-only";
import { calles, codigo, distritos, hojasEdificacion, usos } from "@/lib/data";
import { DOCUMENTOS } from "@/lib/data/fuentes";
import { nombreNatural } from "@/lib/data/calles";
import { puntaje, expandir } from "./normalizar";

export type CategoriaBusqueda = "Calles" | "Distritos" | "Actividades" | "Artículos" | "Ordenanzas" | "Planillas" | "Trámites" | "Documentos";

export interface ResultadoBusqueda {
  categoria: CategoriaBusqueda;
  titulo: string;
  detalle: string;
  href: string;
}

interface Entrada extends ResultadoBusqueda {
  /** Texto adicional que también se busca (no se muestra). */
  extra?: string;
}

const TRAMITES: Entrada[] = [
  {
    categoria: "Trámites",
    titulo: "Factibilidad de uso permitido para habilitación comercial",
    detalle: "Armá el listado de documentación según tu caso (Circular N.º 01).",
    href: "/tramites/factibilidad-comercial",
    extra: "abrir comercio local negocio habilitacion requisitos documentacion nota sellado traslado transferencia titularidad",
  },
  {
    categoria: "Trámites",
    titulo: "¿Se permite mi actividad en esta ubicación?",
    detalle: "Elegí la actividad, ubicá tu calle en el plano y consultá el distrito.",
    href: "/uso-del-suelo/ubicacion",
    extra: "donde se permite ubicacion zona direccion distrito local plano puedo poner abrir instalar",
  },
  { categoria: "Trámites", titulo: "Atención presencial y contacto", detalle: "Días de consulta, ubicación, teléfono y correo.", href: "/contacto", extra: "horarios direccion telefono correo turnos donde queda" },
];

let cache: Entrada[] | null = null;

function construir(): Entrada[] {
  const e: Entrada[] = [...TRAMITES];
  for (const c of calles) e.push({ categoria: "Calles", titulo: nombreNatural(c.nombre), detalle: [c.tipo, c.cuadrante && `cuadrante ${c.cuadrante}`, c.codigo && `código ${c.codigo}`].filter(Boolean).join(" · "), href: `/nomenclador?q=${encodeURIComponent(c.nombre)}`, extra: `${c.nombre} ${c.codigo} ${c.tipo}` });
  for (const d of distritos) e.push({ categoria: "Distritos", titulo: `${d.codigo} — ${d.nombre}`, detalle: d.grupo ?? "", href: `/distritos/${d.codigo}`, extra: `distrito ${d.codigo}` });
  for (const a of usos.actividades) e.push({ categoria: "Actividades", titulo: a.nombre, detalle: [a.categoria, a.rubro].filter(Boolean).join(" · "), href: `/uso-del-suelo/ubicacion?actividad=${a.id}#paso-ubicacion`, extra: a.observaciones });
  for (const a of codigo.articulos) e.push({ categoria: "Artículos", titulo: `Art. ${a.numero}.º — ${a.titulo}`, detalle: `Código de Planeamiento Urbano · Capítulo ${a.capitulo ?? "—"}`, href: `/normativa/codigo/articulo-${a.numero}`, extra: `articulo ${a.numero}` });
  for (const o of codigo.anexos) e.push({ categoria: "Ordenanzas", titulo: `Ordenanza N.º ${o.numero}`, detalle: "Anexo de ordenanzas del Código", href: `/normativa/ordenanzas/${o.id}`, extra: o.parrafos.slice(0, 4).map((p) => p.text).join(" ") });
  e.push({ categoria: "Ordenanzas", titulo: "Ordenanza N.º 2648/98 — Código de Planeamiento Urbano", detalle: "Texto ordenado a mayo de 2014", href: "/normativa/codigo", extra: "2648 codigo planeamiento" });
  for (const h of usos.hojas) e.push({ categoria: "Planillas", titulo: `Usos del suelo — hoja ${h.hoja}/63`, detalle: h.categoria ?? "", href: `/uso-del-suelo/hoja/${h.hoja}`, extra: `planilla uso ${h.ordenanzasModificatorias.join(" ")}` });
  for (const h of hojasEdificacion) e.push({ categoria: "Planillas", titulo: `Edificación — ${h.tipo === "perfil" ? "perfil" : "planilla"} ${h.distritos.join(" / ")}${h.hoja ? ` (hoja ${h.hoja}/34)` : ""}`, detalle: h.grupo, href: `/edificacion/${h.id}`, extra: `planilla edificacion ${h.planillas.join(" ")} ${h.distritos.join(" ")}` });
  for (const d of DOCUMENTOS) e.push({ categoria: "Documentos", titulo: d.titulo, detalle: d.version, href: `/normativa/documentos/${d.id}`, extra: d.descripcion });
  return e;
}

const ORDEN: CategoriaBusqueda[] = ["Trámites", "Actividades", "Distritos", "Calles", "Artículos", "Ordenanzas", "Planillas", "Documentos"];

/** Busca en todo el portal y devuelve los resultados agrupados por categoría. */
export function buscar(consulta: string, porCategoria = 5): { categoria: CategoriaBusqueda; total: number; resultados: ResultadoBusqueda[] }[] {
  const q = expandir(consulta);
  if (q.length < 2) return [];
  cache ??= construir();
  const grupos = new Map<CategoriaBusqueda, { p: number; r: ResultadoBusqueda }[]>();
  for (const { extra, ...r } of cache) {
    const p = Math.max(puntaje(r.titulo, consulta), extra ? puntaje(`${r.titulo} ${extra}`, consulta) - 15 : 0, r.detalle ? puntaje(r.detalle, consulta) - 25 : 0);
    if (p <= 0) continue;
    if (!grupos.has(r.categoria)) grupos.set(r.categoria, []);
    grupos.get(r.categoria)!.push({ p, r });
  }
  return ORDEN.filter((c) => grupos.has(c)).map((c) => {
    const lista = grupos.get(c)!.sort((a, b) => b.p - a.p || a.r.titulo.localeCompare(b.r.titulo, "es"));
    return { categoria: c, total: lista.length, resultados: lista.slice(0, porCategoria).map((x) => x.r) };
  });
}
