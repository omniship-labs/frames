// Frames saved under the app's first name are still there after the rename.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const shelf = (start, full = false) => { const m = new Map(Object.entries(start)); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('full'); m.set(k, String(v)); }, removeItem: (k) => m.delete(k) }; };
const load = async (store, tag) => { globalThis.localStorage = store; return import(`../src/store.js?${tag}`); };
const saved = JSON.stringify({ backdrop: 'black', mine: [{ id: '1', name: 'Oma', recipe: { v: 1, w: 100, h: 150 } }] });

test('saved frames move to the new name once', async () => {
  const s = shelf({ 'frame-maker': saved }); const { mine, backdrop } = await load(s, 'move');
  assert.equal(mine.list()[0].name, 'Oma'); assert.equal(backdrop.get(), 'black'); assert.deepEqual([...s.m.keys()], ['frames']);
});
test('newer frames are never replaced by old ones', async () => {
  const s = shelf({ 'frame-maker': saved, frames: '{"mine":[]}' }); const { mine } = await load(s, 'both');
  assert.equal(mine.list().length, 0); assert.ok(s.m.has('frame-maker'), 'and the old copy is kept');
});
test('a full or missing store loses nothing', async () => {
  const s = shelf({ 'frame-maker': saved }, true); await load(s, 'full'); assert.ok(s.m.has('frame-maker'));
  delete globalThis.localStorage; const { mine } = await import('../src/store.js?none'); assert.deepEqual(mine.list(), []);
});
