import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ExploradorUsos } from "@/components/usos/ExploradorUsos";
import { Aviso, Container, EstadoBadge, Fuente, PageHeader } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { distritos, usos } from "@/lib/data";

export const metadata: Metadata = {
  title: "Usos del suelo",
  description: "Consultá qué actividades contemplan las planillas de usos del suelo del Código de Planeamiento Urbano para cada distrito de San Miguel de Tucumán.",
};

export default function UsosPage() {
  const hojas = usos.hojas.map((h) => ({ hoja: h.hoja, slide: h.slide, leyenda: h.leyenda, llamadasColumna: h.llamadasColumna, notas: h.notas }));
  const fuera = distritos.filter((d) => !d.columnaUsos).map((d) => ({ codigo: d.codigo, nombre: d.nombre }));
  const generales = usos.simbologia.filter((s) => (s.hojas?.length ?? 0) > 20);
  return (
    <>
      <PageHeader eyebrow="Usos del suelo" title="¿Qué actividades contempla cada distrito?" description={`Buscá entre las ${usos.actividades.length} actividades de las ${usos.totalHojas} hojas de las Planillas de Usos del Suelo. Mostramos el símbolo original de la planilla y lo que dice su leyenda.`}>
        <div className="flex flex-wrap items-center gap-3">
          <EstadoBadge estado="pendiente_revision" />
          <Link href="/uso-del-suelo/hoja/1" className="text-sm font-bold text-primary hover:underline">
            Recorrer las planillas hoja por hoja
          </Link>
        </div>
      </PageHeader>
      <Container className="pt-8">
        <Suspense fallback={<div className="skeleton h-40" aria-busy="true" />}>
          <ExploradorUsos actividades={usos.actividades} columnas={usos.columnas} categorias={usos.categorias} hojas={hojas} fueraDePlanilla={fuera} />
        </Suspense>

        <section aria-labelledby="simbologia-title" className="mt-12 grid gap-6 lg:grid-cols-2">
          <div className="rounded-[1.6rem] bg-white p-6 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
            <h2 id="simbologia-title" className="text-xl font-extrabold text-ink">
              <span className="leaf mr-3 align-middle" aria-hidden />
              Cómo leer los símbolos
            </h2>
            <p className="mt-2 text-sm text-ink-soft">Simbología general, tal como figura al pie de las planillas. Cada hoja puede sumar llamadas propias, que se muestran en la ficha de la actividad.</p>
            <dl className="mt-4 grid gap-3 text-sm">
              {generales.map((s, i) => (
                <div key={i} className="grid grid-cols-[5.5rem_1fr] gap-3">
                  <dt className="font-extrabold text-ink">{s.simbolo === "" ? "(celda en blanco)" : s.simbolo}</dt>
                  <dd className="text-ink-soft">{s.texto}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid content-start gap-4">
            <Aviso tipo="advertencia">
              <strong>Celdas sin símbolo.</strong> La leyenda de las planillas asigna “no permitido” a la celda en blanco. El portal no convierte esas celdas en una prohibición: las muestra como “sin símbolo en la planilla” hasta que la Dirección valide la digitalización.
            </Aviso>
            <Aviso>
              <strong>Distritos sin columna.</strong> {fuera.map((d) => d.codigo).join(", ")} no figuran en las planillas de usos: sus usos se rigen por disposiciones particulares y requieren evaluación de la Dirección (Art. 20.º).
            </Aviso>
            <Aviso>{AVISO_ORIENTATIVO} El resultado de esta consulta no es una factibilidad de uso.</Aviso>
            <blockquote className="texto-oficial rounded-2xl border-l-4 border-primary bg-white p-5 text-sm text-ink ring-1 ring-line/70">
              <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Texto oficial — introducción a las planillas</p>
              <p>{usos.introduccion}</p>
            </blockquote>
            <Fuente slide={69}>Planillas relativas al uso del suelo para cada distrito — Código de Planeamiento Urbano, Ordenanza N.º 2648/98 (texto ordenado a mayo de 2014)</Fuente>
          </div>
        </section>
      </Container>
    </>
  );
}
