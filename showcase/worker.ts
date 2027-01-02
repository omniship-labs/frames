// The showcase: a tiny Cloudflare Worker with a D1 database, both on the free
// plan. It stores recipes (a few hundred bytes each), never 3D files or
// pictures. Nothing is public until someone approves it.
//
//   GET  /frames            approved frames, newest first (?before=<id>)
//   POST /frames            { name, by?, recipe } -> waits for approval
//   GET  /review            waiting frames            (needs the review key)
//   POST /review/<id>       { ok: true | false }      (needs the review key)
import { clean, fill, STYLES } from '../src/catalog.ts';
import { fetchCatalog } from '../src/load.ts';

/** The same tables as the page has, fetched once. */
const catalog = async (site = 'https://frames.omniship.dev') => { if (!STYLES.length) fill(await fetchCatalog(new URL('/catalog/index.json', site))); };

const MAX = 4000; const PER_DAY = 10; const ALL_DAY = 500; const PAGE = 60;
const text = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, '').trim().slice(0, n) : '');
const same = async (a: string, b: string) => { // compares without giving away how much matched
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); const [x, y] = await Promise.all([h(a), h(b)]);
  return x.reduce((n, v, i) => n | (v ^ y[i]), 0) === 0;
};

/** The little of D1, Cloudflare's database, that this uses. */
interface Query { bind: (...v: (string | number)[]) => Query; all: () => Promise<{ results: Row[] }>; first: () => Promise<{ n: number; mine: number } | null>; run: () => Promise<{ meta: { last_row_id: number } }> }
interface Row { id: number; name: string; maker: string; recipe: string }
export interface Env { DB: { prepare: (sql: string) => Query }; SALT: string; REVIEW_KEY?: string; SITE?: string }

export default {
  async fetch(req: Request, env: Env) {
    const url = new URL(req.url); const db = env.DB; const day = new Date().toISOString().slice(0, 10);
    const headers = { 'content-type': 'application/json', 'access-control-allow-origin': env.SITE || '*', 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type, authorization', 'x-content-type-options': 'nosniff' };
    const say = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
    const rows = (r: { results: Row[] }) => r.results.map((f) => ({ id: f.id, name: f.name, by: f.maker || undefined, recipe: JSON.parse(f.recipe) }));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const body = async () => { const raw = await req.text(); if (raw.length > MAX) return null; try { const v = JSON.parse(raw); return v && typeof v === 'object' ? v : null; } catch { return null; } };

    if (url.pathname === '/frames' && req.method === 'GET') {
      const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
      return say({ frames: rows(await db.prepare('SELECT id, name, maker, recipe FROM frames WHERE state = 1 AND id < ? ORDER BY id DESC LIMIT ?').bind(before, PAGE).all()) });
    }
    if (url.pathname === '/frames' && req.method === 'POST') {
      const b = await body(); if (!b || b.recipe?.v !== 1) return say({ error: "That isn't a frame." }, 400);
      const name = text(b.name, 40); if (!name) return say({ error: 'Give it a name.' }, 400);
      // A day-old, salted hash of the address, only to count today's posts.
      const who = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${env.SALT}|${day}|${req.headers.get('cf-connecting-ip') || ''}`)))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
      const n = await db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(who = ?), 0) AS mine FROM frames WHERE day = ?').bind(who, day).first() || { n: 0, mine: 0 };
      if (n.mine >= PER_DAY || n.n >= ALL_DAY) return say({ error: 'That is plenty for today. Try again tomorrow.' }, 429);
      await db.prepare("UPDATE frames SET who = '' WHERE day < ? AND who <> ''").bind(day).run();
      await catalog(env.SITE);
      const r = await db.prepare('INSERT INTO frames (name, maker, recipe, state, day, who) VALUES (?, ?, ?, 0, ?, ?)').bind(name, text(b.by, 30), JSON.stringify(clean({ ...b.recipe, skin: null, imports: [] })), day, who).run();
      return say({ id: r.meta.last_row_id, waiting: true }, 201);
    }
    if (url.pathname.startsWith('/review')) {
      const key = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
      if (!env.REVIEW_KEY || !(await same(key, env.REVIEW_KEY))) return say({ error: 'Not allowed.' }, 401);
      if (req.method === 'GET') return say({ frames: rows(await db.prepare('SELECT id, name, maker, recipe FROM frames WHERE state = 0 ORDER BY id LIMIT ?').bind(PAGE).all()) });
      const id = Number(url.pathname.split('/')[2]); const b = await body();
      if (req.method === 'POST' && Number.isInteger(id) && typeof b?.ok === 'boolean') {
        await (b.ok ? db.prepare('UPDATE frames SET state = 1 WHERE id = ?') : db.prepare('DELETE FROM frames WHERE id = ?')).bind(id).run(); return say({ id, ok: b.ok });
      }
    }
    return say({ error: 'Nothing here.' }, 404);
  },
};
