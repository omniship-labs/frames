import { Button } from '@omniship-labs/design-beacon/Button';
import { useEffect, useRef } from 'react';
import { Chosen } from './Chosen.tsx';
import { Toggle } from './fields.tsx';
import './Panel.less';
import { useApp } from './state.ts';
import { STEPS } from './steps/index.ts';

/** The sheet beside the frame: the choices so far, one question, and the way on. */
export function Panel() {
  const { recipe, step, go, turn, all, setAll } = useApp();
  const ask = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const { name, Ask } = STEPS[step];
  const last = step === STEPS.length - 1;
  const next = STEPS.slice(step + 1).find((s) => !s.skip?.(recipe));
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    ask.current!.scrollTop = 0;
    if (!document.activeElement?.matches('#w, #h')) ask.current!.focus({ preventScroll: true });
  }, [step]);
  return (
    <section id="panel" aria-label="Design your frame">
      <Chosen />
      <div id="ask" ref={ask} tabIndex={-1} role="region" aria-label="This step">
        <Ask key={name} />
        <div className="all">
          <Toggle
            name="Advanced options"
            on={all}
            set={setAll}
            style={{ flexDirection: 'row-reverse', justifyContent: 'space-between' }}
          />
        </div>
      </div>
      <footer>
        {step > 0 && (
          <Button
            variant="ghost"
            onClick={() => {
              go(step - 1);
              turn();
            }}
          >
            Back
          </Button>
        )}
        {!last && (
          <Button
            variant="secondary"
            size="lg"
            style={{ flex: 1 }}
            onClick={() => {
              go(step + 1);
              turn();
            }}
          >
            Next: {next?.name.toLowerCase()}
          </Button>
        )}
      </footer>
    </section>
  );
}
