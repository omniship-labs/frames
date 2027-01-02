// Frames someone saves, and the showcase. A saved frame is only its recipe, a
// few hundred bytes. Mine live in this browser. The showcase needs the small
// server in showcase/; its address goes in the page's showcase meta tag, and
// while that is empty the app offers no sharing.
import { clean, filesOf, STARTERS } from './catalog.ts';
import { RELIEFS } from './relief.ts';
import type { Ornament, Recipe, Unit } from './types.ts';

export interface Saved { id?: string; name: string; by?: string; recipe: Recipe }
interface Kept { draft?: { step?: number; unit?: Unit; recipe?: Recipe }; backdrop?: string; advanced?: boolean; mine?: (Saved & { id: string })[] }

const KEY = 'frames'; const mem: Kept = {};
const read = (): Kept => { try { return JSON.parse(localStorage.getItem(KEY)!) || {}; } catch { return mem; } };
const write = (change: Kept) => { const v = Object.assign(mem, read(), change); try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } };
const tidy = <F extends { recipe: Recipe }>(f: F): F => ({ ...f, recipe: clean(f.recipe) });

/** The frame everyone starts with. Someone's printer stays as they set it. */
export const fresh = (now?: Recipe) => clean({ ...STARTERS[1].recipe, ...(now && { bed: now.bed, fit: now.fit }) });

/** The frame someone is working on, or null the first time. `old` is one from before frames had raised carving. */
export const draft = {
  get: () => { const { draft: d } = read(); return d ? { step: d.step || 0, unit: d.unit === 'mm' ? 'mm' as const : 'in' as const, recipe: clean(d.recipe), old: !d.recipe?.relief } : null; },
  set: (d: { step: number; unit: Unit; recipe: Recipe }) => write({ draft: d }),
};
export const backdrop = { get: () => read().backdrop, set: (id: string) => write({ backdrop: id }) };
/** Whether someone wants to see every control. */
export const advanced = { get: () => read().advanced === true, set: (on: boolean) => write({ advanced: on }) };
export const mine = {
  list: () => (read().mine || []).map(tidy),
  add: (name: string, recipe: Recipe) => { const f = tidy({ id: `${Date.now()}`, name: name.trim().slice(0, 40) || 'My frame', recipe }); return write({ mine: [f, ...(read().mine || [])].slice(0, 200) }) && f; },
  remove: (id: string) => write({ mine: (read().mine || []).filter((f) => f.id !== id) }),
};

// Ornaments from someone's own files are too big to go with the frames, so they have a database of their own in this
// browser. What it can't keep lasts until the page is closed, and the zip has a copy either way.
const db = () => new Promise<IDBDatabase>((yes, no) => { const q = indexedDB.open('frames', 1); q.onupgradeneeded = () => q.result.createObjectStore('ornaments', { keyPath: 'id' }); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); });
const ask = async <T>(mode: IDBTransactionMode, job: (s: IDBObjectStore) => IDBRequest<T>) => { const d = await db(); try { return await new Promise<T>((yes, no) => { const t = d.transaction('ornaments', mode); const q = job(t.objectStore('ornaments')); t.oncomplete = () => yes(q.result); t.onabort = () => no(t.error); }); } finally { d.close(); } };
export const ornaments = {
  get: (id: string) => ask<Ornament | undefined>('readonly', (s) => s.get(id)).catch(() => undefined),
  /** Keeps one. A copy from a frame file may have fewer sides than the one already here, so that one stays whole. */
  add: async (o: Ornament) => { const had = RELIEFS.get(o.id) || (await ornaments.get(o.id)); const all = { ...o, views: { ...o.views, ...had?.views } }; RELIEFS.set(o.id, all); return ask('readwrite', (s) => s.put(all)).then(() => true, () => false); },
  /** Lets go of the ones that no saved frame uses any more. */
  tidy: async () => { const { draft: d, mine: m = [] } = read(); const used = new Set([d?.recipe, ...m.map((f) => f.recipe)].flatMap((r) => filesOf(r).map((o) => o.file))); for (const id of await ask('readonly', (s) => s.getAllKeys()).catch(() => [])) if (!used.has(id as string)) await ask('readwrite', (s) => s.delete(id)).catch(() => null); },
};

const home = typeof document === 'undefined' ? '' : document.querySelector<HTMLMetaElement>('meta[name=showcase]')?.content || '';
const base = home && location.origin === home ? home : ''; // sharing only on the public site itself
export const showcase = {
  on: Boolean(base),
  list: async (): Promise<Saved[]> => { const r = await fetch(`${base}/frames`); if (!r.ok) throw new Error('The showcase is not answering.'); return (await r.json()).frames.map(tidy); },
  send: async (name: string, by: string, recipe: Recipe) => { const r = await fetch(`${base}/frames`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, by, recipe: { ...recipe, skin: null, imports: [] } }) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'That did not go through.'); },
};
