"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { crearPasoDeHoja } from "@/lib/papel/paso-de-hoja";
import { CLAVE_TEMA, type Tema } from "@/lib/tema";

// El tema vive en <html data-tema>: lo pone el script del layout antes de pintar y lo cambia este botón.
const suscriptores = new Set<() => void>();
const suscribir = (aviso: () => void) => {
  suscriptores.add(aviso);
  return () => suscriptores.delete(aviso);
};
const temaActual = (): Tema => (document.documentElement.dataset.tema === "oscuro" ? "oscuro" : "claro");

/**
 * Cambia entre el tema claro y el oscuro. Al cambiar, la pantalla pasa como una hoja que se enrolla
 * (src/lib/papel); sin WebGL, si la foto tarda o con «reducir movimiento», cambia directo.
 */
export function BotonTema({ className = "" }: { className?: string }) {
  const tema = useSyncExternalStore(suscribir, temaActual, () => "claro" as Tema);
  const oscuro = tema === "oscuro";
  const paso = useMemo(
    () =>
      crearPasoDeHoja({
        hoja: () => document.querySelector<HTMLElement>("[data-hoja]"),
        barra: () => document.querySelector<HTMLElement>("[data-hoja] > header"),
      }),
    [],
  );

  useEffect(() => {
    const cancelarPrecalentado = paso.precalentar();
    return () => {
      cancelarPrecalentado();
      paso.cancelar();
    };
  }, [paso]);

  function cambiar() {
    const nuevo: Tema = oscuro ? "claro" : "oscuro";
    // A oscuro la hoja avanza (se levanta desde la derecha); a claro, vuelve.
    void paso.pasar(nuevo === "oscuro", () => {
      document.documentElement.dataset.tema = nuevo;
      try {
        localStorage.setItem(CLAVE_TEMA, nuevo);
      } catch {
        // Sin almacenamiento (modo privado estricto): el tema dura hasta recargar.
      }
      suscriptores.forEach((aviso) => aviso());
    });
  }

  return (
    <button
      type="button"
      onClick={cambiar}
      onPointerEnter={() => void paso.preparar()}
      onPointerDown={() => void paso.preparar()}
      onFocus={() => void paso.preparar()}
      aria-pressed={oscuro}
      title={oscuro ? "Pasar al tema claro" : "Pasar al tema oscuro"}
      className={className}
    >
      {oscuro ? <Sun className="size-5" aria-hidden /> : <Moon className="size-5" aria-hidden />}
      <span className="sr-only">Tema oscuro</span>
    </button>
  );
}
