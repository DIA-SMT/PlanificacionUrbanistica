import Link from "next/link";
import { redirect } from "next/navigation";
import { ExternalLink, LogOut, UserRoundX } from "lucide-react";
import { NavLateral, type ItemNav } from "@/components/admin/NavLateral";
import { ConfiguracionPendiente } from "@/components/admin/ui";
import { btn, tarjeta } from "@/components/ui/primitivas";
import { cerrarSesion } from "@/lib/admin/acciones/sesion";
import { ROLES_INFO, puede, type Permiso } from "@/lib/auth/permisos";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSesion } from "@/lib/supabase/server";

// Cada sección aparece sólo si el rol tiene alguno de los permisos indicados.
// Ocultar el enlace es una comodidad: cada página y cada acción vuelve a verificar el permiso.
const SECCIONES: (ItemNav & { permisos: Permiso[] })[] = [
  { href: "/admin", etiqueta: "Inicio y métricas", icono: "inicio", grupo: "General", permisos: ["panel.ver"] },
  { href: "/admin/revision", etiqueta: "Revisión y publicación", icono: "revision", grupo: "Contenido normativo", permisos: ["contenido.ver_no_publicado"] },
  { href: "/admin/importacion", etiqueta: "Importación documental", icono: "importacion", grupo: "Contenido normativo", permisos: ["contenido.ver_no_publicado"] },
  { href: "/admin/institucional", etiqueta: "Datos institucionales", icono: "institucional", grupo: "Contenidos del portal", permisos: ["contenido.ver_no_publicado"] },
  { href: "/admin/novedades", etiqueta: "Novedades y avisos", icono: "novedades", grupo: "Contenidos del portal", permisos: ["contenido.ver_no_publicado"] },
  { href: "/admin/preguntas", etiqueta: "Preguntas frecuentes", icono: "preguntas", grupo: "Contenidos del portal", permisos: ["contenido.ver_no_publicado"] },
  { href: "/admin/tramites", etiqueta: "Trámites y requisitos", icono: "tramites", grupo: "Contenidos del portal", permisos: ["contenido.ver_no_publicado"] },
  { href: "/admin/migue", etiqueta: "Asistente Migue", icono: "migue", grupo: "Contenidos del portal", permisos: ["migue.configurar"] },
  { href: "/admin/usuarios", etiqueta: "Usuarios y permisos", icono: "usuarios", grupo: "Sistema", permisos: ["usuarios.gestionar"] },
  { href: "/admin/auditoria", etiqueta: "Auditoría", icono: "auditoria", grupo: "Sistema", permisos: ["auditoria.ver"] },
  { href: "/admin/cuenta", etiqueta: "Mi cuenta", icono: "cuenta", grupo: "Sistema", permisos: ["panel.ver"] },
];

function BotonSalir({ className = "" }: { className?: string }) {
  return (
    <form action={cerrarSesion} className={className}>
      <button type="submit" className={`${btn.neutro} w-full`}>
        <LogOut className="size-4" aria-hidden />
        Cerrar sesión
      </button>
    </form>
  );
}

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) return <ConfiguracionPendiente />;

  const sesion = await getSesion();
  if (!sesion) redirect("/admin/ingresar");

  // Cuenta válida pero sin rol (o desactivada): no ve nada del panel.
  if (!puede(sesion.rol, "panel.ver")) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 py-12 sm:px-6">
        <div className={tarjeta}>
          <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-tono-amarillo text-tono-amarillo-fg">
            <UserRoundX className="size-6" aria-hidden />
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.02em] text-ink">{sesion.activo ? "Tu cuenta todavía no tiene un rol" : "Tu cuenta está desactivada"}</h1>
          <p className="mt-3 leading-relaxed text-ink-soft">
            Ingresaste como <strong className="text-ink">{sesion.usuario.email}</strong>, pero {sesion.activo ? "nadie te asignó un rol en el panel todavía" : "la cuenta fue desactivada"}. Pedile a quien administra el portal en la Dirección que
            lo revise.
          </p>
          <BotonSalir className="mt-6 max-w-56" />
        </div>
      </main>
    );
  }

  const items: ItemNav[] = SECCIONES.filter((s) => s.permisos.some((p) => puede(sesion.rol, p))).map(({ href, etiqueta, icono, grupo }) => ({ href, etiqueta, icono, grupo }));

  const pie = (
    <div className="space-y-3">
      <div>
        <p className="truncate text-sm font-bold text-ink">{sesion.nombre ?? sesion.usuario.email}</p>
        {sesion.nombre && <p className="truncate text-xs text-ink-soft">{sesion.usuario.email}</p>}
        <p className="mt-1.5 inline-flex rounded-full bg-tono-azul px-2.5 py-1 text-xs font-bold text-tono-azul-fg">{sesion.rol ? ROLES_INFO[sesion.rol].nombre : "Sin rol"}</p>
      </div>
      <BotonSalir />
      <Link href="/" className="flex items-center justify-center gap-1.5 text-sm font-bold text-primary hover:underline">
        Ver el portal público
        <ExternalLink className="size-3.5" aria-hidden />
      </Link>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <a href="#contenido-panel" className="sr-only z-[60] rounded-full bg-amarillo px-5 py-2.5 font-bold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-3">
        Saltar al contenido
      </a>
      <NavLateral items={items} pie={pie} />
      <main id="contenido-panel" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
