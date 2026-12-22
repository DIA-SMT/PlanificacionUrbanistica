import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download, Maximize2 } from "lucide-react";
import { PlanoCiudad } from "@/components/mapa/PlanoCiudad";
import { VigenciaBadge } from "@/components/normativa/TextoOficial";
import { Aviso, btn, Container, PageHeader, tarjeta } from "@/components/ui/primitivas";
import { circular, inventario } from "@/lib/data";
import { DOCUMENTOS, getDocumento } from "@/lib/data/fuentes";
import { resumenDistritosPlano } from "@/lib/mapa/resumen-distritos";

type Props = { params: Promise<{ id: string }> };

// Sólo existen las rutas generadas: cualquier otra responde 404.
export const dynamicParams = false;
export const generateStaticParams = () => DOCUMENTOS.map((d) => ({ id: d.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = getDocumento((await params).id);
  return { title: d?.titulo ?? "Documento no encontrado", description: d?.descripcion };
}

const ENLACES: Record<string, { href: string; label: string }[]> = {
  "codigo-2017": [
    { href: "/normativa/codigo", label: "Texto del Código por artículos" },
    { href: "/uso-del-suelo", label: "Planillas de usos del suelo" },
    { href: "/edificacion", label: "Planillas de edificación" },
    { href: "/mapa", label: "Planos de distritos" },
    { href: "/nomenclador", label: "Nomenclador de calles" },
  ],
  "plano-base-2023": [
    { href: "/mapa", label: "Abrir el plano en pantalla grande" },
    { href: "/uso-del-suelo/ubicacion", label: "¿Se permite en mi ubicación?" },
  ],
  "circular-01": [{ href: "/tramites/factibilidad-comercial", label: "Asistente de factibilidad de uso permitido" }],
};

export default async function DocumentoPage({ params }: Props) {
  const d = getDocumento((await params).id);
  if (!d) notFound();
  const esPdf = d.archivo.toLowerCase().endsWith(".pdf");
  return (
    <>
      <PageHeader eyebrow={d.tipo} title={d.titulo} description={d.descripcion} migas={[{ href: "/normativa", label: "Normativa" }]}>
        <div className="flex flex-wrap items-center gap-2">
          <VigenciaBadge vigencia={d.vigencia} />
          <a href={d.descarga} className={btn.azul}>
            <Download className="size-4" aria-hidden /> Descargar original
          </a>
        </div>
      </PageHeader>
      <Container className="grid gap-6 pt-8 lg:grid-cols-[1fr_20rem]">
        <div className="grid content-start gap-6">
          {d.id === "plano-base-2023" ? (
            // El PDF entero no se lee en el navegador (es una lámina enorme): se muestra el mismo
            // plano en mosaicos, con zoom, buscador y distritos. El original sigue para descargar.
            <div className="isolate overflow-hidden rounded-lg border border-trazo bg-surface shadow-eu">
              <PlanoCiudad alto="h-[75vh] min-h-[28rem]" rueda={false} distritos={resumenDistritosPlano()} />
              <p className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm text-ink-soft">
                <span>Es el mismo plano del PDF, listo para acercar: usá + y − para leer calles y numeración.</span>
                <Link href="/mapa" className={btn.texto}>
                  <Maximize2 className="size-4" aria-hidden /> Pantalla grande
                </Link>
              </p>
            </div>
          ) : esPdf ? (
            <div className="overflow-hidden rounded-lg bg-surface shadow-eu border border-trazo">
              <iframe src={`${d.descarga}?ver=1`} title={`Visor del documento: ${d.titulo}`} className="h-[75vh] w-full" loading="lazy" />
              <p className="border-t border-line px-4 py-3 text-sm text-ink-soft">
                Si tu navegador no muestra el PDF, <a href={d.descarga} className="font-bold text-primary hover:underline">descargalo</a> o abrilo en el <Link href="/mapa" className="font-bold text-primary hover:underline">visor de planos</Link>.
              </p>
            </div>
          ) : d.id === "circular-01" ? (
            <article className={tarjeta}>
              <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Texto oficial digitalizado</p>
              <div className="texto-oficial mt-3 text-ink">
                {circular.encabezado.map((l) => (
                  <p key={l} className="text-center font-bold">{l}</p>
                ))}
                <ol className="mt-4 list-decimal space-y-2 pl-6">
                  {circular.requisitosGenerales.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ol>
                <ul className="mt-4 list-disc space-y-2 pl-6">
                  {circular.requisitosCondicionales.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
                <p>{circular.contacto.textoOriginal}</p>
              </div>
              <Aviso>
                El teléfono y el correo de esta circular no están actualizados. Los datos de contacto actualizados están en{" "}
                <Link href="/contacto" className="font-semibold text-primary underline">
                  Atención y contacto
                </Link>
                .
              </Aviso>
            </article>
          ) : (
            <Aviso>
              Este documento es una presentación de PowerPoint (.ppsx) y no puede previsualizarse en el navegador. Su contenido está digitalizado en las secciones del portal; para ver los gráficos y perfiles originales, descargalo.
            </Aviso>
          )}
        </div>
        <aside className="grid content-start gap-4">
          <div className={tarjeta}>
            <h2 className="eu-titular text-ink">Datos del documento</h2>
            <dl className="mt-3 grid gap-2.5 text-sm">
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Archivo</dt>
                <dd className="break-words text-ink">{d.archivo}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Versión</dt>
                <dd className="text-ink">{d.version}</dd>
              </div>
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Digitalización</dt>
                <dd className="text-ink">{new Date(inventario.generado).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric" })}</dd>
              </div>
            </dl>
          </div>
          <nav className={tarjeta} aria-label="Contenido digitalizado de este documento">
            <h2 className="eu-titular text-ink">En el portal</h2>
            <ul className="mt-2 grid gap-1.5">
              {(ENLACES[d.id] ?? []).map((e) => (
                <li key={e.href}>
                  <Link href={e.href} className={btn.texto}>
                    {e.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </Container>
    </>
  );
}
