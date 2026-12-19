// Persistent settings: loads/validates settings.json from userData directory.
const fs = require('node:fs');
const path = require('node:path');
const { DEFAULT_SETTINGS, IDLE_ACTIONS, CLICK_EXPRESSIONS, THEME_IDS } = require('../shared/settings.cjs');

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
  s.position.x = clamp(Number(s.position.x) || 0, 0, 1);
  s.position.y = clamp(Number(s.position.y) || 0, 0, 1);
  s.scale = clamp(Number(s.scale) || 0.8, 0.45, 1.8);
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
  // idleActions: an array of allowed action ids; drop unknown ones.
  const validIds = IDLE_ACTIONS.map((a) => a.id);
  if (!Array.isArray(s.idleActions)) s.idleActions = validIds.slice();
  else s.idleActions = s.idleActions.filter((id) => validIds.includes(id));
  // clickExpressions: an array of allowed click expression ids; drop unknown ones.
  const validClickIds = CLICK_EXPRESSIONS.map((a) => a.id);
  if (!Array.isArray(s.clickExpressions)) s.clickExpressions = validClickIds.slice();
  else s.clickExpressions = s.clickExpressions.filter((id) => validClickIds.includes(id));
  return s;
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

module.exports = { createSettingsStore, merge, normalize };
