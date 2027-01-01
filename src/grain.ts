// Grain and other surfaces, as thin grooves on the flat of the rails.
//
// Everything is drawn on a strip: x runs along the rail, v across it (0 is the
// middle of the flat part). A groove is a list of [x, v, w], where w is half
// its width; it thins to nothing at the ends, the way real grain does.

/** Small repeatable random numbers, so a frame looks the same every time. */
export function random(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

import type { P2, P3 } from './types.ts';

const W = 0.52; // half width at the face
const { sin, exp, abs, min, max, PI } = Math;

interface Wood { gap: number; wave: number; knots: number; pores: number; run: number; crack?: number }
function wood(len: number, half: number, rnd: () => number, { gap, wave, knots, pores, run, crack }: Wood) {
  const f = [0.021 + rnd() * 0.01, 0.047 + rnd() * 0.02]; const ph = [rnd() * 6.3, rnd() * 6.3]; const eyes: P3[] = [];
  if (knots) for (let x = -len / 2 + 25 + rnd() * 40; x < len / 2 - 20; x += knots * (0.7 + rnd() * 0.7)) eyes.push([x, (rnd() - 0.5) * half * 0.9, 1.3 + rnd() * 0.9]);
  const bend = (x: number, v: number) => { // where a line that starts at v has wandered to by x
    let y = v + wave * (sin(x * f[0] + ph[0] + v * 0.12) + 0.45 * sin(x * f[1] + ph[1] + v * 0.3));
    for (const [kx, kv, r] of eyes) { const d = v - kv; y += (d >= 0 ? 1 : -1) * r * 1.25 * exp(-(((x - kx) / (r * 3.4)) ** 2)) * exp(-abs(d) / (r * 2.6)); }
    return y;
  };
  const out: P3[][] = [];
  const line = (v: number, x0: number, x1: number, w: number) => {
    let cur: P2[] = []; const n = max(3, Math.ceil((x1 - x0) / 3.2));
    const end = () => { if (cur.length > 2) { const m = cur.length - 1; out.push(cur.map(([x, y], i): P3 => [x, y, max(0.06, w * min(1, (0.15 + i) / 2.2, (0.15 + m - i) / 2.2))])); } cur = []; };
    for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; const y = bend(x, v); if (abs(y) <= half) cur.push([x, y]); else end(); }
    end();
  };
  let nth = 0;
  for (let v = -half - wave * 1.4 + rnd() * gap; v < half + wave * 1.4; v += gap * (0.86 + rnd() * 0.3)) {
    const wide = crack && nth++ % crack === 1 ? 1.45 : 1; // old boards open up along a few long cracks
    for (let x = -len / 2 - rnd() * run * 0.6; x < len / 2;) { const l = run * (0.55 + rnd() * 0.9); const a = max(-len / 2, x); const b = min(len / 2, x + l); if (b - a > 7) line(v, a, b, W * wide * (0.8 + rnd() * 0.28)); x += l + 3 + rnd() * 5; }
  }
  for (const [kx, kv, r] of eyes) if (abs(kv) + r < half) { // the eye of the knot
    out.push(Array.from({ length: 9 }, (_, i): P3 => { const a = (i / 8) * PI * 1.7 + 0.4; return [kx + r * 0.95 * Math.cos(a) * 1.35, kv + r * 0.62 * sin(a), i % 8 ? W * 0.8 : 0.08]; }));
  }
  if (pores) for (let i = 0; i < (len * half * 2) / pores; i++) { const x = (rnd() - 0.5) * (len - 8); const v = (rnd() - 0.5) * 2 * half; const y = bend(x, v); if (abs(y) < half && out.every((l) => l.every(([a, b]) => abs(a - x) > 4.6 || abs(b - y) > 1.15))) out.push([[x - 2.4, y, 0.08], [x - 1, y, W * 0.75], [x + 1, y, W * 0.75], [x + 2.4, y, 0.08]]); }
  return out;
}

function marble(len: number, half: number, rnd: () => number) {
  const out: P3[][] = []; const vein = (x: number, v: number, slope: number, w: number, n: number, fork: boolean) => {
    const l: P3[] = [[x, v, 0.08]];
    for (let i = 1; i <= n; i++) { slope += (rnd() - 0.5) * 0.7; slope = max(-1.1, min(1.1, slope)); x += 2.2 + rnd() * 1.6; v += slope * 2; if (abs(v) > half || x > len / 2 || x < -len / 2) break; l.push([x, v, w * (0.7 + rnd() * 0.5) * min(1, (n - i + 0.3) / 3)]); if (fork && rnd() < 0.22) vein(x + 0.4, v + (slope > 0 ? -0.7 : 0.7), -slope * 0.8, w * 0.75, 4 + Math.floor(rnd() * 5), false); }
    if (l.length > 3) { l[l.length - 1][2] = 0.08; out.push(l); }
  };
  for (let x = -len / 2; x < len / 2 - 8; x += 9 + rnd() * 12) vein(x, (rnd() - 0.5) * 2 * half, (rnd() - 0.5) * 1.6, W, 8 + Math.floor(rnd() * 10), true);
  return out;
}

const long = (len: number, v: number, w = W) => { const n = max(2, Math.ceil(len / 6)); return Array.from({ length: n + 1 }, (_, i): P3 => [-len / 2 + (len * i) / n, v, w]); };
function diamond(len: number, half: number) {
  const out: P3[][] = []; const step = 6.4; for (let x = -len / 2 - half; x < len / 2 + half; x += step) for (const k of [1, -1]) {
    const l = [-half, half].map((v) => [x + k * v, v]).map(([a, v]): P3 => { const c = max(-len / 2, min(len / 2, a)); return [c, v - k * (a - c), W]; });
    const [a, b] = l[0][0] < l[1][0] ? l : [l[1], l[0]]; if (b[0] - a[0] > 2) { const n = Math.ceil((b[0] - a[0]) / 1.6); out.push(Array.from({ length: n + 1 }, (_, i): P3 => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, W])); }
  } return out;
}

// A Greek key: hooks standing on a line that runs all the way round.
function key(len: number, half: number) {
  const tall = min(8.8, half * 1.7); const u = tall / 4; const step = 6 * u; const n = max(1, Math.floor((len - 2 * u) / step)); const x0 = -(n * step - 2 * u) / 2; const v0 = -tall / 2; const w = min(W, u * 0.3); const out = [long(len, v0, w)];
  const go = (...q: P2[]) => { for (let i = 1; i < q.length; i++) { const [a, b] = [q[i - 1], q[i]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const e = (w * 0.6) / l; const p = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, w]; out.push([p(-e), p(0.5), p(1 + e)]); } };
  for (let i = 0; i < n; i++) { const at = (x: number, v: number): P2 => [x0 + i * step + x * u, v0 + v * u]; go(at(0, 0), at(0, 4), at(4, 4), at(4, 1.6), at(2, 1.6), at(2, 2.6)); }
  return out;
}

const WOOD: Record<string, Wood> = {
  oak: { gap: 1.95, wave: 0.55, knots: 0, pores: 34, run: 74 },
  walnut: { gap: 2.25, wave: 1.7, knots: 105, pores: 0, run: 88 },
  barn: { gap: 2.7, wave: 0.7, knots: 84, pores: 0, run: 150, crack: 3 },
  pine: { gap: 3, wave: 1, knots: 62, pores: 0, run: 120 },
};

/** Grooves for a strip `len` long and 2 * half wide. */
export function grain(kind: string, len: number, half: number, seed: number): P3[][] {
  const rnd = random(seed * 7919 + 17);
  if (WOOD[kind]) return wood(len, half, rnd, WOOD[kind]);
  if (kind === 'marble') return marble(len, half, rnd);
  if (kind === 'reeded') { const n = max(2, Math.round((half * 2) / 2.5)); return Array.from({ length: n + 1 }, (_, i) => long(len, -half + (2 * half * i) / n)); }
  if (kind === 'diamond') return diamond(len, half); if (kind === 'key') return key(len, half);
  return [];
}
export const GRAINS = ['oak', 'walnut', 'pine', 'barn', 'marble', 'reeded', 'diamond', 'key'];

/** A closed mesh from its points and triangles, turned inside out if that is what it takes to have its inside inside. */
export function closed(pos: number[], tri: number[]) {
  let vol = 0; for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i] * 3, tri[i + 1] * 3, tri[i + 2] * 3]; vol += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]); }
  if (vol < 0) for (let i = 0; i < tri.length; i += 3) [tri[i + 1], tri[i + 2]] = [tri[i + 2], tri[i + 1]];
  return { numProp: 3, vertProperties: new Float32Array(pos), triVerts: new Uint32Array(tri) };
}

/**
 * One closed mesh for a groove: a V, wide at the face and narrow at the
 * bottom. `to` puts a strip point on the frame, as [x, y, height of the face].
 */
export function gutter(line: P3[], to: (x: number, v: number) => number[], deep = 0.5) {
  const pos: number[] = []; const tri: number[] = []; const n = line.length;
  const pts = line.map(([x, v]) => to(x, v));
  line.forEach(([, , w], i) => {
    const a = pts[max(0, i - 1)]; const b = pts[min(n - 1, i + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; const nx = -(b[1] - a[1]) / l; const ny = (b[0] - a[0]) / l; const [x, y, z = 0] = pts[i];
    const top = w + 0.35; const low = w * 0.16; const d = z + deep * min(1, w / W); const t = z - 0.5;
    pos.push(x - nx * top, y - ny * top, t, x + nx * top, y + ny * top, t, x + nx * low, y + ny * low, d, x - nx * low, y - ny * low, d);
  });
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k; const b = i * 4 + ((k + 1) % 4); tri.push(a, a + 4, b, b, a + 4, b + 4); }
  const e = (n - 1) * 4; tri.push(0, 1, 2, 0, 2, 3, e, e + 2, e + 1, e, e + 3, e + 2);
  return closed(pos, tri);
}
