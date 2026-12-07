# London

The second city of the game: seven levels (six cubes and one brick) that unfold into one flat
London, the way the six Paris levels unfold into Paris. This file is the plan and the working
rules for whoever builds a part of it. Read `docs/modelling.md` first: it says how a prop is made,
what it has to look like and how to check it. Everything there holds here.

## What the user asked for (their words)

- "再做一组伦敦主题的关卡，也做个7-8关".
- "我们现在文件大小都很小，那你就要尽量在建模上把细节丰富起来！这点很重要": rich modelling detail.
- "小的物体上也可以更生动或者更有特点": small things lively, each with a quirk of its own.
- "尽量避免一个面上太多相近物体的复用（比如公园啊啥的大片绿地这种就不好）": no face made of
  one thing repeated. A park is never a lawn with the same tree twelve times: it is a lake, a
  bandstand, a rose garden, riders, deck chairs, a statue, and five kinds of tree.
- "小剧场的动画注意不要有奇怪的穿模行为": in the little scenes nothing passes through anything.
- From earlier: "面少，但是有个性有辨识度，而且有明确的拼图线索" (few faces, character, clear
  jigsaw clues: things that cross the seams between tiles, so that the player sees how the four
  tiles of a face go together); "高的更高，绿的更绿，起伏明显，风格化突出"; buildings alone get
  tiring, so culture and customs are mixed in as oversized still lifes; a finished face should have
  drama, small animals, theatre.
- Ours, never a copy: real London landmarks are fine; no brand names, logos, letters or numbers
  on anything, nothing copied from another game. A small nod to a figure from a film is welcome
  (the user: "可以用影视里的没关系").

## The map

One unit is one tile. A panel (a cube face) is 2 x 2 tiles; the panel in cell (i, j) is the
square of side 2 centred on city point (2i, 2j); x runs east, z runs south. A cube level's net is
T (0,0), F (0,1), D (0,2), B (0,-1), L (-1,0), R (1,0) from its slot; the brick's is T1 (0,0),
T2 (1,0), F1 (0,1), F2 (1,1), B1 (0,-1), B2 (1,-1), L (-1,0), R (2,0), D1 (0,2), D2 (1,2).
`captures/london-plan.png` shows it all (`python tools/city/london.py --preview` redraws it).

What stands on a panel is written in the panel's own coordinates: its centre is (0, 0), it runs
from -1 to 1 both ways, -z is its far (north) edge. City x = 2i + x, city z = 2j + z.

| Level (key, slot) | Face: cell | What is there | What crosses it (panel coordinates) |
| --- | --- | --- | --- |
| 1 Westminster (WM, 0,0) | T (0,0) | Big Ben & Parliament | Thames along the south edge, z 0.58 to 1; road `regent` x=0 (Whitehall, then Westminster Bridge over the river) |
| | B (0,-1) | Buckingham Palace, The Mall, St James's Park | `mall` z=0 east-west; `regent` x=0 comes down from the north and goes on south |
| | L (-1,0) | Westminster Abbey | Thames along the south edge; `lambeth` x=0 (Lambeth Bridge) |
| | R (1,0) | The Embankment: Cleopatra's Needle, Charing Cross | Thames along the south edge, turning south-east off the bottom at x 0.7 to 1.2; `charing` x=0 from the north down to z 0.4 |
| | F (0,1) | The South Bank: the London Eye | the river is just past its north edge; `regent` x=0 (from Westminster Bridge) |
| | D (0,2) | Afternoon Tea (still life) | `regent` reaches its north edge: refuse it |
| 2 The City (CT, 2,1) | T (2,1) | St Paul's & London Bridge | Thames across the middle, z -0.16 to 0.4; `bishopsgate` x=0 (London Bridge) |
| | L (1,1) | Bankside & the Globe | Thames comes in at the top (x -0.3 to 0.2) and leaves east at z -0.3 to 0.3 |
| | R (3,1) | Tower Bridge & the Tower | Thames across the middle, z -0.28 to 0.28 |
| | B (2,0) | Bank & Leadenhall Market | `bishopsgate` x=0 |
| | F (2,2) | The Shard & Borough Market | `bishopsgate` x=0, `kennington` z=0 |
| | D (2,3) | The Pub (still life) | `bishopsgate` ends at its north edge: refuse it |
| 3 Kensington & Chelsea (KE, -2,-1) | T (-2,-1) | Hyde Park & the Serpentine | `mall` z=0 (make it Rotten Row, a sandy ride) |
| | L (-3,-1) | Albertopolis: Albert Hall, Albert Memorial, Natural History Museum | `mall` z=0 (Kensington Gore, between the Hall and the Memorial) |
| | R (-1,-1) | Hyde Park Corner: Wellington Arch, a grand store | `mall` z=0, `lambeth` x=0 from z=-1 south: they cross at the Arch |
| | B (-2,-2) | Notting Hill: painted houses, market, carnival | nothing |
| | F (-2,0) | Chelsea & the Flower Show | Thames along the south edge, z 0.58 to 1; `albert` x=0 (the Albert Bridge) |
| | D (-2,1) | Battersea Power Station | the river is just past its north edge; `albert` x=0 |
| 4 The West End (WE, 1,-3) | T (1,-3) | Covent Garden | `charing` x=0, `oxford` z=0.6 |
| | F (1,-2) | Theatreland & Chinatown | `charing` x=0 |
| | D (1,-1) | Trafalgar Square | `charing` x=0, `mall` z=0: they cross at the Column |
| | L (0,-3) | Oxford Street & Regent Street (shops) | `regent` x=0, `oxford` z=0.6 from x=-1 east |
| | R (2,-3) | The British Museum | `oxford` z=0.6 (Great Russell Street, in front of the Museum) |
| | B (1,-4) | King's Cross & St Pancras | canal basin at z -0.77 to -0.33, x -0.5 to 0.5, the canal coming in from the west at z=-0.55; `euston` z=0.64, `charing` x=0 |
| 5 North London (NL, -1,-4) | T (-1,-4) | The Zoo & Regent's Park | canal z=-0.55 (0.24 wide) right across; `euston` z=0.64 |
| | L (-2,-4) | Lord's (cricket) & Little Venice | canal from a round pool at (-0.45, -0.52) east; `euston` z=0.64 |
| | R (0,-4) | Camden Lock | canal z=-0.55 right across; `regent` x=0 (a bridge over the canal), `euston` z=0.64 |
| | B (-1,-5) | Hampstead Heath | nothing |
| | F (-1,-3) | Baker Street (still life: the detective's table) | nothing |
| | D (-1,-2) | Rain Again (still life: umbrella, bowler, wellingtons) | nothing |
| 6 South of the River (SL, -1,3) | T (-1,3) | Kew Gardens | `circular` z=-0.64, `lambeth` x=0 down to it |
| | L (-2,3) | Hampton Court: palace and maze | `circular` z=-0.64 |
| | R (0,3) | Crystal Palace: the dinosaurs | `circular` z=-0.64 |
| | B (-1,2) | Brixton | `lambeth` x=0, `kennington` z=0 from x=-1 east |
| | F (-1,4) | Strawberries & Cream (still life: Wimbledon) | nothing |
| | D (-1,5) | Richmond Park: the deer | nothing |
| 7 Greenwich (GR, brick, 5,1) | L (4,1) | Wapping Wharves | Thames across, drifting north: centre z=0 at the west edge, z=-0.38 at the east |
| | T (5,1)+(6,1) | Greenwich: the Naval College and the Cutty Sark | Thames across the north, z -0.66 to -0.1; south bank 1.1 deep; `meridian` x=-1 of the double face |
| | B (5,0)+(6,0) | Canary Wharf | `meridian` |
| | R (7,1) | The Thames Barrier, the Dome, the cable car | Thames across the north, leaving east at z -0.82 to -0.26 |
| | F (5,2)+(6,2) | Greenwich Park & the Observatory | `meridian` (the Observatory stands on it) |
| | D (5,3)+(6,3) | Longitude (still life: the navigator's table) | `meridian` |

Squares (cells that belong to no level; they rise in the flat city when a neighbour is finished):
Piccadilly Circus (0,-2), Vauxhall Cross (-1,1), Elephant & Castle (1,2), The Square Mile (2,-1).

The Thames, the canal and the roads are drawn by the plan (`tools/city/london.py`): they line
up across every seam by construction. Do not draw them yourself. A road stops at water: where
one crosses the river or the canal, there is a bridge for you to build, and its roadway should
meet the road on both banks.

## Who owns what

Each level is built by two workers, three faces each. A worker owns exactly two files and
writes nowhere else:

- `src/three/props/london/<file>.js`: its props and little scenes;
- `tools/city/london_faces/<module>.py`: what stands on its faces.

| Level | Module, props file, kind prefix | Faces | Module, props file, kind prefix | Faces |
| --- | --- | --- | --- | --- |
| WM | `wm.py`, `westminster.js`, `wm` | T B L | `wx.py`, `westminster2.js`, `wx` | R F D |
| CT | `ct.py`, `city.js`, `ct` | T L R | `cx.py`, `city2.js`, `cx` | B F D |
| KE | `ke.py`, `kensington.js`, `ke` | T L R | `kx.py`, `kensington2.js`, `kx` | B F D |
| WE | `we.py`, `westend.js`, `we` | T F D | `wz.py`, `westend2.js`, `wz` | L R B |
| NL | `nl.py`, `north.js`, `nl` | T L R | `nx.py`, `north2.js`, `nx` | B F D |
| SL | `sl.py`, `south.js`, `sl` | T L R | `sx.py`, `south2.js`, `sx` | B F D |
| GR | `gr.py`, `greenwich.js`, `gr` | L T B | `gx.py`, `greenwich2.js`, `gx` | R F D |
| all | `squares.py`, `common.js`, none | the four squares | | |

Every kind in a level's props file starts with that file's prefix (`wmBigBen`, `wxTeapot`):
all kinds of the game share one list of names, and two files must never define the same one.
A kind is letters and digits only, at most 40. `common.js` holds what the whole city shares and
is the only London file whose kinds have no prefix (list below).

You may also place any kind that already exists: the generic ones from Paris are good in London
(`src/three/props/fine/garden.js` trees and beds, `fine/parkLife.js`, and from `fine/street.js`
the ones that are not Parisian: `pigeons`, `benchPeople`, `flowerStall`, `marketStall`,
`cafeTables`, `bollards`, `bikeRack`, `streetClock`, `painter`, `balloonSeller`; `hill` for
relief). Not the Parisian ones (`houseRow`, `streetLamp`, `morrisColumn`, `wallaceFountain`,
`metroEntrance`, `newsKiosk`, `cornerCafe`, `fountain`): London has its own in `common.js`.
Look at a kind in the viewer before you place it.

## What the whole city shares (`common.js`)

Written by one worker while the levels are being built; place them by name, and look at them in
the viewer once they exist (`viewer.html?file=london/common.js&kind=terrace`). If one is not
there yet when you need to look, go on with your own props and come back.

| Kind | Arguments | What it is (size in tiles) |
| --- | --- | --- |
| `terrace` | `length` 1.2, `n` 4, `seed` 1, `style` | A row of London houses along its X, fronts to +z, about 0.2 deep, 0.3 to 0.55 tall, no two alike. `style`: `georgian` (brown brick, white sashes, fanlights, area railings), `stucco` (white, porches with columns), `victorian` (red brick, bay windows, gables), `mews` (low, coloured doors, flower tubs), `shops` (shopfronts with awnings below, flats above), `pastel` (Notting Hill colours), `warehouse` (dock warehouses with hoists), `tudor` (black-and-white timber). Chimney pots, a cat, washing, smoke by seed. |
| `bus` | `path` [[x,z],…] or none, `color`, `seed` | Red double-decker, 0.34 long, 0.17 tall, people on the top deck. With `path` (points relative to its origin, a closed loop or a there-and-back line) it drives round it; without, it stands at a stop. |
| `cab` | `path`, `color` | Black cab, 0.2 long. |
| `phoneBox` | `seed` | Red telephone kiosk, 0.07 square, 0.19 tall; by seed somebody is inside. |
| `pillarBox` | | Red pillar box, 0.11 tall. |
| `lampPost` | `kind` 0 to 3 | 0 the Embankment lamp with dolphins, 1 three globes, 2 a gas lamp with its ladder bar, 3 a plain modern one. About 0.26 tall. |
| `guard` | `n` 1, `march` false, `mounted` false, `seed` | King's Guards: red tunic, bearskin. `n` in a rank; `march` and they pace to and fro; `mounted` on a horse with a plumed helmet instead. |
| `bobby` | `seed` | A constable in a tall helmet. |
| `umbrellaFolk` | `n` 3, `seed` | People under umbrellas of different colours, one of them blown inside out. |
| `squareGarden` | `w` 0.7, `d` 0.5, `seed` | A London garden square: railings, a lawn, plane trees, a statue or a pond, a bench with someone on it. |
| `londonPlane` | `seed` | A plane tree in an iron guard, pollarded or full by seed. |
| `pub` | `seed`, `corner` false | A pub: tiled front, hanging baskets, lanterns, a painted sign with a picture (no letters), drinkers at a barrel outside. 0.3 wide, 0.36 tall. |
| `thamesBoat` | `kind`, `path`, `seed` | On the water. `kind`: `barge` (a sailing barge with red-brown sails), `tug`, `cruiser` (a trip boat with people on deck), `clipper` (a fast catamaran), `rowers` (an eight with its cox), `police`. With `path` it sails it; without, it rides at its mooring. |
| `ironBridge` | `length` 0.6, `color`, `arches` 3, `lamps` true | A plain road bridge along its X, roadway 0.2 wide at bank level, low iron arches on stone piers, standing on the river bed. For bridges that are not somebody's landmark. |
| `tubeEntrance` | | Steps down into the pavement with railings and a blue lamp on a post. No roundel. |
| `deckChairs` | `n` 3, `seed` | Striped park deck chairs, some with sleepers under newspapers. |
| `squirrel` | `seed` | A grey squirrel, sitting up, with a tick that makes it look round. |
| `urbanFox` | `seed` | A fox trotting or curled on a wall. |

## Writing a faces module

```python
# tools/city/london_faces/wm.py
from shapely.geometry import Point, box as sbox
from engine import P, Panel, blob, disc, double, grove, patch, rect, row, strip

FACES = {
    'T': dict(name='Big Ben & Parliament', ground='#efe4cf', edge='#b9aa8f',
              blurb='The bell is Big Ben; the tower is the Elizabeth Tower. It has kept time since 1859.'),
}

def panels():
    t = [
        P('wmParliament', -0.1, -0.2, reach=1),          # kind, x, z, rot=0, s=None, y=None, reach=None, **args
        P('wmWestminsterBridge', 0, 0.79),
        P('bus', 0, 0.2, path=[[0, -0.9], [0, 0.95]]),
        P('lampPost', -0.6, 0.45, kind=0),
        patch(rect(-0.9, -0.9, -0.3, -0.5), '#63c96a', h=0.012),   # a lawn: flat colour, h its thickness
        strip([(-0.9, 0.5), (0.9, 0.5)], 0.08, '#f1e3c2'),         # a path: points, width, colour
        P('wmBigBenScene', 0, 0, reach=1),               # the face's little scene, at the face centre
    ]
    return [
        Panel('WM', 'T', t, land='#efe4cf',
              keep=[sbox(-0.7, -0.6, 0.5, 0.1)],         # shapes no road is drawn on (under a building)
              style={'regent': dict(color='#d8cfe6', w=0.24)}),   # restyle a road here; None refuses it
        # … one Panel for each of your panels
    ]
```

- `Panel(level, panel, objs, land=colour, ponds=[shapes], keep=[shapes], style={road: dict or None})`.
  Where the river or the canal crosses your panel its land is cut for you, in the colour `land`
  (or `land=lambda piece: colour` to colour each bank by its shape). `ponds` are waters of your
  own (a lake, a dock), as shapely shapes in panel coordinates: `blob(cx, cz, rx, rz, wobble=0.15)`
  makes an uneven oval; boats float in them.
- A double face of the brick is written as one: `double('GR', 'T', objs, ponds=…, keep=…, land=…)`
  returns its two panels; coordinates then run x -2 to 2, z -1 to 1.
- `reach`: how far the thing spreads from its origin, in tiles, after scaling. Left out it is
  0.24. Give it for anything bigger, or the neighbouring tiles will not draw their part of it. A
  thing that fills a face, standing at the face centre: `reach=1` exactly (the face's four tiles
  and no others). `terrace` and the flat shapes work theirs out.
- `y` lifts a thing (0 is the pavement). Kinds that float say so themselves (`thing.level =
  'water'` after the function in the props file): give them a place on the water.
- Run `python tools/city/london.py --only WM` (your level's key): it writes your level's scene
  and tells you of any PROBLEM in your module. Never run it without `--only`.
- A still life (Afternoon Tea, The Pub, …) refuses every road that reaches it:
  `style={'regent': None}`, and has a ground of its own (a tablecloth, a bar top, a desk).

## What a face needs

1. One subject, recognisable in a second, standing big: pushed proportions, a strong outline.
   Up to about 8,000 triangles for it.
2. Three to six smaller things round it that belong to this place and to no other, each with a
   detail that makes someone smile, all different from each other. If something appears more
   than once on the face it varies by `seed` or `kind`.
3. Things that cross the seams between the four tiles (x=0 and z=0 of the panel): the subject
   itself, a path, a bridge, a lake, a long building, a row of flags. A tile must not be
   interchangeable with another.
4. A ground that is not one flat colour: paving of a second tone, lawns, paths, a square, a
   bank, a bed of flowers (`patch`, `strip`, `disc`), relief where the place has it (`hill`).
5. One little scene that starts when the face is finished (`env.since` from 0 up; see
   `src/three/props/act.js` and the scenes in `finalesCentre.js`): 6 to 10 seconds of small
   theatre with a beginning and an end, then a calm loop. A scene is a prop placed at the face
   centre with `reach=1`; every tile of the face builds its own copy and shows the part on it, so
   it must be a pure function of `env.since` and `env.t`. Nothing in it may pass through a
   building, a person, the ground or the water: follow the moving parts through the whole run.
6. Colour: London is Portland stone cream, brown and red brick, slate, bronze green, pillar-box
   red and a great deal of park green; keep each face to a small palette and let its neighbour
   differ. Saturated and clean, never muddy.

## Checking

- A prop on its own: `http://localhost:5210/viewer.html?file=london/<file>.js&kind=NAME&save=view-NAME`
  (see `docs/modelling.md`); read `captures/view-NAME.png`.
- Your faces in the game: open `http://localhost:5210/index.html?dev&level=N` in your own tab
  (N: Westminster 7, City 8, Kensington 9, West End 10, North 11, South 12, Greenwich 13), wait
  six seconds, then in one `javascript_tool` call:
  `await shots.pump(8); shots.solve(); await shots.pump(2); game.layer.focusFace(F, 0.3); await shots.pump(1.2); await shots.snap('ldn-KEY-face');`
  where F is the face's number in the level (`game.solid.faces.indexOf('T')`).
  `cheats.missing()` lists kinds the scene names that nothing builds.
  The scene: `await shots.finale('T', 3, 'ldn-KEY-T-3s')` plays the face's finish and saves a
  still after 3 seconds; `await shots.after(2, 'name')` goes on from there. Take at least four
  moments of every scene and look for parts passing through each other.
  At most six stills in one call; reload the page after you regenerate the scene.
- Prefer the headless browser, `node tools/shot.mjs` (docs/modelling.md, last section): a browser
  of your own for every call, no tab needed. Everything above works in it unchanged.
- If you do use the Browser pane: only your own tab (`tabs_create`, then pass its `tabId` to every browser call). Do not call
  `preview_start`, `preview_stop`, `resize_window` or `read_console_messages`. If the page does
  not answer, the server may be restarting: wait a few seconds and load it again.
- Syntax: `node --input-type=module --check < src/three/props/london/<file>.js`.
- A file with a syntax error loses all its props in the game (the others still load): if
  `cheats.missing()` lists everything of yours, that is why.
