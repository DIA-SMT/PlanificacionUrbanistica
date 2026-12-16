import type { Metadata } from "next";
import Link from "next/link";
import { Home, Laptop, Users } from "lucide-react";
import { AbrirMigue } from "@/components/migue/AbrirMigue";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { Aviso, btn, Container, PageHeader } from "@/components/ui/primitivas";

export const metadata: Metadata = {
  title: "Asesoramiento técnico barrial",
  description: "El asesoramiento técnico barrial que la Dirección de Planificación Urbanística propone sumar, con soporte técnico al profesional y al vecino. Todavía no está vigente.",
};

function Estado() {
  return <span className="inline-flex min-h-7 items-center rounded-md bg-tono-amarillo px-2.5 text-xs font-bold uppercase tracking-wide text-tono-amarillo-fg">Propuesta · todavía no vigente</span>;
}

export default function AsesoramientoBarrialPage() {
  return (
    <>
      <PageHeader eyebrow="Asesoramiento técnico barrial" title="Asesoramiento técnico barrial" description="Lo que la Dirección quiere sumar para acompañar a los barrios. Todavía no está vigente: cuando se apruebe, acá vas a encontrar cómo pedirlo." />
      <Container className="pt-8">
        <Aviso tipo="advertencia">Todavía no está vigente y por ahora no se puede pedir. Para una consulta sobre tu caso, acercate a la Dirección.</Aviso>

        <ol className="mt-6 grid gap-5">
          <li id="consulta-barrial" className="scroll-mt-28 rounded-lg border border-trazo bg-surface p-5 shadow-eu sm:p-6">
            <Estado />
            <h2 className="mt-3 flex items-center gap-2.5 eu-titular text-[1.5rem] text-ink">
              <Home className="size-6 shrink-0 text-accion" aria-hidden /> Consulta técnica barrial
            </h2>
            <p className="mt-2 leading-relaxed text-ink-soft">La Dirección propone sumar una consulta técnica para los barrios. Los detalles se van a publicar cuando la propuesta se apruebe.</p>
          </li>

          <li id="soporte" className="scroll-mt-28 rounded-lg border border-trazo bg-surface p-5 shadow-eu sm:p-6">
            <Estado />
            <h2 className="mt-3 eu-titular text-[1.5rem] text-ink">Soporte técnico al profesional y al vecino</h2>
            <p className="mt-2 leading-relaxed text-ink-soft">Un acompañamiento técnico con dos modalidades, según quién consulte:</p>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              <li className="rounded-md border border-trazo bg-marfil p-4">
                <p className="flex items-center gap-2 font-bold text-ink">
                  <Laptop className="size-5 text-accion" aria-hidden /> Para profesionales: digital
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Soporte en línea para quienes trabajan con la normativa.</p>
              </li>
              <li className="rounded-md border border-trazo bg-marfil p-4">
                <p className="flex items-center gap-2 font-bold text-ink">
                  <Users className="size-5 text-accion" aria-hidden /> Para vecinos: personal
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Atención en persona, pensada para quienes no usan la web.</p>
              </li>
            </ul>
            <p className="mt-4 text-sm text-ink-soft">Mientras tanto, podés consultar el portal y preguntarle a Migue, o acercarte a la Dirección.</p>
            <p className="mt-2 flex flex-wrap gap-2">
              <AbrirMigue className={btn.suave}>Preguntarle a Migue</AbrirMigue>
              <Link href="/contacto" className={btn.neutro}>
                Atención y contacto
              </Link>
            </p>
          </li>
        </ol>

        <section aria-label="Atención presencial" className="pt-10">
          <TarjetaAtencion />
        </section>
      </Container>
    </>
  );
}
