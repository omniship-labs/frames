# The catalog

Everything people choose by taste, apart from the code: a table for each kind of thing, and a row for each choice. The page reads the tables when it opens.

| Table | A row is | Besides `id` and `name` |
| --- | --- | --- |
| `styles` | a whole look | `kind`, and any of `profile`, `edge`, `ornaments`, `crest`, `sides`, `rim`, `rail`, `foot`, `mat`, `frameColor` |
| `carvings` | a carving for the corners, the top or the sides | `part` (`corner`, `top` or `side`), `kind`, `art` |
| `edges` | a carved outer edge | `run`, `flower` and `centre` (drawings), and how long each is |
| `moldings` | the shape of the rail, from its end | `line`: points from the outside (0) to the picture (1), and how far back each lies |
| `finishes` | wood grain or a row of beads | `color` for the preview, and `wood` for a new grain |
| `sizes` | a common size | `shape`, `w` and `h` in mm |
| `colors` | a color for the backdrop, the frame or the mat | `part`, `color`, and `dark` for a backdrop in dark mode |
| `starters` | a ready frame | any part of a recipe |
| `kinds` | a tab to sort styles and carvings under | |

Rows show in the order they stand in. A row that can't be used is left out, and the page says so in the browser's console. `npm test` fails on one.

## Adding something

Add a row. A color, for example:

```json
{"part":"backdrop","name":"Lilac","color":"#d7c4f0"}
```

A carving's `art` is a list of steps. A step is a name and its numbers, like `["petal", 7.4, 3, 15, 7, 0.6]`, or a plain shape: `{"poly": [[x, y], ...]}` for a convex outline, `{"cap": [x0, y0, r0, x1, y1, r1]}` for a stroke with round ends. The names are in `src/ornaments.ts`, above `marks`. A new style of carving can be made from those without touching the code.

Two things still need code: a finish that is neither wood nor one of the rows the builder knows, and how a frame holds together (shapes, hooks, stands).

## Moving it to a service

`index.json` says where each table is. An address can be a file next to it or a full `https://` one, so one table can move while the rest stay:

```json
{"v": 1, "tables": {"styles": "https://catalog.omniship.dev/styles", "carvings": "carvings.json"}}
```

The service answers with the same rows, as a JSON list, and allows `https://frames.omniship.dev` to read it (the `Access-Control-Allow-Origin` header). The page may already fetch from any address under `omniship.dev`. Another domain has to be added to `connect-src` in `_headers`, which does need a new build. If a table can't be read, the page asks people to reload instead of starting without it.
