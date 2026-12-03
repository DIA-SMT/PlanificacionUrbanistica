import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ListChecks } from "lucide-react";
import { FormularioTramite } from "@/components/admin/FormularioTramite";
import { AccionesFlujo, FiltroEstados, leerEstado, type ParametrosBusqueda } from "@/components/admin/flujo";
import { Encabezado, ErrorDeLectura, EstadoFlujo, Etiqueta, Paginacion, Tarjeta } from "@/components/admin/ui";
import { Aviso, EmptyState, btn, tarjeta } from "@/components/ui/primitivas";
import { leerPagina, rango } from "@/lib/admin/revision";
import { esEstado, puede, puedeEditarEnEstado } from "@/lib/auth/permisos";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import type { EstadoContenido } from "@/lib/data/types";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Trámites y requisitos" };

const TAMANO = 15;

interface Tramite {
  id: string;
  clave: string;
  titulo: string;
  descripcion: string | null;
  orden: number;
  estado: EstadoContenido;
  procedure_requirements: { tipo: string }[] | null;
}

export default async function TramitesPage({ searchParams }: { searchParams: ParametrosBusqueda }) {
  const sesion = await requerirPermisoPagina("contenido.ver_no_publicado");
  const params = await searchParams;
  const estado = leerEstado(params.estado);
  const pagina = leerPagina(params.pagina);
  const puedeCrear = puedeEditarEnEstado(sesion.rol, "contenidos", "borrador");

  const db = await crearClienteServidor();
  const { desde, hasta } = rango(pagina, TAMANO);
  let consulta = db.from("procedures").select("id, clave, titulo, descripcion, orden, estado, procedure_requirements(tipo)", { count: "exact" });
  if (estado) consulta = consulta.eq("estado", estado);
  const { data, error, count } = await consulta.order("orden").order("clave").range(desde, hasta);
  const tramites = (error ? [] : (data ?? [])).filter((t) => esEstado(t.estado)) as unknown as Tramite[];

  return (
    <>
      <Encabezado
        titulo="Trámites y requisitos"
        descripcion="Qué hay que presentar para cada trámite de la Dirección. El portal sólo informa los requisitos: no recibe documentación, no otorga turnos ni emite constancias."
      />

      <div className="space-y-6">
        <section aria-labelledby="titulo-listado" className="space-y-4">
          <h2 id="titulo-listado" className="text-lg font-extrabold tracking-[-0.01em] text-ink">
            Trámites cargados
          </h2>
          <FiltroEstados ruta="/admin/tramites" actual={estado} />

          {error ? (
            <ErrorDeLectura />
          ) : tramites.length === 0 ? (
            <EmptyState icon={<ListChecks className="size-6" aria-hidden />} title={estado ? "No hay trámites en ese estado" : "Todavía no hay trámites cargados"}>
              {estado ? "Probá con otro estado o quitá el filtro." : "La carga inicial (node scripts/seed-supabase.mjs) trae el trámite de la Circular N.º 01 para revisar. También podés crear uno desde acá."}
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-4">
                {tramites.map((t) => {
                  const requisitos = t.procedure_requirements ?? [];
                  const condicionales = requisitos.filter((r) => r.tipo === "condicional").length;
                  return (
                    <li key={t.id} className={tarjeta}>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <h3 className="break-words text-base font-extrabold text-ink">{t.titulo}</h3>
                          <p className="mt-1 break-all text-xs text-ink-soft">{t.clave}</p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          <Etiqueta>
                            {requisitos.length === 0 ? "Sin requisitos cargados" : `${requisitos.length - condicionales} generales · ${condicionales} condicionales`}
                          </Etiqueta>
                          <EstadoFlujo estado={t.estado} />
                        </div>
                      </div>
                      {t.descripcion && <p className="mt-3 line-clamp-3 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">{t.descripcion}</p>}
                      <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-line pt-4">
                        <Link href={`/admin/tramites/${t.id}`} className={btn.suave}>
                          {puedeEditarEnEstado(sesion.rol, "contenidos", t.estado) ? "Editar trámite y requisitos" : "Ver requisitos"}
                          <ArrowRight className="size-4" aria-hidden />
                        </Link>
                        <AccionesFlujo rol={sesion.rol} tipo="tramites" familia="contenidos" id={t.id} estado={t.estado} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <Paginacion ruta="/admin/tramites" parametros={{ estado: estado ?? undefined }} pagina={pagina} total={count ?? 0} tamano={TAMANO} />
            </>
          )}
        </section>

        {puedeCrear ? (
          <Tarjeta titulo="Nuevo trámite" descripcion="Se guarda como borrador. Después de crearlo podés cargarle los requisitos.">
            <FormularioTramite />
          </Tarjeta>
        ) : (
          <Aviso>Tu rol no puede crear trámites. Podés ver los existentes{puede(sesion.rol, "contenidos.revisar") ? " y validar los que estén pendientes de revisión." : "."}</Aviso>
        )}
      </div>
    </>
  );
}
