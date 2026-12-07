# -*- coding: utf-8 -*-
"""The City, faces T (St Paul's & London Bridge), L (Bankside & the Globe), R (Tower Bridge & the Tower).

Props are in src/three/props/london/city.js (kinds prefixed ct). Each face's little scene is a
prop at the face's centre; it knows where the props it plays with stand from the constants in
that file (FIRE, …), which must agree with the positions here.
"""
import math

from shapely.geometry import Polygon
from engine import P, Panel, blob, disc, patch, rect, strip

FACES = {
    'T': dict(name="St Paul's & London Bridge", ground='#efe4cf', edge='#b9aa8f',
              blurb="Wren built St Paul's after the Great Fire of 1666, which began in a baker's in Pudding Lane. "
                    'The Monument stands 202 feet from where the fire started, and is 202 feet tall.'),
    'L': dict(name='Bankside & the Globe', ground='#efe4cf', edge='#b9aa8f',
              blurb="Shakespeare's Globe is round, timbered and open to the sky; the groundlings stand in the yard. "
                    'The power station beside it is now a gallery of modern art.'),
    'R': dict(name='Tower Bridge & the Tower', ground='#efe4cf', edge='#b9aa8f',
              blurb='The bascules of Tower Bridge still lift for tall ships. '
                    'Six ravens are kept at the Tower: the story goes that if they ever leave, the kingdom will fall.'),
}

NORTH = '#efe4cf'
SOUTH = '#f2e2c6'


def PK(name, x, z, variant, **more):
    """P() for a kind whose own argument is called `kind` (P takes that name for itself)."""
    o = P(name, x, z, **more)
    o.setdefault('args', {})['kind'] = variant
    return o


def bank_colour(north, south):
    return lambda piece: north if piece.centroid.y < 0.1 else south


def face_t():
    cobble = '#d8c8a8'
    objs = [
        # The ground: St Paul's churchyard (lawn and paving), the Monument's square, Pudding Lane,
        # the riverside walks on both banks, the paved landings of the two bridges.
        patch(rect(-0.99, -0.99, -0.12, -0.3), '#8fd27a', h=0.01),
        patch(rect(-0.93, -0.9, -0.17, -0.38), '#efe2c8', h=0.012),
        strip([(-0.5, -0.3), (-0.5, -0.26)], 0.12, '#e6d6b6', h=0.013),
        disc(0.3, -0.62, 0.13, '#e4d5b6', h=0.008),
        strip([(0.5, -1.02), (0.5, -0.22)], 0.08, cobble, h=0.007),
        strip([(0.12, -0.255), (1.02, -0.255)], 0.05, '#e9dcc2', h=0.007),
        strip([(-1.02, -0.29), (-0.12, -0.27)], 0.05, '#e9dcc2', h=0.007),
        strip([(-1.02, 0.52), (1.02, 0.52)], 0.07, '#e7d6b4', h=0.007),
        patch(rect(0.22, 0.6, 0.98, 0.98), '#e9dcc4', h=0.006),
        patch(rect(0.8, 0.86, 0.98, 0.98), '#8fd27a', h=0.01),
        patch(rect(-0.98, 0.6, -0.1, 0.72), '#e4d3b0', h=0.006),
        # The subject: St Paul's north of the river, the footbridge aimed at its dome.
        P('ctStPauls', -0.5, -0.65, s=0.8, reach=0.5),
        P('ctMillennium', -0.5, 0.1, rot=90, length=0.8, reach=0.42),
        P('ctLondonBridge', 0, 0.12, rot=90, length=0.78, reach=0.42),
        # The City side: the Monument, Pudding Lane and its bakery, Wren's steeples.
        P('ctMonument', 0.3, -0.62),
        P('ctBakery', 0.68, -0.5, rot=-90),
        PK('ctWrenChurch', 0.72, -0.84, 1, seed=2),
        PK('ctWrenChurch', 0.3, -0.88, 0, seed=3),
        PK('ctWrenChurch', 0.245, -0.34, 3, seed=5),
        PK('lampPost', -0.2, -0.27, 0),
        PK('lampPost', 0.95, -0.27, 0),
        P('pillarBox', 0.16, -0.5),
        P('londonPlane', -0.06, -0.92, seed=2),
        # Southwark: the cathedral, the warehouses of Bankside, trees, a red box, a stall.
        P('ctSouthwark', 0.52, 0.78, reach=0.3),
        P('terrace', -0.52, 0.87, length=0.8, n=4, seed=3, style='warehouse'),
        P('londonPlane', -0.9, 0.62, seed=4),
        P('londonPlane', 0.9, 0.62, seed=5),
        P('phoneBox', -0.18, 0.64, seed=2),
        PK('lampPost', -0.75, 0.55, 1),
        PK('lampPost', 0.25, 0.55, 1),
        P('marketStall', 0.88, 0.92, seed=3),
        P('benchPeople', -0.32, 0.64, seed=1),
        # Traffic on the bridge and the river.
        P('bus', -0.045, 0, path=[[0, 0.95], [0, -0.95]], seed=8, reach=1),
        P('cab', 0.045, 0, path=[[0, -0.95], [0, 0.95]], seed=3, reach=1),
        PK('thamesBoat', 0.58, 0.04, 'cruiser', path=[[-0.3, 0], [0.32, 0]], seed=2, reach=0.45),
        PK('thamesBoat', 0.6, 0.27, 'tug', path=[[0.28, 0], [-0.3, 0]], seed=4, reach=0.45),
        PK('thamesBoat', -0.82, 0.14, 'barge', seed=5),
        P('ctFireScene', 0, 0, reach=1),
    ]
    return Panel('CT', 'T', objs, land=bank_colour(NORTH, SOUTH))


# Where the Globe stands on L (GLOBE in city.js).
GLOBE_X, GLOBE_Z = 0.2, 0.32


def south_of_river_l(piece):
    # the river runs diagonally from the top to the east edge; the small piece north-east of it is the City
    c = piece.centroid
    return NORTH if c.x > 0.25 and c.y < -0.2 else SOUTH


def face_l():
    walk = [(-0.62, -1.02), (-0.32, -0.75), (-0.07, -0.5), (0.18, -0.22), (0.43, 0.04), (0.68, 0.36), (1.02, 0.4)]
    objs = [
        # The ground: the Thames path along the river, the gallery's lawn with its birches, the
        # Globe's paved piazza, Clink Street's cobbles, the dock's quay.
        strip(walk, 0.09, '#e6d6b4', h=0.008),
        strip(walk, 0.015, '#cdb896', h=0.01),
        patch(blob(-0.33, -0.62, 0.17, 0.1, wobble=0.15, seed=2), '#8fd27a', h=0.01),
        patch(blob(-0.72, -0.08, 0.16, 0.12, wobble=0.15, seed=5), '#9ad97e', h=0.01),
        disc(GLOBE_X, GLOBE_Z, 0.3, '#eadbbd', h=0.007),
        strip([(-1.02, 0.86), (0.4, 0.86)], 0.07, '#d4c2a2', h=0.007),
        strip([(0.34, 0.61), (0.92, 0.61)], 0.03, '#e2d2b2', h=0.006),
        strip([(0.34, 0.875), (0.92, 0.875)], 0.03, '#e2d2b2', h=0.006),
        patch(blob(-0.86, 0.48, 0.1, 0.14, wobble=0.2, seed=3), '#7fcf6a', h=0.012),
        # The subjects: the Globe, the power station that is a gallery, the Golden Hinde in her dock.
        P('ctGlobe', GLOBE_X, GLOBE_Z, reach=0.26),
        P('ctTateModern', -0.48, -0.3, rot=135, reach=0.5),
        P('ctGoldenHinde', 0.62, 0.74, reach=0.22),
        # Bankside: the Clink, the riverside pub, an old row of timbered houses, trees.
        P('ctClink', -0.3, 0.68),
        P('pub', 0.82, 0.52, seed=4),
        P('terrace', -0.72, 0.95, length=0.5, n=3, seed=6, style='tudor'),
        P('chestnut', -0.86, 0.48, seed=2),
        P('poplar', -0.2, -0.66, seed=3),
        P('poplar', -0.42, -0.56, seed=4),
        P('poplar', -0.75, -0.12, seed=1),
        P('londonPlane', 0.48, 0.12, seed=7),
        P('londonPlane', -0.02, 0.86, seed=3),
        PK('lampPost', 0.05, -0.36, 0),
        PK('lampPost', 0.58, 0.24, 0),
        P('phoneBox', -0.02, 0.62, seed=5),
        P('benchPeople', 0.56, 0.2, rot=-50, seed=2),
        P('balloonSeller', -0.1, 0.25, seed=1),
        # The City across the water: a dark needle steeple, a plane tree.
        PK('ctWrenChurch', 0.84, -0.66, 2, rot=-40, seed=7),
        P('londonPlane', 0.6, -0.9, seed=9),
        # On the river: an eight rowing up past the gallery.
        PK('thamesBoat', 0.4, -0.42, 'rowers', path=[[-0.28, -0.3], [0.28, 0.32]], seed=3, reach=0.45),
        P('ctGlobePlay', 0, 0, reach=1),
    ]
    return Panel('CT', 'L', objs, land=south_of_river_l, ponds=[Polygon(blob(0.62, 0.74, 0.25, 0.1, n=16, wobble=0.05, seed=4))])


# Where face R's scene expects things (RIVER, TOWER, ROAD_N/S, WHARF, ROOF in city.js): the
# bridge's centre at (0.4, 0), laid across the river at a slant (rot 55, its piers turned 35 to run
# with the water) so that from the face's view its middle opens beside the south tower; the
# approach roads bend from its ends to the face's edges; the Tower at (-0.45, -0.64), the Warder
# and his cannon on the wharf east of it.
BRIDGE_X = 0.4
BRIDGE_ROT = 55
ROAD_N = [(0.82, -1.06), (0.83, -0.75), (0.807, -0.582)]
ROAD_S = [(-0.007, 0.582), (-0.03, 0.75), (-0.02, 1.06)]


def bridge_end(sign):
    """The middle of the bridge's road end (sign -1 north, +1 south), as city.js toFace(0, sign * 0.61)."""
    t = math.radians(BRIDGE_ROT - 90)
    z = sign * 0.61
    return (BRIDGE_X + z * math.sin(t), z * math.cos(t))


def face_r():
    road = '#b4adc2'
    kerb = '#efe6d2'
    north = ROAD_N + [bridge_end(-1)]
    south = [bridge_end(1)] + ROAD_S
    objs = [
        # The ground: the approach roads bending to the bridge's ends, the wharf along the Tower's
        # river front, Tower Hill's paving with the Warder's cannon, the Queen's Walk on the south
        # bank (broken where the bridge comes down), the lawn and plaza round City Hall, the paving
        # round the Scoop, Butler's Wharf's cobbles in two tones.
        strip(north, 0.17, kerb, h=0.011),
        strip(north, 0.1, road, h=0.012),
        strip(south, 0.17, kerb, h=0.011),
        strip(south, 0.1, road, h=0.012),
        strip([(-1.02, -0.31), (0.3, -0.31)], 0.06, '#e4d4b2', h=0.007),
        patch(blob(0.14, -0.43, 0.15, 0.1, wobble=0.12, seed=3), '#e2d3b4', h=0.007),
        strip([(-1.02, 0.33), (-0.02, 0.33)], 0.07, '#e6d6b4', h=0.007),
        strip([(0.32, 0.33), (1.02, 0.33)], 0.07, '#e6d6b4', h=0.007),
        patch(blob(-0.28, 0.58, 0.2, 0.15, wobble=0.08, seed=2), '#e9dcc4', h=0.006),
        patch(blob(-0.68, 0.72, 0.24, 0.17, wobble=0.15, seed=5), '#8fd27a', h=0.01),
        patch(rect(0.14, 0.42, 0.98, 0.98), '#d4c2a2', h=0.006),
        disc(0.27, 0.78, 0.19, '#e8dcc6', h=0.007),
        patch(rect(0.52, 0.7, 0.98, 0.98), '#c4ae8a', h=0.008),
        strip([(0.52, 0.84), (0.98, 0.84)], 0.03, '#e2d2b2', h=0.009),
        patch(blob(0.56, -0.86, 0.15, 0.1, wobble=0.15, seed=8), '#8fd27a', h=0.01),
        # The subjects: the Tower in its moat, Tower Bridge, the cruiser above it.
        P('ctTower', -0.45, -0.64, reach=0.5),
        P('ctTowerBridge', BRIDGE_X, 0, rot=BRIDGE_ROT, reach=0.62, bascules=False, skew=90 - BRIDGE_ROT),
        P('ctBelfast', -0.55, 0.17, reach=0.3),
        # South bank: City Hall and the Scoop beside it with its audience, Butler's Wharf, a tour
        # group under its guide's umbrella, the boat-ticket kiosk, trees and the walk.
        P('ctCityHall', -0.28, 0.6, rot=180, reach=0.2),
        P('ctScoop', 0.27, 0.78, rot=200, reach=0.17),
        P('terrace', 0.81, 0.52, length=0.34, n=2, seed=9, style='warehouse', rot=180),
        P('ctTourGroup', 0.66, 0.9, rot=-30, seed=2),
        P('ctKiosk', 0.9, 0.76, rot=-90, seed=3),
        P('londonPlane', -0.56, 0.42, seed=6),
        P('londonPlane', -0.86, 0.48, seed=2),
        P('londonPlane', 0.46, 0.95, seed=8),
        P('benchPeople', -0.6, 0.9, seed=4),
        PK('lampPost', -0.08, 0.37, 1),
        P('deckChairs', -0.72, 0.7, seed=3),
        # North bank: Tower Hill with its Tube and its trees, a pub, the gardens east of the bridge.
        P('tubeEntrance', 0.12, -0.82, rot=90),
        P('londonPlane', 0.22, -0.62, seed=3),
        P('londonPlane', 0.58, -0.92, seed=5),
        P('pub', 0.5, -0.66, seed=7),
        PK('lampPost', 0.3, -0.36, 0),
        PK('lampPost', 0.95, -0.36, 0),
        P('squirrel', 0.95, -0.56, seed=2),
        P('phoneBox', 0.02, -0.62, seed=4),
        # On the river: a sightseeing boat going up past the Tower.
        PK('thamesBoat', -0.5, -0.17, 'cruiser', path=[[-0.42, 0], [0.38, 0]], seed=6, reach=0.45),
        P('ctTowerScene', 0, 0, reach=1),
    ]
    return Panel('CT', 'R', objs, land=bank_colour(NORTH, SOUTH))


def panels():
    return [face_t(), face_l(), face_r()]
