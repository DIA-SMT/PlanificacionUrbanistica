import { Container } from "@/components/ui/primitivas";

export default function Loading() {
  return (
    <Container className="py-10" >
      <div aria-busy="true" aria-live="polite" className="grid gap-4">
        <span className="sr-only">Cargando…</span>
        <div className="skeleton h-10 w-2/3 rounded-xl" />
        <div className="skeleton h-5 w-1/2 rounded-xl" />
        <div className="skeleton h-64 rounded-[1.6rem]" />
      </div>
    </Container>
  );
}
