// The frame in 3D. It draws whatever the builder last made.
import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { PerspectiveCamera } from 'three';
import { useApp } from '../ui/state.ts';
import { fine, len } from '../ui/words.ts';
import { Grip } from './Grip.tsx';
import { Beds } from './Beds.tsx';
import { Frame } from './Parts.tsx';
import { Light, Shadow } from './Light.tsx';
import { Size } from './Size.tsx';
import { layBeds, look, rulers } from './view.ts';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const { ROTATE, DOLLY, NONE, TOUCH_ROTATE, TOUCH_DOLLY_ROTATE } = CameraControlsImpl.ACTION;

/** How wide the part of the view is that nothing covers, next to its height. The canvas fills the backdrop; the frame keeps clear of the buttons above and below it. */
function useRoom() {
  const {
    size: { width, height },
    camera,
    gl,
  } = useThree();
  const css = getComputedStyle(gl.domElement);
  const [top, low] = ['--top', '--low'].map((v) => parseFloat(css.getPropertyValue(v)) || 0);
  const clear = Math.max(80, height - top - low);
  useLayoutEffect(() => {
    const c = camera as PerspectiveCamera;
    c.fov = (Math.atan((Math.tan(Math.PI / 12) * height) / clear) * 360) / Math.PI;
    c.setViewOffset(width, height, 0, (low - top) / 2, width, height);
  }, [width, height, clear]);
  return width / clear;
}

interface Ends {
  controls: React.RefObject<CameraControlsImpl | null>;
  sizes: React.RefObject<HTMLDivElement>;
}
function Stage({ controls, sizes }: Ends) {
  const { recipe, result, unit, view, open, measure, lit, paper, night, go, chosen } = useApp();
  const room = useRoom();
  const canvas = useThree((s) => s.gl.domElement);
  const held = useRef({ moved: false, why: '', view }).current;
  const laid = useMemo(() => result && layBeds(result, room), [result, room]);
  const lines = useMemo(() => (result && laid ? rulers(result, laid, measure) : []), [result, laid, measure]);
  const goal = result && laid && look(result, laid, view.side, room, measure, lines);
  // Move only for a new view, a new size or another detail. Else it stays where someone turned it.
  useEffect(() => {
    if (!goal) return;
    const why = [result.info.outer, recipe.bed, measure?.id].join();
    const first = !held.why;
    if (held.moved && held.why === why && held.view === view) return;
    Object.assign(held, { why, view, moved: false });
    controls.current!.setLookAt(...goal.eye.toArray(), ...goal.target.toArray(), !first && !calm.matches);
    controls.current!.normalizeRotations();
  }, [view, measure, result, room]);
  // When the frame is brought close, the buttons over it get a patch of backdrop.
  const moved = () => {
    canvas.closest('main')?.toggleAttribute('data-close', controls.current!.distance < (goal?.dist || 0) * 0.93);
  };
  if (!result || !laid || !goal) return null;
  const edit = (id: string) => {
    go(0);
    setTimeout(() => {
      const box = document.getElementById(id) as HTMLInputElement | null;
      box?.focus();
      box?.select();
    });
  };
  const front = view.side === 'front';
  const print = view.side === 'print';
  const words = measure ? measure.mm.map((v) => fine(unit, v)) : [];
  const size = print ? Math.max(laid.w, laid.h) * 0.75 : Math.max(result.info.outer[0], result.info.outer[1]);
  return (
    <>
      <CameraControls
        ref={controls}
        makeDefault
        minDistance={Math.min(goal.dist * 0.25, goal.away * 0.5)}
        maxDistance={goal.dist * 2.5}
        mouseButtons={{ left: ROTATE, middle: DOLLY, right: NONE, wheel: DOLLY }}
        touches={{ one: TOUCH_ROTATE, two: TOUCH_DOLLY_ROTATE, three: NONE }}
        onControlStart={() => {
          held.moved = true;
        }}
        onUpdate={moved}
      />
      <Light size={size} view={view.side} lit={lit} />
      {front && measure?.view !== 'side' && <Shadow result={result} lit={lit} />}
      <Frame result={result} view={view.side} open={open} still={calm.matches} />
      {front && !measure && chosen !== null && <Grip controls={controls} />}
      {print && <Beds result={result} laid={laid} night={night} />}
      {(measure || front) &&
        lines.map((line, i) => (
          <Size
            key={`${measure?.id}${i}`}
            line={line}
            ink={paper.ink}
            wall={paper.wall}
            close={!!measure}
            reach={goal.away}
            page={sizes}
          >
            {measure ? (
              <span className="tag">{words[i]}</span>
            ) : (
              <button
                type="button"
                className="dim"
                aria-label={`${i ? 'Height' : 'Width'}, ${len(unit, i ? recipe.h : recipe.w)}. Change it`}
                onClick={() => edit(i ? 'h' : 'w')}
              >
                {len(unit, i ? recipe.h : recipe.w)}
              </button>
            )}
          </Size>
        ))}
    </>
  );
}

/** Turned with a finger, the mouse or the arrow keys. */
export default function Scene({ label }: { label: string }) {
  const controls = useRef<CameraControlsImpl>(null);
  const sizes = useRef<HTMLDivElement>(null!);
  const press = (e: React.KeyboardEvent) => {
    const turn = (
      { ArrowLeft: [-0.18, 0], ArrowRight: [0.18, 0], ArrowUp: [0, -0.14], ArrowDown: [0, 0.14] } as Record<
        string,
        [number, number]
      >
    )[e.key];
    const zoom = ({ '+': 0.88, '=': 0.88, '-': 1.14 } as Record<string, number>)[e.key];
    const c = controls.current;
    if (!c || (!turn && !zoom) || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    if (turn) c.rotate(...turn, !calm.matches);
    else c.dollyTo(c.distance * zoom, !calm.matches);
  };
  return (
    <>
      <div id="view" tabIndex={0} role="img" aria-label={label} onKeyDown={press}>
        <Canvas shadows flat dpr={[1, 2]} camera={{ fov: 30, near: 1, far: 8000 }}>
          <Stage controls={controls} sizes={sizes} />
        </Canvas>
      </div>
      <div id="sizes" ref={sizes} />
    </>
  );
}
