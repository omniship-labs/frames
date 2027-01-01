import { Units } from './fields.tsx';
import './Measurements.less';
import { useApp } from './state.ts';
import { fine } from './words.ts';

/** Every detail's size, from the frame as built. Press one and the drawing shows it. */
export function Measurements() {
  const { result, unit, measure, ruler } = useApp();
  const all = result?.info.measures || [];
  return (
    <>
      <h2>Measurements</h2>
      <p>Press one to see it on your frame.</p>
      <Units label="Unit first" />
      {[...new Set(all.map((m) => m.group))].map((group) => (
        <section key={group}>
          <h3>{group}</h3>
          <div className="sizes" role="group" aria-label={group}>
            {all
              .filter((m) => m.group === group)
              .map((m) => (
                <button key={m.id} type="button" aria-pressed={m === measure} onClick={() => ruler(m.id)}>
                  <span>{m.name}</span>
                  <span>
                    <b>{fine(unit, ...m.mm)}</b>
                    <small>{fine(unit === 'in' ? 'mm' : 'in', ...m.mm)}</small>
                  </span>
                </button>
              ))}
          </div>
        </section>
      ))}
    </>
  );
}
