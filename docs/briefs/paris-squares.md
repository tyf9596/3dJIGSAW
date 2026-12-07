You are the worker for **the four squares of flat Paris** on a three.js puzzle game in C:\ClaudeWorkSpace\games\jigsaw-3d (cube levels whose faces are little modelled scenes of Paris; when a level is finished its cube unfolds into a flat city map, and four squares that belong to no level rise between the levels; plain ES modules, models built in code, no build step). The landmark models have just been rebuilt much finer, but the squares round them are still laid out as they were when everything was plain: a landmark, a few identical lamps, the same house rows. Your job is the dressing pass of the four squares: make each as rich as its landmark, with nothing repeated.

Read first, fully: `docs/paris-faces.md` (your brief: the user's words, how the dressing files work, what exists to place, what to do on each face), `docs/modelling.md` (its last section is the headless browser `node tools/shot.mjs`, which you use for every still: do not use the Browser pane tools at all), and in `docs/london.md` the sections "What a face needs" and "Checking". Then `src/three/kit.js`, `src/three/props/act.js`, the functions `sq_opera`, `sq_republique`, `sq_invalides`, `sq_italie` in `tools/city/build.py` (read `Block` there too) and, as examples of finish, `newsKiosk` in `src/three/props/fine/street.js` and `operaHouse` in `fine/parisMonuments.js`.

You own exactly two files and write nowhere else:
- `tools/city/paris_faces/squares.py` (new): functions `opera`, `republique`, `invalides`, `italie`, each `(b, face)`;
- `src/three/props/fine/places.js` (one comment line now): your bespoke small props, every kind starting with `place`.

The squares (city cell) and what I already know is wrong with them:
- **Opéra** (0,-2): the opera house, two identical lamps, three house rows, two trees. Wants the grand stair alive on a gala night: a red carpet, arriving carriages or old motor cars, ladies in gowns, a flower seller, ballet dancers warming up at a side door, the café terrace opposite, lamps of two or three different designs.
- **République** (2,-1): the Marianne statue on a round paving, two house rows, a carousel. Wants skateboarders on a ramp, a street market or a brocante along one side, a demonstration of ten people with blank banners and balloons, water mirrors children run through, the statue's bronze lion.
- **Les Invalides** (-1,1): the gilded dome church (it is used here at scale 0.82), traffic circling, cannons, four identical lawn quarters. The four lawns are exactly what the user complained of: make them the esplanade's real things, each quarter different (a row of old cannons, pétanque players, a football kick-about, rabbits on the grass at dusk, clipped yew cones of varying cut), a military band, a horse guard.
- **Place d'Italie** (1,2): a fountain on a round lawn, two house rows, a carousel (the same carousel also stands on République, on the Eiffel face and on the flea market face: replace it here with something else of your own), bookstalls. Wants the Chinese quarter next door hinted (lanterns, a dragon dance of five people under one dragon, a noodle stall), a cinema front, a market.

How to look at them: the squares show only in the flat city. In one call of the headless browser on `index.html?dev&level=1`: `await shots.pump(8); await shots.whole(); return await shots.city('place-opera', 0, -4, 5, 50, 0)` (the arguments after the name are the city point x, z, then distance, pitch and yaw in degrees; a square in cell (i, j) is centred on x = 2i, z = 2j). Take each square from two sides (yaw 0 and 180) and close (distance 4 to 6). Build with `python tools/city/build.py --only squares`.

Rules that are easy to break:
- Nothing on a square stands more than twice without varying (seed, kind, scale, colour); no plain field of one colour; its four tiles must not look interchangeable.
- Leave the landmark the star; keep the roads that cross the square clear (look at the still: roads are drawn for you); tall things on the far side (z < 0).
- No letters, digits or logos on models. Do not change shading or materials.
- Other workers are editing other files at the same time: never touch theirs, never run `build.py` without `--only squares`, do not start or stop servers (the dev server is at http://localhost:5210).
- Bash: start every command with `cd /c/ClaudeWorkSpace/games/jigsaw-3d &&`.
- Save your work into your two files as you go, a square at a time: you may be cut off by a usage limit and resumed later.

Order of work: stills of the four squares as they are (`place-<name>-before`), a list per square of what is thin or repeated, then square by square: dress, build, look, improve at least once.

Report at the end, short: per square what you changed, the kinds you made with triangle counts, the before/after stills to look at (file names in captures/), and plainly what is not done or not checked.
