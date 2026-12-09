import type { CSSProperties } from "react";
import { celdasDeEdificio } from "./hero-ciudad.celdas";
import { PIEZAS_HERO, type CaminoHero, type PiezaHero } from "./hero-ciudad.datos";

/**
 * Ciudad conceptual del hero, en SVG por piezas (recreación vectorial; no es un lugar real).
 *
 * Secuencia, sólo con CSS (sin JS, nada queda oculto): se trazan las guías y el arco, después la
 * plataforma y las veredas; los edificios salen del piso de atrás hacia adelante y los árboles brotan.
 * Cada edificio sube desde abajo de su línea de suelo: un recorte con la forma de su base oculta lo que
 * todavía está "bajo tierra", así sube entero, sin deformarse. Se respeta el orden de pintado del
 * paquete para que las oclusiones queden bien.
 *
 * Para jugar (CiudadInteractiva): cada fachada lleva encima sus cuadraditos y su techo (data-celda), transparentes
 * hasta que se los toca, y cada árbol (data-arbol) se puede poner verde. Las líneas de la grilla se pintan
 * después de las celdas, así siguen viéndose sobre el color.
 */

// Recorte del lienzo original (0 0 1200 720) ajustado a la escena (arco, edificios y plataforma):
// las guías se cortan en el borde y la ciudad ocupa más lugar.
const VIEWBOX = "140 8 985 590";
const PREFIJO_SUELO = "hero-ciudad-suelo-";

const conRetardo = (p: PiezaHero, extra?: Record<string, string>) => ({ ["--retardo" as string]: String(p.retardo), ...extra }) as CSSProperties;

/** Parte del árbol que cambia de color al tocarlo: la copa (relleno y contorno) y el tronco. */
function rolDeArbol(caminos: CaminoHero[], c: CaminoHero, i: number): string | undefined {
  if (c.relleno) return "eu-hc-copa";
  if (caminos.some((o) => o.relleno && o.d === c.d)) return "eu-hc-copa-borde";
  if (i === caminos.length - 1) return "eu-hc-tronco";
  return undefined;
}

function Caminos({ pieza, dibujar }: { pieza: PiezaHero; dibujar: boolean }) {
  const arbol = pieza.tipo === "arbol";
  const clase = (c: CaminoHero, i: number, animada: string) => (dibujar ? animada : arbol ? rolDeArbol(pieza.caminos, c, i) : undefined);
  // Las celdas de las fachadas y el techo (el tercer relleno) van entre los rellenos de las caras y las
  // líneas de la grilla, así el contorno sigue viéndose sobre el color.
  const edificio = pieza.tipo === "edificio";
  const celdas = edificio ? celdasDeEdificio(pieza) : [];
  const techo = edificio ? pieza.caminos.filter((c) => c.relleno)[2] : undefined;
  const primerTrazo = pieza.caminos.findIndex((c) => c.trazo);
  return pieza.caminos.flatMap((c, i) => [
    ...(i === primerTrazo
      ? [
          ...celdas.map((puntos, j) => <polygon key={`celda-${j}`} points={puntos} data-celda="" className="eu-hc-celda" />),
          ...(techo ? [<path key="techo" d={techo.d} data-celda="" className="eu-hc-celda" />] : []),
        ]
      : []),
    c.relleno ? (
      <path key={i} d={c.d} fill={c.relleno} className={clase(c, i, "eu-hc-relleno")} />
    ) : (
      <path
        key={i}
        d={c.d}
        fill="none"
        stroke={c.trazo}
        strokeWidth={c.grosor}
        vectorEffect="non-scaling-stroke"
        pathLength={dibujar ? 1 : undefined}
        className={clase(c, i, "eu-hc-trazo")}
      />
    ),
  ]);
}

export function HeroCiudad({ className = "" }: { className?: string }) {
  const edificios = PIEZAS_HERO.filter((p) => p.tipo === "edificio" && p.suelo);
  return (
    <svg
      viewBox={VIEWBOX}
      className={`eu-hero-ciudad block h-auto w-full ${className}`}
      role="img"
      aria-label="Ilustración axonométrica de una manzana con edificios blancos, árboles y un edificio destacado en amarillo"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        {edificios.map((p) => (
          <clipPath key={p.id} id={`${PREFIJO_SUELO}${p.id}`}>
            <polygon points={p.suelo} />
          </clipPath>
        ))}
      </defs>
      {PIEZAS_HERO.map((p) => {
        if (p.tipo === "edificio" && p.suelo) {
          return (
            <g key={p.id} clipPath={`url(#${PREFIJO_SUELO}${p.id})`}>
              <g className="eu-hc-emerge" style={conRetardo(p, { "--alto": `${p.alto}px` })}>
                <Caminos pieza={p} dibujar={false} />
              </g>
            </g>
          );
        }
        if (p.tipo === "arbol") {
          return (
            <g key={p.id} className="eu-hc-brota" style={conRetardo(p)}>
              <g data-arbol="" className="eu-hc-arbol">
                <Caminos pieza={p} dibujar={false} />
              </g>
            </g>
          );
        }
        // Guías, arco, plataforma y veredas: se dibujan trazo a trazo y después se rellenan.
        return (
          <g key={p.id} style={conRetardo(p)}>
            <Caminos pieza={p} dibujar />
          </g>
        );
      })}
    </svg>
  );
}
