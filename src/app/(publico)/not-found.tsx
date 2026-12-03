import Link from "next/link";
import { Buscador } from "@/components/busqueda/Buscador";
import { btn, Container } from "@/components/ui/primitivas";

export default function NotFound() {
  return (
    <Container className="py-16 sm:py-24">
      <p className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-[0.14em] text-primary">
        <span className="leaf h-3 w-5" aria-hidden /> Error 404
      </p>
      <h1 className="mt-2 text-[1.9rem] font-extrabold tracking-[-0.02em] text-ink sm:text-[2.4rem]">No encontramos esa página</h1>
      <p className="mt-3 max-w-xl text-[1.05rem] text-ink-soft">Puede que el enlace esté mal escrito o que el contenido haya cambiado de lugar. Probá buscarlo:</p>
      <div className="mt-6 max-w-3xl">
        <Buscador />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className={btn.azul}>
          Ir al inicio
        </Link>
        <Link href="/normativa" className={btn.secundario}>
          Biblioteca normativa
        </Link>
      </div>
    </Container>
  );
}
