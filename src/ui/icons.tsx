// Small flat drawings for the choices, drawn from the same shapes that get carved, so a tile always matches the frame.
import { memo } from 'react';
import { cells, DEFAULTS, EDGES } from '../catalog.ts';
import { grain, grained } from '../grain.ts';
import { moulding } from '../mouldings.ts';
import {
  carving,
  circle,
  edgeArt,
  moved,
  outline,
  placeArt,
  rect,
  remap,
} from '../ornaments.ts';
import { place } from '../place.ts';
import { outlineOf } from '../shapes.ts';
import type { Mark, P2, Recipe } from '../types.ts';

export type Icon = React.ComponentType<{ id: string }>;
const Art = ({ box = '0 0 56 46', children }: { box?: string; children?: React.ReactNode }) => (
  <svg viewBox={box} aria-hidden="true">
    {children}
  </svg>
);
const draw = (q: readonly (readonly [number, number, ...number[]])[]) =>
  `M${q.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
const open = (q: readonly (readonly [number, number, ...number[]])[]) => draw(q).slice(0, -1);
const CUT = { fill: 'var(--panel)', stroke: 'none' };
const ROW = [4, 12, 20, 28, 36, 44, 52];
const line = (stroke: string, strokeWidth: number) => ({ fill: 'none', stroke, strokeWidth });

// --- carving ------------------------------------------------------------------------------
const Carved = ({
  list = [],
  box,
  up = false,
  children,
}: {
  list?: Mark[];
  box: string;
  up?: boolean;
  children?: React.ReactNode;
}) => (
  <Art box={box}>
    <g transform={`scale(1 ${up ? -1 : 1})`}>
      {children}
      {[0, 1, 2]
        .flatMap((k) => list.filter((e) => (e.on || 0) === k))
        .map((e, i) => (
          <g key={i}>
            <path d={draw(outline(e))} />
            {e.bite && <path d={draw(e.bite)} style={CUT} />}
          </g>
        ))}
    </g>
  </Art>
);
export const OrnamentIcon: Icon = ({ id }) => <Carved list={carving('corner', id)} box="-14 -14 66 62" />;
export const CrestIcon: Icon = ({ id }) => <Carved list={carving('top', id)} box="-44 -28 88 46" up />;
export const SideIcon: Icon = ({ id }) => (
  <Carved list={carving('side', id)?.map((e) => remap(e, ([x, y]) => [y, x]))} box="-14 -31 34 62" />
);
/** A piece of the edge: a flower with a scroll on either side, over the rail. */
export const RimIcon: Icon = ({ id }) =>
  id === 'none' ? (
    <Art box="0 0 56 40">
      <path d="M0 14H56V34H0Z" />
    </Art>
  ) : (
    <Carved list={edgeArt(id, { OX: 57.4, OY: 99, s: 1 }).find((g) => g.where === 'top')?.list} box="-50 -19 100 34" up>
      <path d="M-60 1H60V22H-60Z" />
    </Carved>
  );

// --- the rail and its finish ------------------------------------------------------------------
/** The rail seen from its end: outside edge on the left, picture on the right. */
export const ProfileIcon = ({ id, line = [], soft = false }: { id: string; line?: P2[]; soft?: boolean }) => (
  <Art box="0 0 56 40">
    <path
      d={draw([
        ...moulding(id, 44, 5.4, { line, soft }).map(([u, z]): P2 => [6 + u, 8 + z * 1.15]),
        [50, 34],
        [6, 34],
      ])}
    />
  </Art>
);
const Rail = ({ d, children }: { d: string; children?: React.ReactNode }) => (
  <Art box="0 0 56 40">
    <path d={d} />
    {children}
  </Art>
);
const Twist = ({ y, rx, ry }: { y: number; rx: number; ry: number }) =>
  ROW.map((x) => <ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(-48 ${x} ${y})`} />);
const Dots = ({ y, r, at = ROW }: { y: number; r: number; at?: number[] }) =>
  at.map((x) => <circle key={x} cx={x} cy={y} r={r} />);
const EDGE: Record<string, React.ReactNode> = {
  none: <Rail d="M0 10H56V30H0Z" />,
  own: <Rail d="M0 10H56V30H0ZM24 18.5V21.5H26.5V24H29.5V21.5H32V18.5H29.5V16H26.5V18.5Z" />,
  line: <Rail d="M0 10H56V13H0ZM0 15H56V25H0ZM0 27H56V30H0Z" />,
  ridge: (
    <Rail d="M0 10H56V30H0Z">
      {ROW.map((x) => (
        <rect key={x} x={x - 2} y="14" width="4" height="12" rx="2" style={CUT} />
      ))}
    </Rail>
  ),
  pearl: (
    <Rail d="M0 8H56V20H0Z">
      <Dots y={26.5} r={3.7} />
    </Rail>
  ),
  rope: (
    <Rail d="M0 8H56V20H0Z">
      <Twist y={26.5} rx={6} ry={2.7} />
    </Rail>
  ),
  egg: (
    <Rail d="M0 6H56V13H0Z">
      {[5, 20.3, 35.7, 51].map((x, i) => (
        <g key={x}>
          <ellipse cx={x} cy="24" rx="4.4" ry="8" />
          {i < 3 && <path d={`M${x + 5.9} 16h3.6l-1.8 16Z`} />}
        </g>
      ))}
    </Rail>
  ),
  scroll: (
    <Art box="0 0 56 40">
      <path d="M0 20C5 6 9 6 14 20S23 34 28 20S37 6 42 20S51 34 56 20" style={line('var(--soft)', 3)} />
      <Dots y={19} r={3} at={[7, 35]} />
      <Dots y={21} r={3} at={[21, 49]} />
    </Art>
  ),
  duo: (
    <Rail d="M0 15H56V24H0Z">
      <Twist y={9.5} rx={5.4} ry={2.5} />
      <Dots y={30} r={3.5} />
    </Rail>
  ),
  vine: (
    <Rail d="M0 3H56V7H0ZM0 25H56V29H0Z">
      <path
        d="M1 23C3 9 13 9 14 16S6 21 8 16M15 9C17 23 27 23 28 16S20 11 22 16M29 23C31 9 41 9 42 16S34 21 36 16M43 9C45 23 55 23 56 16S48 11 50 16"
        style={line('var(--soft)', 2.6)}
      />
      <Dots y={34.6} r={3} />
    </Rail>
  ),
  leaf: (
    <Rail d="M0 8H56V16H0Z">
      {[5, 14.2, 23.4, 32.6, 41.8, 51].map((x) => (
        <path key={x} d={`M${x} 32L${x + 3.6} 25L${x + 3.6} 18H${x - 3.6}L${x - 3.6} 25Z`} />
      ))}
    </Rail>
  ),
};
const Grain = memo(({ id }: { id: string }) => (
  <Art box="-28 -20 56 40">
    <path d="M-28 -11H28V11H-28Z" />
    {grain(id, 54, 9.4, 3).map((l, i) => (
      <path key={i} d={open(l)} style={line('var(--panel)', l[1][2] * 2)} />
    ))}
  </Art>
));
export const EdgeIcon: Icon = ({ id }) => (grained(id) ? <Grain id={id} /> : EDGE[id] || <Art />);

// --- the shape, and how many pictures ------------------------------------------------------------
const SHAPE: Record<string, string> = {
  rect: 'M14 2H42V38H14ZM19 7H37V33H19Z',
  oval: 'M28 1A14 19 0 0 1 28 39A14 19 0 0 1 28 1ZM28 6A9 14 0 0 0 28 34A9 14 0 0 0 28 6Z',
  circle: 'M28 2A18 18 0 0 1 28 38A18 18 0 0 1 28 2ZM28 7A13 13 0 0 0 28 33A13 13 0 0 0 28 7Z',
  arch: 'M14 39V15A14 14 0 0 1 42 15V39ZM19 34H37V15A9 9 0 0 0 19 15Z',
  hexagon: 'M7 20L17.5 2H38.5L49 20L38.5 38H17.5ZM12.8 20L20.4 33H35.6L43.2 20L35.6 7H20.4Z',
  heart:
    'M28 39L10.6 21.6A10.6 10.6 0 0 1 28 7A10.6 10.6 0 0 1 45.4 21.6ZM28 32L41.9 18.1A5.6 5.6 0 0 0 33.6 10.6L28 14L22.4 10.6A5.6 5.6 0 0 0 14.1 18.1Z',
};
export const ShapeIcon: Icon = ({ id }) => (
  <Art box="0 0 56 40">
    <path fillRule="evenodd" d={SHAPE[id]} />
  </Art>
);
export const ManyIcon: Icon = ({ id }) => {
  const { cols, rows } = cells({ ...DEFAULTS, many: id as Recipe['many'] });
  const s = Math.min(9, 40 / (cols * 1.25 + 0.4), 34 / (rows * 1.6 + 0.4));
  const g = s * 0.35;
  const W = cols * s + (cols + 1) * g + 4;
  const H = rows * s * 1.3 + (rows + 1) * g + 4;
  return (
    <Art box="0 0 56 40">
      <rect x={28 - W / 2} y={20 - H / 2} width={W} height={H} />
      {Array.from({ length: cols * rows }, (_, i) => (
        <rect
          key={i}
          x={30 - W / 2 + g + (i % cols) * (s + g)}
          y={22 - H / 2 + g + Math.floor(i / cols) * (s * 1.3 + g)}
          width={s}
          height={s * 1.3}
          style={CUT}
        />
      ))}
    </Art>
  );
};

// --- hanging, standing and holding ------------------------------------------------------------------
const HOOK: Record<string, [string, React.ReactNode?]> = {
  // holes in the back of the top edge
  keyhole: ['M25.6 10.4a2.4 2.4 0 0 1 4.8 0v3a4 4 0 1 1-4.8 0Z'],
  sawtooth: ['M16 20V12l3-3 3 3 3-3 3 3 3-3 3 3 3-3 3 3v8Z'],
  strips: ['M3.6 14h6.8v1.6H3.6ZM3.6 34h6.8v1.6H3.6ZM45.6 14h6.8v1.6h-6.8ZM45.6 34h6.8v1.6h-6.8Z'],
  cord: [
    'M12 12h4v6h-4ZM18 12h4v6h-4ZM34 12h4v6h-4ZM40 12h4v6h-4Z',
    <path d="M17 15L28 1L39 15" style={line('currentColor', 1.8)} />,
  ],
  bar: ['M13 9H43V20H13Z', <path d="M15 11H41L39.5 17.5H16.5Z" />],
};
export const HookIcon: Icon = ({ id }) => (
  <Art>
    <path fillRule="evenodd" d={`M2 6H54V44H44V24H12V44H2Z${HOOK[id][0]}`} />
    {HOOK[id][1]}
  </Art>
);
const INSIDE: Record<string, string> = {
  plain: '',
  holes: [17, 24.5, 32, 39.5]
    .flatMap((x) => [14, 23, 32].map((y) => `M${x - 1.6} ${y}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0Z`))
    .join(''),
  pegs: 'M17 12h4v8h2.5v0a4.5 4.5 0 1 1-9 0v0H17ZM35 12h4v8h2.5v0a4.5 4.5 0 1 1-9 0v0H35Z',
  shelf: 'M11 23H45V26H11ZM16 14h9v9h-9ZM30 30h9v9h-9Z',
};
export const InsideIcon: Icon = ({ id }) => (
  <Art>
    <path fillRule="evenodd" d={`M7 3H49V43H7ZM11 7V39H45V7Z${INSIDE[id]}`} />
  </Art>
);
const LIP = 'M8 41V38L10.6 31.5H13L12.2 36L19.6 37.6';
const FOOT: Record<string, string> = {
  // each from the side, holding a frame
  wedge: `${LIP}L23.4 16H26L46 38.5V41Z`,
  step: 'M5 41V38H9L10.6 31.5H13L12.2 36L19.6 37.6L23.4 16H26.5V22H33V28H39.5V34H46V41Z',
  block: 'M5 41V35L9.5 29.5H13.2L12.2 36L19.6 37.6L21.8 26H28L35 33V41Z',
  open: `${LIP}L23.4 16H26L46 38.5V41ZM25.2 22.5L23 36.5H38Z`,
  easel: `${LIP}L25.4 5H28L46 38.5V41ZM27 11L25.2 21.5H32.6ZM24.6 25L22.6 37.4H41.2L34.4 25Z`,
  scroll:
    'M10 41A5.4 5.4 0 1 1 10.6 32L11 31.5H13L12.2 36L19.6 37.6L23 17.5A2.6 2.6 0 1 1 26.5 18.5C27 30 31 36.5 37.5 38A5.6 5.6 0 1 1 43 41ZM10 36.8a1.2 1.2 0 1 0-1.6-1.4M43 36.8a1.4 1.4 0 1 0-1.8-1.6',
};
export const FootIcon: Icon = ({ id }) => (
  <Art>
    <path fillRule={id === 'scroll' ? 'nonzero' : 'evenodd'} d={FOOT[id]} />
    <path d="M14.4 35.5L21 3.5l3.6.8L18 36.2Z" opacity=".45" />
  </Art>
);

// --- a whole frame ------------------------------------------------------------------------------------
/** A hint of the finish: beads as dots, grain as broken lines, a moulded rail as a plain line. Each is [how far in, width, dashes, round]. */
const HINT: Record<string, [number, number, string?, boolean?][]> = {
  pearl: [[17, 3, '0 4.4', true]],
  duo: [
    [17, 3, '0 4.4', true],
    [3, 2.4, '3.4 1.6'],
  ],
  rope: [[17, 3, '3.4 1.6']],
  leaf: [[14, 4, '2 3.2']],
  egg: [[12, 6, '0 9', true]],
  scroll: [[11, 3, '6 3']],
  key: [[10, 6, '5 3']],
  vine: [
    [17.4, 2.6, '0 3.8', true],
    [4.4, 0.8],
    [8, 4.4, '4.4 1.8'],
    [12, 0.8],
  ],
  grain: [
    [5, 1.4, '21 4 9 3'],
    [10, 1.4, '13 5 30 3'],
    [15, 1.4, '26 3 8 5'],
  ],
  plain: [],
  shaped: [
    [6, 1.4],
    [16, 2],
  ],
};
/** A flat picture of a whole frame, for lists. */
export const FramePicture = memo(({ recipe: r }: { recipe: Recipe }) => {
  const k = 20 / r.rail;
  const m = r.mat ? r.mat + r.cover - 1.8 : 0;
  const set = cells(r);
  const w = (set.w + 2 * m) * k;
  const h = (set.h + 2 * m) * k;
  const c = r.cover * k;
  const W = w / 2 - c + 20;
  const H = h / 2 - c + 20;
  const s = Math.min(1, (W - 2) / 78, (H - 2) / 78);
  const f = outlineOf(r.shape, set.w * k, set.h * k, m * k);
  const round = !!f && r.shape !== 'hexagon';
  const ring = (g: number, a = 0, b = 0): P2[] => (f ? f.poly(g, 128) : rect(-a, -b, a, b));
  const ext = f ? f.ext(20 - c) : { x: W, t: H, b: H };
  const straight = r.shape === 'arch' ? (f!.spring! + ext.b) / 2 : 0;
  const body = [ring(20 - c, W, H)];
  const bites: P2[][] = [];
  if (!f)
    r.corners.forEach((n, i) => {
      const x = [-1, 1, 1, -1][i];
      const y = [1, 1, -1, -1][i];
      const [a, b]: P2 = [x * (W - 10), y * (H - 10)];
      const [p, q]: P2 = [x * W, y * H];
      if (n === 'block') body.push(rect(a - 14, b - 14, a + 14, b + 14));
      if (n === 'disc') body.push(circle(a, b, 15));
      if (n === 'diamond')
        body.push([
          [a + 15, b],
          [a, b + 15],
          [a - 15, b],
          [a, b - 15],
        ]);
      if (n === 'clover')
        body.push(
          circle(a + x * 7, b + y * 7, 7.5),
          circle(a + x * 7, b - y * 5, 7.5),
          circle(a - x * 5, b + y * 7, 7.5),
        );
      if (n === 'scoop') bites.push(circle(p, q, 11));
      if (n === 'round' || n === 'cut')
        bites.push([
          [p + x, q + y],
          [p - x * 11, q + y],
          [p + x, q - y * 11],
        ]);
      if (n === 'deco') bites.push(rect(p - 9, q - 9, p + 9, q + 9));
    });
  const none = ['heart', 'hexagon'].includes(r.shape);
  const carving = [
    ...placeArt({
      corners: f ? ['none', 'none', 'none', 'none'] : r.ornaments,
      crest: r.shape === 'heart' ? 'none' : r.crest,
      sides: none ? 'none' : r.sides,
      OX: ext.x,
      OY: ext.t,
      mid: 10,
      s: straight ? Math.min(s, 0.7) : s,
      round,
      bow: f?.bow,
      sideY: straight ? f!.spring! - straight : 0,
    }),
    ...(r.rim === 'none' ? [] : edgeArt(r.rim, { OX: ext.x, OY: ext.t, s: Math.min(0.62, s), f, G: 20 - c })),
  ].flatMap((g) => g.list.map((e) => outline(e).map((q) => moved(g.move, q))));
  for (const o of place(r.imports, { f, G: 20 - c, OX: ext.x, OY: ext.t, rail: 20, k }))
    carving.push(...o.rings.map((q) => q.map((v) => moved(o.move, v))));
  const hint =
    HINT[r.edge] ||
    HINT[
      EDGES.find((o) => o.id === r.edge)?.wood
        ? 'grain'
        : ['flat', 'bevel'].includes(r.profile)
          ? 'plain'
          : 'shaped'
    ];
  const windows = f
    ? [ring(-(m + 1.8) * k)]
    : set.at.map(([x, y]) =>
        rect((x - r.w / 2 + 1.8) * k, (y - r.h / 2 + 1.8) * k, (x + r.w / 2 - 1.8) * k, (y + r.h / 2 - 1.8) * k),
      );
  return (
    <Art box={`${-ext.x - 9} ${-H - 24} ${2 * ext.x + 18} ${H + ext.b + 32}`}>
      <g transform="scale(1 -1)">
        <g fill={r.frameColor}>
          {body.map((q, i) => (
            <path key={i} d={draw(q)} />
          ))}
        </g>
        <path d={bites.map(draw).join('')} style={{ fill: 'var(--backdrop)' }} />
        {hint.map(([q, wide, dash, dots]) => (
          <path
            key={q}
            d={draw(ring(20 - c - q, W - q, H - q))}
            style={{
              ...line('#000', wide),
              strokeOpacity: 0.34,
              strokeDasharray: dash,
              strokeLinecap: dots ? 'round' : 'butt',
            }}
          />
        ))}
        <path d={draw(ring(-c, w / 2 - c, h / 2 - c))} fill={m ? r.matColor : '#8fb9c6'} />
        {m > 0 && <path d={windows.map(draw).join('')} fill="#8fb9c6" />}
        <g fill={r.frameColor} stroke="#0006" strokeWidth=".9">
          {carving.map((q, i) => (
            <path key={i} d={draw(q)} />
          ))}
        </g>
      </g>
    </Art>
  );
});
