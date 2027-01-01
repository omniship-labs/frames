// Runs the geometry in a worker so the page stays smooth, or on the page
// itself where workers aren't allowed.
import type { Tables } from './types.ts';
import type { Jobs } from './worker.ts';

export interface Engine { mode: 'page' | 'worker'; build: Jobs['build']; zip: Jobs['zip'] }

export async function createEngine(catalog: Tables): Promise<Engine> {
  try {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const open = new Map<number, PromiseWithResolvers<never>>(); let id = 0;
    const ask = (job: keyof Jobs) => (...args: unknown[]) => { const answer = Promise.withResolvers<never>(); open.set(++id, answer); worker.postMessage({ id, job, args }); return answer.promise; };
    worker.onmessage = ({ data }) => { const answer = open.get(data.id); open.delete(data.id); if (data.error) answer?.reject(new Error(data.error)); else answer?.resolve(data.out as never); };
    await new Promise((yes, no) => { worker.onerror = no; setTimeout(no, 15000); ask('hello')(catalog).then(yes, no); });
    worker.onerror = () => { for (const answer of open.values()) answer.reject(new Error('The builder stopped. Reload the page.')); open.clear(); };
    return { mode: 'worker', build: ask('build'), zip: ask('zip') };
  } catch { const { jobs } = await import('./worker.ts'); return { mode: 'page', ...jobs }; }
}
