// Rate limiting en memoria, por clave (IP). Ventana fija deslizante simple.
// OJO: vive en la memoria de UNA instancia. En un despliegue serverless con varias instancias cada una
// lleva su propia cuenta, así que el límite real es mayor: para producción multi-instancia hay que
// reemplazarlo por un almacén compartido (Redis/Upstash, o una tabla con TTL en Supabase).

export interface ResultadoLimite {
  permitido: boolean;
  /** Segundos hasta que se libere un lugar (sólo si no está permitido). */
  reintentarEn: number;
}

export function crearLimitador(maximo = 12, ventanaMs = 5 * 60_000, maxClaves = 5_000) {
  const usos = new Map<string, number[]>();
  return function consumir(clave: string, ahora = Date.now()): ResultadoLimite {
    const desde = ahora - ventanaMs;
    const marcas = (usos.get(clave) ?? []).filter((t) => t > desde);
    if (marcas.length >= maximo) {
      usos.set(clave, marcas);
      return { permitido: false, reintentarEn: Math.max(1, Math.ceil((marcas[0] + ventanaMs - ahora) / 1000)) };
    }
    marcas.push(ahora);
    usos.set(clave, marcas);
    // Limpieza para que el mapa no crezca sin tope.
    if (usos.size > maxClaves) {
      for (const [k, v] of usos) if (!v.some((t) => t > desde)) usos.delete(k);
      if (usos.size > maxClaves) usos.delete(usos.keys().next().value as string);
    }
    return { permitido: true, reintentarEn: 0 };
  };
}
