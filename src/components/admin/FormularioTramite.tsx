// Formulario de alta y edición de un trámite (Server Component: compone los formularios cliente del panel).
import { Campo, Formulario } from "@/components/admin/Formulario";
import { areaTexto } from "@/components/admin/ui";
import { campo } from "@/components/ui/primitivas";
import { guardarTramite } from "@/lib/admin/acciones/contenidos";

export interface TramiteEditable {
  id: string;
  clave: string;
  titulo: string;
  descripcion: string | null;
  autoridad_destinataria: string | null;
  orden: number;
}

export function FormularioTramite({ tramite }: { tramite?: TramiteEditable }) {
  return (
    <Formulario accion={guardarTramite} textoBoton={tramite ? "Guardar cambios" : "Crear trámite"} reiniciar={!tramite} variante={tramite ? "azul" : "primario"}>
      {tramite && <input type="hidden" name="id" value={tramite.id} />}
      <div className="grid gap-4 sm:grid-cols-[1fr_18rem]">
        <Campo etiqueta="Título" nombre="titulo">
          <input className={campo} type="text" name="titulo" required minLength={3} maxLength={200} defaultValue={tramite?.titulo ?? ""} />
        </Campo>
        <Campo etiqueta="Identificador" nombre="clave" ayuda="Minúsculas, números y guiones. Por ejemplo: factibilidad-comercial.">
          <input className={campo} type="text" name="clave" required minLength={3} maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" autoCapitalize="none" spellCheck={false} defaultValue={tramite?.clave ?? ""} />
        </Campo>
      </div>
      <Campo etiqueta="Descripción (opcional)" nombre="descripcion" ayuda="Para qué sirve el trámite y quién lo inicia. El portal sólo informa requisitos: no recibe documentación ni otorga turnos.">
        <textarea className={areaTexto} name="descripcion" rows={4} maxLength={3000} defaultValue={tramite?.descripcion ?? ""} />
      </Campo>
      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <Campo etiqueta="Autoridad destinataria (opcional)" nombre="autoridad_destinataria" ayuda="A quién se dirige la presentación. Cambia con cada gestión: confirmalo antes de publicar.">
          <input className={campo} type="text" name="autoridad_destinataria" maxLength={300} defaultValue={tramite?.autoridad_destinataria ?? ""} />
        </Campo>
        <Campo etiqueta="Orden" nombre="orden" ayuda="Los de número más bajo van primero.">
          <input className={campo} type="number" name="orden" min={0} max={9999} step={1} defaultValue={tramite?.orden ?? 0} />
        </Campo>
      </div>
    </Formulario>
  );
}
