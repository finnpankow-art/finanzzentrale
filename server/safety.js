// Schutzregeln, damit die App nie mehr kaputt machen kann als ihre eigenen Daten –
// und auch die nicht ohne Sicherheitskopie.
import fs from 'node:fs';
import path from 'node:path';
import { db, DATA_DIR } from './db.js';

// Ist die Datei wirklich eine SQLite-Datenbank (und nicht z. B. eine Fehlerseite oder ein halber Download)?
export function isSqliteFile(file) {
  try {
    const fd = fs.openSync(file, 'r'); const b = Buffer.alloc(16);
    fs.readSync(fd, b, 0, 16, 0); fs.closeSync(fd);
    return b.toString('latin1') === 'SQLite format 3\u0000' && fs.statSync(file).size >= 1024;
  } catch { return false; }
}

// Vor jedem Ersetzen der Datenbank: Kopie des aktuellen Stands nach ~/Finanzzentrale/Sicherheitskopien (die letzten 10 bleiben)
export function safetyCopy(reason) {
  const dir = path.join(DATA_DIR, 'Sicherheitskopien');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `vor-${reason}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${Math.random().toString(36).slice(2, 6)}.db`);
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  const all = fs.readdirSync(dir).filter(f => f.endsWith('.db')).sort((a, b) => fs.statSync(path.join(dir, a)).mtimeMs - fs.statSync(path.join(dir, b)).mtimeMs);
  all.slice(0, -10).forEach(f => fs.rmSync(path.join(dir, f), { force: true }));
  return file;
}

// Liegt "inner" innerhalb von "outer" (oder ist gleich)?
export const isInside = (inner, outer) => {
  const i = path.resolve(inner), o = path.resolve(outer);
  return i === o || i.startsWith(o.endsWith(path.sep) ? o : o + path.sep);
};

// Ein einzelner Datei-/Ordnername aus fremder Quelle (NAS, Cloud): nur harmlose Namen zulassen
export const safeSegment = s => typeof s === 'string' && s.length > 0 && s.length < 250
  && s !== '.' && s !== '..' && !/[\\/\x00-\x1f]/.test(s) && !s.startsWith('.');
