// API de Migue Urbanístico.
//   POST /api/migue  { pregunta, historial?, pagina? }  →  { respuesta, fuentes, modo, derivar, aviso }
//   GET  /api/migue                            →  { habilitado, avatar }
// No se guarda la IP ni datos personales: la IP sólo se usa en memoria para limitar el abuso.
import { existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { AVISO_ORIENTATIVO } from "@/lib/config/institucional";
import { crearLimitador } from "@/lib/migue/limite";
import { responder } from "@/lib/migue/responder";
import { clientePublico } from "@/lib/supabase/contenidos";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Cuerpo = z.object({
  pregunta: z.string().trim().min(2, "La pregunta es demasiado corta.").max(500, "La pregunta no puede superar los 500 caracteres."),
  historial: z
    .array(z.object({ rol: z.enum(["usuario", "migue"]), texto: z.string().trim().min(1).max(1500) }))
    .max(8)
    .optional(),
  // Ruta pública en la que está la persona (para "¿cómo uso esta sección?"). Sólo se usa para elegir la guía
  // de esa página; una ruta que no está en la guía se ignora.
  pagina: z
    .string()
    .max(200)
    .regex(/^\/[\w\-/]*$/)
    .optional()
    .catch(undefined),
});

// 12 consultas cada 5 minutos por IP (ver la advertencia sobre multi-instancia en src/lib/migue/limite.ts).
const consumir = crearLimitador(12, 5 * 60_000);

const json = (cuerpo: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(cuerpo, { status, headers: { "Cache-Control": "no-store", ...headers } });
const error = (mensaje: string, status: number, headers?: Record<string, string>) => json({ error: mensaje, aviso: AVISO_ORIENTATIVO }, status, headers);

function ipDe(request: Request): string {
  const reenviada = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return reenviada || request.headers.get("x-real-ip")?.trim() || "desconocida";
}

// El interruptor de administración se consulta como mucho una vez por minuto.
let habilitadoCache: { valor: boolean; hasta: number } | null = null;

async function migueHabilitado(): Promise<boolean> {
  if (!isSupabaseConfigured()) return true;
  if (habilitadoCache && habilitadoCache.hasta > Date.now()) return habilitadoCache.valor;
  let valor = true;
  try {
    const db = clientePublico();
    if (db) {
      const { data } = await db.from("office_information").select("valor").eq("clave", "migue.habilitado").maybeSingle();
      const v: unknown = data?.valor;
      if (v === false || v === "false" || v === 0 || v === "0") valor = false;
    }
  } catch {
    // Si la base no responde, Migue sigue disponible con la documentación local.
  }
  habilitadoCache = { valor, hasta: Date.now() + 60_000 };
  return valor;
}

/** Avatar institucional: sólo si la Dirección lo proveyó. No se genera ninguno. */
function avatarInstitucional(): string | null {
  const porEntorno = process.env.NEXT_PUBLIC_MIGUE_AVATAR?.trim();
  if (porEntorno) return porEntorno;
  return existsSync(path.join(process.cwd(), "public", "brand", "migue.png")) ? "/brand/migue.png" : null;
}

export async function GET() {
  return json({ habilitado: await migueHabilitado(), avatar: avatarInstitucional() });
}

export async function POST(request: Request) {
  try {
    const limite = consumir(ipDe(request));
    if (!limite.permitido) {
      return error("Hiciste varias consultas seguidas. Esperá unos minutos y volvé a intentar.", 429, { "Retry-After": String(limite.reintentarEn) });
    }

    let crudo: unknown;
    try {
      crudo = await request.json();
    } catch {
      return error("El pedido no tiene un formato válido.", 400);
    }
    const datos = Cuerpo.safeParse(crudo);
    if (!datos.success) return error(datos.error.issues[0]?.message ?? "La consulta no es válida.", 400);

    if (!(await migueHabilitado())) {
      return error("El asistente Migue no está disponible en este momento. Podés consultar la normativa en el portal o comunicarte con la Dirección.", 503);
    }

    return json(await responder(datos.data.pregunta, { historial: datos.data.historial, pagina: datos.data.pagina }));
  } catch (e) {
    // El detalle queda en el log del servidor; al público sólo le llega un mensaje genérico.
    console.error("[migue] error al responder:", e instanceof Error ? e.message : e);
    return error("No pude procesar la consulta en este momento. Probá de nuevo en un rato.", 500);
  }
}
