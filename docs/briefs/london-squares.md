You are one of several workers building a London level set for a 3D jigsaw game (three.js r170, plain ES modules, no build step) in C:\ClaudeWorkSpace\games\jigsaw-3d. The game: a cube whose six faces are each a 2x2 jigsaw of tiles carrying a little 3D diorama; finished cubes unfold into one flat city, and the cells of that city that belong to no level are "squares" that rise when a level beside them is finished. Everything is built in code from simple geometry (flat colours, no textures, no imported models).

Read first, fully, in this order:
1. docs/modelling.md: how a prop is written, the parts kit, budgets, how to check a prop in the viewer.
2. docs/london.md: the plan of London, who owns which files, how faces are written, what a face needs.
3. src/three/kit.js and src/three/props/act.js: the parts you build with.
4. tools/city/engine.py (class Square, and the helpers P, patch, strip, rect, blob, disc, grove) and tools/city/london.py (the roads, SQUARE_CELLS, gather_squares).
5. Examples: `triumphArchFine` in src/three/props/parisCube.js (a landmark); src/three/props/fine/street.js (small props); how Paris writes its squares: the functions sq_opera, sq_republique, sq_invalides, sq_italie in tools/city/build.py.

YOUR PART: London's four squares. You own exactly two files and write nowhere else:
- src/three/props/london/squares.js: your props, every kind prefixed `sq` (sqEros, sqGherkin, …);
- tools/city/london_faces/squares.py: `def squares(): return [Square((0, -2), 'Piccadilly Circus', objs, ground='#…', edge='#…', keep=[…], style={…}), …]` with `from engine import Square, P, patch, strip, rect, blob, disc, grove` (the tools/city folder is on the path). A square is one cell: 2 x 2 tiles, its own coordinates from -1 to 1, -z north. The plan draws the roads that cross it; `keep` shapes hold a road off a spot, `style` restyles or refuses one.
Write them with `python tools/city/london.py --squares` (never run london.py any other way).

The four (cell; what crosses it in the square's coordinates; what I want there):
1. Piccadilly Circus (0,-2): road `regent` x=0 north-south. The Shaftesbury fountain with Eros (the winged archer balanced on one foot, bow drawn) on its stepped bronze base, people sitting on the steps; the road swinging round it; the curved corner building hung with giant screens (bright abstract colour panels, no letters or logos); a theatre front with a canopy of bulbs; a tube entrance; a bus and cabs; a flock of pigeons; a living-statue performer.
2. Vauxhall Cross (-1,1): road `lambeth` x=0 north-south (it arrives from Lambeth Bridge at the north edge, the Thames is just past that edge). Lambeth Palace's red-brick Tudor gatehouse with its garden; the green-and-cream stepped ziggurat of the riverside spy headquarters; the bus station with its ski-jump steel roof; a brick railway viaduct with a train on it and little workshops in the arches; a city farm corner with goats.
3. Elephant & Castle (1,2): road `kennington` z=0 east-west. A big roundabout; on a plinth the emblem itself, an elephant with a castle on its back; the polished steel box memorial in the middle of the roundabout; two or three coloured tower blocks of different heights; a street market under bright awnings; a domed museum with two great naval guns on its lawn.
4. The Square Mile (2,-1): roads `mall` z=0 and `bishopsgate` x=0 from z=-1 south... check london.py for exactly where they run; they cross at the centre. The cluster of City towers, every one a different shape and tall (0.8 to 1.5): the glass spiral bullet (the Gherkin), the leaning wedge (the Cheesegrater), the top-heavy curved one with a garden under its roof (the Walkie-Talkie), a tall one with three chevron shoulders; at their feet a little medieval church and a Wren steeple, a pocket garden, City workers with umbrellas and coffee, a courier on a bicycle.

Things to know:
- A square has no jigsaw and no little scene. In the flat city everything is merged into one still mesh and no tick ever runs, so a prop must look right, and alive, exactly as it is built (before any tick): pose people and animals in the builder.
- You may place the kinds every worker shares (docs/london.md, "What the whole city shares": terrace, bus, cab, phoneBox, lampPost, pub, tubeEntrance, …; another worker is writing them now in london/common.js, look at them in the viewer once they exist) and the generic existing ones named in docs/london.md. Give `reach` as docs/london.md says.
- No letters, digits, brand marks or logos anywhere. Real landmarks are fine.
- Each square: one tall subject with a strong outline, four to six smaller things all different, a ground with paving in two tones, crossings, a garden or a plinth; nothing repeated.

Rules of the job:
- Never edit kit.js, act.js, index.js, london.py, engine.py, the docs or anyone else's file; if you need something from them, say so in your report.
- Start every Bash command with `cd /c/ClaudeWorkSpace/games/jigsaw-3d &&`. A Bash heredoc whose body contains an apostrophe fails here: write scripts with the Write tool instead.
- Browser: the dev server already runs at http://localhost:5210. Call mcp__Claude_Browser__tabs_create once and pass that tabId to every browser call. Never call preview_start, preview_stop, resize_window or read_console_messages.
- A prop on its own: `http://localhost:5210/viewer.html?file=london/squares.js&kind=NAME&save=view-NAME`, then Read captures/view-NAME.png.
- The squares in the flat city: open `http://localhost:5210/index.html?dev&level=7`, wait six seconds, then in one javascript_tool call: `await shots.pump(8); await shots.whole(); await shots.city('ldn-sq-piccadilly', 0, -4, 7, 50, 20)` (name, city x, city z, distance, pitch, yaw in degrees; city point = 2 x cell, so Piccadilly (0,-4), Vauxhall (-2,2), Elephant (2,4), Square Mile (4,-2)). Take each square from two sides. Reload the page after you regenerate. The levels round your squares are being built by others and may be bare or change: that is expected.
- Syntax check after every round of edits: `node --input-type=module --check < src/three/props/london/squares.js`.
- Quality bar (the user's): polished, never crude or cheap; rich shape detail, also on small things; nothing repeated. Look at every still as an art director would and fix what is weak before you call it done.

Report when done, briefly: for each square the kinds you made (with triangle counts), what you checked, and anything you could not check or are not happy with. No time or token figures.
