import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, LayoutGrid, Map as MapIcon, ScrollText } from "lucide-react";
import { tituloHoja } from "@/components/planillas/FichaEdificacion";
import { BotonImprimir } from "@/components/ui/BotonImprimir";
import { Aviso, btn, Container, EstadoBadge, Fuente, PageHeader, tarjeta } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { distritos, getArticulo, getDistrito, hojasEdificacion, usos } from "@/lib/data";
import { parametrosDe } from "@/lib/data/glosario";

type Props = { params: Promise<{ codigo: string }> };

// Sólo existen las rutas generadas: cualquier otra responde 404.
export const dynamicParams = false;
export const generateStaticParams = () => distritos.map((d) => ({ codigo: d.codigo }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { codigo } = await params;
  const d = getDistrito(codigo);
  return { title: d ? `Distrito ${d.codigo} — ${d.nombre}` : "Distrito no encontrado" };
}

export default async function DistritoPage({ params }: Props) {
  const { codigo } = await params;
  const d = getDistrito(codigo);
  if (!d) notFound();
  const articulo = d.articulo ? getArticulo(d.articulo) : undefined;
  // Párrafos del artículo que nombran expresamente al distrito
  const re = new RegExp(`(^|[^A-Za-z0-9])${d.codigo}([^A-Za-z0-9]|$)`);
  const citas = articulo?.parrafos.filter((p) => !p.bold && re.test(p.text)) ?? [];
  const columna = d.columnaUsos ? usos.columnas.find((c) => c.clave === d.columnaUsos) : undefined;
  let conAsterisco = 0;
  let conOtroValor = 0;
  if (columna)
    for (const a of usos.actividades) {
      const v = (a.celdas[columna.clave] ?? "").trim();
      if (v === "*") conAsterisco++;
      else if (v) conOtroValor++;
    }
  const sinSimbolo = usos.actividades.length - conAsterisco - conOtroValor;
  const hojas = hojasEdificacion.filter((h) => d.hojasEdificacion.includes(h.id));
  const planilla = hojas.find((h) => h.tipo === "planilla");

  return (
    <>
      <PageHeader eyebrow={d.grupo ?? "Distrito"} title={`${d.codigo} — ${d.nombre}`} migas={[{ href: "/distritos", label: "Distritos" }]}>
        <div className="flex flex-wrap items-center gap-2.5">
          <EstadoBadge estado={d.estado} />
          <span className="no-print contents">
            <Link href="/mapa" className={btn.suave}>
              <MapIcon className="size-4" aria-hidden /> Ver en los planos
            </Link>
            <BotonImprimir>Imprimir ficha</BotonImprimir>
          </span>
        </div>
      </PageHeader>
      <Container className="grid gap-6 pt-8 lg:grid-cols-2">
        <section className={`${tarjeta} lg:col-span-2`} aria-labelledby="def-title">
          <h2 id="def-title" className="flex items-center gap-2 text-xl font-extrabold text-ink">
            <ScrollText className="size-5 text-primary" aria-hidden /> Qué dice el Código
          </h2>
          {articulo ? (
            <>
              <p className="mt-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
                Texto oficial — Art. {articulo.numero}.º: {articulo.titulo}
              </p>
              {citas.length ? (
                <blockquote className="texto-oficial mt-3 border-l-4 border-primary pl-4 text-[0.95rem] text-ink">
                  {citas.map((p, i) => (
                    <p key={i}>{p.text}</p>
                  ))}
                </blockquote>
              ) : (
                <p className="mt-3 text-ink-soft">El artículo define el grupo de distritos; leelo completo para ver cómo trata a {d.codigo}.</p>
              )}
              <Link href={`/normativa/codigo/articulo-${articulo.numero}`} className={`${btn.texto} mt-4`}>
                Leer el Art. {articulo.numero}.º completo
              </Link>
            </>
          ) : (
            <p className="mt-3 text-ink-soft">No se identificó en el texto digitalizado el artículo que define este distrito.</p>
          )}
        </section>

        <section className={tarjeta} aria-labelledby="usos-title">
          <h2 id="usos-title" className="flex items-center gap-2 text-xl font-extrabold text-ink">
            <LayoutGrid className="size-5 text-primary" aria-hidden /> Usos del suelo
          </h2>
          {columna ? (
            <>
              <p className="mt-2 text-sm text-ink-soft">
                En las planillas de usos, {d.codigo} se lee en la columna <strong className="text-ink">{columna.etiqueta}</strong>
                {columna.distritos.length > 1 ? `, compartida con ${columna.distritos.filter((x) => x !== d.codigo).join(", ")}` : ""}. De las {usos.actividades.length} actividades digitalizadas:
              </p>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-finalizado-bg p-3">
                  <dd className="text-2xl font-extrabold text-finalizado">{conAsterisco}</dd>
                  <dt className="text-xs font-semibold text-finalizado">con “*” (permitido según la leyenda)</dt>
                </div>
                <div className="rounded-2xl bg-ejecucion-bg p-3">
                  <dd className="text-2xl font-extrabold text-ejecucion">{conOtroValor}</dd>
                  <dt className="text-xs font-semibold text-ejecucion">con condición o llamada</dt>
                </div>
                <div className="rounded-2xl bg-canvas p-3">
                  <dd className="text-2xl font-extrabold text-ink">{sinSimbolo}</dd>
                  <dt className="text-xs font-semibold text-ink-soft">sin símbolo en la planilla</dt>
                </div>
              </dl>
              <p className="mt-3 text-xs text-ink-soft">Conteo sobre la digitalización pendiente de validación. La celda sin símbolo no se interpreta como prohibición.</p>
              <Link href={`/uso-del-suelo?distrito=${d.codigo}`} className={`${btn.azul} mt-4`}>
                Consultar actividades en {d.codigo}
              </Link>
            </>
          ) : (
            <Aviso tipo="advertencia" className="mt-3">
              {d.codigo} no tiene columna en las planillas de usos del suelo. {d.notaUsos ?? "Sus usos se rigen por disposiciones particulares y requieren evaluación de la Dirección."}
            </Aviso>
          )}
        </section>

        <section className={tarjeta} aria-labelledby="edif-title">
          <h2 id="edif-title" className="flex items-center gap-2 text-xl font-extrabold text-ink">
            <Building2 className="size-5 text-primary" aria-hidden /> Edificación
          </h2>
          {hojas.length ? (
            <>
              {planilla && (
                <p className="mt-2 text-sm text-ink-soft">
                  La planilla trae:{" "}
                  {parametrosDe(planilla)
                    .map((p) => p.nombre.split(" — ")[0])
                    .join(" · ")}
                  .
                </p>
              )}
              <ul className="mt-4 grid gap-2">
                {hojas.map((h) => (
                  <li key={h.id}>
                    <Link href={`/edificacion/${h.id}`} className={`${btn.neutro} w-full justify-between`}>
                      <span>{tituloHoja(h)}</span>
                      <span className="text-xs font-semibold text-ink-soft">{h.hoja ? `hoja ${h.hoja}/34` : `diap. ${h.slide}`}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <Aviso tipo="advertencia" className="mt-3">
              No hay planilla de edificación para {d.codigo} en la documentación disponible.
            </Aviso>
          )}
        </section>

        <div className="grid gap-3 lg:col-span-2">
          <Aviso>{AVISO_ORIENTATIVO}</Aviso>
          <Fuente slide={d.slideIndice ?? undefined} />
        </div>
      </Container>
    </>
  );
}
