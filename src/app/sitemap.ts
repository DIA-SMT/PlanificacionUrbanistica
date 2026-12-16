import type { MetadataRoute } from "next";
import { codigo, distritos, hojasEdificacion } from "@/lib/data";
import { DOCUMENTOS } from "@/lib/data/fuentes";

const BASE = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const rutas = [
    "",
    "/mapa",
    "/uso-del-suelo",
    "/edificacion",
    "/distritos",
    "/nomenclador",
    "/normativa",
    "/normativa/codigo",
    "/tramites",
    "/tramites/factibilidad-comercial",
    "/tramites/factibilidad-proyectos",
    "/uso-del-suelo/ubicacion",
    "/proyectos",
    "/asesoramiento-barrial",
    "/consultas",
    "/institucional",
    "/contacto",
    ...distritos.map((d) => `/distritos/${d.codigo}`),
    ...hojasEdificacion.map((h) => `/edificacion/${h.id}`),
    ...codigo.articulos.map((a) => `/normativa/codigo/articulo-${a.numero}`),
    ...codigo.anexos.map((o) => `/normativa/ordenanzas/${o.id}`),
    ...DOCUMENTOS.map((d) => `/normativa/documentos/${d.id}`),
  ];
  return rutas.map((r) => ({ url: BASE + r, changeFrequency: "monthly", priority: r === "" ? 1 : 0.6 }));
}
