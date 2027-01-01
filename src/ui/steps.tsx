// The questions, in order. Each shows what was picked in the list at the top.
import { useState } from 'react';
import { BEDS, cells, CRESTS, curved, DEFAULTS, EDGES, feetFor, FEET, FITS, HOOKS, hooksFor, INSIDES, LIMITS, CLOTH, MANY, OBJECT, ORNAMENTS, PICTURE, PROFILES, rangeOf, RIMS, SCREEN, SETS, shapesFor, SIDES, single, SIZES, type Size, STAND, STANDS, STYLES, type Style, WHOLE } from '../catalog.ts';
import { LAY } from '../export.ts';
import { crestIcon, edgeIcon, footIcon, hookIcon, insideIcon, manyIcon, ornamentIcon, profileIcon, rimIcon, shapeIcon, sideIcon } from '../icons.ts';
import type { Draft, Four, Holds, P2, Recipe, ShapeId } from '../types.ts';
import type { View } from '../view.ts';
import { type App, useApp } from './state.ts';
import { download } from './download.ts';
import { Check, Choose, Looks, Picks, Slide, Sorted, Swatches, Units, wear } from './fields.tsx';
import { boxed, count, len, n1, own, pair, round, several } from './words.ts';

interface Step { name: string; picked: (app: App) => string | undefined; Ask: () => React.ReactNode; label?: (r: Recipe) => string; skip?: (r: Recipe) => boolean; view?: View }

const Note = ({ children }: { children: React.ReactNode }) => <p className="note" style={{ marginTop: 14 }}>{children}</p>;
const named = (list: readonly { id: unknown; name: string }[], id: unknown) => list.find((o) => o.id === id)?.name;

// --- which ready look, or which set of carving, the frame has now ------------------
const wears = (r: Recipe, set: Partial<Style['set']>) => Object.entries(set).every(([k, v]) => {
  if (['rail', 'foot', 'frameColor'].includes(k) || (r.shape === 'heart' && ['crest', 'rim', 'sides'].includes(k)) || (r.shape === 'hexagon' && k === 'sides')) return true;
  if (k === 'ornaments') return round(r) || r.ornaments.every((x) => x === v);
  return k === 'mat' ? several(r) || !r.mat === !v : r[k as keyof Recipe] === v;
});
const styleOf = (r: Recipe) => STYLES.find((o) => wears(r, o.set))?.id;
const carvingOf = (r: Recipe) => SETS.find((o) => wears(r, o.set))?.id;

// --- colors and sheets that more than one question asks about ------------------------
const MATS = { '#fbf8f0': 'White', '#e9dfc8': 'Cream', '#b9b8b2': 'Gray', '#2b2b2f': 'Black', '#5f7a68': 'Sage', '#34495e': 'Navy' };
const PAINTS = { '#f4f1ea': 'Ivory', '#2b2b2f': 'Black', '#c79a62': 'Oak', '#7a5138': 'Walnut', '#c9a24a': 'Gold', '#b4b8bd': 'Silver', '#8a6a3c': 'Bronze', '#b8714a': 'Copper', '#8d8b86': 'Gray', '#f24e1e': 'Orange', '#17403a': 'Dark green', '#5b2a4e': 'Plum', '#d9a21b': 'Mustard', '#e7a9b4': 'Pink', '#4f7fa8': 'Blue', '#8a5a36': 'Cherry' };
const Paints = () => <><h3>Color in the preview</h3><Swatches k="frameColor" label="Color in the preview" other="Another color" colors={PAINTS} /></>;
const MatColors = ({ title }: { title: string }) => <><h3>{title}</h3><Swatches k="matColor" label="Mat color" other="Another mat color" colors={MATS} /></>;
const Pane = ({ title }: { title: string }) => <><h3>{title}</h3><Choose k="pane" label="Clear sheet" className="row" of={[0, 1, 2, 3].map((id) => ({ id, name: id ? `${id} mm` : 'None' }))} /></>;

function Stands() {
  const { recipe: { shape, foot }, view, see } = useApp(); const { change } = useApp(); const bent = curved(shape);
  return (
    <>
      <Choose k="foot" label="Stand" of={feetFor(shape)} icons={footIcon} pick={(id) => { if (view.side === 'back') see('front'); change({ foot: id }); }} />
      <Note>
        {bent ? 'One wide stand with the curve of your frame. It holds' : foot === 'block' ? 'One long block with a slot. It holds' : foot === 'easel' ? 'Two tall supports, for a big or heavy frame. They hold' : 'Two feet. They hold'} the frame at a slight tilt on a shelf or desk.
      </Note>
    </>
  );
}

// --- what goes in it, and how big it is -------------------------------------------------
type What = Holds | 'several';
const WHAT: { id: What; name: string }[] = [{ id: 'picture', name: 'A picture' }, { id: 'several', name: 'Several pictures' }, { id: 'cloth', name: 'Cloth' }, { id: 'object', name: 'An object' }, { id: 'screen', name: 'A screen' }, { id: 'stand', name: 'Just a stand' }];
const MEASURE: Record<Exclude<Holds, 'picture'>, string> = {
  object: 'The space inside a shadow box, for medals, shells, baby shoes or anything with some depth. Leave a little room around it.',
  stand: 'Measure the outside of the frame you have, edge to edge.',
  screen: 'Measure the whole panel, edge to edge, not just the part that lights up.',
  cloth: 'How big the embroidery, sewing or printed fabric should look. Leave about 1 in more cloth on every side to fold behind.',
};

/** What changes when something else goes in the frame. */
function holding(r: Recipe, what: What): Draft {
  const small = r.holds === 'screen'; // a screen's size suits nothing else
  if (what === 'several') return { ...(r.holds === 'picture' ? {} : PICTURE), ...(own(r) ? { stand: 'both' } : {}), holds: 'picture', shape: 'rect', ...(several(r) ? {} : { many: '2x2', ...(small || round(r) ? { w: 101.6, h: 152.4 } : {}) }) };
  const size = { w: DEFAULTS.w, h: DEFAULTS.h };
  const kit: Record<Holds, Draft> = {
    screen: { ...SCREEN, w: 170.2, h: 111.2 }, object: { ...OBJECT, ...(small ? { w: 203.2, h: 203.2 } : {}) }, stand: { ...STAND, ...(small ? { w: 203.2, h: 254 } : {}) },
    cloth: { ...CLOTH, ...(own(r) ? { stand: 'both' } : {}), ...(small ? size : {}) }, picture: { ...PICTURE, ...(own(r) ? { stand: 'both' } : {}), ...(small ? size : {}) },
  };
  return { holds: what, many: '1x1', ...(shapesFor(what).some((o) => o.id === r.shape) ? {} : { shape: 'rect', ...size }), ...(several(r) && r.mat === DEFAULTS.between ? { mat: 0 } : {}), ...(what === r.holds ? {} : kit[what]) };
}

/** The smallest and largest this frame may be, across or down. */
function range(r: Recipe, k: 'w' | 'h'): P2 {
  const { cols, rows } = cells(r);
  if (several(r)) { const n = k === 'w' ? cols : rows; return [LIMITS.w[0], Math.min(700, (WHOLE - r.between * (n - 1)) / n)]; }
  if (!round(r)) return LIMITS[k];
  return k === 'w' ? rangeOf(r.shape) : [Math.max(LIMITS.round[0], r.w * (r.shape === 'arch' ? 0.8 : 0.5)), Math.min(LIMITS.round[1], r.w * 2)];
}

function Size() {
  const { recipe: r, unit, change, turn } = useApp(); const one = single(r.shape); const many = several(r);
  const [typed, setTyped] = useState<{ k: 'w' | 'h'; text: string } | null>(null); // what someone is typing, until they leave the box
  const size = (patch: Draft) => { change(patch); turn(true); };
  const scale = unit === 'in' ? 25.4 : 1; const [low, high] = typed ? range(r, typed.k) : [0, 0]; const value = parseFloat(typed?.text || '') * scale; const fits = value >= low && value <= high;
  const box = (k: 'w' | 'h', name: string) => (
    <label htmlFor={k}>
      {name}
      <input type="number" id={k} inputMode="decimal" step="any" min="0" value={typed?.k === k ? typed.text : n1(r[k] / scale, unit === 'in' ? 3 : 1)} onBlur={() => { if (typed) turn(true); setTyped(null); }}
        onChange={(e) => { const text = e.target.value; const v = parseFloat(text) * scale; const [a, b] = range(r, k); setTyped({ k, text }); if (v >= a && v <= b) change({ [k]: v }); }} />
    </label>
  );
  const near = (a: number, b: number) => Math.abs(a - b) < 0.3;
  const common: Size[] = r.holds === 'stand' || r.holds === 'screen' ? [] : SIZES[r.shape === 'rect' ? 'picture' : r.shape];
  const shape = (id: ShapeId) => { const now = single(id); size({ shape: id, ...(now && !one ? { w: Math.min(r.w, r.h) < 102 ? 101.6 : 152.4 } : !now && one ? { w: DEFAULTS.w, h: DEFAULTS.h } : {}) }); };
  const pick = (id: string) => { const { w, h } = common.find((s) => s.id === id)!; const wide = r.w > r.h && r.shape !== 'arch'; size(!h ? { w } : { w: wide ? Math.max(w, h) : w, h: wide ? Math.min(w, h) : h }); };
  return (
    <>
      <h2>{own(r) ? 'What size is your frame?' : 'What are you framing?'}</h2>
      <Picks className="seg" label="What goes in it" of={WHAT} now={many ? 'several' : r.holds} pick={(id) => size(holding(r, id))} />
      <div className="size">
        {box('w', r.shape === 'circle' ? 'Across' : r.shape === 'hexagon' ? 'Point to point' : 'Width')}
        {!one && box('h', 'Height')}
        <Units label="Unit">{!one && r.shape !== 'arch' && <button type="button" onClick={() => size({ w: r.h, h: r.w })}>Turn</button>}</Units>
      </div>
      <p className="note" role="status">
        {typed ? (fits ? 'The frame follows as you type.' : `Between ${len(unit, low)} and ${len(unit, high)}, please.`)
          : r.holds !== 'picture' ? MEASURE[r.holds]
          : round(r) ? 'The size of the picture once it is cut to shape. The frame goes around it.'
          : many ? 'The size of each picture. They share one mat, with a window for each.'
          : 'The size of the picture itself. The frame goes around it.'}
      </p>
      {many ? <Choose k="many" label="How many pictures" className="tiles spaced" of={MANY.slice(1)} icons={manyIcon} />
        : <Picks className="tiles three" label="Shape" of={shapesFor(r.holds)} now={r.shape} icons={shapeIcon} pick={shape} />}
      {r.holds === 'cloth' && <Slide k="thick" name="How thick is the cloth?" by={0.1} range={LIMITS.cloth} first />}
      {own(r) && <Slide k="thick" name="How thick is it, front to back?" by={0.5} range={LIMITS.own} />}
      {common.length > 0 && <Picks className="tiles pill" label="Common sizes" of={common} pick={pick} now={(id) => { const { w, h = r.h } = common.find((s) => s.id === id)!; return (near(w, r.w) && (one || near(h, r.h))) || (near(h, r.w) && near(w, r.h)); }} />}
      {many && <Slide k="between" name="Space between them" />}
      {boxed(r) && <Slide k="room" name="How deep?" range={LIMITS.deep} />}
      {r.holds === 'screen' && <><Slide k="thick" name="How thick is the panel?" by={0.1} /><Slide k="cover" name="How much edge may the frame cover?" by={0.5} /></>}
    </>
  );
}

// --- how it looks ---------------------------------------------------------------------------
function Styles() {
  const { recipe, change } = useApp();
  return <><h2>What style do you like?</h2><p>A whole look in one tap. You can change any part of it next.</p><Looks label="Style" of={STYLES} now={styleOf(recipe)} pick={(o) => change({ ...wear(o), corners: DEFAULTS.corners })} /></>;
}

const Molding = () => <><h2>What shape is the molding?</h2><Choose k="profile" label="Molding" of={PROFILES} icons={profileIcon} /><Slide k="rail" name="Width" /><Slide k="relief" name="Depth of the shape and carving" by={0.5} /><p className="note" style={{ marginTop: 10 }}>{useApp().result?.info.notes.join(' ')}</p></>;

function Finish() {
  const { recipe: { frameColor }, change } = useApp();
  // A wood brings its own color, unless someone has picked one.
  const pick = (edge: string) => { const plain = frameColor === DEFAULTS.frameColor || EDGES.some((x) => x.tint === frameColor); change({ edge, ...(plain ? { frameColor: EDGES.find((x) => x.id === edge)?.tint || DEFAULTS.frameColor } : {}) }); };
  return <><h2>What finish?</h2><p>Grain is cut in and rows stand out, so you can see and feel them in the print.</p><Choose k="edge" label="Finish" of={EDGES} icons={edgeIcon} pick={pick} /><Paints /></>;
}

const CORNERS = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
function Corners() {
  const { recipe: { ornaments }, change } = useApp(); const [spot, setSpot] = useState<number | 'all'>('all');
  const now = spot !== 'all' ? ornaments[spot] : ornaments.every((x) => x === ornaments[0]) ? ornaments[0] : undefined;
  return (
    <>
      <Sorted of={ORNAMENTS} now={now}>{(list) => <Picks className="tiles" label="Corner carving" of={list} icons={ornamentIcon} now={now} pick={(id) => change({ ornaments: ornaments.map((x, i) => (spot === 'all' || spot === i ? id : x)) as Four<string> })} />}</Sorted>
      <h3>Which corners?</h3>
      <div className="row">
        <button type="button" aria-pressed={spot === 'all'} onClick={() => setSpot('all')}>All four</button>
        <Picks className="corners" label="One corner" of={[0, 1, 3, 2].map((id) => ({ id, name: CORNERS[id] }))} now={spot} pick={setSpot} />
      </div>
    </>
  );
}
const Sort = ({ k, label, of, icons }: { k: 'crest' | 'sides'; label: string; of: typeof CRESTS | typeof SIDES; icons: Record<string, string> }) => <Sorted<{ id: string; name: string }> of={of} now={useApp().recipe[k]}>{(list) => <Choose k={k} label={label} of={list} icons={icons} />}</Sorted>;

function Carving() {
  const { recipe: r, change } = useApp(); const [part, setPart] = useState('set');
  const parts: Record<string, [string, () => React.ReactNode]> = {
    set: ['Set', () => <Looks label="Set of carving" of={SETS} now={carvingOf(r)} base={{ profile: r.profile, edge: r.edge, rail: r.rail, frameColor: r.frameColor, mat: r.mat }} pick={(o) => change(wear(o))} />],
    crest: ['Top', () => <Sort k="crest" label="Top" of={CRESTS} icons={crestIcon} />],
    ...(r.shape === 'hexagon' ? {} : { sides: ['Sides', () => <Sort k="sides" label="Sides" of={SIDES} icons={sideIcon} />] }),
    ...(round(r) ? {} : { ornaments: ['Corners', () => <Corners />] }),
    rim: ['Edge', () => <><Choose k="rim" label="Edge" of={RIMS} icons={rimIcon} /><Note>A carved edge reaches past the frame all the way round, so the frame gets a little bigger.</Note></>],
  };
  const now = parts[part] ? part : 'set';
  return <><h2>Any carving?</h2><p>It stands out from the frame and prints with it. Take a set, or pick each part.</p><Picks className="row fit" label="Which carving" of={Object.entries(parts).map(([id, [name]]) => ({ id, name }))} now={now} pick={setPart} /><div key={now}>{parts[now][1]()}</div></>;
}

function Mat() {
  const { recipe: r, unit } = useApp(); const many = several(r); const what = r.holds === 'cloth' ? 'cloth' : 'picture';
  return (
    <>
      <h2>{many ? 'How wide is the mat?' : `A mat around the ${what}?`}</h2>
      <p>A flat border between the {many ? 'pictures' : what} and the frame. It prints as its own thin part, so it can be another color. The frame grows to fit it.</p>
      <Choose k="mat" label="Mat width" className="row" of={[...(many ? [] : [{ id: 0, name: 'None' }]), ...[0.75, 1, 1.5, 2].map((v) => ({ id: Math.round(v * 2540) / 100, name: unit === 'in' ? `${v} in` : `${Math.round(v * 25.4)} mm` }))]} />
      {r.mat > 0 && <><Slide k="mat" name={many ? 'Width around the outside' : 'Width you see'} />{many && <Slide k="between" name="Space between the pictures" />}<MatColors title="Mat color in the preview" /></>}
    </>
  );
}

// --- how it holds and hangs -------------------------------------------------------------------
const Inside = () => (
  <>
    <h2>What should hold it?</h2>
    <Choose k="inside" label="What holds things" of={INSIDES} icons={insideIcon} />
    <Note>{{ plain: 'An open box. Things stand on its floor, or stick to its back with putty.', holes: 'Small holes all over the back, to tie things down with thread.', pegs: 'A row of pegs for medals, keys or anything on a ribbon.', shelf: 'A shelf across the middle, for small things that stand.' }[useApp().recipe.inside]}</Note>
    <Pane title="Clear sheet in front" /><MatColors title="Color inside, in the preview" />
  </>
);

function Back() {
  const { recipe: r } = useApp(); const covers = (what: string) => <Slide k="cover" name={`${r.mat ? 'Mat' : what} edge the frame covers`} by={0.5} />;
  return (
    <>
      <h2>{r.holds === 'screen' ? 'How much room behind the screen?' : r.holds === 'cloth' ? 'How should the back be?' : 'What goes behind the front?'}</h2>
      <p>The back tucks in at the top and clicks shut at the bottom. A fingertip opens it. Try <b>Open</b> on the preview.</p>
      {r.holds === 'screen' ? <><Slide k="room" name="Room for the board and battery" /><Check k="cable" name="Slot for a charging cable at the bottom" /></>
        : r.holds === 'cloth' ? <><p>The cloth is pulled over a printed board and clamped behind it, with no glue and no staples. Nothing presses on the front, so stitches keep their shape. See it in <b>Parts</b>.</p>{covers('Cloth')}</>
        : <><Pane title={`Clear sheet in front${r.mat ? '' : ' of the picture'}`} /><Slide k="thick" name={several(r) ? 'Thickness of the pictures' : 'Thickness of the picture'} by={0.1} />{covers('Picture')}</>}
      <Slide k="extra" name="Make the frame deeper" /><Check k="light" name="Holes in the back, to use less plastic" />
    </>
  );
}

function Hang() {
  const { recipe: r, result, unit, view, see, change } = useApp(); const { apart = 0, hook } = result?.info || {};
  const two = apart > 0 && hook === r.hook; const at = `${unit === 'in' ? `${n1(apart / 25.4)} in` : `${Math.round(apart)} mm`} apart`;
  return (
    <>
      <h2>Hang it or lean it?</h2>
      <Choose k="stand" label="Hang or lean" of={STANDS} />
      {r.stand !== 'lean' && <>
        <h3>How should it hang?</h3>
        <Choose k="hook" label="How it hangs" of={hooksFor(r.shape)} icons={hookIcon} pick={(id) => { if (view.side === 'front') see('back'); change({ hook: id }); }} />
        <Note>{{
          keyhole: `The frame drops onto ${two ? `two screws, ${at}` : 'one screw'}. Standard keyholes, for #6 or #8 screws.`,
          sawtooth: `Hangs on ${two ? `two nails, ${at}` : 'one nail'}. Slide it along the teeth until it's level.`,
          cord: 'Two printed bars to tie a cord or ribbon to, for a hook or a pin.',
          strips: 'No holes in the wall. Lines on the back show where removable strips go. Best for small, light frames.',
          bar: `${two ? 'Two printed bars screw' : 'A printed bar screws'} to the wall and the frame drops on. Best for big or heavy frames.`,
        }[r.hook]}</Note>
      </>}
      {r.stand !== 'hang' && <><h3>Which stand?</h3><Stands /></>}
    </>
  );
}

// --- printing it --------------------------------------------------------------------------------
function Printer() {
  const { recipe: r, result } = useApp(); const info = result?.info; const counts = new Map<keyof typeof LAY, number>();
  for (const p of result?.parts || []) if (p.print && p.kind !== 'ghost') counts.set(p.kind, (counts.get(p.kind) || 0) + 1);
  const NAMES: Record<keyof typeof LAY, string> = { frame: 'Frame', back: 'Back', bar: info?.apart ? 'Two wall bars' : 'Wall bar', spacer: 'Screen spacer', board: 'Cloth board', clamp: 'Cloth clamp', mat: 'Mat', tray: 'Inner box', foot: curved(r.shape) ? 'Stand' : 'Two feet', base: 'Stand' };
  return (
    <>
      <h2>How big is your print bed?</h2>
      <Choose k="bed" label="Print bed" className="row" of={BEDS} />
      <Note>{info?.split ? 'This frame is bigger than the bed, so it comes as jigsaw pieces that press together.' : own(r) ? 'Everything prints in one go.' : 'The whole frame prints in one piece.'}</Note>
      <h3>Best way up</h3>
      <ul className="parts">{[...counts].map(([k, n]) => <li key={k}><b>{NAMES[k]}{n > 1 && ['frame', 'back', 'board', 'clamp', 'mat', 'tray'].includes(k) && `, ${n} pieces`}<span>{LAY[k].up}</span></b><span>{LAY[k].why}</span></li>)}</ul>
      <Note>The files are already turned this way. Leave them as they lie.</Note>
      {!own(r) && <><h3>Fit of the back</h3><Choose k="fit" label="Fit of the back" className="row" of={FITS} /><p className="note" style={{ marginTop: 8 }}>Start with Normal. The download has a small test frame to try first.</p></>}
    </>
  );
}

export const Credit = () => <div className="byline"><strong>frames</strong><a href="https://omniship.dev" target="_blank" rel="noopener">An <b>OmniShip <i>Labs</i></b> project</a><small>Free and <a href="https://github.com/omniship-labs/frames" target="_blank" rel="noopener">open source</a>, AGPL-3.0</small></div>;

function Download() {
  const { recipe: r, result, format, setFormat, setShelf, engine, unit } = useApp(); const [said, setSaid] = useState(''); const [busy, setBusy] = useState(false); const guide = result?.guide;
  const get = async () => {
    setBusy(true); setSaid('Packing your parts…');
    try { await download(engine!, r, unit, format); setSaid(own(r) ? 'Unzip it and read the guide first.' : 'Unzip it and start with fit-test.'); } catch (e) { const { code, message } = e as { code?: string; message?: string }; setSaid(code === 'declined' ? 'Not saved. Press Download when you want it.' : `That didn't work: ${message || code || e}`); }
    setBusy(false);
  };
  const List = ({ of = [] }: { of?: string[] }) => <ol className="do">{of.map((s) => <li key={s}>{s}</li>)}</ol>;
  return (
    <>
      <h2>Ready to print</h2>
      <p>{own(r) ? 'One zip with the stand laid out for your bed and the print guide. It' : 'One zip with every part laid out for your bed, a small fit test and the print guide. The frame'} is yours to print, give away or sell.</p>
      <Picks label="File type" of={[{ id: 'stl', name: 'STL' }, { id: 'obj', name: 'OBJ' }]} now={format} pick={setFormat} />
      <div className="row" style={{ margin: '14px 0' }}>
        <button type="button" className="go big" disabled={busy || !engine} onClick={get}>Download</button>
        <button type="button" className="big" onClick={() => setShelf('save')}>Save this {own(r) ? 'stand' : 'frame'}</button>
      </div>
      <p className="note" role="status">{said}</p>
      {guide && guide.need.length > 0 && <><h3>Not printed</h3><p className="note">You also need {guide.need.join(' and ')}.</p></>}
      <h3>Print</h3><List of={guide?.print.filter((s) => !/^(Frame|Mat|Inner box|Cloth board|Cloth clamp|Back|Spacer|Wall bar|Feet|Stand):/.test(s)).map((s) => s.replace(/:$/, '.'))} />
      <h3>{own(r) ? 'Use it' : 'Put it together'}</h3><List of={guide?.steps} />
      <Credit />
    </>
  );
}

export const STEPS: Step[] = [
  {
    name: 'Size', Ask: Size, label: (r) => (own(r) ? 'Your frame' : several(r) ? 'Pictures' : { picture: 'Picture', cloth: 'Cloth', object: 'Object', screen: 'Screen', stand: '' }[r.holds]),
    picked: ({ recipe: r, unit }) => (single(r.shape) ? `${len(unit, r.w)}${r.shape === 'hexagon' ? '' : ` ${r.shape}`}` : `${several(r) ? `${count(r)} of ` : ''}${pair(unit, r.w, r.h)}${r.shape === 'oval' ? ' oval' : ''}`),
  },
  { name: 'Style', Ask: Styles, skip: own, picked: ({ recipe }) => named(STYLES, styleOf(recipe)) || 'My own mix' },
  { name: 'Molding', Ask: Molding, skip: own, picked: ({ recipe }) => named(PROFILES, recipe.profile) },
  { name: 'Finish', Ask: Finish, skip: own, picked: ({ recipe }) => named(EDGES, recipe.edge) },
  { name: 'Carving', Ask: Carving, skip: (r) => own(r) || r.shape === 'heart', picked: ({ recipe }) => named(SETS, carvingOf(recipe)) || 'My own mix' },
  { name: 'Mat', Ask: Mat, skip: (r) => own(r) || boxed(r) || r.holds === 'screen', picked: ({ recipe, unit }) => (recipe.mat ? len(unit, recipe.mat) : 'None') },
  { name: 'Inside', Ask: Inside, skip: (r) => !boxed(r), picked: ({ recipe }) => named(INSIDES, recipe.inside) },
  { name: 'Back', Ask: Back, skip: (r) => own(r) || boxed(r), picked: ({ recipe: r }) => (r.holds === 'screen' ? `${n1(r.room)} mm room` : r.pane ? `${r.pane} mm clear` : 'Closed') },
  { name: 'Stand', view: 'front', skip: (r) => !own(r), picked: ({ recipe }) => named(FEET, recipe.foot), Ask: () => <><h2>Which stand do you like?</h2><Stands /><Paints /></> },
  { name: 'Hang or lean', view: 'front', Ask: Hang, skip: own, picked: ({ recipe: { stand, hook } }) => (stand === 'lean' ? 'Lean' : `${named(HOOKS, hook)}${stand === 'both' ? ', lean' : ''}`) },
  { name: 'Printer', view: 'print', Ask: Printer, picked: ({ recipe }) => `${recipe.bed} mm` },
  { name: 'Download', view: 'print', Ask: Download, picked: ({ format }) => format.toUpperCase() },
];
