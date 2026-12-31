import { cells, SIZES, MANY, STYLES, SETS, GROUPS, groupOf, RIMS, SIDES, PROFILES, CORNERS, ORNAMENTS, CRESTS, EDGES, STANDS, HOOKS, FEET, INSIDES, shapesFor, hooksFor, feetFor, curved, single, rangeOf, FITS, BEDS, LIMITS, DEFAULTS, SCREEN, PICTURE, CLOTH, STAND, OBJECT, STARTERS, clean } from './catalog.js';
import { createEngine } from './engine.js';
import { LAY } from './export.js';
import { cornerIcon, ornamentIcon, crestIcon, sideIcon, rimIcon, profileIcon, edgeIcon, hookIcon, footIcon, insideIcon, framePicture } from './icons.js';
import { BACKDROPS, clock, day, next } from './day.js';
import { backdrop, draft, mine, showcase } from './store.js';

const $ = (id) => document.getElementById(id);
const saved = draft.get();
let recipe = saved?.recipe || STARTERS[1].recipe;
// A plain frame left from before frames had raised carving opens in the new style, at its own size.
if (saved?.old && recipe.holds === 'picture' && recipe.crest === 'none' && recipe.ornaments.every((x) => x === 'none')) recipe = clean({ ...STARTERS[1].recipe, w: recipe.w, h: recipe.h }); let step = saved?.step || 0; let unit = saved?.unit || 'in'; let spot = 'all'; let format = 'stl';
let result = null; let view = 'front'; let opened = false; let engine = null; let stage = null; let busy = false; let again = false; let failed = '';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const n1 = (v, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d);
const len = (mm) => (unit === 'in' ? `${n1(mm / 25.4, 2)} in` : `${n1(mm)} mm`);
const pair = (a, b) => (unit === 'in' ? `${n1(a / 25.4, 2)} × ${n1(b / 25.4, 2)} in` : `${n1(a)} × ${n1(b)} mm`);

// --- pieces of the questions ------------------------------------------------
const LABELS = { many: 'How many pictures',  profile: 'Molding', edge: 'Finish', mat: 'Mat width', matColor: 'Mat color', corners: 'Corners', crest: 'Top', sides: 'Sides', ornaments: 'Corner carving', rim: 'Edge', stand: 'Hang or lean', hook: 'How it hangs', foot: 'Stand', inside: 'What holds things', pane: 'Clear sheet', bed: 'Print bed', fit: 'Fit of the back', format: 'File type' };
const tiles = (key, list, icons, now) => `<div class="tiles" role="group" aria-label="${LABELS[key]}">${list.map((o) => `<button type="button" data-set="${key}" data-v="${o.id}" aria-pressed="${now === o.id}">${icons?.[o.id] || (icons ? '<svg viewBox="0 0 56 46"></svg>' : '')}${esc(o.name)}</button>`).join('')}</div>`;
const pills = (key, list, now) => `<div class="row" role="group" aria-label="${LABELS[key]}">${list.map((o) => `<button type="button" data-set="${key}" data-v="${o.id}" aria-pressed="${now === o.id}">${esc(o.name)}</button>`).join('')}</div>`;
const slide = (key, name, by = 1, lim = LIMITS[key]) => `<label class="slide" for="s-${key}"><span>${name}<b id="o-${key}">${n1(recipe[key])} mm</b></span><input type="range" id="s-${key}" data-slide="${key}" min="${lim[0]}" max="${lim[1]}" step="${by}" value="${recipe[key]}"></label>`;
const check = (key, name) => `<label class="check"><input type="checkbox" id="c-${key}" data-check="${key}" ${recipe[key] ? 'checked' : ''}>${name}</label>`;
const NAMES = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
const which = () => `<h3>Which corners?</h3><div class="row"><button type="button" data-spot="all" aria-pressed="${spot === 'all'}">All four</button><div class="corners">${[0, 1, 3, 2].map((i) => `<button type="button" data-spot="${i}" aria-pressed="${spot === i}">${NAMES[i]}</button>`).join('')}</div></div>`;
const four = (key) => (spot === 'all' ? (recipe[key].every((x) => x === recipe[key][0]) ? recipe[key][0] : null) : recipe[key][spot]);
const boxed = () => recipe.holds === 'object'; const own = () => recipe.holds === 'stand'; const round = () => recipe.shape !== 'rect'; const several = () => recipe.many !== '1x1'; const count = () => cells(recipe).at.length;
const shapeIcon = { arch: '<svg viewBox="0 0 56 40"><path fill-rule="evenodd" d="M14 39V15A14 14 0 0 1 42 15V39ZM19 34H37V15A9 9 0 0 0 19 15Z"/></svg>', hexagon: '<svg viewBox="0 0 56 40"><path fill-rule="evenodd" d="M7 20L17.5 2H38.5L49 20L38.5 38H17.5ZM12.8 20L20.4 33H35.6L43.2 20L35.6 7H20.4Z"/></svg>', heart: '<svg viewBox="0 0 56 40"><path fill-rule="evenodd" d="M28 39L10.6 21.6A10.6 10.6 0 0 1 28 7A10.6 10.6 0 0 1 45.4 21.6ZM28 32L41.9 18.1A5.6 5.6 0 0 0 33.6 10.6L28 14L22.4 10.6A5.6 5.6 0 0 0 14.1 18.1Z"/></svg>', rect: '<svg viewBox="0 0 56 40"><path fill-rule="evenodd" d="M14 2H42V38H14ZM19 7H37V33H19Z"/></svg>', oval: '<svg viewBox="0 0 56 40"><path fill-rule="evenodd" d="M28 1A14 19 0 0 1 28 39A14 19 0 0 1 28 1ZM28 6A9 14 0 0 0 28 34A9 14 0 0 0 28 6Z"/></svg>', circle: '<svg viewBox="0 0 56 40"><path fill-rule="evenodd" d="M28 2A18 18 0 0 1 28 38A18 18 0 0 1 28 2ZM28 7A13 13 0 0 0 28 33A13 13 0 0 0 28 7Z"/></svg>' };
// The layouts, drawn as windows in a mat.
const manyIcon = Object.fromEntries(MANY.map((o) => { const { cols, rows } = cells({ ...DEFAULTS, many: o.id }); const s = Math.min(9, 40 / (cols * 1.25 + 0.4), 34 / (rows * 1.6 + 0.4)); const [a, b] = [s, s * 1.3]; const g = s * 0.35; const W = cols * a + (cols + 1) * g + 4; const H = rows * b + (rows + 1) * g + 4; const box = (x, y, w, h) => `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`; return [o.id, `<svg viewBox="0 0 56 40"><path fill-rule="evenodd" d="${box(28 - W / 2, 20 - H / 2, W, H)}${Array.from({ length: cols * rows }, (_, i) => box(28 - W / 2 + 2 + g + (i % cols) * (a + g), 20 - H / 2 + 2 + g + Math.floor(i / cols) * (b + g), a, b)).join('')}"/></svg>`]; }));
// Which ready look, or which set of carving, the frame has now.
const has = (set) => Object.entries(set).every(([k, v]) => ((k === 'crest' && recipe.shape === 'heart') || (k === 'rim' && recipe.shape === 'heart') || (k === 'sides' && ['heart', 'hexagon'].includes(recipe.shape)) ? true : k === 'ornaments' ? round() || recipe.ornaments.every((x) => x === v) : k === 'rail' || k === 'foot' || k === 'frameColor' || (k === 'mat' ? several() || !recipe.mat === !v : recipe[k] === v)));
const styleNow = () => STYLES.find((o) => has(o.set))?.id; const carvingNow = () => SETS.find((o) => has(o.set))?.id;
const wear = ({ set }) => ({ ...set, ornaments: [0, 1, 2, 3].map(() => set.ornaments) });
// A list with many entries shows one kind at a time: the one picked last, or the one the frame has.
let kind = {}; let part = 'set';
const among = (key, list, now) => { const kinds = GROUPS.filter((g) => list.some((o) => groupOf(o.id) === g.id)); const at = kinds.find((g) => g.id === kind[key]) || kinds.find((g) => g.id === groupOf(now)) || kinds[0]; return { at, tabs: `<div class="tabs" role="group" aria-label="Kind">${kinds.map((g) => `<button type="button" data-kind="${g.id}" data-of="${key}" aria-pressed="${g === at}">${g.name}</button>`).join('')}</div>`, list: list.filter((o) => ['none', 'plain'].includes(o.id) || groupOf(o.id) === at.id) }; };
const sketch = (o, base) => framePicture(clean({ ...DEFAULTS, ...base, shape: recipe.shape, w: 101.6, h: recipe.shape === 'circle' ? 101.6 : 127, many: recipe.many, between: 19, ...wear(o), mat: several() ? 19 : (o.set.mat || base?.mat) && 19 }));
const looks = (key, list, now, base) => { const a = among(key, list, now); return `${a.tabs}<div class="tiles looks" role="group" aria-label="${key === 'style' ? 'Style' : 'Set of carving'}">${a.list.map((o) => `<button type="button" data-${key}="${o.id}" aria-pressed="${now === o.id}">${sketch(o, base)}${o.name}</button>`).join('')}</div>`; };
const sorted = (key, list, icons, now) => { const a = among(key, list, now); return a.tabs + tiles(key, a.list, icons, now); };
const MATS = { '#fbf8f0': 'White', '#e9dfc8': 'Cream', '#b9b8b2': 'Gray', '#2b2b2f': 'Black', '#5f7a68': 'Sage', '#34495e': 'Navy' };
const PAINTS = { '#f4f1ea': 'Ivory', '#2b2b2f': 'Black', '#c79a62': 'Oak', '#7a5138': 'Walnut', '#c9a24a': 'Gold', '#b4b8bd': 'Silver', '#8a6a3c': 'Bronze', '#b8714a': 'Copper', '#8d8b86': 'Gray', '#f24e1e': 'Orange', '#17403a': 'Dark green', '#5b2a4e': 'Plum', '#d9a21b': 'Mustard', '#e7a9b4': 'Pink', '#4f7fa8': 'Blue', '#8a5a36': 'Cherry' };

const CREDIT = '<div class="byline"><strong>frames</strong><a href="https://omniship.dev" target="_blank" rel="noopener">An <b>OmniShip <i>Labs</i></b> project</a><small>Free and <a href="https://github.com/omniship-labs/frames" target="_blank" rel="noopener">open source</a>, AGPL-3.0</small></div>';
const STEPS = [
  { name: 'Size', label: () => (own() ? 'Your frame' : several() ? 'Pictures' : { picture: 'Picture', cloth: 'Cloth', object: 'Object', screen: 'Screen' }[recipe.holds]), ask: () => {
    const u = unit === 'in' ? 25.4 : 1; const d = unit === 'in' ? 3 : 1;
    return `<h2>${own() ? 'What size is your frame?' : 'What are you framing?'}</h2>
    <div class="seg" role="group" aria-label="What goes in it">${Object.entries({ picture: 'A picture', several: 'Several pictures', cloth: 'Cloth', object: 'An object', screen: 'A screen', stand: 'Just a stand' }).map(([k, name]) => `<button type="button" data-holds="${k}" aria-pressed="${(several() ? 'several' : recipe.holds) === k}">${name}</button>`).join('')}</div>
    <div class="size"><label for="w">${recipe.shape === 'circle' ? 'Across' : recipe.shape === 'hexagon' ? 'Point to point' : 'Width'}<input type="number" id="w" inputmode="decimal" step="any" min="0" value="${n1(recipe.w / u, d)}"></label>
    ${single(recipe.shape) ? '' : `<label for="h">Height<input type="number" id="h" inputmode="decimal" step="any" min="0" value="${n1(recipe.h / u, d)}"></label>`}
    <div class="row" role="group" aria-label="Unit">${['in', 'mm'].map((k) => `<button type="button" data-unit="${k}" aria-pressed="${unit === k}">${k}</button>`).join('')}${single(recipe.shape) || recipe.shape === 'arch' ? '' : '<button type="button" data-turn>Turn</button>'}</div></div>
    <p class="note" id="sizenote">${boxed() ? 'The space inside a shadow box, for medals, shells, baby shoes or anything with some depth. Leave a little room around it.' : own() ? 'Measure the outside of the frame you have, edge to edge.' : recipe.holds === 'screen' ? 'Measure the whole panel, edge to edge, not just the part that lights up.' : recipe.holds === 'cloth' ? 'How big the embroidery, sewing or printed fabric should look. Leave about 1 in more cloth on every side to fold behind.' : round() ? 'The size of the picture once it is cut to shape. The frame goes around it.' : several() ? 'The size of each picture. They share one mat, with a window for each.' : 'The size of the picture itself. The frame goes around it.'}</p>
    ${several() ? '' : `<div class="tiles three" role="group" aria-label="Shape">${shapesFor(recipe.holds).map((o) => `<button type="button" data-shape="${o.id}" aria-pressed="${recipe.shape === o.id}">${shapeIcon[o.id]}${o.name}</button>`).join('')}</div>`}
    ${several() ? tiles('many', MANY.slice(1), manyIcon, recipe.many).replace('class="tiles"', 'class="tiles spaced"') : ''}
    ${recipe.holds === 'cloth' ? slide('thick', 'How thick is the cloth?', 0.1, LIMITS.cloth).replace('class="slide"', 'class="slide first"') : ''}${own() ? slide('thick', 'How thick is it, front to back?', 0.5, LIMITS.own) : recipe.holds !== 'screen' ? `<div class="tiles pill" role="group" aria-label="Common sizes">${SIZES[recipe.shape === 'rect' ? 'picture' : recipe.shape].map((s) => { const on = (Math.abs(s.w - recipe.w) < 0.3 && (single(recipe.shape) || Math.abs(s.h - recipe.h) < 0.3)) || (Math.abs(s.h - recipe.w) < 0.3 && Math.abs(s.w - recipe.h) < 0.3); return `<button type="button" data-size="${s.id}" aria-pressed="${on}">${s.name}</button>`; }).join('')}</div>${several() ? slide('between', 'Space between them', 1) : ''}${boxed() ? slide('room', 'How deep?', 1, LIMITS.deep) : ''}` : `${slide('thick', 'How thick is the panel?', 0.1)}${slide('cover', 'How much edge may the frame cover?', 0.5)}`}`;
  } },
  { name: 'Style', skip: own, ask: () => `<h2>What style do you like?</h2><p>A whole look in one tap. You can change any part of it next.</p>${looks('style', STYLES, styleNow())}` },
  { name: 'Molding', skip: own, ask: () => `<h2>What shape is the molding?</h2>${tiles('profile', PROFILES, profileIcon, recipe.profile)}${slide('rail', 'Width', 1)}${slide('relief', 'Depth of the shape and carving', 0.5)}<p class="note" id="railnote" style="margin-top:10px">${esc(result?.info.notes.join(' ') || '')}</p>` },
  { name: 'Finish', skip: own, ask: () => `<h2>What finish?</h2><p>Grain is cut in and rows stand out, so you can see and feel them in the print.</p>${tiles('edge', EDGES, edgeIcon, recipe.edge)}<h3>Color in the preview</h3>${paints()}` },
  { name: 'Corners', skip: () => own() || round() || recipe.rim !== 'none', ask: () => `<h2>Which corners do you like?</h2>${tiles('corners', CORNERS, cornerIcon, four('corners'))}${which()}` },
  { name: 'Carving', skip: () => own() || recipe.shape === 'heart', ask: () => {
    const parts = { set: 'Set', crest: 'Top', ...(recipe.shape === 'hexagon' ? {} : { sides: 'Sides' }), ...(round() ? {} : { ornaments: 'Corners' }), rim: 'Edge' }; const now = parts[part] ? part : 'set';
    return `<h2>Any carving?</h2><p>It stands out from the frame and prints with it. Take a set, or pick each part.</p>
    <div class="row fit" role="group" aria-label="Which carving">${Object.entries(parts).map(([k, name]) => `<button type="button" data-part="${k}" aria-pressed="${now === k}">${name}</button>`).join('')}</div>
    ${{ set: () => looks('carve', SETS, carvingNow(), { profile: recipe.profile, edge: recipe.edge, rail: recipe.rail, frameColor: recipe.frameColor, mat: recipe.mat }), crest: () => sorted('crest', CRESTS, crestIcon, recipe.crest), sides: () => sorted('sides', SIDES, sideIcon, recipe.sides), ornaments: () => sorted('ornaments', ORNAMENTS, ornamentIcon, four('ornaments')) + which(), rim: () => `${tiles('rim', RIMS, rimIcon, recipe.rim)}<p class="note" style="margin-top:14px">A carved edge reaches past the frame all the way round, so the frame gets a little bigger.</p>` }[now]()}`;
  } },
  { name: 'Mat', skip: () => own() || boxed() || recipe.holds === 'screen', ask: () => `<h2>${several() ? 'How wide is the mat?' : `A mat around the ${recipe.holds === 'cloth' ? 'cloth' : 'picture'}?`}</h2><p>A flat border between the ${recipe.holds === 'cloth' ? 'cloth' : several() ? 'pictures' : 'picture'} and the frame. It prints as its own thin part, so it can be another color. The frame grows to fit it.</p>
    ${pills('mat', [...(several() ? [] : [{ id: 0, name: 'None' }]), ...[0.75, 1, 1.5, 2].map((v) => ({ id: Math.round(v * 2540) / 100, name: unit === 'in' ? `${v} in` : `${Math.round(v * 25.4)} mm` }))], recipe.mat)}
    ${recipe.mat ? `${slide('mat', several() ? 'Width around the outside' : 'Width you see', 1)}${several() ? slide('between', 'Space between the pictures', 1) : ''}<h3>Mat color in the preview</h3>${matColors()}` : ''}` },
  { name: 'Inside', skip: () => !boxed(), ask: () => `<h2>What should hold it?</h2>${tiles('inside', INSIDES, insideIcon, recipe.inside)}<p class="note" style="margin-top:14px">${{ plain: 'An open box. Things stand on its floor, or stick to its back with putty.', holes: 'Small holes all over the back, to tie things down with thread.', pegs: 'A row of pegs for medals, keys or anything on a ribbon.', shelf: 'A shelf across the middle, for small things that stand.' }[recipe.inside]}</p><h3>Clear sheet in front</h3>${pills('pane', [{ id: 0, name: 'None' }, { id: 1, name: '1 mm' }, { id: 2, name: '2 mm' }, { id: 3, name: '3 mm' }], recipe.pane)}<h3>Color inside, in the preview</h3>${matColors()}` },
  { name: 'Back', skip: () => own() || boxed(), ask: () => `<h2>${recipe.holds === 'screen' ? 'How much room behind the screen?' : recipe.holds === 'cloth' ? 'How should the back be?' : 'What goes behind the front?'}</h2><p>The back tucks in at the top and clicks shut at the bottom. A fingertip opens it. Try <b>Open</b> on the preview.</p>
    ${recipe.holds === 'screen' ? `${slide('room', 'Room for the board and battery', 1)}${check('cable', 'Slot for a charging cable at the bottom')}` : recipe.holds === 'cloth' ? `<p>The cloth is pulled over a printed board and clamped behind it, with no glue and no staples. Nothing presses on the front, so stitches keep their shape. See it in <b>Parts</b>.</p>${slide('cover', recipe.mat ? 'Mat edge the frame covers' : 'Cloth edge the frame covers', 0.5)}` : `<h3>Clear sheet in front${recipe.mat ? '' : ' of the picture'}</h3>${pills('pane', [{ id: 0, name: 'None' }, { id: 1, name: '1 mm' }, { id: 2, name: '2 mm' }, { id: 3, name: '3 mm' }], recipe.pane)}${slide('thick', several() ? 'Thickness of the pictures' : 'Thickness of the picture', 0.1)}${slide('cover', recipe.mat ? 'Mat edge the frame covers' : 'Picture edge the frame covers', 0.5)}`}
    ${slide('extra', 'Make the frame deeper', 1)}${check('light', 'Holes in the back, to use less plastic')}` },
  { name: 'Stand', view: 'front', skip: () => !own(), ask: () => `<h2>Which stand do you like?</h2>${stands()}<h3>Color in the preview</h3>${paints()}` },
  { name: 'Hang or lean', view: 'front', skip: own, ask: () => { const { apart = 0 } = result?.info || {}; const two = apart && result?.info.hook === recipe.hook; const at = `${unit === 'in' ? `${n1(apart / 25.4)} in` : `${Math.round(apart)} mm`} apart`; const lean = `${curved(recipe.shape) ? 'A curved stand holds' : 'Two feet hold'} it at a slight tilt on a shelf or desk.`;
    return `<h2>Hang it or lean it?</h2>${tiles('stand', STANDS, null, recipe.stand)}${recipe.stand === 'lean' ? '' : `<h3>How should it hang?</h3>${tiles('hook', hooksFor(recipe.shape), hookIcon, recipe.hook)}<p class="note" style="margin-top:14px">${{ keyhole: `The frame drops onto ${two ? `two screws, ${at}` : 'one screw'}. Standard keyholes, for #6 or #8 screws.`, sawtooth: `Hangs on ${two ? `two nails, ${at}` : 'one nail'}. Slide it along the teeth until it's level.`, cord: 'Two printed bars to tie a cord or ribbon to, for a hook or a pin.', strips: 'No holes in the wall. Lines on the back show where removable strips go. Best for small, light frames.', bar: `${two ? `Two printed bars screw` : 'A printed bar screws'} to the wall and the frame drops on. Best for big or heavy frames.` }[recipe.hook]}</p>`}${recipe.stand === 'hang' ? '' : `<h3>Which stand?</h3>${stands()}`}`; } },
  { name: 'Printer', view: 'print', ask: () => `<h2>How big is your print bed?</h2>${pills('bed', BEDS, recipe.bed)}
    <p class="note" style="margin-top:14px">${result?.info.split ? 'This frame is bigger than the bed, so it comes as jigsaw pieces that press together.' : own() ? 'Everything prints in one go.' : 'The whole frame prints in one piece.'}</p>
    <h3>Best way up</h3><ul class="parts">${kinds().map(([k, n]) => `<li><b>${{ frame: n > 1 ? `Frame, ${n} pieces` : 'Frame', back: n > 1 ? `Back, ${n} pieces` : 'Back', bar: result?.info.apart ? 'Two wall bars' : 'Wall bar', spacer: 'Screen spacer', board: n > 1 ? `Cloth board, ${n} pieces` : 'Cloth board', clamp: n > 1 ? `Cloth clamp, ${n} pieces` : 'Cloth clamp', mat: n > 1 ? `Mat, ${n} pieces` : 'Mat', tray: n > 1 ? `Inner box, ${n} pieces` : 'Inner box', foot: curved(recipe.shape) ? 'Stand' : 'Two feet', base: 'Stand' }[k]}<span>${LAY[k].up}</span></b><span>${LAY[k].why}</span></li>`).join('')}</ul>
    <p class="note" style="margin-top:14px">The files are already turned this way. Leave them as they lie.</p>
    ${own() ? '' : `<h3>Fit of the back</h3>${pills('fit', FITS, recipe.fit)}<p class="note" style="margin-top:8px">Start with Normal. The download has a small test frame to try first.</p>`}` },
  { name: 'Download', view: 'print', ask: () => `<h2>Ready to print</h2><p>${own() ? 'One zip with the stand laid out for your bed and the print guide. It' : 'One zip with every part laid out for your bed, a small fit test and the print guide. The frame'} is yours to print, give away or sell.</p>
    ${pills('format', [{ id: 'stl', name: 'STL' }, { id: 'obj', name: 'OBJ' }], format)}
    <div class="row" style="margin:14px 0"><button type="button" class="go big" id="get">Download</button><button type="button" class="big" id="keep">Save this ${own() ? 'stand' : 'frame'}</button></div><p class="note" id="said" role="status"></p>
    ${result?.guide.need.length ? `<h3>Not printed</h3><p class="note">You also need ${esc(result.guide.need.join(' and '))}.</p>` : ''}
    <h3>Print</h3><ol class="do">${(result?.guide.print || []).filter((s) => !/^(Frame|Mat|Inner box|Cloth board|Cloth clamp|Back|Spacer|Wall bar|Feet|Stand):/.test(s)).map((s) => `<li>${esc(s.replace(/:$/, '.'))}</li>`).join('')}</ol><h3>${own() ? 'Use it' : 'Put it together'}</h3><ol class="do">${(result?.guide.steps || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol>${CREDIT}` },
];
function matColors() { return `<div class="row" role="group" aria-label="Mat color">${Object.entries(MATS).map(([c, name]) => `<button type="button" class="swatch" style="--c:${c}" data-set="matColor" data-v="${c}" aria-label="${name}" aria-pressed="${recipe.matColor === c}"></button>`).join('')}<input type="color" id="matpaint" aria-label="Another mat color" value="${recipe.matColor}"></div><p class="note" style="margin-top:8px">The printed color is your filament's.</p>`; }
function stands() { return `${tiles('foot', feetFor(recipe.shape), footIcon, recipe.foot)}<p class="note" style="margin-top:14px">${curved(recipe.shape) ? 'One wide stand with the curve of your frame. It' : { block: 'One long block with a slot. It', easel: 'Two tall supports, for a big or heavy frame. They', wedge: 'Two feet. They' }[recipe.foot] || 'Two feet. They'} ${curved(recipe.shape) || recipe.foot === 'block' ? 'holds' : 'hold'} the frame at a slight tilt on a shelf or desk.</p>`; }
function paints() { return `<div class="row" role="group" aria-label="Color in the preview">${Object.entries(PAINTS).map(([c, name]) => `<button type="button" class="swatch" style="--c:${c}" data-set="frameColor" data-v="${c}" aria-label="${name}" aria-pressed="${recipe.frameColor === c}"></button>`).join('')}<input type="color" id="paint" aria-label="Another color" value="${recipe.frameColor}"></div><p class="note" style="margin-top:8px">The printed color is your filament's.</p>`; }
function kinds() { const m = new Map(); for (const p of result?.parts || []) if (p.print) m.set(p.kind, (m.get(p.kind) || 0) + 1); return [...m]; }

// --- measurements ---
// Every detail's size, from the frame as built. Press one and the drawing shows it.
let rule = null; const spec = () => result?.info.measures.find((m) => m.id === rule) || result?.info.measures[0];
const small = (mm) => (unit === 'in' ? `${n1(mm / 25.4, mm < 25.4 ? 3 : 2)} in` : `${n1(mm, mm < 10 ? 2 : 1)} mm`);
const both = (list) => { const inch = `${list.map((v) => n1(v / 25.4, v < 25.4 ? 3 : 2)).join(' × ')} in`; const mm = `${list.map((v) => n1(v, v < 10 ? 2 : 1)).join(' × ')} mm`; const [a, b] = unit === 'in' ? [inch, mm] : [mm, inch]; return `<b>${a}</b><small>${b}</small>`; };
function ruler() {
  const groups = new Map(); for (const m of result?.info.measures || []) groups.set(m.group, [...(groups.get(m.group) || []), m]); const now = spec()?.id;
  return `<h2>Measurements</h2><p>Press one to see it on your frame.</p><div class="row" role="group" aria-label="Unit first">${['in', 'mm'].map((k) => `<button type="button" data-unit="${k}" aria-pressed="${unit === k}">${k}</button>`).join('')}</div>${[...groups].map(([g, l]) => `<h3>${g}</h3><div class="sizes" role="group" aria-label="${g}">${l.map((m) => `<button type="button" data-rule="${m.id}" aria-pressed="${m.id === now}"><span>${esc(m.name)}</span><span>${both(m.mm)}</span></button>`).join('')}</div>`).join('')}`;
}
function measuring(id) {
  const was = rule; rule = id; $('measure').setAttribute('aria-pressed', String(!!id)); const m = id && spec(); if (m) view = { side: 'front' }[m.view] || m.view; else if (was) view = STEPS[step].view || 'front';
  opened = false; stage?.open(false); bar(); $('views').hidden = !!m; if (m) stage?.point(m, m.mm.map(small)); else { stage?.point(null); stage?.look(view); }
}

// --- drawing the page --------------------------------------------------------
function ask(focus) {
  const box = $('ask'); const top = focus ? 0 : box.scrollTop; const had = document.activeElement?.id;
  box.innerHTML = rule ? ruler() : STEPS[step].ask(); box.scrollTop = top;
  if (focus) box.focus({ preventScroll: true }); else if (had && had !== document.activeElement?.id) $(had)?.focus({ preventScroll: true });
  chosen(); if (rule) { $('prev').hidden = true; $('next').hidden = false; $('next').textContent = 'Done'; return; }
  $('prev').hidden = step === 0; $('next').hidden = step === STEPS.length - 1; if (step < STEPS.length - 1) $('next').textContent = `Next: ${STEPS[near(step + 1, 1)].name.toLowerCase()}`;
}
// What has been picked so far, always in view. Each row opens its question.
const named = (list, id) => list.find((o) => o.id === id)?.name; const same = (l) => l.every((x) => x === l[0]);
const PICKED = {
  Size: () => (single(recipe.shape) ? `${len(recipe.w)}${recipe.shape === 'hexagon' ? '' : ` ${recipe.shape}`}` : `${several() ? `${count()} of ` : ''}${pair(recipe.w, recipe.h)}${recipe.shape === 'oval' ? ' oval' : ''}`),
  Style: () => named(STYLES, styleNow()) || 'My own mix', Mat: () => (recipe.mat ? len(recipe.mat) : 'None'),
  Molding: () => named(PROFILES, recipe.profile), Finish: () => named(EDGES, recipe.edge),
  Corners: () => (same(recipe.corners) ? named(CORNERS, recipe.corners[0]) : 'Mixed'),
  Carving: () => named(SETS, carvingNow()) || 'My own mix',
  Back: () => (recipe.holds === 'screen' ? `${n1(recipe.room)} mm room` : recipe.pane ? `${recipe.pane} mm clear` : 'Closed'),
  Inside: () => named(INSIDES, recipe.inside), Stand: () => named(FEET, recipe.foot), 'Hang or lean': () => ({ hang: named(HOOKS, recipe.hook), lean: 'Lean', both: `${named(HOOKS, recipe.hook)}, lean` })[recipe.stand], Printer: () => `${recipe.bed} mm`, Download: () => format.toUpperCase(),
};
function chosen() {
  const box = $('steps'); const at = document.activeElement?.closest?.('#steps') ? document.activeElement.dataset.step : null;
  box.innerHTML = STEPS.map((s, i) => (s.skip?.() ? '' : `<li><button type="button" data-step="${i}" ${i === step && !rule ? 'aria-current="step"' : ''}>${s.label?.() || s.name}<b>${esc(PICKED[s.name]())}</b></button></li>`)).join('') + (result && !own() ? `<li><div class="out">Outside<b>${unit === 'in' ? `${n1(result.info.size[0] / 25.4)} × ${n1(result.info.size[1] / 25.4)} in` : `${Math.round(result.info.size[0])} × ${Math.round(result.info.size[1])} mm`}</b></div></li>` : '');
  if (at) box.querySelector(`[data-step="${at}"]`)?.focus({ preventScroll: true });
  const now = box.querySelector('[aria-current]'); if (now && box.scrollWidth > box.clientWidth) box.scrollTo({ left: now.parentElement.offsetLeft - 40, behavior: 'smooth' });
}
function bar() {
  const list = [['front', 'Front'], ['back', 'Back'], ['apart', 'Parts'], ['print', 'On the bed']];
  const tray = $('views'); const had = tray.contains(document.activeElement) && (document.activeElement.dataset.view || document.activeElement.id);
  tray.innerHTML = list.map(([k, n]) => `<button type="button" data-view="${k}" aria-pressed="${view === k}">${n}</button>`).join('') + (view === 'back' && !own() ? `<button type="button" id="open" aria-pressed="${opened}">${opened ? 'Close' : 'Open'}</button>` : '');
  if (had) (tray.querySelector(`[data-view=${had}]`) || $(had))?.focus({ preventScroll: true });
}
function facts() {
  $('facts').textContent = failed || (result && !result.info.fits ? result.info.notes.at(-1) : ''); chosen(); sizes(); $('view').setAttribute('aria-label', `Your frame in 3D: ${STEPS.filter((s) => s.name !== 'Download' && !s.skip?.()).map((s) => `${s.label?.() || s.name} ${PICKED[s.name]()}`).join(', ')}. Use the arrow keys to turn it, plus and minus to zoom.`);
}
// The backdrop follows the time of day. `?time=18:30` shows another hour.
let behind = BACKDROPS.some((o) => o.id === backdrop.get()) ? backdrop.get() : 'cycle';
const asked = /^(\d{1,2}):(\d\d)$/.exec(new URLSearchParams(location.search).get('time') || '');
const dusk = matchMedia('(prefers-color-scheme: dark)'); const night = () => ({ dark: true, light: false })[document.documentElement.dataset.theme] ?? dusk.matches;
let cycled = 'time'; let lit = null; let turned = -1e4; let fade = null; const shown = () => (behind === 'cycle' ? cycled : behind); const hourNow = () => (asked ? +asked[1] + asked[2] / 60 : clock());
function paint() {
  const t = fade ? Math.min(1, (performance.now() - fade.at) / 1200) : 1; const d = day(hourNow(), night(), shown(), fade?.was, t * t * (3 - 2 * t)); const css = document.documentElement.style;
  for (const [k, v] of [['backdrop', d.wall], ['backdrop-ink', d.ink], ['cast', d.cast]]) css.setProperty(`--${k}`, v); stage?.day(d); lit = d;
  if (t < 1) requestAnimationFrame(paint); else fade = null;
}
function daylight() {
  if (!fade) paint();
  const c = (id) => day(hourNow(), night(), id).wall; const now = document.activeElement?.dataset?.behind; // the menu shows each colour as it would be now
  const many = { time: ['#ef927b', '#93c6e6'], cycle: BACKDROPS.slice(2, -1).map((o) => c(o.id)) }; const swatch = (id) => (many[id] ? `conic-gradient(${many[id].map((x, i, l) => `${x} ${(i / l.length) * 100}% ${((i + 1) / l.length) * 100}%`).join(',')})` : c(id));
  $('behind').innerHTML = BACKDROPS.map((o) => `<button type="button" data-behind="${o.id}" aria-pressed="${behind === o.id}"><i style="background:${swatch(o.id)}"></i>${o.name}</button>`).join(''); if (now) $('behind').querySelector(`[data-behind=${now}]`)?.focus();
}
// The cycle moves on when you choose something, and once a minute by itself. A cut or a fade, and never so fast that it flashes.
function turn(cut) {
  const t = performance.now(); if (behind !== 'cycle' || t - turned < (cut ? 400 : 1200)) return; turned = t;
  cycled = next(lit.wall, recipe.frameColor, night()); const busy = fade; fade = cut ? null : { was: lit, at: t }; if (!busy || cut) paint();
}
const calm = matchMedia('(prefers-reduced-motion: reduce)'); setInterval(() => { if (!document.hidden && !calm.matches && performance.now() - turned > 55000) turn(); }, 60000);
daylight(); setInterval(daylight, 20000); dusk.addEventListener('change', daylight); new MutationObserver(daylight).observe(document.documentElement, { attributeFilter: ['data-theme'] }); document.addEventListener('visibilitychange', () => { if (!document.hidden) daylight(); });
// The two sizes on the drawing. Press one to change it.
function sizes() { $('dims').innerHTML = `<button type="button" data-dim="w" aria-label="Width, ${len(recipe.w)}. Change it">${len(recipe.w)}</button>${single(recipe.shape) ? '' : `<button type="button" data-dim="h" aria-label="Height, ${len(recipe.h)}. Change it">${len(recipe.h)}</button>`}`; }
const see = (v) => { if (rule) stage?.point(null); view = v; if (v !== 'back') opened = false; bar(); stage?.look(v); stage?.open(opened); };
const near = (i, way) => { while (STEPS[i]?.skip?.()) i += way; return i; };
const go = (i) => { if (rule) measuring(null); step = Math.max(0, Math.min(STEPS.length - 1, near(i, i < step ? -1 : 1))); keep(); ask(true); see(STEPS[step].view || (STEPS[step].name === 'Back' ? 'back' : 'front')); };
const keep = () => draft.set({ step, unit, recipe });

async function rebuild() {
  if (!engine) return; if (busy) { again = true; return; }
  busy = true; const slow = setTimeout(() => { const w = $('wait'); if (result) { w.textContent = 'Carving…'; w.className = 'soft'; w.hidden = false; } }, 700); // rich carving takes a few seconds
  do {
    again = false;
    try { result = await engine.ask({ do: 'build', recipe }); failed = ''; stage?.show(result); } catch (e) { failed = `This one can't be built: ${e.message}`; }
  } while (again);
  clearTimeout(slow); busy = false; facts(); $('wait').hidden = true; if ($('railnote')) $('railnote').textContent = result?.info.notes.join(' ') || ''; if (rule || STEPS[step].view === 'print') ask(); if (rule) measuring(rule);
}
function change(patch, redraw = true) { recipe = clean({ ...recipe, ...patch }); keep(); if (redraw) ask(); else chosen(); rebuild(); }

// --- answers -------------------------------------------------------------------
document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.step) return go(+d.step); if (b.id === 'measure') { measuring(rule ? null : 'outside'); ask(true); return; } if (b.id === 'next' && rule) { measuring(null); ask(true); return; } if (d.rule) { measuring(d.rule); ask(); return; } if (b.id === 'next') return go(step + 1); if (b.id === 'prev') return go(step - 1);
  if (d.behind) { const busy = fade; behind = d.behind; cycled = 'time'; backdrop.set(behind); fade = { was: lit, at: performance.now() }; if (!busy) paint(); daylight(); $('behind').hidePopover?.(); return; }
  if (d.dim) { go(0); const f = $(d.dim); f?.focus(); f?.select(); return; }
  if (d.view) return see(d.view); if (b.id === 'open') { opened = !opened; bar(); stage?.open(opened); return; }
  if (d.holds === 'several') return change({ ...(recipe.holds === 'picture' ? {} : PICTURE), ...(own() ? { stand: 'both' } : {}), holds: 'picture', shape: 'rect', ...(several() ? {} : { many: '2x2', ...(recipe.holds === 'screen' || round() ? { w: 101.6, h: 152.4 } : {}) }) });
  if (d.holds) return change({ holds: d.holds, many: '1x1', ...(shapesFor(d.holds).some((o) => o.id === recipe.shape) ? {} : { shape: 'rect', w: DEFAULTS.w, h: DEFAULTS.h }), ...(several() && recipe.mat === DEFAULTS.between ? { mat: 0 } : {}), ...(d.holds === recipe.holds ? {} : d.holds === 'screen' ? { ...SCREEN, w: 170.2, h: 111.2 } : d.holds === 'object' ? { ...OBJECT, ...(recipe.holds === 'screen' ? { w: 203.2, h: 203.2 } : {}) } : d.holds === 'stand' ? { ...STAND, ...(recipe.holds === 'screen' ? { w: 203.2, h: 254 } : {}) } : { ...(d.holds === 'cloth' ? CLOTH : PICTURE), ...(own() ? { stand: 'both' } : {}), ...(recipe.holds === 'screen' ? { w: DEFAULTS.w, h: DEFAULTS.h } : {}) }) });
  if (d.shape) { const c = single(d.shape); const was = single(recipe.shape); return change({ shape: d.shape, ...(c && !was ? { w: Math.min(recipe.w, recipe.h) < 102 ? 101.6 : 152.4 } : !c && was ? { w: DEFAULTS.w, h: DEFAULTS.h } : {}) }); }
  if (d.kind) { kind = { ...kind, [d.of]: d.kind }; ask(); document.querySelector(`[data-kind="${d.kind}"]`)?.focus({ preventScroll: true }); return; } if (d.part) { part = d.part; ask(); document.querySelector(`[data-part="${d.part}"]`)?.focus({ preventScroll: true }); return; }
  if (d.style) return change(wear(STYLES.find((o) => o.id === d.style))); if (d.carve) return change(wear(SETS.find((o) => o.id === d.carve)));
  if (d.unit) { unit = d.unit; keep(); ask(); facts(); if (rule) measuring(rule); return; } if ('turn' in d) return change({ w: recipe.h, h: recipe.w });
  if (d.size) { const s = Object.values(SIZES).flat().find((x) => x.id === d.size); const wide = recipe.w > recipe.h && recipe.shape !== 'arch'; return change(!s.h ? { w: s.w } : { w: wide ? Math.max(s.w, s.h) : s.w, h: wide ? Math.min(s.w, s.h) : s.h }); }
  if (d.spot) { spot = d.spot === 'all' ? 'all' : +d.spot; ask(); return; }
  if (d.set === 'format') { format = d.v; ask(); return; }
  if (d.set === 'hook' && view === 'front') see('back'); if (d.set === 'foot' && view === 'back') see('front'); // where it shows
  if (d.set) { const v = ['pane', 'bed', 'mat'].includes(d.set) ? +d.v : d.v; const tint = d.set === 'edge' && EDGES.find((x) => x.id === v)?.tint; const plain = recipe.frameColor === DEFAULTS.frameColor || EDGES.some((x) => x.tint === recipe.frameColor); return change({ ...(tint && plain ? { frameColor: tint } : d.set === 'edge' && plain ? { frameColor: DEFAULTS.frameColor } : {}), [d.set]: ['corners', 'ornaments'].includes(d.set) ? recipe[d.set].map((x, i) => (spot === 'all' || spot === i ? v : x)) : v }); }
  if (b.id === 'get') return get(); if (b.id === 'keep') return shelf(true); if (b.id === 'library') return shelf();
  if (d.load) { const f = found[+d.load]; if (f) { recipe = clean({ ...f.recipe, bed: recipe.bed, fit: recipe.fit }); $('shelf').close(); go(f.starter ? 0 : step); rebuild(); } return; }
  if (d.drop) { mine.remove(d.drop); shelf(); return; } if (b.id === 'shut') return $('shelf').close();
  if (b.id === 'save') { const ok = mine.add($('fname').value, recipe); shelf(); $('shelfsaid').textContent = ok ? 'Saved on this device.' : "This browser won't keep it. The zip has my-frame.json, which opens here again."; return; }
  if (b.id === 'send') return send();
});
// What goes in the frame, its shape and its size change the backdrop at once. A new step, style or carving fades to the next colour.
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.holds || d.shape || d.size || 'turn' in d) turn(true); else if (d.step || d.style || d.carve || b.id === 'next' || b.id === 'prev') turn(); });
document.addEventListener('change', (e) => { if (['w', 'h'].includes(e.target.id)) turn(true); });
document.addEventListener('input', (e) => {
  const t = e.target; if (t.dataset.slide) { const k = t.dataset.slide; $(`o-${k}`).textContent = `${n1(+t.value)} mm`; change({ [k]: +t.value }, false); }
  if (t.id === 'w' || t.id === 'h') {
    const v = parseFloat(t.value) * (unit === 'in' ? 25.4 : 1); const { cols, rows } = cells(recipe); const n = t.id === 'w' ? cols : rows; const { w } = recipe; const [a, b] = round() ? (t.id === 'w' ? rangeOf(recipe.shape) : [Math.max(LIMITS.round[0], w * (recipe.shape === 'arch' ? 0.8 : 0.5)), Math.min(LIMITS.round[1], w * 2)]) : several() ? [LIMITS.w[0], Math.min(700, (LIMITS.whole - recipe.between * (n - 1)) / n)] : LIMITS[t.id]; const ok = v >= a && v <= b;
    $('sizenote').textContent = ok ? 'The frame follows as you type.' : `Between ${len(a)} and ${len(b)}, please.`; if (ok) { change({ [t.id]: v }, false); }
  }
  if (t.id === 'paint') change({ frameColor: t.value }, false); if (t.id === 'matpaint') change({ matColor: t.value }, false);
});
document.addEventListener('change', (e) => { const t = e.target; if (t.dataset.check) change({ [t.dataset.check]: t.checked }); if (t.id === 'file') openFile(t.files[0]); });

// --- download --------------------------------------------------------------------
const downloads = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
async function get() {
  const b = $('get'); const say = (s) => { const p = $('said'); if (p) p.textContent = s; }; b.disabled = true; say('Packing your parts…');
  const name = `${own() ? 'stand' : 'frame'}-${unit === 'in' ? `${n1(recipe.w / 25.4, 2)}x${n1(recipe.h / 25.4, 2)}in` : `${n1(recipe.w)}x${n1(recipe.h)}mm`}-${format}.zip`;
  try {
    const data = await engine.ask({ do: 'zip', recipe, format });
    if (downloads) {
      const d = await Promise.race([downloads, new Promise((r) => { setTimeout(() => r(null), 8000); })]);
      if (!d) throw new Error("Downloads aren't available in this view. Open the page in a browser.");
      await d.save({ filename: name, data });
    } else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/zip' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
    say(own() ? 'Unzip it and read the guide first.' : 'Unzip it and start with fit-test.');
  } catch (e) { say(e?.code === 'declined' ? 'Not saved. Press Download when you want it.' : `That didn't work: ${e?.message || e?.code || e}`); }
  b.disabled = false;
}

// --- saved frames and the showcase ------------------------------------------------
let found = [];
const card = (f) => { found.push(f); const i = found.length - 1; return `<li><button type="button" class="pick" data-load="${i}"><i>${framePicture(f.recipe)}</i>${esc(f.name)}<small>${f.by ? `by ${esc(f.by)}` : `${f.recipe.many === '1x1' ? '' : `${cells(f.recipe).at.length} of `}${single(f.recipe.shape) ? len(f.recipe.w) : pair(f.recipe.w, f.recipe.h)}`}</small></button>${f.id && !f.by && f.mine ? `<button type="button" class="drop" data-drop="${esc(f.id)}" aria-label="Remove ${esc(f.name)}">✕</button>` : ''}</li>`; };
function shelf(saving) {
  found = []; const box = $('shelf'); const list = mine.list();
  box.innerHTML = `<div class="row" style="justify-content:space-between;align-items:center"><h2>Library</h2><button type="button" id="shut">Close</button></div>
    ${saving ? `<label for="fname">Name<input type="text" id="fname" maxlength="40" value="My frame"></label><div class="row" style="margin:10px 0"><button type="button" class="go" id="save">Save on this device</button></div>${showcase.on ? `<label for="by">Your name, if you want it shown<input type="text" id="by" maxlength="30"></label><div class="row" style="margin:10px 0"><button type="button" id="send">Share in the showcase</button></div><p class="note">Sharing sends the design, never your picture. It shows up once it has been looked at.</p>` : ''}` : ''}
    <p class="note" id="shelfsaid" role="status"></p>
    ${list.length ? `<h3>Yours</h3><ul class="frames">${list.map((f) => card({ ...f, mine: true })).join('')}</ul>` : ''}
    <div id="shared"></div>
    <h3>To start from</h3><ul class="frames">${STARTERS.filter((f) => f.recipe.holds || shapesFor(recipe.holds).some((o) => o.id === (f.recipe.shape || 'rect'))).map((f) => card({ ...f, starter: true, recipe: clean(f.recipe.holds ? { ...f.recipe } : { ...f.recipe, ...((f.recipe.shape || 'rect') === recipe.shape || (!single(f.recipe.shape) && !round()) ? { w: recipe.w, h: recipe.h } : {}), holds: recipe.holds, room: recipe.room, thick: recipe.thick, cable: recipe.cable, cover: recipe.cover, pane: recipe.pane }) })).join('')}</ul>
    <h3>Open a frame file</h3><input type="file" id="file" accept=".json,application/json" aria-label="Open my-frame.json">${CREDIT}`;
  if (!box.open) box.showModal();
  if (showcase.on) showcase.list().then((l) => { if (l.length) $('shared').innerHTML = `<h3>Showcase</h3><ul class="frames">${l.map(card).join('')}</ul>`; }).catch((e) => { $('shelfsaid').textContent = e.message; });
}
async function send() { const s = $('shelfsaid'); s.textContent = 'Sending…'; try { await showcase.send($('fname').value, $('by').value, recipe); s.textContent = 'Sent. It shows up once it has been looked at.'; } catch (e) { s.textContent = e.message; } }
async function openFile(f) { if (!f) return; try { const r = JSON.parse(await f.text()); if (r?.v !== 1) throw new Error(); recipe = clean(r); $('shelf').close(); go(step); rebuild(); } catch { $('shelfsaid').textContent = "That isn't a frame file. Look for my-frame.json in the zip."; } }

// --- start ---------------------------------------------------------------------------
window.claude?.hot?.snapshot?.(() => ({ step, unit, recipe }));
const old = window.claude?.hot?.data; if (old?.recipe) { recipe = clean(old.recipe); step = old.step || 0; unit = old.unit || unit; }
step = near(Math.min(step, STEPS.length - 1), 1); ask(); bar();
import('./view.js').then((v) => { stage = v.createStage($('view'), $('dims')); daylight(); if (result) stage.show(result); see(STEPS[step].view || 'front'); }).catch(() => { // no 3D in this browser: a flat drawing instead
  $('stage').dataset.flat = ''; const box = document.createElement('div'); box.id = 'flat'; $('pic').append(box); const none = () => {};
  stage = { day: none, look: none, open: none, point: none, show: () => { box.innerHTML = `${framePicture(recipe)}<p>This browser can't show 3D, so here is a flat drawing. The download is the same.</p>`; } }; if (result) stage.show();
});
createEngine().then((e) => { engine = e; window.framesApp = { mode: e.mode }; return rebuild(); }).catch((e) => { $('wait').textContent = `The frame builder can't start here: ${e.message}`; });
