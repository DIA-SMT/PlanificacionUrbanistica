// Portada del portal: tarjetas con foto, bandas y esquinas amplias (diseño "Editorial claro" en el
// tema claro y "Showcase oscuro" en el oscuro), con el hero de la ciudad isométrica interactiva.
// Todo lo que muestra sale de los datos del proyecto (inventario, documentos, FAQ, datos
// institucionales): la ilustración y el esquema de capas son conceptuales, no mapas.
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Plus } from "lucide-react";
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

const MARCO = "mx-auto w-full max-w-[88rem] px-5 sm:px-8 lg:px-12 xl:px-16";
const T = inventario.totales;

const boton = {
  accion: "group inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full bg-tinta px-5 py-3 text-[0.94rem] font-bold text-sobre-solido transition hover:bg-accion sm:gap-2 sm:px-7 sm:text-base",
  contorno: "inline-flex min-h-12 items-center justify-center gap-1.5 rounded-full border border-trazo-fuerte bg-surface px-5 py-3 text-[0.94rem] font-bold text-tinta transition hover:border-accion hover:text-accion sm:gap-2 sm:px-7 sm:text-base",
};

function Encabezado({ id, titulo, bajada, accion }: { id: string; titulo: ReactNode; bajada?: string; accion?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 sm:mb-9">
      <div className="max-w-2xl">
        <h2 id={id} className="pt-titular text-[1.9rem] sm:text-[2.35rem]">
          {titulo}
        </h2>
        {bajada && <p className="mt-3 text-[1.02rem] leading-relaxed text-ink-soft">{bajada}</p>}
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

/** Foto de fondo de una tarjeta. Va sobre el degradé azul de la tarjeta: si la foto falta, queda el azul. */
function Foto({ nombre }: { nombre: string }) {
  return <span aria-hidden className="absolute inset-0 -z-20 bg-cover bg-center transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none" style={{ backgroundImage: `url(/images/portada/${nombre}.jpg)` }} />;
}

const TARJETA_FOTO = "pt-tarjeta-foto on-dark group relative isolate flex overflow-hidden rounded-[24px] text-white";

// Lo que se genera en la Dirección: los ejes de funciones, cada uno con su entrada.
const EJES = [
  { rubro: "Gestión y obra pública", titulo: "Proyectos de gestión municipal", texto: "Plazas, proyectos urbanos y edificios de la Dirección.", href: "/proyectos", foto: "parque" },
  { rubro: "Normativa y parámetros", titulo: "¿Qué es factible construir? (Factibilidad)", texto: "Ingresá tu dirección y mirá qué actividades y qué edificación admite la zona.", href: "/uso-del-suelo/ubicacion", foto: "vista-aerea" },
  { rubro: "Acompañamiento territorial", titulo: "Asesoramiento barrial", texto: "Acompañamiento técnico para los barrios, al profesional y al vecino. Propuesta: todavía no está vigente.", href: "/asesoramiento-barrial", foto: "atardecer" },
  { rubro: "Participación y comunidad", titulo: "Proyectos participativos", texto: "Las obras del Presupuesto Participativo, distrito por distrito, con sus renders.", href: "/proyectos#participativos", foto: "casa-historica" },
  { rubro: "Reglamentación vigente", titulo: "Normativa urbana", texto: "Código de Planeamiento, ordenanzas, planillas de edificación y usos del suelo.", href: "/normativa", foto: "centro" },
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

const DOCUMENTO_CORTO: Record<string, { nombre: string; uso: string; foto: string }> = {
  "codigo-2017": { nombre: "Código de Planeamiento Urbano", uso: "Texto del Código, planillas de usos y de edificación, planos y calles.", foto: "plaza-catedral" },
  "plano-base-2023": { nombre: "Plano base de la ciudad", uso: "Lámina de la ciudad con manzanas, calles y códigos de distrito.", foto: "vista-aerea" },
  "circular-01": { nombre: "Circular de factibilidad", uso: "Documentación para pedir la factibilidad de uso permitido.", foto: "centro" },
};

const PREGUNTAS_MIGUE = ["¿Qué significa FOS?", "¿Qué documentación necesito para abrir un comercio?", "¿Qué días atienden?"];

const TARJETA_DATO = "flex flex-col rounded-[24px] border p-6";

export default async function Inicio() {
  const [info, novedades] = await Promise.all([getInfoInstitucional(), leerNovedades(3)]);
  const direccion = info.direccion.estado === "confirmado" ? info.direccion.valor : null;
  const horarios = info.horarios.estado === "confirmado" ? info.horarios.valor : null;
  const comoLlegar = enlaceComoLlegar(info);

  return (
    <div className="eu -mb-24 bg-marfil text-tinta sm:-mb-32">
      {/* ─────────────── 1. Hero: foto de la ciudad, título y los botones principales */}
      <section aria-labelledby="hero-titulo" className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-0 -z-10">
          <Image src="/images/portada/vista-aerea.jpg" alt="" fill priority sizes="100vw" className="object-cover oscuro:hidden" />
          <Image src="/images/portada/atardecer.jpg" alt="" fill priority sizes="100vw" className="hidden object-cover oscuro:block" />
          <div className="pt-velo absolute inset-0" />
        </div>

        <div className={`${MARCO} pb-14 pt-12 sm:pb-20 sm:pt-16 lg:pb-24 lg:pt-20`}>
          <div className="mx-auto max-w-4xl text-center">
            <p className="pt-rotulo eu-entrada text-xs sm:text-sm" style={{ ["--i" as string]: 0 }}>
              {info.nombre} · San Miguel de Tucumán
            </p>
            <h1 id="hero-titulo" className="pt-titular eu-entrada mt-4 text-[clamp(2.1rem,5.8vw,4.25rem)]" style={{ ["--i" as string]: 1 }}>
              <span className="block">Pensar la ciudad.</span>
              <span className="block">Proyectar el futuro.</span>
            </h1>
          </div>

          <h2 id="ejes-titulo" className="pt-rotulo eu-entrada mb-6 mt-10 text-center text-base sm:mb-8 sm:mt-14 sm:text-xl lg:mt-16" style={{ ["--i" as string]: 2 }}>
            Qué se genera en la Dirección
          </h2>
          <ul className="pt-galeria -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible lg:px-0 lg:pb-0 xl:gap-6">
            {EJES.map((e, i) => (
              <li key={e.titulo} className="eu-entrada w-[76vw] max-w-[300px] shrink-0 snap-start sm:w-[44vw] sm:max-w-[340px] lg:w-auto lg:max-w-none" style={{ ["--i" as string]: 3 + i * 0.6 }}>
                <Link href={e.href} className={`${TARJETA_FOTO} h-[400px] flex-col justify-between p-5 sm:h-[430px] lg:h-[470px] lg:p-6 xl:h-[520px]`}>
                  <Foto nombre={e.foto} />
                  <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(rgb(9_36_74/0.9)_0%,rgb(9_36_74/0.4)_52%,rgb(9_36_74/0.86)_100%)]" />
                  <span>
                    <span className="block text-xs font-medium text-[#dceeff]">{e.rubro}</span>
                    <span className="mt-2 block text-[1.08rem] font-extrabold uppercase leading-snug tracking-tight xl:text-[1.16rem]">{e.titulo}</span>
                    <span className="mt-2.5 block text-[0.86rem] leading-relaxed text-white/90">{e.texto}</span>
                  </span>
                  <span aria-hidden className="grid size-10 place-items-center self-end rounded-full bg-white text-tinta-fija shadow-md transition-colors group-hover:bg-[#fbc02d]">
                    <ArrowRight className="size-5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ─────────────── 2. Buscador y ciudad isométrica interactiva */}
      <section data-hero aria-labelledby="buscar-titulo" className="relative isolate z-10">
        <div aria-hidden className="absolute inset-0 -z-10 overflow-hidden">
          <Image src="/images/estudio-urbano/fondo-planos.png" alt="" fill sizes="100vw" className="object-cover object-right-bottom opacity-90 oscuro:opacity-20 oscuro:invert oscuro:hue-rotate-180" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--eu-marfil)_18%,color-mix(in_srgb,var(--eu-marfil)_60%,transparent)_55%,color-mix(in_srgb,var(--eu-marfil)_15%,transparent)_100%)]" />
        </div>
        <div className={`${MARCO} grid items-center gap-8 py-14 sm:py-20 lg:grid-cols-[46fr_54fr] lg:gap-6`}>
          <div className="relative z-10">
            <h2 id="buscar-titulo" className="pt-titular text-[1.9rem] sm:text-[2.35rem]">
              Consultá la ciudad.
            </h2>
            <p className="mt-3 max-w-md text-[1.05rem] leading-relaxed text-ink-soft">Usos del suelo, edificación y normativa de San Miguel de Tucumán.</p>
            <div className="mt-6">
              <Buscador variante="estudio" />
            </div>
            <div className="mt-6 flex flex-wrap gap-2.5 sm:gap-3">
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
      </section>

      {/* ─────────────── 3. Documentos de origen y Migue */}
      <section aria-labelledby="docs-titulo" className="pt-banda-suave border-y border-trazo py-16 sm:py-24">
        <div className={`${MARCO} grid items-start gap-10 lg:grid-cols-12 lg:gap-12`}>
          <div className="lg:col-span-7">
            <Revelar>
              <Encabezado id="docs-titulo" titulo="Cada dato remite a su documento de origen." accion={<EnlaceRegla href="/normativa">Ir a la biblioteca</EnlaceRegla>} />
            </Revelar>
            <ul className="pt-galeria -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
              {DOCUMENTOS.map((d, i) => {
                const corto = DOCUMENTO_CORTO[d.id] ?? { nombre: d.titulo, uso: d.descripcion, foto: "plaza-catedral" };
                return (
                  <Revelar as="li" key={d.id} i={i} className="w-[74vw] max-w-[290px] shrink-0 snap-start sm:w-auto sm:max-w-none">
                    <Link href={`/normativa/documentos/${d.id}`} className={`${TARJETA_FOTO} h-72 flex-col justify-end p-5 sm:h-80 lg:h-[340px]`}>
                      <Foto nombre={corto.foto} />
                      <span aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(rgb(9_36_74/0.3)_0%,rgb(9_36_74/0.62)_45%,rgb(9_36_74/0.96)_100%)]" />
                      <span className="text-[0.66rem] font-bold uppercase tracking-wider text-[#5cc8ff]">{d.tipo}</span>
                      <span className="mt-1 block text-lg font-extrabold leading-snug">{corto.nombre}</span>
                      <span className="mt-2 block text-[0.82rem] leading-relaxed text-white/90">{corto.uso}</span>
                      <span className="mt-4 inline-flex items-center gap-1 text-[0.82rem] font-bold text-[#fbc02d]">
                        Ver ficha completa
                        <ArrowRight className="eu-flecha-tarjeta eu-flecha size-4" aria-hidden />
                      </span>
                    </Link>
                  </Revelar>
                );
              })}
            </ul>
          </div>

          <Revelar className="on-dark rounded-[28px] border border-white/10 bg-panel p-6 text-white shadow-eu sm:p-8 lg:col-span-5">
            <div className="flex items-center gap-4">
              <MigueAvatar tamano={64} className="ring-2 ring-[#fbc02d]" />
              <p className="text-xs font-bold uppercase tracking-wider text-[#5cc8ff]">Asistente virtual · Documentación oficial</p>
            </div>
            <h2 id="migue-titulo" className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Migue te orienta
            </h2>
            <p className="mt-2 text-[0.95rem] leading-relaxed text-white/80">Responde con la documentación de la Dirección y te muestra de qué artículo, planilla o documento sale cada respuesta.</p>
            <ul className="mt-6 flex flex-col items-start gap-2.5">
              {PREGUNTAS_MIGUE.map((p) => (
                <li key={p}>
                  <AbrirMigue pregunta={p} className="group inline-flex min-h-11 items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-left text-[0.92rem] font-semibold text-white transition hover:bg-[#fbc02d] hover:text-tinta-fija">
                    <span>{p}</span>
                    <ArrowRight className="eu-flecha size-4 shrink-0" aria-hidden />
                  </AbrirMigue>
                </li>
              ))}
            </ul>
            <p className="mt-6 border-t border-white/15 pt-4 text-xs leading-relaxed text-white/70">{AVISO_ORIENTATIVO}</p>
          </Revelar>
        </div>
      </section>

      {/* ─────────────── 4. Capas de información */}
      <section aria-labelledby="capas-titulo" className="pt-banda py-16 sm:py-24">
        <div className={MARCO}>
          <div className="rounded-[28px] bg-surface p-6 shadow-eu sm:p-10 lg:p-12">
            <Revelar>
              <Encabezado id="capas-titulo" titulo="Tres capas, una misma ciudad." bajada="El territorio, lo que se puede construir y lo que se puede hacer en cada lugar están conectados. Elegí una capa para ver qué información hay y dónde encontrarla." />
            </Revelar>
            <EsquemaCapas capas={CAPAS} />
          </div>
        </div>
      </section>

      {/* ─────────────── 5. Preguntas frecuentes y novedades */}
      <section aria-labelledby="faq-titulo" className="py-16 sm:py-24">
        <div className={`${MARCO} grid gap-6 lg:grid-cols-[1fr_1.5fr] lg:gap-16`}>
          <Revelar>
            <Encabezado id="faq-titulo" titulo="Lo que más se consulta." accion={<EnlaceRegla href="/consultas">Ver todas las preguntas</EnlaceRegla>} />
          </Revelar>
          <Revelar className="overflow-hidden rounded-[24px] border border-trazo bg-surface px-5 shadow-eu sm:px-7">
            {FAQ_INICIALES.slice(0, 5).map((f) => (
              <details key={f.id} className="group border-b border-trazo last:border-b-0">
                <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[1.02rem] font-bold text-tinta hover:text-accion [&::-webkit-details-marker]:hidden">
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
            <h2 className="pt-titular text-[1.75rem]">Novedades de la Dirección.</h2>
            <ul className="mt-6 grid gap-4 md:grid-cols-3">
              {novedades.map((n) => (
                <li key={n.id} className="rounded-[24px] border border-trazo bg-surface p-6 shadow-eu">
                  <p className="text-xs font-bold uppercase tracking-wide text-accion">{new Date(n.publicado_el).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}</p>
                  <h3 className="mt-2 text-lg font-extrabold">{n.titulo}</h3>
                  <p className="mt-2 whitespace-pre-line text-[0.95rem] leading-relaxed text-ink-soft">{n.cuerpo}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* ─────────────── 6. Atención */}
      <section aria-labelledby="atencion-titulo" className="pt-banda-suave border-t border-trazo py-16 sm:py-24">
        <div className={MARCO}>
          <Revelar>
            <Encabezado id="atencion-titulo" titulo="Atención presencial y contacto." bajada={`${info.nombre}, ${info.dependencia}. Consultas presenciales los ${info.diasAtencion}.`} />
          </Revelar>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <Revelar as="li" i={0} className={`${TARJETA_DATO} border-tono-azul-fg/20 bg-tono-azul`}>
              <h3 className="text-lg font-extrabold">Dirección</h3>
              <p className="mt-2 leading-relaxed">{direccion ?? <Pendiente>Dirección exacta: pendiente de confirmación</Pendiente>}</p>
              <p className="mt-1 text-sm text-ink-soft">{info.zona}</p>
              {comoLlegar && (
                <a href={comoLlegar} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-4 text-[0.92rem] font-bold text-accion">
                  <span className="eu-subrayado">Cómo llegar</span>
                  <ArrowRight className="eu-flecha size-4" aria-hidden />
                </a>
              )}
            </Revelar>
            <Revelar as="li" i={1} className={`${TARJETA_DATO} border-tono-verde-fg/20 bg-tono-verde`}>
              <h3 className="text-lg font-extrabold">Días y horarios</h3>
              <p className="mt-2 font-semibold leading-relaxed first-letter:uppercase">{info.diasAtencion}</p>
              <p className="mt-1 text-sm">{horarios ?? <Pendiente>Horarios: pendientes de confirmación</Pendiente>}</p>
            </Revelar>
            <Revelar as="li" i={2} className={`${TARJETA_DATO} border-tono-amarillo-fg/20 bg-tono-amarillo`}>
              <h3 className="text-lg font-extrabold">Correo y teléfono</h3>
              <p className="mt-2 break-words font-semibold leading-relaxed">{info.email.valor ?? "—"}</p>
              <p className="mt-1 text-sm">{info.telefono.valor ?? <Pendiente>Todavía no hay un teléfono habilitado</Pendiente>}</p>
              {info.email.valor && (
                <a href={`mailto:${info.email.valor}`} className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-4 text-[0.92rem] font-bold text-tinta">
                  <span className="eu-subrayado">Escribir un correo</span>
                  <ArrowRight className="eu-flecha size-4" aria-hidden />
                </a>
              )}
            </Revelar>
            <Revelar as="li" i={3} className={`${TARJETA_DATO} on-dark border-white/10 bg-panel text-white shadow-eu`}>
              <h3 className="text-lg font-extrabold">Más sobre la atención</h3>
              <p className="mt-2 leading-relaxed text-white/80">Cómo consultar, qué traer y por qué canales se comunica la Dirección.</p>
              <Link href="/contacto" className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-4 text-[0.92rem] font-bold text-[#fbc02d]">
                <span className="eu-subrayado">Ir a contacto</span>
                <ArrowRight className="eu-flecha size-4" aria-hidden />
              </Link>
            </Revelar>
          </ul>
        </div>
      </section>
    </div>
  );
}
