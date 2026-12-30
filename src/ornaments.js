// Ornament shapes as 2D outlines, carved into the front of the frame. Each
// shape is a list of convex outlines (counter-clockwise). An entry may also be
// { poly, bite }: the outline with a bite taken out of it. Corner shapes use
// (u, v), running from the corner along the two rails; top shapes use (x, y)
// from the middle of the top rail. Sizes suit a 20 mm rail and are scaled.

export const circle = (cx, cy, r, n = 40) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + 0.043; // turned a touch, so no point lands exactly on a frame edge
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Convex hull of 2D points, counter-clockwise. */
export function hullPoly(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return half(p).concat(half(p.reverse()));
}

const petal = (cx, cy, len, wid, ang, n = 20) => circle(0, 0, 1, n).map(([x, y]) => {
  const a = (x * len) / 2; const b = (y * wid * (1 - 0.35 * x)) / 2;
  return [cx + a * Math.cos(ang) - b * Math.sin(ang), cy + a * Math.sin(ang) + b * Math.cos(ang)];
});
const star = (cx, cy, r, turn = Math.PI / 2, q = 0.5) => Array.from({ length: 5 }, (_, i) => {
  const a = turn + (i / 5) * Math.PI * 2; const h = Math.PI / 5;
  return [[cx, cy], [cx + r * q * Math.cos(a - h), cy + r * q * Math.sin(a - h)], [cx + r * Math.cos(a), cy + r * Math.sin(a)], [cx + r * q * Math.cos(a + h), cy + r * q * Math.sin(a + h)]];
});
const heart = (cx, cy, r, ang = 0) => [-1, 1].map((k) => hullPoly([...circle(k * 0.5, 0.3, 0.58, 24), [0, -1]]).map(([x, y]) => [
  cx + (x * Math.cos(ang) - y * Math.sin(ang)) * r, cy + (x * Math.sin(ang) + y * Math.cos(ang)) * r]));
const ray = (a, r0, r1, w) => {
  const e = [Math.cos(a), Math.sin(a)]; const n = [-e[1], e[0]];
  return hullPoly([[e[0] * r0 + n[0] * w * 0.4, e[1] * r0 + n[1] * w * 0.4], [e[0] * r0 - n[0] * w * 0.4, e[1] * r0 - n[1] * w * 0.4], [e[0] * r1 - n[0] * w, e[1] * r1 - n[1] * w], [e[0] * (r1 + w * 0.7), e[1] * (r1 + w * 0.7)], [e[0] * r1 + n[0] * w, e[1] * r1 + n[1] * w]]);
};
// The two arms differ by a hair, so their edges never meet exactly on the mitre.
const both = (list) => list.concat(list.map((q) => q.map(([u, v]) => [v * 1.003 + 0.013, u * 1.002]).reverse()));

export const CORNER_ART = {
  leaf: () => [...both([[4, 15], [13, 13.6], [22, 12]].flatMap(([u, l]) => [petal(u + 3.4, 3, l, 7, 0.6), petal(u + 3.4, -3, l, 7, -0.6)]).concat([petal(33, 0, 13, 6.4, 0)])), circle(0, 0, 5, 30)],
  fan: () => [...Array.from({ length: 7 }, (_, k) => ray((k / 6) * (Math.PI / 2), 6, k % 2 ? 19 : 25, 2.9)), circle(0, 0, 6.6, 36)],
  bloom: () => [...Array.from({ length: 6 }, (_, k) => { const a = (k * Math.PI) / 3 + Math.PI / 12; return petal(6.6 * Math.cos(a), 6.6 * Math.sin(a), 11.4, 8, a + Math.PI); }), circle(0, 0, 3.8, 26), ...both([petal(19, 2, 12, 6.6, 0.35), petal(28, -1.4, 10, 5.6, -0.3)])],
  star: () => [...star(0, 0, 11, (5 * Math.PI) / 4), ...both([...star(20, 0, 6.4, 0), ...star(33, 0, 4.6, 0)])],
  heart: () => [...heart(0, 0, 9, Math.PI * 0.75), ...both([...heart(20, 0, 5.6, 0), ...heart(32, 0, 4.4, 0)])],
  bead: () => [circle(0, 0, 8.4, 44), ...both([13.5, 21.4, 28.4, 34.6].map((u, k) => circle(u, 0, 4 - k * 0.45, 28)))],
};

export const CREST_ART = {
  sunrise: () => [...Array.from({ length: 9 }, (_, k) => ray((k / 8) * Math.PI, 7, k % 2 ? 15.5 : 21, 2.7)), hullPoly(circle(0, 0, 9, 48).map(([x, y]) => [x, Math.max(-3.4, y)]))],
  crown: () => [...[[-13, 14, 7], [0, 20, 7.6], [13, 14, 7]].flatMap(([x, h, w]) => [hullPoly([[x - w, 1], [x + w, 1], [x * 1.14, h]]), circle(x * 1.14, h, 3, 24)]), rect(-20.5, -4.6, 20.5, 3.4)],
  laurel: () => [...[-1, 1].flatMap((k) => [6, 13, 20, 27].flatMap((u, j) => { const y = j * j * 0.5; const lean = (w) => (k > 0 ? w : Math.PI - w); const a = 0.2 + j * 0.13; return [petal(k * (u + 1.6), y + 3, 12.6, 6, lean(a + 0.6)), petal(k * (u + 2.4), y - 2.8, 12.6, 6, lean(a - 0.5))]; })), circle(0, 0, 4.6, 30)],
  ears: () => [-1, 1].flatMap((k) => [hullPoly([[k * 29, 1], [k * 7, 1], ...circle(k * 21.5, 23, 1.8, 14)]), hullPoly([[k * 24, 6.4], [k * 13.6, 6.4], ...circle(k * 20.6, 16.4, 0.9, 10)])]),
  bow: () => [...[-1, 1].flatMap((k) => [hullPoly([[k * 6, 0], [k * 2, -2], ...circle(k * 13, -9, 2.2, 14)]), hullPoly([[k * 1, -2.4], [k * 1, 2.4], ...circle(k * 18, 5.4, 5.4, 26), ...circle(k * 18, -3.4, 4.4, 26)])]), circle(0, 0, 5, 30)],
  moon: () => [{ poly: circle(0, 5, 12, 60), bite: circle(6, 9.4, 9.6, 52) }, ...star(-22, 0, 6.6), ...star(22, 0, 6.6), ...star(-34, 0, 4.4), ...star(34, 0, 4.4)],
  heart: () => [...heart(0, 3.4, 12), ...heart(-20, 0, 6), ...heart(20, 0, 6)],
};

/** All the carved shapes of a frame, in frame coordinates. */
export function placeArt({ corners, crest, OX, OY, mid, s }) {
  const SX = [-1, 1, 1, -1]; const SY = [1, 1, -1, -1]; const out = [];
  corners.forEach((name, i) => {
    if (!CORNER_ART[name]) return;
    for (const q of CORNER_ART[name]()) {
      const o = q.map(([u, v]) => [SX[i] * (OX - mid - u * s), SY[i] * (OY - mid - v * s)]);
      out.push({ poly: SX[i] === SY[i] ? o : o.reverse(), where: i });
    }
  });
  if (CREST_ART[crest]) {
    const to = (q) => q.map(([x, y]) => [x * s, OY - mid + y * s]);
    for (const q of CREST_ART[crest]()) out.push(q.poly ? { poly: to(q.poly), bite: to(q.bite), where: 'top' } : { poly: to(q), where: 'top' });
  }
  return out;
}
