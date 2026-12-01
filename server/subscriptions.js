// Erkennt wiederkehrende Abbuchungen (Abos/Verträge) aus den Kontoumsätzen.
import { db } from './db.js';

// Direktlinks zu Kündigungsseiten bekannter Anbieter (Fast-Track).
export const CANCEL_LINKS = [
  ['netflix', 'Netflix', 'https://www.netflix.com/cancelplan'],
  ['spotify', 'Spotify', 'https://www.spotify.com/de/account/subscription/'],
  ['disney', 'Disney+', 'https://www.disneyplus.com/de-de/account/subscription'],
  ['amazon prime', 'Amazon Prime', 'https://www.amazon.de/mc/pipelines/cancellation'],
  ['amazon digital', 'Amazon Prime', 'https://www.amazon.de/mc/pipelines/cancellation'],
  ['audible', 'Audible', 'https://www.audible.de/account/overview'],
  ['dazn', 'DAZN', 'https://www.dazn.com/de-DE/myaccount'],
  ['sky deutschland', 'Sky', 'https://www.sky.de/kuendigen'],
  ['wow', 'WOW', 'https://www.wowtv.de/account'],
  ['youtube', 'YouTube Premium', 'https://www.youtube.com/paid_memberships'],
  ['google', 'Google One / Play', 'https://play.google.com/store/account/subscriptions'],
  ['apple', 'Apple Abos', 'https://apps.apple.com/account/subscriptions'],
  ['microsoft', 'Microsoft 365', 'https://account.microsoft.com/services'],
  ['adobe', 'Adobe', 'https://account.adobe.com/plans'],
  ['dropbox', 'Dropbox', 'https://www.dropbox.com/account/plan'],
  ['github', 'GitHub', 'https://github.com/settings/billing'],
  ['notion', 'Notion', 'https://www.notion.so/my-account'],
  ['chatgpt', 'ChatGPT', 'https://chatgpt.com/#settings/Subscription'],
  ['openai', 'OpenAI', 'https://chatgpt.com/#settings/Subscription'],
  ['anthropic', 'Claude', 'https://claude.ai/settings/billing'],
  ['mcfit', 'McFit', 'https://www.mcfit.com/de/kuendigung/'],
  ['urban sports', 'Urban Sports Club', 'https://urbansportsclub.com/de/profile/membership'],
  ['telekom', 'Telekom', 'https://www.telekom.de/kuendigung'],
  ['vodafone', 'Vodafone', 'https://www.vodafone.de/hilfe/vertrag-kuendigen.html'],
  ['o2', 'O2', 'https://www.o2online.de/vertragskuendigung/'],
  ['1&1', '1&1', 'https://www.1und1.de/kuendigung'],
  ['congstar', 'congstar', 'https://www.congstar.de/kuendigung/'],
  ['rundfunk', 'Rundfunkbeitrag', 'https://www.rundfunkbeitrag.de/buergerinnen_und_buerger/formulare/abmelden/index_ger.html'],
  ['zeit', 'ZEIT Abo', 'https://abo.zeit.de/kuendigung/'],
  ['spiegel', 'SPIEGEL+', 'https://www.spiegel.de/kuendigung'],
  ['playstation', 'PlayStation Plus', 'https://www.playstation.com/de-de/support/subscriptions/'],
  ['xbox', 'Xbox Game Pass', 'https://account.microsoft.com/services'],
  ['nintendo', 'Nintendo Online', 'https://accounts.nintendo.com/'],
  ['paramount', 'Paramount+', 'https://www.paramountplus.com/de/account/'],
  ['rtl+', 'RTL+', 'https://plus.rtl.de/mein-konto'],
  ['joyn', 'Joyn', 'https://www.joyn.de/mein-account'],
  ['check24', 'CHECK24', 'https://kundenbereich.check24.de/'],
];

export function cancelInfo(text) {
  const t = (text || '').toLowerCase();
  const hit = CANCEL_LINKS.find(([k]) => t.includes(k));
  return hit ? { provider: hit[1], url: hit[2] } : null;
}

const norm = s => (s || '').toLowerCase()
  .replace(/\b(gmbh|ag|se|ltd|inc|s\.?a\.?r\.?l\.?|ug|kg|co|europe|deutschland|germany|payments?|paypal \(europe\)|\.com|\.de)\b/g, '')
  .replace(/[^a-zäöüß0-9+& ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');

const INTERVALS = [
  ['weekly', 7, 2], ['monthly', 30.4, 5], ['quarterly', 91, 10], ['halfyearly', 182, 15], ['yearly', 365, 20],
];

export function detectSubscriptions() {
  const rows = db.prepare(`SELECT t.*, a.space_id AS acc_space FROM transactions t JOIN accounts a ON a.id=t.account_id
    WHERE t.amount < 0 ORDER BY t.date`).all();
  const groups = new Map();
  for (const r of rows) {
    const key = norm(r.counterparty) || norm(r.purpose);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const found = [];
  for (const [key, list] of groups) {
    if (list.length < 2) continue;
    const last = list[list.length - 1];
    const similar = list.filter(r => Math.abs(r.amount - last.amount) <= Math.max(0.5, Math.abs(last.amount) * 0.08));
    if (similar.length < 2) continue;
    const gaps = [];
    for (let i = 1; i < similar.length; i++) gaps.push((new Date(similar[i].date) - new Date(similar[i - 1].date)) / 864e5);
    const med = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)];
    const iv = INTERVALS.find(([, d, tol]) => Math.abs(med - d) <= tol);
    if (!iv) continue;
    // Regelmäßigkeit: mind. 75 % der Abstände passen zum Rhythmus; kurze Rhythmen brauchen mind. 3 Buchungen
    const regular = gaps.filter(g => Math.abs(g - iv[1]) <= iv[2]).length / gaps.length;
    if (regular < 0.75 || (iv[1] < 300 && similar.length < 3 && !cancelInfo(last.counterparty + ' ' + last.purpose))) continue;
    found.push({ key, name: last.counterparty || key, amount: last.amount, interval: iv[0], days: iv[1],
      last_date: last.date, count: similar.length, account_id: last.account_id, space_id: last.space_id ?? last.acc_space,
      sample: `${last.counterparty} ${last.purpose}` });
  }
  return found;
}

// Gespeicherte + erkannte Abos zusammenführen
export function listSubscriptions() {
  const detected = detectSubscriptions();
  const saved = db.prepare('SELECT * FROM subscriptions').all();
  const byMatch = new Map(saved.map(s => [s.match, s]));
  const today = Date.now();
  const out = [];
  for (const d of detected) {
    const s = byMatch.get(d.key);
    if (s?.ignored) continue;
    const overdue = (today - new Date(d.last_date)) / 864e5 > d.days * 1.6;
    const ci = cancelInfo(d.sample);
    const next = new Date(new Date(d.last_date).getTime() + d.days * 864e5).toISOString().slice(0, 10);
    out.push({
      id: s?.id ?? null, match: d.key, name: s?.name || ci?.provider || d.name, amount: d.amount, interval: d.interval,
      last_date: d.last_date, next_date: overdue ? null : next, count: d.count, account_id: d.account_id,
      space_id: s?.space_id ?? d.space_id,
      status: s?.status === 'cancelled' ? (overdue ? 'cancelled' : 'cancel_pending') : overdue ? 'inactive' : 'active',
      cancel_url: s?.cancel_url || ci?.url || '', note: s?.note || '', detected: true,
    });
    byMatch.delete(d.key);
  }
  // Manuell angelegte Abos, die (noch) nicht in den Umsätzen auftauchen
  for (const s of byMatch.values()) {
    if (s.ignored) continue;
    out.push({ ...s, detected: false, next_date: null, last_date: null, count: 0 });
  }
  return out.sort((a, b) => a.amount - b.amount);
}
