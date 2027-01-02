import type { Engine } from '../engine.ts';
import type { Ornament } from '../types.ts';

const MOST = 960; // finer than this a picture has more than a relief can keep

/** A picture's pixels, in the browser only. */
async function pixelsOf(file: File) {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    const [a, b] = [img.naturalWidth || 600, img.naturalHeight || 600];
    const k = Math.min(1, MOST / Math.max(a, b));
    const [w, h] = [a, b].map((v) => Math.max(1, Math.round(v * k)));
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const pen = canvas.getContext('2d')!;
    pen.drawImage(img, 0, 0, w, h);
    return { w, h, data: pen.getImageData(0, 0, w, h).data };
  } catch {
    throw new Error("That picture can't be opened. Try a PNG or JPG.");
  } finally {
    URL.revokeObjectURL(img.src);
  }
}

/** Reads what someone picked: a picture, or a shape from an STL or OBJ file. */
export const readAny = async (engine: Engine, file: File, use: 'shape' | 'pattern'): Promise<Ornament> =>
  /^image\//.test(file.type) || /\.(png|jpe?g|webp|svg|gif|heic)$/i.test(file.name)
    ? engine.picture(file.name, await pixelsOf(file), use)
    : engine.read(file.name, await file.arrayBuffer());
