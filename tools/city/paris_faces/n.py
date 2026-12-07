# -*- coding: utf-8 -*-
"""
The dressing of level N, the North of Paris (game level 5): La Villette (T), the Canal
Saint-Martin (F), the football ground (B), Montmartre (L), the Buttes-Chaumont (R) and the
Place de la Bastille (D). See docs/paris-faces.md. The bespoke props are in
src/three/props/fine/north.js (kinds starting with `north`).
"""
from shapely.geometry import Point, box as sbox
from engine import P, blob, disc, grove, patch, rect, row, strip

SAND = '#f1e3c2'
PATH = '#efdcb8'


def kinded(what, x, z, k, rot=0, y=None, **args):
    """A prop with a `kind` argument (P() cannot take `kind=`: its first parameter has that name)."""
    o = P(what, x, z, rot, y=y, **args)
    o.setdefault('args', {})['kind'] = k
    return o


def lamp(x, z, k, y=None):
    """A street lamp of kind `k`."""
    return kinded('streetLamp', x, z, k, y=y)


def shift(b, what, near, to=None, rot=None, s=None, **args):
    """Moves the one `what` near `near` and sets its arguments (Block.move takes no `kind=`)."""
    hits = b.find(what, near)
    if len(hits) != 1:
        raise SystemExit(f'shift: {len(hits)} matches for {what} {near}')
    o = hits[0]
    if to is not None:
        o['x'], o['z'] = to
    if rot is not None:
        o['rotation'] = rot
    if s is not None:
        o['scale'] = s
    o.setdefault('args', {}).update(args)
    return o


def T(b, face):
    """La Villette: the Géode in its pool, the Cité behind, the canal basin in front. The meadow
    round it gets the open-air cinema, the buried bicycle, the dragon of the children's garden,
    the submarine by the water, kites; the three follies each of another kind."""
    # the three follies: each another way of taking the red cube apart, out to the corners
    shift(b, 'folie', (-0.78, 0.22), to=(-0.87, 0.36), kind=3, s=0.82)
    shift(b, 'folie', (0.78, 0.26), to=(0.86, -0.8), kind=1, s=0.85)
    shift(b, 'folie', (-0.84, -0.36), to=(-0.85, -0.8), kind=2, s=0.8)
    b.drop('grove')
    for o in b.find('rowboat'):
        o.setdefault('args', {})['kind'] = 1 if o['x'] > 0 else 2
    b.add(
        # ground: a lighter meadow under the cinema, the children's garden in soft sand, a path
        # from the Géode's pier round to the cinema and the dragon
        patch(blob(0.68, -0.24, 0.3, 0.36, n=16, wobble=0.12, seed=2), '#7ad85a', h=0.004),
        patch(blob(-0.68, -0.1, 0.2, 0.46, n=16, wobble=0.1, seed=5), '#f4cf8e', h=0.004),
        patch(blob(0.52, 0.36, 0.24, 0.1, n=14, wobble=0.15, seed=3), '#55c446', h=0.004),
        strip([(-0.98, -0.52), (-0.6, -0.5), (-0.5, -0.56), (-0.36, -0.62)], 0.05, PATH),
        strip([(0.0, 0.44), (0.3, 0.46), (0.5, 0.2), (0.55, -0.02)], 0.045, PATH),
        strip([(-0.36, 0.48), (-0.45, 0.2), (-0.52, -0.1)], 0.04, PATH),
        P('northCinema', 0.8, -0.22, -60, s=0.8, reach=0.4, seed=1),
        P('northBicycle', 0.53, 0.35, 12, s=0.85, reach=0.32),
        P('northDragon', -0.72, -0.1, 90, s=0.95, reach=0.44, seed=0),
        P('northSubmarine', -0.42, 0.37, 0, s=1.05, reach=0.3),
        P('kiteFlyer', 0.2, 0.44, 20, seed=3),
        P('willow', -0.6, 0.93, seed=2),
        P('chestnut', 0.8, 0.93, seed=4),
    )


def F(b, face):
    """The Canal Saint-Martin: two locks, the iron footbridge, three rows of houses. Life on the
    quays: friends sitting over the water, a barge waiting in the lock, the swing bridge and its
    keeper, a child skimming stones, a café terrace, bicycles, washing across the street, plane
    trees that lean out over the canal."""
    b.drop('grove')
    b.drop('boat')
    b.add(
        # the quays: a kerb of paler stone along each edge, a worn path under the trees
        strip([(-0.215, -1), (-0.215, 1)], 0.04, '#f6ecd9'),
        strip([(0.215, -1), (0.215, 1)], 0.04, '#f6ecd9'),
        strip([(-0.42, -1), (-0.42, -0.12)], 0.07, '#d9c7a3'),
        strip([(0.44, 0.12), (0.44, 1)], 0.07, '#d9c7a3'),
        patch(rect(0.46, -0.5, 0.7, 0.1), '#d6b98f', h=0.004),
        # trees leaning out over the water, each its own
        P('northLeaningPlane', -0.34, -0.3, 90, seed=1, lean=0.22),
        P('northLeaningPlane', 0.36, 0.42, -90, seed=2, lean=0.2),
        P('northLeaningPlane', -0.34, 0.84, 90, seed=5, lean=0.3),
        P('northLeaningPlane', 0.36, -0.52, -90, seed=3, lean=0.14),
        P('chestnut', 0.37, 0.86, seed=1),
        P('blossomTree', -0.36, 0.38, seed=3),
        # on the water
        P('barge', 0, -0.3, 90, s=0.75, seed=2),
        P('northSwingBridge', 0, -0.82, 0, reach=0.36, open=0.9, seed=1),
        # on the quays
        P('northQuaySitters', -0.19, 0.52, 90, seed=0),
        P('northQuaySitters', 0.19, -0.4, -90, seed=3),
        P('northQuaySitters', 0.19, 0.2, -90, seed=1),
        P('northSkipper', 0.19, 0.84, -90, seed=1, reach=0.36),
        P('cafeTables', 0.6, -0.2, -90, n=3, seed=4, reach=0.3),
        P('bikeRack', 0.58, 0.55, -90, n=4, seed=2),
        P('scooter', -0.55, -0.72, 30, seed=1),
        P('pigeons', -0.42, 0.14, 0, n=4, seed=3),
        P('northLaundry', -0.8, 0.0, 90, length=0.41, h=0.26, seed=2, reach=0.24),
    )


def B(b, face):
    """Allez les Bleus: the pitch with the cockerel mascot. Match day round it: supporters each
    doing another thing, a brass band, a food truck, the substitutes' bench, a photographer behind
    the goal the Blues score in, paper on the grass."""
    b.drop('tricolore', near=(-0.86, 0.86))
    b.add(
        # the concourse: paving of two tones in the free corners, outside the touchlines
        patch([(-1, 0.24), (-0.96, 0.24), (0.56, 0.84), (0.56, 1), (-1, 1)], '#e9dcc0', h=0.004),
        patch([(-0.58, -1), (1, -1), (1, -0.2), (0.96, -0.2)], '#e9dcc0', h=0.004),
        strip([(-0.98, 0.5), (0.5, 0.95)], 0.05, '#d8c6a2'),
        strip([(-0.2, -0.93), (0.98, -0.45)], 0.05, '#d8c6a2'),
        P('northBrassBand', 0.42, -0.78, -24, seed=0, reach=0.3),
        P('northFans', 0.84, -0.56, -60, seed=0),
        P('northFans', -0.5, 0.78, 156, seed=1),
        P('northFans', 0.06, -0.86, -20, seed=2),
        P('northFoodTruck', -0.84, 0.6, 90, seed=1, reach=0.26),
        P('northSubsBench', 0.3, 0.88, 160, seed=0, reach=0.26),
        P('northPhotographer', 0.92, 0.44, -110, seed=1),
        P('northConfetti', -0.2, 0.72, seed=1, r=0.12),
        P('northConfetti', 0.64, -0.62, seed=2, r=0.14),
        P('northConfetti', -0.78, 0.9, seed=3, r=0.08),
        P('planeTree', -0.9, -0.88, seed=6),
        P('poplar', -0.62, -0.92, seed=2),
    )


def L(b, face):
    """Montmartre: the windmill on its stepped hill. The Place du Tertre on the first terrace
    (painters under parasols, each at another picture), the funicular up the east flank, a
    cabaret with its own little red mill at the foot, an accordionist on the steps, cats about,
    lamps of three kinds down the steps, and the white basilica in the far corner."""
    b.drop('balloon').drop('topiary').drop('streetLamp')
    b.add(
        # the far corner: the basilica, small and white, above the roofs
        P('basilica', -0.8, -0.8, 30, s=0.36, reach=0.3),
        # the Place du Tertre, on the first terrace (y 0.11)
        P('northTertrePainter', -0.7, -0.2, 110, y=0.11, seed=0),
        P('northTertrePainter', -0.5, -0.55, 140, y=0.11, seed=1),
        P('northTertrePainter', -0.15, -0.72, 175, y=0.11, seed=2),
        P('northTertrePainter', 0.7, 0.32, 300, y=0.11, seed=4),
        P('accordionist', 0.2, 0.66, 200, y=0.11, seed=2),
        # the funicular up the east flank, from the ground to the second terrace
        P('northFunicular', 0.98, -0.28, 180, run=0.46, rise=0.22, reach=0.3),
        # the cabaret at the foot, the far right corner
        P('northCabaret', 0.78, -0.8, -35, s=0.9, reach=0.24),
        # lamps of three kinds down the steps
        lamp(0.15, 0.42, 0, y=0.22),
        lamp(-0.15, 0.66, 1, y=0.11),
        lamp(0.16, 0.92, 2),
        # cats: one on the top terrace's edge, one by the vines, one on the steps' wall
        P('northCat', -0.3, 0.12, 120, y=0.22, seed=0),
        P('northCat', -0.62, 0.9, 30, seed=3),
        P('northCat', 0.42, 0.24, 210, y=0.22, seed=1),
    )


def R(b, face):
    """The Buttes-Chaumont: the temple on its crag in the lake, the suspension bridge. The park
    round the shore: winding paths, the grotto in the near hill, picnics, the puppet theatre,
    ducks, a runner, a wedding being photographed at the bridge's landing, trees of many kinds."""
    b.drop('grove', where=lambda o: o.get('y') is None)
    b.add(
        # winding paths round the shore, of two tones
        strip([(-1, 0.86), (-0.62, 0.9), (-0.3, 0.86), (0.05, 0.9), (0.3, 0.84), (0.4, 0.64), (0.62, 0.42), (0.84, 0.28), (1, 0.26)], 0.055, PATH),
        strip([(-0.98, -0.2), (-0.86, 0.08), (-0.84, 0.4), (-0.66, 0.58), (-0.6, 0.86)], 0.045, '#e4cfa6'),
        strip([(0.3, -0.98), (0.5, -0.72), (0.78, -0.5), (0.86, -0.22), (0.98, -0.1)], 0.05, PATH),
        patch(blob(-0.82, 0.62, 0.14, 0.1, n=12, wobble=0.1, seed=4), '#7ad85a', h=0.004),
        patch(blob(0.66, -0.64, 0.18, 0.12, n=12, wobble=0.1, seed=6), '#7ad85a', h=0.004),
        # the grotto, in the foot of the far hill, its mouth on the lake
        P('northGrotto', -0.5, -0.52, 45, s=1.1, seed=0, reach=0.26),
        # the wedding at the landing of the bridge
        P('northWedding', 0.84, -0.3, -110, seed=1, reach=0.3),
        P('puppetTheatre', 0.62, -0.86, -150),
        P('picnic', -0.84, 0.36, 80, seed=2),
        P('picnic', 0.18, 0.92, 170, seed=5),
        P('jogger', 0, 0, path=[[-0.5, 0.84], [0.22, 0.84], [0.22, 0.96], [-0.5, 0.96]], seed=3, reach=0.6),
        P('ducksAfloat', 0, 0, n=4, path=[[-0.58, 0.18], [-0.5, -0.3]], reach=0.6),
        P('dogWalker', 0, 0, seed=2, path=[[-0.92, -0.12], [-0.86, 0.3]], reach=0.6),
        P('willow', -0.58, 0.74, seed=1),
        P('chestnut', -0.92, 0.88, seed=3),
        P('cedar', 0.92, -0.86, seed=2),
        P('poplar', 0.4, -0.96, seed=4),
        P('blossomTree', -0.94, -0.36, seed=5),
    )


def D(b, face):
    """The Place de la Bastille: the July Column and its traffic, the canal coming out from
    under the square at both ends. Round it: the glass front of the opera, a street market of
    stalls each different, skaters on the open paving, boats each different in the harbour,
    and a carousel of flying machines."""
    b.drop('skyscraper').drop('grove').drop('boat').drop('streetLamp')
    b.move('cafe', to=(-0.36, -0.9))
    b.add(
        patch(rect(0.32, 0.3, 0.98, 0.98), '#d9d4dc', h=0.004),
        patch(blob(0.66, 0.66, 0.2, 0.15, n=14, wobble=0.08, seed=3), '#c7c0d4', h=0.006),
        strip([(0.36, 0.36), (0.94, 0.36)], 0.012, '#f4f0f6'),
        strip([(0.36, 0.94), (0.94, 0.94)], 0.012, '#f4f0f6'),
        strip([(-0.6, 0.18), (-0.6, 0.98)], 0.2, '#e9d6b0'),
        patch(blob(-0.7, -0.62, 0.22, 0.22, n=16), '#f2e2c4', h=0.004),
        P('northOpera', 0.6, -0.7, -12, w=0.5, reach=0.4),
        P('northCarousel', -0.7, -0.62, 0, seed=1, reach=0.26),
        P('marketStall', -0.64, 0.34, 90, seed=1),
        P('marketStall', -0.62, 0.68, 90, seed=3),
        P('flowerStall', -0.36, 0.9, 180, seed=2),
        P('crepeCart', -0.38, 0.6, 120, seed=1),
        P('northSkaters', 0.62, 0.6, -20, seed=1, reach=0.3),
        P('northYacht', 0, 0.88, 90, seed=1),
        kinded('rowboat', 0, -0.88, 2, 90),
        lamp(0.4, -0.38, 1),
        lamp(-0.42, 0.4, 0),
        P('planeTree', 0.92, 0.28, seed=4),
        P('chestnut', -0.92, -0.28, seed=6),
    )
