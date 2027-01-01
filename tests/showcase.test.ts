import { test } from 'node:test';
import assert from 'node:assert/strict';
import './catalog.ts';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import worker, { type Env } from '../showcase/worker.ts';
import { DEFAULTS } from '../src/catalog.ts';

function setup() { // D1's calls, on SQLite in memory
  const sql = new DatabaseSync(':memory:'); sql.exec(readFileSync(new URL('../showcase/schema.sql', import.meta.url), 'utf8'));
  const prepare = (q: string) => { const s = sql.prepare(q); let a: SQLInputValue[] = []; const o = { bind: (...v: SQLInputValue[]) => { a = v; return o; }, all: async () => ({ results: s.all(...a) }), first: async () => s.get(...a) ?? null, run: async () => { const r = s.run(...a); return { meta: { last_row_id: Number(r.lastInsertRowid) } }; } }; return o; };
  const env = { DB: { prepare }, SALT: 's', REVIEW_KEY: 'k3y' } as unknown as Env;
  const call = async (method: string, path: string, body?: unknown, head: Record<string, string> = {}) => { const r = await worker.fetch(new Request(`https://x${path}`, { method, headers: head, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env); return { status: r.status, body: r.status === 204 ? null : await r.json() }; };
  return { call, sql };
}
const good = { name: 'Mine', by: 'A', recipe: DEFAULTS }; const key = { authorization: 'Bearer k3y' };

test('a frame shows only after it is approved', async () => {
  const { call } = setup(); const { status, body } = await call('POST', '/frames', good); assert.equal(status, 201);
  assert.equal((await call('GET', '/frames')).body.frames.length, 0);
  assert.equal((await call('GET', '/review', undefined, key)).body.frames.length, 1);
  await call('POST', `/review/${body.id}`, { ok: true }, key);
  const [f] = (await call('GET', '/frames')).body.frames; assert.equal(f.name, 'Mine'); assert.equal(f.recipe.w, 127);
});
test('a refused frame is deleted', async () => {
  const { call, sql } = setup(); const { body } = await call('POST', '/frames', good); await call('POST', `/review/${body.id}`, { ok: false }, key);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM frames').get()!.n, 0);
});
test('reviewing needs the key', async () => {
  const { call } = setup(); await call('POST', '/frames', good);
  assert.equal((await call('GET', '/review')).status, 401); assert.equal((await call('POST', '/review/1', { ok: true }, { authorization: 'Bearer nope' })).status, 401);
});
test('only known recipe fields are stored', async () => {
  const { call, sql } = setup(); await call('POST', '/frames', { ...good, recipe: { ...DEFAULTS, w: 1e9, frameColor: '"><script>', evil: 'x'.repeat(50) } });
  const r = JSON.parse(String(sql.prepare('SELECT recipe FROM frames').get()!.recipe)); assert.equal(r.w, 700); assert.equal(r.frameColor, DEFAULTS.frameColor); assert.ok(!('evil' in r));
});
test('junk, nameless and huge posts are refused', async () => {
  const { call } = setup(); for (const b of ['nope', '[]', '{}', { ...good, name: ' ' }, { ...good, pad: 'x'.repeat(5000) }]) assert.equal((await call('POST', '/frames', b)).status, 400);
});
test('one sender has a daily limit, and the hash is blanked the next day', async () => {
  const { call, sql } = setup(); const me = { 'cf-connecting-ip': '192.0.2.1' }; for (let i = 0; i < 10; i++) assert.equal((await call('POST', '/frames', good, me)).status, 201);
  assert.equal((await call('POST', '/frames', good, me)).status, 429); assert.equal((await call('POST', '/frames', good, { 'cf-connecting-ip': '192.0.2.2' })).status, 201);
  sql.exec("UPDATE frames SET day = '2020-01-01'"); await call('POST', '/frames', good, me); assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM frames WHERE day = '2020-01-01' AND who <> ''").get()!.n, 0);
});
