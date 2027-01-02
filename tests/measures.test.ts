// The sizes on the model say what the built parts really measure, and changing one there gives that size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jobs } from '../src/worker.ts';
import { spanOf } from '../src/catalog.ts';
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
  for (const m of info.measures) { // on a narrow oval the cut crosses the rail at a slight angle
    assert.ok(m.name && m.mm < 1200, m.id); if (!m.line) { assert.ok(m.zone?.length, m.id); continue; }
    assert.ok(Number.isFinite(m.mm) && m.mm > 0.15, `${m.id} ${m.mm}`); const { a, b } = m.line; const l = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); assert.ok(Math.abs(l - m.mm) < Math.max(m.id === 'cover' ? 0.5 : 0.1, m.mm * 0.05), `${m.id} is drawn ${l} long for ${m.mm}`);
    for (const q of m.zone || []) for (const line of q) assert.ok(line.length > 2 && line.flat().every(Number.isFinite), `zone of ${m.id}`);
  }
  // The outside is the outside.
  const frame = r.parts.filter((p) => p.kind === (recipe.holds === 'stand' ? 'ghost' : 'frame')); const lo = [1e9, 1e9, 1e9]; const hi = [-1e9, -1e9, -1e9];
  for (const p of frame) p.mesh.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); });
  ['w', 'h'].forEach((id, k) => { const m = by.get(recipe.holds === 'stand' ? id : `out${id}`); if (m) assert.ok(Math.abs(m.mm - (hi[k] - lo[k])) < 0.05, `outside ${m.mm} ${hi[k] - lo[k]}`); }); assert.ok(Math.abs(by.get(recipe.holds === 'stand' ? 'thick' : 'extra').mm - (hi[2] - lo[2])) < 0.05);
  if (recipe.holds === 'stand') return;
  // The rail starts where it covers the picture, and is as wide as it says.
  const solid = (q: P3) => r.parts.some((p) => p.kind === 'frame' && inside(p.mesh, q)); const cover = by.get('cover');
  if (info.recipe.shape === 'rect' && cover) {
    const { a, b } = by.get('rail').line!; const y = b[1] + info.picture.h * 0.3; const z = cover.line!.a[2] + 0.4; const back = info.depth - 1; // clear of the side carving
    assert.ok(solid([b[0] + 0.2, y, z])); assert.ok(!solid([b[0] - 0.2, y, z])); assert.ok(solid([a[0] - 0.3, y, back])); assert.ok(!solid([a[0] + 0.3, y, back]));
  }
});
const EDITED = ['mat', 'many-3x2', 'cloth-mat', 'screen-565', 'box-plain', 'arch-mat', 'hexagon-deep', 'heart-hook-cord', 'circle-4in', 'stand-scroll', 'rim-acanthus-deep'].flatMap((name) => CASES.find((c) => c.name === name) ?? []);
// A size typed on the model is the size that comes out.
for (const { name, recipe } of EDITED) test(`change ${name}`, async () => {
  const { info } = await jobs.build(recipe);
  for (const m of info.measures) if (m.edit) {
    const { k, at, by } = m.edit; const [low, high] = spanOf(info.recipe, k); const to = Math.min(high, Math.max(low, at + 1.5 * by)); if (Math.abs(to - at) < 0.1) continue;
    const next = (await jobs.build({ ...info.recipe, [k]: to })).info.measures.find((q) => q.id === m.id)!; const want = m.mm + (to - at) / by;
    assert.ok(Math.abs(next.mm - want) < 0.12, `${m.id}: ${m.mm} should become ${want}, not ${next.mm}`);
  }
});
