# -*- coding: utf-8 -*-
"""
The West End, faces T (Covent Garden), F (Theatreland & Chinatown) and D (Trafalgar Square).
Props in src/three/props/london/westend.js (kinds we*); the brief is docs/london-workers.md, "we".

Panel coordinates: centre (0, 0), x east, z south, each way -1..1. `charing` runs down x = 0 of
all three faces; on T `oxford` (Long Acre) runs along z = 0.6; on D `mall` runs along z = 0 and
crosses `charing` at the Column.
"""
from shapely.geometry import Point, box as sbox
from engine import P, Panel, disc, patch, rect, strip

LAND = '#efe4cf'
AVENUE = '#b9b1c9'
COBBLE = '#e2d0b0'
COBBLE2 = '#d6c29f'
SETTS = '#cdb994'
PAVING = '#efe3cc'
PAVING2 = '#e6d6ba'
GRANITE = '#e9e0d0'
GRANITE2 = '#d9cdb8'
GRANITE3 = '#cbbfa8'
CHINA = '#e8d2c2'
CHINA_RED = '#d9534a'
LAWN = '#6fcf6a'
LAWN2 = '#86d873'


def K(what, x, z, rot=0, reach=None, **args):
    """P() for a kind whose own arguments include one called `kind` (lampPost, weFountain)."""
    o = P(what, x, z, rot=rot, reach=reach)
    o['args'] = args
    return o


FACES = {
    'T': dict(name='Covent Garden', ground=LAND, edge='#b9aa8f',
              blurb="Covent Garden was London's fruit and flower market until 1974; buskers have played under the portico of St Paul's, the actors' church, since the 1660s."),
    'F': dict(name='Theatreland & Chinatown', ground=LAND, edge='#b9aa8f',
              blurb='About forty theatres stand within a mile of Shaftesbury Avenue; the gate of Chinatown on Gerrard Street was put up in 2016.'),
    'D': dict(name='Trafalgar Square', ground=LAND, edge='#b9aa8f',
              blurb="Nelson stands 52 metres up; Landseer's four bronze lions have guarded his column since 1867, and the fourth plinth shows a new oddity every couple of years."),
}


def face_t():
    piazza = rect(-0.97, -0.6, 0.97, 0.46)
    t = [
        # ---- the ground: the cobbled piazza, setts in bands, a ring where the buskers play
        patch(piazza, COBBLE, h=0.006),
        strip([(-0.95, 0.38), (0.95, 0.38)], 0.05, SETTS, h=0.008),
        strip([(-0.95, -0.53), (0.95, -0.53)], 0.05, SETTS, h=0.008),
        strip([(-0.34, -0.55), (-0.34, 0.4)], 0.04, SETTS, h=0.008),
        disc(-0.1, 0.26, 0.24, COBBLE2, h=0.008),
        disc(-0.1, 0.26, 0.2, COBBLE, h=0.009),
        patch(rect(-0.97, 0.7, -0.12, 0.99), PAVING2, h=0.006),
        patch(rect(0.12, 0.7, 0.97, 0.99), PAVING2, h=0.006),
        patch(rect(-0.97, -0.99, -0.12, -0.62), PAVING, h=0.006),
        # ---- the market, the actors' church, the Opera House
        P('weMarketHall', 0.22, -0.28, reach=0.58),
        P('weActorsChurch', -0.7, -0.23, rot=90, reach=0.32),
        P('weOperaHouse', 0.56, -0.8, reach=0.4),
        # ---- shops round the piazza and along Long Acre
        P('terrace', -0.55, -0.84, length=0.8, n=4, seed=11, style='shops'),
        P('terrace', -0.55, 0.86, rot=180, length=0.8, n=4, seed=12, style='victorian'),
        P('terrace', 0.55, 0.86, rot=180, length=0.8, n=4, seed=13, style='shops'),
        P('tubeEntrance', 0.36, 0.44, rot=180),
        # ---- the piazza's life: barrows, the living statue, the quartet, café tables
        P('weFlowerBarrow', -0.52, 0.12, rot=30, seed=1),
        P('weFlowerBarrow', 0.9, 0.08, rot=-80, seed=3),
        P('weFlowerBarrow', -0.18, -0.6, rot=0, seed=5),
        P('weLivingStatue', 0.8, 0.3, rot=-20, seed=1),
        P('weStringQuartet', 0.47, 0.22, seed=2),
        P('cafeTables', 0.1, -0.62, n=2, seed=4),
        P('balloonSeller', -0.6, 0.32, seed=2),
        P('londonPlane', -0.92, 0.32, seed=3),
        P('londonPlane', 0.92, -0.42, seed=6),
        P('pigeons', -0.5, 0.04, n=5, seed=3),
        P('phoneBox', -0.3, 0.43, seed=3),
        P('pillarBox', 0.1, 0.735),
        K('lampPost', -0.4, 0.44, kind=2),
        K('lampPost', 0.62, 0.44, kind=2),
        K('lampPost', -0.4, -0.58, kind=0),
        # ---- traffic on Long Acre and down from the north
        P('bus', 0, 0.565, path=[[-0.95, 0], [0.95, 0]], seed=3, reach=1),
        P('cab', 0, 0.635, path=[[0.92, 0], [-0.92, 0]], seed=2, reach=1),
        # ---- the little scene: the unicyclist juggles fire and lands in the flower barrow
        P('weJugglerScene', 0, 0, reach=1),
    ]
    return Panel('WE', 'T', t, land=LAND,
                 keep=[sbox(-0.97, -0.6, 0.97, 0.46)],
                 style={'charing': dict(w=0.2), 'oxford': dict(w=0.2)})


def face_f():
    street = rect(-0.98, -0.18, -0.1, 0.28)
    f = [
        # ---- the ground: Gerrard Street's paving with a red band, pavements, Leicester Square's lawn
        patch(street, CHINA, h=0.006),
        strip([(-0.98, 0.05), (-0.1, 0.05)], 0.04, CHINA_RED, h=0.008),
        patch(rect(0.12, -0.98, 0.98, 0.98), PAVING, h=0.005),
        patch(rect(-0.98, -0.62, -0.12, -0.38), PAVING2, h=0.006),
        patch(rect(-0.98, 0.5, -0.12, 0.98), PAVING2, h=0.006),
        # ---- Chinatown: the gate, the rows of restaurants, lanterns across the street
        P('weChinaGate', -0.62, 0.05, rot=90, reach=0.32),
        P('weChinatownRow', -0.55, -0.27, length=0.84, n=4, seed=1, reach=0.44),
        P('weChinatownRow', -0.55, 0.37, rot=180, length=0.84, n=4, seed=2, floors=2, back=True, reach=0.44),
        P('weLanterns', -0.3, 0.05, rot=90, length=0.44, n=2, gap=0.12, height=0.31, posts=False, seed=1, reach=0.26),
        P('weLanterns', -0.9, 0.05, rot=90, length=0.44, n=1, height=0.3, posts=False, seed=2, reach=0.24),
        P('wePagodaPhone', -0.17, -0.12, rot=90, seed=1),
        # ---- Soho behind, Leicester Square in front
        P('terrace', -0.55, -0.84, length=0.84, n=4, seed=21, style='shops'),
        P('squareGarden', -0.55, 0.76, w=0.72, d=0.36, seed=4, reach=0.4),
        # ---- Theatreland: the great theatre, a second house, the stage door, a pub
        P('weTheatre', 0.55, -0.04, rot=-90, reach=0.5),
        P('weTheatreFront', 0.6, -0.72, rot=-90, seed=1, reach=0.34),
        P('weStageDoor', 0.62, 0.38, seed=1, reach=0.24),
        P('pub', 0.6, 0.78, rot=-90, seed=6, corner=True, reach=0.24),
        P('cab', 0.06, -0.6, rot=90, seed=3),
        K('lampPost', 0.17, -0.36, kind=1),
        K('lampPost', 0.17, 0.5, kind=1),
        P('pillarBox', -0.15, 0.6),
        # ---- the little scene: the lion dance comes down the street to the theatre
        P('weLionDanceScene', 0, 0, reach=1),
    ]
    return Panel('WE', 'F', f, land=LAND,
                 keep=[sbox(-0.98, -0.18, -0.1, 0.28)],
                 style={'charing': dict(w=0.2)})


def face_d():
    square = rect(-0.8, -0.5, 0.8, 0.56)
    d = [
        # ---- the ground: the square's granite in a cross of bands round the Column, the ring road
        patch(square, GRANITE, h=0.006),
        strip([(-0.78, 0.0), (0.78, 0.0)], 0.12, GRANITE2, h=0.008),
        strip([(0.0, -0.48), (0.0, 0.54)], 0.12, GRANITE2, h=0.008),
        disc(0, 0, 0.3, GRANITE3, h=0.009),
        disc(0, 0, 0.26, GRANITE, h=0.01),
        patch(rect(-0.8, -0.5, 0.8, -0.44), GRANITE3, h=0.008),
        strip([(-0.89, -0.56), (0.89, -0.56)], 0.14, AVENUE, h=0.004),
        strip([(-0.89, -0.56), (-0.89, 0.64)], 0.14, AVENUE, h=0.004),
        strip([(0.89, -0.56), (0.89, 0.64)], 0.14, AVENUE, h=0.004),
        strip([(-0.89, 0.64), (0.89, 0.64)], 0.14, AVENUE, h=0.004),
        patch(rect(-0.98, 0.72, -0.12, 0.99), PAVING2, h=0.006),
        patch(rect(0.12, 0.72, 0.98, 0.99), PAVING2, h=0.006),
        # ---- the Column, the fountains, the plinths
        P('weNelsonColumn', 0, 0, reach=0.32),
        K('weFountain', -0.44, -0.2, kind=0, reach=0.2),
        K('weFountain', 0.44, -0.2, kind=1, reach=0.2),
        P('weFourthPlinth', -0.67, -0.36, rot=30),
        K('wePlinthStatue', 0.67, -0.36, rot=-20, kind='king'),
        K('wePlinthStatue', -0.67, 0.44, rot=150, kind='general'),
        K('wePlinthStatue', 0.67, 0.44, rot=-150, kind='admiral'),
        # ---- the Gallery and St Martin's along the north
        P('weGallery', -0.53, -0.88, length=0.84, reach=0.46),
        P('weStMartin', 0.56, -0.8, rot=-90, reach=0.3),
        # ---- the south side
        P('terrace', -0.55, 0.86, rot=180, length=0.82, n=3, seed=31, style='stucco'),
        P('terrace', 0.55, 0.86, rot=180, length=0.82, n=3, seed=32, style='georgian'),
        P('pigeons', 0.38, 0.3, n=7, seed=1),
        P('pigeons', -0.3, 0.32, n=5, seed=5),
        P('pigeons', 0.2, -0.38, n=4, seed=8),
        P('phoneBox', -0.12, 0.76, seed=4),
        K('lampPost', -0.79, -0.46, kind=0),
        K('lampPost', 0.79, -0.46, kind=0),
        K('lampPost', -0.79, 0.53, kind=1),
        K('lampPost', 0.79, 0.53, kind=1),
        # ---- buses and cabs round the square
        P('bus', 0, 0, path=[[-0.89, -0.56], [0.89, -0.56], [0.89, 0.64], [-0.89, 0.64], [-0.89, -0.56]], seed=5, reach=1),
        P('cab', 0, 0, path=[[0.89, 0.64], [0.89, -0.56], [-0.89, -0.56], [-0.89, 0.64], [0.89, 0.64]], seed=4, reach=1),
        # ---- the little scene: the lions wake, stretch, swat a pigeon and freeze for the constable
        P('weLionScene', 0, 0, reach=1),
    ]
    return Panel('WE', 'D', d, land=LAND,
                 keep=[sbox(-0.82, -0.62, 0.82, 0.7)],
                 style={'charing': dict(w=0.2), 'mall': dict(w=0.2)})


def panels():
    return [face_t(), face_f(), face_d()]
