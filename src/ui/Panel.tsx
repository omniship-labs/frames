import { useEffect, useRef } from 'react';
import { Chosen } from './Chosen.tsx';
import { Measurements } from './Measurements.tsx';
import './Panel.less';
import { useApp } from './state.ts';
import { STEPS } from './steps/index.ts';

/** The sheet beside the frame: the choices so far, one question, and the way on. */
export function Panel() {
  const { recipe, step, rule, go, ruler, turn, all, setAll } = useApp();
  const ask = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const { name, Ask, more } = STEPS[step];
  const last = step === STEPS.length - 1;
  const next = STEPS.slice(step + 1).find((s) => !s.skip?.(recipe));
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ask.current!.scrollTop = 0;
    if (!document.activeElement?.matches('#w, #h')) ask.current!.focus({ preventScroll: true });
  }, [step, !rule]);
  return (
    <section id="panel" aria-label="Design your frame">
      <Chosen />
      <div id="ask" ref={ask} tabIndex={-1} role="region" aria-label="This step">
        {!rule && more?.(recipe) && (
          <label className="switch">
            Advanced
            <input type="checkbox" role="switch" checked={all} onChange={(e) => setAll(e.target.checked)} />
          </label>
        )}
        {rule ? <Measurements /> : <Ask key={name} />}
      </div>
      <footer>
        {rule ? (
          <button type="button" className="go" onClick={() => ruler(null)}>
            Done
          </button>
        ) : (
          <>
            {step > 0 && (
              <button
                type="button"
                onClick={() => {
                  go(step - 1);
                  turn();
                }}
              >
                Back
              </button>
            )}
            {!last && (
              <button
                type="button"
                className="go"
                onClick={() => {
                  go(step + 1);
                  turn();
                }}
              >
                Next: {next?.name.toLowerCase()}
              </button>
            )}
          </>
        )}
      </footer>
    </section>
  );
}
