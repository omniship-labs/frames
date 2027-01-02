// Writes the download for each test frame to a folder, for check_print.py.
//   node tests/write-files.ts out [a frame's name, or 2/4 for the second of four parts]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import Module from 'manifold-3d';
import { build, testRecipe } from '../src/geometry.ts';
import { bundle } from '../src/export.ts';
import { CASES } from './cases.ts';
const out = process.argv[2] || 'out'; const only = process.argv[3];
const M = await Module(); M.setup();
const lane = /^(\d+)\/(\d+)$/.exec(only || '');
for (const [i, c] of CASES.entries()) {
  if (lane ? i % +lane[2] !== +lane[1] - 1 : only && c.name !== only) continue;
  const r = build(M, c.recipe); const t = build(M, testRecipe(c.recipe));
  for (const f of ['stl', 'obj'] as const) for (const x of bundle(r, t, f)) { const p = join(out, c.name, f, x.name); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, x.data); }
  writeFileSync(join(out, c.name, 'expect.json'), JSON.stringify(Object.fromEntries([['brim', r.info.brim], ...r.parts.flatMap((p) => (p.print ? [[p.id, { size: p.print.size, volume: p.volume, count: p.print.count }]] : []))] as [string, unknown][])));
  r.free(); t.free();
}
