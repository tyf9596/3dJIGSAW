# -*- coding: utf-8 -*-
"""
New York: the game's first chapter, one level (see docs/newyork.md for the plan in words, and
chapters.py for the command line: --only NY, --preview, --check).

The cube's cross is Manhattan standing on end: Central Park at the top (B), Midtown (T), the
harbour with the Statue (F), and the hero's own jigsaw table (D) below; Times Square to the west (L), the
East River and its bridge to the east (R).

City coordinates: one unit a tile, x east, z south; the panel in cell (i, j) is the square of
side 2 centred on (2i, 2j).
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from shapely.geometry import Polygon, box as sbox  # noqa: E402
from shapely.ops import unary_union  # noqa: E402

from chapters import face_dicts, run  # noqa: E402
from engine import AVENUE, City, band, blob  # noqa: E402

PAVING = '#e9e3d6'
EDGE = '#aaa392'

LEVELS = {
    'NY': dict(
        file='newyork-manhattan.scene.json', slot=(0, 0), order=1, name='New York', level='newyork-1-manhattan.json',
        title='New York', prompt='Two faces at a time. Turn the cube!', seed=11,
        waves=[['T', 'F'], ['L', 'R'], ['B', 'D']], mix=[0, 0, 0],
        modules={'ny': 'TBL', 'nz': 'RFD'},
        faces={'T': 'Midtown & the Empire State', 'B': 'Central Park', 'L': 'Times Square',
               'R': 'The Brooklyn Bridge', 'F': 'Liberty & the Harbor', 'D': 'The Jigsaw Table'}),
}

# ------------------------------------------------------------------ the water
#
# The East River comes down the middle of R, drifting west as it goes; the bridge crosses it on
# the line of 42nd Street. The harbour fills F south of the Battery, with Liberty Island left
# standing in it. Neither reaches another face: both run off free edges of the cross.
EAST_RIVER = band([(2.08, -1.4), (2.08, 0.3), (1.95, 1.4)], 0.28, r=0.5)
ISLAND = (0.06, 2.34)                                   # the middle of Liberty Island, city coordinates
HARBOUR = sbox(-1.3, 1.52, 1.3, 3.0).difference(Polygon(blob(ISLAND[0], ISLAND[1], 0.5, 0.42, wobble=0.12)))
WATER = unary_union([EAST_RIVER, HARBOUR])

# ------------------------------------------------------------------ the roads
#
# name, centre line, width, colour. A panel may restyle a road or refuse it (Panel.style).
ROADS = [
    ('fifth', [(0, -3), (0, 1.5)], 0.22, AVENUE),            # the Mall in the park, Fifth Avenue, down to the Battery pier
    ('fortysecond', [(-3, 0), (3, 0)], 0.22, AVENUE),        # Times Square, Midtown, and over the East River as the bridge
    ('broadway', [(-2.62, -1), (-1.38, 1)], 0.18, AVENUE),   # slanting through Times Square: the bow tie
]

NEWYORK = City('newyork', LEVELS, WATER, ROADS, 'newyork-squares.json')
face_dicts(LEVELS, PAVING, EDGE)

if __name__ == '__main__':
    sys.exit(run(NEWYORK, LEVELS, 'newyork_faces', 'New York', sys.argv[1:]))
