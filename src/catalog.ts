// The catalog and the recipe: everything a frame is made from, as plain data.
// What changes with taste (styles, carvings, moldings, colours, sizes) comes
// from the tables in catalog/, which `fill` puts in the lists below. What the
// builder has to know how to make (shapes, hooks, stands) is written here.
// A recipe is a small JSON object. It is all that gets saved or shared; the
// 3D files are rebuilt from it. No DOM and no 3D code in here, so the page,
// the tests and the showcase server all use the same file.

import type { Amount, Carving, Draft, Edge, Face, Four, Holds, Import, Item, Look, P2, Place, Recipe, ShapeId, Skin, Spot8, Tables } from './types.ts';

/** A list of choices from `{ id: name }`. */
const list = <K extends string>(names: Record<K, string>) => Object.entries<string>(names).map(([id, name]) => ({ id: id as K, name }));

// --- from the tables ----------------------------------------------------------------
export type Style = Item & { kind?: string; set: Look };
const NONE = { id: 'none', name: 'None' };
export let KINDS: Tables['kinds'] = [];
export let SIZES: Tables['sizes'] = [];
export let PROFILES: Tables['moldings'] = [];
/** Surfaces of the rails: grain cut in, or raised rows. The preview takes `color` when someone picks one and hasn't chosen a colour yet. */
export let EDGES: Tables['finishes'] = [];
/** Carved into the corners, and the middle of the top and side rails, and printed as part of the frame. */
export let CARVINGS: Record<Place, Carving[]> = { corner: [], top: [], side: [] };
/** The outer edge of the frame, carved all the way round. */
export let RIMS: (Edge | (Item & { run?: undefined }))[] = [];
/** One tap for a whole style, named the way frame shops name them. */
export let STYLES: Style[] = [];
/** The carving alone, to put on any frame. */
export let SETS: (Item & { kind?: string; set: Pick<Look, 'ornaments' | 'crest' | 'sides' | 'rim'> })[] = [];
/** Frames to start from. Made for the app, not sent in by anyone. */
export let STARTERS: { name: string; recipe: Recipe }[] = [];
export let COLORS: Tables['colors'] = [];

/** Put the tables in the lists. */
export function fill(t: Tables) {
  const bare = { ornaments: 'none', crest: 'none', sides: 'none', rim: 'none' };
  KINDS = t.kinds; SIZES = t.sizes; PROFILES = t.moldings; COLORS = t.colors;
  EDGES = [{ id: 'none', name: 'Plain' }, ...t.finishes];
  const of = (part: Place): Carving[] => [NONE, ...t.carvings.filter((o) => o.part === part)];
  CARVINGS = { corner: of('corner'), top: of('top'), side: of('side') };
  RIMS = [{ id: 'none', name: 'Straight' }, ...t.edges];
  STYLES = t.styles.map(({ id, name, kind, ...set }) => ({ id, name, kind, set: { ...bare, edge: 'none', profile: DEFAULTS.profile, rail: DEFAULTS.rail, foot: DEFAULTS.foot, frameColor: DEFAULTS.frameColor, mat: 0, ...set } }));
  SETS = [{ id: 'plain', name: 'None', set: bare }, ...STYLES.filter((o) => o.set.crest !== 'none' || o.set.rim !== 'none').map(({ id, name, kind, set: { ornaments, crest, sides, rim } }) => ({ id, name, kind, set: { ornaments, crest, sides, rim } }))];
  STARTERS = t.starters.map(({ name, ...recipe }) => ({ name, recipe: clean({ ...DEFAULTS, ...recipe }) }));
}

// --- what the builder knows how to make -----------------------------------------------
const TALL: Record<string, number> = { circle: 1, hexagon: Math.sqrt(3) / 2, heart: (3 / Math.SQRT2 + 1) / (2 + Math.SQRT2) };
export const SHAPES = list({ rect: 'Rectangle', oval: 'Oval', circle: 'Circle', arch: 'Arch', hexagon: 'Hexagon', heart: 'Heart' }).map((o) => ({ ...o, tall: TALL[o.id] as number | undefined }));
/** The shapes that can hold something. `tall` is the height of a shape that has only one size, for each 1 across. */
export const shapesFor = (holds: Holds) => SHAPES.filter((o) => (['screen', 'stand'].includes(holds) ? ['rect', 'oval', 'circle'].includes(o.id) : holds !== 'cloth' || o.id !== 'heart'));
/** Shapes that need a curved stand, and the stands and ways to hang that suit each shape. */
export const curved = (shape: ShapeId) => ['oval', 'circle', 'heart'].includes(shape);
export const feetFor = (shape: ShapeId) => FEET.filter((o) => !curved(shape) || !['block', 'easel'].includes(o.id));
/** Frames that look right on their side too, and hangers that can go on a second edge. Strips hold any way round. */
export const turns = (shape: ShapeId, hook: string) => ['rect', 'oval'].includes(shape) && ['keyhole', 'sawtooth', 'cord'].includes(hook);
export const hooksFor = (shape: ShapeId) => HOOKS.filter((o) => (shape === 'heart' ? ['keyhole', 'cord', 'strips'].includes(o.id) : true));
/** One number sets the size of a circle, a hexagon and a heart. */
export const single = (shape: ShapeId) => !!SHAPES.find((o) => o.id === shape)?.tall;
export const rangeOf = (shape: ShapeId) => (shape === 'hexagon' || shape === 'heart' ? LIMITS[shape] : LIMITS.round);

// Several pictures behind one mat, as seen from the front: across x down.
export const MANY = list({ '1x1': 'One', '2x1': '2 across', '1x2': '2 down', '3x1': '3 across', '1x3': '3 down', '2x2': '4', '3x2': '6 wide', '2x3': '6 tall' });
/** Where each picture goes, its middle measured from the middle of them all, and how big they are together. */
export function cells({ many = '1x1', between = 0, w, h }: { many?: string; between?: number; w: number; h: number }) {
  const [cols, rows] = many.split('x').map(Number); const [px, py] = [w + between, h + between]; const at: P2[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) at.push([(c - (cols - 1) / 2) * px, ((rows - 1) / 2 - r) * py]);
  return { cols, rows, at, w: cols * px - between, h: rows * py - between };
}

export const CORNERS = list({ square: 'Square', round: 'Rounded', cut: 'Cut', scoop: 'Scoop', deco: 'Deco step', block: 'Block', disc: 'Disc', clover: 'Clover', diamond: 'Diamond' });

export const STANDS = list({ hang: 'Hang', lean: 'Lean', both: 'Both' });

// What the wall end of a hanging frame looks like. All of it is printed in.
export const HOOKS = list({ keyhole: 'Keyhole', sawtooth: 'Sawtooth', cord: 'Cord', strips: 'Sticky strips', bar: 'Wall bar' });

// What is inside a shadow box to hold things.
export const INSIDES = list({ plain: 'Plain', holes: 'Tie holes', pegs: 'Pegs', shelf: 'Shelf' });

// Stands to lean on. A round frame needs one with its own curve, so the last two are for straight edges.
export const FEET = list({ wedge: 'Plain', scroll: 'Scroll', step: 'Stepped', open: 'Open', block: 'Long block', easel: 'Easel' });

/** How loosely the back sits, and the gap in mm for each. */
export const FITS = list({ snug: 'Snug', normal: 'Normal', loose: 'Loose' });
export const GAPS = { snug: 0.15, normal: 0.22, loose: 0.32 };

export const BEDS = [180, 220, 256, 300, 350].map((id) => ({ id, name: `${id} mm` }));

// For ornaments from someone's own file: where they go, and the side of the file that faces front.
export const SPOTS: { id: Spot8; name: string }[] = list({ tl: 'Top left', t: 'Top', tr: 'Top right', l: 'Left', r: 'Right', bl: 'Bottom left', b: 'Bottom', br: 'Bottom right' });
export const FACES: { id: Face; name: string }[] = list({ top: 'Top', bottom: 'Bottom', front: 'Front', back: 'Back', left: 'Left', right: 'Right' });
export const MOST_IMPORTS = 24;
/** The smallest and largest of each number of an ornament, in mm and degrees. */
export const PLACES = { size: [8, 200], tall: [0.6, 15], sink: [0, 10], turn: [-180, 180], along: [-1600, 1600], across: [-30, 60] } satisfies Record<string, P2>;

/** The smallest and largest of each size, in mm. */
export const LIMITS = {
  w: [50, 700], h: [50, 700], round: [80, 380], hexagon: [100, 380], heart: [100, 300], rail: [16, 45], cover: [2, 12], extra: [0, 20], relief: [2, 6],
  pane: [0, 4], thick: [0.2, 15], room: [0, 45], cloth: [0.2, 3], mat: [8, 80], between: [12, 60], own: [3, 60], deep: [8, 60],
} satisfies Record<string, P2>;
export const WHOLE = 900; // and the most that several pictures may take up together

/** The smallest and largest one number of this frame may be. */
export function spanOf(r: Recipe, k: Amount): P2 {
  if (k === 'thick') return r.holds === 'cloth' ? LIMITS.cloth : r.holds === 'stand' ? LIMITS.own : LIMITS.thick;
  if (k === 'room') return r.holds === 'object' ? LIMITS.deep : LIMITS.room;
  if (k !== 'w' && k !== 'h') return LIMITS[k];
  if (r.many !== '1x1') { const { cols, rows } = cells(r); const n = k === 'w' ? cols : rows; return [LIMITS.w[0], Math.min(LIMITS.w[1], (WHOLE - r.between * (n - 1)) / n)]; }
  if (r.shape === 'rect') return LIMITS[k];
  return k === 'w' ? rangeOf(r.shape) : [Math.max(LIMITS.round[0], r.w * (r.shape === 'arch' ? 0.8 : 0.5)), Math.min(LIMITS.round[1], r.w * 2)];
}

export const DEFAULTS: Recipe = {
  v: 1, holds: 'picture', shape: 'rect', w: 127, h: 177.8, rail: 21, cover: 4, extra: 0, relief: 4,
  profile: 'ogee', corners: ['square', 'square', 'square', 'square'],
  ornaments: ['none', 'none', 'none', 'none'], crest: 'none', sides: 'none', rim: 'none', edge: 'none',
  many: '1x1', between: 25.4, mat: 0, matColor: '#fbf8f0', pane: 0, thick: 0.5, room: 0, cable: false, stand: 'both', hook: 'keyhole', tape: false, turn: false, foot: 'wedge', inside: 'plain', light: true,
  fit: 'normal', bed: 256, frameColor: '#f4f1ea', line: [], soft: true, skin: null, imports: [],
};

// What changes when the frame is for a screen instead of a picture.
export const SCREEN = { thick: 1.5, room: 18, cable: true, pane: 0, cover: 3, mat: 0 };
// A shadow box: a deep frame with an open box inside it, `room` deep.
export const OBJECT = { thick: 0.5, room: 25, cable: false, pane: 2, cover: 3, mat: 0 };
// Only a stand, for a frame someone already has: `thick` is how thick that frame is.
export const STAND = { thick: 18, room: 0, cable: false, pane: 0, mat: 0, stand: 'lean' } satisfies Draft;
// Cloth is pulled over a printed board, so nothing may press on the stitches.
export const CLOTH = { thick: 0.6, room: 0, cable: false, pane: 0, cover: 4 };
export const PICTURE = { thick: 0.5, room: 0, cable: false, pane: 0, cover: 4 };

const num = (v: unknown, [lo, hi]: P2, d = 0) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : d;
  return Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100;
};
const color = (v: unknown, d: string) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);

export const SKINS = { size: [3, 150], deep: [0.2, 1.5] } satisfies Record<string, P2>;
const fileId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{20}$/.test(v); const label = (v: unknown, d: string) => (typeof v === 'string' && v.trim().slice(0, 40)) || d; const side = (v: unknown) => FACES.find((o) => o.id === v)?.id ?? 'top';
function cleanSkin(v: unknown): Skin | null {
  const r = (v && typeof v === 'object' ? v : {}) as Record<keyof Skin, unknown>; if (!fileId(r.file)) return null;
  return { file: r.file, name: label(r.name, 'Pattern'), face: side(r.face), size: num(r.size, SKINS.size, 20), deep: num(r.deep, SKINS.deep, 0.8), turn: r.turn === true, swap: r.swap === true };
}
/** A molding of someone's own: points from the outside edge (0) to the picture (1), never going back. Empty if there are too few. */
export function cleanLine(v: unknown): P2[] {
  const out: P2[] = []; const fix = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000 : null);
  for (const q of Array.isArray(v) ? v.slice(0, 60) : []) { if (!Array.isArray(q)) continue; const [t, h] = [fix(q[0]), fix(q[1])]; if (t !== null && h !== null && (!out.length || t - out.at(-1)![0] >= 0.01)) out.push([t, h]); }
  if (out.length < 2) return []; out[0][0] = 0; out.at(-1)![0] = 1; return out;
}
/** The files a recipe needs, and the sides of them it uses. */
export const filesOf = (r: Partial<Recipe> = {}) => [...(r.imports || []), ...(r.skin ? [r.skin] : [])].map(({ file, face }) => ({ file, face }));

/** An ornament with what is missing filled in. Null without a file or a spot. */
export function cleanImport(v: unknown): Import | null {
  const r = (v && typeof v === 'object' ? v : {}) as Record<keyof Import, unknown>; const at = SPOTS.filter((o) => Array.isArray(r.at) && r.at.includes(o.id)).map((o) => o.id);
  if (!fileId(r.file) || !at.length) return null; const n = (k: keyof typeof PLACES, d: number) => num(r[k], PLACES[k], d);
  return { file: r.file, name: label(r.name, 'Ornament'), face: side(r.face), at, size: n('size', 40), tall: n('tall', 4), sink: n('sink', 0), turn: n('turn', 0), flip: r.flip === true, along: n('along', 0), across: n('across', 0) };
}

/** Turn anything (a saved file, a request body) into a valid recipe. */
export function clean(input: unknown): Recipe {
  const r: { [K in keyof Recipe]?: unknown } = input && typeof input === 'object' ? input : {};
  const d = DEFAULTS;
  const pick = <T>(list: { id: T }[], v: unknown, dv: T) => list.find((x) => x.id === v)?.id ?? dv;
  const four = (list: { id: string }[], v: unknown, dv: string) => [0, 1, 2, 3].map((i) => pick(list, Array.isArray(v) ? v[i] : undefined, dv)) as Four<string>;
  const holds = (['screen', 'cloth', 'object', 'stand'] as const).find((v) => v === r.holds) ?? 'picture';
  const shape = pick(shapesFor(holds), r.shape, 'rect'); const tall = TALL[shape];
  let w = num(r.w, LIMITS.w, d.w); let h = num(r.h, LIMITS.h, d.h);
  if (shape !== 'rect') { w = num(w, rangeOf(shape)); h = tall ? Math.round(w * tall * 100) / 100 : num(num(h, LIMITS.round), [w * (shape === 'arch' ? 0.8 : 0.5), w * 2]); }
  const line = cleanLine(r.line); const skin = holds === 'stand' ? null : cleanSkin(r.skin);
  // Several pictures share a mat with a window for each, so they need one. Together they stay a size people can print.
  const many = holds === 'picture' && shape === 'rect' ? pick(MANY, r.many, '1x1') : '1x1'; const between = num(r.between, LIMITS.between, d.between);
  if (many !== '1x1') { const [c, n] = many.split('x').map(Number); w = num(w, [LIMITS.w[0], (WHOLE - between * (c - 1)) / c]); h = num(h, [LIMITS.h[0], (WHOLE - between * (n - 1)) / n]); }
  return {
    v: 1, holds, shape, w, h, many, between,
    rail: num(r.rail, LIMITS.rail, d.rail), cover: num(r.cover, LIMITS.cover, d.cover),
    extra: num(r.extra, LIMITS.extra, 0), relief: num(r.relief, LIMITS.relief, d.relief),
    profile: r.profile === 'own' && line.length ? 'own' : pick(PROFILES, r.profile, pick(PROFILES, d.profile, PROFILES[0].id)), line, soft: r.soft !== false, skin,
    corners: four(CORNERS, r.corners, 'square'), ornaments: four(CARVINGS.corner, r.ornaments, 'none'),
    crest: pick(CARVINGS.top, r.crest, 'none'), sides: pick(CARVINGS.side, r.sides, 'none'), rim: pick(RIMS, r.rim, 'none'), edge: r.edge === 'own' && skin ? 'own' : pick(EDGES, r.edge, 'none'),
    mat: ['screen', 'object', 'stand'].includes(holds) || !((r.mat as number) >= 4) ? (many === '1x1' ? 0 : 25.4) : num(r.mat, LIMITS.mat, 0), matColor: color(r.matColor, d.matColor),
    pane: holds === 'cloth' || holds === 'stand' ? 0 : num(r.pane, LIMITS.pane, 0), thick: holds === 'cloth' ? num(r.thick, LIMITS.cloth, CLOTH.thick) : holds === 'stand' ? num(r.thick, LIMITS.own, STAND.thick) : num(r.thick, LIMITS.thick, d.thick),
    room: holds === 'screen' ? num(r.room, LIMITS.room, SCREEN.room) : holds === 'object' ? num(r.room, LIMITS.deep, OBJECT.room) : 0, inside: pick(INSIDES, r.inside, 'plain'),
    cable: r.cable === true, stand: holds === 'stand' ? 'lean' : pick(STANDS, r.stand, d.stand), hook: pick(hooksFor(shape), r.hook, d.hook), tape: r.tape === true && r.hook !== 'strips', turn: r.turn === true && turns(shape, pick(hooksFor(shape), r.hook, d.hook)), foot: pick(feetFor(shape), r.foot, d.foot), light: typeof r.light === 'boolean' ? r.light : d.light,
    fit: pick(FITS, r.fit, d.fit), bed: pick(BEDS, r.bed, d.bed),
    frameColor: color(r.frameColor, d.frameColor),
    imports: holds === 'stand' || !Array.isArray(r.imports) ? [] : r.imports.slice(0, MOST_IMPORTS).map(cleanImport).filter((o) => o !== null),
  };
}
