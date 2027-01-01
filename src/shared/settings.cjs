// Shared defaults + labels. Imported by main (CommonJS) and sent to renderers via IPC.

// UI themes. Each theme provides two palettes:
//   - `settings`: CSS variables for the settings window
//   - `sidebar`:  CSS variables for the pet's hover sidebar + speech bubble
const THEMES = {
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

// Where the hover sidebar sits relative to the pet.
const SIDEBAR_POSITIONS = ['right', 'left', 'top', 'bottom'];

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
  idleIntervalSeconds: 30,                    // seconds between idle actions (5..60)
  sidebarOnHover: true,
  sidebarPosition: 'right', // hover sidebar position: right / left / top / bottom
  bubbles: true,
  reactionLevel: 1,   // 0..1
  showTray: true,     // whether to show the system tray icon
  rightClickSettings: true, // right-click the pet opens the settings window
  passthrough: false, // click-through mode: pet ignores all mouse, only watches cursor
  lowPower: false,    // 低占用模式: smaller textures + throttled idle rendering (less CPU/GPU/RAM)
  theme: 'white',     // UI theme id (see THEMES)
  autostart: false
};

const Z_ORDER_LABELS = { 0: '最底部', 1: '普通层级', 2: '最顶部' };
const Z_ORDER_OPTIONS = [
  { value: 2, label: '最顶部', desc: '始终浮在其他窗口上方' },
  { value: 1, label: '普通层级', desc: '和普通窗口一样自由叠放' },
  { value: 0, label: '最底部', desc: '待在桌面底层，不挡工作' }
];

module.exports = { DEFAULT_SETTINGS, IDLE_ACTIONS, CLICK_EXPRESSIONS, THEMES, THEME_IDS, Z_ORDER_LABELS, Z_ORDER_OPTIONS, SIDEBAR_POSITIONS };
