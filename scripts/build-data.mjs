// Paso 2 de la digitalización: data/raw/slides.json + DOCX → data/extracted/*.json
// Todo lo que se genera queda con estado "pendiente_revision": nada se publica como validado.
// Uso: node scripts/build-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { parseDocxParagraphs } from './lib/ooxml.mjs';
import { SOURCES, ROOT } from './lib/sources.mjs';
import { COLUMNAS_USO, parseHojaUsos } from './lib/usos.mjs';

const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/raw/slides.json'), 'utf8'));
const S = (n) => raw.slides[n - 1];
const OUT = path.join(ROOT, 'data', 'extracted');
fs.mkdirSync(OUT, { recursive: true });
const write = (name, data) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 1));
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const ESTADO = 'pendiente_revision';
// Esquemas del Código dibujados en WMF (diapositivas 57 a 59). Están en hojas sueltas, después de los
// artículos que los citan: la asignación se hizo leyendo el texto (el Art. 26 termina con “Ver gráficos.”).
const ESQUEMAS_CODIGO = {
  'image23.wmf': { articulo: 25, titulo: 'Trazado del espacio centro de manzana: manzanas con lados de 120 a 160 m' },
  'image24.wmf': { articulo: 25, titulo: 'Trazado del espacio centro de manzana: manzanas con lados de 75 a 120 m' },
  'image25.wmf': { articulo: 25, titulo: 'Dimensionado de patios principales' },
  'image26.wmf': { articulo: 25, titulo: 'Patio principal interior y edificio de perímetro libre dentro de una misma parcela' },
  'image27.wmf': { articulo: 26, titulo: 'Dimensionado de patios auxiliares y patio auxiliar interior' },
};
const issues = [];
const issue = (modulo, ref, detalle, nivel = 'aviso') => issues.push({ modulo, ref, nivel, detalle });

// Organización declarada del archivo (se verifica más abajo)
const SECCIONES = [
  { id: 'menu', desde: 1, hasta: 1, titulo: 'Menú principal' },
  { id: 'cartografia', desde: 2, hasta: 46, titulo: 'Navegación cartográfica por cuadrantes' },
  { id: 'codigo', desde: 47, hasta: 65, titulo: 'Introducción, índice y texto del Código' },
  { id: 'anexos', desde: 66, hasta: 68, titulo: 'Anexo de ordenanzas' },
  { id: 'usos', desde: 69, hasta: 132, titulo: 'Índice y planillas de uso del suelo' },
  { id: 'edificacion', desde: 133, hasta: 162, titulo: 'Índice y planillas de edificación y perfiles' },
  { id: 'nomenclador', desde: 163, hasta: 167, titulo: 'Nomenclador de calles' },
  { id: 'sin-contenido', desde: 168, hasta: 169, titulo: 'Diapositivas sin contenido' },
];
if (raw.slides.length !== 169) issue('general', 'PPSX', `El archivo tiene ${raw.slides.length} diapositivas (se esperaban 169).`, 'error');
for (const n of [168, 169]) {
  const t = S(n).shapes.map((s) => s.text).join(' ');
  if (/X{5,}/.test(t)) issue('general', `diapositiva ${n}`, 'Diapositiva de relleno (“XXXX…”) sin contenido normativo. No se digitaliza.');
}

// ───────────────────────────── Nomenclador
const CUADRANTES = ['NO', 'NE', 'SO', 'SE'];
const calles = [];
for (let n = 163; n <= 167; n++) {
  const tablas = S(n).tables.filter((t) => t.cols.length === 5 && t.rows.length > 1).sort((a, b) => a.pos.x - b.pos.x);
  for (const t of tablas)
    for (const r of t.rows) {
      const [nombre, codigo, cuadrante, tramo, tipo] = r.map((c) => clean(c.t));
      if (!nombre && !codigo) continue;
      if (nombre === 'NOMBRE') continue;
      const id = calles.length + 1;
      const revisar = [];
      if (!cuadrante) revisar.push('Cuadrante vacío en el original.');
      else if (!CUADRANTES.includes(cuadrante)) revisar.push(`Cuadrante “${cuadrante}” no coincide con NO/NE/SO/SE.`);
      if (!codigo) revisar.push('Código vacío en el original.');
      if (!tipo) revisar.push('Tipo de vía vacío en el original.');
      calles.push({ id, nombre, codigo, cuadrante, tramo, tipo, slide: n, revisar, estado: ESTADO });
      for (const m of revisar) issue('nomenclador', `“${nombre}” (diapositiva ${n})`, m);
    }
}
{
  const seen = new Map();
  for (const c of calles) {
    const k = `${c.nombre}|${c.codigo}|${c.cuadrante}|${c.tramo}`;
    if (seen.has(k)) issue('nomenclador', `“${c.nombre}”`, `Registro repetido (código ${c.codigo}, cuadrante ${c.cuadrante}) en diapositivas ${seen.get(k)} y ${c.slide}.`);
    seen.set(k, c.slide);
  }
}
write('nomenclador.json', { fuente: SOURCES.ppsx.id, diapositivas: [163, 167], columnas: ['Nombre', 'Código', 'Cuadrante', 'Tramo', 'Tipo'], calles });

// ───────────────────────────── Usos del suelo
const hojasUsos = [];
const actividades = [];
const categorias = [];
let categoriaActual = null;
let rubroActual = null;
// Encabezados de primer nivel según el índice de planillas (diapositiva 69 y tabla del Art. 20)
const NIVEL_SUPERIOR = /^(ADMINISTRACION PUBLICA|COMERCIO MINORISTA|SERVICIOS: |EDUCACION|CULTO|SANIDAD|RESIDENCIA|INDUSTRIAS MANUFACTURERAS|COMERCIOS MAYORISTAS|SERVICIOS DE TELECOMUNICACIONES|TRANSPORTE)/;
const simbologia = new Map();
for (let n = 70; n <= 132; n++) {
  const h = parseHojaUsos(S(n));
  const esperado = n - 69;
  if (h.hoja && h.hoja !== esperado) issue('usos', `diapositiva ${n}`, `El rótulo dice hoja ${h.hoja} pero por posición corresponde la hoja ${esperado}.`);
  h.hoja = h.hoja || esperado;
  for (const i of h.issues) issue('usos', `hoja ${h.hoja}/63 (diapositiva ${n})`, i.detalle, i.nivel);
  const idsHoja = [];
  for (const it of h.items) {
    if (it.tipo === 'categoria') {
      if (NIVEL_SUPERIOR.test(it.nombre)) {
        categoriaActual = it.nombre;
        rubroActual = null;
        if (!categorias.find((c) => c.nombre === it.nombre)) categorias.push({ id: slug(it.nombre), nombre: it.nombre, hojaInicio: h.hoja, observaciones: it.observaciones || '', rubros: [] });
      } else {
        rubroActual = it.nombre;
        const cat = categorias.find((c) => c.nombre === categoriaActual);
        if (cat && !cat.rubros.includes(it.nombre)) cat.rubros.push(it.nombre);
      }
      continue;
    }
    const id = `u${String(h.hoja).padStart(2, '0')}-${String(it.filas[0]).padStart(2, '0')}`;
    if (!categoriaActual) issue('usos', `hoja ${h.hoja}/63`, `La actividad “${it.nombre}” no tiene un encabezado de categoría anterior.`);
    actividades.push({
      id,
      nombre: it.nombre,
      categoria: categoriaActual,
      categoriaId: categoriaActual ? slug(categoriaActual) : null,
      rubro: rubroActual,
      hoja: h.hoja,
      slide: n,
      filas: it.filas,
      celdas: it.celdas,
      estacionamiento: it.estacionamiento,
      carga: it.carga,
      observaciones: it.observaciones,
      revisar: it.revisar,
      estado: ESTADO,
    });
    idsHoja.push(id);
    if (!it.nombre) issue('usos', `hoja ${h.hoja}/63 fila ${it.filas[0]}`, 'Fila con símbolos pero sin nombre de actividad.', 'error');
  }
  for (const l of h.leyenda) {
    const k = `${l.simbolo}|${l.texto}`;
    if (!simbologia.has(k)) simbologia.set(k, { simbolo: l.simbolo, texto: l.texto, hojas: [] });
    simbologia.get(k).hojas.push(h.hoja);
  }
  hojasUsos.push({ hoja: h.hoja, slide: n, categoria: categoriaActual, llamadasColumna: h.llamadasColumna, leyenda: h.leyenda, notas: h.notas, ordenanzasModificatorias: h.ordenanzasModificatorias, actividades: idsHoja, estado: ESTADO });
}
const valores = {};
for (const a of actividades) for (const v of Object.values(a.celdas)) valores[v] = (valores[v] || 0) + 1;
const multi = actividades.filter((a) => a.filas.length > 1).length;
issue('usos', 'general', `${multi} de ${actividades.length} actividades tienen el nombre repartido en varias líneas de la planilla y fueron reconstruidas automáticamente. Requieren cotejo visual con el original.`);
issue('usos', 'general', 'La leyenda de las planillas asigna “no permitido” a la celda sin símbolo. El portal muestra esas celdas como “sin símbolo en la planilla” y cita la leyenda, sin convertirlas en una prohibición hasta que la Dirección valide el criterio.');
const indiceUsos = S(69).shapes.filter((s) => s.pos && s.pos.x > 6000000 && s.pos.y > 1500000 && s.text.length < 60).sort((a, b) => a.pos.y - b.pos.y);
for (const s of indiceUsos) if (/\?{2,}/.test(s.text)) issue('usos', 'índice (diapositiva 69)', `Entrada del índice con signos de pregunta en el original: “${s.text}”.`);
write('usos.json', {
  fuente: SOURCES.ppsx.id,
  diapositivas: [69, 132],
  totalHojas: 63,
  columnas: COLUMNAS_USO,
  introduccion: clean(S(69).shapes.sort((a, b) => b.text.length - a.text.length)[0].text),
  indice: indiceUsos.map((s) => ({ titulo: clean(s.text), slideDestino: s.link?.slide ?? null })),
  categorias,
  simbologia: [...simbologia.values()],
  valoresCeldas: valores,
  hojas: hojasUsos,
  actividades,
});

// ───────────────────────────── Edificación
const hojasEdif = [];
const gridOf = (table) => {
  const rows = table.rows.map((r) => r.filter((c) => !c.m).map((c) => ({ t: c.t, ...(c.cs ? { cs: c.cs } : {}), ...(c.rs ? { rs: c.rs } : {}), ...(c.b ? { b: 1 } : {}) })));
  while (rows.length && rows.at(-1).every((c) => !clean(c.t))) rows.pop();
  return rows;
};
const CODIGOS_DISTRITO = /\b(C1a|C1b|C2|C3|C4a|C4b|AE1|AE2|AE3|AE4|AE5|R1|R2a|R2b|R3a|R3b|R4a|R4b|S1|S2|S3a|S3b|I1|I2|CC|GE|LE)\b/g;
for (let n = 134; n <= 162; n++) {
  const sl = S(n);
  const table = [...sl.tables].sort((a, b) => b.rows.length * b.cols.length - a.rows.length * a.cols.length)[0];
  const cells = table.rows.flat().filter((c) => !c.m).map((c) => clean(c.t)).filter(Boolean);
  const extra = sl.shapes.map((s) => clean(s.text)).filter((t) => t && !/^(INICIO|SIGUIENTE|ANTERIOR|VOLVER|PERFIL|INDICE|PLANILLAS DE DISPOSICIONES)/i.test(t));
  const all = [...cells, ...sl.shapes.map((s) => clean(s.text))];
  const hojaTxt = all.find((t) => /hoja\s*\d+\s*\/\s*34/i.test(t));
  const hoja = Number(/hoja\s*(\d+)/i.exec(hojaTxt || '')?.[1]) || null;
  const planillas = [...new Set(all.flatMap((t) => [...t.matchAll(/PLANILLA\s+([A-Z]{1,2}\d?[ab]?)\b/g)].map((m) => m[1])))];
  const perfiles = [...new Set(all.flatMap((t) => [...t.matchAll(/^PERFIL\s+(\d+[ab]?)/g)].map((m) => m[1])))];
  const tipo = planillas.length ? 'planilla' : 'perfil';
  const distritos = [...new Set([...planillas, ...all.flatMap((t) => [...t.matchAll(/\(([A-Z]{1,2}\d?[ab]?)\)/g)].map((m) => m[1]))].filter((c) => c.match(CODIGOS_DISTRITO)))];
  const grupo = clean(all.find((t) => /^(COMERCIAL|AREAS ESPECIALES|RESIDENCIAL|DE SERVICIOS|INDUSTRIAL|CORREDOR|GRANDES|DE LOCALIZACIONES)/.test(t)) || '');
  const notas = cells.filter((t) => /^(NOTA|Hoja \d+\/34 eliminada)/i.test(t));
  const ordenanzas = [...new Set(notas.flatMap((x) => [...x.matchAll(/(\d[\d.]*)\s*\/\s*(\d{2})\b/g)].map((m) => `${m[1].replace(/\./g, '')}/${m[2]}`)).filter((o) => !/^\d{1,2}\/34$/.test(o)))];
  const revisar = [];
  if (!hoja) {
    revisar.push('No se encontró el rótulo “hoja n / 34”.');
    issue('edificacion', `diapositiva ${n}`, 'No se encontró el rótulo “hoja n / 34” en la diapositiva.');
  }
  if (tipo === 'perfil' || extra.length > 3) {
    revisar.push('La hoja contiene un perfil o gráfico dibujado con formas de PowerPoint que no puede convertirse en datos; consultar el documento original.');
    issue('edificacion', `hoja ${hoja ?? '?'}/34 (diapositiva ${n})`, 'Perfil o gráfico técnico dibujado con formas: se conserva el texto de las cotas, pero el dibujo sólo está disponible en el documento original.');
  }
  if (!distritos.length) issue('edificacion', `diapositiva ${n}`, 'No se pudo determinar a qué distrito corresponde la hoja.');
  hojasEdif.push({ id: `e${String(n)}`, slide: n, hoja, tipo, planillas, perfiles, distritos, grupo, grid: gridOf(table), textosSueltos: tipo === 'perfil' ? extra : [], notas, ordenanzasModificatorias: ordenanzas, revisar, estado: ESTADO });
}
{
  const presentes = new Set(hojasEdif.map((h) => h.hoja).filter(Boolean));
  const faltan = Array.from({ length: 34 }, (_, i) => i + 1).filter((x) => !presentes.has(x));
  const eliminadas = [...new Set(hojasEdif.flatMap((h) => h.notas.flatMap((x) => [...x.matchAll(/Hoja (\d+)\/34 eliminada/gi)].map((m) => +m[1]))))];
  for (const f of faltan) issue('edificacion', `hoja ${f}/34`, eliminadas.includes(f) ? 'Hoja eliminada según nota del propio documento; no existe en la presentación.' : 'Hoja no localizada en la presentación (puede compartir diapositiva con otra o faltar).');
}
const idxEdif = S(133).shapes.filter((s) => s.pos && s.pos.x < 11000000 && s.text && s.text.length < 70 && !/^(INICIO|INDICE|PLANILLAS|SIGUIENTE)/.test(s.text)).sort((a, b) => (a.pos.x < 6000000 ? 0 : 1) - (b.pos.x < 6000000 ? 0 : 1) || a.pos.y - b.pos.y);
write('edificacion.json', { fuente: SOURCES.ppsx.id, diapositivas: [133, 162], totalHojasDeclaradas: 34, indice: idxEdif.map((s) => ({ titulo: clean(s.text), slideDestino: s.link?.slide ?? null })), hojas: hojasEdif });

// ───────────────────────────── Distritos (a partir del índice de edificación y de las columnas de usos)
const distritos = [];
{
  let grupo = null;
  for (const s of idxEdif) {
    const t = clean(s.text);
    if (/^DISTRITO/.test(t)) {
      grupo = t.replace(/^DISTRITO\s+/, '').replace('EXCLUISVOS', 'EXCLUSIVOS');
      if (/EXCLUISVOS/.test(t)) issue('distritos', 'índice de edificación (diapositiva 133)', 'Errata en el original: “EXCLUISVOS”. Se muestra “EXCLUSIVOS”.');
      continue;
    }
    const code = /\(([A-Z]{1,2}\d?[ab]?)\)|\b(I1|I2)\b/.exec(t);
    let codigo = code ? code[1] || code[2] : null;
    if (!codigo) {
      issue('distritos', 'índice de edificación (diapositiva 133)', `No se pudo leer el código de distrito en “${t}”.`);
      continue;
    }
    if (/Mixto 2a \(R2b\)/.test(t)) issue('distritos', 'índice de edificación (diapositiva 133)', 'El índice dice “Distrito Residencial Mixto 2a (R2b)”; por el código corresponde a 2b.');
    const nombre = t.replace(/\s*\(\d\)\s*$/, '').replace(/\s*\([A-Z]{1,2}\d?[ab]?\)\s*/, '').replace('Mixto 2a', codigo === 'R2b' ? 'Mixto 2b' : 'Mixto 2a').replace(/\s+/g, ' ').trim();
    const codigos = codigo === 'LE1' || codigo === 'LE2' ? [codigo] : [codigo];
    for (const c of codigos) {
      if (distritos.find((d) => d.codigo === c)) continue;
      const base = c.startsWith('LE') ? 'LE' : c;
      distritos.push({
        codigo: c,
        nombre,
        grupo,
        columnaUsos: COLUMNAS_USO.find((col) => col.distritos.includes(c))?.clave ?? null,
        hojasEdificacion: hojasEdif.filter((h) => h.distritos.includes(base)).map((h) => h.id),
        slideIndice: s.link?.slide ?? null,
        estado: ESTADO,
      });
    }
  }
  const textoCodigo = raw.slides.slice(48, 65).flatMap((sl) => sl.shapes.map((x) => x.text)).join('\n');
  const nombreEnCodigo = (c) => clean(new RegExp('(Distrito[^()\\n,;.]{3,60}?)\\s*\\(' + c + '\\)', 'i').exec(textoCodigo)?.[1] || '').replace(/^DISTRITO (.+)$/, (_, r) => 'Distrito ' + r.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase()));
  const faltantes = [...new Set([...COLUMNAS_USO.flatMap((c) => c.distritos), ...hojasEdif.flatMap((h) => h.planillas), 'PU'])].filter((c) => c !== 'LE' && !distritos.find((d) => d.codigo === c));
  for (const c of faltantes) {
    const nombre = nombreEnCodigo(c);
    const hoja = hojasEdif.find((h) => h.planillas.includes(c));
    distritos.push({ codigo: c, nombre: nombre || `Distrito ${c}`, grupo: c === 'PU' ? 'PARQUE URBANO' : hoja?.grupo.replace(/\s*\(.*$/, '') || null, columnaUsos: COLUMNAS_USO.find((col) => col.distritos.includes(c))?.clave ?? null, hojasEdificacion: hojasEdif.filter((h) => h.distritos.includes(c)).map((h) => h.id), slideIndice: null, estado: ESTADO });
    issue('distritos', c, `No figura en el índice de planillas de edificación (diapositiva 133). ${nombre ? 'La denominación se tomó del texto del Código.' : 'Falta confirmar su denominación.'}`);
  }
  const ART_GRUPO = { C: 10, AE: 11, R: 12, S: 13, I: 14, LE: 15, GE: 16, PU: 17, CC: 18 };
  for (const d of distritos) {
    d.articulo = ART_GRUPO[d.codigo.replace(/\d.*$/, '')] ?? null;
    if (!d.columnaUsos) d.notaUsos = 'Este distrito no figura como columna en las planillas de usos del suelo. Según la introducción a las planillas, sus usos se rigen por disposiciones particulares y requieren evaluación de la Dirección.';
    if (!d.hojasEdificacion.length) issue('distritos', d.codigo, 'No tiene planilla de edificación en la presentación' + (d.codigo === 'PU' ? ' (el Art. 17 remite a una reglamentación particular).' : '.'));
  }
}
write('distritos.json', { fuente: SOURCES.ppsx.id, distritos });

// ───────────────────────────── Texto del Código y anexos
const bloquesDe = (n) => {
  const sl = S(n);
  const cuerpos = sl.shapes.filter((s) => s.text.length > 150 && !/^(INICIO|SIGUIENTE|ANTERIOR)/.test(s.text)).sort((a, b) => a.pos.x - b.pos.x || a.pos.y - b.pos.y);
  return cuerpos.flatMap((s) => s.paragraphs.map((p) => ({ text: p.text.replace(/\t+/g, ' ').replace(/ {2,}/g, ' ').trim(), bold: p.bold, slide: n }))).filter((p) => p.text);
};
const capitulos = [];
const articulos = [];
{
  let cap = null;
  let art = null;
  let esperaTituloCap = false;
  for (let n = 49; n <= 65; n++) {
    for (const p of bloquesDe(n)) {
      const mCap = /^CAP[ÍI]TULO\s+([IVXLC]+)\b/i.exec(p.text);
      const mArt = /^ART[ÍI]CULO\s+(\d+)\s*[º°]?\s*\.?\s*-?\s*(.*)$/i.exec(p.text);
      if (mCap && p.text.length < 40) {
        cap = { numero: mCap[1].toUpperCase(), titulo: '', slide: n };
        capitulos.push(cap);
        esperaTituloCap = true;
        art = null;
        continue;
      }
      if (esperaTituloCap && p.bold && !mArt) {
        cap.titulo = clean(cap.titulo + ' ' + p.text);
        continue;
      }
      esperaTituloCap = false;
      if (mArt && p.bold) {
        const numero = Number(mArt[1]);
        const previo = articulos.find((a) => a.numero === numero);
        if (previo) {
          issue('codigo', `Artículo ${numero}º (diapositiva ${n})`, 'El encabezado del artículo aparece más de una vez; el texto se unió en un único artículo.');
          art = previo;
          art.parrafos.push({ text: p.text, bold: true, slide: n });
        } else {
          art = { numero, titulo: clean(mArt[2]).replace(/[.:]$/, ''), capitulo: cap?.numero ?? null, slideInicio: n, slides: [n], parrafos: [], estado: ESTADO };
          articulos.push(art);
        }
        continue;
      }
      if (art) {
        art.parrafos.push(p);
        if (!art.slides.includes(n)) art.slides.push(n);
      } else if (cap) (cap.preambulo ||= []).push(p);
    }
  }
  // Tablas y gráficos incluidos en las hojas del código
  for (let n = 49; n <= 65; n++) {
    const tablas = S(n).tables.filter((t) => t.rows.length > 1);
    const abierto = [...articulos].reverse().find((a) => a.slides.includes(n));
    if (tablas.length && abierto) {
      (abierto.tablas ||= []).push(...tablas.map((t) => ({ slide: n, grid: gridOf(t) })));
      abierto.revisar = ['Las tablas se ubican por diapositiva: su posición exacta dentro del artículo debe cotejarse con el original.'];
    }
    // Gráficos WMF: los que tienen esquema convertido (scripts/convertir-wmf.ps1) se asocian al artículo
    // que los cita; el resto queda como gráfico pendiente del artículo abierto en esa diapositiva.
    const wmf = [...new Set(S(n).pictures.map((p) => p.media).filter((m) => /\.wmf$/i.test(m || '')))];
    for (const media of wmf) {
      const e = ESQUEMAS_CODIGO[media];
      const destino = e && articulos.find((a) => a.numero === e.articulo);
      if (destino && fs.existsSync(path.join(ROOT, 'data', 'raw', 'media', `${media}.png`))) {
        (destino.esquemas ||= []).push({ slide: n, media, titulo: e.titulo });
        issue('codigo', `diapositiva ${n}`, `Gráfico “${e.titulo}” convertido desde WMF y publicado en el Art. ${e.articulo}.º. Cotejar con el original.`);
      } else {
        issue('codigo', `diapositiva ${n}`, `Gráfico en formato WMF (${media}) que no se puede mostrar en la web sin conversión. Consultar el documento original.`);
        if (abierto) {
          const pendiente = (abierto.graficosPendientes ||= []).find((g) => g.slide === n);
          if (pendiente) pendiente.cantidad++;
          else abierto.graficosPendientes.push({ slide: n, cantidad: 1 });
        }
      }
    }
  }
  const nums = articulos.map((a) => a.numero);
  const max = Math.max(...nums);
  for (let i = 1; i <= max; i++) if (!nums.includes(i)) issue('codigo', `Artículo ${i}º`, 'No se encontró el encabezado del artículo en el texto.', 'error');
}
const anexos = [];
{
  let cur = null;
  for (let n = 66; n <= 68; n++)
    for (const p of bloquesDe(n)) {
      const m = /^ORDENANZA\s+N[º°]\s*([\d.]+\s*\/\s*\d+)/i.exec(p.text);
      if (m && p.bold) {
        cur = { id: 'ord-' + m[1].replace(/[.\s]/g, '').replace('/', '-'), numero: m[1].replace(/[.\s]/g, ''), titulo: p.text, slideInicio: n, parrafos: [], estado: ESTADO };
        anexos.push(cur);
        continue;
      }
      if (cur) cur.parrafos.push(p);
      else (anexos.indice ||= []).push(p.text);
    }
}
const intro = bloquesDe(47);
write('codigo.json', {
  fuente: SOURCES.ppsx.id,
  titulo: 'Código de Planeamiento Urbano',
  norma: 'Ordenanza N.º 2648/98',
  version: 'Texto ordenado a mayo de 2014',
  diapositivas: [47, 68],
  introduccion: intro,
  capitulos,
  articulos,
  anexoIndice: anexos.indice || [],
  anexos,
});

// ───────────────────────────── Cartografía (planos de distritos por cuadrante)
const QUADS = [
  { id: 'NO', nombre: 'Noroeste', overview: 2, sectores: [3, 13] },
  { id: 'NE', nombre: 'Noreste', overview: 14, sectores: [15, 25] },
  { id: 'SE', nombre: 'Sureste', overview: 26, sectores: [27, 37] },
  { id: 'SO', nombre: 'Suroeste', overview: 38, sectores: [39, 46] },
];
const mainPic = (n) => S(n).pictures.filter((p) => p.media !== 'image4.png').sort((a, b) => b.pos.w * b.pos.h - a.pos.w * a.pos.h)[0];
const planos = { fuente: SOURCES.ppsx.id, general: { media: 'image1.png', slide: 1, titulo: 'Cuadrantes de la ciudad' }, cuadrantes: [] };
for (const q of QUADS) {
  const pic = mainPic(q.overview);
  const zonas = S(q.overview).shapes.filter((s) => s.link?.slide && !s.text && s.link.slide >= q.sectores[0] && s.link.slide <= q.sectores[1]);
  const sectores = [];
  for (let n = q.sectores[0]; n <= q.sectores[1]; n++) {
    const p = mainPic(n);
    const z = zonas.find((s) => s.link.slide === n);
    if (!z) issue('cartografia', `cuadrante ${q.id}, diapositiva ${n}`, 'El plano de sector no tiene una zona activa que lo enlace desde el plano del cuadrante.');
    sectores.push({
      slide: n,
      media: p.media,
      recorte: p.crop,
      // posición de la zona activa relativa a la imagen del cuadrante (0..1)
      zona: z ? { x: (z.pos.x - pic.pos.x) / pic.pos.w, y: (z.pos.y - pic.pos.y) / pic.pos.h, w: z.pos.w / pic.pos.w, h: z.pos.h / pic.pos.h } : null,
    });
  }
  planos.cuadrantes.push({ id: q.id, nombre: q.nombre, slide: q.overview, media: pic.media, sectores });
}
{
  const parque = S(1).shapes.find((s) => /Parque 9/.test(s.text));
  if (parque && !parque.link?.slide) issue('cartografia', 'Parque 9 de Julio (diapositiva 1)', 'El menú principal rotula “Parque 9 de Julio” sobre el plano de cuadrantes, pero el rótulo no enlaza a ninguna diapositiva propia: la presentación no incluye una lámina específica del parque.');
}
issue('cartografia', 'planos de distritos', 'Los planos de distritos son imágenes (PNG) sin coordenadas geográficas. Se publican en un visor de planos con coordenadas locales; no se superponen sobre un mapa georreferenciado.');
write('planos.json', planos);

// ───────────────────────────── Circular N.º 01
{
  const zip = await JSZip.loadAsync(fs.readFileSync(SOURCES.docx.path));
  const ps = parseDocxParagraphs(await zip.file('word/document.xml').async('string'));
  const items = ps.filter((p) => p.list).map((p) => p.text);
  const contacto = items.find((t) => /Consultas al Tel/i.test(t)) || '';
  const reqs = items.filter((t) => t !== contacto);
  const condicional = (t) => /^(En caso|Si )/i.test(t);
  const circular = {
    fuente: SOURCES.docx.id,
    encabezado: ps.filter((p) => !p.list).map((p) => p.text),
    numero: /CIRCULAR\s+N[°º]\s*(\d+)/i.exec(ps.map((p) => p.text).join(' '))?.[1] ?? null,
    titulo: ps.find((p) => /^DOCUMENTACION A PRESENTAR/i.test(p.text))?.text ?? null,
    requisitosGenerales: reqs.filter((t) => !condicional(t)),
    requisitosCondicionales: reqs.filter(condicional),
    contacto: {
      textoOriginal: contacto,
      telefono: /Tel[ée]fono\s*N°?:?\s*([\d-]+)/i.exec(contacto)?.[1] ?? null,
      email: /[\w.+-]+@[\w-]+\.[\w.]+/.exec(contacto)?.[0] ?? null,
    },
    autoridadDestinataria: /dirigida a la (.+?)\.\s*Consignar/i.exec(reqs[0] || '')?.[1] ?? null,
    estado: ESTADO,
  };
  if (reqs.length !== 12) issue('circular', 'Circular N.º 01', `Se leyeron ${reqs.length} requisitos (se esperaban 7 generales y 5 condicionales).`, 'error');
  issue('circular', 'Circular N.º 01', 'El documento no tiene fecha de emisión. Falta confirmar su vigencia.');
  issue('circular', 'Circular N.º 01', 'La circular nombra a la autoridad destinataria de la nota. El nombre se deja configurable desde administración para cuando cambie.');
  issue('circular', 'Circular N.º 01', 'El teléfono figura como “4-242140”, sin característica. Falta confirmar el número completo.');
  write('circular.json', circular);
  const logo = zip.file('word/media/image1.png');
  if (logo) {
    fs.mkdirSync(path.join(ROOT, 'public', 'brand'), { recursive: true });
    fs.writeFileSync(path.join(ROOT, 'public', 'brand', 'logo-smt.png'), await logo.async('nodebuffer'));
  }
}

// ───────────────────────────── Plano base (PDF)
issue('cartografia', 'Plano base octubre 2023 (PDF)', 'PDF de una lámina (36×48 pulgadas) ploteado desde AutoCAD con 29 capas. Contiene dibujo vectorial pero ninguna georreferencia (sin sistema de coordenadas ni puntos de control): no se puede ubicar sobre un mapa sin datos adicionales.');
issue('cartografia', 'Plano base octubre 2023 (PDF)', 'El nombre del archivo indica octubre de 2023 y los metadatos indican que se ploteó el 29/05/2025. Falta confirmar la fecha de vigencia de la cartografía.');
issue('general', 'vigencia', 'La presentación se identifica como “2017” y contiene el texto ordenado a mayo de 2014. No se verificó si existen ordenanzas posteriores: todo el contenido se publica como “pendiente de validación”.');
issue('general', 'atención presencial', 'Dirección exacta, horarios y coordenadas de la oficina no figuran en ningún documento entregado. Quedan como “pendiente de confirmación” y se cargan desde administración.');

// ───────────────────────────── Páginas de cada documento (texto literal por diapositiva / página)
// Sirve para document_pages: buscar y citar "diapositiva N" sin volver a abrir el original.
// Se copia el texto tal cual; sólo se quitan los botones de navegación de la presentación.
{
  const NAVEGACION = /^(INICIO|SIGUIENTE|ANTERIOR|VOLVER|NO|NE|SE|SO)$/i;
  const esNavegacion = (s) => {
    const t = clean(s.text);
    return !t || NAVEGACION.test(t) || (s.link?.slide && t.length <= 60);
  };
  const seccionDe = (n) => SECCIONES.find((s) => n >= s.desde && n <= s.hasta)?.id ?? null;
  const planoPublico = (media) => {
    const base = media?.replace(/\.[a-z]+$/i, '');
    if (!base) return null;
    for (const carpeta of ['planos', 'esquemas']) if (fs.existsSync(path.join(ROOT, 'public', carpeta, `${base}.webp`))) return `/${carpeta}/${base}.webp`;
    return null;
  };
  const paginas = [];
  for (const s of raw.slides) {
    const formas = s.shapes.filter((f) => !esNavegacion(f));
    const titulo = clean(formas.find((f) => f.paragraphs?.[0]?.bold && clean(f.text).length <= 120)?.text) || null;
    const bloques = formas.map((f) => f.text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim());
    for (const t of s.tables) bloques.push(t.rows.map((r) => r.map((c) => clean(c.t)).join(' | ')).filter((l) => l.replace(/[\s|]/g, '')).join('\n'));
    const imagen = [...s.pictures].filter((p) => p.media !== 'image4.png').sort((a, b) => b.pos.w * b.pos.h - a.pos.w * a.pos.h)[0];
    paginas.push({
      documento: SOURCES.ppsx.id, numero: s.n, tipo: 'diapositiva', seccion: seccionDe(s.n), titulo,
      texto: bloques.filter(Boolean).join('\n\n') || null, imagen: planoPublico(imagen?.media),
    });
  }
  const zip = await JSZip.loadAsync(fs.readFileSync(SOURCES.docx.path));
  const parrafos = parseDocxParagraphs(await zip.file('word/document.xml').async('string'));
  paginas.push({ documento: SOURCES.docx.id, numero: 1, tipo: 'pagina', seccion: 'circular', titulo: SOURCES.docx.title, texto: parrafos.map((p) => (p.list ? `• ${p.text}` : p.text)).join('\n'), imagen: null });
  paginas.push({ documento: SOURCES.pdf.id, numero: 1, tipo: 'pagina', seccion: 'plano-base', titulo: SOURCES.pdf.title, texto: null, imagen: '/planos/plano-base-2023.webp' });
  write('paginas.json', paginas);
}

// ───────────────────────────── Inventario e informe
const inventario = {
  generado: new Date().toISOString().slice(0, 10),
  documentos: Object.values(SOURCES).map((s) => ({ id: s.id, archivo: s.file, titulo: s.title, version: s.version, bytes: fs.statSync(s.path).size })),
  secciones: SECCIONES,
  totales: {
    diapositivas: raw.slides.length,
    tablas: raw.slides.reduce((a, s) => a + s.tables.length, 0),
    calles: calles.length,
    hojasUsos: hojasUsos.length,
    actividades: actividades.length,
    categoriasUsos: categorias.length,
    hojasEdificacion: hojasEdif.length,
    distritos: distritos.length,
    capitulos: capitulos.length,
    articulos: articulos.length,
    ordenanzasAnexas: anexos.length,
    planosCuadrante: planos.cuadrantes.length,
    planosSector: planos.cuadrantes.reduce((a, q) => a + q.sectores.length, 0),
    inconsistencias: issues.length,
  },
};
write('inventario.json', inventario);
write('inconsistencias.json', issues);

const porModulo = Object.groupBy(issues, (i) => i.modulo);
const md = [
  '# Informe de digitalización e inconsistencias',
  '',
  `Generado automáticamente por \`scripts/build-data.mjs\` el ${inventario.generado}. No editar a mano: volver a correr \`npm run datos\`.`,
  '',
  '## Inventario',
  '',
  '| Documento | Archivo | Versión |',
  '|---|---|---|',
  ...inventario.documentos.map((d) => `| ${d.titulo} | \`${d.archivo}\` | ${d.version} |`),
  '',
  '| Sección del PPSX | Diapositivas |',
  '|---|---|',
  ...SECCIONES.map((s) => `| ${s.titulo} | ${s.desde}${s.hasta !== s.desde ? '–' + s.hasta : ''} |`),
  '',
  '| Dato extraído | Cantidad |',
  '|---|---|',
  ...Object.entries(inventario.totales).map(([k, v]) => `| ${k} | ${v} |`),
  '',
  '## Inconsistencias y datos pendientes de revisión',
  '',
  ...Object.entries(porModulo).flatMap(([m, list]) => {
    const rep = list.length > 60 ? list.slice(0, 60) : list;
    return [`### ${m} (${list.length})`, '', ...rep.map((i) => `- **${i.ref}** — ${i.detalle}${i.nivel === 'error' ? ' _(error)_' : ''}`), ...(list.length > 60 ? [`- … y ${list.length - 60} más en \`data/extracted/inconsistencias.json\`.`] : []), ''];
  }),
].join('\n');
fs.writeFileSync(path.join(ROOT, 'docs', 'informe-digitalizacion.md'), md);
console.log(JSON.stringify(inventario.totales, null, 1));
