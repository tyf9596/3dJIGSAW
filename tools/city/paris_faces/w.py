# -*- coding: utf-8 -*-
"""
The dressing of level W, the West (game level 3): see docs/paris-faces.md.

Each function takes the face's Block as tools/city/build.py made it (face coordinates, -1 to 1,
z toward the south) and makes the face as rich as its landmark: what repeated is varied, what
belongs to the place and to no other is added, plain ground is broken up. The bespoke small
things are in src/three/props/fine/west.js (kinds starting with `west`).
"""
import math

from shapely.geometry import LineString, Point, Polygon, box as sbox
from shapely.ops import unary_union

from engine import P, blob, disc, grove, patch, rect, row, strip


def A(o, **args):
    """Sets arguments on an object (for `kind`, which P and Block.move take for themselves)."""
    o.setdefault('args', {}).update(args)
    return o


def ring_pts(cx, cz, r, n=16, a0=0.0, a1=math.tau):
    return [(round(cx + math.cos(a0 + (a1 - a0) * i / n) * r, 3), round(cz + math.sin(a0 + (a1 - a0) * i / n) * r, 3)) for i in range(n + 1)]


def outline(poly, nd=3):
    return [(round(x, nd), round(z, nd)) for x, z in list(poly.exterior.coords)[:-1]]


def star_blocks(r=0.8, inset=0.035):
    """The eight corner blocks of the star at the Etoile, between its roads and outside the ring."""
    roads = unary_union([
        sbox(-1.2, -0.12, 1.2, 0.12), sbox(-0.1, -1.2, 0.1, 1.2),
        LineString([(-1.2, -1.2), (1.2, 1.2)]).buffer(0.085), LineString([(-1.2, 1.2), (1.2, -1.2)]).buffer(0.085),
        Point(0, 0).buffer(r, quad_segs=16)])
    rest = sbox(-0.98, -0.98, 0.98, 0.98).difference(roads).buffer(-inset, join_style='mitre')
    return [g for g in getattr(rest, 'geoms', [rest]) if g.area > 0.005]


def ray(a, r0, r1, w0, w1):
    """A tapering wedge of paving pointing out from the centre at angle a (radians, from +x toward +z)."""
    c, s = math.cos(a), math.sin(a)
    px, pz = -s, c
    return [(round(c * r0 + px * w0, 3), round(s * r0 + pz * w0, 3)), (round(c * r1 + px * w1, 3), round(s * r1 + pz * w1, 3)),
            (round(c * r1 - px * w1, 3), round(s * r1 - pz * w1, 3)), (round(c * r0 - px * w0, 3), round(s * r0 - pz * w0, 3))]


# ------------------------------------------------------------------ T, the Arc de Triomphe

def T(b, face):
    # The twelve avenues of the star, inlaid as rays in the paving of the ring, and a band of
    # darker setts at the ring's edge where the cars run.
    for i in range(12):
        a = math.radians(i * 30 + 15)
        b.add(patch(ray(a, 0.46, 0.73, 0.008, 0.034), '#ddd4ea', h=0.002, y=0.008))
    b.add(strip(ring_pts(0, 0, 0.735, 48), 0.012, '#c9c0da', y=0.008, h=0.002))

    # The eight corner blocks: lawns behind a kerb on the near ones, a second tone of paving with
    # a garden bed on the far ones, so that no block is plain ground.
    for blk in star_blocks():
        cx, cz = blk.centroid.x, blk.centroid.y
        b.add(patch(outline(blk), '#f3eef8', h=0.004))
        inner = blk.buffer(-0.022, join_style='mitre')
        if inner.is_empty:
            continue
        lawn = (cx > 0.6 and cz > 0) or (cx < -0.6 and cz > 0) or (cx > 0.6 and cz < 0) or (cx < 0 and cz < -0.6)
        if lawn:
            b.add(patch(outline(inner), '#93d36e', h=0.008))
        else:
            b.add(patch(outline(inner), '#e4dcee', h=0.006))

    # What stood alike: three plane trees and two blossoms of one seed, one lamp, the bookstalls of
    # the quays (out of place here). Each corner gets its own thing.
    b.drop('streetLamp')
    b.drop('bookstalls')
    b.move('planeTree', near=(0.8, 0.34), to=(0.86, 0.38), seed=1)
    b.move('planeTree', near=(-0.34, 0.8), to=(-0.6, 0.86), seed=3, s=0.85)
    b.move('planeTree', near=(0.8, -0.34), to=(0.84, -0.42), seed=5)
    b.move('blossomTree', near=(-0.8, -0.34), to=(-0.8, -0.38), seed=2)
    b.drop('blossomTree', near=(-0.34, -0.8))
    A(b.find('fountain')[0], kind=2)
    b.move('fountain', to=(-0.84, 0.4))
    b.add(
        P('chestnut', -0.48, -0.74, 20, seed=2, s=0.8),
        P('newsKiosk', 0.36, -0.84, 200, seed=3),
        A(P('streetLamp', 0.62, -0.88, 0), kind=2),
        A(P('streetLamp', -0.42, 0.93, 0), kind=1),
        A(P('streetLamp', -0.88, -0.62, 0), kind=3),
        P('flowerBed', 0.84, 0.62, 60, w=0.18, d=0.07, color='#ff7fb0', seed=2),
        P('flowerBed', 0.66, -0.3, 60, w=0.22, d=0.08, color='#ffcb47', seed=1),
    )

    # The coach pulled up in the avenue mouth to the south-east, its door to the pavement.
    b.add(P('westCoach', 0.42, 0.765, 0, s=1.3, seed=2))
    # The policeman on his drum at the corner of the ring to the south-west.
    b.add(P('westGendarme', -0.24, 0.87, 0))
    # The race on the ring's outer lane, outside the traffic.
    b.add(P('westPeloton', 0, 0, 0, reach=1, r=0.69))
    # Under the arch and up on it.
    b.add(P('westWreaths', 0, 0, 90, r=0.075))
    b.add(P('westRoofTourists', 0, 0, 0, y=0.774, d=0.8, w=0.4))
    # The scene mended for the dressed roof: the jumpers land on the terrace floor, not in the
    # air above it, and bundle their chutes instead of spreading them over the tourists.
    b.drop('paraDrop')
    b.add(P('westParaDrop', 0, 0, 0))


# ------------------------------------------------------------------ F, the Isle of Swans

def F(b, face):
    # A different craft on every reach: the excursion boat stays in the back channel; a houseboat
    # with its roof garden is moored at the quay behind it; somebody rows up the narrow channel
    # east of the bridge; a couple drift under their parasol off the island; a four trains on the
    # open reach to the south-east.
    A(b.find('rowboat', near=(0.62, 0.78))[0], kind=0)
    b.move('rowboat', near=(0.62, 0.78), to=(0.33, 0.07), rot=20)
    A(b.find('rowboat', near=(-0.3, 0.8))[0], kind=1)
    b.move('rowboat', near=(-0.3, 0.8), to=(-0.27, 0.665), rot=195)
    b.add(P('westPeniche', -0.62, -0.142, 0, seed=1),
          P('westFour', 0.52, 0.8, 180, seed=2))

    # Anglers: the old man and his heron on the sloping bank to the east, a father and child on
    # the north edge of the island, their line into the back channel.
    b.add(P('westFishers', 0.79, 0.265, -51, seed=0),
          P('westFishers', -0.3, 0.305, 180, seed=1))

    # Runners: one round the island's east end, about its poplar; one up and down the quay.
    isle = [(0.2, 0.32), (0.44, 0.32), (0.49, 0.36), (0.49, 0.44), (0.44, 0.48), (0.2, 0.48), (0.16, 0.44), (0.16, 0.36)]
    b.add(P('jogger', 0, 0, 0, reach=0.6, seed=4, path=[list(p) for p in isle]))
    quay = [(-0.9, -0.3), (-0.22, -0.3), (-0.19, -0.32), (-0.22, -0.34), (-0.9, -0.34), (-0.93, -0.32)]
    b.add(P('jogger', 0, 0, 0, reach=1, seed=1, path=[list(p) for p in quay]))

    # The quay garden behind the houseboat: a lawn with its own trees instead of the round grove.
    b.drop('grove', where=lambda o: o['args'].get('kind') == 'round')
    b.add(patch(rect(-0.96, -0.94, -0.18, -0.42), '#9ad66f', h=0.008),
          strip([(-0.96, -0.62), (-0.6, -0.6), (-0.4, -0.5), (-0.18, -0.48)], 0.05, '#f1e3c2', h=0.009),
          P('chestnut', -0.8, -0.78, 0, seed=1),
          P('planeTree', -0.38, -0.8, 30, seed=6),
          P('greenChairs', -0.6, -0.5, 10, n=4, seed=3),
          P('benchPeople', -0.36, -0.4, 0, seed=2),
          P('willow', 0.8, -0.2, 0, seed=1, s=0.9))
    # The pavement before the houses, a column of posters, the bicycles, a drinking fountain.
    b.add(patch(rect(0.1, -0.7, 0.98, -0.6), '#f3e8d2', h=0.006),
          P('morrisColumn', 0.6, -0.42, 0, seed=1),
          P('bikeRack', 0.28, -0.55, 0, n=4, seed=2),
          P('wallaceFountain', 0.4, -0.3, 0))


# ------------------------------------------------------------------ B, the Bois de Boulogne

def B(b, face):
    # Ground: the wood's floor darker under the pines, a meadow of a lighter green on the near
    # shore, wildflower banks on the two sides; the bridle path along the near edge.
    b.add(patch(rect(-0.98, -0.98, 0.98, -0.6), '#2f9a45', h=0.007),
          patch(rect(-0.98, 0.64, 0.98, 0.98), '#6fcf55', h=0.007),
          patch(rect(-0.98, -0.5, -0.76, 0.58), '#56c060', h=0.007),
          patch(rect(0.76, -0.5, 0.98, 0.5), '#56c060', h=0.007),
          strip([(-0.99, 0.905), (0.99, 0.905)], 0.075, '#e8cf9e', h=0.009),
          strip([(-0.99, 0.905), (0.99, 0.905)], 0.03, '#f3dfb4', h=0.011))
    # Paths of the wood: one winding down to the lake past the deer, one to the cascade.
    b.add(strip([(-0.7, -0.98), (-0.66, -0.8), (-0.62, -0.66), (-0.5, -0.58)], 0.04, '#d9c08e', h=0.009),
          strip([(0.98, -0.66), (0.72, -0.64), (0.56, -0.6)], 0.04, '#d9c08e', h=0.009))

    # The pines kept back from the cascade; the near round grove, the topiaries and their
    # sameness gone: other trees, set back from the bridle path.
    for o in b.find('grove'):
        if o['args'].get('kind') == 'pine':
            o['args']['points'] = [[-0.84, -0.8], [-0.52, -0.84], [-0.2, -0.86], [0.04, -0.88], [0.66, -0.86], [0.88, -0.74]]
    b.drop('grove', where=lambda o: o['args'].get('kind') == 'round')
    b.drop('topiary')
    b.add(P('willow', -0.76, 0.72, 0, seed=2, s=0.85),
          P('chestnut', 0.86, 0.68, 40, seed=3, s=0.85),
          P('blossomTree', -0.08, 0.72, 0, seed=4, s=0.75))

    # The boats, each its own story: the lovers under their parasol, a family out together, and
    # the one with only the dog in it (the fish leap over the two near ones).
    A(b.find('rowboat', near=(-0.42, -0.3))[0], kind=1)
    b.drop('rowboat', near=(0.46, 0.36))
    b.drop('rowboat', near=(-0.42, 0.42))
    b.add(A(P('westRowboat', 0.46, 0.36, 160, seed=1), kind='family'),
          A(P('westRowboat', -0.42, 0.42, 280, seed=2), kind='dog'))

    # The cascade on the far shore, the deer at the edge of the wood, the rider on the path.
    b.add(P('westGrotto', 0.33, -0.6, 0),
          P('westDeer', -0.38, -0.64, 0),
          P('westRider', 0, 0, 0, reach=1, path=[[-0.78, 0.905], [0.78, 0.905]], seed=1))
    # Picnic on the meadow, reeds at the water's edge, a bench and flowers on the side banks.
    b.add(P('picnic', 0.42, 0.73, 0, s=0.8, seed=2),
          P('reedBank', -0.36, 0.64, 0, length=0.3, seed=1),
          P('reedBank', 0.66, 0.6, 10, length=0.22, seed=3),
          P('reedBank', -0.72, -0.18, 90, length=0.28, seed=2),
          P('flowerBed', 0.87, -0.3, 90, w=0.22, d=0.07, color='#b594ff', seed=3),
          P('benchPeople', -0.87, 0.3, 90, seed=3))


# ------------------------------------------------------------------ L, La Defense

def L(b, face):
    # The towers: each another kind, height and glass. The small one that stood against the back
    # of the arch goes back to a plot of its own.
    towers = [
        ((0.6, -0.64), dict(kind=5, w=0.3, d=0.3, h=1.7, color='#5aa3e6')),
        ((0.58, 0.66), dict(kind=2, w=0.3, d=0.28, h=1.08, color='#7fd0dc')),
        ((-0.6, -0.68), dict(kind=3, w=0.32, d=0.32, h=1.32, color='#8f9fe8')),
        ((-0.64, 0.64), dict(kind=6, w=0.24, d=0.24, h=0.92, color='#57c4a8')),
    ]
    for (x, z), args in towers:
        o = b.find('skyscraper', near=(x, z))[0]
        o['args'].update(args)
    o = b.find('skyscraper', near=(-0.08, -0.56))[0]
    o['x'], o['z'] = 0.02, -0.84
    o['args'].update(kind=7, w=0.26, d=0.2, h=0.86, color='#c39be8')

    # The esplanade: slabs of two tones in a grid either side of the arch, a line of light
    # paving down its middle, granite edges.
    for x0 in (-0.98, 0.4):
        for i in range(5):
            xa = x0 + i * 0.116
            b.add(patch(rect(xa, -0.27, xa + 0.11, 0.27), '#e8e3f1' if i % 2 else '#f6f3fa', h=0.006))
    b.add(strip([(-0.99, 0.0), (0.99, 0.0)], 0.025, '#d6cfe6', h=0.008),
          strip([(-0.99, -0.29), (-0.38, -0.29)], 0.02, '#c9c3d9', h=0.009),
          strip([(0.38, -0.29), (0.99, -0.29)], 0.02, '#c9c3d9', h=0.009),
          strip([(-0.99, 0.29), (-0.38, 0.29)], 0.02, '#c9c3d9', h=0.009),
          strip([(0.38, 0.29), (0.99, 0.29)], 0.02, '#c9c3d9', h=0.009))
    # Lawns and planes between the towers.
    b.add(patch(rect(-0.4, 0.62, 0.36, 0.96), '#8fd06a', h=0.008),
          patch(rect(-0.98, -0.42, -0.4, -0.32), '#8fd06a', h=0.008),
          patch(rect(0.4, 0.32, 0.98, 0.42), '#8fd06a', h=0.008))
    b.drop('grove')
    b.add(A(P('grove', points=[[-0.25, 0.8], [0.0, 0.86], [0.22, 0.78]]), kind='poplar'),
          A(P('tubTree', -0.86, -0.37, 0), kind='laurel'),
          A(P('tubTree', 0.86, 0.37, 0), kind='orange'))

    # What happens on the esplanade, every piece of it low under the paper planes.
    b.add(P('westStabile', 0.72, -0.14, 20),
          P('westAgam', 0.68, 0.16, 0),
          P('westThumb', -0.78, -0.16, 30),
          P('westLunch', -0.66, 0.2, 0, seed=1),
          P('westSkater', -0.62, -0.06, 180))
    # The window cleaners on the east face of the tall tower.
    b.add(P('westCradle', 0.76, -0.64, 90, reach=1, top=1.62, low=0.3, w=0.16))


# ------------------------------------------------------------------ R, the couturier's table

def R(b, face):
    # A still life: the street of shops at the back of the table was the one thing on it that
    # was not of the table, and goes; in its place the dummy, half pinned.
    b.drop('houseRow')
    b.add(P('westDummy', 0.3, -0.82, 0, s=1.5, cloth='#2fb8a8'),
          P('westRibbon', -0.15, -0.88, 0, s=1.4),
          P('westPinCushion', 0.78, 0.66, -90, s=1.3),
          P('westThimbles', 0.42, 0.74, 20, s=1.4, n=3, seed=0),
          P('westButtons', 0.02, 0.78, 0, s=1.4, seed=3),
          P('westSwatches', -0.78, -0.12, 150, s=1.4, seed=1),
          P('westSketch', 0.82, -0.28, 180, s=1.3, ink='#e4352b'))


# ------------------------------------------------------------------ D, the Parc Andre-Citroen

def D(b, face):
    # The two glasshouses were one model twice: the palm house stays to the west, the long
    # orangery of the Serres d'Auteuil kind takes the east.
    gh = b.find('glasshouse', near=(0.62, -0.62))[0]
    gh['kind'] = 'greenhouse'
    gh['x'], gh['z'], gh['rotation'] = 0.66, -0.62, 270

    # Between them the dancing jets, across the path and the seam.
    b.add(P('westJets', 0, -0.64, 0, reach=0.4, w=0.4, d=0.3))

    # The serial gardens: six long rooms side by side, each its own colour and planting, their
    # glass pavilions toward the path; a gravel way between the third and the fourth.
    xs = [0.15, 0.27, 0.39, 0.57, 0.69, 0.81]
    for i, x in enumerate(xs):
        b.add(P('westGardenRoom', x, 0.36, 0, hue=i, w=0.1, l=0.36, gardener=(i == 4)))
    b.add(patch(rect(0.445, 0.1, 0.515, 0.6), '#efe2c8', h=0.007),
          patch(rect(0.09, 0.08, 0.875, 0.12), '#e3d6bd', h=0.007))
    for o in b.find('grove'):
        if o['args'].get('kind') == 'poplar':
            o['args']['points'] = [[0.94, 0.22], [0.94, 0.52]]

    # The big lawn to the south-west, mown in stripes of two greens, with people in the sun.
    tri = Polygon([(-0.99, 0.1), (-0.99, 0.93), (-0.13, 0.07)]).buffer(-0.03, join_style='mitre')
    for i in range(10):
        band = sbox(-1, 0.1 + i * 0.085, 0, 0.1 + (i + 1) * 0.085).intersection(tri)
        if band.is_empty or band.area < 0.002:
            continue
        for part in getattr(band, 'geoms', [band]):
            b.add(patch(outline(part), '#8ee26a' if i % 2 else '#4fb83f', h=0.007))
    b.add(P('sunbathers', -0.76, 0.44, 30, seed=1),
          P('sunbathers', -0.22, 0.88, -20, seed=2),
          P('picnic', -0.52, 0.12, 0, s=0.8, seed=3))
    # The lawns by the glasshouses: a patch of meadow left long and a bed of flowers, so that
    # neither reads as one plain green.
    b.add(patch(blob(-0.6, -0.3, 0.15, 0.09, wobble=0.25, seed=4), '#94d465', h=0.007),
          patch(blob(0.34, -0.3, 0.1, 0.07, wobble=0.2, seed=5), '#6fce55', h=0.007),
          P('flowerBed', 0.36, -0.3, 20, w=0.14, d=0.05, color='#ff9ec4', seed=4))
    # The west edge beside the palm house: potted citrus in a row on a gravel walk.
    b.add(patch(rect(-0.975, -0.9, -0.855, -0.34), '#e8dcc0', h=0.007),
          A(P('tubTree', -0.915, -0.8, 0, seed=1), kind='lemon'),
          A(P('tubTree', -0.915, -0.62, 0, seed=2), kind='orange'),
          A(P('tubTree', -0.915, -0.44, 0, seed=3), kind='lemon'))
    # The front edge under the glasshouses: a long border and a bench nook on one side, a
    # darker mown band with the gardener and his barrow on the other.
    b.add(patch(rect(-0.84, -0.935, -0.1, -0.84), '#4fb83f', h=0.007),
          P('flowerBed', -0.55, -0.89, 0, w=0.36, d=0.05, color='#b594ff', seed=5),
          P('bench', -0.22, -0.89, 0, seed=2, s=0.4),
          patch(rect(0.1, -0.935, 0.95, -0.84), '#8ee26a', h=0.007),
          P('gardener', 0.3, -0.87, 0))
    # A row of deck chairs on the mown lawn, behind the picnic.
    b.add(P('deckChairs', -0.66, 0.27, 0, n=3, seed=2))
    # The lawn below the serial gardens, mown across in stripes, with a bench facing them.
    for i in range(6):
        x0 = 0.1 + i * 0.14
        b.add(patch(rect(x0, 0.62, x0 + 0.14, 0.96), '#8ee26a' if i % 2 else '#4fb83f', h=0.007))
    b.add(P('bench', 0.36, 0.7, 180, seed=3, s=0.4))
