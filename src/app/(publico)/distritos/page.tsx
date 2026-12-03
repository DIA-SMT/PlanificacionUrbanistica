import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Aviso, Container, EstadoBadge, Fuente, PageHeader } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { distritos, gruposDistritos } from "@/lib/data";

export const metadata: Metadata = {
  title: "Distritos urbanísticos",
  description: "Los distritos en que el Código de Planeamiento Urbano divide a San Miguel de Tucumán, con sus planillas de usos y de edificación.",
};

const TONOS = ["bg-tono-azul text-tono-azul-fg", "bg-tono-verde text-tono-verde-fg", "bg-tono-amarillo text-tono-amarillo-fg", "bg-tono-violeta text-tono-violeta-fg"];

export default function DistritosPage() {
  const grupos = gruposDistritos();
  return (
    <>
      <PageHeader eyebrow="Zonificación" title="Distritos urbanísticos" description={`El Código divide la ciudad en distritos (Capítulo III). El portal reúne los ${distritos.length} que figuran en la documentación entregada, con sus planillas.`}>
        <EstadoBadge estado="pendiente_revision" />
      </PageHeader>
      <Container className="pt-8">
        <Aviso className="mb-2">
          Para saber en qué distrito está un inmueble, consultá los <Link href="/mapa" className="font-bold text-primary hover:underline">planos de distritos</Link>. El portal todavía no ubica direcciones ni padrones: la delimitación oficial es la del Art. 19.º del Código.
        </Aviso>
        {grupos.map((g, gi) => (
          <section key={g.grupo} className="pt-10" aria-label={g.grupo}>
            <h2 className="mb-4 flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em] text-primary">
              <span className="leaf h-3 w-5" aria-hidden /> {g.grupo}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {g.distritos.map((d) => (
                <li key={d.codigo}>
                  <Link href={`/distritos/${d.codigo}`} className="group flex h-full items-center gap-4 rounded-[var(--radius-card)] bg-white p-4 shadow-[var(--shadow-soft)] ring-1 ring-line/70 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                    <span className={`grid size-14 shrink-0 place-items-center rounded-2xl text-lg font-extrabold ${TONOS[gi % TONOS.length]}`}>{d.codigo}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold leading-snug text-ink">{d.nombre}</span>
                      <span className="mt-0.5 block text-xs text-ink-soft">
                        {d.columnaUsos ? "Con planilla de usos" : "Usos: evaluación particular"} · {d.hojasEdificacion.length ? `${d.hojasEdificacion.length} hoja${d.hojasEdificacion.length > 1 ? "s" : ""} de edificación` : "sin planilla de edificación"}
                      </span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-primary transition group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="mt-10 grid gap-3">
          <Aviso>{AVISO_ORIENTATIVO}</Aviso>
          <Fuente>Código de Planeamiento Urbano — Ordenanza N.º 2648/98, Capítulo III (Arts. 10.º a 19.º) e índices de planillas</Fuente>
        </div>
      </Container>
    </>
  );
}
