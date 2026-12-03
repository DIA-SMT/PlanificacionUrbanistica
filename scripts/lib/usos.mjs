// Interpretación de las planillas de usos del suelo (hojas 1 a 63).
// Regla general: se conserva el valor original de cada celda. Nada se infiere:
// una celda vacía se registra como vacía ("sin símbolo"), nunca como permitido o prohibido.

/** Columnas de distritos tal como figuran en el encabezado de las 63 hojas (índice de columna → distritos). */
export const COLUMNAS_USO = [
  { col: 1, clave: 'C1', etiqueta: 'C1a · C1b', distritos: ['C1a', 'C1b'], grupo: 'Comerciales' },
  { col: 2, clave: 'C2', etiqueta: 'C2', distritos: ['C2'], grupo: 'Comerciales' },
  { col: 3, clave: 'C3', etiqueta: 'C3', distritos: ['C3'], grupo: 'Comerciales' },
  { col: 4, clave: 'C4', etiqueta: 'C4a · C4b', distritos: ['C4a', 'C4b'], grupo: 'Comerciales' },
  { col: 5, clave: 'AE1', etiqueta: 'AE1', distritos: ['AE1'], grupo: 'Áreas especiales' },
  { col: 6, clave: 'AE2', etiqueta: 'AE2', distritos: ['AE2'], grupo: 'Áreas especiales' },
  { col: 7, clave: 'AE3', etiqueta: 'AE3', distritos: ['AE3'], grupo: 'Áreas especiales' },
  { col: 8, clave: 'AE4', etiqueta: 'AE4', distritos: ['AE4'], grupo: 'Áreas especiales' },
  { col: 9, clave: 'AE5', etiqueta: 'AE5', distritos: ['AE5'], grupo: 'Áreas especiales' },
  { col: 10, clave: 'R1', etiqueta: 'R1', distritos: ['R1'], grupo: 'Residenciales exclusivos' },
  { col: 11, clave: 'R3a', etiqueta: 'R3a', distritos: ['R3a'], grupo: 'Residenciales exclusivos' },
  { col: 12, clave: 'R3b', etiqueta: 'R3b', distritos: ['R3b'], grupo: 'Residenciales exclusivos' },
  { col: 13, clave: 'R4a', etiqueta: 'R4a', distritos: ['R4a'], grupo: 'Residenciales exclusivos' },
  { col: 14, clave: 'R4b', etiqueta: 'R4b', distritos: ['R4b'], grupo: 'Residenciales exclusivos' },
  { col: 15, clave: 'R2a', etiqueta: 'R2a', distritos: ['R2a'], grupo: 'Residenciales mixtos' },
  { col: 16, clave: 'R2b', etiqueta: 'R2b', distritos: ['R2b'], grupo: 'Residenciales mixtos' },
  { col: 17, clave: 'S1', etiqueta: 'S1', distritos: ['S1'], grupo: 'De servicios' },
  { col: 18, clave: 'S2', etiqueta: 'S2', distritos: ['S2'], grupo: 'De servicios' },
  { col: 19, clave: 'S3a', etiqueta: 'S3 a', distritos: ['S3a'], grupo: 'De servicios' },
  { col: 20, clave: 'S3b', etiqueta: 'S3 b', distritos: ['S3b'], grupo: 'De servicios' },
  { col: 21, clave: 'I1', etiqueta: 'I1', distritos: ['I1'], grupo: 'Industriales' },
  { col: 22, clave: 'I2', etiqueta: 'I2', distritos: ['I2'], grupo: 'Industriales' },
];
const COL_EST = 23;
const COL_CARGA = 24;
const COL_OBS = 25;

const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
const joinLines = (parts) =>
  parts
    .map(clean)
    .filter(Boolean)
    .reduce((acc, p) => (acc === '' ? p : /[a-záéíóú]-$/.test(acc) ? acc.slice(0, -1) + p : acc + ' ' + p), '');

const isUpperHeading = (s) => {
  const letters = s.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');
  return letters.length > 3 && letters === letters.toUpperCase() && !/^NOTA/.test(s);
};
const parensOpen = (s) => (s.match(/\(/g) || []).length > (s.match(/\)/g) || []).length;
const endsOpen = (s) => /[,\-(/:]$/.test(s) || /\s(y|e|o|u|de|del|con|para|en|la|las|los|el|sin|por|a|al|sus)$/i.test(s);
const empiezaEnMinuscula = (s) => /^[a-záéíóúñ(]/.test(s);
const normalizar = (s) =>
  clean(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

/**
 * Renglones que, aunque empiezan en minúscula, abren una actividad nueva. Ninguna regla general
 * los distingue de una continuación; se verificaron contra la estructura de filas del PPSX
 * (ver docs/cruce-planillas-urbania.md).
 */
const INICIOS_FORZADOS = [
  // Hoja 36: "Elaboración de hielo (con amoníaco), excepto hielo seco" y "elaboración de hielo
  // (con freón), excepto hielo seco" son dos filas con valores distintos (S2: * y 300 m2).
  { hoja: 36, empieza: 'elaboracion de hielo (con freon)' },
];
const capitalizar = (s) => (s ? s[0].toLocaleUpperCase('es') + s.slice(1) : s);

/** Clasificación de una celda conservando el valor original. */
export function clasificarCelda(raw) {
  const v = clean(raw);
  if (v === '') return 'sin_simbolo';
  if (v === '*') return 'permitido';
  return 'condicionado';
}

export function parseHojaUsos(slide) {
  const issues = [];
  const table = [...slide.tables].sort((a, b) => b.rows.length - a.rows.length)[0];
  const rows = table.rows;
  if (table.cols.length !== 26) issues.push({ nivel: 'error', detalle: `La tabla tiene ${table.cols.length} columnas (se esperaban 26).` });

  const hojaTxt = clean(rows.flat().find((c) => /hoja/i.test(c.t))?.t);
  const hoja = Number(/hoja\s*(\d+)/i.exec(hojaTxt || '')?.[1]) || null;
  if (!hoja) issues.push({ nivel: 'aviso', detalle: 'No se encontró el rótulo “hoja n / 63” dentro de la tabla; el número se dedujo por posición.' });

  const iC1b = rows.findIndex((r) => clean(r[1]?.t) === 'C1b');
  const hdrEnd = iC1b >= 0 ? iC1b + 2 : 7;
  // Encabezado: etiquetas y llamadas (+), (++), (+++) por columna
  const llamadasColumna = {};
  for (const c of COLUMNAS_USO) {
    const label = clean(rows.slice(4, hdrEnd).map((r) => (r[c.col]?.m ? '' : r[c.col]?.t || '')).join(' '));
    const marks = label.match(/\(\++\)/g);
    if (marks) llamadasColumna[c.clave] = marks;
    const base = label.replace(/\(\++\)/g, '').replace(/\s+/g, ' ').trim();
    const esperado = c.clave.startsWith('S3') ? c.clave.slice(2) : c.distritos.join(' ');
    if (base !== esperado) issues.push({ nivel: 'aviso', detalle: `Encabezado de la columna ${c.etiqueta}: se lee “${base || '(vacío)'}” y se esperaba “${esperado}”.` });
  }
  // S3 lleva la llamada en la celda combinada (columna 19)
  if (llamadasColumna.S3a && !llamadasColumna.S3b) llamadasColumna.S3b = llamadasColumna.S3a;

  let iLeyenda = rows.findIndex((r, i) => i >= hdrEnd && r.some((c) => /permitido sin restricciones/i.test(c.t)));
  if (iLeyenda < 0) {
    iLeyenda = rows.length;
    issues.push({ nivel: 'aviso', detalle: 'No se localizó la leyenda de símbolos en la hoja.' });
  }

  // --- Actividades
  const items = [];
  let categoria = null;
  let cur = null;
  const close = () => {
    if (!cur) return;
    cur.nombre = capitalizar(joinLines(cur._nombre));
    cur.observaciones = joinLines(cur._obs);
    if (cur.filas.length > 1) cur.revisar.push('Nombre reconstruido a partir de varias líneas de la planilla.');
    if (!Object.keys(cur.celdas).length) cur.revisar.push('La fila no tiene símbolos en ninguna columna de distritos.');
    delete cur._nombre;
    delete cur._obs;
    delete cur._sym;
    delete cur._dist;
    items.push(cur);
    cur = null;
  };
  for (let i = hdrEnd; i < iLeyenda; i++) {
    const r = rows[i];
    const name = clean(r[0]?.t);
    const symCells = COLUMNAS_USO.filter((c) => r[c.col] && !r[c.col].m && clean(r[c.col].t));
    const hasSym = symCells.length > 0 || clean(r[COL_EST]?.m ? '' : r[COL_EST]?.t) !== '' || clean(r[COL_CARGA]?.m ? '' : r[COL_CARGA]?.t) !== '';
    const obs = r[COL_OBS] && !r[COL_OBS].m ? r[COL_OBS].t : '';
    if (/^NOTA/i.test(name)) continue;
    if (name && isUpperHeading(name) && symCells.length === 0) {
      close();
      const prev = items.at(-1);
      if (prev?.tipo === 'categoria' && prev.filaFin === i - 1) {
        // encabezado partido en varias líneas
        prev.nombre = joinLines([prev.nombre, name]);
        prev.filaFin = i;
        prev.observaciones = joinLines([prev.observaciones, obs]);
      } else items.push({ tipo: 'categoria', nombre: name.replace(/\s+/g, ' '), fila: i, filaFin: i, observaciones: clean(obs) });
      categoria = items.at(-1).nombre;
      continue;
    }
    if (!name) {
      if (cur && (hasSym || clean(obs))) {
        // fila de continuación sin nombre (observaciones o símbolos sueltos)
      } else continue;
    }
    let cont = false;
    if (cur && name) {
      const acc = joinLines(cur._nombre);
      const forzado = INICIOS_FORZADOS.some((f) => f.hoja === hoja && normalizar(name).startsWith(f.empieza));
      // Columnas de distrito que este renglón completa y que la actividad en curso ya tenía.
      const superpuestas = symCells.some((c) => c.clave in cur.celdas);
      if (forzado) cont = false;
      else if (parensOpen(acc) || endsOpen(acc)) cont = true;
      // Un renglón en minúscula continúa el nombre salvo que ambos tengan marcas de distrito.
      // (Estacionamiento o carga solos no cuentan: "Maquinarias y equipos para oficina:" lleva
      // sólo "N.O." y sus marcas están en el renglón siguiente.)
      else if (empiezaEnMinuscula(name) && !(cur._dist && symCells.length)) cont = true;
      // Si ambos tienen marcas, pero en columnas distintas, es la misma fila partida en dos
      // renglones (p. ej. "Semillerías, plantas, art. y herramientas / para jardín").
      else if (empiezaEnMinuscula(name) && cur._dist && symCells.length && !superpuestas) cont = true;
      else if (!cur._sym && !hasSym && empiezaEnMinuscula(name)) cont = true;
    }
    if (!cur || (name && !cont)) {
      close();
      cur = { tipo: 'actividad', categoria, filas: [], celdas: {}, estacionamiento: '', carga: '', revisar: [], _nombre: [], _obs: [], _sym: false, _dist: false };
    }
    cur.filas.push(i);
    if (name) cur._nombre.push(name);
    if (clean(obs)) cur._obs.push(obs);
    for (const c of symCells) {
      const v = clean(r[c.col].t);
      if (cur.celdas[c.clave] && cur.celdas[c.clave] !== v) {
        cur.celdas[c.clave] += ' ' + v;
        cur.revisar.push(`La columna ${c.etiqueta} tiene más de un valor en las líneas de esta actividad.`);
      } else cur.celdas[c.clave] = v;
    }
    const est = r[COL_EST]?.m ? '' : clean(r[COL_EST]?.t);
    const carga = r[COL_CARGA]?.m ? '' : clean(r[COL_CARGA]?.t);
    if (est) cur.estacionamiento = cur.estacionamiento ? cur.estacionamiento + ' ' + est : est;
    if (carga) cur.carga = cur.carga ? cur.carga + ' ' + carga : carga;
    if (hasSym) cur._sym = true;
    if (symCells.length) cur._dist = true;
  }
  close();

  // --- Leyenda y notas
  const leyenda = [];
  const notas = [];
  for (let i = hdrEnd; i < rows.length; i++) {
    const first = clean(rows[i][0]?.t);
    if (/^NOTA/i.test(first)) notas.push(first);
  }
  for (let i = iLeyenda; i < rows.length; i++) {
    const r = rows[i];
    if (/^NOTA/i.test(clean(r[0]?.t))) continue;
    const toks = r.filter((c) => !c.m && clean(c.t)).map((c) => clean(c.t));
    for (let k = 0; k < toks.length; k++) {
      const t = toks[k];
      const next = toks[k + 1];
      const num = /^(\d+)\s*\.\s*-\s*(.+)$/.exec(t);
      if (/^no permitido.?$/i.test(t)) leyenda.push({ simbolo: '', texto: t });
      else if (num) leyenda.push({ simbolo: num[1] + '.-', texto: num[2] });
      else if (t.length <= 8 && next && next.length > t.length) {
        leyenda.push({ simbolo: t, texto: next });
        k++;
      } else if (leyenda.length) leyenda[leyenda.length - 1].texto = joinLines([leyenda[leyenda.length - 1].texto, t]);
      else leyenda.push({ simbolo: null, texto: t });
    }
  }
  const ordenanzas = [...new Set(notas.flatMap((n) => [...n.matchAll(/(\d[\d.]*)\s*\/\s*(\d{2})\b/g)].map((m) => `${m[1].replace(/\./g, '')}/${m[2]}`)))];

  return { hoja, slide: slide.n, llamadasColumna, items, leyenda, notas, ordenanzasModificatorias: ordenanzas, issues };
}
