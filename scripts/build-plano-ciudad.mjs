// Plano de la ciudad en un solo visor: el plano base de octubre de 2023 (PDF de AutoCAD) en
// mosaicos para acercar hasta leer calles y numeración, y el índice de sus rótulos.
//
//   node scripts/build-plano-ciudad.mjs
//
// Salidas:
//   public/planos/ciudad/{z}/{y}/{x}.webp   mosaicos de 256 px (nivel 0 = ciudad entera)
//   public/planos/ciudad/rotulos.json       calles, números de altura y códigos de distrito con su
//                                           posición en el plano (píxeles del nivel más cercano)
//   data/extracted/plano-ciudad.json        tamaño y niveles del plano
//
// Los rótulos salen de las anotaciones que AutoCAD guarda en el PDF con el texto de cada
// rótulo («AutoCAD SHX Text»): no se reconoce texto en la imagen ni se estima nada. Las
// posiciones son del plano, no coordenadas geográficas (el PDF no está georreferenciado).
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT, SOURCES } from './lib/sources.mjs';

const ESCALA = 5; // puntos del PDF → píxeles del nivel más cercano
const FRANJA = 1024;
const salida = path.join(ROOT, 'public', 'planos', 'ciudad');

const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
const { createCanvas } = await import('@napi-rs/canvas');
const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(SOURCES.pdf.path)), useSystemFonts: true }).promise;
const page = await doc.getPage(1);
const base = page.getViewport({ scale: 1 });
const W = Math.ceil(base.width * ESCALA);
const H = Math.ceil(base.height * ESCALA);

// 1. Rótulos
const anotaciones = await page.getAnnotations();
const aPixel = ([x1, y1, x2, y2]) => [Math.round(((x1 + x2) / 2) * ESCALA), Math.round((base.height - (y1 + y2) / 2) * ESCALA)];
const CODIGO = /^(R1|R2a|R2b|R3a|R3b|R4a|R4b|C1a|C1b|C2|C3|C4a|C4b|AE\d|GE|PU|S\d[ab]?|S3A|I\d|CC)$/i;
const calles = {};
const numeros = [];
const codigos = {};
const vistos = new Set();
for (const a of anotaciones) {
  if (a.titleObj?.str !== 'AutoCAD SHX Text') continue;
  const texto = (a.contentsObj?.str ?? '').replace(/\s+/g, ' ').trim();
  if (!texto) continue;
  const [x, y] = aPixel(a.rect);
  const clave = `${texto}|${Math.round(x / 10)}|${Math.round(y / 10)}`; // cada rótulo viene repetido
  if (vistos.has(clave)) continue;
  vistos.add(clave);
  if (/^\d+$/.test(texto)) numeros.push([Number(texto), x, y]);
  else if (CODIGO.test(texto)) (codigos[texto] ??= []).push([x, y]);
  else (calles[texto] ??= []).push([x, y]);
}
fs.mkdirSync(salida, { recursive: true });
fs.writeFileSync(path.join(salida, 'rotulos.json'), JSON.stringify({ w: W, h: H, calles, numeros, codigos }));
console.log('rótulos:', Object.keys(calles).length, 'calles ·', numeros.length, 'números ·', Object.values(codigos).flat().length, 'códigos');

// 2. Imagen completa, por franjas (el lienzo entero no entra en memoria de una vez)
const crudo = Buffer.alloc(W * H * 3);
for (let y0 = 0; y0 < H; y0 += FRANJA) {
  const alto = Math.min(FRANJA, H - y0);
  const canvas = createCanvas(W, alto);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, alto);
  await page.render({ canvasContext: ctx, viewport: page.getViewport({ scale: ESCALA, offsetY: -y0 }), canvas }).promise;
  const rgba = ctx.getImageData(0, 0, W, alto).data;
  for (let i = 0, j = y0 * W * 3; i < rgba.length; i += 4, j += 3) {
    crudo[j] = rgba[i];
    crudo[j + 1] = rgba[i + 1];
    crudo[j + 2] = rgba[i + 2];
  }
  process.stdout.write(`franja ${y0 / FRANJA + 1}/${Math.ceil(H / FRANJA)}\r`);
}

// 3. Mosaicos (google: {z}/{y}/{x}, nivel 0 = todo en una pieza). También los blancos: si faltan, el visor pide
//    archivos que no existen y la consola se llena de 404.
for (const d of fs.readdirSync(salida)) if (/^\d+$/.test(d)) fs.rmSync(path.join(salida, d), { recursive: true });
await sharp(crudo, { raw: { width: W, height: H, channels: 3 }, limitInputPixels: false })
  .webp({ quality: 78, effort: 4 })
  .tile({ size: 256, layout: 'google', background: '#ffffff', skipBlanks: -1 })
  .toFile(path.join(salida, 'tmp'));
for (const d of fs.readdirSync(path.join(salida, 'tmp'))) fs.renameSync(path.join(salida, 'tmp', d), path.join(salida, d));
fs.rmSync(path.join(salida, 'tmp'), { recursive: true });
fs.rmSync(path.join(salida, 'vips-properties.xml'), { force: true });
const niveles = fs.readdirSync(salida).filter((d) => /^\d+$/.test(d)).map(Number);
const zMax = Math.max(...niveles);
fs.writeFileSync(path.join(ROOT, 'data', 'extracted', 'plano-ciudad.json'), JSON.stringify({ w: W, h: H, zMax, mosaico: 256, escala: ESCALA, fuente: SOURCES.pdf.file }, null, 2) + '\n');
console.log('\nplano', W, 'x', H, '· niveles 0 a', zMax);
