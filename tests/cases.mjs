// Frames the tests build: every catalog entry at least once, small and large,
// pictures and screens, one-piece and jigsaw.
import { clean, DEFAULTS, STARTERS, CORNERS, ORNAMENTS, CRESTS, PROFILES, EDGES, FITS } from '../src/catalog.js';
const four = (x) => [x, x, x, x]; const mk = (name, r) => ({ name, recipe: clean({ ...DEFAULTS, ...r }) });
export const CASES = [
  ...STARTERS.map((s) => ({ name: s.name.toLowerCase(), recipe: s.recipe })),
  ...CORNERS.map((c, i) => mk(`corner-${c.id}`, { corners: four(c.id), profile: PROFILES[i % 4].id, edge: EDGES[i % 4].id, fit: FITS[i % 3].id, bed: 256 })),
  ...ORNAMENTS.slice(1).map((c, i) => mk(`ornament-${c.id}`, { ornaments: four(c.id), profile: PROFILES[(i + 1) % 4].id, bed: 256 })),
  ...CRESTS.slice(1).map((c, i) => mk(`crest-${c.id}`, { crest: c.id, profile: PROFILES[i % 4].id, bed: 256 })),
  mk('smallest', { w: 50, h: 50, rail: 16 }),
  mk('small-ornate', { w: 60, h: 60, ornaments: four('bead'), crest: 'heart' }),
  mk('screen-565', { holds: 'screen', w: 138.5, h: 100.5, thick: 1.2, room: 18, cable: true, cover: 5 }),
  mk('screen-75', { holds: 'screen', w: 170.2, h: 111.2, thick: 1.2, room: 25, cable: true, cover: 3, bed: 180, corners: four('round') }),
  mk('screen-shallow', { holds: 'screen', w: 120, h: 80, room: 5, thick: 3, cable: true }),
  mk('glass', { pane: 2, w: 203.2, h: 254, light: true }),
  mk('poster', { w: 279.4, h: 355.6, pane: 2, corners: ['round', 'cut', 'block', 'scoop'], ornaments: ['leaf', 'bloom', 'star', 'heart'], crest: 'moon', light: true, cable: false }),
  mk('wide-screen', { holds: 'screen', w: 540, h: 310, thick: 8, room: 30, cable: true, rail: 28, bed: 256 }),
  mk('thin-jigsaw', { w: 279.4, h: 355.6, rail: 16, bed: 180 }),
  mk('hang-only', { stand: 'hang', bed: 180, ornaments: four('fan') }),
  mk('lean-only', { stand: 'lean', extra: 6, rail: 30, cover: 8 }),
];
