// Where things stand in the 3D view, and where to look at them from. Only sums, no drawing.
import { Box3, Vector3 } from 'three';
import { single } from '../catalog.ts';
import type { Info, Measure, P3, Part, Result } from '../types.ts';

export type View = 'front' | 'back' | 'apart' | 'print';
/** One size to draw: a line from `a` to `b`, with thin leads to what it measures. */
export interface Ruler {
  a: Vector3;
  b: Vector3;
  from?: [Vector3, Vector3];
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

/** The sizes to draw: one detail's, or the picture's own when nothing is being measured. */
export function rulers({ info, beds }: Result, laid: Beds, item?: Measure): Ruler[] {
  const V = (x: number, y: number, z = 0) => new Vector3(x, y, z);
  const far = Math.max(info.outer[0], info.outer[1]);
  if (!item) {
    const { picture, recipe, outer } = info;
    const [w, h] = recipe.holds === 'stand' ? outer : [picture.w, picture.h];
    const [ox, oy] = [picture.at[0][0], picture.at.at(-1)![1]];
    const y = -outer[1] / 2 - far * 0.07 - (recipe.stand === 'hang' ? 0 : info.round ? 30 : 18);
    const x = outer[0] / 2 + far * 0.07;
    return [
      { a: V(ox - w / 2, y), b: V(ox + w / 2, y) },
      ...(single(recipe.shape) ? [] : [{ a: V(x, oy - h / 2), b: V(x, oy + h / 2) }]),
    ];
  }
  if (item.view !== 'print')
    return item.lines.map(({ a, b, off }) => {
      const [p, q, o] = [a, b, off].map((v) => V(-v[0], v[1], -v[2]));
      return { a: p.clone().add(o), b: q.clone().add(o), from: [p, q] };
    });
  const i = beds.findIndex((b) => b.some((o) => o.name === item.part));
  if (i < 0) return [];
  const it = beds[i].find((o) => o.name === item.part)!;
  const { min, max } = new Box3().setFromArray(it.mesh.pos);
  const g = Math.max(max.x - min.x, max.y - min.y) * 0.06;
  const on = (x: number, y: number, z: number) => V(laid.at[i][0] + it.x + x, z, -(laid.at[i][1] + it.y + y)); // the beds lie down
  const line = (a: P3, b: P3, [dx, dy]: number[]): Ruler => ({
    a: on(a[0] + dx, a[1] + dy, a[2]),
    b: on(b[0] + dx, b[1] + dy, b[2]),
    from: [on(...a), on(...b)],
  });
  return [
    line([min.x, min.y, 0], [max.x, min.y, 0], [0, -g]),
    line([max.x, min.y, 0], [max.x, max.y, 0], [g, 0]),
    line([min.x, min.y, 0], [min.x, min.y, max.z], [-g, 0]),
  ];
}

/** Where the camera goes for a view, or close to the detail being measured. */
export function look({ info }: Result, laid: Beds, view: View, room: number, item?: Measure, lines: Ruler[] = []) {
  const [w, h] = info.outer;
  const far = Math.max(w, h);
  const print = view === 'print';
  const fit = (a: number, b: number) => Math.max(b, a / room) / (2 * Math.tan(Math.PI / 12));
  const below = view === 'front' ? far * 0.07 + (info.recipe.stand === 'hang' ? 0 : info.round ? 30 : 18) : 0; // room for the sizes under it
  const dist = {
    front: fit(w * 1.12 + far * 0.44, h * 1.3 + below * 1.1),
    back: fit(w * 1.4, h * 1.42),
    apart: fit(w * 1.8, h * 1.7),
    print: fit(laid.w * 1.16, laid.h * 1.12),
  }[view];
  let from = (
    { front: [-0.1, 0.06, 1], back: [0.42, 0.2, -1], apart: [0.95, 0.42, -0.85], print: [0, 1.5, 0.8] } as Record<
      View,
      P3
    >
  )[view];
  let target = new Vector3(
    view === 'front' ? far * 0.07 : 0,
    print ? 0 : view === 'front' ? -below * 0.55 : -h * 0.05,
    view === 'apart' ? -far * 0.24 : 0,
  );
  let away = dist;
  if (item && lines.length) {
    const box = new Box3().setFromPoints(lines.flatMap(({ a, b, from = [] }) => [a, b, ...from]));
    const q = box.getSize(new Vector3());
    const side = item.view === 'side';
    const least = print ? 60 : far * (side ? 0.26 : 0.42);
    target = box.getCenter(new Vector3());
    from = side ? [1, 0.12, 0.3] : view === 'back' ? [0.12, 0.08, -1] : from;
    away = fit(Math.max(least, (side ? q.z : q.x) * 1.5), Math.max(least, (print ? q.z * 1.1 + q.y : q.y) * 1.4));
  }
  return { dist, away, target, eye: new Vector3(...from).normalize().multiplyScalar(away).add(target) };
}
