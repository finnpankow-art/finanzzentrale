// Brücke zwischen App-Fenster und Desktop-Funktionen (nur im installierten Programm, nicht im Handy-Browser)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('fzDesktop', {
  platform: process.platform,
  touchIdAvailable: () => ipcRenderer.invoke('touchid:available'),
  unlockWithTouchId: () => ipcRenderer.invoke('touchid:unlock'),
  pickFolder: title => ipcRenderer.invoke('dialog:folder', title),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  openExternal: url => ipcRenderer.invoke('open:external', url),
  version: () => ipcRenderer.invoke('app:version'),
});
