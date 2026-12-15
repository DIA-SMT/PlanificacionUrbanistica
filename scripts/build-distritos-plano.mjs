// Distritos del plano de la ciudad: qué zona del plano base 2023 es de qué distrito, para pintarlas
// de colores y saber qué distrito se tocó.
//
//   node scripts/build-distritos-plano.mjs      (después de build-plano-ciudad.mjs)
//
// Cómo: se dibujan sólo las líneas de distrito del PDF (capas «7-CODIGO-POLIGONO», «LINEA
// DISTRITO» y el límite de la ciudad), se separan las zonas cerradas que forman y cada zona toma
// el código de distrito rotulado adentro (los rótulos son las anotaciones del PDF, ver
// build-plano-ciudad.mjs). Una zona sin rótulo queda sin color. Si una zona tiene rótulos de
// distritos distintos (el dibujo tiene un corte y dos distritos se tocan), cada punto toma el rótulo
// más cercano sin cruzar líneas, y esa parte se marca como «límite aproximado».
//
// Salidas:
//   public/planos/ciudad/distritos/{z}/{y}/{x}.png   mosaicos de colores (transparentes fuera)
//   data/extracted/distritos-plano.json              color de cada código y resumen
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT, SOURCES } from './lib/sources.mjs';

const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'extracted', 'plano-ciudad.json'), 'utf8'));
const rotulos = JSON.parse(fs.readFileSync(path.join(ROOT, 'public', 'planos', 'ciudad', 'rotulos.json'), 'utf8'));
const distritos = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'extracted', 'distritos.json'), 'utf8'));
const listaDistritos = Array.isArray(distritos) ? distritos : distritos.distritos;

// Mitad de resolución del plano: los mosaicos de colores quedan alineados con los del plano un nivel abajo.
const ESCALA = meta.escala / 2;
const CAPAS = ['7-CODIGO-POLIGONO', 'LINEA DISTRITO', '1-Límites'];
const salida = path.join(ROOT, 'public', 'planos', 'ciudad', 'distritos');

const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
const { createCanvas } = await import('@napi-rs/canvas');
const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(SOURCES.pdf.path)), useSystemFonts: true }).promise;
const page = await doc.getPage(1);
const oc = await doc.getOptionalContentConfig();
for (const [id, g] of oc) oc.setVisibility(id, CAPAS.includes(g.name));
const W = Math.round(meta.w / 2);
const H = Math.round(meta.h / 2);

// 1. Paredes: todo lo que no es blanco en las capas de distrito.
const pared = new Uint8Array(W * H);
const FRANJA = 1024;
for (let y0 = 0; y0 < H; y0 += FRANJA) {
  const alto = Math.min(FRANJA, H - y0);
  const canvas = createCanvas(W, alto);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, alto);
  await page.render({ canvasContext: ctx, viewport: page.getViewport({ scale: ESCALA, offsetY: -y0 }), canvas, optionalContentConfigPromise: Promise.resolve(oc) }).promise;
  const d = ctx.getImageData(0, 0, W, alto).data;
  for (let i = 0, j = y0 * W; i < d.length; i += 4, j++) if (Math.min(d[i], d[i + 1], d[i + 2]) < 215) pared[j] = 1;
}
// Se engrosan un píxel para cerrar cortes mínimos del dibujo.
const gruesa = pared.slice();
for (let y = 1; y < H - 1; y++)
  for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (pared[i] && !pared[i - 1]) gruesa[i - 1] = 1;
    if (pared[i] && !pared[i + 1]) gruesa[i + 1] = 1;
    if (pared[i] && !pared[i - W]) gruesa[i - W] = 1;
    if (pared[i] && !pared[i + W]) gruesa[i + W] = 1;
  }

// 2. Zonas: relleno desde cada rótulo de código.
const zona = new Int32Array(W * H); // 0 = sin zona
const zonas = [null]; // { codigos: Set, borde: bool, pixeles }
const pila = new Int32Array(W * H);
function rellenar(inicio, id) {
  let tope = 0;
  pila[tope++] = inicio;
  zona[inicio] = id;
  let n = 0;
  let borde = false;
  while (tope) {
    const i = pila[--tope];
    n++;
    const x = i % W;
    const y = (i - x) / W;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) borde = true;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (j < 0 || gruesa[j] || zona[j]) continue;
      zona[j] = id;
      pila[tope++] = j;
    }
  }
  return { n, borde };
}
const normal = new Map(listaDistritos.map((d) => [d.codigo.toLowerCase(), d.codigo]));
let sinLugar = 0;
for (const [texto, puntos] of Object.entries(rotulos.codigos)) {
  const codigo = normal.get(texto.toLowerCase());
  if (!codigo) continue;
  for (const [px, py] of puntos) {
    const cx = Math.round(px / 2);
    const cy = Math.round(py / 2);
    // El rótulo puede caer sobre una línea: se busca el blanco más cercano.
    let semilla = -1;
    for (let r = 0; r <= 8 && semilla < 0; r++)
      for (let dy = -r; dy <= r && semilla < 0; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          if (!gruesa[y * W + x]) { semilla = y * W + x; break; }
        }
    if (semilla < 0) { sinLugar++; continue; }
    if (!zona[semilla]) {
      const id = zonas.length;
      const { n, borde } = rellenar(semilla, id);
      zonas.push({ codigos: new Set(), borde, pixeles: n });
    }
    zonas[zona[semilla]].codigos.add(codigo);
    (zonas[zona[semilla]].semillas ??= []).push([semilla, codigo]);
  }
}

// 3. Código de cada zona: uno solo y que no sea el exterior.
const codigoDeZona = zonas.map((z) => (z && !z.borde && z.codigos.size === 1 ? [...z.codigos][0] : null));
const conflictos = zonas.filter((z) => z && !z.borde && z.codigos.size > 1).map((z) => [...z.codigos].join('/'));
const exteriores = zonas.filter((z) => z?.borde).length;
// En las zonas con rótulos distintos, el rótulo más cercano dentro de la zona (relleno simultáneo).
const indiceCodigo = new Map(listaDistritos.map((d, i) => [d.codigo, i + 1]));
const repartido = new Uint8Array(W * H); // índice de código + 1 en zonas con conflicto
zonas.forEach((z, id) => {
  if (!z || z.borde || z.codigos.size < 2) return;
  let cola = [];
  for (const [p, c] of z.semillas) if (!repartido[p]) { repartido[p] = indiceCodigo.get(c); cola.push(p); }
  while (cola.length) {
    const siguiente = [];
    for (const i of cola) {
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= W * H || zona[j] !== id || repartido[j]) continue;
        repartido[j] = repartido[i];
        siguiente.push(j);
      }
    }
    cola = siguiente;
  }
});

// 4. Colores: un tono por grupo de distritos y una variante por código.
// Colores claros, como en los planos de zonificación (residencial amarillo, comercial rojo,
// parques verde): el visor los mezcla en «multiply», así las calles y los textos quedan nítidos.
const TONOS = {
  'RESIDENCIALES EXCLUSIVOS': [255, 224, 102],
  'RESIDENCIALES MIXTOS': [255, 179, 102],
  'DE SERVICIOS': [200, 162, 255],
  COMERCIALES: [255, 128, 128],
  'AREAS ESPECIALES': [102, 217, 232],
  'LOCALIZACIONES ESPECIALES': [99, 230, 190],
  INDUSTRIAL: [201, 162, 126],
  'CORREDOR COSTANERO': [116, 192, 252],
  'GRANDES EQUIPAMIENTOS': [206, 212, 218],
  'PARQUE URBANO': [140, 233, 154],
};
const colores = {};
const porGrupo = {};
for (const d of listaDistritos) (porGrupo[d.grupo === 'RESIDENCIAL EXCLUSIVO' ? 'RESIDENCIALES EXCLUSIVOS' : d.grupo] ??= []).push(d.codigo);
for (const [grupo, codigos] of Object.entries(porGrupo)) {
  const base = TONOS[grupo] ?? [120, 120, 120];
  codigos.forEach((c, i) => {
    const f = codigos.length > 1 ? 1 - (0.2 * i) / (codigos.length - 1) : 1; // del más claro al más oscuro del grupo
    colores[c] = '#' + base.map((v) => Math.max(0, Math.min(255, Math.round(v * f))).toString(16).padStart(2, '0')).join('');
  });
}
// R2b es el distrito más extenso: un durazno claro, para que el plano no quede oscuro.
colores.R2b = "#ffd09e";
// Cada código con un color exacto distinto (el visor identifica el distrito por el color del mosaico),
// y una variante casi igual para las partes de límite aproximado.
const usados = new Set();
const aproximados = {};
const unico = (v) => {
  while (usados.has(v)) v += 1;
  usados.add(v);
  return '#' + v.toString(16).padStart(6, '0');
};
for (const c of Object.keys(colores)) colores[c] = unico(parseInt(colores[c].slice(1), 16));
for (const c of Object.keys(colores)) aproximados[c] = unico(parseInt(colores[c].slice(1), 16) + 2);

// 5. Imagen de colores (transparente donde no hay distrito identificado) y mosaicos.
const rgba = Buffer.alloc(W * H * 4);
const aRgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const rgbDe = Object.fromEntries(Object.entries(colores).map(([c, h]) => [c, aRgb(h)]));
const rgbAprox = Object.fromEntries(Object.entries(aproximados).map(([c, h]) => [c, aRgb(h)]));
for (let i = 0; i < W * H; i++) {
  const c = codigoDeZona[zona[i]] ?? (repartido[i] ? listaDistritos[repartido[i] - 1].codigo : null);
  if (!c) continue;
  const [r, g, b] = codigoDeZona[zona[i]] ? rgbDe[c] : rgbAprox[c];
  rgba[i * 4] = r;
  rgba[i * 4 + 1] = g;
  rgba[i * 4 + 2] = b;
  rgba[i * 4 + 3] = 255;
}
// Las líneas de distrito quedan sin color (blanco al mezclar): se cubren con el color vecino, unos
// píxeles, para que no haya halos. El color sigue siendo exacto (se copia, no se mezcla).
for (let paso = 0; paso < 3; paso++) {
  const copia = Buffer.from(rgba);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (copia[i * 4 + 3] || !gruesa[i]) continue;
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (!copia[j * 4 + 3]) continue;
        copia.copy(rgba, i * 4, j * 4, j * 4 + 4);
        break;
      }
    }
}
fs.rmSync(salida, { recursive: true, force: true });
await sharp(rgba, { raw: { width: W, height: H, channels: 4 }, limitInputPixels: false })
  .png({ palette: true, colours: 128, dither: 0, compressionLevel: 9 })
  .tile({ size: 256, layout: 'google', background: { r: 0, g: 0, b: 0, alpha: 0 }, skipBlanks: -1 })
  .toFile(path.join(salida, 'tmp'));
for (const d of fs.readdirSync(path.join(salida, 'tmp'))) fs.renameSync(path.join(salida, 'tmp', d), path.join(salida, d));
fs.rmSync(path.join(salida, 'tmp'), { recursive: true });
fs.rmSync(path.join(salida, 'vips-properties.xml'), { force: true });
const zMax = Math.max(...fs.readdirSync(salida).filter((d) => /^\d+$/.test(d)).map(Number));

const identificadas = codigoDeZona.filter(Boolean).length;
const resumen = { zMax, escala: ESCALA, colores, aproximados, zonas: { identificadas, conflictos: conflictos.length, exteriores }, capas: CAPAS };
fs.writeFileSync(path.join(ROOT, 'data', 'extracted', 'distritos-plano.json'), JSON.stringify(resumen, null, 1) + '\n');
console.log('zonas con distrito:', identificadas, '· con rótulos distintos (repartidas por cercanía):', conflictos.length, conflictos.slice(0, 15).join(' '), '· exteriores:', exteriores, '· rótulos sin lugar:', sinLugar, '· niveles 0 a', zMax);
