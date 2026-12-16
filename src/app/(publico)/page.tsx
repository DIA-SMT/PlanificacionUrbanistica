// Portada "Estudio urbano" (opción 04): estudio de arquitectura llevado a un portal municipal.
// Todo lo que muestra sale de los datos del proyecto (inventario, documentos, FAQ, datos
// institucionales): la ilustración y el esquema de capas son conceptuales, no mapas.
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Building2, Home, Mail, MapPin, Navigation, Plus } from "lucide-react";
import { Buscador } from "@/components/busqueda/Buscador";
import { EsquemaCapas, type CapaInfo } from "@/components/inicio/EsquemaCapas";
import { HeroIlustracion } from "@/components/inicio/HeroIlustracion";
import { Revelar } from "@/components/inicio/Revelar";
import { AbrirMigue } from "@/components/migue/AbrirMigue";
import { MigueAvatar } from "@/components/migue/MigueAvatar";
import { Pendiente } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO, enlaceComoLlegar, getInfoInstitucional } from "@/lib/config/institucional";
import { FAQ_INICIALES } from "@/lib/config/faq";
import { inventario } from "@/lib/data";
import { DOCUMENTOS } from "@/lib/data/fuentes";
import { leerNovedades } from "@/lib/supabase/contenidos";

export const revalidate = 300;

const MARCO = "mx-auto w-full max-w-[82rem] px-5 sm:px-8 lg:px-12 xl:px-16";
const T = inventario.totales;

const boton = {
  accion: "group inline-flex min-h-12 items-center justify-center gap-1.5 rounded-md bg-accion px-3.5 py-3 text-[0.94rem] font-bold text-sobre-solido transition hover:bg-tinta sm:gap-2 sm:px-6 sm:text-base",
  contorno: "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-md border border-tinta px-3.5 py-3 text-[0.94rem] font-bold text-tinta transition hover:bg-tinta hover:text-sobre-solido sm:gap-2 sm:px-6 sm:text-base",
};

function Encabezado({ id, eyebrow, titulo, bajada, accion }: { id: string; eyebrow: string; titulo: ReactNode; bajada?: string; accion?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 sm:mb-10">
      <div className="max-w-2xl">
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-accion">{eyebrow}</p>
        <h2 id={id} className="eu-titular mt-3 text-[2rem] sm:text-[2.6rem]">
          {titulo}
        </h2>
        <span className="eu-regla mt-4" aria-hidden />
        {bajada && <p className="mt-4 text-[1.02rem] leading-relaxed text-ink-soft">{bajada}</p>}
      </div>
      {accion}
    </div>
  );
}

function EnlaceRegla({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center gap-2 font-bold text-accion">
      <span className="eu-subrayado">{children}</span>
      <ArrowRight className="eu-flecha size-4" aria-hidden />
    </Link>
  );
}

// Los tres ejes de funciones de la Dirección.
const PUERTAS = [
  {
    n: "01",
    icono: MapPin,
    nombre: "Normativa según el Código",
    titulo: "Consultas de normativa y factibilidades de habilitación y de proyectos",
    href: "/uso-del-suelo/ubicacion",
    accion: "¿Se permite en mi ubicación?",
    extra: [
      { href: "/mapa", label: "Mapa de distritos" },
      { href: "/edificacion", label: "Edificación" },
      { href: "/tramites", label: "Factibilidades" },
    ],
  },
  {
    n: "02",
    icono: Building2,
    nombre: "Proyectos de gestión municipal",
    titulo: "Plazas, proyectos urbanos, edificios y proyectos participativos",
    href: "/proyectos",
    accion: "Ver los proyectos",
    extra: [],
  },
  {
    n: "03",
    icono: Home,
    nombre: "Asesoramiento técnico barrial",
    titulo: "Acompañamiento técnico para los barrios, al profesional y al vecino",
    href: "/asesoramiento-barrial",
    accion: "Conocer la propuesta",
    nota: "Propuesta: todavía no está vigente.",
    extra: [],
  },
] as const;

const CAPAS: CapaInfo[] = [
  {
    id: "territorio",
    nombre: "Territorio",
    titulo: "Dónde está cada cosa",
    texto: `Los planos de distritos de los ${T.planosCuadrante} cuadrantes (${T.planosSector} láminas de sector), el plano base de la ciudad y el nomenclador con ${T.calles} calles, pasajes y avenidas.`,
    enlaces: [
      { href: "/mapa", label: "Mapa urbanístico" },
      { href: "/distritos", label: "Distritos" },
      { href: "/nomenclador", label: "Nomenclador de calles" },
    ],
  },
  {
    id: "edificacion",
    nombre: "Edificación",
    titulo: "Qué se puede construir",
    texto: `Las planillas de edificación de los ${T.distritos} distritos: alturas, retiros, tipologías y perfiles, tal como figuran en el Código de Planeamiento Urbano.`,
    enlaces: [
      { href: "/edificacion", label: "Indicadores de edificación" },
      { href: "/normativa/codigo", label: "Código de Planeamiento Urbano" },
    ],
  },
  {
    id: "usos",
    nombre: "Usos del suelo",
    titulo: "Qué actividades admite cada distrito",
    texto: `${T.actividades} actividades en ${T.hojasUsos} hojas de usos del suelo, con la simbología original de cada planilla. Una celda vacía no se interpreta como permitida ni como prohibida.`,
    enlaces: [
      { href: "/uso-del-suelo", label: "Usos del suelo" },
      { href: "/tramites/factibilidad-comercial", label: "Factibilidad de uso permitido" },
    ],
  },
];

const NOMBRE_CORTO: Record<string, { nombre: string; uso: string }> = {
  "codigo-2017": { nombre: "Código de Planeamiento Urbano", uso: "Texto del Código, planillas de usos y de edificación, planos y calles." },
  "plano-base-2023": { nombre: "Plano base", uso: "Lámina de la ciudad con manzanas, calles y códigos de distrito." },
  "circular-01": { nombre: "Circular de factibilidad", uso: "Documentación para pedir la factibilidad de uso permitido." },
};

const PREGUNTAS_MIGUE = ["¿Qué significa FOS?", "¿Qué documentación necesito para abrir un comercio?", "¿Qué días atienden?"];

export default async function Inicio() {
  const [info, novedades] = await Promise.all([getInfoInstitucional(), leerNovedades(3)]);
  const direccion = info.direccion.estado === "confirmado" ? info.direccion.valor : null;
  const horarios = info.horarios.estado === "confirmado" ? info.horarios.valor : null;
  const comoLlegar = enlaceComoLlegar(info);

  return (
    <div className="eu bg-marfil text-tinta">
      {/* ─────────────── 2. Hero arquitectónico */}
      <section data-hero aria-labelledby="hero-titulo" className="relative isolate z-10">
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
          <Image src="/images/estudio-urbano/fondo-planos.png" alt="" fill sizes="100vw" className="object-cover object-right-bottom opacity-90 oscuro:opacity-20 oscuro:invert oscuro:hue-rotate-180" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--eu-marfil)_18%,color-mix(in_srgb,var(--eu-marfil)_60%,transparent)_55%,color-mix(in_srgb,var(--eu-marfil)_15%,transparent)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-24 bg-[linear-gradient(to_top,var(--eu-marfil),transparent)]" />
        </div>

        <div className={`${MARCO} grid items-center gap-6 pb-2 pt-7 sm:gap-8 sm:pb-4 sm:pt-12 lg:grid-cols-[46fr_54fr] lg:gap-6 lg:pb-2 lg:pt-14`}>
          <div className="relative z-10">
            <p className="eu-entrada flex items-center gap-2.5 text-xs font-extrabold uppercase tracking-[0.22em] text-accion" style={{ ["--i" as string]: 0 }}>
              <span className="inline-block h-2.5 w-2.5 bg-amarillo-eu" aria-hidden />
              Planificación Urbanística
            </p>
            <p className="eu-entrada mt-2 text-sm text-ink-soft" style={{ ["--i" as string]: 0 }}>
              {info.nombre} · {info.municipio}
            </p>
            <h1 id="hero-titulo" className="eu-titular eu-entrada mt-5 text-[clamp(2.1rem,9.4vw,3.6rem)] lg:text-[clamp(2.6rem,4vw,3.6rem)] lg:[&>span]:whitespace-nowrap" style={{ ["--i" as string]: 1 }}>
              <span className="block">Pensar la ciudad.</span>
              <span className="block">Proyectar el futuro.</span>
            </h1>
            <span className="eu-regla eu-entrada mt-6" style={{ ["--i" as string]: 2 }} aria-hidden />
            <p className="eu-entrada mt-4 max-w-md text-[1.05rem] leading-relaxed text-ink-soft sm:mt-5 sm:text-[1.15rem]" style={{ ["--i" as string]: 2 }}>
              Consultá usos del suelo, edificación y normativa de San Miguel de Tucumán.
            </p>
            <div className="eu-entrada mt-6 flex flex-wrap gap-2.5 sm:mt-7 sm:gap-3" style={{ ["--i" as string]: 3 }}>
              <Link href="/mapa" className={boton.accion}>
                Explorar mapa
                <ArrowRight className="eu-flecha size-5" aria-hidden />
              </Link>
              <Link href="/normativa" className={boton.contorno}>
                Consultar normativa
              </Link>
            </div>
          </div>
          <HeroIlustracion />
        </div>

        <div className={`${MARCO} relative z-20 pb-10 pt-4 sm:pb-12`}>
          <div className="eu-entrada" style={{ ["--i" as string]: 4 }}>
            <Buscador variante="estudio" />
          </div>
        </div>
      </section>

      {/* ─────────────── 3. Tres puertas de entrada */}
      <section aria-labelledby="puertas-titulo" className="pt-4 sm:pt-6">
        <div className={MARCO}>
          <h2 id="puertas-titulo" className="sr-only">
            Por dónde empezar
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PUERTAS.map((p, i) => (
              <Revelar as="li" key={p.n} i={i} className={`eu-tarjeta relative flex flex-col rounded-lg border border-trazo bg-surface p-6 shadow-eu ${i === 2 ? "sm:col-span-2 lg:col-span-1" : ""}`}>
                <div className="flex items-start justify-between">
                  <span className="font-serif text-sm font-semibold text-ink-soft">{p.n}</span>
                  <ArrowRight className="eu-flecha-tarjeta eu-flecha size-5 text-accion" aria-hidden />
                </div>
                <div className="mt-4 flex gap-4">
                  <p.icono className="mt-1 size-9 shrink-0 text-tinta" strokeWidth={1.4} aria-hidden />
                  <div className="border-l border-trazo pl-4">
                    <h3 className="eu-titular text-[1.45rem]">{p.nombre}</h3>
                    <p className="mt-1 leading-snug text-ink-soft">{p.titulo}</p>
                  </div>
                </div>
                {"nota" in p && <p className="mt-4 text-sm text-ink-soft">{p.nota}</p>}
                <div className="mt-auto pt-5">
                  {/* El enlace principal cubre toda la tarjeta; los secundarios quedan por encima. */}
                  <Link href={p.href} className="font-bold text-accion after:absolute after:inset-0 after:rounded-lg">
                    <span className="eu-subrayado">{p.accion}</span>
                  </Link>
                  {p.extra.length > 0 && (
                  <p className="relative z-10 mt-2 flex flex-wrap gap-x-4 text-sm text-ink-soft">
                    <span>También:</span>
                    {p.extra.map((e) => (
                      <Link key={e.href} href={e.href} className="eu-subrayado font-semibold text-tinta hover:text-accion">
                        {e.label}
                      </Link>
                    ))}
                  </p>
                  )}
                </div>
              </Revelar>
            ))}
          </ul>
        </div>
      </section>

      {/* ─────────────── 4. Capas de información */}
      <section aria-labelledby="capas-titulo" className="pt-20 sm:pt-28">
        <div className={MARCO}>
          <Revelar>
            <Encabezado id="capas-titulo" eyebrow="Información de la ciudad" titulo="Tres capas, una misma ciudad" bajada="El territorio, lo que se puede construir y lo que se puede hacer en cada lugar están conectados. Elegí una capa para ver qué información hay y dónde encontrarla." />
          </Revelar>
          <EsquemaCapas capas={CAPAS} />
        </div>
      </section>

      {/* ─────────────── 5. Migue */}
      <section aria-labelledby="migue-titulo" className="pt-20 sm:pt-28">
        <div className={MARCO}>
          <Revelar className="on-dark relative overflow-hidden rounded-lg bg-panel text-white">
            <svg aria-hidden focusable="false" className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]" preserveAspectRatio="none">
              <defs>
                <pattern id="migue-grilla" width="36" height="36" patternUnits="userSpaceOnUse">
                  <path d="M36 0H0V36" fill="none" stroke="#fff" strokeWidth="0.6" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#migue-grilla)" />
            </svg>
            <div className="relative grid gap-8 p-7 sm:p-10 lg:grid-cols-[auto_1fr] lg:gap-12 lg:p-14">
              <div className="flex items-center gap-5 lg:block">
                <MigueAvatar tamano={128} className="hidden ring-4 ring-amarillo-eu sm:inline-block" />
                <MigueAvatar tamano={80} className="ring-4 ring-amarillo-eu sm:hidden" />
                <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-amarillo-eu lg:mt-5">Asistente virtual</p>
              </div>
              <div>
                <h2 id="migue-titulo" className="font-serif text-[2rem] font-semibold leading-tight tracking-[-0.02em] sm:text-[2.6rem]">
                  Migue te orienta
                </h2>
                <p className="mt-3 max-w-xl text-[1.05rem] leading-relaxed text-white/85">Responde con la documentación de la Dirección y te muestra de qué artículo, planilla o documento sale cada respuesta.</p>
                <ul className="mt-6 grid gap-2 sm:grid-cols-3">
                  {PREGUNTAS_MIGUE.map((p) => (
                    <li key={p}>
                      <AbrirMigue pregunta={p} className="group flex h-full min-h-14 w-full items-center justify-between gap-3 rounded-md border border-white/30 px-4 py-3 text-left font-semibold text-white transition hover:border-white hover:bg-white hover:text-tinta-fija">
                        <span>{p}</span>
                        <ArrowRight className="eu-flecha size-4 shrink-0" aria-hidden />
                      </AbrirMigue>
                    </li>
                  ))}
                </ul>
                <p className="mt-6 max-w-2xl text-xs leading-relaxed text-white/70">{AVISO_ORIENTATIVO}</p>
              </div>
            </div>
          </Revelar>
        </div>
      </section>

      {/* ─────────────── 6. Documentación */}
      <section aria-labelledby="docs-titulo" className="pt-20 sm:pt-28">
        <div className={MARCO}>
          <Revelar>
            <Encabezado id="docs-titulo" eyebrow="Documentación" titulo="Los documentos de origen" bajada="Cada dato del portal remite al documento, la hoja o la diapositiva de donde sale." accion={<EnlaceRegla href="/normativa">Ir a la biblioteca</EnlaceRegla>} />
          </Revelar>
          <ul className="grid gap-4 md:grid-cols-3">
            {DOCUMENTOS.map((d, i) => {
              const corto = NOMBRE_CORTO[d.id] ?? { nombre: d.titulo, uso: d.descripcion };
              return (
                <Revelar as="li" key={d.id} i={i} className="eu-tarjeta relative flex flex-col rounded-lg border border-trazo bg-surface p-5 shadow-eu">
                  <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">{d.tipo}</p>
                  <h3 className="eu-titular mt-2 text-xl">{corto.nombre}</h3>
                  <p className="mt-1.5 text-[0.95rem] leading-snug text-ink-soft">{corto.uso}</p>
                  <p className="mt-3 text-xs text-ink-soft">{d.version}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                    <Link href={`/normativa/documentos/${d.id}`} className="inline-flex min-h-11 items-center gap-1.5 font-bold text-accion after:absolute after:inset-0 after:rounded-lg">
                      Ver ficha
                      <ArrowRight className="eu-flecha-tarjeta eu-flecha size-4" aria-hidden />
                    </Link>
                  </div>
                </Revelar>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ─────────────── 7. Preguntas frecuentes y novedades */}
      <section aria-labelledby="faq-titulo" className="pt-20 sm:pt-28">
        <div className={`${MARCO} grid gap-6 lg:grid-cols-[1fr_1.5fr] lg:gap-16`}>
          <Revelar>
            <Encabezado id="faq-titulo" eyebrow="Preguntas frecuentes" titulo="Lo que más se consulta" accion={<EnlaceRegla href="/consultas">Ver todas las preguntas</EnlaceRegla>} />
          </Revelar>
          <Revelar className="border-t border-trazo-fuerte">
            {FAQ_INICIALES.slice(0, 5).map((f) => (
              <details key={f.id} className="group border-b border-trazo-fuerte">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1.05rem] font-bold text-tinta hover:text-accion [&::-webkit-details-marker]:hidden">
                  {f.pregunta}
                  <Plus className="size-5 shrink-0 text-accion transition-transform duration-300 group-open:rotate-45" aria-hidden />
                </summary>
                <div className="pb-5 pr-8">
                  <p className="leading-relaxed text-ink-soft">{f.respuesta}</p>
                  <p className="mt-2 text-xs text-ink-soft">Fuente: {f.fuente}</p>
                </div>
              </details>
            ))}
          </Revelar>
        </div>

        {novedades.length > 0 && (
          <div className={`${MARCO} pt-16`}>
            <h2 className="eu-titular text-[1.75rem]">Novedades de la Dirección</h2>
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {novedades.map((n) => (
                <li key={n.id} className="rounded-lg border border-trazo bg-surface p-5">
                  <p className="text-xs font-bold uppercase tracking-wide text-accion">{new Date(n.publicado_el).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}</p>
                  <h3 className="mt-2 text-lg font-extrabold">{n.titulo}</h3>
                  <p className="mt-2 whitespace-pre-line text-[0.95rem] leading-relaxed text-ink-soft">{n.cuerpo}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* ─────────────── 8. Atención */}
      <section aria-labelledby="atencion-titulo" className="pt-20 sm:pt-28">
        <div className={MARCO}>
          <Revelar className="grid gap-8 border-y border-trazo-fuerte py-10 lg:grid-cols-[1fr_1.3fr] lg:gap-16 lg:py-14">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-accion">Atención presencial</p>
              <h2 id="atencion-titulo" className="eu-titular mt-3 text-[2rem] sm:text-[2.6rem]">
                Consultas los {info.diasAtencion}
              </h2>
              <span className="eu-regla mt-4" aria-hidden />
              <p className="mt-4 text-ink-soft">
                {info.nombre}, {info.dependencia}.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {comoLlegar && (
                  <a href={comoLlegar} target="_blank" rel="noopener noreferrer" className={boton.accion}>
                    <Navigation className="size-4" aria-hidden /> Cómo llegar
                  </a>
                )}
                {info.email.valor && (
                  <a href={`mailto:${info.email.valor}`} className={boton.contorno}>
                    <Mail className="size-4" aria-hidden /> Escribir un correo
                  </a>
                )}
              </div>
            </div>
            <dl className="grid content-start gap-6 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">Dirección</dt>
                <dd className="mt-1.5 text-lg font-bold">{direccion ?? <Pendiente>Dirección exacta: pendiente de confirmación</Pendiente>}</dd>
                <dd className="text-sm text-ink-soft">{info.zona}</dd>
              </div>
              <div>
                <dt className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">Días y horarios</dt>
                <dd className="mt-1.5 text-lg font-bold first-letter:uppercase">{info.diasAtencion}</dd>
                <dd className="mt-1 text-sm">{horarios ?? <Pendiente>Horarios: pendientes de confirmación</Pendiente>}</dd>
              </div>
              <div>
                <dt className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">Correo electrónico</dt>
                <dd className="mt-1.5 break-words text-lg font-bold">{info.email.valor ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs font-extrabold uppercase tracking-[0.16em] text-ink-soft">Teléfono</dt>
                <dd className="mt-1.5 text-lg font-bold">{info.telefono.valor ?? <Pendiente>Todavía no hay un teléfono habilitado</Pendiente>}</dd>
              </div>
              <div className="sm:col-span-2">
                <EnlaceRegla href="/contacto">Más sobre la atención y el contacto</EnlaceRegla>
              </div>
            </dl>
          </Revelar>
        </div>
      </section>
    </div>
  );
}
