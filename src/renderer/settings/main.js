// Settings window renderer.
const $ = (id) => document.getElementById(id);
let settings = null;
let themes = null;
let themeStyles = null;
let renderedThemeStyle = null;
let traySupported = true;
let perfLoading = false; // true while the pet is loading/swapping textures

// The idle actions the character can perform (order/ids must match IDLE_ACTIONS in
// src/shared/settings.cjs). Labels are duplicated here for the settings UI. The
// always-on resting "待机动作" is intentionally NOT listed here.
const IDLE_ACTIONS = [
  { id: '脱捕', label: '小表演' },
  { id: '举手', label: '举手' },
  { id: '狗尾草', label: '狗尾巴草' },
  { id: '竖手指', label: '竖手指' }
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
  { id: '加载', label: '宕机' },
  { id: '黑框眼镜', label: '黑框眼镜' },
  { id: '钢盆', label: '钢盆' }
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
  ['showTail', 'showTail'],
  ['tray', 'showTray'],
  ['autostart', 'autostart'],
  ['perfEnabled', 'perfEnabled']
];
const sliders = [
  ['scale', 'scale', 0.45, 1.8, (v) => `${Math.round(v * 100)}%`],
  ['opacity', 'opacity', 0.1, 1, (v) => `${Math.round(v * 100)}%`],
  ['viewZoom', 'viewZoom', 0, 1, (v) => `${Math.round(v * 100)}%`],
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

function buildThemeStyleSelect() {
  const sel = $('themeStyle');
  sel.innerHTML = '';
  for (const s of themeStyles || []) {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.label;
    sel.appendChild(opt);
  }
}

// Fill 主题颜色 with only the themes belonging to the chosen 主题样式 (纯色/渐变色).
function renderThemeOptions(styleId) {
  const list = themeStyles || [];
  const style = list.find((s) => s.id === styleId) || list[0];
  if (!style) return;
  const sel = $('theme');
  sel.innerHTML = '';
  for (const id of style.themes) {
    const t = themes && themes[id];
    if (!t) continue;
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
  // The pet must stay recoverable: hiding the pet forces the tray on, hiding the
  // tray forces the pet visible and stealth off, stealth forces the tray on and does
  // not allow hiding the pet. The main process enforces the same rules; disable the
  // constrained switches here so the UI shows why a combination is not available.
  const petHidden = !settings.visible;
  const trayHidden = !settings.showTray;
  $('visible').disabled = trayHidden || !!settings.passthrough;
  $('tray').disabled = petHidden || !!settings.passthrough;
  $('passthrough').disabled = !traySupported || trayHidden;
  $('visible-sub').textContent = trayHidden
    ? '隐藏托盘图标时，桌宠必须保持显示'
    : settings.passthrough
      ? '隐身模式下不允许隐藏桌宠'
      : '在桌面显示/隐藏桌宠';
  $('tray-sub').textContent = petHidden
    ? '隐藏桌宠时，托盘图标必须显示'
    : settings.passthrough
      ? '隐身模式下，托盘图标必须显示'
      : '在系统托盘显示桌宠图标';
  $('passthrough-sub').textContent = !traySupported
    ? '托盘图标无法显示，无法开启隐身模式'
    : trayHidden
      ? '隐藏托盘图标时无法开启隐身模式'
      : '桌宠只显示，不响应任何鼠标操作';
  for (const [id, key, , , fmt] of sliders) {
    $(id).value = settings[key];
    $(id + '-val').textContent = fmt(settings[key]);
  }
  const interval = $('idleInterval');
  interval.value = settings.idleIntervalSeconds ?? 20;
  $('sidebarPos').value = settings.sidebarPosition || 'right';
  // 性能优化 selects. While 开启性能优化 is off the UI shows 性能模式 (highest values);
  // the saved preset stays in settings.json and is restored when the switch is on.
  const perfOff = !settings.perfEnabled;
  const perfMode = perfOff ? 'performance'
    : (['performance', 'lowPower', 'custom'].includes(settings.perfMode) ? settings.perfMode : 'performance');
  const shownPerf = perfOff ? { textureSize: 'full', idleFps: 60, activeFps: 60, cursorPollMs: 16 } : settings;
  $('textureSize').value = shownPerf.textureSize || 'full';
  $('idleFps').value = String(shownPerf.idleFps ?? 60);
  $('activeFps').value = String(shownPerf.activeFps ?? 60);
  $('cursorPollMs').value = String(shownPerf.cursorPollMs ?? 16);
  // 只有打开「开启性能优化」时，下面的选项才可修改。
  // 性能模式 / 低占用模式下四个选项为只读；只有自定义预设可修改。
  // 加载贴图期间锁定所有性能优化设置（总开关、预设卡片、四个选项）。
  const perfReadOnly = perfOff || perfLoading || perfMode !== 'custom';
  $('perfEnabled').disabled = perfLoading;
  $('textureSize').disabled = perfReadOnly;
  $('idleFps').disabled = perfReadOnly;
  $('activeFps').disabled = perfReadOnly;
  $('cursorPollMs').disabled = perfReadOnly;
  $('perfCard').classList.toggle('disabled', perfOff || perfLoading);
  $('perf-loading-note').hidden = !perfLoading;
  $('btn-reset').disabled = perfLoading;
  $('btn-import').disabled = perfLoading;
  $('btn-export').disabled = perfLoading;
  document.querySelectorAll('#perfMode .zcard').forEach((c) => {
    c.classList.toggle('sel', c.dataset.mode === perfMode);
  });
  // theme: 主题样式 (纯色/渐变色) is derived from the persisted theme id; the
  // 主题颜色 dropdown only lists the themes of the current style.
  const styleList = themeStyles || [];
  const style = styleList.find((s) => s.themes.includes(settings.theme)) || styleList[0];
  if (style) {
    $('themeStyle').value = style.id;
    if (renderedThemeStyle !== style.id) {
      renderThemeOptions(style.id);
      renderedThemeStyle = style.id;
    }
    $('theme').value = settings.theme;
  }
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
  document.querySelectorAll('#bodySize .zcard').forEach((c) => {
    c.classList.toggle('sel', c.dataset.size === settings.bodySize);
  });
}

async function update(patch) {
  settings = await window.settingsApi.update(patch);
  render();
}

// ------------------------------------------------------------ category nav
// Left nav categories: window / action / system / about. The main process may
// request a tab when opening the window (e.g. 'general' from the tray or pet);
// unknown/legacy names fall back to the 窗口行为 page.
const CATEGORY_ALIASES = { general: 'window', window: 'window', action: 'action', perf: 'perf', system: 'system', about: 'about' };

function setCategory(id) {
  const cat = CATEGORY_ALIASES[id] || 'window';
  document.querySelectorAll('#nav .nav-item').forEach((btn) => {
    const on = btn.dataset.cat === cat;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  document.querySelectorAll('#content .pane').forEach((pane) => {
    pane.hidden = pane.dataset.cat !== cat;
  });
  const content = $('content');
  if (content) content.scrollTop = 0;
}

function bindNav() {
  document.querySelectorAll('#nav .nav-item').forEach((btn) => {
    btn.addEventListener('click', () => setCategory(btn.dataset.cat));
  });
  // External links (author / GitHub repo) must open in the system browser, not
  // navigate this Electron window. The main process validates the URL against an
  // allowlist before calling shell.openExternal.
  document.querySelectorAll('.ext-link').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const url = link.dataset.external;
      if (url) window.settingsApi.openExternal?.(url);
    });
  });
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
  $('themeStyle').addEventListener('change', (e) => {
    const style = (themeStyles || []).find((s) => s.id === e.target.value);
    // Switching style picks that style's default color: 纯色 -> 白色, 渐变色 -> 蓝白渐变.
    if (style) update({ theme: style.defaultTheme });
  });
  $('theme').addEventListener('change', (e) => update({ theme: e.target.value }));
  $('sidebarPos').addEventListener('change', (e) => update({ sidebarPosition: e.target.value }));
  $('textureSize').addEventListener('change', (e) => update({ textureSize: e.target.value }));
  $('idleFps').addEventListener('change', (e) => update({ idleFps: Number(e.target.value) }));
  $('activeFps').addEventListener('change', (e) => update({ activeFps: Number(e.target.value) }));
  $('cursorPollMs').addEventListener('change', (e) => update({ cursorPollMs: Number(e.target.value) }));
  document.querySelectorAll('#perfMode .zcard').forEach((c) => {
    c.addEventListener('click', () => {
      if (!settings || !settings.perfEnabled) return;
      update({ perfPreset: c.dataset.mode });
    });
  });
  document.querySelectorAll('#zorder .zcard').forEach((c) => {
    c.addEventListener('click', () => update({ zOrder: Number(c.dataset.z) }));
  });
  document.querySelectorAll('#bodySize .zcard').forEach((c) => {
    c.addEventListener('click', () => update({ bodySize: c.dataset.size }));
  });
  $('btn-reset-pos').addEventListener('click', () => {
    window.settingsApi.resetPosition();
  });
  $('btn-reset').addEventListener('click', async () => {
    // Ask for confirmation before resetting everything (default button is 取消).
    const ok = await window.settingsApi.confirm({
      title: '恢复默认设置',
      message: '是否恢复默认设置？',
      detail: '该操作将会使以下偏好设置恢复为默认值：\n窗口行为，动作反应，系统设置\n注意，此操作无法撤销！'
    });
    if (!ok) return;
    settings = await window.settingsApi.reset();
    render();
  });
  $('btn-close').addEventListener('click', () => window.settingsApi.close());
  $('btn-min').addEventListener('click', () => window.settingsApi.minimize());
  $('btn-quit').addEventListener('click', async () => {
    const ok = await window.settingsApi.confirm({
      type: 'question',
      title: '退出桌宠',
      message: '是否退出桌宠？',
      detail: '退出后桌宠将不再显示。'
    });
    if (!ok) return;
    window.settingsApi.quit();
  });
  // title bar drag
  const tb = $('titlebar');
  tb.addEventListener('mousedown', () => window.settingsApi.dragMove?.());
  window.addEventListener('mouseup', () => window.settingsApi.dragEnd?.());
}

function showConfigStatus(kind, text) {
  const el = $('config-status');
  el.hidden = !text;
  el.className = 'config-status ' + kind;
  $('config-status-text').textContent = text;
}

function bindConfig() {
  $('config-status-close').addEventListener('click', () => {
    $('config-status').hidden = true;
  });
  $('btn-export').addEventListener('click', async () => {
    const r = await window.settingsApi.exportConfig();
    if (r.canceled) return;
    if (r.ok) showConfigStatus('ok', '已导出到：\n' + r.path);
    else showConfigStatus('err', r.message || '导出失败');
  });
  $('btn-import').addEventListener('click', async () => {
    const r = await window.settingsApi.importConfig();
    if (r.canceled) return;
    if (r.ok) {
      const applied = r.applied && r.applied.length ? r.applied.join('、') : '无';
      const ver = r.version != null ? `\n配置版本：v${r.version}` : '';
      showConfigStatus('ok', `导入成功，已应用：${applied}${ver}`);
    } else if (r.errors) {
      const lines = r.errors.map((e) => `· ${e.key}：${e.reason}`);
      const ver = r.version != null ? `\n配置版本：v${r.version}` : '';
      showConfigStatus('err', '导入失败，偏好保持不变：\n' + lines.join('\n') + ver);
    } else {
      showConfigStatus('err', r.message || '导入失败');
    }
  });
}

// ------------------------------------------------------------ update check
// Manual only: the network request happens when the user clicks 检查更新.
function showUpdateStatus(kind, text, link) {
  const el = $('update-status');
  el.hidden = !text;
  el.className = 'config-status ' + kind;
  const span = $('update-status-text');
  span.textContent = text;
  if (link && link.url) {
    const a = document.createElement('a');
    a.href = '#';
    a.className = 'update-link';
    a.textContent = '在 GitHub 查看发布页 ↗';
    a.addEventListener('click', (e) => {
      e.preventDefault();
      window.settingsApi.openExternal?.(link.url);
    });
    span.appendChild(document.createTextNode('\n'));
    span.appendChild(a);
  }
}

function bindUpdate() {
  $('update-status-close').addEventListener('click', () => {
    $('update-status').hidden = true;
  });
  const btn = $('btn-check-update');
  btn.addEventListener('click', async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    const oldText = btn.textContent;
    btn.textContent = '检查中…';
    try {
      const r = await window.settingsApi.checkUpdate();
      if (!r || !r.ok) {
        showUpdateStatus('err', (r && r.message) || '检查更新失败');
        return;
      }
      const cur = 'v' + String(r.currentVersion || '').replace(/^v/i, '');
      if (r.hasUpdate) {
        const latest = String(r.latestVersion || '').replace(/^v/i, '');
        const notes = (r.notes || '').trim();
        const text = `发现新版本 v${latest}（当前 ${cur}）\n\n${notes || '（该版本没有填写更新说明）'}`;
        showUpdateStatus('ok', text, r.url ? { url: r.url } : null);
      } else {
        showUpdateStatus('ok', `已是最新版本（${cur}）`);
      }
    } catch (err) {
      showUpdateStatus('err', '检查更新失败：' + (err && err.message ? err.message : err));
    } finally {
      btn.disabled = false;
      btn.textContent = oldText;
    }
  });
}

// The settings window has no `window.pet`; quit goes through a dedicated path.
window.settingsApi.init((payload) => {
  document.querySelector('#titlebar .title').textContent = 'Deepseek Whale Pet v' + (payload.version || '') + ' · 设置';
  if (payload.version) $('about-version').textContent = 'v' + payload.version;
  settings = payload.settings;
  themes = payload.themes || null;
  themeStyles = payload.themeStyles || null;
  renderedThemeStyle = null;
  traySupported = payload.traySupported !== false;
  perfLoading = !!payload.perfLoading;
  buildActionChips();
  buildClickChips();
  buildThemeStyleSelect();
  render();
  bind();
  bindNav();
  bindConfig();
  bindUpdate();
  setCategory(payload.tab || 'window');
});

window.settingsApi.onSetTab((tab) => setCategory(tab));

window.settingsApi.onChanged((s) => {
  settings = s;
  render();
});

window.settingsApi.onPerfLoading((loading) => {
  perfLoading = !!loading;
  render();
});
