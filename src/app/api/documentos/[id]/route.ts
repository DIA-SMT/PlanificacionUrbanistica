import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getDocumento } from "@/lib/data/fuentes";
import { registrarEvento } from "@/lib/supabase/eventos";

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".ppsx": "application/vnd.openxmlformats-officedocument.presentationml.slideshow",
};

/** Descarga (o vista en línea con ?ver=1) de los documentos originales conservados en docs/originales. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = getDocumento(id);
  if (!doc) return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
  const file = path.join(process.cwd(), "docs", "originales", doc.archivo);
  if (!fs.existsSync(file)) return NextResponse.json({ error: "El archivo original no está disponible en este servidor" }, { status: 404 });
  const ext = path.extname(file).toLowerCase();
  const inline = new URL(req.url).searchParams.get("ver") === "1" && ext === ".pdf";
  if (!inline) void registrarEvento({ tipo: "descarga", referencia: doc.id });
  const stat = fs.statSync(file);
  const stream = fs.createReadStream(file);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on("data", (chunk) => controller.enqueue(new Uint8Array(chunk as Buffer)));
      stream.on("end", () => controller.close());
      stream.on("error", (e) => controller.error(e));
    },
    cancel() {
      stream.destroy();
    },
  });
  const disposicion = inline ? "inline" : "attachment";
  return new Response(body, {
    headers: {
      "Content-Type": MIME[ext] ?? "application/octet-stream",
      "Content-Length": String(stat.size),
      "Content-Disposition": `${disposicion}; filename*=UTF-8''${encodeURIComponent(doc.archivo)}`,
      "Cache-Control": "public, max-age=3600",
    },
  });
}
