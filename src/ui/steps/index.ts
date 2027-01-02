// The questions, in order. Each shows what was picked in the list at the top.
import { EDGES, FEET, HOOKS, INSIDES, PROFILES, SETS, single, STYLES } from '../../catalog.ts';
import type { View } from '../../scene/view.ts';
import type { Recipe } from '../../types.ts';
import type { App } from '../state.ts';
import { boxed, count, len, n1, own, pair, several } from '../words.ts';
import { carvingOf, named, styleOf } from './shared.tsx';
import { Back, Hang, Inside, Stand } from './Hold.tsx';
import { Carving, Finish, Mat, Molding, Styles } from './Look.tsx';
import { Download, Printer } from './Print.tsx';
import { SizeStep } from './Size.tsx';

interface Step {
  name: string;
  picked: (app: App) => string | undefined;
  Ask: () => React.ReactNode;
  label?: (r: Recipe) => string;
  skip?: (r: Recipe) => boolean;
  /** Whether advanced mode adds anything here. */
  more?: (r: Recipe) => boolean;
  view?: View;
}

export const STEPS: Step[] = [
  {
    name: 'Size',
    Ask: SizeStep,
    label: (r) =>
      own(r)
        ? 'Your frame'
        : several(r)
          ? 'Pictures'
          : { picture: 'Picture', cloth: 'Cloth', object: 'Object', screen: 'Screen', stand: '' }[r.holds],
    picked: ({ recipe: r, unit }) =>
      single(r.shape)
        ? `${len(unit, r.w)}${r.shape === 'hexagon' ? '' : ` ${r.shape}`}`
        : `${several(r) ? `${count(r)} of ` : ''}${pair(unit, r.w, r.h)}${r.shape === 'oval' ? ' oval' : ''}`,
  },
  { name: 'Style', Ask: Styles, skip: own, picked: ({ recipe }) => named(STYLES, styleOf(recipe)) || 'My own mix' },
  { name: 'Molding', more: () => true, Ask: Molding, skip: own, picked: ({ recipe }) => named(PROFILES, recipe.profile) || 'Your own' },
  { name: 'Finish', more: () => true, Ask: Finish, skip: own, picked: ({ recipe }) => named(EDGES, recipe.edge) || 'Your own' },
  {
    name: 'Carving',
    more: (r) => r.shape !== 'heart' || r.imports.length > 0,
    Ask: Carving,
    skip: own,
    picked: ({ recipe }) => {
      const set = recipe.shape === 'heart' ? 'None' : named(SETS, carvingOf(recipe)) || 'My own mix';
      const n = recipe.imports.length;
      return !n ? set : `${set === 'None' ? '' : `${set}, `}${n} of yours`;
    },
  },
  {
    name: 'Mat',
    Ask: Mat,
    skip: (r) => own(r) || boxed(r) || r.holds === 'screen',
    picked: ({ recipe, unit }) => (recipe.mat ? len(unit, recipe.mat) : 'None'),
  },
  { name: 'Inside', Ask: Inside, skip: (r) => !boxed(r), picked: ({ recipe }) => named(INSIDES, recipe.inside) },
  {
    name: 'Back',
    more: () => true,
    Ask: Back,
    skip: (r) => own(r) || boxed(r),
    picked: ({ recipe: r }) =>
      r.holds === 'screen' ? `${n1(r.room)} mm room` : r.pane ? `${r.pane} mm clear` : 'Closed',
  },
  { name: 'Stand', view: 'front', skip: (r) => !own(r), picked: ({ recipe }) => named(FEET, recipe.foot), Ask: Stand },
  {
    name: 'Hang or lean',
    view: 'front',
    Ask: Hang,
    skip: own,
    picked: ({ recipe: { stand, hook } }) =>
      stand === 'lean' ? 'Lean' : `${named(HOOKS, hook)}${stand === 'both' ? ', lean' : ''}`,
  },
  { name: 'Printer', view: 'print', Ask: Printer, picked: ({ recipe }) => `${recipe.bed} mm` },
  { name: 'Download', view: 'print', Ask: Download, picked: ({ format }) => format.toUpperCase() },
];
