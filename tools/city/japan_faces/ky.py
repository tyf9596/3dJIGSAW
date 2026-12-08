# -*- coding: utf-8 -*-
"""
Kyoto, faces T (The Golden Pavilion), R (The Thousand Gates) and L (The Bamboo Grove). Props in
src/three/props/japan/kyoto.js (kinds ky*); the plan is docs/japan.md.

Panel coordinates: centre (0, 0), x east, z south, each way -1..1.
T: `miyako` along z = 0 and `karasuma` down x = 0, both raked gravel, kept off the pond; the
   pavilion stands on the pond's north shore at the crossing, its front over the water.
R: `miyako` from the west edge to the middle, where the first great gate stands; the tunnel of
   gates climbs two hills to the shrine on the top.
L: the Katsura runs down the panel; the long bridge carries `miyako` over it.
"""
import math

from shapely.geometry import LineString, Point, Polygon, box as sbox
from engine import P, Panel, blob, disc, fillet, patch, rect, strip

FACES = {
    'T': dict(name='The Golden Pavilion',
              blurb='The top two storeys of the Golden Pavilion are covered in gold leaf, and a golden phoenix stands on its roof above the Mirror Pond.'),
    'R': dict(name='The Thousand Gates',
              blurb='Over ten thousand vermilion gates climb the holy mountain of Fushimi Inari, each one given by a family or a firm; foxes are the messengers of its god.'),
    'L': dict(name='The Bamboo Grove',
              blurb="The bamboo of Arashiyama grows taller than a house; across the river, the long Togetsukyo bridge was named for the moon that seemed to cross it."),
}

MOSS = '#86cc58'
MOSS2 = '#6dbf4c'
MOSS3 = '#9fd862'
GRAVEL = '#f2ede1'
GRAVEL2 = '#e6dfcf'
PEBBLE = '#d9d3c6'


def K(what, x, z, rot=0, reach=None, y=None, **args):
    """P() for a kind whose own arguments include one called `kind` (jpStoneLantern, jpBoat, jpFolk)."""
    o = P(what, x, z, rot=rot, reach=reach, y=y)
    o['args'] = args
    return o


def pieces(shape, color, h=0.01, cuts=(-0.5, 0.0, 0.5)):
    """Flat patches covering a shapely shape (holes allowed), cut across x so no piece has a hole."""
    out = []
    edges = [-1.2] + list(cuts) + [1.2]
    for x0, x1 in zip(edges, edges[1:]):
        part = shape.intersection(sbox(x0, -1.2, x1, 1.2))
        for g in getattr(part, 'geoms', [part]):
            if g.is_empty or g.area < 1e-4 or g.geom_type != 'Polygon':
                continue
            out.append(patch([(round(x, 4), round(z, 4)) for x, z in list(g.exterior.coords)[:-1]], color, h=h))
    return out


def smooth(points, r=0.05):
    return Polygon(points).buffer(-r, join_style='round').buffer(r * 2, join_style='round').buffer(-r, join_style='round')


# ------------------------------------------------------------------ T: the Golden Pavilion

PAV = (0.0, -0.12)          # the pavilion: its front (z + 0.21) stands over the water
PAV_TOP = 0.818             # the phoenix's feet, above the pavilion's ground


def face_t():
    lake = smooth([(-0.86, 0.36), (-0.78, 0.18), (-0.56, 0.13), (-0.3, 0.12), (-0.24, 0.08), (-0.2, 0.0), (0.2, 0.0),
                   (0.24, 0.08), (0.32, 0.12), (0.58, 0.13), (0.8, 0.2), (0.88, 0.38), (0.84, 0.58), (0.7, 0.74),
                   (0.54, 0.8), (0.3, 0.82), (0.06, 0.8), (-0.2, 0.84), (-0.46, 0.82), (-0.68, 0.72), (-0.84, 0.56)], 0.04)
    # Ashihara island with its pines, the turtle island and the crane island
    isles = [Polygon(blob(-0.44, 0.5, 0.16, 0.095, wobble=0.2, seed=3)), Point(0.5, 0.6).buffer(0.055), Point(0.66, 0.38).buffer(0.04)]
    pond = lake
    for i in isles:
        pond = pond.difference(i)
    t = [
        # ---- the ground: moss of three greens, gravel round the pavilion, a pebble beach
        patch(rect(-0.34, -0.44, 0.34, -0.26), GRAVEL, h=0.006),
        patch(blob(-0.62, -0.88, 0.3, 0.1, wobble=0.15, seed=2), MOSS2, h=0.006),
        patch(blob(0.3, -0.8, 0.22, 0.12, wobble=0.2, seed=5), MOSS3, h=0.006),
        patch(blob(0.82, -0.2, 0.16, 0.12, wobble=0.2, seed=6), MOSS2, h=0.006),
        patch(blob(-0.86, 0.86, 0.14, 0.12, wobble=0.2, seed=8), MOSS2, h=0.006),
        patch(blob(0.82, 0.9, 0.16, 0.08, wobble=0.2, seed=4), MOSS3, h=0.006),
        patch(blob(-0.44, 0.5, 0.12, 0.07, wobble=0.2, seed=3), MOSS2, h=0.008),
        strip([(-0.34, 0.1), (-0.5, 0.11), (-0.7, 0.15)], 0.04, PEBBLE, h=0.007),
        strip([(0.34, 0.1), (0.5, 0.11), (0.7, 0.16)], 0.04, PEBBLE, h=0.007),
        # stepping stones from the gravel to the tea hut
        disc(0.3, -0.32, 0.025, PEBBLE, h=0.01), disc(0.36, -0.4, 0.022, PEBBLE, h=0.01), disc(0.43, -0.46, 0.024, PEBBLE, h=0.01),
        # ---- the pavilion and its pond
        P('kyGoldenPavilion', PAV[0], PAV[1], phoenix=False, reach=0.8),
        P('kyHeron', 0.24, 0.7, rot=-60, seed=2),
        P('kyDragonGate', 0.58, 0.78, rot=180, reach=0.2),
        P('jpKoi', -0.1, 0.72, n=5, seed=3, reach=0.2),
        P('jpKoi', 0.66, 0.58, n=4, seed=7, reach=0.2),
        # the islands: pines pruned into clouds, rocks at the water line
        P('jpPine', -0.5, 0.5, seed=1), P('jpPine', -0.36, 0.48, seed=4), P('jpPine', 0.5, 0.6, seed=2),
        P('kyRocks', -0.3, 0.54, seed=1), P('kyRocks', 0.66, 0.38, seed=2),
        # ---- the north garden: the dry garden and its monk, the tea hut on its rise
        P('kyZenGarden', -0.55, -0.52, w=0.6, d=0.36, seed=1, reach=0.36),
        P('kyTeaHut', 0.6, -0.56, rot=-20, seed=1, reach=0.26),
        # ---- trees: maples flaring round the pond, pines along the back, a cherry by the gate
        # (every crown stays on this face, and 0.08 clear of the edges it shares with B and F)
        P('jpSakura', -0.76, -0.17, seed=2), P('jpMaple', 0.76, -0.18, seed=2), P('jpMaple', 0.3, -0.66, seed=5),
        P('jpPine', -0.14, -0.78, seed=6), P('jpPine', 0.72, -0.8, seed=3),
        K('jpStoneLantern', -0.86, 0.84, kind=1), K('jpStoneLantern', 0.92, 0.78, kind=1),
        K('jpStoneLantern', -0.3, -0.18, kind=0), K('jpStoneLantern', 0.34, 0.86, kind=1),
        K('jpStoneLantern', 0.94, 0.3, kind=0),
        # ---- people on the gravel paths
        P('kyVisitors', -0.45, 0.0, rot=160, seed=0),
        P('kyVisitors', 0.58, 0.02, rot=200, seed=1),
        P('kyVisitors', 0.0, -0.54, rot=90, seed=2),
        # ---- the little scene: the phoenix flies
        P('kyPavilionScene', 0, 0, perch=[PAV[0], PAV_TOP, PAV[1]], pond=[0.0, 0.45],
          koi=[[0.18, 0.74], [0.3, 0.71]], reach=1),
    ]
    keep = [lake.buffer(0.02), sbox(-0.32, -0.36, 0.32, 0.12)]
    return Panel('KY', 'T', t, land=MOSS, ponds=[pond], keep=keep,
                 style={'miyako': dict(color=GRAVEL, w=0.12), 'karasuma': dict(color=GRAVEL, w=0.12)})

# ------------------------------------------------------------------ the hills
#
# The `hill` kind is a faceted dome (G.dome(1, 8, 3) scaled r, h, r). Whatever stands on one takes
# the height of the dome under it; kyoto.js works it out the same way (hillY) for the gates.

def _dome_tris():
    grid = []
    for iy in range(4):
        th = iy / 3 * math.pi / 2
        grid.append([(-math.cos(ix / 8 * math.tau) * math.sin(th), math.cos(th), math.sin(ix / 8 * math.tau) * math.sin(th)) for ix in range(9)])
    out = []
    for iy in range(3):
        for ix in range(8):
            a, b, c, d = grid[iy][ix + 1], grid[iy][ix], grid[iy + 1][ix], grid[iy + 1][ix + 1]
            if iy:
                out.append((a, b, d))
            out.append((b, c, d))
    return out


DOME = _dome_tris()


def dome_y(x, z):
    if x * x + z * z > 1:
        return 0.0
    for a, b, c in DOME:
        det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        if abs(det) < 1e-9:
            continue
        l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det
        l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det
        l3 = 1 - l1 - l2
        if min(l1, l2, l3) >= -1e-6:
            return l1 * a[1] + l2 * b[1] + l3 * c[1]
    return 0.0


def hill_y(hills, x, z):
    return max([0.0] + [dome_y((x - cx) / r, (z - cz) / r) * h for cx, cz, r, h in hills])


def on_hill(hills, kind, x, z, rot=0, reach=None, sink=0.006, **args):
    """A thing standing on the hills: lifted to the ground under it (a little sunk, never floating)."""
    y = round(hill_y(hills, x, z) - sink, 3)
    return P(kind, x, z, rot=rot, reach=reach, y=y if y > 0 else None, **args)


def hills_of(hills, colors):
    return [P('hill', cx, cz, r=r, h=h, color=c, reach=round(r, 2)) for (cx, cz, r, h), c in zip(hills, colors)]


# ------------------------------------------------------------------ R: the Thousand Gates

R_HILLS = [(0.45, -0.55, 0.5, 0.18), (0.47, -0.58, 0.32, 0.34)]
R_PITCH = 0.05


def r_lines():
    north = [(0.12, -0.07), (0.4, 0.0), (0.64, 0.05)]
    south = [(0.12, 0.13), (0.4, 0.2), (0.64, 0.25)]
    main = fillet([(0.8, 0.12), (0.9, -0.1), (0.94, -0.36), (0.86, -0.66), (0.66, -0.88), (0.42, -0.94), (0.2, -0.84),
                   (0.1, -0.62), (0.16, -0.4), (0.3, -0.3), (0.42, -0.4)], 0.16)
    north = fillet(north, 0.2)
    south = fillet(south, 0.2)
    rnd = lambda line: [[round(x, 3), round(z, 3)] for x, z in line]
    return [rnd(north), rnd(south), rnd(main)]


def face_r():
    H = R_HILLS
    lines = r_lines()
    track = LineString(lines[2]).union(LineString(lines[0])).union(LineString(lines[1]))
    shrine = (0.5, -0.64)
    rest = (0.44, -0.47)
    face_shrine = math.degrees(math.atan2(rest[0] - shrine[0], rest[1] - shrine[1]))
    # the wood on the hill: cedars and maples wherever the tunnel leaves room
    wood = []
    spots = [(0.66, -0.74, 'jpMaple'), (0.04, -0.82, 'cedar'),
             (0.8, -0.86, 'cedar'), (0.66, -0.26, 'jpMaple'), (0.04, -0.36, 'jpPine'), (0.97, -0.6, 'cedar')]
    for i, (x, z, kind) in enumerate(spots):
        if track.distance(Point(x, z)) < 0.13 or Point(x, z).distance(Point(*shrine)) < 0.17:
            continue
        wood.append(on_hill(H, kind, x, z, seed=i + 1, sink=0.01))
    r = [
        # ---- the ground: paving before the gate, gravel under the tunnels, moss beneath the trees
        patch(rect(-0.98, -0.12, 0.08, 0.12), '#e3d8c2', h=0.005),
        strip(lines[0], 0.16, '#efe6d2', h=0.007),
        strip(lines[1], 0.16, '#efe6d2', h=0.007),
        patch(blob(0.72, 0.16, 0.1, 0.08, wobble=0.1, seed=2), '#efe6d2', h=0.007),
        patch(blob(-0.5, -0.82, 0.42, 0.14, wobble=0.15, seed=3), MOSS2, h=0.006),
        patch(blob(-0.55, 0.7, 0.4, 0.22, wobble=0.18, seed=4), MOSS, h=0.006),
        patch(blob(0.6, 0.72, 0.3, 0.2, wobble=0.18, seed=5), MOSS3, h=0.006),
        strip([(-0.5, 0.1), (-0.5, 0.34)], 0.1, '#e3d8c2', h=0.006),
        strip([(-0.6, -0.34), (-0.7, -0.5), (-0.68, -0.7)], 0.05, PEBBLE, h=0.008),
        *hills_of(H, ['#3eaa58', '#2f9450']),
        # ---- the gates: the first great gate, the tunnels, the shrine on the top
        P('kyGreatTorii', 0.0, 0.03, rot=90, w=0.36, reach=0.25),
        P('kyGateTunnel', 0, 0, lines=lines, hills=[list(h) for h in H], seed=3, pitch=R_PITCH, reach=1),
        on_hill(H, 'kyHillShrine', shrine[0], shrine[1], rot=round(face_shrine), reach=0.2, seed=1, sink=0.0),
        P('kyFoxStatue', -0.1, -0.24, rot=-90, seed=0, side=1),
        P('kyFoxStatue', -0.1, 0.3, rot=-90, seed=1, side=-1),
        # ---- the way in: the tower gate, the shops, lanterns
        P('kyRomon', -0.5, 0.46, rot=180, reach=0.3),
        P('jpMachiya', -0.5, -0.2, length=0.84, n=4, seed=5, style='shops', reach=0.45),
        K('jpStoneLantern', -0.8, 0.2, kind=0), K('jpStoneLantern', -0.24, 0.26, kind=0),
        P('kyChozuya', -0.88, 0.52, rot=90, reach=0.16),
        # ---- behind the shops and round the foot of the hill
        P('kyOtsuka', -0.8, -0.62, seed=1, reach=0.16),
        P('kyOtsuka', 0.84, 0.66, seed=2, reach=0.16),
        P('kyTeaStall', 0.42, 0.66, rot=0, seed=1, reach=0.22),
        P('kyEmaRack', -0.18, 0.78, rot=0, seed=2, reach=0.15),
        P('cedar', -0.8, -0.84, seed=3), P('cedar', -0.18, -0.9, seed=6),
        P('cedar', -0.78, 0.77, seed=8), P('jpSakura', 0.12, 0.66, seed=4),
        K('jpFolk', -0.6, 0.03, rot=90, kind='kimono', n=2, seed=3),
        K('jpFolk', 0.24, 0.4, rot=200, kind='photographer', seed=2),
        K('jpFolk', -0.86, -0.02, rot=-90, kind='school', n=2, seed=4),
        *wood,
        # ---- the little scene: the fox and the fried tofu
        P('kyFoxScene', 0, 0, lines=lines, hills=[list(h) for h in H], seed=3, pitch=R_PITCH,
          plate=[-0.08, 0.05], girl=[-0.3, -0.075], den=[[-0.5, 0.42], [-0.5, 0.26]], gate=[0.02, 0.0],
          rest=list(rest), reach=1),
    ]
    keep = [Point(0.45, -0.55).buffer(0.5)]
    return Panel('KY', 'R', r, land='#e9dfc8', keep=keep, style={'miyako': dict(color='#d8cbb2', w=0.18)})


# ------------------------------------------------------------------ L: the Bamboo Grove
#
# The Katsura comes down the panel (banks x 0.2..0.6 at the north edge, 0.165..0.567 at z = 0,
# 0.061..0.463 at the south edge); the long bridge carries `miyako` over it at z = 0. West of the
# river a path runs north and south through walls of bamboo; east of it the monkeys' hill and the
# tea house on the bank.

L_BRIDGE = (0.366, 0.0, 0.5)                 # centre x, z, length: its ends rest on both banks
L_HILLS = [(0.8, -0.68, 0.2, 0.2), (0.9, -0.4, 0.15, 0.09)]
PATH = '#d9c08a'
LITTER = '#c9b26a'


def face_l():
    H = L_HILLS
    bx, bz, blen = L_BRIDGE
    x0, x1 = round(bx - blen / 2, 3), round(bx + blen / 2, 3)
    home = (0.7, -0.56)
    monkeys_at = (0.81, -0.68)
    west_bank = [(0.185, -1.0), (0.185, -0.3), (0.15, 0.0), (0.12, 0.3), (0.09, 0.6), (0.046, 1.0)]
    east_bank = [(0.615, -1.0), (0.615, -0.3), (0.582, 0.0), (0.553, 0.3), (0.521, 0.6), (0.478, 1.0)]
    l = [
        # ---- the ground: the earth path through the bamboo, leaf litter, moss, pebbles on both banks
        strip([(-0.46, -1.0), (-0.46, 1.0)], 0.13, PATH, h=0.007),
        strip([(-0.46, 0.0), (0.0, 0.0)], 0.04, '#e8d6a6', h=0.004),
        patch(blob(-0.92, -0.3, 0.09, 0.5, wobble=0.12, seed=1), LITTER, h=0.005),
        patch(blob(-0.92, 0.55, 0.09, 0.42, wobble=0.12, seed=2), LITTER, h=0.005),
        patch(blob(0.02, -0.6, 0.12, 0.34, wobble=0.18, seed=3), MOSS2, h=0.006),
        patch(blob(0.0, 0.55, 0.1, 0.3, wobble=0.18, seed=4), MOSS3, h=0.006),
        patch(blob(0.84, 0.62, 0.15, 0.3, wobble=0.18, seed=5), MOSS2, h=0.006),
        patch(blob(0.8, -0.2, 0.18, 0.08, wobble=0.18, seed=6), MOSS3, h=0.006),
        strip(west_bank, 0.05, PEBBLE, h=0.008),
        strip(east_bank, 0.05, PEBBLE, h=0.008),
        *hills_of(H, ['#4aa654', '#5fb85a']),
        # ---- the bamboo: four walls of it along the path, the shrine of black wood in the north-west
        P('kyBambooGrove', -0.68, -0.72, rot=90, length=0.56, depth=0.3, seed=1, reach=0.45),
        P('kyBambooGrove', -0.24, -0.6, rot=-90, length=0.8, depth=0.28, seed=2, gust=1.3, reach=0.55),
        P('kyBambooGrove', -0.69, 0.56, rot=90, length=0.88, depth=0.32, seed=3, gust=0.8, reach=0.6),
        P('kyBambooGrove', -0.25, 0.42, rot=-90, length=0.6, depth=0.26, seed=4, reach=0.45),
        P('kyNonomiya', -0.68, -0.26, rot=90, reach=0.25),
        P('jpBamboo', -0.93, -0.84, n=9, seed=1), P('jpBamboo', -0.93, -0.5, n=7, seed=2),
        P('jpBamboo', -0.93, 0.28, n=8, seed=3), P('jpBamboo', -0.94, 0.78, n=10, seed=4),
        P('jpBamboo', -0.3, 0.86, n=6, seed=5),
        # ---- the river: the long bridge, the weir, a punt of sightseers, the tea house on the bank
        P('kyTogetsuBridge', bx, bz, length=blen, reach=0.35),
        P('kyWeir', 0.27, 0.8, length=0.44, reach=0.25),
        K('jpBoat', 0.31, 0.42, kind='punt', path=[[0.01, -0.16], [-0.03, 0.12]], seed=2, reach=0.3),
        P('kyRiverTeaHouse', 0.67, 0.4, rot=-90, seed=1, reach=0.25),
        # ---- the monkeys on their hill
        P('kyMonkeys', monkeys_at[0], monkeys_at[1], y=round(hill_y(H, *monkeys_at), 3), seed=1, hills=[list(h) for h in H], at=list(monkeys_at)),
        on_hill(H, 'jpMaple', 0.74, -0.9, seed=2, sink=0.01), on_hill(H, 'cedar', 0.8, -0.38, seed=4, sink=0.01),
        # ---- along the banks: maples, a cherry, lanterns, a rickshaw waiting, people
        P('jpMaple', 0.02, -0.82, seed=5), P('jpBamboo', 0.04, -0.46, n=6, seed=6), P('jpSakura', 0.74, -0.24, seed=4),
        P('jpMaple', 0.76, 0.76, seed=7), P('jpPine', -0.02, 0.86, seed=3),
        K('jpStoneLantern', 0.66, -0.16, kind=1), K('jpStoneLantern', 0.08, 0.14, kind=0),
        P('jpRickshaw', -0.03, -0.25, rot=90, seed=3),
        P('jpRickshaw', -0.46, 0.5, path=[[0, -0.3], [0, 0.38]], seed=4, reach=0.45),
        K('jpFolk', -0.02, 0.3, rot=90, kind='kimono', n=2, seed=5),
        K('jpFolk', 0.78, 0.13, rot=180, kind='photographer', seed=6),
        # ---- the little scene: the monkey and the boatman's hat
        P('kyMonkeyScene', 0, 0, bridge=[x0, x1, bz], stop=[0.333, -0.218], river=[0.39, -0.5],
          hills=[list(h) for h in H], home=list(home), reach=1),
    ]
    keep = [Point(0.8, -0.68).buffer(0.2)]
    return Panel('KY', 'L', l, water=True, land='#a9d26a', keep=keep,
                 style={'miyako': dict(color='#d8c49a', w=0.16)})



def panels():
    return [face_t(), face_r(), face_l()]
