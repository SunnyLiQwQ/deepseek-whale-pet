// Native Windows helpers (koffi): cursor position, z-order pinning, click-through, mouse state.
// All exports are safe no-ops on other platforms.
const IS_WIN = process.platform === 'win32';

let api = null;
function native() {
  if (!IS_WIN) return null;
  if (api) return api;
  try {
    const koffi = require('koffi');
    const user32 = koffi.load('user32.dll');
    const POINT = koffi.struct('POINT', { x: 'long', y: 'long' });
    api = {
      GetCursorPos: user32.func('bool __stdcall GetCursorPos(_Out_ POINT* p)'),
      GetAsyncKeyState: user32.func('short __stdcall GetAsyncKeyState(int vKey)'),
      SetWindowPos: user32.func('bool __stdcall SetWindowPos(void* hwnd, void* after, int x, int y, int cx, int cy, uint flags)'),
      GetWindowLongW: user32.func('long __stdcall GetWindowLongW(void* hwnd, int idx)'),
      SetWindowLongW: user32.func('long __stdcall SetWindowLongW(void* hwnd, int idx, long val)')
    };
  } catch (err) {
    console.warn('[win32] native helpers disabled:', err.message);
    api = null;
  }
  return api;
}

function hwndOf(win) {
  try {
    const buf = win.getNativeWindowHandle();
    return buf.length >= 8 ? buf.readBigUInt64LE(0) : buf.readUInt32LE(0);
  } catch { return 0n; }
}

function getCursor() {
  const f = native(); if (!f) return null;
  const p = { x: 0, y: 0 };
  try { return f.GetCursorPos(p) ? { x: p.x, y: p.y } : null; } catch { return null; }
}

function isLeftButtonDown() {
  const f = native(); if (!f) return false;
  try { return (f.GetAsyncKeyState(0x01) & 0x8000) !== 0; } catch { return false; }
}

// 'top'   -> HWND_TOPMOST    (always above normal windows)
// 'normal'-> HWND_NOTOPMOST  (regular stacking)
// 'bottom'-> HWND_BOTTOM     (pinned at the very bottom of the z-order)
// These are special HWND values passed as pointer-sized values.
const HWND_BOTTOM = 1n;
const HWND_TOPMOST = 0xFFFFFFFFFFFFFFFFn;   // (HWND)-1
const HWND_NOTOPMOST = 0xFFFFFFFFFFFFFFFEn; // (HWND)-2
const SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOACTIVATE = 0x10, SWP_NOOWNERZORDER = 0x200;

function setNativeZOrder(win, level) {
  const f = native(); if (!f || !win) return false;
  const hwnd = hwndOf(win);
  const after = level === 'top' ? HWND_TOPMOST : level === 'bottom' ? HWND_BOTTOM : HWND_NOTOPMOST;
  try {
    // For "bottom" we must NOT pass SWP_NOOWNERZORDER — that flag keeps the owner's
    // z-order unchanged and makes HWND_BOTTOM a no-op.
    const flags = level === 'bottom'
      ? SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE
      : SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_NOOWNERZORDER;
    const ok = f.SetWindowPos(hwnd, after, 0, 0, 0, 0, flags);
    return !!ok;
  } catch (err) {
    console.warn('[win32] setNativeZOrder failed:', err.message);
    return false;
  }
}

const GWL_EXSTYLE = -20;
const WS_EX_TRANSPARENT = 0x20;
const WS_EX_NOACTIVATE = 0x08000000;
const WS_EX_TOOLWINDOW = 0x80;

function modifyExStyle(win, add, remove) {
  const f = native(); if (!f || !win) return false;
  const hwnd = hwndOf(win);
  try {
    const ex = f.GetWindowLongW(hwnd, GWL_EXSTYLE);
    const next = (ex | add) & ~remove;
    if (next !== ex) f.SetWindowLongW(hwnd, GWL_EXSTYLE, next);
    return true;
  } catch { return false; }
}

const setClickThrough = (win, on) => modifyExStyle(win, on ? WS_EX_TRANSPARENT : 0, on ? 0 : WS_EX_TRANSPARENT);
const setNoActivate = (win) => modifyExStyle(win, WS_EX_NOACTIVATE, 0);
const setToolWindow = (win) => modifyExStyle(win, WS_EX_TOOLWINDOW, 0);

// Raise the window to the top of the *normal* z-order WITHOUT activating it.
// WS_EX_NOACTIVATE keeps the window from being activated on click, which also
// means clicking won't lift it above other windows; this restores that lift
// while still not stealing keyboard focus.
function bringToFront(win) {
  const f = native(); if (!f || !win) return false;
  const hwnd = hwndOf(win);
  try {
    // A plain SetWindowPos(HWND_TOP) can be ignored when another process holds the
    // foreground. Bounce through HWND_TOPMOST -> HWND_NOTOPMOST instead: HWND_TOPMOST
    // only changes the z-order band (no activation/foreground permission required),
    // so it reliably lands above the foreground window, and the second call drops the
    // window back into the normal band (above all non-topmost windows) without focus.
    const flags = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
    f.SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, flags);
    return !!f.SetWindowPos(hwnd, HWND_NOTOPMOST, 0, 0, 0, 0, flags);
  } catch { return false; }
}

module.exports = { IS_WIN, getCursor, isLeftButtonDown, setNativeZOrder, setClickThrough, setNoActivate, setToolWindow, bringToFront, hwndOf };
