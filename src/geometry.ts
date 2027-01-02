// Turns a recipe into solid parts. Runs in the browser and in Node (tests).
//
// Axes, looking at the frame from the front: x runs LEFT, y up, z away from
// the viewer (that is what a right-handed space looks like from this side).
// The highest part of the moulding is at z = 0, carvings rise in front of it
// (z below 0) and the wall side is at z = depth. All numbers are millimetres.
//
// Everything is shaped to print without supports. The frame prints with its
// back on the bed and its face up, so carvings can stand proud, and every
// surface that looks down slopes at 45 degrees or is a short bridge.

import type { CrossSection } from 'manifold-3d';
import { arms, between, REACH, tabWidth, turned } from './arms.ts';
import { cells, clean, GAPS } from './catalog.ts';
import { closed, grain, grained, gutter, ROWS } from './grain.ts';
import { mark } from './mark.ts';
import { measures } from './measures.ts';
import { heightAt, moulding } from './mouldings.ts';
import { strips as tape, stripAt } from './tape.ts';
import { place, type Placed8 } from './place.ts';
import { RELIEFS, repeat, shapeOf } from './relief.ts';
import { outlineOf } from './shapes.ts';
import { stand } from './stand.ts';
import { carving, circle, ellipse, hullPoly, moved, outline, placeArt, reachOf, rect, edgeArt } from './ornaments.ts';
import type { Built, Cap, Four, Group, Import, Info, Keep, Kernel, Latch, Mark, Measure, Mesh, P2, P3, Part, Plan, Print, Recipe, Solid } from './types.ts';

const EDGE = 1.4; // how thick the frame is right at the picture
const SHELF = 1.2; // how far the back reaches past the picture
const PANEL = 4; // space the back takes
const LEDGE = 1.3; // what the catches hook behind
const HOOK = 1.6; // how far a latch sticks out
const SNAP = 1.1; // the same for the side snaps on big backs
const LUG = 1.8; // and for the fixed tongues at the top
const SKIN = 2.4; // what stays of the face in front of a tab
const TAB_ROOM = 0.25; // and how far a tab stops short of it
const BEAM = 2.6; // how thick a latch spring is
const LATCH = 36; // and how long
const PAD = 8; // half the width of a finger tab
const NET = { cell: 38, rib: 3.6, edge: 10, wall: 4 }; // holes in the back: how wide, what stays between them, round the edge and at the joints
const MAT = 1.6; // how thick the face of a mat is
const LAP = 3; // how far it covers the picture's edge
const BEVEL = 1.2; // and how much of that is its sloped edge
const BOX = { wall: 2.4, floor: 2, gap: 0.2 }; // the open box in a shadow box
const BOARD = 8; // how deep the board under a cloth is
const FACE = 2; // and its flat front
const RIM = 2.4; // and the wall round it
const MARK = 0.4; // how deep the maker's mark is pressed into the back
const TAB = 13.5; // and its height
const BRIM = 3; // holds the edges of a part down on the bed
const WIDE = 5; // the same for the arms of a deep frame, which stand on edge like a plank
const DEEP = 3; // and how many times as deep as wide that is
const BED_EDGE = BRIM + 1; // rim of the print bed kept for it
// A standard keyhole for a #6 or #8 screw: the head goes in the round end and
// the shank slides up the slot.
const KEY = { head: 4.5, shank: 2.3, drop: 5, deep: 5.2, roof: 2, wall: 1, tuck: 2.45 };
// The other ways to hang. `tall` is what each needs across the rail.
const SAW = { half: 18, tall: 8, tooth: 2, step: 4, deep: 5 }; // one nail catches a tooth
const CORD = { half: 7, tall: 7, bar: 2.6, thick: 2.4, deep: 6 }; // a bar to tie a cord round
const RAIL = { thick: 4.5, low: 5.5, slack: 0.5, side: 1.5 }; // the wall bar: thickness, height at the wall, room to drop, room to slide
const CABLE = 6.5; // half the width of the cable slot
const KNOB = REACH; // how far a jigsaw tab reaches

const at = (poly: P2[], z: number) => poly.map(([x, y]): P3 => [x, y, z]);
const middle = (q: P2[]) => q.reduce((a, v): P2 => [a[0] + v[0] / q.length, a[1] + v[1] / q.length], [0, 0]);
const biggest = (bits: Solid[]) => bits.reduce((a, b) => (b.volume() > a.volume() ? b : a));
/** The spots that divide lo to hi into n even stretches. */
const evenly = (lo: number, hi: number, n: number) => Array.from({ length: n - 1 }, (_, i) => lo + ((hi - lo) * (i + 1)) / n);
const sound = (m: Solid, t: Keep) => String(m.status()) === 'NoError' && m.volume() > 0 && m.decompose().map(t).length === 1;
/** Frees what was made along the way. */
const empty = (bin: { delete: () => void }[]) => { while (bin.length) { try { bin.pop()!.delete(); } catch { /* already gone */ } } };
/** The spot nearest to `want` between lo and hi that keeps clear of [spot, distance] pairs. */
const near = (want: number, lo: number, hi: number, avoid: P2[]) => {
  for (let k = 0; k <= hi - lo; k += 0.5) for (const v of [want + k, want - k]) if (v >= lo && v <= hi && avoid.every(([a, r]) => Math.abs(v - a) >= r)) return v;
  return null;
};

/** Sizes that follow from a recipe, before anything is built. */
/** With a carved edge: how far from the middle the feet stand, clear of the flowers on the corners. */
const rimmed = (OX: number, rail: number, s: number) => Math.max(15, OX - rail - 14 * s - 11);

export function plan(input: unknown): Plan {
  const recipe = clean(input);
  const seen = ([a, b, c, e]: Four<string>): Four<string> => [b, a, e, c]; // recipes name corners as seen from the front
  const p = { ...recipe, corners: seen(recipe.corners), ornaments: seen(recipe.ornaments) };
  const round = p.shape !== 'rect'; if (p.shape === 'hexagon' || p.shape === 'heart') p.sides = 'none'; if (p.shape === 'heart') { p.crest = 'none'; p.rim = 'none'; }
  if (round) { p.corners = ['square', 'square', 'square', 'square']; p.ornaments = ['none', 'none', 'none', 'none']; } else if (p.rim !== 'none') p.corners = ['square', 'square', 'square', 'square']; // a carved edge has its own corners
  const notes: string[] = []; const smooth = p.shape === 'oval' || p.shape === 'circle';
  const gap = GAPS[p.fit];
  let usable = p.bed - 2 * BED_EDGE;
  // A mat goes round the picture, and the frame round the mat.
  const boxed = p.holds === 'object'; const wider = p.mat ? p.mat + p.cover - LAP + BEVEL : boxed ? BOX.wall + BOX.gap : 0; const cloth = p.holds === 'cloth'; const body = cloth ? BOARD + 2 * p.thick : boxed ? p.room + BOX.floor : p.thick; const rim = cloth ? 3 : Math.max(0.4, p.thick);
  const set = cells(p); const W = set.w / 2 + wider; const H = set.h / 2 + wider; const f = outlineOf(p.shape, set.w, set.h, wider); // f is null for a rectangle
  const stack = p.pane + (p.mat ? MAT + Math.max(0.4, body) : body) + (boxed ? 0 : p.room); // what goes between the front and the back
  const R = Math.min(SHELF, Math.max(0.6, stack + 0.28)); // how far the back's recess reaches past the picture
  let rail = p.rail;
  let d: Plan;
  // Jigsaw tabs need some width, so widen a thin rail until they fit.
  for (;; rail += 0.5) {
    const G = rail - p.cover; const outer = f ? f.ext(G) : { x: W + G, t: H + G, b: H + G }; const [OX, OY, OB] = [outer.x, outer.t, outer.b]; // sideways, up and down
    const lobes = p.corners.map((c) => (LOBED.includes(c) ? lobeReach(rail) : 0));
    const free = rail - p.cover - R; // rail width beside the back
    // Ornament scale: as wide as the rail likes, as long as the sides allow.
    const room = (art?: Mark[]) => (art ? reachOf(art) + 2 : 0);
    const long = Math.max(0, ...p.ornaments.map((o) => room(carving('corner', o))));
    const topL = room(carving('top', p.crest)); const sideL = room(carving('side', p.sides));
    const roomX = p.shape === 'hexagon' ? f!.flat!(G) - rail / 2 : round ? 1.1 * (OX - rail / 2) : OX - rail / 2; const straight = p.shape === 'arch' ? (f!.spring! + OB) / 2 : 0; const roomY = straight ? straight * 0.9 : round ? 1.1 * (OY - rail / 2) : OY - rail / 2;
    const s = Math.max(0.6, Math.min(1.5, rail / 20, roomX / (long + topL || 1), roomY / (long + sideL || 1)));
    const groups = placeArt({ corners: p.ornaments, crest: p.crest, sides: p.sides, OX, OY, mid: rail / 2, s, round: round && p.shape !== 'hexagon', bow: f?.bow, sideY: straight ? f!.spring! - straight : 0 });
    if (p.rim !== 'none') {
      const flat = f?.flat ? f.flat(G) : OX; const x = rimmed(flat, rail, s); const wide = f && !f.flat; const [half, at0] = wide ? [Math.min(90, OX * 0.62) / 2 + 2, [0]] : p.foot === 'block' ? [Math.max(36, 1.3 * flat) / 2 + 2, [0]] : [9.5, [-x, x]];
      groups.push(...edgeArt(p.rim, { OX, OY, s, f, G, skip: p.stand === 'hang' ? [] : at0.map((v) => [v - half, v + half]) }));
    }
    // Someone's own ornaments are placed as seen from the front, and x runs left here.
    const all8 = place(p.imports, { f, G, OX, OY, rail }).map((o): Placed8 => ({ ...o, move: [o.move[0], -o.move[1], -o.move[2], o.move[3], -o.move[4], o.move[5]], rings: o.rings.map((q) => q.map(([x, y]): P2 => [-x, y])) }));
    const own = all8.filter((o) => holdsOn(o, (x, y) => (f ? f.inside(x, y, G - 1) && !f.inside(x, y, 1 - p.cover) : Math.abs(x) < OX - 1 && Math.abs(y) < OY - 1 && (Math.abs(x) > W - p.cover + 1 || Math.abs(y) > H - p.cover + 1))));
    const art: Plan['art'] = [...groups.flatMap((g) => g.list.map((e) => ({ poly: outline(e).map((q) => moved(g.move, q)), where: g.where }))), ...own.flatMap((o) => o.rings.map((q) => ({ poly: q.filter((_, i) => q.length < 60 || i % 3 === 0).map((v) => moved(o.move, v)), where: 'top' as const, own: true })))];
    // how far anything sticks out past each edge: left, right, bottom, top
    const over = [Math.max(lobes[0], lobes[3]), Math.max(lobes[1], lobes[2]), Math.max(lobes[2], lobes[3]), Math.max(lobes[0], lobes[1])];
    for (const { poly } of art) for (const [x, y] of poly) { over[0] = Math.max(over[0], -OX - x); over[1] = Math.max(over[1], x - OX); over[2] = Math.max(over[2], -OB - y); over[3] = Math.max(over[3], y - OY); }
    const wide = 2 * OX + over[0] + over[1] > usable; const split = wide || OY + OB + over[2] + over[3] > usable;
    const knob = Math.min(tabWidth(free, false), smooth ? 9 : tabWidth(free, true)); // width of a jigsaw tab's head

    // From the front: moulding, a thin edge at the picture, a 45 degree slope
    // the picture's rim rests on, then the recess for the back.
    const shape = moulding(p.profile, rail, p.relief, p); const sight = shape.at(-1)![1];
    const keyFace = Math.max(...shape.filter(([u]) => u < free).map((q) => q[1])); // lowest face over a keyhole
    const press = pressed(p) ? p.skin!.deep : 0; // a pattern goes into the face, so there is that much more behind it
    const thin = sight + EDGE + press + p.extra + p.cover + stack + 0.28 + PANEL; // depth if nothing else asks for more
    const reach = p.rim !== 'none' ? shape[0][1] + 2.2 + Math.max(0, ...groups.flatMap((g) => g.list.map((e) => e.lean?.by || 0))) : 0; // room for a carved edge to lean back
    const extra = p.extra + Math.max(0, reach - thin, p.stand === 'lean' ? 0 : keyFace + press + 1.5 + KEY.deep + KEY.roof - thin);
    const za = sight + EDGE + press + extra; const pic = za + p.cover + 0.08; const zc = Math.max(pic + stack + 0.2, za + p.cover + R); const D = zc + PANEL;

    const { x: CW, t: CH, b: CB } = f ? f.ext(R) : { x: W + R, t: H + R, b: H + R }; // half the recess
    const tall = OY + OB + over[2] + over[3] > usable; const turn = p.turn && p.stand !== 'lean'; // it hangs by its left edge as well
    const fall = f ? Math.max(0, f.top(0, G) - f.top(wide ? 25.4 + KEY.head : KEY.head, G), turn ? f.side(0, G) - f.side(tall ? 25.4 + KEY.head : KEY.head, G) : 0) : 0; // how much a round top drops beside the keyhole
    const keyX = wide ? 25.4 : 0; const heartY = f?.lobe && f.top(keyX, R + KEY.wall + KEY.head); // where the lobes meet nothing may be cut loose, so there the screw stays clear of the back
    const tuck = f?.lobe ? Math.max(0, heartY! + KEY.drop - f.top(keyX, G - KEY.head - KEY.wall)) : Math.max(0, 2 * KEY.head + KEY.drop + 2 * KEY.wall - (free - fall)); // on a slim rail the round end reaches a little into the back's edge, which gets a matching notch
    const hook = p.stand === 'lean' ? 'none' : p.hook;
    // How far each way to hang reaches to the sides, and where its lowest edge sits: clear of the tongues of the back, or between them.
    const spread = wide && round || !round && 2 * OX > 230; const reachX = ({ sawtooth: Math.min(SAW.half, (turn ? Math.min(OX, OY) : OX) * 0.36), cord: CORD.half, bar: round ? Math.min(spread ? 16 : 24, OX * 0.26) : Math.max(12, Math.min(spread ? 32 : 45, 0.55 * (W + R) - 13)) } as Record<string, number>)[hook] || KEY.head;
    const tight = hook !== 'keyhole' && hook !== 'none' && (round || W + R - 12 < reachX + 9.5); const lowest = H + R + (tight ? LUG + 1.5 : 1);
    const far0 = ({ sawtooth: round && wide ? 25.4 : 0, cord: f?.lobe || (p.shape === 'hexagon' ? Math.min(OX * 0.3, f!.flat!(G) - CORD.half - 3) : 0) || (round ? OX * 0.3 : Math.min(OX * 0.62, 150)), bar: round && wide ? 25.4 : 0 } as Record<string, number>)[hook] || 0; const sagging = f ? Math.max(OY - f.top(Math.min(OX * 0.95, far0 + reachX), G), turn ? OX - f.side(Math.min(OY * 0.95, (hook === 'cord' ? OY * 0.3 : tall ? 25.4 : 0) + reachX), G) : 0) : 0; 
    const need = ({ sawtooth: SAW.tall + SAW.tooth, cord: CORD.tall, bar: RAIL.low + 2 * RAIL.thick + RAIL.slack } as Record<string, number>)[hook]; const taped = hook === 'strips' || (p.tape && hook !== 'none'); const fitsTape = !taped || tape({ f, OX, OY, G, R, free, busy: [], high: hook === 'strips' }).at.length > 0; const fitsRail = hook === 'strips' || lowest + need + 1.2 <= OY - sagging;
    const keyed = fitsTape && (hook === 'none' || (hook === 'keyhole' ? tuck <= (f?.lobe ? 0.01 : KEY.tuck) : fitsRail)); const keyY = heartY || CH + KEY.wall + KEY.head - tuck;
    d = { f, G, OB, CB, hangX: far0, hook, reachX, lowest, tight, taped, set, wider, rim, body, round, groups, CW, CH, R, keyed, keyY, tuck, recipe, p, gap, usable, W, H, OX, OY, lobes, over, art, own, lost: all8.length - own.length, s, split, stack, shape, sight, za, pic, zc, D, free, knob, rail } as Plan; // the rest follows below
    if (((!split || knob >= 6) && keyed) || rail > 60) break;
  }
  if (rail > p.rail) notes.push(`The rail is ${rail} mm wide here, to hold ${d.taped && p.hook !== 'strips' ? 'the sticky strips' : p.stand === 'lean' ? 'the joints' : { keyhole: 'the keyhole for the screw', sawtooth: 'the sawtooth', cord: 'the cord', strips: 'the sticky strips', bar: 'the wall bar' }[p.hook]}.`);
  if (p.imports.some((o) => !RELIEFS.get(o.file)?.views[o.face])) notes.push("An ornament of yours isn't on this device, so it is left out. Add its file again to bring it back.");
  if (d.lost) notes.push('An ornament of yours is off the frame, so it is left out. Move it back in.');
  if (p.edge === 'own' && !pressed(p)) notes.push("Your finish isn't on this device, so the frame is plain. Add its file again to bring it back.");
  d.notes = notes;

  // Where it hangs and where the cable leaves, then where to cut, clear of those.
  const { OX, CH } = d;
  d.cableAt = p.cable && d.stack >= 3 ? 0 : null;
  if (round) {
    const wide = 2 * OX + d.over[0] + d.over[1] > usable;
    d.hang = p.stand === 'lean' || !d.keyed || p.hook === 'strips' ? [] : p.hook === 'cord' ? [-d.hangX, d.hangX] : wide ? [-25.4, 25.4] : [0];
    if (d.cableAt !== null && wide) d.cableAt = 30;
  } else {
    d.hang = [];
    if (p.stand !== 'lean' && p.hook === 'cord') { const x = Math.min(OX * 0.62, 150); d.hang = [-x, x]; }
    else if (p.stand !== 'lean' && p.hook !== 'strips') {
      // Two for a wide frame, a round number of inches apart (16 in is a stud).
      const pairs = [16, 12, 10, 8, 6, 4].map((n) => n * 25.4).filter((g) => g <= 1.3 * OX);
      d.hang = 2 * OX > 230 && pairs.length ? [-pairs[0] / 2, pairs[0] / 2] : [0];
    }
  }
  // The same again on the left edge, to hang it on its side. Places count down from the middle.
  const { OY } = d; d.side = []; const pairs = [16, 12, 10, 8, 6, 4].map((n) => n * 25.4).find((g) => g <= 1.3 * OY)!;
  if (p.turn && d.hang.length) { const a = p.hook === 'cord' ? (round ? OY * 0.3 : Math.min(OY * 0.62, 150)) : round ? (OY + d.OB + d.over[2] + d.over[3] > usable ? 25.4 : 0) : 2 * OY > 230 ? pairs / 2 : 0; d.side = a ? [-a, a] : [0]; }
  const top = p.hook === 'keyhole' ? Math.min(d.lowest, d.keyY - KEY.head) : d.lowest; const busy = [...d.hang.map((x) => [x - d.reachX - RAIL.side - 1.5, x + d.reachX + RAIL.side + 1.5, top - 1.5, 1e4]), ...d.side.map((y) => [OX - OY + top - 1.5, 1e4, -y - d.reachX - RAIL.side - 1.5, -y + d.reachX + RAIL.side + 1.5]), ...(d.cableAt === null ? [] : [[-1e4, d.cableAt + CABLE + 1.5, -1e4, -d.H]])] as [number, number, number, number][];
  ({ at: d.strips, long: d.stripLong } = d.taped ? tape({ ...d, busy, high: p.hook === 'strips' }) : { at: [], long: 0 });
  if (d.taped && !d.strips.length) notes.push('This frame is too small for sticky strips as well.');
  d.brim = d.split && d.D > DEEP * d.free ? WIDE : BRIM; usable = d.usable = p.bed - 2 * (d.brim + 1);
  d.tabZ = Math.min(d.D - 5, Math.max(...d.shape.filter(([u]) => u < d.free).map((q) => q[1]), heightAt(d.shape, d.free)) + SKIN + (pressed(d.p) ? d.p.skin!.deep : 0));
  ({ joints: d.joints, fits: d.fits } = d.split ? arms(d) : { joints: [], fits: true });

  // The back: tongues at the top, latches at the bottom, and snaps down the
  // sides when it comes in pieces. Each column of pieces gets its own.
  const E = f ? f.ext(d.R - gap).x : d.CW - gap; const F = CH - gap; const FB = f ? f.ext(d.R - gap).b : F; const room = usable - KNOB - 2 * HOOK;
  const px = 2 * E + 2 * SNAP <= usable ? 1 : Math.ceil((2 * E) / room); const py = F + FB + HOOK + LUG <= usable ? 1 : Math.ceil((F + FB) / room);
  const split = (O: number, n: number) => Array.from({ length: n - 1 }, (_, i) => -O + (2 * O * (i + 1)) / n);
  d.backX = split(E, px); /* a heart is widest at cutY */ d.backY = f?.lobe && py > 1 ? [...evenly(-FB, f.cutY, Math.ceil((f.cutY + FB) / room)), f.cutY] : split(F, py); d.lugs = []; d.latches = []; d.snaps = [];
  const cols = [-E, ...d.backX, E].slice(0, -1).map((v, i) => [v, [...d.backX, E][i]]);
  const crossing = (way: number) => d.joints.filter((j) => !j.mitre && j.n[1] * way > 0.3).map((j) => j.p[0]); // straight cuts through the top or the bottom
  d.lugHalf = round ? 5 : 7; // on a round frame they sit close together, so the back can tip on them
  const noLug = [...(d.tight ? [] : d.hang.map((v) => [v, d.reachX + d.lugHalf + 3])), ...crossing(1).map((v) => [v, 11])] as P2[]; const noLatch = [...crossing(-1).map((v) => [v, 13]), ...(d.cableAt === null ? [] : [[d.cableAt, 13.5]])] as P2[];
  const flat = !f || !!f.flat; const base = f?.flat ? f.flat(d.R - gap) : E; // a straight bottom edge, and half its length
  if (f?.lobe) { // a heart has a latch on each of its straight sides, and a tongue at the top of each lobe
    d.lugs.push(-f.lobe, f.lobe); const S = f.slant!(d.R - gap); const c = Math.max(32, S * 0.4); for (const way of ['slantR', 'slantL']) d.latches.push({ way, c, dir: -1, long: Math.min(LATCH, S - c + 4) });
  } else for (const [a, b] of cols) {
    const mid = (a + b) / 2; const q = b - a; const one = px > 1 && q < 150;
    for (const w of round ? (px > 1 ? [mid > 0 ? 12.5 : -12.5] : d.hang.length > 1 ? [0] : [-12.5, 12.5]) : one ? [mid] : [mid - q * 0.275, mid + q * 0.275]) { const v = near(w, a + 10, b - 10, noLug); if (v !== null && d.lugs.every((l) => Math.abs(l - v) > 14)) d.lugs.push(v); }
    const [a1, b1] = [Math.max(a, -base), Math.min(b, base)]; const m1 = (a1 + b1) / 2; const q1 = b1 - a1;
    for (const w of !flat ? [px > 1 ? mid * 0.8 : mid] : q1 < 190 ? [m1] : [m1 - q1 / 4, m1 + q1 / 4]) {
      const v = near(w, a1 + 11, b1 - 11, noLatch); if (v === null) continue;
      const left = v - a1; const right = b1 - v; const dir = Math.abs(left - right) < 1 ? 1 : left > right ? 1 : -1; const most = Math.max(left, right) - (flat ? 5 : 0.3 * E);
      d.latches.push({ c: v, dir, long: Math.min(LATCH, most) }); // the spring runs from c to c - dir * long
    }
  }
  if (py > 1 && (!round || f!.spring !== undefined)) { const rows = [-F, ...d.backY, F]; for (let i = 0; i < py; i++) { const v = near((rows[i] + rows[i + 1]) / 2, rows[i] + 46, Math.min(rows[i + 1], round ? f!.spring! - 2 : 1e3) - 12, d.joints.filter((j) => !j.mitre && Math.abs(j.n[0]) > 0.7).map((j): P2 => [j.p[1], 13]).concat(d.side.map((v): P2 => [-v, d.reachX + 9]))); if (v !== null) d.snaps.push({ c: v, dir: 1, long: LATCH }); } }
  return d;
}

/** Whether enough of an ornament lies on the rail for it to stay there. `on` says if a spot is on the rail. */
function holdsOn({ item, move }: Placed8, on: (x: number, y: number) => boolean) {
  const { w, h, cover, at: spot, step } = shapeOf(item.file, item.face, item.size)!.shape; let area = 0;
  for (let r = 0; r < h; r += 2) for (let c = 0; c < w; c += 2) if (cover[r * w + c] > 0.5) { const [x, y] = spot(c, r); if (on(...moved(move, [-x, y]))) area += 4 * step[0] * step[1]; }
  return area > 6;
}

/** Fewest cuts that keep every piece on the bed and miss the busy spots. */
function cuts(O: number, lo: number, hi: number, usable: number, busy: P2[]) {
  if (2 * O + lo + hi <= usable) return { ok: true, at: [] };
  const blocked = (v: number) => busy.some(([a, b]) => v > a && v < b);
  const min = Math.ceil((2 * O + lo + hi) / usable);
  for (let n = min; n < min + 4; n++) {
    const list: number[] = [];
    for (let i = 1; i < n; i++) {
      const want = -O + (2 * O * i) / n; let best: number | null = null;
      for (let k = 0; k <= 2 * O; k++) { const v = [want + k, want - k].find((q) => Math.abs(q) < O && !blocked(q)); if (v !== undefined) { best = v; break; } }
      if (best !== null) list.push(best);
    }
    const ends = [-O - lo, ...list, O + hi];
    if (list.length === n - 1 && ends.every((v, i) => !i || (v - ends[i - 1] > 24 && v - ends[i - 1] + KNOB <= usable))) return { ok: true, at: list };
  }
  return { ok: false, at: Array.from({ length: min - 1 }, (_, i) => -O + (2 * O * (i + 1)) / min) };
}

const LOBED = ['block', 'disc', 'clover', 'diamond'];
const lobeReach = (rail: number) => Math.max(5, rail * 0.27);
const PROUD = 1; // how far corner blocks stand in front of the moulding

/** The outline of the rail u in from the outside, corner by corner. */
function inset(d: Plan, u: number, n = 191): P2[][] { // a round frame's own number of sides, so its edges miss those of the opening
  const { p, OX, OY, rail, free, f } = d;
  if (f) return [f.poly(d.G - u, n)];
  const SX = [-1, 1, 1, -1]; const SY = [1, 1, -1, -1]; const bite = Math.max(2, free - 2);
  return [3, 2, 1, 0].map((i): P2[] => { // counter-clockwise from bottom left; one point where a corner has run out
    const x = SX[i] * (OX - u); const y = SY[i] * (OY - u); const kind = p.corners[i];
    if (kind === 'round') {
      const r = Math.min(rail * 0.9, bite * 1.5) - u; if (r <= 1e-6) return [[x, y]];
      const from = { 3: Math.PI, 2: 1.5 * Math.PI, 1: 0, 0: 0.5 * Math.PI }[i];
      return Array.from({ length: 13 }, (_, k) => { const a = from! + (k / 12) * (Math.PI / 2); return [x - SX[i] * r + r * Math.cos(a), y - SY[i] * r + r * Math.sin(a)]; });
    }
    if (kind === 'cut') {
      const c = bite - u * (2 - Math.SQRT2); if (c <= 1e-6) return [[x, y]];
      const onX: P2 = [x - SX[i] * c, y]; const onY: P2 = [x, y - SY[i] * c]; return SX[i] === SY[i] ? [onY, onX] : [onX, onY];
    }
    return [[x, y]];
  });
}

/** Whether there is a pattern of someone's own to press into the face. */
const pressed = (p: Recipe) => p.edge === 'own' && !!p.skin && !!RELIEFS.get(p.skin.file)?.views[p.skin.face];
/** The same rail with that pattern in its face. It is made of many small steps, each set back by what the pattern is there. */
function press(d: Plan) {
  const { shape, rail, D, sight, f } = d; const { file, face: side, size, deep, turn, swap } = d.p.skin!; const view = RELIEFS.get(file)!.views[side]!;
  const ring = (u: number) => { const most = inset(d, 0).map((c) => c.length); return inset(d, u).flatMap((q, c) => Array.from({ length: most[c] }, (_, k) => q[q.length > 1 ? k : 0])); };
  const gap = ([a, b]: P2, [x, y]: P2) => Math.hypot(x - a, y - b); const outer = ring(0); const n = outer.length; const long = outer.map((q, i) => gap(q, outer[(i + 1) % n])); const total = long.reduce((a, b) => a + b, 0);
  const step = Math.max(0.4, Math.sqrt((total * rail) / 130000)); const parts = long.map((l) => Math.max(1, Math.round(l / step)));
  const us = [...shape.map((q) => q[0]), ...Array.from({ length: Math.round(rail / step) + 1 }, (_, i) => Math.min(rail, i * step)), rail].sort((a, b) => a - b).filter((u, i, l) => !i || u - l[i - 1] > 0.02);
  const mid = ring(rail / 2); const way = [0]; mid.forEach((q, i) => way.push(way[i] + gap(q, mid[(i + 1) % n]))); const loop = way[n];
  // Straight sides have the pattern centred on each and cut off at the mitre. Round one it runs all the way, in whole repeats.
  const flat = !f || f.kind === 'hexagon'; const w = flat ? size : loop / Math.max(1, Math.round(loop / size)); const pick = repeat(view, size, step, turn);
  const pos: number[] = []; const tri: number[] = []; const m = parts.reduce((a, b) => a + b, 0);
  const layer = (u: number, z: number | null) => {
    const q = ring(u); const first = pos.length / 3; const base = heightAt(shape, u); const edge = Math.min(1, Math.max(0, u - 0.4), Math.max(0, rail - 0.4 - u));
    for (let i = 0; i < n; i++) {
      const [a, b] = [q[i], q[(i + 1) % n]]; const l = gap(a, b);
      for (let k = 0; k < parts[i]; k++) { const t = k / parts[i]; const s = flat ? (t - 0.5) * l : way[i] + t * (way[i + 1] - way[i]); const h = z === null && edge ? pick(s / w, (rail / 2 - u) / size) : 1; pos.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z ?? base + deep * edge * (swap ? (edge ? h : 0) : 1 - h)); }
    }
    return first;
  };
  const rows = [...us.map((u) => layer(u, null)), layer(rail + 1.5, sight), layer(rail + 1.5, D), layer(0, D)];
  rows.forEach((a, r) => { const b = rows[(r + 1) % rows.length]; for (let i = 0; i < m; i++) { const j = (i + 1) % m; tri.push(a + i, b + i, b + j, a + i, b + j, a + j); } });
  return closed(pos, tri);
}

/** The rail all the way round as one closed mesh: the moulding on top, flat below. */
function sweep(d: Plan) {
  if (pressed(d.p)) return press(d);
  const { shape, rail, D, sight, p, free, round } = d; const pos: number[] = []; const tri: number[] = [];
  const bite = Math.max(2, free - 2); const ends = round ? [] : [...(p.corners.includes('round') ? [Math.min(rail * 0.9, bite * 1.5)] : []), ...(p.corners.includes('cut') ? [bite / (2 - Math.SQRT2)] : [])].filter((u) => u < rail);
  const us = [...new Set([...shape.map((q) => q[0]), ...ends])].sort((a, b) => a - b).filter((u, i, l) => !i || u - l[i - 1] > 0.02);
  const levels = [...us.map((u) => [u, heightAt(shape, u)]), [rail + 1.5, sight], [rail + 1.5, D], [0, D]];
  const most = inset(d, 0).map((c) => c.length);
  const rings = levels.map(([u, z]) => inset(d, u).flatMap((pts, c) => { const first = pos.length / 3; for (const [x, y] of pts) pos.push(x, y, z); return Array.from({ length: most[c] }, (_, k) => first + (pts.length > 1 ? k : 0)); }));
  const n = rings[0].length; const add = (a: number, b: number, c: number) => { if (a !== b && b !== c && a !== c) tri.push(a, b, c); };
  rings.forEach((a, k) => { const b = rings[(k + 1) % rings.length]; for (let i = 0; i < n; i++) { const j = (i + 1) % n; add(a[i], b[i], b[j]); add(a[i], b[j], a[j]); } });
  return closed(pos, tri);
}

/** Height of the frame's face at a spot, before carving. */
function face(d: Plan, x: number, y: number) {
  let u;
  if (d.f) { let lo = -40; let hi = d.rail; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (d.f.inside(x, y, d.G - m)) lo = m; else hi = m; } u = lo; } else u = Math.min(d.OX - Math.abs(x), d.OY - Math.abs(y));
  return heightAt(d.shape, u) + 0.017; // a touch lower, so no edge lies exactly on another
}

/** Just a stand, for a frame someone already has: its outside size and how thick it is. */
function onlyStand(M: Kernel, p: Recipe): Built {
  const { CrossSection } = M; const bin: { delete: () => void }[] = []; const t: Keep = (m) => { bin.push(m); return m; }; const round = p.shape !== 'rect'; const [OX, OY, D] = [p.w / 2, p.h / 2, p.thick]; const usable = p.bed - 2 * BED_EDGE;
  try {
    const f = outlineOf(p.shape, p.w, p.h); const s = stand(M, t, { foot: p.foot, D, OX, OY, tall: 2 * OY, rim: f ? (g) => ({ pieces: f.pieces(g, 128), bot: (x) => f.bot(x) }) : null, drop: 0, front: 0, keep: Math.min(12, OX * 0.2) + 4, cable: null, usable, slack: 1 }); const edge = Math.min(20, OX * 0.3, OY * 0.3);
    const shape = (g: number) => (round ? ellipse(OX - g, OY - g, 180) : rect(g - OX, g - OY, OX - g, OY - g)); const ghost = t(t(t(new CrossSection([shape(0)], 'Positive')).subtract(t(new CrossSection([shape(edge)], 'Positive')))).extrude(D)); // their frame, for the picture only
    const parts: Piece[] = [{ id: 'yours', name: 'Your frame', kind: 'ghost', solid: ghost }, ...s.solids.map((m, i) => ({ id: s.id, name: s.name, kind: s.kind, solid: m, print: i ? null : s.print, count: s.count }))];
    const out = parts.map((q): Part => ({ id: q.id, name: q.name, kind: q.kind, mesh: meshOf(q.solid), print: q.print ? toPrint(t, q.print, q, usable) : null, volume: q.solid.volume(), ok: sound(q.solid, t), solid: q.solid }));
    const real = out.filter((q) => q.print || q.kind !== 'ghost'); const fits = real.every((q) => !q.print || (q.print.size[0] <= usable + 0.01 && q.print.size[1] <= usable + 0.01));
    const info: Info = { measures: [], recipe: p, brim: BRIM, first: [], outer: [p.w, p.h, D], size: [p.w, p.h, D], depth: D, front: 0, rail: edge, split: false, notes: fits ? [] : ['This stand is bigger than your print bed. Pick a bigger bed or another design.'], fits, volume: real.reduce((a, q) => a + q.volume, 0), hang: 0, hook: 'none', at: [], side: [], lift: 0, strips: [], screws: 0, apart: 0, cable: false, foot: s.at, tilt: s.tilt, zc: D, round, pivot: OY, latches: [], lugs: [], snaps: [], deep: 1, sheet: [p.w, p.h], usable, picture: { w: p.w - 2 * edge, h: p.h - 2 * edge, at: [[0, 0]], z: D * 0.4 } };
    const line = (a: P3, b: P3, off: P3) => ({ a, b, off }); const g = Math.max(p.w, p.h) * 0.05 + 2; info.measures = [{ id: 'outside', group: 'Your frame', name: 'Outside', view: 'front', mm: round && p.w === p.h ? [p.w] : [p.w, p.h], lines: [line([OX, -OY, 0], [-OX, -OY, 0], [0, -g, 0]), ...(round && p.w === p.h ? [] : [line([-OX, -OY, 0], [-OX, OY, 0], [-g, 0, 0])])] }, { id: 'depth', group: 'Your frame', name: 'Front to back', view: 'side', mm: [D], lines: [line([-OX, OY, 0], [-OX, OY, D], [0, g * 0.6, 0])] }, ...out.filter((q) => q.print).map((q): Measure => ({ id: `part-${q.id}`, group: 'On the print bed', name: q.print!.count > 1 ? `${q.name}, each` : q.name, view: 'print', part: q.print!.count > 1 ? `${q.id}-1` : q.id, mm: q.print!.size, lines: [] }))];
    return { info, parts: out, free: () => empty(bin) };
  } catch (e) { empty(bin); throw e; }
}

/** A part while it is being built. `flip` turns it over to print, `print` is the one to print where that differs. */
interface Piece { id: string; name: string; kind: Part['kind']; solid: Solid; flip?: boolean; hole?: P2 | null; copy?: boolean; print?: Solid | null; count?: number }

export function build(M: Kernel, input: unknown): Built {
  const wanted = clean(input); if (wanted.holds === 'stand') return onlyStand(M, wanted);
  const { Manifold, CrossSection } = M;
  const d = plan(input);
  const { p, gap, W, H, OX, OY, OB, za, pic, zc, D, CW, CH, R, G, rail, free, round, sight, f } = d; const smooth = p.shape === 'oval' || p.shape === 'circle';
  const bin: { delete: () => void }[] = [];
  const t: Keep = (m) => { bin.push(m); return m; };
  const hull = (pts: P3[]) => t(Manifold.hull(pts));
  const union = (list: Solid[]) => t(Manifold.union(list));
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => t(t(Manifold.cube([x1 - x0, y1 - y0, z1 - z0])).translate([x0, y0, z0]));
  const prism = (poly: P2[], z0: number, z1: number) => {
    const cs = t(new CrossSection([poly], 'Positive'));
    return t(t(cs.extrude(z1 - z0)).translate([0, 0, z0]));
  };
  const grow = (poly: P2[], by: number) => {
    if (Math.abs(by) < 1e-6) return poly;
    return t(t(new CrossSection([poly], 'Positive')).offset(by, 'Miter', 4)).toPolygons()[0];
  };
  const meet = (a: P2[], b: P2[]) => t(t(new CrossSection([a], 'Positive')).intersect(t(new CrossSection([b], 'Positive')))).toPolygons()[0];
  // The picture's own outline, grown by g.
  const around0 = (g: number, n = 180) => (f ? f.poly(g, n) : rect(-W - g, -H - g, W + g, H + g));
  /** A solid through a few outlines, each [g, z, n], as convex pieces. */
  const loft = (levels: P3[], q = f) => (q ? q.pieces(0, 9).map((_, i) => hull(levels.flatMap(([g, z, n]) => at(q.pieces(g, n)[i], z)))) : [hull(levels.flatMap(([g, z]) => at(around0(g), z)))]);
  /** Where tabs go on a line across the middle, between `lo` and `hi`, or on every stretch of it when it crosses other cuts. */
  const spread = (lo: number, hi: number, crossed: number) => (crossed ? [0.15, 0.36, 0.64, 0.85] : [0.25, 0.75]).map((v) => lo + (hi - lo) * v);
  /** Even cuts that keep each piece on the bed. */
  const cutUp = (lo: number, hi: number) => { const n = hi - lo <= d.usable ? 1 : Math.ceil((hi - lo + KNOB) / (d.usable - KNOB)); return evenly(lo, hi, n); };
  const parts: Piece[] = [];
  /** Adds a part that may have come in pieces. */
  const numbered = (solids: Solid[], id: string, name: string, kind: Part['kind'], more: Partial<Piece> = {}, many = name) => solids.forEach((solid, i) => parts.push({ id: solids.length > 1 ? `${id}-${i + 1}` : id, name: solids.length > 1 ? `${many} ${i + 1} of ${solids.length}` : name, kind, solid, ...more }));

  try {
    // --- the frame, as one piece ---------------------------------------------
    const SX = [-1, 1, 1, -1]; const SY = [1, 1, -1, -1]; // tl, tr, br, bl
    const bite = Math.max(2, free - 2); // how much a corner can lose
    const base = inset(d, 0).flat();
    let frame = t(new Manifold(new M.Mesh(sweep(d))));
    const add: P2[][] = []; const cut: P2[][] = [];
    [0, 1, 2, 3].forEach((i) => {
      const x = SX[i] * OX; const y = SY[i] * OY; const mx = x - (SX[i] * rail) / 2; const my = y - (SY[i] * rail) / 2;
      const e = d.lobes[i];
      const put = (dx: number, dy: number): P2 => [mx + SX[i] * dx, my + SY[i] * dy];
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
    const grooves = [...cut.map((c) => prism(c, -30, D + 1)), ...pattern()];
    if (grooves.length) frame = t(frame.subtract(union(grooves)));
    if (add.length) { // corner blocks, each with a raised rim and a sunk middle
      const sunk = (q: P2[]) => { const a = grow(q, -2.1); const b = grow(q, -2.9); return hull([...at(a, -PROUD - 0.02), ...at(b, -PROUD + 1.1)]); };
      frame = union([frame, ...add.map((q) => hull([...at(grow(q, -0.9), -PROUD), ...at(q, -PROUD + 0.9), ...at(q, D)]))]);
      if (!p.corners.includes('clover')) frame = t(frame.subtract(union(add.map(sunk))));
    }

    // Carvings stand on the moulding. Whatever reaches past the frame's edge
    // slopes back to it at 45 degrees, so it grows out of the frame as it prints.
    const extra = [...beads()];
    if (d.groups.length) {
      const seat = (g: Group) => (x: number, y: number) => { const q = moved(g.move, [x, y]); const lobed = typeof g.where === 'number' && LOBED.includes(p.corners[g.where]); return typeof g.where === 'number' && lobed && Math.hypot(Math.abs(q[0]) - OX + rail / 2, Math.abs(q[1]) - OY + rail / 2) < rail * 0.62 ? -PROUD + (p.corners[g.where] === 'clover' ? 0 : 1) : face(d, ...q); };
      const same = [p.profile, rail, p.relief, D.toFixed(3)].join();
      const all = d.groups.map((g) => { const [a, b, e, f, x, y] = g.move; const lobed = typeof g.where === 'number' ? p.corners[g.where] : ''; return t(carve(M, g, seat(g), p.relief, D, `${same},${LOBED.includes(lobed) ? lobed === 'clover' ? 2 : 1 : 0}`).transform([a, b, 0, 0, e, f, 0, 0, 0, 0, 1, 0, x, y, 0, 1])); });
      const out = Math.max(1.5, Math.max(...d.over) - D + 5);
      extra.push(t(union(all).intersect(hull([...at(grow(base, out), D), ...at(grow(base, out + D + 30), -30)]))));
    }
    // What a leaning frame stands on, worked out first so nothing is in its way.
    const feet = p.stand === 'hang' ? null : footing();
    if (d.own.length) { // the same slope under someone's own ornaments, and room for the feet
      const out = Math.max(1.5, ...d.own.flatMap((o) => o.rings.flatMap((q) => q.map((v) => { const [x, y] = moved(o.move, v); return f ? Math.hypot(Math.max(0, Math.abs(x) - OX), Math.max(0, y - OY, -OB - y)) : Math.max(Math.abs(x) - OX, Math.abs(y) - OY); })))) - D + 5;
      let mine = t(union(d.own.map((o) => { const [a, b, e, g, x, y] = o.move; return t(raise(M, o.item).transform([a, b, 0, 0, e, g, 0, 0, 0, 0, 1, 0, x, y, o.item.sink + 0.017, 1])); })).intersect(hull([...at(grow(base, out), D), ...at(grow(base, out + D + 30), -30)])));
      if (feet) {
        const before = mine.volume(); const c = 0.4; const ground = prism(base, -60, D + 1);
        for (const s of feet.solids) {
          const { min, max } = s.boundingBox(); mine = t(mine.subtract(t(box(min[0] - c, -OB - 300, -60, max[0] + c, 0, D + 1).subtract(ground)))); const front = t(s.trimByPlane([0, 0, -1], 0.01)); if (front.isEmpty()) continue;
          const b = front.boundingBox(); mine = t(mine.subtract(box(b.min[0] - c, -OB - 300, -60, b.max[0] + c, b.max[1] + c, Math.max(0.1, b.max[2] + c))));
        }
        if (before - mine.volume() > 20) d.notes.push('Your ornament is cut back where the stand holds the frame.');
      }
      extra.push(mine);
    }
    if (extra.length) frame = union([frame, ...extra]);

    // The opening, the slope behind it and the recess for the back. Carvings
    // may lean in over the picture a little, also at 45 degrees.
    const lean = 6; const wall = Math.min(zc, za + p.cover + 0.5);
    const voids = loft([[-p.cover - lean, -40, 157], [-p.cover - lean, sight - lean - 0.03, 157], [-p.cover + 0.02, sight - 0.03, 157], [-p.cover + 0.02, D + 1, 157]]);
    // Each one starts just inside the last, so no two share an edge.
    const slope = (a: number, z0: number, b: number, z1: number, n: number) => voids.push(...loft([[a - 0.05, z0 - 0.05, n], [b, z1, n], [b, D + 1, n]]));
    if (d.stack + 0.28 <= SHELF) slope(-p.cover, za, R, za + p.cover + R, 163); else { slope(-p.cover, za, 0.5, wall, 163); slope(0.5, zc - R + 0.5, R, zc, 173); }

    // Where the catches of the back click home. `far` is a strip across the
    // outline at c, on the side `way`: bottom, top, left or right.
    // The straight sides of a heart: s runs up from its foot, r inwards from the edge of the back.
    type Strip = (s0: number, s1: number, r0: number, r1: number) => P2[];
    const slants: Record<string, Strip | undefined> = f?.lobe ? Object.fromEntries(([['slantR', 1], ['slantL', -1]] as const).map(([way, m]): [string, Strip] => [way, (s0, s1, r0, r1) => { const y0 = f.low!(R - gap); const q = rect(s0, r0, s1, r1).map(([s, r]): P2 => [m * (s - r) * Math.SQRT1_2, y0 + (s + r) * Math.SQRT1_2]); return m > 0 ? q : q.reverse(); }])) : {};
    const far = (way: string, c: number, half: number, g: number, deep = 3): P2[] => {
      const k = way === 'top' ? 1 : -1; const edge = way === 'top' ? f?.top : f?.bot;
      if (slants[way]) return slants[way](c - half, c + half, -g - gap, deep);
      if (round && way !== 'left' && way !== 'right') return hullPoly([...Array.from({ length: 9 }, (_, i): P2 => { const x = c - half + (half * i) / 4; return [x, edge!(x, R + g)]; }), ...[-half, 0, half].map((q): P2 => [c + q, edge!(c + q, R - deep)])]);
      const strip = way === 'left' ? rect(-CW - 9, c - half, -CW + deep, c + half) : way === 'right' ? rect(CW - deep, c - half, CW + 9, c + half) : k > 0 ? rect(c - half, CH - deep, c + half, CH + 9) : rect(c - half, -CH - 9, c + half, -CH + deep);
      return meet(around0(R + g), strip);
    };
    const pocket = (way: string, c: number, half: number, g: number) => voids.push(hull([...at(far(way, c, half, 0, 0.3), zc - g), ...at(far(way, c, half, g), zc), ...at(far(way, c, half, g), D - LEDGE)]));
    for (const l of d.latches) pocket(l.way || 'bottom', l.c, 5.4, HOOK + 0.35);
    for (const c of d.lugs) pocket('top', c, d.lugHalf + 0.4, LUG + 0.3);
    for (const l of d.snaps) for (const way of ['left', 'right']) voids.push(hull([...at(far(way, l.c, 5.4, 0, 0.3), zc - SNAP), ...at(far(way, l.c, 5.4, SNAP + 0.3), zc), ...at(far(way, l.c, 5.4, SNAP + 0.3), D - LEDGE - SNAP), ...at(far(way, l.c, 5.4, 0), D - LEDGE + 0.2)]));

    // Hanging: standard keyholes in the back of the top rail, with a sloped
    // roof so there is only a narrow strip to bridge.
    for (const [x, y, turn] of d.strips) for (const k of [-1, 1]) { const a = (turn * Math.PI) / 180; const v = (k * d.stripLong) / 2; voids.push(prism(stripAt([x - v * Math.sin(a), y + v * Math.cos(a), turn], 1.2), D - 1, D + 1)); } // two lines show where each sticky strip goes
    if (d.hook !== 'keyhole') hangers();
    else keyholes();
    if (d.side.length) { // the same hollows, moved out to the left edge and turned with it
      const n = voids.length; const lift = OX - OY; if (d.hook === 'keyhole') keyholes(d.side); else { const { cordY } = d; hangers(d.side, f ? (x, g) => f.side(x, g) - lift : undefined); d.sideCord = d.cordY; d.cordY = cordY; }
      for (let i = n; i < voids.length; i++) voids[i] = t(voids[i].translate([0, lift, 0]).rotate([0, 0, -90]));
    }
    function keyholes(list = d.hang) {
      for (const x of list) {
        const y0 = d.keyY; const y1 = y0 + KEY.drop; const c = (y: number, r: number, z: number) => at(circle(x, y, r, 32), z); const z0 = D - KEY.deep; const z1 = D - 0.8 - (KEY.head - KEY.shank); const z2 = D - 0.8; const zr = z0 - KEY.roof; const low = KEY.head - KEY.roof;
        voids.push(hull([...c(y0, low, zr), ...c(y0, KEY.head, z0), ...c(y0, KEY.head, D + 1)]));
        voids.push(hull([...c(y0, low, zr), ...c(y1, low, zr), ...c(y0, KEY.head, z0), ...c(y0, KEY.head, z1), ...c(y1, KEY.head, z0), ...c(y1, KEY.head, z1)]));
        voids.push(hull([...c(y0, KEY.head, z1), ...c(y1, KEY.head, z1), ...c(y0, KEY.shank, z2), ...c(y1, KEY.shank, z2)]));
        voids.push(hull([...c(y0, KEY.shank, z2 - 0.01), ...c(y1, KEY.shank, z2 - 0.01), ...c(y0, KEY.shank, D + 1), ...c(y1, KEY.shank, D + 1)]));
      }
    }

    // A way out for a cable, through the bottom rail.
    if (d.cableAt !== null) {
      const c = d.cableAt; const z0 = zc - Math.min(8, d.stack); const y0 = -OY - 20; const y1 = -H + 2;
      voids.push(hull([...at(rect(c - 3.5, y0, c + 3.5, y1), z0), ...at(rect(c - CABLE, y0, c + CABLE, y1), z0 + 3), ...at(rect(c - CABLE, y0, c + CABLE, y1), D + 1)]));
    }

    /** The other ways to hang: hollows in the back of the top rail, each with a sloped roof. */
    function hangers(list = d.hang, edge = f?.top) {
      const y0 = d.lowest; const h = d.reachX; const roof = (x0: number, x1: number, a: number, b: number, z: number, by = 2) => voids.push(hull([...at(rect(x0, a, x1, b), z), ...at(rect(x0, a, x1, b), z + 0.3), ...at(rect(x0 + by, a + by, x1 - by, b - by), z - by)]));
      if (d.hook === 'sawtooth') for (const x of list) {
        const z = D - SAW.deep; const top = y0 + SAW.tall; const n = Math.max(3, Math.round((2 * h) / SAW.step)); const s = (2 * h) / n;
        voids.push(prism(rect(x - h, y0, x + h, top), z, D + 1), ...Array.from({ length: n }, (_, i) => prism([[x - h + s * i, top - 0.1], [x - h + s * (i + 1), top - 0.1], [x - h + s * (i + 0.5), top + SAW.tooth]], z, D + 1))); roof(x - h, x + h, y0, top, z);
      }
      if (d.hook === 'cord') for (const x of list) { // the bar prints flat on the bed, and the cord goes round it
        const c = edge ? edge(x, G) : OY; const a = edge ? Math.max(...[-1, 0, 1].map((k) => edge(x + k * CORD.half, R) + 1), (edge(x, R) + c - CORD.tall) / 2) : (CH + OY - CORD.tall) / 2; const z = D - CORD.deep; const b = a + CORD.tall; d.cordY = a + CORD.tall / 2;
        const u = CORD.half; voids.push(prism(rect(x - u, a, x + u, b), z, D - CORD.thick), prism(rect(x - u, a, x - CORD.bar, b), D - CORD.thick - 0.1, D + 1), prism(rect(x + CORD.bar, a, x + u, b), D - CORD.thick - 0.1, D + 1)); roof(x - u, x + u, a, b, z);
      }
      if (d.hook === 'bar') for (const x of d.hang) { // wide enough for the bar to go in, then the frame drops onto its slope
        const T = RAIL.thick + 0.4; const e = h + RAIL.side; const open = y0 + RAIL.low + RAIL.thick + RAIL.slack; d.barY = open - RAIL.low - 0.12;
        voids.push(hull([...at(rect(x - e, y0, x + e, open), D + 1), ...at(rect(x - e, y0, x + e, open), D), ...at(rect(x - e, y0, x + e, open + T), D - T)])); roof(x - e, x + e, y0, open + T, D - T);
      }
    }

    /** Grooves for the grain or pattern, following the moulding. */
    function pattern(): Solid[] {
      const lift = (u: number, w = 0) => Math.min(heightAt(d.shape, u - w), heightAt(d.shape, u), heightAt(d.shape, u + w));
      const gouge = (line: P3[], to: (x: number, v: number) => P3, deep: number) => t(new Manifold(new M.Mesh(gutter(line, (x, v) => { const [q, r, u] = to(x, v); return [q, r, lift(u, 0.3)]; }, deep))));
      if (p.edge === 'line') { // two fine lines, inside and outside
        return [0.22, 0.78].map((v) => { const u = v * rail; const z = heightAt(d.shape, u); const c = (g: number) => inset(d, u - g, 113).flat(); const top = Math.min(lift(u, 1), z) - 0.5; if (f) return t(union(loft([[G - u + 1.1, top, 113], [G - u + 1, z, 113], [G - u + 0.2, z + 1, 113]])).subtract(union(loft([[G - u - 1.1, top - 0.1, 113], [G - u - 1, z, 113], [G - u - 0.2, z + 1.1, 113]])))); const out = hull([...at(c(1.1), top), ...at(c(1), z), ...at(c(0.2), z + 1)]); const inn = hull([...at(c(-1.1), top - 0.1), ...at(c(-1), z), ...at(c(-0.2), z + 1.1)]); return t(out.subtract(inn)); });
      }
      const flute = p.edge === 'ridge';
      if (!flute && !grained(p.edge)) return [];
      const list: Solid[] = []; const u0 = rail / 2; const half = rail / 2 - 1.1; const rows = [[0, 1, OX, OY], [0, -1, OX, OY], [1, 0, OY, OX], [-1, 0, OY, OX]];
      if (flute) { // hollows across the rail
        const a = 0.3 * rail; const b = 0.8 * rail; const step = 5.2; const across = (to: (u: number) => P3) => gouge([a, a + 1.6, (a + b) / 2, b - 1.6, b].map((u, i): P3 => [u, 0, i % 4 ? 1.35 : 0.4]), to, 1);
        if (f && !smooth) for (const q of f.ride(G - u0)) { const keep = q.ends!.map((k) => 1 + (k > 0 ? 0.3 * k : -0.2 * k) * rail); const room = q.length - keep[0] - keep[1]; const n = Math.floor(room / step); for (let i = 0; i <= n; i++) { const x = -q.length / 2 + keep[0] + (room - n * step) / 2 + i * step; list.push(across((u) => [...q.to(x, u0 - u), u])); } }
        else if (round) for (const { p: q, n } of f!.beads(G - u0, step)) list.push(across((u) => [q[0] + n[0] * (u0 - u), q[1] + n[1] * (u0 - u), u]));
        else for (const [nx, ny, Lx, O] of rows) { const len = Lx - rail - 1; const k = Math.floor(len / step); for (let i = -k; i <= k; i++) list.push(across((u) => (nx ? [nx * (O - u), i * step, u] : [i * step, ny * (O - u), u]))); }
        return list;
      }
      const deep = p.edge === 'reeded' || p.edge === 'diamond' ? 0.9 : 0.7;
      if (f && !smooth) { // each stretch has its own grain up to the mitre, with the joint cut in
        f.ride(G - u0).forEach((q, i) => { const [k0, k1] = q.ends!; const L = q.length / 2 - 1; for (const l of grain(p.edge, q.length + 2 * half, half, i + 1)) { let cur: P3[] = []; const end = () => { if (cur.length > 1) list.push(gouge(cur, (x, v) => [...q.to(x, v), u0 - v], deep)); cur = []; }; for (const e of l) if (e[0] > -L - e[1] * k0 && e[0] < L + e[1] * k1) cur.push(e); else end(); end(); } });
        const n = 14; f.corners(0).forEach((_, i) => list.push(gouge(Array.from({ length: n + 1 }, (_, k): P3 => [0.8 + ((rail - 1.6) * k) / n, 0, 0.5]), (u) => [...f.corners(G - u)[i], u], 0.7))); return list;
      }
      if (round) { const [ride] = f!.ride(G - u0); return grain(p.edge, ride.length, half, 1).map((l) => gouge(l, (x, v) => [...ride.to(x, v), u0 - v], deep)); }
      // Each rail has its own grain, trimmed to the mitre, with the joint cut in.
      rows.forEach(([nx, ny, Lx, O], i) => {
        const to = (x: number, v: number): P3 => (nx ? [nx * (O - u0 + v), x, u0 - v] : [x, ny * (O - u0 + v), u0 - v]); const lines = grain(p.edge, 2 * (Lx - u0) + 2 * half, half, i + 1); const inner = Lx - u0 - 1;
        for (const l of lines) { let cur: P3[] = []; const end = () => { if (cur.length > 1) list.push(gouge(cur, to, deep)); cur = []; }; for (const q of l) if (Math.abs(q[0]) < inner + q[1]) cur.push(q); else end(); end(); }
      });
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([sx, sy], i) => { if (LOBED.includes(p.corners[SX.findIndex((v, k) => v === sx && SY[k] === sy)])) return; const n = 14; list.push(gouge(Array.from({ length: n + 1 }, (_, k): P3 => [0.8 + ((rail - 1.6) * k) / n, 0, 0.5]), (u) => [sx * (OX - u), sy * (OY - u), u], 0.7)); });
      return list;
    }
    /** Raised rows that run round the picture. */
    function beads(): Solid[] {
      const kind = p.edge; if (!ROWS.includes(kind)) return []; if (kind === 'duo') return [...row('rope', 0.13), ...row('pearl', 0.89)]; if (kind === 'vine') return [...row('vine', 0.4125), ...row('pearl', 0.915)];
      return row(kind, { pearl: 0.89, rope: 0.89, leaf: 0.66, egg: 0.62, scroll: 0.55 }[kind]!);
    }
    function row(kind: string, part: number) { // `part` is how far in from the outside edge it runs
      const k = Math.min(1.5, rail / 20); const u0 = part * rail; const r = 1.75 * k; const list: Solid[] = []; const high = (u: number) => heightAt(d.shape, Math.max(0, Math.min(rail, u)));
      const step = { pearl: 2 * r + 0.35, rope: 1.5 * r, leaf: 6.4 * k, egg: 5.6 * k, scroll: 17 * k, vine: 0.52 * rail }[kind]!;
      const dome = (poly: P2[], z: number, h: number, low: number, top?: Top) => hull(heap(poly, z, h, Math.max(low, z + 0.5), top));
      // One shape at (a, b): a along the rail from the middle of its step, b outwards. It follows the moulding under it.
      const put = (to: To, q: P2[], h: number, top?: Top) => { const us = q.map((v) => u0 - v[1]); const c = us.reduce((x, y) => x + y, 0) / us.length; return dome(q.map(([a, b]) => to(a, b)), high(c) + 0.2, h, 0.8 + Math.max(...us.map(high), high(c - r), high(c + r)), top); };
      const cap = (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) => hullPoly([...circle(x0, y0, r0, 12), ...circle(x1, y1, r1, 12)]);
      const one = (to: To, i = 0): Solid[] => {
        if (kind === 'pearl') { const z = high(u0) + 0.2; return [dome(circle(0, 0, r, 14).map(([a, b]) => to(a, b)), z, r, 0.8 + Math.max(...[-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((f) => high(u0 + f * r))))]; }
        if (kind === 'rope') { const z = high(u0) + 0.2; return [dome(circle(0, 0, 1, 14).map(([a, b]) => { const [e, f] = [a * r * 1.7, b * r * 0.85]; return to(e * 0.66 - f * 0.75, e * 0.75 + f * 0.66); }), z, r * 0.95, 0.8 + Math.max(...[-1.5, -1, -0.5, 0, 0.5, 1, 1.5].map((f) => high(u0 + f * r))))]; }
        if (kind === 'leaf') { const h = 0.17 * rail; return [dome([[0, -h], [step! * 0.3, -h * 0.55], [step! * 0.45, 0], [step! * 0.4, h * 0.7], [step! * 0.2, h], [-step! * 0.2, h], [-step! * 0.4, h * 0.7], [-step! * 0.45, 0], [-step! * 0.3, -h * 0.55]].map(([a, b]) => to(a, b)), high(u0 - h * 0.5), 0.6 + p.relief * 0.35, Math.max(high(u0 - h), high(u0 + h)) + 0.8)]; }
        if (kind === 'egg') return [put(to, circle(0, 0, 1, 18).map(([a, b]): P2 => [a * step! * 0.33, b * 0.165 * rail - 0.02 * rail * a * a]), 0.5 + p.relief * 0.4), put(to, [[step! * 0.5 - 0.55, 0.15 * rail], [step! * 0.5 + 0.55, 0.15 * rail], [step! * 0.5 + 0.3, -0.16 * rail], [step! * 0.5 - 0.3, -0.16 * rail]], 0.35 + p.relief * 0.22, 'sharp')];
        if (kind === 'vine') { // curls that turn up and down by turns, each with two leaves running off it
          const h = 0.165 * rail; const m = i % 2 ? -1 : 1; const q = (a: number, b: number): P2 => [a * step!, b * h * m]; const w = 0.039 * rail; const out: Solid[] = []; const line = (pts: P3[], tall: number) => { for (let j = 1; j < pts.length; j++) { const [a, b] = [pts[j - 1], pts[j]]; out.push(put(to, cap(...q(a[0], a[1]), w * a[2], ...q(b[0], b[1]), w * b[2]), tall)); } };
          line(Array.from({ length: 9 }, (_, j): P3 => { const s = j / 8; const c = Math.PI * (1.12 - 1.5 * s); return [-0.02 + 0.5 * Math.cos(c) * (1 - 0.18 * s), -0.72 + 1.45 * Math.sin(Math.min(Math.PI, Math.max(0, c))), 0.75 + 0.5 * Math.sin(Math.PI * s)]; }), 0.7 + p.relief * 0.3);
          line(Array.from({ length: 9 }, (_, j): P3 => { const s = j / 8; const c = 0.35 * Math.PI - 1.75 * Math.PI * s; const g = 1 - 0.62 * s; return [0.2 + 0.2 * g * Math.cos(c), -0.12 + 0.62 * g * Math.sin(c), 1.05 - 0.2 * s]; }), 0.7 + p.relief * 0.3); out.push(put(to, circle(...q(0.2, -0.12), 1.7 * w, 14), 0.8 + p.relief * 0.36));
          for (const [x, y, dx, dy, wide] of [[-0.44, -0.62, 0.36, 0.62, 1.5], [-0.2, 0.1, 0.3, -0.62, 1.25], [0.34, 0.35, 0.24, 0.45, 1.2]]) out.push(put(to, cap(...q(x, y), 0.5 * w, ...q(x + dx * 0.55, y + dy * 0.55), wide * w), 0.7 + p.relief * 0.34), put(to, cap(...q(x + dx * 0.55, y + dy * 0.55), wide * w, ...q(x + dx, y + dy), 0.4 * w), 0.7 + p.relief * 0.34));
          return out;
        }
        // A vine that winds from side to side, with a bud in every bend and leaves off the stem.
        const A = 0.115 * rail; const wave = (x: number) => A * Math.sin((2 * Math.PI * (x + step! / 2)) / step!); const n = 8; const out: Solid[] = [];
        for (let j = 0; j < n; j++) { const [x0, x1] = [-step! / 2 + (step! * j) / n, -step! / 2 + (step! * (j + 1)) / n]; out.push(put(to, cap(x0, wave(x0), 0.8 * k, x1, wave(x1), 0.8 * k), 0.55 + p.relief * 0.14)); }
        for (const s of [-1, 1]) { const x = (s * step!) / 4; out.push(put(to, circle(x, s * A * 0.35, 1.5 * k, 14), 0.5 + p.relief * 0.3), put(to, cap(x + 2.1 * k, s * 1.55 * A, 0.95 * k, x + 4.6 * k, s * 1.1 * A, 0.35 * k), 0.5 + p.relief * 0.22), put(to, cap(x - 2.1 * k, s * 1.55 * A, 0.95 * k, x - 4.2 * k, s * 1.9 * A, 0.35 * k), 0.5 + p.relief * 0.22)); }
        return out;
      };
      const whole = ['scroll', 'egg', 'vine'].includes(kind); // these come in full steps, the others sit on the mitre
      if (round) {
        if (!whole) { for (const { p: q, n: [nx, ny], corner } of f!.beads(G - u0, step)) if (!corner || kind !== 'leaf') list.push(...one((a, b) => [q[0] - ny * a + nx * b, q[1] + nx * a + ny * b])); return list; }
        for (const ride of f!.ride(G - u0)) { const n = Math.max(1, Math.round(ride.length / step!)); const by = ride.length / n; for (let i = 0; i < n; i++) { const c = -ride.length / 2 + by * (i + 0.5); list.push(...one((a, b) => ride.to(c + (a * by) / step!, b))); } } return list;
      }
      for (const [nx, ny, Lx, O] of [[0, 1, OX, OY], [0, -1, OX, OY], [1, 0, OY, OX], [-1, 0, OY, OX]]) {
        const len = Lx - u0; const n = Math.max(1, Math.round((2 * len) / step!)); const by = (2 * len) / n; const at0 = (c: number, m = 1): To => (a, b) => (nx ? [nx * (O - u0 + b), c + a * m * nx] : [c - a * m * ny, ny * (O - u0 + b)]);
        if (whole) { for (let i = 0; i < n; i++) list.push(...one(at0(-len + by * (i + 0.5), by / step!))); continue; }
        for (let i = nx ? 1 : 0; i <= (nx ? n - 1 : n); i++) { if (kind === 'leaf' && (i === 0 || i === n)) continue; list.push(...one(at0(-len + by * i))); }
      }
      return list;
    }
    frame = t(frame.subtract(union(voids)));
    const bits = frame.decompose().map(t); if (bits.length > 1) frame = biggest(bits); // chips cut free by the grain

    // --- jigsaw cuts ----------------------------------------------------------
    // A cut is a straight line with a round tab wherever it crosses material.
    // The tab goes all the way through, so pieces drop together from behind.
    const knobAt = (c: number, v: number, up: boolean, w: number, grown: number) => { // tab pointing to the + side
      const r = w / 2 + grown; const n = w * 0.3 + grown; const mid = KNOB - w / 2;
      const put = (poly: P2[]) => poly.map(([a, q]): P2 => (up ? [v - q, c + a] : [c + a, v + q]));
      return union([prism(put(circle(mid, 0, r, 36)), -30, D + 2), prism(put(rect(-1, -n, mid, n)), -30, D + 2)]);
    };
    const jigsaw = (list: Solid[], cutsAt: number[], up: boolean, knobs: number[], w: number, slack: number) => {
      let rest = list; const out: Solid[] = []; const n: P3 = up ? [0, 1, 0] : [1, 0, 0]; const back = n.map((v) => -v) as P3;
      for (const c of cutsAt) {
        const male = union(knobs.map((v) => knobAt(c, v, up, w, 0))); const female = union(knobs.map((v) => knobAt(c, v, up, w, slack)));
        const next: Solid[] = [];
        for (const m of rest) {
          let lo = t(m.trimByPlane(back, -(c - slack / 2))); let hi = t(t(m.trimByPlane(n, c + slack / 2)).subtract(female));
          // A cut through a carving can leave a crumb on the wrong side. Keep
          // it on the piece it still touches across the cut.
          const crumbs = (q: Solid) => q.decompose().map(t).filter((x) => x.volume() < 700);
          const a = crumbs(hi); const b = crumbs(lo);
          if (a.length) { lo = union([lo, ...crumbs(t(t(m.trimByPlane(n, c - 1)).subtract(female)))]); hi = t(hi.subtract(union(a))); }
          if (b.length) { hi = union([hi, ...crumbs(t(m.trimByPlane(back, -(c + 1))))]); lo = t(lo.subtract(union(b))); }
          if (!lo.isEmpty()) out.push(t(union([lo, t(male.intersect(m))]))); if (!hi.isEmpty()) next.push(hi);
        }
        rest = next;
      }
      return out.concat(rest);
    };
    const flat2 = (q: P2[][]) => t(new CrossSection(q, 'NonZero'));
    const apart = (list: Solid[]) => list.flatMap((m) => m.decompose().map(t)).filter((m) => m.volume() > 1);
    type Edge = (v: number, g?: number) => number;
    let pieces = [frame]; let first: number[] = []; // the numbers of the pieces that go down first
    if (d.split) {
      // Each piece is what stands on the ground between two cuts. Tabs stay behind the face, so from the front a joint is
      // one thin line. They go in from behind, so the pieces take turns: one has two pockets, the next two tabs.
      const slack = gap * 0.6; const far = 2 * Math.max(OX, OY, OB) + 100; const js = d.joints; const next = (i: number) => (i + 1) % js.length;
      const tab = (k: number, grown: number) => { const { p: [x, y], n: [a, b], w } = js[k]; const way = k % 2 ? -1 : 1; const long = Math.min(KNOB, w * 0.72); const r = w / 2 + grown; const h = w * 0.3 + grown; const put = (q: P2[]) => q.map(([u, v]): P2 => [x - b * u * way + a * v, y + a * u * way + b * v]); return t(t(flat2([put(circle(long - w / 2, 0, r, 36))]).add(flat2([put(rect(-1, -h, long - w / 2, h))]))).extrude(D + 2 - d.tabZ - (grown ? 0 : TAB_ROOM))).translate([0, 0, d.tabZ + (grown ? 0 : TAB_ROOM)]); };
      const pockets = js.map((_, k) => t(tab(k, slack))); const tabs = js.map((_, k) => t(t(tab(k, 0)).intersect(frame)));
      const ends = (i: number) => [i, next(i)].map((k) => ({ k, mine: (k % 2 ? k : (k + js.length - 1) % js.length) === i })); // the cuts at either end of a piece, and whether the tab there is its own
      const ground = js.map((j, i) => flat2([between(j, js[next(i)], far)]));
      const stand2 = (cs: CrossSection) => t(frame.intersect(t(t(cs.extrude(D + 62)).translate([0, 0, -60]))));
      const shaped = (i: number, by: number) => ends(i).filter((e) => !e.mine).reduce((m, e) => t(m.subtract(pockets[e.k])), stand2(t(ground[i].offset(by, 'Miter', 4))));
      const loose = (m: Solid) => m.decompose().map(t).filter((x) => x.volume() < 700);
      const whole = js.map((_, i) => shaped(i, -slack / 2));
      pieces = whole.map((m, i) => {
        // A cut through a carving can leave a crumb on the wrong side. Keep it on the piece it still touches across the cut.
        const crumbs = loose(m); const main = crumbs.length ? t(m.subtract(union(crumbs))) : m; const more = ends(i).filter((e) => e.mine).map((e) => tabs[e.k]);
        for (const k of [next(i), (i + js.length - 1) % js.length]) if (loose(whole[k]).length) { const mine = t(ground[i].offset(1, 'Miter', 4)); more.push(...loose(shaped(k, 1)).filter((x) => t(x.intersect(stand2(mine))).volume() > 0.01)); }
        return union([main, ...more]);
      });
      const mid2 = (m: Solid) => { const b = m.boundingBox(); return [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2]; };
      const rank = pieces.flatMap((m, i) => apart([m]).map((q) => [q, mid2(q), i] as const)).sort((a, b) => (Math.abs(b[1][1] - a[1][1]) > 30 ? b[1][1] - a[1][1] : b[1][0] - a[1][0])); pieces = rank.map((x) => x[0]);
      first = js.map((_, i) => i).filter((i) => i % 2 === 0).map((i) => rank.findIndex((x) => x[2] === i) + 1); if (js.length % 2 === 0) first.sort((a, b) => a - b); // with an odd number, the last of them goes on top of the first
    }
    const clear = 14 + (d.art.length ? 32 * d.s : 0); // room inside an uncut frame for small parts
    const hole = [2 * (W - p.cover), 2 * (H - p.cover)].map((v) => v * (({ rect: 1, heart: 0.42 } as Record<string, number>)[p.shape] || 0.7) - clear) as P2;
    numbered(pieces, 'frame', 'Frame', 'frame', { flip: true, hole: pieces.length > 1 ? null : hole }, 'Frame piece');

    // --- the back ------------------------------------------------------------
    // A plate that drops into the recess. Tongues on top go in first, then the
    // bottom presses in until the latches click. A fingertip pulls them open.
    const top = D - 0.2; const { x: E, t: F, b: FB } = f ? f.ext(R - gap) : { x: CW - gap, t: CH - gap, b: CH - gap }; const flat = (list: P2[][]) => t(new CrossSection(list, 'Positive')); const solid = (cs: CrossSection, z0 = zc, z1 = top) => t(t(cs.extrude(z1 - z0)).translate([0, 0, z0]));
    const plate = flat([around0(R - gap)]); const ring = (a: number, b: number) => t(flat([around0(R - gap - a)]).subtract(flat([around0(R - gap - b)])));
    let sheet = plate; const hooks: Solid[] = []; const keepOff: Four<number>[] = []; const firm: (P2[] | undefined)[] = []; // round each latch, as a box and, where it is slanted, as it lies
    const latch = (way: string, { c, dir, long }: Latch, snap = false) => {
      const slant = slants[way]; const edge = way !== 'bottom' ? E : f ? -f.bot(c, R - gap) : F; const half = snap ? 6 : PAD; const tall = snap ? 5 : TAB; const reach = snap ? SNAP : HOOK;
      // s runs along the edge, r inwards from it
      const area = (s0: number, s1: number, r0: number, r1: number) => { const [a, b] = [Math.min(s0, s1), Math.max(s0, s1)]; return flat([slant ? slant(a, b, r0, r1) : way === 'bottom' ? rect(a, -edge + r0, b, -edge + r1) : way === 'left' ? rect(-E + r0, a, -E + r1, b) : rect(E - r1, a, E - r0, b)]); };
      const root = c - dir * long; const travel = reach + 0.6; const lots = 60;
      const beam = t(ring(0, BEAM).intersect(area(root - dir * 3, c, -lots, round ? lots * 0.6 : 20))); const slot = t(ring(BEAM, BEAM + travel).intersect(area(root, c, -lots, round ? lots * 0.6 : 20)));
      const pad = t(area(c - half, c + half, -9, tall).intersect(plate)); const room = area(c - half - 1, c + half + 1, -9, tall + travel);
      sheet = t(sheet.subtract(t(room.add(slot))));
      let tongue = t(pad.add(beam)); if (!snap) tongue = t(tongue.subtract(flat([slant ? circle(...slant(c, c + 1, tall - 6.3, tall)[way === 'slantR' ? 0 : 3], 4.4, 32) : circle(c, -edge + tall - 6.3, 4.4, 32)])));
      sheet = t(sheet.add(tongue));
      const nose = (g: number) => far(way, c, 5, (g || -0.1) - gap, 2.5);
      hooks.push(hull(snap ? [...at(nose(0), zc), ...at(nose(reach), zc + reach), ...at(nose(reach), D - LEDGE - reach - 0.25), ...at(nose(0), D - LEDGE - 0.25)] : [...at(nose(0), zc), ...at(nose(reach), zc + reach), ...at(nose(reach), D - LEDGE - 0.25)]));
      firm.push(slant && slant(Math.min(root, c - half) - 4, Math.max(root, c + half) + 4, 0, tall + 4));
      keepOff.push(slant ? ((q) => [Math.min(...q.map((v) => v[0])), Math.min(...q.map((v) => v[1])), Math.max(...q.map((v) => v[0])), Math.max(...q.map((v) => v[1]))])(slant(Math.min(root, c - half) - 4, Math.max(root, c + half) + 4, 0, tall + 4)) : way === 'bottom' ? [Math.min(root, c - half) - 8, -FB - 1, Math.max(root, c + half) + 8, -edge + tall + 5] : way === 'left' ? [-E - 1, Math.min(root, c) - 9, -E + 10, c + 12] : [E - 10, Math.min(root, c) - 9, E + 1, c + 12]);
    };
    for (const l of d.latches) latch(l.way || 'bottom', l); for (const l of d.snaps) { latch('left', l, true); latch('right', l, true); }
    for (const c of d.lugs) hooks.push(hull([...at(far('top', c, d.lugHalf, LUG - gap - 0.7, 2.5), zc), ...at(far('top', c, d.lugHalf, LUG - gap, 2.5), zc + 0.7), ...at(far('top', c, d.lugHalf, LUG - gap, 2.5), D - LEDGE - 0.25)]));
    let back = union([solid(sheet), ...hooks]);
    const holes = [];
    // The maker's mark goes in the piece nearest the middle, facing whoever opens the back.
    const inmost = (list: number[], half: number) => [-half, ...list, half].slice(0, -1).map((v, i) => [v, [...list, half][i]]).sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))[0];
    const [mx0, mx1] = inmost(d.backX, E); const [my0, my1] = inmost(d.backY, F); let [mx, my] = [(mx0 + mx1) / 2, (my0 + my1) / 2]; let big = 1;
    if (f && !smooth) { // a spot that is well inside the outline, off the cuts and off the latches
      const [p0, p1] = [my, mx]; let best = null; const open = (x: number, y: number) => f.inside(x, y, R - gap - 4) && x > mx0 + 9 * Number(!!d.backX.length) && x < mx1 - 9 * Number(!!d.backX.length) && !keepOff.some(([a, b, c, e]) => x > a && x < c && y > b && y < e);
      for (; big > 0.2 && !best; big *= best ? 1 : 0.85) for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const [x, y] = [p1 + (i * (mx1 - mx0)) / 18, p0 + (j * (my1 - my0)) / 18]; const far = Math.hypot(x - p1, y - p0); if (best && far >= best[0]) continue; const q = mark((mx1 - mx0) * 0.6 * big, (my1 - my0) * 0.4 * big).flat(); if (q.length && q.every(([a, b]) => open(x - a, y + b) && y + b > my0 + 9 * Number(!!d.backY.length) && y + b < my1 - 9 * Number(!!d.backY.length))) best = [far, x, y, big]; }
      if (best) [, mx, my, big] = best;
    }
    const sign = mark((mx1 - mx0) * 0.6 * big, (my1 - my0) * 0.4 * big).map((q) => q.map(([x, y]): P2 => [mx - x, my + y]).reverse());
    if (sign.length) { const xs = sign.flat().map((q) => q[0]); const ys = sign.flat().map((q) => q[1]); keepOff.push([Math.min(...xs) - 2, Math.min(...ys) - 2, Math.max(...xs) + 2, Math.max(...ys) + 2]); holes.push(t(t(t(new CrossSection(sign, 'NonZero')).extrude(MARK + 1)).translate([0, 0, zc - 1]))); }
    const spots = (...ends: number[]) => ends.slice(1).flatMap((v, i) => { const h = v - ends[i]; const k = Math.max(1, Math.round(h / 90)); return Array.from({ length: k }, (_, j) => ends[i] + (h * (j + 0.5)) / k); }); // tabs centred on each stretch, never on a crossing
    const upright = (c: number) => { const [a, b] = f ? [f.bot(c, R - gap), f.top(c, R - gap)] : [-F, F]; return spots(a, ...d.backY.filter((y) => y > a + 20 && y < b - 20), b); }; const across = (c: number) => { const e = f?.lobe ? f.side(c, R - gap) : E; return spots(-e, ...d.backX.filter((x) => Math.abs(x) < e - 20), e); };
    if (p.light) { // a honeycomb, cut off where the back has to stay solid: round its edge, and at the latches, tongues, mark and joints
      const far = E + F + FB; const edge = (x: number) => (f ? f.top(x, R - gap) : F); const w = 9 / 2 + NET.wall;
      const stay = [...keepOff.filter((_, i) => !firm[i]), ...d.lugs.map((x) => [x - 12, edge(x) - 16, x + 12, far]), ...(d.hook === 'keyhole' ? [...d.hang.map((x) => [x - 9, d.keyY - 10, x + 9, far]), ...d.side.map((y) => [d.keyY + OX - OY - 10, -y - 9, far, 9 - y])] : []),
        ...d.backX.flatMap((c) => [[c - NET.wall, -far, c + NET.wall, far], ...upright(c).map((v) => [c - NET.wall, v - w, c + KNOB + NET.wall, v + w])]), ...d.backY.flatMap((c) => [[-far, c - NET.wall, far, c + NET.wall], ...across(c).map((v) => [v - w, c - NET.wall, v + w, c + KNOB + NET.wall])])];
      const pitch = NET.cell + NET.rib; const row = pitch * 0.866; const r = NET.cell / Math.sqrt(3); const hex: P2[][] = []; const n = Math.ceil((2 * far) / row); // three ribs meet under the mark, so it never hangs loose
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = mx + (i + (j % 2 ? 0.5 : 0)) * pitch; const y = my - pitch / Math.sqrt(3) + j * row; if (Math.abs(x) < E + pitch && y < F + pitch && y > -FB - pitch) hex.push(Array.from({ length: 6 }, (_, k): P2 => [x + r * Math.cos((k * Math.PI) / 3 + Math.PI / 6), y + r * Math.sin((k * Math.PI) / 3 + Math.PI / 6)])); }
      const open = t(t(flat([around0(R - gap - NET.edge)]).subtract(t(flat([...stay.map(([a, b, c, e]) => rect(a, b, c, e)), ...firm.filter((q) => q !== undefined)])))).intersect(flat(hex)));
      const soft = t(t(open.offset(-2.5, 'Round', 2, 24)).offset(2.5, 'Round', 2, 24)); // round corners, and nothing too narrow to be worth it
      const worth = soft.decompose().map(t).filter((q) => q.area() > 60); if (worth.length) holes.push(...worth.map((q) => solid(q, zc - 1, D + 1)));
    }
    if (d.hook === 'keyhole' && !f?.lobe && d.tuck > KEY.wall - 0.4) for (const [x, y] of [...d.hang.map((v) => [v, d.keyY]), ...d.side.map((v) => [d.keyY + OX - OY, -v])]) holes.push(prism(circle(x, y, KEY.head + 0.4, 32), zc - 1, D + 1));
    if (holes.length) back = t(back.subtract(union(holes)));
    let backs = [back];
    if (d.backX.length || d.backY.length) {
      for (const c of d.backY) backs = jigsaw(backs, [c], true, across(c), 9, gap * 0.6);
      for (const c of d.backX) backs = jigsaw(backs, [c], false, upright(c), 9, gap * 0.6);
      backs = apart(backs);
    }
    numbered(backs, 'back', 'Back', 'back', {}, 'Back piece');

    // --- the mat -----------------------------------------------------------------
    // A flat border with a sloped opening. The picture lies in a shallow pocket
    // on its back, so it sits straight by itself. It prints face down.
    if (p.mat) {
      const z0 = pic + p.pane + 0.04; const z1 = z0 + MAT; const { set } = d; const several = set.at.length > 1;
      interface Cut { c: number; gap?: boolean } // `gap`: it runs between two pictures
      const pf = outlineOf(p.shape, p.w, p.h); const own = (g: number, n: number, [x, y]: P2) => (pf ? pf.poly(g, n) : rect(x - p.w / 2 - g, y - p.h / 2 - g, x + p.w / 2 + g, y + p.h / 2 + g));
      const card = t(prism(around0(-0.15), z0, z1 + d.rim).subtract(union(set.at.flatMap((c) => [...(pf ? loft([[-LAP + BEVEL + 0.01, z0 - 0.01, 143], [-LAP, z0 + BEVEL, 143], [-LAP, z1 + 1, 143]], pf) : [hull([...at(own(-LAP + BEVEL + 0.01, 143, c), z0 - 0.01), ...at(own(-LAP, 143, c), z0 + BEVEL), ...at(own(-LAP, 143, c), z1 + 1)])]), prism(own(0.4, 151, c), z1, z1 + d.rim + 1)]))));
      // Between the pictures is the best place to cut, then straight through the windows, never along an edge.
      const cutsOf = (half: number, n: number, size: number): Cut[] => {
        const step = size + p.between; const mid = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step); const gaps = mid.slice(1).map((v) => v - step / 2 - KNOB / 2);
        const only = [-1e3, ...gaps, 1e3].slice(0, -1).map((v, i): P2 => [v + 0.6, [...gaps, 1e3][i] - 0.6]); const clear = mid.flatMap((v) => [v - size / 2, v + size / 2]).map((v): P2 => [v - 12, v + 12]);
        const a = cuts(half, 0, 0, d.usable, only); const list = a.ok ? a : cuts(half, 0, 0, d.usable, clear);
        return list.at.map((c) => ({ c, gap: gaps.some((g) => Math.abs(g - c) < 1.2) }));
      };
      const plain = (list: number[]) => list.map((c): Cut => ({ c })); const cx = several ? cutsOf(W, set.cols, p.w) : plain(cutUp(-W, W)); const cy = several ? cutsOf(H, set.rows, p.h) : plain(cutUp(f ? -f.ext(0).b : -H, H)); let mats = [card];
      if (several && (cx.length || cy.length)) { // tabs in the border and between the pictures, clear of where two cuts cross
        const edge = d.wider + LAP - BEVEL; const w = Math.min(9, edge * 0.55, (p.between + 2 * (LAP - BEVEL)) * 0.55);
        const tabs = ({ gap: open }: Cut, half: number, n: number, size: number, other: Cut[]) => { const step = size + p.between; const list = [half - edge / 2, edge / 2 - half]; for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * step; if (open) list.push(v); if (i) list.push(v - step / 2); } return list.filter((v) => other.every((o) => Math.abs(o.c - v) > w / 2 + KNOB + 3)); };
        for (const c of cy) mats = jigsaw(mats, [c.c], true, tabs(c, W, set.cols, p.w, cx), w, 0.16); for (const c of cx) mats = jigsaw(mats, [c.c], false, tabs(c, H, set.rows, p.h, cy), w, 0.16); mats = apart(mats);
      } else if (cx.length || cy.length) { // jigsaw tabs in the middle of the border
        const thickness = d.wider + LAP - BEVEL; const w = Math.min(9, thickness * 0.55); const t0 = KNOB - w / 2; const mid = (q: Edge, c: number) => (q(c, -thickness / 2) + q(c + t0, -thickness / 2)) / 2;
        for (const { c } of cy) { const x = f ? mid(f.side, c) : W - thickness / 2; mats = jigsaw(mats, [c], true, [x, -x], w, 0.16); } for (const { c } of cx) mats = jigsaw(mats, [c], false, f ? [mid(f.top, c), mid(f.bot, c)] : [H - thickness / 2, thickness / 2 - H], w, 0.16); mats = apart(mats);
      }
      numbered(mats, 'mat', 'Mat', 'mat', {}, 'Mat piece');
    }

    const slice = (list: Solid[], cutsAt: number[], n: P3) => {
      let rest = list; const out: Solid[] = [];
      for (const c of cutsAt) {
        const next: Solid[] = [];
        for (const m of rest) {
          const lo = t(m.trimByPlane(n.map((v) => -v) as P3, -(c - 0.1))); const hi = t(m.trimByPlane(n, c + 0.1));
          if (!lo.isEmpty()) out.push(lo); if (!hi.isEmpty()) next.push(hi);
        }
        rest = next;
      }
      return out.concat(rest);
    };
    // --- the board and clamp for a cloth -----------------------------------------
    // The cloth goes over the board's front, round its wall and down inside it.
    // The clamp is a ring that is a little wider at the back, so it pulls the
    // cloth tight as it is pushed in. The closed back keeps it there. Both print
    // as they lie, face down.
    if (p.holds === 'cloth') {
      const th = p.thick; const z0 = pic + (p.mat ? p.pane + MAT + 0.04 : 0) + th; const z1 = z0 + BOARD; const [A, B] = [p.w / 2 - th - 0.2, p.h / 2 - th - 0.2];
      const cut = (v: number, a: number, b: number): P2[] => (v > 0 ? [[-a + v, -b], [a - v, -b], [a, -b + v], [a, b - v], [a - v, b], [-a + v, b], [-a, b - v], [-a, -b + v]] : rect(-a, -b, a, b));
      const pf = outlineOf(p.shape, p.w, p.h); const shape = (g: number, v = 1.2) => (p.shape === 'arch' ? meet(pf!.poly(-th - 0.2 - g, 143), cut(v, A - g, B - g)) : pf ? pf.poly(-th - 0.2 - g, 143) : cut(v, A - g, B - g));
      let boards = [t(hull([...at(shape(0.5), z0), ...at(shape(0), z0 + 0.5), ...at(shape(0), z1)]).subtract(prism(shape(RIM, 0.6), z0 + FACE, z1 + 1)))];
      const cx = cutUp(-A, A); const cy = cutUp(-B, B); const ways = (v: number, n: number) => (n ? [-0.7, -0.28, 0.28, 0.7] : [-0.5, 0.5]).map((f) => f * v);
      if (cx.length || cy.length) { boards = jigsaw(boards, cy, true, ways(A * (round ? 0.8 : 1), cx.length), 9, 0.16); boards = apart(jigsaw(boards, cx, false, ways(B * (round ? 0.8 : 1), cy.length), 9, 0.16)); }
      numbered(boards, 'board', 'Cloth board', 'board');
      // Its corners are cut away, where the folded cloth is thickest.
      const zr = z0 + FACE + th + 0.6; const v = Math.min(9, A * 0.3); const wall = 3.2; const e = RIM + th;
      let grip = t(hull([...at(shape(e + 0.55, v), zr), ...at(shape(e + 0.1, v), z1)]).subtract(prism(shape(e + wall, v - wall * 0.42), zr - 1, z1 + 1)));
      const tab = Math.min(9, B * 0.3); const X = (pf ? pf.ext(-th - 0.2).x : A) - e - wall; // two tabs to pull it out by
      grip = union([grip, ...[-1, 1].map((s) => t(hull([...at(rect(s > 0 ? X - 7 : -X - 1, -tab, s > 0 ? X + 1 : -X + 7, tab), zr), ...at(rect(s > 0 ? X - 7 : -X - 1, -tab, s > 0 ? X + 1 : -X + 7, tab), z1)]).intersect(prism(shape(e + 1.2, v), zr - 1, z1 + 1))))]);
      const grips = apart(slice(slice([grip], cx, [1, 0, 0]), cy, [0, 1, 0]));
      numbered(grips, 'clamp', 'Cloth clamp', 'clamp');
    }

    // --- the box inside a shadow box ------------------------------------------------
    // Open to the front, so things stand, lie or hang in it. It prints on its
    // floor, and slides in from behind after the clear sheet.
    if (p.holds === 'object') {
      const z0 = pic + p.pane + 0.04; const z1 = zc - 0.15; const zf = z1 - BOX.floor; const { x: A, t: B, b: B0 } = f ? f.ext(-BOX.gap) : { x: W - BOX.gap, t: H - BOX.gap, b: H - BOX.gap }; const shape = (g: number, n: number) => (f ? f.poly(-BOX.gap - g, n) : rect(g - A, g - B, A - g, B - g)); const inner = -BOX.gap - BOX.wall; const [IA, IB] = [A - BOX.wall, B - BOX.wall];
      const cx = cutUp(-A, A); const cy = cutUp(-B0, B); const far0 = (v: number, list: number[], by: number) => list.every((c) => Math.abs(c - v) > by);
      let tray = t(prism(shape(0, 160), z0, z1).subtract(prism(shape(BOX.wall, 152), z0 - 1, zf))); const deep = zf - z0; d.pegs = [];
      if (p.inside === 'shelf') { const y = near(-2, -IB * 0.5, IB * 0.5, cy.map((c) => [c, 14])) ?? 0; const half = f ? f.side(y, inner) : IA; d.shelf = y; tray = union([tray, t(prism(rect(-half - 1, y - 1.2, half + 1, y + 1.2), z0 + 2, zf + 0.5).intersect(prism(shape(0.6, 160), z0, z1)))]); }
      if (p.inside === 'pegs') { // a cone at the end keeps a ribbon on
        const y = IB * (round ? 0.45 : 0.62); const half = (f ? f.side(y, inner) : IA) - 12; const n = Math.max(1, Math.min(8, Math.floor((2 * half) / 34) + 1)); const long = Math.min(16, deep - 2); const c = (x: number, r: number, z: number) => at(circle(x, y, r, 28), z); const top = zf - long;
        for (let i = 0; i < n; i++) { const x = near(n === 1 ? 0 : -half + (2 * half * i) / (n - 1), -half, half, cx.map((v) => [v, 13])) ?? 0; d.pegs.push([x, y, top]); tray = union([tray, hull([...c(x, 2.4, zf + 0.5), ...c(x, 2.4, top)]), hull([...c(x, 2.4, top + 3), ...c(x, 4, top + 1.4), ...c(x, 4, top + 0.6), ...c(x, 3.4, top)])]); }
      }
      if (p.inside === 'holes') { const pitch = 12; const list: Solid[] = []; const nx = Math.floor((IA - 5) / pitch); const ny = Math.floor((B0 - BOX.wall - 5) / pitch); for (let i = -nx; i <= nx; i++) for (let j = -ny; j <= ny; j++) { const [x, y] = [i * pitch, j * pitch]; if (f && !f.inside(x, y, inner - 5)) continue; if (far0(x, cx, 11) && far0(y, cy, 11)) list.push(prism(circle(x, y, 1.1, 12), zf - 1, z1 + 1)); } if (list.length) tray = t(tray.subtract(union(list))); }
      let trays = [tray]; const ways = (v: number, n: number) => (n ? [-0.7, -0.28, 0.28, 0.7] : [-0.5, 0.5]).map((f) => f * v);
      if (cx.length || cy.length) { const line = (c: number) => (f ? spread(-f.side(c, inner), f.side(c, inner), cx.length) : ways(A, cx.length)); for (const c of cy) trays = jigsaw(trays, [c], true, line(c), 9, 0.16); trays = apart(jigsaw(trays, cx, false, f ? spread(f.bot(0, inner), f.top(0, inner), cy.length) : ways(B, cy.length), 9, 0.16)); }
      numbered(trays, 'box', 'Inner box', 'tray', { flip: true });
    }

    // --- spacer and feet --------------------------------------------------------
    const many = (id: string, name: string, kind: Part['kind'], solids: Solid[], one: Solid, count: number) => solids.forEach((solid, i) => parts.push({ id, name, kind, solid, copy: i > 0, print: i ? null : one, count }));

    // A screen needs holding forward, with room for its board behind it. The
    // spacer stands on the back and only touches the screen's edges.
    if (p.holds === 'screen' && p.room >= 3) {
      const g = 0.3; const x = W + 0.5 - g; const y = H + 0.5 - g; const z0 = zc - p.room; const z1 = zc - 0.15; const wall = 3;
      let ring = round ? t(prism(ellipse(x, y), z0, z1).subtract(prism(ellipse(x - wall, y - wall), z0 - 1, z1 + 1))) : t(box(-x, -y, z0, x, y, z1).subtract(box(-x + wall, -y + wall, z0 - 1, x - wall, y - wall, z1 + 1)));
      if (p.room > 7) { // gaps so ribbon cables can get past, on every side
        const gapX = round ? x * 0.5 : Math.max(10, x - 16); const gapY = round ? y * 0.5 : Math.max(10, y - 16);
        ring = t(ring.subtract(union([box(-gapX, -y - 1, z0 - 1, gapX, y + 1, z1 - 3.4), box(-x - 1, -gapY, z0 - 1, x + 1, gapY, z1 - 3.4)])));
      }
      if (d.cableAt !== null) ring = t(ring.subtract(box(d.cableAt - 7.5, -y - 1, z0 - 1, d.cableAt + 7.5, -y + wall + (round ? 6 : 1), z1 + 1)));
      const rx = Math.ceil((2 * x) / d.usable); const ry = Math.ceil((2 * y) / d.usable);
      const cx = Array.from({ length: rx - 1 }, (_, i) => -x + (2 * x * (i + 1)) / rx); const cy = Array.from({ length: ry - 1 }, (_, i) => -y + (2 * y * (i + 1)) / ry);
      const rings = apart(slice(slice([ring], cx, [1, 0, 0]), cy, [0, 1, 0]));
      numbered(rings, 'spacer', 'Screen spacer', 'spacer', { flip: true });
    }

    // The bar for the wall: a strip with a sloped top edge that leans away from
    // the wall, and holes for screws. It prints wall side down.
    if (d.hook === 'bar' && d.hang.length) {
      const h = d.reachX; const T = RAIL.thick; const y = d.barY; const xs = h >= 21 ? [-h + 8, h - 8] : [0];
      const solid = (x: number) => t(hull([...at(rect(x - h, y, x + h, y + RAIL.low), D), ...at(rect(x - h, y, x + h, y + RAIL.low + T), D - T)]).subtract(union(xs.flatMap((s) => { const c = (r: number, z: number) => at(circle(x + s, y + RAIL.low / 2 + T / 2 - 0.1, r, 32), z); return [hull([...c(2.3, D + 1), ...c(2.3, D - T - 1)]), hull([...c(2.3, D - T + 2.2), ...c(4.4, D - T + 0.1), ...c(4.4, D - T - 1)])]; }))));
      many('bar', 'Wall bar', 'bar', d.hang.map(solid), solid(0), d.hang.length); d.screws = xs.length * d.hang.length;
    }

    // Leaning: feet or a block the bottom rail drops into, tipped back a little.
    if (feet) { d.footAt = feet.at; d.tilt = feet.tilt; many(feet.id, feet.name, feet.kind, feet.solids, feet.print, feet.count); }
    function footing() {
      const drop = Math.max(0, d.over[2]); const built = Math.max(0, d.lobes[2], d.lobes[3], ...d.art.filter((a) => !a.own).flatMap((a) => a.poly.map((v) => -OB - v[1]))); const front = ROWS.includes(p.edge) && (round || p.edge === 'duo' || rail < 22) ? 1 + p.relief * 0.45 : 0; // rows may stand in front of the moulding
      const keep = Math.max(p.ornaments[2] !== 'none' || p.ornaments[3] !== 'none' ? rail / 2 + 40 * d.s : 0, built ? rail + built : 0, rail * 0.6) + 4; const long = f?.flat ? f.flat(G) : OX; const clear = p.rim !== 'none' ? long - rimmed(long, rail, d.s) - 7 : p.shape === 'hexagon' ? 6 : keep;
      const half = f?.flat ? f.flat(G) : OX;
      // Two feet move along to where no ornament of someone's own is in the way, if there is such a place.
      const busy = d.own.map((o) => o.rings.flat().map((v) => moved(o.move, v)).filter((v) => v[1] < 12 - OB).map((v) => v[0])).filter((q) => q.length).map((q): P2 => { const [a, b] = [Math.min(...q), Math.max(...q)]; return [a * b < 0 ? 0 : Math.min(Math.abs(a), Math.abs(b)), Math.max(Math.abs(a), Math.abs(b))]; });
      const now = Math.max(14, half - clear - 7); const spot = near(now, 14, Math.max(14, half - rail * 0.6 - 11), busy.map(([a, b]) => [(a + b) / 2, (b - a) / 2 + 8]));
      return stand(M, t, { foot: p.foot, D, OX: half, OY: OB, tall: OY + OB, rim: f && !f.flat ? (g) => ({ pieces: f.pieces(G + g, 128), bot: (x) => f.bot(x, G) }) : null, drop, front, keep: busy.length && spot !== null && spot !== now ? half - spot - 7 : clear, cable: d.cableAt, usable: d.usable });
    }

    // --- hand over plain arrays ------------------------------------------------
    const out = parts.map((q): Part => {
      const print = q.copy ? null : toPrint(t, q.print || q.solid, q, d.usable); const volume = q.solid.volume();
      return { id: q.id, name: q.name, kind: q.kind, mesh: meshOf(q.solid), print, volume, ok: sound(q.solid, t), solid: q.solid };
    });
    if (out.some((q) => q.print && Math.max(q.print.size[0], q.print.size[1]) > d.usable + 0.01)) d.fits = false; // the back of a very big heart, say
    if (!d.fits) d.notes.push(`Some pieces are bigger than your print bed. Pick a bigger bed or a ${round ? 'smaller' : 'plainer'} frame.`);
    const bb = pieces.reduce((a, m) => { const b = m.boundingBox(); return [Math.max(a[0], b.max[0]), Math.max(a[1], b.max[1]), Math.min(a[2], b.min[2]), Math.min(a[3], b.min[0]), Math.min(a[4], b.min[1])]; }, [0, 0, 0, 0, 0]);
    const info: Info = {
      recipe: d.recipe, brim: d.brim, first, outer: [2 * bb[0], 2 * bb[1], D - bb[2]], size: [bb[0] - bb[3], bb[1] - bb[4], D - bb[2]], depth: D, front: -bb[2], rail, split: d.split, notes: d.notes,
      volume: out.reduce((a, q) => a + q.volume, 0), hang: d.hang.length || (d.hook === 'strips' ? d.strips.length : 0), hook: d.hook, at: d.hang, side: d.side, lift: OX - OY, sideCord: d.sideCord, strips: d.strips || [], barY: d.barY, cordY: d.cordY, low: d.lowest, half: d.reachX, screws: d.screws || 0, key: d.keyY, apart: d.hang.length > 1 ? d.hang[1] - d.hang[0] : 0, cable: d.cableAt !== null, wider: d.wider,
      foot: d.footAt || 0, tilt: d.tilt || 0, zc, round: round && !f!.flat, pivot: CH, reach: R, gap, latches: d.latches, lugs: d.lugs, snaps: d.snaps, fits: d.fits,
      picture: { w: p.w, h: p.h, at: d.set.at, z: p.mat ? pic + p.pane + MAT + 0.05 : p.holds === 'object' ? pic + p.pane : pic }, deep: p.holds === 'object' ? p.room : d.body, pegs: d.pegs || [], shelf: d.shelf ?? null, sheet: f ? [2 * f.ext(0).x, H + f.ext(0).b] : [2 * W, 2 * H], usable: d.usable,
      measures: measures(d, { KEY, PANEL, HOOK, PAD, TAB, CABLE, LAP, BEVEL }, [[bb[3], bb[4], bb[2]], [bb[0], bb[1], D]], out),
    };
    return { info, parts: out, free: () => empty(bin) };
  } catch (e) { empty(bin); throw e; }
}

/** One part as it lies on the bed: turned, cleaned up, centred, with its lowest point at 0. */
function toPrint(t: Keep, solid: Solid, q: Pick<Piece, 'flip' | 'hole' | 'count'>, usable: number): Print {
  let m = q.flip ? t(solid.rotate([0, 180, 0])) : solid;
  m = t(m.simplify(0.004)); const bits = m.decompose().map(t); if (bits.length > 1) m = biggest(bits); // slivers, far below what a nozzle can lay
  const { numProp, vertProperties: v } = m.getMesh(); const { deg } = turned(Array.from({ length: v.length / numProp }, (_, i): P2 => [v[i * numProp], v[i * numProp + 1]]), usable); if (deg) m = t(m.rotate([0, 0, deg])); // a long arm lies across the bed
  const b = m.boundingBox(); m = t(m.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2, -b.min[2]]));
  return { mesh: apartPoints(meshOf(m)), size: [0, 1, 2].map((k) => b.max[k] - b.min[k]) as P3, count: q.count || 1, hole: q.hole || null };
}

/** Places a spot of a row: a along it, b outwards. */
type To = (a: number, b: number) => P2;
type Top = Mark['top'] | 'few';

/** Points for a rounded heap on an outline: `h` high above z, straight sides down to `low`. */
const STEPS: P2[] = [[1, 0], [0.955, 0.3], [0.85, 0.53], [0.68, 0.735], [0.45, 0.893], [0.2, 0.98]];
const FEW: P2[] = [[1, 0], [0.87, 0.5], [0.5, 0.87]]; // enough for the many small shapes of a carved edge
function heap(poly: P2[], z: number, h: number, low: number, top?: Top): P3[] {
  const c = middle(poly);
  return [...at(poly, low), ...(top === 'sharp' ? [[1, 0], [0.12, 1]] as P2[] : top === 'few' ? FEW : STEPS).flatMap(([k, v]) => at(poly.map(([x, y]): P2 => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]), z - h * v))];
}

// Carved shapes are the slow part, so finished ones are kept and reused: the
// four corners share one, and changing the size of a frame keeps them all.
const KEPT = new Map<string, { M: Kernel; solid: Solid }>(); const KEEP = 24;
function carve(M: Kernel, group: Group, seat: (x: number, y: number) => number, relief: number, D: number, same: string) {
  const key = `${group.key}|${group.list.length}|${outline(group.list[0])[0].map((v) => v.toFixed(3))}|${same}`; const had = KEPT.get(key);
  if (had && had.M === M) { KEPT.delete(key); KEPT.set(key, had); return had.solid; }
  const { Manifold } = M; const bin: { delete: () => void }[] = []; const t: Keep = (m) => { bin.push(m); return m; }; 
  const size = (q: P2[]) => { let a = 0; let l = 0; q.forEach(([x, y], i) => { const [u, v] = q[(i + 1) % q.length]; a += x * v - u * y; l += Math.hypot(u - x, v - y); }); return Math.abs(a) / l; }; // about the radius of the widest part
  const tall = (r: number) => Math.min(relief, 0.35 + r * (0.55 + relief * 0.09));
  // Carving that makes up the edge has nothing behind it, so each shape leans back into the frame at 45 degrees.
  const rooted = (e: Mark) => {
    const q = outline(e); const c = middle(q); const z = seat(...c); const low = z + 1; const { dir, by } = e.lean!;
    const far = Math.min(by + 0.6, D - low - 0.3); const m = e.cap ? cap(e, low) : t(Manifold.hull(heap(e.poly, z - (e.on || 0) * relief * 0.38, tall(size(e.poly)), low, e.top || 'few')));
    const home = q.map(([x, y]): P2 => [x + dir[0] * far, y + dir[1] * far]); const down = Math.min(D - 0.3, Math.max(...home.map(([x, y]) => seat(x, y))) + 0.8); // on to the moulding, wherever it dips
    return [m, t(Manifold.hull([...at(q, low - 0.4), ...at(q, low), ...at(home, low + far)])), ...(down > low + far ? [t(Manifold.hull([...at(home, low + far - 0.1), ...at(home, down)]))] : [])];
  };
  const cap = (e: Mark & { cap: Cap }, low: number) => { const rise = (e.on || 0) * relief * 0.38; const [x0, y0, r0, x1, y1, r1] = e.cap; return t(Manifold.hull([[x0, y0, r0], [x1, y1, r1]].flatMap(([x, y, r]) => heap(circle(x, y, r, e.lean ? 10 : 14), seat(x, y) - rise, tall(r), low, e.lean ? 'few' : undefined)))); };
  const bump = (e: Mark): Solid | Solid[] => {
    if (e.lean) return rooted(e);
    const rise = (e.on || 0) * relief * 0.38;
    if (e.cap) return cap(e, D);
    const c = middle(e.poly);
    if (e.top === 'flat') { const h = tall(size(e.poly)) * 0.45; const z = seat(...c) - rise; const q = t(t(new M.CrossSection([e.poly], 'Positive')).offset(-0.8, 'Miter', 4)).toPolygons()[0]; return t(Manifold.hull([...at(e.poly, D), ...at(e.poly, z - h + 0.8), ...at(q, z - h)])); }
    const m = t(Manifold.hull(heap(e.poly, seat(...c) - rise, tall(size(e.poly)), D, e.top)));
    if (!e.bite) return m; const z = seat(...c); const b = e.bite; const q = middle(b);
    return t(m.subtract(t(Manifold.hull([...at(b, D + 1), ...at(b, z), ...at(b.map(([x, y]): P2 => [q[0] + (x - q[0]) * 1.2, q[1] + (y - q[1]) * 1.2]), z - relief - 2)]))));
  };
  const solid = Manifold.union(group.list.flatMap(bump)); for (const m of bin) m.delete();
  KEPT.set(key, { M, solid });
  if (KEPT.size > KEEP) { const [old, v] = KEPT.entries().next().value!; KEPT.delete(old); if (v.M === M) v.solid.delete(); }
  return solid;
}

/** Someone's own ornament at its size, its back far behind the frame so that it can be cut off there. The last few are kept. */
const RAISED = new Map<string, { M: Kernel; of: unknown; solid: Solid }>();
function raise(M: Kernel, { file, face, size, tall }: Import) {
  const made = shapeOf(file, face, size)!; const key = [file, face, size, tall].join(); const had = RAISED.get(key); if (had?.M === M && had.of === made.of) return had.solid;
  const { Manifold, CrossSection } = M; const bin: { delete: () => void }[] = []; const t: Keep = (m) => { bin.push(m); return m; }; const { w, h, at: spot } = made.shape; const back = 120;
  // Heights carry on a little past the outline, which then cuts them off clean.
  let high = Float32Array.from(made.shape.high, (v, i) => (made.shape.cover[i] > 0.05 ? v : -1));
  for (let n = 0; n < 3; n++) { const was = high; high = was.map((v, i) => { if (v >= 0) return v; let sum = 0; let k = 0; const c = i % w; for (const j of [c ? i - 1 : -1, c + 1 < w ? i + 1 : -1, i - w, i + w]) if (was[j] >= 0) { sum += was[j]; k++; } return k ? sum / k : -1; }); }
  const pos = new Float32Array((w * h + 2 * (w + h)) * 3); const tri: number[] = []; const id = (c: number, r: number) => r * w + c;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const [x, y] = spot(c, r); pos.set([-x, y, -Math.max(0, high[id(c, r)]) * tall], id(c, r) * 3); }
  for (let r = 0; r + 1 < h; r++) for (let c = 0; c + 1 < w; c++) tri.push(id(c, r), id(c + 1, r), id(c + 1, r + 1), id(c, r), id(c + 1, r + 1), id(c, r + 1));
  const rim = [...Array.from({ length: w - 1 }, (_, c) => id(c, 0)), ...Array.from({ length: h - 1 }, (_, r) => id(w - 1, r)), ...Array.from({ length: w - 1 }, (_, c) => id(w - 1 - c, h - 1)), ...Array.from({ length: h - 1 }, (_, r) => id(0, h - 1 - r))];
  const low = w * h; const mid = low + rim.length; pos.set([0, 0, back], mid * 3); // straight down all round, to a flat back
  rim.forEach((a, i) => { const j = (i + 1) % rim.length; pos.set([pos[a * 3], pos[a * 3 + 1], back], (low + i) * 3); tri.push(rim[j], a, low + i, rim[j], low + i, low + j, low + j, low + i, mid); });
  const wall = t(t(t(new CrossSection(made.rings.map((q) => q.map(([x, y]): P2 => [-x, y]).reverse()), 'NonZero')).simplify(0.02)).extrude(tall + 1 + back)); const solid = t(new Manifold(new M.Mesh({ numProp: 3, vertProperties: pos, triVerts: Uint32Array.from(tri) }))).intersect(t(wall.translate([0, 0, -tall - 1]))).simplify(0.02);
  for (const m of bin) m.delete(); RAISED.set(key, { M, of: made.of, solid });
  if (RAISED.size > 12) { const [old, v] = RAISED.entries().next().value!; RAISED.delete(old); if (v.M === M) v.solid.delete(); }
  return solid;
}

/** A tiny frame with the same rail, depth and lock, to try the fit first. */
export function testRecipe(input: unknown) {
  const p = clean(input); if (p.holds === 'stand') return p; // two small feet are their own test
  return clean({ ...p, shape: 'rect', many: '1x1', w: 60, h: 50, corners: DEF4('square'), ornaments: DEF4('none'), crest: 'none', sides: 'none', edge: 'none', skin: null, imports: [], stand: 'hang', hook: 'keyhole', light: false, cable: false, room: Math.min(p.room, 6), holds: ['cloth', 'object'].includes(p.holds) ? 'picture' : p.holds, mat: 0, thick: p.holds === 'object' ? 3 : (p.mat ? MAT : 0) + Math.max(p.mat ? 0.4 : 0, p.holds === 'cloth' ? BOARD + 2 * p.thick : p.thick), extra: 0, bed: Math.max(p.bed, 180) });
}
const DEF4 = (x: string): Four<string> => [x, x, x, x];

/** Drop what has no thickness once numbers are rounded for the file: triangles as thin as a line, and pairs back to back. */
function withoutFins(mesh: Mesh): Mesh {
  const { pos } = mesh; const n = pos.length / 3; const name = new Map<string, number>();
  const id = Array.from({ length: n }, (_, i) => { const key = `${Math.fround(pos[i * 3])},${Math.fround(pos[i * 3 + 1])},${Math.fround(pos[i * 3 + 2])}`; if (!name.has(key)) name.set(key, i); return name.get(key)!; });
  if (name.size === n) return mesh; // every point is its own
  const into = Array.from({ length: n }, (_, i) => i); const end = (v: number) => { while (into[v] !== v) v = into[v]; return v; }; const join = (p: number, q: number) => { p = end(p); q = end(q); if (p !== q) into[p] = q; return p !== q; };
  let tri: P3[] = []; for (let i = 0; i < mesh.idx.length; i += 3) tri.push([mesh.idx[i], mesh.idx[i + 1], mesh.idx[i + 2]]); const all = tri.length;
  for (let again = true; again;) {
    again = false; const seen = new Map<string, P3>(); const keep = new Set<P3>();
    for (const f of tri) {
      const q = f.map((v) => id[v]); let flat = false; for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) if (q[a] === q[b]) { flat = true; again = join(f[a], f[b]) || again; } if (flat) continue;
      const key = [...q].sort((a, b) => a - b).join(); const twin = seen.get(key); if (!twin) { seen.set(key, f); keep.add(f); continue; }
      for (const v of f) again = join(v, twin.find((w) => id[w] === id[v])!) || again; keep.delete(twin); seen.delete(key);
    }
    tri = [...keep];
  }
  if (tri.length === all) return mesh;
  const idx = Uint32Array.from(tri.flat().map(end)); const edges = new Set<number>(); // only if it is still closed
  for (let i = 0; i < idx.length; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const key = idx[i + a] * n + idx[i + b]; if (edges.has(key)) return mesh; edges.add(key); }
  for (const key of edges) if (!edges.has((key % n) * n + Math.floor(key / n))) return mesh;
  return { pos, idx };
}

/**
 * STL has no shared points, so where two surfaces touch in a point a reader
 * would weld them. Pull such points 5 microns into the solid.
 */
function apartPoints(whole: Mesh) {
  for (let i = 2; i < whole.pos.length; i += 3) if (whole.pos[i] < 1e-4) whole.pos[i] = 0; // flat on the bed, so two points there are one
  const mesh = withoutFins(whole); const { pos, idx } = mesh; const n = pos.length / 3; const seen = new Map<string, number>(); const twins = new Map<number, P3>(); const near = new Map<number, P3>();
  for (let i = 0; i < n; i++) { const key = `${Math.round(pos[i * 3] * 1e4)},${Math.round(pos[i * 3 + 1] * 1e4)},${Math.round(pos[i * 3 + 2] * 1e4)}`; if (seen.has(key)) twins.set(i, [0, 0, 0]); else seen.set(key, i); }
  if (!twins.size) return mesh;
  for (let i = 0; i < idx.length; i += 3) {
    const f = [idx[i], idx[i + 1], idx[i + 2]]; if (!f.some((v) => twins.has(v))) continue;
    const [a, b, c] = f.map((v) => v * 3); const u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]); const w = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]); const l = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const q = Math.hypot(...l) || 1;
    for (const v of f) { const m = twins.get(v); if (!m) continue; for (let k = 0; k < 3; k++) m[k] += l[k] / q; near.set(v, [a, b, c]); }
  }
  for (const [v, m] of twins) { if (pos[v * 3 + 2] < 0.01) m[2] = 0;
    if (Math.hypot(...m) < 1e-3) { const f = near.get(v) || []; for (let k = 0; k < 2; k++) m[k] = f.reduce((q, w) => q - (pos[w + k] - pos[v * 3 + k]), 0); } // flat all round: go towards a face beside it
    const q = Math.hypot(...m) || 1; for (let k = 0; k < 3; k++) pos[v * 3 + k] -= (m[k] / q) * 0.005; } // never up off the bed
  return mesh;
}

function meshOf(m: Solid): Mesh {
  const g = m.getMesh(); const n = g.numProp;
  let pos = g.vertProperties;
  if (n !== 3) { const q = new Float32Array((pos.length / n) * 3); for (let i = 0; i < q.length / 3; i++) for (let k = 0; k < 3; k++) q[i * 3 + k] = pos[i * n + k]; pos = q; } else pos = pos.slice();
  return { pos, idx: g.triVerts.slice() };
}
