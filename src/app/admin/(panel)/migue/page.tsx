import type { Metadata } from "next";
import { Campo, Casilla, Formulario } from "@/components/admin/Formulario";
import { Encabezado, ErrorDeLectura, Etiqueta, Tarjeta, areaTexto } from "@/components/admin/ui";
import { Aviso } from "@/components/ui/primitivas";
import { guardarConfiguracionMigue } from "@/lib/admin/acciones/institucional";
import { formatearFechaHora } from "@/lib/admin/fechas";
import { CLAVES_MIGUE } from "@/lib/admin/institucional";
import { requerirPermisoPagina } from "@/lib/auth/servidor";
import { hayEmbeddings, hayLLM, motivoSinLLM } from "@/lib/migue/proveedor";
import { crearClienteServidor } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Asistente Migue" };

export default async function MiguePage() {
  await requerirPermisoPagina("migue.configurar");

  const db = await crearClienteServidor();
  const { data, error } = await db.from("office_information").select("clave, valor, actualizado_el").in("clave", Object.values(CLAVES_MIGUE));
  const porClave = new Map((data ?? []).map((f) => [f.clave as string, f]));

  // Igual que el asistente: si nunca se configuró, Migue está habilitado.
  const crudo: unknown = porClave.get(CLAVES_MIGUE.habilitado)?.valor;
  const habilitado = !(crudo === false || crudo === "false" || crudo === 0 || crudo === "0");
  const texto = (clave: string) => {
    const v: unknown = porClave.get(clave)?.valor;
    return typeof v === "string" ? v : "";
  };
  const ultima = [...porClave.values()].map((f) => f.actualizado_el as string | null).filter(Boolean).sort().at(-1) ?? null;

  // Estado real del servidor: sólo se informa si la variable está definida, nunca su valor.
  const redacta = hayLLM();
  const semantica = hayEmbeddings();
  const motivo = motivoSinLLM();

  return (
    <>
      <Encabezado
        titulo="Asistente Migue"
        descripcion="Migue responde consultas citando la normativa digitalizada. Su respuesta es orientativa: no reemplaza la evaluación técnica de la Dirección ni resuelve trámites."
      />

      <div className="space-y-6">
        {error ? (
          <ErrorDeLectura />
        ) : (
          <Tarjeta
            titulo="Configuración"
            descripcion={porClave.size === 0 ? "Todavía no se guardó ninguna configuración: Migue funciona con los valores de fábrica." : `Última modificación: ${formatearFechaHora(ultima)}.`}
          >
            <Formulario accion={guardarConfiguracionMigue} textoBoton="Guardar configuración" variante="primario">
              <Casilla nombre="habilitado" marcada={habilitado} etiqueta="Migue habilitado en el portal" ayuda="Si lo desmarcás, el asistente deja de responder consultas. El cambio puede tardar hasta un minuto en verse." />
              <Campo etiqueta="Mensaje de bienvenida (opcional)" nombre="bienvenida" ayuda="Texto con el que Migue se presenta. Es público. Máximo 600 caracteres.">
                <textarea className={areaTexto} name="bienvenida" rows={3} maxLength={600} defaultValue={texto(CLAVES_MIGUE.bienvenida)} />
              </Campo>
              <Campo
                etiqueta="Instrucciones adicionales (opcional)"
                nombre="instrucciones"
                ayuda="Indicaciones internas de tono o de alcance. No se publican. No sirven para cargar normativa: Migue sólo cita lo que está en los documentos digitalizados."
              >
                <textarea className={areaTexto} name="instrucciones" rows={6} maxLength={4000} defaultValue={texto(CLAVES_MIGUE.instrucciones)} />
              </Campo>
            </Formulario>
            <Aviso className="mt-4">
              Hoy el asistente lee de esta configuración el interruptor de habilitado. El mensaje de bienvenida y las instrucciones adicionales quedan guardados, pero el asistente todavía no los usa.
            </Aviso>
          </Tarjeta>
        )}

        <Tarjeta titulo="Estado del servidor" descripcion="Se define con variables de entorno, no desde el panel. Acá sólo se indica si cada pieza está configurada.">
          <ul className="space-y-2">
            <li className="flex flex-col gap-1 rounded-2xl bg-canvas px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div>
                <p className="text-sm font-bold text-ink">Redacción de respuestas</p>
                <p className="text-sm leading-relaxed text-ink-soft">
                  {redacta
                    ? "Hay un proveedor de lenguaje configurado: Migue redacta la respuesta a partir de los fragmentos encontrados."
                    : "Sin proveedor de lenguaje configurado, Migue responde en modo extractivo: cita los fragmentos encontrados, sin redactar."}
                </p>
                {motivo && <p className="text-sm font-semibold text-tono-amarillo-fg">Configuración incompleta: {motivo}</p>}
              </div>
              <Etiqueta tono={redacta ? "ok" : "neutro"}>{redacta ? "Configurada" : "Modo extractivo"}</Etiqueta>
            </li>
            <li className="flex flex-col gap-1 rounded-2xl bg-canvas px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div>
                <p className="text-sm font-bold text-ink">Búsqueda semántica</p>
                <p className="text-sm leading-relaxed text-ink-soft">
                  Necesita el modelo de embeddings y haber indexado los fragmentos (node scripts/indexar-chunks.mjs). La búsqueda en la base sólo usa documentos validados o publicados.
                </p>
              </div>
              <Etiqueta tono={semantica ? "ok" : "neutro"}>{semantica ? "Variables configuradas" : "Sin configurar"}</Etiqueta>
            </li>
          </ul>
        </Tarjeta>
      </div>
    </>
  );
}
