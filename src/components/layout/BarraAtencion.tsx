import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { getInfoInstitucional } from "@/lib/config/institucional";

/** Franja superior presente en todas las páginas: la atención presencial no queda escondida en el footer. */
export async function BarraAtencion() {
  const info = await getInfoInstitucional();
  return (
    <div className="on-dark bg-institucional text-white">
      <div className="mx-auto flex max-w-[88rem] flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 text-[0.82rem] sm:px-6 lg:px-10">
        <span className="flex items-center gap-1.5 font-semibold">
          <CalendarDays className="size-4 text-amarillo" aria-hidden />
          Consultas presenciales: {info.diasAtencion}
        </span>
        <span className="hidden items-center gap-1.5 text-white/85 sm:flex">
          <MapPin className="size-4 text-amarillo" aria-hidden />
          {info.zona}
        </span>
        <Link href="/contacto" className="ml-auto font-bold underline-offset-2 hover:underline">
          Atención y contacto
        </Link>
      </div>
    </div>
  );
}
