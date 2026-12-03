import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Download, FileText, Search } from "lucide-react";
import { VigenciaBadge } from "@/components/normativa/TextoOficial";
import { Aviso, btn, campo, Container, EmptyState, EstadoBadge, PageHeader, SectionHeading } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { codigo } from "@/lib/data";
import { DOCUMENTOS } from "@/lib/data/fuentes";
import { buscarNormativa, type TipoNorma } from "@/lib/search/normativa";
import { registrarEvento } from "@/lib/supabase/eventos";

export const metadata: Metadata = {
  title: "Biblioteca normativa",
  description: "Código de Planeamiento Urbano (Ordenanza N.º 2648/98), ordenanzas anexas, plano base y circulares de la Dirección de Planificación Urbanística.",
};

type Props = { searchParams: Promise<{ q?: string; tipo?: string; capitulo?: string }> };

const TIPOS: { valor: TipoNorma; label: string }[] = [
  { valor: "articulo", label: "Artículos del Código" },
  { valor: "ordenanza", label: "Ordenanzas anexas" },
  { valor: "documento", label: "Documentos originales" },
];
const ROTULO: Record<TipoNorma, string> = { articulo: "Artículo", ordenanza: "Ordenanza", documento: "Documento" };

export default async function NormativaPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 120);
  const tipo = TIPOS.find((t) => t.valor === sp.tipo)?.valor;
  const capitulo = codigo.capitulos.find((c) => c.numero === sp.capitulo)?.numero;
  const filtrando = Boolean(q || tipo || capitulo);
  const resultados = filtrando ? buscarNormativa(q, tipo, capitulo) : [];
  if (q) void registrarEvento({ tipo: "busqueda", referencia: "normativa", consulta: q, sinRespuesta: resultados.length === 0 });

  return (
    <>
      <PageHeader eyebrow="Normativa" title="Biblioteca normativa" description="El texto del Código de Planeamiento Urbano, sus ordenanzas anexas y los documentos originales entregados por la Dirección, con búsqueda en el texto completo.">
        <div className="flex flex-wrap gap-2">
          <EstadoBadge estado="pendiente_revision" />
          <VigenciaBadge />
        </div>
      </PageHeader>
      <Container className="pt-8">
        <form action="/normativa" role="search" className="rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-6">
          <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto]">
            <label className="grid gap-1">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Buscar en el texto</span>
              <input type="search" name="q" defaultValue={q} className={campo} placeholder="Ej.: retiro de frente, cochera, basamento" />
            </label>
            <label className="grid gap-1">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Tipo</span>
              <select name="tipo" defaultValue={tipo ?? ""} className={campo}>
                <option value="">Todos</option>
                {TIPOS.map((t) => (
                  <option key={t.valor} value={t.valor}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">Capítulo</span>
              <select name="capitulo" defaultValue={capitulo ?? ""} className={campo}>
                <option value="">Todos</option>
                {codigo.capitulos.map((c) => (
                  <option key={c.numero} value={c.numero}>
                    Capítulo {c.numero}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={`${btn.azul} self-end`}>
              <Search className="size-4" aria-hidden /> Buscar
            </button>
          </div>
        </form>

        {filtrando && (
          <section aria-labelledby="res-title" className="pt-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="res-title" className="text-lg font-extrabold text-ink" role="status">
                {resultados.length} resultado{resultados.length === 1 ? "" : "s"}
                {q ? ` para “${q}”` : ""}
              </h2>
              <Link href="/normativa" className={btn.neutro}>
                Limpiar búsqueda
              </Link>
            </div>
            {resultados.length === 0 ? (
              <EmptyState title="No encontramos ese texto en la normativa digitalizada">
                Probá con otras palabras o revisá el <Link href="/normativa/codigo" className="font-bold text-primary hover:underline">índice del Código</Link>. Que no aparezca acá no significa que no esté regulado.
              </EmptyState>
            ) : (
              <ul className="grid gap-3">
                {resultados.slice(0, 60).map((r) => (
                  <li key={r.href} className="rounded-2xl bg-white p-4 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
                    <p className="text-xs font-bold uppercase tracking-wide text-primary">{ROTULO[r.tipo]}</p>
                    <Link href={r.href} className="mt-0.5 block font-bold text-ink hover:text-primary hover:underline">
                      {r.titulo}
                    </Link>
                    <p className="text-xs text-ink-soft">{r.detalle}</p>
                    {r.fragmento && <p className="mt-2 border-l-2 border-line pl-3 text-sm leading-relaxed text-ink-soft">{r.fragmento}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section aria-labelledby="cod-title" className="pt-14">
          <SectionHeading id="cod-title" eyebrow="Norma principal" title={codigo.titulo} description={`${codigo.norma} · ${codigo.version}. ${codigo.capitulos.length} capítulos y ${codigo.articulos.length} artículos digitalizados.`} action={<Link href="/normativa/codigo" className={btn.primario}><BookOpen className="size-4" aria-hidden /> Abrir el índice</Link>} />
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {codigo.capitulos.map((c) => (
              <li key={c.numero}>
                <Link href={`/normativa/codigo#capitulo-${c.numero}`} className="flex h-full gap-3 rounded-2xl bg-white p-4 ring-1 ring-line/70 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-tono-azul text-sm font-extrabold text-tono-azul-fg">{c.numero}</span>
                  <span className="text-sm font-bold leading-snug text-ink">{c.titulo}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="ord-title" className="pt-14">
          <SectionHeading id="ord-title" eyebrow="Anexo" title="Ordenanzas anexas al Código" description="Ordenanzas incluidas en el anexo de la presentación entregada." />
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {codigo.anexos.map((o) => {
              const ref = codigo.anexoIndice.find((l) => l.replace(/\./g, "").includes(o.numero));
              return (
                <li key={o.id}>
                  <Link href={`/normativa/ordenanzas/${o.id}`} className="flex h-full flex-col gap-1 rounded-2xl bg-white p-4 ring-1 ring-line/70 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                    <span className="font-extrabold text-ink">Ordenanza N.º {o.numero}</span>
                    {ref && <span className="text-sm text-ink-soft">{ref.replace(/[.…]{2,}.*$/, "").replace(/^Ordenanza N°\s*[\d./]+\s*/i, "").replace(/^[–-]\s*/, "")}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="doc-title" className="pt-14">
          <SectionHeading id="doc-title" eyebrow="Documentos" title="Documentos originales" description="Los archivos tal como los entregó la Dirección. Todo lo que muestra el portal sale de acá." />
          <ul className="grid gap-4 lg:grid-cols-3">
            {DOCUMENTOS.map((d) => (
              <li key={d.id} className="flex flex-col rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-primary">
                    <FileText className="size-4" aria-hidden /> {d.tipo}
                  </span>
                  <VigenciaBadge vigencia={d.vigencia} />
                </div>
                <h3 className="mt-3 font-extrabold leading-snug text-ink">{d.titulo}</h3>
                <p className="mt-1 text-xs font-semibold text-ink-soft">{d.version}</p>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-soft">{d.descripcion}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href={`/normativa/documentos/${d.id}`} className={btn.suave}>
                    Ver ficha
                  </Link>
                  <a href={d.descarga} className={btn.neutro}>
                    <Download className="size-4" aria-hidden /> Descargar
                  </a>
                </div>
              </li>
            ))}
          </ul>
          <Aviso tipo="advertencia" className="mt-6">
            <strong>Vigencia sin confirmar.</strong> El portal no presume que estos documentos reflejen la normativa vigente: el texto del Código está ordenado a mayo de 2014 y pueden existir ordenanzas posteriores. La Dirección confirma la vigencia de cada norma desde el panel de administración.
          </Aviso>
          <Aviso className="mt-3">{AVISO_ORIENTATIVO}</Aviso>
        </section>
      </Container>
    </>
  );
}
