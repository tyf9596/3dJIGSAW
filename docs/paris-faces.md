# Dressing the faces of Paris

The five cross levels of Paris (levels 1 to 5) and the four squares were laid out when the props
were plain: a landmark, a few trees and lamps, a little scene. The props have since been rebuilt
much finer (`src/three/props/fine/`), and there are many new small ones. This pass makes every
face as rich as its landmark: it is the user's main wish for this round.

Read first: `docs/modelling.md` (how a prop is built), then in `docs/london.md` the section
**What a face needs** (it holds for Paris, colours apart) and **Checking**.

## What the user asked for (their words)

"我们现在文件大小都很小，那你就要尽量在建模上把细节丰富起来！这点很重要。你现在做了大的景物的细节，
其实小的物体上也可以更生动或者更有特点，尽量避免一个面上太多相近物体的复用（比如公园啊啥的大片绿地
这种就不好，你再类比检查检查），小剧场的动画注意不要有奇怪的穿模行为"

1. Rich modelling, and on the small things as much as on the big ones: each small thing with an
   outline of its own and something happening on it.
2. No face made of near-identical things repeated. Their example is a park that is one big lawn;
   by the same reasoning: four identical lamps on the corners of a square, three casks or
   macarons or towers that are copies, a border of the same tree, two fountains alike, the same
   house row on three sides, the same boat on every reach of the river.
3. Nothing in a little scene may pass through anything else.
4. Earlier: art that never looks crude or cheap; drama rather than things going round and round;
   small animals about. No letters, digits or logos on models; nothing copied from another game (a
   small nod to a figure from a film is welcome: the user said "可以用影视里的没关系"). Do not change shading or materials: the answer is always in the shapes and the layout.

## How the faces are written

`tools/city/build.py` plans the whole city (river, roads, kerbs) and holds the bones of every
face: a function for each (`louvre()`, `eiffel()`, …; many start from the old scenes with
`old(level, face)`). Do not edit it. The dressing is written apart, one file for each level:

| Level | Game level | Dressing file | Props file | Kind prefix |
| --- | --- | --- | --- | --- |
| H Heart of Paris | 1 | `tools/city/paris_faces/h.py` | `src/three/props/fine/heart.js` | `heart` |
| E The East | 2 | `tools/city/paris_faces/e.py` | `src/three/props/fine/east.js` | `east` |
| W The West | 3 | `tools/city/paris_faces/w.py` | `src/three/props/fine/west.js` | `west` |
| S The South | 4 | `tools/city/paris_faces/s.py` | `src/three/props/fine/south.js` | `south` |
| N The North | 5 | `tools/city/paris_faces/n.py` | `src/three/props/fine/north.js` | `north` |
| the four squares | (flat city) | `tools/city/paris_faces/squares.py` | `src/three/props/fine/places.js` | `place` |

A worker owns its two files and writes nowhere else.

```python
# tools/city/paris_faces/h.py
from shapely.geometry import Point, box as sbox
from engine import P, blob, disc, grove, patch, rect, row, strip

def T(b, face):                      # one function for each face letter: T F B L R D
    # b is the face's Block as build.py made it; coordinates are the face's own, -1 to 1
    b.drop('streetLamp', near=(0.6, 0.6))          # take something away (it must exist)
    b.move('boat', to=(-0.3, 0.8), rot=180)        # move the one match (near=(x, z) picks among several)
    for o in b.find('planeTree'):                  # or change things in place
        o.setdefault('args', {})['seed'] = int(o['x'] * 10) % 7
    b.add(P('heartBouquiniste', 0.4, 0.5, 90, seed=2),      # kind, x, z, rot, s=, y=, reach=, **args
          P('newsKiosk', -0.5, 0.52),
          patch(rect(-0.9, 0.2, -0.3, 0.4), '#e9dcc0', h=0.005),
          strip([(-0.9, 0.5), (0.9, 0.5)], 0.07, '#f1e3c2'))
    face.keep.append(sbox(-0.2, -0.2, 0.2, 0.2))   # a shape no road is drawn on
    face.style['rivoli'] = dict(color='#d8cfe6', w=0.2)     # restyle a road here (None refuses it)
```

For a square the function is named `opera`, `republique`, `invalides` or `italie`.

- Read your faces' functions in `build.py` to see what is there and why (comments say which
  things belong to the little scene and must stay where they are).
- `python tools/city/build.py --only H` (your level's letter, or `squares`) writes your level's
  scene. A function that fails leaves its face as it was and prints a PROBLEM. Never run it
  without `--only`.
- `reach`: how far a thing spreads from its origin (default 0.24); give it for anything bigger.
- Water: where the river crosses a face, the land is cut for you; a thing with `level = 'water'`
  in its props file floats. Do not put land things on the water; look at the still.
- Your props file holds the bespoke small things of your faces, each kind starting with your
  prefix (`heartBouquiniste`, `northAccordionist`). Up to about 700 triangles for a small thing.
- Mending a little scene: the scenes are in `src/three/props/finales.js`, `finalesCentre.js` and
  `finalesOuter.js`, which you must not edit (four other workers would collide there). If one
  clips and moving the things round it does not cure it, copy its function into your own props
  file under the same name and mend it there: your file is loaded after those and wins. Say so in
  your report.

## What exists to place

`grep -n "^export function" src/three/props/fine/*.js` lists every fine kind; look at one with
`http://localhost:5210/viewer.html?file=fine/garden.js&kind=topiary&save=view-topiary` (add
`&args={"seed":3}` URL-encoded for arguments) before placing it. The most useful:

- `fine/garden.js`: `planeTree`, `blossomTree`, `poplar`, `chestnut`, `willow`, `cypress`,
  `cedar` (all by `seed`), `grove` (`kind`: round, blossom, pine, palm, mixed, poplar, …),
  `topiary` (seed: cone, ball, spiral, tiers), `tubTree` (`kind` orange, palm, laurel, lemon),
  `flowerBed`, `roseBed`, `parterre` (`shape` round, scroll, diamond, star), `hedge` (with
  `arch`), `pergola`, `rockery`, `vegPatch`, `reedBank`.
- `fine/parkLife.js`: `statue`, `bandstand`, `greenChairs`, `picnic`, `playground`,
  `puppetTheatre`, `beehives`, `swans`, `ducksLine`, `ducksAfloat`, `peacock`, `dogWalker`,
  `jogger`, and more as they are written.
- `fine/street.js`: `boat`, `rowboat`, `barge`, `morrisColumn`, `wallaceFountain`, `newsKiosk`,
  `metroEntrance`, `bollards`, `bikeRack`, `scooter`, `flowerStall`, `marketStall`, `crepeCart`,
  `postBox`, `streetClock`, and more as they are written (`streetLamp`, `bookstalls`, `pigeons`,
  `benchPeople`, `painter` … come from the older files until then, under the same names).
- `fine/parisFair.js`, `fine/sport.js`, `fine/tableFood.js`, `fine/tableArts.js`: the fair, the
  games and the two families of still-life things.

Several of those files are still being finished: a kind may get finer under you, which is fine.
Read the arguments of a kind in its file: most take a `seed`, a `kind` or a colour, and that is
how the same thing is made different each time it stands on a face.

## What to do on each face

1. Look at it in the game first (`index.html?dev&level=N`, the stills as in docs/london.md
   **Checking**; name your stills `paris-<level letter>-<face>-…`) and write down what is thin,
   what repeats, what is a plain field of one colour, and whether the little scene clips.
2. Vary what repeats (seed, kind, scale, colour) or replace some of it with other things.
3. Add what belongs to this place and to no other: three to six small things, each with a detail
   that makes someone smile, some of them your own in your props file. People and animals doing
   something. Things that cross the seams of the four tiles (x=0 and z=0).
4. Break up plain ground: paths, paving of a second tone, beds, a kerb, a bank, relief.
5. Leave the landmark and the scene the stars: do not crowd them, do not hide them from the south
   (tall things belong on the far side, z < 0), keep roads and water clear. A still life (the
   breakfast table, the pastry shop, the couturier's table) is dressed with table things, not
   with street things.
6. Play the face's little scene at five moments or more (`shots.finale`, `shots.after`) and look
   for parts passing through each other or through what you added.
7. Look again; compare with your first still; be hard on it.

Whole city: `await shots.whole(); await shots.city('paris-city', 0, 0, 22, 55, 0)` shows the flat
city with every level finished (squares included): the squares worker checks there.
