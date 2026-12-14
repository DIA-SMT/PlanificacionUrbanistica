import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Aviso, Container, Fuente, PageHeader } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { distritos, gruposDistritos } from "@/lib/data";

export const metadata: Metadata = {
  title: "Distritos urbanísticos",
  description: "Los distritos en que el Código de Planeamiento Urbano divide a San Miguel de Tucumán, con sus planillas de usos y de edificación.",
};

export default function DistritosPage() {
  const grupos = gruposDistritos();
  return (
    <>
      <PageHeader eyebrow="Zonificación" title="Distritos urbanísticos" description={`El Código divide la ciudad en distritos (Capítulo III). El portal reúne los ${distritos.length} que figuran en la documentación entregada, con sus planillas.`} />
      <Container className="pt-8">
        <Aviso className="mb-2">
          Para saber en qué distrito está un inmueble, consultá los <Link href="/mapa" className="font-bold text-primary hover:underline">planos de distritos</Link>. El portal todavía no ubica direcciones ni padrones: la delimitación oficial es la del Art. 19.º del Código.
        </Aviso>
        {grupos.map((g) => (
          <section key={g.grupo} className="pt-10" aria-label={g.grupo}>
            <h2 className="mb-4 text-xs font-extrabold uppercase tracking-[0.2em] text-accion">
              {g.grupo}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {g.distritos.map((d) => (
                <li key={d.codigo}>
                  <Link href={`/distritos/${d.codigo}`} className="group flex h-full items-center gap-4 rounded-lg bg-surface p-4 shadow-eu border border-trazo eu-tarjeta">
                    <span className={`grid size-14 shrink-0 place-items-center rounded-md border border-trazo bg-marfil font-serif text-lg font-semibold text-tinta`}>{d.codigo}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold leading-snug text-ink">{d.nombre}</span>
                      <span className="mt-0.5 block text-xs text-ink-soft">
                        {d.columnaUsos ? "Con planilla de usos" : "Usos: evaluación particular"} · {d.hojasEdificacion.length ? `${d.hojasEdificacion.length} hoja${d.hojasEdificacion.length > 1 ? "s" : ""} de edificación` : "sin planilla de edificación"}
                      </span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 eu-flecha-tarjeta eu-flecha text-accion" aria-hidden />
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
