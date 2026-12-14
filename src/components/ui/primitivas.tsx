import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, FileText, Info, TriangleAlert } from "lucide-react";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-[88rem] px-4 sm:px-6 lg:px-10 ${className}`}>{children}</div>;
}

/** Encabezado de sección con el estilo "Estudio urbano": antetítulo, titular con serifa y regla azul. */
export function SectionHeading({ id, eyebrow, title, description, action, as: Tag = "h2" }: { id?: string; eyebrow?: string; title: string; description?: ReactNode; action?: ReactNode; as?: "h1" | "h2" }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        {eyebrow && <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.2em] text-accion">{eyebrow}</p>}
        <Tag id={id} className={`eu-titular text-balance ${Tag === "h1" ? "text-[2.1rem] sm:text-[2.9rem]" : "text-[1.9rem] sm:text-[2.4rem]"}`}>
          {title}
        </Tag>
        <span className="eu-regla mt-4" aria-hidden />
        {description && <div className="mt-4 text-[1.05rem] leading-relaxed text-ink-soft">{description}</div>}
      </div>
      {action}
    </div>
  );
}

/** Encabezado de página interior: migas, título y bajada sobre el fondo marfil con textura de plano. */
export function PageHeader({ eyebrow, title, description, children, migas = [] }: { eyebrow: string; title: string; description?: ReactNode; children?: ReactNode; migas?: { href: string; label: string }[] }) {
  return (
    <div className="textura-plano border-b border-trazo">
      <Container className="pb-8 pt-6 sm:pb-10 sm:pt-8">
        <nav aria-label="Ruta de navegación" className="mb-5 text-sm text-ink-soft">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="eu-subrayado font-semibold hover:text-accion">
                Inicio
              </Link>
            </li>
            {migas.map((m) => (
              <li key={m.href} className="flex items-center gap-1.5">
                <span aria-hidden>/</span>
                <Link href={m.href} className="eu-subrayado font-semibold hover:text-accion">
                  {m.label}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <SectionHeading as="h1" eyebrow={eyebrow} title={title} description={description} />
        {children}
      </Container>
    </div>
  );
}

export function Pendiente({ children = "Pendiente de confirmación" }: { children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-ejecucion-bg px-2.5 py-1 text-xs font-bold text-ejecucion">
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {children}
    </span>
  );
}

export function Aviso({ tipo = "info", children, className = "" }: { tipo?: "info" | "advertencia" | "error"; children: ReactNode; className?: string }) {
  const cls = tipo === "advertencia" ? "border-l-4 border-amarillo-eu bg-tono-amarillo text-tono-amarillo-fg" : tipo === "error" ? "border-l-4 border-pendiente bg-pendiente-bg text-pendiente" : "border border-trazo bg-surface text-ink-soft";
  const Icon = tipo === "info" ? Info : TriangleAlert;
  return (
    <div role={tipo === "error" ? "alert" : undefined} className={`flex items-start gap-2 rounded-md px-4 py-3 text-sm leading-relaxed ${cls} ${className}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-lg border border-dashed border-trazo-fuerte bg-surface/70 px-6 py-12 text-center">
      {icon && <div className="mb-3 grid size-12 place-items-center rounded-md border border-trazo bg-marfil text-ink-soft">{icon}</div>}
      <p className="eu-titular text-xl">{title}</p>
      {children && <div className="mt-1.5 max-w-md text-ink-soft">{children}</div>}
    </div>
  );
}

/** Referencia a la hoja/diapositiva y documento de origen. Acompaña todo dato normativo. */
export function Fuente({ children, slide, className = "" }: { children?: ReactNode; slide?: number; className?: string }) {
  return (
    <p className={`flex items-start gap-1.5 text-xs leading-relaxed text-ink-soft ${className}`}>
      <FileText className="mt-0.5 size-3.5 shrink-0 text-accion" aria-hidden />
      <span>
        <span className="font-bold">Fuente:</span> {children ?? "Código de Planeamiento Urbano — Ordenanza N.º 2648/98 (texto ordenado a mayo de 2014)"}
        {slide ? `, diapositiva ${slide} de la presentación original` : ""}.{" "}
        <Link href="/normativa" className="eu-subrayado font-semibold text-accion">
          Ver documento
        </Link>
      </span>
    </p>
  );
}

// Botones del estilo "Estudio urbano": rectángulos de esquina suave, acción en azul y contornos finos.
export const btn = {
  primario: "group inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-accion px-6 py-3 font-bold text-sobre-solido transition hover:bg-tinta disabled:cursor-not-allowed disabled:opacity-50",
  sobreOscuro: "inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-white/85 px-6 py-3 font-bold text-white transition hover:bg-white hover:text-tinta-fija",
  secundario: "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-tinta px-5 py-2 font-bold text-tinta transition hover:bg-tinta hover:text-sobre-solido disabled:cursor-not-allowed disabled:opacity-50",
  azul: "inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-accion px-5 font-bold text-sobre-solido transition hover:bg-tinta disabled:cursor-not-allowed disabled:opacity-50",
  suave: "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-trazo bg-surface px-4 text-sm font-bold text-accion transition hover:border-accion",
  neutro: "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-trazo bg-surface px-4 text-sm font-bold text-tinta transition hover:border-tinta",
  texto: "inline-flex items-center gap-1.5 font-bold text-accion hover:underline",
};

export const campo = "h-11 w-full rounded-md border border-trazo-fuerte bg-surface px-3 text-[0.95rem] text-ink placeholder:text-ink-soft/70 focus:border-accion focus:outline-none focus:ring-2 focus:ring-accion/25 disabled:bg-marfil";
export const tarjeta = "rounded-lg border border-trazo bg-surface p-5 shadow-eu sm:p-6";

export function EnlaceFlecha({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`group ${btn.texto}`}>
      {children}
      <ArrowRight className="eu-flecha size-4" aria-hidden />
    </Link>
  );
}

export function Etiqueta({ children }: { children: ReactNode }) {
  return <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">{children}</span>;
}
