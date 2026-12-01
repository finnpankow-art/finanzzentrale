// Spiegelung in die EIGENE Cloud des Nutzers (iCloud Drive, Google Drive, OneDrive, Dropbox, NAS …).
// Die App lädt nichts zu einem fremden Server hoch: Sie kopiert nur in einen Ordner, den der Cloud-Dienst
// des Nutzers ohnehin synchronisiert. Struktur dort:
//   Finanzzentrale/Belege/Steuerjahr 2026/2026-11-20_REWE.pdf
//   Finanzzentrale/Datensicherung/finanzen-2026-12-01.db
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as dav from './webdav.js';
import { isInside } from './safety.js';
import { db, DATA_DIR, filesDir, getSetting, setSetting, MAIN_PROFILE, profileDir, runAs } from './db.js';

const HOME = os.homedir();

// Übliche Cloud-Ordner auf Mac und Windows finden
export function cloudCandidates() {
  const c = [];
  const add = (label, p) => { try { if (p && fs.existsSync(p) && fs.statSync(p).isDirectory()) c.push({ label, path: p }); } catch { /* ignorieren */ } };
  add('iCloud Drive', path.join(HOME, 'Library/Mobile Documents/com~apple~CloudDocs'));
  add('iCloud Drive', path.join(HOME, 'iCloudDrive'));
  const cs = path.join(HOME, 'Library/CloudStorage');
  if (fs.existsSync(cs)) for (const d of fs.readdirSync(cs)) {
    const full = path.join(cs, d);
    if (d.startsWith('GoogleDrive-')) { add('Google Drive', path.join(full, 'Meine Ablage')); add('Google Drive', path.join(full, 'My Drive')); }
    else if (d.startsWith('OneDrive')) add('OneDrive', full);
    else if (d.startsWith('Dropbox')) add('Dropbox', full);
  }
  add('Dropbox', path.join(HOME, 'Dropbox'));
  add('OneDrive', process.env.OneDrive || path.join(HOME, 'OneDrive'));
  add('Google Drive', 'G:\\Meine Ablage'); add('Google Drive', 'G:\\My Drive');
  return c.filter((x, i) => c.findIndex(y => y.path === x.path) === i);
}

const target = () => { const d = getSetting('cloud_dir', ''); return d ? path.join(d, 'Finanzzentrale') : null; };
const MARKER = '.finanzzentrale-spiegel';

// Darf dieser Ordner als Cloud-Ziel benutzt werden? (nie der eigene Datenordner oder ein Ordner darüber/darin)
export function checkCloudDir(dir) {
  if (!dir) return null;
  const t = path.join(dir, 'Finanzzentrale');
  if (isInside(t, DATA_DIR) || isInside(DATA_DIR, t)) return 'Dieser Ordner enthält den Datenordner der App selbst – bitte einen Ordner in deiner Cloud wählen (z. B. iCloud Drive).';
  return null;
}
// Gehört der Zielordner uns? Nur dann dürfen dort Dateien gelöscht werden.
function ownsTarget(t) {
  if (!fs.existsSync(t)) return true;
  if (fs.existsSync(path.join(t, MARKER))) return true;
  if (fs.readdirSync(t).filter(f => !f.startsWith('.')).length === 0) return true;
  try { return fs.readFileSync(path.join(t, 'LIESMICH.txt'), 'utf8').startsWith('Spiegel der Finanzzentrale'); } catch { return false; }
}

function mirror(src, dst, allowDelete) {
  let copied = 0, removed = 0;
  fs.mkdirSync(dst, { recursive: true });
  const seen = new Set();
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === '_Eingang') continue;
    seen.add(e.name);
    const s = path.join(src, e.name), t = path.join(dst, e.name);
    if (e.isDirectory()) { const r = mirror(s, t, allowDelete); copied += r.copied; removed += r.removed; continue; }
    const ss = fs.statSync(s), ts = fs.existsSync(t) ? fs.statSync(t) : null;
    if (!ts || ts.size !== ss.size || ts.mtimeMs < ss.mtimeMs) { fs.copyFileSync(s, t); fs.utimesSync(t, ss.atime, ss.mtime); copied++; }
  }
  // In der App gelöschte / umbenannte Dateien auch im Spiegel entfernen – nur in unserem eigenen Spiegelordner
  if (allowDelete) for (const e of fs.readdirSync(dst, { withFileTypes: true })) {
    if (seen.has(e.name) || e.name.startsWith('.')) continue;
    fs.rmSync(path.join(dst, e.name), { recursive: true, force: true }); removed++;
  }
  return { copied, removed };
}

export function syncNow() {
  const t = target();
  if (!t) return { ok: false, error: 'Kein Cloud-Ordner gewählt' };
  const bad = checkCloudDir(getSetting('cloud_dir', ''));
  if (bad) return { ok: false, error: bad };
  try {
    const own = ownsTarget(t);
    fs.mkdirSync(t, { recursive: true });
    if (own) fs.writeFileSync(path.join(t, MARKER), 'Von der Finanzzentrale angelegter Spiegel. Bitte nicht löschen.\n');
    const r = mirror(filesDir(), path.join(t, 'Belege'), own);
    // Tägliche Datensicherung der Datenbank (konsistente Kopie), die letzten 30 behalten
    const bdir = path.join(t, 'Datensicherung'); fs.mkdirSync(bdir, { recursive: true });
    const file = path.join(bdir, `finanzen-${new Date().toISOString().slice(0, 10)}.db`);
    fs.rmSync(file, { force: true });
    db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
    fs.copyFileSync(path.join(DATA_DIR, 'profile.json'), path.join(bdir, 'profil.json'));
    const old = fs.readdirSync(bdir).filter(f => /^finanzen-.*\.db$/.test(f)).sort().slice(0, -30);
    old.forEach(f => fs.rmSync(path.join(bdir, f), { force: true }));
    fs.writeFileSync(path.join(t, 'LIESMICH.txt'), 'Spiegel der Finanzzentrale.\r\n\r\nBelege/: alle Rechnungen und Belege, nach Ordnern (z. B. Steuerjahr 2026) sortiert.\r\nDatensicherung/: tägliche Sicherung der Daten. Zum Wiederherstellen auf einem neuen Rechner:\r\nFinanzzentrale installieren → Einstellungen → Cloud-Ordner → „Aus Cloud wiederherstellen“.\r\n');
    const status = { at: new Date().toISOString(), ...r };
    setSetting('cloud_last', status);
    return { ok: true, ...status };
  } catch (e) {
    setSetting('cloud_last', { at: new Date().toISOString(), error: e.message });
    return { ok: false, error: e.message };
  }
}

// Wiederherstellen aus einem Spiegel (z. B. nach Rechnerwechsel)
export function restoreFrom(dir) {
  const base = fs.existsSync(path.join(dir, 'Finanzzentrale')) ? path.join(dir, 'Finanzzentrale') : dir;
  const bdir = path.join(base, 'Datensicherung');
  const latest = fs.existsSync(bdir) && fs.readdirSync(bdir).filter(f => /^finanzen-.*\.db$/.test(f)).sort().pop();
  if (!latest) throw new Error('Keine Datensicherung in diesem Ordner gefunden.');
  return { dbFile: path.join(bdir, latest), profile: path.join(bdir, 'profil.json'), belege: path.join(base, 'Belege') };
}

// Nach Änderungen kurz warten, dann spiegeln; zusätzlich stündlich
let dirty = false, timer = null;
export const markDirty = () => { dirty = true; };
export function startCloudSync() {
  clearInterval(timer);
  let last = 0;
  timer = setInterval(() => runAs(MAIN_PROFILE, async () => {
    const folder = !!getSetting('cloud_dir', ''), nas = !!getSetting('dav', null)?.url;
    if (!folder && !nas) return;
    if (dirty || Date.now() - last > 3600e3) {
      dirty = false; last = Date.now();
      if (folder) syncNow();
      if (nas) await dav.syncNow().catch(() => {});
    }
  }), 30e3);
}
export { profileDir };
