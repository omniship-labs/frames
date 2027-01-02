// The frame itself: its printed parts, and something to look at in it.
import { useFrame } from '@react-three/fiber';
import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import {
  BackSide,
  BoxGeometry,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  type Group,
  LatheGeometry,
  MathUtils,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { outlineOf } from '../shapes.ts';
import type { Info, Mesh, P3, Part, Result } from '../types.ts';
import { artwork, smooth } from './art.ts';
import { pose, type View } from './view.ts';

const TONES: Partial<Record<Part['kind'], number>> = {
  board: 0.92,
  clamp: 0.8,
  back: 0.86,
  spacer: 0.7,
  bar: 0.92,
  foot: 0.92,
  base: 0.92,
};
/** The color of a part: the mat and the inner box have their own. */
export const colorOf = (kind: Part['kind'], { recipe }: Info) =>
  kind === 'mat' || kind === 'tray' ? recipe.matColor : kind === 'ghost' ? '#c9c7c0' : recipe.frameColor;

/** What a part shows where it is cut through: the far side of its walls in one flat color, which looks solid. */
const Inside = ({ shape, color, tone = 1 }: { shape: BufferGeometry; color: string; tone?: number }) => (
  <mesh geometry={shape}>
    <meshBasicMaterial color={new Color(color).multiplyScalar(tone * 0.72)} side={BackSide} toneMapped={false} />
  </mesh>
);
/** One printed part, as it is built. */
export function Printed({
  mesh,
  kind,
  color,
  cut,
  ...rest
}: {
  mesh: Mesh;
  kind: Part['kind'];
  color: string;
  position?: P3;
  castShadow?: boolean;
  cut?: boolean;
}) {
  const shape = useMemo(() => smooth(mesh), [mesh]);
  useEffect(() => () => shape.dispose(), [shape]);
  // Walls seen edge-on would glint through what is in front of them, so all but the front parts sit back a little.
  return (
    <>
      <mesh geometry={shape} castShadow receiveShadow {...rest}>
        <meshStandardMaterial
          color={new Color(color).multiplyScalar(TONES[kind] || 1)}
          roughness={0.62}
          polygonOffset={!['frame', 'mat', 'tray'].includes(kind)}
          polygonOffsetFactor={2}
        />
      </mesh>
      {cut && <Inside shape={shape} color={color} tone={TONES[kind]} />}
    </>
  );
}

interface Motion {
  info: Info;
  view: View;
  now: { apart: number; open: number };
}
const Moving = createContext<Motion>(null!);
/** Holds something at its place in the frame, and moves it as the frame comes apart. */
function Place({
  kind,
  middle = new Vector3(),
  children,
}: {
  kind: Part['kind'] | 'art';
  middle?: Vector3;
  children: React.ReactNode;
}) {
  const { info, view, now } = useContext(Moving);
  const group = useRef<Group>(null);
  useFrame(() => {
    const { at, tip } = pose(kind, middle, info, now.apart, now.open);
    group.current!.position.set(...at);
    group.current!.rotation.x = tip;
    if (kind === 'foot' || kind === 'base') group.current!.visible = view !== 'back' || now.apart > 0.01;
  });
  return <group ref={group}>{children}</group>;
}

/** The picture, cloth or screen: the front of it, and how thick it is. */
function Picture({ info, x, y, i }: { info: Info; x: number; y: number; i: number }) {
  const { shape, holds, mat } = info.recipe;
  const { w, h } = info.picture;
  const z = info.picture.z + (mat ? 0.12 : 0);
  const thick = holds === 'stand' ? 1 : Math.max(0.3, info.recipe.thick - 0.1);
  const [front, block, art] = useMemo(() => {
    const line = outlineOf(shape, w, h);
    const cut = line && new Shape(line.poly(0, 160).map(([a, b]) => new Vector2(a, b)));
    const front = cut ? new ShapeGeometry(cut) : new PlaneGeometry(w, h);
    if (cut) {
      const { position: q, uv } = front.attributes;
      for (let k = 0; k < q.count; k++) uv.setXY(k, q.getX(k) / w + 0.5, q.getY(k) / h + 0.5);
    }
    return [
      front,
      cut
        ? new ExtrudeGeometry(cut, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2)
        : new BoxGeometry(w, h, thick),
      artwork(w, h, holds, i),
    ];
  }, [shape, w, h, thick, holds, i]);
  return (
    <group position={[-x, y, z]}>
      <mesh geometry={front} rotation-y={Math.PI} receiveShadow>
        <meshStandardMaterial map={art} roughness={0.8} />
      </mesh>
      <mesh geometry={block} position-z={0.25 + thick / 2}>
        <meshStandardMaterial color={holds === 'screen' ? '#2b2d2c' : '#efeae0'} roughness={0.62} />
      </mesh>
    </group>
  );
}

// --- what stands in a shadow box, at a size that fits it ----------------------------------
const Thing = ({
  color,
  children,
  ...at
}: {
  color: string;
  children?: React.ReactNode;
  position?: P3;
  'rotation-y'?: number;
  'rotation-z'?: number;
  'rotation-x'?: number;
  geometry?: LatheGeometry | CylinderGeometry;
}) => (
  <mesh castShadow receiveShadow {...at}>
    {children}
    <meshStandardMaterial color={color} roughness={0.55} />
  </mesh>
);
function Medal({ at: [x, y, top], h, color }: { at: P3; h: number; color: string }) {
  const r = Math.min(13, h * 0.12);
  const drop = Math.min(h * 0.42, 46);
  const low = y + 3 - drop - r * 0.8;
  return (
    <>
      <Thing color={color} position={[x, y + 3 - drop / 2, top + 4.6]}>
        <boxGeometry args={[r * 1.25, drop, 1]} />
      </Thing>
      {[[r, 2.6, '#d8ab3f'] as const, [r * 0.72, 3.4, '#c5952c'] as const].map(([r, thick, gold]) => (
        <Thing key={gold} color={gold} position={[x, low, top + 4.4]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[r, r, thick, 48]} />
        </Thing>
      ))}
    </>
  );
}
const Block = ({ at: [x, y, z], s, color, turn }: { at: P3; s: number; color: string; turn: number }) => (
  <Thing color={color} position={[x, y + s / 2, z]} rotation-y={turn}>
    <boxGeometry args={[s, s, s]} />
  </Thing>
);
/** A scallop shell: ribs in a fan. */
function Shell({ s, thick, z }: { s: number; thick: number; z: number }) {
  const n = 9;
  const low = -s * 0.52;
  const ribs = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const a = ((i - (n - 1) / 2) / n) * 2.3;
        const len = s * (0.9 - 0.13 * a * a);
        const r = len * 0.135;
        const arc = [1, 2, 3, 4, 5].map((k) => (k * Math.PI) / 10);
        return {
          a,
          rib: new LatheGeometry(
            [[0, 0], [r * 0.12, 0], [r, len], ...arc.map((t) => [r * Math.cos(t), len + r * Math.sin(t)])].map(
              ([x, y]) => new Vector2(x, y),
            ),
            24,
          ).scale(1, 1, thick / r),
        };
      }),
    [s, thick],
  );
  const foot = useMemo(
    () => new CylinderGeometry(s * 0.1, s * 0.2, s * 0.13, 4, 1).rotateY(Math.PI / 4).scale(1, 1, thick / (s * 0.2)),
    [s, thick],
  );
  return (
    <>
      {ribs.map(({ a, rib }, i) => (
        <Thing
          key={i}
          geometry={rib}
          color={i % 2 ? '#f0b49a' : '#f8dccb'}
          position={[0, low, z - thick * 0.75]}
          rotation-z={-a}
        />
      ))}
      <Thing geometry={foot} color="#eca98d" position={[0, low + s * 0.03, z - thick * 0.7]} />
    </>
  );
}
function Keepsakes({ info }: { info: Info }) {
  const { w, h, z } = info.picture;
  const { inside, shape } = info.recipe;
  const back = z + info.deep;
  if (inside === 'pegs')
    return info.pegs!.map((at, i) => (
      <Medal key={i} at={at} h={h} color={['#b8323f', '#2f5f9e', '#3e7d5a', '#7a4b94'][i % 4]} />
    ));
  if (inside !== 'shelf') {
    const s = Math.min(w, h) * 0.62;
    return <Shell s={s} thick={Math.min(info.deep * 0.4, s * 0.16)} z={back} />;
  }
  const s = Math.min(info.deep * 0.62, w * 0.16, h * 0.2);
  const line = outlineOf(shape, w, h);
  const floor = (x: number) => (line ? line.bot(Math.abs(x) + s * 0.7) : -h / 2);
  const low =
    shape === 'heart'
      ? []
      : ([
          [-0.24, '#d9566b', 0.2],
          [0.02, '#4f7fb5', -0.25],
          [0.27, '#e0a63a', 0.1],
        ] as const);
  const high = [
    [0.14, '#5f9a78', 0.2],
    [-0.16, '#d9566b', -0.2],
  ] as const;
  return [
    ...low.map((o) => [...o, floor(o[0] * w)] as const),
    ...high.map((o) => [...o, info.shelf! + 1.2] as const),
  ].map(([x, color, turn, y]) => <Block key={x} at={[x * w, y, back - s * 0.62]} s={s} color={color} turn={turn} />);
}

/** The whole frame, facing us. It opens, and comes apart, a little at a time. */
export function Frame({
  result: { info, parts },
  view,
  open,
  still,
}: {
  result: Result;
  view: View;
  open: boolean;
  still: boolean;
}) {
  const now = useRef({ apart: 0, open: 0 }).current;
  useFrame((_, dt) => {
    for (const [k, to] of [
      ['apart', view === 'apart' ? 1 : 0],
      ['open', open ? 1 : 0],
    ] as const)
      now[k] = still || Math.abs(to - now[k]) < 0.002 ? to : MathUtils.damp(now[k], to, 7.5, Math.min(dt, 0.1));
  });
  return (
    <Moving value={{ info, view, now }}>
      <group rotation-y={Math.PI} visible={view !== 'print'}>
        {/* Copies of a part, like the two feet, share an id. A key of their own lets the old ones leave. */}
        {parts.map(({ id, kind, mesh }, i) => (
          <Solid
            key={`${id}:${i}`}
            kind={kind}
            mesh={mesh}
            info={info}
            seam={view === 'front' && ['back', 'board', 'clamp', 'spacer'].includes(kind)}
          />
        ))}
        <Place kind="art">
          {info.recipe.holds === 'object' ? (
            <Keepsakes info={info} />
          ) : (
            info.picture.at.map(([x, y], i) => <Picture key={i} info={info} x={x} y={y} i={i} />)
          )}
        </Place>
      </group>
    </Moving>
  );
}
/** `seam`: seams behind the picture must not throw a shadow on it. */
function Solid({ kind, mesh, info, seam }: { kind: Part['kind']; mesh: Mesh; info: Info; seam: boolean }) {
  const cut = useContext(Moving).view === 'side';
  const middle = useMemo(() => {
    const lo = [1e9, 1e9];
    const hi = [-1e9, -1e9];
    mesh.pos.forEach((v, i) => {
      const k = i % 3;
      if (k < 2) {
        lo[k] = Math.min(lo[k], v);
        hi[k] = Math.max(hi[k], v);
      }
    });
    return new Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2);
  }, [mesh]);
  return (
    <Place kind={kind} middle={middle}>
      <Printed kind={kind} mesh={mesh} color={colorOf(kind, info)} castShadow={!seam} cut={cut} />
    </Place>
  );
}
