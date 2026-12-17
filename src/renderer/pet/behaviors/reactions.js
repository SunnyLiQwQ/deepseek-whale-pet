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
  { weight: 3, expression: '脸红', text: '唔…', holdMs: 1400 },
  { weight: 3, expression: '爱心眼', text: '♡', holdMs: 1500 },
  { weight: 2, expression: '＞＜', text: '别戳啦！', holdMs: 1200 },
  { weight: 2, expression: '圈圈眼', text: '晕乎乎的…', holdMs: 1600 },
  { weight: 1, expression: '屑屑眼', text: '哼哼～', holdMs: 1400 },
  { weight: 1, expression: '流泪', text: '呜…', holdMs: 1600 },
  { weight: 1, expression: '流冷汗', text: '…', holdMs: 1200 },
  { weight: 1, expression: null, text: '早上好呀～', holdMs: 900 }
];

/** Pick a weighted random reaction. */
export function pickReaction() {
  const total = reactions.reduce((s, r) => s + (r.weight || 1), 0);
  let roll = Math.random() * total;
  for (const r of reactions) {
    roll -= (r.weight || 1);
    if (roll <= 0) return r;
  }
  return reactions[0];
}
