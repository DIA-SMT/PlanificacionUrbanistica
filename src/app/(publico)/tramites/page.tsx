import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, ClipboardCheck, ListChecks, MessageSquareText, Store } from "lucide-react";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { Aviso, btn, Container, PageHeader, Pendiente } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";

export const metadata: Metadata = {
  title: "Factibilidades",
  description: "Factibilidad de habilitación de una actividad comercial y factibilidad de proyectos ante la Dirección de Planificación Urbanística.",
};

export default function TramitesPage() {
  return (
    <>
      <PageHeader eyebrow="Normativa según el Código" title="Factibilidades" description="Preparate antes de ir a la Dirección: el trámite se presenta en persona." />
      <Container className="pt-8">
        <article className="grid gap-6 overflow-hidden rounded-lg bg-surface p-6 shadow-eu border border-trazo sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="mt-2 flex items-start gap-3 text-2xl eu-titular leading-tight text-ink sm:text-[1.9rem]">
              <ClipboardCheck className="mt-1 size-7 shrink-0 text-primary" aria-hidden />
              Factibilidad de habilitación de una actividad comercial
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

        <article className="mt-5 grid gap-4 rounded-lg border border-trazo bg-surface p-6 shadow-eu sm:p-9 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 className="flex items-start gap-3 text-2xl eu-titular leading-tight text-ink sm:text-[1.9rem]">
              <Building2 className="mt-1 size-7 shrink-0 text-primary" aria-hidden />
              Factibilidad de proyectos
            </h2>
            <p className="mt-3">
              <Pendiente>Pendiente de carga por la Dirección</Pendiente>
            </p>
          </div>
          <Link href="/tramites/factibilidad-proyectos" className={btn.neutro}>
            Ver más <ArrowRight className="size-4" aria-hidden />
          </Link>
        </article>

        <section aria-label="Atención presencial" className="pt-14">
          <TarjetaAtencion />
          <Aviso className="mt-4">{AVISO_ORIENTATIVO}</Aviso>
        </section>
      </Container>
    </>
  );
}
