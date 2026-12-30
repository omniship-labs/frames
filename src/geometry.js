// Turns a recipe into solid parts. Runs in the browser and in Node (tests).
//
// Axes, looking at the frame from the front: x runs LEFT, y up, z away from
// the viewer (that is what a right-handed space looks like from this side).
// The front face is at z = 0 and the wall side at z = depth. All numbers are
// millimetres.
//
// Everything is shaped to print without supports: the frame prints face down,
// so every surface that faces the bed is flat on it, slopes at 45 degrees or
// steeper, or is a short bridge.

import { clean, FITS } from './catalog.js';
import { circle, hullPoly, rect, placeArt } from './ornaments.js';

const PIC_GAP = 0.5; // space around the picture, each side
const SHELF = 2.6; // how far the back panel reaches past the picture
const PANEL = 3.2; // space the back panel takes
const BEV = 1.6; // the 45 degree edge that holds the panel in
const LIP = 3.2; // thinnest front lip
const HOOK = 1.6; // how far each latch sticks out
const LATCH = 44; // length of the latch springs
const PAD = 16; // width of the finger tabs
const BED_EDGE = 4; // rim of the print bed kept for a 3 mm brim
const CARVE = 1.3; // how deep the groove around an ornament goes
const KNOB = 6.5; // how far a jigsaw tab reaches

const at = (poly, z) => poly.map(([x, y]) => [x, y, z]);

/** Inset of a profile (list of [z, inset]) at height z. */
const insetAt = (pts, z) => {
  for (let i = 1; i < pts.length; i++) {
    const [z0, a] = pts[i - 1]; const [z1, b] = pts[i];
    if (z <= z1) return a + ((b - a) * (z - z0)) / (z1 - z0);
  }
  return 0;
};

/** Sizes that follow from a recipe, before anything is built. */
export function plan(input) {
  const recipe = clean(input);
  const seen = ([a, b, c, e]) => [b, a, e, c]; // recipes name corners as seen from the front
  const p = { ...recipe, corners: seen(recipe.corners), ornaments: seen(recipe.ornaments) };
  const notes = [];
  const gap = FITS.find((f) => f.id === p.fit).gap;
  const usable = p.bed - 2 * BED_EDGE;
  const W = p.w / 2; const H = p.h / 2;
  const pocket = p.pane + p.thick + p.room + 0.3;
  let rail = p.rail;
  let d;
  // Jigsaw tabs need some width, so widen a thin rail until they fit.
  for (;; rail += 0.5) {
    const OX = W - p.cover + rail; const OY = H - p.cover + rail;
    const lobes = p.corners.map((c) => (LOBED.includes(c) ? lobeReach(rail) : 0));
    const solid = rail - p.cover - PIC_GAP; // rail width beside the picture
    const free = solid - SHELF; // rail width beside the back panel
    const s = Math.min(1.5, Math.max(0.8, rail / 20), (OX - 2) / 41); // ornament scale
    const art = placeArt({ corners: p.ornaments, crest: p.crest, OX, OY, mid: rail / 2, s });
    // how far anything sticks out past each edge: left, right, bottom, top
    const over = [Math.max(lobes[0], lobes[3]), Math.max(lobes[1], lobes[2]), Math.max(lobes[2], lobes[3]), Math.max(lobes[0], lobes[1])];
    for (const { poly } of art) for (const [x, y] of poly) { over[0] = Math.max(over[0], -OX - x); over[1] = Math.max(over[1], x - OX); over[2] = Math.max(over[2], -OY - y); over[3] = Math.max(over[3], y - OY); }
    const split = 2 * OX + over[0] + over[1] > usable || 2 * OY + over[2] + over[3] > usable;
    let lip = LIP + p.extra;
    if (split) lip = Math.max(lip, 5 - pocket);
    const zc = lip + pocket; const D = zc + PANEL;
    const outer = outerProfile(p.profile, rail, D);
    const inner = innerProfile(p.profile);
    const knob = Math.min(9, free - 3.4); // width of a jigsaw tab's head
    d = { recipe, p, gap, usable, W, H, OX, OY, lobes, over, art, s, split, lip, zc, D, outer, inner, solid, free, knob, rail, pocket };
    if (!split || knob >= 6 || rail > 60) break;
  }
  if (rail > p.rail) notes.push(`The rail is ${rail} mm wide here, so the jigsaw tabs have room.`);
  d.CW = W + PIC_GAP + SHELF; d.CH = H + PIC_GAP + SHELF;

  // Where to cut, keeping clear of corners, carvings, hanging slots and cable.
  const busyX = []; const busyY = []; const { OX, OY, art } = d;
  const reach = [0, 1, 2, 3].map(() => [rail + 10, rail + 10]);
  for (const { poly, where } of art) {
    const xs = poly.map((q) => q[0]); const ys = poly.map((q) => q[1]);
    if (where === 'top') busyX.push([Math.min(...xs) - 9, Math.max(...xs) + 9]);
    else { reach[where][0] = Math.max(reach[where][0], OX - Math.min(...xs.map(Math.abs)) + 9); reach[where][1] = Math.max(reach[where][1], OY - Math.min(...ys.map(Math.abs)) + 9); }
  }
  busyX.push([-1e3, -OX + Math.max(reach[0][0], reach[3][0])], [OX - Math.max(reach[1][0], reach[2][0]), 1e3]);
  busyY.push([-1e3, -OY + Math.max(reach[2][1], reach[3][1], LATCH + 8)], [OY - Math.max(reach[0][1], reach[1][1]), 1e3]);
  d.hang = [];
  d.slot = Math.min(7, d.free - 5.6); // height of the hanging slot
  if (p.stand !== 'lean') {
    if (d.slot < 4.5) notes.push('The rail is too narrow for a hanging slot. Make it wider, or lean the frame.');
    else { d.hang = 2 * OX > 230 ? [-0.5 * OX, 0.5 * OX] : [0]; for (const x of d.hang) busyX.push([x - 18, x + 18]); }
  }
  d.cableAt = p.cable && d.pocket >= 3 ? 0 : null;
  if (d.cableAt !== null) busyX.push([-17, 17]);
  const x = cuts(OX, d.over[0], d.over[1], usable, busyX); const y = cuts(OY, d.over[2], d.over[3], usable, busyY);
  d.cutsX = x.at; d.cutsY = y.at;
  if (!x.ok || !y.ok) notes.push('Some pieces are bigger than your print bed. Pick a bigger bed or a plainer frame.');
  d.fits = x.ok && y.ok;
  d.notes = notes;
  return d;
}

/** Fewest cuts that keep every piece on the bed and miss the busy spots. */
function cuts(O, lo, hi, usable, busy) {
  if (2 * O + lo + hi <= usable) return { ok: true, at: [] };
  const blocked = (v) => busy.some(([a, b]) => v > a && v < b);
  const min = Math.ceil((2 * O + lo + hi) / usable);
  for (let n = min; n < min + 4; n++) {
    const list = [];
    for (let i = 1; i < n; i++) {
      const want = -O + (2 * O * i) / n; let best = null;
      for (let k = 0; k <= 2 * O; k++) { const v = [want + k, want - k].find((q) => Math.abs(q) < O && !blocked(q)); if (v !== undefined) { best = v; break; } }
      if (best !== null) list.push(best);
    }
    const ends = [-O - lo, ...list, O + hi];
    if (list.length === n - 1 && ends.every((v, i) => !i || (v - ends[i - 1] > 24 && v - ends[i - 1] + KNOB <= usable))) return { ok: true, at: list };
  }
  return { ok: false, at: Array.from({ length: min - 1 }, (_, i) => -O + (2 * O * (i + 1)) / min) };
}

const LOBED = ['block', 'disc', 'clover', 'diamond'];
const lobeReach = (rail) => Math.max(5, rail * 0.27);

function outerProfile(id, rail, D) {
  const k = rail / 20;
  if (id === 'bevel') { const b = Math.min(5 * Math.min(k, 1.5), D - 1.5); return [[0, b], [b, 0], [D, 0]]; }
  if (id === 'round') {
    const r = Math.min(9 * Math.min(k, 1.4), (D - 1) / 0.708); const out = [];
    for (let i = 0; i <= 6; i++) { const a = Math.PI / 4 + (i / 6) * (Math.PI / 4); out.push([r * (Math.SQRT1_2 - Math.cos(a)), r * (1 - Math.sin(a))]); }
    out[6][1] = 0; out.push([D, 0]); return out;
  }
  if (id === 'step') {
    const f = Math.min(Math.min(k, 1.5), (D - 0.8) / 6.3);
    return [[0, 4.5], [1, 4.5], [3, 2.5], [3.8, 2.5], [6.3, 0]].map(([z, i]) => [z * f, i * f]).concat([[D, 0]]);
  }
  return [[0, 0.5], [0.5, 0], [D, 0]];
}
function innerProfile(id) {
  if (id === 'bevel') return [[0, 2], [2, 0]];
  if (id === 'round') return [[0, 1.5], [1, 0.6], [1.8, 0.2], [2.4, 0]];
  if (id === 'step') return [[0, 1.8], [0.8, 1.8], [2.6, 0]];
  return [[0, 0.4], [0.4, 0]];
}

export function build(M, input) {
  const { Manifold, CrossSection } = M;
  const d = plan(input);
  const { p, gap, W, H, OX, OY, zc, D, CW, CH, rail, free, solid } = d;
  const bin = [];
  const t = (m) => { bin.push(m); return m; };
  const hull = (pts) => t(Manifold.hull(pts));
  const union = (list) => t(Manifold.union(list));
  const box = (x0, y0, z0, x1, y1, z1) => t(t(Manifold.cube([x1 - x0, y1 - y0, z1 - z0])).translate([x0, y0, z0]));
  const prism = (poly, z0, z1) => {
    const cs = t(new CrossSection([poly], 'Positive'));
    return t(t(cs.extrude(z1 - z0)).translate([0, 0, z0]));
  };
  const grow = (poly, by) => {
    if (Math.abs(by) < 1e-6) return poly;
    return t(t(new CrossSection([poly], 'Positive')).offset(by, 'Miter', 4)).toPolygons()[0];
  };
  // A convex outline whose edge follows a profile: sign -1 insets, +1 grows.
  const loft = (poly, pts, sign) => {
    const list = [];
    for (let i = 1; i < pts.length; i++) {
      const a = grow(poly, sign * pts[i - 1][1]); const b = grow(poly, sign * pts[i][1]);
      list.push(hull([...at(a, pts[i - 1][0]), ...at(b, pts[i][0])]));
    }
    return list.length > 1 ? union(list) : list[0];
  };
  const parts = [];

  try {
    // --- the frame, as one piece ---------------------------------------------
    const SX = [-1, 1, 1, -1]; const SY = [1, 1, -1, -1]; // tl, tr, br, bl
    const bite = Math.max(2, free - 2); // how much a corner can lose
    const base = [];
    for (const i of [3, 2, 1, 0]) { // counter-clockwise from bottom left
      const x = SX[i] * OX; const y = SY[i] * OY; const kind = p.corners[i];
      if (kind === 'round') {
        const r = Math.min(rail * 0.9, bite * 1.5); const cx = x - SX[i] * r; const cy = y - SY[i] * r;
        const from = { 3: Math.PI, 2: 1.5 * Math.PI, 1: 0, 0: 0.5 * Math.PI }[i];
        for (let k = 0; k <= 12; k++) { const a = from + (k / 12) * (Math.PI / 2); base.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      } else if (kind === 'cut') {
        const c = bite; const onX = [x - SX[i] * c, y]; const onY = [x, y - SY[i] * c];
        base.push(...(SX[i] === SY[i] ? [onY, onX] : [onX, onY]));
      } else base.push([x, y]);
    }
    // bottom left and top right meet their edges in the other order
    const add = []; const cut = [];
    [0, 1, 2, 3].forEach((i) => {
      const x = SX[i] * OX; const y = SY[i] * OY; const mx = x - (SX[i] * rail) / 2; const my = y - (SY[i] * rail) / 2;
      const e = d.lobes[i];
      const put = (dx, dy) => [mx + SX[i] * dx, my + SY[i] * dy];
      switch (p.corners[i]) {
        case 'block': { const a = rail / 2 + e * 0.8; add.push(rect(mx - a, my - a, mx + a, my + a)); break; }
        case 'disc': add.push(circle(mx, my, rail / 2 + e * 0.95, 64)); break;
        case 'diamond': { const a = rail / 2 + e; add.push([[mx + a, my], [mx, my + a], [mx - a, my], [mx, my - a]]); break; }
        case 'clover': {
          const r = rail * 0.36; const o = rail / 2 + e - r;
          add.push(circle(...put(o, o), r, 48), circle(...put(o, -rail * 0.24), r, 48), circle(...put(-rail * 0.24, o), r, 48)); break;
        }
        case 'scoop': cut.push(circle(x, y, bite, 64)); break;
        case 'deco': {
          const a = Math.max(2.4, Math.min(free - 4.2, 11)); const b = a / 2;
          cut.push(rect(x - a, y - b, x + a, y + b), rect(x - b, y - a, x + b, y + a)); break;
        }
        default:
      }
    });
    let frame = loft(base, d.outer, -1);
    if (add.length) frame = union([frame, ...add.map((a) => loft(a, d.outer, -1))]);
    const voids = cut.map((c) => loft(c, [[-1, d.outer[0][1]], ...d.outer, [D + 1, 0]], 1));
    const open = rect(-W + p.cover, -H + p.cover, W - p.cover, H - p.cover);
    voids.push(loft(open, [[-1, d.inner[0][1]], ...d.inner, [D + 1, 0]], 1));
    voids.push(box(-W - PIC_GAP, -H - PIC_GAP, d.lip, W + PIC_GAP, H + PIC_GAP, D + 1));

    // The channel the back slides into: open at the bottom edge, and narrower
    // at the wall side so the panel can't fall out.
    const channel = (c, y0, z0, z1) => { // c: clearance taken off
      const wide = rect(-CW + c, y0, CW - c, CH - c); const slim = rect(-CW + c + BEV, y0, CW - c - BEV, CH - c - BEV);
      return union([
        hull([...at(wide, z0), ...at(wide, zc + 0.8)]),
        hull([...at(wide, zc + 0.8), ...at(slim, zc + 0.8 + BEV)]),
        hull([...at(slim, zc + 0.8 + BEV), ...at(slim, z1)]),
      ]);
    };
    voids.push(channel(0, -OY - 40, zc, D + 1));

    // Where each latch hook clicks home.
    const yb = -OY + 0.3; const hookY = yb + 7;
    for (const k of [-1, 1]) {
      const a = k * (CW - 3); const b = k * (CW + HOOK + 0.35);
      voids.push(box(Math.min(a, b), hookY - 0.25, zc, Math.max(a, b), hookY + 5.6, D + 1));
    }

    // Hanging: a slot at the back of the top rail that hooks over a nail or
    // screw head. The undercut slopes, so it needs no support.
    if (d.hang.length) {
      const y0 = CH + 1.6; const y1 = y0 + d.slot;
      const side = [[y0, D + 1], [y1, D + 1], [y1, D - 1.2], [y1 + 2.4, D - 3.6], [y1 + 2.4, D - 4.4], [y0, D - 4.4]];
      for (const x of d.hang) {
        const a = side.map(([y, z]) => [x - 7, y, z]); const b = side.map(([y, z]) => [x + 7, y, z]);
        voids.push(hull([a[0], a[1], a[2], [x - 7, y0, D - 1.2], b[0], b[1], b[2], [x + 7, y0, D - 1.2]]));
        voids.push(hull([[x - 7, y0, D - 1.2], a[2], a[3], a[4], a[5], [x + 7, y0, D - 1.2], b[2], b[3], b[4], b[5]]));
      }
    }

    // A way out for a cable, under the back panel at the bottom.
    if (d.cableAt !== null) voids.push(box(d.cableAt - 6.5, -OY - 20, zc - Math.min(8, d.pocket), d.cableAt + 6.5, -H + 2, zc + 0.5));

    voids.push(...pattern());

    function pattern() {
      const a = d.outer[0][1]; const b = rail - d.inner[0][1]; // flat part of the face
      const u = (a + b) / 2; const half = (b - a) / 2 - 1.2;
      if (p.edge === 'none' || half < 1.2) return [];
      if (p.edge === 'line') {
        const c = (g) => rect(-OX + u - g, -OY + u - g, OX - u + g, OY - u + g);
        const out = hull([...at(c(1.02), -0.02), ...at(c(0.2), 0.8)]); const inn = hull([...at(c(-1.02), -0.02), ...at(c(-0.2), 0.8)]);
        return [t(out.subtract(inn))];
      }
      const list = []; const step = p.edge === 'dot' ? 6 : 5;
      const run = (len, place) => {
        const n = Math.max(1, Math.floor((len - 4) / step));
        for (let k = 0; k <= n; k++) place(-(n * step) / 2 + k * step);
      };
      const mark = (x, y, up) => {
        if (p.edge === 'dot') return hull([...at(circle(x, y, 1.62, 14), -0.02), ...at(circle(x, y, 0.4, 14), 1.2)]);
        const g = (q) => (up ? rect(x - half, y - q, x + half, y + q) : rect(x - q, y - half, x + q, y + half));
        return hull([...at(g(1.12), -0.02), ...at(g(0.1), 1)]);
      };
            run(2 * (OX - rail), (x) => list.push(mark(x, OY - u, false), mark(x, -OY + u, false)));
      run(2 * (OY - rail), (y) => list.push(mark(OX - u, y, true), mark(-OX + u, y, true)));
      return list;
    }

    frame = t(frame.subtract(union(voids)));

    // Carve the ornaments: a 45 degree groove around each shape, and a small
    // slope on the shape itself. The tops stay level with the face, so the
    // frame still prints flat on the bed.
    if (d.art.length) {
      // Not quite 45 degrees, so these never lie exactly on a frame edge.
      const deep = Math.min(CARVE, d.lip - 1.2); const b = 0.7; const g0 = deep * 0.93; const z0 = b * 1.08;
      const groove = d.art.map(({ poly, bite }) => {
        const g = loft(poly, [[-1, g0], [0, g0], [deep, 0]], 1);
        return bite ? t(g.subtract(loft(bite, [[-2, g0 + b], [0, g0 + b], [deep, b]], -1))) : g;
      });
      const raised = d.art.map(({ poly, bite }) => {
        const r = loft(poly, [[0, b], [z0, 0], [d.lip, 0]], -1);
        return bite ? t(r.subtract(loft(bite, [[-1, b], [0, b], [z0, 0], [d.lip + 1, 0]], 1))) : r;
      });
      frame = union([t(frame.subtract(union(groove))), ...raised]);
      // carvings may hang over the picture, never into its pocket
      frame = t(frame.subtract(box(-W - PIC_GAP, -H - PIC_GAP, d.lip, W + PIC_GAP, H + PIC_GAP, D + 1)));
    }

    // --- jigsaw cuts ----------------------------------------------------------
    // A cut is a straight line with a round tab wherever it crosses material.
    // The tab goes all the way through, so pieces drop together from behind.
    const knobAt = (c, v, up, w, grown) => { // tab pointing to the + side
      const r = w / 2 + grown; const n = w * 0.3 + grown; const mid = KNOB - w / 2;
      const put = (poly) => poly.map(([a, q]) => (up ? [v - q, c + a] : [c + a, v + q]));
      return union([prism(put(circle(mid, 0, r, 36)), -1, D + 2), prism(put(rect(-1, -n, mid, n)), -1, D + 2)]);
    };
    const jigsaw = (list, cutsAt, up, knobs, w, slack) => {
      let rest = list; const out = []; const n = up ? [0, 1, 0] : [1, 0, 0]; const back = n.map((v) => -v);
      for (const c of cutsAt) {
        const male = union(knobs.map((v) => knobAt(c, v, up, w, 0))); const female = union(knobs.map((v) => knobAt(c, v, up, w, slack)));
        const next = [];
        for (const m of rest) {
          const lo = t(m.trimByPlane(back, -(c - slack / 2))); const hi = t(t(m.trimByPlane(n, c + slack / 2)).subtract(female));
          if (!lo.isEmpty()) out.push(t(union([lo, t(male.intersect(m))]))); if (!hi.isEmpty()) next.push(hi);
        }
        rest = next;
      }
      return out.concat(rest);
    };
    const apart = (list) => list.flatMap((m) => m.decompose().map(t)).filter((m) => m.volume() > 1);
    let pieces = [frame];
    if (d.split) {
      const slack = gap * 0.6;
      pieces = jigsaw(pieces, d.cutsX, false, [CH + free / 2, -OY + solid / 2], d.knob, slack);
      pieces = jigsaw(pieces, d.cutsY, true, [CW + free / 2, -CW - free / 2], d.knob, slack);
      const mid2 = (m) => { const b = m.boundingBox(); return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2]; };
      pieces = apart(pieces).map((m) => [m, mid2(m)]).sort((a, b) => (Math.abs(b[1][1] - a[1][1]) > 30 ? b[1][1] - a[1][1] : b[1][0] - a[1][0])).map((x) => x[0]);
    }
    const clear = 14 + (p.ornaments.some((o) => o !== 'none') || p.crest !== 'none' ? 32 * d.s : 0); // room inside an uncut frame for small parts
    const hole = [p.w - 2 * p.cover - clear, p.h - 2 * p.cover - clear];
    pieces.forEach((m, i) => parts.push({ id: pieces.length > 1 ? `frame-${i + 1}` : 'frame', name: pieces.length > 1 ? `Frame piece ${i + 1} of ${pieces.length}` : 'Frame', kind: 'frame', solid: m, flip: null, hole: pieces.length > 1 ? null : hole }));

    // --- the back ------------------------------------------------------------
    const top = D - 0.2; const xe = CW - gap;
    const blank = channel(gap, yb, zc, top);
    let back = blank;
    const adds = []; const cuts = [];
    for (const k of [-1, 1]) {
      const m = (poly) => (k > 0 ? poly : poly.map(([x, y]) => [-x, y]).reverse());
      const spring = [xe - 5, xe - 2.4]; const root = yb + LATCH; const pad = yb + 18;
      cuts.push(prism(m(rect(xe - PAD - 2.6, yb - 1, xe + 1, root)), zc - 1, D + 1));
      const tongue = union([
        prism(m(rect(xe - PAD, yb, xe + 1, pad)), zc - 1, D + 1),
        prism(m(rect(spring[0], pad - 1, spring[1], root + 1)), zc - 1, D + 1),
        prism(m([[spring[0] - 2.2, root + 0.5], [spring[0] + 0.1, root - 2.4], [spring[1] - 0.1, root - 2.4], [spring[1] + 2.2, root + 0.5]]), zc - 1, D + 1),
        prism(m([[spring[0] - 2.2, pad - 0.5], [spring[1] + 2.2, pad - 0.5], [spring[1] - 0.1, pad + 2.2], [spring[0] + 0.1, pad + 2.2]]), zc - 1, D + 1),
      ]);
      adds.push(t(tongue.intersect(blank)));
      const hook = prism(m([[xe - 2, hookY], [xe + HOOK, hookY], [xe + HOOK, hookY + 1.6], [xe - 0.4, hookY + 5], [xe - 2, hookY + 5]]), zc, D);
      adds.push(t(hook.intersect(channel(gap - HOOK, yb, zc, top))));
      cuts.push(null); // finger hole goes in after the tab is added
    }
    back = union([t(back.subtract(union(cuts.filter(Boolean)))), ...adds]);
    const holes = [];
    for (const k of [-1, 1]) {
      const cx = k * (xe - PAD / 2 - 0.6);
      holes.push(hull([...at(circle(cx, yb + 7.5, 4.6, 32), zc - 1), ...at(circle(cx, yb + 10.5, 4.6, 32), zc - 1), ...at(circle(cx, yb + 7.5, 4.6, 32), D + 1), ...at(circle(cx, yb + 10.5, 4.6, 32), D + 1)]));
    }
    // Big backs are jigsaw pieces too.
    const PW = 2 * xe; const PH = CH - gap - yb; const room = d.usable - KNOB - HOOK;
    const px = PW + 2 * HOOK <= d.usable ? 1 : Math.ceil(PW / room); const py = PH <= d.usable ? 1 : Math.ceil(PH / room);
    const pcx = Array.from({ length: px - 1 }, (_, i) => -xe + (PW * (i + 1)) / px);
    const pcy = Array.from({ length: py - 1 }, (_, i) => yb + (PH * (i + 1)) / py);
    if (p.light) {
      const R = 7.5; const pitch = R * 2 + 4; let row = 0;
      for (let y = -H + 12; y <= H - 11; y += pitch * 0.866, row++) for (let x = -Math.floor(W / pitch) * pitch + (row % 2 ? pitch / 2 : 0); x <= W - 11; x += pitch) {
        if (x < -W + 11 || (y < yb + LATCH + R + 6 && Math.abs(x) > xe - PAD - R - 8) || y - R < -H + 4) continue;
        if (pcx.some((c) => Math.abs(c - x) < R + 13) || pcy.some((c) => Math.abs(c - y) < R + 13)) continue;
        holes.push(prism(circle(x, y, R, 6).map(([a, b]) => [x + (b - y), y + (a - x)]).reverse(), zc - 1, D + 1));
      }
    }
    back = t(back.subtract(union(holes)));
    let backs = [back];
    if (pcx.length || pcy.length) {
      const spots = (lo, len, n) => { // tabs centred on each strip, never on a crossing
        const out = []; const h = len / n; const k = Math.max(1, Math.round(h / 90));
        for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) out.push(lo + h * (i + (j + 0.5) / k)); return out;
      };
      backs = jigsaw(backs, pcy, true, spots(-xe, PW, px), 9, gap * 0.6);
      backs = apart(jigsaw(backs, pcx, false, spots(yb, PH, py), 9, gap * 0.6));
    }
    backs.forEach((m, i) => parts.push({ id: backs.length > 1 ? `back-${i + 1}` : 'back', name: backs.length > 1 ? `Back piece ${i + 1} of ${backs.length}` : 'Back', kind: 'back', solid: m, flip: 'y' }));

    // --- spacer and feet --------------------------------------------------------
    const many = (id, name, kind, solids, one, count) => solids.forEach((m, i) => parts.push({ id, name, kind, solid: m, flip: null, copyOf: i ? id : null, print: i ? null : one, count }));
    const slice = (list, cutsAt, n) => {
      let rest = list; const out = [];
      for (const c of cutsAt) {
        const next = [];
        for (const m of rest) {
          const lo = t(m.trimByPlane(n.map((v) => -v), -(c - 0.1))); const hi = t(m.trimByPlane(n, c + 0.1));
          if (!lo.isEmpty()) out.push(lo); if (!hi.isEmpty()) next.push(hi);
        }
        rest = next;
      }
      return out.concat(rest);
    };

    // A screen needs holding forward, with room for its board behind it. The
    // spacer stands on the back panel and only touches the screen's edges.
    if (p.room >= 3) {
      const g = 0.3; const x = W + PIC_GAP - g; const y = H + PIC_GAP - g; const z0 = zc - p.room; const z1 = zc - 0.15; const wall = 3;
      let ring = t(box(-x, -y, z0, x, y, z1).subtract(box(-x + wall, -y + wall, z0 - 1, x - wall, y - wall, z1 + 1)));
      if (p.room > 7) { // gaps so ribbon cables can get past, on every side
        const gapX = Math.max(10, x - 16); const gapY = Math.max(10, y - 16);
        ring = t(ring.subtract(union([box(-gapX, -y - 1, z0 - 1, gapX, y + 1, z1 - 3.4), box(-x - 1, -gapY, z0 - 1, x + 1, gapY, z1 - 3.4)])));
      }
      if (d.cableAt !== null) ring = t(ring.subtract(box(d.cableAt - 7.5, -y - 1, z0 - 1, d.cableAt + 7.5, -y + wall + 1, z1 + 1)));
      const rx = Math.ceil((2 * x) / d.usable); const ry = Math.ceil((2 * y) / d.usable);
      const cx = Array.from({ length: rx - 1 }, (_, i) => -x + (2 * x * (i + 1)) / rx); const cy = Array.from({ length: ry - 1 }, (_, i) => -y + (2 * y * (i + 1)) / ry);
      const rings = apart(slice(slice([ring], cx, [1, 0, 0]), cy, [0, 1, 0]));
      rings.forEach((m, i) => parts.push({ id: rings.length > 1 ? `spacer-${i + 1}` : 'spacer', name: rings.length > 1 ? `Screen spacer ${i + 1} of ${rings.length}` : 'Screen spacer', kind: 'spacer', solid: m, flip: 'y' }));
    }

    // Leaning: two feet the bottom rail drops into, tipped back a little.
    if (p.stand !== 'hang') {
      const tilt = (10 * Math.PI) / 180; const slot = D + 0.5; const drop = Math.max(0, d.over[2]);
      const floor = 5 + drop; const reach = D + 24 + 2 * OY * 0.5 * Math.tan(tilt); const thick = 14;
      const cos = Math.cos(tilt); const sin = Math.sin(tilt);
      const tip = (z, y) => [z * cos + y * sin, floor + sin * D - z * sin + y * cos]; // frame (z back, y up) to foot
      const rise = Math.min(60, 26 + OY * 0.12);
      // two convex halves around the slot, on a shared floor
      const front = [[-7, 0], [2, 0], tip(0, 0), tip(0, 8), tip(-3.5, 8), [-7, 3]];
      const rear = [tip(slot, -0.01), [slot * 0.9, 0], [reach, 0], [reach, 4], tip(slot + 5, rise), tip(slot, rise)];
      const under = [[-7, 0], [reach, 0], [reach, 3], tip(slot, 0), tip(0, 0), [-7, 3]];
      const shape = [front, rear, under].map((q) => t(new CrossSection([hullPoly(q)], 'Positive'))).reduce((x, y) => t(x.add(y)));
      const foot = t(t(shape.subtract(t(new CrossSection([[tip(0, 0), tip(slot, 0), tip(slot, 200), tip(0, 200)]], 'EvenOdd')))).simplify(0.02).extrude(thick));
      const wide = Math.max(p.ornaments[2] !== 'none' || p.ornaments[3] !== 'none' ? rail / 2 + 40 * d.s : 0, drop ? rail + drop : 0, rail * 0.6) + 4 + thick / 2;
      let fx = Math.max(thick, OX - wide);
      if (d.cableAt !== null) fx = Math.max(fx, Math.abs(d.cableAt) + 8 + thick / 2);
      d.footAt = fx; d.tilt = tilt;
      // foot (depth, height, width) to frame space, undoing the tilt
      const place = (cx) => {
        const c = cos; const q = sin; const y0 = floor + sin * D;
        // foot x -> depth u, foot y -> height v, foot z -> across
        // z = (u*c - (v-y0)*q), y = (u*q + (v-y0)*c)
        return [0, q, c, 0, 0, c, -q, 0, 1, 0, 0, 0, cx - thick / 2, -y0 * c - OY, y0 * q, 1];
      };
      many('foot', 'Foot', 'foot', [-fx, fx].map((x) => t(foot.transform(place(x)))), foot, 2);
    }

    // --- hand over plain arrays ------------------------------------------------
    const out = parts.map((q) => {
      let pr = null; let vol = q.solid.volume();
      if (!q.copyOf) {
        let m = q.print || q.solid;
        if (q.flip === 'y') m = t(m.rotate([0, 180, 0]));
        m = t(m.simplify(0.004));
        const b = m.boundingBox(); m = t(m.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, -b.min[2]]));
        const size = [0, 1, 2].map((k) => b.max[k] - b.min[k]);
        pr = { mesh: meshOf(m), size, count: q.count || 1, hole: q.hole || null };
      }
      return { id: q.id, name: q.name, kind: q.kind, mesh: meshOf(q.solid), print: pr, volume: vol, ok: String(q.solid.status()) === 'NoError' && q.solid.volume() > 0 && q.solid.decompose().map(t).length === 1, solid: q.solid };
    });
    const bb = pieces.reduce((a, m) => { const b = m.boundingBox(); return [Math.max(a[0], b.max[0]), Math.max(a[1], b.max[1])]; }, [0, 0]);
    const info = {
      recipe: d.recipe, outer: [2 * bb[0], 2 * bb[1], D], depth: D, rail, split: d.split, notes: d.notes,
      volume: out.reduce((a, q) => a + q.volume, 0), hang: d.hang.length, cable: d.cableAt !== null,
      foot: d.footAt || 0, tilt: d.tilt || 0, lip: d.lip, slide: 2 * OY, zc, fits: d.fits,
      picture: { w: p.w, h: p.h, z: d.lip + p.pane }, usable: d.usable,
    };
    return { info, parts: out, free: () => { while (bin.length) { try { bin.pop().delete(); } catch { /* already gone */ } } } };
  } catch (e) {
    while (bin.length) { try { bin.pop().delete(); } catch { /* already gone */ } }
    throw e;
  }
}


/** A tiny frame with the same rail, depth and lock, to try the fit first. */
export function testRecipe(input) {
  const p = clean(input);
  return clean({ ...p, w: 60, h: 50, corners: DEF4('square'), ornaments: DEF4('none'), crest: 'none', edge: 'none', stand: 'hang', light: false, cable: false, room: Math.min(p.room, 6), extra: 0, bed: Math.max(p.bed, 180) });
}
const DEF4 = (x) => [x, x, x, x];

function meshOf(m) {
  const g = m.getMesh(); const n = g.numProp;
  let pos = g.vertProperties;
  if (n !== 3) { const q = new Float32Array((pos.length / n) * 3); for (let i = 0; i < q.length / 3; i++) for (let k = 0; k < 3; k++) q[i * 3 + k] = pos[i * n + k]; pos = q; } else pos = pos.slice();
  return { pos, idx: g.triVerts.slice() };
}
