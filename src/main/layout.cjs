// Window layout constants + position helpers (pure functions, unit-testable without Electron).
// Head+shoulders view is ~1.16:1 (2384x2058), so the base window is slightly wide.
const BASE_WIDTH = 380;
const BASE_HEIGHT = 340;

function computeBounds(workArea, position, scale) {
  const width = Math.round(BASE_WIDTH * scale);
  const height = Math.round(BASE_HEIGHT * scale);
  const x = Math.round(workArea.x + position.x * Math.max(0, workArea.width - width));
  const y = Math.round(workArea.y + position.y * Math.max(0, workArea.height - height));
  return { x, y, width, height };
}

function capturePosition(bounds, workArea) {
  const nx = (bounds.x - workArea.x) / Math.max(1, workArea.width - bounds.width);
  const ny = (bounds.y - workArea.y) / Math.max(1, workArea.height - bounds.height);
  return { x: Math.min(1, Math.max(0, nx)), y: Math.min(1, Math.max(0, ny)) };
}

module.exports = { BASE_WIDTH, BASE_HEIGHT, computeBounds, capturePosition };
