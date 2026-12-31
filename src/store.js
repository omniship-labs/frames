// Frames someone saves, and the showcase. A saved frame is only its recipe, a
// few hundred bytes. Mine live in this browser. The showcase needs the small
// server in showcase/; its address goes in the page's showcase meta tag, and
// while that is empty the app offers no sharing.
import { clean } from './catalog.js';

const KEY = 'frames'; const mem = {};
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return mem; } };
const write = (v) => { Object.assign(mem, v); try { localStorage.setItem(KEY, JSON.stringify(v)); return true; } catch { return false; } };
// Frames saved under the app's first name move over once. The old copy goes only when the new one is in place.
const FIRST = 'frame-maker';
try { const old = localStorage.getItem(FIRST); if (old && localStorage.getItem(KEY) === null) localStorage.setItem(KEY, old); if (old && localStorage.getItem(KEY) === old) localStorage.removeItem(FIRST); } catch { /* storage is off or full: nothing to move */ }

export const draft = { get: () => { const d = read().draft; return d ? { step: d.step || 0, unit: d.unit === 'mm' ? 'mm' : 'in', recipe: clean(d.recipe), old: !d.recipe?.relief } : null; }, set: (d) => write({ ...read(), draft: d }) };
export const backdrop = { get: () => read().backdrop, set: (id) => write({ ...read(), backdrop: id }) };
export const mine = {
  list: () => (read().mine || []).map((f) => ({ ...f, recipe: clean(f.recipe) })),
  add: (name, recipe) => { const f = { id: `${Date.now()}`, name: name.trim().slice(0, 40) || 'My frame', recipe: clean(recipe) }; return write({ ...read(), mine: [f, ...(read().mine || [])].slice(0, 200) }) && f; },
  remove: (id) => write({ ...read(), mine: (read().mine || []).filter((f) => f.id !== id) }),
};

const home = typeof document === 'undefined' ? '' : document.querySelector('meta[name=showcase]')?.content || '';
const base = home && location.origin === home ? home : ''; // sharing only on the public site itself
export const showcase = {
  on: Boolean(base),
  list: async () => { const r = await fetch(`${base}/frames`); if (!r.ok) throw new Error('The showcase is not answering.'); return (await r.json()).frames.map((f) => ({ ...f, recipe: clean(f.recipe) })); },
  send: async (name, by, recipe) => { const r = await fetch(`${base}/frames`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, by, recipe }) }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'That did not go through.'); return r.json(); },
};
