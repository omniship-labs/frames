// The buttons under the backdrop. The backdrop is a sheet of stretched film: it lies
// flat, and tents up over each button that pushes against it from behind. This works out
// the shape the film takes and how light falls on it, as see-through black and white, so
// it goes over any colour.

/** How high the film stands, for a grid of w by h. `boxes` are { x, y, w, h, r, up }: `up` is 1 for a raised
    button, below 0 for one pressed in. `reach` is how far round a button the film is lifted, `soft` how round its edges are. */
export function sheet(w, h, boxes, reach = 9, soft = 2) {
  let z = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let flat = 1; let dent = 0; let low = 0;
    for (const b of boxes) {
      const r = Math.min(b.r, b.w / 2, b.h / 2); const dx = Math.abs(x + 0.5 - b.x - b.w / 2) - b.w / 2 + r; const dy = Math.abs(y + 0.5 - b.y - b.h / 2) - b.h / 2 + r;
      const off = Math.hypot(Math.max(0, dx), Math.max(0, dy)) + Math.min(0, Math.max(dx, dy)) - r; const t = off <= 0 ? 1 : Math.exp(-off / (b.up > 0 ? reach : reach / 2)); // stretched film falls away steeply, then slowly
      if (b.up > 0) flat *= 1 - t * b.up; else if (t > dent) { dent = t; low = b.up; }
    }
    z[y * w + x] = (1 - flat) * (1 - dent) + low * dent;
  }
  const n = Math.max(1, Math.round(soft)); // round off the edges: three passes of an average come close to a true blur
  for (let pass = 0; pass < 3; pass++) for (const [step, len, rows, next] of [[1, w, h, w], [w, h, w, 1]]) {
    const q = new Float32Array(w * h);
    for (let a = 0; a < rows; a++) { const at = a * next; let sum = 0; for (let k = -n; k <= n; k++) sum += z[at + Math.max(0, k) * step]; for (let k = 0; k < len; k++) { q[at + k * step] = sum / (2 * n + 1); sum += z[at + Math.min(len - 1, k + n + 1) * step] - z[at + Math.max(0, k - n) * step]; } }
    z = q;
  }
  return z;
}

const SUN = [-0.42, -0.62, 0.66]; const L = Math.hypot(...SUN); const [lx, ly, lz] = SUN.map((v) => v / L);
/** Light on that film, as RGBA pixels: white where it catches the light, black where it turns away. */
export function film(w, h, boxes, { gloss = 0.6, scale = 1 } = {}) {
  const z = sheet(w, h, boxes, 9 * scale, 1.2 * scale); const tall = 11 * scale; const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x; const nx = ((z[i - 1] - z[i + 1]) / 2) * tall; const ny = ((z[i - w] - z[i + w]) / 2) * tall; const n = Math.hypot(nx, ny, 1);
    const lit = (nx * lx + ny * ly + lz) / n - lz; const a = lit > 0 ? Math.min(0.85, (lit * 1.5 + 1.3 * Math.max(0, lit - 0.16)) * gloss) : Math.min(0.36, -lit * 0.52); const o = i * 4; if (lit > 0) out[o] = out[o + 1] = out[o + 2] = 255; out[o + 3] = a * 255;
  }
  return out;
}
