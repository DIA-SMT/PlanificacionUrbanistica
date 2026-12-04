import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/source-serif-4";
import "./globals.css";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: {
    default: "Planificación Urbanística — Municipalidad de San Miguel de Tucumán",
    template: "%s · Planificación Urbanística SMT",
  },
  description: "Consultá la normativa urbanística, conocé los usos del suelo y accedé a la información necesaria para desarrollar tus proyectos en San Miguel de Tucumán.",
  applicationName: "Portal de Planificación Urbanística",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Planificación Urbanística — San Miguel de Tucumán",
  },
};

export const viewport: Viewport = { themeColor: "#0b377f", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className="h-full">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
