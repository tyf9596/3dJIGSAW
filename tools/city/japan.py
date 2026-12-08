# -*- coding: utf-8 -*-
"""
Japan: the game's second chapter, two levels that lie side by side in one flat map (see
docs/japan.md for the plan in words, and chapters.py for the command line: --only TK or KY,
--preview, --check).

Tokyo (TK) is played first and stands at the middle; Kyoto (KY) lies to its west and a little
north. Mount Fuji is Tokyo's west face, and the bullet train's line runs past it from Tokyo into
Kyoto's south face.

City coordinates: one unit a tile, x east, z south; the panel in cell (i, j) is the square of
side 2 centred on (2i, 2j).
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from shapely.ops import unary_union  # noqa: E402

from chapters import face_dicts, run  # noqa: E402
from engine import AVENUE, City, band  # noqa: E402

GROUND = '#ece6d8'
EDGE = '#a9a08c'
RAIL = '#8f8a96'

LEVELS = {
    'TK': dict(
        file='japan-tokyo.scene.json', slot=(0, 0), order=1, name='Tokyo', level='japan-1-tokyo.json',
        title='Tokyo', prompt='A new country! Follow the train.', seed=23,
        waves=[['T', 'F'], ['L', 'R'], ['B', 'D']], mix=[0, 1, 1],
        modules={'tk': 'TFR', 'tz': 'BLD'},
        faces={'T': 'Tokyo Tower', 'F': 'Shibuya Crossing', 'R': 'Asakusa',
               'B': 'The Sumo Ring', 'L': 'Mount Fuji', 'D': 'The Sushi Counter'}),
    'KY': dict(
        file='japan-kyoto.scene.json', slot=(-2, -1), order=2, name='Kyoto', level='japan-2-kyoto.json',
        title='Kyoto', prompt='Three faces at a time now.', seed=29,
        waves=[['T', 'R', 'F'], ['L', 'B', 'D']], mix=[1, 1],
        modules={'ky': 'TRL', 'kz': 'BFD'},
        faces={'T': 'The Golden Pavilion', 'R': 'The Thousand Gates', 'L': 'The Bamboo Grove',
               'B': 'The White Castle', 'F': 'The Deer of Nara', 'D': 'Tea & Sweets'}),
}

# ------------------------------------------------------------------ the water
#
# The Sumida runs down the east side of Asakusa; the Katsura runs down through the Bamboo Grove
# under its long wooden bridge. Lakes, ponds and moats are the faces' own (Panel.ponds).
SUMIDA = band([(2.68, -1.4), (2.68, 1.4)], 0.2)
KATSURA = band([(-5.6, -3.4), (-5.6, -2.3), (-5.78, -0.6)], 0.2, r=0.5)
WATER = unary_union([SUMIDA, KATSURA])

# ------------------------------------------------------------------ the roads
#
# name, centre line, width, colour. A panel may restyle a road or refuse it (Panel.style).
ROADS = [
    ('shinkansen', [(0.5, 0.62), (-4.45, 0.62)], 0.13, RAIL),   # the bullet train: Tokyo, past Fuji, to the station at Nara
    ('chuo', [(0, -1), (0, 3)], 0.22, AVENUE),                  # from the tower down to the scramble crossing
    ('shibuya', [(-1, 2), (1, 2)], 0.22, AVENUE),               # the other street of the crossing
    ('nakamise', [(0, 0), (2.48, 0)], 0.18, AVENUE),            # east to the temple gate and the river
    ('miyako', [(-7, -2), (-2, -2)], 0.18, AVENUE),             # the bamboo grove, its bridge, the pavilion, the first gate
    ('karasuma', [(-4, -3.5), (-4, 0.42)], 0.18, AVENUE),       # the castle gate, the pavilion, the deer park
]

JAPAN = City('japan', LEVELS, WATER, ROADS, 'japan-squares.json')
face_dicts(LEVELS, GROUND, EDGE)

if __name__ == '__main__':
    sys.exit(run(JAPAN, LEVELS, 'japan_faces', 'Tokyo & Kyoto', sys.argv[1:]))
