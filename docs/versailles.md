# Versailles: the sixth piece of Paris

The sixth and last level of Paris is a brick (two cubes long) out to the west. It used to be a
loose "Bois de Boulogne" with little on it and no road to it; it is now planned like London, by
`tools/city/versailles.py` on the engine, and it hangs on the great axis of Paris: the avenue that
runs from the Louvre through the Arc de Triomphe and La Défense carries on west, through the
Bois, up to the palace gate, through the palace and out along the Grand Canal.

Read first: `docs/modelling.md` (how a prop is built and what is asked of one), then in
`docs/london.md` the sections **Writing a faces module**, **What a face needs** and **Checking**:
all three hold here word for word, with the changes written under "What differs" below.

## What the user asked for (their words)

"我们现在文件大小都很小，那你就要尽量在建模上把细节丰富起来！这点很重要。你现在做了大的景物的细节，
其实小的物体上也可以更生动或者更有特点，尽量避免一个面上太多相近物体的复用（比如公园啊啥的大片绿地
这种就不好，你再类比检查检查），小剧场的动画注意不要有奇怪的穿模行为"

In short: rich modelling, also on the small things; no face made of one thing repeated (a big
plain lawn is the example they gave: Versailles is gardens, so this is the trap of this level);
nothing in a little scene may pass through anything else. Earlier they also asked for drama
rather than things going round and round, small animals about, and art that never looks crude
or cheap. No brand logos, letters or digits on models; nothing copied from another game (a small
nod to a figure from a film is welcome: the user said "可以用影视里的没关系").

## The map

North is -z, east is +x. A panel is 2 by 2 tiles, its own coordinates x and z from -1 to 1. Four
faces of the brick are double: two panels side by side, written as one with `double('V', face,
objs, …)`, x from -2 to 2 (west to east), z from -1 to 1.

```
              B (double)  Longchamp
 L            T (double)  Château de Versailles          R
 Grand Canal  [ palace  |  courts, gate, avenue ]        Jardin d'Acclimatation   -> La Défense, Paris
              F (double)  Les Jardins & l'Orangerie
              D (double)  Le Hameau de la Reine
```

| Face | City cells | What stands on it | What crosses it |
| --- | --- | --- | --- |
| R | (-4,-1) | Jardin d'Acclimatation: the children's garden in the Bois | `axe` z=0 right across (it comes in from La Défense at the east edge and leaves west toward the palace) |
| T | (-6,-1)+(-5,-1) | Château de Versailles: the palace stands on the west half, its three courts open to the east; the gilded gate and the Place d'Armes on the east half | `axe` z=0 right across: the avenue up to the gate. Keep it off the palace with `keep`, and restyle it inside the gate (cobbles, the black-and-white marble court) |
| L | (-7,-1) | Le Grand Canal: the Apollo fountain and the long cross of water, the axis ending in it | `axe` z=0: here it is the Tapis Vert and then water; restyle it as a lawn walk or refuse it (`style={'axe': None}`) |
| F | (-6,0)+(-5,0) | Les Jardins & l'Orangerie: parterres, the Orangerie, the fountains and groves | nothing |
| D | (-6,1)+(-5,1) | Le Hameau de la Reine: the Queen's make-believe village round its pond | nothing |
| B | (-6,-2)+(-5,-2) | Longchamp: the racecourse in the Bois | nothing |

Seams to mind: the north edge of F (z=-1) lies against the south edge of T (z=1), the south edge
of B against the north edge of T, the south edge of F against the north edge of D, with the same
x. R's east edge lies against La Défense (towers and a paved esplanade, the avenue lilac-grey).

## Who owns what

| Worker | Faces | Faces module | Props file | Kind prefix |
| --- | --- | --- | --- | --- |
| va | T, L | `tools/city/versailles_faces/va.py` | `src/three/props/fine/versailles.js` | `va` |
| vb | F, D | `tools/city/versailles_faces/vb.py` | `src/three/props/fine/versailles2.js` | `vb` |
| vc | B, R | `tools/city/versailles_faces/vc.py` | `src/three/props/fine/versailles3.js` | `vc` |

A worker writes in its two files and nowhere else. Every kind in a props file starts with its
prefix (`vaPalace`, `vbOrangerie`, `vcGrandstand`). Any kind that already exists may be placed
too, and here the Parisian ones belong: `src/three/props/fine/garden.js` (trees of eight sorts,
`topiary`, `tubTree`, `parterre`, `flowerBed`, `roseBed`, `hedge`, `pergola`, `reedBank`, …),
`fine/parkLife.js` (`statue`, `bandstand`, `greenChairs`, `picnic`, `playground`,
`puppetTheatre`, `beehives`, …), `fine/street.js` (`rowboat`, `streetLamp`, `bollards`, …),
`fine/sport.js` (`racetrack` among them: see vc). Look at a kind in the viewer before placing
it; several of those files are still being written, so a kind may get finer under you: fine.

## What differs from London

- The level key is `V`: `Panel('V', 'L', objs, …)`, `double('V', 'T', objs, …)`.
- Build: `python tools/city/versailles.py` (no `--only`: there is one level). It writes
  `levels/paris-versailles.scene.json` and prints any PROBLEM in a module. The other two workers
  run it too; a PROBLEM that names their module is theirs to mend, not yours.
- In the game it is level 6: `http://localhost:5210/index.html?dev&level=6`. The faces of the
  brick: `game.solid.faces` gives their order. A double face is seen along its length.
- Viewer: `viewer.html?file=fine/versailles.js&kind=NAME&save=view-NAME` (your own file).
- Syntax: `node --input-type=module --check < src/three/props/fine/<file>.js`.
- No river reaches this level. Every water is the face's own: `ponds=[shapes]`.
- Colour: Versailles is pale gold stone, slate blue roofs, gilding, white marble, brick rose
  (the courts and the Trianon), dark clipped green against pale gravel; the Hameau is thatch,
  timber and kitchen-garden colours; the Bois is leaf green, sand and white rails. Saturated and
  clean, never muddy.
- Gardens without repetition: clipped trees each of another cut (Versailles has dozens of
  shapes: `topiary` by seed), beds of different patterns, tubs of orange trees, palms and
  pomegranates rather than one, statues each on another plinth and in another pose, a gardener
  and his barrow, a peacock: if something stands more than twice on a face it varies each time,
  and no two of the four tiles of a panel may look interchangeable. Gravel, not lawn, is the
  ground of a French garden; grass comes as cut shapes (`patch`), each framed.
