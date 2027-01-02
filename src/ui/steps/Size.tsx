// What goes in the frame, and how big that is.
import { Input } from '@omniship-labs/design-beacon/Input';
import { useState } from 'react';
import {
  CLOTH,
  DEFAULTS,
  MANY,
  OBJECT,
  PICTURE,
  SCREEN,
  shapesFor,
  single,
  SIZES,
  spanOf,
  STAND,
} from '../../catalog.ts';
import type { Draft, Holds, Recipe, ShapeId } from '../../types.ts';
import { Choose, Picks, Slide, Units } from '../fields.tsx';
import { ManyIcon, ShapeIcon } from '../icons.tsx';
import { useApp } from '../state.ts';
import { boxed, len, n1, own, round, several } from '../words.ts';

type What = Holds | 'several';
const WHAT: { id: What; name: string }[] = [
  { id: 'picture', name: 'A picture' },
  { id: 'several', name: 'Several pictures' },
  { id: 'cloth', name: 'Cloth' },
  { id: 'object', name: 'An object' },
  { id: 'screen', name: 'A screen' },
  { id: 'stand', name: 'Just a stand' },
];
const MEASURE: Record<Exclude<Holds, 'picture'>, string> = {
  object:
    'The space inside a shadow box, for medals, shells, baby shoes or anything with some depth. Leave a little room around it.',
  stand: 'Measure the outside of the frame you have, edge to edge.',
  screen: 'Measure the whole panel, edge to edge, not just the part that lights up.',
  cloth:
    'How big the embroidery, sewing or printed fabric should look. Leave about 1 in more cloth on every side to fold behind.',
};

/** What changes when something else goes in the frame. */
function holding(r: Recipe, what: What): Draft {
  const small = r.holds === 'screen'; // a screen's size suits nothing else
  if (what === 'several')
    return {
      ...(r.holds === 'picture' ? {} : PICTURE),
      ...(own(r) ? { stand: 'both' } : {}),
      holds: 'picture',
      shape: 'rect',
      ...(several(r) ? {} : { many: '2x2', ...(small || round(r) ? { w: 101.6, h: 152.4 } : {}) }),
    };
  const size = { w: DEFAULTS.w, h: DEFAULTS.h };
  const kit: Record<Holds, Draft> = {
    screen: { ...SCREEN, w: 170.2, h: 111.2 },
    object: { ...OBJECT, ...(small ? { w: 203.2, h: 203.2 } : {}) },
    stand: { ...STAND, ...(small ? { w: 203.2, h: 254 } : {}) },
    cloth: { ...CLOTH, ...(own(r) ? { stand: 'both' } : {}), ...(small ? size : {}) },
    picture: { ...PICTURE, ...(own(r) ? { stand: 'both' } : {}), ...(small ? size : {}) },
  };
  return {
    holds: what,
    many: '1x1',
    ...(shapesFor(what).some((o) => o.id === r.shape) ? {} : { shape: 'rect', ...size }),
    ...(several(r) && r.mat === DEFAULTS.between ? { mat: 0 } : {}),
    ...(what === r.holds ? {} : kit[what]),
  };
}

export function SizeStep() {
  const { recipe: r, unit, change, turn, touch } = useApp();
  const one = single(r.shape);
  const many = several(r);
  const [typed, setTyped] = useState<{ k: 'w' | 'h'; text: string } | null>(null); // what someone is typing, until they leave the box
  const size = (patch: Draft) => {
    change(patch);
    turn(true);
  };
  const scale = unit === 'in' ? 25.4 : 1;
  const [low, high] = typed ? spanOf(r, typed.k) : [0, 0];
  const value = parseFloat(typed?.text || '') * scale;
  const fits = value >= low && value <= high;
  const box = (k: 'w' | 'h', name: string) => (
    <Input
      label={name}
      style={{ width: '7rem' }}
      type="number"
      id={k}
      inputMode="decimal"
      step="any"
      min="0"
      value={typed?.k === k ? typed.text : n1(r[k] / scale, unit === 'in' ? 3 : 1)}
      aria-invalid={typed?.k === k && !fits}
      onBlur={() => {
        if (typed) turn(true);
        setTyped(null);
      }}
      onChange={(e) => {
        const text = e.target.value;
        const v = parseFloat(text) * scale;
        const [a, b] = spanOf(r, k);
        setTyped({ k, text });
        if (v < a || v > b) return;
        touch(k);
        change({ [k]: v });
      }}
    />
  );
  const near = (a: number, b: number) => Math.abs(a - b) < 0.3;
  const common = r.holds === 'stand' || r.holds === 'screen' ? [] : SIZES.filter((o) => o.shape === r.shape);
  const shape = (id: ShapeId) => {
    const now = single(id);
    size({
      shape: id,
      ...(now && !one
        ? { w: Math.min(r.w, r.h) < 102 ? 101.6 : 152.4 }
        : !now && one
          ? { w: DEFAULTS.w, h: DEFAULTS.h }
          : {}),
    });
  };
  const pick = (id: string) => {
    const { w, h } = common.find((s) => s.id === id)!;
    const wide = r.w > r.h && r.shape !== 'arch';
    size(!h ? { w } : { w: wide ? Math.max(w, h) : w, h: wide ? Math.min(w, h) : h });
  };
  return (
    <>
      <h2>{own(r) ? 'What size is your frame?' : 'What are you framing?'}</h2>
      <Picks
        className="seg"
        label="What goes in it"
        of={WHAT}
        now={many ? 'several' : r.holds}
        pick={(id) => size(holding(r, id))}
      />
      <div className="size">
        {box('w', r.shape === 'circle' ? 'Across' : r.shape === 'hexagon' ? 'Point to point' : 'Width')}
        {!one && box('h', 'Height')}
        <Units label="Unit">
          {!one && r.shape !== 'arch' && (
            <button type="button" onClick={() => size({ w: r.h, h: r.w })}>
              Turn
            </button>
          )}
        </Units>
      </div>
      <p className="note" role="status">
        {typed
          ? fits
            ? 'The frame follows as you type.'
            : `Between ${len(unit, low)} and ${len(unit, high)}, please.`
          : r.holds !== 'picture'
            ? MEASURE[r.holds]
            : round(r)
              ? 'The size of the picture once it is cut to shape. The frame goes around it.'
              : many
                ? 'The size of each picture. They share one mat, with a window for each.'
                : 'The size of the picture itself. The frame goes around it.'}
      </p>
      {many ? (
        <Choose k="many" label="How many pictures" className="tiles spaced" of={MANY.slice(1)} Icon={ManyIcon} />
      ) : (
        <Picks
          className="tiles three"
          label="Shape"
          of={shapesFor(r.holds)}
          now={r.shape}
          Icon={ShapeIcon}
          pick={shape}
        />
      )}
      {r.holds === 'cloth' && <Slide k="thick" name="How thick is the cloth?" by={0.1} first />}
      {own(r) && <Slide k="thick" name="How thick is it, front to back?" by={0.5} />}
      {common.length > 0 && (
        <Picks
          className="tiles pill"
          label="Common sizes"
          of={common}
          pick={pick}
          now={(id) => {
            const { w, h = r.h } = common.find((s) => s.id === id)!;
            return (near(w, r.w) && (one || near(h, r.h))) || (near(h, r.w) && near(w, r.h));
          }}
        />
      )}
      {many && <Slide k="between" name="Space between them" />}
      {boxed(r) && <Slide k="room" name="How deep?" />}
      {r.holds === 'screen' && (
        <>
          <Slide k="thick" name="How thick is the panel?" by={0.1} />
          <Slide k="cover" name="How much edge may the frame cover?" by={0.5} />
        </>
      )}
    </>
  );
}
