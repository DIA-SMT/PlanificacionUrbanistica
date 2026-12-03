"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle2, Download, FileDown, Printer, RotateCcw } from "lucide-react";
import { ETIQUETA_RELACION, ETIQUETA_TIPO, modeloNota, porcentaje, requisitosPara, validarSolicitud, type DatosSolicitud, type RelacionPropiedad, type TipoSolicitud } from "@/lib/factibilidad/reglas";
import { Aviso, btn, campo } from "@/components/ui/primitivas";

const CLAVE = "factibilidad-v1";

interface Props {
  autoridad: string;
  diasAtencion: string;
  zona: string;
  aviso: string;
}

type Parcial = Partial<DatosSolicitud>;

function Opcion<T extends string>({ name, value, actual, onChange, titulo, detalle }: { name: string; value: T; actual: T | undefined; onChange: (v: T) => void; titulo: string; detalle?: string }) {
  const sel = actual === value;
  return (
    <label className={`flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary ${sel ? "border-primary bg-tono-azul" : "border-line bg-white hover:border-primary/40"}`}>
      <input type="radio" name={name} value={value} checked={sel} onChange={() => onChange(value)} className="mt-1 size-4 accent-primary" />
      <span>
        <span className="block font-bold text-ink">{titulo}</span>
        {detalle && <span className="block text-sm text-ink-soft">{detalle}</span>}
      </span>
    </label>
  );
}

export function AsistenteFactibilidad({ autoridad, diasAtencion, zona, aviso }: Props) {
  const [paso, setPaso] = useState(0);
  const [datos, setDatos] = useState<Parcial>({ actividad: "" });
  const [reunidos, setReunidos] = useState<string[]>([]);
  const [errores, setErrores] = useState<string[]>([]);
  const [cargado, setCargado] = useState(false);

  // El avance se guarda sólo en este dispositivo (no viaja al servidor ni incluye datos personales).
  // Se lee después de hidratar para que el HTML del servidor y el del navegador coincidan.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE) ?? "null");
      if (g?.datos) {
        setDatos(g.datos);
        setReunidos(g.reunidos ?? []);
        setPaso(g.paso ?? 0);
      }
    } catch {}
    setCargado(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!cargado) return;
    try {
      localStorage.setItem(CLAVE, JSON.stringify({ datos, reunidos, paso }));
    } catch {}
  }, [datos, reunidos, paso, cargado]);

  const completo = validarSolicitud(datos).length === 0;
  const requisitos = useMemo(() => (completo ? requisitosPara(datos as DatosSolicitud) : []), [datos, completo]);
  const hechos = requisitos.filter((r) => reunidos.includes(r.id)).length;
  const pct = porcentaje(requisitos.length, hechos);

  const set = (p: Parcial) => {
    setDatos((d) => ({ ...d, ...p }));
    setErrores([]);
  };
  const siguiente = () => {
    const faltan: string[] = [];
    if (paso === 0 && !datos.tipo) faltan.push("Elegí el tipo de solicitud.");
    if (paso === 1) {
      if (!datos.relacion) faltan.push("Indicá tu relación con la propiedad.");
      else if (datos.relacion !== "inquilino" && datos.propiedadAlquilada === undefined) faltan.push("Indicá si la propiedad está alquilada.");
    }
    if (paso === 2) faltan.push(...validarSolicitud(datos));
    setErrores(faltan);
    if (!faltan.length) setPaso((p) => p + 1);
  };
  const reiniciar = () => {
    setDatos({ actividad: "" });
    setReunidos([]);
    setPaso(0);
    setErrores([]);
  };

  const descargarPdf = async (tipo: "checklist" | "nota") => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const d = datos as DatosSolicitud;
    const ancho = 170;
    let y = 22;
    const linea = (texto: string, opts: { negrita?: boolean; tam?: number; salto?: number; sangria?: number } = {}) => {
      doc.setFont("helvetica", opts.negrita ? "bold" : "normal");
      doc.setFontSize(opts.tam ?? 11);
      const partes = doc.splitTextToSize(texto || " ", ancho - (opts.sangria ?? 0));
      for (const p of partes) {
        if (y > 280) {
          doc.addPage();
          y = 22;
        }
        doc.text(p, 20 + (opts.sangria ?? 0), y);
        y += opts.salto ?? 6;
      }
    };
    if (tipo === "checklist") {
      linea("Municipalidad de San Miguel de Tucumán", { tam: 9 });
      linea("Dirección de Planificación Urbanística — Secretaría de Obras Públicas", { tam: 9 });
      y += 4;
      linea("Factibilidad de uso permitido", { negrita: true, tam: 16, salto: 8 });
      linea("Documentación a presentar (Circular N.º 01)", { negrita: true, tam: 12, salto: 8 });
      linea(`Tipo de solicitud: ${ETIQUETA_TIPO[d.tipo]}`);
      linea(`Solicitante: ${ETIQUETA_RELACION[d.relacion]}`);
      linea(`Actividad: ${d.actividad.trim()}`);
      y += 4;
      for (const r of requisitos) {
        linea(`${reunidos.includes(r.id) ? "[x]" : "[  ]"}  ${r.titulo}`, { negrita: true });
        if (r.detalle) linea(r.detalle, { tam: 9.5, sangria: 9, salto: 5 });
        if (r.motivo) linea(r.motivo, { tam: 9.5, sangria: 9, salto: 5 });
        y += 1.5;
      }
      y += 4;
      linea(`Consultas presenciales: ${diasAtencion}. ${zona}.`, { tam: 10 });
      linea("Este listado es una guía. No constituye un expediente, un certificado ni una confirmación de factibilidad.", { tam: 9, salto: 5 });
      linea(aviso, { tam: 9, salto: 5 });
      doc.save("checklist-factibilidad.pdf");
    } else {
      linea("MODELO ORIENTATIVO DE NOTA — completá los datos antes de presentarla por triplicado", { tam: 8.5, salto: 10 });
      for (const l of modeloNota(d, autoridad)) linea(l, { salto: l ? 6.5 : 4 });
      doc.save("modelo-nota-factibilidad.pdf");
    }
  };

  const pasos = ["Tipo de solicitud", "Relación con la propiedad", "Actividad", "Tu documentación"];

  return (
    <div className="rounded-[1.6rem] bg-white p-5 shadow-[var(--shadow-lift)] ring-1 ring-line/70 sm:p-8">
      <ol className="no-print mb-7 grid grid-cols-4 gap-2" aria-label="Pasos">
        {pasos.map((p, i) => (
          <li key={p} aria-current={i === paso ? "step" : undefined}>
            <span className={`block h-1.5 rounded-full ${i <= paso ? "bg-primary" : "bg-line"}`} />
            <span className={`mt-2 hidden text-xs font-bold sm:block ${i === paso ? "text-primary" : "text-ink-soft"}`}>
              {i + 1}. {p}
            </span>
          </li>
        ))}
      </ol>
      <p className="mb-4 text-sm font-bold text-primary sm:hidden">
        Paso {paso + 1} de {pasos.length}: {pasos[paso]}
      </p>

      {paso === 0 && (
        <fieldset>
          <legend className="text-xl font-extrabold text-ink">¿Qué necesitás solicitar?</legend>
          <div className="mt-4 grid gap-3">
            {(Object.keys(ETIQUETA_TIPO) as TipoSolicitud[]).map((t) => (
              <Opcion key={t} name="tipo" value={t} actual={datos.tipo} onChange={(v) => set({ tipo: v })} titulo={ETIQUETA_TIPO[t]} detalle={{ nueva: "Vas a iniciar una actividad en un inmueble.", traslado: "La actividad ya está habilitada y se muda a otro inmueble.", transferencia: "La actividad continúa y cambia su titular." }[t]} />
            ))}
          </div>
        </fieldset>
      )}

      {paso === 1 && (
        <div className="space-y-7">
          <fieldset>
            <legend className="text-xl font-extrabold text-ink">¿Cuál es tu relación con la propiedad?</legend>
            <div className="mt-4 grid gap-3">
              {(Object.keys(ETIQUETA_RELACION) as RelacionPropiedad[]).map((r) => (
                <Opcion key={r} name="relacion" value={r} actual={datos.relacion} onChange={(v) => set({ relacion: v, propiedadAlquilada: v === "inquilino" ? true : undefined })} titulo={ETIQUETA_RELACION[r]} detalle={{ propietario: "Sos titular del inmueble.", inquilino: "Alquilás el inmueble donde se realiza la actividad.", representante: "Hacés el trámite en nombre de otra persona." }[r]} />
              ))}
            </div>
          </fieldset>
          {datos.relacion && datos.relacion !== "inquilino" && (
            <fieldset>
              <legend className="text-lg font-extrabold text-ink">¿La actividad se va a realizar en una propiedad alquilada?</legend>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Opcion name="alquilada" value="si" actual={datos.propiedadAlquilada === undefined ? undefined : datos.propiedadAlquilada ? "si" : "no"} onChange={() => set({ propiedadAlquilada: true })} titulo="Sí, está alquilada" />
                <Opcion name="alquilada" value="no" actual={datos.propiedadAlquilada === undefined ? undefined : datos.propiedadAlquilada ? "si" : "no"} onChange={() => set({ propiedadAlquilada: false })} titulo="No" />
              </div>
            </fieldset>
          )}
        </div>
      )}

      {paso === 2 && (
        <div>
          <label className="grid gap-2">
            <span className="text-xl font-extrabold text-ink">¿Qué actividad querés realizar?</span>
            <span className="text-sm text-ink-soft">Describila con tus palabras (por ejemplo: “venta de indumentaria”). No hace falta ningún dato personal.</span>
            <input className={campo} value={datos.actividad ?? ""} maxLength={200} onChange={(e) => set({ actividad: e.target.value })} placeholder="Actividad a realizar" />
          </label>
          <p className="mt-3 text-sm text-ink-soft">
            ¿Querés ver en qué distritos figura esa actividad?{" "}
            <Link href={`/uso-del-suelo${datos.actividad?.trim() ? `?q=${encodeURIComponent(datos.actividad.trim())}` : ""}`} className="font-bold text-primary hover:underline">
              Consultá los usos del suelo
            </Link>
            .
          </p>
        </div>
      )}

      {paso === 3 && completo && (
        <div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-ink">Documentación para tu caso</h2>
              <p className="mt-1 text-sm text-ink-soft">
                {ETIQUETA_TIPO[datos.tipo!]} · {ETIQUETA_RELACION[datos.relacion!]} · {datos.actividad!.trim()}
              </p>
            </div>
            <p className="text-right" role="status">
              <span className="block text-3xl font-extrabold leading-none text-ink">{pct}%</span>
              <span className="text-sm text-ink-soft">
                {hechos} de {requisitos.length} reunidos
              </span>
            </p>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-canvas" aria-hidden>
            <div className="h-full rounded-full bg-finalizado-marcador transition-[width] duration-300" style={{ width: `${pct}%` }} />
          </div>

          <ul className="mt-6 grid gap-2.5">
            {requisitos.map((r) => {
              const ok = reunidos.includes(r.id);
              return (
                <li key={r.id}>
                  <label className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-primary ${ok ? "border-finalizado/30 bg-finalizado-bg" : "border-line bg-white hover:border-primary/40"}`}>
                    <input type="checkbox" checked={ok} onChange={() => setReunidos((l) => (ok ? l.filter((x) => x !== r.id) : [...l, r.id]))} className="mt-1 size-5 accent-primary" />
                    <span>
                      <span className="block font-bold text-ink">{r.titulo}</span>
                      {r.detalle && <span className="mt-0.5 block text-sm text-ink-soft">{r.detalle}</span>}
                      {r.motivo && <span className="mt-1 inline-block rounded-full bg-tono-azul px-2.5 py-0.5 text-xs font-bold text-tono-azul-fg">{r.motivo}</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          {pct === 100 && (
            <div className="mt-5 flex items-start gap-3 rounded-2xl bg-tono-verde p-4">
              <CheckCircle2 className="size-6 shrink-0 text-tono-verde-fg" aria-hidden />
              <p className="text-sm text-ink">
                <strong>Tenés toda la documentación marcada.</strong> Presentala en la Dirección los días de atención presencial. La Dirección evalúa cada pedido: este listado no confirma la factibilidad.
              </p>
            </div>
          )}

          <div className="no-print mt-6 flex flex-wrap gap-2.5">
            <button type="button" onClick={() => descargarPdf("checklist")} className={btn.azul}>
              <Download className="size-4" aria-hidden /> Descargar checklist (PDF)
            </button>
            <button type="button" onClick={() => descargarPdf("nota")} className={btn.secundario}>
              <FileDown className="size-4" aria-hidden /> Modelo de nota
            </button>
            <button type="button" onClick={() => window.print()} className={btn.neutro}>
              <Printer className="size-4" aria-hidden /> Imprimir
            </button>
            <a href="/api/documentos/circular-01" className={btn.neutro}>
              <FileDown className="size-4" aria-hidden /> Circular original
            </a>
          </div>

          <div className="mt-6 flex items-start gap-3 rounded-2xl bg-canvas p-4 text-sm text-ink">
            <CalendarDays className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <p>
              <strong>Consultas presenciales: {diasAtencion}.</strong> {zona}.{" "}
              <Link href="/contacto" className="font-bold text-primary hover:underline">
                Ver atención y contacto
              </Link>
            </p>
          </div>
          <Aviso className="mt-3">La factibilidad de uso es una evaluación urbanística previa: no es la habilitación comercial definitiva. Este asistente no genera expedientes, certificados ni aprobaciones.</Aviso>
        </div>
      )}

      {errores.length > 0 && (
        <Aviso tipo="error" className="mt-5">
          <ul>
            {errores.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Aviso>
      )}

      <div className="no-print mt-7 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        {paso > 0 && (
          <button type="button" onClick={() => { setPaso((p) => p - 1); setErrores([]); }} className={btn.neutro}>
            <ArrowLeft className="size-4" aria-hidden /> Anterior
          </button>
        )}
        {paso < 3 ? (
          <button type="button" onClick={siguiente} className={`${btn.primario} ml-auto`}>
            {paso === 2 ? "Ver mi documentación" : "Continuar"} <ArrowRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
          </button>
        ) : (
          <button type="button" onClick={reiniciar} className={`${btn.neutro} ml-auto`}>
            <RotateCcw className="size-4" aria-hidden /> Empezar de nuevo
          </button>
        )}
      </div>
    </div>
  );
}
