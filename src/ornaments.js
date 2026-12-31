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

export const circle = (cx, cy, r, n = 40) => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 + 0.043 + (n % 11) * 0.0017; // turned a touch, so no two outlines share a point
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
export const ellipse = (a, b, n = 128) => circle(0, 0, 1, n).map(([x, y]) => [x * a, y * b]);
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Convex hull of 2D points, counter-clockwise. */
export function hullPoly(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return half(p).concat(half(p.reverse()));
}

const { PI, cos, sin } = Math;
const poly = (q) => ({ poly: hullPoly(q) });
const slab = (q) => ({ ...poly(q), top: 'flat' }); // a flat top with a sloped rim
const cut = (q) => ({ ...poly(q), top: 'sharp' }); // rises to a point, like a cut stone
const dot = (x, y, r, n = 22) => ({ poly: circle(x, y, r, n) });
const on = (list, k = 1) => [].concat(list).map((e) => ({ ...e, on: (e.on || 0) + k }));
/** Move, turn (radians) and scale a list of shapes. */
const put = (list, x, y, a = 0, k = 1) => {
  const f = ([p, q]) => [x + (p * cos(a) - q * sin(a)) * k, y + (p * sin(a) + q * cos(a)) * k];
  return list.map((e) => remap(e, f, k));
};
export const remap = (e, f, k = 1) => {
  if (e.cap) { const [x0, y0, r0, x1, y1, r1] = e.cap; return { ...e, cap: [...f([x0, y0]), r0 * k, ...f([x1, y1]), r1 * k] }; }
  return { ...e, poly: hullPoly(e.poly.map(f)), ...(e.bite ? { bite: hullPoly(e.bite.map(f)) } : {}) };
};
/** Mirror left to right, keeping both halves. */
const twin = (list) => list.concat(list.map((e) => remap(e, ([x, y]) => [-x * 1.002 - 0.007, y * 1.001])));
// The two arms differ by a hair, so their edges never meet exactly on the mitre.
const both = (list) => list.concat(list.map((e) => remap(e, ([u, v]) => [v * 1.003 + 0.013, u * 1.002])));

const petal = (cx, cy, len, wid, ang, n = 18) => ({ poly: circle(0, 0, 1, n).map(([x, y]) => {
  const a = (x * len) / 2; const b = (y * wid * (1 - 0.35 * x)) / 2;
  return [cx + a * cos(ang) - b * sin(ang), cy + a * sin(ang) + b * cos(ang)];
}) });
const star = (cx, cy, r, turn = PI / 2, q = 0.5) => Array.from({ length: 5 }, (_, i) => {
  const a = turn + (i / 5) * PI * 2; const h = PI / 5;
  return { top: 'sharp', poly: [[cx, cy], [cx + r * q * cos(a - h), cy + r * q * sin(a - h)], [cx + r * cos(a), cy + r * sin(a)], [cx + r * q * cos(a + h), cy + r * q * sin(a + h)]] };
});
const heart = (cx, cy, r, ang = 0) => put([-1, 1].map((k) => poly([...circle(k * 0.5, 0.3, 0.58, 24), [0, -1]])), cx, cy, ang, r);
const ray = (a, r0, r1, w) => {
  const e = [cos(a), sin(a)]; const n = [-e[1], e[0]];
  return poly([[e[0] * r0 + n[0] * w * 0.4, e[1] * r0 + n[1] * w * 0.4], [e[0] * r0 - n[0] * w * 0.4, e[1] * r0 - n[1] * w * 0.4], [e[0] * r1 - n[0] * w, e[1] * r1 - n[1] * w], [e[0] * (r1 + w * 0.7), e[1] * (r1 + w * 0.7)], [e[0] * r1 + n[0] * w, e[1] * r1 + n[1] * w]]);
};

// --- strokes and the motifs made from them ------------------------------------
const stroke = (pts) => pts.slice(1).map((q, i) => ({ cap: [...pts[i], ...q] }));
const curve = (a, b, c, d, r0, r1, n = 9, belly = 0) => stroke(Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n; const m = 1 - t; const w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t];
  return [w[0] * a[0] + w[1] * b[0] + w[2] * c[0] + w[3] * d[0], w[0] * a[1] + w[1] * b[1] + w[2] * c[1] + w[3] * d[1], r0 + (r1 - r0) * t + belly * sin(PI * t)];
}));
/** A scroll end: winds in from angle a around a round eye. */
const volute = (cx, cy, r, a, way = 1, w = 1.25) => [...stroke(Array.from({ length: 11 }, (_, i) => {
  const t = i / 10; const k = r * (1 - 0.42 * t); const q = a + way * t * PI * 1.55; return [cx + k * cos(q), cy + k * sin(q), w * (1 - 0.1 * t)];
})), dot(cx, cy, r * 0.3 + 0.25, 16)];
/** An S-scroll from the origin along +x, with a volute at the far end. */
const scroll = (len, h, w = 1.6, r = 4.3) => [...curve([0, 0], [len * 0.3, h * 1.5], [len * 0.62, -h * 1.5], [len - r, r * 0.1], w, 1.25, 10, 0.35), ...volute(len, 0, r, PI, -1)];
/** Petals opening like a fan towards +y, the classical palmette. */
const palmette = (h, n = 7, open = 1.36, w = 0.27) => [...Array.from({ length: n }, (_, i) => {
  const a = -open + (2 * open * i) / (n - 1); const l = h * (0.62 + 0.38 * cos(a * 0.9)); return petal(sin(a) * l * 0.55, cos(a) * l * 0.55, l * 0.9, h * w, PI / 2 - a + PI);
}), ...on([dot(0, 0.5, h * 0.2, 26)])];
const fleur = (h) => [
  poly([[0, h], [0.1 * h, 0.8 * h], [0.155 * h, 0.6 * h], [0.13 * h, 0.4 * h], [0.05 * h, 0.12 * h], [-0.05 * h, 0.12 * h], [-0.13 * h, 0.4 * h], [-0.155 * h, 0.6 * h], [-0.1 * h, 0.8 * h]]),
  ...twin([...curve([0.09 * h, 0.16 * h], [0.18 * h, 0.72 * h], [0.62 * h, 0.86 * h], [0.5 * h, 0.4 * h], 0.05 * h, 0.06 * h, 9, 0.035 * h), ...curve([0.08 * h, 0.12 * h], [0.12 * h, -0.12 * h], [0.3 * h, -0.16 * h], [0.32 * h, 0], 0.045 * h, 0.055 * h, 5)]),
  poly([[-0.06 * h, 0.12 * h], [0.06 * h, 0.12 * h], [0.075 * h, -0.08 * h], [0, -0.24 * h], [-0.075 * h, -0.08 * h]]),
  ...on([{ cap: [-0.2 * h, 0.15 * h, 0.062 * h, 0.2 * h, 0.15 * h, 0.062 * h] }]),
];
/** A curling leaf: a rib with lobes, from the origin along +x. */
const acanthus = (len, h, n = 5) => [
  ...Array.from({ length: n }, (_, i) => { const t = (i + 0.4) / n; const l = len * 0.3 * (1.1 - 0.5 * t); const y = h * sin(PI * t) * 0.35; return [petal(len * t + l * 0.3, y + l * 0.34, l, l * 0.5, 0.85), petal(len * t + l * 0.3, y - l * 0.34, l, l * 0.5, -0.85)]; }).flat(),
  petal(len, 0, len * 0.24, len * 0.12, 0), ...on(curve([0, 0], [len * 0.3, h * 0.5], [len * 0.7, h * 0.5], [len, 0], 1.7, 1.15, 7)),
];
const fold = (r, n, turn, out, long, wide) => Array.from({ length: n }, (_, i) => { // broad petals lying across the way out
  const a = turn + (i * 2 * PI) / n; return { poly: circle(0, 0, 1, 20).map(([x, y]) => { const u = r * (out + long * x); const v = r * wide * y * (1 + 0.25 * x); return [u * cos(a) - v * sin(a), u * sin(a) + v * cos(a)]; }) };
});
const rose = (r) => [...fold(r, 5, 0.3, 0.58, 0.46, 0.62), ...on(fold(r, 3, 0.9, 0.27, 0.3, 0.46)), ...on(stroke(Array.from({ length: 9 }, (_, i) => { const a = 0.4 + i * 0.85; const q = r * 0.27 * (1 - i / 9.5); return [q * cos(a), q * sin(a), r * 0.085]; })), 2)];
const shell = (r, n = 9) => [...Array.from({ length: n }, (_, i) => { const a = 0.12 + ((PI - 0.24) * i) / (n - 1); const l = r * (0.8 + 0.2 * sin(a)); const w = (r * 1.42) / n; return { cap: [cos(a) * r * 0.22, sin(a) * r * 0.12, w * 0.5, cos(a) * (l - w), sin(a) * (l - w), w] }; }), ...on([poly([...circle(0, -0.5, r * 0.27, 24)])])];
const gem = (a, b) => [{ poly: ellipse(a, b, 34) }, ...on([{ poly: ellipse(a - 2.1, b - 2.1, 28) }])];
const jewel = (x, y, a, b) => cut([[x - a, y], [x, y - b], [x + a, y], [x, y + b]]);
const crown = () => [
  ...twin([...curve([15.5, 5], [20, 13], [10, 21], [0.8, 18.5], 1.7, 1.5, 9), ...curve([8, 5], [11, 11], [6, 16], [0.6, 17], 1.4, 1.3, 7)]),
  ...[[-15.5, 9.6, 2.3], [15.5, 9.6, 2.3], [-8.2, 9.4, 1.9], [8.2, 9.4, 1.9], [0, 9.8, 2.2]].map(([x, y, r]) => dot(x, y, r)),
  dot(0, 20.4, 2.8, 24), { cap: [0, 23, 1.25, 0, 27.4, 1.25] }, { cap: [-1.9, 25.6, 1.25, 1.9, 25.6, 1.25] },
  slab([[-16.6, -1.6], [16.6, -1.6], [17.4, 5.6], [-17.4, 5.6]]), ...on([jewel(0, 2, 3.4, 2.5), jewel(-11.6, 2, 2.6, 2.1), jewel(11.6, 2, 2.6, 2.1), dot(-6, 2, 1.7, 18), dot(6, 2, 1.7, 18)]),
];
const beads = (list, y = 0) => list.map(([x, r]) => dot(x, y, r, 20));

export const CORNER_ART = {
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

export const CREST_ART = {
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
export const SIDE_ART = {
  bead: () => [dot(0, 0, 5.6, 32), ...twin(beads([[9.6, 3.2], [16.2, 2.8], [22, 2.4]]))],
  laurel: () => [...twin([5, 11.6, 18].flatMap((u) => [petal(u + 1.6, 3, 11.4, 5.6, 0.55), petal(u + 1.6, -3, 11.4, 5.6, -0.55)])), dot(0, 0, 4.2, 28)],
  regency: () => [...twin([...put(scroll(14, 3), 6.4, -0.6, 0, 1), ...beads([[26, 1.9]])]), ...put(palmette(14, 7), 0, -2.6)],
  royal: () => [...twin([...curve([6, -4.4], [10, -8], [18, -6], [21, -1], 1.6, 1.25, 8), ...volute(17.4, 0.4, 3.6, -0.2, 1), jewel(27, -0.6, 3.4, 2.8)]), ...put(fleur(18), 0, -3.4)],
  gem: () => [...Array.from({ length: 14 }, (_, i) => dot(9.6 * cos((i * PI) / 7), 7.6 * sin((i * PI) / 7), 1.55, 14)), ...twin([jewel(16.6, 0, 3.6, 3), ...beads([[22.6, 1.8]])]), ...gem(6.6, 4.8)],
  shell: () => [...twin([...put(scroll(12, 2.6, 1.4, 3.6), 8.6, -1.4), ...beads([[26, 1.9]], -1)]), ...put(shell(13.5, 7), 0, -3)],
  rose: () => [...twin([petal(11.4, 3.2, 11.4, 5.6, 0.45), petal(11.4, -3.2, 11.4, 5.6, -0.45), petal(20.4, 0, 9.4, 4.8, 0)]), ...on(rose(8))],
};

/** The outline of a shape, as points. */
export const outline = (e) => (e.cap ? hullPoly([...circle(e.cap[0], e.cap[1], e.cap[2], 14), ...circle(e.cap[3], e.cap[4], e.cap[5], 14)]) : e.poly);

/** How far a list of shapes reaches along x (or u). */
export const reachOf = (list) => list.reduce((m, e) => outline(e).reduce((n, [x]) => Math.max(n, x), m), 0);

/** Distance along an ellipse from its point at angle a0, and back. */
function rider(a, b, a0) {
  const n = 720; let len = 0;
  const table = (way) => { const out = [[0, a0]]; len = 0; for (let i = 1; i <= n / 2; i++) { const q = a0 + way * (i / n) * PI * 2; const r = a0 + way * ((i - 1) / n) * PI * 2; len += Math.hypot(a * (cos(q) - cos(r)), b * (sin(q) - sin(r))); out.push([len, q]); } return out; };
  const plus = table(1); const minus = table(-1);
  return (s) => { const tab = s >= 0 ? plus : minus; const d = Math.abs(s); let lo = 0; let hi = tab.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tab[m][0] <= d) lo = m; else hi = m; } const [s0, q0] = tab[lo]; const [s1, q1] = tab[hi]; const q = q0 + ((q1 - q0) * (d - s0)) / (s1 - s0 || 1); const nx = cos(q) / a; const ny = sin(q) / b; const l = Math.hypot(nx, ny); return { p: [a * cos(q), b * sin(q)], n: [nx / l, ny / l] }; };
}
/** A strip wrapped round an ellipse: its length, and where a strip point lands. */
export function along(a, b) {
  const r = rider(a, b, 0); let length = 0; for (let i = 0; i < 720; i++) length += Math.hypot(a * (cos(((i + 1) * PI) / 360) - cos((i * PI) / 360)), b * (sin(((i + 1) * PI) / 360) - sin((i * PI) / 360)));
  return { length, to: (x, v) => { const { p, n } = r(x); return [p[0] + n[0] * v, p[1] + n[1] * v]; } };
}
/** Points along an ellipse at an even spacing, with the outward direction. */
export function around(a, b, step) {
  const r = rider(a, b, 0); let L = 0; for (let i = 0; i < 720; i++) L += Math.hypot(a * (cos((i + 1) * PI / 360) - cos(i * PI / 360)), b * (sin((i + 1) * PI / 360) - sin(i * PI / 360)));
  const n = Math.round(L / step); return Array.from({ length: n }, (_, i) => r(((i / n) - 0.5) * L * 0.99999));
}

/**
 * All the carving on a frame, as groups: { key, where, list, move }. `list` is
 * in the group's own space, already scaled; `move` (a 2 x 3 matrix) puts it on
 * the frame, so the same solid can serve every corner.
 */
export function placeArt({ corners, crest, sides, OX, OY, mid, s, round, bow, sideY = 0 }) {
  const SX = [-1, 1, 1, -1]; const SY = [1, 1, -1, -1]; const out = []; const k = ([x, y]) => [x * s, y * s];
  const thick = (e) => (e.cap ? { ...e, cap: e.cap.map((v, i) => (i % 3 === 2 ? Math.max(1.12, v) : v)) } : e);
  const sized = (art) => art().map((e) => thick(remap(e, k, s)));
  if (!round) corners.forEach((name, i) => { if (CORNER_ART[name]) out.push({ key: `c:${name}`, where: i, list: sized(CORNER_ART[name]), move: [-SX[i], 0, 0, -SY[i], SX[i] * (OX - mid) + 0.011, SY[i] * (OY - mid) - 0.007] }); });
  const bend = (list, a0) => { const r = rider(OX - mid, bow === undefined ? OY - mid : OX - mid, a0); const c = r(0).p; return list.map((e) => remap(e, ([x, y]) => { const { p, n } = r(-x); return [p[0] + n[0] * y - c[0] * 0, p[1] + n[1] * y]; })); };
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
export const moved = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
