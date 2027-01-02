// Files for the slicer. STL and OBJ carry no units; slicers read them as
// millimetres, which is what the numbers are.

import { filesOf } from './catalog.ts';
import { RELIEFS, toData } from './relief.ts';
import type { Format, Guide, Info, Kind, Mesh, Part, Placed } from './types.ts';

type Item = { mesh: Mesh; x?: number; y?: number };
type Plates = Placed[][];
type Lot = Pick<Part, 'kind' | 'print'>[];

/** Join meshes, each moved by [x, y], into one. */
export function merge(items: Item[]): Mesh {
  const nv = items.reduce((a, i) => a + i.mesh.pos.length, 0); const nt = items.reduce((a, i) => a + i.mesh.idx.length, 0);
  const pos = new Float32Array(nv); const idx = new Uint32Array(nt); let v = 0; let t = 0;
  for (const { mesh, x = 0, y = 0 } of items) {
    for (let i = 0; i < mesh.pos.length; i += 3) { pos[v + i] = mesh.pos[i] + x; pos[v + i + 1] = mesh.pos[i + 1] + y; pos[v + i + 2] = mesh.pos[i + 2]; }
    for (let i = 0; i < mesh.idx.length; i++) idx[t + i] = mesh.idx[i] + v / 3;
    v += mesh.pos.length; t += mesh.idx.length;
  }
  return { pos, idx };
}

export function toSTL({ pos, idx }: Mesh) {
  const n = idx.length / 3; const buf = new ArrayBuffer(84 + n * 50); const d = new DataView(buf);
  new TextEncoder().encodeInto('frames, millimetres', new Uint8Array(buf, 0, 80));
  d.setUint32(80, n, true); let o = 84;
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const ux = pos[b] - pos[a]; const uy = pos[b + 1] - pos[a + 1]; const uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a]; const vy = pos[c + 1] - pos[a + 1]; const vz = pos[c + 2] - pos[a + 2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const q of [nx, ny, nz]) { d.setFloat32(o, q, true); o += 4; }
    for (const k of [a, b, c]) for (let j = 0; j < 3; j++) { d.setFloat32(o, pos[k + j], true); o += 4; }
    o += 2;
  }
  return new Uint8Array(buf);
}

export function toOBJ(items: (Item & { name: string })[]) {
  const out = ['# frames, millimetres']; let base = 1;
  for (const { name, mesh, x = 0, y = 0 } of items) {
    out.push(`o ${name.replace(/[^\w-]+/g, '_')}`);
    const { pos, idx } = mesh; const f = (q: number) => String(Math.fround(q));
    for (let i = 0; i < pos.length; i += 3) out.push(`v ${f(pos[i] + x)} ${f(pos[i + 1] + y)} ${f(pos[i + 2])}`);
    for (let i = 0; i < idx.length; i += 3) out.push(`f ${idx[i] + base} ${idx[i + 1] + base} ${idx[i + 2] + base}`);
    base += pos.length / 3;
  }
  return new TextEncoder().encode(out.join('\n') + '\n');
}

export const encode = (format: Format, items: (Item & { name: string })[]) => (format === 'obj' ? toOBJ(items) : toSTL(merge(items)));

/** Lay every part out on as few beds as a simple row packing gives. */
interface Lying extends Omit<Placed, 'x' | 'y'> { w: number; h: number; hole: [number, number] | null; inside?: Lying[]; host?: Lying; dy?: number }
export function plates(parts: Part[], bed: number, brim = 3): Plates {
  const gap = 2 * brim + 1; const room = bed - 2 * (brim + 1); // room for each part's brim
  const all: Lying[] = [];
  for (const p of parts) if (p.print) for (let i = 0; i < p.print.count; i++) all.push({ name: p.print.count > 1 ? `${p.id}-${i + 1}` : p.id, kind: p.kind, mesh: p.print.mesh, w: p.print.size[0], h: p.print.size[1], hole: p.print.hole });
  // Feet go inside an uncut frame when there is room, to save a plate.
  for (const f of all.filter((i) => i.hole)) {
    let used = 0; const inside: Lying[] = f.inside = [];
    for (const it of all.filter((i) => (i.kind === 'foot' || i.kind === 'bar') && !i.host)) if (it.w <= f.hole![0] && used + it.h <= f.hole![1]) { it.host = f; it.dy = used + it.h / 2; inside.push(it); used += it.h + gap; }
    for (const it of inside) it.dy! -= (used - gap) / 2;
  }
  interface Row { x: number; y: number; h: number }
  interface Bed { rows: Row[]; y: number; items: (Lying & { x: number; y: number })[] }
  const beds: Bed[] = []; const mat = (i: Lying) => i.kind === 'mat' || i.kind === 'tray'; // a mat has a colour of its own, so it gets a bed of its own
  for (const it of all.filter((i) => !i.host).sort((a, b) => Number(mat(a)) - Number(mat(b)) || b.h - a.h)) {
    let spot: { b: Bed; r: Row } | null = null;
    for (const b of beds) {
      if (mat(it) !== mat(b.items[0])) continue;
      for (const r of b.rows) if (it.h <= r.h && r.x + it.w <= room) { spot = { b, r }; break; }
      if (!spot && b.y + it.h <= room) { const r = { y: b.y, h: it.h, x: 0 }; b.rows.push(r); b.y += it.h + gap; spot = { b, r }; }
      if (spot) break;
    }
    if (!spot) { const r = { y: 0, h: it.h, x: 0 }; const b: Bed = { rows: [r], y: it.h + gap, items: [] }; beds.push(b); spot = { b, r }; }
    const x = spot.r.x + it.w / 2; const y = spot.r.y + it.h / 2;
    spot.b.items.push({ ...it, x, y }, ...(it.inside || []).map((i) => ({ ...i, x, y: y + i.dy! }))); spot.r.x += it.w + gap;
  }
  return beds.map((b) => {
    const xs = b.items.flatMap((i) => [i.x - i.w / 2, i.x + i.w / 2]); const ys = b.items.flatMap((i) => [i.y - i.h / 2, i.y + i.h / 2]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2; const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    return b.items.map((i) => ({ ...i, x: i.x - cx + bed / 2, y: i.y - cy + bed / 2 }));
  });
}

type Bytes = Uint8Array<ArrayBuffer>;
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Bytes) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const deflate = async (b: Bytes) => {
  if (typeof CompressionStream === 'undefined') return null;
  try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch { return null; }
};

/** A zip file from [{ name, data: Uint8Array }]. */
export async function zip(files: { name: string; data: Bytes }[], when = new Date()) {
  const chunks: Bytes[] = []; const dir: Bytes[] = []; let at = 0;
  const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
  const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
  for (const { name, data } of files) {
    const n = new TextEncoder().encode(name); const small = await deflate(data); const body = small && small.length < data.length ? small : data;
    const head = new DataView(new ArrayBuffer(30)); const sum = crc(data); const method = body === data ? 0 : 8;
    const common = (v: DataView, o: number) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 4, method, true); v.setUint16(o + 6, time, true); v.setUint16(o + 8, date, true); v.setUint32(o + 10, sum, true); v.setUint32(o + 14, body.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, n.length, true); };
    head.setUint32(0, 0x04034b50, true); common(head, 4);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); common(c, 6); c.setUint32(42, at, true);
    chunks.push(new Uint8Array(head.buffer), n, body); dir.push(new Uint8Array(c.buffer), n); at += 30 + n.length + body.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0); const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
  const out = new Uint8Array(at + size + 22); let o = 0;
  for (const b of [...chunks, ...dir, new Uint8Array(e.buffer)]) { out.set(b, o); o += b.length; }
  return out;
}

const mm = (v: number) => `${Math.round(v * 10) / 10} mm`;

/** Which way up each kind of part prints best. The files are already turned this way. */
export const LAY: Record<Kind, { up: string; why: string }> = {
  frame: { up: 'Face up', why: 'The carving stands proud on top, and everything under it slopes, so nothing hangs in the air.' },
  mat: { up: 'Face down', why: 'The side you see comes out as smooth as your print bed. Print it in a color of its own.' },
  tray: { up: 'Floor down', why: 'The walls and pegs grow straight up from the floor. Print it in a color of its own.' },
  board: { up: 'Face down', why: 'The cloth lies on the side that was on the print bed, so nothing shows through it.' },
  clamp: { up: 'As it lies', why: 'A flat ring with a slight slope on the outside.' },
  back: { up: 'Inside down', why: 'The latch springs lie flat, so each layer runs along them and they bend instead of snapping.' },
  spacer: { up: 'Back edge down', why: 'The posts grow straight up from a flat ring, with no overhangs.' },
  bar: { up: 'Wall side down', why: 'The slope the frame hangs on leans out at 45 degrees, so it prints clean.' },
  base: { up: 'Flat side down', why: 'It stands on the print bed the way it will stand on the shelf.' },
  foot: { up: 'On its side', why: 'Layers follow the shape of the foot, so it will not split at the slot.' },
};

/** The steps for one frame, in plain words. Also shown in the app. */
export function guide(info: Info, parts: Lot, beds: Plates): Guide {
  const p = info.recipe; const n = (k: string) => parts.filter((x) => x.kind === k && x.print).length;
  const steps: string[] = []; const own = p.holds === 'stand';
  if (own) { const alone = n('base') || info.round; steps.push(alone ? 'Set the stand on the shelf, low lip to the front, and lower your frame into the slot.' : 'Set the two feet on the shelf, low lips to the front, a little in from the corners of your frame. Lower the frame into the slots.', 'It leans back by itself, 10 degrees.'); return { steps, print: ['Every part is already turned the best way up. Leave it as it lies in the file, with supports off.', '0.4 mm nozzle, 0.2 mm layers, 3 walls, 15% infill. PLA or PETG both work.', ...(alone ? [] : ['Print one foot first and try your frame in it.'])], need: [], beds: beds.length, bed: p.bed }; }
  if (n('frame') > 1) { const one = info.first.length === 1; const names = info.first.length > 1 ? `${info.first.slice(0, -1).join(', ')} and ${info.first.at(-1)}` : info.first[0]; steps.push(`Lay frame ${one ? 'piece' : 'pieces'} ${names} face down on a table. Press the others onto them from behind, tabs into pockets, until the backs are level. The numbers go left to right, top row first, seen from the front.`, 'Push the joints closed, so only a thin line shows from the front. To hide that too, put a drop of glue in each joint, then fill and paint the line.'); }
  if (n('back') > 1) steps.push(`Press the ${n('back')} back pieces together the same way.`);
  if (n('mat') > 1) steps.push(`Press the ${n('mat')} mat pieces together, face down.`);
  if (p.holds === 'object') {
    if (n('tray') > 1) steps.push(`Press the ${n('tray')} box pieces together, open side up.`);
    steps.push({ plain: 'Set your things in the inner box. A dab of removable putty holds what would slide.', holes: 'Lay your things in the inner box and tie them down with thread through the small holes. Knot it behind.', pegs: 'Hang your things on the pegs in the inner box.', shelf: 'Set your things on the shelf and the floor of the inner box.' }[p.inside]);
    steps.push(`${p.pane ? 'Put the clear sheet in from behind, then' : 'Put'} the inner box in, open side to the front.`);
  } else if (p.holds === 'cloth') {
    if (n('board') > 1) steps.push(`Press the ${n('board')} cloth board pieces together, flat side down.`);
    steps.push('Iron the cloth and lay it face down. Set the board in the middle, flat side down.');
    steps.push(`Fold the cloth over the wall of the board and down inside it${p.shape === 'rect' ? ', corners first, then the sides' : ', a little at a time, all the way round'}. Push the ${n('clamp') > 1 ? 'clamp pieces' : 'clamp'} in, wider side up, to trap it. Pull out any wrinkles from behind as you push.`);
    steps.push(p.mat ? 'Put the mat in from behind, then the board, cloth facing out.' : 'Put the board in from behind, cloth facing out.');
  } else if (p.mat) steps.push(`${p.pane ? 'Put the clear sheet in from behind. ' : ''}${p.many !== '1x1' ? 'Lay each picture face down in its own pocket on the back of the mat, then put it all' : 'Lay the picture face down in the pocket on the back of the mat, then put both'} in from behind, facing out.`);
  else steps.push(p.holds === 'screen' ? 'Put the screen in from behind, facing out.' : p.pane ? 'Put the clear sheet in from behind, then the picture, facing out.' : 'Put the picture in from behind, facing out.');
  if (n('spacer')) steps.push(`Set the spacer behind it, open side towards the screen. The board and battery go inside it${info.cable ? ', and the cable leaves through the slot at the bottom' : ''}.`);
  steps.push(`Tuck the tongues at the top of the back into the frame, then press the bottom in until ${info.latches.length > 1 ? 'the latches click' : 'the latch clicks'}${info.snaps.length ? ', and press along the sides' : ''}.`);
  steps.push(`To open it, put a fingertip in ${info.latches.length > 1 ? 'each round hole, pull the tabs' : 'the round hole, pull the tab'} up and tip the back out.`);
  const inch = (v: number) => `${Math.round(v / 2.54) / 10} in (${mm(v)})`; const two = info.apart > 0;
  if (info.hook === 'sawtooth') steps.push(`To hang it, put ${two ? `two nails in the wall, level and ${inch(info.apart)} apart` : 'one nail in the wall'}, sloping up a little, with about 4 mm sticking out. Set the teeth on ${two ? 'them' : 'it'} and slide the frame along until it is level.`);
  if (info.hook === 'cord') steps.push(`To hang it, tie a cord or ribbon round the two bars in the back of the top edge, with a little slack, and hang it on a hook, a nail or a pin.`);
  if (info.hook === 'strips') steps.push(`To hang it, stick a removable strip (5/8 in wide) between each pair of lines on the back, ${info.strips.length} in all, and press the frame to a clean, smooth wall. Check on the pack that the strips can hold the frame's weight.`);
  const taped = info.hook !== 'strips' && info.strips.length; if (taped) steps.push(`For a firmer hold, stick a removable strip (5/8 in wide) between each pair of lines on the back before you hang it, ${taped} in all, then press the frame to the wall. A small, light frame can hang by the strips alone.`);
  if (info.hook === 'bar') steps.push(`To hang it, screw ${two ? `the two wall bars to the wall, level and ${inch(info.apart)} between their middles` : 'the wall bar to the wall, level'}, with the sloped edge up and leaning away from the wall. Set the frame over ${two ? 'them' : 'it'} and let it drop down.`);
  if (info.hook === 'keyhole' && info.hang) steps.push(`To hang it, put ${info.apart ? `two #6 or #8 screws in the wall, level and ${Math.round(info.apart / 25.4)} in (${mm(info.apart)}) apart centre to centre` : 'one #6 or #8 screw in the wall'}, with the head about 3 mm out. The head goes in the round part of the keyhole, then the frame drops onto it.`);
  const beside = info.side.length > 1 && info.hook !== 'cord' ? info.side[1] - info.side[0] : 0; const pin = info.hook === 'keyhole' ? 'screw' : 'nail';
  if (info.side.length) steps.push(`To hang it on its side, turn it a quarter to the right, so its left edge is on top, and use the ${info.hook === 'cord' ? 'two bars in that edge' : `${info.hook === 'keyhole' ? 'keyhole' : 'teeth'}${beside && info.hook === 'keyhole' ? 's' : ''} in that edge, with ${beside ? `two ${pin}s, level and ${inch(beside)} apart` : `one ${pin}`}`}.`);
  if (n('base')) steps.push('To lean it, lower the bottom edge into the slot of the long stand.');
  if (n('foot')) steps.push(info.round ? 'To lean it, set the bottom of the frame in the curved stand.' : 'To lean it, drop the bottom edge into the two feet.');
  const print = [
    `Every part is already turned the best way up${n('frame') > 1 ? ', and long ones lie across the bed so they fit' : ''}. Leave it as it lies in the file, with supports off:`,
    ...Object.entries(LAY).filter(([k]) => n(k)).map(([k, v]) => `${{ frame: 'Frame', mat: 'Mat', tray: 'Inner box', board: 'Cloth board', clamp: 'Cloth clamp', back: 'Back', spacer: 'Spacer', bar: 'Wall bar', foot: 'Feet', base: 'Stand' }[k]}: ${v.up.toLowerCase()}. ${v.why}`),
    `0.4 mm nozzle, 0.2 mm layers, 3 walls, 15% infill, and a ${info.brim} mm brim to hold the edges down. PLA or PETG both work.`,
    `To use about a third less plastic, print the ${n('frame') > 1 ? 'frame pieces' : 'frame'} with 2 walls and 10% "lightning" infill, which only fills under the top. Keep 3 walls and 15% for the other parts, because the latches of the back need them. No supports either way.`,
    'For a smoother carving, print the frame with 0.12 mm layers. It takes longer.',
    'Print fit-test first. If the back is too tight or too loose, change Fit in the app and try again.',
  ];
  const need: string[] = [];
  if (p.holds === 'cloth') need.push(`a cloth at least ${Math.ceil(p.w + 50)} × ${Math.ceil(p.h + 50)} mm (about 1 in to fold back on every side)`);
  if (p.pane) need.push(`a clear sheet, ${mm(info.sheet[0])} × ${mm(info.sheet[1])} × ${mm(p.pane)}${p.shape === 'rect' ? '' : `, cut to ${{ oval: 'an oval', circle: 'a circle', arch: 'an arch', hexagon: 'a hexagon', heart: 'a heart' }[p.shape]}`}`);
  if (info.hang) need.push(({ keyhole: two ? 'two #6 or #8 screws for the wall' : 'a #6 or #8 screw for the wall', sawtooth: two ? 'two nails' : 'a nail', cord: 'a cord or ribbon, and a hook or nail', strips: `${info.strips.length} removable sticky strips, 5/8 in wide`, bar: info.screws > 1 ? `${info.screws} flat-head #6 or #8 screws for the wall` : 'a flat-head #6 or #8 screw for the wall' } as Record<string, string>)[info.hook]);
  if (beside && !two) need.push(`one more ${pin} to hang it on its side`);
  if (taped) need.push(`${taped} removable sticky strips, 5/8 in wide`);
  return { steps, print, need, beds: beds.length, bed: p.bed };
}

export function guideText(info: Info, parts: Lot, beds: Plates) {
  const g = guide(info, parts, beds); const list = (a: string[]) => a.map((s, i) => `${i + 1}. ${s}`).join('\n');
  if (info.recipe.holds === 'stand') return `YOUR STAND\n\nFor a frame ${info.size.slice(0, 2).map(mm).join(' × ')} on the outside and ${mm(info.depth)} thick.\n\nPRINT\n\n${list(g.print)}\n\nUSE IT\n\n${list(g.steps)}\n\nTo change this stand later, open my-frame.json in the app.\n\nThis stand is yours: print it, give it away or sell it.\n`;
  return `YOUR FRAME\n\nHolds ${info.picture.at.length > 1 ? `${info.picture.at.length} pictures, each ` : ''}${mm(info.recipe.w)} × ${mm(info.recipe.h)}. Outside ${info.size.slice(0, 2).map(mm).join(' × ')}, ${mm(info.depth)} deep.\n\nPRINT\n\n${list(g.print)}\n\nPlates are laid out for a ${g.bed} mm bed:\n${beds.map((b, i) => `- plate-${i + 1}: ${b.map((x) => x.name).join(', ')}`).join('\n')}\n\nPUT IT TOGETHER (no tools, no glue, no screws)\n\n${list(g.steps)}\n\nNOT PRINTED\n\n${g.need.length ? g.need.map((s) => `- ${s}`).join('\n') : 'Nothing. Every part is in this download.'}\n\nTo change this frame later, open my-frame.json in the app.\n\nThis frame is yours: print it, give it away or sell it. The inside of the back carries a small OmniShip Labs logo, out of sight once it is closed.\n`;
}

/** Everything for one frame, ready to zip. test = parts of the fit test. */
export function bundle(result: { info: Info; parts: Part[] }, test: { parts: Part[] }, format: Format) {
  const beds = plates(result.parts, result.info.recipe.bed, result.info.brim); const files: { name: string; data: Bytes }[] = [];
  const add = (name: string, data: Bytes) => files.push({ name, data }); const text = (s: string) => new TextEncoder().encode(s);
  add('READ-ME-FIRST.txt', text(guideText(result.info, result.parts, beds)));
  if (result.info.recipe.holds !== 'stand') plates(test.parts, result.info.recipe.bed, result.info.brim).forEach((b, i) => add(`fit-test${i ? `-${i + 1}` : ''}.${format}`, encode(format, b)));
  beds.forEach((b, i) => add(`plates/plate-${i + 1}.${format}`, encode(format, b)));
  for (const p of result.parts) if (p.print) add(`parts/${p.id}${p.print.count > 1 ? `-print-${p.print.count}` : ''}.${format}`, encode(format, [{ name: p.id, mesh: p.print.mesh }]));
  // Someone's own ornaments go along, so the file opens the same frame anywhere.
  const { recipe } = result.info; const used = filesOf(recipe); const own = [...new Set(used.map((o) => o.file))].flatMap((id) => { const o = RELIEFS.get(id); const faces = [...new Set(used.filter((i) => i.file === id).map((i) => i.face))].filter((f) => o?.views[f]); return o && faces.length ? [toData(o, faces)] : []; });
  add('my-frame.json', text(JSON.stringify({ ...recipe, ...(own.length && { files: own }) }, null, 2) + '\n'));
  return files;
}
