import Module from '../vendor/manifold.js';
import { build, testRecipe } from './geometry.js';
import { bundle, guide, plates, zip } from './export.js';

let kernel; const ready = () => (kernel ??= Module().then((m) => { m.setup(); return m; }));

export async function handle(msg) {
  const M = await ready();
  if (msg.do === 'hello') return true;
  const r = build(M, msg.recipe);
  try {
    if (msg.do === 'build') {
      const beds = plates(r.parts, r.info.recipe.bed);
      return {
        info: r.info, guide: guide(r.info, r.parts, beds),
        parts: r.parts.map((p) => ({ id: p.id, name: p.name, kind: p.kind, mesh: p.mesh, print: p.print && { size: p.print.size, count: p.print.count } })),
        beds: beds.map((b) => b.map(({ name, kind, mesh, x, y }) => ({ name, kind, mesh, x, y }))),
      };
    }
    if (msg.do === 'zip') { const t = build(M, testRecipe(msg.recipe)); try { return await zip(bundle(r, t, msg.format)); } finally { t.free(); } }
    throw new Error(`Unknown job ${msg.do}`);
  } finally { r.free(); }
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = async ({ data }) => {
    try { self.postMessage({ id: data.id, out: await handle(data.msg) }); } catch (e) { self.postMessage({ id: data.id, error: String(e?.message || e) }); }
  };
}
