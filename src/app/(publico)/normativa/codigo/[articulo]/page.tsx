import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { EsquemasArticulo } from "@/components/normativa/EsquemasArticulo";
import { TextoOficial, VigenciaBadge } from "@/components/normativa/TextoOficial";
import { PlanillaTabla } from "@/components/planillas/PlanillaTabla";
import { BotonImprimir } from "@/components/ui/BotonImprimir";
import { Aviso, btn, Container, EstadoBadge, Fuente, PageHeader } from "@/components/ui/primitivas";
import { codigo, getArticulo } from "@/lib/data";

type Props = { params: Promise<{ articulo: string }> };

const numeroDe = (slug: string) => {
  const m = /^articulo-(\d{1,3})$/.exec(slug);
  return m ? Number(m[1]) : NaN;
};

// Sólo existen las rutas generadas: cualquier otra responde 404.
export const dynamicParams = false;
export const generateStaticParams = () => codigo.articulos.map((a) => ({ articulo: `articulo-${a.numero}` }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = getArticulo(numeroDe((await params).articulo));
  return a ? { title: `Art. ${a.numero}.º — ${a.titulo}`, description: a.parrafos[0]?.text.slice(0, 160) } : { title: "Artículo no encontrado" };
}

export default async function ArticuloPage({ params }: Props) {
  const a = getArticulo(numeroDe((await params).articulo));
  if (!a) notFound();
  const cap = codigo.capitulos.find((c) => c.numero === a.capitulo);
  const anterior = getArticulo(a.numero - 1);
  const siguiente = getArticulo(a.numero + 1);
  const rango = a.slides.length > 1 ? `diapositivas ${a.slides[0]} a ${a.slides[a.slides.length - 1]}` : `diapositiva ${a.slideInicio}`;
  return (
    <>
      <PageHeader
        eyebrow={cap ? `Capítulo ${cap.numero} · ${cap.titulo}` : "Código de Planeamiento Urbano"}
        title={`Art. ${a.numero}.º — ${a.titulo}`}
        migas={[
          { href: "/normativa", label: "Normativa" },
          { href: "/normativa/codigo", label: "Código" },
        ]}
      >
        <div className="flex flex-wrap items-center gap-2">
          <EstadoBadge estado={a.estado} />
          <VigenciaBadge />
          <span className="no-print">
            <BotonImprimir />
          </span>
        </div>
      </PageHeader>
      <Container className="pt-8">
        <article className="mx-auto max-w-4xl rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-9">
          <p className="mb-4 text-xs font-bold uppercase tracking-wide text-ink-soft">Texto oficial digitalizado</p>
          <TextoOficial parrafos={a.parrafos} />
          {a.tablas?.map((t, i) => (
            <div key={i} className="mt-6">
              <PlanillaTabla grid={t.grid} caption={`Tabla del Art. ${a.numero}.º (diapositiva ${t.slide})`} />
              <p className="mt-1 text-xs text-ink-soft">Tabla de la diapositiva {t.slide}.</p>
            </div>
          ))}
          {a.esquemas && a.esquemas.length > 0 && <EsquemasArticulo esquemas={a.esquemas} />}
          {a.graficosPendientes && a.graficosPendientes.length > 0 && (
            <Aviso tipo="advertencia" className="mt-6">
              Este artículo incluye gráficos en el original (diapositiva{a.graficosPendientes.length > 1 ? "s" : ""} {a.graficosPendientes.map((g) => g.slide).join(", ")}) que no pudieron reproducirse acá.{" "}
              <a href="/api/documentos/codigo-2017" className="font-bold underline">
                Descargá el documento original
              </a>{" "}
              para verlos.
            </Aviso>
          )}
          {a.revisar?.map((r) => (
            <Aviso key={r} tipo="advertencia" className="mt-3">
              {r}
            </Aviso>
          ))}
          <Fuente className="mt-6">
            Código de Planeamiento Urbano — {codigo.norma} ({codigo.version}), {rango} de la presentación original
          </Fuente>
        </article>
        <nav aria-label="Artículos contiguos" className="no-print mx-auto mt-6 flex max-w-4xl flex-wrap justify-between gap-3">
          {anterior ? (
            <Link href={`/normativa/codigo/articulo-${anterior.numero}`} className={btn.neutro}>
              <ArrowLeft className="size-4" aria-hidden /> Art. {anterior.numero}.º
            </Link>
          ) : (
            <span />
          )}
          <Link href="/normativa/codigo" className={btn.suave}>
            Índice
          </Link>
          {siguiente ? (
            <Link href={`/normativa/codigo/articulo-${siguiente.numero}`} className={btn.neutro}>
              Art. {siguiente.numero}.º <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </Container>
    </>
  );
}
