import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Scale } from "lucide-react";
import { tituloHoja } from "@/components/planillas/FichaEdificacion";
import { Aviso, btn, campo, Container, EstadoBadge, Fuente, PageHeader, SectionHeading } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { distritos, gruposDistritos, hojasEdificacion } from "@/lib/data";
import { definir, parametrosDe, PARAMETROS, REFERENCIAS_PLANILLAS } from "@/lib/data/glosario";

export const metadata: Metadata = {
  title: "Planillas de edificación",
  description: "Disposiciones particulares relativas a la edificación para cada distrito: división parcelaria, tipologías, alturas, retiros, F.O.S., F.O.T. y perfiles.",
};

export default function EdificacionPage() {
  const grupos = gruposDistritos();
  const conPlanilla = distritos.filter((d) => d.hojasEdificacion.length).sort((a, b) => a.codigo.localeCompare(b.codigo, "es", { numeric: true }));
  return (
    <>
      <PageHeader eyebrow="Edificación" title="Indicadores de edificación por distrito" description="Las planillas de disposiciones particulares del Código, reconstruidas tal como figuran en el original: sólo se muestran los parámetros que cada planilla trae.">
        <EstadoBadge estado="pendiente_revision" />
      </PageHeader>
      <Container className="pt-8">
        <form action="/edificacion/comparar" className="rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-ink">
            <Scale className="size-5 text-primary" aria-hidden /> Comparar hasta tres distritos
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto]">
            {[1, 2, 3].map((i) => (
              <label key={i} className="grid gap-1">
                <span className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                  Distrito {i}
                  {i === 3 ? " (opcional)" : ""}
                </span>
                <select name="d" className={campo} defaultValue="" required={i < 3}>
                  <option value="">Elegir…</option>
                  {conPlanilla.map((d) => (
                    <option key={d.codigo} value={d.codigo}>
                      {d.codigo} — {d.nombre}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <button type="submit" className={`${btn.azul} self-end`}>
              Comparar <ArrowRight className="size-4" aria-hidden />
            </button>
          </div>
        </form>

        {grupos.map((g) => (
          <section key={g.grupo} className="pt-12" aria-label={g.grupo}>
            <h2 className="mb-4 flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em] text-primary">
              <span className="leaf h-3 w-5" aria-hidden /> {g.grupo}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {g.distritos.map((d) => {
                const hojas = d.hojasEdificacion.map((id) => hojasEdificacion.find((h) => h.id === id)!);
                const planilla = hojas.find((h) => h.tipo === "planilla");
                return (
                  <li key={d.codigo} className="rounded-2xl bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
                    <p className="flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold text-ink">{d.codigo}</span>
                      <span className="text-sm text-ink-soft">{d.nombre}</span>
                    </p>
                    {planilla && (
                      <p className="mt-2 text-xs text-ink-soft">
                        Trae:{" "}
                        {parametrosDe(planilla)
                          .map((p) => p.nombre.split(" — ")[0])
                          .join(" · ")}
                      </p>
                    )}
                    {hojas.length === 0 ? (
                      <p className="mt-3 text-sm text-ink-soft">Sin planilla de edificación en la documentación disponible.</p>
                    ) : (
                      <ul className="mt-3 grid gap-1">
                        {hojas.map((h) => (
                          <li key={h.id}>
                            <Link href={`/edificacion/${h.id}`} className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline">
                              {tituloHoja(h)}
                              {h.hoja ? ` · hoja ${h.hoja}/34` : ""}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        <section aria-labelledby="glosario-title" className="pt-16">
          <SectionHeading id="glosario-title" eyebrow="Para leer las planillas" title="Qué significa cada parámetro" description="A la izquierda, una explicación sencilla del portal. A la derecha, el texto oficial del Código cuando lo define." />
          <ul className="grid gap-3">
            {PARAMETROS.map((p) => {
              const termino = { altura: "Altura Máxima", basamento: "Basamento", saliente: "Cuerpo saliente" }[p.clave];
              const def = termino ? definir(termino) : undefined;
              return (
                <li key={p.clave} className="grid gap-4 rounded-2xl bg-white p-5 shadow-[var(--shadow-soft)] ring-1 ring-line/70 lg:grid-cols-2">
                  <div>
                    <h3 className="font-extrabold text-ink">{p.nombre}</h3>
                    <p className="mt-1 text-[0.95rem] leading-relaxed text-ink-soft">{p.sencillo}</p>
                    <p className="mt-1 text-xs font-semibold text-tono-violeta-fg">Explicación del portal — no es texto normativo</p>
                  </div>
                  <div className="rounded-xl border-l-4 border-primary bg-canvas px-4 py-3 text-sm">
                    {def ? (
                      <>
                        <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Texto oficial — Art. {def.articulo}.º</p>
                        <p className="mt-1 text-ink">
                          <strong>{def.termino}:</strong> {def.definicion}
                        </p>
                      </>
                    ) : (
                      <p className="text-ink-soft">
                        El Código lo regula en el{" "}
                        <Link href={`/normativa/codigo/articulo-${p.articulo}`} className="font-bold text-primary hover:underline">
                          Art. {p.articulo}.º
                        </Link>
                        .
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl bg-white p-5 ring-1 ring-line/70">
              <h3 className="font-extrabold text-ink">Abreviaturas de las planillas</h3>
              <dl className="mt-3 grid gap-1.5 text-sm">
                {REFERENCIAS_PLANILLAS.map((r) => (
                  <div key={r.sigla} className="grid grid-cols-[4rem_1fr]">
                    <dt className="font-extrabold text-ink">{r.sigla}</dt>
                    <dd className="text-ink-soft">{r.texto}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="grid content-start gap-3">
              <Aviso>
                <strong>Calculadora de superficie edificable: todavía no disponible.</strong> Se habilitará sólo para los indicadores y fórmulas que la Dirección valide. Los resultados nunca serán una autorización de obra.
              </Aviso>
              <Aviso>{AVISO_ORIENTATIVO}</Aviso>
              <Fuente slide={133} />
            </div>
          </div>
        </section>
      </Container>
    </>
  );
}
