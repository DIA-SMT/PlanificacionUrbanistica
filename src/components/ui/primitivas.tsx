import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, FileText, Info, TriangleAlert } from "lucide-react";
import type { EstadoContenido } from "@/lib/data/types";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto max-w-[88rem] px-4 sm:px-6 lg:px-10 ${className}`}>{children}</div>;
}

export function SectionHeading({ id, eyebrow, title, description, action, as: Tag = "h2" }: { id?: string; eyebrow?: string; title: string; description?: ReactNode; action?: ReactNode; as?: "h1" | "h2" }) {
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        {eyebrow && (
          <p className="mb-2 flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em] text-primary">
            <span className="leaf h-3 w-5" aria-hidden />
            {eyebrow}
          </p>
        )}
        <Tag id={id} className="text-[1.9rem] font-extrabold leading-tight tracking-[-0.02em] text-balance text-ink sm:text-[2.4rem]">
          {!eyebrow && <span className="leaf mr-3 align-middle" aria-hidden />}
          {title}
        </Tag>
        {description && <div className="mt-3 text-[1.05rem] leading-relaxed text-ink-soft">{description}</div>}
      </div>
      {action}
    </div>
  );
}

/** Encabezado de página interior: migas, título y bajada sobre fondo claro con textura de plano. */
export function PageHeader({ eyebrow, title, description, children, migas = [] }: { eyebrow: string; title: string; description?: ReactNode; children?: ReactNode; migas?: { href: string; label: string }[] }) {
  return (
    <div className="textura-plano border-b border-line bg-white">
      <Container className="pb-8 pt-6 sm:pb-10 sm:pt-8">
        <nav aria-label="Ruta de navegación" className="mb-4 text-sm text-ink-soft">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link href="/" className="font-semibold hover:text-primary hover:underline">
                Inicio
              </Link>
            </li>
            {migas.map((m) => (
              <li key={m.href} className="flex items-center gap-1.5">
                <span aria-hidden>/</span>
                <Link href={m.href} className="font-semibold hover:text-primary hover:underline">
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

const ESTADOS: Record<EstadoContenido, { label: string; cls: string }> = {
  borrador: { label: "Borrador", cls: "bg-canvas text-ink-soft" },
  pendiente_revision: { label: "Pendiente de validación", cls: "bg-ejecucion-bg text-ejecucion" },
  validado: { label: "Validado por la Dirección", cls: "bg-finalizado-bg text-finalizado" },
  publicado: { label: "Publicado", cls: "bg-finalizado-bg text-finalizado" },
  archivado: { label: "Archivado", cls: "bg-canvas text-ink-soft" },
};

export function EstadoBadge({ estado, className = "" }: { estado: EstadoContenido; className?: string }) {
  const e = ESTADOS[estado];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${e.cls} ${className}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {e.label}
    </span>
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
  const cls = tipo === "advertencia" ? "bg-tono-amarillo text-tono-amarillo-fg" : tipo === "error" ? "bg-pendiente-bg text-pendiente" : "bg-canvas text-ink-soft";
  const Icon = tipo === "info" ? Info : TriangleAlert;
  return (
    <div role={tipo === "error" ? "alert" : undefined} className={`flex items-start gap-2 rounded-2xl px-4 py-3 text-sm leading-relaxed ${cls} ${className}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[var(--radius-card)] border border-dashed border-line bg-white/70 px-6 py-12 text-center">
      {icon && <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-canvas text-ink-soft">{icon}</div>}
      <p className="text-lg font-bold text-ink">{title}</p>
      {children && <div className="mt-1.5 max-w-md text-ink-soft">{children}</div>}
    </div>
  );
}

/** Referencia a la hoja/diapositiva y documento de origen. Acompaña todo dato normativo. */
export function Fuente({ children, slide, className = "" }: { children?: ReactNode; slide?: number; className?: string }) {
  return (
    <p className={`flex items-start gap-1.5 text-xs leading-relaxed text-ink-soft ${className}`}>
      <FileText className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
      <span>
        <span className="font-bold">Fuente:</span> {children ?? "Código de Planeamiento Urbano — Ordenanza N.º 2648/98 (texto ordenado a mayo de 2014)"}
        {slide ? `, diapositiva ${slide} de la presentación original` : ""}.{" "}
        <Link href="/normativa" className="font-semibold text-primary hover:underline">
          Ver documento
        </Link>
      </span>
    </p>
  );
}

export const btn = {
  primario: "group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-amarillo px-7 py-3 font-bold text-ink shadow-glow transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50",
  sobreOscuro: "inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-white/85 px-7 py-3 font-bold text-white transition hover:bg-white hover:text-institucional",
  secundario: "inline-flex min-h-11 items-center justify-center gap-2 rounded-full border-2 border-primary px-5 py-2 font-bold text-primary transition hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-50",
  azul: "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-primary px-5 font-bold text-white transition hover:bg-institucional disabled:cursor-not-allowed disabled:opacity-50",
  suave: "inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-tono-azul px-4 text-sm font-bold text-tono-azul-fg transition hover:bg-primary hover:text-white",
  neutro: "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-bold text-ink transition hover:border-primary/40",
  texto: "inline-flex items-center gap-1.5 font-bold text-primary hover:underline",
};

export const campo = "h-11 w-full rounded-xl border border-line bg-white px-3 text-[0.95rem] text-ink placeholder:text-ink-soft/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:bg-canvas";
export const tarjeta = "rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-6";

export function EnlaceFlecha({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`group ${btn.texto}`}>
      {children}
      <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

export function Etiqueta({ children }: { children: ReactNode }) {
  return <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">{children}</span>;
}
