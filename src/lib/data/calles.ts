/**
 * El nomenclador del Código ordena las calles por apellido: «Acha, General Mariano de»,
 * «Abogados, De los». Para leerlas como se dicen se da vuelta en la coma: «General Mariano de
 * Acha», «De los Abogados». Una aclaración final entre paréntesis queda al final:
 * «Allende, Salvador (Diagonal Sur)» → «Salvador Allende (Diagonal Sur)».
 * El nombre oficial no se toca: es el que se muestra debajo, se busca y se descarga.
 */
export function nombreNatural(oficial: string): string {
  const limpio = oficial.replace(/\s+/g, " ").trim();
  const coma = limpio.indexOf(",");
  if (coma < 0) return limpio;
  const apellido = limpio.slice(0, coma).trim();
  let resto = limpio.slice(coma + 1).trim();
  if (!apellido || !resto) return limpio;
  const aclaracion = resto.match(/\s*(\([^()]*\))$/);
  if (aclaracion) resto = resto.slice(0, aclaracion.index).trim();
  return [resto, apellido, aclaracion?.[1]].filter(Boolean).join(" ");
}
