# -*- coding: utf-8 -*-
"""
Versailles, the two southern double faces of the brick.

F  Les Jardins & l'Orangerie: the French garden as a string of rooms (x -2 to 2, west to east):
   the Orangerie under its terrace with its parterre of four embroidery beds and tub trees, the
   Pièce d'eau des Suisses beyond; the long walk with its marbles; the Latona fountain (the face's
   scene: the Grandes Eaux and the wet gardener) with a round parterre and roses above it and two
   cut lawns below; the Colonnade in its ring of hedge; a quincunx of clipped yews.
D  Le Hameau de la Reine: the Queen's village round its pond. A stream runs out of the pond north
   past the mill and under the little bridge, where the face's scene stands (the sheep get out
   of their pen east of the bridge and go for the cabbages west of it); the Queen's house, the
   dairy, the pergola and the Marlborough tower on the south bank; the farm, hens, cows and an
   orchard to the east; the dovecote and kitchen plots to the west; the ducks go in from the
   west bank.

The props are in src/three/props/fine/versailles2.js (kinds `vb…`).
"""
import math

from shapely.geometry import LineString, Point, Polygon, box as sbox
from shapely.ops import unary_union

from engine import P, blob, disc, double, patch, rect, strip

GRAVEL = '#f1e2c4'
GRAVEL_PALE = '#f8eed6'
LAWN = '#7ccf5c'
LAWN_DARK = '#58b24a'
BOX = '#2ca35a'
MEADOW = '#a9d96c'
MEADOW_DARK = '#8fcb5c'
MEADOW_PALE = '#c4e486'
SAND = '#f0dfb0'
EARTH = '#b98a5c'
COBBLE = '#d8ccb4'

FACES = {
    'F': dict(name="Les Jardins & l'Orangerie", ground=GRAVEL, edge='#c9b48a',
              blurb='A thousand orange trees, palms and pomegranates winter in the Orangerie and stand out in their tubs all summer. '
                    'When the fountains play, the Grandes Eaux, the frogs of Latona spit one after another.'),
    'D': dict(name='Le Hameau de la Reine', ground=MEADOW, edge='#8a9c5a',
              blurb='Marie-Antoinette had a make-believe village built round a pond in 1783: a mill, a dairy, a dovecote, '
                    'a working farm. The sheep wore ribbons.'),
}


def A(name, x, z, args=None, rot=0, reach=None, s=None, y=None):
    """A prop with its arguments as a dict (for kinds that take an argument called `kind`)."""
    o = P(name, x, z, rot, s, y, reach)
    if args:
        o['args'] = dict(args)
    return o


def trees(points, kind='round'):
    """A grove: every tree gets a seed from where it stands (engine.grove trips over its own `kind`)."""
    return A('grove', 0, 0, dict(points=[list(p) for p in points], kind=kind))


def framed(points, color=LAWN, frame=BOX, grow=0.016, h=0.01):
    """A cut lawn: the grass, and under it a slightly larger shape of clipped box that shows as its frame."""
    shape = Polygon(points)
    outer = shape.buffer(grow, join_style='mitre')
    return [patch([(round(x, 3), round(z, 3)) for x, z in outer.exterior.coords[:-1]], frame, h=h),
            patch(points, color, h=h + 0.004)]


def scooped(x0, z0, x1, z1, cx, cz, r, n=7):
    """A rectangle with the corner nearest (cx, cz) scooped out by a circle about that point."""
    rect_ = sbox(min(x0, x1), min(z0, z1), max(x0, x1), max(z0, z1))
    shape = rect_.difference(Point(cx, cz).buffer(r, quad_segs=n))
    return [(round(x, 3), round(z, 3)) for x, z in shape.exterior.coords[:-1]]


def ring(cx, cz, r, n, phase=0.0):
    return [(round(cx + math.sin(phase + i / n * math.tau) * r, 3), round(cz + math.cos(phase + i / n * math.tau) * r, 3)) for i in range(n)]


# ------------------------------------------------------------------ F: the gardens

OX, OZ = -1.1, -0.76          # the Orangerie: the middle of its arcade
BX, BZ = -1.1, -0.22          # the basin of its parterre
LX, LZ = 0.62, -0.12          # Latona (and the scene of the gardens, on the same origin)
CX, CZ = 1.5, 0.42            # the Colonnade in its grove
WALK = -0.125                 # the long walk, north to south, where the wet gardener ends up
SUISSES = sbox(-1.86, 0.5, -0.36, 0.92).buffer(0.0).buffer(-0.12).buffer(0.12, quad_segs=6)


def gardens():
    o = []
    # --- the walks first, so that everything stands on them
    o.append(strip([(WALK, -1.0), (WALK, 0.46)], 0.13, GRAVEL_PALE))
    o.append(strip([(-1.95, 0.42), (1.0, 0.42)], 0.09, GRAVEL_PALE))
    o.append(disc(LX, LZ, 0.52, GRAVEL_PALE, h=0.006))
    o.append(disc(BX, BZ, 0.2, GRAVEL_PALE, h=0.006))
    o.append(strip([(BX, OZ + 0.04), (BX, 0.4)], 0.09, GRAVEL_PALE))
    o.append(strip([(BX - 0.5, BZ), (BX + 0.5, BZ)], 0.09, GRAVEL_PALE))
    # --- the Orangerie and its parterre: four embroidery beds, each of another design
    o.append(P('vbOrangerie', OX, OZ, reach=1.0))
    o.append(A('vbBasin', BX, BZ, dict(r=0.13, kind='jet', start=0.3, big=6.8, bow=0.4), reach=0.5))
    for kind, sx, sz, seed in (('volutes', -1, -1, 0), ('sun', 1, -1, 1), ('knot', -1, 1, 2), ('fleur', 1, 1, 4)):
        o.append(A('vbBroderie', BX + sx * 0.28, BZ + sz * 0.225, dict(kind=kind, w=0.36, d=0.22, seed=seed), reach=0.24))
    # the tubs: orange trees and their cousins, no two alike, round the parterre
    tubs = [
        ('tubTree', -1.5, -0.64, dict(kind='orange', seed=1)), ('vbTub', -1.3, -0.64, dict(kind='pomegranate', seed=1)),
        ('vbTub', -0.9, -0.64, dict(kind='oleander', seed=2)), ('tubTree', -0.7, -0.64, dict(kind='palm', seed=2)),
        ('tubTree', -1.6, -0.22, dict(kind='laurel', seed=5)), ('vbTub', -0.6, -0.22, dict(kind='jasmine', seed=3)),
        ('tubTree', -1.5, 0.21, dict(kind='lemon', seed=3)), ('vbTub', -1.3, 0.21, dict(kind='fig', seed=4)),
        ('tubTree', -0.9, 0.21, dict(kind='orange', seed=9)), ('vbTub', -0.7, 0.21, dict(kind='pomegranate', seed=6)),
    ]
    for kind, x, z, args in tubs:
        o.append(A(kind, x, z, args))
    o.append(A('vbGardener', BX, -0.6, dict(kind='cart')))
    # --- the Pièce d'eau des Suisses
    o.append(A('vbRowBoat', -1.0, 0.71, dict(a=0.34, b=0.08), reach=0.6))
    o.append(P('swans', -1.64, 0.72, n=2, seed=3))
    # --- the long walk: marbles each in another pose, on another pedestal
    o.append(A('vbStatue', -0.25, -0.9, dict(pose=0, seed=1)))
    o.append(A('vbStatue', 0.0, -0.62, dict(pose=3, seed=2)))
    o.append(A('vbStatue', -0.32, 0.05, dict(pose=1, seed=3), rot=20))
    o.append(A('vbStatue', 0.02, -0.25, dict(pose=5, seed=4), rot=-30))
    o.append(P('peacock', 0.05, -0.92, rot=150))
    o.append(A('vbVisitors', -0.5, 0.27, dict(seed=0), rot=60))
    # --- Latona, and the scene of the gardens on her origin
    o.append(P('vbLatona', LX, LZ, start=1.4, reach=0.5))
    o.append(P('vbGrandesEaux', LX, LZ, start=1.4, reach=1.0))
    # above her: a round parterre and standard roses; a gardener at a box ball between them
    o.append(P('parterre', 0.42, -0.79, shape='star', r=0.17, colors=['#ff5d6c', '#fff2a8'], seed=3, reach=0.2))
    o.append(P('roseBed', 0.88, -0.8, seed=2, reach=0.25))
    o.append(A('vbGardener', 0.16, -0.45, dict(kind='shears'), rot=40))
    # below her: two cut lawns, each in its frame of box, a river god, a painter at his easel
    o += framed(scooped(-0.02, 0.52, 0.5, 0.95, 0.62, 0.3, 0.3))
    o += framed(scooped(0.62, 0.52, 1.02, 0.95, 0.62, 0.3, 0.3), color='#6fc457')
    o.append(A('vbStatue', 0.82, 0.86, dict(pose=2, seed=5), rot=180))
    o.append(A('vbVisitors', 0.2, 0.84, dict(seed=2), rot=180))
    # --- the Colonnade in its ring of tall hedge
    o.append(P('vbColonnade', CX, CZ, start=4.4, reach=0.45))
    o.append(P('vbPalissade', CX, CZ, r=0.42, gates=3, turn=-1.5708, reach=0.5))
    # --- the quincunx: clipped yews, every one of another cut, a giant holding up the sky in the
    #     middle, and a gardener on his ladder at the tallest
    for i, (x, z) in enumerate([(1.22, -0.86), (1.5, -0.86), (1.78, -0.86), (1.36, -0.58), (1.92, -0.58),
                                (1.22, -0.3), (1.5, -0.3), (1.78, -0.3)]):
        o.append(A('vbYew', x, z, dict(seed=i + 2, cut=i)))
    o.append(A('vbStatue', 1.64, -0.58, dict(pose=4, seed=6)))
    o.append(A('vbGardener', 1.1, -0.58, dict(kind='ladder'), rot=-90))
    o.append(A('vbVisitors', 1.16, 0.0, dict(seed=1), rot=-60))
    return o


# ------------------------------------------------------------------ D: the hamlet

SX, SZ = -0.1, -0.38          # the little bridge over the mill stream: the scene of the hamlet stands on it
POND = Polygon(blob(0.05, 0.25, 0.75, 0.37, n=20, wobble=0.1, seed=3))
STREAM = LineString([(SX, 0.0), (SX, -0.6), (SX + 0.02, -0.82)]).buffer(0.08, quad_segs=4)
SPRING = Point(SX + 0.02, -0.86).buffer(0.11, quad_segs=5)
WATER = unary_union([POND, STREAM, SPRING])
DUCKS = (-0.8, 0.27)          # where the ducks go in, on the west bank


MOWN = '#8ed663'
WORN = '#c9a476'
FLOWERS = ['#fffaf0', '#ffd24d', '#ff8fb0', '#b594ff', '#e4483c', '#7fa6f0', '#ffffff', '#ffb347']

# what stands on D, as rough shapes, so that the drifts of wild flowers keep off it
D_TAKEN = unary_union([
    WATER.buffer(0.1),
    sbox(-1.94, 0.54, -0.86, 1.0), sbox(-0.68, 0.68, -0.16, 1.0), sbox(-0.04, 0.74, 0.48, 1.0),   # Queen's house, dairy, pergola
    Point(0.88, 0.52).buffer(0.22), sbox(0.5, 0.38, 0.95, 0.68), sbox(1.18, -0.06, 2.0, 1.0),       # tower and fishery, farm and yard
    Point(-1.68, -0.05).buffer(0.2), sbox(-1.9, 0.3, -1.45, 0.54), sbox(-1.78, -0.04, -0.82, 0.32),  # dovecote, beehives, orchard
    sbox(-1.3, -0.26, -0.94, -0.02), sbox(-1.74, -0.77, -1.36, -0.47), sbox(-1.82, -1.0, -1.42, -0.8),  # plots
    sbox(-1.14, -0.77, -0.5, -0.24), sbox(-0.68, -1.0, 0.0, -0.66), sbox(-1.02, -1.0, -0.68, -0.78),  # cabbages and the sheep's way, mill, woodpile
    sbox(-0.3, -0.6, 0.95, -0.22), sbox(0.26, -1.0, 0.95, -0.48), Point(-0.62, -0.08).buffer(0.22),  # bridge, pen, willow
    sbox(1.16, -0.82, 1.8, -0.44), Point(1.8, -0.85).buffer(0.17), sbox(1.06, -0.47, 1.34, -0.28),  # haywain, haystack, trough
    sbox(0.92, -0.52, 1.14, -0.16), Point(1.12, -0.88).buffer(0.12), Point(1.7, -0.3).buffer(0.12), Point(1.52, -0.92).buffer(0.14),
    sbox(-0.92, 0.58, -0.62, 1.0), sbox(0.48, 0.74, 0.74, 0.96), sbox(0.32, -0.24, 0.52, 0.12), Point(0.86, -0.1).buffer(0.1),
    LineString([(-1.36, 0.64), (-0.8, 0.27)]).buffer(0.07),
    LineString([(SX + 0.2, -0.36), (0.5, -0.3), (1.0, -0.15), (1.3, 0.05)]).buffer(0.07),
    LineString([(-1.0, 0.62), (-0.6, 0.75), (0.1, 0.78), (0.55, 0.85)]).buffer(0.06),
    LineString([(1.0, -0.98), (1.0, -0.25), (1.95, -0.12)]).buffer(0.04),
])


def drifts(seed=11, step=0.14):
    """Drifts of wild flowers over the free grass: little patches of two or three colours."""
    out = []
    k = seed
    z = -0.9
    row = 0
    while z < 0.92:
        x = -1.9 + (row % 2) * step / 2
        while x < 1.92:
            k = (k * 1103515245 + 12345) % 2147483648
            jx = ((k >> 8) % 1000) / 1000 - 0.5
            jz = ((k >> 18) % 1000) / 1000 - 0.5
            cx, cz = round(x + jx * step * 0.7, 3), round(z + jz * step * 0.7, 3)
            r = 0.026 + ((k >> 4) % 5) * 0.006
            if abs(cx) < 1.93 and abs(cz) < 0.93 and not D_TAKEN.intersects(Point(cx, cz).buffer(r)):
                c = FLOWERS[(k >> 12) % len(FLOWERS)]
                c2 = FLOWERS[((k >> 12) + 3) % len(FLOWERS)]
                for i in range(5):
                    a = i * 2.4 + (k % 7)
                    d = r * (0.25 + 0.16 * i)
                    fx, fz = round(cx + math.cos(a) * d, 3), round(cz + math.sin(a) * d * 0.8, 3)
                    fr = round(0.008 + ((k >> (i + 3)) % 3) * 0.003, 3)
                    out.append(patch(blob(fx, fz, fr, fr * 0.8, n=5, wobble=0.2, seed=i), c2 if i == 2 else c, h=0.011))
            x += step
        z += step * 0.86
        row += 1
    return out


def hamlet():
    o = []
    # --- the ground in three tones: the long meadow (the land), mown grass about the houses, worn
    #     earth at the gates and the ends of the paths; and drifts of wild flowers in the meadow
    o.append(patch(blob(1.45, -0.55, 0.52, 0.4, n=14, wobble=0.12, seed=2), MEADOW_PALE, h=0.008))
    o.append(patch(blob(-1.4, 0.62, 0.6, 0.36, n=14, wobble=0.1, seed=5), MOWN, h=0.008))
    o.append(patch(blob(-0.42, 0.84, 0.32, 0.18, n=12, wobble=0.1, seed=7), MOWN, h=0.008))
    o.append(patch(blob(-1.62, -0.02, 0.3, 0.22, n=12, wobble=0.12, seed=8), MOWN, h=0.008))
    o.append(patch(blob(0.62, 0.84, 0.3, 0.14, n=12, wobble=0.1, seed=9), MOWN, h=0.008))
    o.append(patch(rect(1.22, -0.02, 1.95, 0.72), SAND, h=0.009))
    bank = [(round(x, 3), round(z, 3)) for x, z in WATER.buffer(0.0).exterior.coords]
    o.append(strip(bank, 0.12, MEADOW_DARK, h=0.014))
    o.append(strip([(-1.15, -0.44), (SX - 0.2, -0.42)], 0.07, SAND))
    o.append(strip([(SX + 0.2, -0.36), (0.5, -0.3), (1.0, -0.15), (1.3, 0.05)], 0.07, SAND))
    o.append(strip([(-1.0, 0.62), (-0.6, 0.75), (0.1, 0.78), (0.55, 0.85)], 0.06, SAND))
    o.append(strip([(0.86, -0.2), (0.99, -0.33)], 0.08, WORN, h=0.01))
    for x, z, rx, rz in ((0.26, -0.6, 0.07, 0.05), (-1.2, -0.44, 0.07, 0.05), (SX - 0.26, -0.42, 0.06, 0.05),
                         (SX + 0.26, -0.36, 0.06, 0.05), (1.26, 0.06, 0.08, 0.05), (-0.86, -0.75, 0.06, 0.04)):
        o.append(patch(blob(x, z, rx, rz, n=9, wobble=0.2, seed=int(x * 10) % 7), WORN, h=0.01))
    o += drifts()
    # --- the scene: the bridge, the sheep pen east of it, the cabbages to the west
    o.append(P('vbSheepEscape', SX, SZ, start=0.3, reach=1.2))
    o.append(A('vbPlot', SX - 0.72, SZ - 0.27, dict(kind='cabbage', seed=1, w=0.56, d=0.17), reach=0.32))
    # the mill on the stream above the bridge, its wheel in the water; its woodpile
    o.append(P('vbMill', SX - 0.215, -0.82, reach=0.4))
    o.append(P('vbWoodpile', -0.85, -0.9))
    # --- west of the pond: the Queen's house, the dovecote, the kitchen plots, the orchard row,
    #     the hives, the washing line between the house and the dairy
    o.append(P('vbQueensHouse', -1.4, 0.78, reach=0.6))
    o.append(P('vbDovecote', -1.68, -0.05, reach=0.4))
    o.append(A('vbPlot', -1.55, -0.62, dict(kind='pumpkin', seed=2, w=0.3, d=0.22), reach=0.2))
    o.append(A('vbPlot', -1.12, -0.14, dict(kind='lettuce', seed=3, w=0.26, d=0.16), reach=0.2))
    o.append(A('vbPlot', -1.62, -0.9, dict(kind='beans', seed=4, w=0.3, d=0.1), reach=0.2))
    o.append(A('vbOrchardTree', -1.62, 0.22, dict(kind='cherry', seed=1)))
    o.append(A('vbOrchardTree', -1.38, 0.1, dict(kind='apple', seed=2, extra='ladder'), reach=0.26))
    o.append(A('vbOrchardTree', -1.13, 0.17, dict(kind='pear', seed=3)))
    o.append(A('vbOrchardTree', -0.96, 0.1, dict(kind='plum', seed=4, extra='basket')))
    o.append(P('beehives', -1.7, 0.42, n=3))
    o.append(A('vbWashingLine', -0.78, 0.8, dict(length=0.3), rot=90, reach=0.3))
    o.append(P('vbDuckMarch', DUCKS[0], DUCKS[1], start=0.6, reach=0.8))
    # --- the south bank: the dairy, a vine pergola, the Marlborough tower, a bench of peas
    o.append(P('vbDairy', -0.42, 0.86, reach=0.35))
    o.append(A('vbVinePergola', 0.22, 0.88, dict(length=0.42), reach=0.3))
    o.append(P('vbMarlboroughTower', 0.88, 0.52, reach=0.45))
    o.append(P('vbPeaBench', 0.61, 0.86, rot=180))
    o.append(P('willow', -0.62, -0.08, seed=4))
    o.append(P('reedBank', -0.12, 0.66, 0, length=0.3, seed=5))
    # --- on the pond: the landing stage on the north bank, the punt, the carp
    o.append(P('vbLanding', 0.42, -0.1, reach=0.2))
    o.append(P('vbPunt', 0.52, 0.3, reach=0.2))
    o.append(A('vbCarp', -0.1, 0.42, dict(n=3, seed=2), reach=0.25))
    # --- the farm to the east and its pasture: the gate left open with the goose in it, the
    #     trough, the haywain and its horse, a rick, three cows spread out, the milkmaid coming away
    o.append(P('vbFarm', 1.62, 0.36, rot=-90, reach=0.5))
    o.append(A('vbHens', 1.32, 0.82, dict(seed=1)))
    o.append(A('vbFence', 1.45, -0.55, dict(points=[[-0.45, -0.43], [-0.45, 0.13]], slip=2), reach=0.6))
    o.append(A('vbFence', 1.45, -0.55, dict(points=[[-0.45, 0.28], [0.5, 0.43]], slip=4), reach=0.6))
    o.append(P('vbFieldGate', 1.0, -0.42, rot=-90, open=1.9))
    o.append(P('vbTrough', 1.25, -0.35))
    o.append(P('vbHayWain', 1.36, -0.63, rot=8, reach=0.4))
    o.append(A('vbHaystack', 1.8, -0.85, dict(seed=0)))
    o.append(A('vbCow', 1.12, -0.88, dict(seed=0), rot=-30))
    o.append(A('vbCow', 1.7, -0.3, dict(seed=1), rot=160))
    o.append(A('vbCow', 1.52, -0.92, dict(seed=2), rot=10))
    o.append(P('vbMilkmaid', 0.86, -0.1, rot=-110))
    return o


def panels():
    return (double('V', 'F', gardens(), ponds=[SUISSES], land=GRAVEL)
            + double('V', 'D', hamlet(), ponds=[WATER], land=MEADOW))
