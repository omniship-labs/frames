// The sizes drawn on the model: where each one goes, which number of the recipe
// it follows, and the part of the frame it belongs to.
//
// Same axes as geometry.ts: x runs LEFT, y up, z away from the viewer, in mm.
// A line runs from a to b; `off` moves it clear of the frame, with a thin lead
// back to the spot it measures. Sizes from front to back are drawn on a cut
// through the top rail, `cut.x` from the middle.
import { PROFILES, single } from './catalog.ts';
import { rect } from './ornaments.ts';
import type { Cut, Line, Measure, P2, P3, Plan, Recipe, Side } from './types.ts';

interface Sizes { KEY: { shank: number; drop: number }; LAP: number; BEVEL: number; MAT: number }
const line = (a: P3, b: P3, off: P3 = [0, 0, 0], label: Pick<Line, 'mid' | 'to'> = {}): Line => ({ a, b, off, ...label });
const box = (x0: number, x1: number, y0: number, y1: number) => rect(x0, y0, x1, y1);
type Rest = Partial<Pick<Measure, 'mm' | 'edit' | 'zone' | 'aside'>>;
function book() {
  const list: Measure[] = [];
  const put = (id: string, name: string, view: Side, l?: Line, rest: Rest = {}) => list.push({ id, name, view, mm: l ? Math.hypot(...l.a.map((v, i) => l.b[i] - v)) : 0, line: l, ...rest });
  return { list, put };
}
/** How far below the frame its feet reach, in a picture of it. */
const feet = ({ stand, shape }: Recipe) => (stand === 'hang' ? 0 : shape === 'rect' ? 18 : 30);

/** The sizes of the picture below and beside the frame, and of the whole frame above and on the other side. */
function across(put: ReturnType<typeof book>['put'], p: Recipe, [lo, hi]: [P3, P3], [cx, cy]: P2, [cols, rows]: P2, zone: P2[][][]) {
  const far = Math.max(hi[0] - lo[0], hi[1] - lo[1]) * 0.07; const y = lo[1] - far - feet(p); const x = lo[0] - far; const [w, h] = [p.w / 2, p.h / 2]; const tall = !single(p.shape);
  const names = { screen: 'Screen', cloth: 'Cloth', object: 'Inside', stand: 'Frame', picture: 'Picture' }; const name = names[p.holds];
  put('w', `${name} width`, 'front', line([cx + w, y, 0], [cx - w, y, 0]), { edit: { k: 'w', at: p.w, by: 1 }, zone });
  if (tall) put('h', `${name} height`, 'front', line([x, cy - h, 0], [x, cy + h, 0]), { edit: { k: 'h', at: p.h, by: 1 }, zone });
  if (p.holds === 'stand') return;
  put('outw', 'Outside width', 'front', line([hi[0], hi[1], 0], [lo[0], hi[1], 0], [0, far, 0], p.shape === 'hexagon' ? { mid: 0.2 } : {}), { edit: { k: 'w', at: p.w, by: 1 / cols }, zone });
  if (tall || hi[1] - lo[1] - (hi[0] - lo[0]) < -0.2) put('outh', 'Outside height', 'front', line([hi[0], lo[1], 0], [hi[0], hi[1], 0], [far, 0, 0], { mid: 0.15 }), tall ? { edit: { k: 'h', at: p.h, by: 1 / rows }, zone } : {});
}

/** `k` holds geometry's own constants, `ends` the finished frame's [min, max]. */
export function measures(d: Plan, k: Sizes, ends: [P3, P3]): { measures: Measure[]; cut: Cut } {
  const { p, G, OX, OY, W, H, rail, zc, D, pic, f, sight, set } = d; const { KEY } = k; const { list, put } = book(); const [lo, hi] = ends;
  const edge = (g: number): P2[] => (f ? f.poly(g, 120) : box(-W - g, W + g, -H - g, H + g)); const ext = (g: number) => (f ? f.ext(g) : { x: W + g, t: H + g, b: H + g });
  const windows = (g: number) => set.at.map(([x, y]) => (f ? f.poly(g - d.wider, 120) : box(x - p.w / 2 - g, x + p.w / 2 + g, y - p.h / 2 - g, y + p.h / 2 + g)));
  const see = ext(-p.cover); const ring = [edge(G), edge(-p.cover)]; const mid = f?.cutY ?? 0; const UP: P3 = [0, 0.02, 0]; const DOWN: P3 = [0, -0.02, 0];

  // --- from the front
  const seen = k.BEVEL - k.LAP; // how far from the picture's edge the mat's window is
  across(put, p, ends, [-set.at[0][0], set.at.at(-1)![1]], [set.cols, set.rows], windows(p.mat ? seen : -p.cover).map((q) => [q]));
  put('rail', 'Molding', 'front', p.shape === 'hexagon' ? line([0, OY - rail, 0], [0, OY, 0], [-0.02, 0, 0]) : line([OX, mid, 0], [OX - rail, mid, 0], UP), { edit: { k: 'rail', at: rail, by: 1 }, zone: [ring] });
  if (p.mat) {
    const cx = -set.at[0][0]; const x = cx + p.w / 2 + seen; const inner = f?.ext(seen - d.wider);
    put('mat', 'Mat', 'front', p.shape === 'hexagon' ? line([0, inner!.t, pic], [0, see.t, pic], [0.02, 0, 0]) : line([see.x, mid, pic], [inner?.x ?? x, mid, pic], DOWN), { edit: { k: 'mat', at: p.mat, by: 1 }, zone: [[edge(-p.cover), ...windows(seen)]] });
  }
  if (set.at.length > 1) {
    const { cols, rows } = set; const [px, py] = [p.w + p.between, p.h + p.between]; const half = p.between / 2 - seen; const strips: P2[][][] = []; const Y = set.h / 2 + seen;
    for (let i = 1; i < cols; i++) { const x = (i - cols / 2) * px; strips.push([box(x - half, x + half, -Y, Y)]); }
    for (let i = 1; i < rows; i++) { const y = (i - rows / 2) * py; for (let c = 0; c < cols; c++) { const x = (c - (cols - 1) / 2) * px; strips.push([box(x - p.w / 2 - seen, x + p.w / 2 + seen, y - half, y + half)]); } }
    const [x, y] = [(1 - cols / 2) * px, (1 - rows / 2) * py]; const at = set.at.at(-1)!;
    put('between', 'Between', 'front', cols > 1 ? line([x + p.between / 2, at[1], pic], [x - p.between / 2, at[1], pic], DOWN) : line([0, y - p.between / 2, pic], [0, y + p.between / 2, pic], [-0.02, 0, 0]), { edit: { k: 'between', at: p.between, by: 1 }, zone: strips });
  }
  if (p.skin && p.edge === 'own') { const l = Math.min(p.skin.size, 2 * OX - 4) / 2; const y = f ? f.top(0, G - rail / 2) : OY - rail / 2; put('skin', 'One repeat', 'front', line([l, y, 0], [-l, y, 0], UP), { zone: [ring], aside: true }); put('press', 'Finish', 'front', undefined, { zone: [ring], aside: true }); }

  // --- on a cut through the top rail, clear of the middle, where the hanger is
  const x = -(f ? (f.lobe ?? (f.flat && p.shape === 'hexagon' ? f.flat(G) * 0.5 : Math.min(12, OX * 0.15))) : OX * 0.42); const top = (g: number) => (f ? f.top(x, g) : H + g); const high = Math.max(top(G), OY - 2); const lip = top(-p.cover); const room = (high - lip) * 0.16 + 1; const low = lip - room * 2.4;
  const deep = (z0: number, z1: number, y: number, off: number) => line([x, y, z0], [x, y, z1], [0, off, 0]); const slab = (z0: number, z1: number, y0: number, y1: number) => [[box(z0, z1, y0, y1)]];
  const thickest = Math.max(...d.shape.map((q) => q[1])); const shaped = !PROFILES.find((o) => o.id === p.profile)?.thin;
  put('extra', 'Depth', 'side', deep(lo[2], D, high, room), { edit: { k: 'extra', at: d.extra, by: 1 }, zone: slab(d.za - Math.max(0.4, d.extra), d.za, lip, top(G)) });
  put('relief', 'Shape depth', 'side', thickest > 0.3 ? deep(0, thickest, lip, -room) : undefined, { ...(shaped && thickest > 0.3 ? { edit: { k: 'relief', at: p.relief, by: p.relief / thickest } } : {}), zone: thickest > 0.3 ? [[[...d.shape.map(([u, z]): P2 => [z, top(G - u)]), [thickest, lip], [thickest, top(G)]]]] : slab(0, 0.4, lip, top(G)) });
  if (p.holds !== 'object') put('cover', 'Overlap', 'side', line([x, lip, sight], [x, top(0), sight], [0, 0, lo[2] - sight - 2]), { mm: p.cover, edit: { k: 'cover', at: p.cover, by: 1 }, zone: slab(sight, pic, lip, top(0)) });
  const sheet = pic + p.pane + (p.mat ? k.MAT + 0.04 : 0); const names = { screen: 'Panel', cloth: 'Cloth', object: '', stand: '', picture: 'Picture' };
  if (p.holds !== 'object') put('thick', names[p.holds], 'side', line([x, lip - room * 0.4, sheet], [x, lip - room * 0.4, sheet + p.thick], undefined, { to: [0, 0, 1] }), { edit: { k: 'thick', at: p.thick, by: 1 }, zone: slab(sheet, sheet + p.thick, low - 400, top(0)) });
  if (p.room) { const z = p.holds === 'object' ? pic + p.pane : zc - p.room; put('room', 'Room', 'side', deep(z, z + p.room, low + room * 0.6, 0), { edit: { k: 'room', at: p.room, by: 1 }, zone: slab(z, z + p.room, low - 400, top(0)) }); }

  // --- from the back: where the screws go
  const over = (x0: number, x1: number, y: number, off: number) => line([x1, y, D], [x0, y, D], [0, off, 0]); const tall = (y0: number, y1: number, x: number, off: number) => line([x, y0, D], [x, y1, D], [off, 0, 0]);
  const [x0, reach] = [d.hang[0], d.reachX]; const nail = { keyhole: 'screw', sawtooth: 'nail', cord: 'cord bar', bar: 'screw', strips: '', none: '' }[d.hook];
  const spot = { keyhole: d.keyY + KEY.drop, sawtooth: d.lowest + 8, cord: d.cordY, bar: d.barY, strips: 0, none: 0 }[d.hook];
  if (nail && d.hang.length) {
    if (d.hang.length > 1) put('apart', d.hook === 'bar' ? 'Between the bars' : `Between the ${nail}s`, 'back', over(d.hang[0], d.hang[1], spot, -KEY.drop - 14));
    if (d.hook !== 'cord') put('drop', `Top to the ${nail}`, 'back', tall(spot + { keyhole: KEY.shank, sawtooth: 1.2, bar: 4.9 }[d.hook as 'bar'], hi[1], x0, reach + 4));
    if (d.side.length && d.hook !== 'cord') {
      const x = (d.hook === 'keyhole' ? spot + KEY.shank : spot + 1.2) + OX - OY; const a = d.side.at(-1)!;
      put('sidedrop', `Left edge to the ${nail}, on its side`, 'back', over(x, hi[0], a, -reach - 4));
      if (a) put('sideapart', `Between the ${nail}s, on its side`, 'back', tall(-a, a, x, -KEY.drop - 14));
    }
  } else { const { x, t, b } = ext(d.R - d.gap); put('panelw', 'Back width', 'back', over(-x, x, -b, t * 0.45)); if (p.shape !== 'circle') put('panelh', 'Back height', 'back', tall(-b, t, x, -x * 0.4)); }
  return { measures: list, cut: { x: -x, y: [low, high], z: [lo[2], D] } };
}

/** The same for a frame that someone has, which only gets a stand. */
export function standing(p: Recipe, edge: number, f: Plan['f']): { measures: Measure[]; cut: Cut } {
  const { list, put } = book(); const [X, Y, D] = [p.w / 2, p.h / 2, p.thick]; const outer = (g: number): P2[] => (f ? f.poly(g, 120) : box(-X - g, X + g, -Y - g, Y + g)); const x = -(f ? X * 0.1 : X * 0.42); const top = f ? f.top(x) : Y;
  across(put, p, [[-X, -Y, 0], [X, Y, D]], [0, 0], [1, 1], [[outer(0), outer(-edge)]]);
  put('thick', 'Depth', 'side', line([x, top, 0], [x, top, D], [0, 4, 0]), { edit: { k: 'thick', at: D, by: 1 }, zone: [[box(0, D, top - edge, top)]] });
  return { measures: list, cut: { x: -x, y: [top - edge - 4, top], z: [0, D] } };
}
