# -*- coding: utf-8 -*-
"""
New York, level 1 "My Home", faces T (Midtown & the Empire State), B (Central Park) and
L (Times Square). Props in src/three/props/newyork/manhattan.js (kinds ny*); the shared kit
(nyc*) in newyork/common.js. The plan is docs/newyork.md.

Panel coordinates: centre (0, 0), x east, z south, each way -1..1. `fifth` runs down x = 0 of T
and B (the Mall in the park), `fortysecond` along z = 0 of T and L, `broadway` slants across L
from (-0.62, -1) to (0.62, 1).
"""
from shapely.geometry import Point, Polygon, box as sbox
from engine import P, Panel, blob, disc, patch, rect, strip

PAVING = '#e9e3d6'
PAVING2 = '#f3eee2'
KERB = '#d9d1c0'
STRIPE = '#fbf8f0'
LAWN = '#5fcb62'
LAWN2 = '#7ad66b'
LAWN3 = '#4dbb5a'
SAND = '#ecd6a4'
PLAZA = '#f0cbbd'
PLAZA2 = '#e6b3a4'


def K(what, x, z, rot=0, reach=None, **args):
    """P() for a kind whose own arguments include one called `kind` (nycLight, nycCart, nycFolk, nycBoat)."""
    o = P(what, x, z, rot=rot, reach=reach)
    o['args'] = args
    return o


def zebra(x, z, along='x', n=6, length=0.16, w=0.022, gap=0.034):
    """A pedestrian crossing: `n` white bars across the road, the bars `length` long, set out
    along `along` ('x': bars run along z, stepped along x)."""
    out = []
    for i in range(n):
        o = (i - (n - 1) / 2) * gap
        if along == 'x':
            out.append(patch(rect(x + o - w / 2, z - length / 2, x + o + w / 2, z + length / 2), STRIPE, h=0.007))
        else:
            out.append(patch(rect(x - length / 2, z + o - w / 2, x + length / 2, z + o + w / 2), STRIPE, h=0.007))
    return out


FACES = {
    'T': dict(name='Midtown & the Empire State', ground=PAVING, edge='#aaa392',
              blurb='The Empire State Building went up in just 410 days in 1931 and was the tallest building in the world for almost forty years.'),
    'B': dict(name='Central Park', ground=PAVING, edge='#aaa392',
              blurb='Central Park looks wild but every hill, lake and rock was placed by hand; it opened in 1858 and is bigger than the whole of Monaco.'),
    'L': dict(name='Times Square', ground=PAVING, edge='#aaa392',
              blurb='Times Square is named after a newspaper; since 1907 a lit ball has dropped from its tower to welcome every New Year.'),
}


# ---------------------------------------------------------------- T: Midtown & the Empire State

ESB = (-0.44, 0.46)   # also in manhattan.js (the Kong scene climbs it)


def face_t():
    ex, ez = ESB
    t = [
        # ---- the ground: pavements of two tones, the crossings, Bryant Park's lawn, the tower's plaza
        patch(rect(-0.98, -0.98, -0.12, -0.12), PAVING2, h=0.006),
        patch(rect(0.12, 0.12, 0.98, 0.98), PAVING2, h=0.006),
        patch(rect(-0.97, -0.9, -0.6, -0.16), LAWN, h=0.01),
        patch(rect(-0.94, -0.86, -0.63, -0.2), LAWN2, h=0.012),
        strip([(-0.97, -0.53), (-0.6, -0.53)], 0.05, '#e8dcc0', h=0.014),
        patch(rect(ex - 0.29, ez - 0.27, ex + 0.29, ez + 0.3), '#d8cfbe', h=0.008),
        *zebra(0, -0.2, along='x', n=5, length=0.13),
        *zebra(0, 0.2, along='x', n=5, length=0.13),
        *zebra(-0.2, 0, along='z', n=5, length=0.13),
        *zebra(0.2, 0, along='z', n=5, length=0.13),
        # ---- the subject and the landmarks round it
        P('nyEmpireState', ex, ez, reach=0.36),
        P('nyGrandCentral', 0.48, -0.42, reach=0.34),
        P('nyChrysler', 0.84, -0.72, reach=0.14),
        P('nyLibrary', -0.37, -0.52, rot=90, reach=0.32),
        # ---- Bryant Park behind the library
        P('greenChairs', -0.8, -0.72, n=5, seed=2),
        P('chessPlayers', -0.78, -0.33, seed=1),
        P('planeTree', -0.86, -0.86, s=0.65, seed=3),
        P('planeTree', -0.68, -0.2, s=0.6, seed=5),
        P('blossomTree', -0.84, -0.45, s=0.6, seed=1),
        # ---- Fifth Avenue and 42nd Street: the corner life
        P('nycSteam', -0.75, 0.05),
        P('nycSubway', 0.22, -0.2, rot=90),
        K('nycCart', -0.16, 0.24, rot=90, kind='hotdog', seed=1),
        K('nycCart', 0.2, 0.62, rot=-90, kind='pretzel', seed=2),
        P('nycNewsstand', 0.2, 0.26, rot=-90, seed=1),
        P('nycMailbox', -0.16, -0.24),
        K('nycLight', 0.15, -0.15, kind=0),
        K('nycLight', -0.15, 0.15, rot=180, kind=0),
        K('nycLight', 0.15, 0.15, kind=2),
        K('nycLight', -0.15, 0.82, kind=1),
        K('nycLight', 0.15, -0.8, kind=1),
        K('nycFolk', -0.16, 0.5, kind='suit', seed=1),
        K('nycFolk', 0.6, 0.18, kind='dogwalker', seed=2),
        K('nycFolk', -0.17, -0.7, kind='tourist', seed=3),
        P('nycHydrant', 0.17, 0.885, rot=-90, open=True),
        P('pigeons', -0.2, -0.45, n=5, seed=2),
        # ---- the south-east block: cast-iron lofts on 42nd, tenements on the far street, a court between
        P('nycBrownstones', 0.56, 0.27, rot=180, length=0.8, n=4, seed=3, style='deli', reach=0.42),
        P('nycCourt', 0.58, 0.6, seed=1, reach=0.24),
        P('nycBrownstones', 0.56, 0.88, length=0.8, n=4, seed=6, style='tenement', reach=0.42),
        P('nycWaterTower', 0.82, -0.18, seed=2),
        # ---- on the avenue
        P('nycCab', -0.055, 0, path=[[0, -0.95], [0, 0.95]], seed=1, reach=1),
        P('nycCab', 0.055, 0, path=[[0, 0.95], [0, -0.95]], seed=2, reach=1),
        P('nycCab', -0.55, 0.06, rot=180, seed=3),
        P('nycSchoolBus', 0.6, 0.05, rot=-90),
        # ---- the little scene: Kong wakes and climbs
        P('nyKongScene', 0, 0, reach=1),
    ]
    return Panel('NY', 'T', t, land=PAVING,
                 keep=[sbox(ex - 0.27, ez - 0.25, ex + 0.27, ez + 0.25)],
                 style={})


# ---------------------------------------------------------------- B: Central Park

BOW = (-0.48, -0.56)          # also in manhattan.js (the proposal scene)

LAKE = Polygon([(-1.05, -0.64), (-0.8, -0.69), (-0.6, -0.68), (-0.42, -0.67), (-0.3, -0.74), (-0.12, -0.86),
                (0.12, -0.89), (0.36, -0.83), (0.5, -0.68), (0.53, -0.52), (0.6, -0.42), (0.55, -0.32),
                (0.36, -0.28), (0.18, -0.31), (-0.18, -0.31), (-0.3, -0.36), (-0.42, -0.45), (-0.6, -0.44),
                (-0.8, -0.46), (-1.05, -0.47)])

RING8 = ((1, 0), (0.7, 0.7), (0, 1), (-0.7, 0.7), (-1, 0), (-0.7, -0.7), (0, -1), (0.7, -0.7))


def pieces(shape, color, h=0.01, cuts=(-0.5, 0.0, 0.5)):
    """Flat patches covering a shapely shape (holes allowed), cut into slices across x so that no
    piece has a hole in it."""
    out = []
    edges = [-1.2] + list(cuts) + [1.2]
    for x0, x1 in zip(edges, edges[1:]):
        part = shape.intersection(sbox(x0, -1.2, x1, 1.2))
        for g in getattr(part, 'geoms', [part]):
            if g.is_empty or g.area < 1e-4 or g.geom_type != 'Polygon':
                continue
            out.append(patch([(round(x, 4), round(z, 4)) for x, z in list(g.exterior.coords)[:-1]], color, h=h))
    return out


def face_b():
    bx, bz = BOW
    grass = (sbox(-0.99, -0.99, 0.99, 0.99).difference(LAKE.buffer(0.045))
             .difference(sbox(-0.09, -0.32, 0.09, 1.0)).difference(sbox(-0.29, -0.31, 0.29, 0.03))
             .difference(sbox(-0.91, -0.33, -0.69, 1.0)))
    loop = [[-0.85, 0.84], [-0.85, -0.22], [-0.75, -0.22], [-0.75, 0.84]]
    b = [
        # ---- the ground: lawns of four greens, the drive, winding paths, the mosaic, Sheep Meadow
        *pieces(grass.intersection(sbox(-1, -1, -0.09, -0.3)), LAWN3),
        *pieces(grass.intersection(sbox(-1, -0.3, -0.09, 1)), LAWN2, cuts=(-0.5,)),
        *pieces(grass.intersection(sbox(0.09, -1, 1, 0.3)), LAWN, cuts=(0.5,)),
        *pieces(grass.intersection(sbox(0.09, 0.3, 1, 1)), '#6fd06a', cuts=(0.5,)),
        strip([(-0.8, 1.02), (-0.8, -0.27)], 0.22, '#c9c1d6', h=0.012),
        strip([(-0.8, 1.0), (-0.8, -0.26)], 0.008, '#fbf8f0', h=0.014),
        strip([(-0.69, -0.3), (-0.55, -0.36), (-0.38, -0.34), (-0.27, -0.26)], 0.05, SAND, h=0.013),
        strip([(-0.27, -0.26), (-0.4, -0.1), (-0.62, 0.05), (-0.69, 0.25)], 0.045, SAND, h=0.013),
        strip([(0.09, -0.15), (0.3, -0.2), (0.56, -0.26), (0.8, -0.2), (0.99, -0.24)], 0.045, SAND, h=0.013),
        strip([(0.09, 0.32), (0.3, 0.3), (0.58, 0.32), (0.99, 0.28)], 0.045, SAND, h=0.013),
        strip([(0.5, -0.32), (0.62, -0.5), (0.6, -0.66), (0.7, -0.9), (0.66, -0.99)], 0.04, SAND, h=0.013),
        strip([(-0.3, -0.72), (-0.4, -0.78), (-0.58, -0.75), (-0.8, -0.8), (-0.99, -0.78)], 0.04, SAND, h=0.013),
        disc(-0.45, 0.17, 0.075, '#d9d4cc', h=0.014),
        disc(-0.45, 0.17, 0.05, '#f5f2ea', h=0.016),
        *[strip([(-0.45, 0.17), (-0.45 + 0.07 * c, 0.17 + 0.07 * s)], 0.008, '#5a5670', h=0.017) for c, s in RING8],
        disc(-0.45, 0.17, 0.016, '#ffcb47', h=0.018),
        disc(0.62, 0.08, 0.1, '#86dd78', h=0.012),
        # ---- the lake: Bethesda at its head, the Bow Bridge over its west arm, boats, swans
        P('nyBethesda', 0, -0.16, reach=0.36),
        P('nyBowBridge', bx, bz, rot=90, length=0.44, reach=0.3),
        P('nyRowboat', 0, 0, loop=[[round(0.08 + 0.13 * c, 3), round(-0.62 + 0.1 * s, 3)] for c, s in RING8], seed=1, reach=1),
        P('nyRowboat', 0, 0, loop=[[0.49, -0.47], [0.43, -0.54], [0.37, -0.47], [0.43, -0.4]], seed=2, reach=1),
        P('swans', 0.32, -0.74, n=2, seed=2),
        P('ducksAfloat', -0.78, -0.56, n=3, path=[[0, 0], [0.12, 0.02], [0.06, -0.04]]),
        P('willow', -0.24, -0.25, s=0.7, seed=1),
        P('willow', 0.6, -0.27, s=0.65, seed=3),
        # ---- the castle on its rock, the Ramble's woods, the skyline beyond the park
        P('nyBelvedere', 0.73, -0.76, rot=-30, reach=0.26),
        P('nycTowers', -0.6, -0.885, length=0.66, n=3, seed=2, reach=0.36),
        P('cedar', -0.88, -0.78, s=0.6, seed=2),
        P('chestnut', -0.42, -0.83, s=0.6, seed=1),
        P('poplar', -0.2, -0.94, s=0.6, seed=3),
        P('cedar', 0.24, -0.92, s=0.5, seed=4),
        P('painter', -0.66, -0.74, rot=180, seed=1),
        # ---- the Mall: elms in a double row, benches, a busker; a balloon seller by the rink
        *[P('nyElm', sx * 0.17, z, seed=i) for i, (sx, z) in enumerate(
            [(-1, 0.13), (1, 0.15), (-1, 0.38), (1, 0.39), (-1, 0.62), (1, 0.63), (-1, 0.85), (1, 0.84)])],
        P('benchPeople', -0.13, 0.27, rot=90),
        P('benchPeople', 0.13, 0.53, rot=-90, seed=2),
        K('nycFolk', 0.12, 0.25, kind='busker', seed=1),
        P('balloonSeller', 0.55, 0.85, seed=1),
        K('nycFolk', 0.0, 0.62, kind='skater', seed=2),
        # ---- Cherry Hill and the Strawberry Fields mosaic, the carousel, the carriage drive
        P('blossomTree', -0.52, -0.0, s=0.65, seed=2),
        P('picnic', -0.36, -0.13, seed=2),
        P('nyCarousel', -0.42, 0.5, reach=0.22),
        P('nyCarriage', 0, 0, loop=loop, seed=0, reach=1),
        P('planeTree', -0.58, 0.85, s=0.55, seed=2),
        P('chestnut', -0.55, 0.2, s=0.55, seed=4),
        # ---- Sheep Meadow, the rink
        P('sunbathers', 0.45, 0.05, seed=1),
        P('kiteFlyer', 0.78, 0.1, rot=180, seed=2),
        K('nycFolk', 0.3, -0.05, kind='dogwalker', seed=4),
        P('nyRink', 0.56, 0.56, reach=0.3),
        P('nyElm', 0.84, 0.84, seed=7),
        P('planeTree', 0.92, 0.32, s=0.55, seed=1),
        P('squirrel', 0.22, 0.7, seed=1),
        # ---- the little scene: a proposal on the Bow Bridge
        P('nyProposalScene', 0, 0, reach=1),
    ]
    return Panel('NY', 'B', b, land=PAVING, ponds=[LAKE],
                 keep=[sbox(-0.3, -1.0, 0.3, 0.03)],
                 style={'fifth': dict(color=SAND, w=0.16)})


# ---------------------------------------------------------------- L: Times Square

TOWER = (-0.115, -0.4)        # also in manhattan.js (the countdown scene)


def face_l():
    tx, tz = TOWER
    north = [(-0.79, -1.0), (0.05, -1.0), (-0.057, -0.11), (-0.238, -0.11)]
    south = [(0.057, 0.11), (0.238, 0.11), (0.79, 1.0), (-0.05, 1.0)]
    l = [
        # ---- the ground: the bow tie of plazas, Seventh Avenue, pavements, crossings
        patch(rect(-0.98, -0.98, -0.12, -0.12), PAVING2, h=0.006),
        patch(rect(0.12, 0.12, 0.98, 0.98), PAVING2, h=0.006),
        strip([(0.12, -1.02), (-0.12, 1.02)], 0.14, '#b9b1c9', h=0.005),
        patch(north, PLAZA, h=0.007),
        patch(south, PLAZA, h=0.007),
        strip([(-0.66, -0.86), (0.0, -0.86)], 0.02, PLAZA2, h=0.009),
        strip([(-0.5, -0.6), (-0.02, -0.6)], 0.02, PLAZA2, h=0.009),
        strip([(0.12, 0.6), (0.53, 0.6)], 0.02, PLAZA2, h=0.009),
        strip([(0.04, 0.32), (0.36, 0.32)], 0.02, PLAZA2, h=0.009),
        *zebra(-0.42, 0, along='z', n=5, length=0.13),
        *zebra(0.42, 0, along='z', n=5, length=0.13),
        # ---- the ball tower, the red steps, the billboard blocks, three theatres
        P('nyOneTimesSquare', tx, tz, rot=180, reach=0.2),
        P('nyRedSteps', -0.38, -0.875, rot=33, reach=0.16),
        P('nyBillboardBlock', 0.62, -0.56, rot=-90, seed=0, s=1.25, reach=0.3),
        P('nyBillboardBlock', -0.62, 0.78, rot=90, seed=1, s=1.25, reach=0.3),
        P('nyBillboardBlock', 0.79, 0.83, rot=180, seed=2, s=1.1, reach=0.28),
        P('nycTowers', -0.88, 0.12, rot=90, length=0.62, n=3, seed=5, reach=0.34),
        P('nyTheatre', -0.8, -0.38, rot=90, seed=0, s=1.15, reach=0.24),
        P('nyTheatre', -0.55, 0.37, rot=180, seed=1, s=1.15, reach=0.24),
        P('nyTheatre', 0.76, 0.33, rot=180, seed=2, s=1.15, reach=0.24),
        P('nycBrownstones', 0.62, -0.885, length=0.7, n=3, seed=4, style='deli', reach=0.38),
        # ---- the performers, the carts
        P('nyCowboy', 0.3, -0.24, rot=-60),
        P('nyBucketDrummer', 0.7, -0.24, rot=-25, reach=0.12),
        P('nyBreakers', -0.48, -0.17),
        P('nyLibertyMime', 0.18, 0.8, rot=-20),
        K('nycCart', -0.32, 0.2, rot=0, kind='pretzel', seed=3),
        K('nycCart', 0.32, -0.83, rot=-90, kind='halal', seed=4),
        K('nycFolk', 0.45, 0.7, kind='tourist', seed=5),
        P('nycNewsstand', -0.9, -0.82, rot=90, seed=2),
        K('nycLight', -0.2, 0.15, kind=0),
        K('nycLight', 0.2, -0.15, rot=180, kind=0),
        K('nycLight', -0.9, 0.15, kind=2),
        P('pigeons', -0.15, -0.65, n=4, seed=3),
        # ---- on 42nd Street
        P('nycCab', 0, -0.055, path=[[-0.95, 0], [0.95, 0]], seed=4, reach=1),
        P('nycCab', 0, 0.055, path=[[0.95, 0], [-0.95, 0]], seed=5, reach=1),
        # ---- the little scene: the countdown
        P('nyCountdownScene', 0, 0, reach=1),
    ]
    return Panel('NY', 'L', l, land=PAVING,
                 style={'broadway': dict(color=PLAZA2, w=0.34)})


def panels():
    return [face_t(), face_b(), face_l()]
