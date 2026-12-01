// Brücke zwischen App-Fenster und Desktop-Funktionen (nur im installierten Programm, nicht im Handy-Browser)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fzDesktop', {
  platform: process.platform,
  touchIdAvailable: () => ipcRenderer.invoke('touchid:available'),
  unlockWithTouchId: () => ipcRenderer.invoke('touchid:unlock'),
  pickFolder: title => ipcRenderer.invoke('dialog:folder', title),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateProgress: fn => ipcRenderer.on('update:progress', (_, p) => fn(p)),
  openExternal: url => ipcRenderer.invoke('open:external', url),
  version: () => ipcRenderer.invoke('app:version'),
  justUpdated: () => ipcRenderer.invoke('app:justUpdated'),
});
