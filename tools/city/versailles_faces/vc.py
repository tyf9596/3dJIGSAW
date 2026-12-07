# -*- coding: utf-8 -*-
"""
The Bois side of Versailles: B, Longchamp (a double face) and R, the Jardin d'Acclimatation.

The props are in src/three/props/fine/versailles3.js (kinds `vc…`). Two of them are whole places
that carry their face's little scene and must stand at the face's middle: `vcRacecourse` (its
oval, pond and fences are measured from there) and `vcLittleTrain` (its loop of track).
"""
import math

from shapely.geometry import LineString, Point, Polygon, box as sbox
from shapely.ops import unary_union

from engine import P, Panel, blob, disc, double, patch, polys, rect, split_holes, strip

FACES = {
    'B': dict(name='Longchamp', ground='#7fcf63', edge='#5fa84e',
              blurb='The racecourse in the Bois de Boulogne opened in 1857. The windmill by the track is older than all of it: it is what is left of an abbey.'),
    'R': dict(name="Jardin d'Acclimatation", ground='#f1e3c2', edge='#b9aa8f',
              blurb="The children's garden of the Bois opened in 1860, and its little train has carried them in from the Porte Maillot since 1878."),
}

TURF = '#7fcf63'
MOWN = '#96dc72'
GRAVEL = '#f3e4c0'
SAND = '#ecc98a'


def flat(geom, color, h=0.006, y=None):
    """A shapely shape as flat patches (one for each piece; a piece with a hole is cut in two)."""
    out = []
    for poly in polys(geom):
        for simple in split_holes(poly):
            if simple.area < 4e-4:
                continue
            pts = [(round(x, 3), round(z, 3)) for x, z in simple.simplify(0.004).exterior.coords[:-1]]
            if len(pts) >= 3:
                out.append(patch(pts, color, h=h, y=y))
    return out


# ------------------------------------------------------------------ B: Longchamp

# The course, as vcRacecourse lays it (see the constants at its head).
CZ, TR, TL, HW = 0.1, 0.45, 1.02, 0.14


def stadium(r):
    """The outline `r` from the line joining the two turn centres."""
    return LineString([(-TL, CZ), (TL, CZ)]).buffer(r, quad_segs=10)


POND = Polygon(blob(0.45, CZ, 0.43, 0.15, n=22, wobble=0.05, seed=3))


def longchamp():
    infield = stadium(TR - HW - 0.02)
    bank = POND.buffer(0.07)
    o = []
    # The infield mown in stripes across the course, the pond's bank left rough, daisies.
    stripes = unary_union([sbox(x, -1, x + 0.11, 1) for x in [-1.4 + i * 0.22 for i in range(13)]])
    o += flat(stripes.intersection(infield).difference(bank), MOWN, h=0.005)
    o += flat(bank.difference(POND.buffer(0.058)).intersection(infield), '#5fb84e', h=0.014)
    for i, (x, z) in enumerate([(-0.52, 0.31), (-0.86, -0.08), (-0.33, -0.12), (-0.78, 0.33), (-0.2, 0.34), (1.0, 0.33), (-0.6, 0.02)]):
        o.append(disc(x, z, 0.013, '#fffaf0' if i % 3 else '#ffd24d', h=0.008))
        o.append(disc(x + 0.03, z + 0.014, 0.009, '#fffaf0', h=0.008))
    o += [
        P('vcRacecourse', 0, 0, reach=1.65),
        P('reedBank', 0.66, -0.092, 180, length=0.32, seed=4),
        P('reedBank', 0.93, 0.13, 100, length=0.24, seed=7),
        P('lilyPad', 0.44, 0.03), P('lilyPad', 0.53, 0.2), P('lilyPad', 0.12, 0.13),
    ]
    # The home straight: the stand, the lawn in front of it and who leans on the rail there.
    o += [
        patch(rect(-0.97, -0.63, 0.62, -0.5), GRAVEL, h=0.005),
        patch(rect(-0.97, -1.0, 0.62, -0.63), '#efe0c4', h=0.004),
        P('vcGrandstand', -0.2, -0.79, reach=0.78),
        P('vcRailCrowd', -0.6, -0.548, n=7, length=0.5, seed=2),
        P('vcRailCrowd', 0.03, -0.548, n=8, length=0.56, seed=5),
    ]
    # West of the stand: the mill on its mound, the horsebox, the farrier.
    o += [
        disc(-1.72, -0.74, 0.3, '#6cc257', h=0.01),
        disc(-1.72, -0.74, 0.25, '#e9dcbd', h=0.014),
        strip([(-1.5, -0.56), (-1.2, -0.52), (-0.97, -0.56)], 0.07, GRAVEL),
        P('vcWindmill', -1.72, -0.74, 45, reach=0.45),
        P('vcHorsebox', -1.33, -0.78, 90, reach=0.3),
        patch(rect(-1.27, -0.74, -0.84, -0.5), SAND, h=0.005),
        P('vcFarrier', -1.06, -0.63, 0, s=0.8, reach=0.3),
        P('poplar', -1.92, -0.3, seed=3, reach=0.2), P('poplar', -1.8, -0.4, seed=8, s=0.85, reach=0.2),
    ]
    # East of it: the paddock, and the walk the horses take from it to the course.
    o += [
        strip([(1.36, -0.5), (1.2, -0.44), (1.13, -0.56)], 0.08, SAND),
        P('vcPaddock', 1.55, -0.76, reach=0.45),
        P('chestnut', 1.84, -0.33, seed=5, s=0.9, reach=0.3),
        P('flowerBed', 1.5, -0.4, 20, w=0.3, d=0.09, color='#ff7fb0', seed=3, reach=0.2),
        P('vcRailCrowd', 1.72, 0.12, -90, n=5, length=0.44, seed=9, reach=0.3),
        P('greenChairs', 1.88, 0.3, -70, n=3, seed=4),
        P('planeTree', 1.9, 0.55, seed=6, s=0.8, reach=0.3),
    ]
    # The south side: the ring where the bookmakers stand, the band, the trees of the Bois.
    o += [
        strip([(-1.55, 0.87), (-0.6, 0.845), (0.4, 0.86), (1.42, 0.84)], 0.11, GRAVEL),
        P('vcBrassBand', 1.72, 0.78, -40, reach=0.3),
        P('vcBookmakers', 0.78, 0.87, 180, s=0.9, n=3, seed=1, reach=0.4),
        P('vcBookmakers', -0.42, 0.875, 180, s=0.9, n=2, seed=4, reach=0.3),
        P('vcRailCrowd', 0.18, 0.74, 180, n=6, length=0.5, seed=4),
        P('vcRailCrowd', -0.95, 0.74, 180, n=5, length=0.4, seed=7),
        P('flowerBed', 0.2, 0.95, 0, w=0.34, d=0.07, color='#ffd24d', seed=5, reach=0.2),
        P('roseBed', 1.22, 0.93, seed=2, s=0.7, reach=0.2),
        P('vcHatLady', -1.3, 0.8, seed=1, reach=0.3),
        P('willow', -1.62, 0.84, seed=2, s=0.8, reach=0.3),
        P('chestnut', -1.86, 0.62, seed=9, reach=0.32),
        P('planeTree', -1.9, 0.2, seed=2, s=0.85, reach=0.3),
        P('cedar', -1.86, -0.05, seed=4, s=0.7, reach=0.3),
    ]
    return double('V', 'B', o, ponds=[POND], land=TURF)


# ------------------------------------------------------------------ R: Jardin d'Acclimatation

# The enchanted river: a ring of water round an island, south of the avenue, inside the loop of
# the little train. The boats go round it on the middle of the channel.
RIVER_C = (-0.2, 0.46)
RIVER = Polygon(blob(RIVER_C[0], RIVER_C[1], 0.42, 0.235, n=24, wobble=0.04, seed=5))
ISLAND = Polygon(blob(RIVER_C[0], RIVER_C[1], 0.2, 0.085, n=16, wobble=0.06, seed=2))
CHANNEL = [[round(math.cos(a) * 0.31, 3), round(math.sin(a) * 0.16, 3)] for a in [i / 14 * math.tau for i in range(14)]]


def jardin():
    pond = RIVER.difference(ISLAND)
    o = []
    # Grass banks round the river and on the island, the carousel's round of paving, beds.
    o += flat(RIVER.buffer(0.045).difference(RIVER), MOWN, h=0.006)
    o += flat(ISLAND.buffer(-0.012), '#5fb84e', h=0.012)
    o += [
        disc(-0.4, -0.42, 0.27, '#e9dcbd', h=0.006),
        disc(-0.4, -0.42, 0.25, '#f6ead0', h=0.008),
        patch(rect(0.2, -0.74, 0.7, -0.26), '#e2cf96', h=0.004),
        patch(rect(0.26, 0.17, 0.5, 0.36), MOWN, h=0.006),
        patch(rect(0.535, 0.2, 0.735, 0.64), '#e9dcbd', h=0.005),
    ]
    o += [
        P('vcLittleTrain', 0, 0, reach=1),
        # the farm: its gate on the east side, where the goat gets out onto the line
        P('vcLittleFarm', 0.45, -0.5, reach=0.36),
        P('vcCarousel', -0.4, -0.42, 15, seed=2, reach=0.36),
        P('vcRiverBoats', RIVER_C[0], RIVER_C[1], path=CHANNEL, n=4, reach=0.45),
        P('vcBoatStage', -0.2, 0.19, reach=0.2),
        P('willow', -0.26, 0.46, seed=5, s=0.55, reach=0.2),
        P('rockery', -0.07, 0.47, seed=3, s=0.6),
        P('puppetTheatre', 0.4, 0.58, 180, s=0.7, reach=0.3),
        P('vcMirrors', 0.6, 0.42, 90, reach=0.3),
        P('peacock', 0.36, 0.26, -60),
        P('greenChairs', 0.25, 0.68, 120, n=2, seed=7),
        P('flowerBed', -0.62, 0.15, 90, w=0.12, d=0.05, color='#ff7fb0', seed=6),
        # the four corners outside the track, each with another tree
        P('chestnut', 0.9, 0.9, seed=3, s=0.7, reach=0.25),
        P('planeTree', -0.9, 0.9, seed=4, s=0.7, reach=0.25),
        P('cedar', -0.9, -0.9, seed=6, s=0.6, reach=0.25),
        P('blossomTree', 0.9, -0.9, seed=2, s=0.7, reach=0.25),
    ]
    return [Panel('V', 'R', o, land=GRAVEL, ponds=[pond])]


def panels():
    return longchamp() + jardin()
