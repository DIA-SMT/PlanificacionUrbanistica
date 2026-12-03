import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const orig = (f) => path.join(ROOT, 'docs', 'originales', f);

/** Documentos oficiales entregados por la Dirección. Son la única fuente de datos normativos. */
export const SOURCES = {
  ppsx: {
    id: 'codigo-2017',
    file: 'CODIGO 2017 planificacionUrbana.ppsx',
    path: orig('CODIGO 2017 planificacionUrbana.ppsx'),
    title: 'Código de Planeamiento Urbano — Ordenanza N.º 2648/98 (texto ordenado a mayo de 2014)',
    version: 'Presentación “Código de Planeamiento Urbano 2017”',
  },
  pdf: {
    id: 'plano-base-2023',
    file: 'PLANO BASE OCTUBRE 2023-Model planificacion urbana.pdf',
    path: orig('PLANO BASE OCTUBRE 2023-Model planificacion urbana.pdf'),
    title: 'Plano base — octubre de 2023',
    version: 'Octubre 2023 (archivo ploteado el 29/05/2025)',
  },
  docx: {
    id: 'circular-01',
    file: 'CIRCULAR planificacionUrbana.docx',
    path: orig('CIRCULAR planificacionUrbana.docx'),
    title: 'Circular N.º 01 — Documentación para solicitar factibilidad de uso permitido',
    version: 'Sin fecha en el documento',
  },
};
