// Where someone's own ornaments go. Each has one or more of eight spots round
// the frame, and can be moved from there along the rail, and in or out.
// Everything here is as seen from the front: x runs right, y up.
//
// Spots on the left are worked out, and the ones on the right mirror them. On a
// rectangle the corners at the bottom mirror the ones at the top, so one corner
// piece does all four. At the top and the sides the top of an ornament faces
// out; at the bottom it stays upright.
import { rect } from './ornaments.ts';
import type { Outline } from './shapes.ts';
import type { Import, Move, P2, Spot8 } from './types.ts';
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
  return { to, aim, round: !!f };
}

/** Each ornament at each of its spots. The ones whose file isn't here are left out. */
export function place(list: Import[], ground: Ground): Placed8[] {
  if (!list.length) return []; const { k = 1 } = ground; const line = track(ground);
  return list.flatMap((item) => {
    const made = shapeOf(item.file, item.face, item.size); if (!made) return [];
    return item.at.map((spot): Placed8 => {
      const mirror = ['tr', 'r', 'br'].includes(spot); const low = spot === 'bl' || spot === 'br'; const square = !line.round && spot.length === 2;
      // Further along means towards the middle of the top or the bottom, up a side, and right at the top and bottom.
      const s = line.aim(AIM[spot]) + item.along * k * (low || spot === 'b' ? -1 : 1); const { p, n } = line.to(s); const out: P2 = square && !item.along ? [-Math.SQRT1_2, low ? -Math.SQRT1_2 : Math.SQRT1_2] : n;
      const base = square ? 0 : spot === 'b' ? Math.atan2(-n[1], -n[0]) - Math.PI / 2 : low ? Math.atan2(-n[1], n[0]) - Math.PI / 2 : Math.atan2(n[1], n[0]) - Math.PI / 2; // for a low corner, before it is turned over
      const a = base + (item.turn * Math.PI) / 180; const fx = item.flip ? -k : k; const m: Move = [Math.cos(a) * fx, Math.sin(a) * fx, -Math.sin(a) * k, Math.cos(a) * k, p[0] + out[0] * item.across * k, p[1] + out[1] * item.across * k];
      if (low) { m[1] *= -1; m[3] *= -1; } if (mirror) { m[0] *= -1; m[2] *= -1; m[4] *= -1; }
      return { item, spot, move: m, rings: made.rings };
    });
  });
}
