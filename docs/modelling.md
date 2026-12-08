# Modelling the props

How the code-built models of the cube levels are made, and what they have to look like. Read
`src/three/kit.js` (all of it) and the three finished examples before writing a model:
`triumphArchFine` in `src/three/props/parisCube.js`, `observatoryFine` in
`src/three/props/parisMore.js`, `buildHouseFine` in `src/three/props/parisCity.js`.

## What the user asked for

- "美术的审美一定要好不能太粗糙廉价": polished, never crude.
- "面少，但是有个性有辨识度": few faces, but character, and recognisable at a glance.
- "高的更高，绿的更绿，起伏明显，风格化突出": push the proportions, the colour and the relief.
- "尽量在建模上把细节丰富起来！这点很重要": rich detail matters, on small things as much as on big ones.
- "小的物体上也可以更生动或者更有特点": a small thing should have a life or a quirk of its own.
- Not wanted: changes of shading or material as the answer to "dull", generated meshes, textures.

So: the detail is in the SHAPE. A building is told apart by its outline and its openings; a small
thing by its outline and by one thing happening on it.

## The contract of a prop

```js
export function thing({ someArg = 1 } = {}) {   // called with the scene's args, or {}
  const g = group();                             // stands on y = 0, front toward +z
  g.add(P(G.box(0.2, 0.1, 0.2), '#f8ead0', 0, 0.05, 0));
  g.userData.tick = (env, phase) => { ... };     // optional: env.t seconds, env.since (see below)
  return g;
}
```

- Units: one tile is 1 x 1, a face of the cube is 2 x 2. A peg person is 0.16 tall. Landmarks are
  0.5 to 1.2 across and up to about 1.3 tall: heights are pushed well past true scale.
- Colours are flat: `P(geometry, '#hex', x, y, z, { r: [rx, ry, rz], s: scale | [sx, sy, sz], noCast })`.
  A hex string gets the shared flat-shaded Lambert material. `mat(hex, { emissive, emissiveIntensity })`
  and `glow(hex, emissive, strength)` for glass and gilding. No textures, no letters, no logos.
- Everything that does not move is merged per tile into one mesh by colour, so static parts cost
  triangles, not draw calls. Keep closed solids: a tile cuts the model at its edge and the cut
  shows the inside.
- A prop that crosses tiles is built once per tile it touches (up to four copies).
- Geometry is cached: go through `G.*`, `geo(key, make)`, and the parts below, which all cache by
  their arguments. Round odd numbers (`Math.round(v * 1000) / 1000`) so that keys repeat.

## Parts (all in kit.js)

- `G.box(w,h,d)`, `G.cyl(rTop,rBottom,h,seg)`, `G.cone(r,h,seg)`, `G.sph(r,w,h)`, `G.dome(r,w,h)`,
  `G.ico(r,detail)`, `G.dod(r)`, `G.tor(R,r,tube,seg,arc)`.
- `frustum(w0,d0,w1,d1,h,ox,oz)`: a block from one rectangle up to another (mansards, tapers).
- `ridgeRoof(w,d,h,hip)`: a ridge roof, ridge along Z; `hip` pulls the ridge ends in.
- `archWall(length,y0,y1,depth,[[cx,r,spring],…])`: a wall with arches cut up from its foot.
- `pierced(w,h,depth,holes,crown)`: a wall front with real openings, to set 0.001 in front of a
  dark plate; holes `[x,y,width,height,kind]` (0 square, 1 arched, 2 round); `crown` a gable or
  pediment line. `openings(w,cols,rows,{y,pitch,wide,tall,kinds,margin,skip})` makes the holes of
  a wall with rows of windows.
- `turned(profile,seg,arc,start)`: a lathe of `[radius,y]` points: domes, urns, bollards, bells.
- `squareDome(w,d,profile)`: a curved roof over a rectangle.
- `column(h,r,color,{x,y,z,seg,square})`: base, tapering shaft, capital.
- `bar(points,r,{closed,sides})`: a thin tube through points: chains, ribs, brackets, hoops, stems.
- `cornice(w,d,y,color,{steps,out,h})`, `dentils(length,y,z,color)`, `railing(length,h,color,{pitch,x,y,z})`:
  each returns meshes (`g.add(...cornice(...))`).
- `slab(shape,y0,height)`, `polySlab(points,y0,height,smooth)`, `roundedRect(w,d,radius)`: flat shapes.
- `warp(root,bend)`: moves every point of a finished group: taper, lean, sag, swell.
- From `props/act.js`: `personParts(body,{head,hat,x,y,z})` (static peg person), `person(...)` (a
  moving one), `fuse(key, make)`, `live(o)`, `ghost(o)`, `smooth`, `hump`, `cycle`, `sinceOf`,
  `dogParts`, `duckParts`, `flight`, `perched`, `burst`.

## What makes a model good here

1. Start from the silhouette: what tells this thing from every other on the face? Exaggerate it.
2. Real openings (`pierced`) instead of dark rectangles stuck on; mouldings where storeys meet;
   a roof that is a shape of its own; a base that sits on the ground (steps, plinth, kerb).
3. Two or three sizes of detail: the mass, the secondary forms (towers, wings, dormers), the
   small notes (finials, railings, lamps, a flag, pots, a cat). Stop before it turns to noise.
4. One thing alive on it where it fits: a person at a window, pigeons on a ledge, a flag that
   moves, smoke, a clock hand, a bobbing boat. Small moving parts are `live`.
5. Few colours per model (a wall tone, its shade, a roof tone, one accent, glass), taken from the
   file's palette so that the level holds together. Saturated, clean, never grey and muddy.
6. Not two of anything quite alike: when a prop is used several times on a face it should take a
   `seed` or `kind` argument and vary its shape, size and colour with it.

Budgets (triangles, as the viewer reports them): a landmark up to about 8,000; a middling
building or vehicle 1,500 to 3,000; street furniture, a tree, an animal 150 to 700. Under 40
unmerged (moving) meshes for a landmark, under 8 for a small thing.

## Movement and the little scenes

- `tick(env, phase)`: `env.t` is the clock in seconds; `env.since` the seconds since the prop's
  face was finished, -1 before. Movement is a pure function of those two: no state kept between
  calls, because every tile holds its own copy and the copies must agree.
- Mark what moves with `live(mesh or group)`. A prop with a tick and no live marks is left
  wholly unmerged, which is wasteful: mark the moving parts.
- Nothing may pass through anything: a moving part must clear the static parts and the ground
  over its whole path, and must not sink into or float above what it stands on. Check several
  moments, not one.

## Checking your work

`viewer.html` shows one prop under the game's lights from four sides and saves the still:

    http://localhost:5210/viewer.html?file=fine/FILE.js&kind=NAME&save=view-NAME
    …&file=fine/FILE.js        builders from this one file (what it lacks comes from the catalogue)
    …&args={"seed":3}          arguments (URL-encode the JSON)
    …&craft=0                  the version before, to compare
    …&t=2.5&since=3            the clocks its tick is given
    …&times=0,1.5,3,6          one view at four moments of `since` (for scenes)
    …&kinds=a,b,c              several props in a row
    …&zoom=1.6                 nearer

The still lands in `captures/view-NAME.png`; the page title turns to "saved …" when it is there,
and the header gives the size (w x h x d) and the triangle count. The square on the ground is one
tile; the blue peg person is the game's own, for scale.

Look at every still and criticise it as an art director would before calling a model done: is it
recognisable in one second, are the proportions bold, does anything float, overlap, flicker
(two faces in the same plane) or look pasted on, is it better than the version before?

Syntax check: `node --input-type=module --check < src/three/props/FILE.js`.

## A browser of your own: `tools/shot.mjs`

> **Switched off on 2026-12-08. Do not use it, and do not start Chrome or Edge any other way.**
> Each run started Chrome with a new profile; a Chrome with no saved answer tries a logon with an
> empty password to see whether the Windows account has one, which Windows records as a failed
> logon. Hundreds of runs locked the user's Windows account several times. Take stills in the
> app's Browser pane, in a tab of your own (see "Checking" in `docs/london.md`), and keep the
> number of page loads down: one load, several stills.

The Browser pane has only a handful of tabs, and several workers on one tab spoil each other's
stills. Use the headless browser instead: every call is a browser of its own, nobody else can
disturb it, and it needs no tab.

```
node tools/shot.mjs "viewer.html?file=fine/garden.js&kind=topiary&save=view-topiary"
node tools/shot.mjs "index.html?dev&level=1" "await shots.pump(8); shots.solve(); await shots.pump(2); game.layer.focusFace(game.solid.faces.indexOf('T'), 0.3); await shots.pump(1.2); return await shots.snap('paris-H-T')"
node tools/shot.mjs "index.html?dev&level=1" --file "$TEMP/my-shots.js"
```

- First argument: the page and its query, as you would open it on http://localhost:5210/.
  Quote it. For viewer arguments write the JSON URL-encoded (`&args=%7B%22seed%22%3A3%7D`).
- Second argument (or `--file`): the body of an async function run in the page once it has
  loaded and settled: `await` what you like and `return` what you want printed. Everything the
  docs tell you to run in a `javascript_tool` call goes here unchanged, with `return` in front of
  the last expression. For a script with quotes in it, write it to a file in `$TEMP` and pass
  `--file`.
- The stills land in `captures/` as always; read them with the Read tool. A game still shows the
  whole cube upright, so a face is small in it: for a close look use
  `await shots.close('name', x, z, { zoom: 2.6, low: 1, spin: 0 })` (x, z in the level's map
  coordinates: the face's centre is 2 * its cell offset, T at 0,0, F at 0,2, B at 0,-2, L at
  -2,0, R at 2,0, D at 0,4) after turning to the face.
- It prints PAGE PROBLEMS when the page logged errors or warnings (a prop that failed to load, a
  builder that threw): read them, they are yours to mend when they name your file.
- `--wait S` seconds before the script runs (default 6 for the game, 4 for the viewer),
  `--size WxH`, `--timeout S` (default 180, counted from when the browser starts). A viewer page
  without a script waits until the viewer has saved its sheet (its title says "saved NAME").
- The machine renders WebGL in software and can carry only a few browsers at once, so every run
  queues for one of four slots shared by all workers ("waiting for one of 4 browser slots"). A
  call may wait some minutes before it starts: give your shell call a long timeout (Bash
  `timeout: 600000`) rather than starting another run beside it, and take several stills in one
  script rather than one call per still. Each run closes its own browser when it ends.
- A still's name may hold letters, digits, `-` and `_` only (`scene-2_5`, not `scene-2.5`), or
  it is not saved.
