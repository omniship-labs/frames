// The catalog and the recipe: everything a frame is made from, as plain data.
// A recipe is a small JSON object. It is all that gets saved or shared; the
// 3D files are rebuilt from it. No DOM and no 3D code in here, so the page,
// the tests and the showcase server all use the same file.

import type { Draft, Four, Holds, P2, Recipe, ShapeId } from './types.ts';

/** A list of choices from `{ id: name }`. */
const list = <K extends string>(names: Record<K, string>) => Object.entries<string>(names).map(([id, name]) => ({ id: id as K, name }));

export interface Size { id: string; name: string; w: number; h?: number }
export const SIZES: Record<'picture' | Exclude<ShapeId, 'rect'>, Size[]> = {
  arch: [
    { id: 'a46', name: '4 × 6 in', w: 101.6, h: 152.4 },
    { id: 'a57', name: '5 × 7 in', w: 127, h: 177.8 },
    { id: 'a69', name: '6 × 9 in', w: 152.4, h: 228.6 },
    { id: 'a810', name: '8 × 10 in', w: 203.2, h: 254 },
  ],
  hexagon: [
    { id: 'hex4', name: '4 in', w: 101.6 },
    { id: 'hex6', name: '6 in', w: 152.4 },
    { id: 'hex8', name: '8 in', w: 203.2 },
    { id: 'hex10', name: '10 in', w: 254.0 },
  ],
  heart: [
    { id: 'hea4', name: '4 in', w: 101.6 },
    { id: 'hea6', name: '6 in', w: 152.4 },
    { id: 'hea8', name: '8 in', w: 203.2 },
    { id: 'hea10', name: '10 in', w: 254.0 },
  ],
  picture: [
    { id: '4x6', name: '4 × 6 in', w: 101.6, h: 152.4 },
    { id: '5x7', name: '5 × 7 in', w: 127, h: 177.8 },
    { id: '8x10', name: '8 × 10 in', w: 203.2, h: 254 },
    { id: '11x14', name: '11 × 14 in', w: 279.4, h: 355.6 },
    { id: 'sq4', name: '4 in square', w: 101.6, h: 101.6 },
    { id: 'sq8', name: '8 in square', w: 203.2, h: 203.2 },
    { id: 'a5', name: 'A5', w: 148, h: 210 },
    { id: 'a4', name: 'A4', w: 210, h: 297 },
  ],
  oval: [
    { id: 'o4x6', name: '4 × 6 in', w: 101.6, h: 152.4 },
    { id: 'o5x7', name: '5 × 7 in', w: 127, h: 177.8 },
    { id: 'o8x10', name: '8 × 10 in', w: 203.2, h: 254 },
    { id: 'o11x14', name: '11 × 14 in', w: 279.4, h: 355.6 },
  ],
  circle: [
    { id: 'r4', name: '4 in', w: 101.6, h: 101.6 },
    { id: 'r6', name: '6 in', w: 152.4, h: 152.4 },
    { id: 'r8', name: '8 in', w: 203.2, h: 203.2 },
    { id: 'r10', name: '10 in', w: 254, h: 254 },
  ],
};

const TALL: Record<string, number> = { circle: 1, hexagon: Math.sqrt(3) / 2, heart: (3 / Math.SQRT2 + 1) / (2 + Math.SQRT2) };
export const SHAPES = list({ rect: 'Rectangle', oval: 'Oval', circle: 'Circle', arch: 'Arch', hexagon: 'Hexagon', heart: 'Heart' }).map((o) => ({ ...o, tall: TALL[o.id] as number | undefined }));
/** The shapes that can hold something. `tall` is the height of a shape that has only one size, for each 1 across. */
export const shapesFor = (holds: Holds) => SHAPES.filter((o) => (['screen', 'stand'].includes(holds) ? ['rect', 'oval', 'circle'].includes(o.id) : holds !== 'cloth' || o.id !== 'heart'));
/** Shapes that need a curved stand, and the stands and ways to hang that suit each shape. */
export const curved = (shape: ShapeId) => ['oval', 'circle', 'heart'].includes(shape);
export const feetFor = (shape: ShapeId) => FEET.filter((o) => !curved(shape) || !['block', 'easel'].includes(o.id));
export const hooksFor = (shape: ShapeId) => HOOKS.filter((o) => (shape === 'heart' ? ['keyhole', 'cord'].includes(o.id) : shape !== 'hexagon' || o.id !== 'strips'));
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

export const PROFILES = list({ scoop: 'Scoop', ogee: 'Classic', palace: 'Palace', swan: 'Swan', round: 'Round', step: 'Stepped', bevel: 'Bevel', flat: 'Flat', panel: 'Panel', band: 'Sunk band', reverse: 'Reverse' });

export const CORNERS = list({ square: 'Square', round: 'Rounded', cut: 'Cut', scoop: 'Scoop', deco: 'Deco step', block: 'Block', disc: 'Disc', clover: 'Clover', diamond: 'Diamond' });

// Each of these is a whole set: corners, top and sides.
const THEMES = { lotus: 'Lotus', peacock: 'Peacock', jharokha: 'Jharokha', tanjore: 'Tanjore', gothic: 'Gothic', celtic: 'Celtic', venetian: 'Venetian', tulip: 'Folk tulips', lily: 'Lily', deco: 'Art deco', vineyard: 'Vineyard', seaside: 'Seaside', woodland: 'Woodland', night: 'Night sky', meadow: 'Meadow', winter: 'Winter', pets: 'Pets' };

// Carved into the corners, printed as part of the frame.
export const ORNAMENTS = list({ none: 'None', leaf: 'Leaves', fan: 'Fan', bloom: 'Bloom', star: 'Stars', heart: 'Hearts', bead: 'Beads', regency: 'Regency', royal: 'Royal', acanthus: 'Acanthus', filigree: 'Filigree', rose: 'Roses', ...THEMES });

// Carved into the middle of the top rail.
export const CRESTS = list({ none: 'None', sunrise: 'Sunrise', crown: 'Crown', laurel: 'Laurel', ears: 'Cat ears', bow: 'Bow', moon: 'Moon', heart: 'Heart', regency: 'Regency', royal: 'Royal', fleur: 'Fleur-de-lis', shell: 'Shell', roses: 'Roses', ...THEMES });

// Carved into the middle of the left and right rails.
export const SIDES = list({ none: 'None', regency: 'Regency', royal: 'Royal', gem: 'Jewel', shell: 'Shell', rose: 'Rose', laurel: 'Laurel', bead: 'Beads', ...THEMES });

// The outer edge of the frame, carved all the way round.
export const RIMS = list({ none: 'Straight', scrolls: 'Scrolls and flowers' });

// Surfaces of the rails: grain cut in, or raised rows. `tint` is the colour the preview
// takes when someone picks one and hasn't chosen a colour yet.
const TINTS: Record<string, string> = { oak: '#c79a62', walnut: '#7a5138', pine: '#e2c08c', barn: '#8d8b86', marble: '#e8e6e1' };
export const EDGES = list({ none: 'Plain', oak: 'Oak', walnut: 'Walnut', pine: 'Pine', barn: 'Barnwood', marble: 'Marble', reeded: 'Reeded', diamond: 'Diamond', pearl: 'Pearls', rope: 'Rope', leaf: 'Leaf row', egg: 'Egg and dart', scroll: 'Vine scroll', duo: 'Rope and pearls', vine: 'Leaf band and pearls', key: 'Greek key', ridge: 'Flutes', line: 'Lines' }).map((o) => ({ ...o, tint: TINTS[o.id] }));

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

/** The kinds of carving and whole looks, so a list shows a handful at a time. */
export const GROUPS = [
  { id: 'simple', name: 'Simple', has: ['modern', 'gallery', 'traditional', 'vintage', 'rustic', 'leaf', 'fan', 'bloom', 'star', 'heart', 'bead', 'sunrise', 'crown', 'laurel', 'ears', 'bow', 'moon', 'gem'] },
  { id: 'classic', name: 'Classic', has: ['antique', 'baroque', 'regency', 'royal', 'rococo', 'rosy', 'acanthus', 'filigree', 'rose', 'roses', 'fleur', 'shell'] },
  { id: 'india', name: 'India', has: ['peacock', 'lotus', 'jharokha', 'tanjore'] },
  { id: 'europe', name: 'Europe', has: ['gothic', 'celtic', 'venetian', 'tulip', 'lily', 'deco'] },
  { id: 'nature', name: 'Nature', has: ['vineyard', 'seaside', 'woodland', 'night', 'meadow', 'winter', 'pets'] },
];
export const groupOf = (id = '') => GROUPS.find((g) => g.has.includes(id))?.id;

// One tap for a whole style, named the way frame shops name them.
const BARE = { ornaments: 'none', crest: 'none', sides: 'none', rim: 'none', mat: 0 };
const set = (ornaments: string, crest = ornaments, sides = crest) => ({ ...BARE, ornaments, crest, sides });
const look = (id: string, name: string, carving: typeof BARE, edge: string, profile: string, rail: number, foot: Recipe['foot'], frameColor: string) => ({ id, name, set: { ...carving, edge, profile, rail, foot, frameColor } });
export type Style = ReturnType<typeof look>;
export const STYLES = [
  look('modern', 'Modern', BARE, 'none', 'flat', 20, 'block', '#2b2b2f'),
  look('gallery', 'Gallery', { ...BARE, mat: 25.4 }, 'none', 'flat', 20, 'open', '#2b2b2f'),
  look('traditional', 'Traditional', BARE, 'pearl', 'ogee', 24, 'open', '#7a5138'),
  look('vintage', 'Vintage', BARE, 'duo', 'scoop', 26, 'scroll', '#c9a24a'),
  look('rustic', 'Rustic', BARE, 'barn', 'flat', 26, 'block', '#8d8b86'),
  look('regency', 'Regency', set('regency'), 'pearl', 'scoop', 26, 'scroll', '#f4f1ea'),
  look('royal', 'Royal', set('royal'), 'rope', 'palace', 26, 'scroll', '#c9a24a'),
  look('antique', 'Antique', BARE, 'vine', 'band', 30, 'scroll', '#c9a24a'),
  look('baroque', 'Baroque', { ...BARE, rim: 'scrolls' }, 'pearl', 'panel', 23, 'scroll', '#bf9748'),
  look('rococo', 'Rococo', set('acanthus', 'shell', 'shell'), 'scroll', 'swan', 26, 'scroll', '#c9a24a'),
  look('rosy', 'Rose garden', set('rose', 'roses', 'rose'), 'leaf', 'ogee', 26, 'open', '#e7a9b4'),
  look('lotus', 'Lotus', set('lotus'), 'none', 'scoop', 26, 'scroll', '#e58aa0'),
  look('peacock', 'Peacock', set('peacock'), 'rope', 'ogee', 26, 'open', '#17807e'),
  look('jharokha', 'Jharokha', set('jharokha'), 'pearl', 'flat', 28, 'block', '#c9764a'),
  look('tanjore', 'Tanjore', set('tanjore'), 'pearl', 'palace', 28, 'scroll', '#c9a24a'),
  look('gothic', 'Gothic', set('gothic'), 'none', 'bevel', 26, 'block', '#6f7680'),
  look('celtic', 'Celtic', set('celtic'), 'none', 'flat', 26, 'block', '#2f6b4a'),
  look('venetian', 'Venetian', set('venetian'), 'pearl', 'swan', 28, 'scroll', '#a9432f'),
  look('tulip', 'Folk tulips', set('tulip'), 'none', 'flat', 24, 'open', '#3c6fb0'),
  look('lily', 'Lily', set('lily'), 'none', 'swan', 26, 'scroll', '#6f8f5a'),
  look('deco', 'Art deco', set('deco'), 'none', 'flat', 26, 'block', '#3f9184'),
  look('vineyard', 'Vineyard', set('vineyard'), 'none', 'ogee', 26, 'open', '#6d3b5e'),
  look('seaside', 'Seaside', set('seaside'), 'rope', 'round', 26, 'open', '#8cc3cf'),
  look('woodland', 'Woodland', set('woodland'), 'oak', 'flat', 26, 'block', '#7a5138'),
  look('night', 'Night sky', set('night'), 'none', 'scoop', 26, 'open', '#4c5db4'),
  look('meadow', 'Meadow', set('meadow'), 'none', 'round', 26, 'open', '#e8b63c'),
  look('winter', 'Winter', set('winter'), 'none', 'bevel', 26, 'open', '#dfe8ee'),
  look('pets', 'Pets', set('pets'), 'none', 'round', 26, 'block', '#d98a4e'),
];
/** The carving alone, to put on any frame. */
export const SETS = [{ id: 'plain', name: 'None', set: { ornaments: 'none', crest: 'none', sides: 'none', rim: 'none' } }, ...STYLES.filter((o) => o.set.crest !== 'none' || o.set.rim !== 'none').map(({ id, name, set: { ornaments, crest, sides, rim } }) => ({ id, name, set: { ornaments, crest, sides, rim } }))];

/** The smallest and largest of each size, in mm. */
export const LIMITS = {
  w: [50, 700], h: [50, 700], round: [80, 380], hexagon: [100, 380], heart: [100, 300], rail: [16, 45], cover: [2, 12], extra: [0, 20], relief: [2, 6],
  pane: [0, 4], thick: [0.2, 15], room: [0, 45], cloth: [0.2, 3], mat: [8, 80], between: [12, 60], own: [3, 60], deep: [8, 60],
} satisfies Record<string, P2>;
export const WHOLE = 900; // and the most that several pictures may take up together

export const DEFAULTS: Recipe = {
  v: 1, holds: 'picture', shape: 'rect', w: 127, h: 177.8, rail: 21, cover: 4, extra: 0, relief: 4,
  profile: 'ogee', corners: ['square', 'square', 'square', 'square'],
  ornaments: ['none', 'none', 'none', 'none'], crest: 'none', sides: 'none', rim: 'none', edge: 'none',
  many: '1x1', between: 25.4, mat: 0, matColor: '#fbf8f0', pane: 0, thick: 0.5, room: 0, cable: false, stand: 'both', hook: 'keyhole', foot: 'wedge', inside: 'plain', light: false,
  fit: 'normal', bed: 256, frameColor: '#f4f1ea',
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
  // Several pictures share a mat with a window for each, so they need one. Together they stay a size people can print.
  const many = holds === 'picture' && shape === 'rect' ? pick(MANY, r.many, '1x1') : '1x1'; const between = num(r.between, LIMITS.between, d.between);
  if (many !== '1x1') { const [c, n] = many.split('x').map(Number); w = num(w, [LIMITS.w[0], (WHOLE - between * (c - 1)) / c]); h = num(h, [LIMITS.h[0], (WHOLE - between * (n - 1)) / n]); }
  return {
    v: 1, holds, shape, w, h, many, between,
    rail: num(r.rail, LIMITS.rail, d.rail), cover: num(r.cover, LIMITS.cover, d.cover),
    extra: num(r.extra, LIMITS.extra, 0), relief: num(r.relief, LIMITS.relief, d.relief),
    profile: pick(PROFILES, r.profile, d.profile),
    corners: four(CORNERS, r.corners, 'square'), ornaments: four(ORNAMENTS, r.ornaments, 'none'),
    crest: pick(CRESTS, r.crest, 'none'), sides: pick(SIDES, r.sides, 'none'), rim: pick(RIMS, r.rim, 'none'), edge: pick(EDGES, r.edge, 'none'),
    mat: ['screen', 'object', 'stand'].includes(holds) || !((r.mat as number) >= 4) ? (many === '1x1' ? 0 : 25.4) : num(r.mat, LIMITS.mat, 0), matColor: color(r.matColor, d.matColor),
    pane: holds === 'cloth' || holds === 'stand' ? 0 : num(r.pane, LIMITS.pane, 0), thick: holds === 'cloth' ? num(r.thick, LIMITS.cloth, CLOTH.thick) : holds === 'stand' ? num(r.thick, LIMITS.own, STAND.thick) : num(r.thick, LIMITS.thick, d.thick),
    room: holds === 'screen' ? num(r.room, LIMITS.room, SCREEN.room) : holds === 'object' ? num(r.room, LIMITS.deep, OBJECT.room) : 0, inside: pick(INSIDES, r.inside, 'plain'),
    cable: r.cable === true, stand: holds === 'stand' ? 'lean' : pick(STANDS, r.stand, d.stand), hook: pick(hooksFor(shape), r.hook, d.hook), foot: pick(feetFor(shape), r.foot, d.foot), light: r.light === true,
    fit: pick(FITS, r.fit, d.fit), bed: pick(BEDS, r.bed, d.bed),
    frameColor: color(r.frameColor, d.frameColor),
  };
}

const all = (x: string): Four<string> => [x, x, x, x];

/** Frames to start from. Made for the app, not sent in by anyone. */
const START: { name: string; recipe: Draft }[] = [
  { name: 'Gallery', recipe: { profile: 'ogee', frameColor: '#f4f1ea' } },
  { name: 'Drawing room', recipe: { foot: 'scroll', profile: 'scoop', ornaments: all('regency'), crest: 'regency', sides: 'regency', edge: 'pearl', rail: 26, frameColor: '#f24e1e' } },
  { name: 'Salon', recipe: { foot: 'scroll', profile: 'panel', rim: 'scrolls', edge: 'pearl', rail: 23, frameColor: '#bf9748' } },
  { name: 'Museum', recipe: { foot: 'open', profile: 'flat', rail: 20, mat: 38.1, w: 127, h: 177.8, frameColor: '#2b2b2f' } },
  { name: 'Family wall', recipe: { foot: 'block', profile: 'flat', rail: 20, many: '2x2', w: 101.6, h: 152.4, mat: 38.1, frameColor: '#7a5138', edge: 'walnut' } },
  { name: 'Keepsake box', recipe: { holds: 'object', ...OBJECT, w: 177.8, h: 177.8, inside: 'pegs', profile: 'ogee', rail: 22, edge: 'none', matColor: '#e9dfc8', frameColor: '#7a5138' } },
  { name: 'Throne', recipe: { foot: 'scroll', profile: 'palace', corners: all('block'), ornaments: all('royal'), crest: 'royal', sides: 'royal', edge: 'rope', relief: 5, rail: 26, frameColor: '#c9a24a' } },
  { name: 'Cameo', recipe: { foot: 'scroll', shape: 'oval', profile: 'ogee', crest: 'roses', sides: 'rose', edge: 'leaf', rail: 26, frameColor: '#e7a9b4' } },
  { name: 'Porthole', recipe: { shape: 'circle', w: 152.4, h: 152.4, profile: 'round', edge: 'rope', frameColor: '#4f7fa8' } },
  { name: 'Chapel', recipe: { foot: 'open', shape: 'arch', w: 127, h: 177.8, profile: 'ogee', crest: 'laurel', edge: 'oak', rail: 24, frameColor: '#b98a55' } },
  { name: 'Honeycomb', recipe: { foot: 'open', shape: 'hexagon', w: 152.4, profile: 'bevel', edge: 'line', rail: 20, frameColor: '#e0a63a' } },
  { name: 'Sweetheart', recipe: { foot: 'scroll', shape: 'heart', w: 152.4, profile: 'round', edge: 'pearl', rail: 22, frameColor: '#d9566b' } },
  { name: 'Cabin', recipe: { foot: 'block', profile: 'bevel', edge: 'walnut', frameColor: '#7a5138' } },
  { name: 'Speakeasy', recipe: { foot: 'step', profile: 'step', corners: all('deco'), ornaments: all('fan'), frameColor: '#17403a' } },
  { name: 'Garden', recipe: { foot: 'scroll', profile: 'swan', corners: all('scoop'), ornaments: all('leaf'), crest: 'laurel', sides: 'laurel', rail: 24, frameColor: '#7d9a78' } },
  { name: 'Whiskers', recipe: { profile: 'round', corners: all('round'), crest: 'ears', edge: 'pearl', frameColor: '#2b2b2f' } },
  { name: 'Barn', recipe: { foot: 'easel', profile: 'flat', edge: 'barn', rail: 26, mat: 25.4, matColor: '#e9dfc8', frameColor: '#8d8b86' } },
  { name: 'Clubhouse', recipe: { profile: 'flat', corners: all('clover'), edge: 'ridge', frameColor: '#c8452f' } },
];
export const STARTERS = START.map((s) => ({ name: s.name, recipe: clean({ ...DEFAULTS, ...s.recipe }) }));
