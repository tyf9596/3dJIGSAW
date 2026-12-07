# -*- coding: utf-8 -*-
"""
Greenwich's other half (level GR, the brick, game level 13): R the Thames Barrier, the Dome and
the cable car; F (double) Greenwich Park and the Observatory; D (double) Longitude, the
navigator's table. The props are in src/three/props/london/greenwich2.js (kinds `gx...`).

Panel coordinates: centre (0, 0), -1 to 1, x east, z south. A double face runs x -2 to 2.

R: the Thames runs across the north, its south bank from (-1, -0.1) to (1, -0.26), its north bank
   from (-1, -0.66) to (1, -0.82). The props file knows where the barrier (R_BARRIER) and the
   cable car (R_CABLE) stand: keep them in step. The scene's wave runs east of the barrier in the
   river; its fish lands on the south quay at barrier-local (0.135, 0.345): keep both clear.
F: the Observatory's hill (F_HILL in the props file) stands at (-1, -0.32), its plateau 0.15 high,
   0.34 deep and 0.48 wide either side of the meridian, its foot out to about 0.7 (x 1.4 times).
   Whatever stands on the plateau takes y=0.15. The scene's tourists stand in the courtyard (x -1.3
   to -0.64, z -0.32 to -0.08) and at F_TOURISTS in the park: keep those spots clear.
"""
import math

from shapely.geometry import Polygon

from engine import P, Panel, blob, disc, double, patch, rect, strip

ROADS = ('mall', 'regent', 'charing', 'lambeth', 'bishopsgate', 'albert', 'kennington', 'oxford', 'euston', 'circular', 'meridian')

FACES = {
    'R': dict(name='The Thames Barrier', ground='#ece4d4', edge='#b9aa8f',
              blurb='The Thames Barrier was finished in 1982. Its steel gates lie flat on the river bed '
                    'and turn up to stand as tall as a five-storey house when a surge comes up from the sea.'),
    'F': dict(name='Greenwich Park & the Observatory', ground='#86d06a', edge='#b9aa8f',
              blurb='Since 1833 a red ball has dropped down the mast on the Observatory at one in the afternoon '
                    'every day, so that the ships on the river could set their clocks by it.'),
    'D': dict(name='Longitude', ground='#b9773f', edge='#8a5530',
              blurb='A ship can tell how far east or west it is by comparing noon with the time at Greenwich. '
                    'John Harrison spent forty years making a clock steady enough to keep that time at sea.'),
}


def ring(cx, cz, r0, r1, n=16):
    """An annulus as quads, for `patch`."""
    out = []
    for i in range(n):
        a = i / n * math.tau
        b = (i + 1) / n * math.tau
        out.append([(round(cx + math.sin(a) * r0, 3), round(cz + math.cos(a) * r0, 3)),
                    (round(cx + math.sin(a) * r1, 3), round(cz + math.cos(a) * r1, 3)),
                    (round(cx + math.sin(b) * r1, 3), round(cz + math.cos(b) * r1, 3)),
                    (round(cx + math.sin(b) * r0, 3), round(cz + math.cos(b) * r0, 3))])
    return out


def Pk(name, x, z, rot=0, kind=None, **more):
    """P() for a kind whose own argument is called `kind` (lampPost, thamesBoat)."""
    o = P(name, x, z, rot, **more)
    o.setdefault('args', {})['kind'] = kind
    return o


# ------------------------------------------------------------------ R: the Thames Barrier

def face_r():
    pave = '#e3dac8'
    walk = '#d6cab3'
    lawn = '#7fd36a'
    lawn2 = '#66c257'
    meadow = '#a6dc6a'
    pond = blob(0.68, 0.6, 0.15, 0.11, wobble=0.22, seed=2)
    o = [
        # the north bank: the wharf's brick setts and its quay edge
        strip([(-1.05, -0.86), (1.05, -1.0)], 0.36, '#d9b48f', h=0.006),
        strip([(-1.05, -0.73), (1.05, -0.89)], 0.02, '#c49a72', h=0.008),
        # the riverside walk along the south bank, its granite edge, and the plane-tree verge
        strip([(-1.05, -0.03), (1.05, -0.19)], 0.16, walk, h=0.006),
        strip([(-1.05, -0.07), (1.05, -0.23)], 0.012, '#f2eadc', h=0.008),
        strip([(-1.05, 0.06), (0.2, -0.04)], 0.035, lawn2, h=0.009),
        # the Dome's ring of paving, a lawn crescent on its west side
        disc(-0.12, 0.48, 0.47, '#d9a37a', h=0.005),
        disc(-0.12, 0.48, 0.45, pave, h=0.006),
        *[patch(q, '#efe8dc', h=0.007) for i, q in enumerate(ring(-0.12, 0.48, 0.39, 0.43, 24)) if i % 2 == 0],
        patch([(-0.62, 0.2), (-0.5, 0.12), (-0.56, 0.42), (-0.6, 0.7), (-0.7, 0.78), (-0.68, 0.4)], lawn, h=0.008),
        # the cable car's forecourt
        patch(rect(-1.0, 0.36, -0.58, 0.88), '#dcd2c2', h=0.006),
        patch(rect(-0.98, 0.9, -0.6, 1.0), lawn2, h=0.008),
        # the road along the south edge for the buses
        strip([(-0.6, 0.97), (-0.3, 0.955), (1.05, 0.955)], 0.09, '#b9b1c9', h=0.005),
        strip([(-0.6, 0.915), (-0.3, 0.905), (1.05, 0.905)], 0.012, '#f6ecd9', h=0.007),
        # the ecology park: rough meadow, mown paths, wild flowers round the pond
        patch([(0.34, 0.06), (1.0, -0.06), (1.0, 0.88), (0.42, 0.88), (0.3, 0.6), (0.36, 0.3)], meadow, h=0.007),
        patch([(0.44, 0.14), (0.96, 0.05), (0.96, 0.3), (0.5, 0.32)], lawn, h=0.009),
        strip([(0.36, 0.38), (0.6, 0.4), (0.86, 0.36), (1.05, 0.4)], 0.035, '#e8d9b4', h=0.011),
        strip([(0.4, 0.86), (0.48, 0.72), (0.5, 0.52)], 0.03, '#e8d9b4', h=0.011),
        *[disc(x, z, r, c, h=0.011) for (x, z, r, c) in (
            (0.58, 0.18, 0.05, '#ff8fb0'), (0.86, 0.14, 0.045, '#ffd24d'), (0.72, 0.24, 0.035, '#b594ff'),
            (0.9, 0.62, 0.04, '#ffd24d'), (0.52, 0.78, 0.04, '#ff8fb0'), (0.86, 0.8, 0.035, '#fffaf0'))],

        # the three big things
        P('gxDome', -0.12, 0.48, reach=0.5),
        P('gxBarrier', 0.62, -0.51, 5.2, reach=0.52),
        P('gxCableCar', -0.78, 0.0, reach=1.0),
        # the river: the pier and its clipper, the slice of a ship, the lightship at the wharf
        P('gxPontoon', 0.12, -0.3, 5.2, reach=0.2),
        Pk('thamesBoat', 0.12, -0.4, 5.2, kind='clipper', seed=3, reach=0.16),
        P('gxSlice', -0.45, -0.25, 5, reach=0.12),
        P('gxLightship', 0.2, -0.665, 5, reach=0.13),
        # the north bank: the wharf's lighthouse, a row of old warehouses
        P('gxLighthouse', 0.26, -0.9, 0, reach=0.14),
        P('terrace', -0.24, -0.9, length=0.44, n=3, seed=5, style='warehouse'),
        # the south bank: the steel cloud, the walk's trees and lamps, a painter at the barrier
        P('gxQuantumCloud', 0.32, -0.06, 20, seed=3, reach=0.14),
        P('londonPlane', -0.34, 0.02, seed=3),
        Pk('lampPost', -0.6, -0.05, kind=3),
        Pk('lampPost', -0.12, -0.1, kind=1),
        Pk('lampPost', 0.48, -0.16, kind=3),
        P('painter', 0.5, -0.06, 200, seed=4),
        P('deckChairs', -0.5, 0.14, 160, n=2, seed=5),
        P('urbanFox', 0.2, 0.02, -30, seed=3),
        # the ecology park
        P('gxHeron', 0.62, 0.6, 30, seed=2),
        P('reedBank', 0.82, 0.68, seed=2),
        P('willow', 0.9, 0.48, seed=1, s=0.8),
        P('poplar', 0.94, 0.08, seed=2, s=0.75),
        P('chestnut', 0.44, 0.22, seed=4, s=0.7),
        P('blossomTree', -0.88, 0.94, seed=3, s=0.6),
        P('bus', 0.55, 0.955, 0, seed=7),

        P('gxBarrierScene', 0, 0, reach=1),
    ]
    return Panel('GR', 'R', o, land='#ece4d4', ponds=[Polygon(pond)], keep=[], style={})


# ------------------------------------------------------------------ F: Greenwich Park

def face_f():
    lawn = '#7fd36a'
    lawn2 = '#68c457'
    lawn3 = '#93dc72'
    rough = '#9fcf62'
    path = '#eadcbf'
    pond = blob(1.42, 0.56, 0.3, 0.2, wobble=0.18, seed=4)
    trees = []
    # the avenue across the park, its trees of several kinds and ages on both sides
    for i, x in enumerate((-1.72, -1.28, -0.62, -0.18, 0.26, 0.7, 1.12, 1.62)):
        for side, z in ((0, 0.44), (1, 0.68)):
            if (i + side) % 2:
                continue
            k = (i * 2 + side) % 5
            kind = ('chestnut', 'planeTree', 'chestnut', 'cedar', 'chestnut')[k]
            trees.append(P(kind, x + side * 0.2, z, seed=i * 3 + side + 1, s=round(0.62 + 0.06 * ((i * 7 + side * 3) % 4), 2)))
    o = [
        # the lawns: three greens in broad pieces, the deer park's rough grass, beds and paths
        patch([(0.0, -0.95), (1.1, -0.95), (1.1, 0.3), (0.2, 0.36), (0.0, 0.1)], lawn3, h=0.006),
        patch([(-1.98, 0.42), (-0.2, 0.42), (-0.2, 0.98), (-1.98, 0.98)], lawn2, h=0.006),
        patch(rect(1.16, -0.98, 1.98, -0.1), rough, h=0.007),
        patch([(1.2, -0.94), (1.5, -0.96), (1.56, -0.84), (1.3, -0.82)], '#7fb84f', h=0.009),
        patch([(1.66, -0.3), (1.94, -0.26), (1.94, -0.14), (1.7, -0.16)], '#7fb84f', h=0.009),
        # the avenue, and the paths: from the Observatory's gate down to it, round the bandstand, to the deer park
        strip([(-2.05, 0.56), (2.05, 0.56)], 0.12, path, h=0.008),
        strip([(-2.05, 0.495), (2.05, 0.495)], 0.01, '#d8c7a2', h=0.009),
        strip([(-2.05, 0.625), (2.05, 0.625)], 0.01, '#d8c7a2', h=0.009),
        strip([(-0.94, 0.36), (-0.94, 0.56)], 0.06, path, h=0.008),
        strip([(-0.1, 0.5), (0.25, 0.05), (0.55, -0.35), (0.95, -0.6), (1.16, -0.62)], 0.06, path, h=0.008),
        strip([(0.55, -0.35), (0.6, 0.5)], 0.05, path, h=0.008),
        disc(0.55, -0.35, 0.2, path, h=0.009),
        disc(0.55, -0.35, 0.16, '#e2d2b2', h=0.01),
        # the flower garden round the pond: beds in colours, a rose ring, a gravel walk
        strip([(0.95, 0.9), (1.0, 0.4), (1.3, 0.28), (1.7, 0.3), (1.95, 0.45)], 0.05, path, h=0.008),

        # by the planetarium, a ring of paving; under the old oak, worn ground
        disc(-0.15, 0.18, 0.16, '#e8dfcf', h=0.008),
        disc(0.18, 0.02, 0.16, '#a7d36e', h=0.008),

        # the hill, the Observatory and the dome on it, the Wolfe statue, the planetarium below
        P('gxParkHill', -1.0, -0.32, reach=1.02),
        P('gxObservatory', -1.0, -0.32, s=1.25, y=0.15, reach=0.55),
        P('gxGreatDome', -0.7, -0.45, s=1.3, y=0.15, reach=0.16),
        P('gxWolfe', -1.47, -0.27, 200, y=0.15, reach=0.1),
        P('gxPlanetarium', -0.15, 0.18, s=1.3, reach=0.16),
        # the park: the bandstand and its chairs, the old oak, a kite, the deer behind their paling
        P('gxBandstand', 0.55, -0.35, seed=2, reach=0.16),
        P('deckChairs', 0.25, -0.5, 60, n=3, seed=2),
        P('deckChairs', 0.82, -0.12, -120, n=2, seed=6),
        P('gxOldOak', 0.12, 0.02, 20, reach=0.22),
        P('gxPaling', 1.57, -0.08, 0, length=0.82, gate=-0.2, reach=0.42),
        P('gxPaling', 1.15, -0.53, 90, length=0.88, gate=0.25, reach=0.45),
        P('gxDeer', 1.42, -0.62, 30, kind='buck', pose='look', seed=1),
        P('gxDeer', 1.7, -0.42, 150, kind='doe', pose='graze', seed=2),
        P('gxDeer', 1.62, -0.78, -60, kind='doe', pose='stand', seed=3),
        P('gxDeer', 1.78, -0.34, 120, kind='fawn', pose='graze', seed=4),
        P('cedar', 1.82, -0.84, seed=2, s=0.8),
        P('chestnut', 1.32, -0.3, seed=11, s=0.9),
        P('poplar', 1.94, -0.56, seed=4, s=0.6),
        # the flower garden: beds and roses round the pond
        P('flowerBed', 1.05, 0.8, 70, w=0.3, d=0.12, color='#ff6f9a', seed=3),
        P('flowerBed', 1.84, 0.82, -60, w=0.28, d=0.12, color='#ffb43c', seed=5),
        P('roseBed', 1.12, 0.27, 10, seed=2, s=0.6),
        P('flowerBed', 1.86, 0.25, 0, w=0.22, d=0.1, color='#b594ff', seed=7),
        # the open lawn: a family's ball game, a tree with a swing
        P('chestnut', 0.42, 0.06, seed=9, s=0.75),
        P('playground', 0.72, 0.22, -20, seed=1, s=0.7),
        P('ducksAfloat', 1.42, 0.56, 20, seed=2),
        P('swans', 1.55, 0.6, -30, seed=1),
        # people about the park
        P('picnic', -0.55, 0.8, 10, seed=2),
        P('sunbathers', 0.6, 0.84, 0, seed=1),
        P('dogWalker', -0.3, 0.56, 90, seed=2),
        P('jogger', 1.0, 0.56, -90, seed=3),
        P('benchPeople', 0.3, 0.72, 0, seed=4),
        P('squirrel', -0.4, 0.38, seed=4),
        Pk('lampPost', -0.88, 0.36, kind=2),
        Pk('lampPost', 0.75, 0.48, kind=1),
        *trees,

        P('gxObservatoryScene', 0, 0, reach=2.0),
    ]
    return double('GR', 'F', o, ponds=[Polygon(pond)], land='#86d06a')


# ------------------------------------------------------------------ D: Longitude

def face_d():
    """
    A still life on the navigator's table; every road is refused, and the meridian is laid into
    the table in brass. The chart (gxChart) lies on the west half with its middle on the meridian
    (x -1.9 to -0.1, z -0.75 to 0.75); the bottle (gxBottle) on the east half at D_BOTTLE with its
    neck toward the chart. The scene (gxLongitudeScene) sends the ship from the bottle across the
    table at z 0.5 and round D_COURSE on the chart: keep both clear.
    """
    woods = ('#b9773f', '#c4834a', '#ad6d38', '#bf7c44')
    o = []
    # the table top: long boards across the whole face, each its own shade, a dark seam between
    for i in range(10):
        z = -0.9 + i * 0.2
        o.append(strip([(-2.05, z), (2.05, z)], 0.2, woods[(i * 3) % 4], h=0.005))
        o.append(strip([(-2.05, z + 0.1), (2.05, z + 0.1)], 0.008, '#7a4a28', h=0.006))
        # a grain line or two along each board
        for k, dz in enumerate((-0.05, 0.04)):
            x0 = -2.05 + ((i * 7 + k * 3) % 5) * 0.35
            o.append(strip([(x0, z + dz), (x0 + 0.9 + k * 0.4, z + dz + 0.01)], 0.006, '#a2622f', h=0.006))
    # knots in the wood
    for (x, z) in ((-1.95, 0.88), (0.7, -0.95), (1.9, 0.12), (-0.2, -0.9), (1.2, 0.95)):
        o.append(disc(x, z, 0.035, '#8a5530', h=0.007))
        o.append(disc(x, z, 0.018, '#6f4224', h=0.008))
    # the meridian of Greenwich, let into the table in brass, under the chart and out the other side
    o.append(strip([(-1.0, -1.05), (-1.0, 1.05)], 0.028, '#e2aa3c', h=0.008))
    # the leather writing slope on the east half, tooled in gold
    o.append(patch(rect(0.12, -0.9, 1.92, 0.86), '#2f6a54', h=0.008))
    for d, w in ((0.03, 0.01), (0.055, 0.005)):
        ring_pts = [(0.12 + d, -0.9 + d), (1.92 - d, -0.9 + d), (1.92 - d, 0.86 - d), (0.12 + d, 0.86 - d), (0.12 + d, -0.9 + d)]
        o.append(strip(ring_pts, w, '#e2b04a', h=0.009))
    for (x, z) in ((0.2, -0.82), (1.84, -0.82), (1.84, 0.78), (0.2, 0.78)):
        o.append(disc(x, z, 0.03, '#e2b04a', h=0.009))
        o.append(disc(x, z, 0.016, '#2f6a54', h=0.01))
    o += [
        # the big things: the chart, the chronometer
        P('gxChart', -1.0, 0.0, y=0.0085, reach=1.0),
        P('gxChronometer', 1.05, -0.32, 0, y=0.008, reach=0.36),
        # the smaller things about the table
        P('gxBottle', 0.36, 0.55, 0, y=0.008, reach=0.4),
        P('gxSextant', 1.05, 0.38, 200, y=0.008, reach=0.3),
        P('gxSpyglass', 1.68, 0.42, 75, y=0.008, reach=0.42),
        P('gxCompass', 0.42, -0.42, 30, y=0.008, reach=0.16),
        P('gxCandle', 1.72, -0.66, 0, y=0.008, reach=0.14),
        P('gxBiscuit', 1.55, -0.12, 20, y=0.008, reach=0.14),
        P('gxLogbook', 0.68, 0.06, -12, y=0.008, reach=0.2),
        P('gxInkwell', -1.62, 0.87, 0, y=0.005, reach=0.2),
        P('gxLongitudeScene', 0, 0, reach=2.0),
    ]
    return double('GR', 'D', o, land='#b9773f', style={r: None for r in ROADS})


def panels():
    return [face_r(), *face_f(), *face_d()]
