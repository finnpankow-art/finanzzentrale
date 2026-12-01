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
  win.once('ready-to-show', () => win.show());
  // Externe Links (Kündigungsseiten, Downloads …) im normalen Browser öffnen
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(base)) return { action: 'allow' };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(base)) { e.preventDefault(); shell.openExternal(url); } });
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

// ---- Touch ID (MacBooks mit Fingerabdrucksensor) ----
ipcMain.handle('touchid:available', () => process.platform === 'darwin' && systemPreferences.canPromptTouchID());
ipcMain.handle('touchid:unlock', async () => {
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
  const r = await dialog.showOpenDialog(win, { title: title || 'Ordner wählen', properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('open:external', (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('app:version', () => app.getVersion());

// ---- Updates über GitHub Releases ----
// Neue Version veröffentlichen: Installer bauen und als GitHub-Release mit Tag "v1.2.0" hochladen.
// Die App prüft beim Start und zeigt „Update verfügbar“ mit Download-Link für das passende System.
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
ipcMain.handle('update:check', async () => {
  const repo = pkg.updateRepo;
  if (!repo || repo.includes('BENUTZERNAME')) return { configured: false, current: app.getVersion() };
  try {
    const r = await net.fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'Finanzzentrale-Updater' } });
    if (!r.ok) return { configured: true, error: `GitHub antwortet ${r.status}`, current: app.getVersion() };
    const rel = await r.json();
    const latest = String(rel.tag_name || '').replace(/^v/, '');
    const assets = rel.assets || [];
    const pick = process.platform === 'win32' ? assets.find(a => /\.exe$/i.test(a.name))
      : assets.find(a => /\.dmg$/i.test(a.name) && a.name.includes(process.arch)) || assets.find(a => /\.dmg$/i.test(a.name));
    return { configured: true, current: app.getVersion(), latest, available: newer(latest, app.getVersion()), url: pick?.browser_download_url || rel.html_url, notes: rel.body || '' };
  } catch (e) { return { configured: true, error: 'Keine Verbindung zu GitHub', current: app.getVersion() }; }
});

app.whenReady().then(async () => {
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
