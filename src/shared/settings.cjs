// Shared defaults + labels. Imported by main (CommonJS) and sent to renderers via IPC.

// UI themes. Each theme provides two palettes:
//   - `settings`: CSS variables for the settings window
//   - `sidebar`:  CSS variables for the pet's hover sidebar + speech bubble
const THEMES = {
  // Gradient themes: `bg` (settings window) and `glass` (pet sidebar + bubble) are
  // CSS gradient values — both are applied via `background: var(...)`, so they work
  // without any extra styling. Panels are semi-transparent white so the gradient
  // shows through gently while keeping text readable. Listed first so they appear
  // at the top of the theme dropdown.
  bluewhite: {
    label: '蓝白渐变',
    settings: {
      bg: 'linear-gradient(180deg, #cfe4ff 0%, #eaf3ff 55%, #ffffff 100%)',
      panel: 'rgba(255,255,255,0.86)', panel2: 'rgba(232,243,255,0.92)', border: 'rgba(150,180,225,0.45)',
      text: '#1f2b3a', muted: '#5f6f83', accent: '#3d7bd6',
      'accent-soft': 'rgba(61,123,214,0.12)', accent2: '#2aa3b8',
      danger: '#e5484d', 'danger-text': '#d13438', 'toggle-off': '#bccad9'
    },
    sidebar: {
      glass: 'linear-gradient(180deg, #d6e9ff 0%, #ffffff 100%)', 'glass-border': 'rgba(120,160,220,0.45)',
      accent: '#3d7bd6', btn: '#2f5fa8', 'btn-hover': 'rgba(61,123,214,0.12)',
      'bubble-text': '#1f2b3a'
    }
  },
  pinkwhite: {
    label: '粉白渐变',
    settings: {
      bg: 'linear-gradient(180deg, #ffe0ec 0%, #fff0f6 55%, #ffffff 100%)',
      panel: 'rgba(255,255,255,0.86)', panel2: 'rgba(253,236,243,0.92)', border: 'rgba(225,170,195,0.45)',
      text: '#3a2530', muted: '#8a6b78', accent: '#d65a8a',
      'accent-soft': 'rgba(214,90,138,0.14)', accent2: '#c0392b',
      danger: '#e5484d', 'danger-text': '#d13438', 'toggle-off': '#e6c3d0'
    },
    sidebar: {
      glass: 'linear-gradient(180deg, #ffe1ee 0%, #ffffff 100%)', 'glass-border': 'rgba(214,90,138,0.35)',
      accent: '#d65a8a', btn: '#8a3a5e', 'btn-hover': 'rgba(214,90,138,0.12)',
      'bubble-text': '#3a2530'
    }
  },
  greenwhite: {
    label: '绿白渐变',
    settings: {
      bg: 'linear-gradient(180deg, #d8f3e0 0%, #eefaf2 55%, #ffffff 100%)',
      panel: 'rgba(255,255,255,0.86)', panel2: 'rgba(232,247,238,0.92)', border: 'rgba(150,200,170,0.45)',
      text: '#243a2a', muted: '#6b8570', accent: '#3f9d62',
      'accent-soft': 'rgba(63,157,98,0.14)', accent2: '#2aa3b8',
      danger: '#e5484d', 'danger-text': '#d13438', 'toggle-off': '#c2dac9'
    },
    sidebar: {
      glass: 'linear-gradient(180deg, #d9f4e2 0%, #ffffff 100%)', 'glass-border': 'rgba(120,190,150,0.45)',
      accent: '#3f9d62', btn: '#2f6a48', 'btn-hover': 'rgba(63,157,98,0.12)',
      'bubble-text': '#243a2a'
    }
  },
  creamwhite: {
    label: '米色渐变',
    settings: {
      bg: 'linear-gradient(180deg, #fdf0d5 0%, #fff8ea 55%, #ffffff 100%)',
      panel: 'rgba(255,255,255,0.86)', panel2: 'rgba(255,246,230,0.92)', border: 'rgba(220,200,160,0.5)',
      text: '#3a3326', muted: '#8a8070', accent: '#c07a3a',
      'accent-soft': 'rgba(192,122,58,0.12)', accent2: '#3a9e8a',
      danger: '#e5484d', 'danger-text': '#c0392b', 'toggle-off': '#d9d0c0'
    },
    sidebar: {
      glass: 'linear-gradient(180deg, #fdf0d5 0%, #ffffff 100%)', 'glass-border': 'rgba(205,175,120,0.4)',
      accent: '#c07a3a', btn: '#6b5a3a', 'btn-hover': 'rgba(192,122,58,0.12)',
      'bubble-text': '#3a3326'
    }
  },
  white: {
    label: '白色',
    settings: {
      bg: '#f5f6f9', panel: '#ffffff', panel2: '#f0f2f7', border: '#e2e6ee',
      text: '#1f2430', muted: '#6b7280', accent: '#6c5ce7',
      'accent-soft': 'rgba(108,92,231,0.10)', accent2: '#0aa2a5',
      danger: '#e5484d', 'danger-text': '#d13438', 'toggle-off': '#c6ccd8'
    },
    sidebar: {
      glass: 'rgba(255,255,255,0.85)', 'glass-border': 'rgba(0,0,0,0.10)',
      accent: '#6c5ce7', btn: '#4a5060', 'btn-hover': 'rgba(0,0,0,0.06)',
      'bubble-text': '#1f2430'
    }
  },
  black: {
    label: '黑色',
    settings: {
      bg: '#0f1220', panel: '#161a2b', panel2: '#1c2136', border: '#262c45',
      text: '#e6e9f6', muted: '#8b93b0', accent: '#7c6cff',
      'accent-soft': 'rgba(124,108,255,0.12)', accent2: '#4ecdc4',
      danger: '#e5484d', 'danger-text': '#ff9b9e', 'toggle-off': '#333a55'
    },
    sidebar: {
      glass: 'rgba(24,28,44,0.78)', 'glass-border': 'rgba(255,255,255,0.12)',
      accent: '#7c6cff', btn: '#d9ddf0', 'btn-hover': 'rgba(255,255,255,0.14)',
      'bubble-text': '#f2f4ff'
    }
  },
  cream: {
    label: '米白色',
    settings: {
      bg: '#faf6ef', panel: '#fffdf7', panel2: '#f2ecdf', border: '#e6dcc8',
      text: '#3a3326', muted: '#8a8070', accent: '#c07a3a',
      'accent-soft': 'rgba(192,122,58,0.12)', accent2: '#3a9e8a',
      danger: '#d64545', 'danger-text': '#c0392b', 'toggle-off': '#d9d0c0'
    },
    sidebar: {
      glass: 'rgba(255,251,242,0.88)', 'glass-border': 'rgba(0,0,0,0.10)',
      accent: '#c07a3a', btn: '#5a5140', 'btn-hover': 'rgba(0,0,0,0.06)',
      'bubble-text': '#3a3326'
    }
  },
  lightblue: {
    label: '浅蓝色',
    settings: {
      bg: '#eef4fb', panel: '#ffffff', panel2: '#e2ecf7', border: '#d2dfee',
      text: '#1f2b3a', muted: '#5f6f83', accent: '#3d7bd6',
      'accent-soft': 'rgba(61,123,214,0.12)', accent2: '#2aa3b8',
      danger: '#e5484d', 'danger-text': '#d13438', 'toggle-off': '#bccad9'
    },
    sidebar: {
      glass: 'rgba(236,244,252,0.88)', 'glass-border': 'rgba(0,0,0,0.10)',
      accent: '#3d7bd6', btn: '#3a4a5e', 'btn-hover': 'rgba(0,0,0,0.06)',
      'bubble-text': '#1f2b3a'
    }
  },
  pink: {
    label: '淡粉色',
    settings: {
      bg: '#fdf2f5', panel: '#ffffff', panel2: '#fbe4eb', border: '#f0cdd8',
      text: '#3a2530', muted: '#8a6b78', accent: '#d65a8a',
      'accent-soft': 'rgba(214,90,138,0.14)', accent2: '#c0392b',
      danger: '#e5484d', 'danger-text': '#d13438', 'toggle-off': '#e6c3d0'
    },
    sidebar: {
      glass: 'rgba(253,240,245,0.90)', 'glass-border': 'rgba(0,0,0,0.08)',
      accent: '#d65a8a', btn: '#5a3a4a', 'btn-hover': 'rgba(0,0,0,0.06)',
      'bubble-text': '#3a2530'
    }
  },
  lightgreen: {
    label: '淡绿色',
    settings: {
      bg: '#f0f7f1', panel: '#ffffff', panel2: '#e2efe6', border: '#cfe0d5',
      text: '#243a2a', muted: '#6b8570', accent: '#3f9d62',
      'accent-soft': 'rgba(63,157,98,0.14)', accent2: '#2aa3b8',
      danger: '#e5484d', 'danger-text': '#d13438', 'toggle-off': '#c2dac9'
    },
    sidebar: {
      glass: 'rgba(238,248,240,0.90)', 'glass-border': 'rgba(0,0,0,0.08)',
      accent: '#3f9d62', btn: '#34503a', 'btn-hover': 'rgba(0,0,0,0.06)',
      'bubble-text': '#243a2a'
    }
  }
};

const THEME_IDS = Object.keys(THEMES);

// Theme style grouping for the settings UI: 纯色 (solid) vs 渐变色 (gradient).
// `theme` remains the single persisted theme id; the style is derived from it,
// so existing configs / imports keep working unchanged.
const THEME_STYLES = [
  { id: 'solid', label: '纯色', defaultTheme: 'white', themes: ['white', 'black', 'cream', 'lightblue', 'pink', 'lightgreen'] },
  { id: 'gradient', label: '渐变色', defaultTheme: 'bluewhite', themes: ['bluewhite', 'pinkwhite', 'greenwhite', 'creamwhite'] }
];

// The idle actions the character can perform automatically (in addition to the
// always-on "just stand there and watch the cursor" idle). Each maps to a motion or
// a gesture (which has on/off motions). "待机动作" itself is NOT in this list: it is
// the default resting state and is always active.
const IDLE_ACTIONS = [
  { id: '脱捕', label: '小表演', type: 'motion' },
  { id: '举手', label: '举手', type: 'gesture' },
  { id: '狗尾草', label: '狗尾巴草', type: 'gesture' },
  { id: '竖手指', label: '竖手指', type: 'gesture' }
];

// Click expressions the user allows (mirrors reactions.js; weight-0 entries excluded).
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

// Body sizes (体型) — a persistent model customization, not a transient click
// expression. Each maps to the model's Clothes2 parameter ("2. 大小变"):
//   0    = 默认体型 (the stock/large body),
//   0.4  = 体型1 (smaller),
//   1    = 体型2 (smallest).
// The ids are what settings.json stores; `clothes` is the Clothes2 value the pet
// renderer writes to the model every frame.
const BODY_SIZES = [
  { id: 'big', label: '大肥鱼', clothes: 0 },
  { id: 'small', label: '小肥鱼', clothes: 0.4 },
  { id: 'mini', label: '迷你肥鱼', clothes: 1 }
];
const BODY_SIZE_IDS = BODY_SIZES.map((b) => b.id);

// Resolve a body-size id to its Clothes2 parameter value (default = large body).
function bodyClothesFor(id) {
  const b = BODY_SIZES.find((x) => x.id === id);
  return b ? b.clothes : 0;
}

// Where the hover sidebar sits relative to the pet.
const SIDEBAR_POSITIONS = ['right', 'left', 'top', 'bottom'];

// ------------------------------------------------------------------ performance options
// 开启性能优化 (perfEnabled) is the master switch. When it is on, perfMode selects one
// of three explicit modes:
//   - performance: every option at the highest preset (options are read-only);
//   - lowPower:    every option at the lowest preset (options are read-only);
//   - custom:      the user's own values (options editable), saved separately in
//                  `customPreset` so switching performance/lowPower ↔ custom keeps them.
// lowPower is kept for backward compatibility and equals (perfMode === 'lowPower').
const TEXTURE_SIZES = ['full', '2048', '1024'];
const IDLE_FPS_OPTIONS = [60, 30, 20, 15];
const ACTIVE_FPS_OPTIONS = [60, 30];
const CURSOR_POLL_OPTIONS = [16, 33, 66];
const PERF_MODES = ['performance', 'lowPower', 'custom'];
const LOW_POWER_PRESET = { textureSize: '1024', idleFps: 15, activeFps: 30, cursorPollMs: 66 };
const NORMAL_PRESET = { textureSize: 'full', idleFps: 60, activeFps: 60, cursorPollMs: 16 };
const PERF_KEYS = Object.keys(LOW_POWER_PRESET);
// Keys whose change belongs to the performance settings (locked while textures load).
const PERF_PATCH_KEYS = ['perfEnabled', 'perfMode', 'perfPreset', 'lowPower', 'customPreset', ...PERF_KEYS];

function isLowPowerPreset(s) {
  return PERF_KEYS.every((k) => s[k] === LOW_POWER_PRESET[k]);
}

function samePreset(s, preset) {
  return PERF_KEYS.every((k) => s[k] === preset[k]);
}

// Pick the four performance values from a settings-like object.
function pickPreset(s) {
  return {
    textureSize: s && s.textureSize,
    idleFps: s && s.idleFps,
    activeFps: s && s.activeFps,
    cursorPollMs: s && s.cursorPollMs
  };
}

// Validate the four values of a preset-like object, falling back per field.
function validPreset(obj, fallback = NORMAL_PRESET) {
  const o = obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  return {
    textureSize: TEXTURE_SIZES.includes(o.textureSize) ? o.textureSize : fallback.textureSize,
    idleFps: IDLE_FPS_OPTIONS.includes(o.idleFps) ? o.idleFps : fallback.idleFps,
    activeFps: ACTIVE_FPS_OPTIONS.includes(o.activeFps) ? o.activeFps : fallback.activeFps,
    cursorPollMs: CURSOR_POLL_OPTIONS.includes(o.cursorPollMs) ? o.cursorPollMs : fallback.cursorPollMs
  };
}

const DEFAULT_SETTINGS = {
  position: { x: 1, y: 1 },
  scale: 0.8,
  viewZoom: 0.95,     // how much of the model is shown: 0 = full body (全身), 1 = head/chest bust-up (半身)
  opacity: 1,         // window opacity, 0.1..1 (10%..100%)
  visible: true,      // whether the pet window is shown (synced with tray show/hide)
  zOrder: 2,          // 0 = bottom, 1 = normal, 2 = top
  locked: false,      // locked = cannot be dragged
  lookAtCursor: true,
  idleMoves: true,
  idleActions: IDLE_ACTIONS.map((a) => a.id), // which idle actions may play (all on)
  clickExpressions: CLICK_EXPRESSIONS.map((a) => a.id), // which click expressions may play (all on)
  bodySize: 'big',      // 体型: 'big' (大肥鱼) | 'small' (小肥鱼) | 'mini' (迷你肥鱼)
  showTail: false,      // 显示尾巴: Clothes5 = 1 (显示) / 0 (隐藏)
  idleIntervalSeconds: 30,                    // seconds between idle actions (5..60)
  sidebarOnHover: true,
  sidebarPosition: 'right', // hover sidebar position: right / left / top / bottom
  bubbles: true,
  reactionLevel: 1,   // 0..1
  showTray: true,     // whether to show the system tray icon
  rightClickSettings: true, // right-click the pet opens the settings window
  passthrough: false, // click-through mode: pet ignores all mouse, only watches cursor
  perfEnabled: false, // 开启性能优化: master switch; off = options disabled and normal preset used
  perfMode: 'performance', // 'performance' | 'lowPower' | 'custom'
  lowPower: false,    // legacy mirror of (perfMode === 'lowPower')
  textureSize: 'full', // 'full' | '2048' | '1024' (longest side of the low-res texture set)
  idleFps: 60,         // frame cap while resting (60 / 30 / 20 / 15)
  activeFps: 60,       // frame cap while a motion/expression/gaze is active (60 / 30)
  cursorPollMs: 16,    // cursor polling interval while moving (16 / 33 / 66 ms = 60 / 30 / 15 Hz)
  customPreset: { ...NORMAL_PRESET }, // saved 自定义预设 values, kept while other modes are active
  theme: 'white',     // UI theme id (see THEMES)
  autostart: false
};

const Z_ORDER_LABELS = { 0: '最底部', 1: '普通层级', 2: '最顶部' };
const Z_ORDER_OPTIONS = [
  { value: 2, label: '最顶部', desc: '始终浮在其他窗口上方' },
  { value: 1, label: '普通层级', desc: '和普通窗口一样自由叠放' },
  { value: 0, label: '最底部', desc: '待在桌面底层，不挡工作' }
];

// ------------------------------------------------------------------ visibility rules
// The pet must never become unreachable:
//   - hiding the pet requires the tray icon (the only way to bring it back);
//   - hiding the tray icon requires the pet to stay visible and clickable;
//   - stealth mode (click-through) requires the tray icon (the only way out of it).
//   - stealth mode does not allow hiding the pet.

// Canonical form for a stored/loaded settings object. If the tray is hidden it wins
// over the other fields (pet visible, stealth off); otherwise a hidden pet or active
// stealth forces the tray on.
function normalizeVisibility(s) {
  if (!s.showTray) {
    s.visible = true;
    s.passthrough = false;
  }
  if (s.passthrough) {
    s.showTray = true;
    s.visible = true;
  }
  if (!s.visible) s.showTray = true;
  return s;
}

// Intent-aware correction for an incoming settings patch: decide from what the user
// asked to change, then set the fields that must follow. "Hiding the tray" wins over
// "hiding the pet" when a patch (e.g. an imported config) contains both.
function enforceVisibilityPatch(patch, prev) {
  const p = { ...(patch || {}) };
  const wantsHiddenTray = p.showTray === false;
  const wantsHiddenPet = p.visible === false;
  if (wantsHiddenTray) {
    p.visible = true;
    p.passthrough = false;
  }
  // Effective stealth after the tray rule above: an explicit value in the patch wins,
  // otherwise the previous setting decides whether stealth is still active.
  const stealth = p.passthrough === true || (p.passthrough !== false && !!(prev && prev.passthrough));
  if (stealth) {
    // Stealth mode requires the tray and does not allow hiding the pet.
    p.showTray = true;
    p.visible = true;
  } else if (wantsHiddenPet && !wantsHiddenTray) {
    // Hiding the pet requires the tray icon as the way back.
    p.showTray = true;
  }
  return p;
}

// Validate the performance fields and migrate configs written before these fields
// existed (they only had `lowPower`): map the legacy flag to the matching preset.
function normalizePerformance(s, input) {
  const src = input && typeof input === 'object' ? input : {};
  const hasPerf = PERF_KEYS.some((k) => k in src);
  if (!hasPerf) Object.assign(s, src.lowPower === true ? LOW_POWER_PRESET : NORMAL_PRESET);
  // Migration for configs that predate the master switch: configs that already
  // contain performance fields keep them active; older configs follow lowPower.
  if (typeof src.perfEnabled !== 'boolean') s.perfEnabled = hasPerf ? true : src.lowPower === true;
  if (typeof s.perfEnabled !== 'boolean') s.perfEnabled = false;
  if (!TEXTURE_SIZES.includes(s.textureSize)) s.textureSize = 'full';
  if (!IDLE_FPS_OPTIONS.includes(s.idleFps)) s.idleFps = 60;
  if (!ACTIVE_FPS_OPTIONS.includes(s.activeFps)) s.activeFps = 60;
  if (!CURSOR_POLL_OPTIONS.includes(s.cursorPollMs)) s.cursorPollMs = 16;
  // Migrate configs that predate the explicit mode: infer it from the stored values.
  if (!PERF_MODES.includes(src.perfMode)) {
    if (src.lowPower === true || isLowPowerPreset(s)) s.perfMode = 'lowPower';
    else if (samePreset(s, NORMAL_PRESET)) s.perfMode = 'performance';
    else s.perfMode = 'custom';
  }
  if (!PERF_MODES.includes(s.perfMode)) s.perfMode = 'performance';
  // The player's 自定义预设 values live in their own field and survive switching to
  // 性能模式 / 低占用模式. Older configs without it start from their current custom
  // values (when in custom mode) or from the performance-mode values.
  const hasStoredCustom = src.customPreset && typeof src.customPreset === 'object' && !Array.isArray(src.customPreset);
  if (hasStoredCustom) s.customPreset = validPreset(s.customPreset, NORMAL_PRESET);
  else if (s.perfMode === 'custom') s.customPreset = validPreset(pickPreset(s), NORMAL_PRESET);
  else s.customPreset = { ...NORMAL_PRESET };
  // When 开启性能优化 is off the user's preset (perfMode + the four values) is kept
  // untouched in settings.json; only the effective runtime configuration falls back
  // to the highest values (see effectivePerformance). Turning it on restores the preset.
  if (s.perfEnabled === false) {
    s.lowPower = false;
    if (s.perfMode === 'custom') Object.assign(s, s.customPreset);
  } else if (s.perfMode === 'performance') {
    Object.assign(s, NORMAL_PRESET, { lowPower: false });
  } else if (s.perfMode === 'lowPower') {
    Object.assign(s, LOW_POWER_PRESET, { lowPower: true });
  } else {
    Object.assign(s, s.customPreset);
    s.lowPower = false;
  }
  return s;
}

// The preset mode shown/used at runtime: when 开启性能优化 is off the UI shows 性能模式
// (highest values) while the stored preset stays intact for the next enable.
function effectivePerfMode(s) {
  if (!s || s.perfEnabled === false) return 'performance';
  return PERF_MODES.includes(s.perfMode) ? s.perfMode : 'performance';
}

// The values actually applied at runtime.
function effectivePerformance(s) {
  if (!s || s.perfEnabled === false) return { ...NORMAL_PRESET };
  if (s.perfMode === 'performance') return { ...NORMAL_PRESET };
  if (s.perfMode === 'lowPower') return { ...LOW_POWER_PRESET };
  return {
    textureSize: TEXTURE_SIZES.includes(s.textureSize) ? s.textureSize : 'full',
    idleFps: IDLE_FPS_OPTIONS.includes(s.idleFps) ? s.idleFps : 60,
    activeFps: ACTIVE_FPS_OPTIONS.includes(s.activeFps) ? s.activeFps : 60,
    cursorPollMs: CURSOR_POLL_OPTIONS.includes(s.cursorPollMs) ? s.cursorPollMs : 16
  };
}

// Intent-aware correction for an incoming settings patch:
//   - choosing a preset card applies its values (custom starts from performance values);
//   - turning 开启性能优化 off resets to 性能模式 (highest) and disables the options;
//   - legacy lowPower patches map to the lowPower / performance modes;
//   - editing an individual option switches to 自定义预设.
function applyPerformancePatch(patch, prev) {
  const p = { ...(patch || {}) };
  const prevLow = !!(prev && prev.lowPower);
  // Transient action from the three preset cards: 性能模式 / 低占用模式 / 自定义预设.
  if (p.perfPreset) {
    const mode = p.perfPreset;
    delete p.perfPreset;
    p.perfEnabled = true;
    if (mode === 'performance') {
      p.perfMode = 'performance';
      Object.assign(p, NORMAL_PRESET, { lowPower: false });
      return p;
    }
    if (mode === 'lowPower') {
      p.perfMode = 'lowPower';
      Object.assign(p, LOW_POWER_PRESET, { lowPower: true });
      return p;
    }
    if (mode === 'custom') {
      p.perfMode = 'custom';
      // Restore the saved 自定义预设 values; if this config never had custom values,
      // start from the performance-mode values.
      const base = !prev ? { ...NORMAL_PRESET }
        : prev.perfMode === 'custom' ? validPreset(pickPreset(prev), validPreset(prev.customPreset, NORMAL_PRESET))
          : validPreset(prev.customPreset, NORMAL_PRESET);
      p.customPreset = base;
      Object.assign(p, base, { lowPower: false });
      return p;
    }
    return p;
  }
  if (p.perfEnabled === false) {
    // Keep the stored preset: only switch the master off. Drop any mode/option keys
    // sent together with the switch so the saved preset cannot be overwritten.
    delete p.perfMode;
    for (const k of PERF_KEYS) delete p[k];
    delete p.customPreset;
    p.perfEnabled = false;
    p.lowPower = false;
    return p;
  }
  if (p.lowPower === true) {
    p.perfMode = 'lowPower';
    if (!prevLow) Object.assign(p, LOW_POWER_PRESET, { lowPower: true, perfEnabled: true });
    else { p.lowPower = true; p.perfEnabled = true; }
    return p;
  }
  if (p.lowPower === false && prevLow) {
    p.perfMode = 'performance';
    Object.assign(p, NORMAL_PRESET, { lowPower: false });
    return p;
  }
  if (PERF_KEYS.some((k) => k in p)) {
    // Editing any individual option puts the settings into 自定义预设 (unless the
    // caller explicitly chose a mode in the same patch).
    if (p.perfMode === undefined) p.perfMode = 'custom';
    p.lowPower = false;
    if (p.perfMode === 'custom') {
      // Editing any option in 自定义预设 updates the saved custom preset.
      const edited = {};
      for (const k of PERF_KEYS) if (p[k] !== undefined) edited[k] = p[k];
      const merged = validPreset({ ...pickPreset(prev || {}), ...edited }, validPreset(prev && prev.customPreset, NORMAL_PRESET));
      p.customPreset = merged;
      Object.assign(p, merged);
    }
  }
  return p;
}

// Drop all performance-related keys from a settings patch (used while textures load,
// when performance settings are temporarily locked).
function stripPerfPatch(patch) {
  const p = { ...(patch || {}) };
  for (const k of PERF_PATCH_KEYS) delete p[k];
  return p;
}

module.exports = {
  DEFAULT_SETTINGS, IDLE_ACTIONS, CLICK_EXPRESSIONS, BODY_SIZES, BODY_SIZE_IDS, bodyClothesFor,
  THEMES, THEME_IDS, THEME_STYLES,
  Z_ORDER_LABELS, Z_ORDER_OPTIONS, SIDEBAR_POSITIONS, normalizeVisibility, enforceVisibilityPatch,
  TEXTURE_SIZES, IDLE_FPS_OPTIONS, ACTIVE_FPS_OPTIONS, CURSOR_POLL_OPTIONS,
  LOW_POWER_PRESET, NORMAL_PRESET, PERF_MODES, PERF_PATCH_KEYS, isLowPowerPreset, normalizePerformance, applyPerformancePatch,
  effectivePerformance, effectivePerfMode, stripPerfPatch
};
