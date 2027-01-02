// The pieces that the questions are made of.
import { Switch } from '@omniship-labs/design-beacon/Switch';
import { useMemo, useState } from 'react';
import { clean, COLORS, DEFAULTS, KINDS, spanOf, type Style } from '../catalog.ts';
import type { Amount, Four, Recipe, Unit } from '../types.ts';
import './fields.less';
import { FramePicture, type Icon as Drawing } from './icons.tsx';
import { useApp } from './state.ts';
import { n1, several } from './words.ts';

export interface Choice<T> {
  id: T;
  name: string;
}

/** A group of buttons, one of them on. */
export function Picks<T extends string | number>({
  label,
  of,
  now,
  pick,
  Icon,
  className = 'row',
  children,
  ...rest
}: {
  label: string;
  of: readonly Choice<T>[];
  now?: T | null | ((id: T) => boolean);
  pick: (id: T) => void;
  Icon?: Drawing;
  id?: string;
  hidden?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className={className} role="group" aria-label={label} {...rest}>
      {of.map(({ id, name }) => (
        <button
          key={id}
          type="button"
          aria-pressed={typeof now === 'function' ? now(id) : now === id}
          onClick={() => pick(id)}
        >
          {Icon && <Icon id={`${id}`} />}
          {name}
        </button>
      ))}
      {children}
    </div>
  );
}

/** One of the frame's choices, as tiles or, in a `row`, as pills. */
export function Choose<K extends keyof Recipe>({
  k,
  label,
  of,
  Icon,
  className = 'tiles',
  pick,
}: {
  k: K;
  label: string;
  of: readonly Choice<Recipe[K] & (string | number)>[];
  Icon?: Drawing;
  className?: string;
  pick?: (id: Recipe[K] & (string | number)) => void;
}) {
  const { recipe, change } = useApp();
  return (
    <Picks
      label={label}
      of={of}
      Icon={Icon}
      className={className}
      now={recipe[k] as Recipe[K] & (string | number)}
      pick={pick || ((id) => change({ [k]: id }))}
    />
  );
}

/** A long list, one kind at a time: the kind picked last, or the one the frame has. */
export function Sorted<T extends Choice<string> & { kind?: string }>({
  of,
  now = '',
  children,
}: {
  of: readonly T[];
  now?: string;
  children: (list: T[]) => React.ReactNode;
}) {
  const [kind, setKind] = useState<string>();
  const kinds = KINDS.filter((g) => of.some((o) => o.kind === g.id));
  const own = of.find((o) => o.id === now)?.kind;
  const at = (kinds.find((g) => g.id === kind) || kinds.find((g) => g.id === own) || kinds[0]).id;
  return (
    <>
      <Picks className="tabs" label="Kind" of={kinds} now={at} pick={setKind} />
      {children(of.filter((o) => !o.kind || o.kind === at))}
    </>
  );
}

type Look = Choice<string> & { kind?: string; set: Partial<Style['set']> & { ornaments: string } };
/** A look put on a frame: the same carving in all four corners. */
export const wear = ({ set }: Look) => ({ ...set, ornaments: Array(4).fill(set.ornaments) as Four<string> });
/** Whole looks, each drawn on a small frame of the same shape. */
export function Looks({
  label,
  of,
  now,
  base,
  pick,
}: {
  label: string;
  of: readonly Look[];
  now?: string;
  base?: Partial<Recipe>;
  pick: (o: Look) => void;
}) {
  const { recipe: r, turn } = useApp();
  const many = several(r);
  const Sketch = useMemo(
    (): Drawing =>
      ({ id }) => {
        const o = of.find((x) => x.id === id)!;
        return (
          <FramePicture
            recipe={clean({
              ...DEFAULTS,
              ...base,
              shape: r.shape,
              w: 101.6,
              h: r.shape === 'circle' ? 101.6 : 127,
              many: r.many,
              between: 19,
              ...wear(o),
              mat: many ? 19 : (o.set.mat || base?.mat) && 19,
            })}
          />
        );
      },
    [of, base, r.shape, r.many, r.w, r.h],
  );
  return (
    <Sorted of={of} now={now}>
      {(list) => (
        <Picks
          className="tiles looks"
          label={label}
          of={list}
          now={now}
          Icon={Sketch}
          pick={(id) => {
            turn();
            pick(of.find((o) => o.id === id)!);
          }}
        />
      )}
    </Sorted>
  );
}

/** A number to slide, with its value beside its name. */
export const Range = ({
  name,
  range,
  by = 1,
  value,
  unit = ' mm',
  set,
  first,
  part,
}: {
  name: string;
  range: readonly number[];
  by?: number;
  value: number;
  unit?: string;
  set: (v: number) => void;
  first?: boolean;
  /** What it changes, to point out on the model: a size from measures.ts, or an ornament's. */
  part: string;
}) => {
  const { touch } = useApp();
  const drop = () => touch(null, false);
  return (
    <label className={first ? 'slide first' : 'slide'}>
      <span>
        {name}
        <b>
          {n1(value)}
          {unit}
        </b>
      </span>
      <input
        type="range"
        min={range[0]}
        max={range[1]}
        step={by}
        value={value}
        onPointerDown={(e) => touch(e.pointerType === 'touch' ? null : part, true)} // a finger may only be scrolling past
        onPointerUp={drop}
        onPointerCancel={drop}
        onChange={(e) => {
          touch(part);
          set(+e.target.value);
        }}
      />
    </label>
  );
};

export function Slide({ k, name, by = 1, first }: { k: Amount; name: string; by?: number; first?: boolean }) {
  const { recipe, change } = useApp();
  return (
    <Range
      part={k}
      name={name}
      range={spanOf(recipe, k)}
      by={by}
      value={recipe[k]}
      set={(v) => change({ [k]: v })}
      first={first}
    />
  );
}

/** Something to turn on or off. */
export const Toggle = ({
  name,
  on,
  set,
  style,
}: {
  name: string;
  on: boolean;
  set: (on: boolean) => void;
  style?: React.CSSProperties;
}) => (
  <Switch
    label={name}
    checked={on}
    onChange={set}
    style={{ display: 'flex', minHeight: 44, fontWeight: 500, ...style }}
  />
);

export function Check({ k, name }: { k: 'cable' | 'light' | 'tape' | 'turn'; name: string }) {
  const { recipe, change } = useApp();
  return <Toggle name={name} on={recipe[k]} set={(on) => change({ [k]: on })} />;
}

export function Swatches({ k, label, other }: { k: 'frameColor' | 'matColor'; label: string; other: string }) {
  const { recipe, change } = useApp();
  return (
    <>
      <div className="row" role="group" aria-label={label}>
        {COLORS.filter((o) => o.part === (k === 'matColor' ? 'mat' : 'frame')).map(({ color: c, name }) => (
          <button
            key={c}
            type="button"
            className="swatch"
            style={{ '--c': c } as React.CSSProperties}
            aria-label={name}
            aria-pressed={recipe[k] === c}
            onClick={() => change({ [k]: c })}
          />
        ))}
        <input type="color" aria-label={other} value={recipe[k]} onChange={(e) => change({ [k]: e.target.value })} />
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        The printed color is your filament's.
      </p>
    </>
  );
}

export const Units = ({ label, children }: { label: string; children?: React.ReactNode }) => {
  const { unit, setUnit } = useApp();
  return (
    <Picks<Unit>
      label={label}
      of={[
        { id: 'in', name: 'in' },
        { id: 'mm', name: 'mm' },
      ]}
      now={unit}
      pick={setUnit}
    >
      {children}
    </Picks>
  );
};
