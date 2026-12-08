# New York

The first chapter of the game: one level, the cube a new player meets first. The level is
called **New York** again (the user, 2026-12-08: "第一章节还是叫回纽约吧"; it was "My Home" for a day); the
chapter is New York. Read
`docs/modelling.md` (how a prop is made and checked) and then `docs/london.md` from "Writing a
faces module" to the end ("What a face needs", "Checking"): everything there holds here, with
`newyork` in place of `london`. This file is the plan and who owns what.

## What the user asked for (their words)

- "做一关纽约的作为第一章": one New York level as chapter 1.
- The game's story (2026-12-08): a playful witch has jumbled the cities, buildings are in the
  wrong places; the hero, a young New Yorker who loves jigsaws and was doing one when it
  happened, finds they can put a city back, and then travels the world mending cities. New York
  is where it starts, and this level is the hero's home: their brownstone on R (a lit window, the
  jigsaw table seen through it) and their jigsaw table as D. The hero and the witch themselves are
  modelled by another worker (`src/three/props/story/story.js`, kinds `st...`); leave room for
  them, do not model them.
- Standing rules from Paris and London: "尽量在建模上把细节丰富起来", "小的物体上也可以更生动或者
  更有特点", "尽量避免一个面上太多相近物体的复用", "小剧场的动画注意不要有奇怪的穿模行为"; "面少，但是有个性
  有辨识度，而且有明确的拼图线索"; "高的更高，绿的更绿，起伏明显，风格化突出"; buildings alone get
  tiring, so culture and food are mixed in as oversized still lifes.
- Ours, never a copy: real New York landmarks are fine; no brand names, logos, letters or
  digits on anything (billboards and marquees are pictures, colour blocks and light bulbs); nothing
  copied from another game. A small nod to a figure from a film is welcome.

This is the first level anyone plays. Each face must read in one second from its four tiles
alone, and the seams must be obvious: big shapes that cross x=0 and z=0 of the panel.

## The map

One unit is one tile; a face is 2 x 2 tiles; x runs east, z runs south. The level's slot is
(0,0), so its faces lie in cells T (0,0), B (0,-1), F (0,1), D (0,2), L (-1,0), R (1,0).
`captures/newyork-plan.png` shows it (`python tools/city/newyork.py --preview` redraws it).

| Face: cell | What is there | What crosses it (panel coordinates) |
| --- | --- | --- |
| T (0,0) | Midtown: the Empire State Building, tall and stepped, as the one subject; round it a station clock, the library lions, roof water towers, steam from a manhole | `fifth` x=0 and `fortysecond` z=0 cross at the middle: the tower stands beside the crossing, not on it (use `keep`) |
| B (0,-1) | Central Park: the lake with rowing boats and the bow bridge, the fountain terrace, a castle on a rock, the carousel, a horse carriage, skaters | `fifth` x=0 runs through as the Mall: restyle it as a sandy walk under elms |
| L (-1,0) | Times Square and Broadway: theatre marquees with bulbs, picture billboards, the red steps, the New Year ball on its pole, carts and performers | `fortysecond` z=0; `broadway` slants from the north edge at x=-0.62 to the south edge at x=0.62 and crosses it at the middle |
| R (1,0) | The Brooklyn Bridge: stone towers with pointed arches and the fan of cables, spanning the river along z=0; a tall ship at the west bank; brick warehouses, a carousel in a glass box and a row of brownstones on the east bank. One brownstone is the hero's home: a lit window, a bicycle chained to the stoop, a cat on the steps | East River down the middle, x -0.2 to 0.36 at the north edge, drifting to x -0.33 to 0.23 at the south; `fortysecond` z=0 stops at each bank: the bridge carries it over |
| F (0,1) | Liberty and the harbour: the Statue on her star-shaped base, an orange ferry, a tug, sailing boats, gulls; the Battery along the north edge with the ferry pier | water from z=-0.48 to the south edge, right across; Liberty Island is the land left in it, about 0.5 by 0.42 round (0.06, 0.34); `fifth` x=0 comes down to the pier at z=-0.5 |
| D (0,2) | The Jigsaw Table (still life, the hero's own desk): a half-done jigsaw of New York with loose pieces and the box lid, a desk lamp, a mug of cocoa, a slice of pizza on a plate, a pencil, a sleeping cat curled on the corner, a snow globe of the city | nothing reaches it |

No squares: one level has no gaps.

Waves: T and F first (the tower and the Statue), then L and R, then B and D; no stray pieces.

## Who owns what

Three workers. Each owns exactly the files named and writes nowhere else.

| Worker | Props file, kind prefix | Faces module | Faces |
| --- | --- | --- | --- |
| common | `src/three/props/newyork/common.js`, `nyc` | none | none: the shared kit below |
| ny | `src/three/props/newyork/manhattan.js`, `ny` | `tools/city/newyork_faces/ny.py` | T B L |
| nz | `src/three/props/newyork/manhattan2.js`, `nz` | `tools/city/newyork_faces/nz.py` | R F D |

Every kind in a file starts with that file's prefix (`nyEmpireState`, `nzLiberty`, `nycCab`):
all kinds of the game share one list of names. Letters and digits only, at most 40. The three
files exist already (empty) and are registered in `src/three/props/index.js`.

You may place any kind that already exists and is not Parisian or London-only: trees and beds
from `fine/garden.js`, `fine/parkLife.js`, and from `fine/street.js` `pigeons`, `benchPeople`,
`flowerStall`, `marketStall`, `cafeTables`, `bollards`, `bikeRack`, `streetClock`, `painter`,
`balloonSeller`; `hill` for relief; from London `squirrel`, `deckChairs`, `umbrellaFolk`.
Look at a kind in the viewer before you place it.

## What the whole city shares (`newyork/common.js`)

| Kind | Arguments | What it is (size in tiles) |
| --- | --- | --- |
| `nycCab` | `path` or none, `seed` | Yellow taxi, 0.2 long, a roof light, checker stripe. With `path` it drives; without, it waits with its door open or its driver leaning out, by seed. |
| `nycBrownstones` | `length` 1.2, `n` 4, `seed`, `style` | A row of houses along its X, fronts to +z, about 0.2 deep, 0.3 to 0.6 tall, no two alike. `style`: `brownstone` (stoops, bay fronts, cornices), `tenement` (brick with zigzag fire escapes, washing, a roof water tower), `castiron` (tall arched windows, loft fronts), `deli` (shopfronts with striped awnings, fruit stands, flats above). Quirks by seed: a cat on a fire escape, pigeons on a cornice, a rooftop garden, a saxophone player on a stoop. |
| `nycTowers` | `length` 1.0, `n` 3, `seed` | A backdrop row of slim skyscrapers along its X, 0.5 to 0.9 tall, each a different crown (stepped, spire, slab, glass wedge), roof tanks and antennas. For a face's far edge. |
| `nycWaterTower` | `seed` | A wooden roof tank on iron legs with a conical cap, 0.12 tall. |
| `nycHydrant` | `open` false | A fire hydrant; `open` and it sprays an arc of water with children jumping through it. |
| `nycCart` | `kind`, `seed` | A street cart with its seller under an umbrella: `hotdog`, `pretzel`, `halal`, `icecream`, `coffee`. |
| `nycSubway` | | Steps down into the pavement, green railings, two globe lamps. No signs. |
| `nycSteam` | | An orange-and-white striped chimney over a manhole, puffing steam. |
| `nycLight` | `kind` 0 to 2 | 0 a yellow traffic light on a curved mast, 1 a bishop-crook street lamp, 2 a walk signal on a pole. |
| `nycMailbox` | | A round-topped blue mailbox. |
| `nycNewsstand` | `seed` | A green kiosk hung with magazines (colour blocks), the seller inside. |
| `nycFolk` | `kind`, `n` 1, `seed` | New Yorkers: `dogwalker` (six dogs, six leads), `jogger`, `courier` on a bike, `suit` with coffee, `skater`, `busker` (sax, drums on buckets or a violin), `tourist` with a camera. |
| `nycFerry` | `path`, `seed` | The orange harbour ferry, 0.42 long, people at the rail. Floats. |
| `nycBoat` | `kind`, `path`, `seed` | `tug`, `sail`, `watertaxi` (yellow), `barge`. Floats. |
| `nycSchoolBus` | `path` | A yellow school bus, 0.3 long, faces at the windows. |
| `nycCourt` | `seed` | A caged basketball court, 0.4 by 0.26, a game going on. |

## Checking: no Chrome

`tools/shot.mjs` is switched off and must stay off: starting Chrome from a script locked the
user's Windows account. Take every still in the app's Browser pane, in a tab of your own
(`tabs_create`, then pass its `tabId` to every browser call), the way "Checking" in
`docs/london.md` describes. Keep page loads down: one load, several stills. New York is level 1:
`http://localhost:5210/index.html?dev&level=1`.
