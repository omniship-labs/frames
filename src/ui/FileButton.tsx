import { useState } from 'react';
import type { Engine } from '../engine.ts';
import { useApp } from './state.ts';

/** A button that opens the file picker, and says what happened to the file. */
export function FileButton({
  name,
  note,
  read,
}: {
  name: string;
  note?: string;
  read: (file: File, engine: Engine) => Promise<void>;
}) {
  const { engine } = useApp();
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const take = async (file?: File) => {
    if (!file || !engine) return;
    setBusy(true);
    setSaid(`Reading ${file.name}…`);
    try {
      await read(file, engine);
      setSaid('');
    } catch (e) {
      setSaid((e as Error).message);
    }
    setBusy(false);
  };
  return (
    <>
      <label className="file">
        {name}
        {/* No `accept`: phones grey out the files they don't know. */}
        <input
          type="file"
          disabled={busy || !engine}
          onChange={(e) => {
            take(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      <p className="note" role="status">
        {said || note}
      </p>
    </>
  );
}
