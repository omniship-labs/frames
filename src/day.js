// The wall through the day. A plain function of the clock: hours in, colours and light out.
// Each row: hour, wall, the darker bars the window throws on it, sunlight, how strong, how much fills the shadows.
const HOURS = [
  [0, '#22325c', '#141f40', '#b9c8ff', 1.9, 1.0],
  [5, '#33406f', '#212c52', '#c3cbff', 1.9, 1.0],
  [6.2, '#8d79ab', '#69588c', '#ffd2c4', 2.2, 1.05],
  [7, '#f4b7a0', '#d98f82', '#ffdcc2', 2.7, 1.1],
  [8.6, '#a8d4ea', '#7db2d1', '#fff6e6', 3.0, 1.15],
  [12, '#93c6e6', '#6aa3c9', '#ffffff', 3.1, 1.15],
  [15.4, '#9acbdd', '#72a8c0', '#fff7e8', 3.0, 1.15],
  [17, '#f5c47c', '#dc9c58', '#ffe2ae', 2.9, 1.1],
  [18.2, '#ef927b', '#cd6b62', '#ffc9a6', 2.6, 1.05],
  [19.2, '#6b5294', '#4d3a74', '#e6c4ff', 2.1, 1.0],
  [20.6, '#2d3a6c', '#1b264c', '#bfcaff', 1.9, 1.0],
  [24, '#22325c', '#141f40', '#b9c8ff', 1.9, 1.0],
];
const INKS = ['#0b1220', '#ffffff', '#000000']; // the last always reads where the other two fall short

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const rgb = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
const hex = (c) => `#${c.map((v) => Math.round(gam(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')}`;
// Mixed in OKLab, so the way from blue to gold never turns muddy.
const lab = ([r, g, b]) => { const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]; };
const back = ([L, a, b]) => { const [l, m, s] = [L + 0.3963377774 * a + 0.2158037573 * b, L - 0.1055613458 * a - 0.0638541728 * b, L - 0.0894841775 * a - 1.291485548 * b].map((v) => v ** 3); return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]; };
export const mix = (p, q, t) => { const [a, b] = [lab(rgb(p)), lab(rgb(q))]; return hex(back(a.map((v, i) => v + (b[i] - v) * t))); };
export const contrast = (p, q) => { const l = (h) => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const [a, b] = [l(p), l(q)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05); };

// Lights out: the same colour, turned down.
const dim = (c) => { const [L, a, b] = lab(rgb(c)); return hex(back([L * 0.5 + 0.05, a * 0.85, b * 0.85])); };

/** The wall and its light at an hour of the day, 0 to 24. `dark` turns the wall down for dark mode. */
export function day(hour, dark = false) {
  const h = ((hour % 24) + 24) % 24; const i = HOURS.findIndex((r, k) => h >= r[0] && h < HOURS[k + 1]?.[0]); const [p, q] = [HOURS[i], HOURS[i + 1]]; const t = (h - p[0]) / (q[0] - p[0]); const num = (k) => p[k] + (q[k] - p[k]) * t;
  const [wall, shade] = [1, 2].map((k) => mix(p[k], q[k], t)).map(dark ? dim : (c) => c);
  // Words on the wall are dark or white, whichever reads better.
  const ink = [INKS[1], INKS[0]].find((c) => contrast(c, wall) >= 4.5) || INKS[2];
  // The bars are only as dark as the words crossing them allow.
  let bars = 0.75; while (bars > 0 && contrast(ink, mix(wall, shade, bars)) < 4.5) bars -= 0.05; bars = Math.max(0, bars);
  // The sun comes in from the left in the morning and from the right in the evening.
  return { wall, shade, ink, bars, sun: mix(p[3], q[3], t), power: num(4) * (dark ? 0.82 : 1), fill: num(5) * (dark ? 0.8 : 1), side: -Math.sin((h / 24) * 2 * Math.PI) };
}
export const clock = (d = new Date()) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
