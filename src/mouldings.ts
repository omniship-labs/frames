// The shape of the rail, seen from its end. The shapes are in catalog/moldings.json,
// drawn for this app from the usual kinds of picture-frame moulding.
//
// Each one is a list of [t, v]: t runs across the rail from the outside edge
// (0) to the picture (1), v says how far the surface lies behind the highest
// point (0 is the front, 1 the deepest). A `thin` one stays nearly flat.

import { PROFILES } from './catalog.ts';
import type { P2 } from './types.ts';

const { min } = Math;
/** The moulding in mm: a list of [u, z], and how deep it is. */
export function moulding(id: string, rail: number, relief: number) {
  const { line, thin } = PROFILES.find((o) => o.id === id)!;
  const deep = thin ? min(1.2, rail * 0.05) : min(12, rail * 0.34 * (relief / 4));
  const pts = line.map(([t, v]): P2 => [t * rail, v * deep]); const top = min(...pts.map((p) => p[1]));
  return pts.map(([u, z]: P2) => [u, z - top]);
}
/** Height of the surface at u, between the points. */
export function heightAt(pts: P2[], u: number) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) { const [u0, a] = pts[i - 1]; const [u1, b] = pts[i]; if (u <= u1) return a + ((b - a) * (u - u0)) / (u1 - u0); }
  return pts.at(-1)![1];
}
