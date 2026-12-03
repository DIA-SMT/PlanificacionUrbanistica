import { NextResponse, type NextRequest } from "next/server";
import { buscar } from "@/lib/search/indice";
import { registrarEvento } from "@/lib/supabase/eventos";

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 80).trim();
  if (q.length < 2) return NextResponse.json({ q, grupos: [] });
  const grupos = buscar(q);
  // Sólo se registra la búsqueda "final" (el cliente la marca), no cada tecla.
  if (req.nextUrl.searchParams.get("registrar") === "1") void registrarEvento({ tipo: "busqueda", consulta: q, sinRespuesta: grupos.length === 0 });
  return NextResponse.json({ q, grupos }, { headers: { "Cache-Control": "public, max-age=60" } });
}
