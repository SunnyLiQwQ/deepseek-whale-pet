// Shared "quit the pet?" confirmation dialog, used by the tray menu 退出 item and
// the pet's hover-sidebar ✕ button. (The settings window asks for confirmation in
// its own renderer before calling settings:quit.)
const QUIT_DIALOG = {
  type: 'question',
  buttons: ['确定', '取消'],
  defaultId: 1,   // 取消 is the default so Enter / Esc never quits by accident
  cancelId: 1,
  title: '退出桌宠',
  message: '是否退出桌宠？',
  detail: '退出后桌宠将不再显示。'
};

/**
 * Show the quit confirmation. Resolves true only when the user picks 确定.
 * `dialog` is Electron's dialog module (injected so this is testable).
 */
async function confirmQuit(dialog, parent) {
  try {
    const r = parent && typeof parent.isDestroyed === 'function' && !parent.isDestroyed()
      ? await dialog.showMessageBox(parent, QUIT_DIALOG)
      : await dialog.showMessageBox(QUIT_DIALOG);
    return !!(r && r.response === 0);
  } catch (err) {
    console.warn('[quit-confirm]', err && err.message);
    return false;
  }
}

module.exports = { confirmQuit, QUIT_DIALOG };
