// Proveedor de LLM y de embeddings, configurable por variables de entorno y llamado con `fetch` nativo.
// Sin credenciales (o con MIGUE_PROVIDER=ninguno) Migue funciona en modo extractivo.
import "server-only";

export type ProveedorLLM = "openai" | "openrouter" | "anthropic" | "ninguno";

export interface ConfigLLM {
  proveedor: ProveedorLLM;
  modelo: string;
}

export interface MensajeLLM {
  rol: "usuario" | "asistente";
  texto: string;
}

const MODELO_ANTHROPIC_POR_DEFECTO = "claude-opus-5-5";
const TIMEOUT_MS = 45_000;
export const DIMENSIONES_EMBEDDING = 1536;

const env = (k: string) => (process.env[k] ?? "").trim();

/** Configuración efectiva. Devuelve `ninguno` si falta la clave o (en OpenAI) el modelo. */
export function configLLM(): ConfigLLM {
  const p = env("MIGUE_PROVIDER").toLowerCase();
  if (p === "anthropic" && env("ANTHROPIC_API_KEY")) return { proveedor: "anthropic", modelo: env("MIGUE_MODEL") || MODELO_ANTHROPIC_POR_DEFECTO };
  // En la API compatible con OpenAI no se asume ningún nombre de modelo: MIGUE_MODEL es obligatorio.
  if (p === "openai" && env("OPENAI_API_KEY") && env("MIGUE_MODEL")) return { proveedor: "openai", modelo: env("MIGUE_MODEL") };
  // OpenRouter expone la misma API que OpenAI; el modelo va con prefijo de proveedor (p. ej. "openai/gpt-4o-mini").
  if (p === "openrouter" && env("OPENROUTER_API_KEY") && env("MIGUE_MODEL")) return { proveedor: "openrouter", modelo: env("MIGUE_MODEL") };
  return { proveedor: "ninguno", modelo: "" };
}

/** Por qué Migue no usa un modelo, para mostrarlo en el panel sin exponer valores. */
export function motivoSinLLM(): string | null {
  if (hayLLM()) return null;
  const p = env("MIGUE_PROVIDER").toLowerCase();
  if (!p) return env("OPENROUTER_API_KEY") || env("OPENAI_API_KEY") || env("ANTHROPIC_API_KEY") ? "Hay una clave cargada pero falta MIGUE_PROVIDER." : null;
  if (!["anthropic", "openai", "openrouter", "ninguno"].includes(p)) return `MIGUE_PROVIDER="${p}" no es un proveedor válido (anthropic, openai u openrouter).`;
  if (p === "ninguno") return null;
  const clave = { anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY", openrouter: "OPENROUTER_API_KEY" }[p as "anthropic" | "openai" | "openrouter"];
  if (!env(clave)) return `MIGUE_PROVIDER=${p} pero falta ${clave}.`;
  return "Falta MIGUE_MODEL.";
}

export const hayLLM = () => configLLM().proveedor !== "ninguno";
export const hayEmbeddings = () => Boolean(env("MIGUE_EMBEDDINGS_MODEL") && env("OPENAI_API_KEY"));

const baseOpenAI = () => (env("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/+$/, "");

/** Temperatura baja por defecto; MIGUE_TEMPERATURE=omitir la saca del pedido (hay modelos que no la aceptan). */
function temperatura(): number | undefined {
  const t = env("MIGUE_TEMPERATURE").toLowerCase();
  if (t === "omitir") return undefined;
  const n = Number(t);
  return t && Number.isFinite(n) ? Math.min(Math.max(n, 0), 1) : 0.1;
}

/** Destino de la API compatible con OpenAI según el proveedor. */
function destinoCompatible(proveedor: "openai" | "openrouter"): { base: string; headers: Record<string, string> } {
  if (proveedor === "openrouter")
    return {
      base: "https://openrouter.ai/api/v1",
      headers: {
        Authorization: `Bearer ${env("OPENROUTER_API_KEY")}`,
        // Encabezados opcionales de OpenRouter para identificar la app en su panel de consumo.
        "X-Title": "Portal de Planificación Urbanística",
        ...(env("NEXT_PUBLIC_SITE_URL") ? { "HTTP-Referer": env("NEXT_PUBLIC_SITE_URL") } : {}),
      },
    };
  return { base: baseOpenAI(), headers: { Authorization: `Bearer ${env("OPENAI_API_KEY")}` } };
}

async function generarOpenAI(proveedor: "openai" | "openrouter", modelo: string, sistema: string, mensajes: MensajeLLM[]): Promise<string | null> {
  const t = temperatura();
  const { base, headers } = destinoCompatible(proveedor);
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      model: modelo,
      ...(t === undefined ? {} : { temperature: t }),
      messages: [{ role: "system", content: sistema }, ...mensajes.map((m) => ({ role: m.rol === "usuario" ? "user" : "assistant", content: m.texto }))],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`LLM ${proveedor}: HTTP ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: unknown } }[] };
  const texto = data.choices?.[0]?.message?.content;
  return typeof texto === "string" && texto.trim() ? texto.trim() : null;
}

// Modelos que aceptan el parámetro `fallbacks` del lado del servidor (beta server-side-fallback-2026-07-01).
const CON_FALLBACK = /^claude-(opus-5(-5)?|sonnet-5-5|fable-5-[12])$/;

async function generarAnthropic(modelo: string, sistema: string, mensajes: MensajeLLM[]): Promise<string | null> {
  const base = (env("ANTHROPIC_BASE_URL") || "https://api.anthropic.com").replace(/\/+$/, "");
  const conFallback = CON_FALLBACK.test(modelo);
  const res = await fetch(`${base}/v1/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env("ANTHROPIC_API_KEY"),
      "anthropic-version": "2026-10-21",
      ...(conFallback ? { "anthropic-beta": "server-side-fallback-2026-07-01" } : {}),
    },
    body: JSON.stringify({
      model: modelo,
      // Incluye el razonamiento interno del modelo (siempre activo en los modelos actuales), no sólo la respuesta.
      max_tokens: 8000,
      // Los modelos Claude actuales no aceptan `temperature`: la sobriedad se controla con `effort` y el prompt.
      output_config: { effort: "low" },
      // Si un clasificador de seguridad rechaza el pedido, la API lo reintenta en el modelo de respaldo.
      ...(conFallback ? { fallbacks: "default" } : {}),
      system: sistema,
      messages: mensajes.map((m) => ({ role: m.rol === "usuario" ? "user" : "assistant", content: m.texto })),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`LLM anthropic: HTTP ${res.status}`);
  const data = (await res.json()) as { stop_reason?: string; content?: { type: string; text?: string }[] };
  // Rechazo o respuesta cortada: no se usa una respuesta parcial; el llamador cae al modo extractivo.
  if (data.stop_reason === "refusal" || data.stop_reason === "max_tokens") return null;
  const texto = (data.content ?? [])
    .filter((b) => b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("")
    .trim();
  return texto || null;
}

/** Genera texto con el proveedor configurado. Devuelve null si no hay proveedor o si la respuesta no sirve. */
export async function generar(sistema: string, mensajes: MensajeLLM[]): Promise<string | null> {
  const { proveedor, modelo } = configLLM();
  if (proveedor === "openai" || proveedor === "openrouter") return generarOpenAI(proveedor, modelo, sistema, mensajes);
  if (proveedor === "anthropic") return generarAnthropic(modelo, sistema, mensajes);
  return null;
}

/** Embeddings de 1536 dimensiones con la API de OpenAI (o compatible). Devuelve null si no están configurados. */
export async function embeber(textos: string[]): Promise<number[][] | null> {
  if (!hayEmbeddings() || !textos.length) return null;
  const pedir = (conDimensiones: boolean) =>
    fetch(`${baseOpenAI()}/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("OPENAI_API_KEY")}` },
      body: JSON.stringify({ model: env("MIGUE_EMBEDDINGS_MODEL"), input: textos, ...(conDimensiones ? { dimensions: DIMENSIONES_EMBEDDING } : {}) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  let res = await pedir(true);
  // Algunos modelos de 1536 dimensiones nativas no aceptan el parámetro `dimensions`.
  if (res.status === 400) res = await pedir(false);
  if (!res.ok) throw new Error(`Embeddings: HTTP ${res.status}`);
  const data = (await res.json()) as { data?: { index: number; embedding: number[] }[] };
  const vectores = (data.data ?? []).sort((a, b) => a.index - b.index).map((d) => d.embedding);
  if (vectores.length !== textos.length || vectores.some((v) => v.length !== DIMENSIONES_EMBEDDING)) throw new Error("Embeddings: dimensiones inesperadas (se esperan 1536)");
  return vectores;
}
