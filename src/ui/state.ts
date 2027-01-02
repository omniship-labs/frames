// Everything the screens share: the frame being made, where its maker is, and what the builder made of it.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { clean } from '../catalog.ts';
import type { Engine } from '../engine.ts';
import { advanced, draft, fresh } from '../store.ts';
import type { Draft, Format, Measure, Recipe, Result, Unit } from '../types.ts';
import type { View } from '../scene/view.ts';
import { useBackdrop } from './backdrop.ts';
import { STEPS } from './steps/index.ts';

/** Builds the newest recipe, one at a time, skipping the ones that came and went while it was busy. */
function useBuilt(loading: Promise<Engine>, recipe: Recipe) {
  const [built, setBuilt] = useState<{ result?: Result; failed: string; engine?: Engine }>({ failed: '' });
  const [wait, setWait] = useState('Getting the workshop ready…');
  const job = useRef({ busy: false, recipe }).current;
  useEffect(() => {
    job.recipe = recipe;
    if (job.busy) return;
    job.busy = true;
    loading
      .then(async (engine) => {
        const slow = setTimeout(() => setWait((w) => w || 'Carving…'), 700); // rich carving takes a few seconds
        for (let done: Recipe | null = null; done !== job.recipe;) {
          done = job.recipe;
          try {
            const result = await engine.build(done);
            setBuilt({ engine, result, failed: '' });
          } catch (e) {
            setBuilt((b) => ({ ...b, engine, failed: `This one can't be built: ${(e as Error).message}` }));
          }
          setWait('');
        }
        clearTimeout(slow);
        job.busy = false;
      })
      .catch((e) => setWait(`The frame builder can't start here: ${e.message}`));
  }, [recipe]);
  return { ...built, wait };
}

/** The nearest step that this frame needs, going one way or the other. */
const near = (recipe: Recipe, i: number, way: number) => {
  while (STEPS[i]?.skip?.(recipe)) i += way;
  return Math.max(0, Math.min(STEPS.length - 1, i));
};
const home = (step: number): View => STEPS[step].view || (STEPS[step].name === 'Back' ? 'back' : 'front');

/** Where to begin: the frame from last time, or a carved one. */
function start() {
  const last = draft.get();
  let recipe = last?.recipe || fresh();
  // A plain frame left from before frames had raised carving opens in the new style, at its own size.
  if (last?.old && recipe.holds === 'picture' && recipe.crest === 'none' && recipe.ornaments.every((x) => x === 'none'))
    recipe = clean({ ...fresh(), w: recipe.w, h: recipe.h });
  return {
    recipe,
    step: near(recipe, Math.min(last?.step || 0, STEPS.length - 1), 1),
    unit: last?.unit || ('in' as Unit),
  };
}

export function useFrames(engine: Promise<Engine>) {
  const [first] = useState(start);
  const [recipe, setRecipe] = useState(first.recipe);
  const [step, setStep] = useState(first.step);
  const [unit, setUnit] = useState(first.unit);
  const [format, setFormat] = useState<Format>('stl');
  const [view, setView] = useState({ side: STEPS[first.step].view || ('front' as View) });
  const [open, setOpen] = useState(false);
  const [rule, setRule] = useState<string | null>(null); // the detail being measured
  const [chosen, setChosen] = useState<number | null>(null); // someone's own ornament, while it can be moved about
  const [all, setAll] = useState(advanced.get); // every control, or only the ones most people need
  const [shelf, setShelf] = useState<'browse' | 'save' | null>(null);
  const [before, setBefore] = useState<{ recipe: Recipe; step: number } | null>(null); // the frame as it was, until the new one is changed
  const built = useBuilt(engine, recipe);
  const { turn, ...backdrop } = useBackdrop(recipe.frameColor);
  useEffect(() => {
    draft.set({ step, unit, recipe });
  }, [step, unit, recipe]);

  const measures = built.result?.info.measures || [];
  const measure: Measure | undefined = rule ? measures.find((m) => m.id === rule) || measures[0] : undefined;
  const see = (side: View) => {
    setView({ side });
    if (side !== 'back') setOpen(false);
  };
  const go = (i: number, r = recipe) => {
    const to = near(r, i, i < step ? -1 : 1);
    setRule(null);
    setStep(to);
    see(home(to));
  };
  const load = (r: Recipe, to = step) => {
    setRecipe(r);
    setBefore(null);
    setShelf(null);
    go(to, r);
  };
  const clear = JSON.stringify(recipe) === JSON.stringify(fresh(recipe));
  return {
    ...built,
    ...backdrop,
    turn,
    recipe,
    step,
    unit,
    format,
    view,
    open,
    rule,
    measure,
    shelf,
    chosen,
    all,
    setAll: (on: boolean) => {
      advanced.set(on);
      setAll(on);
    },
    setChosen,
    setUnit,
    setFormat,
    setOpen,
    setShelf,
    see,
    go,
    /** Change some choices. What can't go together is put right by `clean`. */
    change: (patch: Draft) => {
      setRecipe((r) => clean({ ...r, ...patch }));
      setBefore(null);
    },
    load,
    /** Start over, or null when there is nothing to clear. */
    reset: clear
      ? null
      : () => {
          load(fresh(recipe), 0);
          setBefore({ recipe, step });
        },
    /** Bring back the frame from before the reset, until the new one is changed. */
    undo: before ? () => load(before.recipe, before.step) : null,
    ruler: (id: string | null) => {
      setRule(id);
      setOpen(false);
      if (!id) see(STEPS[step].view || 'front');
    },
  };
}
export type App = ReturnType<typeof useFrames>;
export const AppContext = createContext<App>(null!);
export const useApp = () => useContext(AppContext);
