import type { Metadata } from "next";
import { Download } from "lucide-react";
import { AsistenteFactibilidad } from "@/components/tramites/AsistenteFactibilidad";
import { Aviso, btn, Container, EstadoBadge, Fuente, PageHeader } from "@/components/ui/primitivas";
import { AVISO_ORIENTATIVO, getInfoInstitucional, INFO_POR_DEFECTO } from "@/lib/config/institucional";
import { circular } from "@/lib/data";

export const metadata: Metadata = {
  title: "Factibilidad de uso permitido — asistente",
  description: "Armá paso a paso el listado de documentación para solicitar la factibilidad de uso permitido para la habilitación de una actividad comercial (Circular N.º 01).",
};

export default async function FactibilidadPage() {
  const info = await getInfoInstitucional();
  return (
    <>
      <PageHeader eyebrow="Trámites · Circular N.º 01" title="Factibilidad de uso permitido para actividad comercial" description="Contanos tu caso y te decimos qué documentación tenés que llevar. No cargás ningún documento: todo queda en tu dispositivo." migas={[{ href: "/tramites", label: "Trámites" }]}>
        <div className="flex flex-wrap items-center gap-2">
          <EstadoBadge estado={circular.estado} />
          <a href="/api/documentos/circular-01" className={btn.suave}>
            <Download className="size-4" aria-hidden /> Descargar la circular
          </a>
        </div>
      </PageHeader>
      <Container className="pt-8">
        <AsistenteFactibilidad autoridad={info.autoridadNota.valor ?? INFO_POR_DEFECTO.autoridadNota.valor!} diasAtencion={info.diasAtencion} zona={info.zona} aviso={AVISO_ORIENTATIVO} />
        <div className="mt-8 grid gap-3">
          <Aviso tipo="advertencia">
            <strong>Este asistente no inicia el trámite.</strong> No genera expedientes, certificados ni confirma la factibilidad: sólo te ayuda a reunir la documentación que pide la circular. La solicitud se presenta en la Dirección, los días {info.diasAtencion}.
          </Aviso>
          <Aviso>
            El sellado se realiza en la {info.sellado.organismo}, {info.sellado.direccion}. Esa no es la sede de la Dirección de Planificación Urbanística.
          </Aviso>
          <Fuente>Circular N.º 01 de la Dirección de Planificación Urbanística (sin fecha en el documento)</Fuente>
        </div>
      </Container>
    </>
  );
}
