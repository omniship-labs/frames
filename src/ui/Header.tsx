import AppstoreOutlined from '@ant-design/icons-svg/es/asn/AppstoreOutlined';
import ColumnWidthOutlined from '@ant-design/icons-svg/es/asn/ColumnWidthOutlined';
import ReloadOutlined from '@ant-design/icons-svg/es/asn/ReloadOutlined';
import UndoOutlined from '@ant-design/icons-svg/es/asn/UndoOutlined';
import type { AbstractNode, IconDefinition } from '@ant-design/icons-svg/es/types';
import { useRef } from 'react';
import { backdrops, day } from '../day.ts';
import { hourNow } from './backdrop.ts';
import './Header.less';
import { useApp } from './state.ts';

/** What a button does: an icon where there is little room, and in words where there is more. */
const Does = ({ icon: { icon }, name }: { icon: IconDefinition; name: string }) => (
  <>
    <svg viewBox="64 64 896 896" aria-hidden="true">
      {(icon as AbstractNode).children!.map(({ attrs }) => (
        <path key={attrs.d} d={attrs.d} />
      ))}
    </svg>
    <span>{name}</span>
  </>
);

/** The name, and the buttons that are always there. */
export function Header() {
  const { behind, night, setBehind, measuring, measure, setShelf, reset, undo, turn, all } = useApp();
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
            onClick={() => {
              again();
              turn();
            }}
          >
            <Does icon={undo ? UndoOutlined : ReloadOutlined} name={undo ? 'Undo' : 'Reset'} />
          </button>
        )}
        <button id="back-drop" type="button" popoverTarget="behind">
          <i style={{ '--all': swatch('cycle') } as React.CSSProperties} />
          <span>Backdrop</span>
        </button>
        {all && (
          <button type="button" aria-pressed={measuring} onClick={() => measure(!measuring)}>
            <Does icon={ColumnWidthOutlined} name="Measure" />
          </button>
        )}
        <button type="button" onClick={() => setShelf('browse')}>
          <Does icon={AppstoreOutlined} name="Library" />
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
