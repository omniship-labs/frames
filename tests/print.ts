// Is every frame solid, does it fit the bed, and does the lock really lock?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import Module from 'manifold-3d';
import { build, plan, testRecipe } from '../src/geometry.ts';
import { plates } from '../src/export.ts';
import { outlineOf } from '../src/shapes.ts';
import type { Built, P2, P3, Part, Solid } from '../src/types.ts';
import { CASES } from './cases.ts';
const ALL_WAYS: P3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
const M = await Module(); M.setup(); const { Manifold } = M;
const touch = (a: Solid, b: Solid) => { const x = a.intersect(b); const v = x.volume(); x.delete(); return v; };
const group = (r: Built, ...k: Part['kind'][]) => Manifold.union(r.parts.filter((p) => k.includes(p.kind)).map((p) => p.solid));

const part = process.env.PART; // PART=0..11 runs a twelfth; print-1 to print-12 do that side by side
for (const c of [...CASES, { name: 'fit-test', recipe: testRecipe(CASES[0].recipe) }].filter((_, i) => part === undefined || i % 12 === +part)) test(c.name, () => {
  const r = build(M, c.recipe); const { info } = r;
  assert.ok(info.fits, 'cuts found');
  for (const p of r.parts) {
    assert.ok(p.volume > 700, `${p.id} is not a crumb`);
    assert.ok(p.ok, `${p.id} is one closed solid`);
    if (p.print) { assert.ok(p.print.size[0] <= info.usable + 0.01 && p.print.size[1] <= info.usable + 0.01, `${p.id} fits the bed: ${p.print.size}`); }
  }
  const at = (m: Solid, v: P3) => m.translate(v); const lying = () => { for (const bed of plates(r.parts, info.recipe.bed, info.brim)) { // nothing touches on a plate, brims included
    const flat = bed.map((i) => new Manifold(new M.Mesh({ numProp: 3, vertProperties: i.mesh.pos, triVerts: i.mesh.idx })).translate([i.x, i.y, 0]).project());
    for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) assert.ok(flat[i].offset(info.brim, 'Round').intersect(flat[j].offset(info.brim, 'Round')).area() < 0.01, `${bed[i].name} and ${bed[j].name} are apart`);
    for (const f of flat) { const b = f.bounds(); assert.ok(b.min[0] >= info.brim + 0.9 && b.min[1] >= info.brim + 0.9 && b.max[0] <= info.recipe.bed - info.brim - 0.9 && b.max[1] <= info.recipe.bed - info.brim - 0.9, 'on the bed'); }
  } };
  // A frame rests in its stand: it can be lifted out, but not sink, slip forward or fall back.
  const rests = (frame: Solid) => { const s = group(r, 'foot', 'base'); if (!r.parts.some((p) => p.kind === 'foot' || p.kind === 'base')) return; assert.ok(touch(frame, at(s, [0, -0.001, 0])) < 0.01, 'the stand clears the frame'); assert.ok(touch(frame, at(s, [0, 0.8, 0])) > 1, 'the stand carries it'); assert.ok([2.5, 5, 8, 11].some((z) => touch(frame, at(s, [0, 0, z])) > 1), 'it cannot slip forward'); assert.ok(touch(frame, at(s, [0, 0, -2.5])) > 1, 'or fall back');
    const c = Math.cos(info.tilt); const low = s.rotate([(info.tilt * 180) / Math.PI, 0, 0]).boundingBox(); const all = Manifold.union([frame, s]).rotate([(info.tilt * 180) / Math.PI, 0, 0]).boundingBox(); assert.ok(all.min[1] > low.min[1] - 0.01, 'only the stand touches the table'); assert.ok(low.max[2] - low.min[2] > (info.size[1] * 0.5) * Math.sin(info.tilt) + info.depth * c, 'and it is deep enough not to tip over'); };
  if (info.recipe.holds === 'stand') { rests(group(r, 'ghost')); assert.ok(r.parts.every((p) => p.kind === 'ghost' ? !p.print : true)); lying(); r.free(); return; }
  const frame = group(r, 'frame'); const back = group(r, 'back');
  const D = info.depth; const g = info.reach! - info.gap!; const { shape } = info.recipe; const pf = outlineOf(shape, info.recipe.w, info.recipe.h); const f = outlineOf(shape, info.recipe.w, info.recipe.h, info.wider); const { x: EX, t: EY } = f ? f.ext(g) : { x: info.sheet[0] / 2 + g, t: info.sheet[1] / 2 + g }; const slab = (q: P2[], z: number) => new M.CrossSection([q], 'Positive').extrude(z);
  assert.ok(touch(frame, back) < 0.01, 'closed back clears the frame');
  assert.ok(info.latches.length && info.lugs.length, 'it has a latch and a tongue');
  assert.ok(touch(frame, at(back, [0, 0, 1])) > 2, 'it cannot be pulled off');
  assert.ok(touch(frame, at(back, [0, 0, -1])) > 2, 'or pushed in');
  for (const v of ALL_WAYS) assert.ok(touch(frame, at(back, v)) > 1, `or moved by ${v}`);
  // With the latches pulled in it tips out around its top edge.
  const plate = (f ? slab(f.poly(g + 0.05, 180), 99).translate([0, 0, -49.5]) : Manifold.cube([2 * EX + 0.1, 2 * EY + 0.1, 99], true)).add(Manifold.cube([2 * EX - 1, EY, 99], true).translate([0, EY, 0]));
  const loose = back.intersect(plate.translate([0, 0, D]));
  for (const a of [1, 3, 8, 20]) assert.ok([0, -0.3, -0.6, -1, -1.5, -2, -2.5].some((dy) => [0, 0.2, 0.4, 0.8].some((dz) => touch(frame, loose.translate([0, -EY, -D + 1.5]).rotate([-a, 0, 0]).translate([0, EY + dy, D - 1.5 + dz])) < 0.01)), `tips out at ${a} degrees`);
  // A tab can move far enough to let go, without touching the rest of the back.
  for (const l of info.latches) {
    // The straight side of a heart is turned to lie at the bottom.
    const turn = ({ slantR: -45, slantL: 45 } as Record<string, number>)[l.way!]; const way = l.way === 'slantL' ? -1 : 1; const to = (m: Solid) => (turn ? m.rotate([0, 0, turn]) : m); const c = turn ? way * (l.c + f!.low!(g) * Math.SQRT1_2) : l.c; const dir = l.dir * way; const [fr0, back0] = [to(frame), to(back)];
    const y = turn ? -f!.low!(g) * Math.SQRT1_2 : f ? -f.bot(l.c, g) : EY; const zone = Manifold.cube([16.02, 13.52 + 4, 99], true).translate([c, -y + 13.52 / 2 - 2, D]);
    const tab = back0.intersect(zone); const rest = back0.subtract(zone.add(Manifold.cube([l.long + 9, 60, 99], true).translate([c - dir * (l.long + 9) / 2, -y, D])));
    const up = at(tab, [0, 1.85, 0]); assert.ok(touch(up, rest) < 0.01, 'the tab has room to move'); assert.ok(touch(fr0, at(up, [0, 0, 2.5])) < 0.01, 'and lets go');
  }
  // The maker's mark is on the inside of the back, shallow, and nowhere else shows it.
  const at0 = (z: number) => back.slice(z).area(); assert.ok(at0(info.zc + 0.6) - at0(info.zc + 0.2) > 25, 'the mark is there'); assert.ok(Math.abs(at0(D - 0.4) - at0(D - 1)) < 1, 'and not on the outside');
  const { mat } = info.recipe; const deep = (mat || info.recipe.holds === 'object' ? 0 : info.recipe.pane) + info.deep; const cloth = info.recipe.holds === 'cloth';
  const one = (pf ? slab(pf.poly(0, 128), deep) : Manifold.cube([info.recipe.w, info.recipe.h, deep]).translate([-info.recipe.w / 2, -info.recipe.h / 2, 0])).translate([0, 0, info.picture.z]);
  const pic = info.picture.at.length > 1 ? Manifold.union(info.picture.at.map(([x, y]) => one.translate([x, y, 0]))) : one; assert.equal(pic.decompose().length, info.picture.at.length, 'the pictures do not overlap');
  assert.ok(touch(frame, pic) < 0.01 && touch(back, pic) < 0.01, 'the picture fits');
  if (cloth) { // the cloth lies between the board, the clamp and the frame, all the way round
    const board = group(r, 'board'); const clamp = group(r, 'clamp'); const th = info.recipe.thick;
    for (const m of [board, clamp]) assert.ok(touch(m, frame) < 0.01 && touch(m, back) < 0.01 && m.subtract(pic).volume() < 0.5, 'the board and clamp fit inside');
    for (const v of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const by = (k: number) => touch(board, at(clamp, [v[0] * k, v[1] * k, 0])); assert.ok(by(th) < 0.01, 'there is room for the cloth'); assert.ok(by(th + 0.4) > 0.1, 'and it is held tight'); }
    assert.ok(touch(clamp, at(back, [0, 0, -1])) > 0.5 || info.zc - clamp.boundingBox().max[2] < th + 1, 'the back keeps the clamp in');
    const all = r.parts.filter((p) => p.kind === 'board'); for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) assert.ok(touch(all[i].solid, all[j].solid) < 0.01, 'board pieces do not overlap');
  } else assert.ok(!r.parts.some((p) => p.kind === 'board' || p.kind === 'clamp'));
  if (mat) {
    const m = group(r, 'mat'); assert.ok(touch(m, frame) < 0.01 && touch(m, back) < 0.01, 'the mat fits'); assert.ok(touch(m, pic) < 0.01, 'the picture lies in its pocket');
    assert.ok(touch(m, at(pic, [0, 0, -1])) > 50, 'and cannot fall through'); for (const v of [[1, 0, 0], [0, 1, 0]] as P3[]) assert.ok(touch(m, at(pic, v)) > 5, 'or slide about');
    for (const [x, y] of info.picture.at) { const q = one.translate([x, y, 0]); for (const v of ALL_WAYS) assert.ok(touch(m, at(q, v)) > 1, 'each sits in a pocket of its own'); const hole = Manifold.cube([info.recipe.w * 0.9, info.recipe.h * 0.9, 9], true); if (!f) assert.ok(touch(m, hole.translate([x, y, info.picture.z])) < 0.01, 'with a window in front'); }
    if (info.recipe.pane) { const s = Manifold.cube([info.sheet[0] - 1, info.sheet[1] - 1, info.recipe.pane], true).translate([0, 0, info.picture.z - 1.65 - info.recipe.pane / 2]); if (!f) assert.ok(touch(s, m) < 0.01 && touch(s, frame) < 0.01, 'the clear sheet fits in front'); }
    const ms = r.parts.filter((p) => p.kind === 'mat'); for (let i = 0; i < ms.length; i++) for (let j = i + 1; j < ms.length; j++) assert.ok(touch(ms[i].solid, ms[j].solid) < 0.01, 'mat pieces do not overlap');
  } else assert.ok(!r.parts.some((p) => p.kind === 'mat'));
  if (info.recipe.holds === 'object') { // the box slides in behind the clear sheet, and the back keeps it there
    const box = group(r, 'tray'); assert.ok(touch(box, frame) < 0.01 && touch(box, back) < 0.01, 'the box fits'); assert.ok(touch(box, pic) < (info.recipe.inside === 'plain' || info.recipe.inside === 'holes' ? (f ? 0.003 * info.deep * (info.recipe.w + info.recipe.h) : 0.6) : 9e9), 'with the whole space free');
    for (const v of [[0, 0, 1], [0, 0, -3.6]] as P3[]) assert.ok(touch(v[2] > 0 ? back : frame, at(box, v)) > 5, 'it cannot fall out'); const ts = r.parts.filter((p) => p.kind === 'tray'); for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) assert.ok(touch(ts[i].solid, ts[j].solid) < 0.01, 'box pieces do not overlap');
    const open = info.recipe.inside === 'holes' ? pic.volume() : box.volume(); assert.ok(open > 0); if (info.recipe.inside === 'pegs') assert.ok(info.pegs!.length >= 1 && touch(box, pic) > 60 * info.pegs!.length, 'the pegs stand in it');
  } else assert.ok(!r.parts.some((p) => p.kind === 'tray'));
  if (info.recipe.holds === 'screen') { const s = group(r, 'spacer'); assert.ok(touch(s, pic) < 0.01 && touch(s, frame) < 0.01 && touch(s, back) < 0.01, 'the spacer fits'); }
  const fr = r.parts.filter((p) => p.kind === 'frame' || p.kind === 'back');
  for (let i = 0; i < fr.length; i++) for (let j = i + 1; j < fr.length; j++) assert.ok(touch(fr[i].solid, fr[j].solid) < 0.01, `${fr[i].id} and ${fr[j].id} do not overlap`);
  if (fr.filter((p) => p.kind === 'frame').length > 1) { // the jigsaw holds
    const a = fr[0].solid; const rest = Manifold.union(fr.slice(1).filter((p) => p.kind === 'frame').map((p) => p.solid));
    const b = a.boundingBox(); const cy = (b.min[1] + b.max[1]) / 2; const cx = (b.min[0] + b.max[0]) / 2;
    assert.ok(touch(rest, at(a, [Math.abs(cx) > 5 ? Math.sign(cx) * 1.5 : 0, cy > 5 ? 1.5 : 0, 0])) > 1, 'pieces cannot be pulled apart flat');
    const all = fr.filter((p) => p.kind === 'frame'); const order = [...info.first.map((i) => all[i - 1]), ...all.filter((_, i) => !info.first.includes(i + 1))].map((p) => p.solid);
    for (let i = 1; i < order.length; i++) { const down = Manifold.union(order.slice(0, i)); for (const z of [1, 4, 12]) assert.ok(touch(down, at(order[i], [0, 0, z])) < 0.05, 'each piece goes in from behind'); }
    const d = plan(c.recipe); d.joints.forEach((j, k) => { // behind the face the tab reaches across, in front of it nothing does
      const way = k % 2 ? -1 : 1; const pin = (z0: number, z1: number) => Manifold.cylinder(z1 - z0, 0.8, 0.8, 16).translate([j.p[0] - j.n[1] * 2 * way, j.p[1] + j.n[0] * 2 * way, z0]); const owner = (m: Solid) => all.map((p) => touch(p.solid, m)).reduce((a, v, i, l) => (v > l[a] ? i : a), 0);
      assert.ok(touch(frame, pin(d.tabZ - 1, d.tabZ - 0.1)) > 1.6, 'the face is whole in front of a tab'); assert.notEqual(owner(pin(d.tabZ - 1, d.tabZ - 0.1)), owner(pin(d.tabZ + 0.5, d.tabZ + 2)), 'and the tab is behind it');
    });
  }
  assert.equal(info.side.length > 0, info.recipe.turn && info.recipe.stand !== 'lean');
  for (const [list, hung] of [[info.at, frame], ...(info.side.length ? [[info.side, frame.rotate([0, 0, 90]).translate([0, -info.lift, 0])]] : [])] as [number[], Solid][]) { // upright, then on its side
    if (info.hook === 'sawtooth') for (const x of list) { // a 2.5 mm nail, 4 mm out from the wall
      const step = (2 * info.half!) / Math.max(3, Math.round((2 * info.half!) / 4)); const nail = (dx: number, dy: number, dz = 0) => Manifold.cylinder(9, 1.25, 1.25, 24).translate([x + dx, info.low! + 6.2 + dy, D - 4 - dz]);
      const tooth = Math.round((info.half! * 0.5) / step) * step + (Math.round((2 * info.half!) / step) % 2 ? 0 : step / 2); assert.ok(touch(hung, nail(tooth, -2)) < 0.01, 'the nail goes in'); assert.ok(touch(hung, nail(tooth, 0.7)) < 0.01, 'and into a tooth'); assert.ok(touch(hung, nail(tooth, 3.4)) > 5, 'and carries the frame'); assert.ok(touch(hung, nail(tooth + step / 2, 1.9)) > 1, 'it stays in its tooth');
      assert.ok(touch(hung, nail(tooth, -2, 4.5)) > 5, 'the face is not cut through');
    }
    if (info.hook === 'cord') for (const x of list) {
      const cord = (z: number) => Manifold.cylinder(9, 1.4, 1.4, 24, true).rotate([0, 90, 0]).translate([x, list === info.at ? info.cordY! : info.sideCord!, z]);
      assert.ok(touch(hung, cord(D - 4.1)) < 0.01, 'a cord fits under the bar'); assert.ok(touch(hung, cord(D - 1.3)) > 10, 'and the bar holds it');
    }
    if (info.hook === 'keyhole' && list.length) { // a #8 screw: 8.3 mm head, 4.2 mm shank, head 3 mm out from the wall
      const y = info.key!; for (const x of list) {
        const head = (dy: number) => Manifold.cylinder(1.9, 4.15, 4.15, 32).add(Manifold.cylinder(8, 2.1, 2.1, 32)).translate([x, y + dy, D - 5]);
        assert.ok(touch(hung, head(0)) < 0.01, 'the head goes in'); assert.ok(touch(hung, head(4.9)) < 0.01, 'the frame drops onto it'); assert.ok(touch(hung, head(4.9).translate([0, 0, 3])) > 5, 'and cannot fall off the wall');
      }
    }
  }
  assert.equal(info.strips.length > 0, info.hook === 'strips' || (info.recipe.tape && info.hook !== 'none' && !info.notes.some((v) => v.includes('too small for sticky strips')))); if (info.strips.length) { assert.ok(info.strips.length % 2 === 0); const spots = info.strips.map(([x, y, turn]) => Manifold.cube([16, 30, 0.3], true).rotate([0, 0, turn]).translate([x, y, D - 0.2])); spots.forEach((s, i) => { assert.ok(touch(frame, s) > s.volume() * 0.97, `a flat spot for strip ${i}`); for (const q of spots.slice(i + 1)) assert.ok(touch(s, q) < 0.01, 'strips side by side'); }); if (info.hook === 'strips') assert.ok(info.strips.some((s) => s[1] >= 0), 'one holds the top'); }
  if (info.hook === 'bar') { // screwed to the wall, the frame lifts on and off but can't fall
    const bar = group(r, 'bar'); assert.equal(r.parts.filter((p) => p.kind === 'bar').length, info.at.length);
    assert.ok(touch(frame, bar) < 0.01 && touch(back, bar) < 0.01, 'the bar sits in its slot'); assert.ok(touch(frame, at(bar, [0, 0.6, 0])) > 5, 'and carries the frame'); assert.ok(touch(frame, at(bar, [0, 0, 1])) > 5, 'which cannot come off the wall');
    for (const z of [0, 2, 5]) assert.ok(touch(frame, at(bar, [0, -4.8, z])) < 0.01, 'until it is lifted'); assert.ok(Math.abs(bar.boundingBox().max[2] - D) < 0.01, 'both lie flat on the wall');
  }
  rests(frame); lying();
  r.free();
});
