import { useEffect, useRef } from 'react';
import './Chosen.less';
import { useApp } from './state.ts';
import { STEPS } from './steps/index.ts';
import { n1, own } from './words.ts';

/** What has been picked so far, always in view. Each opens its question. */
export function Chosen() {
  const app = useApp();
  const { recipe, step, rule, result, unit, go, turn } = app;
  const now = useRef<HTMLLIElement>(null);
  const size = result?.info.size;
  useEffect(() => {
    const li = now.current;
    const box = li?.parentElement;
    if (li && box && box.scrollWidth > box.clientWidth) box.scrollTo({ left: li.offsetLeft - 40, behavior: 'smooth' });
  }, [step]);
  return (
    <nav aria-label="Your choices">
      <ol id="steps">
        {STEPS.map(
          (s, i) =>
            !s.skip?.(recipe) && (
              <li key={s.name} ref={i === step ? now : undefined}>
                <button
                  type="button"
                  aria-current={i === step && !rule ? 'step' : undefined}
                  onClick={() => {
                    go(i);
                    turn();
                  }}
                >
                  {s.label?.(recipe) || s.name}
                  <b>{s.picked(app)}</b>
                </button>
              </li>
            ),
        )}
        {size && !own(recipe) && (
          <li>
            <div className="out">
              Outside
              <b>
                {unit === 'in'
                  ? `${n1(size[0] / 25.4)} × ${n1(size[1] / 25.4)} in`
                  : `${Math.round(size[0])} × ${Math.round(size[1])} mm`}
              </b>
            </div>
          </li>
        )}
      </ol>
    </nav>
  );
}
