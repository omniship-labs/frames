// Writes the download for each test frame to a folder, for check_print.py.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import Module from '../vendor/manifold.js';
import { build, testRecipe } from '../src/geometry.js';
import { bundle } from '../src/export.js';
import { CASES } from './cases.mjs';
const out = process.argv[2] || 'out'; const only = process.argv[3];
const M = await Module(); M.setup();
for (const c of CASES) {
  if (only && c.name !== only) continue;
  const r = build(M, c.recipe); const t = build(M, testRecipe(c.recipe));
  for (const f of ['stl', 'obj']) for (const x of bundle(r, t, f)) { const p = join(out, c.name, f, x.name); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, x.data); }
  writeFileSync(join(out, c.name, 'expect.json'), JSON.stringify(Object.fromEntries(r.parts.filter((p) => p.print).map((p) => [p.id, { size: p.print.size, volume: p.volume, count: p.print.count }]))));
  r.free(); t.free();
}
