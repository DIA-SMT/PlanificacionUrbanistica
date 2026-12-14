import type { Metadata } from "next";
import { Suspense } from "react";
import { BuscadorCalles } from "@/components/nomenclador/BuscadorCalles";
import { Aviso, Container, Fuente, PageHeader } from "@/components/ui/primitivas";
import { calles } from "@/lib/data";

export const metadata: Metadata = {
  title: "Nomenclador de calles",
  description: "Buscá calles de San Miguel de Tucumán por nombre o código: cuadrante, tramo y tipo según el nomenclador del Código de Planeamiento Urbano.",
};

export default function NomencladorPage() {
  const filas = calles.map(({ id, nombre, codigo, cuadrante, tramo, tipo, slide }) => ({ id, nombre, codigo, cuadrante, tramo, tipo, slide }));
  const aRevisar = calles.filter((c) => c.revisar.length).length;
  return (
    <>
      <PageHeader eyebrow="Nomenclador" title="Calles de la ciudad" description={`${calles.length} registros del nomenclador, con los mismos campos del original: nombre, código, cuadrante, tramo y tipo. Cada calle figura como se dice y, debajo, como la escribe el nomenclador (por apellido).`} />
      <Container className="pt-8">
        <Suspense fallback={<div className="skeleton h-40" aria-busy="true" />}>
          <BuscadorCalles calles={filas} />
        </Suspense>
        <div className="mt-8 grid gap-3">
          <Aviso>
            El nomenclador indica el cuadrante y el tramo de cada calle, <strong>no el distrito urbanístico</strong>. Una misma calle puede atravesar varios distritos: con “Ver en el plano” abrís el plano de la ciudad con la calle marcada para identificar el de tu cuadra, y con “¿Qué se permite acá?” consultás qué actividades admite.
            {aRevisar > 0 ? ` ${aRevisar} registros tienen observaciones de digitalización para revisar.` : ""}
          </Aviso>
          <Fuente>Nomenclador de calles — Código de Planeamiento Urbano (presentación 2017), diapositivas 163 a 167</Fuente>
        </div>
      </Container>
    </>
  );
}
