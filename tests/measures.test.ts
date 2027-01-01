// The Measure list says what the built parts really measure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jobs } from '../src/worker.ts';
import type { Mesh, P3 } from '../src/types.ts';
import { CASES } from './cases.ts';

/** Is a point inside a closed mesh? Counts the faces above it. */
const inside = ({ pos, idx }: Mesh, [x, y, z]: P3) => {
  let n = 0; const v = (i: number, k: number) => pos[idx[i] * 3 + k];
  for (let i = 0; i < idx.length; i += 3) {
    const [ax, ay, bx, by, cx, cy] = [v(i, 0) - x, v(i, 1) - y, v(i + 1, 0) - x, v(i + 1, 1) - y, v(i + 2, 0) - x, v(i + 2, 1) - y];
    const [u, w, t] = [bx * cy - by * cx, cx * ay - cy * ax, ax * by - ay * bx]; if (!((u > 0 && w > 0 && t > 0) || (u < 0 && w < 0 && t < 0))) continue;
    if ((u * v(i, 2) + w * v(i + 1, 2) + t * v(i + 2, 2)) / (u + w + t) > z) n++;
  }
  return n % 2 === 1;
};
const pick = CASES.filter((c) => !/^(grain|side|crest|ornament)-/.test(c.name) || /-(pearl|regency|royal)$/.test(c.name)).filter((_, i) => i % 2 === 0);
for (const { name, recipe } of pick) test(name, async () => {
  const r = await jobs.build(recipe); const { info } = r; const all = new Map(info.measures.map((m) => [m.id, m])); const by = { has: (id: string) => all.has(id), get: (id: string) => all.get(id)! }; assert.equal(all.size, info.measures.length, 'one of each');
  for (const m of info.measures) {
    assert.ok(m.mm.length && m.mm.every((v) => Number.isFinite(v) && v > 0.2 && v < 1200), `${m.id} ${m.mm}`); assert.ok(m.name && m.group);
    if (m.view === 'print') assert.ok(r.beds.flat().some((b) => b.name === m.part), m.part); else assert.equal(m.lines.length, m.mm.length);
  }
  // The outside is the outside.
  const frame = r.parts.filter((p) => p.kind === (recipe.holds === 'stand' ? 'ghost' : 'frame')); const lo = [1e9, 1e9, 1e9]; const hi = [-1e9, -1e9, -1e9];
  for (const p of frame) p.mesh.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  by.get('outside').mm.forEach((v, k) => assert.ok(Math.abs(v - (hi[k] - lo[k])) < 0.05, `outside ${v} ${hi[k] - lo[k]}`)); assert.ok(Math.abs(by.get('depth').mm[0] - (hi[2] - lo[2])) < 0.05);
  if (recipe.holds === 'stand') return;
  // Holes are empty just inside their ends and solid just past them, at the depth z.
  const solid = (kind: string, q: P3) => r.parts.some((p) => p.kind === kind && inside(p.mesh, q)); const D = info.depth;
  const gap = (id: string, z: number, end = 0.35) => { const [{ a, b }] = by.get(id).lines; const [x0, x1] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])]; const y = a[1] + 0.013; for (const x of [x0 + 0.25, x1 - 0.25, (x0 + x1) / 2]) assert.ok(!solid('frame', [x, y, z]), `${id} is open at ${x}`); for (const x of [x0 - end, x1 + end]) assert.ok(solid('frame', [x, y, z]), `${id} ends at ${x}`); };
  if (by.has('hole')) { gap('hole', D - 0.4); gap('slot', D - 0.4); }
  // The opening ends where the frame starts, and the rail is as wide as it says.
  const op = by.get('opening').mm[0] / 2; const z = by.get('opening').lines[0].a[2] + 0.4; const y = by.get('opening').mm.at(-1)! * 0.31; // clear of the side carving
  if (info.recipe.shape === 'rect') { assert.ok(!solid('frame', [-op + 0.2, y, z])); assert.ok(solid('frame', [-op - 0.2, y, z])); assert.ok(solid('frame', [-op - by.get('rail').mm[0] + 0.3, y, D - 1])); assert.ok(!solid('frame', [-op - by.get('rail').mm[0] - 0.3, y, D - 1])); }
  if (by.has('proud')) assert.ok(Math.abs(by.get('proud').mm[0] + lo[2]) < 0.05);
});
