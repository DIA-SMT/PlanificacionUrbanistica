import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Maximize2 } from "lucide-react";
import { PlanoCiudad } from "@/components/mapa/PlanoCiudad";
import { SelectorConsulta, type OpcionConsulta } from "@/components/usos/SelectorConsulta";
import { COLOR_USO, MARCADOR_USO, PastillaUso } from "@/components/usos/PastillaUso";
import { Aviso, btn, Container, Fuente, PageHeader } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { calles, distritos, getActividad, getDistrito, gruposDistritos, usos } from "@/lib/data";
import { nombreNatural } from "@/lib/data/calles";
import { explicarRequerimiento } from "@/lib/usos/clasificar";
import { agruparPorEstado, usoPorDistrito } from "@/lib/usos/ubicacion";
import { resumenDistritosPlano } from "@/lib/mapa/resumen-distritos";

export const metadata: Metadata = {
  title: "¿Se permite mi actividad en esta ubicación?",
  description: "Elegí la actividad, escribí la dirección para verla en el plano de distritos y consultá qué dicen las planillas de usos del suelo para ese distrito.",
};

type Props = { searchParams: Promise<{ actividad?: string; calle?: string; altura?: string; distrito?: string; desde?: string; q?: string }> };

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
  const altura = calle && /^\d{1,5}$/.test(sp.altura ?? "") ? sp.altura : undefined;
  const distrito = sp.distrito ? getDistrito(sp.distrito) : undefined;
  const hoja = actividad ? usos.hojas.find((h) => h.hoja === actividad.hoja) : undefined;
  const leyenda = hoja?.leyenda ?? [];
  const porDistrito = actividad ? usoPorDistrito(actividad, usos.columnas, distritos, leyenda) : [];
  const resultadoDe = new Map(porDistrito.map((u) => [u.codigo, u.resultado]));
  const resultado = distrito ? resultadoDe.get(distrito.codigo) : undefined;

  const actual = { actividad: actividad?.id, calle: calle ? String(calle.id) : undefined, altura, distrito: distrito?.codigo };
  const consulta = (cambios: Partial<typeof actual>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...actual, ...cambios })) if (v) p.set(k, v);
    return p.toString();
  };
  const enlace = (cambios: Partial<typeof actual>, ancla?: string) => {
    const q = consulta(cambios);
    return `${RUTA}${q ? `?${q}` : ""}${ancla ? `#${ancla}` : ""}`;
  };
  const sin = (k: keyof typeof actual) => consulta({ [k]: undefined, ...(k === "calle" ? { altura: undefined } : {}) });
  const enPlano = calle ? `${nombreNatural(calle.nombre)}${altura ? ` ${altura}` : ""}` : "";
  const plano = resumenDistritosPlano();
  // El plano elige el distrito solo: vuelve a esta misma consulta con ?distrito=X.
  const vincular = { base: `${RUTA}?${consulta({ distrito: undefined })}`, actual: distrito?.codigo };
  const color = (codigo: string) => plano.info[codigo]?.color;

  return (
    <>
      <PageHeader
        eyebrow="Usos del suelo"
        title="¿Se permite mi actividad en esta ubicación?"
        description="Elegí la actividad y escribí la dirección o tocá tu zona en el plano: el distrito se reconoce solo y te mostramos qué dicen las planillas de usos del suelo."
        migas={[{ href: "/uso-del-suelo", label: "Usos del suelo" }]}
      />
      <Container className="pt-8">
        <Aviso>
          En el paso 2 escribí la calle y la altura, o tocá tu zona en el plano: el distrito se elige solo en el paso 3. Si el lugar está sobre un límite entre distritos, confirmalo con la Dirección.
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
                  <Link href={enlace({ calle: undefined, altura: undefined }, "paso-ubicacion")} className={btn.neutro}>
                    Cambiar calle
                  </Link>
                </div>
                <p className="mt-4 text-[0.95rem] leading-relaxed text-ink">
                  En el plano te marcamos en naranja la calle{altura ? " y, si el plano rotula esa altura, la cuadra: su distrito queda elegido en el paso 3" : ""}. Si no es tu cuadra, tocala en el plano y el distrito cambia solo.{!altura && ` Para ir directo a la cuadra, escribí la altura en el buscador del plano (por ejemplo, «${nombreNatural(calle.nombre)} 500»).`}
                </p>
                <div className="isolate mt-4 overflow-hidden rounded-md border border-trazo">
                  <PlanoCiudad key={enPlano} buscar={enPlano} alto="h-[30rem] max-h-[70vh]" rueda={false} distritos={plano} vincular={vincular} />
                </div>
                <p className="mt-3 text-sm">
                  <Link href={`/mapa?buscar=${encodeURIComponent(enPlano)}`} className={btn.texto}>
                    <Maximize2 className="size-4" aria-hidden /> Abrir el plano grande
                  </Link>
                </p>
              </>
            ) : (
              <>
                <SelectorConsulta opciones={OPCIONES_CALLE} etiqueta="Escribí la dirección" placeholder="Ej.: Av. Sáenz Peña 56, Mate de Luna 2300…" param="calle" base={sin("calle")} ancla="paso-ubicacion" direccion />
                <p className="mt-5 text-sm font-bold text-ink">O tocá tu zona en el plano</p>
                <p className="text-sm text-ink-soft">Acercate con + y −, y tocá donde queda tu local: el distrito se elige solo.</p>
                <div className="isolate mt-3 overflow-hidden rounded-md border border-trazo">
                  <PlanoCiudad key="sin-calle" alto="h-[28rem] max-h-[65vh]" rueda={false} distritos={plano} vincular={vincular} />
                </div>
              </>
            )}
          </Paso>

          <Paso n={3} id="paso-distrito" titulo="¿En qué distrito está?">
            {distrito ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="size-11 shrink-0 rounded-md ring-1 ring-black/15" style={{ backgroundColor: color(distrito.codigo) }} />
                  <div>
                    <p className="text-lg font-bold text-ink">
                      {distrito.codigo} · {distrito.nombre}
                    </p>
                    <p className="text-sm text-ink-soft">{sp.desde === "plano" ? "Reconocido en el plano. Si el lugar está justo sobre un límite, confirmalo con la Dirección." : "Elegido de la lista."}</p>
                  </div>
                </div>
                <Link href={enlace({ distrito: undefined }, "paso-distrito")} className={btn.neutro}>
                  Cambiar distrito
                </Link>
              </div>
            ) : (
              <>
            <p className="text-sm text-ink-soft">Se elige solo cuando ubicás la cuadra o tocás el plano del paso 2. Si ya lo sabés, elegilo acá:</p>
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
                      return (
                        <Link
                          key={d.codigo}
                          href={enlace({ distrito: d.codigo }, "resultado")}
                          title={d.nombre}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-trazo bg-surface px-3 text-sm font-bold text-ink transition hover:border-accion hover:text-accion"
                        >
                          {color(d.codigo) && <span aria-hidden className="size-3 rounded-[0.2rem] ring-1 ring-black/15" style={{ backgroundColor: color(d.codigo) }} />}
                          {d.codigo}
                          {r && <span className={`size-2.5 rounded-full ${MARCADOR_USO[r.estado]}`} aria-hidden />}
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
              </>
            )}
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
                {leyenda.length > 0 && (
                  <div className="border-t border-trazo p-5 text-sm sm:p-6">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-ink-soft">Referencias de la planilla (texto original)</h3>
                    <dl className="mt-3 grid gap-2">
                      {leyenda.map((l, i) => (
                        <div key={i} className="grid grid-cols-[5.5rem_1fr] gap-3">
                          <dt className="font-extrabold text-ink">{l.simbolo === "" ? "(celda en blanco)" : l.simbolo}</dt>
                          <dd className="text-ink-soft">{l.texto}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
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
