// Bankanbindung über Enable Banking (PSD2-Kontoinformationsdienst).
// „Restricted Mode“: kostenlos, nur für die EIGENEN Konten, sofort nutzbar (keine FinTS-Registrierung nötig).
// Nur Lesezugriff. Umsätze werden direkt in die lokale Datenbank geschrieben – gespeichert wird nichts in der Cloud.
// API-Doku: https://enablebanking.com/docs/api/reference/
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db, getSetting, setSetting, profileDir, MAIN_PROFILE, runAs, readProfiles } from './db.js';
import { txHash } from './bankimport.js';

const API = 'https://api.enablebanking.com';
const keyFile = () => path.join(profileDir(MAIN_PROFILE), 'enablebanking.pem');

// Tabellen werden je Profil bei Bedarf angelegt (ensure)
function ensure() {
  db.exec(`CREATE TABLE IF NOT EXISTS eb_sessions (
    id INTEGER PRIMARY KEY, session_id TEXT UNIQUE, bank TEXT, country TEXT, valid_until TEXT,
    accounts TEXT, last_sync TEXT, status TEXT DEFAULT 'ready', error TEXT DEFAULT ''
  );`);
  for (const c of ['eb_uid TEXT', 'eb_session TEXT']) { try { db.exec(`ALTER TABLE accounts ADD COLUMN ${c}`); } catch { /* vorhanden */ } }
}

const b64u = b => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
function jwt() {
  const appId = getSetting('eb_app_id', '');
  if (!appId || !fs.existsSync(keyFile())) throw new Error('Enable Banking ist noch nicht eingerichtet (App-ID und Schlüssel fehlen).');
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'RS256', kid: appId }));
  const body = b64u(JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: now, exp: now + 3600 }));
  const sig = b64u(crypto.sign('RSA-SHA256', Buffer.from(`${head}.${body}`), fs.readFileSync(keyFile(), 'utf8')));
  return `${head}.${body}.${sig}`;
}
async function call(method, url, body) {
  const r = await fetch(API + url, { method, headers: { Authorization: `Bearer ${jwt()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || j.detail || j.error || `Enable Banking antwortet ${r.status}`);
  return j;
}

export function status() {
  ensure();
  return {
    configured: !!getSetting('eb_app_id', '') && fs.existsSync(keyFile()),
    app_id: getSetting('eb_app_id', ''),
    redirect: getSetting('eb_redirect', ''),
    sessions: db.prepare('SELECT id, bank, country, valid_until, last_sync, status, error, accounts FROM eb_sessions').all().map(s => ({ ...s, accounts: JSON.parse(s.accounts || '[]') })),
  };
}

export async function configure({ app_id, key_pem, redirect }) {
  ensure();
  if (key_pem) {
    if (!/BEGIN (RSA )?PRIVATE KEY/.test(key_pem)) throw new Error('Das ist keine gültige Schlüsseldatei (.pem).');
    fs.writeFileSync(keyFile(), key_pem, { mode: 0o600 });
  }
  if (app_id) setSetting('eb_app_id', app_id.trim());
  if (redirect != null) setSetting('eb_redirect', redirect.trim());
  const app = await call('GET', '/application'); // prüft, ob App-ID + Schlüssel zusammenpassen
  return { ok: true, name: app.name, environment: app.environment, redirect_urls: app.redirect_urls || [] };
}

export async function banks(country = 'DE') {
  const r = await call('GET', `/aspsps?country=${encodeURIComponent(country)}&psu_type=personal`);
  return (r.aspsps || []).map(a => ({ name: a.name, country: a.country, logo: a.logo, maxDays: Math.floor((a.maximum_consent_validity || 7776000) / 86400) }));
}

const pending = new Map(); // state → { bank, country }
export async function start({ bank, country = 'DE', maxDays = 90 }) {
  const redirect = getSetting('eb_redirect', '');
  if (!redirect) throw new Error('Bitte zuerst die Weiterleitungs-Adresse (Redirect URL) eintragen.');
  const state = crypto.randomUUID();
  const days = Math.max(1, Math.min(180, maxDays || 90));
  const r = await call('POST', '/auth', {
    access: { valid_until: new Date(Date.now() + days * 864e5).toISOString() },
    aspsp: { name: bank, country }, state, redirect_url: redirect, psu_type: 'personal',
  });
  pending.set(state, { bank, country });
  return { url: r.url, state };
}

// Nach der Freigabe bei der Bank: Code gegen eine Sitzung tauschen
export async function finish(codeOrUrl) {
  ensure();
  let code = String(codeOrUrl || '').trim(), state = null;
  if (/^https?:\/\//.test(code)) { const u = new URL(code); state = u.searchParams.get('state'); if (u.searchParams.get('error')) throw new Error(u.searchParams.get('error_description') || u.searchParams.get('error')); code = u.searchParams.get('code'); }
  if (!code) throw new Error('Kein Freigabe-Code gefunden.');
  const s = await call('POST', '/sessions', { code });
  const p = (state && pending.get(state)) || {};
  const accounts = (s.accounts || []).map(a => ({ uid: a.uid, iban: a.account_id?.iban || '', name: a.name || a.product || a.details || '', currency: a.currency, product: a.product || '' }));
  db.prepare(`INSERT INTO eb_sessions(session_id, bank, country, valid_until, accounts) VALUES(?,?,?,?,?)
    ON CONFLICT(session_id) DO UPDATE SET accounts=excluded.accounts, valid_until=excluded.valid_until`)
    .run(s.session_id, s.aspsp?.name || p.bank || 'Bank', s.aspsp?.country || p.country || 'DE', s.access?.valid_until || null, JSON.stringify(accounts));
  return { ok: true, session: s.session_id, bank: s.aspsp?.name || p.bank, accounts };
}

export function link(sessionRowId, list) {
  ensure();
  const s = db.prepare('SELECT * FROM eb_sessions WHERE id=?').get(sessionRowId);
  const accs = JSON.parse(s.accounts || '[]');
  for (const { uid, name, space_id } of list) {
    const a = accs.find(x => x.uid === uid); if (!a) continue;
    const exists = db.prepare('SELECT id FROM accounts WHERE eb_uid=? OR (iban<>\'\' AND iban=?)').get(uid, a.iban);
    if (exists) db.prepare('UPDATE accounts SET eb_uid=?, eb_session=? WHERE id=?').run(uid, s.session_id, exists.id);
    else db.prepare('INSERT INTO accounts(name, bank, iban, space_id, eb_uid, eb_session) VALUES(?,?,?,?,?,?)').run(name || a.name || a.iban, s.bank, a.iban, space_id || null, uid, s.session_id);
  }
}

export async function sync(sessionRowId, autoCategory) {
  ensure();
  const s = db.prepare('SELECT * FROM eb_sessions WHERE id=?').get(sessionRowId);
  if (!s) return { ok: false, error: 'Verbindung nicht gefunden' };
  if (s.valid_until && new Date(s.valid_until) < new Date()) {
    db.prepare("UPDATE eb_sessions SET status='expired', error=? WHERE id=?").run('Freigabe abgelaufen – bitte Bank neu verbinden.', s.id);
    return { ok: false, error: 'Die Freigabe der Bank ist abgelaufen (PSD2: alle 90–180 Tage). Bitte die Bank neu verbinden.' };
  }
  const accs = db.prepare('SELECT * FROM accounts WHERE eb_session=?').all(s.session_id);
  const cats = db.prepare('SELECT * FROM categories').all();
  const ins = db.prepare('INSERT OR IGNORE INTO transactions(account_id,date,amount,counterparty,purpose,hash,category_id,space_id) VALUES(?,?,?,?,?,?,?,?)');
  let imported = 0;
  try {
    for (const a of accs) {
      const last = db.prepare('SELECT MAX(date) d FROM transactions WHERE account_id=?').get(a.id).d;
      const from = last ? new Date(new Date(last).getTime() - 14 * 864e5) : new Date(Date.now() - 365 * 864e5);
      let ck = null; const seen = new Map();
      do {
        const q = new URLSearchParams({ date_from: from.toISOString().slice(0, 10) }); if (ck) q.set('continuation_key', ck);
        const r = await call('GET', `/accounts/${a.eb_uid}/transactions?${q}`);
        for (const t of r.transactions || []) {
          if (t.status && t.status !== 'BOOK') continue; // nur gebuchte Umsätze
          const debit = t.credit_debit_indicator === 'DBIT';
          const row = {
            date: t.booking_date || t.value_date || t.transaction_date,
            amount: (debit ? -1 : 1) * Math.abs(parseFloat(t.transaction_amount?.amount || 0)),
            counterparty: (debit ? t.creditor?.name : t.debtor?.name) || '',
            purpose: (t.remittance_information || []).join(' ').trim() || t.bank_transaction_code?.description || '',
          };
          if (!row.date || !Number.isFinite(row.amount)) continue;
          const k = t.entry_reference || `${row.date}|${row.amount}|${row.counterparty}|${row.purpose}`;
          const occ = (seen.get(k) || 0) + 1; seen.set(k, occ);
          const cat = autoCategory(cats, row, a.space_id);
          imported += ins.run(a.id, row.date, row.amount, row.counterparty, row.purpose, txHash(a.id, row, occ), cat?.id ?? null, cat?.space_id ?? a.space_id).changes;
        }
        ck = r.continuation_key || null;
      } while (ck);
      try {
        const b = await call('GET', `/accounts/${a.eb_uid}/balances`);
        const pick = (b.balances || []).find(x => ['ITAV', 'CLAV', 'XPCD', 'CLBD', 'ITBD'].includes(x.balance_type)) || (b.balances || [])[0];
        if (pick) db.prepare('UPDATE accounts SET balance=?, balance_date=? WHERE id=?').run(parseFloat(pick.balance_amount.amount), (pick.reference_date || new Date().toISOString()).slice(0, 10), a.id);
      } catch { /* Kontostand optional */ }
    }
    db.prepare("UPDATE eb_sessions SET last_sync=datetime('now','localtime'), status='ready', error='' WHERE id=?").run(s.id);
    return { ok: true, imported };
  } catch (e) {
    db.prepare("UPDATE eb_sessions SET status='error', error=? WHERE id=?").run(e.message, s.id);
    return { ok: false, error: e.message };
  }
}

export function remove(sessionRowId) {
  ensure();
  const s = db.prepare('SELECT * FROM eb_sessions WHERE id=?').get(sessionRowId);
  if (!s) return;
  db.prepare('UPDATE accounts SET eb_session=NULL WHERE eb_session=?').run(s.session_id);
  db.prepare('DELETE FROM eb_sessions WHERE id=?').run(s.id);
  call('DELETE', `/sessions/${s.session_id}`).catch(() => {});
}

// Automatischer Abgleich (Intervall wie bei FinTS, Einstellung „alle … Stunden“)
let timer = null;
export function startEbSync(autoCategory) {
  clearInterval(timer);
  const last = new Map();
  const run = async () => {
    for (const p of readProfiles()) await runAs(p.id, async () => {
      ensure();
      if (!getSetting('eb_app_id', '')) return;
      const hours = Math.max(1, getSetting('sync_hours', 4));
      for (const s of db.prepare("SELECT id FROM eb_sessions WHERE status IN ('ready','error')").all()) {
        if (Date.now() - (last.get(s.id) || 0) < hours * 3600e3 - 60e3) continue;
        last.set(s.id, Date.now());
        await sync(s.id, autoCategory).catch(() => {});
      }
    });
  };
  timer = setInterval(run, 3600e3);
  setTimeout(run, 30e3);
}
