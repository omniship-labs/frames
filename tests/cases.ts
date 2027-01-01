// Frames the tests build: every catalog entry at least once, small and large,
// pictures and screens, one-piece and jigsaw.
import './catalog.ts';
import type { Draft, Four } from '../src/types.ts';
import { clean, DEFAULTS, STARTERS, CORNERS, CARVINGS, PROFILES, EDGES, FITS, STYLES, RIMS, MANY, HOOKS, FEET, INSIDES, feetFor, hooksFor } from '../src/catalog.ts';
const { corner: ORNAMENTS, top: CRESTS, side: SIDES } = CARVINGS;
const four = (x: string): Four<string> => [x, x, x, x]; const mk = (name: string, r: Draft) => ({ name, recipe: clean({ ...DEFAULTS, ...r }) });
const style = (id: string) => STYLES.find((s) => s.id === id)!.set;
export const CASES = [
  ...STARTERS.map((s) => ({ name: s.name.toLowerCase(), recipe: s.recipe })),
  ...CORNERS.map((c, i) => mk(`corner-${c.id}`, { corners: four(c.id), profile: PROFILES[i % PROFILES.length].id, edge: EDGES[(i * 5) % EDGES.length].id, fit: FITS[i % 3].id, bed: 256 })),
  ...ORNAMENTS.slice(1).map((c, i) => mk(`ornament-${c.id}`, { ornaments: four(c.id), profile: PROFILES[(i + 1) % PROFILES.length].id, bed: 256 })),
  ...CRESTS.slice(1).map((c, i) => mk(`crest-${c.id}`, { crest: c.id, profile: PROFILES[i % PROFILES.length].id, bed: 256 })),
  ...SIDES.slice(1).map((c, i) => mk(`side-${c.id}`, { sides: c.id, profile: PROFILES[(i + 2) % PROFILES.length].id, bed: 256 })),
  ...STYLES.map((c) => mk(`style-${c.id}`, { ...c.set, ornaments: four(c.set.ornaments), w: 203.2, h: 254 })),
  ...RIMS.slice(1).flatMap((c) => { const it = (n: string, r: Draft) => mk(`rim-${c.id}-${n}`, { ...style('baroque'), rim: c.id, ornaments: four('none'), ...r }); return [
    it('hang', { stand: 'hang', w: 203.2, h: 254 }), it('small', { w: 63.5, h: 88.9, rail: 18 }), it('smallest', { w: 50, h: 50, rail: 16, profile: 'flat', stand: 'lean' }), it('big', { w: 279.4, h: 355.6, bed: 220 }), it('deep', { relief: 6, rail: 40, profile: 'scoop' }),
    ...FEET.map((f) => it(`foot-${f.id}`, { foot: f.id, w: 152.4, h: 203.2, profile: PROFILES[FEET.indexOf(f)].id })), it('corners', { corners: four('cut'), ornaments: four('leaf'), crest: 'crown', sides: 'gem' }), it('screen', { holds: 'screen', w: 170.2, h: 111.2, room: 18, cable: true }),
    it('oval', { shape: 'oval' }), it('oval-big', { shape: 'oval', w: 279.4, h: 355.6 }), it('circle', { shape: 'circle', w: 152.4 }), it('circle-small', { shape: 'circle', w: 80, rail: 16 }), it('arch', { shape: 'arch' }), it('arch-hang', { shape: 'arch', w: 200, h: 280, stand: 'hang' }), it('hexagon', { shape: 'hexagon', w: 203.2 }), it('hexagon-big', { shape: 'hexagon', w: 330, foot: 'block' }), it('heart', { shape: 'heart', w: 152.4 })]; }),
  mk('antique-oval', { ...style('antique'), ornaments: four('none'), shape: 'oval' }), mk('antique-big', { ...style('antique'), ornaments: four('none'), w: 279.4, h: 355.6 }),
  mk('style-small', { ...style('royal'), ornaments: four('royal'), w: 101.6, h: 152.4 }),
  ...CRESTS.slice(1).map((c, i) => mk(`oval-${c.id}`, { shape: 'oval', crest: c.id, sides: SIDES[1 + (i % 7)].id, profile: PROFILES[i % PROFILES.length].id, edge: ['none', 'pearl', 'leaf'][i % 3], bed: 256 })),
  mk('circle-4in', { shape: 'circle', w: 101.6, edge: 'ridge' }),
  mk('circle-smallest', { shape: 'circle', w: 80, rail: 16, fit: 'loose' }),
  mk('circle-10in', { shape: 'circle', w: 254, crest: 'royal', sides: 'royal', edge: 'line', light: true, pane: 2, relief: 6 }),
  mk('oval-poster', { shape: 'oval', bed: 256, w: 279.4, h: 355.6, crest: 'regency', sides: 'regency', pane: 2 }),
  mk('oval-wide', { shape: 'oval', w: 200, h: 100, crest: 'shell' }),
  mk('oval-tall', { shape: 'oval', w: 90, h: 180, sides: 'gem', stand: 'lean' }),
  mk('circle-screen', { shape: 'circle', holds: 'screen', w: 120, room: 18, thick: 2, cable: true }),
  ...['oak', 'walnut', 'pine', 'marble', 'reeded', 'diamond', 'barn', 'key'].flatMap((g, i) => [mk(`grain-${g}`, { edge: g, profile: PROFILES[i % PROFILES.length].id, bed: 256 }), mk(`grain-oval-${g}`, { edge: g, shape: i % 2 ? 'oval' : 'circle', w: 120, h: 160, bed: 256 })]),
  ...['pearl', 'rope', 'leaf', 'ridge', 'line', 'egg', 'scroll', 'duo', 'vine'].flatMap((g, i) => [mk(`row-${g}`, { edge: g, profile: PROFILES[(i * 3) % PROFILES.length].id, bed: 256, relief: 2 + (i % 5) }), mk(`row-round-${g}`, { edge: g, profile: PROFILES[(i * 3 + 1) % PROFILES.length].id, shape: i % 2 ? 'oval' : 'circle', w: 110, h: 150, bed: 256 })]),
  mk('grain-regency', { ...style('regency'), ornaments: four('regency'), edge: 'oak', w: 203.2, h: 254, bed: 256 }),
  mk('mat', { mat: 38, w: 127, h: 177.8, pane: 2, bed: 256 }),
  mk('mat-oval', { mat: 25, shape: 'oval', w: 101.6, h: 152.4, thick: 0.2, crest: 'shell' }),
  mk('mat-circle', { mat: 19, shape: 'circle', w: 101.6, pane: 1, edge: 'egg' }),
  mk('mat-poster', { mat: 51, w: 203.2, h: 254, pane: 2, bed: 180, edge: 'barn' }),
  mk('mat-thick', { mat: 8, w: 60, h: 60, thick: 3, stand: 'lean' }),
  mk('mat-circle-big', { mat: 60, shape: 'circle', w: 203.2, bed: 220 }),
  ...MANY.slice(1).map((m, i) => mk(`many-${m.id}`, { many: m.id, w: [101.6, 88.9, 60, 127][i % 4], h: [152.4, 63.5, 60, 177.8][i % 4], mat: [38, 8, 25.4][i % 3], between: [25.4, 12, 40][i % 3], thick: i % 2 ? 0.2 : 1.5, pane: i % 3 ? 0 : 2, bed: [256, 180, 220][i % 3] })),
  mk('many-big', { many: '3x2', w: 203.2, h: 254, mat: 51, bed: 256, pane: 2 }),
  mk('many-ornate', { many: '2x1', w: 127, h: 177.8, ...style('regency'), ornaments: four('regency'), bed: 256 }),
  mk('cloth', { holds: 'cloth', bed: 256 }), mk('cloth-circle', { holds: 'cloth', shape: 'circle', w: 152.4, edge: 'duo', bed: 256 }),
  mk('cloth-mat', { holds: 'cloth', mat: 25.4, w: 127, h: 127, thick: 1.5, bed: 256 }), mk('cloth-small', { holds: 'cloth', w: 60, h: 60, thick: 3, bed: 180 }),
  mk('cloth-oval-big', { holds: 'cloth', shape: 'oval', w: 200, h: 280, thick: 0.4, bed: 220 }), mk('cloth-poster', { holds: 'cloth', w: 279.4, h: 355.6, thick: 1, bed: 256 }),
  ...HOOKS.slice(1).flatMap((h, i) => [mk(`hook-${h.id}`, { hook: h.id, bed: 256 }), mk(`hook-small-${h.id}`, { hook: h.id, w: 60, h: 60, rail: 16, stand: 'hang' }), mk(`hook-round-${h.id}`, { hook: h.id, shape: 'circle', w: 101.6, stand: 'hang', edge: 'pearl' }), mk(`hook-big-${h.id}`, { hook: h.id, w: 279.4, h: 355.6, bed: [256, 220, 180][i % 3], stand: 'hang', crest: 'shell' }), mk(`hook-oval-${h.id}`, { hook: h.id, shape: 'oval', w: 203.2, h: 254, bed: 220 })]),
  mk('hook-screen', { hook: 'bar', holds: 'screen', w: 170.2, h: 111.2, thick: 1.2, room: 18, cable: true }),
  ...FEET.slice(1).flatMap((f, i) => [mk(`foot-${f.id}`, { foot: f.id, stand: 'lean', bed: 256, edge: i % 2 ? 'duo' : 'none' }), mk(`stand-${f.id}`, { holds: 'stand', foot: f.id, w: [90, 203.2, 400][i % 3], h: [140, 254, 300][i % 3], thick: [8, 18, 40][i % 3], bed: 220 }), ...(!feetFor('oval').includes(f) ? [] : [mk(`stand-round-${f.id}`, { holds: 'stand', shape: i % 2 ? 'circle' : 'oval', foot: f.id, w: 150, h: 200, thick: 14 })])]),
  mk('stand-small', { holds: 'stand', w: 50, h: 50, thick: 3 }), mk('foot-hanging-carving', { foot: 'block', stand: 'lean', ornaments: four('royal'), rail: 26 }), mk('foot-screen', { foot: 'easel', holds: 'screen', w: 170.2, h: 111.2, room: 18, cable: true }), mk('foot-screen-block', { foot: 'block', holds: 'screen', w: 170.2, h: 111.2, room: 18, cable: true }),
  ...INSIDES.map((o, i) => mk(`box-${o.id}`, { holds: 'object', inside: o.id, w: [150, 203.2, 180, 200][i], h: [150, 254, 130, 200][i], room: [25, 12, 30, 45][i], pane: [2, 0, 2, 3][i], cover: 3, bed: [256, 220, 256, 256][i] })), mk('box-round-pegs', { holds: 'object', shape: 'circle', w: 180, room: 28, inside: 'pegs', pane: 2, cover: 3 }), mk('box-round-shelf', { holds: 'object', shape: 'oval', w: 200, h: 270, room: 40, inside: 'shelf', pane: 2, cover: 3, bed: 220 }), mk('box-round-holes', { holds: 'object', shape: 'circle', w: 120, room: 8, inside: 'holes', cover: 3 }),
  mk('box-small', { holds: 'object', w: 50, h: 50, room: 60, inside: 'pegs', cover: 3 }), mk('box-big', { holds: 'object', w: 400, h: 300, room: 30, inside: 'pegs', pane: 2, cover: 3, bed: 220 }), mk('box-big-shelf', { holds: 'object', w: 300, h: 420, room: 50, inside: 'shelf', pane: 2, cover: 3, bed: 256, stand: 'lean' }),
  ...(['arch', 'hexagon', 'heart'] as const).flatMap((shape, k) => { // the shapes that are neither straight nor round
    const w = [127, 152.4, 152.4][k]; const it = (n: string, r: Draft) => mk(`${shape}-${n}`, { shape, w, h: 177.8, bed: 256, ...r }); const [small, large] = [[80, 380], [100, 380], [100, 300]][k]; const flat = shape !== 'heart';
    return [
      ...EDGES.slice(1).map((e, i) => it(e.id, { edge: e.id, profile: PROFILES[(i + k) % PROFILES.length].id, fit: FITS[i % 3].id, rail: 18 + (i % 4) * 3, w: w + (i % 3) * 21, h: 170 + (i % 5) * 22 })),
      ...hooksFor(shape).flatMap((h, i) => [it(`hook-${h.id}`, { hook: h.id, stand: 'hang' }), it(`hook-${h.id}-large`, { hook: h.id, w: Math.min(large, 270 + 15 * i), h: 350, bed: 220 }), it(`hook-${h.id}-small`, { hook: h.id, w: small, h: small, rail: 16 })]),
      ...feetFor(shape).map((f, i) => it(`foot-${f.id}`, { foot: f.id, stand: 'lean', w: [small, w, 250][i % 3], h: 200, bed: 300 })),
      it('mat', { mat: 25.4, pane: 2 }), it('mat-large', { mat: 38.1, w: 230, h: 290, bed: 256, pane: 1 }), it('light', { light: true, w: 230, h: 300, bed: 300 }), it('largest', { w: large, h: 380, bed: 350, rail: 30 }), it('deep', { extra: 10, relief: 6, cover: 12, rail: 45 }), it('thin-bed', { bed: 180, w: 200, h: 260 }),
      ...INSIDES.map((o, i) => it(`box-${o.id}`, { holds: 'object', inside: o.id, room: [25, 12, 30, 45][i], pane: i % 3, cover: 3, w: [w, 254, small, 203.2][i], h: 230, bed: [256, 220, 256, 256][i] })),
      ...(flat ? [it('cloth', { holds: 'cloth', thick: 0.6, cover: 4 }), it('cloth-large', { holds: 'cloth', thick: 1.5, cover: 4, w: 230, h: 300, mat: 25.4, bed: 256 }), ...CRESTS.slice(1).filter((_, i) => i % 3 === k).map((c, i) => it(`crest-${c.id}`, { crest: c.id, sides: SIDES[1 + (i % (SIDES.length - 1))].id, w: w + 40 * i, h: 220 }))] : []),
    ];
  }),
  mk('profile-panel', { profile: 'panel', bed: 256 }), mk('profile-reverse', { profile: 'reverse', bed: 256 }),
  mk('smallest', { w: 50, h: 50, rail: 16, stand: 'lean' }),
  mk('small-ornate', { w: 60, h: 60, ornaments: four('bead'), crest: 'heart' }),
  mk('screen-565', { holds: 'screen', w: 138.5, h: 100.5, thick: 1.2, room: 18, cable: true, cover: 5 }),
  mk('screen-75', { holds: 'screen', w: 170.2, h: 111.2, thick: 1.2, room: 25, cable: true, cover: 3, bed: 180, corners: four('round') }),
  mk('screen-shallow', { holds: 'screen', w: 120, h: 80, room: 5, thick: 3, cable: true }),
  mk('glass', { pane: 2, w: 203.2, h: 254, light: true }),
  mk('poster', { w: 279.4, h: 355.6, pane: 2, corners: ['round', 'cut', 'block', 'scoop'], ornaments: ['leaf', 'bloom', 'star', 'heart'], crest: 'moon', light: true, cable: false }),
  mk('wide-screen', { holds: 'screen', w: 540, h: 310, thick: 8, room: 30, cable: true, rail: 28, bed: 256 }),
  mk('thin-jigsaw', { w: 279.4, h: 355.6, rail: 16, bed: 180, stand: 'lean' }),
  mk('hang-only', { stand: 'hang', bed: 180, ornaments: four('fan') }),
  mk('lean-only', { stand: 'lean', extra: 6, rail: 30, cover: 8 }),
];
