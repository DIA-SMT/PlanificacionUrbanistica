"use client";

// Formularios del panel conectados a Server Actions (useActionState).
// El envío se hace desde onSubmit dentro de una transición para que, si el servidor rechaza
// los datos, lo que la persona escribió no se pierda (con <form action> React reinicia el formulario).
import { createContext, useActionState, useContext, useEffect, useId, useRef, startTransition, type FormEvent, type ReactNode } from "react";
import { CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react";
import { btn } from "@/components/ui/primitivas";
import { ESTADO_INICIAL, type AccionFormulario, type EstadoAccion } from "@/lib/admin/tipos";

const ContextoFormulario = createContext<{ estado: EstadoAccion; pendiente: boolean }>({ estado: ESTADO_INICIAL, pendiente: false });

export function MensajeAccion({ estado, className = "" }: { estado: EstadoAccion; className?: string }) {
  if (estado.ok === null || !estado.mensaje) return null;
  const Icono = estado.ok ? CircleCheck : TriangleAlert;
  return (
    <p
      role={estado.ok ? "status" : "alert"}
      className={`flex items-start gap-2 rounded-2xl px-4 py-3 text-sm font-semibold leading-relaxed ${estado.ok ? "bg-finalizado-bg text-finalizado" : "bg-pendiente-bg text-pendiente"} ${className}`}
    >
      <Icono className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{estado.mensaje}</span>
    </p>
  );
}

interface FormularioProps {
  accion: AccionFormulario;
  children: ReactNode;
  textoBoton?: string;
  textoPendiente?: string;
  /** Estilo del botón de envío. El amarillo ("primario") se reserva para la acción principal de la pantalla. */
  variante?: "primario" | "azul" | "secundario" | "neutro";
  /** Vaciar el formulario cuando la acción termina bien (formularios de alta). */
  reiniciar?: boolean;
  className?: string;
  /** Contenido extra junto al botón (p. ej. un enlace "Cancelar"). */
  pie?: ReactNode;
}

export function Formulario({ accion, children, textoBoton = "Guardar", textoPendiente = "Guardando…", variante = "azul", reiniciar = false, className = "", pie }: FormularioProps) {
  const [estado, enviar, pendiente] = useActionState(accion, ESTADO_INICIAL);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.ok && reiniciar) ref.current?.reset();
  }, [estado, reiniciar]);

  function alEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pendiente) return;
    const datos = new FormData(e.currentTarget);
    startTransition(() => enviar(datos));
  }

  return (
    <ContextoFormulario.Provider value={{ estado, pendiente }}>
      <form ref={ref} onSubmit={alEnviar} className={`space-y-4 ${className}`}>
        {children}
        <MensajeAccion estado={estado} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pendiente} className={btn[variante]}>
            {pendiente && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {pendiente ? textoPendiente : textoBoton}
          </button>
          {pie}
        </div>
      </form>
    </ContextoFormulario.Provider>
  );
}

/** Etiqueta + control + ayuda + error de validación del campo. El control va como children y recibe el id por `htmlFor`. */
export function Campo({ etiqueta, nombre, ayuda, children, className = "" }: { etiqueta: string; nombre: string; ayuda?: ReactNode; children: ReactNode; className?: string }) {
  const { estado } = useContext(ContextoFormulario);
  const errores = estado.errores?.[nombre];
  return (
    <div className={className}>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-ink">{etiqueta}</span>
        {children}
      </label>
      {ayuda && <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{ayuda}</p>}
      {errores?.map((e) => (
        <p key={e} role="alert" className="mt-1.5 text-sm font-semibold text-pendiente">
          {e}
        </p>
      ))}
    </div>
  );
}

/** Casilla de verificación con el estilo del panel. */
export function Casilla({ nombre, etiqueta, ayuda, marcada = false, requerida = false }: { nombre: string; etiqueta: ReactNode; ayuda?: ReactNode; marcada?: boolean; requerida?: boolean }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input id={id} type="checkbox" name={nombre} defaultChecked={marcada} required={requerida} className="mt-1 size-5 shrink-0 rounded border-line accent-primary" />
      <label htmlFor={id} className="text-sm leading-relaxed text-ink">
        <span className="font-bold">{etiqueta}</span>
        {ayuda && <span className="block text-xs text-ink-soft">{ayuda}</span>}
      </label>
    </div>
  );
}

interface BotonAccionProps {
  accion: AccionFormulario;
  /** Datos ocultos que viajan con la acción (identificadores, estado de origen y destino). */
  campos: Record<string, string>;
  children: ReactNode;
  variante?: "azul" | "secundario" | "neutro" | "suave" | "peligro";
  /** Si se indica, pide confirmación antes de enviar. */
  confirmar?: string;
  className?: string;
}

const PELIGRO = "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-pendiente/30 bg-white px-4 text-sm font-bold text-pendiente transition hover:bg-pendiente-bg disabled:cursor-not-allowed disabled:opacity-50";
const COMPACTO: Record<Exclude<BotonAccionProps["variante"], undefined>, string> = {
  azul: "inline-flex min-h-10 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-white transition hover:bg-institucional disabled:cursor-not-allowed disabled:opacity-50",
  secundario: "inline-flex min-h-10 items-center justify-center gap-2 rounded-full border-2 border-primary px-4 text-sm font-bold text-primary transition hover:bg-primary hover:text-white disabled:cursor-not-allowed disabled:opacity-50",
  neutro: `${btn.neutro} disabled:cursor-not-allowed disabled:opacity-50`,
  suave: `${btn.suave} disabled:cursor-not-allowed disabled:opacity-50`,
  peligro: PELIGRO,
};

/** Botón que ejecuta una Server Action puntual (transición de estado, eliminación). Muestra el error si la acción falla. */
export function BotonAccion({ accion, campos, children, variante = "neutro", confirmar, className = "" }: BotonAccionProps) {
  const [estado, enviar, pendiente] = useActionState(accion, ESTADO_INICIAL);

  function alEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pendiente) return;
    if (confirmar && !window.confirm(confirmar)) return;
    const datos = new FormData(e.currentTarget);
    startTransition(() => enviar(datos));
  }

  return (
    <form onSubmit={alEnviar} className={`inline-flex flex-col items-start gap-1 ${className}`}>
      {Object.entries(campos).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button type="submit" disabled={pendiente} className={COMPACTO[variante]}>
        {pendiente && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
        {children}
      </button>
      {estado.ok === false && (
        <span role="alert" className="max-w-xs text-xs font-semibold leading-snug text-pendiente">
          {estado.mensaje}
        </span>
      )}
    </form>
  );
}
