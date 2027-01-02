// A size, drawn beside what it measures: a line with ticks, and its label. `reach` is how far off it is seen from.
import { Html, Line } from '@react-three/drei';
import { useRef } from 'react';
import { type Camera, Vector3 } from 'three';
import { useClear } from './useClear.ts';
import type { Ruler } from './view.ts';

const flat = (v: Vector3, camera: Camera, { width, height }: { width: number; height: number }) => {
  const q = v.clone().project(camera);
  return [((q.x + 1) / 2) * width, ((1 - q.y) / 2) * height];
};

export function Size({
  line: { a, b, from, mid = 0.5, to },
  ink,
  wall,
  close,
  reach,
  page,
  children,
}: {
  line: Ruler;
  ink: string;
  wall: string;
  close: boolean;
  reach: number;
  page: React.RefObject<HTMLElement>;
  children: React.ReactNode;
}) {
  const label = useRef<HTMLDivElement>(null);
  const clear = useClear();
  const along = b.clone().sub(a);
  const out =
    to ||
    (from && a.distanceTo(from[0]) > 0.01
      ? a.clone().sub(from[0]).normalize()
      : Math.abs(along.y) > Math.abs(along.x)
        ? new Vector3(1, 0, 0)
        : new Vector3(0, -1, 0));
  const tick = (to ? new Vector3(0, 1, 0) : out).clone().multiplyScalar(reach * 0.006);
  const ends = [a, b, ...[a, b].flatMap((v) => [v.clone().sub(tick), v.clone().add(tick)])];
  const lead = { depthTest: false, renderOrder: 3, segments: true } as const;
  // The label sits on the line, or beside it on the side away from the frame, and stays clear of the buttons.
  const place = (_: unknown, camera: Camera, page: { width: number; height: number }) => {
    const [p, q, o] = [a, b, a.clone().add(out.clone().multiplyScalar(reach * 0.05))].map((v) => flat(v, camera, page));
    const { offsetWidth: w = 0, offsetHeight: h = 0 } = label.current || {};
    const n = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1;
    const [x, y] = [(o[0] - p[0]) / n, (o[1] - p[1]) / n];
    const far = 9 + (Math.abs(x) * w + Math.abs(y) * h) / 2;
    const keep = (v: number, size: number, from: number, to: number) =>
      Math.min(to - size - 3, Math.max(from + 3, v - size / 2));
    const on = close && !to && Math.hypot(q[0] - p[0], q[1] - p[1]) > 1.4 * (Math.abs(y) * w + Math.abs(x) * h); // a long line has room for it
    const beside = on ? 0 : far;
    return [
      keep(p[0] + (q[0] - p[0]) * mid + x * beside, w, 0, page.width),
      keep(p[1] + (q[1] - p[1]) * mid + y * beside, h, clear[0], page.height - clear[1]),
    ];
  };
  return (
    <>
      {close && <Line points={ends} color={wall} lineWidth={6} {...lead} />}
      <Line points={ends} color={ink} lineWidth={2} {...lead} renderOrder={4} />
      {from && (
        <Line
          points={[a, from[0], b, from[1]]}
          color={ink}
          lineWidth={1}
          dashed
          dashSize={reach * 0.004}
          gapSize={reach * 0.004}
          {...lead}
        />
      )}
      <Html position={a} calculatePosition={place} portal={page} ref={label}>
        {children}
      </Html>
    </>
  );
}
