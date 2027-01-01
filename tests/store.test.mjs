// What someone saves stays in their browser, and comes back as it was.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const shelf = (start, full = false) => { const m = new Map(Object.entries(start)); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('full'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };
const load = async (store, tag) => { globalThis.localStorage = store; return import(`../src/store.js?${tag}`); };
const saved = JSON.stringify({ backdrop: 'black', mine: [{ id: '1', name: 'Oma', recipe: { v: 1, w: 100, h: 150 } }] });

test('saved frames and the backdrop come back', async () => {
  const s = shelf({ frames: saved }); const { mine, backdrop } = await load(s, 'back');
  assert.equal(mine.list()[0].name, 'Oma'); assert.equal(mine.list()[0].recipe.h, 150); assert.equal(backdrop.get(), 'black');
});
test('a new frame goes first, and removing it leaves the rest', async () => {
  const s = shelf({ frames: saved }); const { mine, backdrop } = await load(s, 'add'); const f = mine.add('  Opa  ', { w: 120, h: 120 });
  assert.deepEqual(mine.list().map((x) => x.name), ['Opa', 'Oma']); assert.equal(backdrop.get(), 'black'); mine.remove(f.id); assert.deepEqual(mine.list().map((x) => x.name), ['Oma']); assert.deepEqual([...s.m.keys()], ['frames']);
});
test('a full or missing store is no crash', async () => {
  const s = shelf({ frames: saved }, true); const full = await load(s, 'full'); assert.equal(full.mine.add('Opa', {}), false); assert.equal(full.mine.list().length, 1);
  delete globalThis.localStorage; const { mine } = await import('../src/store.js?none'); assert.deepEqual(mine.list(), []);
});
