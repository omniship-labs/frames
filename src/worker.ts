import Module from 'manifold-3d';
import { fill } from './catalog.ts';
import { bundle, guide, plates, zip } from './export.ts';
import { build, testRecipe } from './geometry.ts';
import { moldingOf, pictureRelief, type Pixels, readOrnament, RELIEFS } from './relief.ts';
import type { Format, Kernel, Ornament, Recipe, Result, Tables } from './types.ts';

let kernel: Promise<Kernel> | undefined;
const ready = () => (kernel ??= Module().then((m) => { m.setup(); return m; }));

/** What the builder can do. The page asks for these by name, through engine.ts. */
export const jobs = {
  hello: async (catalog: Tables) => { fill(catalog); return Boolean(await ready()); },
  /** Reads an STL or OBJ file. */
  read: async (name: string, file: ArrayBuffer) => { const o = await readOrnament(name, file); RELIEFS.set(o.id, o); return o; },
  /** The same from a picture: a shape to carve, or a pattern that fills it. */
  picture: async (name: string, pixels: Pixels, use: 'shape' | 'pattern') => { const o = await pictureRelief(name, pixels, use); RELIEFS.set(o.id, o); return o; },
  /** The line of a molding, from a length of it in an STL or OBJ file. */
  molding: async (file: ArrayBuffer) => moldingOf(file),
  /** Takes in an ornament that was read before, for the frames that use it. */
  keep: async (o: Ornament) => { RELIEFS.set(o.id, o); },
  build: async (recipe: Recipe): Promise<Result> => {
    const r = build(await ready(), recipe);
    try {
      const beds = plates(r.parts, r.info.recipe.bed, r.info.brim);
      return {
        info: r.info, guide: guide(r.info, r.parts, beds),
        parts: r.parts.map(({ id, name, kind, mesh, print }) => ({ id, name, kind, mesh, print: print && { size: print.size, count: print.count } })),
        beds: beds.map((b) => b.map(({ name, kind, mesh, x, y }) => ({ name, kind, mesh, x, y }))),
      };
    } finally { r.free(); }
  },
  zip: async (recipe: Recipe, format: Format) => {
    const M = await ready(); const r = build(M, recipe); const t = build(M, testRecipe(recipe));
    try { return await zip(bundle(r, t, format)); } finally { t.free(); r.free(); }
  },
};
export type Jobs = typeof jobs;

if (typeof document === 'undefined' && typeof self !== 'undefined' && 'postMessage' in self) {
  self.onmessage = async ({ data: { id, job, args } }: MessageEvent<{ id: number; job: keyof Jobs; args: never[] }>) => {
    try { self.postMessage({ id, out: await (jobs[job] as (...a: never[]) => unknown)(...args) }); } catch (e) { self.postMessage({ id, error: e instanceof Error ? e.message : String(e) }); }
  };
}
