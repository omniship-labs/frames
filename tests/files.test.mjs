// The recipe, the file formats and the zip.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handle } from '../src/worker.js';
import { cells, clean, DEFAULTS, LIMITS } from '../src/catalog.js';
import { toOBJ, toSTL } from '../src/export.js';
import { plan } from '../src/geometry.js';

test('any junk becomes a valid recipe, and a clean one stays as it is', () => {
  for (const x of [null, 5, 'x', [], { w: NaN, h: '9', corners: 'no', ornaments: [1], bed: 7 }]) assert.deepEqual(clean(x), clean(clean(x)));
  assert.equal(clean({ w: 1 }).w, LIMITS.w[0]); assert.equal(clean({ w: 1e9 }).w, LIMITS.w[1]);
});
test('several pictures need a mat and stay a size people can print', () => {
  const r = clean({ ...DEFAULTS, many: '3x2', w: 500, h: 500 }); assert.ok(r.mat >= 8); const c = cells(r); assert.ok(c.w <= LIMITS.whole + 0.1 && c.h <= LIMITS.whole + 0.1); assert.equal(c.at.length, 6); assert.ok(c.at[0][0] < 0 && c.at[0][1] > 0);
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
  for (const format of ['stl', 'obj']) {
    const zip = await handle({ do: 'zip', recipe: { ...DEFAULTS, holds: 'screen', room: 18, cable: true }, format }); const dir = mkdtempSync(join(tmpdir(), 'frame-')); writeFileSync(join(dir, 'f.zip'), zip);
    execFileSync('unzip', ['-q', 'f.zip'], { cwd: dir }); const names = execFileSync('find', ['.', '-type', 'f'], { cwd: dir, encoding: 'utf8' });
    for (const n of ['READ-ME-FIRST.txt', 'my-frame.json', `fit-test.${format}`, `plates/plate-1.${format}`, `parts/frame.${format}`, `parts/back.${format}`, `parts/spacer.${format}`, `parts/foot-print-2.${format}`]) assert.ok(names.includes(n), n);
    assert.deepEqual(clean(JSON.parse(readFileSync(join(dir, 'my-frame.json'), 'utf8'))), JSON.parse(readFileSync(join(dir, 'my-frame.json'), 'utf8')));
  }
});
