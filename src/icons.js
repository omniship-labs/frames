// Small flat drawings for the catalog, drawn from the same shapes that get
// carved, so a tile always matches the frame.
import { CORNER_ART, CREST_ART, SIDE_ART, circle, edgeArt, outline, placeArt, moved, rect, remap } from './ornaments.js';
import { outlineOf } from './shapes.js';
import { grain, GRAINS } from './grain.js';
import { cells } from './catalog.js';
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
// A piece of the edge: a flower with a scroll on either side, over the rail.
export const rimIcon = { none: '<svg viewBox="0 0 56 40" aria-hidden="true"><path d="M0 14H56V34H0Z"/></svg>', scrolls: (() => { const list = edgeArt('scrolls', { OX: 57.4, OY: 99, s: 1 }).find((g) => g.where === 'top').list; return art(list, '-50 -19 100 34', -1).replace('<g ', '<path d="M-60 1H60V22H-60Z"/><g '); })() };
// The rail seen from its end: outside edge on the left, picture on the right.
export const profileIcon = Object.fromEntries(MOULDINGS.map((id) => { const q = moulding(id, 44, id === 'flat' ? 4 : 5.4); return [id, `<svg viewBox="0 0 56 40"><path d="${path([...q.map(([u, z]) => [6 + u, 8 + z * 1.15]), [50, 34], [6, 34]])}"/></svg>`]; }));
export const edgeIcon = {
  ...Object.fromEntries(GRAINS.map((g) => [g, `<svg viewBox="-28 -20 56 40"><path d="M-28 -11H28V11H-28Z"/><g style="fill:none;stroke:var(--panel)">${grain(g, 54, 9.4, 3).map((l) => `<path d="M${l.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}" style="stroke-width:${(l[1][2] * 2).toFixed(2)}"/>`).join('')}</g></svg>`])),
  none: '<svg viewBox="0 0 56 40"><path d="M0 10H56V30H0Z"/></svg>', line: '<svg viewBox="0 0 56 40"><path d="M0 10H56V13H0ZM0 15H56V25H0ZM0 27H56V30H0Z"/></svg>',
  ridge: `<svg viewBox="0 0 56 40"><path d="M0 10H56V30H0Z"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<rect x="${x - 2}" y="14" width="4" height="12" rx="2" style="fill:var(--panel)"/>`).join('')}</svg>`,
  pearl: `<svg viewBox="0 0 56 40"><path d="M0 8H56V20H0Z"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<circle cx="${x}" cy="26.5" r="3.7"/>`).join('')}</svg>`,
  rope: `<svg viewBox="0 0 56 40"><path d="M0 8H56V20H0Z"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<ellipse cx="${x}" cy="26.5" rx="6" ry="2.7" transform="rotate(-48 ${x} 26.5)"/>`).join('')}</svg>`,
  egg: `<svg viewBox="0 0 56 40"><path d="M0 6H56V13H0Z"/>${[5, 20.3, 35.7, 51].map((x, i) => `<ellipse cx="${x}" cy="24" rx="4.4" ry="8"/>${i < 3 ? `<path d="M${x + 5.9} 16h3.6l-1.8 16Z"/>` : ''}`).join('')}</svg>`,
  scroll: '<svg viewBox="0 0 56 40"><path d="M0 20C5 6 9 6 14 20S23 34 28 20S37 6 42 20S51 34 56 20" style="fill:none;stroke:var(--soft);stroke-width:3"/><circle cx="7" cy="19" r="3"/><circle cx="21" cy="21" r="3"/><circle cx="35" cy="19" r="3"/><circle cx="49" cy="21" r="3"/></svg>',
  duo: `<svg viewBox="0 0 56 40"><path d="M0 15H56V24H0Z"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<ellipse cx="${x}" cy="9.5" rx="5.4" ry="2.5" transform="rotate(-48 ${x} 9.5)"/><circle cx="${x}" cy="30" r="3.5"/>`).join('')}</svg>`,
  vine: `<svg viewBox="0 0 56 40"><path d="M0 3H56V7H0ZM0 25H56V29H0Z"/><path d="M1 23C3 9 13 9 14 16S6 21 8 16M15 9C17 23 27 23 28 16S20 11 22 16M29 23C31 9 41 9 42 16S34 21 36 16M43 9C45 23 55 23 56 16S48 11 50 16" style="fill:none;stroke:var(--soft);stroke-width:2.6"/>${[4, 12, 20, 28, 36, 44, 52].map((x) => `<circle cx="${x}" cy="34.6" r="3"/>`).join('')}</svg>`,
  leaf: `<svg viewBox="0 0 56 40"><path d="M0 8H56V16H0Z"/>${[5, 14.2, 23.4, 32.6, 41.8, 51].map((x) => `<path d="M${x} 32L${x + 3.6} 25L${x + 3.6} 18H${x - 3.6}L${x - 3.6} 25Z"/>`).join('')}</svg>`,
};
// The back of the top edge, for each way to hang.
const top = (holes, more = '') => `<svg viewBox="0 0 56 46" aria-hidden="true"><path fill-rule="evenodd" d="M2 6H54V44H44V24H12V44H2Z${holes}"/>${more}</svg>`;
export const hookIcon = {
  keyhole: top('M25.6 10.4a2.4 2.4 0 0 1 4.8 0v3a4 4 0 1 1-4.8 0Z'), sawtooth: top('M16 20V12l3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3v8Z'),
  cord: top('M12 12h4v6h-4ZM18 12h4v6h-4ZM34 12h4v6h-4ZM40 12h4v6h-4Z', '<path d="M17 15L28 1L39 15" style="fill:none;stroke:currentColor;stroke-width:1.8"/>'),
  strips: top('M3.6 14h6.8v1.6H3.6ZM3.6 34h6.8v1.6H3.6ZM45.6 14h6.8v1.6h-6.8ZM45.6 34h6.8v1.6h-6.8Z'), bar: top('M13 9H43V20H13Z', '<path d="M15 11H41L39.5 17.5H16.5Z"/>'),
};
// What is in a shadow box.
const box = (d, more = '') => `<svg viewBox="0 0 56 46" aria-hidden="true"><path fill-rule="evenodd" d="M7 3H49V43H7ZM11 7V39H45V7Z${d}"/>${more}</svg>`; const dots = [17, 24.5, 32, 39.5].flatMap((x) => [14, 23, 32].map((y) => `M${x - 1.6} ${y}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0Z`)).join('');
export const insideIcon = { plain: box(''), holes: box(dots), pegs: box('M17 12h4v8h2.5v0a4.5 4.5 0 1 1-9 0v0H17ZM35 12h4v8h2.5v0a4.5 4.5 0 1 1-9 0v0H35Z'), shelf: box('M11 23H45V26H11ZM16 14h9v9h-9ZM30 30h9v9h-9Z') };
// Each stand from the side, holding a frame.
const side = (d) => `<svg viewBox="0 0 56 46" aria-hidden="true"><path d="${d}"/><path d="M14.4 35.5L21 3.5l3.6.8L18 36.2Z" style="opacity:.45"/></svg>`;
const lip = 'M8 41V38L10.6 31.5H13L12.2 36L19.6 37.6';
export const footIcon = {
  wedge: side(`${lip}L23.4 16H26L46 38.5V41Z`), step: side(`M5 41V38H9L10.6 31.5H13L12.2 36L19.6 37.6L23.4 16H26.5V22H33V28H39.5V34H46V41Z`), block: side('M5 41V35L9.5 29.5H13.2L12.2 36L19.6 37.6L21.8 26H28L35 33V41Z'),
  open: `<svg viewBox="0 0 56 46" aria-hidden="true"><path fill-rule="evenodd" d="${lip}L23.4 16H26L46 38.5V41ZM25.2 22.5L23 36.5H38Z"/><path d="M14.4 35.5L21 3.5l3.6.8L18 36.2Z" style="opacity:.45"/></svg>`,
  scroll: side('M10 41A5.4 5.4 0 1 1 10.6 32L11 31.5H13L12.2 36L19.6 37.6L23 17.5A2.6 2.6 0 1 1 26.5 18.5C27 30 31 36.5 37.5 38A5.6 5.6 0 1 1 43 41ZM10 36.8a1.2 1.2 0 1 0-1.6-1.4M43 36.8a1.4 1.4 0 1 0-1.8-1.6'),
  easel: `<svg viewBox="0 0 56 46" aria-hidden="true"><path fill-rule="evenodd" d="${lip}L25.4 5H28L46 38.5V41ZM27 11L25.2 21.5H32.6ZM24.6 25L22.6 37.4H41.2L34.4 25Z"/><path d="M14.4 35.5L20.6 5.5l3.6.8L18 36.2Z" style="opacity:.45"/></svg>`,
};
/** A flat picture of a whole frame, for lists. */
export function framePicture(r) {
  const k = 20 / r.rail; const m = r.mat ? r.mat + r.cover - 1.8 : 0; const set = cells(r); const w = (set.w + 2 * m) * k; const h = (set.h + 2 * m) * k; const c = r.cover * k; const W = w / 2 - c + 20; const H = h / 2 - c + 20; const s = Math.min(1, (W - 2) / 78, (H - 2) / 78); const f = outlineOf(r.shape, set.w * k, set.h * k, m * k); const round = !!f && r.shape !== 'hexagon'; const line = (g, a, b) => (f ? f.poly(g, 128) : rect(-a, -b, a, b)); const out = [line(20 - c, W, H)]; const low = f ? f.ext(20 - c).b : H; const straight = r.shape === 'arch' ? (f.spring + low) / 2 : 0;
  const X = [-1, 1, 1, -1]; const Y = [1, 1, -1, -1]; const bites = []; const wide = f ? f.ext(20 - c).x : W;
  if (!f) r.corners.forEach((n, i) => {
    const x = X[i]; const y = Y[i]; const mid = [x * (W - 10), y * (H - 10)]; const at = [x * W, y * H];
    if (n === 'block') out.push(rect(mid[0] - 14, mid[1] - 14, mid[0] + 14, mid[1] + 14)); if (n === 'disc') out.push(circle(...mid, 15)); if (n === 'diamond') out.push([[mid[0] + 15, mid[1]], [mid[0], mid[1] + 15], [mid[0] - 15, mid[1]], [mid[0], mid[1] - 15]]);
    if (n === 'clover') out.push(circle(mid[0] + x * 7, mid[1] + y * 7, 7.5), circle(mid[0] + x * 7, mid[1] - y * 5, 7.5), circle(mid[0] - x * 5, mid[1] + y * 7, 7.5));
    if (n === 'scoop') bites.push(circle(...at, 11)); if (n === 'round' || n === 'cut') bites.push([[at[0] + x, at[1] + y], [at[0] - x * 11, at[1] + y], [at[0] + x, at[1] - y * 11]]); if (n === 'deco') bites.push(rect(at[0] - 9, at[1] - 9, at[0] + 9, at[1] + 9));
  });
  const ex = f ? f.ext(20 - c) : { x: W, t: H }; const bits = [...placeArt({ corners: f ? [] : r.ornaments, crest: r.shape === 'heart' ? 'none' : r.crest, sides: ['heart', 'hexagon'].includes(r.shape) ? 'none' : r.sides, OX: f ? f.ext(20 - c).x : W, OY: f ? f.ext(20 - c).t : H, mid: 10, s: straight ? Math.min(s, 0.7) : s, round, bow: f?.bow, sideY: straight ? f.spring - straight : 0 }), ...(r.rim === 'none' ? [] : edgeArt(r.rim, { OX: ex.x, OY: ex.t, s: Math.min(0.62, s), f, G: 20 - c }))].flatMap((g) => g.list.map((e) => outline(e).map((q) => moved(g.move, q))));
  // A hint of the finish: beads as dots, grain as broken lines, a moulded rail as a plain line.
  const ring = (q, wide, dash = '', cap = 'butt') => `<path d="${path(line(20 - c - q, W - q, H - q))}" style="fill:none;stroke:#000;stroke-opacity:.34;stroke-width:${wide};stroke-dasharray:${dash || 'none'};stroke-linecap:${cap}"/>`;
  const hint = { pearl: ring(17, 3, '0 4.4', 'round'), duo: ring(17, 3, '0 4.4', 'round') + ring(3, 2.4, '3.4 1.6'), rope: ring(17, 3, '3.4 1.6'), leaf: ring(14, 4, '2 3.2'), egg: ring(12, 6, '0 9', 'round'), scroll: ring(11, 3, '6 3'), vine: ring(17.4, 2.6, '0 3.8', 'round') + ring(4.4, 0.8) + ring(8, 4.4, '4.4 1.8') + ring(12, 0.8), key: ring(10, 6, '5 3') }[r.edge] || (['oak', 'walnut', 'pine', 'barn'].includes(r.edge) ? ring(5, 1.4, '21 4 9 3') + ring(10, 1.4, '13 5 30 3') + ring(15, 1.4, '26 3 8 5') : ['flat', 'bevel'].includes(r.profile) ? '' : ring(6, 1.4) + ring(16, 2));
  return `<svg viewBox="${-wide - 9} ${-H - 24} ${2 * wide + 18} ${H + low + 32}" aria-hidden="true"><g transform="scale(1 -1)"><g fill="${r.frameColor}">${out.map((q) => `<path d="${path(q)}"/>`).join('')}</g><g style="fill:var(--backdrop)">${bites.map((q) => `<path d="${path(q)}"/>`).join('')}</g>${hint}<path d="${path(line(-c, w / 2 - c, h / 2 - c))}" fill="${m ? r.matColor : '#8fb9c6'}"/>${m ? `<path d="${(f ? path(line(-(m + 1.8) * k)) : set.at.map(([x, y]) => path(rect((x - r.w / 2 + 1.8) * k, (y - r.h / 2 + 1.8) * k, (x + r.w / 2 - 1.8) * k, (y + r.h / 2 - 1.8) * k))).join(''))}" fill="#8fb9c6"/>` : ''}<g fill="${r.frameColor}" stroke="#0006" stroke-width=".9">${bits.map((q) => `<path d="${path(q)}"/>`).join('')}</g></g></svg>`;
}
