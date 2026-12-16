import type { Metadata } from "next";
import Link from "next/link";
import { Building, Landmark, Trees, UsersRound } from "lucide-react";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { btn, Container, PageHeader, Pendiente } from "@/components/ui/primitivas";

export const metadata: Metadata = {
  title: "Proyectos de gestión municipal",
  description: "Plazas, proyectos urbanos, edificios y proyectos participativos de la Dirección de Planificación Urbanística de San Miguel de Tucumán.",
};

// Las categorías las nombró la Dirección; los proyectos se cargan cuando los entregue.
const CATEGORIAS = [
  { id: "plazas", icono: Trees, titulo: "Plazas" },
  { id: "urbanos", icono: Landmark, titulo: "Proyectos urbanos" },
  { id: "edificios", icono: Building, titulo: "Edificios" },
  { id: "participativos", icono: UsersRound, titulo: "Proyectos participativos" },
] as const;

export default function ProyectosPage() {
  return (
    <>
      <PageHeader eyebrow="Proyectos de gestión municipal" title="Proyectos de la Dirección" description="Plazas, proyectos urbanos, edificios y proyectos participativos de la Dirección." />
      <Container className="pt-8">
        <ul className="grid gap-5 sm:grid-cols-2">
          {CATEGORIAS.map(({ id, icono: Icono, titulo }) => (
            <li key={id} id={id} className="scroll-mt-28 rounded-lg border border-trazo bg-surface p-6 shadow-eu">
              <span className="grid size-12 place-items-center rounded-md bg-accion text-sobre-solido" aria-hidden>
                <Icono className="size-6" />
              </span>
              <h2 className="mt-4 eu-titular text-[1.45rem] text-ink">{titulo}</h2>
              <p className="mt-3">
                <Pendiente>Pendiente de carga por la Dirección</Pendiente>
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-ink-soft">
          Todavía no hay proyectos cargados. Para consultar por un proyecto,{" "}
          <Link href="/contacto" className={btn.texto}>
            acercate a la Dirección
          </Link>
          .
        </p>

        <section aria-label="Atención presencial" className="pt-10">
          <TarjetaAtencion />
        </section>
      </Container>
    </>
  );
}
