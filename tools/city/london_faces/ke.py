# -*- coding: utf-8 -*-
"""
Kensington & Chelsea, faces T (Hyde Park & the Serpentine), L (Albertopolis) and R (Hyde Park
Corner). Props in src/three/props/london/kensington.js (kinds ke*); the brief is
docs/london-workers.md, "ke".

Panel coordinates: centre (0, 0), x east, z south, each way -1..1. `mall` runs along z = 0 of all
three faces (Rotten Row on T, Kensington Gore on L, Knightsbridge on R); `lambeth` runs down
x = 0 of R and crosses it at Wellington Arch; `albert` just touches the south edge of T at x = 0.
The positions the little scenes need are repeated in kensington.js (HALL_AT, ARCH_AT, …).
"""
import math

from shapely.geometry import Point, Polygon, box as sbox
from engine import P, Panel, blob, disc, patch, rect, strip

LAND = '#efe4cf'
PAVING = '#e6d8bb'
PAVING2 = '#f1e6cf'
LAWN = '#6fcf6a'
LAWN2 = '#86d873'
LAWN3 = '#58bf5c'
MEADOW = '#9bd96c'
PATH = '#efdcb4'
GRAVEL = '#e9dcc4'
SAND = '#e8cf9a'
AVENUE = '#b9b1c9'
BED_RED = '#ff6f7d'
BED_GOLD = '#ffd24d'
BED_BLUE = '#8fa6ff'


def K(what, x, z, rot=0, reach=None, **args):
    """P() for a kind whose own arguments include one called `kind` (lampPost, thamesBoat)."""
    o = P(what, x, z, rot=rot, reach=reach)
    o['args'] = args
    return o


def ring(cx, cz, r, n=24):
    return [(round(cx + r * math.cos(a / n * math.tau), 3), round(cz + r * math.sin(a / n * math.tau), 3)) for a in range(n + 1)]


FACES = {
    'T': dict(name='Hyde Park & the Serpentine', ground=LAND, edge='#b9aa8f',
              blurb="The Serpentine was dug in 1730 for Queen Caroline. On Sunday mornings anyone may stand on a box at Speakers' Corner and say what they like."),
    'L': dict(name='Albertopolis', ground=LAND, edge='#b9aa8f',
              blurb="Prince Albert spent the profits of the Great Exhibition on a quarter of museums and colleges. The Proms have filled the Albert Hall every summer since 1941."),
    'R': dict(name='Hyde Park Corner', ground=LAND, edge='#b9aa8f',
              blurb="Apsley House was called Number One, London: the first house past the old toll gate. The Household Cavalry ride through Wellington Arch on their way to the Horse Guards."),
}

# Where the props the scenes play round stand (repeated in kensington.js).
HALL_AT = (-0.4, 0.52)
MEMORIAL_AT = (0.0, -0.5)
NHM_AT = (0.52, 0.64)
ARCH_AT = (0.0, 0.0)
RING_R = 0.39


def face_l():
    hx, hz = HALL_AT
    mx, mz = MEMORIAL_AT
    l = [
        # ---- the ground: Kensington Gardens to the north, the Hall's paving, Exhibition Road
        patch(rect(-0.98, -0.98, 0.98, -0.14), LAWN, h=0.01),
        patch(rect(-0.98, -0.98, -0.45, -0.62), LAWN3, h=0.012),
        patch(rect(0.5, -0.98, 0.98, -0.6), MEADOW, h=0.012),
        disc(mx, mz, 0.34, GRAVEL, h=0.014),
        disc(mx, mz, 0.3, PAVING2, h=0.016),
        strip([(mx, mz + 0.3), (mx, -0.14)], 0.12, GRAVEL, h=0.014),
        strip([(-0.98, -0.32), (mx - 0.3, mz + 0.1)], 0.05, PATH, h=0.013),
        strip([(0.98, -0.3), (mx + 0.3, mz + 0.1)], 0.05, PATH, h=0.013),
        strip([(-0.6, -0.98), (mx - 0.22, mz - 0.22)], 0.05, PATH, h=0.013),
        strip([(0.62, -0.98), (mx + 0.22, mz - 0.22)], 0.05, PATH, h=0.013),
        patch(rect(-0.98, 0.13, 0.98, 0.98), PAVING),
        disc(hx, hz, 0.44, PAVING2, h=0.008),
        patch(rect(0.0, 0.13, 0.14, 0.98), PAVING2, h=0.008),
        patch(rect(0.07, 0.83, 0.98, 0.98), LAWN2, h=0.01),
        # flower beds round the Memorial's terrace, each its own colour
        disc(mx - 0.3, mz + 0.3, 0.06, BED_RED, h=0.02),
        disc(mx + 0.3, mz + 0.3, 0.06, BED_GOLD, h=0.02),
        disc(mx - 0.3, mz - 0.3, 0.06, BED_BLUE, h=0.02),
        disc(mx + 0.3, mz - 0.3, 0.06, '#ffa1d0', h=0.02),
        # ---- the three great things
        P('keAlbertMemorial', mx, mz, reach=0.36),
        P('keAlbertHall', hx, hz, reach=0.46),
        P('keNHM', NHM_AT[0], NHM_AT[1], s=0.9, reach=0.42),
        # ---- Kensington Gardens: trees of five kinds, people
        P('chestnut', -0.79, -0.79, seed=2),
        P('cedar', -0.62, -0.68, seed=3),
        P('planeTree', 0.79, -0.79, seed=1),
        P('poplar', 0.58, -0.86, seed=4),
        P('blossomTree', -0.8, -0.4, seed=1),
        P('londonPlane', 0.79, -0.36, seed=3),
        P('kiteFlyer', 0.72, -0.62, seed=2),
        P('dogWalker', -0.6, -0.25, path=[[-0.3, 0.0], [0.3, -0.02]], seed=4, reach=0.4),
        P('squirrel', 0.34, -0.78, seed=2),
        P('benchPeople', -0.36, -0.86, rot=0),
        # ---- along Kensington Gore and Exhibition Road
        P('londonPlane', -0.79, 0.2, seed=6),
        P('londonPlane', 0.42, 0.2, seed=2),
        K('lampPost', -0.1, 0.18, kind=1),
        K('lampPost', 0.22, 0.18, kind=1),
        K('lampPost', 0.9, 0.18, kind=1),
        P('phoneBox', -0.9, 0.93, seed=3),
        P('bus', 0.3, 0.04, path=[[-1.3, 0], [0.7, 0]], seed=6, reach=1),
        P('cab', -0.4, -0.045, path=[[1.4, 0], [-0.6, 0]], seed=5, reach=1),
        # ---- the little scene: Proms night
        P('kePromsScene', 0, 0, reach=1),
    ]
    return Panel('KE', 'L', l, land=LAND,
                 keep=[Point(hx, hz).buffer(0.44), sbox(0.06, 0.45, 0.98, 0.98)],
                 style={'mall': dict(w=0.24)})


def face_r():
    ax, az = ARCH_AT
    road = ring(ax, az, RING_R, 28)
    circle = Point(ax, az).buffer(RING_R + 0.025)
    r = [
        # ---- the ground: the island, the ring road, Green Park, the pavements
        *dry(rect(0.13, -0.98, 0.98, -0.13), LAWN, h=0.01, wet=circle),
        patch(rect(0.55, -0.98, 0.98, -0.6), LAWN2, h=0.012),
        *dry(rect(-0.98, -0.98, -0.13, -0.13), PAVING, wet=circle),
        *dry(rect(-0.98, 0.13, -0.13, 0.98), PAVING, wet=circle),
        *dry(rect(0.13, 0.13, 0.98, 0.98), PAVING2, wet=circle),
        strip(road, 0.18, AVENUE, h=0.005),
        disc(ax, az, RING_R - 0.07, PAVING2, h=0.01),
        disc(ax, az, RING_R - 0.11, LAWN3, h=0.014),
        strip([(ax - 0.3, az), (ax + 0.3, az)], 0.12, GRAVEL, h=0.016),
        strip([(0.2, -0.98), (0.45, -0.45), (0.98, -0.2)], 0.05, PATH, h=0.013),
        disc(0.55, -0.5, 0.09, GRAVEL, h=0.014),
        # ---- the Arch, Apsley House, the store
        P('keWellingtonArch', ax, az, rot=90, s=1.15, reach=0.34),
        P('keApsleyHouse', -0.6, -0.56, rot=0, reach=0.36),
        P('keStore', -0.6, 0.6, rot=90, reach=0.4),
        # ---- Green Park's corner: the Duke on his horse, deck chairs, trees
        P('keDukeStatue', 0.55, -0.5, rot=-135, reach=0.12),
        P('deckChairs', 0.72, -0.24, n=3, seed=6),
        P('chestnut', 0.79, -0.79, seed=4),
        P('planeTree', 0.3, -0.79, seed=3),
        P('squirrel', 0.8, -0.42, seed=1),
        # ---- the south-east: a stucco terrace, a tube, plane trees
        P('terrace', 0.58, 0.86, length=0.78, n=4, seed=11, style='stucco'),
        P('tubeEntrance', 0.36, 0.54, rot=0),
        P('londonPlane', 0.79, 0.36, seed=5),
        P('londonPlane', -0.24, -0.79, seed=4),
        P('phoneBox', 0.2, 0.62, seed=1),
        P('pillarBox', -0.3, 0.56),
        K('lampPost', -0.78, 0.19, kind=1),
        K('lampPost', 0.52, -0.2, kind=1),
        K('lampPost', 0.18, 0.86, kind=2),
        # ---- the traffic round the Arch
        P('cab', 0, -0.7, rot=0, path=[[0.05, -0.28], [0.05, 0.12]], seed=7, reach=0.4),
        # ---- the little scene: the Household Cavalry ride through
        P('keCavalryScene', 0, 0, reach=1),
    ]
    return Panel('KE', 'R', r, land=LAND,
                 keep=[Point(ax, az).buffer(RING_R + 0.09)],
                 style={'mall': dict(w=0.24), 'lambeth': dict(w=0.22)})


# The Serpentine: a long curve from the bridge in the west to its tip in the east.
LAKE_LINE = [(-0.84, -0.7), (-0.45, -0.6), (-0.05, -0.62), (0.4, -0.5), (0.7, -0.4)]
LAKE_HW = 0.18
BRIDGE_X = -0.48
BOATHOUSE_AT = (0.12, -0.83)
LIDO_AT = (-0.08, -0.32)
PICNIC_AT = (0.5, -0.17)


def dry(points, color, h=None, wet=None):
    """Patches of colour for the shape `points` (or a shapely shape), with the water and its kerb cut out."""
    from engine import polys, split_holes
    shape = points if hasattr(points, 'geom_type') else Polygon(points)
    if wet is not None:
        shape = shape.difference(wet.buffer(0.065, join_style='round'))
    out = []
    for poly in polys(shape):
        for simple in split_holes(poly):
            if simple.area < 4e-4:
                continue
            simple = simple.simplify(0.003)
            out.append(patch([(round(x, 3), round(z, 3)) for x, z in simple.exterior.coords[:-1]], color, h=h))
    return out


def lake():
    from shapely.geometry import LineString
    from engine import fillet
    return LineString(fillet(LAKE_LINE, 0.3)).buffer(LAKE_HW, cap_style='round', join_style='round', quad_segs=6)


def face_t():
    water = lake()
    bx = BRIDGE_X
    t = [
        # ---- the ground: lawns of three greens, a meadow, the shore path, beds, the rose ring
        *dry(rect(-0.98, -0.98, 0.98, -0.1), LAWN, h=0.008, wet=water),
        patch(rect(-0.98, 0.1, 0.98, 0.98), LAWN2, h=0.008),
        patch(blob(0.6, 0.6, 0.36, 0.3, n=18, wobble=0.12, seed=2), MEADOW, h=0.011),
        *dry(blob(-0.78, -0.9, 0.24, 0.12, n=14, wobble=0.1, seed=4), LAWN3, h=0.011, wet=water),
        *dry(rect(-0.98, -0.25, -0.62, -0.1), LAWN3, h=0.011, wet=water),
        strip([(-0.98, -0.3), (-0.6, -0.36), (-0.2, -0.3), (0.3, -0.2), (0.72, -0.16), (0.98, -0.18)], 0.04, PATH, h=0.012),
        strip([(bx, -0.98), (bx, -0.1)], 0.11, AVENUE, h=0.006),
        strip([(0.0, 0.98), (0.0, 0.1)], 0.07, PATH, h=0.012),
        strip([(-0.98, 0.62), (-0.3, 0.5), (0.0, 0.5), (0.4, 0.36), (0.98, 0.3)], 0.045, PATH, h=0.012),
        disc(0.0, 0.5, 0.13, GRAVEL, h=0.014),
        disc(0.0, 0.5, 0.09, BED_RED, h=0.02),
        disc(0.0, 0.5, 0.05, BED_GOLD, h=0.024),
        disc(-0.6, 0.36, 0.13, PATH, h=0.014),
        disc(-0.6, 0.36, 0.1, LAWN3, h=0.018),
        disc(0.76, -0.76, 0.17, GRAVEL, h=0.012),
        P('roseBed', -0.16, 0.86, seed=2),
        P('flowerBed', 0.17, 0.86, w=0.2, d=0.1, color='#b48cff', seed=3),
        # ---- the lake: the bridge, the boathouse, the Lido and its swimmers, boats, birds
        P('keSerpentineBridge', bx, -0.6, rot=90, length=0.46, reach=0.26),
        P('keBoathouse', BOATHOUSE_AT[0], BOATHOUSE_AT[1], rot=0, s=1.15, reach=0.3),
        P('keLido', LIDO_AT[0], LIDO_AT[1], rot=180, s=1.2, reach=0.2),
        P('keSwimmers', LIDO_AT[0], -0.5, seed=3, reach=0.18),
        P('ducksAfloat', -0.72, -0.7, n=3, path=[[0, 0], [0.1, 0.03], [0.05, -0.05]]),
        P('reedBank', -0.84, -0.52, rot=20, length=0.2, seed=2),
        P('reedBank', 0.7, -0.24, rot=-15, length=0.18, seed=5),
        # ---- Speakers' Corner, out by Marble Arch
        P('keSpeakersCorner', 0.76, -0.76, rot=-150, reach=0.2),
        # ---- the south lawns: the boy who never grew up, the conker tree, deck chairs, picnics
        P('kePeterPan', -0.6, 0.36, reach=0.12),
        P('keConkerTree', 0.62, 0.56, seed=2, reach=0.22),
        P('deckChairs', -0.22, 0.32, rot=10, n=3, seed=3),
        P('deckChairs', 0.3, 0.74, rot=190, n=4, seed=8),
        P('picnic', -0.3, 0.72, seed=2),
        P('kiteFlyer', 0.82, 0.86, seed=1),
        P('jogger', -0.4, 0.18, path=[[-0.5, 0.0], [1.2, 0.0]], seed=4, reach=0.9),
        P('squirrel', -0.84, 0.18, seed=3),
        # ---- trees of six kinds, none twice the same
        P('willow', -0.8, -0.42, seed=2),
        P('cypress', 0.84, -0.52, seed=5),
        P('chestnut', -0.79, 0.79, seed=3),
        P('cypress', -0.22, -0.88, seed=2),
        P('planeTree', 0.5, -0.79, seed=5),
        P('poplar', 0.86, 0.12, seed=1),
        P('blossomTree', -0.8, 0.52, seed=3),
        P('londonPlane', 0.22, 0.2, seed=7),
        # ---- Rotten Row: riders at a trot, a horse-drawn rhythm along the sand
        P('keRider', -0.5, -0.058, path=[[-0.45, 0], [1.3, 0]], seed=1, reach=0.95),
        P('keRider', 0.4, 0.0, path=[[0.5, 0], [-1.3, 0]], seed=4, reach=0.95),
        K('lampPost', -0.2, 0.12, kind=2),
        K('lampPost', 0.6, -0.12, kind=2),
        # ---- the little scene: a dog, the swans, the boats, the Guards, the picnic
        P('keParkScene', 0, 0, reach=1),
    ]
    return Panel('KE', 'T', t, land=LAND, ponds=[water],
                 style={'mall': dict(color=SAND, w=0.18), 'albert': None})


def panels():
    return [face_t(), face_l(), face_r()]
