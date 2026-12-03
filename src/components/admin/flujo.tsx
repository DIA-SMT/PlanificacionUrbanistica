// Piezas compartidas por las pantallas con flujo de publicación (Server Components):
// botones de transición según el rol y filtro por estado.
import Link from "next/link";
import { BotonAccion } from "@/components/admin/Formulario";
import { transicionar } from "@/lib/admin/acciones/revision";
import { ESTADOS, ESTADOS_ETIQUETA, esEstado, transicionesDisponibles, type Rol, type TipoContenido } from "@/lib/auth/permisos";
import type { EstadoContenido } from "@/lib/data/types";

export type ParametrosBusqueda = Promise<{ [clave: string]: string | string[] | undefined }>;

/** Primer valor de un parámetro de la URL. */
export const unParametro = (v: string | string[] | undefined): string => (Array.isArray(v) ? (v[0] ?? "") : (v ?? ""));

/** Estado pedido en la URL, o null si no hay filtro (o el valor no es un estado). */
export function leerEstado(v: string | string[] | undefined): EstadoContenido | null {
  const s = unParametro(v);
  return esEstado(s) ? s : null;
}

/**
 * Botones de las transiciones que el rol puede ejecutar desde el estado actual.
 * Sólo decide qué se muestra: la acción y la base vuelven a verificar el permiso.
 */
export function AccionesFlujo({
  rol,
  tipo,
  familia,
  id,
  estado,
  omitir = [],
}: {
  rol: Rol | null;
  /** Clave de TIPOS_REVISION o TIPOS_MODULO (viaja en el formulario). */
  tipo: string;
  familia: TipoContenido;
  id: string;
  estado: EstadoContenido;
  /** Estados de destino que esta pantalla resuelve con otra acción. */
  omitir?: EstadoContenido[];
}) {
  const disponibles = transicionesDisponibles(rol, familia, estado).filter((t) => !omitir.includes(t.a));
  if (disponibles.length === 0) return null;
  return (
    <div className="flex flex-wrap items-start gap-2">
      {disponibles.map((t) => (
        <BotonAccion
          key={t.a}
          accion={transicionar}
          campos={{ tipo, id, de: t.de, a: t.a }}
          variante={t.a === "archivado" ? "peligro" : t.a === "publicado" || (t.a === "validado" && t.de === "pendiente_revision") ? "azul" : "neutro"}
          confirmar={
            t.a === "archivado"
              ? "¿Archivar este registro? Deja de estar disponible hasta que alguien con permiso de publicación lo restaure."
              : t.a === "publicado"
                ? "¿Publicar? A partir de ahora lo ve cualquier persona que entre al portal."
                : undefined
          }
        >
          {t.etiqueta}
        </BotonAccion>
      ))}
    </div>
  );
}

/** Filtro por estado con enlaces (conserva los demás parámetros). `totales` es opcional: sólo se muestra si se conoce. */
export function FiltroEstados({
  ruta,
  parametros,
  actual,
  totales,
}: {
  ruta: string;
  parametros?: Record<string, string | undefined>;
  actual: EstadoContenido | null;
  totales?: Partial<Record<EstadoContenido, number>>;
}) {
  const enlace = (estado: EstadoContenido | null) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(parametros ?? {})) if (v) q.set(k, v);
    if (estado) q.set("estado", estado);
    const s = q.toString();
    return s ? `${ruta}?${s}` : ruta;
  };
  const clase = (activo: boolean) =>
    `inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition ${activo ? "bg-primary text-white" : "border border-line bg-white text-ink hover:border-primary/40"}`;
  const todos = totales ? ESTADOS.reduce((s, e) => s + (totales[e] ?? 0), 0) : null;
  return (
    <nav aria-label="Filtrar por estado" className="flex flex-wrap gap-1.5">
      <Link href={enlace(null)} aria-current={actual === null ? "true" : undefined} className={clase(actual === null)}>
        Todos
        {todos !== null && <span className="tabular-nums opacity-80">{todos.toLocaleString("es-AR")}</span>}
      </Link>
      {ESTADOS.map((e) => (
        <Link key={e} href={enlace(e)} aria-current={actual === e ? "true" : undefined} className={clase(actual === e)}>
          {ESTADOS_ETIQUETA[e]}
          {totales && <span className="tabular-nums opacity-80">{(totales[e] ?? 0).toLocaleString("es-AR")}</span>}
        </Link>
      ))}
    </nav>
  );
}

/** Bloque plegable con el estilo del panel (formularios de edición dentro de un listado). */
export function Plegable({ titulo, children, abierto = false }: { titulo: string; children: React.ReactNode; abierto?: boolean }) {
  return (
    <details open={abierto} className="group rounded-2xl border border-line bg-white">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 text-sm font-bold text-primary hover:bg-canvas [&::-webkit-details-marker]:hidden">
        {titulo}
        <span aria-hidden className="text-ink-soft transition group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="border-t border-line p-4">{children}</div>
    </details>
  );
}

/** Clase del <select> del panel (misma altura y borde que `campo`). */
export const selector = "h-11 w-full rounded-xl border border-line bg-white px-3 text-[0.95rem] text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:bg-canvas";
