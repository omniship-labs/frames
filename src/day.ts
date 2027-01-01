import { COLORS } from './catalog.ts';
import type { P3 } from './types.ts';
// The backdrop through the day. A plain function of the clock: hours in, colours and light out.
// One flat colour at a time: coral at dawn and dusk, blue by day, deep blue at night.
const HOURS = [0, 5, 6.2, 7, 8, 8.5, 12, 16, 16.5, 17.2, 18.3, 19.3, 20.6, 24];
// Each hour's colour, and what it is in dark mode.
const [BLUE, CORAL, NIGHT] = [['#93c6e6', '#2a6fa8'], ['#ef927b', '#bf4f3a'], ['#22325c', '#18245c']]; // the time of day's own
const COLOURS = [NIGHT, ['#2f3d6a', '#252d68'], ['#b5798a', '#86415a'], CORAL, ['#f2a692', '#bf4f3a'], BLUE, BLUE, BLUE, ['#f0a694', '#bf4f3a'], CORAL, CORAL, ['#8d6085', '#6b3a6c'], ['#2d3a6c', '#222b68'], NIGHT];
// Sunlight: its colour, how strong, and how much fills the shadows.
const LIGHT: [string, number, number][] = [['#b9c8ff', 1.9, 1.0], ['#c3cbff', 1.9, 1.0], ['#ffd2c4', 2.2, 1.05], ['#ffdcc2', 2.7, 1.1], ['#ffeeda', 2.9, 1.12], ['#fff6e6', 3.0, 1.15], ['#ffffff', 3.1, 1.15], ['#fff7e8', 3.0, 1.15], ['#ffeccb', 2.95, 1.12], ['#ffe2ae', 2.9, 1.1], ['#ffc9a6', 2.6, 1.05], ['#e6c4ff', 2.1, 1.0], ['#bfcaff', 1.9, 1.0], ['#b9c8ff', 1.9, 1.0]];
const INKS = ['#0b1220', '#ffffff', '#000000']; // the last always reads where the other two fall short

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); const gam = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const rgb = (h: string) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)) as P3;
const hex = (c: P3) => `#${c.map((v) => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')}`;
// Mixed in OKLab, so the way from blue to gold never turns muddy.
const lab = ([r, g, b]: P3): P3 => { const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const back = ([L, a, b]: P3): P3 => { const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3); return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
export const mix = (p: string, q: string, t: number) => { const [a, b] = [lab(rgb(p)), lab(rgb(q))]; return hex(back(a.map((v, i) => v + (b[i] - v) * t) as P3)); };
export const contrast = (p: string, q: string) => { const l = (h: string) => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const [a, b] = [l(p), l(q)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };

// Or one colour that stays, under light that suits it. The frame's shadow still follows the sun.
// The same colour, only as deep as white words need in dark mode, and pale ones a little stronger so they don't turn to mud.
export const deeper = (c: string) => { const [L, a, b] = lab(rgb(c)); const k = Math.max(1, Math.min(1.7, 0.1 / (Math.hypot(a, b) || 1))); for (let l = L; l > 0; l -= 0.005) { const v = hex(back([l, a * k, b * k])); if (contrast('#ffffff', v) >= 5.2) return v; } return '#000000'; };
// Anything in the catalog's colours that is for the backdrop, in the order the cycle goes through them.
let from: typeof COLORS; let list: { id: string; name: string; walls: string[]; at: number }[] = [];
const colors = () => {
  if (from !== COLORS) { from = COLORS; list = COLORS.filter((o) => o.part === 'backdrop').map(({ name, color, dark }) => { const c = color.toLowerCase(); return { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name, walls: [c, dark || deeper(c)], at: name === 'Coral' ? 9 : 6 }; }); }
  return list;
};
export const backdrops = () => [{ id: 'cycle', name: 'Color cycle' }, { id: 'time', name: 'Time of day' }, ...colors().map(({ id, name }) => ({ id, name })), { id: 'black', name: 'Pitch black' }];
const staying = (id: string) => (id === 'black' ? { walls: ['#000000', '#000000'], at: 6 } : colors().find((o) => o.id === id));

// The cycle starts from the time of day's colour, and passes over any too close to the frame's own.
/** How far apart two colours look. Under about 0.015 nobody can tell them apart. */
export const apart = (p: string, q: string) => { const [a, b] = [lab(rgb(p)), lab(rgb(q))]; return Math.hypot(...a.map((v, i) => v - b[i])); };
/** The colour after the one on show now, for a frame of this colour. */
export function next(wall: string, frame: string, dark = false) {
  const list = colors(); const all = list.map((o) => o.walls[dark ? 1 : 0]); const at = all.reduce((m, c, i) => (apart(c, wall) < apart(all[m], wall) ? i : m), 0);
  for (let k = 1; k < all.length; k++) { const i = (at + k) % all.length; if (!frame || apart(all[i], frame) > 0.12) return list[i].id; }
  return list[(at + 1) % all.length].id;
}

/** One moment of the backdrop: its colour, the words and shadow on it, and the light. */
export interface Day { wall: string; ink: string; cast: string; soft: number; fallen: string; high: number; rim: number; sun: string; power: number; fill: number; side: number }

/** The backdrop and its light at an hour of the day, 0 to 24. `dark` turns it down for dark mode.
 *  `was` is what this gave before, and `along` is how far the fade from it has come, 0 to 1. */
export function day(hour: number, dark = false, pick = 'time', was: Day | null = null, along = 1): Day {
  const stay = staying(pick);
  const h = ((hour % 24) + 24) % 24; const i = HOURS.findIndex((v, n) => h >= v && h < HOURS[n + 1]); const t = (h - HOURS[i]) / (HOURS[i + 1] - HOURS[i]); const fade = (a = 0, b: number) => (was && along < 1 ? a + (b - a) * along : b); const num = (n: 1 | 2) => (stay ? LIGHT[stay.at][n] : LIGHT[i][n] + (LIGHT[i + 1][n] - LIGHT[i][n]) * t);
  const n = dark ? 1 : 0; const to = stay ? stay.walls[n] : mix(COLOURS[i][n], COLOURS[i + 1][n], t); const tint = stay ? LIGHT[stay.at][0] : mix(LIGHT[i][0], LIGHT[i + 1][0], t); const wall = was && along < 1 ? mix(was.wall, to, along) : to;
  // Words on the backdrop are dark or white, whichever reads better.
  const ink = [INKS[1], INKS[0]].find((c) => contrast(c, wall) >= 4.5) || INKS[2];
  // The frame's shadow is only as dark as the sizes written next to it allow.
  const cast = mix(wall, '#000000', 0.55); const under = (a: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(wall.slice(i, i + 2), 16) * (1 - a) + parseInt(cast.slice(i, i + 2), 16) * a).toString(16).padStart(2, '0')).join('')}`;
  let soft = 0.34; while (soft > 0 && contrast(ink, under(soft)) < 4.5) soft -= 0.01;
  // It stretches out low in the morning and evening, and tucks in under the frame at noon.
  const high = Math.abs(Math.cos((h / 24) * 2 * Math.PI));
  // The sun comes in from the left in the morning and from the right in the evening.
  soft = Math.max(0, soft);
  const lit = contrast('#000000', wall) / 20 - 0.05; // how light the backdrop is, 0 to 1
  return { wall, ink, cast, soft, fallen: under(soft), high, rim: lit < 0.02 ? 1 : 0, sun: was && along < 1 ? mix(was.sun, tint, along) : tint, power: fade(was?.power, num(1) * (dark ? 0.82 : 1)), fill: fade(was?.fill, num(2) * (dark ? 0.8 : 1)), side: -Math.sin((h / 24) * 2 * Math.PI) };
}
export const clock = (d = new Date()) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
