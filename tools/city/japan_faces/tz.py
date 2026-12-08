# -*- coding: utf-8 -*-
"""
Tokyo, faces B (The Sumo Ring), L (Mount Fuji) and D (The Sushi Counter). Props in
src/three/props/japan/tokyo2.js (kinds tz*); the plan is docs/japan.md.

Panel coordinates: centre (0, 0), x east, z south, each way -1..1. `chuo` touches B's south edge
and D's north edge: both refuse it. The bullet train's line crosses L at z = 0.62 (city x 0.5 to
-4.45; L's centre is city (-2, 0)).
"""
from shapely.geometry import Polygon
from engine import P, Panel, blob, disc, patch, rect, strip

# Where tzFuji stands on L (FUJI in tokyo2.js: the scene keeps its pilgrim on the same slope).
FUJI = (-0.16, -0.33)
FUJI_R = 0.66
# The train's line in L's own coordinates, from its origin at the panel centre.
SHINKANSEN_L = [[2.5, 0.62], [-2.45, 0.62]]

FLOOR = '#c98d58'
MEADOW = '#9ad86e'
COUNTER = '#efcf9c'

FACES = {
    'B': dict(name='The Sumo Ring', ground=FLOOR, edge='#8a5a34',
              blurb='A sumo bout is over in seconds: a wrestler loses if he steps out of the straw ring or touches the clay with anything but the soles of his feet.'),
    'L': dict(name='Mount Fuji', ground=MEADOW, edge='#6f9a52',
              blurb="Mount Fuji, 3,776 metres, is Japan's highest mountain; on a clear winter morning it can be seen from Tokyo, a hundred kilometres away."),
    'D': dict(name='The Sushi Counter', ground=COUNTER, edge='#b98a52',
              blurb='In a conveyor-belt sushi bar the dishes come round to you on the belt, and the colour of each plate tells you its price.'),
}


def K(what, x, z, rot=0, reach=None, **args):
    """P() for a kind whose own arguments include one called `kind` (jpBoat, jpFolk)."""
    o = P(what, x, z, rot=rot, reach=reach)
    o['args'] = args
    return o


# ------------------------------------------------------------------ B: the Sumo Ring

def face_b():
    o = [
        # ---- the ground: the arena floor, a darker ring of boards, the sand apron, the aisles
        patch(rect(-0.72, -0.72, 0.72, 0.72), '#b97c4a', h=0.006),
        patch(rect(-0.53, -0.53, 0.53, 0.53), '#e9c08a', h=0.008),
        strip([(0.72, 0.0), (0.99, 0.0)], 0.2, '#a8303a', h=0.007),
        strip([(-0.72, 0.0), (-0.99, 0.0)], 0.2, '#a8303a', h=0.007),
    ]
    # boards of the outer floor, in two tones
    for i, z in enumerate((-0.66, -0.6, 0.6, 0.66)):
        o.append(strip([(-0.7, z), (0.7, z)], 0.006, '#a8703f', h=0.0075))
    for x in (-0.66, -0.6, 0.6, 0.66):
        o.append(strip([(x, -0.54), (x, 0.54)], 0.006, '#a8703f', h=0.0075))
    o += [
        # ---- the ring and its bout
        P('tzDohyo', 0, 0, reach=0.72),
        P('tzSumoScene', 0, 0, reach=1),
        # ---- round it: box seats, all different, the drum tower, banners, the stable's hot pot
        P('tzMasu', -0.42, -0.86, seed=1, reach=0.22),
        P('tzMasu', -0.02, -0.86, seed=2, reach=0.22),
        P('tzMasu', -0.72, 0.86, rot=180, seed=3, reach=0.22),
        P('tzMasu', -0.32, 0.86, rot=180, seed=4, reach=0.22),
        P('tzMasu', 0.08, 0.86, rot=180, seed=5, reach=0.22),
        P('tzMasu', -0.86, -0.42, rot=90, seed=6, reach=0.22),
        P('tzMasu', -0.86, 0.42, rot=90, seed=7, reach=0.22),
        P('tzMasu', 0.86, 0.42, rot=-90, seed=8, reach=0.22),
        P('tzDrumTower', -0.82, -0.82, rot=30, reach=0.24),
        P('tzNobori', 0.62, -0.93, n=5, length=0.6, seed=1, reach=0.36),
        P('tzNobori', 0.93, -0.42, rot=-90, n=3, length=0.3, seed=4, reach=0.2),
        P('tzChanko', 0.72, 0.8, rot=180, reach=0.2),
    ]
    return Panel('TK', 'B', o, land=FLOOR, style={'chuo': None})


# ------------------------------------------------------------------ L: Mount Fuji

def face_l():
    fx, fz = FUJI
    pond = Polygon(blob(0.64, 0.16, 0.33, 0.22, n=18, wobble=0.1, seed=3))
    o = [
        # ---- the ground: the mountain's grassy foot, a lane by the lake, the tea fields' soil,
        # fallen petals under the cherries
        disc(fx, fz, 0.74, '#86c95e', h=0.006),
        patch(rect(-0.98, 0.7, 0.98, 0.98), '#c9a06a', h=0.006),
        strip([(-0.66, 0.5), (-0.3, 0.47), (0.2, 0.46), (0.98, 0.46)], 0.06, '#ecd9a6', h=0.009),
        disc(-0.9, 0.04, 0.13, '#ffc8da', h=0.008),
        disc(-0.4, 0.42, 0.1, '#ffd3e2', h=0.008),
        disc(-0.9, 0.46, 0.08, '#ffc8da', h=0.008),
        disc(0.92, -0.56, 0.08, '#b8e08a', h=0.008),
        # ---- the mountain, the pagoda on its hill among cherry trees
        P('tzFuji', fx, fz, reach=0.72),
        P('tzPagoda', -0.66, 0.24, reach=0.3),
        P('jpSakura', -0.9, 0.04, seed=1),
        P('jpSakura', -0.4, 0.4, seed=2),
        P('jpSakura', -0.92, 0.44, seed=3),
        P('jpStoneLantern', -0.73, 0.54, kind=1),
        P('jpStoneLantern', -0.59, 0.54, kind=1),
        P('jpPine', -0.9, -0.86, seed=1),
        P('jpPine', 0.94, -0.3, seed=2),
        # ---- the lake: swan boats, an angler on his pier, a gate on the far shore, the inn
        K('jpBoat', 0.72, 0.05, kind='swan', path=[[0, 0], [0.14, 0.06]], seed=1, reach=0.3),
        K('jpBoat', 0.78, 0.24, kind='swan', path=[[0, 0], [-0.08, -0.03]], seed=2, reach=0.2),
        P('tzAngler', 0.42, 0.37, rot=180, reach=0.4),
        P('jpTorii', 0.86, 0.46, rot=90, w=0.12, seed=2),
        P('tzOnsen', 0.66, -0.68, rot=-20, reach=0.3),
        # ---- along the lane: a photographer at the lake shore, a dog
        K('jpFolk', 0.12, 0.42, rot=200, kind='photographer', seed=1),
        P('jpShiba', -0.12, 0.47, rot=90, seed=1),
        # ---- south of the line: the tea fields, a little truck at their end
        P('tzTeaRows', -0.1, 0.84, length=1.66, rows=3, pitch=0.085, seed=1, reach=0.9),
        K('jpKeiTruck', 0.86, 0.84, rot=90, seed=2),
        # ---- the train and the little scene
        P('jpShinkansen', 0, 0, path=SHINKANSEN_L, cars=5, reach=1),
        P('tzFujiScene', 0, 0, reach=1),
    ]
    return Panel('TK', 'L', o, land=MEADOW, ponds=[pond])


# ------------------------------------------------------------------ D: the Sushi Counter

def face_d():
    o = []
    # the grain of the cypress counter, and a knot or two
    for i, z in enumerate((-0.86, -0.58, -0.3, -0.04, 0.22, 0.5, 0.78)):
        pts = [(-0.98, z), (-0.5, z + 0.012 * (1 if i % 2 else -1)), (0.0, z - 0.008), (0.5, z + 0.014 * (-1 if i % 2 else 1)), (0.98, z)]
        o.append(strip(pts, 0.012, '#e2b97f', h=0.004))
        o.append(strip([(x, zz + 0.05) for x, zz in pts], 0.006, '#e8c48c', h=0.004))
    o += [
        patch(blob(-0.52, 0.2, 0.05, 0.03, n=12), '#d9a86a', h=0.005),
        patch(blob(0.3, -0.24, 0.04, 0.025, n=12), '#d9a86a', h=0.005),
        # ---- the conveyor, its plates and the cat: the scene
        P('tzConveyorScene', 0, 0, reach=1),
        # ---- the boat in the middle
        P('tzSushiBoat', 0.0, 0.02, rot=20, reach=0.62),
        # ---- round it
        P('tzLuckyCat', -0.5, -0.44, rot=15, reach=0.14),
        P('tzTeapot', 0.24, -0.47, rot=-30, reach=0.16),
        P('tzTeacup', 0.48, -0.42),
        P('tzSoySet', -0.36, 0.44, rot=10, reach=0.2),
        P('tzMisoBowl', 0.08, 0.48),
        P('tzCondiments', 0.42, 0.46, rot=-15, reach=0.14),
        P('tzPlateStack', 0.58, 0.18, n=7),
    ]
    return Panel('TK', 'D', o, land=COUNTER, style={'chuo': None})


def panels():
    return [face_b(), face_l(), face_d()]
