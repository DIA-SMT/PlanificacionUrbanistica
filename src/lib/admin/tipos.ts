// Tipos compartidos entre las Server Actions del panel y los formularios (cliente).

/** Resultado de una Server Action de formulario (se usa con useActionState). */
export interface EstadoAccion {
  /** null = todavía no se envió. */
  ok: boolean | null;
  mensaje: string;
  /** Errores de validación por campo. */
  errores?: Record<string, string[]>;
}

export const ESTADO_INICIAL: EstadoAccion = { ok: null, mensaje: "" };

export type AccionFormulario = (previo: EstadoAccion, datos: FormData) => Promise<EstadoAccion>;
