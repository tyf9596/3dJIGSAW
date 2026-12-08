# -*- coding: utf-8 -*-
"""
Tokyo, faces T (Tokyo Tower), F (Shibuya Crossing) and R (Asakusa). Props in
src/three/props/japan/tokyo.js (kinds tk*); the plan is docs/japan.md, worker "tk".

Panel coordinates: centre (0, 0), x east, z south, each way -1..1.
  T: `chuo` x=0 north to south; `nakamise` z=0 from the middle east; `shinkansen` z=0.62 from x=0.5
     west (the bullet train's line; the red-brick station stands at its east end).
  F: `chuo` x=0 and `shibuya` z=0 cross at the middle: the scramble.
  R: `nakamise` z=0 from the west edge to x=0.48; the Sumida down the east side, x 0.48 to 0.88.
"""
from shapely.geometry import Point, Polygon, box as sbox
from engine import P, Panel, blob, disc, patch, rect, strip

LAND = '#ece6d8'
PAVING = '#e4dccd'
PAVING2 = '#f1e9da'
GRAVEL = '#ece0c4'
GRAVEL2 = '#e2d3b2'
MOSS = '#8fcf6a'
LAWN = '#7fd36a'
LAWN2 = '#9bdc72'
PLAZA = '#f0d9c8'
LANE = '#e9d6b8'

# The bullet train's line in city coordinates (docs/japan.md); T is cell (0, 0), so its panel
# coordinates are the city's own: the train stands at T's centre with the city path.
SHINKANSEN = [[0.5, 0.62], [-4.45, 0.62]]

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


FACES = {
    'T': dict(name='Tokyo Tower', ground=LAND, edge='#a9a08c',
              blurb='Tokyo Tower was finished in 1958, painted white and international orange so that aircraft can see it.'),
    'F': dict(name='Shibuya Crossing', ground=LAND, edge='#a9a08c',
              blurb='At the Shibuya scramble every light turns red for the cars at once, and people cross in all directions, even corner to corner.'),
    'R': dict(name='Asakusa', ground=LAND, edge='#a9a08c',
              blurb="Asakusa's thunder gate has guarded Tokyo's oldest temple since 942; its great red lantern weighs about 700 kilograms."),
}


def face_t():
    t = [
        # ---- the ground: the tower's plaza, the temple's gravel, a pocket park, the station square
        patch(rect(-0.86, -0.56, -0.08, 0.12), PLAZA),
        disc(-0.45, -0.22, 0.12, '#e8c6b2', h=0.012),
        patch(rect(-0.98, 0.12, -0.12, 0.54), GRAVEL),
        strip([(-0.4, 0.5), (-0.4, 0.13)], 0.08, PAVING2, h=0.012),
        patch(rect(-0.98, -0.98, -0.36, -0.56), GRAVEL2),
        strip([(-0.65, -0.58), (-0.65, -0.5)], 0.1, PAVING2, h=0.012),
        patch(rect(-0.34, -0.98, -0.12, -0.6), MOSS, h=0.01),
        patch(rect(0.14, -0.7, 0.96, -0.36), LAWN, h=0.01),
        strip([(0.14, -0.5), (0.45, -0.58), (0.7, -0.45), (0.96, -0.52)], 0.05, GRAVEL, h=0.013),
        disc(0.6, -0.62, 0.05, '#ff9fc0', h=0.014),
        patch(rect(0.14, 0.12, 0.98, 0.52), PAVING),
        patch(rect(0.2, 0.3, 0.66, 0.46), PAVING2, h=0.008),
        patch(rect(0.14, -0.98, 0.98, -0.72), PAVING2, h=0.008),
        # ---- the tower, the temple at its foot, the station at the end of the line
        P('tkTower', -0.45, -0.22, reach=0.42),
        P('tkTempleGate', -0.4, 0.27, reach=0.3),
        P('tkTempleHall', -0.65, -0.79, w=0.34, d=0.22, reach=0.26),
        P('tkJizoGarden', -0.9, 0.2, rot=90, length=0.44, seed=2, reach=0.3),
        P('tkStation', 0.55, 0.84, length=0.76, reach=0.45),
        P('jpShinkansen', 0, 0, path=SHINKANSEN, cars=5, reach=1),
        # ---- the pocket park and the streets
        P('jpSakura', 0.42, -0.6, seed=1),
        P('jpSakura', 0.74, -0.5, seed=4),
        P('jpPine', -0.24, -0.8, seed=1),
        P('jpSakura', -0.75, -0.48, seed=2, s=0.8),
        P('jpStoneLantern', -0.3, -0.62, kind=0),
        P('tkCrowPole', 0.55, -0.84, length=0.5, seed=1, reach=0.35),
        P('tkYatai', 0.66, -0.24, kind='oden', seed=1),
        P('tkYatai', 0.84, 0.3, rot=-90, kind='taiyaki', seed=2),
        P('tkTaxi', 0.32, 0.4, rot=90, seed=3),
        P('tkTaxi', 0.5, 0.4, rot=90, seed=1),
        P('tkTaxi', 0.6, 0.045, path=[[-0.38, 0], [0.36, 0]], seed=0, reach=0.45),
        P('tkTaxi', -0.045, -0.55, path=[[0, -0.38], [0, 0.32]], seed=2, reach=0.45),
        P('pigeons', 0.3, -0.42),
        P('jpMachiya', -0.56, 0.87, rot=180, length=0.8, n=4, seed=3, style='machiya', reach=0.45),
        # ---- the little scene: a giant friendly moth comes to rest on the antenna
        P('tkTowerScene', 0, 0, tx=-0.45, tz=-0.22, px=0.22, pz=-0.3, reach=1),
    ]
    return Panel('TK', 'T', t, land=LAND,
                 keep=[sbox(-0.76, -0.54, -0.14, 0.1)])


def tiles(x0, z0, x1, z1, step, color, h=0.0125, skip=None):
    """A checker of square tiles in a second tone over a rectangle of paving."""
    out = []
    nx = int(round((x1 - x0) / step))
    nz = int(round((z1 - z0) / step))
    for i in range(nx):
        for j in range(nz):
            if (i + j) % 2:
                continue
            x = x0 + i * step
            z = z0 + j * step
            if skip and skip(x + step / 2, z + step / 2):
                continue
            out.append(patch(rect(round(x + 0.004, 4), round(z + 0.004, 4), round(x + step - 0.004, 4), round(z + step - 0.004, 4)), color, h=h))
    return out


def grid(x0, z0, x1, z1, step, color, h=0.0122):
    """Thin joint lines over a rectangle of paving, both ways."""
    out = []
    x = x0 + step
    while x < x1 - 1e-6:
        out.append(strip([(round(x, 4), z0), (round(x, 4), z1)], 0.008, color, h=h))
        x += step
    z = z0 + step
    while z < z1 - 1e-6:
        out.append(strip([(x0, round(z, 4)), (x1, round(z, 4))], 0.008, color, h=h))
        z += step
    return out


TACTILE = '#f2c94c'
KERB = '#cfc6b6'


def face_f():
    tactile = []
    # Yellow warning pads where each crossing meets the pavement, and guide lines leading off.
    for sx in (-1, 1):
        for sz in (-1, 1):
            tactile.append(patch(rect(sx * 0.375 - 0.014, sz * 0.29 - 0.05, sx * 0.375 + 0.014, sz * 0.29 + 0.05), TACTILE, h=0.0135))
            tactile.append(patch(rect(sz * 0.29 - 0.05, sx * 0.375 - 0.014, sz * 0.29 + 0.05, sx * 0.375 + 0.014), TACTILE, h=0.0135))
            tactile.append(patch(rect(sx * 0.39 - 0.02, sz * 0.39 - 0.02, sx * 0.39 + 0.02, sz * 0.39 + 0.02), TACTILE, h=0.0135))
    f = [
        # ---- the ground: four corners of paving in different tones, each laid its own way
        patch(rect(-0.98, -0.98, -0.12, -0.12), PAVING),
        patch(rect(0.12, -0.98, 0.98, -0.12), PAVING2),
        patch(rect(0.12, 0.12, 0.98, 0.98), PAVING),
        patch(rect(-0.98, 0.12, -0.12, 0.98), '#eadfce'),
        *grid(-0.98, -0.98, -0.12, -0.12, 0.12, '#d6ccb9'),
        *grid(0.12, 0.12, 0.98, 0.98, 0.12, '#d6ccb9'),
        *tiles(0.14, -0.98, 0.98, -0.14, 0.1, '#e6dccb'),
        # the dog's square: a plaza of big tiles in two tones round the plinth, a ring of stone
        patch(rect(-0.98, 0.52, -0.3, 0.98), '#e2d6c2', h=0.012),
        *tiles(-0.98, 0.52, -0.3, 0.98, 0.076, '#d2c4ad', h=0.0128),
        disc(-0.49, 0.68, 0.1, '#c9bfae', h=0.0136),
        disc(-0.49, 0.68, 0.085, '#e8dfd0', h=0.0138),
        strip([(-0.96, 0.54), (-0.31, 0.54)], 0.02, '#b9ae9c', h=0.0134),
        patch(rect(0.6, -0.56, 0.98, -0.4), LAWN2, h=0.0135),
        # kerbs along both avenues, a raised edge of grey stone
        *[strip(line, 0.018, KERB, h=0.016) for line in (
            [(-0.12, -0.98), (-0.12, -0.38)], [(0.12, -0.98), (0.12, -0.38)],
            [(-0.12, 0.38), (-0.12, 0.98)], [(0.12, 0.38), (0.12, 0.98)],
            [(-0.98, -0.12), (-0.38, -0.12)], [(-0.98, 0.12), (-0.38, 0.12)],
            [(0.38, -0.12), (0.98, -0.12)], [(0.38, 0.12), (0.98, 0.12)])],
        *tactile,
        # ---- the crossing, its people, the dog's square
        P('tkScramble', 0, 0, reach=0.5),
        P('tkScrambleScene', 0, 0, reach=1),
        P('tkHachikoSquare', -0.66, 0.74, reach=0.36),
        # ---- the towers with their screens, and what stands at their feet
        P('tkScreenTower', -0.74, -0.78, seed=1, reach=0.22),
        P('tkScreenTower', 0.78, -0.74, seed=0, reach=0.2),
        P('tkScreenTower', 0.78, 0.76, seed=2, reach=0.2),
        P('tkScreenTower', 0.4, 0.86, seed=3, reach=0.16),
        P('tkGachapon', 0.42, -0.88, n=5, seed=1, reach=0.16),
        P('tkYatai', -0.86, -0.45, rot=90, kind='ramen', seed=3),
        P('pigeons', 0.78, -0.48),
        P('jpVending', 0.2, -0.8, rot=-90, seed=1),
        P('jpFolk', 0.82, -0.24, kind='school', n=3, seed=4),
        # ---- round the corners: the arcade's mouth, the police box, the alley of bars,
        #      a bicycle park and a planter with a bench along the avenue
        P('tkArcade', -0.38, -0.85, w=0.3, d=0.24, seed=2, reach=0.2),
        P('tkKoban', -0.87, -0.235, rot=90, s=1.25, seed=1, reach=0.12),
        P('tkBarAlley', -0.84, 0.32, rot=90, length=0.27, seed=3, reach=0.18),
        P('tkBikePark', 0.2, 0.83, rot=-90, length=0.26, seed=2, reach=0.15),
        P('tkPlanter', -0.21, 0.83, rot=90, length=0.26, seed=1, reach=0.15),
        # ---- cabs waiting at the four stop lines
        P('tkTaxi', 0.05, -0.5, rot=0, seed=1),
        P('tkTaxi', -0.5, -0.05, rot=90, seed=3),
        P('tkTaxi', 0.5, 0.05, rot=-90, seed=4),
        P('tkTaxi', -0.05, 0.5, rot=180, seed=0),
    ]
    return Panel('TK', 'F', f, land=LAND, keep=[sbox(-0.36, -0.36, 0.36, 0.36)])


def face_r():
    pond = Polygon(blob(-0.3, 0.74, 0.14, 0.1, wobble=0.18, seed=3))
    r = [
        # ---- the ground: the temple's gravel and forecourt, the lane, the gardens to the south
        patch(rect(-0.98, -0.98, 0.46, -0.48), GRAVEL),
        patch(rect(-0.5, -0.48, 0.46, -0.22), PAVING2),
        strip([(0.11, -0.22), (0.11, -0.47)], 0.12, '#d8ccb8', h=0.012),
        disc(-0.2, -0.38, 0.11, '#e2d3b2', h=0.012),
        *pieces(sbox(-0.98, 0.45, 0.02, 0.98).difference(pond.buffer(0.015)), LAWN2, cuts=(-0.3,)),
        *pieces(pond.buffer(0.015).difference(pond), '#cfc6b4', h=0.012, cuts=(-0.3,)),
        patch(rect(0.02, 0.48, 0.44, 0.98), LAWN, h=0.011),
        strip([(-0.98, 0.36), (0.46, 0.36)], 0.13, GRAVEL2, h=0.012),
        strip([(0.12, 0.42), (0.2, 0.62), (0.48, 0.62)], 0.08, PAVING2, h=0.013),
        patch(rect(0.88, -0.98, 0.99, 0.98), '#9bdc72', h=0.01),
        disc(-0.62, 0.62, 0.06, '#ff9fc0', h=0.013),
        # ---- the thunder gate, the lane of stalls, the hall, the pagoda, the incense
        P('tkThunderGate', -0.72, 0, rot=90, reach=0.34),
        P('tkNakamise', -0.27, -0.17, length=0.52, seed=1, reach=0.28),
        P('tkNakamise', 0.33, -0.17, length=0.22, seed=4, reach=0.14),
        P('tkNakamise', -0.26, 0.17, rot=180, length=0.54, seed=3, reach=0.29),
        P('tkNakamise', 0.23, 0.17, rot=180, length=0.42, seed=5, reach=0.23),
        P('tkTempleHall', 0.05, -0.72, w=0.46, d=0.3, red=True, reach=0.34),
        P('tkPagoda', -0.6, -0.62, reach=0.2),
        P('tkIncense', -0.2, -0.38, seed=1, reach=0.15),
        P('jpStoneLantern', -0.9, -0.36, kind=0),
        P('jpPine', -0.86, -0.83, seed=2),
        # ---- south of the lane: the rickshaw road, a koi pond, a cherry, a carp pole, dancers
        P('jpRickshaw', -0.05, 0.36, path=[[-0.42, 0], [0.42, 0]], seed=2, reach=0.55),
        P('jpKoi', -0.3, 0.74, n=4),
        P('jpSakura', -0.7, 0.66, seed=6),
        P('jpKoinobori', -0.62, 0.9, seed=1),
        P('jpFolk', 0.2, 0.56, kind='festival', n=3, seed=2),
        P('jpFolk', -0.05, 0.86, kind='photographer', n=2, seed=1),
        P('jpVending', 0.34, 0.86, rot=-90, seed=2),
        # ---- the river: the red bridge, the water bus, a party boat; the far bank and its tower
        P('tkRiverBridge', 0.68, 0.62, length=0.48, reach=0.26),
        P('tkWaterBus', 0.68, -0.25, path=[[0, -0.58], [0, 0.6]], seed=0, reach=0.75),
        P('jpBoat', 0.62, 0.86, rot=90, kind='yakata', seed=1),
        P('tkSkytree', 0.94, -0.5, s=0.9, reach=0.08),
        P('jpFolk', 0.93, 0.32, rot=-90, kind='kimono', n=1, seed=3),
        # ---- the little scene: the festival shrine carried down the lane
        P('tkMikoshiScene', 0, 0, sx=0.11, sz=-0.34, tx=-0.36, drumX=0.32, drumZ=-0.36, reach=1),
    ]
    return Panel('TK', 'R', r, land=LAND, ponds=[pond],
                 style={'nakamise': dict(color=LANE, w=0.22)})


def panels():
    return [face_t(), face_f(), face_r()]
