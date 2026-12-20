// Window layout constants + position helpers (pure functions, unit-testable without Electron).
// Head+chest view is ~1.49:1 (2384x1600), so the base window is slightly wide.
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
  // No [0,1] clamp: the pet may be dragged off-screen, but the saved coordinate
  // should still track the true position so it round-trips exactly.
  return { x: nx, y: ny };
}

module.exports = { BASE_WIDTH, BASE_HEIGHT, computeBounds, capturePosition };
