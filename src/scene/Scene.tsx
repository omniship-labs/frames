// The frame in 3D. It draws whatever the builder last made.
import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { type PerspectiveCamera, Vector3 } from 'three';
import { AppContext, useApp } from '../ui/state.ts';
import { Tag } from '../ui/Tag.tsx';
import { Grip } from './Grip.tsx';
import { Beds } from './Beds.tsx';
import { Frame } from './Parts.tsx';
import { Light, Shadow } from './Light.tsx';
import { Size } from './Size.tsx';
import { useClear } from './useClear.ts';
import { layBeds, look, ruler, sizesOn } from './view.ts';
import { Cutaway, standOut, Zone } from './Zone.tsx';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const { ROTATE, DOLLY, NONE, TOUCH_ROTATE, TOUCH_DOLLY_ROTATE } = CameraControlsImpl.ACTION;

/** How wide the part of the view is that nothing covers, next to its height. The canvas fills the backdrop; the frame keeps clear of the buttons above and below it. */
function useRoom() {
  const {
    size: { width, height },
    camera,
  } = useThree();
  const [top, low] = useClear();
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
  const app = useApp();
  const { recipe, result, view, open, measuring, part, lit, paper, night, chosen } = app;
  const room = useRoom();
  const canvas = useThree((s) => s.gl.domElement);
  const held = useRef<{ moved: boolean; why: string; view: object; kept?: { why: string; eye: Vector3; to: Vector3 } }>(
    {
      moved: false,
      why: '',
      view,
    },
  ).current;
  const laid = useMemo(() => result && layBeds(result, room), [result, room]);
  // A control for something that this view doesn't show borrows the one that does.
  const changing = result?.info.measures.find((m) => m.id === part);
  const side = changing?.view ?? view.side;
  const goal = result && laid && look(result, laid, side, room, measuring);
  // Move only for a new view or a new size. Else it stays where someone turned it, also after another view was borrowed.
  useEffect(() => {
    if (!goal) return;
    const c = controls.current!;
    const why = [side, result.info.outer, recipe.bed, measuring].join();
    const first = !held.why;
    if (held.moved && held.why === why && held.view === view) return;
    const back = held.view === view && side === view.side && held.kept?.why === why ? held.kept : undefined;
    if (side === view.side) held.kept = undefined;
    else if (held.moved && held.why.startsWith(view.side))
      held.kept = { why: held.why, eye: c.getPosition(new Vector3()), to: c.getTarget(new Vector3()) };
    Object.assign(held, { why, view, moved: !!back });
    c.setLookAt(...(back?.eye ?? goal.eye).toArray(), ...(back?.to ?? goal.target).toArray(), !first && !calm.matches);
    c.normalizeRotations();
  }, [view, side, measuring, result, room]);
  // When the frame is brought close, the buttons over it get a patch of backdrop.
  const moved = () => {
    canvas
      .closest('main')
      ?.toggleAttribute('data-close', side === 'side' || controls.current!.distance < (goal?.dist || 0) * 0.93);
  };
  if (!result || !laid || !goal) return null;
  const front = side === 'front';
  const print = side === 'print';
  const size = print ? Math.max(laid.w, laid.h) * 0.75 : Math.max(result.info.outer[0], result.info.outer[1]);
  const shown = sizesOn(result.info, side, measuring, part);
  const mark = standOut(paper.wall, recipe.frameColor, ...(recipe.mat ? [recipe.matColor] : []));
  return (
    <>
      <CameraControls
        ref={controls}
        makeDefault
        minDistance={goal.dist * 0.25}
        maxDistance={goal.dist * 2.5}
        mouseButtons={{ left: ROTATE, middle: DOLLY, right: NONE, wheel: DOLLY }}
        touches={{ one: TOUCH_ROTATE, two: TOUCH_DOLLY_ROTATE, three: NONE }}
        onControlStart={() => {
          held.moved = true;
        }}
        onUpdate={moved}
      />
      <Light size={size} view={side} lit={lit} />
      {front && <Shadow result={result} lit={lit} />}
      <Frame result={result} view={side} open={open} still={calm.matches} />
      {side === 'side' && <Cutaway at={result.info.cut.x} />}
      {changing?.zone && <Zone of={changing} info={result.info} color={mark} />}
      {front && chosen !== null && <Grip controls={controls} mark={mark} reach={goal.dist} page={sizes} />}
      {print && <Beds result={result} laid={laid} night={night} />}
      {shown.map((m) => {
        const line = ruler(m);
        return (
          line && (
            <Size
              key={m.id}
              line={line}
              ink={paper.ink}
              wall={paper.wall}
              close={measuring || m === changing}
              reach={goal.dist}
              page={sizes}
            >
              {/* The label is a page of its own, so it is handed what the rest of the app has. */}
              <AppContext value={app}>
                <Tag of={m} />
              </AppContext>
            </Size>
          )
        );
      })}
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
