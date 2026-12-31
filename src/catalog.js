// The catalog and the recipe: everything a frame is made from, as plain data.
// A recipe is a small JSON object. It is all that gets saved or shared; the
// 3D files are rebuilt from it. No DOM and no 3D code in here, so the page,
// the tests and the showcase server all use the same file.

export const SIZES = {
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

export const SHAPES = [
  { id: 'rect', name: 'Rectangle' },
  { id: 'oval', name: 'Oval' },
  { id: 'circle', name: 'Circle', tall: 1 },
  { id: 'arch', name: 'Arch' },
  { id: 'hexagon', name: 'Hexagon', tall: Math.sqrt(3) / 2 },
  { id: 'heart', name: 'Heart', tall: (3 / Math.SQRT2 + 1) / (2 + Math.SQRT2) },
];
/** The shapes that can hold something. `tall` is the height of a shape that has only one size, for each 1 across. */
export const shapesFor = (holds) => SHAPES.filter((o) => (['screen', 'stand'].includes(holds) ? ['rect', 'oval', 'circle'].includes(o.id) : holds !== 'cloth' || o.id !== 'heart'));
/** Shapes that need a curved stand, and the stands and ways to hang that suit each shape. */
export const curved = (shape) => ['oval', 'circle', 'heart'].includes(shape);
export const feetFor = (shape) => FEET.filter((o) => !curved(shape) || !o.flat);
export const hooksFor = (shape) => HOOKS.filter((o) => (shape === 'heart' ? ['keyhole', 'cord'].includes(o.id) : shape !== 'hexagon' || o.id !== 'strips'));
/** One number sets the size of a circle, a hexagon and a heart. */
export const single = (shape) => !!SHAPES.find((o) => o.id === shape)?.tall;
export const rangeOf = (shape) => LIMITS[shape] || LIMITS.round;

// Several pictures behind one mat, as seen from the front: across x down.
export const MANY = [
  { id: '1x1', name: 'One' },
  { id: '2x1', name: '2 across' },
  { id: '1x2', name: '2 down' },
  { id: '3x1', name: '3 across' },
  { id: '1x3', name: '3 down' },
  { id: '2x2', name: '4' },
  { id: '3x2', name: '6 wide' },
  { id: '2x3', name: '6 tall' },
];
/** Where each picture goes, its middle measured from the middle of them all, and how big they are together. */
export function cells({ many = '1x1', between = 0, w, h }) {
  const [cols, rows] = many.split('x').map(Number); const [px, py] = [w + between, h + between]; const at = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) at.push([(c - (cols - 1) / 2) * px, ((rows - 1) / 2 - r) * py]);
  return { cols, rows, at, w: cols * px - between, h: rows * py - between };
}

export const PROFILES = [
  { id: 'scoop', name: 'Scoop' },
  { id: 'ogee', name: 'Classic' },
  { id: 'palace', name: 'Palace' },
  { id: 'swan', name: 'Swan' },
  { id: 'round', name: 'Round' },
  { id: 'step', name: 'Stepped' },
  { id: 'bevel', name: 'Bevel' },
  { id: 'flat', name: 'Flat' },
  { id: 'panel', name: 'Panel' },
  { id: 'band', name: 'Sunk band' },
  { id: 'reverse', name: 'Reverse' },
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
  { id: 'lotus', name: 'Lotus' },
  { id: 'peacock', name: 'Peacock' },
  { id: 'jharokha', name: 'Jharokha' },
  { id: 'tanjore', name: 'Tanjore' },
  { id: 'gothic', name: 'Gothic' },
  { id: 'celtic', name: 'Celtic' },
  { id: 'venetian', name: 'Venetian' },
  { id: 'tulip', name: 'Folk tulips' },
  { id: 'lily', name: 'Lily' },
  { id: 'deco', name: 'Art deco' },
  { id: 'vineyard', name: 'Vineyard' },
  { id: 'seaside', name: 'Seaside' },
  { id: 'woodland', name: 'Woodland' },
  { id: 'night', name: 'Night sky' },
  { id: 'meadow', name: 'Meadow' },
  { id: 'winter', name: 'Winter' },
  { id: 'pets', name: 'Pets' },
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
  { id: 'lotus', name: 'Lotus' },
  { id: 'peacock', name: 'Peacock' },
  { id: 'jharokha', name: 'Jharokha' },
  { id: 'tanjore', name: 'Tanjore' },
  { id: 'gothic', name: 'Gothic' },
  { id: 'celtic', name: 'Celtic' },
  { id: 'venetian', name: 'Venetian' },
  { id: 'tulip', name: 'Folk tulips' },
  { id: 'lily', name: 'Lily' },
  { id: 'deco', name: 'Art deco' },
  { id: 'vineyard', name: 'Vineyard' },
  { id: 'seaside', name: 'Seaside' },
  { id: 'woodland', name: 'Woodland' },
  { id: 'night', name: 'Night sky' },
  { id: 'meadow', name: 'Meadow' },
  { id: 'winter', name: 'Winter' },
  { id: 'pets', name: 'Pets' },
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
  { id: 'lotus', name: 'Lotus' },
  { id: 'peacock', name: 'Peacock' },
  { id: 'jharokha', name: 'Jharokha' },
  { id: 'tanjore', name: 'Tanjore' },
  { id: 'gothic', name: 'Gothic' },
  { id: 'celtic', name: 'Celtic' },
  { id: 'venetian', name: 'Venetian' },
  { id: 'tulip', name: 'Folk tulips' },
  { id: 'lily', name: 'Lily' },
  { id: 'deco', name: 'Art deco' },
  { id: 'vineyard', name: 'Vineyard' },
  { id: 'seaside', name: 'Seaside' },
  { id: 'woodland', name: 'Woodland' },
  { id: 'night', name: 'Night sky' },
  { id: 'meadow', name: 'Meadow' },
  { id: 'winter', name: 'Winter' },
  { id: 'pets', name: 'Pets' },
];

// The outer edge of the frame, carved all the way round.
export const RIMS = [
  { id: 'none', name: 'Straight' },
  { id: 'scrolls', name: 'Scrolls and flowers' },
];

// Surfaces of the rails: grain cut in, or raised rows. `tint` is the colour the preview
// takes when someone picks one and hasn't chosen a colour yet.
export const EDGES = [
  { id: 'none', name: 'Plain' },
  { id: 'oak', name: 'Oak', tint: '#c79a62' },
  { id: 'walnut', name: 'Walnut', tint: '#7a5138' },
  { id: 'pine', name: 'Pine', tint: '#e2c08c' },
  { id: 'barn', name: 'Barnwood', tint: '#8d8b86' },
  { id: 'marble', name: 'Marble', tint: '#e8e6e1' },
  { id: 'reeded', name: 'Reeded' },
  { id: 'diamond', name: 'Diamond' },
  { id: 'pearl', name: 'Pearls' },
  { id: 'rope', name: 'Rope' },
  { id: 'leaf', name: 'Leaf row' },
  { id: 'egg', name: 'Egg and dart' },
  { id: 'scroll', name: 'Vine scroll' },
  { id: 'duo', name: 'Rope and pearls' },
  { id: 'vine', name: 'Leaf band and pearls' },
  { id: 'key', name: 'Greek key' },
  { id: 'ridge', name: 'Flutes' },
  { id: 'line', name: 'Lines' },
];

export const STANDS = [
  { id: 'hang', name: 'Hang' },
  { id: 'lean', name: 'Lean' },
  { id: 'both', name: 'Both' },
];

// What the wall end of a hanging frame looks like. All of it is printed in.
export const HOOKS = [
  { id: 'keyhole', name: 'Keyhole' },
  { id: 'sawtooth', name: 'Sawtooth' },
  { id: 'cord', name: 'Cord' },
  { id: 'strips', name: 'Sticky strips' },
  { id: 'bar', name: 'Wall bar' },
];

// What is inside a shadow box to hold things.
export const INSIDES = [
  { id: 'plain', name: 'Plain' },
  { id: 'holes', name: 'Tie holes' },
  { id: 'pegs', name: 'Pegs' },
  { id: 'shelf', name: 'Shelf' },
];

// Stands to lean on. A round frame needs one with its own curve, so the last two are for straight edges.
export const FEET = [
  { id: 'wedge', name: 'Plain' },
  { id: 'scroll', name: 'Scroll' },
  { id: 'step', name: 'Stepped' },
  { id: 'open', name: 'Open' },
  { id: 'block', name: 'Long block', flat: true },
  { id: 'easel', name: 'Easel', flat: true },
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

/** The kinds of carving and whole looks, so a list shows a handful at a time. */
export const GROUPS = [
  { id: 'simple', name: 'Simple', has: ['modern', 'gallery', 'traditional', 'vintage', 'rustic', 'leaf', 'fan', 'bloom', 'star', 'heart', 'bead', 'sunrise', 'crown', 'laurel', 'ears', 'bow', 'moon', 'gem'] },
  { id: 'classic', name: 'Classic', has: ['antique', 'baroque', 'regency', 'royal', 'rococo', 'rosy', 'acanthus', 'filigree', 'rose', 'roses', 'fleur', 'shell'] },
  { id: 'india', name: 'India', has: ['peacock', 'lotus', 'jharokha', 'tanjore'] },
  { id: 'europe', name: 'Europe', has: ['gothic', 'celtic', 'venetian', 'tulip', 'lily', 'deco'] },
  { id: 'nature', name: 'Nature', has: ['vineyard', 'seaside', 'woodland', 'night', 'meadow', 'winter', 'pets'] },
];
export const groupOf = (id) => GROUPS.find((g) => g.has.includes(id))?.id;

// One tap for a whole style, named the way frame shops name them.
const BARE = { ornaments: 'none', crest: 'none', sides: 'none', rim: 'none', mat: 0 };
export const STYLES = [
  { id: 'modern', name: 'Modern', set: { ...BARE, edge: 'none', profile: 'flat', rail: 20, foot: 'block', frameColor: '#2b2b2f' } },
  { id: 'gallery', name: 'Gallery', set: { ...BARE, edge: 'none', profile: 'flat', rail: 20, mat: 25.4, foot: 'open', frameColor: '#2b2b2f' } },
  { id: 'traditional', name: 'Traditional', set: { ...BARE, edge: 'pearl', profile: 'ogee', rail: 24, foot: 'open', frameColor: '#7a5138' } },
  { id: 'vintage', name: 'Vintage', set: { ...BARE, edge: 'duo', profile: 'scoop', rail: 26, foot: 'scroll', frameColor: '#c9a24a' } },
  { id: 'rustic', name: 'Rustic', set: { ...BARE, edge: 'barn', profile: 'flat', rail: 26, foot: 'block', frameColor: '#8d8b86' } },
  { id: 'regency', name: 'Regency', set: { ornaments: 'regency', crest: 'regency', sides: 'regency', rim: 'none', edge: 'pearl', profile: 'scoop', rail: 26, mat: 0, foot: 'scroll', frameColor: '#f4f1ea' } },
  { id: 'royal', name: 'Royal', set: { ornaments: 'royal', crest: 'royal', sides: 'royal', rim: 'none', edge: 'rope', profile: 'palace', rail: 26, mat: 0, foot: 'scroll', frameColor: '#c9a24a' } },
  { id: 'antique', name: 'Antique', set: { ...BARE, edge: 'vine', profile: 'band', rail: 30, foot: 'scroll', frameColor: '#c9a24a' } },
  { id: 'baroque', name: 'Baroque', set: { ...BARE, rim: 'scrolls', edge: 'pearl', profile: 'panel', rail: 23, foot: 'scroll', frameColor: '#bf9748' } },
  { id: 'rococo', name: 'Rococo', set: { ornaments: 'acanthus', crest: 'shell', sides: 'shell', rim: 'none', edge: 'scroll', profile: 'swan', rail: 26, mat: 0, foot: 'scroll', frameColor: '#c9a24a' } },
  { id: 'rosy', name: 'Rose garden', set: { ornaments: 'rose', crest: 'roses', sides: 'rose', rim: 'none', edge: 'leaf', profile: 'ogee', rail: 26, mat: 0, foot: 'open', frameColor: '#e7a9b4' } },
  { id: 'lotus', name: 'Lotus', set: { ornaments: 'lotus', crest: 'lotus', sides: 'lotus', rim: 'none', edge: 'none', profile: 'scoop', rail: 26, mat: 0, foot: 'scroll', frameColor: '#e58aa0' } },
  { id: 'peacock', name: 'Peacock', set: { ornaments: 'peacock', crest: 'peacock', sides: 'peacock', rim: 'none', edge: 'rope', profile: 'ogee', rail: 26, mat: 0, foot: 'open', frameColor: '#17807e' } },
  { id: 'jharokha', name: 'Jharokha', set: { ornaments: 'jharokha', crest: 'jharokha', sides: 'jharokha', rim: 'none', edge: 'pearl', profile: 'flat', rail: 28, mat: 0, foot: 'block', frameColor: '#c9764a' } },
  { id: 'tanjore', name: 'Tanjore', set: { ornaments: 'tanjore', crest: 'tanjore', sides: 'tanjore', rim: 'none', edge: 'pearl', profile: 'palace', rail: 28, mat: 0, foot: 'scroll', frameColor: '#c9a24a' } },
  { id: 'gothic', name: 'Gothic', set: { ornaments: 'gothic', crest: 'gothic', sides: 'gothic', rim: 'none', edge: 'none', profile: 'bevel', rail: 26, mat: 0, foot: 'block', frameColor: '#6f7680' } },
  { id: 'celtic', name: 'Celtic', set: { ornaments: 'celtic', crest: 'celtic', sides: 'celtic', rim: 'none', edge: 'none', profile: 'flat', rail: 26, mat: 0, foot: 'block', frameColor: '#2f6b4a' } },
  { id: 'venetian', name: 'Venetian', set: { ornaments: 'venetian', crest: 'venetian', sides: 'venetian', rim: 'none', edge: 'pearl', profile: 'swan', rail: 28, mat: 0, foot: 'scroll', frameColor: '#a9432f' } },
  { id: 'tulip', name: 'Folk tulips', set: { ornaments: 'tulip', crest: 'tulip', sides: 'tulip', rim: 'none', edge: 'none', profile: 'flat', rail: 24, mat: 0, foot: 'open', frameColor: '#3c6fb0' } },
  { id: 'lily', name: 'Lily', set: { ornaments: 'lily', crest: 'lily', sides: 'lily', rim: 'none', edge: 'none', profile: 'swan', rail: 26, mat: 0, foot: 'scroll', frameColor: '#6f8f5a' } },
  { id: 'deco', name: 'Art deco', set: { ornaments: 'deco', crest: 'deco', sides: 'deco', rim: 'none', edge: 'none', profile: 'flat', rail: 26, mat: 0, foot: 'block', frameColor: '#3f9184' } },
  { id: 'vineyard', name: 'Vineyard', set: { ornaments: 'vineyard', crest: 'vineyard', sides: 'vineyard', rim: 'none', edge: 'none', profile: 'ogee', rail: 26, mat: 0, foot: 'open', frameColor: '#6d3b5e' } },
  { id: 'seaside', name: 'Seaside', set: { ornaments: 'seaside', crest: 'seaside', sides: 'seaside', rim: 'none', edge: 'rope', profile: 'round', rail: 26, mat: 0, foot: 'open', frameColor: '#8cc3cf' } },
  { id: 'woodland', name: 'Woodland', set: { ornaments: 'woodland', crest: 'woodland', sides: 'woodland', rim: 'none', edge: 'oak', profile: 'flat', rail: 26, mat: 0, foot: 'block', frameColor: '#7a5138' } },
  { id: 'night', name: 'Night sky', set: { ornaments: 'night', crest: 'night', sides: 'night', rim: 'none', edge: 'none', profile: 'scoop', rail: 26, mat: 0, foot: 'open', frameColor: '#4c5db4' } },
  { id: 'meadow', name: 'Meadow', set: { ornaments: 'meadow', crest: 'meadow', sides: 'meadow', rim: 'none', edge: 'none', profile: 'round', rail: 26, mat: 0, foot: 'open', frameColor: '#e8b63c' } },
  { id: 'winter', name: 'Winter', set: { ornaments: 'winter', crest: 'winter', sides: 'winter', rim: 'none', edge: 'none', profile: 'bevel', rail: 26, mat: 0, foot: 'open', frameColor: '#dfe8ee' } },
  { id: 'pets', name: 'Pets', set: { ornaments: 'pets', crest: 'pets', sides: 'pets', rim: 'none', edge: 'none', profile: 'round', rail: 26, mat: 0, foot: 'block', frameColor: '#d98a4e' } },
];
/** The carving alone, to put on any frame. */
export const SETS = [{ id: 'plain', name: 'None', set: { ornaments: 'none', crest: 'none', sides: 'none', rim: 'none' } }, ...STYLES.filter((o) => o.set.crest !== 'none' || o.set.rim !== 'none').map(({ id, name, set: { ornaments, crest, sides, rim } }) => ({ id, name, set: { ornaments, crest, sides, rim } }))];

export const LIMITS = {
  w: [50, 700], h: [50, 700], round: [80, 380], hexagon: [100, 380], heart: [100, 300], rail: [16, 45], cover: [2, 12], extra: [0, 20], relief: [2, 6],
  pane: [0, 4], thick: [0.2, 15], room: [0, 45], cloth: [0.2, 3], mat: [8, 80], between: [12, 60], whole: 900, own: [3, 60], deep: [8, 60],
};

export const DEFAULTS = {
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
export const STAND = { thick: 18, room: 0, cable: false, pane: 0, mat: 0, stand: 'lean' };
// Cloth is pulled over a printed board, so nothing may press on the stitches.
export const CLOTH = { thick: 0.6, room: 0, cable: false, pane: 0, cover: 4 };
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
  const holds = ['screen', 'cloth', 'object', 'stand'].includes(r.holds) ? r.holds : 'picture';
  const shape = pick(shapesFor(holds), r.shape, 'rect'); const { tall } = SHAPES.find((o) => o.id === shape);
  let w = num(r.w, LIMITS.w, d.w); let h = num(r.h, LIMITS.h, d.h);
  if (shape !== 'rect') { w = num(w, rangeOf(shape)); h = tall ? Math.round(w * tall * 100) / 100 : num(num(h, LIMITS.round), [w * (shape === 'arch' ? 0.8 : 0.5), w * 2]); }
  // Several pictures share a mat with a window for each, so they need one. Together they stay a size people can print.
  const many = holds === 'picture' && shape === 'rect' ? pick(MANY, r.many, '1x1') : '1x1'; const between = num(r.between, LIMITS.between, d.between);
  if (many !== '1x1') { const [c, n] = many.split('x').map(Number); w = num(w, [LIMITS.w[0], (LIMITS.whole - between * (c - 1)) / c]); h = num(h, [LIMITS.h[0], (LIMITS.whole - between * (n - 1)) / n]); }
  return {
    v: 1, holds, shape, w, h, many, between,
    rail: num(r.rail, LIMITS.rail, d.rail), cover: num(r.cover, LIMITS.cover, d.cover),
    extra: num(r.extra, LIMITS.extra, 0), relief: num(r.relief, LIMITS.relief, d.relief),
    profile: pick(PROFILES, r.profile, d.profile),
    corners: four(CORNERS, r.corners, 'square'), ornaments: four(ORNAMENTS, r.ornaments, 'none'),
    crest: pick(CRESTS, r.crest, 'none'), sides: pick(SIDES, r.sides, 'none'), rim: pick(RIMS, r.rim, 'none'), edge: pick(EDGES, r.edge, 'none'),
    mat: ['screen', 'object', 'stand'].includes(holds) || !(r.mat >= 4) ? (many === '1x1' ? 0 : 25.4) : num(r.mat, LIMITS.mat, 0), matColor: color(r.matColor, d.matColor),
    pane: holds === 'cloth' || holds === 'stand' ? 0 : num(r.pane, LIMITS.pane, 0), thick: holds === 'cloth' ? num(r.thick, LIMITS.cloth, CLOTH.thick) : holds === 'stand' ? num(r.thick, LIMITS.own, STAND.thick) : num(r.thick, LIMITS.thick, d.thick),
    room: holds === 'screen' ? num(r.room, LIMITS.room, SCREEN.room) : holds === 'object' ? num(r.room, LIMITS.deep, OBJECT.room) : 0, inside: pick(INSIDES, r.inside, 'plain'),
    cable: r.cable === true, stand: holds === 'stand' ? 'lean' : pick(STANDS, r.stand, d.stand), hook: pick(hooksFor(shape), r.hook, d.hook), foot: pick(feetFor(shape), r.foot, d.foot), light: r.light === true,
    fit: pick(FITS, r.fit, d.fit), bed: has(BEDS, r.bed) ? r.bed : d.bed,
    frameColor: color(r.frameColor, d.frameColor),
  };
}

const all = (x) => [x, x, x, x];

/** Frames to start from. Made for the app, not sent in by anyone. */
export const STARTERS = [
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
].map((s) => ({ name: s.name, recipe: clean({ ...DEFAULTS, ...s.recipe }) }));
