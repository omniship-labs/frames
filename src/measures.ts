// What every detail of a frame measures, and where on the frame to draw it.
//
// Same axes as geometry.js: x runs LEFT, y up, z away from the viewer, in mm.
// Each entry is { id, group, name, view, mm: [..], lines: [{ a, b, off }] }.
// A line runs from a to b; `off` moves it clear of the frame, with a thin
// lead back to the spot it measures.
import { heightAt } from './mouldings.ts';
import { moved } from './ornaments.ts';
import { stripAt } from './tape.ts';
import { outlineOf } from './shapes.ts';
import type { Group, Line, Measure, P2, P3, Part, Plan, Side } from './types.ts';

const LOBE: Record<string, string> = { block: 'Corner block', disc: 'Corner disc', diamond: 'Corner diamond', clover: 'Corner clover' };
const NAMES = ['top left', 'top right', 'bottom right', 'bottom left']; // as seen from the front

interface Sizes { KEY: { head: number; shank: number; drop: number; deep: number }; PANEL: number; HOOK: number; PAD: number; TAB: number; CABLE: number; LAP: number; BEVEL: number }
/** `k` holds geometry's own constants, `box` the finished frame's [min, max]. */
export function measures(d: Plan, k: Sizes, box: [P3, P3], parts: Part[]) {
  const { p, OX, OY, W, H, rail, zc, D, pic, round, free, f } = d; const { KEY, HOOK, PAD, TAB, LAP, BEVEL } = k; const [PW, PH] = [p.w / 2, p.h / 2]; const several = d.set.at.length > 1; const [cx, cy] = [d.set.at[0][0], d.set.at.at(-1)![1]]; const [lo, hi] = box; const list: Measure[] = [];
  const far = Math.max(hi[0] - lo[0], hi[1] - lo[1]); const gap = far * 0.05 + 2; const sight = d.sight; const circle = p.shape === 'circle'; const odd = ['arch', 'hexagon', 'heart'].includes(p.shape); const size = (g: number) => (f ? f.ext(g) : { x: W + g, t: H + g, b: H + g }); const own = f && outlineOf(p.shape, p.w, p.h); // g out from the edge of the mat, or of the picture
  const line = (a: P3, b: P3, off: P3 = [0, 0, 0]): Line => ({ a, b, off }); const span = ({ a, b }: Line) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const put = (group: string, id: string, name: string, view: Side, ...lines: Line[]) => list.push({ id, group, name, view, mm: lines.map(span), lines });
  const over = (x0: number, x1: number, y: number, z: number, off = 0) => line([x1, y, z], [x0, y, z], [0, off, 0]); const tall = (y0: number, y1: number, x: number, z: number, off = 0) => line([x, y0, z], [x, y1, z], [off, 0, 0]);
  const deep = (x: number, y: number, z0: number, z1: number, off = 0) => line([x, y, z0], [x, y, z1], [0, off, 0]);
  // Two sizes of a flat outline: along the bottom and up the right side.
  const flat = (q: P2[], z: number) => { const xs = q.map((v) => v[0]); const ys = q.map((v) => v[1]); const [a, b, c, e] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; const g = Math.max(1.5, (b - a) * 0.06); return [over(a, b, c, z, -g), tall(c, e, a, z, -g)]; };

  const all = 'The whole frame';
  put(all, 'outside', 'Outside', 'front', over(lo[0], hi[0], lo[1], 0, -gap), ...(circle && hi[1] - lo[1] - (hi[0] - lo[0]) < 0.2 ? [] : [tall(lo[1], hi[1], lo[0], 0, -gap)]));
  put(all, 'depth', 'Front to back', 'side', deep(-OX, -OY, lo[2], D, -gap * 0.6));
  put(all, 'picture', ({ screen: 'The screen', cloth: 'The cloth', object: 'The space inside' } as Record<string, string>)[p.holds] || (several ? 'Each picture' : 'The picture'), 'front', over(cx - PW, cx + PW, cy - PH, pic, PH * 0.35), ...(circle ? [] : [tall(cy - PH, cy + PH, cx - PW, pic, PW * 0.45)]));
  if (p.mat) { const g = BEVEL - LAP; const { x: a, t: b, b: b0 } = own ? own.ext(g) : { x: PW + g, t: PH + g, b: PH + g }; const y0 = p.shape === 'heart' ? f!.cutY : cy; put(all, 'mat', 'Mat you see', 'front', p.shape === 'hexagon' ? tall(b, size(-p.cover).t, 0, pic) : over(-size(-p.cover).x, cx - a, y0, pic)); put(all, 'seen', p.holds === 'cloth' ? 'Cloth you see' : several ? 'What you see of each' : 'Picture you see', 'front', over(cx - a, cx + a, cy - b0, pic, b * 0.35), ...(circle ? [] : [tall(cy - b0, cy + b, cx - a, pic, a * 0.45)])); if (several) put(all, 'between', 'Mat between the pictures', 'front', d.set.cols > 1 ? over(cx + a, cx + PW + p.between + (PW - a), cy, pic) : tall(cy + b, cy + PH + p.between + (PH - b), 0, pic)); }
  const see = size(-p.cover); put(all, 'opening', p.holds === 'screen' ? 'Screen you see' : p.mat ? 'Opening of the frame' : p.holds === 'cloth' ? 'Cloth you see' : p.holds === 'object' ? 'Opening of the frame' : 'Picture you see', 'front', over(-see.x, see.x, -see.b, sight, H * 0.35), ...(circle ? [] : [tall(-see.b, see.t, -see.x, sight, W * 0.45)]));

  if (p.holds === 'object') put(all, 'inner', 'How deep the space is', 'side', deep(-OX, 0, pic + p.pane, pic + p.pane + p.room, 0));

  const edge = 'Molding';
  put(edge, 'rail', 'Width of the molding', 'front', p.shape === 'hexagon' ? tall(OY - rail, OY, 0, 0) : over(-OX, -OX + rail, p.shape === 'heart' ? f!.cutY : 0, 0));
  put(edge, 'side', 'Thickness at the outside', 'side', deep(-OX, round ? 0 : -OY * 0.5, heightAt(d.shape, 0), D));
  if (sight - Math.min(...d.shape.map((q) => q[1])) > 0.3) put(edge, 'shape', 'How far the shape drops', 'side', deep(-OX + rail, -OY, 0, sight, -gap * 0.6));

  const kind = odd ? 'none' : p.edge; const fine = Math.min(1.5, rail / 20);
  if (kind === 'egg' || kind === 'scroll') { const [u0, h] = kind === 'egg' ? [0.62 * rail, 0.165 * rail] : [0.55 * rail, 0.115 * rail + 0.8 * fine]; const x = -(OX - u0); put('Finish', 'row', kind === 'egg' ? 'Width of the egg row' : 'Width of the vine', 'front', over(x - h, x + h, 0, -1)); }
  if (['pearl', 'rope', 'leaf', 'duo'].includes(kind)) {
    const u0 = (kind === 'leaf' ? 0.66 : 0.89) * rail; const r = 1.75 * fine; const x = -(OX - u0); const z = heightAt(d.shape, u0) - r;
    const y = round ? 0 : (() => { const len = OY - u0; const n = Math.max(1, Math.round((2 * len) / { pearl: 2 * r + 0.35, duo: 2 * r + 0.35, rope: 1.5 * r, leaf: 6.4 * fine }[kind]!)); return -len + (2 * len * Math.round(n / 2)) / n; })();
    if (kind === 'pearl' || kind === 'duo') put('Finish', 'row', 'Each pearl', 'front', over(x - r, x + r, y, z));
    if (kind === 'leaf') { const h = 0.17 * rail; const w = 6.4 * fine * 0.9; put('Finish', 'row', 'Each leaf', 'front', over(x - h, x + h, y - w / 2, z, -1), tall(y - w / 2, y + w / 2, x - h, z, -1)); }
    if (kind === 'rope') { const b = Math.hypot(1.7 * 0.75, 0.85 * 0.66) * r; put('Finish', 'row', 'Width of the rope', 'front', over(x - b, x + b, y, z)); }
  }

  const SX = [1, -1, -1, 1]; const SY = [1, 1, -1, -1]; const bite = Math.max(2, free - 2); // from here on, corners as seen from the front
  const each = (names: string[], draw: (name: string, i: number, where: string) => void) => { const seen = new Map<string, number[]>(); names.forEach((n, i) => { if (!seen.has(n)) seen.set(n, []); seen.get(n)!.push(i); }); for (const [n, at] of seen) draw(n, at[0], at.length === names.length ? '' : `, ${at.map((i) => NAMES[i]).join(' and ')}`); };
  if (!round) each(d.recipe.corners, (n, i, where) => {
    const [x, y] = [SX[i] * OX, SY[i] * OY]; const mx = x - (SX[i] * rail) / 2; const my = y - (SY[i] * rail) / 2; const e = d.lobes[[1, 0, 3, 2][i]]; const id = `corner-${i}`; const inn = [-SX[i], -SY[i]];
    if (LOBE[n]) {
      const a = { block: rail / 2 + e * 0.8, disc: rail / 2 + e * 0.95, diamond: rail / 2 + e, clover: rail / 2 + e }[n]!; const b = n === 'clover' ? rail * 0.6 : a; const [x0, x1] = [mx - SX[i] * b, mx + SX[i] * a].sort((q, w) => q - w); const [y0, y1] = [my - SY[i] * b, my + SY[i] * a].sort((q, w) => q - w);
      put('Corners', id, LOBE[n] + where, 'front', line([x1, SY[i] > 0 ? y1 : y0, -1], [x0, SY[i] > 0 ? y1 : y0, -1], [0, SY[i] * 3, 0]), ...(n === 'disc' ? [] : [line([SX[i] > 0 ? x1 : x0, y0, -1], [SX[i] > 0 ? x1 : x0, y1, -1], [SX[i] * 3, 0, 0])]));
    }
    const cutBy = { round: Math.min(rail * 0.9, bite * 1.5), cut: bite, scoop: bite, deco: Math.max(2.4, Math.min(free - 4.2, 11)) }[n];
    if (cutBy) put('Corners', id, ({ round: 'Curve of the corner', cut: 'Corner cut off', scoop: 'Corner scooped out', deco: 'Corner stepped in' })[n] + where, 'front', line([x, y, 0], [x + inn[0] * cutBy, y, 0], [0, SY[i] * 2, 0]));
  });

  const art = (g: Group) => g.list.flatMap((e) => (e.cap ? [0, 3].flatMap((o) => { const [x, y, r] = e.cap.slice(o, o + 3); return Array.from({ length: 16 }, (_, j): P2 => [x + r * Math.cos((j * Math.PI) / 8), y + r * Math.sin((j * Math.PI) / 8)]); }) : e.poly)).map((q) => moved(g.move, q));
  const carved = d.groups.filter((g) => !g.key.startsWith('e:')); const top = carved.find((g) => g.where === 'top'); const side = carved.find((g) => g.where === 'side' && art(g)[0][0] < 0) || carved.find((g) => g.where === 'side');
  if (p.rim !== 'none') put('Carving', 'rim', 'How far the edge reaches out', 'front', over(OX, OX + d.over[1], 0, 0));
  if (top) put('Carving', 'crest', 'Top', 'front', ...flat(art(top), lo[2]));
  if (side) put('Carving', 'sides', 'Sides', 'front', ...flat(art(side), lo[2]));
  if (!round) each(d.recipe.ornaments, (n, i, where) => { const g = d.groups.find((q) => q.where === [1, 0, 3, 2][i]); if (g) put('Carving', `art-${i}`, `Corners${where}`, 'front', ...flat(art(g), lo[2])); });
  if (lo[2] < -0.3) put('Carving', 'proud', 'How far the carving stands out', 'side', deep(-OX, OY, lo[2], 0, gap * 0.4));

  const back = 'Back'; const { x: E, t: F, b: FB } = size(d.R - d.gap);
  put(back, 'panel', 'Back panel', 'back', over(-E, E, -FB, D, F * 0.45), ...(circle ? [] : [tall(-FB, F, E, D, -E * 0.4)]));
  put(back, 'sheet', 'Thickness of the back', 'side', deep(-OX, -OY * 0.2, zc, D - 0.2));
  put(back, 'space', p.holds === 'screen' ? 'Room for screen and board' : p.holds === 'cloth' ? 'Room for the cloth and board' : p.holds === 'object' ? 'Room for the sheet and the box' : 'Room for the picture', 'side', deep(-OX, OY * 0.2, pic, zc));
  const latch = d.latches[0]; if (latch && !latch.way) { const y = f ? f.bot(latch.c, d.R - d.gap) : -F; put(back, 'tab', 'Finger tab', 'back', over(latch.c - PAD, latch.c + PAD, y + TAB, D, 3), tall(y, y + TAB, latch.c + PAD, D, 3)); }
  put(back, 'hook', 'How far the catch hooks in', 'side', line([-OX, latch ? -FB : 0, zc + HOOK], [-OX, (latch ? -FB : 0) - HOOK, zc + HOOK]));
  if (d.cableAt !== null) put(back, 'cable', 'Cable slot', 'back', over(d.cableAt - k.CABLE, d.cableAt + k.CABLE, -OY, D, -3));

  const x0 = d.hang[0];
  if (d.hook === 'keyhole' && d.hang.length) {
    const y1 = d.keyY + KEY.drop; const hang = 'Hanging';
    if (d.hang.length > 1) put(hang, 'apart', 'Between the two screws', 'back', over(d.hang[0], d.hang[1], y1, D, -KEY.drop - 14));
    put(hang, 'drop', 'Top of the frame to the screw', 'back', tall(y1 + KEY.shank, hi[1], x0, D, KEY.head + 4));
    put(hang, 'hole', 'Hole for the screw head', 'back', over(x0 - KEY.head, x0 + KEY.head, d.keyY, D, -KEY.head - 3));
    put(hang, 'slot', 'Slot for the screw', 'back', over(x0 - KEY.shank, x0 + KEY.shank, y1, D, KEY.shank + 4));
    put(hang, 'keydeep', 'Room for the screw head', 'side', deep(-OX, y1, D - KEY.deep, D));
  }
  if (d.side.length && d.hook !== 'cord') {
    const x = (d.hook === 'keyhole' ? d.keyY + KEY.drop + KEY.shank : d.lowest + 9.2) + OX - OY; const a = d.side.at(-1)!;
    put('Hanging', 'sidedrop', `Left edge to the ${d.hook === 'keyhole' ? 'screw' : 'nail'}, on its side`, 'back', over(x, hi[0], a, D, -KEY.head - 4));
    if (a) put('Hanging', 'sideapart', `Between the two ${d.hook === 'keyhole' ? 'screws' : 'nails'}, on its side`, 'back', tall(-a, a, x, D, -KEY.drop - 14));
  }
  const hang = 'Hanging'; const [y0, h] = [d.lowest, d.reachX]; const many = d.hang.length > 1; const span2 = (y: number) => put(hang, 'apart', d.hook === 'cord' ? 'Between the two cord bars' : d.hook === 'bar' ? 'Between the middles of the bars' : 'Between the two nails', 'back', over(d.hang[0], d.hang[1], y, D, -24));
  if (d.hook === 'sawtooth') { const top = y0 + 8; put(hang, 'saw', 'Sawtooth', 'back', over(x0 - h, x0 + h, top, D, 6)); put(hang, 'drop', 'Top of the frame to the nail', 'back', tall(top + 1.2, hi[1], x0, D, h + 4)); put(hang, 'keydeep', 'Room for the nail', 'side', deep(-OX, y0, D - 5, D)); if (many) span2(y0); }
  if (d.hook === 'cord') { span2(d.cordY); put(hang, 'cordbar', 'Room for the cord', 'side', deep(-OX, d.cordY, D - 6, D - 2.4)); }
  if (d.strips.length) { const at = d.strips.find((v) => v[0] > 0)!; const q = stripAt(at, d.stripLong).map(([x, y]): P3 => [x, y, D]); const a = (at[2] * Math.PI) / 180; put(hang, 'strip', 'Spot for a strip', 'back', line(q[0], q[1], [4 * Math.sin(a), -4 * Math.cos(a), 0]), line(q[0], q[3], [-4 * Math.cos(a), -4 * Math.sin(a), 0])); }
  if (d.hook === 'bar') { put(hang, 'bar', 'Wall bar', 'back', over(x0 - h, x0 + h, d.barY, D, -6)); put(hang, 'drop', 'Top of the frame to the screws', 'back', tall(d.barY + 4.9, hi[1], x0, D, h + 5)); if (many) span2(d.barY); }
  // Each part as it lies on the bed: long, wide and high.
  for (const q of parts) if (q.print) list.push({ id: `part-${q.id}`, group: 'On the print bed', name: q.print.count > 1 ? `${q.name}, each` : q.name, view: 'print', part: q.print.count > 1 ? `${q.id}-1` : q.id, mm: q.print.size, lines: [] });
  return list;
}
