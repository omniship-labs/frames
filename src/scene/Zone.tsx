// What points out a part of the frame: a patch of color on it, and a cut through the frame to see inside.
import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Color, DoubleSide, Path, Plane, Shape, ShapeGeometry, Vector2, Vector3 } from 'three';
import type { Info, Measure, P2 } from '../types.ts';

const MARKS = ['#1668ff', '#ff6a13', '#ffd60a', '#e0218a'];
/** The mark that differs most from every color around it. */
export function standOut(...around: string[]) {
  const rgb = (c: string) => new Vector3(...new Color().setStyle(c, '').toArray());
  const apart = (c: string) => Math.min(...around.map((o) => rgb(c).distanceTo(rgb(o))));
  return MARKS.reduce((a, b) => (apart(b) > apart(a) ? b : a));
}

/** The part that a size belongs to, seen through whatever is in front of it. */
export function Zone({ of: { zone, view }, info: { cut, front }, color }: { of: Measure; info: Info; color: string }) {
  const side = view === 'side';
  const shape = useMemo(() => {
    const line = (q: P2[]) => q.map(([x, y]) => new Vector2(x, y));
    const flat = new ShapeGeometry(
      zone!.map(([outer, ...holes]) => {
        const s = new Shape(line(outer));
        s.holes = holes.map((q) => new Path(line(q)));
        return s;
      }),
    );
    // On the cut, across is front to back. On the front it is the builder's x, which runs left.
    const at = flat.attributes.position;
    for (let i = 0; i < at.count; i++)
      if (side) at.setXYZ(i, cut.x - 0.02, at.getY(i), -at.getX(i));
      else at.setXYZ(i, -at.getX(i), at.getY(i), front);
    return flat;
  }, [zone, side, cut, front]);
  useEffect(() => () => shape.dispose(), [shape]);
  return (
    <mesh geometry={shape} renderOrder={2}>
      <meshBasicMaterial
        color={color}
        transparent
        opacity={side ? 0.8 : 0.6}
        side={DoubleSide}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

/** Takes away the side of the frame that is right of `at`, while it is here. */
export function Cutaway({ at }: { at: number }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.clippingPlanes = [new Plane(new Vector3(-1, 0, 0), at)];
    return () => {
      gl.clippingPlanes = [];
    };
  }, [at]);
  return null;
}
