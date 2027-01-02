// Ornaments from someone's own STL or OBJ file. A file is seen from one side and
// kept as a relief: how high it stands at each spot, and which spots it covers.
// That is all a frame that prints face up can show of it, and it makes any file
// safe to use: holes, loose shells and undercuts are gone, whatever its size.
//
// Rows of a relief run from the bottom up and columns from left to right, as
// seen from the front. Files carry no units; they are read as millimetres.
import { cleanLine } from './catalog.ts';
import { fewer } from './mouldings.ts';
import type { Face, Ornament, P2, Relief } from './types.ts';

/** The side of the file that faces front, named the way a slicer shows it, with z up: which way is right, up and out. */
const WAYS: Record<Face, [axis: number, sign: number][]> = {
  top: [[0, 1], [1, 1], [2, 1]], bottom: [[0, -1], [1, 1], [2, -1]], front: [[0, 1], [2, 1], [1, -1]],
  back: [[0, -1], [2, 1], [1, 1]], left: [[1, -1], [2, 1], [0, -1]], right: [[1, 1], [2, 1], [0, 1]],
};
const FINE = 240; // spots along the longer side
const MORE = 3; // and how many times finer it is looked at, for a smooth outline
const LINE = 0.3; // mm; finer than this a nozzle can't lay
const MOST = 200e6; // bytes

/** The ornaments at hand, by the `file` a recipe names. */
export const RELIEFS = new Map<string, Ornament>();

// --- reading a file --------------------------------------------------------------
/** The corners of every triangle in a file, nine numbers each. */
export function triangles(buf: ArrayBuffer): Float32Array {
  const bytes = new Uint8Array(buf); const view = new DataView(buf); const n = buf.byteLength >= 84 ? view.getUint32(80, true) : 0;
  const head = new TextDecoder().decode(bytes.subarray(0, 65536)); const binary = n > 0 && buf.byteLength >= 84 + n * 50;
  if (binary && (buf.byteLength === 84 + n * 50 || !/^\s*solid[^]*facet/.test(head))) {
    const out = new Float32Array(n * 9); for (let i = 0, o = 0; i < n; i++) for (let k = 0; k < 9; k++) out[o++] = view.getFloat32(84 + i * 50 + 12 + k * 4, true);
    return out;
  }
  const text = new TextDecoder().decode(bytes);
  if (/^\s*solid\b/.test(head)) return Float32Array.from([...text.matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)].flatMap((m) => [+m[1], +m[2], +m[3]]));
  const v: number[] = []; const out: number[] = [];
  for (const line of text.replace(/\\\r?\n/g, ' ').split(/\r?\n/)) {
    const w = line.trim().split(/\s+/); if (w[0] === 'v') v.push(+w[1], +w[2], +w[3]);
    if (w[0] !== 'f') continue;
    const at = w.slice(1).map((c) => { const i = parseInt(c, 10); return i < 0 ? v.length / 3 + i : i - 1; });
    for (let i = 2; i < at.length; i++) for (const c of [at[0], at[i - 1], at[i]]) out.push(v[c * 3], v[c * 3 + 1], v[c * 3 + 2]);
  }
  return Float32Array.from(out);
}

/** Leaves out triangles with a corner that is not a number. */
const sound = (t: Float32Array) => { const out = new Float32Array(t.length - (t.length % 9)); let n = 0; for (let i = 0; i + 9 <= t.length; i += 9) { let ok = true; for (let k = 0; k < 9; k++) ok &&= Number.isFinite(t[i + k]); if (ok) { out.set(t.subarray(i, i + 9), n); n += 9; } } return out.subarray(0, n); };
const reach = (t: Float32Array) => { const lo = [Infinity, Infinity, Infinity]; const hi = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < t.length; i++) { const k = i % 3; if (t[i] < lo[k]) lo[k] = t[i]; if (t[i] > hi[k]) hi[k] = t[i]; } return { lo, hi, size: hi.map((v, k) => v - lo[k]) }; };

/** The side that most likely faces front: an ornament is thin from front to back, and flat behind. */
export function frontOf(t: Float32Array): Face {
  const { lo, hi, size } = reach(t); const [a, b] = [0, 1, 2].sort((x, y) => size[x] - size[y]); if (size[a] > size[b] * 0.75) return 'front'; // a figure, standing up
  const flat = [0, 0]; const near = size[a] * 0.02; const [p, q] = [(a + 1) % 3, (a + 2) % 3];
  for (let i = 0; i < t.length; i += 9) {
    const area = Math.abs((t[i + 3 + p] - t[i + p]) * (t[i + 6 + q] - t[i + q]) - (t[i + 3 + q] - t[i + q]) * (t[i + 6 + p] - t[i + p]));
    if ([0, 3, 6].every((k) => t[i + k + a] - lo[a] <= near)) flat[0] += area; if ([0, 3, 6].every((k) => hi[a] - t[i + k + a] <= near)) flat[1] += area;
  }
  return ([['right', 'left'], ['back', 'front'], ['top', 'bottom']] as const)[a][flat[1] > flat[0] * 1.02 ? 1 : 0];
}

/** What a file looks like from one side. */
export function look(t: Float32Array, face: Face): Relief {
  const { lo, hi, size } = reach(t); const [[ua, us], [va, vs], [da, ds]] = WAYS[face]; const long = Math.max(size[ua], size[va]); const px = long / FINE || 1;
  const w = Math.max(2, Math.ceil(size[ua] / px - 1e-6)); const h = Math.max(2, Math.ceil(size[va] / px - 1e-6)); const W = w * MORE; const H = h * MORE; const k = MORE / px;
  const from = (a: number, s: number) => (s > 0 ? lo[a] : -hi[a]); const [u0, v0, d0] = [from(ua, us), from(va, vs), from(da, ds)];
  const high = new Float32Array(W * H).fill(-1); const deep = size[da] || 1;
  for (let i = 0; i < t.length; i += 9) {
    const x = [0, 3, 6].map((c) => (t[i + c + ua] * us - u0) * k - 0.5); const y = [0, 3, 6].map((c) => (t[i + c + va] * vs - v0) * k - 0.5); const z = [0, 3, 6].map((c) => (size[da] ? (t[i + c + da] * ds - d0) / deep : 1));
    const area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0]); if (!area) continue;
    const x0 = Math.max(0, Math.ceil(Math.min(...x))); const x1 = Math.min(W - 1, Math.floor(Math.max(...x))); const y0 = Math.max(0, Math.ceil(Math.min(...y))); const y1 = Math.min(H - 1, Math.floor(Math.max(...y)));
    for (let r = y0; r <= y1; r++) for (let c = x0; c <= x1; c++) {
      const a = ((x[1] - c) * (y[2] - r) - (x[2] - c) * (y[1] - r)) / area; const b = ((x[2] - c) * (y[0] - r) - (x[0] - c) * (y[2] - r)) / area; const e = 1 - a - b;
      if (a < -1e-6 || b < -1e-6 || e < -1e-6) continue; const q = a * z[0] + b * z[1] + e * z[2]; if (q > high[r * W + c]) high[r * W + c] = q;
    }
  }
  const out: Relief = { w, h, long, deep: size[da] / (long || 1), high: new Uint16Array(w * h), cover: new Uint8Array(w * h) };
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    let n = 0; let sum = 0; for (let i = 0; i < MORE; i++) for (let j = 0; j < MORE; j++) { const q = high[(r * MORE + i) * W + c * MORE + j]; if (q >= 0) { n++; sum += q; } }
    if (n) { out.high[r * w + c] = Math.round(Math.min(1, sum / n) * 65535); out.cover[r * w + c] = Math.round((n * 255) / MORE ** 2); }
  }
  return out;
}

/** A molding from a length of it: its height across, from the outside edge to the picture. The longest way is the way it runs, and which edge is outside is a guess. */
export function moldingOf(buf: ArrayBuffer): P2[] {
  const t = sound(triangles(buf)); if (!t.length) throw new Error(NOTHING); const { size } = reach(t); const run = size.indexOf(Math.max(...size)); const cross = [0, 1, 2].filter((k) => k !== run);
  // Shortened along its run, so that all the detail goes to what is across it.
  const wide = Math.max(...cross.map((k) => size[k])); const k = wide / size[run]; const q = t.map((v, i) => (i % 3 === run ? v * k : v)); const thin = cross[size[cross[0]] < size[cross[1]] ? 0 : 1]; const guess = frontOf(q);
  const face = WAYS[guess][2][0] === thin ? guess : (Object.keys(WAYS) as Face[]).find((f) => WAYS[f][2][0] === thin && WAYS[f][2][1] === 1)!; const v = look(q, face); const up = WAYS[face][1][0] === run; const n = up ? v.w : v.h; const m = up ? v.h : v.w;
  const line: P2[] = []; for (let i = 0; i < n; i++) { const row: number[] = []; for (let j = Math.floor(m * 0.2); j < m * 0.8; j++) { const at = up ? j * v.w + i : i * v.w + j; if (v.cover[at] > 60) row.push(v.high[at] / 65535); } if (row.length) line.push([(i + 0.5) / n, 1 - row.sort((a, b) => a - b)[row.length >> 1]]); }
  if (line.length < 4) throw new Error("That doesn't look like a length of molding."); const [lo, hi] = [line[0][0], line.at(-1)![0]]; const even = line.map(([a, b]): P2 => [(a - lo) / (hi - lo), b]); let by = 0.012; let out = fewer(even, by); while (out.length > 24) { by *= 1.3; out = fewer(even, by); } return cleanLine(out);
}

export interface Pixels { w: number; h: number; data: Uint8ClampedArray }
/** A picture as a relief, light parts high. As a `shape` it loses its background: what is see-through, or else the colour in its corners, and then whatever differs from that stands out. */
export async function pictureRelief(name: string, { w, h, data }: Pixels, use: 'shape' | 'pattern'): Promise<Ornament> {
  const light = new Float32Array(w * h); const cover = new Float32Array(w * h).fill(1); let clear = false;
  for (let i = 0; i < w * h; i++) { light[i] = (0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]) / 255; if (data[i * 4 + 3] < 128) clear = true; }
  if (use === 'shape') {
    const ends = [0, w - 1, (h - 1) * w, h * w - 1]; const far = (i: number, j: number) => Math.hypot(...[0, 1, 2].map((k) => data[i * 4 + k] - data[j * 4 + k])) / 441;
    if (clear) for (let i = 0; i < w * h; i++) { cover[i] = data[i * 4 + 3] / 255; light[i] = 0.5 + light[i] / 2; }
    else if (ends.every((i) => far(i, 0) < 0.06)) for (let i = 0; i < w * h; i++) { const e = far(i, 0); cover[i] = Math.min(1, Math.max(0, (e - 0.08) * 8)); light[i] = Math.min(1, 0.5 + e / 2); }
  } else if (clear) for (let i = 0; i < w * h; i++) light[i] *= data[i * 4 + 3] / 255;
  let [x0, x1, y0, y1] = [w, -1, h, -1]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cover[y * w + x] > 0.5) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 - x0 < 2 || y1 - y0 < 2) throw new Error("There's nothing to see in that picture."); const [W, H] = [x1 - x0 + 1, y1 - y0 + 1]; const k = Math.max(1, Math.max(W, H) / FINE); const [cw, ch] = [W, H].map((v) => Math.max(2, Math.min(FINE, Math.round(v / k))));
  const view: Relief = { w: cw, h: ch, long: 0, deep: 0.1, high: new Uint16Array(cw * ch), cover: new Uint8Array(cw * ch) };
  for (let r = 0; r < ch; r++) for (let c = 0; c < cw; c++) { // rows of a relief run from the bottom up
    const [a, b] = [x0 + Math.floor((c * W) / cw), x0 + Math.max(Math.floor((c * W) / cw) + 1, Math.floor(((c + 1) * W) / cw))]; const [e, g] = [y0 + Math.floor((r * H) / ch), y0 + Math.max(Math.floor((r * H) / ch) + 1, Math.floor(((r + 1) * H) / ch))]; let sum = 0; let on = 0;
    for (let y = e; y < g; y++) for (let x = a; x < b; x++) { const i = y * w + x; on += cover[i]; sum += cover[i] * light[i]; }
    const at = (ch - 1 - r) * cw + c; view.cover[at] = Math.round((255 * on) / ((b - a) * (g - e))); view.high[at] = on ? Math.round((65535 * sum) / on) : 0;
  }
  let [lo, hi] = [65535, 0]; if (use === 'pattern') { for (const v of view.high) { lo = Math.min(lo, v); hi = Math.max(hi, v); } if (hi - lo > 2000) view.high.forEach((v, i) => { view.high[i] = ((v - lo) / (hi - lo)) * 65535; }); }
  return { id: await idOf(new Uint8Array([use === 'shape' ? 1 : 2, w & 255, w >> 8, ...new Uint8Array(view.high.buffer), ...view.cover]).buffer), name: nameOf(name), front: 'top', views: { top: view } };
}

const NOTHING = "There's no shape in that file. Pick an STL or OBJ file.";
const idOf = async (b: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b)).subarray(0, 10)].map((v) => v.toString(16).padStart(2, '0')).join('');
const nameOf = (s: string) => s.replace(/\.[^.]*$/, '').trim().slice(0, 40) || 'Ornament';
/** Reads a file into an ornament, seen from every side it shows something on. */
export async function readOrnament(name: string, buf: ArrayBuffer): Promise<Ornament> {
  if (buf.byteLength > MOST) throw new Error('That file is over 200 MB. Save a lighter copy and try again.');
  const t = sound(triangles(buf)); if (!t.length) throw new Error("There's no shape in that file. Pick an STL or OBJ file.");
  const views: Ornament['views'] = {}; for (const face of Object.keys(WAYS) as Face[]) { const v = look(t, face); if (v.cover.some((c) => c > 127)) views[face] = v; }
  const guess = frontOf(t); const front = views[guess] ? guess : (Object.keys(views) as Face[])[0]; if (!front) throw new Error("There's no shape in that file. Pick an STL or OBJ file.");
  return { id: await idOf(buf), name: nameOf(name), front, views };
}

// --- in a frame file ----------------------------------------------------------------
const pack = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const unpack = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/** An ornament as plain data, with only the sides that are used. Heights go low byte first. */
export const toData = ({ id, name, front, views }: Ornament, faces: Face[]) => ({ id, name, front: faces.includes(front) ? front : faces[0], views: Object.fromEntries(faces.flatMap((f) => { const v = views[f]; return v ? [[f, { ...v, high: pack(Uint8Array.from({ length: v.high.length * 2 }, (_, i) => (v.high[i >> 1] >> (8 * (i % 2))) & 255)), cover: pack(v.cover) }]] : []; })) });
/** And back. Null for anything that isn't one. */
export function fromData(q: unknown): Ornament | null {
  try {
    const { id, name, front, views } = q as ReturnType<typeof toData>; if (!/^[0-9a-f]{20}$/.test(id) || typeof name !== 'string') return null; const out: Ornament['views'] = {};
    for (const f of Object.keys(WAYS) as Face[]) {
      const v = views[f]; if (!v) continue; const { w, h, long, deep } = v; const size = w * h; const cover = unpack(v.cover); const b = unpack(v.high);
      if (![w, h].every((n) => Number.isInteger(n) && n >= 2 && n <= FINE) || ![long, deep].every((n) => Number.isFinite(n) && n >= 0) || cover.length !== size || b.length !== size * 2 || !cover.some((c) => c > 127)) return null;
      out[f] = { w, h, long, deep, cover, high: Uint16Array.from({ length: size }, (_, i) => b[2 * i] | (b[2 * i + 1] << 8)) };
    }
    return out[front] ? { id, name: name.slice(0, 40), front, views: out } : null;
  } catch { return null; }
}

// --- at the size it gets --------------------------------------------------------------
/** A relief at its size in mm, no finer than a nozzle can lay, with an empty rim: `step` between spots, `at` the place of a column and row from its middle. */
export interface Sized { w: number; h: number; high: Float32Array; cover: Float32Array; at: (c: number, r: number) => P2; step: P2 }
export function sized(v: Relief, size: number): Sized {
  const fit = Math.min(1, size / LINE / Math.max(v.w, v.h)); const [iw, ih] = [v.w, v.h].map((n) => Math.max(2, Math.round(n * fit))); const [w, h] = [iw + 2, ih + 2]; const k = size / Math.max(v.w, v.h);
  const high = new Float32Array(w * h); const cover = new Float32Array(w * h); const many = new Float32Array(w * h);
  for (let r = 0; r < v.h; r++) for (let c = 0; c < v.w; c++) { const i = (Math.floor((r * ih) / v.h) + 1) * w + Math.floor((c * iw) / v.w) + 1; const a = v.cover[r * v.w + c] / 255; many[i]++; cover[i] += a; high[i] += (a * v.high[r * v.w + c]) / 65535; }
  for (let i = 0; i < high.length; i++) { if (cover[i]) high[i] /= cover[i]; if (many[i]) cover[i] /= many[i]; }
  const [sx, sy] = [(v.w * k) / iw, (v.h * k) / ih];
  return { w, h, high, cover, step: [sx, sy], at: (c, r) => [(c - (w - 1) / 2) * sx, (r - (h - 1) / 2) * sy] };
}

/** A relief repeated for ever, as the height (0 to 1) at (x, y), where 1 is one repeat along. No finer than `step` mm. */
export function repeat(v: Relief, size: number, step: number, turn: boolean) {
  const long = turn ? v.h : v.w; const [w, h] = [v.w, v.h].map((n) => Math.max(1, Math.round(n * Math.min(1, size / step / long)))); const sum = new Float32Array(w * h); const many = new Float32Array(w * h);
  for (let r = 0; r < v.h; r++) for (let c = 0; c < v.w; c++) { const i = Math.floor((r * h) / v.h) * w + Math.floor((c * w) / v.w); many[i]++; sum[i] += (v.high[r * v.w + c] / 65535) * (v.cover[r * v.w + c] / 255); }
  const at = (c: number, r: number) => { const i = (((r % h) + h) % h) * w + (((c % w) + w) % w); return sum[i] / many[i]; }; const tall = turn ? v.w / v.h : v.h / v.w; // how high one repeat is
  return (x: number, y: number) => { const [a, b] = turn ? [y / tall, -x] : [x, y / tall]; const [p, q] = [(a + 0.5) * w - 0.5, (b + 0.5) * h - 0.5]; const [c, r] = [Math.floor(p), Math.floor(q)]; const [s, t] = [p - c, q - r]; return (at(c, r) * (1 - s) + at(c + 1, r) * s) * (1 - t) + (at(c, r + 1) * (1 - s) + at(c + 1, r + 1) * s) * t; };
}

/** The outline of what a relief covers: loops with the covered side on the left, so holes run the other way. */
export function rings({ w, h, cover, at }: Sized): P2[][] {
  const next = new Map<number, [number, P2]>(); const on = (c: number, r: number) => cover[r * w + c] > 0.501;
  const cross = (c: number, r: number, up: boolean): [number, P2] => { // where the outline crosses from one spot to the next, right or up
    const a = cover[r * w + c]; const b = cover[up ? (r + 1) * w + c : r * w + c + 1]; const t = Math.min(0.98, Math.max(0.02, (0.501 - a) / (b - a))); return [(r * w + c) * 2 + Number(up), up ? at(c, r + t) : at(c + t, r)];
  };
  for (let r = 0; r + 1 < h; r++) for (let c = 0; c + 1 < w; c++) {
    const [low, right, high, left] = [() => cross(c, r, false), () => cross(c + 1, r, true), () => cross(c, r + 1, false), () => cross(c, r, true)]; const link = (a: () => [number, P2], b: () => [number, P2]) => { const q = a(); next.set(q[0], [b()[0], q[1]]); };
    switch (Number(on(c, r)) + 2 * Number(on(c + 1, r)) + 4 * Number(on(c + 1, r + 1)) + 8 * Number(on(c, r + 1))) {
      case 1: link(low, left); break; case 2: link(right, low); break; case 3: link(right, left); break; case 4: link(high, right); break;
      case 5: link(low, left); link(high, right); break; case 6: link(high, low); break; case 7: link(high, left); break; case 8: link(left, high); break;
      case 9: link(low, high); break; case 10: link(right, low); link(left, high); break; case 11: link(right, high); break; case 12: link(left, right); break;
      case 13: link(low, right); break; case 14: link(left, low); break; default:
    }
  }
  const out: P2[][] = [];
  while (next.size) { const loop: P2[] = []; let k = next.keys().next().value!; for (let q = next.get(k); q; q = next.get(k)) { next.delete(k); loop.push(q[1]); k = q[0]; } if (Math.abs(areaOf(loop)) > 0.5) out.push(loop); }
  return out;
}
const areaOf = (q: P2[]) => q.reduce((a, [x, y], i) => { const [u, v] = q[(i + 1) % q.length]; return a + (x * v - u * y) / 2; }, 0);

const KEPT = new Map<string, { of: Relief; shape: Sized; rings: P2[][] }>();
/** The same, kept for the next time. Null while the file isn't here. */
export function shapeOf(file: string, face: Face, size: number) {
  const of = RELIEFS.get(file)?.views[face]; if (!of) return null; const key = `${file}:${face}:${size}`; const had = KEPT.get(key); if (had?.of === of) return had;
  const shape = sized(of, size); const made = { of, shape, rings: rings(shape) }; KEPT.set(key, made); if (KEPT.size > 32) KEPT.delete(KEPT.keys().next().value!);
  return made;
}
