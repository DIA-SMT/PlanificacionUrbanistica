"use client";

import { useId, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import { puntaje } from "@/lib/search/normalizar";
import { campo } from "@/components/ui/primitivas";
import { separarDireccion } from "@/lib/mapa/plano-ciudad";

export interface OpcionConsulta {
  id: string;
  titulo: string;
  detalle?: string;
  /** Texto que también se busca, sin mostrarse. */
  extra?: string;
}

interface Props {
  opciones: OpcionConsulta[];
  etiqueta: string;
  placeholder: string;
  /** Parámetro de la URL que fija la opción elegida. */
  param: string;
  /** Resto de la consulta actual ("actividad=…&distrito=…"), que se conserva al elegir. */
  base: string;
  /** Ancla del paso siguiente. */
  ancla?: string;
  inicial?: string;
  sugerencias?: string[];
  max?: number;
  /** Se escribe una dirección: «Av. Sáenz Peña 56» busca la calle y lleva la altura en la URL (`altura=56`). */
  direccion?: boolean;
}

/** Buscador de una lista con resultados como enlaces: elegir una opción la fija en la URL. */
export function SelectorConsulta({ opciones, etiqueta, placeholder, param, base, ancla, inicial = "", sugerencias = [], max = 8, direccion = false }: Props) {
  const id = useId();
  const [q, setQ] = useState(inicial);
  const escrito = q.trim();
  const { calle, altura } = direccion ? separarDireccion(escrito) : { calle: escrito, altura: null };
  const consulta = calle.length >= 2 ? calle : escrito;
  const encontradas = useMemo(() => {
    if (consulta.length < 2) return [];
    return opciones
      .map((o) => ({ o, p: Math.max(puntaje(o.titulo, consulta), o.extra ? puntaje(`${o.titulo} ${o.extra}`, consulta) - 15 : 0) }))
      .filter((x) => x.p > 0)
      .sort((a, b) => b.p - a.p || a.o.titulo.localeCompare(b.o.titulo, "es"))
      .map((x) => x.o);
  }, [opciones, consulta]);
  const href = (o: OpcionConsulta) => `?${base ? `${base}&` : ""}${param}=${encodeURIComponent(o.id)}${altura !== null ? `&altura=${altura}` : ""}${ancla ? `#${ancla}` : ""}`;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-ink">
        {etiqueta}
      </label>
      <span className="relative block">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-accion" aria-hidden />
        <input id={id} type="search" autoComplete="off" className={`${campo} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} aria-describedby={`${id}-estado`} />
      </span>
      {consulta.length < 2 && sugerencias.length > 0 && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
          <span>Probá con:</span>
          {sugerencias.map((s) => (
            <button key={s} type="button" onClick={() => setQ(s)} className="eu-subrayado min-h-8 font-semibold text-tinta hover:text-accion">
              {s}
            </button>
          ))}
        </p>
      )}
      <p id={`${id}-estado`} role="status" className={consulta.length >= 2 ? "mt-3 text-sm text-ink-soft" : "sr-only"}>
        {consulta.length >= 2 && (encontradas.length === 0 ? `No encontramos “${escrito}”. Probá con otra palabra.` : `${encontradas.length} ${encontradas.length === 1 ? "resultado" : "resultados"}${encontradas.length > max ? `: te mostramos los ${max} primeros` : ""}${altura !== null ? `. Elegí la calle y te mostramos la cuadra del ${altura} en el plano.` : ""}`)}
      </p>
      {encontradas.length > 0 && (
        <ul className="mt-2 grid gap-2">
          {encontradas.slice(0, max).map((o) => (
            <li key={o.id}>
              <Link href={href(o)} className="eu-tarjeta flex items-center gap-3 rounded-md border border-trazo bg-surface px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-ink">{o.titulo}</span>
                  {o.detalle && <span className="block text-sm text-ink-soft">{o.detalle}</span>}
                </span>
                <ChevronRight className="eu-flecha-tarjeta eu-flecha size-4 shrink-0 text-accion" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
