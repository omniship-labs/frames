// The catalog's tables: every row can be used, points at rows that exist, and a bad one is left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read } from './catalog.ts';
import { CARVINGS, clean, DEFAULTS, EDGES, feetFor, KINDS, PROFILES, RIMS, SETS, STARTERS, STYLES } from '../src/catalog.ts';
import { readCatalog } from '../src/load.ts';
import type { Tables } from '../src/types.ts';

const tables = await readCatalog(read, () => assert.fail('every row can be used'));
const has = (list: { id: unknown }[], id: unknown) => list.some((o) => o.id === id);
const swap = (name: keyof Tables, rows: unknown) => async (address: string) => (address === `${name}.json` ? rows : read(address));

test('styles and starters only use what is in the catalog', () => {
  for (const { id, set: s } of STYLES) assert.ok(has(CARVINGS.corner, s.ornaments) && has(CARVINGS.top, s.crest) && has(CARVINGS.side, s.sides) && has(RIMS, s.rim) && has(EDGES, s.edge) && has(PROFILES, s.profile) && has(feetFor('rect'), s.foot), id);
  for (const { name, ...row } of tables.starters) { const r = clean({ ...DEFAULTS, ...row }); for (const k of Object.keys(row) as (keyof typeof row)[]) assert.deepEqual(r[k], row[k], `${name}: ${k}`); }
  assert.equal(STARTERS.length, tables.starters.length);
});
test('every carving and style has a kind to be found under', () => { for (const o of [...Object.values(CARVINGS).flat().slice(1), ...STYLES, ...SETS]) if (!['none', 'plain'].includes(o.id)) assert.ok(has(KINDS, o.kind), o.id); });
test('a new row is offered without any change to the code', async () => {
  const ring = { id: 'ring', part: 'top', kind: 'simple', name: 'Ring', art: [['ring', 0, 2, 7], { poly: [[-3, 0], [0, -3], [3, 0], [0, 3]], top: 'sharp' }] };
  const t = await readCatalog(swap('carvings', [...tables.carvings, ring])); assert.deepEqual(t.carvings.at(-1), ring);
});
test('a row that cannot be used is left out, and the rest still work', async () => {
  const ok = tables.carvings[0]; const left: unknown[] = []; const row = { id: 'x', part: 'top', kind: 'simple', name: 'X' };
  const bad = [null, 7, ok, { ...row }, { ...row, art: [['nosuch', 1]] }, { ...row, art: [['dot', 'a', 0, 2]] }, { ...row, art: [['constructor']] }, { ...row, part: 'back', art: [['dot', 0, 0, 2]] }, { ...row, id: '<b>', art: [['dot', 0, 0, 2]] }];
  const t = await readCatalog(swap('carvings', [ok, ...bad]), (_, r) => left.push(r)); assert.deepEqual(t.carvings, [ok]); assert.equal(left.length, bad.length);
  assert.equal((await readCatalog(swap('finishes', [...tables.finishes, { id: 'velvet', name: 'Velvet' }]), () => {})).finishes.length, tables.finishes.length);
});
test('a table that is missing or empty stops the page from starting half full', async () => {
  for (const rows of [undefined, {}, []]) await assert.rejects(readCatalog(swap('styles', rows), () => {}));
});
