// Runs the geometry in a worker so the page stays smooth, or on the page
// itself where workers aren't allowed.
export async function createEngine() {
  const inline = async () => { const { handle } = await import('./worker.js'); return { mode: 'page', ask: handle }; };
  if (typeof Worker === 'undefined') return inline();
  try {
    const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); const open = new Map(); let id = 0;
    w.onmessage = ({ data }) => { const o = open.get(data.id); open.delete(data.id); if (o) (data.error ? o.no(new Error(data.error)) : o.yes(data.out)); };
    const ask = (msg) => new Promise((yes, no) => { open.set(++id, { yes, no }); w.postMessage({ id, msg }); });
    await new Promise((yes, no) => { w.onerror = no; setTimeout(no, 15000); ask({ do: 'hello' }).then(yes, no); });
    w.onerror = () => { for (const o of open.values()) o.no(new Error('The builder stopped. Reload the page.')); open.clear(); };
    return { mode: 'worker', ask };
  } catch { return inline(); }
}
