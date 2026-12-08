# -*- coding: utf-8 -*-
"""
Kyoto, faces B (The White Castle), F (The Deer of Nara) and D (Tea & Sweets). Props in
src/three/props/japan/kyoto2.js (kinds kz*); the plan is docs/japan.md.

Panel coordinates: centre (0, 0), x east, z south, each way -1..1.
  B: `karasuma` comes up x = 0 from the south edge to z = 0.5, where the castle bridge lands; the
     moat is this face's own pond, round the castle island (x -0.5..0.5, z -0.66..0.24).
  F: `karasuma` comes down x = 0 from the north edge to z = 0.42, the station's forecourt;
     `shinkansen` runs along z = 0.62 from the east edge to x = -0.45, the buffer at the end of
     the platform. The train is placed with the city-space path every level shares.
  D: a still life on tatami; nothing reaches it.
"""
from shapely.geometry import Point, Polygon, box as sbox
from engine import P, Panel, blob, disc, patch, rect, soften, strip

# The rail line in city coordinates (docs/japan.md); F's centre is city (-4, 0).
SHINKANSEN = [[0.5, 0.62], [-4.45, 0.62]]
F_CENTRE = (-4.0, 0.0)

LAND = '#ece6d8'
EDGE = '#a9a08c'
LAWN = '#7fcf62'
LAWN2 = '#93d872'
LAWN3 = '#6cc25c'
GRAVEL = '#e9dfcc'
GRAVEL2 = '#ddd2bc'
PAVING = '#d9cfbb'
PETALS = '#ffc6d8'
MOSS = '#8fcf6e'


def K(what, x, z, rot=0, reach=None, y=None, **args):
    """P() for a kind whose own arguments include one called `kind` (jpStoneLantern)."""
    o = P(what, x, z, rot=rot, reach=reach, y=y)
    o['args'] = args
    return o


FACES = {
    'B': dict(name='The White Castle', ground=LAND, edge=EDGE,
              blurb="Japan's castles were plastered white against fire; the golden fish on the roof were meant to call down water."),
    'F': dict(name='The Deer of Nara', ground=LAND, edge=EDGE,
              blurb="Over a thousand deer roam free in Nara's park, and many of them bow politely to anyone holding a cracker."),
    'D': dict(name='Tea & Sweets', ground='#dfe596', edge='#2f3b4f',
              blurb='Bitter green tea is served with a small sweet first; the sweets are shaped like the flowers and leaves of the season.'),
}


# ------------------------------------------------------------------ B: the White Castle

CASTLE = (0.0, -0.21)
ISLAND = sbox(-0.5, -0.66, 0.5, 0.24)
MOAT = soften(sbox(-0.74, -0.88, 0.74, 0.47), 0.12).difference(ISLAND)


def face_b():
    b = [
        # ---- the ground: lawns along the moat, the gravel square at the bridge, petals under the trees
        patch(rect(-0.98, 0.5, -0.12, 0.98), LAWN2, h=0.008),
        patch(rect(0.12, 0.5, 0.98, 0.98), LAWN, h=0.008),
        patch(rect(-0.3, 0.5, 0.3, 0.72), GRAVEL, h=0.01),
        strip([(-0.3, 0.61), (-0.98, 0.64)], 0.05, GRAVEL2, h=0.012),
        strip([(0.3, 0.6), (0.98, 0.55)], 0.05, GRAVEL2, h=0.012),
        patch(rect(0.76, -0.98, 0.98, 0.45), LAWN3, h=0.008),
        patch(rect(-0.98, -0.98, -0.76, 0.45), LAWN, h=0.008),
        patch(rect(-0.7, -0.99, 0.7, -0.9), MOSS, h=0.008),
        disc(-0.8, 0.78, 0.13, PETALS, h=0.012),
        disc(0.62, 0.62, 0.12, PETALS, h=0.012),
        disc(0.86, 0.12, 0.1, PETALS, h=0.012),
        disc(-0.5, 0.8, 0.09, PETALS, h=0.012),
        # ---- the castle on its island, the bridge to its gate
        P('kzCastle', CASTLE[0], CASTLE[1], reach=0.8),
        P('kzCastleBridge', 0, 0.35, length=0.3, reach=0.2),
        # ---- by the moat: an archery range, blossom, pines, lanterns, a picnic
        P('kzArchery', -0.87, 0.02, length=0.5, reach=0.28),
        P('kzHanami', 0.56, 0.78, rot=-15, seed=1, reach=0.2),
        P('jpSakura', 0.64, 0.6, seed=1),
        P('jpSakura', -0.8, 0.76, seed=2),
        P('jpSakura', 0.87, 0.12, seed=4),
        P('jpSakura', -0.5, 0.78, seed=6),
        P('jpPine', 0.88, -0.52, seed=1),
        P('jpPine', -0.88, -0.6, seed=3),
        P('jpPine', 0.4, -0.95, seed=5),
        K('jpStoneLantern', -0.14, 0.56, kind=0),
        K('jpStoneLantern', 0.14, 0.56, kind=0),
        K('jpStoneLantern', 0.86, -0.18, kind=1),
        P('jpSakura', 0.33, -0.02, y=0.06, seed=8),
        # ---- on the moat
        P('swans', -0.3, -0.78, n=2, seed=3),
        # ---- the little scene: a ninja up the keep
        P('kzNinjaScene', 0, 0, reach=1),
    ]
    return Panel('KY', 'B', b, land=LAND, ponds=[MOAT],
                 keep=[ISLAND],
                 style={'karasuma': dict(color=PAVING, w=0.12)})


# ------------------------------------------------------------------ F: the Deer of Nara

def train_path():
    """The shared rail line, relative to F's centre (where the train is placed)."""
    return [[round(x - F_CENTRE[0], 3), round(z - F_CENTRE[1], 3)] for x, z in SHINKANSEN]


def face_f():
    f = [
        # ---- the ground: moss round the hall, gravel before it, the deer park's lawns, the station
        patch(rect(-0.98, -0.98, -0.1, -0.6), MOSS, h=0.008),
        patch(rect(-0.98, -0.6, -0.1, 0.04), LAWN3, h=0.006),
        patch(rect(-0.95, 0.04, -0.1, 0.43), GRAVEL, h=0.01),
        strip([(-0.5, 0.42), (-0.5, 0.06)], 0.16, GRAVEL2, h=0.012),
        strip([(-0.1, 0.3), (-0.5, 0.3)], 0.05, GRAVEL2, h=0.012),
        patch(rect(0.1, -0.98, 0.98, 0.42), LAWN, h=0.008),
        patch(blob(0.42, -0.12, 0.2, 0.12, wobble=0.25, seed=2), LAWN2, h=0.01),
        patch(blob(0.8, 0.3, 0.16, 0.08, wobble=0.3, seed=5), LAWN3, h=0.01),
        patch(blob(0.3, -0.78, 0.16, 0.12, wobble=0.25, seed=3), LAWN3, h=0.01),
        strip([(0.09, -0.28), (0.4, -0.38), (0.98, -0.36)], 0.06, GRAVEL, h=0.012),
        patch(rect(-0.98, 0.44, -0.47, 0.98), PAVING, h=0.008),
        patch(rect(-0.45, 0.72, 0.98, 0.98), LAWN2, h=0.008),
        # ---- the great gate, the hall, the lantern and the incense before it
        P('kzGreatGate', 0, -0.8, reach=0.36),
        P('kzGreatHall', -0.5, -0.28, reach=0.6),
        P('kzOctLantern', -0.5, 0.33),
        P('kzIncense', -0.28, 0.17, seed=1, reach=0.2),
        P('kzMochi', -0.8, 0.22, reach=0.22),
        # ---- the stone lanterns along the approach
        K('jpStoneLantern', -0.15, -0.5, kind=0),
        K('jpStoneLantern', 0.15, -0.48, kind=1),
        K('jpStoneLantern', 0.15, -0.12, kind=0),
        K('jpStoneLantern', -0.15, 0.12, kind=1),
        K('jpStoneLantern', 0.15, 0.26, kind=0),
        # ---- the deer park: the cracker stall, deer in twos and threes, trees
        P('kzCrackerStall', 0.55, -0.5, reach=0.18),
        P('kzDeerGroup', 0.3, -0.72, n=3, seed=1, reach=0.16),
        P('kzDeerGroup', 0.86, -0.62, n=2, seed=2, reach=0.14),
        P('kzDeerGroup', -0.33, 0.36, n=2, seed=3, reach=0.14),
        P('kzDeerGroup', 0.7, 0.8, n=3, seed=6, reach=0.12),
        P('jpMaple', 0.8, -0.84, seed=1),
        P('jpMaple', 0.92, 0.3, seed=3),
        P('jpPine', -0.9, -0.86, seed=2),
        P('kzDeerGroup', 0.15, 0.8, n=2, seed=4, reach=0.12),
        P('kzTrackFence', 0.28, 0.715, length=1.36, reach=0.7),
        P('kzDeerBench', -0.22, 0.83, reach=0.13),
        P('jpPine', 0.08, -0.4, seed=4),
        # ---- the station where the line ends, and the train
        P('kzPlatform', 0.24, 0.49, length=1.42, reach=0.75),
        P('kzStationHall', -0.73, 0.62, reach=0.25),
        P('jpShinkansen', 0, 0, path=train_path(), cars=5, reach=1),
        # ---- the little scene: a deer steals the crackers, and the row bows
        P('kzDeerScene', 0, 0, reach=1),
    ]
    return Panel('KY', 'F', f, land=LAND,
                 keep=[sbox(-0.92, -0.58, -0.08, 0.02)],
                 style={'karasuma': dict(color=PAVING, w=0.14)})


# ------------------------------------------------------------------ D: Tea & Sweets

T3 = 1 / 3
# A room of four and a half mats: a half mat in the middle, four whole ones turning round it.
MATS = [
    # x0, z0, x1, z1, tone, the long sides run along 'x' or 'z'
    (-T3, -T3, T3, T3, '#e9e6a4', None),
    (-1, -1, T3, -T3, '#dfe596', 'x'),
    (T3, -1, 1, T3, '#d6e08b', 'z'),
    (-T3, T3, 1, 1, '#e3e59c', 'x'),
    (-1, -T3, -T3, 1, '#d9e290', 'z'),
]
HERI = '#2f3b4f'
WEAVE = '#cdd585'


def tatami():
    out = []
    for x0, z0, x1, z1, tone, run in MATS:
        out.append(patch(rect(x0, z0, x1, z1), tone, h=0.006))
        # the weave: faint lines along the mat
        if run == 'x':
            for k in range(1, 6):
                z = z0 + (z1 - z0) * k / 6
                out.append(strip([(x0 + 0.04, z), (x1 - 0.04, z)], 0.006, WEAVE, h=0.008))
            for z in (z0 + 0.02, z1 - 0.02):
                out.append(strip([(x0 + 0.005, z), (x1 - 0.005, z)], 0.04, HERI, h=0.01))
        elif run == 'z':
            for k in range(1, 6):
                x = x0 + (x1 - x0) * k / 6
                out.append(strip([(x, z0 + 0.04), (x, z1 - 0.04)], 0.006, WEAVE, h=0.008))
            for x in (x0 + 0.02, x1 - 0.02):
                out.append(strip([(x, z0 + 0.005), (x, z1 - 0.005)], 0.04, HERI, h=0.01))
        else:
            for k in range(1, 4):
                z = z0 + (z1 - z0) * k / 4
                out.append(strip([(x0 + 0.04, z), (x1 - 0.04, z)], 0.006, WEAVE, h=0.008))
    return out


def face_d():
    d = tatami() + [
        # ---- the tray of tea things (the teapot, the whisk and the foam are the scene's)
        P('kzTeaTray', 0.02, -0.08, rot=-8, reach=0.68),
        # ---- round it: the kettle on its brazier, the camellia, the sweets box, the fan,
        #      the dumplings, the paper cranes
        P('kzKettle', 0.64, -0.64, s=1.25, reach=0.3),
        P('kzVase', -0.62, -0.64, s=1.3, reach=0.26),
        P('kzSweetsBox', -0.72, 0.1, rot=12, s=1.15, reach=0.24),
        P('kzFan', -0.5, 0.56, rot=150, r=0.4, reach=0.42),
        P('kzDango', 0.12, 0.66, rot=-8, reach=0.32),
        P('kzCranes', 0.8, 0.1, s=1.3, reach=0.24),
        # ---- the little scene: the pot pours, the whisk whisks, a sparrow, the red crane
        P('kzTeaScene', 0, 0, reach=1),
    ]
    roads = ('miyako', 'karasuma', 'shinkansen', 'chuo', 'shibuya', 'nakamise')
    return Panel('KY', 'D', d, land='#dfe596', style={r: None for r in roads})


def panels():
    return [face_b(), face_f(), face_d()]
