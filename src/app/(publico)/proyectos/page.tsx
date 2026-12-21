import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Building, Landmark, Trees, UsersRound } from "lucide-react";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { btn, Container, PageHeader, Pendiente } from "@/components/ui/primitivas";
import { OBRAS_PARTICIPATIVAS, rutaLamina } from "@/lib/data/participativos";

export const metadata: Metadata = {
  title: "Proyectos de gestión municipal",
  description: "Plazas, proyectos urbanos, edificios y proyectos participativos de la Dirección de Planificación Urbanística de San Miguel de Tucumán.",
};

// Las categorías las nombró la Dirección; los proyectos se cargan cuando los entregue. Los
// participativos ya tienen sus renders y van aparte, más abajo.
const CATEGORIAS = [
  { id: "plazas", icono: Trees, titulo: "Plazas" },
  { id: "urbanos", icono: Landmark, titulo: "Proyectos urbanos" },
  { id: "edificios", icono: Building, titulo: "Edificios" },
] as const;

export default function ProyectosPage() {
  return (
    <>
      <PageHeader eyebrow="Proyectos de gestión municipal" title="Proyectos de la Dirección" description="Plazas, proyectos urbanos, edificios y proyectos participativos de la Dirección." />
      <Container className="pt-8">
        <ul className="grid gap-5 sm:grid-cols-3">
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
          Todavía no hay proyectos cargados en estas categorías. Para consultar por un proyecto,{" "}
          <Link href="/contacto" className={btn.texto}>
            acercate a la Dirección
          </Link>
          .
        </p>

        <section id="participativos" aria-labelledby="participativos-titulo" className="scroll-mt-28 pt-14">
          <div className="flex items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-md bg-accion text-sobre-solido" aria-hidden>
              <UsersRound className="size-6" />
            </span>
            <h2 id="participativos-titulo" className="eu-titular text-[1.75rem] text-ink">
              Proyectos participativos
            </h2>
          </div>
          <p className="mt-3 max-w-3xl leading-relaxed text-ink-soft">Las {OBRAS_PARTICIPATIVAS.length} obras del Presupuesto Participativo, una por distrito, con los renders de cada proyecto.</p>
          <ul className="mt-7 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {OBRAS_PARTICIPATIVAS.map((o) => (
              <li key={o.distrito} className="flex flex-col overflow-hidden rounded-[24px] border border-trazo bg-surface shadow-eu">
                <div className={o.laminas.length > 1 ? "grid grid-cols-2 gap-px bg-trazo" : ""}>
                  {o.laminas.map((n, i) => (
                    <a key={n} href={rutaLamina(n)} target="_blank" rel="noopener noreferrer" className="relative block aspect-[16/10] overflow-hidden bg-marfil">
                      <Image
                        src={rutaLamina(n)}
                        alt={`Render de la obra ${o.obra}${o.laminas.length > 1 ? ` (vista ${i + 1})` : ""}`}
                        fill
                        sizes="(min-width: 1280px) 28rem, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-500 hover:scale-105"
                      />
                    </a>
                  ))}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-accion">
                    Distrito {o.distrito} · Presupuesto Participativo{o.anio ? ` ${o.anio}` : ""}
                  </p>
                  <h3 className="mt-2 text-lg font-extrabold leading-snug text-ink">{o.obra}</h3>
                  {o.ubicacion && <p className="mt-1 text-[0.95rem] text-ink-soft">{o.ubicacion}</p>}
                  <p className="mt-auto pt-4 text-sm">{o.instancia ? <span className="font-bold text-ink">Instancia: {o.instancia}</span> : <Pendiente>Instancia: pendiente de informar</Pendiente>}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs italic text-ink-soft">Los renders son imágenes ilustrativas de cada proyecto. Tocá una imagen para verla completa.</p>
        </section>

        <section aria-label="Atención presencial" className="pt-10">
          <TarjetaAtencion />
        </section>
      </Container>
    </>
  );
}
