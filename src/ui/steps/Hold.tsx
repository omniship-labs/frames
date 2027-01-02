// How the frame holds things, stands and hangs.
import { curved, feetFor, hooksFor, INSIDES, STANDS, turns } from '../../catalog.ts';
import { Check, Choose, Slide } from '../fields.tsx';
import { FootIcon, HookIcon, InsideIcon } from '../icons.tsx';
import { useApp } from '../state.ts';
import { n1, several } from '../words.ts';
import { MatColors, More, Note, Paints, Pane } from './shared.tsx';

function Stands() {
  const {
    recipe: { shape, foot },
    view,
    see,
  } = useApp();
  const { change } = useApp();
  const bent = curved(shape);
  return (
    <>
      <Choose
        k="foot"
        label="Stand"
        of={feetFor(shape)}
        Icon={FootIcon}
        pick={(id) => {
          if (view.side === 'back') see('front');
          change({ foot: id });
        }}
      />
      <Note>
        {bent
          ? 'One wide stand with the curve of your frame. It holds'
          : foot === 'block'
            ? 'One long block with a slot. It holds'
            : foot === 'easel'
              ? 'Two tall supports, for a big or heavy frame. They hold'
              : 'Two feet. They hold'}{' '}
        the frame at a slight tilt on a shelf or desk.
      </Note>
    </>
  );
}

export const Inside = () => (
  <>
    <h2>What should hold it?</h2>
    <Choose k="inside" label="What holds things" of={INSIDES} Icon={InsideIcon} />
    <Note>
      {
        {
          plain: 'An open box. Things stand on its floor, or stick to its back with putty.',
          holes: 'Small holes all over the back, to tie things down with thread.',
          pegs: 'A row of pegs for medals, keys or anything on a ribbon.',
          shelf: 'A shelf across the middle, for small things that stand.',
        }[useApp().recipe.inside]
      }
    </Note>
    <Pane title="Clear sheet in front" />
    <MatColors title="Color inside, in the preview" />
  </>
);

export function Back() {
  const { recipe: r } = useApp();
  const covers = (what: string) => (
    <More>
      <Slide k="cover" name={`${r.mat ? 'Mat' : what} edge the frame covers`} by={0.5} />
    </More>
  );
  return (
    <>
      <h2>
        {r.holds === 'screen'
          ? 'How much room behind the screen?'
          : r.holds === 'cloth'
            ? 'How should the back be?'
            : 'What goes behind the front?'}
      </h2>
      <p>
        The back tucks in at the top and clicks shut at the bottom. A fingertip opens it. Try <b>Open</b> on the
        preview.
      </p>
      {r.holds === 'screen' ? (
        <>
          <Slide k="room" name="Room for the board and battery" />
          <Check k="cable" name="Slot for a charging cable at the bottom" />
        </>
      ) : r.holds === 'cloth' ? (
        <>
          <p>
            The cloth is pulled over a printed board and clamped behind it, with no glue and no staples. Nothing presses
            on the front, so stitches keep their shape. See it in <b>Parts</b>.
          </p>
          {covers('Cloth')}
        </>
      ) : (
        <>
          <Pane title={`Clear sheet in front${r.mat ? '' : ' of the picture'}`} />
          <Slide k="thick" name={several(r) ? 'Thickness of the pictures' : 'Thickness of the picture'} by={0.1} />
          {covers('Picture')}
        </>
      )}
      <More>
        <Slide k="extra" name="Make the frame deeper" />
      </More>
      <Check k="light" name="Holes in the back, to use less plastic" />
    </>
  );
}

export function Hang() {
  const { recipe: r, result, unit, view, see, change } = useApp();
  const { apart = 0, hook } = result?.info || {};
  const two = apart > 0 && hook === r.hook;
  const at = `${unit === 'in' ? `${n1(apart / 25.4)} in` : `${Math.round(apart)} mm`} apart`;
  return (
    <>
      <h2>Hang it or lean it?</h2>
      <Choose k="stand" label="Hang or lean" of={STANDS} />
      {r.stand !== 'lean' && (
        <>
          <h3>How should it hang?</h3>
          <Choose
            k="hook"
            label="How it hangs"
            of={hooksFor(r.shape)}
            Icon={HookIcon}
            pick={(id) => {
              if (view.side === 'front') see('back');
              change({ hook: id });
            }}
          />
          <Note>
            {
              {
                keyhole: `The frame drops onto ${two ? `two screws, ${at}` : 'one screw'}. Standard keyholes, for #6 or #8 screws.`,
                sawtooth: `Hangs on ${two ? `two nails, ${at}` : 'one nail'}. Slide it along the teeth until it's level.`,
                cord: 'Two printed bars to tie a cord or ribbon to, for a hook or a pin.',
                strips:
                  'No holes in the wall. Lines on the back show where removable strips go. Best for small, light frames.',
                bar: `${two ? 'Two printed bars screw' : 'A printed bar screws'} to the wall and the frame drops on. Best for big or heavy frames.`,
              }[r.hook]
            }
          </Note>
          {turns(r.shape, r.hook) && <Check k="turn" name="Hang it upright or sideways" />}
          {r.hook !== 'strips' && <Check k="tape" name="Room for sticky strips too" />}
        </>
      )}
      {r.stand !== 'hang' && (
        <>
          <h3>Which stand?</h3>
          <Stands />
        </>
      )}
    </>
  );
}

export const Stand = () => (
  <>
    <h2>Which stand do you like?</h2>
    <Stands />
    <Paints />
  </>
);
