// Paso 3: imágenes de planos → public/planos (WebP) y render del plano base PDF.
// Uso: node scripts/build-media.mjs [--sin-pdf]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { SOURCES, ROOT } from './lib/sources.mjs';

const planos = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/extracted/planos.json'), 'utf8'));
const src = path.join(ROOT, 'data/raw/media');
const out = path.join(ROOT, 'public/planos');
fs.mkdirSync(out, { recursive: true });
const medios = new Set([planos.general.media, ...planos.cuadrantes.flatMap((q) => [q.media, ...q.sectores.map((s) => s.media)])]);
const dimensiones = {};
for (const m of medios) {
  const name = m.replace(/\.png$/, '');
  const img = sharp(path.join(src, m), { limitInputPixels: false });
  const meta = await img.metadata();
  dimensiones[m] = { archivo: `${name}.webp`, w: meta.width, h: meta.height };
  await img.webp({ quality: 80, effort: 5 }).toFile(path.join(out, `${name}.webp`));
  await sharp(path.join(src, m)).resize({ width: 640 }).webp({ quality: 70 }).toFile(path.join(out, `${name}-mini.webp`));
}

if (!process.argv.includes('--sin-pdf')) {
  try {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const { createCanvas } = await import('@napi-rs/canvas');
    const data = new Uint8Array(fs.readFileSync(SOURCES.pdf.path));
    const doc = await getDocument({ data, useSystemFonts: true }).promise;
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: 2 });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const png = canvas.toBuffer('image/png');
    await sharp(png, { limitInputPixels: false }).webp({ quality: 82, effort: 5 }).toFile(path.join(out, 'plano-base-2023.webp'));
    await sharp(png, { limitInputPixels: false }).resize({ width: 640 }).webp({ quality: 70 }).toFile(path.join(out, 'plano-base-2023-mini.webp'));
    const oc = await doc.getOptionalContentConfig();
    const capas = oc ? [...oc].map(([, g]) => g.name).filter(Boolean) : [];
    dimensiones['plano-base-2023'] = { archivo: 'plano-base-2023.webp', w: canvas.width, h: canvas.height, capasPdf: capas, paginas: doc.numPages };
    console.log('PDF renderizado', canvas.width, 'x', canvas.height, '· capas:', capas.length);
  } catch (e) {
    console.warn('No se pudo renderizar el PDF:', e.message);
    dimensiones['plano-base-2023'] = { archivo: null, error: String(e.message) };
  }
}
fs.writeFileSync(path.join(ROOT, 'data/extracted/medios.json'), JSON.stringify(dimensiones, null, 1));
console.log('imágenes:', Object.keys(dimensiones).length);
