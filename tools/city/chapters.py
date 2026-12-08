# -*- coding: utf-8 -*-
"""
What the cities written after London share: the order of the game's chapters, the level files,
and the command line of a city's own script (newyork.py, japan.py).

A chapter of the game is a city of levels/index.json. The order below is the order they are
played in; every script that writes the index keeps it.
"""
import importlib
import json
import os
import traceback

from engine import ROOT, Square, gather_faces

CHAPTERS = ['newyork', 'japan', 'paris', 'london']


def in_order(cities):
    rank = {cid: n for n, cid in enumerate(CHAPTERS)}
    return sorted(cities, key=lambda c: rank.get(c.get('id'), len(rank)))


def face_dicts(levels, ground, edge):
    """Turns each level's {face: name} into the dicts the engine fills from the face modules."""
    for level in levels.values():
        level['faces'] = {face: {'name': name, 'blurb': '', 'ground': ground, 'edge': edge} for face, name in level['faces'].items()}


def write_envelopes(city, levels, display):
    """The level files, and the city's entry in levels/index.json at its place among the chapters."""
    for level in levels.values():
        payload = {'shape': 'cube', 'title': level['title'], 'slot': list(level['slot']), 'seed': level['seed'],
                   'waves': level['waves'], 'mix': level['mix'], 'prompt': level['prompt'], 'sceneFile': level['file']}
        if level.get('solid'):
            payload['solid'] = level['solid']
        with open(os.path.join(ROOT, 'levels', level['level']), 'w', encoding='utf-8', newline='\n') as fh:
            fh.write(json.dumps({'order': level['order'], 'name': level['name'], 'payload': payload}, ensure_ascii=False, indent=2) + '\n')
    path = os.path.join(ROOT, 'levels', 'index.json')
    index = json.load(open(path, encoding='utf-8'))
    cities = [c for c in index.get('cities', []) if c.get('id') != city.name]
    cities.append({'id': city.name, 'name': display, 'file': city.squares_file,
                   'levels': [level['level'] for level in sorted(levels.values(), key=lambda v: v['order'])]})
    index['cities'] = in_order(cities)
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(json.dumps(index, indent=2) + '\n')


def gather_squares(package, cells):
    try:
        squares = list(importlib.import_module(f'{package}.squares').squares())
    except ModuleNotFoundError:
        squares = []
    except Exception:
        print('PROBLEM squares: did not load')
        print(traceback.format_exc())
        squares = []
    done = {tuple(sq.cell) for sq in squares}
    return squares + [Square(cell, name, []) for cell, name in cells.items() if cell not in done]


def run(city, levels, package, display, argv, cells=None):
    """
        python tools/city/<city>.py                 every level's scene, the squares, the level files
        python tools/city/<city>.py --only KEY      one level's scene and nothing else
        python tools/city/<city>.py --preview       also draws captures/<city>-plan.png
        python tools/city/<city>.py --check         plans everything, writes nothing
    """
    cells = cells or {}
    only = argv[argv.index('--only') + 1].upper() if '--only' in argv else None
    if only and only not in levels:
        raise SystemExit(f'--only takes one of {", ".join(levels)}')
    panels, problems = gather_faces(levels, package, only)
    check = '--check' in argv
    for key in levels:
        if only and key != only:
            continue
        if check:
            for item in panels[key]:
                city.plan(item)
            print(f'{key}: planned, {sum(len(p.made) + len(p.objs) for p in panels[key])} objects')
        else:
            scene = city.write_level(key, panels[key])
            print(f'{key}: {levels[key]["file"]}, {len(scene)} objects')
    squares = []
    if not only:
        squares = gather_squares(package, cells)
        if check:
            for sq in squares:
                city.plan(sq)
        else:
            city.write_squares(squares)
            write_envelopes(city, levels, display)
            print(f'squares: {len(squares)}; level files and index written')
    if '--preview' in argv:
        shown = [p for key in levels for p in panels[key] if not only or key == only]
        city.preview(os.path.join(ROOT, 'captures', f'{city.name}-plan.png' if not only else f'{city.name}-plan-{only.lower()}.png'), shown, squares)
    for problem in problems:
        print('PROBLEM', problem)
    return 1 if problems else 0
