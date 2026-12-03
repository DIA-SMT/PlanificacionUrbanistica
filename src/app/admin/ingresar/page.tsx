import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Campo, Formulario } from "@/components/admin/Formulario";
import { ConfiguracionPendiente } from "@/components/admin/ui";
import { campo, tarjeta } from "@/components/ui/primitivas";
import { ingresar } from "@/lib/admin/acciones/sesion";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSesion } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Ingresar" };

export default async function IngresarPage({ searchParams }: { searchParams: Promise<{ [clave: string]: string | string[] | undefined }> }) {
  if (!isSupabaseConfigured()) return <ConfiguracionPendiente />;
  if (await getSesion()) redirect("/admin");

  const { siguiente } = await searchParams;
  const destino = typeof siguiente === "string" ? siguiente : "";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-12">
      <div className={tarjeta}>
        <p className="mb-2 flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em] text-primary">
          <span className="leaf h-3 w-5" aria-hidden />
          Administración
        </p>
        <h1 className="text-[1.7rem] font-extrabold leading-tight tracking-[-0.02em] text-ink">Ingresá al panel</h1>
        <p className="mt-2 leading-relaxed text-ink-soft">Portal de Planificación Urbanística. Acceso exclusivo para el personal autorizado de la Dirección.</p>

        <Formulario accion={ingresar} textoBoton="Ingresar" textoPendiente="Ingresando…" variante="primario" className="mt-6">
          <input type="hidden" name="siguiente" value={destino} />
          <Campo etiqueta="Email" nombre="email">
            <input className={campo} type="email" name="email" autoComplete="username" inputMode="email" required autoFocus />
          </Campo>
          <Campo etiqueta="Contraseña" nombre="clave">
            <input className={campo} type="password" name="clave" autoComplete="current-password" required />
          </Campo>
        </Formulario>

        <p className="mt-6 border-t border-line pt-4 text-sm leading-relaxed text-ink-soft">
          No hay registro público. Si necesitás una cuenta o no recordás tu contraseña, pedísela a quien administra el portal en la Dirección.
        </p>
      </div>
      <p className="mt-5 text-center">
        <Link href="/" className="text-sm font-bold text-primary hover:underline">
          Volver al portal público
        </Link>
      </p>
    </main>
  );
}
