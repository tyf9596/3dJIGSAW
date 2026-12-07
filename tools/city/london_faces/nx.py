# -*- coding: utf-8 -*-
"""
North London's other half (level NL, game level 11): B Hampstead Heath, F Baker Street (the
detective's table), D Rain Again. The props are in src/three/props/london/north2.js (kinds `nx…`).

Panel coordinates: centre (0, 0), -1 to 1, x east, z south (toward the player).

B: Parliament Hill stands at HILL (B_HILL in the props file); the scene (`nxHeathScene`) puts its
   kite flyers on the summit and flies the dog east over the slope to the bathing pond, landing at
   (0.4, 0.22): keep x -0.1 to 0.45, z -0.1 to 0.3 clear of anything taller than 0.1. The diving
   stage stands at STAGE on the pond's north shore, the swimmers about (0.66, 0.25).
F: the scene (`nxBakerScene`) slides its glass from the footprint cast at CAST east along the
   middle of the desk to (0.3, -0.22) (keep x -0.4 to 0.4, z -0.3 to 0.2 clear), bubbles the flask
   of the chemistry set over and plays the violin (CHEM, VIOLIN in the props file).
D: the scene (`nxRainScene`) fills the puddle about PUDDLE, jumps the frog from boot to boot of the
   wellingtons at BOOTS and on into the bowler at BOWLER, sails the paper boat across the puddle,
   and raises a rainbow along z = -0.88 (keep z -0.82 to -0.95 free of anything over 0.1).
"""
import math

from shapely.geometry import LineString, Polygon

from engine import P, Panel, blob, disc, patch, polys, rect, split_holes, strip

ROADS = ('mall', 'regent', 'charing', 'lambeth', 'bishopsgate', 'albert', 'kennington', 'oxford', 'euston', 'circular', 'meridian')
NO_ROADS = {r: None for r in ROADS}

FACES = {
    'B': dict(name='Hampstead Heath', ground='#e9dfc6', edge='#b9aa8f',
              blurb='From the top of Parliament Hill the whole of London lies laid out to the south. '
                    'People swim in the Heath\'s ponds all year round, ice and all; Kenwood House '
                    'keeps a Rembrandt on its walls.'),
    'F': dict(name='Baker Street', ground='#7a4428', edge='#4e2a18',
              blurb='221B Baker Street never existed when the stories were written: the street did not '
                    'run that far. The detective kept his tobacco in a Persian slipper and his letters '
                    'pinned to the mantelpiece with a jack-knife.'),
    'D': dict(name='Rain Again', ground='#b9b4ad', edge='#8a857e',
              blurb='London is not the rainiest city in Britain, nor even in England, but it has made '
                    'the umbrella, the bowler and the wellington its own.'),
}


def Pk(name, x, z, rot=0, kind=None, **more):
    """P() for a kind whose own argument is called `kind` (lampPost, statue)."""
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


def quad(cx, cz, w, d, rot=0.0):
    """A rectangle w x d about (cx, cz), turned by rot radians: as points for `patch`."""
    c, s = math.cos(rot), math.sin(rot)
    out = []
    for x, z in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)):
        out.append((round(cx + x * c - z * s, 3), round(cz + x * s + z * c, 3)))
    return out


# ------------------------------------------------------------------ B: Hampstead Heath

HILL = (-0.38, -0.08)          # B_HILL in north2.js
STAGE = (0.58, 0.0)
POND = blob(0.58, 0.2, 0.33, 0.21, wobble=0.12, seed=4)
LAKE = blob(0.5, -0.385, 0.3, 0.135, wobble=0.1, seed=2)
LAKE_PATHS = [list(LineString(line).buffer(w / 2 - 0.02 + 0.004, quad_segs=3).exterior.coords)
              for line, w in (([(0.2, -0.3), (0.55, -0.22), (1.05, -0.2)], 0.04),
                              ([(0.12, -0.08), (0.2, -0.3), (0.06, -0.5)], 0.045))]


def face_b():
    heath = '#7fca5f'
    heath2 = '#68b950'
    rough = '#a9cf62'
    path = '#ead6a6'
    o = [
        # the Heath: grass of three greens, rough meadow, heather and gorse in drifts
        *[patch(q, heath, h=0.006) for q in minus(rect(-1, -1, 1, 1), POND, LAKE)],
        *[patch(q, heath2, h=0.008) for q in minus(blob(0.45, -0.1, 0.5, 0.25, wobble=0.15, seed=3), POND, LAKE)],
        patch(blob(-0.5, 0.75, 0.5, 0.22, wobble=0.1, seed=6), '#93d46e', h=0.008),
        *[patch(q, rough, h=0.009) for q in minus(blob(0.75, 0.62, 0.22, 0.2, wobble=0.2, seed=8), POND)],
        patch(blob(-0.85, -0.6, 0.15, 0.3, wobble=0.2, seed=9), rough, h=0.009),
        patch(blob(0.1, -0.78, 0.18, 0.12, wobble=0.25, seed=10), '#b07ad6', h=0.01),
        *[patch(q, '#b07ad6', h=0.01) for q in minus(blob(0.9, -0.2, 0.08, 0.16, wobble=0.25, seed=11), POND)],
        patch(blob(-0.08, 0.86, 0.1, 0.08, wobble=0.25, seed=12), '#e6c34a', h=0.01),
        # Kenwood's lawn running down to its lake
        *[patch(q, '#86d566', h=0.01) for q in minus(rect(0.08, -0.98, 0.92, -0.5), LAKE)],
        # the lake's grassy bank, over the kerb, the paths kept clear of it
        *[patch(q, '#6aa94c', h=0.0125) for q in minus(blob(0.5, -0.385, 0.37, 0.2, wobble=0.1, seed=2), LAKE, *LAKE_PATHS)],
        # the pond's gravel shore
        *[patch(q, '#d9c79a', h=0.009) for q in minus(blob(0.58, 0.2, 0.37, 0.25, wobble=0.12, seed=4), POND)],
        # the sandy paths that cross the Heath and its seams
        strip([(-1.05, 0.48), (-0.6, 0.46), (-0.2, 0.46), (0.1, 0.5), (0.3, 0.6), (0.6, 0.66), (1.05, 0.6)], 0.05, path, h=0.012),
        strip([(0.0, 0.5), (0.05, 0.2), (0.12, -0.08), (0.2, -0.3), (0.06, -0.5), (0.0, -1.05)], 0.045, path, h=0.012),
        strip([(0.2, -0.3), (0.55, -0.22), (1.05, -0.2)], 0.04, path, h=0.012),
        strip([(-1.05, -0.68), (-0.6, -0.68), (-0.3, -0.62), (0.06, -0.5)], 0.04, path, h=0.012),
        strip([(-0.2, 0.46), (-0.2, 0.7), (-0.22, 1.05)], 0.04, path, h=0.012),
        disc(0.58, -0.05, 0.11, '#e3cf9e', h=0.011),

        # Parliament Hill, the subject
        P('nxParliamentHill', HILL[0], HILL[1], reach=0.64),
        # Kenwood House, its lake and the bathing pond with its stage and swimmers
        P('nxKenwood', 0.5, -0.87, s=1.1, reach=0.42),
        P('nxDivingStage', STAGE[0], STAGE[1], reach=0.2),
        P('nxSwimmers', 0.66, 0.25, n=4, seed=1, rx=0.14, rz=0.07, reach=0.2),
        P('nxSwimmers', 0.5, 0.32, n=2, seed=4, rx=0.05, rz=0.025, reach=0.1),
        P('ducksAfloat', 0.45, -0.39, 20, n=3),
        P('willow', 0.94, 0.1, seed=2, s=0.75),
        P('reedBank', 0.82, 0.38, -30, length=0.2, seed=2),
        P('reedBank', 0.78, -0.45, 10, length=0.14, seed=3),
        # the fair on the lower fields
        P('nxHelterSkelter', -0.74, 0.7, reach=0.2),
        P('nxSwingBoats', -0.38, 0.72, 0, seed=2, reach=0.22),
        P('nxBunting', -0.55, 0.52, 0, length=0.66, seed=1, reach=0.34),
        P('nxBunting', -0.06, 0.74, 90, length=0.36, seed=3, reach=0.2),
        P('balloonSeller', -0.12, 0.92, seed=2),
        # the old oaks, and other trees of the Heath
        P('nxOldOak', -0.9, -0.84, seed=3, reach=0.2),
        P('nxOldOak', -0.36, -0.86, seed=1, reach=0.2),
        P('nxOldOak', 0.16, 0.66, seed=2, reach=0.2),
        P('chestnut', 0.92, -0.5, seed=3, s=0.7),
        P('cedar', 0.04, -0.94, seed=2, s=0.6),
        P('poplar', 0.95, 0.86, seed=1, s=0.6),
        P('blossomTree', -0.95, 0.2, seed=4, s=0.6),
        # the City far off, at the foot of the view
        P('nxToySkyline', 0.5, 0.88, length=0.62, reach=0.34),
        # people and animals
        P('dogWalker', -0.62, -0.68, 0, seed=3),
        P('picnic', 0.38, 0.48, 200, seed=2),
        P('deckChairs', 0.93, 0.5, -100, n=3, seed=4),
        P('squirrel', -0.02, -0.56, seed=2),
        P('urbanFox', 0.82, -0.62, seed=1),
        P('benchPeople', 0.9, -0.28, 0, seed=4),
        Pk('lampPost', 0.18, -0.52, kind=2),

        P('nxHeathScene', 0, 0, reach=1),
    ]
    return Panel('NL', 'B', o, land='#e9dfc6', ponds=[Polygon(POND), Polygon(LAKE)], style=NO_ROADS)


# ------------------------------------------------------------------ F: Baker Street

CAST = (-0.32, 0.1)            # F_CAST in north2.js
CHEM = (0.58, -0.56)           # F_CHEM
CHEM_S = 1.35                  # F_CHEM_S
VIOLIN = (0.56, 0.4, -35)      # F_VIOLIN: x, z, degrees
VIOLIN_S = 1.3                 # F_VIOLIN_S


def face_f():
    wood = '#8e4f2c'
    plank = '#7a4226'
    leather = '#2f7a55'
    gold = '#e0a83a'
    o = [patch(rect(-1, -1, 1, 1), wood, h=0.004)]
    # the desk's planks
    for i in range(1, 8):
        z = -1 + i * 0.25
        o.append(strip([(-1.02, round(z, 3)), (1.02, round(z, 3))], 0.008, plank, h=0.005))
    # the leather top with its gold tooling
    o += [
        patch(rect(-0.82, -0.82, 0.82, 0.82), leather, h=0.007),
        patch(rect(-0.79, -0.79, 0.79, 0.79), '#35875f', h=0.008),
        strip([(-0.76, -0.76), (0.76, -0.76), (0.76, 0.76), (-0.76, 0.76), (-0.76, -0.76)], 0.012, gold, h=0.009),
    ]
    for (x, z) in ((-0.76, -0.76), (0.76, -0.76), (0.76, 0.76), (-0.76, 0.76)):
        o.append(disc(x, z, 0.03, gold, h=0.01))
    # papers: a map of the river, a letter, a telegram, notes; an ink blot
    o += [
        patch(quad(0.02, 0.32, 0.34, 0.24, 0.12), '#f6ecd2', h=0.011),
        strip([(-0.13, 0.3), (-0.04, 0.38), (0.06, 0.32), (0.12, 0.38), (0.17, 0.3)], 0.03, '#8fc8e8', h=0.012),
        strip([(-0.12, 0.24), (0.16, 0.22)], 0.008, '#c9b48a', h=0.012),
        strip([(-0.05, 0.42), (-0.02, 0.2)], 0.008, '#c9b48a', h=0.012),
        strip([(0.1, 0.43), (0.08, 0.21)], 0.008, '#c9b48a', h=0.012),
        disc(0.04, 0.27, 0.014, '#e4483c', h=0.013),
        patch(quad(-0.12, -0.42, 0.22, 0.16, -0.2), '#fbf3df', h=0.011),
        patch(quad(0.2, 0.66, 0.2, 0.12, 0.3), '#f2e2b8', h=0.011),
        patch(quad(-0.66, -0.06, 0.16, 0.2, 0.15), '#fbf3df', h=0.011),
        disc(-0.5, 0.36, 0.035, '#2b2733', h=0.012),
        disc(-0.46, 0.39, 0.014, '#2b2733', h=0.012),
    ]
    o += [
        P('nxBust', -0.5, -0.5, 15, s=1.5, reach=0.36),
        P('nxChemistry', CHEM[0], CHEM[1], s=CHEM_S, reach=0.42),
        P('nxPipe', 0.04, -0.74, -10, s=1.5, reach=0.26),
        P('nxViolin', VIOLIN[0], VIOLIN[1], VIOLIN[2], s=VIOLIN_S, bow=False, reach=0.46),
        P('nxSlipper', -0.74, 0.3, 20, s=1.4, reach=0.28),
        P('nxDagger', -0.38, 0.64, -10, s=1.3, reach=0.26),
        P('nxTeacup', 0.06, 0.74, s=1.5, reach=0.22),
        P('nxFootprintCast', CAST[0], CAST[1], s=1.3, reach=0.3),
        P('nxBooks', -0.16, -0.24, 10, s=1.3, reach=0.2),
        P('nxPocketWatch', 0.3, 0.12, -20, s=1.3, reach=0.2),
        P('nxBakerScene', 0, 0, reach=1),
    ]
    return Panel('NL', 'F', o, land='#7a4428', style=NO_ROADS)


# ------------------------------------------------------------------ D: Rain Again

PUDDLE = (0.05, 0.2)           # D_PUDDLE in north2.js
BOOTS = (0.42, -0.5)           # D_BOOTS
BOWLER = (0.64, 0.3)           # D_BOWLER
BROLLY = (-0.45, -0.36)        # D_BROLLY


def face_d():
    tones = ['#c6c1b9', '#b8b2aa', '#cfc9c0', '#bfb9b0', '#b1aba3']
    o = [patch(rect(-1, -1, 1, 1), '#9f9a93', h=0.004)]
    # York stone flags, a running bond, each its own grey
    k = 0
    z = -1.0
    row = 0
    while z < 0.7:
        d = 0.3 if row % 2 == 0 else 0.26
        x = -1.0 - (0.18 if row % 2 else 0.0)
        while x < 1.0:
            w = 0.36 + 0.06 * ((k * 7) % 3)
            x0, x1 = max(-1.0, x + 0.008), min(1.0, x + w - 0.008)
            z0, z1 = z + 0.008, min(0.7, z + d - 0.008)
            if x1 - x0 > 0.03 and z1 - z0 > 0.03:
                o.append(patch(rect(round(x0, 3), round(z0, 3), round(x1, 3), round(z1, 3)), tones[k % len(tones)], h=0.007))
            x += w
            k += 1
        z += d
        row += 1
    o += [
        # the kerb, the gutter, the wet road
        patch(rect(-1, 0.7, 1, 0.78), '#dcd8d0', h=0.02),
        patch(rect(-1, 0.78, 1, 0.84), '#8a857e', h=0.006),
        patch(rect(-1, 0.84, 1, 1), '#5c5a66', h=0.005),
        strip([(-0.9, 0.93), (-0.6, 0.93)], 0.02, '#f2efe6', h=0.006),
        strip([(-0.2, 0.93), (0.1, 0.93)], 0.02, '#f2efe6', h=0.006),
        strip([(0.5, 0.93), (0.8, 0.93)], 0.02, '#f2efe6', h=0.006),
        # the wet dark of the dip where the puddle gathers, and moss in the joints
        patch(blob(PUDDLE[0], PUDDLE[1], 0.36, 0.25, wobble=0.12, seed=5), '#a19c95', h=0.008),
        strip([(-0.98, -0.1), (-0.7, -0.1)], 0.012, '#7fae5c', h=0.008),
        strip([(0.82, 0.08), (0.98, 0.08)], 0.012, '#7fae5c', h=0.008),
        disc(-0.9, 0.62, 0.03, '#7fae5c', h=0.009),

        P('nxUmbrella', BROLLY[0], BROLLY[1], reach=0.36),
        P('nxWellies', BOOTS[0], BOOTS[1], reach=0.24),
        P('nxBowler', BOWLER[0], BOWLER[1], reach=0.16),
        P('nxMac', -0.6, 0.42, 15, reach=0.22),
        P('nxThermos', -0.02, -0.66, -20, reach=0.22),
        P('nxDrain', 0.3, 0.81, reach=0.14),
        P('nxLeaves', -0.12, 0.58, 0, n=5, seed=1, reach=0.2),
        P('nxLeaves', 0.82, -0.08, 40, n=4, seed=2, reach=0.2),
        P('nxLeaves', -0.85, -0.82, 80, n=3, seed=3, reach=0.2),
        P('nxLeaves', 0.2, -0.32, 10, n=3, seed=4, reach=0.2),
        # small things on the flags
        P('nxPuddleSmall', -0.74, 0.04, 0, seed=1, reach=0.14),
        P('nxSandwichPigeon', -0.3, 0.02, -10, reach=0.14),
        P('nxGlove', 0.12, 0.6, 25, reach=0.1),
        P('nxSnail', 0.84, -0.66, 0, reach=0.16),
        P('nxConker', 0.86, 0.6, 30, reach=0.08),
        P('nxPaperBag', 0.89, 0.38, -20, reach=0.1),
        P('nxMoss', 0.3, -0.7, 0, seed=1, reach=0.08),
        P('nxMoss', -0.2, 0.42, 0, seed=2, reach=0.08),
        P('nxMoss', 0.9, 0.12, 0, seed=3, reach=0.08),
        P('nxMoss', -0.94, -0.44, 0, seed=4, reach=0.08),
        P('nxMoss', 0.46, -0.14, 0, seed=5, reach=0.08),
        P('nxRainScene', 0, 0, reach=1),
    ]
    return Panel('NL', 'D', o, land='#b9b4ad', style=NO_ROADS)


def panels():
    return [face_b(), face_f(), face_d()]
