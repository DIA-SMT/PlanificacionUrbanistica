import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, Building2, ClipboardCheck, FileText, Grid3x3, Map as MapIcon, Megaphone, Signpost } from "lucide-react";
import { Buscador } from "@/components/busqueda/Buscador";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { AbrirMigue } from "@/components/migue/AbrirMigue";
import { MigueAvatar } from "@/components/migue/MigueAvatar";
import { btn, Container, EmptyState, EnlaceFlecha, EstadoBadge, SectionHeading } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO, getInfoInstitucional } from "@/lib/config/institucional";
import { FAQ_INICIALES } from "@/lib/config/faq";
import { inventario, urlPlano, planoGeneral } from "@/lib/data";
import { DOCUMENTOS } from "@/lib/data/fuentes";
import { leerNovedades } from "@/lib/supabase/contenidos";

export const revalidate = 300;

const SERVICIOS = [
  { href: "/mapa", icon: MapIcon, tono: "azul", titulo: "Mapa urbanístico", texto: "Planos de distritos por cuadrante y plano base de la ciudad." },
  { href: "/uso-del-suelo", icon: Grid3x3, tono: "verde", titulo: "Usos del suelo", texto: `${inventario.totales.actividades} actividades en ${inventario.totales.hojasUsos} hojas, por distrito.` },
  { href: "/edificacion", icon: Building2, tono: "amarillo", titulo: "Indicadores de edificación", texto: "Alturas, retiros, tipologías y perfiles por distrito." },
  { href: "/tramites/factibilidad-comercial", icon: ClipboardCheck, tono: "violeta", titulo: "Factibilidad comercial", texto: "Armá el listado de documentación para tu caso." },
  { href: "/normativa/codigo", icon: BookOpen, tono: "azul", titulo: "Código de Planeamiento Urbano", texto: `Ordenanza N.º 2648/98: ${inventario.totales.articulos} artículos navegables.` },
  { href: "/nomenclador", icon: Signpost, tono: "verde", titulo: "Nomenclador de calles", texto: `${inventario.totales.calles} calles, pasajes y avenidas con su código.` },
] as const;

const TONO = {
  azul: "bg-tono-azul text-tono-azul-fg",
  verde: "bg-tono-verde text-tono-verde-fg",
  amarillo: "bg-tono-amarillo text-tono-amarillo-fg",
  violeta: "bg-tono-violeta text-tono-violeta-fg",
};

export default async function Inicio() {
  const [info, novedades] = await Promise.all([getInfoInstitucional(), leerNovedades(3)]);
  return (
    <>
      {/* Hero: composición sobre la cartografía oficial (plano de cuadrantes del Código) */}
      <section className="on-dark relative isolate overflow-hidden bg-institucional text-white">
        <div className="absolute inset-y-0 right-0 -z-20 hidden w-[58%] lg:block">
          <Image src={urlPlano(planoGeneral.media)} alt="" fill priority sizes="58vw" className="object-cover object-[50%_38%] opacity-55 mix-blend-luminosity" />
        </div>
        <div aria-hidden className="absolute inset-0 -z-10 lg:bg-[linear-gradient(90deg,var(--deco-azul-profundo)_0%,var(--smt-institucional)_30%,rgb(11_55_127/0.92)_44%,rgb(11_55_127/0.55)_66%,rgb(11_55_127/0.3)_100%)]" />
        <div aria-hidden className="absolute -left-40 -top-48 -z-10 size-[34rem] rounded-full bg-primary/35 blur-3xl" />
        <svg aria-hidden className="absolute left-0 top-0 -z-10 h-full w-[46%] opacity-[0.16]" viewBox="0 0 600 600" preserveAspectRatio="none">
          <path d="M0 0h260L0 420z" className="fill-deco-celeste" />
          <path d="M0 0h120L0 190z" className="fill-deco-azul" />
        </svg>

        <Container className="relative pb-28 pt-10 sm:pt-14 md:pb-36 lg:pb-44 lg:pt-20">
          <div className="max-w-[44rem]">
            <p className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em]">
              <span className="leaf" aria-hidden /> {info.dependencia}
            </p>
            <h1 className="mt-4 text-[2.5rem] font-extrabold leading-[1.04] tracking-[-0.03em] text-balance sm:text-6xl lg:text-[4.1rem]">Planificación Urbanística de San Miguel de Tucumán</h1>
            <p className="mt-5 max-w-xl text-[1.05rem] leading-relaxed text-white/95 sm:text-xl">Consultá la normativa urbanística, conocé los usos del suelo y accedé a la información necesaria para desarrollar tus proyectos en la ciudad.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/mapa" className={btn.primario}>
                Explorar mapa urbanístico
                <ArrowRight className="size-5 transition group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link href="/normativa" className={btn.sobreOscuro}>
                Consultar normativa
              </Link>
            </div>
          </div>
        </Container>
        <p className="absolute bottom-24 right-6 hidden text-xs text-white/70 lg:block">Plano de cuadrantes — Código de Planeamiento Urbano</p>

        <svg aria-hidden className="absolute inset-x-0 bottom-[-1px] h-20 w-full sm:h-28" viewBox="0 0 1440 120" preserveAspectRatio="none">
          <path d="M0 62C320 104 700 112 1040 76c160-17 290-40 400-62v34C1300 76 1150 98 1000 106 680 124 330 112 0 82z" className="fill-deco-celeste" />
          <path d="M0 80c330 34 690 44 1020 14 160-15 300-36 420-58v30c-130 26-260 44-410 56C700 146 330 132 0 96z" className="fill-deco-amarillo" />
          <path d="M0 94c330 32 700 40 1030 12 150-13 290-32 410-54V120H0z" className="fill-canvas" />
        </svg>
      </section>

      {/* Buscador inteligente, solapado sobre el hero */}
      <section aria-label="Buscador" className="relative z-20 -mt-12 sm:-mt-16">
        <Container>
          <div className="rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-lift)] ring-1 ring-line/70 sm:p-7">
            <Buscador variante="hero" />
          </div>
        </Container>
      </section>

      <section aria-labelledby="servicios-title" className="pt-16 sm:pt-24">
        <Container>
          <SectionHeading id="servicios-title" eyebrow="Servicios" title="Todo lo que podés consultar" description="La documentación oficial de la Dirección, organizada para buscar por calle, distrito o actividad." />
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {SERVICIOS.map((s) => (
              <li key={s.href}>
                <Link href={s.href} className={`group flex h-full items-center gap-4 rounded-[var(--radius-card)] p-5 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)] ${TONO[s.tono].split(" ")[0]}`}>
                  <span className={`grid size-14 shrink-0 place-items-center rounded-full bg-white/80 ${TONO[s.tono].split(" ")[1]}`}>
                    <s.icon className="size-7" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-lg font-extrabold text-ink">{s.titulo}</span>
                    <span className="block text-[0.92rem] leading-snug text-ink-soft">{s.texto}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section aria-label="Atención presencial" className="pt-16 sm:pt-24">
        <Container>
          <TarjetaAtencion />
        </Container>
      </section>

      <section aria-labelledby="docs-title" className="pt-16 sm:pt-24">
        <Container>
          <SectionHeading id="docs-title" eyebrow="Documentos destacados" title="La fuente original, siempre a mano" description="Cada dato del portal remite al documento, la hoja y la diapositiva de origen." action={<EnlaceFlecha href="/normativa">Ir a la biblioteca</EnlaceFlecha>} />
          <ul className="grid gap-4 lg:grid-cols-3">
            {DOCUMENTOS.map((d) => (
              <li key={d.id} className="flex flex-col rounded-[1.6rem] bg-white p-6 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
                <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary">
                  <FileText className="size-4" aria-hidden /> {d.tipo}
                </span>
                <h3 className="mt-3 text-lg font-extrabold leading-snug text-ink">{d.titulo}</h3>
                <p className="mt-2 flex-1 text-[0.92rem] leading-relaxed text-ink-soft">{d.descripcion}</p>
                <p className="mt-3 text-xs text-ink-soft">{d.version}</p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link href={`/normativa/documentos/${d.id}`} className={btn.suave}>
                    Ver ficha
                  </Link>
                  <EstadoBadge estado="pendiente_revision" />
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section aria-labelledby="novedades-title" className="pt-16 sm:pt-24">
        <Container>
          <SectionHeading id="novedades-title" eyebrow="Novedades" title="Avisos de la Dirección" description="Feriados, cambios excepcionales de atención y novedades institucionales." />
          {novedades.length === 0 ? (
            <EmptyState icon={<Megaphone className="size-6" aria-hidden />} title="No hay novedades publicadas">
              Cuando la Dirección publique un aviso lo vas a ver acá. La atención presencial habitual es {info.diasAtencion}.
            </EmptyState>
          ) : (
            <ul className="grid gap-4 lg:grid-cols-3">
              {novedades.map((n) => (
                <li key={n.id} className="rounded-[1.6rem] bg-white p-6 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
                  <p className="text-xs font-bold uppercase tracking-wide text-primary">{new Date(n.publicado_el).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}</p>
                  <h3 className="mt-2 text-lg font-extrabold text-ink">{n.titulo}</h3>
                  <p className="mt-2 whitespace-pre-line text-[0.95rem] leading-relaxed text-ink-soft">{n.cuerpo}</p>
                </li>
              ))}
            </ul>
          )}
        </Container>
      </section>

      <section aria-labelledby="faq-title" className="pt-16 sm:pt-24">
        <Container>
          <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
            <div>
              <SectionHeading id="faq-title" eyebrow="Preguntas frecuentes" title="Lo que más se consulta" action={<EnlaceFlecha href="/consultas">Ver todas</EnlaceFlecha>} />
              <div className="grid gap-3">
                {FAQ_INICIALES.slice(0, 4).map((f) => (
                  <details key={f.id} className="group rounded-2xl bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-extrabold text-ink">
                      {f.pregunta}
                      <ArrowRight className="size-4 shrink-0 text-primary transition group-open:rotate-90" aria-hidden />
                    </summary>
                    <p className="mt-3 leading-relaxed text-ink-soft">{f.respuesta}</p>
                    <p className="mt-2 text-xs text-ink-soft">Fuente: {f.fuente}</p>
                  </details>
                ))}
              </div>
            </div>
            <aside aria-labelledby="migue-title" className="on-dark self-start rounded-[1.6rem] bg-[linear-gradient(160deg,var(--smt-institucional),var(--deco-azul))] p-6 text-white sm:p-8">
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-amarillo">Asistente institucional</p>
              <h2 id="migue-title" className="mt-3 flex items-center gap-3 text-2xl font-extrabold tracking-[-0.02em]">
                <MigueAvatar tamano={56} /> Preguntale a Migue
              </h2>
              <p className="mt-3 leading-relaxed text-white/85">Responde con la documentación de la Dirección y te muestra de qué artículo o planilla sale cada respuesta.</p>
              <div className="mt-5 flex flex-wrap gap-2">
                {["¿Qué significa FOS?", "¿Qué documentación necesito para abrir un comercio?", "¿Qué días atienden?"].map((p) => (
                  <AbrirMigue key={p} pregunta={p} className="rounded-full bg-white/12 px-3.5 py-2 text-left text-sm font-semibold text-white ring-1 ring-white/30 transition hover:bg-white hover:text-institucional">
                    {p}
                  </AbrirMigue>
                ))}
              </div>
              <AbrirMigue className={`${btn.primario} mt-6`}>Abrir el asistente</AbrirMigue>
              <p className="mt-5 text-xs leading-relaxed text-white/70">{AVISO_ORIENTATIVO}</p>
            </aside>
          </div>
        </Container>
      </section>

      <section aria-labelledby="inst-title" className="pt-16 sm:pt-24">
        <Container>
          <div className="rounded-[2rem] bg-white p-7 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-10">
            <SectionHeading id="inst-title" eyebrow="Institucional" title={info.nombre} description={`Depende de la ${info.dependencia} de la ${info.municipio}. Este portal reúne la normativa urbanística de la ciudad y los requisitos para iniciar trámites ante la Dirección.`} />
            <div className="flex flex-wrap gap-3">
              <Link href="/institucional" className={btn.secundario}>
                Conocé la Dirección
              </Link>
              <Link href="/contacto" className={btn.neutro}>
                Contacto
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
