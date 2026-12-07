# -*- coding: utf-8 -*-
"""
The sixth piece of Paris: the Bois de Boulogne and Versailles, a brick out to the west, planned
with the same engine as London (engine.py). tools/city/build.py plans the five crosses of Paris
and its squares; this file plans only this level and touches nothing of theirs.

    python tools/city/versailles.py             writes levels/paris-versailles.scene.json and the level file
    python tools/city/versailles.py --preview   also draws captures/versailles-plan.png
    python tools/city/versailles.py --check     plans, writes nothing

What stands on the faces is written in tools/city/versailles_faces/ (va.py, vb.py, vc.py), each
with FACES and panels() as docs/london.md describes for London.

The brick lies on slot (-6, -1): its east end (R) touches La Défense, and the great axis of Paris
(the road `axe`, z = -2 in city coordinates) runs on west through it: past the children's garden,
up the avenue to the palace gate, through the palace, and out along the Grand Canal.

    L (-7,-1)   T1 (-6,-1)  T2 (-5,-1)   R (-4,-1)        B1, B2 one row north, F1, F2 one row south,
    Grand Canal   the palace and its courts   the Bois      D1, D2 two rows south
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from shapely.geometry import Polygon  # noqa: E402

from engine import AVENUE, ROOT, City, gather_faces  # noqa: E402

LEVEL_FILE = 'f1a2b3c4-5d6e-4f70-8a91-b2c3d4e5f607.json'

LEVELS = {
    'V': dict(
        file='paris-versailles.scene.json', slot=(-6, -1), solid='brick', order=6, name='Versailles',
        title='West, through the wood to the palace', prompt='A longer shape: four of its faces are double.', seed=61,
        waves=[['T'], ['F', 'R'], ['B', 'L'], ['D']], mix=[0, 1, 1, 0],
        modules={'va': 'TL', 'vb': 'FD', 'vc': 'BR'},
        faces={'T': 'Château de Versailles', 'L': 'Le Grand Canal', 'F': 'Les Jardins & l\'Orangerie',
               'D': 'Le Hameau de la Reine', 'B': 'Longchamp', 'R': "Jardin d'Acclimatation"}),
}
for _level in LEVELS.values():
    _level['faces'] = {face: {'name': name, 'blurb': '', 'ground': '#efe4cf', 'edge': '#b9aa8f'} for face, name in _level['faces'].items()}

# No river comes this far; the Grand Canal and every pond are the faces' own (Panel ponds).
WATER = Polygon()

# The axis of Paris, carried on west from La Défense (build.py ends its `axe` at x = -7).
ROADS = [
    ('axe', [(-15, -2), (-7, -2)], 0.24, AVENUE),
]

VERSAILLES = City('versailles', LEVELS, WATER, ROADS, 'paris-versailles-squares.json', [])


def write_envelope():
    level = LEVELS['V']
    payload = {'shape': 'cube', 'solid': level['solid'], 'title': level['title'], 'slot': list(level['slot']), 'seed': level['seed'],
               'waves': level['waves'], 'mix': level['mix'], 'prompt': level['prompt'], 'sceneFile': level['file']}
    with open(os.path.join(ROOT, 'levels', LEVEL_FILE), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(json.dumps({'order': level['order'], 'name': level['name'], 'payload': payload}, ensure_ascii=False, indent=2) + '\n')


def main(argv):
    panels, problems = gather_faces(LEVELS, 'versailles_faces')
    if '--check' in argv:
        for item in panels['V']:
            VERSAILLES.plan(item)
        print(f'V: planned, {sum(len(p.made) + len(p.objs) for p in panels["V"])} objects')
    else:
        scene = VERSAILLES.write_level('V', panels['V'])
        write_envelope()
        print(f'V: {LEVELS["V"]["file"]}, {len(scene)} objects; level file written')
    if '--preview' in argv:
        VERSAILLES.preview(os.path.join(ROOT, 'captures', 'versailles-plan.png'), panels['V'], [])
    for problem in problems:
        print('PROBLEM', problem)
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
