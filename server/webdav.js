// Direkte Sicherung auf ein eigenes NAS / Nextcloud / eigenen Server per WebDAV.
// Kein Zusatzprogramm nötig: Adresse, Benutzer, Passwort eintragen – fertig.
// Struktur auf dem NAS (wie beim Cloud-Ordner):
//   <Adresse>/Finanzzentrale/Belege/Steuerjahr 2026/2026-11-20_REWE.pdf
//   <Adresse>/Finanzzentrale/Datensicherung/finanzen-2026-12-01.db
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { isSqliteFile, safetyCopy, safeSegment, isInside } from './safety.js';
import { db, DATA_DIR, filesDir, getSetting, setSetting, profileDir, MAIN_PROFILE, closeProfile, ctxFor } from './db.js';

const passFile = () => path.join(profileDir(MAIN_PROFILE), 'webdav.pass');
const stateFile = () => path.join(profileDir(MAIN_PROFILE), 'webdav-stand.json');

export function config() {
  const c = getSetting('dav', null);
  if (!c?.url) return null;
  let pass = '';
  try { pass = fs.readFileSync(passFile(), 'utf8'); } catch { /* keins */ }
  return { ...c, pass };
}
export function status() {
  const c = getSetting('dav', null);
  const s = loadState()['@sync'] || {};
  return { configured: !!c?.url, url: c?.url || '', user: c?.user || '', insecure: !!c?.insecure, last: getSetting('dav_last', null),
    sync: { enabled: !!c?.sync, version: s.base || 0, at: s.at || null, pulled_at: s.pulled_at || null, error: s.error || '', conflict: s.conflict || null, device: os.hostname() } };
}
const loadState = () => { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch { return {}; } };
const saveState = st => fs.writeFileSync(stateFile(), JSON.stringify(st));

// Alle Aufträge ans NAS nacheinander (Sicherung und Abgleich nie gleichzeitig)
let chain = Promise.resolve();
const exclusive = fn => (chain = chain.then(fn, fn));

// ---------- HTTP ----------
const enc = p => p.split('/').map(encodeURIComponent).join('/');
function request(c, method, rel, { body, file, headers = {} } = {}) {
  const base = new URL(c.url.replace(/\/+$/, '') + '/');
  const u = new URL(enc(rel.replace(/^\/+/, '')), base);
  const mod = u.protocol === 'https:' ? https : http;
  const h = { Authorization: 'Basic ' + Buffer.from(`${c.user}:${c.pass}`).toString('base64'), ...headers };
  if (file) h['Content-Length'] = fs.statSync(file).size;
  else if (body != null) h['Content-Length'] = Buffer.byteLength(body);
  return new Promise((resolve, reject) => {
    const req = mod.request(u, { method, headers: h, rejectUnauthorized: !c.insecure, timeout: 60e3 }, res => {
      const chunks = []; res.on('data', d => chunks.push(d));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks), headers: res.headers }));
    });
    req.on('timeout', () => req.destroy(new Error('Zeitüberschreitung – ist das NAS erreichbar?')));
    req.on('error', e => reject(new Error(friendly(e))));
    if (file) fs.createReadStream(file).on('error', reject).pipe(req);
    else req.end(body);
  });
}
function friendly(e) {
  if (/SELF_SIGNED|UNABLE_TO_VERIFY|CERT_/.test(e.code || e.message)) return 'Das Zertifikat des NAS ist selbst ausgestellt. Haken bei „Zertifikat nicht prüfen“ setzen.';
  if (e.code === 'ENOTFOUND') return 'Adresse nicht gefunden – bitte prüfen.';
  if (e.code === 'ECONNREFUSED') return 'Verbindung abgelehnt – ist WebDAV auf dem NAS eingeschaltet und der Port richtig?';
  if (e.code === 'EHOSTUNREACH' || e.code === 'ETIMEDOUT') return 'NAS nicht erreichbar – ist es eingeschaltet und im selben Netz?';
  return e.message;
}
function check(r, what) {
  if (r.status === 401) throw new Error('Benutzername oder Passwort falsch.');
  if (r.status === 403) throw new Error(`Keine Berechtigung (${what}). Hat der Benutzer Schreibrechte auf diesen Ordner?`);
  if (r.status === 507) throw new Error('Auf dem NAS ist kein Platz mehr.');
  if (r.status >= 400) throw new Error(`NAS antwortet mit Fehler ${r.status} (${what}).`);
  return r;
}
const made = new Set();
async function mkdirs(c, rel) {
  let cur = '';
  for (const part of rel.split('/').filter(Boolean)) {
    cur += part + '/';
    if (made.has(c.url + cur)) continue;
    const r = await request(c, 'MKCOL', cur);
    if (r.status !== 201 && r.status !== 405 && r.status !== 301) check(r, 'Ordner anlegen');
    made.add(c.url + cur);
  }
}
async function list(c, rel) {
  const r = check(await request(c, 'PROPFIND', rel, { headers: { Depth: '1', 'Content-Type': 'application/xml' },
    body: '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/></d:prop></d:propfind>' }), 'Liste');
  const xml = r.body.toString('utf8');
  const self = new URL(enc(rel.replace(/^\/+/, '')), new URL(c.url.replace(/\/+$/, '') + '/')).pathname.replace(/\/+$/, '');
  const out = [];
  for (const m of xml.matchAll(/<(?:\w+:)?response\b[\s\S]*?<\/(?:\w+:)?response>/g)) {
    const href = (m[0].match(/<(?:\w+:)?href>([^<]+)</) || [])[1]; if (!href) continue;
    const p = decodeURIComponent(new URL(href, c.url).pathname).replace(/\/+$/, '');
    if (p === decodeURIComponent(self)) continue;
    const name = p.split('/').pop();
    if (!safeSegment(name)) continue; // seltsame Namen vom Server ignorieren (Schutz vor ../ usw.)
    out.push({ name, dir: /<(?:\w+:)?collection\s*\/?>/.test(m[0]) });
  }
  return out;
}

// ---------- Verbindung testen / speichern ----------
export async function configure({ url, user, pass, insecure }) {
  url = String(url || '').trim();
  if (!url) { setSetting('dav', null); fs.rmSync(passFile(), { force: true }); fs.rmSync(stateFile(), { force: true }); return { ok: true, off: true }; }
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  const old = config();
  const c = { url: url.replace(/\/+$/, ''), user: String(user || '').trim(), pass: pass || old?.pass || '', insecure: !!insecure };
  const r = await request(c, 'PROPFIND', '', { headers: { Depth: '0' } });
  if (r.status === 404) throw new Error('Diesen Ordner gibt es auf dem NAS nicht. Adresse prüfen (z. B. …/home oder …/Backup).');
  if (r.status !== 207 && r.status !== 200) check(r, 'Verbindung');
  await mkdirs(c, 'Finanzzentrale/');
  setSetting('dav', { url: c.url, user: c.user, insecure: c.insecure, sync: old?.url === c.url ? !!old?.sync : false });
  fs.writeFileSync(passFile(), c.pass, { mode: 0o600 });
  if (old?.url !== c.url) fs.rmSync(stateFile(), { force: true });
  return { ok: true };
}

// ---------- Abgleich ----------
function walk(dir, rel = '', out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === '_Eingang') continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) walk(path.join(dir, e.name), r, out); else out.push(r);
  }
  return out;
}
const sigOf = p => { const st = fs.statSync(p); return `${st.size}:${Math.round(st.mtimeMs)}`; };
// Alle Belege, die auf dem NAS liegen (relativ zu Finanzzentrale/Belege)
async function remoteFiles(c) {
  const out = new Set();
  const go = async rel => {
    let items;
    try { items = await list(c, `Finanzzentrale/Belege/${rel}`); } catch (e) { if (rel === '' && /404/.test(e.message)) return; throw e; }
    for (const e of items) { const r = rel + e.name; if (e.dir) await go(r + '/'); else out.add(r); }
  };
  await go('');
  return out;
}
// Belege abgleichen. pull=false: nur hochladen (reine Sicherung). pull=true: in beide Richtungen (mehrere Geräte).
async function reconcile(c, state, pull) {
  const root = filesDir(), local = walk(root), L = new Set(local);
  const R = pull ? await remoteFiles(c) : null;
  let copied = 0, removed = 0, pulled = 0;
  // Schutz: Fehlt auf dem NAS auffällig viel (Ordner gelöscht, falsche Freigabe …), hier NICHTS löschen, sondern neu hochladen
  if (pull) {
    const gone = local.filter(f => f in state && !R.has(f));
    if (gone.length && (R.size === 0 || gone.length > Math.max(10, local.length / 2))) gone.forEach(f => delete state[f]);
  }
  for (const f of local) {
    const p = path.join(root, f), sig = sigOf(p);
    if (state[f] === sig) {
      if (pull && !R.has(f)) { fs.rmSync(p, { force: true }); delete state[f]; removed++; } // auf dem anderen Gerät gelöscht
      continue;
    }
    if (pull && !(f in state) && R.has(f)) { state[f] = sig; continue; } // liegt schon dort (vom anderen Gerät)
    const remote = `Finanzzentrale/Belege/${f}`;
    await mkdirs(c, path.posix.dirname(remote) + '/');
    let up = await request(c, 'PUT', remote, { file: p });
    if (up.status === 409) { made.clear(); await mkdirs(c, path.posix.dirname(remote) + '/'); up = await request(c, 'PUT', remote, { file: p }); } // Ordner auf dem NAS gelöscht → neu anlegen
    check(up, 'Hochladen');
    state[f] = sig; copied++;
    if (copied % 20 === 0) saveState(state);
  }
  // Hier gelöschte / umbenannte Belege auch auf dem NAS entfernen
  for (const f of Object.keys(state)) {
    if (f.startsWith('@') || L.has(f)) continue;
    if (pull && !R.has(f)) { delete state[f]; continue; }
    const r = await request(c, 'DELETE', `Finanzzentrale/Belege/${f}`);
    if (r.status < 400 || r.status === 404) { delete state[f]; R?.delete(f); removed++; }
  }
  // Neue Belege vom anderen Gerät herunterladen
  if (pull) for (const f of R) {
    if (L.has(f) || f in state) continue;
    const r = check(await request(c, 'GET', `Finanzzentrale/Belege/${f}`), 'Herunterladen');
    const p = path.join(root, ...f.split('/'));
    if (!isInside(p, root) || p === path.resolve(root)) continue;
    fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, r.body);
    state[f] = sigOf(p); pulled++;
  }
  return { copied, removed, pulled };
}

export function syncNow() { return exclusive(doSync); }
async function doSync() {
  const c = config();
  if (!c) return { ok: false, error: 'Kein NAS eingerichtet' };
  const state = loadState();
  const save = () => saveState(state);
  let copied = 0, removed = 0;
  try {
    ({ copied, removed } = await reconcile(c, state, !!c.sync));
    // Datensicherung (einmal pro Tag neu, sonst überschreiben), die letzten 30 behalten
    const tmp = path.join(os.tmpdir(), `fz-sicherung-${process.pid}.db`);
    fs.rmSync(tmp, { force: true });
    db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    const day = new Date().toISOString().slice(0, 10);
    await mkdirs(c, 'Finanzzentrale/Datensicherung/');
    check(await request(c, 'PUT', `Finanzzentrale/Datensicherung/finanzen-${day}.db`, { file: tmp }), 'Datensicherung');
    fs.rmSync(tmp, { force: true });
    check(await request(c, 'PUT', 'Finanzzentrale/Datensicherung/profil.json', { file: path.join(DATA_DIR, 'profile.json') }), 'Datensicherung');
    const days = new Set([...(state['@backups'] || []), day]);
    const sorted = [...days].sort(), drop = sorted.slice(0, -30);
    for (const d of drop) await request(c, 'DELETE', `Finanzzentrale/Datensicherung/finanzen-${d}.db`);
    state['@backups'] = sorted.slice(-30);
    save();
    const st = { at: new Date().toISOString(), copied, removed };
    setSetting('dav_last', st);
    return { ok: true, ...st };
  } catch (e) {
    save();
    setSetting('dav_last', { at: new Date().toISOString(), error: e.message });
    return { ok: false, error: e.message };
  }
}

// ---------- Wiederherstellen: alles vom NAS in einen Zwischenordner laden ----------
export async function download() {
  const c = config();
  if (!c) throw new Error('Kein NAS eingerichtet');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fz-wiederherstellung-'));
  const backups = (await list(c, 'Finanzzentrale/Datensicherung/')).filter(x => /^finanzen-.*\.db$/.test(x.name)).map(x => x.name).sort();
  if (!backups.length) throw new Error('Auf dem NAS wurde keine Datensicherung gefunden.');
  const get = async (rel, dst) => {
    const r = check(await request(c, 'GET', rel), 'Herunterladen');
    fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, r.body);
  };
  const bdir = path.join(tmp, 'Datensicherung');
  await get(`Finanzzentrale/Datensicherung/${backups.at(-1)}`, path.join(bdir, backups.at(-1)));
  await get('Finanzzentrale/Datensicherung/profil.json', path.join(bdir, 'profil.json')).catch(() => {});
  const pull = async rel => {
    for (const e of await list(c, `Finanzzentrale/Belege/${rel}`)) {
      const r = rel + e.name + (e.dir ? '/' : '');
      const dst = path.join(tmp, 'Belege', ...r.split('/'));
      if (!isInside(dst, path.join(tmp, 'Belege'))) continue;
      if (e.dir) await pull(r); else await get(`Finanzzentrale/Belege/${r}`, dst);
    }
  };
  await pull('').catch(() => {});
  return tmp;
}

// ======================================================================
// Geräte-Abgleich über das NAS (z. B. Mac + Windows-PC derselben Person)
// ----------------------------------------------------------------------
// Auf dem NAS liegt unter Finanzzentrale/Sync/ der aktuelle gemeinsame Stand:
//   stand.json            { version, db, device, at }
//   finanzen-v<N>.db      Datenbank zu diesem Stand
//   profil.json           Anmeldedaten (damit dasselbe Passwort überall gilt)
// Jedes Gerät merkt sich, auf welchem Stand es zuletzt war ("base") und ob es seitdem
// selbst etwas geändert hat ("dirty"):
//   • NAS neuer, hier nichts geändert  → neuen Stand übernehmen
//   • hier geändert, NAS unverändert   → eigenen Stand hochladen (Version + 1)
//   • beides geändert (selten)         → NAS-Stand übernehmen, eigener Stand wird als
//                                         Kopie in ~/Finanzzentrale/Konflikte aufgehoben
// Das Hochladen von stand.json ist abgesichert (If-Match): Laden zwei Geräte gleichzeitig hoch,
// gewinnt genau eines, das andere merkt es und übernimmt dessen Stand.
// Gerätebezogene Einstellungen (Cloud-Ordner, NAS-Zugang) werden nie überschrieben.
// ======================================================================
const LOCAL_KEYS = ['cloud_dir', 'cloud_last', 'dav', 'dav_last'];
let changeSeq = 0;
let pushTimer = null;
export function markChanged() {
  changeSeq++;
  const c = getSetting('dav', null);
  if (!c?.sync) return;
  const st = loadState(); st['@sync'] = { ...(st['@sync'] || {}), dirty: true }; saveState(st);
  clearTimeout(pushTimer); pushTimer = setTimeout(() => devSyncNow().catch(() => {}), 4000);
}

export async function setDevSync(enabled) {
  const c = getSetting('dav', null);
  if (!c?.url) throw new Error('Bitte zuerst das NAS verbinden.');
  setSetting('dav', { ...c, sync: !!enabled });
  const st = loadState();
  // Beim Einschalten: noch keinen Stand gesehen → übernimmt den NAS-Stand, falls es einen gibt; sonst lädt es hoch
  if (enabled) { st['@sync'] = { base: 0, dirty: false }; saveState(st); return devSyncNow(); }
  delete st['@sync']; saveState(st);
  return { ok: true };
}
export function clearConflict() { const st = loadState(); if (st['@sync']) delete st['@sync'].conflict; saveState(st); }

export function devSyncNow() { return exclusive(devSync); }
async function devSync() {
  const c = config();
  if (!c?.sync) return { ok: false, error: 'Abgleich ist aus' };
  const state = loadState();
  const s = state['@sync'] ||= { base: 0, dirty: false };
  const finish = (extra = {}) => { s.at = new Date().toISOString(); s.error = ''; saveState(state); return { ok: true, version: s.base, ...extra }; };
  try {
    await mkdirs(c, 'Finanzzentrale/Sync/');
    const r = await request(c, 'GET', 'Finanzzentrale/Sync/stand.json');
    if (r.status !== 404) check(r, 'Stand lesen');
    const remote = r.status === 404 ? null : JSON.parse(r.body.toString('utf8'));
    const etag = r.headers?.etag || null;

    if (remote && remote.version > (s.base || 0)) {
      // ---- Neuer Stand vom anderen Gerät ----
      if (s.dirty) s.conflict = { at: new Date().toISOString(), file: saveConflictCopy(), from: remote.device || 'anderes Gerät' };
      await pullDb(c, remote);
      s.base = remote.version; s.dirty = false; s.pulled_at = new Date().toISOString();
      const f = await reconcile(c, state, true);
      return finish({ pulled: true, files: f });
    }
    if (!remote || s.dirty) {
      // ---- Eigene Änderungen hochladen ----
      const seq = changeSeq;
      const f = await reconcile(c, state, true); // erst die Belege, damit die Datenbank nie auf fehlende Dateien zeigt
      // eindeutiger Name, damit sich zwei gleichzeitig hochladende Geräte nie gegenseitig die Datei löschen
      const v = (remote?.version || 0) + 1, name = `finanzen-v${v}-${Math.random().toString(36).slice(2, 10)}.db`;
      const keep = [...(remote?.keep || (remote?.db ? [remote.db] : [])), name].slice(-3);
      const tmp = path.join(os.tmpdir(), `fz-abgleich-${process.pid}.db`);
      fs.rmSync(tmp, { force: true });
      db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
      check(await request(c, 'PUT', `Finanzzentrale/Sync/${name}`, { file: tmp }), 'Abgleich hochladen');
      fs.rmSync(tmp, { force: true });
      check(await request(c, 'PUT', 'Finanzzentrale/Sync/profil.json', { file: path.join(DATA_DIR, 'profile.json') }), 'Abgleich hochladen');
      const body = JSON.stringify({ version: v, db: name, keep, device: os.hostname(), at: new Date().toISOString() });
      const cond = remote ? (etag ? { 'If-Match': etag } : {}) : { 'If-None-Match': '*' };
      const w = await request(c, 'PUT', 'Finanzzentrale/Sync/stand.json', { body, headers: { 'Content-Type': 'application/json', ...cond } });
      if (w.status === 412) { // anderes Gerät war schneller → beim nächsten Durchlauf dessen Stand übernehmen
        await request(c, 'DELETE', `Finanzzentrale/Sync/${name}`);
        saveState(state);
        return devSync();
      }
      check(w, 'Abgleich hochladen');
      s.base = v;
      if (changeSeq === seq) s.dirty = false;
      // ältere Stände aufräumen (die letzten 3 bleiben)
      for (const old of remote?.keep || (remote?.db ? [remote.db] : [])) if (!keep.includes(old)) await request(c, 'DELETE', `Finanzzentrale/Sync/${old}`);
      return finish({ pushed: true, files: f });
    }
    return finish();
  } catch (e) {
    s.error = e.message; saveState(state);
    return { ok: false, error: e.message };
  }
}

function saveConflictCopy() {
  const dir = path.join(DATA_DIR, 'Konflikte'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `finanzen-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-${Math.random().toString(36).slice(2, 6)}.db`);
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  return file;
}

async function pullDb(c, remote) {
  const r = check(await request(c, 'GET', `Finanzzentrale/Sync/${remote.db}`), 'Stand laden');
  const tmp = path.join(os.tmpdir(), `fz-neu-${process.pid}.db`);
  fs.writeFileSync(tmp, r.body);
  if (!isSqliteFile(tmp)) { fs.rmSync(tmp, { force: true }); throw new Error('Der Stand auf dem NAS ist beschädigt – es wurde nichts übernommen.'); }
  safetyCopy('abgleich');
  // Gerätebezogene Einstellungen merken
  const keep = db.prepare(`SELECT key, value FROM settings WHERE key IN (${LOCAL_KEYS.map(() => '?').join(',')})`).all(...LOCAL_KEYS);
  const dbPath = path.join(profileDir(MAIN_PROFILE), 'finanzen.db');
  closeProfile(MAIN_PROFILE);
  for (const ext of ['', '-wal', '-shm']) fs.rmSync(dbPath + ext, { force: true });
  fs.renameSync(tmp, dbPath);
  const d = ctxFor(MAIN_PROFILE).db; // öffnet die neue Datenbank (inkl. evtl. neuer Tabellen)
  d.prepare(`DELETE FROM settings WHERE key IN (${LOCAL_KEYS.map(() => '?').join(',')})`).run(...LOCAL_KEYS);
  const ins = d.prepare('INSERT OR REPLACE INTO settings(key, value) VALUES(?, ?)');
  for (const k of keep) ins.run(k.key, k.value);
  const p = await request(c, 'GET', 'Finanzzentrale/Sync/profil.json');
  if (p.status === 200 && p.body.length) { try { JSON.parse(p.body.toString('utf8')); fs.writeFileSync(path.join(DATA_DIR, 'profile.json'), p.body); } catch { /* ungültig – ignorieren */ } }
}

let syncTimer = null;
export function startDevSync() {
  clearInterval(syncTimer);
  const tick = () => { if (getSetting('dav', null)?.sync) devSyncNow().catch(() => {}); };
  syncTimer = setInterval(tick, 45e3);
  setTimeout(tick, 5e3);
}
