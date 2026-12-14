"use client";

import { type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, FileText, Info, LoaderCircle, SendHorizontal, TriangleAlert, X } from "lucide-react";
import { type DetalleAbrirMigue, EVENTO_ABRIR_MIGUE } from "./AbrirMigue";
import { MigueAvatar } from "./MigueAvatar";

// Texto legal obligatorio (mismo que AVISO_ORIENTATIVO en src/lib/config/institucional.ts; ese módulo
// arrastra dependencias de servidor, por eso acá va el respaldo y se actualiza con cada respuesta de la API).
const AVISO_POR_DEFECTO = "La información brindada es orientativa y no sustituye la evaluación técnica ni los procedimientos administrativos correspondientes.";
const MAX_PREGUNTA = 500;

const SUGERENCIAS = [
  "¿Qué documentación necesito para abrir un comercio?",
  "¿Qué significa FOS?",
  "¿Qué significa FOT?",
  "¿Cuáles son los días de atención presencial?",
  "¿Dónde consulto las planillas de edificación?",
];

interface Fuente {
  n: number;
  titulo: string;
  documento: string;
  ubicacion: string;
  version: string;
  url: string;
}

interface Mensaje {
  id: number;
  rol: "usuario" | "migue";
  texto: string;
  fuentes?: Fuente[];
  derivar?: boolean;
  error?: boolean;
}

const esInterno = (url: string) => url.startsWith("/") && !url.startsWith("//");

function Enlace({ href, className, children, ...resto }: { href: string; className?: string; children: ReactNode; "aria-label"?: string; title?: string }) {
  if (esInterno(href)) {
    return (
      <Link href={href} className={className} {...resto}>
        {children}
      </Link>
    );
  }
  // Sólo se enlazan URLs http(s); cualquier otra cosa se muestra como texto.
  if (!/^https?:\/\//i.test(href)) return <span className={className}>{children}</span>;
  return (
    <a href={href} className={className} target="_blank" rel="noopener noreferrer" {...resto}>
      {children}
    </a>
  );
}

/** Texto de la respuesta: respeta los saltos de línea y convierte las citas [n] en enlaces a la fuente. */
function TextoConCitas({ texto, fuentes }: { texto: string; fuentes: Fuente[] }) {
  const partes = texto.split(/(\[\d+\])/g);
  return (
    <p className="whitespace-pre-wrap break-words">
      {partes.map((parte, i) => {
        const m = parte.match(/^\[(\d+)\]$/);
        const fuente = m ? fuentes.find((f) => f.n === Number(m[1])) : undefined;
        if (!fuente) return <span key={i}>{parte}</span>;
        return (
          <Enlace
            key={i}
            href={fuente.url}
            aria-label={`Fuente ${fuente.n}: ${fuente.titulo}`}
            title={fuente.titulo}
            className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-tono-azul px-1.5 align-[0.1em] text-[0.72rem] font-bold text-tono-azul-fg no-underline hover:bg-primary hover:text-sobre-solido focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {fuente.n}
          </Enlace>
        );
      })}
    </p>
  );
}

function ListaFuentes({ fuentes }: { fuentes: Fuente[] }) {
  if (!fuentes.length) return null;
  return (
    <div className="mt-3 border-t border-line pt-2.5">
      <p className="mb-1.5 flex items-center gap-1.5 text-[0.72rem] font-bold uppercase tracking-[0.08em] text-ink-soft">
        <FileText className="size-3.5" aria-hidden />
        Fuentes
      </p>
      <ol className="space-y-1.5">
        {fuentes.map((f) => (
          <li key={f.n} className="flex gap-2 text-[0.82rem] leading-snug">
            <span className="mt-px inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-tono-azul px-1 text-[0.7rem] font-bold text-tono-azul-fg" aria-hidden>
              {f.n}
            </span>
            <Enlace href={f.url} className="rounded text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              <span className="sr-only">Fuente {f.n}: </span>
              {[f.documento, f.ubicacion, f.version].filter(Boolean).join(" · ")}
              {!esInterno(f.url) && <ExternalLink className="ml-1 inline size-3" aria-hidden />}
            </Enlace>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function MigueWidget() {
  const [abierto, setAbierto] = useState(false);
  // En la portada, mientras el hero está a la vista, el botón flotante se oculta: el encabezado ya tiene
  // el acceso a Migue y el flotante taparía el buscador en el celular.
  const pathname = usePathname();
  // Se guarda junto con la ruta: al pasar a otra página, el valor viejo deja de aplicar solo.
  const [hero, setHero] = useState<{ ruta: string; visible: boolean } | null>(null);
  const heroVisible = hero?.ruta === pathname && hero.visible;
  useEffect(() => {
    const el = document.querySelector("[data-hero]");
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setHero({ ruta: pathname, visible: e.isIntersecting }), { rootMargin: "0px 0px -35% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [pathname]);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [entrada, setEntrada] = useState("");
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState(AVISO_POR_DEFECTO);
  const [avatar, setAvatar] = useState<string | null>(process.env.NEXT_PUBLIC_MIGUE_AVATAR || null);
  const [disponible, setDisponible] = useState(true);

  const tituloId = useId();
  const descripcionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const campoRef = useRef<HTMLTextAreaElement>(null);
  const listaRef = useRef<HTMLDivElement>(null);
  const ultimaPreguntaRef = useRef<HTMLDivElement>(null);
  const lanzadorRef = useRef<HTMLButtonElement>(null);
  const volverA = useRef<HTMLElement | null>(null);
  const contador = useRef(0);
  const consultado = useRef(false);
  // Copias vivas del estado para usarlas desde los manejadores de eventos globales.
  const mensajesRef = useRef<Mensaje[]>([]);
  const cargandoRef = useRef(false);

  useEffect(() => {
    mensajesRef.current = mensajes;
  }, [mensajes]);

  const abrir = useCallback(() => {
    if (document.activeElement instanceof HTMLElement && !panelRef.current?.contains(document.activeElement)) volverA.current = document.activeElement;
    setAbierto(true);
  }, []);

  const cerrar = useCallback(() => {
    setAbierto(false);
    // El foco vuelve a donde estaba (o al botón flotante).
    const destino = volverA.current && document.contains(volverA.current) ? volverA.current : lanzadorRef.current;
    requestAnimationFrame(() => (destino ?? lanzadorRef.current)?.focus());
  }, []);

  const enviar = useCallback(async (textoCrudo: string) => {
    const pregunta = textoCrudo.trim().slice(0, MAX_PREGUNTA);
    if (pregunta.length < 2 || cargandoRef.current) return;
    const historial = mensajesRef.current
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ rol: m.rol, texto: m.texto.slice(0, 1500) }));
    const nuevo: Mensaje = { id: ++contador.current, rol: "usuario", texto: pregunta };
    setMensajes((prev) => [...prev, nuevo]);
    setEntrada("");
    setCargando(true);
    cargandoRef.current = true;
    try {
      const res = await fetch("/api/migue", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pregunta, historial, pagina: pathname }) });
      const data: unknown = await res.json().catch(() => null);
      const d = (data ?? {}) as { respuesta?: string; fuentes?: Fuente[]; derivar?: boolean; aviso?: string; error?: string };
      if (typeof d.aviso === "string" && d.aviso) setAviso(d.aviso);
      if (!res.ok || typeof d.respuesta !== "string") {
        const texto = typeof d.error === "string" && d.error ? d.error : "No pude procesar la consulta en este momento. Probá de nuevo en un rato.";
        setMensajes((prev) => [...prev, { id: ++contador.current, rol: "migue", texto, error: true }]);
        return;
      }
      setMensajes((prev) => [...prev, { id: ++contador.current, rol: "migue", texto: d.respuesta as string, fuentes: Array.isArray(d.fuentes) ? d.fuentes : [], derivar: Boolean(d.derivar) }]);
    } catch {
      setMensajes((prev) => [...prev, { id: ++contador.current, rol: "migue", texto: "No me pude conectar. Revisá tu conexión y volvé a intentar.", error: true }]);
    } finally {
      setCargando(false);
      cargandoRef.current = false;
      campoRef.current?.focus();
    }
  }, [pathname]);

  // Apertura desde el header, la home o cualquier <AbrirMigue />.
  useEffect(() => {
    const alAbrir = (e: Event) => {
      const pregunta = (e as CustomEvent<DetalleAbrirMigue>).detail?.pregunta;
      abrir();
      if (typeof pregunta === "string" && pregunta.trim()) void enviar(pregunta);
    };
    window.addEventListener(EVENTO_ABRIR_MIGUE, alAbrir);
    return () => window.removeEventListener(EVENTO_ABRIR_MIGUE, alAbrir);
  }, [abrir, enviar]);

  // Al abrir: foco en el campo, cierre con Escape y consulta (una sola vez) de disponibilidad y avatar.
  useEffect(() => {
    if (!abierto) return;
    campoRef.current?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        cerrar();
      }
    };
    document.addEventListener("keydown", alTeclear);
    if (!consultado.current) {
      consultado.current = true;
      fetch("/api/migue")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { habilitado?: boolean; avatar?: string | null } | null) => {
          if (!d) return;
          if (d.habilitado === false) setDisponible(false);
          if (typeof d.avatar === "string" && d.avatar) setAvatar(d.avatar);
        })
        .catch(() => {});
    }
    return () => document.removeEventListener("keydown", alTeclear);
  }, [abierto, cerrar]);

  // Mientras Migue busca, se baja hasta el final. Cuando responde, queda arriba la última pregunta y debajo el
  // comienzo de la respuesta (en una guía larga, bajar hasta el final mostraba sólo la lista de fuentes).
  // Sin conversación no se baja: así se lee el saludo completo.
  // Se mueve sólo la lista (no scrollIntoView, que también desplazaba el panel y escondía el encabezado).
  useEffect(() => {
    const lista = listaRef.current;
    if (!abierto || !lista || (!mensajes.length && !cargando)) return;
    const pregunta = ultimaPreguntaRef.current;
    if (!cargando && mensajes.at(-1)?.rol !== "usuario" && pregunta) {
      lista.scrollTop += pregunta.getBoundingClientRect().top - lista.getBoundingClientRect().top - 8;
    } else {
      lista.scrollTop = lista.scrollHeight;
    }
  }, [mensajes, cargando, abierto]);

  const alEnviar = (e: FormEvent) => {
    e.preventDefault();
    void enviar(entrada);
  };

  const alTeclearCampo = (e: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void enviar(entrada);
    }
  };

  return (
    <>
      {!abierto && !heroVisible && (
        <button
          ref={lanzadorRef}
          type="button"
          onClick={abrir}
          aria-haspopup="dialog"
          aria-expanded={false}
          aria-label="Preguntale a Migue, el asistente de Planificación Urbanística"
          title="Preguntale a Migue"
          className="migue-launcher migue-degrade fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[56] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-amarillo sm:bottom-6 sm:right-6 print:hidden"
        >
          <MigueAvatar src={avatar} />
          <span className="migue-launcher-label">Migue</span>
        </button>
      )}

      {abierto && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-labelledby={tituloId}
          aria-describedby={descripcionId}
          className="fixed inset-x-0 bottom-0 z-[57] flex h-[92dvh] flex-col overflow-hidden rounded-t-[1.75rem] bg-surface shadow-[var(--shadow-sheet)] ring-1 ring-line sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[min(42rem,calc(100dvh-3rem))] sm:w-[27rem] sm:rounded-[1.75rem] sm:shadow-[var(--shadow-lift)] print:hidden"
        >
          <header className="migue-degrade flex shrink-0 items-center gap-3 px-4 py-3.5 text-white">
            <MigueAvatar src={avatar} tamano={44} />
            <div className="min-w-0 flex-1">
              <h2 id={tituloId} className="text-[1.05rem] font-extrabold leading-tight">
                Migue
              </h2>
              <p id={descripcionId} className="truncate text-[0.82rem] text-white/85">
                Asistente de Planificación Urbanística
              </p>
            </div>
            <button
              type="button"
              onClick={cerrar}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/15 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amarillo"
            >
              <X className="size-5" aria-hidden />
              <span className="sr-only">Cerrar el asistente Migue</span>
            </button>
          </header>

          <div ref={listaRef} className="flex-1 overflow-y-auto overscroll-contain bg-canvas px-3.5 py-4" tabIndex={-1}>
            <div className="mb-3 max-w-[92%] rounded-2xl rounded-tl-md bg-surface px-4 py-3 text-[0.94rem] leading-relaxed text-ink shadow-[var(--shadow-soft)] ring-1 ring-line/70">
              <p>
                Hola, soy Migue. Te oriento con la normativa urbanística de San Miguel de Tucumán: respondo sólo con lo que figura en la documentación de la Dirección y te muestro siempre la fuente.
              </p>
            </div>

            {mensajes.length === 0 && disponible && (
              <div className="mb-2">
                <p className="mb-2 px-1 text-[0.78rem] font-bold uppercase tracking-[0.08em] text-ink-soft">Podés preguntarme</p>
                <ul className="flex flex-col items-start gap-2">
                  {SUGERENCIAS.map((s) => (
                    <li key={s}>
                      <button
                        type="button"
                        onClick={() => void enviar(s)}
                        disabled={cargando}
                        className="min-h-10 rounded-full border border-line bg-surface px-4 py-2 text-left text-[0.9rem] font-semibold text-ink transition hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                      >
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {!disponible && (
              <p className="mb-3 flex gap-2 rounded-2xl bg-tono-amarillo px-4 py-3 text-[0.9rem] text-tono-amarillo-fg">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                El asistente no está disponible en este momento. Podés consultar la normativa en el portal o comunicarte con la Dirección.
              </p>
            )}

            {/* Región viva: los lectores de pantalla anuncian cada respuesta nueva. */}
            <div role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversación con Migue" className="flex flex-col gap-3">
              {mensajes.map((m, i) =>
                m.rol === "usuario" ? (
                  <div
                    key={m.id}
                    ref={mensajes.slice(i + 1).some((x) => x.rol === "usuario") ? undefined : ultimaPreguntaRef}
                    className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-institucional px-4 py-2.5 text-[0.94rem] leading-relaxed text-white"
                  >
                    <span className="sr-only">Vos: </span>
                    <p className="whitespace-pre-wrap break-words">{m.texto}</p>
                  </div>
                ) : (
                  <div
                    key={m.id}
                    className={`max-w-[94%] rounded-2xl rounded-tl-md px-4 py-3 text-[0.94rem] leading-relaxed shadow-[var(--shadow-soft)] ring-1 ${m.error ? "bg-pendiente-bg text-pendiente ring-pendiente/20" : "bg-surface text-ink ring-line/70"}`}
                  >
                    <span className="sr-only">{m.error ? "Error: " : "Migue: "}</span>
                    {m.error ? (
                      <p className="flex gap-2">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                        {m.texto}
                      </p>
                    ) : (
                      <>
                        <TextoConCitas texto={m.texto} fuentes={m.fuentes ?? []} />
                        {m.derivar && (
                          <p className="mt-3">
                            <Link href="/contacto" className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-tono-azul px-3.5 text-[0.85rem] font-bold text-tono-azul-fg transition hover:bg-primary hover:text-sobre-solido focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
                              Ver cómo contactar a la Dirección
                            </Link>
                          </p>
                        )}
                        <ListaFuentes fuentes={m.fuentes ?? []} />
                      </>
                    )}
                  </div>
                ),
              )}
            </div>

            <div role="status" aria-live="polite" className="mt-3 min-h-6">
              {cargando && (
                <p className="inline-flex items-center gap-2 rounded-2xl bg-surface px-4 py-2.5 text-[0.9rem] text-ink-soft ring-1 ring-line/70">
                  <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
                  Migue está buscando en la documentación…
                </p>
              )}
            </div>
          </div>

          <form onSubmit={alEnviar} className="shrink-0 border-t border-line bg-surface px-3.5 pb-2 pt-3">
            <label htmlFor={`${tituloId}-campo`} className="sr-only">
              Escribí tu consulta para Migue
            </label>
            <div className="flex items-end gap-2">
              <textarea
                id={`${tituloId}-campo`}
                ref={campoRef}
                value={entrada}
                onChange={(e) => setEntrada(e.target.value.slice(0, MAX_PREGUNTA))}
                onKeyDown={alTeclearCampo}
                rows={2}
                maxLength={MAX_PREGUNTA}
                disabled={!disponible}
                placeholder="Escribí tu consulta…"
                aria-describedby={`${tituloId}-ayuda`}
                className="max-h-32 min-h-12 w-full resize-none rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-[0.95rem] text-ink placeholder:text-ink-soft/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:bg-canvas"
              />
              <button
                type="submit"
                disabled={cargando || !disponible || entrada.trim().length < 2}
                className="flex size-12 shrink-0 items-center justify-center rounded-full bg-amarillo text-tinta-fija transition hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <SendHorizontal className="size-5" aria-hidden />
                <span className="sr-only">Enviar consulta</span>
              </button>
            </div>
            <p id={`${tituloId}-ayuda`} className="mt-1 px-1 text-[0.72rem] text-ink-soft">
              Enter para enviar · Mayús + Enter para una línea nueva · {entrada.length}/{MAX_PREGUNTA}. No ingreses datos personales.
            </p>
          </form>

          {/* Aviso orientativo: fijo al pie del panel. */}
          <p className="flex shrink-0 gap-2 border-t border-line bg-tono-azul px-4 py-2.5 text-[0.76rem] leading-snug text-ink">
            <Info className="mt-px size-3.5 shrink-0 text-primary" aria-hidden />
            {aviso}
          </p>
        </div>
      )}
    </>
  );
}
