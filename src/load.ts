// Gets the catalog: an index that says where each table is, then the tables,
// a row for each thing to choose. They are fetched when the page opens, so a
// row can change without building the page again, and a table can move to a
// service by changing its address in the index. A row that can't be used is
// left out. catalog/README.md says what goes in each.
import { SHAPES } from './catalog.ts';
import { grained, ROWS } from './grain.ts';
import { marks } from './ornaments.ts';
import type { Drawing, Tables } from './types.ts';

type Row = Record<string, unknown>;
const text = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 60;
const num = (...v: unknown[]) => v.every((n) => typeof n === 'number' && Number.isFinite(n));
const some = (...v: unknown[]) => num(...v) && v.every((n) => (n as number) > 0);
const item = (r: Row) => /^[\w-]{1,40}$/.test(r.id as string) && text(r.name);
const hex = (v: unknown) => /^#[0-9a-f]{6}$/i.test(v as string);
const drawing = (v: unknown) => { const list = Array.isArray(v) ? marks(v as Drawing) : []; return list.length > 0 && list.length < 1000 && list.every((m) => num(...(m.cap || [...m.poly.flat(), ...(m.bite || []).flat()]))); };
/** What makes a row of each table good. */
const GOOD: Record<keyof Tables, (r: Row) => boolean> = {
  kinds: item,
  sizes: (r) => item(r) && SHAPES.some((o) => o.id === r.shape) && some(r.w, r.h ?? 1),
  moldings: (r) => item(r) && Array.isArray(r.line) && r.line.length > 1 && num(...r.line.flat()),
  finishes: (r) => { const { gap, run, wave, knots, pores } = (r.wood || {}) as Row; return item(r) && (r.wood ? some(gap, run) && num(wave, knots, pores) : grained(r.id as string) || [...ROWS, 'ridge', 'line'].includes(r.id as string)); },
  carvings: (r) => item(r) && ['corner', 'top', 'side'].includes(r.part as string) && drawing(r.art),
  edges: (r) => item(r) && some(r.long, r.corner, r.middle) && [r.run, r.flower, r.centre].every(drawing),
  styles: item,
  starters: (r) => text(r.name),
  colors: (r) => ['backdrop', 'frame', 'mat'].includes(r.part as string) && text(r.name) && hex(r.color) && (r.dark === undefined || hex(r.dark)),
};

/** Reads every table. `get` turns an address from the index into what is there. */
export async function readCatalog(get: (address: string) => Promise<unknown>, skipped: (table: string, row: unknown) => void = (t, r) => console.warn(`Left out a row of ${t}`, r)) {
  const { tables } = (await get('index.json')) as { tables: Record<keyof Tables, string> };
  const read = async (name: keyof Tables) => {
    const rows = await get(tables[name]); if (!Array.isArray(rows)) throw new Error(`The table of ${name} can't be read.`);
    const seen = new Set<string>();
    const good = rows.filter((r) => {
      let ok = false; const key = `${r?.part || r?.shape || ''}/${r?.id || r?.name}`;
      try { ok = !seen.has(key) && GOOD[name](r); } catch { /* not a row */ }
      if (ok) seen.add(key); else skipped(name, r);
      return ok;
    });
    if (!good.length) throw new Error(`The table of ${name} is empty.`);
    return [name, good];
  };
  return Object.fromEntries(await Promise.all((Object.keys(GOOD) as (keyof Tables)[]).map(read))) as Tables;
}

/** The catalog from an index on the web. */
export const fetchCatalog = (index: string | URL) => readCatalog(async (address) => {
  const r = await fetch(address === 'index.json' ? index : new URL(address, index)); if (!r.ok) throw new Error(`${address} didn't load.`);
  return r.json();
});
