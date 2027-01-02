// Where a big frame comes apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './catalog.ts';
import { arms, turned } from '../src/arms.ts';
import { DEFAULTS, SIZES } from '../src/catalog.ts';
import { plan } from '../src/geometry.ts';
import type { Draft, P2 } from '../src/types.ts';
const of = (r: Draft) => plan({ ...DEFAULTS, ...r });
const middle = (r: Draft) => of(r).joints.filter((j) => Math.min(Math.abs(j.p[0]), Math.abs(j.p[1])) < 30);

test('a frame that fits is not cut', () => { assert.equal(of({ bed: 256 }).joints.length, 0); });
test('a bigger one is cut at its corners, one piece for each arm', () => {
  const d = of({ w: 210, h: 297, bed: 256 }); assert.ok(d.fits); assert.equal(d.joints.length, 4); assert.ok(d.joints.every((j) => j.mitre));
  assert.equal(of({ shape: 'hexagon', w: 254, bed: 220 }).joints.filter((j) => j.mitre).length, 6);
  assert.equal(middle({ shape: 'circle', w: 254, bed: 220 }).length, 0);
});
test('a carved corner stays whole', () => {
  const d = of({ w: 210, h: 297, bed: 300, ornaments: ['royal', 'royal', 'royal', 'royal'] }); assert.ok(d.fits); assert.equal(d.joints.length, 4); assert.ok(d.joints.every((j) => !j.mitre && Math.abs(j.n[0]) === 1));
});
test('only an arm that is too long even across the bed is cut again', () => {
  const d = of({ w: 210, h: 500, bed: 256 }); assert.ok(d.fits); assert.equal(d.joints.filter((j) => j.mitre).length, 4);
  const more = d.joints.filter((j) => !j.mitre); assert.equal(more.length, 2); assert.ok(more.every((j) => Math.abs(j.n[0]) === 1), 'the two long ones');
});
test('a long piece lies across the bed', () => {
  const bar: P2[] = [[0, 0], [300, 0], [300, 20], [0, 20]]; assert.equal(turned(bar, 310).deg, 0); const t = turned(bar, 248); assert.ok(t.size <= 248 && Math.abs(t.deg % 90) === 45);
});
test('every size in the catalog fits every bed', () => {
  for (const s of SIZES) for (const bed of [180, 220, 256, 300, 350] as const) { const d = of({ shape: s.shape, w: s.w, h: s.h ?? s.w, bed }); assert.ok(d.fits && (!d.split || arms(d).joints.length >= 2), `${s.name} ${s.shape} on ${bed}`); }
});
