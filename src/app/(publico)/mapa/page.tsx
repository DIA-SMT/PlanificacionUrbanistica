import type { Metadata } from "next";
import Link from "next/link";
import { VisorPlanos, type VistaPlano } from "@/components/mapa/VisorPlanos";
import { Aviso, Container, PageHeader } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { cuadrantes, gruposDistritos, medios, planoGeneral, urlPlano } from "@/lib/data";

export const metadata: Metadata = {
  title: "Mapa urbanístico",
  description: "Planos de distritos del Código de Planeamiento Urbano por cuadrante y sector, y plano base de la ciudad (octubre de 2023).",
};

const FUENTE_CODIGO = "Código de Planeamiento Urbano (presentación 2017)";

type Props = { searchParams: Promise<{ vista?: string }> };

export default async function MapaPage({ searchParams }: Props) {
  const dim = (media: string) => medios[media] ?? { w: 1000, h: 1000 };
  const vistas: VistaPlano[] = [
    { id: "general", titulo: planoGeneral.titulo, grupo: "general", url: urlPlano(planoGeneral.media), ...dim(planoGeneral.media), zonas: [], fuente: `${FUENTE_CODIGO}, diapositiva ${planoGeneral.slide}`, fecha: "sin fecha en la lámina", descarga: "/api/documentos/codigo-2017" },
  ];
  for (const c of cuadrantes) {
    vistas.push({
      id: c.id,
      titulo: `Cuadrante ${c.nombre}`,
      grupo: "cuadrante",
      cuadrante: c.id,
      url: urlPlano(c.media),
      ...dim(c.media),
      zonas: c.sectores.flatMap((s, i) => (s.zona ? [{ ...s.zona, destino: `${c.id}-${i + 1}`, etiqueta: `Cuadrante ${c.nombre}, sector ${i + 1}` }] : [])),
      fuente: `${FUENTE_CODIGO}, diapositiva ${c.slide}`,
      fecha: "sin fecha en la lámina",
      descarga: "/api/documentos/codigo-2017",
    });
    c.sectores.forEach((s, i) =>
      vistas.push({
        id: `${c.id}-${i + 1}`,
        titulo: `Cuadrante ${c.nombre} — sector ${i + 1}`,
        grupo: "sector",
        cuadrante: c.id,
        padre: c.id,
        url: urlPlano(s.media),
        ...dim(s.media),
        recorte: s.recorte,
        zonas: [],
        fuente: `${FUENTE_CODIGO}, diapositiva ${s.slide}`,
        fecha: "sin fecha en la lámina",
        descarga: "/api/documentos/codigo-2017",
      }),
    );
  }
  const base = medios["plano-base-2023"];
  if (base?.archivo) vistas.push({ id: "base", titulo: "Plano base de la ciudad", grupo: "base", url: `/planos/${base.archivo}`, w: base.w, h: base.h, zonas: [], fuente: "Plano base (lámina de AutoCAD)", fecha: "octubre de 2023", descarga: "/api/documentos/plano-base-2023" });

  const { vista } = await searchParams;
  // ?vista=NO abre directo un cuadrante (lo usa la consulta por ubicación).
  const inicial = vista && vistas.some((v) => v.id === vista) ? vista : "general";

  return (
    <>
      <PageHeader eyebrow="Mapa urbanístico" title="Planos de distritos de la ciudad" description="Recorré los planos oficiales por cuadrante y sector, o abrí el plano base de 2023. Son las láminas originales, sin alterar." />
      <Container className="pt-6">
        <VisorPlanos key={inicial} vistas={vistas} inicial={inicial} capasPdf={base?.capasPdf ?? []} />
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-3">
            <Aviso tipo="advertencia">
              <strong>Planos sin georreferenciación.</strong> Los documentos entregados no traen coordenadas, por eso se muestran como láminas y no sobre un mapa geográfico. El portal todavía no puede ubicar una dirección o un padrón dentro de un distrito.
            </Aviso>
            <Aviso>
              <strong>Parque 9 de Julio.</strong> Figura rotulado en los planos y con capas propias en el plano base, pero la documentación no incluye una lámina de detalle. Su tratamiento es el del Distrito Parque Urbano (<Link href="/distritos/PU" className="font-bold text-primary hover:underline">PU, Art. 17.º</Link>).
            </Aviso>
            <Aviso>{AVISO_ORIENTATIVO} La delimitación oficial de los distritos es la del Art. 19.º del Código.</Aviso>
          </div>
          <section className="rounded-lg bg-surface p-5 shadow-eu border border-trazo sm:p-6" aria-labelledby="ref-title">
            <h2 id="ref-title" className="text-lg eu-titular text-ink">
              Códigos de distrito que vas a ver en los planos
            </h2>
            <p className="mt-1 text-sm text-ink-soft">Los colores y tramas son los de cada lámina original. Tocá un código para abrir su ficha.</p>
            <dl className="mt-4 grid gap-3">
              {gruposDistritos().map((g) => (
                <div key={g.grupo}>
                  <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">{g.grupo}</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {g.distritos.map((d) => (
                      <Link key={d.codigo} href={`/distritos/${d.codigo}`} title={d.nombre} className="inline-flex min-h-9 items-center rounded-md border border-trazo bg-surface px-3 text-sm font-bold text-tinta transition hover:border-accion hover:text-accion">
                        {d.codigo}
                      </Link>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </Container>
    </>
  );
}
