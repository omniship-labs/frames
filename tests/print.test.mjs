// Is every frame solid, does it fit the bed, and does the lock really lock?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Module from '../vendor/manifold.js';
import { build, testRecipe } from '../src/geometry.js';
import { plates } from '../src/export.js';
import { CASES } from './cases.mjs';
const M = await Module(); M.setup(); const { Manifold } = M;
const touch = (a, b) => { const x = a.intersect(b); const v = x.volume(); x.delete(); return v; };
const group = (r, ...k) => Manifold.union(r.parts.filter((p) => k.includes(p.kind)).map((p) => p.solid));

for (const c of [...CASES, { name: 'fit-test', recipe: testRecipe(CASES[0].recipe) }]) test(c.name, () => {
  const r = build(M, c.recipe); const { info } = r;
  assert.ok(info.fits, 'cuts found');
  for (const p of r.parts) {
    assert.ok(p.ok, `${p.id} is one closed solid`);
    if (p.print) { assert.ok(p.print.size[0] <= info.usable + 0.01 && p.print.size[1] <= info.usable + 0.01, `${p.id} fits the bed: ${p.print.size}`); }
  }
  const frame = group(r, 'frame'); const back = group(r, 'back'); const at = (m, v) => m.translate(v);
  assert.ok(touch(frame, back) < 0.01, 'closed back clears the frame');
  assert.ok(touch(frame, at(back, [0, -1, 0])) > 0.5, 'latches stop it sliding out');
  assert.ok(touch(frame, at(back, [0, 0, 1])) > 5, 'it cannot be pulled off backwards');
  assert.ok(touch(frame, at(back, [0, 1.5, 0])) > 5, 'it stops at the top');
  // With the latch zone taken off (what squeezing does) it slides freely.
  const bb = back.boundingBox(); const slim = back.intersect(Manifold.cube([bb.max[0] * 2 - 38, 1e3, 1e3], true)).add(back.trimByPlane([0, 1, 0], bb.min[1] + 45));
  for (const y of [-2, -9, -30, -80]) assert.ok(touch(frame, at(slim, [0, y, 0])) < 0.01, `slides at ${y}`);
  // The pushed-in tab itself clears the channel on the way.
  const tab = back.trimByPlane([0, -1, 0], -(bb.min[1] + 17.9)).trimByPlane([1, 0, 0], bb.max[0] - 1.61 - 17);
  for (const y of [0, -3, -12]) assert.ok(touch(frame, at(tab, [-1.75, y, 0])) < 0.01, `squeezed tab clears at ${y}`);
  const pic = Manifold.cube([info.recipe.w, info.recipe.h, info.recipe.pane + info.recipe.thick]).translate([-info.recipe.w / 2, -info.recipe.h / 2, info.lip]);
  assert.ok(touch(frame, pic) < 0.01 && touch(back, pic) < 0.01, 'the picture fits');
  if (info.recipe.holds === 'screen') { const s = group(r, 'spacer'); assert.ok(touch(s, pic) < 0.01 && touch(s, frame) < 0.01 && touch(s, back) < 0.01, 'the spacer fits'); }
  const fr = r.parts.filter((p) => p.kind === 'frame' || p.kind === 'back');
  for (let i = 0; i < fr.length; i++) for (let j = i + 1; j < fr.length; j++) assert.ok(touch(fr[i].solid, fr[j].solid) < 0.01, `${fr[i].id} and ${fr[j].id} do not overlap`);
  if (fr.filter((p) => p.kind === 'frame').length > 1) { // the jigsaw holds
    const a = fr[0].solid; const rest = Manifold.union(fr.slice(1).filter((p) => p.kind === 'frame').map((p) => p.solid));
    const b = a.boundingBox(); const cy = (b.min[1] + b.max[1]) / 2; const cx = (b.min[0] + b.max[0]) / 2;
    assert.ok(touch(rest, at(a, [Math.abs(cx) > 5 ? Math.sign(cx) * 1.5 : 0, cy > 5 ? 1.5 : 0, 0])) > 1, 'pieces cannot be pulled apart flat');
  }
  const feet = r.parts.filter((p) => p.kind === 'foot');
  if (feet.length) { assert.ok(touch(frame, Manifold.union(feet.map((f) => f.solid))) < 0.01, 'feet clear the frame'); }
  for (const bed of plates(r.parts, info.recipe.bed)) { // nothing touches on a plate, brims included
    const flat = bed.map((i) => new Manifold(new M.Mesh({ numProp: 3, vertProperties: i.mesh.pos, triVerts: i.mesh.idx })).translate([i.x, i.y, 0]).project());
    for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) assert.ok(flat[i].offset(3, 'Round').intersect(flat[j].offset(3, 'Round')).area() < 0.01, `${bed[i].name} and ${bed[j].name} are apart`);
    for (const f of flat) { const b = f.bounds(); assert.ok(b.min[0] >= 3.9 && b.min[1] >= 3.9 && b.max[0] <= info.recipe.bed - 3.9 && b.max[1] <= info.recipe.bed - 3.9, 'on the bed'); }
  }
  r.free();
});
