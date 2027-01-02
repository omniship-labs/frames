// A finish of someone's own: a pattern from a picture or a file, pressed into the rails.
import { FACES, SKINS } from '../../catalog.ts';
import { RELIEFS } from '../../relief.ts';
import type { Skin } from '../../types.ts';
import { FileButton } from '../FileButton.tsx';
import { Picks, Range } from '../fields.tsx';
import { readAny } from '../picture.ts';
import { useApp } from '../state.ts';
import { More } from './shared.tsx';

export function Pattern() {
  const { recipe, change, result } = useApp();
  const { skin, rail } = recipe;
  const set = (patch: Partial<Skin>) => skin && change({ skin: { ...skin, ...patch } });
  const faces = skin && RELIEFS.get(skin.file)?.views;
  return (
    <>
      <h3>Your own finish</h3>
      <p>Add a picture of a pattern, or an STL or OBJ of one. It repeats all the way round. Light parts stay high, dark parts go in.</p>
      <FileButton
        name={skin ? 'Use another file' : 'Choose a file'}
        note={recipe.edge === 'own' ? result?.info.notes.join(' ') : undefined}
        read={async (file, engine) => {
          const o = await readAny(engine, file, 'pattern');
          const { w, h } = o.views[o.front]!;
          // One repeat starts out as high as the rail is wide.
          const size = Math.round(Math.min(SKINS.size[1], Math.max(6, (rail * w) / h)));
          change({ edge: 'own', skin: { deep: 0.8, turn: false, swap: false, ...skin, file: o.id, name: o.name, face: o.front, size } });
        }}
      />
      {skin && recipe.edge === 'own' && (
        <>
          <Range part="skin" name="Length of one repeat" range={SKINS.size} value={skin.size} set={(size) => set({ size })} />
          <Range part="press" name="How deep it goes" range={SKINS.deep} by={0.1} value={skin.deep} set={(deep) => set({ deep })} />
          <More>
          <label className="check">
            <input type="checkbox" checked={skin.turn} onChange={(e) => set({ turn: e.target.checked })} />
            Turn it sideways
          </label>
          <label className="check">
            <input type="checkbox" checked={skin.swap} onChange={(e) => set({ swap: e.target.checked })} />
            Swap high and low
          </label>
          {faces && Object.keys(faces).length > 1 && (
            <>
              <h3>Which side of the file faces front?</h3>
              <Picks
                label="Side that faces front"
                of={FACES.filter((f) => faces[f.id])}
                now={skin.face}
                pick={(face) => set({ face })}
              />
            </>
          )}
          </More>
        </>
      )}
    </>
  );
}
