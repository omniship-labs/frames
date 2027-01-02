// Someone's own ornaments, to take hold of and drag along the frame. What moves is a flat shadow of the ornament; the
// frame is carved again once it is let go.
import type { CameraControlsImpl } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { useMemo, useRef, useState } from 'react';
import { Path, Plane, Shape, ShapeGeometry, Vector2, Vector3 } from 'three';
import { groundOf, place, reachFor } from '../place.ts';
import { moved } from '../ornaments.ts';
import type { Import, P2, Spot8 } from '../types.ts';
import { PLACES } from '../catalog.ts';
import { useApp } from '../ui/state.ts';
import { len } from '../ui/words.ts';
import { Size } from './Size.tsx';

/** Loops as shapes with their holes. Holes run the other way round. */
function flat(rings: P2[][]) {
  const turn = (q: P2[]) =>
    q.reduce((a, [x, y], i) => a + x * q[(i + 1) % q.length][1] - y * q[(i + 1) % q.length][0], 0);
  const points = (q: P2[]) => q.map(([x, y]) => new Vector2(x, y));
  const inside = ([x, y]: P2, q: P2[]) =>
    q.reduce((yes, [a, b], i) => {
      const [c, d] = q[(i + 1) % q.length];
      return b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a ? !yes : yes;
    }, false);
  const way = Math.sign(turn(rings.reduce((a, b) => (Math.abs(turn(b)) > Math.abs(turn(a)) ? b : a), rings[0])));
  const outer = rings.filter((q) => turn(q) * way > 0).map((q) => ({ q, shape: new Shape(points(q)) }));
  for (const q of rings)
    if (turn(q) * way < 0) outer.find((o) => inside(q[0], o.q))?.shape.holes.push(new Path(points(q)));
  return new ShapeGeometry(outer.map((o) => o.shape));
}

/** The longer side of a shape on the frame, just below it or beside it. */
function longest(shape: ShapeGeometry, z: number) {
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  return max.x - min.x >= max.y - min.y
    ? { a: new Vector3(min.x, min.y, z), b: new Vector3(max.x, min.y, z) }
    : { a: new Vector3(max.x, min.y, z), b: new Vector3(max.x, max.y, z) };
}

interface Ends {
  controls: React.RefObject<CameraControlsImpl | null>;
  mark: string;
  reach: number;
  page: React.RefObject<HTMLElement>;
}
export function Grip({ controls, mark, reach, page }: Ends) {
  const { part, unit, recipe, result, paper, chosen, setChosen, change } = useApp();
  const [drag, setDrag] = useState<{ i: number; item: Import } | null>(null);
  const hold = useRef<{ spot: Spot8; plane: Plane; off: P2 } | null>(null);
  const ground = useMemo(() => groundOf(result!.info), [result]);
  const stale =
    result!.info.recipe !== recipe && JSON.stringify(result!.info.recipe.imports) !== JSON.stringify(recipe.imports);
  const list = recipe.imports.map((o, i) => (drag?.i === i ? drag.item : o));
  const laid = useMemo(
    () =>
      list.flatMap((o, i) =>
        place([o], ground).map((at) => ({
          i,
          spot: at.spot,
          middle: [at.move[4], at.move[5]] as P2,
          z: Math.max(0, o.tall - o.sink) + 0.6,
          shape: flat(at.rings.map((q) => q.map((v) => moved(at.move, v)))),
        })),
      ),
    [ground, JSON.stringify(list)],
  );
  const start = (e: ThreeEvent<PointerEvent>, one: (typeof laid)[number]) => {
    e.stopPropagation();
    controls.current!.enabled = false; // the frame stays still while an ornament moves
    (e.target as Element).setPointerCapture(e.pointerId);
    hold.current = {
      spot: one.spot,
      plane: new Plane(new Vector3(0, 0, 1), -one.z),
      off: [one.middle[0] - e.point.x, one.middle[1] - e.point.y],
    };
    setChosen(one.i);
    setDrag({ i: one.i, item: recipe.imports[one.i] });
  };
  const move = (e: ThreeEvent<PointerEvent>) => {
    const h = hold.current;
    const at = h && drag && e.ray.intersectPlane(h.plane, new Vector3());
    if (!at) return;
    const { along, across } = reachFor(h.spot, [at.x + h.off[0], at.y + h.off[1]], ground);
    const [lo, hi] = PLACES.across;
    setDrag({ ...drag, item: { ...drag.item, along, across: Math.min(hi, Math.max(lo, across)) } });
  };
  const end = () => {
    controls.current!.enabled = true;
    if (drag && hold.current) {
      const was = recipe.imports[drag.i];
      if (was && (was.along !== drag.item.along || was.across !== drag.item.across))
        change({ imports: recipe.imports.map((o, i) => (i === drag.i ? drag.item : o)) });
    }
    hold.current = null;
    setDrag(null);
  };
  // The one that a slider is changing stands out, and shows its size while that is what changes.
  const now = part?.startsWith('own') ? chosen : null;
  const sized = part === 'own-size' ? laid.find((one) => one.i === chosen) : undefined;
  return (
    <>
      {sized && (
        <Size line={longest(sized.shape, sized.z)} ink={paper.ink} wall={paper.wall} close reach={reach} page={page}>
          <span className="tag fixed">{len(unit, recipe.imports[sized.i].size)}</span>
        </Size>
      )}
      {laid.map((one) => (
        <mesh
          key={`${one.i}${one.spot}`}
          geometry={one.shape}
          position-z={one.z}
          onPointerDown={(e) => start(e, one)}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerOver={() => {
            document.body.style.cursor = 'grab';
          }}
          onPointerOut={() => {
            document.body.style.cursor = '';
          }}
        >
          <meshBasicMaterial
            color={now === one.i ? mark : paper.ink}
            transparent
            side={2}
            depthTest={false}
            depthWrite={false}
            opacity={now === one.i ? 0.6 : drag?.i === one.i || stale ? 0.45 : chosen === one.i ? 0.12 : 0}
          />
        </mesh>
      ))}
    </>
  );
}
