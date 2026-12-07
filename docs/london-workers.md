# London: the brief of each worker

Each level of London is built by two workers, three faces each (docs/london.md, "Who owns what").
This file says what each of them is to make. Read `docs/modelling.md` (all of it; its last
section is the headless browser `node tools/shot.mjs`, the only way you take stills: never the
Browser pane tools), `docs/london.md` (all of it), `src/three/kit.js`, `src/three/props/act.js`,
`tools/city/engine.py` (P, patch, strip, disc, rect, blob, row, grove, Panel, double), one scene
in `src/three/props/finalesCentre.js`, and as the level of finish wanted `cathedral` in
`src/three/props/fine/parisMonuments.js` and `newsKiosk` in `fine/street.js`. Then your section
below.

For every face: one subject standing big and unmistakable (up to about 8,000 triangles), three
to six smaller things that belong to this place and no other, each with a detail that makes
someone smile; a ground that is not one flat colour; things crossing the seams of the four
tiles; and one little scene of 6 to 10 seconds (a pure function of `env.since`, placed at the
face centre with `reach=1`) with a beginning, a turn and an end, then a calm loop. The scene
ideas below are starting points: better them if you can.

The rules that are easy to break:
- Nothing stands more than twice on a face without varying (seed, kind, pose, colour); no plain
  field of one colour (a park that is one lawn is the user's own example of what is wrong); the
  four tiles of a face must not look interchangeable.
- Small things get as much care as big ones.
- Nothing in a scene may pass through a building, a figure, the ground or the water: follow every
  moving part through the whole run in stills (five moments or more) and mend what clips.
- No letters, digits or logos on models (a small nod to a figure from a film is welcome). Do not
  change shading or materials.
- You own two files (your props file and your faces module) and write nowhere else. Run
  `python tools/city/london.py --only <KEY>` only. Do not start or stop servers (the dev server
  is at http://localhost:5210). Bash: start every command with
  `cd /c/ClaudeWorkSpace/games/jigsaw-3d &&`.
- Save into your two files as you go, a prop and a face at a time: you may be cut off by a usage
  limit and resumed later.
- The shared kit (`london/common.js`: `terrace`, `bus`, `cab`, `lampPost`, `phoneBox`, …) is
  being written by another worker; if a kind is not there yet, place it anyway (it will appear)
  and go on with your own.

Order of work: the big subject of each face first (viewer stills, look hard, improve at least
once), then the layouts with their small props, then the scenes, then stills of each face in the
game and of each scene at several moments. Report at the end, short: the kinds you made with
triangle counts, the stills to look at (file names in captures/), and plainly what is not done
or not checked.

## wm: Westminster T, B, L (`wm.py`, `london/westminster.js`, prefix `wm`, level WM, game level 7)

- **T Big Ben & Parliament**: the Elizabeth Tower pushed tall with its four gilt clock faces
  (hands that turn), the long Gothic river front with its pinnacles and the Victoria Tower,
  Westminster Bridge (green, seven arches) carrying `regent` over the river, a red bus on it,
  the terrace with striped pavilions, a police launch. Scene: the hour strikes, the hands sweep
  to twelve, rings of sound, pigeons burst off the tower, a tourist's hat blows off on the
  bridge and a boatman catches it.
- **B Buckingham Palace, The Mall, St James's Park**: the palace front with its balcony and
  gilded gates, the Victoria Memorial (white marble, gold winged figure), the Mall in red
  tarmac with flags each side, the park lake with pelicans, deckchairs, a bandstand. Scene:
  Changing the Guard: a column of guards marches down the Mall with a band, one bearskin slips
  over a guard's eyes and he marches off course into the fountain basin's rim, a corgi runs out
  of the gate after them.
- **L Westminster Abbey**: the twin west towers, the great rose window, flying buttresses, the
  chapter house, the cloister garth, St Margaret's beside it, Lambeth Bridge (red) on `lambeth`.
  Scene: a wedding comes out of the west door: bells swing, confetti, a carriage with white
  horses pulls away, a choirboy chases his blown-away ruff.

## wx: Westminster R, F, D (`wx.py`, `london/westminster2.js`, prefix `wx`)

- **R The Embankment**: Cleopatra's Needle with its two bronze sphinxes, Charing Cross station
  with its hotel front and the Eleanor Cross, the Golden Jubilee footbridges, Embankment
  Gardens with a bandstand, a moored paddle steamer that is a pub, dolphin lamps along the
  river wall (`lampPost` kind 0). Scene: a tide of commuters with umbrellas pours from the
  station, a gust turns the umbrellas inside out one after another like a wave, a busker's
  music sheets fly off and settle on the sphinx.
- **F The South Bank & the London Eye**: the wheel standing in the river's edge with glass
  capsules that turn, County Hall, the skate park under the concrete walk with graffiti (no
  letters), a book market under the bridge, street performers, a carousel, a beach of sand at
  low tide with a sandcastle sculptor. Scene: one capsule's door opens at the top for a
  proposal, a bunch of balloons escapes and drifts through the wheel's spokes without touching
  them, the crowd below claps.
- **D Afternoon Tea** (still life; refuse `regent`): on a lace cloth a three-tier cake stand
  (finger sandwiches, scones, little cakes each different), a teapot in a knitted cosy, cup and
  saucer, milk jug, sugar tongs, clotted cream and jam, a silver strainer, a folded newspaper
  without lettering. Scene: the pot pours by itself into the cup, a sugar lump jumps in with a
  splash, a mouse in a tiny bowler hat carries off a scone.

## ct: The City T, L, R (`ct.py`, `london/city.js`, prefix `ct`, level CT, game level 8)

- **T St Paul's & London Bridge**: the cathedral north of the river with its dome, lantern and
  two west towers, the Millennium footbridge aimed at it, London Bridge on `bishopsgate`, the
  Monument (a gilt flaming urn on a column), Wren steeples of different shapes, river
  traffic. Scene: the Great Fire remembered: the Monument's urn flares, a baker runs out of
  Pudding Lane with a smoking tray, a chain of people pass buckets from the river and put it
  out with one splash.
- **L Bankside & the Globe**: the round thatched timber theatre open to the sky with the play
  going on inside, the brick power station that is a gallery with its tall chimney, the Golden
  Hinde in its dock, the Clink, a riverside pub. Scene: the play: an actor declaims, the
  groundlings throw a cabbage, a ghost rises through the trapdoor, everybody bows.
- **R Tower Bridge & the Tower**: the bridge with its two Gothic towers and blue suspension
  chains, bascules that open; the White Tower inside its walls with ravens, Beefeaters, Traitors'
  Gate at the water. Scene: a tall sailing barge comes up, the bascules lift, a bus that was
  crossing stops on the edge (one famous leap: let it jump the gap and land), the bridge
  closes, a raven steals a Beefeater's hat.

## cx: The City B, F, D (`cx.py`, `london/city2.js`, prefix `cx`)

- **B Bank & Leadenhall Market**: the Bank's windowless wall and the Royal Exchange portico,
  the Victorian market arcade (cream, maroon and green ironwork, glass roof) you can see into,
  and behind them towers of very different outlines (a pickle shape, a wedge, a top-heavy one).
  City gents with umbrellas, a shoeshine, a dragon boundary mark, a livery-company procession.
  Scene: lunch hour: the arcade fills, a pinstriped man's papers go up in a whirl, a pigeon
  takes his sandwich, the bell rings and it empties again.
- **F The Shard & Borough Market**: the glass spire in shards, the market under railway arches
  with stalls each different (cheese wheels, fish on ice, a mountain of mushrooms, a paella
  pan), a train passing overhead, Southwark Cathedral's tower. Scene: a wheel of cheese gets
  away and rolls through the market, stallholders after it, it knocks apples into a cascade
  and stops at a dog.
- **D The Pub** (still life; refuse `bishopsgate`): a bar top with a pint with its foam, a
  half, a packet of crisps torn open, a pie and mash, a dartboard on the floor leaning, darts,
  a pub quiz pencil, a brass bell, beer mats, a sleeping pub cat. Scene: three darts fly in one
  after another (the third splits the first), the bell rings for last orders, the cat opens one
  eye.

## ke: Kensington & Chelsea T, L, R (`ke.py`, `london/kensington.js`, prefix `ke`, level KE, game level 9)

- **T Hyde Park & the Serpentine**: the curved lake with pedal boats and a lido with swimmers,
  the sandy ride of Rotten Row (`mall` restyled) with riders, Speakers' Corner with a man on a
  box and hecklers, deckchairs, a boathouse, the fairy-tale boy statue with rabbits at its
  foot, a horse-chestnut dropping conkers. No plain lawn: paths, beds, groups. Scene: a dog
  jumps in after the swans, the pedal boats scatter, the horse guards trot past unmoved, the
  dog comes out and shakes itself over the picnickers.
- **L Albertopolis**: the round Albert Hall (red brick, terracotta frieze, glass dome), across
  the road the Albert Memorial (gilt prince under a Gothic canopy, four marble groups), the
  Natural History Museum's striped towers with a dinosaur skeleton seen through the door.
  Scene: Proms night: the queue goes in, the dome glows, the last-night flags wave out of every
  window, a conductor on the roof takes a bow.
- **R Hyde Park Corner**: Wellington Arch with its bronze four-horse chariot, Apsley House, a
  grand department store (terracotta, a green-and-gold look without lettering, doorman, window
  displays each different), cabs and buses circling. Scene: the Household Cavalry ride through
  the arch, the traffic waits, a shopper with a tower of boxes loses the top one and a
  guardsman catches it on his sword point.

## kx: Kensington & Chelsea B, F, D (`kx.py`, `london/kensington2.js`, prefix `kx`)

- **B Notting Hill**: curving terraces in ice-cream colours (`terrace` style `pastel`), the
  market: antiques, fruit, records, a blue door, the Electric cinema front. Scene: Carnival:
  a steel band on a float, dancers in huge feathered costumes come round the corner, a sound
  system thumps, confetti; a cat watches from a window box.
- **F Chelsea & the Flower Show**: the Royal Hospital (red brick, colonnade) with scarlet-coated
  pensioners, the show's marquee and gardens each of another style, the Albert Bridge in pink
  and green ironwork on `albert` over the river, houseboats at Cheyne Walk. Scene: judging:
  a gold medal is laid on one garden, a giant vegetable marrow rolls off its table, a pensioner
  stops it with his stick; bees in a figure of eight.
- **D Battersea Power Station**: the brick cathedral with four white chimneys (smoke as puffs),
  cranes, the park beside it with a pagoda and a boating lake, a dogs' home with dogs of every
  shape. Scene: the dogs get out one by one and chase a flying inflatable (round and pink)
  drifting between the chimneys; it settles on a chimney and the dogs sit and look up.

## we: The West End T, F, D (`we.py`, `london/westend.js`, prefix `we`, level WE, game level 10)

- **T Covent Garden**: the market hall with its glass roofs and portico, the piazza with
  street performers (a juggler on a tall unicycle, a living statue, a string quartet), the
  actors' church, the Opera House's glass hall, flower barrows. Scene: the unicyclist juggles
  fire, wobbles, the crowd gasps, he lands in the flower barrow and comes up with a bouquet.
- **F Theatreland & Chinatown**: theatre fronts with canopies and bulbs (no lettering), a queue
  at a stage door, the Chinatown gate, red lanterns across the street, roast ducks in a window,
  a pagoda phone box. Scene: a lion dance winds down the street to the theatre, the leading
  lady comes out to bow and the lion bows too; lanterns swing.
- **D Trafalgar Square**: the Column with its admiral and four bronze lions, the two fountains
  (different), the gallery's portico and dome behind, the church with its steeple, the fourth
  plinth with something odd on it, pigeons. Scene: the lions come alive one by one, stretch and
  yawn, one swats a pigeon off its nose, they freeze again as a policeman turns round.

## wz: The West End L, R, B (`wz.py`, `london/westend2.js`, prefix `wz`)

- **L Oxford Street & Regent Street**: the curve of Regent Street's stone fronts, a huge
  toyshop, a half-timbered store, window displays each different, buses nose to tail, shoppers
  with bags, Christmas lights strung across (angels). Scene: the toyshop's window comes alive:
  a toy train runs out of the door, round a shopper's feet and back in, followed by a teddy
  bear on a tricycle.
- **R The British Museum**: the Ionic portico and pediment, the great glass-roofed court seen
  from above with the round reading room, treasures on the forecourt: a stone lion, an Easter
  Island head, a mummy case, schoolchildren sketching. Scene: night at the museum: the mummy
  case opens, the mummy walks out, sees the schoolteacher, both scream and run opposite ways,
  the stone lion yawns.
- **B King's Cross & St Pancras**: the red Gothic hotel with its clock tower, the great train
  shed, King's Cross's two brick arches, the canal basin with narrowboats and the gasholder
  frames, a luggage trolley half through a brick wall. Scene: a steam express pulls out, an
  owl flies out of a cage on a trolley and circles the clock tower, the trolley boy runs after
  it along the platform.

## nl: North London T, L, R (`nl.py`, `london/north.js`, prefix `nl`, level NL, game level 11)

- **T The Zoo & Regent's Park**: the canal across, the aviary's pointed net, the penguin pool
  with its two spiral ramps, the giraffe house with necks out of the tall doors, the mountain
  for goats, a rose garden, the boating lake. Scene: the penguins march down the ramp, out of
  the gate, along the canal towpath and onto a narrowboat; the keeper runs after them with a
  bucket of fish.
- **L Lord's & Little Venice**: the cricket ground with its white pavilion and the spaceship
  media box, a match in whites, the round pool of Little Venice with painted narrowboats and a
  floating café, the white stucco villas. Scene: the batsman hits a six, the ball sails out of
  the ground and into a narrowboat's chimney, the boat puffs it back out and a fielder catches
  it.
- **R Camden Lock**: the lock and its hump bridge on `regent`, the market in warehouses with
  giant things on the shop fronts (a boot, a dragon, an aeroplane tail), food stalls, punks
  with mohicans of every colour, a canal boat going through the lock. Scene: the lock fills
  and the boat rises with a band playing on its roof, a punk's mohican lights up, the giant
  boot taps in time.

## nx: North London B, F, D (`nx.py`, `london/north2.js`, prefix `nx`)

- **B Hampstead Heath**: Parliament Hill with kite flyers and the city far off as a toy
  skyline, the bathing ponds with swimmers and a diving stage, Kenwood House's white front, the
  old oaks, a fair on the lower fields. Scene: the kites tangle into one knot, lift a small
  dog a hand's height, a gust lets it down in the pond among the swimmers.
- **F Baker Street** (still life; the detective's table): a deerstalker, a curved pipe, a
  magnifying glass over a footprint cast, a violin and bow, chemistry flasks bubbling, a
  slipper with tobacco, a dagger pinning papers, a teacup. Scene: the magnifying glass slides
  over the clues by itself, a footprint trail appears across the table, the flask bubbles over
  and the violin plays two notes.
- **D Rain Again** (still life): an open umbrella, a bowler hat, wellington boots with a frog
  in one, a puddle with rings, a folded mac, a thermos. Scene: the rain starts, the puddle
  fills, the frog jumps boot to boot, a paper boat sails across, and the sun comes out with a
  rainbow.

## sl: South of the River T, L, R (`sl.py`, `london/south.js`, prefix `sl`, level SL, game level 12)

- **T Kew Gardens**: the Palm House (curved glass, white iron), the Great Pagoda in ten red and
  gold storeys with dragons, the treetop walkway, the lake with giant lily pads, borders each
  of another planting. Scene: a giant waterlily opens, a child is sat on a pad for a
  photograph and floats off, the gardener hooks it back with a rake; a peacock fans.
- **L Hampton Court**: the red Tudor gatehouse with its twisted chimneys (every one different),
  the astronomical clock, the baroque garden front, the Great Vine, and the hedge maze you can
  read from above. Scene: a small king in a big hat chases his rolling crown into the maze,
  takes three wrong turns, a gardener points the way, he comes out the other side crowned.
- **R Crystal Palace**: the Victorian dinosaurs (wrong and wonderful: the horned iguanodon,
  the long-necked ones in the lake), the ghost outline of the palace terrace with sphinxes,
  the tall transmitter mast, a maze, pedal boats. Scene: the dinosaurs wake at dusk, one
  drinks from the lake, the pedal boats flee, a child feeds it an ice cream and it goes back
  to being a statue.

## sx: South of the River B, F, D (`sx.py`, `london/south2.js`, prefix `sx`)

- **B Brixton**: the market arcades with fabric and fruit stalls, the railway viaduct with a
  train, a domed cinema, the windmill of Brixton Hill, murals as flat colour shapes, a sound
  system on the pavement, the lido. Scene: the sound system starts, the whole street dances in
  a line behind it, the fruit on a stall bounces to the bass and a pineapple walks off.
- **F Strawberries & Cream** (still life: Wimbledon): a bowl of strawberries and a jug of
  cream, a grass-green cloth with white lines, a racket with a broken string, three balls, a
  straw hat with a purple and green band, a silver salver trophy, a rain cover half pulled.
  Scene: a ball bounces across the table, into the cream (a white splash), out and into the
  hat; a strawberry rolls after it.
- **D Richmond Park**: the red deer under the old oaks (a stag bellowing, hinds, a fawn),
  bracken, the Isabella Plantation's azaleas round a pond, parakeets, cyclists, the far view of
  the cathedral dome through a gap in the trees. Scene: two stags lock antlers, a dog bounds
  in and every deer springs away in a line across the face, the dog's owner runs after it
  waving the lead.

## gr: Greenwich L, T, B (`gr.py`, `london/greenwich.js`, prefix `gr`, level GR, the brick, game level 13)

- **L Wapping Wharves**: old dock warehouses with hoists and iron bridges between them
  (`terrace` style `warehouse`), a riverside pub on stilts with a noose sign, mudlarks on the
  foreshore at low tide, a Thames sailing barge, river steps. Scene: a crate is hoisted, the
  rope slips, the crate bursts on the quay and a hundred oranges roll down the steps into the
  river, the mudlarks cheer.
- **T (double) The Naval College & the Cutty Sark**: Wren's twin domes and colonnades framing
  the Queen's House, the tea clipper in her dry dock with full rigging, the foot tunnel's
  round dome, the pier, `meridian` crossing as a brass line. Scene: the clipper's sails drop
  one by one, she lifts a little as if afloat, gulls wheel, a sailor in the rigging waves his
  cap and drops it on a tourist.
- **B (double) Canary Wharf**: glass towers of different outlines with the pyramid-topped one
  in the middle, the docks between them with a floating church and paddle-boarders, the
  driverless raised railway looping through, bankers on scooters. Scene: lunchtime: the
  towers' lifts race each other, a paddle-boarder in a suit falls in, the train stops to let a
  duck family cross the track.

## gx: Greenwich R, F, D (`gx.py`, `london/greenwich2.js`, prefix `gx`)

- **R The Thames Barrier, the Dome, the cable car**: the barrier's silver hooded piers across
  the river, the white Dome with its twelve yellow masts, the cable car's gondolas crossing
  high over the water, a clipper boat. Scene: the barrier's gates turn up against a big wave
  and stop it with a splash, the gondolas sway and steady, a fish flops onto a pier and back.
- **F (double) Greenwich Park & the Observatory**: the hill with the red time ball on the
  Observatory's roof, the brass meridian line with people standing a foot each side, the great
  telescope dome, the view down the park's avenue, deer, the bandstand, a kite. Scene: one
  o'clock: the ball climbs the mast and drops, every watch on the hill is checked at once, the
  telescope dome opens and a comet goes over.
- **D (double) Longitude** (still life: the navigator's table): a sea chart with a brass
  meridian, a ship's chronometer in its gimballed box (ticking), a sextant, dividers walking,
  a telescope, a compass, a ship in a bottle, a candle, a ship's biscuit with a weevil. Scene:
  the dividers walk across the chart, the ship leaves its bottle and sails the chart's sea
  along the pricked course, and docks back in the bottle.

## The four squares (`squares.py`, `london/squares.js`, prefix `sq`)

`squares.js` already holds five kinds from a first pass: read it, look at each in the viewer,
keep what is good. Piccadilly Circus (0,-2): the winged archer on his fountain, the curved
screens as plain coloured panels (no lettering), buses. Vauxhall Cross (-1,1): the ziggurat
office on the river, the bridge's bronze figures, the bus station's ski-jump roof. Elephant &
Castle (1,2): the elephant with a castle on its back on a plinth, a market, a silver box
memorial. The Square Mile (2,-1): the Guildhall, a pump, a livery hall, dragons. Each with small
life of its own and nothing repeated. They show only in the flat city: in the headless browser
on `index.html?dev&level=7`, `await shots.pump(8); await shots.whole(); return await
shots.city('ldn-sq-piccadilly', 0, -4, 5, 50, 0)` (city point x, z, then distance, pitch, yaw).
Build with `python tools/city/london.py --squares`.
