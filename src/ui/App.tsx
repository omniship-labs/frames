// The page: a backdrop with the frame in front of it, and the questions on a sheet beside it.
import { useEffect, useRef, useState } from 'react';
import { single } from '../catalog.ts';
import { BACKDROPS, day } from '../day.ts';
import { framePicture } from '../icons.ts';
import type { View } from '../view.ts';
import { AppContext, useApp, useFrames } from './state.ts';
import { hourNow } from './backdrop.ts';
import { Picks, Units } from './fields.tsx';
import { Library } from './Library.tsx';
import { STEPS } from './steps.tsx';
import { fine, len, n1, own } from './words.ts';

const VIEWS: { id: View; name: string }[] = [{ id: 'front', name: 'Front' }, { id: 'back', name: 'Back' }, { id: 'apart', name: 'Parts' }, { id: 'print', name: 'On the bed' }];

function Header() {
  const { behind, night, setBehind, rule, ruler, setShelf } = useApp(); const menu = useRef<HTMLDivElement>(null);
  const wall = (id: string) => day(hourNow(), night, id).wall; // each colour as it would be now
  const pie = (colors: string[]) => `conic-gradient(${colors.map((c, i, l) => `${c} ${(i / l.length) * 100}% ${((i + 1) / l.length) * 100}%`).join(',')})`;
  const swatch = (id: string) => (id === 'time' ? pie(['#ef927b', '#93c6e6']) : id === 'cycle' ? pie(BACKDROPS.slice(2, -1).map((o) => wall(o.id))) : wall(id));
  return (
    <>
      <header>
        <h1>frames</h1>
        <button id="back-drop" type="button" popoverTarget="behind"><span>Backdrop</span></button>
        <button type="button" aria-pressed={!!rule} onClick={() => ruler(rule ? null : 'outside')}>Measure</button>
        <button type="button" onClick={() => setShelf('browse')}>Library</button>
      </header>
      <div id="behind" popover="auto" role="group" aria-label="Backdrop" ref={menu}>
        {BACKDROPS.map(({ id, name }) => <button key={id} type="button" aria-pressed={behind === id} onClick={() => { setBehind(id); menu.current?.hidePopover(); }}><i style={{ background: swatch(id) }} />{name}</button>)}
      </div>
    </>
  );
}

/** The frame in 3D, or flat where the browser has no 3D. */
function Preview() {
  const app = useApp(); const { recipe, result, failed, wait, unit, view, open, measure, stage, setStage, setOpen, see, go } = app;
  const canvas = useRef<HTMLCanvasElement>(null); const dims = useRef<HTMLDivElement>(null); const size = useRef<'w' | 'h'>(null); const [flat, setFlat] = useState(false);
  useEffect(() => { import('../view.ts').then((v) => setStage(v.createStage(canvas.current!, dims.current!))).catch(() => setFlat(true)); }, []);
  useEffect(() => { if (result) stage?.show(result); }, [stage, result]);
  useEffect(() => { if (measure) stage?.point(measure, measure.mm.map((v) => fine(unit, v))); else { stage?.point(null); stage?.look(view.side); } }, [stage, measure, unit, view]);
  useEffect(() => { stage?.open(open); }, [stage, open]);
  useEffect(() => { if (size.current) { const box = document.getElementById(size.current) as HTMLInputElement | null; size.current = null; box?.focus(); box?.select(); } });
  const words = STEPS.filter((s) => s.name !== 'Download' && !s.skip?.(recipe)).map((s) => `${s.label?.(recipe) || s.name} ${s.picked(app)}`).join(', ');
  return (
    <section id="stage" aria-label="Your frame in 3D" data-flat={flat ? '' : undefined}>
      <div id="pic">
        <canvas id="view" ref={canvas} tabIndex={0} role="img" aria-label={`Your frame in 3D: ${words}. Use the arrow keys to turn it, plus and minus to zoom.`} />
        <div id="dims" ref={dims}>
          {(['w', 'h'] as const).filter((k) => k === 'w' || !single(recipe.shape)).map((k) => <button key={k} type="button" aria-label={`${k === 'w' ? 'Width' : 'Height'}, ${len(unit, recipe[k])}. Change it`} onClick={() => { size.current = k; go(0); }}>{len(unit, recipe[k])}</button>)}
        </div>
        {flat && <div id="flat"><span className="art" dangerouslySetInnerHTML={{ __html: framePicture(recipe) }} /><p>This browser can't show 3D, so here is a flat drawing. The download is the same.</p></div>}
      </div>
      <p id="wait" role="status" className={result ? 'soft' : undefined} hidden={!wait}>{wait}</p>
      <p id="facts" role="status">{failed || (result && !result.info.fits ? result.info.notes.at(-1) : '')}</p>
      <Picks id="views" className="" label="View" of={VIEWS} now={view.side} pick={see} hidden={!!measure}>
        {view.side === 'back' && !own(recipe) && <button type="button" id="open" aria-pressed={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Open'}</button>}
      </Picks>
    </section>
  );
}

/** What has been picked so far, always in view. Each opens its question. */
function Chosen() {
  const app = useApp(); const { recipe, step, rule, result, unit, go, turn } = app; const now = useRef<HTMLLIElement>(null); const size = result?.info.size;
  useEffect(() => { const li = now.current; const box = li?.parentElement; if (li && box && box.scrollWidth > box.clientWidth) box.scrollTo({ left: li.offsetLeft - 40, behavior: 'smooth' }); }, [step]);
  return (
    <nav aria-label="Your choices">
      <ol id="steps">
        {STEPS.map((s, i) => !s.skip?.(recipe) && <li key={s.name} ref={i === step ? now : undefined}><button type="button" aria-current={i === step && !rule ? 'step' : undefined} onClick={() => { go(i); turn(); }}>{s.label?.(recipe) || s.name}<b>{s.picked(app)}</b></button></li>)}
        {size && !own(recipe) && <li><div className="out">Outside<b>{unit === 'in' ? `${n1(size[0] / 25.4)} × ${n1(size[1] / 25.4)} in` : `${Math.round(size[0])} × ${Math.round(size[1])} mm`}</b></div></li>}
      </ol>
    </nav>
  );
}

/** Every detail's size, from the frame as built. Press one and the drawing shows it. */
function Ruler() {
  const { result, unit, measure, ruler } = useApp(); const all = result?.info.measures || [];
  return (
    <>
      <h2>Measurements</h2><p>Press one to see it on your frame.</p>
      <Units label="Unit first" />
      {[...new Set(all.map((m) => m.group))].map((group) => (
        <section key={group}>
          <h3>{group}</h3>
          <div className="sizes" role="group" aria-label={group}>
            {all.filter((m) => m.group === group).map((m) => <button key={m.id} type="button" aria-pressed={m === measure} onClick={() => ruler(m.id)}><span>{m.name}</span><span><b>{fine(unit, ...m.mm)}</b><small>{fine(unit === 'in' ? 'mm' : 'in', ...m.mm)}</small></span></button>)}
          </div>
        </section>
      ))}
    </>
  );
}

function Panel() {
  const { recipe, step, rule, go, ruler, turn } = useApp(); const ask = useRef<HTMLDivElement>(null); const first = useRef(true);
  const { name, Ask } = STEPS[step]; const last = step === STEPS.length - 1; const next = STEPS.slice(step + 1).find((s) => !s.skip?.(recipe));
  useEffect(() => { if (first.current) { first.current = false; return; } ask.current!.scrollTop = 0; if (!document.activeElement?.matches('#w, #h')) ask.current!.focus({ preventScroll: true }); }, [step, !rule]);
  return (
    <section id="panel" aria-label="Design your frame">
      <Chosen />
      <div id="ask" ref={ask} tabIndex={-1} role="region" aria-label="This step">{rule ? <Ruler /> : <Ask key={name} />}</div>
      <footer>
        {rule ? <button type="button" className="go" onClick={() => ruler(null)}>Done</button> : <>
          {step > 0 && <button type="button" onClick={() => { go(step - 1); turn(); }}>Back</button>}
          {!last && <button type="button" className="go" onClick={() => { go(step + 1); turn(); }}>Next: {next?.name.toLowerCase()}</button>}
        </>}
      </footer>
    </section>
  );
}

export function App() {
  const app = useFrames();
  return (
    <AppContext value={app}>
      <a className="skip" href="#ask">Skip to the choices</a>
      <main><Header /><Preview /><Panel /></main>
      {app.shelf && <Library />}
    </AppContext>
  );
}
