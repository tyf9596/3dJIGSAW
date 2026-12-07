# -*- coding: utf-8 -*-
"""
South of the River's other half (level SL, game level 12): B Brixton, F Strawberries & Cream
(a still life of Wimbledon), D Richmond Park. The props are in src/three/props/london/south2.js
(kinds `sx…`).

Panel coordinates: centre (0, 0), -1 to 1, x east, z south (toward the player).

B: `lambeth` runs down x = 0 and `kennington` across z = 0, crossing in the middle. The viaduct
   stands along z = -0.8 with its iron bridge over x = 0. The scene (`sxBrixtonScene`, B_* in the
   props file) pushes its sound system from (0.42, -0.16) along the road z = 0 west to x -0.62;
   the dancers join from the pavements either side of z = 0 and dance along behind it; the fruit
   stall stands at (-0.34, -0.25) and its pineapple walks out onto the road: keep z -0.3 to 0.24
   clear of other things from x -0.9 to 0.6 (the stalls stand at z <= -0.3).

F: a still life on a cloth mown in stripes; every road is refused. The scene (`sxWimbledonScene`,
   F_* in the props file) bounces its ball from the racket head (-0.64, 0.6) over the cloth to the
   jug (0.25, -0.42), and from there into the hat (0.42, 0.28); a strawberry rolls from the bowl
   (-0.25, -0.3) to the hat; its umpire sits at (0.85, -0.05). Keep those lines clear.

D: no road. The scene (`sxRichmondScene`, D_* in the props file) holds every deer: two stags
   lock antlers at (0.02, 0.02), hinds and a fawn graze about them; the dog comes in from the west
   at z 0.42, and the herd bounds away in a line north-east and round to graze again near
   (0.62, -0.05). Keep x -0.4 to 0.95, z -0.35 to 0.5 clear of tall things.
"""
from shapely.geometry import Polygon

from engine import P, Panel, blob, disc, patch, polys, rect, split_holes, strip

AVENUE = '#b9b1c9'
ROADS = ('mall', 'regent', 'charing', 'lambeth', 'bishopsgate', 'albert', 'kennington', 'oxford', 'euston', 'circular', 'meridian')

FACES = {
    'B': dict(name='Brixton', ground='#efe2cc', edge='#b9aa8f',
              blurb='Electric Avenue was one of the first shopping streets in Britain lit by electricity. '
                    'Brixton Market sells food from the Caribbean and West Africa under its iron and glass, '
                    'and the windmill on Brixton Hill, built in 1816, still grinds flour.'),
    'F': dict(name='Strawberries & Cream', ground='#5cc04a', edge='#3f8f3a',
              blurb='At Wimbledon, the oldest tennis tournament in the world, about two million '
                    'strawberries are eaten in a fortnight, with cream. The ladies\' champion is given '
                    'a silver salver, the Venus Rosewater Dish; a hawk keeps the pigeons off the courts.'),
    'D': dict(name='Richmond Park', ground='#8fcf62', edge='#6f9f4a',
              blurb='Richmond Park was enclosed by Charles I for hunting, and six hundred red and '
                    'fallow deer still roam it. From King Henry\'s Mound a protected view runs ten miles '
                    'through a gap in the trees to the dome of St Paul\'s.'),
}


def Pk(name, x, z, rot=0, kind=None, **more):
    """P() for a kind whose own argument is called `kind` (lampPost, thamesBoat, sxStall…)."""
    o = P(name, x, z, rot, **more)
    o.setdefault('args', {})['kind'] = kind
    return o


def minus(points, *cuts):
    """The polygon `points` with the shapes `cuts` (point lists) taken out, as point lists for `patch`."""
    shape = Polygon(points)
    for c in cuts:
        shape = shape.difference(Polygon(c).buffer(0.02))
    out = []
    for poly in polys(shape):
        for simple in split_holes(poly):
            if simple.area > 2e-4:
                out.append([(round(x, 3), round(z, 3)) for x, z in simple.exterior.coords[:-1]])
    return out


# ------------------------------------------------------------------ B: Brixton

def face_b():
    pave = '#f4ead6'
    pave2 = '#e8dcc4'
    square = '#eadcc0'
    o = [
        # pavements along both roads, kerb lines; the roads themselves come from the plan
        strip([(-1.05, 0), (1.05, 0)], 0.36, pave, h=0.003),
        strip([(0, -1.05), (0, 1.05)], 0.36, pave, h=0.003),
        *[strip([(-1.05, z), (1.05, z)], 0.008, '#d8cbb3', h=0.0035) for z in (-0.105, 0.105)],
        *[strip([(x, -1.05), (x, 1.05)], 0.008, '#d8cbb3', h=0.0035) for x in (-0.105, 0.105)],
        # a zebra crossing on each arm near the junction
        *[strip([(-0.36 + i * 0.035, -0.09), (-0.36 + i * 0.035, 0.09)], 0.018, '#fffaf0', h=0.0055) for i in range(5)],
        *[strip([(0.22 + i * 0.035, -0.09), (0.22 + i * 0.035, 0.09)], 0.018, '#fffaf0', h=0.0055) for i in range(5)],
        *[strip([(-0.09, 0.22 + i * 0.035), (0.09, 0.22 + i * 0.035)], 0.018, '#fffaf0', h=0.0055) for i in range(5)],
        # the ground under the viaduct and behind it
        patch(rect(-1, -1, 1, -0.7), pave2, h=0.002),
        # Windrush Square in front of the picture house: paving in two tones, a lawn, beds
        patch(rect(0.18, -0.68, 0.98, -0.2), square, h=0.004),
        *[strip([(0.18, z), (0.98, z)], 0.006, '#d8c8ab', h=0.0045) for z in (-0.6, -0.5, -0.4, -0.3)],
        patch(blob(0.82, -0.3, 0.13, 0.07, seed=2), '#6fcf5c', h=0.008),
        patch(blob(0.82, -0.3, 0.08, 0.035, seed=3), '#ff6f9a', h=0.01),
        # the market's yard
        patch(rect(-0.98, -0.68, -0.18, -0.2), '#e6d3b4', h=0.004),
        # the lido's lawn and the windmill gardens
        patch(rect(-0.98, 0.18, -0.18, 0.98), '#7fd36a', h=0.005),
        patch(blob(-0.58, 0.9, 0.36, 0.08, seed=4), '#68c457', h=0.007),
        patch(rect(0.18, 0.18, 0.98, 0.98), '#7fd36a', h=0.005),
        patch(blob(0.66, 0.66, 0.34, 0.32, seed=5), '#68c457', h=0.007),
        strip([(0.18, 0.86), (0.4, 0.8), (0.55, 0.85)], 0.04, '#e8d9b8', h=0.009),

        # the viaduct across the top, its iron bridge over the road
        P('sxViaduct', 0, -0.8, length=2.0, gap=0.3, seed=1, reach=1.0),
        # the market and its stalls, the picture house on the square
        P('sxMarketHall', -0.57, -0.52, length=0.76, seed=2, reach=0.42),
        Pk('sxStall', -0.8, -0.27, kind='fabric', seed=1),
        Pk('sxStall', -0.57, -0.27, kind='fish', seed=2),
        P('sxCinema', 0.52, -0.5, seed=3, reach=0.3),
        P('londonPlane', 0.86, -0.56, seed=7),
        P('londonPlane', 0.24, -0.26, seed=3),
        P('pigeons', 0.6, -0.26, n=5, seed=4),
        # the lido and the windmill on its hill, the painted gable by the road
        P('sxLido', -0.56, 0.56, length=0.7, width=0.3, seed=3, reach=0.45),
        P('sxWindmill', 0.66, 0.64, seed=2, reach=0.34),
        P('sxMural', 0.3, 0.32, seed=1, reach=0.24),
        # the street: a bus at its stop on Brixton Road, a phone box, lamps
        P('bus', 0.05, 0.62, -90, seed=6),
        P('phoneBox', -0.14, 0.18, 90, seed=3),
        P('pillarBox', 0.14, -0.66),
        Pk('lampPost', -0.14, -0.62, kind=3),
        Pk('lampPost', 0.14, 0.86, kind=3),
        Pk('lampPost', -0.9, 0.14, kind=1),

        P('sxBrixtonScene', 0, 0, reach=1),
    ]
    return Panel('SL', 'B', o, land='#efe2cc', keep=[], style={})


# ------------------------------------------------------------------ F: Strawberries & Cream

def face_f():
    g1 = '#5cc04a'
    g2 = '#4cb03f'
    chalk = '#fffaf0'
    o = [patch(rect(-0.94, -0.94, 0.94, 0.94), g1, h=0.004)]
    # the cloth mown in stripes, as a court is
    for i in range(8):
        if i % 2:
            x0 = -0.94 + i * 0.235
            o.append(patch(rect(round(x0, 3), -0.94, round(x0 + 0.235, 3), 0.94), g2, h=0.005))
    # the court's lines: doubles and singles side lines, base lines, service lines, centre line
    for x in (-0.78, 0.78):
        o.append(strip([(x, -0.86), (x, 0.86)], 0.022, chalk, h=0.007))
    for x in (-0.6, 0.6):
        o.append(strip([(x, -0.86), (x, 0.86)], 0.018, chalk, h=0.007))
    for z in (-0.86, 0.86):
        o.append(strip([(-0.78, z), (0.78, z)], 0.026, chalk, h=0.007))
    for z in (-0.42, 0.42):
        o.append(strip([(-0.6, z), (0.6, z)], 0.018, chalk, h=0.007))
    o.append(strip([(0, -0.42), (0, 0.42)], 0.018, chalk, h=0.007))
    o += [strip([(0, -0.86), (0, -0.82)], 0.018, chalk, h=0.007), strip([(0, 0.82), (0, 0.86)], 0.018, chalk, h=0.007)]
    # the hem of the cloth, purple and green
    o += [strip([(-0.95, -0.95), (0.95, -0.95), (0.95, 0.95), (-0.95, 0.95), (-0.95, -0.95)], 0.03, '#5d2a8c', h=0.006)]
    o += [strip([(-0.92, -0.92), (0.92, -0.92), (0.92, 0.92), (-0.92, 0.92), (-0.92, -0.92)], 0.012, '#1f7a3d', h=0.006)]
    o += [
        P('sxStrawberryBowl', -0.25, -0.3, reach=0.3),
        P('sxCreamJug', 0.25, -0.42, 20, reach=0.16),
        P('sxSalver', 0.66, -0.64, -12, reach=0.32),
        P('sxRacket', -0.35, 0.52, 15, reach=0.55),
        P('sxBallTin', 0.6, 0.76, -10, reach=0.32),
        P('sxStrawHat', 0.42, 0.28, 30, reach=0.27),
        P('sxRainCover', -0.75, 0.02, -90, length=1.7, depth=0.3, reach=0.9),
        P('sxHawk', 0.12, 0.66, -30, seed=1),
        P('sxTowel', 0.05, -0.8, 8, seed=1),
        P('sxWimbledonScene', 0, 0, reach=1),
    ]
    return Panel('SL', 'F', o, land='#c98f5e', style={r: None for r in ROADS})


# ------------------------------------------------------------------ D: Richmond Park

D_POND = blob(0.58, 0.58, 0.26, 0.17, wobble=0.14, seed=3)


def face_d():
    grass = '#8fcf62'
    grass2 = '#7cc257'
    rough = '#b5d872'
    track = '#e8d4a8'
    o = [
        # grass of three greens: rough tussocks, mown rides, the plantation's lawns
        patch(blob(-0.4, -0.3, 0.55, 0.45, wobble=0.12, seed=2), grass2, h=0.006),
        patch(blob(0.2, 0.1, 0.5, 0.35, wobble=0.15, seed=4), rough, h=0.006),
        patch(blob(-0.6, 0.5, 0.35, 0.3, wobble=0.12, seed=6), grass2, h=0.007),
        *[patch(q, '#9ad86c', h=0.007) for q in minus(blob(0.58, 0.58, 0.4, 0.32, wobble=0.12, seed=3), D_POND)],
        # the Tamsin Trail along the south, the ride up to the mound
        strip([(-1.05, 0.78), (-0.6, 0.74), (-0.2, 0.84), (0.1, 0.92), (0.3, 1.05)], 0.07, track, h=0.009),
        strip([(0.3, -1.05), (0.42, -0.8), (0.5, -0.66)], 0.05, track, h=0.009),
        # bracken beds, russet and green
        patch(blob(-0.85, 0.6, 0.16, 0.1, seed=7), '#c8742e', h=0.008),
        patch(blob(-0.22, -0.8, 0.2, 0.1, seed=8), '#b8642a', h=0.008),
        patch(blob(0.12, 0.58, 0.14, 0.09, seed=9), '#c8742e', h=0.008),

        # the oaks: the ancient one, the stag-headed one, a young one by the mound
        P('sxOak', -0.55, -0.5, seed=1, kind='ancient', reach=0.5),
        P('sxOak', -0.8, 0.12, seed=2, kind='stag', reach=0.42),
        P('sxOak', 0.05, -0.72, seed=3, kind='young', reach=0.3),
        # King Henry's Mound, its telescope, the hedge with the gap and the dome far off
        P('sxMound', 0.6, -0.7, reach=0.36),
        # the Isabella Plantation: azaleas round the pond, a bridge
        P('sxAzaleas', 0.58, 0.58, seed=1, reach=0.45),
        # bracken and parakeets, cyclists on the trail
        P('sxBracken', -0.85, 0.6, seed=1, reach=0.2),
        P('sxBracken', -0.22, -0.8, seed=2, w=0.36, reach=0.22),
        P('sxBracken', 0.12, 0.58, seed=3, reach=0.16),
        P('sxParakeets', -0.55, -0.5, seed=1, r=0.42, y=0.74, perch=0.6, reach=0.55),
        P('sxCyclist', 0, 0, seed=1, reach=1),
        P('sxLog', -0.38, 0.58, 20, seed=1, reach=0.3),
        P('squirrel', -0.3, -0.25, seed=5),

        P('sxRichmondScene', 0, 0, reach=1),
    ]
    return Panel('SL', 'D', o, land='#8fcf62', ponds=[Polygon(D_POND)], keep=[], style={r: None for r in ROADS})


def panels():
    return [face_b(), face_f(), face_d()]
