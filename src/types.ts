// The shapes of the data that the parts of the app hand to each other.
import type { Strip } from './tape.ts';
import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import type { BEDS, FEET, FITS, HOOKS, INSIDES, MANY, SHAPES, STANDS } from './catalog.ts';
import type { Placed8 } from './place.ts';
import type { Outline } from './shapes.ts';

export type P2 = [number, number];
export type P3 = [number, number, number];
export type Four<T> = [T, T, T, T];
type Id<L extends readonly { id: unknown }[]> = L[number]['id'];

// --- what someone picks ---------------------------------------------------------
export type Holds = 'picture' | 'screen' | 'cloth' | 'object' | 'stand';
export type ShapeId = Id<typeof SHAPES>;
export type Hook = Id<typeof HOOKS>;
/** A whole frame, as its maker's choices. This is what gets saved and shared. */
export interface Recipe {
  v: 1; holds: Holds; shape: ShapeId; w: number; h: number; many: Id<typeof MANY>; between: number;
  rail: number; cover: number; extra: number; relief: number; profile: string;
  corners: Four<string>; ornaments: Four<string>; crest: string; sides: string; rim: string; edge: string;
  mat: number; matColor: string; pane: number; thick: number; room: number; inside: Id<typeof INSIDES>; cable: boolean;
  stand: Id<typeof STANDS>; hook: Hook; tape: boolean; turn: boolean; foot: Id<typeof FEET>; light: boolean; fit: Id<typeof FITS>; bed: Id<typeof BEDS>; frameColor: string;
  /** Someone's own: a molding as points like the catalog's (`soft` rounds it between them), a pattern for the finish, and ornaments. */
  line: P2[]; soft: boolean; skin: Skin | null; imports: Import[];
}
/** Anything that `clean` can turn into a recipe. */
export type Draft = Partial<Recipe>;
export type Format = 'stl' | 'obj';
export type Unit = 'in' | 'mm';

// --- someone's own ornaments --------------------------------------------------------
/** A side of a file, named the way a slicer shows it. */
export type Face = 'top' | 'bottom' | 'front' | 'back' | 'left' | 'right';
/** A spot on the frame, as seen from the front: top left, top, top right and so on. */
export type Spot8 = 'tl' | 't' | 'tr' | 'r' | 'br' | 'b' | 'bl' | 'l';
/** An ornament on a frame. `file` names it in relief.ts; the rest is its place and size: `size` its longer side, `tall` how far it stands out, `sink` how far it is set in (mm), `turn` in degrees. See place.ts. */
export interface Import { file: string; name: string; face: Face; at: Spot8[]; size: number; tall: number; sink: number; turn: number; flip: boolean; along: number; across: number }
/** A pattern pressed into the face of the rails. `size` is how long one repeat is, `deep` how deep it goes (mm). `turn` lays it across, `swap` turns high and low round. */
export interface Skin { file: string; name: string; face: Face; size: number; deep: number; turn: boolean; swap: boolean }
/** One side of a file: how high it stands (0 to 65535) and how much of each spot it covers (0 to 255). `long` is its longer side in the file, `deep` its depth for each 1 of that. */
export interface Relief { w: number; h: number; long: number; deep: number; high: Uint16Array; cover: Uint8Array }
export interface Ornament { id: string; name: string; front: Face; views: Partial<Record<Face, Relief>> }

// --- carving ----------------------------------------------------------------------
export type Cap = [number, number, number, number, number, number];
/** One raised shape: an outline, or a stroke with round ends. See ornaments.ts. */
export type Mark = { on?: number; top?: 'flat' | 'sharp'; bite?: P2[]; lean?: { dir: P2; by: number } } & ({ poly: P2[]; cap?: undefined } | { cap: Cap; poly?: undefined });
export type Move = [number, number, number, number, number, number];
/** A drawing in the catalog: steps, or shapes of its own. See `marks` in ornaments.ts. */
export type Step = Mark | Drawing;
export type Drawing = (string | number | number[] | P2[] | Step)[];
export type Place = 'corner' | 'top' | 'side';
export interface Group { key: string; where: number | 'top' | 'side' | 'edge'; list: Mark[]; move: Move }

// --- the catalog: a row for each thing to choose ------------------------------------
export interface Item { id: string; name: string }
export interface Carving extends Item { kind?: string; art?: Drawing }
export interface Wood { gap: number; wave: number; knots: number; pores: number; run: number; crack?: number }
/** A carved edge: one length of it, its flower at the corners and its middle, and how long each is. */
export interface Edge extends Item { long: number; corner: number; middle: number; run: Drawing; flower: Drawing; centre: Drawing }
export type Look = Pick<Recipe, 'crest' | 'sides' | 'rim' | 'edge' | 'profile' | 'rail' | 'foot' | 'frameColor' | 'mat'> & { ornaments: string };
/** The tables in catalog/, as they come. */
export interface Tables {
  kinds: Item[];
  sizes: (Item & { shape: ShapeId; w: number; h?: number })[];
  moldings: (Item & { line: P2[]; thin?: boolean })[];
  finishes: (Item & { color?: string; wood?: Wood })[];
  carvings: (Item & { part: Place; kind: string; art: Drawing })[];
  edges: Edge[];
  styles: (Item & { kind: string } & Partial<Look>)[];
  starters: ({ name: string } & Draft)[];
  colors: { part: 'backdrop' | 'frame' | 'mat'; name: string; color: string; dark?: string }[];
}

// --- solids ------------------------------------------------------------------------
export type Kernel = ManifoldToplevel;
export type Solid = Manifold;
/** Notes a solid or a flat section down, so it can be freed later. */
export type Keep = <T extends Manifold | CrossSection>(m: T) => T;
export interface Mesh { pos: Float32Array; idx: Uint32Array }
export type Kind = 'frame' | 'back' | 'mat' | 'tray' | 'board' | 'clamp' | 'spacer' | 'bar' | 'foot' | 'base';
export interface Print { mesh: Mesh; size: P3; count: number; hole: P2 | null }
export interface Part { id: string; name: string; kind: Kind | 'ghost'; mesh: Mesh; print: Print | null; volume: number; ok: boolean; solid: Solid }
export interface Stand { id: string; name: string; kind: 'foot' | 'base'; solids: Solid[]; print: Solid; count: number; at: number; tilt: number }

// --- the frame, worked out ------------------------------------------------------------
/** `mid` is how far along it its label goes, and `to` the way the label lies from there, if not away from what it measures. */
export interface Line { a: P3; b: P3; off: P3; mid?: number; to?: P3 }
export type Side = 'front' | 'back' | 'side';
/** The numbers of a recipe that can be changed on the model. */
export type Amount = 'w' | 'h' | 'rail' | 'mat' | 'between' | 'cover' | 'relief' | 'thick' | 'room' | 'extra';
/** A size on the model. `edit` is the number it follows: what that was (`at`), and how much it changes for each mm here. `zone` is the part of the frame it belongs to, as outlines with holes, flat on the front or on the cut. One put `aside` shows only while its slider moves. */
export interface Measure { id: string; name: string; view: Side; mm: number; line?: Line; edit?: { k: Amount; at: number; by: number }; zone?: P2[][][]; aside?: boolean }
/** Where the frame is cut to look inside: how far right of the middle, seen from the front, and what of it to show. */
export interface Cut { x: number; y: P2; z: P2 }
export interface Latch { c: number; dir: number; long: number; way?: string }
export interface Picture { w: number; h: number; at: P2[]; z: number }
/** What the page and the guide need to know about a finished frame. */
export interface Info {
  recipe: Recipe; brim: number; first: number[]; outer: P3; size: P3; depth: number; front: number; rail: number; split: boolean; notes: string[]; fits: boolean; volume: number;
  hang: number; hook: Hook | 'none'; at: number[]; side: number[]; lift: number; strips: Strip[]; screws: number; apart: number; cable: boolean; foot: number; tilt: number; zc: number; round: boolean; pivot: number;
  latches: Latch[]; lugs: number[]; snaps: Latch[]; deep: number; sheet: P2; usable: number; picture: Picture; measures: Measure[]; cut: Cut;
  pegs?: P3[]; shelf?: number | null; barY?: number; cordY?: number; sideCord?: number; low?: number; half?: number; key?: number; wider?: number; reach?: number; gap?: number;
}
export interface Built { info: Info; parts: Part[]; free: () => void }
/** One part on a print bed, with its middle at (x, y). */
export interface Placed { name: string; kind: Part['kind']; mesh: Mesh; x: number; y: number }
export interface Guide { steps: string[]; print: string[]; need: string[]; beds: number; bed: number }
/** What the builder sends back to the page. */
export interface Result { info: Info; guide: Guide; parts: (Pick<Part, 'id' | 'name' | 'kind' | 'mesh'> & { print: Pick<Print, 'size' | 'count'> | null })[]; beds: Placed[][] }

/** A cut across the frame: where its tab stands, which way is out, how far in the cut goes, and how wide the tab's head is. */
export interface Joint { p: P2; n: P2; in: number; mitre: boolean; w: number }

/** The sizes that follow from a recipe, before anything is built. */
export interface Plan {
  p: Recipe; recipe: Recipe; f: Outline | null; round: boolean; set: ReturnType<typeof import('./catalog.ts').cells>; notes: string[];
  G: number; W: number; H: number; OX: number; OY: number; OB: number; CW: number; CH: number; CB: number; R: number; D: number; gap: number; usable: number; wider: number; rim: number; body: number; stack: number; rail: number; free: number; knob: number; s: number;
  shape: P2[]; sight: number; za: number; pic: number; zc: number; extra: number; lobes: number[]; over: number[]; groups: Group[]; own: Placed8[]; art: { poly: P2[]; where: Group['where']; own?: boolean }[]; lost: number; split: boolean; fits: boolean;
  hook: Hook | 'none'; keyed: boolean; keyY: number; tuck: number; reachX: number; lowest: number; tight: boolean; taped: boolean; hangX: number; hang: number[]; side: number[]; cableAt: number | null;
  joints: Joint[]; brim: number; tabZ: number; backX: number[]; backY: number[]; lugs: number[]; latches: Latch[]; snaps: Latch[]; lugHalf: number;
  // found while building
  cordY: number; sideCord: number; barY: number; strips: Strip[]; stripLong: number; pegs: P3[]; shelf: number | null; screws: number; footAt: number; tilt: number;
}
