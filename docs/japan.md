# Japan

The second chapter of the game: two levels, Tokyo and Kyoto, whose unfolded cubes lie side by
side in one flat map. Read `docs/modelling.md` (how a prop is made and checked) and then
`docs/london.md` from "Writing a faces module" to the end ("What a face needs", "Checking"):
everything there holds here, with `japan` in place of `london`. This file is the plan and who
owns what.

## What the user asked for (their words)

- "两关日本作为第二章": two Japan levels as chapter 2.
- The game's story (2026-12-08): a witch has jumbled the cities; the hero from New York can put
  them back and travels the world doing it. Japan is the first stop abroad.
- Standing rules from Paris and London: "尽量在建模上把细节丰富起来", "小的物体上也可以更生动或者
  更有特点", "尽量避免一个面上太多相近物体的复用", "小剧场的动画注意不要有奇怪的穿模行为"; "面少，但是有个性
  有辨识度，而且有明确的拼图线索"; "高的更高，绿的更绿，起伏明显，风格化突出"; buildings alone get
  tiring, so culture and food are mixed in as oversized still lifes.
- Ours, never a copy: real places are fine; no brand names, logos, letters, digits or written
  characters of any script on anything (signs, lanterns and banners carry pictures, crests and
  colour); nothing copied from another game. In particular, do not make a face that is one giant
  tea bowl: the tea face is a tray of many things. A small nod to a figure from a film is welcome.

These are levels 2 and 3 of the whole game: players are still new. Each face must read in a
second, with big shapes crossing x=0 and z=0 of the panel.

## The map

One unit is one tile; a face is 2 x 2 tiles; x runs east, z runs south. Tokyo's slot is (0,0),
Kyoto's (-2,-1). `captures/japan-plan.png` shows it (`python tools/city/japan.py --preview`).

| Level (key, slot) | Face: cell | What is there | What crosses it (panel coordinates) |
| --- | --- | --- | --- |
| 1 Tokyo (TK, 0,0) | T (0,0) | Tokyo Tower: the red-and-white lattice tower as the one subject, a temple gate and hall at its foot, a red-brick station at the east end of the rail line | `chuo` x=0 from the north edge to the south; `nakamise` z=0 from the middle east; `shinkansen` z=0.62 from x=0.5 west: the tower stands beside the crossing (use `keep`) |
| | F (0,1) | Shibuya Crossing: the scramble with its stripes in every direction and a crowd under umbrellas, the faithful dog on his plinth, towers with picture screens, capsule-toy machines, a ramen stall | `chuo` x=0 and `shibuya` z=0 cross at the middle |
| | R (1,0) | Asakusa: the thunder gate with its giant red lantern, the lane of stalls, the temple hall, a five-storey pagoda, rickshaws; a water bus on the river | `nakamise` z=0 from the west edge to x=0.48; the Sumida down the east side, x 0.48 to 0.88: a red bridge is yours to build if you want the far bank |
| | B (0,-1) | The Sumo Ring (culture, fills the face): the clay ring under its hanging roof, two wrestlers, the referee with his fan, a salt basket, cushions, drums, banners | `chuo` touches its south edge: refuse it |
| | L (-1,0) | Mount Fuji: the snow-capped cone, a lake at its foot, a red pagoda among cherry trees, tea rows, the bullet train passing in front | `shinkansen` z=0.62 right across |
| | D (0,2) | The Sushi Counter (still life): a conveyor loop of plates right round the face, nigiri and rolls, chopsticks, soy, a beckoning cat, a teapot | `chuo` ends at its north edge: refuse it |
| 2 Kyoto (KY, -2,-1) | T (-2,-1) | The Golden Pavilion on its mirror pond: islands with pruned pines, a stone bridge, a heron, maples | `miyako` z=0 and `karasuma` x=0: restyle both as raked-gravel garden paths, and keep them off the pond |
| | R (-1,-1) | The Thousand Gates: a tunnel of vermilion gates winding up a wooded hill, fox statues with red bibs, a shrine at the top | `miyako` z=0 from the west edge to the middle, where the first great gate stands |
| | L (-3,-1) | The Bamboo Grove: tall bamboo either side of a path, the long wooden bridge, river boats, monkeys, a tea house | the Katsura down the panel, x 0.2 to 0.6 at the north edge, drifting to x 0.02 to 0.42 at the south; `miyako` z=0 stops at each bank: the bridge carries it over |
| | B (-2,-2) | The White Castle: a white keep of stacked roofs on a great stone base, a moat with a bridge, cherry trees, a ninja or two | `karasuma` x=0 comes up from the south edge to z=0.5: the castle gate |
| | F (-2,0) | The Deer of Nara: the great wooden hall with its bronze Buddha seen through the doors, stone lanterns, deer everywhere, and the bullet train's station at the east end | `karasuma` x=0 from the north edge to z=0.42; `shinkansen` z=0.62 from the east edge to x=-0.45, where it ends at the platform |
| | D (-2,1) | Tea and Sweets (still life on tatami): a lacquer tray with a teapot, cups, a whisk and a small bowl, dumplings on a stick, moulded sweets, a folding fan, paper cranes | nothing reaches it |

Seams between the two levels (the flat map shows both): Kyoto R lies north of Tokyo L and west
of Tokyo B; Kyoto F lies west of Tokyo L. The rail line is the thing that joins them: both
levels place `jpShinkansen` with the same `path` (below), so the train is one train.

No squares: two crosses leave no enclosed gap.

Waves: Tokyo two faces at a time (T F, then L R, then B D), one stray piece from the second
wave on; Kyoto three and three (T R F, then L B D).

## Who owns what

Five workers. Each owns exactly the files named and writes nowhere else.

| Worker | Props file, kind prefix | Faces module | Faces |
| --- | --- | --- | --- |
| common | `src/three/props/japan/common.js`, `jp` | none | none: the shared kit below |
| tk | `src/three/props/japan/tokyo.js`, `tk` | `tools/city/japan_faces/tk.py` | Tokyo T F R |
| tz | `src/three/props/japan/tokyo2.js`, `tz` | `tools/city/japan_faces/tz.py` | Tokyo B L D |
| ky | `src/three/props/japan/kyoto.js`, `ky` | `tools/city/japan_faces/ky.py` | Kyoto T R L |
| kz | `src/three/props/japan/kyoto2.js`, `kz` | `tools/city/japan_faces/kz.py` | Kyoto B F D |

Every kind in a file starts with that file's prefix (`tkTower`, `kzCastle`, `jpSakura`): all
kinds of the game share one list of names. Letters and digits only, at most 40. The five files
exist already (empty) and are registered in `src/three/props/index.js`.

You may place any kind that already exists and is not Parisian or London-only (`hill`, the
generic ones in `fine/garden.js` and `fine/parkLife.js`, `pigeons`, `umbrellaFolk`). Look at a
kind in the viewer before you place it.

## What both levels share (`japan/common.js`)

| Kind | Arguments | What it is (size in tiles) |
| --- | --- | --- |
| `jpShinkansen` | `path` [[x,z],…], `cars` 5 | The bullet train: a long white nose, a blue stripe, about 0.16 a car. It runs there and back along `path` (points relative to its origin), pausing at each end; its place is a pure function of `env.t`, so two levels that give the same city-space path show one train. The rail line is city z=0.62 from x=0.5 to x=-4.45. |
| `jpSakura` | `seed`, `fall` true | A cherry tree in bloom, no two crowns alike; with `fall`, petals drift down. |
| `jpPine` | `seed` | A garden pine pruned into cloud tiers, on a leaning trunk. |
| `jpMaple` | `seed` | A red maple. |
| `jpBamboo` | `n` 7, `seed` | A clump of tall bamboo, stems that sway. |
| `jpTorii` | `w` 0.3, `seed` | A vermilion gate, black cap, stone feet. |
| `jpStoneLantern` | `kind` 0 to 2 | A stone garden lantern: tall, snow-viewing (low, wide cap), or hanging bronze. |
| `jpMachiya` | `length` 1.2, `n` 4, `seed`, `style` | A row of houses along its X, fronts to +z, about 0.2 deep, 0.22 to 0.5 tall, no two alike. `style`: `machiya` (dark wood lattice, tiled eaves, door curtains), `shops` (lantern-hung fronts, awnings, crates), `izakaya` (red lanterns, a chimney, a cat), `modern` (narrow concrete and glass, vending machines, aerials, tangled wires on a pole). |
| `jpVending` | `seed` | A row of two or three drink machines, lit. |
| `jpLanterns` | `length` 0.6, `n` 6, `seed` | A string of paper lanterns between two poles, swaying. |
| `jpFolk` | `kind`, `n` 1, `seed` | `kimono` with a parasol, `school` children in hats with square backpacks, `salary` with a briefcase, `monk` with a bowl hat, `photographer`, `festival` in a happi coat. |
| `jpRickshaw` | `path`, `seed` | A runner pulling a two-wheeled rickshaw with a passenger. |
| `jpKeiTruck` | `path`, `seed` | A tiny flat-bed truck with crates or a potted pine. |
| `jpDeer` | `n` 1, `seed` | Sika deer, spotted; one bows. |
| `jpShiba` | `seed` | A shiba dog, curled tail, sitting or trotting. |
| `jpCrane` | `seed` | A red-crowned crane, standing or stepping. |
| `jpKoi` | `n` 5, `seed` | Koi circling under the water. Floats. |
| `jpBridge` | `length` 0.5, `kind` | `arched` (vermilion, drum-shaped), `plank` (zigzag boards), `stone` (a single slab on boulders). |
| `jpBoat` | `kind`, `path`, `seed` | `yakata` (a roofed party boat with lanterns), `punt` (poled, with passengers), `waterbus` (low and glassy), `swan` (a pedal swan). Floats. |
| `jpKoinobori` | `seed` | A pole flying three carp streamers. |

## Checking: no Chrome

`tools/shot.mjs` is switched off and must stay off: starting Chrome from a script locked the
user's Windows account. Take every still in the app's Browser pane, in a tab of your own
(`tabs_create`, then pass its `tabId` to every browser call), the way "Checking" in
`docs/london.md` describes. Keep page loads down: one load, several stills. Tokyo is level 2,
Kyoto level 3: `http://localhost:5210/index.html?dev&level=2`.
