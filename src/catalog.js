// The catalog and the recipe: everything a frame is made from, as plain data.
// A recipe is a small JSON object. It is all that gets saved or shared; the
// 3D files are rebuilt from it. No DOM and no 3D code in here, so the page,
// the tests and the showcase server all use the same file.

export const SIZES = {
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

export const SHAPES = [
  { id: 'rect', name: 'Rectangle' },
  { id: 'oval', name: 'Oval' },
  { id: 'circle', name: 'Circle' },
];

export const PROFILES = [
  { id: 'scoop', name: 'Scoop' },
  { id: 'ogee', name: 'Classic' },
  { id: 'palace', name: 'Palace' },
  { id: 'swan', name: 'Swan' },
  { id: 'round', name: 'Round' },
  { id: 'step', name: 'Stepped' },
  { id: 'bevel', name: 'Bevel' },
  { id: 'flat', name: 'Flat' },
];

export const CORNERS = [
  { id: 'square', name: 'Square' },
  { id: 'round', name: 'Rounded' },
  { id: 'cut', name: 'Cut' },
  { id: 'scoop', name: 'Scoop' },
  { id: 'deco', name: 'Deco step' },
  { id: 'block', name: 'Block' },
  { id: 'disc', name: 'Disc' },
  { id: 'clover', name: 'Clover' },
  { id: 'diamond', name: 'Diamond' },
];

// Carved into the corners, printed as part of the frame.
export const ORNAMENTS = [
  { id: 'none', name: 'None' },
  { id: 'leaf', name: 'Leaves' },
  { id: 'fan', name: 'Fan' },
  { id: 'bloom', name: 'Bloom' },
  { id: 'star', name: 'Stars' },
  { id: 'heart', name: 'Hearts' },
  { id: 'bead', name: 'Beads' },
  { id: 'regency', name: 'Regency' },
  { id: 'royal', name: 'Royal' },
  { id: 'acanthus', name: 'Acanthus' },
  { id: 'filigree', name: 'Filigree' },
  { id: 'rose', name: 'Roses' },
];

// Carved into the middle of the top rail.
export const CRESTS = [
  { id: 'none', name: 'None' },
  { id: 'sunrise', name: 'Sunrise' },
  { id: 'crown', name: 'Crown' },
  { id: 'laurel', name: 'Laurel' },
  { id: 'ears', name: 'Cat ears' },
  { id: 'bow', name: 'Bow' },
  { id: 'moon', name: 'Moon' },
  { id: 'heart', name: 'Heart' },
  { id: 'regency', name: 'Regency' },
  { id: 'royal', name: 'Royal' },
  { id: 'fleur', name: 'Fleur-de-lis' },
  { id: 'shell', name: 'Shell' },
  { id: 'roses', name: 'Roses' },
];

// Carved into the middle of the left and right rails.
export const SIDES = [
  { id: 'none', name: 'None' },
  { id: 'regency', name: 'Regency' },
  { id: 'royal', name: 'Royal' },
  { id: 'gem', name: 'Jewel' },
  { id: 'shell', name: 'Shell' },
  { id: 'rose', name: 'Rose' },
  { id: 'laurel', name: 'Laurel' },
  { id: 'bead', name: 'Beads' },
];

// Surfaces of the rails: grain cut in, or raised rows. `tint` is the colour the preview
// takes when someone picks one and hasn't chosen a colour yet.
export const EDGES = [
  { id: 'none', name: 'Plain' },
  { id: 'oak', name: 'Oak', tint: '#c79a62' },
  { id: 'walnut', name: 'Walnut', tint: '#7a5138' },
  { id: 'pine', name: 'Pine', tint: '#e2c08c' },
  { id: 'marble', name: 'Marble', tint: '#e8e6e1' },
  { id: 'reeded', name: 'Reeded' },
  { id: 'diamond', name: 'Diamond' },
  { id: 'pearl', name: 'Pearls' },
  { id: 'rope', name: 'Rope' },
  { id: 'leaf', name: 'Leaf row' },
  { id: 'ridge', name: 'Flutes' },
  { id: 'line', name: 'Lines' },
];

export const STANDS = [
  { id: 'hang', name: 'Hang' },
  { id: 'lean', name: 'Lean' },
  { id: 'both', name: 'Both' },
];

export const FITS = [
  { id: 'snug', name: 'Snug', gap: 0.15 },
  { id: 'normal', name: 'Normal', gap: 0.22 },
  { id: 'loose', name: 'Loose', gap: 0.32 },
];

export const BEDS = [
  { id: 180, name: '180 mm' },
  { id: 220, name: '220 mm' },
  { id: 256, name: '256 mm' },
  { id: 300, name: '300 mm' },
  { id: 350, name: '350 mm' },
];

// One tap for a whole style.
export const STYLES = [
  { id: 'plain', name: 'Plain', set: { ornaments: 'none', crest: 'none', sides: 'none', edge: 'none' } },
  { id: 'regency', name: 'Regency', set: { ornaments: 'regency', crest: 'regency', sides: 'regency', edge: 'pearl', profile: 'scoop', rail: 26 } },
  { id: 'royal', name: 'Royal', set: { ornaments: 'royal', crest: 'royal', sides: 'royal', edge: 'rope', profile: 'palace', rail: 26 } },
  { id: 'rococo', name: 'Rococo', set: { ornaments: 'acanthus', crest: 'shell', sides: 'shell', edge: 'none', profile: 'swan', rail: 26 } },
  { id: 'rosy', name: 'Rose garden', set: { ornaments: 'rose', crest: 'roses', sides: 'rose', edge: 'leaf', profile: 'ogee', rail: 26 } },
];

export const LIMITS = {
  w: [50, 700], h: [50, 700], round: [80, 380], rail: [16, 45], cover: [2, 12], extra: [0, 20], relief: [2, 6],
  pane: [0, 4], thick: [0.2, 15], room: [0, 45],
};

export const DEFAULTS = {
  v: 1, holds: 'picture', shape: 'rect', w: 127, h: 177.8, rail: 21, cover: 4, extra: 0, relief: 4,
  profile: 'ogee', corners: ['square', 'square', 'square', 'square'],
  ornaments: ['none', 'none', 'none', 'none'], crest: 'none', sides: 'none', edge: 'none',
  pane: 0, thick: 0.5, room: 0, cable: false, stand: 'both', light: false,
  fit: 'normal', bed: 256, frameColor: '#f4f1ea',
};

// What changes when the frame is for a screen instead of a picture.
export const SCREEN = { thick: 1.5, room: 18, cable: true, pane: 0, cover: 3 };
export const PICTURE = { thick: 0.5, room: 0, cable: false, pane: 0, cover: 4 };

const has = (list, id) => list.some((x) => x.id === id);
const num = (v, [lo, hi], d) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : d;
  return Math.round(Math.min(hi, Math.max(lo, n)) * 100) / 100;
};
const color = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);

/** Turn anything (a saved file, a request body) into a valid recipe. */
export function clean(input) {
  const r = input && typeof input === 'object' ? input : {};
  const d = DEFAULTS;
  const pick = (list, v, dv) => (has(list, v) ? v : dv);
  const four = (list, v, dv) => [0, 1, 2, 3].map((i) => pick(list, Array.isArray(v) ? v[i] : undefined, dv));
  const holds = r.holds === 'screen' ? 'screen' : 'picture';
  const shape = pick(SHAPES, r.shape, 'rect');
  let w = num(r.w, LIMITS.w, d.w); let h = num(r.h, LIMITS.h, d.h);
  if (shape !== 'rect') { w = num(w, LIMITS.round); h = shape === 'circle' ? w : num(num(h, LIMITS.round), [w / 2, w * 2]); }
  return {
    v: 1, holds, shape, w, h,
    rail: num(r.rail, LIMITS.rail, d.rail), cover: num(r.cover, LIMITS.cover, d.cover),
    extra: num(r.extra, LIMITS.extra, 0), relief: num(r.relief, LIMITS.relief, d.relief),
    profile: pick(PROFILES, r.profile, d.profile),
    corners: four(CORNERS, r.corners, 'square'), ornaments: four(ORNAMENTS, r.ornaments, 'none'),
    crest: pick(CRESTS, r.crest, 'none'), sides: pick(SIDES, r.sides, 'none'), edge: pick(EDGES, r.edge, 'none'),
    pane: num(r.pane, LIMITS.pane, 0), thick: num(r.thick, LIMITS.thick, d.thick),
    room: holds === 'screen' ? num(r.room, LIMITS.room, SCREEN.room) : 0,
    cable: r.cable === true, stand: pick(STANDS, r.stand, d.stand), light: r.light === true,
    fit: pick(FITS, r.fit, d.fit), bed: has(BEDS, r.bed) ? r.bed : d.bed,
    frameColor: color(r.frameColor, d.frameColor),
  };
}

const all = (x) => [x, x, x, x];

/** Frames to start from. Made for the app, not sent in by anyone. */
export const STARTERS = [
  { name: 'Gallery', recipe: { profile: 'ogee', frameColor: '#f4f1ea' } },
  { name: 'Drawing room', recipe: { profile: 'scoop', ornaments: all('regency'), crest: 'regency', sides: 'regency', edge: 'pearl', rail: 26, frameColor: '#f24e1e' } },
  { name: 'Throne', recipe: { profile: 'palace', corners: all('block'), ornaments: all('royal'), crest: 'royal', sides: 'royal', edge: 'rope', relief: 5, rail: 26, frameColor: '#c9a24a' } },
  { name: 'Cameo', recipe: { shape: 'oval', profile: 'ogee', crest: 'roses', sides: 'rose', edge: 'leaf', rail: 26, frameColor: '#e7a9b4' } },
  { name: 'Porthole', recipe: { shape: 'circle', w: 152.4, h: 152.4, profile: 'round', edge: 'rope', frameColor: '#4f7fa8' } },
  { name: 'Cabin', recipe: { profile: 'bevel', edge: 'walnut', frameColor: '#7a5138' } },
  { name: 'Speakeasy', recipe: { profile: 'step', corners: all('deco'), ornaments: all('fan'), frameColor: '#17403a' } },
  { name: 'Garden', recipe: { profile: 'swan', corners: all('scoop'), ornaments: all('leaf'), crest: 'laurel', sides: 'laurel', rail: 24, frameColor: '#7d9a78' } },
  { name: 'Whiskers', recipe: { profile: 'round', corners: all('round'), crest: 'ears', edge: 'pearl', frameColor: '#2b2b2f' } },
  { name: 'Clubhouse', recipe: { profile: 'flat', corners: all('clover'), edge: 'ridge', frameColor: '#c8452f' } },
].map((s) => ({ name: s.name, recipe: clean({ ...DEFAULTS, ...s.recipe }) }));
