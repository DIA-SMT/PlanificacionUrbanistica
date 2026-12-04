import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { getInfoInstitucional } from "@/lib/config/institucional";

/** Franja superior discreta en todas las páginas: la atención presencial no queda escondida en el pie. */
export async function BarraAtencion() {
  const info = await getInfoInstitucional();
  const direccion = info.direccion.estado === "confirmado" && info.direccion.valor ? info.direccion.valor : info.zona;
  return (
    <div className="border-b border-trazo bg-marfil text-tinta">
      <div className="mx-auto flex max-w-[88rem] flex-wrap items-center gap-x-5 gap-y-1 px-4 py-1.5 text-[0.8rem] sm:px-6 lg:px-10">
        <span className="flex items-center gap-1.5 font-semibold">
          <CalendarDays className="size-3.5 text-accion" aria-hidden />
          Consultas presenciales: {info.diasAtencion}
        </span>
        <span className="hidden items-center gap-1.5 text-ink-soft md:flex">
          <MapPin className="size-3.5 text-accion" aria-hidden />
          {direccion}
        </span>
        <Link href="/contacto" className="eu-subrayado ml-auto font-bold">
          Atención y contacto
        </Link>
      </div>
    </div>
  );
}
