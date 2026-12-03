// Fechas del panel: siempre en hora de Tucumán (UTC−03:00, sin horario de verano).
const ZONA = "America/Argentina/Tucuman";
const DESFASE = "-03:00";

const fmtFechaHora = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, dateStyle: "short", timeStyle: "short" });
const fmtFecha = new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, dateStyle: "medium" });

export function formatearFechaHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : fmtFechaHora.format(d);
}

export function formatearFecha(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : fmtFecha.format(d);
}

/** ISO → valor para <input type="datetime-local"> en hora de Tucumán. */
export function aCampoFechaHora(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 16);
}

/** Valor de <input type="datetime-local"> (hora de Tucumán) → ISO en UTC. null si está vacío o es inválido. */
export function deCampoFechaHora(valor: string | null | undefined): string | null {
  const v = (valor ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v)) return null;
  const d = new Date(`${v.length === 16 ? `${v}:00` : v}${DESFASE}`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
