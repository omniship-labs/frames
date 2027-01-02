// Where someone's own ornaments go. Each has one or more of eight spots round
// the frame, and can be moved from there along the rail, and in or out.
// Everything here is as seen from the front: x runs right, y up.
//
// Spots on the left are worked out, and the ones on the right mirror them. On a
// rectangle the corners at the bottom mirror the ones at the top, so one corner
// piece does all four. At the top and the sides the top of an ornament faces
// out; at the bottom it stays upright.
import { rect } from './ornaments.ts';
import { cells } from './catalog.ts';
import { outlineOf, type Outline } from './shapes.ts';
import type { Import, Info, Move, P2, Spot8 } from './types.ts';
import { shapeOf } from './relief.ts';

/** The frame it goes on: outline `f` (null for a rectangle of 2 OX x 2 OY) that reaches G past the picture, and its rail. `k` is the scale it is drawn at. */
interface Ground { f: Outline | null; G: number; OX: number; OY: number; rail: number; k?: number }
export interface Placed8 { item: Import; spot: Spot8; move: Move; rings: P2[][] }

const AIM: Record<Spot8, P2> = { tl: [-1, 1], t: [0, 1], tr: [-1, 1], r: [-1, 0], br: [-1, -1], b: [0, -1], bl: [-1, -1], l: [-1, 0] };

/** The middle of the rail as a line to walk, clockwise, and how far along it each spot is. */
function track({ f, G, OX, OY, rail }: Ground) {
  const q = (f ? f.poly(G - rail / 2, 720) : rect(rail / 2 - OX, rail / 2 - OY, OX - rail / 2, OY - rail / 2)).toReversed(); const ends = [0];
  q.forEach(([x, y], i) => { const [a, b] = q[(i + 1) % q.length]; ends.push(ends[i] + Math.hypot(a - x, b - y)); }); const total = ends.at(-1)!;
  const to = (s: number) => { const v = ((s % total) + total) % total; let i = 0; for (let hi = q.length; hi - i > 1;) { const m = (i + hi) >> 1; if (ends[m] <= v) i = m; else hi = m; } const [[x, y], [a, b]] = [q[i], q[(i + 1) % q.length]]; const l = ends[i + 1] - ends[i] || 1; const t = (v - ends[i]) / l; const d: P2 = [(a - x) / l, (b - y) / l]; return { p: [x + (a - x) * t, y + (b - y) * t] as P2, n: [-d[1], d[0]] as P2 }; };
  /** How far along the line is the place that lies in direction (x, y) from the middle. */
  const aim = ([x, y]: P2) => {
    if (!f && x && y) { const i = q.findIndex(([a, b]) => a * x > 0 && b * y > 0); return ends[i]; }
    if (f && x && y) { const c = f.corners(G - rail / 2).find(([a, b]) => a * x > 0 && b * y > 0 && Math.abs(b) > Math.abs(a) * 0.4); if (c) { let best = 0; q.forEach(([a, b], i) => { if (Math.hypot(a - c[0], b - c[1]) < Math.hypot(q[best][0] - c[0], q[best][1] - c[1])) best = i; }); return ends[best]; } }
    for (let i = 0; i < q.length; i++) { const [[a, b], [c, d]] = [q[i], q[(i + 1) % q.length]]; const [u, v] = [a * y - b * x, c * y - d * x]; if (u * v > 0 || u === v) continue; const t = u / (u - v); if ((a + (c - a) * t) * x + (b + (d - b) * t) * y > 0) return ends[i] + (ends[i + 1] - ends[i]) * t; }
    return 0;
  };
  /** How far along the line comes nearest to a place. */
  const near = ([x, y]: P2) => { let best = Infinity; let at = 0; q.forEach(([a, b], i) => { const [c, d] = q[(i + 1) % q.length]; const l = ends[i + 1] - ends[i]; if (!l) return; const t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / (l * l))); const far = Math.hypot(x - a - (c - a) * t, y - b - (d - b) * t); if (far < best) { best = far; at = ends[i] + l * t; } }); return at; };
  return { to, aim, near, total, round: !!f };
}

/** The ground of a frame that was built. */
export function groundOf({ recipe: p, rail, wider = 0 }: Info): Ground {
  const set = cells(p); const f = outlineOf(p.shape, set.w, set.h, wider); const G = rail - p.cover; const e = f?.ext(G); return { f, G, OX: e ? e.x : set.w / 2 + wider + G, OY: e ? e.t : set.h / 2 + wider + G, rail };
}
/** The other way round: how far along and across a spot has to be moved for its ornament to lie at (x, y). */
export function reachFor(spot: Spot8, [x, y]: P2, ground: Ground) {
  const line = track(ground); const to: P2 = [RIGHT.includes(spot) ? -x : x, y]; const home = line.aim(AIM[spot]); const s = line.near(to); const back = spot.startsWith('b') ? -1 : 1; const round = Math.round;
  let along = s - home; if (along > line.total / 2) along -= line.total; if (along < -line.total / 2) along += line.total; along = round(along * back) + 0;
  const { p, n } = line.to(home + along * back); const out = line.round || spot.length === 1 || along ? n : diagonal(spot); return { along, across: round((to[0] - p[0]) * out[0] + (to[1] - p[1]) * out[1]) + 0 };
}
/** How long it is round the middle of the rail. */
export const loopOf = (ground: Ground) => track(ground).total;
/** A copy of an ornament on the nearest empty stretch of the rail, or where there is most room left. */
export function copyOf(item: Import, list: Import[], ground: Ground): Import {
  const line = track(ground); const home = line.aim(AIM.t);
  const taken = list.flatMap((o) => place([o], ground).map(({ move: [, , , , x, y] }) => ({ p: [x, y] as P2, room: (o.size + item.size) / 2 + 3 })));
  const [from] = place([item], ground); const start = from ? line.near([from.move[4], from.move[5]]) : home;
  let best = { s: start, spare: -Infinity };
  for (let d = 0; d <= line.total / 2 && best.spare < 0; d += 2) for (const s of [start + d, start - d]) { const { p, n } = line.to(s); const spare = Math.min(...taken.map((o) => Math.hypot(p[0] + n[0] * item.across - o.p[0], p[1] + n[1] * item.across - o.p[1]) - o.room)); if (spare > best.spare && best.spare < 0) best = { s, spare }; }
  let along = Math.round(best.s - home) % line.total; if (along > line.total / 2) along -= line.total; if (along < -line.total / 2) along += line.total;
  return { ...item, at: ['t'], along: Math.round(along) };
}
const RIGHT: Spot8[] = ['tr', 'r', 'br']; const diagonal = (spot: Spot8): P2 => [-Math.SQRT1_2, spot[0] === 'b' ? -Math.SQRT1_2 : Math.SQRT1_2];

/** Each ornament at each of its spots. The ones whose file isn't here are left out. */
export function place(list: Import[], ground: Ground): Placed8[] {
  if (!list.length) return []; const { k = 1 } = ground; const line = track(ground);
  return list.flatMap((item) => {
    const made = shapeOf(item.file, item.face, item.size); if (!made) return [];
    return item.at.map((spot): Placed8 => {
      const mirror = RIGHT.includes(spot); const low = spot === 'bl' || spot === 'br'; const square = !line.round && spot.length === 2;
      // Further along means towards the middle of the top or the bottom, up a side, and right at the top and bottom.
      const s = line.aim(AIM[spot]) + item.along * k * (low || spot === 'b' ? -1 : 1); const { p, n } = line.to(s); const out: P2 = square && !item.along ? diagonal(spot) : n;
      const base = square ? 0 : spot === 'b' ? Math.atan2(-n[1], -n[0]) - Math.PI / 2 : low ? Math.atan2(-n[1], n[0]) - Math.PI / 2 : Math.atan2(n[1], n[0]) - Math.PI / 2; // for a low corner, before it is turned over
      const a = base + (item.turn * Math.PI) / 180; const fx = item.flip ? -k : k; const m: Move = [Math.cos(a) * fx, Math.sin(a) * fx, -Math.sin(a) * k, Math.cos(a) * k, p[0] + out[0] * item.across * k, p[1] + out[1] * item.across * k];
      if (low) { m[1] *= -1; m[3] *= -1; } if (mirror) { m[0] *= -1; m[2] *= -1; m[4] *= -1; }
      return { item, spot, move: m, rings: made.rings };
    });
  });
}
