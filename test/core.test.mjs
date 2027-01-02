// Test the pure functions: layout math and settings normalization.
import test from 'node:test';
import assert from 'node:assert';
import { computeBounds, capturePosition, BASE_WIDTH, BASE_HEIGHT } from '../src/main/layout.cjs';
import { normalize } from '../src/main/settings-store.cjs';
import { enforceVisibilityPatch, applyPerformancePatch, LOW_POWER_PRESET, NORMAL_PRESET, effectivePerformance } from '../src/shared/settings.cjs';

const WA = { x: 0, y: 0, width: 1920, height: 1040 };

test('computeBounds clamps to work area', () => {
  const b = computeBounds(WA, { x: 0.86, y: 0.8 }, 0.9);
  assert.strictEqual(b.width, Math.round(BASE_WIDTH * 0.9));
  assert.strictEqual(b.height, Math.round(BASE_HEIGHT * 0.9));
  assert.ok(b.x >= 0 && b.x + b.width <= WA.width);
  assert.ok(b.y >= 0 && b.y + b.height <= WA.height);
});

test('capturePosition round-trips', () => {
  const b = computeBounds(WA, { x: 0.86, y: 0.8 }, 0.9);
  const p = capturePosition(b, WA);
  assert.ok(Math.abs(p.x - 0.86) < 0.01);
  assert.ok(Math.abs(p.y - 0.8) < 0.01);
});

test('normalize clamps out-of-range values', () => {
  const s = normalize({ scale: 9, zOrder: 99, position: { x: -50, y: 50 } });
  assert.strictEqual(s.scale, 1.8);
  assert.strictEqual(s.zOrder, 2);
  assert.strictEqual(s.position.x, -10);
  assert.strictEqual(s.position.y, 10);
});

test('normalize keeps off-screen position (outside 0..1)', () => {
  const s = normalize({ position: { x: 1.5, y: -0.3 } });
  assert.strictEqual(s.position.x, 1.5);
  assert.strictEqual(s.position.y, -0.3);
});

test('normalize keeps zOrder=0 (bottom) as a valid value', () => {
  const s = normalize({ zOrder: 0 });
  assert.strictEqual(s.zOrder, 0);
  const s1 = normalize({ zOrder: 1 });
  assert.strictEqual(s1.zOrder, 1);
  const s2 = normalize({ zOrder: 2 });
  assert.strictEqual(s2.zOrder, 2);
});

test('normalize fills defaults', () => {
  const s = normalize({});
  assert.strictEqual(s.scale, 0.8);
  assert.strictEqual(s.zOrder, 2);
  assert.strictEqual(s.reactionLevel, 1);
  assert.strictEqual(s.theme, 'white');
  assert.strictEqual(s.locked, false);
  assert.strictEqual(s.lookAtCursor, true);
});

test('visibility rules: hiding the pet forces the tray on', () => {
  const p = enforceVisibilityPatch({ visible: false });
  assert.strictEqual(p.visible, false);
  assert.strictEqual(p.showTray, true);
  // A stored state with both hidden resolves to "tray hidden, pet visible".
  const s = normalize({ visible: false, showTray: false });
  assert.strictEqual(s.visible, true);
  assert.strictEqual(s.showTray, false);
  assert.strictEqual(s.passthrough, false);
  // Hidden pet + visible tray stays hidden (and is recoverable).
  const s2 = normalize({ visible: false, showTray: true });
  assert.strictEqual(s2.visible, false);
  assert.strictEqual(s2.showTray, true);
});

test('visibility rules: hiding the tray shows the pet and disables stealth', () => {
  const p = enforceVisibilityPatch({ showTray: false });
  assert.strictEqual(p.showTray, false);
  assert.strictEqual(p.visible, true);
  assert.strictEqual(p.passthrough, false);
  // Conflicting patch (e.g. imported config): hiding the tray wins.
  const both = enforceVisibilityPatch({ showTray: false, visible: false, passthrough: true });
  assert.strictEqual(both.showTray, false);
  assert.strictEqual(both.visible, true);
  assert.strictEqual(both.passthrough, false);
  // Stored stealth without a tray is normalized to a clickable pet with tray hidden.
  const s = normalize({ showTray: false, passthrough: true });
  assert.strictEqual(s.showTray, false);
  assert.strictEqual(s.visible, true);
  assert.strictEqual(s.passthrough, false);
});

test('visibility rules: stealth forces the tray on', () => {
  const p = enforceVisibilityPatch({ passthrough: true });
  assert.strictEqual(p.passthrough, true);
  assert.strictEqual(p.showTray, true);
  const s = normalize({ showTray: true, visible: true, passthrough: true });
  assert.strictEqual(s.passthrough, true);
  assert.strictEqual(s.showTray, true);
});

test('visibility rules: stealth mode does not allow hiding the pet', () => {
  const s = normalize({ passthrough: true, visible: false, showTray: true });
  assert.strictEqual(s.visible, true);
  assert.strictEqual(s.showTray, true);
  assert.strictEqual(s.passthrough, true);
  const hide = enforceVisibilityPatch({ visible: false }, { passthrough: true, visible: true, showTray: true });
  assert.strictEqual(hide.visible, true);
  assert.strictEqual(hide.showTray, true);
  const on = enforceVisibilityPatch({ passthrough: true }, { passthrough: false, visible: false, showTray: true });
  assert.strictEqual(on.passthrough, true);
  assert.strictEqual(on.visible, true);
  assert.strictEqual(on.showTray, true);
  // Hiding the tray still wins and turns stealth off.
  const tray = enforceVisibilityPatch({ showTray: false, passthrough: true }, { passthrough: false, visible: true, showTray: true });
  assert.strictEqual(tray.showTray, false);
  assert.strictEqual(tray.passthrough, false);
  assert.strictEqual(tray.visible, true);
});

test('performance: legacy lowPower config maps to the low-power preset', () => {
  const s = normalize({ lowPower: true });
  assert.strictEqual(s.lowPower, true);
  assert.strictEqual(s.perfEnabled, true);
  assert.strictEqual(s.textureSize, '1024');
  assert.strictEqual(s.idleFps, 15);
  assert.strictEqual(s.activeFps, 30);
  assert.strictEqual(s.cursorPollMs, 66);
  const n = normalize({});
  assert.strictEqual(n.lowPower, false);
  assert.strictEqual(n.perfEnabled, false);
  assert.strictEqual(n.textureSize, 'full');
  assert.strictEqual(n.idleFps, 60);
  assert.strictEqual(n.activeFps, 60);
  assert.strictEqual(n.cursorPollMs, 16);
  // Previous-version configs that already contain performance fields stay active.
  const custom = normalize({ lowPower: false, textureSize: '1024', idleFps: 15, activeFps: 60, cursorPollMs: 16 });
  assert.strictEqual(custom.perfEnabled, true);
  assert.strictEqual(custom.lowPower, false);
});

test('performance: lowPower is derived from the four options', () => {
  const notPreset = normalize({ lowPower: true, textureSize: '2048', idleFps: 60, activeFps: 60, cursorPollMs: 33 });
  assert.strictEqual(notPreset.lowPower, false);
  const preset = normalize({ ...LOW_POWER_PRESET });
  assert.strictEqual(preset.lowPower, true);
  const invalid = normalize({ perfEnabled: true, textureSize: '512', idleFps: 17, activeFps: 45, cursorPollMs: 20 });
  assert.strictEqual(invalid.textureSize, 'full');
  assert.strictEqual(invalid.idleFps, 60);
  assert.strictEqual(invalid.activeFps, 60);
  assert.strictEqual(invalid.cursorPollMs, 16);
});

test('performance: toggling lowPower applies/restores the presets', () => {
  const on = applyPerformancePatch({ lowPower: true }, { lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(on.lowPower, true);
  assert.strictEqual(on.perfEnabled, true);
  assert.strictEqual(on.textureSize, '1024');
  assert.strictEqual(on.idleFps, 15);
  assert.strictEqual(on.activeFps, 30);
  assert.strictEqual(on.cursorPollMs, 66);
  const off = applyPerformancePatch({ lowPower: false }, { lowPower: true, perfEnabled: true, ...LOW_POWER_PRESET });
  assert.strictEqual(off.lowPower, false);
  assert.strictEqual(off.perfEnabled, undefined); // master stays on; only lowPower changes
  assert.strictEqual(off.textureSize, 'full');
  assert.strictEqual(off.idleFps, 60);
  assert.strictEqual(off.activeFps, 60);
  assert.strictEqual(off.cursorPollMs, 16);
});

test('performance: editing one option re-derives lowPower', () => {
  const custom = applyPerformancePatch({ idleFps: 20 }, { lowPower: true, ...LOW_POWER_PRESET });
  assert.strictEqual(custom.lowPower, false);
  assert.strictEqual(custom.idleFps, 20);
  assert.strictEqual(custom.textureSize, undefined); // untouched fields stay untouched
  const back = applyPerformancePatch({ idleFps: 15 }, { lowPower: false, textureSize: '1024', idleFps: 20, activeFps: 30, cursorPollMs: 66 });
  assert.strictEqual(back.lowPower, true);
});

test('performance: turning lowPower on enables the master switch', () => {
  const patch = applyPerformancePatch({ lowPower: true }, { perfEnabled: false, lowPower: true, ...LOW_POWER_PRESET });
  assert.strictEqual(patch.perfEnabled, true);
  assert.strictEqual(patch.lowPower, true);
});

test('performance: preset cards apply highest/lowest/custom', () => {
  const perf = applyPerformancePatch({ perfPreset: 'performance' }, { perfEnabled: true, lowPower: true, ...LOW_POWER_PRESET });
  assert.strictEqual(perf.perfEnabled, true);
  assert.strictEqual(perf.lowPower, false);
  assert.strictEqual(perf.textureSize, 'full');
  assert.strictEqual(perf.idleFps, 60);
  assert.strictEqual(perf.activeFps, 60);
  assert.strictEqual(perf.cursorPollMs, 16);
  assert.strictEqual(perf.perfPreset, undefined);
  const low = applyPerformancePatch({ perfPreset: 'lowPower' }, { perfEnabled: true, lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(low.lowPower, true);
  assert.strictEqual(low.textureSize, '1024');
  assert.strictEqual(low.idleFps, 15);
  assert.strictEqual(low.activeFps, 30);
  assert.strictEqual(low.cursorPollMs, 66);
  const custom = applyPerformancePatch({ perfPreset: 'custom' }, { perfEnabled: true, lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(custom.perfEnabled, true);
  assert.strictEqual(custom.lowPower, false);
  assert.strictEqual(custom.textureSize, '2048');
  assert.strictEqual(custom.idleFps, 30);
  assert.strictEqual(custom.activeFps, 60);
  assert.strictEqual(custom.cursorPollMs, 33);
  // Existing custom values are kept when 自定义预设 is selected again.
  const keep = applyPerformancePatch({ perfPreset: 'custom' }, { perfEnabled: true, lowPower: false, textureSize: '1024', idleFps: 20, activeFps: 60, cursorPollMs: 33 });
  assert.strictEqual(keep.textureSize, undefined);
  assert.strictEqual(keep.idleFps, undefined);
  assert.strictEqual(keep.perfEnabled, true);
  // Choosing any preset card enables the master switch.
  const fromOff = applyPerformancePatch({ perfPreset: 'lowPower' }, { perfEnabled: false, lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(fromOff.perfEnabled, true);
  assert.strictEqual(fromOff.lowPower, true);
});

test('performance: master switch off uses the normal preset at runtime', () => {
  const off = effectivePerformance({ perfEnabled: false, ...LOW_POWER_PRESET });
  assert.deepStrictEqual(off, NORMAL_PRESET);
  const on = effectivePerformance({ perfEnabled: true, ...LOW_POWER_PRESET });
  assert.deepStrictEqual(on, LOW_POWER_PRESET);
  // Turning the master switch off resets the stored options to the highest values.
  const patch = applyPerformancePatch({ perfEnabled: false }, { perfEnabled: true, lowPower: true, ...LOW_POWER_PRESET });
  assert.strictEqual(patch.perfEnabled, false);
  assert.strictEqual(patch.lowPower, false);
  assert.strictEqual(patch.textureSize, 'full');
  assert.strictEqual(patch.idleFps, 60);
  assert.strictEqual(patch.activeFps, 60);
  assert.strictEqual(patch.cursorPollMs, 16);
  // A stored config with the master off is normalized the same way.
  const stored = normalize({ perfEnabled: false, ...LOW_POWER_PRESET });
  assert.strictEqual(stored.lowPower, false);
  assert.strictEqual(stored.textureSize, 'full');
  assert.strictEqual(stored.idleFps, 60);
  assert.strictEqual(stored.activeFps, 60);
  assert.strictEqual(stored.cursorPollMs, 16);
  // Turning the master on again starts from the highest values (editable).
  const onAgain = applyPerformancePatch({ perfEnabled: true }, { perfEnabled: false, lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(onAgain.perfEnabled, true);
  assert.strictEqual(onAgain.lowPower, undefined);
  assert.strictEqual(onAgain.textureSize, undefined);
});
