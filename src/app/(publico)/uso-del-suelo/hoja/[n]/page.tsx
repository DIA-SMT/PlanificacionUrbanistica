import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { btn, Container, EstadoBadge, Fuente, PageHeader } from "@/components/ui/primitivas";
import { usos } from "@/lib/data";

type Props = { params: Promise<{ n: string }> };

// Sólo existen las rutas generadas: cualquier otra responde 404.
export const dynamicParams = false;
export const generateStaticParams = () => usos.hojas.map((h) => ({ n: String(h.hoja) }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { n } = await params;
  return { title: `Usos del suelo — hoja ${n}/63` };
}

export default async function HojaUsosPage({ params }: Props) {
  const { n } = await params;
  const hoja = usos.hojas.find((h) => String(h.hoja) === n);
  if (!hoja) notFound();
  const acts = hoja.actividades.map((id) => usos.actividades.find((a) => a.id === id)!);
  return (
    <>
      <PageHeader eyebrow="Planillas de usos del suelo" title={`Hoja ${hoja.hoja} de ${usos.totalHojas}`} description={hoja.categoria ? `Categoría: ${hoja.categoria}` : undefined} migas={[{ href: "/uso-del-suelo", label: "Usos del suelo" }]}>
        <div className="flex flex-wrap items-center gap-3">
          <EstadoBadge estado={hoja.estado} />
          {hoja.hoja > 1 && (
            <Link href={`/uso-del-suelo/hoja/${hoja.hoja - 1}`} className={btn.neutro}>
              <ChevronLeft className="size-4" aria-hidden /> Hoja anterior
            </Link>
          )}
          {hoja.hoja < usos.totalHojas && (
            <Link href={`/uso-del-suelo/hoja/${hoja.hoja + 1}`} className={btn.neutro}>
              Hoja siguiente <ChevronRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>
      </PageHeader>
      <Container className="pt-8">
        <div className="overflow-x-auto rounded-2xl bg-white shadow-[var(--shadow-soft)] ring-1 ring-line/70">
          <table className="w-max min-w-full border-collapse text-xs">
            <caption className="sr-only">Planilla de usos del suelo, hoja {hoja.hoja}: actividades por distrito con los símbolos originales</caption>
            <thead>
              <tr className="bg-canvas text-ink">
                <th scope="col" className="sticky left-0 z-10 min-w-60 bg-canvas px-3 py-2 text-left font-bold">Actividades</th>
                {usos.columnas.map((c) => (
                  <th key={c.clave} scope="col" title={c.grupo} className="px-1.5 py-2 text-center font-bold">
                    {c.etiqueta}
                    {hoja.llamadasColumna[c.clave] && <span className="block font-semibold text-ejecucion">{hoja.llamadasColumna[c.clave].join(" ")}</span>}
                  </th>
                ))}
                <th scope="col" className="px-2 py-2 font-bold">Estacionamiento</th>
                <th scope="col" className="px-2 py-2 font-bold">Carga y descarga</th>
                <th scope="col" className="min-w-48 px-2 py-2 text-left font-bold">Observaciones</th>
              </tr>
            </thead>
            <tbody>
              {acts.map((a, i) => {
                const cabecera = a.rubro && a.rubro !== acts[i - 1]?.rubro ? a.rubro : null;
                return [
                  cabecera && (
                    <tr key={`${a.id}-rubro`} className="border-t border-line bg-tono-azul/50">
                      <th scope="colgroup" colSpan={usos.columnas.length + 4} className="sticky left-0 px-3 py-1.5 text-left font-extrabold text-ink">
                        {cabecera}
                      </th>
                    </tr>
                  ),
                  <tr key={a.id} className="border-t border-line">
                    <th scope="row" className="sticky left-0 z-10 max-w-72 bg-white px-3 py-1.5 text-left font-semibold text-ink">
                      <Link href={`/uso-del-suelo?actividad=${a.id}`} className="hover:text-primary hover:underline">
                        {a.nombre}
                      </Link>
                    </th>
                    {usos.columnas.map((c) => {
                      const v = a.celdas[c.clave] ?? "";
                      return (
                        <td key={c.clave} className={`px-1.5 py-1.5 text-center font-bold ${v === "*" ? "text-finalizado" : v ? "bg-ejecucion-bg text-ejecucion" : "text-line"}`}>
                          {v || <span aria-label="sin símbolo">·</span>}
                        </td>
                      );
                    })}
                    <td className="px-2 py-1.5 text-center text-ink">{a.estacionamiento}</td>
                    <td className="px-2 py-1.5 text-center text-ink">{a.carga}</td>
                    <td className="px-2 py-1.5 text-ink-soft">{a.observaciones}</td>
                  </tr>,
                ];
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section aria-labelledby="ref-title" className="rounded-[1.6rem] bg-white p-6 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
            <h2 id="ref-title" className="text-lg font-extrabold text-ink">Referencias de la hoja (texto original)</h2>
            <dl className="mt-3 grid gap-2.5 text-sm">
              {hoja.leyenda.map((l, i) => (
                <div key={i} className="grid grid-cols-[5.5rem_1fr] gap-3">
                  <dt className="font-extrabold text-ink">{l.simbolo === "" ? "(celda en blanco)" : l.simbolo ?? ""}</dt>
                  <dd className="text-ink-soft">{l.texto}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-labelledby="notas-title" className="self-start rounded-[1.6rem] bg-white p-6 shadow-[var(--shadow-soft)] ring-1 ring-line/70">
            <h2 id="notas-title" className="text-lg font-extrabold text-ink">Notas y ordenanzas modificatorias</h2>
            {hoja.notas.length ? (
              <ul className="mt-3 grid gap-2 text-sm text-ink">
                {hoja.notas.map((nota) => (
                  <li key={nota}>{nota}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-ink-soft">La hoja no consigna notas de modificación.</p>
            )}
            <Fuente slide={hoja.slide} className="mt-4">
              Planillas de usos del suelo, hoja {hoja.hoja}/63 — Código de Planeamiento Urbano, Ordenanza N.º 2648/98
            </Fuente>
          </section>
        </div>
      </Container>
    </>
  );
}
