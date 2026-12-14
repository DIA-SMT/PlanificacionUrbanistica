import type { Metadata } from "next";
import Link from "next/link";
import { MigueAvatar } from "@/components/migue/MigueAvatar";
import { Buscador } from "@/components/busqueda/Buscador";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { AbrirMigue } from "@/components/migue/AbrirMigue";
import { Aviso, btn, Container, PageHeader, SectionHeading } from "@/components/ui/primitivas";
import { FAQ_INICIALES } from "@/lib/config/faq";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { leerPreguntasFrecuentesAdmin } from "@/lib/supabase/contenidos";

export const metadata: Metadata = {
  title: "Consultas y preguntas frecuentes",
  description: "Respuestas a las consultas más comunes sobre usos del suelo, edificación y trámites de la Dirección de Planificación Urbanística.",
};

export default async function ConsultasPage() {
  const admin = await leerPreguntasFrecuentesAdmin().catch(() => []);
  const faqs = admin.length ? admin.map((f) => ({ id: f.id, pregunta: f.pregunta, respuesta: f.respuesta, fuente: f.categoria ?? "Dirección de Planificación Urbanística", enlace: undefined as { href: string; label: string } | undefined })) : FAQ_INICIALES;
  const jsonLd = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.pregunta, acceptedAnswer: { "@type": "Answer", text: f.respuesta } })) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <PageHeader eyebrow="Consultas" title="¿En qué te podemos orientar?" description="Buscá en todo el portal, revisá las preguntas frecuentes o preguntale a Migue. Para una evaluación de tu caso, acercate a la Dirección." />
      <Container className="pt-8">
        <Buscador />

        <section aria-labelledby="faq-title" className="pt-14">
          <SectionHeading id="faq-title" eyebrow="Preguntas frecuentes" title="Lo que más nos consultan" />
          <div className="grid gap-3">
            {faqs.map((f) => (
              <details key={f.id} className="group rounded-md bg-surface shadow-eu border border-trazo">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 px-5 py-3 text-[1.05rem] font-bold text-ink">
                  {f.pregunta}
                  <span className="text-2xl font-normal text-primary transition group-open:rotate-45" aria-hidden>
                    +
                  </span>
                </summary>
                <div className="px-5 pb-5">
                  <p className="leading-relaxed text-ink-soft">{f.respuesta}</p>
                  <p className="mt-2 text-xs font-semibold text-ink-soft">Fuente: {f.fuente}</p>
                  {f.enlace && (
                    <Link href={f.enlace.href} className={`${btn.texto} mt-2`}>
                      {f.enlace.label}
                    </Link>
                  )}
                </div>
              </details>
            ))}
          </div>
        </section>

        <section aria-labelledby="migue-title" className="pt-14">
          <div className="on-dark grid items-center gap-6 rounded-lg bg-panel p-6 text-white sm:p-9 lg:grid-cols-[1fr_auto]">
            <div>
              <h2 id="migue-title" className="flex items-center gap-3 font-serif text-2xl font-semibold tracking-[-0.02em] text-white sm:text-[2rem]">
                <MigueAvatar tamano={52} /> Preguntale a Migue
              </h2>
              <p className="mt-2 max-w-2xl leading-relaxed text-white/85">El asistente del portal busca en el Código, las planillas, el nomenclador y la circular, y siempre te muestra de dónde sale cada respuesta. No aprueba trámites ni reemplaza a la Dirección.</p>
            </div>
            <AbrirMigue className={btn.sobreOscuro}>Abrir el asistente</AbrirMigue>
          </div>
          <Aviso className="mt-4">{AVISO_ORIENTATIVO}</Aviso>
        </section>

        <section aria-label="Atención presencial" className="pt-14">
          <TarjetaAtencion />
        </section>
      </Container>
    </>
  );
}
