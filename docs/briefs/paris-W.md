You are the worker for level **W, "The West" (game level 3)** on a three.js puzzle game in C:\ClaudeWorkSpace\games\jigsaw-3d (cube levels whose faces are little modelled scenes of Paris; plain ES modules, models built in code, no build step). The landmark models have just been rebuilt much finer, but the faces round them are still laid out as they were when everything was plain: a landmark, a few identical lamps and trees, a little scene. Your job is the dressing pass of the six faces of your level: make every face as rich as its landmark, with nothing repeated, and make sure no little scene clips.

Read first, fully: `docs/paris-faces.md` (your brief: the user's words, how the dressing files work, what exists to place, what to do on each face), `docs/modelling.md` (its last section is the headless browser `node tools/shot.mjs`, which you use for every still: do not use the Browser pane tools at all), and in `docs/london.md` the sections "What a face needs" and "Checking". Then `src/three/kit.js`, `src/three/props/act.js`, the functions of your faces in `tools/city/build.py` (read `old()` and `Block` there too) and, as examples of finish, `newsKiosk` in `src/three/props/fine/street.js` and `cathedral` in `fine/parisMonuments.js`.

You own exactly two files and write nowhere else:
- `tools/city/paris_faces/w.py` (new): functions `T`, `F`, `B`, `L`, `R`, `D`, each `(b, face)`;
- `src/three/props/fine/west.js` (one comment line now): your bespoke small props, every kind starting with `west`.

Your faces (function in build.py) and what I already know is wrong with them:
- **T, Arc de Triomphe** (`arc`): the arch on its star, traffic circling, a few trees; scene `paraDrop`. Wants the twelve avenues hinted in the paving, the flame and wreaths under the arch, a tour coach, a cyclist peloton, tourists on the roof terrace, a traffic policeman.
- **F, Île aux Cygnes** (`cygnes`): the small Liberty on her island, a bridge with a train, boats; scene `swanLake`. Wants anglers, a houseboat with a garden on its deck, joggers on the island walk, different boats on each reach.
- **B, Bois de Boulogne** (`bois`): a lake with a chalet on its island, rowboats that are copies, two fish leaping; scene `fishLeap`. Wants each boat different (lovers, a family, one adrift with a dog), a waterfall grotto, a rider on the bridle path, picnic, deer at the wood's edge, reeds, no plain green shore.
- **L, La Défense** (`defense`): five skyscrapers that were copies, the Grande Arche; scene `paperPlanes`. `skyscraper` now takes `kind` 0 to 7 (glass tower, set-backs, round, twin with a bridge, slanted solar roof, spire, roof garden, helipad): give each tower another kind, height and colour. The esplanade wants its big red stabile and the giant thumb sculpture (your own versions), office workers with lunch, a skateboarder, a fountain of coloured jets, a window cleaners' cradle.
- **R, Haute Couture** (`couture`): still life on the couturier's table: gown, spool, scissors, perfume, hat box; scene `couture`. Dress with table things only: pin cushion, tape measure without digits, thimbles, buttons of many sorts, fabric swatches fanned out, a sketch, chalk, a dressmaker's dummy half-pinned, ribbon.
- **D, Parc André-Citroën** (`balloon_park`): the tethered balloon, two glasshouses that are copies, lawns; scene `balloonRelease`. Make the glasshouses differ (`glasshouse` with `plant`, `greenhouse`), the big lawn becomes the park's real serial gardens (each strip another colour and planting), dancing water jets with children running through, sunbathers.

Rules that are easy to break:
- Nothing on a face stands more than twice without varying (seed, kind, scale, colour); no plain field of one colour (a big lawn is the user's own example of what is wrong); the four tiles of a face must not look interchangeable.
- Leave the landmark and the scene the stars; keep roads and water clear; tall things on the far side (z < 0). A still life is dressed with table things, never street things.
- A still of every face before and after, and every scene at five moments or more; look for clipping against what you added and against the new finer landmarks (they are a little bigger than the old ones).
- No letters, digits or logos on models. Do not change shading or materials.
- Other workers are editing other files at the same time: never touch theirs, never run `build.py` without `--only W`, do not start or stop servers (the dev server is at http://localhost:5210).
- Bash: start every command with `cd /c/ClaudeWorkSpace/games/jigsaw-3d &&`.
- Save your work into your two files as you go, a face at a time: you may be cut off by a usage limit and resumed later.

Order of work: stills of the six faces as they are (`paris-W-<face>-before`), a list per face of what is thin or repeated, then face by face: dress, build, look, improve at least once; then the scenes.

Report at the end, short: per face what you changed, the kinds you made with triangle counts, the before/after stills to look at (file names in captures/), any scene you mended, and plainly what is not done or not checked.
