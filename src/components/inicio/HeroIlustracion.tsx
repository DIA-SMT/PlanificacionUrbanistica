import { CiudadInteractiva } from "./CiudadInteractiva";
import { HeroCiudad } from "./HeroCiudad";
import { Paralaje } from "./Paralaje";

/**
 * Ilustración del hero: la ciudad conceptual en SVG por piezas (cada edificio sale del piso) dentro de
 * una capa con profundidad sutil que sigue al puntero.
 */
export function HeroIlustracion() {
  return (
    <figure className="relative mx-auto w-full max-w-[44rem] lg:-mr-8 lg:w-[calc(100%+2rem)] lg:max-w-none xl:-mr-14 xl:w-[calc(100%+3.5rem)]">
      <Paralaje className="relative">
        <CiudadInteractiva>
          <HeroCiudad className="max-h-[11rem] sm:max-h-[17rem] lg:max-h-none" />
        </CiudadInteractiva>
      </Paralaje>
      <figcaption className="relative mt-1 text-right text-xs italic text-ink-soft">Ilustración conceptual · tocá ventanas, techos y árboles</figcaption>
    </figure>
  );
}
