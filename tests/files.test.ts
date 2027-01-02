// The recipe, the file formats and the zip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './catalog.ts';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { jobs } from '../src/worker.ts';
import { cells, clean, DEFAULTS, LIMITS, WHOLE } from '../src/catalog.ts';
import { toOBJ, toSTL } from '../src/export.ts';
import { plan } from '../src/geometry.ts';
import { outlineOf } from '../src/shapes.ts';
import type { Draft, P2 } from '../src/types.ts';

test('any junk becomes a valid recipe, and a clean one stays as it is', () => {
  for (const x of [null, 5, 'x', [], { w: NaN, h: '9', corners: 'no', ornaments: [1], bed: 7 }]) assert.deepEqual(clean(x), clean(clean(x)));
  assert.equal(clean({ w: 1 }).w, LIMITS.w[0]); assert.equal(clean({ w: 1e9 }).w, LIMITS.w[1]);
});
test('several pictures need a mat and stay a size people can print', () => {
  const r = clean({ ...DEFAULTS, many: '3x2', w: 500, h: 500 }); assert.ok(r.mat >= 8); const c = cells(r); assert.ok(c.w <= WHOLE + 0.1 && c.h <= WHOLE + 0.1); assert.equal(c.at.length, 6); assert.ok(c.at[0][0] < 0 && c.at[0][1] > 0);
  for (const x of [{ shape: 'oval' }, { holds: 'cloth' }, { holds: 'stand' }, { holds: 'screen' }, { many: 'zz' }]) assert.equal(clean({ ...DEFAULTS, many: '2x2', ...x }).many, '1x1');
});
test('corners are named as seen from the front', () => {
  const d = plan({ ...DEFAULTS, ornaments: ['star', 'none', 'none', 'none'] }); // x runs left, so the left side is +x
  assert.ok(d.art.every(({ poly }) => poly.every(([x, y]) => x > 0 && y > 0)));
});
test('STL and OBJ carry the same millimetres', () => {
  const mesh = { pos: new Float32Array([0, 0, 0, 10, 0, 0, 0, 20.5, 0]), idx: new Uint32Array([0, 1, 2]) };
  const v = new DataView(toSTL(mesh).buffer); assert.equal(v.byteLength, 134); assert.equal(v.getUint32(80, true), 1); assert.equal(v.getFloat32(84 + 12 + 28, true), 20.5);
  assert.match(new TextDecoder().decode(toOBJ([{ name: 'a b', mesh }])), /o a_b\nv 0 0 0\nv 10 0 0\nv 0 20.5 0\nf 1 2 3/);
});
test('the download unzips and has everything', async () => {
  for (const format of ['stl', 'obj'] as const) {
    const zip = await jobs.zip({ ...DEFAULTS, holds: 'screen', room: 18, cable: true }, format); const dir = mkdtempSync(join(tmpdir(), 'frame-')); writeFileSync(join(dir, 'f.zip'), zip);
    execFileSync('unzip', ['-q', 'f.zip'], { cwd: dir }); const names = execFileSync('find', ['.', '-type', 'f'], { cwd: dir, encoding: 'utf8' });
    for (const n of ['READ-ME-FIRST.txt', 'my-frame.json', `fit-test.${format}`, `plates/plate-1.${format}`, `parts/frame.${format}`, `parts/back.${format}`, `parts/spacer.${format}`, `parts/foot-print-2.${format}`]) assert.ok(names.includes(n), n);
    assert.deepEqual(clean(JSON.parse(readFileSync(join(dir, 'my-frame.json'), 'utf8'))), JSON.parse(readFileSync(join(dir, 'my-frame.json'), 'utf8')));
  }
});

test('shapes keep to what they can do', () => {
  const of = (r: Draft) => clean({ ...DEFAULTS, ...r });
  assert.ok(Math.abs(of({ shape: 'hexagon', w: 200, h: 99 }).h - 173.21) < 0.01); assert.ok(Math.abs(of({ shape: 'heart', w: 200, h: 99 }).h - 182.84) < 0.01); assert.equal(of({ shape: 'circle', w: 200, h: 99 }).h, 200);
  assert.equal(of({ shape: 'arch', w: 200, h: 99 }).h, 160); assert.equal(of({ shape: 'heart', w: 900 }).w, 300);
  for (const holds of ['screen', 'stand'] as const) for (const shape of ['arch', 'hexagon', 'heart'] as const) assert.equal(of({ holds, shape }).shape, 'rect');
  assert.equal(of({ holds: 'cloth', shape: 'heart' }).shape, 'rect'); assert.equal(of({ holds: 'cloth', shape: 'arch' }).shape, 'arch');
  assert.equal(of({ turn: true }).turn, true); assert.equal(of({ turn: true, hook: 'bar' }).turn, false); assert.equal(of({ turn: true, shape: 'heart' }).turn, false);
  assert.equal(of({ tape: true }).tape, true); assert.equal(of({ tape: true, hook: 'strips' }).tape, false); assert.equal(of({ tape: true, shape: 'heart' }).tape, true);
  assert.equal(of({ shape: 'heart', hook: 'bar' }).hook, 'keyhole'); assert.equal(of({ shape: 'heart', hook: 'cord' }).hook, 'cord'); assert.equal(of({ shape: 'hexagon', hook: 'strips' }).hook, 'strips'); assert.equal(of({ shape: 'arch', hook: 'strips' }).hook, 'strips');
  assert.equal(of({ shape: 'heart', foot: 'easel' }).foot, 'wedge'); assert.equal(of({ shape: 'hexagon', foot: 'easel' }).foot, 'easel');
});

test('an outline moves out by the same distance everywhere', () => {
  for (const [shape, w, h] of [['arch', 127, 178], ['hexagon', 150, 129.9], ['heart', 150, 137.13]] as const) {
    const f = outlineOf(shape, w, h)!; const near = (q: P2, line: P2[]) => Math.min(...line.map(([a, b], i) => { const [c, d] = line[(i + 1) % line.length]; const l = (c - a) ** 2 + (d - b) ** 2; const t = Math.max(0, Math.min(1, ((q[0] - a) * (c - a) + (q[1] - b) * (d - b)) / l)); return Math.hypot(q[0] - a - t * (c - a), q[1] - b - t * (d - b)); }));
    for (const g of [-8, 6, 20]) for (const run of f.ride(0)) for (let i = 1; i < 12; i++) { const s = (i / 12 - 0.5) * run.length * 0.8; const q = run.to(s, g); assert.ok(near(q, f.poly(g, 400)) < 0.05, `${shape} ${g}`); assert.ok(f.inside(...run.to(s, g - 0.1), g) && !f.inside(...run.to(s, g + 0.1), g)); }
  }
});
