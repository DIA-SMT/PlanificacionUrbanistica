import Link from "next/link";
import { CalendarDays, Clock, Mail, MapPin, Navigation, Phone } from "lucide-react";
import { getInfoInstitucional } from "@/lib/config/institucional";
import { btn, Pendiente } from "@/components/ui/primitivas";

/** Componente destacado de atención presencial. Se usa en la portada y en /contacto. */
export async function TarjetaAtencion({ enlaceContacto = true }: { enlaceContacto?: boolean }) {
  const info = await getInfoInstitucional();
  const tel = info.telefono.valor;
  const coords = info.coordenadas.estado === "confirmado" ? info.coordenadas.valor : null;
  return (
    <div className="grid overflow-hidden rounded-[2rem] bg-white shadow-[var(--shadow-soft)] ring-1 ring-line/70 lg:grid-cols-[1fr_1.1fr]">
      <div className="on-dark bg-[linear-gradient(160deg,var(--smt-institucional),var(--deco-azul))] p-7 text-white sm:p-10">
        <p className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em]">
          <span className="leaf h-3 w-5" aria-hidden /> Atención presencial
        </p>
        <p className="mt-5 flex items-start gap-3 text-[1.7rem] font-extrabold leading-tight tracking-[-0.02em] sm:text-[2.1rem]">
          <CalendarDays className="mt-1 size-8 shrink-0 text-amarillo" aria-hidden />
          <span>
            Consultas presenciales: <span className="text-amarillo">{info.diasAtencion}</span>
          </span>
        </p>
        <p className="mt-4 max-w-md leading-relaxed text-white/85">
          {info.nombre}, {info.dependencia}.
        </p>
        {enlaceContacto && (
          <Link href="/contacto" className={`${btn.sobreOscuro} mt-7`}>
            Atención y contacto
          </Link>
        )}
      </div>
      <dl className="grid gap-5 p-7 sm:grid-cols-2 sm:p-10">
        <div className="flex gap-3">
          <MapPin className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden />
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Ubicación</dt>
            <dd className="mt-1 font-semibold text-ink">{info.zona}</dd>
            <dd className="mt-1.5 text-sm text-ink-soft">{info.direccion.estado === "confirmado" && info.direccion.valor ? info.direccion.valor : <Pendiente>Dirección exacta: pendiente de confirmación</Pendiente>}</dd>
          </div>
        </div>
        <div className="flex gap-3">
          <Clock className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden />
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Horarios</dt>
            <dd className="mt-1 font-semibold text-ink">Martes y viernes</dd>
            <dd className="mt-1.5 text-sm text-ink-soft">{info.horarios.estado === "confirmado" && info.horarios.valor ? info.horarios.valor : <Pendiente>Horarios: pendientes de confirmación</Pendiente>}</dd>
          </div>
        </div>
        <div className="flex gap-3">
          <Phone className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden />
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Teléfono</dt>
            <dd className="mt-1 font-semibold text-ink">{tel ?? <span aria-label="Sin dato">—</span>}</dd>
            {info.telefono.fuente && <dd className="text-xs text-ink-soft">Según {info.telefono.fuente}</dd>}
          </div>
        </div>
        <div className="flex gap-3">
          <Mail className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden />
          <div className="min-w-0">
            <dt className="text-xs font-bold uppercase tracking-wide text-ink-soft">Correo electrónico</dt>
            <dd className="mt-1 break-words font-semibold text-ink">{info.email.valor ?? <span aria-label="Sin dato">—</span>}</dd>
            {info.email.fuente && <dd className="text-xs text-ink-soft">Según {info.email.fuente}</dd>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2.5 sm:col-span-2">
          {tel && (
            <a href={`tel:${tel.replace(/[^\d+]/g, "")}`} className={btn.azul}>
              <Phone className="size-4" aria-hidden /> Llamar
            </a>
          )}
          {info.email.valor && (
            <a href={`mailto:${info.email.valor}`} className={btn.secundario}>
              <Mail className="size-4" aria-hidden /> Escribir un correo
            </a>
          )}
          {coords && (
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`} target="_blank" rel="noopener noreferrer" className={btn.neutro}>
              <Navigation className="size-4" aria-hidden /> Cómo llegar
            </a>
          )}
        </div>
      </dl>
    </div>
  );
}
