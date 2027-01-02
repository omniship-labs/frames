// Where things stand in the 3D view, and where to look at them from. Only sums, no drawing.
import { Vector3 } from 'three';
import type { Info, Measure, P3, Part, Result } from '../types.ts';

export type View = 'front' | 'back' | 'side' | 'apart' | 'print';
/** One size to draw: a line from `a` to `b`, with thin leads to what it measures. */
export interface Ruler {
  a: Vector3;
  b: Vector3;
  from?: [Vector3, Vector3];
  mid?: number;
  to?: Vector3;
}

/** How far a part has moved from its place: pulled apart, and with the back tipped open. */
export function pose(
  kind: Part['kind'] | 'art',
  middle: Vector3,
  { recipe, outer, depth, split, zc, pivot }: Info,
  apart: number,
  open: number,
): { at: P3; tip: number } {
  const far = Math.max(outer[0], outer[1]) * apart;
  const mat = recipe.mat > 0;
  const out = (v: number) => Math.sign(Math.round(v / 5)) * far * 0.05;
  const tip = -open * 0.62;
  const at: P3 = {
    frame: split ? [out(middle.x), out(middle.y), 0] : [0, 0, 0],
    ghost: [0, 0, 0],
    mat: [0, 0, far * 0.14],
    art: [0, 0, far * (mat ? 0.24 : recipe.holds === 'object' ? 0.3 : recipe.holds === 'cloth' ? 0.13 : 0.2)],
    tray: [0, 0, far * 0.3],
    board: [0, 0, far * (mat ? 0.34 : 0.26)],
    clamp: [0, 0, far * (mat ? 0.44 : 0.38)],
    spacer: [0, 0, far * 0.38],
    back: [
      0,
      pivot - pivot * Math.cos(tip) + zc * Math.sin(tip),
      far * 0.56 + apart * depth + zc - zc * Math.cos(tip) - pivot * Math.sin(tip),
    ], // around its top edge
    bar: [0, 0, far * 0.74 + apart * depth],
    foot: [0, -far * 0.14, 0],
    base: [0, -far * 0.14, 0],
  }[kind] as P3;
  return { at, tip: kind === 'back' ? tip : 0 };
}

/** The print beds in rows, for a view that is `room` times as wide as it is high. */
export function layBeds({ beds, info }: Result, room: number) {
  const bed = info.recipe.bed;
  const cols = Math.max(1, Math.round(Math.sqrt(beds.length * Math.min(2, Math.max(0.6, room)))));
  const rows = Math.ceil(beds.length / cols);
  const pitch = bed + 26;
  return {
    bed,
    w: cols * pitch,
    h: rows * pitch,
    at: beds.map((_, i): P3 => [
      (i % cols) * pitch - (cols * pitch - 26) / 2,
      (rows - 1 - Math.floor(i / cols)) * pitch - (rows * pitch - 26) / 2,
      0,
    ]),
  };
}
export type Beds = ReturnType<typeof layBeds>;

/** Where the line of a size goes in the view, or nowhere for one that has none. */
export function ruler({ line, view }: Measure): Ruler | undefined {
  if (!line) return;
  const [p, q, o] = [line.a, line.b, line.off].map(([x, y, z]) => new Vector3(-x, y, -z));
  if (view === 'side') for (const v of [p, q]) v.x -= 0.3; // just inside the cut, or it would be cut off as well
  return {
    a: p.clone().add(o),
    b: q.clone().add(o),
    from: o.length() ? [p, q] : undefined,
    mid: line.mid,
    to: line.to && new Vector3(-line.to[0], line.to[1], -line.to[2]),
  };
}
/** The sizes to show. What is being changed comes first: alone among the rest, or beside the picture's own size. */
export function sizesOn({ measures }: Info, view: View, measuring: boolean, part: string | null) {
  const on = measures.filter((m) => m.view === view);
  const own = view === 'front' ? on.filter((m) => m.id === 'w' || m.id === 'h') : [];
  const now = on.find((m) => m.id === part);
  return measuring ? (now ? [now] : on.filter((m) => !m.aside)) : now && !own.includes(now) ? [...own, now] : own;
}

/** Where the camera goes for a view. Measuring needs room on all sides of the front. */
export function look({ info }: Result, laid: Beds, view: View, room: number, measuring: boolean) {
  const [w, h] = info.outer;
  const far = Math.max(w, h);
  const print = view === 'print';
  const fit = (a: number, b: number) => Math.max(b, a / room) / (2 * Math.tan(Math.PI / 12));
  const below = view === 'front' ? far * 0.07 + (info.recipe.stand === 'hang' ? 0 : info.round ? 30 : 18) : 0; // room for the sizes under it
  const { x, y, z } = info.cut;
  const [deep, high] = [z[1] - z[0], y[1] - y[0]];
  const dist = {
    front: measuring
      ? fit(w + far * 0.5, (h + far * 0.14 + below) * 1.2)
      : fit(w * 1.12 + far * 0.44, h * 1.3 + below * 1.1),
    side: fit(deep * 1.9 + high * 0.7, high * 1.75),
    back: fit(w * 1.4, h * 1.42),
    apart: fit(w * 1.8, h * 1.7),
    print: fit(laid.w * 1.16, laid.h * 1.12),
  }[view];
  const from = (
    {
      front: measuring ? [0, 0.03, 1] : [-0.1, 0.06, 1],
      side: [1, 0.03, 0.06],
      back: [0.42, 0.2, -1],
      apart: [0.95, 0.42, -0.85],
      print: [0, 1.5, 0.8],
    } as Record<View, P3>
  )[view];
  const target =
    view === 'side'
      ? new Vector3(x, (y[0] + y[1]) / 2, -(z[0] + z[1]) / 2)
      : new Vector3(
          view === 'front' && !measuring ? far * 0.07 : 0,
          print ? 0 : view === 'front' ? -below * (measuring ? 0.5 : 0.55) : -h * 0.05,
          view === 'apart' ? -far * 0.24 : 0,
        );
  return { dist, target, eye: new Vector3(...from).normalize().multiplyScalar(dist).add(target) };
}
