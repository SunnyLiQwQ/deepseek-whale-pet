// Test the pure functions: layout math and settings normalization.
import test from 'node:test';
import assert from 'node:assert';
import { computeBounds, capturePosition, BASE_WIDTH, BASE_HEIGHT } from '../src/main/layout.cjs';
import { normalize } from '../src/main/settings-store.cjs';
import { enforceVisibilityPatch } from '../src/shared/settings.cjs';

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
