// Acceso de sólo lectura a los datos digitalizados. Es la fuente del portal público
// mientras no haya una base de datos configurada, y la semilla de Supabase después.
import "server-only";
import usosJson from "@data/usos.json";
import nomencladorJson from "@data/nomenclador.json";
import edificacionJson from "@data/edificacion.json";
import distritosJson from "@data/distritos.json";
import codigoJson from "@data/codigo.json";
import planosJson from "@data/planos.json";
import mediosJson from "@data/medios.json";
import circularJson from "@data/circular.json";
import inconsistenciasJson from "@data/inconsistencias.json";
import inventarioJson from "@data/inventario.json";
import type { Actividad, Calle, Circular, Cuadrante, DatosCodigo, DatosUsos, Distrito, HojaEdificacion, Inconsistencia, Medio } from "./types";

export const usos = usosJson as unknown as DatosUsos;
export const calles = nomencladorJson.calles as unknown as Calle[];
export const hojasEdificacion = edificacionJson.hojas as unknown as HojaEdificacion[];
export const distritos = distritosJson.distritos as unknown as Distrito[];
export const codigo = codigoJson as unknown as DatosCodigo;
export const cuadrantes = planosJson.cuadrantes as unknown as Cuadrante[];
export const planoGeneral = planosJson.general;
export const medios = mediosJson as unknown as Record<string, Medio>;
export const circular = circularJson as unknown as Circular;
export const inconsistencias = inconsistenciasJson as unknown as Inconsistencia[];
export const inventario = inventarioJson;

export const getDistrito = (codigo: string) => distritos.find((d) => d.codigo.toLowerCase() === codigo.toLowerCase());
export const getArticulo = (n: number) => codigo.articulos.find((a) => a.numero === n);
export const getHojaEdificacion = (id: string) => hojasEdificacion.find((h) => h.id === id);
export const getActividad = (id: string): Actividad | undefined => usos.actividades.find((a) => a.id === id);

/** Orden y rótulos de los grupos de distritos tal como aparecen en el Código. */
export const gruposDistritos = () => {
  const map = new Map<string, Distrito[]>();
  for (const d of distritos) {
    const g = (d.grupo || "Otros").replace(/^RESIDENCIAL EXCLUSIVO$/, "RESIDENCIALES EXCLUSIVOS");
    if (!map.has(g)) map.set(g, []);
    map.get(g)!.push(d);
  }
  return [...map.entries()].map(([grupo, lista]) => ({ grupo, distritos: lista.sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true })) }));
};

/** Ruta pública de un plano convertido a WebP. */
export const urlPlano = (media: string, mini = false) => `/planos/${media.replace(/\.png$/, "")}${mini ? "-mini" : ""}.webp`;
