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

const Icon = ({ of: { icon } }: { of: IconDefinition }) => (
  <svg viewBox="64 64 896 896" aria-hidden="true">
    {(icon as AbstractNode).children!.map(({ attrs }) => (
      <path key={attrs.d} d={attrs.d} />
    ))}
  </svg>
);
/** A new color each time. Ant has no dice, so this one is drawn to match: same box, same line. */
const Dice = () => (
  <svg viewBox="64 64 896 896" aria-hidden="true">
    <rect x="148" y="148" width="728" height="728" rx="136" fill="none" stroke="currentColor" strokeWidth="72" />
    {[
      [352, 352],
      [672, 352],
      [512, 512],
      [352, 672],
      [672, 672],
    ].map(([x, y]) => (
      <circle key={`${x} ${y}`} cx={x} cy={y} r="62" />
    ))}
  </svg>
);
/** What a button does: an icon where there is little room, and in words where there is more. */
const Does = ({ icon, name }: { icon: IconDefinition; name: string }) => (
  <>
    <Icon of={icon} />
    <span>{name}</span>
  </>
);

/** The name, and the buttons that are always there. */
export function Header() {
  const { behind, night, setBehind, measuring, measure, setShelf, reset, undo, turn, all } = useApp();
  const again = undo || reset;
  const menu = useRef<HTMLDivElement>(null);
  const wall = (id: string) => day(hourNow(), night, id).wall; // each colour as it would be now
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
          {behind === 'cycle' ? <Dice /> : <i />}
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
            {id === 'cycle' ? <Dice /> : <i style={{ background: wall(id) }} />}
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
