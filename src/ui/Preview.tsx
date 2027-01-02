import { Component, lazy, Suspense } from 'react';
import type { View } from '../scene/view.ts';
import { Picks } from './fields.tsx';
import { FramePicture } from './icons.tsx';
import './Preview.less';
import { useApp } from './state.ts';
import { STEPS } from './steps/index.ts';
import { own } from './words.ts';

const VIEWS: { id: View; name: string }[] = [
  { id: 'front', name: 'Front' },
  { id: 'back', name: 'Back' },
  { id: 'apart', name: 'Parts' },
  { id: 'print', name: 'On the bed' },
];
/** While measuring, a cut through the frame takes the place of its parts. */
const MEASURED: typeof VIEWS = [VIEWS[0], { id: 'side', name: 'Cut open' }, VIEWS[1]];
const Scene = lazy(() => import('../scene/Scene.tsx'));
/** Shows something else where its children can't be drawn. */
class Otherwise extends Component<{ show: React.ReactNode; children: React.ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  override render() {
    return this.state.failed ? this.props.show : this.props.children;
  }
}

/** The frame in 3D, or flat where the browser has no 3D. */
export function Preview() {
  const app = useApp();
  const { recipe, result, failed, wait, view, open, measuring, setOpen, see } = app;
  const words = STEPS.filter((s) => s.name !== 'Download' && !s.skip?.(recipe))
    .map((s) => `${s.label?.(recipe) || s.name} ${s.picked(app)}`)
    .join(', ');
  return (
    <section id="stage" aria-label="Your frame in 3D">
      <Otherwise
        show={
          <div id="flat">
            <FramePicture recipe={recipe} />
            <p>This browser can't show 3D, so here is a flat drawing. The download is the same.</p>
          </div>
        }
      >
        <div id="pic">
          <Suspense>
            <Scene label={`Your frame in 3D: ${words}. Use the arrow keys to turn it, plus and minus to zoom.`} />
          </Suspense>
        </div>
        <Picks id="views" className="" label="View" of={measuring ? (own(recipe) ? MEASURED.slice(0, 2) : MEASURED) : VIEWS} now={view.side} pick={see}>
          {view.side === 'back' && !measuring && !own(recipe) && (
            <button type="button" id="open" aria-pressed={open} onClick={() => setOpen(!open)}>
              {open ? 'Close' : 'Open'}
            </button>
          )}
        </Picks>
      </Otherwise>
      <p id="wait" role="status" className={result ? 'soft' : undefined} hidden={!wait}>
        {wait}
      </p>
      <p id="facts" role="status">
        {failed || (result && !result.info.fits ? result.info.notes.at(-1) : '')}
      </p>
    </section>
  );
}
