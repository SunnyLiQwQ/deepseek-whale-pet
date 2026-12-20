// Click / interaction reactions. Each reaction is a small self-contained object so
// users can add their own by pushing onto the exported array.
//
// A reaction looks like:
//   { weight, expression, text, holdMs }
//   - expression: Live2D expression id (or null for none)
//   - text:       speech-bubble line (or null for none)
//   - holdMs:     how long to hold the expression before resetting
//   - weight:     relative probability (default 1)
export const reactions = [
  { weight: 1, expression: '脸红', text: '唔…', holdMs: 1400 },
  { weight: 1, expression: '爱心眼', text: '最喜欢你啦！', holdMs: 1500 },
  { weight: 1, expression: '＞＜', text: '别戳啦！', holdMs: 1200 },
  { weight: 1, expression: '圈圈眼', text: '晕乎乎的…', holdMs: 1600 },
  { weight: 1, expression: '屑屑眼', text: '哼哼～', holdMs: 1400 },
  { weight: 1, expression: '流泪', text: '呜…', holdMs: 1600 },
  { weight: 1, expression: '黑脸', text: '变态', holdMs: 1400 },
  { weight: 1, expression: '加载', text: '......', holdMs: 1600 },
  { weight: 1, expression: '黑框眼镜', text: '机智如我', holdMs: 1500 },
  { weight: 1, expression: '钢盆', text: '哦鲸鲸', holdMs: 1500 },
  // Kept for reference. Weight 0 means it is never picked; the user controls which
  // expressions may play through the 点击表情 list in settings.
  { weight: 0, expression: null, text: '早上好呀～', holdMs: 900 }
];

/** Pick a weighted random reaction, restricted to the enabled expressions. */
export function pickReaction(enabledExpressions) {
  // weight 0 entries (the no-expression reaction) never participate.
  let pool = reactions.filter((r) => (r.weight || 1) > 0);
  if (Array.isArray(enabledExpressions)) {
    const allowed = enabledExpressions.filter(Boolean);
    pool = pool.filter((r) => allowed.includes(r.expression));
  }
  if (!pool.length) return null;
  const total = pool.reduce((s, r) => s + (r.weight || 1), 0);
  let roll = Math.random() * total;
  for (const r of pool) {
    roll -= (r.weight || 1);
    if (roll <= 0) return r;
  }
  return pool[pool.length - 1];
}
