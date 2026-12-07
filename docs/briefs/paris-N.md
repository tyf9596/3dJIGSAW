You are the worker for level **N, "The North" (game level 5)** on a three.js puzzle game in C:\ClaudeWorkSpace\games\jigsaw-3d (cube levels whose faces are little modelled scenes of Paris; plain ES modules, models built in code, no build step). The landmark models have just been rebuilt much finer, but the faces round them are still laid out as they were when everything was plain: a landmark, a few identical lamps and trees, a little scene. Your job is the dressing pass of the six faces of your level: make every face as rich as its landmark, with nothing repeated, and make sure no little scene clips.

Read first, fully: `docs/paris-faces.md` (your brief: the user's words, how the dressing files work, what exists to place, what to do on each face), `docs/modelling.md` (its last section is the headless browser `node tools/shot.mjs`, which you use for every still: do not use the Browser pane tools at all), and in `docs/london.md` the sections "What a face needs" and "Checking". Then `src/three/kit.js`, `src/three/props/act.js`, the functions of your faces in `tools/city/build.py` (read `old()` and `Block` there too) and, as examples of finish, `newsKiosk` in `src/three/props/fine/street.js` and `cathedral` in `fine/parisMonuments.js`.

You own exactly two files and write nowhere else:
- `tools/city/paris_faces/n.py` (new): functions `T`, `F`, `B`, `L`, `R`, `D`, each `(b, face)`;
- `src/three/props/fine/north.js` (one comment line now): your bespoke small props, every kind starting with `north`.

Your faces (function in build.py) and what I already know is wrong with them:
- **T, La Villette** (`villette`): the mirror Géode, three red follies that were copies, a tower, the canal with rowboats; scene `disco`. `folie` now takes `kind` 0 to 3: give each another. The park's big lawn is plain: it wants the open-air cinema screen and deckchairs, the half-buried giant bicycle sculpture (your own version), a submarine by the water, kids on the dragon slide, kites.
- **F, Canal Saint-Martin** (`canal`): locks, an iron footbridge, three house rows; scene `bigCatch`. Wants life on the quays: people sitting with their legs over the edge, a barge in the lock, a swing bridge keeper, stone skippers, bicycles, a café terrace, plane trees leaning over the water, laundry between houses.
- **B, Allez les Bleus** (`rooster`): a football pitch with the cockerel mascot, a ball, two flags; scene `goal`. Wants a match day: supporters with scarves and drums each different, a brass band, a food truck, corner flags, a bench of substitutes, a photographer behind the goal, confetti.
- **L, Montmartre** (`montmartre`): the windmill, steps, vines, an easel and palette, two houses; scene none of its own beyond the mill's cat. Wants the Place du Tertre: painters under umbrellas each with another picture (no lettering), a funicular car on its slope, a cabaret front with a small red mill wheel, an accordionist, cats on roofs, street lamps on the steps, the white basilica on the top if there is room (`basilica` exists in `fine/parisMonuments.js`).
- **R, Buttes-Chaumont** (`chaumont`): the cliff temple and suspension bridge over its lake; scene `cascade`. The park round it is plain green: it wants winding paths, the grotto, picnic blankets on the slopes, a puppet theatre, ducks, joggers, a wedding party being photographed on the bridge approach, mixed trees by seed.
- **D, Place de la Bastille** (`bastille`): the July Column, traffic, a canal harbour with bridges; scene `genie`. Wants the opera's glass front hinted, a street market along one side with stalls each different, skaters, the marina's boats each different, a carousel of its own kind.

Rules that are easy to break:
- Nothing on a face stands more than twice without varying (seed, kind, scale, colour); no plain field of one colour (a big lawn is the user's own example of what is wrong); the four tiles of a face must not look interchangeable.
- Leave the landmark and the scene the stars; keep roads and water clear; tall things on the far side (z < 0).
- A still of every face before and after, and every scene at five moments or more; look for clipping against what you added and against the new finer landmarks (they are a little bigger than the old ones).
- No letters, digits or logos on models. Do not change shading or materials.
- Other workers are editing other files at the same time: never touch theirs, never run `build.py` without `--only N`, do not start or stop servers (the dev server is at http://localhost:5210).
- Bash: start every command with `cd /c/ClaudeWorkSpace/games/jigsaw-3d &&`.
- Save your work into your two files as you go, a face at a time: you may be cut off by a usage limit and resumed later.

Order of work: stills of the six faces as they are (`paris-N-<face>-before`), a list per face of what is thin or repeated, then face by face: dress, build, look, improve at least once; then the scenes.

Report at the end, short: per face what you changed, the kinds you made with triangle counts, the before/after stills to look at (file names in captures/), any scene you mended, and plainly what is not done or not checked.
