// Cruce celda por celda: planillas de usos del portal (PPSX) vs extracción de UrbanIA (texto por hoja, formato "## actividad / - Permitido ... en:").
// Uso: node scripts/cruce-planillas-urbania.mjs data/extracted/usos.json <dir-cache-urbania> <salida.json>
// Ver docs/cruce-planillas-urbania.md.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [, , usosPath, cacheDir, salida] = process.argv;
const usos = JSON.parse(readFileSync(usosPath, "utf8"));
const COLS = usos.columnas.map((c) => c.clave);
const SUB = { C1: ["C1a", "C1b"], C4: ["C4a", "C4b"] };
const UNIVERSO = ["C1a", "C1b", "C2", "C3", "C4a", "C4b", "AE1", "AE2", "AE3", "AE4", "AE5", "R1", "R3a", "R3b", "R4a", "R4b", "R2a", "R2b", "S1", "S2", "S3", "S3a", "S3b", "I1", "I2"];

const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const tokens = (s) => new Set(norm(s).split(" ").filter((t) => t.length > 2));
const similitud = (a, b) => {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return norm(a) === norm(b) ? 1 : 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return (2 * inter) / (A.size + B.size);
};
const valorLimite = (v) => {
  const m = /(\d+)\s*m\s*2/i.exec(v);
  return m ? `${m[1]} m2` : v.replace(/hasta\s*/i, "").trim();
};

// ---------- UrbanIA: parseo por hoja ----------
// Sirve para los dos formatos de UrbanIA: el caché de visión ("C1a, C1b", carga dentro de
// "Estacionamiento/carga") y la salida geométrica ("C1a/C1b", carga en "Notas de la fila: #",
// símbolos especiales en "Otras marcas").
const expandir = (d) => d.trim().split("/").map((x) => x.trim());
function parsearHoja(texto) {
  const bloques = texto.split(/^## /m).slice(1);
  return bloques.map((b) => {
    const [titulo, ...resto] = b.split("\n");
    const estado = {};
    let resto_ = null;
    let estac = null;
    let cargaEnNotas = false;
    for (const l of resto) {
      const m = /^- (Permitido sin restricciones en|Permitido con límite en|No permitido en|Otras marcas|Notas de la fila|Estacionamiento\/carga):\s*(.*)$/.exec(l.trim());
      if (!m) continue;
      const [, clave, valor] = m;
      if (clave === "Estacionamiento/carga") {
        estac = valor.trim();
        continue;
      }
      if (clave === "Notas de la fila") {
        cargaEnNotas ||= /#/.test(valor);
        continue;
      }
      const tipo = clave.startsWith("Permitido sin") ? "P" : clave.startsWith("No") ? "N" : clave.startsWith("Otras") ? "O" : "L";
      if (/resto de los distritos/i.test(valor)) resto_ = tipo;
      if (tipo === "L" || tipo === "O") {
        for (const par of valor.split(/,\s*(?=[A-Z]{1,2}\d)/)) {
          const pm = /^([A-Z]{1,2}\d[ab]?(?:\/[A-Z]{1,2}\d[ab]?)?)\s*:\s*(.+)$/.exec(par.trim());
          if (pm) for (const d of expandir(pm[1])) estado[d] = tipo === "L" ? `L:${valorLimite(pm[2])}` : `O:${pm[2].trim()}`;
        }
      } else {
        for (const tok of valor.split(/,\s*/)) for (const d of expandir(tok)) if (UNIVERSO.includes(d)) estado[d] = tipo;
      }
    }
    if (resto_) for (const d of UNIVERSO) if (!(d in estado)) estado[d] = resto_ === "L" ? "L:?" : resto_;
    if (cargaEnNotas && estac !== null && !estac.includes("#")) estac = `${estac}, #`;
    if (cargaEnNotas && estac === null) estac = "#";
    return { nombre: titulo.trim(), estado, estac, tieneDatos: Object.keys(estado).length > 0 || estac !== null };
  });
}

const urb = new Map();
for (const f of readdirSync(cacheDir).filter((f) => /^planillas-uso-suelo-2014-p\d+\.txt$/.test(f))) {
  const n = Number(/p(\d+)\.txt$/.exec(f)[1]);
  const t = readFileSync(join(cacheDir, f), "utf8");
  const hm = /HOJA:\s*(\d+)\s*\/\s*63/.exec(t);
  urb.set(n, { hojaDeclarada: hm ? Number(hm[1]) : null, items: parsearHoja(t) });
}

// ---------- Portal: celda → código comparable ----------
const codPortal = (v) => {
  if (v === undefined || v === "") return "V";
  if (v === "*") return "P";
  const m = /(\d+)\s*m\s*2/i.exec(v);
  return m ? `L:${m[1]} m2` : `O:${v}`; // O = otro símbolo ((*), (1), compl., …)
};
const codUrbanIA = (estado, col) => {
  const subs = SUB[col] ?? (col === "S3a" || col === "S3b" ? [col in estado ? col : "S3"] : [col]);
  const vals = subs.map((d) => estado[d] ?? "?");
  return new Set(vals).size === 1 ? vals[0] : `DIV:${subs.map((d, i) => `${d}=${vals[i]}`).join(" ")}`;
};
const clasificar = (p, u) => {
  if (u === "?") return "sin_dato_urbania";
  if (u.startsWith("DIV:")) return "subdistritos_divergentes";
  if (p === u) return "coincide";
  if (p === "V" && u === "N") return "coincide";
  if ((p === "P" && u === "N") || (p === "V" && u === "P")) return "permitido_vs_no_permitido";
  if (p.startsWith("L:") && u.startsWith("L:")) return "limite_distinto";
  if (p.startsWith("O:")) return "simbolo_especial";
  return "condicionado_vs_otro";
};

// ---------- Emparejar actividades por hoja ----------
const resultado = { hojas: [], diferencias: [], sinPar: { portal: [], urbania: [] }, totales: {} };
const tot = (k, n = 1) => (resultado.totales[k] = (resultado.totales[k] ?? 0) + n);

for (let hoja = 1; hoja <= 63; hoja++) {
  const nuestras = usos.actividades.filter((a) => a.hoja === hoja && Object.keys(a.celdas).length);
  const suyas = (urb.get(hoja)?.items ?? []).filter((x) => x.tieneDatos);
  const pares = [];
  for (const a of nuestras) for (const [j, x] of suyas.entries()) pares.push({ a, j, s: similitud(a.nombre, x.nombre) });
  pares.sort((p, q) => q.s - p.s);
  const usadasA = new Set(), usadasU = new Set(), match = [];
  for (const p of pares) {
    if (p.s < 0.5 || usadasA.has(p.a.id) || usadasU.has(p.j)) continue;
    usadasA.add(p.a.id);
    usadasU.add(p.j);
    match.push(p);
  }
  const resumen = { hoja, portal: nuestras.length, urbania: suyas.length, emparejadas: match.length, hojaDeclaradaUrbania: urb.get(hoja)?.hojaDeclarada ?? null, celdas: {} };
  for (const { a, j, s } of match) {
    const x = suyas[j];
    for (const col of COLS) {
      const p = codPortal(a.celdas[col]);
      const u = codUrbanIA(x.estado, col);
      const c = clasificar(p, u);
      resumen.celdas[c] = (resumen.celdas[c] ?? 0) + 1;
      tot(`celda:${c}`);
      if (c !== "coincide") resultado.diferencias.push({ hoja, slide: a.slide, id: a.id, actividad: a.nombre, urbaniaNombre: x.nombre, similitud: +s.toFixed(2), distrito: col, portal: a.celdas[col] ?? "", urbania: u, tipo: c });
    }
    const normEst = (s) => s.replace(/\s+/g, "").replace(/N\.O(?!\.)/g, "N.O.");
    const estP = normEst([a.estacionamiento, a.carga].filter(Boolean).join(", "));
    const estU = normEst(x.estac ?? "");
    if (estP !== estU) {
      tot("estac:distinto");
      resultado.diferencias.push({ hoja, slide: a.slide, id: a.id, actividad: a.nombre, urbaniaNombre: x.nombre, distrito: "Estac./carga", portal: estP, urbania: estU, tipo: "estacionamiento_carga" });
    } else tot("estac:coincide");
  }
  for (const a of nuestras) if (!usadasA.has(a.id)) resultado.sinPar.portal.push({ hoja, id: a.id, nombre: a.nombre });
  for (const [j, x] of suyas.entries()) if (!usadasU.has(j)) resultado.sinPar.urbania.push({ hoja, nombre: x.nombre });
  tot("act:portal", nuestras.length);
  tot("act:urbania", suyas.length);
  tot("act:emparejadas", match.length);
  resultado.hojas.push(resumen);
}

writeFileSync(salida, JSON.stringify(resultado, null, 1));
console.log(resultado.totales);
console.log("sin par portal:", resultado.sinPar.portal.length, "| sin par urbania:", resultado.sinPar.urbania.length);
