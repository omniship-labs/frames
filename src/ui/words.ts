// Sizes in words, and short questions about a frame.
import { cells } from '../catalog.ts';
import type { Recipe, Unit } from '../types.ts';

export const own = (r: Recipe) => r.holds === 'stand'; // only a stand, for a frame someone has
export const boxed = (r: Recipe) => r.holds === 'object';
export const round = (r: Recipe) => r.shape !== 'rect';
export const several = (r: Recipe) => r.many !== '1x1';
export const count = (r: Recipe) => cells(r).at.length;

export const n1 = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d);
export const len = (unit: Unit, mm: number) => (unit === 'in' ? `${n1(mm / 25.4, 2)} in` : `${n1(mm)} mm`);
export const pair = (unit: Unit, a: number, b: number) =>
  unit === 'in' ? `${n1(a / 25.4, 2)} × ${n1(b / 25.4, 2)} in` : `${n1(a)} × ${n1(b)} mm`;
/** The size of a detail, closer than `len`. */
export const fine = (unit: Unit, ...mm: number[]) =>
  unit === 'in'
    ? `${mm.map((v) => n1(v / 25.4, v < 25.4 ? 3 : 2)).join(' × ')} in`
    : `${mm.map((v) => n1(v, v < 10 ? 2 : 1)).join(' × ')} mm`;
