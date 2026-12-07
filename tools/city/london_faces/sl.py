# -*- coding: utf-8 -*-
"""
South of the River, faces T (Kew Gardens), L (Hampton Court) and R (Crystal Palace). Props in
src/three/props/london/south.js (kinds sl*); the brief is docs/london-workers.md, "sl".

Panel coordinates: centre (0, 0), x east, z south, each way -1..1. `circular` runs along
z = -0.64 of all three faces (0.18 wide), and on T `lambeth` comes down x = 0 from the north edge
to meet it. Everything of the gardens stands south of it; north of it is a strip 0.27 deep.
The positions the little scenes need are repeated in south.js (KEW, HC, CP).
"""
import math

from shapely.geometry import LineString, Point, Polygon, box as sbox
from engine import P, Panel, blob, disc, fillet, patch, rect, strip

LAWN = '#6fcf6a'
LAWN2 = '#86d873'
LAWN3 = '#58bf5c'
MEADOW = '#a6dc6c'
STRIPE = '#7cd673'
PATH = '#efdcb4'
GRAVEL = '#ece0c6'
PAVING = '#e6d8bb'
PAVING2 = '#f1e6cf'
SOIL = '#a8774e'
AVENUE = '#b9b1c9'

FACES = {
    'T': dict(name='Kew Gardens', ground=LAWN, edge='#b9aa8f',
              blurb="The Palm House was built in 1848 like an upturned ship's hull, by a boat builder's methods. Kew's seed bank keeps seeds of a sixth of the world's wild plants."),
    'L': dict(name='Hampton Court', ground=LAWN, edge='#b9aa8f',
              blurb="Henry VIII took Hampton Court from Cardinal Wolsey. Its hedge maze, planted around 1700, is the oldest in Britain, and its Great Vine, planted in 1768, still gives grapes."),
    'R': dict(name='Crystal Palace', ground=LAWN, edge='#b9aa8f',
              blurb="The glass palace of the Great Exhibition was moved here in 1854 and burned down in 1936. Its dinosaurs, made before anyone knew what dinosaurs looked like, are still by the lake."),
}

# Where the props the scenes play round stand (repeated in south.js).
KEW_POND = (-0.15, 0.5, 0.42, 0.2)        # centre x, z and half-sizes of the Palm House pond
HC_PALACE = (-0.34, -0.12)
HC_MAZE = (-0.34, 0.64)
CP_LAKE = (0.0, 0.45, 0.62, 0.31)
CP_ISLAND = (-0.12, 0.45)


def oval(cx, cz, rx, rz, n=28):
    return Polygon([(cx + rx * math.cos(a / n * math.tau), cz + rz * math.sin(a / n * math.tau)) for a in range(n)])


def stripes(x0, z0, x1, z1, n, a, b, h=0.009):
    """Mowing stripes: n bands along X, in two greens."""
    out = []
    w = (x1 - x0) / n
    for i in range(n):
        out.append(patch(rect(round(x0 + i * w, 3), z0, round(x0 + (i + 1) * w, 3), z1), a if i % 2 else b, h=h))
    return out


def _no_holes(shape):
    """Splits polygons with holes into pieces without (a patch is one outline)."""
    out = []
    todo = list(getattr(shape, 'geoms', [shape]))
    while todo:
        g = todo.pop()
        if g.is_empty or g.geom_type != 'Polygon' or g.area < 1e-4:
            continue
        if not g.interiors:
            out.append(g)
            continue
        hx = Polygon(g.interiors[0]).centroid.x
        x0, z0, x1, z1 = g.bounds
        for half in (sbox(x0 - 1, z0 - 1, hx, z1 + 1), sbox(hx, z0 - 1, x1 + 1, z1 + 1)):
            todo.extend(getattr(g.intersection(half), 'geoms', [g.intersection(half)]))
    return out


def dry(objs, water):
    """Ground patches are drawn over everything, the face's own water too: cut them out of it."""
    wet = water.buffer(0.012)
    out = []
    for o in objs:
        a = o.get('args', {})
        if o['kind'] != 'patch' or not Polygon(a['points']).intersects(wet):
            out.append(o)
            continue
        for piece in _no_holes(Polygon(a['points']).buffer(0).difference(wet)):
            pts = [(round(x, 3), round(z, 3)) for x, z in piece.simplify(0.002).exterior.coords[:-1]]
            if len(pts) >= 3:
                out.append(patch(pts, a['color'], h=a.get('h'), y=a.get('y')))
    return out


# ------------------------------------------------------------------ T: Kew Gardens

def face_t():
    cx, cz, rx, rz = KEW_POND
    pond = Polygon(blob(cx, cz, rx, rz, n=18, wobble=0.1, seed=3))
    walk = [(-0.9, -0.12), (-0.78, 0.26), (-0.88, 0.58), (-0.62, 0.88)]
    t = [
        # ---- the ground: Kew Green to the north, lawns of three greens, a meadow, gravel walks
        patch(rect(-0.98, -0.98, 0.98, -0.74), LAWN2, h=0.006),
        strip([(-0.98, -0.77), (0.98, -0.77)], 0.05, PAVING2, h=0.008),
        patch(rect(-0.98, -0.53, 0.98, 0.98), LAWN, h=0.006),
        patch(blob(0.68, -0.14, 0.32, 0.36, n=16, wobble=0.08, seed=2), LAWN3, h=0.008),
        patch(blob(-0.74, 0.42, 0.26, 0.5, n=16, wobble=0.12, seed=5), MEADOW, h=0.008),
        patch(blob(0.6, 0.78, 0.38, 0.2, n=14, wobble=0.1, seed=7), LAWN2, h=0.008),
        # the terrace in front of the Palm House and round it
        patch(rect(-0.66, -0.47, 0.46, 0.22), GRAVEL, h=0.009),
        # walks: the broad walk from the gate, the Pagoda Vista, round the pond
        strip([(0.0, -0.53), (0.0, -0.46)], 0.14, PATH, h=0.011),
        strip([(0.44, 0.12), (0.62, 0.36), (0.7, 0.5)], 0.08, PATH, h=0.011),
        strip([(0.46, -0.3), (0.98, -0.3)], 0.045, PATH, h=0.011),
        strip([(0.46, -0.08), (0.98, -0.08)], 0.045, PATH, h=0.011),
        strip([(0.46, 0.14), (0.9, 0.14)], 0.045, PATH, h=0.011),
        strip([(-0.66, 0.24), (-0.66, 0.6), (-0.4, 0.76), (0.1, 0.76), (0.4, 0.62), (0.62, 0.62)], 0.05, PATH, h=0.011),
        strip([(-0.98, -0.3), (-0.66, -0.3)], 0.05, PATH, h=0.011),
        strip([(0.1, 0.76), (0.2, 0.98)], 0.05, PATH, h=0.011),
        disc(0.72, 0.5, 0.2, GRAVEL, h=0.012),
        # ---- the Palm House, its beasts, the pond and its lilies
        P('slPalmHouse', -0.1, -0.15, reach=0.56),
        P('slQueensBeasts', -0.36, 0.17, n=3, length=0.3, seed=1, reach=0.16),
        P('slQueensBeasts', 0.16, 0.17, n=3, length=0.3, seed=4, reach=0.16),
        P('slLilyPads', -0.36, 0.42, n=5, spread=0.07, seed=2, reach=0.16),
        P('slLilyPads', -0.5, 0.5, n=3, spread=0.04, seed=5, reach=0.12),
        P('reedBank', -0.5, 0.64, rot=-30, length=0.18, seed=3),
        # ---- the Great Pagoda at the end of its vista
        P('slPagoda', 0.72, 0.5, reach=0.22),
        # ---- the borders, each its own planting
        P('slBorder', 0.72, -0.19, length=0.44, seed=1, reach=0.24),
        P('slBorder', 0.72, 0.03, length=0.44, seed=2, reach=0.24),
        P('slBorder', 0.72, -0.4, rot=0, length=0.44, seed=3, reach=0.24),
        P('slBorder', 0.66, 0.26, rot=-50, length=0.2, seed=4, reach=0.12),
        # ---- the treetop walkway among the trees of the arboretum
        P('slTreetopWalkway', 0, 0, path=walk, h=0.26, seed=2, reach=1),
        P('cedar', -0.62, 0.1, seed=4),
        P('chestnut', -0.58, 0.56, seed=2),
        P('planeTree', -0.92, 0.88, seed=3),
        P('poplar', -0.95, 0.3, seed=2),
        P('flowerBed', -0.42, 0.9, w=0.2, d=0.06, color='#c86fff', seed=3),
        P('cypress', 0.95, 0.82, seed=1),
        P('chestnut', 0.92, 0.42, seed=5),
        # ---- Kew Green, the gate and the garden wall
        P('terrace', -0.56, -0.88, length=0.78, n=4, seed=3, style='georgian'),
        P('terrace', 0.56, -0.88, length=0.78, n=4, seed=9, style='stucco'),
        P('slKewGate', 0.0, -0.5, rot=180, reach=0.32),
        P('hedge', -0.64, -0.51, length=0.62, seed=2, reach=0.32),
        P('hedge', 0.62, -0.51, length=0.66, seed=5, reach=0.34),
        P('lampPost', -0.15, -0.76, kind=2),
        P('lampPost', 0.16, -0.76, kind=2),
        P('pillarBox', -0.9, -0.76),
        # ---- people and creatures of the garden
        P('peacock', 0.6, 0.9, rot=-30),
        P('benchPeople', 0.1, 0.86, rot=0, seed=2),
        P('squirrel', -0.5, -0.06, seed=4),
        P('deckChairs', 0.34, 0.9, rot=200, n=2, seed=5),
        P('bus', 0.3, -0.6, path=[[-1.4, 0], [0.7, 0]], seed=12, reach=1),
        # ---- the little scene: the giant waterlily
        P('slKewScene', 0, 0, reach=1),
    ]
    return Panel('SL', 'T', dry(t, pond), land=LAWN, ponds=[pond],
                 keep=[sbox(-0.66, -0.47, 0.46, 0.22)],
                 style={'circular': dict(w=0.18), 'lambeth': dict(w=0.2)})


# ------------------------------------------------------------------ L: Hampton Court

def face_l():
    px, pz = HC_PALACE
    mx, mz = HC_MAZE
    moat = Polygon(rect(px - 0.46, 0.17, px + 0.42, 0.29)).buffer(0.02, join_style='round')
    fx, fz = 0.53, 0.24
    yews = []
    for i in range(9):
        a = math.pi * (0.06 + 0.88 * i / 8)
        yews.append(P('slYew', round(fx + math.cos(a) * 0.36, 3), round(fz + math.sin(a) * 0.3, 3), seed=i + 1))
    l = [
        # ---- the ground: Bushy Park, the gravel of the approaches, striped lawns, the knot garden
        patch(rect(-0.98, -0.98, 0.98, -0.74), MEADOW, h=0.006),
        patch(rect(-0.98, -0.53, 0.98, 0.98), LAWN, h=0.006),
        patch(rect(-0.8, -0.53, 0.1, 0.16), GRAVEL, h=0.008),
        patch(rect(0.0, -0.53, 0.98, -0.16), GRAVEL, h=0.008),
        *stripes(0.12, -0.1, 0.96, 0.62, 8, STRIPE, LAWN3),
        strip([(px, 0.3), (px, 0.4)], 0.1, GRAVEL, h=0.011),
        strip([(0.12, -0.12), (0.96, -0.12)], 0.06, GRAVEL, h=0.012),
        strip([(fx, fz), (fx, 0.7)], 0.06, GRAVEL, h=0.012),
        strip([(fx, fz), (0.94, 0.62)], 0.05, GRAVEL, h=0.012),
        strip([(fx, fz), (0.18, 0.56)], 0.05, GRAVEL, h=0.012),
        strip([(0.18, 0.7), (0.98, 0.7)], 0.05, GRAVEL, h=0.012),
        disc(fx, fz, 0.13, GRAVEL, h=0.013),
        patch(rect(0.14, 0.73, 0.98, 0.98), LAWN2, h=0.008),
        patch(rect(-0.84, 0.36, 0.2, 0.98), LAWN3, h=0.008),
        # ---- the palace, its baroque front, the maze
        P('slTudorPalace', px, pz, reach=0.6),
        P('slWrenFront', 0.52, -0.3, length=0.86, reach=0.46),
        P('slHedgeMaze', mx, mz, reach=0.46),
        # ---- the Great Fountain Garden: the fountain and its half-ring of giant yews
        P('slFountain', fx, fz, r=0.08, reach=0.1),
        *yews,
        P('flowerBed', 0.32, -0.05, w=0.24, d=0.06, color='#ff6f8f', seed=2),
        P('flowerBed', 0.76, -0.05, w=0.24, d=0.06, color='#ffcb47', seed=4),
        # ---- the Great Vine in its glasshouse
        P('slGreatVine', 0.56, 0.84, length=0.5, reach=0.3),
        # ---- Bushy Park across the road: the chestnut avenue, a kite
        P('chestnut', -0.86, -0.86, seed=1),
        P('chestnut', -0.5, -0.88, seed=3),
        P('chestnut', 0.12, -0.86, seed=4),
        P('chestnut', 0.52, -0.88, seed=6),
        P('chestnut', 0.88, -0.86, seed=2),
        P('kiteFlyer', -0.18, -0.86, seed=3),
        P('dogWalker', 0.3, -0.84, seed=2),
        P('cab', -0.3, -0.6, path=[[1.3, 0], [-0.7, 0]], seed=4, reach=1),
        # ---- by the water and the lawns
        P('ducksAfloat', -0.72, 0.23, n=3, path=[[0, 0], [0.26, 0.0]], reach=0.32),
        P('deckChairs', 0.86, 0.32, rot=200, n=3, seed=2),
        P('lampPost', 0.2, 0.36, kind=2),
        P('lampPost', 0.0, -0.5, kind=2),
        P('squirrel', 0.24, 0.62, seed=5),
        # ---- the little scene: the king and his crown
        P('slMazeScene', 0, 0, reach=1),
    ]
    return Panel('SL', 'L', dry(l, moat), land=LAWN, ponds=[moat],
                 keep=[sbox(-0.9, -0.53, 0.98, 0.98)],
                 style={'circular': dict(w=0.18)})


# ------------------------------------------------------------------ R: Crystal Palace

def face_r():
    cx, cz, rx, rz = CP_LAKE
    lake = Polygon(blob(cx, cz, rx, rz, n=20, wobble=0.08, seed=4))
    r = [
        # ---- the ground: the hill to the north, the terrace's gravel, the park's lawns
        patch(rect(-0.98, -0.98, 0.98, -0.74), LAWN3, h=0.006),
        patch(rect(-0.98, -0.53, 0.98, 0.98), LAWN, h=0.006),
        patch(rect(-0.98, -0.53, 0.98, -0.16), GRAVEL, h=0.008),
        patch(blob(0.68, 0.0, 0.34, 0.16, n=14, wobble=0.1, seed=3), LAWN2, h=0.009),
        patch(blob(-0.5, 0.86, 0.5, 0.14, n=14, wobble=0.1, seed=6), MEADOW, h=0.009),
        patch(blob(0.75, 0.86, 0.26, 0.14, n=12, wobble=0.1, seed=8), LAWN3, h=0.009),
        strip([(0.0, -0.18), (0.0, 0.12)], 0.12, PATH, h=0.011),
        strip([(-0.98, -0.02), (-0.5, -0.02)], 0.05, PATH, h=0.011),
        strip([(-0.6, 0.2), (-0.4, 0.07), (0.0, 0.07), (0.3, 0.06), (0.7, 0.1), (0.8, 0.26)], 0.05, PATH, h=0.011),
        strip([(-0.6, 0.2), (-0.82, 0.4), (-0.8, 0.7), (-0.72, 0.8)], 0.05, PATH, h=0.011),
        strip([(0.62, 0.84), (0.82, 0.7)], 0.05, PATH, h=0.011),
        strip([(0.3, 0.06), (0.52, -0.16)], 0.05, PATH, h=0.011),
        disc(0.5, -0.01, 0.08, GRAVEL, h=0.012),
        # ---- the terrace and the ghost of the palace, the mast on the hill
        P('slPalaceTerrace', 0, -0.33, length=1.9, reach=1),
        P('slMast', 0.72, -0.86, reach=0.16),
        # ---- the lake and its monsters
        P('slDinoIsland', CP_ISLAND[0], CP_ISLAND[1], reach=0.32),
        P('slPlesiosaurs', -0.53, 0.43, rot=40, s=0.8, seed=1, reach=0.12),
        P('slGiantDeer', -0.5, 0.9, rot=-20, seed=1),
        P('slIguanodon', 0.4, 0.92, rot=180, seed=2, reach=0.3),
        # ---- the round maze, trees, the park's people
        P('slRoundMaze', -0.74, -0.02, r=0.2, seed=2, reach=0.22),
        P('cedar', -0.36, -0.06, seed=3),
        P('chestnut', 0.86, -0.06, seed=4),
        P('planeTree', -0.9, 0.86, seed=2),
        P('blossomTree', -0.93, 0.6, seed=2),
        P('flowerBed', 0.86, 0.86, w=0.18, d=0.06, rot=-20, color='#ff8f6f', seed=5),
        P('poplar', -0.36, -0.86, seed=3),
        P('londonPlane', -0.86, -0.86, seed=8),
        P('londonPlane', 0.3, -0.86, seed=5),
        P('benchPeople', 0.3, 0.0, rot=0, seed=4),
        P('balloonSeller', -0.28, 0.12, seed=2),
        P('squirrel', 0.72, -0.12, seed=6),
        P('urbanFox', -0.22, 0.92, seed=2),
        P('bus', -0.4, -0.6, path=[[-0.6, 0], [1.4, 0]], seed=21, reach=1),
        # ---- the little scene: the dinosaurs wake at dusk
        P('slDinoScene', 0, 0, reach=1),
    ]
    return Panel('SL', 'R', dry(r, lake), land=LAWN, ponds=[lake],
                 keep=[sbox(-0.98, -0.53, 0.98, 0.98)],
                 style={'circular': dict(w=0.18)})


def panels():
    return [face_t(), face_l(), face_r()]
