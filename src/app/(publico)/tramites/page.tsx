import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardCheck, ListChecks, MessageSquareText, Store } from "lucide-react";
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
      <PageHeader eyebrow="Trámites" title="Preparate antes de ir a la Dirección" description="Armá tu listado de documentación en un minuto. El trámite se presenta en persona en la Dirección." />
      <Container className="pt-8">
        <article className="grid gap-6 overflow-hidden rounded-lg bg-surface p-6 shadow-eu border border-trazo sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="mt-2 flex items-start gap-3 text-2xl eu-titular leading-tight text-ink sm:text-[1.9rem]">
              <ClipboardCheck className="mt-1 size-7 shrink-0 text-primary" aria-hidden />
              Factibilidad de uso permitido para habilitación de actividad comercial
            </h2>
            <ol className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { icono: MessageSquareText, texto: "Contanos tu caso en 3 preguntas" },
                { icono: ListChecks, texto: "Te armamos el listado y la nota" },
                { icono: Store, texto: "Lo presentás en la Dirección" },
              ].map(({ icono: Icono, texto }, i) => (
                <li key={texto} className="flex items-center gap-3 rounded-md bg-marfil p-3 text-sm font-bold text-ink">
                  <span className="grid size-9 shrink-0 place-items-center rounded-md bg-accion text-sobre-solido" aria-hidden>
                    <Icono className="size-5" />
                  </span>
                  <span>
                    <span className="sr-only">Paso {i + 1}: </span>
                    {texto}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <Link href="/tramites/factibilidad-comercial" className={btn.primario}>
            Armar mi listado <ArrowRight className="size-4" aria-hidden />
          </Link>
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
