// Live-Bankanbindung über FinTS/HBCI (direkt zwischen diesem Rechner und der Bank, keine Cloud).
// Nur lesender Zugriff: Kontostand + Umsätze. Überweisungen sind in der App nicht eingebaut.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { FinTSClient, FinTSConfig } from 'lib-fints';
import { db, DATA_DIR, getSetting, profileId, readProfiles, runAs } from './db.js';
import { txHash } from './bankimport.js';
import { hasWord } from './ocr.js';

// Bekannte FinTS-Adressen. Die vollständige, offizielle Liste erhältst du mit der (kostenlosen) Produktregistrierung.
export const BANK_PRESETS = [
  { name: 'ING', blz: '50010517', url: 'https://fints.ing.de/fints/' },
  { name: 'DKB', blz: '12030000', url: 'https://banking-dkb.s-fints-pt-dkb.de/fints30' },
  { name: 'comdirect', blz: '20041177', url: 'https://fints.comdirect.de/fints' },
  { name: 'Commerzbank', blz: '', url: 'https://fints.commerzbank.de/fints' },
  { name: 'Postbank', blz: '10010010', url: 'https://hbci.postbank.de/banking/hbci.do' },
  { name: 'Consorsbank', blz: '76030080', url: 'https://brokerage-hbci.consorsbank.de/hbci' },
  { name: 'Volksbank / Raiffeisenbank (Atruvia)', blz: '', url: 'https://fints1.atruvia.de/cgi-bin/hbciservlet' },
  { name: 'Sparda-Bank', blz: '', url: 'https://fints.sparda.de/fints' },
  { name: 'Sparkasse (URL je nach Region, siehe Institutsliste)', blz: '', url: '' },
  // Ohne FinTS-Zugang: Umsätze in der App/Webseite der Bank als CSV exportieren und importieren
  { name: 'Revolut', csvOnly: true, hint: 'App → Konto → Kontoauszug → Excel/CSV' },
  { name: 'N26', csvOnly: true, hint: 'Web-App → Kontoauszüge → CSV-Export' },
  { name: 'Trade Republic', csvOnly: true, hint: 'Kontoauszug als PDF/CSV im Profil' },
  { name: 'C24 Bank', csvOnly: true, hint: 'Umsätze → Export' },
  { name: 'bunq', csvOnly: true, hint: 'App → Export → CSV' },
  { name: 'PayPal', csvOnly: true, hint: 'Aktivitäten → Kontoauszüge → CSV' },
  { name: 'Amex', csvOnly: true, hint: 'Umsätze → Herunterladen → CSV' },
];

// ---- PIN-Verschlüsselung (nur wenn „PIN merken“ gewählt wurde) ----
const KEY_FILE = path.join(DATA_DIR, '.schluessel');
if (!fs.existsSync(KEY_FILE)) fs.writeFileSync(KEY_FILE, crypto.randomBytes(32), { mode: 0o600 });
const KEY = fs.readFileSync(KEY_FILE);
const enc = s => {
  const iv = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const e = Buffer.concat([c.update(s, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), e]).toString('base64');
};
const dec = b => {
  const r = Buffer.from(b, 'base64'); const d = crypto.createDecipheriv('aes-256-gcm', KEY, r.subarray(0, 12));
  d.setAuthTag(r.subarray(12, 28)); return Buffer.concat([d.update(r.subarray(28)), d.final()]).toString('utf8');
};

// Je Profil getrennt: Schlüssel = "profil:verbindung"
const keyed = m => ({ get: id => m.get(`${profileId()}:${id}`), set: (id, v) => m.set(`${profileId()}:${id}`, v), has: id => m.has(`${profileId()}:${id}`), delete: id => m.delete(`${profileId()}:${id}`) });
const memPins = keyed(new Map());   // PINs nur im Arbeitsspeicher (wenn nicht gemerkt)
const clients = keyed(new Map());   // aktive FinTS-Dialoge je Verbindung
const pending = keyed(new Map());   // offene TAN-Abfragen je Verbindung

const PRODUCT_VERSION = '1.0';
const productId = () => getSetting('fints_product_id', '') || process.env.FINTS_PRODUCT_ID || '';

const getConn = id => db.prepare('SELECT * FROM bank_connections WHERE id=?').get(id);
// Gemerkte PIN ist mit dem Schlüssel DIESES Rechners verschlüsselt. Kam die Datenbank per Geräte-Abgleich
// von einem anderen Rechner, passt der Schlüssel nicht → wie „keine PIN gemerkt“ behandeln (App fragt nach der PIN)
const pinOf = c => { if (memPins.get(c.id)) return memPins.get(c.id); if (!c.pin_enc) return null; try { return dec(c.pin_enc); } catch { return null; } };
const setStatus = (id, status, error = '') => db.prepare('UPDATE bank_connections SET status=?, error=? WHERE id=?').run(status, error, id);
const answers = r => (r.bankAnswers || []).map(a => `${a.code}: ${a.text}`).join(' · ');

function clientFor(c, fresh = false) {
  if (!fresh && clients.has(c.id)) return clients.get(c.id);
  const pin = pinOf(c);
  if (!pin) throw Object.assign(new Error('PIN wird benötigt'), { needsPin: true });
  if (!productId()) throw new Error('Bitte zuerst die FinTS-Produkt-ID in den Einstellungen eintragen.');
  const config = c.banking_info
    ? FinTSConfig.fromBankingInformation(productId(), PRODUCT_VERSION, JSON.parse(c.banking_info), c.user_id, pin,
        c.tan_method_id || undefined, c.tan_media || undefined, c.customer_id || undefined)
    : FinTSConfig.forFirstTimeUse(productId(), PRODUCT_VERSION, c.url, c.blz, c.user_id, pin, c.customer_id || undefined);
  const client = new FinTSClient(config);
  clients.set(c.id, client);
  return client;
}

function persistInfo(id, client) {
  db.prepare('UPDATE bank_connections SET banking_info=? WHERE id=?').run(JSON.stringify(client.config.bankingInformation), id);
}

const tanInfo = (client, r) => ({
  needsTan: true,
  challenge: r.tanChallenge || 'Bitte Freigabe in deiner Banking-App bestätigen.',
  photo: r.tanPhoto ? { mime: r.tanPhoto.mimeType, data: Buffer.from(r.tanPhoto.image || []).toString('base64') } : null,
  decoupled: !!client.config.selectedTanMethod?.isDecoupled,
});

export function createConnection({ name, blz, url, userId, customerId, pin, remember }) {
  const r = db.prepare('INSERT INTO bank_connections(name,blz,url,user_id,customer_id,pin_enc) VALUES(?,?,?,?,?,?)')
    .run(name || 'Bank', blz, url, userId, customerId || null, remember ? enc(pin) : null);
  const id = Number(r.lastInsertRowid);
  memPins.set(id, pin);
  return id;
}

export function setPin(id, pin, remember) {
  memPins.set(+id, pin);
  db.prepare('UPDATE bank_connections SET pin_enc=? WHERE id=?').run(remember ? enc(pin) : null, id);
  clients.delete(+id);
}

// Schritt 1/2 der Einrichtung: Synchronisieren, TAN-Verfahren ermitteln, Konten abrufen
export async function setup(id, { tanMethodId, tanMedia } = {}) {
  const c = getConn(id);
  if (tanMethodId) {
    db.prepare('UPDATE bank_connections SET tan_method_id=?, tan_media=? WHERE id=?').run(tanMethodId, tanMedia || null, id);
  }
  const client = clientFor(getConn(id), true);
  if (tanMethodId) { client.selectTanMethod(+tanMethodId); if (tanMedia) client.selectTanMedia(tanMedia); }
  let r = await client.synchronize();
  persistInfo(id, client);
  if (!r.success) { setStatus(id, 'error', answers(r)); return { ok: false, error: answers(r) || 'Verbindung fehlgeschlagen' }; }
  if (r.requiresTan) { pending.set(+id, { kind: 'sync', ref: r.tanReference }); return tanInfo(client, r); }
  return afterSync(id, client);
}

function afterSync(id, client) {
  persistInfo(id, client);
  const info = client.config.bankingInformation;
  const accounts = info?.upd?.bankAccounts || [];
  if (!accounts.length) {
    const methods = client.config.availableTanMethods.map(m => ({ id: m.id, name: m.name, decoupled: m.isDecoupled, media: m.activeTanMedia, mediaRequired: String(m.tanMediaRequirement) === '2' || /required/i.test(String(m.tanMediaRequirement)) }));
    setStatus(id, 'choose_tan');
    return { ok: true, step: 'tan_method', tanMethods: methods, bankName: info?.bpd?.bankName };
  }
  setStatus(id, 'ready');
  return {
    ok: true, step: 'accounts', bankName: info?.bpd?.bankName,
    accounts: accounts.map((a, i) => ({ index: i, iban: a.iban || '', number: a.accountNumber, product: a.product || '', holder: a.holder1, type: a.accountType,
      linked: !!db.prepare("SELECT 1 FROM accounts WHERE connection_id=? AND json_extract(fints_ref,'$.accountNumber')=? AND COALESCE(json_extract(fints_ref,'$.subAccountId'),'')=?").get(id, a.accountNumber, a.subAccountId || '') })),
  };
}

export function linkAccounts(id, list) {
  const c = getConn(id);
  const accs = JSON.parse(c.banking_info).upd.bankAccounts;
  const ins = db.prepare('INSERT INTO accounts(name,bank,iban,space_id,connection_id,fints_ref) VALUES(?,?,?,?,?,?)');
  for (const { index, name, space_id } of list) {
    const a = accs[index];
    ins.run(name || a.product || a.iban, c.name, a.iban || '', space_id || null, id, JSON.stringify(a));
  }
}

// TAN eingeben bzw. Freigabe (pushTAN) bestätigen
export async function submitTan(id, tan) {
  const p = pending.get(+id);
  if (!p) return { ok: false, error: 'Keine offene TAN-Abfrage.' };
  const c = getConn(id);
  const client = clientFor(c);
  if (p.kind === 'sync') {
    const r = await client.synchronizeWithTan(p.ref, tan || undefined);
    if (r.requiresTan) return { ...tanInfo(client, r), waiting: true };
    pending.delete(+id);
    if (!r.success) return { ok: false, error: answers(r) };
    return afterSync(id, client);
  }
  if (p.kind === 'statements') {
    const r = await client.getAccountStatementsWithTan(p.ref, tan || undefined);
    if (r.requiresTan) return { ...tanInfo(client, r), waiting: true };
    pending.delete(+id);
    if (!r.success) return { ok: false, error: answers(r) };
    const n = storeStatements(p.accountId, r.statements);
    return syncConnection(id, { resumeAfter: p.accountId, imported: n });
  }
  return { ok: false };
}

function storeStatements(accountId, statements) {
  const ins = db.prepare(`INSERT OR IGNORE INTO transactions(account_id,date,amount,counterparty,purpose,hash,category_id,space_id)
    VALUES(?,?,?,?,?,?,?,?)`);
  const acc = db.prepare('SELECT * FROM accounts WHERE id=?').get(accountId);
  const cats = db.prepare('SELECT * FROM categories').all();
  let n = 0; const seen = new Map();
  let last = null;
  for (const st of statements || []) {
    for (const t of st.transactions || []) {
      const date = new Date(t.entryDate || t.valueDate).toISOString().slice(0, 10);
      const row = { date, amount: +t.amount, counterparty: t.remoteName || '', purpose: t.purpose || t.bookingText || '' };
      const k = `${row.date}|${row.amount}|${row.counterparty}|${row.purpose}`;
      const occ = (seen.get(k) || 0) + 1; seen.set(k, occ);
      const cat = autoCategory(cats, row, acc.space_id);
      n += ins.run(accountId, row.date, row.amount, row.counterparty, row.purpose, txHash(accountId, row, occ), cat?.id ?? null, cat?.space_id ?? acc.space_id).changes;
    }
    if (st.closingBalance) last = st.closingBalance;
  }
  if (last) db.prepare('UPDATE accounts SET balance=?, balance_date=? WHERE id=?').run(last.value, new Date(last.date).toISOString().slice(0, 10), accountId);
  return n;
}

export function autoCategory(cats, t, spaceId) {
  const text = `${t.counterparty} ${t.purpose}`;
  const pool = cats.filter(c => (t.amount < 0 ? c.kind === 'expense' : c.kind === 'income'));
  const ordered = [...pool.filter(c => c.space_id === spaceId), ...pool.filter(c => c.space_id !== spaceId)];
  return ordered.find(c => (c.keywords || '').split(',').map(k => k.trim().toLowerCase()).filter(Boolean).some(k => hasWord(text, k)));
}

// Umsätze aller verknüpften Konten einer Verbindung abrufen
export async function syncConnection(id, { resumeAfter = null, imported = 0 } = {}) {
  const c = getConn(id);
  if (!c?.banking_info) return { ok: false, error: 'Verbindung ist noch nicht eingerichtet.' };
  let client;
  try { client = clientFor(c); } catch (e) { setStatus(id, e.needsPin ? 'needs_pin' : 'error', e.message); return { ok: false, needsPin: !!e.needsPin, error: e.message }; }
  const accs = db.prepare('SELECT * FROM accounts WHERE connection_id=? ORDER BY id').all(id);
  let skip = resumeAfter != null;
  try {
    for (const a of accs) {
      if (skip) { if (a.id === resumeAfter) skip = false; continue; }
      const ref = JSON.parse(a.fints_ref);
      const lastTx = db.prepare('SELECT MAX(date) d FROM transactions WHERE account_id=?').get(a.id).d;
      const from = lastTx ? new Date(new Date(lastTx).getTime() - 14 * 864e5) : new Date(Date.now() - 365 * 864e5);
      if (client.canGetAccountBalance(ref)) {
        const b = await client.getAccountBalance(ref);
        if (b.success && !b.requiresTan && b.balance) db.prepare('UPDATE accounts SET balance=?, balance_date=? WHERE id=?').run(b.balance.balance, new Date(b.balance.date).toISOString().slice(0, 10), a.id);
      }
      if (!client.canGetAccountStatements(ref)) continue;
      const r = await client.getAccountStatements(ref, from);
      if (r.bankingInformationUpdated) persistInfo(id, client);
      if (r.requiresTan) {
        pending.set(+id, { kind: 'statements', ref: r.tanReference, accountId: a.id });
        setStatus(id, 'needs_tan');
        return tanInfo(client, r);
      }
      if (!r.success) throw new Error(answers(r) || 'Abruf fehlgeschlagen');
      imported += storeStatements(a.id, r.statements);
    }
    db.prepare("UPDATE bank_connections SET last_sync=datetime('now','localtime'), status='ready', error='' WHERE id=?").run(id);
    return { ok: true, imported };
  } catch (e) {
    clients.delete(+id);
    setStatus(id, 'error', e.message);
    return { ok: false, error: e.message };
  }
}

export function listConnections() {
  return db.prepare('SELECT id,name,blz,url,user_id,last_sync,status,error,tan_method_id, pin_enc IS NOT NULL AS pin_saved FROM bank_connections').all()
    .map(c => ({ ...c, pin_available: !!(c.pin_saved || memPins.has(c.id)), tan_pending: pending.has(c.id) }));
}

export function deleteConnection(id) {
  db.prepare('UPDATE accounts SET connection_id=NULL WHERE connection_id=?').run(id);
  db.prepare('DELETE FROM bank_connections WHERE id=?').run(id);
  memPins.delete(+id); clients.delete(+id); pending.delete(+id);
}

// Automatischer Hintergrund-Abgleich (Standard: alle 4 Stunden, solange die App läuft)
let timer = null;
export function startAutoSync() {
  // Läuft stündlich; jedes Profil wird gemäß seinem eigenen Intervall abgeglichen.
  const last = new Map();
  const run = async () => {
    for (const p of readProfiles()) {
      await runAs(p.id, async () => {
        const hours = Math.max(1, getSetting('sync_hours', 4));
        if (Date.now() - (last.get(p.id) || 0) < hours * 3600e3 - 60e3) return;
        last.set(p.id, Date.now());
        for (const c of listConnections()) {
          if ((c.status === 'ready' || c.status === 'error') && c.pin_available) {
            try { await syncConnection(c.id); } catch (e) { console.error('Auto-Sync', c.name, e.message); }
          }
        }
      });
    }
  };
  clearInterval(timer);
  timer = setInterval(run, 3600e3);
  setTimeout(run, 20e3);
}
