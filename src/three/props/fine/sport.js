// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// The games of Paris: clay-court tennis, pétanque, football and the races at Longchamp. The
// little scenes of finalesOuter.js (rally, carreau, goal) are measured on these, so the points
// they rely on are kept where the older models had them; each builder says which.
import * as THREE from 'three';
import { G, P, group, geo, frustum, turned, bar, slab, roundedRect } from '../../kit.js';
import { clamp01, smooth, sinceOf, cycle, dice, live, ghost, fuse, crowdRows, SKIN } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const K = {
  line: '#fff6ea', china: '#fffdf6', white: '#fffaf0', cream: '#f8ead0', linen: '#f1e3c8', shade: '#e2d1b1',
  night: '#2f2b3d', navy: '#27376b', blue: '#3a6fd4', red: '#e4483c', rouge: '#dc2f5a', pink: '#ffa3c4',
  gold: '#ffcb47', brass: '#e9b23a', amber: '#f0a020',
  ball: '#d8f24a', clay: '#ea8a55', court: '#1f6a45', courtLight: '#2f8a5c',
  steel: '#d5dae3', steelDark: '#9aa0ad', carbon: '#8b93a6', carbonDark: '#5f6678', bronze: '#e3c08a', bronzeDark: '#b78a52',
  wood: '#c9925e', woodDark: '#9b653b', jack: '#ff7a2f', jackDark: '#e0621f',
  grass: '#6fdc52', leaf: '#2fc257', leafDark: '#1c9c48', turf: '#45d268', sand: '#ecc98a', sandDark: '#d9b06c',
  green: '#2fb85a', yellow: '#ffcb47', glass: '#9fdff0',
};
const r3 = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(r3(w), r3(h), r3(d)), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(r3(rt), r3(rb), r3(h), seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 8, h = 6) => P(G.sph(r, w, h), c, x, y, z, o);

/** A tapering stick between two points of the XY plane, at depth z: legs, arms, tails. */
function limb(from, to, r0, r1, color, z = 0, seg = 3) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  return P(G.cyl(r3(r1), r3(r0), r3(len), seg), color, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z, { r: [0, 0, Math.atan2(-dx, dy)] });
}

/** A flat shape of [x, y] points standing in the XY plane, `depth` thick about z = 0. */
function plate(key, points, depth) {
  return geo(`plate|${key}|${depth}`, () => {
    const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
  });
}

/** A flat ring lying on y = 0, `t` wide about radius r: the painted circles and arcs of a ground. */
function ringLine(r, t, h, seg, arc = TAU, start = 0) {
  const a = r3(r - t / 2);
  const b = r3(r + t / 2);
  return turned([[a, 0], [b, 0], [b, h], [a, h], [a, 0]], seg, arc, start);
}

/** The game's peg person at `k` of its size and fewer faces: for the small folk round a ground. */
function folk(body, { head = SKIN[0], hat = null, x = 0, y = 0, z = 0, k = 0.6, brim = 0.034 } = {}) {
  const parts = [
    cyl(0.02 * k, 0.03 * k, 0.092 * k, 6, body, x, y + 0.046 * k, z),
    ball(r3(0.031 * k), head, x, y + 0.122 * k, z, null, 6, 4),
  ];
  if (hat) parts.push(cyl(brim * k, brim * k, 0.014 * k, 6, hat, x, y + 0.153 * k, z, FLAT));
  return parts;
}

// ---------------------------------------------------------------- clay-court tennis

/**
 * A clay court along local X: the lines and the net as the older court had them (the rally is
 * played on it: baselines at ±length/2, the net across x = 0 between posts at z = ±(W + 0.06),
 * its band 0.123 up at the posts), and round them what a match needs: the umpire up on a high
 * chair under a sunshade, the players' benches, a board for the score, and two ball kids.
 * The face's own ground is the clay.
 */
export function tennisCourt({ length = 1.7 } = {}) {
  const g = group();
  const L = length / 2;
  const W = L * 0.46;
  const S = W * 0.75;
  const V = L * 0.54;
  const t = 0.024;
  const line = (w, d, x, z) => g.add(box(w, 0.006, d, K.line, x, 0.003, z, FLAT));
  for (const s of [-1, 1]) {
    line(t, W * 2 + t, s * L, 0);
    line(L * 2, t, 0, s * W);
    line(L * 2, t, 0, s * S);
    line(t, S * 2, s * V, 0);
    line(0.05, t * 0.75, s * (L - 0.025 - t / 2), 0);
  }
  line(V * 2, t, 0, 0);

  // The net: cords you can see through, a white band that sags to the strap in the middle.
  const Z = W + 0.06;
  const top = (z) => 0.123 - 0.017 * (1 - (z / Z) ** 2);
  const FOOT = 0.012;
  const n = Math.round((Z * 2) / 0.03);
  for (let i = 1; i < n; i++) {
    const z = -Z + (i * Z * 2) / n;
    const h = top(z) - 0.01 - FOOT;
    g.add(box(0.005, h, 0.005, K.night, 0, FOOT + h / 2, z, FLAT));
  }
  for (const y of [FOOT, 0.034, 0.057, 0.08]) g.add(box(0.005, 0.005, Z * 2 - 0.02, K.night, 0, y, 0, FLAT));
  const BAND = 8;
  for (let j = 0; j < BAND; j++) {
    const z0 = -Z + 0.008 + (j * (Z * 2 - 0.016)) / BAND;
    const z1 = -Z + 0.008 + ((j + 1) * (Z * 2 - 0.016)) / BAND;
    const y0 = top(z0) - 0.008;
    const y1 = top(z1) - 0.008;
    g.add(box(0.012, 0.016, Math.hypot(z1 - z0, y1 - y0) + 0.002, K.china, 0, (y0 + y1) / 2, (z0 + z1) / 2, { r: [-Math.atan2(y1 - y0, z1 - z0), 0, 0] }));
  }
  g.add(box(0.015, top(0) - 0.006, 0.018, K.china, 0, (top(0) - 0.006) / 2, 0));
  g.add(box(0.03, 0.006, 0.03, K.night, 0, 0.003, 0, FLAT));
  const post = turned([[0, 0], [0.02, 0], [0.02, 0.007], [0.012, 0.013], [0.011, 0.124], [0.015, 0.128], [0.015, 0.136], [0.008, 0.14], [0, 0.14]], 8);
  for (const s of [-1, 1]) {
    g.add(P(post, K.night, 0, 0, s * Z));
    g.add(box(0.012, 0.03, 0.006, K.china, 0, top(Z) - 0.022, s * (Z - 0.014), FLAT));
  }
  // the crank that winds the cable, on the far post
  g.add(cyl(0.007, 0.007, 0.012, 6, K.brass, 0.016, 0.075, -Z, { r: [0, 0, RIGHT] }));
  g.add(box(0.004, 0.026, 0.004, K.brass, 0.024, 0.066, -Z, FLAT));

  // The umpire's chair on the far side of the net.
  const GREEN = K.court;
  const chair = group(0, 0, -(W + 0.098));
  const SEAT = 0.172;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      chair.add(P(bar([[sx * 0.03, 0, sz * 0.022], [sx * 0.021, SEAT, sz * 0.016]], 0.0042, { sides: 4, seg: 1 }), GREEN));
    }
    chair.add(box(0.005, 0.024, 0.034, K.cream, sx * 0.024, SEAT + 0.016, 0, FLAT));
  }
  for (const [y, w] of [[0.036, 0.057], [0.078, 0.052], [0.12, 0.048]]) chair.add(box(w, 0.005, 0.005, GREEN, 0, y, 0.021 - y * 0.035, FLAT));
  chair.add(box(0.055, 0.006, 0.02, GREEN, 0, 0.132, 0.026));
  chair.add(box(0.052, 0.008, 0.04, K.cream, 0, SEAT + 0.004, 0));
  chair.add(box(0.052, 0.044, 0.006, K.cream, 0, SEAT + 0.03, -0.019));
  chair.add(...folk(K.navy, { head: SKIN[1], hat: '#f6e7c4', y: SEAT + 0.008, z: -0.002, k: 0.62, brim: 0.04 }));
  chair.add(box(0.03, 0.004, 0.014, K.china, 0, SEAT + 0.05, 0.016, { r: [0.5, 0, 0], noCast: true }));
  // the sunshade over it
  chair.add(cyl(0.003, 0.003, 0.17, 4, K.night, 0, SEAT + 0.085, -0.024, FLAT));
  const shade = group(0, SEAT + 0.165, -0.012);
  shade.rotation.x = 0.16;
  for (let i = 0; i < 8; i++) {
    shade.add(P(G.cyl(0, 0.042, 0.026, 1, TAU / 8), i % 2 ? K.china : GREEN, 0, 0.013, 0, { r: [0, (i * TAU) / 8, 0] }));
  }
  shade.add(cyl(0.042, 0.042, 0.003, 8, K.china, 0, -0.0015, 0, FLAT));
  shade.add(ball(0.005, K.gold, 0, 0.028, 0, FLAT, 5, 4));
  chair.add(shade);
  g.add(chair);

  // A bench either side of it: towels, a bag of rackets, bottles in the shade under the seat.
  const bench = (x, kit) => {
    const b = group(x, 0, -(W + 0.086));
    b.add(box(0.17, 0.007, 0.034, GREEN, 0, 0.0325, 0));
    b.add(box(0.17, 0.02, 0.006, GREEN, 0, 0.06, -0.016));
    for (const sx of [-1, 1]) {
      b.add(box(0.007, 0.029, 0.03, K.night, sx * 0.07, 0.0145, 0));
      b.add(box(0.007, 0.04, 0.006, K.night, sx * 0.07, 0.049, -0.016));
    }
    if (kit === 0) {
      // a towel over the back, the bag, and a racket leaning on the end
      b.add(box(0.036, 0.028, 0.012, K.china, -0.04, 0.062, -0.016));
      b.add(box(0.037, 0.006, 0.013, K.red, -0.04, 0.056, -0.016, FLAT));
      b.add(cyl(0.015, 0.015, 0.075, 6, K.red, 0.03, 0.051, 0.002, { r: [0, 0, RIGHT] }));
      b.add(cyl(0.0155, 0.0155, 0.012, 6, K.china, 0.03, 0.051, 0.002, { r: [0, 0, RIGHT], noCast: true }));
      b.add(P(G.tor(0.014, 0.0035, 3, 8), K.blue, 0.098, 0.066, 0.004, { r: [0, RIGHT, 0.25], s: [0.8, 1, 1] }));
      b.add(box(0.005, 0.045, 0.005, K.night, 0.092, 0.028, 0.004, { r: [0, 0, 0.25] }));
    } else {
      b.add(box(0.04, 0.012, 0.026, K.china, 0.045, 0.042, 0));
      b.add(box(0.041, 0.004, 0.027, K.blue, 0.045, 0.043, 0, FLAT));
      b.add(box(0.03, 0.026, 0.012, K.china, -0.03, 0.062, -0.016));
      b.add(box(0.031, 0.006, 0.013, K.gold, -0.03, 0.057, -0.016, FLAT));
      for (const dx of [-0.012, 0.004]) {
        b.add(cyl(0.006, 0.006, 0.022, 5, K.glass, dx, 0.011, 0.004));
        b.add(cyl(0.004, 0.004, 0.006, 5, K.blue, dx, 0.025, 0.004, FLAT));
      }
    }
    g.add(b);
  };
  bench(0.2, 0);
  bench(-0.2, 1);

  // The score: two rows of plates, no letters. It stands in the far corner and looks at the net.
  const board = group(L - 0.07, 0, -(W + 0.08));
  board.rotation.y = -Math.PI / 4;
  for (const sx of [-1, 1]) board.add(box(0.008, 0.08, 0.008, K.night, sx * 0.056, 0.04, 0));
  board.add(box(0.15, 0.09, 0.012, GREEN, 0, 0.118, 0));
  board.add(box(0.158, 0.008, 0.018, K.cream, 0, 0.167, 0));
  board.add(P(frustum(0.06, 0.016, 0.03, 0.016, 0.02), K.cream, 0, 0.171, 0));
  board.add(cyl(0.014, 0.014, 0.004, 8, K.china, 0, 0.181, 0.008, { r: [RIGHT, 0, 0], noCast: true }));
  [[0.138, K.blue, [1, 1, 0]], [0.103, K.red, [1, 0, 1]]].forEach(([y, flag, won], row) => {
    board.add(box(0.05, 0.024, 0.004, K.cream, -0.04, y, 0.007, FLAT));
    board.add(box(0.012, 0.016, 0.004, flag, -0.056, y, 0.009, FLAT));
    won.forEach((lit, i) => board.add(box(0.017, 0.024, 0.004, lit ? K.gold : K.china, 0.004 + i * 0.022, y, 0.007, FLAT)));
    if (!row) board.add(ball(0.006, K.ball, 0.067, y, 0.009, FLAT, 5, 4));
  });
  g.add(board);

  // A ball kid crouched at the net post, a ball ready in one hand, and another waiting in the
  // corner with a towel.
  const kid = group(0.048, 0, W + 0.066);
  kid.rotation.y = Math.PI - 0.5;
  kid.add(box(0.026, 0.02, 0.03, K.navy, 0, 0.01, 0));
  kid.add(cyl(0.012, 0.016, 0.042, 6, '#ff8a3c', 0, 0.036, 0.008, { r: [0.55, 0, 0] }));
  kid.add(ball(0.018, SKIN[0], 0, 0.066, 0.02, null, 6, 4));
  kid.add(cyl(0.02, 0.02, 0.006, 6, K.navy, 0, 0.082, 0.02, FLAT));
  kid.add(box(0.016, 0.004, 0.012, K.navy, 0, 0.08, 0.04, FLAT));
  for (const sx of [-1, 1]) kid.add(box(0.006, 0.03, 0.006, '#ff8a3c', sx * 0.016, 0.03, 0.022, { r: [0.3, 0, 0], noCast: true }));
  kid.add(ball(0.007, K.ball, 0.018, 0.016, 0.03, FLAT, 5, 4));
  g.add(kid);
  const second = group(-(L - 0.06), 0, W + 0.07);
  second.rotation.y = 2.2;
  second.add(...folk('#ff8a3c', { head: SKIN[2], hat: K.navy, k: 0.62 }));
  second.add(box(0.03, 0.022, 0.006, K.china, 0, 0.04, 0.02, FLAT));
  g.add(second);
  return g;
}

/**
 * A racket lying flat, head toward -Z (as the older one lay: head about z = -0.3, the butt at
 * z = 0.64, 0.06 thick): a strung head under a bumper guard, an open throat, a sweatband in the
 * three colours left on the handle, the grip wound on in overlapping turns.
 */
export function racket({ color = K.blue } = {}) {
  const g = group();
  const y = 0.03;
  const CZ = -0.3;
  const A = 0.2;
  const B = 0.258;
  const at = (deg, a = A, b = B) => {
    const e = (deg * Math.PI) / 180;
    return [r3(Math.sin(e) * a), 0, r3(-Math.cos(e) * b)];
  };
  const sweep = (from, to, step) => {
    const out = [];
    for (let d = from; d <= to + 0.01; d += step) out.push(at(d));
    return out;
  };
  g.add(P(bar(sweep(0, 345, 15), 0.026, { closed: true, sides: 6, seg: 32 }), color, 0, y, CZ));
  g.add(P(bar(sweep(-56, 56, 14), 0.0292, { sides: 6, seg: 10 }), K.night, 0, y, CZ));
  for (const s of [-1, 1]) {
    g.add(P(bar(sweep(s * 108 - 9, s * 108 + 9, 6), 0.0282, { sides: 6, seg: 3 }), K.china, 0, y, CZ));
    // the throat: two arms from the head down to the handle
    g.add(P(bar([[s * 0.104, 0, -0.08], [s * 0.066, 0, 0.03], [s * 0.034, 0, 0.12], [s * 0.016, 0, 0.21]], 0.021, { sides: 6, seg: 6 }), color, 0, y, 0));
  }
  // strings: mains under, crosses over
  const AI = A - 0.016;
  const BI = B - 0.016;
  for (let i = -4; i <= 4; i++) {
    const x = i * 0.042;
    g.add(box(0.006, 0.005, 2 * BI * Math.sqrt(1 - (x / AI) ** 2), K.china, x, y - 0.002, CZ, FLAT));
  }
  for (let j = -5; j < 5; j++) {
    const z = (j + 0.5) * 0.044;
    g.add(box(2 * AI * Math.sqrt(1 - (z / BI) ** 2), 0.005, 0.006, K.china, 0, y + 0.002, CZ + z, FLAT));
  }
  g.add(P(G.sph(0.012, 6, 4), K.red, 0.021, y + 0.003, CZ + 0.208, { s: [1.7, 0.7, 0.9], noCast: true }));
  // the handle: sweatband, grip, butt
  [color, K.china, K.red].forEach((c, i) => g.add(cyl(0.0295, 0.0295, 0.021, 8, c, 0, y, 0.215 + i * 0.021, { r: [RIGHT, 0, 0] })));
  g.add(cyl(0.022, 0.022, 0.34, 8, K.linen, 0, y, 0.44, { r: [RIGHT, 0, 0] }));
  for (let i = 0; i < 7; i++) g.add(cyl(0.0275, 0.024, 0.05, 8, K.china, 0, y, 0.293 + i * 0.047, { r: [RIGHT, 0, 0.16] }));
  g.add(cyl(0.03, 0.026, 0.026, 8, K.night, 0, y, 0.624, { r: [RIGHT, 0, 0] }));
  g.add(cyl(0.022, 0.022, 0.005, 8, color, 0, y, 0.6385, { r: [RIGHT, 0, 0], noCast: true }));
  return g;
}

/** A tennis ball, 0.3 across as the older one: its seam, and red clay on the side it landed on. */
export function tennisBall() {
  const g = group();
  const R = 0.15;
  g.add(P(G.sph(R, 16, 11), K.ball, 0, R, 0));
  const seam = [];
  for (let i = 0; i < 24; i++) {
    const e = (i / 24) * TAU;
    seam.push([
      r3((0.75 * Math.cos(e) + 0.25 * Math.cos(3 * e)) * (R - 0.003)),
      r3((0.75 * Math.sin(e) - 0.25 * Math.sin(3 * e)) * (R - 0.003)),
      r3(0.866 * Math.sin(2 * e) * (R - 0.003)),
    ]);
  }
  g.add(P(bar(seam, 0.008, { closed: true, sides: 4, seg: 44 }), K.china, 0, R, 0, { r: [0.5, 0.5, 0.3], noCast: true }));
  const CAP = R + 0.0012;
  const stain = [0, 14, 28, 40, 50].map((deg) => {
    const e = (deg * Math.PI) / 180;
    return [r3(Math.sin(e) * CAP), r3(-Math.cos(e) * CAP)];
  });
  g.add(P(turned(stain, 12), K.clay, 0, R, 0, { r: [0.42, 0, -0.3], noCast: true }));
  return g;
}

// ---------------------------------------------------------------- pétanque

/**
 * Pétanque: four boules, no two engraved alike, round the little wooden jack; a knotted string
 * out between the jack and a boule to settle which lies nearer, and the cloth for wiping them.
 * Three boules and the jack lie where the older ones did (the thrown boule of `carreau` comes to
 * rest among them): (-0.34, 0.08), (0.3, 0.3), (0.16, -0.36), 0.34 across; the jack at
 * (-0.04, -0.02), 0.11 across.
 */
export function boules() {
  const g = group();
  const R = 0.17;
  // rings as [axis, latitude]: axis 0 is the boule's own up, 1 its X, 2 its Z
  const one = (x, z, y, tone, dark, rings, turn) => {
    const b = group(x, y + R, z);
    b.add(P(G.sph(R, 12, 8), tone));
    for (const [axis, lat] of rings) {
      const off = Math.sin(lat) * R;
      const m = P(G.tor(r3(Math.cos(lat) * R + 0.0012), 0.0058, 3, 12), dark, axis === 1 ? off : 0, axis === 0 ? off : 0, axis === 2 ? off : 0,
        { r: [axis === 0 ? RIGHT : 0, axis === 1 ? RIGHT : 0, 0], noCast: true });
      b.add(m);
    }
    b.rotation.set(turn[0], turn[1], turn[2]);
    g.add(b);
  };
  one(-0.34, 0.08, 0, K.steel, K.steelDark, [[0, 0.16], [0, -0.16], [0, 1.2], [0, -1.2]], [0.5, 0.3, 0.35]);
  one(0.3, 0.3, 0, K.bronze, K.bronzeDark, [[0, 0.62], [0, 1.02], [0, -0.62], [0, -1.02]], [1.0, 0.2, -0.5]);
  one(0.16, -0.36, 0, K.steel, K.steelDark, [[1, 0.36], [1, -0.36], [2, 0.36], [2, -0.36]], [0.3, 0.5, 0.2]);
  one(-0.24, -0.36, 0, K.carbon, K.carbonDark, [[0, 0], [1, 0], [2, 0]], [0.6, 0.2, 0.9]);
  // the jack, turned from boxwood and painted
  g.add(ball(0.055, K.jack, -0.04, 0.055, -0.02, null, 10, 7));
  for (const lat of [0.5, -0.5]) {
    g.add(P(G.tor(r3(Math.cos(lat) * 0.055 + 0.0005), 0.003, 3, 10), K.jackDark, -0.04 + Math.sin(lat) * 0.055 * 0.5, 0.055 + Math.sin(lat) * 0.055 * 0.866, -0.02, { r: [RIGHT, 0.52, 0], noCast: true }));
  }

  // the cloth for wiping them, dropped in a heap: a striped torchon, one corner turned back
  const cloth = group(0.4, 0, -0.07);
  cloth.rotation.y = -0.3;
  cloth.add(P(geo('torchon', () => slab(roundedRect(0.2, 0.25, 0.014), 0, 0.008)), K.blue));
  for (const s of [-1, 1]) {
    cloth.add(box(0.016, 0.002, 0.25, K.china, s * 0.066, 0.009, 0, FLAT));
    cloth.add(box(0.005, 0.002, 0.25, K.china, s * 0.048, 0.009, 0, FLAT));
  }
  cloth.add(P(G.cyl(0.012, 0.012, 0.19, 3), K.blue, -0.012, 0.009, 0.03, { r: [RIGHT, 0, 0.5] }));
  cloth.add(P(G.cyl(0.01, 0.01, 0.15, 3), K.blue, 0.03, 0.009, -0.05, { r: [RIGHT, 0, -1.0] }));
  cloth.add(P(plate('torchonFold', [[0, 0], [0.08, 0], [0, 0.085]], 0.006), K.navy, -0.1, 0.011, -0.125, { r: [RIGHT, 0, 0] }));
  g.add(cloth);

  // the measure: a red string with knots, pegged at the jack and pulled taut to a boule's foot;
  // the rest of it lies in a curl back to its bobbin on the cloth
  const RED = K.rouge;
  const from = [0.006, 0.024];
  const to = [0.236, 0.24];
  g.add(P(bar([[from[0], 0.007, from[1]], [to[0], 0.007, to[1]]], 0.0045, { sides: 4, seg: 1 }), RED, 0, 0, 0, FLAT));
  for (const k of [0.2, 0.4, 0.6, 0.8]) g.add(ball(0.0085, RED, from[0] + (to[0] - from[0]) * k, 0.008, from[1] + (to[1] - from[1]) * k, FLAT, 5, 3));
  g.add(cyl(0.006, 0.006, 0.036, 5, K.wood, from[0], 0.016, from[1], { r: [0.25, 0, 0.2] }));
  g.add(P(bar([[to[0], 0.007, to[1]], [0.3, 0.006, 0.19], [0.37, 0.006, 0.13], [0.43, 0.007, 0.07], [0.41, 0.014, -0.01], [0.398, 0.03, -0.04]], 0.004, { sides: 4, seg: 12 }), RED, 0, 0, 0, FLAT));
  g.add(P(turned([[0, 0], [0.022, 0], [0.022, 0.006], [0.009, 0.01], [0.009, 0.036], [0.022, 0.04], [0.022, 0.046], [0, 0.046]], 8), K.wood, 0.4, 0.008, -0.06));
  g.add(cyl(0.015, 0.015, 0.022, 8, RED, 0.4, 0.031, -0.06, FLAT));
  return g;
}

// ---------------------------------------------------------------- football

/**
 * A football pitch along local X: mown in bands, every line of the game painted on it, goals
 * with their nets, corner flags, and on the far touchline the two dug-outs with the boards
 * between them. The goal lines are at ±length/2 and each goal mouth is 0.24 wide between posts
 * at z = ±0.12, as on the older pitch (the `goal` scene shoots into the east one; its players
 * come up the near wing, which is why everything that stands is on the far side).
 * The face's own ground is the grass.
 */
export function pitch({ length = 1.66 } = {}) {
  const g = group();
  const L = length / 2;
  const W = L * 0.65;
  const t = 0.022;
  const thin = t * 0.8;
  const line = (w, d, x, z) => g.add(box(w, 0.006, d, K.line, x, 0.004, z, FLAT));
  for (let i = 1; i < 10; i += 2) g.add(box(L / 5, 0.003, W * 2, K.grass, -L + (i + 0.5) * (L / 5), 0.0015, 0, FLAT));
  for (const s of [-1, 1]) {
    line(t, W * 2 + t, s * L, 0);
    line(L * 2, t, 0, s * W);
    line(t, W * 1.1 + t, s * L * 0.7, 0);
    line(thin, W * 0.5 + thin, s * L * 0.89, 0);
    for (const q of [-1, 1]) {
      line(L * 0.3, t, s * L * 0.85, q * W * 0.55);
      line(L * 0.11, thin, s * L * 0.945, q * W * 0.25);
      // the quarter circle in each corner, and its flag
      g.add(P(ringLine(0.045, thin, 0.006, 4, RIGHT, Math.atan2(-s, -q) - Math.PI / 4), K.line, s * L, 0.001, q * W, FLAT));
      g.add(cyl(0.004, 0.005, 0.1, 4, K.china, s * L, 0.05, q * W));
      g.add(P(G.cone(0.016, 0.04, 3), K.red, s * (L + 0.021), 0.086, q * W, { r: [0, 0, -s * RIGHT], s: [1, 1, 0.3] }));
    }
    g.add(cyl(0.012, 0.012, 0.006, 8, K.line, s * L * 0.8, 0.004, 0, FLAT));
    g.add(P(ringLine(L * 0.2, thin, 0.006, 8, 2.09, -s * RIGHT - 1.045), K.line, s * L * 0.8, 0.001, 0, FLAT));
  }
  line(t, W * 2, 0, 0);
  g.add(P(ringLine(L * 0.22, thin, 0.006, 28), K.line, 0, 0.001, 0, FLAT));
  g.add(cyl(0.014, 0.014, 0.006, 8, K.line, 0, 0.0045, 0, FLAT));

  // The goals: posts and bar, the stays behind, and a net of cords over the lot.
  const NET = '#e9eef5';
  const BAR = 0.124;
  const TOP = 0.045;
  const BACK = 0.118;
  const slope = (x) => BAR - ((BAR - 0.004) * (x - TOP)) / (BACK - TOP);
  for (const s of [-1, 1]) {
    const q = group(s * L, 0, 0);
    q.rotation.y = s > 0 ? 0 : Math.PI;
    q.add(cyl(0.008, 0.008, 0.258, 6, K.china, 0, BAR, 0, { r: [RIGHT, 0, 0] }));
    q.add(box(0.006, 0.006, 0.24, K.china, TOP, BAR, 0, FLAT));
    q.add(box(0.006, 0.006, 0.246, K.china, BACK, 0.004, 0, FLAT));
    for (const side of [-1, 1]) {
      const z = side * 0.12;
      q.add(cyl(0.008, 0.008, BAR + 0.006, 6, K.china, 0, (BAR + 0.006) / 2, z));
      q.add(box(TOP, 0.006, 0.006, K.china, TOP / 2, BAR, z, FLAT));
      q.add(limb([TOP, BAR], [BACK, 0.004], 0.0035, 0.0035, K.china, z, 4));
      q.add(box(BACK, 0.006, 0.006, K.china, BACK / 2, 0.004, z, FLAT));
      for (const x of [0.03, 0.06, 0.09]) {
        const h = Math.min(BAR, slope(x)) - 0.004;
        q.add(box(0.003, h, 0.003, NET, x, 0.004 + h / 2, z, FLAT));
      }
      for (const y of [0.042, 0.083]) {
        const reach = TOP + ((BACK - TOP) * (BAR - y)) / (BAR - 0.004);
        q.add(box(reach, 0.003, 0.003, NET, reach / 2, y, z, FLAT));
      }
    }
    for (let i = -3; i <= 3; i++) {
      q.add(box(TOP, 0.003, 0.003, NET, TOP / 2, BAR + 0.001, i * 0.03, FLAT));
      q.add(limb([TOP, BAR], [BACK, 0.004], 0.002, 0.002, NET, i * 0.03, 3));
    }
    for (const k of [0.25, 0.5, 0.75]) q.add(box(0.003, 0.003, 0.24, NET, TOP + (BACK - TOP) * k, BAR - (BAR - 0.004) * k, 0, FLAT));
    g.add(q);
  }

  // The dug-outs on the far touchline, the substitutes in a row, each coach out in front.
  const hood = plate('dugout', [[-0.034, 0], [-0.034, 0.078], [-0.022, 0.102], [0, 0.114], [0.036, 0.117], [0.036, 0.109], [0.002, 0.106], [-0.016, 0.096], [-0.027, 0.076], [-0.027, 0]], 0.2);
  const cheek = plate('dugoutEnd', [[-0.034, 0], [-0.034, 0.078], [-0.022, 0.102], [0, 0.114], [0.036, 0.117], [0.018, 0.07], [0.014, 0]], 0.006);
  [[-0.2, K.blue, K.navy], [0.2, K.red, '#5a3a8a']].forEach(([x, shirt, coat], k) => {
    const d = group(x, 0, W + 0.066);
    d.add(box(0.214, 0.008, 0.08, '#d9d2e0', 0, 0.004, 0));
    d.add(P(hood, K.glass, 0, 0.008, 0, { r: [0, RIGHT, 0] }));
    for (const sx of [-1, 1]) d.add(P(cheek, K.china, sx * 0.1, 0.008, 0, { r: [0, RIGHT, 0] }));
    d.add(box(0.19, 0.012, 0.02, shirt, 0, 0.026, 0.008));
    for (let i = 0; i < 4; i++) d.add(...folk(shirt, { head: SKIN[(i + k) % 3], x: -0.066 + i * 0.044, y: 0.03, z: 0.006, k: 0.42 }));
    d.add(...folk(coat, { head: SKIN[k + 1], x: k ? -0.05 : 0.06, y: 0, z: -0.048, k: 0.52 }));
    g.add(d);
  });
  [K.blue, K.china, K.red].forEach((c, i) => {
    for (const s of [-1, 1]) {
      const x = s * (0.4 + i * 0.135);
      g.add(box(0.125, 0.03, 0.008, c, x, 0.021, W + 0.044));
      for (const dx of [-0.05, 0.05]) g.add(box(0.006, 0.012, 0.02, K.night, x + dx, 0.006, W + 0.048, FLAT));
    }
  });
  return g;
}

const UP = new THREE.Vector3(0, 1, 0);

/** A football, 0.34 across as the older one: twelve dark pentagons among twenty white panels, sewn. */
export function football() {
  const g = group();
  const R = 0.17;
  g.add(P(G.sph(R * 0.972, 12, 8), '#aeb2c2', 0, R, 0));
  const PHI = (1 + Math.sqrt(5)) / 2;
  const V = [];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      V.push(new THREE.Vector3(0, a, b * PHI).normalize(), new THREE.Vector3(a, b * PHI, 0).normalize(), new THREE.Vector3(b * PHI, 0, a).normalize());
    }
  }
  const OUT = R * 1.012;
  const cap = (sides, wide) => turned([
    [0, r3(Math.cos(wide) * OUT - 0.012)], [r3(Math.sin(wide) * OUT), r3(Math.cos(wide) * OUT)],
    [r3(Math.sin(wide * 0.55) * OUT), r3(Math.cos(wide * 0.55) * OUT)], [0, r3(OUT)],
  ], sides);
  const z = new THREE.Vector3();
  const to = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const lay = new THREE.Quaternion();
  // a panel at `d` on the ball, one of its corners turned toward `toward` (and `extra` on from there)
  const panel = (geometry, color, d, toward, extra) => {
    const m = P(geometry, color, 0, R, 0);
    lay.setFromUnitVectors(UP, d);
    z.set(0, 0, 1).applyQuaternion(lay);
    to.copy(toward).addScaledVector(d, -toward.dot(d)).normalize();
    m.quaternion.setFromAxisAngle(d, Math.atan2(d.dot(cross.crossVectors(z, to)), z.dot(to)) + extra).multiply(lay);
    g.add(m);
  };
  const five = cap(5, 0.332);
  const six = cap(6, 0.397);
  const near = (i, j) => i !== j && V[i].dot(V[j]) > 0.4;
  for (let i = 0; i < 12; i++) panel(five, K.night, V[i], V[V.findIndex((v, j) => near(i, j))], 0);
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      for (let k = j + 1; k < 12; k++) {
        if (near(i, j) && near(j, k) && near(i, k)) panel(six, K.china, new THREE.Vector3().add(V[i]).add(V[j]).add(V[k]).normalize(), V[i], Math.PI / 6);
      }
    }
  }
  // it lies in the grass: a few blades up round it, and two daisies
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    const r = 0.118 + dice(i) * 0.02;
    g.add(P(G.cone(0.011, r3(0.05 + dice(i + 9) * 0.02), 3), i % 2 ? K.leaf : K.grass, Math.sin(a) * r, 0.024, Math.cos(a) * r, { r: [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35], noCast: true }));
  }
  for (const [a, r] of [[0.75, 0.15], [3.6, 0.146]]) {
    const x = Math.sin(a) * r;
    const zz = Math.cos(a) * r;
    g.add(cyl(0.003, 0.003, 0.04, 3, K.leafDark, x, 0.02, zz, FLAT));
    g.add(cyl(0.013, 0.013, 0.004, 6, K.china, x, 0.041, zz, FLAT));
    g.add(ball(0.006, K.gold, x, 0.044, zz, FLAT, 5, 3));
  }
  return g;
}

/**
 * The flag on its pole (0.6 to the truck, the fly 0.225 by 0.15 as before): a turned foot, a
 * gilt spearhead with its cravate, and six panels of cloth that take the wind one after another.
 */
export function tricolore() {
  const g = group();
  g.add(P(turned([[0, 0], [0.028, 0], [0.028, 0.012], [0.019, 0.018], [0.015, 0.04], [0.011, 0.046], [0, 0.046]], 8), K.shade));
  g.add(cyl(0.008, 0.011, 0.57, 6, K.china, 0, 0.315, 0));
  g.add(P(turned([[0, 0], [0.014, 0.004], [0.006, 0.012], [0.012, 0.024], [0, 0.052]], 6), K.gold, 0, 0.594, 0));
  for (const y of [0.442, 0.578]) g.add(cyl(0.012, 0.012, 0.008, 6, K.gold, 0, y, 0, FLAT));
  g.add(box(0.012, 0.085, 0.004, K.blue, -0.012, 0.552, 0.004, { r: [0, 0, -0.16], noCast: true }));
  g.add(box(0.012, 0.07, 0.004, K.red, -0.011, 0.558, -0.004, { r: [0, 0, -0.1], noCast: true }));
  g.add(box(0.004, 0.02, 0.014, K.night, 0.01, 0.16, 0, FLAT));
  g.add(P(bar([[0.013, 0.17, 0.004], [0.016, 0.3, 0.006], [0.013, 0.43, 0.003], [0.011, 0.585, 0]], 0.0022, { sides: 3, seg: 6 }), K.linen, 0, 0, 0, FLAT));
  g.add(ball(0.006, K.brass, 0.011, 0.587, 0, FLAT, 5, 3));
  const SEG = 0.0375;
  const cloth = [K.blue, K.blue, K.china, K.china, K.red, K.red].map((c) => {
    const m = live(box(SEG, 0.15, 0.008, c, 0, 0.51, 0));
    g.add(m);
    return m;
  });
  const sway = (j, t) => (j / 6) * (0.032 * Math.sin(t * 5 - j * 0.95) + 0.012 * Math.sin(t * 8.3 - j * 1.7));
  const wave = (t) => {
    cloth.forEach((m, j) => {
      const z0 = sway(j, t);
      const z1 = sway(j + 1, t);
      m.position.set(0.012 + (j + 0.5) * SEG, 0.51, (z0 + z1) / 2);
      m.rotation.y = -Math.atan2(z1 - z0, SEG);
      m.scale.x = (Math.hypot(SEG, z1 - z0) / SEG) * 1.04;
    });
  };
  wave(0.4);
  g.userData.tick = (env, ph) => wave(env.t + (ph || 0));
  return g;
}

/** A sickle feather in the XY plane: it leaves the root upward and sweeps over toward -X. */
function sickle(key, len, bend, sweep, pow, w) {
  const N = 9;
  const near = [];
  const far = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    if (i > 0) {
      const mid = bend + sweep * ((i - 0.5) / N) ** pow;
      x -= (Math.sin(mid) * len) / N;
      y += (Math.cos(mid) * len) / N;
    }
    const turn = bend + sweep * s ** pow;
    const half = w * (0.4 * (1 - s) + 2.4 * s * (1 - s));
    near.push([r3(x + Math.cos(turn) * half), r3(y + Math.sin(turn) * half)]);
    if (i < N) far.push([r3(x - Math.cos(turn) * half), r3(y - Math.sin(turn) * half)]);
  }
  return plate(`sickle|${key}`, [...near, ...far.reverse()], 0.03);
}

/**
 * The cockerel of France, beak toward +X (its root at 0.4, 0.8 as before, where the goal scene
 * has him call from): scaled shanks with spurs, a hackle of gold feathers, a toothed comb, a
 * frown, and a tail of sickles in blue, white and red. He idles (tail and wattles), and when
 * the goal is scored he crows: the bill opens, the wings come up and beat, the tail fans.
 */
export function rooster() {
  const g = group();
  for (const s of [-1, 1]) {
    const z = s * 0.085;
    g.add(limb([0.0, 0.2], [-0.02, 0.37], 0.036, 0.072, K.china, z, 6));
    g.add(limb([0.015, 0.02], [0.0, 0.215], 0.013, 0.017, K.gold, z, 5));
    g.add(cyl(0.021, 0.021, 0.012, 5, K.amber, 0.004, 0.16, z, { r: [0, 0, 0.08], noCast: true }));
    g.add(cyl(0.02, 0.02, 0.012, 5, K.amber, 0.009, 0.1, z, { r: [0, 0, 0.08], noCast: true }));
    for (const [yaw, len] of [[0, 0.1], [0.55, 0.085], [-0.55, 0.085], [Math.PI, 0.05]]) {
      g.add(P(G.cone(0.013, r3(len), 4), K.gold, 0.015 + (Math.cos(yaw) * len) / 2, 0.013, z - (Math.sin(yaw) * len) / 2, { r: [0, yaw, -RIGHT] }));
    }
    g.add(P(G.cone(0.008, 0.04, 3), K.gold, -0.022, 0.085, z, { r: [0, 0, 1.2], noCast: true }));
  }
  g.add(P(G.sph(0.2, 12, 8), K.china, -0.01, 0.43, 0, { s: [1.45, 1.1, 1], r: [0, 0, 0.22] }));
  g.add(P(G.sph(0.15, 10, 7), K.china, 0.15, 0.5, 0, { s: [1, 1.05, 1.1] }));
  g.add(P(G.sph(0.13, 8, 6), K.china, -0.2, 0.5, 0));
  g.add(cyl(0.085, 0.145, 0.3, 8, K.china, 0.215, 0.665, 0, { r: [0, 0, -0.36] }));

  // the hackle: a cape of gold on the neck, its feathers hanging in points over breast and back
  g.add(cyl(0.122, 0.176, 0.13, 8, K.gold, 0.19, 0.6, 0, { r: [0, 0, -0.36], noCast: true }));
  g.add(cyl(0.1, 0.113, 0.045, 8, K.amber, 0.236, 0.722, 0, { r: [0, 0, -0.36], noCast: true }));
  const axis = new THREE.Vector3(Math.sin(0.36), Math.cos(0.36), 0);
  const side = new THREE.Vector3(Math.cos(0.36), -Math.sin(0.36), 0);
  const out = new THREE.Vector3();
  const aim = new THREE.Vector3();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.35;
    out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(new THREE.Vector3(0, 0, 1), Math.sin(a));
    aim.copy(axis).multiplyScalar(-1).addScaledVector(out, 0.42).normalize();
    const m = P(G.cone(0.044, 0.12, 3), i % 2 ? K.amber : K.gold, 0.167 + out.x * 0.16 + aim.x * 0.035, 0.539 + out.y * 0.16 + aim.y * 0.035, out.z * 0.16 + aim.z * 0.035);
    m.quaternion.setFromUnitVectors(UP, aim);
    g.add(m);
  }

  g.add(ball(0.1, K.china, 0.275, 0.8, 0, null, 10, 7));
  g.add(P(plate('comb', [
    [0.352, 0.85], [0.372, 0.922], [0.338, 0.898], [0.326, 0.968], [0.289, 0.922], [0.266, 0.985], [0.24, 0.925],
    [0.205, 0.962], [0.196, 0.908], [0.152, 0.926], [0.172, 0.862], [0.2, 0.8], [0.3, 0.8],
  ], 0.04), K.red));
  g.add(P(G.cone(0.04, 0.13, 5), K.gold, 0.415, 0.806, 0, { r: [0, 0, -RIGHT], s: [0.72, 1, 1] }));
  for (const s of [-1, 1]) {
    g.add(ball(0.018, K.night, 0.325, 0.83, s * 0.078, null, 6, 5));
    g.add(ball(0.006, K.china, 0.337, 0.838, s * 0.085, FLAT, 4, 3));
    g.add(box(0.06, 0.014, 0.016, K.night, 0.33, 0.862, s * 0.07, { r: [0, s * 0.35, -0.5], noCast: true }));
    g.add(P(G.sph(0.034, 6, 4), K.red, 0.3, 0.772, s * 0.084, { s: [1, 1, 0.4], noCast: true }));
    g.add(P(G.sph(0.02, 5, 3), K.cream, 0.248, 0.762, s * 0.093, { s: [1, 1.3, 0.4], noCast: true }));
  }

  // what moves: the lower bill, the wattles, the two wings and the tail
  const jaw = live(group(0.356, 0.783, 0));
  jaw.add(P(G.cone(0.03, 0.09, 4), K.amber, 0.045, -0.004, 0, { r: [0, 0, -RIGHT], s: [0.5, 1, 1] }));
  const wattles = live(group(0.345, 0.752, 0));
  for (const s of [-1, 1]) wattles.add(P(G.sph(0.03, 6, 5), K.red, 0, -0.045, s * 0.021, { s: [0.75, 1.5, 0.6] }));
  const wings = [-1, 1].map((s) => {
    const w = fuse('rooster-wing', () => [
      P(plate('wing', [
        [0.05, -0.01], [0.02, 0.03], [-0.1, 0.04], [-0.22, 0.01], [-0.3, -0.05], [-0.33, -0.1], [-0.27, -0.105],
        [-0.22, -0.09], [-0.19, -0.125], [-0.13, -0.105], [-0.09, -0.14], [-0.03, -0.115], [0.03, -0.07],
      ], 0.04), K.blue),
      P(plate('wingFlight', [
        [-0.06, -0.055], [-0.2, -0.045], [-0.3, -0.065], [-0.35, -0.118], [-0.275, -0.123], [-0.218, -0.108],
        [-0.186, -0.144], [-0.13, -0.124], [-0.088, -0.156], [-0.04, -0.126],
      ], 0.052), K.navy),
      P(plate('wingBar', [[-0.02, -0.03], [-0.14, -0.012], [-0.25, -0.03], [-0.25, -0.042], [-0.14, -0.028], [-0.02, -0.046]], 0.048), K.china),
    ]);
    w.position.set(0.06, 0.565, s * 0.19);
    g.add(w);
    return w;
  });
  const tail = fuse('rooster-tail', () => [
    [0.84, 0.1, 2.6, 2, 0.05, K.blue, 0, 0],
    [0.74, 0.35, 2.4, 2, 0.05, K.china, 0.03, 0.1],
    [0.78, 0.2, 2.7, 1.8, 0.046, K.red, -0.03, -0.1],
    [0.62, 0.6, 2.3, 1.8, 0.05, K.blue, -0.055, -0.2],
    [0.66, 0.45, 2.6, 1.8, 0.046, K.red, 0.055, 0.2],
    [0.48, 0.9, 2.0, 1.6, 0.05, K.china, -0.07, -0.3],
    [0.42, 1.1, 1.8, 1.6, 0.05, K.navy, 0.07, 0.3],
  ].map(([len, bend, sweep, pow, w, c, z, yaw], i) => P(sickle(i, len, bend, sweep, pow, w), c, 0, 0, z, { r: [0, yaw, 0] })));
  tail.position.set(-0.19, 0.5, 0);
  g.add(jaw, wattles, tail);

  const pose = (t, s) => {
    const c = cycle(s, 0.5, 14);
    const crow = c < 0 ? 0 : smooth((c - 4.1) / 0.35) * (1 - smooth((c - 6.9) / 0.4));
    jaw.rotation.z = -crow * (0.5 + 0.12 * Math.sin(t * 19));
    wattles.rotation.z = Math.sin(t * 2.3) * 0.1 * (1 - crow) - crow * (0.3 + 0.12 * Math.sin(t * 19));
    const lift = 0.04 + 0.03 * Math.sin(t * 1.7) + crow * (0.5 + 0.22 * Math.sin(t * 15));
    wings[0].rotation.x = lift;
    wings[1].rotation.x = -lift;
    tail.rotation.z = Math.sin(t * 1.3) * 0.03 - crow * 0.16;
    tail.rotation.x = Math.sin(t * 0.9 + 1) * 0.04;
    tail.scale.z = 1 + crow * 0.5;
  };
  pose(0, -1);
  g.userData.tick = (env, ph) => pose(env.t + (ph || 0), sinceOf(env));
  return g;
}

// ---------------------------------------------------------------- the races at Longchamp

/** `n` places evenly spaced round the ellipse a by b, from the middle of the -Z side: [x, z, yaw]. */
function around(a, b, n) {
  const M = 360;
  const at = (i) => (i / M) * TAU + Math.PI;
  const run = [0];
  for (let i = 1; i <= M; i++) run.push(run[i - 1] + Math.hypot((Math.sin(at(i)) - Math.sin(at(i - 1))) * a, (Math.cos(at(i)) - Math.cos(at(i - 1))) * b));
  const out = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const want = (k / n) * run[M];
    while (run[j + 1] < want) j++;
    const ang = at(j + (want - run[j]) / (run[j + 1] - run[j]));
    out.push([Math.sin(ang) * a, Math.cos(ang) * b, Math.atan2(Math.sin(ang) * b, Math.cos(ang) * a)]);
  }
  return out;
}

// The legs of a horse at the two moments of a gallop, and standing: shoulder or hip, knee, hoof.
const FLY = [
  [[0.046, 0.092], [0.082, 0.062], [0.112, 0.05]], [[0.046, 0.092], [0.076, 0.058], [0.104, 0.04]],
  [[-0.05, 0.094], [-0.08, 0.066], [-0.106, 0.05]], [[-0.05, 0.094], [-0.074, 0.06], [-0.098, 0.04]],
];
const TUCK = [
  [[0.046, 0.092], [0.05, 0.05], [0.028, 0.022]], [[0.046, 0.092], [0.04, 0.052], [0.016, 0.03]],
  [[-0.05, 0.094], [-0.03, 0.056], [-0.004, 0.02]], [[-0.05, 0.094], [-0.04, 0.054], [-0.018, 0.014]],
];
const STAND = [
  [[0.046, 0.092], [0.047, 0.046], [0.048, 0]], [[0.046, 0.092], [0.04, 0.046], [0.036, 0]],
  [[-0.05, 0.094], [-0.058, 0.05], [-0.05, 0]], [[-0.05, 0.094], [-0.064, 0.05], [-0.06, 0]],
];
const horseLegs = (coat, pose) => pose.flatMap((p, k) => {
  const z = (k % 2 ? -1 : 1) * 0.012;
  return [limb(p[0], p[1], 0.009, 0.007, coat, z, 3), limb(p[1], p[2], 0.007, 0.005, coat, z, 3)];
});
/** A racehorse, nose toward +X, 0.225 long: stretched out at the gallop, or with its head down to graze. */
const horseBody = (coat, mane, graze) => [
  P(G.sph(1, 7, 5), coat, 0, 0.1, 0, { s: [0.068, 0.031, 0.0225] }),
  P(G.sph(1, 6, 4), coat, 0.04, 0.103, 0, { s: [0.03, 0.031, 0.022] }),
  P(G.sph(1, 6, 4), coat, -0.04, 0.104, 0, { s: [0.032, 0.03, 0.0225] }),
  box(0.03, 0.007, 0.034, mane, -0.004, 0.131, 0),
  ...(graze ? [
    limb([0.05, 0.104], [0.094, 0.062], 0.02, 0.012, coat, 0, 4), limb([0.09, 0.068], [0.108, 0.03], 0.0125, 0.008, coat, 0, 4),
    limb([0.054, 0.122], [0.094, 0.08], 0.005, 0.004, mane, 0, 3), limb([-0.064, 0.108], [-0.078, 0.05], 0.007, 0.003, mane, 0, 3),
    ...[-1, 1].map((s) => P(G.cone(0.004, 0.014, 3), coat, 0.092, 0.082, s * 0.007)),
  ] : [
    limb([0.05, 0.108], [0.094, 0.152], 0.02, 0.012, coat, 0, 4), limb([0.088, 0.158], [0.118, 0.136], 0.0125, 0.008, coat, 0, 4),
    limb([0.044, 0.128], [0.084, 0.166], 0.005, 0.004, mane, 0, 3), limb([-0.062, 0.112], [-0.107, 0.1], 0.007, 0.003, mane, 0, 3),
    ...[-1, 1].map((s) => P(G.cone(0.004, 0.014, 3), coat, 0.089, 0.172, s * 0.007)),
  ]),
];
/** The jockey up, crouched over the withers in his colours. */
const jockeyUp = (silk, skin) => [
  box(0.026, 0.02, 0.046, K.china, -0.002, 0.138, 0),
  limb([-0.012, 0.144], [0.026, 0.174], 0.015, 0.012, silk, 0, 4),
  ...[-1, 1].map((s) => limb([0.022, 0.17], [0.05, 0.148], 0.005, 0.004, silk, s * 0.011, 3)),
  ball(0.012, skin, 0.036, 0.187, 0, null, 5, 3),
  P(G.sph(0.0135, 5, 3), silk, 0.034, 0.192, 0, { s: [1.1, 0.75, 1] }),
  box(0.012, 0.003, 0.016, silk, 0.05, 0.189, 0),
];
/** The same man on his own two feet (they are 0.029 under his middle), fists in the air. */
const jockeyDown = (silk, skin) => [
  ...[-1, 1].map((s) => limb([0, -0.029], [0, 0.002], 0.005, 0.006, K.china, s * 0.008, 3)),
  limb([0, 0], [0, 0.03], 0.012, 0.014, silk, 0, 4),
  ...[-1, 1].map((s) => limb([0, 0.026], [0.006, 0.054], 0.004, 0.004, silk, s * 0.017, 3)),
  ball(0.012, skin, 0.002, 0.043, 0, null, 5, 3),
  P(G.sph(0.0135, 5, 3), silk, 0, 0.048, 0, { s: [1.1, 0.75, 1] }),
];

/**
 * Longchamp: a sand track round a green, railed in white on both sides, with a roofed stand,
 * a winning post, and brush hurdles and flower beds on the infield. The course is as it was
 * (sand out to rx by rz, the green 0.22 inside it, the stand behind -Z), and so is the race:
 * five horses at the same angles and times as before, the sprint when the face is finished,
 * the last horse bolting round the infield, its jockey thrown to the same spot. What changed
 * so that nothing passes through anything: the horses are slimmer and run in two lanes, 0.05
 * either side of the old line, the bolter leaps the rail and whatever it meets on the green,
 * and the crowd stands 0.034 further back, behind the rail.
 */
export function racetrack({ rx = 0.86, rz = 0.62 } = {}) {
  const g = group();
  const IX = rx - 0.22;
  const IZ = rz - 0.22;
  g.add(P(G.cyl(1, 1, 0.012, 40), K.sand, 0, 0.006, 0, { s: [rx, 1, rz], noCast: true }));
  g.add(P(G.cyl(1, 1, 0.012, 40), K.leaf, 0, 0.012, 0, { s: [IX, 1, IZ], noCast: true }));
  g.add(P(G.cyl(1, 1, 0.012, 32), K.turf, 0, 0.013, 0, { s: [IX - 0.07, 1, IZ - 0.07], noCast: true }));

  // The rails: posts a stride apart and one long white rail on them, either side of the sand.
  const OUT = [rx - 0.006, rz - 0.006];
  const IN = [rx - 0.213, rz - 0.213];
  [OUT, IN].forEach(([a, b], inner) => {
    const girth = TAU * Math.sqrt((a * a + b * b) / 2);
    const posts = around(a, b, Math.min(30, Math.round(girth / 0.16)));
    posts.forEach(([x, z, yaw], k) => {
      if (k === 0) return;
      g.add(box(0.007, 0.05, 0.007, K.china, x, 0.037, z, { r: [0, yaw, 0] }));
      if (!inner && k % 5 === 0) g.add(box(0.009, 0.012, 0.009, K.red, x, 0.07, z, { r: [0, yaw, 0], noCast: true }));
    });
    g.add(P(bar(around(a, b, 40).map(([x, z]) => [x, 0.06, z]), 0.0045, { closed: true, sides: 3, seg: 40 }), K.china));
  });
  // the winning post, its red disc toward the stand, and the line across the sand
  g.add(cyl(0.006, 0.007, 0.17, 5, K.china, 0, 0.097, -OUT[1]));
  g.add(P(G.cyl(0.024, 0.024, 0.008, 10), K.red, 0, 0.19, -OUT[1], { r: [RIGHT, 0, 0] }));
  g.add(P(G.cyl(0.011, 0.011, 0.011, 8), K.china, 0, 0.19, -OUT[1], { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.009, 0.052, 0.009, K.red, 0, 0.038, -IN[1]));
  g.add(box(0.01, 0.002, 0.196, K.line, 0, 0.0125, -(rz - 0.11), FLAT));

  // The stand: two tiers under a red roof on iron columns, the smart hats at the back.
  const fans = Math.round(9 * Math.max(1, (rx / 0.86) * 0.8));
  const SW = 0.074 * fans + 0.1;
  const st = group(0, 0, -rz);
  st.add(box(SW, 0.04, 0.073, K.cream, 0, 0.02, -0.1285));
  st.add(box(SW + 0.006, 0.01, 0.006, K.china, 0, 0.036, -0.092, FLAT));
  st.add(box(SW, 0.085, 0.07, K.linen, 0, 0.0425, -0.2));
  st.add(box(SW, 0.2, 0.008, K.cream, 0, 0.185, -0.234));
  const end = plate('standEnd', [[0.092, 0], [0.238, 0], [0.238, 0.29], [0.228, 0.29], [0.228, 0.13], [0.166, 0.13], [0.166, 0.075], [0.092, 0.075]], 0.008);
  for (const s of [-1, 1]) st.add(P(end, K.china, s * (SW / 2 + 0.004), 0, 0, { r: [0, RIGHT, 0] }));
  st.add(P(plate('standRoof', [[0.238, 0.284], [0.238, 0.3], [0.06, 0.35], [0.06, 0.338]], r3(SW + 0.05)), K.red, 0, 0, 0, { r: [0, RIGHT, 0] }));
  st.add(box(SW + 0.056, 0.018, 0.006, K.china, 0, 0.343, -0.058));
  const drops = Math.round((SW + 0.05) / 0.044);
  for (let i = 0; i < drops; i++) {
    st.add(P(G.cone(0.015, 0.024, 3), i % 2 ? K.gold : K.china, ((i + 0.5) / drops - 0.5) * (SW + 0.05), 0.324, -0.058, { r: [Math.PI, 0, 0], noCast: true }));
  }
  const bays = Math.max(3, Math.round(SW / 0.2));
  for (let i = 0; i <= bays; i++) {
    const x = (i / bays - 0.5) * (SW - 0.03);
    st.add(cyl(0.005, 0.006, 0.222, 5, K.china, x, 0.196, -0.17));
    st.add(cyl(0.009, 0.009, 0.006, 5, K.gold, x, 0.252, -0.17, FLAT));
    st.add(P(bar([[x, 0.252, -0.17], [x, 0.326, -0.1]], 0.003, { sides: 3, seg: 1 }), K.china, 0, 0, 0, FLAT));
    if (i < bays) {
      const mid = x + (SW - 0.03) / bays / 2;
      st.add(box(((SW - 0.03) / bays) * 0.5, 0.075, 0.003, K.glass, mid, 0.215, -0.229, FLAT));
      st.add(box(((SW - 0.03) / bays) * 0.5 + 0.014, 0.008, 0.006, K.china, mid, 0.174, -0.228, FLAT));
    }
  }
  // the balustrade of the upper tier and its window boxes
  st.add(box(SW - 0.02, 0.022, 0.003, K.cream, 0, 0.099, -0.17, FLAT));
  st.add(box(SW - 0.02, 0.005, 0.007, K.china, 0, 0.1125, -0.17, FLAT));
  st.add(box(SW - 0.05, 0.008, 0.012, K.leafDark, 0, 0.119, -0.17, FLAT));
  const blooms = Math.round((SW - 0.06) / 0.036);
  for (let i = 0; i < blooms; i++) {
    st.add(P(G.cone(0.008, 0.012, 3), [K.red, K.pink, K.china][i % 3], ((i + 0.5) / blooms - 0.5) * (SW - 0.06), 0.127, -0.17 + (i % 2 ? 0.002 : -0.002), { r: [Math.PI, i, 0], noCast: true }));
  }
  const vips = Math.max(4, Math.round(fans * 0.6));
  const COAT = [K.navy, K.rouge, '#5a3a8a', K.green, K.blue];
  const HAT = [K.pink, K.cream, K.gold, K.china];
  for (let i = 0; i < vips; i++) {
    const x = ((i + 0.5) / vips - 0.5) * (SW - 0.08) + (dice(i + 3) - 0.5) * 0.02;
    st.add(...folk(COAT[i % 5], { head: SKIN[i % 3], hat: HAT[i % 4], x, y: 0.085, z: -0.2 + (dice(i) - 0.5) * 0.016, k: 0.62, brim: i % 2 ? 0.05 : 0.036 }));
  }
  // the clock over the middle, and pennants along the roof
  st.add(box(0.075, 0.05, 0.016, K.china, 0, 0.371, -0.07));
  st.add(P(plate('standGable', [[-0.046, 0.396], [0.046, 0.396], [0, 0.43]], 0.02), K.red, 0, 0, -0.07));
  st.add(P(G.cyl(0.017, 0.017, 0.004, 10), K.cream, 0, 0.372, -0.061, { r: [RIGHT, 0, 0], noCast: true }));
  st.add(box(0.003, 0.014, 0.002, K.night, 0, 0.378, -0.0585, FLAT));
  st.add(box(0.01, 0.003, 0.002, K.night, 0.004, 0.372, -0.0585, FLAT));
  [-1, 1].forEach((s, k) => {
    const x = s * (SW / 2 - 0.03);
    st.add(cyl(0.003, 0.003, 0.08, 4, K.china, x, 0.385, -0.07, FLAT));
    st.add(P(G.cone(0.014, 0.044, 3), k ? K.blue : K.red, x + 0.024, 0.412, -0.07, { r: [0, 0, -RIGHT], s: [1, 1, 0.3], noCast: true }));
  });
  g.add(st);

  // On the green: brush hurdles with white wings, and two round beds of flowers.
  const HURDLES = [[0, IZ - 0.08, 0], [0, -(IZ - 0.08), 0]];
  if (IX > 1) HURDLES.push([IX * 0.5, 0, 1], [-IX * 0.5, 0, 1]);
  for (const [x, z, turn] of HURDLES) {
    const h = group(x, 0.018, z);
    h.rotation.y = turn ? RIGHT : 0;
    h.add(box(0.2, 0.012, 0.03, K.china, 0, 0.006, 0));
    h.add(box(0.19, 0.034, 0.02, K.leafDark, 0, 0.029, 0));
    h.add(box(0.19, 0.006, 0.013, K.green, 0, 0.049, 0, FLAT));
    for (const s of [-1, 1]) {
      h.add(box(0.008, 0.058, 0.04, K.china, s * 0.104, 0.029, 0, { r: [0, s * 0.5, 0] }));
      h.add(box(0.009, 0.012, 0.041, K.red, s * 0.104, 0.052, 0, { r: [0, s * 0.5, 0], noCast: true }));
    }
    g.add(h);
  }
  const BEDS = [[IX - 0.17, 0], [-(IX - 0.17), 0]];
  BEDS.forEach(([x, z], k) => {
    const b = group(x, 0.018, z);
    b.add(P(turned([[0, 0], [0.066, 0], [0.066, 0.006], [0.058, 0.01], [0, 0.012]], 12), K.woodDark, 0, 0, 0, FLAT));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      b.add(P(G.cone(0.011, 0.016, 3), [K.red, K.china, k ? K.pink : K.gold][i % 3], Math.sin(a) * 0.046, 0.02, Math.cos(a) * 0.046, { r: [Math.PI, i, 0], noCast: true }));
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      b.add(P(G.cone(0.01, 0.016, 3), k ? K.gold : K.pink, Math.sin(a) * 0.024, 0.024, Math.cos(a) * 0.024, { r: [Math.PI, i, 0], noCast: true }));
    }
    b.add(P(G.cone(0.013, 0.03, 5), K.leafDark, 0, 0.025, 0));
    g.add(b);
  });

  // The field, nose toward local +X: each horse is its body, its legs at the two moments of
  // the gallop (shown turn about), and the jockey up.
  const field = live(group());
  const COATS = ['#8a5a3c', '#3d3d3d', '#c98d5a', '#6b4630', '#e7dccb'];
  const MANES = ['#3a2a24', '#1f1d28', '#6b4630', '#2f2b3d', '#9c93a8'];
  const SILKS = [K.red, K.blue, K.yellow, K.green, K.pink];
  const horses = [0, 1, 2, 3, 4].map((i) => {
    const h = group();
    const body = fuse(`longchamp|body|${i}`, () => horseBody(COATS[i], MANES[i], false));
    const fly = fuse(`longchamp|fly|${i}`, () => horseLegs(COATS[i], FLY));
    const tuck = fuse(`longchamp|tuck|${i}`, () => horseLegs(COATS[i], TUCK));
    const jockey = fuse(`longchamp|jockey|${i}`, () => jockeyUp(SILKS[i], SKIN[i % 3]));
    h.add(body, fly, tuck, jockey);
    field.add(h);
    return { h, body, fly, tuck, jockey };
  });
  // The last horse as it ends up, grazing; and its jockey once he has parted company with it.
  const grazing = fuse('longchamp|grazing', () => [...horseBody(COATS[4], MANES[4], true), ...horseLegs(COATS[4], STAND)]);
  horses[4].h.add(grazing);
  const thrown = fuse('longchamp|thrown', () => jockeyDown(K.pink, SKIN[1]));
  field.add(thrown);
  g.add(field);
  ghost(field);
  // The crowd along the rail in front of the stand, and a row up on the first tier.
  const crowd = crowdRows({ n: fans, w: 0.074 * fans, rows: 2 });
  crowd.group.position.set(0, 0, -rz - 0.046);
  g.add(crowd.group);

  const RX = rx - 0.11;
  const RZ = rz - 0.11;
  // Two lanes, so that no horse runs into the one in front where the bends bunch them up.
  const LANE = [-0.05, 0.05, -0.05, 0.05, -0.05];
  const gait = (i, flying, graze = false) => {
    const o = horses[i];
    o.body.visible = !graze;
    o.fly.visible = !graze && flying;
    o.tuck.visible = !graze && !flying;
  };
  const onTrack = (o, a, t, i) => {
    const stride = t * 13 + i * 1.7;
    const beat = Math.abs(Math.sin(stride));
    o.h.position.set(Math.sin(a) * (RX + LANE[i]), 0.012 + beat * 0.022, Math.cos(a) * (RZ + LANE[i]));
    o.h.rotation.set(0, Math.atan2(Math.sin(a) * (RZ + LANE[i]), Math.cos(a) * (RX + LANE[i])), Math.sin(stride * 2) * 0.09);
    gait(i, beat > 0.55);
  };
  // The field keeps the same distance apart on any size of course.
  const APART = 0.25 / ((RX + RZ) / 2);
  // When the face is finished the field sprints for a few seconds: this is the ground gained.
  const SPRINT = 4;
  const gain = (s) => (s <= 0 ? 0 : s >= SPRINT ? 1.8 : 0.9 * (s - (s * s) / (2 * SPRINT)));
  // And the last horse bolts: off the track and round the infield in a tightening spiral, `u`
  // seconds after leaving it at the angle a0. It throws its jockey on the way and ends up grazing.
  const BOLT = 0.9;
  const THROW = 1.5;
  const STOP = 3.6;
  const spot = new THREE.Vector3();
  const stray = (u, a0, out) => {
    const v = Math.min(u, STOP);
    const k = smooth(v / STOP);
    const r = 1 - 0.86 * k;
    const a = a0 + 1.3 * v + 0.33 * v * v;
    return out.set(Math.sin(a) * (RX * r + LANE[4] * (1 - k)), 0.012, Math.cos(a) * (RZ * r + LANE[4] * (1 - k)));
  };
  // How high it must be off the ground at a place: over the inner rail, the hurdles, the beds.
  const inside = (x, z) => (x * x) / (IN[0] * IN[0]) + (z * z) / (IN[1] * IN[1]) < 1;
  const leap = (x, z) => {
    const f = Math.abs((x * x) / (IN[0] * IN[0]) + (z * z) / (IN[1] * IN[1]) - 1);
    const d = f / (2 * Math.hypot(x / (IN[0] * IN[0]), z / (IN[1] * IN[1])) + 1e-9);
    let up = 0.062 * (1 - smooth((d - 0.036) / 0.017));
    for (const [hx, hz, turn] of HURDLES) {
      const along = Math.max(0, Math.abs(turn ? z - hz : x - hx) - 0.1);
      const across = Math.abs(turn ? x - hx : z - hz);
      up = Math.max(up, 0.075 * (1 - smooth((Math.hypot(along, across) - 0.06) / 0.14)));
    }
    for (const [bx, bz] of BEDS) up = Math.max(up, 0.06 * (1 - smooth((Math.hypot(x - bx, z - bz) - 0.105) / 0.12)));
    return up;
  };
  const landing = new THREE.Vector3(-0.24, 0.047, 0.14);
  const run = (t, s) => {
    const lead = t * 0.6 + gain(s);
    horses.forEach((o, i) => {
      if (i === 4 && s > BOLT) return;
      onTrack(o, lead - i * APART, t, i);
    });
    const { h, jockey } = horses[4];
    jockey.visible = s <= BOLT + THROW;
    thrown.visible = !jockey.visible;
    grazing.visible = s - BOLT >= STOP;
    if (s <= BOLT) return;
    // Where it left the track is worked out afresh each time from when the face was finished.
    const u = s - BOLT;
    const a0 = (t - u) * 0.6 + gain(BOLT) - 4 * APART;
    stray(u, a0, h.position);
    stray(u + 0.03, a0, spot);
    const ground = inside(h.position.x, h.position.z) ? 0.019 : 0.012;
    if (u < STOP) {
      const beat = Math.abs(Math.sin(u * 15));
      h.rotation.set(0, Math.atan2(h.position.z - spot.z, spot.x - h.position.x), Math.sin(u * 15) * 0.28);
      h.position.y = ground + leap(h.position.x, h.position.z) + beat * 0.03;
      gait(4, beat > 0.55);
    } else {
      // Grazing: nose down, a nod now and then.
      stray(STOP - 0.03, a0, spot);
      h.rotation.set(0, Math.atan2(spot.z - h.position.z, h.position.x - spot.x), Math.sin(t * 2.3) * 0.03);
      h.position.y = ground;
      gait(4, false, true);
    }
    if (!thrown.visible) return;
    const k = clamp01((u - THROW) / 0.9);
    stray(THROW, a0, spot);
    thrown.position.lerpVectors(spot, landing, k);
    thrown.position.y += 0.15 * (1 - k) + Math.sin(k * Math.PI) * 0.5;
    thrown.rotation.set(0, 0, k < 1 ? k * TAU * 2 : 0);
    // On his feet again and hopping mad, then just waving for his horse.
    if (k >= 1) thrown.position.y += Math.abs(Math.sin(t * (u < 9 ? 9 : 4))) * (u < 9 ? 0.045 : 0.02);
  };
  run(0.6, -1);
  g.userData.tick = (env, ph) => {
    run(env.t + (ph || 0) / 0.6, sinceOf(env));
    crowd.tick(env, ph);
  };
  return g;
}
