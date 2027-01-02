// How the frame looks.
import { useState } from 'react';
import { CARVINGS, DEFAULTS, EDGES, PROFILES, RIMS, SETS, STYLES } from '../../catalog.ts';
import type { Four } from '../../types.ts';
import { Choose, Looks, Picks, Slide, Sorted, wear } from '../fields.tsx';
import { CrestIcon, EdgeIcon, type Icon, OrnamentIcon, ProfileIcon, RimIcon, SideIcon } from '../icons.tsx';
import { useApp } from '../state.ts';
import { Line, lineOf } from './Line.tsx';
import { Own } from './Own.tsx';
import { Pattern } from './Pattern.tsx';
import { round, several } from '../words.ts';
import { carvingOf, MatColors, More, Note, Paints, styleOf } from './shared.tsx';

export function Styles() {
  const { recipe, change } = useApp();
  return (
    <>
      <h2>What style do you like?</h2>
      <p>A whole look in one tap. You can change any part of it next.</p>
      <Looks
        label="Style"
        of={STYLES}
        now={styleOf(recipe)}
        pick={(o) => change({ ...wear(o), corners: DEFAULTS.corners })}
      />
    </>
  );
}

const YOURS = { id: 'own', name: 'Your own' };
const MoldingIcon: Icon = ({ id }) => {
  const { recipe } = useApp();
  return <ProfileIcon id={id} line={recipe.line.length ? recipe.line : lineOf(recipe)} soft={recipe.soft} />;
};
export const Molding = () => {
  const { recipe, change, result, all } = useApp();
  return (
  <>
    <h2>What shape is the molding?</h2>
    <Choose
      k="profile"
      label="Molding"
      of={all || recipe.profile === 'own' ? [...PROFILES, YOURS] : PROFILES}
      Icon={MoldingIcon}
      pick={(profile) => change({ profile, ...(profile === 'own' && !recipe.line.length && { line: lineOf(recipe) }) })}
    />
    {recipe.profile === 'own' && <Line />}
    <Slide k="rail" name="Width" />
    <More>
      <Slide k="relief" name="Depth of the shape and carving" by={0.5} />
    </More>
    <p className="note" style={{ marginTop: 10 }}>
      {result?.info.notes.join(' ')}
    </p>
  </>
  );
};

export function Finish() {
  const {
    recipe: { frameColor, skin, edge: now },
    change,
    all,
  } = useApp();
  const [adding, setAdding] = useState(false);
  // A wood brings its own color, unless someone has picked one.
  const pick = (edge: string) => {
    setAdding(edge === 'own');
    if (edge === 'own') {
      if (skin) change({ edge });
      return;
    }
    const plain = frameColor === DEFAULTS.frameColor || EDGES.some((x) => x.color === frameColor);
    change({ edge, ...(plain ? { frameColor: EDGES.find((x) => x.id === edge)?.color || DEFAULTS.frameColor } : {}) });
  };
  return (
    <>
      <h2>What finish?</h2>
      <p>Grain is cut in and rows stand out, so you can see and feel them in the print.</p>
      <Picks
        className="tiles"
        label="Finish"
        of={all || adding || now === 'own' ? [...EDGES, YOURS] : EDGES}
        Icon={EdgeIcon}
        now={adding ? 'own' : now}
        pick={pick}
      />
      {(adding || now === 'own') && <Pattern />}
      <Paints />
    </>
  );
}

const CORNERS = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
function Corners() {
  const {
    recipe: { ornaments },
    change,
  } = useApp();
  const [spot, setSpot] = useState<number | 'all'>('all');
  const now = spot !== 'all' ? ornaments[spot] : ornaments.every((x) => x === ornaments[0]) ? ornaments[0] : undefined;
  return (
    <>
      <Sorted of={CARVINGS.corner} now={now}>
        {(list) => (
          <Picks
            className="tiles"
            label="Corner carving"
            of={list}
            Icon={OrnamentIcon}
            now={now}
            pick={(id) =>
              change({ ornaments: ornaments.map((x, i) => (spot === 'all' || spot === i ? id : x)) as Four<string> })
            }
          />
        )}
      </Sorted>
      <h3>Which corners?</h3>
      <div className="row">
        <button type="button" aria-pressed={spot === 'all'} onClick={() => setSpot('all')}>
          All four
        </button>
        <Picks
          className="corners"
          label="One corner"
          of={[0, 1, 3, 2].map((id) => ({ id, name: CORNERS[id] }))}
          now={spot}
          pick={setSpot}
        />
      </div>
    </>
  );
}
const Sort = ({
  k,
  label,
  of,
  Icon,
}: {
  k: 'crest' | 'sides';
  label: string;
  of: typeof CARVINGS.top;
  Icon: Icon;
}) => (
  <Sorted of={of} now={useApp().recipe[k]}>
    {(list) => <Choose k={k} label={label} of={list} Icon={Icon} />}
  </Sorted>
);

export function Carving() {
  const { recipe: r, change, all } = useApp();
  const [part, setPart] = useState(r.imports.length ? 'own' : 'set');
  const own: [string, () => React.ReactNode] = ['Your own', () => <Own />];
  const parts: Record<string, [string, () => React.ReactNode]> = {
    set: [
      'Set',
      () => (
        <Looks
          label="Set of carving"
          of={SETS}
          now={carvingOf(r)}
          base={{ profile: r.profile, edge: r.edge, rail: r.rail, frameColor: r.frameColor, mat: r.mat }}
          pick={(o) => change(wear(o))}
        />
      ),
    ],
    ...(all && {
    crest: ['Top', () => <Sort k="crest" label="Top" of={CARVINGS.top} Icon={CrestIcon} />],
    ...(r.shape === 'hexagon'
      ? {}
      : { sides: ['Sides', () => <Sort k="sides" label="Sides" of={CARVINGS.side} Icon={SideIcon} />] }),
    ...(round(r) ? {} : { ornaments: ['Corners', () => <Corners />] }),
    rim: [
      'Edge',
      () => (
        <>
          <Choose k="rim" label="Edge" of={RIMS} Icon={RimIcon} />
          <Note>A carved edge reaches past the frame all the way round, so the frame gets a little bigger.</Note>
        </>
      ),
    ],
    }),
    own,
  };
  if (r.shape === 'heart')
    return (
      <>
        <h2>Any carving?</h2>
        <Own />
      </>
    );
  const now = parts[part] ? part : 'set';
  return (
    <>
      <h2>Any carving?</h2>
      <p>It stands out from the frame and prints with it. Take a set{all && ', pick each part'} or add your own.</p>
      <Picks
        className="row fit"
        label="Which carving"
        of={Object.entries(parts).map(([id, [name]]) => ({ id, name }))}
        now={now}
        pick={setPart}
      />
      <div key={now}>{parts[now][1]()}</div>
    </>
  );
}

export function Mat() {
  const { recipe: r, unit } = useApp();
  const many = several(r);
  const what = r.holds === 'cloth' ? 'cloth' : 'picture';
  return (
    <>
      <h2>{many ? 'How wide is the mat?' : `A mat around the ${what}?`}</h2>
      <p>
        A flat border between the {many ? 'pictures' : what} and the frame. It prints as its own thin part, so it can be
        another color. The frame grows to fit it.
      </p>
      <Choose
        k="mat"
        label="Mat width"
        className="row"
        of={[
          ...(many ? [] : [{ id: 0, name: 'None' }]),
          ...[0.75, 1, 1.5, 2].map((v) => ({
            id: Math.round(v * 2540) / 100,
            name: unit === 'in' ? `${v} in` : `${Math.round(v * 25.4)} mm`,
          })),
        ]}
      />
      {r.mat > 0 && (
        <>
          <Slide k="mat" name={many ? 'Width around the outside' : 'Width you see'} />
          {many && <Slide k="between" name="Space between the pictures" />}
          <MatColors title="Mat color in the preview" />
        </>
      )}
    </>
  );
}
