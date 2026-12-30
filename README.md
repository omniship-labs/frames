# Frame maker

Pick a size, style it, and download a 3D-printable frame for a picture or a
screen. It all runs in the browser: the parts are built on your own device, and
one zip holds everything as STL or OBJ, laid out for your print bed, with a
print guide.

- **Size first.** Everything else follows from what goes in the frame.
- **Locks without tools.** The back slides up from the bottom and two latches
  click. Squeeze the two tabs to open it. No screws, no glue.
- **Hang or lean.** Slots for a nail, two printed feet, or both.
- **Catalog.** 4 edges, 9 corners, 6 corner ornaments, 7 top ornaments and 3
  patterns. Ornaments are carved into the frame and print with it.
- **Big frames** come as jigsaw pieces that press together.
- **Screens** get a deeper back with a spacer, room for a board and battery,
  and a slot for the cable.

## Run it

No install and no build step:

    npm start        # then open http://localhost:8080
    npm test

## Where things are

| File | What it does |
|---|---|
| `src/catalog.js` | The catalog, the limits, and `clean()`, which turns anything into a valid recipe |
| `src/ornaments.js` | The ornament shapes, as 2D outlines |
| `src/geometry.js` | Recipe in, solid parts out. All the printing and locking decisions are here |
| `src/export.js` | STL, OBJ, bed layout, print guide, zip |
| `src/worker.js`, `src/engine.js` | Run the geometry off the main thread |
| `src/view.js` | The 3D preview |
| `src/app.js`, `src/icons.js`, `style.css` | The screens. All colours, sizes and fonts are tokens at the top of `style.css` |
| `src/store.js` | Saved frames (this browser) and the showcase client |
| `showcase/` | The showcase server: a small Cloudflare Worker and database |

A saved or shared frame is only its recipe, a few hundred bytes of JSON. The 3D
files are rebuilt from it.

## How it is made to print

The frame prints face down with supports off and a 3 mm brim. That is why
ornaments sit level with the face inside a sloped groove instead of standing
proud of it: raised ones would leave the rest of the frame in the air. Every
slope is 45 degrees or steeper, and every joint works in the direction the
layers are strong.

`npm test` checks that each part is one closed solid, fits the bed, and that the
lock holds, slides and releases. `tests/check_print.py` opens the finished files
the way a slicer would, then slices every plate in PrusaSlicer and fails on any
warning:

    npm run files && python3 tests/check_print.py out

**Not done yet:** nobody has printed one. Fits (`FITS` in the catalog), latch
strength, and how firmly jigsaw pieces hold are calculated, not measured.

## Showcase

Not deployed. See `showcase/README.md`.
