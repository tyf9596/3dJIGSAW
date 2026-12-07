You are the worker for level **E, "The East" (game level 2)** on a three.js puzzle game in C:\ClaudeWorkSpace\games\jigsaw-3d (cube levels whose faces are little modelled scenes of Paris; plain ES modules, models built in code, no build step). The landmark models have just been rebuilt much finer, but the faces round them are still laid out as they were when everything was plain: a landmark, a few identical lamps and trees, a little scene. Your job is the dressing pass of the six faces of your level: make every face as rich as its landmark, with nothing repeated, and make sure no little scene clips.

Read first, fully: `docs/paris-faces.md` (your brief: the user's words, how the dressing files work, what exists to place, what to do on each face), `docs/modelling.md` (its last section is the headless browser `node tools/shot.mjs`, which you use for every still: do not use the Browser pane tools at all), and in `docs/london.md` the sections "What a face needs" and "Checking". Then `src/three/kit.js`, `src/three/props/act.js`, the functions of your faces in `tools/city/build.py` (read `old()` and `Block` there too) and, as examples of finish, `newsKiosk` in `src/three/props/fine/street.js` and `cathedral` in `fine/parisMonuments.js`.

You own exactly two files and write nowhere else:
- `tools/city/paris_faces/e.py` (new): functions `T`, `F`, `B`, `L`, `R`, `D`, each `(b, face)`;
- `src/three/props/fine/east.js` (one comment line now): your bespoke small props, every kind starting with `east`.

Your faces (function in build.py) and what I already know is wrong with them:
- **T, Bercy** (`bercy`): a still life of wine on the old wine quay: bottle, cheese, grapes, baguette, three casks that are copies; scene `cheeseHeist`. Dress with table and cellar things (corkscrew with a cork on it, glasses each at another level, a wax-sealed jar, a cheese knife, vine leaves, a mouse hole), make the casks differ (one tapped and dripping, one on its side, one with a cat asleep).
- **F, Jardin des Plantes** (`jardin`): six flower beds in two identical columns, two glasshouses, four identical topiaries on the edges, the giraffe that eats the palm (scene `keeper`). The beds must become a real botanical garden: each bed another planting and shape (`parterre`, `roseBed`, `flowerBed`, `vegPatch`, `rockery`), plant labels, a gardener, a zoo corner (flamingos, a tortoise, an aviary), the allée of planes.
- **B, Centre Pompidou** (`pompidou`): the building and its piazza; scene `bubbleShow`. The piazza wants its street performers (a juggler, a fire-eater, a living statue, a caricaturist), the Stravinsky fountain with its odd mechanical sculptures, spectators sitting on the slope.
- **L, Quartier Latin** (`latin`): a pile of books as still life in a square, bookstalls twice, three house rows; scene `wiseOwl`. Wants students, a chess game, a jazz trio at a cellar door, bicycles, cats, a fountain of its own.
- **R, Gare de Lyon** (`gare`): the clock tower and trains; scene `lastTrain`. Wants the station forecourt alive: taxis, porters with trolleys of luggage each different, a late traveller running, a newspaper stand, pigeons, signals and a water crane on the tracks.
- **D, Château de Vincennes** (`vincennes`): keep on its hill; scene `dragon`. Wants the moat and drawbridge, tents of a little medieval fair, archery butts, a knight on a hobby horse, banners all different, sheep.

Rules that are easy to break:
- Nothing on a face stands more than twice without varying (seed, kind, scale, colour); no plain field of one colour (a big lawn is the user's own example of what is wrong); the four tiles of a face must not look interchangeable.
- Leave the landmark and the scene the stars; keep roads and water clear; tall things on the far side (z < 0). A still life is dressed with table things, never street things.
- A still of every face before and after, and every scene at five moments or more; look for clipping against what you added and against the new finer landmarks (they are a little bigger than the old ones).
- No letters, digits or logos on models. Do not change shading or materials.
- Other workers are editing other files at the same time: never touch theirs, never run `build.py` without `--only E`, do not start or stop servers (the dev server is at http://localhost:5210).
- Bash: start every command with `cd /c/ClaudeWorkSpace/games/jigsaw-3d &&`.
- Save your work into your two files as you go, a face at a time: you may be cut off by a usage limit and resumed later.

Order of work: stills of the six faces as they are (`paris-E-<face>-before`), a list per face of what is thin or repeated, then face by face: dress, build, look, improve at least once; then the scenes.

Report at the end, short: per face what you changed, the kinds you made with triangle counts, the before/after stills to look at (file names in captures/), any scene you mended, and plainly what is not done or not checked.
