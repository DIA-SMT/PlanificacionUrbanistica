/**
 * Tema del portal público: claro (el de la identidad municipal, por defecto) u oscuro.
 * La elección se guarda en el navegador (localStorage) y un script del layout la aplica antes de
 * pintar, así las páginas siguen siendo estáticas y no parpadean al cargar.
 */
export type Tema = "claro" | "oscuro";

export const CLAVE_TEMA = "tema";

export const esTema = (x: unknown): x is Tema => x === "claro" || x === "oscuro";

/** Script en línea del <head>: pone data-tema en <html> antes del primer pintado. */
export const SCRIPT_TEMA = `try{var t=localStorage.getItem(${JSON.stringify(CLAVE_TEMA)});if(t==="oscuro"||t==="claro")document.documentElement.dataset.tema=t}catch(e){}`;
