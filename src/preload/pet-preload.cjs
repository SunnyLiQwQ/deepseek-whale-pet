// Preload: exposes the pet window IPC surface.
const { contextBridge, ipcRenderer } = require('electron');

const subscriptions = new Map();
function on(channel, handler) {
  const listener = (_e, payload) => handler(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('pet', {
  platform: process.platform,
  getBootstrap: () => ipcRenderer.invoke('pet:get-bootstrap'),
  openSettings: (tab) => ipcRenderer.invoke('pet:open-settings', tab),
  updateSettings: (patch) => ipcRenderer.invoke('pet:update-settings', patch),
  resetPosition: () => ipcRenderer.invoke('pet:reset-position'),
  setLocked: (locked) => ipcRenderer.invoke('pet:set-locked', locked),
  quit: () => ipcRenderer.invoke('pet:quit'),
  dragStart: () => ipcRenderer.send('pet:drag-start'),
  dragBy: (dx, dy) => ipcRenderer.send('pet:drag-by', dx, dy),
  dragEnd: () => ipcRenderer.send('pet:drag-end'),
  setShape: (rects) => ipcRenderer.send('pet:set-shape', rects),
  setPerfLoading: (loading) => ipcRenderer.send('pet:perf-loading', !!loading),
  onCursor: (handler) => on('cursor:update', handler),
  onSettings: (handler) => on('settings:changed', handler),
  onSetTab: (handler) => on('settings:set-tab', handler),
  onSidebarToggle: (handler) => on('pet:sidebar-visible', handler)
});
