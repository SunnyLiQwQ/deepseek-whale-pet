import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.LIVE2D_SOURCE || path.resolve(ROOT, '..', 'DeepSeekLive2D', 'DeepSeek');
const DST = path.join(ROOT, 'assets', 'model');

// 人工挑选并命名的表情（来自原模型 Exp3 文件夹）
const EXPRESSION_LABELS = {
  '黑脸': '黑脸', '流泪': '流泪', '圈圈眼': '圈圈眼', '爱心眼': '爱心眼', '＞＜': '眯眯眼',
  '屑屑眼': '屑屑眼', '脸红': '脸红', '加载': '宕机', '兔牙': '兔牙', '钢盆': '钢盆',
  '黑框眼镜': '黑框眼镜', '单片眼镜': '单片眼镜', '流冷汗': '流冷汗', '体型1': '体型 1', '体型2': '体型 2',
  '默认体型': '默认体型', '前倾': '前倾', '尾巴开关': '尾巴', '胸口衣服': '胸口衣服', '脱鞋': '脱鞋',
  '裙子切换': '长短裙', '竖食指关': '竖食指关', '竖食指开': '竖食指开'
};

// 动作用表：group 为我们自己的分组名；gesture 表示这是可切换手势的“开”动作。
const MOTION_META = {
  'IDLE': { label: '待机动作', group: 'idle' },
  '脱捕': { label: '小表演', group: 'idle' },
  '默认手切举手': { label: '举起手', group: 'gesture', gesture: '举手', direction: 'on' },
  '举手切默认手': { label: '放下手', group: 'gesture', gesture: '举手', direction: 'off' },
  '竖手指切出来动画': { label: '竖手指', group: 'gesture', gesture: '竖手指', direction: 'on' },
  '竖手指切回默认': { label: '收回手指', group: 'gesture', gesture: '竖手指', direction: 'off' },
  '狗尾草切换出来': { label: '狗尾巴草', group: 'gesture', gesture: '狗尾草', direction: 'on' },
  '狗尾草切回默认手': { label: '收回狗尾草', group: 'gesture', gesture: '狗尾草', direction: 'off' }
};
const GESTURE_LABELS = { '举手': '举手', '竖手指': '竖手指', '狗尾草': '狗尾巴草' };

function copyDir(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    const d = path.join(dstDir, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else if (!/\.(vtube\.json|vbridger)$/i.test(entry.name) && !/^items_pinned/.test(entry.name)) fs.copyFileSync(s, d);
  }
}

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, data) { fs.writeFileSync(p, JSON.stringify(data, null, '\t'), 'utf8'); }

// The source texture atlas is huge (tiles up to 8192x8192) — ~592 MB of RGBA once
// decoded, which is absurd for a desktop pet. We build two downscaled variants that
// the 性能优化 settings can switch between at runtime:
//   1024px -> ~16 MB RGBA (低占用预设)
//   2048px -> ~64 MB RGBA (均衡)
// The full-res originals (~592 MB) are left untouched. Live2D UVs are normalized
// (0..1), so resizing tiles is safe.
const TEXTURE_VARIANTS = [
  { size: 1024, dirSuffix: '.low', jsonSuffix: '.model3.low.json' },
  { size: 2048, dirSuffix: '.low2048', jsonSuffix: '.model3.low2048.json' }
];

async function generateTextureVariant(dstDir, variant) {
  try {
    const { default: sharp } = await import('sharp');
    const modelJsonPath = path.join(dstDir, '大肥鱼.model3.json');
    if (!fs.existsSync(modelJsonPath)) return;
    const modelJson = readJSON(modelJsonPath);
    const textures = (modelJson.FileReferences && modelJson.FileReferences.Textures) || [];
    if (!textures.length) return;
    const lowTextures = [];
    for (const rel of textures) {
      const src = path.join(dstDir, rel);
      if (!fs.existsSync(src)) { lowTextures.push(rel); continue; }
      const parsed = path.parse(rel);           // dir "大肥鱼.4096", base "texture_00.png"
      const lowDir = path.join(dstDir, parsed.dir + variant.dirSuffix);
      fs.mkdirSync(lowDir, { recursive: true });
      const dst = path.join(lowDir, parsed.base);
      const meta = await sharp(src).metadata();
      if (meta.width && meta.width <= variant.size && meta.height <= variant.size) {
        fs.copyFileSync(src, dst);
      } else {
        await sharp(src).resize(variant.size, variant.size, { fit: 'inside', withoutEnlargement: true }).png().toFile(dst);
      }
      lowTextures.push(parsed.dir + variant.dirSuffix + '/' + parsed.base);
    }
    const lowJson = JSON.parse(JSON.stringify(modelJson));
    lowJson.FileReferences.Textures = lowTextures;
    const lowPath = modelJsonPath.replace(/\.model3\.json$/, variant.jsonSuffix);
    writeJSON(lowPath, lowJson);
    console.log(`  ${variant.size}px texture model -> ${path.basename(lowPath)} (${lowTextures.length} textures)`);
  } catch (err) {
    console.warn(`[texture] ${variant.size}px variant skipped:`, err.message);
  }
}

async function generateTextureVariants(dstDir) {
  for (const variant of TEXTURE_VARIANTS) await generateTextureVariant(dstDir, variant);
}

/** 读取 motion3.json 每条曲线在动画结束时的值 */
function endValues(motion) {
  const out = {};
  for (const curve of motion.Curves) {
    if (curve.Target !== 'Parameter') continue;
    const s = curve.Segments;
    let i = 2;               // s[0]=t0, s[1]=v0
    let value = s[1];
    while (i < s.length) {
      const type = s[i];
      if (type === 1) { i += 7; value = s[i - 1]; }   // bezier: type + 4 ctrl + time + value
      else { i += 3; value = s[i - 1]; }               // linear / stepped / inverse stepped
    }
    out[curve.Id] = value;
  }
  return out;
}

if (!fs.existsSync(path.join(SRC, 'Animation'))) {
  console.error('❌ 模型源未找到:', SRC);
  console.error('');
  console.error('请先下载免费配布模型「大肥鱼 (DeepSeek-chan)」，然后通过环境变量指定其路径：');
  console.error('  PowerShell:  $env:LIVE2D_SOURCE = "D:\\path\\to\\DeepSeek"');
  console.error('  CMD:         set LIVE2D_SOURCE=D:\\path\\to\\DeepSeek');
  console.error('');
  console.error('模型获取方式见 README「模型与许可」章节，请遵守免费配布协议。');
  process.exit(1);
}
if (fs.existsSync(DST)) fs.rmSync(DST, { recursive: true, force: true });
copyDir(SRC, DST);

// 1) 表情：为每个表情加上更利落的淡入淡出时间（原文件没有该字段，库默认 1s）
const expDir = path.join(DST, 'Exp3');
const expressionFiles = fs.readdirSync(expDir).filter(f => f.endsWith('.exp3.json'));
const expressions = [];
for (const file of expressionFiles) {
  const p = path.join(expDir, file);
  const json = readJSON(p);
  json.FadeInTime = 0.18;
  json.FadeOutTime = 0.25;
  writeJSON(p, json);
  const base = file.replace(/\.exp3\.json$/, '');
  expressions.push({ id: base, label: EXPRESSION_LABELS[base] || base, file: `Exp3/${file}` });
}

// 2) 动作：关闭原文件的 Loop（它们原本全是 true，会无限循环），记录参数终值用于“保持姿势”表情
const animDir = path.join(DST, 'Animation');
const animFiles = fs.readdirSync(animDir).filter(f => f.endsWith('.motion3.json'));
const motions = [];
const holdExpressions = [];
const gestures = {};
for (const file of animFiles) {
  const p = path.join(animDir, file);
  const json = readJSON(p);
  const base = file.replace(/\.motion3\.json$/, '');
  const meta = MOTION_META[base] || { label: base, group: 'idle' };
  json.Meta.Loop = false;
  if (json.Meta.Duration > 6) json.Meta.Loop = false;
  // Gestures ("切出来"/"切回") are very short (~1.1s) and used to snap the arm into
  // place, reading as a bug. Give them a gentle fade so the hand raises/lowers
  // smoothly instead of jumping. Long motions (idle) keep their natural timing.
  if (meta.group === 'gesture') {
    json.Meta.FadeInTime = 0.25;
    json.Meta.FadeOutTime = 0.3;
  }
  writeJSON(p, json);
  motions.push({ id: base, label: meta.label, group: meta.group, duration: json.Meta.Duration });
  if (meta.direction === 'on') {
    const end = endValues(json);
    const holdName = `__hold_${base}`;
    const params = Object.entries(end).map(([Id, Value]) => ({ Id, Value, Blend: 'Overwrite' }));
    writeJSON(path.join(expDir, `${holdName}.exp3.json`), {
      Type: 'Live2D Expression',
      FadeInTime: 0.08,
      FadeOutTime: 0.12,
      Parameters: params
    });
    holdExpressions.push({ id: holdName, label: meta.label, file: `Exp3/${holdName}.exp3.json` });
    gestures[meta.gesture] = gestures[meta.gesture] || { id: meta.gesture, label: GESTURE_LABELS[meta.gesture] || meta.gesture };
    gestures[meta.gesture][meta.direction] = base;
    gestures[meta.gesture].hold = holdName;
  } else if (meta.direction === 'off') {
    gestures[meta.gesture] = gestures[meta.gesture] || { id: meta.gesture, label: GESTURE_LABELS[meta.gesture] || meta.gesture };
    gestures[meta.gesture].off = base;
  }
}

// 3) 更新 model3.json（保留原 Moc/Textures/Physics/DisplayInfo，并追加 Expressions + Motions）
const modelJsonPath = path.join(DST, '大肥鱼.model3.json');
const modelJson = readJSON(modelJsonPath);
const allExpressions = [...expressions, ...holdExpressions];
modelJson.FileReferences.Expressions = allExpressions.map(e => ({ Name: e.id, File: e.file }));
const motionGroups = {};
for (const m of motions) {
  motionGroups[m.group] = motionGroups[m.group] || [];
  motionGroups[m.group].push({ Name: m.id, File: `Animation/${m.id}.motion3.json` });
}
modelJson.FileReferences.Motions = motionGroups;
writeJSON(modelJsonPath, modelJson);

// 3.5) 降采样贴图变体（1024 / 2048）+ 对应的 model3 文件（不动原图）
await generateTextureVariants(DST);

// 4) 写入渲染进程使用的清单
const manifest = {
  name: '大肥鱼 (DeepSeek-chan)',
  modelFile: '大肥鱼.model3.json',
  modelFileLow: '大肥鱼.model3.low.json',
  modelFiles: {
    full: '大肥鱼.model3.json',
    '1024': '大肥鱼.model3.low.json',
    '2048': '大肥鱼.model3.low2048.json'
  },
  expressions: expressions.map(({ id, label }) => ({ id, label })),
  motions,
  gestures
};
fs.mkdirSync(path.join(ROOT, 'src', 'renderer', 'pet'), { recursive: true });
writeJSON(path.join(ROOT, 'src', 'renderer', 'pet', 'model-manifest.json'), manifest);

// 5) 图标：从预览图生成 icon.png / icon.ico（多尺寸 PNG 打包的 ICO）
async function makeIcons() {
  try {
    const { default: sharp } = await import('sharp');
    const preview = path.join(DST, '大肥鱼.png');
    if (!fs.existsSync(preview)) return;
    const iconPng = path.join(ROOT, 'assets', 'icon.png');
    await sharp(preview).resize(256, 256, { fit: 'cover' }).png().toFile(iconPng);
    const sizes = [16, 24, 32, 48, 64, 128, 256];
    const pngs = await Promise.all(sizes.map(s => sharp(preview).resize(s, s, { fit: 'cover' }).png().toBuffer()));
    const header = Buffer.alloc(6); header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(sizes.length, 4);
    const entries = []; let offset = 6 + 16 * sizes.length;
    sizes.forEach((s, i) => {
      const e = Buffer.alloc(16);
      e[0] = s >= 256 ? 0 : s; e[1] = s >= 256 ? 0 : s; e[2] = 0; e[3] = 0;
      e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
      e.writeUInt32LE(pngs[i].length, 8); e.writeUInt32LE(offset, 12);
      entries.push(e); offset += pngs[i].length;
    });
    fs.writeFileSync(path.join(ROOT, 'assets', 'icon.ico'), Buffer.concat([header, ...entries, ...pngs]));
  } catch (err) {
    console.warn('[icon] skipped:', err.message);
  }
}
await makeIcons();

console.log(`model prepared: ${expressions.length} expressions (+${holdExpressions.length} hold), ${motions.length} motions, ${Object.keys(gestures).length} gestures`);
console.log('manifest ->', 'src/renderer/pet/model-manifest.json');
