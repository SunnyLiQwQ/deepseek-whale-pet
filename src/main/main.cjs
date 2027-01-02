// Main process: Deepseek Whale Pet desktop pet.
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, dialog, shell, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const layout = require('./layout.cjs');
const win32 = require('./win32.cjs');
const { getStore } = require('./store-access.cjs');
const { registerScheme, serveApp } = require('./protocol.cjs');
const { THEMES, THEME_STYLES, enforceVisibilityPatch, applyPerformancePatch, effectivePerformance, stripPerfPatch } = require('../shared/settings.cjs');
const { validateConfigSettings } = require('./settings-store.cjs');
const { checkForUpdate } = require('./update-check.cjs');
const { confirmQuit: askQuit } = require('./quit-confirm.cjs');

const APP_ID = 'com.deepseek.whale-pet';
const IS_DEV = process.argv.includes('--dev');
const APP_ROOT = path.join(__dirname, '..', '..');

app.setAppUserModelId(APP_ID);
registerScheme();

let petWin = null;
let settingsWin = null;
let tray = null;
let traySupported = false; // whether the tray icon can actually be created/displayed
let cursorTimer = null;
let lastCursor = { x: 0, y: 0 };
let movingUntil = 0;
let lastSentBounds = null;
let quitting = false;
let dragBase = null;
let petReady = false; // true once the pet window has fired ready-to-show
let cursorPollMs = 16; // active cursor polling interval; kept in sync with effective settings
// True while the pet renderer is loading/swapping textures for a performance change.
// Performance settings are locked during that time so reloads can never overlap.
let perfLoading = false;
let perfLoadingGuard = null;
const PERF_LOAD_GUARD_MS = 60000;

function setPerfLoading(loading) {
  const next = !!loading;
  if (perfLoadingGuard) { clearTimeout(perfLoadingGuard); perfLoadingGuard = null; }
  if (next) {
    // Safety net: if the renderer dies or never reports completion, unlock anyway.
    perfLoadingGuard = setTimeout(() => {
      perfLoadingGuard = null;
      if (perfLoading) { console.warn('[perf] texture load timeout — unlocking settings'); setPerfLoading(false); }
    }, PERF_LOAD_GUARD_MS);
  }
  if (perfLoading === next) return;
  perfLoading = next;
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('perf:loading', perfLoading);
  if (tray && !tray.isDestroyed()) tray.setContextMenu(buildTrayMenu());
}

// Cursor polling is adaptive: the configured interval while the cursor is moving and a
// slower interval when it is still (enough to notice the next movement). Nothing is
// sent to the renderer unless the cursor or the window actually moved.

// Fail fast when Electron cannot write to its userData directory. This happens
// when the project was extracted into a Low-integrity folder (e.g. an AI-agent
// sandbox workspace): the process inherits Low integrity, cannot create
// Chromium's files under %APPDATA%, and crashes later with 0x80000003 (a silent
// "double-click does nothing"). Detect it here and give a clear instruction
// instead of a silent crash.
function ensureUserDataWritable() {
  try {
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true });
    const probe = path.join(dir, '.write-probe');
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return true;
  } catch {
    return false;
  }
}

if (!ensureUserDataWritable()) {
  dialog.showErrorBox(
    'Deepseek Whale Pet 无法启动',
    '无法写入应用数据目录（%APPDATA%\\deepseek-whale-pet）。\n\n' +
    '这通常是因为项目被放在了“低完整性”目录里（例如 AI 助手的沙箱工作区），' +
    '导致 Electron 以低权限运行。\n\n' +
    '请把项目移动到普通目录（如 D:\\apps\\deepseek-whale-pet），\n' +
    '或在项目目录执行：icacls . /setintegritylevel "(OI)(CI)M" /C /Q\n\n' +
    '修复后重新双击 start.bat 启动。'
  );
  app.exit(1);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    // Launching the app again restores a hidden pet (also the recovery path when
    // the tray icon is disabled). Otherwise just re-assert the current z-order.
    if (!store.load().visible) { updateSettings({ visible: true }); return; }
    if (petWin && !petWin.isDestroyed()) { petWin.showInactive(); applyZOrder(store.load().zOrder); }
  });
}

const store = {
  load: () => getStore().load(),
  save: (patch) => getStore().save(patch),
  reset: () => getStore().reset()
};

// ----------------------------------------------------------------- windows
// Window icon (taskbar / Alt-Tab). Prefer the multi-size .ico on Windows; fall
// back to the generated PNG. Returns undefined before `prepare:model` has run,
// in which case Electron keeps its default icon.
function windowIcon() {
  const ico = path.join(APP_ROOT, 'assets', 'icon.ico');
  if (fs.existsSync(ico)) return ico;
  const png = path.join(APP_ROOT, 'assets', 'icon.png');
  if (fs.existsSync(png)) return png;
  return undefined;
}

function createPetWindow() {
  if (petWin && !petWin.isDestroyed()) return petWin;
  const s = store.load();
  const b = layout.computeBounds(screen.getPrimaryDisplay().workArea, s.position, s.scale);
  const win = new BrowserWindow({
    ...b,
    frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, movable: true, maximizable: false, minimizable: false,
    fullscreenable: false, skipTaskbar: true, hasShadow: false, focusable: true,
    show: false, roundedCorners: false, thickFrame: false, title: 'Deepseek Whale Pet', icon: windowIcon(),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'pet-preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: false,
      backgroundThrottling: false, spellcheck: false
    }
  });
  petWin = win;
  petReady = false;
  win.setMenu(null);
  if (win32.IS_WIN) { win32.setNoActivate(win); win32.setToolWindow(win); }
  // NO setIgnoreMouseEvents here — instead the window SHAPE is trimmed to the character
  // (and sidebar) so transparent regions are not part of the window and clicks pass
  // through naturally. The renderer reports the opaque mask and we setShape() it.
  win.loadURL('pet://app/dist/pet/index.html');
  win.once('ready-to-show', () => {
    if (win.isDestroyed()) return;
    const cur = store.load();
    // Hidden while the page was still loading: never show it, just release it.
    if (!cur.visible) { destroyPetWindow(); return; }
    petReady = true;
    applyOpacity(cur.opacity);
    win.showInactive();
    applyZOrder(cur.zOrder);
    applyPassthrough(cur.passthrough);
    startCursorLoop();
    sendCursor(true);
    console.log('[pet] window shown');
  });
  win.on('closed', () => {
    // Only clear state when this is still the active window (a quick hide/show may
    // already have created its replacement).
    if (petWin === win) { petWin = null; petReady = false; dragBase = null; stopCursorLoop(); }
  });
  return win;
}

// Hide means DESTROY, not hide(): the pet renderer runs with backgroundThrottling
// off, so a hidden BrowserWindow keeps its Pixi ticker, shape-refresh interval and
// cursor IPC alive and holds its textures. Destroying the window lets Chromium exit
// the renderer process and free the GPU textures, so a hidden pet costs almost
// nothing. Showing again recreates the window and reloads the model.
function destroyPetWindow() {
  const win = petWin;
  petWin = null;
  petReady = false;
  dragBase = null;
  lastSentBounds = null;
  stopCursorLoop();
  setPerfLoading(false);
  if (win && !win.isDestroyed()) {
    win.destroy();
    console.log('[pet] window hidden — renderer released');
  }
}

function applyZOrder(zOrder) {
  if (!petWin || petWin.isDestroyed()) return;
  const level = zOrder === 2 ? 'top' : zOrder === 0 ? 'bottom' : 'normal';
  petWin.setAlwaysOnTop(zOrder === 2, 'screen-saver');
  if (win32.IS_WIN) win32.setNativeZOrder(petWin, level);
}

function applyGeometry(s) {
  if (!petWin || petWin.isDestroyed()) return;
  petWin.setBounds(layout.computeBounds(screen.getPrimaryDisplay().workArea, s.position, s.scale));
  // A window move under a still cursor changes the cursor's window-relative position.
  sendCursor(false);
}

// Window opacity (0.1..1). Electron's setOpacity expects 0..1.
function applyOpacity(opacity) {
  if (!petWin || petWin.isDestroyed()) return;
  try {
    const v = Math.min(1, Math.max(0.1, Number(opacity) || 1));
    if (petWin.getOpacity() !== v) petWin.setOpacity(v);
  } catch (err) { console.warn('[opacity]', err.message); }
}

// Show/hide the pet window. Kept in sync with the tray menu and the settings toggle.
function applyVisible(visible) {
  if (visible) {
    if (!petWin || petWin.isDestroyed()) { createPetWindow(); return; }
    if (petReady && !petWin.isVisible()) petWin.showInactive();
  } else {
    destroyPetWindow();
  }
}

function applyAutostart(enabled) {
  if (!win32.IS_WIN) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: !!enabled, path: process.execPath,
      args: app.isPackaged ? [] : [APP_ROOT]
    });
  } catch (err) { console.warn('[autostart]', err.message); }
}

function broadcast(channel, payload) {
  if (petWin && !petWin.isDestroyed()) petWin.webContents.send(channel, payload);
  if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send(channel, payload);
}

function updateSettings(patch) {
  const prev = store.load();
  // While textures are loading, ignore performance changes (settings page, tray,
  // sidebar and imports all go through here). Other unrelated settings still apply.
  if (perfLoading) {
    const filtered = stripPerfPatch(patch);
    if (Object.keys(filtered).length === 0) return prev;
    patch = filtered;
  }
  // Keep the pet recoverable: hiding the pet/tray or enabling stealth forces a
  // consistent combination of visible / showTray / passthrough (see the helper).
  patch = enforceVisibilityPatch(patch, prev);
  // Performance options: toggling 低占用模式 applies/restores the preset; editing an
  // individual option re-derives lowPower so tray/sidebar stay in sync.
  patch = applyPerformancePatch(patch, prev);
  // Passthrough needs a usable tray (it's the only way to recover from click-through
  // mode). If the tray can't be created, reject the passthrough change so the user is
  // never locked out.
  if (patch && patch.passthrough === true && !prev.passthrough && !createTray()) {
    const p = { ...patch };
    delete p.passthrough;
    patch = p;
  }
  const prevPerf = effectivePerformance(prev);
  const next = store.save(patch);
  const nextPerf = effectivePerformance(next);
  // A texture-size change makes the pet renderer reload its textures. Lock the
  // performance settings from this moment until the renderer reports completion.
  if (prevPerf.textureSize !== nextPerf.textureSize && petWin && !petWin.isDestroyed() && petReady) {
    setPerfLoading(true);
  }
  cursorPollMs = effectivePerformance(next).cursorPollMs;
  if (next.zOrder !== prev.zOrder) applyZOrder(next.zOrder);
  if (next.scale !== prev.scale || next.position.x !== prev.position.x || next.position.y !== prev.position.y) applyGeometry(next);
  if (next.opacity !== prev.opacity) applyOpacity(next.opacity);
  if (next.visible !== prev.visible) applyVisible(next.visible);
  if (next.autostart !== prev.autostart) applyAutostart(next.autostart);
  if (next.showTray !== prev.showTray || next.passthrough !== prev.passthrough) applyTray();
  if (next.passthrough !== prev.passthrough) applyPassthrough(next.passthrough);
  // Rebuild the tray menu so checkboxes/radio items reflect the current settings.
  if (next.locked !== prev.locked || next.visible !== prev.visible || next.zOrder !== prev.zOrder || next.passthrough !== prev.passthrough || next.lowPower !== prev.lowPower || next.perfEnabled !== prev.perfEnabled) {
    if (tray && !tray.isDestroyed()) tray.setContextMenu(buildTrayMenu());
  }
  broadcast('settings:changed', next);
  return next;
}

// In passthrough mode the pet window ignores ALL mouse input (and forwards clicks to
// whatever is behind it). `forward: true` keeps cursor-move events flowing to the
// renderer (so the pet can still watch the cursor) while clicks pass through.
function applyPassthrough(enabled) {
  if (!petWin || petWin.isDestroyed()) return;
  // Stealth requires a usable tray (the only way back to normal clicks). Never enter
  // click-through mode when the tray could not be created.
  if (enabled && !traySupported) return;
  try {
    petWin.setIgnoreMouseEvents(!!enabled, { forward: true });
    // toggling ignore-mouse can disturb the window's z-order (especially "bottom").
    // Re-apply the current z-order after the toggle so the level sticks.
    applyZOrder(store.load().zOrder);
  } catch (err) { console.warn('[passthrough]', err.message); }
}

function openSettings(tab) {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show(); settingsWin.focus();
    settingsWin.webContents.send('settings:set-tab', tab || 'general');
    return;
  }
  settingsWin = new BrowserWindow({
    width: 700, height: 740, minWidth: 560, minHeight: 560,
    frame: false, backgroundColor: '#f5f6f9', show: false, icon: windowIcon(), title: 'Deepseek Whale Pet v' + app.getVersion() + ' · 设置',
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'settings-preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: false
    }
  });
  settingsWin.setMenu(null);
  settingsWin.loadURL('pet://app/dist/settings/index.html');
  settingsWin.once('ready-to-show', () => {
    settingsWin.show(); settingsWin.focus();
    settingsWin.webContents.send('settings:init', { settings: store.load(), themes: THEMES, themeStyles: THEME_STYLES, tab: tab || 'general', version: app.getVersion(), traySupported, perfLoading });
  });
  // Destroy (not hide) on close: a hidden settings window keeps its renderer process
  // alive, which would defeat the memory savings when the pet is hidden as well.
  // Reopening recreates the window from the local page, which is fast.
  settingsWin.on('closed', () => { settingsWin = null; });
}

// ----------------------------------------------------------------- cursor
function sendCursor(force = false) {
  if (!petWin || petWin.isDestroyed()) return;
  const c = screen.getCursorScreenPoint();
  const now = Date.now();
  const moved = Math.hypot(c.x - lastCursor.x, c.y - lastCursor.y) >= 2;
  if (moved) { lastCursor = c; movingUntil = now + 600; }
  const b = petWin.getBounds();
  const boundsChanged = !lastSentBounds
    || b.x !== lastSentBounds.x || b.y !== lastSentBounds.y
    || b.width !== lastSentBounds.width || b.height !== lastSentBounds.height;
  // Only send when the cursor or the window moved (or when forced). With neither
  // changing, the renderer already has the correct gaze/hover — no idle heartbeat.
  if (!force && !moved && !boundsChanged) return;
  lastSentBounds = b;
  petWin.webContents.send('cursor:update', {
    x: c.x, y: c.y, at: now,
    windowX: b.x, windowY: b.y, windowW: b.width, windowH: b.height,
    inside: c.x >= b.x && c.x <= b.x + b.width && c.y >= b.y && c.y <= b.y + b.height,
    nx: ((c.x - b.x) / b.width) * 2 - 1,
    ny: ((c.y - b.y) / b.height) * 2 - 1,
    moving: now < movingUntil
  });
}

function startCursorLoop() {
  if (cursorTimer) return;
  cursorTimer = setTimeout(cursorTick, cursorPollMs);
}

function cursorTick() {
  cursorTimer = null;
  if (!petWin || petWin.isDestroyed()) return;
  sendCursor(false);
  // Idle polling is slower (but never slower than ~150ms) so a still cursor costs
  // almost nothing while the first movement is still noticed quickly.
  const idleMs = Math.max(150, cursorPollMs * 3);
  cursorTimer = setTimeout(cursorTick, Date.now() < movingUntil ? cursorPollMs : idleMs);
}

function stopCursorLoop() {
  if (cursorTimer) { clearTimeout(cursorTimer); cursorTimer = null; }
}

// ----------------------------------------------------------------- drag
// Raise the window when the user clicks it at "normal" level. WS_EX_NOACTIVATE
// keeps the pet from stealing focus, but it also stops a click from lifting the
// window above the windows covering it — so we lift explicitly on pointer-down.
function bringToFront() {
  if (!petWin || petWin.isDestroyed()) return;
  if (store.load().zOrder !== 1) return; // "top" is already above; "bottom" stays pinned
  win32.bringToFront(petWin);
}

// The renderer reports pointer deltas directly (robust: no reliance on the OS cursor
// position or GetAsyncKeyState, both of which are unreliable under some Windows
// sessions / remote-desktop). Each delta moves the window by that amount.
function startDrag() {
  if (!petWin || store.load().locked) return;
  dragBase = petWin.getBounds();
}

function dragBy(dx, dy) {
  // dx/dy is the ABSOLUTE screen-space delta since pointerdown. Move the window to
  // dragBase + delta (no feedback oscillation, since the base is fixed at down-time).
  if (!petWin || petWin.isDestroyed() || store.load().locked || !dragBase) return;
  petWin.setBounds({
    x: Math.round(dragBase.x + dx),
    y: Math.round(dragBase.y + dy),
    width: dragBase.width,
    height: dragBase.height
  });
  sendCursor(false);
}

function stopDrag(persist = true) {
  dragBase = null;
  if (!persist || !petWin || petWin.isDestroyed()) return;
  const b = petWin.getBounds();
  const wa = screen.getDisplayNearestPoint({ x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) }).workArea;
  updateSettings({ position: layout.capturePosition(b, wa) });
}

// ----------------------------------------------------------------- tray
// Ask before quitting (used by the tray menu 退出 and the pet sidebar ✕ button).
// The settings window has its own confirm step in the renderer before it calls
// settings:quit, so that path does not go through here again.
async function confirmQuit(parent) {
  return askQuit(dialog, parent);
}

// A 1x1 invisible owner window at the centre of the primary screen. Windows
// centres an owned dialog on its owner, so parenting the quit dialog to this
// helper places it in the middle of the screen (instead of over the pet window)
// while keeping the parented look (no stray title-bar icon).
async function confirmQuitCentered() {
  const wa = screen.getPrimaryDisplay().workArea;
  const owner = new BrowserWindow({
    width: 1, height: 1,
    x: Math.round(wa.x + wa.width / 2), y: Math.round(wa.y + wa.height / 2),
    frame: false, transparent: true, show: false, skipTaskbar: true, focusable: false,
    resizable: false, movable: false, minimizable: false, maximizable: false, hasShadow: false, title: ''
  });
  try {
    await new Promise((r) => setTimeout(r, 120));
    return await confirmQuit(owner);
  } finally {
    if (owner && !owner.isDestroyed()) owner.destroy();
  }
}

function quitNow() {
  quitting = true;
  app.quit();
}

function buildTrayMenu() {
  const s = store.load();
  return Menu.buildFromTemplate([
    { label: '设置', click: () => openSettings('general') },
    { type: 'separator' },
    { label: s.visible ? '隐藏窗口' : '显示窗口', enabled: !(s.visible && s.passthrough), click: () => updateSettings({ visible: !store.load().visible }) },
    { label: '锁定窗口', type: 'checkbox', checked: s.locked, click: (item) => updateSettings({ locked: item.checked }) },
    { label: '隐身模式', type: 'checkbox', checked: s.passthrough, click: (item) => updateSettings({ passthrough: item.checked }) },
    // 性能优化: master switch, same setting as 设置 → 性能优化 → 开启性能优化. Toggling
    // broadcasts settings:changed so the pet applies/restores its performance options.
    // Disabled while textures are loading.
    { label: '性能优化', type: 'checkbox', checked: !!s.perfEnabled, enabled: !perfLoading, click: (item) => updateSettings({ perfEnabled: item.checked }) },
    {
      label: '窗口层级',
      submenu: [
        { label: '最顶部', type: 'radio', checked: s.zOrder === 2, click: () => updateSettings({ zOrder: 2 }) },
        { label: '普通层级', type: 'radio', checked: s.zOrder === 1, click: () => updateSettings({ zOrder: 1 }) },
        { label: '最底部', type: 'radio', checked: s.zOrder === 0, click: () => updateSettings({ zOrder: 0 }) }
      ]
    },
    { type: 'separator' },
    // Centred on screen via a helper owner window (same look as the settings dialog).
    { label: '退出', click: async () => { if (await confirmQuitCentered()) quitNow(); } }
  ]);
}

function createTray() {
  if (tray && !tray.isDestroyed()) { traySupported = true; return true; }
  const icon = loadTrayIcon();
  if (icon.isEmpty()) {
    traySupported = false;
    console.warn('[tray] icon is empty — 隐身模式不可用');
    return false;
  }
  try {
    tray = new Tray(icon);
    tray.setToolTip('Deepseek Whale Pet');
    tray.setContextMenu(buildTrayMenu());
    tray.on('double-click', () => openSettings('general'));
    traySupported = true;
    console.log('[tray] created');
    return true;
  } catch (err) {
    traySupported = false;
    console.warn('[tray] unavailable:', err.message);
    console.warn('[tray] 系统托盘无法创建（沙箱/非交互环境）——隐身模式不可用。请双击 start.bat 正常启动。');
    return false;
  }
}

// Load the tray icon. Reports clearly when the model-generated icon.png is
// missing or cannot be decoded, instead of silently producing a blank icon.
function loadTrayIcon() {
  const iconPath = path.join(APP_ROOT, 'assets', 'icon.png');
  if (fs.existsSync(iconPath)) {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) return img.resize({ width: 32, height: 32 });
    console.warn('[tray] assets/icon.png could not be decoded — tray icon will be blank. Run `npm run prepare:model` to regenerate it.');
  } else {
    console.warn('[tray] assets/icon.png missing — run `npm run prepare:model` to generate it.');
  }
  return nativeImage.createEmpty();
}

function destroyTray() {
  if (tray && !tray.isDestroyed()) { tray.destroy(); }
  tray = null;
}

function applyTray() {
  const s = store.load();
  if (s.showTray || s.passthrough) createTray();
  else destroyTray();
}

// ----------------------------------------------------------------- ipc
function registerIpc() {
  ipcMain.handle('pet:get-bootstrap', () => ({ settings: store.load(), themes: THEMES, isDev: IS_DEV, platform: process.platform }));
  ipcMain.handle('pet:open-settings', (_e, tab) => { openSettings(tab); return true; });
  ipcMain.handle('pet:update-settings', (_e, patch) => updateSettings(patch));
  ipcMain.handle('pet:reset-position', () => updateSettings({ position: { x: 1, y: 1 } }));
  ipcMain.handle('pet:set-locked', (_e, locked) => updateSettings({ locked: !!locked }));
  ipcMain.handle('pet:quit', async () => { if (await confirmQuitCentered()) quitNow(); return true; });
  ipcMain.on('pet:drag-start', () => { bringToFront(); startDrag(); });
  ipcMain.on('pet:perf-loading', (e, loading) => {
    if (petWin && !petWin.isDestroyed() && e.sender === petWin.webContents) setPerfLoading(!!loading);
  });
  ipcMain.on('pet:drag-by', (_e, dx, dy) => dragBy(Number(dx) || 0, Number(dy) || 0));
  ipcMain.on('pet:drag-end', () => stopDrag(true));
  ipcMain.on('pet:set-shape', (_e, rects) => {
    // rects are already in DIP (CSS pixels, 1:1 with the renderer's resolution-1 canvas).
    // Electron's setShape also expects DIP, so pass them through unchanged.
    if (!petWin || petWin.isDestroyed()) return;
    try {
      if (!rects || !rects.length) {
        // Fall back to a full-window shape (a single rect covering the window).
        const b = petWin.getBounds();
        petWin.setShape([{ x: 0, y: 0, width: b.width, height: b.height }]);
        return;
      }
      petWin.setShape(rects.map((r) => ({ x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) })));
    } catch (err) {
      console.warn('[set-shape]', err.message);
    }
  });

  ipcMain.handle('settings:get', () => store.load());
  ipcMain.handle('settings:update', (_e, patch) => updateSettings(patch));
  ipcMain.handle('settings:reset', () => {
    if (perfLoading) return store.load();
    const next = store.reset();
    cursorPollMs = effectivePerformance(next).cursorPollMs;
    applyZOrder(next.zOrder); applyGeometry(next); applyAutostart(next.autostart); applyTray();
    applyOpacity(next.opacity); applyVisible(next.visible); applyPassthrough(next.passthrough);
    if (tray && !tray.isDestroyed()) tray.setContextMenu(buildTrayMenu());
    broadcast('settings:changed', next);
    return next;
  });
  ipcMain.handle('settings:close', () => { if (settingsWin && !settingsWin.isDestroyed()) settingsWin.close(); });
  ipcMain.handle('settings:minimize', () => { if (settingsWin && !settingsWin.isDestroyed()) settingsWin.minimize(); });
  ipcMain.handle('settings:quit', () => { quitting = true; app.quit(); });
  ipcMain.handle('settings:confirm', async (_e, opts) => {
    const win = settingsWin && !settingsWin.isDestroyed() ? settingsWin : (petWin && !petWin.isDestroyed() ? petWin : undefined);
    const cfg = {
      type: opts?.type || 'question',
      buttons: ['确定', '取消'],
      defaultId: 1,
      cancelId: 1,
      title: opts?.title || '确认',
      message: opts?.message || '',
      detail: opts?.detail || ''
    };
    if (win) {
      const r = await dialog.showMessageBox(win, cfg);
      return r.response === 0;
    }
    const r = await dialog.showMessageBox(cfg);
    return r.response === 0;
  });
  ipcMain.handle('settings:reset-position', () => {
    updateSettings({ position: { x: 1, y: 1 } });
    return true;
  });
  // Open the author / GitHub repo links from the 关于 page in the system browser.
  // Only an explicit allowlist of https URLs (plus this repo's release pages) is
  // accepted — never arbitrary input.
  const EXTERNAL_LINKS = new Set([
    'https://github.com/SunnyLiQwQ',
    'https://github.com/SunnyLiQwQ/deepseek-whale-pet'
  ]);
  function isAllowedExternal(url) {
    if (typeof url !== 'string') return false;
    if (EXTERNAL_LINKS.has(url)) return true;
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && u.hostname === 'github.com'
        && u.pathname.startsWith('/SunnyLiQwQ/deepseek-whale-pet/releases');
    } catch { return false; }
  }
  ipcMain.handle('settings:open-external', async (_e, url) => {
    if (!isAllowedExternal(url)) return { ok: false };
    try {
      await shell.openExternal(url);
      return { ok: true };
    } catch (err) {
      console.warn('[open-external]', err.message);
      return { ok: false };
    }
  });
  // Manual update check: only runs when the user clicks "检查更新" in settings.
  ipcMain.handle('settings:check-update', () => checkForUpdate((url, opts) => net.fetch(url, opts), { currentVersion: app.getVersion() }));
  ipcMain.handle('settings:export-config', async () => {
    if (perfLoading) return { ok: false, message: '正在加载贴图，请稍后再试' };
    const win = settingsWin && !settingsWin.isDestroyed() ? settingsWin : undefined;
    const r = await dialog.showSaveDialog(win, {
      title: '导出偏好配置',
      defaultPath: 'whale-pet-config.json',
      filters: [{ name: 'JSON 配置', extensions: ['json'] }]
    });
    if (r.canceled || !r.filePath) return { ok: false, canceled: true };
    try {
      fs.writeFileSync(r.filePath, JSON.stringify({ version: app.getVersion(), settings: store.load() }, null, 2), 'utf8');
      return { ok: true, path: r.filePath, version: app.getVersion() };
    } catch (err) {
      return { ok: false, message: '导出失败：' + err.message };
    }
  });
  ipcMain.handle('settings:import-config', async () => {
    if (perfLoading) return { ok: false, message: '正在加载贴图，请稍后再试' };
    const win = settingsWin && !settingsWin.isDestroyed() ? settingsWin : undefined;
    const r = await dialog.showOpenDialog(win, {
      title: '导入偏好配置',
      properties: ['openFile'],
      filters: [{ name: 'JSON 配置', extensions: ['json'] }]
    });
    if (r.canceled || !r.filePaths || !r.filePaths.length) return { ok: false, canceled: true };
    const filePath = r.filePaths[0];
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch (err) {
      return { ok: false, message: '无法解析 JSON：' + err.message };
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, message: '文件内容不是有效的配置对象' };
    }
    const settingsObj = parsed.settings;
    if (!settingsObj || typeof settingsObj !== 'object' || Array.isArray(settingsObj)) {
      return { ok: false, message: '缺少 settings 对象' };
    }
    const version = parsed.version != null ? String(parsed.version) : null;
    const { patch, errors } = validateConfigSettings(settingsObj);
    if (errors.length) {
      return { ok: false, errors, version };
    }
    const applied = Object.keys(patch);
    if (applied.length) updateSettings(patch);
    return { ok: true, applied, version };
  });
  ipcMain.on('settings:drag-start', startSettingsDrag);
  ipcMain.on('settings:drag-end', stopSettingsDrag);
}

let settingsDragTimer = null;
function startSettingsDrag() {
  if (!settingsWin || settingsDragTimer) return;
  const base = settingsWin.getBounds();
  const start = screen.getCursorScreenPoint();
  settingsDragTimer = setInterval(() => {
    if (!settingsWin || settingsWin.isDestroyed() || !win32.isLeftButtonDown()) { stopSettingsDrag(); return; }
    const c = screen.getCursorScreenPoint();
    settingsWin.setBounds({ ...base, x: Math.round(base.x + c.x - start.x), y: Math.round(base.y + c.y - start.y) });
  }, 16);
}
function stopSettingsDrag() { if (settingsDragTimer) { clearInterval(settingsDragTimer); settingsDragTimer = null; } }

// ----------------------------------------------------------------- boot
app.whenReady().then(() => {
  serveApp(APP_ROOT);
  registerIpc();
  cursorPollMs = effectivePerformance(store.load()).cursorPollMs;
  // A saved "hidden" state must not load the renderer at all: the pet window is
  // only created when it should actually be shown.
  if (store.load().visible) createPetWindow();
  applyTray();
  // Probe whether the tray can be created at all (for the 隐身模式 gate), even when
  // "显示托盘图标" is off; release the probe tray afterwards if it isn't wanted.
  if (!tray && createTray()) destroyTray();
  // A saved stealth state is invalid when no tray exists: without one the pet would
  // be click-through and could never be recovered. Turn stealth off in that case.
  if (!traySupported && store.load().passthrough) updateSettings({ passthrough: false });
  applyAutostart(store.load().autostart);
});

app.on('window-all-closed', (e) => { if (!quitting) e.preventDefault?.(); });
app.on('before-quit', () => {
  quitting = true;
  if (cursorTimer) clearInterval(cursorTimer);
  if (perfLoadingGuard) { clearTimeout(perfLoadingGuard); perfLoadingGuard = null; }
  if (settingsDragTimer) clearInterval(settingsDragTimer);
  if (tray) tray.destroy();
});
