// Ornaments from someone's own STL or OBJ file.
import { useState } from 'react';
import { cleanImport, FACES, MOST_IMPORTS, PLACES, SPOTS } from '../../catalog.ts';
import { RELIEFS } from '../../relief.ts';
import type { Import, Ornament, Spot8 } from '../../types.ts';
import { Picks, Range } from '../fields.tsx';
import { useApp } from '../state.ts';
import { Note } from './shared.tsx';

const GROUPS: { id: string; name: string; at: Spot8[] }[] = [
  { id: 'corners', name: 'All corners', at: ['tl', 'tr', 'bl', 'br'] },
  { id: 'top', name: 'Top', at: ['t'] },
  { id: 'sides', name: 'Both sides', at: ['l', 'r'] },
  { id: 'bottom', name: 'Bottom', at: ['b'] },
];
const same = (a: Spot8[], b: Spot8[]) => a.length === b.length && a.every((x) => b.includes(x));

/** How an ornament starts out: as big as it is in its file, if that suits the frame. */
function first(o: Ornament, across: number): Import {
  const { long, deep } = o.views[o.front]!;
  const size = Math.round(long >= 10 && long <= across * 0.8 ? long : Math.min(60, across * 0.4));
  const tall = Math.round(Math.min(8, Math.max(1.5, size * deep)) * 2) / 2;
  return cleanImport({ file: o.id, name: o.name, face: o.front, at: ['t'], size, tall })!;
}

export function Own() {
  const { recipe, change, engine, result } = useApp();
  const { imports } = recipe;
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const i = Math.min(at, imports.length - 1);
  const now = imports[i] as Import | undefined;
  const set = (patch: Partial<Import>) => change({ imports: imports.map((o, k) => (k === i ? { ...o, ...patch } : o)) });
  const put = (o: Import) => {
    change({ imports: [...imports, o] });
    setAt(imports.length);
  };
  const read = async (file?: File) => {
    if (!file || !engine) return;
    setBusy(true);
    setSaid(`Reading ${file.name}…`);
    try {
      const here = new Set(RELIEFS.keys());
      const o = await engine.read(file.name, await file.arrayBuffer());
      // A file that the frame already uses, but that wasn't on this device, goes back where it was.
      if (!here.has(o.id) && imports.some((x) => x.file === o.id)) change({ imports: [...imports] });
      else put(first(o, recipe.w));
      setSaid('');
    } catch (e) {
      setSaid((e as Error).message);
    }
    setBusy(false);
  };
  const faces = now && RELIEFS.get(now.file)?.views;
  const full = imports.length >= MOST_IMPORTS;
  const far = Math.round(Math.max(recipe.w, recipe.h) / 2 + recipe.mat + recipe.rail);
  return (
    <>
      <p>Add an ornament from an STL or OBJ file. It becomes part of the frame and prints with it, without supports.</p>
      {imports.length > 0 && (
        <Picks
          className="row fit"
          label="Your ornaments"
          of={imports.map((o, id) => ({ id, name: o.name }))}
          now={i}
          pick={setAt}
        />
      )}
      {!full && (
        <label className="file">
          {imports.length ? 'Add another file' : 'Choose a file'}
          {/* No `accept`: phones grey out the files they don't know. */}
          <input
            type="file"
            disabled={busy || !engine}
            onChange={(e) => {
              read(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
      )}
      <p className="note" role="status">
        {said || result?.info.notes.join(' ')}
      </p>
      {now && (
        <div key={i}>
          <h3>Where does it go?</h3>
          <Picks
            className="row fit"
            label="Where it goes"
            of={GROUPS}
            now={GROUPS.find((g) => same(g.at, now.at))?.id}
            pick={(id) => set({ at: GROUPS.find((g) => g.id === id)!.at, along: 0, across: 0 })}
          />
          <Picks
            className="spots"
            label="Each spot"
            of={SPOTS}
            now={(id) => now.at.includes(id)}
            pick={(id) => {
              const list = now.at.includes(id) ? now.at.filter((x) => x !== id) : [...now.at, id];
              if (list.length) set({ at: list });
            }}
          />
          <Range name="Move along the frame" range={[-far, far]} value={now.along} set={(along) => set({ along })} />
          <Range name="Move in or out" range={PLACES.across} value={now.across} set={(across) => set({ across })} />
          <Range name="Size" range={PLACES.size} value={now.size} set={(size) => set({ size })} />
          <Range
            name="How far it stands out"
            range={PLACES.tall}
            by={0.2}
            value={now.tall}
            set={(tall) => set({ tall })}
          />
          <Range name="Set into the frame" range={PLACES.sink} by={0.2} value={now.sink} set={(sink) => set({ sink })} />
          <Range name="Turn" range={PLACES.turn} by={5} unit="°" value={now.turn} set={(turn) => set({ turn })} />
          <label className="check">
            <input type="checkbox" checked={now.flip} onChange={(e) => set({ flip: e.target.checked })} />
            Mirror it
          </label>
          {faces && Object.keys(faces).length > 1 && (
            <>
              <h3>Which side of the file faces front?</h3>
              <Picks
                label="Side that faces front"
                of={FACES.filter((f) => faces[f.id])}
                now={now.face}
                pick={(face) => set({ face })}
              />
            </>
          )}
          <div className="row" style={{ marginTop: 18 }}>
            {!full && (
              <button type="button" onClick={() => put({ ...now })}>
                Use it again
              </button>
            )}
            <button type="button" onClick={() => change({ imports: imports.filter((_, k) => k !== i) })}>
              Remove
            </button>
          </div>
          <Note>
            What hangs over the picture or past the edge is cut to a slope, so it prints clean. Corners and sides mirror
            each other.
          </Note>
        </div>
      )}
    </>
  );
}
