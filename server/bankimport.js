// Import von Kontoumsätzen (CSV-Export aus dem Online-Banking, CAMT.053-XML, MT940).
// Nur Lesen – die App kann keine Überweisungen ausführen.
import crypto from 'node:crypto';
import { parseAmount } from './ocr.js';

function decode(buf) {
  const utf = buf.toString('utf8');
  // Viele deutsche Banken exportieren in Windows-1252/Latin-1
  if (utf.includes('�')) return new TextDecoder('windows-1252').decode(buf);
  return utf.replace(/^﻿/, '');
}

function splitCsvLine(line, sep) {
  const out = []; let cur = ''; let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
    else if (ch === sep && !q) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map(s => s.trim());
}

function toISO(s) {
  if (!s) return null;
  s = s.trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/);
  if (m) { let y = +m[3]; if (y < 100) y += 2000; return `${y}-${String(m[2]).padStart(2, '0')}-${String(m[1]).padStart(2, '0')}`; }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return null;
}

const COLS = {
  date: [/^buchungs?tag$/i, /^buchungsdatum$/i, /^buchung$/i, /^datum$/i, /^date$/i, /^booking date$/i, /^completed date$/i, /^abschlussdatum$/i, /^started date$/i, /^startdatum$/i, /^wertstellung$/i, /^valuta/i],
  amount: [/^betrag/i, /^umsatz/i, /^amount/i, /^betrag \(eur\)/i],
  debit: [/^soll/i, /^ausgang/i, /^belastung/i],
  credit: [/^haben/i, /^eingang/i, /^gutschrift/i],
  party: [/beg(ü|ue)nstigter|zahlungsempf|auftraggeber|empf(ä|ae)nger|zahlungspflichtige|name|gegenkonto.*name|payee|partner|counterparty/i],
  purpose: [/verwendungszweck|buchungstext|beschreibung|description|purpose|reference|vorgang/i],
};
const findCol = (hdr, list) => hdr.findIndex(h => list.some(r => r.test(h)));

export function parseCSV(buf) {
  const text = decode(buf);
  const lines = text.split(/\r?\n/);
  // Kopfzeile finden: erste Zeile mit Datum- UND Betrag-Spalte (Banken haben oft Vorspann-Zeilen)
  let hdrIdx = -1, sep = ';', hdr = [];
  for (let i = 0; i < Math.min(lines.length, 40); i++) {
    for (const s of [';', ',', '\t']) {
      const cols = splitCsvLine(lines[i], s).map(c => c.replace(/^"|"$/g, ''));
      if (cols.length < 3) continue;
      if (findCol(cols, COLS.date) >= 0 && (findCol(cols, COLS.amount) >= 0 || findCol(cols, COLS.debit) >= 0)) {
        hdrIdx = i; sep = s; hdr = cols; break;
      }
    }
    if (hdrIdx >= 0) break;
  }
  if (hdrIdx < 0) throw new Error('Format nicht erkannt. Bitte CSV-Export mit Spalten „Datum“ und „Betrag“ verwenden.');
  const ci = {
    date: findCol(hdr, COLS.date), amount: findCol(hdr, COLS.amount),
    debit: findCol(hdr, COLS.debit), credit: findCol(hdr, COLS.credit),
    party: findCol(hdr, COLS.party), purpose: findCol(hdr, COLS.purpose),
  };
  const out = [];
  for (const line of lines.slice(hdrIdx + 1)) {
    if (!line.trim()) continue;
    const c = splitCsvLine(line, sep);
    const date = toISO(c[ci.date]);
    if (!date) continue;
    let amount = ci.amount >= 0 ? parseAmount(c[ci.amount]) : null;
    if (amount == null && (ci.debit >= 0 || ci.credit >= 0)) {
      const d = parseAmount(c[ci.debit]) || 0, k = parseAmount(c[ci.credit]) || 0;
      amount = k - Math.abs(d);
    }
    if (amount == null) continue;
    // Soll/Haben-Kennzeichen (z. B. Sparkasse ältere Formate: "S"/"H")
    const sh = c.find(x => x === 'S' || x === 'H');
    if (sh === 'S' && amount > 0) amount = -amount;
    out.push({ date, amount, counterparty: ci.party >= 0 ? c[ci.party] || '' : '', purpose: ci.purpose >= 0 ? c[ci.purpose] || '' : '' });
  }
  return out;
}

export function parseCAMT(buf) {
  const x = decode(buf);
  const out = [];
  for (const m of x.matchAll(/<Ntry>([\s\S]*?)<\/Ntry>/g)) {
    const e = m[1];
    const g = re => (e.match(re) || [])[1] || '';
    let amount = parseFloat(g(/<Amt[^>]*>([\d.]+)<\/Amt>/));
    if (g(/<CdtDbtInd>(\w+)<\/CdtDbtInd>/) === 'DBIT') amount = -amount;
    const date = g(/<BookgDt>\s*<Dt>([\d-]+)<\/Dt>/) || g(/<ValDt>\s*<Dt>([\d-]+)<\/Dt>/);
    const party = amount < 0 ? g(/<Cdtr>[\s\S]*?<Nm>([^<]+)<\/Nm>/) : g(/<Dbtr>[\s\S]*?<Nm>([^<]+)<\/Nm>/);
    const purpose = [...e.matchAll(/<Ustrd>([^<]*)<\/Ustrd>/g)].map(z => z[1]).join(' ') || g(/<AddtlNtryInf>([^<]*)</);
    if (date && Number.isFinite(amount)) out.push({ date: date.slice(0, 10), amount, counterparty: party, purpose });
  }
  return out;
}

export function parseMT940(buf) {
  const t = decode(buf);
  const out = [];
  const re = /:61:(\d{6})(\d{4})?(R?[CD])([\d,]+)[\s\S]*?(?=:61:|:62[FM]:|$)/g;
  for (const m of t.matchAll(re)) {
    const block = m[0];
    const y = 2000 + +m[1].slice(0, 2);
    const date = `${y}-${m[1].slice(2, 4)}-${m[1].slice(4, 6)}`;
    let amount = parseAmount(m[4]); if (m[3].endsWith('D')) amount = -amount;
    const info = (block.match(/:86:([\s\S]*)/) || [])[1] || '';
    const flat = info.replace(/\r?\n/g, '');
    const purpose = [...flat.matchAll(/\?2\d([^?]*)/g)].map(z => z[1]).join('') || flat;
    const party = [...flat.matchAll(/\?3[23]([^?]*)/g)].map(z => z[1]).join('');
    out.push({ date, amount, counterparty: party, purpose });
  }
  return out;
}

export function parseStatement(buf, filename = '') {
  const head = buf.subarray(0, 600).toString('utf8');
  if (/<Document|camt\.05/i.test(head) || filename.endsWith('.xml')) return parseCAMT(buf);
  if (/:20:|:25:|:61:/.test(head) || /\.(sta|mt940)$/i.test(filename)) return parseMT940(buf);
  return parseCSV(buf);
}

export const txHash = (accountId, t, n) =>
  crypto.createHash('sha1').update([accountId, t.date, t.amount.toFixed(2), t.counterparty, t.purpose, n].join('|')).digest('hex');
