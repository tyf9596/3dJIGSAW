# Working rules for the New York and Japan workers (2026-12-08)

You are one of several workers building a chapter of a 3D jigsaw game in
`C:\ClaudeWorkSpace\games\jigsaw-3d` (three.js, plain ES modules, no build). Cube levels unfold
into one flat city per chapter. Paris and London are finished; you build part of New York
(chapter 1) or Japan (chapter 2).

## Read first

1. `docs/modelling.md`: how a prop is made (builder contract, `live`, `tick`, kit parts,
   triangle budgets, the viewer). Ignore its section on `tools/shot.mjs`: see "Browser" below.
2. `docs/london.md`, from "Writing a faces module" to the end: how a faces module is written,
   what a face needs, how to check. Everything there holds for your city, with your city's
   script and folders in place of London's.
3. Your city's plan: `docs/newyork.md` or `docs/japan.md`: what stands on each face, what
   crosses it, the shared kit, who owns which file.
4. A finished London pair to see the standard expected: `tools/city/london_faces/wm.py` with
   `src/three/props/london/westminster.js`.

## The user's standing rules (their words)

- "我们现在文件大小都很小，那你就要尽量在建模上把细节丰富起来！这点很重要": rich modelling detail.
- "小的物体上也可以更生动或者更有特点": small things lively, each with a quirk of its own.
- "尽量避免一个面上太多相近物体的复用（比如公园啊啥的大片绿地这种就不好）": no face made of one
  thing repeated; no plain lawns or plain paving.
- "小剧场的动画注意不要有奇怪的穿模行为": in the little scenes nothing passes through anything.
- "美术的审美一定要好不能太粗糙廉价": it must look polished, never crude or cheap.
- "面少，但是有个性有辨识度，而且有明确的拼图线索"; "高的更高，绿的更绿，起伏明显，风格化突出".
- Every word in the game is English. No letters, digits or written characters of any script on
  any model; no brand names or logos; nothing copied from another game.

## Browser: never Chrome

Do NOT run `tools/shot.mjs`, and never start Chrome or Edge in any other way (no puppeteer, no
headless browser, no `start chrome`). Launching Chrome from scripts locked the user's Windows
account several times; the tool now refuses to run. Take stills in the app's Browser pane:

- Open ONE tab of your own with `mcp__Claude_Browser__tabs_create` and pass its `tabId` to every
  browser call; reuse it all the way through; close it with `mcp__Claude_Browser__tabs_close`
  when you are done. Never use a tab you did not create.
- Do not call `preview_start`, `preview_stop` or `resize_window`. The dev server is already
  running at http://localhost:5210. If a page does not answer, wait a few seconds and load it
  again.
- Keep page loads down: one load, then several stills (at most six per `javascript_tool` call).
  Prefer the viewer for single props:
  `http://localhost:5210/viewer.html?file=<folder>/<file>.js&kind=NAME&save=view-NAME`
  then read `captures/view-NAME.png` with the Read tool.
- Stills of faces and scenes: `docs/london.md`, "Checking" (`shots.pump`, `shots.solve`,
  `game.layer.focusFace`, `shots.snap`, `shots.finale`, `shots.after`, `cheats.missing()`).
  With the pane hidden the game clock stands still: always drive time with `shots.pump`.
  Several timed stills in one replay drift later than labelled: restart the replay
  (`shots.finale`) before each moment you check.
- Level numbers: 1 My Home (New York), 2 Tokyo, 3 Kyoto.

## Ownership

Write only the files your brief names. Another worker's file has a problem: say so in your
report; do not edit it. Do not run a city script without `--only <KEY>` (`newyork.py --only
NY`, `japan.py --only TK` or `--only KY`); two workers share a level, and `--only` rewrites that
level's scene from both modules, which is fine. Do not touch `levels/index.json`, `src/` outside
your props file, or anything of Paris or London. Do not commit to git.

The shared kit of your city is being written at the same time as the faces. If a kit kind is
not there yet when you need it, go on with your own props and come back to it;
`cheats.missing()` lists kinds a scene names that nothing builds yet. Syntax check:
`node --input-type=module --check < src/three/props/<folder>/<file>.js`.

## Done means

- Every face of yours dressed as the plan says, looked at in stills from at least two
  directions, and nothing on it plain or repeated.
- Its little scene checked at four or more moments for parts passing through each other.
- `cheats.missing()` empty for your kinds, no console errors from your file.
- A report of at most 200 words: each face in one line, each little scene in one line, the
  triangle count of your three biggest props, anything not up to standard or not checked, and
  the paths of the stills (in `captures/`) that show your faces best.
