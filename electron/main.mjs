// Finanzzentrale als Desktop-App (Windows .exe / macOS .dmg).
// Startet den lokalen Server im Hintergrund und zeigt die Oberfläche in einem eigenen Fenster.
// Wird das Fenster geschlossen, läuft die App in der Menüleiste/Taskleiste weiter, damit das Handy scannen kann.
import { app, BrowserWindow, Tray, Menu, shell, dialog, nativeImage, clipboard, ipcMain, systemPreferences, session, net } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
let win = null, tray = null, quitting = false, base = '', phoneUrl = '', server = null;

if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => showWindow());

// Eigene, nicht gespeicherte Sitzung fürs Fenster: Bei jedem Programmstart muss entsperrt werden
// (Passwort oder Touch ID). Das Handy bleibt davon unberührt.
const PARTITION = 'fz-fenster';
// Wurde die App gerade aktualisiert? (Mac: --nach-update, Windows: Datei-Merker,
// außerdem: Versionsnummer anders als beim letzten Start – greift auch bei Updates aus älteren Versionen)
const JUST_UPDATED = (() => {
  let hit = process.argv.includes('--nach-update');
  try {
    const ud = app.getPath('userData'); fs.mkdirSync(ud, { recursive: true });
    const f = path.join(ud, 'nach-update'); if (fs.existsSync(f)) { fs.rmSync(f); hit = true; }
    const vf = path.join(ud, 'letzte-version'), prev = fs.existsSync(vf) ? fs.readFileSync(vf, 'utf8').trim() : '';
    if (app.isPackaged && prev && prev !== app.getVersion()) hit = true;
    if (app.isPackaged) fs.writeFileSync(vf, app.getVersion());
    // Update-Protokoll gerade eben mit „ersetzt“ beendet → frisch aktualisiert
    const lf = path.join(app.getPath('logs'), 'update.log');
    if (process.platform === 'darwin' && fs.existsSync(lf) && Date.now() - fs.statSync(lf).mtimeMs < 120e3 && /ersetzt\s*(neu gestartet\s*)?$/.test(fs.readFileSync(lf, 'utf8').slice(-200))) hit = true;
  } catch { /* egal */ }
  return hit;
})();

function showWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 900, minHeight: 620,
    title: 'Finanzzentrale', backgroundColor: '#000000', show: false,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, partition: PARTITION, preload: path.join(__dirname, 'preload.cjs') },
  });
  win.setMenuBarVisibility(false);
  win.loadURL(base);
  win.once('ready-to-show', () => {
    win.show();
    if (JUST_UPDATED) { if (process.platform === 'darwin') app.focus({ steal: true }); win.moveTop(); win.focus(); }
  });
  // Externe Links (Kündigungsseiten, Downloads …) im normalen Browser öffnen – nur Webadressen, nie file:, smb: o. Ä.
  const own = url => url === base || url.startsWith(base.replace(/\/$/, '') + '/');
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (own(url)) return { action: 'allow' };
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!own(url)) { e.preventDefault(); if (/^https?:\/\//i.test(url)) shell.openExternal(url); } });
  win.on('close', e => {
    if (quitting) return;
    e.preventDefault(); win.hide();
    if (process.platform === 'win32' && !app.__hinted) {
      app.__hinted = true;
      tray?.displayBalloon?.({ title: 'Finanzzentrale läuft weiter', content: 'Für den Handy-Scanner bleibt die App im Hintergrund aktiv. Beenden über das Symbol in der Taskleiste.' });
    }
  });
  win.on('closed', () => { win = null; });
}

function createTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, '..', 'build', process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.png'));
  if (process.platform === 'darwin') img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip('Finanzzentrale');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Finanzzentrale öffnen', click: showWindow },
    { label: phoneUrl ? `Handy: ${phoneUrl}` : 'Kein WLAN gefunden', enabled: !!phoneUrl, click: () => clipboard.writeText(phoneUrl) },
    { type: 'separator' },
    { label: 'Beenden', click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on('click', showWindow);
}

// Desktop-Funktionen (Touch ID, Update, Ordnerwahl …) nur für Seiten der eigenen Oberfläche, nie für Belege o. Ä.
const fromApp = e => { try { const u = e.senderFrame?.url || ''; return !!base && (u === base || u.startsWith(base + '/')) && !u.startsWith(base + '/files/'); } catch { return false; } };
// ---- Touch ID (MacBooks mit Fingerabdrucksensor) ----
ipcMain.handle('touchid:available', () => process.platform === 'darwin' && systemPreferences.canPromptTouchID());
ipcMain.handle('touchid:unlock', async e => {
  if (!fromApp(e)) return { ok: false, error: 'Nicht erlaubt' };
  if (!(process.platform === 'darwin' && systemPreferences.canPromptTouchID())) return { ok: false, error: 'Touch ID nicht verfügbar' };
  if (!server.hasProfile()) return { ok: false, error: 'Bitte zuerst ein Profil anlegen' };
  try { await systemPreferences.promptTouchID('die Finanzzentrale zu entsperren'); }
  catch { return { ok: false, error: 'Abgebrochen' }; }
  const token = server.issueSession();
  await session.fromPartition(PARTITION).cookies.set({ url: base, name: 'fz', value: token, httpOnly: true, sameSite: 'lax' });
  return { ok: true };
});

// ---- Ordner wählen (Cloud-Ordner, Import) ----
ipcMain.handle('dialog:folder', async (e, title) => {
  if (!fromApp(e)) return null;
  const r = await dialog.showOpenDialog(win, { title: title || 'Ordner wählen', properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('open:external', (e, url) => { if (fromApp(e) && /^https:\/\//.test(String(url))) shell.openExternal(String(url)); });
ipcMain.handle('app:version', () => app.getVersion());
ipcMain.handle('app:justUpdated', () => JUST_UPDATED);

// ---- Updates über GitHub Releases ----
// Neue Version veröffentlichen: Installer bauen und als GitHub-Release mit Tag "v1.2.0" hochladen.
// Die App prüft beim Start und zeigt „Update verfügbar“ mit Download-Link für das passende System.
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
// Neueste Version bei GitHub abfragen (nur das eigene Repo aus package.json)
async function latestRelease() {
  const repo = pkg.updateRepo;
  if (!repo || repo.includes('BENUTZERNAME')) return { configured: false, current: app.getVersion() };
  try {
    const r = await net.fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Finanzzentrale-Updater' } });
    if (!r.ok) return { configured: true, error: `GitHub antwortet ${r.status}`, current: app.getVersion() };
    const rel = await r.json();
    const latest = String(rel.tag_name || '').replace(/^v/, '');
    const assets = rel.assets || [];
    const pick = process.platform === 'win32' ? assets.find(a => /\.exe$/i.test(a.name))
      : assets.find(a => /\.dmg$/i.test(a.name) && a.name.includes(`-${process.arch}.`)) || assets.find(a => /\.dmg$/i.test(a.name) && a.name.includes(process.arch));
    return { configured: true, current: app.getVersion(), latest, available: newer(latest, app.getVersion()), url: pick?.browser_download_url || rel.html_url,
      asset: pick ? { url: pick.browser_download_url, name: pick.name, size: pick.size } : null, page: rel.html_url, notes: rel.body || '',
      canInstall: !!pick && canSelfUpdate() };
  } catch (e) { return { configured: true, error: 'Keine Verbindung zu GitHub', current: app.getVersion() }; }
}
ipcMain.handle('update:check', () => latestRelease());

// ---- Selbst-Update: herunterladen, App ersetzen, neu starten ----
// Mac: Das Programm wird nach dem Beenden durch die neue Version aus dem DMG ersetzt (per kleinem Hilfsskript),
//      dann neu gestartet. (Das übliche Squirrel-Update bräuchte ein kostenpflichtiges Apple-Zertifikat.)
// Windows: Das Installationsprogramm läuft unsichtbar (/S) und startet die App danach wieder.
const macBundle = () => path.resolve(process.execPath, '..', '..', '..'); // …/Finanzzentrale.app
function canSelfUpdate() {
  if (!app.isPackaged) return false;
  if (process.platform === 'win32') return true;
  if (process.platform !== 'darwin') return false;
  const b = macBundle();
  if (!b.endsWith('.app') || b.includes('/AppTranslocation/') || b.startsWith('/Volumes/')) return false;
  try { fs.accessSync(path.dirname(b), fs.constants.W_OK); fs.accessSync(b, fs.constants.W_OK); return true; } catch { return false; }
}
let installing = false;
ipcMain.handle('update:install', async e => {
  if (!fromApp(e)) return { ok: false, error: 'Nicht erlaubt' };
  if (installing) return { ok: false, error: 'Update läuft bereits' };
  const u = await latestRelease();
  if (!u.available || !u.asset) return { ok: false, error: u.error || 'Kein Update gefunden' };
  if (!canSelfUpdate()) return { ok: false, error: 'Automatisches Ersetzen hier nicht möglich', manual: u.url };
  if (!String(u.asset.url).startsWith(`https://github.com/${pkg.updateRepo}/releases/download/`)) return { ok: false, error: 'Unerwartete Download-Adresse' };
  installing = true;
  const send = (k, v) => { try { e.sender.send('update:progress', { stage: k, ...v }); } catch { /* Fenster zu */ } };
  try {
    // 1) Herunterladen (mit Fortschritt)
    const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'fz-update-'));
    const file = path.join(dir, u.asset.name.replace(/[^\w.-]/g, '_'));
    const r = await net.fetch(u.asset.url, { headers: { 'User-Agent': 'Finanzzentrale-Updater' } });
    if (!r.ok || !r.body) throw new Error(`Download fehlgeschlagen (${r.status})`);
    const total = Number(r.headers.get('content-length')) || u.asset.size || 0;
    const out = fs.createWriteStream(file); let got = 0, lastPct = -1;
    const reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      got += value.length;
      if (!out.write(Buffer.from(value))) await new Promise(res => out.once('drain', res));
      const pct = total ? Math.floor(got / total * 100) : 0;
      if (pct !== lastPct) { lastPct = pct; send('download', { pct }); }
    }
    await new Promise((res, rej) => out.end(err => (err ? rej(err) : res())));
    if (u.asset.size && fs.statSync(file).size !== u.asset.size) throw new Error('Download unvollständig – bitte erneut versuchen.');
    send('install', {});

    // 2) Austausch vorbereiten und App beenden
    const { spawn } = await import('node:child_process');
    if (process.platform === 'darwin') {
      const script = path.join(dir, 'update.sh');
      fs.writeFileSync(script, `#!/bin/bash
# Finanzzentrale-Update: wartet, bis die App beendet ist, ersetzt sie und startet sie neu
APP="$1"; DMG="$2"; PID="$3"; LOG="$4"
exec >>"$LOG" 2>&1
echo "Update $(date): $APP <- $DMG"
for i in $(seq 1 120); do kill -0 "$PID" 2>/dev/null || break; sleep 0.5; done
MNT=$(mktemp -d /tmp/fz-mnt-XXXX)
if ! hdiutil attach -nobrowse -noautoopen -readonly -mountpoint "$MNT" "$DMG"; then echo "DMG nicht lesbar"; open "$APP"; exit 1; fi
SRC=$(ls -d "$MNT"/*.app 2>/dev/null | head -1)
if [ -z "$SRC" ]; then echo "Keine App im DMG"; hdiutil detach "$MNT" -quiet; open "$APP"; exit 1; fi
# Sicherheitsprüfungen: richtige App (Kennung) und intakte Signatur – sonst nichts anfassen
case "$APP" in *.app) ;; *) echo "Unerwarteter Pfad"; hdiutil detach "$MNT" -quiet; exit 1;; esac
NEWID=$(/usr/libexec/PlistBuddy -c "Print CFBundleIdentifier" "$SRC/Contents/Info.plist" 2>/dev/null)
if [ "$NEWID" != "de.finanzzentrale.app" ] || ! codesign --verify --deep "$SRC" 2>/dev/null; then
  echo "Update-Datei ungültig ($NEWID) – alte Version bleibt"; hdiutil detach "$MNT" -quiet; open "$APP"; exit 1
fi
rm -rf "$APP.alt"
if ! mv "$APP" "$APP.alt"; then
  echo "Alte Version ließ sich nicht verschieben – nichts verändert"; hdiutil detach "$MNT" -quiet; open "$APP"; exit 1
fi
if ditto "$SRC" "$APP"; then
  rm -rf "$APP.alt"; echo "ersetzt"
else
  echo "Kopieren fehlgeschlagen – alte Version wird zurückgelegt"; rm -rf "$APP"; mv "$APP.alt" "$APP"
fi
hdiutil detach "$MNT" -quiet || hdiutil detach "$MNT" -force -quiet
rmdir "$MNT" 2>/dev/null
xattr -dr com.apple.quarantine "$APP" 2>/dev/null
if [ -z "$FZ_NO_RELAUNCH" ]; then
  sleep 1
  for i in 1 2 3; do
    open "$APP" --args --nach-update && echo "neu gestartet" && break
    echo "Neustart Versuch $i fehlgeschlagen"; sleep 2
  done
  sleep 3; osascript -e 'tell application id "de.finanzzentrale.app" to activate' 2>/dev/null
fi
rm -f "$DMG"
`, { mode: 0o755 });
      spawn('/bin/bash', [script, macBundle(), file, String(process.pid), path.join(app.getPath('logs'), 'update.log')], { detached: true, stdio: 'ignore' }).unref();
    } else {
      const exe = process.execPath;
      try { fs.writeFileSync(path.join(app.getPath('userData'), 'nach-update'), '1'); } catch { /* egal */ }
      const cmd = `ping -n 3 127.0.0.1 >nul & "${file}" /S & start "" "${exe}"`;
      spawn('cmd.exe', ['/d', '/s', '/c', `"${cmd}"`], { detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true }).unref();
    }
    setTimeout(() => { quitting = true; app.quit(); }, 600);
    return { ok: true };
  } catch (err) {
    installing = false;
    return { ok: false, error: err.message, manual: u.url };
  }
});

app.whenReady().then(async () => {
  // Reste früherer Updates (heruntergeladene Installer) aus dem Temp-Ordner entfernen
  try {
    const tmp = app.getPath('temp');
    for (const d of fs.readdirSync(tmp)) if (/^fz-update-/.test(d)) fs.rmSync(path.join(tmp, d), { recursive: true, force: true });
  } catch { /* egal */ }
  try {
    server = await import('../server/index.js');
    let res;
    try { res = await server.startServer(4848); } catch (e) { if (e.code !== 'EADDRINUSE') throw e; res = await server.startServer(4849); }
    base = `http://localhost:${res.port}`;
    phoneUrl = res.urls[0] || '';
  } catch (e) {
    dialog.showErrorBox('Finanzzentrale konnte nicht starten', String(e?.stack || e));
    app.exit(1); return;
  }
  createTray();
  createWindow();
  app.on('activate', showWindow);
});
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', e => e.preventDefault?.());
