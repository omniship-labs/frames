# frames

Pick a size, style it, and download a 3D-printable frame for a picture, a cloth,
an object or a screen. It all runs in the browser: the parts are built on your own device, and
one zip holds everything as STL or OBJ, laid out for your print bed, with a
print guide.

- **Size first.** Everything else follows from what goes in the frame.
- **Six shapes.** Rectangles, ovals, circles, arches, hexagons and hearts.
- **Locks without tools.** The back tucks in at the top and clicks shut at the
  bottom. A fingertip opens it. No screws, no glue.
- **Hang or lean.** Keyholes for #6 or #8 screws, a sawtooth for a nail, bars for a
  cord, marks for sticky strips (more on bigger frames, and alongside any of
  the others if you like), or a printed wall bar. Rectangles and ovals can have a
  second set of holes on one side, to hang either way round. Two printed feet (a curved
  stand for round frames) for a shelf. Or both.
- **Stands.** Six designs, from a plain wedge to scrolls and an easel. One can be
  printed on its own, for a frame you already have.
- **Catalog.** 28 whole styles, 11 mouldings, 28 corner carvings, 29
  for the top and 24 for the sides, a carved edge, 7 grains and 10 rows and
  patterns, sorted into kinds so a list shows a handful at a time. Carvings
  stand out from the frame and print with it.
- **Your own ornaments.** Add an STL or OBJ file, or a picture with a plain background, and drag it
  to any spot on the frame, up to 24 of them. It becomes part of the frame, prints without supports, and a big frame
  is not cut through one on a corner. Files are read on your device.
- **Your own molding and finish.** Draw a molding by moving its points, or take it from a file of a
  length of molding. Press a pattern from a picture or a file into the rails.
- **Sizes on the model.** Tap a size on the frame to change it there. Measure, in advanced mode, shows all of them: from
  the front, on a cut through the rail, and where the screws go on the back. Move a slider, and the part it changes lights up.
- **Advanced mode.** A switch at the end of each step shows every control, in all of them. Without it, each step
  asks only what most people need.
- **Mats.** A flat border of any width, printed as its own thin part so it can be
  another colour. The picture lies in a pocket on its back.
- **Several pictures.** Two to six behind one mat, each in its own window.
- **Cloth.** Embroidery, sewing or printed fabric is pulled over a printed board
  and held by a clamp that pushes in behind it. No glue, no staples.
- **Objects.** A shadow box holds medals, shells or baby shoes in a printed inner box,
  plain or with pegs, a shelf or holes to tie things on.
- **Big frames** come apart at the corners, one piece for each arm, and press together
  from behind, so the front shows only a thin line. Carved corners stay whole. Long arms lie across the bed, and only one that
  is still too long is cut again.
- **A light back.** Honeycomb holes that follow each shape save more than half its plastic. Or print it solid.
- **Screens** get a deeper back with a spacer, room for a board and battery,
  and a slot for the cable.

## Run it

TypeScript and React, with React Three Fiber for the 3D view and Less for the styles, built with Vite. It needs Node 22.18 or newer.

    npm install
    npm start          # opens on http://localhost:5173
    npm test
    npm run build      # checks the types, then makes the site in dist/

## Put it online

Every push to `main` goes to GitHub Pages once the tests pass
(`.github/workflows/deploy.yml`).

Once, in the repo's settings: under Pages, set Source to GitHub Actions and the
custom domain to `frames.omniship.dev`, with a DNS record `CNAME frames` pointing at
`omniship-labs.github.io`.

## Where things are

| File | What it does |
|---|---|
| `catalog/` | Styles, carvings, moldings, finishes, sizes and colors: tables with a row for each, read when the page opens. To add one, add a row. Its README says how, and how to move them to a service |
| `src/catalog.ts`, `src/load.ts` | Puts the tables in place, with the limits, and `clean()`, which turns anything into a valid recipe |
| `src/ornaments.ts` | The steps that carvings are drawn with, as 2D outlines that get raised |
| `src/relief.ts` | Reads someone's own STL, OBJ or picture and keeps it as a relief: how high it stands at each spot, seen from one side. So broken files and undercuts do no harm |
| `src/place.ts` | Where those ornaments go round the frame |
| `src/mouldings.ts`, `src/grain.ts` | The rail at its real size, and the grain cut into it |
| `src/measures.ts` | The sizes on the model: where each is drawn, which number it changes, and the part of the frame it points out |
| `src/geometry.ts` | Recipe in, solid parts out. All the printing and locking decisions are here |
| `src/arms.ts` | Where a frame that is too big for the bed comes apart, and how a long piece lies on it |
| `src/shapes.ts` | The outlines that are not rectangles, and how far out or in they go |
| `src/stand.ts` | The stands, as side views that get pulled out sideways |
| `src/mark.ts` | The ship pressed into the inside of the back |
| `src/export.ts` | STL, OBJ, bed layout, print guide, zip |
| `src/types.ts` | The shape of a recipe, a part and everything else that gets passed around |
| `src/worker.ts`, `src/engine.ts` | Run the geometry off the main thread |
| `src/scene/` | The 3D view, in React Three Fiber. `Scene.tsx` puts it together, and `view.ts` says where things stand and where to look from |
| `src/ui/` | The screens. Each component has its styles next to it in a `.less` file, `steps/` has the questions, and `state.ts` what they share |
| `src/ui/base.less` | frames' own colours, as tokens at the top. Fonts, text sizes, spacing, corners, text boxes, switches and main buttons are OmniShip's, from [design-beacon](https://github.com/omniship-labs/design-beacon) |
| `src/day.ts` | The colours of the backdrop and the light on the frame: one that stays, or a cycle that moves on as you choose |
| `src/store.ts` | Saved frames (this browser) and the showcase client |
| `showcase/` | The showcase server: a small Cloudflare Worker and database |
| `vite.config.ts`, `_headers` | The build, and the site's security policy |
| `wrangler.toml` | For the showcase server, if it goes live |

A saved or shared frame is only its recipe, a few hundred bytes of JSON. The 3D
files are rebuilt from it. Ornaments and patterns from someone's own files stay in their browser, and go
along in the `my-frame.json` of the download. They are left out of the showcase.

## How it is made to print

The frame prints with its back on the bed and its face up, supports off, with a
3 mm brim (5 mm for the arms of a deep frame, which are tall and thin). That is what lets the carving stand proud. Everything that would
hang in the air slopes at 45 degrees instead: the inside of the lip the
picture rests on, the pockets for the catches, the roof of the keyholes, and
the underside of anything that reaches past the frame.

`npm test` checks that each part is one closed solid, fits the bed, and that the
lock holds, lets go and tips open. `tests/check_print.py` opens the finished files
the way a slicer would, then slices every plate in PrusaSlicer and fails on any
warning. (The slicer also calls a solid layer over its own sparse infill a long
bridge, so that one is checked again with solid infill.)

    npm run files && python3 tests/check_print.py out

On GitHub that runs on one machine, and only for frames whose files have changed since
they last passed.

Or one frame: `node tests/write-files.ts out throne`.

**Not done yet:** nobody has printed one. Fits (`GAPS` in the catalog), latch
strength, and how firmly jigsaw pieces hold are calculated, not measured.

## Showcase

Not deployed. See `showcase/README.md`.

## License

An [OmniShip Labs](https://omniship.dev) project, under [AGPL-3.0](LICENSE). See [LICENSING.md](LICENSING.md)
for the copyright holder. The frames people make with it are theirs: to print, give
away or sell.
