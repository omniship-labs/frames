// Where removable sticky strips go on the back of a frame: in pairs, left and
// right, spread evenly round it. Bigger frames are heavier and get more.
import type { Outline } from './shapes.ts';
import type { P2 } from './types.ts';

export const STRIP = { wide: 16, long: 54 }; // a small removable strip, 5/8 x 2 1/8 in
const EACH = 240; // mm of frame for one strip, going from the middle of the top to the middle of the bottom
const MOST = 8; // on either side

/** The middle of a strip, and how far it is turned from upright in degrees. */
export type Strip = [x: number, y: number, turn: number];
export interface Room {
  f: Outline | null; OX: number; OY: number; G: number; R: number; free: number;
  busy: [x0: number, x1: number, y0: number, y1: number][]; // what the strips must stay clear of
  high: boolean; // nothing else holds the frame, so the top needs a strip or it tips off the wall
}

/** The outline of a strip, `long` from end to end. */
export const stripAt = ([x, y, turn]: Strip, long: number, wide = STRIP.wide): P2[] => { const a = (turn * Math.PI) / 180; const [c, s] = [Math.cos(a), Math.sin(a)]; return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P2[]).map(([i, j]): P2 => { const [u, v] = [(i * wide) / 2, (j * long) / 2]; return [x + u * c - v * s, y + u * s + v * c]; }); };

/** The strips for a frame, or none when its rail is too narrow. */
export function strips({ f, OX, OY, G, R, free, busy, high }: Room): { long: number; at: Strip[] } {
  const long = Math.min(STRIP.long, OY * 1.1); const edge = G - 0.6;
  const within = (x: number, y: number) => (f ? f.inside(x, y, edge) : Math.abs(x) <= OX - 0.59 && Math.abs(y) <= OY - 0.59);
  const open = (x: number, y: number) => (f ? f.inside(x, y, R + 0.2) : Math.abs(x) < OX - free + 0.19 && Math.abs(y) < OY - free + 0.19);
  // The left half of the outline, from the top down.
  const line: P2[] = f ? [[0, f.top(0, edge)], ...f.poly(edge, 181).filter(([x]) => x > 0.01).sort((a, b) => Math.atan2(a[0], -a[1]) - Math.atan2(b[0], -b[1])).reverse(), [0, f.bot(0, edge)]] : [[0, OY - 0.6], [OX - 0.6, OY - 0.6], [OX - 0.6, 0.6 - OY], [0, 0.6 - OY]];
  const spots: { s: number; at: Strip }[] = []; const corner = f ? 0 : Math.max(12, free); let total = 0;
  for (let i = 1; i < line.length; i++) {
    const [[x0, y0], [x1, y1]] = [line[i - 1], line[i]]; const l = Math.hypot(x1 - x0, y1 - y0); if (l < 1e-6) continue;
    const [tx, ty] = [(x1 - x0) / l, (y1 - y0) / l]; const n = Math.max(1, Math.ceil(l / 2)); const turn = (Math.atan2(tx, -ty) * 180) / Math.PI;
    for (let k = 0; k < n; k++) {
      const q = ((k + 0.5) * l) / n; const on = (along: number, deep: number): P2 => [x0 + tx * (q + along) + ty * deep, y0 + ty * (q + along) - tx * deep]; const end = long * 0.42;
      if (!f && ((i > 1 && q < long / 2 + corner) || (i < 3 && l - q < long / 2 + corner))) continue;
      let deep = 0; while (deep < 20 && ![-end, end].every((a) => within(...on(a, deep)))) deep += 0.25; // on a curve it sits further in
      if (![-long / 2, long / 2].every((v) => within(...on(v, deep + 3)))) continue; // and never past a corner
      if ([-end, -end / 2, 0, end / 2, end].some((a) => open(...on(a, deep + STRIP.wide)))) continue;
      const at: Strip = [...on(0, deep + STRIP.wide / 2), turn]; const box = stripAt(at, long); const xs = box.map((b) => b[0]); const ys = box.map((b) => b[1]); const [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      if (a > 4 && !busy.some((w) => a < w[1] && b > w[0] && c < w[3] && d > w[2])) spots.push({ s: total + q, at });
    }
    total += l;
  }
  if (high && !spots.some((v) => v.at[1] >= 0)) return { long, at: [] };
  const many = Math.min(MOST, Math.max(1, Math.round(total / EACH))); const got: typeof spots = [];
  for (let i = 0; i < many; i++) {
    const want = many === 1 ? total * 0.4 : (total * (i + 0.5)) / many;
    const ok = spots.filter((v) => (i || !high || v.at[1] >= 0) && got.every((g) => Math.abs(g.s - v.s) >= long + 34)).sort((a, b) => Math.abs(a.s - want) - Math.abs(b.s - want))[0];
    if (ok) got.push(ok);
  }
  return { long, at: got.flatMap(({ at: [x, y, t] }): Strip[] => [[-x, y, -t], [x, y, t]]) };
}
