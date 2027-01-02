// Persistent settings: loads/validates settings.json from userData directory.
const fs = require('node:fs');
const path = require('node:path');
const {
  DEFAULT_SETTINGS, IDLE_ACTIONS, CLICK_EXPRESSIONS, THEME_IDS, SIDEBAR_POSITIONS,
  BODY_SIZE_IDS,
  TEXTURE_SIZES, IDLE_FPS_OPTIONS, ACTIVE_FPS_OPTIONS, CURSOR_POLL_OPTIONS, PERF_MODES,
  normalizeVisibility, normalizePerformance
} = require('../shared/settings.cjs');

const clone = (v) => JSON.parse(JSON.stringify(v));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function merge(base, patch) {
  const out = clone(base);
  if (!patch || typeof patch !== 'object') return out;
  for (const key of Object.keys(base)) {
    if (!(key in patch)) continue;
    const b = base[key];
    const p = patch[key];
    if (b && typeof b === 'object' && !Array.isArray(b)) {
      if (p && typeof p === 'object') out[key] = merge(b, p);
    } else if (typeof p === typeof b) {
      out[key] = p;
    }
  }
  return out;
}

function normalize(input) {
  const s = merge(DEFAULT_SETTINGS, input);
  s.position.x = clamp(Number(s.position.x) || 0, -10, 10);
  s.position.y = clamp(Number(s.position.y) || 0, -10, 10);
  s.scale = clamp(Number(s.scale) || 0.8, 0.45, 1.8);
  const vz = Number(s.viewZoom);
  s.viewZoom = clamp(Number.isNaN(vz) ? 0.95 : vz, 0, 1);
  // opacity: 0.1..1; 0 is out of range, so `|| 1` fallback is safe.
  const op = Number(s.opacity);
  s.opacity = clamp(Number.isNaN(op) || op <= 0 ? 1 : op, 0.1, 1);
  if (typeof s.visible !== 'boolean') s.visible = true;
  // zOrder: 0 (bottom) is a VALID value, so only fall back to the default (2) when
  // the value is NaN/undefined — NOT when it's 0 (a falsy-but-legal value).
  const z = Math.round(Number(s.zOrder));
  s.zOrder = clamp(Number.isNaN(z) ? 2 : z, 0, 2);
  s.idleIntervalSeconds = clamp(Number(s.idleIntervalSeconds) || 45, 5, 60);
  s.reactionLevel = clamp(Number(s.reactionLevel), 0, 1);
  if (!THEME_IDS.includes(s.theme)) s.theme = 'white';
  if (!SIDEBAR_POSITIONS.includes(s.sidebarPosition)) s.sidebarPosition = 'right';
  // idleActions: an array of allowed action ids; drop unknown ones.
  const validIds = IDLE_ACTIONS.map((a) => a.id);
  if (!Array.isArray(s.idleActions)) s.idleActions = validIds.slice();
  else s.idleActions = s.idleActions.filter((id) => validIds.includes(id));
  // clickExpressions: an array of allowed click expression ids; drop unknown ones.
  const validClickIds = CLICK_EXPRESSIONS.map((a) => a.id);
  if (!Array.isArray(s.clickExpressions)) s.clickExpressions = validClickIds.slice();
  else s.clickExpressions = s.clickExpressions.filter((id) => validClickIds.includes(id));
  // bodySize: one of the three 体型 ids; unknown values fall back to the large body.
  if (typeof s.bodySize !== 'string' || !BODY_SIZE_IDS.includes(s.bodySize)) s.bodySize = 'big';
  // showTail: boolean switch for the tail (Clothes5 = 1 shows it).
  if (typeof s.showTail !== 'boolean') s.showTail = false;
  normalizePerformance(s, input);
  // Keep the pet recoverable even if settings.json was edited by hand or came from
  // an older version (hidden pet without tray, stealth without tray, ...).
  return normalizeVisibility(s);
}

// ------------------------------------------------------------------ config import
// Strict validation for an imported config's `settings` object. Values must match the
// schema (type + range) exactly; the import is applied only when there are no errors,
// so a malformed file never mutates the current preferences. Missing keys are simply
// left at their current value (partial import).

const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v);

const NUMERIC_RANGES = {
  scale: [0.45, 1.8],
  viewZoom: [0, 1],
  opacity: [0.1, 1],
  zOrder: [0, 2],
  reactionLevel: [0, 1],
  idleIntervalSeconds: [5, 60]
};

const BOOLEAN_KEYS = [
  'visible', 'locked', 'lookAtCursor', 'idleMoves', 'sidebarOnHover',
  'bubbles', 'showTray', 'rightClickSettings', 'passthrough', 'autostart', 'lowPower', 'perfEnabled', 'showTail'
];

function validateConfigValue(key, value) {
  if (key === 'position') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, reason: '应为 {x, y} 对象' };
    const { x, y } = value;
    if (!isFiniteNumber(x) || !isFiniteNumber(y)) return { ok: false, reason: 'x / y 应为数字' };
    if (x < -10 || x > 10 || y < -10 || y > 10) return { ok: false, reason: 'x / y 超出允许范围' };
    return { ok: true, value: { x, y } };
  }
  if (key in NUMERIC_RANGES) {
    if (!isFiniteNumber(value)) return { ok: false, reason: '应为数字' };
    const [lo, hi] = NUMERIC_RANGES[key];
    if (key === 'zOrder') {
      if (!Number.isInteger(value) || value < lo || value > hi) return { ok: false, reason: '应为整数 0 / 1 / 2' };
    } else if (value < lo || value > hi) {
      return { ok: false, reason: `应在 ${lo} ~ ${hi} 之间` };
    }
    return { ok: true, value };
  }
  if (BOOLEAN_KEYS.includes(key)) {
    if (typeof value !== 'boolean') return { ok: false, reason: '应为布尔值（true / false）' };
    return { ok: true, value };
  }
  if (key === 'textureSize') {
    if (!TEXTURE_SIZES.includes(value)) return { ok: false, reason: '应为 full / 2048 / 1024' };
    return { ok: true, value };
  }
  if (key === 'idleFps') {
    if (!IDLE_FPS_OPTIONS.includes(value)) return { ok: false, reason: `应为 ${IDLE_FPS_OPTIONS.join(' / ')}` };
    return { ok: true, value };
  }
  if (key === 'activeFps') {
    if (!ACTIVE_FPS_OPTIONS.includes(value)) return { ok: false, reason: `应为 ${ACTIVE_FPS_OPTIONS.join(' / ')}` };
    return { ok: true, value };
  }
  if (key === 'cursorPollMs') {
    if (!CURSOR_POLL_OPTIONS.includes(value)) return { ok: false, reason: `应为 ${CURSOR_POLL_OPTIONS.join(' / ')}` };
    return { ok: true, value };
  }
  if (key === 'perfMode') {
    if (!PERF_MODES.includes(value)) return { ok: false, reason: `应为 ${PERF_MODES.join(' / ')}` };
    return { ok: true, value };
  }
  if (key === 'customPreset') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, reason: '应为对象' };
    const allowed = { textureSize: TEXTURE_SIZES, idleFps: IDLE_FPS_OPTIONS, activeFps: ACTIVE_FPS_OPTIONS, cursorPollMs: CURSOR_POLL_OPTIONS };
    for (const [k, v] of Object.entries(value)) {
      if (!(k in allowed)) return { ok: false, reason: `含未知项「${k}」` };
      if (!allowed[k].includes(v)) return { ok: false, reason: `${k} 取值无效` };
    }
    return { ok: true, value: { ...value } };
  }
  if (key === 'theme') {
    if (typeof value !== 'string' || !THEME_IDS.includes(value)) return { ok: false, reason: '未知主题' };
    return { ok: true, value };
  }
  if (key === 'sidebarPosition') {
    if (typeof value !== 'string' || !SIDEBAR_POSITIONS.includes(value)) return { ok: false, reason: '应为 right / left / top / bottom' };
    return { ok: true, value };
  }
  if (key === 'bodySize') {
    if (typeof value !== 'string' || !BODY_SIZE_IDS.includes(value)) return { ok: false, reason: '应为 big / small / mini' };
    return { ok: true, value };
  }
  if (key === 'idleActions' || key === 'clickExpressions') {
    const valid = (key === 'idleActions' ? IDLE_ACTIONS : CLICK_EXPRESSIONS).map((a) => a.id);
    if (!Array.isArray(value)) return { ok: false, reason: '应为数组' };
    for (const id of value) {
      if (typeof id !== 'string' || !valid.includes(id)) return { ok: false, reason: `含未知项「${String(id)}」` };
    }
    return { ok: true, value: value.slice() };
  }
  return { ok: false, reason: '未知参数' };
}

function validateConfigSettings(settingsObj) {
  const patch = {};
  const errors = [];
  for (const [key, value] of Object.entries(settingsObj)) {
    if (!(key in DEFAULT_SETTINGS)) { errors.push({ key, reason: '未知参数' }); continue; }
    const r = validateConfigValue(key, value);
    if (r.ok) patch[key] = r.value;
    else errors.push({ key, reason: r.reason });
  }
  return { patch, errors };
}

function createSettingsStore(userDataDir) {
  const file = path.join(userDataDir, 'settings.json');
  let cache = null;

  function load() {
    if (cache) return cache;
    try {
      cache = normalize(JSON.parse(fs.readFileSync(file, 'utf8')));
    } catch {
      cache = normalize({});
    }
    return cache;
  }

  function save(patch) {
    const next = normalize(merge(load(), patch));
    cache = next;
    try {
      fs.mkdirSync(userDataDir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(next, null, 2), 'utf8');
    } catch (err) {
      console.warn('[settings] save failed:', err.message);
    }
    return next;
  }

  function reset() {
    cache = normalize({});
    try {
      fs.mkdirSync(userDataDir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(cache, null, 2), 'utf8');
    } catch {}
    return cache;
  }

  return { file, load, save, reset };
}

module.exports = { createSettingsStore, merge, normalize, validateConfigSettings };
