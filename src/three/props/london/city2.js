// London: city2 (kinds prefixed cx). The City's faces B (Bank & Leadenhall Market), F (The Shard &
// Borough Market) and D (The Pub, a still life). Props are built the way docs/modelling.md says;
// see docs/london.md for the plan.
//
// Conventions: a prop stands on y = 0 with its front to +z. A scene (cx…Scene) is placed at its
// face's centre with reach 1 and is written in the face's own coordinates: it knows where the
// face's other props stand from the constants below, which tools/city/london_faces/cx.py uses too.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, archWall, pierced, turned, squareDome, bar, ridgeRoof, column, openings, polySlab } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, STILL, along, pathLength, span,
  flight, perched, burst, burstPose, dogParts, lerp, cycle, trot,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y, z, o);
/** A cylinder standing on y. */
const post = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
const cone = (r, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cone(mm(r), mm(h), seg), c, x, y, z, o);

function rng(seed) {
  let a = (Math.imul((seed | 0) + 41, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
/** A square bar `t` thick from a to b ([x, y, z] each). */
function beam(a, b, t, color, o = FLAT) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(mm(t), mm(length), mm(t)), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A frame on side k of a block about (cx, cz): k quarter turns from +z (1 is +x), its origin `half` out. */
function side(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

/** A wall front with real openings `t` thick ending at z = 0 of its frame, and the dark behind them. */
function front(w, h, holes, color, { t = 0.008, dark = K.window, crown = null, y = 0 } = {}) {
  return [
    P(pierced(mm(w), mm(h), t, holes, crown), color, 0, y, -t),
    box(w - 0.006, h - 0.006, 0.003, dark, 0, y + h / 2, -t - 0.002, FLAT),
  ];
}

/** Holes for `n` bays `pitch` apart about x = 0: `make(x, i)` gives the holes of one bay. */
const bays = (n, pitch, make) => Array.from({ length: n }, (_, i) => make(mm((i - (n - 1) / 2) * pitch), i)).flat();

/** A pediment: a low triangle `w` wide and `rise` high, `depth` thick toward +z from z = 0. */
const pediment = (w, rise, depth) => pierced(mm(w), 0.004, mm(depth), [], [[0, mm(rise)]]);

/** The City's colours. */
const K = {
  stone: '#f6ecd6', stoneShade: '#e3d4b4', stoneDark: '#c6b28c', portland: '#fbf3e2',
  slate: '#6c7890', slateDark: '#525d75', lead: '#8a93a6', copper: '#6fbf9f', copperDark: '#4f9a84',
  window: '#3d5577', night: '#2c2a3a', iron: '#2f2d38', white: '#fffaf0', cream: '#fff3dc',
  red: '#d9262c', redDark: '#a91c24', navy: '#1f3f7a', blue: '#2f6fd0', gold: '#ffc93c',
  maroon: '#8f2437', maroonDark: '#6c1a2a', green: '#2f7d5c', greenDark: '#1f5c43', greenLight: '#58b083',
  glass: '#a9dcec', glassDeep: '#6fb7d6', glassDark: '#3f7fa8', steel: '#dfe6ee', steelDark: '#9aa7bd',
  brick: '#b3573f', brickDark: '#8d3f2f', stock: '#d7aa72', stockDark: '#b48555',
  wood: '#c9925e', woodDark: '#8e5a36', mahogany: '#7a3b26', mahoganyDark: '#5a2a1c',
  yellow: '#ffcb47', pink: '#ff8fb0', teal: '#2fb8a8', orange: '#f08a3c', violet: '#8f6fd0', leaf: '#3fb85a', leafDark: '#2a9a4c',
  pigeon: '#8d93a8', pigeonDark: '#5f6a8a', paper: '#fffdf4', pinstripe: '#2b3148', skin: SKIN[0],
};
const COATS = ['#2b3148', '#3a3f55', '#5a4a3a', '#1f3f7a', '#4a4f63', '#6b2d3a'];
const BRIGHT = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c'];
const gold = () => glow(K.gold, '#ffab00', 0.45);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const glassMat = () => mat('#bfe6f2', { transparent: true, opacity: 0.38, depthWrite: false });
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.72, depthWrite: false });

/** A Union Flag about `w` wide on its hoist at the origin, flying toward +x: a moving part. */
function unionFlag(w) {
  const h = mm(w * 0.55);
  const f = live(group());
  f.add(box(w, h, 0.004, K.navy, w / 2, 0, 0, FLAT));
  const d = Math.hypot(w, h);
  const a = Math.atan2(h, w);
  for (const s of [-1, 1]) {
    f.add(box(d, h * 0.2, 0.005, K.white, w / 2, 0, 0, { r: [0, 0, s * a], noCast: true }));
    f.add(box(d, h * 0.07, 0.006, K.red, w / 2, 0, 0, { r: [0, 0, s * a], noCast: true }));
  }
  f.add(box(w, h * 0.3, 0.007, K.white, w / 2, 0, 0, FLAT), box(w * 0.18, h, 0.007, K.white, w / 2, 0, 0, FLAT));
  f.add(box(w, h * 0.17, 0.008, K.red, w / 2, 0, 0, FLAT), box(w * 0.1, h, 0.008, K.red, w / 2, 0, 0, FLAT));
  return f;
}

// ================================================================ B: Bank & Leadenhall Market

/**
 * The Bank of England and the Royal Exchange, as one block west of Bishopsgate. The Bank is the
 * famous wall without a window: blind arches between paired columns, a balustrade, the rounded
 * Tivoli Corner with its little temple and gilt figure, and the taller bank that rose behind it
 * with its loggia and flag. In front of it, the Royal Exchange: eight columns and a pediment full
 * of figures on a stepped podium, and the campanile behind with the gilt grasshopper turning in
 * the wind. About 0.9 x 0.9; front to +z, its east end (x 0.42) at the road.
 */
export function cxBank() {
  const g = group();
  const S = K.portland;
  const SH = K.stoneShade;
  const SD = K.stoneDark;
  const add = (...m) => g.add(...m);

  // ---------------- the Bank: the windowless curtain wall
  const X0 = -0.46;
  const X1 = 0.42;
  const Z0 = -0.44;
  const Z1 = -0.06;
  const R = 0.1; // the Tivoli Corner's radius
  const WH = 0.16;
  const BASE = 0.02;
  add(blk(X1 - X0 + 0.024, BASE, Z1 - Z0 + 0.024, SD, (X0 + X1) / 2, 0, (Z0 + Z1) / 2));
  add(blk(X1 - X0 - R, WH, Z1 - Z0, SH, (X0 + R + X1) / 2, BASE, (Z0 + Z1) / 2));
  add(blk(R, WH, Z1 - Z0 - R, SH, X0 + R / 2, BASE, (Z0 + Z1 - R) / 2));
  // Blind arches, each between two columns: the front (up to the Exchange) and the west side.
  const blind = (w, n) => bays(n, mm(w / n), (x) => [[x, 0.034, 0.03, 0.05, 1]]);
  const runs = [
    [0, (X0 + R + 0.03) / 2, Z1, 0.03 - (X0 + R), 6],
    [3, X0, (Z0 + Z1 - R) / 2, Z1 - Z0 - R, 5],
  ];
  for (const [k, cx, cz, w, n] of runs) {
    const s = side(cx, cz, 0, k, BASE);
    s.add(P(pierced(mm(w), mm(WH - 0.012), 0.008, blind(w, n)), S, 0, 0, 0));
    for (let i = 0; i <= n; i++) {
      const x = mm(-w / 2 + (i * w) / n);
      s.add(column(0.11, 0.0075, S, { x, y: 0.012, z: 0.011, seg: 6 }));
    }
    s.add(box(w, 0.012, 0.024, S, 0, 0.006, 0.01));
    s.add(box(w + 0.01, 0.01, 0.028, SH, 0, WH - 0.016, 0.012));
    g.add(s);
  }
  // The cornice and the balustrade along the top of the wall.
  add(blk(X1 - X0 + 0.02, 0.012, Z1 - Z0 + 0.02, S, (X0 + X1) / 2, BASE + WH - 0.004, (Z0 + Z1) / 2));
  const balusters = (w, n) => Array.from({ length: n }, (_, i) => mm(-w / 2 + ((i + 0.5) * w) / n));
  for (const [k, cx, cz, w] of [[0, (X0 + R + X1) / 2, Z1 + 0.004, X1 - X0 - R], [3, X0 - 0.004, (Z0 + Z1 - R) / 2, Z1 - Z0 - R]]) {
    const s = side(cx, cz, 0, k, BASE + WH + 0.008);
    s.add(box(w, 0.006, 0.014, S, 0, 0.026, 0));
    for (const x of balusters(w, Math.round(w / 0.022))) s.add(blk(0.006, 0.022, 0.006, S, x, 0, 0, FLAT));
    g.add(s);
  }

  // The Tivoli Corner: the wall turns round a quarter circle on columns, with a little temple above.
  const TX = X0 + R;
  const TZ = Z1 - R;
  add(P(G.cyl(R, R, WH, 10, RIGHT), SH, TX, BASE + WH / 2, TZ, { r: [0, -RIGHT, 0] }));
  add(P(G.cyl(R + 0.012, R + 0.012, 0.012, 10, RIGHT), S, TX, BASE + WH + 0.002, TZ, { r: [0, -RIGHT, 0] }));
  for (let i = 0; i < 4; i++) {
    const a = -RIGHT + ((i + 0.5) / 4) * RIGHT;
    add(column(0.13, 0.009, S, { x: TX + Math.sin(a) * (R + 0.012), y: BASE, z: TZ + Math.cos(a) * (R + 0.012), seg: 6 }));
  }
  // The temple on the corner: a drum of columns, a dome, and the gilt figure dancing on top.
  const ty = BASE + WH + 0.008;
  add(post(0.05, 0.054, 0.014, 10, SH, TX - 0.025, ty, TZ + 0.025));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    add(post(0.005, 0.005, 0.06, 4, S, TX - 0.025 + Math.sin(a) * 0.042, ty + 0.014, TZ + 0.025 + Math.cos(a) * 0.042, FLAT));
  }
  add(post(0.034, 0.034, 0.06, 8, K.window, TX - 0.025, ty + 0.014, TZ + 0.025, FLAT));
  add(post(0.052, 0.05, 0.012, 10, S, TX - 0.025, ty + 0.074, TZ + 0.025));
  add(P(turned([[0, 0], [0.046, 0], [0.042, 0.016], [0.03, 0.032], [0.012, 0.04], [0, 0.042]], 10), K.copper, TX - 0.025, ty + 0.086, TZ + 0.025));
  const ariel = group(TX - 0.025, ty + 0.128, TZ + 0.025);
  ariel.add(post(0.004, 0.007, 0.03, 5, gold(), 0, 0, 0, FLAT), ball(0.006, gold(), 0, 0.036, 0, FLAT));
  ariel.add(beam([0, 0.026, 0], [0.016, 0.05, 0.004], 0.0035, gold()), beam([0, 0.024, 0], [-0.014, 0.012, 0.006], 0.0035, gold()));
  ariel.add(beam([0, 0.004, 0], [0.012, -0.008, 0], 0.004, gold()));
  add(ariel);

  // ---------------- the bank behind the wall: taller, set back, a loggia, a flag
  const UX = -0.04;
  const UW = 0.66;
  const UZ0 = -0.4;
  const UZ1 = -0.14;
  const UY = BASE + WH;
  const UH = 0.24;
  add(blk(UW - 0.02, UH, UZ1 - UZ0 - 0.02, SH, UX, UY, (UZ0 + UZ1) / 2));
  {
    const s = side(UX, UZ1, 0, 0, UY);
    const holes = openings(UW, 9, 3, { y: 0.03, pitch: 0.062, wide: 0.026, tall: 0.036, kinds: [0, 0, 1], margin: 0.04,
      skip: (c, r) => r === 2 && c >= 3 && c <= 5 });
    holes.push([0, 0.154, 0.15, 0.058, 0]);
    s.add(...front(UW, UH, holes, S));
    // the loggia: six columns across the opening at the top
    for (let i = 0; i < 6; i++) s.add(post(0.005, 0.006, 0.058, 5, S, mm(-0.0625 + i * 0.025), 0.154, -0.004, FLAT));
    s.add(box(UW, 0.008, 0.012, S, 0, 0.022, 0.002), box(UW, 0.006, 0.01, S, 0, 0.144, 0.002));
    g.add(s);
    for (const k of [1, 3]) {
      const e = side(UX, (UZ0 + UZ1) / 2, UW / 2, k, UY);
      e.add(...front(UZ1 - UZ0, UH, openings(UZ1 - UZ0, 3, 3, { y: 0.03, pitch: 0.062, wide: 0.026, tall: 0.036, kinds: [0, 0, 1], margin: 0.04 }), S));
      g.add(e);
    }
  }
  add(blk(UW + 0.024, 0.014, UZ1 - UZ0 + 0.024, S, UX, UY + UH, (UZ0 + UZ1) / 2));
  add(P(frustum(UW - 0.02, UZ1 - UZ0 - 0.02, UW - 0.14, 0.03, 0.06), K.slate, UX, UY + UH + 0.014, (UZ0 + UZ1) / 2));
  add(post(0.003, 0.003, 0.17, 4, K.iron, UX + 0.24, UY + UH + 0.014, (UZ0 + UZ1) / 2, FLAT));
  const flag = unionFlag(0.08);
  flag.position.set(UX + 0.24, UY + UH + 0.16, (UZ0 + UZ1) / 2);
  add(flag);

  // ---------------- the Royal Exchange
  const EX = 0.215;
  const EW = 0.36;
  const EZ0 = -0.06;
  const EZ1 = 0.33;
  const EB = 0.03; // the podium
  const EH = 0.2;
  const ez = (EZ0 + EZ1) / 2;
  add(blk(EW + 0.02, EB, EZ1 - EZ0 + 0.01, SD, EX, 0, ez));
  add(blk(EW - 0.016, EH, EZ1 - EZ0, SH, EX, EB, ez));
  for (const k of [1, 3]) {
    const s = side(EX, ez, EW / 2, k, EB);
    s.add(...front(EZ1 - EZ0, EH, [
      ...bays(5, 0.072, (x) => [[x, 0.03, 0.028, 0.04, 1]]),
      ...bays(5, 0.072, (x) => [[x, 0.124, 0.026, 0.026, 0]]),
    ], S));
    s.add(box(EZ1 - EZ0, 0.008, 0.01, S, 0, 0.1, 0.002));
    for (let i = 0; i < 6; i++) s.add(box(0.012, EH, 0.008, S, mm(-0.18 + i * 0.072), EH / 2, 0.003));
    g.add(s);
  }
  add(blk(EW + 0.024, 0.016, EZ1 - EZ0 + 0.024, S, EX, EB + EH, ez));
  add(P(ridgeRoof(EW - 0.03, EZ1 - EZ0 - 0.03, 0.06, 0.02), K.lead, EX, EB + EH + 0.016, ez - 0.01));
  // The portico: steps, eight columns, the entablature with its blank frieze, the pediment.
  const PZ = EZ1 + 0.075;
  const PW = 0.36;
  for (let i = 0; i < 3; i++) add(blk(PW + 0.06 - i * 0.02, 0.01, 0.12 - i * 0.02, i ? S : SH, EX, i * 0.01, EZ1 + 0.06 - i * 0.01));
  for (let i = 0; i < 8; i++) add(column(0.21, 0.0115, S, { x: EX + mm(-0.161 + i * 0.046), y: EB, z: PZ, seg: 8 }));
  // Bronze doors at the back of the portico, a lamp on either side of the steps.
  for (const x of [-0.092, 0, 0.092]) {
    add(blk(0.036, 0.09, 0.004, K.copperDark, EX + x, EB, EZ1 + 0.002, FLAT));
    add(P(pierced(0.05, 0.11, 0.006, [[0, 0, 0.036, 0.075, 1]]), S, EX + x, EB, EZ1));
  }
  for (const sx of [-1, 1]) {
    const lx = EX + sx * 0.2;
    add(post(0.004, 0.006, 0.09, 5, K.iron, lx, 0, EZ1 + 0.13, FLAT));
    add(P(G.cyl(0.012, 0.008, 0.022, 6), lit(), lx, 0.1, EZ1 + 0.13, FLAT));
    add(cone(0.014, 0.012, 6, K.iron, lx, 0.117, EZ1 + 0.13, FLAT));
  }
  add(blk(PW + 0.012, 0.022, 0.13, S, EX, EB + 0.21, EZ1 + 0.055));
  add(blk(PW + 0.004, 0.012, 0.004, SH, EX, EB + 0.214, PZ + 0.065, FLAT));
  add(blk(PW + 0.026, 0.01, 0.14, S, EX, EB + 0.232, EZ1 + 0.055));
  add(P(pediment(PW + 0.026, 0.085, 0.14), S, EX, EB + 0.242, EZ1 - 0.015));
  add(P(pediment(PW - 0.03, 0.065, 0.004), SH, EX, EB + 0.246, PZ + 0.056));
  // The figures in the pediment: Commerce in the middle, merchants either side, smaller toward the corners.
  for (let i = -4; i <= 4; i++) {
    const h = mm(0.056 - Math.abs(i) * 0.011);
    if (h < 0.014) continue;
    add(blk(0.014, h, 0.01, S, EX + i * 0.032, EB + 0.248, PZ + 0.062, FLAT));
    add(ball(0.007, S, EX + i * 0.032, EB + 0.252 + h, PZ + 0.062, FLAT));
  }
  // The campanile behind, with the grasshopper.
  const CZ = EZ0 + 0.06;
  const CB = EB + EH + 0.016;
  add(blk(0.084, 0.2, 0.084, SH, EX, CB, CZ));
  for (let k = 0; k < 4; k++) {
    const s = side(EX, CZ, 0.05, k, CB);
    s.add(...front(0.1, 0.2, [[0, 0.03, 0.032, 0.05, 1], [0, 0.13, 0.026, 0, 2]], S));
    g.add(s);
  }
  add(blk(0.116, 0.012, 0.116, S, EX, CB + 0.2, CZ));
  add(post(0.044, 0.048, 0.07, 8, SH, EX, CB + 0.212, CZ));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    add(post(0.005, 0.005, 0.07, 4, S, EX + Math.sin(a) * 0.05, CB + 0.212, CZ + Math.cos(a) * 0.05, FLAT));
  }
  add(post(0.056, 0.056, 0.01, 8, S, EX, CB + 0.282, CZ));
  add(P(turned([[0, 0], [0.05, 0], [0.046, 0.02], [0.032, 0.042], [0.012, 0.056], [0.008, 0.07], [0.012, 0.074], [0, 0.08]], 8), K.copper, EX, CB + 0.292, CZ));
  add(post(0.0025, 0.0025, 0.05, 4, gold(), EX, CB + 0.37, CZ, FLAT));
  const hopper = live(group(EX, CB + 0.425, CZ));
  hopper.add(P(G.sph(1, 6, 4), gold(), 0, 0, 0, { s: [0.03, 0.008, 0.009], noCast: true }));
  hopper.add(ball(0.007, gold(), 0.03, 0.002, 0, FLAT));
  for (const sz of [-1, 1]) {
    hopper.add(beam([0.0, 0.0, sz * 0.006], [-0.016, 0.02, sz * 0.014], 0.003, gold()));
    hopper.add(beam([-0.016, 0.02, sz * 0.014], [-0.03, -0.01, sz * 0.012], 0.003, gold()));
    hopper.add(box(0.03, 0.002, 0.008, gold(), -0.006, 0.008, sz * 0.006, { r: [sz * 0.3, 0, 0.1], noCast: true }));
  }
  add(hopper);

  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    flag.rotation.y = Math.sin(t * 2.3) * 0.25;
    flag.scale.x = 0.9 + Math.sin(t * 3.1) * 0.08;
    hopper.rotation.y = Math.sin(t * 0.31) * 1.6 + Math.sin(t * 1.7) * 0.15;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** Where Leadenhall Market stands on face B, and its streets (the lunch-hour scene walks them). */
const LEADENHALL ={ x: 0.52, z: 0.22, street: 0.07, arm: 0.4, north: -0.36 };

/**
 * A range of Victorian shops along X, its front at z = 0 toward +z and 0.1 deep: maroon
 * shopfronts with lit windows and a green fascia, a cream upper floor of arched windows, a
 * cornice and a slate roof. Bays differ by seed.
 */
function shopRange(len, seed, outside = true) {
  const g = group();
  const Q = rng(seed);
  const D = 0.1;
  const n = Math.max(2, Math.round(len / 0.064));
  const bay = len / n;
  g.add(blk(len, 0.2, D - 0.03, K.stone, 0, 0, -D / 2));
  const low = [];
  const high = [];
  for (let i = 0; i < n; i++) {
    const x = mm(-len / 2 + (i + 0.5) * bay);
    const door = Q() < 0.5 ? -1 : 1;
    low.push([mm(x - door * bay * 0.12), 0.022, mm(bay * 0.5), 0.056, 0]);
    low.push([mm(x + door * bay * 0.32), 0, 0.016, 0.07, 0]);
    high.push([x, 0.02, mm(bay * 0.36), 0.04, 1]);
  }
  g.add(P(pierced(mm(len), 0.1, 0.006, low), K.maroon, 0, 0, -0.006));
  g.add(box(len - 0.004, 0.096, 0.003, lit(), 0, 0.048, -0.009, FLAT));
  g.add(P(pierced(mm(len), 0.1, 0.006, high), K.cream, 0, 0.1, -0.006));
  g.add(box(len - 0.004, 0.096, 0.003, K.window, 0, 0.148, -0.009, FLAT));
  // Fascia with its gilt line, the end pilasters, the cornice.
  g.add(box(len, 0.016, 0.01, K.greenDark, 0, 0.1, 0.002), box(len, 0.003, 0.002, K.gold, 0, 0.1, 0.0075, FLAT));
  for (let i = 0; i <= n; i += n) g.add(box(0.01, 0.2, 0.01, K.maroonDark, mm(-len / 2 + i * bay), 0.1, 0.001));
  g.add(box(len + 0.006, 0.01, 0.016, K.stoneShade, 0, 0.2, -0.002));
  // The back, which faces the City: plainer, brick-banded, two rows of sash windows.
  if (outside) {
    const back = group(0, 0, -D);
    back.rotation.y = Math.PI;
    back.add(...front(len, 0.19, openings(len, n, 2, { y: 0.04, pitch: 0.08, wide: 0.022, tall: 0.04, kinds: [0], margin: bay / 2 - 0.011 }), K.cream));
    back.add(box(len, 0.01, 0.006, K.stoneShade, 0, 0.03, 0.002, FLAT), box(len, 0.01, 0.006, K.stoneShade, 0, 0.11, 0.002, FLAT));
    g.add(back);
  }
  g.add(P(ridgeRoof(D, mm(len), 0.045), K.slate, 0, 0.205, -D / 2, { r: [0, RIGHT, 0] }));
  for (let i = 0; i < n; i += 2) {
    const x = mm(-len / 2 + (i + 0.5) * bay);
    const c = pick(Q, BRIGHT);
    // Goods in the window, and a hanging sign on its bracket over the heads: a plain board.
    g.add(blk(0.02, 0.012, 0.004, c, x - 0.006, 0.024, -0.008, FLAT));
    g.add(box(0.003, 0.003, 0.03, K.iron, x + 0.012, 0.185, 0.015, FLAT));
    g.add(box(0.003, 0.022, 0.018, c, x + 0.012, 0.17, 0.024, FLAT));
  }
  return g;
}

/**
 * The glass roof over a market street along X, `len` long and `w` wide (the street's centre on
 * z = 0): iron columns at the shopfronts, a round-arched truss across every bay, glass you can see
 * through, and a ridge with its finials.
 */
function arcadeRoof(len, w, { pitch = 0.13, spring = 0.24, rise = 0.07 } = {}) {
  const g = group();
  const n = Math.max(1, Math.round(len / pitch));
  const step = len / n;
  const hw = w / 2;
  const ridge = spring + hw * 0.55 + rise;
  for (let i = 0; i <= n; i++) {
    const x = mm(-len / 2 + i * step);
    for (const sz of [-1, 1]) {
      g.add(post(0.0045, 0.0055, spring, 4, K.green, x, 0, sz * hw, FLAT));
      g.add(blk(0.012, 0.008, 0.012, K.cream, x, spring - 0.012, sz * hw, FLAT));
    }
    const arc = [];
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI - (k / 8) * Math.PI;
      arc.push([x, mm(spring + Math.sin(a) * hw * 0.55), mm(Math.cos(a) * hw)]);
    }
    g.add(P(bar(arc, 0.0035, { sides: 3, seg: 8 }), K.green, 0, 0, 0, FLAT));
    g.add(beam([x, ridge, 0], [x, spring + hw * 0.55, 0], 0.004, K.cream));
    for (const sz of [-1, 1]) g.add(beam([x, spring, sz * hw], [x, ridge, 0], 0.005, K.maroon));
  }
  for (const sz of [-1, 1]) {
    g.add(box(len, 0.008, 0.008, K.maroon, 0, spring, sz * hw, FLAT));
    const slope = Math.atan2(ridge - spring, hw);
    const leng = Math.hypot(ridge - spring, hw);
    g.add(box(len, 0.003, mm(leng), glassMat(), 0, (ridge + spring) / 2, (sz * hw) / 2, { r: [sz * slope, 0, 0], noCast: true }));
  }
  g.add(box(len, 0.008, 0.01, K.green, 0, ridge + 0.003, 0, FLAT));
  for (let i = 0; i <= n; i++) g.add(cone(0.006, 0.02, 4, K.gold, mm(-len / 2 + i * step), ridge + 0.016, 0, FLAT));
  return g;
}

/** An entrance gable for the end of a market street, its face at z = 0 toward +z: a tall arch under a pediment. */
function marketGable(w, h, tall) {
  const g = group();
  const arch = mm(Math.min(0.13, w * 0.42));
  g.add(P(pierced(mm(w), mm(h), 0.03, [[0, 0, arch, mm(tall), 1]], [[0, mm(h + 0.07)]]), K.cream, 0, 0, -0.03));
  // Maroon pilasters with gold caps and finials, a cornice under the gable, a gilt roundel in it.
  for (const sx of [-1, 1]) {
    g.add(box(0.026, h, 0.012, K.maroon, sx * (w / 2 - 0.013), h / 2, 0.004));
    g.add(blk(0.03, 0.012, 0.016, K.gold, sx * (w / 2 - 0.013), h - 0.016, 0.004, FLAT));
    g.add(blk(0.014, 0.05, 0.014, K.cream, sx * (w / 2 - 0.013), h, -0.01));
    g.add(ball(0.012, K.gold, sx * (w / 2 - 0.013), h + 0.06, -0.01, FLAT));
  }
  g.add(box(w + 0.02, 0.012, 0.024, K.stoneShade, 0, h, -0.004));
  g.add(P(G.cyl(0.026, 0.026, 0.008, 10), K.maroon, 0, h + 0.03, 0.002, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.cyl(0.016, 0.016, 0.01, 10), gold(), 0, h + 0.03, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.tor(arch / 2 + 0.006, 0.005, 4, 10, Math.PI), K.maroon, 0, tall, 0.002, FLAT));
  return g;
}

/**
 * Leadenhall Market: two covered streets crossing, Victorian shops down both sides of each, the
 * iron and glass roofs with a dome over the crossing, and a tall gabled entrance at the end of
 * every street. The roofs are glass: you see down into the market. About 0.8 x 0.8.
 */
export function cxLeadenhall() {
  const g = group();
  const { street: W, arm: A, north: N } = LEADENHALL;
  const D = 0.1;
  const add = (...m) => g.add(...m);
  // The street floor: setts of a warm grey with a lighter middle.
  add(blk(2 * A, 0.006, 2 * W, '#d8c9ae', 0, 0, 0, FLAT), blk(2 * W, 0.006, A - N, '#d8c9ae', 0, 0, (A + N) / 2, FLAT));
  add(blk(2 * A, 0.007, 0.03, '#ece0c7', 0, 0, 0, FLAT), blk(0.03, 0.007, A - N, '#ece0c7', 0, 0, (A + N) / 2, FLAT));
  const L1 = A - W;
  const place = (o, x, z, ry) => {
    o.position.set(x, 0, z);
    o.rotation.y = ry;
    add(o);
  };
  // The shops: four ranges along the main street, four on the arms of the cross street.
  place(shopRange(L1, 1), -(W + L1 / 2), -W, 0);
  place(shopRange(L1, 2), W + L1 / 2, -W, 0);
  place(shopRange(L1, 3), -(W + L1 / 2), W, Math.PI);
  place(shopRange(L1, 4), W + L1 / 2, W, Math.PI);
  const LN = -N - W - D;
  const LS = A - W - D;
  place(shopRange(LN, 5), -W, N + LN / 2, RIGHT);
  place(shopRange(LN, 6), W, N + LN / 2, -RIGHT);
  place(shopRange(LS, 7), -W, A - LS / 2, RIGHT);
  place(shopRange(LS, 8), W, A - LS / 2, -RIGHT);
  // The roofs over the four arms, and the dome over the crossing.
  const roofs = [[-(W + L1 / 2), 0, 0, L1], [W + L1 / 2, 0, 0, L1], [0, (N - W) / 2, RIGHT, -N - W], [0, (A + W) / 2, RIGHT, A - W]];
  for (const [x, z, ry, len] of roofs) place(arcadeRoof(len, 2 * W), x, z, ry);
  const SP = 0.24;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(post(0.006, 0.007, SP + 0.06, 6, K.green, sx * W, 0, sz * W, FLAT));
  add(P(G.cyl(W * 1.2, W * 1.2, 0.012, 8), K.maroon, 0, SP + 0.06, 0, { r: [0, Math.PI / 8, 0] }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    add(post(0.004, 0.004, 0.05, 4, K.cream, Math.sin(a) * W * 1.12, SP + 0.066, Math.cos(a) * W * 1.12, FLAT));
  }
  add(P(G.cyl(W * 1.1, W * 1.1, 0.048, 8), glassMat(), 0, SP + 0.09, 0, { r: [0, Math.PI / 8, 0], noCast: true }));
  add(P(G.cyl(W * 1.24, W * 1.24, 0.01, 8), K.green, 0, SP + 0.118, 0, { r: [0, Math.PI / 8, 0] }));
  const DY = SP + 0.123;
  const dome = [[W * 1.16, 0], [W * 1.08, 0.04], [W * 0.84, 0.08], [W * 0.46, 0.11], [0.0, 0.12]].map(([r, y]) => [mm(r), mm(y)]);
  add(P(turned(dome, 8, TAU, Math.PI / 8), glassMat(), 0, DY, 0, FLAT));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    add(P(bar(dome.map(([r, y]) => [mm(Math.sin(a) * (r + 0.002)), y, mm(Math.cos(a) * (r + 0.002))]), 0.0035, { sides: 3, seg: 6 }), K.green, 0, DY, 0, FLAT));
  }
  add(post(0.016, 0.02, 0.03, 8, K.maroon, 0, DY + 0.115, 0));
  add(P(G.cone(0.02, 0.05, 8), K.green, 0, DY + 0.17, 0));
  add(post(0.002, 0.002, 0.04, 4, gold(), 0, DY + 0.19, 0, FLAT), ball(0.008, gold(), 0, DY + 0.235, 0, FLAT));
  // A lamp hanging in the crossing.
  add(beam([0, DY, 0], [0, SP - 0.03, 0], 0.003, K.iron));
  add(P(G.cyl(0.012, 0.016, 0.024, 6), lit(), 0, SP - 0.045, 0, FLAT), cone(0.02, 0.014, 6, K.green, 0, SP - 0.027, 0, FLAT));
  // The entrance gables at the four ends.
  const GW = 2 * W + 2 * D + 0.01;
  const gable = (x, z, ry, h) => place(marketGable(GW, h, 0.17), x, z, ry);
  gable(-A, 0, -RIGHT, 0.32);
  gable(A, 0, RIGHT, 0.3);
  gable(0, A, 0, 0.34);
  gable(0, N, Math.PI, 0.3);
  return g;
}

// ---------------------------------------------------------------- the towers

function solid(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * The skin through a stack of rings (each n points [x, y, z], counter-clockwise from above);
 * `pick(i, j)` keeps only some facets, so that one skin can be dealt out over two colours.
 */
function skin(key, rings, pick = null, caps = true) {
  return geo(`cxSkin|${key}`, () => {
    const out = [];
    const tri = (a, b, c) => out.push(...a, ...b, ...c);
    const n = rings[0].length;
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < n; i++) {
        if (pick && !pick(i, j)) continue;
        const a = rings[j][i];
        const b = rings[j][(i + 1) % n];
        const c = rings[j + 1][(i + 1) % n];
        const d = rings[j + 1][i];
        tri(a, b, c);
        tri(a, c, d);
      }
    }
    if (caps) {
      for (const [ring, up] of [[rings[0], false], [rings[rings.length - 1], true]]) {
        const mid = [0, 0, 0];
        for (const q of ring) for (let k = 0; k < 3; k++) mid[k] += q[k] / n;
        for (let i = 0; i < n; i++) {
          if (up) tri(mid, ring[i], ring[(i + 1) % n]);
          else tri(mid, ring[(i + 1) % n], ring[i]);
        }
      }
    }
    return solid(out);
  });
}

/** A ring of n points round a rounded rectangle hw x hd (p 2 an ellipse, higher squarer) at height y. */
function ring(y, hw, hd, { p = 2, n = 16, ox = 0, oz = 0, twist = 0 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = twist + (i / n) * TAU;
    const s = Math.sin(a);
    const c = Math.cos(a);
    out.push([mm(ox + hw * Math.sign(s) * Math.abs(s) ** (2 / p)), mm(y), mm(oz + hd * Math.sign(c) * Math.abs(c) ** (2 / p))]);
  }
  return out;
}

/**
 * The Gherkin: the pickle of glass, swelling from a narrow foot and closing to a rounded tip,
 * with its dark spirals winding up it and the glass lens of the bar at the top. 1.1 tall.
 */
export function cxGherkin() {
  const g = group();
  const H = 1.16;
  const N = 24;
  const prof = [[0, 0.078], [0.06, 0.096], [0.18, 0.12], [0.32, 0.13], [0.46, 0.127], [0.58, 0.115], [0.7, 0.096], [0.8, 0.074], [0.88, 0.052], [0.94, 0.031], [0.98, 0.012]];
  // Twice as many rings as the profile has points, so that the spirals climb in small steps.
  const at = (t) => {
    let k = 0;
    while (k < prof.length - 2 && prof[k + 1][0] < t) k++;
    const [t0, r0] = prof[k];
    const [t1, r1] = prof[k + 1];
    return r0 + ((r1 - r0) * (t - t0)) / (t1 - t0);
  };
  const ts = [];
  for (let k = 0; k < prof.length - 1; k++) ts.push(prof[k][0], (prof[k][0] + prof[k + 1][0]) / 2);
  ts.push(0.98);
  const rings = ts.map((t) => ring(t * H, at(t), at(t), { n: N }));
  // The six dark spirals, each climbing one facet a ring.
  const dark = (i, j) => (i + j) % 4 === 0;
  g.add(P(skin('gherkin2|light', rings, (i, j) => !dark(i, j), false), K.glass));
  g.add(P(skin('gherkin2|dark', rings, dark, false), K.glassDark, 0, 0, 0, FLAT));
  // The lens on top, and the foot: a dark lobby ring, a plaza of pale paving, a little bench.
  g.add(P(G.dome(0.03, 10, 3), K.glassDeep, 0, 0.98 * H - 0.004, 0, FLAT));
  g.add(post(0.005, 0.005, 0.03, 4, K.steel, 0, H, 0, FLAT));
  g.add(post(0.09, 0.09, 0.04, N, K.glassDark, 0, 0, 0, FLAT));
  g.add(post(0.16, 0.17, 0.008, 16, '#e9e1d2', 0, 0, 0, FLAT));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    g.add(blk(0.008, 0.022, 0.008, K.steelDark, Math.sin(a) * 0.145, 0.008, Math.cos(a) * 0.145, FLAT));
  }
  return g;
}

/**
 * The Cheesegrater: a wedge whose south face leans back all the way to the top, braced with a
 * white steel lattice, its lift towers in yellow up the plain north side, red machinery on the
 * roof, and the great open lobby at its foot where you walk in under it. 1.2 tall.
 */
export function cxCheesegrater() {
  const g = group();
  const H = 1.2;
  const W = 0.3;
  const D0 = 0.24;
  const D1 = 0.04;
  const LOBBY = 0.1;
  const back = -D0 / 2;
  // The open lobby: columns, a dark glass box set back, escalators.
  g.add(blk(W + 0.04, 0.008, D0 + 0.06, '#e9e1d2', 0, 0, 0.01, FLAT));
  g.add(blk(W - 0.08, LOBBY - 0.008, D0 - 0.08, K.glassDark, 0, 0.008, -0.02, FLAT));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(blk(0.018, LOBBY, 0.018, K.steel, sx * (W / 2 - 0.009), 0, sz * (D0 / 2 - 0.009)));
  g.add(beam([-0.04, 0.012, D0 / 2 - 0.02], [-0.04, LOBBY - 0.01, -0.02], 0.016, K.steelDark));
  // The wedge.
  const lean = D0 - D1;
  g.add(P(frustum(W, D0, W, D1, H - LOBBY, 0, -lean / 2), K.glass, 0, LOBBY, 0));
  // The bracing on the sloping face: a big lattice of X's, six tiers, with the floors between.
  const zAt = (y) => D0 / 2 - (lean * (y - LOBBY)) / (H - LOBBY) + 0.006;
  const TIERS = 6;
  for (let k = 0; k <= TIERS; k++) {
    const y = LOBBY + ((H - LOBBY) * k) / TIERS;
    g.add(beam([-W / 2, y, zAt(y)], [W / 2, y, zAt(y)], 0.008, K.white));
    if (k === TIERS) break;
    const y2 = LOBBY + ((H - LOBBY) * (k + 1)) / TIERS;
    for (const [x0, x1] of [[-W / 2, 0], [0, W / 2]]) {
      g.add(beam([x0, y, zAt(y)], [x1, y2, zAt(y2)], 0.006, K.white));
      g.add(beam([x1, y, zAt(y)], [x0, y2, zAt(y2)], 0.006, K.white));
    }
  }
  for (const sx of [-1, 1]) {
    g.add(beam([sx * W / 2, LOBBY, zAt(LOBBY)], [sx * W / 2, H, zAt(H)], 0.012, K.white));
    // The sides: vertical edges, and floor lines that step back with the slope.
    const s = group(sx * (W / 2 + 0.002), 0, 0);
    for (let k = 1; k < 12; k++) {
      const y = LOBBY + ((H - LOBBY) * k) / 12;
      const d = zAt(y) - back;
      s.add(box(0.003, 0.004, mm(d), K.steel, 0, y, mm(back + d / 2), FLAT));
    }
    g.add(s);
  }
  // The north side: yellow lift towers, the plain core between them, red plant on the roof.
  for (const x of [-0.09, 0.0, 0.09]) {
    g.add(blk(0.05, H - 0.02, 0.03, x === 0 ? K.steelDark : K.yellow, x, 0, back - 0.015));
    if (x !== 0) for (let k = 1; k < 8; k++) g.add(box(0.052, 0.004, 0.032, K.orange, x, (H * k) / 8, back - 0.015, FLAT));
  }
  g.add(blk(0.16, 0.04, 0.04, K.red, 0, H - 0.02, back - 0.005));
  g.add(blk(0.05, 0.025, 0.03, K.redDark, -0.06, H + 0.02, back - 0.005, FLAT));
  return g;
}

/**
 * The Walkie-Talkie: a tower that grows wider as it rises, its south face bellied out toward the
 * top, crowned by the sky garden: trees in a glass hall at the summit. 0.9 tall, top-heavy.
 */
export function cxWalkieTalkie() {
  const g = group();
  const H = 0.86;
  const N = 20;
  const levels = 10;
  const rings = [];
  for (let j = 0; j <= levels; j++) {
    const t = j / levels;
    const hw = 0.095 + 0.05 * t ** 1.3;
    const hd = 0.07 + 0.1 * t ** 2.2;
    rings.push(ring(t * H, hw, hd, { p: 4, n: N, oz: 0.05 * t ** 2.2 }));
  }
  // Vertical mullions: every fourth facet a shade darker.
  g.add(P(skin('walkie|a', rings, (i) => i % 4 !== 1, false), K.glassDeep));
  g.add(P(skin('walkie|b', rings, (i) => i % 4 === 1, false), K.glassDark, 0, 0, 0, FLAT));
  // The crown: a sloping glass roof over the sky garden, its trees and terraces showing through.
  const top = rings[levels];
  const tilted = top.map(([x, , z]) => [x, mm(H + 0.02 + (0.12 * (0.22 - z)) / 0.34), z]);
  g.add(P(skin('walkie|crown', [top, tilted], null, true), glassMat(), 0, 0, 0, FLAT));
  g.add(P(skin('walkie|floor', [top.map(([x, y, z]) => [x, mm(H - 0.004), z]), top.map(([x, y, z]) => [x, mm(H + 0.008), z])], null, true), K.leafDark, 0, 0, 0, FLAT));
  for (const [x, z, r] of [[-0.07, -0.04, 0.03], [0.05, -0.06, 0.035], [0.0, 0.04, 0.028], [0.08, 0.06, 0.022], [-0.06, 0.08, 0.024]]) {
    g.add(post(0.004, 0.005, 0.03, 4, K.woodDark, x, H + 0.008, z, FLAT));
    g.add(P(G.ico(r, 0), x > 0 ? K.leaf : '#5ccf6a', x, H + 0.04 + r * 0.6, z));
  }
  for (const [x0, x1] of [[-0.12, 0.12]]) {
    for (let k = 0; k <= 4; k++) {
      const x = x0 + ((x1 - x0) * k) / 4;
      g.add(beam([x, H + 0.008, -0.0], [x, H + 0.13, -0.04], 0.004, K.steel));
    }
  }
  // The foot: a pale plaza and the entrance canopy.
  g.add(blk(0.26, 0.008, 0.22, '#e9e1d2', 0, 0, 0.01, FLAT));
  g.add(blk(0.12, 0.006, 0.05, K.steel, 0, 0.07, 0.1));
  return g;
}

// ---------------------------------------------------------------- figures of our own

/** A horse standing, nose toward +X, about 0.16 long and 0.15 to the ears; `x, z` place it. */
function horseParts(coat, mane, { x = 0, y = 0, z = 0, step = 0 } = {}) {
  const parts = [
    P(G.sph(1, 8, 6), coat, x, y + 0.092, z, { s: [0.072, 0.04, 0.034] }),
    beam([x + 0.045, y + 0.1, z], [x + 0.078, y + 0.148, z], 0.034, coat, {}),
    box(0.054, 0.024, 0.024, coat, x + 0.1, y + 0.14, z, { r: [0, 0, -0.75] }),
    box(0.012, 0.03, 0.028, mane, x + 0.062, y + 0.135, z, { r: [0, 0, -0.75], noCast: true }),
    cone(0.006, 0.016, 4, coat, x + 0.078, y + 0.176, z + 0.009, FLAT),
    cone(0.006, 0.016, 4, coat, x + 0.078, y + 0.176, z - 0.009, FLAT),
    beam([x - 0.066, y + 0.1, z], [x - 0.086, y + 0.04, z], 0.013, mane),
  ];
  for (const [lx, lz, k] of [[0.04, 0.016, 1], [0.04, -0.016, -1], [-0.04, 0.016, -1], [-0.04, -0.016, 1]]) {
    const swing = step * k * 0.012;
    parts.push(beam([x + lx, y + 0.075, z + lz], [x + lx + swing, y + 0.004, z + lz], 0.013, coat, {}));
    parts.push(box(0.014, 0.008, 0.014, '#2b2530', x + lx + swing, y + 0.004, z + lz, FLAT));
  }
  return parts;
}

/** A bowler hat whose brim sits at y. */
const bowler = (x, y, z, c = '#1d1c24') => [
  P(G.cyl(0.032, 0.032, 0.005, 8), c, x, y + 0.002, z, FLAT),
  P(G.dome(0.023, 8, 3), c, x, y + 0.004, z, FLAT),
];

/** A City gent: dark suit, white collar, bowler, at x, z. */
function gentParts(suit, { x = 0, z = 0, skin = SKIN[0], hat = true } = {}) {
  const p = personParts(suit, { head: skin, x, z });
  p.push(box(0.03, 0.008, 0.03, K.white, x, 0.092, z, FLAT));
  if (hat) p.push(...bowler(x, 0.142, z));
  return p;
}

// ---------------------------------------------------------------- B: the small things

/**
 * The Duke of Wellington on his horse in front of the Exchange: bronze on a granite plinth with a
 * wreath on its side. A pigeon sits on the Duke's head, as one always does.
 */
export function cxWellington() {
  const g = group();
  const B = '#4a8f76';
  const BD = '#35705f';
  g.add(blk(0.17, 0.02, 0.11, K.stoneDark, 0, 0, 0));
  g.add(blk(0.15, 0.13, 0.085, '#b9b2c4', 0, 0.02, 0));
  g.add(blk(0.162, 0.014, 0.096, '#a59db3', 0, 0.15, 0));
  g.add(blk(0.162, 0.012, 0.096, '#a59db3', 0, 0.02, 0));
  for (const sz of [-1, 1]) g.add(P(G.tor(0.022, 0.005, 3, 10), BD, 0, 0.085, sz * 0.044, FLAT));
  const top = 0.164;
  const horse = group(0, top, 0, ...horseParts(B, BD, { step: 0.6 }));
  horse.scale.setScalar(0.95);
  g.add(horse);
  // The Duke: coat, cloak, the bicorne, one hand out holding his hat... no: his baton.
  const ry = top + 0.118;
  g.add(post(0.016, 0.022, 0.06, 6, B, 0.0, ry, 0));
  g.add(ball(0.016, B, 0.004, ry + 0.072, 0));
  g.add(box(0.05, 0.012, 0.012, BD, 0.004, ry + 0.09, 0, { r: [0, 0, 0.1] }));
  g.add(beam([0, ry + 0.045, 0.016], [0.04, ry + 0.06, 0.03], 0.008, B));
  for (const sz of [-1, 1]) g.add(beam([0, ry + 0.01, sz * 0.016], [0.012, ry - 0.04, sz * 0.03], 0.009, B));
  // The pigeon on his head (a small one), and two more on the plinth.
  g.add(P(G.sph(1, 6, 4), K.pigeon, 0.004, ry + 0.106, 0, { s: [0.012, 0.011, 0.009] }), ball(0.007, '#a9afc2', 0.014, ry + 0.118, 0));
  g.add(box(0.006, 0.003, 0.004, K.orange, 0.023, ry + 0.117, 0, FLAT));
  g.add(perched('wellington', [[-0.07, 0.164, 0.035], [0.06, 0.164, -0.035]]));
  return g;
}

/**
 * A shoeshine stand: a high red chair under a striped umbrella, a gent in it reading the pink
 * paper with one foot on the brass rest, and the shiner on his stool buffing away.
 */
export function cxShoeshine({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed);
  g.add(blk(0.12, 0.04, 0.09, K.woodDark, 0, 0, -0.01));
  g.add(blk(0.124, 0.006, 0.094, K.wood, 0, 0.04, -0.01));
  // The chair.
  g.add(blk(0.07, 0.012, 0.05, K.red, 0, 0.07, -0.02));
  g.add(blk(0.07, 0.06, 0.012, K.red, 0, 0.082, -0.045));
  for (const sx of [-1, 1]) {
    g.add(blk(0.008, 0.03, 0.05, K.woodDark, sx * 0.036, 0.046, -0.02));
    g.add(blk(0.01, 0.006, 0.05, K.brass || K.gold, sx * 0.036, 0.1, -0.02, FLAT));
  }
  g.add(post(0.004, 0.004, 0.026, 4, K.gold, 0.012, 0.046, 0.025, FLAT), blk(0.016, 0.004, 0.024, K.gold, 0.012, 0.07, 0.03, FLAT));
  // The customer: seated, legs out, the paper open in front of him.
  const suit = pick(Q, COATS);
  g.add(blk(0.04, 0.05, 0.034, suit, 0, 0.082, -0.022));
  g.add(ball(0.024, SKIN[Math.floor(Q() * 3)], 0, 0.165, -0.022));
  g.add(...bowler(0, 0.182, -0.022));
  g.add(beam([-0.012, 0.085, 0.0], [-0.012, 0.075, 0.05], 0.014, suit), beam([0.012, 0.085, 0.0], [0.012, 0.078, 0.04], 0.014, suit));
  g.add(blk(0.016, 0.008, 0.026, '#1d1c24', 0.012, 0.074, 0.042, FLAT), blk(0.016, 0.008, 0.026, '#1d1c24', -0.012, 0.045, 0.052, FLAT));
  g.add(box(0.07, 0.05, 0.003, '#f7c6b0', 0, 0.15, 0.012, { r: [-0.25, 0, 0], noCast: true }));
  for (let i = 0; i < 4; i++) g.add(box(0.026, 0.003, 0.002, '#c49784', (i % 2 ? 0.018 : -0.018), 0.135 + Math.floor(i / 2) * 0.016, 0.016, { r: [-0.25, 0, 0], noCast: true }));
  // The umbrella.
  g.add(post(0.0025, 0.0025, 0.2, 4, K.iron, 0.05, 0.04, -0.045, FLAT));
  const cols = [K.green, K.cream];
  g.add(P(G.cone(0.09, 0.04, 8), cols[0], 0.05, 0.26, -0.045));
  for (let i = 0; i < 4; i++) g.add(P(G.cyl(0.003, 0.093, 0.041, 2, TAU / 8), cols[1], 0.05, 0.261, -0.045, { r: [0, (i * TAU) / 4, 0], noCast: true }));
  // The shiner, kneeling on his stool, and his box of polish.
  g.add(blk(0.03, 0.016, 0.026, K.wood, 0.004, 0, 0.1));
  const shiner = live(group(0.004, 0.016, 0.1));
  const coat = pick(Q, ['#3a6fd4', '#2fb85a', '#7a5cc9', '#f08a3c']);
  shiner.add(post(0.02, 0.026, 0.05, 6, coat, 0, 0, 0), ball(0.022, SKIN[Math.floor(Q() * 3)], 0, 0.07, -0.006));
  shiner.add(P(G.cyl(0.024, 0.024, 0.008, 7), '#3d2b35', 0, 0.09, -0.006, FLAT));
  const brush = live(group(0, 0.04, -0.02));
  brush.add(beam([0, 0, 0], [0, 0.02, -0.04], 0.008, coat), box(0.022, 0.01, 0.012, K.woodDark, 0, 0.026, -0.046, FLAT));
  shiner.add(brush);
  g.add(shiner);
  g.add(blk(0.034, 0.02, 0.022, K.woodDark, 0.05, 0, 0.09));
  for (const [x, c] of [[0.042, K.gold], [0.058, '#1d1c24']]) g.add(post(0.006, 0.006, 0.006, 8, c, x, 0.02, 0.09, FLAT));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t * 7 + ph;
    brush.position.x = Math.sin(t) * 0.012;
    shiner.rotation.x = 0.35 + Math.sin(t) * 0.04;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A boundary mark of the City: the silver dragon rampant on its plinth, wings up, red tongue
 * out, holding the shield with the red cross and the sword. `seed` turns its head and its tail.
 */
export function cxDragon({ seed = 0 } = {}) {
  const g = group();
  const SV = '#e6eaf1';
  const SVD = '#b9c1d0';
  const k = seed % 2 ? -1 : 1;
  g.add(blk(0.09, 0.012, 0.07, '#a59db3', 0, 0, 0));
  g.add(blk(0.072, 0.11, 0.054, '#c9c3d3', 0, 0.012, 0));
  g.add(blk(0.084, 0.012, 0.064, '#a59db3', 0, 0.12, 0));
  const y = 0.132;
  // Body rearing up, haunches and hind legs.
  g.add(beam([0, y + 0.01, -0.008], [0.004, y + 0.11, 0.006], 0.032, SV, {}));
  g.add(P(G.sph(1, 7, 5), SV, 0, y + 0.03, -0.01, { s: [0.028, 0.03, 0.024] }));
  for (const sx of [-1, 1]) g.add(beam([sx * 0.016, y + 0.03, -0.006], [sx * 0.02, y + 0.002, 0.016], 0.01, SV));
  // Neck and head, turned by seed, the red tongue.
  const hx = k * 0.012;
  g.add(beam([0.004, y + 0.11, 0.006], [hx, y + 0.145, 0.02], 0.018, SV));
  g.add(box(0.022, 0.02, 0.046, SV, hx, y + 0.152, 0.03, { r: [0.25, k * 0.25, 0] }));
  g.add(box(0.004, 0.004, 0.024, K.red, hx + k * 0.004, y + 0.142, 0.06, { r: [0.5, k * 0.25, 0], noCast: true }));
  for (const sx of [-1, 1]) g.add(cone(0.005, 0.018, 4, SVD, hx + sx * 0.008, y + 0.172, 0.018, FLAT));
  // The wings, ribs and membranes, raised behind.
  for (const sx of [-1, 1]) {
    const w = group(sx * 0.014, y + 0.1, -0.014);
    w.rotation.set(-0.25, sx * 0.35, sx * -0.55);
    w.add(P(pierced(0.06, 0.004, 0.004, [], [[0.03, 0.05], [0.006, 0.07], [-0.03, 0.045]]), SV, 0, 0, -0.002, { r: [0, 0, 0], noCast: true }));
    w.add(beam([-0.03, 0.004, 0], [0.006, 0.072, 0], 0.005, SVD), beam([0.03, 0.004, 0], [0.006, 0.072, 0], 0.004, SVD));
    g.add(w);
  }
  // The tail, curling down the plinth's back.
  g.add(P(bar([[0, y + 0.02, -0.024], [k * 0.02, y + 0.0, -0.04], [k * 0.034, y - 0.03, -0.03], [k * 0.02, y - 0.05, -0.034]], 0.005, { sides: 4, seg: 8 }), SV, 0, 0, 0, FLAT));
  g.add(cone(0.008, 0.016, 3, K.red, k * 0.02, y - 0.06, -0.034, { r: [Math.PI, 0, 0], noCast: true }));
  // The shield, white with its red cross and the sword in the corner.
  const sh = group(0.0, y + 0.07, 0.03);
  sh.rotation.x = -0.15;
  sh.add(P(shieldGeo(), K.white, 0, 0, -0.003));
  sh.add(box(0.012, 0.064, 0.008, K.red, 0, 0.0, 0.001, FLAT), box(0.058, 0.012, 0.008, K.red, 0, 0.012, 0.001, FLAT));
  sh.add(box(0.004, 0.016, 0.008, K.red, -0.017, 0.02, 0.001, { r: [0, 0, 0.5], noCast: true }));
  g.add(sh);
  for (const sx of [-1, 1]) g.add(beam([sx * 0.014, y + 0.09, 0.006], [sx * 0.024, y + 0.07, 0.03], 0.008, SV));
  return g;
}

/**
 * City gents on the pavement, in twos or threes by seed: dark suits, bowlers, furled umbrellas
 * and briefcases. One always checks his watch; another reads the pink paper.
 */
export function cxGents({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed);
  const n = 2 + (seed % 2);
  const spots = [[-0.05, 0.0], [0.05, 0.02], [0.0, -0.06]];
  for (let i = 0; i < n; i++) {
    const [x, z] = spots[i];
    const suit = pick(Q, COATS);
    const man = group(x, 0, z, ...gentParts(suit, { skin: SKIN[Math.floor(Q() * 3)], hat: Q() < 0.85 }));
    man.rotation.y = (Q() - 0.5) * 1.6 + (i === 1 ? Math.PI * 0.8 : 0);
    const job = (seed + i) % 3;
    if (job === 0) {
      man.add(beam([0.022, 0.08, 0.004], [0.034, 0.0, 0.012], 0.007, '#1d1c24'));
      man.add(box(0.006, 0.014, 0.006, K.woodDark, 0.022, 0.086, 0.004, FLAT));
    } else if (job === 1) {
      man.add(box(0.064, 0.044, 0.003, '#f7c6b0', 0, 0.07, 0.034, { r: [-0.5, 0, 0], noCast: true }));
      man.add(box(0.026, 0.003, 0.002, '#c49784', -0.014, 0.078, 0.038, { r: [-0.5, 0, 0], noCast: true }), box(0.026, 0.003, 0.002, '#c49784', 0.014, 0.068, 0.04, { r: [-0.5, 0, 0], noCast: true }));
    } else {
      man.add(beam([0.02, 0.08, 0.0], [0.024, 0.1, 0.03], 0.008, suit));
      man.add(P(G.cyl(0.007, 0.007, 0.003, 8), K.gold, 0.024, 0.104, 0.034, { r: [RIGHT * 0.6, 0, 0], noCast: true }));
    }
    man.add(blk(0.04, 0.03, 0.012, i % 2 ? K.woodDark : '#1d1c24', -0.03, 0.02, 0.0));
    g.add(man);
  }
  if (seed % 3 === 0) g.add(perched(`gents${seed}`, [[0.06, 0, 0.07]]));
  return g;
}

/**
 * A livery company in procession, round a loop given in the face's coordinates: two pikemen in
 * red with their pikes, the banner, the gilded coach with its two horses and coachman, and the
 * liverymen in fur-trimmed gowns of their company's colours. Placed at the face's centre.
 */
export function cxProcession({ loop = [[-0.8, -0.32], [0.8, -0.32], [0.84, -0.36], [0.8, -0.4], [-0.8, -0.4], [-0.84, -0.36]], speed = 0.05 } = {}) {
  const g = group();
  const path = [...loop, loop[0]];
  const total = pathLength(path);
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const walkers = [];
  const make = (key, parts, gap) => {
    const f = ghost(fuse(key, parts));
    f.rotation.order = 'YXZ';
    g.add(f);
    walkers.push({ f, gap });
  };
  // Pikemen: red and yellow coats, steel morions, pikes.
  for (let i = 0; i < 2; i++) {
    make(`cxPike|${i}`, () => [
      ...personParts(i ? '#d9262c' : '#e8b030', { head: SKIN[i] }),
      P(G.cone(0.034, 0.03, 6), '#c9ced8', 0, 0.158, 0, FLAT),
      box(0.07, 0.004, 0.016, '#c9ced8', 0, 0.148, 0, FLAT),
      beam([0, 0.0, 0.03], [0.02, 0.3, 0.03], 0.005, K.woodDark),
      cone(0.007, 0.03, 4, '#c9ced8', 0.022, 0.315, 0.03, FLAT),
    ], 0.12 + i * 0.07);
  }
  // The banner: quartered in the company's colours, on a crossbar.
  make('cxBanner', () => [
    ...personParts(K.navy, { head: SKIN[2], hat: '#1d1c24' }),
    beam([0, 0.0, -0.03], [0, 0.3, -0.03], 0.005, K.gold),
    box(0.004, 0.004, 0.08, K.gold, 0, 0.29, 0.005, FLAT),
    box(0.003, 0.05, 0.035, K.blue, 0, 0.262, 0.026, FLAT), box(0.003, 0.05, 0.035, K.yellow, 0, 0.262, -0.014, FLAT),
    box(0.003, 0.05, 0.035, K.yellow, 0, 0.212, 0.026, FLAT), box(0.003, 0.05, 0.035, K.blue, 0, 0.212, -0.014, FLAT),
    box(0.004, 0.014, 0.014, K.red, 0, 0.237, 0.006, FLAT),
  ], 0.33);
  // The coach and horses.
  make('cxCoach', () => [
    ...horseParts('#f2efe8', '#cfc8bb', { x: 0.13, z: 0.03 }),
    ...horseParts('#f2efe8', '#cfc8bb', { x: 0.13, z: -0.03 }),
    beam([0.06, 0.08, 0], [-0.02, 0.06, 0], 0.006, K.gold),
    P(roundBody(), gold(), -0.08, 0.05, 0),
    box(0.064, 0.056, 0.074, '#2b2530', -0.08, 0.124, 0, FLAT),
    box(0.034, 0.036, 0.076, '#bfe6f2', -0.08, 0.128, 0, FLAT),
    box(0.11, 0.012, 0.09, K.red, -0.08, 0.16, 0),
    ball(0.012, gold(), -0.08, 0.18, 0, FLAT),
    ...[-0.13, -0.03].flatMap((x) => [-1, 1].map((sz) => P(G.cyl(x < -0.1 ? 0.04 : 0.03, x < -0.1 ? 0.04 : 0.03, 0.008, 10), K.red, x, x < -0.1 ? 0.04 : 0.03, sz * 0.05, { r: [RIGHT, 0, 0] }))),
    ...personParts('#d9262c', { head: SKIN[0], hat: '#1d1c24', x: -0.005, y: 0.075 }).map((m) => {
      m.scale.setScalar(0.8);
      return m;
    }),
  ], 0.6);
  // The liverymen.
  for (let i = 0; i < 3; i++) {
    const gown = ['#8f2437', '#1f3f7a', '#2f7d5c'][i];
    make(`cxLivery|${i}`, () => [
      P(G.cyl(0.024, 0.04, 0.1, 7), gown, 0, 0.05, 0),
      box(0.05, 0.016, 0.03, K.white, 0, 0.096, 0, FLAT),
      ball(0.031, SKIN[(i + 1) % 3], 0, 0.124, 0),
      P(G.cyl(0.03, 0.026, 0.024, 7), '#1d1c24', 0, 0.162, 0, FLAT),
    ], 0.78 + i * 0.085);
  }
  span(g, [[-0.86, 0.35, -0.42], [0.86, 0.35, -0.3]]);
  g.userData.tick = (env) => {
    const d0 = (env.t * speed) % total;
    for (const { f, gap } of walkers) {
      const d = (((d0 - gap) % total) + total) % total;
      along(path, d, at);
      f.position.set(at.x, Math.abs(Math.sin(d * 60)) * 0.006, at.z);
      f.rotation.set(0, at.heading - RIGHT, 0);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** The body of the state coach: a box rounded at the bottom, along X. */
function roundBody() {
  return geo('cxCoachBody', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.05, 0.02);
    s.quadraticCurveTo(-0.05, -0.01, -0.02, -0.01);
    s.lineTo(0.02, -0.01);
    s.quadraticCurveTo(0.05, -0.01, 0.05, 0.02);
    s.lineTo(0.056, 0.06);
    s.lineTo(-0.056, 0.06);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 3 });
    g.translate(0, 0.0, -0.04);
    return g;
  });
}

/** A heater shield about 0.056 wide, in XY, 0.006 thick toward +z. */
function shieldGeo() {
  return geo('cxShield', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.028, 0.03);
    s.lineTo(0.028, 0.03);
    s.lineTo(0.028, 0.0);
    s.quadraticCurveTo(0.028, -0.026, 0, -0.04);
    s.quadraticCurveTo(-0.028, -0.026, -0.028, 0.0);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false, curveSegments: 3 });
  });
}

// ---------------------------------------------------------------- B: the lunch hour

/**
 * Lunch hour at Leadenhall, in face B's own coordinates. When the face is finished the market
 * fills: twelve people come in from the south and the east, walk the covered streets and stop at
 * the shop windows. Outside the south entrance a man in pinstripes is reading his papers with a
 * sandwich in his other hand; a gust takes the papers up in a whirl and scatters them, and while
 * he looks after them the pigeon on the gable's finial drops down and makes off with the
 * sandwich. Then the bell in the Royal Exchange's campanile rings, and the market empties as
 * fast as it filled. It all comes round again every `every` seconds.
 */
export function cxLunchScene({ every = 22 } = {}) {
  const g = group();
  const { x: LX, z: LZ } = LEADENHALL;
  const WALK = 0.03; // the walking lanes, either side of a street's middle
  const STAND = 0.033; // where they stop, on the other side
  const V = 0.3;
  const IN = 0.25;
  const OUT = 6.4;
  const GAP = 0.36;
  // Routes, the farthest first so that nobody walks through somebody already standing.
  const S = LX - WALK;
  const E = LZ - WALK;
  const routes = [
    ...[0.2, 0.31, 0.41].map((x) => [[S, 1.06], [S, LZ + WALK], [x + 0.05, LZ + WALK], [x, LZ - STAND]]),
    ...[0.33, 0.43, 0.53].map((z) => [[S, 1.06], [S, z + 0.05], [LX + STAND, z]]),
    ...[-0.08, 0.0, 0.09].map((z) => [[1.06, E], [LX + WALK, E], [LX + WALK, z + 0.05], [LX - STAND, z]]),
    ...[0.63, 0.73, 0.84].map((x) => [[1.06, E], [x + 0.05, E], [x, LZ + STAND]]),
  ];
  const looks = [
    ['#2b3148', true, 0], ['#d9262c', false, 1], ['#3a3f55', true, 2], ['#2f6fd0', false, 0], ['#ffcb47', false, 2], ['#4a4f63', true, 1],
    ['#2fb85a', false, 0], ['#5a4a3a', true, 2], ['#ff8fb0', false, 1], ['#1f3f7a', true, 0], ['#7a5cc9', false, 2], ['#f08a3c', false, 1],
  ];
  const people = routes.map((path, i) => {
    const [coat, gent, skin] = looks[i];
    const f = ghost(fuse(`cxLunch|${i}`, () => {
      const p = gent ? gentParts(coat, { skin: SKIN[skin] }) : personParts(coat, { head: SKIN[skin], hat: i % 3 === 0 ? '#ffcb47' : null });
      if (i % 4 === 1) p.push(blk(0.026, 0.03, 0.012, i % 8 === 1 ? '#fffaf0' : '#e0865a', 0.032, 0.02, 0));
      if (gent) p.push(blk(0.034, 0.026, 0.01, K.woodDark, -0.032, 0.02, 0));
      return p;
    }));
    f.visible = false;
    g.add(f);
    const k = i % 6;
    return { f, path, len: pathLength(path), start: IN + k * GAP + (i >= 6 ? 0.12 : 0), leave: OUT + (5 - k) * GAP + (i >= 6 ? 0.18 : 0) };
  });

  // The man in pinstripes, his papers and his sandwich.
  const M = [0.36, 0.84];
  const man = ghost(live(group(M[0], 0, M[1])));
  man.add(fuse('cxPinstripe', () => {
    const p = gentParts(K.pinstripe, { skin: SKIN[0] });
    for (let i = -2; i <= 2; i++) p.push(box(0.002, 0.08, 0.002, '#7d86a8', i * 0.009, 0.046, 0.025, FLAT));
    p.push(box(0.014, 0.03, 0.004, K.red, 0, 0.075, 0.03, FLAT));
    return p;
  }));
  const armR = live(group(0.03, 0.09, 0));
  armR.add(beam([0, 0, 0], [0.02, -0.01, 0.03], 0.012, K.pinstripe));
  const sandwich = live(group(0.024, -0.008, 0.038));
  sandwich.add(box(0.026, 0.006, 0.02, '#f7e1b0', 0, 0, 0), box(0.028, 0.004, 0.022, K.leaf, 0, 0.004, 0, FLAT), box(0.026, 0.006, 0.02, '#f7e1b0', 0, 0.008, 0));
  armR.add(sandwich);
  man.add(armR);
  const armL = live(group(-0.03, 0.09, 0));
  armL.add(beam([0, 0, 0], [-0.01, 0.0, 0.034], 0.012, K.pinstripe));
  man.add(armL);
  g.add(man);
  const HAND = [M[0] - 0.04, 0.09, M[1] + 0.034];
  const LAND = [[0.24, 0.8], [0.27, 0.94], [0.42, 0.96], [0.3, 0.7], [0.41, 0.72], [0.21, 0.88]];
  const sheets = LAND.map((_, k) => {
    const m = ghost(live(box(0.036, 0.002, 0.046, k % 3 ? K.paper : '#f7c6b0', 0, 0, 0)));
    m.rotation.order = 'YXZ';
    g.add(m);
    return m;
  });

  // The pigeon: on the west finial of the south gable, over the man's head.
  const PERCH = [LX - 0.162, 0.413, LZ + 0.4 - 0.01];
  const bird = ghost(live(group()));
  bird.rotation.order = 'YXZ';
  const sit = fuse('cxPigeonSit', () => [
    P(G.sph(1, 6, 4), K.pigeon, 0, 0.018, 0, { s: [0.016, 0.016, 0.026] }),
    ball(0.011, '#a9afc2', 0, 0.036, 0.016, FLAT), box(0.005, 0.004, 0.008, K.orange, 0, 0.034, 0.03, FLAT),
    box(0.02, 0.004, 0.02, K.pigeonDark, 0, 0.022, -0.022, FLAT),
  ]);
  const wings = flight({ key: 'cxLunchPigeon', n: 1, spread: 0, size: 1.1 });
  wings.position.y = 0.02;
  bird.add(sit, wings);
  const crumb = live(group(0, 0.03, 0.036));
  crumb.add(box(0.02, 0.012, 0.016, '#f7e1b0', 0, 0, 0, FLAT), box(0.022, 0.003, 0.018, K.leaf, 0, 0.002, 0, FLAT));
  bird.add(crumb);
  g.add(bird);

  // The bell in the campanile: rings of sound.
  const BELL = [-0.53 + 0.215, 0.56, 0.18];
  const rings = [0, 1, 2].map(() => {
    const r = ghost(live(P(G.tor(0.1, 0.006, 4, 20), glow('#ffe27a', '#ffb300', 0.9), BELL[0], BELL[1], BELL[2], { r: [RIGHT, 0, 0], noCast: true })));
    r.receiveShadow = false;
    r.visible = false;
    g.add(r);
    return r;
  });

  span(g, [[-0.35, 0.6, 0.0], [1.0, 0.5, 1.0], [0.5, 0.0, -0.15]]);
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const flyTo = (o, pts, k) => {
    // Along a polyline of [x, y, z] points, k from 0 to 1.
    const n = pts.length - 1;
    const u = clamp01(k) * n;
    const i = Math.min(n - 1, Math.floor(u));
    const f = u - i;
    const a = pts[i];
    const b = pts[i + 1];
    o.position.set(lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f));
    o.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]);
  };
  const DOWN = [PERCH, [PERCH[0] + 0.01, PERCH[1] + 0.03, PERCH[2] + 0.09], [HAND[0] + 0.03, 0.26, HAND[2] - 0.02], [HAND[0] + 0.012, HAND[1] + 0.012, HAND[2] + 0.012]];
  const AWAY = [[HAND[0] + 0.012, HAND[1] + 0.012, HAND[2] + 0.012], [HAND[0] + 0.07, 0.3, HAND[2] - 0.05], [PERCH[0] + 0.05, 0.47, PERCH[2] + 0.07], [PERCH[0], PERCH[1] + 0.01, PERCH[2] + 0.02], PERCH];

  g.userData.tick = (env, ph = 0) => {
    const s0 = sinceOf(env);
    const c = s0 < 0 ? -1 : cycle(s0, 0, every);
    // The crowd.
    for (const p of people) {
      if (c < 0 || c < p.start) {
        p.f.visible = false;
        continue;
      }
      let d;
      let back = false;
      if (c < p.leave) d = Math.min(p.len, (c - p.start) * V);
      else {
        d = p.len - (c - p.leave) * V;
        back = true;
      }
      p.f.visible = d > 0;
      if (!p.f.visible) continue;
      along(p.path, d, at);
      const moving = back || d < p.len;
      p.f.position.set(at.x, moving ? Math.abs(Math.sin(d * 40)) * 0.008 : 0, at.z);
      // Walking, they face the way they go; standing, they face the shop window.
      let face = at.heading + (back ? Math.PI : 0);
      if (!moving) face = at.heading + Math.sin(env.t * 0.7 + p.start * 3) * 0.3;
      p.f.rotation.set(0, face, 0);
    }
    // The papers: in his hand, up in a whirl, down where they fall.
    const GUST = 2.4;
    sheets.forEach((m, k) => {
      const a0 = (k / sheets.length) * TAU;
      if (c < GUST) {
        m.position.set(M[0] - 0.034 + (k % 2) * 0.002, 0.096 + k * 0.0025, M[1] + 0.03);
        m.rotation.set(-0.5, 0, 0);
        return;
      }
      const u = (c - GUST) / 2.0;
      const top = (q) => {
        const a = a0 + q * 5.5;
        const r = 0.03 + 0.12 * q;
        return [M[0] + Math.sin(a) * r, 0.11 + 0.4 * q + Math.sin(q * 9 + k) * 0.02, M[1] + Math.cos(a) * r];
      };
      if (u < 1) {
        const [x, y, z] = top(u);
        m.position.set(x, y, z);
        m.rotation.set(u * 8 + k, u * 11, u * 5 + k);
        return;
      }
      const v = clamp01((c - GUST - 2.0) / 1.8);
      const [x0, y0, z0] = top(1);
      const h = smooth(Math.min(1, v * 1.6));
      const [lx, lz] = LAND[k];
      m.position.set(lerp(x0, lx, h) + Math.sin(v * 12 + k) * 0.02 * (1 - v), lerp(y0, 0.004, v), lerp(z0, lz, h));
      m.rotation.set((1 - v) * Math.sin(v * 10 + k) * 0.8, k * 0.9, (1 - v) * Math.cos(v * 9) * 0.6);
    });
    // The man: reading, then reaching after his papers, then shaking his fist at the pigeon.
    const grab = c >= GUST && c < GUST + 3.6;
    armL.rotation.set(grab ? -1.4 - Math.sin(c * 7) * 0.3 : 0, 0, 0);
    man.rotation.y = grab ? Math.sin((c - GUST) * 2.2) * 0.9 : 0;
    man.position.y = grab ? Math.abs(Math.sin((c - GUST) * 6)) * 0.012 : 0;
    const STEAL = 4.9;
    const angry = c >= STEAL + 0.4 && c < STEAL + 3;
    armR.rotation.set(angry ? -1.9 + Math.sin(c * 14) * 0.25 : 0, 0, 0);
    sandwich.visible = c < 0 || c < STEAL;
    // The pigeon.
    let flying = false;
    bird.scale.setScalar(1);
    if (c >= 4.0 && c < STEAL) {
      flyTo(bird, DOWN, (c - 4.0) / (STEAL - 4.0));
      flying = true;
    } else if (c >= STEAL && c < STEAL + 2.2) {
      flyTo(bird, AWAY, (c - STEAL) / 2.2);
      flying = true;
    } else {
      bird.position.set(PERCH[0], PERCH[1], PERCH[2]);
      bird.rotation.set(0, 0.4 + Math.sin(env.t * 0.8 + ph) * 0.3, 0);
    }
    sit.visible = !flying;
    wings.visible = flying;
    if (flying) wings.userData.flap(env.t);
    const pecking = !flying && c >= STEAL + 2.2 && c < STEAL + 6;
    bird.rotation.x = pecking ? Math.abs(Math.sin(c * 9)) * 0.5 : 0;
    crumb.visible = c >= STEAL && c < STEAL + 6;
    // The bell.
    const RING = 6.0;
    rings.forEach((r, k) => {
      const u = c - RING - k * 0.45;
      r.visible = u > 0 && u < 1.4;
      if (!r.visible) return;
      const w = u / 1.4;
      r.scale.setScalar(0.4 + w * 1.8);
      r.position.y = BELL[1] + w * 0.05;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: The Shard & Borough Market

/** Where Borough Market stands on face F (the cheese scene runs down its aisle). */
const BOROUGH = { x: -0.54, z: 0.55 };

/** A thin plate through four corners [x, y, z] (a b c d round its face), `t` thick along its normal. */
function plate(key, a, b, c, d, t = 0.006) {
  return geo(`cxPlate|${key}`, () => {
    const v = (p) => new THREE.Vector3(...p);
    const n = new THREE.Vector3().subVectors(v(b), v(a)).cross(new THREE.Vector3().subVectors(v(d), v(a))).normalize().multiplyScalar(t / 2);
    const lo = [a, b, c, d].map((p) => v(p).sub(n).toArray());
    const hi = [a, b, c, d].map((p) => v(p).add(n).toArray());
    const out = [];
    const quad = (p, q, r, s) => out.push(...p, ...q, ...r, ...p, ...r, ...s);
    quad(hi[0], hi[1], hi[2], hi[3]);
    quad(lo[3], lo[2], lo[1], lo[0]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(lo[i], lo[j], hi[j], hi[i]);
    }
    return solid(out);
  });
}

/**
 * The Shard: eight leaning panes of glass that climb toward a point and never quite meet,
 * splintering out at the top; a dark core shows through the gaps, floors catch the light, and at
 * its foot the white waves of the station roof. 1.55 tall.
 */
export function cxShard() {
  const g = group();
  const H = 1.32;
  const R = 0.17;
  // The core: a dark tapering spire with lit floors.
  const core = [];
  for (let j = 0; j <= 6; j++) {
    const t = j / 6;
    core.push(ring(t * H, R * (1 - t * 0.92) * 0.9, R * (1 - t * 0.92) * 0.9, { n: 8, twist: Math.PI / 8 }));
  }
  g.add(P(skin('shard|core', core), K.glassDark));
  // The panes: each a tall tapering shard on one side of the octagon, leaning in, topped at its own height.
  const tops = [1.5, 1.38, 1.55, 1.42, 1.47, 1.36, 1.52, 1.4];
  const shades = [K.glass, '#c4ecf6', K.glass, '#8fcbe2', K.glass, '#c4ecf6', K.glass, '#8fcbe2'];
  for (let i = 0; i < 8; i++) {
    const a0 = Math.PI / 8 + (i / 8) * TAU;
    const a1 = a0 + TAU / 8;
    const mid = (a0 + a1) / 2;
    const out = R * 1.02;
    const top = tops[i];
    const lean = (y) => out * (1 - (y / top) * 0.97);
    const half = 0.48;
    const at = (a, y, w) => [mm(Math.sin(mid + (a - mid) * w) * lean(y)), mm(y), mm(Math.cos(mid + (a - mid) * w) * lean(y))];
    const pane = plate(`shard${i}`, at(a0, 0, 0.94), at(a1, 0, 0.94), at(a1, top, 0.2), at(a0, top, 0.2), 0.008);
    g.add(P(pane, shades[i]));
    // Floor lines across the pane.
    for (let k = 1; k < 9; k++) {
      const y = (top * k) / 10;
      const w = 0.94 - (0.74 * k) / 10;
      g.add(beam(at(a0, y, w), at(a1, y, w), 0.004, k % 3 ? '#e6f6fb' : K.white));
    }
    void half;
  }
  // Splinters of steel at the very top.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.add(beam([Math.sin(a) * 0.012, 1.3, Math.cos(a) * 0.012], [Math.sin(a) * 0.03, 1.58 + (i % 2) * 0.03, Math.cos(a) * 0.03], 0.004, K.steel));
  }
  // The station at its foot: a white roof in three waves over glass, and a plaza.
  g.add(blk(0.5, 0.008, 0.46, '#e9e1d2', 0, 0, 0.03, FLAT));
  for (let i = 0; i < 3; i++) {
    const x = -0.17 + i * 0.17;
    g.add(blk(0.16, 0.05, 0.06, K.glassDeep, x, 0.008, 0.22, FLAT));
    g.add(P(G.cyl(0.04, 0.04, 0.16, 8, Math.PI), K.white, x, 0.058, 0.22, { r: [0, 0, RIGHT], s: [1, 1, 1.1] }));
  }
  return g;
}

/**
 * The railway into London Bridge on its brick viaduct, right across the face along X (2.1 long):
 * arches with shops lit inside them, a green iron bridge over Borough High Street, a parapet, the
 * rails, and a train that runs across every few seconds. Placed at x = 0 with reach 1.
 */
export function cxViaduct({ gap = 0.14, every = 9 } = {}) {
  const g = group();
  const L = 1.0;
  const D = 0.14;
  const TOP = 0.24;
  const SPRING = 0.13;
  const RA = 0.06;
  const PITCH = 0.17;
  const seg = (x0, x1) => {
    const len = x1 - x0;
    const n = Math.max(1, Math.floor(len / PITCH));
    const arches = Array.from({ length: n }, (_, i) => [mm(-len / 2 + (i + 0.5) * (len / n)), RA, SPRING]);
    const m = P(archWall(mm(len), 0, TOP, D, arches), K.brick, (x0 + x1) / 2, 0, 0);
    g.add(m);
    arches.forEach(([ax], i) => {
      const x = (x0 + x1) / 2 + ax;
      // The arch is a shop: a lit front set back in it, or a dark store with barrels.
      if (i % 3 !== 1) {
        g.add(box(RA * 2 - 0.004, SPRING + RA - 0.004, 0.004, i % 3 ? lit() : glow('#ffd9a0', '#ff9a3c', 0.6), x, (SPRING + RA) / 2, 0.02, FLAT));
        g.add(box(RA * 2, 0.012, 0.006, [K.green, K.maroon, K.navy][i % 3], x, SPRING - 0.01, 0.03, FLAT));
      } else {
        g.add(box(RA * 2 - 0.004, SPRING + RA - 0.004, 0.004, K.night, x, (SPRING + RA) / 2, 0.0, FLAT));
        g.add(post(0.016, 0.016, 0.04, 8, K.woodDark, x - 0.02, 0, 0.04), post(0.016, 0.016, 0.04, 8, K.woodDark, x + 0.02, 0, 0.04));
      }
      g.add(P(G.tor(RA + 0.004, 0.006, 3, 8, Math.PI), K.stock, x, SPRING, D / 2 + 0.001, FLAT));
    });
    // Pilasters between the arches and the string course.
    for (let i = 0; i <= n; i++) g.add(blk(0.022, TOP - 0.03, 0.01, K.brickDark, mm(x0 + (i * len) / n), 0, D / 2 + 0.004, FLAT));
  };
  seg(-L, -gap);
  seg(gap, L);
  g.add(blk(2 * L, 0.014, D + 0.016, K.stock, 0, TOP, 0));
  for (const sz of [-1, 1]) g.add(blk(2 * L, 0.03, 0.012, K.brickDark, 0, TOP + 0.014, sz * (D / 2 + 0.002)));
  // The iron bridge over the street: two deep side girders with their ribs, on stone piers.
  for (const sz of [-1, 1]) {
    g.add(blk(2 * gap + 0.02, 0.07, 0.012, K.green, 0, TOP - 0.05, sz * (D / 2 + 0.006)));
    for (let i = -3; i <= 3; i++) g.add(blk(0.008, 0.066, 0.006, K.greenDark, i * (gap / 3.2), TOP - 0.048, sz * (D / 2 + 0.014), FLAT));
    g.add(blk(2 * gap + 0.03, 0.01, 0.018, K.greenLight, 0, TOP + 0.02, sz * (D / 2 + 0.006), FLAT));
  }
  g.add(blk(2 * gap + 0.02, 0.02, D, K.greenDark, 0, TOP - 0.05, 0));
  for (const sx of [-1, 1]) g.add(blk(0.03, TOP - 0.05, D + 0.02, K.stoneDark, sx * (gap + 0.005), 0, 0));
  // Rails and sleepers.
  g.add(blk(2 * L, 0.006, D - 0.02, '#8a7f86', 0, TOP + 0.014, 0, FLAT));
  for (const z of [-0.035, -0.015, 0.015, 0.035]) g.add(blk(2 * L, 0.004, 0.004, K.steelDark, 0, TOP + 0.02, z, FLAT));
  // The train: three carriages, nose to +X, sliding across. A carriage shows only while it is
  // wholly over this face's viaduct, so nothing runs on past the face's edge.
  const train = ghost(live(group(0, TOP + 0.024, 0)));
  const CAR = 0.27;
  const cars = [0, 1, 2].map((i) => {
    const car = fuse(`cxTrainCar|${i ? 1 : 0}`, () => {
      const p = [];
      p.push(blk(CAR, 0.075, 0.07, K.white, 0, 0.012, 0));
      p.push(blk(CAR, 0.016, 0.072, K.blue, 0, 0.012, 0, FLAT));
      p.push(blk(CAR - 0.02, 0.026, 0.072, K.glassDark, 0, 0.046, 0, FLAT));
      p.push(blk(CAR, 0.008, 0.06, K.steelDark, 0, 0.087, 0, FLAT));
      for (const dx of [-0.09, 0.09]) p.push(blk(0.05, 0.012, 0.06, '#2b2530', dx, 0, 0, FLAT));
      for (let k = -2; k <= 2; k++) p.push(blk(0.012, 0.05, 0.073, K.yellow, k * 0.05, 0.03, 0, FLAT));
      if (!i) {
        p.push(P(G.sph(1, 6, 4), K.yellow, CAR / 2, 0.05, 0, { s: [0.035, 0.038, 0.035] }));
        p.push(box(0.01, 0.02, 0.05, K.glassDark, CAR / 2 + 0.024, 0.065, 0, FLAT));
      }
      return p;
    });
    train.add(car);
    return car;
  });
  g.add(train);
  span(g, [[-L, 0.4, 0], [L, 0.4, 0]]);
  const RUN = 2 * L + 3 * (CAR + 0.012);
  g.userData.tick = (env, ph = 0) => {
    const u = ((env.t + ph * 3) % every) / every;
    const head = -L + u * (RUN + 0.6);
    cars.forEach((car, i) => {
      car.position.x = head - CAR / 2 - 0.04 - i * (CAR + 0.012);
      car.visible = car.position.x - CAR / 2 >= -L && car.position.x + CAR / 2 + 0.04 <= L;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Southwark Cathedral: the square Gothic tower with four tall pinnacles, the long nave with its
 * lancets and buttresses, the lower choir, in flint grey and pale stone; a clock face, and a
 * gilt weathervane on one pinnacle. Nave along X, tower at x = 0.
 */
export function cxSouthwark() {
  const g = group();
  const FL = '#c9c3d3';
  const FS = '#efe6d2';
  const add = (...m) => g.add(...m);
  // The nave west of the tower, the choir east, the transept through it.
  for (const [x, len, h] of [[-0.2, 0.28, 0.17], [0.19, 0.24, 0.14]]) {
    add(blk(len, h, 0.13, FL, x, 0, 0));
    for (const k of [0, 2]) {
      const s = side(x, 0, 0.065, k);
      s.add(...front(len, h, bays(4, len / 4, (bx) => [[bx, 0.04, 0.026, 0.06, 1]]), FS, { dark: K.window }));
      for (let i = 0; i <= 4; i++) s.add(blk(0.016, h + 0.01, 0.02, FS, mm(-len / 2 + (i * len) / 4), 0, 0.008));
      g.add(s);
    }
    add(P(ridgeRoof(0.14, len, 0.07), K.lead, x, h, 0, { r: [0, RIGHT, 0] }));
  }
  add(blk(0.12, 0.17, 0.22, FL, 0, 0, 0));
  add(P(ridgeRoof(0.12, 0.22, 0.06), K.lead, 0, 0.17, 0));
  for (const k of [0, 2]) {
    const s = side(0, 0, 0.11, k);
    s.add(...front(0.12, 0.17, [[0, 0.03, 0.05, 0.08, 1]], FS, { dark: K.window }));
    g.add(s);
  }
  // The tower: two stages, belfry lancets, parapet, four pinnacles.
  const TW = 0.13;
  add(blk(TW, 0.44, TW, FS, 0, 0, 0));
  for (let k = 0; k < 4; k++) {
    const s = side(0, 0, TW / 2, k, 0.2);
    s.add(...front(TW, 0.24, [[-0.028, 0.1, 0.022, 0.08, 1], [0.028, 0.1, 0.022, 0.08, 1]], FS, { dark: K.night }));
    s.add(blk(TW + 0.006, 0.008, 0.008, FL, 0, 0.0, 0.002), blk(TW + 0.006, 0.008, 0.008, FL, 0, 0.08, 0.002));
    if (k === 0) {
      s.add(P(G.cyl(0.022, 0.022, 0.006, 12), gold(), 0, 0.04, 0.003, { r: [RIGHT, 0, 0], noCast: true }));
      s.add(box(0.002, 0.016, 0.003, K.night, 0, 0.046, 0.007, FLAT), box(0.012, 0.002, 0.003, K.night, 0.005, 0.04, 0.007, FLAT));
    }
    g.add(s);
  }
  add(blk(TW + 0.016, 0.016, TW + 0.016, FL, 0, 0.44, 0));
  for (let i = -2; i <= 2; i++) for (const k of [0, 1, 2, 3]) {
    const s = side(0, 0, TW / 2 + 0.004, k, 0.456);
    s.add(blk(0.014, 0.016, 0.01, FS, i * 0.028, 0, 0));
    g.add(s);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (TW / 2 - 0.006);
    const z = sz * (TW / 2 - 0.006);
    add(blk(0.026, 0.06, 0.026, FS, x, 0.44, z));
    add(P(G.cone(0.016, 0.1, 4), FS, x, 0.55, z, { r: [0, Math.PI / 4, 0] }));
    add(ball(0.006, FS, x, 0.6, z, FLAT));
  }
  add(post(0.002, 0.002, 0.04, 4, gold(), TW / 2 - 0.006, 0.6, TW / 2 - 0.006, FLAT));
  add(box(0.024, 0.012, 0.002, gold(), TW / 2 + 0.004, 0.63, TW / 2 - 0.006, FLAT));
  // The churchyard: a little lawn with a bench, a yew and a headstone or two.
  add(blk(0.2, 0.006, 0.1, K.leaf, -0.2, 0, 0.14, FLAT));
  add(P(G.cone(0.04, 0.12, 6), K.leafDark, -0.28, 0.06, 0.14));
  for (const x of [-0.18, -0.13]) add(P(pierced(0.022, 0.026, 0.008, [], [[0, 0.036]]), '#b9b2c4', x, 0, 0.15));
  return g;
}

/** One stall: a table with a cloth and a striped canopy on posts, its goods given by `kind`, front to +z. */
function stall(kind, seed) {
  const g = group();
  const Q = rng(seed);
  const W = 0.15;
  const D = 0.09;
  const cloth = pick(Q, ['#d9262c', '#2f6fd0', '#2fb85a', '#7a5cc9', '#f08a3c', '#2fb8a8']);
  g.add(blk(W, 0.07, D, K.wood, 0, 0, 0));
  g.add(blk(W + 0.006, 0.006, D + 0.006, cloth, 0, 0.07, 0, FLAT));
  g.add(blk(W + 0.006, 0.03, 0.004, cloth, 0, 0.042, D / 2 + 0.002, FLAT));
  for (const sx of [-1, 1]) g.add(post(0.003, 0.003, 0.2, 4, K.woodDark, sx * (W / 2 - 0.004), 0, -D / 2 + 0.004, FLAT));
  for (let i = 0; i < 5; i++) g.add(box(W / 5, 0.004, D + 0.03, i % 2 ? K.cream : cloth, -W / 2 + (i + 0.5) * (W / 5), 0.205, 0.0, { r: [0.25, 0, 0], noCast: true }));
  const y = 0.076;
  const add = (...m) => g.add(...m);
  if (kind === 'cheese') {
    // Wheels stacked, one cut open, a wedge on a board.
    for (const [x, z, k] of [[-0.045, -0.015, 0], [-0.045, -0.015, 1], [0.04, -0.02, 0]]) {
      add(post(0.032, 0.032, 0.026, 12, '#f2c14a', x, y + k * 0.028, z), post(0.033, 0.033, 0.004, 12, '#d98a2c', x, y + k * 0.028 + 0.011, z, FLAT));
    }
    add(P(G.cyl(0.03, 0.03, 0.024, 10, Math.PI * 1.6), '#ffe08a', 0.03, y + 0.012, 0.03));
    add(blk(0.03, 0.03, 0.02, K.white, 0.065, y, -0.03, FLAT));
  } else if (kind === 'fish') {
    add(box(W - 0.01, 0.01, D - 0.01, '#f2fbff', 0, y + 0.012, 0, { r: [0.25, 0, 0] }));
    for (let i = 0; i < 6; i++) {
      const x = -0.055 + i * 0.022;
      const c = i % 3 === 0 ? '#ff9f8a' : '#c3cbd8';
      add(P(G.sph(1, 6, 4), c, x, y + 0.024, 0.0 + (i % 2) * 0.012, { s: [0.009, 0.007, 0.03], r: [0.25, 0, 0] }));
      add(cone(0.008, 0.012, 3, c, x, y + 0.022, -0.035 + (i % 2) * 0.012, { r: [-RIGHT + 0.25, 0, 0], noCast: true }));
    }
    add(ball(0.009, K.yellow, 0.06, y + 0.03, 0.03, FLAT), ball(0.009, K.yellow, -0.06, y + 0.03, 0.032, FLAT));
  } else if (kind === 'mushrooms') {
    for (let i = 0; i < 22; i++) {
      const a = i * 2.4;
      const r = 0.05 * Math.sqrt((i % 11) / 11);
      const h = 0.05 * (1 - r / 0.06) + (i >= 11 ? 0.012 : 0);
      add(P(G.dome(0.012 + (i % 3) * 0.003, 6, 2), i % 4 ? '#b88a62' : '#f1e3c2', Math.sin(a) * r, y + h, Math.cos(a) * r * 0.8, FLAT));
    }
    add(P(G.cone(0.055, 0.05, 8), '#8e6446', 0, y + 0.025, 0));
  } else if (kind === 'bread') {
    for (let i = 0; i < 6; i++) add(P(G.sph(1, 6, 4), i % 2 ? '#d99a52' : '#c07a3a', -0.05 + (i % 3) * 0.05, y + 0.016 + Math.floor(i / 3) * 0.018, -0.015 + Math.floor(i / 3) * 0.03, { s: [0.022, 0.014, 0.016] }));
    add(beam([-0.06, y + 0.01, 0.035], [0.06, y + 0.012, 0.03], 0.008, '#e8b878'));
  } else if (kind === 'paella') {
    // The great pan, rice gold with prawns and peas, on its burner; steam rises from it.
    add(post(0.012, 0.016, 0.03, 6, K.iron, 0, y, 0));
    add(post(0.074, 0.07, 0.014, 16, '#2b2530', 0, y + 0.03, 0));
    add(post(0.068, 0.068, 0.012, 16, '#ffc93c', 0, y + 0.034, 0, FLAT));
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      const r = 0.02 + (i % 3) * 0.016;
      add(P(G.tor(0.008, 0.004, 3, 6, Math.PI * 1.3), '#ff6f4a', Math.sin(a) * r, y + 0.048, Math.cos(a) * r, { r: [RIGHT, 0, a], noCast: true }));
    }
    for (let i = 0; i < 12; i++) add(ball(0.004, i % 2 ? K.leaf : K.red, Math.sin(i * 2.1) * 0.05, y + 0.047, Math.cos(i * 2.1) * 0.05, FLAT, 4, 3));
    for (const a of [0, Math.PI]) add(box(0.03, 0.006, 0.01, '#2b2530', Math.sin(a + RIGHT) * 0.085, y + 0.04, 0, FLAT));
    const steam = live(group(0, y + 0.06, 0));
    for (let i = 0; i < 3; i++) steam.add(P(G.sph(0.018 + i * 0.006, 6, 4), puff(), (i - 1) * 0.02, i * 0.03, 0, FLAT));
    ghost(steam);
    g.add(steam);
    g.userData.tick = (env, ph = 0) => {
      steam.position.y = y + 0.06 + ((env.t * 0.05 + ph) % 0.04);
      steam.rotation.y = env.t * 0.3;
    };
  } else if (kind === 'apples') {
    // Crates tipped toward the aisle, apples heaped in them.
    for (const [x, c] of [[-0.04, '#e4402e'], [0.04, '#8fd14a']]) {
      add(box(0.07, 0.02, 0.07, K.woodDark, x, y + 0.015, -0.005, { r: [0.3, 0, 0] }));
      for (let i = 0; i < 7; i++) add(ball(0.011, i % 3 ? c : '#ffb347', x + ((i % 3) - 1) * 0.02, y + 0.034 + Math.floor(i / 3) * 0.008, -0.02 + Math.floor(i / 3) * 0.018, FLAT));
    }
  } else if (kind === 'flowers') {
    for (let i = 0; i < 4; i++) {
      add(post(0.016, 0.014, 0.03, 6, K.steel, -0.054 + i * 0.036, y, 0.0));
      for (let k = 0; k < 4; k++) add(ball(0.009, pick(Q, ['#ff8fb0', K.yellow, '#ffffff', K.red, K.violet]), -0.054 + i * 0.036 + ((k % 2) - 0.5) * 0.012, y + 0.036 + (k >> 1) * 0.01, ((k % 2) - 0.5) * 0.01, FLAT));
    }
  } else {
    // Vegetables: carrots in a fan, cabbages, a heap of leeks.
    for (let i = 0; i < 6; i++) add(cone(0.007, 0.05, 4, K.orange, -0.05 + i * 0.008, y + 0.008, 0.0, { r: [RIGHT, 0, (i - 2.5) * 0.15], noCast: true }));
    for (let i = 0; i < 3; i++) add(P(G.ico(0.017, 0), '#7fcf6a', 0.025 + (i % 2) * 0.026, y + 0.016 + (i >> 1) * 0.02, -0.01 + (i >> 1) * 0.0, FLAT));
  }
  // The stallholder behind the table, in an apron.
  const who = fuse(`cxStallholder|${seed % 3}`, () => [
    ...personParts(['#3a3f55', '#2f7d5c', '#8f2437'][seed % 3], { head: SKIN[seed % 3], hat: seed % 2 ? '#fffaf0' : null }),
    box(0.04, 0.06, 0.004, '#fffaf0', 0, 0.06, 0.03, FLAT),
  ]);
  who.position.set(0, 0, -D / 2 - 0.04);
  g.add(who);
  if (!g.userData.tick) {
    g.userData.tick = (env, ph = 0) => {
      who.rotation.y = Math.sin(env.t * 0.6 + seed) * 0.4;
      who.position.y = Math.abs(Math.sin(env.t * 1.3 + seed)) * 0.004;
    };
  } else {
    const steamTick = g.userData.tick;
    g.userData.tick = (env, ph = 0) => {
      steamTick(env, ph);
      who.rotation.y = Math.sin(env.t * 0.6 + seed) * 0.4;
    };
  }
  return g;
}

/**
 * Borough Market: under a glass roof on green iron columns, an aisle along X between two rows of
 * stalls, each a trade of its own (cheese, fish on ice, a mountain of mushrooms, bread; a great
 * pan of paella, apples, flowers, vegetables), and at the south the cream iron portico of the old
 * flower hall. About 0.84 x 0.72; the aisle on z = 0.
 */
export function cxBoroughMarket() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.84, 0.006, 0.7, '#d8c9ae', 0, 0, 0, FLAT));
  add(blk(0.84, 0.007, 0.12, '#e8dcc4', 0, 0, 0, FLAT));
  const north = ['cheese', 'fish', 'mushrooms', 'bread'];
  const south = ['paella', 'apples', 'flowers', 'veg'];
  const XS = [-0.3, -0.1, 0.1, 0.3];
  north.forEach((k, i) => {
    const s = stall(k, i + 1);
    s.position.set(XS[i], 0, -0.13);
    add(s);
  });
  south.forEach((k, i) => {
    const s = stall(k, i + 5);
    s.position.set(XS[i], 0, 0.13);
    s.rotation.y = Math.PI;
    add(s);
  });
  // The roof: columns on the outer lines, round arched trusses, glass.
  const RY = 0.3;
  for (let i = 0; i <= 4; i++) {
    const x = -0.4 + i * 0.2;
    for (const z of [-0.32, 0.32]) {
      add(post(0.006, 0.008, RY, 6, K.green, x, 0, z, FLAT));
      add(blk(0.018, 0.012, 0.018, K.greenDark, x, 0, z, FLAT));
    }
    const arc = [];
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI - (k / 8) * Math.PI;
      arc.push([x, mm(RY + Math.sin(a) * 0.1), mm(Math.cos(a) * 0.32)]);
    }
    add(P(bar(arc, 0.005, { sides: 3, seg: 8 }), K.green, 0, 0, 0, FLAT));
  }
  for (const z of [-0.32, 0.32]) add(blk(0.84, 0.014, 0.014, K.green, 0, RY - 0.01, z, FLAT));
  const glassArc = [];
  for (let k = 0; k <= 6; k++) {
    const a = Math.PI - (k / 6) * Math.PI;
    glassArc.push([mm(Math.cos(a) * 0.32), mm(Math.sin(a) * 0.1)]);
  }
  for (let k = 0; k < 6; k++) {
    const [z0, y0] = glassArc[k];
    const [z1, y1] = glassArc[k + 1];
    add(box(0.84, 0.003, mm(Math.hypot(z1 - z0, y1 - y0)), glassMat(), 0, RY + (y0 + y1) / 2, (z0 + z1) / 2, { r: [-Math.atan2(y1 - y0, z1 - z0), 0, 0], noCast: true }));
  }
  add(blk(0.84, 0.01, 0.012, K.greenDark, 0, RY + 0.1, 0, FLAT));
  // The flower hall portico on the south side: cream iron arches and a pediment of glass.
  const PZ = 0.36;
  for (let i = 0; i < 5; i++) {
    const x = -0.32 + i * 0.16;
    add(post(0.007, 0.009, 0.22, 6, K.cream, x, 0, PZ, FLAT));
    if (i < 4) add(P(G.tor(0.08, 0.006, 3, 10, Math.PI), K.cream, x + 0.08, 0.2, PZ, FLAT));
  }
  add(blk(0.68, 0.02, 0.02, K.cream, 0, 0.28, PZ));
  add(P(pediment(0.4, 0.1, 0.02), K.cream, 0, 0.3, PZ - 0.01));
  add(P(pediment(0.33, 0.07, 0.004), glow('#cfeefa', '#9fdcf0', 0.25), 0, 0.31, PZ + 0.011));
  add(ball(0.014, gold(), 0, 0.41, PZ, FLAT));
  return g;
}

/**
 * The George Inn: the last galleried coaching inn, black timber and white plaster, two tiers of
 * open galleries along its yard, a red-tiled roof with tall chimneys, hanging baskets, and
 * drinkers at the tables in the yard. About 0.5 x 0.3; the yard toward +z.
 */
export function cxGeorgeInn() {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = 0.46;
  const D = 0.16;
  add(blk(L, 0.3, D, K.white, 0, 0, -D / 2));
  // Timbers on the front.
  const T = '#2f2730';
  for (let i = 0; i <= 8; i++) add(blk(0.008, 0.3, 0.006, T, -L / 2 + (i * L) / 8, 0, 0.002, FLAT));
  for (const y of [0.0, 0.1, 0.2, 0.296]) add(blk(L, 0.008, 0.006, T, 0, y, 0.002, FLAT));
  // The two galleries: a floor, a rail with balusters, posts; windows behind.
  for (const y of [0.1, 0.2]) {
    add(blk(L, 0.008, 0.05, T, 0, y, 0.025));
    add(blk(L, 0.006, 0.006, K.white, 0, y + 0.05, 0.048, FLAT));
    for (let i = 0; i <= 16; i++) add(blk(0.004, 0.05, 0.004, K.white, -L / 2 + (i * L) / 16, y, 0.048, FLAT));
    for (let i = 0; i <= 4; i++) add(blk(0.008, 0.1, 0.008, T, -L / 2 + (i * L) / 4, y, 0.048, FLAT));
  }
  for (let i = 0; i < 8; i++) {
    const x = -L / 2 + (i + 0.5) * (L / 8);
    for (const y of [0.025, 0.125, 0.225]) add(box(0.03, 0.04, 0.003, i % 3 ? K.window : lit(), x, y + 0.025, 0.004, FLAT));
  }
  add(blk(L, 0.008, 0.06, T, 0, 0.3, 0.02));
  add(P(ridgeRoof(D + 0.06, L + 0.02, 0.11), '#c5523c', 0, 0.3, -D / 2 + 0.01, { r: [0, RIGHT, 0] }));
  for (const x of [-0.16, 0.08]) {
    add(blk(0.04, 0.12, 0.03, K.brick, x, 0.33, -0.08));
    for (const dx of [-0.01, 0.01]) add(post(0.006, 0.006, 0.02, 6, K.pot || '#e0865a', x + dx, 0.45, -0.08, FLAT));
  }
  // Hanging baskets on the lower gallery.
  for (const x of [-0.17, 0.0, 0.17]) {
    add(P(G.dome(0.018, 6, 3), '#5a3a2a', x, 0.085, 0.05, { r: [Math.PI, 0, 0] }));
    add(ball(0.02, '#3fb85a', x, 0.09, 0.05, FLAT));
    for (let k = 0; k < 3; k++) add(ball(0.007, ['#ff8fb0', '#ffcb47', '#d9262c'][k], x + (k - 1) * 0.012, 0.098, 0.064, FLAT, 4, 3));
  }
  // The yard: tables with drinkers.
  for (const [x, z, s] of [[-0.12, 0.13, 1], [0.12, 0.15, 2]]) {
    add(post(0.03, 0.03, 0.006, 10, K.woodDark, x, 0.06, z), post(0.006, 0.006, 0.06, 4, K.woodDark, x, 0, z, FLAT));
    add(post(0.012, 0.01, 0.03, 6, glow('#e8a33a', '#c97a1a', 0.2), x - 0.01, 0.066, z, FLAT), post(0.012, 0.012, 0.006, 6, K.white, x - 0.01, 0.096, z, FLAT));
    for (const dx of [-0.05, 0.05]) add(...personParts(pick(rng(s * 7 + dx * 100), BRIGHT), { head: SKIN[s], x: x + dx, z }));
  }
  return g;
}

/**
 * A costermonger's barrow: two big spoked wheels, a bed heaped with fruit by seed, a striped
 * awning, and the coster himself in a pearly suit (a dark suit sewn all over with white buttons)
 * and a flat cap, calling his prices with one arm up.
 */
export function cxBarrow({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed);
  g.add(blk(0.18, 0.012, 0.09, K.wood, 0, 0.06, 0));
  for (const sz of [-1, 1]) g.add(blk(0.18, 0.024, 0.006, K.woodDark, 0, 0.072, sz * 0.045));
  for (const sx of [-1, 1]) g.add(blk(0.006, 0.024, 0.09, K.woodDark, sx * 0.09, 0.072, 0));
  for (const sz of [-1, 1]) {
    g.add(P(G.tor(0.045, 0.005, 3, 12), K.red, 0.02, 0.05, sz * 0.054, FLAT));
    for (let i = 0; i < 3; i++) g.add(box(0.084, 0.004, 0.004, K.woodDark, 0.02, 0.05, sz * 0.054, { r: [0, 0, (i * Math.PI) / 3], noCast: true }));
    g.add(beam([-0.09, 0.066, sz * 0.03], [-0.16, 0.05, sz * 0.03], 0.006, K.woodDark));
  }
  g.add(beam([0.08, 0.06, 0], [0.08, 0.0, 0], 0.008, K.woodDark));
  // The fruit, in heaps of three kinds.
  const kinds = [['#ff9a3c', '#f08a3c'], ['#e4402e', '#ffb347'], ['#8fd14a', '#6fbf3a'], ['#ffd24d', '#f5c234']];
  for (let h = 0; h < 3; h++) {
    const [a, b] = kinds[(seed + h) % kinds.length];
    const x = -0.055 + h * 0.055;
    for (let i = 0; i < 7; i++) g.add(ball(0.012, i % 2 ? a : b, x + ((i % 3) - 1) * 0.016, 0.084 + (i > 3 ? 0.014 : 0), ((i % 2) - 0.5) * 0.026, FLAT, 5, 4));
  }
  g.add(blk(0.02, 0.016, 0.026, K.paper, 0.075, 0.072, 0.0, { r: [0, 0, 0.4] }));
  // The awning on two poles.
  for (const sx of [-1, 1]) g.add(post(0.003, 0.003, 0.14, 4, K.iron, sx * 0.085, 0.066, -0.04, FLAT));
  const c = pick(Q, ['#d9262c', '#2f7d5c', '#2f6fd0']);
  for (let i = 0; i < 6; i++) g.add(box(0.032, 0.004, 0.1, i % 2 ? K.cream : c, -0.08 + i * 0.032, 0.205, 0.0, { r: [0.22, 0, 0], noCast: true }));
  // The coster in his pearly suit, one arm up, calling.
  const man = group(-0.05, 0, -0.1);
  man.add(...personParts('#26252e', { head: SKIN[seed % 3] }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    man.add(ball(0.004, K.white, Math.sin(a) * 0.026, 0.02 + (i % 4) * 0.02, Math.cos(a) * 0.026, FLAT, 4, 3));
  }
  man.add(P(G.cyl(0.034, 0.03, 0.012, 7), '#5a4a3a', 0, 0.155, 0.004, FLAT), box(0.03, 0.004, 0.02, '#5a4a3a', 0, 0.15, 0.03, FLAT));
  const arm = live(group(0.03, 0.09, 0));
  arm.add(beam([0, 0, 0], [0.012, 0.05, 0.006], 0.011, '#26252e'), ball(0.008, SKIN[seed % 3], 0.014, 0.058, 0.006, FLAT));
  man.add(arm);
  man.rotation.y = 0.6;
  g.add(man);
  g.userData.tick = (env, ph = 0) => {
    arm.rotation.z = -0.3 + Math.sin(env.t * 3 + ph + seed) * 0.35;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- F: the runaway cheese

/**
 * The runaway cheese, in face F's coordinates (it knows the market's place from BOROUGH). A
 * wheel of cheese stands on its edge at the front of the cheese stall. When the face is finished
 * it wobbles, topples off into the aisle and rolls away down the market; the cheesemonger and a
 * customer run after it. It swerves into the apple stall and knocks a cascade of apples out of
 * the crate, rolls on, and comes to rest against the nose of a dog sitting at the end of the
 * aisle, who sniffs it and licks it. It comes round again every `every` seconds.
 */
export function cxCheeseScene({ every = 20 } = {}) {
  const g = group();
  const BX = BOROUGH.x;
  const BZ = BOROUGH.z;
  const FLOOR = 0.007;
  const RW = 0.034;
  const TOP = 0.076;
  const START = [BX - 0.36, BZ - 0.1];
  const LANE = BZ + 0.02;
  // Out of the aisle's east end, across the pavement, to the dog sitting at the kerb.
  const DOG = [BX + 0.6, BZ + 0.02];
  const STOP = BX + 0.5;
  // The wheel: axis along z, so that it rolls along x.
  const wheel = ghost(live(group()));
  wheel.add(fuse('cxRunawayCheese', () => [
    P(G.cyl(RW, RW, 0.022, 14), '#f2c14a', 0, 0, 0, { r: [RIGHT, 0, 0] }),
    P(G.cyl(RW + 0.001, RW + 0.001, 0.006, 14), '#d98a2c', 0, 0, 0, { r: [RIGHT, 0, 0] }),
    box(0.01, 0.006, 0.024, '#d98a2c', 0, RW - 0.002, 0, FLAT),
  ]));
  g.add(wheel);
  // The two who chase it.
  const runners = [
    { f: fuse('cxMonger', () => [...personParts('#2f7d5c', { head: SKIN[1], hat: '#fffaf0' }), box(0.04, 0.06, 0.004, '#fffaf0', 0, 0.06, 0.03, FLAT)]), at: [BX - 0.25, BZ - 0.04], stop: STOP - 0.075, go: 2.2 },
    { f: fuse('cxCustomer', () => [...personParts('#ff8fb0', { head: SKIN[0], hat: '#ffcb47' }), blk(0.026, 0.03, 0.012, K.paper, 0.032, 0.02, 0)]), at: [BX - 0.4, BZ - 0.04], stop: STOP - 0.145, go: 2.5 },
  ];
  for (const r of runners) {
    ghost(r.f);
    r.f.rotation.order = 'YXZ';
    g.add(r.f);
  }
  // The apples: on top of the crate until the wheel hits the stall.
  const APX = BX - 0.1;
  const apples = Array.from({ length: 8 }, (_, i) => {
    const m = ghost(live(ball(0.011, i % 3 ? '#e4402e' : '#ffb347', 0, 0, 0, null, 6, 4)));
    g.add(m);
    return {
      m,
      from: [APX - 0.03 + (i % 4) * 0.02, TOP + 0.05 + (i >> 2) * 0.01, BZ + 0.115],
      to: [APX - 0.09 + i * 0.024, FLOOR + 0.011, BZ + 0.058 + (i % 3) * 0.01],
      lag: i * 0.06,
    };
  });
  // The dog, sitting at the end of the aisle facing the way the cheese comes.
  const dog = ghost(live(group(DOG[0], 0, DOG[1])));
  dog.rotation.y = Math.PI;
  const body = fuse('cxDog', () => dogParts('#f2efe8', '#8a5a3c'));
  dog.add(body);
  g.add(dog);
  span(g, [[BX - 0.42, 0.2, BZ - 0.3], [BX + 0.7, 0.2, BZ + 0.3]]);

  const ROLL = 1.3;
  const V = 0.17;
  const rollEnd = ROLL + (STOP - START[0]) / V;
  const SW = APX;
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const c = s < 0 ? -1 : cycle(s, 0, every);
    // The wheel.
    let x = START[0];
    let y = TOP + RW;
    let z = START[1];
    let spin = 0;
    let rock = 0;
    if (c >= 0.3 && c < 0.9) rock = Math.sin((c - 0.3) * 22) * 0.12 * (c - 0.3) * 2;
    else if (c >= 0.9 && c < ROLL) {
      const k = (c - 0.9) / (ROLL - 0.9);
      z = lerp(START[1], LANE, k);
      y = lerp(TOP + RW, FLOOR + RW, k * k) + Math.sin(k * Math.PI) * 0.02;
      rock = k * 0.4;
    } else if (c >= ROLL) {
      const d = Math.min(STOP - START[0], (c - ROLL) * V);
      x = START[0] + d;
      y = FLOOR + RW;
      // A swerve into the apple stall and back.
      z = LANE + Math.max(0, 1 - Math.abs(x - SW) / 0.09) * 0.05;
      spin = -d / RW;
      if (c > rollEnd) rock = Math.sin((c - rollEnd) * 14) * 0.1 * Math.max(0, 1 - (c - rollEnd) * 1.5);
    }
    wheel.position.set(x, y, z);
    wheel.rotation.set(rock, 0, spin + (c >= ROLL && c < rollEnd ? 0 : 0));
    // The apples.
    const hit = ROLL + (SW - START[0]) / V;
    for (const a of apples) {
      const k = clamp01((c - hit - a.lag) / 0.7);
      if (c < 0 || k <= 0) {
        a.m.position.set(...a.from);
        continue;
      }
      const bounce = Math.abs(Math.sin(k * Math.PI * 2.2)) * 0.05 * (1 - k);
      a.m.position.set(lerp(a.from[0], a.to[0], k), lerp(a.from[1], a.to[1], Math.min(1, k * 1.4)) + bounce, lerp(a.from[2], a.to[2], Math.min(1, k * 1.6)));
    }
    // The runners: off after it, to a stop behind it, then a scratch of the head.
    for (const r of runners) {
      const d = c < r.go ? 0 : Math.min(r.stop - r.at[0], (c - r.go) * 0.16);
      const moving = c >= r.go && d < r.stop - r.at[0];
      r.f.position.set(r.at[0] + d, moving ? Math.abs(Math.sin(d * 50)) * 0.012 : 0, r.at[1]);
      r.f.rotation.set(moving ? 0.12 : 0, c >= r.go ? RIGHT : RIGHT + Math.sin(env.t * 0.8 + r.go) * 0.5, 0);
    }
    // The dog: sits and wags; sniffs when the cheese arrives, then licks it.
    const near = c > rollEnd - 0.6;
    body.rotation.z = near ? -0.1 - Math.abs(Math.sin(c * (c > rollEnd + 0.8 ? 9 : 3))) * 0.1 : 0;
    dog.position.y = 0;
    dog.rotation.x = 0;
    body.position.x = 0;
    dog.rotation.y = Math.PI + (near ? 0 : Math.sin(env.t * 0.9 + ph) * 0.3);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ D: The Pub (a still life)

/** The dartboard on face D: its foot, its radius and how far it leans back (the darts scene aims at it). */
const DART = { x: -0.45, z: -0.58, R: 0.26, tilt: 0.32, every: 20 };
const BEER = '#e0902c';
const BEERDARK = '#b8641e';
const FOAM = '#fff6e0';
const BRASS = '#e6b04a';
const glassShell = () => mat('#e8f6fb', { transparent: true, opacity: 0.28, depthWrite: false });

/**
 * A pint of bitter in a nonic glass: amber beer darkening toward the foot, a thick creamy head
 * standing proud of the rim, the bulge near the top, droplets on the outside, bubbles rising.
 * It stands on a round beer mat. 0.64 tall: the face's subject.
 */
export function cxPint() {
  const g = group();
  const R = 0.19;
  const H = 0.58;
  g.add(post(R + 0.07, R + 0.07, 0.012, 24, '#2f6fd0', 0, 0, 0));
  g.add(post(R + 0.05, R + 0.05, 0.014, 24, '#fffaf0', 0, 0, 0, FLAT));
  g.add(P(G.tor(R + 0.035, 0.006, 3, 24), '#d9262c', 0, 0.014, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const y0 = 0.014;
  // The nonic glass: [radius, height] as fractions of R and H; the beer follows it just inside.
  const shape = [[0.8, 0], [0.82, 0.05], [0.86, 0.45], [0.95, 0.8], [1.04, 0.86], [0.99, 0.93], [1.0, 1]];
  const at = (f) => {
    for (let i = 1; i < shape.length; i++) {
      const [r1, y1] = shape[i];
      const [r0, y0_] = shape[i - 1];
      if (f <= y1) return r0 + (r1 - r0) * ((f - y0_) / (y1 - y0_));
    }
    return 1;
  };
  const lathe = (fs, k) => fs.map((f) => [mm(at(f) * R * k), mm(f * H)]);
  g.add(P(turned([[0, 0], ...shape.map(([r, f]) => [mm(r * R), mm(f * H)])], 24), glassShell(), 0, y0, 0, FLAT));
  g.add(P(G.tor(mm(R), 0.005, 3, 24), '#f4fbfd', 0, y0 + H, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(post(R * 0.8, R * 0.8, 0.05 * H, 20, '#cfe9f1', 0, y0, 0, FLAT));
  // The beer, darker in the foot.
  g.add(P(turned([[0, 0.05 * H], ...lathe([0.05, 0.3], 0.93), [0, mm(0.3 * H)]], 20), BEERDARK, 0, y0, 0));
  g.add(P(turned([[0, mm(0.3 * H)], ...lathe([0.3, 0.45, 0.6, 0.8, 0.84], 0.93), [0, mm(0.84 * H)]], 20), glow(BEER, '#ff9a2c', 0.18), 0, y0, 0));
  // The head: creamy, standing proud of the rim in a soft dome, lumpy on top, one drip down the side.
  const head = [[0, 0.84 * H], [at(0.84) * R * 0.93, 0.84 * H], [at(0.93) * R * 0.96, 0.93 * H], [R * 1.0, H + 0.012], [R * 0.96, H + 0.05], [R * 0.78, H + 0.085], [R * 0.42, H + 0.102], [0, H + 0.106]];
  g.add(P(turned(head.map(([r, y]) => [mm(r), mm(y)]), 22), FOAM, 0, y0, 0));
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39;
    const r = R * (0.2 + (i % 3) * 0.22);
    g.add(ball(0.03 + (i % 2) * 0.012, '#fff9ea', Math.sin(a) * r, y0 + H + 0.1 - (r / R) ** 2 * 0.08, Math.cos(a) * r, { s: [1, 0.4, 1], noCast: true }, 8, 4));
  }
  const drip = bar([[R * 1.0, H + 0.02, 0.0], [R * 1.012, H - 0.005, 0.0], [at(0.95) * R + 0.008, H * 0.95, 0.0], [at(0.9) * R + 0.008, H * 0.9, 0.0]], 0.009, { sides: 6, seg: 8 });
  g.add(P(drip, FOAM, 0, y0, 0, { r: [0, 0.35, 0], noCast: true }));
  // Condensation, and a long highlight down the glass.
  for (let i = 0; i < 16; i++) {
    const a = i * 2.39 + 0.3;
    const f = 0.08 + (((i * 37) % 100) / 100) * 0.7;
    const r = at(f) * R + 0.004;
    g.add(P(G.sph(0.007, 5, 4), '#ffffff', Math.sin(a) * r, y0 + f * H, Math.cos(a) * r, { s: [1, 1.5, 1], noCast: true }));
  }
  const hl = (f0, f1, a, w) => beam([Math.sin(a) * (at(f0) * R + 0.003), y0 + f0 * H, Math.cos(a) * (at(f0) * R + 0.003)], [Math.sin(a) * (at(f1) * R + 0.003), y0 + f1 * H, Math.cos(a) * (at(f1) * R + 0.003)], w, '#ffffff');
  g.add(hl(0.1, 0.42, -0.6, 0.005));
  const bubbles = live(group());
  for (let i = 0; i < 6; i++) bubbles.add(P(G.sph(0.008, 5, 4), '#ffe9b0', Math.sin(i * 2.1) * R * 0.45, 0, Math.cos(i * 2.1) * R * 0.45, FLAT));
  g.add(bubbles);
  g.userData.tick = (env, ph = 0) => {
    bubbles.children.forEach((b, i) => {
      b.position.y = y0 + 0.05 + ((env.t * 0.06 + i * 0.13 + ph) % 1) * (H * 0.76);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A half of lager in a dimpled mug with its glass handle, on a square mat. 0.34 tall. */
export function cxHalf() {
  const g = group();
  const R = 0.11;
  const H = 0.3;
  g.add(blk(0.3, 0.01, 0.3, '#2f7d5c', 0, 0, 0));
  g.add(blk(0.26, 0.012, 0.26, '#ffcb47', 0, 0, 0, FLAT));
  g.add(post(R * 0.96, R * 0.96, H * 0.78, 16, glow('#ffd257', '#ffb000', 0.2), 0, 0.03, 0));
  g.add(post(R * 0.96, R * 0.96, 0.03, 16, FOAM, 0, 0.03 + H * 0.78, 0));
  g.add(P(G.dome(R * 0.95, 14, 3), FOAM, 0, 0.06 + H * 0.78, 0, { s: [1, 0.25, 1] }));
  g.add(post(R + 0.006, R, H, 16, glassShell(), 0, 0.012, 0, FLAT));
  g.add(post(R * 0.94, R * 0.94, 0.02, 16, '#cfe9f1', 0, 0.012, 0, FLAT));
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 10; i++) {
      const a = ((i + (row % 2) * 0.5) / 10) * TAU;
      g.add(P(G.sph(0.016, 6, 4), '#f2fbff', Math.sin(a) * (R + 0.004), 0.05 + row * 0.055, Math.cos(a) * (R + 0.004), { s: [1, 1, 0.35], r: [0, a, 0], noCast: true }));
    }
  }
  g.add(P(G.tor(0.07, 0.016, 5, 12, Math.PI), '#e8f6fb', R + 0.01, 0.16, 0, { r: [0, 0, -RIGHT], noCast: true }));
  return g;
}

/**
 * The beer engine: a mahogany plinth, a brass drip tray, three tall pump handles each wearing a
 * clip of its own shape and colour (a shield, an oval, a crown), one pulled as if pouring into
 * the glass under its spout. 0.6 tall.
 */
export function cxBeerPumps() {
  const g = group();
  g.add(blk(0.7, 0.1, 0.18, K.mahoganyDark, 0, 0, 0));
  g.add(blk(0.72, 0.014, 0.2, K.mahogany, 0, 0.1, 0));
  g.add(blk(0.6, 0.02, 0.1, BRASS, 0, 0.0, 0.14));
  for (let i = 0; i < 5; i++) g.add(blk(0.56, 0.004, 0.006, '#b8862e', 0, 0.02, 0.1 + i * 0.02, FLAT));
  const clips = [
    ['#d9262c', (c) => [P(shieldGeo(), c, 0, 0, 0, { s: [2, 2.2, 1] })]],
    ['#2f7d5c', (c) => [P(G.cyl(0.05, 0.05, 0.012, 14), c, 0, 0, 0, { r: [RIGHT, 0, 0], s: [0.8, 1, 1.25] })]],
    ['#1f3f7a', (c) => [blk(0.09, 0.08, 0.012, c, 0, -0.04, 0), ...[-0.03, 0, 0.03].map((x) => cone(0.014, 0.03, 4, K.gold, x, 0.05, 0, FLAT))]],
  ];
  clips.forEach(([c, make], i) => {
    const x = -0.22 + i * 0.22;
    g.add(post(0.03, 0.036, 0.04, 10, BRASS, x, 0.114, 0));
    const handle = group(x, 0.154, 0);
    handle.rotation.x = i === 1 ? -0.5 : 0;
    handle.add(P(turned([[0, 0], [0.016, 0], [0.012, 0.06], [0.018, 0.2], [0.022, 0.32], [0.016, 0.38], [0.024, 0.41], [0, 0.43]], 8), i === 2 ? '#2b2530' : K.mahogany));
    const clip = group(0, 0.3, 0.024, ...make(c));
    clip.add(P(G.cyl(0.03, 0.03, 0.014, 12), K.cream, 0, 0.0, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
    clip.add(P(G.cyl(0.016, 0.016, 0.016, 10), [K.gold, '#d9262c', '#ffffff'][i], 0, 0.0, 0.006, { r: [RIGHT, 0, 0], noCast: true }));
    handle.add(clip);
    g.add(handle);
    g.add(beam([x, 0.09, 0.09], [x, 0.07, 0.13], 0.014, BRASS));
  });
  g.add(post(0.04, 0.034, 0.1, 10, glassShell(), 0, 0.02, 0.14, FLAT), post(0.033, 0.03, 0.06, 10, glow(BEER, '#ff9a2c', 0.18), 0, 0.022, 0.14));
  return g;
}

/** A packet of crisps torn open on its side, crisps spilling over the bar, one bitten. Colour by seed. */
export function cxCrisps({ seed = 2 } = {}) {
  const g = group();
  const c = ['#d9262c', '#2fb85a', '#2f6fd0'][seed % 3];
  const bag = group(0, 0.05, 0);
  bag.rotation.set(0, 0.4, 0);
  bag.add(P(G.sph(1, 16, 8), c, 0, 0, 0, { s: [0.19, 0.055, 0.12] }));
  bag.add(P(G.sph(1, 12, 6), K.white, -0.02, 0.006, 0, { s: [0.06, 0.052, 0.118], r: [0, 0.5, 0] }));
  for (let i = 0; i < 7; i++) bag.add(box(0.03, 0.01, 0.026, c, -0.19, 0.0, -0.075 + i * 0.025, { r: [0, 0, i % 2 ? 0.25 : -0.25] }));
  for (let i = 0; i < 6; i++) bag.add(box(0.012, 0.022, 0.012, c, 0.19, -0.005 + (i % 2) * 0.012, -0.1 + i * 0.04, { r: [0, 0, 0.3] }));
  bag.add(P(G.sph(1, 8, 4), '#c9ced8', 0.17, 0.0, 0, { s: [0.04, 0.035, 0.12] }));
  bag.add(P(G.cyl(0.05, 0.05, 0.006, 12), K.white, 0, 0.048, 0, FLAT), P(G.cyl(0.03, 0.03, 0.007, 10), K.yellow, 0, 0.049, 0, FLAT));
  g.add(bag);
  const crisp = (x, z, a, s = 1) => P(G.sph(mm(0.03 * s), 7, 3), a > 0 ? '#f3d27a' : '#e9bd52', x, 0.01 + Math.abs(a) * 0.02, z, { s: [1, 0.25, 0.75], r: [a, a * 5, -a * 0.8] });
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    const r = 0.06 + (i % 5) * 0.035;
    g.add(crisp(0.24 + Math.cos(a) * r, 0.1 + Math.sin(a) * r * 0.8, (i % 5) * 0.22 - 0.44, 0.8 + (i % 4) * 0.12));
  }
  return g;
}

/** Pie and mash: a blue-rimmed plate, a crimped pie with fork marks, two scoops of mash, green liquor, a fork. */
export function cxPieMash() {
  const g = group();
  g.add(post(0.26, 0.2, 0.024, 24, K.white, 0, 0, 0));
  g.add(P(G.tor(0.235, 0.008, 3, 24), '#2f6fd0', 0, 0.024, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(polySlab([[-0.2, 0.06], [-0.06, 0.18], [0.12, 0.17], [0.2, 0.06], [0.1, -0.02], [-0.1, -0.02]], 0.024, 0.01, true), '#7fcf6a', 0, 0, 0, FLAT));
  g.add(post(0.12, 0.11, 0.05, 18, '#c98a3c', -0.04, 0.024, -0.06));
  g.add(P(G.dome(0.115, 16, 3), '#e8a64a', -0.04, 0.072, -0.06, { s: [1, 0.3, 1] }));
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    g.add(ball(0.014, '#d9963c', -0.04 + Math.sin(a) * 0.115, 0.07, -0.06 + Math.cos(a) * 0.115, FLAT, 5, 3));
  }
  for (const dx of [-0.03, 0.0, 0.03]) g.add(box(0.006, 0.004, 0.05, '#b8742a', -0.04 + dx, 0.1, -0.06, FLAT));
  for (const [x, z] of [[0.11, 0.0], [0.07, 0.11]]) {
    g.add(P(G.dome(0.06, 10, 4), '#fff3d0', x, 0.026, z));
    g.add(P(G.tor(0.03, 0.008, 3, 10), '#f4e2b8', x, 0.05, z, { r: [RIGHT, 0, 0], noCast: true }));
  }
  const fork = group(0.32, 0.006, 0.02);
  fork.rotation.y = 0.3;
  fork.add(box(0.03, 0.006, 0.22, '#c9ced8', 0, 0, 0));
  for (const i of [-1.5, -0.5, 0.5, 1.5]) fork.add(box(0.006, 0.006, 0.07, '#c9ced8', i * 0.01, 0, -0.14));
  g.add(fork);
  return g;
}

/**
 * The dartboard, leaning back against a cask: twenty black and cream sectors, the red and green
 * doubles and trebles, the bull, a wire ring. Stand it on DART's foot (cxDartsScene aims at it).
 */
export function cxDartboard() {
  const g = group();
  const { R, tilt } = DART;
  const cask = group(0, 0, -0.235);
  cask.add(P(turned([[0, 0], [0.11, 0], [0.13, 0.1], [0.135, 0.18], [0.13, 0.26], [0.11, 0.36], [0, 0.36]], 14), K.wood));
  for (const [y, r] of [[0.04, 0.12], [0.18, 0.136], [0.32, 0.122]]) cask.add(P(G.tor(r, 0.008, 3, 14), K.iron, 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cask);
  const board = group();
  board.rotation.x = -tilt;
  const CY = R + 0.03;
  board.add(P(G.cyl(R + 0.03, R + 0.03, 0.04, 24), '#2b2530', 0, CY, -0.02, { r: [RIGHT, 0, 0] }));
  const N = 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const dark = i % 2 === 0;
    const wedge = (r, color, dz) => P(G.cyl(r, r, 0.004, 1, TAU / N), color, 0, CY, dz, { r: [RIGHT, a, 0], noCast: true });
    board.add(wedge(R * 0.98, dark ? '#d9262c' : '#2f9a5c', 0.002));
    board.add(wedge(R * 0.9, dark ? '#26252e' : '#f3e6c4', 0.0032));
    board.add(wedge(R * 0.62, dark ? '#d9262c' : '#2f9a5c', 0.0044));
    board.add(wedge(R * 0.56, dark ? '#26252e' : '#f3e6c4', 0.0056));
  }
  board.add(P(G.cyl(R * 0.1, R * 0.1, 0.004, 12), '#2f9a5c', 0, CY, 0.0068, { r: [RIGHT, 0, 0], noCast: true }));
  board.add(P(G.cyl(R * 0.045, R * 0.045, 0.004, 10), '#d9262c', 0, CY, 0.008, { r: [RIGHT, 0, 0], noCast: true }));
  for (const r of [0.99, 0.9, 0.62, 0.56]) board.add(P(G.tor(R * r, 0.0025, 3, 24), '#c9ced8', 0, CY, 0.008, FLAT));
  g.add(board);
  return g;
}

/** Where a point (u, v) on the board's face (from its centre, +v up the board) lies in face D's coordinates. */
function boardPoint(u, v, lift = 0) {
  const { x, z, R, tilt } = DART;
  const y = R + 0.03 + v;
  const zz = 0.008 + lift;
  return [x + u, y * Math.cos(tilt) + zz * Math.sin(tilt), z - y * Math.sin(tilt) + zz * Math.cos(tilt)];
}

/** The quiz sheet: answer lines and red ticks (no letters), a pencil stub, a crumpled sheet. */
export function cxQuiz() {
  const g = group();
  const page = group(0, 0.004, 0);
  page.rotation.y = -0.25;
  page.add(box(0.3, 0.004, 0.4, K.paper, 0, 0, 0));
  for (let i = 0; i < 10; i++) {
    const z = -0.16 + i * 0.034;
    page.add(box(0.2, 0.002, 0.006, '#9aa7bd', 0.02, 0.003, z, FLAT));
    page.add(box(0.012, 0.002, 0.004, '#26252e', -0.11, 0.003, z, FLAT));
    if (i % 3 !== 1) page.add(box(0.06 + (i % 4) * 0.03, 0.002, 0.004, '#3a3f55', -0.03 + (i % 2) * 0.02, 0.0035, z - 0.002, FLAT));
    if (i % 2 === 0) page.add(beam([0.12, 0.004, z], [0.128, 0.004, z + 0.008], 0.003, K.red), beam([0.128, 0.004, z + 0.008], [0.145, 0.004, z - 0.012], 0.003, K.red));
  }
  g.add(page);
  const pencil = group(0.18, 0.012, 0.1);
  pencil.rotation.set(0, 0.8, RIGHT);
  pencil.add(post(0.012, 0.012, 0.1, 6, '#ffcb47', 0, 0, 0), cone(0.012, 0.026, 6, '#f1d9b0', 0, 0.113, 0), cone(0.004, 0.008, 6, '#26252e', 0, 0.124, 0, FLAT));
  pencil.add(post(0.013, 0.013, 0.012, 6, '#c9ced8', 0, -0.012, 0, FLAT), post(0.012, 0.012, 0.014, 6, '#ff8fb0', 0, -0.026, 0, FLAT));
  g.add(pencil);
  g.add(P(G.ico(0.04, 1), K.paper, -0.2, 0.035, 0.14, { s: [1, 0.85, 1] }));
  return g;
}

/**
 * The last-orders bell: a brass bell under a mahogany bracket on a turned post, its rope hanging.
 * After the darts it swings and rings out (the same clock as cxDartsScene).
 */
export function cxBell() {
  const g = group();
  g.add(post(0.07, 0.08, 0.03, 12, K.mahoganyDark, 0, 0, 0));
  g.add(P(turned([[0, 0], [0.03, 0], [0.024, 0.04], [0.028, 0.1], [0.022, 0.2], [0.026, 0.3], [0.022, 0.4], [0.03, 0.44], [0, 0.45]], 8), K.mahogany, 0, 0.03, 0));
  g.add(blk(0.2, 0.03, 0.04, K.mahogany, 0.08, 0.46, 0));
  g.add(P(G.cone(0.02, 0.05, 4), K.mahogany, 0.17, 0.445, 0, { r: [Math.PI, 0, 0] }));
  g.add(beam([0.012, 0.33, 0], [0.09, 0.455, 0], 0.016, K.mahoganyDark, {}), P(G.tor(0.03, 0.005, 3, 10, Math.PI), BRASS, 0.04, 0.43, 0.022, FLAT));
  const bell = live(group(0.12, 0.46, 0));
  bell.add(P(turned([[0, -0.12], [0.07, -0.12], [0.065, -0.1], [0.05, -0.07], [0.042, -0.03], [0.036, -0.01], [0, -0.005]], 14), glow(BRASS, '#c98a1a', 0.3)));
  bell.add(post(0.008, 0.008, 0.008, 6, BRASS, 0, -0.008, 0, FLAT));
  bell.add(ball(0.012, '#8a5a2a', 0, -0.125, 0, FLAT));
  const rope = live(group(0, -0.125, 0));
  rope.add(beam([0, 0, 0], [0, -0.16, 0.0], 0.007, '#f1e3c2'), ball(0.014, '#f1e3c2', 0, -0.17, 0, FLAT));
  bell.add(rope);
  g.add(bell);
  const rings = [0, 1, 2].map(() => {
    const r = ghost(live(P(G.tor(0.1, 0.006, 4, 20), glow('#ffe27a', '#ffb300', 0.9), 0.12, 0.4, 0, { r: [RIGHT, 0, 0], noCast: true })));
    r.receiveShadow = false;
    r.visible = false;
    g.add(r);
    return r;
  });
  span(g, [[-0.3, 0.6, -0.3], [0.4, 0.6, 0.3]]);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const c = s < 0 ? -1 : cycle(s, 0, DART.every);
    const RING = 5.6;
    const on = c >= RING && c < RING + 2.6;
    const amp = on ? Math.sin(((c - RING) / 2.6) * Math.PI) : 0;
    bell.rotation.z = on ? Math.sin((c - RING) * 9) * 0.45 * amp : Math.sin(env.t * 0.7 + ph) * 0.02;
    rope.rotation.z = -bell.rotation.z * 0.6;
    rings.forEach((r, k) => {
      const u = c - RING - 0.2 - k * 0.5;
      r.visible = on && u > 0 && u < 1.2;
      if (!r.visible) return;
      r.scale.setScalar(0.5 + u * 1.6);
      r.position.y = 0.4 + u * 0.08;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The pub cat: a ginger tom curled asleep on a folded bar towel, tail round his nose, breathing.
 * After the bell he opens one eye, has a look, and shuts it again.
 */
export function cxPubCat() {
  const g = group();
  g.add(blk(0.34, 0.02, 0.26, '#fffaf0', 0, 0, 0));
  for (const z of [-0.09, 0.09]) g.add(blk(0.34, 0.004, 0.022, '#2f6fd0', 0, 0.02, z, FLAT));
  const C = '#f08a3c';
  const D = '#b8561e';
  const W = '#fff6ea';
  const y = 0.02;
  // The body, curled: a round back with stripes wrapping over it, a white chest toward the head.
  g.add(P(G.sph(1, 14, 8), C, -0.01, y + 0.052, -0.01, { s: [0.115, 0.062, 0.088] }));
  for (let i = 0; i < 5; i++) {
    const x = -0.08 + i * 0.033;
    const k = Math.sqrt(Math.max(0.15, 1 - (((x + 0.01) / 0.115) ** 2)));
    g.add(P(G.tor(0.062, 0.005, 3, 10, Math.PI), D, x, y + 0.052, -0.01, { s: [1.38 * k, 1.0 * k, 1], r: [0, RIGHT, 0], noCast: true }));
  }
  g.add(P(G.sph(1, 10, 6), W, 0.07, y + 0.04, 0.03, { s: [0.04, 0.04, 0.045] }));
  // Front paws tucked, white socks.
  for (const dz of [0.02, 0.055]) g.add(P(G.sph(1, 8, 4), W, 0.11, y + 0.014, dz, { s: [0.028, 0.016, 0.018] }));
  // The head, resting on the paws: ears, a white muzzle, a pink nose, whiskers.
  const hx = 0.105;
  const hy = y + 0.05;
  const hz = 0.05;
  g.add(P(G.sph(0.05, 12, 8), C, hx, hy, hz, { s: [1, 0.86, 1.05] }));
  for (const sz of [-1, 1]) {
    g.add(cone(0.02, 0.036, 4, C, hx - 0.005, hy + 0.045, hz + sz * 0.028, { r: [sz * 0.25, 0, -0.2], noCast: true }));
    g.add(cone(0.011, 0.022, 4, '#ff9fc4', hx + 0.002, hy + 0.042, hz + sz * 0.028, { r: [sz * 0.25, 0, -0.2], noCast: true }));
  }
  for (const dz of [-0.016, 0.016]) g.add(box(0.03, 0.005, 0.004, D, hx - 0.01, hy + 0.035, hz + dz * 0.6, { r: [0, 0, 0.1], noCast: true }));
  g.add(P(G.sph(1, 8, 5), W, hx + 0.04, hy - 0.012, hz, { s: [0.02, 0.018, 0.03] }));
  g.add(P(G.sph(0.007, 5, 4), '#ff7fa8', hx + 0.058, hy - 0.002, hz, FLAT));
  for (const sz of [-1, 1]) for (const dy of [-0.004, 0.004]) g.add(beam([hx + 0.05, hy - 0.01, hz + sz * 0.02], [hx + 0.065, hy - 0.01 + dy * 2, hz + sz * 0.065], 0.0025, '#ffffff'));
  // Eyes: one stays shut, the other is the one that opens.
  const ex = hx + 0.044;
  const ey = hy + 0.012;
  g.add(box(0.004, 0.004, 0.02, '#3d2b35', ex, ey, hz - 0.022, { r: [0.25, 0, 0], noCast: true }));
  const lid = live(box(0.004, 0.004, 0.02, '#3d2b35', ex, ey, hz + 0.022, { r: [-0.25, 0, 0], noCast: true }));
  const eye = live(group(ex, ey, hz + 0.022));
  eye.add(P(G.sph(0.011, 8, 6), '#c6e84a', 0, 0, 0, { s: [0.5, 1, 1], noCast: true }), box(0.004, 0.016, 0.004, '#26252e', 0.005, 0, 0, FLAT));
  g.add(lid, eye);
  // The tail, round the front of him with a dark tip.
  g.add(P(bar([[-0.12, y + 0.025, -0.03], [-0.1, y + 0.02, 0.07], [-0.02, y + 0.02, 0.1], [0.06, y + 0.022, 0.1], [0.1, y + 0.024, 0.09]], 0.017, { sides: 6, seg: 16 }), C, 0, 0, 0));
  g.add(P(G.sph(1, 8, 5), D, 0.11, y + 0.024, 0.088, { s: [0.025, 0.018, 0.019] }));
  for (const x of [-0.07, 0.0]) g.add(P(G.tor(0.018, 0.005, 3, 8), D, x, y + 0.022, 0.099, { r: [0, RIGHT, 0], noCast: true }));
  const belly = live(P(G.sph(1, 10, 6), C, -0.03, y + 0.07, -0.03, { s: [0.08, 0.045, 0.06] }));
  g.add(belly);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const c = s < 0 ? -1 : cycle(s, 0, DART.every);
    const open = c >= 7.2 && c < 9.4 && !(c > 8.2 && c < 8.35);
    eye.visible = open;
    lid.visible = !open;
    belly.scale.y = 0.045 * (1 + Math.sin(env.t * 1.6 + ph) * 0.12);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Last orders, in face D's coordinates: three darts come in over the bar one after another and
 * stick in the board; the third lands exactly on the first and splits it, its halves dropping to
 * the bar. (The bell and the cat keep the same clock: see cxBell and cxPubCat.)
 */
export function cxDartsScene() {
  const g = group();
  const LEN = 0.22;
  const tints = ['#d9262c', '#2f6fd0', '#ffcb47'];
  // A dart along +z with its tip at z = LEN.
  const make = (k) => ghost(fuse(`cxDart|${k}`, () => [
    P(G.cone(0.008, 0.04, 6), '#c9ced8', 0, 0, LEN - 0.02, { r: [RIGHT, 0, 0] }),
    P(G.cyl(0.016, 0.013, 0.08, 8), '#9aa7bd', 0, 0, LEN - 0.08, { r: [RIGHT, 0, 0] }),
    P(G.cyl(0.006, 0.006, 0.09, 6), '#26252e', 0, 0, 0.07, { r: [RIGHT, 0, 0] }),
    box(0.075, 0.004, 0.06, tints[k], 0, 0, 0.03, FLAT),
    box(0.004, 0.075, 0.06, tints[k], 0, 0, 0.03, FLAT),
  ]));
  const darts = [0, 1, 2].map((k) => {
    const d = make(k);
    d.visible = false;
    g.add(d);
    return d;
  });
  const halves = [-1, 1].map((sx) => {
    const h = ghost(fuse(`cxDartHalf|${sx}`, () => [
      P(G.cyl(0.006, 0.006, 0.07, 6), '#26252e', 0, 0, 0.05, { r: [RIGHT, 0, 0] }),
      box(0.0375, 0.004, 0.06, tints[0], sx * 0.019, 0, 0.03, FLAT),
      box(0.004, 0.075, 0.06, tints[0], 0, 0, 0.03, FLAT),
    ]));
    h.visible = false;
    h.rotation.order = 'YXZ';
    g.add(h);
    return h;
  });
  const HITS = [[0.012, 0.01], [0.0, DART.R * 0.59], [0.012, 0.01]];
  const FROM = [[-0.2, 0.7, 0.9], [-0.32, 0.74, 0.9], [-0.26, 0.68, 0.9]];
  const T0 = [0.6, 1.9, 3.2];
  const FLY = 0.55;
  const Z = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  const n = new THREE.Vector3(0, Math.sin(DART.tilt), Math.cos(DART.tilt));
  const tail = new THREE.Vector3();
  span(g, [[-0.75, 0.7, -0.75], [0.0, 0.7, 1.0]]);
  const place = (o, x, y, z, ax, ay, az) => {
    o.position.set(x, y, z);
    dir.set(ax, ay, az).normalize();
    o.quaternion.setFromUnitVectors(Z, dir);
  };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = s < 0 ? -1 : cycle(s, 0, DART.every);
    darts.forEach((d, k) => {
      d.visible = c >= T0[k] && !(k === 0 && c >= T0[2] + FLY);
      if (!d.visible) return;
      // Stuck, the tip sinks 0.012 into the board and the dart stands out along its normal.
      const hit = boardPoint(HITS[k][0], HITS[k][1], -0.012);
      tail.set(hit[0], hit[1], hit[2]).addScaledVector(n, LEN);
      const k01 = clamp01((c - T0[k]) / FLY);
      if (k01 >= 1) {
        place(d, tail.x, tail.y, tail.z, -n.x, -n.y, -n.z);
        return;
      }
      const f = FROM[k];
      const lift = 0.12;
      const px = lerp(f[0], tail.x, k01);
      const py = lerp(f[1], tail.y, k01) + Math.sin(k01 * Math.PI) * lift;
      const pz = lerp(f[2], tail.z, k01);
      place(d, px, py, pz, tail.x - f[0], tail.y - f[1] + Math.cos(k01 * Math.PI) * Math.PI * lift, tail.z - f[2]);
    });
    const u = c - (T0[2] + FLY);
    halves.forEach((h, i) => {
      h.visible = c >= 0 && u >= 0;
      if (!h.visible) return;
      const hit = boardPoint(HITS[0][0], HITS[0][1], 0.06);
      const k = clamp01(u / 0.7);
      const sx = i ? 1 : -1;
      const land = [hit[0] + sx * 0.07, 0.006, DART.z + 0.15 + i * 0.05];
      h.position.set(lerp(hit[0], land[0], k), lerp(hit[1], land[1], k * k) + Math.sin(k * Math.PI) * 0.05, lerp(hit[2], land[2], k));
      h.rotation.set(0, sx * 0.6 + k * 1.2, k * RIGHT * sx);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
