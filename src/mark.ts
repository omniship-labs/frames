// The maker's mark, pressed into the inside of the back: the ship from
// OmniShip's own logo, on its 100 x 100 grid. It only shows when the back is open.
import type { P2 } from './types.ts';

const SHIP: P2[][] = [[[19, 63], [81, 63], [72, 73], ...[0.2, 0.4, 0.6, 0.8].map((t): P2 => [72 * (1 - t) ** 2 + 100 * t * (1 - t) + 28 * t * t, 73 + 12 * t * (1 - t)]), [28, 73]], [[53, 26], [53, 61], [81, 61]], [[47, 35], [47, 61], [25, 61]]];

/** Its outlines around the middle, at most 26 mm wide, inside a w x h space. */
export function mark(w: number, h: number) {
  const k = Math.min(0.42, w / 64, h / 52); return SHIP.map((q) => q.map(([x, y]): P2 => [(x - 50) * k, (51 - y) * k]).reverse());
}
