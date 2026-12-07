// London: North London, faces T (the Zoo & Regent's Park), L (Lord's & Little Venice) and R
// (Camden Lock). Props are built the way docs/modelling.md says; see docs/london.md for what
// belongs here and docs/london-workers.md ("nl") for the brief.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z; boats have their bow toward +X. The Regent's Canal crosses all three faces at z = -0.55
// (0.24 wide); its water lies 0.08 below the ground (y = -0.076 for a prop on the bank). The
// little scenes (nl…Scene) are placed at their face's centre with reach 1 and are written in the
// face's own coordinates: where the face's props stand is in the constants below, which
// tools/city/london_faces/nl.py uses too.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, turned, bar, ridgeRoof, archWall, pierced, openings, polySlab, squareDome, column, cornice } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, cycle, lerp, along, pathLength,
  flight, burst, burstPose, STILL, dice,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
/** An ellipsoid: a unit ball scaled to radii [rx, ry, rz]. */
const egg = (rx, ry, rz, c, x = 0, y = 0, z = 0, o = {}, w = 7, h = 5) => P(G.sph(1, w, h), c, x, y, z, { ...o, s: [mm(rx), mm(ry), mm(rz)] });

/** The water of the canal and the ponds, seen from a prop standing on the bank. */
export const WATER_LEVEL = -0.076;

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

/** North London's colours. */
const N = {
  // the zoo
  concrete: '#f4f1ea', concreteShade: '#dcd8ce', pool: '#4fc3ee', poolDeep: '#2e9fd6', poolFloor: '#bfe8f4',
  ali: '#c9d2dc', aliDark: '#9aa6b4', net: '#e8eef2',
  brick: '#c8704a', brickShade: '#a9583a', brickDark: '#8a4630', stock: '#d9b07a', stockShade: '#bf945e',
  rock: '#d8c9b0', rockShade: '#bba98c', rockDark: '#9c8a70',
  giraffe: '#f0b04a', giraffeSpot: '#a8582a', goat: '#f4ede0', goatDark: '#8a6a4a',
  black: '#26252e', white: '#fffaf0', beak: '#ff9a2a', keeper: '#2f6b46',
  // the canal
  hull: '#2a2830', roofTin: '#8a7a6a', brass: '#e0a83a', rope: '#e8d3a0',
  // the park
  leaf: '#3fb85a', leafDark: '#2a9a4c', leafLight: '#7ed65a', lawn: '#6fcf6a', water: '#6fcdee',
  wood: '#b8784a', woodDark: '#8a5432', iron: '#2f2d38', red: '#d9262c', yellow: '#ffcb47', pink: '#ff8fb0',
  cream: '#f7ead0', creamShade: '#e3cfa9', stucco: '#fbf6ea', stuccoShade: '#e8dfcc',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.75, depthWrite: false });

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A square bar `t` thick from point a to point b ([x, y, z] each). */
function beam(a, b, t, color, o = FLAT) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(mm(t), mm(length), mm(t)), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A round rod from a to b. */
function rod(a, b, r, color, o = FLAT, seg = 5) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(mm(r), mm(r), mm(length), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

// ---------------------------------------------------------------- solids of our own

const vA = new THREE.Vector3();
const vB = new THREE.Vector3();
const vC = new THREE.Vector3();

/** Pushes the quad p q r s (a closed solid's face) so that it faces `out`. */
function quad(list, p, q, r, s, out) {
  vA.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
  vB.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
  vC.crossVectors(vA, vB);
  if (vC.x * out[0] + vC.y * out[1] + vC.z * out[2] < 0) list.push(...p, ...s, ...r, ...p, ...r, ...q);
  else list.push(...p, ...q, ...r, ...p, ...r, ...s);
}

/**
 * A ribbon `w` wide and `t` thick whose top runs through the [x, y, z] points: ramps, walkways,
 * curved parapets. `off` shifts it sideways off the line (positive to the left of the way it runs).
 */
function ribbon(points, w, t, off = 0) {
  return geo(`nlRibbon|${JSON.stringify(points)}|${w}|${t}|${off}`, () => {
    const n = points.length;
    const L = [];
    const R = [];
    for (let i = 0; i < n; i++) {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(n - 1, i + 1)];
      let tx = b[0] - a[0];
      let tz = b[2] - a[2];
      const len = Math.hypot(tx, tz) || 1;
      tx /= len;
      tz /= len;
      const sx = tz;
      const sz = -tx;
      const [x, y, z] = points[i];
      L.push([x + sx * (off + w / 2), y, z + sz * (off + w / 2)]);
      R.push([x + sx * (off - w / 2), y, z + sz * (off - w / 2)]);
    }
    const out = [];
    const low = (p) => [p[0], p[1] - t, p[2]];
    for (let i = 0; i < n - 1; i++) {
      const [x0, , z0] = points[i];
      const [x1, , z1] = points[i + 1];
      const side = [z1 - z0, 0, -(x1 - x0)];
      quad(out, L[i], R[i], R[i + 1], L[i + 1], [0, 1, 0]);
      quad(out, low(L[i]), low(L[i + 1]), low(R[i + 1]), low(R[i]), [0, -1, 0]);
      quad(out, L[i], L[i + 1], low(L[i + 1]), low(L[i]), side);
      quad(out, R[i], low(R[i]), low(R[i + 1]), R[i + 1], [-side[0], 0, -side[2]]);
    }
    const [xa, , za] = points[0];
    const [xb, , zb] = points[1];
    quad(out, L[0], low(L[0]), low(R[0]), R[0], [xa - xb, 0, za - zb]);
    const [xc, , zc] = points[n - 1];
    const [xd, , zd] = points[n - 2];
    quad(out, L[n - 1], R[n - 1], low(R[n - 1]), low(L[n - 1]), [xc - xd, 0, zc - zd]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** Points along a quadratic curve in plan, [x, z] each, with heights from `lift(k)`. */
function curve3(p0, p1, p2, n, lift) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    const a = (1 - k) * (1 - k);
    const b = 2 * k * (1 - k);
    const c = k * k;
    out.push([mm(a * p0[0] + b * p1[0] + c * p2[0]), mm(lift(k)), mm(a * p0[1] + b * p1[1] + c * p2[1])]);
  }
  return out;
}

/** An elliptical ring (a wall round an oval), rx by rz outside, `t` thick, `h` high. */
function ovalWall(rx, rz, t, h, color, y = 0, seg = 28) {
  const k = rz / rx;
  return P(turned([[mm(rx - t), 0], [rx, 0], [rx, h], [mm(rx - t), h], [mm(rx - t), 0]], seg), color, 0, y, 0, { s: [1, 1, mm(k)] });
}

// ---------------------------------------------------------------- the penguins

/** A penguin standing, beak toward +z, about 0.085 tall; `pose` 1 lifts its flippers. */
export function penguinParts(x = 0, y = 0, z = 0, pose = 0, ry = 0) {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const at = (dx, dy, dz) => [x + dx * c + dz * s, y + dy, z - dx * s + dz * c];
  const put = (m, dx, dy, dz, extra = 0) => {
    const [px, py, pz] = at(dx, dy, dz);
    m.position.set(px, py, pz);
    m.rotation.order = 'YXZ';
    m.rotation.y += ry + extra;
    return m;
  };
  const flap = 0.35 + pose * 0.9;
  return [
    put(egg(0.022, 0.033, 0.02, N.black), 0, 0.036, -0.002),
    put(egg(0.016, 0.027, 0.012, N.white, 0, 0, 0, FLAT), 0, 0.032, 0.009),
    put(ball(0.015, N.black, 0, 0, 0, null, 7, 5), 0, 0.071, 0.002),
    put(box(0.026, 0.005, 0.012, N.white, 0, 0, 0, FLAT), 0, 0.063, 0.006),
    put(P(G.cone(0.0055, 0.017, 4), N.beak, 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }), 0, 0.069, 0.022),
    put(box(0.01, 0.003, 0.014, N.beak, 0, 0, 0, FLAT), -0.009, 0.0015, 0.006),
    put(box(0.01, 0.003, 0.014, N.beak, 0, 0, 0, FLAT), 0.009, 0.0015, 0.006),
    put(P(G.box(0.005, 0.03, 0.012), N.black, 0, 0, 0, { r: [0, 0, flap] }), -0.022, 0.038, -0.001),
    put(P(G.box(0.005, 0.03, 0.012), N.black, 0, 0, 0, { r: [0, 0, -flap] }), 0.022, 0.038, -0.001),
  ];
}

/** A penguin swimming: back and head above the water, beak toward +z. */
function swimmerParts(x, z, ry = 0) {
  const m = [
    egg(0.018, 0.009, 0.03, N.black, x, 0.002, z),
    ball(0.012, N.black, x + Math.sin(ry) * 0.026, 0.01, z + Math.cos(ry) * 0.026, null, 6, 4),
    P(G.cone(0.004, 0.013, 4), N.beak, x + Math.sin(ry) * 0.04, 0.01, z + Math.cos(ry) * 0.04, { r: [RIGHT, ry, 0], noCast: true }),
  ];
  m[0].rotation.y = ry;
  return m;
}

// The two ramps of the penguin pool, in the pool's own coordinates: A comes down from the west
// pier, high over B, to the east deck; B comes down from the east pier to the west deck. The
// penguins of the scene walk A; nobody stands under it.
const RAMP_TOP = 0.15;
export const RAMP_A = curve3([-0.24, 0.09], [0.0, -0.2], [0.2, 0.0], 18, (k) => 0.012 + (RAMP_TOP - 0.012) * (1 - k * k * k));
const RAMP_B = curve3([0.24, 0.09], [0.0, -0.2], [-0.2, 0.0], 18, (k) => 0.012 + (RAMP_TOP - 0.012) * (1 - k) ** 2.4);
export const POOL_RX = 0.33;
export const POOL_RZ = 0.23;
/** The gap in the pool's north wall that the penguins leave by (pool coordinates, its middle). */
export const POOL_GATE = [0.16, -0.2];

/**
 * Lubetkin's penguin pool: an oval of white concrete round a blue pool, and over it the two
 * famous ramps sweeping down in a double curve, one high over the other. Penguins on the ramps,
 * on the deck, in the water; one about to dive off the top. Nesting holes along the wall, a
 * wading channel, a little gate in the north wall. 0.66 x 0.46, ramps 0.15 high.
 */
export function nlPenguinPool() {
  const g = group();
  const add = (...m) => g.add(...m);
  const k = POOL_RZ / POOL_RX;
  // The deck, the outer wall with its capping, the pool and its deep end.
  add(P(G.cyl(POOL_RX - 0.012, POOL_RX - 0.012, 0.012, 28), N.concreteShade, 0, 0.006, 0, { s: [1, 1, mm(k)] }));
  add(P(G.cyl(0.25, 0.25, 0.006, 26), N.poolFloor, 0, 0.012, 0.005, { s: [1, 1, 0.62], noCast: true }));
  add(P(G.cyl(0.225, 0.225, 0.006, 26), N.pool, 0, 0.014, 0.0, { s: [1, 1, 0.6], noCast: true }));
  add(P(G.cyl(0.07, 0.07, 0.006, 16), N.poolDeep, 0.13, 0.0145, 0.04, { s: [1, 1, 0.8], noCast: true }));
  // The wall, open at the gate: a ring turned round the oval with the gate's gap left out, a
  // capping on it, and nesting holes along its inner face.
  const gateAngle = Math.atan2(POOL_GATE[0], POOL_GATE[1] / k);
  const gap = 0.15;
  const ringArc = TAU - gap * 2;
  const wallRing = [[mm(POOL_RX - 0.014), 0], [POOL_RX, 0], [POOL_RX, 0.06], [mm(POOL_RX - 0.014), 0.06], [mm(POOL_RX - 0.014), 0]];
  add(P(turned(wallRing, 36, ringArc, gateAngle + gap), N.concrete, 0, 0, 0, { s: [1, 1, mm(k)] }));
  const capRing = [[mm(POOL_RX - 0.018), 0], [mm(POOL_RX + 0.004), 0], [mm(POOL_RX + 0.004), 0.006], [mm(POOL_RX - 0.018), 0.006], [mm(POOL_RX - 0.018), 0]];
  add(P(turned(capRing, 36, ringArc, gateAngle + gap), N.concreteShade, 0, 0.06, 0, { s: [1, 1, mm(k)], noCast: true }));
  for (let i = 0; i < 9; i++) {
    const a = 0.5 + i * 0.27;
    const x = Math.sin(a) * (POOL_RX - 0.0145);
    const z = Math.cos(a) * (POOL_RX - 0.0145) * k;
    const hole = box(0.016, 0.022, 0.003, '#3b4a5c', x, 0.025, z, FLAT);
    hole.rotation.y = Math.atan2(Math.sin(a) * k, Math.cos(a));
    add(hole);
  }
  // Gate posts and the little gate (open toward the towpath in the scene; shut here).
  const [gx, gz] = POOL_GATE;
  add(blk(0.014, 0.08, 0.02, N.concreteShade, gx - 0.046, 0, gz), blk(0.014, 0.08, 0.02, N.concreteShade, gx + 0.046, 0, gz));
  add(ball(0.009, N.concrete, gx - 0.046, 0.086, gz, FLAT), ball(0.009, N.concrete, gx + 0.046, 0.086, gz, FLAT));
  // Ramp A, high over ramp B, each with a thin parapet on its outer edge, and the piers they
  // spring from.
  for (const [ramp, side] of [[RAMP_A, 1], [RAMP_B, -1]]) {
    add(P(ribbon(ramp, 0.05, 0.01), N.concrete));
    add(P(ribbon(ramp.map(([x, y, z]) => [x, mm(y + 0.014), z]), 0.004, 0.016, side * 0.025), N.concreteShade, 0, 0, 0, FLAT));
    const [px, py, pz] = ramp[0];
    add(blk(0.05, py - 0.012, 0.05, N.concreteShade, px, 0.012, pz));
    add(blk(0.06, 0.01, 0.06, N.concrete, px, py - 0.012, pz, FLAT));
  }
  // A slim column under each ramp where it hangs out longest.
  for (const ramp of [RAMP_A, RAMP_B]) {
    const [x, y, z] = ramp[6];
    add(cyl(0.006, 0.006, y - 0.022, 6, N.concreteShade, x, 0.012, z));
  }
  // The steps up onto the deck from the gate side, and a lifebelt on its post.
  for (let i = 0; i < 3; i++) add(blk(0.05 - i * 0.012, 0.004, 0.022, N.concrete, -0.22, 0.012 + i * 0.004, -0.06 + i * 0.006, FLAT));
  add(cyl(0.003, 0.003, 0.05, 5, N.iron, -0.27, 0.012, 0.09), P(G.tor(0.011, 0.0035, 5, 10), N.red, -0.27, 0.05, 0.094, FLAT));
  // The keeper's fish bucket on the deck, with a tail sticking out.
  add(cyl(0.011, 0.009, 0.02, 7, '#9aa6b4', 0.24, 0.012, 0.09), box(0.004, 0.012, 0.008, '#b8c6d4', 0.24, 0.036, 0.09, { r: [0, 0, 0.4], noCast: true }));
  // Penguins: two on the deck under the west pier, a pair on ramp B's foot, one swimming, one
  // on the deep end's rim looking down, one at the top of ramp B about to dive.
  const flock = [
    ...penguinParts(-0.25, 0.012, 0.13, 0, 0.3),
    ...penguinParts(-0.2, 0.012, 0.16, 1, -0.6),
    ...penguinParts(-0.17, 0.012, -0.12, 0, 2.6),
    ...penguinParts(RAMP_B[15][0], RAMP_B[15][1], RAMP_B[15][2], 0, -2.2),
    ...penguinParts(0.27, 0.012, -0.02, 0, -1.6),
    ...penguinParts(0.2, 0.012, 0.13, 1, -2.4),
    ...penguinParts(RAMP_B[1][0], RAMP_B[1][1], RAMP_B[1][2], 1, -2.0),
  ];
  add(...flock);
  const swim = live(group(0, 0.016, 0));
  swim.add(fuse('nlPenguinSwim', () => swimmerParts(0, 0, 0)));
  const swim2 = live(group(0, 0.016, 0));
  swim2.add(fuse('nlPenguinSwim', () => swimmerParts(0, 0, 0)));
  add(swim, swim2);
  // Little fish shadows in the deep end.
  for (let i = 0; i < 3; i++) add(box(0.012, 0.001, 0.004, '#2a86bc', 0.1 + i * 0.022, 0.018, 0.03 + (i % 2) * 0.03, { r: [0, i, 0], noCast: true }));
  g.userData.tick = (env) => {
    const t = env.t * 0.45;
    swim.position.set(Math.cos(t) * 0.15, 0.016, 0.0 + Math.sin(t) * 0.075);
    swim.rotation.y = -t;
    const u = env.t * 0.33 + 2;
    swim2.position.set(-0.04 + Math.cos(-u) * 0.08, 0.016, 0.01 + Math.sin(-u) * 0.05);
    swim2.rotation.y = u + Math.PI;
  };
  g.userData.tick(STILL);
  return g;
}

// ---------------------------------------------------------------- the narrowboat

const BOAT_PAINT = [
  ['#1f6b4a', '#ffcb47', '#b3262c'], // green, yellow lines, red panels
  ['#b3262c', '#ffd98a', '#1f3f7a'], // red, cream lines, blue panels
  ['#1f3f7a', '#ffcb47', '#b3262c'], // blue, yellow, red
  ['#6e2338', '#f2d08a', '#1f6b4a'], // plum, cream, green
  ['#2a7a72', '#ffe08a', '#d96a2b'], // teal, cream, orange
  ['#4b2f6e', '#ffcb47', '#2f9b78'], // purple, yellow, green
];
export const BOAT_LEN = 0.34;
/** The top of a narrowboat's cabin roof, above the water. */
export const BOAT_ROOF = 0.058;
/** Where the chimney stands on the roof (boat coordinates). */
export const BOAT_CHIMNEY = [0.06, 0.0];

/**
 * The parts of a narrowboat, bow toward +X, its waterline on y = 0: a black hull, a cabin painted
 * in two colours with lining, roses on its panels and portholes, a roof with a chimney, a painted
 * water can, pots of flowers and a coil of rope; the tiller and its brass at the stern, rope
 * fenders fore and aft. `seed` deals the paint and the clutter on the roof.
 */
export function narrowboatParts(seed = 1, { roof = true } = {}) {
  const Q = rng(seed * 7 + 3);
  const [paint, line, panel] = BOAT_PAINT[Math.abs(seed) % BOAT_PAINT.length];
  const L2 = BOAT_LEN / 2;
  const W = 0.052;
  const p = [];
  // The hull: straight sides, a pointed bow, a rounded stern with its counter.
  const hull = [[-L2, -0.018], [-L2 + 0.012, -W / 2], [L2 - 0.06, -W / 2], [L2 - 0.02, -0.014], [L2, 0], [L2 - 0.02, 0.014], [L2 - 0.06, W / 2], [-L2 + 0.012, W / 2], [-L2, 0.018]].map(([x, z]) => [mm(x), mm(z)]);
  p.push(P(polySlab(hull, -0.012, 0.03), N.hull));
  p.push(P(polySlab(hull.map(([x, z]) => [mm(x * 1.005), mm(z * 1.06)]), 0.014, 0.004), line, 0, 0, 0, FLAT));
  p.push(P(polySlab(hull.map(([x, z]) => [mm(x * 0.99), mm(z * 1.02)]), -0.002, 0.003), '#b3262c', 0, 0, 0, FLAT));
  // The cabin: from just behind the bow well to the stern deck.
  const c0 = -L2 + 0.04;
  const c1 = L2 - 0.075;
  const cl = c1 - c0;
  const cx = (c0 + c1) / 2;
  p.push(blk(cl, 0.034, W - 0.008, paint, cx, 0.018, 0));
  p.push(blk(cl + 0.004, 0.004, W - 0.002, line, cx, 0.052, 0, FLAT));
  // The roof, slightly cambered: a flat slab and a raised middle.
  p.push(blk(cl + 0.006, 0.004, W - 0.004, N.roofTin, cx, 0.054, 0));
  // Lining and panels down both sides, with roses on the panels and a row of portholes.
  for (const side of [-1, 1]) {
    const z = side * (W / 2 - 0.0035);
    p.push(box(cl - 0.006, 0.003, 0.002, line, cx, 0.024, z, FLAT));
    p.push(box(cl - 0.006, 0.003, 0.002, line, cx, 0.047, z, FLAT));
    const panels = 3;
    for (let i = 0; i < panels; i++) {
      const px = c0 + 0.03 + i * ((cl - 0.06) / (panels - 1));
      p.push(box(0.04, 0.016, 0.002, panel, px, 0.0355, z + side * 0.0004, FLAT));
      // A rose: three red petals round a yellow middle, two leaves.
      p.push(ball(0.0045, '#ff4f6a', px - 0.008, 0.036, z + side * 0.0016, FLAT, 5, 3));
      p.push(ball(0.0035, '#ffe08a', px + 0.002, 0.037, z + side * 0.0016, FLAT, 5, 3));
      p.push(ball(0.004, '#ff8fb0', px + 0.011, 0.035, z + side * 0.0016, FLAT, 5, 3));
      p.push(box(0.006, 0.003, 0.002, '#3fb85a', px - 0.002, 0.03, z + side * 0.0016, { r: [0, 0, 0.5], noCast: true }));
    }
    for (let i = 0; i < 2; i++) {
      const px = c0 + 0.03 + (i + 0.5) * ((cl - 0.06) / 2);
      p.push(P(G.cyl(0.0045, 0.0045, 0.002, 8), '#2b3a55', px, 0.036, z + side * 0.0012, { r: [RIGHT, 0, 0], noCast: true }));
      p.push(P(G.tor(0.0048, 0.0011, 3, 8), N.brass, px, 0.036, z + side * 0.0015, FLAT));
    }
  }
  // The stern: deck, the doors, the tiller with a brass swan's neck and its pin.
  p.push(blk(0.06, 0.004, W - 0.006, N.woodDark, -L2 + 0.03, 0.016, 0));
  p.push(box(0.002, 0.026, 0.03, panel, c0 - 0.001, 0.034, 0, FLAT));
  p.push(P(bar([[-L2 + 0.004, 0.022, 0], [-L2 - 0.006, 0.034, 0], [-L2 + 0.004, 0.05, 0], [-L2 + 0.03, 0.054, 0.002]], 0.0022, { sides: 4, seg: 10 }), N.brass, 0, 0, 0, FLAT));
  p.push(box(0.03, 0.004, 0.004, N.wood, -L2 + 0.042, 0.054, 0.002, { r: [0, 0.1, 0], noCast: true }));
  p.push(box(0.006, 0.006, 0.006, '#ff4f6a', -L2 + 0.058, 0.054, 0.004, FLAT));
  // Fenders: a rope button on the stern, a long rope fender at the bow.
  p.push(P(G.sph(0.009, 6, 4), N.rope, -L2 - 0.002, 0.004, 0, { s: [0.7, 1, 1.4] }));
  p.push(P(G.sph(0.008, 6, 4), N.rope, L2 + 0.002, 0.006, 0, { s: [0.8, 1.3, 0.8] }));
  // The bow well and its cratch: a little triangular board and a cover sloping back to the cabin.
  p.push(blk(0.032, 0.004, W - 0.02, N.woodDark, L2 - 0.055, 0.016, 0));
  const cr = new THREE.Shape();
  cr.moveTo(-0.018, 0);
  cr.lineTo(0.018, 0);
  cr.lineTo(0, 0.03);
  cr.closePath();
  p.push(P(geo('nlCratch', () => new THREE.ExtrudeGeometry(cr, { depth: 0.003, bevelEnabled: false })), panel, L2 - 0.036, 0.018, 0, { r: [0, RIGHT, 0] }));
  p.push(P(G.box(0.044, 0.002, 0.04), '#d9cfb8', L2 - 0.056, 0.034, 0, { r: [0, 0, -0.36] }));
  if (roof) {
    // The chimney: a black stovepipe with brass bands and a little hat.
    const [hx, hz] = BOAT_CHIMNEY;
    p.push(cyl(0.006, 0.0065, 0.04, 8, N.black, hx, 0.058, hz));
    p.push(cyl(0.0068, 0.0068, 0.003, 8, N.brass, hx, 0.066, hz, FLAT), cyl(0.0068, 0.0068, 0.003, 8, N.brass, hx, 0.09, hz, FLAT));
    p.push(cyl(0.011, 0.007, 0.004, 8, N.black, hx, 0.1, hz, FLAT));
    // The roof clutter, dealt by seed: a painted water can, flower pots, a coil of rope, a bike,
    // a boathook along the side.
    const can = Q() < 0.8;
    if (can) {
      const ax = -0.07 + Q() * 0.03;
      p.push(cyl(0.009, 0.01, 0.024, 8, panel, ax, 0.058, 0.006), cyl(0.0095, 0.0095, 0.004, 8, line, ax, 0.07, 0.006, FLAT));
      p.push(ball(0.004, '#ff4f6a', ax, 0.07, 0.016, FLAT, 5, 3));
      p.push(cyl(0.003, 0.004, 0.006, 6, line, ax, 0.082, 0.006, FLAT));
    }
    const pots = 1 + Math.floor(Q() * 3);
    const blooms = ['#ff4f6a', '#ffcb47', '#ff8fb0', '#b48cff', '#ffffff'];
    for (let i = 0; i < pots; i++) {
      const px = 0.0 - i * 0.028 + Q() * 0.01;
      p.push(cyl(0.008, 0.006, 0.012, 7, '#d9744a', px, 0.058, -0.012));
      p.push(ball(0.011, N.leaf, px, 0.075, -0.012, null, 6, 4));
      for (let j = 0; j < 3; j++) p.push(ball(0.0045, pick(Q, blooms), px + Math.cos(j * 2.1) * 0.007, 0.082, -0.012 + Math.sin(j * 2.1) * 0.007, FLAT, 5, 3));
    }
    if (Q() < 0.6) p.push(P(G.tor(0.009, 0.0035, 4, 10), N.rope, 0.03, 0.061, 0.01, { r: [RIGHT, 0, 0], noCast: true }));
    if (Q() < 0.45) {
      // A bicycle lying on the roof.
      p.push(P(G.tor(0.012, 0.0015, 3, 10), N.iron, -0.02, 0.06, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
      p.push(P(G.tor(0.012, 0.0015, 3, 10), N.iron, 0.02, 0.06, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
      p.push(box(0.034, 0.002, 0.003, pick(Q, ['#2f6fd0', '#d9262c', '#ffcb47']), 0, 0.061, 0.004, FLAT));
    }
    p.push(rod([c0 + 0.01, 0.058, -0.02], [c1 - 0.01, 0.058, -0.02], 0.0018, N.wood));
  }
  return p;
}

/**
 * A narrowboat at its mooring, or under way along a `path` ([x, z] points relative to its
 * origin, travelled there and back). Smoke from its chimney; a cat on the roof by seed.
 * On the water. 0.34 long.
 */
export function nlNarrowboat({ seed = 1, path = null, cat = null } = {}) {
  const g = group();
  const craft = live(group());
  craft.add(fuse(`nlBoat|${seed % 6}`, () => narrowboatParts(seed)));
  g.add(craft);
  const Q = rng(seed + 11);
  const hasCat = cat == null ? Q() < 0.5 : cat;
  if (hasCat) {
    const fur = pick(Q, ['#f08a3c', '#26252e', '#9a9aa8', '#fffaf0']);
    craft.add(fuse(`nlBoatCat|${fur}`, () => [
      egg(0.014, 0.009, 0.009, fur, -0.04, 0.066, -0.004),
      ball(0.0075, fur, -0.03, 0.074, -0.004),
      P(G.cone(0.003, 0.006, 3), fur, -0.028, 0.082, -0.008, FLAT), P(G.cone(0.003, 0.006, 3), fur, -0.028, 0.082, 0.0, FLAT),
      P(bar([[-0.054, 0.064, -0.004], [-0.062, 0.062, 0.004], [-0.06, 0.06, 0.014]], 0.0018, { sides: 3 }), fur, 0, 0, 0, FLAT),
    ]));
  }
  // Mooring: two ropes to rings on the bank (the bank is toward -z).
  if (!path) {
    g.add(P(bar([[0.14, 0.02, -0.02], [0.16, 0.035, -0.06], [0.17, 0.076, -0.1]], 0.0014, { sides: 3 }), N.rope, 0, 0, 0, FLAT));
    g.add(P(bar([[-0.16, 0.02, -0.02], [-0.17, 0.035, -0.06], [-0.18, 0.076, -0.1]], 0.0014, { sides: 3 }), N.rope, 0, 0, 0, FLAT));
  }
  const smoke = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.ico(0.009, 0), puff(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    craft.add(m);
    return m;
  });
  const pts = Array.isArray(path) && path.length > 1 ? path : null;
  const total = pts ? pathLength(pts) : 0;
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env, ph = 0) => {
    const t = env.t;
    if (pts) {
      // Slow, as narrowboats go: 0.04 a second, turning round at each end.
      const d = (t * 0.04 + seed) % (total * 2);
      const back = d > total;
      along(pts, back ? total * 2 - d : d, spot);
      craft.position.set(spot.x, 0, spot.z);
      craft.rotation.y = spot.heading - RIGHT + (back ? Math.PI : 0);
    }
    craft.position.y = Math.sin(t * 1.3 + ph + seed) * 0.002;
    craft.rotation.x = Math.sin(t * 0.9 + seed) * 0.012;
    smoke.forEach((m, i) => {
      const u = ((t * 0.35 + i / 3 + seed * 0.1) % 1 + 1) % 1;
      m.position.set(BOAT_CHIMNEY[0] - u * 0.04, 0.104 + u * 0.07, BOAT_CHIMNEY[1] + Math.sin(u * 5 + i) * 0.006);
      m.scale.setScalar(0.5 + u * 1.4 - smooth((u - 0.7) / 0.3) * 1.85);
    });
  };
  g.userData.tick(STILL);
  if (pts) span(g, pts.map(([x, z]) => [x, 0.05, z]));
  return g;
}
nlNarrowboat.level = 'water';

// ---------------------------------------------------------------- the aviary

/** The peaks of the aviary's net: [x, height, z, how far its slope reaches]. */
const AVIARY_PEAKS = [[-0.24, 0.66, -0.01, 0.34], [0.15, 0.52, 0.02, 0.3], [0.33, 0.34, -0.02, 0.2]];
const AVIARY_RX = 0.46;
const AVIARY_RZ = 0.15;
const netHeight = (x, z) => {
  const r = Math.min(1, Math.hypot(x / AVIARY_RX, z / AVIARY_RZ));
  let h = 0;
  for (const [px, ph, pz, reach] of AVIARY_PEAKS) h = Math.max(h, ph * Math.max(0, 1 - Math.hypot(x - px, (z - pz) * 1.6) / reach));
  return 0.03 + Math.max(h, 0.12) * (1 - r ** 6);
};

/**
 * The Snowdon Aviary: a net hung from tall aluminium tripods into three sharp peaks, like a tent
 * blown up into mountains. Inside, a tree, a rock with a waterfall into a pool, pink ibises on the
 * shore, birds wheeling under the peaks and a walkway through it all with two visitors looking
 * up. 0.92 x 0.66 x 0.34.
 */
export function nlAviary() {
  const g = group();
  const add = (...m) => g.add(...m);
  // The net: one sheet over the oval, from the ground ring up to the peaks.
  const net = geo('nlAviaryNet', () => {
    const rings = 12;
    const sectors = 40;
    const pts = [];
    for (let i = 0; i <= rings; i++) {
      const row = [];
      for (let j = 0; j < sectors; j++) {
        const a = (j / sectors) * TAU;
        const r = i / rings;
        const x = Math.cos(a) * AVIARY_RX * r;
        const z = Math.sin(a) * AVIARY_RZ * r;
        row.push([x, netHeight(x, z), z]);
      }
      pts.push(row);
    }
    // Pull the nearest grid point of each peak up to the peak itself, so the tips are sharp.
    for (const [px, ph, pz] of AVIARY_PEAKS) {
      let best = null;
      let bd = 9;
      for (const row of pts.slice(1)) for (const q of row) {
        const d = Math.hypot(q[0] - px, q[2] - pz);
        if (d < bd) { bd = d; best = q; }
      }
      best[0] = px; best[1] = ph; best[2] = pz;
    }
    const out = [];
    for (let i = 0; i < rings; i++) for (let j = 0; j < sectors; j++) {
      const a = pts[i][j];
      const b = pts[i][(j + 1) % sectors];
      const c = pts[i + 1][(j + 1) % sectors];
      const d = pts[i + 1][j];
      out.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    geom.computeVertexNormals();
    return geom;
  });
  const netMat = mat('#e9f3f6', { transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });
  const sheet = P(net, netMat, 0, 0, 0, FLAT);
  sheet.receiveShadow = false;
  add(sheet);
  // The cables of the net: from each peak down to the ring, and the ring itself.
  const ring = [];
  for (let j = 0; j < 28; j++) {
    const a = (j / 28) * TAU;
    ring.push([mm(Math.cos(a) * AVIARY_RX), 0.03, mm(Math.sin(a) * AVIARY_RZ)]);
  }
  add(P(bar(ring, 0.0025, { sides: 4, closed: true }), N.aliDark, 0, 0, 0, FLAT));
  // The low wall the net is tied down to.
  add(P(turned([[AVIARY_RX - 0.012, 0], [AVIARY_RX + 0.008, 0], [AVIARY_RX + 0.008, 0.03], [AVIARY_RX - 0.012, 0.03], [AVIARY_RX - 0.012, 0]], 32), N.stock, 0, 0, 0, { s: [1, 1, mm(AVIARY_RZ / AVIARY_RX)] }));
  AVIARY_PEAKS.forEach(([px, ph, pz], k) => {
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * TAU + k * 0.4;
      const line = [];
      for (let i = 0; i <= 6; i++) {
        const r = i / 6;
        const x = px + (Math.cos(a) * AVIARY_RX * 0.98 - px) * r;
        const z = pz + (Math.sin(a) * AVIARY_RZ * 0.98 - pz) * r;
        const y = i === 0 ? ph : netHeight(x, z);
        line.push([mm(x), mm(y + 0.002), mm(z)]);
      }
      add(P(bar(line, 0.0013, { sides: 3 }), N.aliDark, 0, 0, 0, FLAT));
    }
    // The tripod that holds the peak up: three aluminium struts from feet on the ring, poking
    // through the top in a little crown.
    const feet = [0.6, 2.6, 4.4].map((a) => [mm(px + Math.cos(a + k) * 0.13), 0.03, mm(Math.max(-0.12, Math.min(0.12, pz + Math.sin(a + k) * 0.1)))]);
    const tip = [px, ph + 0.05, pz];
    for (const f of feet) {
      add(rod(f, tip, 0.0045, N.ali, undefined, 5));
      add(cyl(0.008, 0.01, 0.012, 6, N.aliDark, f[0], 0.03, f[2]));
    }
    add(ball(0.008, N.ali, tip[0], tip[1], tip[2], FLAT));
  });
  // Inside: a rocky bank with a waterfall into a pool, a tree, reeds.
  add(P(G.cyl(0.11, 0.11, 0.004, 14), N.pool, 0.06, 0.004, 0.02, { s: [1, 1, 0.6], noCast: true }));
  add(P(G.dod(0.05), N.rock, 0.17, 0.03, -0.04, { s: [1.2, 0.9, 0.8] }), P(G.dod(0.035), N.rockShade, 0.2, 0.07, -0.05));
  add(box(0.02, 0.06, 0.004, '#bfeaff', 0.145, 0.036, -0.01, { r: [0, -0.4, 0], noCast: true }));
  add(cyl(0.008, 0.012, 0.2, 6, N.woodDark, -0.2, 0, 0.0));
  add(beam([-0.2, 0.14, 0.0], [-0.13, 0.19, 0.02], 0.006, N.woodDark, undefined), beam([-0.2, 0.12, 0.0], [-0.27, 0.17, -0.02], 0.006, N.woodDark, undefined));
  add(P(G.ico(0.06, 0), N.leafDark, -0.2, 0.24, 0.0), P(G.ico(0.045, 0), N.leaf, -0.13, 0.21, 0.02), P(G.ico(0.04, 0), N.leafLight, -0.27, 0.2, -0.02));
  for (let i = 0; i < 5; i++) add(cyl(0.002, 0.003, 0.04 + (i % 2) * 0.015, 3, '#63b765', -0.04 + i * 0.012, 0, 0.07 + (i % 3) * 0.006, FLAT));
  // Pink ibises on the shore: legs, an S of a neck, a long curved bill.
  const ibis = (x, z, ry, k = 1) => {
    const q = group(x, 0, z);
    q.rotation.y = ry;
    q.add(rod([0.004, 0, 0], [0.004, 0.04 * k, 0], 0.0015, '#e2545e'), rod([-0.004, 0, 0], [-0.004, 0.04 * k, 0], 0.0015, '#e2545e'));
    q.add(egg(0.012 * k, 0.012 * k, 0.022 * k, '#ff7f8f', 0, 0.05 * k, 0));
    q.add(P(bar([[0, 0.056 * k, 0.015 * k], [0, 0.07 * k, 0.022 * k], [0, 0.08 * k, 0.018 * k]].map((v) => v.map(mm)), mm(0.0035 * k), { sides: 4 }), '#ff7f8f', 0, 0, 0, FLAT));
    q.add(ball(0.007 * k, '#ff7f8f', 0, 0.084 * k, 0.02 * k, FLAT));
    q.add(P(bar([[0, 0.084 * k, 0.026 * k], [0, 0.078 * k, 0.04 * k], [0, 0.066 * k, 0.046 * k]].map((v) => v.map(mm)), 0.0015, { sides: 3 }), '#3d2b35', 0, 0, 0, FLAT));
    return q;
  };
  add(ibis(0.0, 0.07, 0.4), ibis(0.05, 0.09, -1.2, 0.9), ibis(-0.03, -0.04, 2.6, 1.05));
  // The walkway: in at the west end, a zigzag on stilts through the middle, out at the east.
  const walk = [[-0.5, 0.1, 0.05], [-0.3, 0.1, 0.07], [-0.08, 0.1, -0.06], [0.12, 0.1, 0.06], [0.32, 0.1, -0.05], [0.5, 0.1, -0.04]];
  for (let i = 0; i < walk.length - 1; i++) {
    const seg = [walk[i], walk[i + 1]];
    add(P(ribbon(seg, 0.04, 0.008), N.wood));
    add(P(ribbon(seg.map(([x, y, z]) => [x, y + 0.03, z]), 0.003, 0.004, 0.019), N.aliDark, 0, 0, 0, FLAT));
    add(P(ribbon(seg.map(([x, y, z]) => [x, y + 0.03, z]), 0.003, 0.004, -0.019), N.aliDark, 0, 0, 0, FLAT));
    const [x, , z] = walk[i];
    if (i > 0) add(cyl(0.004, 0.004, 0.092, 5, N.aliDark, x, 0, z));
  }
  // Steps down at either end.
  for (const [x, dir, z] of [[-0.5, -1, walk[0][2]], [0.5, 1, walk[walk.length - 1][2]]]) {
    for (let i = 0; i < 4; i++) add(blk(0.026, 0.1 - i * 0.025, 0.04, N.concreteShade, x + dir * (0.013 + i * 0.026), 0, z));
  }
  // Visitors on the walkway: one points up, one has binoculars.
  const small = (body, head, hat, x, z) => personParts(body, { head, hat, x, y: 0, z }).map((m) => {
    m.position.multiplyScalar(0.6);
    m.position.x += x * 0.4;
    m.position.z += z * 0.4;
    m.position.y += 0.1;
    m.scale.multiplyScalar(0.6);
    return m;
  });
  add(...small('#2f6fd0', SKIN[0], null, -0.2, 0.0), ...small('#ffcb47', SKIN[2], '#d9262c', 0.02, -0.01));
  add(beam([-0.2, 0.15, 0.0], [-0.19, 0.19, 0.01], 0.006, '#2f6fd0', undefined));
  add(box(0.014, 0.008, 0.01, N.black, 0.02, 0.172, 0.012, FLAT));
  // Birds wheeling under the two high peaks.
  const flocks = [[-0.24, 0.38, -0.01, 0.07, 0], [0.12, 0.3, 0.02, 0.06, 1]].map(([x, y, z, r, i]) => {
    const f = flight({ key: `nlAviary${i}`, n: 3, spread: 0.02, body: i ? '#ffffff' : '#ff7f8f', wing: i ? '#e8eef2' : '#ff5f78', size: 0.8 });
    add(f);
    return { f, x, y, z, r, i };
  });
  g.userData.tick = (env) => {
    for (const { f, x, y, z, r, i } of flocks) {
      const a = env.t * (0.8 + i * 0.3) * (i ? -1 : 1);
      f.position.set(x + Math.cos(a) * r, y + Math.sin(env.t * 1.3 + i) * 0.02, z + Math.sin(a) * r * 0.7);
      f.rotation.y = i ? -a : -a + Math.PI;
      f.userData.flap(env.t + i);
    }
  };
  g.userData.tick(STILL);
  return g;
}

// ---------------------------------------------------------------- the giraffes

/** A giraffe facing +z with its neck up, `k` of a grown one (0.34 tall to the horns). */
function giraffeParts(k = 1, x = 0, z = 0, ry = 0, lean = 0.25) {
  const parts = [];
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const put = (m) => {
    const px = m.position.x;
    const pz = m.position.z;
    m.position.set(x + px * c + pz * s, m.position.y, z - px * s + pz * c);
    if (m.quaternion && (m.rotation.x || m.rotation.z)) {
      const turn = new THREE.Quaternion().setFromAxisAngle(UP, ry);
      m.quaternion.premultiply(turn);
    } else {
      m.rotation.y += ry;
    }
    parts.push(m);
  };
  const legs = [[-0.018, -0.03], [0.018, -0.03], [-0.016, 0.03], [0.016, 0.03]];
  for (const [lx, lz] of legs) {
    put(P(G.cyl(mm(0.0045 * k), mm(0.006 * k), mm(0.13 * k), 5), N.giraffe, lx * k, 0.065 * k, lz * k));
    put(P(G.cyl(mm(0.0055 * k), mm(0.0055 * k), mm(0.008 * k), 5), N.giraffeSpot, lx * k, 0.004 * k, lz * k, FLAT));
  }
  put(egg(0.026 * k, 0.03 * k, 0.05 * k, N.giraffe, 0, 0.15 * k, 0));
  // The neck leans forward from the shoulders.
  const nb = [0, 0.165 * k, 0.03 * k];
  const nt = [0, 0.3 * k, mm((0.03 + 0.13 * Math.sin(lean)) * k)];
  put(rod(nb, nt, 0.011 * k, N.giraffe, {}, 6));
  const head = [nt[0], nt[1] + 0.008 * k, nt[2] + 0.01 * k];
  put(egg(0.011 * k, 0.012 * k, 0.022 * k, N.giraffe, head[0], head[1], head[2] + 0.008 * k));
  put(egg(0.008 * k, 0.008 * k, 0.01 * k, '#e8a24a', head[0], head[1] - 0.004 * k, head[2] + 0.026 * k, FLAT));
  for (const sx of [-1, 1]) {
    put(P(G.cyl(mm(0.002 * k), mm(0.002 * k), mm(0.018 * k), 4), N.giraffeSpot, head[0] + sx * 0.005 * k, head[1] + 0.018 * k, head[2] - 0.004 * k, FLAT));
    put(ball(0.003 * k, N.giraffeSpot, head[0] + sx * 0.005 * k, head[1] + 0.028 * k, head[2] - 0.004 * k, FLAT));
    put(P(G.box(mm(0.014 * k), mm(0.004 * k), mm(0.006 * k)), N.giraffe, head[0] + sx * 0.014 * k, head[1] + 0.008 * k, head[2] - 0.006 * k, { r: [0, 0, sx * 0.4], noCast: true }));
  }
  // The mane down the back of the neck, and the tail with its tuft.
  put(rod([0, nb[1] + 0.01 * k, nb[2] - 0.01 * k], [0, nt[1] - 0.004 * k, nt[2] - 0.01 * k], 0.003 * k, N.giraffeSpot));
  put(rod([0, 0.16 * k, -0.048 * k], [0, 0.1 * k, -0.056 * k], 0.0018 * k, N.giraffe));
  put(ball(0.005 * k, N.black, 0, 0.098 * k, -0.056 * k, FLAT));
  // Patches: flat brown tiles over body and neck.
  const spots = [[0.024, 0.16, 0.0], [-0.024, 0.16, 0.012], [0.022, 0.145, -0.03], [-0.022, 0.15, -0.028], [0.02, 0.17, 0.028], [-0.02, 0.135, 0.03]];
  for (const [sx, sy, sz] of spots) put(P(G.box(mm(0.004 * k), mm(0.014 * k), mm(0.016 * k)), N.giraffeSpot, sx * k, sy * k, sz * k, FLAT));
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    put(ball(0.006 * k, N.giraffeSpot, (i % 2 ? 0.008 : -0.008) * k, lerp(nb[1], nt[1], t), lerp(nb[2], nt[2], t), FLAT, 5, 3));
  }
  return parts;
}

/**
 * Decimus Burton's giraffe house: a stock-brick stable with doors tall enough for a giraffe,
 * two of them out to look from the doorways, heads up by the cornice; in the paddock a mother
 * eats from a hay basket on a pole and her calf stands close. A clock in the gable. 0.5 x 0.36.
 */
export function nlGiraffeHouse() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.44;
  const D = 0.15;
  const H = 0.17;
  const z0 = -0.12;
  // The low wings and the tall middle with the three great doors.
  add(blk(W, H, D, N.stock, 0, 0, z0));
  add(...cornice(W, D, H, N.cream, { steps: 2, out: 0.006, h: 0.006, z: z0 }));
  add(P(ridgeRoof(D + 0.02, W + 0.02, 0.06, 0.04), '#6c7890', 0, H + 0.012, z0, { r: [0, RIGHT, 0] }));
  const MW = 0.22;
  const MH = 0.27;
  add(blk(MW, MH, D + 0.02, N.stockShade, 0, 0, z0 + 0.01));
  add(...cornice(MW, D + 0.02, MH, N.cream, { steps: 2, out: 0.007, h: 0.006, z: z0 + 0.01 }));
  add(P(ridgeRoof(D + 0.04, MW + 0.02, 0.07, 0), '#5f6b85', 0, MH + 0.012, z0 + 0.01, { r: [0, RIGHT, 0] }));
  // The front wall of the middle with the doors through it, over a dark inside.
  const doors = [[-0.065, 0, 0.05, 0.19, 1], [0, 0, 0.05, 0.2, 1], [0.065, 0, 0.05, 0.19, 1]];
  const front = z0 + 0.01 + (D + 0.02) / 2;
  add(P(pierced(MW, MH, 0.012, doors), N.stock, 0, 0, front));
  add(box(MW - 0.01, MH - 0.01, 0.004, '#3a2a24', 0, MH / 2, front - 0.003, FLAT));
  // Arches picked out in cream, the doors folded back.
  for (const [dx, , w, h] of doors) {
    add(P(G.tor(mm(w / 2 + 0.004), 0.004, 3, 10, Math.PI), N.cream, dx, h, front + 0.012, FLAT));
    add(box(0.022, h * 0.9, 0.004, '#2f6b46', dx - w / 2 - 0.006, h * 0.45, front + 0.022, { r: [0, -1.1, 0], noCast: true }));
  }
  // Windows in the wings.
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) {
    const x = sx * (0.14 + i * 0.05);
    add(box(0.024, 0.05, 0.004, '#3b4f7c', x, 0.08, z0 + D / 2 + 0.001, FLAT));
    add(P(G.tor(0.012, 0.0025, 3, 8, Math.PI), N.cream, x, 0.105, z0 + D / 2 + 0.003, FLAT));
    add(box(0.03, 0.005, 0.008, N.cream, x, 0.054, z0 + D / 2 + 0.004, FLAT));
  }
  // The clock in the gable, and a little lantern on the ridge.
  add(P(G.cyl(0.02, 0.02, 0.006, 12), N.cream, 0, MH + 0.035, front + 0.004, { r: [RIGHT, 0, 0] }));
  add(P(G.cyl(0.016, 0.016, 0.004, 12), N.white, 0, MH + 0.035, front + 0.007, { r: [RIGHT, 0, 0], noCast: true }));
  add(box(0.002, 0.012, 0.002, N.black, -0.004, MH + 0.039, front + 0.01, { r: [0, 0, 0.6], noCast: true }), box(0.002, 0.01, 0.002, N.black, 0.004, MH + 0.038, front + 0.01, { r: [0, 0, -0.7], noCast: true }));
  add(cyl(0.012, 0.016, 0.03, 4, '#6c7890', 0, MH + 0.07, z0 + 0.01, { r: [0, Math.PI / 4, 0] }), cyl(0.001, 0.001, 0.03, 3, N.iron, 0, MH + 0.1, z0 + 0.01, FLAT));
  // Two giraffes in the doorways, necks out, heads up at the cornice.
  add(...giraffeParts(0.7, -0.065, front - 0.03, 0, 0.6));
  add(...giraffeParts(0.68, 0.065, front - 0.03, 0.2, 0.7));
  // The paddock: sand, a post-and-rail fence, the hay basket on its pole, mother and calf.
  add(P(G.box(W + 0.04, 0.004, 0.2), '#e8cf9a', 0, 0.002, 0.07, FLAT));
  const fz = 0.17;
  for (let i = 0; i <= 10; i++) add(blk(0.006, 0.05, 0.006, N.woodDark, -W / 2 - 0.01 + i * ((W + 0.02) / 10), 0, fz));
  for (const y of [0.02, 0.042]) add(box(W + 0.02, 0.005, 0.004, N.wood, 0, y, fz, FLAT));
  add(cyl(0.005, 0.005, 0.3, 5, N.woodDark, 0.17, 0, 0.06));
  add(P(turned([[0.004, 0], [0.026, 0.01], [0.03, 0.03], [0.028, 0.034], [0.0, 0.034]], 8), N.iron, 0.17, 0.27, 0.06));
  add(P(G.ico(0.024, 0), '#e7c766', 0.17, 0.302, 0.06, { s: [1, 0.6, 1] }));
  add(...giraffeParts(1, 0.12, 0.04, 1.0, 0.4));
  add(...giraffeParts(0.55, -0.1, 0.08, 0.6, 0.15));
  return g;
}

// ---------------------------------------------------------------- the goats' mountain

/**
 * The goats' mountain of the zoo: crags of pale concrete rock built up in ledges, a cave at its
 * foot, a few hardy shrubs, and goats everywhere, one on the very top looking out, one up on its
 * hind legs nibbling a shrub. About 0.4 x 0.4 x 0.36.
 */
export function nlGoatMountain({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 5);
  // The crags: tapered blocks stacked off-centre, each with a ledge on top.
  const crags = [
    [-0.08, 0, 0.0, 0.26, 0.2, 0.09], [0.08, 0, 0.02, 0.22, 0.18, 0.13], [0.0, 0.09, -0.02, 0.2, 0.16, 0.08],
    [-0.06, 0.17, 0.0, 0.12, 0.1, 0.09], [0.05, 0.13, 0.03, 0.1, 0.09, 0.06], [-0.04, 0.26, -0.01, 0.06, 0.06, 0.06],
  ];
  const tops = [];
  crags.forEach(([x, y, z, w, d, h], i) => {
    const c = i % 3 === 0 ? N.rock : i % 3 === 1 ? N.rockShade : '#e4d8c2';
    const ox = mm((Q() - 0.5) * 0.02);
    const oz = mm((Q() - 0.5) * 0.02);
    const ry = (Q() - 0.5) * 0.8;
    const m = P(frustum(w, d, mm(w * 0.7), mm(d * 0.72), h, ox, oz), c, x, y, z);
    m.rotation.y = ry;
    add(m);
    add(P(G.box(mm(w * 0.7), 0.006, mm(d * 0.72)), '#efe6d4', x + ox * Math.cos(ry) + oz * Math.sin(ry), y + h + 0.002, z - ox * Math.sin(ry) + oz * Math.cos(ry), { r: [0, ry, 0], noCast: true }));
    tops.push(y + h + 0.005);
  });
  // Boulders and a cave at the foot, a stair of ledges up the front.
  add(P(G.dod(0.04), N.rockDark, 0.15, 0.02, 0.09), P(G.dod(0.03), N.rockShade, -0.17, 0.02, 0.08), P(G.dod(0.025), N.rock, 0.02, 0.015, 0.13));
  add(P(G.cyl(0.03, 0.03, 0.012, 8, Math.PI), '#3a3138', -0.08, 0.0, 0.1, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 4; i++) add(blk(0.05, 0.008, 0.03, '#efe6d4', 0.12 - i * 0.03, 0.04 + i * 0.03, 0.12 - i * 0.025, FLAT));
  // Shrubs in the cracks.
  for (const [x, y, z, r] of [[0.13, 0.13, 0.02, 0.022], [-0.15, 0.09, -0.04, 0.026], [0.03, 0.25, 0.0, 0.018]]) add(P(G.ico(r, 0), N.leafDark, x, y, z));
  // The goats: white and brown, each with a long face, a beard, ears out sideways, horns swept
  // back and four legs set apart on little dark hooves; a short tail cocked up.
  const goat = (x, y, z, ry, coat, k = 1, rear = false) => {
    const q = group(x, y, z);
    q.rotation.y = ry;
    const dark = coat === N.goatDark;
    const beard = dark ? '#4a3a2c' : '#d6ccbb';
    const horn = '#6b5a48';
    q.add(egg(0.0105 * k, 0.0105 * k, 0.019 * k, coat, 0, 0.033 * k, 0));
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      q.add(cyl(0.0021 * k, 0.0019 * k, 0.026 * k, 4, coat, lx * 0.0068 * k, 0, lz * 0.0125 * k, { r: [0, 0, -lx * 0.1] }));
      q.add(box(0.0042 * k, 0.003 * k, 0.0046 * k, '#3a2e26', lx * 0.0075 * k, 0.0015 * k, lz * 0.0125 * k, FLAT));
    }
    // The neck leaning forward, the long head nose-down, a dark muzzle.
    q.add(box(0.0075 * k, 0.018 * k, 0.008 * k, coat, 0, 0.046 * k, 0.017 * k, { r: [0.55, 0, 0] }));
    q.add(egg(0.0052 * k, 0.0058 * k, 0.0098 * k, coat, 0, 0.056 * k, 0.026 * k, { r: [0.45, 0, 0] }));
    q.add(box(0.0062 * k, 0.005 * k, 0.004 * k, '#5a4a40', 0, 0.0505 * k, 0.0335 * k, { r: [0.45, 0, 0], noCast: true }));
    // The beard under the chin.
    q.add(P(G.cone(mm(0.0026 * k), mm(0.01 * k), 4), beard, 0, 0.044 * k, 0.029 * k, { r: [Math.PI - 0.2, 0, 0], noCast: true }));
    // Ears out to the sides, horns swept back over the neck.
    for (const sx of [-1, 1]) {
      q.add(box(0.0065 * k, 0.0018 * k, 0.003 * k, coat, sx * 0.0068 * k, 0.059 * k, 0.021 * k, { r: [0, 0, sx * 0.35], noCast: true }));
      q.add(P(bar([[sx * 0.0026 * k, 0.061 * k, 0.024 * k], [sx * 0.0036 * k, 0.07 * k, 0.02 * k], [sx * 0.0046 * k, 0.073 * k, 0.012 * k], [sx * 0.0052 * k, 0.069 * k, 0.006 * k]], 0.0013 * k, { sides: 3 }), horn, 0, 0, 0, FLAT));
    }
    q.add(box(0.003 * k, 0.008 * k, 0.003 * k, coat, 0, 0.044 * k, -0.019 * k, { r: [-0.6, 0, 0], noCast: true }));
    if (rear) q.rotation.x = -0.7;
    return q;
  };
  add(goat(-0.04, tops[5], -0.01, 0.6, N.goat, 1.1));
  add(goat(0.05, tops[4], 0.03, 2.2, N.goatDark, 1));
  add(goat(-0.07, tops[3], 0.01, -0.4, N.goat, 0.9));
  add(goat(0.1, tops[1], -0.02, 1.4, '#c9a27a', 0.8));
  add(goat(0.07, 0.048, 0.115, 0.2, N.goat, 0.7, true));
  add(goat(-0.15, tops[0], 0.0, -1.8, N.goatDark, 0.8));
  return g;
}

// ---------------------------------------------------------------- Lord's

export const LORDS_RX = 0.5;
export const LORDS_RZ = 0.34;
/** The two ends of the pitch (the batsman's at the Pavilion end, west), in the ground's coordinates. */
export const CREASE_W = -0.17;
export const CREASE_E = 0.19;
const WHITES = '#fbf8f0';
const PADS = '#f1ede2';
const CAP = '#1f3f7a';

/**
 * A cricketer in whites, `k` of a peg person, facing +z: a cap, pads by `pads`, a bat held down
 * (`bat` 1) or none; `crouch` bends him as a wicketkeeper or a slip, with gloves.
 */
export function cricketerParts({ x = 0, z = 0, ry = 0, k = 0.72, head = SKIN[0], cap = CAP, pads = false, bat = 0, crouch = 0, coat = WHITES, gloves = null, armsUp = false, skipArm = false } = {}) {
  const parts = [];
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const put = (m) => {
    const px = m.position.x;
    const pz = m.position.z;
    m.position.set(x + px * c + pz * s, m.position.y, z - px * s + pz * c);
    m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, ry));
    parts.push(m);
  };
  const drop = crouch * 0.035 * k;
  // Legs: two white trousers (pads over them, buckled), then body, head, cap with its peak.
  for (const sx of [-1, 1]) {
    put(P(G.cyl(mm(0.009 * k), mm(0.008 * k), mm(0.06 * k - drop), 5), pads ? PADS : coat, sx * 0.01 * k, (0.03 * k - drop / 2), 0));
    if (pads) put(P(G.box(mm(0.018 * k), mm(0.04 * k), mm(0.006 * k)), PADS, sx * 0.01 * k, 0.026 * k, 0.008 * k, FLAT));
    put(P(G.box(mm(0.012 * k), mm(0.008 * k), mm(0.02 * k)), N.black, sx * 0.01 * k, 0.004 * k, 0.004 * k, FLAT));
  }
  const body = P(G.cyl(mm(0.019 * k), mm(0.022 * k), mm(0.06 * k), 6), coat, 0, 0.09 * k - drop, crouch * 0.01 * k);
  body.rotation.x = crouch * 0.6;
  put(body);
  put(P(G.sph(mm(0.024 * k), 6, 4), head, 0, 0.138 * k - drop * 1.3, crouch * 0.03 * k));
  if (cap) {
    put(P(G.dome(mm(0.025 * k), 7, 3), cap, 0, 0.142 * k - drop * 1.3, crouch * 0.03 * k, FLAT));
    put(P(G.box(mm(0.03 * k), mm(0.004 * k), mm(0.02 * k)), cap, 0, 0.143 * k - drop * 1.3, (0.024 + crouch * 0.03) * k, FLAT));
  }
  // Arms down at the sides, or forward to the gloves.
  for (const sx of [-1, 1]) {
    if (skipArm && sx > 0) continue;
    const arm = P(G.box(mm(0.009 * k), mm(0.05 * k), mm(0.009 * k)), coat, sx * (armsUp ? 0.03 : 0.025) * k, (armsUp ? 0.15 : 0.095) * k - drop, (0.004 + crouch * 0.02) * k, FLAT);
    arm.rotation.x = -crouch * 1.1;
    arm.rotation.z = sx * (armsUp ? -0.35 : 0.12);
    put(arm);
  }
  if (gloves) {
    for (const sx of [-1, 1]) put(P(G.box(mm(0.014 * k), mm(0.014 * k), mm(0.012 * k)), gloves, sx * 0.014 * k, 0.07 * k - drop, 0.05 * k, FLAT));
  }
  if (bat) {
    put(P(G.box(mm(0.014 * k), mm(0.06 * k), mm(0.006 * k)), '#f2d9a0', 0.03 * k, 0.04 * k, 0.026 * k, { r: [0.15, 0, 0] }));
    put(P(G.cyl(mm(0.003 * k), mm(0.003 * k), mm(0.03 * k), 4), N.black, 0.03 * k, 0.083 * k, 0.03 * k, { noCast: true }));
  }
  return parts;
}

/** Three stumps and their bails, standing at x, z, the wicket across z. */
function stumpsParts(x, z) {
  const p = [];
  for (const dz of [-0.007, 0, 0.007]) p.push(cyl(0.0018, 0.0018, 0.05, 4, '#fff3d6', x, 0, z + dz, FLAT));
  p.push(box(0.003, 0.003, 0.016, '#e0a83a', x, 0.051, z, FLAT));
  return p;
}

/** The pavilion: built front to +z, the field side; turned to face the ground where it stands. */
function pavilionParts() {
  const p = [];
  const brick = '#c8604a';
  const brickShade = '#a94e3a';
  const cream = N.cream;
  const lead = '#7088a6';
  const W = 0.27;
  const D = 0.12;
  const H = 0.17;
  // The terrace in front, white seats in rows.
  p.push(blk(0.38, 0.02, 0.2, cream, 0, 0, 0.0));
  for (let i = 0; i < 3; i++) p.push(blk(0.3, 0.008 + i * 0.008, 0.022, '#fbf6ea', 0, 0.02, 0.07 + 0.022 - i * 0.022));
  // The main block: the Long Room behind tall arched windows, a balcony along each floor.
  p.push(blk(W, H, D, brick, 0, 0.02, -0.03));
  const rows = [[0.012, 0.05, 1], [0.088, 0.045, 1]];
  const holes = [];
  for (const [y, h, kind] of rows) for (let i = 0; i < 7; i++) holes.push([mm(-0.105 + i * 0.035), y, 0.018, h, kind]);
  p.push(P(pierced(W, H, 0.008, holes), brick, 0, 0.02, -0.03 + D / 2));
  p.push(box(W - 0.01, H - 0.01, 0.004, '#2c3550', 0, 0.02 + H / 2, -0.03 + D / 2 - 0.003, FLAT));
  // Cream bands at each floor and a deep cornice.
  for (const y of [0.075, 0.15]) p.push(box(W + 0.006, 0.008, D + 0.006, cream, 0, 0.02 + y, -0.03, FLAT));
  p.push(...cornice(W, D, 0.02 + H, cream, { steps: 2, out: 0.008, h: 0.007, z: -0.03 }));
  // The balconies: white, on slim iron posts, with railings, two floors of them.
  for (const [y, dz] of [[0.075, 0.035], [0.15, 0.03]]) {
    p.push(box(W - 0.02, 0.006, dz, '#fbf6ea', 0, 0.02 + y, -0.03 + D / 2 + dz / 2));
    for (let i = 0; i <= 6; i++) p.push(box(0.003, 0.03, 0.003, N.iron, -0.12 + i * 0.04, 0.02 + y + 0.018, -0.03 + D / 2 + dz - 0.002, FLAT));
    p.push(box(W - 0.02, 0.003, 0.003, N.iron, 0, 0.02 + y + 0.032, -0.03 + D / 2 + dz - 0.002, FLAT));
    for (let i = 0; i < 6; i++) p.push(cyl(0.002, 0.002, y - 0.005, 4, '#fbf6ea', -0.11 + i * 0.044, 0.02, -0.03 + D / 2 + dz - 0.004, FLAT));
  }
  // The roof: a lead mansard with dormers, and a pediment over the middle.
  p.push(P(frustum(W + 0.01, D + 0.01, W - 0.06, D - 0.05, 0.05), lead, 0, 0.02 + H + 0.014, -0.03));
  for (let i = 0; i < 4; i++) {
    const x = -0.075 + i * 0.05;
    p.push(blk(0.02, 0.026, 0.02, cream, x, 0.02 + H + 0.014, -0.03 + D / 2 - 0.016));
    p.push(P(ridgeRoof(0.026, 0.026, 0.012), lead, x, 0.02 + H + 0.04, -0.03 + D / 2 - 0.016));
  }
  const ped = new THREE.Shape();
  ped.moveTo(-0.06, 0);
  ped.lineTo(0.06, 0);
  ped.lineTo(0, 0.045);
  ped.closePath();
  p.push(P(geo('nlPed', () => new THREE.ExtrudeGeometry(ped, { depth: 0.012, bevelEnabled: false })), cream, 0, 0.02 + H + 0.014, -0.03 + D / 2 - 0.006));
  p.push(P(G.cyl(0.012, 0.012, 0.004, 10), '#ffcb47', 0, 0.02 + H + 0.034, -0.03 + D / 2 + 0.007, { r: [RIGHT, 0, 0], noCast: true }));
  // The two towers, with quoins and lead caps swept up to a finial.
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 + 0.03);
    p.push(blk(0.07, 0.25, 0.09, brickShade, x, 0.02, -0.03));
    for (let i = 0; i < 6; i++) for (const qx of [-0.034, 0.034]) p.push(box(0.008, 0.016, 0.092, cream, x + qx, 0.04 + i * 0.04, -0.03, FLAT));
    p.push(box(0.022, 0.05, 0.004, '#2c3550', x, 0.15, -0.03 + 0.046, FLAT));
    p.push(P(G.tor(0.011, 0.003, 3, 8, Math.PI), cream, x, 0.175, -0.03 + 0.048, FLAT));
    p.push(...cornice(0.07, 0.09, 0.27, cream, { steps: 2, out: 0.006, h: 0.006, x, z: -0.03 }));
    p.push(P(squareDome(0.076, 0.096, [[1, 0], [0.92, 0.02], [0.62, 0.045], [0.3, 0.07], [0.12, 0.1], [0, 0.11]]), lead, x, 0.282, -0.03));
    p.push(P(G.cyl(0.002, 0.002, 0.04, 4), N.iron, x, 0.41, -0.03, FLAT), P(G.sph(0.006, 6, 4), gold(), x, 0.395, -0.03, FLAT));
  }
  // The flagpole on the roof, the club's flag of red and gold stripes on it.
  p.push(cyl(0.0025, 0.0025, 0.16, 4, N.white, 0, 0.02 + H + 0.06, -0.05, FLAT));
  return p;
}

/** The media centre: a white pod with a glass eye along its front, high on two legs; front to +z. */
function mediaCentreParts() {
  const p = [];
  for (const sx of [-1, 1]) {
    p.push(cyl(0.024, 0.028, 0.17, 10, '#e8e6e0', sx * 0.09, 0, -0.01));
    p.push(cyl(0.03, 0.03, 0.01, 10, '#cfccc4', sx * 0.09, 0, -0.01));
  }
  // The shell: a flattened lens of white aluminium.
  p.push(egg(0.17, 0.062, 0.078, '#f7f8fa', 0, 0.21, 0, {}, 16, 9));
  p.push(egg(0.172, 0.012, 0.08, '#dfe3e8', 0, 0.2, 0, FLAT, 16, 3));
  // The window: a dark band of glass across the whole front, tilted down at the field.
  const glass = mat('#3d6a8f', { emissive: '#5fb0e8', emissiveIntensity: 0.25 });
  const band = egg(0.158, 0.026, 0.074, glass, 0, 0.214, 0.012, FLAT, 16, 5);
  band.rotation.x = 0.18;
  p.push(band);
  // Journalists at the glass, the tops of their heads just showing.
  for (let i = 0; i < 6; i++) p.push(ball(0.008, SKIN[i % 3], -0.1 + i * 0.04, 0.214, 0.06 - Math.abs(-0.1 + i * 0.04) * 0.08, FLAT));
  // A walkway out to the stands at the back.
  p.push(box(0.04, 0.008, 0.08, '#cfccc4', 0, 0.16, -0.1));
  return p;
}

/**
 * Lord's: the cricket ground. A striped oval with the square in the middle and a match on it, the
 * stands round it in tiers full of people (the Mound Stand under its white tented canopy, the
 * Grand Stand with old Father Time on its roof, taking the bails off), the red-brick pavilion at
 * the west end with its towers, balconies and the striped flag, and opposite it the white media
 * centre like a spaceship on legs. The batsman, the bowler and the ball are the scene's.
 * About 1.42 x 0.44 x 0.9.
 */
export function nlLords() {
  const g = group();
  const add = (...m) => g.add(...m);
  const RX = LORDS_RX;
  const RZ = LORDS_RZ;
  const k = RZ / RX;
  // The outfield, mown in stripes: each stripe a slab cut to the oval.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    const x0 = -RX + (i / stripes) * RX * 2;
    const x1 = -RX + ((i + 1) / stripes) * RX * 2;
    const pts = [];
    const n = 4;
    for (let j = 0; j <= n; j++) {
      const x = lerp(x0, x1, j / n);
      pts.push([mm(x), mm(-RZ * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2)))]);
    }
    for (let j = n; j >= 0; j--) {
      const x = lerp(x0, x1, j / n);
      pts.push([mm(x), mm(RZ * Math.sqrt(Math.max(0, 1 - (x / RX) ** 2)))]);
    }
    add(P(polySlab(pts, 0, 0.01), i % 2 ? '#6fd06a' : '#58c05a', 0, 0, 0, FLAT));
  }
  // The boundary rope, and the square: the pitch, its creases, the stumps at either end.
  const rope = [];
  for (let j = 0; j < 32; j++) {
    const a = (j / 32) * TAU;
    rope.push([mm(Math.cos(a) * (RX - 0.03)), 0.014, mm(Math.sin(a) * (RZ - 0.025))]);
  }
  add(P(bar(rope, 0.003, { sides: 4, closed: true }), N.white, 0, 0, 0, FLAT));
  add(box(0.5, 0.004, 0.16, '#7ad870', 0.01, 0.011, 0, FLAT));
  add(box(0.42, 0.006, 0.05, '#ead9a2', 0.01, 0.012, 0, FLAT));
  for (const cx of [CREASE_W, CREASE_E]) {
    add(box(0.003, 0.007, 0.05, N.white, cx + Math.sign(cx) * -0.02, 0.0125, 0, FLAT));
    add(box(0.003, 0.007, 0.05, N.white, cx, 0.0125, 0, FLAT));
    add(...stumpsParts(cx, 0).map((m) => { m.position.y += 0.015; return m; }));
  }
  // The stands: tiers turned round the oval, broken where the pavilion stands.
  const rows = [
    // [from angle, arc, tiers, seat colour, roof]  (lathe angles: 0 south, PI/2 east, PI north)
    [-1.0, 1.8, 2, '#fbf6ea', 'tents'],
    [0.9, 1.4, 3, '#e8e2d2', null],
    [2.4, 1.7, 3, '#f4efe2', 'roof'],
  ];
  const crowd = ['#d9262c', '#2f6fd0', '#ffcb47', '#fffaf0', '#2fb85a', '#ff8fb0', '#1f3f7a', '#f08a3c'];
  let n = 0;
  for (const [a0, arc, tiers, seat, top] of rows) {
    for (let t = 0; t < tiers; t++) {
      const r0 = RX + 0.006 + t * 0.03;
      const r1 = r0 + 0.03;
      const h = 0.022 + t * 0.022;
      add(P(turned([[r1, h], [r0, h], [r0, 0]], 16, arc, a0), seat, 0, 0, 0, { s: [1, 1, mm(k)] }));
      add(P(turned([[r0 + 0.004, h + 0.004], [r0, h + 0.004], [r0, h]], 16, arc, a0), '#1f6b4a', 0, 0, 0, { s: [1, 1, mm(k)], noCast: true }));
      // The crowd along the tier.
      const count = Math.round(arc * (11 + t * 2));
      for (let j = 0; j < count; j++) {
        const a = a0 + ((j + 0.5) / count) * arc;
        const r = (r0 + r1) / 2 + 0.004;
        if (dice(n * 3.1 + 0.7) < 0.12) { n += 1; continue; }
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r * k;
        const m = box(0.013, 0.016, 0.011, crowd[n % crowd.length], x, h + 0.008, z, FLAT);
        m.rotation.y = a;
        add(m);
        n += 1;
      }
    }
    const rb = RX + 0.006 + tiers * 0.03;
    const hb = 0.022 + (tiers - 1) * 0.022;
    // A back wall to each stand.
    const back = top === 'tents' ? 0.006 : 0.03;
    add(P(turned([[rb + 0.008, 0], [rb + 0.008, hb + back], [rb, hb + back], [rb, 0]], 16, arc, a0), seat === '#fbf6ea' ? '#e3cfa9' : '#d8cbb0', 0, 0, 0, { s: [1, 1, mm(k)] }));
    if (top === 'roof') {
      // The Grand Stand's roof on slim columns, and Father Time on his mast above it.
      add(P(turned([[RX + 0.02, hb + 0.07], [rb + 0.012, hb + 0.07], [rb + 0.012, hb + 0.078], [RX + 0.02, hb + 0.078], [RX + 0.02, hb + 0.07]], 20, arc, a0), '#f4f6f8', 0, 0, 0, { s: [1, 1, mm(k)] }));
      for (let j = 0; j <= 6; j++) {
        const a = a0 + (j / 6) * arc;
        add(cyl(0.0025, 0.0025, 0.05, 4, N.white, Math.sin(a) * (RX + 0.03), hb + 0.022, Math.cos(a) * (RX + 0.03) * k, FLAT));
      }
      const fa = a0 + arc * 0.5;
      const fx = Math.sin(fa) * (rb - 0.01);
      const fz = Math.cos(fa) * (rb - 0.01) * k;
      const fy = hb + 0.078;
      add(cyl(0.002, 0.002, 0.07, 4, N.iron, fx, fy, fz, FLAT));
      add(box(0.06, 0.003, 0.004, N.iron, fx, fy + 0.07, fz, FLAT));
      // Old Father Time: bent, scythe over his shoulder, reaching for the bails of a wicket.
      add(box(0.006, 0.02, 0.006, N.iron, fx - 0.012, fy + 0.083, fz, { r: [0, 0, -0.4], noCast: true }));
      add(ball(0.0045, N.iron, fx - 0.008, fy + 0.096, fz, FLAT));
      add(P(bar([[fx - 0.02, fy + 0.074, fz], [fx - 0.018, fy + 0.11, fz], [fx - 0.004, fy + 0.118, fz]], 0.0012, { sides: 3 }), N.iron, 0, 0, 0, FLAT));
      add(box(0.002, 0.014, 0.004, N.iron, fx + 0.012, fy + 0.079, fz, FLAT), box(0.002, 0.014, 0.004, N.iron, fx + 0.016, fy + 0.079, fz, FLAT));
    }
    if (top === 'tents') {
      // The Mound Stand's canopy: a row of white tents on masts.
      for (let j = 0; j < 6; j++) {
        const a = a0 + ((j + 0.5) / 6) * arc;
        const r = RX + 0.04;
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r * k;
        add(P(G.cone(0.05, 0.05, 6), '#fffdf6', x, hb + 0.075, z, { s: [1, 1, 0.8] }));
        add(cyl(0.002, 0.002, 0.06, 3, N.iron, x, hb + 0.06, z, FLAT));
        add(P(G.sph(0.004, 4, 3), '#d9262c', x, hb + 0.12, z, FLAT));
      }
    }
  }
  // The pavilion at the west end, facing the field; the media centre opposite.
  const pav = group(-RX - 0.06, 0, 0);
  pav.rotation.y = RIGHT;
  pav.add(...pavilionParts());
  add(pav);
  const flag = live(group(-RX - 0.11, 0.405, 0));
  flag.rotation.y = RIGHT;
  for (let i = 0; i < 4; i++) flag.add(box(0.05, 0.008, 0.002, i % 2 ? '#ffcb47' : '#d9262c', 0.026, -0.006 - i * 0.008, 0, FLAT));
  add(flag);
  const media = group(RX + 0.12, 0, -0.02);
  media.rotation.y = -RIGHT;
  media.add(...mediaCentreParts());
  add(media);
  // The fielders and the umpire on the field (the batsman, the bowler and one fielder are the
  // scene's): a keeper and two slips crouched behind the batsman's wicket, the non-striker, the
  // umpire in his white coat and hat, fielders at point, cover, mid-on and fine leg.
  add(...cricketerParts({ x: CREASE_W - 0.06, z: 0, ry: RIGHT, crouch: 1, pads: true, gloves: '#ffcb47' }));
  add(...cricketerParts({ x: CREASE_W - 0.08, z: -0.055, ry: RIGHT + 0.3, crouch: 0.8 }));
  add(...cricketerParts({ x: CREASE_W - 0.075, z: -0.1, ry: RIGHT + 0.5, crouch: 0.8, cap: '#7a2333' }));
  add(...cricketerParts({ x: CREASE_E + 0.03, z: -0.05, ry: -RIGHT, pads: true, bat: 1, cap: null, head: SKIN[2] }));
  add(...cricketerParts({ x: CREASE_E + 0.08, z: -0.022, ry: -RIGHT, coat: '#f7f3e8', cap: '#fbf8f0', head: SKIN[1] }));
  add(...cricketerParts({ x: -0.1, z: 0.2, ry: Math.PI + 0.4 }));
  add(...cricketerParts({ x: 0.22, z: 0.22, ry: Math.PI - 0.3, head: SKIN[1] }));
  add(...cricketerParts({ x: -0.36, z: 0.14, ry: 2.0, cap: '#7a2333' }));
  // The heavy roller parked on the edge of the field, and a groundsman's barrow.
  add(cyl(0.016, 0.016, 0.04, 10, '#2f6b46', 0.36, 0.0, 0.2, { r: [RIGHT, 0, 0] }), box(0.03, 0.02, 0.03, '#2f6b46', 0.36, 0.03, 0.18), box(0.004, 0.03, 0.004, N.iron, 0.36, 0.05, 0.2, FLAT));
  g.userData.tick = (env) => {
    flag.rotation.x = Math.sin(env.t * 2.1) * 0.06;
    flag.rotation.z = Math.sin(env.t * 3.3) * 0.05;
  };
  return g;
}

// ---------------------------------------------------------------- Camden: the lock and the bridge

/** The game's water, for the lock's own water that rises in the scene. */
const lockWater = () => mat('#2fb4ee', { emissive: '#2fb4ee', emissiveIntensity: 0.28 });
/** The lock's two chambers across the canal (lock coordinates: z of their middles, half width). */
export const LOCK_CHAMBERS = [-0.056, 0.056];
export const LOCK_HALF = 0.036;
export const LOCK_LEN = 0.42;

/**
 * Camden Lock: the twin chambers of a canal lock built across the canal (its middle on the
 * origin, the canal along X, 0.24 wide), stone copings painted white at the edges, black-and-white
 * balance beams on the gates at both ends, paddle gear with a windlass left on it, the lock
 * keeper's little brick cottage on the north side with a chimney and a bay, and bollards with
 * a rope round one. Fits the canal exactly: its walls fill the water beside the chambers.
 */
export function nlCamdenLock() {
  const g = group();
  const add = (...m) => g.add(...m);
  const LEN = LOCK_LEN;
  const stone = '#e9dcc0';
  const brick = '#b8603e';
  const deep = -0.1;
  // The walls: north and south banks' walls, and the island between the chambers.
  const [cn, cs] = LOCK_CHAMBERS;
  const H = LOCK_HALF;
  const walls = [[-0.12, cn - H], [cn + H, cs - H], [cs + H, 0.12]];
  for (const [z0, z1] of walls) {
    const w = z1 - z0;
    add(blk(LEN, -deep, w, brick, 0, deep, (z0 + z1) / 2));
    add(blk(LEN + 0.004, 0.008, w + 0.004, stone, 0, -0.004, (z0 + z1) / 2));
    // White-painted edges along the chamber sides.
    if (z1 < 0.12) add(box(LEN, 0.002, 0.008, N.white, 0, 0.005, z1 - 0.004, FLAT));
    if (z0 > -0.12) add(box(LEN, 0.002, 0.008, N.white, 0, 0.005, z0 + 0.004, FLAT));
  }
  // Inside each chamber the wet brick shows dark down to the water.
  for (const cz of LOCK_CHAMBERS) {
    for (const s of [-1, 1]) add(box(LEN - 0.01, 0.06, 0.002, '#6a3a2a', 0, -0.05, cz + s * (H - 0.001), FLAT));
  }
  // The gates: a pair of leaves at each end of each chamber, closed in a shallow V, with their
  // balance beams swung out over the copings.
  for (const end of [-1, 1]) {
    const x = end * (LEN / 2 - 0.012);
    for (const cz of LOCK_CHAMBERS) {
      for (const s of [-1, 1]) {
        const leaf = box(0.01, 0.09, H + 0.004, '#3a2f2a', x - end * 0.006 + end * 0.0, -0.035, cz + s * H / 2, { r: [0, s * end * 0.25, 0] });
        add(leaf);
        add(box(0.012, 0.006, H + 0.006, '#ffffff', x - end * 0.006, 0.012, cz + s * H / 2, { r: [0, s * end * 0.25, 0], noCast: true }));
        // The balance beam: from the gate's heel out over the bank, black with a white end.
        const bz = cz + s * (H + 0.006);
        const bx = x + end * 0.06;
        add(beam([x, 0.022, bz], [bx, 0.022, bz + s * 0.03], 0.012, N.black, undefined));
        add(box(0.016, 0.0125, 0.0125, N.white, bx, 0.022, bz + s * 0.03, { r: [0, Math.atan2(end * 0.06, s * 0.03), 0], noCast: true }));
        add(blk(0.01, 0.01, 0.01, stone, x + end * 0.004, 0, bz, FLAT));
        // Brick steps for the feet of whoever pushes the beam.
        for (let i = 0; i < 3; i++) add(box(0.006, 0.002, 0.018, N.white, bx - end * 0.01 - end * i * 0.012, 0.002, bz + s * 0.045, FLAT));
      }
    }
    // Paddle gear: a black post with its rack and a windlass left on one.
    for (const cz of [-0.12 + 0.012, 0.12 - 0.012, 0]) {
      add(cyl(0.006, 0.007, 0.03, 6, N.black, x - end * 0.04, 0, cz));
      add(box(0.004, 0.02, 0.004, '#c9a24a', x - end * 0.04 + 0.006, 0.03, cz, FLAT));
    }
  }
  add(beam([0.2 - 0.04, 0.03, 0], [0.2 - 0.04 + 0.02, 0.03, 0.01], 0.004, '#e0a83a', undefined));
  // Bollards along the copings, a rope round one.
  for (const [x, z] of [[-0.12, -0.105], [0.0, -0.105], [0.12, -0.105], [-0.08, 0.105], [0.08, 0.105], [-0.15, 0], [0.15, 0]]) {
    add(P(turned([[0, 0], [0.008, 0], [0.007, 0.012], [0.009, 0.016], [0.006, 0.018], [0, 0.018]], 8), N.black, x, 0, z));
  }
  add(P(G.tor(0.009, 0.002, 3, 8), N.rope, 0.0, 0.01, -0.105, { r: [RIGHT, 0, 0], noCast: true }));
  // The lock keeper's cottage on the north bank, by the upper gates.
  const cx = -0.13;
  const cz = -0.2;
  add(blk(0.12, 0.09, 0.08, '#c76b47', cx, 0, cz));
  add(P(ridgeRoof(0.1, 0.13, 0.05, 0.02), '#5f6b85', cx, 0.09, cz, { r: [0, RIGHT, 0] }));
  add(...cornice(0.12, 0.08, 0.088, N.cream, { steps: 1, out: 0.004, h: 0.005, x: cx, z: cz }));
  add(blk(0.016, 0.05, 0.016, '#a95a3c', cx + 0.04, 0.1, cz - 0.01), cyl(0.004, 0.004, 0.012, 5, '#e0865a', cx + 0.036, 0.15, cz - 0.01), cyl(0.004, 0.004, 0.012, 5, '#e0865a', cx + 0.044, 0.15, cz - 0.01));
  // A bay window to the lock and a green door.
  add(P(G.cyl(0.026, 0.026, 0.05, 3, Math.PI), '#f4efe2', cx - 0.02, 0.045, cz + 0.04, { r: [0, -RIGHT, 0] }));
  add(P(G.cyl(0.022, 0.022, 0.034, 3, Math.PI), '#3b4f7c', cx - 0.02, 0.045, cz + 0.042, { r: [0, -RIGHT, 0], noCast: true }));
  add(box(0.024, 0.05, 0.004, '#1f6b4a', cx + 0.03, 0.025, cz + 0.041, FLAT), ball(0.002, N.brass, cx + 0.038, 0.026, cz + 0.044, FLAT));
  add(cyl(0.01, 0.008, 0.012, 7, '#e0865a', cx + 0.055, 0, cz + 0.05), ball(0.013, '#ff4f6a', cx + 0.055, 0.018, cz + 0.05, FLAT));
  // A lifebelt on its post by the gates.
  add(cyl(0.002, 0.002, 0.05, 4, N.iron, 0.19, 0, -0.13), P(G.tor(0.011, 0.0035, 5, 10), N.red, 0.19, 0.04, -0.126, FLAT));
  return g;
}

/**
 * The hump bridge that carries Camden High Street over the canal: a brick arch, the roadway
 * humped over it, cast-iron parapets painted green with cream lattice, lamps at the corners. Runs
 * along Z (the road's way), 0.2 wide between its parapets, spanning bank to bank; its roadway
 * meets the street at either end at ground level.
 */
export function nlCamdenBridge({ span: L = 0.44 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.22;
  const hump = 0.032;
  const yAt = (z) => hump * Math.cos((z / (L / 2)) * RIGHT) ** 2;
  // The deck: a humped slab from bank to bank.
  const n = 10;
  const road = [];
  for (let i = 0; i <= n; i++) {
    const z = -L / 2 + (i / n) * L;
    road.push([0, mm(yAt(z) + 0.004), mm(z)]);
  }
  add(P(ribbon(road, W, 0.012), '#b9b1c9'));
  add(P(ribbon(road.map(([x, y, z]) => [x, mm(y + 0.002), z]), 0.008, 0.002), N.white, 0, 0, 0, FLAT));
  // The arch below, brick, with stone voussoirs at its face.
  for (const s of [-1, 1]) {
    const face = P(archWall(0.36, -0.1, 0.02, 0.02, [[0, 0.1, -0.03]]), '#b05a3a', s * (W / 2 - 0.01), 0, 0, { r: [0, RIGHT, 0] });
    add(face);
    add(P(G.tor(0.105, 0.007, 3, 12, Math.PI), '#e9dcc0', s * (W / 2 + 0.001), -0.03, 0, { r: [0, RIGHT, 0], noCast: true }));
  }
  add(box(W - 0.03, 0.012, 0.36, '#9a4a30', 0, 0.012, 0));
  // Parapets: green iron with cream lattice, following the hump.
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.004);
    add(P(ribbon(road.map(([, y, z]) => [x, mm(y + 0.05), z]), 0.008, 0.008), '#1f6b4a'));
    add(P(ribbon(road.map(([, y, z]) => [x, mm(y + 0.008), z]), 0.008, 0.008), '#1f6b4a'));
    for (let i = 0; i < n; i++) {
      const [, y0, z0] = road[i];
      const [, y1, z1] = road[i + 1];
      add(beam([x, y0 + 0.008, z0], [x, y1 + 0.042, z1], 0.003, '#f2e6c8', undefined));
      add(beam([x, y0 + 0.042, z0], [x, y1 + 0.008, z1], 0.003, '#f2e6c8', undefined));
      add(box(0.006, 0.04, 0.006, '#1f6b4a', x, y0 + 0.026, z0, FLAT));
    }
    // Lamps on the end posts.
    for (const e of [-1, 1]) {
      const z = e * (L / 2 - 0.01);
      add(blk(0.018, 0.07, 0.018, '#1f6b4a', x, 0, z));
      add(cyl(0.003, 0.003, 0.05, 4, N.iron, x, 0.07, z, FLAT));
      add(P(G.sph(0.012, 7, 5), lit(), x, 0.128, z, FLAT));
      add(cyl(0.008, 0.014, 0.006, 6, N.iron, x, 0.14, z, FLAT));
    }
  }
  return g;
}

// ---------------------------------------------------------------- Camden: the shops

const SHOP_PAINT = ['#2b2840', '#7a3fa0', '#ff5fa8', '#ffcb47', '#2fb8a8', '#e8462e', '#3a6fd8', '#8fd14f'];
const THINGS = ['boot', 'dragon', 'plane', 'jeans', 'shades', 'guitar'];
/** How high each giant thing is hung, from the top of its shop's wall, and how big it is drawn. */
const GIANT_AT = { boot: -0.1, dragon: -0.07, plane: -0.1, jeans: -0.17, shades: -0.06, guitar: -0.17 };
const GIANT_K = 1.3;

/** The giant thing on a shopfront, built facing +z on the wall's face (z = 0), its foot at y = 0. */
function giantParts(thing, paint) {
  const p = [];
  if (thing === 'boot') {
    // A great black boot with yellow stitching, laces up its front and a cushioned sole.
    p.push(blk(0.12, 0.014, 0.05, '#f2d9a0', 0.0, 0, 0.03));
    p.push(P(frustum(0.1, 0.044, 0.09, 0.04, 0.04, -0.005, 0), N.black, 0.0, 0.014, 0.03));
    p.push(egg(0.035, 0.026, 0.025, N.black, 0.045, 0.024, 0.03));
    p.push(P(frustum(0.05, 0.04, 0.046, 0.036, 0.1, 0, 0), N.black, -0.025, 0.05, 0.03));
    p.push(box(0.052, 0.006, 0.042, '#2b2840', -0.025, 0.152, 0.03, FLAT));
    p.push(box(0.124, 0.003, 0.052, '#ffcb47', 0.0, 0.0145, 0.03, FLAT));
    for (let i = 0; i < 6; i++) p.push(box(0.003, 0.003, 0.03, N.white, -0.0 + i * 0.0, 0.06 + i * 0.014, 0.055, { r: [0, 0, i % 2 ? 0.5 : -0.5], noCast: true }));
    p.push(box(0.01, 0.024, 0.004, '#ffcb47', -0.05, 0.13, 0.03, FLAT));
  } else if (thing === 'dragon') {
    // A green dragon writhing along the front: a chain of humps, a horned head, a red frill.
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const k = i / 12;
      pts.push([mm(-0.1 + k * 0.2), mm(0.05 + Math.sin(k * TAU * 1.2) * 0.035), mm(0.03 + Math.cos(k * TAU * 1.2) * 0.015)]);
    }
    p.push(P(bar(pts, 0.014, { sides: 6, seg: 36 }), '#3fae4f'));
    for (let i = 1; i < 12; i += 2) {
      const [x, y, z] = pts[i];
      p.push(P(G.cone(0.008, 0.02, 4), '#e8462e', x, y + 0.016, z, FLAT));
    }
    const [hx, hy, hz] = pts[12];
    p.push(egg(0.028, 0.02, 0.02, '#3fae4f', hx + 0.02, hy + 0.01, hz + 0.01));
    p.push(box(0.024, 0.008, 0.016, '#ffcb47', hx + 0.044, hy + 0.002, hz + 0.01, FLAT));
    p.push(P(G.cone(0.005, 0.03, 4), '#ffcb47', hx + 0.01, hy + 0.035, hz + 0.0, { r: [0, 0, 0.6], noCast: true }));
    p.push(P(G.cone(0.005, 0.03, 4), '#ffcb47', hx + 0.01, hy + 0.035, hz + 0.02, { r: [0, 0, 0.6], noCast: true }));
    p.push(ball(0.005, '#ffcb47', hx + 0.034, hy + 0.02, hz + 0.026, FLAT));
    p.push(P(G.cone(0.01, 0.03, 4), '#3fae4f', -0.114, 0.05, 0.03, { r: [0, 0, RIGHT], noCast: true }));
    for (const s of [-1, 1]) p.push(P(G.cone(0.006, 0.016, 3), '#ffcb47', -0.04 + s * 0.05, 0.02, 0.05, FLAT));
  } else if (thing === 'plane') {
    // The tail and one wing of an aeroplane as if it had flown into the wall.
    p.push(P(G.cyl(0.03, 0.022, 0.14, 8), '#f4f6f8', 0.0, 0.07, 0.07, { r: [RIGHT, 0, 0] }));
    p.push(P(G.cone(0.022, 0.05, 8), '#f4f6f8', 0.0, 0.07, 0.165, { r: [RIGHT, 0, 0] }));
    const fin = new THREE.Shape();
    fin.moveTo(0, 0);
    fin.lineTo(0.06, 0);
    fin.lineTo(0.06, 0.08);
    fin.lineTo(0.035, 0.08);
    fin.closePath();
    p.push(P(geo('nlFin', () => new THREE.ExtrudeGeometry(fin, { depth: 0.006, bevelEnabled: false })), paint === '#e8462e' ? '#3a6fd8' : '#e8462e', -0.003, 0.09, 0.13, { r: [0, -RIGHT, 0] }));
    for (const s of [-1, 1]) p.push(box(0.09, 0.005, 0.03, '#e8ebef', s * 0.06, 0.07, 0.15, { r: [0, s * 0.25, 0] }));
    p.push(box(0.026, 0.006, 0.006, '#3b5a7a', 0.0, 0.098, 0.1, FLAT));
    // Bricks knocked out round where it went in.
    for (let i = 0; i < 5; i++) p.push(box(0.016, 0.008, 0.01, '#c76b47', Math.cos(i * 1.3) * 0.045, 0.07 + Math.sin(i * 1.3) * 0.04, 0.006, { r: [0, 0, i], noCast: true }));
  } else if (thing === 'jeans') {
    // A giant pair of jeans hung out as if to dry, with a red belt.
    p.push(blk(0.09, 0.03, 0.012, '#3a5ea8', 0, 0.12, 0.012));
    for (const s of [-1, 1]) p.push(P(frustum(0.04, 0.012, 0.034, 0.012, 0.12, s * 0.004, 0), '#3a5ea8', s * 0.023, 0.0, 0.012, { r: [Math.PI, 0, 0] }));
    p.push(box(0.092, 0.008, 0.014, '#d9262c', 0, 0.148, 0.012, FLAT), box(0.012, 0.01, 0.016, '#ffcb47', 0, 0.148, 0.013, FLAT));
    for (const s of [-1, 1]) p.push(box(0.03, 0.004, 0.014, '#9fb8e8', s * 0.025, 0.004 - 0.12 + 0.12, 0.012, FLAT));
  } else if (thing === 'shades') {
    // Giant round sunglasses, mirrored lenses.
    const lens = mat('#ff8fd0', { emissive: '#ff5fa8', emissiveIntensity: 0.25 });
    for (const s of [-1, 1]) {
      p.push(P(G.cyl(0.034, 0.034, 0.008, 12), lens, s * 0.04, 0.05, 0.016, { r: [RIGHT, 0, 0] }));
      p.push(P(G.tor(0.035, 0.005, 4, 14), N.black, s * 0.04, 0.05, 0.02, FLAT));
      p.push(box(0.03, 0.006, 0.006, N.black, s * 0.08, 0.06, 0.006, { r: [0, s * 0.6, 0], noCast: true }));
    }
    p.push(P(G.tor(0.012, 0.004, 3, 8, Math.PI), N.black, 0, 0.056, 0.02, FLAT));
  } else {
    // A giant electric guitar, its neck up the wall.
    p.push(egg(0.045, 0.04, 0.012, paint === '#e8462e' ? '#ffcb47' : '#e8462e', 0, 0.04, 0.014));
    p.push(egg(0.034, 0.03, 0.012, paint === '#e8462e' ? '#ffcb47' : '#e8462e', 0.01, 0.085, 0.014));
    p.push(box(0.012, 0.13, 0.008, '#8a5432', 0.012, 0.16, 0.014, FLAT), box(0.02, 0.03, 0.008, N.black, 0.012, 0.235, 0.014, FLAT));
    p.push(box(0.03, 0.04, 0.004, N.white, 0.0, 0.05, 0.026, FLAT));
    for (let i = 0; i < 3; i++) p.push(ball(0.004, N.black, 0.026, 0.03 + i * 0.012, 0.024, FLAT));
  }
  return p;
}

/** One Camden shop, front to +z, `w` wide: painted brick, a shopfront under an awning, racks
 * of clothes on the pavement, and a giant thing over the shop. */
function camdenShop(Q, x, w, h, thing, paint, withGiant = true) {
  const p = [];
  const D = 0.16;
  const trim = pick(Q, ['#ffcb47', '#ffffff', '#ff5fa8', '#2fb8a8', '#8fd14f']);
  p.push(blk(w, h, D, paint, x, 0, -D / 2));
  // Upper windows: two storeys of sashes, picked out in the trim colour.
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const wx = x + (c - 0.5) * w * 0.44;
    const wy = 0.18 + r * 0.075;
    if (wy + 0.05 > h) continue;
    p.push(box(0.03, 0.046, 0.004, '#2c3550', wx, wy + 0.023, 0.001, FLAT));
    p.push(box(0.036, 0.006, 0.008, trim, wx, wy - 0.002, 0.003, FLAT));
    p.push(box(0.03, 0.003, 0.005, trim, wx, wy + 0.024, 0.002, FLAT));
  }
  // The shopfront: glass, a fascia board in the trim colour (no letters), a striped awning.
  p.push(box(w - 0.02, 0.07, 0.004, '#9fd8ec', x, 0.04, 0.002, FLAT));
  p.push(box(w - 0.008, 0.024, 0.01, trim, x, 0.088, 0.004));
  const awn = pick(Q, ['#d9262c', '#2f6fd0', '#2b2840', '#ffcb47']);
  for (let i = 0; i < 4; i++) {
    p.push(box((w - 0.01) / 4, 0.004, 0.05, i % 2 ? '#ffffff' : awn, x - (w - 0.01) / 2 + ((i + 0.5) * (w - 0.01)) / 4, 0.072, 0.03, { r: [0.4, 0, 0] }));
  }
  // A rack of clothes on the pavement, and stuff on hangers by the door.
  p.push(box(w * 0.6, 0.003, 0.003, N.iron, x, 0.06, 0.07, FLAT));
  for (const s of [-1, 1]) p.push(cyl(0.002, 0.002, 0.06, 3, N.iron, x + s * w * 0.3, 0, 0.07, FLAT));
  for (let i = 0; i < 5; i++) {
    const c = pick(Q, ['#d9262c', '#26252e', '#ff5fa8', '#ffcb47', '#3a5ea8', '#8fd14f', '#ffffff']);
    p.push(box(0.012, 0.03, 0.01, c, x - w * 0.25 + i * w * 0.125, 0.043, 0.07, FLAT));
  }
  // The giant thing, over the shopfront.
  if (withGiant) for (const m of giantParts(thing, paint)) {
    m.position.multiplyScalar(GIANT_K);
    m.scale.multiplyScalar(GIANT_K);
    m.position.x += x;
    m.position.y += h + GIANT_AT[thing];
    p.push(m);
  }
  // A roofline: a parapet with a coping round a dark roof, a chimney stack with pots, a
  // skylight; at the back, windows and a fire escape down the yellow brick.
  p.push(box(w + 0.004, 0.008, 0.012, trim, x, h + 0.004, -0.004, FLAT));
  p.push(box(w - 0.008, 0.004, D - 0.014, '#4f4a5a', x, h + 0.002, -D / 2 - 0.004, FLAT));
  p.push(blk(0.024, 0.04, 0.02, '#a9583a', x + w * 0.3, h, -D * 0.72));
  for (let i = 0; i < 2; i++) p.push(cyl(0.004, 0.005, 0.012, 5, '#e0865a', x + w * 0.3 - 0.006 + i * 0.012, h + 0.04, -D * 0.72));
  p.push(P(ridgeRoof(0.03, 0.04, 0.012), '#bfe6f2', x - w * 0.2, h + 0.004, -D * 0.5, FLAT));
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const bx = x + (c - 0.5) * w * 0.44;
    const by = 0.05 + r * 0.09;
    p.push(box(0.026, 0.04, 0.004, '#2c3550', bx, by + 0.02, -D - 0.001, FLAT));
    p.push(box(0.032, 0.005, 0.006, '#e9dcc0', bx, by - 0.002, -D - 0.002, FLAT));
  }
  p.push(box(0.004, h - 0.04, 0.004, N.iron, x + w * 0.42, (h - 0.04) / 2 + 0.02, -D - 0.012, FLAT));
  for (let i = 0; i < 2; i++) p.push(box(0.05, 0.003, 0.02, N.iron, x + w * 0.3, 0.1 + i * 0.09, -D - 0.01, FLAT));
  return p;
}

/**
 * A row of Camden High Street shops, fronts to +z, along X: each house a different blaze of
 * paint, a fascia and awning, racks of clothes on the pavement, and over each shopfront a giant
 * thing: a boot, a dragon, the tail of an aeroplane, jeans, sunglasses, a guitar (`things`, in
 * order, or dealt by seed). With `tap` the boot taps its toe in time with the band in the lock
 * scene. About 0.18 a shop.
 */
export function nlCamdenRow({ length = 0.6, things = null, seed = 1, tap = false } = {}) {
  const g = group();
  const Q = rng(seed * 13 + 1);
  const list = Array.isArray(things) && things.length ? things : [pick(Q, THINGS), pick(Q, THINGS), pick(Q, THINGS)];
  const n = list.length;
  const w = length / n;
  let paints = SHOP_PAINT.slice();
  let boot = null;
  list.forEach((thing, i) => {
    const paint = paints.splice(Math.floor(Q() * paints.length), 1)[0];
    if (!paints.length) paints = SHOP_PAINT.slice();
    const x = -length / 2 + (i + 0.5) * w;
    const h = 0.22 + Q() * 0.07;
    const tapping = thing === 'boot' && tap;
    g.add(...camdenShop(Q, x, mm(w - 0.004), mm(h), thing, paint, !tapping));
    if (tapping) {
      // The boot is a figure of its own, turning on its heel, so that it can tap.
      const at = live(group(x - 0.05 * GIANT_K, mm(h) + GIANT_AT.boot, 0));
      at.add(fuse('nlBoot', () => giantParts('boot', paint).map((m) => {
        m.position.x += 0.05;
        m.position.multiplyScalar(GIANT_K);
        m.scale.multiplyScalar(GIANT_K);
        return m;
      })));
      g.add(at);
      boot = at;
    }
  });
  if (boot) {
    g.userData.tick = (env) => {
      const s = sinceOf(env);
      const on = s < 0 ? 0 : smooth((s - 3.5) / 0.5);
      boot.rotation.z = on * Math.max(0, Math.sin(env.t * TAU * 2)) * 0.22;
    };
  }
  return g;
}

// ---------------------------------------------------------------- Camden: the market and its people

/**
 * The market hall on the lock: a long yellow-brick warehouse of two storeys, arched windows in
 * rows, a loading door up top with its little crane, a slate roof with a lantern along the
 * ridge, and in front a row of stalls under striped canopies. Front to +z. 0.64 x 0.3 x 0.3.
 */
export function nlMarketHall({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 31);
  const W = 0.62;
  const D = 0.16;
  const H = 0.2;
  const z0 = -0.06;
  add(blk(W, H, D, N.stock, 0, 0, z0));
  const holes = openings(W, 9, 2, { y: 0.03, pitch: 0.09, wide: 0.036, tall: 0.04, kinds: [1, 1], margin: 0.03 });
  add(P(pierced(W, H, 0.01, holes), N.stock, 0, 0, z0 + D / 2));
  add(box(W - 0.01, H - 0.01, 0.004, '#3a2f3a', 0, H / 2, z0 + D / 2 - 0.003, FLAT));
  // Brick arches over the windows, a band between the floors.
  for (const [x, y, w, h] of holes) add(P(G.tor(mm(w / 2 + 0.003), 0.004, 3, 8, Math.PI), '#b8603e', x, y + h, z0 + D / 2 + 0.011, FLAT));
  add(box(W + 0.006, 0.008, D + 0.006, '#b8603e', 0, 0.115, z0, FLAT));
  add(...cornice(W, D, H, '#e9dcc0', { steps: 2, out: 0.006, h: 0.006, z: z0 }));
  // Slate roof with a glazed lantern along its ridge.
  add(P(ridgeRoof(D + 0.016, W + 0.016, 0.07, 0), '#5f6b85', 0, H + 0.012, z0, { r: [0, RIGHT, 0] }));
  add(blk(W * 0.6, 0.026, 0.03, '#bfe6f2', 0, H + 0.06, z0, FLAT));
  add(P(ridgeRoof(0.04, W * 0.6 + 0.01, 0.016, 0), '#5f6b85', 0, H + 0.086, z0, { r: [0, RIGHT, 0] }));
  // The loading door and its crane, up in the middle of the top floor.
  add(box(0.05, 0.07, 0.006, '#1f6b4a', 0.0, 0.16, z0 + D / 2 + 0.008));
  add(beam([0, H + 0.006, z0 + D / 2 + 0.004], [0, H + 0.006, z0 + D / 2 + 0.06], 0.008, N.black, undefined));
  add(P(bar([[0, H, z0 + D / 2 + 0.056], [0, H - 0.04, z0 + D / 2 + 0.056], [0, H - 0.07, z0 + D / 2 + 0.058]], 0.0012, { sides: 3 }), N.iron, 0, 0, 0, FLAT));
  add(box(0.03, 0.024, 0.024, '#c9925e', 0, H - 0.085, z0 + D / 2 + 0.058));
  // The stalls along the front: canopies of every colour on poles, things for sale on trestles.
  const goods = ['#d9262c', '#ffcb47', '#2f6fd0', '#ff8fb0', '#2fb85a', '#7a3fa0', '#f08a3c', '#ffffff'];
  for (let i = 0; i < 5; i++) {
    const x = -0.24 + i * 0.12;
    const c = pick(Q, ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#7a3fa0', '#ff5fa8']);
    for (let j = 0; j < 3; j++) add(box(0.034, 0.003, 0.08, j % 2 ? '#ffffff' : c, x - 0.034 + j * 0.034, 0.1 + (j === 1 ? 0.006 : 0), 0.07, { r: [0, 0, (j - 1) * -0.25], noCast: true }));
    for (const s of [-1, 1]) for (const dz of [0.035, 0.105]) add(cyl(0.002, 0.002, 0.1, 3, N.iron, x + s * 0.048, 0, dz, FLAT));
    add(blk(0.09, 0.04, 0.05, '#c9925e', x, 0, 0.075));
    for (let j = 0; j < 4; j++) add(box(0.018, 0.012 + Q() * 0.012, 0.018, pick(Q, goods), x - 0.03 + j * 0.02, 0.046, 0.07 + (j % 2) * 0.012, FLAT));
  }
  // Shoppers browsing, one with a balloon.
  add(...personParts('#2fb8a8', { head: SKIN[1], x: -0.18, z: 0.16 }), ...personParts('#ff8fb0', { head: SKIN[0], hat: '#26252e', x: 0.13, z: 0.17 }));
  add(P(bar([[0.15, 0.1, 0.17], [0.16, 0.2, 0.17], [0.17, 0.26, 0.16]], 0.001, { sides: 3 }), N.white, 0, 0, 0, FLAT), ball(0.02, '#ff4f6a', 0.17, 0.28, 0.16));
  return g;
}

/**
 * The food stalls of the market yard: four little kitchens under awnings, each its own colour
 * and food (a wok of noodles with a flame, a churros pan, a pizza oven with its glow, a
 * cauldron of curry), steam over them, queues in front, picnic benches between. Front to +z.
 * 0.7 x 0.3.
 */
export function nlFoodStalls({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 17);
  const kinds = ['wok', 'churros', 'oven', 'curry'];
  const colours = ['#d9262c', '#2fb85a', '#ffcb47', '#7a3fa0', '#2f6fd0', '#ff5fa8'];
  const steam = [];
  kinds.forEach((kind, i) => {
    const x = -0.27 + i * 0.18;
    const c = colours[(i + seed) % colours.length];
    add(blk(0.13, 0.07, 0.07, c, x, 0, -0.05));
    add(box(0.134, 0.008, 0.074, N.white, x, 0.072, -0.05, FLAT));
    add(blk(0.12, 0.05, 0.03, '#f4efe2', x, 0.07, -0.08));
    add(P(ridgeRoof(0.16, 0.12, 0.04, 0), i % 2 ? '#ffffff' : '#26252e', x, 0.12, -0.05, { r: [0, RIGHT, 0] }));
    for (let j = 0; j < 4; j++) add(box(0.032, 0.002, 0.03, j % 2 ? N.white : c, x - 0.048 + j * 0.032, 0.11, 0.0, { r: [0.5, 0, 0], noCast: true }));
    // The cook behind the counter.
    add(...personParts(N.white, { head: SKIN[i % 3], hat: N.white, x, y: 0.0, z: -0.07 }));
    if (kind === 'wok') {
      add(P(G.dome(0.022, 8, 3), N.iron, x + 0.03, 0.1, -0.04, { r: [Math.PI, 0, 0] }));
      add(P(G.cone(0.012, 0.03, 5), glow('#ffb03a', '#ff7a00', 1.0), x + 0.03, 0.082, -0.04, { r: [Math.PI, 0, 0], noCast: true }));
      add(box(0.03, 0.006, 0.006, '#ffcb47', x + 0.03, 0.095, -0.04, FLAT));
    } else if (kind === 'churros') {
      add(cyl(0.02, 0.02, 0.012, 8, N.iron, x + 0.03, 0.075, -0.04));
      for (let j = 0; j < 4; j++) add(box(0.004, 0.004, 0.04, '#d9a04a', x + 0.02 + j * 0.006, 0.09, -0.03, { r: [0.4, 0, 0], noCast: true }));
    } else if (kind === 'oven') {
      add(P(G.dome(0.034, 8, 4), '#c76b47', x + 0.02, 0.072, -0.05));
      add(P(G.cyl(0.012, 0.012, 0.004, 8, Math.PI), glow('#ffb03a', '#ff7a00', 1.0), x + 0.02, 0.072, -0.016, { r: [RIGHT, 0, 0], noCast: true }));
      add(cyl(0.006, 0.006, 0.05, 6, '#8a4630', x + 0.03, 0.1, -0.06));
      add(cyl(0.02, 0.02, 0.003, 10, '#ffcb47', x - 0.03, 0.12, -0.02, FLAT), ball(0.004, '#d9262c', x - 0.034, 0.123, -0.02, FLAT));
    } else {
      add(P(turned([[0, 0], [0.022, 0.004], [0.026, 0.02], [0.024, 0.032], [0.02, 0.032], [0, 0.03]], 10), N.iron, x + 0.03, 0.07, -0.045));
      add(cyl(0.02, 0.02, 0.002, 10, '#e8a23a', x + 0.03, 0.1, -0.045, FLAT));
    }
    const sm = ghost(live(P(G.ico(0.012, 0), puff(), x + 0.03, 0.13, -0.04, FLAT)));
    sm.receiveShadow = false;
    add(sm);
    steam.push({ sm, x: x + 0.03, k: i * 0.27 });
    // The queue.
    const q = 1 + Math.floor(Q() * 3);
    for (let j = 0; j < q; j++) add(...personParts(pick(Q, ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#26252e', '#2fb8a8']), { head: SKIN[(i + j) % 3], hat: Q() < 0.3 ? pick(Q, ['#26252e', '#d9262c']) : null, x: x + (Q() - 0.5) * 0.04, z: 0.06 + j * 0.06 }));
  });
  // Picnic benches between the queues.
  for (const [x, z, r] of [[-0.18, 0.2, 0.1], [0.1, 0.22, -0.15]]) {
    const b = group(x, 0, z);
    b.rotation.y = r;
    b.add(blk(0.12, 0.006, 0.04, N.wood, 0, 0.05, 0), blk(0.12, 0.005, 0.016, N.wood, 0, 0.03, 0.035), blk(0.12, 0.005, 0.016, N.wood, 0, 0.03, -0.035));
    for (const s of [-1, 1]) b.add(beam([s * 0.05, 0, 0.04], [s * 0.05, 0.05, -0.0], 0.005, N.woodDark, undefined), beam([s * 0.05, 0, -0.04], [s * 0.05, 0.05, 0.0], 0.005, N.woodDark, undefined));
    b.add(cyl(0.008, 0.006, 0.01, 6, N.white, -0.02, 0.056, 0), cyl(0.012, 0.012, 0.003, 8, '#ffcb47', 0.03, 0.057, 0.005, FLAT));
    add(b);
  }
  g.userData.tick = (env) => {
    for (const { sm, x, k } of steam) {
      const u = ((env.t * 0.4 + k) % 1 + 1) % 1;
      sm.position.set(x - u * 0.02, 0.13 + u * 0.08, -0.04);
      sm.scale.setScalar(0.5 + u - smooth((u - 0.7) / 0.3) * 1.45);
    }
  };
  g.userData.tick(STILL);
  return g;
}

const MOHICANS = ['#ff3fa0', '#3fe05a', '#2f8fff', '#ffcb47', '#ff6a2a', '#b45cff', '#20e0d0'];

/** A punk facing +z: leather jacket, tartan trousers, big boots, a mohican of `crest` colour. */
export function punkParts({ x = 0, z = 0, ry = 0, crest = MOHICANS[0], legs = '#d9262c', skin = SKIN[0], spikes = 5 } = {}) {
  const parts = [];
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const put = (m) => {
    const px = m.position.x;
    const pz = m.position.z;
    m.position.set(x + px * c + pz * s, m.position.y, z - px * s + pz * c);
    m.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, ry));
    parts.push(m);
  };
  for (const sx of [-1, 1]) {
    put(box(0.014, 0.05, 0.016, legs, sx * 0.01, 0.033, 0));
    put(box(0.003, 0.05, 0.017, N.black, sx * 0.01 + 0.004, 0.033, 0, FLAT));
    put(box(0.018, 0.016, 0.026, N.black, sx * 0.01, 0.008, 0.004));
  }
  put(P(G.cyl(0.022, 0.025, 0.055, 6), '#26252e', 0, 0.085, 0));
  put(box(0.008, 0.04, 0.004, '#c9ccd4', 0.008, 0.09, 0.023, FLAT));
  for (const sx of [-1, 1]) put(box(0.011, 0.05, 0.011, '#26252e', sx * 0.028, 0.08, 0, { r: [0, 0, sx * 0.15] }));
  put(P(G.sph(0.024, 7, 5), skin, 0, 0.13, 0));
  // The mohican: a fin of spikes from brow to nape.
  for (let i = 0; i < spikes; i++) {
    const k = i / (spikes - 1);
    const a = -0.9 + k * 1.8;
    put(P(G.cone(0.007, 0.045, 4), crest, 0, 0.13 + Math.cos(a) * 0.022, Math.sin(a) * 0.022, { r: [a, 0, 0], noCast: true }));
  }
  put(P(G.tor(0.004, 0.0012, 3, 6), N.brass, 0.024, 0.128, 0.0, { r: [0, RIGHT, 0], noCast: true }));
  return parts;
}

/**
 * Punks hanging about: `n` of them, mohicans of every colour, one with a little dog on a lead,
 * one sitting on an amp, one with a guitar on his back. Their crests sway as they nod.
 */
export function nlPunks({ n = 3, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed + 3);
  const figs = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.06 + (Q() - 0.5) * 0.02;
    const z = (Q() - 0.5) * 0.06;
    const crest = MOHICANS[(seed * 3 + i) % MOHICANS.length];
    const legs = pick(Q, ['#d9262c', '#26252e', '#2f6b46', '#3a5ea8']);
    const sit = i === 1 && n > 2;
    const f = live(group(x, sit ? 0.025 : 0, z));
    f.rotation.y = (Q() - 0.5) * 1.6;
    f.add(fuse(`nlPunk|${crest}|${legs}|${i % 3}`, () => punkParts({ crest, legs, skin: SKIN[i % 3], spikes: 4 + (i % 3) })));
    g.add(f);
    if (sit) g.add(blk(0.04, 0.025, 0.03, N.black, x, 0, z - 0.004), box(0.03, 0.016, 0.002, '#6c7890', x, 0.012, z + 0.012, FLAT));
    figs.push({ f, k: Q() * 6 });
  }
  if (Q() < 0.7) {
    const dog = group(0.1, 0, 0.04);
    dog.add(egg(0.022, 0.012, 0.01, '#f2f2f2', 0, 0.022, 0), ball(0.01, '#f2f2f2', 0.022, 0.032, 0), P(G.cone(0.004, 0.01, 3), N.black, 0.024, 0.044, 0, FLAT));
    for (const [lx, lz] of [[-0.012, -0.005], [-0.012, 0.005], [0.012, -0.005], [0.012, 0.005]]) dog.add(cyl(0.0025, 0.0025, 0.014, 4, '#f2f2f2', lx, 0, lz, FLAT));
    dog.add(box(0.004, 0.002, 0.012, '#d9262c', 0.02, 0.026, 0, FLAT));
    g.add(dog);
  }
  g.userData.tick = (env) => {
    for (const { f, k } of figs) f.rotation.z = Math.sin(env.t * 4 + k) * 0.05;
  };
  return g;
}

// ---------------------------------------------------------------- Little Venice

/**
 * The floating café of Little Venice: a wide barge moored in the pool, a cabin with windows
 * all round, a deck at the bow under a striped awning with tables, people at coffee, window
 * boxes of geraniums, a little gangplank to the bank (-z). On the water. 0.3 x 0.12.
 */
export function nlFloatingCafe({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const hull = [[-0.15, -0.05], [0.12, -0.05], [0.15, -0.02], [0.15, 0.02], [0.12, 0.05], [-0.15, 0.05]];
  add(P(polySlab(hull, -0.012, 0.028), '#1f3f7a'));
  add(P(polySlab(hull.map(([x, z]) => [mm(x * 1.01), mm(z * 1.08)]), 0.012, 0.005), N.white, 0, 0, 0, FLAT));
  // The cabin: cream with a red roof, windows all along.
  add(blk(0.16, 0.05, 0.084, '#fbf1da', -0.05, 0.016, 0));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(box(0.024, 0.022, 0.002, '#3b6a8f', -0.11 + i * 0.04, 0.045, s * 0.0425, FLAT));
  add(blk(0.17, 0.006, 0.094, '#d9262c', -0.05, 0.066, 0));
  for (let i = 0; i < 3; i++) add(blk(0.02, 0.008, 0.012, '#c76b47', -0.1 + i * 0.05, 0.072, 0.03), ball(0.007, '#ff4f6a', -0.1 + i * 0.05, 0.084, 0.03, FLAT, 5, 3));
  add(cyl(0.005, 0.005, 0.04, 6, N.black, -0.12, 0.072, -0.02));
  // The deck at the bow: an awning in stripes, two tables with their chairs and people.
  add(blk(0.1, 0.004, 0.09, N.wood, 0.09, 0.016, 0));
  for (let i = 0; i < 5; i++) add(box(0.1, 0.003, 0.02, i % 2 ? N.white : '#2fb8a8', 0.09, 0.096, -0.04 + i * 0.02, FLAT));
  for (const [x, z] of [[0.045, -0.042], [0.135, -0.042], [0.045, 0.042], [0.135, 0.042]]) add(cyl(0.002, 0.002, 0.076, 3, N.iron, x, 0.02, z, FLAT));
  for (const [x, z, c] of [[0.07, -0.015, '#ff8fb0'], [0.12, 0.018, '#2f6fd0']]) {
    add(cyl(0.004, 0.004, 0.022, 4, N.iron, x, 0.02, z, FLAT), cyl(0.016, 0.016, 0.003, 8, N.white, x, 0.042, z, FLAT));
    add(cyl(0.004, 0.004, 0.006, 6, N.white, x + 0.004, 0.045, z, FLAT));
    add(...personParts(c, { head: SKIN[seed % 3], x: x + 0.022, y: 0.02, z }).map((m) => { m.scale.multiplyScalar(0.7); m.position.y = 0.02 + (m.position.y - 0.02) * 0.7; return m; }));
  }
  // The gangplank to the bank.
  add(beam([0.0, 0.02, -0.05], [0.0, 0.08, -0.12], 0.024, N.wood, undefined));
  // A little flag at the bow.
  add(cyl(0.0015, 0.0015, 0.05, 3, N.white, 0.15, 0.016, 0, FLAT), box(0.02, 0.012, 0.002, '#d9262c', 0.16, 0.058, 0, FLAT));
  return g;
}
nlFloatingCafe.level = 'water';

/**
 * Browning's Island: a little wooded island in the pool of Little Venice, willows trailing in
 * the water, a heron on its stony point, a pair of swans by its shore. On the water. r 0.1.
 */
export function nlIsland({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(turned([[0, 0.07], [0.07, 0.07], [0.09, 0.06], [0.11, 0.03], [0.12, -0.01], [0, -0.01]], 12), '#8fcf5a', 0, -0.0, 0, { s: [1, 1, 0.75] }));
  add(P(turned([[0.105, 0.035], [0.124, 0.006], [0.128, -0.01], [0.105, -0.01]], 12), '#c9b28a', 0, 0, 0, { s: [1, 1, 0.75], noCast: true }));
  // Willows: a trunk and a curtain of drooping crowns.
  for (const [x, z, h, k] of [[-0.03, -0.01, 0.12, 1], [0.04, 0.02, 0.09, 0.8]]) {
    add(cyl(0.006, 0.009, h, 5, N.woodDark, x, 0.07, z));
    add(P(G.ico(0.05 * k, 0), '#8fd14f', x, 0.07 + h, z, { s: [1, 0.8, 1] }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + seed;
      add(P(G.cone(0.022 * k, 0.09 * k, 5), i % 2 ? '#7ec84a' : '#a4dc5a', x + Math.cos(a) * 0.036 * k, 0.07 + h - 0.04 * k, z + Math.sin(a) * 0.036 * k, { r: [Math.PI, 0, Math.cos(a) * 0.2], noCast: true }));
    }
  }
  // The heron, grey, on one leg at the point.
  const hx = 0.1;
  const hz = 0.02;
  add(cyl(0.0012, 0.0012, 0.04, 3, '#e0a83a', hx, 0.03, hz, FLAT));
  add(egg(0.01, 0.013, 0.02, '#9aa6b4', hx, 0.078, hz));
  add(P(bar([[hx, 0.085, hz + 0.014], [hx, 0.1, hz + 0.016], [hx, 0.108, hz + 0.012]], 0.0025, { sides: 3 }), '#c9d2dc', 0, 0, 0, FLAT));
  add(P(G.cone(0.0025, 0.02, 3), '#e0a83a', hx, 0.108, hz + 0.024, { r: [RIGHT, 0, 0], noCast: true }));
  add(box(0.002, 0.012, 0.002, N.black, hx, 0.112, hz + 0.008, FLAT));
  // Swans.
  for (const [x, z, r] of [[-0.12, 0.06, 0.3], [-0.1, 0.1, 0.6]]) {
    add(egg(0.022, 0.012, 0.014, N.white, x, 0.004, z), P(bar([[x + 0.016, 0.008, z], [x + 0.022, 0.03, z], [x + 0.026, 0.036, z]], 0.003, { sides: 3 }), N.white, 0, 0, 0, FLAT), P(G.cone(0.003, 0.008, 3), N.beak, x + 0.031, 0.035, z, { r: [0, 0, -RIGHT], noCast: true }));
  }
  return g;
}
nlIsland.level = 'water';

/**
 * A white stucco villa of Little Venice: Italianate, three storeys, a porch on columns, wide
 * eaves on a shallow hipped roof, iron balconies, a garden wall with a gate and a tree or a
 * magnolia by seed. Front to +z. About 0.24 x 0.36 x 0.2.
 */
export function nlVilla({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 3 + 9);
  const W = mm(0.2 + Q() * 0.05);
  const D = 0.14;
  const floors = Q() < 0.5 ? 3 : 2;
  const H = mm(0.08 + floors * 0.075);
  const z0 = -0.03;
  const wall = pick(Q, ['#fbf6ea', '#f7efde', '#fbf1e6']);
  const shade = '#e8dfcc';
  add(blk(W + 0.01, 0.03, D + 0.01, shade, 0, 0, z0));
  add(blk(W, H - 0.03, D, wall, 0, 0.03, z0));
  // Windows: tall sashes in three bays, the first floor's with an iron balcony.
  const cols = 3;
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
    const x = (c - 1) * W * 0.3;
    if (f === 0 && c === 1) continue;
    const y = 0.05 + f * 0.075;
    const tall = f === 1 ? 0.05 : 0.04;
    add(box(0.028, tall, 0.004, '#3b4f7c', x, y + tall / 2, z0 + D / 2 + 0.001, FLAT));
    add(box(0.036, 0.008, 0.008, wall, x, y + tall + 0.006, z0 + D / 2 + 0.003, FLAT));
    add(box(0.002, tall, 0.005, N.white, x, y + tall / 2, z0 + D / 2 + 0.003, FLAT));
    if (f === 1) {
      add(box(0.04, 0.004, 0.016, shade, x, y - 0.002, z0 + D / 2 + 0.008, FLAT));
      add(...railingBits(0.04, 0.018, N.iron, x, y, z0 + D / 2 + 0.015));
    }
  }
  // Bands between floors, deep eaves on brackets, a shallow hipped slate roof, chimneys.
  for (let f = 1; f < floors; f++) add(box(W + 0.006, 0.006, D + 0.006, shade, 0, 0.045 + f * 0.075, z0, FLAT));
  add(box(W + 0.04, 0.008, D + 0.04, wall, 0, H + 0.004, z0));
  for (let i = 0; i < 6; i++) add(box(0.006, 0.01, 0.01, shade, -W / 2 + 0.01 + i * (W - 0.02) / 5, H - 0.005, z0 + D / 2 + 0.005, FLAT));
  add(P(frustum(W + 0.03, D + 0.03, W * 0.4, 0.02, 0.05), '#6c7890', 0, H + 0.008, z0));
  for (const s of [-1, 1]) {
    add(blk(0.03, 0.05, 0.02, wall, s * W * 0.32, H + 0.02, z0 - 0.02));
    for (let i = 0; i < 2; i++) add(cyl(0.004, 0.005, 0.014, 5, '#e0865a', s * W * 0.32 - 0.006 + i * 0.012, H + 0.07, z0 - 0.02));
  }
  // The porch: two columns, an entablature, a black front door with a fanlight, steps.
  const px = 0;
  const pz = z0 + D / 2 + 0.03;
  for (const s of [-1, 1]) add(column(0.075, 0.006, N.white, { x: px + s * 0.026, y: 0.03, z: pz + 0.01, seg: 6 }));
  add(blk(0.07, 0.012, 0.05, N.white, px, 0.105, pz - 0.006));
  add(...railingBits(0.07, 0.016, N.iron, px, 0.117, pz + 0.018));
  add(box(0.024, 0.052, 0.004, pick(Q, ['#26252e', '#1f3f7a', '#1f6b4a', '#7a2333']), px, 0.056, z0 + D / 2 + 0.002, FLAT));
  add(P(G.cyl(0.012, 0.012, 0.004, 8, Math.PI), '#ffe9a8', px, 0.082, z0 + D / 2 + 0.002, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 3; i++) add(blk(0.05, 0.01, 0.014, shade, px, i * 0.01, pz + 0.04 - i * 0.012));
  // The front garden: a low wall with piers and urns, a gate, and a tree.
  const fz = z0 + D / 2 + 0.08;
  for (const s of [-1, 1]) {
    add(blk(W / 2 - 0.03, 0.016, 0.012, wall, s * (W / 4 + 0.015), 0, fz));
    add(blk(0.016, 0.028, 0.016, wall, s * 0.035, 0, fz));
    add(P(turned([[0, 0], [0.006, 0], [0.009, 0.01], [0.006, 0.016], [0, 0.016]], 6), '#e8dfcc', s * 0.035, 0.028, fz, FLAT));
  }
  const tx = (Q() < 0.5 ? -1 : 1) * W * 0.36;
  if (Q() < 0.5) {
    add(cyl(0.005, 0.007, 0.08, 5, N.woodDark, tx, 0, fz - 0.035));
    add(P(G.ico(0.04, 0), '#ffb6d0', tx, 0.1, fz - 0.035), P(G.ico(0.026, 0), '#ff8fb0', tx + 0.02, 0.12, fz - 0.03));
  } else {
    add(P(G.ico(0.035, 0), N.leafDark, tx, 0.04, fz - 0.035, { s: [1, 1.2, 1] }));
  }
  return g;
}

/** A balcony railing along X at height y, as meshes. */
function railingBits(w, h, color, x, y, z) {
  const p = [box(w, 0.003, 0.003, color, x, y + h, z, FLAT)];
  const n = Math.max(3, Math.round(w / 0.008));
  for (let i = 0; i <= n; i++) p.push(box(0.0015, h, 0.0015, color, x - w / 2 + (i / n) * w, y + h / 2, z, FLAT));
  return p;
}

/**
 * The zebra crossing in St John's Wood, across a road along X (0.2 wide): black-and-white
 * stripes, a Belisha beacon blinking on either kerb, and four young men crossing in a line, in
 * step, the third barefoot, a white car parked by the kerb. Front to +z.
 */
export function nlZebraCrossing() {
  const g = group();
  const add = (...m) => g.add(...m);
  for (let i = 0; i < 6; i++) add(box(0.04, 0.003, 0.025, N.white, 0, 0.0015, -0.085 + i * 0.034, FLAT));
  const beacons = [];
  for (const s of [-1, 1]) {
    const z = s * 0.125;
    for (let i = 0; i < 5; i++) add(cyl(0.004, 0.004, 0.02, 6, i % 2 ? N.white : N.black, 0.034, i * 0.02, z, FLAT));
    const b = live(P(G.sph(0.012, 8, 6), glow('#ffb03a', '#ff9a00', 0.9), 0.034, 0.108, z, FLAT));
    add(b);
    beacons.push(b);
  }
  // The four, striding in step from north to south, each a different suit.
  const walkers = [['#fbf8f0', SKIN[0]], ['#26252e', SKIN[0]], ['#4a4a58', SKIN[0]], ['#3a5ea8', SKIN[0]]];
  const people = walkers.map(([suit, skin], i) => {
    const f = live(group(0, 0, -0.09 + i * 0.06));
    const parts = personParts(suit, { head: skin }).map((m) => { m.scale.multiplyScalar(0.8); m.position.multiplyScalar(0.8); return m; });
    // Long hair for three of them, a beard on one.
    if (i !== 3) parts.push(P(G.dome(0.027, 7, 3), '#5a3a26', 0, 0.1, -0.002, { noCast: true }));
    if (i === 0) parts.push(box(0.03, 0.02, 0.012, '#d8c8b8', 0, 0.085, 0.016, FLAT));
    f.add(fuse(`nlCross${i}`, () => parts));
    f.rotation.y = 0;
    add(f);
    return f;
  });
  // The white car at the kerb.
  const car = group(-0.11, 0, 0.14);
  car.add(egg(0.05, 0.022, 0.026, '#f4f2ea', 0, 0.03, 0), egg(0.03, 0.018, 0.022, '#f4f2ea', -0.005, 0.05, 0), egg(0.026, 0.012, 0.023, '#3b5a7a', -0.005, 0.056, 0, FLAT));
  for (const [x, z] of [[-0.03, -0.024], [0.03, -0.024], [-0.03, 0.024], [0.03, 0.024]]) car.add(P(G.cyl(0.012, 0.012, 0.008, 8), N.black, x, 0.012, z, { r: [RIGHT, 0, 0] }));
  add(car);
  g.userData.tick = (env) => {
    beacons.forEach((b, i) => { b.scale.setScalar(Math.sin(env.t * 4 + i) > 0 ? 1 : 0.8); });
    people.forEach((f, i) => {
      const step = Math.sin(env.t * 6);
      f.rotation.z = step * 0.06;
      f.position.y = Math.abs(step) * 0.004;
    });
  };
  g.userData.tick(STILL);
  return g;
}

// ---------------------------------------------------------------- the zoo's small things

/**
 * The zoo's boundary along the towpath: black iron railings with spear tops on a low brick
 * wall, a clipped hedge behind, a lamp-topped pier every so often. Along X, `length` long.
 */
export function nlZooRailing({ length = 0.6 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L2 = mm(length);
  add(blk(L2, 0.014, 0.014, '#b8603e', 0, 0, 0));
  add(blk(L2 + 0.002, 0.003, 0.018, N.stone || '#e9dcc0', 0, 0.014, 0, FLAT));
  add(box(L2, 0.003, 0.003, N.iron, 0, 0.05, 0, FLAT), box(L2, 0.003, 0.003, N.iron, 0, 0.024, 0, FLAT));
  const n = Math.round(length / 0.014);
  for (let i = 0; i <= n; i++) {
    const x = -length / 2 + (i / n) * length;
    add(box(0.0022, 0.044, 0.0022, N.iron, x, 0.038, 0, FLAT));
    add(P(G.cone(0.0028, 0.008, 3), N.iron, x, 0.064, 0, FLAT));
  }
  // The hedge behind, clipped square, broken into lengths so it does not read as one slab.
  const pieces = Math.max(1, Math.round(length / 0.2));
  for (let i = 0; i < pieces; i++) {
    const w = length / pieces - 0.012;
    const x = -length / 2 + (i + 0.5) * (length / pieces);
    add(blk(w, 0.05 + (i % 2) * 0.012, 0.03, i % 2 ? N.leafDark : '#2f9a50', x, 0, 0.026));
    add(blk(w - 0.01, 0.006, 0.02, N.leaf, x, 0.05 + (i % 2) * 0.012, 0.026, FLAT));
  }
  // Piers with lamps.
  for (let i = 0; i <= pieces; i += 2) {
    const x = -length / 2 + (i / pieces) * length;
    add(blk(0.016, 0.07, 0.016, '#b8603e', x, 0, 0), blk(0.02, 0.006, 0.02, '#e9dcc0', x, 0.07, 0, FLAT));
    add(P(G.sph(0.008, 6, 4), lit(), x, 0.084, 0, FLAT));
  }
  return g;
}

/**
 * The keepers' hut by the penguins: a green-painted timber shed with a pitched roof, a
 * noticeboard (blank), fish buckets stacked by the door, a broom, a wheelbarrow of hay.
 */
export function nlKeeperHut() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.1, 0.075, 0.07, '#2f6b46', 0, 0, 0));
  for (let i = 0; i < 6; i++) add(box(0.1, 0.002, 0.072, '#255a3a', 0, 0.01 + i * 0.012, 0, FLAT));
  add(P(ridgeRoof(0.084, 0.114, 0.035, 0), '#8a5432', 0, 0.075, 0, { r: [0, RIGHT, 0] }));
  add(box(0.024, 0.05, 0.004, '#f2e6c8', -0.02, 0.025, 0.036, FLAT), ball(0.002, N.brass, -0.012, 0.026, 0.039, FLAT));
  add(box(0.026, 0.02, 0.004, '#bfe6f2', 0.025, 0.05, 0.036, FLAT), box(0.03, 0.004, 0.006, N.white, 0.025, 0.038, 0.037, FLAT));
  add(box(0.03, 0.024, 0.003, '#c9925e', 0.06, 0.05, 0.0, { r: [0, RIGHT, 0], noCast: true }));
  for (let i = 0; i < 3; i++) add(cyl(0.01, 0.008, 0.016, 7, '#9aa6b4', 0.04 + (i % 2) * 0.012, i < 2 ? 0 : 0.016, 0.055 + (i === 1 ? 0.012 : 0)));
  add(box(0.004, 0.012, 0.008, '#b8c6d4', 0.04, 0.02, 0.055, { r: [0, 0, 0.5], noCast: true }));
  add(beam([-0.06, 0, 0.04], [-0.056, 0.07, 0.034], 0.003, N.wood, undefined), box(0.016, 0.012, 0.004, '#e8cf9a', -0.06, 0.006, 0.04, FLAT));
  add(blk(0.04, 0.02, 0.03, '#d9262c', -0.03, 0.01, 0.075), P(G.ico(0.018, 0), '#e7c766', -0.03, 0.035, 0.075, { s: [1, 0.6, 0.8] }));
  add(P(G.cyl(0.01, 0.01, 0.004, 8), N.black, -0.05, 0.01, 0.075, { r: [0, 0, RIGHT] }));
  return g;
}

/** The fountain in the middle of the rose garden: a stone basin, a boy with a fish, a jet. */
export function nlFountain() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(turned([[0, 0], [0.05, 0], [0.052, 0.02], [0.046, 0.024], [0.044, 0.012], [0, 0.012]], 14), '#e9dcc0', 0, 0.02, 0));
  add(cyl(0.042, 0.042, 0.004, 14, N.pool, 0, 0.032, 0, FLAT));
  add(P(turned([[0, 0], [0.012, 0], [0.008, 0.03], [0.02, 0.036], [0.006, 0.04], [0, 0.04]], 8), '#e9dcc0', 0, 0.034, 0));
  add(...personParts('#5a8a6a', { head: '#5a8a6a', x: 0, y: 0.074, z: 0 }).map((m) => { m.scale.multiplyScalar(0.45); m.position.y = 0.074 + (m.position.y - 0.074) * 0.45; return m; }));
  add(egg(0.012, 0.008, 0.006, '#5a8a6a', 0.012, 0.13, 0.0, { r: [0, 0, 0.8] }));
  const jet = live(P(G.cyl(0.002, 0.004, 0.05, 5), mat('#dff4ff', { transparent: true, opacity: 0.8 }), 0.022, 0.15, 0, FLAT));
  jet.rotation.z = -0.5;
  add(jet);
  g.userData.tick = (env) => {
    jet.scale.y = 0.85 + Math.sin(env.t * 7) * 0.15;
  };
  return g;
}

/**
 * The boating lake of Regent's Park (on the bank of a pond the plan cuts round it): the
 * boathouse with its jetty and a row of moored rowing boats in two colours, three boats out on
 * the water rowing round, a pedalo shaped like a swan, a pair of real swans. Origin on the bank
 * level; everything afloat is at the water.
 */
export function nlBoatingLake() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = WATER_LEVEL;
  // The boathouse on the north-west shore with its jetty out into the lake.
  const hx = -0.27;
  const hz = -0.13;
  add(blk(0.1, 0.06, 0.06, '#fbf1da', hx, 0, hz - 0.02));
  add(P(ridgeRoof(0.08, 0.12, 0.04, 0.02), '#2f6b46', hx, 0.06, hz - 0.02, { r: [0, RIGHT, 0] }));
  add(box(0.03, 0.04, 0.004, '#2f6b46', hx, 0.02, hz + 0.011, FLAT));
  for (let i = 0; i < 3; i++) add(box(0.016, 0.02, 0.004, '#3b6a8f', hx - 0.03 + i * 0.03, 0.04, hz + 0.0115, FLAT));
  add(cyl(0.0015, 0.0015, 0.05, 3, N.white, hx + 0.04, 0.06, hz - 0.03, FLAT), box(0.02, 0.012, 0.002, '#2f6fd0', hx + 0.05, 0.1, hz - 0.03, FLAT));
  add(blk(0.18, 0.006, 0.03, N.wood, hx + 0.12, -0.012, hz + 0.03));
  for (let i = 0; i < 4; i++) add(cyl(0.003, 0.003, 0.08, 4, N.woodDark, hx + 0.04 + i * 0.05, W - 0.02, hz + 0.045, FLAT));
  // The moored rowing boats along the jetty, alternating blue and white.
  const rowboat = (c, k = 1) => [
    P(G.sph(1, 7, 4), c, 0, 0.002, 0, { s: [0.04 * k, 0.012 * k, 0.016 * k] }),
    box(0.06 * k, 0.003, 0.02 * k, N.wood, 0, 0.006, 0, FLAT),
    box(0.004, 0.003, 0.024 * k, N.woodDark, 0.01, 0.008, 0, FLAT),
  ];
  for (let i = 0; i < 4; i++) {
    const b = group(hx + 0.05 + i * 0.045, W, hz + 0.07);
    b.rotation.y = RIGHT + 0.1 * (i % 2 ? 1 : -1);
    b.add(...rowboat(i % 2 ? '#2f6fd0' : '#fbf8f0'));
    add(b);
  }
  // Out on the water: rowers going round, a swan pedalo, real swans.
  const crews = [['#d9262c', '#fbf8f0', 0], ['#ffcb47', '#2f6fd0', 2.1], ['#2fb85a', '#fbf8f0', 4.2]].map(([coat, hull, k], i) => {
    const b = live(group(0, W, 0));
    b.add(fuse(`nlRowboat|${hull}|${coat}`, () => [
      ...rowboat(hull, 1.1),
      P(G.cyl(0.009, 0.013, 0.03, 6), coat, 0, 0.022, 0),
      ball(0.01, SKIN[i % 3], 0, 0.045, 0, FLAT),
    ]));
    const oars = live(group(0, 0.02, 0));
    oars.add(box(0.004, 0.003, 0.09, '#f2d9a0', 0, 0, 0, FLAT), box(0.012, 0.002, 0.008, N.wood, 0, -0.004, 0.044, FLAT), box(0.012, 0.002, 0.008, N.wood, 0, -0.004, -0.044, FLAT));
    b.add(oars);
    add(b);
    return { b, oars, k };
  });
  const pedalo = live(group(0, W, 0));
  pedalo.add(fuse('nlSwanPedalo', () => [
    P(G.sph(1, 8, 5), N.white, 0, 0.012, 0, { s: [0.05, 0.022, 0.032] }),
    P(bar([[0.03, 0.02, 0], [0.05, 0.05, 0], [0.056, 0.08, 0], [0.066, 0.08, 0]], 0.007, { sides: 5 }), N.white, 0, 0, 0, FLAT),
    P(G.cone(0.006, 0.016, 4), N.beak, 0.076, 0.078, 0, { r: [0, 0, -RIGHT], noCast: true }),
    box(0.03, 0.03, 0.04, '#ff8fb0', -0.01, 0.034, 0),
    ...personParts('#2fb8a8', { head: SKIN[0], x: -0.012, y: 0.02, z: -0.01 }).map((m) => { m.scale.multiplyScalar(0.55); m.position.y = 0.02 + (m.position.y - 0.02) * 0.55; return m; }),
    ...personParts('#ffcb47', { head: SKIN[1], x: -0.012, y: 0.02, z: 0.012 }).map((m) => { m.scale.multiplyScalar(0.5); m.position.y = 0.02 + (m.position.y - 0.02) * 0.5; return m; }),
  ]));
  add(pedalo);
  for (const [x, z, r] of [[0.17, 0.03, 2.6], [0.21, 0.05, 2.9]]) {
    add(egg(0.022, 0.012, 0.014, N.white, x, W + 0.006, z, { r: [0, r, 0] }));
    add(P(bar([[x + Math.cos(r) * 0.016, W + 0.01, z - Math.sin(r) * 0.016], [x + Math.cos(r) * 0.022, W + 0.034, z - Math.sin(r) * 0.022], [x + Math.cos(r) * 0.028, W + 0.04, z - Math.sin(r) * 0.028]].map((v) => v.map(mm)), 0.003, { sides: 3 }), N.white, 0, 0, 0, FLAT));
  }
  g.userData.tick = (env) => {
    for (const { b, oars, k } of crews) {
      const a = env.t * 0.16 + k;
      b.position.set(0.05 + Math.cos(a) * 0.2, W, 0.02 + Math.sin(a) * 0.07);
      b.rotation.y = -a;
      oars.rotation.z = Math.sin(env.t * 3 + k) * 0.25;
      oars.rotation.y = Math.cos(env.t * 3 + k) * 0.3;
    }
    const a = -env.t * 0.11 + 1;
    pedalo.position.set(0.08 + Math.cos(a) * 0.1, W, 0.0 + Math.sin(a) * 0.04);
    pedalo.rotation.y = -a + Math.PI;
  };
  g.userData.tick(STILL);
  return g;
}

// ---------------------------------------------------------------- the little scenes
// Each is placed at its face's centre with reach 1 and written in the face's own coordinates;
// where the face's props stand is repeated here from tools/city/london_faces/nl.py.

const POOL_AT = [-0.35, -0.1];
const BOAT_T = [0.06, -0.5];
const LORDS_AT = [0.06, 0.08];
const BOAT_L = [0.42, -0.55];
const LOCK_AT = [-0.45, -0.55];
const TOWPATH_Z = -0.385;
const TOWPATH_Y = 0.014;

/** A keeper in green overalls and cap, a bucket of fish in his right hand; faces +z. */
function keeperParts() {
  return [
    ...personParts(N.keeper, { head: SKIN[1], hat: '#1f4a32' }),
    box(0.03, 0.004, 0.018, '#1f4a32', 0, 0.152, 0.02, FLAT),
    box(0.012, 0.05, 0.012, N.keeper, 0.032, 0.085, 0.0, { r: [0, 0, 0.2] }),
    cyl(0.013, 0.01, 0.022, 7, '#9aa6b4', 0.04, 0.042, 0.01),
    box(0.005, 0.014, 0.01, '#b8c6d4', 0.04, 0.068, 0.012, { r: [0, 0, 0.5], noCast: true }),
    box(0.005, 0.012, 0.01, '#b8c6d4', 0.044, 0.066, 0.006, { r: [0, 0, -0.4], noCast: true }),
  ];
}

/** A fish, nose toward +x, about 0.025 long. */
function fishParts() {
  return [
    egg(0.012, 0.004, 0.005, '#b8c6d4', 0, 0, 0),
    P(G.cone(0.005, 0.008, 3), '#9aa6b4', -0.014, 0, 0, { r: [0, 0, RIGHT], noCast: true }),
  ];
}

/**
 * T: The penguins go for a boat trip. Four penguins queue at the top of the high ramp; when the
 * face is done they march down it, across the deck and out of the little gate the wind blew open,
 * along the towpath in single file and, one by one, hop down onto the roof of a narrowboat. The
 * keeper comes out of his hut, sees them, and runs after them with his bucket; too late, he
 * throws them a fish each instead, and they catch them. Then the boat rocks gently with its
 * four passengers, and now and again he throws another.
 */
export function nlPenguinScene() {
  const g = group();
  const [px, pz] = POOL_AT;
  const [bx, bz] = BOAT_T;
  const ROOF = WATER_LEVEL + BOAT_ROOF + 0.0022;
  // The route of the march, [x, z, y], in face coordinates.
  const route = [
    ...RAMP_A.map(([x, y, z]) => [mm(px + x), mm(pz + z), y]),
    [px + 0.19, pz - 0.1, 0.012],
    [px + POOL_GATE[0], pz + POOL_GATE[1], 0.012],
    [px + POOL_GATE[0], TOWPATH_Z + 0.015, TOWPATH_Y],
    [px + POOL_GATE[0] + 0.03, TOWPATH_Z, TOWPATH_Y],
    [bx + 0.06, TOWPATH_Z, TOWPATH_Y],
  ];
  const lengthTo = (x) => {
    // Distance along the route to the towpath point at x.
    let d = 0;
    for (let i = 0; i < route.length - 2; i++) d += Math.hypot(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]);
    return d + (x - route[route.length - 2][0]);
  };
  const SPEED = 0.2;
  const START = 0.5;
  const ROOF_X = [0.035, -0.015, -0.065, -0.115];
  const birds = ROOF_X.map((rx, i) => {
    const fig = ghost(live(group()));
    fig.rotation.order = 'YXZ';
    const still = fuse('nlPenguinA', () => penguinParts(0, 0, 0, 0));
    const flap = fuse('nlPenguinB', () => penguinParts(0, 0, 0, 1));
    fig.add(still, flap);
    g.add(fig);
    const x = bx + rx;
    const offset = (3 - i) * 0.065;
    const D = lengthTo(x);
    const hopAt = START + (D - offset) / SPEED;
    return { fig, still, flap, x, offset, D, hopAt };
  });
  const T_ALL = birds[3].hopAt + 0.5;
  // The boat at its mooring, bow east, its roof clear for passengers; the chimney up front.
  const boat = live(group(bx, WATER_LEVEL, bz));
  boat.add(fuse('nlBoatBare|1', () => [
    ...narrowboatParts(1, { roof: false }),
    // A painted deck on the roof for the passengers, lined at both edges.
    box(0.212, 0.0014, 0.034, BOAT_PAINT[1][2], -0.0175, 0.0587, 0, FLAT),
    box(0.212, 0.0016, 0.004, BOAT_PAINT[1][1], -0.0175, 0.0588, 0.019, FLAT),
    box(0.212, 0.0016, 0.004, BOAT_PAINT[1][1], -0.0175, 0.0588, -0.019, FLAT),
    cyl(0.006, 0.0065, 0.04, 8, N.black, 0.08, 0.058, 0),
    cyl(0.0068, 0.0068, 0.003, 8, N.brass, 0.08, 0.066, 0, FLAT), cyl(0.0068, 0.0068, 0.003, 8, N.brass, 0.08, 0.09, 0, FLAT),
    cyl(0.011, 0.007, 0.004, 8, N.black, 0.08, 0.1, 0, FLAT),
    P(bar([[0.15, 0.02, 0.02], [0.16, 0.04, 0.06], [0.17, 0.08 - WATER_LEVEL * 0 + 0.0, 0.11]], 0.0014, { sides: 3 }), N.rope, 0, 0, 0, FLAT),
    P(bar([[-0.16, 0.02, 0.02], [-0.17, 0.04, 0.06], [-0.18, 0.08, 0.11]], 0.0014, { sides: 3 }), N.rope, 0, 0, 0, FLAT),
  ]));
  g.add(boat);
  const smoke = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.ico(0.009, 0), puff(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    boat.add(m);
    return m;
  });
  // The little gate in the pool's north wall, hinged on its west post.
  const gate = live(group(px + POOL_GATE[0] - 0.042, 0, pz + POOL_GATE[1]));
  gate.add(fuse('nlPoolGate', () => {
    const p = [box(0.084, 0.004, 0.004, N.iron, 0.042, 0.06, 0, FLAT), box(0.084, 0.004, 0.004, N.iron, 0.042, 0.016, 0, FLAT)];
    for (let i = 0; i <= 6; i++) p.push(box(0.003, 0.05, 0.003, N.iron, 0.004 + i * 0.013, 0.038, 0, FLAT));
    return p;
  }));
  g.add(gate);
  // The keeper and his fish.
  const keeper = ghost(live(group()));
  keeper.rotation.order = 'YXZ';
  keeper.add(fuse('nlKeeper', keeperParts));
  g.add(keeper);
  const HUT_DOOR = [0.07, -0.13];
  const keeperRoute = [[HUT_DOOR[0], HUT_DOOR[1], 0.006], [-0.01, -0.11, 0.006], [-0.09, -0.29, 0.006], [-0.09, TOWPATH_Z - 0.005, TOWPATH_Y], [-0.115, TOWPATH_Z - 0.005, TOWPATH_Y]];
  const K_END = pathLength(keeperRoute);
  const K_RUN = START + lengthTo(px + POOL_GATE[0] + 0.03) / SPEED;
  const fish = ghost(live(group()));
  fish.add(fuse('nlFish', fishParts));
  fish.visible = false;
  g.add(fish);
  span(g, [[-0.65, 0.3, -0.62], [0.72, 0.3, 0.2]]);
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  const birdAt = (b, s) => {
    // Where penguin b is at s: [x, y, z, heading, walking].
    if (s < b.hopAt) {
      const d = b.offset + Math.max(0, s - START) * SPEED;
      along(route, Math.min(d, b.D), spot);
      return [spot.x, spot.y, spot.z, spot.heading, s > START];
    }
    const k = clamp01((s - b.hopAt) / 0.45);
    return [b.x, lerp(TOWPATH_Y, ROOF, k) + Math.sin(k * Math.PI) * 0.06, lerp(TOWPATH_Z, bz, k), lerp(RIGHT, 0, k), false];
  };

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    const bob = Math.sin(t * 1.3) * 0.002;
    const roll = Math.sin(t * 0.9) * 0.012;
    boat.position.y = WATER_LEVEL + bob;
    boat.rotation.x = roll;
    smoke.forEach((m, i) => {
      const u = ((t * 0.35 + i / 3) % 1 + 1) % 1;
      m.position.set(0.08 - u * 0.04, 0.104 + u * 0.07, Math.sin(u * 5 + i) * 0.006);
      m.scale.setScalar(0.5 + u * 1.4 - smooth((u - 0.7) / 0.3) * 1.85);
    });
    // The gate swings open as the first penguin reaches it.
    const gateAt = START + (lengthTo(route[route.length - 2][0]) - 0.16 - birds[0].offset) / SPEED;
    gate.rotation.y = s < 0 ? 0 : smooth((s - gateAt + 0.4) / 0.5) * 1.75;
    birds.forEach((b, i) => {
      let [x, y, z, heading, walking] = birdAt(b, s < 0 ? -1 : s);
      const aboard = s >= b.hopAt + 0.45;
      if (aboard) {
        y = ROOF + bob;
        heading = 0;
      }
      b.fig.position.set(x, y + (walking ? Math.abs(Math.sin(t * 9 + i)) * 0.006 : 0), z);
      b.fig.rotation.set(aboard ? roll : 0, heading, walking ? Math.sin(t * 9 + i) * 0.16 : 0);
      // Flippers up while hopping, catching a fish, and now and then for joy.
      const fu = s - (T_ALL + 0.3);
      const catching = fu > 0 && ((fu < 2 && fu > i * 0.5 + 0.35 && fu < i * 0.5 + 0.8)
        || (fu >= 2 && Math.floor((fu - 2) / 4) % 4 === i && (fu - 2) % 4 > 0.35 && (fu - 2) % 4 < 0.8));
      const up = (s >= b.hopAt && s < b.hopAt + 0.45) || catching;
      b.still.visible = !up;
      b.flap.visible = up;
    });
    // The keeper: out at his hut door at 2.6 s, watching; as the last penguin turns onto the
    // towpath he runs after them, through the gap in the railing and up to the boat's stern.
    keeper.visible = s >= 2.6;
    if (keeper.visible) {
      const run = Math.max(0, s - K_RUN) * 0.32;
      const d = Math.min(run, K_END);
      along(keeperRoute, d, spot);
      const moving = run > 0 && d < K_END;
      keeper.position.set(spot.x, spot.y + (moving ? Math.abs(Math.sin(t * 12)) * 0.012 : 0), spot.z);
      const atEnd = d >= K_END - 1e-3;
      keeper.rotation.set(moving ? 0.2 : 0, atEnd ? Math.PI : spot.heading, 0);
      if (run <= 0) keeper.rotation.y = Math.PI * 0.75;
    }
    // The fish: one to each penguin after they are all aboard, then one every four seconds.
    fish.visible = false;
    if (s > T_ALL + 0.3) {
      const u = s - (T_ALL + 0.3);
      const which = u < 2 ? Math.floor(u / 0.5) : Math.floor((u - 2) / 4) % 4;
      const k = u < 2 ? (u % 0.5) / 0.5 : ((u - 2) % 4) / 0.5;
      if (which < 4 && k < 1) {
        const b = birds[which];
        const from = [keeper.position.x + 0.03, 0.08, keeper.position.z - 0.01];
        const to = [b.x, ROOF + 0.075, bz];
        fish.visible = true;
        fish.position.set(lerp(from[0], to[0], k), lerp(from[1], to[1], k) + Math.sin(k * Math.PI) * 0.09, lerp(from[2], to[2], k));
        fish.rotation.set(0, Math.atan2(-(to[2] - from[2]), to[0] - from[0]), k * 5);
      }
    }
  };
  g.userData.tick(STILL);
  return g;
}

/**
 * L: A six into a chimney. The bowler runs in and bowls; the batsman steps out and hits it high
 * over the Grand Stand; the ball sails out of Lord's, over the towpath, and drops straight down
 * a narrowboat's chimney. The boat shudders, coughs a black puff and spits the ball back up out
 * of the chimney; a fielder runs to the rope and catches it. He throws it back, and the match
 * goes quietly on: a ball every six seconds, pushed back down the pitch.
 */
export function nlSixScene() {
  const g = group();
  const [ox, oz] = LORDS_AT;
  const W = ox + CREASE_W;
  const E = ox + CREASE_E;
  const [bx, bz] = BOAT_L;
  const CH = [bx + BOAT_CHIMNEY[0], WATER_LEVEL + 0.104, bz + BOAT_CHIMNEY[1]];
  const k = 0.72;
  // The batsman at the striker's end, his bat a figure of its own.
  const bat = ghost(live(group(W + 0.012, 0.012, oz - 0.03)));
  bat.add(fuse('nlBatsman', () => cricketerParts({ pads: true, cap: CAP, gloves: N.white })));
  bat.rotation.y = 0.2;
  const blade = live(group(0.024 * k, 0.085 * k, 0.012));
  blade.add(fuse('nlBat', () => [
    box(0.014 * k, 0.07 * k, 0.006 * k, '#f2d9a0', 0, -0.05 * k, 0),
    cyl(0.003 * k, 0.003 * k, 0.03 * k, 4, N.black, 0, -0.005 * k, 0, FLAT),
  ]));
  bat.add(blade);
  g.add(bat);
  // The bowler.
  const bowler = ghost(live(group()));
  bowler.rotation.order = 'YXZ';
  bowler.add(fuse('nlBowler', () => cricketerParts({ cap: '#7a2333', head: SKIN[1], skipArm: true })));
  const arm = live(group(0, 0.11 * k, 0));
  arm.add(box(0.009 * k, 0.05 * k, 0.009 * k, WHITES, 0.025 * k, 0.025 * k, 0, FLAT));
  bowler.add(arm);
  g.add(bowler);
  // The fielder who takes the catch, out toward the canal.
  const fielder = ghost(live(group()));
  fielder.rotation.order = 'YXZ';
  const fStill = fuse('nlFielder', () => cricketerParts({ head: SKIN[2], cap: CAP }));
  const fUp = fuse('nlFielderUp', () => cricketerParts({ head: SKIN[2], cap: CAP, armsUp: true }));
  fielder.add(fStill, fUp);
  g.add(fielder);
  const F0 = [ox + 0.16, oz - 0.1];
  const F1 = [ox + 0.26, oz - 0.19];
  // The ball.
  const ball = ghost(live(P(G.sph(0.007, 6, 4), '#c8202c', 0, 0, 0, FLAT)));
  g.add(ball);
  // The boat and its chimney's puffs: grey as ever, then one black cough.
  const boat = live(group(bx, WATER_LEVEL, bz));
  boat.add(fuse('nlBoat|2', () => narrowboatParts(2)));
  g.add(boat);
  const smoke = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.ico(0.009, 0), puff(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    boat.add(m);
    return m;
  });
  const cough = ghost(live(P(G.ico(0.02, 1), '#3d3a44', 0, 0, 0, FLAT)));
  boat.add(cough);
  span(g, [[-0.2, 0.9, -0.6], [0.7, 0.9, 0.2]]);
  // The timetable of the six.
  const RUN = [0.0, 1.0];
  const BALL_HIT = 1.5;
  const LAND = 3.5;
  const SPIT = 4.4;
  const CATCH = 5.4;
  const THROW = 6.4;
  const BACK = 7.2;
  const hand = [E + 0.035, 0.11, oz + 0.02];
  const runPath = [[E + 0.22, oz + 0.02], [E + 0.03, oz + 0.02]];
  const parabola = (a, b, h, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) + 4 * h * u * (1 - u), lerp(a[2], b[2], u)];
  const batAt = [W + 0.03, 0.05, oz - 0.012];
  const bounce = [ox + 0.0, 0.016, oz + 0.0];
  const catchAt = [F1[0], 0.12, F1[1]];
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // The boat at its mooring, and its smoke.
    const shake = s > LAND && s < SPIT + 0.2 ? Math.sin(t * 40) * 0.03 * (1 - (s - LAND) / (SPIT + 0.2 - LAND)) : 0;
    boat.position.y = WATER_LEVEL + Math.sin(t * 1.3) * 0.002;
    boat.rotation.set(Math.sin(t * 0.9) * 0.012 + shake, 0, shake * 0.5);
    smoke.forEach((m, i) => {
      const u = ((t * 0.35 + i / 3) % 1 + 1) % 1;
      m.position.set(BOAT_CHIMNEY[0] - u * 0.04, 0.104 + u * 0.07, BOAT_CHIMNEY[1] + Math.sin(u * 5 + i) * 0.006);
      m.scale.setScalar(s > LAND && s < SPIT + 1 ? 0.01 : 0.5 + u * 1.4 - smooth((u - 0.7) / 0.3) * 1.85);
    });
    const ck = (s - SPIT) / 1.2;
    cough.visible = ck > 0 && ck < 1;
    if (cough.visible) {
      cough.position.set(BOAT_CHIMNEY[0] - ck * 0.03, 0.11 + ck * 0.1, 0);
      cough.scale.setScalar(0.6 + ck * 1.8);
    }
    // Which round: the six (u from 0), or the quiet balls after it, one every six seconds.
    const quiet = s >= BACK + 0.8;
    const u = quiet ? ((s - BACK - 0.8) % 6) : s;
    // The bowler: walks back to his mark, runs in, bowls, follows through.
    const run = smooth((u - RUN[0]) / (RUN[1] - RUN[0]));
    const fx = lerp(runPath[0][0], runPath[1][0], s < 0 ? 0 : run);
    const after = clamp01((u - RUN[1]) / 0.6);
    bowler.position.set(fx - after * 0.04, Math.abs(Math.sin(u * 14)) * 0.008 * (run > 0 && run < 1 ? 1 : 0), runPath[0][1]);
    bowler.rotation.set(0, -RIGHT, 0);
    arm.rotation.z = u > RUN[1] - 0.3 && u < RUN[1] + 0.2 ? -clamp01((u - RUN[1] + 0.3) / 0.5) * TAU : 0;
    // The batsman's swing: back-lift, then the big hit (or a quiet block).
    const lift = hump(u, BALL_HIT - 0.5, BALL_HIT + 0.05);
    const swing = quiet ? hump(u, BALL_HIT - 0.05, BALL_HIT + 0.3) * 0.6 : smooth((u - BALL_HIT + 0.05) / 0.15) * (1 - smooth((u - BALL_HIT - 0.8) / 0.6));
    blade.rotation.set(0, 0, -lift * 1.2 + swing * 2.6);
    bat.position.x = W + 0.012 + (quiet ? 0 : hump(u, BALL_HIT - 0.6, BALL_HIT + 1.2) * 0.03);
    // The ball.
    ball.visible = s >= 0;
    if (u < RUN[1]) {
      ball.position.set(fx + 0.012, 0.09, runPath[0][1] + 0.02);
    } else if (u < BALL_HIT) {
      const q = (u - RUN[1]) / (BALL_HIT - RUN[1]);
      const p = q < 0.6 ? parabola(hand, bounce, 0.0, q / 0.6) : parabola(bounce, batAt, 0.015, (q - 0.6) / 0.4);
      ball.position.set(p[0], p[1], p[2]);
    } else if (quiet) {
      // Pushed back down the pitch along the grass to the bowler.
      const q = clamp01((u - BALL_HIT) / 1.6);
      ball.position.set(lerp(batAt[0], E + 0.0, q), 0.018, lerp(batAt[2], oz + 0.02, q));
    } else if (u < LAND) {
      const q = (u - BALL_HIT) / (LAND - BALL_HIT);
      const p = parabola(batAt, [CH[0], CH[1] + 0.005, CH[2]], 0.75, q);
      ball.position.set(p[0], p[1], p[2]);
    } else if (u < SPIT) {
      ball.visible = false;
    } else if (u < CATCH) {
      const q = (u - SPIT) / (CATCH - SPIT);
      const p = parabola([CH[0], CH[1] + 0.005, CH[2]], catchAt, 0.3, q);
      ball.position.set(p[0], p[1], p[2]);
    } else if (u < THROW) {
      ball.position.set(fielder.position.x, 0.15, fielder.position.z + 0.01);
    } else if (u < BACK) {
      const q = (u - THROW) / (BACK - THROW);
      const p = parabola([F1[0], 0.15, F1[1]], [runPath[0][0], 0.09, runPath[0][1] + 0.02], 0.12, q);
      ball.position.set(p[0], p[1], p[2]);
    } else {
      ball.position.set(runPath[0][0] + 0.012, 0.09, runPath[0][1] + 0.02);
    }
    // The fielder: watches, runs to the rope under the ball, catches, leaps, throws, walks back.
    const go = quiet ? 0 : smooth((u - SPIT - 0.1) / 0.8) * (1 - smooth((u - THROW - 0.2) / 1.2));
    fielder.position.set(lerp(F0[0], F1[0], go), 0, lerp(F0[1], F1[1], go));
    const leap = !quiet && u > CATCH && u < CATCH + 0.9 ? Math.abs(Math.sin((u - CATCH) * 7)) * 0.02 : 0;
    fielder.position.y = leap;
    fielder.rotation.set(0, quiet ? 0.6 : (u > SPIT && u < THROW ? Math.PI * 0.85 : 0.6), 0);
    const up = !quiet && u > CATCH - 0.35 && u < CATCH + 0.9;
    fStill.visible = !up;
    fUp.visible = up;
  };
  g.userData.tick(STILL);
  return g;
}

/**
 * R: The lock fills. A narrowboat waits low in the north chamber with a band on its roof. When
 * the face is done the paddles open: water foams in at the top gates, the chamber fills and the
 * boat rises with it; as it comes up the band strikes up, a punk on the lockside finds his
 * mohican lighting up in time, and the giant boot over the shop on the High Street taps along
 * (that is nlCamdenRow's, keeping the same time). Notes float up from the boat while they play.
 */
export function nlLockScene() {
  const g = group();
  const [lx, lz] = LOCK_AT;
  const cz = lz + LOCK_CHAMBERS[0];
  const LOW = WATER_LEVEL;
  const HIGH = -0.028;
  const RISE = [1.0, 6.0];
  // The chamber's own water: a block that rises between the walls.
  const water = live(P(G.box(LOCK_LEN - 0.03, 0.1, LOCK_HALF * 2 - 0.002), lockWater(), lx, 0, cz, FLAT));
  water.receiveShadow = true;
  g.add(water);
  // The foam where the paddles let the water in at the top (west) gates.
  const foam = [0, 1, 2, 3].map((i) => {
    const m = ghost(live(P(G.ico(0.012, 0), '#ffffff', lx - LOCK_LEN / 2 + 0.03, 0, cz + (i - 1.5) * 0.015, FLAT)));
    g.add(m);
    return m;
  });
  // The boat, bow west, a band on its roof.
  const boat = live(group(lx, LOW, cz));
  boat.rotation.y = Math.PI;
  boat.add(fuse('nlBoatBare|3', () => narrowboatParts(3, { roof: false })));
  g.add(boat);
  const band = [
    { x: -0.105, crest: '#ff3fa0', legs: '#26252e', what: 'drums' },
    { x: -0.05, crest: '#3fe05a', legs: '#d9262c', what: 'guitar' },
    { x: 0.005, crest: '#ffcb47', legs: '#2f6b46', what: 'voice' },
    { x: 0.06, crest: '#2f8fff', legs: '#d9262c', what: 'bass' },
  ].map((m, i) => {
    const f = live(group(m.x, BOAT_ROOF, 0));
    f.rotation.y = Math.PI;
    const S = 0.6;
    f.add(fuse(`nlBand|${i}`, () => {
      const parts = punkParts({ crest: m.crest, legs: m.legs, skin: SKIN[i % 3], spikes: 5 }).map((q) => { q.position.multiplyScalar(S); q.scale.multiplyScalar(S); return q; });
      if (m.what === 'guitar' || m.what === 'bass') {
        parts.push(egg(0.02, 0.016, 0.006, m.what === 'bass' ? '#ffcb47' : '#d9262c', 0.004, 0.05, 0.02));
        parts.push(box(0.006, 0.006, 0.05, '#8a5432', 0.012, 0.062, 0.03, { r: [0.5, 0, 0.8] }));
      } else if (m.what === 'voice') {
        parts.push(cyl(0.0015, 0.0015, 0.08, 3, N.iron, 0, 0, 0.022, FLAT), ball(0.005, N.black, 0, 0.084, 0.02, FLAT));
      } else {
        parts.push(cyl(0.016, 0.016, 0.018, 8, '#f4f6f8', 0, 0, 0.03), cyl(0.012, 0.012, 0.012, 8, '#d9262c', 0.025, 0, 0.022), cyl(0.012, 0.012, 0.002, 8, '#ffcb47', -0.02, 0.05, 0.03, FLAT));
      }
      return parts;
    }));
    boat.add(f);
    return f;
  });
  // The punk on the lockside, whose mohican lights up.
  const punk = ghost(live(group(lx + 0.05, TOWPATH_Y, TOWPATH_Z + 0.005)));
  punk.rotation.y = Math.PI;
  punk.add(fuse('nlLockPunk', () => punkParts({ crest: '#ffffff', legs: '#26252e', skin: SKIN[0], spikes: 6 }).filter((m) => m.material !== mat('#ffffff'))));
  const crestOff = fuse('nlLockCrestOff', () => punkParts({ crest: '#ff3fa0', spikes: 6 }).filter((m) => m.material === mat('#ff3fa0')));
  const crestOn = fuse('nlLockCrestOn', () => punkParts({ crest: glow('#ff8fd0', '#ff3fa0', 1.4), spikes: 6 }).filter((m) => m.material === glow('#ff8fd0', '#ff3fa0', 1.4)));
  punk.add(crestOff, crestOn);
  g.add(punk);
  // Notes floating up while they play.
  const notes = [0, 1, 2].map((i) => {
    const n = ghost(live(group()));
    n.add(fuse('nlNote', () => [egg(0.008, 0.006, 0.004, N.black, 0, 0, 0), box(0.002, 0.03, 0.002, N.black, 0.007, 0.015, 0, FLAT), box(0.01, 0.003, 0.002, N.black, 0.011, 0.029, 0, { r: [0, 0, -0.5], noCast: true })]));
    g.add(n);
    return n;
  });
  span(g, [[lx - 0.25, 0.4, lz - 0.2], [lx + 0.25, 0.4, lz + 0.2]]);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    const k = s < 0 ? 0 : smooth((s - RISE[0]) / (RISE[1] - RISE[0]));
    const level = lerp(LOW, HIGH, k);
    water.position.y = level - 0.05;
    boat.position.y = level + Math.sin(t * 1.3) * 0.0015;
    boat.rotation.x = Math.sin(t * 0.9) * 0.008 + (s > RISE[0] && s < RISE[1] ? Math.sin(t * 3) * 0.01 : 0);
    // Foam while the water comes in.
    const pour = s > RISE[0] && s < RISE[1] ? 1 - smooth((s - RISE[1] + 1.5) / 1.5) : 0;
    foam.forEach((m, i) => {
      m.visible = pour > 0.05;
      const u = ((t * 1.6 + i * 0.25) % 1 + 1) % 1;
      m.position.set(lx - LOCK_LEN / 2 + 0.03 + u * 0.06, level + 0.004 + Math.sin(u * Math.PI) * 0.01, cz + (i - 1.5) * 0.015);
      m.scale.setScalar(pour * (0.6 + Math.sin(u * Math.PI) * 0.8));
    });
    // The band: still until 3.5 s, then playing.
    const play = s < 0 ? 0 : smooth((s - 3.5) / 0.4);
    band.forEach((f, i) => {
      const beat = Math.max(0, Math.sin(t * TAU * 2 + i * 0.7));
      f.position.y = BOAT_ROOF + play * beat * 0.008;
      f.rotation.z = play * Math.sin(t * TAU + i) * 0.12;
    });
    // The mohican: lit from 4.5 s, flashing on the beat.
    const on = s > 4.5 && Math.sin(t * TAU * 2) > -0.3;
    crestOn.visible = on;
    crestOff.visible = !on;
    punk.rotation.z = play * Math.sin(t * TAU * 2) * 0.06;
    notes.forEach((n, i) => {
      const u = ((t * 0.5 + i / 3) % 1 + 1) % 1;
      n.visible = play > 0.5;
      n.position.set(lx - 0.04 + i * 0.04 + Math.sin(u * 6 + i) * 0.02, level + 0.18 + u * 0.18, cz + Math.cos(u * 5 + i) * 0.02);
      n.scale.setScalar(0.6 + 0.6 * Math.sin(u * Math.PI));
    });
  };
  g.userData.tick(STILL);
  return g;
}
