import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { BarraAtencion } from "@/components/layout/BarraAtencion";
import { MigueWidget } from "@/components/migue/MigueWidget";

export default function PublicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#contenido" className="sr-only z-[60] rounded-full bg-amarillo px-5 py-2.5 font-bold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-3">
        Saltar al contenido
      </a>
      <BarraAtencion />
      <Header />
      <main id="contenido" className="eu flex-1 text-tinta">
        {children}
      </main>
      <Footer />
      <MigueWidget />
    </>
  );
}
