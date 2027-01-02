// A carved ornament as a file, made here: a rosette on a plate, lying on its back with z up.
import { readOrnament, RELIEFS } from '../src/relief.ts';
import { toSTL } from '../src/export.ts';
import type { Import } from '../src/types.ts';

/** `wide` x `tall` mm, 6 high, with `lobes` round its edge. Open at the back, like many files people find. */
export function rosette(wide = 50, tall = 30, lobes = 7) {
  const n = 84; const m = 12; const pos: number[] = []; const idx: number[] = [];
  for (let r = 0; r <= m; r++) for (let i = 0; i < n; i++) { const a = (i / n) * 2 * Math.PI; const k = (r / m) * (0.85 + 0.15 * Math.cos(lobes * a)); pos.push((wide / 2) * k * Math.cos(a), (tall / 2) * k * Math.sin(a), 2 + 4 * Math.cos((r / m) * 1.5) * (0.8 + 0.2 * Math.cos(lobes * a))); }
  for (let i = 0; i < n; i++) pos.push(pos[(m * n + i) * 3], pos[(m * n + i) * 3 + 1], 0);
  for (let r = 0; r <= m; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; const [a, b, c, d] = [r * n + i, r * n + j, (r + 1) * n + i, (r + 1) * n + j]; idx.push(a, c, d, a, d, b); }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}
const o = await readOrnament('Rosette.stl', toSTL(rosette()).buffer); RELIEFS.set(o.id, o);
export const ROSETTE = o.id;
export const own = (r: Partial<Import> = {}): Import => ({ file: ROSETTE, name: 'Rosette', face: 'top', at: ['t'], size: 50, tall: 6, sink: 0, turn: 0, flip: false, along: 0, across: 0, ...r });
