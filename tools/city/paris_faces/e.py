# -*- coding: utf-8 -*-
"""
The dressing of level E, the East (game level 2): Bercy, the Jardin des Plantes, the Centre
Pompidou, the Latin Quarter, the Gare de Lyon, the castle of Vincennes. See docs/paris-faces.md.
Coordinates are the face's own, -1 to 1, x east, z south.
"""
from shapely.geometry import Point, box as sbox
import math
from engine import P, blob, disc, grove, patch, rect, row, strip

COBBLE = '#e2cda4'
RAIL = '#8b8fa3'


def A(o, **args):
    """Arguments P cannot take by name (a prop's own `kind`)."""
    o.setdefault('args', {}).update(args)
    return o


def T(b, face):
    """Bercy: the still life on the old wine quay. Table things on the board, cellar things round it."""
    # The three casks were one cask three times. The mice's barrel lies on its cradle along the
    # quay, its tap toward their road and dripping; one stands with a candle and a cat asleep on
    # its head (out of the way of the cork's last bounce); the third lies turned in the corner.
    b.move('cask', near=(-0.8, 0.38), to=(-0.86, 0.36), rot=90, s=0.75, seed=2)
    b.move('cask', near=(0.76, 0.4), to=(0.84, 0.3), rot=-20, s=0.8, seed=1)
    b.move('cask', near=(0.8, -0.8), to=(0.8, -0.78), rot=58, s=0.82, seed=4)
    b.add(P('eastCatNap', 0.81, 0.33, -30, s=0.75, y=0.317, coat='tabby', seed=1))
    # the grove of two round trees (small beside the bottle) becomes cellar things: a demijohn and
    # a second crate, another from the first
    b.drop('grove')
    b.add(P('eastBottleCrate', -0.8, -0.78, 20, s=1.05, seed=1),
          P('eastBottleCrate', -0.82, -0.38, 100, s=0.85, seed=2),
          P('eastBottleCrate', 0.84, -0.27, 84, s=0.85, seed=0))
    # the old wine store's wall and its cellar door at the back of the quay, the mouse hole in it
    b.add(P('eastCellarDoor', 0.1, -0.92, 0, reach=0.6, length=1.0))
    # the quay: cobbles with the old wine-wagon rails in them down the east side, flags in the west
    b.add(strip([(0.76, -1.0), (0.76, 0.56)], 0.2, COBBLE, h=0.004),
          strip([(0.71, -1.0), (0.71, 0.56)], 0.012, RAIL, h=0.008),
          strip([(0.81, -1.0), (0.81, 0.56)], 0.012, RAIL, h=0.008),
          disc(-0.82, -0.62, 0.2, '#ead7b0', h=0.004))
    # on the board: the corkscrew with its cork, two more glasses at other levels, the terrine
    # under its wax, vine leaves and walnuts and the cheese knife
    b.add(P('eastCorkscrew', -0.38, -0.02, 15, y=0.04, s=1.35),
          P('eastGlass', -0.38, -0.42, y=0.04, seed=1),
          P('eastGlass', 0.36, -0.44, y=0.04, seed=3),
          P('eastWaxJar', 0.36, 0.27, -10, y=0.04, s=0.9),
          P('eastVineLeaves', -0.02, -0.6, 160, y=0.04, s=0.85, seed=1))


def F(b, face):
    """The Jardin des Plantes: a botanical garden of beds each its own, the allee of planes, the menagerie."""
    # the six beds in two identical columns, the four identical cones, the round trees and the pine
    b.drop('flowerBed').drop('grove').drop('topiary', near=(-0.16, -0.9)).drop('topiary', near=(0.16, -0.9))
    b.move('topiary', near=(-0.16, 0.9), seed=2)
    b.move('topiary', near=(0.16, 0.9), seed=3)
    # the west glasshouse was the palm house's twin: the menagerie takes its place
    b.drop('glasshouse', near=(-0.52, 0.56))
    # ground in three tones: the lawns mown in stripes, the meadow with its flowers round the
    # giraffe and in the corners, the gravel walks; the menagerie keeps its sand
    MOWN = '#92e675'
    MEADOW = '#9ad85c'
    GRAVEL = '#efe0bf'
    for x in (-0.87, -0.75, -0.63, -0.51, -0.39, -0.27, 0.27, 0.39, 0.51, 0.63, 0.75, 0.87):
        b.add(strip([(x, -0.82), (x, -0.12)], 0.06, MOWN, h=0.003))
    for x in (-0.18, 0.18):
        b.add(strip([(x, 0.12), (x, 0.8)], 0.06, MOWN, h=0.003))
    b.add(patch(blob(0.68, 0.12, 0.3, 0.24, wobble=0.08, seed=11), MEADOW, h=0.004),
          patch(blob(0.91, 0.68, 0.08, 0.3, wobble=0.05, seed=12), MEADOW, h=0.004),
          patch(blob(0.21, 0.62, 0.08, 0.28, wobble=0.05, seed=13), MEADOW, h=0.004),
          patch(blob(-0.56, 0.54, 0.44, 0.42, wobble=0.1, seed=7), '#e9dcae', h=0.004),
          strip([(-0.92, -0.395), (-0.14, -0.395)], 0.04, GRAVEL, h=0.005),
          strip([(0.12, -0.3), (0.42, -0.3)], 0.04, GRAVEL, h=0.005))
    # far side, kept low: the front of the Grande Galerie de l'Evolution at the end of the avenue
    b.add(P('eastGalerie', 0, -0.89, 0, len=0.9, reach=0.5))
    # the avenue of clipped planes down both sides of the main walk
    b.add(P('eastClippedPlanes', -0.2, -0.44, 0, n=5, len=0.6, seed=0, reach=0.35),
          P('eastClippedPlanes', 0.2, -0.44, 0, n=5, len=0.6, seed=3, reach=0.35))
    # north-west: the botanical school in its rows, the maze hill with the gloriette
    b.add(P('eastBotanySchool', -0.57, -0.6, 0, w=0.6, d=0.36, seed=1, reach=0.35),
          P('eastMazeHill', -0.6, -0.23, 0, r=0.14),
          P('eastBenchFolk', -0.32, -0.11, 180, what=0))
    # north-east: the old cedar of Lebanon on its mound, the roses, the kitchen beds, the labels
    b.add(P('eastCedarMound', 0.63, -0.56, 0, seed=1, reach=0.25),
          P('eastMeadow', 0.63, -0.56, 0, w=0.5, d=0.44, n=60, seed=4, keep=[[0, 0, 0.2]], reach=0.25),
          P('roseBed', 0.8, -0.88, seed=1, s=0.75),
          P('vegPatch', 0.5, -0.22, 0, s=0.68, seed=1),
          P('eastPlantLabels', 0.31, -0.37, -10, n=3, seed=2),
          P('gardener', 0.4, 0.08, -30, s=0.95))
    # east: the giraffe's paddock in meadow (its walk and the keeper's path kept clear), a bench
    # on the avenue where a child runs a hoop
    b.add(P('eastMeadow', 0.72, 0.12, 0, w=0.46, d=0.28, n=64, seed=5, keep=[[0.13, -0.17, 0.17], [0.06, 0.24, 0.08]], reach=0.25),
          P('eastMeadow', 0.91, 0.66, 0, w=0.12, d=0.56, n=30, seed=6, reach=0.3),
          P('eastMeadow', 0.21, 0.63, 0, w=0.14, d=0.46, n=26, seed=7, reach=0.25),
          P('eastBenchFolk', 0.15, 0.25, -90, what=1, run=0.15))
    # the menagerie: the aviary, the flamingos' pond, the old tortoise
    b.add(P('eastAviary', -0.79, 0.29, 0),
          P('eastFlamingos', -0.36, 0.64, 0, reach=0.3),
          P('eastTortoise', -0.79, 0.75, 10, s=0.9, reach=0.3))


def B(b, face):
    """The Centre Pompidou: the piazza and its street performers, the Stravinsky fountain."""
    # the small round fountain, the red folly and the cafe (the station has one too) make way
    b.drop('fountain').drop('folie').drop('cafe').drop('grove')
    b.add(P('chestnut', -0.82, -0.8, seed=2, s=0.85), P('planeTree', -0.5, -0.86, seed=4, s=0.75),
          P('blossomTree', 0.42, -0.86, seed=1, s=0.8))
    # the piazza: bands of a second tone across it, as its paving runs
    for z in (0.4, 0.56, 0.72):
        b.add(strip([(-0.92, z), (0.3, z)], 0.018, '#ead6b2', h=0.004))
    # the fountain of odd machines, the performers in a row and the people sitting to watch
    # (clear of the bubble man's corner and the dog's run along the south edge)
    # (the two white funnels of the car park stand at x -0.42 and -0.2, z 0.55; the bubble man at
    # -0.3, 0.84 and his dog's run along the south edge are the scene's)
    b.add(P('eastStravinsky', 0.64, 0.6, 0, s=0.9, reach=0.3),
          P('eastCaricaturist', -0.8, 0.5, 0, s=1.2, seed=2),
          P('eastJuggler', -0.66, 0.68, 0, s=1.35, seed=1),
          P('eastSlopeCrowd', -0.05, 0.4, 180, s=1.2, reach=0.35, n=6, seed=3),
          P('eastFireEater', 0.17, 0.64, -20, s=1.35, seed=0),
          P('eastLivingStatue', 0.25, 0.44, -30, s=1.3))


def L(b, face):
    """The Latin Quarter: students, chess, jazz at a cellar door, bicycles, cats, its own fountain."""
    b.drop('bookstalls', near=(0.47, 0.14)).drop('grove').drop('streetLamp')
    b.move('houseRow', near=(-0.16, -0.88), to=(-0.2, -0.88), length=0.8)
    b.add(P('painter', 0.47, 0.16, 90, seed=2),
          P('blossomTree', 0.34, 0.64, seed=3, s=0.85), P('chestnut', 0.3, -0.52, seed=2, s=0.75),
          A(P('streetLamp', 0.47, 0.44), kind=1),
          P('eastStMichel', 0.38, -0.86, 0, s=0.85),
          P('eastJazzTrio', -0.55, 0.8, 0),
          P('eastCatNap', -0.66, 0.76, 0, y=0.216, coat='ginger', seed=2),
          P('eastCatNap', 0.16, -0.64, 40, coat='sooty', seed=4),
          P('chessPlayers', 0.0, 0.78, 0, seed=2),
          P('bikeRack', 0.3, 0.88, 0, n=3, seed=1),
          P('eastStudents', -0.5, -0.66, 0, seed=1),
          strip([(0.48, -1.0), (0.48, 0.6)], 0.16, '#e8d6b4', h=0.004),
          strip([(-0.92, 0.66), (0.3, 0.66)], 0.03, '#e8d6b4', h=0.004))


def R(b, face):
    """The Gare de Lyon: the forecourt alive, the tracks with their signal and water crane."""
    # the red train stood with its engine past the east edge: in, so that the engine is whole
    b.move('train', to=(0.46, -0.57))
    b.drop('grove')
    b.add(P('planeTree', -0.84, -0.84, seed=7, s=0.85), P('chestnut', -0.86, 0.42, seed=1, s=0.8),
          P('eastTaxi', -0.56, -0.66, 90, seed=0), P('eastTaxi', -0.56, -0.38, 90, seed=2),
          P('eastTaxi', -0.82, -0.5, 90, seed=1),
          P('newsKiosk', -0.86, 0.06, 90, seed=2),
          P('pigeons', -0.5, -0.04, seed=3, n=5),
          P('eastPorter', -0.4, -0.1, 0, seed=1, walk=0.22),
          P('eastPorter', -0.7, 0.3, 90, seed=5, walk=0.12),
          P('eastTrackside', 0.96, -0.14, 270, what=0),
          P('eastTrackside', 0.9, -0.36, 180, what=1))


def D(b, face):
    """Vincennes: the little medieval fair on the green round the walls."""
    b.drop('hill').drop('grove')
    # the four corners beyond the moat are the Bois de Vincennes: the lake with its rowing boat
    # and temple, a picnic under the poplar, a cyclist on a gravel ride, sheep under a chestnut
    ride = [(round(1.15 * math.cos(math.radians(a)) - 0.81, 3), round(1.15 * math.sin(math.radians(a)) - 0.81, 3))
            for a in (34, 39.5, 45, 50.5, 56)]
    b.add(P('eastRowingPond', -0.86, -0.86, 0, r=0.34, reach=0.4),
          P('willow', -0.9, -0.56, seed=2, s=0.6),
          P('poplar', 0.86, -0.86, seed=2, s=0.85),
          P('eastPicnic', 0.66, -0.87, 20, seed=1),
          P('chestnut', 0.92, -0.6, seed=3, s=0.6),
          P('eastCyclist', 0.81, 0.81, 0, path=[list(p) for p in ride], seed=2, reach=0.35),
          P('pineTree', 0.4, 0.97, seed=1, s=0.55),
          P('cypress', 0.95, 0.95, seed=1, s=0.5),
          P('eastSheep', -0.84, 0.84, 0, n=3, seed=1),
          P('chestnut', -0.93, 0.6, seed=1, s=0.6))
    # west: the tents of the fair; east: the archery butts and their range; north: the banners;
    # south: the knight on his hobby horse and his squire with the coconuts
    for z, seed in ((-0.34, 0), (0.0, 1), (0.32, 3)):
        b.add(P('eastFairTent', -0.71, z, 90, s=0.9, seed=seed))
    b.add(P('eastArchery', 0.71, -0.34, 0, s=0.75, range=0.62, reach=0.5))
    for i, x in enumerate((-0.45, -0.15, 0.15, 0.45)):
        b.add(P('eastBanner', x, -0.72, 0, seed=i + 2 * (i % 2)))
    b.add(P('eastHobbyKnight', -0.36, 0.72, 0, run=0.3, reach=0.4))
