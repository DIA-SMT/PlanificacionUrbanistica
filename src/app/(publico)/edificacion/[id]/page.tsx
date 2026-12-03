import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FichaEdificacion, tituloHoja } from "@/components/planillas/FichaEdificacion";
import { BotonImprimir } from "@/components/ui/BotonImprimir";
import { btn, Container, PageHeader } from "@/components/ui/primitivas";
import { getHojaEdificacion, hojasEdificacion } from "@/lib/data";
import { parametrosDe } from "@/lib/data/glosario";

type Props = { params: Promise<{ id: string }> };

// Sólo existen las rutas generadas: cualquier otra responde 404.
export const dynamicParams = false;
export const generateStaticParams = () => hojasEdificacion.map((h) => ({ id: h.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const h = getHojaEdificacion(id);
  return { title: h ? `Edificación — ${tituloHoja(h)}` : "Planilla no encontrada" };
}

export default async function HojaEdificacionPage({ params }: Props) {
  const { id } = await params;
  const hoja = getHojaEdificacion(id);
  if (!hoja) notFound();
  const relacionadas = hojasEdificacion.filter((h) => h.id !== hoja.id && h.distritos.some((d) => hoja.distritos.includes(d)));
  const params_ = parametrosDe(hoja);
  return (
    <>
      <PageHeader eyebrow="Planillas de edificación" title={tituloHoja(hoja)} description={`${hoja.grupo}${hoja.hoja ? ` · hoja ${hoja.hoja} de 34` : ""}`} migas={[{ href: "/edificacion", label: "Edificación" }]}>
        <div className="no-print flex flex-wrap gap-2.5">
          {hoja.distritos.map((d) => (
            <Link key={d} href={`/distritos/${d}`} className={btn.suave}>
              Distrito {d}
            </Link>
          ))}
          <BotonImprimir>Imprimir o guardar la ficha</BotonImprimir>
        </div>
      </PageHeader>
      <Container className="pt-8">
        <FichaEdificacion hoja={hoja} encabezado={false} />
        {params_.length > 0 && (
          <section aria-labelledby="param-title" className="mt-8">
            <h2 id="param-title" className="text-lg font-extrabold text-ink">Parámetros que trae esta planilla</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {params_.map((p) => (
                <li key={p.clave} className="rounded-2xl bg-white p-4 ring-1 ring-line/70">
                  <p className="font-bold text-ink">{p.nombre}</p>
                  <p className="mt-1 text-sm text-ink-soft">{p.sencillo}</p>
                  {p.articulo && (
                    <Link href={`/normativa/codigo/articulo-${p.articulo}`} className="mt-1 inline-block text-sm font-bold text-primary hover:underline">
                      Ver Art. {p.articulo}.º
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs font-semibold text-tono-violeta-fg">Explicaciones del portal en lenguaje sencillo — no son texto normativo.</p>
          </section>
        )}
        {relacionadas.length > 0 && (
          <section aria-labelledby="rel-title" className="mt-8">
            <h2 id="rel-title" className="text-lg font-extrabold text-ink">Hojas relacionadas</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {relacionadas.map((h) => (
                <li key={h.id}>
                  <Link href={`/edificacion/${h.id}`} className={btn.neutro}>
                    {tituloHoja(h)}
                    {h.hoja ? ` · hoja ${h.hoja}/34` : ""}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Container>
    </>
  );
}
