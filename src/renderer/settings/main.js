// Settings window renderer.
const $ = (id) => document.getElementById(id);
let settings = null;
let themes = null;

// The idle actions the character can perform (order/ids must match IDLE_ACTIONS in
// src/shared/settings.cjs). Labels are duplicated here for the settings UI. The
// always-on resting "待机动作" is intentionally NOT listed here.
const IDLE_ACTIONS = [
  { id: '脱捕', label: '小表演' },
  { id: '举手', label: '举手' },
  { id: '狗尾草', label: '狗尾巴草' },
  { id: '竖手指', label: '竖手指' },
  { id: '黑框眼镜', label: '黑框眼镜' },
  { id: '钢盆', label: '钢盆' }
];

// Click-expression options (mirrors CLICK_EXPRESSIONS in src/shared/settings.cjs).
const CLICK_EXPRESSIONS = [
  { id: '脸红', label: '脸红' },
  { id: '爱心眼', label: '爱心眼' },
  { id: '＞＜', label: '眯眯眼' },
  { id: '圈圈眼', label: '圈圈眼' },
  { id: '屑屑眼', label: '屑屑眼' },
  { id: '流泪', label: '流泪' },
  { id: '黑脸', label: '黑脸' },
  { id: '加载', label: '宕机' }
];

// Map each control to its settings key.
const toggles = [
  ['visible', 'visible'],
  ['locked', 'locked'],
  ['sidebar', 'sidebarOnHover'],
  ['rightclick', 'rightClickSettings'],
  ['passthrough', 'passthrough'],
  ['look', 'lookAtCursor'],
  ['idle', 'idleMoves'],
  ['bubbles', 'bubbles'],
  ['tray', 'showTray'],
  ['autostart', 'autostart']
];
const sliders = [
  ['scale', 'scale', 0.45, 1.8, (v) => `${Math.round(v * 100)}%`],
  ['opacity', 'opacity', 0.1, 1, (v) => `${Math.round(v * 100)}%`],
  ['react', 'reactionLevel', 0, 1, (v) => `${Math.round(v * 100)}%`]
];

function buildActionChips() {
  const wrap = $('idle-actions');
  wrap.innerHTML = '';
  for (const a of IDLE_ACTIONS) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.action = a.id;
    chip.textContent = a.label;
    chip.addEventListener('click', () => {
      const cur = settings.idleActions || [];
      const next = cur.includes(a.id) ? cur.filter((x) => x !== a.id) : [...cur, a.id];
      update({ idleActions: next });
    });
    wrap.appendChild(chip);
  }
}

function buildClickChips() {
  const wrap = $('click-expressions');
  wrap.innerHTML = '';
  for (const a of CLICK_EXPRESSIONS) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.dataset.action = a.id;
    chip.textContent = a.label;
    chip.addEventListener('click', () => {
      const cur = settings.clickExpressions || [];
      const next = cur.includes(a.id) ? cur.filter((x) => x !== a.id) : [...cur, a.id];
      update({ clickExpressions: next });
    });
    wrap.appendChild(chip);
  }
}

function buildThemeSelect() {
  const sel = $('theme');
  sel.innerHTML = '';
  for (const [id, t] of Object.entries(themes || {})) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = t.label;
    sel.appendChild(opt);
  }
}

function applyTheme(themeId) {
  const t = themes && themes[themeId] && themes[themeId].settings;
  if (!t) return;
  const root = document.documentElement.style;
  const map = {
    bg: '--bg', panel: '--panel', panel2: '--panel2', border: '--border',
    text: '--text', muted: '--muted', accent: '--accent', accent2: '--accent2',
    danger: '--danger'
  };
  for (const [k, cssVar] of Object.entries(map)) {
    if (t[k] !== undefined) root.setProperty(cssVar, t[k]);
  }
  // specialized values used by specific rules
  root.setProperty('--accent-soft', t['accent-soft'] || '');
  root.setProperty('--danger-text', t['danger-text'] || '');
  root.setProperty('--toggle-off', t['toggle-off'] || '');
}

function render() {
  if (!settings) return;
  for (const [id, key] of toggles) $(id).checked = !!settings[key];
  for (const [id, key, , , fmt] of sliders) {
    $(id).value = settings[key];
    $(id + '-val').textContent = fmt(settings[key]);
  }
  const interval = $('idleInterval');
  interval.value = settings.idleIntervalSeconds ?? 20;
  // theme
  $('theme').value = settings.theme || 'white';
  applyTheme(settings.theme);
  // chips
  const selected = settings.idleActions || [];
  document.querySelectorAll('#idle-actions .chip').forEach((chip) => {
    chip.classList.toggle('on', selected.includes(chip.dataset.action));
  });
  const clickSelected = settings.clickExpressions || [];
  document.querySelectorAll('#click-expressions .chip').forEach((chip) => {
    chip.classList.toggle('on', clickSelected.includes(chip.dataset.action));
  });
  document.querySelectorAll('#zorder .zcard').forEach((c) => {
    c.classList.toggle('sel', Number(c.dataset.z) === settings.zOrder);
  });
}

async function update(patch) {
  settings = await window.settingsApi.update(patch);
  render();
}

function bind() {
  for (const [id, key] of toggles) {
    $(id).addEventListener('change', (e) => update({ [key]: e.target.checked }));
  }
  for (const [id, key] of sliders) {
    $(id).addEventListener('input', (e) => update({ [key]: Number(e.target.value) }));
  }
  $('idleInterval').addEventListener('change', (e) => {
    const v = Math.round(Number(e.target.value));
    if (!Number.isFinite(v)) return;
    const clamped = Math.min(60, Math.max(5, v));
    update({ idleIntervalSeconds: clamped });
  });
  $('theme').addEventListener('change', (e) => update({ theme: e.target.value }));
  document.querySelectorAll('#zorder .zcard').forEach((c) => {
    c.addEventListener('click', () => update({ zOrder: Number(c.dataset.z) }));
  });
  $('btn-reset-pos').addEventListener('click', () => {
    window.settingsApi.resetPosition();
  });
  $('btn-reset').addEventListener('click', async () => { settings = await window.settingsApi.reset(); render(); });
  $('btn-close').addEventListener('click', () => window.settingsApi.close());
  $('btn-min').addEventListener('click', () => window.settingsApi.minimize());
  $('btn-quit').addEventListener('click', () => window.settingsApi.quit());
  // title bar drag
  const tb = $('titlebar');
  tb.addEventListener('mousedown', () => window.settingsApi.dragMove?.());
  window.addEventListener('mouseup', () => window.settingsApi.dragEnd?.());
}

// The settings window has no `window.pet`; quit goes through a dedicated path.
window.settingsApi.init((payload) => {
  settings = payload.settings;
  themes = payload.themes || null;
  buildActionChips();
  buildClickChips();
  buildThemeSelect();
  render();
  bind();
});

window.settingsApi.onChanged((s) => {
  settings = s;
  render();
});
