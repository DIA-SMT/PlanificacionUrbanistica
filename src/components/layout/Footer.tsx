import Image from "next/image";
import Link from "next/link";
import { getInfoInstitucional } from "@/lib/config/institucional";
import { NAV_PRINCIPAL, NAV_SECUNDARIA } from "@/lib/config/navegacion";

export async function Footer() {
  const info = await getInfoInstitucional();
  return (
    <footer className="on-dark relative mt-24 overflow-hidden bg-institucional text-white sm:mt-32">
      <svg aria-hidden className="absolute inset-x-0 top-0 h-6 w-full" viewBox="0 0 1440 24" preserveAspectRatio="none">
        <path d="M0 0h1440v6C1000 22 450 22 0 8z" className="fill-[var(--fondo-pagina)]" />
        <path d="M0 8c450 14 1000 14 1440-2v4C1000 26 450 26 0 12z" className="fill-deco-amarillo" />
      </svg>
      <div className="mx-auto grid max-w-[88rem] gap-10 px-4 pb-10 pt-16 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-10">
        <div>
          <span className="inline-block rounded-2xl bg-white px-4 py-3">
            <Image src="/brand/logo-smt.png" alt="Ciudad San Miguel de Tucumán" width={409} height={121} className="h-9 w-auto" />
          </span>
          <p className="mt-4 text-lg font-extrabold">{info.nombre}</p>
          <p className="text-white/75">
            {info.dependencia} · {info.municipio}
          </p>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">La información del portal es orientativa y no sustituye la evaluación técnica ni los procedimientos administrativos correspondientes.</p>
        </div>
        <nav aria-label="Secciones">
          <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-amarillo">Consultas</h2>
          <ul className="mt-3 grid gap-2">
            {NAV_PRINCIPAL.slice(0, 6).map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="text-white/85 hover:text-white hover:underline">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Trámites e institucional">
          <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-amarillo">Trámites e institucional</h2>
          <ul className="mt-3 grid gap-2">
            {NAV_SECUNDARIA.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="text-white/85 hover:text-white hover:underline">
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/admin" className="text-white/85 hover:text-white hover:underline">
                Acceso del personal
              </Link>
            </li>
          </ul>
        </nav>
        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-[0.12em] text-amarillo">Atención presencial</h2>
          <p className="mt-3 text-white/85">
            Consultas presenciales: <strong className="text-white">{info.diasAtencion}</strong>.
          </p>
          <p className="mt-1 text-white/85">{info.zona}</p>
          <p className="mt-1 text-sm text-white/65">{info.direccion.valor ?? "Dirección exacta: pendiente de confirmación."}</p>
          <ul className="mt-3 grid gap-1 text-white/85">
            {info.telefono.valor && (
              <li>
                Tel.{" "}
                <a href={`tel:${info.telefono.valor.replace(/[^\d+]/g, "")}`} className="font-semibold text-white hover:underline">
                  {info.telefono.valor}
                </a>
              </li>
            )}
            {info.email.valor && (
              <li>
                <a href={`mailto:${info.email.valor}`} className="font-semibold text-white hover:underline">
                  {info.email.valor}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15">
        <p className="mx-auto max-w-[88rem] px-4 py-5 text-sm text-white/65 sm:px-6 lg:px-10">
          © {new Date().getFullYear()} {info.municipio}. Contenido normativo en proceso de validación por la Dirección.
        </p>
      </div>
    </footer>
  );
}
