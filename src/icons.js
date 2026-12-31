// Small flat drawings for the catalog, drawn from the same shapes that get
// carved, so a tile always matches the frame.
import { CORNER_ART, CREST_ART, SIDE_ART, circle, ellipse, outline, placeArt, moved, rect, remap } from './ornaments.js';
import { grain, GRAINS } from './grain.js';
import { moulding, MOULDINGS } from './mouldings.js';
const path = (q) => `M${q.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
const art = (list, box, flip) => `<svg viewBox="${box}" aria-hidden="true"><g transform="scale(1 ${flip})">${[0, 1, 2].flatMap((k) => list.filter((e) => (e.on || 0) === k)).map((e) => `<path d="${path(outline(e))}"/>${e.bite ? `<path d="${path(e.bite)}" style="fill:var(--panel);stroke:none"/>` : ''}`).join('')}</g></svg>`;
const L = (outer) => `<svg viewBox="-3 -3 54 46" aria-hidden="true"><path fill-rule="evenodd" d="${outer}M20 20H60V60H20Z"/></svg>`;
export const cornerIcon = {
  square: L('M0 0H60V60H0Z'), round: L('M0 60V16A16 16 0 0 1 16 0H60V60Z'), cut: L('M0 60V12L12 0H60V60Z'), scoop: L('M0 60V12A12 12 0 0 0 12 0H60V60Z'),
  deco: L('M0 60V12H6V6H12V0H60V60Z'), block: L('M3 60V26H-2V-2H26V3H60V60Z'), disc: L('M3 60V24A14.5 14.5 0 1 1 24 3H60V60Z'),
  clover: L('M4 60V23A8 8 0 0 1 2 10A8 8 0 1 1 10 2A8 8 0 0 1 23 4H60V60Z'), diamond: L('M3 60V18L-2 12L12 -2L18 3H60V60Z'),
};
export const ornamentIcon = Object.fromEntries(Object.entries(CORNER_ART).map(([k, f]) => [k, art(f(), '-14 -14 66 62', 1)]));
export const crestIcon = Object.fromEntries(Object.entries(CREST_ART).map(([k, f]) => [k, art(f(), '-44 -28 88 46', -1)]));
export const sideIcon = Object.fromEntries(Object.entries(SIDE_ART).map(([k, f]) => [k, art(f().map((e) => remap(e, ([x, y]) => [y, x])), '-14 -31 34 62', 1)]));
// The rail seen from its end: outside edge on the left, picture on the right.
export const profileIcon = Object.fromEntries(MOULDINGS.map((id) => { const q = moulding(id, 44, id === 'flat' ? 4 : 5.4); return [id, `<svg viewBox="0 0 56 40"><path d="${path([...q.map(([u, z]) => [6 + u, 8 + z * 1.15]), [50, 34], [6, 34]])}"/></svg>`]; }));
export const edgeIcon = {
  ...Object.fromEntries(GRAINS.map((g) => [g, `<svg viewBox="-28 -20 56 40"><path d="M-28 -11H28V11H-28Z"/><g style="fill:none;stroke:var(--panel)">${grain(g, 54, 9.4, 3).map((l) => `<path d="M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}" style="stroke-width:${(l[1][2] * 2).toFixed(2)}"/>`).join('')}</g></svg>`])),
  none: '<svg viewBox="0 0 56 40"><path d="M0 10H56V30H0Z"/></svg>', line: '<svg viewBox="0 0 56 40"><path d="M0 10H56V13H0ZM0 15H56V25H0ZM0 27H56V30H0Z"/></svg>',
  ridge: `<svg viewBox="0 0 56 40"><path d="M0 10H56V30H0Z"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<rect x="${x - 2}" y="14" width="4" height="12" rx="2" style="fill:var(--panel)"/>`).join('')}</svg>`,
  pearl: `<svg viewBox="0 0 56 40"><path d="M0 8H56V20H0Z"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<circle cx="${x}" cy="26.5" r="3.7"/>`).join('')}</svg>`,
  rope: `<svg viewBox="0 0 56 40"><path d="M0 8H56V20H0Z"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<ellipse cx="${x}" cy="26.5" rx="6" ry="2.7" transform="rotate(-48 ${x} 26.5)"/>`).join('')}</svg>`,
  leaf: `<svg viewBox="0 0 56 40"><path d="M0 8H56V16H0Z"/>${[5, 14.2, 23.4, 32.6, 41.8, 51].map((x) => `<path d="M${x} 32L${x + 3.6} 25L${x + 3.6} 18H${x - 3.6}L${x - 3.6} 25Z"/>`).join('')}</svg>`,
};
/** A flat picture of a whole frame, for lists. */
export function framePicture(r) {
  const k = 20 / r.rail; const w = r.w * k; const h = r.h * k; const c = r.cover * k; const W = w / 2 - c + 20; const H = h / 2 - c + 20; const s = Math.min(1, (W - 2) / 78, (H - 2) / 78); const round = r.shape !== 'rect'; const out = [round ? ellipse(W, H) : rect(-W, -H, W, H)];
  const X = [-1, 1, 1, -1]; const Y = [1, 1, -1, -1]; const bites = [];
  if (!round) r.corners.forEach((n, i) => {
    const x = X[i]; const y = Y[i]; const m = [x * (W - 10), y * (H - 10)]; const at = [x * W, y * H];
    if (n === 'block') out.push(rect(m[0] - 14, m[1] - 14, m[0] + 14, m[1] + 14)); if (n === 'disc') out.push(circle(...m, 15)); if (n === 'diamond') out.push([[m[0] + 15, m[1]], [m[0], m[1] + 15], [m[0] - 15, m[1]], [m[0], m[1] - 15]]);
    if (n === 'clover') out.push(circle(m[0] + x * 7, m[1] + y * 7, 7.5), circle(m[0] + x * 7, m[1] - y * 5, 7.5), circle(m[0] - x * 5, m[1] + y * 7, 7.5));
    if (n === 'scoop') bites.push(circle(...at, 11)); if (n === 'round' || n === 'cut') bites.push([[at[0] + x, at[1] + y], [at[0] - x * 11, at[1] + y], [at[0] + x, at[1] - y * 11]]); if (n === 'deco') bites.push(rect(at[0] - 9, at[1] - 9, at[0] + 9, at[1] + 9));
  });
  const bits = placeArt({ corners: r.ornaments, crest: r.crest, sides: r.sides, OX: W, OY: H, mid: 10, s, round }).flatMap((g) => g.list.map((e) => outline(e).map((q) => moved(g.move, q))));
  return `<svg viewBox="${-W - 9} ${-H - 24} ${2 * W + 18} ${2 * H + 32}" aria-hidden="true"><g transform="scale(1 -1)"><g fill="${r.frameColor}">${out.map((q) => `<path d="${path(q)}"/>`).join('')}</g><g style="fill:var(--wall)">${bites.map((q) => `<path d="${path(q)}"/>`).join('')}</g><path d="${path(round ? ellipse(w / 2 - c, h / 2 - c) : rect(-w / 2 + c, -h / 2 + c, w / 2 - c, h / 2 - c))}" fill="#8fb9c6"/><g fill="${r.frameColor}" stroke="#0006" stroke-width=".9">${bits.map((q) => `<path d="${path(q)}"/>`).join('')}</g></g></svg>`;
}
