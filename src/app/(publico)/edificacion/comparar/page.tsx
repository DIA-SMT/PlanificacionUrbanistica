import type { Metadata } from "next";
import Link from "next/link";
import { FichaEdificacion } from "@/components/planillas/FichaEdificacion";
import { Aviso, btn, Container, EmptyState, PageHeader } from "@/components/ui/primitivas";
import { getDistrito, hojasEdificacion } from "@/lib/data";
import { PARAMETROS, parametrosDe } from "@/lib/data/glosario";

export const metadata: Metadata = { title: "Comparar distritos — edificación" };

type Props = { searchParams: Promise<{ d?: string | string[] }> };

export default async function CompararPage({ searchParams }: Props) {
  const sp = await searchParams;
  const pedidos = [sp.d ?? []].flat().filter(Boolean);
  // Máximo tres distritos, sin repetir
  const sel = [...new Set(pedidos)].slice(0, 3).map((c) => getDistrito(c)).filter((d) => d !== undefined);
  const columnas = sel.map((d) => ({ d, planillas: hojasEdificacion.filter((h) => d.hojasEdificacion.includes(h.id) && h.tipo === "planilla"), perfiles: hojasEdificacion.filter((h) => d.hojasEdificacion.includes(h.id) && h.tipo === "perfil") }));
  return (
    <>
      <PageHeader eyebrow="Edificación" title="Comparar distritos" description="Las planillas se muestran una debajo de otra, tal como figuran en el original. La tabla resume qué parámetros trae cada una." migas={[{ href: "/edificacion", label: "Edificación" }]}>
        <Link href="/edificacion" className={btn.neutro}>
          Elegir otros distritos
        </Link>
      </PageHeader>
      <Container className="pt-8">
        {pedidos.length > 3 && <Aviso tipo="advertencia" className="mb-4">Se pueden comparar hasta tres distritos a la vez. Se muestran los tres primeros.</Aviso>}
        {sel.length < 2 ? (
          <EmptyState title="Elegí al menos dos distritos para comparar">
            <Link href="/edificacion" className="font-bold text-primary hover:underline">
              Volver a las planillas de edificación
            </Link>
          </EmptyState>
        ) : (
          <>
            <div className="overflow-x-auto rounded-2xl bg-white shadow-[var(--shadow-soft)] ring-1 ring-line/70">
              <table className="w-full min-w-[36rem] border-collapse text-sm">
                <caption className="sr-only">Parámetros presentes en la planilla de cada distrito</caption>
                <thead>
                  <tr className="bg-canvas text-left">
                    <th scope="col" className="px-4 py-3 font-bold text-ink">Parámetro</th>
                    {columnas.map((c) => (
                      <th key={c.d.codigo} scope="col" className="px-4 py-3 font-extrabold text-ink">
                        <Link href={`/distritos/${c.d.codigo}`} className="hover:text-primary hover:underline">
                          {c.d.codigo}
                        </Link>
                        <span className="block text-xs font-semibold text-ink-soft">{c.d.nombre}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PARAMETROS.map((p) => (
                    <tr key={p.clave} className="border-t border-line">
                      <th scope="row" className="px-4 py-2.5 text-left font-semibold text-ink">{p.nombre}</th>
                      {columnas.map((c) => {
                        const esta = c.planillas.some((h) => parametrosDe(h).some((x) => x.clave === p.clave));
                        return (
                          <td key={c.d.codigo} className={`px-4 py-2.5 font-semibold ${esta ? "text-finalizado" : "text-ink-soft"}`}>
                            {esta ? "Figura en la planilla" : "No figura en la planilla"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-ink-soft">Los valores de cada parámetro se leen en las planillas originales, a continuación. El portal no los resume para no alterar notas, llamadas ni excepciones.</p>
            <div className="mt-8 grid gap-6">
              {columnas.map((c) =>
                c.planillas.length ? (
                  c.planillas.map((h) => <FichaEdificacion key={`${c.d.codigo}-${h.id}`} hoja={h} />)
                ) : (
                  <EmptyState key={c.d.codigo} title={`${c.d.codigo}: sin planilla de edificación en la documentación disponible`} />
                ),
              )}
            </div>
          </>
        )}
      </Container>
    </>
  );
}
