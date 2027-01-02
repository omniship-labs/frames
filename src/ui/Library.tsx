// Saved frames, frames to start from, and the showcase once there is one.
import { Button } from '@omniship-labs/design-beacon/Button';
import { Input } from '@omniship-labs/design-beacon/Input';
import { useEffect, useRef, useState } from 'react';
import { clean, MOST_IMPORTS, single, STARTERS } from '../catalog.ts';
import { fromData } from '../relief.ts';
import { mine, ornaments, type Saved, showcase } from '../store.ts';
import type { Recipe } from '../types.ts';
import { FramePicture } from './icons.tsx';
import { useApp } from './state.ts';
import { Credit } from './Credit.tsx';
import './Library.less';
import { count, len, pair, several } from './words.ts';

export function Library() {
  const { recipe, unit, step, shelf, setShelf, load } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [list, setList] = useState(mine.list);
  const [shared, setShared] = useState<Saved[]>([]);
  const [said, setSaid] = useState('');
  const [name, setName] = useState('My frame');
  const [by, setBy] = useState('');
  useEffect(() => {
    dialog.current!.showModal();
    if (showcase.on) showcase.list().then(setShared, (e) => setSaid(e.message));
  }, []);
  const use = (r: Recipe, to = step) => load(clean({ ...r, bed: recipe.bed, fit: recipe.fit }), to);
  const save = () => {
    const ok = mine.add(name, recipe);
    setList(mine.list());
    setSaid(
      ok ? 'Saved on this device.' : "This browser won't keep it. The zip has my-frame.json, which opens here again.",
    );
  };
  const send = async () => {
    setSaid('Sending…');
    try {
      await showcase.send(name, by, recipe);
      setSaid('Sent. It shows up once it has been looked at.');
    } catch (e) {
      setSaid((e as Error).message);
    }
  };
  const open = async (file?: File) => {
    if (!file) return;
    try {
      const r = JSON.parse(await file.text());
      if (r?.v !== 1) throw new Error();
      for (const q of Array.isArray(r.files) ? r.files.slice(0, MOST_IMPORTS) : []) {
        const o = fromData(q);
        if (o) await ornaments.add(o);
      }
      load(clean(r));
    } catch {
      setSaid("That isn't a frame file. Look for my-frame.json in the zip.");
    }
  };
  const Frames = ({ title, of, to, drop }: { title: string; of: Saved[]; to?: number; drop?: (id: string) => void }) =>
    of.length > 0 && (
      <>
        <h3>{title}</h3>
        <ul className="frames">
          {of.map((f) => (
            <li key={f.id || f.name}>
              <button type="button" className="pick" onClick={() => use(f.recipe, to)}>
                <i>
                  <FramePicture recipe={f.recipe} />
                </i>
                {f.name}
                <small>
                  {f.by
                    ? `by ${f.by}`
                    : `${several(f.recipe) ? `${count(f.recipe)} of ` : ''}${single(f.recipe.shape) ? len(unit, f.recipe.w) : pair(unit, f.recipe.w, f.recipe.h)}`}
                </small>
              </button>
              {drop && f.id && (
                <button type="button" className="drop" aria-label={`Remove ${f.name}`} onClick={() => drop(f.id!)}>
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      </>
    );
  return (
    <dialog ref={dialog} aria-label="Library" onClose={() => setShelf(null)}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Library</h2>
        <Button variant="ghost" onClick={() => dialog.current!.close()}>
          Close
        </Button>
      </div>
      {shelf === 'save' && (
        <>
          <Input label="Name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="row" style={{ margin: '10px 0' }}>
            <Button variant="secondary" onClick={save}>
              Save on this device
            </Button>
          </div>
          {showcase.on && (
            <>
              <Input
                label="Your name, if you want it shown"
                maxLength={30}
                value={by}
                onChange={(e) => setBy(e.target.value)}
              />
              <div className="row" style={{ margin: '10px 0' }}>
                <Button variant="ghost" onClick={send}>
                  Share in the showcase
                </Button>
              </div>
              <p className="note">
                Sharing sends the design, never your picture{recipe.imports.length > 0 && ' or your own ornaments'}. It
                shows up once it has been looked at.
              </p>
            </>
          )}
        </>
      )}
      <p className="note" role="status">
        {said}
      </p>
      <Frames
        title="Yours"
        of={list}
        drop={(id) => {
          mine.remove(id);
          setList(mine.list());
        }}
      />
      <Frames title="Showcase" of={shared} />
      <Frames title="To start from" of={STARTERS} to={0} />
      <h3>Open a frame file</h3>
      <input
        type="file"
        accept=".json,application/json"
        aria-label="Open my-frame.json"
        onChange={(e) => open(e.target.files?.[0])}
      />
      <Credit />
    </dialog>
  );
}
