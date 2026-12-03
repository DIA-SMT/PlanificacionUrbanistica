import type { Metadata } from "next";
import Link from "next/link";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { TextoOficial } from "@/components/normativa/TextoOficial";
import { Aviso, Container, EmptyState, Fuente, PageHeader, Pendiente, SectionHeading, tarjeta } from "@/components/ui/primitivas";
import { getInfoInstitucional } from "@/lib/config/institucional";
import { getArticulo, inconsistencias, inventario } from "@/lib/data";
import { DOCUMENTOS } from "@/lib/data/fuentes";

export const metadata: Metadata = {
  title: "La Dirección",
  description: "Dirección de Planificación Urbanística de la Municipalidad de San Miguel de Tucumán, Secretaría de Obras Públicas.",
};

export default async function InstitucionalPage() {
  const info = await getInfoInstitucional();
  const art1 = getArticulo(1);
  const totales = inventario.totales as Record<string, number>;
  const cifras: [string, number | undefined][] = [
    ["artículos del Código", totales.articulos],
    ["hojas de usos del suelo", totales.hojasUsos],
    ["actividades", totales.actividades],
    ["distritos", totales.distritos],
    ["calles en el nomenclador", totales.calles],
  ];
  return (
    <>
      <PageHeader eyebrow="Institucional" title={info.nombre} description={`${info.dependencia} · ${info.municipio}`} />
      <Container className="pt-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <section className={tarjeta} aria-labelledby="mision-title">
            <h2 id="mision-title" className="text-xl font-extrabold text-ink">
              <span className="leaf mr-3 align-middle" aria-hidden />
              Misión y funciones
            </h2>
            <div className="mt-4">
              <EmptyState title="Contenido institucional pendiente">
                La Dirección todavía no entregó el texto de misión, funciones y autoridades. <Pendiente>Pendiente de carga</Pendiente>
              </EmptyState>
            </div>
          </section>
          <section className={tarjeta} aria-labelledby="norma-title">
            <h2 id="norma-title" className="text-xl font-extrabold text-ink">
              <span className="leaf mr-3 align-middle" aria-hidden />
              La norma que aplica
            </h2>
            {art1 && (
              <>
                <p className="mt-2 text-xs font-bold uppercase tracking-wide text-ink-soft">Texto oficial — Art. 1.º: {art1.titulo}</p>
                <blockquote className="mt-3 border-l-4 border-primary pl-4 text-[0.95rem]">
                  <TextoOficial parrafos={art1.parrafos.slice(0, 2)} />
                </blockquote>
                <Link href="/normativa/codigo/articulo-1" className="mt-3 inline-block font-bold text-primary hover:underline">
                  Leer el artículo completo
                </Link>
              </>
            )}
          </section>
        </div>

        <section aria-labelledby="portal-title" className="pt-14">
          <SectionHeading id="portal-title" eyebrow="Sobre este portal" title="De dónde sale la información" description="Todo el contenido normativo proviene de los documentos entregados por la Dirección. Nada se completa con supuestos." />
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {cifras
              .filter(([, n]) => typeof n === "number")
              .map(([rotulo, n]) => (
                <li key={rotulo} className="rounded-2xl bg-white p-4 text-center shadow-[var(--shadow-soft)] ring-1 ring-line/70">
                  <p className="text-3xl font-extrabold tracking-[-0.02em] text-ink">{n}</p>
                  <p className="text-sm text-ink-soft">{rotulo}</p>
                </li>
              ))}
          </ul>
          <p className="mt-2 text-xs text-ink-soft">Cantidades digitalizadas de los documentos fuente. Digitalización del {new Date(inventario.generado).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}.</p>
          <ul className="mt-6 grid gap-3 lg:grid-cols-3">
            {DOCUMENTOS.map((d) => (
              <li key={d.id} className="rounded-2xl bg-white p-4 ring-1 ring-line/70">
                <Link href={`/normativa/documentos/${d.id}`} className="font-bold text-ink hover:text-primary hover:underline">
                  {d.titulo}
                </Link>
                <p className="mt-1 text-sm text-ink-soft">{d.version}</p>
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-3">
            <Aviso tipo="advertencia">
              <strong>Contenido en validación.</strong> La digitalización registró {inconsistencias.length} observaciones para revisar (celdas dudosas, gráficos que sólo están en el original, datos faltantes). Hasta que la Dirección valide cada ficha, se muestra como “pendiente de validación”.
            </Aviso>
            <Fuente>Documentos entregados por la Dirección de Planificación Urbanística</Fuente>
          </div>
        </section>

        <section aria-label="Atención presencial" className="pt-14">
          <TarjetaAtencion />
        </section>
      </Container>
    </>
  );
}
