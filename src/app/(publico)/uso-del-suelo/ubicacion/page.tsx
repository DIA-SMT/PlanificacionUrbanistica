import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ExternalLink, MapPinned } from "lucide-react";
import { SelectorConsulta, type OpcionConsulta } from "@/components/usos/SelectorConsulta";
import { COLOR_USO, MARCADOR_USO, PastillaUso } from "@/components/usos/PastillaUso";
import { Aviso, btn, Container, Fuente, PageHeader } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { calles, cuadrantes, distritos, getActividad, getDistrito, gruposDistritos, planoGeneral, urlPlano, usos } from "@/lib/data";
import { nombreNatural } from "@/lib/data/calles";
import { explicarRequerimiento } from "@/lib/usos/clasificar";
import { agruparPorEstado, planosDeCuadrante, usoPorDistrito } from "@/lib/usos/ubicacion";

export const metadata: Metadata = {
  title: "¿Se permite mi actividad en esta ubicación?",
  description: "Elegí la actividad, ubicá tu calle en el plano de distritos y consultá qué dicen las planillas de usos del suelo para ese distrito.",
};

type Props = { searchParams: Promise<{ actividad?: string; calle?: string; distrito?: string; q?: string }> };

const RUTA = "/uso-del-suelo/ubicacion";

const TITULO_GRUPO = {
  permitido: "Permitido",
  condicionado: "Condicionado",
  sin_simbolo: "Sin símbolo en la planilla",
  requiere_evaluacion: "Lo evalúa la Dirección",
  sin_informacion: "Sin información",
} as const;

const OPCIONES_ACTIVIDAD: OpcionConsulta[] = usos.actividades.map((a) => ({ id: a.id, titulo: a.nombre, detalle: [a.categoria, a.rubro].filter(Boolean).join(" · "), extra: `${a.rubro ?? ""} ${a.categoria ?? ""}` }));
// Las calles se muestran como se dicen («General Mariano de Acha») y se buscan también por el nombre oficial.
const OPCIONES_CALLE: OpcionConsulta[] = calles.map((c) => ({ id: String(c.id), titulo: nombreNatural(c.nombre), detalle: [c.tipo, c.cuadrante && `cuadrante ${c.cuadrante}`, c.tramo && `tramo ${c.tramo}`].filter(Boolean).join(" · "), extra: `${c.nombre} ${c.codigo}` }));

function Paso({ n, id, titulo, children }: { n: number; id: string; titulo: string; children: React.ReactNode }) {
  return (
    <li id={id} className="scroll-mt-28 rounded-lg border border-trazo bg-surface p-5 shadow-eu sm:p-6">
      <div className="flex items-baseline gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-md bg-tinta font-serif text-base font-semibold text-sobre-solido" aria-hidden>
          {n}
        </span>
        <h2 className="eu-titular text-[1.35rem] text-ink">
          <span className="sr-only">Paso {n}: </span>
          {titulo}
        </h2>
      </div>
      <div className="mt-4">{children}</div>
    </li>
  );
}

export default async function UbicacionPage({ searchParams }: Props) {
  const sp = await searchParams;
  const actividad = sp.actividad ? getActividad(sp.actividad) : undefined;
  const calle = sp.calle ? calles.find((c) => String(c.id) === sp.calle) : undefined;
  const distrito = sp.distrito ? getDistrito(sp.distrito) : undefined;
  const hoja = actividad ? usos.hojas.find((h) => h.hoja === actividad.hoja) : undefined;
  const leyenda = hoja?.leyenda ?? [];
  const porDistrito = actividad ? usoPorDistrito(actividad, usos.columnas, distritos, leyenda) : [];
  const resultadoDe = new Map(porDistrito.map((u) => [u.codigo, u.resultado]));
  const resultado = distrito ? resultadoDe.get(distrito.codigo) : undefined;

  const actual = { actividad: actividad?.id, calle: calle ? String(calle.id) : undefined, distrito: distrito?.codigo };
  const consulta = (cambios: Partial<typeof actual>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...actual, ...cambios })) if (v) p.set(k, v);
    return p.toString();
  };
  const enlace = (cambios: Partial<typeof actual>, ancla?: string) => {
    const q = consulta(cambios);
    return `${RUTA}${q ? `?${q}` : ""}${ancla ? `#${ancla}` : ""}`;
  };
  const sin = (k: keyof typeof actual) => consulta({ [k]: undefined });
  const planos = calle ? planosDeCuadrante(calle.cuadrante).map((id) => cuadrantes.find((c) => c.id === id)).filter((c) => c !== undefined) : [];

  return (
    <>
      <PageHeader
        eyebrow="Usos del suelo"
        title="¿Se permite mi actividad en esta ubicación?"
        description="En tres pasos: elegí la actividad, ubicá tu calle en el plano de distritos y elegí el distrito. Te mostramos qué dicen las planillas de usos del suelo."
        migas={[{ href: "/uso-del-suelo", label: "Usos del suelo" }]}
      />
      <Container className="pt-8">
        <Aviso>
          Por ahora el portal no ubica una dirección automáticamente: los planos de distritos son láminas sin coordenadas. Por eso, en el paso 2 te abrimos el plano que corresponde a tu calle para que identifiques el distrito.
        </Aviso>

        <ol className="mt-6 grid gap-5">
          <Paso n={1} id="paso-actividad" titulo="¿Qué actividad querés desarrollar?">
            {actividad ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold text-ink">{actividad.nombre}</p>
                    <p className="text-sm text-ink-soft">{[actividad.categoria, actividad.rubro].filter(Boolean).join(" · ")}</p>
                  </div>
                  <Link href={enlace({ actividad: undefined }, "paso-actividad")} className={btn.neutro}>
                    Cambiar actividad
                  </Link>
                </div>
                <p className="mt-5 text-sm font-bold text-ink">Según las planillas, en cada distrito:</p>
                <dl className="mt-2 grid gap-3">
                  {agruparPorEstado(porDistrito).map((g) => (
                    <div key={g.estado} className="grid gap-1.5 sm:grid-cols-[13rem_1fr] sm:items-baseline">
                      <dt className="text-sm font-semibold text-ink-soft">{TITULO_GRUPO[g.estado]}</dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {g.distritos.map((d) => (
                          <Link key={d.codigo} href={enlace({ distrito: d.codigo }, "resultado")} title={d.nombre} className={`inline-flex min-h-8 items-center rounded-md px-2.5 text-sm font-bold transition hover:ring-2 hover:ring-accion ${COLOR_USO[g.estado]} ${distrito?.codigo === d.codigo ? "ring-2 ring-accion" : ""}`}>
                            {d.codigo}
                            {g.estado === "condicionado" && <span className="ml-1 font-semibold">{d.resultado.valor}</span>}
                          </Link>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 text-sm text-ink-soft">
                  ¿Ya sabés en qué distrito está tu local? Tocalo para ver el detalle.{" "}
                  <Link href={`/uso-del-suelo?actividad=${actividad.id}`} className="font-bold text-accion hover:underline">
                    Ver la actividad en las planillas
                  </Link>
                </p>
              </>
            ) : (
              <SelectorConsulta opciones={OPCIONES_ACTIVIDAD} etiqueta="Buscá la actividad o el rubro" placeholder="Ej.: consultorio, kiosco, panadería…" param="actividad" base={sin("actividad")} ancla="paso-ubicacion" inicial={(sp.q ?? "").slice(0, 80)} sugerencias={["consultorio", "kiosco", "panadería", "gimnasio", "taller"]} />
            )}
          </Paso>

          <Paso n={2} id="paso-ubicacion" titulo="¿Dónde queda?">
            {calle ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-lg font-bold text-ink">{nombreNatural(calle.nombre)}</p>
                    {nombreNatural(calle.nombre) !== calle.nombre && <p className="text-xs text-ink-soft">Nomenclador: {calle.nombre}</p>}
                    <p className="text-sm text-ink-soft">{[calle.tipo, calle.cuadrante ? `cuadrante ${calle.cuadrante}` : "sin cuadrante en el nomenclador", calle.tramo && `tramo ${calle.tramo}`, calle.codigo && `código ${calle.codigo}`].filter(Boolean).join(" · ")}</p>
                  </div>
                  <Link href={enlace({ calle: undefined }, "paso-ubicacion")} className={btn.neutro}>
                    Cambiar calle
                  </Link>
                </div>
                <p className="mt-4 text-[0.95rem] leading-relaxed text-ink">
                  Abrí el plano, buscá tu cuadra y fijate el código del distrito que la contiene (por ejemplo, C2 o R2a). Una misma calle puede atravesar varios distritos: mirá la cuadra exacta.
                </p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {(planos.length ? planos.map((c) => ({ href: `/mapa?vista=${c.id}`, titulo: `Plano del cuadrante ${c.nombre}`, media: c.media })) : [{ href: "/mapa", titulo: planoGeneral.titulo, media: planoGeneral.media }]).map((p) => (
                    <li key={p.href}>
                      <a href={p.href} target="_blank" rel="noopener" className="eu-tarjeta group block overflow-hidden rounded-md border border-trazo bg-surface">
                        <Image src={urlPlano(p.media, true)} alt="" width={640} height={676} className="aspect-[4/3] w-full border-b border-trazo bg-marfil object-contain p-2" />
                        <span className="flex items-center gap-2 px-4 py-3 font-bold text-ink">
                          <MapPinned className="size-4 shrink-0 text-accion" aria-hidden />
                          {p.titulo}
                          <ExternalLink className="ml-auto size-4 shrink-0 text-accion" aria-hidden />
                          <span className="sr-only">(se abre en otra pestaña)</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
                {planos.length > 1 && <p className="mt-3 text-sm text-ink-soft">El nomenclador la ubica en el cuadrante «{calle.cuadrante}»: puede figurar en cualquiera de los dos planos.</p>}
              </>
            ) : (
              <>
                <SelectorConsulta opciones={OPCIONES_CALLE} etiqueta="Buscá la calle" placeholder="Ej.: 24 de Setiembre, Av. Mate de Luna…" param="calle" base={sin("calle")} ancla="paso-ubicacion" />
                <p className="mt-4 text-sm text-ink-soft">
                  ¿Ya sabés el distrito? Pasá directo al paso 3. ¿No encontrás la calle?{" "}
                  <Link href="/mapa" className="font-bold text-accion hover:underline">
                    Abrí el mapa urbanístico
                  </Link>
                  .
                </p>
              </>
            )}
          </Paso>

          <Paso n={3} id="paso-distrito" titulo="¿En qué distrito está?">
            <p className="text-sm text-ink-soft">Elegí el código que viste en el plano.</p>
            {actividad && (
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-ink-soft">
                {agruparPorEstado(porDistrito).map((g) => (
                  <span key={g.estado} className="inline-flex items-center gap-1.5">
                    <span className={`size-2.5 rounded-full ${MARCADOR_USO[g.estado]}`} aria-hidden />
                    {TITULO_GRUPO[g.estado]}
                  </span>
                ))}
              </p>
            )}
            <div className="mt-4 grid gap-4">
              {gruposDistritos().map((g) => (
                <div key={g.grupo}>
                  <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-ink-soft">{g.grupo}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {g.distritos.map((d) => {
                      const r = resultadoDe.get(d.codigo);
                      const activo = distrito?.codigo === d.codigo;
                      return (
                        <Link
                          key={d.codigo}
                          href={enlace({ distrito: d.codigo }, "resultado")}
                          title={d.nombre}
                          aria-current={activo ? "true" : undefined}
                          className={`inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-sm font-bold transition ${activo ? "border-tinta bg-tinta text-sobre-solido" : "border-trazo bg-surface text-ink hover:border-accion hover:text-accion"}`}
                        >
                          {r && <span className={`size-2.5 rounded-full ${MARCADOR_USO[r.estado]}`} aria-hidden />}
                          {d.codigo}
                          {r && <span className="sr-only">: {r.etiqueta}</span>}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-ink-soft">
              <Link href="/distritos" className="font-bold text-accion hover:underline">
                Qué es cada distrito
              </Link>
            </p>
          </Paso>
        </ol>

        {distrito && (
          <section id="resultado" aria-labelledby="resultado-title" className="mt-8 scroll-mt-28">
            {actividad && resultado ? (
              <div className="rounded-lg border border-trazo bg-surface shadow-eu">
                <div className="border-b border-trazo p-5 sm:p-6">
                  <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-accion">Resultado</p>
                  <h2 id="resultado-title" className="eu-titular mt-2 text-[1.6rem] text-ink sm:text-[1.9rem]">
                    {actividad.nombre} en el distrito {distrito.codigo}
                  </h2>
                  <p className="mt-1 text-sm text-ink-soft">{distrito.nombre}</p>
                  <div className="mt-4">
                    <PastillaUso estado={resultado.estado}>{resultado.estado === "condicionado" ? `${resultado.etiqueta}: ${resultado.valor}` : resultado.etiqueta}</PastillaUso>
                  </div>
                  <p className="mt-3 text-[0.98rem] leading-relaxed text-ink">{resultado.explicacion}</p>
                  {distrito.notaUsos && <p className="mt-2 text-sm text-ink-soft">{distrito.notaUsos}</p>}
                </div>
                <dl className="grid gap-4 p-5 text-sm sm:grid-cols-3 sm:p-6">
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Estacionamiento</dt>
                    <dd className="mt-1 text-ink">{explicarRequerimiento(actividad.estacionamiento, leyenda, "estacionamiento")}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Carga y descarga</dt>
                    <dd className="mt-1 text-ink">{explicarRequerimiento(actividad.carga, leyenda, "carga")}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Observaciones</dt>
                    <dd className="mt-1 text-ink">{actividad.observaciones || "Sin observaciones en la planilla."}</dd>
                  </div>
                </dl>
                <div className="flex flex-wrap gap-3 border-t border-trazo p-5 sm:p-6">
                  {(resultado.estado === "permitido" || resultado.estado === "condicionado") && (
                    <Link href="/tramites/factibilidad-comercial" className={btn.primario}>
                      Armá la documentación de la factibilidad <ArrowRight className="eu-flecha size-4" aria-hidden />
                    </Link>
                  )}
                  <Link href={`/distritos/${distrito.codigo}`} className={btn.suave}>
                    Ficha del distrito {distrito.codigo}
                  </Link>
                  <Link href={`/uso-del-suelo/hoja/${actividad.hoja}`} className={btn.suave}>
                    Hoja {actividad.hoja}/63 de la planilla
                  </Link>
                  <Link href="/contacto" className={btn.suave}>
                    Consultar a la Dirección
                  </Link>
                </div>
                <div className="px-5 pb-5 sm:px-6 sm:pb-6">
                  <Fuente slide={actividad.slide}>Planillas de usos del suelo, hoja {actividad.hoja}/63 — Código de Planeamiento Urbano, Ordenanza N.º 2648/98</Fuente>
                </div>
              </div>
            ) : (
              <Aviso>
                <strong id="resultado-title">Distrito {distrito.codigo}.</strong> Elegí la actividad en el{" "}
                <a href="#paso-actividad" className="font-bold text-accion hover:underline">
                  paso 1
                </a>{" "}
                para ver qué dice la planilla.
              </Aviso>
            )}
          </section>
        )}

        <Aviso tipo="advertencia" className="mt-8">
          {AVISO_ORIENTATIVO}
        </Aviso>
      </Container>
    </>
  );
}
