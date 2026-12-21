import Image from "next/image";
import Link from "next/link";
import { getInfoInstitucional } from "@/lib/config/institucional";
import { NAV_PRINCIPAL, NAV_SECUNDARIA } from "@/lib/config/navegacion";
import { inventario } from "@/lib/data";

const T = inventario.totales;
// Lo que hay cargado en el portal, según el inventario de los documentos de origen.
const CIFRAS = [
  { valor: T.distritos, nombre: "Distritos" },
  { valor: T.actividades, nombre: "Actividades" },
  { valor: T.calles, nombre: "Calles" },
  { valor: T.articulos, nombre: "Artículos del Código" },
];

const TITULO = "text-xs font-extrabold uppercase tracking-wider text-tinta";
const ENLACE = "text-ink-soft transition hover:text-accion";

export async function Footer() {
  const info = await getInfoInstitucional();
  return (
    <footer className="mt-24 border-t border-trazo bg-surface text-tinta sm:mt-32">
      <div className="mx-auto max-w-[88rem] px-5 sm:px-8 lg:px-10">
        <dl className="grid grid-cols-2 gap-6 border-b border-trazo py-12 text-center md:grid-cols-4">
          {CIFRAS.map((c) => (
            <div key={c.nombre} className="flex flex-col-reverse">
              <dt className="mt-1 text-xs font-medium text-ink-soft">{c.nombre}</dt>
              <dd className="pt-titular text-2xl sm:text-3xl">{c.valor}</dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <div>
            <Image src="/brand/logo-smt.png" alt="Ciudad San Miguel de Tucumán" width={409} height={121} className="h-10 w-auto oscuro:hidden" />
            <Image src="/brand/logo-smt-neg.png" alt="Ciudad San Miguel de Tucumán" width={910} height={297} className="hidden h-10 w-auto oscuro:block" />
            <p className="mt-4 text-sm font-extrabold leading-tight">{info.nombre}</p>
            <p className="text-xs text-ink-soft">
              {info.dependencia} · {info.municipio}
            </p>
            <p className="mt-4 max-w-xs text-xs leading-relaxed text-ink-soft">La información del portal es orientativa y no sustituye la evaluación técnica ni los procedimientos administrativos correspondientes.</p>
          </div>
          <nav aria-label="Secciones">
            <h2 className={TITULO}>Consultas</h2>
            <ul className="mt-3 grid gap-2 text-sm">
              {NAV_PRINCIPAL.slice(0, 6).map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className={ENLACE}>
                    {n.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Factibilidades e institucional">
            <h2 className={TITULO}>Factibilidades e institucional</h2>
            <ul className="mt-3 grid gap-2 text-sm">
              {NAV_SECUNDARIA.map((n) => (
                <li key={n.href}>
                  <Link href={n.href} className={ENLACE}>
                    {n.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/admin" className={ENLACE}>
                  Acceso del personal
                </Link>
              </li>
            </ul>
          </nav>
          <div>
            <h2 className={TITULO}>Atención presencial</h2>
            <ul className="mt-3 grid gap-2 text-sm text-ink-soft">
              <li>
                Consultas presenciales: <strong className="text-tinta">{info.diasAtencion}</strong>.
              </li>
              <li>{info.zona}</li>
              <li>{info.direccion.valor ?? "Dirección exacta: pendiente de confirmación."}</li>
              {info.telefono.valor && (
                <li>
                  Tel.{" "}
                  <a href={`tel:${info.telefono.valor.replace(/[^\d+]/g, "")}`} className="font-semibold text-tinta hover:text-accion">
                    {info.telefono.valor}
                  </a>
                </li>
              )}
              {info.email.valor && (
                <li>
                  <a href={`mailto:${info.email.valor}`} className="font-semibold text-tinta hover:text-accion">
                    {info.email.valor}
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-2 border-t border-trazo py-6 text-xs text-ink-soft sm:flex-row">
          <p>
            © {new Date().getFullYear()} {info.municipio} · {info.nombre}
          </p>
          <p>{info.dependencia}</p>
        </div>
      </div>
    </footer>
  );
}
