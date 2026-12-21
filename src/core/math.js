export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const dist2 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };
export const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
export const TAU = Math.PI * 2;
export function angDiff(a, b) {
  let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d;
}
export const deg = (d) => (d * Math.PI) / 180;

// Isométrico 2:1 — tile 64x32
export const TILE_W = 64, TILE_H = 32;
export const isoX = (x, y) => (x - y) * (TILE_W / 2);
export const isoY = (x, y) => (x + y) * (TILE_H / 2);
export const screenToIso = (sx, sy) => ({
  x: (sx / (TILE_W / 2) + sy / (TILE_H / 2)) / 2,
  y: (sy / (TILE_H / 2) - sx / (TILE_W / 2)) / 2,
});
