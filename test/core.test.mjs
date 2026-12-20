// Test the pure functions: layout math and settings normalization.
import test from 'node:test';
import assert from 'node:assert';
import { computeBounds, capturePosition, BASE_WIDTH, BASE_HEIGHT } from '../src/main/layout.cjs';
import { normalize } from '../src/main/settings-store.cjs';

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
