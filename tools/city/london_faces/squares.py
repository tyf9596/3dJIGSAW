# -*- coding: utf-8 -*-
"""
London's four squares: the cells of the flat city that belong to no level (london.py, SQUARE_CELLS).
Each is one cell, 2 x 2 tiles, in its own coordinates from -1 to 1, -z north. The props are in
src/three/props/london/squares.js (kinds prefixed sq) and src/three/props/london/common.js.

A square is never a jigsaw and no tick runs on it: whatever is placed here is seen as built.
"""
from shapely.geometry import Point, box as sbox

from engine import P, Square, blob, disc, patch, rect, strip

AVENUE = '#b9b1c9'
STONE = '#efe4cf'
EDGE = '#b9aa8f'
PAVING = '#f6ecd8'
FLAG = '#e6d8bd'      # the darker flagstones of a second tone
GRANITE = '#d4c6ab'
LAWN = '#63c96a'
LAWN2 = '#4fb85e'
ZEBRA = '#fffaf0'


def K(name, x=0.0, z=0.0, rot=0, **args):
    """P for a kind whose own argument is called `kind` (P takes that name for itself)."""
    o = P(name, x, z, rot)
    o['args'] = args
    return o


def zebra(x, z, n=5, along='x', w=0.2, step=0.034, bar=0.018):
    """A zebra crossing over a road `w` wide: white bars across it at x, z."""
    out = []
    for i in range(n):
        o = (i - (n - 1) / 2) * step
        if along == 'x':      # the road runs north-south, the crossing goes east-west
            out.append(patch(rect(x - w / 2 + 0.01, z + o - bar / 2, x + w / 2 - 0.01, z + o + bar / 2), ZEBRA, h=0.003, y=0.004))
        else:
            out.append(patch(rect(x + o - bar / 2, z - w / 2 + 0.01, x + o + bar / 2, z + w / 2 - 0.01), ZEBRA, h=0.003, y=0.004))
    return out


def ring(x, z, r0, r1, n=28):
    """The road round an island: a ring drawn as a disc of road under a disc of paving."""
    return [disc(x, z, r1, AVENUE, h=0.004), disc(x, z, r0 + 0.012, GRANITE, h=0.006), disc(x, z, r0, PAVING, h=0.008)]


# ------------------------------------------------------------------ Piccadilly Circus (0, -2)
#
# `regent` runs north-south through x = 0. The fountain stands in the road, which swings round it;
# the curved corner with the screens at the north-east, the theatre on the west side.

def piccadilly():
    EX, EZ = 0.0, 0.2
    objs = [
        patch(rect(-1, -1, -0.12, -0.1), FLAG, h=0.003),
        patch(rect(0.12, 0.4, 1, 1), FLAG, h=0.003),
        *ring(EX, EZ, 0.31, 0.44),
        P('sqEros', EX, EZ, 0, y=0.008, reach=0.42),
        P('sqScreens', 0.99, -0.99, -90, reach=0.75),
        P('sqTheatre', -0.66, -0.56, 90, reach=0.45),
        P('sqLivingStatue', 0.5, -0.12, -30),
        P('sqPigeons', 0.5, 0.62, 200, reach=0.32),
        P('bus', 0.05, -0.62, 90, seed=3),
        P('cab', -0.05, 0.82, -90),
        P('tubeEntrance', -0.6, 0.82, 0),
        P('terrace', -0.9, 0.45, 90, length=0.9, n=4, seed=21, style='shops', reach=0.5),
        K('lampPost', -0.2, -0.2, kind=1), K('lampPost', 0.2, 0.68, kind=3),
        P('phoneBox', -0.32, 0.6, 90, seed=1),
        P('sqRickshaw', 0.36, -0.52, 160),
        P('bikeRack', 0.72, -0.22, 90, n=5, seed=2),
        P('tubTree', 0.24, -0.86, kind='laurel', seed=1),
        P('pillarBox', -0.2, -0.86),
        P('dogWalker', 0.78, 0.3, 90, seed=2),
        *zebra(0, -0.4, along='x'),
        *zebra(0, 0.85, along='x'),
    ]
    return Square((0, -2), 'Piccadilly Circus', objs, ground=STONE, edge=EDGE,
                  keep=[Point(EX, EZ).buffer(0.44)])


# ------------------------------------------------------------------ Vauxhall Cross (-1, 1)
#
# `lambeth` comes down north-south through x = 0 from the bridge just past the north edge. The
# bridge's bronze women stand either side of it at the bridge foot; the ziggurat on the west, the
# bus station on the east, the railway viaduct across the whole square, the city farm beyond it.

def vauxhall():
    objs = [
        patch(rect(-0.98, -0.98, -0.13, -0.1), FLAG, h=0.003),
        patch(rect(0.12, -0.98, 0.98, -0.12), GRANITE, h=0.003),
        patch(rect(0.24, 0.5, 0.92, 1.0), LAWN, h=0.004),
        patch(blob(0.62, 0.86, 0.12, 0.07, wobble=0.2), '#9a6a45', h=0.002, y=0.004),
        patch(rect(-0.98, 0.5, -0.13, 0.98), LAWN2, h=0.004),
        strip([(-0.98, 0.62), (-0.14, 0.62)], 0.06, PAVING, y=0.004),
        P('sqZiggurat', -0.56, -0.48, 0, s=0.84, reach=0.6),
        K('sqBronzeLady', -0.2, -0.86, 0, kind=0),
        K('sqBronzeLady', 0.2, -0.86, 0, kind=2),
        P('sqBusStation', 0.54, -0.34, 0, s=0.9, reach=0.5),
        P('bus', 0.48, -0.66, 180, seed=7),
        P('bus', -0.05, -0.08, -90, seed=2),
        P('cab', 0.05, -0.5, 90),
        P('sqViaduct', 0, 0.3, 0, reach=1),
        P('sqCityFarm', 0.56, 0.76, 0, s=0.78, reach=0.3),
        P('londonPlane', -0.75, 0.82, seed=1), P('londonPlane', -0.3, 0.86, seed=2),
        P('deckChairs', -0.55, 0.8, 0, n=3, seed=4),
        P('kiteFlyer', -0.82, 0.62, 0, seed=3),
        K('lampPost', -0.16, 0.7, kind=2), K('lampPost', 0.16, -0.08, kind=3),
        P('pillarBox', -0.16, -0.08),
        *zebra(0, -0.62, along='x'),
    ]
    return Square((-1, 1), 'Vauxhall Cross', objs, ground=STONE, edge=EDGE)


# ------------------------------------------------------------------ Elephant & Castle (1, 2)
#
# `kennington` runs east-west through z = 0. A roundabout round the steel box; the elephant on its
# pedestal, the striped tower and two council blocks along the north; the market and the war
# museum with its guns along the south.

def elephant():
    objs = [
        disc(0, 0, 0.42, AVENUE, h=0.004),
        disc(0, 0, 0.27, GRANITE, h=0.006),
        disc(0, 0, 0.255, LAWN, h=0.008),
        disc(0, 0, 0.17, PAVING, h=0.01),
        P('sqFaradayBox', 0, 0, 0, y=0.01, reach=0.26),
        patch(rect(-0.98, -0.98, -0.12, -0.42), FLAG, h=0.003),
        patch(rect(0.14, 0.42, 0.98, 0.98), LAWN, h=0.004),
        strip([(0.5, 0.42), (0.5, 0.98)], 0.07, PAVING, y=0.004),
        P('sqElephant', -0.48, -0.5, 0, reach=0.2),
        P('sqTowerBlock', -0.82, -0.72, 0, seed=0),
        P('sqStrata', 0.46, -0.62, 0, reach=0.26),
        P('sqTowerBlock', 0.84, -0.6, -90, seed=1),
        P('sqMarket', -0.5, 0.62, 0, reach=0.42),
        P('sqWarMuseum', 0.55, 0.6, 0, s=0.72, reach=0.45),
        P('bus', 0.0, -0.36, 180, seed=5),
        P('cab', 0.3, 0.33, 180),
        P('tubeEntrance', -0.2, -0.6, 0),
        K('lampPost', -0.5, 0.3, kind=1), K('lampPost', 0.5, -0.3, kind=3),
        P('pigeons', -0.2, 0.38, n=5, seed=3),
        P('sqBusStop', -0.62, -0.2, 0),
        P('chessPlayers', 0.78, -0.24, 0, seed=2),
        P('picnic', 0.28, 0.82, 20, seed=2),
        P('northFoodTruck', 0.02, -0.88, 0, seed=1),
        P('jogger', 0.86, 0.72, 0, path=[[0, -0.2], [0, 0.2]], seed=4),
        *zebra(-0.62, 0, along='z'),
        *zebra(0.66, 0, along='z'),
    ]
    return Square((1, 2), 'Elephant & Castle', objs, ground=STONE, edge=EDGE,
                  keep=[Point(0, 0).buffer(0.27)])


# ------------------------------------------------------------------ The Square Mile (2, -1)
#
# `mall` (east-west, z = 0) and `bishopsgate` (north-south, x = 0) cross at the centre. The
# Guildhall and its yard (the old Roman amphitheatre marked in dark paving) in the north-west,
# the Wren steeple with its dragon in the north-east, a livery hall and the pump in the south-west,
# a pocket garden in the south-east; a dragon at each end of the crossing.

def square_mile():
    objs = [
        patch(rect(-0.98, -0.98, -0.12, -0.12), FLAG, h=0.003),
        patch(blob(-0.55, -0.27, 0.24, 0.1), '#9c8f80', h=0.003, y=0.003),
        patch(blob(-0.55, -0.27, 0.2, 0.075), FLAG, h=0.003, y=0.005),
        patch(rect(0.13, 0.13, 0.98, 0.98), LAWN, h=0.004),
        strip([(0.13, 0.55), (0.6, 0.55), (0.98, 0.3)], 0.06, PAVING, y=0.004),
        strip([(0.55, 0.55), (0.55, 0.98)], 0.06, PAVING, y=0.004),
        patch(rect(-0.98, 0.13, -0.13, 0.98), GRANITE, h=0.003),
        P('sqGuildhall', -0.55, -0.68, 0, s=0.95, reach=0.45),
        P('sqSteeple', 0.5, -0.5, 0, reach=0.3),
        P('terrace', 0.62, -0.92, 0, length=0.66, n=3, seed=31, style='georgian', reach=0.35),
        P('sqLiveryHall', -0.55, 0.66, 0, reach=0.3),
        P('sqPump', -0.2, 0.2, 0),
        K('sqDragon', 0.22, -0.22, 225, kind=0),
        K('sqDragon', -0.22, -0.22, 135, kind=1),
        P('sqCityFolk', -0.4, 0.28, 0, reach=0.25),
        P('londonPlane', 0.32, 0.3, seed=3), P('londonPlane', 0.82, 0.78, seed=4),
        P('benchPeople', 0.76, 0.42, 200),
        P('squirrel', 0.4, 0.75, seed=2),
        P('flowerStall', 0.3, 0.84, 0),
        P('cab', 0.05, -0.62, 90), P('bus', -0.6, -0.04, 180, seed=9),
        K('lampPost', 0.16, 0.16, kind=2), K('lampPost', -0.16, -0.66, kind=1),
        P('phoneBox', 0.18, -0.72, -90, seed=3),
        P('bollards', -0.82, 0.18, 0, n=4, length=0.3, seed=1),
        P('sunbathers', 0.5, 0.24, 10, seed=1),
        P('streetClock', -0.2, -0.44, 0, s=0.6, seed=1),
        *zebra(0, 0.4, along='x'),
        *zebra(0.42, 0, along='z'),
    ]
    return Square((2, -1), 'The Square Mile', objs, ground=STONE, edge=EDGE)


def squares():
    return [piccadilly(), vauxhall(), elephant(), square_mile()]
