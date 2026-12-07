# -*- coding: utf-8 -*-
"""
Westminster's other half (level WM, game level 7): R the Embankment, F the South Bank and the
London Eye, D Afternoon Tea. The props are in src/three/props/london/westminster2.js (kinds `wx…`).

Panel coordinates: centre (0, 0), -1 to 1, x east, z south (toward the player).

R: the Thames lies over the south-west corner, its north bank curving from (-1, 0.58) through
   (-0.3, 0.67) to (0.17, 1); `charing` comes down x = 0 to z 0.4.
   The little scene (`wxEmbankmentScene`) knows where the Needle, the hotel door and the tube are
   (R_NEEDLE, R_DOOR, R_TUBE in the props file): keep them in step. Its commuters walk from the
   hotel door (-0.42, -0.6) down to (-0.42, -0.48), across to (-0.17, -0.4), down the west
   pavement x = -0.17 to z 0.24 and east across the road into the tube at (0.18, 0.24): nothing
   may stand on that line. The busker stands at (0.13, 0.63), his sheets fly west onto the east
   sphinx about (-0.08, 0.64).
"""
import math

from shapely.geometry import Polygon

from engine import P, Panel, blob, disc, patch, rect, strip

AVENUE = '#b9b1c9'

FACES = {
    'R': dict(name='The Embankment', ground='#efe2c8', edge='#b9aa8f',
              blurb="Cleopatra's Needle is 3,500 years old and came to London in 1878 in an iron "
                    'cylinder towed by a ship; it was nearly lost in a storm in the Bay of Biscay.'),
    'F': dict(name='The South Bank', ground='#eee3cf', edge='#b9aa8f',
              blurb='The London Eye was built for the year 2000 and meant to stand for five years. '
                    'It turns so slowly that people step on and off while it moves.'),
    'D': dict(name='Afternoon Tea', ground='#b9773f', edge='#8a5530',
              blurb='Afternoon tea is said to have begun in the 1840s with a duchess who grew '
                    'hungry between lunch and a late dinner, and asked for tea and cake at four.'),
}


def Pk(name, x, z, rot=0, kind=None, **more):
    """P() for a kind whose own argument is called `kind` (lampPost, thamesBoat, statue)."""
    o = P(name, x, z, rot, **more)
    o.setdefault('args', {})['kind'] = kind
    return o


def ring(cx, cz, r0, r1, n=16):
    """An annulus as quads, for `patch`."""
    out = []
    for i in range(n):
        a = i / n * math.tau
        b = (i + 1) / n * math.tau
        out.append([(round(cx + math.sin(a) * r0, 3), round(cz + math.cos(a) * r0, 3)),
                    (round(cx + math.sin(a) * r1, 3), round(cz + math.cos(a) * r1, 3)),
                    (round(cx + math.sin(b) * r1, 3), round(cz + math.cos(b) * r1, 3)),
                    (round(cx + math.sin(b) * r0, 3), round(cz + math.cos(b) * r0, 3))])
    return out


# ------------------------------------------------------------------ R: the Embankment

def face_r():
    lawn = '#7fd36a'
    lawn2 = '#68c457'
    path = '#eadcbf'
    o = [
        # the ground: the station forecourt in granite setts, a ring round the cross; the
        # Embankment road along the river and the granite walk on the wall; the gardens east of
        # Villiers Street with their lawns, beds and gravel; the strip of garden west of it
        patch(rect(-0.72, -0.62, -0.1, -0.2), '#e4d8c2', h=0.006),
        patch(rect(-0.7, -0.6, -0.12, -0.22), '#ece2cf', h=0.007),
        *[patch(q, '#d9cbb0', h=0.008) for q in ring(-0.64, -0.45, 0.1, 0.125)],
        strip([(-1.05, 0.3), (-0.6, 0.31), (-0.3, 0.355), (-0.1, 0.42), (0.3, 0.435), (1.05, 0.44)], 0.13, AVENUE, h=0.004),
        strip([(-1.05, 0.25), (-0.6, 0.255), (-0.3, 0.3), (-0.1, 0.36), (0.3, 0.375), (1.05, 0.38)], 0.012, '#f6ecd9', h=0.006),
        strip([(-1.05, 0.49), (-0.6, 0.5), (-0.3, 0.55), (0.0, 0.66), (0.12, 0.8), (0.2, 1.05)], 0.1, '#ded3c1', h=0.006),
        # Embankment Gardens (north of the road, east of the street)
        patch(rect(0.14, -0.6, 0.98, 0.33), '#efe4cf', h=0.005),
        patch(rect(0.18, -0.56, 0.94, 0.29), lawn, h=0.009),
        patch(rect(0.24, -0.5, 0.88, 0.23), lawn2, h=0.011),
        strip([(0.14, -0.1), (0.98, -0.1)], 0.07, path, h=0.013),
        strip([(0.55, -0.6), (0.55, 0.33)], 0.06, path, h=0.013),
        disc(0.55, -0.1, 0.21, path, h=0.014),
        disc(0.55, -0.1, 0.17, '#e2d2b2', h=0.015),
        patch(rect(0.24, -0.5, 0.48, -0.17), '#ff8fb0', h=0.013),
        patch(rect(0.27, -0.47, 0.45, -0.2), '#ff6f9a', h=0.015),
        patch(rect(0.62, 0.0, 0.88, 0.23), '#ffd24d', h=0.013),
        patch(rect(0.65, 0.03, 0.85, 0.2), '#ffb43c', h=0.015),
        # the garden by the station (west of Villiers Street), a bed of tulips at its foot
        patch(rect(-0.68, -0.16, -0.26, 0.2), lawn, h=0.009),
        patch(rect(-0.64, -0.12, -0.3, 0.16), lawn2, h=0.011),
        strip([(-0.68, 0.02), (-0.26, 0.02)], 0.05, path, h=0.013),
        patch(rect(-0.62, 0.12, -0.32, 0.18), '#e4483c', h=0.014),
        # the river walk east of the Needle: a lawn strip with its trees and the memorial
        patch(rect(0.22, 0.52, 1.0, 1.0), lawn, h=0.009),
        patch(rect(0.3, 0.58, 0.95, 0.94), lawn2, h=0.011),
        strip([(0.18, 0.76), (1.05, 0.76)], 0.06, path, h=0.013),

        # the station, the cross in its forecourt, the cab rank and the pigeons
        P('wxCharingCross', -0.42, -0.72, reach=0.75),
        P('wxEleanorCross', -0.64, -0.45, s=1.15, reach=0.12),
        P('cab', -0.36, -0.29, 0, seed=2),
        P('pigeons', -0.58, -0.28, 30, n=4, seed=3),
        # the railway and its footbridges out over the river, the Needle on the wall, the
        # paddle steamer moored under it
        P('wxHungerford', -0.84, 0.385, bank=0.195, reach=0.7),
        P('wxNeedle', -0.3, 0.58, -22.6, s=0.9, reach=0.4),
        P('wxPaddleSteamer', -0.45, 0.82, -15.6, reach=0.26),
        Pk('thamesBoat', -0.08, 0.92, -40, kind='clipper', seed=2, reach=0.2),
        # Villiers Street: a bus at the stop, a phone box, the tube by the river
        P('bus', 0.12, -0.18, -90, seed=4),
        P('phoneBox', -0.31, 0.1, 90, seed=1),
        P('pillarBox', 0.13, -0.42),
        P('wxEmbankmentStation', 0.26, 0.24, -90, s=1.4, reach=0.3),
        Pk('lampPost', -0.56, 0.53, kind=0),
        Pk('lampPost', 0.02, 0.76, kind=0),
        Pk('lampPost', -0.17, -0.55, kind=1),
        # the gardens: the bandstand and its audience, beds, the old water gate, trees
        P('wxBandstand', 0.55, -0.1, seed=2, reach=0.18),
        P('deckChairs', 0.82, -0.3, -30, n=3, seed=1),
        P('deckChairs', 0.3, 0.12, 150, n=2, seed=4),
        P('wxWatergate', -0.47, -0.05, s=1.0, reach=0.15),
        P('londonPlane', 0.25, -0.35, seed=1),
        P('londonPlane', 0.86, 0.15, seed=4),
        P('chestnut', 0.85, -0.47, seed=2),
        P('blossomTree', -0.6, 0.12, seed=1, s=0.75),
        P('squirrel', 0.7, 0.2, seed=2),
        P('terrace', 0.56, -0.84, length=0.84, n=4, seed=3, style='victorian'),
        # the river walk: plane trees, a bench, the eagle on its pylon, a fox about its business
        P('londonPlane', 0.42, 0.88, seed=6),
        P('poplar', 0.95, 0.88, seed=1, s=0.8),
        P('wxEagle', 0.68, 0.64, reach=0.12),
        Pk('lampPost', 0.9, 0.6, kind=2),
        P('benchPeople', 0.42, 0.62, 180, seed=2),
        P('urbanFox', 0.25, 0.9, -60, seed=1),

        P('wxEmbankmentScene', 0, 0, reach=1),
    ]
    return Panel('WM', 'R', o, land='#efe2c8', keep=[], style={})


# ------------------------------------------------------------------ F: the South Bank

def face_f():
    """
    The river comes in along the north edge east of the road (a pond of ours, meeting the
    Thames on T); the Eye stands in its edge at (0.5, -0.74). The scene (`wxEyeScene`, which
    knows F_EYE and F_CHILD) needs the air clear between the child at (0.24, -0.46), the crowd
    at (0.5, -0.52) and the wheel, and above the wheel to the north-west.
    """
    lawn = '#7fd36a'
    lawn2 = '#68c457'
    walk = '#e3d6bf'
    river = [(0.13, -1.05), (1.05, -1.05), (1.05, -0.66), (0.86, -0.63), (0.6, -0.665), (0.32, -0.685), (0.15, -0.74)]
    o = [
        # the Queen's Walk along the river and across the road; Jubilee Gardens; the beach
        strip([(-1.05, -0.4), (1.05, -0.4)], 0.1, walk, h=0.007),
        strip([(-1.05, -0.455), (1.05, -0.455)], 0.01, '#cdbf9f', h=0.008),
        patch(rect(0.14, -0.3, 0.98, 0.44), lawn, h=0.009),
        patch(rect(0.2, -0.24, 0.92, 0.38), lawn2, h=0.011),
        strip([(0.14, 0.08), (0.98, 0.08)], 0.06, walk, h=0.013),
        disc(0.55, 0.08, 0.2, walk, h=0.014),
        patch(rect(0.2, 0.26, 0.4, 0.36), '#ff8fb0', h=0.014),
        patch(rect(0.72, -0.22, 0.9, -0.1), '#b594ff', h=0.014),
        patch([(0.74, -0.63), (1.0, -0.62), (1.0, -0.5), (0.8, -0.52)], '#ecd29a', h=0.008),
        # the concrete of the Southbank Centre and the forecourt of County Hall
        patch(rect(-0.98, 0.2, -0.14, 0.98), '#dcd5cb', h=0.006),
        patch(rect(-0.92, -0.5, -0.14, -0.46), '#e9dfcb', h=0.007),
        patch(rect(0.12, 0.56, 0.98, 0.98), '#d8d0c4', h=0.006),
        # a second paving tone: the square between County Hall and the Southbank Centre laid in
        # warm flags with pale joints, and the strip along the bottom in a cooler stone
        patch(rect(-0.98, -0.32, -0.14, 0.24), '#e4d3b5', h=0.008),
        *[strip([(-0.98, round(z, 3)), (-0.14, round(z, 3))], 0.008, '#f3e9d6', h=0.009) for z in (-0.2, -0.08, 0.04, 0.16)],
        *[strip([(round(x, 3), -0.32), (round(x, 3), 0.24)], 0.008, '#f3e9d6', h=0.009) for x in (-0.84, -0.7, -0.56, -0.42, -0.28)],
        patch(rect(-0.98, 0.68, -0.14, 0.98), '#cdd2d8', h=0.008),
        patch(rect(0.12, 0.88, 0.98, 0.98), '#e4d3b5', h=0.008),

        # the Eye, County Hall, the beach and its sculptor
        P('wxLondonEye', 0.5, -0.74, reach=0.6),
        P('wxCountyHall', -0.52, -0.72, reach=0.45),
        P('wxSandcastle', 0.88, -0.56, s=0.8, reach=0.14),
        # Jubilee Gardens: the carousel, performers, a balloon seller, trees
        P('wxCarousel', 0.55, 0.08, seed=1, reach=0.2),
        P('sqLivingStatue', -0.86, -0.12),
        # the square: the queue for the Eye at its booth, the bubble man, a busker, the food market
        P('wxEyeQueue', -0.42, -0.36, seed=1, reach=0.22),
        P('wxBubbles', -0.6, -0.18, reach=0.25),
        P('wzBusker', -0.22, -0.02, -20, seed=2),
        P('wxFoodMarket', -0.56, 0.08, reach=0.33),
        P('wxSkatePark', -0.56, 0.84, seed=1, reach=0.36),
        P('wzChestnutCart', 0.3, 0.93, seed=2),
        P('painter', 0.24, -0.14, 160, seed=1),
        P('balloonSeller', 0.86, -0.14, -30, seed=2),
        # the riverside walk: plane trees of every size, and lamps between them
        P('londonPlane', -0.92, -0.36, seed=2, s=1.15),
        P('londonPlane', -0.72, -0.4, seed=7, s=0.8),
        P('londonPlane', -0.2, -0.34, seed=5, s=0.95),
        P('londonPlane', 0.98, -0.38, seed=3, s=0.7),
        Pk('lampPost', -0.82, -0.47, kind=0),
        Pk('lampPost', -0.3, -0.47, kind=2),
        P('chestnut', 0.88, 0.32, seed=3, s=0.8),
        P('blossomTree', 0.22, 0.3, seed=2, s=0.7),
        Pk('lampPost', -0.6, -0.47, kind=1),
        Pk('lampPost', 0.14, -0.46, kind=1),
        Pk('lampPost', 0.14, 0.5, kind=3),
        # the Southbank Centre's undercroft and the book market under the bridge
        P('wxUndercroft', -0.55, 0.47, seed=2, reach=0.42),
        P('wxBookMarket', 0.55, 0.74, seed=1, reach=0.4),
        # the road down from Westminster Bridge
        P('bus', 0.05, 0.3, -90, seed=6),
        P('cab', -0.05, -0.12, 90, seed=3),
        P('phoneBox', -0.17, 0.12, 90, seed=3),
        P('pigeons', -0.22, 0.25, 0, n=5, seed=6),

        P('wxEyeScene', 0, 0, reach=1),
    ]
    return Panel('WM', 'F', o, land='#eee3cf', ponds=[Polygon(river)], keep=[], style={})


# ------------------------------------------------------------------ D: Afternoon Tea

def face_d():
    """
    A still life on a lace cloth over a polished table; `regent` is refused. The scene
    (`wxTeaScene`) holds the teapot (0.42, -0.42), the cup (0.42, 0), the sugar bowl (0.78, -0.04)
    and the side plate (-0.1, 0.2); its mouse runs from the newspaper tent at (-0.62, 0.56) to the
    plate and back: keep that line clear.
    """
    lace = '#fbf6ec'
    lace2 = '#efe3cc'
    o = [patch(rect(-0.86, -0.86, 0.86, 0.86), lace, h=0.004)]
    # the scalloped lace edge, all round
    n = 14
    for i in range(n + 1):
        t = -0.86 + 1.72 * i / n
        for (x, z) in ((t, -0.86), (t, 0.86), (-0.86, t), (0.86, t)):
            o.append(disc(round(x, 3), round(z, 3), 0.065, lace, h=0.004))
            o.append(disc(round(x, 3), round(z, 3), 0.024, lace2, h=0.005))
    # a border of openwork inside the edge, rosettes in the field
    for i in range(12):
        t = -0.72 + 1.44 * i / 11
        for (x, z) in ((t, -0.74), (t, 0.74), (-0.74, t), (0.74, t)):
            o.append(disc(round(x, 3), round(z, 3), 0.016, lace2, h=0.005))
    for (x, z, r) in ((0.0, -0.62, 0.12), (-0.05, 0.42, 0.1), (0.68, 0.7, 0.09), (-0.78, 0.0, 0.08), (0.08, -0.12, 0.13)):
        o += [patch(q, lace2, h=0.005) for q in ring(x, z, r * 0.7, r, 14)]
        o.append(disc(x, z, r * 0.3, lace2, h=0.005))
    o += [
        P('wxCakeStand', -0.45, -0.35, reach=0.32),
        P('wxMilkJug', 0.12, 0.36, 200),
        P('wxCreamJam', 0.22, 0.66, reach=0.15),
        P('wxStrainer', 0.8, -0.32, 150),
        P('wxNewspaper', -0.62, 0.56, reach=0.22),
        # the rest of the tea: scones under a napkin, sweet peas, honey and its bee, the other
        # cup with a lipstick mark, finger sandwiches, a dropped jam spoon, a pocket watch at four
        P('wxSconeBasket', 0.02, -0.62, reach=0.2),
        P('wxSweetPeas', 0.74, -0.76, reach=0.12),
        P('wxHoneyPot', 0.05, -0.2, reach=0.12),
        P('wxSecondCup', 0.74, 0.3, reach=0.12),
        P('wxFingerSandwiches', 0.56, 0.66, reach=0.18),
        P('wxJamSpoon', -0.02, 0.6, reach=0.14),
        P('wxPocketWatch', 0.84, 0.86, 90, reach=0.12),
        P('wxTeaScene', 0, 0, reach=1),
    ]
    return Panel('WM', 'D', o, style={r: None for r in ('mall', 'regent', 'charing', 'lambeth', 'bishopsgate', 'albert', 'kennington', 'oxford', 'euston', 'circular', 'meridian')})


def panels():
    return [face_r(), face_f(), face_d()]
