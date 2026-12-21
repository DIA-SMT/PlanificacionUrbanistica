// Obras del Presupuesto Participativo, tal como figuran en las láminas de renders que entregó la
// Dirección ("Render Distrito.pdf"). El nombre, la ubicación y el distrito salen del rótulo de cada
// lámina; "anio" sólo está donde el rótulo lo dice. La instancia de cada obra todavía no fue informada.

export interface ObraParticipativa {
  /** Distrito del Presupuesto Participativo (no es un distrito del Código de Planeamiento). */
  distrito: number;
  obra: string;
  ubicacion?: string;
  anio?: number;
  /** Números de lámina: /images/participativos/lamina-NN.jpg */
  laminas: number[];
  /** Instancia en la que está la obra (por ejemplo, "En adjudicación"). La informa la Dirección. */
  instancia?: string;
}

export const OBRAS_PARTICIPATIVAS: ObraParticipativa[] = [
  { distrito: 1, obra: "Puesta en Valor Gruta de la Virgen del Rosario de San Nicolás", ubicacion: "Perú 4400, Barrio Oeste II", anio: 2026, laminas: [1, 2] },
  { distrito: 2, obra: "Puesta en Valor Plaza Democracia", ubicacion: "Ecuador y Juan Luis Nougues", laminas: [3] },
  { distrito: 3, obra: "Playón Deportivo Plaza Lozano Muñoz", ubicacion: "José M. Estrada 2600", laminas: [4] },
  { distrito: 4, obra: "Puesta en Valor Plaza Curva – Barrio Juan Pablo II", ubicacion: "Fray Luis Beltrán 1700", laminas: [5, 6] },
  { distrito: 5, obra: "Espacio Deportivo - Cultural Club Sargento Cabral", ubicacion: "Villa Urquiza, Emilio Castelar 780", laminas: [7] },
  { distrito: 6, obra: "Recuperación Integral del Complejo Muñoz: 1° Etapa", ubicacion: "Av. Juan B. Justo 2550", laminas: [8] },
  { distrito: 7, obra: "Puesta en Valor Plaza Activa en Barrio Sitravi", ubicacion: "República de Costa Rica 700", anio: 2026, laminas: [9] },
  { distrito: 8, obra: "Playón Deportivo Comunitario Plaza Viluco", ubicacion: "B° Viluco, Juramento 1500", laminas: [10] },
  { distrito: 9, obra: "Puesta en Valor Plaza Pedro Cossio", ubicacion: "B° Padilla", laminas: [11] },
  { distrito: 11, obra: "Playón Deportivo Predio Formosa y Trejo", anio: 2026, laminas: [12] },
  { distrito: 12, obra: "Arte Popular + Anfiteatro Plaza Los Plátanos", ubicacion: "Pje. Acevedo, entre Lugones y Vicente Gallo", anio: 2026, laminas: [13] },
  { distrito: 13, obra: "Plaza de juegos y pista de salud Barrio Lincoln", ubicacion: "Alberto Rouges entre Alsina y Av. Independencia", laminas: [14] },
  { distrito: 14, obra: "C.A.C. N° 11 Inclusivo", ubicacion: "Larrea 1523, Barrio Victoria", anio: 2026, laminas: [15, 16] },
  { distrito: 15, obra: "Centro Cultural y Comunitario Barrio Diza", ubicacion: "Ayacucho y Pje. Pantaleón Fernández", anio: 2026, laminas: [17] },
  { distrito: 16, obra: "Puesta en Valor Club Social y Deportivo 20 de Junio", ubicacion: "B° 20 de Junio, San Isidro Labrador y calle 10/25 SE", laminas: [18] },
  { distrito: 17, obra: "Plaza San Miguel", ubicacion: "B° Fedevilla III, Pedro N. Berreta, Lidoro Quinteros y A. Rougués", anio: 2026, laminas: [19] },
  { distrito: 18, obra: "Espacio Deportivo Comunitario Plaza Los Chañaritos", ubicacion: "Amador Lucero y calle 42/96 SO", laminas: [20] },
  { distrito: 19, obra: "Playón Deportivo y Vestuario San Alberto", ubicacion: "José Hernández, Cangallo y San Luis", laminas: [21] },
  { distrito: 20, obra: "Espacio Deportivo San Miguel", ubicacion: "Chacabuco y Dr. Pisarello", laminas: [22] },
];

export const rutaLamina = (n: number) => `/images/participativos/lamina-${String(n).padStart(2, "0")}.jpg`;
