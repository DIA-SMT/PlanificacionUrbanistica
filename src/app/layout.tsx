import type { Metadata, Viewport } from "next";
// Poppins: sólo los pesos que usa el portal (400 normal, 600 semibold, 700 bold, 800 extrabold, 900 Migue).
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import "@fontsource/poppins/900.css";
import "@fontsource-variable/source-serif-4";
import "./globals.css";
import { SCRIPT_TEMA } from "@/lib/tema";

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
    // suppressHydrationWarning: el script del tema pone data-tema en <html> antes de que React hidrate.
    <html lang="es-AR" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
      </head>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
