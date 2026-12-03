// Finanzzentrale – Oberfläche (läuft im Browser bzw. im App-Fenster, auf PC/Mac und Handy)
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eurF = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
const eur = n => (n == null || n === '' ? '–' : eurF.format(+n));
const dt = d => (d ? new Date(d.length <= 10 ? d + 'T12:00' : d).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '–');
const dtt = d => (d ? new Date(d).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–');
const monthName = m => new Date(m + '-15').toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
const shiftMonth = (m, d) => { const x = new Date(m + '-15'); x.setMonth(x.getMonth() + d); return x.toISOString().slice(0, 7); };
const num = v => { if (v === '' || v == null) return null; let s = String(v).trim().replace(/\s|€/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return Number.isFinite(n) ? n : null; };
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const INTERVAL = { weekly: 'wöchentlich', monthly: 'monatlich', quarterly: 'vierteljährlich', halfyearly: 'halbjährlich', yearly: 'jährlich' };
const PER_MONTH = { weekly: 4.33, monthly: 1, quarterly: 1 / 3, halfyearly: 1 / 6, yearly: 1 / 12 };

// ---------- Icons (Linien-Icons, passen sich Hell/Dunkel an) ----------
const P = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  tx: '<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
  receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
  layers: '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  bank: '<path d="M3 22h18"/><path d="M6 18v-7"/><path d="M10 18v-7"/><path d="M14 18v-7"/><path d="M18 18v-7"/><path d="M12 2 20 7H4z"/>',
  settings: '<path d="M21 4h-7"/><path d="M10 4H3"/><path d="M21 12h-9"/><path d="M8 12H3"/><path d="M21 20h-5"/><path d="M12 20H3"/><path d="M14 2v4"/><path d="M8 10v4"/><path d="M16 18v4"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 12h10"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/>',
  invoice: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M12 18v-6"/><path d="m9 15 3 3 3-3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  monitor: '<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8M12 17v4"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  pie: '<path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/>',
  bars: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
  gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  rotate: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  phone: '<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
  server: '<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01M6 18h.01"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  edit: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  car: '<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
  up: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>', down: '<path d="M17 7 7 17"/><path d="M17 17H7V7"/>',
  wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  sync: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
};
const I = (n, cls = '') => `<svg class="i ${cls ? 'i-' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;


// ---------- Pocket-Symbole (einheitliche Schwarz-Weiß-Linienzeichnungen) ----------
const CAT_ICONS = {
  cart: ['Einkauf', '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/>'],
  home: ['Wohnen', '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'],
  party: ['Freizeit', '<path d="M5.8 11.3 2 22l10.7-3.79"/><path d="M4 3h.01"/><path d="M22 8h.01"/><path d="M15 2h.01"/><path d="M22 20h.01"/><path d="m22 2-2.24.75a2.9 2.9 0 0 0-1.96 3.12c.1.86-.57 1.63-1.45 1.63h-.38c-.86 0-1.6.6-1.76 1.44L14 10"/><path d="m22 13-.82-.33c-.86-.34-1.82.2-1.98 1.11c-.11.7-.72 1.22-1.43 1.22H17"/><path d="m11 2 .33.82c.34.86-.2 1.82-1.11 1.98C9.52 4.9 9 5.52 9 6.23V7"/><path d="M11 13c1.93 1.93 2.83 4.17 2 5-.83.83-3.07-.07-5-2-1.93-1.93-2.83-4.17-2-5 .83-.83 3.07.07 5 2Z"/>'],
  tv: ['Streaming', '<rect width="20" height="15" x="2" y="7" rx="2"/><path d="m17 2-5 5-5-5"/>'],
  salary: ['Gehalt', '<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>'],
  box: ['Produkte', '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/><path d="m7.5 4.27 9 5.15"/>'],
  fuel: ['Tanken', '<path d="M3 22h12"/><path d="M4 9h10"/><path d="M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18"/><path d="M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2a2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5"/>'],
  plug: ['Laden', '<path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z"/><path d="m2 22 3-3"/><path d="M7.5 13.5 10 11"/><path d="M10.5 16.5 13 14"/><path d="m18 3-4 4h6l-4 4"/>'],
  office: ['Büro', '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>'],
  briefcase: ['Geschäft', '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>'],
  laptop: ['Software', '<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>'],
  money: ['Umsatz', '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>'],
  car: ['Auto', P.car],
  food: ['Essen', '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>'],
  coffee: ['Café', '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>'],
  health: ['Gesundheit', '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>'],
  shield: ['Versicherung', '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>'],
  bulb: ['Strom', '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>'],
  phone: ['Handy', P.phone],
  gift: ['Geschenke', '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>'],
  plane: ['Reisen', '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'],
  bus: ['Verkehr', '<path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/>'],
  shirt: ['Kleidung', '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>'],
  book: ['Bildung', '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>'],
  tools: ['Werkzeug', '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'],
  pet: ['Haustier', '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/>'],
  tax: ['Steuern', P.bank],
  receipt: ['Rechnungen', P.receipt],
  repeat: ['Abos', P.repeat],
  wallet: ['Sonstiges', P.wallet],
  tag: ['Allgemein', '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r="1"/>'],
};
const EMOJI_MAP = { '🛒': 'cart', '🏠': 'home', '🎉': 'party', '📺': 'tv', '💶': 'salary', '📦': 'box', '⛽': 'fuel', '🔌': 'plug', '🖇️': 'office', '💻': 'laptop', '💰': 'money', '📁': 'tag', '🚗': 'car' };
const catKey = c => (CAT_ICONS[c?.icon] ? c.icon : EMOJI_MAP[c?.icon] || 'tag');
const catSvg = (c, size = 18) => `<svg class="i" style="width:${size}px;height:${size}px" viewBox="0 0 24 24" aria-hidden="true">${CAT_ICONS[catKey(c)][1]}</svg>`;
const catIco = (c, size = '') => `<span class="ico cat ${size === 'sm' ? 'ico-sm' : ''}">${catSvg(c, size === 'sm' ? 15 : 18)}</span>`;

// ---------- Hell / Dunkel ----------
const mq = matchMedia('(prefers-color-scheme: dark)');
const themePref = () => localStorage.getItem('theme') || 'system';
function applyTheme() { const t = themePref(); document.documentElement.dataset.theme = t === 'system' ? (mq.matches ? 'dark' : 'light') : t; }
mq.addEventListener('change', applyTheme); applyTheme();
const themeSeg = () => `<div class="seg" id="themeSeg">${[['light', 'sun', 'Hell'], ['dark', 'moon', 'Dunkel'], ['system', 'monitor', 'Auto']].map(([k, i, l]) => `<button data-t="${k}" class="${themePref() === k ? 'on' : ''}" title="${l}">${I(i, 'sm')}<span class="tl">${l}</span></button>`).join('')}</div>`;
function bindThemeSeg(root = document) {
  $$('#themeSeg button', root).forEach(b => b.onclick = () => { localStorage.setItem('theme', b.dataset.t); applyTheme(); $$('#themeSeg button').forEach(x => x.classList.toggle('on', x.dataset.t === b.dataset.t)); });
}

// ---------- API & UI-Hilfen ----------
async function api(url, opts = {}) {
  const o = { ...opts, headers: { ...(opts.headers || {}) } };
  if (o.body && !(o.body instanceof FormData)) { o.headers['content-type'] = 'application/json'; o.body = JSON.stringify(o.body); }
  const r = await fetch(url, o);
  if (r.status === 401 && !url.startsWith('/api/auth')) { renderLogin(); throw new Error('Bitte anmelden'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || r.statusText);
  return j;
}
const post = (u, b) => api(u, { method: 'POST', body: b });
const put = (u, b) => api(u, { method: 'PUT', body: b });
const del = u => api(u, { method: 'DELETE' });
function toast(msg, ms = 2600) { const d = document.createElement('div'); d.textContent = msg; $('#toast').append(d); setTimeout(() => d.remove(), ms); }
function modal(html, { wide = false, onClose } = {}) {
  const bg = document.createElement('div'); bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}">${html}</div>`;
  const close = () => { bg.remove(); onClose?.(); };
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  $$('[data-close]', bg).forEach(b => b.onclick = close);
  $('#modal-root').append(bg);
  return { el: $('.modal', bg), close };
}
const mhead = t => `<div class="mh"><h2>${t}</h2><button class="ghost icon-btn" data-close>${I('x')}</button></div>`;
const formData = el => Object.fromEntries($$('[name]', el).filter(i => i.type !== 'radio' || i.checked).map(i => [i.name, i.type === 'checkbox' ? i.checked : i.value]));
const segBind = (sel, cb) => $$(sel + ' button').forEach(b => b.onclick = () => { $$(sel + ' button').forEach(x => x.classList.remove('on')); b.classList.add('on'); cb(b.dataset); });

// ---------- Zustand ----------
const S = { meta: null, space: localStorage.getItem('space') || '', month: new Date().toISOString().slice(0, 7), folder: null, chart: localStorage.getItem('chart') || 'bars' };
const loadMeta = async () => (S.meta = await api('/api/meta'));
const spaceName = id => S.meta.spaces.find(s => s.id === id)?.name || '–';
const cat = id => S.meta.categories.find(c => c.id === +id);
function catOptions(sel, kind = null, emptyLabel = '— ohne Pocket —') {
  let o = `<option value="">${emptyLabel}</option>`;
  for (const sp of S.meta.spaces) {
    const cs = S.meta.categories.filter(c => c.space_id === sp.id && (!kind || c.kind === kind));
    if (cs.length) o += `<optgroup label="${esc(sp.name)}">` + cs.map(c => `<option value="${c.id}" ${c.id === +sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('') + '</optgroup>';
  }
  return o;
}
const spaceOptions = (sel, empty = '') => (empty ? `<option value="">${empty}</option>` : '') + S.meta.spaces.map(s => `<option value="${s.id}" ${s.id === +sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
const spaceSeg = () => `<div class="seg" id="spaceSeg"><button data-s="" class="${!S.space ? 'on' : ''}">Alle</button>${S.meta.spaces.map(s => `<button data-s="${s.id}" class="${S.space == s.id ? 'on' : ''}">${esc(s.name)}</button>`).join('')}</div>`;
function bindSpaceSeg(rerender) { $$('#spaceSeg button').forEach(b => b.onclick = () => { S.space = b.dataset.s; localStorage.setItem('space', S.space); rerender(); }); }

// ---------- Anmeldung / Profil ----------
const logo = () => `<div class="logo">${I('bars')}</div>`;
async function renderLogin(mode) {
  const st = await api('/api/auth/status');
  mode ||= st.configured ? 'login' : 'setup';
  const forms = {
    setup: `<h1>Willkommen</h1><p class="muted">Lege dein Profil an. Alle Daten bleiben auf diesem Rechner.</p>
      <div class="form"><label class="f">Name<input name="name" autocomplete="name" placeholder="Vor- und Nachname"></label>
      <label class="f">E-Mail-Adresse<input name="email" type="email" autocomplete="email" required></label>
      <label class="f">Passwort (mind. 8 Zeichen)<input name="password" type="password" autocomplete="new-password" minlength="8" required></label>
      <label class="f">Passwort wiederholen<input name="password2" type="password" autocomplete="new-password" minlength="8" required></label></div>
      <button class="primary" style="width:100%;margin-top:18px;padding:11px">Profil erstellen</button>`,
    login: `<h1>Anmelden</h1><p class="muted">${esc(st.name || '')} ${st.name ? '·' : ''} ${esc(st.email || '')}</p>
      <label class="f">Passwort<input name="password" type="password" autocomplete="current-password" required autofocus></label>
      <button class="primary" style="width:100%;margin-top:16px;padding:11px">Anmelden</button>
      <button type="button" id="tid" style="width:100%;margin-top:8px;padding:11px;display:none">${I('key', 'sm')}Mit Touch ID entsperren</button>
      <p class="small" style="text-align:center;margin-top:14px"><a href="#" id="forgot">Passwort vergessen?</a></p>`,
    reset: `<h1>Neues Passwort</h1><p class="muted">Gib den Wiederherstellungscode ein, den du bei der Einrichtung erhalten hast.</p>
      <div class="form"><label class="f">Wiederherstellungscode<input name="code" placeholder="XXXXXX-XXXXXX-XXXXXX-XXXXXX" autocomplete="off"></label>
      <label class="f">Neues Passwort (mind. 8 Zeichen)<input name="password" type="password" autocomplete="new-password" minlength="8"></label></div>
      <button class="primary" style="width:100%;margin-top:16px;padding:11px">Passwort ändern</button>
      <p class="small" style="text-align:center;margin-top:14px"><a href="#" id="back">Zurück</a></p>`,
  };
  $('#app').innerHTML = `<div class="center"><form class="card login" id="lf">${logo()}${forms[mode]}<p class="small neg" id="err"></p>
    <div class="row" style="justify-content:center;margin-top:8px">${themeSeg()}</div></form></div>`;
  bindThemeSeg();
  $('#forgot')?.addEventListener('click', e => { e.preventDefault(); renderLogin('reset'); });
  // Touch ID (nur im installierten Programm auf Macs mit Fingerabdrucksensor)
  if (mode === 'login' && window.fzDesktop) {
    window.fzDesktop.touchIdAvailable().then(ok => {
      if (!ok) return;
      const b = $('#tid'); b.style.display = 'flex';
      const go = async () => { const r = await window.fzDesktop.unlockWithTouchId(); if (r.ok) boot(); else if (r.error !== 'Abgebrochen') $('#err').textContent = r.error; };
      b.onclick = go; go();
    });
  }
  $('#back')?.addEventListener('click', e => { e.preventDefault(); renderLogin('login'); });
  $('#lf').onsubmit = async e => {
    e.preventDefault(); const f = formData(e.target);
    try {
      if (mode === 'setup') {
        if (f.password !== f.password2) throw new Error('Die Passwörter stimmen nicht überein.');
        const r = await post('/api/auth/setup', f);
        return showRecovery(r.recoveryCode);
      }
      await post(mode === 'login' ? '/api/auth/login' : '/api/auth/reset', f);
      boot();
    } catch (er) { $('#err').textContent = er.message; }
  };
}
function showRecovery(code) {
  $('#app').innerHTML = `<div class="center"><div class="card login">${logo()}<h1>Fast fertig</h1>
    <p class="muted">Das ist dein <b>Wiederherstellungscode</b>. Damit kannst du ein neues Passwort setzen, falls du es vergisst. Notiere ihn oder mach ein Foto – er wird nur jetzt angezeigt.</p>
    <div class="codebox">${esc(code)}</div>
    <button class="primary" id="go" style="width:100%;padding:11px">Ich habe den Code notiert</button></div></div>`;
  $('#go').onclick = () => { location.hash = '#/'; boot(); };
}

// ---------- Rahmen ----------
const NAV = [
  ['', 'dash', 'Übersicht'], ['umsaetze', 'tx', 'Umsätze'], ['belege', 'receipt', 'Belege & Steuer'], ['scanner', 'scan', 'Scanner'], ['handy', 'phone', 'Handyscanner'],
  ['pockets', 'layers', 'Pockets & Budgets'], ['abos', 'repeat', 'Abos & Verträge'], ['raten', 'clock', 'Raten & Kredite'], ['laden', 'zap', 'E-Auto laden'], ['konten', 'bank', 'Konten & Bank'], ['einstellungen', 'settings', 'Einstellungen'],
];
const MNAV = [['', 'dash', 'Übersicht'], ['umsaetze', 'tx', 'Umsätze'], ['scanner', 'scan', 'Scannen', true], ['belege', 'receipt', 'Belege'], ['mehr', 'menu', 'Mehr']];
function shell(route) {
  return `<div class="shell"><aside class="side"><div class="brand">${logo()}<span class="bt">Finanzzentrale</span></div>
    <nav class="nav">${NAV.map(([r, i, l]) => `<a href="#/${r}" class="${route === r ? 'on' : ''}" title="${l}">${I(i)}<span class="lbl">${l}</span></a>`).join('')}</nav>
    <div class="foot">${themeSeg()}<div class="note">${I('lock', 'sm')}Daten lokal auf diesem Rechner</div></div></aside>
    <main id="main"></main></div>
    <nav class="mnav">${MNAV.map(([r, i, l, fab]) => fab ? `<a href="#/${r}" class="fab"><span class="fb">${I(i)}</span>${l}</a>` : `<a href="#/${r}" class="${route === r ? 'on' : ''}">${I(i)}${l}</a>`).join('')}</nav>`;
}
const ROUTES = {};
async function router() {
  let route = location.hash.replace(/^#\/?/, '').split('?')[0];
  if (route === 'upload') route = 'scanner';
  $('#modal-root').innerHTML = '';
  $('#app').innerHTML = shell(route);
  bindThemeSeg($('.side'));
  $$('.side .tl').forEach(x => x.remove());
  window.scrollTo(0, 0);
  try { await (ROUTES[route] || ROUTES[''])($('#main')); } catch (e) { if (e.message !== 'Bitte anmelden') $('#main').innerHTML = `<div class="card">Fehler: ${esc(e.message)}</div>`; }
}
window.addEventListener('hashchange', router);

// „Neu“-Menü: Umsatz, Rechnung, Scan, Upload
function newMenu(after) {
  const m = modal(`${mhead('Neu eintragen')}<div class="menu">
    <button data-a="tx"><span class="ico">${I('tx')}</span><div><b>Umsatz eintragen</b><span>Einnahme oder Ausgabe manuell erfassen (z. B. Bargeld, oder solange keine Bank verbunden ist)</span></div></button>
    <button data-a="inv"><span class="ico">${I('invoice')}</span><div><b>Rechnung eintragen</b><span>Eigene Rechnung an Kunden (Einnahme) oder erhaltene Rechnung – mit Status offen/bezahlt</span></div></button>
    <button data-a="scan"><span class="ico">${I('scan')}</span><div><b>Beleg scannen</b><span>Mit der Kamera fotografieren, wird zu einem PDF</span></div></button>
    <button data-a="up"><span class="ico">${I('upload')}</span><div><b>Datei hochladen</b><span>PDF oder Bild einer Rechnung</span></div></button></div>`);
  $$('[data-a]', m.el).forEach(b => b.onclick = () => {
    m.close();
    ({ tx: () => txModal(after), inv: () => invoiceModal('income', after), scan: () => (location.hash = '#/scanner'), up: () => (location.hash = '#/belege') })[b.dataset.a]();
  });
}

// ---------- Diagramme ----------
function barChart(rows) {
  if (!rows.length) return `<div class="empty small">${I('bars')}<div>Noch keine Daten</div></div>`;
  const W = 680, H = 230, padL = 46, padB = 24, max = Math.max(1, ...rows.flatMap(r => [r.income, r.expense]));
  const nice = Math.pow(10, Math.floor(Math.log10(max))); const top = Math.ceil(max / nice) * nice;
  const bw = (W - padL) / rows.length, y = v => H - padB - (v / top) * (H - padB - 10);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  for (let k = 0; k <= 4; k++) { const v = top * k / 4; s += `<line class="grid-l" x1="${padL}" x2="${W}" y1="${y(v)}" y2="${y(v)}"/><text x="${padL - 8}" y="${y(v) + 4}" text-anchor="end">${v >= 1000 ? (v / 1000).toLocaleString('de-DE') + 'k' : v}</text>`; }
  rows.forEach((r, i) => {
    const x = padL + i * bw, w = Math.min(16, bw * .3);
    s += `<rect x="${x + bw / 2 - w - 2}" y="${y(r.income)}" width="${w}" height="${Math.max(0, H - padB - y(r.income))}" rx="3" fill="var(--pos)"><title>Einnahmen ${eur(r.income)}</title></rect>`;
    s += `<rect x="${x + bw / 2 + 2}" y="${y(r.expense)}" width="${w}" height="${Math.max(0, H - padB - y(r.expense))}" rx="3" fill="var(--neg)" opacity=".85"><title>Ausgaben ${eur(r.expense)}</title></rect>`;
    s += `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${new Date(r.m + '-15').toLocaleDateString('de-DE', { month: 'short' })}</text>`;
  });
  return s + '</svg>';
}
function donut(parts, centerTop, centerBottom, size = 200) {
  const total = parts.reduce((s, p) => s + p.v, 0);
  const r = 80, c = 2 * Math.PI * r; let off = 0;
  let s = `<svg class="donut" viewBox="0 0 200 200" width="${size}" height="${size}"><circle cx="100" cy="100" r="${r}" fill="none" stroke="var(--panel2)" stroke-width="22"/>`;
  if (total > 0) for (const p of parts) {
    const len = p.v / total * c;
    s += `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${p.color}" stroke-width="22" stroke-dasharray="${Math.max(0, len - 1.5)} ${c}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"><title>${esc(p.label)}: ${eur(p.v)}</title></circle>`;
    off += len;
  }
  return s + `<text x="100" y="96" text-anchor="middle" font-size="20" font-weight="700">${centerTop}</text><text x="100" y="118" text-anchor="middle" font-size="11" fill="var(--muted)" style="fill:var(--muted)">${centerBottom}</text></svg>`;
}
const PALETTE = ['#2563eb', '#16a34a', '#f59e0b', '#dc2626', '#9333ea', '#0891b2', '#db2777', '#65a30d', '#ea580c', '#64748b'];
function pieView(d) {
  const cats = d.byCat.filter(c => c.spent > 0);
  const parts = cats.map((c, i) => ({ v: c.spent, color: c.color || PALETTE[i % 10], label: c.name }));
  if (d.uncategorized.s > 0) parts.push({ v: d.uncategorized.s, color: '#a3a3a3', label: 'Ohne Pocket' });
  const ratio = [{ v: d.income, color: 'var(--pos)', label: 'Einnahmen' }, { v: d.expense, color: 'var(--neg)', label: 'Ausgaben' }];
  return `<div class="grid g2" style="align-items:center">
    <div class="donut-wrap">${donut(parts, eur(d.expense).replace(/,\d\d\s/, ' '), 'Ausgaben', 190)}
      <div class="donut-legend">${parts.slice(0, 8).map(p => `<div class="row"><i class="dot" style="background:${p.color}"></i><span class="grow ell">${esc(p.label)}</span><b class="num">${Math.round(p.v / d.expense * 100) || 0} %</b></div>`).join('') || '<span class="muted small">Keine Ausgaben</span>'}</div></div>
    <div class="donut-wrap">${donut(ratio, (d.income ? Math.round(d.expense / d.income * 100) : 0) + ' %', 'ausgegeben', 190)}
      <div class="donut-legend">${ratio.map(p => `<div class="row"><i class="dot" style="background:${p.color}"></i><span class="grow">${p.label}</span><b class="num">${eur(p.v)}</b></div>`).join('')}
      <div class="row"><i class="dot" style="background:transparent"></i><span class="grow muted">Saldo</span><b class="num ${d.income - d.expense >= 0 ? 'pos' : 'neg'}">${eur(d.income - d.expense)}</b></div></div></div></div>`;
}

// ---------- Übersicht (anpassbar) ----------
// Kacheln: total, space:<id>, account:<id>, income, expense, saldo, subs, debts, invoices
// Bereiche: chart, pockets, recent, accounts, debts
function dashConfig() {
  const c = S.meta.settings.dashboard;
  const biz = S.meta.spaces.find(s => s.kind === 'business');
  return {
    tiles: c?.tiles || ['total', ...(biz ? [`space:${biz.id}`] : []), 'income', 'expense'],
    cards: c?.cards || ['chart', 'pockets', 'recent', 'accounts', 'debts'],
  };
}
function tileOptions() {
  return [
    ['total', 'Kontostand gesamt'],
    ...S.meta.spaces.map(s => [`space:${s.id}`, `Kontostand ${s.name}`]),
    ...S.meta.accounts.map(a => [`account:${a.id}`, `Konto: ${a.name}`]),
    ['income', 'Einnahmen (Monat)'], ['expense', 'Ausgaben (Monat)'], ['saldo', 'Saldo (Monat)'],
    ['subs', 'Abos pro Monat'], ['debts', 'Offene Raten & Kredite'], ['invoices', 'Offene Rechnungen'],
  ];
}
const CARD_OPTIONS = [['chart', 'Diagramm Einnahmen/Ausgaben'], ['pockets', 'Pockets & Budgets'], ['recent', 'Letzte Umsätze'], ['accounts', 'Konten'], ['debts', 'Raten & Kredite']];

function customizeDashboard(done) {
  const cfg = dashConfig();
  let tiles = [...cfg.tiles];
  const label = k => tileOptions().find(o => o[0] === k)?.[1] || k;
  const m = modal(`${mhead('Übersicht anpassen')}
    <h3 style="margin-top:0">Kacheln oben (Reihenfolge mit Pfeilen)</h3><div id="tl" class="list"></div>
    <div class="row" style="margin-top:8px"><select id="addT" style="flex:1"></select><button id="addB">${I('plus', 'sm')}Hinzufügen</button></div>
    <h3>Bereiche</h3><div class="grid" style="gap:6px">${CARD_OPTIONS.map(([k, l]) => `<label class="row"><input type="checkbox" name="card_${k}" ${cfg.cards.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="mf"><button id="reset">Standard</button><span class="grow"></span><button data-close>Abbrechen</button><button class="primary" id="ok">Speichern</button></div>`);
  const draw = () => {
    $('#tl', m.el).innerHTML = tiles.map((k, i) => `<div class="it"><span class="grow">${esc(label(k))}</span>
      <button class="sm ghost icon-btn" data-up="${i}" ${i ? '' : 'disabled'}>${I('left', 'sm')}</button><button class="sm ghost icon-btn" data-dn="${i}" ${i < tiles.length - 1 ? '' : 'disabled'}>${I('right', 'sm')}</button>
      <button class="sm ghost icon-btn danger" data-rm="${i}">${I('x', 'sm')}</button></div>`).join('') || '<div class="muted small">Keine Kacheln</div>';
    $('#addT', m.el).innerHTML = tileOptions().filter(o => !tiles.includes(o[0])).map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('');
    $$('[data-up]', m.el).forEach(b => b.onclick = () => { const i = +b.dataset.up; [tiles[i - 1], tiles[i]] = [tiles[i], tiles[i - 1]]; draw(); });
    $$('[data-dn]', m.el).forEach(b => b.onclick = () => { const i = +b.dataset.dn; [tiles[i + 1], tiles[i]] = [tiles[i], tiles[i + 1]]; draw(); });
    $$('[data-rm]', m.el).forEach(b => b.onclick = () => { tiles.splice(+b.dataset.rm, 1); draw(); });
  };
  draw();
  $('#addB', m.el).onclick = () => { const v = $('#addT', m.el).value; if (v) { tiles.push(v); draw(); } };
  $('#reset', m.el).onclick = async () => { await put('/api/settings', { dashboard: null }); m.close(); done(); };
  $('#ok', m.el).onclick = async () => {
    const cards = CARD_OPTIONS.map(([k]) => k).filter(k => $(`[name=card_${k}]`, m.el).checked);
    await put('/api/settings', { dashboard: { tiles, cards } }); m.close(); done();
  };
}

ROUTES[''] = async main => {
  await loadMeta();
  const [d, debts] = await Promise.all([api(`/api/dashboard?month=${S.month}&space=${S.space}`), api('/api/debts')]);
  const cfg = dashConfig();
  const bal = list => list.reduce((s, a) => s + (a.current_balance || 0), 0);
  const accs = S.meta.accounts.filter(a => !S.space || a.space_id == S.space);
  const cats = d.byCat.filter(c => c.spent > 0 || c.budget);
  const rerender = () => ROUTES[''](main);
  const tile = k => {
    const card = (icon, lbl, val, sub = '', cls = '') => `<div class="card kpi"><div class="lbl">${I(icon, 'sm')}${esc(lbl)}</div><div class="val num ${cls}">${val}</div><div class="sub">${sub}</div></div>`;
    if (k === 'total') return card('wallet', 'Kontostand gesamt', eur(bal(S.meta.accounts)), `${S.meta.accounts.length} ${S.meta.accounts.length === 1 ? 'Konto' : 'Konten'}`);
    if (k.startsWith('space:')) { const sp = S.meta.spaces.find(s => s.id === +k.slice(6)); if (!sp) return ''; const l = S.meta.accounts.filter(a => a.space_id === sp.id); return card(sp.kind === 'business' ? 'bank' : 'wallet', `Kontostand ${sp.name}`, eur(bal(l)), `${l.length} ${l.length === 1 ? 'Konto' : 'Konten'}`); }
    if (k.startsWith('account:')) { const a = S.meta.accounts.find(x => x.id === +k.slice(8)); return a ? card('bank', a.name, eur(a.current_balance), esc(spaceName(a.space_id))) : ''; }
    if (k === 'income') return card('up', 'Einnahmen', eur(d.income), monthName(S.month), 'pos');
    if (k === 'expense') return card('down', 'Ausgaben', eur(d.expense), monthName(S.month));
    if (k === 'saldo') return card('bars', 'Saldo', eur(d.income - d.expense), monthName(S.month), d.income - d.expense >= 0 ? 'pos' : 'neg');
    if (k === 'subs') return card('repeat', 'Abos & Verträge', eur(d.monthlySubs), `${d.subCount} aktiv · pro Monat`);
    if (k === 'debts') return card('clock', 'Raten & Kredite offen', eur(debts.open), `${eur(debts.monthly)} pro Monat`);
    if (k === 'invoices') return card('invoice', 'Offene Rechnungen', eur(d.openInvoices?.s || 0), `${d.openInvoices?.n || 0} Rechnungen`);
    return '';
  };
  const has = c => cfg.cards.includes(c);
  const blocks = [];
  if (has('pockets')) blocks.push(`<div class="card"><div class="card-h"><h2>Pockets & Budgets</h2><a href="#/pockets" class="small">Bearbeiten</a></div>
    ${cats.map(c => { const p = c.budget ? Math.min(100, c.spent / c.budget * 100) : 0; const over = c.budget && c.spent > c.budget;
      return `<div style="padding:7px 0"><div class="row nowrap">${catIco(c, 'sm')}<span class="grow ell">${esc(c.name)}</span><span class="num small ${over ? 'neg' : ''}"><b>${eur(c.spent)}</b>${c.budget ? ` <span class="muted">/ ${eur(c.budget)}</span>` : ''}</span></div>
      ${c.budget ? `<div class="bar"><i style="width:${p}%;background:${over ? 'var(--neg)' : p > 80 ? 'var(--warn)' : 'var(--text)'}"></i></div>` : ''}</div>`; }).join('') || '<div class="muted small">Noch keine Ausgaben in diesem Monat.</div>'}
    ${d.uncategorized.n ? `<a href="#/umsaetze?cat=none" class="chip warn" style="margin-top:10px">${d.uncategorized.n} ohne Pocket · ${eur(d.uncategorized.s)} zuordnen</a>` : ''}</div>`);
  if (has('recent')) blocks.push(`<div class="card"><div class="card-h"><h2>Letzte Umsätze</h2><a href="#/umsaetze" class="small">Alle</a></div>
    <div class="list">${d.recent.map(t => { const c = cat(t.category_id); return `<div class="it">${c ? catIco(c) : `<div class="ico">${I(t.amount > 0 ? 'up' : 'down', 'sm')}</div>`}<div class="grow"><div class="ell">${esc(t.counterparty || t.purpose)}</div><div class="small muted ell">${dt(t.date)} · ${esc(t.account_name)}</div></div><b class="num ${t.amount > 0 ? 'pos' : ''}">${eur(t.amount)}</b></div>`; }).join('') || '<div class="muted small">Noch keine Umsätze.</div>'}</div></div>`);
  if (has('accounts')) blocks.push(`<div class="card"><div class="card-h"><h2>Konten</h2><button class="sm ghost" id="addAcc">${I('plus', 'sm')}Konto</button><a href="#/konten" class="small">Verwalten</a></div>
    <div class="list">${accs.map(a => `<div class="it"><i class="dot" style="background:${a.color}"></i><div class="grow ell">${esc(a.name)}<div class="small muted">${esc(spaceName(a.space_id))}${a.connection_id ? ' · live' : ''}</div></div><b class="num">${eur(a.current_balance)}</b></div>`).join('') || '<div class="muted small">Noch keine Konten</div>'}</div>
    <div class="row" style="margin-top:12px">
      ${d.openReceipts ? `<a href="#/belege" class="chip warn">${I('receipt', 'sm')}${d.openReceipts} Belege prüfen</a>` : ''}
      ${d.openInvoices?.n ? `<a href="#/belege" class="chip">${I('clock', 'sm')}${d.openInvoices.n} offene Rechnungen · ${eur(d.openInvoices.s)}</a>` : ''}</div></div>`);
  if (has('debts') && debts.rows.some(r => !r.closed)) blocks.push(`<div class="card"><div class="card-h"><h2>Raten & Kredite</h2><a href="#/raten" class="small">Alle</a></div>
    <div class="list">${debts.rows.filter(r => !r.closed).slice(0, 6).map(r => `<div class="it" style="display:block"><div class="row nowrap"><span class="grow ell">${esc(r.name)}</span><b class="num">${eur(r.open)}</b></div>
      <div class="bar"><i style="width:${Math.min(100, (r.paid || 0) / r.total * 100)}%;background:var(--text)"></i></div></div>`).join('')}</div>
    <div class="row small muted" style="margin-top:10px"><span class="grow">Gesamt offen</span><b class="num" style="color:var(--text)">${eur(debts.open)}</b></div></div>`);
  main.innerHTML = `
    <div class="head"><h1 class="grow">Übersicht</h1>${spaceSeg()}
      <div class="seg"><button id="pm" title="Vormonat">${I('left', 'sm')}</button><button class="on" style="min-width:132px">${monthName(S.month)}</button><button id="nm" title="Nächster Monat">${I('right', 'sm')}</button></div>
      <button id="cust" title="Übersicht anpassen">${I('settings', 'sm')}Anpassen</button>
      <button class="primary" id="new">${I('plus', 'sm')}Neu</button></div>
    ${!S.meta.accounts.length ? `<div class="card banner"><div class="ico inv">${I('bank')}</div><div class="grow"><b>Los geht's</b><div class="muted small">Konto anlegen (z. B. Postbank, Revolut, Bargeld) und Umsätze eintragen – oder später die Bank verbinden.</div></div><button id="addAcc2">${I('plus', 'sm')}Konto anlegen</button><button class="primary" id="new2">${I('plus', 'sm')}Eintragen</button></div>` : ''}
    <div class="grid g4">${cfg.tiles.map(tile).join('')}</div>
    ${has('chart') ? `<div class="card mt"><div class="card-h"><h2>${S.chart === 'pie' ? `Aufteilung ${monthName(S.month)}` : 'Einnahmen & Ausgaben · 12 Monate'}</h2>
      ${S.chart === 'bars' ? `<div class="legend hide-m"><span><i class="dot" style="background:var(--pos)"></i>Einnahmen</span><span><i class="dot" style="background:var(--neg)"></i>Ausgaben</span></div>` : ''}
      <div class="seg" id="chartSeg"><button data-c="bars" class="${S.chart === 'bars' ? 'on' : ''}" title="Balkendiagramm">${I('bars', 'sm')}</button><button data-c="pie" class="${S.chart === 'pie' ? 'on' : ''}" title="Kreisdiagramm">${I('pie', 'sm')}</button></div></div>
      ${S.chart === 'pie' ? pieView(d) : barChart(d.trend)}</div>` : ''}
    <div class="grid g3 mt">${blocks.join('')}</div>`;
  bindSpaceSeg(rerender);
  $('#pm').onclick = () => { S.month = shiftMonth(S.month, -1); rerender(); };
  $('#nm').onclick = () => { S.month = shiftMonth(S.month, 1); rerender(); };
  $('#cust').onclick = () => customizeDashboard(rerender);
  $('#new').onclick = () => newMenu(rerender); $('#new2')?.addEventListener('click', () => newMenu(rerender));
  [$('#addAcc'), $('#addAcc2')].forEach(b => b?.addEventListener('click', () => editAccount({}, rerender)));
  $$('#chartSeg button').forEach(b => b.onclick = () => { S.chart = b.dataset.c; localStorage.setItem('chart', S.chart); rerender(); });
};

// ---------- Umsatz manuell ----------
const accountOptions = sel => S.meta.accounts.map(a => `<option value="${a.id}" ${a.id === +sel ? 'selected' : ''}>${esc(a.name)}${a.bank && a.bank !== a.name ? ' · ' + esc(a.bank) : ''}</option>`).join('') + '<option value="__new">＋ Neues Konto anlegen …</option>';
async function txModal(done, t = null) {
  if (!S.meta) await loadMeta();
  const m = modal(`${mhead(t ? 'Umsatz bearbeiten' : 'Umsatz eintragen')}
    <div class="seg" id="dir" style="margin-bottom:14px"><button data-d="out" class="${!t || t.amount < 0 ? 'on' : ''}">${I('down', 'sm')}Ausgabe</button><button data-d="in" class="${t?.amount > 0 ? 'on' : ''}">${I('up', 'sm')}Einnahme</button></div>
    <div class="form two">
      <label class="f">Betrag in €<input name="amount" inputmode="decimal" placeholder="0,00" value="${t ? String(Math.abs(t.amount)).replace('.', ',') : ''}" style="font-size:20px;font-weight:650"></label>
      <label class="f">Datum<input name="date" type="date" value="${t?.date || today()}"></label>
      <label class="f span2">Empfänger / Zahler<input name="counterparty" value="${esc(t?.counterparty || '')}" placeholder="z. B. Tankstelle, Kunde GmbH"></label>
      <label class="f span2">Verwendungszweck<input name="purpose" value="${esc(t?.purpose || '')}"></label>
      <label class="f">Pocket<select name="category_id">${catOptions(t?.category_id)}</select></label>
      <label class="f">Konto<select name="account_id">${S.meta.accounts.length ? accountOptions(t?.account_id ?? localStorage.getItem('lastAcc')) : '<option value="__new" selected>＋ Neues Konto anlegen …</option>'}</select></label>
      <div class="span2 card flat" id="newAcc" style="display:none;padding:14px"><div class="form two">
        <label class="f">Name des Kontos<input name="acc_name" placeholder="z. B. Postbank, Revolut, Bargeld"></label>
        <label class="f">Bereich<select name="acc_space">${spaceOptions(null)}</select></label></div></div></div>
    <div class="mf">${t ? `<button class="danger" id="rm">${I('trash', 'sm')}Löschen</button><span class="grow"></span>` : ''}<button data-close>Abbrechen</button><button class="primary" id="ok">${I('check', 'sm')}Speichern</button></div>`);
  let dir = !t || t.amount < 0 ? 'out' : 'in';
  segBind('#dir', d => { dir = d.d; });
  const accSel = $('[name=account_id]', m.el);
  const toggleNew = () => { $('#newAcc', m.el).style.display = accSel.value === '__new' ? 'block' : 'none'; };
  accSel.onchange = toggleNew; toggleNew();
  $('#ok', m.el).onclick = async () => {
    const f = formData(m.el); const a = num(f.amount);
    if (!a) return toast('Bitte Betrag eingeben');
    f.amount = dir === 'out' ? -Math.abs(a) : Math.abs(a);
    f.category_id = f.category_id || null; f.space_id = cat(f.category_id)?.space_id ?? null;
    if (f.account_id === '__new') {
      if (!f.acc_name?.trim()) return toast('Bitte einen Namen für das neue Konto eingeben');
      const acc = await post('/api/accounts', { name: f.acc_name.trim(), bank: f.acc_name.trim(), space_id: +f.acc_space, color: PALETTE[S.meta.accounts.length % PALETTE.length] });
      f.account_id = acc.id; await loadMeta();
    }
    localStorage.setItem('lastAcc', f.account_id);
    for (const k of ['acc_name', 'acc_space']) delete f[k];
    if (t) await put('/api/transactions/' + t.id, f); else await post('/api/transactions', f);
    m.close(); toast('Umsatz gespeichert'); done?.();
  };
  $('#rm', m.el)?.addEventListener('click', async () => { if (confirm('Umsatz löschen?')) { await del('/api/transactions/' + t.id); m.close(); done?.(); } });
}

// ---------- Rechnung manuell (auch eigene Ausgangsrechnungen) ----------
async function invoiceModal(type = 'income', done) {
  if (!S.meta) await loadMeta();
  const m = modal(`${mhead('Rechnung eintragen')}
    <div class="seg" id="ity" style="margin-bottom:14px"><button data-t="income" class="${type === 'income' ? 'on' : ''}">${I('up', 'sm')}Meine Rechnung (Einnahme)</button><button data-t="expense" class="${type === 'expense' ? 'on' : ''}">${I('down', 'sm')}Erhaltene Rechnung</button></div>
    <div class="form two">
      <label class="f span2"><span id="vl">${type === 'income' ? 'Kunde' : 'Lieferant'}</span><input name="vendor" placeholder="Name / Firma"></label>
      <label class="f">Rechnungsnummer<input name="invoice_no" placeholder="RE-${new Date().getFullYear()}-001"></label>
      <label class="f">Rechnungsdatum<input name="date" type="date" value="${today()}"></label>
      <label class="f">Betrag brutto €<input name="gross" inputmode="decimal" placeholder="0,00" style="font-weight:650"></label>
      <label class="f">USt-Satz<select name="vat_rate"><option value="19">19 %</option><option value="7">7 %</option><option value="0">0 % (Kleinunternehmer / steuerfrei)</option></select></label>
      <label class="f">Netto €<input name="net" inputmode="decimal" readonly></label><label class="f">USt €<input name="vat" inputmode="decimal" readonly></label>
      <label class="f">Pocket<select name="category_id">${catOptions(null, type)}</select></label>
      <label class="f">Ordner<select name="folder_id"><option value="">automatisch (Steuerjahr)</option>${S.meta.folders.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></label>
      <label class="f">Fällig am<input name="due_date" type="date"></label>
      <label class="f" style="align-self:end"><span class="row" style="padding:10px 0"><input type="checkbox" name="paid"> bereits bezahlt</span></label>
      <label class="f span2">Datei (optional)<input name="file" type="file" accept="image/*,application/pdf"></label>
      <label class="f span2">Notiz<textarea name="note" rows="2" placeholder="Leistung, Zeitraum …"></textarea></label></div>
    <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">${I('check', 'sm')}Speichern</button></div>`);
  segBind('#ity', d => { type = d.t; $('#vl', m.el).textContent = type === 'income' ? 'Kunde' : 'Lieferant'; $('[name=category_id]', m.el).innerHTML = catOptions(null, type); });
  const calc = () => { const g = num($('[name=gross]', m.el).value), r = +$('[name=vat_rate]', m.el).value; if (g == null) return; const v = +(g - g / (1 + r / 100)).toFixed(2); $('[name=vat]', m.el).value = String(v).replace('.', ','); $('[name=net]', m.el).value = String(+(g - v).toFixed(2)).replace('.', ','); };
  $('[name=gross]', m.el).oninput = calc; $('[name=vat_rate]', m.el).onchange = calc;
  $('#ok', m.el).onclick = async () => {
    const f = formData(m.el); if (num(f.gross) == null) return toast('Bitte Betrag eingeben');
    const fd = new FormData();
    for (const k of ['vendor', 'invoice_no', 'date', 'due_date', 'note', 'folder_id', 'category_id']) fd.append(k, f[k] || '');
    fd.append('type', type); fd.append('gross', num(f.gross)); fd.append('net', num(f.net) ?? ''); fd.append('vat', num(f.vat) ?? ''); fd.append('vat_rate', f.vat_rate);
    fd.append('paid', f.paid ? '1' : '0'); const c = cat(f.category_id); if (c) fd.append('space_id', c.space_id);
    const file = $('[name=file]', m.el).files[0]; if (file) fd.append('file', file);
    await api('/api/receipts/manual', { method: 'POST', body: fd });
    m.close(); toast('Rechnung gespeichert'); done?.();
  };
}

// ---------- Umsätze ----------
ROUTES.umsaetze = async main => {
  await loadMeta();
  const qp = new URLSearchParams(location.hash.split('?')[1] || '');
  const F = { q: '', account: '', category: qp.get('cat') || '', month: '', dir: '' };
  main.innerHTML = `<div class="head"><h1 class="grow">Umsätze</h1>${spaceSeg()}<button class="primary" id="add">${I('plus', 'sm')}Umsatz eintragen</button></div>
    <div class="card" style="margin-bottom:14px;padding:14px"><div class="row">
      <div style="flex:2;min-width:200px;position:relative"><span style="position:absolute;left:11px;top:10px;color:var(--faint)">${I('search', 'sm')}</span><input id="q" placeholder="Empfänger, Verwendungszweck …" style="padding-left:34px"></div>
      <select id="fa" style="flex:1;min-width:140px"><option value="">Alle Konten</option>${S.meta.accounts.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select>
      <select id="fc" style="flex:1;min-width:140px">${catOptions(F.category, null, 'Alle Pockets').replace('<option value="">Alle Pockets</option>', '<option value="">Alle Pockets</option><option value="none">Ohne Pocket</option>')}</select>
      <input id="fm" type="month" style="flex:1;min-width:140px">
      <div class="seg" id="fd"><button data-d="" class="on">Alle</button><button data-d="in">Ein</button><button data-d="out">Aus</button></div>
    </div></div>
    <div class="card pad0"><div id="list"></div></div>`;
  if (F.category === 'none') $('#fc').value = 'none';
  const load = async () => {
    const rows = await api('/api/transactions?' + new URLSearchParams({ ...F, space: S.space }));
    const sumIn = rows.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0), sumOut = rows.filter(r => r.amount < 0).reduce((s, r) => s + r.amount, 0);
    $('#list').innerHTML = rows.length ? `<div style="padding:12px 16px;border-bottom:1px solid var(--line)" class="small muted">${rows.length} Umsätze · <span class="pos">${eur(sumIn)}</span> · <span>${eur(sumOut)}</span></div>
      <div style="overflow:auto;max-height:70vh"><table><thead><tr><th>Datum</th><th>Empfänger / Zweck</th><th class="hide-m">Konto</th><th>Pocket</th><th class="right">Betrag</th><th></th></tr></thead><tbody>
      ${rows.map(t => `<tr data-id="${t.id}"><td class="num small">${dt(t.date)}</td>
        <td style="max-width:340px"><div class="ell"><b>${esc(t.counterparty || '—')}</b></div><div class="small muted ell" title="${esc(t.purpose)}">${esc(t.purpose)}</div></td>
        <td class="hide-m small muted">${esc(t.account_name)}</td>
        <td><select class="cs">${catOptions(t.category_id, t.amount < 0 ? 'expense' : 'income')}</select></td>
        <td class="num right"><b class="${t.amount > 0 ? 'pos' : ''}">${eur(t.amount)}</b></td>
        <td class="right nowrap">${t.receipt_id ? `<span class="muted" title="Beleg verknüpft">${I('receipt', 'sm')}</span>` : ''}<button class="ghost sm icon-btn" data-ed="${t.id}" title="Bearbeiten">${I('edit', 'sm')}</button></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty">${I('tx')}<div>Keine Umsätze gefunden.</div><p class="small"><a href="#/konten">Bank verbinden</a> · Kontoauszug importieren · oder oben „Umsatz eintragen“</p></div>`;
    $$('.cs', $('#list')).forEach(sel => sel.onchange = async () => {
      const id = sel.closest('tr').dataset.id; const c = cat(sel.value);
      const learn = sel.value && confirm(`Künftige Umsätze dieses Empfängers automatisch „${c.name}“ zuordnen?`);
      await put('/api/transactions/' + id, { category_id: sel.value || null, space_id: c?.space_id ?? null, learn });
      toast('Gespeichert'); if (learn) load();
    });
    $$('[data-ed]', $('#list')).forEach(b => b.onclick = () => txModal(load, rows.find(r => r.id === +b.dataset.ed)));
  };
  let deb; $('#q').oninput = e => { clearTimeout(deb); deb = setTimeout(() => { F.q = e.target.value; load(); }, 250); };
  $('#fa').onchange = e => { F.account = e.target.value; load(); };
  $('#fc').onchange = e => { F.category = e.target.value; load(); };
  $('#fm').onchange = e => { F.month = e.target.value; load(); };
  segBind('#fd', d => { F.dir = d.d; load(); });
  bindSpaceSeg(() => ROUTES.umsaetze(main));
  $('#add').onclick = () => txModal(async () => { await loadMeta(); load(); });
  load();
};

// ---------- Pockets ----------
ROUTES.pockets = async main => {
  await loadMeta();
  const d = await api(`/api/dashboard?month=${S.month}`);
  const spent = Object.fromEntries(d.byCat.map(c => [c.id, c.spent]));
  main.innerHTML = `<div class="head"><h1 class="grow">Pockets & Budgets</h1><button id="addSpace">${I('plus', 'sm')}Bereich</button><button class="primary" id="addCat">${I('plus', 'sm')}Pocket</button></div>
    <p class="muted" style="margin-top:-12px">Bereiche trennen z. B. <b>Privat</b> und <b>Firma</b>. Darin legst du eigene Pockets an – mit optionalem Monatsbudget und Stichwörtern zur automatischen Zuordnung.</p>
    ${S.meta.spaces.map(sp => `<div class="card mt"><div class="card-h"><i class="dot" style="background:${sp.color}"></i><h2>${esc(sp.name)} <span class="chip">${sp.kind === 'business' ? 'geschäftlich' : 'privat'}</span></h2><button class="sm ghost" data-es="${sp.id}">${I('edit', 'sm')}Bearbeiten</button></div>
      <div class="grid g3">${S.meta.categories.filter(c => c.space_id === sp.id).map(c => { const s = spent[c.id] || 0; const p = c.budget ? Math.min(100, s / c.budget * 100) : 0;
        return `<div class="card flat" style="cursor:pointer;padding:16px" data-ec="${c.id}"><div class="row nowrap">${catIco(c)}<span class="muted" style="order:9">${I('edit', 'sm')}</span><div class="grow"><b class="ell" style="display:block">${esc(c.name)}</b><div class="small muted">${c.kind === 'income' ? 'Einnahmen' : 'Ausgaben'}</div></div></div>
        <div class="row" style="margin-top:12px"><span class="grow small muted">${monthName(S.month)}</span><b class="num">${eur(s)}</b>${c.budget ? `<span class="small muted">/ ${eur(c.budget)}</span>` : ''}</div>
        ${c.budget ? `<div class="bar"><i style="width:${p}%;background:${s > c.budget ? 'var(--neg)' : 'var(--text)'}"></i></div>` : ''}</div>`; }).join('')}</div></div>`).join('')}`;
  const editCat = c => {
    c ||= { name: '', icon: 'tag', color: '#2563eb', budget: '', kind: 'expense', keywords: '', space_id: S.meta.spaces[0]?.id };
    const m = modal(`${mhead(c.id ? 'Pocket bearbeiten' : 'Neues Pocket')}
      <div class="form two"><label class="f">Name<input name="name" value="${esc(c.name)}" placeholder="z. B. Tanken Firmenwagen"></label>
      <label class="f">Bereich<select name="space_id">${spaceOptions(c.space_id)}</select></label>
      <div class="f span2">Symbol<input type="hidden" name="icon" value="${catKey(c)}"><div class="iconpick">${Object.entries(CAT_ICONS).map(([k, [l]]) => `<button type="button" data-ik="${k}" class="${catKey(c) === k ? 'on' : ''}" title="${l}">${catSvg({ icon: k }, 20)}</button>`).join('')}</div></div>
      <label class="f">Farbe (für Diagramme)<input name="color" type="color" value="${c.color}"></label>
      <label class="f">Art<select name="kind"><option value="expense" ${c.kind === 'expense' ? 'selected' : ''}>Ausgaben</option><option value="income" ${c.kind === 'income' ? 'selected' : ''}>Einnahmen</option></select></label>
      <label class="f">Monatsbudget (optional)<input name="budget" inputmode="decimal" value="${c.budget ?? ''}" placeholder="z. B. 200"></label>
      <label class="f span2">Stichwörter für automatische Zuordnung (kommagetrennt)<input name="keywords" value="${esc(c.keywords)}" placeholder="aral, shell, tankstelle"></label></div>
      <div class="mf">${c.id ? `<button class="danger" id="rm">${I('trash', 'sm')}Löschen</button><span class="grow"></span>` : ''}<button data-close>Abbrechen</button><button class="primary" id="ok">Speichern</button></div>`);
    $$('[data-ik]', m.el).forEach(b => b.onclick = () => { $$('[data-ik]', m.el).forEach(x => x.classList.remove('on')); b.classList.add('on'); $('[name=icon]', m.el).value = b.dataset.ik; });
    $('#ok', m.el).onclick = async () => { const f = formData(m.el); f.budget = num(f.budget); f.space_id = +f.space_id; c.id ? await put('/api/categories/' + c.id, f) : await post('/api/categories', f); m.close(); ROUTES.pockets(main); };
    $('#rm', m.el)?.addEventListener('click', async () => { if (confirm('Pocket löschen? Umsätze bleiben erhalten, verlieren aber die Zuordnung.')) { await del('/api/categories/' + c.id); m.close(); ROUTES.pockets(main); } });
  };
  const editSpace = s => {
    s ||= { name: '', kind: 'private', color: '#737373' };
    const m = modal(`${mhead(s.id ? 'Bereich bearbeiten' : 'Neuer Bereich')}
      <div class="form two"><label class="f">Name<input name="name" value="${esc(s.name)}" placeholder="z. B. Vermietung"></label>
      <label class="f">Art<select name="kind"><option value="private">privat</option><option value="business" ${s.kind === 'business' ? 'selected' : ''}>geschäftlich</option></select></label>
      <label class="f">Farbe<input name="color" type="color" value="${s.color}"></label></div>
      <div class="mf">${s.id ? `<button class="danger" id="rm">${I('trash', 'sm')}Löschen</button><span class="grow"></span>` : ''}<button data-close>Abbrechen</button><button class="primary" id="ok">Speichern</button></div>`);
    $('#ok', m.el).onclick = async () => { const f = formData(m.el); s.id ? await put('/api/spaces/' + s.id, f) : await post('/api/spaces', f); m.close(); ROUTES.pockets(main); };
    $('#rm', m.el)?.addEventListener('click', async () => { if (confirm('Bereich inkl. aller Pockets löschen?')) { await del('/api/spaces/' + s.id); m.close(); ROUTES.pockets(main); } });
  };
  $('#addCat').onclick = () => editCat();
  $('#addSpace').onclick = () => editSpace();
  $$('[data-ec]').forEach(el => el.onclick = () => editCat({ ...cat(el.dataset.ec) }));
  $$('[data-es]').forEach(el => el.onclick = () => editSpace(S.meta.spaces.find(s => s.id === +el.dataset.es)));
};

// ---------- Belege ----------
const isImg = r => /^image\//.test(r.mime || '');
const fileUrl = f => '/files/' + String(f).split('/').map(encodeURIComponent).join('/');
const thumb = r => !r.file ? `<div class="thumb">${I('edit', 'sm')}</div>` : isImg(r) ? `<img class="thumb" loading="lazy" src="${fileUrl(r.file)}">` : `<div class="thumb">PDF</div>`;
function statusChip(r) {
  if (r.status === 'processing') return `<span class="chip">${I('clock', 'sm')}erkennt …</span>`;
  if (r.status === 'review') return '<span class="chip warn">prüfen</span>';
  if (r.type === 'income' && r.paid === 0) return `<span class="chip ${r.due_date && r.due_date < today() ? 'bad' : ''}">${I('clock', 'sm')}offen${r.due_date ? ' · fällig ' + dt(r.due_date) : ''}</span>`;
  return `<span class="chip ok">${I('check', 'sm')}fertig</span>`;
}
ROUTES.belege = async main => {
  await loadMeta();
  if (!S.folder || !S.meta.folders.find(f => f.id === S.folder)) S.folder = S.meta.folders.find(f => f.year === new Date().getFullYear())?.id || S.meta.folders[0]?.id;
  main.innerHTML = `<div class="head"><h1 class="grow">Belege & Steuer</h1>${/^(localhost|127\.)/.test(location.hostname) ? `<button id="reveal" title="Ordner auf dem PC öffnen">${I('ext', 'sm')}Im ${navigator.platform.startsWith('Mac') ? 'Finder' : 'Explorer'} zeigen</button>` : ''}<button id="newF">${I('folder', 'sm')}Ordner</button><button id="impDir">${I('folder', 'sm')}Ordner importieren</button><button id="inv">${I('invoice', 'sm')}Rechnung eintragen</button><a class="btn primary" id="exp">${I('download', 'sm')}Export fürs Finanzamt</a></div>
    <div class="folders" style="margin-bottom:16px">${S.meta.folders.map(f => `<button data-f="${f.id}" class="${f.id === S.folder ? 'on' : ''}">${I('folder', 'sm')}${esc(f.name)} <span class="cnt">${f.count}</span></button>`).join('')}</div>
    <div id="sum"></div>
    <div id="cloudHint"></div>
    <div class="drop" id="drop" style="margin:14px 0">${I('upload', 'lg')}<div style="margin-top:6px"><b style="color:var(--text)">Rechnungen oder ganze Ordner hierher ziehen</b> oder klicken · Fotos & PDFs</div>
      <div class="small">Datum, Betrag, USt. und Händler werden erkannt und automatisch ins richtige Steuerjahr sortiert. Vom Handy: <a href="#/scanner">Scanner</a>.</div>
      <div class="row" style="justify-content:center;margin-top:12px" onclick="event.stopPropagation()"><div class="seg" id="ty"><button data-t="auto" class="on" title="Eigene Rechnungen (mit deinem Firmennamen im Briefkopf) werden als Einnahme erkannt">Automatisch</button><button data-t="expense">Ausgabe</button><button data-t="income">Einnahme</button></div></div>
      <input type="file" id="fi" multiple accept="image/*,application/pdf" hidden><input type="file" id="fdir" webkitdirectory multiple hidden></div>
    <div class="card pad0"><div class="row" style="padding:12px 16px;border-bottom:1px solid var(--line)"><span class="muted">${I('search', 'sm')}</span><input id="rq" placeholder="In Belegen suchen (auch im erkannten Text)" class="grow" style="border:0;padding:4px"></div><div id="rl"></div></div>`;
  let type = 'auto';
  segBind('#ty', d => { type = d.t; });
  $('#impDir').onclick = () => $('#fdir').click();
  api('/api/cloud').then(c => { $('#cloudHint').innerHTML = c.dir ? `<div class="small muted" style="margin-top:10px">${I('check', 'sm')} Wird automatisch in deine Cloud gespiegelt${c.last?.at ? ' · zuletzt ' + dtt(c.last.at) : ''}</div>` : `<div class="card banner mt" style="padding:12px 16px"><div class="ico">${I('upload', 'sm')}</div><div class="grow small"><b>Rechnungen zusätzlich in deiner Cloud sichern?</b> <span class="muted">iCloud Drive, Google Drive, OneDrive …</span></div><a class="btn sm" href="#/einstellungen">Einrichten</a></div>`; }).catch(() => {});
  $('#fdir').onchange = e => { upload([...e.target.files].map(f => ({ file: f, path: f.webkitRelativePath || f.name })), true); e.target.value = ''; };
  $$('[data-f]').forEach(b => b.onclick = () => { S.folder = +b.dataset.f; ROUTES.belege(main); });
  $('#exp').href = `/api/folders/${S.folder}/export`;
  $('#reveal')?.addEventListener('click', () => post('/api/reveal', { folder_id: S.folder }).catch(e => toast(e.message)));
  $('#inv').onclick = () => invoiceModal('income', () => ROUTES.belege(main));
  $('#newF').onclick = () => {
    const y = new Date().getFullYear() + 1;
    const m = modal(`${mhead('Neuer Belegordner')}
      <div class="form two"><label class="f">Name<input name="name" placeholder="Steuerjahr ${y}"></label><label class="f">Jahr<input name="year" type="number" value="${y}"></label>
      <label class="f">Bereich<select name="space_id">${spaceOptions(null, '— alle —')}</select></label></div>
      <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">Anlegen</button></div>`);
    $('#ok', m.el).onclick = async () => { const f = formData(m.el); f.name ||= `Steuerjahr ${f.year}`; f.space_id ||= null; const r = await post('/api/folders', f); S.folder = r.id; m.close(); ROUTES.belege(main); };
  };
  const drop = $('#drop'), fi = $('#fi');
  drop.onclick = () => fi.click();
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  // Ordner per Drag & Drop: alle Dateien (auch in Unterordnern) einsammeln
  const walk = (entry, prefix = '') => new Promise(res => {
    if (entry.isFile) return entry.file(f => res([{ file: f, path: prefix + f.name }]), () => res([]));
    const r = entry.createReader(), all = [];
    const next = () => r.readEntries(async ents => { if (!ents.length) { const nested = await Promise.all(all.map(en => walk(en, prefix + entry.name + '/'))); return res(nested.flat()); } all.push(...ents); next(); }, () => res([]));
    next();
  });
  drop.ondrop = async e => {
    e.preventDefault(); drop.classList.remove('over');
    const entries = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
    const isDir = entries.some(en => en.isDirectory);
    const list = isDir ? (await Promise.all(entries.map(en => walk(en)))).flat() : [...e.dataTransfer.files].map(f => ({ file: f, path: f.name }));
    upload(list, isDir);
  };
  fi.onchange = () => { upload([...fi.files].map(f => ({ file: f, path: f.name }))); fi.value = ''; };
  async function upload(items, fromFolder = false) {
    items = items.filter(x => /\.(pdf|jpe?g|png|heic|webp|tiff?)$/i.test(x.path) && !x.path.split('/').some(p => p.startsWith('.')));
    if (!items.length) return toast('Keine Belege (PDF/Bilder) gefunden');
    // Beim Ordner-Import: Jahresordner automatisch nach Datum wählen; sonst in den geöffneten Ordner
    const target = fromFolder ? null : S.folder;
    for (let i = 0; i < items.length; i += 15) {
      const fd = new FormData();
      items.slice(i, i + 15).forEach(x => fd.append('files', x.file, x.path));
      fd.append('type', type); if (target) fd.append('folder_id', target);
      toast(`Lade hoch: ${Math.min(i + 15, items.length)} von ${items.length} …`, 1500);
      await api('/api/receipts', { method: 'POST', body: fd });
    }
    toast(`${items.length} Belege importiert – Erkennung läuft im Hintergrund${fromFolder ? ', Ablage nach Jahr' : ''}.`, 5000);
    await loadMeta(); load().then(p => p && poll());
  }
  let pollT; const poll = () => { clearTimeout(pollT); pollT = setTimeout(async () => { if (!document.body.contains($('#rl'))) return; if (await load()) poll(); }, 2500); };
  let q = '';
  $('#rq').oninput = e => { q = e.target.value; load(); };
  async function load() {
    const [rows, sum] = await Promise.all([api(`/api/receipts?folder=${S.folder}&q=${encodeURIComponent(q)}`), api(`/api/folders/${S.folder}/summary`)]);
    const e = sum.expense, i = sum.income;
    const byCat = sum.byCategory.filter(r => r.type === 'expense').sort((a, b) => b.gross - a.gross);
    $('#sum').innerHTML = `<div class="grid g4">
      <div class="card kpi"><div class="lbl">${I('down', 'sm')}Ausgaben brutto</div><div class="val num">${eur(e.gross)}</div><div class="sub">${e.n} Belege · Vorsteuer ${eur(e.vat)}</div></div>
      <div class="card kpi"><div class="lbl">${I('up', 'sm')}Einnahmen brutto</div><div class="val num pos">${eur(i.gross)}</div><div class="sub">${i.n} Rechnungen · USt ${eur(i.vat)}</div></div>
      <div class="card kpi"><div class="lbl">${I('bars', 'sm')}Ergebnis netto</div><div class="val num">${eur(i.net - e.net - (sum.charging?.cost || 0))}</div><div class="sub">Einnahmen − Ausgaben − Ladestrom</div></div>
      <div class="card kpi"><div class="lbl">${I('zap', 'sm')}E-Auto Ladestrom</div><div class="val num">${eur(sum.charging?.cost || 0)}</div><div class="sub">${(sum.charging?.kwh || 0).toLocaleString('de-DE', { maximumFractionDigits: 1 })} kWh · ${sum.charging?.n || 0} Vorgänge</div></div></div>
      ${byCat.length ? `<div class="card mt"><h2>Ausgaben nach Pocket</h2><div class="grid g3">${byCat.map(r => { const c = cat(r.category_id); return `<div class="row nowrap">${catSvg(c, 15)}<span class="grow ell">${esc(c?.name || 'Ohne Pocket')} <span class="small muted">(${r.n})</span></span><b class="num">${eur(r.gross)}</b></div>`; }).join('')}</div></div>` : ''}`;
    $('#rl').innerHTML = rows.length ? `<div style="overflow:auto"><table><thead><tr><th></th><th>Datum</th><th>Lieferant / Kunde</th><th class="hide-m">Pocket</th><th class="hide-m">USt</th><th class="right">Brutto</th><th>Status</th></tr></thead><tbody>
      ${rows.map(r => { const c = cat(r.category_id); return `<tr data-id="${r.id}" style="cursor:pointer"><td>${thumb(r)}</td><td class="small num">${dt(r.date)}</td>
        <td><b class="ell" style="display:block;max-width:260px">${esc(r.vendor || r.original_name || 'Beleg')}</b><div class="small muted">${r.type === 'income' ? 'Einnahme' : r.type === 'auto' ? 'wird erkannt' : 'Ausgabe'}${r.invoice_no ? ' · Nr. ' + esc(r.invoice_no) : ''}${r.pages > 1 ? ` · ${r.pages} Seiten` : ''}</div></td>
        <td class="small hide-m">${c ? `<span class="row nowrap">${catSvg(c, 15)}${esc(c.name)}</span>` : '<span class="muted">—</span>'}</td><td class="hide-m small num">${r.vat_rate != null ? r.vat_rate + ' % · ' + eur(r.vat) : '–'}</td>
        <td class="num right"><b class="${r.type === 'income' ? 'pos' : ''}">${eur(r.gross)}</b></td>
        <td class="nowrap">${statusChip(r)}${r.transaction_id ? ` <span class="muted" title="mit Bankumsatz verknüpft">${I('link', 'sm')}</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`
      : `<div class="empty">${I('receipt')}<div>Noch keine Belege in diesem Ordner.</div></div>`;
    $$('#rl tr[data-id]').forEach(tr => tr.onclick = () => editReceipt(rows.find(r => r.id === +tr.dataset.id), load));
    return rows.some(r => r.status === 'processing');
  }
  if (await load()) poll();
};
async function editReceipt(r, reload) {
  const src = r.file ? fileUrl(r.file) : null;
  const m = modal(`${mhead('Beleg prüfen')}
    <div class="grid ${src ? 'g2' : ''}">${src ? `<div>${isImg(r) ? `<img class="preview" src="${src}">` : `<iframe class="preview" src="${src}"></iframe>`}<div class="row small" style="margin-top:8px"><a href="${src}" target="_blank">${I('ext', 'sm')} Original öffnen</a><span class="grow"></span><button class="sm" id="rep">${I('rotate', 'sm')}Neu erkennen</button></div></div>` : ''}
    <div><div class="form two">
      <label class="f">Art<select name="type"><option value="expense">Ausgabe</option><option value="income" ${r.type === 'income' ? 'selected' : ''}>Einnahme / eigene Rechnung</option></select></label>
      <label class="f">Datum<input name="date" type="date" value="${r.date || ''}"></label>
      <label class="f span2">Lieferant / Kunde<input name="vendor" value="${esc(r.vendor)}"></label>
      <label class="f">Rechnungsnummer<input name="invoice_no" value="${esc(r.invoice_no)}"></label>
      <label class="f">Ordner<select name="folder_id">${S.meta.folders.map(f => `<option value="${f.id}" ${f.id === r.folder_id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>
      <label class="f">Brutto €<input name="gross" inputmode="decimal" value="${r.gross ?? ''}"></label>
      <label class="f">USt-Satz<select name="vat_rate">${['', 19, 7, 0].map(v => `<option value="${v}" ${String(r.vat_rate ?? '') === String(v) ? 'selected' : ''}>${v === '' ? '—' : v + ' %'}</option>`).join('')}</select></label>
      <label class="f">USt €<input name="vat" inputmode="decimal" value="${r.vat ?? ''}"></label>
      <label class="f">Netto €<input name="net" inputmode="decimal" value="${r.net ?? ''}"></label>
      <label class="f">Fällig am<input name="due_date" type="date" value="${r.due_date || ''}"></label>
      <label class="f" style="align-self:end"><span class="row" style="padding:10px 0"><input type="checkbox" name="paid" ${r.paid !== 0 ? 'checked' : ''}> bezahlt</span></label>
      <label class="f span2">Pocket<select name="category_id">${catOptions(r.category_id)}</select></label>
      <label class="f span2">Notiz<textarea name="note" rows="2">${esc(r.note)}</textarea></label></div>
      <h3>Passender Bankumsatz</h3><div id="mt" class="small muted">Suche …</div></div></div>
    <div class="mf"><button class="danger" id="rm">${I('trash', 'sm')}Löschen</button><span class="grow"></span><button data-close>Abbrechen</button><button class="primary" id="ok">${I('check', 'sm')}Speichern</button></div>`, { wide: !!src });
  const recompute = () => {
    const f = formData(m.el), g = num(f.gross), rate = num(f.vat_rate);
    if (g != null && rate != null) { const v = +(g - g / (1 + rate / 100)).toFixed(2); $('[name=vat]', m.el).value = v; $('[name=net]', m.el).value = +(g - v).toFixed(2); }
  };
  $('[name=gross]', m.el).onchange = recompute; $('[name=vat_rate]', m.el).onchange = recompute;
  const matches = await api(`/api/receipts/${r.id}/matches`);
  $('#mt', m.el).innerHTML = matches.length ? matches.map(t => `<label class="row nowrap" style="padding:6px 0;cursor:pointer"><input type="radio" name="_tx" value="${t.id}" ${t.id === r.transaction_id ? 'checked' : ''}><span class="grow ell">${dt(t.date)} · ${esc(t.counterparty)}</span><b class="num">${eur(t.amount)}</b></label>`).join('') + `<label class="row" style="padding:6px 0"><input type="radio" name="_tx" value="" ${!r.transaction_id ? 'checked' : ''}>keine Verknüpfung</label>` : 'Kein Umsatz mit diesem Betrag gefunden.';
  $('#ok', m.el).onclick = async () => {
    const f = formData(m.el); const tx = $('[name=_tx]:checked', m.el)?.value;
    delete f._tx; for (const k of ['gross', 'vat', 'net', 'vat_rate']) f[k] = num(f[k]);
    f.category_id = f.category_id || null; f.space_id = cat(f.category_id)?.space_id ?? null; f.folder_id = +f.folder_id; f.transaction_id = tx ? +tx : null; f.status = 'done'; f.paid = f.paid ? 1 : 0; f.due_date ||= null;
    await put('/api/receipts/' + r.id, f);
    if (f.transaction_id && f.category_id) await put('/api/transactions/' + f.transaction_id, { category_id: f.category_id, space_id: f.space_id });
    m.close(); toast('Beleg gespeichert'); reload();
  };
  $('#rm', m.el).onclick = async () => { if (confirm('Beleg endgültig löschen? Die Datei wird entfernt und kann nicht wiederhergestellt werden.')) { await del('/api/receipts/' + r.id); m.close(); reload(); } };
  $('#rep', m.el)?.addEventListener('click', async () => { await post(`/api/receipts/${r.id}/reprocess`); m.close(); toast('Wird neu erkannt …'); setTimeout(reload, 3000); });
}

// ---------- Scanner (Handy-Kamera → zugeschnittenes, verbessertes PDF) ----------
// Homographie: bildet das Ziel-Rechteck auf das gewählte Viereck im Foto ab (Perspektivkorrektur)
function homography(src, w, h) {
  const dst = [[0, 0], [w, 0], [w, h], [0, h]], A = [], B = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = dst[i], [u, v] = src[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
  }
  for (let c = 0; c < 8; c++) { // Gauß-Elimination
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [B[c], B[p]] = [B[p], B[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; B[r] -= f * B[c]; }
  }
  return B.map((b, i) => b / A[i][i]);
}
function warp(srcCanvas, quad, maxW = 1654) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let W = Math.max(d(quad[0], quad[1]), d(quad[3], quad[2])), H = Math.max(d(quad[0], quad[3]), d(quad[1], quad[2]));
  const sc = Math.min(1, maxW / W); W = Math.round(W * sc); H = Math.round(H * sc);
  const h = homography(quad, W, H);
  const sctx = srcCanvas.getContext('2d'), sw = srcCanvas.width, sh = srcCanvas.height;
  const sd = sctx.getImageData(0, 0, sw, sh).data;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const octx = out.getContext('2d'), od = octx.createImageData(W, H), o = od.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const z = h[6] * x + h[7] * y + 1, u = Math.round((h[0] * x + h[1] * y + h[2]) / z), v = Math.round((h[3] * x + h[4] * y + h[5]) / z);
    const oi = (y * W + x) * 4;
    if (u >= 0 && v >= 0 && u < sw && v < sh) { const si = (v * sw + u) * 4; o[oi] = sd[si]; o[oi + 1] = sd[si + 1]; o[oi + 2] = sd[si + 2]; } else o[oi] = o[oi + 1] = o[oi + 2] = 255;
    o[oi + 3] = 255;
  }
  octx.putImageData(od, 0, 0);
  return out;
}
function applyFilter(c, mode) {
  if (mode === 'color') return c;
  const ctx = c.getContext('2d'), img = ctx.getImageData(0, 0, c.width, c.height), p = img.data, hist = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 299 + p[i + 1] * 587 + p[i + 2] * 114) / 1000 | 0; p[i] = g; hist[g]++; }
  const n = p.length / 4; let lo = 0, hi = 255, acc = 0;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc > n * .02) { lo = i; break; } }
  acc = 0; for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc > n * .08) { hi = i; break; } }
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < p.length; i += 4) {
    let v = (p[i] - lo) / span * 255;
    if (mode === 'doc') v = v > 200 ? 255 : v < 60 ? 0 : (v - 60) * 255 / 140; // Papier weiß, Schrift kräftig
    v = Math.max(0, Math.min(255, v)); p[i] = p[i + 1] = p[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0); return c;
}
async function loadImage(file, max = 2200) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
  const sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * sc); c.height = Math.round(bmp.height * sc);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return c;
}
const rotateCanvas = c => { const r = document.createElement('canvas'); r.width = c.height; r.height = c.width; const x = r.getContext('2d'); x.translate(r.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); return r; };
// Automatische Ecken-Erkennung: helles Papier vor dunklerem Hintergrund (Otsu-Schwelle, Extrempunkte)
function detectQuad(canvas) {
  const sc = 300 / Math.max(canvas.width, canvas.height), w = Math.round(canvas.width * sc), h = Math.round(canvas.height * sc);
  const t = document.createElement('canvas'); t.width = w; t.height = h; const x = t.getContext('2d'); x.drawImage(canvas, 0, 0, w, h);
  const p = x.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h), hist = new Uint32Array(256);
  for (let i = 0; i < w * h; i++) { g[i] = (p[i * 4] * 299 + p[i * 4 + 1] * 587 + p[i * 4 + 2] * 114) / 1000; hist[g[i]]++; }
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sB = 0, wB = 0, best = 0, th = 128;
  for (let i = 0; i < 256; i++) { wB += hist[i]; if (!wB) continue; const wF = w * h - wB; if (!wF) break; sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; th = i; } }
  let tl = [0, 0, Infinity], br = [0, 0, -Infinity], tr = [0, 0, -Infinity], bl = [0, 0, Infinity], n = 0;
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    if (g[y * w + xx] <= th) continue; n++;
    const a = xx + y, b = xx - y;
    if (a < tl[2]) tl = [xx, y, a]; if (a > br[2]) br = [xx, y, a]; if (b > tr[2]) tr = [xx, y, b]; if (b < bl[2]) bl = [xx, y, b];
  }
  const frac = n / (w * h);
  if (frac < 0.12 || frac > 0.93) return null; // kein klarer Beleg erkennbar
  return [tl, tr, br, bl].map(([a, b]) => [a / sc, b / sc]);
}
function cropEditor(srcCanvas) {
  return new Promise(resolve => {
    let canvas = srcCanvas, mode = localStorage.getItem('scanMode') || 'doc', quad;
    const reset = () => { const w = canvas.width, h = canvas.height, ix = w * .04, iy = h * .04; quad = detectQuad(canvas) || [[ix, iy], [w - ix, iy], [w - ix, h - iy], [ix, h - iy]]; };
    reset();
    const m = modal(`${mhead('Seite zuschneiden')}
      <p class="small muted" style="margin-top:-8px">Ziehe die 4 Punkte auf die Ecken des Belegs – das Bild wird automatisch gerade gerückt.</p>
      <div class="cropper" id="cr"><canvas></canvas><svg class="ov"><polygon fill="rgba(255,255,255,.12)" stroke="#fff" stroke-width="2"/></svg>${[0, 1, 2, 3].map(i => `<div class="h" data-i="${i}"></div>`).join('')}</div>
      <div class="row" style="margin-top:12px"><div class="seg" id="fm"><button data-m="doc" class="${mode === 'doc' ? 'on' : ''}">Dokument</button><button data-m="gray" class="${mode === 'gray' ? 'on' : ''}">Graustufen</button><button data-m="color" class="${mode === 'color' ? 'on' : ''}">Farbe</button></div><span class="grow"></span><button id="rot" class="icon-btn" title="Drehen">${I('rotate', 'sm')}</button></div>
      <div class="mf"><button data-close>Verwerfen</button><button class="primary" id="ok">${I('check', 'sm')}Seite übernehmen</button></div>`, { onClose: () => resolve(null) });
    const cr = $('#cr', m.el), cv = $('canvas', cr), poly = $('polygon', cr);
    const draw = () => {
      cv.width = canvas.width; cv.height = canvas.height; cv.getContext('2d').drawImage(canvas, 0, 0);
      $('svg', cr).setAttribute('viewBox', `0 0 ${canvas.width} ${canvas.height}`);
      position();
    };
    const position = () => {
      const s = cr.clientWidth / canvas.width;
      $$('.h', cr).forEach((h, i) => { h.style.left = quad[i][0] * s + 'px'; h.style.top = quad[i][1] * s + 'px'; });
      poly.setAttribute('points', quad.map(p => p.join(',')).join(' '));
    };
    $$('.h', cr).forEach(h => h.onpointerdown = e => {
      e.preventDefault(); h.setPointerCapture(e.pointerId); const i = +h.dataset.i;
      h.onpointermove = ev => { const r = cr.getBoundingClientRect(), s = canvas.width / r.width; quad[i] = [Math.max(0, Math.min(canvas.width, (ev.clientX - r.left) * s)), Math.max(0, Math.min(canvas.height, (ev.clientY - r.top) * s))]; position(); };
      h.onpointerup = () => { h.onpointermove = null; };
    });
    segBind('#fm', d => { mode = d.m; localStorage.setItem('scanMode', mode); });
    $('#rot', m.el).onclick = () => { canvas = rotateCanvas(canvas); reset(); draw(); };
    $('#ok', m.el).onclick = () => {
      const out = applyFilter(warp(canvas, quad), mode);
      out.toBlob(b => { m.el.parentElement.remove(); resolve({ blob: b, url: URL.createObjectURL(b) }); }, 'image/jpeg', .85);
    };
    requestAnimationFrame(draw); window.addEventListener('resize', position, { once: true });
  });
}
ROUTES.scanner = async main => {
  await loadMeta();
  const pages = [];
  let type = 'expense';
  main.innerHTML = `<div class="scan"><div class="head" style="margin-bottom:0"><h1 class="grow">Scanner</h1></div>
    <div class="seg" id="ty" style="justify-self:start"><button data-t="expense" class="on">${I('down', 'sm')}Ausgabe</button><button data-t="income">${I('up', 'sm')}Einnahme</button></div>
    <div id="pg"></div>
    <button class="bigbtn" id="cam">${I('camera', 'xl')}<span id="camL">Rechnung fotografieren</span></button>
    <input type="file" id="fc" accept="image/*" capture="environment" hidden><input type="file" id="fp" accept="image/*" multiple hidden>
    <div id="act" style="display:none" class="grid">
      <label class="f">Pocket (optional – sonst automatisch)<select id="uc">${catOptions(null, null, 'automatisch erkennen')}</select></label>
      <button class="primary" id="save" style="padding:14px;font-size:15px">${I('file', 'sm')}<span id="saveL">Als PDF speichern</span></button></div>
    <div id="done" class="list"></div>
    <h3>Weitere Funktionen</h3>
    <div class="tiles">
      <button class="tile" id="gal">${I('upload')}Aus Galerie<span>Vorhandene Fotos als Seiten</span></button>
      <a class="tile btn" href="#/laden">${I('gauge')}Zählerstand<span>E-Auto Ladevorgang erfassen</span></a>
      <button class="tile" id="tx">${I('tx')}Umsatz<span>Ein- oder Ausgabe eintragen</span></button>
      <button class="tile" id="inv">${I('invoice')}Rechnung<span>Eigene Rechnung erfassen</span></button></div></div>`;
  segBind('#ty', d => { type = d.t; });
  const render = () => {
    $('#pg').innerHTML = pages.length ? `<div class="pages">${pages.map((p, i) => `<div class="page"><img src="${p.url}"><span class="n">${i + 1}</span><button data-rm="${i}" class="icon-btn">${I('x', 'sm')}</button></div>`).join('')}</div>` : '';
    $$('[data-rm]').forEach(b => b.onclick = () => { pages.splice(+b.dataset.rm, 1); render(); });
    $('#camL').textContent = pages.length ? 'Weitere Seite fotografieren' : 'Rechnung fotografieren';
    $('#act').style.display = pages.length ? 'grid' : 'none';
    $('#saveL').textContent = `Als PDF speichern (${pages.length} ${pages.length === 1 ? 'Seite' : 'Seiten'})`;
  };
  const addFiles = async files => {
    for (const f of files) { const c = await loadImage(f); const r = await cropEditor(c); if (r) pages.push(r); render(); }
  };
  $('#cam').onclick = () => $('#fc').click(); $('#gal').onclick = () => $('#fp').click();
  $('#fc').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
  $('#fp').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };
  $('#tx').onclick = () => txModal(); $('#inv').onclick = () => invoiceModal('income');
  $('#save').onclick = async () => {
    const btn = $('#save'); btn.disabled = true; $('#saveL').textContent = 'Wird gespeichert …';
    const fd = new FormData(); pages.forEach((p, i) => fd.append('pages', p.blob, `seite-${i + 1}.jpg`)); fd.append('type', type);
    const c = $('#uc').value; if (c) { fd.append('category_id', c); fd.append('space_id', cat(c).space_id); }
    try {
      const r = await api('/api/scan', { method: 'POST', body: fd });
      $('#done').insertAdjacentHTML('afterbegin', `<div class="it"><div class="ico inv">${I('check', 'sm')}</div><div class="grow"><b>PDF gespeichert (${r.pages} ${r.pages === 1 ? 'Seite' : 'Seiten'})</b><div class="small muted">Wird erkannt und im Steuerjahr abgelegt · <a href="#/belege">Belege ansehen</a></div></div></div>`);
      pages.length = 0; render();
    } catch (er) { toast('Fehler: ' + er.message, 5000); }
    btn.disabled = false; render();
  };
  render();
};
function davSetup(d, done) {
  const m = modal(`${mhead('NAS / eigenen Server verbinden')}
    <p class="small muted" style="margin-top:0">Auf dem NAS muss <b>WebDAV</b> eingeschaltet sein (Synology: Paket „WebDAV Server“, QNAP: Systemsteuerung → Netzwerk- & Dateiservices → WebDAV). Die Adresse sieht meist so aus:</p>
    <div class="small grid" style="gap:4px;margin-bottom:12px"><code>https://192.168.178.20:5006/home</code><span class="muted">Synology (Port 5006 = HTTPS, 5005 = HTTP)</span>
      <code>https://cloud.example.de/remote.php/dav/files/BENUTZER</code><span class="muted">Nextcloud</span></div>
    <div class="form">
      <label class="f">Adresse<input name="url" value="${esc(d.url || '')}" placeholder="https://192.168.178.20:5006/home" autocomplete="off"></label>
      <label class="f">Benutzername<input name="user" value="${esc(d.user || '')}" autocomplete="off"></label>
      <label class="f">Passwort<input name="pass" type="password" placeholder="${d.configured ? 'unverändert lassen' : ''}" autocomplete="new-password"></label>
      <label class="row small"><input type="checkbox" name="insecure" ${d.insecure ? 'checked' : ''}> Zertifikat nicht prüfen (bei NAS im Heimnetz mit selbst ausgestelltem Zertifikat)</label></div>
    <div id="e" class="neg small" style="min-height:18px;margin-top:8px"></div>
    <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">Verbinden & sichern</button></div>`);
  $('#ok', m.el).onclick = async () => {
    const f = formData(m.el); f.insecure = $('[name=insecure]', m.el).checked;
    const b = $('#ok', m.el); b.disabled = true; b.textContent = 'Verbinde …'; $('#e', m.el).textContent = '';
    try { const r = await put('/api/dav', f); m.close(); toast(r.ok === false ? 'Verbunden, aber: ' + r.error : `Verbunden – ${r.copied} Dateien gesichert`, 5000); done(); }
    catch (e) { $('#e', m.el).textContent = e.message; b.disabled = false; b.textContent = 'Verbinden & sichern'; }
  };
}

// ---------- Handyscanner (QR-Code + Adresse fürs Handy) ----------
ROUTES.handy = async main => {
  const d = await api('/api/phone');
  let sel = 0;
  const draw = () => {
    const cur = d.urls[sel];
    main.innerHTML = `<div class="head"><h1 class="grow">Handyscanner</h1><button class="ghost" id="rl">${I('repeat', 'sm')}Aktualisieren</button></div>
      <p class="muted" style="margin-top:-12px">Mit dem Handy Belege fotografieren – sie landen als PDF direkt hier im richtigen Steuerjahr-Ordner.</p>
      ${cur ? `<div class="grid g2">
        <div class="card" style="display:flex;flex-direction:column;align-items:center;gap:14px;text-align:center">
          <img src="${cur.qr}" alt="QR-Code" style="width:min(300px,100%);aspect-ratio:1;border-radius:14px;background:#fff;padding:10px;border:1px solid var(--line)">
          <div><div class="small muted">oder im Handy-Browser eintippen:</div><div class="num" style="font-size:20px;font-weight:600;word-break:break-all;margin-top:4px">${esc(cur.url.replace('http://', ''))}</div></div>
          <button class="sm" id="cp">Adresse kopieren</button>
          ${d.urls.length > 1 ? `<div class="small muted">Mehrere Netzwerke gefunden:</div><div class="row" style="flex-wrap:wrap;justify-content:center;gap:6px">${d.urls.map((u, i) => `<button class="sm ${i === sel ? 'primary' : 'ghost'}" data-u="${i}">${esc(u.url.replace('http://', ''))}</button>`).join('')}</div>` : ''}
        </div>
        <div class="card"><h2>So geht's</h2>
          <ol style="margin:0;padding-left:20px;line-height:1.9">
            <li>Handy ins <b>selbe WLAN</b> wie diesen Rechner.</li>
            <li>Mit der Kamera den <b>QR-Code scannen</b> (oder die Adresse eintippen).</li>
            <li>Mit <b>denselben Zugangsdaten</b> anmelden wie hier.</li>
            <li>Beleg fotografieren – fertig. Er wird erkannt und abgelegt.</li></ol>
          <p class="small muted" style="margin-top:14px">Tipp: Im Handy-Browser „Zum Home-Bildschirm hinzufügen“ – dann öffnet sich der Scanner wie eine eigene App.</p>
          <p class="small muted">Die Finanzzentrale muss dafür auf diesem Rechner geöffnet sein. Ändert sich das WLAN, auf „Aktualisieren“ klicken.</p></div></div>`
      : `<div class="card empty">${I('phone')}<div>Kein Netzwerk gefunden. Bitte den Rechner mit dem WLAN verbinden und auf „Aktualisieren“ klicken.</div></div>`}`;
    $('#rl').onclick = () => ROUTES.handy(main);
    $('#cp')?.addEventListener('click', () => { navigator.clipboard?.writeText(cur.url + '/#/scanner').catch(() => {}); toast('Adresse kopiert'); });
    $$('[data-u]').forEach(b => b.onclick = () => { sel = +b.dataset.u; draw(); });
  };
  draw();
};
ROUTES.mehr = async main => {
  main.innerHTML = `<h1 style="margin-bottom:16px">Mehr</h1><div class="card nav" style="padding:8px">${NAV.map(([r, i, l]) => `<a href="#/${r}">${I(i)}${l}</a>`).join('')}</div>
    <div class="card mt"><h2>Darstellung</h2>${themeSeg()}</div>`;
  bindThemeSeg(main);
};

// ---------- E-Auto laden ----------
const localIso = (t = Date.now()) => new Date(t - new Date(t).getTimezoneOffset() * 6e4).toISOString().slice(0, 16);
// Foto vom Zähler (kWh) oder vom Akkustand (%) – direkt mit der Kamera oder ein vorhandenes Foto aus der Galerie / vom PC
// opts.cars: beim Laden-Start Auto und Messart gleich im selben Fenster wählen (wird pro Auto gespeichert)
async function meterPhoto(label, kind = 'meter', opts = {}) {
  const cars = opts.cars || null, busyIds = opts.busyIds || new Set();
  let pct = kind === 'percent';
  return new Promise(resolve => {
    const m = modal(`${mhead(label)}
      ${cars ? `<div class="grid" style="gap:10px;margin-bottom:14px">
        <label class="f">Welches Auto?<select id="car">${cars.map(v => `<option value="${v.id}" ${busyIds.has(v.id) ? 'disabled' : ''} ${v.id == opts.sel ? 'selected' : ''}>${esc(v.name)}${v.plate ? ' · ' + esc(v.plate) : ''}${busyIds.has(v.id) ? ' (lädt schon)' : ''}</option>`).join('')}</select></label>
        <div class="f" style="display:grid;gap:6px"><span>Was liest du ab?</span><div class="seg" id="ms" style="justify-self:start"><button data-m="percent">Akkustand in %</button><button data-m="meter">kWh-Zähler</button></div></div>
        <label class="f" id="bk">Akkugröße des Autos in kWh<input id="bat" inputmode="decimal" placeholder="z. B. 75"></label>
        <p class="small muted" style="margin:0" id="msh"></p></div>` : ''}
      <p class="muted small" id="hint" style="margin-top:${cars ? '0' : '-8px'}"></p>
      <div class="grid" style="gap:10px;grid-template-columns:minmax(0,1fr) minmax(0,1fr)"><button class="bigbtn" id="cam" style="padding:20px 8px;text-align:center">${I('camera', 'xl')}Jetzt fotografieren</button><button class="bigbtn" id="gal" style="padding:20px 8px;text-align:center">${I('upload', 'xl')}Foto aus Galerie</button></div>
      <input type="file" id="fc" accept="image/*" capture="environment" hidden><input type="file" id="fg" accept="image/*" hidden>
      <img id="pv" class="preview" style="height:220px;margin-top:12px;display:none">
      <label class="f" style="margin-top:14px"><span id="vl"></span><input id="v" inputmode="decimal" style="font-size:22px;font-weight:650"></label>
      <label class="f">Zeitpunkt<input id="at" type="datetime-local" value="${localIso()}"></label>
      <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">${cars ? 'Laden starten' : 'Übernehmen'}</button></div>`, { onClose: () => resolve(null) });
    let file = null, busy = false;
    const car = () => cars?.find(v => v.id == $('#car', m.el).value);
    const paint = () => {
      $('#hint', m.el).textContent = (pct ? 'Fotografiere den Akkustand im Auto-Display oder in der Auto-App.' : 'Fotografiere den Zählerstand (Wallbox oder Stromzähler).') + ' Die App liest die Zahl – bitte kurz prüfen. Ein Foto, das du schon gemacht hast, kannst du auch aus der Galerie nehmen.';
      $('#vl', m.el).textContent = pct ? 'Akkustand in %' : 'Zählerstand in kWh';
      if (!$('#v', m.el).value) $('#v', m.el).placeholder = pct ? 'z. B. 35' : 'z. B. 12345,6';
      if (cars) {
        $$('#ms button', m.el).forEach(b => b.classList.toggle('on', (b.dataset.m === 'percent') === pct));
        $('#bk', m.el).style.display = pct ? 'grid' : 'none';
        $('#msh', m.el).textContent = pct ? 'Die App rechnet: (Akkustand nachher − vorher) × Akkugröße. Wird für dieses Auto gespeichert.' : 'Die App rechnet: Zählerstand nachher − vorher. Wird für dieses Auto gespeichert.';
      }
    };
    if (cars) {
      // Auto gewählt → dessen gespeicherte Messart und Akkugröße übernehmen
      const loadCar = () => { const v = car(); if (!v) return; pct = v.measure !== 'meter'; $('#bat', m.el).value = v.battery_kwh ? String(v.battery_kwh).replace('.', ',') : ''; paint(); };
      $('#car', m.el).onchange = loadCar;
      $$('#ms button', m.el).forEach(b => b.onclick = () => { pct = b.dataset.m === 'percent'; paint(); });
      if (!car() || busyIds.has(car().id)) { const free = cars.find(v => !busyIds.has(v.id)); if (free) $('#car', m.el).value = free.id; }
      loadCar();
    } else paint();
    $('#cam', m.el).onclick = () => $('#fc', m.el).click();
    $('#gal', m.el).onclick = () => $('#fg', m.el).click();
    const take = async (f, fromGallery) => {
      if (!f) return;
      $('#pv', m.el).src = URL.createObjectURL(f); $('#pv', m.el).style.display = 'block';
      $('#v', m.el).value = ''; $('#v', m.el).placeholder = pct ? 'lese Akkustand …' : 'lese Zählerstand …';
      // Galerie-Foto: Zeitpunkt der Aufnahme übernehmen (genauer liefert ihn gleich der Server aus den Fotodaten)
      if (fromGallery && f.lastModified) $('#at', m.el).value = localIso(f.lastModified);
      const fd = new FormData(); fd.append('kind', pct ? 'percent' : 'meter'); fd.append('photo', f);
      busy = true; $('#ok', m.el).disabled = true;
      try {
        const r = await api('/api/ocr/meter', { method: 'POST', body: fd }); file = r.file;
        if (r.taken_at) $('#at', m.el).value = r.taken_at;
        if (r.value != null) $('#v', m.el).value = String(r.value).replace('.', ',');
        $('#v', m.el).placeholder = r.value == null ? 'nicht erkannt – bitte eintippen' : '';
      } catch (er) { toast(er.message); }
      finally { busy = false; $('#ok', m.el).disabled = false; }
    };
    $('#fc', m.el).onchange = e => take(e.target.files[0], false);
    $('#fg', m.el).onchange = e => take(e.target.files[0], true);
    $('#ok', m.el).onclick = () => {
      if (busy) return;
      const out = {};
      if (cars) {
        const v = car(); if (!v) return toast('Bitte ein Auto auswählen');
        if (busyIds.has(v.id)) return toast(`Für ${v.name} läuft schon ein Ladevorgang`);
        const bat = num($('#bat', m.el).value);
        if (pct && !(bat > 0 && bat < 300)) return toast('Bitte die Akkugröße in kWh eintragen (z. B. 75)');
        Object.assign(out, { vehicle: v, measure: pct ? 'percent' : 'meter', battery_kwh: pct ? bat : v.battery_kwh });
      }
      const val = num($('#v', m.el).value); if (val == null) return toast(pct ? 'Bitte Akkustand eintragen' : 'Bitte Zählerstand eintragen');
      if (pct && (val < 0 || val > 100)) return toast('Akkustand muss zwischen 0 und 100 % liegen');
      const at = $('#at', m.el).value || localIso();
      m.el.parentElement.remove(); resolve({ value: val, file, at, ...out });
    };
  });
}
// Auto anlegen / bearbeiten (Name, Kennzeichen, Messart, Akkugröße, Ladeverluste)
function vehicleDialog(v, done) {
  v = v || { name: '', plate: '', business: 1, measure: 'percent', battery_kwh: null, loss_pct: 0 };
  const m = modal(`${mhead(v.id ? 'Auto bearbeiten' : 'Auto hinzufügen')}
    <div class="grid">
      <label class="f">Name<input id="vn" value="${esc(v.name || '')}" placeholder="z. B. Tesla Model 3"></label>
      <label class="f">Kennzeichen<input id="vp" value="${esc(v.plate || '')}"></label>
      <label class="row small"><input type="checkbox" id="vb" ${v.business ? 'checked' : ''}> Firmenwagen</label>
      <label class="f">Wie wird gemessen?<select id="vm">
        <option value="percent" ${v.measure !== 'meter' ? 'selected' : ''}>Akkustand in % (Foto vom Auto-Display)</option>
        <option value="meter" ${v.measure === 'meter' ? 'selected' : ''}>kWh-Zähler (Wallbox / Stromzähler)</option></select></label>
      <div id="pctf" class="grid">
        <label class="f">Akkugröße (nutzbare Kapazität) in kWh<input id="vk" inputmode="decimal" value="${v.battery_kwh != null ? String(v.battery_kwh).replace('.', ',') : ''}" placeholder="z. B. 75"></label>
        <label class="f">Ladeverluste in % (optional)<input id="vl" inputmode="decimal" value="${String(v.loss_pct || 0).replace('.', ',')}"></label>
        <p class="small muted" style="margin:0">Die App rechnet: (Akkustand nachher − vorher) × Akkugröße. Beim Laden geht etwas Strom als Wärme verloren – aus der Steckdose kommt meist 10–15 % mehr, als im Akku ankommt. Willst du das berücksichtigen, trag hier z. B. 10 ein.</p></div>
    </div>
    <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">Speichern</button></div>`, { onClose: () => { if (!saved) done?.(null); } });
  let saved = null;
  const sync = () => { $('#pctf', m.el).style.display = $('#vm', m.el).value === 'percent' ? 'grid' : 'none'; };
  $('#vm', m.el).onchange = sync; sync();
  $('#ok', m.el).onclick = async () => {
    const body = { name: $('#vn', m.el).value.trim(), plate: $('#vp', m.el).value.trim(), business: $('#vb', m.el).checked ? 1 : 0, measure: $('#vm', m.el).value,
      battery_kwh: num($('#vk', m.el).value), loss_pct: num($('#vl', m.el).value) || 0 };
    if (!body.name) return toast('Bitte einen Namen eintragen');
    if (body.measure === 'percent' && !(body.battery_kwh > 0 && body.battery_kwh < 300)) return toast('Bitte die Akkugröße in kWh eintragen (z. B. 75)');
    if (body.loss_pct < 0 || body.loss_pct > 50) return toast('Ladeverluste bitte zwischen 0 und 50 %');
    saved = v.id ? await put('/api/vehicles/' + v.id, body) : await post('/api/vehicles', body);
    m.close(); toast('Gespeichert'); done?.(saved);
  };
}
ROUTES.laden = async main => {
  await loadMeta();
  const year = new Date().getFullYear();
  const all = await api('/api/charging');
  const vs = S.meta.vehicles;
  // Ausgewähltes Auto (wird gemerkt). 'all' = alle Autos zusammen ansehen
  let sel = (() => { try { return localStorage.getItem('ladenCar'); } catch { return null; } })();
  if (sel !== 'all' && !vs.some(v => String(v.id) === sel)) sel = vs[0] ? String(vs[0].id) : 'all';
  if (vs.length < 2 && sel === 'all' && vs[0]) sel = String(vs[0].id);
  const car = sel === 'all' ? null : vs.find(v => String(v.id) === sel);
  const rows = car ? all.filter(r => r.vehicle_id === car.id) : all;
  const opens = rows.filter(r => r.status === 'open');
  const ys = rows.filter(r => r.status === 'done' && r.start_at?.startsWith(String(year)));
  const sum = ys.reduce((a, r) => ({ kwh: a.kwh + r.kwh, cost: a.cost + r.cost }), { kwh: 0, cost: 0 });
  const kwh = v => (v ?? 0).toLocaleString('de-DE', { maximumFractionDigits: 2 });
  const pc = v => (v ?? 0).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' %';
  const vInfo = v => v.measure === 'meter' ? 'misst per kWh-Zähler' : v.battery_kwh ? `Akku ${kwh(v.battery_kwh)} kWh${v.loss_pct ? ` · +${kwh(v.loss_pct)} % Ladeverluste` : ''}` : '<span style="color:var(--neg,#dc2626)">Akkugröße fehlt</span>';
  const readout = r => r.mode === 'percent' ? `${pc(r.soc_start)} → ${r.soc_end != null ? pc(r.soc_end) : '…'}` : `${kwh(r.meter_start)} → ${r.meter_end != null ? kwh(r.meter_end) : '…'}`;
  const running = r => `<div class="row" style="flex-wrap:wrap"><div class="ico inv">${I('zap')}</div><div class="grow" style="min-width:200px"><b>${esc(r.vehicle_name || 'Auto')} lädt</b><div class="small muted">seit ${dtt(r.start_at)} · ${r.mode === 'percent' ? `Akku vorher ${pc(r.soc_start)} (${kwh(r.battery_kwh)} kWh)` : `Start ${kwh(r.meter_start)} kWh`} · Preis ${eur(r.price_kwh)}/kWh</div></div><button class="primary" data-end="${r.id}">${I('camera', 'sm')}Laden beenden</button><button class="ghost sm danger" data-cancel="${r.id}">Verwerfen</button></div>`;
  const anyOpen = vid => all.some(r => r.status === 'open' && r.vehicle_id === vid);
  const busyIds = new Set(all.filter(r => r.status === 'open').map(r => r.vehicle_id));
  const freeCars = vs.filter(v => !busyIds.has(v.id));
  const multi = vs.length > 1;
  main.innerHTML = `<div class="head"><h1 class="grow">E-Auto laden</h1><div class="row nowrap" title="Gilt für neue Ladevorgänge. Bereits erfasste behalten ihren Preis."><span class="muted small">Strompreis</span><input id="price" inputmode="decimal" value="${String(S.meta.settings.kwh_price).replace('.', ',')}" style="width:90px;text-align:right;font-weight:650"><span class="small">€/kWh</span></div></div>
    ${multi ? `<div style="overflow-x:auto;contain:inline-size;margin-bottom:14px;-webkit-overflow-scrolling:touch"><div class="seg" id="cars" style="white-space:nowrap">${vs.map(v => `<button data-car="${v.id}" class="${String(v.id) === sel ? 'on' : ''}">${I('car', 'sm')}${esc(v.name)}${anyOpen(v.id) ? ' <span title="lädt gerade">⚡</span>' : ''}</button>`).join('')}<button data-car="all" class="${sel === 'all' ? 'on' : ''}">Alle Autos</button></div></div>` : ''}
    <div class="card" style="margin-bottom:14px;display:grid;gap:14px">${opens.map(running).join('')}${freeCars.length
      ? `<div class="row" style="flex-wrap:wrap"><div class="ico">${I('gauge')}</div><div class="grow" style="min-width:200px"><b>Neuer Ladevorgang</b><div class="small muted">Auto wählen, Foto vom Akkustand bzw. Zähler <b>vor</b> dem Laden machen oder aus der Galerie hochladen – später Foto <b>danach</b>. kWh und Kosten rechnet die App aus.</div></div><button class="primary" id="start">${I('camera', 'sm')}Laden starten</button></div>`
      : vs.length ? '' : `<div class="row"><div class="grow small muted">Noch kein Auto eingetragen.</div><button class="primary" id="start">${I('plus', 'sm')}Auto hinzufügen</button></div>`}</div>
    <div class="grid g3" style="margin-bottom:14px">
      <div class="card kpi"><div class="lbl">${I('zap', 'sm')}Geladen ${year}${car && multi ? ` · ${esc(car.name)}` : ''}</div><div class="val num">${kwh(sum.kwh)} kWh</div><div class="sub">${ys.length} Ladevorgänge</div></div>
      <div class="card kpi"><div class="lbl">${I('wallet', 'sm')}Stromkosten ${year}</div><div class="val num">${eur(sum.cost)}</div><div class="sub">absetzbar / erstattungsfähig</div></div>
      <div class="card kpi"><div class="lbl">${I('bars', 'sm')}Ø pro Ladung</div><div class="val num">${ys.length ? eur(sum.cost / ys.length) : '–'}</div><div class="sub">${ys.length ? kwh(sum.kwh / ys.length) + ' kWh' : ''}</div></div></div>
    <div class="card pad0" style="margin-bottom:14px"><div style="overflow:auto;contain:inline-size"><table><thead><tr><th>Start</th>${car ? '' : '<th>Auto</th>'}<th class="hide-m">Akku / Zähler</th><th>kWh</th><th class="hide-m">€/kWh</th><th class="right">Kosten</th><th></th></tr></thead><tbody>
      ${rows.filter(r => r.status === 'done').map(r => `<tr><td class="small">${dtt(r.start_at)}</td>${car ? '' : `<td class="small">${esc(r.vehicle_name || '–')}</td>`}<td class="small num hide-m">${readout(r)}</td><td class="num">${kwh(r.kwh)}</td><td class="hide-m num small">${eur(r.price_kwh)}</td><td class="num right"><b>${eur(r.cost)}</b></td>
        <td class="right nowrap">${r.photo_start ? `<a href="${fileUrl(r.photo_start)}" target="_blank" title="Foto vorher">${I('camera', 'sm')}</a>` : ''} ${r.photo_end ? `<a href="${fileUrl(r.photo_end)}" target="_blank" title="Foto nachher">${I('camera', 'sm')}</a>` : ''} <button class="sm ghost icon-btn" data-del="${r.id}">${I('trash', 'sm')}</button></td></tr>`).join('') || `<tr><td colspan="7"><div class="empty">${I('zap')}<div>Noch keine Ladevorgänge${car && multi ? ` für ${esc(car.name)}` : ''}</div></div></td></tr>`}
    </tbody></table></div></div>
    <div class="card" style="margin-bottom:14px"><div class="row"><h2 class="grow" style="margin:0">${I('car', 'sm')} Autos</h2><button class="sm" id="vadd">${I('plus', 'sm')}Auto hinzufügen</button></div>
      <div class="list" style="margin-top:8px">${vs.map(v => `<div class="it"><div class="ico">${I('car', 'sm')}</div><div class="grow"><b>${esc(v.name)}</b><div class="small muted">${esc(v.plate || '')}${v.plate ? ' · ' : ''}${vInfo(v)}</div></div><button class="sm ghost" data-ve="${v.id}">Bearbeiten</button></div>`).join('') || '<div class="small muted">Noch kein Auto eingetragen.</div>'}</div></div>
    <p class="small muted">Die Ladevorgänge eines Jahres liegen beim „Export fürs Finanzamt“ als Ladeprotokoll (CSV + Fotos) bei. Für Firmenwagen: Erstattung des zu Hause geladenen Stroms bzw. Betriebsausgabe – Details mit Steuerberater:in klären.</p>`;
  const rerender = () => ROUTES.laden(main);
  $$('[data-car]').forEach(b => b.onclick = () => { try { localStorage.setItem('ladenCar', b.dataset.car); } catch { /* egal */ } rerender(); });
  $('#price').onchange = async e => {
    const v = num(e.target.value); if (v == null || v <= 0) return toast('Bitte gültigen Preis eingeben');
    await put('/api/settings', { kwh_price: v }); S.meta.settings.kwh_price = v; toast(`Neuer Strompreis ${eur(v)}/kWh – gilt ab dem nächsten Ladevorgang`, 3500);
  };
  $('#vadd').onclick = () => vehicleDialog(null, x => { if (!x) return; try { localStorage.setItem('ladenCar', String(x.id)); } catch { /* egal */ } rerender(); });
  $$('[data-ve]').forEach(b => b.onclick = () => vehicleDialog(vs.find(v => v.id == b.dataset.ve), x => x && rerender()));
  $$('[data-end]').forEach(b => b.onclick = async () => {
    const open = all.find(r => r.id == b.dataset.end); const pct = open.mode === 'percent';
    const r = await meterPhoto(`${pct ? 'Akkustand' : 'Zählerstand'} nach dem Laden${open.vehicle_name ? ' – ' + open.vehicle_name : ''}`, open.mode); if (!r) return;
    if (r.value < (pct ? open.soc_start : open.meter_start)) return toast(pct ? 'Akkustand danach ist kleiner als vorher – bitte prüfen' : 'Endstand ist kleiner als Startstand – bitte prüfen');
    if (r.at < open.start_at) return toast('Der Zeitpunkt liegt vor dem Start des Ladevorgangs – bitte prüfen');
    // Preis und Akkugröße stehen seit dem Start des Ladevorgangs fest (spätere Änderungen wirken nicht rückwirkend)
    try {
      const res = await put('/api/charging/' + open.id, pct ? { soc_end: r.value, photo_end: r.file, end_at: r.at } : { meter_end: r.value, photo_end: r.file, end_at: r.at });
      toast(`${kwh(res.kwh)} kWh geladen = ${eur(res.cost)}`, 5000); rerender();
    } catch (e) { toast(e.message, 5000); }
  });
  $$('[data-cancel]').forEach(b => b.onclick = async () => { if (confirm('Laufenden Ladevorgang verwerfen?')) { await del('/api/charging/' + b.dataset.cancel); rerender(); } });
  if ($('#start')) $('#start').onclick = async () => {
    if (!vs.length) return vehicleDialog(null, x => { if (!x) return; try { localStorage.setItem('ladenCar', String(x.id)); } catch { /* egal */ } rerender(); });
    const pre = car && !busyIds.has(car.id) ? car : freeCars[0];
    const r = await meterPhoto('Laden starten', pre.measure === 'meter' ? 'meter' : 'percent', { cars: vs, sel: pre.id, busyIds }); if (!r) return;
    try {
      // Messart / Akkugröße geändert → fürs Auto speichern, damit es beim nächsten Mal schon passt
      if (r.measure !== (r.vehicle.measure === 'meter' ? 'meter' : 'percent') || (r.measure === 'percent' && r.battery_kwh !== r.vehicle.battery_kwh))
        await put('/api/vehicles/' + r.vehicle.id, { measure: r.measure, battery_kwh: r.battery_kwh });
      const pct = r.measure === 'percent';
      await post('/api/charging', { vehicle_id: r.vehicle.id, mode: r.measure, [pct ? 'soc_start' : 'meter_start']: r.value, photo_start: r.file, start_at: r.at });
      if (sel !== 'all') { try { localStorage.setItem('ladenCar', String(r.vehicle.id)); } catch { /* egal */ } }
      toast(`${r.vehicle.name}: Ladevorgang gestartet – danach einfach „Laden beenden“ tippen.`, 4500); rerender();
    } catch (e) { toast(e.message, 5000); }
  };
  $$('[data-del]').forEach(b => b.onclick = async () => { if (confirm('Ladevorgang löschen?')) { await del('/api/charging/' + b.dataset.del); rerender(); } });
};

// ---------- Abos ----------
ROUTES.abos = async main => {
  await loadMeta();
  const subs = await api('/api/subscriptions');
  const act = subs.filter(s => s.status === 'active');
  const monthly = act.reduce((s, x) => s + Math.abs(x.amount || 0) * (PER_MONTH[x.interval] || 1), 0);
  const st = s => ({ active: '<span class="chip ok">aktiv</span>', inactive: '<span class="chip">keine Abbuchung mehr</span>', cancel_pending: '<span class="chip warn">gekündigt – bucht noch ab</span>', cancelled: `<span class="chip">${I('check', 'sm')}gekündigt</span>` }[s.status] || '');
  main.innerHTML = `<div class="head"><h1 class="grow">Abos & Verträge</h1><button class="primary" id="add">${I('plus', 'sm')}Abo hinzufügen</button></div>
    <div class="grid g3" style="margin-bottom:14px">
      <div class="card kpi"><div class="lbl">${I('repeat', 'sm')}Aktive Abos</div><div class="val">${act.length}</div><div class="sub">automatisch aus Abbuchungen erkannt</div></div>
      <div class="card kpi"><div class="lbl">${I('clock', 'sm')}Pro Monat</div><div class="val num">${eur(monthly)}</div></div>
      <div class="card kpi"><div class="lbl">${I('wallet', 'sm')}Pro Jahr</div><div class="val num">${eur(monthly * 12)}</div></div></div>
    <div class="card pad0">${subs.length ? `<div style="overflow:auto"><table><thead><tr><th>Anbieter</th><th>Betrag</th><th class="hide-m">Rhythmus</th><th class="hide-m">Zuletzt / Nächste</th><th>Status</th><th></th></tr></thead><tbody>
      ${subs.map((s, i) => `<tr><td><b>${esc(s.name)}</b><div class="small muted">${esc(spaceName(s.space_id))}${s.count ? ` · ${s.count}× abgebucht` : ' · manuell'}</div></td>
        <td class="num"><b>${eur(s.amount)}</b></td><td class="hide-m small">${INTERVAL[s.interval] || s.interval}</td>
        <td class="hide-m small">${dt(s.last_date)}${s.next_date ? ` → <b>${dt(s.next_date)}</b>` : ''}</td><td>${st(s)}</td>
        <td><div class="row nowrap">${s.status === 'active' || s.status === 'cancel_pending' ? `<button class="sm primary" data-k="${i}">Kündigen</button>` : ''}<button class="sm ghost icon-btn" data-e="${i}">${I('more', 'sm')}</button></div></td></tr>`).join('')}</tbody></table></div>`
      : `<div class="empty">${I('repeat')}<div>Noch keine Abos erkannt.</div><p class="small">Sobald Umsätze da sind, werden wiederkehrende Abbuchungen automatisch gefunden.</p></div>`}</div>`;
  const rerender = () => ROUTES.abos(main);
  const save = (s, patch) => post('/api/subscriptions', { ...s, ...patch });
  $$('[data-k]').forEach(b => b.onclick = () => cancelFlow(subs[+b.dataset.k], save, rerender));
  $$('[data-e]').forEach(b => b.onclick = () => editSub(subs[+b.dataset.e], save, rerender));
  $('#add').onclick = () => editSub({ name: '', amount: '', interval: 'monthly', status: 'active', cancel_url: '' }, save, rerender);
};
function editSub(s, save, done) {
  const m = modal(`${mhead(s.name ? esc(s.name) : 'Abo hinzufügen')}
    <div class="form two"><label class="f">Name<input name="name" value="${esc(s.name)}"></label>
    <label class="f">Betrag €<input name="amount" inputmode="decimal" value="${s.amount != null && s.amount !== '' ? String(Math.abs(s.amount)).replace('.', ',') : ''}"></label>
    <label class="f">Rhythmus<select name="interval">${Object.entries(INTERVAL).map(([k, v]) => `<option value="${k}" ${s.interval === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="f">Bereich<select name="space_id">${spaceOptions(s.space_id, '—')}</select></label>
    <label class="f span2">Link zur Kündigungsseite<input name="cancel_url" value="${esc(s.cancel_url)}" placeholder="https://…"></label>
    <label class="f span2">Notiz (Kunden-/Vertragsnummer …)<textarea name="note" rows="2">${esc(s.note)}</textarea></label></div>
    <div class="mf">${s.detected ? '<button id="ign">Ist kein Abo – ausblenden</button>' : s.id ? `<button class="danger" id="rm">${I('trash', 'sm')}Löschen</button>` : ''}<span class="grow"></span>
    ${s.status === 'cancelled' || s.status === 'cancel_pending' ? '<button id="react">Wieder aktiv</button>' : ''}<button data-close>Abbrechen</button><button class="primary" id="ok">Speichern</button></div>`);
  const f = () => { const x = formData(m.el); x.amount = num(x.amount); if (x.amount > 0) x.amount = -x.amount; x.space_id = x.space_id ? +x.space_id : null; return x; };
  $('#ok', m.el).onclick = async () => { await save(s, { ...f(), status: s.status === 'inactive' ? 'active' : s.status }); m.close(); done(); };
  $('#ign', m.el)?.addEventListener('click', async () => { await save(s, { ...f(), ignored: 1 }); m.close(); done(); });
  $('#rm', m.el)?.addEventListener('click', async () => { await del('/api/subscriptions/' + s.id); m.close(); done(); });
  $('#react', m.el)?.addEventListener('click', async () => { await save(s, { ...f(), status: 'active' }); m.close(); done(); });
}
function cancelFlow(s, save, done) {
  const o = S.meta.settings;
  const letter = `${o.owner_name || '[Dein Name]'}\n${o.owner_address || '[Deine Adresse]'}\n\nAn: ${s.name}\n\n${new Date().toLocaleDateString('de-DE')}\n\nKündigung meines Vertrags / Abonnements\n\nSehr geehrte Damen und Herren,\n\nhiermit kündige ich meinen Vertrag ${s.note ? '(' + s.note + ') ' : ''}fristgerecht zum nächstmöglichen Zeitpunkt.\nBitte bestätigen Sie mir die Kündigung sowie das Vertragsende schriftlich.\nEin erteiltes SEPA-Lastschriftmandat widerrufe ich zum Vertragsende.\n\nMit freundlichen Grüßen\n\n${o.owner_name || ''}`;
  const m = modal(`${mhead(esc(s.name) + ' kündigen')}
    <div class="list">
      <div class="it"><div class="ico">${I('ext', 'sm')}</div><div class="grow"><b>Direkt zur Kündigungsseite</b><div class="small muted">Anbieter müssen online einen „Verträge hier kündigen“-Button anbieten (§ 312k BGB).</div></div>
        ${/^https?:\/\//i.test(s.cancel_url || '') ? `<a class="btn primary" href="${esc(s.cancel_url)}" target="_blank" rel="noopener">Öffnen</a>` : `<a class="btn" target="_blank" rel="noopener" href="https://duckduckgo.com/?q=${encodeURIComponent(s.name + ' kündigen')}">Suchen</a>`}</div>
      <div class="it" style="display:block"><div class="row nowrap"><div class="ico">${I('mail', 'sm')}</div><div class="grow"><b>Oder: Kündigungsschreiben</b><div class="small muted">Per E-Mail oder Brief versenden. Name/Adresse in den Einstellungen hinterlegen.</div></div><button id="cp">Kopieren</button></div>
        <textarea id="lt" rows="11" style="margin-top:10px;font-size:13px">${esc(letter)}</textarea></div>
      <div class="it"><div class="ico">${I('check', 'sm')}</div><div class="grow"><b>Als gekündigt markieren</b><div class="small muted">Die App warnt, falls trotzdem weiter abgebucht wird.</div></div><button class="primary" id="mark">Gekündigt</button></div></div>`);
  $('#cp', m.el).onclick = async () => { await navigator.clipboard?.writeText($('#lt', m.el).value).catch(() => {}); $('#lt', m.el).select(); toast('Kopiert'); };
  $('#mark', m.el).onclick = async () => { await save(s, { status: 'cancelled' }); m.close(); toast('Als gekündigt markiert'); done(); };
}


// ---------- Bank verbinden über Enable Banking ----------
const openUrl = url => (window.fzDesktop ? window.fzDesktop.openExternal(url) : window.open(url, '_blank', 'noopener'));
async function ebWizard(done) {
  const st = await api('/api/eb');
  if (!st.configured) return ebSetup(st, done);
  const m = modal(`${mhead('Bank auswählen')}
    <p class="small muted" style="margin-top:-8px">Nach der Auswahl öffnet sich die Seite deiner Bank. Dort meldest du dich an und gibst den Lesezugriff frei.</p>
    <div class="row"><select id="cty" style="width:auto">${['DE', 'AT', 'NL', 'FR', 'ES', 'IT', 'LT', 'IE', 'BE', 'FI'].map(c => `<option>${c}</option>`).join('')}</select><input id="bq" placeholder="Bank suchen, z. B. Sparkasse, Revolut, N26 …" style="flex:1"></div>
    <div id="bl" class="list" style="max-height:46vh;overflow:auto;margin-top:8px"><div class="small muted">Lade Bankliste …</div></div>`, { wide: false });
  let banks = [];
  const draw = () => {
    const q = $('#bq', m.el).value.toLowerCase();
    $('#bl', m.el).innerHTML = banks.filter(b => b.name.toLowerCase().includes(q)).slice(0, 80).map((b, i) => `<div class="it" style="cursor:pointer" data-b="${esc(b.name)}">${b.logo ? `<img src="${esc(b.logo)}" style="width:28px;height:28px;object-fit:contain;border-radius:6px;background:#fff">` : `<span class="ico">${I('bank', 'sm')}</span>`}<span class="grow">${esc(b.name)}</span>${I('right', 'sm')}</div>`).join('') || '<div class="small muted">Keine Bank gefunden.</div>';
    $$('[data-b]', m.el).forEach(el => el.onclick = () => { const b = banks.find(x => x.name === el.dataset.b); m.close(); ebConnect(b, done); });
  };
  const load = async () => { try { banks = await api('/api/eb/banks?country=' + $('#cty', m.el).value); draw(); } catch (e) { $('#bl', m.el).innerHTML = `<div class="small neg">${esc(e.message)}</div>`; } };
  $('#cty', m.el).onchange = load; $('#bq', m.el).oninput = draw; load();
}
async function ebConnect(bank, done) {
  let r;
  try { r = await post('/api/eb/start', { bank: bank.name, country: bank.country, maxDays: bank.maxDays }); } catch (e) { return toast(e.message, 6000); }
  const before = (await api('/api/eb')).sessions.length;
  openUrl(r.url);
  let stop = false;
  const m = modal(`${mhead('Freigabe bei ' + esc(bank.name))}
    <p>Im Browser hat sich die Seite deiner Bank geöffnet. Melde dich dort an und bestätige den Zugriff.</p>
    <div class="row"><span class="chip">${I('clock', 'sm')}warte auf Freigabe …</span><button class="sm ghost" id="again">Seite erneut öffnen</button></div>
    <h3>Falls danach eine Fehlerseite erscheint</h3>
    <p class="small muted">Kopiere die komplette Adresse aus der Adresszeile des Browsers (beginnt mit deiner Weiterleitungs-Adresse und enthält „code=“) und füge sie hier ein:</p>
    <div class="row"><input id="code" placeholder="https://…?code=…" style="flex:1"><button class="primary" id="ok">Übernehmen</button></div>`, { onClose: () => { stop = true; } });
  $('#again', m.el).onclick = () => openUrl(r.url);
  const proceed = async () => { stop = true; m.el.parentElement?.remove(); const st = await api('/api/eb'); ebAccounts(st.sessions[st.sessions.length - 1], done); };
  $('#ok', m.el).onclick = async () => { try { await post('/api/eb/finish', { code: $('#code', m.el).value }); proceed(); } catch (e) { toast(e.message, 6000); } };
  (async () => { while (!stop) { await new Promise(x => setTimeout(x, 2500)); if (stop) break; const st = await api('/api/eb').catch(() => null); if (st && st.sessions.length > before) { proceed(); break; } } })();
}
function ebAccounts(sess, done) {
  if (!sess) return done();
  const m = modal(`${mhead('Konten übernehmen – ' + esc(sess.bank))}
    <p class="small muted">Welche Konten sollen abgeglichen werden – und gehören sie zu Privat oder Firma?</p>
    <div class="list">${sess.accounts.map((a, i) => `<div class="it"><input type="checkbox" name="a" value="${i}" checked><div class="grow"><b>${esc(a.name || a.product || 'Konto')}</b><div class="small muted">${esc(a.iban)} ${esc(a.currency || '')}</div>
      <div class="row" style="margin-top:6px"><input name="n_${i}" value="${esc(a.name || a.product || sess.bank)}" style="flex:2"><select name="s_${i}" style="flex:1">${spaceOptions(null)}</select></div></div></div>`).join('') || '<div class="muted small">Die Bank hat keine Konten geliefert.</div>'}</div>
    <div class="mf"><button data-close>Später</button><button class="primary" id="ok">Übernehmen & Umsätze laden</button></div>`);
  $('#ok', m.el).onclick = async () => {
    const list = $$('[name=a]:checked', m.el).map(c => ({ uid: sess.accounts[+c.value].uid, name: $(`[name=n_${c.value}]`, m.el).value, space_id: +$(`[name=s_${c.value}]`, m.el).value }));
    await post(`/api/eb/sessions/${sess.id}/link`, { accounts: list });
    m.close(); toast('Umsätze werden geladen …');
    const r = await post(`/api/eb/sessions/${sess.id}/sync`).catch(e => ({ ok: false, error: e.message }));
    toast(r.ok ? `Fertig – ${r.imported} Umsätze geladen` : r.error, 6000); done();
  };
}
function ebSetup(st, done) {
  const redirect = st.redirect || st.suggestedRedirect;
  const m = modal(`${mhead('Bankanbindung einrichten (einmalig)')}
    <p class="small muted" style="margin-top:-8px">Über <b>Enable Banking</b> (offizieller PSD2-Zugang, „Restricted Mode“): kostenlos für deine eigenen Konten, sofort nutzbar. Die Umsätze landen nur auf diesem Rechner.</p>
    <ol class="small" style="line-height:1.7;padding-left:18px">
      <li>Bei <a href="#" id="cp">enablebanking.com</a> kostenlos registrieren und das Control Panel öffnen.</li>
      <li><b>Applications → Add new application</b>: Umgebung <b>Production</b>, Name „Finanzzentrale“, als Redirect URL diese Adresse eintragen:<div class="row" style="margin:6px 0"><code class="grow ell" id="ru">${esc(redirect)}</code><button class="sm" id="cpy">Kopieren</button></div>„Generate private key in the browser“ wählen – die <b>.pem-Datei</b> wird heruntergeladen.</li>
      <li>Die Application mit <b>„Activate by linking accounts“</b> für deine eigenen Konten freischalten.</li>
      <li>Application-ID und .pem-Datei hier eintragen:</li></ol>
    <div class="form"><label class="f">Application-ID<input name="app_id" value="${esc(st.app_id || '')}" placeholder="z. B. 1a2b3c4d-…"></label>
      <label class="f">Schlüsseldatei (.pem)<input type="file" id="pem" accept=".pem,.key,text/plain"></label>
      <label class="f">Redirect URL (wie im Control Panel)<input name="redirect" value="${esc(redirect)}"></label></div>
    <p class="small neg" id="err"></p>
    <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">Prüfen & speichern</button></div>`);
  $('#cp', m.el).onclick = e => { e.preventDefault(); openUrl('https://enablebanking.com/cp/'); };
  $('#cpy', m.el).onclick = () => { navigator.clipboard?.writeText($('[name=redirect]', m.el).value).catch(() => {}); toast('Kopiert'); };
  $('#ok', m.el).onclick = async () => {
    const f = formData(m.el), file = $('#pem', m.el).files[0];
    const key_pem = file ? await file.text() : undefined;
    $('#ok', m.el).disabled = true; $('#err', m.el).textContent = '';
    try { await post('/api/eb/config', { app_id: f.app_id, key_pem, redirect: f.redirect }); m.close(); toast('Enable Banking verbunden'); ebWizard(done); }
    catch (e) { $('#err', m.el).textContent = e.message; $('#ok', m.el).disabled = false; }
  };
}

// ---------- Konten & Bank ----------
ROUTES.konten = async main => {
  await loadMeta();
  const [conns, ebs] = await Promise.all([api('/api/bank/connections'), api('/api/eb')]);
  const stTxt = { ready: '<span class="chip ok">verbunden</span>', needs_tan: '<span class="chip warn">Freigabe nötig</span>', needs_pin: '<span class="chip warn">PIN nötig</span>', error: '<span class="chip bad">Fehler</span>', choose_tan: '<span class="chip warn">Einrichtung offen</span>', new: '<span class="chip">neu</span>' };
  main.innerHTML = `<div class="head"><h1 class="grow">Konten & Bank</h1><button id="manual">${I('plus', 'sm')}Konto ohne Bank</button><button class="primary" id="connect">${I('link', 'sm')}Bank verbinden</button></div>
    ${false ? `<div class="card banner"><div class="ico">${I('key')}</div><div class="grow"><b>Für die Live-Anbindung: FinTS-Produkt-ID</b><div class="small muted">Banken verlangen eine kostenlose Registrierung der Software. Du bekommst eine Produkt-ID und die Liste aller Bank-Adressen per E-Mail. Bis dahin: Umsätze selbst eintragen oder Kontoauszüge importieren.</div></div><a class="btn" href="https://www.fints.org/de/hersteller/produktregistrierung" target="_blank" rel="noopener">${I('ext', 'sm')}Registrieren</a></div>` : ''}
    <h3>Bankverbindungen</h3>
    <div class="grid g2">${ebs.sessions.map(s => `<div class="card"><div class="row nowrap"><div class="ico">${I('bank', 'sm')}</div><div class="grow"><b>${esc(s.bank)}</b><div class="small muted">Enable Banking · Letzter Abgleich: ${s.last_sync ? dtt(s.last_sync.replace(' ', 'T')) : 'noch nie'}${s.valid_until ? ' · Freigabe bis ' + dt(s.valid_until.slice(0, 10)) : ''}</div></div>${s.status === 'ready' ? '<span class="chip ok">verbunden</span>' : s.status === 'expired' ? '<span class="chip warn">neu verbinden</span>' : '<span class="chip bad">Fehler</span>'}</div>
      ${s.error ? `<div class="small neg" style="margin-top:8px">${esc(s.error)}</div>` : ''}
      <div class="row" style="margin-top:12px"><button class="sm primary" data-ebs="${s.id}">${I('sync', 'sm')}Abgleichen</button><button class="sm" data-eba="${s.id}">Konten zuordnen</button><span class="grow"></span><button class="sm ghost danger" data-ebx="${s.id}">Trennen</button></div></div>`).join('')}${conns.map(c => `<div class="card"><div class="row nowrap"><div class="ico">${I('bank', 'sm')}</div><div class="grow"><b>${esc(c.name)}</b><div class="small muted">Letzter Abgleich: ${c.last_sync ? dtt(c.last_sync.replace(' ', 'T')) : 'noch nie'}</div></div>${stTxt[c.status] || ''}</div>
      ${c.error ? `<div class="small neg" style="margin-top:8px">${esc(c.error)}</div>` : ''}
      <div class="row" style="margin-top:12px">${c.status === 'choose_tan' || c.status === 'new' ? `<button class="sm primary" data-setup="${c.id}">Einrichtung fortsetzen</button>` : `<button class="sm primary" data-sync="${c.id}">${I('sync', 'sm')}Abgleichen</button>`}
        ${!c.pin_available ? `<button class="sm" data-pin="${c.id}">PIN eingeben</button>` : ''}<button class="sm" data-accs="${c.id}">Konten wählen</button><span class="grow"></span><button class="sm ghost danger" data-rmc="${c.id}">Trennen</button></div></div>`).join('') || '<div class="muted small">Noch keine Bank verbunden.</div>'}</div>
    <h3>Konten</h3>
    <div class="card pad0"><table><thead><tr><th>Konto</th><th>Bereich</th><th class="hide-m">Umsätze</th><th class="right">Kontostand</th><th></th></tr></thead><tbody>
      ${S.meta.accounts.map(a => `<tr><td><div class="row nowrap"><i class="dot" style="background:${a.color}"></i><div><b>${esc(a.name)}</b><div class="small muted">${esc(a.bank || '')} ${esc(a.iban || '')} ${a.connection_id ? '· live' : ''}</div></div></div></td>
        <td><select data-sp="${a.id}" style="width:auto">${spaceOptions(a.space_id, '—')}</select></td><td class="hide-m small">${a.tx_count}</td><td class="num right"><b>${eur(a.current_balance)}</b></td>
        <td><div class="row nowrap"><button class="sm" data-imp="${a.id}" title="Kontoauszug-Datei importieren (CSV, CAMT, MT940)">${I('upload', 'sm')}Import</button><button class="sm ghost icon-btn" data-ea="${a.id}">${I('more', 'sm')}</button></div></td></tr>`).join('') || `<tr><td colspan="5"><div class="empty">${I('wallet')}<div>Noch keine Konten</div></div></td></tr>`}</tbody></table></div>
    <p class="small muted" style="margin-top:14px">${I('lock', 'sm')} Nur <b>Lesezugriff</b> (Kontostand & Umsätze) – Überweisungen sind technisch nicht eingebaut. Die Verbindung läuft direkt von diesem Rechner zu deiner Bank.</p>
    <input type="file" id="impf" accept=".csv,.txt,.xml,.sta,.mt940" hidden>`;
  const rerender = () => ROUTES.konten(main);
  $('#connect').onclick = () => {
    const m = modal(`${mhead('Bank verbinden')}<div class="menu">
      <button data-w="eb"><span class="ico inv">${I('zap')}</span><div><b>Schnell verbinden (empfohlen)</b><span>Über Enable Banking – kostenlos für eigene Konten, sofort nutzbar, auch N26, Revolut & Co.</span></div></button>
      <button data-w="fints"><span class="ico">${I('bank')}</span><div><b>Direkt per FinTS/HBCI</b><span>Ohne Zwischendienst – benötigt eine FinTS-Produkt-ID (kostenlose Registrierung, dauert einige Tage)</span></div></button>
      <button data-w="csv"><span class="ico">${I('upload')}</span><div><b>Ohne Verbindung (CSV-Import)</b><span>Konto anlegen und Kontoauszüge als Datei einlesen</span></div></button></div>`);
    $$('[data-w]', m.el).forEach(b => b.onclick = () => { m.close(); ({ eb: () => ebWizard(rerender), fints: () => bankWizard(rerender), csv: () => editAccount({}, rerender) })[b.dataset.w](); });
  };
  $$('[data-ebs]').forEach(b => b.onclick = async () => { b.disabled = true; b.textContent = 'Abgleich …'; const r = await post(`/api/eb/sessions/${b.dataset.ebs}/sync`).catch(e => ({ ok: false, error: e.message })); toast(r.ok ? `${r.imported} neue Umsätze` : r.error, 5000); rerender(); });
  $$('[data-eba]').forEach(b => b.onclick = () => ebAccounts(ebs.sessions.find(s => s.id === +b.dataset.eba), rerender));
  $$('[data-ebx]').forEach(b => b.onclick = async () => { if (confirm('Bankverbindung trennen? Konten und Umsätze bleiben erhalten.')) { await del('/api/eb/sessions/' + b.dataset.ebx); rerender(); } });
  $('#manual').onclick = () => editAccount({}, rerender);
  $$('[data-ea]').forEach(b => b.onclick = () => editAccount(S.meta.accounts.find(a => a.id === +b.dataset.ea), rerender));
  $$('[data-sp]').forEach(s => s.onchange = async () => { await put('/api/accounts/' + s.dataset.sp, { space_id: s.value || null }); toast('Gespeichert'); });
  let impAcc;
  $$('[data-imp]').forEach(b => b.onclick = () => { impAcc = b.dataset.imp; $('#impf').click(); });
  $('#impf').onchange = async e => {
    const fd = new FormData(); fd.append('file', e.target.files[0]);
    try { const r = await api(`/api/accounts/${impAcc}/import`, { method: 'POST', body: fd }); toast(`${r.imported} neue Umsätze importiert (${r.total - r.imported} schon vorhanden)`, 4000); rerender(); }
    catch (er) { toast(er.message, 5000); }
  };
  $$('[data-sync]').forEach(b => b.onclick = async () => { b.disabled = true; b.textContent = 'Abgleich …'; await runBank(`/api/bank/connections/${b.dataset.sync}/sync`, +b.dataset.sync, rerender); });
  $$('[data-setup]').forEach(b => b.onclick = () => runBank(`/api/bank/connections/${b.dataset.setup}/setup`, +b.dataset.setup, rerender));
  $$('[data-accs]').forEach(b => b.onclick = () => runBank(`/api/bank/connections/${b.dataset.accs}/setup`, +b.dataset.accs, rerender));
  $$('[data-pin]').forEach(b => b.onclick = () => askPin(+b.dataset.pin, rerender));
  $$('[data-rmc]').forEach(b => b.onclick = async () => { if (confirm('Bankverbindung trennen? Konten und Umsätze bleiben erhalten.')) { await del('/api/bank/connections/' + b.dataset.rmc); rerender(); } });
};
function editAccount(a, done) {
  const m = modal(`${mhead(a.id ? 'Konto bearbeiten' : 'Konto anlegen')}
    <div class="form two"><label class="f">Name<input name="name" value="${esc(a.name || '')}" placeholder="z. B. Geschäftskonto"></label><label class="f">Bank<input name="bank" value="${esc(a.bank || '')}"></label>
    <label class="f">IBAN<input name="iban" value="${esc(a.iban || '')}"></label><label class="f">Bereich<select name="space_id">${spaceOptions(a.space_id)}</select></label>
    <label class="f">Anfangssaldo €<input name="opening_balance" inputmode="decimal" value="${a.opening_balance ?? 0}"></label><label class="f">Farbe<input type="color" name="color" value="${a.color || '#737373'}"></label></div>
    <div class="mf">${a.id ? `<button class="danger" id="rm">${I('trash', 'sm')}Löschen</button><span class="grow"></span>` : ''}<button data-close>Abbrechen</button><button class="primary" id="ok">Speichern</button></div>`);
  $('#ok', m.el).onclick = async () => { const f = formData(m.el); f.opening_balance = num(f.opening_balance) || 0; f.space_id = +f.space_id; a.id ? await put('/api/accounts/' + a.id, f) : await post('/api/accounts', f); m.close(); done(); };
  $('#rm', m.el)?.addEventListener('click', async () => { if (confirm('Konto inkl. aller Umsätze löschen? Das kann nicht rückgängig gemacht werden.')) { await del('/api/accounts/' + a.id); m.close(); done(); } });
}
function askPin(id, done) {
  const m = modal(`${mhead('Online-Banking-PIN')}
    <label class="f">PIN<input name="pin" type="password" autocomplete="off"></label>
    <label class="row small" style="margin-top:12px"><input type="checkbox" name="remember"> PIN verschlüsselt auf diesem Rechner speichern (für automatischen Abgleich nach Neustart)</label>
    <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">OK</button></div>`);
  $('#ok', m.el).onclick = async () => { await post(`/api/bank/connections/${id}/pin`, formData(m.el)); m.close(); done(); };
}
async function bankWizard(done) {
  const presets = await api('/api/bank/presets');
  const m = modal(`${mhead('Bank verbinden')}
    <p class="small muted" style="margin-top:-8px">Über FinTS/HBCI – den offiziellen Zugang der deutschen Banken. Die Freigabe erfolgt per TAN bzw. in deiner Banking-App.</p>
    <div class="form two"><label class="f span2">Bank<select id="pre"><option value="">— auswählen oder unten eintragen —</option>${presets.map((p, i) => `<option value="${i}">${esc(p.name)}${p.csvOnly ? ' (CSV-Import)' : ''}</option>`).join('')}</select></label>
    <label class="f">Anzeigename<input name="name" placeholder="z. B. Sparkasse Geschäftskonto"></label><label class="f">Bankleitzahl (BLZ)<input name="blz" inputmode="numeric" maxlength="8"></label>
    <label class="f span2">FinTS-Server-Adresse<input name="url" placeholder="https://… (aus der Institutsliste / von deiner Bank)"></label>
    <label class="f">Anmeldename / Legitimations-ID<input name="userId" autocomplete="off"></label><label class="f">Online-Banking-PIN<input name="pin" type="password" autocomplete="off"></label></div>
    <label class="row small" style="margin-top:12px"><input type="checkbox" name="remember"> PIN verschlüsselt auf diesem Rechner speichern (nötig für automatischen Abgleich nach Neustart)</label>
    <p class="small neg" id="werr"></p>
    <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">Verbinden</button></div>`);
  $('#pre', m.el).onchange = e => {
    const p = presets[e.target.value]; if (!p) return;
    if (p.csvOnly) {
      m.close();
      const m2 = modal(`${mhead(esc(p.name))}<p>${esc(p.name)} bietet keinen direkten FinTS-Zugang. So geht's trotzdem:</p>
        <ol class="small"><li>Konto hier anlegen</li><li>In der ${esc(p.name)}-App/Webseite Umsätze exportieren: <b>${esc(p.hint)}</b></li><li>Datei unter <i>Konten & Bank → Import</i> einlesen – doppelte Buchungen werden erkannt</li></ol>
        <div class="form two"><label class="f">Kontoname<input name="name" value="${esc(p.name)}"></label><label class="f">Bereich<select name="space_id">${spaceOptions(null)}</select></label></div>
        <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">Konto anlegen</button></div>`);
      $('#ok', m2.el).onclick = async () => { const f = formData(m2.el); await post('/api/accounts', { name: f.name, bank: p.name, space_id: +f.space_id, color: PALETTE[S.meta.accounts.length % PALETTE.length] }); m2.close(); toast('Konto angelegt – jetzt Umsätze importieren'); done(); };
      return;
    }
    $('[name=name]', m.el).value = p.name; if (p.blz) $('[name=blz]', m.el).value = p.blz; $('[name=url]', m.el).value = p.url;
  };
  $('#ok', m.el).onclick = async () => {
    const f = formData(m.el);
    if (!f.blz || !f.url || !f.userId || !f.pin) return ($('#werr', m.el).textContent = 'Bitte BLZ, Server-Adresse, Anmeldename und PIN ausfüllen.');
    $('#ok', m.el).disabled = true; $('#ok', m.el).textContent = 'Verbinde …';
    try { const r = await post('/api/bank/connections', f); if (r.ok === false) throw new Error(r.error); m.close(); handleBank(r, r.id, done); }
    catch (e) { $('#werr', m.el).textContent = e.message; $('#ok', m.el).disabled = false; $('#ok', m.el).textContent = 'Verbinden'; }
  };
}
async function runBank(url, id, done, body) { try { handleBank(await post(url, body), id, done); } catch (e) { toast(e.message, 5000); done(); } }
function handleBank(r, id, done) {
  if (r.needsPin) return askPin(id, done);
  if (r.needsTan) return tanDialog(r, id, done);
  if (r.ok === false) { toast(r.error || 'Fehler', 6000); return done(); }
  if (r.step === 'tan_method') {
    const m = modal(`${mhead('TAN-Verfahren wählen')}
      <p class="small muted">${esc(r.bankName || '')} – wie möchtest du Freigaben bestätigen? Empfohlen: pushTAN / App-Freigabe.</p>
      <div class="list">${r.tanMethods.map(t => `<label class="it" style="cursor:pointer"><input type="radio" name="tm" value="${t.id}" ${t.decoupled ? 'checked' : ''}><div class="grow"><b>${esc(t.name)}</b>${t.decoupled ? ' <span class="chip ok">Freigabe in App</span>' : ''}
        ${t.media?.length ? `<select name="media_${t.id}" style="margin-top:6px">${t.media.map(x => `<option>${esc(x)}</option>`).join('')}</select>` : ''}</div></label>`).join('')}</div>
      <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">Weiter</button></div>`);
    $('#ok', m.el).onclick = () => { const tm = $('[name=tm]:checked', m.el)?.value; if (!tm) return; const media = $(`[name=media_${tm}]`, m.el)?.value; m.close(); toast('Verbinde mit Bank …'); runBank(`/api/bank/connections/${id}/setup`, id, done, { tanMethodId: +tm, tanMedia: media }); };
    return;
  }
  if (r.step === 'accounts') {
    const m = modal(`${mhead('Konten übernehmen')}
      <p class="small muted">${esc(r.bankName || '')}: Welche Konten sollen abgeglichen werden – und gehören sie zu Privat oder Firma?</p>
      <div class="list">${r.accounts.map(a => `<div class="it"><input type="checkbox" name="a" value="${a.index}" ${a.linked ? 'disabled' : 'checked'}><div class="grow"><b>${esc(a.product || a.type)}</b><div class="small muted">${esc(a.iban || a.number)} · ${esc(a.holder || '')}</div>
        ${a.linked ? '<span class="chip ok">bereits verknüpft</span>' : `<div class="row" style="margin-top:6px"><input name="n_${a.index}" value="${esc(a.product || 'Konto ' + a.number)}" style="flex:2"><select name="s_${a.index}" style="flex:1">${spaceOptions(null)}</select></div>`}</div></div>`).join('')}</div>
      <div class="mf"><button data-close>Später</button><button class="primary" id="ok">Übernehmen & Umsätze laden</button></div>`);
    $('#ok', m.el).onclick = async () => {
      const list = $$('[name=a]:checked:not(:disabled)', m.el).map(c => ({ index: +c.value, name: $(`[name=n_${c.value}]`, m.el).value, space_id: +$(`[name=s_${c.value}]`, m.el).value }));
      if (list.length) await post(`/api/bank/connections/${id}/link`, { accounts: list });
      m.close(); toast('Umsätze werden geladen …'); runBank(`/api/bank/connections/${id}/sync`, id, done);
    };
    return;
  }
  if (r.imported != null) toast(`Abgleich fertig – ${r.imported} neue Umsätze`, 4000);
  done();
}
function tanDialog(r, id, done) {
  let stop = false;
  const m = modal(`${mhead('Freigabe erforderlich')}
    <p>${esc(r.challenge)}</p>${r.photo ? `<img src="data:${r.photo.mime};base64,${r.photo.data}" style="max-width:240px;display:block;margin:10px auto;background:#fff">` : ''}
    ${r.decoupled ? `<p class="muted small">Öffne deine Banking-App und bestätige die Anfrage. Danach geht es automatisch weiter.</p><span class="chip">${I('clock', 'sm')}warte auf Freigabe …</span>`
      : '<label class="f">TAN<input name="tan" inputmode="numeric" autocomplete="one-time-code" style="font-size:22px"></label>'}
    <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">${r.decoupled ? 'Ich habe bestätigt' : 'TAN senden'}</button></div>`, { onClose: () => { stop = true; done(); } });
  const send = async () => {
    const res = await post(`/api/bank/connections/${id}/tan`, { tan: $('[name=tan]', m.el)?.value });
    if (res.needsTan && res.waiting && r.decoupled) return false;
    stop = true; m.el.parentElement.remove(); handleBank(res, id, done); return true;
  };
  $('#ok', m.el).onclick = () => send().catch(e => toast(e.message));
  if (r.decoupled) (async () => { await new Promise(x => setTimeout(x, 5000)); while (!stop) { try { if (await send()) break; } catch { break; } await new Promise(x => setTimeout(x, 3000)); } })();
}

// ---------- Raten & Kredite ----------
const DEBT_KIND = { installment: 'Ratenkauf', loan: 'Kredit', private: 'Privat geliehen', other: 'Sonstiges' };
ROUTES.raten = async main => {
  await loadMeta();
  const d = await api('/api/debts');
  const showClosed = localStorage.getItem('debtsClosed') === '1';
  const rows = d.rows.filter(r => showClosed || !r.closed);
  main.innerHTML = `<div class="head"><h1 class="grow">Raten & Kredite</h1><label class="row small"><input type="checkbox" id="sc" ${showClosed ? 'checked' : ''}> abbezahlte zeigen</label><button class="primary" id="add">${I('plus', 'sm')}Eintragen</button></div>
    <p class="muted" style="margin-top:-12px">Ratenkäufe, Kredite und Schulden – getrennt von den Umsätzen, damit du siehst, wie viel insgesamt noch offen ist. Auf der Übersicht lässt sich dieser Bereich über „Anpassen“ ein- und ausblenden.</p>
    <div class="grid g3" style="margin-bottom:14px">
      <div class="card kpi"><div class="lbl">${I('clock', 'sm')}Noch offen</div><div class="val num">${eur(d.open)}</div><div class="sub">${d.rows.filter(r => !r.closed).length} laufend</div></div>
      <div class="card kpi"><div class="lbl">${I('repeat', 'sm')}Raten pro Monat</div><div class="val num">${eur(d.monthly)}</div></div>
      <div class="card kpi"><div class="lbl">${I('check', 'sm')}Schon bezahlt</div><div class="val num pos">${eur(d.rows.reduce((s, r) => s + (r.paid || 0), 0))}</div></div></div>
    <div class="grid g2">${rows.map(r => { const pct = Math.min(100, (r.paid || 0) / r.total * 100);
      return `<div class="card"><div class="card-h">${catIco({ icon: r.kind === 'loan' ? 'tax' : r.kind === 'private' ? 'wallet' : 'cart' })}<div class="grow"><h2 style="margin:0">${esc(r.name)}</h2><div class="small muted">${DEBT_KIND[r.kind] || ''}${r.creditor ? ' · ' + esc(r.creditor) : ''}</div></div>${r.closed ? '<span class="chip ok">abbezahlt</span>' : ''}</div>
        <div class="row"><span class="grow small muted">Offen</span><b class="num" style="font-size:20px">${eur(r.open)}</b></div>
        <div class="bar" style="height:8px"><i style="width:${pct}%;background:var(--text)"></i></div>
        <div class="row small muted" style="margin-top:8px"><span class="grow">${eur(r.paid || 0)} von ${eur(r.total)} bezahlt</span>${r.rate ? `<span>${eur(r.rate)} ${INTERVAL[r.interval] || ''}</span>` : ''}</div>
        ${r.months_left && !r.closed ? `<div class="small muted">noch ca. ${r.months_left} ${r.months_left === 1 ? 'Monat' : 'Monate'}${r.end_date ? ' · Ende ' + dt(r.end_date) : ''}</div>` : ''}
        <div class="row" style="margin-top:12px">${!r.closed ? `<button class="sm primary" data-pay="${r.id}">${I('check', 'sm')}${r.rate ? 'Rate bezahlt' : 'Zahlung erfassen'}</button>` : ''}<span class="grow"></span><button class="sm ghost" data-ed="${r.id}">${I('edit', 'sm')}Bearbeiten</button></div></div>`; }).join('') || `<div class="card empty">${I('clock')}<div>Noch nichts eingetragen.</div></div>`}</div>`;
  const rerender = () => ROUTES.raten(main);
  $('#sc').onchange = e => { localStorage.setItem('debtsClosed', e.target.checked ? '1' : '0'); rerender(); };
  $('#add').onclick = () => editDebt({}, rerender);
  $$('[data-ed]').forEach(b => b.onclick = () => editDebt(d.rows.find(r => r.id === +b.dataset.ed), rerender));
  $$('[data-pay]').forEach(b => b.onclick = async () => {
    const r = d.rows.find(x => x.id === +b.dataset.pay);
    const v = prompt(`Gezahlter Betrag für „${r.name}“ (€):`, String(r.rate || '').replace('.', ','));
    if (v == null || num(v) == null) return;
    await post(`/api/debts/${r.id}/pay`, { amount: num(v) }); toast('Zahlung verbucht'); rerender();
  });
};
function editDebt(r, done) {
  const m = modal(`${mhead(r.id ? 'Bearbeiten' : 'Ratenkauf / Kredit eintragen')}
    <div class="form two">
      <label class="f span2">Bezeichnung<input name="name" value="${esc(r.name || '')}" placeholder="z. B. iPhone Ratenkauf, Autokredit"></label>
      <label class="f">Art<select name="kind">${Object.entries(DEBT_KIND).map(([k, l]) => `<option value="${k}" ${r.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f">Bei wem / Bank<input name="creditor" value="${esc(r.creditor || '')}" placeholder="z. B. Klarna, Sparkasse, Papa"></label>
      <label class="f">Gesamtbetrag €<input name="total" inputmode="decimal" value="${r.total != null ? String(r.total).replace('.', ',') : ''}"></label>
      <label class="f">Schon bezahlt €<input name="paid" inputmode="decimal" value="${r.paid != null ? String(r.paid).replace('.', ',') : '0'}"></label>
      <label class="f">Rate €<input name="rate" inputmode="decimal" value="${r.rate != null ? String(r.rate).replace('.', ',') : ''}"></label>
      <label class="f">Rhythmus<select name="interval">${['monthly', 'quarterly', 'yearly'].map(k => `<option value="${k}" ${r.interval === k ? 'selected' : ''}>${INTERVAL[k]}</option>`).join('')}</select></label>
      <label class="f">Beginn<input name="start_date" type="date" value="${r.start_date || ''}"></label><label class="f">Ende (optional)<input name="end_date" type="date" value="${r.end_date || ''}"></label>
      <label class="f">Zinssatz % (optional)<input name="interest" inputmode="decimal" value="${r.interest ?? ''}"></label>
      <label class="f">Bereich<select name="space_id">${spaceOptions(r.space_id, '—')}</select></label>
      <label class="f span2">Notiz<textarea name="note" rows="2">${esc(r.note || '')}</textarea></label></div>
    <div class="mf">${r.id ? `<button class="danger" id="rm">${I('trash', 'sm')}Löschen</button><span class="grow"></span>` : ''}<button data-close>Abbrechen</button><button class="primary" id="ok">Speichern</button></div>`);
  $('#ok', m.el).onclick = async () => {
    const f = formData(m.el); for (const k of ['total', 'paid', 'rate', 'interest']) f[k] = num(f[k]);
    if (!f.name || !f.total) return toast('Bitte Bezeichnung und Gesamtbetrag eintragen');
    f.space_id = f.space_id ? +f.space_id : null; f.paid ||= 0; f.closed = f.paid >= f.total ? 1 : 0;
    r.id ? await put('/api/debts/' + r.id, f) : await post('/api/debts', f); m.close(); done();
  };
  $('#rm', m.el)?.addEventListener('click', async () => { if (confirm('Eintrag löschen?')) { await del('/api/debts/' + r.id); m.close(); done(); } });
}

// ---------- Einstellungen ----------
ROUTES.einstellungen = async main => {
  await loadMeta();
  const s = S.meta.settings, st = await api('/api/auth/status');
  main.innerHTML = `<div class="head"><h1 class="grow">Einstellungen</h1></div>
    <div class="grid g2">
      <div class="card"><h2>${I('phone', 'sm')} Handy als Scanner verbinden</h2>
        <p class="small muted">Handy ins <b>selbe WLAN</b> wie diesen Rechner, QR-Code scannen, mit deinem Passwort anmelden. Tipp: im Browser „Zum Home-Bildschirm hinzufügen“ – dann öffnet sich der Scanner wie eine App.</p>
        ${S.meta.qr ? `<div class="row" style="align-items:flex-start;gap:18px"><img src="${S.meta.qr}" style="width:170px;border-radius:12px;background:#fff;padding:8px;border:1px solid var(--line)"><div class="small grid" style="gap:6px">${S.meta.lan.map(u => `<code>${esc(u)}/#/scanner</code>`).join('')}<span class="muted">Die App muss auf diesem Rechner geöffnet sein.</span></div></div>` : '<p class="muted">Kein Netzwerk gefunden.</p>'}</div>
      <div class="card"><h2>${I('user', 'sm')} Profil</h2><div class="form" id="pf">
        <label class="f">Name<input name="name" value="${esc(st.name || '')}"></label>
        <label class="f">E-Mail<input name="email" type="email" value="${esc(st.email || '')}"></label>
        <label class="f">Firmenname (erkennt eigene Rechnungen beim Import als Einnahme)<input name="company_name" value="${esc(s.company_name || '')}" placeholder="z. B. Muster Elektro GmbH"></label>
        <label class="f">Adresse (für Kündigungsschreiben)<textarea name="owner_address" rows="2">${esc(s.owner_address)}</textarea></label>
        <div class="row"><button class="primary" id="psave">Speichern</button><button id="pw">${I('key', 'sm')}Passwort ändern</button><span class="grow"></span><button class="ghost" id="logout">${I('logout', 'sm')}Abmelden</button></div></div></div>
      <div class="card"><h2>Allgemein</h2><div class="form" id="gf">
        <label class="f">Darstellung</label>${themeSeg()}
        <label class="f">Strompreis zu Hause (€/kWh, brutto)<input name="kwh_price" inputmode="decimal" value="${String(s.kwh_price).replace('.', ',')}"></label>
        <label class="f">FinTS-Produkt-ID (für Live-Bankanbindung)<input name="fints_product_id" value="${esc(s.fints_product_id)}" placeholder="nach kostenloser Registrierung auf fints.org"></label>
        <label class="f">Automatischer Bankabgleich alle … Stunden<input name="sync_hours" type="number" min="1" max="48" value="${s.sync_hours}"></label>
        <button class="primary" id="save" style="justify-self:start">Speichern</button></div></div>
      <div class="card"><h2>${I('car', 'sm')} Fahrzeuge</h2><div class="list">${S.meta.vehicles.map(v => `<div class="it"><div class="ico">${I('car', 'sm')}</div><div class="grow"><b>${esc(v.name)}</b><div class="small muted">${esc(v.plate)} ${v.business ? '· Firmenwagen' : '· privat'}${v.measure === 'meter' ? ' · kWh-Zähler' : v.battery_kwh ? ` · Akku ${String(v.battery_kwh).replace('.', ',')} kWh` : ' · Akkugröße fehlt'}</div></div><button class="sm ghost" data-ve="${v.id}">Bearbeiten</button><button class="sm ghost icon-btn" data-v="${v.id}">${I('trash', 'sm')}</button></div>`).join('')}</div>
        <button id="va" class="sm" style="margin-top:10px">${I('plus', 'sm')}Auto hinzufügen</button></div>
      <div class="card"><h2>${I('upload', 'sm')} Eigene Cloud (Spiegel)</h2>
        <p class="small muted">Rechnungen und Datensicherung werden automatisch in einen Ordner <b>deiner</b> Cloud kopiert (iCloud Drive, Google Drive, OneDrive, Dropbox, NAS …) – nicht auf fremde Server. Dort entsteht <code>Finanzzentrale/Belege/Steuerjahr …</code>.</p>
        <div id="cloud" class="small muted">Lade …</div></div>
      <div class="card"><h2>${I('server', 'sm')} NAS / eigener Server</h2>
        <p class="small muted">Direkt auf ein NAS (Synology, QNAP, FRITZ!Box …), Nextcloud oder einen eigenen Server sichern – über WebDAV, ganz ohne Zusatzprogramm. Rechnungen und tägliche Datensicherung landen dort im Ordner <code>Finanzzentrale</code>.</p>
        <div id="dav" class="small muted">Lade …</div></div>
      <div class="card"><h2>${I('sync', 'sm')} Updates</h2><div id="upd" class="small muted">${window.fzDesktop ? 'Prüfe …' : 'Updates werden in der installierten App am PC/Mac angezeigt.'}</div></div>
      <div class="card"><h2>${I('download', 'sm')} Daten & Sicherung</h2><p class="small muted">Speicherort: <code>${esc(S.meta.dataDir)}</code><br>Sichere diesen Ordner regelmäßig, z. B. auf einen USB-Stick.</p>
        <a class="btn" href="/api/backup">${I('download', 'sm')}Backup herunterladen</a></div>
    </div>`;
  bindThemeSeg(main);
  $('#save').onclick = async () => { const f = formData($('#gf')); f.kwh_price = num(f.kwh_price); f.sync_hours = +f.sync_hours; await put('/api/settings', f); toast('Gespeichert'); };
  $('#psave').onclick = async () => { const f = formData($('#pf')); await put('/api/profile', { name: f.name, email: f.email }); await put('/api/settings', { owner_name: f.name, owner_address: f.owner_address, company_name: f.company_name }); toast('Gespeichert'); };
  $('#pw').onclick = () => {
    const m = modal(`${mhead('Passwort ändern')}<div class="form"><label class="f">Aktuelles Passwort<input name="password" type="password" autocomplete="current-password"></label>
      <label class="f">Neues Passwort (mind. 8 Zeichen)<input name="newPassword" type="password" autocomplete="new-password"></label></div><p class="small neg" id="e"></p>
      <div class="mf"><button data-close>Abbrechen</button><button class="primary" id="ok">Ändern</button></div>`);
    $('#ok', m.el).onclick = async () => { try { await put('/api/profile', formData(m.el)); m.close(); toast('Passwort geändert'); } catch (e) { $('#e', m.el).textContent = e.message; } };
  };
  $('#va').onclick = () => vehicleDialog(null, x => x && ROUTES.einstellungen(main));
  $$('[data-ve]').forEach(b => b.onclick = () => vehicleDialog(S.meta.vehicles.find(v => v.id == b.dataset.ve), x => x && ROUTES.einstellungen(main)));
  $$('[data-v]').forEach(b => b.onclick = async () => { if (confirm('Fahrzeug entfernen?')) { await del('/api/vehicles/' + b.dataset.v); ROUTES.einstellungen(main); } });
  $('#logout').onclick = async () => { await post('/api/auth/logout'); renderLogin(); };
  const drawCloud = async () => {
    const c = await api('/api/cloud');
    $('#cloud').innerHTML = `${c.dir ? `<div class="row nowrap"><span class="chip ok">${I('check', 'sm')}aktiv</span><code class="ell grow">${esc(c.dir)}</code></div>
      <div style="margin:8px 0">${c.last ? (c.last.error ? `<span class="neg">Fehler: ${esc(c.last.error)}</span>` : `Zuletzt synchronisiert: ${dtt(c.last.at)}`) : ''}</div>` : '<div style="margin-bottom:8px">Noch kein Cloud-Ordner gewählt.</div>'}
      ${c.candidates.length ? `<div class="row" style="margin-bottom:8px">${c.candidates.map((x, i) => `<button class="sm" data-cc="${i}">${esc(x.label)}</button>`).join('')}</div>` : '<div style="margin-bottom:8px">Keine Cloud-App gefunden – Ordner manuell wählen (z. B. Netzlaufwerk).</div>'}
      <div class="row">${window.fzDesktop ? `<button class="sm" id="cpick">${I('folder', 'sm')}Ordner wählen …</button>` : `<input id="cpath" placeholder="Pfad zum Cloud-Ordner" style="flex:1">`}
      ${c.dir ? `<button class="sm primary" id="csync">${I('sync', 'sm')}Jetzt synchronisieren</button><button class="sm" id="crest">Aus Cloud wiederherstellen</button><button class="sm ghost danger" id="coff">Aus</button>` : ''}</div>`;
    const setDir = async dir => { try { const r = await put('/api/cloud', { dir }); toast(r.ok === false ? r.error : 'Cloud-Ordner gespeichert und synchronisiert', 3500); } catch (e) { toast(e.message); } drawCloud(); };
    $$('[data-cc]').forEach(b => b.onclick = () => setDir(c.candidates[+b.dataset.cc].path));
    $('#cpick')?.addEventListener('click', async () => { const d = await window.fzDesktop.pickFolder('Cloud-Ordner wählen'); if (d) setDir(d); });
    $('#cpath')?.addEventListener('change', e => setDir(e.target.value));
    $('#csync')?.addEventListener('click', async () => { const r = await post('/api/cloud/sync'); toast(r.ok ? `Synchronisiert: ${r.copied} Dateien kopiert` : r.error, 3500); drawCloud(); });
    $('#coff')?.addEventListener('click', () => setDir(''));
    $('#crest')?.addEventListener('click', async () => {
      if (!confirm('Daten aus der Cloud-Sicherung wiederherstellen? Der aktuelle Stand auf diesem Rechner wird durch die letzte Sicherung ersetzt.')) return;
      try { const r = await post('/api/cloud/restore', { dir: c.dir }); alert(r.message); renderLogin(); } catch (e) { toast(e.message, 5000); }
    });
  };
  const drawDav = async () => {
    const d = await api('/api/dav');
    $('#dav').innerHTML = `${d.configured ? `<div class="row nowrap"><span class="chip ok">${I('check', 'sm')}verbunden</span><code class="ell grow">${esc(d.url)}</code></div>
      <div style="margin:8px 0">${d.last ? (d.last.error ? `<span class="neg">Fehler: ${esc(d.last.error)}</span>` : `Zuletzt gesichert: ${dtt(d.last.at)}`) : ''}</div>
      <div class="row"><button class="sm primary" id="dsync">${I('sync', 'sm')}Jetzt sichern</button><button class="sm" id="dedit">Ändern</button><button class="sm" id="drest">Vom NAS wiederherstellen</button><button class="sm ghost danger" id="doff">Aus</button></div>
      <div style="border-top:1px solid var(--line);margin-top:14px;padding-top:12px">
        <label class="row nowrap" style="color:var(--text);font-weight:600"><input type="checkbox" id="dsw" ${d.sync.enabled ? 'checked' : ''}> Geräte über das NAS abgleichen</label>
        <div style="margin-top:4px">Für mehrere eigene Geräte (z. B. Mac und Windows-PC): Änderungen landen nach wenigen Sekunden auch auf dem anderen Gerät – sobald beide das NAS erreichen. Wird auf beiden fast gleichzeitig etwas geändert, gilt der neuere Stand; der andere wird als Kopie aufgehoben.</div>
        ${d.sync.enabled ? `<div style="margin-top:8px">${d.sync.error ? `<span class="neg">Abgleich-Fehler: ${esc(d.sync.error)}</span>` : `${I('check', 'sm')} Abgeglichen · Stand ${d.sync.version}${d.sync.at ? ' · ' + dtt(d.sync.at) : ''}`} <button class="sm ghost" id="dnow" style="margin-left:6px">${I('sync', 'sm')}Jetzt abgleichen</button></div>` : ''}
        ${d.sync.conflict ? `<div class="card banner" style="margin:10px 0 0;padding:10px 12px"><div class="grow"><b>Gleichzeitige Änderung</b><div class="small muted">Am ${dtt(d.sync.conflict.at)} wurde der Stand von „${esc(d.sync.conflict.from)}“ übernommen. Deine Änderungen von hier liegen als Kopie in <code>${esc(d.sync.conflict.file)}</code>.</div></div><button class="sm" id="dcok">Verstanden</button></div>` : ''}
      </div>`
      : `<button class="sm primary" id="dedit">${I('plus', 'sm')}NAS verbinden</button>`}`;
    $('#dsw')?.addEventListener('change', async e => {
      const on = e.target.checked;
      if (on && !confirm('Geräte-Abgleich einschalten?\n\nGibt es auf dem NAS schon einen Stand von einem anderen Gerät, wird dieser hier übernommen (dein bisheriger Stand auf diesem Rechner wird als Kopie aufgehoben). Gibt es noch keinen, wird der Stand von hier hochgeladen.')) { e.target.checked = false; return; }
      toast(on ? 'Gleiche ab …' : 'Abgleich ausgeschaltet', 4000);
      try { const r = await put('/api/dav/devsync', { enabled: on }); if (r.ok === false) toast(r.error, 5000); else if (r.pulled) { toast('Stand vom NAS übernommen'); syncSeen = null; } } catch (er) { toast(er.message, 5000); }
      drawDav();
    });
    $('#dnow')?.addEventListener('click', async e => { e.target.disabled = true; const r = await post('/api/dav/devsync'); toast(r.ok ? (r.pulled ? 'Neuer Stand übernommen' : r.pushed ? 'Änderungen hochgeladen' : 'Alles aktuell') : r.error, 4000); drawDav(); });
    $('#dcok')?.addEventListener('click', async () => { await post('/api/dav/conflict/clear'); drawDav(); });
    $('#dedit').onclick = () => davSetup(d, drawDav);
    $('#dsync')?.addEventListener('click', async e => { e.target.disabled = true; const r = await post('/api/dav/sync'); toast(r.ok ? `Gesichert: ${r.copied} neue Dateien` : r.error, 4000); drawDav(); });
    $('#doff')?.addEventListener('click', async () => { if (!confirm('NAS-Sicherung ausschalten? Die Dateien auf dem NAS bleiben erhalten.')) return; await put('/api/dav', { url: '' }); drawDav(); });
    $('#drest')?.addEventListener('click', async () => {
      if (!confirm('Daten vom NAS wiederherstellen? Der aktuelle Stand auf diesem Rechner wird durch die letzte Sicherung ersetzt.')) return;
      toast('Lade vom NAS …', 8000);
      try { const r = await post('/api/dav/restore'); alert(r.message); renderLogin(); } catch (e) { toast(e.message, 6000); }
    });
  };
  drawDav();
  drawCloud();
  if (window.fzDesktop) window.fzDesktop.checkUpdate().then(u => {
    $('#upd').innerHTML = !u.configured ? `Version ${esc(u.current)} · Update-Quelle (GitHub) noch nicht eingerichtet.`
      : u.error ? `Version ${esc(u.current)} · ${esc(u.error)}`
      : u.available ? `<b style="color:var(--text)">Version ${esc(u.latest)} ist verfügbar</b> (installiert: ${esc(u.current)})<div class="row" style="margin-top:8px"><button class="sm primary" id="dl">${I('download', 'sm')}${u.canInstall ? 'Jetzt aktualisieren' : 'Herunterladen'}</button></div>`
      : `Version ${esc(u.current)} – du bist auf dem neuesten Stand. Neue Versionen werden beim Start angezeigt und mit einem Klick installiert.`;
    $('#dl')?.addEventListener('click', () => {
      if (!u.canInstall) return window.fzDesktop.openExternal(u.url);
      sessionStorage.removeItem('updChecked'); document.querySelectorAll('#updT').forEach(x => x.closest('div[style*="fixed"]')?.remove());
      checkUpdateBanner().then(() => $('#updDl')?.click());
    });
  });
};

// ---------- Start ----------
async function checkUpdateBanner() {
  if (!window.fzDesktop || sessionStorage.getItem('updChecked')) return;
  sessionStorage.setItem('updChecked', '1');
  if (await window.fzDesktop.justUpdated?.().catch(() => false)) window.fzDesktop.version().then(v => toast(`Aktualisiert auf Version ${v} ✓`, 5000));
  const u = await window.fzDesktop.checkUpdate().catch(() => null);
  if (!u?.available) return;
  // Gut sichtbare Leiste oben in der Mitte (umgekehrte Farben), bleibt bis zum Wegklicken
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:80;display:flex;align-items:center;gap:14px;padding:12px 14px 12px 18px;border-radius:14px;background:var(--text);color:var(--bg);box-shadow:0 16px 50px rgba(0,0,0,.35);max-width:calc(100vw - 32px)';
  const notes = String(u.notes || '').split('\n')[0].slice(0, 140);
  d.innerHTML = `${I('download')}<div style="min-width:0"><b style="font-size:15px" id="updT">Neue Version ${esc(u.latest)} verfügbar</b><div id="updS" style="font-size:12.5px;opacity:.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${notes ? esc(notes) : 'Installiert: ' + esc(u.current)}</div></div><button id="updDl" style="background:var(--bg);color:var(--text);border:0;font-weight:600">${u.canInstall ? 'Jetzt aktualisieren' : 'Herunterladen'}</button><button id="updX" title="Später" style="background:transparent;color:var(--bg);border:0;padding:6px">${I('x', 'sm')}</button>`;
  document.body.append(d);
  $('#updDl').onclick = () => (u.canInstall ? runUpdate(u, d) : window.fzDesktop.openExternal(u.url));
  $('#updX').onclick = () => d.remove();
}
// Update selbst einspielen: herunterladen → App schließt sich → neue Version startet
function runUpdate(u, bar) {
  const t = $('#updT', bar), s = $('#updS', bar), b = $('#updDl', bar);
  b.disabled = true; b.textContent = 'Lädt …'; $('#updX', bar).style.display = 'none';
  t.textContent = `Version ${u.latest} wird geladen …`;
  window.fzDesktop.onUpdateProgress(p => {
    if (p.stage === 'download') { b.textContent = `${p.pct} %`; s.textContent = `${Math.round((u.asset?.size || 0) * p.pct / 100 / 1048576)} von ${Math.round((u.asset?.size || 0) / 1048576)} MB`; }
    if (p.stage === 'install') { t.textContent = 'Wird installiert …'; s.textContent = 'Die Finanzzentrale startet gleich von selbst neu.'; b.textContent = '✓'; }
  });
  window.fzDesktop.installUpdate().then(r => {
    if (r.ok) return;
    t.textContent = 'Update nicht möglich'; s.textContent = r.error || '';
    b.disabled = false; $('#updX', bar).style.display = '';
    if (r.manual) { b.textContent = 'Manuell laden'; b.onclick = () => window.fzDesktop.openExternal(r.manual); }
    else { b.textContent = 'Erneut versuchen'; b.onclick = () => runUpdate(u, bar); }
  });
}
// Geräte-Abgleich: Kam ein neuer Stand vom anderen Gerät, Ansicht neu laden (nicht, während ein Fenster offen ist)
let syncSeen, syncTimer;
function watchDevSync() {
  clearInterval(syncTimer);
  syncTimer = setInterval(async () => {
    if (document.hidden) return;
    const r = await fetch('/api/devsync').then(x => (x.ok ? x.json() : null)).catch(() => null);
    if (!r?.enabled) return;
    if (syncSeen === undefined) { syncSeen = r.pulled_at; return; }
    if (r.pulled_at === syncSeen) return;
    if ($('#modal-root').children.length || /^(scanner|einstellungen)/.test(location.hash.replace(/^#\/?/, ''))) return;
    syncSeen = r.pulled_at;
    toast(r.conflict ? 'Neuer Stand vom anderen Gerät übernommen – siehe Einstellungen' : 'Neuer Stand vom anderen Gerät übernommen', 4000);
    router();
  }, 15e3);
}
async function boot() {
  const st = await api('/api/auth/status');
  if (!st.loggedIn) return renderLogin();
  checkUpdateBanner();
  watchDevSync();
  // Auf dem Handy direkt zum Scanner, wenn kein Ziel gewählt
  if (!location.hash && matchMedia('(max-width: 600px)').matches) location.hash = '#/scanner';
  router();
}
boot();
