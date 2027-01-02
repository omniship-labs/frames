import { useRef } from 'react';
import { backdrops, day } from '../day.ts';
import { hourNow } from './backdrop.ts';
import './Header.less';
import { useApp } from './state.ts';

/** The name, and the buttons that are always there. */
export function Header() {
  const { behind, night, setBehind, rule, ruler, setShelf, reset, undo, turn, all, setAll } = useApp();
  const again = undo || reset;
  const menu = useRef<HTMLDivElement>(null);
  const wall = (id: string) => day(hourNow(), night, id).wall; // each colour as it would be now
  const pie = (colors: string[]) =>
    `conic-gradient(${colors.map((c, i, l) => `${c} ${(i / l.length) * 100}% ${((i + 1) / l.length) * 100}%`).join(',')})`;
  const swatch = (id: string) =>
    id === 'cycle' ? pie(backdrops().slice(1, -1).map((o) => wall(o.id))) : wall(id);
  return (
    <>
      <header>
        <h1>frames</h1>
        {again && (
          <button
            type="button"
            className="sign"
            aria-label={undo ? 'Undo' : 'Reset'}
            title={undo ? 'Undo' : 'Reset'}
            onClick={() => {
              again();
              turn();
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={undo ? 'M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3' : 'M5 4v5h5M5.5 9a8 8 0 1 1-1.3 5'} />
            </svg>
          </button>
        )}
        <button id="back-drop" className="sign" type="button" aria-label="Backdrop" title="Backdrop" popoverTarget="behind" />
        <button type="button" aria-pressed={all} onClick={() => {
            if (rule) ruler(null); // measuring is part of it
            setAll(!all);
          }}>
          Advanced
        </button>
        {all && (
          <button type="button" aria-pressed={!!rule} onClick={() => ruler(rule ? null : 'outside')}>
            Measure
          </button>
        )}
        <button type="button" onClick={() => setShelf('browse')}>
          Library
        </button>
      </header>
      <div id="behind" popover="auto" role="group" aria-label="Backdrop" ref={menu}>
        {backdrops().map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={behind === id}
            onClick={() => {
              setBehind(id);
              menu.current?.hidePopover();
            }}
          >
            <i style={{ background: swatch(id) }} />
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
