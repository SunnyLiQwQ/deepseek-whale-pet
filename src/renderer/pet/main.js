// Pet renderer entry point.
import { PetModel } from './core/model.js';
import { BehaviorController } from './behaviors/behavior.js';
import { pickReaction } from './behaviors/reactions.js';
import { Sidebar } from './ui/sidebar.js';
import { Bubble } from './ui/bubble.js';
import manifest from './model-manifest.json';
import { effectivePerformance, bodyClothesFor } from '../../shared/settings.cjs';

const canvas = document.getElementById('stage');
const root = document.getElementById('app');

// Model assets are served from the project root by the `pet://` protocol. The
// 性能优化 setting chooses between the full atlas and the 2048 / 1024px variants;
// older generated manifests only have modelFile + modelFileLow, so fall back safely.
const modelFiles = manifest.modelFiles || {};
const modelFileFull = modelFiles.full || manifest.modelFile;
const modelFile1024 = modelFiles['1024'] || manifest.modelFileLow || modelFileFull;
const modelFile2048 = modelFiles['2048'] || modelFile1024;
function modelUrlFor(textureSize) {
  const file = textureSize === '1024' ? modelFile1024 : textureSize === '2048' ? modelFile2048 : modelFileFull;
  return `${location.origin}/assets/model/${file}`;
}
const model = new PetModel({ canvas, modelUrl: modelUrlFor('full') });
// Reactions are enabled now that the model renders correctly. Set this to true only
// for a diagnostic neutral-face check.
model.lockDefaultExpression = false;
const behavior = new BehaviorController(model);
const sidebar = new Sidebar({
  container: root,
  isLocked: false,
  zOrder: 0,
  onAction: (action) => handleAction(action),
  onVisibilityChange: () => updateShape()
});
const bubble = new Bubble(document.getElementById('bubble'), {
  onShow: () => updateShape(),
  onHide: () => updateShape()
});

let settings = null;
let themes = null;
let hovered = false;
let dragging = false;
let pointerDownPos = null;
let perfLoading = false; // true while a texture set is being loaded/swapped

// Tell the main process (which locks performance settings and the tray item) and the
// sidebar button about the texture loading state.
function reportPerfLoading(loading) {
  perfLoading = !!loading;
  sidebar.setPerfLoading(perfLoading);
  if (window.pet.setPerfLoading) window.pet.setPerfLoading(perfLoading);
}

// Apply the sidebar/bubble theme (CSS variables on :root).
function applyTheme(themeId, themes) {
  const t = themes && themes[themeId] && themes[themeId].sidebar;
  if (!t) return;
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(t)) {
    if (v !== undefined) root.setProperty('--' + k, v);
  }
}

// Click-through is handled by trimming the WINDOW SHAPE to the character outline
// (Electron setShape), so transparent regions are not part of the window at all and
// clicks pass through naturally. We no longer toggle setIgnoreMouseEvents — that was
// the source of the "can't drag / sidebar unresponsive" bugs.

let lastShapeRects = null;
let shapeTimer = null;

// True when every rect is within 1px of the previous one. Avoids re-setting the window
// region 20 times a second for sub-pixel movement of the resting sway.
function shapeRectsClose(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (Math.abs(a[i].x - b[i].x) > 1 || Math.abs(a[i].y - b[i].y) > 1
      || Math.abs(a[i].width - b[i].width) > 1 || Math.abs(a[i].height - b[i].height) > 1) return false;
  }
  return true;
}
// Recompute and push the window shape = character outline (+ sidebar and bubble when
// visible). Anything not in the shape is not clickable AND not displayed, so overlays
// must be added here too.
function updateShape() {
  if (!model.ready) return;
  const rects = model.toShapeRects();
  if (sidebar.visible || sidebar.isTransitioning()) {
    const r = sidebar.screenRect();
    // The show/hide transition slides the sidebar 12px in from its edge (left/right/
    // top/bottom), so pad every side to cover the pre- and post-transition positions.
    if (r.width > 0) rects.push({ x: Math.round(r.x - 14), y: Math.round(r.y - 14), width: Math.round(r.width + 28), height: Math.round(r.height + 28) });
  }
  if (bubble.visible) {
    const r = bubble.layoutRect();
    // Generous padding: the .show transition slides the bubble up by 6px, so the
    // shape must cover the pre-transition position too.
    if (r.width > 0) rects.push({ x: Math.round(r.x - 10), y: Math.round(r.y - 10), width: Math.round(r.width + 20), height: Math.round(r.height + 22) });
  }
  // Only push if we actually have rects; otherwise keep the window's default full shape.
  if (!rects.length) return;
  // Skip no-op pushes so the periodic refresh below doesn't churn SetWindowRgn.
  // (shapeRectsClose already covers exact equality within its 1px tolerance; this
  // avoids allocating a JSON string on every refresh.)
  if (shapeRectsClose(rects, lastShapeRects)) return;
  lastShapeRects = rects;
  window.pet.setShape(rects);
}

// The shape only needs to follow the character quickly while it is animating. When
// the configured idle frame rate is low, a slower shape refresh is plenty.
function scheduleShapeRefresh() {
  if (shapeTimer) clearTimeout(shapeTimer);
  const delay = model.shapeRefreshDelay();
  shapeTimer = setTimeout(() => {
    shapeTimer = null;
    if (model.ready) updateShape();
    scheduleShapeRefresh();
  }, delay);
}

// Called from cursor poll: drives gaze (always) and sidebar show/hide (unless in
// passthrough mode, where the sidebar must never appear).
function updateHover(c) {
  const px = (c.nx * 0.5 + 0.5) * c.windowW;
  const py = (c.ny * 0.5 + 0.5) * c.windowH;
  const onPet = model.ready && model.isOpaqueAt(px, py);

  // In passthrough mode the pet never reacts to the mouse: no sidebar, no hover state.
  if (settings && settings.passthrough) {
    if (hovered) { hovered = false; sidebar.hide(); }
    return;
  }

  const r = sidebar.rectWithPadding(10);
  const sideRect = { x: r.x + c.windowX, y: r.y + c.windowY, width: r.width, height: r.height };
  const onSidebar = sidebar.visible && pointInRect(c.x, c.y, sideRect);

  if (onPet) {
    if (!hovered) { hovered = true; sidebar.show(); updateShape(); }
  } else if (onSidebar) {
    if (!hovered) { hovered = true; sidebar.show(); updateShape(); }
    else sidebar.show(); // re-assert (cancel pending hide)
  } else if (hovered) {
    hovered = false;
    sidebar.scheduleHide();
  }
}

function pointInRect(x, y, r) {
  return r && x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
}

// ---------------------------------------------------------------- bootstrap
async function bootstrap() {
  const boot = await window.pet.getBootstrap();
  settings = boot.settings;
  themes = boot.themes;
  applyTheme(settings.theme, themes);
  behavior.applySettings(settings);
  sidebar.applySettings(settings);
  // Pick the texture set and frame caps before the model loads. When 开启性能优化 is
  // off the stored options are ignored and the normal preset is used.
  const perf = effectivePerformance(settings);
  model.modelUrl = modelUrlFor(perf.textureSize);
  model.setFrameRates(perf.idleFps, perf.activeFps);
  model.setBodyClothes(bodyClothesFor(settings.bodySize));
  model.setShowTail(settings.showTail);

  window.pet.onSettings((s) => {
    const prev = settings;
    const prevViewZoom = prev ? prev.viewZoom : undefined;
    const prevPerf = effectivePerformance(prev);
    const nextPerf = effectivePerformance(s);
    settings = s;
    applyTheme(settings.theme, themes);
    behavior.applySettings(s);
    sidebar.applySettings(s);
    if (s.bodySize !== undefined && s.bodySize !== (prev ? prev.bodySize : undefined)) {
      model.setBodyClothes(bodyClothesFor(s.bodySize));
    }
    if (s.showTail !== undefined && s.showTail !== (prev ? prev.showTail : undefined)) {
      model.setShowTail(s.showTail);
    }
    if (s.viewZoom !== undefined && s.viewZoom !== prevViewZoom) {
      model.setViewZoom(s.viewZoom);
    }
    if (nextPerf.textureSize !== prevPerf.textureSize) {
      // Reload with the matching texture set. The model is briefly removed while
      // loading, then the window shape is refreshed once it is back.
      reportPerfLoading(true);
      model.reload(modelUrlFor(nextPerf.textureSize))
        .then(() => updateShape())
        .catch((err) => console.error('[pet] texture reload failed:', err))
        .finally(() => reportPerfLoading(false));
    }
    if (nextPerf.idleFps !== prevPerf.idleFps || nextPerf.activeFps !== prevPerf.activeFps) {
      model.setFrameRates(nextPerf.idleFps, nextPerf.activeFps);
    }
    updateShape();
  });
  window.pet.onCursor((c) => {
    behavior.onCursor(c);
    updateHover(c);
  });

  try {
    reportPerfLoading(true); // initial texture load: lock performance settings
    model.setViewZoom(settings.viewZoom); // set the visible region before init fits
    await model.init();
    model.lookNeutral();
    // No initial idle motion: the resting state is just standing and watching the
    // cursor. Idle actions play on the behavior timer (default every ~45s).
    root.classList.add('ready');
    document.getElementById('loading').style.display = 'none';
    // Trim the window to the character outline once the hit-mask is built.
    setTimeout(() => updateShape(), 200);
    // The window shape is derived from the character's drawable vertices (cheap, no
    // readback). The character moves (gaze sway, idle motions, the click squash), so
    // refresh the outline frequently to keep it tracking the model without clipping.
    scheduleShapeRefresh();
  } catch (err) {
    console.error('[pet] model load failed:', err);
    document.getElementById('loading').textContent = '模型加载失败: ' + (err && err.message ? err.message : err);
  } finally {
    reportPerfLoading(false);
  }
}

// ---------------------------------------------------------------- interaction
function handleAction(action) {
  switch (action) {
    case 'lock':
      window.pet.setLocked(!settings.locked);
      break;
    case 'topmost':
      window.pet.updateSettings({ zOrder: settings.zOrder === 2 ? 1 : 2 });
      break;
    case 'passthrough':
      window.pet.updateSettings({ passthrough: !settings.passthrough });
      break;
    case 'lowpower':
      if (perfLoading) break;
      window.pet.updateSettings({ perfEnabled: !settings.perfEnabled });
      break;
    case 'corner':
      window.pet.resetPosition();
      break;
    case 'settings':
      window.pet.openSettings('general');
      break;
    case 'quit':
      window.pet.quit();
      break;
  }
}

// pointerDownPos holds SCREEN coordinates; the window is moved by the ABSOLUTE
// screen delta (screenX - downScreenX). This is stable: screenX does not shift as the
// window moves (unlike clientX, which caused feedback oscillation / jitter).
// All three handlers are window-level for robustness (the canvas fills the window).

window.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (settings && settings.passthrough) return;
  if (e.target && e.target.closest && e.target.closest('#sidebar')) return;
  if (!model.isOpaqueAt(e.clientX, e.clientY)) return;
  pointerDownPos = { x: e.screenX, y: e.screenY, t: Date.now() };
  dragging = false;
  window.pet.dragStart();
});

// Use window-level listeners for move/up so dragging continues even if the pointer
// leaves the canvas (and works robustly across synthetic + real input).
window.addEventListener('pointermove', (e) => {
  // Passthrough mode: never react to the mouse (no sidebar, no drag). Gaze is still
  // driven by the main-process cursor poll, not this event.
  if (settings && settings.passthrough) {
    if (hovered) { hovered = false; sidebar.hide(); }
    return;
  }
  const onPet = model.isOpaqueAt(e.clientX, e.clientY);
  if (onPet !== hovered) {
    hovered = onPet;
    if (onPet) { sidebar.show(); updateShape(); }
    else sidebar.scheduleHide();
  }
  if (pointerDownPos && !settings.locked) {
    const dx = e.screenX - pointerDownPos.x;
    const dy = e.screenY - pointerDownPos.y;
    if (!dragging && Math.hypot(dx, dy) > 4) {
      dragging = true;
    }
    if (dragging) {
      // Absolute screen-space delta (no feedback: screenX is window-independent).
      window.pet.dragBy(dx, dy);
    }
  }
});

window.addEventListener('pointerup', (e) => {
  if (e.button !== 0) return;
  if (settings && settings.passthrough) { pointerDownPos = null; dragging = false; return; }
  // Only clicks that started on the pet itself trigger a reaction (not sidebar clicks
  // or clicks on empty window area).
  if (!pointerDownPos && !dragging) return;
  const wasDrag = dragging;
  const moved = pointerDownPos ? Math.hypot(e.screenX - pointerDownPos.x, e.screenY - pointerDownPos.y) > 4 : false;
  pointerDownPos = null;
  if (wasDrag || moved) {
    dragging = false;
    window.pet.dragEnd();
    return;
  }
  // it was a click -> reaction
  onClick();
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (settings && settings.passthrough) return;
  if (!settings || settings.rightClickSettings === false) return;
  if (model.isOpaqueAt(e.clientX, e.clientY)) {
    window.pet.openSettings('general');
  }
});

function onClick() {
  const reaction = pickReaction(settings && settings.clickExpressions);
  behavior.react();
  // Clicking counts as activity: restart the idle-action countdown.
  behavior.resetIdleTimer();
  // Nothing enabled: still give the squash feedback, but no expression or bubble.
  if (!reaction) return;
  // 动作优先: an in-progress idle action wins over the click expression.
  if (reaction.expression && !behavior.hasIdleExpression()) {
    model.setExpression(reaction.expression);
    setTimeout(() => model.clearExpression(reaction.expression), reaction.holdMs);
  }
  if (settings.bubbles) bubble.say(reaction.text, reaction.holdMs);
}

bootstrap();
