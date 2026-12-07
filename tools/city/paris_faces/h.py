# -*- coding: utf-8 -*-
"""
The dressing of level H, the Heart of Paris (game level 1): see docs/paris-faces.md.

Each function takes the face's Block as tools/city/build.py made it (the landmark, the water, the
little scene) and makes the face as rich as its landmark: nothing repeated, no plain ground, the
scene's run kept clear. Coordinates are the face's own, -1 to 1, x east and z south. The small
things whose kind starts with `heart` are in src/three/props/fine/heart.js.
"""
import math

from shapely.geometry import box as sbox
from engine import P as _P, disc, grove, patch, rect, strip


def P(name, x=0.0, z=0.0, rot=0, s=None, y=None, reach=None, **args):
    """engine.P, but an argument that is itself called `kind` can be given, as `kind_=`."""
    o = _P(name, x, z, rot, s, y, reach)
    if args:
        o['args'] = {('kind' if k == 'kind_' else k): v for k, v in args.items()}
    return o


def ring(cx, cz, r0, r1, n=24, a0=0.0, a1=360.0):
    """An annulus (or a sector of one) as quads, for `patch`: [(points), ...]."""
    out = []
    for i in range(n):
        a = math.radians(a0 + (a1 - a0) * i / n)
        b = math.radians(a0 + (a1 - a0) * (i + 1) / n)
        out.append([(round(cx + math.sin(a) * r0, 3), round(cz - math.cos(a) * r0, 3)),
                    (round(cx + math.sin(a) * r1, 3), round(cz - math.cos(a) * r1, 3)),
                    (round(cx + math.sin(b) * r1, 3), round(cz - math.cos(b) * r1, 3)),
                    (round(cx + math.sin(b) * r0, 3), round(cz - math.cos(b) * r0, 3))])
    return out


# ------------------------------------------------------------------ T: the Louvre

def T(b, face):
    """
    The court and the quay. The palace fills the face (its wings run x +-0.63 to +-0.93, the
    pavilions come down to z 0.37), so the life is inside the court and along the quay.
    The `heist` runs out of the west pavilion at (-0.6, 0.19), down to (-0.47, 0.41), along the
    quay at z 0.41 to x 0.45 and over the bridge: nothing stands between z 0.36 and 0.48 from
    x -0.53 to 0.5, and nothing taller than a person south of that as far as the wall (the
    picture is carried 0.17 wide at 0.25 to 0.38 up).
    """
    # what stood in the court when it was plain: the tree stood in the thief's way out
    b.drop('fountain').drop('topiary').drop('planeTree').drop('streetLamp')
    b.move('boat', to=(-0.08, 0.86), rot=180, s=1.0)
    # the paving of the cour Napoleon: a frame round the pyramid and lines out to the corners
    frame = '#ead8b4'
    b.add(patch(rect(-0.36, -0.36, 0.36, 0.36), frame, h=0.007),
          patch(rect(-0.325, -0.325, 0.325, 0.325), '#fff7e6', h=0.008),
          strip([(-0.34, -0.34), (-0.6, -0.6)], 0.022, frame, h=0.007),
          strip([(0.34, -0.34), (0.6, -0.6)], 0.022, frame, h=0.007),
          strip([(-0.6, 0.0), (-0.36, 0.0)], 0.022, frame, h=0.007),
          strip([(0.36, 0.0), (0.6, 0.0)], 0.022, frame, h=0.007),
          strip([(0.0, -0.6), (0.0, -0.36)], 0.022, frame, h=0.007),
          # the quay: setts of a second tone either side of the walk, a carpet of grass at the Tuileries end
          patch(rect(-0.56, 0.36, 0.99, 0.385), '#eadbbd', h=0.006),
          patch(rect(-0.56, 0.495, 0.99, 0.52), '#eadbbd', h=0.006),
          patch(rect(-0.99, 0.385, -0.88, 0.515), '#7fd060', h=0.009),
          patch(rect(-0.975, 0.4, -0.895, 0.5), '#63c552', h=0.011),
          patch(rect(-0.68, 0.385, -0.55, 0.515), '#7fd060', h=0.009),
          patch(rect(-0.665, 0.4, -0.565, 0.5), '#63c552', h=0.011))
    b.add(
        # the court: two of the three-cornered pools, the queue for the pyramid, a copyist
        P('heartPool', -0.45, -0.45, 0, seed=0),
        P('heartPool', 0.45, -0.45, -90, seed=1),
        P('heartQueue', 0.25, 0.305, s=0.8, reach=0.3),
        P('painter', -0.35, 0.17, 200, seed=2),
        P('pigeons', -0.2, -0.47, 40, s=0.8, n=4, seed=1),
        # the quay, west to east: the Tuileries end, where the walk goes under the arch of the
        # Carrousel between clipped trees of two cuts; the booksellers along the river wall; a lamp
        P('heartCarrouselArch', -0.78, 0.44, 0, s=0.75),
        P('topiary', -0.935, 0.45, seed=2),
        P('topiary', -0.615, 0.45, seed=3),
        P('heartBouquiniste', -0.3, 0.56, s=0.9, seed=0, reach=0.3),
        P('heartBouquiniste', 0.08, 0.56, s=0.9, seed=1, reach=0.3),
        P('heartBouquiniste', 0.78, 0.56, s=0.9, seed=2, reach=0.3),
        P('streetLamp', 0.585, 0.47, kind_=2),
        # the river: a barge moored under the wall, somebody rowing below the bridge
        P('barge', -0.66, 0.655, seed=0, reach=0.35),
        P('rowboat', 0.8, 0.8, 200, kind_=0),
    )


def F(b, face):
    """
    A still life: table things only, each one different, at the size of the cup. The cloth is
    +-0.72; beyond it is the bare table, and the things there stand on y 0. The sparrow sits at
    (-0.5, 0.56), hops to the top of the croissant at (0.34, 0.36) and flies back a third of a
    tile up with its wings out: nothing stands under that line, and nothing within 0.25 of its
    perch is taller than the napkin. The houses and the cafe stay the backdrop.
    """
    # street things on a breakfast table: two lamps that were copies, and trees at the near corners
    b.drop('streetLamp', near=(-0.86, 0.3)).drop('streetLamp', near=(0.86, 0.34)).drop('grove')
    CLOTH = 0.016
    b.add(
        # on the cloth: the vase behind the baguette, the tit at the crumbs of its torn end, the napkin
        P('heartBudVase', 0.6, -0.58, 30, y=CLOTH),
        P('heartTit', 0.63, -0.04, 10, y=CLOTH, s=0.9),
        P('heartNapkin', -0.56, 0.28, -35, y=CLOTH),
        # on the table to the west: the sugar and its ants, who are off to the butter
        P('heartSugar', -0.87, -0.3, -90, reach=0.4),
        P('heartButter', -0.865, 0.47, 90),
        # to the east: the juice, tall, at the back; the jam and its wasp
        P('heartJuice', 0.87, -0.45, -90),
        P('heartJam', 0.86, 0.36, 90, reach=0.3),
        # along the near edge: the egg and its soldiers, the paper lying over the hem of the cloth
        P('heartEggCup', -0.17, 0.872, 20, s=0.85),
        P('heartNewspaper', 0.36, 0.842, 5, s=0.9, reach=0.36),
        # where a cup stood before
        disc(-0.74, 0.86, 0.085, '#e3c39c', h=0.0025),
        disc(-0.74, 0.86, 0.068, '#fff7ec', h=0.0035),
    )



def B(b, face):
    """
    The square: the obelisk in the middle, traffic on a ring of radius 0.66, the jets of the
    `flypast` 1.3 up (nothing here is taller than the wheel). Inside the ring everything stands
    on the paving disc (y 0.01).
    """
    for sx in (-1, 1):
        for sz in (-1, 1):
            b.drop('streetLamp', near=(sx * 0.6, sz * 0.6))
    b.drop('fountain', near=(0, -0.47)).drop('fountain', near=(0, 0.47)).drop('grove')
    Y = 0.01
    road = '#cfc8da'
    brass = '#e2ad45'
    # the paving: the carriageway the traffic keeps to, a kerb line inside it, a brass ring round
    # the obelisk and the hour lines of its sundial fanning out to the north, each to a stud
    for q in ring(0, 0, 0.585, 0.745, n=28):
        b.add(patch(q, road, h=0.004, y=0.008))
    for q in ring(0, 0, 0.555, 0.57, n=28):
        b.add(patch(q, '#e3d3b4', h=0.004, y=0.008))
    for q in ring(0, 0, 0.3, 0.318, n=20):
        b.add(patch(q, brass, h=0.004, y=0.0085))
    for a in (-74, -52, -30, 30, 52, 74):
        b.add(patch(ring(0, 0, 0.33, 0.53, n=1, a0=a - 0.9, a1=a + 0.9)[0], brass, h=0.004, y=0.0085),
              disc(math.sin(math.radians(a)) * 0.535, -math.cos(math.radians(a)) * 0.535, 0.016, brass, h=0.004, y=0.009))
    # south of the obelisk, where the sundial does not reach, the paving is laid in fans of two tones
    for i, q in enumerate(ring(0, 0, 0.33, 0.54, n=8, a0=92, a1=268)):
        b.add(patch(q, '#efe2c8' if i % 2 else '#e6d5b4', h=0.004, y=0.0085))
    # the octagon of the square outside the carriageway: setts of a second tone and a kerb, not
    # under the houses (north) nor the wheel (north-east)
    for i, (q, k) in enumerate(zip(ring(0, 0, 0.81, 0.93, n=8, a0=-22.5, a1=337.5), ring(0, 0, 0.93, 0.955, n=8, a0=-22.5, a1=337.5))):
        if i in (0, 1):
            continue
        b.add(patch(q, '#e5d2ad', h=0.004), patch(k, '#d2bc93', h=0.006))
    # the near corners: beds of grass for the trees, each in a border of stone
    for sx in (-1, 1):
        b.add(patch([(sx * 1.0, 0.42), (sx * 1.0, 1.0), (sx * 0.42, 1.0)], '#e3d3b4', h=0.006),
              patch([(sx * 0.985, 0.5), (sx * 0.985, 0.985), (sx * 0.5, 0.985)], '#8fd66c', h=0.009))
    b.add(
        # the two fountains: the Seas toward the river, the Rivers toward the town
        P('heartConcordeFountain', 0, 0.44, 20, s=0.95, y=Y, kind_=0),
        P('heartConcordeFountain', 0, -0.44, -30, s=0.95, y=Y, kind_=1),
        # what lights the square, no two alike and not on a square: two rostral columns across
        # the middle, a candelabra by the houses, a lantern with flowers at the avenue's mouth
        P('heartRostral', -0.34, -0.14, 0, y=Y, seed=0),
        P('heartRostral', 0.36, 0.1, 0, y=Y, seed=1),
        P('streetLamp', -0.2, -0.82, kind_=2),
        P('streetLamp', 0.9, 0.24, kind_=3),
        P('heartTrafficCop', -0.36, 0.34, 0, y=Y),
        P('pigeons', 0.3, -0.3, 0, y=Y, n=6, seed=3),
        # the horses of Marly either side of the avenue that leaves to the west
        P('heartMarlyHorse', -0.9, -0.25, 90, seed=0),
        P('heartMarlyHorse', -0.9, 0.25, 90, seed=1),
        # the near side: people come for the fourteenth of July, flags, a balloon seller
        P('heartFeteCrowd', 0.2, 0.9, 0, w=0.46, reach=0.3),
        P('tricolore', -0.2, 0.92, 0, s=0.5),
        P('tricolore', 0.5, 0.9, 0, s=0.42),
        P('balloonSeller', -0.4, 0.86, 20, seed=2),
        # three of the eight pavilions of the cities, on the corners of the octagon, each its own city
        P('heartCityPavilion', -0.8, -0.52, toward(-0.8, -0.52), s=0.85, y=0.004, seed=0),
        P('heartCityPavilion', 0.84, -0.3, toward(0.84, -0.3), s=0.85, y=0.004, seed=1),
        P('heartCityPavilion', 0.7, 0.53, toward(0.7, 0.53), s=0.85, y=0.004, seed=2),
        # trees of two kinds in the corner beds
        P('chestnut', -0.82, 0.82, seed=1),
        P('planeTree', -0.86, 0.56, s=0.8, seed=4),
        P('planeTree', 0.84, 0.82, seed=2),
        P('chestnut', 0.87, 0.58, s=0.8, seed=5),
    )


def lawn(b, x0, z0, x1, z1, n, across=False, frame='#ecd9a8', tones=('#57cc45', '#7ee063')):
    """A framed panel of mown grass: `n` stripes of two greens inside a border of gravel."""
    b.add(patch(rect(x0 - 0.022, z0 - 0.022, x1 + 0.022, z1 + 0.022), frame, h=0.004))
    for i in range(n):
        if across:
            w = (z1 - z0) / n
            q = rect(x0, round(z0 + i * w, 3), x1, round(z0 + (i + 1) * w, 3))
        else:
            w = (x1 - x0) / n
            q = rect(round(x0 + i * w, 3), z0, round(x0 + (i + 1) * w, 3), z1)
        b.add(patch(q, tones[i % 2], h=0.006))


def toward(x, z, cx=0.0, cz=0.0):
    """The turn that makes something at (x, z) face (cx, cz)."""
    return round(math.degrees(math.atan2(cx - x, cz - z)))


# ------------------------------------------------------------------ L: the Champ de Mars

def L(b, face):
    """
    The tower stands on four feet at (+-0.42, +-0.42), each 0.27 square, and its arches come down
    between them: nothing taller than a person inside +-0.6. The walk of the Champ runs up the
    middle (x +-0.08) and the river is south of z 0.58. The `fireworks` open over the needle.
    Tall things (the bandstand, the trees, the kite) keep to the far side and the corners.
    """
    b.drop('patch', where=lambda o: o.get('args', {}).get('color') == '#46bd39')
    b.drop('planeTree').drop('streetLamp').drop('blossomTree').drop('boat')
    sand, sand2 = '#f6e3b4', '#ecd9a8'
    # the forecourt: a pad of darker gravel under each foot, so that the tower stands on a star
    for sx in (-1, 1):
        for sz in (-1, 1):
            x0, x1 = sorted((sx * 0.26, sx * 0.585))
            z0, z1 = sorted((sz * 0.26, sz * 0.585))
            b.add(patch(rect(x0, z0, x1, min(z1, 0.52)), sand2, h=0.009))
    # gravel walks: one across the far side, one out of either point of the forecourt
    b.add(patch(rect(-1, -0.6, 1, -0.54), sand, h=0.004),
          patch(rect(-1, -0.03, -0.56, 0.03), sand, h=0.004),
          patch(rect(0.56, -0.03, 1, 0.03), sand, h=0.004))
    # the lawns: framed panels either side of the walk, mown in stripes that run different ways
    lawn(b, -0.46, -0.95, -0.14, -0.65, 4)
    lawn(b, 0.14, -0.95, 0.62, -0.65, 4, across=True)
    lawn(b, 0.66, -0.5, 0.97, -0.13, 3)
    b.add(
        # the round of gravel under the bandstand, the round lawn of the picnic, the carousel's round
        disc(-0.74, -0.79, 0.255, sand2, h=0.005), disc(-0.74, -0.79, 0.225, sand, h=0.006),
        disc(-0.8, -0.28, 0.2, sand2, h=0.004), disc(-0.8, -0.28, 0.178, '#57cc45', h=0.006),
        disc(-0.8, -0.28, 0.11, '#7ee063', h=0.007),
        disc(0.68, 0.3, 0.25, sand2, h=0.004), disc(0.68, 0.3, 0.222, sand, h=0.005),
    )
    b.add(
        # the far side: music, people in the sun, a kite over the lawn, a lamp at the crossing
        P('bandstand', -0.74, -0.79, 20, s=0.75),
        P('sunbathers', -0.3, -0.8, 30, seed=1),
        P('kiteFlyer', 0.2, -0.74, 0, seed=2, reach=0.5),
        P('chestnut', 0.88, -0.84, seed=2),
        P('streetLamp', -0.115, -0.6, kind_=1),
        # the west side: a picnic under the cherry, the petanque players, the lamplighter's lamp
        P('blossomTree', -0.86, -0.46, 60, s=0.85, seed=1),
        P('picnic', -0.77, -0.24, -20, seed=2),
        P('heartPetanque', -0.8, 0.27, 90, s=0.9, reach=0.3),
        P('streetLamp', -0.6, 0.075, kind_=0),
        # the east side: a plane tree, a bed of flowers, two old people looking at the tower, crepes
        P('planeTree', 0.9, -0.42, s=0.85, seed=3),
        P('flowerBed', 0.8, -0.2, 0, w=0.28, d=0.1, color='#ffd24d', seed=2),
        P('benchPeople', 0.7, -0.37, -90, seed=2),
        P('crepeCart', 0.9, 0.0, 0, s=0.75),
        # under the tower: the wedding photograph with the tower behind, the man with the little towers
        P('heartWedding', -0.17, 0.2, 0, s=0.9, reach=0.3),
        P('heartSouvenir', 0.17, 0.26, 0, s=0.9),
        # the river: no tour boat here (the Louvre has it): a couple adrift, swans
        P('rowboat', -0.55, 0.8, 15, kind_=1),
        P('swans', 0.56, 0.8, n=3, seed=2),
    )


# ------------------------------------------------------------------ R: the island of Notre-Dame

def R(b, face):
    """
    The cathedral fills the island from side to side (z -0.29 to 0.35); what is left is a strip
    along the south, 0.17 deep, and a narrower one along the north. The ringer of `bellRinger`
    swings over the south strip at z 0.40 from x -0.91 to -0.05, never lower than 0.44: nothing
    there is taller than a person. Its pigeons (mended in heart.js, where `bellRinger` is copied:
    they flew through the rebuilt cathedral's towers and spire) wheel round x 0.12, z -0.05 between
    0.24 and 0.32 out (0.75 of that north-south), always above 0.58.
    """
    # the plane tree stood into the buttresses of the choir; the old stalls were of another scale
    b.drop('planeTree').drop('bookstalls').drop('streetLamp')
    b.drop('boat', near=(0.34, -0.6))
    b.move('boat', near=(-0.5, 0.8), to=(0.72, 0.8), rot=180, s=0.9)
    b.move('blossomTree', to=(-0.82, -0.92))
    setts, line = '#fbf1da', '#e3cf9f'
    grass, grass2 = '#8fd66c', '#74cf5c'
    # the parvis along the south: paler setts ruled in squares; a lawn at the choir end
    b.add(patch(rect(-0.58, 0.365, 0.2, 0.505), setts, h=0.005),
          strip([(-0.58, 0.435), (0.2, 0.435)], 0.012, line, h=0.006))
    for x in (-0.46, -0.2, -0.07, 0.06):
        b.add(patch(rect(x - 0.006, 0.365, x + 0.006, 0.505), line, h=0.006))
    b.add(patch(rect(0.24, 0.37, 0.585, 0.505), grass, h=0.006),
          patch(rect(0.262, 0.39, 0.565, 0.485), grass2, h=0.008),
          # the garden along the north wall
          patch(rect(-0.58, -0.385, 0.58, -0.3), grass, h=0.006),
          patch(rect(-0.56, -0.37, 0.56, -0.315), grass2, h=0.008),
          # the far bank: a pavement of a second tone, a round of grass under the cherry
          patch(rect(-0.98, -0.98, -0.27, -0.875), '#f6ecd4', h=0.005),
          patch(rect(0.27, -0.98, 0.98, -0.875), '#f6ecd4', h=0.005),
          disc(-0.82, -0.92, 0.1, grass, h=0.007))
    b.add(
        # the south strip, west to east: point zero, the man with the sparrows, a painter, a laurel
        P('heartPointZero', -0.33, 0.44, 0, s=0.9),
        P('heartBirdMan', 0.02, 0.43, 10),
        P('painter', 0.34, 0.455, 170, seed=1),
        P('tubTree', 0.5, 0.44, kind_='laurel', seed=1),
        # the north garden: two beds of different flowers, clipped box between
        P('flowerBed', -0.3, -0.343, 0, w=0.3, d=0.05, color='#ff7fb0', seed=1),
        P('flowerBed', 0.27, -0.343, 0, w=0.36, d=0.05, color='#b98cf0', seed=4),
        P('topiary', -0.02, -0.345, s=0.6, seed=1),
        # the far bank: flowers, a lamp, a column of posters, a bookseller on the wall, a chestnut
        P('flowerStall', -0.52, -0.915, 0, s=0.75, seed=1),
        P('streetLamp', -0.285, -0.89, kind_=1),
        P('morrisColumn', 0.3, -0.925, s=0.9, seed=1),
        P('heartBouquiniste', 0.56, -0.835, s=0.85, seed=1, reach=0.3),
        P('chestnut', 0.88, -0.91, s=0.75, seed=3),
        # the water: a barge under the far wall, a rower in the west arm, ducks in the east, an angler
        P('barge', 0.47, -0.72, 0, seed=1, reach=0.35),
        P('rowboat', -0.83, -0.05, 80, kind_=0),
        P('ducksAfloat', 0.84, 0.1, 90, n=3),
        P('rowboat', -0.5, 0.74, 10, kind_=2),
    )


# ------------------------------------------------------------------ D: the Luxembourg

def D(b, face):
    """
    The boat pond in its round of sand (0.66 about (0, 0.1)) and the long hall on the far side.
    `pondChase`: the dog runs in from (0.98, 0.42) to (0.53, 0.19) and out from (-0.53, 0.15) to
    (-0.98, 0.42); the child runs (0.98, 0.5), (0.62, 0.44), (0.3, 0.68), (-0.3, 0.68),
    (-0.62, 0.44), (-0.98, 0.5); the ducks circle within 0.63 of the pond's middle, half a tile up.
    Nothing stands in those lanes, and nothing taller than a chair inside the round of sand
    (the tubs under the hall are 0.28 and stand at its edge).
    On the cube this face is seen from the north, over the hall: the strip behind the hall is its
    foreground there.
    """
    # the limes stood in the dog's two runs, the two clipped trees were one tree twice
    b.drop('grove').drop('topiary').drop('fountain')
    sand = '#f1e3c2'
    # lawns mown in stripes, a terrace of gravel for the chess and the puppets
    lawn(b, -0.97, -0.5, -0.72, 0.16, 5, across=True)
    lawn(b, 0.2, 0.78, 0.97, 0.97, 6)
    b.add(patch(rect(-0.98, 0.77, -0.13, 0.98), sand, h=0.005),
          patch(rect(-0.96, 0.79, -0.15, 0.96), '#f7ecd2', h=0.006))
    # borders of flowers round the sand, where nobody runs: pink and yellow to the west, violet and white to the east
    for i, q in enumerate(ring(0, 0.1, 0.675, 0.705, n=8, a0=-84, a1=-32)):
        b.add(patch(q, '#ff8fb0' if i % 2 else '#ffd24d', h=0.012))
    for i, q in enumerate(ring(0, 0.1, 0.675, 0.705, n=6, a0=32, a1=70)):
        b.add(patch(q, '#b98cf0' if i % 2 else '#fff6dc', h=0.012))
    # the allee the child runs along, round the south of the sand, so that the lawns are cut up;
    # in the two pockets it leaves (south of it, short of the terrace) a lawn of a second green in
    # a frame of gravel, with a bed of flowers in a curve along its edge
    walk = [(-0.99, 0.5), (-0.62, 0.44), (-0.3, 0.68), (0.3, 0.68), (0.62, 0.44), (0.99, 0.5)]
    b.add(strip(walk, 0.085, '#e7d5ae', h=0.005), strip(walk, 0.06, sand, h=0.006))
    for sx in (-1, 1):
        pocket = [(sx * 0.36, 0.745), (sx * 0.62, 0.52), (sx * 0.97, 0.58), (sx * 0.97, 0.745)]
        inner = [(sx * 0.42, 0.73), (sx * 0.62, 0.555), (sx * 0.955, 0.605), (sx * 0.955, 0.73)]
        b.add(patch(pocket, '#ecd9a8', h=0.005), patch(inner, '#7ee063' if sx < 0 else '#63c552', h=0.007))
    # a ribbon of flowers just inside the top edge of each pocket, in runs of three colours
    for sx, tints in ((-1, ('#ff8fb0', '#fff6dc', '#ffd24d')), (1, ('#b98cf0', '#ff5d6c', '#fff6dc'))):
        # (east of the bend the rockery takes the pocket's head)
        edge = [(sx * 0.94, 0.603), (sx * 0.62, 0.55), (sx * 0.44, 0.705)][(1 if sx > 0 else 0):]
        k = 0
        for (x0, z0), (x1, z1) in zip(edge, edge[1:]):
            n = 4
            for i in range(n):
                a, c = i / n, (i + 1) / n
                b.add(strip([(round(x0 + (x1 - x0) * a, 3), round(z0 + (z1 - z0) * a, 3)),
                             (round(x0 + (x1 - x0) * c, 3), round(z0 + (z1 - z0) * c, 3))], 0.026, tints[k % 3], h=0.012))
                k += 1
    C = (0.0, 0.1)
    b.add(
        # the two pockets: to the west the gardener at her round bed, to the east a rockery
        # with its little cascade; nobody runs there
        P('gardener', -0.67, 0.675, 30, s=0.85),
        P('rockery', 0.76, 0.645, 0, s=0.6, seed=0),
    )
    b.add(
        # under the hall (the orangery): the trees in their tubs, no two of a kind, and two queens
        P('tubTree', -0.4, -0.49, kind_='orange', seed=0),
        P('tubTree', -0.2, -0.49, kind_='palm', seed=1),
        P('tubTree', 0.2, -0.49, kind_='lemon', seed=2),
        P('tubTree', 0.4, -0.49, kind_='laurel', seed=3),
        P('statue', -0.6, -0.43, toward(-0.6, -0.43, *C), kind_='queen', seed=1),
        P('statue', 0.6, -0.43, toward(0.6, -0.43, *C), kind_='queen', seed=4),
        # round the pond: the green chairs as they were left, the cart of boats for hire
        P('greenChairs', -0.3, -0.31, toward(-0.3, -0.31, *C), s=0.8, n=3, seed=2),
        P('greenChairs', 0.3, -0.33, toward(0.3, -0.33, *C), s=0.8, n=4, seed=5),
        P('toyBoatStall', 0.57, -0.13, toward(0.57, -0.13, *C), s=0.7),
        # the west side: the fountain in its niche, a star of flowers
        P('fountain', -0.87, -0.33, 90, s=0.5, kind_=3),
        P('parterre', -0.85, 0.02, shape='star', r=0.12, colors=['#ff5d6c', '#ffd24d'], seed=1),
        # the east side: the pony ride, a bed of flowers by the walk
        P('heartPony', 0.86, -0.32, 90, reach=0.4),
        P('flowerBed', 0.87, 0.165, 0, w=0.22, d=0.07, color='#ff8fb0', seed=3),
        # the near corners: the puppets and the chess on the gravel; the hives, a bed in scrolls
        P('puppetTheatre', -0.78, 0.875, 25),
        P('chessPlayers', -0.44, 0.895, -10, seed=2),
        P('beehives', 0.76, 0.9, 0, n=3),
        P('parterre', 0.42, 0.88, shape='scroll', r=0.1, colors=['#b98cf0', '#fff1c4'], seed=2),
        # where the walk comes in: not two more queens but a poet's bust and a dancer
        P('statue', -0.18, 0.86, 180, kind_='bust', seed=2),
        P('statue', 0.18, 0.86, 180, kind_='dancer', seed=5),
        # trees, each of its own kind, out of everybody's way
        P('blossomTree', -0.93, 0.64, s=0.85, seed=2),
        P('chestnut', 0.93, 0.68, s=0.85, seed=4),
        P('planeTree', -0.9, -0.78, s=0.9, seed=6),
        P('blossomTree', 0.9, -0.84, 40, s=0.8, seed=3),
        # behind the hall (in front of it on the cube): the balustrade of the terrace
        P('heartBalustrade', -0.4, -0.972, 180, length=0.56, seed=0, reach=0.3),
        P('heartBalustrade', 0.4, -0.972, 180, length=0.56, seed=1, reach=0.3),
    )
