You are the worker for level **S, "The South" (game level 4)** on a three.js puzzle game in C:\ClaudeWorkSpace\games\jigsaw-3d (cube levels whose faces are little modelled scenes of Paris; plain ES modules, models built in code, no build step). The landmark models have just been rebuilt much finer, but the faces round them are still laid out as they were when everything was plain: a subject, a few identical things round it, a little scene. Your job is the dressing pass of the six faces of your level: make every face as rich as its subject, with nothing repeated, and make sure no little scene clips. This level has no houses at all and four of its faces are still lifes: it is the thinnest of the five.

Read first, fully: `docs/paris-faces.md` (your brief: the user's words, how the dressing files work, what exists to place, what to do on each face), `docs/modelling.md` (its last section is the headless browser `node tools/shot.mjs`, which you use for every still: do not use the Browser pane tools at all), and in `docs/london.md` the sections "What a face needs" and "Checking". Then `src/three/kit.js`, `src/three/props/act.js`, the functions of your faces in `tools/city/build.py` (read `old()` and `Block` there too) and, as examples of finish, `newsKiosk` in `src/three/props/fine/street.js`, `coffeeCup` in `fine/tableFood.js` and `cathedral` in `fine/parisMonuments.js`.

You own exactly two files and write nowhere else:
- `tools/city/paris_faces/s.py` (new): functions `T`, `F`, `B`, `L`, `R`, `D`, each `(b, face)`;
- `src/three/props/fine/south.js` (one comment line now): your bespoke small props, every kind starting with `south`.

Your faces (function in build.py) and what I already know is wrong with them:
- **T, La Pâtisserie** (`patisserie`): a still life on a doily: three macarons that are copies, two éclairs alike, a tart; scene `antParade`. Every pastry another one (macarons of other colours and one bitten, a religieuse, a mille-feuille, a Paris-Brest, a canelé, a madeleine), a cake stand, tongs, a ribboned box half open, sugar dust, a fork with a bite on it.
- **F, Pétanque** (`petanque`): boules on a sandy court; scene `carreau`. Wants the players and their world: a measuring string, a bench of old men commenting, a pastis table, a dog asleep, caps on a peg, plane trees with peeling bark, a scoreboard of sliding beads (no digits).
- **B, Le Cinéma** (`cinema`): film strip, camera, clapper, popcorn; scene `popcornTime`. Dress with a director's chair, a megaphone, film cans stacked askew, a spotlight on a stand, tickets, a pair of round glasses, a reel unrolling across two tiles.
- **L, Terre Battue** (`tennis`): a clay court, racket, ball, two crowds that are copies; scene `rally`. Wants the umpire's high chair, ball kids crouching, a roller and a drag mat for the clay, towels, a cooler, a line judge, the crowd each side different (parasols, hats, someone asleep), a players' bench.
- **R, The Observatory** (`observatory`): the observatory, a fountain; scene `orrery`. Wants the meridian line in brass, telescopes on the lawn with an astronomer and a queue of children, a sundial, an armillary sphere, a weather station, moths round a lamp, the garden cut into beds rather than one lawn.
- **D, Saint-Ouen Flea Market** (`flea`): gramophone, vase, two frames alike, café, carousel, two bookstalls alike; scene `waltz`. A flea market is the place where nothing matches: each stall another trade (clocks, chairs stacked, mirrors, a rocking horse, a diving helmet, chandeliers on a rail, rugs over a line), a haggling pair, a cat in a basket of wool.

Rules that are easy to break:
- Nothing on a face stands more than twice without varying (seed, kind, scale, colour); no plain field of one colour (a big lawn is the user's own example of what is wrong); the four tiles of a face must not look interchangeable.
- Leave the subject and the scene the stars; keep roads clear; tall things on the far side (z < 0). A still life is dressed with table things, never street things.
- A still of every face before and after, and every scene at five moments or more; look for clipping against what you added and against the new finer models (they are a little bigger than the old ones).
- No letters, digits or logos on models. Do not change shading or materials.
- Other workers are editing other files at the same time: never touch theirs, never run `build.py` without `--only S`, do not start or stop servers (the dev server is at http://localhost:5210).
- Bash: start every command with `cd /c/ClaudeWorkSpace/games/jigsaw-3d &&`.
- Save your work into your two files as you go, a face at a time: you may be cut off by a usage limit and resumed later.

Order of work: stills of the six faces as they are (`paris-S-<face>-before`), a list per face of what is thin or repeated, then face by face: dress, build, look, improve at least once; then the scenes.

Report at the end, short: per face what you changed, the kinds you made with triangle counts, the before/after stills to look at (file names in captures/), any scene you mended, and plainly what is not done or not checked.
