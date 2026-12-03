import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { TextoOficial, VigenciaBadge } from "@/components/normativa/TextoOficial";
import { btn, Container, EstadoBadge, Fuente, PageHeader } from "@/components/ui/primitivas";
import { codigo } from "@/lib/data";

export const metadata: Metadata = {
  title: "Código de Planeamiento Urbano — índice",
  description: "Índice por capítulos y artículos del Código de Planeamiento Urbano de San Miguel de Tucumán (Ordenanza N.º 2648/98).",
};

export default function CodigoPage() {
  return (
    <>
      <PageHeader eyebrow={codigo.norma} title={codigo.titulo} description={codigo.version} migas={[{ href: "/normativa", label: "Normativa" }]}>
        <div className="flex flex-wrap items-center gap-2">
          <EstadoBadge estado="pendiente_revision" />
          <VigenciaBadge />
          <a href="/api/documentos/codigo-2017" className={btn.suave}>
            <Download className="size-4" aria-hidden /> Documento original
          </a>
        </div>
      </PageHeader>
      <Container className="grid gap-8 pt-8 lg:grid-cols-[17rem_1fr]">
        <nav aria-label="Capítulos" className="no-print lg:sticky lg:top-24 lg:self-start">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Capítulos</p>
          <ol className="mt-2 grid gap-0.5 text-sm">
            {codigo.capitulos.map((c) => (
              <li key={c.numero}>
                <a href={`#capitulo-${c.numero}`} className="flex gap-2 rounded-xl px-2.5 py-2 font-semibold text-ink hover:bg-tono-azul hover:text-primary">
                  <span className="w-7 shrink-0 font-extrabold text-primary">{c.numero}</span>
                  <span className="line-clamp-2">{c.titulo}</span>
                </a>
              </li>
            ))}
            <li>
              <a href="#anexo" className="flex gap-2 rounded-xl px-2.5 py-2 font-semibold text-ink hover:bg-tono-azul hover:text-primary">
                <span className="w-7 shrink-0 font-extrabold text-primary">+</span> Anexo de ordenanzas
              </a>
            </li>
          </ol>
        </nav>
        <div className="grid gap-6">
          {codigo.introduccion.length > 0 && (
            <details className="rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-6">
              <summary className="cursor-pointer text-lg font-extrabold text-ink">Introducción al texto ordenado</summary>
              <div className="mt-3">
                <TextoOficial parrafos={codigo.introduccion} />
              </div>
            </details>
          )}
          {codigo.capitulos.map((c) => {
            const arts = codigo.articulos.filter((a) => a.capitulo === c.numero);
            return (
              <section key={c.numero} id={`capitulo-${c.numero}`} className="scroll-mt-28 rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-6">
                <p className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em] text-primary">
                  <span className="leaf h-3 w-5" aria-hidden /> Capítulo {c.numero}
                </p>
                <h2 className="mt-1 text-xl font-extrabold leading-snug text-ink">{c.titulo}</h2>
                {c.preambulo && c.preambulo.length > 0 && (
                  <div className="mt-2 text-ink-soft">
                    <TextoOficial parrafos={c.preambulo} />
                  </div>
                )}
                <ol className="mt-4 grid gap-1">
                  {arts.map((a) => (
                    <li key={a.numero}>
                      <Link href={`/normativa/codigo/articulo-${a.numero}`} className="flex gap-3 rounded-xl px-3 py-2.5 hover:bg-canvas">
                        <span className="w-16 shrink-0 font-extrabold text-primary">Art. {a.numero}.º</span>
                        <span className="font-semibold text-ink">{a.titulo}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
          <section id="anexo" className="scroll-mt-28 rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-6">
            <h2 className="text-xl font-extrabold text-ink">Anexo de ordenanzas</h2>
            <ul className="mt-3 grid gap-1">
              {codigo.anexos.map((o) => (
                <li key={o.id}>
                  <Link href={`/normativa/ordenanzas/${o.id}`} className="block rounded-xl px-3 py-2.5 font-semibold text-ink hover:bg-canvas">
                    Ordenanza N.º {o.numero}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <Fuente slide={48} />
        </div>
      </Container>
    </>
  );
}
