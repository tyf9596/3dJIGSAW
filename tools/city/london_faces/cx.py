# -*- coding: utf-8 -*-
"""The City, faces B (Bank & Leadenhall Market), F (The Shard & Borough Market), D (The Pub).

Props are in src/three/props/london/city2.js (kinds prefixed cx). Each face's little scene is a
prop at the face's centre; it knows where Leadenhall Market and Borough Market stand from the
constants at the top of that file, which must agree with the positions here.
"""
from shapely.geometry import box as sbox
from engine import P, Panel, blob, disc, patch, rect, strip

FACES = {
    'B': dict(name='Bank & Leadenhall Market', ground='#efe4cf', edge='#b9aa8f',
              blurb='The Bank of England shows the street no windows: its wall was built to keep the gold safe. '
                    'Leadenhall has been a market since the 1300s; the gilt grasshopper on the Royal Exchange is a merchant\'s crest.'),
    'F': dict(name='The Shard & Borough Market', ground='#efe4cf', edge='#b9aa8f',
              blurb='Borough Market has fed London for a thousand years, under the railway into London Bridge. '
                    'The Shard above it is 310 metres of glass.'),
    'D': dict(name='The Pub', ground='#7a3b26', edge='#4a2216',
              blurb='Last orders! The landlord rings the bell behind the bar a little before closing time.'),
}

# Where Leadenhall Market stands on B (LEADENHALL in city2.js).
LEAD_X, LEAD_Z = 0.52, 0.22


def face_b():
    lane = '#d9cbb0'
    objs = [
        # The ground: the Bank junction forecourt, the lane across the face, the tower plazas.
        patch(rect(-1, 0.62, -0.1, 1), '#f4ead6', h=0.008),
        strip([(-0.98, 0.8), (-0.12, 0.8)], 0.05, '#e3d4b4', h=0.01),
        patch(rect(-1, 0.1, -0.1, 0.62), '#ece0c8', h=0.007),
        strip([(-1.05, -0.36), (1.05, -0.36)], 0.15, lane, h=0.006),
        strip([(-1.05, -0.36), (1.05, -0.36)], 0.02, '#c8b896', h=0.008),
        patch(rect(0.1, -0.22, 1, 0.68), '#e6d9c0', h=0.006),
        patch(rect(-1, -1, -0.12, -0.45), '#e2dde8', h=0.006),
        patch(rect(0.12, -1, 1, -0.45), '#e2dde8', h=0.006),
        disc(0.5, -0.64, 0.2, '#d6cfe0', h=0.008),
        patch(rect(0.74, -1, 1, -0.8), '#7fcf6a', h=0.012),
        # The subject: the Bank and the Royal Exchange, Leadenhall Market, the towers behind.
        P('cxBank', -0.53, 0.18, reach=0.62),
        P('cxLeadenhall', LEAD_X, LEAD_Z, reach=0.58),
        P('cxCheesegrater', -0.45, -0.66, reach=0.26),
        P('cxWalkieTalkie', -0.82, -0.68, reach=0.26),
        P('cxGherkin', 0.5, -0.64, reach=0.24),
        # The small things.
        P('cxWellington', -0.3, 0.83, rot=0),
        P('tubeEntrance', -0.78, 0.84, rot=0),
        P('cxGents', -0.78, 0.4, seed=1),
        P('cxGents', 0.82, 0.84, rot=-30, seed=2),
        P('cxShoeshine', 0.24, -0.16, rot=-20, seed=3),
        P('cxDragon', 0.16, 0.9, rot=-20, seed=0),
        P('cxDragon', -0.16, -0.9, rot=200, seed=1),
        P('cab', 0.04, 0.55, rot=90),
        P('cab', -0.04, -0.66, rot=-90, color='#26252e'),
        P('phoneBox', 0.17, 0.72, rot=-90, seed=2),
        P('pillarBox', -0.15, 0.7),
        P('londonPlane', 0.86, -0.88, seed=1),
        P('londonPlane', -0.94, -0.2, seed=2),
        P('cxProcession', 0, 0, reach=1),
        P('cxLunchScene', 0, 0, reach=1),
    ]
    return Panel('CT', 'B', objs, land='#efe4cf')


# Where Borough Market stands on F (BOROUGH in city2.js).
BORO_X, BORO_Z = -0.54, 0.55


def face_f():
    objs = [
        # The ground: the market's yard, the churchyard, the plaza under the Shard, the inn yard.
        patch(rect(-1, 0.12, -0.12, 1), '#e6d9c0', h=0.006),
        patch(rect(-1, -1, -0.12, -0.38), '#e9e1d2', h=0.006),
        patch(rect(-0.95, -0.5, -0.12, -0.38), '#7fcf6a', h=0.01),
        patch(rect(0.12, -1, 1, -0.38), '#e2dde8', h=0.006),
        patch(rect(0.12, 0.14, 1, 1), '#d8c9ae', h=0.006),
        patch(rect(0.2, 0.62, 0.9, 0.9), '#e8dcc4', h=0.008),
        strip([(-1.05, -0.16), (1.05, -0.16)], 0.08, '#dccdb2', h=0.006),
        # The subject: the Shard, the viaduct with its train, the market under it, the cathedral.
        P('cxShard', 0.52, -0.68, reach=0.32),
        P('cxViaduct', 0, -0.29, reach=1),
        P('cxSouthwark', -0.5, -0.68, reach=0.36),
        P('cxBoroughMarket', BORO_X, BORO_Z, reach=0.46),
        P('cxGeorgeInn', 0.56, 0.4, reach=0.3),
        # The small things.
        P('cxBarrow', 0.3, -0.16, rot=0, seed=1),
        P('cxBarrow', 0.5, 0.82, rot=200, seed=2),
        P('bus', 0.62, 0.0),
        P('cab', 0.03, 0.2, rot=90),
        P('londonPlane', 0.9, 0.22, seed=3),
        P('londonPlane', 0.32, 0.86, seed=4),
        P('cxCheeseScene', 0, 0, reach=1),
    ]
    return Panel('CT', 'F', objs, land='#efe4cf')


# Where the dartboard leans on D (DART in city2.js).
DART_X, DART_Z = -0.45, -0.58


def face_d():
    objs = []
    # The bar top: planks of two tones with dark joints, running east-west across every seam.
    for k in range(11):
        z = -1 + k * 0.2
        objs.append(strip([(-1.05, z + 0.1), (1.05, z + 0.1)], 0.09, '#8a4630' if k % 2 else '#7f4029', h=0.004))
        objs.append(strip([(-1.05, z), (1.05, z)], 0.008, '#4a2216', h=0.005))
    objs += [
        # The brass foot rail edge, a striped bar towel and beer mats over the seams.
        strip([(-1.05, 0.97), (1.05, 0.97)], 0.03, '#e6b04a', h=0.012),
        strip([(0.05, 0.98), (0.38, 0.3)], 0.16, '#fffaf0', h=0.009),
        strip([(0.09, 0.99), (0.42, 0.31)], 0.025, '#2f6fd0', h=0.011),
        strip([(0.01, 0.97), (0.34, 0.29)], 0.025, '#2f6fd0', h=0.011),
        disc(0.02, 0.36, 0.09, '#d9262c', h=0.01),
        disc(0.02, 0.36, 0.06, '#fffaf0', h=0.012),
        disc(-0.33, -0.02, 0.08, '#2f7d5c', h=0.01),
        disc(0.86, 0.12, 0.07, '#ffcb47', h=0.008),
        disc(-0.02, -0.4, 0.085, '#1f3f7a', h=0.01),
        disc(-0.02, -0.4, 0.05, '#ffc93c', h=0.012),
        disc(0.4, -0.42, 0.07, '#fff3dc', h=0.008),
        disc(-0.66, 0.66, 0.075, '#ff8fb0', h=0.008),
        # The subject: a pint of bitter; then the rest of the round.
        P('cxPint', 0.2, -0.05, reach=0.3),
        P('cxHalf', 0.62, 0.3, rot=0),
        P('cxBeerPumps', 0.55, -0.72, rot=-20),
        P('cxCrisps', -0.56, 0.44, rot=30, seed=0),
        P('cxPieMash', -0.2, 0.6, rot=-15),
        P('cxDartboard', DART_X, DART_Z, reach=0.3),
        P('cxQuiz', 0.62, 0.72, rot=10),
        P('cxBell', 0.85, -0.3, rot=-90),
        P('cxPubCat', -0.76, 0.06, rot=-70, s=1.4),
        P('cxDartsScene', 0, 0, reach=1),
    ]
    return Panel('CT', 'D', objs, land='#7a3b26', style={'bishopsgate': None})


def panels():
    return [face_b(), face_f(), face_d()]
