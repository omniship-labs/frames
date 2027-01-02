// The shape of the rail, seen from its end. The shapes are in catalog/moldings.json,
// drawn for this app from the usual kinds of picture-frame moulding.
//
// Each one is a list of [t, v]: t runs across the rail from the outside edge
// (0) to the picture (1), v says how far the surface lies behind the highest
// point (0 is the front, 1 the deepest). A `thin` one stays nearly flat.

import { PROFILES } from './catalog.ts';
import type { P2, Recipe } from './types.ts';

const { min } = Math;
/** The moulding in mm: a list of [u, z], and how deep it is. */
export function moulding(id: string, rail: number, relief: number, own: Pick<Recipe, 'line' | 'soft'> = { line: [], soft: false }) {
  const { line, thin = false } = id === 'own' ? { line: own.soft ? rounded(own.line) : own.line } : PROFILES.find((o) => o.id === id)!;
  const deep = thin ? min(1.2, rail * 0.05) : min(12, rail * 0.34 * (relief / 4));
  const pts = line.map(([t, v]): P2 => [t * rail, v * deep]); const top = min(...pts.map((p) => p[1]));
  return pts.map(([u, z]: P2) => [u, z - top]);
}
/** A soft curve through the points that never swings past them. */
export function rounded(q: P2[]): P2[] {
  const n = q.length; if (n < 3) return q; const slope = q.slice(1).map(([t, v], i) => (v - q[i][1]) / (t - q[i][0]));
  const at = q.map((_, i) => { const [a, b] = [slope[i - 1] ?? slope[0], slope[i] ?? slope[n - 2]]; return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return q.flatMap(([t, v], i) => { if (i === n - 1) return [[t, v]] as P2[]; const [t1, v1] = q[i + 1]; const d = t1 - t; const k = Math.max(1, Math.min(8, Math.round(d * 40))); return Array.from({ length: k }, (_, j): P2 => { const s = j / k; const m = 1 - s; return [t + d * s, v * (1 + 2 * s) * m * m + at[i] * d * s * m * m + v1 * s * s * (3 - 2 * s) - at[i + 1] * d * s * s * m]; }); });
}
/** The same line with as few points as it takes to stay within `by` of it. */
export function fewer(q: P2[], by: number): P2[] {
  if (q.length < 3) return q; const [a, b] = [q[0], q.at(-1)!]; let far = 0; let at = 0;
  q.forEach(([t, v], i) => { const e = Math.abs(v - (a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0] || 1))); if (e > far) { far = e; at = i; } });
  return far <= by ? [a, b] : [...fewer(q.slice(0, at + 1), by).slice(0, -1), ...fewer(q.slice(at), by)];
}
/** Height of the surface at u, between the points. */
export function heightAt(pts: P2[], u: number) {
  if (u <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) { const [u0, a] = pts[i - 1]; const [u1, b] = pts[i]; if (u <= u1) return a + ((b - a) * (u - u0)) / (u1 - u0); }
  return pts.at(-1)![1];
}
