// The maker's mark, pressed into the inside of the back: the OmniShip ship and
// mj_was_here. It only shows when the back is open. The words are drawn as
// strokes, so every line is wide enough to print on the first layer. Letters
// are 10 high without their stems.
import { circle, hullPoly } from './ornaments.js';

const arc = (x, y, a, b, from, to, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + a * Math.cos(t), y + b * Math.sin(t)]; });
const bowl = arc(3.8, 5, 3.8, 5, 0, 360, 16); const arch = [...arc(3.3, 6.7, 3.3, 3.3, 180, 0), [6.6, 0]];
const LETTERS = { // width, then strokes
  a: [7.6, bowl, [[7.6, 10], [7.6, 0]]], e: [7.6, [[0.2, 5], [7.4, 5], ...arc(3.8, 5, 3.8, 5, 5, 318, 14)]], h: [6.6, [[0, 16], [0, 0]], arch], j: [2.6, [[2.6, 10], ...arc(0, -2.4, 2.6, 2.8, 0, -100, 5)], [[2.6, 14.4], [2.6, 14.5]]],
  m: [12, [[0, 10], [0, 0]], [...arc(3, 7, 3, 3, 180, 0), [6, 0]], [...arc(9, 7, 3, 3, 180, 0), [12, 0]]], r: [4.6, [[0, 10], [0, 0]], arc(3.8, 6, 3.8, 4, 180, 78, 6)], s: [6.4, [...arc(3.2, 7.5, 3, 2.5, 35, 270, 9), ...arc(3.2, 2.5, 3.2, 2.5, 90, -145, 9)]],
  w: [11.6, [[0, 10], [2.9, 0], [5.8, 9], [8.7, 0], [11.6, 10]]], _: [7, [[0, -1.4], [7, -1.4]]],
};
const WORDS = 'mj_was_here'; const GAP = 4.6; const PEN = 1.15; // room between letters, and half a stroke
const WIDE = [...WORDS].reduce((x, c) => x + LETTERS[c][0] + GAP, -GAP);
// The ship from OmniShip's own mark: hull and two sails, on its 100 x 100 grid.
const SHIP = [[[19, 63], [81, 63], [72, 73], ...[0.2, 0.4, 0.6, 0.8].map((t) => [72 * (1 - t) ** 2 + 100 * t * (1 - t) + 28 * t * t, 73 + 12 * t * (1 - t)]), [28, 73]], [[53, 26], [53, 61], [81, 61]], [[47, 35], [47, 61], [25, 61]]];

const ship = (k, low) => SHIP.map((q) => q.map(([x, y]) => [(x - 50) * k, (low - y) * k]).reverse());

/** Outlines of the mark inside a w x h space around the middle. A small back has room for the ship alone. */
export function mark(w, h) {
  const k = Math.min(0.42, w / (WIDE + 2 * PEN), h / 66); if (k < 0.3) return ship(Math.min(0.3, w / 64, h / 52), 51.5); // finer words than a nozzle can leave open
  const out = ship(0.72 * k, 66.5); let x = -WIDE / 2; const y = -28;
  for (const c of WORDS) {
    const [step, ...strokes] = LETTERS[c];
    for (const s of strokes) for (let i = 1; i < s.length; i++) out.push(hullPoly([s[i - 1], s[i]].flatMap(([a, b]) => circle((x + a) * k, (y + b) * k, PEN * k, 10))));
    x += step + GAP;
  }
  return out;
}
