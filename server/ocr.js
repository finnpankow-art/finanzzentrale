// Belegerkennung komplett lokal: PDF-Text via pdf.js, Fotos via Tesseract (OCR).
import fs from 'node:fs';
import { createWorker, PSM } from 'tesseract.js';
import { Jimp } from 'jimp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CACHE_DIR } from './db.js';

// Mitgelieferte Sprachdaten (Deutsch + Englisch) → Erkennung funktioniert sofort und offline.
const BUNDLED = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'tessdata').replace(`app.asar${path.sep}`, `app.asar.unpacked${path.sep}`);
const LANG_DIR = fs.existsSync(path.join(BUNDLED, 'deu.traineddata')) ? BUNDLED : CACHE_DIR;

let workerPromise = null;
// Alle OCR-Aufträge nacheinander (ein gemeinsamer Worker, Einstellungen dürfen sich nicht überschneiden)
let lock = Promise.resolve();
function withWorker(fn) {
  const run = lock.then(async () => fn(await getWorker()));
  lock = run.catch(() => {});
  return run;
}
function getWorker() {
  // Sprachdaten werden beim allerersten Mal einmalig geladen und danach lokal zwischengespeichert.
  if (!workerPromise) workerPromise = createWorker(['deu', 'eng'], 1, { cachePath: LANG_DIR, logger: () => {} });
  return workerPromise;
}

async function pdfText(file) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(fs.readFileSync(file));
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true, isEvalSupported: false }).promise;
  let out = '';
  for (let p = 1; p <= Math.min(doc.numPages, 5); p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    let lastY = null;
    for (const it of tc.items) {
      const y = it.transform?.[5];
      if (lastY !== null && Math.abs(y - lastY) > 2) out += '\n';
      else if (lastY !== null) out += ' ';
      out += it.str;
      lastY = y;
    }
    out += '\n';
  }
  return out;
}

// ---- Bildaufbereitung vor der Texterkennung ----
// Handyfotos von Kassenbons sind oft klein, unscharf und ungleichmäßig beleuchtet. Darum:
// Graustufen → auf ~2000 px skalieren → Kontrast strecken → lokale Binarisierung (gleicht Schatten aus).
function adaptiveThreshold(img, win, k) {
  const { width: W, height: H, data } = img.bitmap;
  const I = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += data[(y * W + x) * 4]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
  const r = win >> 1, out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(H, y + r + 1);
    for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(W, x + r + 1);
      const s = I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0];
      out[y * W + x] = data[(y * W + x) * 4] < (s / ((x1 - x0) * (y1 - y0))) * (1 - k) ? 0 : 255;
    }
  }
  for (let i = 0; i < W * H; i++) data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = out[i];
  return img;
}
// Beleg aus dem Foto ausschneiden: helle Papierfläche vor dunklerem Hintergrund (Zeilen-/Spaltenprofil)
function cropToPaper(img) {
  const small = img.clone(); const f = 300 / Math.max(small.bitmap.width, small.bitmap.height); small.scale({ f });
  const { width: W, height: H, data } = small.bitmap, hist = new Array(256).fill(0);
  for (let i = 0; i < W * H; i++) hist[data[i * 4]]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, th = 128;
  for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = W * H - wB; if (!wF) break; sB += i * hist[i]; const v = wB * wF * (sB / wB - (sum - sB) / wF) ** 2; if (v > best) { best = v; th = i; } }
  const bright = (x, y) => data[(y * W + x) * 4] > th;
  const span = (n, frac) => { let bs = 0, be = -1, s = -1; for (let i = 0; i <= n; i++) { const on = i < n && frac(i) > 0.3; if (on && s < 0) s = i; if (!on && s >= 0) { if (i - s > be - bs) { bs = s; be = i; } s = -1; } } return [bs, be]; };
  const [y0, y1] = span(H, y => { let c = 0; for (let x = 0; x < W; x++) c += bright(x, y); return c / W; });
  const [x0, x1] = span(W, x => { let c = 0; for (let y = y0; y < y1; y++) c += bright(x, y); return c / Math.max(1, y1 - y0); });
  const area = (x1 - x0) * (y1 - y0) / (W * H);
  if (area < 0.12 || area > 0.9) return img;
  const m = 0.02 * Math.max(W, H), k = 1 / f;
  const X0 = Math.max(0, (x0 - m) * k), Y0 = Math.max(0, (y0 - m) * k);
  return img.crop({ x: Math.round(X0), y: Math.round(Y0), w: Math.round(Math.min(img.bitmap.width - X0, (x1 - x0 + 2 * m) * k)), h: Math.round(Math.min(img.bitmap.height - Y0, (y1 - y0 + 2 * m) * k)) });
}
async function prepare(file, { target = 2000, invert = false, binarize = true, k = 0.12, crop = false } = {}) {
  let img = await Jimp.read(file);
  img.greyscale();
  if (crop) img = cropToPaper(img);
  const long = Math.max(img.bitmap.width, img.bitmap.height), f = target / long;
  if (f > 1.1 || f < 0.75) img.scale({ f, mode: 'bicubicInterpolation' });
  img.normalize();
  if (invert) img.invert();
  if (binarize) adaptiveThreshold(img, Math.round(Math.max(img.bitmap.width, img.bitmap.height) / 28) | 1, k);
  return img.getBuffer('image/png');
}
async function ocr(w, input, psm, whitelist = '') {
  await w.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: whitelist, preserve_interword_spaces: '1', user_defined_dpi: '300' });
  return (await w.recognize(input)).data;
}

export async function extractText(file, mime) {
  if (mime === 'application/pdf' || file.toLowerCase().endsWith('.pdf')) {
    const t = await pdfText(file);
    return t.replace(/[ \t]+/g, ' ').trim();
  }
  if (/^image\//.test(mime)) {
    return withWorker(async w => {
      let text;
      try {
        // 1. Durchgang: binarisiert, als Textblock (am besten für Kassenbons)
        text = (await ocr(w, await prepare(file, { crop: true }), PSM.SINGLE_BLOCK)).text;
        // 2. Durchgang, wenn Summe oder Datum fehlen: Graustufen mit automatischer Layout-Erkennung
        if (!/(summe|gesamt|total|zu zahlen|betrag)/i.test(text) || !/\d{1,2}\.\d{1,2}\.\d{2,4}/.test(text)) {
          text += '\n' + (await ocr(w, await prepare(file, { binarize: false, crop: true }), PSM.AUTO)).text;
        }
      } catch (e) {
        // Format, das die Aufbereitung nicht lesen kann (z. B. HEIC) → Originalbild direkt erkennen
        text = (await ocr(w, file, PSM.AUTO)).text;
      }
      return text || '';
    });
  }
  return '';
}

// Beträge wie 1.234,56 / 3,68 / 12.50 – aber keine Datumsangaben wie 20.11.2026
const AMOUNT = /(?<![\d.,])(-?\d{1,3}(?:[.\s]\d{3})*,\d{2}|-?\d+,\d{2}|-?\d{1,3}(?:,\d{3})*\.\d{2}|-?\d+\.\d{2})(?![\d]|[.,]\d)/g;
export function parseAmount(s) {
  if (s == null) return null;
  s = String(s).trim().replace(/\s/g, '').replace(/[€EUR]/gi, '');
  if (!s) return null;
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

function parseDate(text) {
  // alle Datumsangaben prüfen, nur plausible nehmen (OCR liest z. B. 2026 manchmal als 2926)
  const maxY = new Date().getFullYear() + 1;
  const ok = (y, m, d) => y >= 2000 && y <= maxY && m >= 1 && m <= 12 && d >= 1 && d <= 31;
  for (const m of text.matchAll(/(?<!\d)(\d{1,2})\.(\d{1,2})\.(\d{2,4})(?!\d)/g)) {
    let y = +m[3]; if (y < 100) y += 2000;
    if (ok(y, +m[2], +m[1])) return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`;
  }
  for (const m of text.matchAll(/(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)/g)) if (ok(+m[1], +m[2], +m[3])) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}

// Stichwort als ganzes Wort suchen ("netto" darf nicht in "Nettobetrag" treffen, "ust" nicht in "Hähnchenbrust")
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Stichwort muss am Wortanfang stehen ("büro" passt zu "Bürobedarf"); mehrdeutige Wörter nur als ganzes Wort
const WHOLE_ONLY = new Set(['netto', 'total', 'star', 'jet', 'bar', 'ust', 'shell', 'apple', 'post']);
export const hasWord = (text, kw) => new RegExp(`(^|[^a-zäöüß0-9])${escRe(kw)}${WHOLE_ONLY.has(kw.toLowerCase()) || kw.length < 4 ? '($|[^a-zäöüß0-9])' : ''}`, 'i').test(text);

// Händlernamen säubern: OCR liefert oft Rauschen links/rechts ("TOT    REWE Markt GmbH    On")
function cleanVendor(line, brands) {
  const parts = line.split(/\s{2,}|\|/).map(p => p.replace(/^[^A-Za-zÄÖÜäöü0-9]+|[^A-Za-zÄÖÜäöüß0-9.)]+$/g, '').trim()).filter(Boolean);
  const score = p => (brands.some(b => hasWord(p, b)) ? 100 : 0) + p.replace(/[^A-Za-zÄÖÜäöüß]/g, '').length - (p.length < 4 ? 10 : 0);
  return (parts.sort((a, b) => score(b) - score(a))[0] || '').slice(0, 60);
}

export function parseReceipt(text, categories = [], type = 'expense') {
  const lines = text.split(/\n/).map(l => l.trim()).filter(Boolean);
  const res = { vendor: '', date: null, gross: null, vat_rate: null, vat: null, net: null, invoice_no: '', category_id: null, type: 'expense' };
  const amounts = l => [...l.matchAll(AMOUNT)].filter(m => !/^\s?%/.test(l.slice(m.index + m[0].length))).map(m => parseAmount(m[1])).filter(n => n > 0 && n < 1e6);

  // Händler: 1) Zeile mit bekannter Marke (aus Pocket-Stichwörtern), 2) erste "Namens"-Zeile ohne Datum/Betrag/Fachbegriff
  const GENERIC = new Set(['rechnung', 'invoice', 're-nr', 'gehalt', 'lohn', 'miete', 'strom', 'gas', 'büro', 'tankstelle', 'restaurant', 'kino', 'ladestrom']);
  const brands = categories.flatMap(c => (c.keywords || '').split(',').map(k => k.trim().toLowerCase())).filter(k => k.length >= 3 && !GENERIC.has(k));
  const skip = /^(datum|date|uhrzeit|zeit|tel|telefon|fax|kasse|bon|beleg|nr|summe|gesamt|total|mwst|ust|netto|brutto|betrag|bar|ec|karte|diesel|super|liter|menge|preis|artikel|steuer|www|http|st\.?-?nr|an|kunde|empf[äa]nger|rechnungsempf[äa]nger)\b|rechnung|quittung|kassenbon|invoice|vielen dank/i;
  const letters = l => l.replace(/[^A-Za-zÄÖÜäöüß]/g, '').length;
  const nameLike = l => letters(l) >= 4 && !skip.test(l.replace(/^[^A-Za-zÄÖÜäöü]+/, '')) && !/\d{1,2}\.\d{1,2}\.\d{2,4}/.test(l) && !amounts(l).length && letters(l) / l.replace(/\s/g, '').length > 0.6;
  const vline = lines.find(l => brands.some(b => hasWord(l, b)) && !amounts(l).length) || lines.find(nameLike) || '';
  res.vendor = cleanVendor(vline, brands);
  // Eigene Rechnung (Einnahme): Name des Kunden statt des eigenen Briefkopfs
  if (type === 'income') {
    const i = lines.findIndex(l => /^(an|kunde|rechnungsempf[äa]nger|empf[äa]nger|bill to)\b[:\s]*/i.test(l));
    if (i >= 0) { const rest = lines[i].replace(/^(an|kunde|rechnungsempf[äa]nger|empf[äa]nger|bill to)\b[:\s]*/i, '').trim(); res.vendor = cleanVendor(rest || lines[i + 1] || '', brands) || res.vendor; }
  }
  res.date = parseDate(text);

  // Bruttobetrag: 1) Zeile mit "Summe/Gesamt/zu zahlen …" 2) Betrag, der mehrfach vorkommt (Summe + Zahlung) 3) größter Betrag
  const strong = /(summe|gesamt|total|zu zahlen|endbetrag|rechnungsbetrag|gesamtbetrag)/i;
  const weak = /(brutto|betrag|bar|ec-?karte|kartenzahlung|karte|girocard|visa|mastercard)/i;
  let best = null;
  for (const l of lines) {
    if (/zwischensumme|netto|mwst|ust\b|steuer/i.test(l) && !/brutto|gesamt/i.test(l)) continue;
    const nums = amounts(l); if (!nums.length) continue;
    if (strong.test(l)) { best = Math.max(...nums); break; }
    if (best == null && weak.test(l)) best = Math.max(...nums);
  }
  if (best == null) {
    const all = amounts(text), count = new Map();
    all.forEach(v => count.set(v, (count.get(v) || 0) + 1));
    const rep = [...count].filter(([, c]) => c >= 2).map(([v]) => v);
    if (rep.length) best = Math.max(...rep); else if (all.length) best = Math.max(...all);
  }
  res.gross = best;

  // Umsatzsteuer (auch "19,0 %" / "7,00%")
  const rates = [...new Set([...text.matchAll(/(?<![\d,.])(19|7|16|5)(?:[,.]0{1,2})?\s?%/g)].map(m => +m[1]))];
  if (rates.length === 1) res.vat_rate = rates[0];
  const vatLine = lines.find(l => /\b(mwst|ust|umsatzsteuer|mehrwertsteuer)\b/i.test(l) && amounts(l).length);
  if (vatLine && rates.length <= 1) {
    const nums = amounts(vatLine).filter(n => !res.gross || n < res.gross / 2);
    if (nums.length) res.vat = nums[nums.length - 1];
  }
  if (res.gross && res.vat_rate != null && res.vat == null) res.vat = +(res.gross - res.gross / (1 + res.vat_rate / 100)).toFixed(2);
  if (res.gross && res.vat != null) res.net = +(res.gross - res.vat).toFixed(2);

  const inv = text.match(/(rechnungs?-?\s?(?:nr|nummer)|invoice\s?(?:no|number|#)|beleg-?nr)\.?\s*[:#]?\s*([A-Z0-9][A-Z0-9\-\/]{2,})/i);
  if (inv) res.invoice_no = inv[2];

  // Kategorie: Tanken an typischen Wörtern, sonst Stichwörter der Pockets (als ganze Wörter)
  if (/\b(diesel|super\s?e?\d*|e10|benzin|zapfs[äa]ule)\b/i.test(text) || /\d\s?(l|ltr|liter)\b/i.test(text)) {
    const fuel = categories.find(c => /tank/i.test(c.name));
    if (fuel) res.category_id = fuel.id;
  }
  if (!res.category_id) {
    for (const c of categories) {
      const kws = (c.keywords || '').split(',').map(k => k.trim().toLowerCase()).filter(Boolean);
      if (kws.some(k => hasWord(text, k))) { res.category_id = c.id; break; }
    }
  }
  return res;
}

// Zählerstand vom Foto lesen (z. B. Wallbox/Stromzähler). Liefert Vorschlag, Nutzer bestätigt.
// ---- 7-Segment-Anzeigen (digitale Stromzähler, viele Wallboxen) ----
// Tesseract kann diese Ziffern nicht lesen. Eigener Leser: Ziffern als zusammenhängende Flächen finden,
// dann für jede Ziffer prüfen, welche der 7 Segmente gefüllt sind.
const SEG = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg' };
const SEG_BOX = { a: [.3, .7, 0, .16], d: [.3, .7, .84, 1], g: [.3, .7, .42, .58], f: [0, .28, .14, .44], b: [.72, 1, .14, .44], e: [0, .28, .56, .86], c: [.72, 1, .56, .86] };
function components(mask, W, H) {
  const lab = new Int32Array(W * H), boxes = []; let id = 0; const st = [];
  for (let i = 0; i < W * H; i++) {
    if (!mask[i] || lab[i]) continue;
    id++; let x0 = W, y0 = H, x1 = 0, y1 = 0, n = 0; st.push(i); lab[i] = id;
    while (st.length) {
      const j = st.pop(), x = j % W, y = (j / W) | 0; n++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const k of [j - 1, j + 1, j - W, j + W]) if (k >= 0 && k < W * H && mask[k] && !lab[k] && Math.abs((k % W) - x) <= 1) { lab[k] = id; st.push(k); }
    }
    boxes.push({ x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, n });
  }
  return boxes;
}
async function readSevenSegment(file) {
  const img = await Jimp.read(file); img.greyscale();
  img.scale({ f: 900 / Math.max(img.bitmap.width, img.bitmap.height) }); img.normalize();
  const W = img.bitmap.width, H = img.bitmap.height, d = img.bitmap.data, g = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = d[i * 4];
  const results = [];
  for (const dark of [true, false]) {
    // lokale Schwelle (gleicht Helligkeitsverläufe/Spiegelungen aus)
    const I = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += dark ? g[y * W + x] : 255 - g[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + row; } }
    const rr = Math.round(W / 10), raw = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const x0 = Math.max(0, x - rr), y0 = Math.max(0, y - rr), x1 = Math.min(W, x + rr + 1), y1 = Math.min(H, y + rr + 1);
      const mean = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      const v = dark ? g[y * W + x] : 255 - g[y * W + x];
      raw[y * W + x] = v < mean * 0.8 ? 1 : 0;
    }
    // Segmente einer Ziffer verbinden (kleine Lücken schließen)
    const r = Math.max(3, Math.round(H / 30)), rx = Math.max(2, Math.round(W / 300)), dil = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (raw[y * W + x]) for (let dy = -r; dy <= r; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -rx; dx <= rx; dx++) { const xx = x + dx; if (xx >= 0 && xx < W) dil[yy * W + xx] = 1; } }
    const fill = b => { let c = 0; for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) c += raw[y * W + x]; return c / (b.w * b.h); };
    // Ziffern-Kandidaten; massiv gefüllte Flächen (z. B. schwarze Kästchen eines Rollenzählwerks) sind keine 7-Segment-Ziffern
    // auf die echten (nicht verbreiterten) Pixel zurückschneiden
    const tight = b => { let x0 = W, y0 = H, x1 = -1, y1 = -1; for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (raw[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return x1 < 0 ? null : { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, n: b.n }; };
    const boxes = components(dil, W, H).map(tight).filter(Boolean).filter(b => b.h > H * 0.12 && b.h < H * 0.8 && b.h / b.w > 1.1 && b.h / b.w < 25).filter(b => { const f = fill(b); return f > 0.12 && f < 0.7; });
    if (process.env.FZ_DEBUG) console.log('7seg boxes', dark, JSON.stringify(boxes.map(b => [b.x0, b.y0, b.w, b.h])));
    // Gruppe gleich hoher Ziffern auf einer Linie
    let bestGroup = [];
    for (const b of boxes) {
      const grp = boxes.filter(o => o.h > b.h * 0.75 && o.h < b.h * 1.33 && Math.abs((o.y0 + o.y1) / 2 - (b.y0 + b.y1) / 2) < b.h * 0.45).sort((a, c) => a.x0 - c.x0);
      if (grp.length > bestGroup.length || (grp.length === bestGroup.length && grp[0]?.h > bestGroup[0]?.h)) bestGroup = grp;
    }
    if (bestGroup.length < 3) continue;
    const dh = Math.max(...bestGroup.map(b => b.h));
    const ws = bestGroup.map(b => b.w).filter(w => w > dh * 0.25).sort((x, y) => x - y), fullW = ws[ws.length >> 1] || bestGroup[0].w;
    // zu breite Fläche (Ziffer + angrenzender Text wie „kWh“) auf Ziffernbreite kürzen
    bestGroup.forEach(b => { if (b.w > fullW * 1.3) { b.x1 = b.x0 + fullW - 1; b.w = fullW; } });
    // Ober-/Unterkante als Gerade durch alle vollhohen Ziffern (funktioniert auch bei schrägem Foto)
    const full = bestGroup.filter(b => b.h >= dh * 0.93);
    const fit = key => { const n = full.length, mx = full.reduce((t, b) => t + b.x0, 0) / n, my = full.reduce((t, b) => t + b[key], 0) / n;
      const sxx = full.reduce((t, b) => t + (b.x0 - mx) ** 2, 0), m = sxx ? full.reduce((t, b) => t + (b.x0 - mx) * (b[key] - my), 0) / sxx : 0; return x => my + m * (x - mx); };
    const topAt = fit('y0'), botAt = fit('y1');
    let txt = '', prev = null;
    for (const b of bestGroup) {
      // Dezimalpunkt: kleiner Fleck an der Grundlinie zwischen zwei Ziffern
      if (prev) {
        const dots = components(raw.map((v, i) => { const x = i % W, y = (i / W) | 0; return v && x > prev.x1 && x < b.x0 && y > prev.y0 + dh * 0.75 && y <= prev.y1 + 2 ? 1 : 0; }), W, H).filter(c => c.h < dh * 0.2 && c.w < dh * 0.2 && c.n > 4);
        if (dots.length) txt += '.';
      }
      let ch;
      if (b.w < fullW * 0.45 && b.h / b.w > 2.8) ch = '1';
      else {
        const x0 = b.x0, w = b.w, y0 = Math.round(topAt(b.x0)), hh = Math.round(botAt(b.x0)) - y0 + 1; // Ziffern ohne oberes/unteres Segment (4, 7) auf volle Höhe
        const on = Object.entries(SEG_BOX).filter(([, [fx0, fx1, fy0, fy1]]) => {
          let c = 0, t = 0;
          for (let y = Math.floor(y0 + fy0 * hh); y < y0 + fy1 * hh; y++) for (let x = Math.floor(x0 + fx0 * w); x < x0 + fx1 * w; x++) { if (x < 0) continue; t++; c += raw[y * W + x]; }
          return t && c / t > 0.3;
        }).map(([k]) => k).sort().join('');
        ch = Object.entries(SEG).map(([dgt, segs]) => [dgt, [...'abcdefg'].filter(k => segs.includes(k) !== on.includes(k)).length]).sort((a, c) => a[1] - c[1])[0];
        ch = ch[1] <= 1 ? ch[0] : '?';
      }
      txt += ch; prev = b;
    }
    if (process.env.FZ_DEBUG) console.log('7seg text', txt);
    if (/^\d[\d.]*$/.test(txt) && txt.replace('.', '').length >= 3) results.push(txt);
  }
  return results;
}

// kind='meter': Zählerstand (große Zahl) · kind='percent': Akkustand 0–100 % (Auto-Display / App)
export async function readMeter(file, kind = 'meter') {
  const pct = kind === 'percent';
  const cands = new Map();
  const add = (txt, weight) => {
    if (pct) {
      // Zahlen direkt vor einem %-Zeichen zählen deutlich mehr
      for (const m of txt.matchAll(/(\d{1,3})(\s*%)?/g)) {
        const v = +m[1]; if (v > 100) continue;
        cands.set(v, (cands.get(v) || 0) + weight * (m[2] ? 3 : 1));
      }
      return;
    }
    const m = txt.match(/\d{3,}(?:[.,]\d{1,3})?/); if (!m) return;
    const v = parseFloat(m[0].replace(',', '.')); if (!Number.isFinite(v)) return;
    cands.set(v, (cands.get(v) || 0) + weight);
  };
  // 1. eigener 7-Segment-Leser
  let seg = []; try { seg = await readSevenSegment(file); } catch (e) { /* Bild nicht lesbar */ }
  seg.forEach(t => add(t, 3));
  // 2. Tesseract: nur Ziffern, die höchste Ziffernzeile im Bild ist der Zählerstand
  const raws = await withWorker(async w => {
    const out = [];
    for (const v of [{ binarize: true, k: 0.15 }, { binarize: true, invert: true, k: 0.15 }, { binarize: false }]) {
      let buf; try { buf = await prepare(file, { target: 1600, ...v }); } catch { buf = file; }
      await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, tessedit_char_whitelist: pct ? '0123456789%' : '0123456789.,', user_defined_dpi: '300' });
      const { data } = await w.recognize(buf, {}, { blocks: true });
      const lines = (data.blocks || []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).map(l => ({ t: l.text.replace(/\s+/g, ''), h: l.bbox.y1 - l.bbox.y0 })).filter(l => pct ? /\d/.test(l.t) : /\d{3,}/.test(l.t));
      out.push(...lines);
    }
    await w.setParameters({ tessedit_char_whitelist: '' });
    return out;
  });
  // Größere Ziffern = Zählerstand (kleine Zahlen wie „230V 10(60)A“ sind Typenschild-Angaben)
  const maxH = Math.max(1, ...raws.map(l => l.h));
  for (const l of raws) add(l.t, 1 + 2 * (l.h / maxH) ** 3);
  const best = [...cands.entries()].sort((a, b) => b[1] - a[1])[0];
  return { value: best ? best[0] : null, raw: [...seg, ...raws.map(l => l.t)].join(' | ').slice(0, 200) };
}

// Aufnahmezeitpunkt aus den EXIF-Daten eines JPEG-Fotos (DateTimeOriginal) – z. B. für Fotos aus der Galerie
export function photoTakenAt(file) {
  try {
    const b = fs.readFileSync(file);
    if (b[0] !== 0xff || b[1] !== 0xd8) return null;
    let o = 2;
    while (o + 4 < b.length && b[o] === 0xff) {
      const marker = b[o + 1], len = b.readUInt16BE(o + 2);
      if (marker === 0xe1 && b.toString('latin1', o + 4, o + 10) === 'Exif\0\0') {
        const t = o + 10, le = b.toString('latin1', t, t + 2) === 'II';
        const u16 = x => le ? b.readUInt16LE(x) : b.readUInt16BE(x), u32 = x => le ? b.readUInt32LE(x) : b.readUInt32BE(x);
        const ifd = (start, want) => { const out = {}; const n = u16(t + start); for (let i = 0; i < n; i++) { const e = t + start + 2 + i * 12; const tag = u16(e); if (want.includes(tag)) out[tag] = { type: u16(e + 2), cnt: u32(e + 4), val: u32(e + 8) }; } return out; };
        const str = e => e && e.type === 2 ? b.toString('latin1', t + e.val, t + e.val + e.cnt - 1) : null;
        const ifd0 = ifd(u32(t + 4), [0x8769, 0x0132]);
        let dt = null;
        if (ifd0[0x8769]) dt = str(ifd(ifd0[0x8769].val, [0x9003])[0x9003]);
        dt = dt || str(ifd0[0x0132]);
        const m = dt && dt.match(/^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/);
        return m && +m[1] > 2000 ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}` : null;
      }
      if (marker === 0xda) break;
      o += 2 + len;
    }
  } catch { /* kein lesbares EXIF */ }
  return null;
}
