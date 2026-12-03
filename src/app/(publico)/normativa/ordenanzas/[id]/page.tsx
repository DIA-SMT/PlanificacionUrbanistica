import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TextoOficial, VigenciaBadge } from "@/components/normativa/TextoOficial";
import { BotonImprimir } from "@/components/ui/BotonImprimir";
import { Container, EstadoBadge, Fuente, PageHeader } from "@/components/ui/primitivas";
import { codigo } from "@/lib/data";

type Props = { params: Promise<{ id: string }> };

// Sólo existen las rutas generadas: cualquier otra responde 404.
export const dynamicParams = false;
export const generateStaticParams = () => codigo.anexos.map((o) => ({ id: o.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const o = codigo.anexos.find((x) => x.id === id);
  return { title: o ? `Ordenanza N.º ${o.numero}` : "Ordenanza no encontrada" };
}

export default async function OrdenanzaPage({ params }: Props) {
  const { id } = await params;
  const o = codigo.anexos.find((x) => x.id === id);
  if (!o) notFound();
  return (
    <>
      <PageHeader eyebrow="Anexo de ordenanzas" title={`Ordenanza N.º ${o.numero}`} migas={[{ href: "/normativa", label: "Normativa" }]}>
        <div className="flex flex-wrap items-center gap-2">
          <EstadoBadge estado={o.estado} />
          <VigenciaBadge />
          <span className="no-print">
            <BotonImprimir />
          </span>
        </div>
      </PageHeader>
      <Container className="pt-8">
        <article className="mx-auto max-w-4xl rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-9">
          <p className="mb-4 text-xs font-bold uppercase tracking-wide text-ink-soft">Texto oficial digitalizado</p>
          <TextoOficial parrafos={o.parrafos} />
          <Fuente slide={o.slideInicio} className="mt-6">
            Anexo de ordenanzas del Código de Planeamiento Urbano (presentación 2017)
          </Fuente>
        </article>
      </Container>
    </>
  );
}
