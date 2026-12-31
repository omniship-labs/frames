// The backdrop through the day. A plain function of the clock: hours in, colours and light out.
// Colours at each hour: backdrop, its edges, and the pool of light behind the frame.
const HOURS = [0, 5, 6.2, 7, 9, 12, 15.4, 17, 18.2, 19.2, 20.6, 24];
const SETS = {
  paper: [['#2a2f34', '#1b1f23', '#444b52'], ['#3a3c42', '#292b30', '#5a5a60'], ['#98857b', '#7b6a62', '#c9ab9b'], ['#e6cdbf', '#d2ae9b', '#f8e9df'], ['#e8e1d3', '#cfc4ad', '#f8f4ea'], ['#dde4db', '#b9c6b7', '#f3f7f0'], ['#e6e0cd', '#cbbf9f', '#f8f4e4'], ['#ecd3ac', '#d4ab75', '#fbecd0'], ['#dba991', '#bb7f67', '#f3cfb9'], ['#6d5a62', '#4d3e47', '#94767a'], ['#353a40', '#23272c', '#50575f']],
  sky: [['#1a2350', '#0f1636', '#33417f'], ['#2b2f66', '#1c2049', '#5a4a86'], ['#8f7dba', '#625a98', '#f2b5a0'], ['#cdb6da', '#a093cd', '#ffdcb8'], ['#b8d8f1', '#88b7e0', '#fff4dc'], ['#a3d2f5', '#6fb1e6', '#f0f9ff'], ['#b0d5ed', '#83b7dc', '#fff2d2'], ['#f3cda0', '#cda6b6', '#fff0bc'], ['#ec9c8a', '#a8749f', '#ffd293'], ['#7a5a9c', '#473a78', '#d98a8c'], ['#2c3470', '#1a2150', '#544a8e']],
  pop: [['#16254f', '#0e1938', '#25407f'], ['#1d3a72', '#142a56', '#2f58a0'], ['#c587a0', '#a86585', '#f0b4bd'], ['#f7b6b2', '#ee8f97', '#ffdcd2'], ['#9bdcc6', '#62c2a9', '#d6f5e6'], ['#5cc7bd', '#2fa9a4', '#b4ece2'], ['#f6cf4f', '#e8b125', '#ffeb9f'], ['#f8a9c4', '#ec7fa8', '#ffd5dd'], ['#bb93ee', '#9669d8', '#e8cbfa'], ['#4a55c4', '#333c9e', '#7b7fe4'], ['#1f3b8f', '#152a6b', '#3a5bb8']],
}; for (const l of Object.values(SETS)) l.push(l[0]);
// Sunlight: its colour, how strong, and how much fills the shadows.
const LIGHT = [['#b9c8ff', 1.9, 1.0], ['#c3cbff', 1.9, 1.0], ['#ffd2c4', 2.2, 1.05], ['#ffdcc2', 2.7, 1.1], ['#fff6e6', 3.0, 1.15], ['#ffffff', 3.1, 1.15], ['#fff7e8', 3.0, 1.15], ['#ffe2ae', 2.9, 1.1], ['#ffc9a6', 2.6, 1.05], ['#e6c4ff', 2.1, 1.0], ['#bfcaff', 1.9, 1.0], ['#b9c8ff', 1.9, 1.0]];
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
const dim = (c) => { const [L, a, b] = lab(rgb(c)); return hex(back([L * 0.2 + 0.14, a * 0.72, b * 0.72])); };

/** The backdrop and its light at an hour of the day, 0 to 24. `dark` turns it down for dark mode. */
export function day(hour, dark = false, set = 'sky') {
  const h = ((hour % 24) + 24) % 24; const i = HOURS.findIndex((v, n) => h >= v && h < HOURS[n + 1]); const t = (h - HOURS[i]) / (HOURS[i + 1] - HOURS[i]); const num = (n) => LIGHT[i][n] + (LIGHT[i + 1][n] - LIGHT[i][n]) * t;
  const [wall, shade, pool] = [0, 1, 2].map((n) => mix(SETS[set][i][n], SETS[set][i + 1][n], t)).map(dark ? dim : (c) => c);
  // Words on the backdrop are dark or white, whichever reads better.
  const ink = [INKS[1], INKS[0]].find((c) => contrast(c, wall) >= 4.5) || INKS[2];
  // The frame's shadow is only as dark as the sizes written next to it allow.
  const cast = mix(shade, '#000000', 0.45); const under = (a) => `#${[1, 3, 5].map((i) => Math.round(parseInt(wall.slice(i, i + 2), 16) * (1 - a) + parseInt(cast.slice(i, i + 2), 16) * a).toString(16).padStart(2, '0')).join('')}`;
  let soft = 0.34; while (soft > 0 && contrast(ink, under(soft)) < 4.5) soft -= 0.01;
  // A pool of light behind the frame, and a little less of it at the edges, as far as the words allow.
  const upTo = (c, most) => { let t = most; while (t > 0 && contrast(ink, mix(wall, c, t)) < 4.5) t -= 0.02; return mix(wall, c, Math.max(0, t)); }; const [glow, edge] = [upTo(pool, 1), upTo(shade, 0.8)];
  // It stretches out low in the morning and evening, and tucks in under the frame at noon.
  const high = Math.abs(Math.cos((h / 24) * 2 * Math.PI));
  // The sun comes in from the left in the morning and from the right in the evening.
  soft = Math.max(0, soft);
  return { wall, shade, glow, edge, ink, cast, soft, fallen: under(soft), high, sun: mix(LIGHT[i][0], LIGHT[i + 1][0], t), power: num(1) * (dark ? 0.82 : 1), fill: num(2) * (dark ? 0.8 : 1), side: -Math.sin((h / 24) * 2 * Math.PI) };
}
export const clock = (d = new Date()) => d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
