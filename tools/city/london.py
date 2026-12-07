# -*- coding: utf-8 -*-
"""
London: seven levels planned as one flat city (see engine.py for how a city is cut into levels,
and docs/london.md for the plan in words).

    python tools/city/london.py                 writes every level's scene, the squares, the level files
    python tools/city/london.py --only WM       writes one level's scene and nothing else
    python tools/city/london.py --squares       writes the squares and nothing else
    python tools/city/london.py --preview       also draws captures/london-plan.png
    python tools/city/london.py --check         plans everything, writes nothing

What stands on the faces is written in tools/city/london_faces/, one module for each half of a
level (three faces): the module's FACES gives its faces their name and note, its panels() the
contents. A module that is missing or fails leaves its faces bare, and says so; the rest is written.

City coordinates: one unit a tile, x east, z south; the panel in cell (i, j) is the square of
side 2 centred on (2i, 2j).
"""
import importlib
import json
import os
import sys
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from shapely.geometry import Point, box as sbox  # noqa: E402
from shapely.ops import unary_union  # noqa: E402

from engine import AVENUE, ROOT, City, Square, band, gather_faces, soften  # noqa: E402

STONE = '#efe4cf'
EDGE = '#b9aa8f'

# ------------------------------------------------------------------ the levels and their faces
#
# key: the scene file, the slot of the level's first panel, the solid, the two modules that fill
# it (which faces each), the level's own file, and a name for every face. The modules may give a
# face another name, and give it its note (blurb), ground and edge.

LEVELS = {
    'WM': dict(
        file='london-westminster.scene.json', slot=(0, 0), order=1, name='Westminster', level='london-1-westminster.json',
        title='Westminster', prompt='A new city! The river runs through it.', seed=71,
        waves=[['T', 'F', 'R'], ['B', 'L', 'D']], mix=[1, 1],
        modules={'wm': 'TBL', 'wx': 'RFD'},
        faces={'T': 'Big Ben & Parliament', 'B': 'Buckingham Palace', 'L': 'Westminster Abbey',
               'R': 'The Embankment', 'F': 'The South Bank', 'D': 'Afternoon Tea'}),
    'CT': dict(
        file='london-city.scene.json', slot=(2, 1), order=2, name='The City', level='london-2-city.json',
        title='The City', prompt='Follow the river from bridge to bridge.', seed=83,
        waves=[['T', 'L', 'R'], ['B', 'F', 'D']], mix=[2, 2],
        modules={'ct': 'TLR', 'cx': 'BFD'},
        faces={'T': "St Paul's & London Bridge", 'L': 'Bankside & the Globe', 'R': 'Tower Bridge',
               'B': 'Bank & Leadenhall Market', 'F': 'The Shard & Borough Market', 'D': 'The Pub'}),
    'KE': dict(
        file='london-kensington.scene.json', slot=(-2, -1), order=3, name='Kensington & Chelsea', level='london-3-kensington.json',
        title='Kensington & Chelsea', prompt='Parks, museums and painted houses.', seed=97,
        waves=[['T', 'F', 'L', 'R'], ['B', 'D']], mix=[3, 1],
        modules={'ke': 'TLR', 'kx': 'BFD'},
        faces={'T': 'Hyde Park & the Serpentine', 'L': 'Albertopolis', 'R': 'Hyde Park Corner',
               'B': 'Notting Hill', 'F': 'Chelsea & the Flower Show', 'D': 'Battersea Power Station'}),
    'WE': dict(
        file='london-westend.scene.json', slot=(1, -3), order=4, name='The West End', level='london-4-westend.json',
        title='The West End', prompt='Lights, shops and a column with lions.', seed=101,
        waves=[['T', 'F', 'D', 'L'], ['R', 'B']], mix=[4, 2],
        modules={'we': 'TFD', 'wz': 'LRB'},
        faces={'T': 'Covent Garden', 'F': 'Theatreland & Chinatown', 'D': 'Trafalgar Square',
               'L': 'Oxford Street & Regent Street', 'R': 'The British Museum', 'B': "King's Cross & St Pancras"}),
    'NL': dict(
        file='london-north.scene.json', slot=(-1, -4), order=5, name='North London', level='london-5-north.json',
        title='North London', prompt='All six at once. Follow the canal.', seed=113,
        waves=[['T', 'F', 'B', 'L', 'R', 'D']], mix=[6],
        modules={'nl': 'TLR', 'nx': 'BFD'},
        faces={'T': "The Zoo & Regent's Park", 'L': "Lord's & Little Venice", 'R': 'Camden Lock',
               'B': 'Hampstead Heath', 'F': 'Baker Street', 'D': 'Rain Again'}),
    'SL': dict(
        file='london-south.scene.json', slot=(-1, 3), order=6, name='South of the River', level='london-6-south.json',
        title='South of the River', prompt='Palaces, glasshouses and dinosaurs.', seed=127,
        waves=[['T', 'F', 'B', 'L', 'R', 'D']], mix=[8],
        modules={'sl': 'TLR', 'sx': 'BFD'},
        faces={'T': 'Kew Gardens', 'L': 'Hampton Court', 'R': 'Crystal Palace',
               'B': 'Brixton', 'F': 'Strawberries & Cream', 'D': 'Richmond Park'}),
    'GR': dict(
        file='london-greenwich.scene.json', slot=(5, 1), solid='brick', order=7, name='Greenwich', level='london-7-greenwich.json',
        title='Down the river to Greenwich', prompt='A long one: the river, the docks, the hill of time.', seed=139,
        waves=[['T', 'L', 'R'], ['B', 'F', 'D']], mix=[2, 3],
        modules={'gr': 'LTB', 'gx': 'RFD'},
        faces={'L': 'Wapping Wharves', 'T': 'Greenwich & the Cutty Sark', 'B': 'Canary Wharf',
               'R': 'The Thames Barrier', 'F': 'Greenwich Park & the Observatory', 'D': 'Longitude'}),
}

# ------------------------------------------------------------------ the water
#
# The Thames comes in from the west along the south edge of Chelsea and Westminster (as the Seine
# does in Paris), turns down past the Embankment, runs through the middle of the City's faces and
# on east to Greenwich, where it keeps to the north to leave the south bank deep.
RIVER = 0.79
THAMES_LINE_W = [(-5.4, RIVER), (1.7, RIVER), (2.8, 2.0), (3.6, 2.12)]
THAMES_LINE_E = [(2.8, 2.0), (3.6, 2.12), (5.0, 2.12), (6.0, 2.0), (7.2, 2.0), (8.6, 1.62), (13.2, 1.62), (15.4, 1.42)]
THAMES = unary_union([band(THAMES_LINE_W, 0.21, r=0.5, cap='round'), band(THAMES_LINE_E, 0.28, r=0.5, cap='round')])
# The Regent's Canal: a pool at Little Venice, east past Lord's, through the Zoo, the lock at
# Camden, and into a basin at King's Cross.
CANAL_Z = -8.55
CANAL = unary_union([
    band([(-4.5, CANAL_Z), (2.0, CANAL_Z)], 0.12, cap='round'),
    Point(-4.45, CANAL_Z + 0.03).buffer(0.3),
    soften(sbox(1.5, CANAL_Z - 0.22, 2.5, CANAL_Z + 0.22), 0.08),
])
WATER = unary_union([THAMES, CANAL])

MOUTHS = [
    {'x': -5, 'z0': RIVER - 0.21, 'z1': RIVER + 0.21, 'side': 'west'},
    {'x': 15, 'z0': 1.18, 'z1': 1.74, 'side': 'east'},
]

# ------------------------------------------------------------------ the roads
#
# name, centre line, width, colour. A panel may restyle a road or refuse it (Panel.style): a still
# life refuses them all, a park turns one into a sandy ride. No road is drawn on water: where one
# crosses the river there is a bridge to build.
ROADS = [
    ('mall', [(-7, -2), (5, -2)], 0.24, AVENUE),           # Kensington Gore, Rotten Row, Hyde Park Corner, The Mall, Trafalgar Square, Fleet Street
    ('regent', [(0, -9), (0, 3)], 0.2, AVENUE),            # Camden High Street, Regent Street, Piccadilly Circus, Whitehall, Westminster Bridge, Waterloo
    ('charing', [(2, -9), (2, 0.4)], 0.2, AVENUE),         # King's Cross, Covent Garden, Charing Cross Road, Trafalgar Square, down to the Embankment
    ('lambeth', [(-2, -3), (-2, 5.36)], 0.2, AVENUE),      # Park Lane, Hyde Park Corner, past the Abbey, Lambeth Bridge, Vauxhall, Brixton Road
    ('bishopsgate', [(4, -3), (4, 5)], 0.2, AVENUE),       # the City towers, Bank, London Bridge, Borough High Street
    ('albert', [(-4, -1), (-4, 3)], 0.18, AVENUE),         # Exhibition Road, the Albert Bridge, Battersea
    ('kennington', [(-3, 4), (5, 4)], 0.2, AVENUE),        # Brixton, the Elephant & Castle, Borough
    ('oxford', [(-1, -5.4), (5, -5.4)], 0.2, AVENUE),      # Oxford Street, Long Acre, Great Russell Street
    ('euston', [(-5, -7.36), (3, -7.36)], 0.2, AVENUE),    # Marylebone Road and Euston Road, south of the canal
    ('circular', [(-5, 5.36), (1, 5.36)], 0.18, AVENUE),   # past the gates of Hampton Court, Kew and Crystal Palace
    ('meridian', [(10, -1), (10, 7)], 0.045, '#ffcb47'),   # the Prime Meridian, a brass line through Greenwich
]

LONDON = City('london', LEVELS, WATER, ROADS, 'london-squares.json', MOUTHS)
for _level in LEVELS.values():
    _level['faces'] = {face: {'name': name, 'blurb': '', 'ground': STONE, 'edge': EDGE} for face, name in _level['faces'].items()}

# The cells that belong to no level, where the levels' streets meet (tools/city/london_faces/squares.py).
SQUARE_CELLS = {(0, -2): 'Piccadilly Circus', (-1, 1): 'Vauxhall Cross', (1, 2): 'Elephant & Castle', (2, -1): 'The Square Mile'}


# ------------------------------------------------------------------ gathering the faces

def gather(only=None):
    """Every panel of every level, from the face modules; bare panels where a module gives none."""
    return gather_faces(LEVELS, 'london_faces', only)


def gather_squares():
    try:
        mod = importlib.import_module('london_faces.squares')
        squares = list(mod.squares())
    except ModuleNotFoundError:
        squares = []
    except Exception:
        print('PROBLEM squares: did not load')
        print(traceback.format_exc())
        squares = []
    done = {tuple(sq.cell) for sq in squares}
    for cell, name in SQUARE_CELLS.items():
        if cell not in done:
            squares.append(Square(cell, name, []))
    return squares


def write_envelopes():
    """The level files, and London's entry in levels/index.json after whatever cities are there."""
    for key, level in LEVELS.items():
        payload = {'shape': 'cube', 'title': level['title'], 'slot': list(level['slot']), 'seed': level['seed'],
                   'waves': level['waves'], 'mix': level['mix'], 'prompt': level['prompt'], 'sceneFile': level['file']}
        if level.get('solid'):
            payload['solid'] = level['solid']
        with open(os.path.join(ROOT, 'levels', level['level']), 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(json.dumps({'order': level['order'], 'name': level['name'], 'payload': payload}, ensure_ascii=False, indent=2) + '\n')
    path = os.path.join(ROOT, 'levels', 'index.json')
    index = json.load(open(path, encoding='utf-8'))
    cities = [c for c in index.get('cities', []) if c.get('id') != 'london']
    cities.append({'id': 'london', 'name': 'London', 'file': LONDON.squares_file,
                   'levels': [level['level'] for level in sorted(LEVELS.values(), key=lambda v: v['order'])]})
    index['cities'] = cities
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(json.dumps(index, indent=2) + '\n')


def main(argv):
    if '--squares' in argv:
        squares = gather_squares()
        LONDON.write_squares(squares)
        print(f'squares: {len(squares)} written to {LONDON.squares_file}')
        if '--preview' in argv:
            LONDON.preview(os.path.join(ROOT, 'captures', 'london-plan-squares.png'), [], squares)
        return 0
    only = argv[argv.index('--only') + 1].upper() if '--only' in argv else None
    if only and only not in LEVELS:
        raise SystemExit(f'--only takes one of {", ".join(LEVELS)}')
    panels, problems = gather(only)
    check = '--check' in argv
    for key in LEVELS:
        if only and key != only:
            continue
        if check:
            for item in panels[key]:
                LONDON.plan(item)
            print(f'{key}: planned, {sum(len(p.made) + len(p.objs) for p in panels[key])} objects')
        else:
            scene = LONDON.write_level(key, panels[key])
            print(f'{key}: {LEVELS[key]["file"]}, {len(scene)} objects')
    squares = []
    if not only:
        squares = gather_squares()
        if check:
            for sq in squares:
                LONDON.plan(sq)
        else:
            LONDON.write_squares(squares)
            write_envelopes()
            print(f'squares: {len(squares)}; level files and index written')
    if '--preview' in argv:
        shown = [p for key in LEVELS for p in panels[key] if not only or key == only]
        LONDON.preview(os.path.join(ROOT, 'captures', 'london-plan.png' if not only else f'london-plan-{only.lower()}.png'), shown, squares)
    for problem in problems:
        print('PROBLEM', problem)
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
