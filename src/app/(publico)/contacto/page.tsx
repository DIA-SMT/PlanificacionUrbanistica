import type { Metadata } from "next";
import Link from "next/link";
import { MapPinned } from "lucide-react";
import { TarjetaAtencion } from "@/components/institucional/TarjetaAtencion";
import { Aviso, btn, Container, PageHeader, Pendiente, tarjeta } from "@/components/ui/primitivas";
import { enlaceComoLlegar, getInfoInstitucional, mapaEmbebido } from "@/lib/config/institucional";
import { leerNovedades } from "@/lib/supabase/contenidos";

export const metadata: Metadata = {
  title: "Atención y contacto",
  description: "Consultas presenciales los martes y viernes. Teléfono, correo y ubicación de la Dirección de Planificación Urbanística de San Miguel de Tucumán.",
};

export default async function ContactoPage() {
  const info = await getInfoInstitucional();
  const avisos = (await leerNovedades(10).catch(() => [])).filter((n) => n.tipo !== "novedad");
  const coords = info.coordenadas.estado === "confirmado" ? info.coordenadas.valor : null;
  const direccion = info.direccion.estado === "confirmado" ? info.direccion.valor : null;
  const destino = enlaceComoLlegar(info);
  const mapa = mapaEmbebido(info);
  // Los datos de la Circular N.º 01 quedaron viejos: el aviso dice cuáles ya confirmó la Dirección.
  const hayTelefono = info.telefono.estado === "confirmado" && Boolean(info.telefono.valor);
  const hayCorreo = info.email.estado === "confirmado" && Boolean(info.email.valor);
  const avisoContacto =
    hayTelefono && hayCorreo
      ? { titulo: "Teléfono y correo.", texto: "Usá los de esta página: los de la Circular N.º 01 no están actualizados." }
      : hayCorreo
        ? { titulo: "Correo.", texto: "Escribí al correo de esta página: el de la Circular N.º 01 no está actualizado. Por ahora no hay un teléfono habilitado." }
        : hayTelefono
          ? { titulo: "Teléfono.", texto: "Llamá al teléfono de esta página: el de la Circular N.º 01 no está actualizado. El correo de la Dirección todavía está pendiente." }
          : { titulo: "Teléfono y correo.", texto: "Todavía están pendientes de confirmación; los de la Circular N.º 01 no están actualizados." };
  return (
    <>
      <PageHeader eyebrow="Contacto" title="Atención y contacto" description={`${info.nombre} · ${info.dependencia} · ${info.municipio}`} />
      <Container className="pt-8">
        <TarjetaAtencion enlaceContacto={false} />

        {avisos.length > 0 && (
          <section aria-labelledby="avisos-title" className="pt-8">
            <h2 id="avisos-title" className="sr-only">Avisos de atención</h2>
            <div className="grid gap-3">
              {avisos.map((a) => (
                <Aviso key={a.id} tipo="advertencia">
                  <strong>{a.titulo}.</strong> {a.cuerpo}
                </Aviso>
              ))}
            </div>
          </section>
        )}

        <div className="grid gap-6 pt-8 lg:grid-cols-2">
          <section className={tarjeta} aria-labelledby="ubic-title">
            <h2 id="ubic-title" className="flex items-center gap-2 text-xl eu-titular text-ink">
              <MapPinned className="size-5 text-primary" aria-hidden /> Cómo llegar
            </h2>
            {(coords || direccion) && destino ? (
              <div className="mt-4">
                {direccion && (
                  <>
                    <p className="font-bold text-ink">{direccion}</p>
                    <p className="mt-1 text-sm text-ink-soft">San Miguel de Tucumán</p>
                  </>
                )}
                {/* El mapa de Google ya trae su propio "Abrir en Maps" e indicaciones: el botón queda sólo si no hay mapa. */}
                {mapa ? (
                  <iframe
                    src={mapa}
                    title={`Mapa: ubicación de la ${info.nombre}`}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    className="mt-4 aspect-[4/3] w-full rounded-md border border-trazo bg-marfil sm:aspect-[16/10]"
                  />
                ) : (
                  <a href={destino} target="_blank" rel="noopener noreferrer" className={`${btn.azul} mt-4`}>
                    {coords ? "Abrir indicaciones" : "Abrir en Google Maps"}
                  </a>
                )}
              </div>
            ) : (
              <div className="textura-plano mt-4 grid min-h-48 place-items-center rounded-md border border-dashed border-line bg-canvas p-6 text-center">
                <div>
                  <p className="font-bold text-ink">{info.zona}</p>
                  <p className="mt-2">
                    <Pendiente>Mapa de ubicación: pendiente de confirmación</Pendiente>
                  </p>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">El mapa y el botón “Cómo llegar” se habilitan cuando la Dirección confirme la dirección exacta. No mostramos una ubicación estimada.</p>
                </div>
              </div>
            )}
          </section>
          <section className={tarjeta} aria-labelledby="antes-title">
            <h2 id="antes-title" className="text-xl eu-titular text-ink">Antes de acercarte</h2>
            <ul className="mt-3 grid gap-3 text-[0.95rem] leading-relaxed text-ink-soft">
              <li>
                <strong className="text-ink">Días de atención.</strong> Las consultas presenciales se atienden los {info.diasAtencion}. Este portal no gestiona turnos.
              </li>
              <li>
                <strong className="text-ink">Llevá la documentación completa.</strong> Si vas por una factibilidad de uso, armá antes tu listado con el{" "}
                <Link href="/tramites/factibilidad-comercial" className="font-bold text-primary hover:underline">
                  asistente de la Circular N.º 01
                </Link>
                .
              </li>
              <li>
                <strong className="text-ink">El sellado se paga en otro lugar:</strong> {info.sellado.organismo}, {info.sellado.direccion}.
              </li>
              <li>
                <strong className="text-ink">{avisoContacto.titulo}</strong> {avisoContacto.texto}
              </li>
            </ul>
          </section>
        </div>
      </Container>
    </>
  );
}
