// The shape of the rail, seen from its end. Drawn for this app from the usual
// kinds of picture-frame moulding.
//
// Each one is a list of [t, v]: t runs across the rail from the outside edge
// (0) to the picture (1), v says how far the surface lies behind the highest
// point (0 is the front, 1 the deepest).

import type { P2 } from './types.ts';

const { sin, sqrt, PI, min, max } = Math;
const curve = (t0: number, t1: number, f: (s: number) => number, n = 8) => Array.from({ length: n + 1 }, (_, i): P2 => { const s = i / n; return [t0 + (t1 - t0) * s, f(s)]; });
const bead = (t0: number, t1: number, base: number, up: number, n = 6) => curve(t0, t1, (s: number) => base - up * sqrt(max(0, 1 - (2 * s - 1) ** 2)), n);

const SHAPES: Record<string, () => P2[]> = {
  flat: () => [[0, 1], [0.05, 0], [0.95, 0], [1, 1]],
  bevel: () => [[0, 0.12], [0.05, 0], [0.26, 0], [0.31, 0.05], [0.97, 0.9], [1, 1]],
  round: () => curve(0, 1, (s: number) => 0.92 * (1 - sqrt(max(0, 1 - (2 * s - 1) ** 2))), 16),
  step: () => [[0, 0.72], [0.02, 0.66], [0.1, 0.66], [0.13, 0.33], [0.24, 0.33], [0.27, 0], [0.55, 0], [0.58, 0.33], [0.7, 0.33], [0.73, 0.66], [0.85, 0.66], [0.88, 0.95], [0.98, 0.95], [1, 1]],
  scoop: () => [[0, 0.16], ...curve(0.02, 0.17, (s: number) => 0.1 * (1 - sin(PI * s)), 6), [0.185, 0.14], ...curve(0.2, 0.83, (s: number) => 0.16 + 0.78 * sin((PI / 2) * s), 10), ...bead(0.85, 0.99, 0.97, 0.2), [1, 1]],
  ogee: () => [[0, 0.1], [0.03, 0], [0.13, 0], [0.14, 0.09], ...curve(0.16, 0.83, (s: number) => 0.09 + 0.82 * (s - sin(2 * PI * s) / (2 * PI)), 14), ...bead(0.85, 0.99, 0.95, 0.2), [1, 1]],
  swan: () => [...curve(0, 0.66, (s: number) => 0.78 * (1 - sin((PI / 2) * s)) ** 1.25, 12), ...curve(0.69, 0.84, (s: number) => 0.02 + 0.2 * s * s, 4), [0.86, 0.42], ...bead(0.87, 0.985, 0.5, 0.17), [1, 0.6]],
  palace: () => [[0, 0.62], [0.02, 0.55], [0.07, 0.55], [0.08, 0.5], ...curve(0.09, 0.25, (s: number) => 0.5 - 0.4 * (1 - sqrt(max(0, 1 - s * s))), 6), [0.265, 0.12], ...bead(0.28, 0.56, 0.16, 0.16, 10), [0.57, 0.24], ...curve(0.59, 0.83, (s: number) => 0.26 + 0.62 * sin((PI / 2) * s), 8), ...bead(0.85, 0.99, 0.94, 0.22), [1, 1]],
  panel: () => [[0, 0.35], [0.03, 0.08], [0.06, 0], [0.17, 0], [0.2, 0.1], [0.24, 0.6], [0.72, 0.6], [0.76, 0.36], [0.8, 0.28], [0.9, 0.28], [0.95, 0.5], [1, 0.85]],
  band: () => [[0, 0.62], ...curve(0.02, 0.19, (s: number) => 0.56 * (1 - s) ** 1.6, 7), [0.205, 0], [0.225, 0.36], [0.6, 0.36], [0.62, 0.02], [0.65, 0], ...curve(0.67, 0.83, (s: number) => 0.06 + 0.7 * sin((PI / 2) * s), 8), ...bead(0.85, 0.99, 0.9, 0.18), [1, 1]],
  reverse: () => [[0, 1], [0.04, 0.92], ...curve(0.06, 0.68, (s: number) => 0.9 - 0.74 * sin((PI / 2) * s), 10), ...bead(0.7, 0.9, 0.18, 0.18, 8), [0.93, 0.24], [1, 0.5]],
};

/** The moulding in mm: a list of [u, z], and how deep it is. */
export function moulding(id: string, rail: number, relief: number) {
  const deep = id === 'flat' ? min(1.2, rail * 0.05) : min(12, rail * 0.34 * (relief / 4));
  const pts = SHAPES[id]().map(([t, v]): P2 => [t * rail, v * deep]); const top = min(...pts.map((p) => p[1]));
  return pts.map(([u, z]: P2) => [u, z - top]);
}
/** Height of the surface at u, between the points. */
export function heightAt(pts: P2[], u: number) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) { const [u0, a] = pts[i - 1]; const [u1, b] = pts[i]; if (u <= u1) return a + ((b - a) * (u - u0)) / (u1 - u0); }
  return pts.at(-1)![1];
}
export const MOULDINGS = Object.keys(SHAPES);
