// Runs the geometry in a worker so the page stays smooth, or on the page
// itself where workers aren't allowed.
import { filesOf } from './catalog.ts';
import { RELIEFS } from './relief.ts';
import { ornaments } from './store.ts';
import type { Ornament, Recipe, Tables } from './types.ts';
import type { Jobs } from './worker.ts';

export interface Engine { mode: 'page' | 'worker'; build: Jobs['build']; zip: Jobs['zip']; read: Jobs['read']; picture: Jobs['picture']; molding: Jobs['molding'] }

/** Before a frame is built, hands over the ornaments of someone's own that it has. Both the page and the worker need them. */
function supplied(mode: Engine['mode'], jobs: Pick<Jobs, 'build' | 'zip' | 'read' | 'keep' | 'picture' | 'molding'>): Engine {
  const sent = new Map<string, Ornament>();
  const supply = async (r: Recipe) => { for (const { file } of filesOf(r)) { const o = RELIEFS.get(file) || (await ornaments.get(file)); if (o && sent.get(file) !== o) { RELIEFS.set(file, o); await jobs.keep(o); sent.set(file, o); } } };
  ornaments.tidy();
  return { mode, build: async (r) => { await supply(r); return jobs.build(r); }, zip: async (r, format) => { await supply(r); return jobs.zip(r, format); }, read: async (name, file) => { const o = await jobs.read(name, file); await ornaments.add(o); return o; }, picture: async (...q) => { const o = await jobs.picture(...q); await ornaments.add(o); return o; }, molding: jobs.molding };
}

export async function createEngine(catalog: Tables): Promise<Engine> {
  try {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const open = new Map<number, PromiseWithResolvers<never>>(); let id = 0;
    const ask = (job: keyof Jobs) => (...args: unknown[]) => { const answer = Promise.withResolvers<never>(); open.set(++id, answer); worker.postMessage({ id, job, args }); return answer.promise; };
    worker.onmessage = ({ data }) => { const answer = open.get(data.id); open.delete(data.id); if (data.error) answer?.reject(new Error(data.error)); else answer?.resolve(data.out as never); };
    await new Promise((yes, no) => { worker.onerror = no; setTimeout(no, 15000); ask('hello')(catalog).then(yes, no); });
    worker.onerror = () => { for (const answer of open.values()) answer.reject(new Error('The builder stopped. Reload the page.')); open.clear(); };
    return supplied('worker', { build: ask('build'), zip: ask('zip'), read: ask('read'), keep: ask('keep'), picture: ask('picture'), molding: ask('molding') });
  } catch { const { jobs } = await import('./worker.ts'); return supplied('page', jobs); }
}
