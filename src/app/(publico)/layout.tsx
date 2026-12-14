import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { BarraAtencion } from "@/components/layout/BarraAtencion";
import { MigueWidget } from "@/components/migue/MigueWidget";

export default function PublicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#contenido" className="sr-only z-[60] rounded-full bg-amarillo px-5 py-2.5 font-bold text-tinta-fija focus:not-sr-only focus:fixed focus:left-4 focus:top-3">
        Saltar al contenido
      </a>
      {/* La "hoja" que da vuelta al cambiar de tema (BotonTema): toda la página menos lo que flota. */}
      <div data-hoja className="flex flex-1 flex-col bg-[var(--fondo-pagina)]">
        <BarraAtencion />
        <Header />
        <main id="contenido" className="eu flex-1 text-tinta">
          {children}
        </main>
        <Footer />
      </div>
      <MigueWidget />
    </>
  );
}
