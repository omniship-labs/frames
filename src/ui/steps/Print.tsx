// Printing it.
import './Print.less';
import { Button } from '@omniship-labs/design-beacon/Button';
import { useState } from 'react';
import { BEDS, curved, FITS } from '../../catalog.ts';
import { LAY } from '../../export.ts';
import { Credit } from '../Credit.tsx';
import { download } from '../download.ts';
import { Choose, Picks } from '../fields.tsx';
import { useApp } from '../state.ts';
import { own } from '../words.ts';
import { Note } from './shared.tsx';

export function Printer() {
  const { recipe: r, result } = useApp();
  const info = result?.info;
  const counts = new Map<keyof typeof LAY, number>();
  for (const p of result?.parts || [])
    if (p.print && p.kind !== 'ghost') counts.set(p.kind, (counts.get(p.kind) || 0) + 1);
  const NAMES: Record<keyof typeof LAY, string> = {
    frame: 'Frame',
    back: 'Back',
    bar: info?.apart ? 'Two wall bars' : 'Wall bar',
    spacer: 'Screen spacer',
    board: 'Cloth board',
    clamp: 'Cloth clamp',
    mat: 'Mat',
    tray: 'Inner box',
    foot: curved(r.shape) ? 'Stand' : 'Two feet',
    base: 'Stand',
  };
  return (
    <>
      <h2>How big is your print bed?</h2>
      <Choose k="bed" label="Print bed" className="row" of={BEDS} />
      <Note>
        {info?.split
          ? 'This frame is bigger than the bed, so it comes apart into its arms, which press together from behind. The front shows only a thin line at each joint.'
          : own(r)
            ? 'Everything prints in one go.'
            : 'The whole frame prints in one piece.'}
      </Note>
      <h3>Best way up</h3>
      <ul className="parts">
        {[...counts].map(([k, n]) => (
          <li key={k}>
            <b>
              {NAMES[k]}
              {n > 1 && ['frame', 'back', 'board', 'clamp', 'mat', 'tray'].includes(k) && `, ${n} pieces`}
              <span>{LAY[k].up}</span>
            </b>
            <span>{LAY[k].why}</span>
          </li>
        ))}
      </ul>
      <Note>The files are already turned this way. Leave them as they lie.</Note>
      {!own(r) && (
        <>
          <h3>Fit of the back</h3>
          <Choose k="fit" label="Fit of the back" className="row" of={FITS} />
          <p className="note" style={{ marginTop: 8 }}>
            Start with Normal. The download has a small test frame to try first.
          </p>
        </>
      )}
    </>
  );
}

export function Download() {
  const { recipe: r, result, format, setFormat, setShelf, engine, unit } = useApp();
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const guide = result?.guide;
  const get = async () => {
    setBusy(true);
    setSaid('Packing your parts…');
    try {
      await download(engine!, r, unit, format);
      setSaid(own(r) ? 'Unzip it and read the guide first.' : 'Unzip it and start with fit-test.');
    } catch (e) {
      const { code, message } = e as { code?: string; message?: string };
      setSaid(
        code === 'declined'
          ? 'Not saved. Press Download when you want it.'
          : `That didn't work: ${message || code || e}`,
      );
    }
    setBusy(false);
  };
  const List = ({ of = [] }: { of?: string[] }) => (
    <ol className="do">
      {of.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ol>
  );
  return (
    <>
      <h2>Ready to print</h2>
      <p>
        {own(r)
          ? 'One zip with the stand laid out for your bed and the print guide. It'
          : 'One zip with every part laid out for your bed, a small fit test and the print guide. The frame'}{' '}
        is yours to print, give away or sell.
      </p>
      <Picks
        label="File type"
        of={[
          { id: 'stl', name: 'STL' },
          { id: 'obj', name: 'OBJ' },
        ]}
        now={format}
        pick={setFormat}
      />
      <div className="row" style={{ margin: '14px 0' }}>
        <Button variant="secondary" size="lg" disabled={busy || !engine} onClick={get}>
          Download
        </Button>
        <Button variant="ghost" size="lg" onClick={() => setShelf('save')}>
          Save this {own(r) ? 'stand' : 'frame'}
        </Button>
      </div>
      <p className="note" role="status">
        {said}
      </p>
      {guide && guide.need.length > 0 && (
        <>
          <h3>Not printed</h3>
          <p className="note">You also need {guide.need.join(' and ')}.</p>
        </>
      )}
      <h3>Print</h3>
      <List
        of={guide?.print
          .filter((s) => !/^(Frame|Mat|Inner box|Cloth board|Cloth clamp|Back|Spacer|Wall bar|Feet|Stand):/.test(s))
          .map((s) => s.replace(/:$/, '.'))}
      />
      <h3>{own(r) ? 'Use it' : 'Put it together'}</h3>
      <List of={guide?.steps} />
      <Credit />
    </>
  );
}
