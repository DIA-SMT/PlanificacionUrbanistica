import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Ruler } from "lucide-react";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { Aviso, btn, Container, EmptyState, PageHeader, Pendiente } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";

export const metadata: Metadata = {
  title: "Factibilidad de proyectos",
  description: "Factibilidad de proyectos ante la Dirección de Planificación Urbanística. La documentación del trámite todavía no está cargada.",
};

export default function FactibilidadProyectosPage() {
  return (
    <>
      <PageHeader eyebrow="Factibilidades" title="Factibilidad de proyectos" description="Factibilidad de proyectos según el Código de Planeamiento Urbano." migas={[{ href: "/tramites", label: "Factibilidades" }]} />
      <Container className="pt-8">
        <EmptyState icon={<Building2 className="size-6" aria-hidden />} title="Todavía no está cargada la documentación de este trámite">
          La Dirección todavía no entregó los requisitos de la factibilidad de proyectos. <Pendiente>Pendiente de carga por la Dirección</Pendiente>
        </EmptyState>
        <div className="mt-6 rounded-lg border border-trazo bg-surface p-5 shadow-eu sm:p-6">
          <p className="flex items-center gap-2 font-bold text-ink">
            <Ruler className="size-5 text-accion" aria-hidden /> Mientras tanto, podés revisar qué permite el Código en tu terreno
          </p>
          <p className="mt-3 flex flex-wrap gap-2.5">
            <Link href="/mapa" className={btn.primario}>
              Ver el distrito en el mapa
            </Link>
            <Link href="/edificacion" className={btn.neutro}>
              Indicadores de edificación
            </Link>
            <Link href="/uso-del-suelo" className={btn.neutro}>
              Usos del suelo
            </Link>
          </p>
        </div>

        <section aria-label="Atención presencial" className="pt-10">
          <TarjetaAtencion />
          <Aviso className="mt-4">{AVISO_ORIENTATIVO}</Aviso>
        </section>
      </Container>
    </>
  );
}
