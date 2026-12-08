# -*- coding: utf-8 -*-
"""
Flat Paris, planned as one city and then cut into the five crosses.

    python tools/city/build.py             writes levels/paris-*.scene.json and levels/paris-squares.json
    python tools/city/build.py --preview   also draws captures/city-plan.png
    python tools/city/build.py --only H    writes one level only (H, E, W, S, N) or `squares`

Why a script: the levels are authored unfolded, each in its own "net" coordinates, and a river
drawn face by face never quite meets its neighbour. Here the water and the roads are drawn once,
in city coordinates, and every face is given the part that lies on it, so that whatever crosses
from one level into the next lines up by construction.

City coordinates: one unit is one tile; the face in cell (i, j) is the square of side 2 centred on
(2i, 2j); x runs east, z south. A level's cross sits with its T face on the level's slot.

What stands on a face is written below, face by face, in the face's own coordinates (its centre
is 0, 0). Much of it is taken from the scenes the levels had before the re-plan (tools/city/old),
moved to its new place.

Needs shapely (and matplotlib for --preview).
"""
import copy
import importlib
import json
import math
import os
import sys
import traceback

from shapely.geometry import LineString, Point, Polygon, box as sbox
from shapely.ops import unary_union
from engine import card_for  # noqa: E402  (tools/city/cards.json)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))

LEVELS = {
    'H': dict(file='paris-cube.scene.json', slot=(0, 0)),
    'E': dict(file='paris-east.scene.json', slot=(2, 1)),
    'W': dict(file='paris-west.scene.json', slot=(-2, -1)),
    'S': dict(file='paris-south.scene.json', slot=(-1, 3)),
    'N': dict(file='paris-north.scene.json', slot=(1, -3)),
}
AT = {'T': (0, 0), 'F': (0, 1), 'D': (0, 2), 'B': (0, -1), 'L': (-1, 0), 'R': (1, 0)}
OLD = {k: json.load(open(os.path.join(HERE, 'old', v['file']), encoding='utf-8')) for k, v in LEVELS.items()}
POINTY = ('land', 'patch', 'strip', 'grove')

AVENUE = '#b9b1c9'
SAND = '#f1e3c2'
KERB = '#f6ecd9'
PAVING = '#f6ecd8'
SQUARE_GROUND = '#efe4cf'
SQUARE_EDGE = '#b9aa8f'


# ------------------------------------------------------------------ objects

def P(kind, x=0.0, z=0.0, rot=0, s=None, y=None, reach=None, **args):
    o = {'kind': kind, 'x': x, 'z': z, 'rotation': rot}
    if s is not None:
        o['scale'] = s
    if y is not None:
        o['y'] = y
    if args:
        o['args'] = args
    if reach is not None:
        o['reach'] = reach
    return o


def strip(points, w, color, y=None, h=None):
    args = dict(points=[list(p) for p in points], width=w, color=color)
    if h is not None:
        args['h'] = h
    return P('strip', y=y, **args)


def patch(points, color, h=None, y=None):
    args = dict(points=[list(p) for p in points], color=color)
    if h is not None:
        args['h'] = h
    if y is not None:
        args['y'] = y
    return P('patch', **args)


def rect(x0, z0, x1, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def disc(x, z, r, color, h=None, y=None):
    args = dict(r=r, color=color)
    if h is not None:
        args['h'] = h
    if y is not None:
        args['y'] = y
    return P('disc', x, z, **args)


def grove(points, kind='round', y=None):
    o = P('grove', y=y, points=[list(p) for p in points])
    o['args']['kind'] = kind
    return o


def row(x, z, rot=0, length=1.2, n=4, seed=1, **more):
    """A terrace of houses along its own X, fronts to its +z (rot 90 turns the fronts east)."""
    return P('houseRow', x, z, rot, length=length, n=n, seed=seed, **more)


def pos(o):
    pts = (o.get('args') or {}).get('points')
    if pts and o['kind'] in POINTY:
        return (o['x'] + sum(p[0] for p in pts) / len(pts), o['z'] + sum(p[1] for p in pts) / len(pts))
    return (o['x'], o['z'])


class Block:
    """What stands on one face, in the face's own coordinates."""

    def __init__(self, objs, meta=None):
        self.objs = objs
        self.meta = meta or {}

    def find(self, kind=None, near=None, tol=0.16, where=None):
        out = []
        for o in self.objs:
            if kind and o['kind'] != kind:
                continue
            if near is not None:
                px, pz = pos(o)
                if math.hypot(px - near[0], pz - near[1]) > tol:
                    continue
            if where and not where(o):
                continue
            out.append(o)
        return out

    def drop(self, kind=None, near=None, tol=0.16, where=None):
        gone = self.find(kind, near, tol, where)
        if not gone:
            raise SystemExit(f'drop: nothing matches {kind} {near}')
        self.objs = [o for o in self.objs if not any(o is g for g in gone)]
        return self

    def move(self, kind, near=None, to=None, rot=None, s=None, y=None, **args):
        hits = self.find(kind, near)
        if len(hits) != 1:
            raise SystemExit(f'move: {len(hits)} matches for {kind} {near}')
        o = hits[0]
        if to is not None:
            o['x'], o['z'] = to
        if rot is not None:
            o['rotation'] = rot
        if s is not None:
            o['scale'] = s
        if y is not None:
            o['y'] = y
        if args:
            o.setdefault('args', {}).update(args)
        return self

    def add(self, *objs):
        self.objs.extend(objs)
        return self

    def rot(self, k):
        """Quarter turns clockwise as seen from above (east goes to south)."""
        for _ in range(k % 4):
            for o in self.objs:
                o['x'], o['z'] = -o['z'], o['x']
                a = o.get('args') or {}
                if 'points' in a and o['kind'] in POINTY:
                    a['points'] = [[-p[1], p[0]] + list(p[2:]) for p in a['points']]
                else:
                    o['rotation'] = (o.get('rotation', 0) - 90) % 360
        return self

    def shift(self, dx, dz):
        for o in self.objs:
            o['x'] += dx
            o['z'] += dz
        return self


def old(level, face):
    """The objects one face of an earlier scene carried, moved to face coordinates."""
    data = OLD[level]
    cx, cz = AT[face][0] * 2, AT[face][1] * 2
    objs = []
    for src in data['scene']:
        px, pz = pos(src)
        home = min(AT, key=lambda f: max(abs(px - AT[f][0] * 2), abs(pz - AT[f][1] * 2)))
        if home != face:
            continue
        o = copy.deepcopy(src)
        a = o.get('args') or {}
        if 'points' in a and o['kind'] in POINTY:
            a['points'] = [[p[0] + o['x'] - cx, p[1] + o['z'] - cz] + list(p[2:]) for p in a['points']]
            o['x'] = 0
            o['z'] = 0
        else:
            o['x'] -= cx
            o['z'] -= cz
        objs.append(o)
    return Block(objs, copy.deepcopy(data['faces'][face]))


def axis_strip(o):
    """True for a strip that runs straight north-south or east-west through the face centre."""
    pts = o['args']['points']
    return o['kind'] == 'strip' and len(pts) == 2 and (pts[0][0] == pts[1][0] or pts[0][1] == pts[1][1])


# ------------------------------------------------------------------ the water of the whole city

def fillet(points, r, steps=6):
    """The polyline with every corner replaced by an arc of radius r."""
    out = [points[0]]
    for i in range(1, len(points) - 1):
        ax, az = points[i - 1]
        bx, bz = points[i]
        cx, cz = points[i + 1]
        la = math.hypot(ax - bx, az - bz)
        lc = math.hypot(cx - bx, cz - bz)
        ua = ((ax - bx) / la, (az - bz) / la)
        uc = ((cx - bx) / lc, (cz - bz) / lc)
        cut = min(r, la / 2, lc / 2)
        p0 = (bx + ua[0] * cut, bz + ua[1] * cut)
        p1 = (bx + uc[0] * cut, bz + uc[1] * cut)
        for k in range(steps + 1):
            t = k / steps
            # a quadratic curve through the corner: close enough to an arc at this size
            out.append(((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * bx + t * t * p1[0],
                        (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * bz + t * t * p1[1]))
    out.append(points[-1])
    return out


def band(points, hw, r=0.3, cap='flat'):
    return LineString(fillet(points, r) if len(points) > 2 else points).buffer(hw, cap_style=cap, join_style='round', quad_segs=5)


def soften(geom, r):
    """Rounds the corners that stick out."""
    return geom.buffer(-r, join_style='round', quad_segs=5).buffer(r, join_style='round', quad_segs=5)


RIVER = 0.79  # the Seine's centre line runs this far from the centre of the faces it passes
SEINE = band([(7.6, 2 + RIVER), (2 + RIVER, 2 + RIVER), (2 + RIVER, RIVER), (-3.02, RIVER)], 0.21, r=0.36)
# Round the Île de la Cité: up the east side of the Notre-Dame face, along its north, down its west.
RING = band([(2.83, 0.9), (2.83, -0.62), (1.17, -0.62), (1.17, 0.9)], 0.17, r=0.2)
# Past the tower the river opens into a basin with the long Île aux Cygnes in it, and leaves the city.
BASIN = soften(Polygon([(-2.6, 0.58), (-3.0, 0.58), (-3.45, 0.02), (-3.9, -0.2), (-5.5, -0.18), (-5.5, 1.5), (-2.6, 1.5)]), 0.1)
CYGNES_ISLE = soften(Polygon([(-4.82, 0.4), (-4.62, 0.26), (-3.6, 0.26), (-3.42, 0.4), (-3.6, 0.54), (-4.62, 0.54)]), 0.03)
# The canal: a basin at La Villette, down its own face, under the Bastille in a tunnel (only a
# stub shows at either end of that face), and into the river beside Notre-Dame.
CANAL = unary_union([
    band([(1.28, -5.3), (2.72, -5.3)], 0.15, cap='round'),
    band([(2, -5.3), (2, -2.74)], 0.18),
    band([(2, -1.26), (2, -0.6)], 0.18),
])
WATER = unary_union([SEINE, RING, BASIN, CANAL]).difference(CYGNES_ISLE)

# name, centre line, width, colour. A face may restyle or refuse a road (see Face.style).
ROADS = [
    ('axe', [(-7, -2), (4, -2)], 0.24, AVENUE),            # La Défense, the Arc, Concorde, the Bastille
    ('kleber', [(-4, -3.42), (-4, 2)], 0.2, AVENUE),       # the Bois, the Arc, over the island, the balloon park
    ('champ', [(-2, -2), (-2, 10)], 0.2, AVENUE),          # couture, the tower, the Invalides, down to the flea market
    ('germain', [(-4, 2), (1.8, 2)], 0.2, AVENUE),         # the left-bank boulevard
    ('michel', [(2, 2), (2, 4)], 0.2, AVENUE),
    ('italie', [(0.6, 4), (4, 4)], 0.2, AVENUE),
    ('daumesnil', [(4, -2), (4, 5.1)], 0.2, AVENUE),       # République, Pompidou, Bercy, the garden, the castle
    ('opera-n', [(0, -4.7), (0, -5.14)], 0.2, AVENUE),
    ('opera-s', [(0, -4), (0, -2)], 0.2, AVENUE),
    ('opera-e', [(0, -4), (1.5, -4)], 0.2, AVENUE),
    ('observatoire', [(-2, 6), (-0.6, 6)], 0.18, AVENUE),
    ('meridian', [(0, -6.95), (0, 6.95)], 0.045, '#ffcb47'),  # the Paris meridian, a brass line from the hill to the observatory
]


# ------------------------------------------------------------------ faces

class Face:
    def __init__(self, level, face, block, water=False, land=None, own_land=False, keep=(), keep_line=(), style=None,
                 name=None, blurb=None, ground=None, edge=None, image=None, cell=None):
        self.level = level
        self.face = face
        self.block = block
        self.water = water          # the land is cut from the city's water
        self.land = land            # its colour, or a function of the piece (in face coordinates)
        self.own_land = own_land    # a water face that keeps land of its own (a lake)
        self.keep = list(keep)      # shapes, in face coordinates, that no road is drawn on
        self.keep_line = list(keep_line)  # the same for the meridian
        self.style = style or {}    # road name -> dict(color=, w=) or None to leave the road out
        m = block.meta
        self.name = name or m.get('name')
        self.blurb = blurb or m.get('blurb', '')
        self.ground = 'water' if water else (ground or m.get('ground'))
        self.edge = edge or m.get('edge')
        self.image = image if image is not None else m.get('image', '')
        if cell is None:
            sx, sz = LEVELS[level]['slot']
            cell = (sx + AT[face][0], sz + AT[face][1])
        self.cell = cell
        self.centre = (cell[0] * 2, cell[1] * 2)


def louvre():
    b = old('H', 'T').drop('land').drop('strip')
    b.add(strip([(-0.9, 0.44), (0.95, 0.44)], 0.1, '#d8c9aa'))
    b.move('stoneBridge', to=(0.45, 0.8))
    b.move('boat', to=(-0.3, 0.8))
    return Face('H', 'T', b, water=True, land='#f3e4c6')


def notre_dame():
    b = old('H', 'R').drop('land')
    b.move('stoneBridge', near=(-0.28, -0.56), to=(-0.28, -0.62), length=0.46)
    b.move('stoneBridge', near=(0.32, 0.66), to=(0.3, 0.8), length=0.6)
    b.move('planeTree', to=(0.5, 0.38))
    b.move('streetLamp', to=(-0.36, -0.9))
    b.move('bookstalls', to=(0.46, -0.9))
    b.move('blossomTree', to=(-0.74, -0.9))
    b.move('boat', near=(-0.68, 0.72), to=(-0.5, 0.8), rot=180)
    b.add(P('lockGate', 0, -0.9, width=0.34))
    # the little scene stands on the cathedral's own spot: its bell hangs between the towers
    b.add(P('bellRinger', 0, 0.03))
    island = lambda piece: '#f5e8ca' if piece.distance(Point(0, 0)) < 0.7 and piece.centroid.y > -0.6 else '#ead9b5'
    return Face('H', 'R', b, water=True, land=island)


def eiffel():
    b = old('H', 'F').drop('land').drop('strip')
    b.drop('patch', near=(0.28, -0.79)).drop('patch', near=(0, 0.67)).drop('patch', near=(0, 0.935))
    b.add(patch(rect(-1, -0.92, 1, -0.8), '#46bd39', h=0.004), patch(rect(-1, -0.7, 1, -0.6), '#46bd39', h=0.004))
    b.move('carousel', to=(0.68, 0.3))
    b.move('blossomTree', near=(-0.62, 0.46), to=(-0.68, 0.28))
    b.move('blossomTree', near=(-0.8, 0.78), to=(-0.84, -0.38))
    b.move('boat', to=(-0.5, 0.8), rot=180, s=0.9)
    b.add(P('stoneBridge', 0, 0.8, 90, length=0.6))
    return Face('H', 'L', b, water=True, land='#63d44b', style={'champ': dict(color='#f6e3b4', w=0.16)})


def concorde():
    objs = [
        disc(0, 0, 0.8, PAVING, h=0.004, y=0.006),
        disc(0, 0, 0.3, '#e7d8ba', h=0.004, y=0.01),
        P('obelisk', 0, 0, s=2.4, y=0.014),
        P('fountain', 0, -0.47, s=0.85, y=0.01),
        P('fountain', 0, 0.47, s=0.85, y=0.01),
        P('traffic', 0, 0, y=0.01, r=0.66, n=5),
        P('ferrisWheel', 0.58, -0.68, 20),
        row(-0.46, -0.86, 0, length=0.98, n=4, seed=11, quirks=['flags', 'smoke']),
        grove([(-0.82, 0.8), (0.82, 0.82, 1.1), (-0.84, 0.5, 0.9), (0.86, 0.5)]),
        # the fourteenth of July: the jets come over corner to corner
        P('flypast', 0, 0, 30),
    ]
    for sx in (-1, 1):
        for sz in (-1, 1):
            objs.append(P('streetLamp', sx * 0.6, sz * 0.6))
    return Face('H', 'B', Block(objs), name='Place de la Concorde',
                blurb='The obelisk is 3,300 years old, a gift from Egypt. Its shadow tells the time on the paving.',
                ground='#efe4cf', edge='#b9aa8f', image='assets/cards/concorde.jpg')


def breakfast():
    m = old('H', 'D').meta
    cloth = 1.44
    objs = [
        P('gingham', 0, 0, 0, y=0.008, size=cloth),
        P('coffeeCup', -0.2, -0.15, 20, s=0.92, y=0.016),
        P('croissant', 0.34, 0.37, -25, s=0.78, y=0.016),
        P('baguette', 0.4, -0.46, -35, s=0.74, y=0.016),
        P('sparrow', -0.5, 0.56, 0, y=0.016, reach=1.3, tx=0.84, ty=0.337, tz=-0.2),
        P('cornerCafe', -0.8, -0.8, 0),
        # the street behind the table: houses stand on the far side of a face, where they are a
        # backdrop; along the near side they would hide the table from the south
        row(0.13, -0.88, 0, length=1.42, n=5, seed=21, quirks=['cat', 'laundry', 'flowers']),
        grove([(-0.86, 0.86), (0.86, 0.86, 0.9)]),
        P('streetLamp', -0.86, 0.3),
        P('streetLamp', 0.86, 0.34),
    ]
    half = cloth / 2 + 0.02
    return Face('H', 'F', Block(objs, m), keep=[sbox(-half, -half, half, half)], keep_line=[sbox(-half, -half, half, half)])


def luxembourg():
    b = old('S', 'T')
    # on the middle of the boat pond
    b.add(P('pondChase', 0, 0.10))
    return Face('H', 'D', b, style={'italie': dict(color=SAND, w=0.16)})


def bercy():
    b = old('E', 'F')
    for o in b.objs:
        o['x'] = round(o['x'] * 0.72, 3)
        o['z'] = round(o['z'] * 0.72 - 0.12, 3)
        if 'scale' in o:
            o['scale'] = round(o['scale'] * 0.8, 3)
        if o['kind'] == 'disc':
            o['args']['r'] = round(o['args']['r'] * 0.72, 3)
    b.drop('cask', near=(-0.59, 0.47)).drop('cask', near=(0.59, -0.71))
    b.add(P('cask', -0.8, 0.38, s=0.85), P('cask', 0.8, -0.8, s=0.85), P('cask', 0.76, 0.4, s=0.7),
          P('boat', 0.46, 0.8, 180), P('stoneBridge', 0, 0.8, 90, length=0.6),
          grove([(-0.82, -0.8), (-0.84, -0.44, 0.9)]),
          P('cheeseHeist', 0, 0))
    # the little scene has the bottle's capsule, and pops it
    b.move('wine', open=True)
    return Face('E', 'T', b, water=True, land='#f1dfba', keep=[Point(0, -0.12).buffer(0.66)])


def gare():
    b = old('E', 'R').rot(1).shift(0, -0.12)
    b.drop('patch').drop('grove').drop('cafe')
    # the blue train on the south track belongs to the little scene, which drives it
    b.drop('train', near=(0.8, 0.33))
    b.add(patch(rect(-0.92, -0.9, -0.34, 0.5), '#ece2ee', h=0.005),
          grove([(-0.76, -0.78), (-0.78, 0.36, 1.1)]), P('cafe', -0.6, 0.12),
          P('boat', 0.2, 0.8, 180, s=0.9), P('lastTrain', 0, 0))
    return Face('E', 'R', b, water=True, land='#cfc8d8')


def latin():
    b = old('E', 'L').drop('strip').drop('grove').drop('bookstalls').drop('streetLamp')
    b.move('disc', to=(-0.2, 0), r=0.6)
    b.move('books', to=(-0.2, 0), s=1.0)
    b.add(P('bookstalls', 0.47, -0.5, 90), P('bookstalls', 0.47, 0.14, 90), P('streetLamp', 0.46, -0.84),
          grove([(0.34, 0.66), (0.3, -0.5, 0.9)], 'blossom'),
          row(-0.86, -0.56, 90, length=0.74, n=3, seed=31, quirks=['lean', 'cat']),
          row(-0.86, 0.56, 90, length=0.74, n=3, seed=32, quirks=['lean', 'laundry']),
          row(-0.16, -0.88, 0, length=0.9, n=4, seed=33, quirks=['smoke', 'narrow']),
          # on the books' own spot and turned as they are: the owl sits on the open one
          P('wiseOwl', -0.2, 0, 15, y=0.005))
    return Face('E', 'L', b, water=True, land='#f0e3c6', keep=[Point(-0.2, 0).buffer(0.6)])


def pompidou():
    b = old('E', 'B').drop('grove')
    b.add(grove([(-0.8, -0.8), (-0.5, -0.84, 0.9), (0.4, -0.84)]),
          row(0.87, -0.22, 270, length=1.1, n=4, seed=41, quirks=['garden', 'antenna']),
          P('bubbleShow', 0, 0))
    return Face('E', 'B', b, keep=[sbox(-0.7, -0.38, 0.7, 0.3), sbox(-0.92, 0.36, 0.92, 0.92)])


def jardin():
    beds = ['#ff7fb0', '#ffd24d', '#b594ff', '#ff8a5c', '#ff7fb0', '#ffd24d']
    objs = []
    k = 0
    for sx in (-1, 1):
        for z in (-0.72, -0.48, -0.24):
            objs.append(P('flowerBed', sx * 0.42, z, w=0.52, d=0.15, color=beds[k % len(beds)]))
            k += 1
    objs += [
        P('glasshouse', -0.52, 0.56, 0),
        P('glasshouse', 0.52, 0.56, 0, plant='palm'),
        # the giraffe that walked to Paris, as big as the story. It stands a neck's length from the
        # palm that grows out of the palm house, and eats it; the gardener comes running
        P('giraffe', 0.847, -0.047, 242, s=1.7, eats=True),
        P('keeper', 0, 0, path=[[0.52, 0.9], [0.78, 0.86], [0.78, 0.38]], look=3.14),
        grove([(0.84, -0.9, 0.9), (-0.84, 0.14)], 'round'),
        grove([(-0.84, -0.86, 1.3)], 'pine'),
        P('topiary', -0.16, -0.9), P('topiary', 0.16, -0.9), P('topiary', -0.16, 0.9), P('topiary', 0.16, 0.9),
    ]
    return Face('E', 'F', Block(objs), name='Jardin des Plantes',
                blurb='The royal garden of medicinal plants since 1635. In 1827 a giraffe walked here all the way from Marseille.',
                ground='#6fd455', edge='#3a9a3c', image='assets/cards/jardin.jpg',
                style={'daumesnil': dict(color=SAND, w=0.2), 'italie': dict(color=SAND, w=0.16)})


def vincennes():
    b = old('E', 'D').rot(2)
    b.add(P('dragon', 0, 0, y=0.016))
    return Face('E', 'D', b, keep=[Point(0, 0).buffer(0.94)])


def arc():
    b = old('H', 'L')
    b.drop('strip', where=axis_strip)
    for o in b.find('strip'):
        o['args']['color'] = AVENUE
    b.move('triumphArch', rot=90)
    b.add(P('paraDrop', 0, 0))
    return Face('W', 'T', b)


def defense():
    b = old('W', 'T').rot(1).drop('strip')
    b.add(P('paperPlanes', 0, 0))
    return Face('W', 'L', b, style={'axe': dict(color='#f1edf6', w=0.56)})


def couture():
    b = old('W', 'R')
    b.add(row(0, -0.88, 0, length=1.04, n=4, seed=51, quirks=['awnings', 'flowers'], shops=True))
    b.add(P('couture', 0, 0))
    return Face('W', 'R', b, keep=[Point(0, 0).buffer(0.8)])


def bois():
    b = old('W', 'F')
    b.add(P('topiary', -0.17, 0.9), P('topiary', 0.17, 0.9))
    # a fish over each of the two boats on the near side of the lake
    b.add(P('fishLeap', 0, 0, over=[[0.28, 0.3], [0.64, 0.42]]),
          P('fishLeap', 0, 0, over=[[-0.6, 0.48], [-0.24, 0.36]], start=4.2, body='#f25f8a', fin='#ffb3c4'))
    return Face('W', 'B', b, own_land=True, style={'kleber': dict(color=SAND, w=0.16)})


def cygnes():
    m = old('S', 'B').meta
    objs = [
        P('liberty', -0.56, 0.4, 270),
        grove([(-0.26, 0.4), (0.34, 0.4, 0.9)], 'poplar'),
        P('stoneBridge', 0, 0.42, 90, length=1.3),
        P('train', 0, 0.3, 90, s=0.55, y=0.03, color='#2fb85a', cars=3),
        P('boat', -0.55, 0.02, 180),
        P('rowboat', 0.62, 0.78, 15),
        P('rowboat', -0.3, 0.8, 200),
        grove([(-0.82, -0.6), (-0.44, -0.74, 1.1), (0.86, -0.2, 0.9)]),
        row(0.5, -0.86, 0, length=0.8, n=3, seed=61, quirks=['garden', 'smoke']),
        P('swanLake', 0, 0),
    ]
    isle = lambda piece: '#7fdc58' if piece.centroid.y > 0.2 else '#e8dcc4'
    return Face('W', 'F', Block(objs, m), water=True, land=isle)


def balloon_park():
    b = old('S', 'L').drop('patch')
    for o in b.find('greenhouse'):
        o['kind'] = 'glasshouse'
        o['rotation'] = 90
    b.add(P('balloonRelease', 0, 0))
    return Face('W', 'D', b, style={'kleber': dict(color=SAND, w=0.14), 'germain': dict(color=SAND, w=0.14)})


def patisserie():
    b = old('S', 'R')
    b.add(P('antParade', 0, 0))
    return Face('S', 'T', b, keep=[Point(0, 0).buffer(0.94)])


def cinema():
    b = old('N', 'D')
    b.add(P('popcornTime', 0, 0))
    return Face('S', 'B', b, style={'champ': dict(color='#d9433f', w=0.22)})


def tennis():
    b = old('W', 'D')
    # the players, and a stand of people along each side of the court, facing it
    b.add(P('rally', 0, 0, 20),
          P('crowd', -0.188, -0.517, 20, reach=0.7, n=10, w=1.2, rows=2),
          P('crowd', 0.188, 0.517, 200, reach=0.7, n=10, w=1.2, rows=2))
    return Face('S', 'L', b)


def observatory():
    b = old('S', 'F').drop('strip')
    b.add(strip([(0, -0.96), (0, -0.42)], 0.16, SAND))
    b.add(P('orrery', 0, 0))
    return Face('S', 'R', b, keep=[sbox(-0.68, -0.36, 0.68, 0.24)], style={'observatoire': dict(color=SAND, w=0.16)})


def petanque():
    b = old('S', 'D')
    court = Polygon([tuple(p) for p in b.find('patch')[0]['args']['points']]).buffer(0.05)
    b.add(P('carreau', 0, 0))
    return Face('S', 'F', b, keep=[court])


def flea():
    b = old('N', 'R')
    b.add(P('waltz', 0, 0))
    return Face('S', 'D', b, keep=[Point(0, 0).buffer(0.7)])


def villette():
    b = old('N', 'T').drop('patch').drop('grove').drop('rowboat')
    b.move('skyscraper', to=(0, -0.76))
    b.move('geode', to=(0, -0.12), s=0.9)
    b.move('folie', near=(-0.74, 0.5), to=(-0.78, 0.22))
    b.move('folie', near=(0.74, 0.56), to=(0.78, 0.26))
    b.move('folie', near=(-0.74, -0.8), to=(-0.84, -0.36))
    b.add(grove([(0.84, -0.4), (0.6, 0.93, 0.9), (-0.56, 0.93)]), P('rowboat', 0.42, 0.7, 0), P('rowboat', -0.4, 0.68, 160),
          P('lockGate', 0, 0.93, width=0.34))
    b.add(P('disco', 0, 0))
    return Face('N', 'T', b, water=True, land='#62d24a')


def rooster():
    b = old('N', 'B')
    b.add(P('goal', 0, 0, -20))
    return Face('N', 'B', b)


def montmartre():
    b = old('H', 'B')
    b.add(P('house', 0.46, 0.55, 40, y=0.11, w=0.2, floors=2, color='#ffb3c4', roof='gable', seed=71),
          P('house', -0.46, 0.55, -40, y=0.11, w=0.17, floors=3, color='#fff1d6', roof='mansard', seed=72, lean=0.07))
    b.move('moulin', cat=True)
    return Face('N', 'L', b, keep=[Point(0, 0).buffer(0.86)])


def chaumont():
    b = old('N', 'L')
    b.add(P('cascade', 0, 0))
    return Face('N', 'R', b)


def canal():
    b = old('N', 'F').drop('land').drop('longHall').drop('cafe')
    for o in b.find('lockGate'):
        o.setdefault('args', {})['width'] = 0.36
    b.add(row(-0.86, -0.56, 90, length=0.72, n=3, seed=81, quirks=['awnings', 'laundry'], palette='canal'),
          row(-0.86, 0.56, 90, length=0.7, n=3, seed=82, quirks=['cat', 'flowers'], palette='canal'),
          row(0.86, 0, 270, length=1.7, n=6, seed=83, quirks=['smoke', 'garden', 'narrow'], palette='canal'))
    b.add(P('bigCatch', 0, 0))
    return Face('N', 'F', b, water=True, land='#e8dcc4')


def bastille():
    b = old('E', 'T')
    b.drop('strip', where=axis_strip).drop('grove')
    for o in b.find('disc'):
        o['args']['r'] = 0.7 if o['args']['r'] > 0.6 else 0.46
    b.move('julyColumn', s=1.0, bare=True)
    b.add(P('genie', 0, 0, y=0.012))
    b.move('traffic', r=0.58)
    b.move('cafe', to=(-0.52, -0.84))
    b.add(grove([(-0.76, -0.72, 1.1), (0.76, -0.72)]),
          P('stoneBridge', 0, -0.73, 0, length=0.5), P('stoneBridge', 0, 0.73, 0, length=0.5),
          # on the west edge, not the south one: a row along the near edge stands in front of the square
          row(-0.87, 0.54, 90, length=0.76, n=3, seed=91, quirks=['flags', 'cat']),
          P('boat', 0, 0.9, 90, s=0.6))
    return Face('N', 'D', b, water=True, land='#e9dccd', keep=[Point(0, 0).buffer(0.7)])


def sq_opera():
    objs = [
        patch(rect(-0.62, -0.2, 0.62, 0.56), PAVING, h=0.004, y=0.006),
        P('operaHouse', 0, -0.48, 0),
        P('streetLamp', -0.5, 0.42), P('streetLamp', 0.5, 0.42),
        row(-0.87, 0.5, 90, length=0.86, n=3, seed=101, quirks=['flowers', 'smoke']),
        row(-0.87, -0.56, 90, length=0.76, n=3, seed=102, quirks=['cat']),
        row(0.87, -0.58, 270, length=0.74, n=3, seed=103, quirks=['laundry']),
        grove([(0.82, 0.78), (0.52, 0.86, 0.9)]),
    ]
    return Face(None, None, Block(objs), name='Opéra', ground=SQUARE_GROUND, edge=SQUARE_EDGE, cell=(0, -2),
                keep=[sbox(-0.52, -0.78, 0.52, -0.2)])


def sq_republique():
    objs = [
        disc(0, 0, 0.5, PAVING, h=0.004, y=0.006),
        P('marianne', 0, 0, 0, y=0.01),
        row(0, -0.87, 0, length=1.72, n=6, seed=111, quirks=['narrow', 'garden', 'smoke']),
        row(0.87, 0.14, 270, length=1.3, n=5, seed=112, quirks=['flags', 'laundry']),
        P('carousel', -0.62, 0.62),
        grove([(-0.84, -0.5), (-0.84, 0.86, 0.9), (0.4, 0.84)]),
        P('streetLamp', -0.34, 0.4), P('streetLamp', 0.4, -0.42),
    ]
    return Face(None, None, Block(objs), name='République', ground=SQUARE_GROUND, edge=SQUARE_EDGE, cell=(2, -1),
                keep=[Point(0, 0).buffer(0.5)])


def sq_invalides():
    objs = [
        disc(0, 0, 0.66, PAVING, h=0.004, y=0.006),
        P('domeChurch', 0, 0, 0, s=0.82, y=0.01),
        P('traffic', 0, 0, y=0.01, r=0.54, n=4),
        P('cannons', 0.62, -0.62, 135),
    ]
    for sx in (-1, 1):
        for sz in (-1, 1):
            objs.append(patch(rect(min(sx * 0.3, sx), min(sz * 0.3, sz), max(sx * 0.3, sx), max(sz * 0.3, sz)), '#7fdc58', h=0.004))
    objs.append(grove([(-0.72, -0.72), (-0.7, 0.72, 1.1), (0.72, 0.7), (-0.46, -0.86, 0.9), (0.84, 0.44, 0.9)]))
    return Face(None, None, Block(objs), name='Les Invalides', ground=SQUARE_GROUND, edge=SQUARE_EDGE, cell=(-1, 1),
                keep=[Point(0, 0).buffer(0.66)])


def sq_italie():
    objs = [
        disc(0, 0, 0.6, '#7fdc58', h=0.004, y=0.006),
        disc(0, 0, 0.34, PAVING, h=0.004, y=0.01),
        P('fountain', 0, 0, s=1.5, y=0.014),
        row(-0.56, -0.88, 0, length=0.8, n=3, seed=121, quirks=['cat', 'narrow']),
        row(0.56, -0.88, 0, length=0.8, n=3, seed=122, quirks=['flowers', 'laundry']),
        P('carousel', -0.62, 0.62),
        P('bookstalls', 0.6, 0.76, 180),
        grove([(-0.86, 0.22, 0.9), (0.86, 0.3, 0.9)], 'blossom'),
        P('streetLamp', 0.44, -0.52), P('streetLamp', -0.44, -0.52),
    ]
    return Face(None, None, Block(objs), name="Place d'Italie", ground=SQUARE_GROUND, edge=SQUARE_EDGE, cell=(1, 2),
                keep=[Point(0, 0).buffer(0.6)])


FACES = [f() for f in (
    louvre, notre_dame, eiffel, concorde, breakfast, luxembourg,
    bercy, gare, latin, pompidou, jardin, vincennes,
    arc, defense, couture, bois, cygnes, balloon_park,
    patisserie, cinema, tennis, observatory, petanque, flea,
    villette, rooster, montmartre, chaumont, canal, bastille,
)]
SQUARES = [f() for f in (sq_opera, sq_republique, sq_invalides, sq_italie)]


# ------------------------------------------------------------------ the dressing of the faces

SQUARE_NAMES = {(0, -2): 'opera', (2, -1): 'republique', (-1, 1): 'invalides', (1, 2): 'italie'}


def dress():
    """
    The faces above are the bones: the landmark, the water, the scene. What makes each one rich
    is written apart, a file for each level (tools/city/paris_faces/h.py, e.py, w.py, s.py, n.py,
    and squares.py), so that several hands can work at once: in it a function named after the
    face (`def T(b, face)`; for a square `def opera(b, face)`) changes the face's Block `b` (add,
    drop, move, find) and, if it must, the Face (keep, style, ground, edge, land). A function that
    fails leaves its face as it was and is reported.
    """
    problems = []
    if HERE not in sys.path:
        sys.path.insert(0, HERE)
    for f in FACES + SQUARES:
        module = 'squares' if f.level is None else f.level.lower()
        name = SQUARE_NAMES[tuple(f.cell)] if f.level is None else f.face
        try:
            mod = importlib.import_module(f'paris_faces.{module}')
        except ModuleNotFoundError as error:
            if error.name not in ('paris_faces', f'paris_faces.{module}'):
                problems.append(f'{module}: {error}')
            continue
        except Exception:
            problems.append(f'{module}: did not load\n{traceback.format_exc()}')
            continue
        fn = getattr(mod, name, None)
        if fn is None:
            continue
        saved = (copy.deepcopy(f.block.objs), list(f.keep), list(f.keep_line), dict(f.style), f.ground, f.edge, f.land)
        try:
            fn(f.block, f)
        except (Exception, SystemExit):
            f.block.objs, f.keep, f.keep_line, f.style, f.ground, f.edge, f.land = saved
            problems.append(f'{module}.{name}: failed, face left as it was\n{traceback.format_exc()}')
    return problems


# ------------------------------------------------------------------ cutting the city into faces

def polys(geom):
    if geom.is_empty:
        return []
    if geom.geom_type == 'Polygon':
        return [geom]
    if hasattr(geom, 'geoms'):
        return [p for g in geom.geoms for p in polys(g)]
    return []


def split_holes(poly):
    """A polygon with a hole cannot be drawn as one outline: cut it in two through the hole."""
    if not poly.interiors:
        return [poly]
    hx = Polygon(poly.interiors[0]).representative_point().x
    x0, z0, x1, z1 = poly.bounds
    parts = [poly.intersection(sbox(x0 - 1, z0 - 1, hx, z1 + 1)), poly.intersection(sbox(hx, z0 - 1, x1 + 1, z1 + 1))]
    return [q for part in parts for p in polys(part) for q in split_holes(p)]


def square_of(face):
    cx, cz = face.centre
    return sbox(cx - 1, cz - 1, cx + 1, cz + 1)


def to_city(face, geom):
    from shapely import affinity
    return affinity.translate(geom, face.centre[0], face.centre[1])


def to_face(face, geom):
    from shapely import affinity
    return affinity.translate(geom, -face.centre[0], -face.centre[1])


def tile_pieces(face, geom):
    """`geom` (city coordinates) cut along the face's two seams; each piece as points in face coordinates."""
    cx, cz = face.centre
    out = []
    for tx in (-1, 0):
        for tz in (-1, 0):
            cut = geom.intersection(sbox(cx + tx, cz + tz, cx + tx + 1, cz + tz + 1))
            for poly in polys(cut):
                for simple in split_holes(poly):
                    if simple.area < 3e-4:
                        continue
                    simple = simple.simplify(0.003)
                    pts = [[round(x - cx, 3), round(z - cz, 3)] for x, z in simple.exterior.coords[:-1]]
                    if len(pts) >= 3:
                        out.append((pts, simple))
    return out


def plan():
    """Works out, for every face and square, its land, its kerbs and its share of the roads."""
    everything = FACES + SQUARES
    # 1. land of the faces the city's water runs through; slivers along a face's edge are given to the water
    for f in everything:
        f.ground_shape = square_of(f)
        if f.water:
            land = square_of(f).difference(WATER)
            land = land.buffer(-0.035, join_style='mitre').buffer(0.035, join_style='mitre').intersection(square_of(f))
            f.ground_shape = land
        elif f.own_land:
            lands = [Polygon([(p[0] + o['x'], p[1] + o['z']) for p in o['args']['points']]) for o in f.block.find('land')]
            f.ground_shape = to_city(f, unary_union(lands))
    wet = unary_union([square_of(f).difference(f.ground_shape) for f in everything if f.water])
    # 2. per face: land pieces, a stone kerb along the water, roads
    for f in everything:
        made = []
        if f.water:
            for pts, piece in tile_pieces(f, f.ground_shape):
                colour = f.land(to_face(f, piece)) if callable(f.land) else f.land
                made.append(P('land', points=pts, color=colour))
        if not f.own_land:
            kerb = f.ground_shape.intersection(wet.buffer(0.06, join_style='mitre'))
            for pts, _ in tile_pieces(f, kerb):
                made.append(patch(pts, KERB, h=0.012))
        keep = unary_union([to_city(f, k) for k in f.keep]) if f.keep else None
        keep_line = unary_union([to_city(f, k) for k in f.keep_line]) if f.keep_line else None
        for name, line, width, colour in ROADS:
            style = f.style.get(name, {})
            if style is None:
                continue
            w = style.get('w', width)
            shape = LineString(line).buffer(w / 2, cap_style='round', quad_segs=4).intersection(f.ground_shape)
            if name == 'meridian':
                if keep_line is not None:
                    shape = shape.difference(keep_line)
            elif keep is not None:
                shape = shape.difference(keep)
            y = 0.011 if name == 'meridian' else None
            for pts, _ in tile_pieces(f, shape):
                made.append(patch(pts, style.get('color', colour), h=0.004, y=y))
        # A path drawn as a ribbon may run past the face it belongs to, and over its water; it is
        # redrawn here as flat pieces cut to the face's land.
        rest = []
        for o in f.block.objs:
            if o['kind'] != 'strip':
                rest.append(o)
                continue
            a = o['args']
            line = LineString([(p[0] + o['x'] + f.centre[0], p[1] + o['z'] + f.centre[1]) for p in a['points']])
            shape = line.buffer(a.get('width', 0.1) / 2, cap_style='round', quad_segs=4).intersection(f.ground_shape)
            y = a.get('y', 0) + o.get('y', 0)
            for pts, _ in tile_pieces(f, shape):
                made.append(patch(pts, a['color'], h=a.get('h', 0.005), y=y or None))
        f.block.objs = rest
        f.made = made
    return everything


def num(v):
    return round(v, 3) if isinstance(v, float) else v


def clean(o, dx=0.0, dz=0.0):
    out = {'kind': o['kind'], 'x': num(float(o['x']) + dx), 'z': num(float(o['z']) + dz), 'rotation': num(o.get('rotation', 0))}
    for key in ('scale', 'y', 'reach'):
        if key in o:
            out[key] = num(float(o[key]))
    if o.get('args'):
        out['args'] = json.loads(json.dumps(o['args']), parse_float=lambda s: round(float(s), 3))
    return out


def dump(header, scene):
    lines = ['{']
    for key, value in header.items():
        if isinstance(value, dict):
            lines.append(f'  {json.dumps(key)}: {{')
            items = list(value.items())
            for i, (k, v) in enumerate(items):
                lines.append(f'    {json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}{"," if i < len(items) - 1 else ""}')
            lines.append('  },')
        else:
            lines.append(f'  {json.dumps(key)}: {json.dumps(value, ensure_ascii=False)},')
    lines.append('  "scene": [')
    for i, o in enumerate(scene):
        lines.append(f'    {json.dumps(o, ensure_ascii=False)}{"," if i < len(scene) - 1 else ""}')
    lines.append('  ]')
    lines.append('}')
    return '\n'.join(lines) + '\n'


def write(only=None):
    plan()
    out = {}
    for key, level in LEVELS.items():
        if only and key != only:
            continue
        faces = {}
        scene = []
        for f in FACES:
            if f.level != key:
                continue
            entry = {'name': f.name, 'blurb': f.blurb, 'ground': f.ground, 'edge': f.edge}
            image = f.image or card_for(level['file'], f.face)
            if image:
                entry['image'] = image
            faces[f.face] = entry
        for f in sorted((f for f in FACES if f.level == key), key=lambda f: 'TFBLRD'.index(f.face)):
            dx, dz = AT[f.face][0] * 2, AT[f.face][1] * 2
            scene += [clean(o, dx, dz) for o in f.made + f.block.objs]
        faces = {k: faces[k] for k in 'TFBLRD'}
        note = 'Written by tools/city/build.py from the plan of the whole city. Edit the plan, not this file.'
        text = dump({'note': note, 'faces': faces}, scene)
        with open(os.path.join(ROOT, 'levels', level['file']), 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(text)
        out[key] = scene
    if only and only != 'squares':
        return out
    squares = []
    for f in SQUARES:
        squares.append({'cell': list(f.cell), 'name': f.name, 'ground': f.ground, 'edge': f.edge,
                        'scene': [clean(o) for o in f.made + f.block.objs]})
    # Where the river leaves the plots, so that the base of the map can carry it on to its rim.
    mouths = [{'x': 7, 'z0': 2.58, 'z1': 3.0, 'side': 'east'}, {'x': -5, 'z0': -0.18, 'z1': 1.0, 'side': 'west'}]
    with open(os.path.join(ROOT, 'levels', 'paris-squares.json'), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(json.dumps({'note': 'Written by tools/city/build.py.', 'squares': squares, 'mouths': mouths}, ensure_ascii=False, indent=1) + '\n')
    return out


# ------------------------------------------------------------------ a picture of the plan

def preview(path):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib.patches import Circle, Polygon as MPoly, Rectangle

    fig, ax = plt.subplots(figsize=(22, 26), dpi=100)
    ax.set_facecolor('#efe3d0')
    FLAT = {'land', 'patch', 'strip', 'disc', 'grove', 'gingham', 'doily', 'tennisCourt', 'pitch', 'filmStrip'}
    for f in FACES + SQUARES:
        cx, cz = f.centre
        ground = '#63c2e6' if f.ground == 'water' else f.ground
        ax.add_patch(Rectangle((cx - 1, cz - 1), 2, 2, facecolor=ground, edgecolor='#00000055', linewidth=1.2, zorder=1))
        for o in f.made + f.block.objs:
            a = o.get('args') or {}
            x, z = cx + o['x'], cz + o['z']
            if o['kind'] in ('land', 'patch'):
                z0 = 2 if o['kind'] == 'land' else 3 + (a.get('y', 0) + a.get('h', 0.008)) * 20
                ax.add_patch(MPoly([(x + p[0], z + p[1]) for p in a['points']], closed=True, facecolor=a.get('color', '#efe0c4'), edgecolor='none', zorder=z0))
            elif o['kind'] == 'strip':
                xs = [x + p[0] for p in a['points']]
                zs = [z + p[1] for p in a['points']]
                ax.plot(xs, zs, color=a.get('color', '#d3c6ae'), linewidth=a.get('width', 0.1) * 72 * 22 / 16.4, solid_capstyle='round', zorder=3.2)
            elif o['kind'] == 'disc':
                ax.add_patch(Circle((x, z), a.get('r', 0.2), facecolor=a.get('color', '#efe0c4'), edgecolor='none', zorder=3.3 + o.get('y', 0) + a.get('y', 0) * 20))
            elif o['kind'] == 'grove':
                for p in a['points']:
                    ax.add_patch(Circle((x + p[0], z + p[1]), 0.1, facecolor='#2fa84a' if a.get('kind') != 'blossom' else '#ff9fc0', edgecolor='none', zorder=6))
            elif o['kind'] == 'houseRow':
                length = a.get('length', 1.2)
                t = math.radians(o.get('rotation', 0))
                ux, uz = math.cos(t), -math.sin(t)
                vx, vz = math.sin(t), math.cos(t)
                pts = [(x + ux * sx * length / 2 + vx * sz * 0.1, z + uz * sx * length / 2 + vz * sz * 0.1) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                ax.add_patch(MPoly(pts, closed=True, facecolor='#e9c9a0', edgecolor='#7a5a3a', linewidth=0.8, zorder=7))
                ax.plot([x, x + vx * 0.16], [z, z + vz * 0.16], color='#c0392b', linewidth=1.5, zorder=8)
            if o['kind'] not in FLAT and o['kind'] != 'houseRow':
                ax.add_patch(Circle((x, z), 0.05, facecolor='#333333aa', edgecolor='none', zorder=9))
                ax.text(x, z - 0.07, o['kind'], fontsize=6.5, ha='center', va='bottom', color='#222', zorder=10)
        label = f.name if f.level is None else f'{f.level}.{f.face}  {f.name}'
        ax.text(cx - 0.96, cz - 0.9, label, fontsize=8.5, color='#000', zorder=11, bbox=dict(facecolor='#ffffffaa', edgecolor='none', pad=1))
    ax.set_xlim(-7.4, 7.4)
    ax.set_ylim(11.4, -9.4)
    ax.set_aspect('equal')
    ax.set_xticks(range(-7, 8))
    ax.set_yticks(range(-9, 12))
    ax.grid(color='#00000018', linewidth=0.5)
    fig.tight_layout()
    fig.savefig(path)
    print('preview:', path)


if __name__ == '__main__':
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    problems = dress()
    scenes = write(only)
    for key, scene in scenes.items():
        print(key, LEVELS[key]['file'], len(scene), 'objects')
    if '--preview' in sys.argv:
        os.makedirs(os.path.join(ROOT, 'captures'), exist_ok=True)
        preview(os.path.join(ROOT, 'captures', 'city-plan.png'))
    for problem in problems:
        print('PROBLEM', problem)
