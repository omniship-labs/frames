// What someone saves stays in their browser, and comes back as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import './catalog.ts';
import { clean, STARTERS } from '../src/catalog.ts';

const shelf = (start: Record<string, string>, full = false) => { const m = new Map(Object.entries(start)); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (full) throw new Error('full'); m.set(k, String(v)); }, removeItem: (k: string) => m.delete(k) }; };
const load = async (store: unknown, tag: string): Promise<typeof import('../src/store.ts')> => { Object.assign(globalThis, { localStorage: store }); return import(`../src/store.ts?${tag}`); };
const saved = JSON.stringify({ backdrop: 'black', mine: [{ id: '1', name: 'Oma', recipe: { v: 1, w: 100, h: 150 } }] });

test('saved frames and the backdrop come back', async () => {
  const s = shelf({ frames: saved }); const { mine, backdrop } = await load(s, 'back');
  assert.equal(mine.list()[0].name, 'Oma'); assert.equal(mine.list()[0].recipe.h, 150); assert.equal(backdrop.get(), 'black');
});
test('a new frame goes first, and removing it leaves the rest', async () => {
  const s = shelf({ frames: saved }); const { mine, backdrop } = await load(s, 'add'); const f = mine.add('  Opa  ', clean({ w: 120, h: 120 }));
  assert.deepEqual(mine.list().map((x) => x.name), ['Opa', 'Oma']); assert.equal(backdrop.get(), 'black'); mine.remove((f as { id: string }).id); assert.deepEqual(mine.list().map((x) => x.name), ['Oma']); assert.deepEqual([...s.m.keys()], ['frames']);
});
test('a full or missing store is no crash', async () => {
  const s = shelf({ frames: saved }, true); const full = await load(s, 'full'); assert.equal(full.mine.add('Opa', clean({})), false); assert.equal(full.mine.list().length, 1);
  const { mine } = await load(undefined, 'none'); assert.deepEqual(mine.list(), []);
});
test('starting over gives the frame everyone begins with, and keeps the printer', async () => {
  const { fresh } = await load(shelf({}), 'fresh'); assert.deepEqual(fresh(), STARTERS[1].recipe);
  const mess = clean({ holds: 'screen', shape: 'oval', w: 300, h: 200, rail: 40, crest: 'crown', bed: 180, fit: 'loose' }); assert.deepEqual(fresh(mess), { ...STARTERS[1].recipe, bed: 180, fit: 'loose' }); assert.deepEqual(fresh(fresh(mess)), fresh(mess));
});
