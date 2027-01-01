// What a leaning frame stands on: two feet, one long block, or one wide foot
// with the curve of a round frame. Every design is a side view that gets
// pulled out sideways, so it prints flat with no overhangs.
//
// Side views are drawn as (depth, height): the viewer is to the left, the
// table is at height 0.
import type { CrossSection as Flat, Mat4 } from 'manifold-3d';
import { circle, hullPoly, rect } from './ornaments.ts';
import type { Keep, Kernel, P2, Solid, Stand } from './types.ts';

const TILT = (10 * Math.PI) / 180; const cos = Math.cos(TILT); const sin = Math.sin(TILT);
const curve = (a: P2, b: P2, c: P2, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const s = i / n; return [0, 1].map((k) => a[k] * (1 - s) ** 2 + 2 * b[k] * s * (1 - s) + c[k] * s * s) as P2; });

/**
 * `q`: { foot, D, OX, OY, tall, rim, drop, front, keep, cable, usable }. OY is how
 * far the frame reaches below its middle, `tall` its whole height and `rim` its
 * outline when it has no flat bottom. `drop` is how far
 * carving hangs below the frame, `front` how far it stands before it, and
 * `keep` how much of each end the feet stay clear of.
 */
interface Wish {
  foot: string; D: number; OX: number; OY: number; tall: number; rim: ((g: number) => { pieces: P2[][]; bot: (x: number) => number }) | null;
  drop: number; front: number; keep: number; cable: number | null; usable: number; slack?: number;
}
export function stand(M: Kernel, t: Keep, q: Wish): Stand {
  const { Manifold, CrossSection } = M; const { foot, D, OX, OY, tall, rim, drop, front: zf, keep, cable, usable, slack = 0.5 } = q;
  const cs = (poly: P2[]) => t(new CrossSection([poly], 'NonZero')); const hull = (pts: P2[]) => cs(hullPoly(pts)); const join = (list: Flat[]) => list.reduce((a, b) => t(a.add(b))); const less = (a: Flat, b: Flat) => t(a.subtract(b));
  const long = foot === 'block'; const slot = D + slack;
  const round = !!rim; const thick = round ? Math.min(90, OX * 0.62) * (rim(0).pieces.length > 1 ? 0.75 : 1) : long ? Math.max(36, Math.min(usable - 1, 1.3 * OX, 2 * (OX - keep))) : 14; const lift = round ? OY + rim(0).bot(thick / 2) : 0; const floor = 5 + drop + lift;
  const tip = (z: number, y: number): P2 => [z * cos + y * sin, floor + sin * D - z * sin + y * cos]; // frame (z back, y up) to side view
  const easel = foot === 'easel'; const rise = easel ? Math.min(tall * 0.525, usable * 0.72) : long ? Math.min(40, 14 + tall * 0.05) : Math.min(60, 26 + tall * 0.06);
  const reach = easel ? D + 24 + rise * 0.42 : D + 24 + (tall / 2) * Math.tan(TILT); const lip = -7 - zf; const line = (a: P2, b: P2, r0: number, r1 = r0) => hull([...circle(...a, r0, 20), ...circle(...b, r1, 20)]);
  // The part that works: a lip in front, a seat below, and something to lean on.
  const catchLip = hull([[lip, 0], [2, 0], tip(-zf, 0), tip(-zf, 8), tip(-zf - 3.5, 8), [lip, 3]]);
  const base = foot === 'scroll' ? reach - Math.min(9, rise * 0.24) * 0.6 : reach; const seat = hull([[lip, 0], [base, 0], [base, 3], tip(slot, 0), tip(-zf, 0), [lip, 3]]);
  const prop = (r: number, deep: number) => hull([tip(slot, -0.01), [slot * 0.9, 0], [slot + deep, 0], tip(slot + deep, 0), tip(slot + deep, r), tip(slot, r)]);
  const wedge = hull([tip(slot, -0.01), [slot * 0.9, 0], [reach, 0], [reach, 4], tip(slot + 5, rise), tip(slot, rise)]);
  /** A curl like the end of a scroll, from the bottom round and in. `way` 1 curls to the back. */
  const curl = (x: number, r: number, way: number) => { const out: Flat[] = []; const pen = 1.5; const n = 40; const at = (i: number): P2 => { const a = -Math.PI / 2 + (i / n) * Math.PI * 3.5; const k = (r - pen) * (1 - 0.72 * (i / n)); return [x + way * k * Math.cos(a), r + k * Math.sin(a)]; }; for (let i = 0; i < n; i++) out.push(line(at(i), at(i + 1), pen)); const eye = at(n); out.push(cs(circle(eye[0], eye[1], 2.3, 20))); return out; };
  let side: Flat;
  if (long) {
    const back = Math.max(slot + 20, reach - 8); side = join([hull([[lip - 5, 0], [2, 0], tip(-zf, 0), tip(-zf, 9), tip(-zf - 5, 9), [lip - 5, floor + 2]]), hull([[lip - 5, 0], [back, 0], [back, 5], tip(slot, 0), tip(-zf, 0)]), hull([tip(slot, -0.01), [slot * 0.9, 0], [back, 0], [back, 10], tip(slot + 9, rise), tip(slot, rise)])]);
  } else if (foot === 'step') {
    const n = 4; const top = tip(slot + 4, rise); const x0 = tip(slot, 0)[0]; const steps = Array.from({ length: n }, (_, i) => cs(rect(x0, 0, top[0] + ((reach - top[0]) * i) / (n - 1), top[1] * (1 - i / n))));
    side = join([catchLip, seat, prop(rise, 4), ...steps, cs(rect(lip - 4, 0, 0, Math.min(5, floor)))]);
  } else if (foot === 'open') {
    const inner = t(t(t(less(wedge, cs(rect(-99, -9, 999, 4.6))).offset(-6.6, 'Round')).offset(2.4, 'Round')).simplify(0.02)); side = less(join([catchLip, seat, wedge]), inner);
  } else if (foot === 'scroll') {
    const a = tip(slot, rise); const b = tip(slot + 5, rise); const r = Math.min(9, rise * 0.24); const end = Math.max(reach - r * 0.6, b[0] + 14); const c0 = tip(slot, 0);
    const sweep = cs([[c0[0], 0], [end, 0], [end, 3], ...curve([end, 3], [b[0] + 2, 4], b), a, c0]); const knob = tip(slot + 3.6, rise - 0.5);
    side = join([catchLip, seat, prop(rise * 0.98, 3.4), sweep, cs(circle(...knob, 3.6, 28)), ...curl(end, r, 1), ...curl(lip + 1, Math.min(7, floor + 2), -1)]);
  } else if (easel) {
    const top = tip(slot + 3, rise); side = join([catchLip, seat, hull([tip(slot, 0), tip(slot, rise), tip(slot + 6, rise), tip(slot + 6, 0)]), line(top, [reach - 3, 3], 3), line(tip(slot + 3, rise * 0.42), [top[0] + (reach - 3 - top[0]) * 0.58, top[1] + (3 - top[1]) * 0.58], 2.4), cs(circle(...top, 4.6, 28))]);
  } else side = join([catchLip, wedge, seat]);
  side = less(side, cs([tip(-zf, 0), tip(slot, 0), tip(slot, 400), tip(-zf, 400)])); side = t(less(side, cs(rect(-999, -99, 999, 0))).simplify(0.02));

  let solid = t(side.extrude(thick)); const bits = solid.decompose().map(t); if (bits.length > 1) solid = bits.reduce((a, b) => (b.volume() > a.volume() ? b : a));
  // Side view (depth, height, width) to frame space, undoing the tilt.
  const place = (x: number): Mat4 => { const y0 = floor + sin * D; return [0, sin, cos, 0, 0, cos, -sin, 0, 1, 0, 0, 0, x - thick / 2, -y0 * cos - OY + lift, y0 * sin, 1]; };
  if (round) {
    const seated = t(t(solid.transform(place(0))).subtract(t(t(t(new CrossSection(rim(0.3).pieces, 'Positive')).extrude(D + slack + zf)).translate([0, 0, -zf]))));
    const m = place(0); const inv: Mat4 = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1]; for (let i = 0; i < 3; i++) inv[12 + i] = -(inv[i] * m[12] + inv[4 + i] * m[13] + inv[8 + i] * m[14]); // back to its own space, to print on its side
    return { id: 'stand', name: 'Stand', kind: 'foot', solids: [seated], print: t(seated.transform(inv)), count: 1, at: 0, tilt: TILT };
  }
  if (long) {
    if (cable !== null) solid = t(solid.subtract(t(t(Manifold.cube([99, 99, 17])).translate([slot * 0.6, 0.0, thick / 2 + cable - 8.5]))).subtract(t(t(Manifold.cube([99, 3, 17])).translate([slot * 0.6, -1, thick / 2 + cable - 8.5]))));
    const all = solid.decompose().map(t); if (all.length > 1) solid = all.reduce((a, b) => (b.volume() > a.volume() ? b : a));
    return { id: 'block', name: 'Long stand', kind: 'base', solids: [t(solid.transform(place(0)))], print: t(solid.rotate([90, 0, 0])), count: 1, at: 0, tilt: TILT };
  }
  let x = Math.max(thick, OX - keep - thick / 2); if (cable !== null) x = Math.max(x, Math.abs(cable) + 8 + thick / 2);
  return { id: 'foot', name: 'Foot', kind: 'foot', solids: [-x, x].map((v) => t(solid.transform(place(v)))), print: solid, count: 2, at: x, tilt: TILT };
}
