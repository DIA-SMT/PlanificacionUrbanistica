import type { Metadata } from "next";
import Link from "next/link";
import { VisorPlanos, type VistaPlano } from "@/components/mapa/VisorPlanos";
import { Aviso, Container, PageHeader } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { cuadrantes, gruposDistritos, medios, planoGeneral, urlPlano } from "@/lib/data";
import planoCiudad from "@data/plano-ciudad.json";
import { resumenDistritosPlano } from "@/lib/mapa/resumen-distritos";

export const metadata: Metadata = {
  title: "Mapa urbanístico",
  description: "Plano de toda la ciudad con los distritos, calles y numeración (octubre de 2023), con buscador de direcciones, y las láminas de distritos del Código de Planeamiento Urbano.",
};

const FUENTE_CODIGO = "Código de Planeamiento Urbano (presentación 2017)";

type Props = { searchParams: Promise<{ vista?: string; buscar?: string }> };

export default async function MapaPage({ searchParams }: Props) {
  const dim = (media: string) => medios[media] ?? { w: 1000, h: 1000 };
  const base = medios["plano-base-2023"];
  const vistas: VistaPlano[] = [
    { id: "ciudad", titulo: "Plano de la ciudad", grupo: "ciudad", url: "", w: planoCiudad.w, h: planoCiudad.h, zonas: [], fuente: "Plano base (lámina de AutoCAD)", fecha: "octubre de 2023", descarga: "/api/documentos/plano-base-2023" },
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
  const { vista, buscar } = await searchParams;
  // ?vista=NO abre directo la lámina de un cuadrante; ?buscar=… busca en el plano de la ciudad.
  const pedida = vista === "base" ? "ciudad" : vista;
  const inicial = !buscar && pedida && vistas.some((v) => v.id === pedida) ? pedida : "ciudad";
  const consulta = (buscar ?? "").slice(0, 120);

  return (
    <>
      <PageHeader eyebrow="Mapa urbanístico" title="Plano de distritos de la ciudad" description="Toda la ciudad en un solo plano: acercate hasta leer calles, numeración y distritos, o buscá una dirección. También están las láminas del Código 2017 por cuadrante y sector." />
      <Container className="pt-6">
        <VisorPlanos key={`${inicial}-${consulta}`} vistas={vistas} inicial={inicial} capasPdf={base?.capasPdf ?? []} buscar={consulta} distritos={resumenDistritosPlano()} />
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          <div className="grid content-start gap-3">
            <Aviso tipo="advertencia">
              <strong>Cómo funciona.</strong> Los colores salen de los polígonos de distrito del plano 2023 y de sus rótulos: al tocar una zona, te decimos qué distrito marca el plano ahí. El buscador usa los rótulos de calles y alturas para llevarte a la cuadra. Cerca de un límite, o si es para un trámite, confirmalo con la Dirección. Todavía no se puede ubicar un padrón.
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
