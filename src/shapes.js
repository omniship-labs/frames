// The outline of a frame that is not a rectangle, as functions of `g`: how far
// out from the picture's own edge to go (below 0 is inwards). Every outline is
// the same on the left and the right, with (0, 0) in the middle of the picture.
//
// Hollows are built as convex hulls. A heart is not convex, so it comes as two
// halves that each are.
import { along, around, ellipse } from './ornaments.js';

const { PI, SQRT2, SQRT1_2, sqrt, abs, min, max, cos, sin, hypot, acos } = Math;
const arc = (x, y, r, a0, a1, n) => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / (n - 1); return [x + r * cos(a), y + r * sin(a)]; });
const flip = (q) => q.map(([x, y]) => [-x, y]).reverse();

/** A smooth stretch of outline between two corners. `parts` are lines [from, to] and arcs [x, y, r, a0, a1]; `ends` say how a mitre widens a strip there. */
function stretch(parts, ends) {
  const list = []; let len = 0; for (const q of parts) { const l = q.length === 2 ? hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) : q[2] * abs(q[4] - q[3]); if (l > 1e-6) list.push([len, l, q]); len += l; }
  const spot = (s) => { // place and outward direction at s from the start
    const [s0, l, q] = list.findLast((e) => s >= e[0]) || list[0]; const t = (s - s0) / l;
    if (q.length === 2) { const [[a, b], [c, d]] = q; const n = [(d - b) / l, (a - c) / l]; return { p: [a + (c - a) * t, b + (d - b) * t], n }; }
    const a = q[3] + (q[4] - q[3]) * t; return { p: [q[0] + q[2] * cos(a), q[1] + q[2] * sin(a)], n: [cos(a), sin(a)] };
  };
  return { length: len, ends, spot, to: (x, v) => { const { p, n } = spot(x + len / 2); return [p[0] + n[0] * v, p[1] + n[1] * v]; } };
}

function oval(w, h) {
  const [a, b] = [w / 2, h / 2]; const up = (x, g) => (abs(x) >= a + g ? 0 : (b + g) * sqrt(1 - (x / (a + g)) ** 2));
  return {
    poly: (g, n) => ellipse(a + g, b + g, n), top: up, bot: (x, g) => -up(x, g), side: (y, g) => (abs(y) >= b + g ? 0 : (a + g) * sqrt(1 - (y / (b + g)) ** 2)),
    ext: (g) => ({ x: a + g, t: b + g, b: b + g }), corners: () => [], cutY: 0,
    ride: (g) => { const r = along(a + g, b + g); return [{ length: r.length, to: r.to, whole: true }]; }, beads: (g, step) => around(a + g, b + g, step),
  };
}

/** Flat at the top and the bottom, a point on either side. */
function hexagon(w, h) {
  const d = h / 2; const R = (g) => (d + g) * (2 / sqrt(3)); const at = (g) => Array.from({ length: 6 }, (_, k) => [R(g) * [1, 0.5, -0.5, -1, -0.5, 0.5][k], (d + g) * [0, 1, 1, 0, -1, -1][k]]);
  const up = (x, g) => max(0, min(d + g, (R(g) - abs(x)) * sqrt(3))); const k = sqrt(1 / 3);
  return {
    poly: at, top: up, bot: (x, g) => -up(x, g), side: (y, g) => max(0, R(g) - abs(y) / sqrt(3)), ext: (g) => ({ x: R(g), t: d + g, b: d + g }), flat: (g) => R(g) / 2, corners: at, cutY: 0,
    ride: (g) => { const q = at(g); return q.map((a, i) => stretch([[a, q[(i + 1) % 6]]], [k, k])); },
  };
}

/** A door: straight sides under half a circle. */
function arch(w, h) {
  const r = w / 2; const cy = h / 2 - r; const low = (g) => -h / 2 - g;
  const top = (x, g) => (abs(x) >= r + g ? cy : cy + sqrt((r + g) ** 2 - x * x));
  return {
    poly: (g, n) => [[-r - g, low(g)], [r + g, low(g)], ...arc(0, cy, r + g, 0, PI, Math.round(n * 0.6))], top, bot: (x, g) => low(g), side: (y, g) => (y <= cy ? r + g : y >= cy + r + g ? 0 : sqrt((r + g) ** 2 - (y - cy) ** 2)),
    ext: (g) => ({ x: r + g, t: h / 2 + g, b: h / 2 + g }), flat: (g) => r + g, corners: (g) => [[r + g, low(g)], [-r - g, low(g)]], cutY: min(0, cy), spring: cy, bow: cy,
    ride: (g) => { const [x, y] = [r + g, low(g)]; return [stretch([[[-x, y], [x, y]]], [1, 1]), stretch([[[x, y], [x, cy]], [0, cy, x, 0, PI], [[-x, cy], [-x, y]]], [1, 1])]; },
  };
}

/** A square on its corner with half a circle on each upper side. */
function heart(w, h) {
  const r = w / (2 + SQRT2); const a = r * SQRT1_2; const foot = -h / 2; const cy = foot + 3 * a; const low = (g) => foot - SQRT2 * g;
  const turn = (g) => (g > 0 ? acos(-a / (r + g)) : 0.75 * PI); const notch = (g) => (g > 0 ? cy + sqrt((r + g) ** 2 - a * a) : cy + a + SQRT2 * g); // where the halves meet
  const half = (g, n) => { const m = Math.round(n * 0.4); return [[0, low(g)], ...(g > 0 ? arc(a, cy, r + g, -PI / 4, turn(g), m) : [...arc(a, cy, r + g, -PI / 4, 0.75 * PI, m - 1), [0, notch(g)]])]; };
  const top = (x, g) => { x = abs(x); return x < -g * SQRT1_2 ? notch(g) + x : x >= a + r + g ? cy : cy + sqrt((r + g) ** 2 - (x - a) ** 2); };
  const bend = (g) => a + (r + g) * SQRT1_2; const bot = (x, g) => { x = abs(x); return x <= bend(g) ? low(g) + x : cy - sqrt(max(0, (r + g) ** 2 - (x - a) ** 2)); };
  return {
    poly: (g, n) => { const q = half(g, n); return [...q, ...flip(q).slice(1, -1)]; }, pieces: (g, n) => { const q = [...half(g, n), [-0.05, notch(g) - 0.05], [-0.05, low(g) + 0.05]]; return [q, flip(q)]; }, top, bot,
    side: (y, g) => (y < cy - (r + g) * SQRT1_2 ? max(0, y - low(g)) : a + sqrt(max(0, (r + g) ** 2 - (y - cy) ** 2))),
    ext: (g) => ({ x: a + r + g, t: cy + r + g, b: -low(g) }), corners: (g) => [[0, low(g)], [0, notch(g)]], cutY: cy, lobe: a, low, slant: (g) => 2 * r + g,
    ride: (g) => {
      const e = turn(g); const k = g > 0 ? cos(e) / sin(e) : -1; const [q, z] = [r + g, [0, notch(g)]]; const s = SQRT1_2 * q;
      return [stretch([[[0, low(g)], [a + s, cy - s]], [a, cy, q, -PI / 4, e], [[a + q * cos(e), cy + q * sin(e)], z]], [1, k]), stretch([[z, [-a - q * cos(e), cy + q * sin(e)]], [-a, cy, q, PI - e, 1.25 * PI], [[-a - s, cy - s], [0, low(g)]]], [k, 1])];
    },
  };
}

/** The outline for a picture of w x h, or null for a rectangle. With `by`, every g counts from that much further out. */
export function outlineOf(shape, w, h, by = 0) {
  const f = { oval, circle: oval, arch, hexagon, heart }[shape]?.(w, h); if (!f) return null;
  const o = { pieces: (g, n) => [f.poly(g, n)] }; for (const [k, v] of Object.entries(f)) o[k] = typeof v !== 'function' ? v : ['top', 'bot', 'side'].includes(k) ? (x, g = 0) => v(x, g + by) : (g = 0, ...n) => v(g + by, ...n);
  if (by) o.pieces = f.pieces ? (g, n) => f.pieces(g + by, n) : (g, n) => [f.poly(g + by, n)];
  o.inside = (x, y, g = 0) => abs(x) < o.ext(g).x && y < o.top(x, g) && y > o.bot(x, g) && !(f.side(y, g + by) <= abs(x));
  // Points at an even spacing with the outward direction, one on every corner.
  o.beads ||= (g, step) => o.ride(g).flatMap((q) => { const n = max(1, Math.round(q.length / step)); return Array.from({ length: n }, (_, i) => ({ ...q.spot((i * q.length) / n), corner: !i })); });
  o.kind = shape;
  return o;
}
