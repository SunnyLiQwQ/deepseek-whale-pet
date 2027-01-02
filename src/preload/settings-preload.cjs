// Preload for the settings window.
const { contextBridge, ipcRenderer } = require('electron');

const on = (channel, handler) => {
  const listener = (_event, payload) => handler(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld('settingsApi', {
  init: (handler) => on('settings:init', handler),
  update: (patch) => ipcRenderer.invoke('settings:update', patch),
  reset: () => ipcRenderer.invoke('settings:reset'),
  close: () => ipcRenderer.invoke('settings:close'),
  minimize: () => ipcRenderer.invoke('settings:minimize'),
  quit: () => ipcRenderer.invoke('settings:quit'),
  confirm: (opts) => ipcRenderer.invoke('settings:confirm', opts),
  resetPosition: () => ipcRenderer.invoke('settings:reset-position'),
  exportConfig: () => ipcRenderer.invoke('settings:export-config'),
  importConfig: () => ipcRenderer.invoke('settings:import-config'),
  openExternal: (url) => ipcRenderer.invoke('settings:open-external', url),
  checkUpdate: () => ipcRenderer.invoke('settings:check-update'),
  onChanged: (handler) => on('settings:changed', handler),
  onPerfLoading: (handler) => on('perf:loading', handler),
  onSetTab: (handler) => on('settings:set-tab', handler),
  dragMove: () => { ipcRenderer.send('settings:drag-start'); },
  dragEnd: () => { ipcRenderer.send('settings:drag-end'); }
});
