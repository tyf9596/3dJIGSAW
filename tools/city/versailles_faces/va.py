# -*- coding: utf-8 -*-
"""The palace side of Versailles: T, the Château (double) and L, the Grand Canal."""
import math

from shapely.geometry import Point, Polygon, box as sbox
from shapely.ops import unary_union

from engine import AVENUE, P, Panel, blob, disc, double, grove, patch, rect, strip

GRAVEL = '#f1e3c2'
COBBLE = '#ead7b0'
COBBLE2 = '#dcc59c'
ROYAL = '#e3c896'
LAWN = '#5fbf62'
LAWN2 = '#49a957'

FACES = {
    'T': dict(name='Château de Versailles', ground=GRAVEL, edge='#b9aa8f',
              blurb='Louis XIV made his father\'s hunting lodge the seat of France: the court moved in for good in 1682, and the Hall of Mirrors has 357 of them.'),
    'L': dict(name='Le Grand Canal', ground=GRAVEL, edge='#b9aa8f',
              blurb='The Grand Canal is a cross of water 1,670 metres long, dug from 1668. The King kept gondolas on it, a present from the Doge of Venice.'),
}


def K(name, x=0.0, z=0.0, kind=None, **more):
    """A prop that takes an argument called `kind` (engine.P keeps that word for itself)."""
    o = P(name, x, z, **more)
    o.setdefault('args', {})['kind'] = kind
    return o


def trees(points, kind):
    """A grove (engine.grove cannot pass its `kind`: P keeps that word for itself)."""
    return K('grove', 0.0, 0.0, kind=kind, points=[list(p) for p in points])


def arc(cx, cz, r, a0, a1, n=12):
    """Points of an arc about (cx, cz), angles in degrees from +x toward +z."""
    return [(round(cx + math.cos(math.radians(a0 + (a1 - a0) * i / n)) * r, 3), round(cz + math.sin(math.radians(a0 + (a1 - a0) * i / n)) * r, 3)) for i in range(n + 1)]


def face_t():
    """x -2 to 2 (the palace's middle at -1, the gate at 0.16), z -1 to 1; the avenue comes in along z = 0 from the east."""
    gate = 0.16
    o = [
        P('vaPalace', -1, 0, reach=1),
        P('vaMinisterWing', -0.33, -0.76, reach=0.42, court=1, seed=0),
        P('vaMinisterWing', -0.33, 0.76, reach=0.42, court=-1, seed=1),
        P('vaGate', gate, 0, reach=1),
        P('vaBasin', -0.33, -0.36, seed=0),
        P('vaBasin', -0.33, 0.36, seed=1),
        P('vaKing', 0.95, 0, reach=0.3),
        K('vaStables', 1.66, -0.6, s=0.85, reach=0.62, kind=0),
        K('vaStables', 1.66, 0.6, s=0.85, reach=0.62, kind=1),
        P('vaSentryBox', 0.3, -0.31, rot=90, seed=1),
        P('vaSentryBox', 0.3, 0.31, rot=90, seed=2),
        K('vaCarriage', 0.68, -0.58, rot=165, reach=0.3, kind=0),
        K('vaCarriage', 0.98, -0.83, rot=188, reach=0.36, kind=2),
        K('vaCarriage', -1.45, -0.77, rot=90, reach=0.3, kind=1),
        P('vaFolk', 0.62, -0.27, rot=20, seed=0),
        P('vaFolk', 1.12, 0.52, rot=-40, seed=1),
        P('vaFolk', 0.45, 0.7, rot=150, seed=2),
        P('vaFolk', -0.1, -0.3, rot=60, seed=3),
        P('vaFolk', -0.62, 0.43, rot=-120, seed=4),
        P('vaFolk', 1.22, -0.38, rot=200, seed=5),
        P('vaLantern', 0.56, -0.2, seed=2),
        P('vaLantern', 0.56, 0.3, seed=1),
        P('vaLantern', 1.3, -0.18, seed=0),
        P('vaLantern', 1.34, 0.42, seed=3, rot=90),
        # clipped trees and tubs along the edges of the square, each of another cut
        P('topiary', 0.34, -0.9, seed=3), K('tubTree', 0.6, -0.92, kind='laurel', seed=2), P('topiary', 0.34, 0.9, seed=1),
        K('tubTree', 0.62, 0.9, kind='palm', seed=1), P('topiary', 0.9, 0.9, seed=6), K('tubTree', 1.16, 0.9, kind='lemon', seed=4),
        # orange trees before the ministers' doors
        K('tubTree', -0.58, -0.58, kind='orange', seed=1), K('tubTree', -0.06, -0.58, kind='palm', seed=2),
        K('tubTree', -0.58, 0.58, kind='lemon', seed=3), K('tubTree', -0.06, 0.58, kind='laurel', seed=5),
        # the little garden under the Queen's windows
        P('parterre', -1.14, 0.785, shape='scroll', r=0.12, colors=['#ff5d6c', '#f6ecd9'], seed=2),
        K('statue', -1.42, 0.8, kind='dancer', seed=3, rot=90),
        K('tubTree', -0.84, 0.68, kind='orange', seed=6), K('tubTree', -0.84, 0.9, kind='laurel', seed=7), P('topiary', -1.5, 0.66, seed=2),
        P('peacock', -0.98, 0.9, rot=200),
        K('tubTree', -1.5, -0.9, kind='lemon', seed=8), P('topiary', -0.9, -0.92, seed=5),
        P('vaCourtScene', 0, 0, reach=2),
    ]
    # the square of arms: a paved fan from the gate, the avenue and its round point about the king
    o += [
        patch([(gate, -0.97)] + arc(gate, 0, 0.97, -90, 90, 20) + [(gate, 0.97)], COBBLE, h=0.002),
        disc(0.95, 0, 0.35, AVENUE, h=0.0045),
        disc(0.95, 0, 0.165, LAWN, h=0.008),
        disc(0.95, 0, 0.13, '#ffd24d', h=0.009),
        disc(0.95, 0, 0.115, LAWN2, h=0.01),
    ]
    for a in (-62, -31, 31, 62):
        o.append(strip([(gate + math.cos(math.radians(a)) * 0.12, math.sin(math.radians(a)) * 0.12), (gate + math.cos(math.radians(a)) * 0.95, math.sin(math.radians(a)) * 0.95)], 0.05, COBBLE2, h=0.003))
    o.append(patch([(gate, -0.3)] + arc(gate, 0, 0.3, -90, 90, 12) + [(gate, 0.3)], COBBLE2, h=0.0035))
    # the court of honour: cobbles, the carriage way, a cross walk between the ministers' doors, rings round the basins
    o += [
        patch(rect(-1.2, -0.64, gate, 0.64), COBBLE, h=0.003),
        patch(rect(-0.02, -0.11, gate + 0.04, 0.11), COBBLE2, h=0.0048),
        strip([(-0.33, -0.64), (-0.33, 0.64)], 0.1, COBBLE2, h=0.0035),
        disc(-0.33, -0.36, 0.17, COBBLE2, h=0.0038), disc(-0.33, 0.36, 0.17, COBBLE2, h=0.0038),
        patch(rect(-1.2, -0.32, -0.69, 0.32), ROYAL, h=0.0055),
        patch(rect(-1.2, -0.06, -0.69, 0.06), '#f6ecd9', h=0.006),
    ]
    # the Queen's garden: a framed lawn cut by gravel walks
    o += [
        patch(rect(-1.58, 0.62, -0.72, 0.95), '#f6ecd9', h=0.004),
        patch(rect(-1.56, 0.64, -1.3, 0.93), LAWN, h=0.008),
        patch(rect(-0.98, 0.64, -0.74, 0.93), LAWN, h=0.008),
        patch(rect(-0.94, 0.68, -0.78, 0.89), LAWN2, h=0.0095),
    ]
    panels = double('V', 'T', o, keep=[sbox(-2, -1, -1.2, 1)])
    panels[0].style = {'axe': dict(color=COBBLE2, w=0.22)}
    return panels


APOLLO_AT = (0.5, 0.0)
CANAL = unary_union([
    Polygon(rect(-1.0, -0.15, -0.1, 0.15)),
    Point(-0.1, 0).buffer(0.15, 16),
    Polygon(rect(-0.68, -1.0, -0.42, 1.0)),
])
APOLLO = Polygon(blob(APOLLO_AT[0], APOLLO_AT[1], 0.26, 0.21, n=28))


def face_l():
    """x -1 (west, the canal running off) to 1 (east, toward the palace); the axis along z = 0."""
    ax, az = APOLLO_AT
    o = [
        P('vaApollo', ax, az, reach=0.3),
        P('vaCanalScene', 0, 0, reach=1),
        # on the water: the frigate in the north arm, a gondola tied up in the south arm, swans and ducks
        P('vaFrigate', -0.55, -0.5, rot=90, reach=0.3),
        K('vaGondola', -0.53, 0.6, rot=-90, kind=0, reach=0.2),
        P('swans', -0.55, 0.91, n=3, seed=2),
        P('ducksAfloat', -0.55, 0.3, rot=90, n=3, path=[[-0.07, 0], [0.07, 0]]),
        # the boathouse of the little fleet on the north bank, its slip into the canal
        K('vaPavilion', -0.2, -0.33, kind=1, reach=0.26),
        # the head of the Tapis Vert: marbles and vases on both sides, each another
        P('vaStatue', 0.84, -0.2, seed=0, rot=180), P('vaVase', 0.96, -0.2, seed=3),
        P('vaVase', 0.84, 0.2, seed=1), P('vaStatue', 0.96, 0.2, seed=3),
        # the north-east grove: a round music room in its clearing, yews of every cut toward the axis
        K('vaPavilion', 0.32, -0.66, kind=0, reach=0.26),
        P('vaClipped', 0.9, -0.42, seed=0), P('vaClipped', 0.9, -0.62, seed=6), P('vaClipped', 0.9, -0.84, seed=4),
        P('vaGardener', 0.8, -0.62, seed=1, rot=-90),
        P('vaClipped', 0.06, -0.3, seed=2), P('vaFolk', 0.16, -0.36, seed=5, rot=200),
        # the south-east: the painter at the fountain, a gardener's barrow, the orange tree carried in
        P('vaPainter', 0.46, 0.42, rot=180),
        P('vaGardener', 0.12, 0.34, seed=0, rot=30),
        P('vaGardener', 0.78, 0.58, seed=2, rot=90),
        P('vaStatue', 0.02, 0.72, seed=4, rot=180), P('vaVase', -0.22, 0.72, seed=4), P('vaVase', 0.26, 0.72, seed=2),
        P('vaClipped', 0.9, 0.4, seed=7), P('vaClipped', 0.9, 0.84, seed=1), P('vaClipped', -0.3, 0.3, seed=5),
        P('vaFolk', 0.62, 0.86, seed=2, rot=160),
        # the west end, beyond the cross: a picnic of the court on the south bank, a fiddler on the north
        P('vaFolk', -0.84, 0.46, seed=1, rot=30),
        P('vaFolk', -0.86, -0.72, seed=3, rot=-20),
        P('vaStatue', -0.84, 0.24, seed=5, rot=180),
    ]
    # groves, each its own mix, round the clearings and along the banks
    o += [
        trees([(0.06, -0.93), (0.62, -0.95, 0.9), (0.69, -0.4, 0.8)], 'mixed'),
        P('parterre', -0.18, -0.74, shape='round', r=0.13, colors=['#ffd24d', '#f6ecd9'], seed=4),
        trees([(-0.3, -0.95, 0.85)], 'chestnut'),
        trees([(-0.94, -0.48), (-0.78, -0.48), (-0.95, -0.92), (-0.77, -0.93)], 'poplar'),
        trees([(-0.96, 0.78), (-0.8, 0.9), (-0.92, 0.95)], 'cedar'),
        trees([(-0.28, 0.5), (-0.3, 0.9), (-0.14, 0.92), (0.36, 0.94, 0.9), (0.5, 0.66, 0.85)], 'round'),
        trees([(0.64, 0.92), (-0.1, 0.5)], 'blossom'),
    ]
    # the ground: a paved round about Apollo with its marble kerb, the Tapis Vert, the walks, the carpet
    ring = blob(ax, az, 0.26, 0.21, n=28)
    o += [
        strip(blob(ax, az, 0.31, 0.255, n=28) + [blob(ax, az, 0.31, 0.255, n=28)[0]], 0.09, COBBLE, h=0.002),
        strip(ring + [ring[0]], 0.035, '#fff6dc', h=0.004),
        patch(rect(0.78, -0.13, 1.0, 0.13), '#f6ecd9', h=0.003),
        patch(rect(0.8, -0.11, 1.0, 0.11), LAWN, h=0.008),
        patch(rect(0.84, -0.07, 1.0, 0.07), LAWN2, h=0.0095),
        patch(rect(0.07, -0.05, 0.2, 0.05), '#c9584a', h=0.004),
        patch(rect(0.08, -0.035, 0.2, 0.035), '#d8433a', h=0.0045),
        # the clearing of the music room, the hidden grove of the river god, framed grass on the banks
        disc(0.32, -0.66, 0.24, COBBLE2, h=0.003),
        disc(0.32, -0.66, 0.2, ROYAL, h=0.004),
        patch(rect(-0.4, 0.6, 0.4, 0.84), COBBLE2, h=0.003),
        patch(rect(-0.16, 0.64, 0.2, 0.8), LAWN, h=0.008),
        patch(rect(-0.12, 0.67, 0.16, 0.77), '#ff86ad', h=0.0095),
        patch(rect(-1.0, 0.2, -0.72, 0.36), LAWN, h=0.006),
        patch(rect(-1.0, -0.36, -0.72, -0.2), LAWN2, h=0.006),
        strip([(0.62, 0.0), (0.78, 0.0)], 0.1, COBBLE2, h=0.003),
        strip([(-0.36, 0.2), (0.0, 0.2), (0.3, 0.32), (0.6, 0.5), (0.8, 0.5), (1.0, 0.5)], 0.05, COBBLE2, h=0.0035),
        strip([(-0.36, -0.2), (0.0, -0.2), (0.3, -0.36), (0.6, -0.5), (1.0, -0.5)], 0.05, COBBLE2, h=0.0035),
    ]
    return [Panel('V', 'L', o, land=GRAVEL, ponds=[CANAL, APOLLO], style={'axe': None})]


def panels():
    return face_t() + face_l()
