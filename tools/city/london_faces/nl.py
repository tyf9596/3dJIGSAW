# -*- coding: utf-8 -*-
"""
North London, faces T (the Zoo & Regent's Park), L (Lord's & Little Venice) and R (Camden Lock).
Props in src/three/props/london/north.js (kinds nl*); the brief is docs/london-workers.md, "nl".

Panel coordinates: centre (0, 0), x east, z south, each way -1..1. The Regent's Canal runs along
z = -0.55 (water z -0.67..-0.43, a kerb of 0.06 either side) across T and R, and on L from the
round pool of Little Venice at (-0.45, -0.52), r 0.3, eastward. `euston` runs along z = 0.64 of
all three; `regent` comes down x = 0 of R and crosses the canal on the hump bridge.
The positions the little scenes need are repeated in north.js (POOL_AT, LORDS_AT, LOCK_AT, ...).
"""
from shapely.geometry import Point, Polygon, box as sbox
from engine import P, Panel, blob, disc, patch, rect, strip

LAND = '#efe4cf'
PAVING = '#e6d8bb'
PAVING2 = '#f1e6cf'
CAMDEN = '#ddd3c6'
CAMDEN2 = '#cfc4b8'
LAWN = '#6fcf6a'
LAWN2 = '#86d873'
LAWN3 = '#58bf5c'
MEADOW = '#9bd96c'
PATH = '#efdcb4'
GRAVEL = '#e9dcc4'
TOWPATH = '#d9c7a4'
SAND = '#e8cf9a'
AVENUE = '#b9b1c9'
ROSE = '#ff6f7d'
ROSE2 = '#ff9fc4'
GOLD = '#ffd24d'
VIOLET = '#b48cff'


def K(what, x, z, rot=0, reach=None, **args):
    """P() for a kind whose own arguments include one called `kind` (lampPost)."""
    o = P(what, x, z, rot=rot, reach=reach)
    o['args'] = args
    return o


FACES = {
    'T': dict(name="The Zoo & Regent's Park", ground=LAND, edge='#b9aa8f',
              blurb="London Zoo opened in Regent's Park in 1828. Its penguin pool of 1934, with two spiral ramps, is one of the city's first modern buildings."),
    'L': dict(name="Lord's & Little Venice", ground=LAND, edge='#b9aa8f',
              blurb="Lord's has been the home of cricket since 1814. Little Venice is the pool where the Regent's Canal meets the Grand Union, lined with painted narrowboats."),
    'R': dict(name='Camden Lock', ground=LAND, edge='#b9aa8f',
              blurb="Camden's twin locks lift boats on their way to the Thames. The market by the lock began in 1974 with sixteen stalls and grew into a weekend city of its own."),
}

# Where the props the scenes play round stand (repeated in north.js).
POOL_AT = (-0.35, -0.1)
BOAT_T = (0.06, -0.5)
LORDS_AT = (0.06, 0.08)
BOAT_L = (0.42, -0.55)
LOCK_AT = (-0.45, -0.55)


def zoo_rail(x0, x1, z):
    return P('nlZooRailing', (x0 + x1) / 2, z, length=round(x1 - x0, 3), reach=round((x1 - x0) / 2 + 0.05, 3))


def face_t():
    px, pz = POOL_AT
    lake = blob(0.46, 0.33, 0.34, 0.14, n=18, wobble=0.12, seed=3)
    t = [
        # ---- the ground: the zoo's paths and lawns north of Regent's Park, the towpath
        patch(rect(-0.98, -0.33, 0.98, 0.14), PAVING2, h=0.006),
        patch(rect(-0.98, 0.14, 0.98, 0.54), LAWN, h=0.008),
        patch(rect(-0.98, -0.98, 0.98, -0.73), LAWN3, h=0.008),
        patch(blob(0.62, -0.86, 0.3, 0.12, n=14, wobble=0.1, seed=2), SAND, h=0.011),
        strip([(-1.0, -0.39), (1.0, -0.39)], 0.07, TOWPATH, h=0.014),
        patch(rect(0.12, -0.3, 0.72, 0.12), SAND, h=0.009),
        strip([(0.02, -0.33), (0.02, 0.14), (-0.3, 0.2), (-0.98, 0.22)], 0.06, PATH, h=0.012),
        strip([(0.02, 0.14), (0.4, 0.17), (0.98, 0.16)], 0.05, PATH, h=0.012),
        strip([(-0.3, 0.2), (-0.32, 0.54)], 0.05, PATH, h=0.012),
        # Queen Mary's rose garden: rings of beds round a fountain
        disc(-0.62, 0.36, 0.17, GRAVEL, h=0.012),
        disc(-0.62, 0.36, 0.145, LAWN2, h=0.014),
        disc(-0.62, 0.36, 0.11, ROSE, h=0.02),
        disc(-0.62, 0.36, 0.08, LAWN2, h=0.022),
        disc(-0.62, 0.36, 0.05, ROSE2, h=0.026),
        disc(-0.13, 0.4, 0.07, GOLD, h=0.02),
        disc(-0.13, 0.4, 0.04, VIOLET, h=0.024),
        patch(blob(0.47, 0.34, 0.4, 0.19, n=18, wobble=0.1, seed=3), MEADOW, h=0.01),
        # ---- the zoo: the aviary on the far bank, the goats' mountain, the penguin pool, the giraffes
        P('nlAviary', -0.25, -0.845, reach=0.62),
        P('nlGoatMountain', 0.64, -0.86, seed=2, reach=0.24),
        P('nlPenguinPool', px, pz, reach=0.36),
        P('nlGiraffeHouse', 0.45, -0.07, reach=0.3),
        zoo_rail(-1.0, -0.7, -0.335),
        zoo_rail(0.02, 1.0, -0.335),
        P('nlKeeperHut', 0.09, -0.2, reach=0.1),
        P('nlNarrowboat', -0.55, -0.6, rot=180, seed=4, cat=True, reach=0.2),
        # ---- Regent's Park: roses, the boating lake, trees of six kinds, people at their ease
        P('roseBed', -0.38, 0.3, seed=3),
        P('pergola', -0.62, 0.17, length=0.46, seed=2, reach=0.26),
        P('nlFountain', -0.62, 0.36, reach=0.06),
        P('nlBoatingLake', 0.46, 0.33, reach=0.4),
        P('willow', 0.08, 0.47, seed=3),
        P('willow', 0.9, 0.44, seed=6),
        P('chestnut', -0.9, 0.48, seed=2),
        P('cedar', -0.92, 0.12, seed=4),
        P('blossomTree', -0.86, -0.22, seed=2),
        P('poplar', 0.92, 0.05, seed=3),
        P('planeTree', -0.8, -0.86, seed=1),
        P('deckChairs', 0.22, 0.5, rot=180, n=3, seed=4),
        P('squirrel', -0.25, 0.48, seed=2),
        P('benchPeople', -0.62, 0.53, rot=180, seed=3),
        K('lampPost', -0.3, -0.36, kind=2),
        K('lampPost', 0.8, -0.38, kind=2),
        K('lampPost', -0.45, 0.5, kind=2),
        # ---- Marylebone Road and Nash's terraces beyond it
        P('bus', -0.2, 0.64, path=[[-0.85, 0], [1.25, 0]], seed=3, reach=1),
        P('cab', 0.5, 0.6, path=[[0.55, 0], [-1.45, 0]], seed=2, reach=1),
        P('terrace', -0.46, 0.87, length=0.9, n=5, seed=21, style='mews'),
        P('terrace', 0.5, 0.87, length=0.86, n=4, seed=24, style='mews'),
        K('lampPost', -0.02, 0.77, kind=1),
        P('londonPlane', 0.05, 0.86, seed=4),
        # ---- the little scene: the penguins go for a boat trip
        P('nlPenguinScene', 0, 0, reach=1),
    ]
    return Panel('NL', 'T', t, land=LAND, ponds=[Polygon(lake)],
                 style={'euston': dict(w=0.2)})


def face_l():
    lx, lz = LORDS_AT
    l = [
        # ---- the ground: Lord's grounds, the canalside, St John's Wood
        patch(rect(-0.98, -0.2, 0.98, 0.53), PAVING2, h=0.006),
        patch(blob(lx, lz, 0.68, 0.46, n=24, wobble=0.0), PAVING, h=0.008),
        patch(rect(-0.1, -0.98, 0.98, -0.74), LAWN3, h=0.008),
        patch(rect(-0.98, -0.98, -0.8, 0.53), LAWN2, h=0.008),
        strip([(-0.5, -0.39), (1.0, -0.39)], 0.07, TOWPATH, h=0.014),
        strip([(-0.98, 0.5), (0.98, 0.5)], 0.05, PATH, h=0.012),
        # ---- Lord's: the ground, the pavilion, the media centre, the match
        P('nlLords', lx, lz, reach=0.76),
        # ---- Little Venice: the pool, its island, the floating café, painted boats, the villas
        P('nlIsland', -0.5, -0.5, seed=2, reach=0.14),
        P('nlFloatingCafe', -0.42, -0.72, seed=1, reach=0.18),
        P('nlNarrowboat', -0.24, -0.33, rot=-35, seed=3, cat=False, reach=0.2),
        P('nlNarrowboat', -0.73, -0.36, rot=60, seed=5, reach=0.2),
        P('nlNarrowboat', 0.78, -0.6, rot=180, seed=1, cat=True, reach=0.2),
        P('nlVilla', -0.86, -0.85, seed=1, reach=0.2),
        P('nlVilla', 0.06, -0.86, seed=2, reach=0.2),
        P('nlVilla', 0.38, -0.86, seed=7, reach=0.2),
        P('terrace', 0.78, -0.88, length=0.42, n=2, seed=5, style='stucco'),
        P('nlVilla', -0.88, 0.22, rot=90, seed=4, reach=0.2),
        P('willow', -0.12, -0.8, seed=2),
        P('blossomTree', -0.9, -0.45, seed=4),
        P('londonPlane', -0.88, -0.12, seed=3),
        K('lampPost', -0.15, -0.38, kind=2),
        K('lampPost', 0.55, -0.38, kind=2),
        P('squirrel', -0.95, 0.46, seed=4),
        # ---- St John's Wood Road: a bus, the crossing with the four, the street beyond
        P('nlZebraCrossing', -0.55, 0.64, reach=0.2),
        P('bus', 0.4, 0.64, path=[[-1.4, 0], [0.6, 0]], seed=8, reach=1),
        P('terrace', 0.42, 0.87, length=1.1, n=5, seed=31, style='victorian'),
        P('pub', -0.86, 0.87, seed=6),
        P('tubeEntrance', -0.3, 0.82),
        P('londonPlane', -0.08, 0.86, seed=2),
        K('lampPost', -0.66, 0.53, kind=1),
        # ---- the little scene: a six into a narrowboat's chimney
        P('nlSixScene', 0, 0, reach=1),
    ]
    return Panel('NL', 'L', l, land=LAND, style={'euston': dict(w=0.2)})


def face_r():
    r = [
        # ---- the ground: the market yards, the pavements of the High Street, the lockside
        patch(rect(-0.98, -0.33, -0.12, 0.53), CAMDEN, h=0.006),
        patch(rect(0.12, -0.33, 0.98, 0.53), CAMDEN, h=0.006),
        patch(rect(-0.98, -0.98, -0.12, -0.74), CAMDEN2, h=0.006),
        patch(rect(0.12, -0.98, 0.98, -0.74), CAMDEN2, h=0.006),
        strip([(-1.0, -0.39), (-0.12, -0.39)], 0.07, TOWPATH, h=0.014),
        strip([(0.12, -0.39), (1.0, -0.39)], 0.07, TOWPATH, h=0.014),
        patch(rect(-0.98, -0.3, -0.45, 0.5), '#e7dccb', h=0.009),
        patch(rect(0.43, -0.3, 0.98, 0.5), '#e7dccb', h=0.009),
        # ---- the lock and the hump bridge
        P('nlCamdenLock', LOCK_AT[0], LOCK_AT[1], reach=0.3),
        P('nlCamdenBridge', 0, -0.55, reach=0.26),
        P('nlNarrowboat', 0.6, -0.6, rot=180, seed=6, cat=True, reach=0.2),
        P('nlNarrowboat', -0.84, -0.5, seed=2, reach=0.2),
        # ---- the High Street: shops with giant things on their fronts, both sides
        P('nlCamdenRow', -0.25, 0.13, rot=90, length=0.6, things=['boot', 'dragon', 'plane', 'shades'], seed=3, tap=True, reach=0.4),
        P('nlCamdenRow', 0.25, 0.13, rot=-90, length=0.6, things=['guitar', 'jeans', 'dragon', 'boot'], seed=8, reach=0.4),
        # ---- the market: the hall, the food yard, punks of every colour
        P('nlMarketHall', 0.8, 0.08, rot=-90, seed=2, reach=0.36),
        P('nlFoodStalls', -0.8, 0.1, rot=90, seed=1, reach=0.38),
        P('nlPunks', -0.52, -0.22, n=3, seed=2, reach=0.12),
        P('nlPunks', 0.55, -0.85, n=2, seed=5, reach=0.1),
        P('nlPunks', 0.3, 0.485, n=2, seed=7, reach=0.1),
        P('terrace', -0.58, -0.88, length=0.78, n=3, seed=9, style='warehouse'),
        P('marketStall', 0.25, -0.86, seed=2),
        P('marketStall', 0.85, -0.84, seed=5),
        P('flowerStall', -0.15, -0.82, seed=1),
        P('urbanFox', 0.95, -0.95, rot=200, seed=1),
        K('lampPost', -0.15, 0.48, kind=2),
        K('lampPost', 0.15, -0.3, kind=2),
        # ---- Camden Road and the corner pub
        P('bus', -0.3, 0.64, path=[[-0.75, 0], [1.3, 0]], seed=12, reach=1),
        P('pub', -0.6, 0.87, seed=9, corner=True),
        P('terrace', 0.56, 0.87, length=0.8, n=4, seed=14, style='shops'),
        P('tubeEntrance', -0.24, 0.84),
        P('pillarBox', 0.14, 0.8),
        P('phoneBox', -0.92, 0.6, seed=2),
        # ---- the little scene: the lock fills, the band plays
        P('nlLockScene', 0, 0, reach=1),
    ]
    return Panel('NL', 'R', r, land=LAND, keep=[sbox(-0.12, -0.78, 0.12, -0.32)],
                 style={'euston': dict(w=0.2), 'regent': dict(w=0.2)})


def panels():
    return [face_t(), face_l(), face_r()]
