// Piezas de interfaz del panel (Server Components). Reutilizan los tokens y las primitivas
// del portal para que el panel se vea como parte del mismo sistema visual.
import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { Aviso, btn, tarjeta } from "@/components/ui/primitivas";
import { ESTADOS_ETIQUETA } from "@/lib/auth/permisos";
import type { EstadoContenido } from "@/lib/data/types";

/** Encabezado de cada pantalla del panel. */
export function Encabezado({ titulo, descripcion, accion }: { titulo: string; descripcion?: ReactNode; accion?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        <h1 className="text-[1.7rem] font-extrabold leading-tight tracking-[-0.02em] text-balance text-ink sm:text-[2rem]">
          <span className="leaf mr-3 align-middle" aria-hidden />
          {titulo}
        </h1>
        {descripcion && <div className="mt-2 leading-relaxed text-ink-soft">{descripcion}</div>}
      </div>
      {accion}
    </header>
  );
}

export function Tarjeta({ titulo, descripcion, children, className = "", id }: { titulo?: string; descripcion?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={`${tarjeta} ${className}`}>
      {titulo && <h2 className="text-lg font-extrabold tracking-[-0.01em] text-ink">{titulo}</h2>}
      {descripcion && <div className="mt-1 text-sm leading-relaxed text-ink-soft">{descripcion}</div>}
      <div className={titulo || descripcion ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

const ESTILO_ESTADO: Record<EstadoContenido, string> = {
  borrador: "bg-canvas text-ink-soft",
  pendiente_revision: "bg-ejecucion-bg text-ejecucion",
  validado: "bg-tono-azul text-tono-azul-fg",
  publicado: "bg-finalizado-bg text-finalizado",
  archivado: "bg-canvas text-ink-soft",
};

/** Estado del flujo con los rótulos del panel (distingue "Validado" de "Publicado"). */
export function EstadoFlujo({ estado }: { estado: EstadoContenido }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${ESTILO_ESTADO[estado]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {ESTADOS_ETIQUETA[estado]}
    </span>
  );
}

export function Etiqueta({ children, tono = "neutro" }: { children: ReactNode; tono?: "neutro" | "ok" | "pendiente" | "azul" }) {
  const cls = tono === "ok" ? "bg-finalizado-bg text-finalizado" : tono === "pendiente" ? "bg-ejecucion-bg text-ejecucion" : tono === "azul" ? "bg-tono-azul text-tono-azul-fg" : "bg-canvas text-ink-soft";
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>{children}</span>;
}

/** Aviso de error al leer de la base (no se muestra el detalle técnico). */
export function ErrorDeLectura({ children }: { children?: ReactNode }) {
  return <Aviso tipo="error">{children ?? "No se pudieron leer los datos. Verificá que las migraciones estén aplicadas y probá de nuevo."}</Aviso>;
}

/** Paginación por enlaces: conserva los demás parámetros de la URL. */
export function Paginacion({ ruta, parametros, pagina, total, tamano }: { ruta: string; parametros?: Record<string, string | undefined>; pagina: number; total: number; tamano: number }) {
  const paginas = Math.max(1, Math.ceil(total / tamano));
  if (total <= tamano && pagina === 1) return null;
  const enlace = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(parametros ?? {})) if (v) q.set(k, v);
    if (p > 1) q.set("pagina", String(p));
    const s = q.toString();
    return s ? `${ruta}?${s}` : ruta;
  };
  const desde = total === 0 ? 0 : (pagina - 1) * tamano + 1;
  const hasta = Math.min(pagina * tamano, total);
  return (
    <nav aria-label="Paginación" className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-ink-soft">
        {total === 0 ? "Sin registros" : `${desde}–${hasta} de ${total.toLocaleString("es-AR")}`} · página {Math.min(pagina, paginas)} de {paginas}
      </p>
      <div className="flex gap-2">
        {pagina > 1 ? (
          <Link href={enlace(pagina - 1)} className={btn.neutro}>
            <ChevronLeft className="size-4" aria-hidden />
            Anterior
          </Link>
        ) : (
          <span className={`${btn.neutro} pointer-events-none opacity-40`} aria-disabled="true">
            <ChevronLeft className="size-4" aria-hidden />
            Anterior
          </span>
        )}
        {pagina < paginas ? (
          <Link href={enlace(pagina + 1)} className={btn.neutro}>
            Siguiente
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        ) : (
          <span className={`${btn.neutro} pointer-events-none opacity-40`} aria-disabled="true">
            Siguiente
            <ChevronRight className="size-4" aria-hidden />
          </span>
        )}
      </div>
    </nav>
  );
}

/** Clases compartidas de las tablas del panel. */
export const tabla = {
  envoltorio: "overflow-x-auto rounded-2xl ring-1 ring-line/70",
  tabla: "w-full min-w-[40rem] border-collapse text-left text-sm",
  th: "bg-canvas px-4 py-3 text-xs font-bold uppercase tracking-wide text-ink-soft",
  td: "border-t border-line px-4 py-3 align-top text-ink",
};

export const areaTexto = "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-[0.95rem] leading-relaxed text-ink placeholder:text-ink-soft/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:bg-canvas";

/** Pantalla que reemplaza al panel cuando Supabase todavía no está configurado. */
export function ConfiguracionPendiente() {
  const faltantes = [
    { nombre: "NEXT_PUBLIC_SUPABASE_URL", falta: !process.env.NEXT_PUBLIC_SUPABASE_URL, para: "URL del proyecto de Supabase." },
    { nombre: "NEXT_PUBLIC_SUPABASE_ANON_KEY", falta: !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, para: "Clave pública (anon). Con ella y con la URL ya funciona el ingreso al panel." },
    { nombre: "SUPABASE_SERVICE_ROLE_KEY", falta: !process.env.SUPABASE_SERVICE_ROLE_KEY, para: "Clave de servicio, sólo en el servidor. Hace falta para dar de alta usuarios desde el panel y para correr el seed." },
  ];
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col justify-center px-4 py-12 sm:px-6">
      <div className={tarjeta}>
        <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-tono-amarillo text-tono-amarillo-fg">
          <Settings className="size-6" aria-hidden />
        </div>
        <h1 className="text-[1.7rem] font-extrabold leading-tight tracking-[-0.02em] text-ink">
          <span className="leaf mr-3 align-middle" aria-hidden />
          Configuración pendiente
        </h1>
        <p className="mt-3 leading-relaxed text-ink-soft">
          El panel de administración necesita una base de datos Supabase y todavía no está conectada. El portal público funciona igual: muestra la normativa digitalizada sin depender de la base.
        </p>

        <h2 className="mt-6 text-lg font-extrabold text-ink">Variables de entorno</h2>
        <ul className="mt-3 space-y-2">
          {faltantes.map((v) => (
            <li key={v.nombre} className="flex flex-col gap-1 rounded-2xl bg-canvas px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div>
                <code className="text-sm font-bold text-ink">{v.nombre}</code>
                <p className="text-sm leading-relaxed text-ink-soft">{v.para}</p>
              </div>
              <Etiqueta tono={v.falta ? "pendiente" : "ok"}>{v.falta ? "Falta" : "Configurada"}</Etiqueta>
            </li>
          ))}
        </ul>

        <h2 className="mt-6 text-lg font-extrabold text-ink">Cómo dejarlo listo</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 leading-relaxed text-ink-soft">
          <li>
            Creá un proyecto en Supabase y copiá las claves en <code className="font-bold text-ink">.env.local</code>.
          </li>
          <li>
            Aplicá las migraciones de <code className="font-bold text-ink">supabase/migrations</code>.
          </li>
          <li>
            Cargá los datos digitalizados con <code className="font-bold text-ink">node scripts/seed-supabase.mjs</code>.
          </li>
          <li>Creá la primera cuenta y asignale el rol de superadministrador.</li>
          <li>Reiniciá el servidor para que tome las variables.</li>
        </ol>
        <p className="mt-4 text-sm leading-relaxed text-ink-soft">
          El paso a paso completo está en el <code className="font-bold text-ink">README.md</code> del proyecto y en <code className="font-bold text-ink">docs/base-de-datos.md</code>.
        </p>

        <div className="mt-6">
          <Link href="/" className={btn.secundario}>
            Volver al portal
          </Link>
        </div>
      </div>
    </main>
  );
}
