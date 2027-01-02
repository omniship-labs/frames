// Ornaments from someone's own file: reading them, and where they end up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './catalog.ts';
import { own, picture, ROSETTE, rosette, skin } from './ornament.ts';
import { clean, cleanLine, DEFAULTS, SPOTS } from '../src/catalog.ts';
import { toOBJ, toSTL } from '../src/export.ts';
import { plan } from '../src/geometry.ts';
import { fromData, frontOf, look, moldingOf, pictureRelief, readOrnament, repeat, RELIEFS, toData, triangles } from '../src/relief.ts';
import { heightAt, rounded } from '../src/mouldings.ts';
import { copyOf, groundOf, place, reachFor } from '../src/place.ts';
import type { Draft, Face, Import, Info, Mesh, P2 } from '../src/types.ts';

const bytes = (s: string) => new TextEncoder().encode(s).buffer as ArrayBuffer; const of = (imports: Import[], r: Draft = {}) => plan({ ...DEFAULTS, ...r, imports });
const ascii = ({ pos, idx }: Mesh) => { let s = 'solid x\n'; for (let i = 0; i < idx.length; i += 3) s += `facet normal 0 0 0\nouter loop\n${[0, 1, 2].map((k) => `vertex ${[0, 1, 2].map((c) => Math.fround(pos[idx[i + k] * 3 + c])).join(' ')}`).join('\n')}\nendloop\nendfacet\n`; return `${s}endsolid x\n`; };

test('the same shape reads the same from every kind of file', () => {
  const mesh = rosette(); const want = triangles(toSTL(mesh).buffer); assert.equal(want.length, mesh.idx.length * 3);
  for (const b of [bytes(ascii(mesh)), toOBJ([{ name: 'a', mesh }]).buffer]) assert.ok(triangles(b).every((v, i) => v === want[i]));
});
test('OBJ faces with more corners, and ones that count back from the end', () => {
  const t = triangles(bytes('v 0 0 0\r\nv 1 0 0\r\nv 1 1 0\r\nv 0 1 0\r\nvn 0 0 1\r\nf 1//1 2//1 3//1 4//1\r\nf -4 -3 -2\r\n')); assert.equal(t.length, 27); assert.deepEqual([...t.slice(18)], [0, 0, 0, 1, 0, 0, 1, 1, 0]);
});
test('a file without a shape says so', async () => { for (const s of ['', 'hello', 'solid a\nendsolid a', 'v 1 1 1\nf 1 2 9']) await assert.rejects(readOrnament('a.stl', bytes(s)), /no shape/); });
test('it finds the side that faces front, however the file lies', () => {
  const t = triangles(toSTL(rosette()).buffer); const turned = (f: (x: number, y: number, z: number) => number[]) => { const q = t.slice(); for (let i = 0; i < q.length; i += 3) q.set(f(t[i], t[i + 1], t[i + 2]), i); return q; };
  // The plate has no back of its own, so it gets one here.
  const closed = (q: Float32Array, face: Face) => assert.equal(frontOf(q), face); const plate = [-20, -10, 0, 20, -10, 0, 0, 10, 0]; const add = (f: (x: number, y: number, z: number) => number[]) => Float32Array.from([...turned(f), ...[0, 3, 6].flatMap((i) => f(plate[i], plate[i + 1], plate[i + 2]))]);
  closed(add((x, y, z) => [x, y, z]), 'top'); closed(add((x, y, z) => [x, -y, -z]), 'bottom'); closed(add((x, y, z) => [x, -z, y]), 'front'); closed(add((x, y, z) => [-x, z, y]), 'back'); closed(add((x, y, z) => [z, x, y]), 'right'); closed(add((x, y, z) => [-z, -x, y]), 'left');
  const a = look(t, 'top'); const b = look(turned((x, y, z) => [x, -z, y]), 'front'); assert.ok(a.cover.every((v, i) => Math.abs(v - b.cover[i]) <= 29), 'and sees the same from there');
});
test('a frame file carries an ornament there and back', () => {
  const o = RELIEFS.get(ROSETTE)!; const back = fromData(JSON.parse(JSON.stringify(toData(o, ['top']))))!; assert.deepEqual(back.views.top, o.views.top); assert.deepEqual(Object.keys(back.views), ['top']);
  const bad = toData(o, ['top']); for (const q of [null, 5, {}, { ...bad, id: '../x' }, { ...bad, views: { top: { ...bad.views.top, w: 9 } } }, { ...bad, views: {} }]) assert.equal(fromData(q), null);
});
test('junk in a recipe is left out, and numbers stay within reach', () => {
  const r = clean({ ...DEFAULTS, imports: [null, { file: 'x' }, { ...own(), at: [] }, { ...own(), size: 1e9, at: ['t', 'zz'], face: 'up' }] }); assert.equal(r.imports.length, 1); assert.equal(r.imports[0].size, 200); assert.deepEqual(r.imports[0].at, ['t']); assert.equal(r.imports[0].face, 'top'); assert.deepEqual(clean(r), r);
  assert.equal(clean({ ...DEFAULTS, imports: Array(50).fill(own()) }).imports.length, 24);
});

test('a copy goes on the nearest empty stretch of the rail, all the way round', () => {
  for (const shape of ['rect', 'oval', 'arch', 'hexagon', 'heart'] as const) {
    const ground = groundOf(plan({ ...DEFAULTS, shape, w: 180, h: 200 }) as unknown as Info); const list = [own({ size: 30, at: ['t'] })]; const at = (o: Import) => place([o], ground)[0].move.slice(4) as P2;
    for (let i = 0; i < 9; i++) list.push(copyOf(list[i], list, ground));
    assert.deepEqual(clean({ ...DEFAULTS, imports: list }).imports, list, 'every copy is valid as it is');
    for (const [i, a] of list.entries()) for (const b of list.slice(0, i)) assert.ok(Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1]) > 30, `${shape}: copies keep clear of each other`);
    assert.ok(Math.hypot(at(list[1])[0] - at(list[0])[0], at(list[1])[1] - at(list[0])[1]) < 50, 'the first is right beside it');
  }
  const ground = groundOf(plan(DEFAULTS) as unknown as Info); const full = Array.from({ length: 23 }, () => own({ size: 200 })); assert.ok(Number.isFinite(copyOf(full[0], full, ground).along), 'a full frame still takes one');
});
test('each spot is where it says, on every shape', () => { // x runs left
  for (const shape of ['rect', 'oval', 'arch', 'hexagon', 'heart'] as const) for (const { id } of SPOTS) {
    const d = of([own({ at: [id], size: 20 })], { shape, w: 200, h: 220 }); const q = d.art.filter((a) => a.own).flatMap((a) => a.poly); const mid = (k: 0 | 1) => (Math.min(...q.map((v) => v[k])) + Math.max(...q.map((v) => v[k]))) / 2; const [x, y] = [mid(0), mid(1)];
    assert.equal(d.lost, 0, `${shape} ${id}`); const side = id.includes('l') ? 1 : id.includes('r') ? -1 : 0; assert.ok(side ? x * side > 20 : Math.abs(x) < 3, `${shape} ${id} across: ${x}`); if (id.includes('t')) assert.ok(y > 20, `${shape} ${id}: ${y}`); if (id.includes('b')) assert.ok(y < -20, `${shape} ${id}: ${y}`);
  }
});
test('the left and right mirror each other, and so do top and bottom corners', () => {
  const pts = (at: Import['at'], sx = 1, sy = 1) => of([own({ at, turn: 20, along: 12, across: 5 })]).art.filter((a) => a.own)[0].poly.map(([x, y]) => [Math.round(x * sx * 100) / 100 + 0, Math.round(y * sy * 100) / 100 + 0]);
  assert.deepEqual(pts(['tr'], -1), pts(['tl'])); assert.deepEqual(pts(['bl'], 1, -1), pts(['tl'])); assert.deepEqual(pts(['r'], -1), pts(['l']));
});
test('moved off the frame it is left out, and says so', () => { const d = of([own({ across: 60 })]); assert.equal(d.lost, 1); assert.match(d.notes.join(), /off the frame/); assert.match(of([own({ file: '0'.repeat(20) })]).notes.join(), /isn't on this device/); });
test('a big frame is not cut through an ornament on its corner', () => {
  const d = of([own({ at: ['tl', 'tr', 'bl', 'br'], size: 50 })], { w: 300, h: 400 }); assert.ok(d.split && d.fits); assert.ok(d.joints.every((j) => !j.mitre));
  for (const { poly } of d.art.filter((a) => a.own)) for (const j of d.joints) { const v = poly.map(([x, y]) => (y - j.p[1]) * j.n[0] - (x - j.p[0]) * j.n[1]); const near = poly.some(([x, y]) => Math.hypot(x - j.p[0], y - j.p[1]) < 30); assert.ok(!near || Math.min(...v) > 0 || Math.max(...v) < 0); }
});
test('dragged to a place, an ornament lands there, from any spot', () => {
  for (const shape of ['rect', 'oval', 'arch', 'hexagon', 'heart'] as const) { const recipe = clean({ ...DEFAULTS, shape, w: 200, h: 220 }); const ground = groundOf({ recipe, rail: recipe.rail, wider: 0 } as Info);
    for (const { id } of SPOTS) for (const to of [[30, 118], [-112, 20], [-60, -60], [108, 40]] as P2[]) { const [{ move }] = place([own({ at: [id], ...reachFor(id, to, ground) })], ground); assert.ok(Math.hypot(move[4] - to[0], move[5] - to[1]) < 2.5, `${shape} ${id} ${to}: ${move[4]}, ${move[5]}`); } }
});
test('a length of molding gives its line, whichever way it lies', () => {
  const line: P2[] = [[0, 8], [5, 2], [12, 2], [13, 6], [20, 10]]; const mesh = (to: (x: number, y: number, z: number) => number[]) => { const ring: P2[] = [[0, 0], ...line, [20, 0]]; const pos = [0, 300].flatMap((y) => ring.flatMap(([x, z]) => to(x, y, z))); const n = ring.length; const idx: number[] = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; idx.push(i, j, n + j, i, n + j, n + i); } return toSTL({ pos: Float32Array.from(pos), idx: Uint32Array.from(idx) }).buffer; };
  for (const to of [(x: number, y: number, z: number) => [x, y, z], (x: number, y: number, z: number) => [y, -x, z], (x: number, y: number, z: number) => [x, -z, y]]) { const got = moldingOf(mesh(to)); const err = (q: P2[]) => Math.max(...line.slice(1, 4).map(([x, z]) => Math.abs(heightAt(q, x / 20) - (1 - z / 10)))); assert.ok(Math.min(err(got), err(got.map(([t, v]): P2 => [1 - t, v]).reverse())) < 0.08, JSON.stringify(got)); }
});
test('a molding of junk is no molding, and soft curves stay between their points', () => {
  assert.deepEqual(cleanLine([[0, 1]]), []); assert.deepEqual(cleanLine([[0.2, 5], ['x', 1], [0.1, 0], [0.8, 0.5]]), [[0, 1], [1, 0.5]]); assert.equal(clean({ ...DEFAULTS, profile: 'own' }).profile, 'ogee'); assert.equal(clean({ ...DEFAULTS, edge: 'own' }).edge, 'none');
  const q = rounded([[0, 0.5], [0.2, 0], [0.5, 0.6], [1, 1]]); assert.ok(q.every(([t, v], i) => v >= 0 && v <= 1 && (!i || t > q[i - 1][0])));
});
test('a picture loses its plain background, and a pattern keeps all of itself', async () => {
  const ring = picture(100, 80, (x, y) => (Math.abs(Math.hypot(x - 50, y - 40) - 22) < 8 ? 0 : 1)); const v = (await pictureRelief('a.png', ring, 'shape')).views.top!; assert.equal(v.w, 59); assert.equal(v.cover[29 * v.w + 29], 0); assert.equal(v.cover[29 * v.w + 4], 255);
  const p = (await pictureRelief('a.png', ring, 'pattern')).views.top!; assert.ok(p.w === 100 && p.cover.every((c) => c === 255));
  const up = (await pictureRelief('a.png', picture(40, 40, (_, y) => 1 - y / 40), 'pattern')).views.top!; assert.ok(up.high[39 * 40] > up.high[0], 'the top of a picture is the top'); const at = repeat(up, 20, 0.4, false); assert.ok(Math.abs(at(0.3, 0.2) - at(1.3, 1.2)) < 1e-6, 'and it repeats');
});
test('a missing finish leaves the frame plain, and says so', () => { assert.match(plan({ ...DEFAULTS, edge: 'own', skin: skin({ file: '1'.repeat(20) }) }).notes.join(), /finish isn't on this device/); });
