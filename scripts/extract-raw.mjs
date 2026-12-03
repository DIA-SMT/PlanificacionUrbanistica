// Paso 1 de la digitalización: PPSX → data/raw/slides.json (estructura fiel, sin interpretar).
// Uso: node scripts/extract-raw.mjs
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { parseRels, parseSlide } from './lib/ooxml.mjs';
import { SOURCES, ROOT } from './lib/sources.mjs';

const zip = await JSZip.loadAsync(fs.readFileSync(SOURCES.ppsx.path));
const read = async (p) => (zip.file(p) ? zip.file(p).async('string') : '');

const pres = await read('ppt/presentation.xml');
const presRels = parseRels(await read('ppt/_rels/presentation.xml.rels'));
const order = [...pres.matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].map((m) => presRels[m[1]].target);
const size = /<p:sldSz cx="(\d+)" cy="(\d+)"/.exec(pres);

const slides = [];
for (let i = 0; i < order.length; i++) {
  const file = order[i].split('/').pop();
  const rels = parseRels(await read(`ppt/slides/_rels/${file}.rels`));
  const parsed = parseSlide(await read(`ppt/${order[i]}`), rels);
  const toSlide = (t) => (t && /slide\d+\.xml$/.test(t) ? order.indexOf('slides/' + t.split('/').pop()) + 1 : null);
  for (const s of [...parsed.shapes, ...parsed.pictures]) {
    if (s.link) s.link = { action: s.link.action, slide: toSlide(s.link.target), url: /^https?:/.test(s.link.target || '') ? s.link.target : undefined };
  }
  slides.push({ n: i + 1, file, ...parsed });
}

const outDir = path.join(ROOT, 'data', 'raw');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'slides.json'), JSON.stringify({ source: SOURCES.ppsx.file, slideSize: { w: +size[1], h: +size[2] }, slides }));

// Imágenes embebidas (planos, logos) → data/raw/media
const mediaDir = path.join(outDir, 'media');
fs.mkdirSync(mediaDir, { recursive: true });
for (const f of Object.keys(zip.files).filter((f) => f.startsWith('ppt/media/'))) {
  fs.writeFileSync(path.join(mediaDir, path.basename(f)), await zip.file(f).async('nodebuffer'));
}
console.log(`slides: ${slides.length} · tablas: ${slides.reduce((a, s) => a + s.tables.length, 0)} · media: ${fs.readdirSync(mediaDir).length}`);
