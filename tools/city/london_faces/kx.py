# -*- coding: utf-8 -*-
"""
Kensington & Chelsea's other half (level KE, game level 9): B Notting Hill, F Chelsea and the
Flower Show, D Battersea. The props are in src/three/props/london/kensington2.js (kinds `kx…`).

Panel coordinates: centre (0, 0), -1 to 1, x east, z south (toward the player).

B: no road of the plan crosses it. The carnival (`kxCarnivalScene`, B_* in the props file)
   comes along the cross street z = -0.1 from the west edge, round the corner at (0.4, 0) and
   down Portobello Road x = 0.42 (B_ROUTE: keep the 0.2 road and 0.06 either side clear); the
   float stops near (0.42, 0.34), dancers to (0.42, 0.9). The sound system stands at
   (0.75, -0.05); the cat's window box is on the Portobello row at (0.684, 0.651).

F: the Thames runs along the south edge (z 0.58 to 1); `albert` comes down x = 0 onto the
   Albert Bridge. The scene (`kxFlowerShowScene`, F_* in the props file) walks its judge from
   (0.5, 0.14) to (0.44, 0.06), plants a medal at (0.405, 0.06) by the cottage garden at
   (0.26, 0.02), walks on to (0.62, 0.2) by its vegetable table at (0.62, 0.27); the marrow rolls
   south to (0.62, 0.405) where the pensioner at (0.7, 0.44) stops it: keep x 0.4 to 0.72,
   z 0.05 to 0.46 clear. Its bees fly over the cottage garden at height 0.12.

D: the Thames is just past the north edge; `albert` comes down x = 0 from the Albert Bridge.
   The power station stands at (0.5, -0.12), the dogs' home at (0.5, 0.66) turned to face north
   (D_PS, D_HOME in the props file: keep them in step). The scene (`kxBatterseaScene`) runs its
   dogs out of the lodge door (0.5, 0.67), north through the gate (0.5, 0.46) to (0.5, 0.33) and
   east along the forecourt to x 0.6 to 0.92, z 0.32 to 0.36: keep x 0.1 to 0.98, z 0.2 to 0.4
   clear. Its balloon drifts in from the west at height 0.5 along z 0.3, over the lake.
"""
import math

from shapely.geometry import Polygon

from engine import P, Panel, blob, disc, patch, polys, rect, split_holes, strip

AVENUE = '#b9b1c9'

FACES = {
    'B': dict(name='Notting Hill', ground='#f1e6d2', edge='#b9aa8f',
              blurb='Portobello Road market has sold antiques, fruit and records for over a hundred '
                    'years. Every August the Notting Hill Carnival, begun by Caribbean Londoners in '
                    'the sixties, fills the streets with steel bands and feathered costumes.'),
    'F': dict(name='Chelsea & the Flower Show', ground='#eee4d0', edge='#b9aa8f',
              blurb='The Chelsea Pensioners are old soldiers who live in the Royal Hospital, built by '
                    'Wren for Charles II; every May the Flower Show fills its grounds. The pink Albert '
                    'Bridge was nicknamed the Trembling Lady: soldiers were told to break step on it.'),
    'D': dict(name='Battersea Power Station', ground='#efe2c8', edge='#b9aa8f',
              blurb='Battersea Power Station burned coal for fifty years and made a fifth of '
                    "London's electricity. Its four white chimneys are the most famous on any "
                    'album cover; the dogs\' home next door has taken in stray dogs since 1871.'),
}


def Pk(name, x, z, rot=0, kind=None, **more):
    """P() for a kind whose own argument is called `kind` (lampPost, thamesBoat, statue)."""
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


# ------------------------------------------------------------------ D: Battersea

D_LAKE = blob(-0.52, 0.22, 0.34, 0.24, wobble=0.12, seed=3)


def face_d():
    lawn = '#7fd36a'
    lawn2 = '#68c457'
    lawn3 = '#93dc78'
    gravel = '#e8d9b8'
    walk = '#e3d6bf'
    o = [
        # the river walk along the north edge, its wall, and the apron of the power station
        strip([(-1.05, -0.93), (-0.1, -0.93)], 0.1, walk, h=0.006),
        strip([(0.1, -0.93), (1.05, -0.93)], 0.1, walk, h=0.006),
        strip([(-1.05, -0.985), (-0.1, -0.985)], 0.025, '#cdbf9f', h=0.009),
        strip([(0.1, -0.985), (1.05, -0.985)], 0.025, '#cdbf9f', h=0.009),
        patch(rect(0.1, -0.86, 0.98, 0.42), '#e2d2bb', h=0.005),
        patch(rect(0.14, 0.18, 0.96, 0.4), '#efe3cc', h=0.007),
        *[strip([(0.14, z), (0.96, z)], 0.008, '#d8c8ad', h=0.008) for z in (0.24, 0.3, 0.36)],
        patch(rect(0.12, -0.84, 0.96, -0.5), '#d6c7b3', h=0.006),
        # Battersea Park: lawns of three greens, gravel drives, beds; the lake has a pond of its own
        *[patch(q, lawn, h=0.008) for q in minus(rect(-0.98, -0.86, -0.11, 0.98), D_LAKE)],
        patch(blob(-0.6, -0.5, 0.34, 0.26, wobble=0.1, seed=2), lawn2, h=0.01),
        patch(blob(-0.3, 0.72, 0.22, 0.18, wobble=0.1, seed=5), lawn3, h=0.01),
        *[patch(q, gravel, h=0.009) for q in minus(blob(-0.52, 0.22, 0.42, 0.31, wobble=0.12, seed=3), D_LAKE)],
        strip([(-0.11, -0.2), (-0.45, -0.24), (-0.55, -0.45), (-0.55, -0.6)], 0.05, gravel, h=0.012),
        strip([(-0.98, -0.1), (-0.7, -0.12), (-0.4, -0.12), (-0.11, -0.05)], 0.05, gravel, h=0.012),
        strip([(-0.11, 0.6), (-0.4, 0.58), (-0.7, 0.58), (-0.98, 0.62)], 0.05, gravel, h=0.012),
        disc(-0.55, -0.62, 0.21, gravel, h=0.012),
        disc(-0.55, -0.62, 0.17, '#f1e6cf', h=0.013),
        patch(blob(-0.2, -0.62, 0.07, 0.12, seed=4), '#ff6f9a', h=0.014),
        patch(blob(-0.88, -0.36, 0.07, 0.1, seed=6), '#ffcb47', h=0.014),
        patch(blob(-0.88, 0.74, 0.08, 0.06, seed=7), '#b594ff', h=0.014),

        # the power station, its cranes, the dogs' home
        P('kxPowerStation', 0.5, -0.12, reach=0.66),
        P('kxCrane', 0.93, -0.82, seed=2, h=0.78, jib=0.3, aim=3.14, swing=0.35, reach=0.36),
        P('kxCrane', 0.17, -0.8, seed=5, h=0.7, jib=0.3, aim=-0.35, swing=0.35, reach=0.36),
        P('kxDogsHome', 0.5, 0.66, 180, reach=0.3),
        P('chestnut', 0.9, 0.62, seed=4, s=0.8),
        P('londonPlane', 0.18, 0.74, seed=6),
        P('kxViaduct', 0, 0.92, length=2.0, road=0, seed=2, reach=1.0),
        Pk('lampPost', 0.14, 0.46, kind=3),
        Pk('lampPost', 0.96, 0.46, kind=3),
        # the road: a bus at its stop, a cab coming and going
        P('bus', 0.0, 0.55, -90, seed=3),
        P('cab', 0.04, -0.1, 0, seed=2, path=[[0, -0.7], [0, 0.25]]),
        # the park: the pagoda by the river, the lake and its boats, trees of five kinds, people
        P('kxPagoda', -0.55, -0.62, reach=0.24),
        P('kxParkBoat', -0.5, 0.22, seed=1, rx=0.15, rz=0.08, reach=0.24),
        P('kxParkBoat', -0.78, 0.1, 90, seed=0, reach=0.1),
        P('kxParkBoat', -0.76, 0.36, 80, seed=2, reach=0.1),
        P('ducksAfloat', -0.3, 0.38, -30, n=3),
        P('willow', -0.92, 0.5, seed=2, s=0.8),
        P('chestnut', -0.2, -0.36, seed=1, s=0.85),
        P('londonPlane', -0.88, -0.66, seed=2),
        P('poplar', -0.25, -0.86, seed=3, s=0.8),
        P('cedar', -0.86, -0.1, seed=1, s=0.75),
        P('blossomTree', -0.16, 0.74, seed=2, s=0.7),
        P('dogWalker', -0.32, -0.12, 0, seed=2),
        P('picnic', -0.66, 0.68, 10, seed=3),
        P('deckChairs', -0.24, 0.6, 200, n=3, seed=2),
        P('squirrel', -0.4, -0.38, seed=3),
        Pk('lampPost', -0.2, -0.9, kind=0),
        Pk('lampPost', -0.85, -0.9, kind=0),
        Pk('lampPost', 0.55, -0.9, kind=0),

        P('kxBatterseaScene', 0, 0, reach=1),
    ]
    return Panel('KE', 'D', o, land='#efe2c8', ponds=[Polygon(D_LAKE)],
                 keep=[], style={})


# ------------------------------------------------------------------ F: Chelsea

def face_f():
    lawn = '#7fd36a'
    lawn2 = '#68c457'
    show = '#8fdc74'
    gravel = '#eadcbf'
    o = [
        # the Embankment along the river, its kerbs, the river walk
        strip([(-1.05, 0.49), (1.05, 0.49)], 0.09, AVENUE, h=0.004),
        strip([(-1.05, 0.435), (-0.1, 0.435)], 0.014, '#f6ecd9', h=0.006),
        strip([(0.1, 0.435), (1.05, 0.435)], 0.014, '#f6ecd9', h=0.006),
        # the show ground: the hospital's South Grounds, gravel ways, a bed by every garden
        patch(rect(0.1, -0.46, 0.98, 0.42), show, h=0.007),
        patch(rect(0.1, -0.5, 0.98, -0.46), '#d9c9a6', h=0.007),
        strip([(0.45, -0.46), (0.45, 0.42)], 0.07, gravel, h=0.01),
        strip([(0.1, 0.16), (0.98, 0.16)], 0.06, gravel, h=0.01),
        strip([(0.5, 0.42), (0.75, 0.42)], 0.04, gravel, h=0.01),
        patch(rect(0.5, 0.2, 0.7, 0.34), '#e8dcc0', h=0.009),
        patch(blob(0.88, 0.1, 0.07, 0.04, seed=3), '#ff6f9a', h=0.011),
        patch(blob(0.15, -0.44, 0.05, 0.02, seed=4), '#ffcb47', h=0.011),
        # Cheyne Walk's gardens: lawns, beds, a path along the houses
        patch(rect(-0.98, -0.02, -0.12, 0.4), lawn, h=0.008),
        patch(blob(-0.55, 0.2, 0.3, 0.12, wobble=0.1, seed=2), lawn2, h=0.01),
        strip([(-0.98, 0.0), (-0.12, 0.0)], 0.05, gravel, h=0.011),
        strip([(-0.55, 0.0), (-0.55, 0.42)], 0.04, gravel, h=0.011),
        disc(-0.55, 0.22, 0.07, gravel, h=0.012),
        patch(blob(-0.82, 0.2, 0.08, 0.05, seed=5), '#e4483c', h=0.012),
        patch(blob(-0.3, 0.32, 0.08, 0.04, seed=6), '#b594ff', h=0.012),

        # the Royal Hospital, the show: the Great Pavilion and four gardens
        P('kxRoyalHospital', 0.54, -0.64, s=1.12, reach=0.56),
        P('kxMarquee', 0.73, -0.1, reach=0.3),
        P('kxShowGarden', 0.26, -0.3, kind='japanese', seed=1, reach=0.18),
        P('kxShowGarden', 0.26, 0.02, kind='cottage', seed=2, reach=0.18),
        P('kxShowGarden', 0.27, 0.3, kind='modern', seed=3, reach=0.18),
        P('kxShowGarden', 0.86, 0.28, kind='south', seed=4, reach=0.18),
        Pk('lampPost', 0.14, 0.42, kind=2),
        # the bridge and the river: houseboats off Cheyne Walk, rowers east of the bridge
        P('kxAlbertBridge', 0, 0.77, 90, length=0.52, reach=0.3),
        P('kxHouseboat', -0.84, 0.68, 4, seed=0, reach=0.14),
        P('kxHouseboat', -0.57, 0.7, -3, seed=1, reach=0.14),
        P('kxHouseboat', -0.3, 0.69, 2, seed=3, reach=0.12),
        Pk('thamesBoat', 0.6, 0.84, kind='rowers', path=[[-0.2, 0], [0.3, 0]], seed=2, reach=0.4),
        # Chelsea: the stucco row and its garden square, Cheyne Walk's brick houses facing the river
        P('terrace', -0.55, -0.86, length=0.84, n=5, seed=4, style='stucco'),
        P('squareGarden', -0.55, -0.53, w=0.7, d=0.3, seed=3, reach=0.4),
        P('terrace', -0.55, -0.17, length=0.84, n=5, seed=7, style='georgian'),
        P('londonPlane', -0.86, 0.32, seed=4),
        P('blossomTree', -0.2, 0.16, seed=3, s=0.7),
        P('chestnut', -0.9, 0.08, seed=5, s=0.7),
        P('painter', -0.2, 0.38, 200, seed=2),
        P('benchPeople', -0.68, 0.36, 180, seed=3),
        P('phoneBox', -0.12, 0.06, 90, seed=2),
        P('pillarBox', 0.12, -0.42),
        Pk('lampPost', -0.4, 0.42, kind=0),
        Pk('lampPost', -0.9, 0.42, kind=0),
        # the road down to the bridge
        P('bus', 0.0, -0.5, 90, seed=5),
        P('cab', -0.04, 0.0, 0, seed=4, path=[[0, -0.4], [0, 0.35]]),

        P('kxFlowerShowScene', 0, 0, reach=1),
    ]
    return Panel('KE', 'F', o, land='#eee4d0', keep=[], style={})


# ------------------------------------------------------------------ B: Notting Hill

B_ROUTE = [(-1.15, -0.1), (0.22, -0.1), (0.36, -0.04), (0.42, 0.08), (0.42, 1.1)]


def face_b():
    lawn = '#7fd36a'
    lawn2 = '#68c457'
    pave = '#f6ecd9'
    o = [
        # the streets: pavements, the cross street and Portobello Road, a cobbled mews
        strip(B_ROUTE, 0.34, pave, h=0.004),
        strip(B_ROUTE, 0.2, AVENUE, h=0.005),
        *[strip([(-1.05, z), (0.2, z)], 0.006, '#d8cbb3', h=0.0055) for z in (-0.25, 0.05)],
        patch(rect(-0.98, -0.72, 0.02, -0.64), '#e3d6bf', h=0.005),
        patch(rect(0.5, -0.3, 0.98, -0.2), '#e8dcc6', h=0.005),
        # the communal garden behind the crescent
        patch(blob(-0.42, 0.68, 0.46, 0.3, wobble=0.1, seed=4), lawn, h=0.008),
        patch(blob(-0.5, 0.72, 0.3, 0.18, wobble=0.12, seed=6), lawn2, h=0.01),
        strip([(-0.85, 0.8), (-0.5, 0.62), (-0.1, 0.7)], 0.04, '#eadcbf', h=0.012),
        patch(blob(-0.16, 0.9, 0.08, 0.05, seed=2), '#ff6f9a', h=0.012),
        patch(blob(-0.78, 0.52, 0.07, 0.04, seed=3), '#ffcb47', h=0.012),

        # the crescent, the Portobello row with the blue door, the Electric, the pub
        P('kxCrescent', -0.43, 0.14, 0, n=6, arc=1.8, R=0.55, seed=2, reach=0.62),
        P('kxPortobelloRow', 0.78, 0.48, -90, length=0.86, n=6, seed=3, reach=0.5),
        P('kxElectric', 0.58, -0.5, reach=0.26),
        P('pub', 0.18, -0.8, seed=4),
        P('terrace', -0.5, -0.86, length=0.96, n=5, seed=5, style='pastel'),
        P('squareGarden', -0.5, -0.47, w=0.84, d=0.3, seed=5, reach=0.45),
        # the market along the west side of Portobello Road
        P('kxMarketStall', 0.215, 0.22, 90, kind='fruit', seed=1),
        P('kxMarketStall', 0.215, 0.38, 90, kind='antiques', seed=2),
        P('kxMarketStall', 0.215, 0.54, 90, kind='records', seed=3),
        P('kxMarketStall', 0.215, 0.7, 90, kind='flowers', seed=4),
        P('kxMarketStall', 0.215, 0.86, 90, kind='vintage', seed=5),
        # trees, people, the corner
        P('londonPlane', -0.72, 0.72, seed=5),
        P('blossomTree', -0.3, 0.84, seed=4, s=0.7),
        P('chestnut', 0.9, -0.88, seed=6, s=0.75),
        P('picnic', -0.55, 0.88, 20, seed=2),
        P('deckChairs', -0.2, 0.56, 160, n=2, seed=5),
        P('squirrel', -0.62, 0.55, seed=4),
        P('phoneBox', 0.9, -0.36, -90, seed=4),
        P('balloonSeller', 0.92, -0.18, -60, seed=3),
        P('bobby', 0.06, -0.3, 30, seed=2),
        Pk('lampPost', 0.06, 0.18, kind=2),
        Pk('lampPost', 0.6, 0.96, kind=1),
        Pk('lampPost', -0.98, -0.28, kind=2),

        P('kxCarnivalScene', 0, 0, reach=1),
    ]
    return Panel('KE', 'B', o, land='#f1e6d2', keep=[], style={})


def panels():
    return [face_b(), face_f(), face_d()]
