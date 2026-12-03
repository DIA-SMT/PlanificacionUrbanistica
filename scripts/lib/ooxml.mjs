// Utilidades mínimas para leer Open XML (PPTX/PPSX/DOCX) sin dependencias de DOM.
// Se trabaja con expresiones regulares sobre el XML porque la estructura de
// DrawingML es regular y así el importador corre en cualquier Node >= 20.

export const decodeXml = (s) =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');

/** Párrafos DrawingML (<a:p>) → [{ text, bold, level }] */
export function parseParagraphs(xml) {
  const out = [];
  for (const p of xml.matchAll(/<a:p>([\s\S]*?)<\/a:p>|<a:p\/>/g)) {
    const body = p[1] || '';
    let text = '';
    let runs = 0;
    let boldRuns = 0;
    for (const m of body.matchAll(/<a:r>([\s\S]*?)<\/a:r>|<a:br\b[^>]*\/>|<a:br>[\s\S]*?<\/a:br>|<a:fld\b[\s\S]*?<\/a:fld>/g)) {
      if (m[0].startsWith('<a:br')) {
        text += '\n';
        continue;
      }
      const t = [...m[0].matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((x) => decodeXml(x[1])).join('');
      if (!t) continue;
      text += t;
      if (t.trim()) {
        runs++;
        if (/<a:rPr\b[^>]*\bb="1"/.test(m[0])) boldRuns++;
      }
    }
    const lvl = /<a:pPr\b[^>]*\blvl="(\d+)"/.exec(body);
    out.push({ text: text.replace(/\u000b/g, '\n'), bold: runs > 0 && boldRuns === runs, level: lvl ? Number(lvl[1]) : 0 });
  }
  return out;
}

export const paragraphsToText = (ps) =>
  ps
    .map((p) => p.text)
    .join('\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim();

const xfrm = (xml) => {
  const off = /<a:off x="(-?\d+)" y="(-?\d+)"\/>/.exec(xml);
  const ext = /<a:ext cx="(-?\d+)" cy="(-?\d+)"\/>/.exec(xml);
  return off ? { x: +off[1], y: +off[2], w: ext ? +ext[1] : 0, h: ext ? +ext[2] : 0 } : null;
};

/** Tabla DrawingML (<a:tbl>) → { cols, rows: [[{ t, b?, cs?, rs?, m? }]] } */
export function parseTable(tblXml) {
  const cols = [...tblXml.matchAll(/<a:gridCol w="(\d+)"/g)].map((m) => +m[1]);
  const rows = [];
  for (const tr of tblXml.matchAll(/<a:tr\b[^>]*>([\s\S]*?)<\/a:tr>/g)) {
    const row = [];
    for (const c of tr[1].matchAll(/<a:tc\b([^>]*?)(?:\/>|>([\s\S]*?)<\/a:tc>)/g)) {
      const attrs = c[1] || '';
      const cell = { t: '' };
      if (/hMerge="1"/.test(attrs)) cell.m = 'h';
      else if (/vMerge="1"/.test(attrs)) cell.m = 'v';
      const ps = parseParagraphs(c[2] || '');
      cell.t = paragraphsToText(ps).replace(/\s*\n\s*/g, '\n');
      if (ps.some((p) => p.bold)) cell.b = true;
      const gs = /gridSpan="(\d+)"/.exec(attrs);
      const rs = /rowSpan="(\d+)"/.exec(attrs);
      if (gs) cell.cs = +gs[1];
      if (rs) cell.rs = +rs[1];
      row.push(cell);
    }
    rows.push(row);
  }
  return { cols, rows };
}

/** Relaciones (*.rels) → { rId: { target, type } } */
export function parseRels(xml) {
  const map = {};
  for (const m of (xml || '').matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(m[0])?.[1];
    const target = /\bTarget="([^"]+)"/.exec(m[0])?.[1];
    const type = /\bType="([^"]+)"/.exec(m[0])?.[1]?.split('/').pop();
    if (id) map[id] = { target: decodeXml(target || ''), type };
  }
  return map;
}

/**
 * Diapositiva → { shapes, tables, pictures }.
 * shapes: cajas de texto y zonas activas con su posición (EMU) e hipervínculo.
 */
export function parseSlide(xml, rels) {
  const shapes = [];
  const tables = [];
  const pictures = [];
  const linkOf = (chunk) => {
    const h = /<a:hlinkClick\b[^>]*r:id="([^"]*)"[^>]*>/.exec(chunk);
    if (!h) return null;
    const action = /action="([^"]*)"/.exec(h[0])?.[1] || '';
    const rel = rels[h[1]];
    return { action, target: rel?.target || null };
  };
  for (const gf of xml.matchAll(/<p:graphicFrame>([\s\S]*?)<\/p:graphicFrame>/g)) {
    const tbl = /<a:tbl>([\s\S]*?)<\/a:tbl>/.exec(gf[1]);
    if (tbl) tables.push({ pos: xfrm(gf[1]), ...parseTable(tbl[1]) });
  }
  const rest = xml.replace(/<p:graphicFrame>[\s\S]*?<\/p:graphicFrame>/g, '');
  for (const sp of rest.matchAll(/<p:sp>([\s\S]*?)<\/p:sp>/g)) {
    const paragraphs = parseParagraphs(/<p:txBody>([\s\S]*?)<\/p:txBody>/.exec(sp[1])?.[1] || '');
    const text = paragraphsToText(paragraphs);
    const link = linkOf(sp[1]);
    if (!text && !link) continue;
    const name = /<p:cNvPr\b[^>]*\bname="([^"]*)"/.exec(sp[1])?.[1];
    shapes.push({ name: name ? decodeXml(name) : undefined, pos: xfrm(sp[1]), text, paragraphs: paragraphs.filter((p) => p.text.trim()), link });
  }
  for (const pic of rest.matchAll(/<p:pic>([\s\S]*?)<\/p:pic>/g)) {
    const embed = /<a:blip\b[^>]*r:embed="([^"]+)"/.exec(pic[1])?.[1];
    const sr = /<a:srcRect\b([^>]*)\/>/.exec(pic[1])?.[1] || '';
    const side = (k) => +(new RegExp(`\\b${k}="(-?\\d+)"`).exec(sr)?.[1] || 0) / 100000;
    pictures.push({ pos: xfrm(pic[1]), crop: sr ? { l: side('l'), t: side('t'), r: side('r'), b: side('b') } : null, media: rels[embed]?.target?.split('/').pop() || null, link: linkOf(pic[1]) });
  }
  return { shapes, tables, pictures };
}

/** Párrafos WordprocessingML (<w:p>) → [{ text, bold, list }] */
export function parseDocxParagraphs(xml) {
  const out = [];
  for (const p of xml.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)) {
    const text = [...p[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>/g)]
      .map((m) => (m[1] !== undefined ? decodeXml(m[1]) : m[0] === '<w:tab/>' ? '\t' : '\n'))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text) continue;
    out.push({ text, bold: /<w:b\/>/.test(p[0]), list: /<w:numPr>/.test(p[0]) });
  }
  return out;
}
