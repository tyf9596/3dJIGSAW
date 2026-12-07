# -*- coding: utf-8 -*-
"""
Westminster, faces T (Big Ben & Parliament), B (Buckingham Palace, the Mall, St James's Park) and
L (Westminster Abbey). Props in src/three/props/london/westminster.js (kinds wm*); the brief is
docs/london-workers.md, "wm".

Panel coordinates: centre (0, 0), x east, z south, each way -1..1. On T and L the Thames lies
along the south edge (z 0.58 to 1); `regent` runs down x = 0 of T and B, `lambeth` down x = 0
of L, `mall` along z = 0 of B.
"""
from shapely.geometry import Point, box as sbox
from engine import P, Panel, blob, disc, patch, rect, strip

LAND = '#efe4cf'
PAVING = '#e6d8bb'
PAVING2 = '#f1e6cf'
LAWN = '#6fcf6a'
LAWN2 = '#86d873'
LAWN3 = '#58bf5c'
PATH = '#efdcb4'
GRAVEL = '#e9dcc4'
RED_MALL = '#c9574a'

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


def K(what, x, z, rot=0, reach=None, **args):
    """P() for a kind whose own arguments include one called `kind` (lampPost, thamesBoat)."""
    o = P(what, x, z, rot=rot, reach=reach)
    o['args'] = args
    return o


FACES = {
    'T': dict(name='Big Ben & Parliament', ground=LAND, edge='#b9aa8f',
              blurb='Big Ben is the bell; the tower is the Elizabeth Tower. Its four dials have kept time over the Thames since 1859.'),
    'B': dict(name='Buckingham Palace', ground=LAND, edge='#b9aa8f',
              blurb="The guard changes in front of the palace most mornings; St James's Park has kept pelicans since 1664, a gift from a Russian ambassador."),
    'L': dict(name='Westminster Abbey', ground=LAND, edge='#b9aa8f',
              blurb='Every coronation since 1066 has been held in the Abbey, and sixteen royal weddings.'),
}


def face_t():
    t = [
        # ---- the ground: New Palace Yard, Parliament Square, the Embankment
        patch(rect(-0.3, 0.06, -0.1, 0.56), PAVING),
        patch(rect(-0.98, -0.97, -0.5, -0.3), LAWN, h=0.01),
        strip([(-0.98, -0.62), (-0.5, -0.62)], 0.05, PATH, h=0.012),
        strip([(-0.74, -0.97), (-0.74, -0.3)], 0.05, PATH, h=0.012),
        disc(-0.74, -0.62, 0.07, '#ff7f9a', h=0.014),
        disc(-0.74, -0.62, 0.035, '#ffd24d', h=0.016),
        patch(rect(0.1, 0.48, 0.99, 0.58), PAVING2, h=0.008),
        patch(rect(0.14, -0.3, 0.42, 0.3), PAVING),
        patch(rect(0.55, -0.05, 0.95, 0.4), LAWN2, h=0.01),
        patch(rect(0.45, -0.74, 0.98, -0.1), '#e9d3b0', h=0.006),
        disc(0.62, -0.42, 0.12, PAVING2, h=0.009),
        strip([(0.42, -0.2), (0.62, -0.28), (0.98, -0.22)], 0.04, PAVING2, h=0.009),
        # ---- the Palace, the clock tower, the terrace, the bridge
        P('wmParliament', -0.61, 0.24, reach=0.62),
        P('wmElizabethTower', -0.19, 0.4, reach=0.5),
        P('wmPavilions', -0.62, 0.535, length=0.6, reach=0.32),
        P('wmWestminsterBridge', 0, 0.785, rot=90, reach=0.28),
        P('wmBoudicca', 0.25, 0.43, rot=180, reach=0.14),
        P('wmStatesman', -0.62, -0.46),
        P('wmHorseGuard', 0.24, -0.62, rot=-90, seed=2),
        # ---- Whitehall: offices along the north, a sentry, a tube entrance, plane trees
        P('terrace', 0.62, -0.86, length=0.72, n=4, seed=5, style='stucco'),
        P('tubeEntrance', 0.3, 0.12, rot=-90),
        P('phoneBox', -0.38, -0.86, seed=2),
        P('pillarBox', -0.2, -0.3),
        P('bobby', 0.16, -0.12, seed=3),
        P('londonPlane', 0.7, 0.05, seed=1),
        P('londonPlane', 0.86, 0.3, seed=4),
        P('londonPlane', -0.92, -0.38, seed=2),
        P('londonPlane', -0.55, -0.92, seed=5),
        P('pigeons', -0.85, -0.82),
        # ---- Whitehall east of the street: the plain memorial, a sentry, people, another lamp
        P('wmCenotaph', 0.62, -0.42, rot=90, reach=0.14),
        P('guard', 0.38, -0.58, seed=3),
        P('umbrellaFolk', 0.84, -0.6, n=3, seed=4, reach=0.15),
        P('wmStatesman', 0.88, -0.2, rot=-90),
        K('lampPost', 0.45, -0.28, kind=2),
        P('pigeons', 0.5, -0.12),
        P('squirrel', 0.62, 0.06, seed=2),
        P('benchPeople', 0.72, 0.42, rot=180),
        K('lampPost', 0.2, 0.53, kind=0),
        K('lampPost', 0.6, 0.53, kind=0),
        K('lampPost', 0.95, 0.53, kind=0),
        K('lampPost', -0.15, -0.2, kind=1),
        # ---- on the road and the river
        P('bus', -0.035, 0, path=[[0, -0.9], [0, 0.95]], reach=1),
        P('cab', 0.05, 0, path=[[0, 0.22], [0, -0.92]], seed=2, reach=1),
        K('thamesBoat', -0.55, 0.8, kind='police', path=[[-0.35, 0.02], [0.3, -0.04]], reach=0.4),
        K('thamesBoat', 0.62, 0.68, rot=0, kind='cruiser', seed=3, reach=0.2),
        # ---- the little scene: the hour strikes, a hat blows off the bridge
        P('wmBigBenScene', 0, 0, reach=1),
    ]
    return Panel('WM', 'T', t, land=LAND,
                 keep=[sbox(-0.3, 0.28, -0.08, 0.52)],
                 style={'regent': dict(w=0.2)})


def face_b():
    from shapely.geometry import Polygon
    # The lake: long and uneven, narrow at the Blue Bridge, with Duck Island at its east end.
    lake = Polygon([(-0.86, 0.55), (-0.78, 0.44), (-0.6, 0.4), (-0.4, 0.43), (-0.2, 0.47), (-0.05, 0.46),
                    (0.12, 0.4), (0.35, 0.38), (0.6, 0.39), (0.8, 0.45), (0.88, 0.56), (0.82, 0.68),
                    (0.62, 0.75), (0.4, 0.7), (0.2, 0.66), (0.05, 0.67), (-0.12, 0.68), (-0.32, 0.72),
                    (-0.55, 0.71), (-0.75, 0.66)])
    island = Point(0.62, 0.56).buffer(0.07)
    pond = lake.difference(island)
    park = sbox(-0.98, 0.13, 0.98, 0.98).difference(lake)
    b = [
        # ---- the ground: Green Park to the north-east, St James's Park to the south, the palace gardens
        patch(rect(0.12, -0.98, 0.98, -0.15), LAWN, h=0.01),
        *pieces(park.intersection(sbox(-1, 0, -0.5, 1)), LAWN2),
        *pieces(park.intersection(sbox(-0.5, 0, 0.0, 1)), LAWN, cuts=()),
        *pieces(park.intersection(sbox(0.0, 0, 0.5, 1)), '#7bd46c', cuts=()),
        *pieces(park.intersection(sbox(0.5, 0, 1, 1)), LAWN2, cuts=()),
        disc(0.62, 0.56, 0.07, LAWN3, h=0.012),
        patch(rect(-0.98, -0.98, -0.12, -0.8), LAWN3, h=0.01),
        patch(rect(-0.96, -0.36, -0.1, -0.13), GRAVEL),
        strip([(0.15, -0.95), (0.55, -0.55), (0.95, -0.3)], 0.045, PATH, h=0.013),
        strip([(-0.97, 0.3), (-0.72, 0.34), (-0.5, 0.31), (-0.28, 0.37), (-0.05, 0.34), (0.15, 0.3),
               (0.4, 0.31), (0.65, 0.3), (0.97, 0.36)], 0.045, PATH, h=0.013),
        strip([(-0.97, 0.86), (-0.7, 0.8), (-0.45, 0.84), (-0.2, 0.8), (0.05, 0.84), (0.3, 0.8),
               (0.5, 0.85), (0.6, 0.86)], 0.045, PATH, h=0.013),
        disc(0.0, 0.92, 0.045, '#b594ff', h=0.014),
        disc(0.45, 0.93, 0.04, '#ff7f9a', h=0.014),
        disc(0.45, 0.93, 0.018, '#fff1d6', h=0.016),
        disc(-0.52, 0.0, 0.2, '#f2ead8', h=0.008),
        # ---- the palace, the memorial, the flags of the Mall
        P('wmPalace', -0.52, -0.61, reach=0.46),
        P('wmVictoriaMemorial', -0.52, 0.0, reach=0.2),
        P('wmMallFlags', 0.56, -0.17, length=0.74, n=6, seed=0, reach=0.4),
        P('wmMallFlags', 0.56, 0.17, length=0.74, n=6, seed=2, reach=0.4),
        P('wmPaddington', 0.04, -0.3, rot=-20),
        # ---- Green Park: the bandstand, deck chairs, trees of five kinds
        P('bandstand', 0.6, -0.6, reach=0.2),
        P('deckChairs', 0.35, -0.38, n=3, seed=2),
        P('deckChairs', 0.82, -0.82, rot=200, n=2, seed=5),
        P('chestnut', 0.24, -0.72, seed=1),
        P('planeTree', 0.9, -0.5, seed=2),
        P('cedar', 0.32, -0.9, seed=1),
        P('jogger', 0.4, -0.7, path=[[-0.2, -0.22], [0.2, 0.18], [0.5, 0.35]], seed=2, reach=0.6),
        # ---- the palace gardens behind
        P('planeTree', -0.88, -0.9, seed=4),
        P('blossomTree', -0.2, -0.88, seed=2),
        # ---- St James's Park: the lake, the Blue Bridge, the pelicans, Duck Island Cottage
        P('wmBlueBridge', 0, 0.56, rot=90, length=0.56, reach=0.3),
        P('wmPelicans', 0.36, 0.5, seed=1),
        P('wmDuckCottage', 0.72, 0.84, rot=180, reach=0.16),
        P('swans', -0.45, 0.58, n=2, seed=3),
        P('ducksAfloat', 0.2, 0.55, n=3, path=[[0, 0], [-0.1, 0.03], [-0.05, -0.05]]),
        P('willow', -0.8, 0.86, seed=1),
        P('willow', 0.95, 0.42, seed=3),
        P('poplar', -0.62, 0.22, seed=2),
        P('roseBed', -0.25, 0.9, seed=1),
        P('deckChairs', -0.55, 0.92, n=3, seed=7),
        P('flowerBed', -0.3, 0.21, w=0.2, d=0.06, color='#ff7fb0', seed=1),
        P('flowerBed', 0.42, 0.245, w=0.16, d=0.05, color='#ffd24d', seed=2),
        P('blossomTree', 0.08, 0.22, seed=3),
        P('chestnut', 0.25, 0.92, seed=2),
        P('cedar', -0.93, 0.42, seed=3),
        P('dogWalker', 0.0, 0.83, path=[[-0.3, 0], [0.3, -0.02]], seed=3, reach=0.5),
        K('lampPost', 0.12, -0.15, kind=1),
        K('lampPost', -0.12, 0.15, kind=1),
        # ---- the little scene: the guard changes, one bearskin slips
        P('wmGuardScene', 0, 0, reach=1),
    ]
    return Panel('WM', 'B', b, land=LAND, ponds=[pond],
                 keep=[Point(-0.52, 0.0).buffer(0.2), sbox(-0.96, -0.98, -0.1, -0.13)],
                 style={'mall': dict(color=RED_MALL, w=0.24), 'regent': dict(color=PATH, w=0.1)})


def face_l():
    l = [
        # ---- the ground: Broad Sanctuary before the Abbey, Dean's Yard, Victoria Tower Gardens
        patch(rect(-0.98, 0.0, -0.1, 0.56), PAVING),
        patch(rect(-0.7, 0.04, -0.3, 0.3), PAVING2, h=0.008),
        patch(rect(0.12, 0.05, 0.98, 0.5), LAWN, h=0.01),
        patch(rect(0.12, -0.98, 0.98, -0.72), LAWN3, h=0.01),
        patch(rect(-0.2, -0.98, -0.1, 0.0), PAVING2, h=0.008),
        patch(rect(0.12, -0.72, 0.98, 0.05), '#e9d3b0', h=0.006),
        strip([(0.14, -0.3), (0.3, -0.24), (0.46, -0.27)], 0.04, PAVING2, h=0.009),
        strip([(0.12, 0.28), (0.98, 0.28)], 0.05, PATH, h=0.013),
        # ---- the Abbey and its buildings
        P('wmAbbey', -0.5, -0.4, reach=0.66),
        P('wmCloister', -0.86, -0.17, size=0.26, reach=0.2),
        P('wmChapterHouse', -0.87, -0.63, reach=0.14),
        P('wmStMargaret', 0.32, -0.42, reach=0.2),
        P('wmJewelTower', -0.83, 0.4, reach=0.17),
        # ---- Victoria Tower Gardens and the river
        P('wmBuxtonFountain', 0.48, 0.24, reach=0.14),
        P('playground', 0.8, 0.17, seed=2, reach=0.2),
        P('deckChairs', 0.3, 0.4, n=3, seed=4),
        P('londonPlane', 0.18, 0.15, seed=6),
        P('londonPlane', 0.92, 0.42, seed=3),
        P('chestnut', 0.92, -0.46, seed=3),
        # ---- Dean's Yard: the green in its railings, a souvenir cart, a parked cab, another lamp
        P('wmDeansYard', 0.66, -0.13, w=0.42, d=0.2, reach=0.26),
        P('wmSouvenirCart', 0.26, -0.12, rot=-90),
        P('cab', 0.19, -0.6, rot=0, seed=6),
        K('lampPost', 0.46, -0.36, kind=1),
        P('pigeons', 0.4, 0.1),
        P('terrace', 0.6, -0.88, length=0.7, n=4, seed=8, style='georgian'),
        P('wmLambethBridge', 0, 0.79, rot=90, reach=0.28),
        K('lampPost', 0.2, 0.53, kind=2),
        K('lampPost', -0.25, 0.53, kind=0),
        K('lampPost', 0.6, 0.53, kind=2),
        P('bobby', 0.3, 0.02, seed=1),
        K('thamesBoat', -0.5, 0.82, kind='barge', path=[[0.22, 0.0], [-0.38, 0.04]], seed=2, reach=0.5),
        K('thamesBoat', 0.55, 0.8, kind='rowers', path=[[-0.24, 0.04], [0.4, -0.02]], seed=1, reach=0.5),
        P('bus', 0.04, 0, rot=0, path=[[0, -0.92], [0, 0.95]], seed=4, color='#d9262c', reach=1),
        # ---- the little scene: a wedding at the west door
        P('wmWeddingScene', 0, 0, reach=1),
    ]
    return Panel('WM', 'L', l, land=LAND,
                 keep=[sbox(-0.78, -0.9, -0.22, -0.02)],
                 style={'lambeth': dict(w=0.2)})


def panels():
    return [face_t(), face_b(), face_l()]
