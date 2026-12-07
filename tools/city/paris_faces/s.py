# -*- coding: utf-8 -*-
"""
The dressing of level S, the South (game level 4): see docs/paris-faces.md.

Four of its faces are still lifes seen as large as landmarks (the pastry counter, the cinema, the
flea market's oddments, the boules), the clay court and the observatory garden are grounds with
their people. The bespoke small things are in src/three/props/fine/south.js (kinds `south...`).
Coordinates are the face's own, -1 to 1; when a face is turned to the player, +z is nearest.
"""
from shapely.geometry import Point, box as sbox
from engine import P, blob, disc, grove, patch, rect, row, strip


def T(b, face):
    """La Pâtisserie: the macaron tower on its doily, and the counter round it, every pastry another.
    The ants of `antParade` march along z = 0.9: nothing taller than a crumb stands there."""
    b.move('macarons', near=(0, 0), s=1.25)
    b.drop('macarons', near=(0.64, -0.58))
    b.drop('macarons', near=(0.36, -0.8))
    b.drop('eclair', near=(-0.6, -0.68))
    b.move('eclair', near=(0.6, 0.64), to=(-0.84, 0.0), rot=90, s=1.15)
    b.move('tart', near=(-0.6, 0.64), to=(-0.22, -0.84), s=0.9)
    b.add(
        # the far corners, either side of the tower
        P('southCakeStand', -0.66, -0.6, 20, s=1.25, seed=1),
        P('southPastryBox', 0.64, -0.58, -30, s=1.1, seed=1),
        # behind the tower, for whoever turns the cube: the tart and the sugar that ran out
        P('southDredger', 0.1, -0.9, 165, seed=1),
        # the east side: a religieuse, and a macaron somebody has bitten
        P('southReligieuse', 0.8, -0.12, 0, s=1.15, seed=0),
        P('southMacaron', 0.82, 0.25, -70, color='#7fd0e8', r=0.14, bite=1, seed=2),
        # the near side, clear of the ants' road
        P('southTongs', 0.62, 0.4, 90, s=1.4, color='#ff8a5c'),
        P('southMilleFeuille', -0.04, 0.64, 6, s=1.3),
        P('southParisBrest', -0.6, 0.5, 0, s=1.2, seed=1),
    )


GRAVEL = '#e8d6a6'
GRASS_DEEP = '#43b83a'


def F(b, face):
    """Pétanque: the giant boules on their court, and the world of the players round it. The
    court runs corner to corner; the free ground is the north-east and north-west corners, a
    strip to the west and the south-east corner. `carreau` plays along the south edge (z > 0.5)."""
    b.drop('grove')
    b.add(
        # gravel where the regulars sit, and deeper grass in the shade
        patch(blob(0.62, -0.76, 0.42, 0.2, n=18, wobble=0.25, seed=2), GRAVEL, h=0.004),
        patch(blob(-0.78, -0.8, 0.26, 0.22, n=16, wobble=0.3, seed=5), GRAVEL, h=0.004),
        patch(blob(0.86, 0.5, 0.2, 0.3, n=14, wobble=0.3, seed=3), GRASS_DEEP, h=0.003),
        patch(blob(-0.86, 0.62, 0.18, 0.3, n=14, wobble=0.35, seed=7), GRASS_DEEP, h=0.003),
        # the north-east: the old men's bench under a plane, their caps on the rack
        P('southOldMen', 0.5, -0.8, -30, s=1.5),
        P('planeTree', 0.9, -0.88, 0, s=1.35, seed=3),
        P('southCapRack', 0.95, -0.6, -90, s=1.5),
        P('southLeaves', 0.72, -0.62, 0, seed=1, n=10, r=0.18),
        # the north-west: the pastis table, in the shade of another plane
        P('southPastis', -0.74, -0.84, 30, s=1.5, seed=1),
        P('planeTree', -0.93, -0.52, 0, s=1.25, seed=6),
        P('southLeaves', -0.62, -0.62, 0, seed=4, n=9, r=0.16),
        # the west: the scoreboard where both teams can see it
        P('southScoreboard', -0.95, 0.08, 90, s=1.5, blue=9, red=11),
        # the south-east: a dog asleep under the third plane
        P('blossomTree', 0.94, 0.64, 0, s=1.2, seed=2),
        P('southDogAsleep', 0.82, 0.32, 30, s=1.6),
        P('southLeaves', 0.84, 0.46, 0, seed=7, n=8, r=0.14),
        # on the court, the circle they throw from
        P('southThrowRing', 0.32, 0.58, 0, s=1.5, seed=2),
    )


import math


def star(x, z, r, turn, color='#ffcb47'):
    pts = []
    for i in range(10):
        a = math.radians(turn + i * 36 - 90)
        d = r if i % 2 == 0 else r * 0.45
        pts.append((round(x + d * math.cos(a), 4), round(z + d * math.sin(a), 4)))
    return patch(pts, color, h=0.003)


def B(b, face):
    """Le Cinéma: the camera on its tripod over the long film strip (corner to corner, north-east
    to south-west), the red carpet down the middle, the popcorn at the near right where
    `popcornTime` goes off and the pigeons come down for it (keep x > 0.1, z > 0 low)."""
    b.add(
        # far side: the painted Moon of the first fantasy film, the lamp, the reel the strip comes off
        P('southMoon', -0.62, -0.62, 20),
        P('southSpotlight', 0.3, -0.76, -34),
        P('southReel', 0.74, -0.74, -135),
        P('southFilmCans', 0.78, -0.26, 15, seed=2),
        # the west: the director's chair, turned to the camera, the tramp's hat and cane on it
        P('southDirectorChair', -0.84, -0.18, 70),
        # the near side: a boater and round spectacles dropped by the carpet, tickets come undone
        P('southGlasses', -0.34, 0.8, 0),
        P('southTickets', 0.9, 0.06, 160, color='#ff8a5c'),
        # stars set into the floor, as on a walk of fame, each its own size and turn
        star(-0.88, 0.5, 0.07, 10), star(-0.32, -0.92, 0.06, 30), star(0.9, 0.6, 0.075, 50),
        star(0.58, 0.9, 0.055, 5), star(-0.9, -0.86, 0.05, 20),
    )

def tub(x, z, kind, seed):
    # a tree in a white tub; its own `kind` argument cannot go through P's keywords
    o = P('tubTree', x, z, 0, seed=seed)
    o['args']['kind'] = kind
    return o


CLAY_PALE = '#eb8a55'; CLAY_DEEP = '#c95a2c'; LAWN = '#4fbf45'


def L(b, face):
    # the clay court along its 20-degree axis; the stands either side, now two different crowds
    b.drop('topiary')
    b.drop('crowd')
    b.add(
        # the ground: a lawn behind each stand, raked paler clay at the corners, scuffed baselines
        patch(blob(-0.62, -0.86, 0.36, 0.14, n=18, wobble=0.2, seed=11), LAWN, h=0.003),
        patch(blob(0.52, 0.88, 0.4, 0.12, n=18, wobble=0.2, seed=12), LAWN, h=0.003),
        patch(blob(0.84, -0.74, 0.16, 0.24, n=14, wobble=0.3, seed=13), CLAY_PALE, h=0.002),
        patch(blob(-0.86, 0.66, 0.14, 0.3, n=14, wobble=0.3, seed=14), CLAY_DEEP, h=0.002),
        # the stands: sun-side with parasols on the far side, hats and a sleeper on the near side
        P('southStand', -0.188, -0.517, 200, reach=0.7, seed=1, n=10, w=1.2, side='sun'),
        P('southStand', 0.188, 0.517, 20, reach=0.7, seed=4, n=9, w=1.1, side='shade'),
        # far side, tall: a hedge and trees in white tubs behind the far stand
        P('hedge', -0.56, -0.93, 20, length=0.42, seed=3),
        tub(-0.92, -0.6, 'orange', 2),
        tub(-0.3, -0.93, 'laurel', 5),
        tub(0.9, -0.9, 'palm', 1),
        # beside the far stand, the groundsman with his roller and drag mat
        P('southGroundsKit', 0.6, -0.82, 20, seed=1),
        # near side, low: the line judge at the west baseline, the cooler and roses by the near stand
        P('southLineJudge', -0.9, 0.52, 110, s=1.2),
        P('southCooler', 0.88, 0.8, -40, s=1.3),
        P('roseBed', 0.4, 0.93, 20, seed=2),
        P('southBallBasket', -0.56, 0.86, 30, s=1.3, seed=1),
    )


GRAVEL_PALE = '#f1e3c2'


def R(b, face):
    # the observatory and the orrery above it stay; the one flat lawn becomes a little garden
    b.drop('patch', where=lambda o: o.get('args', {}).get('color') == '#86e04f')
    b.drop('grove')
    b.add(
        patch(rect(-0.6, 0.3, -0.06, 0.94), '#86e04f', h=0.004),
        patch(rect(0.06, 0.3, 0.6, 0.94), '#74d046', h=0.004),
        disc(0.0, 0.64, 0.19, GRAVEL_PALE, h=0.005),
        P('flowerBed', -0.33, 0.35, 0, w=0.46, d=0.07, color='#ff7fb0', seed=1),
        P('flowerBed', 0.33, 0.35, 0, w=0.46, d=0.07, color='#b594ff', seed=2),
        # on the lawns: the telescope and its queue of children, the armillary sphere
        P('southStargazers', -0.2, 0.6, 180, s=1.3, seed=1, n=3),
        P('southArmillary', 0.36, 0.62, 0, s=1.4, seed=2),
        P('southLampMoths', 0.8, 0.76, 180, s=1.3, seed=1),
        # trees, each a different one; the tall ones on the far side
        P('planeTree', -0.78, -0.72, 0, s=1.2, seed=8),
        P('blossomTree', 0.8, -0.72, 0, s=1.15, seed=3),
        P('poplar', -0.9, -0.3, 0, seed=2),
        P('poplar', 0.9, -0.36, 0, s=0.9, seed=5),
        tub(-0.84, 0.2, 'lemon', 4),
        tub(0.84, 0.2, 'laurel', 6),
        P('roseBed', -0.8, 0.7, 90, seed=4),
        # behind, along the drive to the door: clipped hedges, a bed of marigolds, a second stargazer
        P('hedge', -0.42, -0.86, 0, length=0.44, seed=7),
        P('hedge', 0.42, -0.86, 0, length=0.44, seed=2),
        P('flowerBed', 0.4, -0.66, 0, w=0.4, d=0.07, color='#ffb347', seed=5),
        P('southStargazers', -0.36, -0.58, 0, s=1.2, seed=2, n=2),
    )


def rug(x, z, w, d, turn, colors):
    """A rug laid out on the cobbles: bands of colour one inside the other, turned `turn` degrees."""
    out = []
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    for i, color in enumerate(colors):
        hw, hd = w / 2 - i * 0.022, d / 2 - i * 0.022
        pts = [(round(x + px * c - pz * s, 4), round(z + px * s + pz * c, 4)) for px, pz in [(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]]
        out.append(patch(pts, color, h=0.003 + i * 0.001))
    return out


def D(b, face):
    # the waltz floor stays round its gramophone; the oddments round it become stalls of different trades
    b.drop('bookstalls', near=(0.7, 0.88))
    b.drop('frame', near=(0.64, 0.12))
    b.add(
        # cobbles worn darker where the crowds stand, swept paler in front of the stalls
        patch(blob(0.6, 0.62, 0.3, 0.2, n=16, wobble=0.3, seed=21), '#d2b08a', h=0.002),
        patch(blob(-0.62, -0.5, 0.3, 0.22, n=16, wobble=0.3, seed=22), '#ecd5b0', h=0.002),
        patch(blob(0.62, -0.5, 0.26, 0.2, n=16, wobble=0.3, seed=23), '#d2b08a', h=0.002),
        patch(blob(-0.6, 0.62, 0.28, 0.18, n=16, wobble=0.3, seed=24), '#ecd5b0', h=0.002),
        *rug(0.88, -0.36, 0.2, 0.3, 15, ['#c8323f', '#ffcb47', '#27376b']),
        *rug(0.3, -0.86, 0.26, 0.16, 5, ['#7a5cc9', '#ff8fb0', '#fffaf0']),
        *rug(-0.88, 0.5, 0.18, 0.26, -10, ['#2f6b4a', '#f3e6cc', '#c97a3a']),
        P('southClockStall', 0.7, 0.86, 0, seed=1),
        P('southJunkHeap', 0.72, 0.16, -60, s=1.6, seed=2),
        P('southHaggle', -0.66, -0.42, 20, s=1.6, seed=1),
    )
