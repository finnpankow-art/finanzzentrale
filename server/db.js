// Lokale SQLite-Datenbanken (eingebaut in Node.js, keine Cloud).
// Jedes Profil (z. B. du und dein Vater) hat eine eigene Datenbank, eigenen Belegordner und eigene PIN.
import { DatabaseSync } from 'node:sqlite';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

// Datenordner: per Umgebungsvariable überschreibbar, sonst im Benutzerordner.
export const DATA_DIR = process.env.FINANZ_DATA_DIR || path.join(os.homedir(), 'Finanzzentrale');
export const CACHE_DIR = path.join(DATA_DIR, '.cache');
const PROFILES_DIR = path.join(DATA_DIR, 'profile');
fs.mkdirSync(CACHE_DIR, { recursive: true });
fs.mkdirSync(PROFILES_DIR, { recursive: true });

// ---- Profile ----
const PROFILES_FILE = path.join(DATA_DIR, 'profile.json');
export const readProfiles = () => (fs.existsSync(PROFILES_FILE) ? JSON.parse(fs.readFileSync(PROFILES_FILE, 'utf8')) : []);
export const writeProfiles = list => fs.writeFileSync(PROFILES_FILE, JSON.stringify(list, null, 2));
export const profileDir = id => path.join(PROFILES_DIR, String(id));

// Aktueller Kontext (welches Profil gerade eine Anfrage stellt)
export const als = new AsyncLocalStorage();
const open = new Map();
export function ctxFor(profileId) {
  if (!open.has(profileId)) {
    const dir = profileDir(profileId);
    // Belege liegen sichtbar im Datenordner: ~/Finanzzentrale/Belege/<Ordner>/<Datum>_<Händler>.pdf
    const filesDir = profileId === MAIN_PROFILE ? path.join(DATA_DIR, 'Belege') : path.join(dir, 'belege');
    fs.mkdirSync(dir, { recursive: true });
    fs.mkdirSync(filesDir, { recursive: true });
    // Umzug aus Version 1.0: Belege lagen intern unter profile/1/belege → jetzt sichtbar unter ~/Finanzzentrale/Belege
    const legacy = path.join(dir, 'belege');
    if (legacy !== filesDir && fs.existsSync(legacy)) {
      for (const f of fs.readdirSync(legacy)) { const t = path.join(filesDir, f); if (!fs.existsSync(t)) fs.renameSync(path.join(legacy, f), t); }
      try { fs.rmdirSync(legacy); } catch { /* nicht leer – bleibt */ }
    }
    const d = new DatabaseSync(path.join(dir, 'finanzen.db'));
    initDb(d);
    open.set(profileId, { profileId, db: d, filesDir });
  }
  return open.get(profileId);
}
// Pro Installation gibt es ein Profil (Nr. 1); die Struktur erlaubt später weitere.
export const MAIN_PROFILE = 1;
const cur = () => als.getStore() || ctxFor(MAIN_PROFILE);
// "db" verhält sich wie eine normale Datenbank, zeigt aber immer auf das Profil der aktuellen Anfrage.
export const db = new Proxy({}, { get: (_, k) => { const d = cur().db; const v = d[k]; return typeof v === 'function' ? v.bind(d) : v; } });
export const filesDir = () => cur().filesDir;
export const profileId = () => cur().profileId;
export const runAs = (profileId, fn) => als.run(ctxFor(profileId), fn);
export function closeProfile(profileId) { const c = open.get(profileId); if (c) { c.db.close(); open.delete(profileId); } }

export const getSetting = (k, d = null) => {
  const r = db.prepare('SELECT value FROM settings WHERE key=?').get(k);
  return r ? JSON.parse(r.value) : d;
};
export const setSetting = (k, v) =>
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, JSON.stringify(v));

function initDb(db) {
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec(`
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);

CREATE TABLE IF NOT EXISTS spaces (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'private', color TEXT, sort INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  space_id INTEGER NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL, icon TEXT DEFAULT 'tag', color TEXT DEFAULT '#6366f1',
  budget REAL, kind TEXT NOT NULL DEFAULT 'expense', keywords TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, bank TEXT, iban TEXT,
  space_id INTEGER REFERENCES spaces(id) ON DELETE SET NULL,
  opening_balance REAL DEFAULT 0, color TEXT DEFAULT '#0ea5e9'
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  date TEXT NOT NULL, amount REAL NOT NULL,
  counterparty TEXT DEFAULT '', purpose TEXT DEFAULT '',
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  space_id INTEGER REFERENCES spaces(id) ON DELETE SET NULL,
  hash TEXT UNIQUE, note TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date);

CREATE TABLE IF NOT EXISTS folders (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, year INTEGER, space_id INTEGER REFERENCES spaces(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS receipts (
  id INTEGER PRIMARY KEY,
  folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL,
  space_id INTEGER REFERENCES spaces(id) ON DELETE SET NULL,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  transaction_id INTEGER REFERENCES transactions(id) ON DELETE SET NULL,
  type TEXT NOT NULL DEFAULT 'expense',
  file TEXT, original_name TEXT, mime TEXT,
  vendor TEXT DEFAULT '', invoice_no TEXT DEFAULT '', date TEXT,
  gross REAL, net REAL, vat_rate REAL, vat REAL,
  ocr_text TEXT DEFAULT '', status TEXT DEFAULT 'processing', note TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS vehicles (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, plate TEXT DEFAULT '', business INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS charging (
  id INTEGER PRIMARY KEY,
  vehicle_id INTEGER REFERENCES vehicles(id) ON DELETE SET NULL,
  start_at TEXT, end_at TEXT,
  meter_start REAL, meter_end REAL, kwh REAL, price_kwh REAL, cost REAL,
  photo_start TEXT, photo_end TEXT, note TEXT DEFAULT '',
  status TEXT DEFAULT 'open'
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, match TEXT NOT NULL,
  amount REAL, interval TEXT DEFAULT 'monthly',
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  space_id INTEGER REFERENCES spaces(id) ON DELETE SET NULL,
  cancel_url TEXT DEFAULT '', status TEXT DEFAULT 'active', ignored INTEGER DEFAULT 0, note TEXT DEFAULT ''
);
`);

db.exec(`CREATE TABLE IF NOT EXISTS bank_connections (
  id INTEGER PRIMARY KEY, name TEXT, blz TEXT, url TEXT, user_id TEXT, customer_id TEXT,
  pin_enc TEXT, tan_method_id INTEGER, tan_media TEXT, banking_info TEXT,
  last_sync TEXT, status TEXT DEFAULT 'new', error TEXT DEFAULT ''
);`);
const addCols = (t, cols) => { for (const c of cols) { try { db.exec(`ALTER TABLE ${t} ADD COLUMN ${c}`); } catch { /* vorhanden */ } } };
addCols('accounts', ['connection_id INTEGER', 'fints_ref TEXT', 'balance REAL', 'balance_date TEXT']);
addCols('receipts', ['paid INTEGER DEFAULT 1', 'due_date TEXT', 'pages INTEGER DEFAULT 1']);
// E-Auto: Messung über Akkustand in % (Akkugröße je Auto) oder über einen kWh-Zähler
addCols('vehicles', ["measure TEXT DEFAULT 'percent'", 'battery_kwh REAL', 'loss_pct REAL DEFAULT 0']);
addCols('charging', ["mode TEXT DEFAULT 'meter'", 'soc_start REAL', 'soc_end REAL', 'battery_kwh REAL', 'loss_pct REAL']);
db.exec(`CREATE TABLE IF NOT EXISTS debts (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, kind TEXT DEFAULT 'installment', creditor TEXT DEFAULT '',
  total REAL NOT NULL, paid REAL DEFAULT 0, rate REAL, interval TEXT DEFAULT 'monthly', start_date TEXT, end_date TEXT,
  interest REAL, space_id INTEGER, note TEXT DEFAULT '', closed INTEGER DEFAULT 0
);`);
const setSetting = (k, v) => db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k, JSON.stringify(v));
// Startdaten beim ersten Start
if (!db.prepare('SELECT COUNT(*) c FROM spaces').get().c) {
  const sp = db.prepare('INSERT INTO spaces(name,kind,color,sort) VALUES(?,?,?,?)');
  const priv = sp.run('Privat', 'private', '#0ea5e9', 0).lastInsertRowid;
  const biz = sp.run('Firma', 'business', '#8b5cf6', 1).lastInsertRowid;
  const cat = db.prepare('INSERT INTO categories(space_id,name,icon,color,budget,kind,keywords) VALUES(?,?,?,?,?,?,?)');
  [
    [priv, 'Lebensmittel', 'cart', '#22c55e', 400, 'expense', 'rewe,edeka,aldi,lidl,netto,penny,kaufland'],
    [priv, 'Wohnen', 'home', '#f59e0b', null, 'expense', 'miete,strom,gas,stadtwerke'],
    [priv, 'Freizeit', 'party', '#ec4899', 150, 'expense', 'kino,restaurant'],
    [priv, 'Abos & Streaming', 'tv', '#ef4444', 50, 'expense', 'netflix,spotify,disney,amazon prime,dazn,youtube'],
    [priv, 'Gehalt', 'salary', '#10b981', null, 'income', 'gehalt,lohn'],
    [biz, 'Betriebsbedarf / Produkte', 'box', '#6366f1', null, 'expense', ''],
    [biz, 'Tanken Firmenwagen', 'fuel', '#f97316', 200, 'expense', 'aral,shell,esso,total,jet,tankstelle,avia,star'],
    [biz, 'Laden E-Auto', 'plug', '#14b8a6', null, 'expense', 'ionity,enbw,tesla supercharger,ladestrom'],
    [biz, 'Büro', 'office', '#64748b', 100, 'expense', 'büro,staples,viking'],
    [biz, 'Software & Abos', 'laptop', '#0ea5e9', null, 'expense', 'adobe,microsoft,google workspace,github,notion'],
    [biz, 'Umsatz / Einnahmen', 'money', '#22c55e', null, 'income', 'rechnung,re-nr,invoice'],
  ].forEach(c => cat.run(...c));
  const fy = new Date().getFullYear();
  const f = db.prepare('INSERT INTO folders(name,year,space_id) VALUES(?,?,?)');
  for (let y = fy - 5; y <= fy; y++) f.run(`Steuerjahr ${y}`, y, biz);
  db.prepare('INSERT INTO vehicles(name,plate,business) VALUES(?,?,1)').run('Firmenwagen (E-Auto)', '');
  setSetting('kwh_price', 0.32);
}
}
