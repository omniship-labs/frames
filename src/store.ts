// Frames someone saves, and the showcase. A saved frame is only its recipe, a
// few hundred bytes. Mine live in this browser. The showcase needs the small
// server in showcase/; its address goes in the page's showcase meta tag, and
// while that is empty the app offers no sharing.
import { clean, STARTERS } from './catalog.ts';
import type { Recipe, Unit } from './types.ts';

export interface Saved { id?: string; name: string; by?: string; recipe: Recipe }
interface Kept { draft?: { step?: number; unit?: Unit; recipe?: Recipe }; backdrop?: string; mine?: (Saved & { id: string })[] }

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
export const mine = {
  list: () => (read().mine || []).map(tidy),
  add: (name: string, recipe: Recipe) => { const f = tidy({ id: `${Date.now()}`, name: name.trim().slice(0, 40) || 'My frame', recipe }); return write({ mine: [f, ...(read().mine || [])].slice(0, 200) }) && f; },
  remove: (id: string) => write({ mine: (read().mine || []).filter((f) => f.id !== id) }),
};

const home = typeof document === 'undefined' ? '' : document.querySelector<HTMLMetaElement>('meta[name=showcase]')?.content || '';
const base = home && location.origin === home ? home : ''; // sharing only on the public site itself
export const showcase = {
  on: Boolean(base),
  list: async (): Promise<Saved[]> => { const r = await fetch(`${base}/frames`); if (!r.ok) throw new Error('The showcase is not answering.'); return (await r.json()).frames.map(tidy); },
  send: async (name: string, by: string, recipe: Recipe) => { const r = await fetch(`${base}/frames`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, by, recipe }) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'That did not go through.'); },
};
