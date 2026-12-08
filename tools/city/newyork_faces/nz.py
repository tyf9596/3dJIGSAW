# -*- coding: utf-8 -*-
"""
New York, level NY ("My Home", game level 1), faces R (The Brooklyn Bridge, with the hero's home),
F (Liberty & the Harbor) and D (The Jigsaw Table, the hero's own desk). The props are in
src/three/props/newyork/manhattan2.js (kinds nz...); the plan is docs/newyork.md.

Panel coordinates: centre (0, 0), -1 to 1, x east, z south (toward the player).

R: the East River runs down the middle (x -0.2 to 0.36 down to z 0.3, drifting to -0.285 to 0.279
   at the south edge); `fortysecond` comes in along z = 0 from both edges and the bridge carries it
   over: its deck meets the road at bank level, 0.62 either side of x 0.08. The hero's home stands
   at (0.56, 0.5), scaled 1.2, fronting south; the pavement in front of its big lit window, about (0.6, 0.78)
   with 0.07 round it, is kept clear for the hero (src/three/props/story/story.js). The scene's tug
   runs up and down the river's middle line; its gulls wheel round (0.13, 0.64) at height 0.36.
F: the harbour covers everything south of z -0.48 but Liberty Island (round (0.06, 0.34)); `fifth`
   comes down x = 0 to the ferry pier. The scene's barges float at (-0.74, 0.82) and (0.8, 0.76);
   its fireworks burst high over the water and its gulls circle the Statue at radius 0.5.
D: a still life on the desk; every road is refused. The jigsaw stands at (-0.08, -0.04) (JIG_AT in
   the props file); the scene's cat sleeps at (-0.72, 0.68) and the piece she pats lies at
   (-0.47, 0.6) and flies to the hole at the jigsaw's middle: keep that way clear.
"""
from engine import P, Panel, blob, disc, patch, rect, strip

LAND = '#ece3d0'
PAVING = '#e2d8c4'
COBBLE = '#d8c8a8'
BOARD = '#c99a62'
LAWN = '#74cf68'
LAWN2 = '#8bd873'
PATH = '#efdcb4'
EDGE = '#aaa392'
DESK = '#c98d56'

FACES = {
    'R': dict(name='The Brooklyn Bridge', ground=LAND, edge=EDGE,
              blurb='When it opened in 1883 the Brooklyn Bridge was the longest suspension bridge in the world, '
                    'and a year later a circus walked twenty-one elephants across it to show how strong it was.'),
    'F': dict(name='Liberty & the Harbor', ground=LAND, edge=EDGE,
              blurb="The Statue of Liberty was a gift from France in 1886; her copper skin is about as thin as "
                    'two coins pressed together, and the sea air turned it green within thirty years.'),
    'D': dict(name='The Jigsaw Table', ground=DESK, edge='#8a5530',
              blurb='The first jigsaw puzzles were made in London in the 1760s: maps glued to wood and cut '
                    'along the borders of the countries, to teach children their geography.'),
}

ROADS = ('fifth', 'fortysecond', 'broadway')


# ------------------------------------------------------------------ R: the Brooklyn Bridge

def face_r():
    o = [
        # ---- the ground: the seaport's cobbles and boardwalk, the park and promenade on the east bank
        patch(rect(-0.98, -0.98, -0.31, -0.13), PAVING, h=0.006),
        patch(rect(-0.98, 0.13, -0.33, 0.98), COBBLE, h=0.006),
        strip([(-0.3, -1.0), (-0.3, 0.3), (-0.335, 0.62), (-0.37, 1.0)], 0.07, BOARD, h=0.009),
        strip([(-0.96, 0.4), (-0.6, 0.38), (-0.36, 0.44)], 0.05, PAVING, h=0.008),
        disc(-0.78, 0.74, 0.11, PAVING, h=0.008),
        patch(rect(0.45, -0.98, 0.98, -0.14), LAWN, h=0.01),
        patch(rect(0.5, -0.9, 0.92, -0.22), LAWN2, h=0.012),
        patch(rect(0.47, -0.74, 0.93, -0.36), '#e6dcc8', h=0.014),
        strip([(0.46, -0.2), (0.6, -0.3), (0.98, -0.28)], 0.045, PATH, h=0.016),
        strip([(0.62, -0.98), (0.6, -0.74)], 0.045, PATH, h=0.016),
        strip([(0.42, -1.0), (0.42, 0.3), (0.405, 0.62), (0.38, 1.0)], 0.06, '#d6cbb6', h=0.009),
        patch(rect(0.44, 0.62, 0.98, 0.98), PAVING, h=0.006),
        strip([(0.44, 0.9), (0.98, 0.9)], 0.04, '#cfc4ae', h=0.008),
        disc(0.9, 0.8, 0.05, '#8a6a4a', h=0.009),
        # ---- the bridge, carrying 42nd Street over the river
        P('nzBrooklynBridge', 0.08, 0.0, length=1.24, west=0.283, east=0.278, reach=0.7),
        # ---- the west bank: the tall ship at the quay, warehouses, the lighthouse, the quay's clutter
        P('nzTallShip', -0.165, 0.58, bank=0.085, reach=0.36),
        P('nzWarehouses', -0.68, -0.45, length=0.5, n=3, seed=0, reach=0.3),
        P('nzLighthouse', -0.8, 0.76, reach=0.08),
        P('nzPierLife', -0.52, 0.5, seed=1, reach=0.12),
        P('nycCart', -0.6, 0.24, kind='hotdog', seed=2),
        P('nycFolk', -0.5, 0.78, kind='tourist', n=2, seed=3),
        P('nycLight', -0.42, -0.2, kind=1),
        P('nycLight', -0.42, 0.2, kind=1),
        P('nycLight', -0.4, 0.92, kind=1),
        P('nycCab', -0.82, 0.05, seed=4),
        P('planeTree', -0.92, -0.86, seed=3),
        P('pigeons', -0.62, -0.25, n=5, seed=2),
        # ---- the east bank: the carousel in the park, the hero's home and the row beside it
        P('nzCarousel', 0.7, -0.55, reach=0.27),
        P('planeTree', 0.94, -0.92, seed=1),
        P('blossomTree', 0.52, -0.88, seed=2),
        P('chestnut', 0.95, -0.2, seed=4),
        P('benchPeople', 0.72, -0.2, rot=180),
        P('nycFolk', 0.52, -0.3, kind='dogwalker', seed=1),
        P('nzHeroHome', 0.56, 0.5, s=1.2, reach=0.24),
        P('nycBrownstones', 0.84, 0.5, length=0.32, n=2, seed=3, style='brownstone', reach=0.2),
        P('nycHydrant', 0.78, 0.8),
        P('blossomTree', 0.9, 0.8, seed=5),
        P('nycLight', 0.46, 0.78, kind=1),
        P('nycLight', 0.46, -0.08, kind=0),
        P('nycMailbox', 0.5, 0.9),
        # ---- the river: a water taxi up north of the bridge
        P('nycBoat', 0.11, -0.6, kind='watertaxi', path=[[0, -0.32], [-0.02, 0.24]], seed=2, reach=0.4),
        # ---- the little scene: the lamps come on, the sails drop, a tug toots under the bridge
        P('nzBridgeScene', 0, 0, reach=1),
    ]
    return Panel('NY', 'R', o, land=LAND, style={'fortysecond': dict(w=0.22)})


# ------------------------------------------------------------------ F: Liberty & the Harbor

def face_f():
    o = [
        # ---- the Battery: lawns and paths, the promenade along the water
        patch(rect(-0.98, -0.98, -0.14, -0.6), LAWN, h=0.01),
        patch(rect(0.14, -0.98, 0.98, -0.6), LAWN2, h=0.01),
        strip([(-1.0, -0.57), (1.0, -0.57)], 0.07, PAVING, h=0.012),
        strip([(-0.98, -0.8), (-0.8, -0.74), (-0.4, -0.7), (-0.14, -0.66)], 0.04, PATH, h=0.013),
        strip([(0.14, -0.7), (0.5, -0.78), (0.98, -0.72)], 0.04, PATH, h=0.013),
        disc(0.62, -0.86, 0.06, '#ff7f9a', h=0.014),
        disc(0.62, -0.86, 0.03, '#ffd24d', h=0.016),
        # ---- Liberty Island: lawn round the star fort, a path ring, flower beds
        patch(blob(0.07, 0.33, 0.43, 0.35, wobble=0.08), LAWN, h=0.01),
        disc(0.07, 0.34, 0.47, PATH, h=0.012),
        disc(0.07, 0.34, 0.44, LAWN2, h=0.014),
        # ---- the Statue, the fort on the Battery, the ferry pier
        P('nzLiberty', 0.07, 0.34, s=1.4, reach=0.48),
        P('nzCastleClinton', -0.6, -0.8, reach=0.24),
        P('nzFerryPier', 0.0, -0.49, length=0.2, reach=0.2),
        P('nzHarborViewer', 0.6, -0.64),
        P('nycCart', 0.3, -0.84, kind='pretzel', seed=1),
        P('nycFolk', 0.4, -0.66, kind='tourist', seed=5),
        P('nycFolk', -0.25, -0.86, kind='busker', seed=2),
        P('benchPeople', 0.82, -0.9, rot=180),
        P('planeTree', 0.92, -0.66, seed=2),
        P('planeTree', -0.94, -0.62, seed=4),
        P('chestnut', -0.22, -0.66, seed=1),
        P('pigeons', 0.18, -0.64, n=5, seed=4),
        P('nycLight', -0.2, -0.56, kind=1),
        P('nycLight', 0.24, -0.56, kind=1),
        P('nycLight', 0.75, -0.56, kind=1),
        # ---- the island: flower beds and a few low shrubs, nothing to hide her
        disc(-0.3, 0.46, 0.035, '#ff7fb0', h=0.016),
        disc(0.46, 0.2, 0.035, '#ffd24d', h=0.016),
        disc(0.42, 0.56, 0.03, '#ff7fb0', h=0.016),
        P('flowerBed', -0.31, 0.32, rot=90, w=0.14, d=0.04, color='#ff7fb0', seed=2),
        P('flowerBed', 0.2, 0.74, w=0.16, d=0.04, color='#ffd24d', seed=3),
        # ---- the harbour. Every lane was checked against the island, the Battery wall, the pier,
        # the face edge and the other lanes, turning circles included:
        #   the orange ferry, from alongside the pier east, then down past the island and back,
        #   stern first; the tug and its container barge up and down the west water; a teal sloop
        #   tacking in the channel west of the pier; the water taxi across the south water; a navy
        #   sloop at its mooring; channel buoys (one with a gull) and wakes in the lanes.
        P('nycFerry', 0.35, -0.27, path=[[0, 0], [0.41, 0], [0.41, 0.68]], seed=1, reach=1.1),
        P('nycBoat', -0.76, -0.18, kind='barge', path=[[0, 0], [0, 0.56]], seed=2, reach=0.8),
        P('nycBoat', -0.4, -0.28, kind='sail', path=[[0, 0], [0.2, 0]], seed=2, reach=0.3),
        P('nycBoat', -0.28, 0.875, kind='watertaxi', path=[[0, 0], [0.62, 0]], seed=4, reach=0.75),
        P('nycBoat', -0.82, 0.7, kind='sail', seed=3, reach=0.2),
        P('nzBuoy', 0.42, -0.14, kind='green', seed=1),
        P('nzBuoy', -0.4, 0.78, kind='red', gull=True, seed=2),
        P('nzBuoy', -0.92, -0.42, kind='red', seed=3),
        P('nzWake', 0.56, -0.2, rot=180, length=0.3, spread=0.05, seed=1, reach=0.2),
        P('nzWake', 0.87, 0.2, rot=90, length=0.34, spread=0.06, seed=2, reach=0.2),
        P('nzWake', -0.62, 0.45, rot=-90, length=0.28, spread=0.05, seed=3, reach=0.2),
        P('nzWake', 0.1, 0.94, rot=180, length=0.3, spread=0.025, seed=4, reach=0.2),
        # ---- the little scene: the torch flares, fireworks over the water, gulls round her
        P('nzLibertyScene', 0, 0, reach=1),
    ]
    return Panel('NY', 'F', o, land=LAND, style={'fifth': dict(w=0.22)})


# ------------------------------------------------------------------ D: the Jigsaw Table

def face_d():
    o = []
    # The desk: planks across, three tones, dark seams, staggered ends and a knot or two.
    tones = [DESK, '#d39a62', '#bf834e', '#cd925a', '#c48850']
    for i in range(10):
        z0 = -1.0 + i * 0.2
        o.append(patch(rect(-0.995, z0 + 0.004, 0.995, z0 + 0.196), tones[i % len(tones)], h=0.003))
        o.append(strip([(-1.0, z0 + 0.2), (1.0, z0 + 0.2)], 0.007, '#8e5a32', h=0.0035))
        x = -0.7 + ((i * 0.53) % 1.4)
        o.append(strip([(x, z0 + 0.006), (x, z0 + 0.194)], 0.006, '#8e5a32', h=0.0035))
        o.append(strip([(-0.95 + (i % 3) * 0.3, z0 + 0.07), (-0.2 + (i % 4) * 0.25, z0 + 0.08)], 0.008, '#dcab74', h=0.0034))
    o += [
        P('nzJigsaw', -0.08, -0.04, reach=0.76),
        P('nzLidAndMug', 0.72, -0.72, rot=-15, reach=0.3),
        P('nzPieceTray', 0.8, -0.15, rot=90, reach=0.26),
        P('nzDeskLamp', -0.82, -0.8, s=1.25, reach=0.62),
        P('nzSnowGlobe', 0.8, 0.3, reach=0.14),
        P('nzPizzaPlate', 0.74, 0.76, rot=-10, reach=0.24),
        P('nzPencil', 0.02, 0.84, rot=6, reach=0.34),
        P('nzJigsawScene', 0, 0, reach=1),
    ]
    return Panel('NY', 'D', o, land=DESK, style={r: None for r in ROADS})


def panels():
    return [face_r(), face_f(), face_d()]
