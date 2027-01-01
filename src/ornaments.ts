// Ornament shapes as 2D outlines. Each is raised into a rounded heap on the
// front of the frame.
//
// A shape is one of
//   { poly }        a convex outline, counter-clockwise
//   { poly, bite }  the same with a convex bite taken out of it
//   { cap }         [x0, y0, r0, x1, y1, r1], a stroke with round ends
// and may have `on: 1` or `on: 2`, which carves it on top of the shapes below,
// and `top: 'flat'` or `'sharp'` in place of the usual rounded top.
//
// Corner art uses (u, v), running from the corner along the two rails. Top and
// side art uses (x, y): x along the rail, y towards the outside. (0, 0) is the
// middle of the rail. Sizes suit a 20 mm rail and are scaled with it, so the
// rail runs from y = -10 (the picture) to y = 10 (the outside edge).
//
// Everything here was drawn for this app from general historical motifs.

import type { Outline, Ride, Spot } from './shapes.ts';
import type { Cap, Four, Group, Mark, Move, P2, P3 } from './types.ts';

export const circle = (cx: number, cy: number, r: number, n = 40) => Array.from({ length: n }, (_, i): P2 => {
  const a = (i / n) * Math.PI * 2 + 0.043 + (n % 11) * 0.0017; // turned a touch, so no two outlines share a point
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
export const ellipse = (a: number, b: number, n = 128) => circle(0, 0, 1, n).map(([x, y]): P2 => [x * a, y * b]);
export const rect = (x0: number, y0: number, x1: number, y1: number): P2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Convex hull of 2D points, counter-clockwise. */
export function hullPoly(points: P2[]): P2[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: P2[]) => { const h: P2[] = []; for (const q of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return half(p).concat(half(p.reverse()));
}

const { PI, cos, sin } = Math;
const poly = (q: P2[]): Mark => ({ poly: hullPoly(q) });
const slab = (q: P2[]): Mark => ({ ...poly(q), top: 'flat' }); // a flat top with a sloped rim
const cut = (q: P2[]): Mark => ({ ...poly(q), top: 'sharp' }); // rises to a point, like a cut stone
const dot = (x: number, y: number, r: number, n = 22): Mark => ({ poly: circle(x, y, r, n) });
const on = (list: Mark[], k = 1) => list.map((e): Mark => ({ ...e, on: (e.on || 0) + k }));
/** Move, turn (radians) and scale a list of shapes. */
const put = (list: Mark[], x: number, y: number, a = 0, k = 1) => {
  const f = ([p, q]: P2): P2 => [x + (p * cos(a) - q * sin(a)) * k, y + (p * sin(a) + q * cos(a)) * k];
  return list.map((e) => remap(e, f, k));
};
export const remap = (e: Mark, f: (q: P2) => P2, k = 1): Mark => {
  if (e.cap) { const [x0, y0, r0, x1, y1, r1] = e.cap; return { ...e, cap: [...f([x0, y0]), r0 * k, ...f([x1, y1]), r1 * k] }; }
  return { ...e, poly: hullPoly(e.poly.map(f)), ...(e.bite ? { bite: hullPoly(e.bite.map(f)) } : {}) };
};
/** Mirror left to right, keeping both halves. */
const twin = (list: Mark[]) => list.concat(list.map((e) => remap(e, ([x, y]) => [-x * 1.002 - 0.007, y * 1.001])));
// The two arms differ by a hair, so their edges never meet exactly on the mitre.
const both = (list: Mark[]) => list.concat(list.map((e) => remap(e, ([u, v]) => [v * 1.003 + 0.013, u * 1.002])));

const petal = (cx: number, cy: number, len: number, wid: number, ang: number, n = 18): Mark => ({ poly: circle(0, 0, 1, n).map(([x, y]) => {
  const a = (x * len) / 2; const b = (y * wid * (1 - 0.35 * x)) / 2;
  return [cx + a * cos(ang) - b * sin(ang), cy + a * sin(ang) + b * cos(ang)];
}) });
const star = (cx: number, cy: number, r: number, turn = PI / 2, q = 0.5) => Array.from({ length: 5 }, (_, i): Mark => {
  const a = turn + (i / 5) * PI * 2; const h = PI / 5;
  return { top: 'sharp', poly: [[cx, cy], [cx + r * q * cos(a - h), cy + r * q * sin(a - h)], [cx + r * cos(a), cy + r * sin(a)], [cx + r * q * cos(a + h), cy + r * q * sin(a + h)]] };
});
const heart = (cx: number, cy: number, r: number, ang = 0) => put([-1, 1].map((k) => poly([...circle(k * 0.5, 0.3, 0.58, 24), [0, -1]])), cx, cy, ang, r);
const ray = (a: number, r0: number, r1: number, w: number) => {
  const e = [cos(a), sin(a)]; const n = [-e[1], e[0]];
  return poly([[e[0] * r0 + n[0] * w * 0.4, e[1] * r0 + n[1] * w * 0.4], [e[0] * r0 - n[0] * w * 0.4, e[1] * r0 - n[1] * w * 0.4], [e[0] * r1 - n[0] * w, e[1] * r1 - n[1] * w], [e[0] * (r1 + w * 0.7), e[1] * (r1 + w * 0.7)], [e[0] * r1 + n[0] * w, e[1] * r1 + n[1] * w]]);
};

// --- strokes and the motifs made from them ------------------------------------
const stroke = (pts: P3[]) => pts.slice(1).map((q, i): Mark => ({ cap: [...pts[i], ...q] }));
const curve = (a: P2, b: P2, c: P2, d: P2, r0: number, r1: number, n = 9, belly = 0) => stroke(Array.from({ length: n + 1 }, (_, i): P3 => {
  const t = i / n; const m = 1 - t; const w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
  return [w[0] * a[0] + w[1] * b[0] + w[2] * c[0] + w[3] * d[0], w[0] * a[1] + w[1] * b[1] + w[2] * c[1] + w[3] * d[1], r0 + (r1 - r0) * t + belly * sin(PI * t)];
}));
/** A scroll end: winds in from angle a around a round eye. */
const volute = (cx: number, cy: number, r: number, a: number, way = 1, w = 1.25) => [...stroke(Array.from({ length: 11 }, (_, i): P3 => {
  const t = i / 10; const k = r * (1 - 0.42 * t); const q = a + way * t * PI * 1.55; return [cx + k * cos(q), cy + k * sin(q), w * (1 - 0.1 * t)];
})), dot(cx, cy, r * 0.3 + 0.25, 16)];
/** An S-scroll from the origin along +x, with a volute at the far end. */
const scroll = (len: number, h: number, w = 1.6, r = 4.3) => [...curve([0, 0], [len * 0.3, h * 1.5], [len * 0.62, -h * 1.5], [len - r, r * 0.1], w, 1.25, 10, 0.35), ...volute(len, 0, r, PI, -1)];
/** Petals opening like a fan towards +y, the classical palmette. */
const palmette = (h: number, n = 7, open = 1.36, w = 0.27) => [...Array.from({ length: n }, (_, i) => {
  const a = -open + (2 * open * i) / (n - 1); const l = h * (0.62 + 0.38 * cos(a * 0.9)); return petal(sin(a) * l * 0.55, cos(a) * l * 0.55, l * 0.9, h * w, PI / 2 - a + PI);
}), ...on([dot(0, 0.5, h * 0.2, 26)])];
const fleur = (h: number) => [
  poly([[0, h], [0.1 * h, 0.8 * h], [0.155 * h, 0.6 * h], [0.13 * h, 0.4 * h], [0.05 * h, 0.12 * h], [-0.05 * h, 0.12 * h], [-0.13 * h, 0.4 * h], [-0.155 * h, 0.6 * h], [-0.1 * h, 0.8 * h]]),
  ...twin([...curve([0.09 * h, 0.16 * h], [0.18 * h, 0.72 * h], [0.62 * h, 0.86 * h], [0.5 * h, 0.4 * h], 0.05 * h, 0.06 * h, 9, 0.035 * h), ...curve([0.08 * h, 0.12 * h], [0.12 * h, -0.12 * h], [0.3 * h, -0.16 * h], [0.32 * h, 0], 0.045 * h, 0.055 * h, 5)]),
  poly([[-0.06 * h, 0.12 * h], [0.06 * h, 0.12 * h], [0.075 * h, -0.08 * h], [0, -0.24 * h], [-0.075 * h, -0.08 * h]]),
  ...on([{ cap: [-0.2 * h, 0.15 * h, 0.062 * h, 0.2 * h, 0.15 * h, 0.062 * h] }]),
];
/** A curling leaf: a rib with lobes, from the origin along +x. */
const acanthus = (len: number, h: number, n = 5) => [
  ...Array.from({ length: n }, (_, i) => { const t = (i + 0.4) / n; const l = len * 0.3 * (1.1 - 0.5 * t); const y = h * sin(PI * t) * 0.35; return [petal(len * t + l * 0.3, y + l * 0.34, l, l * 0.5, 0.85), petal(len * t + l * 0.3, y - l * 0.34, l, l * 0.5, -0.85)]; }).flat(),
  petal(len, 0, len * 0.24, len * 0.12, 0), ...on(curve([0, 0], [len * 0.3, h * 0.5], [len * 0.7, h * 0.5], [len, 0], 1.7, 1.15, 7)),
];
const fold = (r: number, n: number, turn: number, out: number, long: number, wide: number) => Array.from({ length: n }, (_, i): Mark => { // broad petals lying across the way out
  const a = turn + (i * 2 * PI) / n; return { poly: circle(0, 0, 1, 20).map(([x, y]) => { const u = r * (out + long * x); const v = r * wide * y * (1 + 0.25 * x); return [u * cos(a) - v * sin(a), u * sin(a) + v * cos(a)]; }) };
});
const rose = (r: number) => [...fold(r, 5, 0.3, 0.58, 0.46, 0.62), ...on(fold(r, 3, 0.9, 0.27, 0.3, 0.46)), ...on(stroke(Array.from({ length: 9 }, (_, i): P3 => { const a = 0.4 + i * 0.85; const q = r * 0.27 * (1 - i / 9.5); return [q * cos(a), q * sin(a), r * 0.085]; })), 2)];
const shell = (r: number, n = 9) => [...Array.from({ length: n }, (_, i): Mark => { const a = 0.12 + ((PI - 0.24) * i) / (n - 1); const l = r * (0.8 + 0.2 * sin(a)); const w = (r * 1.42) / n; return { cap: [cos(a) * r * 0.22, sin(a) * r * 0.12, w * 0.5, cos(a) * (l - w), sin(a) * (l - w), w] }; }), ...on([poly([...circle(0, -0.5, r * 0.27, 24)])])];
const gem = (a: number, b: number) => [{ poly: ellipse(a, b, 34) }, ...on([{ poly: ellipse(a - 2.1, b - 2.1, 28) }])];
const jewel = (x: number, y: number, a: number, b: number) => cut([[x - a, y], [x, y - b], [x + a, y], [x, y + b]]);
const crown = (): Mark[] => [
  ...twin([...curve([15.5, 5], [20, 13], [10, 21], [0.8, 18.5], 1.7, 1.5, 9), ...curve([8, 5], [11, 11], [6, 16], [0.6, 17], 1.4, 1.3, 7)]),
  ...[[-15.5, 9.6, 2.3], [15.5, 9.6, 2.3], [-8.2, 9.4, 1.9], [8.2, 9.4, 1.9], [0, 9.8, 2.2]].map(([x, y, r]) => dot(x, y, r)),
  dot(0, 20.4, 2.8, 24), { cap: [0, 23, 1.25, 0, 27.4, 1.25] }, { cap: [-1.9, 25.6, 1.25, 1.9, 25.6, 1.25] },
  slab([[-16.6, -1.6], [16.6, -1.6], [17.4, 5.6], [-17.4, 5.6]]), ...on([jewel(0, 2, 3.4, 2.5), jewel(-11.6, 2, 2.6, 2.1), jewel(11.6, 2, 2.6, 2.1), dot(-6, 2, 1.7, 18), dot(6, 2, 1.7, 18)]),
];
const beads = (list: P2[], y = 0) => list.map(([x, r]) => dot(x, y, r, 20));

/** What each kind of carving is made of. */
type Art = Record<string, () => Mark[]>;
export const CORNER_ART: Art = {
  leaf: () => [...both([[4, 15], [13, 13.6], [22, 12]].flatMap(([u, l]) => [petal(u + 3.4, 3, l, 7, 0.6), petal(u + 3.4, -3, l, 7, -0.6)]).concat([petal(33, 0, 13, 6.4, 0)])), dot(0, 0, 5, 30)],
  fan: () => [...Array.from({ length: 7 }, (_, k) => ray((k / 6) * (PI / 2), 6, k % 2 ? 19 : 25, 2.9)), dot(0, 0, 6.6, 36)],
  bloom: () => [...Array.from({ length: 6 }, (_, k) => { const a = (k * PI) / 3 + PI / 12; return petal(6.6 * cos(a), 6.6 * sin(a), 11.4, 8, a + PI); }), dot(0, 0, 3.8, 26), ...both([petal(19, 2, 12, 6.6, 0.35), petal(28, -1.4, 10, 5.6, -0.3)])],
  star: () => [...star(0, 0, 11, (5 * PI) / 4), ...both([...star(20, 0, 6.4, 0), ...star(33, 0, 4.6, 0)])],
  heart: () => [...heart(0, 0, 9, PI * 0.75), ...both([...heart(20, 0, 5.6, 0), ...heart(32, 0, 4.4, 0)])],
  bead: () => [dot(0, 0, 8.4, 44), ...both(beads([[13.5, 4], [21.4, 3.55], [28.4, 3.1], [34.6, 2.65]]))],
  regency: () => [...both([...put(scroll(25, 3.4), 8, 0.6), petal(16.5, -5.2, 9, 4.4, -0.35), petal(24, 5, 8, 4, 0.3), ...beads([[40.5, 2.2], [45.4, 1.8]], 0.4)]), ...put(palmette(16), 2.6, 2.6, (3 * PI) / 4)],
  royal: () => [...both([...put(acanthus(27, 3, 5), 9, 0), jewel(42, 0, 4, 3.2), ...beads([[48.4, 1.8]])]), ...put(fleur(21), 4.6, 4.6, (3 * PI) / 4)],
  acanthus: () => [...both(put(acanthus(38, 7, 6), 3, 0)), ...on([...put(palmette(11, 5, 1.2, 0.32), 2, 2, (3 * PI) / 4)])],
  filigree: () => [...both([...put(scroll(20, 4.4, 1.3, 4.4), 4, 1.4), ...put(scroll(13, -3.4, 1.25, 3.4), 27, 0.4), ...curve([9, -2.4], [14, -8], [20, -7], [22, -4.4], 1.15, 1.15, 6), ...beads([[45.4, 1.8]])]), ...on(put(gem(5.2, 5.2), 0, 0)), ...both(curve([-1, -4], [2, -9.4], [8, -9.6], [10.5, -6.6], 1.2, 1.2, 6))],
  rose: () => [...both([petal(13.5, 4, 13, 6.6, 0.5), petal(13.5, -4, 13, 6.6, -0.5), ...put(rose(5.4), 25, 0, 0.4), petal(34.5, 2.2, 9.6, 5, 0.35), petal(34.5, -2.2, 9.6, 5, -0.35)]), ...on(rose(10))],
};

export const CREST_ART: Art = {
  sunrise: () => [...Array.from({ length: 9 }, (_, k) => ray((k / 8) * PI, 7, k % 2 ? 15.5 : 21, 2.7)), poly(circle(0, 0, 9, 48).map(([x, y]) => [x, Math.max(-3.4, y)]))],
  crown: () => [...[[-13, 14, 7], [0, 20, 7.6], [13, 14, 7]].flatMap(([x, h, w]) => [slab([[x - w, 1], [x + w, 1], [x * 1.14, h]]), dot(x * 1.14, h, 3, 24)]), { ...slab(rect(-20.5, -4.6, 20.5, 3.4)), on: 1 }],
  laurel: () => [...twin([6, 13, 20, 27].flatMap((u, j) => { const y = j * j * 0.5; const a = 0.2 + j * 0.13; return [petal(u + 1.6, y + 3, 12.6, 6, a + 0.6), petal(u + 2.4, y - 2.8, 12.6, 6, a - 0.5)]; })), dot(0, 0, 4.6, 30)],
  ears: () => twin([slab([[29, 1], [7, 1], ...circle(21.5, 23, 1.8, 14)]), { ...poly([[24, 6.4], [13.6, 6.4], ...circle(20.6, 16.4, 0.9, 10)]), on: 1 }]),
  bow: () => [...twin([poly([[6, 0], [2, -2], ...circle(13, -9, 2.2, 14)]), poly([[1, -2.4], [1, 2.4], ...circle(18, 5.4, 5.4, 26), ...circle(18, -3.4, 4.4, 26)])]), dot(0, 0, 5, 30)],
  moon: () => [{ poly: circle(0, 5, 12, 60), bite: circle(6, 9.4, 9.6, 52) }, ...twin([...star(22, 0, 6.6), ...star(34, 0, 4.4)])],
  heart: () => [...heart(0, 3.4, 12), ...heart(-20, 0, 6), ...heart(20, 0, 6)],
  regency: () => [...twin([...put(scroll(20, 3.6), 9, 0), petal(15.5, -5.2, 9, 4.4, -0.3), petal(21, 5.4, 9, 4.4, 0.35), ...beads([[36.4, 2.1], [41, 1.7]])]), ...put(palmette(23, 9, 1.42, 0.22), 0, -3)],
  royal: () => [...twin([...put(fleur(15), 28.5, -2.4), ...curve([19, -5], [23, -8.4], [31, -8.4], [35.5, -4.6], 1.25, 1.25, 6), ...beads([[40, 1.9]], -1)]), ...put(crown(), 0, -2)],
  shell: () => [...twin([...put(scroll(17, 3.2), 13, -1.6), petal(18.4, 4.6, 9, 4.6, 0.5), ...beads([[36.6, 2]], -1.4)]), ...put(shell(20, 9), 0, -3)],
  roses: () => [...twin([petal(13.5, 6, 13, 6.4, 0.6), petal(12.5, -5, 11, 5.6, -0.5), ...put(rose(6.8), 22, 0, 0.5), petal(32.4, 2.4, 10.6, 5.4, 0.35), petal(32.2, -2.8, 9.6, 4.8, -0.4)]), ...on(put(rose(11), 0, 3))],
  fleur: () => [...twin([...put(scroll(22, 3.4), 10, -1.4), petal(17, 5, 9, 4.4, 0.4), jewel(38, -1.4, 3.6, 2.9)]), ...put(fleur(27), 0, -2.6)],
};

// Middle of the left and right rails.
export const SIDE_ART: Art = {
  bead: () => [dot(0, 0, 5.6, 32), ...twin(beads([[9.6, 3.2], [16.2, 2.8], [22, 2.4]]))],
  laurel: () => [...twin([5, 11.6, 18].flatMap((u) => [petal(u + 1.6, 3, 11.4, 5.6, 0.55), petal(u + 1.6, -3, 11.4, 5.6, -0.55)])), dot(0, 0, 4.2, 28)],
  regency: () => [...twin([...put(scroll(14, 3), 6.4, -0.6, 0, 1), ...beads([[26, 1.9]])]), ...put(palmette(14, 7), 0, -2.6)],
  royal: () => [...twin([...curve([6, -4.4], [10, -8], [18, -6], [21, -1], 1.6, 1.25, 8), ...volute(17.4, 0.4, 3.6, -0.2, 1), jewel(27, -0.6, 3.4, 2.8)]), ...put(fleur(18), 0, -3.4)],
  gem: () => [...Array.from({ length: 14 }, (_, i) => dot(9.6 * cos((i * PI) / 7), 7.6 * sin((i * PI) / 7), 1.55, 14)), ...twin([jewel(16.6, 0, 3.6, 3), ...beads([[22.6, 1.8]])]), ...gem(6.6, 4.8)],
  shell: () => [...twin([...put(scroll(12, 2.6, 1.4, 3.6), 8.6, -1.4), ...beads([[26, 1.9]], -1)]), ...put(shell(13.5, 7), 0, -3)],
  rose: () => [...twin([petal(11.4, 3.2, 11.4, 5.6, 0.45), petal(11.4, -3.2, 11.4, 5.6, -0.45), petal(20.4, 0, 9.4, 4.8, 0)]), ...on(rose(8))],
};

// --- themes ---------------------------------------------------------------------
const lens = (cx: number, cy: number, len: number, wid: number, ang: number, n = 9) => { // a leaf with a point at both ends, starting at (cx, cy)
  const q = [...Array.from({ length: n }, (_, i) => [(len * i) / (n - 1), (wid / 2) * sin((PI * i) / (n - 1))]), ...Array.from({ length: n - 2 }, (_, i) => [len * (1 - (i + 1) / (n - 1)), (-wid / 2) * sin((PI * (i + 1)) / (n - 1))])];
  return poly(q.map(([x, y]) => [cx + x * cos(ang) - y * sin(ang), cy + x * sin(ang) + y * cos(ang)]));
};
const line = (a: P2, b: P2, r0: number, r1 = r0): Mark => ({ cap: [...a, r0, ...b, r1] });
const ring = (x: number, y: number, r: number, w = 1.2, n = 16, a0 = 0, a1 = 2 * PI) => stroke(Array.from({ length: n + 1 }, (_, i): P3 => { const a = a0 + ((a1 - a0) * i) / n; return [x + r * cos(a), y + r * sin(a), w]; }));
/** A strand woven over and under itself: f(t) gives [x, y, height] for t from 0 to 1. */
const weave = (f: (t: number) => P3, n: number, w: number) => Array.from({ length: n }, (_, i): Mark => { const [a, b, z] = [f(i / n), f((i + 1) / n), f((i + 0.5) / n)[2]]; return { cap: [a[0], a[1], w, b[0], b[1], w], on: z > 0.25 ? 1 : 0 }; });

const paisley = (h: number) => [...stroke(Array.from({ length: 13 }, (_, i) => { const t = i / 12; const a = -0.5 + 2.6 * t; return [h * 0.36 * sin(a) * t * 1.25, h * (0.02 + 0.56 * t - 0.14 * t * t * t), h * (0.3 * (1 - t) ** 0.8 + 0.05)]; })), ...on([dot(-0.01 * h, 0.04 * h, h * 0.13, 18), ...Array.from({ length: 5 }, (_, i) => { const a = PI * (0.9 + i * 0.3); return dot(0.235 * h * cos(a), 0.03 * h + 0.235 * h * sin(a), h * 0.04, 10); })])];
const lotus = (h: number) => [...[-1.25, 1.25].map((a) => lens(sin(a) * h * 0.08, -0.02 * h, h * 0.86, h * 0.3, PI / 2 - a)), ...on([-0.68, 0.68].map((a) => lens(sin(a) * h * 0.06, 0, h * 0.94, h * 0.34, PI / 2 - a))), ...on([lens(0, 0.02 * h, h, h * 0.38, PI / 2)], 2)];
const starfish = (r: number, turn = PI / 2) => [...Array.from({ length: 5 }, (_, i) => { const a = turn + (i * 2 * PI) / 5; return line([0, 0], [r * 0.88 * cos(a), r * 0.88 * sin(a)], r * 0.29, r * 0.12); }), ...on(Array.from({ length: 5 }, (_, i) => { const a = turn + (i * 2 * PI) / 5; return [0.32, 0.56].map((k) => dot(r * k * cos(a), r * k * sin(a), r * (0.1 - 0.04 * k), 10)); }).flat())];
const wave = (l: number, h: number) => [...curve([0, -0.3 * h], [l * 0.4, -0.3 * h], [l * 0.42, h * 0.8], [l * 0.78, h * 0.66], 0.2 * h, 0.15 * h, 9), ...ring(l * 0.76, h * 0.36, h * 0.3, h * 0.12, 10, PI / 2, -PI * 0.9)];
const fish = (l: number) => [lens(-l * 0.5, 0, l * 0.82, l * 0.44, 0), poly([[l * 0.2, 0], [l * 0.52, l * 0.2], [l * 0.44, 0]]), poly([[l * 0.2, 0], [l * 0.52, -l * 0.2], [l * 0.44, 0]]), ...on([dot(-l * 0.3, l * 0.04, l * 0.045, 10), ...ring(-l * 0.2, 0, l * 0.13, 0.7, 6, -1, 1)])];
const oakleaf = (l: number) => [...[0.26, 0.5, 0.72].flatMap((t, i) => [1, -1].map((s) => petal(l * t + l * 0.06, s * l * [0.13, 0.15, 0.11][i], l * [0.27, 0.3, 0.24][i], l * 0.235, s * 1.0 + PI))), petal(l * 0.88, 0, l * 0.27, l * 0.2, PI), line([l * 0.12, 0], [l * 0.85, 0], l * 0.1, l * 0.09), ...on([line([0, 0], [l * 0.86, 0], 0.9, 0.6)])];
const acorn = (h: number) => [petal(0, h * 0.3, h * 0.78, h * 0.52, -PI / 2), { ...poly([[-0.34 * h, 0.52 * h], [0.34 * h, 0.52 * h], [0.27 * h, 0.76 * h], [-0.27 * h, 0.76 * h]]), on: 1 }, line([0, 0.7 * h], [0.05 * h, 0.98 * h], h * 0.065)];
const planet = (r: number) => [dot(0, 0, r, 36), ...on(ring(0, 0, 1, 1, 26).map((e) => remap(e, ([x, y]) => { const [a, b] = [x * r * 1.75, y * r * 0.42]; return [a * 0.94 - b * 0.34, a * 0.34 + b * 0.94]; }, 1.15)).filter((e) => !(Math.hypot(e.cap![0], e.cap![1]) < r * 1.05 && e.cap![1] * 0.94 - e.cap![0] * 0.34 > 0)))];
const lily = (h: number) => [...[-1, 1].flatMap((s) => curve([0, 0], [s * h * 0.12, h * 0.5], [s * h * 0.42, h * 0.7], [s * h * 0.62, h * 0.5], h * 0.09, h * 0.05, 7, h * 0.06)), ...on([lens(0, h * 0.02, h, h * 0.32, PI / 2), ...[-0.42, 0.42].map((a) => lens(0, 0, h * 0.88, h * 0.24, PI / 2 - a))]), ...on([-0.12, 0, 0.12].map((x) => line([0, h * 0.3], [x * h, h * 0.66], 0.6, 0.8)), 2)];
const cusp = (w: number, h: number, r = 1.2) => [...[-1, 1].flatMap((s) => curve([s * w, 0], [s * w, h * 0.55], [s * w * 0.45, h * 0.85], [0, h], r, r, 8))];
const foil = (r: number, n: number, turn = PI / 4, w = 1.15) => Array.from({ length: n }, (_, i) => { const a = turn + (i * 2 * PI) / n; return ring(r * 0.56 * cos(a), r * 0.56 * sin(a), r * 0.4, w, 10, a - 2, a + 2); }).flat();
const paw = (r: number) => [poly([...circle(0, -r * 0.12, r * 0.4, 20), ...circle(-r * 0.34, -r * 0.42, r * 0.24, 14), ...circle(r * 0.34, -r * 0.42, r * 0.24, 14)]), ...[[-0.72, 0.12, 0.5], [-0.27, 0.56, 0.15], [0.27, 0.56, -0.15], [0.72, 0.12, -0.5]].map(([x, y, a]) => petal(x * r, y * r, r * 0.56, r * 0.4, PI / 2 + a))];
const bone = (l: number) => [line([-l * 0.34, 0], [l * 0.34, 0], l * 0.095), ...[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => dot(a * l * 0.39, b * l * 0.115, l * 0.14, 18))];
const flake = (r: number) => [...Array.from({ length: 6 }, (_, i) => { const a = PI / 2 + (i * PI) / 3; const p = (k: number, t = 0): P2 => [r * k * cos(a) - r * t * sin(a), r * k * sin(a) + r * t * cos(a)]; return [line([0, 0], p(0.94), r * 0.085, r * 0.07), ...[[0.42, 0.24], [0.68, 0.17]].flatMap(([k, t]) => [1, -1].map((s) => line(p(k), p(k + t * 0.75, s * t), r * 0.07, r * 0.06)))]; }).flat(), ...on([cut(circle(0, 0, r * 0.2, 6))])];
const fir = (l: number) => [line([0, 0], [l * 0.9, 0], 1.25, 1.12), ...Array.from({ length: Math.round(l / 2.6) }, (_, i) => { const x = l * (0.06 + (0.84 * i) / 6.5); return x > l * 0.9 ? [] : [1, -1].map((s) => line([x, 0], [x + l * 0.17 * (1.1 - x / l) + 1.6, s * l * 0.24 * (1.12 - 0.8 * x / l)], 1.12)); }).flat(), lens(l * 0.82, 0, l * 0.24, 2.6, 0)];
const grapes = (r: number, rows = 4) => Array.from({ length: rows }, (_, i) => Array.from({ length: rows - i }, (_, k) => ({ ...dot((k - (rows - i - 1) / 2) * r * 1.8, -i * r * 1.55, r, 18), on: i % 2 }))).flat();
const vineleaf = (r: number) => [...[-2.1, -1.05, 0, 1.05, 2.1].map((a, i) => lens(0, 0, r * [0.75, 0.95, 1.12, 0.95, 0.75][i], r * 0.62, PI / 2 - a)), ...on([-1.05, 0, 1.05].map((a) => line([0, 0], [sin(a) * r * 0.74, cos(a) * r * 0.74], 0.75, 0.6)))];
const butterfly = (r: number) => [...twin([petal(r * 0.5, r * 0.34, r * 0.98, r * 0.66, 0.62 + PI), petal(r * 0.38, -r * 0.34, r * 0.7, r * 0.52, -0.75 + PI), ...on([dot(r * 0.6, r * 0.42, r * 0.15, 14), dot(r * 0.44, -r * 0.4, r * 0.11, 12)]), ...curve([0, r * 0.4], [r * 0.08, r * 0.7], [r * 0.2, r * 0.86], [r * 0.34, r * 0.9], 0.7, 0.8, 5)]), ...on([line([0, r * 0.42], [0, -r * 0.5], r * 0.1, r * 0.07)], 2)];
const daisy = (r: number, n = 9) => [...Array.from({ length: n }, (_, i) => { const a = (i * 2 * PI) / n; return petal(r * 0.62 * cos(a), r * 0.62 * sin(a), r * 0.76, r * 0.42, a + PI); }), ...on([dot(0, 0, r * 0.3, 20)])];
const out45 = (3 * PI) / 4; // from the corner towards the picture is up the page here
const braid = (x0: number, x1: number, h: number, w: number, turns: number) => [0, 1].flatMap((k) => weave((t) => { const a = PI * (turns * t + k); return [x0 + (x1 - x0) * t, h * sin(a), cos(a) * (Math.floor(turns * t + 0.5) % 2 ? 1 : -1) * (k ? 1 : 1)]; }, turns * 6, w));

const feather = (l: number) => [...curve([0, 0], [l * 0.3, l * 0.1], [l * 0.55, -l * 0.08], [l * 0.72, 0], 1.3, 1.12, 7), ...[0.2, 0.36, 0.52].flatMap((t) => [1, -1].map((s) => lens(l * t, 0, l * 0.24, l * 0.09, s * 0.6))), petal(l * 0.82, 0, l * 0.42, l * 0.34, PI), ...on([dot(l * 0.86, 0, l * 0.115, 18)]), ...on([dot(l * 0.88, 0, l * 0.055, 12)], 2)];
const peacock = (h: number) => [...Array.from({ length: 9 }, (_, i) => { const a = PI * (0.03 + (0.94 * i) / 8); const l = h * (0.8 + 0.2 * sin(a)); return [line([0, 0], [cos(a) * l * 0.8, sin(a) * l * 0.8], 1.2), petal(cos(a) * l * 0.86, sin(a) * l * 0.86, h * 0.31, h * 0.25, a + PI), ...on([dot(cos(a) * l * 0.88, sin(a) * l * 0.88, h * 0.07, 14)])]; }).flat(), ...on([petal(0, h * 0.06, h * 0.5, h * 0.36, PI / 2), ...curve([0, h * 0.14], [-h * 0.03, h * 0.3], [h * 0.03, h * 0.36], [0, h * 0.5], h * 0.09, h * 0.055, 6), dot(0, h * 0.52, h * 0.085, 18), ...[-0.5, 0, 0.5].map((a) => dot(sin(a) * h * 0.17, h * 0.52 + cos(a) * h * 0.17, 1.15, 10))], 2)];
const cusped = (w: number, h: number, n = 5, r = 1.2) => { // a pointed arch made of scallops
  const at = (t: number): P2 => { const s = t < 0.5 ? -1 : 1; const q = t < 0.5 ? 2 * t : 2 - 2 * t; return [s * w * (1 - q ** 1.7), h * Math.sqrt(1 - (1 - q) ** 2) * (0.86 + 0.14 * q)]; };
  return Array.from({ length: n }, (_, i) => { const [a, b] = [at(i / n), at((i + 1) / n)]; const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; return curve(a, [a[0] + nx * l * 0.55, a[1] + ny * l * 0.55], [b[0] + nx * l * 0.55, b[1] + ny * l * 0.55], b, r, r, 6); }).flat();
};
const dome = (w: number, h: number) => [poly([[-w * 0.8, 0], [w * 0.8, 0], [w, h * 0.22], [w * 0.88, h * 0.42], [w * 0.5, h * 0.62], [w * 0.16, h * 0.72], [-w * 0.16, h * 0.72], [-w * 0.5, h * 0.62], [-w * 0.88, h * 0.42], [-w, h * 0.22]]), ...on([-0.5, 0, 0.5].map((k) => ({ cap: [k * w * 1.1, h * 0.06, 0.9, k * w * 0.3, h * 0.6, 0.7] }))), line([0, h * 0.7], [0, h * 0.96], 1.3, 1.12), dot(0, h * 0.8, w * 0.13 + 0.7, 14)];
const jali = (r: number) => [...[0, 1, 2, 3].map((i) => { const a = (i * PI) / 2; return line([r * cos(a), r * sin(a)], [r * cos(a + PI / 2), r * sin(a + PI / 2)], 1.15); }), ...on([jewel(0, 0, r * 0.42, r * 0.42)])];
const gemring = (a: number, b: number, n: number) => [...Array.from({ length: n }, (_, i) => dot((a + 2.3) * cos((i * 2 * PI) / n), (b + 2.3) * sin((i * 2 * PI) / n), 1.5, 12)), ...gem(a, b)];
const cscroll = (l: number, h: number, w = 1.7) => [...curve([0, 0], [l * 0.1, h], [l * 0.9, h], [l, 0], w, w * 0.9, 12, 0.7), ...volute(l * 0.86, 0, l * 0.14 + 0.6, 0, -1, 1.2), ...volute(l * 0.14, 0, l * 0.14 + 0.6, PI, 1, 1.2)];
const tulip = (h: number) => [...[-0.34, 0.34].map((a) => lens(sin(a) * h * 0.1, h * 0.28, h * 0.72, h * 0.34, PI / 2 - a)), ...on([lens(0, h * 0.26, h * 0.66, h * 0.32, PI / 2)]), line([0, 0], [0, h * 0.4], 1.25), ...[-1, 1].map((s) => lens(0, 0, h * 0.52, h * 0.17, PI / 2 - s * 0.95))];
const bird = (l: number) => [petal(0, 0, l * 0.62, l * 0.4, 0.25 + PI), dot(l * 0.3, l * 0.2, l * 0.145, 20), cut([[l * 0.4, l * 0.27], [l * 0.4, l * 0.13], [l * 0.6, l * 0.17]]), poly([[-l * 0.16, l * 0.06], [-l * 0.16, -l * 0.12], [-l * 0.62, -l * 0.04], [-l * 0.56, l * 0.18]]), ...on([petal(-l * 0.04, l * 0.02, l * 0.36, l * 0.19, 0.5 + PI), dot(l * 0.32, l * 0.22, l * 0.04, 10)])];

Object.assign(CORNER_ART, {
  peacock: () => [...both([...put(feather(26), 9, 0.4, 0.04), ...beads([[39.6, 1.9], [44, 1.6]])]), ...put(peacock(14), 2.4, 2.4, out45)],
  jharokha: () => [...both([...put(jali(5.2), 18.4, 0), ...put(jali(4.4), 28.6, 0), ...put(lotus(5.6), 35.4, 0, -PI / 2).slice(0, 5), dot(12, 0, 1.5), dot(23.6, 0, 1.4), dot(33.6, 0, 1.4)]), ...daisy(7.4, 12), ...on(ring(0, 0, 3.4, 0.9, 14))],
  tanjore: () => [...both([jewel(17, 0, 4.4, 3.9), ...on([]), ...beads([[23.4, 1.7]]), ...put(gem(4.2, 3.4), 29.2, 0), ...beads([[35.2, 1.7]]), jewel(40, 0, 3.2, 2.8), ...[13.6, 20.4, 26, 32.6].flatMap((x) => [dot(x, 3.9, 1.2, 12), dot(x, -3.9, 1.2, 12)])]), ...gemring(6, 6, 12)],
  venetian: () => [...both([...put(cscroll(20, 7.6), 8, -3.6), ...put(cscroll(15, -6), 25, 3), ...beads([[43.2, 2], [47.8, 1.6]]), petal(18, 1.4, 9, 4.2, 0.2)]), ...on(gem(7.4, 7.4))],
  tulip: () => [...both([...put(heart(0, 0, 4.4), 21, 0, -PI / 2), ...put(tulip(12.5), 27.4, 0, -PI / 2), ...beads([[14.6, 1.7]])]), ...put(tulip(20), 5.4, 5.4, out45)],
  lotus: () => [...both([...put(paisley(17), 15, 0.6, -PI / 2 + 0.25), ...put(lotus(8.5), 31, 0, -PI / 2), ...beads([[42.6, 1.8]])]), ...put(lotus(17), 0.8, 0.8, out45)],
  seaside: () => [...both([...put(shell(7.4, 7), 17.5, 2.4, PI), ...put(starfish(5.4), 28.6, 0, 0.3), ...beads([[36.4, 2], [41.2, 1.6]])]), ...starfish(11.5, PI / 4)],
  woodland: () => [...both([...put(oakleaf(24), 6, 0.5, 0.06), ...put(acorn(10), 34.5, -0.4, PI / 2, 1)]), ...on(put(acorn(15), 6.2, 6.2, out45 + PI))],
  night: () => [...both([...star(18.5, 1.6, 5, 0.3), ...star(28.6, -2.2, 3.7, 0), ...beads([[36, 1.6]], 1.6)]), { poly: circle(0, 0, 9.6, 54), bite: circle(4.6, 4.6, 7.9, 48) }],
  lily: () => [...both([...curve([5, -1], [16, -9], [24, 6], [36, -1.4], 1.7, 1.15, 13), ...volute(36, 1.6, 3.2, -PI / 2, 1, 1.15), ...curve([14, -3.6], [18, -8], [26, -8.6], [30, -5.4], 1.15, 1.15, 7), lens(21, 1.4, 11, 4.4, 0.5)]), ...put(lily(19), 1, 1, out45)],
  deco: () => [...both([[9, 7.4], [15.4, 6], [21.4, 4.6], [27.2, 3.2]].map(([u, h], i) => slab(rect(u, -h, u + 4.6 - i * 0.4, h))).concat([jewel(36.4, 0, 3.6, 3.2)])), ...Array.from({ length: 5 }, (_, k) => ray((k / 4) * (PI / 2), 2, k % 2 ? 8 : 10.5, 2)), dot(-1, -1, 6.2, 36)],
  gothic: () => [...both([...put(foil(6, 4, 0), 20, 0), ...on([jewel(20, 0, 1.9, 1.9)]), jewel(28.6, 0, 2.6, 2.6), ...put(foil(4.6, 3, 0), 36, 0)]), ...foil(11.5, 4, 0), ...on([jewel(0, 0, 3, 3)])],
  celtic: () => [...both([...braid(13.5, 36, 3.1, 1.25, 4), dot(37.2, 0, 2.3, 18)]), ...weave((t) => { const a = t * 6 * PI; const r = 6.4 + 3 * cos((4 * a) / 3); return [r * cos(a + 0.4), r * sin(a + 0.4), sin((4 * a) / 3)]; }, 72, 1.25)],
  pets: () => [...both([...put(paw(5.2), 17, 2.2, -PI / 2 + 0.3), ...put(paw(5.2), 28, -2.2, -PI / 2 - 0.2), ...beads([[36.4, 1.9]])]), ...put(paw(10.6), 0.6, 0.6, out45)],
  winter: () => [...both([...put(fir(15), 8.6, 2.4, 0.32), ...put(fir(13), 9.4, -3, -0.28), ...on([dot(10.6, -0.4, 2.1), dot(13.8, 0.4, 1.8)]), ...put(flake(5.6), 29.4, 0, 0)]), ...flake(10.4)],
  vineyard: () => [...both([...curve([5, 0], [14, -8], [22, 7], [33, 0], 1.35, 1.15, 12), ...put(vineleaf(7.2), 21.6, 1.2, -PI / 2 + 0.5), ...volute(33.4, 2.8, 2.9, -PI / 2, 1, 1.15)]), ...on(put(grapes(2.5, 4), 3.6, 3.6, out45))],
  meadow: () => [...both([...put(daisy(5.6), 17.4, 1, 0.2), ...put(butterfly(6.4), 30, 0, -PI / 2 + 0.3), lens(22.4, 1, 8, 3.4, 0.5), ...beads([[39.6, 1.7]])]), ...daisy(9.6, 11)],
});
Object.assign(CREST_ART, {
  peacock: () => [...twin([...put(feather(26), 17.4, -4.2, 0.12), ...put(lotus(8), 13.6, -5.4, -0.3)]), ...put(peacock(27), 0, -4)],
  jharokha: () => [...twin([slab(rect(11.6, -7, 34, -4.4)), ...put(dome(4.8, 12.6), 17.6, -4.4), ...put(dome(3.9, 10), 28.6, -4.4), dot(23.2, -2.6, 1.5), line([9.2, -5], [9.2, 5.6], 1.3), dot(36.6, -5.6, 1.7)]), slab(rect(-11, -7, 11, -4.6)), ...put(cusped(7.2, 11, 7, 1.15), 0, -3.4), ...put(lotus(6.4), 0, -3.8), slab(rect(-12.6, 7.4, 12.6, 10)), ...put(dome(9, 19), 0, 9.8)].map((e) => remap(e, ([x, y]) => [x * 1.1, y * 1.1 + 1.4], 1.1)),
  tanjore: () => [...twin([...curve([11, -4], [18, 9], [28, 6], [27, -1], 1.7, 1.3, 11), ...volute(23.8, -1.4, 3.4, 0, -1, 1.2), ...put(gem(3.6, 3), 17.4, -3.4), jewel(33.4, -2.6, 3.6, 3.1), ...beads([[39, 1.7]], -2.8), petal(24.6, 8.6, 8, 4, 0.3)]), ...put(gemring(8.4, 9.6, 18), 0, 4), ...on([jewel(0, 18.6, 2.6, 3.6)])],
  venetian: () => [...twin([...put(cscroll(22, 10), 6.6, -3.4, 0.1), ...put(cscroll(15.4, -6), 25.4, 0.2, -0.12), ...beads([[43, 2]], -1.4), petal(17.4, 8, 11, 5, 0.3), lens(27, 4, 8, 3.6, 0.7)]), ...on(put(gemring(7.6, 9.2, 16), 0, 3.4)), ...put(palmette(9.5, 5), 0, 13.6)],
  tulip: () => [...twin([...put(bird(17), 19, 2.4).map((e) => remap(e, ([x, y]) => [38 - x, y])), ...put(tulip(12), 33.4, -5.4, -0.5)]), ...put(heart(0, 0, 7.4), 0, 0.6), ...put(tulip(14.5), 0, 7.6)],
  lotus: () => [...twin([...put(paisley(18), 18, -4.4, 0.5), ...put(lotus(9.5), 30.5, -4.6, -0.2), ...beads([[39.6, 1.8]], -3)]), ...put(lotus(27), 0, -5.4)],
  seaside: () => [...twin([...put(wave(17, 11), 10, -3.4), ...put(wave(13, 8), 25.4, -3.6), ...beads([[41, 1.8]], -4)]), ...on(put(starfish(14.5), 0, 4.4))],
  woodland: () => [...twin([...put(oakleaf(25), 4, -1, 0.42), ...put(oakleaf(20), 13, -4.6, 0), ...on(put(acorn(12), 25, -6.4, -0.4))]), ...on(put(acorn(19), 0, -4))],
  night: () => [...twin([...star(20.4, 3.4, 5.8, PI / 2 + 0.2), ...star(30.4, -1.8, 4.2, PI / 2), ...beads([[37.6, 1.6]], 0.6)]), ...put(planet(8.8), 0, 5)],
  lily: () => [...twin([...curve([3, -4], [14, -11], [20, 8], [33, -1], 2, 1.2, 14), ...volute(33.6, -4.2, 3.4, PI / 2, -1, 1.2), ...curve([11, -4.6], [16, -9], [24, -8.4], [27, -4.4], 1.15, 1.15, 7), lens(18.6, 1.6, 12, 4.8, 0.62), ...put(lily(11), 9, 0, -0.75)]), ...put(lily(28), 0, -5)],
  deco: () => [...twin([[5.4, 20], [10.8, 15.5], [16.2, 11], [21.6, 7], [27, 3.6]].map(([x, h]) => slab([[x - 2, -7], [x + 2.2, -7], [x + 2.2, h - 1.6], [x - 2, h]])).concat([jewel(34.4, -2.4, 3.6, 3.2)])), { ...slab([[-2.9, -7.6], [2.9, -7.6], [2.9, 23], [0, 26.5], [-2.9, 23]]), on: 1 }, ...on([jewel(0, 1, 2, 5)], 2)],
  gothic: () => [...twin([...put(cusp(6, 14, 1.3), 14.4, -6), ...put(foil(4.6, 3, PI / 2), 14.4, 0), ...put(cusp(4.6, 10, 1.2), 26.4, -6), jewel(26.4, -2, 1.9, 3), jewel(35.4, -3.4, 2.8, 2.8)]), ...cusp(8.6, 21, 1.5).map((e) => remap(e, ([x, y]) => [x, y - 6])), ...foil(6.4, 4, 0).map((e) => remap(e, ([x, y]) => [x, y + 2.2])), ...put(fleur(8.5), 0, 16.4)],
  celtic: () => [...twin([...braid(12.4, 33, 3.4, 1.3, 4), dot(34.4, 0, 2.4, 18)].map((e) => remap(e, ([x, y]) => [x, y - 2.4]))), ...weave((t) => { const a = t * 2 * PI; return [4.3 * (sin(a) + 2 * sin(2 * a)), 4.3 * (cos(a) - 2 * cos(2 * a)) + 5, -sin(3 * a)]; }, 54, 1.6)],
  pets: () => [...twin([...put(bone(20), 24.6, -2.6, 0.12)]), ...put(paw(14.5), 0, 4)],
  winter: () => [...twin([...put(fir(22), 10, 0.6, 0.34), ...put(fir(19), 11, -4.8, -0.06), ...on([dot(12, -1.6, 2.4), dot(15.4, 0.4, 2)])]), ...on(put(flake(14.5), 0, 4.6))],
  vineyard: () => [...twin([...put(vineleaf(10.5), 13.4, 1.4, -0.6), ...curve([14, -2], [22, -8], [27, 4], [35, -2.4], 1.3, 1.15, 10), ...volute(35, -4.8, 2.8, PI / 2, -1, 1.15), ...put(grapes(2, 3), 25.4, 3.4)]), ...on(put(grapes(3.1, 5), 0, 13))],
  meadow: () => [...twin([...put(daisy(7), 19, -0.6, 0.3), ...put(daisy(4.8), 30.4, -2.4), lens(23, -4, 9, 3.6, -0.2), lens(11, -3.6, 9, 3.8, 0.2)]), ...on(put(butterfly(17.5), 0, 4.4))],
});
Object.assign(SIDE_ART, {
  peacock: () => [...twin(put(feather(19), 6, 0)), ...put(peacock(12.5), 0, -4.4)],
  jharokha: () => [...twin([...put(jali(4.8), 13.4, 0), ...put(jali(3.9), 22.8, 0)]), ...daisy(7.6, 10), ...on(ring(0, 0, 3.4, 0.9, 12))],
  tanjore: () => [...twin([jewel(14, 0, 3.6, 3.2), ...beads([[19.4, 1.6]]), ...put(gem(3.2, 2.7), 24.4, 0)]), ...gemring(5.4, 4.8, 12)],
  venetian: () => [...twin([...put(cscroll(15, 6), 6, -2.6), ...beads([[24.6, 1.9]])]), ...on(gem(6, 5.4))],
  tulip: () => [...twin(put(tulip(15.5), 6.2, 0, -PI / 2)), ...put(heart(0, 0, 5.4), 0, 0.4)],
  lotus: () => [...twin([...put(paisley(11.5), 12.4, -0.6, -PI / 2 + 0.3), ...beads([[25.4, 1.8]])]), ...put(lotus(13.5), 0, -5)],
  seaside: () => [...twin([...put(shell(6.6, 7), 12.6, -2.4), ...beads([[21.4, 2], [26, 1.6]])]), ...starfish(8.8)],
  woodland: () => [...twin(put(oakleaf(20), 4, 0, 0)), ...on(put(acorn(12), 0, -6.4))],
  night: () => [...twin([...star(12, 0, 4.6, 0), ...beads([[19, 1.8]]), ...star(24.6, 0, 3.2, 0)]), { poly: circle(0, 0, 7.4, 48), bite: circle(3.4, 2.6, 5.9, 44) }],
  lily: () => [...twin([...curve([2, -3.6], [9, -8], [13, 6], [22, 0], 1.5, 1.15, 10), ...volute(22, -2.6, 2.6, PI / 2, -1, 1.12)]), ...put(lily(14.5), 0, -5.4)],
  deco: () => [...twin([[7, 6.6], [12, 5], [16.8, 3.4]].map(([x, h]) => slab(rect(x - 1.9, -h, x + 1.9, h))).concat([jewel(23.4, 0, 3, 2.6)])), ...on([jewel(0, 0, 3.8, 8)])],
  gothic: () => [...twin([...put(foil(4.6, 4), 12.4, 0), jewel(20.6, 0, 2.6, 2.6)]), ...foil(8, 4, 0), ...on([jewel(0, 0, 2.2, 2.2)])],
  celtic: () => [...braid(-20, 20, 3.6, 1.35, 7), ...twin([dot(21.4, 0, 2.4, 18)])],
  pets: () => [...put(bone(21), 0, 0), ...twin(put(paw(4.6), 18.4, 0, -PI / 2))],
  winter: () => [...twin([...put(fir(14), 7.4, 0, 0), ...on([dot(8, 0, 1.9)])]), ...on(flake(8))],
  vineyard: () => [...twin([...put(vineleaf(7.4), 11.4, -0.4, -PI / 2), ...beads([[22.6, 1.8]])]), ...on(put(grapes(2.1, 4), 0, 4.6))],
  meadow: () => [...twin([...put(daisy(5), 14.6, 0), ...beads([[23, 1.7]])]), ...butterfly(9)],
});

// --- a carved edge ------------------------------------------------------------
// The edge of the frame itself: (0, 0) is on the outer edge, x along it, y outwards.
// `run` is one length of it, from the middle of a side towards a corner.
const frond = (x: number, y: number, l: number, a: number, w = 0.42) => [petal(x + (l * cos(a)) / 2, y + (l * sin(a)) / 2, l, l * w, a + PI)];
const blossom = (r: number, n = 6) => [...fold(r, n, PI / 2, 0.6, 0.42, 0.42), ...on(fold(r, n, PI / 2 + PI / n, 0.36, 0.28, 0.3)), ...on([dot(0, 0, r * 0.2, 18)], 2)];
const scrollRun = () => [
  ...curve([1, -4.4], [3, 6.4], [13, 10.6], [17.2, 3.6], 1.7, 1.35, 12, 0.6), ...volute(14.2, 2.6, 3.1, 0.35, -1, 1.35), // a C that curls back under itself
  ...on([...frond(4.2, 0.8, 9, 2.0, 0.56), ...frond(7.6, 3.6, 8.6, 1.62, 0.6), ...frond(11.4, 4.6, 7.8, 1.05, 0.58)]),
  ...curve([15.4, -4.6], [22, -7], [27, 1], [33, 3.4], 1.75, 1.3, 11, 0.4), ...volute(33.6, 0.4, 3, PI / 2, -1, 1.3), // and an S that runs on from it
  ...on([...frond(19.6, -5, 9.6, 1.3, 0.56), ...frond(23.6, -3.4, 10.4, 0.92, 0.54), ...frond(19.6, -5.4, 8, -0.06, 0.46)]), dot(18.8, 0.6, 1.4, 12),
];
export const EDGE_ART: Record<string, { long: number; run: () => Mark[]; corner: number; middle: number; flower: () => Mark[]; centre: () => Mark[] }> = {
  scrolls: { long: 38, run: scrollRun, corner: 9.4, middle: 10, flower: () => put(blossom(8.8), -1.6, -1.6), centre: () => [...put(blossom(8.2), 0, 0.4), ...twin([...frond(5, -3, 9, 0.02, 0.5), ...frond(4.6, 1.6, 8.8, 0.72, 0.56)])] },
};
/**
 * The carving that makes up the edge, all the way round. `skip` is where a stand
 * holds the bottom: nothing is carved there. Each shape gets a `lean`: which way
 * the frame is, and how far, so it can grow out of the frame as it prints.
 */
export function edgeArt(name: string, { OX, OY, s, skip = [], f = null, G = 0 }: { OX: number; OY: number; s: number; skip?: P2[]; f?: Outline | null; G?: number }): Group[] {
  const E = EDGE_ART[name]; if (!E || f?.lobe) return []; const out: Group[] = []; const far = (q: P2[], k: number) => Math.max(...q.map((v) => v[k])); const near = (q: P2[], k: number) => Math.min(...q.map((v) => v[k]));
  const side = (O: number) => { // one side of the frame, O long from its middle to its corner
    const free = O / s - E.corner - E.middle; const n = Math.max(1, Math.round(free / E.long)); const by = Math.min(1.3, free / n / E.long);
    const run = free < E.long * 0.62 ? [] : twin(Array.from({ length: n }, (_, i) => E.run().map((e) => remap(e, ([x, y]) => [E.middle + (x + 0.5 + i * E.long) * by, y]))).flat());
    return { list: [...run, ...E.centre()].map((e) => remap(e, ([x, y]) => [x * s, y * s], s)), id: `${n}:${by.toFixed(4)}` };
  };
  const flower = E.flower().map((e) => remap(e, ([x, y]) => [x * s, y * s], s)); const { SQRT1_2: h, SQRT2 } = Math;
  if (!f) {
    for (const [where, O, move] of [['side', OY, [0, 1, 1, 0, OX, 0]], ['side', OY, [0, 1, -1, 0, -OX, 0]], ['top', OX, [1, 0, 0, 1, 0, OY]], ['bottom', OX, [1, 0, 0, -1, 0, -OY]]] as ['side' | 'top' | 'bottom', number, Move][]) {
      const { list, id } = side(O); const kept = list.map((e): Mark => ({ ...e, lean: { dir: [0, -1], by: Math.max(0, far(outline(e), 1)) } })).filter((e) => where !== 'bottom' || !skip.some(([a, b]) => far(outline(e), 0) > a && near(outline(e), 0) < b));
      if (kept.length) out.push({ key: `e:${name}:${where}:${id}:${s}`, where: where === 'bottom' ? 'edge' : where, list: kept, move });
    }
    const list = flower.map((e): Mark => ({ ...e, lean: { dir: [-h, -h], by: Math.max(0, ...outline(e).map(([x, y]) => Math.max(x, y) * SQRT2)) } }));
    for (const [x, y] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) out.push({ key: `e:${name}:corner:${s}`, where: 'edge', list, move: [x, 0, 0, y, x * OX, y * OY] });
    return out;
  }
  // On a curved or slanted outline each stretch is a side of its own, and a whole ring is cut into an even number of them.
  const rides = f.ride(G).flatMap((q): Pick<Ride, 'length' | 'to'>[] => { if (!q.whole) return [q]; const n = Math.max(2, 2 * Math.round(q.length / s / (E.corner + E.middle + E.long) / 4)); const L = q.length / n; const wrap = (x: number) => ((((x + q.length / 2) % q.length) + q.length) % q.length) - q.length / 2; return Array.from({ length: n }, (_, i) => ({ length: L, to: (x: number, v: number) => q.to(wrap(x + i * L), v) })); });
  const all: Mark[] = []; const spots: P2[] = [];
  const place = (e: Mark, to: (q: P2) => P2, dir: P2) => { const g = remap(e, to); const q = outline(g); let by = 0; while (by < 40 && !q.every(([x, y]) => f.inside(x + dir[0] * by, y + dir[1] * by, G))) by += 0.5; const w = Math.abs(dir[0] * by); if (!(near(q, 1) < 0 && skip.some(([a, b]) => far(q, 0) + w > a && near(q, 0) - w < b))) all.push({ ...g, lean: { dir, by } }); };
  const unit = (a: P2, b: P2): P2 => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  for (const r of rides) {
    const { list } = side(r.length / 2); spots.push(r.to(-r.length / 2 + 0.01, 0));
    for (const e of list) { const q = outline(e); const x = (far(q, 0) + near(q, 0)) / 2; place(e, ([a, b]) => r.to(a, b), unit(r.to(x, 0), r.to(x, -1))); }
  }
  for (const [x, y] of spots) { const dir = unit([x, y], [0, f.spring !== undefined ? Math.min(0, f.spring) : 0]); for (const e of flower) place(e, ([a, b]) => [x + dir[0] * -(a + 1.6 * s) + (b + 1.6 * s) * dir[1] - dir[0] * -1.6 * s, y + dir[1] * -(a + 1.6 * s) - (b + 1.6 * s) * dir[0] - dir[1] * -1.6 * s], dir); }
  return [{ key: `e:${name}:${f.kind}:${OX}:${OY}:${s}:${skip}`, where: 'edge', list: all, move: [1, 0, 0, 1, 0, 0] }];
}

/** The outline of a shape, as points. */
export const outline = (e: Mark) => (e.cap ? hullPoly([...circle(e.cap[0], e.cap[1], e.cap[2], 14), ...circle(e.cap[3], e.cap[4], e.cap[5], 14)]) : e.poly);

/** How far a list of shapes reaches along x (or u). */
export const reachOf = (list: Mark[]) => list.reduce((m, e) => outline(e).reduce((n, [x]) => Math.max(n, x), m), 0);

/** Distance along an ellipse from its point at angle a0, and back. */
function rider(a: number, b: number, a0: number) {
  const n = 720; let len = 0;
  const table = (way: number) => { const out = [[0, a0]]; len = 0; for (let i = 1; i <= n / 2; i++) { const q = a0 + way * (i / n) * PI * 2; const r = a0 + way * ((i - 1) / n) * PI * 2; len += Math.hypot(a * (cos(q) - cos(r)), b * (sin(q) - sin(r))); out.push([len, q]); } return out; };
  const plus = table(1); const minus = table(-1);
  return (s: number): Spot => { const tab = s >= 0 ? plus : minus; const d = Math.abs(s); let lo = 0; let hi = tab.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m][0] <= d) lo = m; else hi = m; } const [s0, q0] = tab[lo]; const [s1, q1] = tab[hi]; const q = q0 + ((q1 - q0) * (d - s0)) / (s1 - s0 || 1); const nx = cos(q) / a; const ny = sin(q) / b; const l = Math.hypot(nx, ny); return { p: [a * cos(q), b * sin(q)], n: [nx / l, ny / l] }; };
}
/** A strip wrapped round an ellipse: its length, and where a strip point lands. */
export function along(a: number, b: number) {
  const r = rider(a, b, 0); let length = 0; for (let i = 0; i < 720; i++) length += Math.hypot(a * (cos(((i + 1) * PI) / 360) - cos((i * PI) / 360)), b * (sin(((i + 1) * PI) / 360) - sin((i * PI) / 360)));
  return { length, to: (x: number, v: number): P2 => { const { p, n } = r(x); return [p[0] + n[0] * v, p[1] + n[1] * v]; } };
}
/** Points along an ellipse at an even spacing, with the outward direction. */
export function around(a: number, b: number, step: number) {
  const r = rider(a, b, 0); let L = 0; for (let i = 0; i < 720; i++) L += Math.hypot(a * (cos((i + 1) * PI / 360) - cos(i * PI / 360)), b * (sin((i + 1) * PI / 360) - sin(i * PI / 360)));
  const n = Math.round(L / step); return Array.from({ length: n }, (_, i) => r(((i / n) - 0.5) * L * 0.99999));
}

/**
 * All the carving on a frame, as groups: { key, where, list, move }. `list` is
 * in the group's own space, already scaled; `move` (a 2 x 3 matrix) puts it on
 * the frame, so the same solid can serve every corner.
 */
export function placeArt({ corners, crest, sides, OX, OY, mid, s, round, bow, sideY = 0 }: { corners: Four<string>; crest: string; sides: string; OX: number; OY: number; mid: number; s: number; round: boolean; bow?: number; sideY?: number }): Group[] {
  const SX = [-1, 1, 1, -1]; const SY = [1, 1, -1, -1]; const out: Group[] = []; const k = ([x, y]: P2): P2 => [x * s, y * s];
  const thick = (e: Mark): Mark => (e.cap ? { ...e, cap: e.cap.map((v, i) => (i % 3 === 2 ? Math.max(1.12, v) : v)) as Cap } : e);
  const sized = (art: () => Mark[]) => art().map((e) => thick(remap(e, k, s)));
  if (!round) corners.forEach((name, i) => { if (CORNER_ART[name]) out.push({ key: `c:${name}`, where: i, list: sized(CORNER_ART[name]), move: [-SX[i], 0, 0, -SY[i], SX[i] * (OX - mid) + 0.011, SY[i] * (OY - mid) - 0.007] }); });
  const bend = (list: Mark[], a0: number) => { const r = rider(OX - mid, bow === undefined ? OY - mid : OX - mid, a0); const c = r(0).p; return list.map((e) => remap(e, ([x, y]) => { const { p, n } = r(-x); return [p[0] + n[0] * y - c[0] * 0, p[1] + n[1] * y]; })); };
  if (CREST_ART[crest]) {
    const list = sized(CREST_ART[crest]);
    out.push(round ? { key: `t:${crest}:${OX}:${OY}:${mid}:${bow}`, where: 'top', list: bend(list, PI / 2), move: [1, 0, 0, 1, 0, bow || 0] } : { key: `t:${crest}`, where: 'top', list, move: [1, 0, 0, 1, 0, OY - mid] });
  }
  if (SIDE_ART[sides]) {
    const list = sized(SIDE_ART[sides]); const bends = round && bow === undefined; const bent = bends ? bend(list, 0) : list;
    for (const q of [1, -1]) out.push(bends ? { key: `s:${sides}:${OX}:${OY}:${mid}`, where: 'side', list: bent, move: [q, 0, 0, 1, 0, 0] } : { key: `s:${sides}`, where: 'side', list, move: [0, 1, q, 0, q * (OX - mid), sideY] });
  }
  return out;
}
export const moved = (m: Move, [x, y]: P2): P2 => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
