import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, Download } from "lucide-react";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { Aviso, btn, Container, EmptyState, PageHeader, Pendiente, SectionHeading } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";

export const metadata: Metadata = {
  title: "Trámites",
  description: "Guías de trámites de la Dirección de Planificación Urbanística. Factibilidad de uso permitido para habilitación de actividad comercial.",
};

export default function TramitesPage() {
  return (
    <>
      <PageHeader eyebrow="Trámites" title="Preparate antes de ir a la Dirección" description="Guías para reunir la documentación correcta. Los trámites se presentan en forma presencial: el portal no inicia expedientes ni emite certificados." />
      <Container className="pt-8">
        <article className="grid gap-6 overflow-hidden rounded-[2rem] bg-white p-6 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em] text-primary">
              <span className="leaf h-3 w-5" aria-hidden /> Circular N.º 01
            </p>
            <h2 className="mt-2 flex items-start gap-3 text-2xl font-extrabold leading-tight tracking-[-0.02em] text-ink sm:text-[1.9rem]">
              <ClipboardCheck className="mt-1 size-7 shrink-0 text-primary" aria-hidden />
              Factibilidad de uso permitido para habilitación de actividad comercial
            </h2>
            <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">Respondé unas pocas preguntas y obtené el listado exacto de documentación para tu caso, un modelo de nota y un checklist para imprimir o guardar en PDF.</p>
          </div>
          <div className="flex flex-col gap-2.5">
            <Link href="/tramites/factibilidad-comercial" className={btn.primario}>
              Armar mi listado <ArrowRight className="size-4" aria-hidden />
            </Link>
            <a href="/api/documentos/circular-01" className={btn.secundario}>
              <Download className="size-4" aria-hidden /> Descargar la circular
            </a>
          </div>
        </article>

        <section aria-labelledby="otros-title" className="pt-14">
          <SectionHeading id="otros-title" eyebrow="Otros trámites" title="Más guías, cuando la Dirección las publique" />
          <EmptyState title="Todavía no hay otros trámites cargados">
            La documentación entregada sólo describe el trámite de factibilidad de uso permitido. <Pendiente>Pendiente de carga por la Dirección</Pendiente>
          </EmptyState>
        </section>

        <section aria-label="Atención presencial" className="pt-14">
          <TarjetaAtencion />
          <Aviso className="mt-4">{AVISO_ORIENTATIVO}</Aviso>
        </section>
      </Container>
    </>
  );
}
