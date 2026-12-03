"use client";

// Carga de un documento original en tres pasos (ver src/lib/admin/acciones/importacion.ts):
//   1. prepararCarga   → el servidor valida lo declarado y devuelve una URL firmada de un solo uso.
//   2. el navegador sube el archivo DIRECTO al bucket privado (no pasa por una Server Action).
//   3. confirmarCarga  → el servidor verifica el archivo real (tamaño, tipo y firma).
// La validación de acá es sólo una comodidad: la que vale es la del servidor y la del bucket.
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { LoaderCircle, RefreshCw, Upload } from "lucide-react";
import { MensajeAccion } from "@/components/admin/Formulario";
import { areaTexto } from "@/components/admin/ui";
import { btn, campo } from "@/components/ui/primitivas";
import { confirmarCarga, prepararCarga } from "@/lib/admin/acciones/importacion";
import { ACEPTA, BUCKET_ORIGINALES, EXTENSIONES_PERMITIDAS, TAMANO_MAXIMO_BYTES, formatearBytes, validarArchivoDeclarado } from "@/lib/admin/archivos";
import { ESTADO_INICIAL, type EstadoAccion } from "@/lib/admin/tipos";

type Paso = "reposo" | "preparando" | "subiendo" | "verificando";

const TEXTO_PASO: Record<Exclude<Paso, "reposo">, string> = {
  preparando: "Preparando la carga…",
  subiendo: "Subiendo el archivo… no cierres esta pestaña",
  verificando: "Verificando el archivo…",
};

/** Cliente del navegador sólo para Storage: usa la sesión de la persona (cookies) y la clave pública. */
function clienteNavegador() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && clave ? createBrowserClient(url, clave) : null;
}

export function CargaDocumento() {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [paso, setPaso] = useState<Paso>("reposo");
  const [estado, setEstado] = useState<EstadoAccion>(ESTADO_INICIAL);
  const [errores, setErrores] = useState<Record<string, string[]>>({});
  const [elegido, setElegido] = useState<{ nombre: string; bytes: number } | null>(null);

  async function alEnviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (paso !== "reposo") return;
    const datos = new FormData(e.currentTarget);
    const titulo = String(datos.get("titulo") ?? "").trim();
    const notas = String(datos.get("notas") ?? "").trim();
    const archivo = datos.get("archivo");
    setErrores({});

    if (!(archivo instanceof File) || archivo.size === 0) {
      setEstado({ ok: false, mensaje: "Elegí el archivo que querés cargar." });
      return;
    }
    const declarado = validarArchivoDeclarado({ nombre: archivo.name, tipo: archivo.type, bytes: archivo.size });
    if (!declarado.ok) {
      setEstado({ ok: false, mensaje: declarado.error });
      return;
    }
    const db = clienteNavegador();
    if (!db) {
      setEstado({ ok: false, mensaje: "La base de datos no está configurada." });
      return;
    }

    setEstado(ESTADO_INICIAL);
    try {
      setPaso("preparando");
      const preparada = await prepararCarga({ titulo, notas: notas || undefined, nombre: archivo.name, tipo: archivo.type, bytes: archivo.size });
      if (!preparada.ok) {
        setErrores(preparada.errores ?? {});
        setEstado({ ok: false, mensaje: preparada.mensaje });
        return;
      }

      setPaso("subiendo");
      const { error } = await db.storage.from(BUCKET_ORIGINALES).uploadToSignedUrl(preparada.ruta, preparada.token, archivo, { contentType: preparada.mime });
      if (error) {
        setEstado({ ok: false, mensaje: "No se pudo subir el archivo al almacenamiento. La importación quedó en borrador sin archivo: descartala desde el listado y probá de nuevo." });
        router.refresh();
        return;
      }

      setPaso("verificando");
      const confirmada = await confirmarCarga(preparada.importacionId);
      setEstado(confirmada);
      if (confirmada.ok) {
        ref.current?.reset();
        setElegido(null);
      }
      router.refresh();
    } catch {
      setEstado({ ok: false, mensaje: "Se cortó la conexión durante la carga. Revisá el listado: si la importación quedó sin archivo, descartala y probá de nuevo." });
      router.refresh();
    } finally {
      setPaso("reposo");
    }
  }

  const ocupado = paso !== "reposo";

  return (
    <form ref={ref} onSubmit={alEnviar} className="space-y-4">
      <div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-ink">Título del documento</span>
          <input className={campo} type="text" name="titulo" required minLength={3} maxLength={200} disabled={ocupado} />
        </label>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">Cómo lo va a reconocer el resto del equipo: tipo de documento, número y fecha si los tiene.</p>
        {errores.titulo?.map((m) => (
          <p key={m} role="alert" className="mt-1.5 text-sm font-semibold text-pendiente">
            {m}
          </p>
        ))}
      </div>

      <div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-ink">Archivo original</span>
          <input
            className="block w-full rounded-xl border border-line bg-white text-[0.95rem] text-ink file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-l-xl file:border-0 file:bg-tono-azul file:px-4 file:font-bold file:text-tono-azul-fg disabled:bg-canvas"
            type="file"
            name="archivo"
            accept={ACEPTA}
            required
            disabled={ocupado}
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              setElegido(f ? { nombre: f.name, bytes: f.size } : null);
            }}
          />
        </label>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
          Se aceptan {EXTENSIONES_PERMITIDAS.map((x) => x.toUpperCase()).join(", ")}, hasta {formatearBytes(TAMANO_MAXIMO_BYTES)}.{elegido ? ` Elegiste “${elegido.nombre}” (${formatearBytes(elegido.bytes)}).` : ""}
        </p>
      </div>

      <div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-ink">Notas (opcional)</span>
          <textarea className={areaTexto} name="notas" rows={3} maxLength={1000} disabled={ocupado} />
        </label>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">De dónde salió el archivo, quién lo entregó o qué reemplaza.</p>
        {errores.notas?.map((m) => (
          <p key={m} role="alert" className="mt-1.5 text-sm font-semibold text-pendiente">
            {m}
          </p>
        ))}
      </div>

      {ocupado ? (
        <p role="status" className="flex items-center gap-2 rounded-2xl bg-tono-azul px-4 py-3 text-sm font-semibold text-tono-azul-fg">
          <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden />
          {TEXTO_PASO[paso]}
        </p>
      ) : (
        <MensajeAccion estado={estado} />
      )}

      <button type="submit" disabled={ocupado} className={btn.primario}>
        <Upload className="size-4" aria-hidden />
        {ocupado ? "Cargando…" : "Cargar documento"}
      </button>
    </form>
  );
}

/** Vuelve a pedir la verificación de un archivo que ya se subió pero cuya carga no quedó confirmada. */
export function ReintentarVerificacion({ importacionId }: { importacionId: string }) {
  const router = useRouter();
  const [pendiente, setPendiente] = useState(false);
  const [estado, setEstado] = useState<EstadoAccion>(ESTADO_INICIAL);

  async function reintentar() {
    if (pendiente) return;
    setPendiente(true);
    try {
      setEstado(await confirmarCarga(importacionId));
      router.refresh();
    } catch {
      setEstado({ ok: false, mensaje: "No se pudo verificar el archivo. Probá de nuevo." });
    } finally {
      setPendiente(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={reintentar} disabled={pendiente} className={`${btn.neutro} disabled:cursor-not-allowed disabled:opacity-50`}>
        {pendiente ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <RefreshCw className="size-4" aria-hidden />}
        Verificar el archivo de nuevo
      </button>
      {estado.ok === false && (
        <span role="alert" className="max-w-xs text-xs font-semibold leading-snug text-pendiente">
          {estado.mensaje}
        </span>
      )}
    </div>
  );
}
