// Test the pure functions: layout math and settings normalization.
import test from 'node:test';
import assert from 'node:assert';
import { computeBounds, capturePosition, BASE_WIDTH, BASE_HEIGHT } from '../src/main/layout.cjs';
import { normalize, merge, validateConfigSettings } from '../src/main/settings-store.cjs';
import { enforceVisibilityPatch, applyPerformancePatch, LOW_POWER_PRESET, NORMAL_PRESET, effectivePerformance, effectivePerfMode, stripPerfPatch } from '../src/shared/settings.cjs';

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

test('performance: legacy configs migrate to explicit modes', () => {
  const low = normalize({ lowPower: true });
  assert.strictEqual(low.perfEnabled, true);
  assert.strictEqual(low.perfMode, 'lowPower');
  assert.strictEqual(low.lowPower, true);
  assert.strictEqual(low.textureSize, '1024');
  assert.strictEqual(low.idleFps, 15);
  assert.strictEqual(low.activeFps, 30);
  assert.strictEqual(low.cursorPollMs, 66);
  const fresh = normalize({});
  assert.strictEqual(fresh.perfEnabled, false);
  assert.strictEqual(fresh.perfMode, 'performance');
  assert.strictEqual(fresh.lowPower, false);
  assert.strictEqual(fresh.textureSize, 'full');
  assert.strictEqual(fresh.idleFps, 60);
  assert.strictEqual(fresh.activeFps, 60);
  assert.strictEqual(fresh.cursorPollMs, 16);
  // Previous-version configs with performance fields keep custom values active.
  const custom = normalize({ lowPower: false, textureSize: '1024', idleFps: 15, activeFps: 60, cursorPollMs: 16 });
  assert.strictEqual(custom.perfEnabled, true);
  assert.strictEqual(custom.perfMode, 'custom');
  assert.strictEqual(custom.lowPower, false);
  assert.strictEqual(custom.textureSize, '1024');
  const prevLow = normalize({ perfEnabled: true, lowPower: true, textureSize: '1024', idleFps: 15, activeFps: 30, cursorPollMs: 66 });
  assert.strictEqual(prevLow.perfMode, 'lowPower');
  assert.strictEqual(prevLow.lowPower, true);
});

test('performance: modes enforce their preset values', () => {
  const perf = normalize({ perfEnabled: true, perfMode: 'performance', ...LOW_POWER_PRESET });
  assert.strictEqual(perf.perfMode, 'performance');
  assert.strictEqual(perf.lowPower, false);
  assert.strictEqual(perf.textureSize, 'full');
  assert.strictEqual(perf.idleFps, 60);
  assert.strictEqual(perf.activeFps, 60);
  assert.strictEqual(perf.cursorPollMs, 16);
  const low = normalize({ perfEnabled: true, perfMode: 'lowPower', ...NORMAL_PRESET });
  assert.strictEqual(low.perfMode, 'lowPower');
  assert.strictEqual(low.lowPower, true);
  assert.strictEqual(low.textureSize, '1024');
  assert.strictEqual(low.idleFps, 15);
  assert.strictEqual(low.activeFps, 30);
  assert.strictEqual(low.cursorPollMs, 66);
  // Custom may hold values equal to a preset and stays custom/editable.
  const customNormal = normalize({ perfEnabled: true, perfMode: 'custom', ...NORMAL_PRESET });
  assert.strictEqual(customNormal.perfMode, 'custom');
  assert.strictEqual(customNormal.lowPower, false);
  assert.strictEqual(customNormal.textureSize, 'full');
  const customLow = normalize({ perfEnabled: true, perfMode: 'custom', ...LOW_POWER_PRESET });
  assert.strictEqual(customLow.perfMode, 'custom');
  assert.strictEqual(customLow.lowPower, false);
  assert.strictEqual(customLow.textureSize, '1024');
  // Master off keeps the stored preset; only the effective runtime values fall back.
  const off = normalize({ perfEnabled: false, perfMode: 'custom', ...LOW_POWER_PRESET });
  assert.strictEqual(off.perfEnabled, false);
  assert.strictEqual(off.perfMode, 'custom');
  assert.strictEqual(off.lowPower, false);
  assert.strictEqual(off.textureSize, '1024');
  assert.strictEqual(off.idleFps, 15);
  assert.strictEqual(off.activeFps, 30);
  assert.strictEqual(off.cursorPollMs, 66);
  assert.deepStrictEqual(effectivePerformance(off), NORMAL_PRESET);
  const invalid = normalize({ perfEnabled: true, perfMode: 'custom', textureSize: '512', idleFps: 17, activeFps: 45, cursorPollMs: 20 });
  assert.strictEqual(invalid.textureSize, 'full');
  assert.strictEqual(invalid.idleFps, 60);
  assert.strictEqual(invalid.activeFps, 60);
  assert.strictEqual(invalid.cursorPollMs, 16);
});

test('performance: preset cards apply their modes', () => {
  const perf = applyPerformancePatch({ perfPreset: 'performance' }, { perfEnabled: true, perfMode: 'lowPower', lowPower: true, ...LOW_POWER_PRESET });
  assert.strictEqual(perf.perfEnabled, true);
  assert.strictEqual(perf.perfMode, 'performance');
  assert.strictEqual(perf.lowPower, false);
  assert.strictEqual(perf.textureSize, 'full');
  assert.strictEqual(perf.idleFps, 60);
  assert.strictEqual(perf.activeFps, 60);
  assert.strictEqual(perf.cursorPollMs, 16);
  assert.strictEqual(perf.perfPreset, undefined);
  const low = applyPerformancePatch({ perfPreset: 'lowPower' }, { perfEnabled: true, perfMode: 'custom', lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(low.perfEnabled, true);
  assert.strictEqual(low.perfMode, 'lowPower');
  assert.strictEqual(low.lowPower, true);
  assert.strictEqual(low.textureSize, '1024');
  assert.strictEqual(low.idleFps, 15);
  assert.strictEqual(low.activeFps, 30);
  assert.strictEqual(low.cursorPollMs, 66);
  // From 性能模式 or 低占用模式, 自定义预设 starts with 性能模式 values.
  for (const prev of [
    { perfEnabled: true, perfMode: 'performance', lowPower: false, ...NORMAL_PRESET },
    { perfEnabled: true, perfMode: 'lowPower', lowPower: true, ...LOW_POWER_PRESET },
  ]) {
    const custom = applyPerformancePatch({ perfPreset: 'custom' }, prev);
    assert.strictEqual(custom.perfEnabled, true);
    assert.strictEqual(custom.perfMode, 'custom');
    assert.strictEqual(custom.lowPower, false);
    assert.strictEqual(custom.textureSize, 'full');
    assert.strictEqual(custom.idleFps, 60);
    assert.strictEqual(custom.activeFps, 60);
    assert.strictEqual(custom.cursorPollMs, 16);
  }
  // Already custom: keep the values.
  const keep = applyPerformancePatch({ perfPreset: 'custom' }, { perfEnabled: true, perfMode: 'custom', lowPower: false, textureSize: '1024', idleFps: 20, activeFps: 60, cursorPollMs: 33 });
  assert.strictEqual(keep.textureSize, '1024');
  assert.strictEqual(keep.idleFps, 20);
  assert.strictEqual(keep.cursorPollMs, 33);
  assert.strictEqual(keep.perfEnabled, true);
  assert.strictEqual(keep.perfMode, 'custom');
  // Choosing any preset card enables the master switch.
  const fromOff = applyPerformancePatch({ perfPreset: 'lowPower' }, { perfEnabled: false, perfMode: 'performance', lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(fromOff.perfEnabled, true);
  assert.strictEqual(fromOff.lowPower, true);
});

test('performance: editing an option switches to custom', () => {
  const fromPerf = applyPerformancePatch({ idleFps: 20 }, { perfEnabled: true, perfMode: 'performance', lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(fromPerf.perfMode, 'custom');
  assert.strictEqual(fromPerf.idleFps, 20);
  assert.strictEqual(fromPerf.lowPower, false);
  assert.strictEqual(fromPerf.textureSize, 'full');
  assert.deepStrictEqual(fromPerf.customPreset, { textureSize: 'full', idleFps: 20, activeFps: 60, cursorPollMs: 16 });
  const fromLow = applyPerformancePatch({ textureSize: '2048' }, { perfEnabled: true, perfMode: 'lowPower', lowPower: true, ...LOW_POWER_PRESET });
  assert.strictEqual(fromLow.perfMode, 'custom');
  assert.strictEqual(fromLow.textureSize, '2048');
  assert.strictEqual(fromLow.lowPower, false);
  assert.strictEqual(fromLow.idleFps, 15);
  assert.deepStrictEqual(fromLow.customPreset, { textureSize: '2048', idleFps: 15, activeFps: 30, cursorPollMs: 66 });
});

test('performance: custom preset survives switching to other modes and back', () => {
  const customValues = { textureSize: '2048', idleFps: 20, activeFps: 30, cursorPollMs: 33 };
  let state = normalize({ perfEnabled: true, perfMode: 'custom', ...customValues });
  assert.deepStrictEqual(state.customPreset, customValues);
  assert.deepStrictEqual(effectivePerformance(state), customValues);
  // custom -> 性能模式 -> custom
  state = normalize(merge(state, applyPerformancePatch({ perfPreset: 'performance' }, state)));
  assert.strictEqual(state.perfMode, 'performance');
  assert.deepStrictEqual(state.customPreset, customValues);
  assert.deepStrictEqual(effectivePerformance(state), NORMAL_PRESET);
  state = normalize(merge(state, applyPerformancePatch({ perfPreset: 'custom' }, state)));
  assert.strictEqual(state.perfMode, 'custom');
  assert.deepStrictEqual(effectivePerformance(state), customValues);
  assert.deepStrictEqual(state.customPreset, customValues);
  // custom -> 低占用模式 -> custom
  state = normalize(merge(state, applyPerformancePatch({ perfPreset: 'lowPower' }, state)));
  assert.strictEqual(state.perfMode, 'lowPower');
  assert.deepStrictEqual(state.customPreset, customValues);
  assert.deepStrictEqual(effectivePerformance(state), LOW_POWER_PRESET);
  state = normalize(merge(state, applyPerformancePatch({ perfPreset: 'custom' }, state)));
  assert.strictEqual(state.perfMode, 'custom');
  assert.deepStrictEqual(effectivePerformance(state), customValues);
  // custom -> 性能模式 -> master off -> master on -> custom
  state = normalize(merge(state, applyPerformancePatch({ perfPreset: 'performance' }, state)));
  state = normalize(merge(state, applyPerformancePatch({ perfEnabled: false }, state)));
  assert.strictEqual(state.perfEnabled, false);
  assert.deepStrictEqual(state.customPreset, customValues);
  assert.deepStrictEqual(effectivePerformance(state), NORMAL_PRESET);
  state = normalize(merge(state, applyPerformancePatch({ perfEnabled: true }, state)));
  assert.strictEqual(state.perfMode, 'performance');
  assert.deepStrictEqual(state.customPreset, customValues);
  state = normalize(merge(state, applyPerformancePatch({ perfPreset: 'custom' }, state)));
  assert.deepStrictEqual(effectivePerformance(state), customValues);
  // Editing inside custom also updates the saved custom preset.
  state = normalize(merge(state, applyPerformancePatch({ idleFps: 15 }, state)));
  assert.deepStrictEqual(state.customPreset, { ...customValues, idleFps: 15 });
  state = normalize(merge(state, applyPerformancePatch({ perfPreset: 'performance' }, state)));
  state = normalize(merge(state, applyPerformancePatch({ perfPreset: 'custom' }, state)));
  assert.deepStrictEqual(effectivePerformance(state), { ...customValues, idleFps: 15 });
});

test('performance: customPreset migration from old custom config and import validation', () => {
  // Old config without customPreset that is in custom mode keeps its active values.
  const migrated = normalize({ perfEnabled: true, perfMode: 'custom', textureSize: '2048', idleFps: 20, activeFps: 30, cursorPollMs: 33 });
  assert.deepStrictEqual(migrated.customPreset, { textureSize: '2048', idleFps: 20, activeFps: 30, cursorPollMs: 33 });
  // Old config without customPreset in performance/lowPower mode starts custom preset from normal values.
  const oldPerf = normalize({ perfEnabled: true, perfMode: 'performance' });
  assert.deepStrictEqual(oldPerf.customPreset, NORMAL_PRESET);
  // Exported customPreset passes import validation; invalid values/keys are rejected.
  const ok = validateConfigSettings({ customPreset: { textureSize: '2048', idleFps: 20, activeFps: 30, cursorPollMs: 33 } });
  assert.strictEqual(ok.errors.length, 0);
  assert.deepStrictEqual(ok.patch.customPreset, { textureSize: '2048', idleFps: 20, activeFps: 30, cursorPollMs: 33 });
  assert.strictEqual(validateConfigSettings({ customPreset: { textureSize: '512' } }).errors.length, 1);
  assert.strictEqual(validateConfigSettings({ customPreset: { idleFps: 10 } }).errors.length, 1);
  assert.strictEqual(validateConfigSettings({ customPreset: { foo: 1 } }).errors.length, 1);
  assert.strictEqual(validateConfigSettings({ customPreset: [] }).errors.length, 1);
  // Invalid stored customPreset fields fall back safely.
  const bad = normalize({ customPreset: { textureSize: '512', idleFps: 17, activeFps: 45, cursorPollMs: 20 } });
  assert.deepStrictEqual(bad.customPreset, NORMAL_PRESET);
});

test('performance: legacy lowPower patches map to modes', () => {
  const on = applyPerformancePatch({ lowPower: true }, { perfEnabled: false, perfMode: 'performance', lowPower: false, ...NORMAL_PRESET });
  assert.strictEqual(on.perfMode, 'lowPower');
  assert.strictEqual(on.perfEnabled, true);
  assert.strictEqual(on.lowPower, true);
  assert.strictEqual(on.textureSize, '1024');
  assert.strictEqual(on.idleFps, 15);
  assert.strictEqual(on.activeFps, 30);
  assert.strictEqual(on.cursorPollMs, 66);
  const off = applyPerformancePatch({ lowPower: false }, { perfEnabled: true, perfMode: 'lowPower', lowPower: true, ...LOW_POWER_PRESET });
  assert.strictEqual(off.perfMode, 'performance');
  assert.strictEqual(off.lowPower, false);
  assert.strictEqual(off.textureSize, 'full');
  assert.strictEqual(off.idleFps, 60);
  assert.strictEqual(off.activeFps, 60);
  assert.strictEqual(off.cursorPollMs, 16);
  const onAgain = applyPerformancePatch({ lowPower: true }, { perfEnabled: false, perfMode: 'lowPower', lowPower: true, ...LOW_POWER_PRESET });
  assert.strictEqual(onAgain.perfEnabled, true);
  assert.strictEqual(onAgain.perfMode, 'lowPower');
  assert.strictEqual(onAgain.lowPower, true);
});

test('performance: master switch off preserves the preset and restores it on re-enable', () => {
  const customPrev = { perfEnabled: true, perfMode: 'custom', lowPower: false, textureSize: '2048', idleFps: 20, activeFps: 30, cursorPollMs: 33 };
  // Turning the master off must not overwrite the saved preset.
  const patch = applyPerformancePatch({ perfEnabled: false }, customPrev);
  assert.strictEqual(patch.perfEnabled, false);
  assert.strictEqual(patch.perfMode, undefined);
  assert.strictEqual(patch.lowPower, false);
  assert.strictEqual(patch.textureSize, undefined);
  assert.strictEqual(patch.idleFps, undefined);
  const offStored = normalize(merge(customPrev, patch));
  assert.strictEqual(offStored.perfEnabled, false);
  assert.strictEqual(offStored.perfMode, 'custom');
  assert.strictEqual(offStored.textureSize, '2048');
  assert.strictEqual(offStored.idleFps, 20);
  assert.strictEqual(offStored.activeFps, 30);
  assert.strictEqual(offStored.cursorPollMs, 33);
  assert.strictEqual(offStored.lowPower, false);
  // Runtime falls back to the highest configuration while off.
  assert.deepStrictEqual(effectivePerformance(offStored), NORMAL_PRESET);
  // UI logic treats the off state as 性能模式 (highest values).
  assert.strictEqual(effectivePerfMode(offStored), 'performance');
  // Turning the master on again restores the saved custom preset as-is.
  const onPatch = applyPerformancePatch({ perfEnabled: true }, offStored);
  const onStored = normalize(merge(offStored, onPatch));
  assert.strictEqual(onStored.perfEnabled, true);
  assert.strictEqual(onStored.perfMode, 'custom');
  assert.strictEqual(onStored.textureSize, '2048');
  assert.strictEqual(onStored.idleFps, 20);
  assert.strictEqual(onStored.activeFps, 30);
  assert.strictEqual(onStored.cursorPollMs, 33);
  assert.deepStrictEqual(effectivePerformance(onStored), { textureSize: '2048', idleFps: 20, activeFps: 30, cursorPollMs: 33 });
  assert.strictEqual(effectivePerfMode(onStored), 'custom');
  // A saved 低占用模式 preset is also kept and restored.
  const lowPrev = normalize({ perfEnabled: true, perfMode: 'lowPower' });
  const lowOff = normalize(merge(lowPrev, applyPerformancePatch({ perfEnabled: false }, lowPrev)));
  assert.strictEqual(lowOff.perfEnabled, false);
  assert.strictEqual(lowOff.perfMode, 'lowPower');
  assert.strictEqual(lowOff.lowPower, false);
  assert.strictEqual(lowOff.textureSize, '1024');
  assert.deepStrictEqual(effectivePerformance(lowOff), NORMAL_PRESET);
  const lowOn = normalize(merge(lowOff, applyPerformancePatch({ perfEnabled: true }, lowOff)));
  assert.strictEqual(lowOn.perfEnabled, true);
  assert.strictEqual(lowOn.perfMode, 'lowPower');
  assert.strictEqual(lowOn.lowPower, true);
  assert.deepStrictEqual(effectivePerformance(lowOn), LOW_POWER_PRESET);
  // Keys sent together with the off switch are ignored, so the preset is preserved.
  const mixed = applyPerformancePatch({ perfEnabled: false, perfMode: 'performance', textureSize: 'full', idleFps: 60, customPreset: { textureSize: '1024', idleFps: 15, activeFps: 30, cursorPollMs: 66 } }, customPrev);
  assert.strictEqual(mixed.perfMode, undefined);
  assert.strictEqual(mixed.textureSize, undefined);
  assert.strictEqual(mixed.customPreset, undefined);
  assert.strictEqual(mixed.perfEnabled, false);
  assert.deepStrictEqual(effectivePerformance({ perfEnabled: true, perfMode: 'performance', ...LOW_POWER_PRESET }), NORMAL_PRESET);
  assert.deepStrictEqual(effectivePerformance({ perfEnabled: true, perfMode: 'lowPower', ...NORMAL_PRESET }), LOW_POWER_PRESET);
  assert.deepStrictEqual(effectivePerformance({ perfEnabled: true, perfMode: 'custom', ...LOW_POWER_PRESET }), LOW_POWER_PRESET);
});

test('performance: stripPerfPatch removes every performance setting and keeps others', () => {
  const perfPatch = {
    perfEnabled: false, perfMode: 'custom', perfPreset: 'lowPower', lowPower: true,
    textureSize: '1024', idleFps: 15, activeFps: 30, cursorPollMs: 66
  };
  for (const k of Object.keys(perfPatch)) {
    assert.deepStrictEqual(stripPerfPatch({ [k]: perfPatch[k] }), {}, `single perf key ${k} should be stripped`);
  }
  assert.deepStrictEqual(stripPerfPatch({ ...perfPatch, theme: 'black', locked: true }), { theme: 'black', locked: true });
  assert.deepStrictEqual(stripPerfPatch({}), {});
  assert.deepStrictEqual(stripPerfPatch(null), {});
});
