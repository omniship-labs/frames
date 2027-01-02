// Where a frame that is too big for the bed comes apart: at its corners, so
// every arm is a piece of its own. An arm that is too long to lie straight is
// turned on the bed, and only one that is still too long is cut again.
//
// A corner that is bare is cut along its mitre. One that is carved stays whole:
// the cut runs straight across the next arm, just past the carving. Ovals and
// circles have no corners, so they come apart between the top and the sides.

import type { Joint, P2, Plan } from './types.ts';
import { outline, moved } from './ornaments.ts';

const LEAST = 24; // shortest piece worth printing
const SPARE = 1.2; // the sums here are a little rough, so keep this much of the bed free
export const REACH = 6.5; // how far a tab reaches

/** How wide the head of a tab can be in `free` mm of solid rail. Across a mitre the rail turns away from the tab, and a wall has to stay beside it. */
export const tabWidth = (free: number, mitre: boolean) => Math.min(9, mitre ? (free - 3.6) / 1.31 : free - 3.4);

const spin = ([x, y]: P2, a: number): P2 => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
/** How a flat shape best lies on a square bed: the turn in degrees (0 if it fits as it is) and the longer side it then takes. */
export function turned(points: P2[], usable: number) {
  const size = (deg: number) => { const a = (deg * Math.PI) / 180; const [c, s] = [Math.cos(a), Math.sin(a)]; let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]; for (const [x, y] of points) { const u = x * c - y * s; const v = x * s + y * c; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; } return Math.max(x1 - x0, y1 - y0); };
  let best = { deg: 0, size: size(0) }; if (best.size <= usable) return best;
  for (let deg = 2.5; deg < 180; deg += 2.5) { const s = size(deg); if (s < best.size - 0.01) best = { deg, size: s }; }
  return best;
}

/** The ground between two cuts, from the middle of the opening to well outside the frame. */
export function between(a: Joint, b: Joint, far: number): P2[] {
  const out = (j: Joint, by: number): P2 => [j.p[0] + j.n[0] * by, j.p[1] + j.n[1] * by]; const [a0, b0] = [a, b].map((j) => Math.atan2(j.n[1], j.n[0]));
  let sweep = b0 - a0; while (sweep < -1e-6) sweep += 2 * Math.PI; const n = Math.floor(sweep / 0.5);
  // The outer way round has to stay outside the far ends of both cuts.
  const mid = Array.from({ length: n }, (_, i): P2 => spin([far * 2, 0], a0 + (sweep * (i + 1)) / (n + 1)));
  return [[0, 0], out(a, -a.in), out(a, far), ...mid, out(b, far), out(b, -b.in)];
}
const within = (q: P2[], [x, y]: P2) => { let yes = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [[a, b], [c, e]] = [q[i], q[j]]; if (b > y !== e > y && x < ((c - a) * (y - b)) / (e - b) + a) yes = !yes; } return yes; };

interface Stop { s: number; p: P2; n: P2 }

/** The cuts, in order round the frame, and whether every piece then fits. */
export function arms(d: Plan): { joints: Joint[]; fits: boolean } {
  const { p, f, OX, OY, rail, free, G, R, s: scale } = d; const mid = (G + R) / 2; // tabs sit halfway across the solid part of the rail
  const rim = p.rim !== 'none';

  // --- the line the cuts are on: once round, a stop every millimetre ---------------
  const stops: Stop[] = []; const turns: { s: number; p: P2; n: P2; clear: P2; i: number }[] = []; let total = 0;
  const X = OX - free / 2; const Y = OY - free / 2;
  /** The outlines of someone's own ornaments that lie on a corner. */
  const own = d.art.filter((a) => a.own).map((a) => a.poly); const lie = new Map<number, P2[][]>();
  const owned = (i: number, [x, y]: P2) => { let q = lie.get(i); if (!q) { q = own.filter((poly) => { const xs = poly.map((v) => v[0]); const ys = poly.map((v) => v[1]); const r = rail / 2 + 2; return Math.min(...xs) < x + r && Math.max(...xs) > x - r && Math.min(...ys) < y + r && Math.max(...ys) > y - r; }); lie.set(i, q); } return q; };
  const clears = (i: number, at: P2 = [0, 0]): P2 => { // how far a carved corner reaches along the arms on either side, [across, up]
    const c: P2 = [rail + 10, rail + 10]; if (f) { const r = Math.max(0, ...owned(i, at).flat().map(([x, y]) => Math.hypot(x - at[0], y - at[1]) + free / 2 + 9)); if (r) return [Math.max(c[0], r), Math.max(c[1], r)]; } if (f) return rim ? [Math.max(c[0], 14 * scale + rail / 2), Math.max(c[1], 14 * scale + rail / 2)] : c;
    const [sx, sy] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][i];
    for (const q of owned(i, [sx * X, sy * Y])) for (const [x, y] of q) { if (x * sx > 0) c[0] = Math.max(c[0], OX - Math.abs(x) + 9); if (y * sy > 0) c[1] = Math.max(c[1], OY - Math.abs(y) + 9); }
    for (const g of d.groups) if (g.where === i || (g.key.includes(':corner:') && Math.sign(g.move[4]) === sx && Math.sign(g.move[5]) === sy)) for (const e of g.list) for (const v of outline(e)) { const [x, y] = moved(g.move, v); c[0] = Math.max(c[0], OX - Math.abs(x) + 9); c[1] = Math.max(c[1], OY - Math.abs(y) + 9); }
    return c;
  };
  const line = (length: number, spot: (s: number) => { p: P2; n: P2 }) => { const n = Math.max(1, Math.round(length)); for (let i = 0; i < n; i++) { const s = (length * i) / n; stops.push({ s: total + s, ...spot(s) }); } total += length; };
  const H = Math.SQRT1_2;
  if (!f) {
    // counter-clockwise from the corner at the bottom left; corners are numbered top left, top right, bottom right, bottom left
    for (const [i, a, n, len] of [[3, [-X, -Y], [0, -1], 2 * X], [2, [X, -Y], [1, 0], 2 * Y], [1, [X, Y], [0, 1], 2 * X], [0, [-X, Y], [-1, 0], 2 * Y]] as [number, P2, P2, number][]) {
      turns.push({ s: total, p: a, n: [Math.sign(a[0]) * H, Math.sign(a[1]) * H], clear: clears(i), i }); line(len, (s) => ({ p: [a[0] - n[1] * s, a[1] + n[0] * s], n }));
    }
  } else {
    const corners = f.corners(mid);
    f.ride(mid).forEach((q, i) => {
      if (corners[i]) { const [x, y] = corners[i]; const l = Math.hypot(x, y); const n: P2 = f.spring !== undefined ? [Math.sign(x) * H, -H] : [x / l, y / l]; turns.push({ s: total, p: [x, y], n, clear: clears(i, f.spring !== undefined ? corners[1 - i] : [x, y]), i }); }
      line(q.length, q.spot || ((s) => { const c = s - q.length / 2; const a = q.to(c, 0); const b = q.to(c, 1); return { p: a, n: [b[0] - a[0], b[1] - a[1]] }; }));
    });
    // the arch's first ride is its bottom, which starts at the left corner
    if (f.spring !== undefined) turns.forEach((t, i) => { const [x, y] = corners[1 - i]; t.p = [x, y]; t.n = [Math.sign(x) * H, -H]; });
  }
  const wrap = (s: number) => ((s % total) + total) % total;
  const at = (s: number) => { const w = wrap(s); let lo = 0; let hi = stops.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (stops[m].s <= w) lo = m; else hi = m; } return stops[lo]; };
  const cut = (s: number): Joint & { s: number } => { const q = at(s); return { s, p: q.p, n: q.n, in: free / 2 + R + p.cover + 7, mitre: false, w: tabWidth(free, false) }; };
  const mitred = (t: (typeof turns)[number]): Joint & { s: number } => ({ s: t.s, p: t.p, n: t.n, in: (free / 2 + R + p.cover + 7) * 1.42, mitre: true, w: tabWidth(free, true) });

  // --- where a straight cut can't go, and where it would rather not -------------------
  const gap = (a: number, b: number) => { const v = Math.abs(wrap(a) - wrap(b)); return Math.min(v, total - v); };
  const wide = ({ cord: 17 } as Record<string, number>)[d.hook] || d.reachX + 10.5;
  const side = (t: (typeof turns)[number], s: number) => (f ? t.clear[0] : Math.abs(at(s).n[0]) > 0.5 ? t.clear[1] : t.clear[0]) - free / 2;
  const heart = f?.lobe ? Math.max(32, f.slant!(R - d.gap) * 0.4) : 0; // its latches, up either slope from the foot
  const blocked = (s: number) => {
    const { p: [x, y], n } = at(s);
    if (turns.some((t) => gap(s, t.s) < side(t, s))) return true;
    if (n[1] > 0.3 && d.hang.some((v) => Math.abs(v - x) < wide)) return true;
    if (n[0] > 0.3 && d.side.some((v) => Math.abs(v + y) < wide)) return true;
    if (n[1] < -0.3 && d.cableAt !== null && Math.abs(d.cableAt - x) < 17) return true;
    return !!f?.lobe && ((n[1] < -0.3 && y < f.cutY && Math.abs(Math.abs(x) * Math.SQRT2 - heart) < 16) || (n[1] > 0 && n[0] * x < 0)); // and never down in the dip between its lobes
  };
  const carved = d.art.filter((a) => a.where === 'top' || a.where === 'side');
  const spoils = (s: number) => { const { p: [x, y], n } = at(s); return carved.some(({ poly }) => { let lo = Infinity; let hi = -Infinity; let near = false; for (const [a, b] of poly) { const v = (b - y) * n[0] - (a - x) * n[1]; lo = Math.min(lo, v); hi = Math.max(hi, v); near ||= Math.abs((a - x) * n[0] + (b - y) * n[1]) < rail * 2 + 20; } return near && lo < 9 && hi > -9; }); };
  /** The nearest free spot; of two as near, the higher one, so both sides of the frame get the same. */
  const nearest = (want: number, most: number, soft: boolean) => { for (let k = 0; k <= most; k++) for (const s of [want + k, want - k].sort((a, b) => at(b).p[1] - at(a).p[1])) if (!blocked(s) && !(soft && spoils(s))) return s; return null; };

  // --- does a piece fit? ---------------------------------------------------------------
  const far = 2 * Math.max(OX, OY, d.OB) + 100; const dense = (q: P2[]) => q.flatMap(([x, y], i) => { const [a, b] = q[(i + 1) % q.length]; const n = Math.ceil(Math.hypot(a - x, b - y) / 1.5); return Array.from({ length: n }, (_, k): P2 => [x + ((a - x) * k) / n, y + ((b - y) * k) / n]); });
  const box = (x: number, y: number): P2[] => [[-x, -y], [x, -y], [x, y], [-x, y]];
  const body = [...dense(f ? f.poly(G, 181) : box(OX, OY)), ...dense(f ? f.poly(-p.cover, 181) : box(d.W - p.cover, d.H - p.cover)), ...d.art.flatMap((a) => a.poly), ...d.lobes.flatMap((e, i): P2[] => { const [x, y] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][i]; return e ? [[x * (OX + e), y * (OY + e)], [x * (OX + e), y * (OY - rail - e)], [x * (OX - rail - e), y * (OY + e)]] : []; })];
  const fitsBed = (a: Joint, b: Joint) => { const q = between(a, b, far); const pts = body.filter((v) => within(q, v)); /* its tabs, if it has them */ for (const [j, k] of [[a, -REACH], [b, REACH]] as const) pts.push([j.p[0] - j.n[1] * k, j.p[1] + j.n[0] * k]); return turned(pts, d.usable - SPARE).size <= d.usable - SPARE; };

  // --- the corners --------------------------------------------------------------------
  let joints: ReturnType<typeof cut>[] = [];
  if (!turns.length) {
    for (const n of [4, 6, 8, 10, 12]) { // even all the way round, with the top in the middle of a piece
      const list = (soft: boolean) => Array.from({ length: n }, (_, k) => nearest(total * 0.75 + (total * (k + 0.5)) / n, total / n / 2 - LEAST / 2, soft)); // the ride starts at the left
      for (const soft of [true, false]) { const q = list(soft); if (q.every((s) => s !== null)) { joints = q.map((s) => cut(wrap(s!))).sort((a, b) => a.s - b.s); if (joints.every((a, i) => fitsBed(a, joints[(i + 1) % n]))) return { joints, fits: true }; break; } }
    }
  } else {
    const bare = (i: number) => !rim && !lie.get(i)?.length && (!!f || (p.corners[i] === 'square' && p.ornaments[i] === 'none')); const flat = f ? true : OX <= OY; // the shorter arms keep the carved corners
    for (const t of turns) {
      if (bare(t.i)) { joints.push(mitred(t)); continue; }
      if (p.shape === 'hexagon' && Math.abs(t.p[1]) < 1) continue; // the point at either side stays on its arm
      for (const way of [1, -1]) { let s = t.s; do s += way; while (blocked(s) && gap(s, t.s) < total / 8); if (Math.abs(at(s).n[0]) > 0.5 === flat) { joints.push(cut(wrap(s))); break; } }
    }
    if (f?.spring !== undefined) { const len = f.ride(mid)[0].length; const up = f.spring - f.corners(mid)[0][1]; for (const s of [len + up, total - up]) if (!blocked(s) && joints.every((j) => gap(j.s, s) >= LEAST)) joints.push(cut(s)); } // where its sides turn into the curve
    joints.sort((a, b) => a.s - b.s);
  }

  // --- an arm that is still too long ------------------------------------------------------
  let fits = true; const all: typeof joints = [];
  joints.forEach((a, i) => {
    const b = joints[(i + 1) % joints.length]; const long = wrap(b.s - a.s) || total; all.push(a); if (fitsBed(a, b)) return;
    const tryOut = (n: number, soft: boolean) => { const q = Array.from({ length: n - 1 }, (_, k) => nearest(a.s + (long * (k + 1)) / n, long / n / 2, soft)); if (q.some((s) => s === null)) return null; const list = q.map((s) => cut(s!)); const row = [a, ...list, b]; const ends = [a.s, ...list.map((j) => j.s), a.s + long]; return ends.every((v, k) => !k || v - ends[k - 1] >= LEAST) && row.every((j, k) => !k || fitsBed(row[k - 1], j)) ? list : null; };
    for (let n = 2; n <= 12; n++) { const list = tryOut(n, true) || tryOut(n + 1, true) || tryOut(n, false); if (list) { all.push(...list); return; } }
    fits = false;
  });
  return { joints: all, fits };
}
