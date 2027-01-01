import type { Engine } from '../engine.ts';
import type { Format, Recipe, Unit } from '../types.ts';
import { n1, own } from './words.ts';

// Inside a Claude page a download goes through the page's host. Anywhere else the browser saves it.
type Downloads = { save: (file: { filename: string; data: Uint8Array }) => Promise<unknown> };
const claude = (window as { claude?: { use?: (what: 'downloads') => Promise<Downloads | null> } }).claude;
const host = claude?.use?.('downloads').catch(() => null);

/** Builds the zip for a frame and saves it. */
export async function download(engine: Engine, r: Recipe, unit: Unit, format: Format) {
  const size = unit === 'in' ? `${n1(r.w / 25.4, 2)}x${n1(r.h / 25.4, 2)}in` : `${n1(r.w)}x${n1(r.h)}mm`;
  const filename = `${own(r) ? 'stand' : 'frame'}-${size}-${format}.zip`;
  const data = await engine.zip(r, format);
  if (host) {
    const files = await Promise.race([
      host,
      new Promise<null>((done) => {
        setTimeout(done, 8000, null);
      }),
    ]);
    if (!files) throw new Error("Downloads aren't available in this view. Open the page in a browser.");
    await files.save({ filename, data });
  } else {
    const href = URL.createObjectURL(new Blob([data], { type: 'application/zip' }));
    Object.assign(document.createElement('a'), { href, download: filename }).click();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
  }
}
