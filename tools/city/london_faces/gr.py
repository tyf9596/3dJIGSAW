# -*- coding: utf-8 -*-
"""Greenwich, faces L (Wapping Wharves), T (the Naval College & the Cutty Sark) and B (Canary Wharf).

Props are in src/three/props/london/greenwich.js (kinds prefixed gr). T and B are double faces of
the brick, written as one with double(): x runs -2 to 2, z -1 to 1, and the meridian is the brass
line at x = -1. Each face's little scene is a prop at a face centre; it knows where the props it
plays with stand from the constants in greenwich.js (CUTTY, ...), which must agree with the
positions here.
"""
from shapely.geometry import Polygon, box as sbox
from engine import P, Panel, blob, disc, double, patch, rect, strip

FACES = {
    'T': dict(name='Greenwich & the Cutty Sark', ground='#efe4cf', edge='#b9aa8f',
              blurb="Wren's Naval College stands in two halves so that the Queen's House behind it keeps its view "
                    'of the river. The Cutty Sark, the fastest tea clipper of her day, sits in a dry dock beside it.'),
    'L': dict(name='Wapping Wharves', ground='#efe4cf', edge='#b9aa8f',
              blurb='Pirates were hanged at Execution Dock in Wapping and left until three tides had washed over them. '
                    'At low tide the mudlarks still comb the foreshore for clay pipes and old coins.'),
    'B': dict(name='Canary Wharf', ground='#efe4cf', edge='#b9aa8f',
              blurb='The towers stand on the old West India Docks, where ships once brought sugar and rum. '
                    'The little trains that loop between them have no drivers.'),
}

SOUTH = '#efe4cf'
ISLAND = '#e8e3cc'
LAWN = '#8fd27a'
LAWN2 = '#9ad97e'
PATH = '#e6d6b4'
PAVE = '#f3e7cd'
ROAD = '#d6ccba'

# Where face T's subjects stand (greenwich.js: CUTTY is the ship's place from the scene at (-1, 0)).
CUTTY_X, CUTTY_Z = -1.5, 0.3
COLLEGE_X, COLLEGE_Z = 0.8, 0.33
QUEENS_X, QUEENS_Z = 0.8, 0.88


def face_t():
    cx = COLLEGE_X
    objs = [
        # ---- the ground
        # Greenwich: the riverside walk, Romney Road behind the College, the Grand Square's lawns
        # either side of its cross of paths, the lawn before the Queen's House with its beds,
        # Cutty Sark Gardens' paving round the dock, the market's cobbles.
        strip([(-2.05, -0.02), (2.05, -0.02)], 0.05, PATH, h=0.007),
        strip([(-2.05, 0.665), (2.05, 0.665)], 0.05, ROAD, h=0.006),
        strip([(-2.05, 0.665), (2.05, 0.665)], 0.008, '#fbf3df', h=0.007),
        patch(rect(cx - 0.19, -0.03, cx + 0.19, 0.64), PAVE, h=0.006),
        patch(rect(cx - 0.17, -0.01, cx - 0.03, 0.13), LAWN, h=0.01),
        patch(rect(cx + 0.03, -0.01, cx + 0.17, 0.13), LAWN, h=0.01),
        patch(rect(cx - 0.17, 0.2, cx - 0.03, 0.62), LAWN2, h=0.01),
        patch(rect(cx + 0.03, 0.2, cx + 0.17, 0.62), LAWN2, h=0.01),
        patch(rect(0.2, 0.7, 1.4, 1.0), LAWN, h=0.009),
        strip([(cx, 0.69), (cx, 0.77)], 0.08, PATH, h=0.011),
        patch(blob(-1.5, 0.3, 0.56, 0.24, n=18, wobble=0.04, seed=2), '#e9dcc2', h=0.006),
        patch(rect(-0.95, 0.2, -0.05, 0.62), '#dccbaa', h=0.006),
        patch(blob(-0.5, 0.42, 0.3, 0.14, n=16, wobble=0.1, seed=4), '#e4d4b2', h=0.008),
        # the north bank, Island Gardens: lawns, a path along the river
        strip([(-2.05, -0.75), (2.05, -0.75)], 0.04, PATH, h=0.007),
        patch(blob(-1.45, -0.86, 0.42, 0.09, wobble=0.12, seed=3), LAWN, h=0.01),
        patch(blob(-0.25, -0.87, 0.36, 0.08, wobble=0.15, seed=6), LAWN2, h=0.01),
        # ---- the subjects
        P('grNavalCollege', cx, COLLEGE_Z, reach=0.86),
        P('grQueensHouse', QUEENS_X, QUEENS_Z, reach=0.3),
        P('grCuttySark', CUTTY_X, CUTTY_Z, ship=False, reach=0.52),
        P('grTunnelDome', -0.78, 0.04, seed=0),
        P('grPier', -0.45, -0.27, reach=0.3),
        # ---- Greenwich town: the market, the shops along the south edge, the pub on the river
        P('terrace', -1.45, 0.88, length=0.9, n=4, seed=11, style='shops'),
        P('terrace', -0.42, 0.88, length=0.8, n=3, seed=4, style='georgian'),
        P('pub', 1.78, 0.1, seed=5, corner=True),
        P('terrace', 1.84, 0.62, rot=-90, length=0.56, n=3, seed=8, style='stucco'),
        P('marketStall', -0.66, 0.4, seed=2),
        P('marketStall', -0.42, 0.34, seed=5),
        P('flowerStall', -0.24, 0.48, seed=1),
        P('cafeTables', -0.6, 0.56, n=2, seed=3),
        P('londonPlane', -0.14, 0.6, seed=3),
        P('londonPlane', -0.88, 0.55, seed=6),
        P('chestnut', 1.25, 0.86, seed=2),
        P('blossomTree', 0.35, 0.86, seed=1),
        P('flowerBed', 0.42, 0.75, w=0.18, d=0.06, color='#ff7fb0', seed=2),
        P('flowerBed', 1.18, 0.75, w=0.18, d=0.06, color='#ffd24d', seed=3),
        P('painter', 0.48, 0.77, seed=2),
        P('lampPost', -1.1, -0.03, kind=0),
        P('lampPost', -0.12, -0.03, kind=0),
        P('lampPost', 1.62, -0.03, kind=1),
        P('lampPost', -1.9, 0.62, kind=2),
        P('benchPeople', -1.75, -0.02, seed=2),
        P('phoneBox', -0.97, 0.62, seed=3),
        P('pillarBox', -0.95, 0.14),
        P('cab', 0, 0.665, path=[[-1.9, 0], [1.9, 0]], seed=7, reach=2),
        P('pigeons', 0.05, 0.08, n=5, seed=4),
        # ---- Island Gardens across the water
        P('grTunnelDome', -0.78, -0.86, seed=1),
        P('terrace', 1.05, -0.865, length=1.56, n=6, seed=21, style='victorian'),
        P('planeTree', -1.74, -0.84, seed=2),
        P('willow', -1.18, -0.83, seed=1),
        P('poplar', -0.45, -0.86, seed=3),
        P('chestnut', 0.02, -0.84, seed=5),
        P('deckChairs', -1.55, -0.83, n=3, seed=2),
        P('benchPeople', -0.15, -0.78, seed=5),
        P('urbanFox', -1.0, -0.82, seed=1),
        P('squirrel', -0.55, -0.82, seed=3),
        P('lampPost', 0.25, -0.76, kind=1),
        # ---- the river
        P('thamesBoat', -0.42, -0.4, kind='clipper', seed=3),
        P('thamesBoat', 0.9, -0.47, kind='barge', path=[[0.9, 0], [-0.8, 0]], seed=5, reach=1),
        P('thamesBoat', 0, -0.58, kind='police', path=[[-1.8, 0], [1.8, 0]], seed=2, reach=2),
        P('thamesBoat', 1.3, -0.26, kind='tug', seed=4),
        # ---- the scene, at the centre of the west half
        P('grCuttyScene', -1, 0, reach=1.1),
    ]
    return double('GR', 'T', objs, land=lambda piece: ISLAND if piece.centroid.y < -0.4 else SOUTH,
                  keep=[sbox(CUTTY_X - 0.5, CUTTY_Z - 0.2, CUTTY_X + 0.48, CUTTY_Z + 0.2)])


# Face B: the docks are ponds. The scene (grWharfScene at the centre) expects the two lift towers
# at x -0.62 and 0.62 with z = -0.2 (WHARF.lifts), the boarder at (0.26, 0.48) on the middle dock,
# the ducks to swim off along the north dock at z about -0.88 west of x 0.3, and grDLR's loop
# (x -1.62..1.62, z -0.62..0.24) with its station on the north straight at x -0.36..0.36.
NORTH_DOCK = rect(-1.92, -0.985, 1.0, -0.855)
MIDDLE_DOCK = rect(-1.86, 0.35, 1.86, 0.62)
GRANITE = '#e7e1d4'
SLAB = '#ddd5c6'
DECK = '#d8c2a0'
KERB = '#cfc6b6'


def face_b():
    objs = [
        # ---- the ground: granite plazas in two tones, a timber walk along each dock, Canada
        # Square's round lawn, Jubilee Park's lawns with a rill between them, planted beds
        strip([(-1.92, -0.84), (1.0, -0.84)], 0.03, KERB, h=0.007),
        strip([(-1.92, -0.8), (1.0, -0.8)], 0.05, DECK, h=0.008),
        strip([(-2.05, 0.335), (2.05, 0.335)], 0.03, KERB, h=0.007),
        strip([(-2.05, 0.635), (2.05, 0.635)], 0.03, KERB, h=0.007),
        strip([(-2.05, 0.675), (2.05, 0.675)], 0.05, DECK, h=0.008),
        patch(rect(-1.5, -0.5, 1.5, 0.12), SLAB, h=0.006),
        patch(rect(-0.42, -0.5, -0.2, 0.12), '#d2c7b2', h=0.007),
        patch(rect(0.2, -0.5, 0.42, 0.12), '#d2c7b2', h=0.007),
        patch(rect(-1.5, -0.47, 1.5, -0.44), '#c9bea9', h=0.0075),
        patch(rect(-1.5, 0.08, 1.5, 0.11), '#c9bea9', h=0.0075),
        patch(rect(-0.98, -0.5, -0.86, 0.12), '#d9cfbd', h=0.007),
        patch(rect(0.84, -0.5, 0.96, 0.12), '#d9cfbd', h=0.007),
        patch(blob(0, 0.05, 0.11, 0.08, n=20, wobble=0.0, seed=1), LAWN, h=0.011),
        patch(blob(0, 0.05, 0.13, 0.1, n=20, wobble=0.0, seed=1), '#c9d3df', h=0.008),
        patch(blob(-0.62, 0.06, 0.12, 0.05, n=14, wobble=0.08, seed=5), LAWN2, h=0.01),
        patch(blob(0.62, 0.07, 0.12, 0.05, n=14, wobble=0.08, seed=8), LAWN2, h=0.01),
        patch(blob(-1.3, -0.72, 0.22, 0.05, n=14, wobble=0.1, seed=2), LAWN, h=0.01),
        patch(blob(0.62, -0.72, 0.24, 0.05, n=14, wobble=0.1, seed=9), LAWN, h=0.01),
        # Jubilee Park, south of the middle dock
        patch(blob(-0.62, 0.84, 0.28, 0.12, n=18, wobble=0.08, seed=3), LAWN, h=0.01),
        patch(blob(0.2, 0.86, 0.22, 0.1, n=18, wobble=0.08, seed=4), LAWN2, h=0.01),
        strip([(-1.0, 0.75), (-0.7, 0.8), (-0.42, 0.87)], 0.025, '#8fc6e0', h=0.012),
        strip([(0.02, 0.84), (0.3, 0.83), (0.55, 0.9)], 0.025, '#8fc6e0', h=0.012),
        patch(rect(1.5, -0.5, 1.95, 0.3), '#e1d8c6', h=0.006),
        # ---- the subjects: six towers, every one of a different outline
        P('grTower', 0, -0.2, kind=0, seed=1, reach=0.2),
        P('grTower', -0.62, -0.2, kind=1, seed=2, reach=0.16),
        P('grTower', 0.62, -0.2, kind=2, seed=3, reach=0.16),
        P('grTower', -1.25, -0.22, kind=3, seed=4),
        P('grTower', 1.2, -0.2, kind=4, seed=5, reach=0.16),
        P('grTower', -1.45, 0.83, kind=5, seed=6),
        P('grDLR', 0, 0, reach=2),
        # ---- West India Quay's old sugar warehouses south of the dock, fronts to the water
        P('terrace', 1.25, 0.86, rot=180, length=1.1, n=4, seed=17, style='warehouse', reach=0.6),
        # ---- small things that belong here
        P('grTubeShell', -0.2, 0.8, rot=180),
        P('grFloatingChurch', -1.45, 0.49),
        P('grDockBridge', 0.95, 0.485, rot=90, length=0.4),
        P('grPaddler', -0.45, 0.43, seed=1, path=[[-0.25, 0], [0.25, 0.04]], reach=0.35),
        P('grPaddler', -1.3, -0.925, seed=2, path=[[-0.4, 0], [0.25, 0.01]], reach=0.5),
        P('grBanker', -0.5, 0.155, seed=1, path=[[-0.6, 0], [0.9, 0]], reach=1),
        P('grBanker', -0.9, -0.76, seed=2, path=[[-0.7, 0], [0.55, 0]], reach=0.8),
        # trees in rows along the walks, a few planters, the lamps
        P('flowerBed', -1.55, -0.71, w=0.2, d=0.05, color='#b98cff', seed=3),
        P('flowerBed', -0.75, -0.71, w=0.2, d=0.05, color='#ff9a5c', seed=4),
        P('poplar', 1.3, -0.86, seed=2),
        P('poplar', 1.52, -0.9, seed=3),
        P('londonPlane', 1.86, -0.5, seed=5),
        P('blossomTree', -0.55, 0.9, seed=2),
        P('chestnut', 0.42, 0.9, seed=4),
        P('flowerBed', -0.31, 0.03, w=0.14, d=0.05, color='#ff7fb0', seed=1),
        P('flowerBed', 0.31, 0.03, w=0.14, d=0.05, color='#ffd24d', seed=2),
        P('londonPlane', -0.31, -0.18, seed=7),
        P('londonPlane', 0.31, -0.2, seed=8),
        P('blossomTree', 0.92, -0.36, seed=5),
        P('lampPost', -1.6, 0.68, kind=1),
        P('lampPost', 0.25, 0.68, kind=1),
        P('lampPost', -0.25, -0.8, kind=2),
        P('lampPost', 1.7, -0.62, kind=0),
        P('cafeTables', 1.82, -0.22, n=2, seed=6),
        P('benchPeople', -0.9, 0.66, seed=4),
        P('deckChairs', 0.18, 0.93, n=3, seed=5),
        P('umbrellaFolk', 1.84, 0.02, n=2, seed=3),
        P('pigeons', -0.35, -0.02, n=4, seed=2),
        P('squirrel', -0.75, 0.92, seed=2),
        P('urbanFox', 1.45, -0.6, seed=3),
        P('pillarBox', 1.48, -0.42),
        P('phoneBox', -1.82, -0.62, seed=1),
        # ---- lunchtime on the plazas: no two the same
        patch(blob(-0.66, -0.45, 0.15, 0.07, n=16, wobble=0.0, seed=2), '#c9c0ae', h=0.0072),
        P('grLunchLawn', -0.66, -0.45),
        P('grPlanters', -0.3, -0.45),
        P('grCoffeeKiosk', 0.88, -0.035),
        P('grLaptopBench', 0.6, 0.05),
        P('grSculpture', 1.4, -0.42),
        P('grBikeRack', -1.25, 0.04),
        P('grDuckFeeder', 0.7, -0.83, rot=180),
        # ---- the scene, at the centre
        P('grWharfScene', 0, 0, reach=2),
    ]
    return double('GR', 'B', objs, land='#ebe5d8',
                  ponds=[Polygon(NORTH_DOCK), Polygon(MIDDLE_DOCK)])

# Face L: the north bank (Wapping) is laid out in the frame of WAP in greenwich.js, turned ROT
# degrees, in which the river wall runs straight along x at z = -0.488 and the river is toward +z.
ROT = 14
_C, _S = 0.9703, 0.2419


def W(lx, lz):
    """A point of Wapping's frame in panel coordinates."""
    return (round(lx * _C + lz * _S, 3), round(-lx * _S + lz * _C, 3))


def PW(what, lx, lz, /, rot=0, **args):
    x, z = W(lx, lz)
    return P(what, x, z, rot=ROT + rot, **args)


def face_l():
    bank = -0.488
    objs = [
        # ---- the ground: cobbles on the quay and in the street, the road and walk on the south bank
        strip([W(-0.86, -0.535), W(0.95, -0.535)], 0.085, '#d4c7ae', h=0.007),
        strip([W(-0.86, -0.82), W(0.4, -0.82)], 0.07, '#cdbfa6', h=0.007),
        strip([W(-0.07, -0.55), W(-0.07, -0.8)], 0.05, '#cdbfa6', h=0.007),
        strip([(-1.05, 0.42), (0.0, 0.24), (1.05, 0.06)], 0.06, ROAD, h=0.006),
        strip([(-1.05, 0.31), (0.0, 0.115), (1.05, -0.06)], 0.04, PATH, h=0.007),
        patch(blob(-0.5, 0.9, 0.46, 0.1, n=16, wobble=0.1, seed=7), LAWN, h=0.01),
        patch(blob(0.62, 0.88, 0.34, 0.09, n=14, wobble=0.12, seed=8), LAWN2, h=0.01),
        patch(rect(0.15, 0.2, 0.32, 0.5), '#e2d4b6', h=0.006),
        # ---- Wapping: the hoist warehouse, the riverside row, the pub, the row across the street
        PW('grWappingWharf', -0.3, -0.68, reach=0.25),
        PW('terrace', -0.66, -0.68, length=0.32, n=2, seed=3, style='warehouse'),
        PW('terrace', 0.12, -0.68, length=0.27, n=1, seed=9, style='warehouse'),
        PW('pub', 0.43, -0.69, seed=6),
        PW('terrace', 0.77, -0.68, length=0.3, n=2, seed=14, style='warehouse'),
        PW('terrace', -0.4, -0.96, length=0.55, n=3, seed=22, style='warehouse', reach=0.3),
        PW('grIronLink', -0.62, -0.82, length=0.1, y=0.2, seed=1),
        PW('grIronLink', -0.24, -0.82, length=0.1, y=0.26, seed=0),
        PW('lampPost', -0.84, -0.53, kind=2),
        PW('lampPost', 0.27, -0.53, kind=0),
        PW('bobby', 0.62, -0.53, seed=3),
        # ---- the river: the foreshore at low tide, the pub's deck on its piles, boats
        PW('grForeshore', 0.05, bank, length=1.7, depth=0.13, stairs=-0.12, seed=2, reach=0.9),
        PW('grStiltPub', 0.43, bank, w=0.24, d=0.13),
        PW('thamesBoat', -0.42, -0.26, kind='barge', seed=8),
        PW('thamesBoat', 0.3, -0.05, kind='police', path=[[-1.4, 0], [1.4, 0]], seed=4, reach=1),
        PW('thamesBoat', -0.2, 0.0, kind='rowers', path=[[1.0, 0], [-1.0, 0]], seed=2, reach=1),
        # ---- Rotherhithe across the water
        P('terrace', -0.55, 0.6, rot=190, length=0.68, n=4, seed=5, style='mews', reach=0.4),
        P('terrace', -0.05, 0.43, rot=190, length=0.3, n=1, seed=2, style='tudor'),
        P('terrace', 0.62, 0.37, rot=190, length=0.6, n=3, seed=12, style='victorian', reach=0.35),
        P('squareGarden', 0.5, 0.74, w=0.6, d=0.36, seed=4, reach=0.35),
        P('londonPlane', -0.8, 0.88, seed=4),
        P('chestnut', -0.22, 0.88, seed=6),
        P('deckChairs', -0.5, 0.9, n=3, seed=4),
        P('squirrel', -0.36, 0.84, seed=5),
        P('urbanFox', 0.9, 0.55, seed=2),
        P('lampPost', -0.7, 0.33, kind=1),
        P('lampPost', 0.35, 0.06, kind=1),
        P('benchPeople', -0.3, 0.2, seed=6),
        P('umbrellaFolk', 0.75, -0.03, n=2, seed=6),
        P('phoneBox', 0.24, 0.3, seed=2),
        P('pillarBox', -0.9, 0.5),
        P('bus', 0, 0.24, path=[[-0.8, 0.144], [0.8, -0.144]], seed=6, reach=1),
        # ---- the scene, at the centre, in Wapping's frame
        P('grOrangeScene', 0, 0, rot=ROT, reach=1),
    ]
    return Panel('GR', 'L', objs, land='#ece2cc')


def panels():
    return [*face_t(), *face_b(), face_l()]
