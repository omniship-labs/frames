// Small flat drawings for the catalog, drawn from the same shapes that get
// carved, so a tile always matches the frame.
import { CORNER_ART, CREST_ART, circle, rect } from './ornaments.js';
const path = (q) => `M${q.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
const art = (list, box, flip) => `<svg viewBox="${box}" aria-hidden="true"><g transform="scale(1 ${flip})">${list.map((q) => `<path d="${path(q.poly || q)}"/>${q.bite ? `<path d="${path(q.bite)}" style="fill:var(--panel);stroke:none"/>` : ''}`).join('')}</g></svg>`;
const L = (outer) => `<svg viewBox="-3 -3 54 46" aria-hidden="true"><path fill-rule="evenodd" d="${outer}M20 20H60V60H20Z"/></svg>`;
export const cornerIcon = {
  square: L('M0 0H60V60H0Z'), round: L('M0 60V16A16 16 0 0 1 16 0H60V60Z'), cut: L('M0 60V12L12 0H60V60Z'), scoop: L('M0 60V12A12 12 0 0 0 12 0H60V60Z'),
  deco: L('M0 60V12H6V6H12V0H60V60Z'), block: L('M3 60V26H-2V-2H26V3H60V60Z'), disc: L('M3 60V24A14.5 14.5 0 1 1 24 3H60V60Z'),
  clover: L('M4 60V23A8 8 0 0 1 2 10A8 8 0 1 1 10 2A8 8 0 0 1 23 4H60V60Z'), diamond: L('M3 60V18L-2 12L12 -2L18 3H60V60Z'),
};
export const ornamentIcon = Object.fromEntries(Object.entries(CORNER_ART).map(([k, f]) => [k, art(f(), '-13 -13 54 48', 1)]));
export const crestIcon = Object.fromEntries(Object.entries(CREST_ART).map(([k, f]) => [k, art(f(), '-40 -29 80 48', -1)]));
export const profileIcon = {
  flat: '<svg viewBox="0 0 56 40"><path d="M6 8H50V32H6Z"/></svg>', bevel: '<svg viewBox="0 0 56 40"><path d="M6 32V20L18 8H44L50 14V32Z"/></svg>',
  round: '<svg viewBox="0 0 56 40"><path d="M6 32V22Q8 8 24 8H44Q50 9 50 14V32Z"/></svg>', step: '<svg viewBox="0 0 56 40"><path d="M6 32V26L11 21V18L17 12V8H44V12L50 17V32Z"/></svg>',
};
export const edgeIcon = {
  none: '<svg viewBox="0 0 56 40"><path d="M0 12H56V28H0Z"/></svg>', line: '<svg viewBox="0 0 56 40"><path d="M0 12H56V19H0ZM0 21H56V28H0Z"/></svg>',
  ridge: `<svg viewBox="0 0 56 40">${[0, 7, 14, 21, 28, 35, 42, 49].map((x) => `<path d="M${x} 12h6v16h-6z"/>`).join('')}</svg>`,
  dot: `<svg viewBox="0 0 56 40"><path d="M0 12H56V28H0Z"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<circle cx="${x}" cy="20" r="2.2" style="fill:var(--panel)"/>`).join('')}</svg>`,
};
/** A flat picture of a whole frame, for lists. */
export function framePicture(r) {
  const k = 20 / r.rail; const w = r.w * k; const h = r.h * k; const c = r.cover * k; const W = w / 2 - c + 20; const H = h / 2 - c + 20; const s = Math.min(1, (W - 2) / 41); const out = [rect(-W, -H, W, H)];
  const X = [-1, 1, 1, -1]; const Y = [-1, -1, 1, 1]; const bits = []; const bites = [];
  r.corners.forEach((n, i) => {
    const x = X[i]; const y = Y[i]; const m = [x * (W - 10), y * (H - 10)]; const at = [x * W, y * H];
    if (n === 'block') out.push(rect(m[0] - 14, m[1] - 14, m[0] + 14, m[1] + 14)); if (n === 'disc') out.push(circle(...m, 15)); if (n === 'diamond') out.push([[m[0] + 15, m[1]], [m[0], m[1] + 15], [m[0] - 15, m[1]], [m[0], m[1] - 15]]);
    if (n === 'clover') out.push(circle(m[0] + x * 7, m[1] + y * 7, 7.5), circle(m[0] + x * 7, m[1] - y * 5, 7.5), circle(m[0] - x * 5, m[1] + y * 7, 7.5));
    if (n === 'scoop') bites.push(circle(...at, 11)); if (n === 'round' || n === 'cut') bites.push([[at[0] + x, at[1] + y], [at[0] - x * 11, at[1] + y], [at[0] + x, at[1] - y * 11]]); if (n === 'deco') bites.push(rect(at[0] - 9, at[1] - 9, at[0] + 9, at[1] + 9));
    if (CORNER_ART[r.ornaments[i]]) bits.push(...CORNER_ART[r.ornaments[i]]().map((q) => q.map(([u, v]) => [m[0] - x * u * s, m[1] - y * v * s])));
  });
  if (CREST_ART[r.crest]) bits.push(...CREST_ART[r.crest]().map((q) => (q.poly || q).map(([x, y]) => [x * s, -H + 10 - y * s])));
  return `<svg viewBox="${-W - 8} ${-H - 22} ${2 * W + 16} ${2 * H + 30}" aria-hidden="true"><g fill="${r.frameColor}">${out.map((q) => `<path d="${path(q)}"/>`).join('')}</g><g style="fill:var(--wall)">${bites.map((q) => `<path d="${path(q)}"/>`).join('')}</g><g fill="${r.frameColor}" stroke="#0005" stroke-width="1.4">${bits.map((q) => `<path d="${path(q)}"/>`).join('')}</g><path d="${path(rect(-w / 2 + c, -h / 2 + c, w / 2 - c, h / 2 - c))}" fill="#8fb9c6"/></svg>`;
}
