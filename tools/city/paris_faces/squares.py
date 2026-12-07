# -*- coding: utf-8 -*-
"""
The dressing of the four squares of flat Paris (see docs/paris-faces.md): the Opera, the
Republique, the Invalides and the Place d'Italie. Each function gets the square's Block as
tools/city/build.py made it (face coordinates, -1 to 1, z to the south) and the Face.

The small things of our own are in src/three/props/fine/places.js (kinds starting with `place`);
most of them are drawn at the size of the game's peg person and set down here at s 0.55 to 0.7.
"""
from shapely.geometry import Point, box as sbox
from engine import P, disc, grove, patch, rect, row, strip

GOLD_STONE = '#e9d9b8'
JOINT = '#e2d2b2'
LAWN = '#8fd468'
LAWN_DARK = '#79c457'


def PK(name, x, z, rot, variant, **more):
    """P() for a prop whose own argument is called `kind` (which P keeps for the prop's name)."""
    o = P(name, x, z, rot, **more)
    o.setdefault('args', {})['kind'] = variant
    return o


def opera(b, face):
    """A gala night on the grand stair: the carpet, the carriages, the gowns, the dancers at the side."""
    b.drop('streetLamp').drop('grove')
    for o in b.find('houseRow', near=(-0.87, 0.5)):
        o['args']['quirks'] = ['awnings', 'flowers']
    # The paving in panels of a second tone, a darker band at the foot of the stair, the kerb round it.
    b.add(patch(rect(-0.6, -0.2, 0.6, -0.1), GOLD_STONE, h=0.004, y=0.008),
          strip([(-0.3, -0.1), (-0.3, 0.55)], 0.022, JOINT, h=0.004, y=0.008),
          strip([(0.3, -0.1), (0.3, 0.55)], 0.022, JOINT, h=0.004, y=0.008),
          strip([(-0.6, 0.2), (-0.14, 0.2)], 0.022, JOINT, h=0.004, y=0.008),
          strip([(0.14, 0.2), (0.6, 0.2)], 0.022, JOINT, h=0.004, y=0.008),
          strip([(-0.62, 0.56), (0.62, 0.56)], 0.03, '#d8c7a6', h=0.006, y=0.004))
    # Lawns in the two near corners, beds of their own in each.
    b.add(patch(rect(0.22, 0.64, 0.74, 0.98), LAWN, h=0.006),
          patch(rect(-0.76, 0.84, -0.5, 0.98), LAWN_DARK, h=0.006),
          P('flowerBed', 0.42, 0.86, 0, w=0.18, d=0.06, color='#ff6f8e', seed=3),
          P('planeTree', 0.64, 0.78, 0, seed=2), P('chestnut', -0.64, 0.92, 0, seed=4))
    # The gala.
    b.add(P('placeGala', 0, -0.18, 0, s=0.6, reach=0.5),
          PK('streetLamp', -0.19, -0.12, 0, 2), PK('streetLamp', 0.19, -0.12, 0, 2),
          PK('placeArrival', -0.17, 0.34, 180, 'carriage', s=0.6, reach=0.36, seed=1),
          PK('placeArrival', 0.33, 0.35, 180, 'car', s=0.6, reach=0.3, seed=2),
          P('placeDancers', -0.64, -0.05, 90, s=0.6, reach=0.2),
          P('placeFlowerSeller', 0.44, 0.04, -90, s=0.6, reach=0.22, seed=1))
    face.keep_line.append(sbox(-0.07, -0.22, 0.07, 0.26))
    # The café terrace across the way, the kiosk, the métro, the column of playbills, more lamps.
    b.add(P('cafeTables', -0.6, 0.42, 90, n=3, seed=5),
          P('newsKiosk', -0.62, 0.7, 0, seed=4),
          P('metroEntrance', -0.3, 0.78, 0, seed=1),
          P('morrisColumn', 0.64, -0.16, 0, seed=2),
          PK('streetLamp', 0.62, 0.42, 0, 1), PK('streetLamp', -0.62, 0.14, 0, 3),
          P('pigeons', 0.2, 0.08, 30, s=0.55))


PLAZA = '#e9e2d4'
PLAZA_LINE = '#dcd2c1'


def republique(b, face):
    """The great paved square: skaters, a brocante and a market along the north, a demonstration, the water mirror, the lion."""
    b.drop('carousel').drop('grove').drop('streetLamp')
    # The plaza: pale stone round the statue's own paving, ruled into long panels (the roads left clear).
    b.add(patch(rect(-0.96, -0.76, 0.76, -0.12), PLAZA, h=0.004),
          patch(rect(0.12, -0.12, 0.76, 0.96), '#e6dfd0', h=0.004),
          patch(rect(-0.96, 0.12, -0.12, 0.96), '#ece4d3', h=0.004))
    for x in (-0.62, -0.3, 0.3):
        b.add(strip([(x, -0.76), (x, -0.14)], 0.016, PLAZA_LINE, h=0.004, y=0.002))
    for z in (0.42, 0.72):
        b.add(strip([(-0.96, z), (-0.14, z)], 0.016, PLAZA_LINE, h=0.004, y=0.002))
    b.add(strip([(0.14, 0.62), (0.76, 0.62)], 0.016, PLAZA_LINE, h=0.004, y=0.002))
    # North: the skaters' corner, then a brocante of two tables and a market stall along the houses.
    b.add(P('placeSkate', -0.56, -0.36, 0, s=0.6, reach=0.3),
          P('placeBrocante', -0.46, -0.64, 0, s=0.6, reach=0.2, seed=1),
          P('placeBrocante', 0.04, -0.64, 0, s=0.6, reach=0.2, seed=2),
          P('marketStall', 0.5, -0.63, 0, seed=4))
    # The lion out in front of the statue, the demonstration in the south-west, the water mirror in the south-east.
    b.add(P('placeLion', 0, 0.33, 0, s=0.6, reach=0.2),
          P('placeDemo', -0.5, 0.42, 20, s=0.62, reach=0.22),
          P('placeMirror', 0.47, 0.4, 0, s=0.6, reach=0.26),
          P('placeRedBalloon', 0.38, 0.8, 0, s=0.6, reach=0.22))
    # The café on the east side, trees, lamps, a fountain to drink from, the pigeons.
    b.add(P('cafeTables', 0.62, -0.36, -90, n=2, seed=2),
          P('planeTree', -0.84, 0.82, 0, seed=5), P('planeTree', 0.88, 0.9, 0, seed=1),
          P('chestnut', -0.86, -0.24, 0, seed=2),
          PK('streetLamp', 0.3, -0.36, 0, 1), PK('streetLamp', -0.3, 0.66, 0, 0),
          P('wallaceFountain', 0.64, 0.04, 0, seed=1),
          P('pigeons', -0.26, 0.24, 0, s=0.5, seed=3),
          P('benchPeople', -0.56, 0.78, 0, seed=2), P('bikeRack', -0.3, 0.88, 0, seed=1), P('newsKiosk', 0.62, 0.68, -90, seed=6))


def invalides(b, face):
    """The esplanade: four lawns each with a life of its own, the band and the guard at the church door."""
    b.drop('patch').drop('grove')
    b.move('traffic', r=0.61)
    b.move('cannons', to=(0.56, -0.5), rot=150)
    # The four lawns, no two alike: mown in stripes, round a gravel pitch, worn by the goalmouths, long and clovered.
    b.add(patch(rect(0.3, -0.97, 0.97, -0.3), LAWN, h=0.004))
    for k in range(4):
        x0 = 0.36 + k * 0.16
        b.add(strip([(x0, -0.95), (x0, -0.32)], 0.07, '#6cb84c', h=0.004, y=0.005))
    b.add(patch(rect(-0.97, -0.97, -0.3, -0.3), '#86d062', h=0.004),
          patch(rect(-0.86, -0.82, -0.4, -0.5), '#e8d4a8', h=0.004, y=0.002))
    b.add(patch(rect(-0.97, 0.3, -0.3, 0.97), '#92d66c', h=0.004),
          disc(-0.86, 0.64, 0.07, '#c9d98a', h=0.004, y=0.002), disc(-0.38, 0.64, 0.06, '#c9d98a', h=0.004, y=0.002))
    b.add(patch(rect(0.3, 0.3, 0.97, 0.97), '#6fbf55', h=0.004))
    # Box edging round the lawns where they meet the paths, broken at the corners.
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.add(strip([(sx * 0.32, sz * 0.62), (sx * 0.32, sz * 0.95)], 0.03, '#2f7a46', h=0.02, y=0.004),
                  strip([(sx * 0.62, sz * 0.32), (sx * 0.95, sz * 0.32)], 0.03, '#2f7a46', h=0.02, y=0.004))
    # North-east: the guns.  North-west: petanque.  South-west: the kick-about.  South-east: rabbits at dusk.
    b.add(P('placeCannonRow', 0.66, -0.84, 0, s=0.55, reach=0.24),
          P('placePetanque', -0.63, -0.66, 0, s=0.62, reach=0.2),
          P('placeKickabout', -0.645, 0.67, 0, s=0.62, reach=0.3),
          P('placeRabbits', 0.66, 0.62, 0, s=0.65, reach=0.18))
    # Yews of different cuts along the lawns' edges (and a few trees of different kinds at the outer corners).
    for i, (x, z) in enumerate([(0.38, -0.38), (0.9, -0.38), (-0.38, -0.38), (-0.92, -0.92), (-0.38, 0.38),
                                (-0.92, 0.38), (0.38, 0.38), (0.92, 0.92), (0.38, 0.92), (0.92, 0.4)]):
        b.add(P('placeYew', x, z, 0, s=0.8, seed=i))
    b.add(P('planeTree', -0.88, -0.36, 0, seed=3), P('chestnut', 0.9, 0.66, 0, seed=1),
          P('cypress', -0.4, -0.92, 0, seed=2))
    # The band of the Garde on the church steps, a mounted trooper either side.
    b.add(P('placeBand', 0, 0.48, 0, s=0.55, reach=0.14),
          P('placeHorseGuard', -0.3, 0.4, -90, s=0.55, reach=0.12, seed=0),
          P('placeHorseGuard', 0.3, 0.4, -90, s=0.55, reach=0.12, seed=1))


def italie(b, face):
    """The square on the edge of the Chinese quarter: a cinema, the dragon dance, lanterns, noodles, a market."""
    b.drop('carousel').drop('streetLamp').drop('houseRow', near=(0.56, -0.88))
    # The round lawn broken up: a ring of beds of different flowers round the fountain's paving.
    for i, (x, z, rot, c) in enumerate([(0, -0.47, 0, '#ff6f8e'), (0.47, 0, 90, '#ffcb47'), (0, 0.47, 0, '#b594ff'),
                                        (-0.47, 0, 90, '#ff9a3c')]):
        b.add(P('flowerBed', x, z, rot, w=0.2, d=0.07, color=c, seed=i + 5))
    for i, (x, z) in enumerate([(0.33, -0.33), (0.33, 0.33), (-0.33, 0.33), (-0.33, -0.33)]):
        b.add(P('placeYew', x, z, 0, s=0.6, seed=i + 12))
    # North-east: the cinema where the houses stood, its lamps.
    b.add(P('placeCinema', 0.52, -0.8, 0, s=0.6, reach=0.4),
          PK('streetLamp', 0.18, -0.6, 0, 2), PK('streetLamp', -0.44, -0.54, 0, 3))
    # The south: the Chinese quarter coming up to the square, under its lanterns.
    # Its paving: warm stone in panels, a red kerb toward the square, a ring worn by the dance.
    b.add(patch(rect(-0.96, 0.54, -0.14, 0.97), '#f0dcc8', h=0.004),
          patch(rect(-0.96, 0.54, -0.8, 0.97), '#ead0b8', h=0.004, y=0.001),
          strip([(-0.96, 0.55), (-0.14, 0.55)], 0.02, '#c8484a', h=0.004, y=0.002),
          disc(-0.55, 0.66, 0.2, '#e6c4a6', h=0.004, y=0.002), disc(-0.55, 0.66, 0.16, '#f6e6d2', h=0.004, y=0.003),
          disc(-0.22, 0.9, 0.05, '#e2c6ae', h=0.004, y=0.002))
    for x in (-0.82, -0.3):
        b.add(strip([(x, 0.57), (x, 0.96)], 0.012, '#e2c6ae', h=0.004, y=0.002))
    for z in (0.82,):
        b.add(strip([(-0.96, z), (-0.7, z)], 0.012, '#e2c6ae', h=0.004, y=0.002),
              strip([(-0.4, z), (-0.14, z)], 0.012, '#e2c6ae', h=0.004, y=0.002))
    b.add(
          P('placeLanterns', -0.55, 0.9, 0, s=0.6, reach=0.3, length=1.2, seed=1),
          P('placeDragon', -0.55, 0.62, 0, s=0.62, reach=0.3),
          P('placeNoodles', 0.36, 0.56, 0, s=0.6, reach=0.2),
          P('placeLanterns', 0.36, 0.44, 0, s=0.5, reach=0.16, length=0.5, seed=4),
          P('marketStall', 0.72, 0.6, 0, seed=6), P('marketStall', 0.74, -0.32, -90, seed=9))
    b.move('bookstalls', to=(0.4, 0.86), rot=180)
    b.add(P('cafeTables', -0.64, -0.36, 90, n=2, seed=8), P('pigeons', 0.2, 0.3, 0, s=0.5, seed=5))
