// London: south2. Props are built the way docs/modelling.md says; see docs/london.md for what belongs here.
//
// South of the River's other half: B Brixton (the railway viaduct with its arches, the market,
// the domed cinema, the windmill on the hill, murals, the lido, a sound system), F Strawberries &
// Cream (a still life of Wimbledon on a cloth mown in stripes) and D Richmond Park (the red deer
// under the old oaks, bracken, the azaleas round the pond, parakeets, the far dome). Every kind
// starts with `sx`; the faces are laid out in tools/city/london_faces/sx.py.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, pierced, turned, squareDome, bar, ridgeRoof, polySlab, archWall, cornice, railing } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, along, span,
  flight, perched, burst, burstPose, lerp, cycle, dogParts, trot, runAlong,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
/** A box by its centre. */
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 7, h = 5) => P(G.sph(mm(r), w, h), c, x, y, z, o);
const R3 = (pts) => pts.map(([a, b]) => [mm(a), mm(b)]);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A round rod `r` thick from a to b ([x, y, z] each). */
function rod(a, b, r, color, seg = 5, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(mm(r), mm(r), mm(length), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A tapering rod from a (radius ra) to b (radius rb). */
function limb(a, b, ra, rb, color, seg = 5) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(mm(rb), mm(ra), mm(length), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A flat ribbon `w` wide through [x, y, z] points, lying as flat as its course lets it. */
function ribbon(points, w, color, t = 0.004) {
  const out = [];
  const side = new THREE.Vector3();
  const along3 = new THREE.Vector3();
  const up = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay, az] = points[i];
    const [bx, by, bz] = points[i + 1];
    along3.set(bx - ax, by - ay, bz - az);
    const length = along3.length();
    along3.normalize();
    side.set(-along3.z, 0, along3.x).normalize();
    up.crossVectors(side, along3).normalize();
    const m = P(G.box(mm(w), mm(t), mm(length + t)), color, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    m4.makeBasis(side, up, along3);
    m.quaternion.setFromRotationMatrix(m4);
    out.push(m);
  }
  return out;
}

/** A wall skin with real openings and a dark plate behind them; the frame's +z looks out of the wall. */
function skin(w, h, holes, color, { t = 0.01, dark = '#3d4a6a', crown = null, x = 0, y = 0 } = {}) {
  return [
    P(pierced(mm(w), mm(h), t, holes, crown), color, x, y, -t),
    box(w - 0.008, h - 0.008, 0.004, dark, x, y + h / 2, -t - 0.003, FLAT),
  ];
}

function rng(seed) {
  let a = (Math.imul((seed | 0) + 131, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];

const K = {
  // Wimbledon: grass, white lines, strawberries, cream, purple and green, straw, silver
  grass: '#5cc04a', grassDark: '#47a83c', chalk: '#fffaf0', berry: '#e8283a', berryDark: '#c41c33', berryLight: '#f5474f',
  seed: '#ffe27a', calyx: '#3fa34a', calyxDark: '#2b8a3c', cream: '#fff4d8', creamShade: '#f4e3bd', china: '#fbf7ef',
  chinaShade: '#e9e2d4', purple: '#5d2a8c', purpleLight: '#7a45b0', wgreen: '#1f7a3d', straw: '#ecc867', strawDark: '#cfa548',
  strawLight: '#f6dc8c', silver: '#dfe3ec', silverDark: '#b4bccb', ball: '#d8ec3a', ballDark: '#bcd42a', felt: '#fffaf0',
  tarp: '#2f7d4a', tarpDark: '#23633a', tarpLight: '#3f9a5c', wood: '#c9925e', woodDark: '#8e5a36', gut: '#fff6e0',
  grip: '#fffaf0', gripDark: '#e6dccb',
  // Brixton: London stock brick, railway iron, market colours
  brick: '#c9935c', brickShade: '#ad7a48', brickDark: '#8c5d36', brickRed: '#c5523c', brickRedShade: '#a8432f',
  iron: '#2f6b8a', ironDark: '#234f68', ironLight: '#4a8fb0', track: '#5a5060', ballast: '#9d8f87', rail: '#c9c4d0',
  train: '#2fa36b', trainDark: '#23805a', trainNose: '#ffcb47', copper: '#4fb59a', copperDark: '#3a917b',
  stucco: '#fff1d6', stuccoShade: '#ecdcbc', water: '#7fd6f0', waterDeep: '#4fbde0', tile: '#f4fbff',
  // Richmond: oak, bracken, deer
  bark: '#7a5a42', barkDark: '#5a4030', barkLight: '#9a7a5a', oak: '#4fa83a', oakDark: '#3a8f30', oakLight: '#78c24a',
  oakGold: '#d8b23a', bracken: '#c8742e', brackenDark: '#a85a22', brackenGreen: '#8fb840', deer: '#b0623a',
  deerDark: '#8a4628', deerMane: '#6b3a24', deerBelly: '#ecd2a8', antler: '#efe2c4', antlerDark: '#d4c2a0',
  // everyone's
  white: '#fffaf0', night: '#2b2733', gold: '#ffcb47', red: '#e4483c', blue: '#2f6fd0', glass: '#9fe3f2', window: '#3d4a6a',
  leaf: '#3dbb5a', leafDark: '#24934a', leafLight: '#86d65a', skin: SKIN,
};
const gilt = () => glow(K.gold, '#ffab00', 0.45);
const shine = () => glow('#eef2fa', '#c9d6f0', 0.22);
const pane = () => glow('#c9f0fa', '#7fd8f0', 0.25);
const lamp = () => glow('#fff1c2', '#ffc24a', 0.7);
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.78, depthWrite: false });

// ================================================================ F: Strawberries & Cream

const BERRIES = [K.berry, K.berryDark, K.berryLight];

/**
 * One strawberry, tip at the origin and pointing down -y, about `L` long: a plump heart turned
 * on a lathe, rings of yellow pips, a star of sepals and a stalk on its shoulder. `bite` takes a
 * bite out of it (a pale scoop on one side).
 */
function berryParts(seed, L = 0.075, { bite = false, color = null } = {}) {
  const Q = rng(seed * 7 + 3);
  const R = mm(L * (0.4 + Q() * 0.12));
  const tint = color || pick(Q, BERRIES);
  const prof = R3([[0, 0], [R * 0.3, L * 0.1], [R * 0.7, L * 0.32], [R * 0.95, L * 0.56], [R, L * 0.72], [R * 0.86, L * 0.9], [R * 0.5, L], [0, L]]);
  const out = [P(turned(prof, 7), tint)];
  // pips: two staggered rings of little seeds lying in the skin
  const pip = mm(L * 0.06);
  for (const [k, r, n, off] of [[0.36, 0.8, 4, 0], [0.64, 1.0, 5, 0.5]]) {
    for (let i = 0; i < n; i++) {
      const a = ((i + off) / n) * TAU + Q() * 0.2;
      const rr = R * r;
      out.push(P(G.cone(pip, mm(pip * 1.6), 3), K.seed, Math.cos(a) * rr, L * k, Math.sin(a) * rr, { r: [0, -a, -1.2], noCast: true }));
    }
  }
  // the sepals: a star of five leaves lying back over the shoulder, and the stalk
  const n = 5 + Math.floor(Q() * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Q() * 0.3;
    const lean = 1.15 + Q() * 0.35;
    const len = mm(L * (0.32 + Q() * 0.08));
    out.push(P(G.cone(mm(L * 0.11), len, 3), i % 2 ? K.calyx : K.calyxDark,
      Math.cos(a) * len * 0.42, L - 0.002, -Math.sin(a) * len * 0.42, { r: [0, a, -lean], s: [1, 1, 0.4], noCast: true }));
  }
  out.push(cyl(mm(L * 0.03), mm(L * 0.045), mm(L * 0.22), 5, K.calyxDark, 0, L, 0, { r: [0.3, 0, 0.2], noCast: true }));
  if (bite) out.push(P(G.sph(mm(R * 0.62), 7, 5), '#ffd9dc', R * 0.72, L * 0.62, 0, { s: [0.45, 1, 1] }));
  return out;
}

/** A strawberry as a group, tip at its origin pointing down. */
function berry(seed, L, opts) {
  const g = group();
  for (const m of berryParts(seed, L, opts)) g.add(m);
  return g;
}

/** Sets `g` (a berry) to lie at x, y, z with its tip toward `heading` and tipped by `tilt` from upright. */
function lay(g, x, y, z, heading, tilt, roll = 0) {
  g.position.set(x, y, z);
  g.rotation.order = 'YZX';
  g.rotation.set(roll, heading, tilt);
  return g;
}

/**
 * The bowl of strawberries and cream: a footed china bowl with a purple and a green band, heaped
 * with berries, cream poured over the top and running down between them, a silver spoon stuck in,
 * one berry bitten. A ladybird walks round the rim.
 */
export function sxStrawberryBowl({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed);
  // the bowl: one lathe, out and back in, so the rim has a thickness and the inside shows
  const bowl = R3([
    [0, 0], [0.12, 0], [0.128, 0.01], [0.118, 0.026], [0.1, 0.034], [0.15, 0.05], [0.205, 0.085], [0.245, 0.125],
    [0.266, 0.16], [0.272, 0.176], [0.262, 0.18], [0.252, 0.162], [0.23, 0.128], [0.19, 0.094], [0.13, 0.066], [0, 0.058],
  ]);
  add(P(turned(bowl, 22), K.china));
  // the foot ring, the bands, a scalloped lip
  add(P(G.tor(0.124, 0.006, 4, 22), K.purple, 0, 0.012, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(turned(R3([[0.247, 0.128], [0.256, 0.14], [0.262, 0.152], [0.252, 0.152], [0.246, 0.14], [0.238, 0.128]]), 22), K.purple, 0, 0, 0, FLAT));
  add(P(turned(R3([[0.218, 0.1], [0.231, 0.11], [0.243, 0.121], [0.234, 0.121], [0.222, 0.111], [0.209, 0.1]]), 22), K.wgreen, 0, 0, 0, FLAT));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    add(P(G.sph(0.012, 5, 2), K.china, Math.cos(a) * 0.268, 0.176, Math.sin(a) * 0.268, { s: [1, 0.5, 1], noCast: true }));
  }
  // the heap: a red mound for the gaps, then berries in rings, every one turned its own way
  add(P(G.dome(0.235, 12, 5), K.berryDark, 0, 0.11, 0, { s: [1, 0.62, 1] }));
  const rings = [[0.236, 0.15, 11, 1.25], [0.17, 0.19, 8, 0.9], [0.095, 0.232, 5, 0.5]];
  let k = 0;
  for (const [r, y, n, tilt] of rings) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + r * 9 + Q() * 0.25;
      const L = mm(0.072 + Q() * 0.016);
      const b = berry(seed * 40 + k++, L, { bite: k === 7 });
      // tips point out and down from the heap, sepals toward the middle
      lay(b, Math.cos(a) * r, y, Math.sin(a) * r, -a, tilt + (Q() - 0.5) * 0.4, (Q() - 0.5) * 0.6);
      add(b);
    }
  }
  const top = berry(seed * 40 + 99, 0.082);
  lay(top, 0.0, 0.262, 0.01, 0.4, 0.18);
  add(top);
  // cream poured over the top: a soft puddle on the crown, thick runs down between the berries
  add(P(G.sph(0.1, 14, 7), K.cream, -0.01, 0.286, 0.0, { s: [1, 0.3, 0.9] }));
  add(P(G.sph(0.05, 10, 6), K.cream, 0.04, 0.304, -0.03, { s: [1, 0.5, 1] }));
  add(P(G.sph(0.04, 10, 6), K.cream, -0.05, 0.3, 0.035, { s: [1, 0.45, 1] }));
  // runs of cream down the heap: a thick lip where each leaves the puddle, a rivulet over the
  // berries, a drop hanging at its end
  for (const [a, reach] of [[0.3, 1], [1.6, 0.8], [2.7, 1], [3.9, 0.75], [5.1, 0.9]]) {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
      const k = (i / 4) * reach;
      const r = 0.085 + k * 0.14;
      pts.push([mm(Math.cos(a + k * 0.18) * r), mm(0.288 - k * k * 0.1 - k * 0.025), mm(Math.sin(a + k * 0.18) * r)]);
    }
    add(P(bar(pts, 0.013, { sides: 6, seg: 10 }), K.cream));
    add(P(G.sph(0.026, 8, 5), K.cream, pts[0][0], pts[0][1] + 0.004, pts[0][2], { s: [1.2, 0.5, 1.2] }));
    const [ex, ey, ez] = pts[4];
    add(P(G.sph(0.016, 8, 5), K.cream, ex, ey - 0.008, ez, { s: [1, 1.3, 1] }));
  }
  // the spoon, stuck in at a slant
  const spoon = group(0.12, 0.2, 0.06);
  spoon.rotation.set(0.5, 0.6, -0.55);
  spoon.add(P(G.sph(0.03, 8, 5), K.silver, 0, -0.07, 0, { s: [0.8, 1.25, 0.32] }));
  spoon.add(box(0.012, 0.19, 0.005, K.silver, 0, 0.04, 0), box(0.022, 0.03, 0.006, shine(), 0, 0.125, 0, FLAT));
  add(spoon);
  // a ladybird going round the rim
  const bug = live(group());
  const lb = group();
  lb.add(P(G.sph(0.014, 7, 4), '#e4262f', 0, 0.004, 0, { s: [1, 0.6, 1.2] }), P(G.sph(0.007, 5, 4), K.night, 0, 0.004, 0.015, FLAT));
  for (const [x, z] of [[-0.006, -0.004], [0.006, -0.004], [-0.007, 0.007], [0.007, 0.007], [0, -0.012]]) lb.add(ball(0.0028, K.night, x, 0.011, z, FLAT, 4, 3));
  lb.add(box(0.001, 0.006, 0.014, K.night, 0, 0.012, 0, FLAT));
  bug.add(lb);
  add(bug);
  g.userData.tick = (env) => {
    const a = env.t * 0.22;
    lb.position.set(Math.cos(a) * 0.268, 0.181, Math.sin(a) * 0.268);
    lb.rotation.y = -a + Math.PI;
    lb.position.y = 0.181 + Math.abs(Math.sin(env.t * 14)) * 0.001;
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/** A china jug full of cream, purple and green bands, a drip running from the lip; spout toward +x. */
export function sxCreamJug() {
  const g = group();
  const add = (...m) => g.add(...m);
  const jug = R3([
    [0, 0], [0.085, 0], [0.09, 0.012], [0.084, 0.02], [0.1, 0.06], [0.106, 0.11], [0.096, 0.17], [0.08, 0.21],
    [0.078, 0.232], [0.088, 0.262], [0.094, 0.272], [0.086, 0.274], [0.078, 0.26], [0.068, 0.232], [0, 0.225],
  ]);
  add(P(turned(jug, 18), K.china));
  // the lip pulled out into a spout
  add(P(G.cone(0.034, 0.07, 4), K.china, 0.098, 0.262, 0, { r: [0, 0, -1.72], s: [1, 1, 0.75] }));
  // cream, filling it near the brim, and a drip down the spout
  add(P(G.cyl(0.08, 0.08, 0.006, 16), K.cream, 0, 0.252, 0, FLAT));
  add(rod([0.126, 0.26, 0], [0.122, 0.21, 0.004], 0.007, K.cream, 5), ball(0.011, K.cream, 0.121, 0.205, 0.004, FLAT, 6, 4));
  // bands
  add(P(G.tor(0.104, 0.0055, 4, 18), K.purple, 0, 0.09, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(0.105, 0.0045, 4, 18), K.wgreen, 0, 0.122, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(0.081, 0.004, 4, 18), K.purple, 0, 0.222, 0, { r: [RIGHT, 0, 0], noCast: true }));
  // the handle: a loop with a thumb rest
  add(P(bar([[-0.088, 0.225], [-0.135, 0.215], [-0.15, 0.17], [-0.135, 0.105], [-0.098, 0.075]].map(([x, y]) => [x, y, 0]), 0.012, { sides: 6, seg: 14 }), K.china));
  add(box(0.02, 0.008, 0.016, K.china, -0.12, 0.232, 0));
  return g;
}

/**
 * A wooden racket lying on the cloth, head toward -x: the bent-ash frame, gut strings, a leather
 * grip, the throat's two arms; one string has gone and curls up out of the bed.
 */
export function sxRacket({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const RX = 0.2;
  const RZ = 0.155;
  const cx = -0.3;
  const y = 0.024;
  // the frame: an oval hoop, laminated in two woods
  const hoop = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    hoop.push([cx + Math.cos(a) * RX, y, Math.sin(a) * RZ]);
  }
  add(P(bar(hoop, 0.016, { closed: true, sides: 6, seg: 48 }), K.wood));
  add(P(bar(hoop.map(([x, yy, z]) => [x, yy + 0.012, z]), 0.006, { closed: true, sides: 4, seg: 48 }), K.woodDark, 0, 0, 0, FLAT));
  // the strings: a grid, one main string broken and curling up
  const broken = 2 + (seed % 3);
  for (let i = -5; i <= 5; i++) {
    const z = i * 0.025;
    const half = RX * Math.sqrt(Math.max(0, 1 - (z / RZ) ** 2)) - 0.006;
    if (half > 0.02) add(box(mm(half * 2), 0.003, 0.0035, K.gut, cx, y, z, FLAT));
  }
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.024;
    const half = RZ * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2)) - 0.006;
    if (half < 0.02) continue;
    if (i === broken) {
      // snapped in the middle: two loose ends curling up out of the bed
      add(P(bar([[cx + x, y, -half], [cx + x, y + 0.002, -0.05], [cx + x + 0.006, y + 0.02, -0.015], [cx + x + 0.02, y + 0.036, -0.022], [cx + x + 0.026, y + 0.028, -0.034]], 0.002, { sides: 3, seg: 14 }), K.gut, 0, 0, 0, FLAT));
      add(P(bar([[cx + x, y, half], [cx + x, y + 0.002, 0.06], [cx + x - 0.004, y + 0.016, 0.03], [cx + x - 0.018, y + 0.03, 0.036]], 0.002, { sides: 3, seg: 12 }), K.gut, 0, 0, 0, FLAT));
    } else {
      add(box(0.0035, 0.003, mm(half * 2), K.gut, cx + x, y + 0.001, 0, FLAT));
    }
  }
  // the throat: two arms meeting at the shaft, with the wedge between
  add(rod([cx + RX - 0.03, y, -0.07], [cx + RX + 0.11, y, -0.012], 0.012, K.wood, 6));
  add(rod([cx + RX - 0.03, y, 0.07], [cx + RX + 0.11, y, 0.012], 0.012, K.wood, 6));
  add(box(0.05, 0.016, 0.03, K.woodDark, cx + RX + 0.02, y, 0, { r: [0, 0, 0] }));
  // the shaft and the grip: leather wound in a spiral, the butt cap
  add(box(0.1, 0.026, 0.03, K.wood, cx + RX + 0.15, y, 0));
  add(box(0.2, 0.034, 0.036, K.grip, cx + RX + 0.3, y + 0.002, 0));
  for (let i = 0; i < 9; i++) add(box(0.005, 0.036, 0.038, K.gripDark, cx + RX + 0.21 + i * 0.022, y + 0.002, 0, { r: [0, 0.35, 0], noCast: true }));
  add(box(0.014, 0.04, 0.042, K.purple, cx + RX + 0.405, y + 0.002, 0));
  // the wooden press it came out of, left beside it
  return g;
}

/** A tin of tennis balls on its side with two rolled out, and its lid. */
export function sxBallTin() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(G.cyl(0.062, 0.062, 0.3, 14), K.white, 0, 0.062, 0, { r: [0, 0, RIGHT] }));
  add(P(G.cyl(0.064, 0.064, 0.05, 14), K.wgreen, 0.04, 0.062, 0, { r: [0, 0, RIGHT] }));
  add(P(G.cyl(0.064, 0.064, 0.02, 14), K.purple, -0.06, 0.062, 0, { r: [0, 0, RIGHT] }));
  add(P(G.cyl(0.064, 0.064, 0.01, 14), K.silverDark, -0.152, 0.062, 0, { r: [0, 0, RIGHT] }));
  // the open end: dark inside, the rim, a ball just showing
  add(P(G.cyl(0.056, 0.056, 0.004, 14), K.night, 0.151, 0.062, 0, { r: [0, 0, RIGHT], noCast: true }));
  add(P(G.tor(0.058, 0.005, 4, 16), K.silver, 0.152, 0.062, 0, { r: [0, RIGHT, 0], noCast: true }));
  // the lid, rolled off
  add(P(G.cyl(0.066, 0.066, 0.012, 14), K.silverDark, 0.24, 0.006, 0.11), P(G.tor(0.066, 0.004, 4, 14), K.silver, 0.24, 0.013, 0.11, { r: [RIGHT, 0, 0], noCast: true }));
  for (const [x, z, s] of [[0.27, -0.05, 1], [0.38, 0.06, 2]]) add(...ballParts(x, z, s));
  return g;
}

/** A tennis ball standing at x, z: the felt in two halves and the white seam between. */
function ballParts(x, z, seed = 0, r = 0.056) {
  const out = [P(G.sph(r, 12, 8), K.ball, x, r, z)];
  const pts = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const th = Math.sin(a * 2) * 0.62;
    pts.push([x + Math.cos(a) * Math.cos(th) * r * 1.01, r + Math.sin(th) * r * 1.01, z + Math.sin(a) * Math.cos(th) * r * 1.01]);
  }
  const seam = P(bar(pts, 0.005, { closed: true, sides: 3, seg: 32 }), K.felt, 0, 0, 0, FLAT);
  if (seed) {
    seam.position.set(x, r, z);
    seam.geometry = seam.geometry.clone().translate(-x, -r, -z);
    seam.rotation.set(seed * 0.7, seed * 1.3, 0);
  }
  out.push(seam);
  return out;
}

/** A moving tennis ball, centred on its origin. */
function ballFigure() {
  return fuse('sxBall', () => {
    const p = ballParts(0, 0, 0);
    for (const m of p) m.position.y -= 0.056;
    return p;
  });
}

/** How the upturned hat lies: tipped back by TILT about x, so that its hollow faces the player. */
const HAT = { TILT: 0.2, Y: 0.004, floor: 0.026 };

/**
 * A straw hat lying upturned, crown down and tipped back: woven rings of straw, the inside of the
 * crown showing, a purple and green ribbon round the crown with a bow, its long tails trailing out
 * over the brim onto the cloth. The scene's ball drops into it.
 */
export function sxStrawHat() {
  const g = group();
  const add = (...m) => g.add(...m);
  const hat = group(0, HAT.Y, 0);
  hat.rotation.x = -HAT.TILT;
  // one lathe: the crown's outside up to the brim, out along it, back over the lip, down inside
  hat.add(P(turned(R3([
    [0, 0], [0.07, 0.002], [0.1, 0.014], [0.114, 0.04], [0.118, 0.09], [0.122, 0.108], [0.19, 0.114], [0.25, 0.124],
    [0.256, 0.132], [0.248, 0.136], [0.19, 0.126], [0.128, 0.12], [0.108, 0.104], [0.104, 0.05], [0.09, 0.03], [0.06, HAT.floor], [0, HAT.floor],
  ]), 20), K.straw));
  // the weave: rings of a lighter and a darker straw on the brim and inside the crown
  for (const [r, y, c] of [[0.235, 0.135, K.strawDark], [0.205, 0.131, K.strawLight], [0.172, 0.127, K.strawDark], [0.143, 0.123, K.strawLight]]) {
    hat.add(P(G.tor(r, 0.004, 3, 22), c, 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  }
  for (const [r, y, c] of [[0.1, 0.085, K.strawDark], [0.096, 0.055, K.strawLight], [0.07, HAT.floor + 0.003, K.strawDark]]) {
    hat.add(P(G.tor(r, 0.0035, 3, 18), c, 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  }
  hat.add(P(G.tor(0.252, 0.006, 4, 24), K.purple, 0, 0.131, 0, { r: [RIGHT, 0, 0], noCast: true }));
  // the ribbon round the crown, under the brim
  hat.add(P(turned(R3([[0.117, 0.07], [0.121, 0.072], [0.123, 0.104], [0.12, 0.106]]), 20), K.purple));
  hat.add(P(turned(R3([[0.1225, 0.082], [0.1245, 0.083], [0.1245, 0.093], [0.1225, 0.094]]), 20), K.wgreen, 0, 0, 0, FLAT));
  add(hat);
  // the bow, sitting on the brim at the front, and its two tails trailing over it onto the cloth
  const bz = 0.17;
  add(P(G.sph(0.034, 7, 5), K.purple, -0.03, 0.12, bz, { s: [1.3, 0.55, 0.7], r: [0, 0.3, 0] }), P(G.sph(0.034, 7, 5), K.purple, 0.03, 0.12, bz, { s: [1.3, 0.55, 0.7], r: [0, -0.3, 0] }));
  add(box(0.02, 0.018, 0.02, K.wgreen, 0, 0.122, bz));
  add(...ribbon([[-0.006, 0.118, bz], [-0.03, 0.105, bz + 0.06], [-0.05, 0.05, bz + 0.11], [-0.07, 0.006, bz + 0.17], [-0.1, 0.004, bz + 0.24]], 0.024, K.purple));
  add(...ribbon([[0.006, 0.118, bz], [0.03, 0.105, bz + 0.05], [0.06, 0.05, bz + 0.095], [0.09, 0.006, bz + 0.15], [0.13, 0.004, bz + 0.18]], 0.022, K.wgreen));
  // a sprig of something tucked into the band: a little white flower
  add(rod([0.1, 0.1, 0.08], [0.15, 0.15, 0.09], 0.0025, K.calyxDark, 3), ball(0.012, K.white, 0.152, 0.152, 0.09, FLAT, 6, 4), ball(0.005, '#ffcb47', 0.152, 0.16, 0.094, FLAT, 4, 3));
  return g;
}

/** The middle of the hat's hollow, where a ball of radius r comes to rest, in the hat's own frame. */
function hatHollow(r) {
  const y = HAT.floor + r;
  return { x: 0, y: HAT.Y + y * Math.cos(HAT.TILT), z: y * Math.sin(HAT.TILT) };
}

/**
 * The silver salver: a great dish standing up on a little easel, rings of chased silver round a
 * raised boss with a seated figure, the rim of tiny figures. A green velvet cloth under the stand.
 */
export function sxSalver() {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.27;
  const cy = 0.33;
  const dish = group(0, cy, 0);
  dish.rotation.x = -0.24;
  // the dish, faced toward +z: a turned plate on its side
  const face = group();
  face.rotation.x = RIGHT;
  face.add(P(turned(R3([[0, 0], [R, 0], [R + 0.004, 0.012], [R - 0.01, 0.022], [R * 0.72, 0.016], [R * 0.66, 0.02], [R * 0.36, 0.014], [R * 0.3, 0.03], [0.05, 0.036], [0, 0.05]]), 26), K.silver));
  face.add(P(G.tor(R * 0.69, 0.006, 4, 26), shine(), 0, 0.02, 0, { r: [RIGHT, 0, 0], noCast: true }));
  face.add(P(G.tor(R * 0.33, 0.006, 4, 22), gilt(), 0, 0.024, 0, { r: [RIGHT, 0, 0], noCast: true }));
  // the chased ring: little figures as bumps all round
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    face.add(P(G.sph(0.013, 5, 3), K.silverDark, Math.cos(a) * R * 0.84, 0.018, Math.sin(a) * R * 0.84, { s: [1, 0.5, 1.5], noCast: true }));
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3;
    face.add(P(G.sph(0.016, 5, 3), K.silverDark, Math.cos(a) * R * 0.5, 0.018, Math.sin(a) * R * 0.5, { s: [1.4, 0.5, 0.8], noCast: true }));
  }
  // the boss: a seated figure with a raised arm
  face.add(cyl(0.012, 0.018, 0.04, 6, gilt(), 0, 0.03, 0), ball(0.012, gilt(), 0, 0.075, 0.004));
  face.add(rod([0.01, 0.06, 0], [0.03, 0.09, 0.01], 0.004, gilt(), 4));
  dish.add(face);
  add(dish);
  // the easel: two legs at the front, one behind, a lip the dish rests on
  for (const sx of [-1, 1]) add(rod([sx * 0.12, 0, 0.12], [sx * 0.07, 0.17, 0.05], 0.007, K.woodDark, 5));
  add(rod([0, 0, -0.14], [0, 0.33, 0.0], 0.008, K.woodDark, 5));
  add(box(0.26, 0.016, 0.03, K.woodDark, 0, 0.09, 0.105));
  // the velvet cloth under it, tasselled
  add(P(polySlab([[-0.22, -0.2], [0.22, -0.2], [0.24, 0.2], [-0.24, 0.2]], 0, 0.008), K.purple));
  for (const x of [-0.24, 0.24]) for (const z of [-0.2, 0.2]) add(cyl(0.006, 0.012, 0.03, 5, K.gold, x, 0, z, FLAT));
  return g;
}

/**
 * The rain cover half pulled across: a long green sheet along X, `length` wide, rolled up on a
 * drum at its +z edge, with folds where it has been dragged; two ground staff haul it by ropes.
 */
export function sxRainCover({ length = 1.8, depth = 0.5, seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  // the sheet: a slab with ripples running across it
  add(box(length, 0.008, depth, K.tarp, 0, 0.004, 0));
  const Q = rng(seed);
  for (let i = 0; i < 7; i++) {
    const z = -depth / 2 + (i + 0.5) * (depth / 7) + (Q() - 0.5) * 0.02;
    add(P(G.cyl(0.012, 0.012, mm(length - 0.06), 6), i % 2 ? K.tarpDark : K.tarpLight, 0, 0.006, z, { r: [0, 0, RIGHT], s: [1, 1, 0.4] }));
  }
  // the rolled edge: a fat roll with the sheet wound on it, and the drum's ends
  const zr = depth / 2 + 0.05;
  add(P(G.cyl(0.055, 0.055, length, 14), K.tarp, 0, 0.055, zr, { r: [0, 0, RIGHT] }));
  for (const t of [-0.3, 0, 0.3]) add(P(G.tor(0.056, 0.004, 3, 14), K.tarpDark, t * length, 0.055, zr, { r: [0, RIGHT, 0], noCast: true }));
  for (const sx of [-1, 1]) {
    add(P(G.cyl(0.07, 0.07, 0.02, 12), K.white, sx * (length / 2 + 0.01), 0.07, zr, { r: [0, 0, RIGHT] }));
    add(P(G.cyl(0.012, 0.012, 0.05, 6), K.silverDark, sx * (length / 2 + 0.03), 0.07, zr, { r: [0, 0, RIGHT] }));
  }
  // the leading edge (at -z), weighted with a pole, and two ground staff hauling it
  add(P(G.cyl(0.012, 0.012, length, 6), K.tarpDark, 0, 0.014, -depth / 2, { r: [0, 0, RIGHT] }));
  for (const [x, c] of [[-length * 0.3, K.wgreen], [length * 0.25, K.purple]]) {
    const man = group(x, 0, -depth / 2 - 0.11);
    for (const m of personParts(c, { head: SKIN[(seed + (x > 0 ? 1 : 0)) % 3], hat: K.white })) man.add(m);
    man.rotation.x = 0.28;
    add(man);
    add(rod([x, 0.08, -depth / 2 - 0.09], [x, 0.014, -depth / 2], 0.003, K.white, 3));
  }
  return g;
}

/** The umpire on his tall green chair, a little parasol over him; his head follows the ball (scene). */
function umpireChairParts() {
  const p = [];
  const H = 0.2;
  for (const [x, z] of [[-0.04, -0.035], [0.04, -0.035], [-0.04, 0.035], [0.04, 0.035]]) p.push(rod([x * 1.3, 0, z * 1.3], [x, H, z], 0.006, K.wgreen, 5));
  for (const y of [0.06, 0.13]) {
    p.push(box(0.1, 0.008, 0.008, K.wgreen, 0, y, 0.04), box(0.1, 0.008, 0.008, K.wgreen, 0, y, -0.04));
    p.push(box(0.008, 0.008, 0.08, K.wgreen, 0.045, y, 0), box(0.008, 0.008, 0.08, K.wgreen, -0.045, y, 0));
  }
  // a ladder up the back, the seat, its arms and a little table
  for (let i = 0; i < 4; i++) p.push(box(0.06, 0.005, 0.006, K.white, 0, 0.04 + i * 0.045, -0.058, FLAT));
  p.push(box(0.11, 0.012, 0.1, K.wgreen, 0, H + 0.006, 0), box(0.11, 0.07, 0.01, K.wgreen, 0, H + 0.04, -0.045));
  p.push(box(0.01, 0.03, 0.08, K.wgreen, -0.055, H + 0.025, 0), box(0.01, 0.03, 0.08, K.wgreen, 0.055, H + 0.025, 0));
  p.push(box(0.06, 0.006, 0.04, K.white, 0, H + 0.035, 0.06), box(0.004, 0.035, 0.004, K.wgreen, 0, H + 0.018, 0.075));
  // the parasol on a pole from the back
  p.push(rod([0, H + 0.04, -0.05], [0, H + 0.2, -0.04], 0.004, K.white, 4));
  p.push(P(G.cone(0.09, 0.04, 8), K.wgreen, 0, H + 0.215, -0.04, FLAT), P(G.cone(0.092, 0.012, 8), K.purple, 0, H + 0.198, -0.04, FLAT));
  return p;
}

// ================================================================ B: Brixton

/** The arch fronts under the viaduct: a tint for the shop and what stands outside it, by index. */
const ARCH_SHOPS = [
  ['#e4483c', 'cafe'], ['#ffcb47', 'fruit'], ['#2fb8a8', 'bikes'], ['#b594ff', 'barber'],
  ['#2f6fd0', 'plants'], ['#ff8a3c', 'records'], ['#3dbb5a', 'crates'], ['#ff6f9a', 'cafe'],
];

/** What stands outside one arch, at the foot of its front (x about 0, z out from 0). */
function archFront(kind, tint, seed) {
  const Q = rng(seed);
  const p = [];
  if (kind === 'cafe') {
    for (const x of [-0.035, 0.04]) {
      p.push(cyl(0.004, 0.004, 0.04, 5, K.night, x, 0, 0.05, FLAT), cyl(0.018, 0.018, 0.004, 8, K.white, x, 0.04, 0.05));
      p.push(blk(0.016, 0.022, 0.016, tint, x + 0.02, 0, 0.05), blk(0.016, 0.022, 0.016, tint, x - 0.02, 0, 0.055));
    }
    p.push(ball(0.006, K.red, -0.035, 0.048, 0.05, FLAT, 5, 3), cyl(0.004, 0.005, 0.01, 5, K.white, 0.04, 0.042, 0.05, FLAT));
  } else if (kind === 'fruit') {
    p.push(blk(0.1, 0.03, 0.04, K.woodDark, 0, 0, 0.04));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) p.push(ball(0.009, ['#ffcb47', '#ff8a3c', '#7ed65a', '#e4483c'][(i + j) % 4], -0.036 + i * 0.024, 0.036 + j * 0.004, 0.032 + j * 0.016, FLAT, 5, 4));
    // a hand of green plantains
    p.push(P(G.tor(0.02, 0.005, 3, 6, 2.2), '#7ed65a', 0.03, 0.05, 0.03, { r: [0, 0, 0.5], noCast: true }));
  } else if (kind === 'bikes') {
    for (const x of [-0.03, 0.03]) {
      for (const dx of [-0.022, 0.022]) p.push(P(G.tor(0.017, 0.0025, 3, 10), K.night, x + dx, 0.018, 0.05, FLAT));
      p.push(box(0.045, 0.004, 0.004, tint, x, 0.03, 0.05, FLAT), box(0.004, 0.02, 0.004, tint, x - 0.01, 0.036, 0.05, FLAT));
    }
  } else if (kind === 'barber') {
    p.push(cyl(0.008, 0.008, 0.07, 6, K.white, 0.05, 0.03, 0.012));
    for (let i = 0; i < 3; i++) p.push(box(0.018, 0.006, 0.018, i % 2 ? K.blue : K.red, 0.05, 0.045 + i * 0.016, 0.012, { r: [0.4, 0.7, 0], noCast: true }));
    p.push(ball(0.009, K.white, 0.05, 0.104, 0.012, FLAT, 5, 3));
  } else if (kind === 'plants') {
    for (let i = 0; i < 3; i++) {
      const x = -0.04 + i * 0.04;
      p.push(cyl(0.012, 0.009, 0.02, 6, '#e0865a', x, 0, 0.04));
      p.push(P(G.ico(mm(0.016 + Q() * 0.008), 0), pick(Q, [K.leaf, K.leafDark, K.leafLight]), x, 0.034, 0.04));
    }
  } else if (kind === 'records') {
    p.push(blk(0.08, 0.025, 0.035, K.woodDark, 0, 0, 0.04));
    for (let i = 0; i < 6; i++) p.push(box(0.003, 0.024, 0.024, ['#2b2733', '#e4483c', '#2fb8a8', '#ffcb47'][i % 4], -0.03 + i * 0.012, 0.035, 0.04, { r: [0, 0, 0.15], noCast: true }));
  } else {
    for (let i = 0; i < 3; i++) p.push(blk(0.034, 0.022, 0.026, K.wood, -0.04 + i * 0.038, 0, 0.04), blk(0.03, 0.006, 0.022, ['#ffcb47', '#7ed65a', '#e4483c'][i], -0.04 + i * 0.038, 0.022, 0.04, FLAT));
    p.push(blk(0.034, 0.022, 0.026, K.wood, -0.02, 0.022, 0.044));
  }
  return p;
}

/** A shopfront filling an arch: a plate cut to the arch, with a door, a window and a fanlight. */
function archInfill(r, spring, tint, kind, seed) {
  const p = [];
  const w = mm(r * 2 - 0.006);
  const crown = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    crown.push([mm(Math.cos(a) * (w / 2)), mm(spring + Math.sin(a) * (w / 2))]);
  }
  p.push(P(pierced(w, spring, 0.008, [[mm(-r * 0.45), 0.004, mm(r * 0.5), mm(spring * 0.82), 0], [mm(r * 0.32), 0.03, mm(r * 0.8), mm(spring * 0.55), 0], [0, mm(spring + 0.006), mm(r * 0.9), 0, 2]], crown), tint, 0, 0, 0));
  p.push(box(w - 0.01, spring + r * 0.7, 0.004, K.night, 0, (spring + r * 0.7) / 2, -0.005, FLAT));
  // the awning over the window, a step at the door
  p.push(box(mm(r * 1.05), 0.006, 0.04, tint, mm(r * 0.32), spring * 0.62 + 0.03, 0.022, { r: [0.35, 0, 0] }));
  for (let i = 0; i < 4; i++) p.push(box(mm(r * 0.22), 0.0062, 0.041, K.white, r * 0.32 + (i - 1.5) * r * 0.26, spring * 0.62 + 0.0302, 0.022, { r: [0.35, 0, 0], noCast: true }));
  p.push(...archFront(kind, tint, seed));
  return p;
}

/** A three-car train, nose toward +x, about 0.92 long: green, a yellow nose at each end, a band of windows, doors. */
function trainParts() {
  const p = [];
  const CAR = 0.29;
  const W = 0.07;
  const H = 0.066;
  for (let c = 0; c < 3; c++) {
    const x = (c - 1) * (CAR + 0.012);
    p.push(blk(CAR, H, W, K.train, x, 0.016, 0));
    p.push(P(G.cyl(W / 2, W / 2, CAR, 10, Math.PI), K.white, x, 0.016 + H, 0, { r: [Math.PI / 2, 0, -RIGHT], s: [1, 1, 0.35] }));
    p.push(box(CAR - 0.02, 0.018, W + 0.002, pane(), x, 0.016 + H * 0.68, 0, FLAT));
    p.push(box(CAR, 0.006, W + 0.003, K.trainDark, x, 0.022, 0, FLAT));
    for (const dx of [-0.09, 0.0, 0.09]) p.push(box(0.022, H * 0.86, W + 0.004, K.trainNose, x + dx, 0.016 + H * 0.45, 0, FLAT));
    // the bogies, a box on the roof
    for (const dx of [-0.1, 0.1]) p.push(box(0.06, 0.016, W - 0.01, K.night, x + dx, 0.008, 0));
    p.push(box(0.04, 0.006, 0.03, K.silverDark, x, 0.016 + H + W * 0.17, 0, FLAT));
  }
  // the noses: sloped yellow fronts with a dark windscreen and lamps
  for (const s of [-1, 1]) {
    const x = s * (1.5 * CAR + 0.024);
    p.push(P(frustum(0.03, W, 0.012, W - 0.01, H + 0.006, -s * 0.01, 0), K.trainNose, x, 0.016, 0));
    p.push(box(0.006, 0.022, W - 0.016, K.night, x + s * 0.006, 0.016 + H * 0.66, 0, { r: [0, 0, -s * 0.3], noCast: true }));
    for (const z of [-0.022, 0.022]) p.push(ball(0.005, lamp(), x + s * 0.016, 0.03, z, FLAT, 5, 3));
  }
  return p;
}

/** The viaduct's height to its deck, and the deck's depth (z). */
const VIA = { H: 0.24, D: 0.2, rail: 0.035, track: 0.05 };

/**
 * The railway viaduct over Brixton's streets: yellow-brick arches with a shop in every one, an
 * iron girder bridge across the road (`gap` wide at x = 0, or none), parapets, two tracks with a
 * train running along the front one, pigeons on the coping, a signal at the end.
 */
export function sxViaduct({ length = 2, gap = 0.3, seed = 1, speed = 0.32 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const { H, D } = VIA;
  const runs = gap > 0 ? [[-length / 2, -gap / 2], [gap / 2, length / 2]] : [[-length / 2, length / 2]];
  let shop = seed;
  for (const [x0, x1] of runs) {
    const len = mm(x1 - x0);
    const cx = mm((x0 + x1) / 2);
    const n = Math.max(1, Math.round((len - 0.06) / 0.2));
    const pitch = (len - 0.06) / n;
    const arches = [];
    for (let i = 0; i < n; i++) arches.push([mm(-len / 2 + 0.03 + pitch * (i + 0.5)), mm(pitch * 0.36), 0.12]);
    add(P(archWall(len, 0, H, D, arches), K.brick, cx, 0, 0));
    // piers: pilasters on the front over a plinth of blue brick
    for (let i = 0; i <= n; i++) {
      const x = cx - len / 2 + 0.03 + pitch * i;
      const wide = i === 0 || i === n ? 0.05 : 0.026;
      const px = mm(x + (i === 0 ? 0.01 : i === n ? -0.01 : 0));
      add(blk(wide, H - 0.012, 0.012, K.brickShade, px, 0, D / 2 + 0.004));
      add(blk(wide + 0.008, 0.026, 0.02, '#6b6a85', px, 0, D / 2 + 0.004));
    }
    for (const [ax, r] of arches) {
      // the arch's ring of headers, and a shop in it
      add(P(G.tor(mm(r + 0.008), 0.007, 3, 12, Math.PI), K.brickDark, cx + ax, 0.12, D / 2 + 0.006, FLAT));
      add(box(0.016, 0.02, 0.01, K.stucco, cx + ax, 0.12 + r + 0.01, D / 2 + 0.008));
      const [tint, kind] = ARCH_SHOPS[shop++ % ARCH_SHOPS.length];
      const front = group(cx + ax, 0, D / 2 - 0.035);
      for (const m of archInfill(r, 0.12, tint, kind, shop)) front.add(m);
      add(front);
    }
    // the string course at the deck, the parapets with their coping
    add(blk(len, 0.014, D + 0.03, K.brickDark, cx, H - 0.014, 0));
    for (const sz of [-1, 1]) {
      add(blk(len, VIA.rail, 0.016, K.brick, cx, H, sz * (D / 2 + 0.007)));
      add(blk(len, 0.008, 0.022, K.stucco, cx, H + VIA.rail, sz * (D / 2 + 0.007)));
    }
  }
  // the iron bridge across the road: two deep plate girders with stiffeners and rivets
  if (gap > 0) {
    const span0 = mm(gap + 0.06);
    for (const sz of [-1, 1]) {
      const z = sz * (D / 2 + 0.006);
      add(blk(span0, 0.07, 0.014, K.iron, 0, H - 0.035, z));
      add(blk(span0 + 0.01, 0.01, 0.026, K.ironDark, 0, H - 0.04, z), blk(span0 + 0.01, 0.01, 0.026, K.ironDark, 0, H + 0.03, z));
      for (let i = 0; i <= 8; i++) add(blk(0.008, 0.07, 0.022, K.ironLight, mm(-span0 / 2 + 0.01 + i * ((span0 - 0.02) / 8)), H - 0.035, z, FLAT));
      for (let i = 0; i < 16; i++) add(ball(0.0035, K.ironDark, mm(-span0 / 2 + 0.012 + i * ((span0 - 0.024) / 15)), H - 0.026, z + sz * 0.012, FLAT, 4, 3));
    }
    add(blk(span0, 0.012, D, K.ironDark, 0, H - 0.04, 0));
    // the heavy piers either side of the road, banded in stone
    for (const sx of [-1, 1]) {
      add(blk(0.06, H - 0.04, D + 0.04, K.brickShade, sx * (gap / 2 + 0.01), 0, 0));
      for (const y of [0.05, 0.12]) add(blk(0.066, 0.012, D + 0.046, K.stucco, sx * (gap / 2 + 0.01), y, 0));
    }
  }
  // the track bed: ballast, the line along the front, a platform with its canopy behind
  add(blk(length, 0.012, D - 0.01, K.ballast, 0, H, 0));
  {
    const tz = VIA.track;
    const n = Math.round(length / 0.045);
    for (let i = 0; i < n; i++) add(box(0.012, 0.006, 0.07, K.woodDark, mm(-length / 2 + (i + 0.5) * (length / n)), H + 0.014, tz, FLAT));
    for (const rz of [-0.022, 0.022]) add(box(length, 0.006, 0.006, K.rail, 0, H + 0.02, tz + rz, FLAT));
  }
  if (gap > 0) {
    // the station: a platform over the east arches, a canopy on iron columns with a fretted valance
    const x0 = gap / 2 + 0.08;
    const x1 = length / 2 - 0.2;
    const pw = mm(x1 - x0);
    const pcx = mm((x0 + x1) / 2);
    const pz = -0.045;
    add(blk(pw, 0.03, 0.09, K.stucco, pcx, H, pz), blk(pw, 0.004, 0.012, '#ffcb47', pcx, H + 0.03, pz + 0.04, FLAT));
    const cols = Math.max(2, Math.round(pw / 0.12));
    for (let i = 0; i <= cols; i++) add(cyl(0.004, 0.004, 0.1, 5, K.train, mm(pcx - pw / 2 + 0.02 + i * ((pw - 0.04) / cols)), H + 0.03, pz - 0.02, FLAT));
    add(box(pw + 0.02, 0.006, 0.1, '#e8e2d6', pcx, H + 0.135, pz + 0.002, { r: [0.12, 0, 0] }));
    add(box(pw + 0.02, 0.006, 0.1, K.train, pcx, H + 0.131, pz + 0.002, { r: [0.12, 0, 0], noCast: true }));
    const nv = Math.round((pw + 0.02) / 0.016);
    for (let i = 0; i < nv; i++) add(P(G.cone(0.008, 0.016, 3), K.white, mm(pcx - (pw + 0.02) / 2 + (i + 0.5) * ((pw + 0.02) / nv)), H + 0.12, pz + 0.05, { r: [Math.PI, 0, 0], s: [1, 1, 0.3], noCast: true }));
    // people waiting: one reading, one with a case, a child at the edge pointing at the train
    const Qp = rng(seed + 9);
    for (let i = 0; i < 4; i++) {
      const m = group(mm(pcx - pw / 2 + 0.06 + i * (pw - 0.1) / 3 + (Qp() - 0.5) * 0.02), H + 0.03, pz + (i % 2 ? 0.0 : -0.02));
      for (const part of personParts(pick(Qp, ['#e4483c', '#2fb8a8', '#ffcb47', '#7a5cc9', '#2f6fd0', '#3dbb5a']), { head: SKIN[(i + seed) % 3], hat: i === 2 ? K.night : null })) m.add(part);
      m.scale.setScalar(i === 3 ? 0.5 : 0.62);
      add(m);
    }
    add(blk(0.05, 0.012, 0.016, K.wood, pcx + 0.04, H + 0.03, pz - 0.03), box(0.024, 0.018, 0.012, '#8a5a3a', pcx - 0.16, H + 0.04, pz + 0.005));
  }
  // a signal at the east end, pigeons on the coping
  const sx = length / 2 - 0.1;
  add(cyl(0.005, 0.006, 0.16, 5, K.night, sx, H + 0.012, -D / 2 + 0.01), blk(0.026, 0.05, 0.016, K.night, sx, H + 0.13, -D / 2 + 0.01));
  add(ball(0.006, glow('#ff5a4a', '#ff2a1a', 0.8), sx, H + 0.165, -D / 2 + 0.019, FLAT, 5, 3), ball(0.006, glow('#7dff9a', '#2aff6a', 0.6), sx, H + 0.145, -D / 2 + 0.019, FLAT, 5, 3));
  const Q = rng(seed + 4);
  for (let i = 0; i < 7; i++) {
    const x = mm(-length / 2 + 0.1 + Q() * (length - 0.2));
    if (Math.abs(x) < gap / 2 + 0.06) continue;
    add(P(G.sph(1, 6, 4), '#8d93a8', x, H + VIA.rail + 0.024, D / 2 + 0.007, { s: [0.016, 0.016, 0.022], r: [0, Q() * 3, 0] }));
    add(ball(0.009, '#a9afc2', x + 0.008, H + VIA.rail + 0.04, D / 2 + 0.01, FLAT, 5, 3));
  }
  // the train: in on the front track, across, out the far side, and again
  const train = ghost(fuse('sxTrain', trainParts));
  add(train);
  span(g, [[-length / 2, 0, -D / 2], [length / 2, H + 0.12, D / 2]]);
  const loop = length + 1.4;
  g.userData.tick = (env) => {
    const d = (env.t * speed + seed * 0.7) % loop;
    train.position.set(-length / 2 - 0.5 + d, H + 0.023, VIA.track);
  };
  g.userData.tick({ t: 3, since: -1 });
  return g;
}

// ================================================================ D: Richmond Park

/** Lumps of leaf about a centre, `n` of them over a flattened dome of radius r. */
function crownParts(Q, cx, cy, cz, r, n, tints, { flat = 0.6, lump = 0.11 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = Q() * TAU;
    const up = Q();
    const rr = r * Math.sqrt(1 - up * up) * (0.5 + Q() * 0.5);
    const s = mm(lump * (0.75 + Q() * 0.5));
    out.push(P(G.ico(s, 1), pick(Q, tints), cx + Math.cos(a) * rr, cy + up * r * flat, cz + Math.sin(a) * rr, { s: [1, 0.78, 1], r: [Q(), Q() * 3, 0] }));
  }
  return out;
}

/**
 * An old Richmond oak: a squat gnarled trunk on flaring roots, great limbs thrown out low and
 * wide, a broad lumpy crown going gold at the edges. `kind`: 'ancient' (the biggest, with a hollow
 * and an owl in it), 'stag' (stag-headed: dead silver branches like antlers above the crown),
 * 'young'. Varies by seed.
 */
export function sxOak({ seed = 1, kind = 'ancient' } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 5 + (kind === 'stag' ? 1 : kind === 'young' ? 2 : 0));
  const k = kind === 'young' ? 0.62 : kind === 'stag' ? 0.86 : 1;
  const TR = mm(0.1 * k);
  const TH = mm(0.24 * k);
  // the trunk: squat, waisted, swelling where the limbs break out; burrs and ridges on it
  add(P(turned(R3([[TR * 1.55, 0], [TR * 1.2, 0.03 * k], [TR * 1.0, 0.08 * k], [TR * 0.94, 0.15 * k], [TR * 1.08, 0.21 * k], [TR * 1.3, TH], [TR * 0.9, TH + 0.05 * k], [0, TH + 0.06 * k]]), 9), K.bark));
  // roots: rounded humps running out under the grass
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Q() * 0.5;
    const r = TR * (1.2 + Q() * 0.3);
    add(P(G.sph(1, 8, 5), i % 2 ? K.barkDark : K.bark, Math.cos(a) * r, 0.006, Math.sin(a) * r, { s: [mm(0.09 * k), mm(0.03 * k), mm(0.032 * k)], r: [0, -a, 0] }));
  }
  // ridges of bark up the trunk, and burrs
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.2;
    const r = TR * 0.93;
    add(P(G.sph(1, 4, 4), i % 2 ? K.barkDark : K.barkLight, Math.cos(a) * r, 0.11 * k, Math.sin(a) * r, { s: [mm(0.016 * k), mm(0.1 * k), mm(0.016 * k)], r: [0, -a, (Q() - 0.5) * 0.3] }));
  }
  for (let i = 0; i < 5; i++) {
    const a = Q() * TAU;
    const y = (0.06 + Q() * 0.14) * k;
    add(P(G.dod(mm((0.02 + Q() * 0.014) * k)), pick(Q, [K.barkDark, K.barkLight, K.bark]), Math.cos(a) * TR * 0.98, y, Math.sin(a) * TR * 0.98));
  }
  // the limbs: thrown out long and nearly level, crooked at an elbow; each forks once
  const n = kind === 'young' ? 4 : 6;
  const ends = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Q() * 0.4;
    const out = (0.3 + Q() * 0.12) * k;
    const base = [Math.cos(a) * TR * 0.7, TH - 0.01 * k, Math.sin(a) * TR * 0.7];
    const elbow = [Math.cos(a + 0.25) * out * 0.5, TH + (0.05 + Q() * 0.05) * k, Math.sin(a + 0.25) * out * 0.5];
    const tip = [Math.cos(a) * out, TH + (0.12 + Q() * 0.08) * k, Math.sin(a) * out];
    add(limb(base, elbow, 0.042 * k, 0.03 * k, K.bark, 6), limb(elbow, tip, 0.03 * k, 0.015 * k, K.bark, 5));
    add(ball(0.03 * k, K.bark, elbow[0], elbow[1], elbow[2], FLAT, 5, 4));
    const fork = [Math.cos(a - 0.45) * out * 0.8, TH + (0.2 + Q() * 0.06) * k, Math.sin(a - 0.45) * out * 0.8];
    add(limb(elbow, fork, 0.02 * k, 0.01 * k, K.bark, 4));
    ends.push(tip, fork);
  }
  // the crown: a broad, flat, lobed canopy; a lobe over every branch end, the middle filled,
  // gold and rust beginning at the edges
  const tints = [K.oak, K.oakDark, K.oakLight, K.oak, K.oakDark, K.oakLight];
  const autumn = [K.oakGold, '#c98a2e', K.oakLight];
  ends.forEach(([x, y, z], i) => {
    add(...crownParts(Q, x, y + 0.04 * k, z, 0.1 * k, 3, i % 3 === 1 ? [...tints, ...autumn] : tints, { lump: 0.075 * k, flat: 0.5 }));
  });
  add(...crownParts(Q, 0, TH + 0.2 * k, 0, 0.3 * k, kind === 'young' ? 8 : 14, [...tints, ...tints, K.oakGold], { lump: 0.1 * k, flat: 0.32 }));
  add(P(G.ico(mm(0.22 * k), 1), K.oakDark, 0, TH + 0.2 * k, 0, { s: [1.45, 0.55, 1.45] }));
  if (kind === 'stag') {
    // dead limbs standing out of the crown, silver and forked like antlers
    for (const [a, h] of [[0.4, 0.58], [2.6, 0.54], [4.4, 0.62]]) {
      const b0 = [Math.cos(a) * 0.08 * k, TH + 0.32 * k, Math.sin(a) * 0.08 * k];
      const b1 = [Math.cos(a) * 0.16 * k, TH + h * k, Math.sin(a) * 0.16 * k];
      add(limb(b0, b1, 0.016 * k, 0.008 * k, '#d9d2c6', 4));
      add(limb(b1, [b1[0] + Math.cos(a + 1) * 0.07 * k, b1[1] + 0.06 * k, b1[2] + Math.sin(a + 1) * 0.07 * k], 0.008 * k, 0.004 * k, '#d9d2c6', 3));
      add(limb(b1, [b1[0] + Math.cos(a - 1) * 0.06 * k, b1[1] + 0.08 * k, b1[2] + Math.sin(a - 1) * 0.06 * k], 0.008 * k, 0.004 * k, '#d9d2c6', 3));
    }
  }
  if (kind === 'ancient') {
    // the hollow, low on the front, and the little owl looking out of it
    add(P(G.sph(0.04, 8, 6), K.night, 0, 0.14, TR * 0.9, { s: [0.75, 1.15, 0.5] }));
    add(P(G.tor(0.034, 0.008, 4, 10), K.barkDark, 0, 0.14, TR * 0.98, { s: [0.85, 1.2, 1] }));
    add(P(G.sph(0.019, 7, 5), '#a8734c', 0, 0.13, TR * 1.0), P(G.sph(0.016, 7, 5), '#c9956a', 0, 0.155, TR * 1.02));
    for (const s of [-1, 1]) {
      add(ball(0.0065, '#fff1c2', s * 0.008, 0.158, TR * 1.02 + 0.013, FLAT, 6, 4), ball(0.0035, K.night, s * 0.008, 0.158, TR * 1.02 + 0.018, FLAT, 4, 3));
      add(P(G.cone(0.005, 0.012, 3), '#a8734c', s * 0.01, 0.172, TR * 1.0, FLAT));
    }
    add(P(G.cone(0.004, 0.008, 3), '#ffab3a', 0, 0.149, TR * 1.02 + 0.016, { r: [RIGHT, 0, 0], noCast: true }));
  }
  // acorns and fallen leaves in the grass about the foot
  for (let i = 0; i < 6; i++) {
    const a = Q() * TAU;
    const r = TR * 2 + Q() * 0.12 * k;
    add(box(0.016, 0.002, 0.01, pick(Q, [K.oakGold, K.bracken, K.oakLight]), Math.cos(a) * r, 0.001, Math.sin(a) * r, { r: [0, Q() * 3, 0], noCast: true }));
  }
  return g;
}

/**
 * A red deer's parts, nose toward +x, about 0.2 long and 0.2 to 0.34 tall: `kind` 'stag' (antlers,
 * a dark shaggy mane), 'hind', 'fawn' (small, spotted); `pose` 'stand', 'graze' (head down), 'bellow'
 * (head thrown up, mouth open), 'fight' (head low, antlers forward), 'leap' (legs stretched out),
 * 'lie' (folded on the grass).
 */
function deerParts(kind = 'stag', pose = 'stand', seed = 1) {
  const k = kind === 'fawn' ? 0.62 : kind === 'hind' ? 0.9 : 1;
  const coat = kind === 'fawn' ? '#c07a45' : kind === 'hind' ? '#b86c40' : K.deer;
  const p = [];
  const lie = pose === 'lie';
  const leap = pose === 'leap';
  const by = (lie ? 0.055 : 0.12) * k + (leap ? 0.02 : 0);
  const tilt = leap ? 0.12 : 0;
  // the body, the pale belly and rump, a short dark tail
  p.push(P(G.sph(1, 9, 6), coat, 0, by, 0, { s: [0.088 * k, 0.05 * k, 0.044 * k], r: [0, 0, tilt] }));
  p.push(P(G.sph(1, 7, 4), K.deerBelly, 0.005 * k, by - 0.018 * k, 0, { s: [0.07 * k, 0.03 * k, 0.034 * k], r: [0, 0, tilt] }));
  p.push(P(G.sph(1, 6, 4), '#f4e6cc', -0.078 * k, by + 0.006 * k, 0, { s: [0.018 * k, 0.034 * k, 0.03 * k] }));
  p.push(box(0.012 * k, 0.022 * k, 0.012 * k, K.deerDark, -0.09 * k, by + 0.026 * k, 0, { r: [0, 0, 0.5], noCast: true }));
  if (kind === 'fawn') {
    for (let i = 0; i < 10; i++) {
      const x = (-0.05 + (i % 5) * 0.025) * k;
      const s = i < 5 ? 1 : -1;
      p.push(ball(0.0045, K.white, x + (i % 2) * 0.006, by + 0.03 * k, s * 0.03 * k, FLAT, 4, 3));
    }
  }
  // the legs: a thigh and a shank each, folded, planted, or flung out in a leap
  const legs = [[0.052, 0.022, 1], [0.052, -0.022, 1], [-0.056, 0.022, -1], [-0.056, -0.022, -1]];
  for (const [lx, lz, front] of legs) {
    const hip = [lx * k, by - 0.02 * k, lz * k];
    let knee;
    let foot;
    if (lie) {
      knee = [lx * k + front * 0.03 * k, 0.012, lz * k * 1.3];
      foot = [lx * k - front * 0.02 * k, 0.008, lz * k * 1.3];
    } else if (leap) {
      knee = [lx * k + front * 0.05 * k, by - 0.06 * k, lz * k];
      foot = [lx * k + front * 0.1 * k, by - 0.07 * k - (front > 0 ? 0 : 0.01), lz * k];
    } else {
      const bend = pose === 'graze' && front > 0 ? 0.008 : 0;
      knee = [lx * k - front * 0.006 * k + bend, 0.06 * k, lz * k];
      foot = [lx * k + (front > 0 ? 0.002 : -0.004) * k, 0.006, lz * k];
    }
    p.push(limb(hip, knee, 0.013 * k, 0.008 * k, coat, 5), limb(knee, foot, 0.007 * k, 0.0055 * k, coat, 4));
    p.push(ball(0.007 * k, K.night, foot[0], foot[1], foot[2], FLAT, 4, 3));
  }
  // the neck and the head; the head's frame turns by `pitch` about its own origin
  const heads = {
    stand: [[0.06, 0.14], [0.125, 0.215], -0.3],
    graze: [[0.07, 0.11], [0.13, 0.03], -1.35],
    bellow: [[0.06, 0.14], [0.1, 0.25], 0.75],
    fight: [[0.07, 0.12], [0.135, 0.1], -0.85],
    leap: [[0.065, 0.16], [0.12, 0.25], -0.1],
    lie: [[0.055, 0.08], [0.09, 0.17], -0.2],
  };
  const [[nx, ny], [hx, hy], pitch] = heads[pose] || heads.stand;
  const ox = hx * k;
  const oy = hy * k + (leap ? 0.02 : 0);
  const at = (x, y, z) => [ox + (x * Math.cos(pitch) - y * Math.sin(pitch)) * k, oy + (x * Math.sin(pitch) + y * Math.cos(pitch)) * k, z * k];
  const neckBase = [nx * k, (ny - (lie ? 0.06 : 0)) * k + (leap ? 0.02 : 0), 0];
  p.push(limb(neckBase, at(-0.012, -0.004, 0), 0.026 * k, 0.016 * k, coat, 6));
  if (kind === 'stag') {
    // the rutting mane: a dark shaggy ruff round the neck
    const mx = (neckBase[0] + ox) / 2;
    const my = (neckBase[1] + oy) / 2;
    p.push(P(G.sph(1, 7, 5), K.deerMane, mx, my - 0.008 * k, 0, { s: [0.036 * k, 0.038 * k, 0.03 * k] }));
    p.push(P(G.cone(0.014 * k, 0.04 * k, 4), K.deerMane, mx + 0.006, my - 0.04 * k, 0, { r: [0, 0, Math.PI - 0.2], noCast: true }));
  }
  const put = (m, x, y, z, rz = 0, rx = 0) => {
    const [px, py, pz] = at(x, y, z);
    m.position.set(px, py, pz);
    m.rotation.order = 'ZYX';
    m.rotation.set(rx, 0, rz + pitch);
    return m;
  };
  // skull, muzzle, nose, jaw (dropped open to bellow), eyes, ears
  p.push(put(P(G.sph(1, 7, 5), coat, 0, 0, 0, { s: [0.024 * k, 0.02 * k, 0.018 * k] }), 0, 0, 0));
  p.push(put(P(G.cyl(mm(0.009 * k), mm(0.014 * k), mm(0.04 * k), 6), coat), 0.026, -0.006, 0, -RIGHT));
  p.push(put(ball(0.0075 * k, K.night, 0, 0, 0, FLAT, 5, 4), 0.046, -0.006, 0));
  if (pose === 'bellow') {
    p.push(put(P(G.cyl(mm(0.004 * k), mm(0.009 * k), mm(0.034 * k), 5), K.deerDark), 0.024, -0.022, 0, -RIGHT - 0.5));
    p.push(put(ball(0.006 * k, '#7a2a2a', 0, 0, 0, FLAT, 5, 4), 0.038, -0.016, 0));
  }
  for (const s of [-1, 1]) {
    p.push(put(ball(0.0045 * k, K.night, 0, 0, 0, FLAT, 4, 3), 0.01, 0.008, s * 0.015));
    p.push(put(P(G.cone(mm(0.009 * k), mm((kind === 'fawn' ? 0.042 : 0.032) * k), 4), coat, 0, 0, 0, { s: [1, 1, 0.45] }), -0.012, 0.022, s * 0.016, 0, s * -0.9));
  }
  if (kind === 'stag') {
    // antlers: a long beam sweeping up and back, brow, bez and trez tines forward, a crown on top
    const n = 3 + (seed % 2);
    for (const s of [-1, 1]) {
      const beam = [[-0.004, 0.018, s * 0.012], [-0.012, 0.06, s * 0.04], [-0.026, 0.11, s * 0.062], [-0.04, 0.16, s * 0.07], [-0.036, 0.2, s * 0.06]];
      p.push(P(bar(beam.map(([x, y, z]) => at(x, y, z)), mm(0.0055 * k), { sides: 4, seg: 12 }), K.antler));
      const tines = [[1, 0.04, 0.035], [1, 0.024, 0.03], [2, 0.03, 0.03]];
      for (const [i, fwd, up] of tines.slice(0, n - 1)) {
        const [bx, by2, bz] = beam[i];
        p.push(P(bar([at(bx, by2, bz), at(bx + fwd * 0.6, by2 + up * 0.4, bz + s * 0.006), at(bx + fwd, by2 + up, bz + s * 0.01)], mm(0.0035 * k), { sides: 3, seg: 6 }), K.antler, 0, 0, 0, FLAT));
      }
      for (const [dx, dz] of [[0.02, 0.008], [-0.01, 0.02], [-0.022, -0.004]]) {
        const [bx, by2, bz] = beam[4];
        p.push(P(bar([at(bx, by2, bz), at(bx + dx, by2 + 0.036, bz + s * dz)], mm(0.003 * k), { sides: 3, seg: 2 }), K.antlerDark, 0, 0, 0, FLAT));
      }
    }
  }
  return p;
}

/** A deer standing about. `kind` stag, hind or fawn; `pose` as for deerParts; a stag that bellows breathes out a cloud. */
export function sxDeer({ kind = 'hind', pose = 'graze', seed = 1 } = {}) {
  const g = group();
  for (const m of deerParts(kind, pose, seed)) g.add(m);
  if (pose === 'bellow') {
    const breath = ghost(live(group()));
    const puffs = [0, 1, 2].map((i) => {
      const m = P(G.ico(mm(0.014 + i * 0.005), 0), puff(), 0, 0, 0, FLAT);
      breath.add(m);
      return m;
    });
    g.add(breath);
    g.userData.tick = (env) => {
      const c = (env.t + seed * 0.7) % 3.2;
      puffs.forEach((m, i) => {
        const k = clamp01((c - i * 0.18) / 1.4);
        m.visible = k > 0 && k < 1;
        m.position.set(0.15 + k * 0.08, 0.3 + k * 0.08, 0);
        m.scale.setScalar(0.6 + k * 1.4);
      });
    };
    g.userData.tick({ t: 0, since: -1 });
  }
  return g;
}

/**
 * The domed picture house on the square: a cream Edwardian front of three bays, arched windows,
 * a pediment, a corner tower carrying a green copper dome and lantern, and a canopy of bulbs over
 * the doors; posters in the frames (one of them a fin in blue water), a queue outside.
 */
export function sxCinema({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.44;
  const D = 0.26;
  const H = 0.27;
  const cream = '#f7e7c2';
  const creamShade = '#e6d0a0';
  const red = '#b8473a';
  // the hall behind: red brick, a pitched slate roof
  add(blk(W - 0.02, H - 0.02, D - 0.06, red, 0.0, 0, -0.03));
  add(P(ridgeRoof(D - 0.06, W - 0.04, 0.09), '#6c7890', 0, H - 0.02, -0.03, { r: [0, RIGHT, 0] }));
  // the front: three bays with real openings, a band of rustication below
  const fw = W;
  const fh = H;
  const holes = [
    [-0.14, 0.15, 0.05, 0.05, 1], [0, 0.15, 0.07, 0.06, 1], [0.14, 0.15, 0.05, 0.05, 1],
    [-0.14, 0.035, 0.06, 0.07, 0], [0, 0.03, 0.1, 0.075, 0], [0.14, 0.035, 0.06, 0.07, 0],
    [0, 0.225, 0.034, 0, 2],
  ];
  const crown = [[fw / 2, fh], [0.09, fh], [0, fh + 0.06], [-0.09, fh], [-fw / 2, fh]];
  add(...skin(fw, fh, holes, cream, { t: 0.012, dark: '#3a2f4a', crown }));
  add(P(pierced(0.2, 0.02, 0.016, [], [[0.1, 0.02], [0, 0.07], [-0.1, 0.02]]), creamShade, 0, fh - 0.01, 0.0));
  for (const y of [0.115, H - 0.012]) add(box(fw + 0.02, 0.012, 0.022, creamShade, 0, y, 0.005));
  for (const x of [-0.21, -0.07, 0.07, 0.21]) add(blk(0.018, H - 0.02, 0.016, creamShade, x, 0.0, 0.004));
  for (let i = 0; i < 4; i++) add(box(fw, 0.004, 0.014, creamShade, 0, 0.02 + i * 0.026, 0.003, FLAT));
  // the canopy over the doors, edged with bulbs
  add(box(0.3, 0.012, 0.07, K.night, 0, 0.12, 0.04));
  add(box(0.3, 0.02, 0.004, '#d9262c', 0, 0.112, 0.076));
  for (let i = 0; i < 15; i++) add(ball(0.004, lamp(), -0.14 + i * 0.02, 0.1, 0.078, FLAT, 4, 3));
  for (const x of [-0.14, 0.14]) add(rod([x, 0.126, 0.075], [x, 0.2, 0.0], 0.0025, K.night, 3));
  // posters in frames either side of the doors: a fin in blue water, a rocket, a heart
  const posters = [
    [-0.2, '#2f6fd0', (x, y) => [P(G.cone(0.012, 0.022, 3), '#8d93a8', x, y + 0.004, 0.024, { s: [1, 1, 0.3], noCast: true }), box(0.034, 0.008, 0.003, '#6fb6ff', x, y - 0.014, 0.024, FLAT)]],
    [0.2, '#2b2733', (x, y) => [P(G.cone(0.007, 0.03, 4), '#e4483c', x, y, 0.024, { s: [1, 1, 0.3], noCast: true }), ball(0.004, K.gold, x - 0.01, y + 0.016, 0.024, FLAT, 4, 3)]],
  ];
  for (const [x, c, motif] of posters) {
    add(box(0.044, 0.064, 0.006, K.gold, x, 0.065, 0.017), box(0.036, 0.056, 0.004, c, x, 0.065, 0.021, FLAT));
    add(...motif(x, 0.065));
  }
  // the corner tower and its dome
  const tx = W / 2 - 0.02;
  const tz = 0.02;
  add(blk(0.11, H + 0.1, 0.11, cream, tx, 0, tz));
  for (const y of [0.115, H + 0.09]) add(blk(0.124, 0.014, 0.124, creamShade, tx, y, tz));
  for (const [dx, dz, ry] of [[0, 0.056, 0], [0.056, 0, RIGHT]]) {
    const f = group(tx + dx, 0.17, tz + dz);
    f.rotation.y = ry;
    f.add(...skin(0.06, 0.12, [[0, 0.02, 0.03, 0.06, 1]], cream, { t: 0.004, dark: '#3a2f4a' }));
    add(f);
  }
  const dome = R3([[0.068, 0], [0.068, 0.02], [0.062, 0.024], [0.06, 0.05], [0.052, 0.08], [0.036, 0.105], [0.016, 0.118], [0, 0.12]]);
  add(cyl(0.066, 0.066, 0.02, 12, creamShade, tx, H + 0.104, tz));
  add(P(turned(dome, 14), K.copper, tx, H + 0.124, tz));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(P(bar(dome.slice(1, 7).map(([r, y]) => [tx + Math.cos(a) * (r + 0.002), H + 0.124 + y, tz + Math.sin(a) * (r + 0.002)]), 0.003, { sides: 3, seg: 8 }), K.copperDark, 0, 0, 0, FLAT));
  }
  // the lantern on top: little columns, a cap, a gilt ball
  const ly = H + 0.24;
  add(cyl(0.022, 0.022, 0.006, 8, creamShade, tx, ly, tz));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    add(cyl(0.003, 0.003, 0.034, 4, cream, tx + Math.cos(a) * 0.017, ly + 0.006, tz + Math.sin(a) * 0.017, FLAT));
  }
  add(P(G.cone(0.026, 0.03, 8), K.copper, tx, ly + 0.055, tz), ball(0.007, gilt(), tx, ly + 0.076, tz, FLAT));
  // a queue along the front, under the canopy
  const Q = rng(seed);
  for (let i = 0; i < 3; i++) {
    const m = group(-0.06 - i * 0.05, 0, 0.11 + i * 0.01);
    for (const part of personParts(pick(Q, ['#e4483c', '#2fb8a8', '#ffcb47', '#7a5cc9', '#2f6fd0']), { head: SKIN[(seed + i) % 3], hat: i === 1 ? '#2b2733' : null })) m.add(part);
    m.scale.setScalar(0.85);
    add(m);
  }
  return g;
}

/** A market stall, front to +z: `kind` fruit, fabric, fish, spice or hats; a roof of striped canvas on poles. */
/** A stall's trestle, cloth, poles, striped roof and its stallholder, front to +z. */
function stallBase(kind, seed) {
  const p = [];
  const Q = rng(seed * 7 + 2);
  const W = 0.2;
  const Dp = 0.1;
  const canvas = { fruit: ['#2fa36b', K.white], fabric: ['#e4483c', '#ffcb47'], fish: ['#2f6fd0', K.white], spice: ['#ff8a3c', '#fff1d6'], hats: ['#7a5cc9', '#ffcb47'] }[kind] || ['#2fa36b', K.white];
  // the trestle and its cloth
  p.push(blk(W, 0.006, Dp, K.wood, 0, 0.058, 0));
  for (const x of [-W / 2 + 0.01, W / 2 - 0.01]) for (const z of [-Dp / 2 + 0.008, Dp / 2 - 0.008]) p.push(cyl(0.004, 0.004, 0.058, 4, K.woodDark, x, 0, z, FLAT));
  p.push(box(W + 0.004, 0.036, 0.003, canvas[0], 0, 0.044, Dp / 2 + 0.002, FLAT));
  // the roof: striped canvas on four poles, a scalloped valance
  for (const x of [-W / 2 + 0.006, W / 2 - 0.006]) for (const z of [-Dp / 2, Dp / 2 + 0.02]) p.push(cyl(0.003, 0.003, 0.17, 4, K.night, x, 0, z, FLAT));
  for (let i = 0; i < 6; i++) p.push(box(mm(W / 6), 0.005, Dp + 0.05, canvas[i % 2], -W / 2 + (i + 0.5) * (W / 6), 0.175, 0.01, { r: [-0.22, 0, 0] }));
  for (let i = 0; i < 6; i++) p.push(P(G.cyl(mm(W / 12), mm(W / 12), 0.004, 8, Math.PI), canvas[i % 2], -W / 2 + (i + 0.5) * (W / 6), 0.17, 0.043, { r: [RIGHT, 0, 0], noCast: true }));
  const m = group(0.04 * (seed % 2 ? 1 : -1), 0, -Dp / 2 - 0.035);
  for (const part of personParts(pick(Q, ['#e4483c', '#2f6fd0', '#2fa36b', '#ffcb47']), { head: SKIN[1 + (seed % 2)], hat: kind === 'fish' ? K.white : null })) m.add(part);
  p.push(m);
  return p;
}

export function sxStall({ kind = 'fruit', seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 3 + 1);
  const W = 0.2;
  const Dp = 0.1;
  add(...stallBase(kind, seed));
  if (kind === 'fruit') {
    // pyramids of mangoes, limes and oranges, a hand of plantains, a scale, yams in a box
    const heaps = [['#ffb02e', -0.065], ['#7ed65a', -0.02], ['#ff8a3c', 0.025]];
    for (const [c, x] of heaps) {
      for (let r = 0; r < 3; r++) for (let i = 0; i <= 2 - r; i++) add(ball(0.0095, c, x + (i - (2 - r) / 2) * 0.017, 0.073 + r * 0.014, 0.012 - r * 0.006, FLAT, 5, 4));
    }
    add(P(G.tor(0.022, 0.006, 3, 8, 2.4), '#9fd04a', 0.07, 0.075, 0.01, { r: [RIGHT, 0, 0.4], noCast: true }));
    add(blk(0.03, 0.03, 0.022, K.night, 0.072, 0.064, -0.028), P(G.cyl(0.016, 0.016, 0.003, 10), K.silver, 0.072, 0.098, -0.028, FLAT));
    add(blk(0.06, 0.03, 0.04, K.wood, -0.05, 0, Dp / 2 + 0.03));
    for (let i = 0; i < 3; i++) add(P(G.cyl(0.008, 0.01, 0.05, 5), '#8a5a3a', -0.065 + i * 0.015, 0.034, Dp / 2 + 0.03, { r: [0, 0, RIGHT + 0.2], noCast: true }));
  } else if (kind === 'fabric') {
    // bolts of printed cloth stood on end, and lengths hung from the roof in bold bands
    const prints = [['#ff6f00', '#2f6fd0'], ['#2fa36b', '#ffcb47'], ['#e4483c', '#2b2733'], ['#b594ff', '#ffcb47'], ['#2fb8a8', '#ff3d8b']];
    prints.forEach(([a, b], i) => {
      const x = -0.08 + i * 0.04;
      add(cyl(0.013, 0.013, 0.05, 8, a, x, 0.064, 0.012));
      for (const y of [0.074, 0.094]) add(cyl(0.0135, 0.0135, 0.007, 8, b, x, y, 0.012, FLAT));
    });
    for (let i = 0; i < 4; i++) {
      const [a, b] = prints[(i + 1) % prints.length];
      const x = -0.075 + i * 0.05;
      add(box(0.036, 0.09, 0.003, a, x, 0.12, -Dp / 2 + 0.006));
      for (let j = 0; j < 3; j++) add(box(0.036, 0.01, 0.0035, b, x, 0.09 + j * 0.026, -Dp / 2 + 0.006, FLAT));
      add(P(G.cone(0.006, 0.014, 3), b, x, 0.15, -Dp / 2 + 0.008, { r: [RIGHT, 0, 0], noCast: true }));
    }
  } else if (kind === 'fish') {
    // a bed of ice, fish laid head to tail, a lobster, a red snapper on top
    add(box(W - 0.02, 0.01, Dp - 0.016, '#eaf7ff', 0, 0.066, 0));
    for (let i = 0; i < 6; i++) {
      const x = -0.07 + i * 0.028;
      const c = i === 2 ? '#e4483c' : pick(Q, ['#a9b9cc', '#8d9db8', '#c9d4e0']);
      add(P(G.sph(1, 6, 4), c, x, 0.076, 0.0, { s: [0.009, 0.006, 0.03], r: [0, (i % 2) * 0.3, 0] }));
      add(P(G.cone(0.008, 0.014, 3), c, x, 0.076, -0.034, { r: [-RIGHT, 0, 0], s: [1, 1, 0.4], noCast: true }));
    }
    add(P(G.sph(1, 6, 4), '#e4483c', 0.06, 0.08, 0.03, { s: [0.022, 0.008, 0.01] }));
    for (const s of [-1, 1]) add(P(G.cone(0.005, 0.02, 3), '#e4483c', 0.085, 0.08, 0.03 + s * 0.01, { r: [0, 0, -RIGHT], noCast: true }));
  } else if (kind === 'spice') {
    // sacks rolled down to show heaps of spice in four colours, scoops in them
    ['#e4483c', '#ffcb47', '#8a5a3a', '#ff8a3c'].forEach((c, i) => {
      const x = -0.07 + i * 0.047;
      add(cyl(0.019, 0.022, 0.03, 8, '#d9c39a', x, 0.064, 0.01));
      add(P(G.dome(0.018, 8, 3), c, x, 0.094, 0.01, { s: [1, 0.7, 1] }));
    });
    add(box(0.004, 0.003, 0.03, K.silver, -0.023, 0.104, 0.01, { r: [0.4, 0.3, 0], noCast: true }));
  } else {
    // hats on stands: a straw trilby, a church hat with a brim like a saucer, a knitted one
    for (const [x, c, brim] of [[-0.065, '#e8c56a', 0.026], [0.0, '#e4483c', 0.04], [0.065, '#2fb8a8', 0.02]]) {
      add(cyl(0.003, 0.004, 0.03, 4, K.night, x, 0.064, 0.0, FLAT));
      add(cyl(brim, brim, 0.004, 12, c, x, 0.096, 0), P(G.dome(0.016, 8, 3), c, x, 0.1, 0));
    }
  }
  return g;
}

/**
 * The covered market: a long front of red brick with buff terracotta bands, a tall round-headed
 * entrance at either end with a fanlight, shop windows between, and over it all a ridge of glass on
 * iron ribs. Along X, `length` long, front to +z.
 */
export function sxMarketHall({ length = 0.8, seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const D = 0.26;
  const H = 0.17;
  const brick = K.brickRed;
  const buff = '#f0d9a6';
  // the body
  add(blk(length, H, D, brick, 0, 0, 0));
  // the front: shop windows between the two great entrances
  const holes = [];
  const n = Math.max(2, Math.round((length - 0.3) / 0.085));
  for (let i = 0; i < n; i++) {
    const x = mm(-length / 2 + 0.15 + (i + 0.5) * ((length - 0.3) / n));
    holes.push([x, 0.012, 0.05, 0.065, 0], [x, 0.1, 0.034, 0.03, 1]);
  }
  for (const s of [-1, 1]) holes.push([mm(s * (length / 2 - 0.075)), 0, 0.09, 0.1, 1]);
  const front = group(0, 0, D / 2 + 0.012);
  front.add(...skin(length, H, holes, brick, { t: 0.012, dark: '#3a2f4a' }));
  add(front);
  for (const y of [0.088, H - 0.01]) add(box(length + 0.016, 0.012, 0.02, buff, 0, y, D / 2 + 0.008));
  add(box(length + 0.024, 0.01, 0.03, buff, 0, H + 0.005, D / 2 + 0.006));
  // the entrances: buff surrounds, fanlights, the market's sign-board (blank, gilded) over them
  for (const s of [-1, 1]) {
    const x = s * (length / 2 - 0.075);
    add(P(G.tor(0.047, 0.008, 4, 12, Math.PI), buff, x, 0.1, D / 2 + 0.014, FLAT));
    add(P(G.cyl(0.044, 0.044, 0.004, 12, Math.PI), pane(), x, 0.1, D / 2 + 0.006, { r: [RIGHT, 0, -RIGHT], noCast: true }));
    for (let i = 1; i < 5; i++) add(box(0.002, 0.04, 0.003, K.night, x, 0.12, D / 2 + 0.009, { r: [0, 0, (i / 5 - 0.5) * Math.PI], noCast: true }));
    add(blk(0.12, 0.05, 0.016, buff, x, H, D / 2 + 0.006), box(0.09, 0.026, 0.004, gilt(), x, H + 0.025, D / 2 + 0.016, FLAT));
    add(P(G.cone(0.016, 0.022, 4), buff, x, H + 0.061, D / 2 + 0.006, { r: [0, Math.PI / 4, 0] }));
    // a glimpse inside: a stall's striped awning under the arch
    for (let i = 0; i < 4; i++) add(box(0.02, 0.004, 0.03, i % 2 ? '#ffcb47' : '#2fa36b', x - 0.03 + i * 0.02, 0.075, D / 2 - 0.01, { r: [0.4, 0, 0], noCast: true }));
  }
  // the glass ridge: two sloping planes of glass on iron ribs, a ventilator along the top
  const RW = D - 0.04;
  const RH = 0.1;
  const slope = Math.atan2(RH, RW / 2);
  const side = Math.hypot(RH, RW / 2);
  for (const sz of [-1, 1]) {
    add(box(length - 0.04, 0.006, mm(side), pane(), 0, H + RH / 2, sz * RW / 4, { r: [sz * slope, 0, 0] }));
  }
  const ribs = Math.round((length - 0.04) / 0.045);
  for (let i = 0; i <= ribs; i++) {
    const x = mm(-(length - 0.04) / 2 + i * ((length - 0.04) / ribs));
    add(P(bar([[x, H, -RW / 2], [x, H + RH + 0.003, 0], [x, H, RW / 2]], 0.003, { sides: 3, seg: 2 }), K.ironDark, 0, 0, 0, FLAT));
  }
  add(blk(length - 0.03, 0.03, 0.04, K.ironDark, 0, H + RH - 0.006, 0), blk(length - 0.02, 0.006, 0.05, K.iron, 0, H + RH + 0.022, 0));
  for (const s of [-1, 1]) add(P(pierced(RW, RH, 0.008, [], [[RW / 2, 0], [0, RH], [-RW / 2, 0]]), brick, s * (length / 2 - 0.02), H, 0, { r: [0, RIGHT, 0] }));
  // pigeons along the ridge
  const Q = rng(seed);
  for (let i = 0; i < 4; i++) {
    const x = mm(-length / 2 + 0.1 + Q() * (length - 0.2));
    add(P(G.sph(1, 6, 4), '#8d93a8', x, H + RH + 0.045, 0, { s: [0.016, 0.016, 0.022], r: [0, Q() * 3, 0] }), ball(0.009, '#a9afc2', x, H + RH + 0.06, 0.01, FLAT, 5, 3));
  }
  return g;
}

/**
 * The windmill on Brixton Hill: a tarred brick tower tapering up to a white boat-shaped cap, four
 * white sails of lattice and shutters turning, a fantail behind, a little door and windows. On its
 * own lawn with a picket fence; front (the sails) to +z.
 */
export function sxWindmill({ seed = 1 } = {}) {
  const g = group();
  // the hill: a grassy mound with a worn path up it, the mill on its flat top
  g.add(P(turned(R3([[0.32, 0], [0.295, 0.022], [0.26, 0.05], [0.23, 0.066], [0.2, 0.072], [0, 0.072]]), 18), '#6fcf5c'));
  g.add(P(turned(R3([[0.3, 0.012], [0.27, 0.04], [0.24, 0.06], [0.2, 0.073], [0, 0.074]]), 18, 0.5, 0.72), '#e8d9b8', 0, 0.002, 0, FLAT));
  for (const [a, r, c] of [[0.1, 0.26, '#ff6f9a'], [2.2, 0.27, '#ffcb47'], [4.0, 0.25, '#b594ff'], [5.2, 0.27, '#ff6f9a']]) {
    g.add(P(G.ico(0.03, 0), '#3f9a4a', Math.cos(a) * r, 0.03, Math.sin(a) * r, { s: [1, 0.6, 1] }), ball(0.008, c, Math.cos(a) * r, 0.05, Math.sin(a) * r, FLAT, 4, 3));
  }
  const t = group(0, 0.072, 0);
  g.add(t);
  const add = (...m) => t.add(...m);
  const H = 0.38;
  const tar = '#3a3340';
  const tarLight = '#4f4757';
  add(P(turned(R3([[0.1, 0], [0.098, 0.02], [0.088, 0.12], [0.074, 0.26], [0.062, H], [0, H]]), 12), tar));
  // bands of tar laid on thicker, the door, windows going up round the tower
  for (const y of [0.06, 0.16, 0.26]) add(P(G.tor(mm(0.096 - y * 0.09), 0.004, 3, 14), tarLight, 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(blk(0.04, 0.07, 0.01, '#ffcb47', 0, 0, 0.096), box(0.046, 0.008, 0.016, K.white, 0, 0.074, 0.1));
  for (const [a, y] of [[0.3, 0.12], [2.4, 0.18], [-0.5, 0.25], [1.6, 0.31]]) {
    const r = 0.1 - y * 0.1;
    add(box(0.022, 0.028, 0.008, K.white, Math.sin(a) * r, y, Math.cos(a) * r, { r: [0, a, 0] }), box(0.014, 0.02, 0.004, '#3d4a6a', Math.sin(a) * (r + 0.004), y, Math.cos(a) * (r + 0.004), { r: [0, a, 0], noCast: true }));
  }
  // the cap: a white ogee boat with a curb, a finial
  add(cyl(0.068, 0.068, 0.012, 12, K.white, 0, H, 0));
  add(P(turned(R3([[0.066, 0], [0.07, 0.016], [0.058, 0.044], [0.032, 0.072], [0.01, 0.084], [0, 0.086]]), 12), K.white, 0, H + 0.012, 0, { s: [0.85, 1, 1.25] }));
  add(ball(0.008, K.white, 0, H + 0.1, 0, FLAT));
  // the fantail at the back, on its frame
  add(rod([0, H + 0.02, -0.06], [0, H + 0.02, -0.15], 0.004, K.white, 4), rod([0, H + 0.0, -0.05], [0, H + 0.06, -0.15], 0.003, K.white, 3));
  const fan = live(group(0, H + 0.06, -0.152));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    fan.add(box(0.008, 0.04, 0.003, i % 2 ? K.white : '#e4483c', Math.sin(a) * 0.022, Math.cos(a) * 0.022, 0, { r: [0, 0, -a] }));
  }
  fan.rotation.y = RIGHT;
  const fanHold = group();
  fanHold.add(fan);
  add(fanHold);
  // the sails on their windshaft: stocks, whips, lattice bars and shutters
  const sails = live(group(0, H + 0.04, 0.1));
  sails.add(cyl(0.014, 0.014, 0.03, 8, K.night, 0, -0.015, 0, { r: [RIGHT, 0, 0] }));
  for (let i = 0; i < 4; i++) {
    const arm = group();
    arm.rotation.z = (i / 4) * TAU;
    arm.add(box(0.012, 0.2, 0.008, K.white, 0, 0.11, 0));
    arm.add(box(0.05, 0.15, 0.003, '#e8e2d6', 0.022, 0.13, -0.006));
    for (let j = 0; j < 7; j++) arm.add(box(0.05, 0.003, 0.004, K.white, 0.022, 0.065 + j * 0.022, -0.003, FLAT));
    arm.add(box(0.003, 0.15, 0.004, K.white, 0.046, 0.13, -0.003, FLAT));
    sails.add(arm);
  }
  sails.add(ball(0.016, K.night, 0, 0, 0.008, FLAT));
  add(sails);
  // a fence of white pickets round the top (a gate where the path comes up), a bench, a sack of flour
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    if (Math.abs(a - 0.6) < 0.16) continue;
    add(box(0.008, 0.04, 0.004, K.white, Math.cos(a) * 0.19, 0.02, Math.sin(a) * 0.19, { r: [0, -a + RIGHT, 0], noCast: true }));
  }
  add(P(G.tor(0.19, 0.0025, 3, 28), K.white, 0, 0.034, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(blk(0.05, 0.006, 0.016, K.wood, -0.12, 0.022, 0.1, { r: [0, 0.6, 0] }), blk(0.05, 0.02, 0.004, K.wood, -0.125, 0.03, 0.093, { r: [0, 0.6, 0] }));
  for (const [dx, dz] of [[-0.018, 0.0], [0.018, 0.0]]) add(blk(0.004, 0.022, 0.012, K.woodDark, -0.12 + dx * 0.8, 0, 0.1 + dx * 0.6 + dz, FLAT));
  add(P(G.sph(1, 6, 4), '#f4ead6', 0.08, 0.024, 0.12, { s: [0.016, 0.024, 0.014] }), box(0.016, 0.004, 0.004, '#c9a06a', 0.08, 0.05, 0.12, FLAT));
  g.userData.tick = (env) => {
    sails.rotation.z = -env.t * 0.7 - seed;
    fan.rotation.x = env.t * 2.4;
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/**
 * The gable end of a terrace painted over with a mural in flat colour: a rainbow, a sun, two
 * dancers, a big hand of welcome; the house's front behind with its chimney. Mural to +z.
 */
export function sxMural({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.34;
  const H = 0.3;
  const D = 0.2;
  const brick = K.brick;
  // the house: a gable wall facing +z, its roof running back along -z
  add(P(pierced(W, H, D, [], [[W / 2, H], [0, H + 0.12], [-W / 2, H]]), brick, 0, 0, -D / 2));
  add(P(ridgeRoof(W + 0.02, D + 0.02, 0.12), '#6c7890', 0, H, 0));
  add(blk(0.05, 0.08, 0.05, brick, 0.1, H + 0.04, -0.03), cyl(0.008, 0.008, 0.02, 6, '#e0865a', 0.09, H + 0.12, -0.03), cyl(0.008, 0.008, 0.016, 6, '#e0865a', 0.11, H + 0.12, -0.03));
  // the mural, laid on the wall in thin plates
  const z = D / 2 + 0.002;
  add(P(pierced(W - 0.02, H - 0.02, 0.003, [], [[(W - 0.02) / 2, H - 0.02], [0, H + 0.09], [-(W - 0.02) / 2, H - 0.02]]), '#6fc8f0', 0, 0.01, z, FLAT));
  const bands = ['#e4483c', '#ff8a3c', '#ffcb47', '#3dbb5a', '#2f6fd0', '#7a5cc9'];
  bands.forEach((c, i) => add(P(G.tor(mm(0.15 - i * 0.016), 0.008, 3, 16, Math.PI), c, -0.0, 0.07, z + 0.003 + i * 0.0003, FLAT)));
  add(P(G.cyl(0.04, 0.04, 0.003, 14), '#ffcb47', 0.08, 0.3, z + 0.004, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(P(G.cone(0.01, 0.026, 3), '#ff8a3c', 0.08 + Math.cos(a) * 0.056, 0.3 + Math.sin(a) * 0.056, z + 0.004, { r: [0, 0, a - RIGHT], s: [1, 1, 0.2], noCast: true }));
  }
  // two dancers in silhouette, arms up, and a big open hand
  for (const [x, c, lean] of [[-0.09, '#2b2733', 0.3], [0.04, '#b8473a', -0.25]]) {
    add(P(G.cyl(0.018, 0.026, 0.08, 6), c, x, 0.05, z + 0.005, { r: [RIGHT, 0, lean], s: [1, 0.2, 1], noCast: true }));
    add(P(G.cyl(0.018, 0.018, 0.003, 10), c, x - lean * 0.06, 0.105, z + 0.006, { r: [RIGHT, 0, 0], noCast: true }));
    for (const s of [-1, 1]) add(box(0.008, 0.05, 0.003, c, x + s * 0.022 - lean * 0.02, 0.1, z + 0.006, { r: [0, 0, s * -0.6 + lean], noCast: true }));
    for (const s of [-1, 1]) add(box(0.01, 0.045, 0.003, c, x + s * 0.012, 0.0, z + 0.006, { r: [0, 0, s * 0.3], noCast: true }));
  }
  add(box(0.06, 0.05, 0.003, '#f2c9a0', -0.1, 0.26, z + 0.005, FLAT));
  for (let i = 0; i < 4; i++) add(box(0.012, 0.035, 0.003, '#f2c9a0', -0.12 + i * 0.014, 0.3, z + 0.005, FLAT));
  add(box(0.012, 0.03, 0.003, '#f2c9a0', -0.07, 0.27, z + 0.005, { r: [0, 0, -0.7], noCast: true }));
  // a ladder still against the wall and a pot of paint at its foot
  add(rod([0.13, 0, z + 0.04], [0.13, 0.22, z + 0.004], 0.003, K.wood, 3), rod([0.16, 0, z + 0.04], [0.16, 0.22, z + 0.004], 0.003, K.wood, 3));
  for (let i = 0; i < 6; i++) add(box(0.03, 0.003, 0.003, K.wood, 0.145, 0.025 + i * 0.035, z + 0.036 - i * 0.0063, FLAT));
  add(cyl(0.012, 0.012, 0.018, 8, K.white, 0.19, 0, z + 0.03), cyl(0.011, 0.011, 0.002, 8, '#3dbb5a', 0.19, 0.018, z + 0.03, FLAT));
  return g;
}

/**
 * The lido: a long open-air pool with a pale tiled surround, lane ropes, swimmers doing lengths, a
 * lifeguard's high chair, towels and a sunbather, and along the north side the low brick pavilion
 * with white-framed windows and a café's umbrellas. Along X, `length` long.
 */
export function sxLido({ length = 0.74, width = 0.34, seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const brick = '#c0603f';
  // the surround and the pool: a raised kerb of white tiles, water a little lower
  add(blk(length + 0.12, 0.012, width + 0.1, K.tile, 0, 0, 0.02));
  add(blk(length, 0.006, width, K.waterDeep, 0, 0.012, 0.02));
  add(blk(length - 0.02, 0.004, width - 0.06, K.water, 0, 0.016, 0.02));
  for (const s of [-1, 1]) add(blk(length + 0.004, 0.016, 0.012, K.white, 0, 0.008, 0.02 + s * (width / 2 + 0.006)));
  for (const s of [-1, 1]) add(blk(0.012, 0.016, width + 0.012, K.white, s * (length / 2 + 0.006), 0.008, 0.02));
  // the lane ropes: floats in two colours
  const lanes = 4;
  for (let i = 1; i < lanes; i++) {
    const z = mm(0.02 - width / 2 + (i * width) / lanes);
    const n = Math.round(length / 0.024);
    for (let j = 0; j < n; j++) add(ball(0.004, j % 4 < 2 ? '#e4483c' : K.white, mm(-length / 2 + (j + 0.5) * (length / n)), 0.02, z, FLAT, 4, 3));
  }
  // the pavilion along the back: brick, white-framed windows, a little clock turret in the middle
  const pz = -width / 2 - 0.1;
  add(blk(length + 0.12, 0.09, 0.07, brick, 0, 0, pz));
  const holes = [];
  for (let i = 0; i < 9; i++) holes.push([mm(-0.36 + i * 0.09), 0.02, 0.05, 0.05, 0]);
  const front = group(0, 0, pz + 0.035 + 0.008);
  front.add(...skin(length + 0.12, 0.09, holes, brick, { t: 0.008, dark: '#3d5b8a' }));
  add(front);
  for (const x of holes.map((h) => h[0])) add(box(0.054, 0.006, 0.012, K.white, x, 0.02, pz + 0.04, FLAT));
  add(blk(length + 0.14, 0.012, 0.09, K.white, 0, 0.09, pz));
  add(blk(0.08, 0.06, 0.08, brick, 0, 0.1, pz), blk(0.09, 0.01, 0.09, K.white, 0, 0.16, pz), P(G.cyl(0.018, 0.018, 0.004, 12), K.white, 0, 0.13, pz + 0.042, { r: [RIGHT, 0, 0] }));
  add(box(0.002, 0.012, 0.002, K.night, 0, 0.134, pz + 0.045, FLAT), box(0.009, 0.002, 0.002, K.night, 0.003, 0.13, pz + 0.045, FLAT));
  add(P(G.cone(0.05, 0.035, 4), '#3f8f7a', 0, 0.188, pz, { r: [0, Math.PI / 4, 0] }));
  // the café's umbrellas at the east end, towels and a sunbather on the deck
  for (const [x, c] of [[length / 2 - 0.02, '#ffcb47'], [length / 2 - 0.12, '#2fb8a8']]) {
    add(cyl(0.003, 0.003, 0.1, 4, K.night, x, 0, -width / 2 - 0.03, FLAT), P(G.cone(0.05, 0.026, 8), c, x, 0.11, -width / 2 - 0.03));
  }
  const Q = rng(seed);
  for (const [x, c] of [[-length / 2 + 0.06, '#e4483c'], [-length / 2 + 0.18, '#2f6fd0'], [0.08, '#ffcb47']]) {
    add(box(0.06, 0.003, 0.03, c, x, 0.013, width / 2 + 0.05, { r: [0, Q() * 0.3 - 0.15, 0], noCast: true }));
  }
  add(P(G.cyl(0.012, 0.015, 0.07, 6), '#ff6f9a', -length / 2 + 0.18, 0.024, width / 2 + 0.05, { r: [0, 0, RIGHT] }), ball(0.016, SKIN[1], -length / 2 + 0.145, 0.024, width / 2 + 0.05));
  add(box(0.02, 0.006, 0.014, K.night, -length / 2 + 0.14, 0.04, width / 2 + 0.05, FLAT));
  // the lifeguard on her high chair at the side
  const lx = length / 2 + 0.035;
  for (const dz of [-0.02, 0.02]) add(rod([lx + 0.02, 0, dz + 0.02], [lx, 0.12, dz + 0.02], 0.004, K.white, 4));
  add(blk(0.04, 0.006, 0.05, K.white, lx, 0.12, 0.02), blk(0.006, 0.04, 0.05, K.white, lx + 0.02, 0.12, 0.02));
  const guard = group(lx, 0.12, 0.02);
  for (const part of personParts('#e4483c', { head: SKIN[2], hat: '#ffcb47' })) guard.add(part);
  guard.scale.setScalar(0.75);
  add(guard);
  // swimmers doing lengths, one to a lane, each at a pace of its own
  const swimmers = [0, 1, 2, 3].map((i) => {
    const s = ghost(live(group()));
    const cap = ['#e4483c', '#ffcb47', '#2f6fd0', K.white][i];
    s.add(P(G.sph(0.012, 6, 5), SKIN[(i + 1) % 3], 0, 0.02, 0), P(G.dome(0.0125, 6, 3), cap, 0, 0.022, 0, FLAT));
    s.add(P(G.sph(1, 6, 4), SKIN[(i + 1) % 3], -0.022, 0.016, 0, { s: [0.022, 0.006, 0.01] }));
    const arm = live(group(0, 0.018, 0));
    arm.add(box(0.03, 0.006, 0.006, SKIN[(i + 1) % 3], 0.012, 0, 0.0));
    s.add(arm);
    s.userData.arm = arm;
    // a wake behind
    s.add(box(0.03, 0.002, 0.016, K.white, -0.046, 0.018, 0, FLAT));
    add(s);
    return s;
  });
  g.userData.tick = (env) => {
    swimmers.forEach((s, i) => {
      const z = 0.02 - width / 2 + ((i + 0.5) * width) / lanes;
      const L = length - 0.08;
      const pace = 0.05 + i * 0.012;
      const d = (env.t * pace + i * 0.37 + seed) % (L * 2);
      const back = d > L;
      const x = back ? L / 2 - (d - L) : -L / 2 + d;
      s.position.set(x, 0.0, z);
      s.rotation.y = back ? Math.PI : 0;
      s.userData.arm.rotation.z = env.t * 7 + i;
    });
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/**
 * King Henry's Mound: a grassy knoll with a path winding up, a telescope on a post at the top
 * aimed north through a gap cut in a holly hedge, and there, tiny and blue with distance, the
 * dome of St Paul's ten miles off. A visitor bends to the eyepiece.
 */
export function sxMound() {
  const g = group();
  const add = (...m) => g.add(...m);
  const H = 0.1;
  add(P(turned(R3([[0.32, 0], [0.28, 0.03], [0.22, 0.07], [0.15, 0.094], [0.08, 0.1], [0, 0.1]]), 16), '#7cc257'));
  add(P(turned(R3([[0.33, 0.0], [0.29, 0.032], [0.24, 0.065], [0.17, 0.094], [0.12, 0.1], [0, 0.101]]), 16, 0.35, 2.4), '#e8d4a8', 0, 0.001, 0, FLAT));
  // the telescope: a post, a brass tube on a yoke, aimed north at the gap
  add(cyl(0.006, 0.008, 0.08, 6, K.night, 0, H, -0.04));
  const tube = group(0, H + 0.085, -0.04);
  tube.rotation.x = 0.12;
  tube.add(P(G.cyl(0.009, 0.013, 0.08, 8), gilt(), 0, 0, -0.01, { r: [RIGHT, 0, 0] }), P(G.cyl(0.005, 0.005, 0.012, 6), K.night, 0, 0, 0.034, { r: [RIGHT, 0, 0], noCast: true }));
  add(tube);
  // the visitor bending to look, a child tugging at her coat
  const v = group(0.0, H, 0.03);
  for (const m of personParts('#e4483c', { head: SKIN[0], hat: '#2f6fd0' })) v.add(m);
  v.rotation.x = -0.35;
  add(v);
  const c = group(0.05, H - 0.002, 0.05);
  for (const m of personParts('#ffcb47', { head: SKIN[2] })) c.add(m);
  c.scale.setScalar(0.62);
  c.rotation.y = -0.8;
  add(c);
  // the holly hedge behind, the gap in it, and the dome beyond the gap
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (0.05 + i * 0.06);
      add(P(G.ico(0.04, 1), i % 2 ? '#1f6b45' : '#2a7f52', x, H * 0.2 + 0.04, -0.2 + Math.abs(x) * 0.15, { s: [1, 1.1, 0.8] }));
      add(ball(0.006, '#e4262f', x + 0.02, H * 0.2 + 0.07, -0.17 + Math.abs(x) * 0.15, FLAT, 4, 3));
    }
  }
  const far = group(0, 0, -0.275);
  far.add(blk(0.12, 0.03, 0.02, '#b8c4dc', 0, 0, 0), blk(0.05, 0.03, 0.016, '#b8c4dc', -0.07, 0, 0.002));
  far.add(cyl(0.026, 0.026, 0.03, 10, '#c4cfe4', 0, 0.03, 0), P(turned(R3([[0.03, 0], [0.028, 0.016], [0.02, 0.032], [0.008, 0.04], [0, 0.041]]), 10), '#a9b8d6', 0, 0.06, 0));
  far.add(cyl(0.005, 0.005, 0.018, 5, '#c4cfe4', 0, 0.1, 0), ball(0.004, '#dfe8f6', 0, 0.12, 0, FLAT, 4, 3));
  for (const x of [-0.045, 0.045]) far.add(cyl(0.007, 0.007, 0.05, 5, '#c4cfe4', x, 0.03, 0.006), P(G.cone(0.008, 0.016, 5), '#a9b8d6', x, 0.088, 0.006));
  add(far);
  // a bench on the slope, someone asleep on it under a newspaper
  add(blk(0.07, 0.006, 0.02, K.wood, -0.18, 0.04, 0.1, { r: [0, 0.3, 0] }), blk(0.07, 0.025, 0.005, K.wood, -0.183, 0.046, 0.09, { r: [0, 0.3, 0] }));
  add(P(G.cyl(0.012, 0.012, 0.06, 6), '#2f6fd0', -0.18, 0.058, 0.1, { r: [0, 0.3, RIGHT] }), box(0.03, 0.003, 0.024, K.white, -0.18, 0.072, 0.1, { r: [0.2, 0.3, 0], noCast: true }));
  return g;
}

/**
 * The Isabella Plantation round its pond (the pond itself is cut by the face): azaleas in a ring
 * of hot pink, magenta, orange, red, lilac and white mounds, a little timber bridge across the
 * water, stepping stones, a heron with a fish. `rx`, `rz`: the pond's radii.
 */
export function sxAzaleas({ seed = 1, rx = 0.26, rz = 0.17 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed);
  const tints = ['#ff3d8b', '#ff7ab0', '#c42a8a', '#ff8a3c', '#e4262f', '#b594ff', '#fffaf0', '#ffb02e'];
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Q() * 0.2;
    if (Math.abs(Math.cos(a)) > 0.93) continue;
    const k = 1.32 + Q() * 0.22;
    const x = Math.cos(a) * rx * k;
    const z = Math.sin(a) * rz * k * 1.18;
    const tint = tints[i % tints.length];
    const s = 0.04 + Q() * 0.025;
    add(P(G.ico(mm(s * 1.05), 1), '#2f7d3a', x, s * 0.6, z, { s: [1.2, 0.8, 1.1] }));
    for (let j = 0; j < 3; j++) add(P(G.ico(mm(s * (0.6 + Q() * 0.2)), 1), tint, x + (Q() - 0.5) * s, s * (0.9 + Q() * 0.4), z + (Q() - 0.5) * s, { s: [1.1, 0.75, 1.1] }));
  }
  // the bridge: a low arched timber span across the narrows, handrails, a person leaning on it
  const L = rx * 2 + 0.12;
  const deck = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    deck.push([mm((t - 0.5) * L), mm(0.012 + Math.sin(t * Math.PI) * 0.035), 0]);
  }
  for (const z of [-0.022, 0, 0.022]) add(P(bar(deck.map(([x, y]) => [x, y, z]), 0.008, { sides: 4, seg: 16 }), K.wood));
  for (const z of [-0.03, 0.03]) {
    add(P(bar(deck.map(([x, y]) => [x, y + 0.04, z]), 0.003, { sides: 3, seg: 16 }), K.woodDark, 0, 0, 0, FLAT));
    for (let i = 1; i < 8; i++) add(rod([deck[i][0], deck[i][1], z], [deck[i][0], deck[i][1] + 0.04, z], 0.0025, K.woodDark, 3));
  }
  for (const x of [-L * 0.25, L * 0.25]) add(rod([x, -0.09, 0], [x, 0.03, 0], 0.006, K.woodDark, 4));
  const lean = group(0.04, 0.046, -0.018);
  for (const m of personParts('#7a5cc9', { head: SKIN[1] })) lean.add(m);
  lean.scale.setScalar(0.62);
  lean.rotation.x = -0.15;
  add(lean);
  // stepping stones on the east, a heron on the west bank with a fish
  for (let i = 0; i < 3; i++) add(cyl(0.022, 0.026, 0.09, 7, '#bcb6cc', rx * 0.5 + i * 0.06, -0.08, rz * 0.55 - i * 0.03));
  const hx = -rx * 1.05;
  const hz = rz * 0.5;
  add(rod([hx, 0, hz], [hx, 0.06, hz], 0.003, '#ffcb47', 3), rod([hx + 0.01, 0, hz], [hx + 0.006, 0.06, hz], 0.003, '#ffcb47', 3));
  add(P(G.sph(1, 7, 5), '#a9b1c4', hx + 0.004, 0.085, hz, { s: [0.03, 0.022, 0.018], r: [0, 0, -0.4] }));
  add(rod([hx + 0.02, 0.095, hz], [hx + 0.03, 0.13, hz], 0.007, '#e8ecf4', 5), ball(0.011, '#e8ecf4', hx + 0.032, 0.135, hz));
  add(box(0.02, 0.003, 0.003, K.night, hx + 0.03, 0.142, hz, FLAT), P(G.cone(0.004, 0.034, 4), '#ffcb47', hx + 0.054, 0.133, hz, { r: [0, 0, -RIGHT - 0.2] }));
  add(P(G.sph(1, 5, 4), '#c9d4e0', hx + 0.072, 0.13, hz, { s: [0.014, 0.005, 0.004], r: [0, 0, 0.5] }));
  return g;
}

/** A bed of bracken: fronds arching out every way, russet, rust and a few still green, by seed; a rabbit's ears among them. */
export function sxBracken({ seed = 1, w = 0.28, d = 0.18 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 11);
  const tints = [K.bracken, K.brackenDark, '#d98a3a', K.brackenGreen, K.bracken, '#b8642a'];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = Q() * TAU;
    const r = Math.sqrt(Q());
    const x = Math.cos(a) * r * w * 0.5;
    const z = Math.sin(a) * r * d * 0.5;
    const h = mm(0.05 + Q() * 0.05);
    const out = Math.atan2(z, x);
    add(P(G.cone(mm(0.016 + Q() * 0.008), h, 3), pick(Q, tints), x, h * 0.42, z, { r: [0, -out + Math.PI, 0.5 + Q() * 0.4], s: [1, 1, 0.28], noCast: i % 3 !== 0 }));
  }
  if (seed % 2) {
    // a rabbit, only its ears and the top of its head showing
    const x = (Q() - 0.5) * w * 0.4;
    add(ball(0.014, '#9a8270', x, 0.05, 0.0), P(G.cone(0.006, 0.03, 4), '#9a8270', x - 0.005, 0.075, 0, { r: [0, 0, 0.2], s: [1, 1, 0.5] }), P(G.cone(0.006, 0.03, 4), '#9a8270', x + 0.006, 0.075, 0.002, { r: [0, 0, -0.15], s: [1, 1, 0.5] }));
    add(ball(0.003, K.night, x - 0.006, 0.054, 0.012, FLAT, 4, 3), ball(0.003, K.night, x + 0.006, 0.054, 0.012, FLAT, 4, 3));
  }
  return g;
}

/**
 * Ring-necked parakeets: a shrieking green flock wheeling about a tree's crown, `r` out and `y`
 * up, and three sitting on top of it (at `perch` above the origin).
 */
export function sxParakeets({ seed = 1, r = 0.36, y = 0.82, perch = 0.72 } = {}) {
  const g = group();
  const flock = flight({ key: 'sxParakeets', n: 6, spread: 0.08, body: '#5fd04a', wing: '#3fae3a', size: 0.9 });
  g.add(flock);
  g.add(perched('sxParakeetsSat', [[-0.06, perch, 0.04], [0.02, perch + 0.02, -0.03], [0.09, perch - 0.01, 0.06]], '#5fd04a', '#7ee060'));
  for (const [x, yy, z] of [[-0.06, perch, 0.04], [0.02, perch + 0.02, -0.03], [0.09, perch - 0.01, 0.06]]) {
    g.add(P(G.cone(0.004, 0.01, 3), '#e4262f', x + 0.004, yy + 0.044, z + 0.03, { r: [RIGHT, 0, 0], noCast: true }));
    g.add(box(0.006, 0.004, 0.04, '#3fae3a', x, yy + 0.016, z - 0.034, { r: [-0.4, 0, 0], noCast: true }));
  }
  span(g, [[-r - 0.1, 0, -r - 0.1], [r + 0.1, y + 0.1, r + 0.1]]);
  g.userData.tick = (env) => {
    const a = env.t * 0.9 + seed;
    flock.position.set(Math.cos(a) * r, y + Math.sin(env.t * 1.7) * 0.04, Math.sin(a) * r);
    flock.rotation.y = -a;
    flock.userData.flap(env.t);
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/** A cyclist on a racing bike, nose toward +x, in kit of `tint`; about 0.16 long. */
function cyclistParts(tint, tint2, skin) {
  const p = [];
  for (const x of [-0.05, 0.05]) {
    p.push(P(G.tor(0.032, 0.0035, 3, 14), K.night, x, 0.034, 0, FLAT));
    for (let i = 0; i < 3; i++) p.push(box(0.06, 0.0015, 0.0015, '#c9c4d0', x, 0.034, 0, { r: [0, 0, (i / 3) * Math.PI], noCast: true }));
  }
  p.push(rod([-0.05, 0.034, 0], [0.0, 0.07, 0], 0.003, tint2, 4), rod([0.0, 0.07, 0], [0.045, 0.074, 0], 0.003, tint2, 4));
  p.push(rod([0.045, 0.074, 0], [0.05, 0.034, 0], 0.003, tint2, 4), rod([-0.05, 0.034, 0], [-0.008, 0.034, 0], 0.003, tint2, 4), rod([-0.008, 0.034, 0], [0.0, 0.07, 0], 0.003, tint2, 4));
  p.push(box(0.024, 0.004, 0.008, K.night, -0.004, 0.078, 0), box(0.004, 0.004, 0.03, K.night, 0.05, 0.088, 0, FLAT));
  // the rider: bent low over the bars
  p.push(P(G.cyl(0.016, 0.02, 0.07, 6), tint, 0.016, 0.106, 0, { r: [0, 0, -1.05] }));
  p.push(ball(0.016, skin, 0.054, 0.13, 0), P(G.dome(0.018, 7, 3), tint2, 0.052, 0.134, 0, { r: [0, 0, -0.3], s: [1.2, 1, 1] }));
  for (const s of [-1, 1]) {
    p.push(rod([0.03, 0.115, s * 0.012], [0.05, 0.09, s * 0.014], 0.004, tint, 3));
    p.push(rod([-0.01, 0.09, s * 0.012], [0.004, 0.06, s * 0.014], 0.005, K.night, 3), rod([0.004, 0.06, s * 0.014], [0.0, 0.038, s * 0.014], 0.004, skin, 3));
  }
  return p;
}

/** Cyclists along the trail: `path` of [x, z] points, `n` riders in kits of their own, spaced and paced apart. */
export function sxCyclist({ path = [[-1.15, 0.79], [-0.6, 0.74], [-0.2, 0.84], [0.1, 0.92], [0.36, 1.12]], n = 2, seed = 1, speed = 0.13 } = {}) {
  const g = group();
  const kits = [['#ffcb47', '#2f6fd0'], ['#e4483c', '#2b2733'], ['#2fb8a8', '#ff3d8b'], ['#7a5cc9', '#ffcb47']];
  const riders = [];
  for (let i = 0; i < n; i++) {
    const [a, b] = kits[(i + seed) % kits.length];
    const r = ghost(fuse(`sxCyclist|${a}|${b}|${i % 3}`, () => cyclistParts(a, b, SKIN[i % 3])));
    g.add(r);
    riders.push(r);
  }
  const pts = path.map(([x, z]) => [x, z]);
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const at = { x: 0, z: 0, y: 0, heading: 0 };
  span(g, [[Math.min(...pts.map((p) => p[0])), 0, Math.min(...pts.map((p) => p[1]))], [Math.max(...pts.map((p) => p[0])), 0.15, Math.max(...pts.map((p) => p[1]))]]);
  g.userData.tick = (env) => {
    riders.forEach((r, i) => {
      const back = i % 2 === 1;
      const d = (env.t * (speed + i * 0.02) + i * 0.9 + seed) % (L + 0.4);
      along(pts, back ? L - d : d, at);
      r.position.set(at.x, Math.abs(Math.sin(env.t * 6 + i)) * 0.002, at.z);
      r.rotation.y = at.heading - RIGHT + (back ? Math.PI : 0);
    });
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/**
 * The Harris hawk that keeps the pigeons away: on a wooden block perch with its jesses, dark brown
 * with chestnut shoulders and a white band to its tail, yellow legs; its head snaps round.
 */
export function sxHawk({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  add(cyl(0.03, 0.036, 0.06, 8, K.wood, 0, 0, 0), cyl(0.032, 0.032, 0.006, 8, '#6fae5a', 0, 0.06, 0, FLAT));
  add(cyl(0.004, 0.004, 0.03, 4, K.night, 0, -0.01, 0, FLAT));
  const y = 0.066;
  for (const s of [-1, 1]) add(rod([s * 0.008, y, 0], [s * 0.01, y + 0.03, 0.002], 0.003, '#ffcb47', 3), box(0.012, 0.003, 0.01, '#ffcb47', s * 0.01, y + 0.002, 0.006, FLAT));
  add(P(G.sph(1, 8, 6), '#4a3428', 0, y + 0.07, -0.004, { s: [0.026, 0.044, 0.024], r: [0.25, 0, 0] }));
  for (const s of [-1, 1]) add(P(G.sph(1, 6, 4), '#a8582e', s * 0.02, y + 0.08, -0.002, { s: [0.008, 0.02, 0.018], r: [0.2, 0, 0] }), P(G.sph(1, 6, 4), '#3a2820', s * 0.02, y + 0.058, -0.012, { s: [0.008, 0.035, 0.016], r: [0.4, 0, 0] }));
  add(box(0.03, 0.05, 0.006, '#3a2820', 0, y + 0.03, -0.026, { r: [-0.35, 0, 0] }), box(0.03, 0.012, 0.0062, K.white, 0, y + 0.012, -0.033, { r: [-0.35, 0, 0], noCast: true }));
  add(rod([0, y + 0.002, 0.006], [0.02, y - 0.02, 0.03], 0.0015, '#c9925e', 3), rod([0, y + 0.002, 0.006], [-0.01, y - 0.024, 0.032], 0.0015, '#c9925e', 3));
  const head = live(group(0, y + 0.118, 0));
  head.add(ball(0.019, '#4a3428', 0, 0, 0), P(G.cone(0.006, 0.016, 4), '#ffcb47', 0, -0.002, 0.02, { r: [RIGHT + 0.5, 0, 0] }), P(G.cone(0.0045, 0.012, 4), '#2b2733', 0, -0.006, 0.026, { r: [RIGHT + 1.0, 0, 0], noCast: true }));
  for (const s of [-1, 1]) head.add(ball(0.005, '#ffab3a', s * 0.011, 0.004, 0.012, FLAT, 5, 4), ball(0.0028, K.night, s * 0.013, 0.004, 0.015, FLAT, 4, 3));
  add(head);
  g.userData.tick = (env) => {
    const c = (env.t * 0.5 + seed) % 4;
    head.rotation.y = c < 1 ? -0.9 : c < 2.2 ? 0.2 : c < 3 ? 1.1 : 0;
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/** A folded towel striped purple and green, a pair of sweatbands on it. */
export function sxTowel({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  for (let i = 0; i < 3; i++) add(box(0.2, 0.014, 0.12, K.white, 0, 0.007 + i * 0.014, 0, { r: [0, i * 0.04 - 0.04, 0] }));
  for (const [x, c] of [[-0.06, K.purple], [-0.04, K.wgreen], [0.04, K.wgreen], [0.06, K.purple]]) add(box(0.012, 0.043, 0.122, c, x, 0.0215, 0, FLAT));
  add(P(G.tor(0.022, 0.009, 5, 10), K.white, -0.03, 0.05, 0.0, { r: [RIGHT, 0, 0] }), P(G.tor(0.022, 0.009, 5, 10), K.purple, 0.03, 0.05, 0.01, { r: [RIGHT, 0, 0.2] }));
  return g;
}

// ---------------------------------------------------------------- F: the scene

/** Where the face's things stand (tools/city/london_faces/sx.py places them; keep in step): x, z, turn in degrees. */
const F_RACKET = [-0.35, 0.52, 15];
const F_JUG = [0.25, -0.42, 20];
const F_HAT = [0.42, 0.28, 30];
const F_BOWL = [-0.25, -0.3];
const F_UMPIRE = [0.86, -0.06];
const BALL_R = 0.056;

/** A point given in a prop's own frame, in the face's: the prop at x, z turned `deg` degrees. */
function placed([x, z, deg], lx, ly, lz) {
  const a = (deg * Math.PI) / 180;
  return { x: x + lx * Math.cos(a) + lz * Math.sin(a), y: ly, z: z - lx * Math.sin(a) + lz * Math.cos(a) };
}

/** A hop from a to b (points {x, y, z}) as k runs 0 to 1, rising `lift` over the higher end. */
function hop(a, b, k, lift, out) {
  const c = clamp01(k);
  out.x = lerp(a.x, b.x, c);
  out.z = lerp(a.z, b.z, c);
  out.y = lerp(a.y, b.y, c) + Math.sin(c * Math.PI) * lift;
  return out;
}

/**
 * Strawberries & Cream's little scene. When the face is finished the ball on the racket gives a
 * hop and bounces off across the cloth, twice, up and over, and drops plop into the cream jug:
 * a white splash. A moment later it bobs up out of the cream and drops into the straw hat. A
 * strawberry tumbles off the top of the bowl and rolls after it, to rest against the hat's brim.
 * The umpire on his high chair follows the ball with his head and, at the end, puts up his arm.
 */
export function sxWimbledonScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  // the umpire's chair, and the umpire on it: his head and arm move
  const chair = group(F_UMPIRE[0], 0, F_UMPIRE[1]);
  chair.rotation.y = -RIGHT;
  for (const m of umpireChairParts()) chair.add(m);
  const ump = group(0, 0.212, -0.006);
  ump.add(P(G.cyl(0.02, 0.03, 0.092, 6), K.wgreen, 0, 0.046, 0), box(0.04, 0.012, 0.03, K.white, 0, 0.08, 0.012, FLAT));
  const head = live(group(0, 0.122, 0));
  head.add(ball(0.031, SKIN[0], 0, 0, 0), cyl(0.04, 0.04, 0.004, 10, K.straw, 0, 0.018, 0), cyl(0.026, 0.028, 0.026, 10, K.straw, 0, 0.02, 0), cyl(0.0285, 0.0285, 0.008, 10, K.purple, 0, 0.024, 0, FLAT));
  head.add(ball(0.005, K.night, -0.012, 0.004, 0.027, FLAT, 4, 3), ball(0.005, K.night, 0.012, 0.004, 0.027, FLAT, 4, 3));
  // a microphone on its stalk in front of him
  ump.add(rod([0.02, 0.05, 0.06], [0.0, 0.1, 0.04], 0.002, K.night, 3), ball(0.006, K.night, 0.0, 0.102, 0.038, FLAT, 4, 3));
  ump.add(head);
  const arm = live(group(0.026, 0.085, 0));
  arm.add(box(0.012, 0.05, 0.012, K.wgreen, 0, -0.022, 0), ball(0.007, SKIN[0], 0, -0.05, 0, FLAT, 4, 3));
  ump.add(arm);
  ump.scale.setScalar(0.82);
  chair.add(ump);
  add(chair);
  // the ball, the strawberry that follows it, the splash, and drops of cream left on the cloth
  const theBall = ghost(live(group()));
  const spin = ballFigure();
  theBall.add(spin);
  add(theBall);
  const sb = ghost(live(group()));
  const sbSpin = group();
  const fruit = fuse('sxRollingBerry', () => berryParts(77, 0.08));
  fruit.position.y = -0.04;
  sbSpin.add(fruit);
  const sbRoll = group();
  sbRoll.add(sbSpin);
  sb.add(sbRoll);
  add(sb);
  const splash = burst('sxCreamSplash', [K.cream, K.white, K.cream, K.creamShade, K.white, K.cream, K.white, K.cream], 0.16);
  add(splash);
  const drops = live(group());
  const jugAt = { x: F_JUG[0], y: 0.262, z: F_JUG[1] };
  for (const [dx, dz, r] of [[0.13, 0.06, 0.016], [-0.1, 0.12, 0.012], [0.16, -0.08, 0.01], [0.04, 0.16, 0.014]]) {
    drops.add(P(G.sph(mm(r), 8, 5), K.cream, jugAt.x + dx, 0.004, jugAt.z + dz, { s: [1, 0.35, 1], noCast: true }));
  }
  add(drops);
  span(g, [[-0.7, 0, -0.5], [0.9, 0.6, 0.65]]);

  // the way: the racket's strings, two bounces, the jug, the hat
  const A = placed(F_RACKET, -0.3, 0.024 + BALL_R, 0);
  const B1 = { x: -0.3, y: BALL_R + 0.005, z: 0.32 };
  const B2 = { x: 0.0, y: BALL_R + 0.005, z: 0.08 };
  const hh = hatHollow(BALL_R);
  const H = placed(F_HAT, hh.x, hh.y, hh.z);
  const top = { x: F_BOWL[0] + 0.2, y: 0.235, z: F_BOWL[1] };
  const off = { x: F_BOWL[0] + 0.33, y: 0.04, z: F_BOWL[1] + 0.03 };
  const rest = { x: 0.11, y: 0.04, z: 0.19 }; // beside the hat on its west, where it can be seen
  const rollLen = Math.hypot(rest.x - off.x, rest.z - off.z);
  const heading = Math.atan2(rest.x - off.x, rest.z - off.z);
  const at = { x: 0, y: 0, z: 0 };

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // the ball
    if (s < 0.3) {
      at.x = A.x; at.y = A.y; at.z = A.z;
    } else if (s < 0.6) {
      hop(A, A, (s - 0.3) / 0.3, 0.035, at);
    } else if (s < 1.4) {
      hop(A, B1, (s - 0.6) / 0.8, 0.24, at);
    } else if (s < 2.05) {
      hop(B1, B2, (s - 1.4) / 0.65, 0.17, at);
    } else if (s < 3.15) {
      const k = (s - 2.05) / 1.1;
      const p = smooth(Math.min(1, k / 0.75));
      at.x = lerp(B2.x, jugAt.x, p);
      at.z = lerp(B2.z, jugAt.z, p);
      at.y = k < 0.6 ? lerp(B2.y, 0.54, easeOut(k / 0.6)) : 0.54 - (0.54 - jugAt.y) * ((k - 0.6) / 0.4) ** 2;
    } else if (s < 4.2) {
      at.x = jugAt.x; at.z = jugAt.z;
      at.y = jugAt.y + Math.sin((s - 3.15) * 9) * 0.006 * (1 - (s - 3.15));
    } else if (s < 5.3) {
      const k = (s - 4.2) / 1.1;
      const p = smooth(clamp01((k - 0.18) / 0.62));
      at.x = lerp(jugAt.x, H.x, p);
      at.z = lerp(jugAt.z, H.z, p);
      at.y = k < 0.45 ? lerp(jugAt.y, 0.56, easeOut(k / 0.45)) : 0.56 - (0.56 - H.y) * ((k - 0.45) / 0.55) ** 2;
    } else {
      at.x = H.x; at.z = H.z;
      at.y = H.y + hump(s, 5.3, 5.62) * 0.035 + hump(s, 5.62, 5.8) * 0.01;
    }
    theBall.position.set(at.x, at.y, at.z);
    const rolling = s > 0.3 && s < 5.8 && !(s > 3.15 && s < 4.2);
    spin.rotation.set(rolling ? s * 7 : 0.3, rolling ? s * 2 : 0, 0);
    // creamy for the rest of the run once it has been in the jug: a white cap of cream on top
    burstPose(splash, s > 0 ? (s - 3.12) / 0.8 : 0, jugAt.x, 0.27, jugAt.z, { size: 0.16, height: 0.16 });
    drops.visible = s > 3.6;
    // the strawberry: tips off the heap, hops the rim, rolls on its side to the hat
    if (s < 5.0) {
      sb.position.set(top.x, top.y, top.z);
      sb.rotation.set(0, -RIGHT, 0);
      sbRoll.rotation.set(0, 0, 0);
      sbSpin.rotation.set(0, 0, 0.9);
    } else {
      const k1 = clamp01((s - 5.0) / 0.6);
      const k2 = clamp01((s - 5.6) / 1.9);
      const d = easeOut(k2) * rollLen;
      if (k2 <= 0) {
        hop(top, off, k1, 0.1, at);
      } else {
        at.x = off.x + Math.sin(heading) * d;
        at.z = off.z + Math.cos(heading) * d;
        at.y = 0.036;
      }
      sb.position.set(at.x, at.y, at.z);
      sb.rotation.set(0, heading, 0);
      sbSpin.rotation.set(0, 0, lerp(0.9, RIGHT, k1));
      sbRoll.rotation.set(k2 > 0 ? d / 0.036 : k1 * 3, 0, 0);
      if (k2 >= 1) sbRoll.rotation.x = rollLen / 0.036 + Math.sin(t * 2.2) * 0.12 * Math.max(0, 1 - (s - 7.5) / 3) + Math.sin(t * 1.3) * 0.03;
    }
    // the umpire: eyes on the ball while it is in play, then on the strawberry; the arm goes up
    const ux = F_UMPIRE[0];
    const uz = F_UMPIRE[1];
    const yaw = s < 0 ? -RIGHT + Math.sin(t * 0.4) * 0.5
      : s < 5.8 ? Math.atan2(theBall.position.x - ux, theBall.position.z - uz)
        : Math.atan2(sb.position.x - ux, sb.position.z - uz);
    let rel = yaw + RIGHT;
    while (rel > Math.PI) rel -= TAU;
    while (rel < -Math.PI) rel += TAU;
    head.rotation.y = Math.max(-1.3, Math.min(1.3, rel)) + (s > 8 ? Math.sin(t * 0.5) * 0.25 : 0);
    head.rotation.x = s >= 0 && s < 5.8 ? -Math.max(0, Math.min(0.5, (theBall.position.y - 0.2) * 0.6)) : 0.15;
    arm.rotation.z = Math.PI * 0.95 * (smooth((s - 5.5) / 0.25) - smooth((s - 6.9) / 0.4));
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

// ---------------------------------------------------------------- B: the scene

/** The way the sound system goes (panel coordinates): west along the middle of the road. */
const B_PATH = [[1.1, 0.0], [-0.62, 0.0]];
/** How far along B_PATH the cart starts (x 0.55), so that the line can form up behind it first. */
const B_OFF = 0.55;
const B_GO = 2.0;
const B_SPEED = 0.15;
const B_LEN = 1.17;
const B_GAP = 0.105;
const B_LEAD = 0.14;
/** The fruit stall whose pineapple walks off, and where the dancers stand before they join. */
const B_STALL = [-0.34, -0.26];
const B_HOMES = [[0.7, -0.15, 0.6], [0.82, 0.15, 1.0], [0.93, -0.14, 1.4], [0.7, 0.16], [0.56, -0.15], [0.42, 0.15], [0.33, -0.15], [0.3, 0.16]];

/** The sound system on its hand-cart, nose (the way it goes) toward +x; the speakers' cones are separate. */
function soundCartParts() {
  const p = [];
  // the cart: a plank bed on two wheels, handles at the back
  p.push(box(0.15, 0.012, 0.09, K.wood, 0, 0.04, 0));
  for (const z of [-0.05, 0.05]) {
    p.push(P(G.cyl(0.03, 0.03, 0.01, 12), K.night, 0.0, 0.03, z, { r: [RIGHT, 0, 0] }), P(G.cyl(0.012, 0.012, 0.012, 8), '#ffcb47', 0.0, 0.03, z, { r: [RIGHT, 0, 0], noCast: true }));
    p.push(rod([-0.07, 0.045, z * 0.8], [-0.13, 0.075, z * 0.8], 0.004, K.woodDark, 4));
  }
  p.push(box(0.008, 0.035, 0.008, K.woodDark, 0.068, 0.02, 0, FLAT));
  // the stack: two bass bins, two tops, the amp with its lights, a flag of red, gold and green
  for (const z of [-0.023, 0.023]) {
    p.push(blk(0.05, 0.07, 0.044, '#1d1a26', -0.03, 0.046, z), blk(0.04, 0.045, 0.04, '#2b2733', -0.03, 0.116, z));
  }
  p.push(blk(0.04, 0.03, 0.08, '#2b2733', 0.035, 0.046, 0));
  for (let i = 0; i < 4; i++) p.push(box(0.004, 0.006, 0.006, ['#e4483c', '#ffcb47', '#3dbb5a', '#2fb8a8'][i], 0.056, 0.062, -0.024 + i * 0.016, FLAT));
  p.push(box(0.002, 0.11, 0.002, K.night, -0.03, 0.2, 0.04, FLAT));
  for (const [y, c] of [[0.24, '#e4483c'], [0.228, '#ffcb47'], [0.216, '#3dbb5a']]) p.push(box(0.04, 0.012, 0.002, c, -0.008, y, 0.04, FLAT));
  return p;
}

/** A dancer, arms up, in a shirt and trousers of their own; feet on the origin. */
function dancerParts(shirt, legs, skin, hat) {
  const p = [...personParts(shirt, { head: skin, hat })];
  p.push(box(0.04, 0.03, 0.044, legs, 0, 0.015, 0));
  for (const s of [-1, 1]) {
    p.push(rod([s * 0.02, 0.085, 0], [s * 0.04, 0.12, 0.012], 0.006, shirt, 4), ball(0.008, skin, s * 0.042, 0.124, 0.014, FLAT, 4, 3));
  }
  return p;
}

/** The pineapple, feet on the origin: a fat cross-hatched body, a crown of spiky leaves; legs for walking. */
function pineappleParts() {
  const p = [];
  p.push(P(G.sph(1, 8, 6), '#e8a93a', 0, 0.052, 0, { s: [0.028, 0.036, 0.028] }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 6) * Math.PI;
    const y = 0.035 + (i % 3) * 0.016;
    p.push(box(0.008, 0.008, 0.004, '#a86a22', Math.cos(a) * 0.026, y, Math.sin(a) * 0.026, { r: [0, -a + RIGHT, Math.PI / 4], noCast: true }));
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    p.push(P(G.cone(0.007, 0.05, 3), i % 2 ? '#3dbb5a' : '#2a9a4c', Math.cos(a) * 0.008, 0.106, Math.sin(a) * 0.008, { r: [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4], s: [1, 1, 0.4] }));
  }
  p.push(ball(0.004, K.night, 0.026, 0.06, -0.008, FLAT, 4, 3), ball(0.004, K.night, 0.026, 0.06, 0.008, FLAT, 4, 3));
  return p;
}

/**
 * Brixton's little scene. When the face is finished the DJ drops the needle and the sound system
 * on its hand-cart starts to thump: the cones pump, rings of bass roll out, and the fruit on the
 * stall by the market starts to jump in its heaps. People come off the pavements and fall in
 * behind the cart, which rolls off west along the road with the whole street dancing in a line
 * behind it, picking up more as it goes; the pineapple on the stall bounces higher and higher,
 * hops down, and walks off down the street on its own. The cart stops by the market and the line
 * dances on.
 */
export function sxBrixtonScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  // the cart: one figure, the cones and the DJ who pushes it
  const cart = ghost(live(group()));
  cart.add(fuse('sxSoundCart', soundCartParts));
  const cones = [];
  for (const z of [-0.023, 0.023]) {
    for (const [y, r] of [[0.081, 0.018], [0.138, 0.013]]) {
      const c = live(group(-0.004, y, z));
      c.add(P(G.cyl(r, r, 0.004, 10), '#6f7f95', 0, 0, 0, { r: [0, 0, RIGHT], noCast: true }), P(G.cyl(r * 0.4, r * 0.4, 0.006, 8), '#c9c1d3', 0.002, 0, 0, { r: [0, 0, RIGHT], noCast: true }));
      cart.add(c);
      cones.push(c);
    }
  }
  const dj = live(group(-0.16, 0, 0));
  dj.add(fuse('sxDJ', () => [...personParts('#ffcb47', { head: SKIN[2], hat: '#e4483c' }), P(G.tor(0.033, 0.006, 4, 10, Math.PI), '#2b2733', 0, 0.122, 0, { r: [0, RIGHT, 0], noCast: true }), rod([0.0, 0.08, -0.03], [0.05, 0.075, -0.04], 0.006, '#ffcb47', 4), rod([0.0, 0.08, 0.03], [0.05, 0.075, 0.04], 0.006, '#ffcb47', 4)]));
  cart.add(dj);
  add(cart);
  // rings of bass rolling out from the cart
  const rings = [0, 1].map(() => {
    const r = ghost(live(P(G.tor(1, 0.03, 3, 24), puff(), 0, 0.09, 0, { r: [RIGHT, 0, 0], noCast: true })));
    add(r);
    return r;
  });
  // the dancers
  const shirts = [['#e4483c', '#2b2733'], ['#3dbb5a', '#2f6fd0'], ['#ffcb47', '#7a5cc9'], ['#2fb8a8', '#2b2733'], ['#ff6f9a', '#2f6fd0'], ['#7a5cc9', '#ffcb47'], ['#ff8a3c', '#2b2733'], ['#2f6fd0', '#e4483c']];
  const dancers = shirts.map(([a, b], i) => {
    const d = ghost(fuse(`sxDancer|${i}`, () => dancerParts(a, b, SKIN[i % 3], i % 3 === 1 ? '#2b2733' : null)));
    d.scale.setScalar(0.82);
    add(d);
    return d;
  });
  // the fruit stall: its frame stays still, its heaps jump to the bass, and the pineapple
  const stall = group(B_STALL[0], 0, B_STALL[1]);
  for (const m of stallBase('fruit', 5)) stall.add(m);
  const heaps = [['#ffb02e', -0.065], ['#7ed65a', -0.02], ['#e4483c', 0.025]].map(([c, x], i) => {
    const h = fuse(`sxHeap|${c}`, () => {
      const p = [];
      for (let r = 0; r < 3; r++) for (let j = 0; j <= 2 - r; j++) p.push(ball(0.0095, c, (j - (2 - r) / 2) * 0.017, 0.0095 + r * 0.014, 0.012 - r * 0.006, FLAT, 5, 4));
      return p;
    });
    h.position.set(x, 0.064, 0);
    h.userData.phase = i * 1.7;
    stall.add(h);
    return h;
  });
  add(stall);
  const pine = ghost(live(group()));
  pine.add(fuse('sxPineapple', pineappleParts));
  const feet = live(group());
  for (const s of [-1, 1]) feet.add(box(0.006, 0.018, 0.006, '#a86a22', 0, 0.009, s * 0.01, FLAT));
  pine.add(feet);
  add(pine);
  span(g, [[-1, 0, -0.3], [1, 0.3, 0.25]]);

  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const home = { x: 0, z: 0 };
  const stallTop = { x: B_STALL[0] + 0.07, y: 0.064, z: B_STALL[1] + 0.012 };
  const ground = { x: B_STALL[0] + 0.07, y: 0, z: -0.15 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    const on = s >= 0.4;
    const beat = on ? Math.abs(Math.sin(t * Math.PI * 2.1)) ** 6 : 0;
    // the cart along the road, easing to a stop
    const raw = Math.max(0, s - B_GO) * B_SPEED;
    const dc = B_OFF + (raw < B_LEN - 0.12 ? raw : B_LEN - 0.12 * Math.exp(-(raw - (B_LEN - 0.12)) / 0.12));
    along(B_PATH, dc, at);
    cart.position.set(at.x, Math.abs(Math.sin(dc * 30)) * 0.003 * (s > B_GO ? 1 : 0), at.z);
    cart.rotation.y = at.heading - RIGHT;
    cones.forEach((c, i) => c.scale.set(1 + beat * 0.6, 1 + beat * 0.35, 1 + beat * 0.35));
    dj.position.y = beat * 0.006;
    dj.rotation.y = s < 0.4 ? 0 : Math.sin(t * 2.1) * 0.15;
    rings.forEach((r, i) => {
      const k = on ? ((t * 1.05 + i * 0.5) % 1) : 0;
      r.visible = on && k > 0.02;
      r.position.set(at.x, 0.09, at.z);
      r.scale.set(0.04 + k * 0.11, 0.04 + k * 0.11, 1 - k * 0.6);
    });
    // the dancers: idle on the pavement, then into the line as the line comes past
    const groove = on ? 1 : 0;
    dancers.forEach((d, i) => {
      const [hx, hz, early] = B_HOMES[i];
      const slot = dc - B_LEAD - i * B_GAP;
      // when this one's place in the line comes level with them (or a set moment, for the first ones)
      const passes = (B_PATH[0][0] - hx) + B_LEAD + i * B_GAP;
      const joinAt = early != null ? early : B_GO + (passes - B_OFF) / B_SPEED;
      const k = smooth((s - joinAt) / 0.55);
      along(B_PATH, slot, at);
      home.x = hx;
      home.z = hz;
      const x = lerp(home.x, at.x, k);
      const z = lerp(home.z, at.z, k);
      const hop = Math.abs(Math.sin(t * Math.PI * 2.1 + (k > 0.5 ? i * 0.5 : i * 1.3))) * (0.008 + 0.014 * groove);
      const sway = Math.sin(t * Math.PI * 1.05 + i) * groove;
      d.position.set(x + (k > 0.99 ? 0 : 0), hop * groove + (1 - groove) * 0, z + sway * 0.012 * k);
      d.rotation.set(0, k > 0.5 ? -RIGHT + sway * 0.4 : (hz > 0 ? Math.PI : 0) + sway * 0.3, sway * 0.12);
    });
    // the fruit jumps in its heaps; the pineapple jumps higher, then hops down and walks off west
    heaps.forEach((h, i) => { h.position.y = 0.064 + beat * 0.012 * (on ? 1 : 0) * (0.6 + 0.4 * Math.sin(i + t)); });
    if (s < 3.6) {
      const lift = on ? beat * (0.01 + 0.03 * clamp01((s - 1) / 2.6)) : 0;
      pine.position.set(stallTop.x, stallTop.y + lift, stallTop.z);
      pine.rotation.set(0, -RIGHT + 0.6, 0);
      feet.visible = false;
    } else if (s < 4.2) {
      hop(stallTop, ground, (s - 3.6) / 0.6, 0.08, at);
      pine.position.set(at.x, at.y, at.z);
      pine.rotation.set(0, Math.PI, (s - 3.6) * 2);
      feet.visible = true;
    } else {
      const d = (s - 4.2) * 0.14;
      pine.position.set(ground.x - d, Math.abs(Math.sin(d * 40)) * 0.008, ground.z);
      pine.rotation.set(0, Math.PI, Math.sin(d * 40) * 0.15);
      feet.visible = true;
      feet.rotation.z = Math.sin(d * 40) * 0.6;
      pine.visible = pine.position.x > -1.1;
    }
    if (s < 3.6) pine.visible = true;
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

// ---------------------------------------------------------------- D: the scene

/** Where the herd runs to once it has bolted: through D_MERGE, then along the line to rest. */
const D_MERGE = [0.25, -0.22];
const D_RUN = [[0.25, -0.22], [0.5, -0.32], [0.76, -0.3], [0.86, -0.2], [0.88, -0.06], [0.8, 0.06], [0.45, 0.1]];
/** Where the fawn goes instead, when it follows at last. */
const D_FAWN = [[0.48, -0.08], [0.62, -0.18]];
const D_SPEED = 0.5;
const D_SPACE = 0.3;
/**
 * The deer: kind, start x, z, facing (radians, 0 = toward +x), pose before, the moment it bolts.
 * The bolting times are set so that they reach D_MERGE 0.75 s apart, in this order; the fawn hangs back and goes its own way (D_FAWN).
 */
const D_DEER = [
  ['stag', 0.175, 0.02, Math.PI, 'fight', 3.69, 2],
  ['stag', -0.135, 0.02, 0, 'fight', 4.03, 3],
  ['stag', -0.2, -0.14, 2.6, 'bellow', 4.78, 5],
  ['hind', 0.3, 0.24, 1.9, 'graze', 5.51, 1],
  ['hind', -0.4, -0.02, -0.4, 'graze', 5.83, 4],
  ['fawn', 0.4, 0.2, 2.4, 'graze', 6.3, 6],
];
/** The dog's way in from the west, where it stops to bark; its owner's way after it. */
const D_DOG = [[-1.1, 0.44], [-0.5, 0.42], [-0.02, 0.18]];
const D_OWNER = [[-1.1, 0.42], [-0.55, 0.44], [-0.13, 0.27]];
const D_DOG_IN = 3.0;
const D_OWNER_IN = 3.5;

/**
 * Richmond Park's little scene. Two stags have their antlers locked in the middle of the grass,
 * shoving to and fro; an old stag bellows under the oak, the hinds and a fawn graze. When the face
 * is finished a dog comes bounding in from the west; the herd's heads come up, and one after another
 * they spring away and follow each other in a bounding line north-east across the face and round,
 * to stop in a row on the far side and graze again; the old stag bellows from the head of the line.
 * The dog stops where the stags were, barking, until its owner comes running after it waving the
 * lead, clips it on, and stands there wagging a finger at it.
 */
export function sxRichmondScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  const deer = D_DEER.map(([kind, x, z, face, pose, bolt, seed], i) => {
    const d = ghost(live(group(x, 0, z)));
    d.rotation.y = face;
    const poses = {};
    for (const p of new Set([pose, 'stand', 'leap', 'graze', kind === 'stag' ? 'bellow' : 'graze'])) {
      const f = fuse(`sxDeer|${kind}|${p}|${seed}`, () => deerParts(kind, p, seed));
      f.visible = false;
      d.add(f);
      poses[p] = f;
    }
    const breath = [0, 1, 2].map((j) => {
      const m = ghost(live(P(G.ico(mm(0.014 + j * 0.005), 0), puff(), 0, 0, 0, FLAT)));
      m.visible = false;
      d.add(m);
      return m;
    });
    add(d);
    return { d, poses, breath, kind, x, z, face, pose, bolt, i, seed };
  });
  // the line each deer takes: straight to the merge point, then along the run to its place
  let runLen = 0;
  for (let i = 1; i < D_RUN.length; i++) runLen += Math.hypot(D_RUN[i][0] - D_RUN[i - 1][0], D_RUN[i][1] - D_RUN[i - 1][1]);
  for (const o of deer) {
    o.lead = Math.hypot(D_MERGE[0] - o.x, D_MERGE[1] - o.z);
    o.path = [[o.x, o.z], ...D_RUN];
    o.stop = o.lead + runLen - o.i * D_SPACE;
    if (o.kind === 'fawn') {
      // the fawn hangs back, then scampers a little way round to stand by the hinds, out of the line
      o.path = [[o.x, o.z], ...D_FAWN];
      o.stop = 0;
      for (let i = 1; i < o.path.length; i++) o.stop += Math.hypot(o.path[i][0] - o.path[i - 1][0], o.path[i][1] - o.path[i - 1][1]);
    }
  }
  // the dog and its owner
  const dog = ghost(live(group()));
  dog.add(fuse('sxDog', () => dogParts('#2b2733', '#4a3f52')));
  dog.add(fuse('sxDogBits', () => [box(0.014, 0.05, 0.05, '#e4483c', 0.05, 0.09, 0, { r: [0, 0, -0.5], noCast: true }), ball(0.006, '#ffcb47', 0.062, 0.066, 0, FLAT, 4, 3)]));
  dog.scale.setScalar(0.9);
  add(dog);
  const owner = ghost(live(group()));
  owner.add(fuse('sxOwner', () => [...personParts('#2fa36b', { head: SKIN[0], hat: '#8a5a3a' }), box(0.05, 0.026, 0.05, '#3f4a6a', 0, 0.013, 0)]));
  const arm = live(group(0, 0.085, 0.024));
  arm.add(box(0.01, 0.05, 0.01, '#2fa36b', 0, 0.022, 0), ball(0.007, SKIN[0], 0, 0.05, 0, FLAT, 4, 3));
  const lead = live(P(bar([[0, 0.05, 0], [0.02, 0.07, 0.01], [0.05, 0.06, 0.0], [0.06, 0.03, -0.01]], 0.002, { sides: 3, seg: 9 }), '#e4483c', 0, 0, 0, FLAT));
  arm.add(lead);
  owner.add(arm);
  add(owner);
  span(g, [[-1, 0, -0.35], [0.95, 0.4, 0.55]]);

  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const show = (o, p) => {
    for (const [k, f] of Object.entries(o.poses)) f.visible = k === p;
  };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    for (const o of deer) {
      const { d, poses } = o;
      let pose = o.pose;
      let bellow = pose === 'bellow' ? (t * 0.4 + o.i) % 3 < 1.4 : false;
      if (s < 0 || s < o.bolt - 0.45) {
        // before: locked together, bellowing, grazing
        d.position.set(o.x, 0, o.z);
        d.rotation.set(0, o.face, 0);
        if (o.pose === 'fight') {
          // both shove the same way at once, so the locked antlers stay locked
          d.position.x = o.x + Math.sin(t * 2.6) * 0.012;
          d.rotation.z = Math.sin(t * 5.2 + (o.face ? 1 : 0)) * 0.03;
        }
        if (o.pose === 'graze') d.rotation.y = o.face + Math.sin(t * 0.3 + o.i) * 0.15;
        if (o.pose === 'bellow') pose = bellow ? 'bellow' : 'stand';
      } else if (s < o.bolt) {
        // heads up: it has heard the dog
        d.position.set(o.x, 0, o.z);
        d.rotation.set(0, o.face, 0);
        pose = 'stand';
        bellow = false;
      } else {
        const run = Math.min(o.stop, (s - o.bolt) * D_SPEED);
        along(o.path, run, at);
        const moving = run < o.stop - 0.001;
        const k = run / 0.24;
        d.position.set(at.x, moving ? Math.abs(Math.sin(k * Math.PI)) * 0.06 : 0, at.z);
        d.rotation.set(0, at.heading - RIGHT, moving ? Math.cos(k * Math.PI) * 0.18 : 0);
        if (moving) {
          pose = Math.abs(Math.sin(k * Math.PI)) > 0.25 ? 'leap' : 'stand';
          bellow = false;
        } else {
          // at rest in the line: they graze, and the stag at its head lifts his head and bellows
          const rest = s - o.bolt - o.stop / D_SPEED;
          bellow = o.i === 0 && rest > 1 && (rest % 5) < 1.6;
          pose = bellow ? 'bellow' : rest < 0.6 || o.kind === 'stag' ? 'stand' : 'graze';
          d.rotation.y = at.heading - RIGHT + (o.i % 2 ? 0.2 : -0.15) * smooth(rest / 1.2) + (o.kind === 'stag' && !bellow ? Math.sin(t * 0.5 + o.i * 2) * 0.14 : 0);
        }
      }
      show(o, poses[pose] ? pose : 'stand');
      o.breath.forEach((m, j) => {
        const c = (t * 0.7) % 1.4;
        const k = clamp01((c - j * 0.15) / 0.9);
        m.visible = bellow && k > 0 && k < 1;
        m.position.set(0.15 + k * 0.07, 0.29 + k * 0.04, 0);
        m.scale.setScalar(0.6 + k * 1.4);
      });
    }
    // the dog: in at a bound, stops where the stags fought, barks; sits when the lead goes on
    let dogLen = 0;
    for (let i = 1; i < D_DOG.length; i++) dogLen += Math.hypot(D_DOG[i][0] - D_DOG[i - 1][0], D_DOG[i][1] - D_DOG[i - 1][1]);
    const dd = s < D_DOG_IN ? -1 : Math.min(dogLen, (s - D_DOG_IN) * 1.1);
    dog.visible = dd >= 0;
    if (dd >= 0) {
      if (dd < dogLen) {
        trot(dog, D_DOG, dd, 0.03);
      } else {
        along(D_DOG, dogLen, at);
        const caught = s > 6.4;
        const bark = !caught ? Math.abs(Math.sin(t * 9)) * 0.02 : 0;
        dog.position.set(at.x, bark, at.z);
        dog.rotation.set(0, caught ? 2.4 : 0.6 + Math.sin(t * 1.5) * 0.3, caught ? 0 : 0);
        dog.rotation.z = caught ? 0.35 : 0;
      }
    }
    // the owner: runs in after it waving the lead, clips it on, wags a finger
    let ownLen = 0;
    for (let i = 1; i < D_OWNER.length; i++) ownLen += Math.hypot(D_OWNER[i][0] - D_OWNER[i - 1][0], D_OWNER[i][1] - D_OWNER[i - 1][1]);
    const od = s < D_OWNER_IN ? -1 : Math.min(ownLen, (s - D_OWNER_IN) * 0.4);
    owner.visible = od >= 0;
    if (od >= 0) {
      if (od < ownLen) {
        runAlong(owner, D_OWNER, od, 0.02, 0.15);
        arm.rotation.set(0, 0, Math.sin(t * 12) * 0.6);
      } else {
        along(D_OWNER, ownLen, at);
        owner.position.set(at.x, 0, at.z);
        owner.rotation.set(0, 1.9, 0);
        arm.rotation.set(s > 6.4 ? 1.2 + Math.sin(t * 7) * 0.25 : 0, 0, s > 6.4 ? 0 : Math.sin(t * 12) * 0.6);
      }
    }
    lead.visible = true;
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/**
 * A fallen oak limb lying in the grass, along X: grey-brown and split, a broken-off stub, shelf
 * fungi stepping up its side, toadstools at one end, a stag beetle walking along the top.
 */
export function sxLog({ seed = 1, length = 0.42 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 40);
  const grey = '#8a7a6a';
  add(P(G.cyl(0.034, 0.042, length, 8), grey, 0, 0.036, 0, { r: [0, 0, RIGHT] }));
  add(P(G.cyl(0.034, 0.034, 0.004, 8), '#d9b88a', length / 2 + 0.001, 0.036, 0, { r: [0, 0, RIGHT], noCast: true }));
  add(P(G.tor(0.022, 0.003, 3, 10), '#b8966a', length / 2 + 0.003, 0.036, 0, { r: [0, RIGHT, 0], noCast: true }));
  add(limb([-length * 0.15, 0.05, 0.01], [-length * 0.05, 0.12, 0.05], 0.016, 0.01, grey, 5));
  add(limb([length * 0.1, 0.05, -0.02], [length * 0.22, 0.08, -0.09], 0.012, 0.006, grey, 4));
  for (let i = 0; i < 5; i++) add(box(0.004, 0.003, mm(length * 0.5), '#6f6052', mm(-length * 0.2 + i * 0.02), 0.077 - Math.abs(i - 2) * 0.004, 0, { r: [0, RIGHT, 0], noCast: true }));
  // shelf fungi in steps on its side
  for (let i = 0; i < 4; i++) add(P(G.cyl(0.02 - i * 0.003, 0.02 - i * 0.003, 0.006, 8, Math.PI), i % 2 ? '#e8b86a' : '#f2d29a', -length * 0.3 + i * 0.03, 0.03 + i * 0.012, 0.038, { r: [0, Math.PI, 0] }));
  // toadstools at the root end
  for (const [x, z, h] of [[-length / 2 - 0.03, 0.03, 0.03], [-length / 2 - 0.05, -0.01, 0.022], [-length / 2 - 0.015, 0.05, 0.018]]) {
    add(cyl(0.004, 0.005, h, 5, K.white, x, 0, z), P(G.dome(0.014, 7, 3), '#e4262f', x, h, z, { s: [1, 0.8, 1] }));
    add(ball(0.0025, K.white, x + 0.005, h + 0.009, z, FLAT, 4, 3), ball(0.0025, K.white, x - 0.004, h + 0.008, z + 0.004, FLAT, 4, 3));
  }
  // the stag beetle on top, antlers and all, walking slowly to and fro
  const beetle = live(group());
  beetle.add(P(G.sph(1, 6, 4), '#3a1a1a', 0, 0.006, 0, { s: [0.012, 0.006, 0.008] }), ball(0.005, '#2b1a1a', 0.012, 0.006, 0, FLAT, 5, 3));
  for (const s of [-1, 1]) beetle.add(P(G.cone(0.003, 0.014, 3), '#8a2a1a', 0.022, 0.007, s * 0.004, { r: [0, 0, -RIGHT], noCast: true }));
  add(beetle);
  const span0 = length * 0.35;
  const phase = Q() * 2;
  g.userData.tick = (env) => {
    const c = (env.t * 0.03 + phase) % 2;
    const x = c < 1 ? -span0 + c * span0 * 2 : span0 - (c - 1) * span0 * 2;
    beetle.position.set(x, 0.077, 0);
    beetle.rotation.y = c < 1 ? 0 : Math.PI;
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}
