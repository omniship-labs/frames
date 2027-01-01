import { useRef } from 'react';
import { backdrops, day } from '../day.ts';
import { hourNow } from './backdrop.ts';
import './Header.less';
import { useApp } from './state.ts';

/** The name, and the buttons that are always there. */
export function Header() {
  const { behind, night, setBehind, rule, ruler, setShelf, reset, undo, turn } = useApp();
  const again = undo || reset;
  const menu = useRef<HTMLDivElement>(null);
  const wall = (id: string) => day(hourNow(), night, id).wall; // each colour as it would be now
  const pie = (colors: string[]) =>
    `conic-gradient(${colors.map((c, i, l) => `${c} ${(i / l.length) * 100}% ${((i + 1) / l.length) * 100}%`).join(',')})`;
  const swatch = (id: string) =>
    id === 'time'
      ? pie(['#ef927b', '#93c6e6'])
      : id === 'cycle'
        ? pie(backdrops().slice(2, -1).map((o) => wall(o.id)))
        : wall(id);
  return (
    <>
      <header>
        <h1>frames</h1>
        {again && (
          <button
            type="button"
            onClick={() => {
              again();
              turn();
            }}
          >
            {undo ? 'Undo' : 'Reset'}
          </button>
        )}
        <button id="back-drop" type="button" popoverTarget="behind">
          <span>Backdrop</span>
        </button>
        <button type="button" aria-pressed={!!rule} onClick={() => ruler(rule ? null : 'outside')}>
          Measure
        </button>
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
