// Finanzzentrale – lokaler Server. Läuft auf deinem PC/Mac; Handy & andere Geräte greifen im WLAN darauf zu.
import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { PDFDocument } from 'pdf-lib';
import { ZipArchive } from 'archiver';
const archiver = (_t, o) => new ZipArchive(o);
import { db, DATA_DIR, filesDir, getSetting, setSetting, readProfiles, writeProfiles, MAIN_PROFILE, profileDir } from './db.js';
import { extractText, parseReceipt, readMeter, photoTakenAt } from './ocr.js';
import { parseStatement, txHash } from './bankimport.js';
import { listSubscriptions } from './subscriptions.js';
import * as fints from './fints.js';
import * as cloud from './cloud.js';
import * as dav from './webdav.js';
import { isSqliteFile, safetyCopy } from './safety.js';
import * as eb from './enablebanking.js';
import { closeProfile } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 4848;
const app = express();
app.use(express.json({ limit: '2mb' }));
// Schutz-Header: nicht in fremde Seiten einbetten (Clickjacking), Dateitypen nicht raten, keine Adressen weitergeben
app.use((req, res, next) => {
  res.set({ 'X-Frame-Options': 'SAMEORIGIN', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' });
  next();
});
// Ändernde Anfragen nur von der eigenen Oberfläche (nicht von einer fremden Webseite im selben Browser)
app.use('/api', (req, res, next) => {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return next();
  const origin = req.headers.origin;
  if (origin && origin !== 'null') {
    let host = ''; try { host = new URL(origin).host; } catch { /* ungültig */ }
    if (host !== req.headers.host) return res.status(403).json({ error: 'Anfrage von fremder Seite abgelehnt' });
  } else if (origin === 'null') return res.status(403).json({ error: 'Anfrage von fremder Seite abgelehnt' });
  next();
});

// ---------- Profil & Anmeldung ----------
// Beim ersten Start legt man ein Profil an (E-Mail + Passwort). Danach genügt das Passwort.
// Die Anmeldung schützt die Daten auch, wenn Handy & Co. im WLAN zugreifen.
const hashPw = (pw, salt) => crypto.scryptSync(String(pw), salt, 64).toString('hex');
const SESS_FILE = path.join(DATA_DIR, 'sitzungen.json');
// Sitzungen: Token-Hash → Art der Anmeldung
const sessions = (() => {
  const raw = fs.existsSync(SESS_FILE) ? JSON.parse(fs.readFileSync(SESS_FILE, 'utf8')) : {};
  return new Map(Array.isArray(raw) ? raw.map(h => [h, 'full']) : Object.entries(raw));
})();
const saveSessions = () => fs.writeFileSync(SESS_FILE, JSON.stringify(Object.fromEntries([...sessions].slice(-200))));
const scopeOf = req => { const t = cookieToken(req); return profile() && t ? sessions.get(tokHash(t)) || null : null; };
const cookieToken = req => (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith('fz='))?.slice(3);
const tokHash = t => crypto.createHash('sha256').update(t).digest('hex');
const profile = () => readProfiles().find(p => p.id === MAIN_PROFILE);
export const hasProfile = () => !!profile();
export function issueSession() { const t = crypto.randomBytes(32).toString('hex'); sessions.set(tokHash(t), 'full'); saveSessions(); return t; }
function login(res, scope = 'full') {
  const t = crypto.randomBytes(32).toString('hex');
  sessions.set(tokHash(t), scope); saveSessions();
  res.setHeader('Set-Cookie', `fz=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 180}`);
}
const recoveryCode = () => Array.from({ length: 4 }, () => crypto.randomBytes(3).toString('hex').toUpperCase()).join('-');
const pwOk = pw => typeof pw === 'string' && pw.length >= 8;
const sameHash = (a, b) => { const x = Buffer.from(String(a), 'hex'), y = Buffer.from(String(b || ''), 'hex'); return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y); };
const attempts = new Map();
const throttled = (req, res) => {
  const a = attempts.get(req.ip) || { n: 0, until: 0 };
  if (Date.now() < a.until) { res.status(429).json({ error: 'Zu viele Versuche – bitte kurz warten.' }); return null; }
  return a;
};
const failed = (req, a) => { a.n++; if (a.n >= 5) a.until = Date.now() + 30e3 * (a.n - 4); attempts.set(req.ip, a); };

app.get('/api/auth/status', (req, res) => {
  const t = cookieToken(req); const p = profile();
  const scope = scopeOf(req);
  res.json({ configured: !!p, loggedIn: !!scope, email: p?.email || null, name: p?.name || null });
});
app.post('/api/auth/setup', (req, res) => {
  if (profile()) return res.status(400).json({ error: 'Es gibt bereits ein Profil.' });
  const { email, name = '', password } = req.body;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) return res.status(400).json({ error: 'Bitte eine gültige E-Mail-Adresse eingeben.' });
  if (!pwOk(password)) return res.status(400).json({ error: 'Das Passwort muss mindestens 8 Zeichen haben.' });
  const salt = crypto.randomBytes(16).toString('hex'); const code = recoveryCode(); const rsalt = crypto.randomBytes(16).toString('hex');
  writeProfiles([{ id: MAIN_PROFILE, email: email.trim(), name: name.trim(), salt, hash: hashPw(password, salt), rsalt, rhash: hashPw(code, rsalt), created: new Date().toISOString() }]);
  setSetting('owner_name', name.trim());
  login(res); res.json({ ok: true, recoveryCode: code });
});
app.post('/api/auth/login', (req, res) => {
  const a = throttled(req, res); if (!a) return;
  const p = profile();
  if (p && sameHash(hashPw(req.body.password || '', p.salt), p.hash)) { attempts.delete(req.ip); login(res); return res.json({ ok: true }); }
  failed(req, a); res.status(401).json({ error: 'Falsches Passwort' });
});
// Passwort vergessen: mit dem Wiederherstellungscode (bei der Einrichtung angezeigt) neues Passwort setzen
app.post('/api/auth/reset', (req, res) => {
  const a = throttled(req, res); if (!a) return;
  const p = profile(); const code = String(req.body.code || '').trim().toUpperCase();
  if (!p || !sameHash(hashPw(code, p.rsalt), p.rhash)) { failed(req, a); return res.status(401).json({ error: 'Wiederherstellungscode ist falsch.' }); }
  if (!pwOk(req.body.password)) return res.status(400).json({ error: 'Das Passwort muss mindestens 8 Zeichen haben.' });
  p.salt = crypto.randomBytes(16).toString('hex'); p.hash = hashPw(req.body.password, p.salt);
  writeProfiles([p]); sessions.clear(); saveSessions(); login(res); res.json({ ok: true });
});
app.post('/api/auth/logout', (req, res) => {
  const t = cookieToken(req); if (t) { sessions.delete(tokHash(t)); saveSessions(); }
  res.setHeader('Set-Cookie', 'fz=; Path=/; Max-Age=0'); res.json({ ok: true });
});
const requireAuth = (req, res, next) => (scopeOf(req) ? next() : res.status(401).json({ error: 'Nicht angemeldet' }));
app.put('/api/profile', requireAuth, (req, res) => {
  const p = profile();
  if (req.body.newPassword) {
    if (!sameHash(hashPw(req.body.password || '', p.salt), p.hash)) return res.status(400).json({ error: 'Aktuelles Passwort ist falsch.' });
    if (!pwOk(req.body.newPassword)) return res.status(400).json({ error: 'Das neue Passwort muss mindestens 8 Zeichen haben.' });
    p.salt = crypto.randomBytes(16).toString('hex'); p.hash = hashPw(req.body.newPassword, p.salt);
    sessions.clear(); login(res); // alle anderen Geräte abmelden, dieses bleibt angemeldet
  }
  if (req.body.email) p.email = req.body.email.trim();
  if ('name' in req.body) p.name = req.body.name.trim();
  writeProfiles([p]); res.json({ ok: true });
});
app.get('/api/eb/callback', async (req, res) => {
  const page = (title, text) => res.send(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><body style="font:16px system-ui;display:grid;place-items:center;min-height:90vh;text-align:center"><div><h2>${title}</h2><p>${text}</p></div>`);
  if (req.query.error) return page('Nicht verbunden', String(req.query.error_description || req.query.error).replace(/[<>&]/g, ''));
  try { const r = await eb.finish(`http://x/?code=${encodeURIComponent(req.query.code || '')}&state=${encodeURIComponent(req.query.state || '')}`); page('Bank verbunden ✓', `${r.accounts.length} Konto/Konten gefunden. Du kannst dieses Fenster schließen und in der Finanzzentrale die Konten zuordnen.`); }
  catch (e) { page('Fehler', String(e.message).replace(/[<>&]/g, '')); }
});
app.use('/api', (req, res, next) => (req.path.startsWith('/auth/') ? next() : requireAuth(req, res, next)));
// Jede erfolgreiche Änderung merken → Geräte-Abgleich lädt sie kurz danach aufs NAS
const NO_CHANGE = /^\/(auth|dav|cloud|reveal|devsync)(\/|$)/;
app.use('/api', (req, res, next) => {
  if (req.method !== 'GET' && !NO_CHANGE.test(req.path)) res.on('finish', () => { if (res.statusCode < 400) dav.markChanged(); });
  next();
});
const INLINE_OK = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic', '.heif', '.bmp', '.tif', '.tiff']);
app.use('/files', requireAuth, (req, res, next) => express.static(filesDir(), {
  dotfiles: 'deny',
  setHeaders: (r, file) => {
    // Eine untergeschobene HTML-/SVG-Datei (z. B. vom NAS oder aus einer E-Mail) darf keinen Code im App-Fenster ausführen
    if (!INLINE_OK.has(path.extname(file).toLowerCase())) r.set({ 'Content-Disposition': 'attachment', 'Content-Security-Policy': "sandbox; default-src 'none'" });
  },
})(req, res, next));
// Oberfläche nie veraltet aus dem Browser-Zwischenspeicher laden (wichtig nach Updates)
const APP_VERSION = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).version;
const sendIndex = (req, res) => res.set('Cache-Control', 'no-cache').type('html').send(fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8').replace(/(app\.(?:js|css))"/g, `$1?v=${APP_VERSION}"`));
app.get(['/', '/index.html'], sendIndex);
app.use(express.static(path.join(__dirname, '..', 'public'), { setHeaders: res => res.set('Cache-Control', 'no-cache') }));

// ---------- Hilfen ----------
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, f, cb) => { const d = path.join(filesDir(), INBOX); fs.mkdirSync(d, { recursive: true }); cb(null, d); },
    filename: (req, f, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(f.originalname).toLowerCase() || ''}`),
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
  preservePath: true, // Ordner-Import: relativen Pfad (z. B. „Rechnungen 2023/…“) behalten
});
// Hilfen für die Ablage der Dateien
const INBOX = '_Eingang';
const rel = abs => path.relative(filesDir(), abs).split(path.sep).join('/');
const absFile = r => { const a = path.resolve(filesDir(), r); if (!a.startsWith(path.resolve(filesDir()) + path.sep)) throw new Error('Ungültiger Pfad'); return a; };
const safeName = s => { let n = String(s || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').replace(/[. ]+$/, '').slice(0, 50); if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(n)) n = '_' + n; return n || 'Beleg'; };
function moveInto(relPath, dir, base) {
  const src = absFile(relPath), ext = path.extname(src).toLowerCase();
  fs.mkdirSync(path.join(filesDir(), dir), { recursive: true });
  let target = `${dir}/${base}${ext}`, n = 2;
  while (fs.existsSync(absFile(target)) && absFile(target) !== src) target = `${dir}/${base} (${n++})${ext}`;
  if (absFile(target) !== src) fs.renameSync(src, absFile(target));
  return target;
}
// Beleg-Datei in den passenden Ordner verschieben und sprechend benennen: "Steuerjahr 2026/2026-11-20_REWE Markt.pdf"
function fileReceipt(id) {
  const r = db.prepare('SELECT r.*, f.name folder_name FROM receipts r LEFT JOIN folders f ON f.id=r.folder_id WHERE r.id=?').get(id);
  if (!r?.file || !fs.existsSync(absFile(r.file))) return;
  const base = `${r.date || 'ohne Datum'}_${safeName(r.vendor || r.original_name?.replace(/\.[^.]+$/, ''))}${r.type === 'income' ? '_Einnahme' : ''}`;
  const target = moveInto(r.file, safeName(r.folder_name || 'Ohne Ordner'), base);
  if (target !== r.file) db.prepare('UPDATE receipts SET file=? WHERE id=?').run(target, id);
  cloud.markDirty();
}
const memUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 20 * 1024 * 1024 } });
const wrap = fn => (req, res) => Promise.resolve(fn(req, res)).catch(e => { console.error(e); res.status(500).json({ error: e.message }); });
function lanUrls() { return lanUrlList(); }
const lanUrlList = () => Object.values(os.networkInterfaces()).flat()
  .filter(i => i && i.family === 'IPv4' && !i.internal).map(i => `http://${i.address}:${PORT}`);

// Generisches CRUD für einfache Tabellen
function crud(name, table, fields) {
  app.get(`/api/${name}`, (req, res) => res.json(db.prepare(`SELECT * FROM ${table} ORDER BY id`).all()));
  app.post(`/api/${name}`, (req, res) => {
    const f = fields.filter(k => k in req.body);
    const r = db.prepare(`INSERT INTO ${table}(${f.join(',')}) VALUES(${f.map(() => '?').join(',')})`).run(...f.map(k => req.body[k] ?? null));
    res.json(db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(r.lastInsertRowid));
  });
  app.put(`/api/${name}/:id`, (req, res) => {
    const f = fields.filter(k => k in req.body);
    if (f.length) db.prepare(`UPDATE ${table} SET ${f.map(k => `${k}=?`).join(',')} WHERE id=?`).run(...f.map(k => req.body[k] ?? null), req.params.id);
    res.json(db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(req.params.id));
  });
  app.delete(`/api/${name}/:id`, (req, res) => { db.prepare(`DELETE FROM ${table} WHERE id=?`).run(req.params.id); res.json({ ok: true }); });
}
crud('spaces', 'spaces', ['name', 'kind', 'color', 'sort']);
crud('categories', 'categories', ['space_id', 'name', 'icon', 'color', 'budget', 'kind', 'keywords']);
crud('accounts', 'accounts', ['name', 'bank', 'iban', 'space_id', 'opening_balance', 'color']);
crud('folders', 'folders', ['name', 'year', 'space_id']);
crud('vehicles', 'vehicles', ['name', 'plate', 'business', 'measure', 'battery_kwh', 'loss_pct']);

// ---------- Übersicht / Einstellungen ----------
app.get('/api/meta', wrap(async (req, res) => {
  const urls = lanUrls();
  res.json({
    spaces: db.prepare('SELECT * FROM spaces ORDER BY sort,id').all(),
    categories: db.prepare('SELECT * FROM categories ORDER BY space_id, kind DESC, name').all(),
    accounts: db.prepare(`SELECT a.*, (SELECT COUNT(*) FROM transactions t WHERE t.account_id=a.id) tx_count,
      COALESCE(a.balance, a.opening_balance + (SELECT COALESCE(SUM(amount),0) FROM transactions t WHERE t.account_id=a.id)) current_balance
      FROM accounts a ORDER BY id`).all(),
    folders: db.prepare('SELECT f.*, (SELECT COUNT(*) FROM receipts r WHERE r.folder_id=f.id) count FROM folders f ORDER BY year DESC, name').all(),
    vehicles: db.prepare('SELECT * FROM vehicles').all(),
    settings: { kwh_price: getSetting('kwh_price', 0.3), fints_product_id: getSetting('fints_product_id', ''), sync_hours: getSetting('sync_hours', 4),
      owner_name: getSetting('owner_name', ''), owner_address: getSetting('owner_address', ''), company_name: getSetting('company_name', ''), dashboard: getSetting('dashboard', null) },
    lan: urls,
    qr: urls[0] ? await QRCode.toDataURL(urls[0] + '/#/scanner', { margin: 1, width: 220 }) : null,
    dataDir: DATA_DIR,
  });
}));
// Handyscanner: alle Adressen im WLAN mit QR-Code (für die Seite „Handyscanner“)
app.get('/api/phone', wrap(async (req, res) => {
  const list = [];
  for (const u of lanUrls()) list.push({ url: u, qr: await QRCode.toDataURL(u + '/#/scanner', { margin: 1, width: 360 }) });
  res.json({ urls: list });
}));
app.put('/api/settings', (req, res) => {
  for (const k of ['kwh_price', 'fints_product_id', 'sync_hours', 'owner_name', 'owner_address', 'company_name', 'dashboard']) if (k in req.body) setSetting(k, req.body[k]);
  if ('sync_hours' in req.body) fints.startAutoSync();
  res.json({ ok: true });
});

app.get('/api/dashboard', (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  const space = req.query.space ? +req.query.space : null;
  const sf = space ? 'AND COALESCE(t.space_id,a.space_id)=?' : '';
  const sp = space ? [space] : [];
  const sums = db.prepare(`SELECT SUM(CASE WHEN amount>0 THEN amount END) income, SUM(CASE WHEN amount<0 THEN -amount END) expense
    FROM transactions t JOIN accounts a ON a.id=t.account_id WHERE substr(date,1,7)=? ${sf}`).get(month, ...sp);
  const byCat = db.prepare(`SELECT c.id, c.name, c.icon, c.color, c.budget, c.kind, c.space_id, COALESCE(SUM(-t.amount),0) spent
    FROM categories c LEFT JOIN transactions t ON t.category_id=c.id AND substr(t.date,1,7)=? AND t.amount<0
    WHERE c.kind='expense' ${space ? 'AND c.space_id=?' : ''} GROUP BY c.id ORDER BY spent DESC`).all(month, ...sp);
  const uncategorized = db.prepare(`SELECT COALESCE(SUM(-amount),0) s, COUNT(*) n FROM transactions t JOIN accounts a ON a.id=t.account_id
    WHERE category_id IS NULL AND amount<0 AND substr(date,1,7)=? ${sf}`).get(month, ...sp);
  const trend = db.prepare(`SELECT substr(date,1,7) m, SUM(CASE WHEN amount>0 THEN amount ELSE 0 END) income, SUM(CASE WHEN amount<0 THEN -amount ELSE 0 END) expense
    FROM transactions t JOIN accounts a ON a.id=t.account_id WHERE date >= date(?||'-01','-11 months') AND substr(date,1,7)<=? ${sf} GROUP BY m ORDER BY m`).all(month, month, ...sp);
  const recent = db.prepare(`SELECT t.*, a.name account_name FROM transactions t JOIN accounts a ON a.id=t.account_id WHERE 1=1 ${sf} ORDER BY date DESC, t.id DESC LIMIT 8`).all(...sp);
  const subs = listSubscriptions().filter(s => s.status === 'active' && (!space || s.space_id === space));
  const monthlySubs = subs.reduce((s, x) => s + Math.abs(x.amount) * ({ weekly: 4.33, monthly: 1, quarterly: 1 / 3, halfyearly: 1 / 6, yearly: 1 / 12 }[x.interval] || 1), 0);
  const openReceipts = db.prepare("SELECT COUNT(*) n FROM receipts WHERE status IN ('review','processing')").get().n;
  const openInvoices = db.prepare("SELECT COUNT(*) n, COALESCE(SUM(gross),0) s FROM receipts WHERE type='income' AND paid=0").get();
  res.json({ month, income: sums.income || 0, expense: sums.expense || 0, byCat, uncategorized, trend, recent, monthlySubs, subCount: subs.length, openReceipts, openInvoices });
});

// ---------- Umsätze ----------
app.get('/api/transactions', (req, res) => {
  const w = []; const p = [];
  if (req.query.account) { w.push('t.account_id=?'); p.push(req.query.account); }
  if (req.query.space) { w.push('COALESCE(t.space_id,a.space_id)=?'); p.push(req.query.space); }
  if (req.query.category === 'none') w.push('t.category_id IS NULL');
  else if (req.query.category) { w.push('t.category_id=?'); p.push(req.query.category); }
  if (req.query.month) { w.push('substr(t.date,1,7)=?'); p.push(req.query.month); }
  if (req.query.year) { w.push('substr(t.date,1,4)=?'); p.push(String(req.query.year)); }
  if (req.query.dir === 'in') w.push('t.amount>0'); if (req.query.dir === 'out') w.push('t.amount<0');
  if (req.query.q) { w.push('(t.counterparty LIKE ? OR t.purpose LIKE ? OR t.note LIKE ?)'); const q = `%${req.query.q}%`; p.push(q, q, q); }
  const rows = db.prepare(`SELECT t.*, a.name account_name, COALESCE(t.space_id,a.space_id) eff_space,
    (SELECT id FROM receipts r WHERE r.transaction_id=t.id LIMIT 1) receipt_id
    FROM transactions t JOIN accounts a ON a.id=t.account_id ${w.length ? 'WHERE ' + w.join(' AND ') : ''}
    ORDER BY t.date DESC, t.id DESC LIMIT 1000`).all(...p);
  res.json(rows);
});
app.post('/api/transactions', (req, res) => {
  const { account_id, date, amount, counterparty = '', purpose = '', category_id = null, space_id = null } = req.body;
  const r = db.prepare('INSERT INTO transactions(account_id,date,amount,counterparty,purpose,category_id,space_id,hash) VALUES(?,?,?,?,?,?,?,?)')
    .run(account_id, date, +amount, counterparty, purpose, category_id, space_id, crypto.randomUUID());
  res.json({ id: Number(r.lastInsertRowid) });
});
app.put('/api/transactions/:id', (req, res) => {
  const f = ['category_id', 'space_id', 'note', 'counterparty', 'purpose', 'amount', 'date', 'account_id'].filter(k => k in req.body);
  if (f.length) db.prepare(`UPDATE transactions SET ${f.map(k => `${k}=?`).join(',')} WHERE id=?`).run(...f.map(k => req.body[k] ?? null), req.params.id);
  // Regel lernen: Kategorie für gleichen Empfänger merken
  if (req.body.learn && req.body.category_id) {
    const t = db.prepare('SELECT counterparty FROM transactions WHERE id=?').get(req.params.id);
    const key = (t.counterparty || '').toLowerCase().split(/\s+/).slice(0, 2).join(' ').trim();
    if (key.length > 2) {
      const c = db.prepare('SELECT keywords FROM categories WHERE id=?').get(req.body.category_id);
      const kws = new Set((c.keywords || '').split(',').map(s => s.trim()).filter(Boolean)); kws.add(key);
      db.prepare('UPDATE categories SET keywords=? WHERE id=?').run([...kws].join(','), req.body.category_id);
      db.prepare('UPDATE transactions SET category_id=? WHERE category_id IS NULL AND lower(counterparty) LIKE ?').run(req.body.category_id, `${key}%`);
    }
  }
  res.json({ ok: true });
});
app.delete('/api/transactions/:id', (req, res) => { db.prepare('DELETE FROM transactions WHERE id=?').run(req.params.id); res.json({ ok: true }); });

app.post('/api/accounts/:id/import', memUpload.single('file'), wrap(async (req, res) => {
  const acc = db.prepare('SELECT * FROM accounts WHERE id=?').get(req.params.id);
  const rows = parseStatement(req.file.buffer, req.file.originalname.toLowerCase());
  const cats = db.prepare('SELECT * FROM categories').all();
  const ins = db.prepare('INSERT OR IGNORE INTO transactions(account_id,date,amount,counterparty,purpose,hash,category_id,space_id) VALUES(?,?,?,?,?,?,?,?)');
  const seen = new Map(); let n = 0;
  for (const t of rows) {
    const k = `${t.date}|${t.amount}|${t.counterparty}|${t.purpose}`; const occ = (seen.get(k) || 0) + 1; seen.set(k, occ);
    const cat = fints.autoCategory(cats, t, acc.space_id);
    n += ins.run(acc.id, t.date, t.amount, t.counterparty, t.purpose, txHash(acc.id, t, occ), cat?.id ?? null, cat?.space_id ?? acc.space_id).changes;
  }
  res.json({ total: rows.length, imported: n });
}));

// ---------- Live-Bankanbindung (FinTS) ----------
app.get('/api/bank/presets', (req, res) => res.json(fints.BANK_PRESETS));
app.get('/api/bank/connections', (req, res) => res.json(fints.listConnections()));
app.post('/api/bank/connections', wrap(async (req, res) => {
  const id = fints.createConnection(req.body);
  try {
    const r = await fints.setup(id);
    if (r.ok === false) fints.deleteConnection(id);
    res.json({ id, ...r });
  } catch (e) { fints.deleteConnection(id); throw e; }
}));
app.post('/api/bank/connections/:id/setup', wrap(async (req, res) => res.json(await fints.setup(+req.params.id, req.body))));
app.post('/api/bank/connections/:id/tan', wrap(async (req, res) => res.json(await fints.submitTan(+req.params.id, req.body.tan))));
app.post('/api/bank/connections/:id/link', (req, res) => { fints.linkAccounts(+req.params.id, req.body.accounts); res.json({ ok: true }); });
app.post('/api/bank/connections/:id/sync', wrap(async (req, res) => res.json(await fints.syncConnection(+req.params.id))));
app.post('/api/bank/connections/:id/pin', (req, res) => { fints.setPin(+req.params.id, req.body.pin, req.body.remember); res.json({ ok: true }); });
app.delete('/api/bank/connections/:id', (req, res) => { fints.deleteConnection(+req.params.id); res.json({ ok: true }); });

// ---------- Belege / Rechnungen ----------
const yearFolder = (date, type) => {
  const y = +(date || new Date().toISOString()).slice(0, 4);
  let f = db.prepare('SELECT id FROM folders WHERE year=? ORDER BY id LIMIT 1').get(y);
  if (!f) f = { id: Number(db.prepare('INSERT INTO folders(name,year) VALUES(?,?)').run(`Steuerjahr ${y}`, y).lastInsertRowid) };
  return f.id;
};
function suggestTransaction(r) {
  if (!r.gross || !r.date) return null;
  const amt = r.type === 'income' ? r.gross : -r.gross;
  return db.prepare(`SELECT id FROM transactions WHERE abs(amount-?)<0.01 AND abs(julianday(date)-julianday(?))<=10
    AND id NOT IN (SELECT transaction_id FROM receipts WHERE transaction_id IS NOT NULL) ORDER BY abs(julianday(date)-julianday(?)) LIMIT 1`).get(amt, r.date, r.date)?.id ?? null;
}
async function processReceipt(id, pageImages = null) {
  const r = db.prepare('SELECT * FROM receipts WHERE id=?').get(id);
  try {
    let text = '';
    if (pageImages) {
      // Gescannte Seiten: Texterkennung auf den Fotos, danach Fotos löschen (das PDF bleibt)
      for (const img of pageImages) text += (await extractText(img, 'image/jpeg')) + '\n';
      pageImages.forEach(f => fs.rmSync(f, { force: true }));
    } else text = await extractText(absFile(r.file), r.mime);
    if (r.type === 'auto') {
      // Eigene Rechnung (Einnahme), wenn der eigene Firmen-/Name im Briefkopf steht; sonst Ausgabe
      // Einnahme, wenn der eigene Name ganz oben im Briefkopf steht – nicht, wenn er in der Empfängerzeile („An: …“) steht
      const ls = text.split('\n').map(l => l.trim()).filter(Boolean);
      const own = [getSetting('company_name', ''), getSetting('owner_name', '')].filter(n => n && n.length > 3).map(n => n.toLowerCase());
      const idx = ls.findIndex(l => own.some(n => l.toLowerCase().includes(n)));
      const inRecipient = idx >= 0 && (/^(an|kunde|rechnungsempf|empf|bill to)/i.test(ls[idx]) || /^(an|kunde|rechnungsempf|empf)\b/i.test(ls[idx - 1] || ''));
      const isIncome = (idx >= 0 && idx <= 3 && !inRecipient && /rechnung|invoice/i.test(text)) || /\bgutschrift\b/i.test(text);
      r.type = isIncome ? 'income' : 'expense';
      db.prepare('UPDATE receipts SET type=? WHERE id=?').run(r.type, id);
    }
    const cats = db.prepare("SELECT * FROM categories WHERE kind=?").all(r.type);
    const p = parseReceipt(text, cats, r.type);
    const cat = p.category_id ? cats.find(c => c.id === p.category_id) : null;
    const merged = {
      vendor: r.vendor || p.vendor, date: r.date || p.date, gross: r.gross ?? p.gross, net: r.net ?? p.net, vat: r.vat ?? p.vat,
      vat_rate: r.vat_rate ?? p.vat_rate, invoice_no: r.invoice_no || p.invoice_no, category_id: r.category_id ?? p.category_id,
      space_id: r.space_id ?? cat?.space_id ?? null,
    };
    // Ordner: erkanntes Datum, sonst Jahreszahl aus dem importierten Ordnerpfad (z. B. „Rechnungen 2023/…“)
    const pathYear = (r.original_name || '').match(/(?:^|\D)(20\d{2})(?:\D|$)/)?.[1];
    const folder = r.folder_id ?? yearFolder(merged.date || (pathYear ? `${pathYear}-01-01` : null));
    const tx = suggestTransaction({ ...merged, type: r.type });
    db.prepare(`UPDATE receipts SET vendor=?,date=?,gross=?,net=?,vat=?,vat_rate=?,invoice_no=?,category_id=?,space_id=?,folder_id=?,
      transaction_id=COALESCE(transaction_id,?), ocr_text=?, status='review' WHERE id=?`)
      .run(merged.vendor, merged.date, merged.gross, merged.net, merged.vat, merged.vat_rate, merged.invoice_no, merged.category_id, merged.space_id, folder, tx, text.slice(0, 20000), id);
    fileReceipt(id);
  } catch (e) {
    console.error('OCR', e.message);
    db.prepare("UPDATE receipts SET type=CASE WHEN type='auto' THEN 'expense' ELSE type END WHERE id=?").run(id);
    db.prepare("UPDATE receipts SET status='review', folder_id=COALESCE(folder_id,?), note=? WHERE id=?").run(yearFolder(r.date), 'Automatische Erkennung fehlgeschlagen – bitte Daten manuell eintragen.', id);
  }
}
// Erkennung nacheinander abarbeiten (schont den Rechner)
let queue = Promise.resolve();
const enqueue = (id, pages = null) => { queue = queue.then(() => processReceipt(id, pages)); };

app.get('/api/receipts', (req, res) => {
  const w = []; const p = [];
  if (req.query.folder) { w.push('r.folder_id=?'); p.push(req.query.folder); }
  if (req.query.status) { w.push('r.status=?'); p.push(req.query.status); }
  if (req.query.category) { w.push('r.category_id=?'); p.push(req.query.category); }
  if (req.query.q) { w.push('(r.vendor LIKE ? OR r.ocr_text LIKE ? OR r.note LIKE ?)'); const q = `%${req.query.q}%`; p.push(q, q, q); }
  res.json(db.prepare(`SELECT r.id,r.folder_id,r.space_id,r.category_id,r.transaction_id,r.type,r.file,r.original_name,r.mime,r.vendor,r.invoice_no,
    r.date,r.gross,r.net,r.vat_rate,r.vat,r.status,r.note,r.created_at,r.paid,r.due_date,r.pages FROM receipts r ${w.length ? 'WHERE ' + w.join(' AND ') : ''} ORDER BY COALESCE(r.date,r.created_at) DESC LIMIT 2000`).all(...p));
});
app.post('/api/receipts', upload.array('files', 200), (req, res) => {
  const { folder_id = null, type = 'expense', category_id = null, space_id = null } = req.body;
  const ins = db.prepare('INSERT INTO receipts(folder_id,type,category_id,space_id,file,original_name,mime,status) VALUES(?,?,?,?,?,?,?,?)');
  const ids = (req.files || []).map(f => Number(ins.run(folder_id || null, type, category_id || null, space_id || null, rel(f.path), f.originalname, f.mimetype, 'processing').lastInsertRowid));
  ids.forEach(id => enqueue(id));
  res.json({ ids });
});

// Scanner: mehrere Fotos (Seiten) → ein PDF, Texterkennung auf den Seiten
app.post('/api/scan', upload.array('pages', 20), wrap(async (req, res) => {
  const pages = req.files || [];
  if (!pages.length) return res.status(400).json({ error: 'Keine Seiten empfangen' });
  const pdf = await PDFDocument.create();
  for (const p of pages) {
    const bytes = new Uint8Array(fs.readFileSync(p.path)); // eigene Kopie (Node-Buffer teilen sich Speicher)
    const img = /png/i.test(p.mimetype) ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
    // Seite hat die Form des Belegs (kein A4): Größe aus der Bildauflösung (~200 dpi)
    const w = img.width * 72 / 200, h = img.height * 72 / 200;
    pdf.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h });
  }
  pdf.setTitle(req.body.title || 'Scan'); pdf.setCreator('Finanzzentrale Scanner');
  const name = `${INBOX}/${Date.now()}-${crypto.randomBytes(4).toString('hex')}.pdf`;
  fs.writeFileSync(absFile(name), await pdf.save());
  const { folder_id = null, type = 'expense', category_id = null, space_id = null } = req.body;
  const id = Number(db.prepare('INSERT INTO receipts(folder_id,type,category_id,space_id,file,original_name,mime,status,pages) VALUES(?,?,?,?,?,?,?,?,?)')
    .run(folder_id || null, type, category_id || null, space_id || null, name, `Scan ${new Date().toLocaleDateString('de-DE')}.pdf`, 'application/pdf', 'processing', pages.length).lastInsertRowid);
  enqueue(id, pages.map(p => p.path));
  res.json({ id, pages: pages.length });
}));

// Rechnung / Beleg manuell erfassen (z. B. eigene Ausgangsrechnung), Datei optional
app.post('/api/receipts/manual', upload.single('file'), (req, res) => {
  const b = req.body; const n = v => (v === '' || v == null ? null : +v);
  const folder = b.folder_id ? +b.folder_id : yearFolder(b.date);
  const r = db.prepare(`INSERT INTO receipts(folder_id,type,category_id,space_id,file,original_name,mime,vendor,invoice_no,date,due_date,gross,net,vat_rate,vat,note,paid,status)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'done')`).run(folder, b.type || 'income', n(b.category_id), n(b.space_id), req.file ? rel(req.file.path) : null, req.file?.originalname ?? null,
    req.file?.mimetype ?? null, b.vendor || '', b.invoice_no || '', b.date || null, b.due_date || null, n(b.gross), n(b.net), n(b.vat_rate), n(b.vat), b.note || '', b.paid === 'false' || b.paid === '0' ? 0 : 1);
  fileReceipt(Number(r.lastInsertRowid));
  res.json({ id: Number(r.lastInsertRowid) });
});
app.put('/api/receipts/:id', (req, res) => {
  const f = ['folder_id', 'space_id', 'category_id', 'transaction_id', 'type', 'vendor', 'invoice_no', 'date', 'gross', 'net', 'vat_rate', 'vat', 'status', 'note', 'paid', 'due_date'].filter(k => k in req.body);
  if (f.length) db.prepare(`UPDATE receipts SET ${f.map(k => `${k}=?`).join(',')} WHERE id=?`).run(...f.map(k => req.body[k] === '' ? null : req.body[k]), req.params.id);
  try { fileReceipt(+req.params.id); } catch (e) { console.error('Ablage', e.message); }
  res.json(db.prepare('SELECT * FROM receipts WHERE id=?').get(req.params.id));
});
app.post('/api/receipts/:id/reprocess', (req, res) => {
  db.prepare("UPDATE receipts SET status='processing', vendor='', date=NULL, gross=NULL, net=NULL, vat=NULL, vat_rate=NULL WHERE id=?").run(req.params.id);
  enqueue(+req.params.id); res.json({ ok: true });
});
app.delete('/api/receipts/:id', (req, res) => {
  const r = db.prepare('SELECT file FROM receipts WHERE id=?').get(req.params.id);
  if (r?.file) fs.rmSync(absFile(r.file), { force: true });
  db.prepare('DELETE FROM receipts WHERE id=?').run(req.params.id); res.json({ ok: true });
});
app.get('/api/receipts/:id/matches', (req, res) => {
  const r = db.prepare('SELECT * FROM receipts WHERE id=?').get(req.params.id);
  if (!r?.gross) return res.json([]);
  const amt = r.type === 'income' ? r.gross : -r.gross;
  res.json(db.prepare(`SELECT t.*, a.name account_name FROM transactions t JOIN accounts a ON a.id=t.account_id
    WHERE abs(t.amount-?) < 0.02 * abs(?) + 0.01 ORDER BY abs(julianday(t.date)-julianday(COALESCE(?, date('now')))) LIMIT 10`).all(amt, amt, r.date));
});

function folderSummary(folderId) {
  const f = db.prepare('SELECT * FROM folders WHERE id=?').get(folderId);
  const rows = db.prepare('SELECT type, category_id, COUNT(*) n, SUM(gross) gross, SUM(net) net, SUM(vat) vat FROM receipts WHERE folder_id=? GROUP BY type, category_id').all(folderId);
  const tot = t => rows.filter(r => r.type === t).reduce((a, r) => ({ n: a.n + r.n, gross: a.gross + (r.gross || 0), net: a.net + (r.net || 0), vat: a.vat + (r.vat || 0) }), { n: 0, gross: 0, net: 0, vat: 0 });
  const charging = f?.year ? db.prepare(`SELECT COUNT(*) n, COALESCE(SUM(kwh),0) kwh, COALESCE(SUM(cost),0) cost FROM charging c LEFT JOIN vehicles v ON v.id=c.vehicle_id
    WHERE status='done' AND substr(start_at,1,4)=? AND COALESCE(v.business,1)=1`).get(String(f.year)) : null;
  return { folder: f, byCategory: rows, expense: tot('expense'), income: tot('income'), charging };
}
app.get('/api/folders/:id/summary', (req, res) => res.json(folderSummary(req.params.id)));

const csvCell = v => { let s = v == null ? '' : typeof v === 'number' ? v.toFixed(2).replace('.', ',') : String(v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
app.get('/api/folders/:id/export', (req, res) => {
  // Aufbau wie für Finanzamt / Steuerberatung üblich:
  //   01_Einnahmen/…  02_Ausgaben/<Kategorie>/…  03_Fahrzeug_E-Auto/…  EUER_Uebersicht.csv  Belegliste.csv  Zusammenfassung.txt
  const s = folderSummary(req.params.id);
  const cats = Object.fromEntries(db.prepare('SELECT id,name FROM categories').all().map(c => [c.id, c.name]));
  const recs = db.prepare('SELECT * FROM receipts WHERE folder_id=? ORDER BY type DESC, date').all(req.params.id);
  const safe = s.folder.name.replace(/[^\w\- äöüÄÖÜß]/g, '_');
  const clean = t => String(t || '').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  res.attachment(`${safe}.zip`);
  const zip = archiver('zip', { zlib: { level: 6 } });
  zip.pipe(res);
  const lines = [['Nr', 'Art', 'Datum', 'Lieferant/Kunde', 'Rechnungsnr', 'Kategorie', 'Netto', 'USt-Satz %', 'USt', 'Brutto', 'Bezahlt', 'Datei im Export', 'Notiz'].join(';')];
  const euer = new Map();
  recs.forEach((r, i) => {
    const catName = cats[r.category_id] || (r.type === 'income' ? 'Einnahmen' : 'Sonstige Ausgaben');
    const dir = r.type === 'income' ? '01_Einnahmen' : `02_Ausgaben/${clean(catName)}`;
    const fname = !r.file ? '' : `${dir}/${String(i + 1).padStart(3, '0')}_${r.date || 'ohne-Datum'}_${clean(r.vendor || 'Beleg').replace(/ /g, '_')}${path.extname(r.file)}`;
    if (r.file && fs.existsSync(absFile(r.file))) zip.file(absFile(r.file), { name: fname });
    lines.push([String(i + 1), r.type === 'income' ? 'Einnahme' : 'Ausgabe', r.date, r.vendor, r.invoice_no, catName, r.net, r.vat_rate == null ? '' : String(r.vat_rate), r.vat, r.gross, r.paid === 0 ? 'nein' : 'ja', fname || '(ohne Datei)', r.note].map(csvCell).join(';'));
    const k = `${r.type === 'income' ? 'Betriebseinnahmen' : 'Betriebsausgaben'};${catName}`;
    const e = euer.get(k) || { n: 0, net: 0, vat: 0, gross: 0 };
    e.n++; e.net += r.net ?? r.gross ?? 0; e.vat += r.vat || 0; e.gross += r.gross || 0; euer.set(k, e);
  });
  zip.append('﻿' + lines.join('\r\n'), { name: 'Belegliste.csv' });
  if (s.folder.year) {
    const ch = db.prepare(`SELECT c.*, v.name vname, v.plate FROM charging c LEFT JOIN vehicles v ON v.id=c.vehicle_id WHERE status='done' AND substr(start_at,1,4)=? ORDER BY start_at`).all(String(s.folder.year));
    if (ch.length) {
      const l = [['Datum Start', 'Datum Ende', 'Fahrzeug', 'Kennzeichen', 'Zähler Start kWh', 'Zähler Ende kWh', 'Akku Start %', 'Akku Ende %', 'Akkugröße kWh', 'Ladeverluste %', 'Geladen kWh', 'Preis €/kWh', 'Kosten €'].join(';')];
      ch.forEach(c => {
        l.push([c.start_at, c.end_at, c.vname, c.plate, c.meter_start, c.meter_end, c.soc_start, c.soc_end, c.battery_kwh, c.loss_pct, c.kwh, c.price_kwh, c.cost].map(csvCell).join(';'));
        for (const [k, lbl] of [['photo_start', 'vorher'], ['photo_end', 'nachher']]) if (c[k] && fs.existsSync(absFile(c[k]))) zip.file(absFile(c[k]), { name: `03_Fahrzeug_E-Auto/Zaehlerfotos/${c.start_at.slice(0, 10)}_${c.id}_${lbl}${path.extname(c[k])}` });
      });
      const sum = ch.reduce((a, c) => ({ kwh: a.kwh + (c.kwh || 0), cost: a.cost + (c.cost || 0) }), { kwh: 0, cost: 0 });
      l.push(['', '', '', '', '', '', '', '', '', 'Summe', sum.kwh, '', sum.cost].map(csvCell).join(';'));
      zip.append('﻿' + l.join('\r\n'), { name: '03_Fahrzeug_E-Auto/Ladeprotokoll_Strom.csv' });
      euer.set('Betriebsausgaben;Ladestrom E-Auto (Eigenbeleg)', { n: ch.length, net: sum.cost, vat: 0, gross: sum.cost });
    }
  }
  const eu = [['Art', 'Kategorie', 'Anzahl', 'Netto €', 'USt/Vorsteuer €', 'Brutto €'].join(';')];
  for (const [k, v] of [...euer].sort()) eu.push([...k.split(';'), String(v.n), v.net, v.vat, v.gross].map(csvCell).join(';'));
  zip.append('﻿' + eu.join('\r\n'), { name: 'EUER_Uebersicht.csv' });
  const e = s.expense, n = s.income;
  const de = v => v.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  zip.append(`Zusammenfassung ${s.folder.name}\r\n\r\nEinnahmen: ${n.n} Belege, Netto ${de(n.net)} €, USt ${de(n.vat)} €, Brutto ${de(n.gross)} €\r\nAusgaben: ${e.n} Belege, Netto ${de(e.net)} €, Vorsteuer ${de(e.vat)} €, Brutto ${de(e.gross)} €\r\n` +
    (s.charging?.n ? `E-Auto Ladestrom: ${s.charging.n} Ladevorgänge, ${de(s.charging.kwh)} kWh, ${de(s.charging.cost)} €\r\n` : '') +
    `\r\nOrdner:\r\n  01_Einnahmen – eigene Rechnungen / Einnahmen\r\n  02_Ausgaben – Belege nach Kategorie\r\n  03_Fahrzeug_E-Auto – Ladeprotokoll mit Zählerfotos\r\n  EUER_Uebersicht.csv – Summen je Kategorie (Grundlage für die Einnahmen-Überschuss-Rechnung)\r\n  Belegliste.csv – alle Belege einzeln\r\n` +
    `\r\nErstellt mit Finanzzentrale am ${new Date().toLocaleDateString('de-DE')}. Angaben ohne Gewähr – bitte vor Abgabe prüfen.\r\n`, { name: 'Zusammenfassung.txt' });
  zip.finalize();
});

// ---------- Bankanbindung über Enable Banking (ohne FinTS-Registrierung) ----------
app.get('/api/eb', (req, res) => res.json({ ...eb.status(), suggestedRedirect: `http://localhost:${req.socket.localPort}/api/eb/callback` }));
app.post('/api/eb/config', wrap(async (req, res) => res.json(await eb.configure(req.body))));
app.get('/api/eb/banks', wrap(async (req, res) => res.json(await eb.banks(req.query.country || 'DE'))));
app.post('/api/eb/start', wrap(async (req, res) => res.json(await eb.start(req.body))));
app.post('/api/eb/finish', wrap(async (req, res) => res.json(await eb.finish(req.body.code))));
app.post('/api/eb/sessions/:id/link', (req, res) => { eb.link(+req.params.id, req.body.accounts || []); res.json({ ok: true }); });
app.post('/api/eb/sessions/:id/sync', wrap(async (req, res) => res.json(await eb.sync(+req.params.id, fints.autoCategory))));
app.delete('/api/eb/sessions/:id', (req, res) => { eb.remove(+req.params.id); res.json({ ok: true }); });

// ---------- Eigene Cloud (Spiegel-Ordner) ----------
const validProfile = f => { try { const p = JSON.parse(fs.readFileSync(f, 'utf8')); const l = Array.isArray(p) ? p : p.profiles || [p]; return l.some(x => x && x.salt && x.hash); } catch { return false; } };
const noLinks = f => { try { return !fs.lstatSync(f).isSymbolicLink(); } catch { return false; } };
const isLocal = req => /^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress || '');
const localOnly = (req, res, next) => (isLocal(req) ? next() : res.status(403).json({ error: 'Das geht nur direkt am PC, nicht vom Handy.' }));
app.get('/api/cloud', (req, res) => res.json({ dir: getSetting('cloud_dir', ''), last: getSetting('cloud_last', null), candidates: cloud.cloudCandidates() }));
app.put('/api/cloud', localOnly, (req, res) => {
  const dir = String(req.body.dir || '').trim();
  if (dir && (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory())) return res.status(400).json({ error: 'Ordner nicht gefunden' });
  const bad = cloud.checkCloudDir(dir); if (bad) return res.status(400).json({ error: bad });
  setSetting('cloud_dir', dir);
  res.json(dir ? cloud.syncNow() : { ok: true });
});
app.post('/api/cloud/sync', (req, res) => res.json(cloud.syncNow()));
app.post('/api/cloud/restore', localOnly, wrap(async (req, res) => {
  const src = cloud.restoreFrom(String(req.body.dir || getSetting('cloud_dir', '')));
  const dbPath = path.join(profileDir(MAIN_PROFILE), 'finanzen.db');
  const filesRoot = filesDir();
  if (!isSqliteFile(src.dbFile)) throw new Error('Die Sicherung ist beschädigt oder keine Datenbank – es wurde nichts verändert.');
  safetyCopy('wiederherstellung');
  closeProfile(MAIN_PROFILE);
  for (const ext of ['', '-wal', '-shm']) fs.rmSync(dbPath + ext, { force: true });
  fs.copyFileSync(src.dbFile, dbPath);
  if (validProfile(src.profile)) fs.copyFileSync(src.profile, path.join(DATA_DIR, 'profile.json'));
  if (fs.existsSync(src.belege)) fs.cpSync(src.belege, filesRoot, { recursive: true, filter: noLinks });
  sessions.clear(); saveSessions();
  res.json({ ok: true, message: 'Wiederhergestellt. Bitte mit dem Passwort aus der Sicherung anmelden.' });
}));

// ---------- NAS / eigener Server (WebDAV) ----------
app.get('/api/dav', (req, res) => res.json(dav.status()));
app.put('/api/dav', wrap(async (req, res) => {
  const r = await dav.configure(req.body || {});
  res.json(r.off ? r : await dav.syncNow());
}));
app.post('/api/dav/sync', wrap(async (req, res) => res.json(await dav.syncNow())));
app.put('/api/dav/devsync', wrap(async (req, res) => res.json(await dav.setDevSync(!!req.body.enabled))));
app.post('/api/dav/devsync', wrap(async (req, res) => res.json(await dav.devSyncNow())));
app.post('/api/dav/conflict/clear', (req, res) => { dav.clearConflict(); res.json({ ok: true }); });
// Kleine Abfrage für die Oberfläche: Wurde inzwischen ein neuer Stand vom anderen Gerät übernommen?
app.get('/api/devsync', (req, res) => { const s = dav.status().sync; res.json({ enabled: s.enabled, pulled_at: s.pulled_at, conflict: s.conflict }); });
app.post('/api/dav/restore', wrap(async (req, res) => {
  const tmp = await dav.download();
  const src = cloud.restoreFrom(tmp);
  const dbPath = path.join(profileDir(MAIN_PROFILE), 'finanzen.db');
  const filesRoot = filesDir();
  const keep = { dav: getSetting('dav', null) };
  if (!isSqliteFile(src.dbFile)) throw new Error('Die Sicherung ist beschädigt oder keine Datenbank – es wurde nichts verändert.');
  safetyCopy('wiederherstellung');
  closeProfile(MAIN_PROFILE);
  for (const ext of ['', '-wal', '-shm']) fs.rmSync(dbPath + ext, { force: true });
  fs.copyFileSync(src.dbFile, dbPath);
  if (validProfile(src.profile)) fs.copyFileSync(src.profile, path.join(DATA_DIR, 'profile.json'));
  if (fs.existsSync(src.belege)) fs.cpSync(src.belege, filesRoot, { recursive: true, filter: noLinks });
  fs.rmSync(tmp, { recursive: true, force: true });
  if (keep.dav) setSetting('dav', keep.dav);
  sessions.clear(); saveSessions();
  res.json({ ok: true, message: 'Vom NAS wiederhergestellt. Bitte mit dem Passwort aus der Sicherung anmelden.' });
}));

// Ordner im Finder / Explorer öffnen (nur am PC selbst, nicht vom Handy)
app.post('/api/reveal', (req, res) => {
  const ip = req.socket.remoteAddress || '';
  if (!/^(::1|127\.|::ffff:127\.)/.test(ip)) return res.status(403).json({ error: 'Nur am PC möglich' });
  let dir = filesDir();
  if (req.body.folder_id) { const f = db.prepare('SELECT name FROM folders WHERE id=?').get(req.body.folder_id); if (f) dir = path.join(dir, safeName(f.name)); }
  fs.mkdirSync(dir, { recursive: true });
  const cmd = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  import('node:child_process').then(cp => cp.execFile(cmd, [dir]));
  res.json({ ok: true, dir });
});

// ---------- E-Auto laden ----------
app.get('/api/charging', (req, res) => res.json(db.prepare(`SELECT c.*, v.name vehicle_name FROM charging c LEFT JOIN vehicles v ON v.id=c.vehicle_id
  ${req.query.year ? 'WHERE substr(c.start_at,1,4)=?' : ''} ORDER BY c.start_at DESC`).all(...(req.query.year ? [String(req.query.year)] : []))));
app.post('/api/ocr/meter', upload.single('photo'), wrap(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Kein Foto empfangen' });
  const kind = req.body.kind === 'percent' ? 'percent' : 'meter';
  const taken_at = photoTakenAt(req.file.path);
  const r = await readMeter(req.file.path, kind);
  const file = moveInto(rel(req.file.path), 'E-Auto Ladefotos', `${(taken_at || new Date().toISOString()).slice(0, 16).replace(':', '-')}_${kind === 'percent' ? 'Akku' : 'Zaehler'}`);
  res.json({ ...r, file, taken_at });
}));
const okSoc = v => v != null && v !== '' && Number.isFinite(+v) && +v >= 0 && +v <= 100;
// Foto-Pfade nur innerhalb des Belege-Ordners zulassen
const okPhoto = f => { if (f == null || f === '') return true; try { absFile(String(f)); return true; } catch { return false; } };
app.post('/api/charging', (req, res) => {
  if (!okPhoto(req.body.photo_start)) return res.status(400).json({ error: 'Ungültiger Pfad' });
  const { vehicle_id, meter_start = null, soc_start = null, photo_start = null, start_at = new Date().toISOString().slice(0, 16), note = '' } = req.body;
  const v = vehicle_id ? db.prepare('SELECT * FROM vehicles WHERE id=?').get(vehicle_id) : null;
  const mode = req.body.mode === 'percent' || (!req.body.mode && v?.measure === 'percent') ? 'percent' : 'meter';
  if (mode === 'percent') {
    if (!okSoc(soc_start)) return res.status(400).json({ error: 'Akkustand muss zwischen 0 und 100 % liegen' });
    if (!(+v?.battery_kwh > 0 && +v.battery_kwh < 300)) return res.status(400).json({ error: 'Für dieses Auto ist keine gültige Akkugröße eingetragen' });
    if (!(+(v.loss_pct || 0) >= 0 && +(v.loss_pct || 0) <= 50)) return res.status(400).json({ error: 'Ladeverluste müssen zwischen 0 und 50 % liegen' });
  } else if (!Number.isFinite(+meter_start) || meter_start === null || meter_start === '') return res.status(400).json({ error: 'Zählerstand fehlt' });
  if (v && db.prepare("SELECT 1 FROM charging WHERE vehicle_id=? AND status='open'").get(v.id)) return res.status(409).json({ error: `Für ${v.name} läuft schon ein Ladevorgang – erst beenden oder verwerfen` });
  const r = db.prepare("INSERT INTO charging(vehicle_id,start_at,meter_start,soc_start,photo_start,note,status,price_kwh,mode,battery_kwh,loss_pct) VALUES(?,?,?,?,?,?,'open',?,?,?,?)")
    .run(vehicle_id || null, start_at, mode === 'meter' ? +meter_start : null, mode === 'percent' ? +soc_start : null, photo_start, note, getSetting('kwh_price', 0.3),
      mode, mode === 'percent' ? +v.battery_kwh : null, mode === 'percent' ? +(v.loss_pct || 0) : null);
  res.json({ id: Number(r.lastInsertRowid) });
});
app.put('/api/charging/:id', (req, res) => {
  const old = db.prepare('SELECT * FROM charging WHERE id=?').get(req.params.id);
  if (!old) return res.status(404).json({ error: 'Ladevorgang nicht gefunden' });
  if (!okPhoto(req.body.photo_start) || !okPhoto(req.body.photo_end)) return res.status(400).json({ error: 'Ungültiger Pfad' });
  const c = { ...old, ...req.body, mode: old.mode || 'meter', battery_kwh: old.battery_kwh, loss_pct: old.loss_pct };
  if (c.mode === 'percent' && c.soc_end != null && c.soc_end !== '') {
    if (!okSoc(c.soc_end)) return res.status(400).json({ error: 'Akkustand muss zwischen 0 und 100 % liegen' });
    if (+c.soc_end < +c.soc_start) return res.status(400).json({ error: 'Akkustand danach ist kleiner als vorher – bitte prüfen' });
    // geladene Energie = Prozentpunkte × Akkugröße, plus optionale Ladeverluste (Strom aus der Steckdose > Strom im Akku)
    c.kwh = +((+c.soc_end - +c.soc_start) / 100 * +c.battery_kwh * (1 + (+c.loss_pct || 0) / 100)).toFixed(3);
    c.cost = +(c.kwh * +c.price_kwh).toFixed(2);
    c.status = 'done';
    c.end_at = c.end_at || new Date().toISOString().slice(0, 16);
  } else if (c.mode !== 'percent' && c.meter_end != null && c.meter_end !== '') {
    c.kwh = +(+c.meter_end - +c.meter_start).toFixed(3);
    c.cost = +(c.kwh * +c.price_kwh).toFixed(2);
    c.status = 'done';
    c.end_at = c.end_at || new Date().toISOString().slice(0, 16);
  }
  db.prepare('UPDATE charging SET vehicle_id=?,start_at=?,end_at=?,meter_start=?,meter_end=?,soc_start=?,soc_end=?,kwh=?,price_kwh=?,cost=?,photo_start=?,photo_end=?,note=?,status=? WHERE id=?')
    .run(c.vehicle_id, c.start_at, c.end_at, c.meter_start, c.meter_end === '' ? null : c.meter_end, c.soc_start, c.soc_end === '' ? null : c.soc_end, c.kwh, c.price_kwh, c.cost, c.photo_start, c.photo_end, c.note, c.status, req.params.id);
  res.json(db.prepare('SELECT * FROM charging WHERE id=?').get(req.params.id));
});
// ---------- Raten & Kredite ----------
app.get('/api/debts', (req, res) => {
  const rows = db.prepare('SELECT * FROM debts ORDER BY closed, name').all().map(d => {
    const open = Math.max(0, d.total - (d.paid || 0));
    const months = d.rate ? Math.ceil(open / d.rate * ({ monthly: 1, quarterly: 3, yearly: 12 }[d.interval] || 1)) : null;
    return { ...d, open, months_left: months };
  });
  res.json({ rows, open: rows.filter(r => !r.closed).reduce((s, r) => s + r.open, 0),
    monthly: rows.filter(r => !r.closed && r.rate).reduce((s, r) => s + r.rate / ({ monthly: 1, quarterly: 3, yearly: 12 }[r.interval] || 1), 0) });
});
const DEBT_FIELDS = ['name', 'kind', 'creditor', 'total', 'paid', 'rate', 'interval', 'start_date', 'end_date', 'interest', 'space_id', 'note', 'closed'];
app.post('/api/debts', (req, res) => {
  const f = DEBT_FIELDS.filter(k => k in req.body);
  const r = db.prepare(`INSERT INTO debts(${f.join(',')}) VALUES(${f.map(() => '?').join(',')})`).run(...f.map(k => req.body[k] === '' ? null : req.body[k]));
  res.json({ id: Number(r.lastInsertRowid) });
});
app.put('/api/debts/:id', (req, res) => {
  const f = DEBT_FIELDS.filter(k => k in req.body);
  if (f.length) db.prepare(`UPDATE debts SET ${f.map(k => `${k}=?`).join(',')} WHERE id=?`).run(...f.map(k => req.body[k] === '' ? null : req.body[k]), req.params.id);
  res.json({ ok: true });
});
// Eine Rate als bezahlt verbuchen
app.post('/api/debts/:id/pay', (req, res) => {
  const d = db.prepare('SELECT * FROM debts WHERE id=?').get(req.params.id);
  const amount = req.body.amount != null ? +req.body.amount : d.rate || 0;
  const paid = Math.min(d.total, (d.paid || 0) + amount);
  db.prepare('UPDATE debts SET paid=?, closed=? WHERE id=?').run(paid, paid >= d.total - 0.005 ? 1 : 0, d.id);
  res.json({ ok: true, paid });
});
app.delete('/api/debts/:id', (req, res) => { db.prepare('DELETE FROM debts WHERE id=?').run(req.params.id); res.json({ ok: true }); });

app.delete('/api/charging/:id', (req, res) => { db.prepare('DELETE FROM charging WHERE id=?').run(req.params.id); res.json({ ok: true }); });

// ---------- Abos ----------
app.get('/api/subscriptions', (req, res) => res.json(listSubscriptions()));
app.post('/api/subscriptions', (req, res) => {
  const { id, match, name, amount = null, interval = 'monthly', account_id = null, space_id = null, cancel_url = '', status = 'active', ignored = 0, note = '' } = req.body;
  const existing = id ? { id } : db.prepare('SELECT id FROM subscriptions WHERE match=?').get(match || `manual:${name}`);
  if (existing) db.prepare('UPDATE subscriptions SET name=?,amount=?,interval=?,account_id=?,space_id=?,cancel_url=?,status=?,ignored=?,note=? WHERE id=?')
    .run(name, amount, interval, account_id, space_id, cancel_url, status, ignored ? 1 : 0, note, existing.id);
  else db.prepare('INSERT INTO subscriptions(name,match,amount,interval,account_id,space_id,cancel_url,status,ignored,note) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .run(name, match || `manual:${name}`, amount, interval, account_id, space_id, cancel_url, status, ignored ? 1 : 0, note);
  res.json({ ok: true });
});
app.delete('/api/subscriptions/:id', (req, res) => { db.prepare('DELETE FROM subscriptions WHERE id=?').run(req.params.id); res.json({ ok: true }); });

// ---------- Datensicherung ----------
app.get('/api/backup', (req, res) => {
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  res.attachment(`Finanzzentrale-Backup-${new Date().toISOString().slice(0, 10)}.zip`);
  const zip = archiver('zip'); zip.pipe(res);
  zip.file(path.join(profileDir(MAIN_PROFILE), 'finanzen.db'), { name: 'finanzen.db' });
  zip.directory(filesDir(), 'Belege');
  zip.finalize();
});

app.get(/^\/(?!api|files).*/, sendIndex);

// Server starten. Wird vom App-Fenster (Electron) aufgerufen oder direkt per "node server/index.js".
export function startServer(port = PORT) {
  return new Promise((resolve, reject) => {
    const srv = app.listen(port, '0.0.0.0', () => {
      console.log('\n  Finanzzentrale läuft!\n');
      console.log(`  Auf diesem Rechner:  http://localhost:${port}`);
      for (const u of lanUrls()) console.log(`  Im WLAN (Handy etc.): ${u}`);
      console.log(`  Daten liegen in:     ${DATA_DIR}\n`);
      fints.startAutoSync();
      cloud.startCloudSync();
      eb.startEbSync(fints.autoCategory);
      dav.startDevSync();
      resolve({ port, urls: lanUrls(), server: srv });
    });
    srv.on('error', reject);
  });
}
export { lanUrls };

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  startServer().then(({ port }) => {
    if (process.argv.includes('--open')) {
      const cmd = process.platform === 'win32' ? `start "" http://localhost:${port}` : process.platform === 'darwin' ? `open http://localhost:${port}` : `xdg-open http://localhost:${port}`;
      import('node:child_process').then(cp => cp.exec(cmd));
    }
  }).catch(e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} ist belegt – läuft die App schon?` : e); process.exit(1); });
}
