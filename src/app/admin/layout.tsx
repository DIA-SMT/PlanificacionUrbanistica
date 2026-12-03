import type { Metadata } from "next";

// Todo /admin queda fuera de los buscadores.
export const metadata: Metadata = {
  title: { default: "Administración", template: "%s · Administración · Planificación Urbanística SMT" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

// El panel depende de la sesión: nunca se prerenderiza ni se cachea.
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh flex-1 flex-col bg-canvas">{children}</div>;
}
