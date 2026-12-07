# -*- coding: utf-8 -*-
"""
The West End's other half (level WE, game level 10): L Oxford Street & Regent Street, R the
British Museum, B King's Cross & St Pancras. The props are in src/three/props/london/westend2.js
(kinds `wz...`); the brief is docs/london-workers.md, "wz".

Panel coordinates: centre (0, 0), -1 to 1, x east, z south (toward the player).

L: `regent` runs down x = 0 (Regent Street), `oxford` along z = 0.6 (Oxford Street); they meet
   at Oxford Circus (0, 0.6). The toyshop stands west of Regent Street, its door at (-0.21, -0.17):
   the little scene (`wzToyTrainScene`) runs its train out of that door, round the shopper at
   (-0.15, -0.06) and back; keep the pavement x -0.21 to -0.1, z -0.3 to 0.08 clear.
R: `oxford` along z = 0.6 is Great Russell Street, in front of the Museum. The Museum's Reading
   Room is at (0, -0.5); its steps reach z 0.06, its wings z 0.2. The forecourt (z 0.06 to 0.47)
   holds the treasures and the scene (`wzNightMuseumScene`): the mummy case at (-0.16, 0.16), the
   teacher at (0.22, 0.28), the run west to (-0.6, 0.36) and east to (0.62, 0.36): keep the path
   strip z 0.3 to 0.42 clear of props.
B: `charing` down x = 0 (Pancras Road, between the two stations), `euston` along z = 0.64; the
   canal comes in from the west at z = -0.55 into the basin x -0.5 to 0.5, z -0.77 to -0.33. St
   Pancras is west of the road, King's Cross east; the scene (`wzKingsCrossScene`) runs its
   express up the open line at x = 0.84 from the shed into the tunnel at z = -0.86, and the owl
   from the trolley at (0.72, 0.12) round St Pancras's clock tower at (-0.225, 0.38).
"""
import math

from shapely.geometry import box as sbox

from engine import P, Panel, blob, disc, patch, rect, strip

LAND = '#efe4cf'
EDGE = '#b9aa8f'
PAVE = '#e7dcc6'
PAVE2 = '#f3ead8'
KERB = '#f6ecd9'
LAWN = '#6fcf5c'
LAWN2 = '#86d873'
LAWN3 = '#58bf5c'
PATH = '#efdcb4'
WHITE = '#fffaf0'
AVENUE = '#b9b1c9'

FACES = {
    'L': dict(name='Oxford Street & Regent Street', ground=LAND, edge=EDGE,
              blurb="Regent Street was laid out by John Nash in the 1810s as a grand way from the Prince Regent's "
                    'house to the park. Its great toyshop opened in 1760, and the Christmas lights have gone up '
                    'over the street every winter since 1954.'),
    'R': dict(name='The British Museum', ground=LAND, edge=EDGE,
              blurb='The British Museum opened in 1759, the first public national museum in the world. The round '
                    'Reading Room in its Great Court was used by Karl Marx, Charles Dickens and Bram Stoker.'),
    'B': dict(name="King's Cross & St Pancras", ground=LAND, edge=EDGE,
              blurb="St Pancras's train shed was the widest single span in the world when it opened in 1868; the "
                    "Gothic hotel in front of it was nearly pulled down in the 1960s. Next door, King's Cross has "
                    'a luggage trolley that has gone halfway through a wall.'),
}


def Pk(name, x, z, rot=0, kind=None, **more):
    """P() for a kind whose own argument is called `kind` (lampPost, thamesBoat)."""
    o = P(name, x, z, rot, **more)
    o.setdefault('args', {})['kind'] = kind
    return o


def zebra(x0, z0, x1, z1, n=6, w=0.03, color=WHITE, h=0.007):
    """A zebra crossing: n white bars from (x0, z0) to (x1, z1), each across the line of the walk."""
    out = []
    dx, dz = x1 - x0, z1 - z0
    length = math.hypot(dx, dz)
    ux, uz = dx / length, dz / length
    for i in range(n):
        k = (i + 0.5) / n
        cx, cz = x0 + dx * k, z0 + dz * k
        a = (cx - ux * length / (n * 4), cz - uz * length / (n * 4))
        b = (cx + ux * length / (n * 4), cz + uz * length / (n * 4))
        out.append(strip([a, b], w, color, h=h))
    return out


# ------------------------------------------------------------------ L: Oxford Street & Regent Street

def face_l():
    o = [
        # the ground: wide pavements of two tones along both streets, the X of Oxford Circus's
        # diagonal crossing, zebras over each arm, Carnaby's lane of red setts behind the toyshop
        patch(rect(-1.0, 0.42, -0.1, 0.5), PAVE, h=0.005),
        patch(rect(0.1, 0.42, 1.0, 0.5), PAVE, h=0.005),
        patch(rect(-1.0, 0.7, -0.1, 0.76), PAVE, h=0.005),
        patch(rect(0.1, 0.7, 1.0, 0.76), PAVE, h=0.005),
        patch(rect(-0.22, -1.0, -0.1, 0.42), PAVE, h=0.005),
        patch(rect(0.1, -1.0, 0.22, 0.42), PAVE, h=0.005),
        strip([(-0.205, -1.0), (-0.205, 0.42)], 0.012, PAVE2, h=0.006),
        strip([(0.205, -1.0), (0.205, 0.42)], 0.012, PAVE2, h=0.006),
        strip([(-0.1, 0.5), (0.1, 0.7)], 0.03, WHITE, h=0.007),
        strip([(0.1, 0.5), (-0.1, 0.7)], 0.03, WHITE, h=0.007),
        *zebra(-0.1, 0.42, 0.1, 0.42, n=5, w=0.05),
        *zebra(-0.18, 0.5, -0.18, 0.7, n=5, w=0.05),
        *zebra(0.18, 0.5, 0.18, 0.7, n=5, w=0.05),
        *zebra(-0.1, 0.78, 0.1, 0.78, n=5, w=0.05),
        patch(rect(-0.78, -1.0, -0.62, 0.42), '#d9907a', h=0.005),
        strip([(-0.7, -1.0), (-0.7, 0.42)], 0.03, '#e8a58f', h=0.006),

        # Regent Street, west side: the toyshop and the shops north of it; the stone corner of
        # the Circus; Carnaby's painted terrace across the lane
        P('wzToyshop', -0.36, -0.17, 90, reach=0.4),
        P('terrace', -0.33, -0.76, 90, length=0.44, n=3, seed=4, style='shops'),
        P('wzRegentBlock', -0.45, 0.26, 0, length=0.66, seed=1, corner=1, reach=0.4),
        P('terrace', -0.88, -0.5, 90, length=0.9, n=5, seed=6, style='pastel'),
        P('wzLaneLights', -0.7, -0.5, 0, n=5, reach=0.5),
        # Regent Street, east side: the Tudor store, a stone block down to the Circus
        P('wzTudorStore', 0.36, -0.68, -90, reach=0.32),
        P('wzRegentBlock', 0.3, -0.1, -90, length=0.48, seed=2, corner=0, reach=0.3),
        P('wzRegentBlock', 0.56, 0.26, 0, length=0.68, seed=3, corner=-1, reach=0.4),
        P('terrace', 0.8, -0.62, -90, length=0.7, n=4, seed=2, style='georgian'),
        # south of Oxford Street: the curve of stone fronts, the department store with its clock
        P('wzRegentCrescent', -0.55, 0.845, 180, reach=0.5),
        P('wzDeptStore', 0.56, 0.885, 180, reach=0.46),
        # the street: angels strung across Regent Street, lights over Oxford Street, buses nose
        # to tail, cabs, a pedicab, shoppers, a chestnut seller, a busker, pigeons
        P('wzAngelLights', 0, -0.82, 0, seed=1, span=0.44, reach=0.25),
        P('wzAngelLights', 0, -0.42, 0, seed=2, span=0.44, reach=0.25),
        P('wzAngelLights', 0, 0.02, 0, seed=3, span=0.44, reach=0.25),
        P('wzOxfordLights', -0.6, 0.6, 90, seed=1, span=0.3, reach=0.2),
        P('wzOxfordLights', 0.6, 0.6, 90, seed=2, span=0.3, reach=0.2),
        P('bus', -0.62, 0.65, 0, seed=3),
        P('bus', -0.26, 0.65, 0, seed=7),
        P('bus', 0.6, 0.55, 180, seed=5),
        P('bus', 0.05, 0.0, -90, seed=2, path=[[0, 0.95], [0, -1.05]]),
        P('cab', -0.05, -0.62, 90, seed=1),
        P('cab', 0.3, 0.65, 0, seed=4, path=[[0.7, 0], [-1.3, 0]]),
        P('wzPedicab', 0.04, -0.32, 90, seed=1),
        P('wzShoppers', -0.15, -0.62, 90, seed=1),
        P('wzShoppers', 0.15, -0.2, -90, seed=2),
        P('wzShoppers', -0.5, 0.46, 0, seed=3),
        P('wzShoppers', 0.4, 0.73, 180, seed=4),
        P('wzShoppers', -0.7, -0.2, 0, seed=5),
        P('wzChestnutCart', 0.17, 0.38, -90, seed=1),
        P('wzBusker', -0.72, 0.1, 90, seed=1),
        P('phoneBox', -0.16, 0.36, 90, seed=2),
        P('pillarBox', 0.16, -0.95),
        P('tubeEntrance', 0.17, 0.46, 0),
        Pk('lampPost', -0.16, -0.95, kind=1),
        Pk('lampPost', 0.16, 0.3, kind=1),
        Pk('lampPost', -0.9, 0.46, kind=3),
        P('pigeons', -0.62, -0.88, 30, n=4, seed=2),

        P('wzToyTrainScene', 0, 0, reach=1),
    ]
    keep = [sbox(-1.0, -1.0, -0.1, 0.5), sbox(0.1, -1.0, 1.0, 0.5), sbox(-1.0, 0.7, -0.1, 1.0), sbox(0.1, 0.7, 1.0, 1.0)]
    return Panel('WE', 'L', o, land=LAND, keep=keep, style={})


# ------------------------------------------------------------------ R: the British Museum

def face_r():
    o = [
        # the ground: the forecourt paved in stone, two lawns either side of the walk to the
        # steps, the pavement of Great Russell Street, Bloomsbury's pavement opposite
        patch(rect(-0.86, 0.02, 0.86, 0.48), '#ece2cc', h=0.005),
        patch(rect(-0.52, 0.12, -0.12, 0.44), LAWN, h=0.009),
        patch(rect(-0.49, 0.15, -0.15, 0.41), LAWN2, h=0.011),
        patch(rect(0.12, 0.12, 0.52, 0.44), LAWN, h=0.009),
        patch(rect(0.15, 0.15, 0.49, 0.41), LAWN2, h=0.011),
        strip([(-0.5, 0.36), (0.5, 0.36)], 0.07, PATH, h=0.013),
        patch(rect(-1.0, 0.72, 1.0, 0.78), PAVE, h=0.005),
        patch(rect(-1.0, -1.0, -0.82, 0.48), PAVE2, h=0.004),
        patch(rect(0.82, -1.0, 1.0, 0.48), PAVE2, h=0.004),
        *zebra(-0.86, 0.5, -0.86, 0.7, n=5, w=0.05),

        P('wzBritishMuseum', 0, -0.5, reach=1),
        P('wzMuseumRailings', 0, 0.48, length=1.96, reach=1),
        # the treasures on the forecourt and the school party drawing them
        P('wzStoneLion', -0.33, 0.22, 20, reach=0.14),
        P('wzMoai', 0.34, 0.2, -15, reach=0.12),
        P('wzSketchers', 0.34, 0.27, 0, seed=1, reach=0.16),
        P('wzLamassu', -0.62, 0.26, 30, reach=0.1),
        # Great Russell Street: a bus, a cab, a hot-dog van; Bloomsbury opposite with its pub
        P('bus', -0.2, 0.6, 0, seed=9, path=[[-0.9, 0], [1.2, 0]]),
        P('cab', 0.5, 0.65, 180, seed=2),
        P('wzIceCreamVan', 0.68, 0.43, 180, seed=1),
        P('terrace', -0.5, 0.9, 0, length=0.88, n=4, seed=8, style='georgian'),
        P('pub', 0.17, 0.89, 0, seed=3, corner=True),
        P('terrace', 0.66, 0.9, 0, length=0.6, n=3, seed=5, style='shops'),
        Pk('lampPost', -0.7, 0.45, kind=2),
        Pk('lampPost', 0.72, 0.31, kind=2),
        P('londonPlane', -0.91, -0.6, seed=3),
        P('londonPlane', 0.91, -0.25, seed=7),
        P('londonPlane', -0.91, 0.2, seed=8),
        P('squirrel', 0.9, 0.05, seed=3),
        P('pigeons', 0.1, 0.19, 0, n=5, seed=4),
        # beside the museum: a tour queueing with its guide's umbrella up, a coffee cart (east);
        # bikes at the stands, a reader on a bench, a man feeding the pigeons (west); a school
        # party at lunch on a ledge in the forecourt west of the wing
        P('wzMuseumQueue', 0.72, -0.62, 90, seed=1, reach=0.2),
        P('wzCoffeeCart', 0.74, -0.25, 90, seed=1, reach=0.12),
        P('wzBikeRack', -0.72, -0.85, 90, seed=1, n=5, reach=0.12),
        P('wzReaderBench', -0.7, -0.45, -90, seed=1),
        P('wzCrumbFeeder', -0.75, -0.25, 90, seed=1, reach=0.1),
        P('wzLunchRow', -0.81, 0.0, -90, seed=1, reach=0.2),
        patch(rect(-0.98, -0.98, -0.62, -0.16), '#e3d8c2', h=0.006),
        patch(rect(0.62, -0.98, 0.98, -0.16), '#e3d8c2', h=0.006),
        *[patch(rect(-0.97 + i * 0.07, -0.97, -0.94 + i * 0.07, -0.17), '#ece2cc', h=0.007) for i in range(5)],
        *[patch(rect(0.66 + i * 0.07, -0.97, 0.69 + i * 0.07, -0.17), '#ece2cc', h=0.007) for i in range(5)],
        P('phoneBox', -0.95, 0.74, 0, seed=4),
        P('pillarBox', 0.92, 0.74),

        P('wzNightMuseumScene', 0, 0, reach=1),
    ]
    return Panel('WE', 'R', o, land=LAND, keep=[sbox(-0.86, -1.0, 0.86, 0.48)], style={})


# ------------------------------------------------------------------ B: King's Cross & St Pancras

def face_b():
    o = [
        # the ground: the forecourts of the two stations, King's Cross Square, the open line and
        # its platform, the steps of Granary Square down to the basin, towpath along the canal
        patch(rect(-0.98, 0.44, -0.1, 0.54), PAVE, h=0.005),
        patch(rect(0.1, 0.44, 0.98, 0.54), PAVE, h=0.005),
        patch(rect(0.12, 0.34, 0.68, 0.44), '#efe3cd', h=0.006),
        patch(rect(0.74, -0.92, 0.94, 0.44), '#c9c1d3', h=0.004),
        strip([(0.84, -0.92), (0.84, 0.44)], 0.07, '#8d849f', h=0.006),
        strip([(0.815, -0.92), (0.815, 0.44)], 0.008, '#e0dcea', h=0.008),
        strip([(0.865, -0.92), (0.865, 0.44)], 0.008, '#e0dcea', h=0.008),
        patch(rect(0.7, -0.6, 0.79, 0.3), '#efe3cd', h=0.012),
        strip([(0.785, -0.6), (0.785, 0.3)], 0.008, '#ffcb47', h=0.013),
        patch(rect(-0.5, -0.98, 0.5, -0.8), '#e9dcc0', h=0.005),
        *[patch(rect(-0.4 + i * 0.27, -0.84, -0.2 + i * 0.27, -0.78), LAWN3 if i % 2 else LAWN, h=0.009) for i in range(3)],
        patch(rect(-0.5, -0.33, 0.5, -0.24), '#e9dcc0', h=0.005),
        strip([(-1.0, -0.4), (-0.5, -0.4)], 0.05, PATH, h=0.006),
        strip([(-1.0, -0.7), (-0.5, -0.7)], 0.05, PATH, h=0.006),

        P('wzStPancras', -0.535, 0.37, reach=0.8),
        P('wzKingsCross', 0.4, 0.2, reach=0.55),
        P('wzGasholders', -0.72, -0.86, reach=0.3),
        P('wzGranary', 0.1, -0.93, reach=0.36),
        P('wzTrolleyWall', 0.3, 0.38, 0),
        P('wzNarrowboat', -0.75, -0.55, 0, seed=1, reach=0.16),
        P('wzNarrowboat', -0.22, -0.72, 0, seed=2, reach=0.16),
        P('wzNarrowboat', 0.3, -0.38, 180, seed=3, reach=0.16),
        P('wzTunnel', 0.84, -0.92, reach=0.14),
        # Euston Road: buses and cabs; the square: lamps, a phone box, a busker at a piano
        P('bus', -0.4, 0.64, 0, seed=11, path=[[-0.7, 0], [1.4, 0]]),
        P('cab', 0.4, 0.6, 180, seed=3),
        P('wzStreetPiano', 0.53, 0.37, 0, seed=1),
        P('phoneBox', -0.9, 0.49, 0, seed=5),
        Pk('lampPost', -0.4, 0.5, kind=1),
        # south of Euston Road: the taxi rank in its lay-by with the queue, planters with a bench,
        # the fountain grid with a child running through it, a hire-bike dock; zebra crossings
        patch(rect(-1.0, 0.72, -0.1, 1.0), '#e9dcc0', h=0.005),
        patch(rect(0.1, 0.72, 1.0, 1.0), '#e9dcc0', h=0.005),
        *[patch(rect(-0.98 + i * 0.12, 0.88, -0.92 + i * 0.12, 0.99), '#f3e9d4', h=0.006) for i in range(7)],
        patch(rect(-0.96, 0.715, -0.34, 0.79), '#b9b0c6', h=0.004),
        strip([(-0.96, 0.792), (-0.34, 0.792)], 0.006, '#ffcb47', h=0.007),
        P('cab', -0.84, 0.752, 0, seed=4),
        P('cab', -0.6, 0.752, 0, seed=7),
        P('wzTaxiQueue', -0.33, 0.86, 0, seed=1, reach=0.22),
        P('wzPlanter', -0.72, 0.95, 180, seed=2, length=0.36, reach=0.2),
        P('wzFountainGrid', 0.42, 0.85, 0, cols=9, rows=3, reach=0.3),
        P('wzBikeHire', 0.86, 0.86, -90, n=6, reach=0.14),
        *zebra(-0.2, 0.56, -0.2, 0.72, n=5, w=0.05),
        *zebra(0.75, 0.56, 0.75, 0.72, n=5, w=0.05),
        # west of St Pancras's shed: travellers between two stair entrances to the Underground;
        # between the shed and the road a coffee cart; east of the basin a planter and a reader
        P('wzTravellers', -0.9, -0.01, 90, length=0.52, seed=1, reach=0.3),
        P('wzCoffeeCart', -0.18, 0.05, 0, seed=2, reach=0.12),
        P('wzPlanter', 0.62, -0.77, 90, seed=1, length=0.3, reach=0.18),
        P('wzReaderBench', 0.55, -0.965, 0, seed=2),
        P('wzBikeRack', -0.33, -0.92, 0, n=4, seed=3, reach=0.14),
        Pk('lampPost', 0.97, 0.5, kind=1),
        Pk('lampPost', -0.6, -0.3, kind=2),
        P('pigeons', -0.2, -0.27, 0, n=4, seed=8),
        P('urbanFox', -0.95, -0.95, 30, seed=2),

        P('wzKingsCrossScene', 0, 0, reach=1),
    ]
    keep = [sbox(-0.12, -1.0, 0.12, -0.24)]
    return Panel('WE', 'B', o, land=LAND, keep=keep, style={})


def panels():
    return [face_l(), face_r(), face_b()]
