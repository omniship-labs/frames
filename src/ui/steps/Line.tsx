// A molding of someone's own, drawn by moving its points.
import { useRef, useState } from 'react';
import { cleanLine, PROFILES } from '../../catalog.ts';
import { fewer, moulding } from '../../mouldings.ts';
import type { P2, Recipe } from '../../types.ts';
import { useApp } from '../state.ts';
import { FileButton } from '../FileButton.tsx';
import { More } from './shared.tsx';

const [W, H, TOP, SIDE] = [300, 90, 24, 20]; // the drawing: how wide and deep the line is, and the room round it
const MOST = 30;

/** The molding the frame has now, as a few points to start from. */
export function lineOf(r: Recipe) {
  const all = PROFILES.find((o) => o.id === r.profile)?.line || PROFILES[0].line;
  return cleanLine(fewer(all, 0.05));
}

export function Line() {
  const { recipe, change } = useApp();
  const [line, setLine] = useState<P2[] | null>(null); // while a point is being moved
  const [at, setAt] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const q = line || recipe.line;
  const place = (e: React.PointerEvent | React.MouseEvent): P2 => {
    const b = svg.current!.getBoundingClientRect();
    const k = (W + 2 * SIDE) / b.width;
    return [((e.clientX - b.left) * k - SIDE) / W, Math.min(1, Math.max(0, ((e.clientY - b.top) * k - TOP) / H))];
  };
  /** Point i moved to [t, v]: the ends stay at the edges, and none passes its neighbour. */
  const moved = (list: P2[], i: number, [t, v]: P2) =>
    list.map((o, k): P2 => {
      if (k !== i) return o;
      const end = i === 0 || i === list.length - 1;
      return [end ? o[0] : Math.min(list[i + 1][0] - 0.01, Math.max(list[i - 1][0] + 0.01, t)), v];
    });
  const keep = (list: P2[]) => change({ line: list });
  const add = (p: P2) => {
    const i = q.findIndex(([t]) => t > p[0]);
    if (i < 1 || q.length >= MOST || p[0] - q[i - 1][0] < 0.015 || q[i][0] - p[0] < 0.015) return;
    setAt(i);
    keep([...q.slice(0, i), p, ...q.slice(i)]);
  };
  const shape = moulding('own', W, 4, { line: q, soft: recipe.soft });
  const deep = Math.max(...shape.map((o) => o[1]));
  const low = Math.min(...q.map((o) => o[1]));
  const span = Math.max(...q.map((o) => o[1])) - low;
  const path = shape.map(([u, z]) => `${SIDE + u} ${TOP + (low + (deep ? (z / deep) * span : 0)) * H}`).join('L');
  const inner = at !== null && at > 0 && at < q.length - 1;
  return (
    <>
      <h3>Draw your molding</h3>
      <p className="note">Drag the points. Tap the shape to add one. Or use an STL or OBJ of a length of molding.</p>
      <svg
        ref={svg}
        className="line"
        viewBox={`0 0 ${W + 2 * SIDE} ${H + 2 * TOP + 24}`}
        role="group"
        aria-label="Your molding, seen from its end"
        onClick={(e) => e.target === e.currentTarget.firstChild && add(place(e))}
      >
        <path d={`M${SIDE} ${TOP + H + 22}L${path}L${SIDE + W} ${TOP + H + 22}Z`} />
        {q.map(([t, v], i) => (
          <g
            key={i}
            tabIndex={0}
            role="button"
            aria-label={`Point ${i + 1} of ${q.length}. Move it with the arrow keys`}
            aria-pressed={i === at}
            transform={`translate(${SIDE + t * W} ${TOP + v * H})`}
            onFocus={() => setAt(i)}
            onKeyDown={(e) => {
              const by = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key];
              if (!by) return;
              e.preventDefault();
              keep(moved(q, i, [t + by[0], Math.min(1, Math.max(0, v + by[1]))]));
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setAt(i);
              setLine(q);
            }}
            onPointerMove={(e) => line && i === at && setLine(moved(line, i, place(e)))}
            onPointerUp={() => {
              if (line) keep(line);
              setLine(null);
            }}
            onPointerCancel={() => setLine(null)}
          >
            <circle r="16" />
            <circle r="6" />
          </g>
        ))}
      </svg>
      <p className="note ends">
        <span>Outside edge</span>
        <span>Picture</span>
      </p>
      <div className="row">
        <button
          type="button"
          disabled={!inner}
          onClick={() => {
            keep(q.filter((_, i) => i !== at));
            setAt(null);
          }}
        >
          Remove point
        </button>
      </div>
      <FileButton
        name="Take it from a file"
        read={async (file, engine) => change({ line: await engine.molding(await file.arrayBuffer()), soft: false })}
      />
      <More>
      <label className="check">
        <input type="checkbox" checked={recipe.soft} onChange={(e) => change({ soft: e.target.checked })} />
        Soft curves
      </label>
        <button type="button" onClick={() => keep(q.map(([t, v]): P2 => [Math.round((1 - t) * 1000) / 1000, v]).reverse())}>
          Swap sides
        </button>
      </More>
    </>
  );
}
