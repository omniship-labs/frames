// What more than one question needs.
import { SETS, STYLES, type Style } from '../../catalog.ts';
import type { Recipe } from '../../types.ts';
import { Choose, Swatches } from '../fields.tsx';
import { useApp } from '../state.ts';
import { round, several } from '../words.ts';

export const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="note" style={{ marginTop: 14 }}>
    {children}
  </p>
);
/** What few people need, shown in advanced mode. */
export const More = ({ children }: { children: React.ReactNode }) => useApp().all && <div className="more">{children}</div>;
export const named = (list: readonly { id: unknown; name: string }[], id: unknown) =>
  list.find((o) => o.id === id)?.name;

// --- which ready look, or which set of carving, the frame has now ------------------
const wears = (r: Recipe, set: Partial<Style['set']>) =>
  Object.entries(set).every(([k, v]) => {
    if (
      ['rail', 'foot', 'frameColor'].includes(k) ||
      (r.shape === 'heart' && ['crest', 'rim', 'sides'].includes(k)) ||
      (r.shape === 'hexagon' && k === 'sides')
    )
      return true;
    if (k === 'ornaments') return round(r) || r.ornaments.every((x) => x === v);
    return k === 'mat' ? several(r) || !r.mat === !v : r[k as keyof Recipe] === v;
  });
export const styleOf = (r: Recipe) => STYLES.find((o) => wears(r, o.set))?.id;
export const carvingOf = (r: Recipe) => SETS.find((o) => wears(r, o.set))?.id;

// --- colors and sheets that more than one question asks about ------------------------
export const Paints = () => (
  <>
    <h3>Color in the preview</h3>
    <Swatches k="frameColor" label="Color in the preview" other="Another color" />
  </>
);
export const MatColors = ({ title }: { title: string }) => (
  <>
    <h3>{title}</h3>
    <Swatches k="matColor" label="Mat color" other="Another mat color" />
  </>
);
export const Pane = ({ title }: { title: string }) => (
  <>
    <h3>{title}</h3>
    <Choose
      k="pane"
      label="Clear sheet"
      className="row"
      of={[0, 1, 2, 3].map((id) => ({ id, name: id ? `${id} mm` : 'None' }))}
    />
  </>
);
