// A size on the model: its name and number, and a box to change it in.
import { useEffect, useRef, useState } from 'react';
import { spanOf } from '../catalog.ts';
import type { Measure, Recipe } from '../types.ts';
import { useApp } from './state.ts';
import { len, n1 } from './words.ts';

const finger = matchMedia('(pointer: coarse)');

/** Whether the builder needed more than was asked for, so less changes nothing. */
const forced = ({ edit }: Measure, built: Recipe) => !!edit && edit.at > built[edit.k] + 0.01;
/** What a size is now: as built, and on from there by what has changed since. */
function sizeNow(m: Measure, now: Recipe, built: Recipe) {
  const { mm, edit } = m;
  if (!edit || now[edit.k] === built[edit.k]) return mm;
  return Math.max(forced(m, built) ? mm : 0, mm + (now[edit.k] - edit.at) / edit.by);
}

export function Tag({ of }: { of: Measure }) {
  const { recipe, result, unit, measuring, edit, setEdit, part } = useApp();
  const now = sizeNow(of, recipe, result!.info.recipe);
  if (now < 0.01) return null; // just taken off, and still on the model until it is built again
  if (edit === of.id) return <Edit of={of} now={now} />;
  const plain = (of.id === 'w' || of.id === 'h') && !measuring; // the picture's own size speaks for itself
  const words = (
    <>
      {!plain && <small>{of.name.replace(/ (width|height)$/, '')}</small>}
      {len(unit, now)}
    </>
  );
  if (!of.edit) return <span className="tag fixed">{words}</span>;
  return (
    <button
      type="button"
      className={plain && part !== of.id ? 'dim' : 'tag'}
      aria-label={`${of.name}, ${len(unit, now)}. Change it`}
      onClick={() => setEdit(of.id)}
    >
      {words}
    </button>
  );
}

function Edit({ of, now }: { of: Measure; now: number }) {
  const { recipe, result, unit, change, setEdit } = useApp();
  const box = useRef<HTMLFormElement>(null);
  const [typed, setTyped] = useState<string | null>(null); // while someone is typing
  const { k, at, by } = of.edit!;
  const scale = unit === 'in' ? 25.4 : 1;
  const [least, high] = spanOf(recipe, k).map((v) => of.mm + (v - at) / by);
  const low = forced(of, result!.info.recipe) ? of.mm : least;
  const shown = now / scale;
  const step = unit === 'in' ? (shown < 2 ? 0.05 : 0.25) : shown < 10 ? 0.5 : 1;
  const fits = (v: number) => v >= low - 0.01 && v <= high + 0.01;
  const set = (v: number) => change({ [k]: at + (v - of.mm) * by });
  const text = typed ?? n1(shown, unit === 'in' ? 3 : 1);
  const bad = typed !== null && !fits(parseFloat(typed) * scale);
  /** To the next round number. */
  const nudge = (way: number) => {
    const next = (way > 0 ? Math.floor(shown / step + 0.01) + 1 : Math.ceil(shown / step - 0.01) - 1) * step * scale;
    setTyped(null);
    set(Math.min(high, Math.max(low, next)));
  };
  useEffect(() => {
    const el = box.current!;
    // On a phone the two buttons do without the keyboard, which would cover the page.
    if (finger.matches) el.focus({ preventScroll: true });
    else el.querySelector('input')!.select();
    const away = (e: Event) => {
      if (!el.contains(e.target as Node)) setEdit(null);
    };
    document.addEventListener('pointerdown', away, true);
    document.addEventListener('focusin', away);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      document.removeEventListener('focusin', away);
    };
  }, []);
  const stay = (e: React.PointerEvent) => e.preventDefault(); // the box keeps the keyboard
  return (
    <form
      ref={box}
      className="tag edit"
      tabIndex={-1}
      aria-label={of.name}
      onSubmit={(e) => {
        e.preventDefault();
        setEdit(null);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setEdit(null);
      }}
    >
      <small role="status">{bad ? `${len(unit, low)} to ${len(unit, high)}` : of.name}</small>
      <button
        type="button"
        aria-label="Smaller"
        disabled={now <= low + 0.01}
        onPointerDown={stay}
        onClick={() => nudge(-1)}
      >
        −
      </button>
      <label>
        <input
          type="text"
          inputMode="decimal"
          enterKeyHint="done"
          aria-label={of.name}
          aria-invalid={bad}
          value={text}
          onFocus={(e) => e.target.select()}
          onBlur={() => setTyped(null)}
          onChange={(e) => {
            const text = e.target.value.replace(',', '.');
            setTyped(text);
            const v = parseFloat(text) * scale;
            if (fits(v)) set(v);
          }}
        />
        {unit}
      </label>
      <button
        type="button"
        aria-label="Bigger"
        disabled={now >= high - 0.01}
        onPointerDown={stay}
        onClick={() => nudge(1)}
      >
        +
      </button>
    </form>
  );
}
