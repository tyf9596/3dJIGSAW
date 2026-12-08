# -*- coding: utf-8 -*-
"""
A flat city planned as one map and cut into the levels that fold up from it.

The water and the roads are drawn once, in city coordinates, and every panel of every level is
given the part that lies on it, so that whatever crosses from one level into the next lines up by
construction. tools/city/build.py did this for Paris alone; this is the same idea with the city
left out, so that a second city is a file of its own (tools/city/london.py).

City coordinates: one unit is one tile; the panel in cell (i, j) is the square of side 2 centred
on (2i, 2j); x runs east, z south. A level sits with its first panel (T, or T1 of the brick) on the
level's slot. What stands on a panel is written in the panel's own coordinates (its centre is 0, 0).

Needs shapely (and matplotlib for the preview).
"""
import importlib
import json
import math
import os
import traceback

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box as sbox
from shapely.ops import unary_union

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))

# Where each panel of a solid lies on its unfolded map, in panels (see src/logic/cube.js).
SOLIDS = {
    'cube': {'T': (0, 0), 'F': (0, 1), 'D': (0, 2), 'B': (0, -1), 'L': (-1, 0), 'R': (1, 0)},
    'brick': {'T1': (0, 0), 'T2': (1, 0), 'F1': (0, 1), 'F2': (1, 1), 'B1': (0, -1), 'B2': (1, -1),
              'L': (-1, 0), 'R': (2, 0), 'D1': (0, 2), 'D2': (1, 2)},
}
FACE_ORDER = 'TFBLRD'
POINTY = ('land', 'patch', 'strip', 'grove')

AVENUE = '#b9b1c9'
KERB = '#f6ecd9'
PAVING = '#f6ecd8'
SQUARE_GROUND = '#efe4cf'
SQUARE_EDGE = '#b9aa8f'


# ------------------------------------------------------------------ objects

def P(kind, /, x=0.0, z=0.0, rot=0, s=None, y=None, reach=None, **args):
    """One scene object. `reach` is how far it spreads from its origin, in tiles: give it for
    anything wider than half a tile, or the tiles beside it will not draw their share."""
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
    """A path or a ribbon of colour along points; it is cut to the panel's land."""
    args = dict(points=[list(p) for p in points], width=w, color=color)
    if h is not None:
        args['h'] = h
    return P('strip', y=y, **args)


def patch(points, color, h=None, y=None):
    """A flat polygon of colour lying on the ground (a lawn, a square, a pond)."""
    args = dict(points=[list(p) for p in points], color=color)
    if h is not None:
        args['h'] = h
    if y is not None:
        args['y'] = y
    return P('patch', **args)


def rect(x0, z0, x1, z1):
    return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]


def blob(cx, cz, rx, rz, n=14, wobble=0.0, seed=1):
    """An oval outline, optionally uneven: ponds, lawns, islands."""
    pts = []
    for i in range(n):
        a = i / n * math.tau
        k = 1 + wobble * math.sin(a * 3 + seed) * 0.6 + wobble * math.cos(a * 5 + seed * 2.3) * 0.4
        pts.append((round(cx + math.cos(a) * rx * k, 3), round(cz + math.sin(a) * rz * k, 3)))
    return pts


def disc(x, z, r, color, h=None, y=None):
    args = dict(r=r, color=color)
    if h is not None:
        args['h'] = h
    o = P('disc', x, z, **args)
    if y is not None:
        o['y'] = y
    return o


def grove(points, kind='round', y=None):
    o = P('grove', points=[list(p) for p in points], kind=kind)
    if y is not None:
        o['y'] = y
    return o


def row(x, z, rot=0, length=1.2, n=4, seed=1, **more):
    """A terrace of houses along its own X, fronts to its +z (rot 90 turns the fronts east)."""
    return P('houseRow', x, z, rot, length=length, n=n, seed=seed, **more)


def pos(o):
    pts = (o.get('args') or {}).get('points')
    if pts and o['kind'] in POINTY:
        return (o['x'] + sum(p[0] for p in pts) / len(pts), o['z'] + sum(p[1] for p in pts) / len(pts))
    return (o['x'], o['z'])


# ------------------------------------------------------------------ shapes

def fillet(points, r, steps=6):
    """The polyline with every corner replaced by a curve of about radius r."""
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
            out.append(((1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * bx + t * t * p1[0],
                        (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * bz + t * t * p1[1]))
    out.append(points[-1])
    return out


def band(points, hw, r=0.3, cap='flat'):
    """A river or a canal: the line through `points` with rounded corners, `hw` wide either side."""
    return LineString(fillet(points, r) if len(points) > 2 else points).buffer(hw, cap_style=cap, join_style='round', quad_segs=5)


def soften(geom, r):
    """Rounds the corners that stick out."""
    return geom.buffer(-r, join_style='round', quad_segs=5).buffer(r, join_style='round', quad_segs=5)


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



# ------------------------------------------------------------------ card pictures
#
# tools/city/cards.json: scene file -> face -> picture, for faces whose module gives none. A
# picture is used only once its file exists, so the list can name pictures still being made.
_CARDS = None


def card_for(scene_file, face):
    global _CARDS
    if _CARDS is None:
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cards.json')
        _CARDS = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {}
    image = (_CARDS.get(scene_file) or {}).get(face)
    return image if image and os.path.exists(os.path.join(ROOT, image)) else None

# ------------------------------------------------------------------ panels

class Panel:
    """
    What stands on one panel (2 x 2 tiles) of a level, in the panel's own coordinates.

      level, panel   the level's key and the panel's id in its solid ('T', 'F', … or 'T1', 'T2', …)
      objs           the scene objects
      water          True when the city's water (river, canal) runs over it: its land is then cut
                     from that water, in colour `land` (a colour, or a function of the piece)
      ponds          shapes of its own water, in panel coordinates (a lake, a dock): cut out of the
                     land as the river is, so that boats float in them
      keep           shapes, in panel coordinates, that no road is drawn on
      style          road name -> dict(color=, w=) to restyle a road here, or None to leave it out
    """

    def __init__(self, level, panel, objs, water=False, land='#efe4cf', ponds=(), keep=(), style=None):
        self.level = level
        self.panel = panel
        self.objs = list(objs)
        self.water = water or bool(ponds)
        self.land = land
        self.ponds = list(ponds)
        self.keep = list(keep)
        self.style = style or {}
        self.made = []


def double(level, face, objs, ponds=(), keep=(), **more):
    """
    A double face of the brick (4 x 2 tiles) written as one: x from -2 to 2, z from -1 to 1, its
    centre on the seam between its two panels. Returns the two panels (`face` + '1' is the west
    one). Every object goes to the panel its origin lies on, a strip to both; ponds and keep
    shapes are given to both and each panel takes what lies on it.
    """
    out = []
    for n, cx in ((1, -1.0), (2, 1.0)):
        mine = []
        for o in objs:
            if o['kind'] != 'strip' and (pos(o)[0] < 0) != (cx < 0):
                continue
            q = json.loads(json.dumps(o))
            q['x'] = o['x'] - cx
            mine.append(q)
        out.append(Panel(level, f'{face}{n}', mine, ponds=[affinity.translate(p, -cx, 0) for p in ponds],
                         keep=[affinity.translate(k, -cx, 0) for k in keep], **more))
    return out


class Square:
    """A cell of the city that belongs to no level: it comes up when a level beside it is done."""

    def __init__(self, cell, name, objs, ground=SQUARE_GROUND, edge=SQUARE_EDGE, water=False, land='#efe4cf', keep=(), style=None):
        self.cell = cell
        self.name = name
        self.objs = list(objs)
        self.ground = ground
        self.edge = edge
        self.water = water
        self.land = land
        self.ponds = []
        self.keep = list(keep)
        self.style = style or {}
        self.made = []


class City:
    """
    levels   key -> dict(file=, slot=(i, j), solid='cube' | 'brick', faces={face id: dict(name=, blurb=, ground=, edge=, image=)})
    water    the shape of the city's rivers and canals, in city coordinates
    roads    [(name, centre line, width, colour)]
    """

    def __init__(self, name, levels, water, roads, squares_file, mouths=()):
        self.name = name
        self.levels = levels
        self.water = water
        self.roads = roads
        self.squares_file = squares_file
        self.mouths = list(mouths)

    def cell_of(self, level, panel):
        sx, sz = self.levels[level]['slot']
        ax, az = SOLIDS[self.levels[level].get('solid', 'cube')][panel]
        return (sx + ax, sz + az)

    def centre_of(self, item):
        cell = item.cell if isinstance(item, Square) else self.cell_of(item.level, item.panel)
        return (cell[0] * 2, cell[1] * 2)

    # -------------------------------------------------------------- cutting

    def tile_pieces(self, centre, geom):
        """`geom` (city coordinates) cut along the panel's two seams; each piece as points in panel coordinates."""
        cx, cz = centre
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

    def wet(self, item):
        """True when the city's water, or a pond of its own, lies on the panel."""
        cx, cz = self.centre_of(item)
        square = sbox(cx - 1, cz - 1, cx + 1, cz + 1)
        return bool(item.ponds) or self.water.intersection(square).area > 2e-3

    def plan(self, item):
        """Works out one panel's land, its kerbs and its share of the roads; fills item.made."""
        cx, cz = self.centre_of(item)
        square = sbox(cx - 1, cz - 1, cx + 1, cz + 1)
        item.water = item.water or self.wet(item)
        wet = self.water
        if item.ponds:
            wet = unary_union([wet] + [affinity.translate(p, cx, cz) for p in item.ponds])
        ground = square
        made = []
        if item.water:
            land = square.difference(wet)
            # slivers along an edge are given to the water
            land = land.buffer(-0.035, join_style='mitre').buffer(0.035, join_style='mitre').intersection(square)
            ground = land
            for pts, piece in self.tile_pieces((cx, cz), land):
                colour = item.land(affinity.translate(piece, -cx, -cz)) if callable(item.land) else item.land
                made.append(P('land', points=pts, color=colour))
            kerb = land.intersection(square.difference(land).buffer(0.06, join_style='mitre'))
            for pts, _ in self.tile_pieces((cx, cz), kerb):
                made.append(patch(pts, KERB, h=0.012))
        keep = unary_union([affinity.translate(k, cx, cz) for k in item.keep]) if item.keep else None
        for name, line, width, colour in self.roads:
            style = item.style.get(name, {})
            if style is None:
                continue
            w = style.get('w', width)
            shape = LineString(line).buffer(w / 2, cap_style='round', quad_segs=4).intersection(ground)
            if keep is not None:
                shape = shape.difference(keep)
            for pts, _ in self.tile_pieces((cx, cz), shape):
                made.append(patch(pts, style.get('color', colour), h=0.004))
        # A path drawn as a ribbon may run over the panel's water and past its edge; it is redrawn
        # here as flat pieces cut to the panel's land.
        rest = []
        for o in item.objs:
            if o['kind'] != 'strip':
                rest.append(o)
                continue
            a = o['args']
            line = LineString([(p[0] + o['x'] + cx, p[1] + o['z'] + cz) for p in a['points']])
            shape = line.buffer(a.get('width', 0.1) / 2, cap_style='round', quad_segs=4).intersection(ground)
            y = a.get('y', 0) + o.get('y', 0)
            for pts, _ in self.tile_pieces((cx, cz), shape):
                made.append(patch(pts, a['color'], h=a.get('h', 0.005), y=y or None))
        item.objs = rest
        item.made = made
        return item

    # -------------------------------------------------------------- writing

    def write_level(self, key, panels):
        level = self.levels[key]
        at = SOLIDS[level.get('solid', 'cube')]
        missing = [p for p in at if not any(q.panel == p for q in panels)]
        if missing:
            raise SystemExit(f'{key}: no content for panel(s) {missing}')
        # A face is water or land as a whole: where one panel of a double face has water on it,
        # the other is cut as land too, or it would lie under water.
        for item in panels:
            if self.wet(item):
                for other in panels:
                    if other.panel[0] == item.panel[0]:
                        other.water = True
        scene = []
        for panel_id in at:
            for item in panels:
                if item.panel != panel_id:
                    continue
                self.plan(item)
                dx, dz = at[panel_id][0] * 2, at[panel_id][1] * 2
                scene += [clean(o, dx, dz) for o in item.made + item.objs]
        faces = {}
        for face in FACE_ORDER:
            meta = dict(level['faces'][face])
            wet = any(q.water for q in panels if q.panel[0] == face)
            entry = {'name': meta['name'], 'blurb': meta.get('blurb', ''), 'ground': 'water' if wet else meta.get('ground', '#efe4cf'),
                     'edge': meta.get('edge', '#b9aa8f')}
            image = meta.get('image') or card_for(level['file'], face)
            if image:
                entry['image'] = image
            faces[face] = entry
        note = f'Written by tools/city/{self.name}.py from the plan of the whole city. Edit the plan, not this file.'
        path = os.path.join(ROOT, 'levels', level['file'])
        with open(path, 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(dump({'note': note, 'faces': faces}, scene))
        return scene

    def write_squares(self, squares):
        out = []
        for sq in squares:
            self.plan(sq)
            out.append({'cell': list(sq.cell), 'name': sq.name, 'ground': 'water' if sq.water else sq.ground, 'edge': sq.edge,
                        'scene': [clean(o) for o in sq.made + sq.objs]})
        path = os.path.join(ROOT, 'levels', self.squares_file)
        with open(path, 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(json.dumps({'note': f'Written by tools/city/{self.name}.py.', 'squares': out, 'mouths': self.mouths}, ensure_ascii=False, indent=1) + '\n')
        return out

    # -------------------------------------------------------------- a picture of the plan

    def preview(self, path, panels, squares, levels_meta=None):
        import matplotlib
        matplotlib.use('Agg')
        import matplotlib.pyplot as plt
        from matplotlib.patches import Circle, Polygon as MPoly, Rectangle

        cells = [self.centre_of(i) for i in list(panels) + list(squares)]
        for key, level in self.levels.items():
            for panel_id in SOLIDS[level.get('solid', 'cube')]:
                cells.append(tuple(c * 2 for c in self.cell_of(key, panel_id)))
        x0 = min(c[0] for c in cells) - 1.4
        x1 = max(c[0] for c in cells) + 1.4
        z0 = min(c[1] for c in cells) - 1.4
        z1 = max(c[1] for c in cells) + 1.4
        k = 1.25
        fig, ax = plt.subplots(figsize=((x1 - x0) * k, (z1 - z0) * k), dpi=80)
        ax.set_facecolor('#efe3d0')
        # every cell of every level, so that an empty panel still shows where it lies
        for key, level in self.levels.items():
            for panel_id in SOLIDS[level.get('solid', 'cube')]:
                cx, cz = (c * 2 for c in self.cell_of(key, panel_id))
                ax.add_patch(Rectangle((cx - 1, cz - 1), 2, 2, facecolor='#ddd6e6', edgecolor='#00000055', linewidth=1.2, zorder=0.5))
                name = level['faces'][panel_id[0]]['name']
                ax.text(cx - 0.96, cz - 0.86, f'{key}.{panel_id}  {name}', fontsize=8.5, color='#000', zorder=11, bbox=dict(facecolor='#ffffffaa', edgecolor='none', pad=1))
        for geom in polys(self.water):
            ax.add_patch(MPoly(list(geom.exterior.coords), closed=True, facecolor='#63c2e6', edgecolor='none', alpha=0.45, zorder=0.8))
        for name, line, width, colour in self.roads:
            ax.plot([p[0] for p in line], [p[1] for p in line], color=colour, linewidth=1, linestyle=':', zorder=0.9)
        flat = {'land', 'patch', 'strip', 'disc', 'grove'}
        for item in list(panels) + list(squares):
            cx, cz = self.centre_of(item)
            if isinstance(item, Square):
                ground = '#63c2e6' if item.water else item.ground
                ax.text(cx - 0.96, cz - 0.86, item.name, fontsize=8.5, color='#000', zorder=11, bbox=dict(facecolor='#ffffffaa', edgecolor='none', pad=1))
            else:
                meta = self.levels[item.level]['faces'][item.panel[0]]
                ground = '#63c2e6' if item.water else meta.get('ground', '#efe4cf')
            ax.add_patch(Rectangle((cx - 1, cz - 1), 2, 2, facecolor=ground, edgecolor='#00000055', linewidth=1.2, zorder=1))
            for o in item.made + item.objs:
                a = o.get('args') or {}
                x, z = cx + o['x'], cz + o['z']
                if o['kind'] in ('land', 'patch'):
                    order = 2 if o['kind'] == 'land' else 3 + (o.get('y', 0) + a.get('y', 0) + a.get('h', 0.008)) * 20
                    ax.add_patch(MPoly([(x + p[0], z + p[1]) for p in a['points']], closed=True, facecolor=a.get('color', '#efe0c4'), edgecolor='none', zorder=order))
                elif o['kind'] == 'disc':
                    ax.add_patch(Circle((x, z), a.get('r', 0.2), facecolor=a.get('color', '#efe0c4'), edgecolor='none', zorder=3.3 + (o.get('y', 0)) * 20))
                elif o['kind'] == 'grove':
                    for p in a['points']:
                        ax.add_patch(Circle((x + p[0], z + p[1]), 0.09, facecolor='#2fa84a', edgecolor='none', zorder=6))
                elif o['kind'] == 'houseRow':
                    length = a.get('length', 1.2)
                    t = math.radians(o.get('rotation', 0))
                    ux, uz = math.cos(t), -math.sin(t)
                    vx, vz = math.sin(t), math.cos(t)
                    pts = [(x + ux * sx * length / 2 + vx * sz * 0.1, z + uz * sx * length / 2 + vz * sz * 0.1) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                    ax.add_patch(MPoly(pts, closed=True, facecolor='#e9c9a0', edgecolor='#7a5a3a', linewidth=0.8, zorder=7))
                    ax.plot([x, x + vx * 0.16], [z, z + vz * 0.16], color='#c0392b', linewidth=1.5, zorder=8)
                if o['kind'] not in flat and o['kind'] != 'houseRow':
                    reach = o.get('reach')
                    if reach:
                        ax.add_patch(Circle((x, z), reach * (o.get('scale') or 1), facecolor='none', edgecolor='#33333355', linewidth=0.6, zorder=8.5))
                    ax.add_patch(Circle((x, z), 0.04, facecolor='#333333aa', edgecolor='none', zorder=9))
                    ax.text(x, z - 0.06, o['kind'], fontsize=6.5, ha='center', va='bottom', color='#222', zorder=10)
        ax.set_xlim(x0, x1)
        ax.set_ylim(z1, z0)
        ax.set_aspect('equal')
        ax.set_xticks(range(int(math.floor(x0)), int(math.ceil(x1)) + 1))
        ax.set_yticks(range(int(math.floor(z0)), int(math.ceil(z1)) + 1))
        ax.grid(color='#00000018', linewidth=0.5)
        fig.tight_layout()
        fig.savefig(path)
        print('preview:', path)


# ------------------------------------------------------------------ gathering the faces

def gather_faces(levels, package, only=None):
    """
    Every panel of every level of a city, from its face modules (`package`.<module>, each with
    FACES and panels(); `levels[key]['modules']` says which faces each module fills). A module that
    is missing leaves its panels bare; one that fails is reported in the list of problems.
    """
    panels = {key: [] for key in levels}
    problems = []
    for key, level in levels.items():
        if only and key != only:
            continue
        solid = SOLIDS[level.get('solid', 'cube')]
        for module, faces in level['modules'].items():
            try:
                mod = importlib.import_module(f'{package}.{module}')
            except ModuleNotFoundError as error:
                if error.name not in (package, f'{package}.{module}'):
                    problems.append(f'{module}: {error}')
                continue
            except Exception:
                problems.append(f'{module}: did not load\n{traceback.format_exc()}')
                continue
            try:
                for face, meta in getattr(mod, 'FACES', {}).items():
                    if face in faces:
                        level['faces'][face].update({k: v for k, v in meta.items() if k in ('name', 'blurb', 'ground', 'edge', 'image')})
                    else:
                        problems.append(f'{module}: face {face} is not one of its faces ({faces})')
                for panel in mod.panels():
                    if panel.level != key or panel.panel not in solid or panel.panel[0] not in faces:
                        problems.append(f'{module}: panel {panel.level}.{panel.panel} is not one of its panels (level {key}, faces {faces})')
                    elif any(p.panel == panel.panel for p in panels[key]):
                        problems.append(f'{module}: panel {panel.panel} given twice')
                    else:
                        panels[key].append(panel)
            except Exception:
                problems.append(f'{module}: panels() failed\n{traceback.format_exc()}')
        for panel_id in solid:
            if not any(p.panel == panel_id for p in panels[key]):
                panels[key].append(Panel(key, panel_id, []))
    return panels, problems



# ------------------------------------------------------------------ files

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
