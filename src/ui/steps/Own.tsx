// Ornaments from someone's own STL or OBJ file.
import { useEffect, useMemo } from 'react';
import { cleanImport, FACES, MOST_IMPORTS, PLACES, SPOTS } from '../../catalog.ts';
import { copyOf, groundOf, loopOf } from '../../place.ts';
import type { Engine } from '../../engine.ts';
import { RELIEFS } from '../../relief.ts';
import type { Import, Ornament, Spot8 } from '../../types.ts';
import { Picks, Range } from '../fields.tsx';
import { FileButton } from '../FileButton.tsx';
import { readAny } from '../picture.ts';
import { useApp } from '../state.ts';
import { More } from './shared.tsx';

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
  const { recipe, change, result, chosen, setChosen: setAt } = useApp();
  const { imports } = recipe;
  // While this is open, the ornaments can be dragged on the frame.
  useEffect(() => {
    setAt(0);
    return () => setAt(null);
  }, []);
  const i = Math.min(chosen || 0, imports.length - 1);
  const now = imports[i] as Import | undefined;
  const set = (patch: Partial<Import>) => change({ imports: imports.map((o, k) => (k === i ? { ...o, ...patch } : o)) });
  const put = (o: Import) => {
    change({ imports: [...imports, o] });
    setAt(imports.length);
  };
  const read = async (file: File, engine: Engine) => {
    const here = new Set(RELIEFS.keys());
    const o = await readAny(engine, file, 'shape');
    // A file that the frame already uses, but that wasn't on this device, goes back where it was.
    if (!here.has(o.id) && imports.some((x) => x.file === o.id)) change({ imports: [...imports] });
    else put(first(o, recipe.w));
  };
  const faces = now && RELIEFS.get(now.file)?.views;
  const full = imports.length >= MOST_IMPORTS;
  const ground = useMemo(() => result && groundOf(result.info), [result]);
  const far = Math.ceil(ground ? loopOf(ground) / 2 : Math.max(recipe.w, recipe.h)); // all the way round
  // Copies of one file are told apart by a number.
  const title = (o: Import, k: number) => {
    const alike = imports.filter((x) => x.name === o.name);
    return alike.length > 1 ? `${o.name} ${imports.slice(0, k + 1).filter((x) => x.name === o.name).length}` : o.name;
  };
  return (
    <>
      <p>Add an ornament from an STL or OBJ file, or a picture with a plain background. It becomes part of the frame and
        prints with it, without supports.</p>
      {imports.length > 0 && (
        <Picks
          className="row fit"
          label="Your ornaments"
          of={imports.map((o, id) => ({ id, name: title(o, id) }))}
          now={i}
          pick={setAt}
        />
      )}
      {!full && (
        <FileButton
          name={imports.length ? 'Add another file' : 'Choose a file'}
          note={result?.info.notes.join(' ')}
          read={read}
        />
      )}
      {now && (
        <div key={i}>
          <div className="row" style={{ marginTop: 10 }}>
            {!full && (
              <button type="button" disabled={!ground} onClick={() => put(copyOf(now, imports, ground!))}>
                Add a copy
              </button>
            )}
            <button type="button" onClick={() => change({ imports: imports.filter((_, k) => k !== i) })}>
              Remove
            </button>
          </div>
          <h3>Where does it go?</h3>
          <p className="note">Drag it anywhere on the frame, or tap a place.</p>
          <Picks
            className="row fit"
            label="Where it goes"
            of={GROUPS}
            now={now.along ? undefined : GROUPS.find((g) => same(g.at, now.at))?.id}
            pick={(id) => set({ at: GROUPS.find((g) => g.id === id)!.at, along: 0, across: 0 })}
          />
          <Range part="own" name="Move along the frame" range={[-far, far]} value={now.along} set={(along) => set({ along })} />
          <Range part="own-size" name="Size" range={PLACES.size} value={now.size} set={(size) => set({ size })} />
          <Range part="own" name="Turn" range={PLACES.turn} by={5} unit="°" value={now.turn} set={(turn) => set({ turn })} />
          <More>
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
          <Range part="own" name="Move in or out" range={PLACES.across} value={now.across} set={(across) => set({ across })} />
          <Range
            part="own"
            name="How far it stands out"
            range={PLACES.tall}
            by={0.2}
            value={now.tall}
            set={(tall) => set({ tall })}
          />
          <Range part="own" name="Set into the frame" range={PLACES.sink} by={0.2} value={now.sink} set={(sink) => set({ sink })} />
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
          </More>
        </div>
      )}
    </>
  );
}
