// The small things of the faces of level "east" of Paris (prefix east). See docs/paris-faces.md.
//
// Every export is a prop builder, each for one place of the second level: the wine quay at Bercy
// (table and cellar things, as large as the bottle), the Jardin des Plantes and its menagerie, the
// piazza of the Centre Pompidou, the Latin Quarter, the forecourt of the Gare de Lyon and the
// castle of Vincennes. Whatever moves is a plain function of env.t and env.since, marked live or
// fused; the rest merges into its tile. `lastTrain` at the end mends the scene of the station.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, turned, bar, polySlab, pierced, frustum, ridgeRoof, column } from '../../kit.js';
import {
  fuse, live, ghost, personParts, SKIN, smooth, easeOut, hump, clamp01, sinceOf, cycle, lerp, dice, span, STILL,
  along, pathLength, runAlong, burst, burstPose, flight, perched,
} from '../act.js';
import { train as buildTrain } from './parisBuildings.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 7, h = 5) => P(G.sph(mm(r), w, h), c, x, y, z, o);

/** A fixed stream of numbers in 0..1 for a seed. */
function rng(seed) {
  let a = (Math.imul((seed | 0) + 41, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.floor(Q() * list.length) % list.length];

const WHITE = new THREE.Color('#ffffff');
const BLACK = new THREE.Color('#000000');
/** A colour pushed toward white (k > 0) or black (k < 0). */
function tone(hex, k) {
  return `#${new THREE.Color(hex).lerp(k >= 0 ? WHITE : BLACK, Math.abs(k)).getHexString()}`;
}

const K = {
  stone: '#efe0c0', stoneShade: '#dcc9a2', stoneDark: '#c4ae86', cream: '#fff6e4', paper: '#fffaf0',
  wood: '#c9925e', woodDark: '#96603a', woodPale: '#e6c18d', oak: '#a8703f', night: '#2f2b3d', iron: '#4b3f52',
  red: '#e4483c', rouge: '#dc2f5a', blue: '#3a6fd4', navy: '#27376b', yellow: '#ffcb47', pink: '#ff8fb0',
  orange: '#ff9a3c', violet: '#9b7be0', teal: '#2fb8a8', green: '#3fb85a', greenDark: '#2a8a4a', leaf: '#33c653',
  leafDark: '#1f9c48', moss: '#7fc24a', steel: '#d5dae3', steelDark: '#9aa0ad', brass: '#e9b23a',
  wine: '#8e1f3f', wineLight: '#c2476a', white: '#f4eccd', rose: '#f6a0a8', cork: '#d9b382', corkDark: '#b98f5e',
  wax: '#c8213a', waxLight: '#e8475a', china: '#fffdf6', chinaShade: '#efe6d4', straw: '#f0cf6a', strawDark: '#d6aa42',
  bottle: '#1f6a45', bottleLight: '#4fa873', grass: '#7fd35a', earth: '#9a6a44',
  ginger: '#f08a3c', gingerDark: '#c96a28', tabby: '#9c8f86', tabbyDark: '#6e625c', sooty: '#3a3340', cloud: '#fffaf0',
  pigeon: '#8d93a8', pigeonDark: '#5f6a8a',
};
const BRIGHT = [K.red, K.blue, K.yellow, K.pink, K.teal, K.orange, K.violet, K.green];
const COATS = ['#e4483c', '#3a6fd4', '#2fb8a8', '#9b7be0', '#ff9a3c', '#3d7f5a', '#c2476a', '#27376b'];
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const glassMat = () => mat('#e2f3f8', { emissive: '#9fd8e8', emissiveIntensity: 0.2 });
const waterMat = () => mat('#8fdcf2', { emissive: '#63c2e6', emissiveIntensity: 0.3 });
const flameMat = () => glow('#ffb43d', '#ff5a1f', 1.1);
const lampMat = () => glow('#ffe08a', '#ffb300', 0.8);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
const spin = new THREE.Quaternion();
const turnBy = new THREE.Euler();

/** A square bar from a to b ([x, y, z] each), `w` thick. */
function stick(c, a, b, w = 0.006, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = aim.length();
  const m = P(G.box(mm(w), mm(len), mm(w)), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(len));
  return m;
}

/** Moves finished parts as one thing: turned by ry (tipped by rx, rolled by rz), scaled by s, set down at x, y, z. */
function put(parts, x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
  spin.setFromEuler(turnBy.set(rx, ry, rz, 'YXZ'));
  for (const m of parts) {
    m.position.multiplyScalar(s).applyQuaternion(spin);
    m.position.x += x;
    m.position.y += y;
    m.position.z += z;
    m.quaternion.premultiply(spin);
    m.scale.multiplyScalar(s);
  }
  return parts;
}

/**
 * A peg person facing +z, feet on the origin, with arms: each arm is [side, dx, dy, dz], the hand's
 * place from the shoulder. `sit` gives a seated one (the seat under the origin, legs to +z).
 */
function folk(body, { head = SKIN[0], hat = null, arms = [], sit = false, legs = body, drop = 0.03, hair = null } = {}) {
  const parts = [];
  const top = sit ? 0.07 : 0.092;
  if (sit) {
    parts.push(cyl(0.02, 0.028, 0.07, 6, body, 0, 0.035, 0), ball(0.031, head, 0, 0.1, 0, null, 7, 5));
    parts.push(box(0.044, 0.018, 0.04, legs, 0, 0.009, 0.036));
    if (drop > 0) parts.push(box(0.04, drop, 0.014, legs, 0, -drop / 2, 0.049));
  } else {
    parts.push(cyl(0.02, 0.03, 0.092, 6, body, 0, 0.046, 0), ball(0.031, head, 0, 0.122, 0, null, 7, 5));
  }
  if (hair) parts.push(P(G.dome(0.034, 7, 3), hair, 0, top + 0.03, -0.004, { s: [1, 0.9, 1], noCast: true }));
  if (hat) parts.push(cyl(0.034, 0.034, 0.014, 7, hat, 0, top + 0.061, 0, FLAT));
  for (const [side, dx, dy, dz] of arms) {
    const sh = [side * 0.023, top - 0.012, 0];
    parts.push(stick(body, sh, [sh[0] + dx, sh[1] + dy, sh[2] + dz], 0.011, FLAT));
  }
  return parts;
}

/** A small bird standing on the origin, head toward +z: a pigeon by default. */
function birdParts(k = 1, body = K.pigeon, head = K.pigeonDark, beak = K.orange) {
  return [
    P(G.sph(1, 6, 4), body, 0, 0.02 * k, 0, { s: [0.016 * k, 0.015 * k, 0.025 * k], r: [-0.25, 0, 0] }),
    ball(0.0105 * k, head, 0, 0.04 * k, 0.014 * k, null, 6, 4),
    box(0.012 * k, 0.005 * k, 0.02 * k, head, 0, 0.018 * k, -0.024 * k, { r: [-0.3, 0, 0], noCast: true }),
    box(0.004 * k, 0.004 * k, 0.008 * k, beak, 0, 0.038 * k, 0.027 * k, FLAT),
  ];
}

const still = (g, ph = 0) => {
  g.userData.tick(STILL, ph);
  return g;
};

// ================================================================ Bercy: the table and the cellar
// Seen as large as the bottle (0.84 high): the corkscrew is a hand's length of it, the glasses
// stand up to its shoulder.

/**
 * A waiter's corkscrew lying on the board along X: a turned wooden handle across the end, the
 * steel shank and its worm, and the cork still on the worm, purple at the end that was in the
 * wine. The ring the glass left on the board lies beside it.
 */
export function eastCorkscrew() {
  const g = group();
  const Y = 0.026;
  // the handle, across the shank
  g.add(P(turned([[0, 0], [0.018, 0], [0.024, 0.02], [0.022, 0.07], [0.026, 0.1], [0.02, 0.12], [0, 0.124]], 8), K.woodDark, -0.13, Y, -0.062, { r: [RIGHT, 0, 0] }));
  g.add(P(turned([[0, 0], [0.018, 0], [0.024, 0.02], [0.022, 0.07], [0.026, 0.1], [0.02, 0.12], [0, 0.124]], 8), K.woodDark, -0.13, Y, 0.062, { r: [-RIGHT, 0, 0] }));
  g.add(cyl(0.022, 0.022, 0.03, 8, K.brass, -0.13, Y, 0, { r: [RIGHT, 0, 0] }));
  // the shank, and the worm in a spiral
  g.add(cyl(0.008, 0.008, 0.1, 6, K.steel, -0.07, Y, 0, { r: [0, 0, RIGHT] }));
  const coil = [];
  for (let i = 0; i <= 28; i++) {
    const a = i * 0.7;
    coil.push([mm(-0.02 + i * 0.0036), mm(Y + Math.cos(a) * 0.012), mm(Math.sin(a) * 0.012)]);
  }
  g.add(P(bar(coil, 0.0035, { sides: 4, seg: 56 }), K.steel, 0, 0, 0, FLAT));
  // the cork on the end of the worm, its wine end toward +x
  g.add(cyl(0.028, 0.028, 0.08, 10, K.cork, 0.07, Y + 0.004, 0, { r: [0, 0, RIGHT] }));
  g.add(cyl(0.0285, 0.0285, 0.018, 10, K.wine, 0.118, Y + 0.004, 0, { r: [0, 0, RIGHT], noCast: true }));
  for (const [x, a] of [[0.05, 0.3], [0.085, 2.1], [0.065, 4]]) g.add(box(0.008, 0.003, 0.004, K.corkDark, x, Y + 0.004 + Math.cos(a) * 0.028, Math.sin(a) * 0.028, { r: [a, 0, 0], noCast: true }));
  // the ring a glass left, and a drop that ran from the cork
  g.add(P(turned([[0.07, 0], [0.08, 0], [0.08, 0.002], [0.07, 0.002]], 16), K.wineLight, 0.02, 0.0005, 0.14, FLAT));
  g.add(P(G.cyl(0.018, 0.018, 0.002, 7), K.wine, 0.17, 0.001, 0.01, { s: [1.4, 1, 1], noCast: true }));
  return g;
}

/**
 * A glass, as large as the one beside the bottle and each another: seed 0 a tall tulip of red
 * nearly full, 1 a white-wine glass half drunk, 2 a squat tumbler of rosé with a slice of
 * something in it, 3 an empty one with a last red drop at the bottom.
 */
export function eastGlass({ seed = 0 } = {}) {
  const g = group();
  const kind = Math.abs(Math.round(seed)) % 4;
  const glass = glassMat();
  // [stem height, bowl radius, bowl height, wine colour, fill 0..1]
  const T = [
    [0.15, 0.1, 0.27, K.wine, 0.62],
    [0.2, 0.08, 0.2, K.white, 0.35],
    [0, 0.085, 0.16, K.rose, 0.7],
    [0.17, 0.095, 0.22, K.wine, 0.04],
  ][kind];
  const [stem, R, H, tint, fill] = T;
  if (stem > 0) {
    g.add(P(turned([[0, 0], [R * 0.95, 0], [R * 0.98, 0.006], [0.04, 0.014], [0.012, 0.026], [0.009, stem - 0.02], [0.016, stem - 0.008], [0.02, stem]].map(([a, b]) => [mm(a), mm(b)]), 12), glass));
  }
  // the bowl: an outer skin and an inner one, a lip between them
  const tulip = kind === 0 || kind === 3;
  const out = tulip
    ? [[0.02, 0], [R * 0.62, H * 0.1], [R * 0.95, H * 0.35], [R, H * 0.55], [R * 0.9, H * 0.85], [R * 0.82, H]]
    : kind === 1
      ? [[0.02, 0], [R * 0.75, H * 0.12], [R * 0.98, H * 0.4], [R, H * 0.7], [R, H]]
      : [[R * 0.85, 0], [R * 0.92, H * 0.3], [R, H]];
  const inner = out.slice().reverse().map(([r, y]) => [Math.max(0, r - 0.006), y]);
  inner[inner.length - 1] = [0, out[0][1] + 0.012];
  const prof = [...(kind === 2 ? [[0, 0]] : []), ...out, ...inner].map(([a, b]) => [mm(a), mm(b + stem)]);
  g.add(P(turned(prof, 14), glass));
  // the wine: a solid that follows the inside of the bowl up to its level, a paler ring at the top
  const level = H * fill;
  const rAt = (y) => {
    for (let i = 0; i < out.length - 1; i++) {
      const [r0, y0] = out[i];
      const [r1, y1] = out[i + 1];
      if (y <= y1) return r0 + ((r1 - r0) * (y - y0)) / Math.max(1e-6, y1 - y0);
    }
    return out[out.length - 1][0];
  };
  if (fill > 0.1) {
    const pts = [[0, 0.012]];
    for (let k = 0; k <= 4; k++) {
      const y = 0.012 + ((level - 0.012) * k) / 4;
      pts.push([mm(rAt(y) - 0.0062), mm(y)]);
    }
    pts.push([0, mm(level)]);
    g.add(P(turned(pts.map(([a, b]) => [a, mm(b + stem)]), 14), tint));
    g.add(P(turned([[mm(rAt(level) - 0.007), mm(level + stem + 0.001)], [mm(rAt(level) - 0.02), mm(level + stem + 0.001)]], 14), tone(tint, 0.25), 0, 0, 0, FLAT));
  } else {
    // a last drop rolled to the bottom, and the tear it left on the side
    g.add(P(G.sph(0.018, 7, 4), tint, 0, stem + 0.014, 0, { s: [1, 0.35, 1], noCast: true }));
    g.add(box(0.006, 0.05, 0.002, K.wineLight, 0.05, stem + 0.06, R * 0.62, { r: [-0.5, 0, 0.1], noCast: true }));
  }
  // the highlight: one streak down the bowl
  g.add(P(turned([[mm(rAt(H * 0.9) + 0.001), mm(stem + H * 0.9)], [mm(rAt(H * 0.6) + 0.002), mm(stem + H * 0.6)], [mm(rAt(H * 0.4) + 0.002), mm(stem + H * 0.4)]], 2, 0.24, -0.7), '#ffffff', 0, 0, 0, FLAT));
  if (kind === 2) {
    // a slice of peach on the rim and a sprig of mint floating
    g.add(P(G.cyl(0.04, 0.04, 0.01, 8, Math.PI), '#ffb45a', R - 0.01, H + 0.004, 0, { r: [RIGHT, 0, 0.3] }));
    g.add(P(G.cyl(0.032, 0.032, 0.011, 8, Math.PI), '#ffd78a', R - 0.01, H + 0.004, 0.001, { r: [RIGHT, 0, 0.3], noCast: true }));
    for (const a of [0, 2.1, 4.2]) g.add(P(G.sph(1, 5, 3), K.leaf, -0.02 + Math.cos(a) * 0.014, level + 0.004, 0.01 + Math.sin(a) * 0.014, { s: [0.016, 0.004, 0.009], r: [0, a, 0], noCast: true }));
  }
  return g;
}

/**
 * A stoneware terrine of rillettes sealed with red wax, the wax run down its sides in drips, a
 * string round its neck and a wooden spoon lying across the lid; beside it a little mustard pot
 * with its lid tipped back.
 */
export function eastWaxJar() {
  const g = group();
  g.add(P(turned([[0, 0], [0.1, 0], [0.106, 0.01], [0.108, 0.1], [0.1, 0.13], [0.084, 0.142], [0.084, 0.152], [0, 0.152]], 14), '#e9dcc0'));
  g.add(P(turned([[0.1065, 0.03], [0.1085, 0.03], [0.1085, 0.042], [0.1065, 0.042]], 14), '#4f74b8', 0, 0, 0, FLAT));
  g.add(P(turned([[0.1075, 0.07], [0.1095, 0.07], [0.1095, 0.076], [0.1075, 0.076]], 14), '#4f74b8', 0, 0, 0, FLAT));
  // the wax: a cap over the mouth, rounded, and drips down the shoulder
  g.add(P(turned([[0, 0.15], [0.092, 0.15], [0.095, 0.162], [0.08, 0.178], [0.04, 0.186], [0, 0.188]], 12), K.wax));
  for (const [a, len] of [[0.3, 0.05], [1.4, 0.03], [2.6, 0.065], [3.7, 0.04], [5.0, 0.055]]) {
    const r = 0.096;
    g.add(P(G.cyl(0.008, 0.01, len, 5), K.wax, Math.cos(a) * r, 0.152 - len / 2, Math.sin(a) * r, { r: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] }));
    g.add(ball(0.0105, K.wax, Math.cos(a) * (r + len * 0.33), 0.152 - len, Math.sin(a) * (r + len * 0.33), FLAT, 5, 4));
  }
  g.add(ball(0.012, K.waxLight, -0.03, 0.184, 0.02, FLAT, 5, 3));
  // the string, tied, its two ends hanging
  g.add(P(G.tor(0.093, 0.004, 3, 16), K.straw, 0, 0.142, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(stick(K.straw, [0.06, 0.142, 0.075], [0.075, 0.09, 0.098], 0.005, FLAT), stick(K.straw, [0.065, 0.142, 0.07], [0.098, 0.1, 0.07], 0.005, FLAT));
  // the spoon across the lid
  g.add(stick(K.woodPale, [-0.12, 0.19, -0.03], [0.07, 0.19, 0.01], 0.01));
  g.add(P(G.sph(1, 7, 4), K.woodPale, 0.1, 0.191, 0.016, { s: [0.034, 0.008, 0.024], r: [0, -0.2, 0] }));
  // the mustard pot
  const mx = 0.17;
  const mz = 0.09;
  g.add(P(turned([[0, 0], [0.042, 0], [0.046, 0.01], [0.044, 0.07], [0.038, 0.078], [0, 0.078]], 10), K.china, mx, 0, mz));
  g.add(P(turned([[0.045, 0.03], [0.0465, 0.03], [0.0465, 0.046], [0.045, 0.046]], 10), K.yellow, mx, 0, mz, FLAT));
  g.add(cyl(0.034, 0.034, 0.004, 10, '#e2b028', mx, 0.078, mz, FLAT));
  const lid = group(mx - 0.04, 0.08, mz);
  lid.rotation.z = 1.2;
  lid.add(cyl(0.046, 0.046, 0.008, 10, K.china, 0.042, 0.004, 0), ball(0.009, K.china, 0.042, 0.012, 0, FLAT, 5, 3));
  g.add(lid);
  g.add(stick(K.woodPale, [mx + 0.01, 0.06, mz], [mx + 0.05, 0.13, mz - 0.02], 0.006, FLAT));
  return g;
}

/**
 * What lies about the board: three vine leaves, each its own size and turn, a curl of tendril,
 * walnuts (one cracked open) and the cheese knife, its forked tip yellow from the cheese.
 * `seed` lays them out another way.
 */
export function eastVineLeaves({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 5);
  const lobes = [[0, 0], [0.02, -0.04], [-0.01, -0.07], [0.04, -0.056], [0.066, -0.08], [0.088, -0.044], [0.13, -0.054], [0.118, -0.02], [0.172, 0], [0.118, 0.02], [0.13, 0.054], [0.088, 0.044], [0.066, 0.08], [0.04, 0.056], [-0.01, 0.07], [0.02, 0.04]];
  const greens = [K.leaf, '#5cc443', '#8bc64a', '#c9a23a'];
  for (let i = 0; i < 3; i++) {
    const leaf = group((i - 1) * 0.12 + (Q() - 0.5) * 0.04, 0.002 + i * 0.004, (Q() - 0.5) * 0.1);
    leaf.rotation.set(0, Q() * TAU, 0);
    leaf.scale.setScalar(mm(0.8 + Q() * 0.5));
    leaf.add(P(geo('eastVineLeaf', () => polySlab(lobes, 0, 0.005)), greens[(i + seed) % greens.length]));
    for (const [tx, tz] of [[0.16, 0], [0.06, -0.07], [0.06, 0.07], [0.12, -0.046], [0.12, 0.046]]) {
      leaf.add(box(Math.hypot(tx, tz), 0.002, 0.004, K.leafDark, tx / 2, 0.0055, tz / 2, { r: [0, -Math.atan2(tz, tx), 0], noCast: true }));
    }
    g.add(leaf);
  }
  const curl = [];
  for (let i = 0; i <= 14; i++) {
    const a = i * 0.62;
    const r = 0.045 - i * 0.0026;
    curl.push([mm(0.2 + Math.cos(a) * r), 0.006, mm(0.04 + Math.sin(a) * r)]);
  }
  g.add(P(bar([[0.12, 0.006, 0.07], ...curl], 0.003, { sides: 3, seg: 40 }), K.leafDark, 0, 0, 0, FLAT));
  // walnuts
  for (const [x, z, open] of [[-0.06, 0.13, 0], [0.0, 0.16, 0], [0.06, 0.13, 1]]) {
    if (!open) {
      g.add(P(G.dod(0.026), '#b07a48', x, 0.024, z, { s: [1, 0.9, 1.15], r: [0, x * 9, 0] }));
      g.add(box(0.002, 0.044, 0.056, '#8a5a34', x, 0.024, z, { r: [0, x * 9, 0], noCast: true }));
    } else {
      for (const side of [-1, 1]) g.add(P(G.dome(0.026, 7, 3), '#b07a48', x + side * 0.03, 0.001, z + side * 0.01, { r: [Math.PI, 0, 0], s: [1, 0.9, 1.15] }));
      g.add(P(G.dod(0.016), '#e8c48a', x, 0.014, z + 0.04, FLAT));
    }
  }
  // the cheese knife: a pale wooden handle, a blade with holes and a forked tip
  const kx = -0.02;
  const kz = -0.12;
  g.add(P(turned([[0, 0], [0.013, 0], [0.016, 0.04], [0.013, 0.09], [0, 0.094]], 7), K.woodPale, kx - 0.13, 0.016, kz, { r: [0, 0, -RIGHT] }));
  g.add(P(geo('eastCheeseBlade', () => polySlab([[-0.035, -0.016], [0.1, -0.022], [0.13, -0.014], [0.12, -0.004], [0.14, 0.004], [0.12, 0.012], [0.13, 0.02], [0.1, 0.022], [-0.035, 0.014]], 0, 0.004)), K.steel, kx, 0.006, kz));
  for (const x of [0.02, 0.06]) g.add(cyl(0.007, 0.007, 0.006, 6, K.steelDark, kx + x, 0.007, kz, FLAT));
  g.add(P(G.dod(0.008), '#ffd257', kx + 0.13, 0.014, kz + 0.01, FLAT));
  return g;
}

const COAT = {
  ginger: [K.ginger, K.gingerDark, '#fff1e0'],
  tabby: [K.tabby, K.tabbyDark, '#efe6dc'],
  sooty: [K.sooty, '#241f2b', '#fffaf0'],
  cream: ['#f6e2bf', '#d9b98a', '#fffaf0'],
};

/**
 * A cat asleep, curled nose to tail, about 0.12 across (as large as a pigeon is small): its tail
 * wrapped round it, the tip of which twitches now and then, its flank rising as it breathes, one
 * ear turning at a sound. `coat` ginger, tabby, sooty or cream; `s` for a cat on a still life.
 */
export function eastCatNap({ coat = 'ginger', seed = 0 } = {}) {
  const g = group();
  const [fur, dark, belly] = COAT[coat] || COAT.ginger;
  const body = live(group());
  body.add(P(G.sph(1, 9, 6), fur, 0, 0.03, 0, { s: [0.06, 0.034, 0.046] }));
  body.add(P(G.sph(1, 7, 5), belly, 0.014, 0.024, 0.03, { s: [0.04, 0.02, 0.02], noCast: true }));
  if (coat === 'tabby' || coat === 'ginger') {
    for (const x of [-0.03, -0.01, 0.012]) body.add(P(G.sph(1, 6, 3), dark, x, 0.055, -0.004, { s: [0.007, 0.009, 0.044], r: [0, 0, 0.3], noCast: true }));
  }
  g.add(body);
  // the head, tucked against the front paws on the +x side, eyes shut
  g.add(ball(0.03, fur, 0.052, 0.03, 0.026, null, 8, 6));
  g.add(P(G.sph(1, 6, 4), belly, 0.068, 0.022, 0.044, { s: [0.016, 0.012, 0.012], noCast: true }));
  g.add(ball(0.004, '#ff9fb4', 0.074, 0.028, 0.054, FLAT, 4, 3));
  for (const side of [-1, 1]) g.add(box(0.012, 0.0025, 0.003, '#3a2a2a', 0.06 + side * 0.012, 0.037, 0.051, { r: [0, -0.5, side * 0.3], noCast: true }));
  g.add(P(G.cone(0.011, 0.024, 4), fur, 0.034, 0.058, 0.02, { r: [0, 0.3, 0.35] }));
  const ear = live(group(0.062, 0.054, 0.012));
  ear.add(P(G.cone(0.011, 0.024, 4), fur, 0, 0.008, 0, { r: [0, 0.3, -0.3] }));
  g.add(ear);
  for (const x of [0.07, 0.05]) g.add(P(G.sph(1, 5, 3), belly, x, 0.008, 0.05, { s: [0.012, 0.008, 0.016], noCast: true }));
  // the tail, round the far side and over the paws; its tip moves
  g.add(P(bar([[-0.05, 0.016, 0.02], [-0.06, 0.016, -0.03], [-0.01, 0.014, -0.055], [0.04, 0.014, -0.04]], 0.011, { sides: 5, seg: 12 }), fur));
  const tip = live(group(0.04, 0.014, -0.04));
  tip.add(P(bar([[0, 0, 0], [0.03, 0.002, 0.01], [0.05, 0.004, 0.03]], 0.0095, { sides: 5, seg: 6 }), dark));
  g.add(tip);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed * 1.7;
    body.scale.set(1, 1 + Math.sin(t * 1.4) * 0.05, 1 + Math.sin(t * 1.4) * 0.02);
    const twitch = hump(t % 5.3, 0, 0.6);
    tip.rotation.y = Math.sin(t * 14) * 0.4 * twitch;
    ear.rotation.y = hump((t + 2) % 7.1, 0, 0.5) * 0.8;
  };
  return still(g);
}

/**
 * A crate of bottles fetched from the cellar, or (odd seeds) a demijohn in its wicker coat.
 * The crate: slatted, rope handles, six bottles standing in straw and the seventh gone, a
 * cobweb in one corner. The demijohn: a round green belly in plaited wicker, a cork tied down,
 * a funnel resting on its neck.
 */
export function eastBottleCrate({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 9);
  if (Math.abs(Math.round(seed)) % 2 === 0) {
    const W = 0.3;
    const D = 0.22;
    const H = 0.12;
    g.add(box(W - 0.01, 0.012, D - 0.01, K.woodDark, 0, 0.006, 0));
    for (const sz of [-1, 1]) for (const y of [0.03, 0.08]) g.add(box(W, 0.038, 0.012, K.woodPale, 0, y, sz * (D / 2 - 0.006)));
    for (const sx of [-1, 1]) {
      g.add(box(0.012, H, D - 0.024, K.woodPale, sx * (W / 2 - 0.006), H / 2, 0));
      g.add(P(G.tor(0.022, 0.005, 3, 8, Math.PI), K.straw, sx * (W / 2 + 0.001), H - 0.03, 0, { r: [0, RIGHT, 0], noCast: true }));
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.016, H + 0.006, 0.016, K.wood, sx * (W / 2 - 0.004), (H + 0.006) / 2, sz * (D / 2 - 0.004)));
    g.add(box(W - 0.03, 0.02, D - 0.03, K.straw, 0, H - 0.03, 0, FLAT));
    for (let i = 0; i < 9; i++) g.add(box(0.05, 0.004, 0.006, i % 2 ? K.strawDark : K.straw, (Q() - 0.5) * (W - 0.05), H - 0.018, (Q() - 0.5) * (D - 0.05), { r: [Q(), Q() * 3, 0], noCast: true }));
    const slots = [[-0.09, -0.05], [0, -0.05], [0.09, -0.05], [-0.09, 0.05], [0, 0.05], [0.09, 0.05]];
    const gone = Math.floor(Q() * 6);
    const pale = Math.floor(Q() * 6);
    const tops = slots.map(() => pick(Q, [K.rouge, K.rouge, K.brass, K.navy, K.wax]));
    slots.forEach(([x, z], i) => {
      if (i === gone) {
        // the one that went up to the table; on some crates another lies in front, put down to fetch it
        if (seed % 4 === 2) {
          g.add(P(turned([[0, 0], [0.034, 0], [0.036, 0.13], [0.03, 0.158], [0.014, 0.18], [0.013, 0.22], [0, 0.22]], 8), '#c98a3a', -0.11, 0.036, D / 2 + 0.05, { r: [0, 0.2, -RIGHT] }));
          g.add(cyl(0.0145, 0.0145, 0.036, 8, K.brass, 0.105, 0.036, D / 2 + 0.006, { r: [0, 0.2, -RIGHT], noCast: true }));
        }
        return;
      }
      const glassC = i === pale ? '#c9d88a' : K.bottle;
      g.add(P(turned([[0, 0], [0.034, 0], [0.036, 0.13], [0.03, 0.158], [0.014, 0.18], [0.013, 0.22], [0, 0.22]], 8), glassC, x, 0.012, z));
      g.add(cyl(0.0145, 0.0145, 0.036, 8, tops[i], x, 0.212, z, FLAT));
    });
    // a cobweb in the far corner
    g.add(P(geo('eastWeb', () => polySlab([[0, 0], [0.06, 0], [0.05, 0.03], [0, 0.06]], 0, 0.001)), mat('#ffffff', { transparent: true, opacity: 0.45, depthWrite: false }), -W / 2 + 0.002, H + 0.007, -D / 2 + 0.002, FLAT));
  } else {
    // the demijohn
    const prof = [[0, 0], [0.08, 0], [0.12, 0.03], [0.135, 0.09], [0.12, 0.16], [0.07, 0.2], [0.032, 0.215], [0.028, 0.26], [0.034, 0.268], [0, 0.268]];
    g.add(P(turned(prof, 12), '#4f9a6a'));
    // the wicker: bands round the belly, and the rods up its side
    for (const [y, r] of [[0.02, 0.105], [0.06, 0.13], [0.1, 0.136], [0.14, 0.127]]) g.add(P(G.tor(r, 0.008, 3, 14), y % 0.04 ? K.straw : K.strawDark, 0, y, 0, { r: [RIGHT, 0, 0] }));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      g.add(stick(K.strawDark, [Math.cos(a) * 0.085, 0.004, Math.sin(a) * 0.085], [Math.cos(a) * 0.127, 0.15, Math.sin(a) * 0.127], 0.008, FLAT));
    }
    g.add(P(G.tor(0.022, 0.006, 3, 10), K.straw, 0.1, 0.2, 0, { r: [0, 0, 0.6], noCast: true }));
    g.add(cyl(0.024, 0.02, 0.03, 8, K.cork, 0, 0.278, 0));
    g.add(P(G.tor(0.03, 0.003, 3, 10), K.night, 0, 0.27, 0, { r: [RIGHT, 0, 0], noCast: true }));
    // the funnel, set down beside it
    g.add(P(turned([[0.006, 0], [0.01, 0], [0.01, 0.03], [0.05, 0.08], [0.046, 0.082], [0.006, 0.032]], 9), K.steelDark, 0.17, 0, 0.04));
  }
  return g;
}

/**
 * The cellar door in the old wine store's wall, along X, standing at the north edge of the quay:
 * a stretch of stone wall with a coping, a round-arched door down to the cellar with one leaf
 * open on the dark (the cool coming out of it), a lantern over it, a rack of empty bottles drying
 * on a stand beside it, and at the foot of the wall a mouse hole, out of which a mouse looks now
 * and then and goes back in.
 */
export function eastCellarDoor({ length = 1.0 } = {}) {
  const g = group();
  const L = length;
  const H = 0.36;
  const D = 0.08;
  const DOOR = [0.12, 0.2, 0.1];
  // the wall, with the arch cut through it, and the dark inside
  g.add(P(pierced(L, H, D, [[DOOR[0], 0, DOOR[1], DOOR[2], 1]]), K.stone, 0, 0, -D / 2));
  g.add(box(DOOR[1] + 0.02, DOOR[2] + 0.12, 0.01, K.night, DOOR[0], (DOOR[2] + 0.12) / 2, -D / 2 + 0.014, FLAT));
  g.add(box(DOOR[1] + 0.02, DOOR[2] + 0.12, 0.006, K.stoneShade, DOOR[0], (DOOR[2] + 0.12) / 2, -D / 2 + 0.003));
  // the steps going down, seen through the door
  for (let i = 0; i < 3; i++) g.add(box(DOOR[1], 0.012, 0.022, tone(K.stoneDark, -0.25 - i * 0.12), DOOR[0], 0.012 - i * 0.004, -0.01 - i * 0.022, FLAT));
  // coping, plinth and dressed stones
  g.add(box(L + 0.02, 0.022, D + 0.024, K.stoneShade, 0, H + 0.011, 0));
  g.add(P(frustum(L + 0.02, D + 0.024, L - 0.01, 0.03, 0.02), K.stoneDark, 0, H + 0.022, 0));
  g.add(box(L + 0.012, 0.03, D + 0.012, K.stoneDark, 0, 0.015, 0));
  const Q = rng(31);
  for (let i = 0; i < 14; i++) {
    const x = -L / 2 + 0.05 + Q() * (L - 0.1);
    if (Math.abs(x - DOOR[0]) < 0.16) continue;
    g.add(box(0.06 + Q() * 0.04, 0.03, 0.004, Q() > 0.5 ? K.stoneShade : '#f6e8cc', mm(x), mm(0.06 + Q() * 0.26), D / 2 + 0.001, FLAT));
  }
  // the stone band round the arch, its keystone, and a vine climbing the wall over the door
  g.add(P(G.tor(DOOR[1] / 2 + 0.014, 0.014, 4, 12, Math.PI), K.stoneShade, DOOR[0], DOOR[2], D / 2, { s: [1, 1, 0.5] }));
  g.add(P(frustum(0.03, 0.014, 0.04, 0.014, 0.04), K.stoneDark, DOOR[0], DOOR[2] + DOOR[1] / 2 - 0.004, D / 2 + 0.004));
  const vx = DOOR[0] - 0.2;
  g.add(P(bar([[vx, 0, D / 2 + 0.012], [vx + 0.02, 0.12, D / 2 + 0.012], [vx - 0.01, 0.24, D / 2 + 0.012], [vx + 0.06, 0.32, D / 2 + 0.012], [DOOR[0], 0.33, D / 2 + 0.012], [DOOR[0] + 0.2, 0.31, D / 2 + 0.012]], 0.008, { sides: 4, seg: 30 }), K.woodDark));
  const VQ = rng(7);
  for (let i = 0; i < 11; i++) {
    const k = i / 10;
    const x = k < 0.4 ? vx + 0.01 + VQ() * 0.03 : vx + (k - 0.3) * 0.55;
    const y = k < 0.4 ? 0.1 + k * 0.5 : 0.31 + VQ() * 0.05;
    g.add(P(G.ico(0.028 + VQ() * 0.012, 0), VQ() > 0.4 ? K.leaf : K.leafDark, mm(x), mm(y), D / 2 + 0.02, { s: [1, 0.8, 0.5], r: [VQ(), VQ(), 0] }));
  }
  for (const [x, y] of [[vx + 0.12, 0.28], [DOOR[0] + 0.12, 0.27]]) {
    for (const [dx, dy] of [[0, 0], [0.012, -0.004], [-0.012, -0.004], [0, -0.016], [0.006, -0.026]]) g.add(ball(0.0085, '#7a48b8', x + dx, y + dy, D / 2 + 0.03, FLAT, 5, 4));
  }
  // the door leaves: one shut, one open toward +z
  g.add(box(DOOR[1] / 2 - 0.004, DOOR[2] + 0.07, 0.012, K.oak, DOOR[0] - DOOR[1] / 4, (DOOR[2] + 0.07) / 2, -0.01));
  const leaf = group(DOOR[0] + DOOR[1] / 2, 0, D / 2);
  leaf.rotation.y = 1.9;
  leaf.add(box(DOOR[1] / 2 - 0.004, DOOR[2] + 0.07, 0.012, K.oak, -DOOR[1] / 4, (DOOR[2] + 0.07) / 2, 0));
  for (const y of [0.04, 0.14]) leaf.add(box(DOOR[1] / 2 - 0.01, 0.01, 0.004, K.iron, -DOOR[1] / 4, y, 0.008, FLAT));
  leaf.add(ball(0.006, K.brass, -DOOR[1] / 2 + 0.02, 0.1, 0.01, FLAT, 5, 3));
  g.add(leaf);
  // the lantern on its bracket
  const lx = DOOR[0] - 0.16;
  g.add(stick(K.iron, [lx, 0.27, D / 2], [lx, 0.27, D / 2 + 0.05], 0.006, FLAT));
  g.add(box(0.03, 0.042, 0.03, lampMat(), lx, 0.24, D / 2 + 0.05, FLAT));
  g.add(P(G.cone(0.026, 0.024, 4), K.iron, lx, 0.272, D / 2 + 0.05, { r: [0, Math.PI / 4, 0], noCast: true }));
  g.add(box(0.034, 0.006, 0.034, K.iron, lx, 0.218, D / 2 + 0.05, FLAT));
  // the bottle tree: a spiked iron stand with empty bottles upside down on it
  const bx = DOOR[0] + 0.28;
  const bz = D / 2 + 0.08;
  g.add(cyl(0.008, 0.008, 0.26, 5, K.iron, bx, 0.13, bz), cyl(0.05, 0.06, 0.014, 8, K.iron, bx, 0.007, bz));
  for (let tier = 0; tier < 3; tier++) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + tier * 0.6;
      const r = 0.07 - tier * 0.014;
      const y = 0.06 + tier * 0.065;
      g.add(stick(K.iron, [bx, y - 0.01, bz], [bx + Math.cos(a) * r, y + 0.02, bz + Math.sin(a) * r], 0.004, FLAT));
      if ((i + tier) % 3 === 1) continue;
      g.add(P(turned([[0, 0], [0.006, 0], [0.007, 0.03], [0.018, 0.045], [0.02, 0.09], [0, 0.09]], 6), (i + tier) % 2 ? '#6fae84' : '#c9d88a', bx + Math.cos(a) * r, y - 0.05, bz + Math.sin(a) * r, { r: [0, 0, 0] }));
    }
  }
  // the mouse hole at the foot of the wall, west of the door, and its mouse
  const hx = -L / 2 + 0.18;
  g.add(P(geo('eastMouseHole', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.028, 0);
    s.lineTo(-0.028, 0.02);
    s.absarc(0, 0.02, 0.028, Math.PI, 0, true);
    s.lineTo(0.028, 0);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 6 });
  }), '#1d1a26', hx, 0.03, D / 2 + 0.006, FLAT));
  const mouse = live(group(hx, 0.03, D / 2 + 0.004));
  mouse.add(ball(0.016, '#9a9aa8', 0, 0.014, 0, null, 7, 5), ball(0.005, '#ff9fc4', 0, 0.014, 0.017, FLAT, 4, 3));
  for (const s of [-1, 1]) mouse.add(cyl(0.009, 0.009, 0.003, 8, '#ffb9cf', s * 0.012, 0.03, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (const s of [-1, 1]) mouse.add(ball(0.0025, '#1d1a26', s * 0.006, 0.02, 0.014, FLAT, 4, 3));
  g.add(mouse);
  g.userData.tick = (env, ph = 0) => {
    const t = (env.t + ph * 3) % 9;
    const out = hump(t, 2, 5.5);
    mouse.position.z = D / 2 - 0.006 + Math.min(1, out * 1.6) * 0.018;
    mouse.rotation.y = out > 0.6 ? Math.sin(t * 5) * 0.4 : 0;
    mouse.visible = out > 0.05;
  };
  return still(g);
}

// ================================================================ the Jardin des Plantes

/**
 * Botanist's labels: up to four white enamel plates on iron stakes along X, each leaning back
 * as far as its stake was pushed in, each with its own coloured band (the family of the plant:
 * no writing), a tuft of the plant at its foot, and on one stake a snail on its way up, which
 * takes all day about it.
 */
export function eastPlantLabels({ n = 3, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 13);
  const count = Math.max(1, Math.min(4, Math.round(n)));
  let snailAt = null;
  for (let i = 0; i < count; i++) {
    const x = mm((i - (count - 1) / 2) * 0.09 + (Q() - 0.5) * 0.02);
    const z = mm((Q() - 0.5) * 0.04);
    const h = mm(0.05 + Q() * 0.025);
    const lean = (Q() - 0.5) * 0.2;
    g.add(box(0.005, h, 0.005, K.iron, x, h / 2, z, { r: [0, 0, lean] }));
    const plate = group(x - Math.sin(lean) * h, h, z);
    plate.rotation.set(-0.7 - Q() * 0.3, (Q() - 0.5) * 0.4, lean);
    plate.add(box(0.044, 0.028, 0.004, K.paper, 0, 0, 0));
    plate.add(box(0.048, 0.032, 0.002, K.iron, 0, 0, -0.002, FLAT));
    plate.add(box(0.044, 0.007, 0.0015, pick(Q, [K.red, K.blue, K.green, K.yellow, K.violet]), 0, 0.009, 0.0025, FLAT));
    g.add(plate);
    g.add(P(G.ico(0.02, 0), pick(Q, [K.leaf, K.leafDark, K.moss]), x, 0.012, z + 0.03, { s: [1.2, 0.7, 1] }));
    if (i === 1 || count === 1) snailAt = [x, z, h];
  }
  // the snail, on the second stake
  const snail = live(group(snailAt[0] + 0.005, 0, snailAt[1]));
  snail.add(P(G.tor(0.006, 0.0045, 4, 8), '#c98a4a', 0.004, 0.007, 0, { r: [0, RIGHT, 0] }));
  snail.add(ball(0.004, '#e0b880', 0.004, 0.007, 0, FLAT, 4, 3));
  snail.add(box(0.004, 0.018, 0.005, '#cfd8a0', 0.001, 0, 0, FLAT));
  for (const s of [-1, 1]) snail.add(box(0.0015, 0.008, 0.0015, '#cfd8a0', 0.001, 0.012, s * 0.002, { r: [s * 0.4, 0, 0], noCast: true }));
  g.add(snail);
  g.userData.tick = (env, ph = 0) => {
    const k = (Math.sin((env.t + ph * 9 + seed * 3) * 0.05) + 1) / 2;
    snail.position.y = 0.01 + k * (snailAt[2] - 0.03);
  };
  return still(g);
}

/** One flamingo standing at the origin, facing +z: `pose` 0 on one leg, 1 head under its wing, 2 feeding (no neck: the feeder's neck moves). */
function flamingoParts(pose) {
  const PINK = '#ff8fb0';
  const DEEP = '#f2668f';
  const parts = [];
  const legs = pose === 0 ? [0] : [-1, 1];
  for (const s of legs) {
    parts.push(box(0.004, 0.11, 0.004, DEEP, s * 0.008, 0.055, 0));
    parts.push(box(0.012, 0.003, 0.016, DEEP, s * 0.008, 0.0015, 0.004, FLAT));
  }
  if (pose === 0) {
    // the other leg folded up under it, knee forward
    parts.push(stick(DEEP, [0.008, 0.108, 0], [0.012, 0.085, 0.02], 0.004, FLAT), stick(DEEP, [0.012, 0.085, 0.02], [0.009, 0.104, -0.012], 0.004, FLAT));
  }
  parts.push(P(G.sph(1, 8, 5), PINK, 0, 0.13, -0.005, { s: [0.03, 0.026, 0.05], r: [0.15, 0, 0] }));
  parts.push(P(G.cone(0.016, 0.04, 5), DEEP, 0, 0.132, -0.06, { r: [-1.9, 0, 0] }));
  parts.push(P(G.sph(1, 6, 4), DEEP, 0, 0.138, -0.02, { s: [0.031, 0.018, 0.036], noCast: true }));
  if (pose === 1) {
    // neck laid back along its body, head tucked in on top
    parts.push(P(bar([[0, 0.15, 0.03], [0, 0.18, 0.026], [0, 0.17, -0.005]], 0.008, { sides: 4, seg: 6 }), PINK));
    parts.push(ball(0.013, PINK, 0.012, 0.162, -0.01, null, 6, 4));
  } else if (pose === 0) {
    // the S of its neck, the bent bill
    parts.push(P(bar([[0, 0.145, 0.035], [0, 0.19, 0.045], [0, 0.23, 0.01], [0, 0.26, 0.025]], 0.0075, { sides: 4, seg: 10 }), PINK));
    parts.push(ball(0.012, PINK, 0, 0.265, 0.032, null, 6, 4));
    parts.push(P(G.cone(0.006, 0.026, 4), '#fff1e6', 0, 0.258, 0.052, { r: [2.2, 0, 0], noCast: true }));
    parts.push(P(G.cone(0.0045, 0.012, 4), '#2a2430', 0, 0.248, 0.061, { r: [2.6, 0, 0], noCast: true }));
  }
  return parts;
}

/**
 * The flamingos of the menagerie in their pond: an oval of water with a pebble edge and a reedy
 * end, three birds in it, one asleep on one leg, one with its head under its wing, and one that
 * keeps putting its head down into the water and bringing it up again. A duck goes round.
 */
export function eastFlamingos({ seed = 0 } = {}) {
  const g = group();
  const RX = 0.22;
  const RZ = 0.14;
  const rim = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    rim.push([mm(Math.cos(a) * RX * (1 + Math.sin(a * 3) * 0.05)), mm(Math.sin(a) * RZ * (1 + Math.cos(a * 2) * 0.06))]);
  }
  g.add(P(geo('eastFlamPondEdge', () => polySlab(rim.map(([x, z]) => [mm(x * 1.12), mm(z * 1.16)]), 0, 0.01, true)), '#d9cfb4'));
  g.add(P(geo('eastFlamPond', () => polySlab(rim, 0.004, 0.009, true)), waterMat(), 0, 0, 0, FLAT));
  const Q = rng(seed + 3);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + Q() * 0.2;
    g.add(P(G.dod(mm(0.012 + Q() * 0.008)), Q() > 0.5 ? '#c4bcab' : '#efe6d2', mm(Math.cos(a) * RX * 1.08), 0.008, mm(Math.sin(a) * RZ * 1.1), { s: [1, 0.6, 1], noCast: true }));
  }
  // reeds and an iris at the west end
  for (let i = 0; i < 7; i++) {
    const x = -RX * 0.85 + Q() * 0.06;
    const z = (Q() - 0.5) * RZ;
    const h = 0.06 + Q() * 0.06;
    g.add(box(0.004, h, 0.004, K.green, mm(x), mm(h / 2), mm(z), { r: [Q() * 0.3 - 0.15, 0, Q() * 0.3 - 0.15], noCast: true }));
    if (i % 3 === 0) g.add(box(0.008, 0.022, 0.008, '#8a5330', mm(x), mm(h - 0.01), mm(z), FLAT));
  }
  g.add(P(G.cone(0.01, 0.02, 4), K.violet, -RX * 0.7, 0.06, RZ * 0.4, FLAT));
  // the birds; the feeder's neck is a part of its own
  g.add(...put(flamingoParts(0), 0.06, 0.008, -0.05, -0.4));
  g.add(...put(flamingoParts(1), -0.06, 0.008, -0.02, 0.9));
  const feeder = group(0.02, 0.008, 0.06);
  feeder.rotation.y = 2.2;
  feeder.add(...flamingoParts(2));
  const neck = live(group(0, 0.145, 0.035));
  neck.add(P(bar([[0, 0, 0], [0, 0.04, 0.012], [0, 0.07, 0.006], [0, 0.088, 0.02]], 0.0075, { sides: 4, seg: 8 }), '#ff8fb0'));
  neck.add(ball(0.012, '#ff8fb0', 0, 0.09, 0.026, null, 6, 4));
  neck.add(P(G.cone(0.006, 0.026, 4), '#fff1e6', 0, 0.082, 0.046, { r: [2.2, 0, 0], noCast: true }));
  feeder.add(neck);
  g.add(feeder);
  const ripple = live(P(geo('eastRipple', () => new THREE.RingGeometry(0.7, 1, 12).rotateX(-RIGHT)), mat('#e6f8ff', { transparent: true, opacity: 0.7, depthWrite: false }), 0, 0.0135, 0, FLAT));
  g.add(ripple);
  const duck = fuse('eastFlamDuck', () => [
    P(G.sph(1, 6, 4), '#9a7a56', 0, 0.012, 0, { s: [0.024, 0.014, 0.016] }),
    ball(0.01, '#2f8a5a', 0.018, 0.028, 0, null, 5, 4),
    box(0.01, 0.004, 0.008, K.orange, 0.03, 0.026, 0, FLAT),
  ]);
  g.add(duck);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 4 + seed;
    // down, a while under, up and a look round
    const c = ((t % 6) + 6) % 6;
    const dip = smooth(c / 0.8) * (1 - smooth((c - 2.6) / 0.7));
    neck.rotation.x = dip * 2.3;
    ripple.visible = dip > 0.8;
    ripple.position.set(0.02 + Math.sin(2.2) * 0.13, 0.0135, 0.06 + Math.cos(2.2) * 0.13);
    ripple.scale.setScalar(0.012 + (((t * 0.7) % 1) + 1) % 1 * 0.03);
    const a = t * 0.25;
    duck.position.set(Math.cos(a) * RX * 0.62, 0.006, Math.sin(a) * RZ * 0.55);
    duck.rotation.y = -a;
  };
  return still(g);
}

/**
 * A giant tortoise of the menagerie in its paddock: a high-domed shell of raised plates, a
 * wrinkled neck that stretches, slowly, toward the lettuce a child holds over the low fence,
 * bites, and draws back. The fence is chestnut paling, the paddock sand.
 */
export function eastTortoise() {
  const g = group();
  g.add(P(geo('eastTortSand', () => polySlab([[-0.17, -0.12], [0.17, -0.12], [0.18, 0.12], [-0.18, 0.12]], 0, 0.006)), '#ecd6a4'));
  for (const [ax, az, bx, bz] of [[-0.18, 0.13, 0.18, 0.13], [-0.18, -0.12, -0.18, 0.13], [0.18, -0.12, 0.18, 0.13]]) {
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.round(len / 0.026);
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      g.add(box(0.008, 0.05 + (i % 2) * 0.008, 0.004, K.woodDark, mm(ax + (bx - ax) * k), 0.027, mm(az + (bz - az) * k), { r: [0, Math.atan2(bx - ax, bz - az) + RIGHT, 0] }));
    }
    g.add(stick(K.night, [ax, 0.035, az], [bx, 0.035, bz], 0.003, FLAT));
  }
  // the tortoise, facing +z
  const T = group(0, 0.006, -0.01);
  T.add(P(turned([[0, 0], [0.1, 0], [0.108, 0.012], [0.1, 0.04], [0.08, 0.07], [0.048, 0.088], [0, 0.094]], 10), '#7a6a4e', 0, 0.014, 0, { s: [1, 1, 1.2] }));
  T.add(P(turned([[0.104, 0], [0.112, 0], [0.112, 0.012], [0.104, 0.016]], 10), '#5f5240', 0, 0.01, 0, { s: [1, 1, 1.2], noCast: true }));
  // the plates of the shell, raised a little, each with a paler middle
  for (const [a, r, y] of [[0, 0, 0.094], [0.4, 0.05, 0.08], [1.6, 0.052, 0.08], [2.8, 0.05, 0.08], [4.0, 0.052, 0.08], [5.2, 0.05, 0.08], [0.9, 0.085, 0.045], [2.2, 0.088, 0.045], [3.4, 0.086, 0.045], [4.6, 0.088, 0.045], [5.8, 0.085, 0.045]]) {
    const px = Math.sin(a) * r;
    const pz = Math.cos(a) * r * 1.2;
    const tip = r === 0 ? 0 : r > 0.07 ? 1.0 : 0.55;
    T.add(P(G.cyl(0.028, 0.03, 0.006, 6), '#8f7d5c', mm(px), mm(0.014 + y - 0.001), mm(pz), { r: [Math.cos(a) * tip, 0, -Math.sin(a) * tip], noCast: true }));
    T.add(P(G.cyl(0.014, 0.016, 0.007, 6), '#a89470', mm(px), mm(0.014 + y), mm(pz), { r: [Math.cos(a) * tip, 0, -Math.sin(a) * tip], noCast: true }));
  }
  for (const [x, z] of [[-0.08, 0.08], [0.08, 0.08], [-0.08, -0.08], [0.08, -0.08]]) T.add(P(G.cyl(0.022, 0.026, 0.03, 6), '#8a8470', x, 0.015, z));
  T.add(P(G.cone(0.014, 0.03, 4), '#8a8470', 0, 0.02, -0.13, { r: [-RIGHT - 0.3, 0, 0], noCast: true }));
  const neck = live(group(0, 0.04, 0.11));
  neck.add(P(G.cyl(0.02, 0.024, 0.05, 6), '#8a8470', 0, 0, 0.02, { r: [RIGHT - 0.2, 0, 0] }));
  for (const z of [0.008, 0.022, 0.036]) neck.add(P(G.tor(0.021, 0.003, 3, 8), '#76705e', 0, 0.002, z, FLAT));
  const head = group(0, 0.008, 0.05);
  head.add(P(G.sph(1, 7, 5), '#8a8470', 0, 0, 0.012, { s: [0.022, 0.018, 0.03] }));
  for (const s of [-1, 1]) head.add(ball(0.004, '#1d1a26', s * 0.016, 0.006, 0.02, FLAT, 4, 3));
  head.add(box(0.026, 0.003, 0.004, '#4f4838', 0, -0.006, 0.04, FLAT));
  neck.add(head);
  T.add(neck);
  g.add(T);
  // the lettuce held over the fence, and the child holding it
  g.add(P(G.ico(0.026, 0), '#9be26a', 0, 0.06, 0.15, { s: [1.2, 0.8, 1] }), P(G.ico(0.018, 0), '#c8f08a', 0.01, 0.07, 0.148, FLAT));
  g.add(...put(folk('#ffcb47', { head: SKIN[1], arms: [[-1, 0.012, -0.01, -0.05], [1, -0.012, -0.01, -0.05]], hair: '#3a2a2a' }), 0, 0, 0.21, Math.PI, 0.72));
  g.userData.tick = (env, ph = 0) => {
    const c = (((env.t + ph * 5) % 8) + 8) % 8;
    const reach = smooth((c - 0.5) / 2.5) * (1 - smooth((c - 5.2) / 1.6));
    neck.position.z = 0.1 + reach * 0.03;
    neck.rotation.x = -0.15 - reach * 0.25;
    head.rotation.x = reach > 0.95 ? Math.abs(Math.sin(c * 9)) * 0.25 : 0;
  };
  return still(g);
}

/**
 * The menagerie's aviary: a round cage of white iron on a stone footing, its bars in a ring, a
 * domed top of ribs meeting under a crown and a gilt weathervane bird. Inside, a dead branch to
 * perch on and the birds: two parrots that sit, a pair of finches that never stop flitting from
 * one side to the other.
 */
export function eastAviary() {
  const g = group();
  const R = 0.15;
  const H = 0.28;
  const N = 16;
  g.add(P(turned([[0, 0], [R + 0.02, 0], [R + 0.02, 0.03], [R + 0.008, 0.036], [0, 0.036]], N), K.stone));
  g.add(P(turned([[0, 0.036], [R - 0.004, 0.036], [R - 0.004, 0.04], [0, 0.04]], N), '#cdb98f', 0, 0, 0, FLAT));
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    g.add(box(0.005, H - 0.036, 0.005, K.paper, mm(Math.cos(a) * R), mm(0.036 + (H - 0.036) / 2), mm(Math.sin(a) * R), FLAT));
  }
  for (const y of [0.1, 0.2]) g.add(P(G.tor(R, 0.0035, 3, N), K.paper, 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.tor(R, 0.007, 3, N), K.paper, 0, H, 0, { r: [RIGHT, 0, 0] }));
  // the dome: ribs from the ring up to the crown
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const pts = [0, 0.3, 0.6, 0.85, 1].map((k) => [mm(Math.cos(a) * R * Math.cos(k * RIGHT * 0.95)), mm(H + Math.sin(k * RIGHT) * 0.13), mm(Math.sin(a) * R * Math.cos(k * RIGHT * 0.95))]);
    g.add(P(bar(pts, 0.004, { sides: 3, seg: 12 }), K.paper, 0, 0, 0, FLAT));
  }
  g.add(P(turned([[0, 0], [0.022, 0], [0.026, 0.012], [0.012, 0.03], [0.005, 0.05], [0, 0.056]], 8), K.paper, 0, H + 0.12, 0));
  g.add(box(0.003, 0.03, 0.003, K.iron, 0, H + 0.19, 0, FLAT));
  g.add(P(G.sph(1, 6, 4), gold(), 0, H + 0.21, 0, { s: [0.02, 0.01, 0.008], noCast: true }));
  g.add(P(G.cone(0.008, 0.016, 3), gold(), -0.022, H + 0.214, 0, { r: [0, 0, RIGHT], noCast: true }));
  // the branch, and the parrots on it
  g.add(P(bar([[-0.02, 0.04, 0.01], [0.0, 0.12, 0.0], [0.05, 0.17, -0.02]], 0.008, { sides: 4, seg: 8 }), K.woodDark));
  g.add(P(bar([[0.0, 0.12, 0.0], [-0.07, 0.16, 0.03]], 0.006, { sides: 4 }), K.woodDark));
  g.add(P(bar([[0.02, 0.15, -0.01], [0.08, 0.21, 0.04]], 0.005, { sides: 4 }), K.woodDark));
  for (const [x, y, z, body, head, turn] of [[0.045, 0.165, -0.02, K.red, K.yellow, 0.3], [-0.062, 0.153, 0.028, K.blue, K.yellow, -0.5]]) {
    const parrot = group(x, y, z);
    parrot.rotation.y = turn;
    parrot.add(P(G.sph(1, 6, 4), body, 0, 0.022, 0, { s: [0.016, 0.024, 0.016] }));
    parrot.add(ball(0.013, head, 0, 0.05, 0.004, null, 6, 4));
    parrot.add(P(G.cone(0.006, 0.012, 4), K.night, 0, 0.046, 0.016, { r: [2.2, 0, 0], noCast: true }));
    parrot.add(box(0.008, 0.04, 0.006, body, 0, 0.0, -0.012, { r: [-0.3, 0, 0], noCast: true }));
    g.add(parrot);
  }
  const up = fuse('eastFinchesUp', () => [-1, 1].flatMap((s) => [
    P(G.sph(1, 5, 4), s > 0 ? K.yellow : '#ff8a5c', s * 0.016, 0, 0, { s: [0.009, 0.008, 0.014] }),
    box(0.026, 0.002, 0.008, s > 0 ? '#e0a92a' : '#d96a3c', s * 0.016, 0.006, 0, { r: [0, 0, 0.5], noCast: true }),
  ]));
  const down = fuse('eastFinchesDown', () => [-1, 1].flatMap((s) => [
    P(G.sph(1, 5, 4), s > 0 ? K.yellow : '#ff8a5c', s * 0.016, 0, 0, { s: [0.009, 0.008, 0.014] }),
    box(0.026, 0.002, 0.008, s > 0 ? '#e0a92a' : '#d96a3c', s * 0.016, -0.004, 0, { r: [0, 0, -0.4], noCast: true }),
  ]));
  const finches = ghost(live(group()));
  finches.add(up, down);
  g.add(finches);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t * 0.9 + ph * 2;
    const k = (Math.sin(t * 1.3) + 1) / 2;
    finches.position.set(lerp(-0.08, 0.08, k), 0.2 + Math.abs(Math.sin(t * 2.6)) * 0.03, Math.sin(t * 2.1) * 0.05);
    finches.rotation.y = Math.cos(t * 1.3) > 0 ? RIGHT : -RIGHT;
    const a = Math.floor(env.t * 10) % 2 === 0;
    up.visible = a;
    down.visible = !a;
  };
  return still(g);
}

// ================================================================ the Gare de Lyon: the last train, mended

const at = { x: 0, y: 0, z: 0, heading: 0 };

/**
 * The little scene of the station, as finalesCentre.js has it, but built with the fine train of
 * parisBuildings.js (that file still imported the plain one from parisMore.js), its home a
 * little further in from the east edge so that the engine stands whole. This file loads after
 * finalesCentre.js, so this kind wins.
 *
 * The blue train on the south track: when the face is finished it pulls out to the east, and
 * somebody comes running down the platform a moment too late: he hops with rage and his suitcase
 * bursts. The next train rolls in, he gets on, and `every` seconds after the first it leaves
 * without the next one who is late.
 */
export function lastTrain({ every = 16 } = {}) {
  const g = group();
  const Z = 0.33;
  const HOME = 0.62;
  // the fine train, without its own chimney puffs (live, they would freeze in the fused figure):
  // the scene has its own steam
  const train = ghost(fuse('eastTrain|blue|2', () => buildTrain({ color: '#3a6fd4', cars: 2 }).children.filter((m) => m.isMesh && !m.userData.live)));
  train.position.set(HOME, 0.005, Z);
  g.add(train);
  const steam = ghost(live(P(G.sph(1, 8, 6), mat('#ffffff', { transparent: true, opacity: 0.72, depthWrite: false }), HOME + 0.3, 0.2, Z, FLAT)));
  steam.receiveShadow = false;
  steam.visible = false;
  g.add(steam);
  const late = ghost(fuse('late-passenger', () => [
    ...personParts('#ffcb47', { head: SKIN[0], hat: '#4b3f52' }),
    box(0.05, 0.042, 0.022, '#8a5a3c', 0.046, 0.034, 0),
    box(0.012, 0.012, 0.022, '#5d3f2c', 0.046, 0.06, 0, FLAT),
  ]));
  late.scale.setScalar(1.45);
  late.rotation.order = 'YXZ';
  late.visible = false;
  g.add(late);
  const platform = [[0.47, 0.1], [0.56, 0.18], [0.93, 0.18]];
  const run = pathLength(platform);
  late.position.set(platform[0][0], 0, platform[0][1]);
  const clothes = burst('clothes', ['#e4483c', '#3a6fd4', '#fffaf0', '#ff8fb0', '#2fb85a', '#ffcb47'], 0.26);
  g.add(clothes);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.5, every);
    // The train: away, and back in for the next departure.
    let x = HOME;
    if (c >= 0 && c < 8) x = HOME + 0.3 * c * c;
    else if (c >= 8 && c < 10.5) x = HOME + 1.3 * (1 - easeOut((c - 8) / 2.5));
    train.visible = x < HOME + 1.3;
    train.position.x = x;
    const puff = c < 0 ? -1 : c / 0.9;
    steam.visible = puff > 0 && puff < 1;
    if (steam.visible) {
      steam.position.set(x + 0.3, 0.16 + puff * 0.3, Z);
      steam.scale.setScalar(0.04 + Math.sin(puff * Math.PI) * 0.09);
    }
    // The one who is late.
    const T0 = 1.3;
    const arrive = T0 + run / 0.42;
    late.visible = c >= T0 && c < 10.9;
    if (late.visible) {
      if (c < arrive) {
        runAlong(late, platform, (c - T0) * 0.42, 0.024, 0.24);
      } else if (c < 6.2) {
        const rage = 1 - smooth((c - 5) / 1.2);
        late.position.set(0.93, rage * 0.055 * Math.abs(Math.sin(c * 11)), 0.18);
        late.rotation.set(0, RIGHT + Math.sin(c * 6) * 0.5 * rage, 0);
      } else {
        // Waiting for the next one, looking up at the clock and down the line.
        late.position.set(0.93, 0, 0.18);
        late.rotation.set(0, RIGHT + Math.sin(c * 1.3) * 1.1, 0);
      }
    }
    burstPose(clothes, c < 10.9 ? (c - arrive - 0.4) / 0.6 : -1, 0.78, 0.02, 0.14, { size: 0.15, height: 0.22, stay: true });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ the piazza of the Centre Pompidou

/** A tip hat upside down on the ground with a few coins in it. */
function hatParts(x, z, c = K.night) {
  return [
    cyl(0.022, 0.018, 0.016, 8, c, x, 0.008, z),
    cyl(0.032, 0.032, 0.003, 9, c, x, 0.0015, z, FLAT),
    cyl(0.017, 0.017, 0.002, 7, '#e0b046', x, 0.0165, z, FLAT),
  ];
}

/**
 * A juggler in a harlequin waistcoat on a little rug: three clubs (each its own colour) go up
 * and round over his head in a shower, now and then one goes high and he spins round under it.
 * His hat is on the rug for coins.
 */
export function eastJuggler({ seed = 0 } = {}) {
  const g = group();
  g.add(box(0.14, 0.004, 0.1, '#c2476a', 0, 0.002, 0, FLAT), box(0.12, 0.005, 0.08, K.yellow, 0, 0.003, 0, FLAT));
  for (let i = 0; i < 4; i++) g.add(box(0.004, 0.006, 0.08, K.navy, -0.045 + i * 0.03, 0.0035, 0, FLAT));
  g.add(...hatParts(0.06, 0.06));
  const man = live(group());
  man.add(...folk('#2f2b3d', { head: SKIN[seed % 3], hat: null, arms: [[-1, 0.004, 0.03, 0.03], [1, -0.004, 0.03, 0.03]] }));
  // the diamonds of the waistcoat, the ruff, a jester's cap with two bells
  for (const [y, a, c] of [[0.05, 0, K.red], [0.05, 1.6, K.yellow], [0.072, 0.8, K.teal], [0.072, 2.4, K.red]]) man.add(box(0.016, 0.016, 0.004, c, Math.sin(a) * 0.026, y, Math.cos(a) * 0.026, { r: [0, a, Math.PI / 4], noCast: true }));
  man.add(P(G.tor(0.024, 0.007, 3, 10), K.paper, 0, 0.094, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (const s of [-1, 1]) {
    man.add(P(G.cone(0.016, 0.05, 5), s > 0 ? K.red : K.yellow, s * 0.022, 0.165, 0, { r: [0, 0, -s * 0.9] }));
    man.add(ball(0.007, gold(), s * 0.045, 0.172, 0, FLAT, 5, 3));
  }
  g.add(man);
  const clubs = [K.red, K.blue, K.yellow].map((c) => {
    const club = live(group());
    club.add(P(turned([[0, 0], [0.004, 0], [0.006, 0.02], [0.011, 0.04], [0.008, 0.055], [0, 0.058]], 6), c, 0, -0.03, 0));
    club.add(cyl(0.005, 0.005, 0.006, 6, K.paper, 0, -0.031, 0, FLAT));
    g.add(club);
    return club;
  });
  g.add(span(group(), [[0, 0.5, 0]]));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3 + seed;
    const big = ((t % 7) + 7) % 7 > 5.2; // the high throw, and a turn under it
    man.rotation.y = big ? (((t % 7) + 7) % 7 - 5.2) / 1.8 * TAU : 0;
    clubs.forEach((club, i) => {
      const u = ((t * 1.6 + i / 3) % 1 + 1) % 1;
      const high = big && i === 0 ? 2.2 : 1;
      const side = Math.floor(t * 1.6 + i / 3) % 2 ? 1 : -1;
      club.position.set(side * (0.03 - u * 0.06), 0.11 + Math.sin(u * Math.PI) * 0.12 * high, 0.04);
      club.rotation.set(0, 0, u * TAU * 1.5 * side);
    });
  };
  return still(g);
}

/**
 * A fire-eater: bare-armed, a striped sash, a torch in either hand and a can of fuel at his
 * feet. Every few seconds he tips his head back, puts one torch to his lips and blows a
 * great flame up into the air; the children in front lean back.
 */
export function eastFireEater({ seed = 0 } = {}) {
  const g = group();
  const torchAt = [0.04, 0.15, 0.03];
  g.add(cyl(0.016, 0.016, 0.04, 8, K.red, -0.06, 0.02, 0.02), cyl(0.006, 0.006, 0.01, 6, K.night, -0.06, 0.045, 0.02, FLAT));
  g.add(...hatParts(0.06, 0.07, '#7a4a2a'));
  const man = live(group());
  man.add(...folk('#2f2b3d', { head: SKIN[2], arms: [[-1, -0.03, 0.02, 0.02], [1, 0.016, 0.04, 0.03]] }));
  man.add(box(0.064, 0.012, 0.064, K.yellow, 0, 0.07, 0, { r: [0, 0, 0.5], noCast: true }));
  man.add(box(0.04, 0.008, 0.044, K.red, 0, 0.142, 0, FLAT));
  man.add(stick(K.woodDark, [-0.052, 0.09, 0.02], [-0.064, 0.15, 0.02], 0.007), stick(K.woodDark, [0.04, 0.11, 0.03], [0.04, 0.15, 0.03], 0.007));
  man.add(ball(0.01, flameMat(), -0.064, 0.165, 0.02, FLAT, 5, 4));
  g.add(man);
  const flame = live(P(G.cone(0.03, 0.2, 7), flameMat(), 0, 0.3, 0.04, FLAT));
  flame.receiveShadow = false;
  const core = live(P(G.cone(0.015, 0.12, 6), glow('#ffe07a', '#ffc23d', 1.3), 0, 0.26, 0.04, FLAT));
  core.receiveShadow = false;
  g.add(flame, core, ball(0.011, flameMat(), torchAt[0], torchAt[1] + 0.012, torchAt[2], FLAT, 5, 4));
  g.add(span(group(), [[0, 0.5, 0]]));
  g.userData.tick = (env, ph = 0) => {
    const c = (((env.t + ph * 4 + seed * 2) % 5) + 5) % 5;
    const blow = hump(c, 1.5, 3.2);
    man.rotation.x = -blow * 0.25;
    flame.visible = core.visible = blow > 0.05;
    const k = blow * (1 + Math.sin(env.t * 31) * 0.12);
    flame.scale.set(0.6 + k, k * 1.4 + 0.01, 0.6 + k);
    flame.position.y = 0.17 + k * 0.14;
    core.scale.set(0.6 + k * 0.6, k + 0.01, 0.6 + k * 0.6);
    core.position.y = 0.17 + k * 0.08;
  };
  return still(g);
}

/**
 * A living statue: a man painted gold from hat to boots, standing on a crate in the pose of a
 * great orator, one arm up. He does not move at all until a coin falls in the tin, then he
 * bows, very slowly, and is still again. A small boy waits beside him for it to happen.
 */
export function eastLivingStatue() {
  const g = group();
  const goldC = '#e9c25a';
  const shade = '#c9a03a';
  g.add(box(0.08, 0.06, 0.07, '#c9925e', 0, 0.03, 0), box(0.084, 0.006, 0.074, K.woodDark, 0, 0.061, 0, FLAT));
  for (const x of [-0.02, 0.02]) g.add(box(0.004, 0.06, 0.072, K.woodDark, x, 0.03, 0, FLAT));
  g.add(cyl(0.014, 0.014, 0.022, 8, K.steelDark, 0.05, 0.011, 0.04));
  const statue = live(group(0, 0.064, 0));
  statue.add(...folk(goldC, { head: goldC, hat: shade, arms: [[1, 0.02, 0.06, -0.01], [-1, -0.01, -0.04, 0.03]] }));
  statue.add(box(0.07, 0.07, 0.012, shade, 0, 0.06, -0.026, { r: [0.1, 0, 0] }));
  statue.add(cyl(0.02, 0.02, 0.04, 7, shade, 0, 0.18, 0, FLAT));
  statue.add(box(0.022, 0.03, 0.004, goldC, 0.05, 0.19, -0.004, { r: [0, 0, 0.3], noCast: true }));
  g.add(statue);
  g.add(...put(folk('#3a6fd4', { head: SKIN[0], hair: '#e0a040', arms: [[1, 0.0, 0.03, 0.03]] }), 0.1, 0, 0.06, -2.4, 0.66));
  g.userData.tick = (env, ph = 0) => {
    const c = (((env.t + ph * 6) % 11) + 11) % 11;
    statue.rotation.x = hump(c, 6, 9) * 0.55;
  };
  return still(g);
}

/**
 * A caricaturist at his easel with his folding stool and his customer: the drawing on the board
 * is the sitter with a head three times too big (a pink balloon of a face, two dots and a grin),
 * and the artist's hand goes over it. The customer sits stiff, his partner looks over the artist's
 * shoulder and laughs.
 */
export function eastCaricaturist({ seed = 0 } = {}) {
  const g = group();
  // the easel facing +x toward the sitter, its board with the drawing on its +x side... seen from the south
  for (const [x, z] of [[-0.02, -0.03], [-0.02, 0.03], [0.02, 0]]) g.add(stick(K.woodDark, [x, 0, z], [0, 0.16, 0], 0.005));
  const board = group(0.006, 0.13, 0);
  board.rotation.set(0, RIGHT, -0.2);
  board.add(box(0.09, 0.11, 0.006, K.paper, 0, 0, 0));
  board.add(box(0.092, 0.006, 0.012, K.woodDark, 0, -0.058, 0.004, FLAT));
  board.add(ball(0.028, '#ffc7a8', 0, 0.012, 0.004, { s: [1, 1, 0.15], noCast: true }, 8, 4));
  board.add(P(G.cyl(0.03, 0.03, 0.003, 8, Math.PI), '#6b4630', 0, 0.022, 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  for (const s of [-1, 1]) board.add(box(0.006, 0.006, 0.003, K.night, s * 0.01, 0.014, 0.007, FLAT));
  board.add(P(G.cyl(0.012, 0.012, 0.003, 8, Math.PI), K.red, 0, 0.0, 0.007, { r: [RIGHT, 0, Math.PI], noCast: true }));
  board.add(box(0.016, 0.03, 0.003, K.blue, 0, -0.03, 0.006, FLAT));
  g.add(board);
  // the artist on his stool, west of the easel, beret and scarf, arm up to the board
  g.add(cyl(0.022, 0.022, 0.004, 6, K.woodPale, -0.06, 0.05, 0), stick(K.woodPale, [-0.075, 0, -0.015], [-0.045, 0.05, 0.015], 0.004), stick(K.woodPale, [-0.045, 0, -0.015], [-0.075, 0.05, 0.015], 0.004));
  g.add(...put(folk('#3d7f5a', { head: SKIN[0], sit: true, drop: 0.05, arms: [[-1, 0.0, -0.03, 0.02]] }), -0.06, 0.052, 0, RIGHT));
  g.add(P(G.cyl(0.03, 0.03, 0.01, 8), K.night, -0.062, 0.168, 0, { r: [0, 0, 0.3], noCast: true }));
  g.add(box(0.05, 0.01, 0.05, K.red, -0.06, 0.11, 0, { r: [0, 0.4, 0], noCast: true }));
  const hand = live(group(-0.04, 0.13, 0));
  hand.add(stick('#3d7f5a', [0, 0, 0], [0.036, 0.0, 0], 0.01, FLAT), box(0.003, 0.02, 0.003, K.night, 0.04, -0.002, 0, FLAT));
  g.add(hand);
  // the sitter on a second stool, facing the artist
  g.add(cyl(0.022, 0.022, 0.004, 6, K.woodPale, 0.14, 0.05, 0), stick(K.woodPale, [0.125, 0, -0.015], [0.155, 0.05, 0.015], 0.004), stick(K.woodPale, [0.155, 0, -0.015], [0.125, 0.05, 0.015], 0.004));
  g.add(...put(folk(pick(rng(seed), COATS), { head: SKIN[1], sit: true, drop: 0.05, hat: K.yellow }), 0.14, 0.052, 0, -RIGHT));
  // the friend who looks over the artist's shoulder and laughs
  const friend = live(group(-0.08, 0, -0.07));
  friend.add(...put(folk('#ff8fb0', { head: SKIN[2], hair: '#2f2b3d', arms: [[1, 0.01, -0.02, 0.03], [-1, -0.01, 0.01, 0.03]] }), 0, 0, 0, 0.9));
  g.add(friend);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3;
    hand.position.set(-0.04 + Math.sin(t * 5) * 0.004, 0.13 + Math.sin(t * 3.3) * 0.012, Math.cos(t * 4.1) * 0.012);
    friend.position.y = Math.abs(Math.sin(t * 8)) * 0.008 * hump(((t % 6) + 6) % 6, 0, 2.5);
  };
  return still(g);
}

/**
 * After the Stravinsky fountain beside the Pompidou: a shallow black-edged pool and in it the
 * odd things that spout water, half of them bright and round (a great pair of red lips, a
 * firebird, a spiral of a snail, a heart, a hat), half black and mechanical (a wheel with
 * spokes that turns, a frame with a hammer that nods, a cog). Jets from all of them, and the
 * wheel and the hammer never stop.
 */
export function eastStravinsky() {
  const g = group();
  const W = 0.5;
  const D = 0.34;
  g.add(box(W + 0.03, 0.022, D + 0.03, '#d9cfe0', 0, 0.011, 0));
  g.add(box(W, 0.012, D, waterMat(), 0, 0.016, 0, FLAT));
  const BLACK = '#2b2833';
  // the lips
  const lips = group(-0.16, 0.022, -0.08);
  lips.add(P(G.sph(1, 8, 5), K.red, 0, 0.05, 0, { s: [0.05, 0.022, 0.026] }), P(G.sph(1, 8, 5), K.rouge, 0, 0.026, 0.002, { s: [0.046, 0.02, 0.024] }));
  lips.add(box(0.008, 0.04, 0.008, K.yellow, 0, 0.012, 0));
  g.add(lips);
  // the firebird: a fat body, a long tail of colours, wings up
  const bird = group(0.04, 0.022, -0.1);
  bird.add(cyl(0.006, 0.006, 0.05, 5, K.yellow, 0, 0.025, 0));
  bird.add(P(G.sph(1, 8, 5), K.orange, 0, 0.075, 0, { s: [0.04, 0.026, 0.022] }));
  bird.add(ball(0.016, K.red, 0.036, 0.094, 0, null, 6, 4), P(G.cone(0.007, 0.02, 4), K.yellow, 0.056, 0.092, 0, { r: [0, 0, -RIGHT], noCast: true }));
  bird.add(P(G.cone(0.02, 0.07, 4), K.teal, -0.054, 0.084, 0, { r: [0, 0, RIGHT + 0.4] }));
  bird.add(box(0.05, 0.004, 0.03, K.blue, -0.005, 0.104, 0.018, { r: [0.5, 0, 0.3], noCast: true }), box(0.05, 0.004, 0.03, K.pink, -0.005, 0.104, -0.018, { r: [-0.5, 0, 0.3], noCast: true }));
  g.add(bird);
  // the snail spiral, the heart, the hat
  g.add(P(G.tor(0.026, 0.012, 5, 10), K.violet, 0.17, 0.05, -0.08, { r: [0, 0.4, 0] }), P(G.tor(0.012, 0.008, 4, 8), K.teal, 0.17, 0.05, -0.068, { r: [0, 0.4, 0], noCast: true }));
  const heart = live(group(-0.17, 0.04, 0.09));
  heart.add(P(geo('eastHeart', () => {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5);
    s.bezierCurveTo(-0.95, 0.05, -0.55, 0.78, 0, 0.3);
    s.bezierCurveTo(0.55, 0.78, 0.95, 0.05, 0, -0.5);
    return new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.15);
  }), K.red, 0, 0.03, 0, { s: 0.07 }));
  g.add(heart);
  g.add(cyl(0.004, 0.004, 0.03, 5, BLACK, -0.17, 0.035, 0.09));
  g.add(P(turned([[0, 0], [0.04, 0], [0.04, 0.006], [0.022, 0.008], [0.02, 0.04], [0, 0.044]], 10), K.blue, 0.02, 0.022, 0.1));
  g.add(cyl(0.0205, 0.0205, 0.008, 10, K.yellow, 0.02, 0.036, 0.1, FLAT));
  // the black machines: a spoked wheel that turns, a hammer that nods
  const WX = 0.17;
  const WZ = 0.08;
  g.add(stick(BLACK, [WX - 0.03, 0.022, WZ], [WX, 0.09, WZ], 0.008), stick(BLACK, [WX + 0.03, 0.022, WZ], [WX, 0.09, WZ], 0.008));
  const wheel = live(group(WX, 0.09, WZ + 0.008));
  wheel.add(P(G.tor(0.045, 0.005, 3, 14), BLACK, 0, 0, 0));
  for (let i = 0; i < 4; i++) wheel.add(box(0.09, 0.006, 0.006, BLACK, 0, 0, 0, { r: [0, 0, (i * Math.PI) / 4], noCast: true }));
  wheel.add(cyl(0.01, 0.01, 0.012, 6, BLACK, 0, 0, 0, { r: [RIGHT, 0, 0] }));
  g.add(wheel);
  g.add(box(0.008, 0.1, 0.008, BLACK, -0.06, 0.07, 0.0), box(0.06, 0.008, 0.008, BLACK, -0.06, 0.12, 0, FLAT));
  const hammer = live(group(-0.06, 0.12, 0));
  hammer.add(box(0.006, 0.006, 0.06, BLACK, 0, 0, 0.03, FLAT), box(0.02, 0.016, 0.016, BLACK, 0, -0.006, 0.06));
  g.add(hammer);
  // the jets: arcs of water from the lips, the bird and the hat, as thin glinting tubes
  const jet = (a, b, top) => P(bar([a, [(a[0] + b[0]) / 2, top, (a[2] + b[2]) / 2], b], 0.0035, { sides: 3, seg: 10 }), mat('#e6f8ff', { transparent: true, opacity: 0.8, depthWrite: false }), 0, 0, 0, FLAT);
  g.add(jet([-0.16, 0.075, -0.06], [-0.07, 0.025, 0.0], 0.13), jet([0.096, 0.115, -0.1], [0.19, 0.025, -0.02], 0.17), jet([0.02, 0.07, 0.1], [0.02, 0.025, 0.155], 0.12));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    wheel.rotation.z = -t * 1.4;
    hammer.rotation.x = Math.abs(Math.sin(t * 2.2)) * 0.7;
    heart.rotation.y = t * 0.8;
  };
  return still(g);
}

/**
 * People sitting on the sloping piazza in two loose rows along X, facing -z (toward the shows):
 * cross-legged, on their elbows, a couple leaning together, one with a baguette, one filming on
 * a phone held up; now and then they clap.
 */
export function eastSlopeCrowd({ n = 7, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 21);
  const clap = [];
  for (let i = 0; i < n; i++) {
    const row = i % 2;
    const x = mm((i / Math.max(1, n - 1) - 0.5) * 0.5 + (Q() - 0.5) * 0.03);
    const z = mm(row * 0.08 + (Q() - 0.5) * 0.02);
    const body = pick(Q, COATS);
    const kind = Math.floor(Q() * 4);
    const parts = folk(body, { head: SKIN[Math.floor(Q() * 3)], sit: true, drop: 0, legs: pick(Q, [K.navy, '#5a6d8c', '#c9925e']), hair: Q() > 0.5 ? pick(Q, ['#2f2b3d', '#e0a040', '#8a5a3c']) : null, arms: kind === 1 ? [[1, 0.01, 0.07, 0.01]] : [] });
    const person = group(x, 0.0, z);
    person.rotation.y = Math.PI + (Q() - 0.5) * 0.5;
    person.add(...parts);
    if (kind === 1) person.add(box(0.012, 0.02, 0.003, K.night, 0.03, 0.16, 0.012, FLAT));
    if (kind === 2) person.add(stick('#f3b250', [-0.03, 0.02, 0.05], [0.03, 0.03, 0.05], 0.012));
    if (kind === 0 || kind === 3) {
      const hands = live(group(0, 0.05, 0.03));
      for (const s of [-1, 1]) hands.add(box(0.012, 0.012, 0.012, SKIN[0], s * 0.012, 0, 0, FLAT));
      person.add(hands);
      clap.push(hands);
    }
    g.add(person);
  }
  // a dropped paper cup and a pigeon looking at it
  g.add(cyl(0.009, 0.007, 0.022, 6, K.paper, 0.3, 0.011, 0.1, { r: [0, 0, RIGHT] }));
  g.add(...put(birdParts(1), 0.33, 0, 0.13, -2.2));
  g.userData.tick = (env, ph = 0) => {
    const c = (((env.t + ph * 5 + seed) % 6) + 6) % 6;
    const on = c < 1.6;
    clap.forEach((h, i) => {
      h.children[0].position.x = on ? -0.004 - Math.abs(Math.sin(env.t * 18 + i)) * 0.012 : -0.012;
      h.children[1].position.x = on ? 0.004 + Math.abs(Math.sin(env.t * 18 + i)) * 0.012 : 0.012;
      h.position.y = on ? 0.075 : 0.05;
    });
  };
  return still(g);
}

// ================================================================ the Latin Quarter

/**
 * A jazz cellar's door, along X with its front to +z: a low arched doorway in a stretch of old
 * stone with steps going down into the red light, a lamp, a chalkboard on a stand (blank: no
 * writing) and the trio playing on the pavement in front of it: a double bass taller than its
 * player, a trumpet that goes up at the high notes, a clarinet. Notes float up off them.
 */
export function eastJazzTrio() {
  const g = group();
  const L = 0.36;
  const H = 0.2;
  g.add(P(pierced(L, H, 0.05, [[0, 0, 0.1, 0.06, 1]]), K.stoneShade, 0, 0, -0.05));
  g.add(box(0.12, 0.12, 0.01, glow('#7a1f2a', '#c2183a', 0.5), 0, 0.06, -0.044, FLAT));
  for (let i = 0; i < 3; i++) g.add(box(0.1, 0.01, 0.016, tone('#8a6a5a', -0.2 * i), 0, 0.01 - i * 0.003, -0.01 - i * 0.012, FLAT));
  g.add(box(L + 0.02, 0.016, 0.06, K.stoneDark, 0, H + 0.008, -0.025));
  g.add(P(G.tor(0.058, 0.008, 3, 10, Math.PI), K.stoneDark, 0, 0.06, 0.0, { s: [1, 1, 0.6] }));
  g.add(stick(K.iron, [0.1, 0.15, 0], [0.1, 0.15, 0.03], 0.004, FLAT), box(0.02, 0.026, 0.02, lampMat(), 0.1, 0.13, 0.03, FLAT));
  // the blank chalkboard on its stand
  g.add(stick(K.woodDark, [-0.13, 0, 0.04], [-0.13, 0.09, 0.02], 0.005), stick(K.woodDark, [-0.13, 0, 0.0], [-0.13, 0.09, 0.02], 0.005));
  g.add(box(0.055, 0.06, 0.005, '#2f3a34', -0.13, 0.07, 0.028, { r: [0.25, 0, 0] }));
  for (const [y, w] of [[0.085, 0.03], [0.072, 0.04], [0.06, 0.022]]) g.add(box(w, 0.004, 0.001, '#d8e4dc', -0.13, y, 0.031 - (y - 0.07) * 0.25, { r: [0.25, 0, 0], noCast: true }));
  // the bass player, the bass beside him
  g.add(...put(folk(K.night, { head: SKIN[2], hat: '#5a3a2a', arms: [[1, 0.02, -0.01, 0.03], [-1, 0.03, 0.03, 0.02]] }), -0.06, 0, 0.08, 0.3));
  const bass = group(-0.03, 0, 0.11);
  bass.rotation.set(0, 0.3, -0.12);
  bass.add(P(G.sph(1, 8, 5), '#b0642c', 0, 0.06, 0, { s: [0.03, 0.05, 0.014] }), P(G.sph(1, 8, 5), '#b0642c', 0, 0.11, 0, { s: [0.024, 0.032, 0.013] }));
  bass.add(box(0.008, 0.11, 0.008, '#2f2b3d', 0, 0.17, 0.008), box(0.012, 0.016, 0.01, '#2f2b3d', 0, 0.23, 0.008), box(0.003, 0.012, 0.016, K.night, 0, 0.012, 0, FLAT));
  g.add(bass);
  // the trumpet, his trumpet lifting
  const tp = live(group(0.05, 0, 0.1));
  tp.add(...folk('#c2476a', { head: SKIN[0], hat: K.night, arms: [[-1, 0.012, 0.03, 0.035], [1, -0.006, 0.03, 0.035]] }));
  tp.add(cyl(0.004, 0.004, 0.05, 5, gold(), 0, 0.125, 0.05, { r: [RIGHT, 0, 0], noCast: true }), P(G.cone(0.014, 0.022, 8), gold(), 0, 0.125, 0.083, { r: [-RIGHT, 0, 0], noCast: true }));
  g.add(tp);
  // the clarinet
  g.add(...put([
    ...folk('#3a6fd4', { head: SKIN[1], hair: '#e0a040', arms: [[-1, 0.016, 0.0, 0.035], [1, -0.016, -0.01, 0.035]] }),
    stick(K.night, [0, 0.118, 0.035], [0, 0.06, 0.07], 0.006, FLAT), P(G.cone(0.008, 0.012, 6), K.night, 0, 0.056, 0.073, { r: [Math.PI - 0.5, 0, 0], noCast: true }),
  ], 0.14, 0, 0.08, -0.3));
  g.add(...hatParts(0.02, 0.16, '#5a3a2a'));
  const notes = [K.yellow, K.pink, K.teal].map((c) => {
    const n = ghost(live(group()));
    n.add(ball(0.009, c, 0, 0, 0, FLAT, 5, 4), box(0.003, 0.028, 0.003, c, 0.008, 0.014, 0, FLAT), box(0.012, 0.004, 0.003, c, 0.013, 0.027, 0, { r: [0, 0, -0.5], noCast: true }));
    g.add(n);
    return n;
  });
  g.add(span(group(), [[0, 0.45, 0.1]]));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3;
    tp.rotation.x = -Math.max(0, Math.sin(t * 1.1)) * 0.3;
    notes.forEach((n, i) => {
      const u = (((t * 0.4 + i / 3) % 1) + 1) % 1;
      n.position.set([-0.03, 0.05, 0.14][i] + Math.sin(u * 7 + i) * 0.02, 0.18 + u * 0.24, 0.1);
      n.scale.setScalar(Math.max(0.001, Math.sin(u * Math.PI)));
    });
  };
  return still(g);
}

/**
 * Students on the steps of the old faculty, along X with the steps rising to -z: three low
 * stone steps, a cluster of them sitting with books open, one asleep on her bag, one arguing
 * with both hands, a satchel, a coffee in a paper cup, and the rucksack somebody left.
 */
export function eastStudents({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 33);
  for (let i = 0; i < 3; i++) g.add(box(0.36, 0.022 * (i + 1), 0.05, i % 2 ? K.stone : K.stoneShade, 0, 0.011 * (i + 1), -i * 0.05));
  const sit = (x, step, body, arms, extra = []) => {
    const parts = folk(body, { head: SKIN[Math.floor(Q() * 3)], sit: true, drop: 0.02, hair: Q() > 0.4 ? pick(Q, ['#2f2b3d', '#e0a040', '#8a5a3c', '#c2476a']) : null, legs: pick(Q, [K.navy, '#5a6d8c']), arms });
    return put([...parts, ...extra], x, 0.022 * (step + 1), -step * 0.05 + 0.006, (Q() - 0.5) * 0.4);
  };
  // the reader with her book open on her knees
  g.add(...sit(-0.12, 0, pick(Q, COATS), [[-1, 0.012, -0.03, 0.04], [1, -0.012, -0.03, 0.04]], [box(0.05, 0.004, 0.036, K.paper, 0, 0.032, 0.05, { r: [0.4, 0, 0], noCast: true }), box(0.052, 0.003, 0.038, K.red, 0, 0.029, 0.05, { r: [0.4, 0, 0], noCast: true })]));
  // the one who argues, both hands up
  const arguer = live(group());
  arguer.add(...sit(0.0, 1, pick(Q, COATS), [[-1, -0.02, 0.05, 0.02], [1, 0.02, 0.05, 0.02]]));
  g.add(arguer);
  // the one asleep on her bag
  g.add(...put([...folk(pick(Q, COATS), { head: SKIN[1], sit: true, drop: 0.02, hair: '#2f2b3d' }), box(0.05, 0.03, 0.03, '#8a5a3c', 0, 0.12, -0.03)], 0.12, 0.066, -0.1, 0.2, 1, 0.5));
  // the listener with a coffee
  g.add(...sit(0.1, 0, pick(Q, COATS), [[1, 0.0, -0.01, 0.04]], [cyl(0.008, 0.006, 0.022, 6, K.paper, 0.022, 0.09, 0.04), cyl(0.0085, 0.0085, 0.004, 6, '#8a5a3c', 0.022, 0.1, 0.04, FLAT)]));
  // the stack of books, the satchel, the forgotten rucksack
  for (let i = 0; i < 4; i++) g.add(box(0.05 - i * 0.004, 0.012, 0.036, pick(Q, BRIGHT), -0.05, 0.028 + i * 0.012, 0.0, { r: [0, Q() * 0.6, 0] }));
  g.add(box(0.05, 0.036, 0.02, '#a8703f', 0.17, 0.084, -0.1), P(G.tor(0.016, 0.003, 3, 8, Math.PI), '#7a4a2a', 0.17, 0.1, -0.1, { noCast: true }));
  g.add(P(G.sph(1, 7, 5), K.teal, -0.17, 0.05, -0.05, { s: [0.026, 0.03, 0.02] }));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 4 + seed;
    arguer.position.y = Math.abs(Math.sin(t * 4)) * 0.006;
    arguer.rotation.y = Math.sin(t * 1.3) * 0.3;
  };
  return still(g);
}

/**
 * After the fountain of Saint-Michel, small: a wall of pale stone with an arch in it and
 * columns either side, a pediment, and in the arch the bronze winged saint with his sword up
 * over a dragon (green, and sulky), two griffins in front spouting water into a basin with steps.
 */
export function eastStMichel() {
  const g = group();
  const W = 0.36;
  g.add(P(pierced(W, 0.34, 0.04, [[0, 0.07, 0.13, 0.13, 1]], [[W / 2, 0.34], [0, 0.42], [-W / 2, 0.34]]), K.stone, 0, 0, -0.04));
  g.add(box(0.14, 0.27, 0.01, '#d8c7a2', 0, 0.17, -0.035, FLAT));
  for (const s of [-1, 1]) for (const x of [0.1, 0.145]) g.add(column(0.27, 0.011, '#e6cfa8', { x: s * x, y: 0.05, z: 0.012 }));
  g.add(box(W + 0.02, 0.016, 0.05, K.stoneShade, 0, 0.33, -0.01), box(W + 0.01, 0.05, 0.05, K.stone, 0, 0.025, -0.01));
  g.add(P(frustum(W + 0.02, 0.02, 0.02, 0.02, 0.07), K.stoneShade, 0, 0.344, 0.0));
  // the saint on his rock, wings up, sword up; the dragon under his foot
  const BR = '#4f6f5f';
  g.add(P(G.dod(0.03), '#8a8470', 0, 0.09, 0.0, { s: [1.4, 0.7, 1] }));
  g.add(...put(folk(BR, { head: BR, arms: [[1, 0.02, 0.06, 0.0], [-1, -0.02, -0.02, 0.02]] }), 0, 0.1, 0.0, 0, 0.9));
  g.add(stick('#c9d2e3', [0.04, 0.17, 0], [0.05, 0.25, 0], 0.005, FLAT));
  for (const s of [-1, 1]) g.add(P(G.cone(0.022, 0.08, 3), BR, s * 0.03, 0.2, -0.01, { r: [0, 0, -s * 0.35], s: [1, 1, 0.3] }));
  g.add(P(G.sph(1, 6, 4), '#3fae5a', -0.03, 0.085, 0.02, { s: [0.035, 0.014, 0.018] }), ball(0.012, '#3fae5a', -0.06, 0.09, 0.03, null, 5, 4));
  // the basin and the griffins
  g.add(box(0.3, 0.02, 0.1, K.stoneShade, 0, 0.01, 0.07), box(0.28, 0.008, 0.08, waterMat(), 0, 0.019, 0.07, FLAT));
  for (const s of [-1, 1]) {
    g.add(box(0.03, 0.04, 0.04, K.stoneDark, s * 0.09, 0.02, 0.01));
    g.add(P(G.sph(1, 6, 4), BR, s * 0.09, 0.055, 0.015, { s: [0.016, 0.014, 0.022] }), ball(0.01, BR, s * 0.09, 0.072, 0.034, null, 5, 4));
    g.add(P(bar([[s * 0.09, 0.07, 0.044], [s * 0.085, 0.07, 0.07], [s * 0.08, 0.025, 0.09]], 0.003, { sides: 3, seg: 6 }), mat('#e6f8ff', { transparent: true, opacity: 0.8, depthWrite: false }), 0, 0, 0, FLAT));
  }
  return g;
}

// ================================================================ the forecourt of the Gare de Lyon

/**
 * A Paris taxi along X, nose to +x: a rounded saloon in its seed's colour (black, cream, a
 * deep blue or the green of an old cab) with a lit sign on its roof (no writing), the driver
 * at the wheel, and on odd seeds its boot open with a suitcase going in, the passenger beside it.
 */
export function eastTaxi({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 61);
  const body = ['#2b2833', '#f1e3c2', '#27376b', '#2f6657'][Math.abs(Math.round(seed)) % 4];
  const shade = tone(body, body === '#f1e3c2' ? -0.15 : 0.15);
  g.add(box(0.2, 0.04, 0.086, body, 0, 0.034, 0));
  g.add(P(frustum(0.2, 0.086, 0.17, 0.08, 0.012), body, 0, 0.054, 0));
  g.add(P(frustum(0.12, 0.08, 0.08, 0.07, 0.04), body, -0.01, 0.066, 0));
  for (const s of [-1, 1]) g.add(P(frustum(0.112, 0.004, 0.072, 0.004, 0.034), '#a6d8ea', -0.01, 0.068, s * 0.04, FLAT));
  g.add(box(0.004, 0.03, 0.066, '#a6d8ea', 0.045, 0.084, 0, { r: [0, 0, -0.55], noCast: true }));
  g.add(box(0.21, 0.008, 0.09, shade, 0, 0.026, 0, FLAT));
  for (const x of [-0.065, 0.065]) for (const s of [-1, 1]) {
    g.add(cyl(0.02, 0.02, 0.012, 10, '#1d1a26', x, 0.02, s * 0.04, { r: [RIGHT, 0, 0] }));
    g.add(cyl(0.01, 0.01, 0.014, 6, K.steel, x, 0.02, s * 0.04, { r: [RIGHT, 0, 0], noCast: true }));
  }
  for (const s of [-1, 1]) g.add(ball(0.008, lampMat(), 0.1, 0.04, s * 0.028, FLAT, 5, 3), ball(0.006, '#e4483c', -0.1, 0.04, s * 0.03, FLAT, 5, 3));
  g.add(box(0.012, 0.012, 0.07, K.steel, 0.104, 0.024, 0, FLAT), box(0.012, 0.012, 0.07, K.steel, -0.104, 0.024, 0, FLAT));
  // the roof sign, the driver
  g.add(box(0.034, 0.014, 0.012, glow('#d8f0ff', '#7fd0ff', 0.6), -0.01, 0.114, 0, FLAT), box(0.038, 0.004, 0.016, K.night, -0.01, 0.107, 0, FLAT));
  g.add(ball(0.014, SKIN[Math.floor(Q() * 3)], 0.01, 0.09, 0.016, FLAT, 6, 4), cyl(0.014, 0.014, 0.006, 6, pick(Q, [K.night, '#7a4a2a', K.red]), 0.01, 0.103, 0.016, FLAT));
  if (Math.abs(Math.round(seed)) % 2 === 1) {
    const lid = group(-0.075, 0.07, 0);
    lid.rotation.z = 1.1;
    lid.add(box(0.05, 0.006, 0.08, body, -0.025, 0, 0));
    g.add(lid);
    g.add(box(0.04, 0.03, 0.05, pick(Q, [K.red, K.teal, K.yellow]), -0.13, 0.05, 0.0, { r: [0, 0, 0.5] }));
    g.add(...put(folk(pick(Q, COATS), { head: SKIN[Math.floor(Q() * 3)], hat: Q() > 0.5 ? K.night : null, arms: [[1, 0.03, 0.0, -0.01], [-1, 0.03, 0.0, 0.01]] }), -0.17, 0, 0.0, RIGHT, 0.95));
  }
  return g;
}

/**
 * A porter in his cap pushing a two-wheeled trolley piled with luggage, never the same pile
 * twice: trunks, a hat box, a striped suitcase, a birdcage, a set of skis, a guitar case. He
 * walks up and down his stretch of the forecourt, and the top case rocks.
 */
export function eastPorter({ seed = 0, walk = 0.3 } = {}) {
  const g = group();
  const Q = rng(seed + 71);
  const fig = live(group());
  fig.add(...folk('#27376b', { head: SKIN[Math.floor(Q() * 3)], hat: '#c2183a', arms: [[-1, 0.01, -0.02, 0.045], [1, -0.01, -0.02, 0.045]] }));
  fig.add(box(0.036, 0.006, 0.004, K.brass, 0, 0.152, 0.02, FLAT));
  // the trolley in front of him (+z)
  const T = group(0, 0, 0.08);
  T.add(box(0.07, 0.006, 0.1, K.iron, 0, 0.02, 0.03), stick(K.iron, [0, 0.02, -0.02], [0, 0.07, -0.035], 0.005), box(0.06, 0.005, 0.005, K.iron, 0, 0.07, -0.035, FLAT));
  for (const s of [-1, 1]) T.add(cyl(0.016, 0.016, 0.008, 8, '#1d1a26', s * 0.038, 0.016, 0.06, { r: [0, 0, RIGHT] }));
  let y = 0.023;
  const n = 2 + Math.floor(Q() * 2);
  const kinds = ['trunk', 'case', 'hatbox', 'cage', 'skis', 'guitar'];
  const used = new Set();
  for (let i = 0; i < n; i++) {
    let k = pick(Q, kinds);
    while (used.has(k)) k = pick(Q, kinds);
    used.add(k);
    const c = pick(Q, [K.red, K.teal, '#8a5a3c', K.yellow, K.violet, K.blue]);
    if (k === 'trunk') {
      T.add(box(0.066, 0.04, 0.084, c, 0, y + 0.02, 0.03), box(0.068, 0.006, 0.086, K.brass, 0, y + 0.02, 0.03, FLAT));
      y += 0.04;
    } else if (k === 'case') {
      T.add(box(0.06, 0.026, 0.08, c, 0, y + 0.013, 0.03));
      for (const x of [-0.015, 0.015]) T.add(box(0.008, 0.027, 0.081, K.paper, x, y + 0.013, 0.03, FLAT));
      y += 0.026;
    } else if (k === 'hatbox') {
      T.add(cyl(0.03, 0.03, 0.034, 10, c, 0, y + 0.017, 0.03), cyl(0.032, 0.032, 0.006, 10, K.paper, 0, y + 0.034, 0.03, FLAT));
      y += 0.037;
    } else if (k === 'cage') {
      T.add(cyl(0.022, 0.024, 0.004, 8, K.brass, 0, y + 0.002, 0.03), P(G.dome(0.022, 8, 3), K.brass, 0, y + 0.04, 0.03));
      for (let j = 0; j < 6; j++) T.add(box(0.002, 0.038, 0.002, K.brass, Math.cos(j) * 0.021, y + 0.021, 0.03 + Math.sin(j) * 0.021, FLAT));
      T.add(P(G.sph(1, 5, 4), K.yellow, 0, y + 0.02, 0.03, { s: [0.008, 0.009, 0.012], noCast: true }));
      y += 0.06;
    } else if (k === 'skis') {
      T.add(box(0.012, 0.004, 0.17, c, -0.012, y + 0.004, 0.03, { r: [0.15, 0, 0] }), box(0.012, 0.004, 0.17, c, 0.012, y + 0.004, 0.03, { r: [0.15, 0, 0] }));
      y += 0.01;
    } else {
      T.add(P(G.sph(1, 7, 4), '#2f2b3d', 0, y + 0.012, 0.04, { s: [0.032, 0.012, 0.045] }), box(0.016, 0.012, 0.06, '#2f2b3d', 0, y + 0.012, -0.0));
      y += 0.024;
    }
  }
  const top = live(group(0, y, 0.03));
  top.add(box(0.04, 0.022, 0.05, pick(Q, [K.pink, K.green, K.orange]), 0, 0.011, 0), box(0.014, 0.006, 0.004, K.night, 0, 0.024, 0, FLAT));
  T.add(top);
  fig.add(T);
  g.add(fig);
  g.add(span(group(), [[0, 0.2, walk], [0, 0.2, -walk]]));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t * 0.12 + ph + seed * 0.37;
    const u = ((t % 1) + 1) % 1;
    const back = u > 0.5;
    const k = back ? (1 - u) * 2 : u * 2;
    fig.position.set(0, Math.abs(Math.sin(env.t * 9)) * 0.004, lerp(-walk, walk, smooth(k)));
    fig.rotation.y = back ? Math.PI : 0;
    top.rotation.z = Math.sin(env.t * 6) * 0.08;
  };
  return still(g);
}

/**
 * The things by the track: `what` 0 a semaphore signal on its lattice post, its red arm going
 * down for a train and up again, with a ladder and a lamp; 1 a water crane, a column with
 * its swinging arm and leather hose dripping, a coal bucket and a shovel at its foot.
 */
export function eastTrackside({ what = 0 } = {}) {
  const kind = what;
  const g = group();
  if (kind === 0) {
    g.add(box(0.04, 0.012, 0.04, K.stoneDark, 0, 0.006, 0));
    g.add(box(0.012, 0.34, 0.012, K.iron, 0, 0.17, 0));
    for (let i = 0; i < 7; i++) g.add(box(0.016, 0.003, 0.003, K.iron, 0, 0.03 + i * 0.045, 0.008, { r: [0, 0, (i % 2 ? 1 : -1) * 0.7], noCast: true }));
    for (const s of [-1, 1]) g.add(box(0.003, 0.24, 0.003, K.steelDark, s * 0.012, 0.13, 0.014, FLAT));
    for (let i = 0; i < 8; i++) g.add(box(0.026, 0.003, 0.003, K.steelDark, 0, 0.02 + i * 0.03, 0.014, FLAT));
    g.add(P(G.cone(0.01, 0.02, 6), K.iron, 0, 0.35, 0));
    const arm = live(group(0.006, 0.31, 0.012));
    arm.add(box(0.12, 0.016, 0.005, K.red, 0.06, 0, 0), box(0.01, 0.014, 0.006, K.paper, 0.1, 0, 0.001, FLAT));
    arm.add(cyl(0.012, 0.012, 0.006, 8, glow('#ff7a6a', '#e4483c', 0.6), -0.012, -0.012, 0.003, { r: [RIGHT, 0, 0], noCast: true }));
    g.add(arm);
    g.add(box(0.02, 0.026, 0.02, lampMat(), 0, 0.27, 0.018, FLAT));
    g.userData.tick = (env, ph = 0) => {
      const c = (((env.t + ph * 4) % 12) + 12) % 12;
      arm.rotation.z = -smooth((c - 2) / 0.8) * (1 - smooth((c - 8) / 0.8)) * 0.7;
    };
    return still(g);
  }
  g.add(cyl(0.03, 0.034, 0.016, 8, K.stoneDark, 0, 0.008, 0));
  g.add(P(turned([[0, 0], [0.018, 0], [0.016, 0.03], [0.014, 0.2], [0.02, 0.21], [0.02, 0.225], [0, 0.225]], 8), '#2f6657', 0, 0.016, 0));
  const arm = live(group(0, 0.23, 0));
  arm.add(P(bar([[0, 0, 0], [0.04, 0.02, 0], [0.1, 0.012, 0], [0.13, -0.01, 0]], 0.009, { sides: 5, seg: 10 }), '#2f6657'));
  arm.add(P(bar([[0.13, -0.012, 0], [0.134, -0.06, 0.006], [0.128, -0.1, 0.0]], 0.007, { sides: 4, seg: 6 }), '#5a3a2a', 0, 0, 0, FLAT));
  arm.add(ball(0.006, waterMat(), 0.128, -0.11, 0, FLAT, 4, 3));
  g.add(arm);
  g.add(stick(K.night, [-0.02, 0.16, 0], [-0.06, 0.12, 0], 0.005, FLAT));
  g.add(P(turned([[0, 0], [0.02, 0], [0.024, 0.03], [0, 0.03]], 7), '#3a3340', -0.06, 0, 0.04), box(0.04, 0.012, 0.03, '#2b2833', -0.06, 0.029, 0.04, FLAT));
  g.add(stick(K.woodDark, [-0.03, 0, 0.06], [-0.01, 0.1, 0.04], 0.005), box(0.02, 0.004, 0.024, K.steelDark, -0.032, 0.006, 0.066, { r: [0.3, 0, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    arm.rotation.y = Math.sin(env.t * 0.3 + ph) * 0.3;
  };
  return still(g);
}

// ================================================================ the castle of Vincennes: the fair

/**
 * A pavilion of the little medieval fair: a round tent of painted canvas in two colours with a
 * scalloped valance, a pole and a pennant on top, the door flap tied back on a glimpse of what
 * is sold (pies, pots, cloth). The seed picks colours, shape (round or a long ridge tent) and wares.
 */
export function eastFairTent({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 81);
  const pairs = [[K.red, K.paper], [K.blue, K.yellow], [K.green, K.paper], [K.violet, K.yellow], ['#ff9a3c', K.navy]];
  const [a, b] = pairs[Math.abs(Math.round(seed)) % pairs.length];
  const round = Math.abs(Math.round(seed)) % 3 !== 2;
  let topY = 0.14;
  if (round) {
    const R = 0.07;
    const N = 10;
    for (let i = 0; i < N; i++) g.add(P(G.cyl(R, R, 0.07, 1, TAU / N), i % 2 ? a : b, 0, 0.035, 0, { r: [0, (i / N) * TAU, 0] }));
    g.add(P(G.cone(R + 0.012, 0.07, N), a, 0, 0.105, 0, { s: [0.99, 1, 0.99] }));
    for (let i = 0; i < N; i++) {
      const t = ((i + 0.5) / N) * TAU;
      g.add(P(G.cyl(0.012, 0.012, 0.004, 6, Math.PI), b, Math.sin(t) * (R + 0.009), 0.064, Math.cos(t) * (R + 0.009), { r: [RIGHT, t, 0], noCast: true }));
    }
    g.add(box(0.05, 0.055, 0.004, '#3a2a2a', 0, 0.028, R - 0.002, FLAT));
    g.add(box(0.024, 0.06, 0.006, b, -0.032, 0.03, R + 0.004, { r: [0, -0.5, 0.15] }));
  } else {
    g.add(P(ridgeRoof(0.12, 0.16, 0.09), a, 0, 0.0, 0, { r: [0, RIGHT, 0] }));
    for (const s of [-1, 1]) g.add(box(0.162, 0.012, 0.004, b, 0, 0.006, s * 0.061, FLAT));
    g.add(box(0.004, 0.05, 0.04, '#3a2a2a', 0.0805, 0.025, 0, FLAT));
    topY = 0.1;
  }
  g.add(box(0.004, 0.06, 0.004, K.woodDark, 0, topY + 0.02, 0, FLAT));
  const pennant = live(P(G.cone(0.012, 0.05, 3), b, 0.024, topY + 0.044, 0, { r: [0, 0, -RIGHT], s: [1, 1, 0.3], noCast: true }));
  g.add(pennant);
  // the wares on a trestle by the door
  const wx = 0.07;
  g.add(box(0.07, 0.004, 0.03, K.woodPale, wx, 0.04, 0.06), stick(K.woodDark, [wx - 0.03, 0, 0.06], [wx - 0.03, 0.04, 0.06], 0.004), stick(K.woodDark, [wx + 0.03, 0, 0.06], [wx + 0.03, 0.04, 0.06], 0.004));
  const ware = Math.floor(Q() * 3);
  for (let i = 0; i < 3; i++) {
    const x = wx - 0.022 + i * 0.022;
    if (ware === 0) g.add(cyl(0.01, 0.01, 0.006, 7, '#e0a040', x, 0.045, 0.06), cyl(0.008, 0.008, 0.002, 7, '#c86a2a', x, 0.049, 0.06, FLAT));
    else if (ware === 1) g.add(P(turned([[0, 0], [0.007, 0], [0.01, 0.01], [0.006, 0.018], [0.007, 0.022], [0, 0.022]], 6), pick(Q, ['#c96a3c', '#4f74b8', '#7fae5a']), x, 0.042, 0.06));
    else g.add(box(0.018, 0.008, 0.024, pick(Q, BRIGHT), x, 0.046 + (i % 2) * 0.004, 0.06, { r: [0, Q() * 0.4, 0] }));
  }
  g.userData.tick = (env, ph = 0) => {
    pennant.rotation.y = Math.sin(env.t * 3 + ph * 4 + seed) * 0.3;
  };
  return still(g);
}

/**
 * Archery butts along X: two straw bosses on trestles with painted faces in rings, arrows in
 * them (one in the gold), and at `range` down +z the archer, who draws, looses and draws again,
 * the arrow flying the length of the range. A quiver at her feet.
 */
export function eastArchery({ range = 0.5 } = {}) {
  const g = group();
  const target = (x, rings) => {
    g.add(stick(K.woodDark, [x - 0.03, 0, -0.02], [x, 0.1, 0.0], 0.006), stick(K.woodDark, [x + 0.03, 0, -0.02], [x, 0.1, 0.0], 0.006), stick(K.woodDark, [x, 0, -0.05], [x, 0.08, -0.005], 0.006));
    g.add(cyl(0.05, 0.05, 0.03, 12, K.straw, x, 0.07, 0.01, { r: [RIGHT - 0.15, 0, 0] }));
    rings.forEach((c, i) => g.add(cyl(0.044 - i * 0.011, 0.044 - i * 0.011, 0.004, 12, c, x, 0.07 + 0.0025 * Math.sin(0.15), 0.026 + i * 0.0006, { r: [RIGHT - 0.15, 0, 0], noCast: true })));
  };
  target(-0.07, [K.paper, K.night, K.blue, K.red, K.yellow]);
  target(0.07, [K.paper, K.red, K.paper, K.red]);
  for (const [x, y, a] of [[0.07, 0.07, 0.2], [-0.07, 0.078, -0.3], [-0.09, 0.05, 0.1]]) g.add(stick(K.woodPale, [x, y, 0.03], [x + a * 0.04, y + 0.01, 0.08], 0.003, FLAT), box(0.008, 0.008, 0.002, K.red, x + a * 0.04, y + 0.01, 0.08, FLAT));
  // the archer, facing -z down the range
  const archer = group(0.0, 0, range);
  archer.rotation.y = Math.PI;
  archer.add(...folk('#2f8a5a', { head: SKIN[0], hair: '#c96a28', hat: null, arms: [[-1, -0.01, 0.02, 0.05]] }));
  archer.add(P(G.cone(0.02, 0.03, 3), '#2f6a45', 0, 0.165, 0, { r: [0.3, 0, 0], noCast: true }), box(0.003, 0.02, 0.003, K.red, 0, 0.19, -0.008, FLAT));
  archer.add(P(bar([[-0.03, 0.05, 0.05], [-0.04, 0.11, 0.065], [-0.03, 0.17, 0.05]], 0.003, { sides: 3, seg: 8 }), K.woodDark));
  const hand = live(group(0.024, 0.11, 0.0));
  hand.add(stick('#2f8a5a', [0, 0, 0], [-0.03, 0, 0.05], 0.01, FLAT), stick(K.woodPale, [-0.03, 0, 0.0], [-0.03, 0, 0.09], 0.003, FLAT));
  archer.add(hand);
  archer.add(box(0.016, 0.05, 0.016, '#8a5a3c', 0.05, 0.025, 0.02, { r: [0.2, 0, 0.2] }));
  g.add(archer);
  const arrow = ghost(live(group()));
  arrow.add(box(0.003, 0.003, 0.08, K.woodPale, 0, 0, 0, FLAT), box(0.008, 0.008, 0.012, K.red, 0, 0, 0.036, FLAT));
  g.add(arrow);
  g.add(span(group(), [[0, 0.2, range]]));
  g.userData.tick = (env, ph = 0) => {
    const c = (((env.t + ph * 3) % 4) + 4) % 4;
    const draw = smooth(c / 1.4);
    hand.position.z = -draw * 0.03;
    const fly = (c - 1.6) / 0.5;
    arrow.visible = fly > 0 && fly < 1;
    if (arrow.visible) arrow.position.set(lerp(0.0, 0.07, fly), 0.11 - fly * 0.04 + Math.sin(fly * Math.PI) * 0.03, lerp(range - 0.06, 0.05, fly));
    hand.visible = true;
  };
  return still(g);
}

/**
 * A knight of the fair on a hobby horse, with a cardboard helm and a wooden sword, galloping
 * his round of the green; behind him his squire knocks two halves of a coconut together for the
 * sound of hooves (a nod to a certain film about a grail). They go out along +x and come back.
 */
export function eastHobbyKnight({ run = 0.32 } = {}) {
  const g = group();
  const pair = live(group());
  const knight = group();
  knight.add(...folk('#c9d2e3', { head: '#c9d2e3', arms: [[1, 0.03, 0.04, 0.02]] }));
  knight.add(box(0.06, 0.06, 0.004, K.red, 0, 0.06, 0.022, FLAT), box(0.012, 0.05, 0.005, K.yellow, 0, 0.065, 0.025, FLAT), box(0.04, 0.01, 0.005, K.yellow, 0, 0.072, 0.025, FLAT));
  knight.add(box(0.02, 0.004, 0.006, K.night, 0, 0.125, 0.03, FLAT), P(G.cone(0.006, 0.03, 4), K.red, 0, 0.17, 0, FLAT));
  knight.add(stick('#c9a03a', [0.053, 0.12, 0.02], [0.07, 0.2, 0.02], 0.006, FLAT));
  // the hobby horse: a stick between his legs and a stuffed head with a mane
  knight.add(stick(K.woodDark, [0, 0.03, -0.06], [0, 0.08, 0.06], 0.006), P(G.sph(1, 6, 4), '#f1e3c2', 0, 0.09, 0.075, { s: [0.016, 0.022, 0.03], r: [0.5, 0, 0] }), box(0.004, 0.03, 0.02, '#8a5a3c', 0, 0.105, 0.065, { r: [0.5, 0, 0], noCast: true }));
  knight.rotation.y = RIGHT;
  pair.add(knight);
  const squire = group(-0.09, 0, 0);
  squire.rotation.y = RIGHT;
  squire.add(...folk('#8a5a3c', { head: SKIN[1], hat: '#5a6d8c', arms: [[-1, 0.0, 0.03, 0.04], [1, 0.0, 0.03, 0.04]] }));
  squire.add(box(0.03, 0.04, 0.02, '#c9925e', 0, 0.05, -0.024));
  const halves = [-1, 1].map((s) => {
    const h = live(P(G.dome(0.012, 6, 3), '#7a4a2a', s * 0.012, 0.1, 0.05, { r: [0, 0, s * RIGHT] }));
    squire.add(h);
    return h;
  });
  pair.add(squire);
  g.add(pair);
  g.add(span(group(), [[-run, 0.2, 0], [run, 0.2, 0]]));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t * 0.16 + ph;
    const u = ((t % 1) + 1) % 1;
    const back = u > 0.5;
    const k = smooth(back ? (1 - u) * 2 : u * 2);
    pair.position.set(lerp(-run * 0.7, run * 0.7, k), Math.abs(Math.sin(env.t * 10)) * 0.012, 0);
    pair.rotation.y = back ? Math.PI : 0;
    knight.rotation.x = Math.sin(env.t * 10) * 0.08;
    const clack = Math.abs(Math.sin(env.t * 10)) * 0.01;
    halves[0].position.x = -0.006 - clack;
    halves[1].position.x = 0.006 + clack;
  };
  return still(g);
}

/**
 * A banner on a pole, every one another: the seed picks the field and the charge (bend, chevron,
 * quarters, a pale, a cross, stars, chequers) in two colours, swallow-tailed or square, and the
 * finial. It stirs in the wind.
 */
export function eastBanner({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 91);
  const pairs = [[K.blue, K.yellow], [K.red, K.paper], [K.green, K.yellow], [K.navy, K.red], [K.yellow, K.night], [K.violet, K.paper], [K.paper, K.blue]];
  const [f, c] = pairs[Math.abs(Math.round(seed)) % pairs.length];
  const H = 0.3 + Q() * 0.06;
  g.add(cyl(0.004, 0.005, H, 5, K.woodDark, 0, H / 2, 0), cyl(0.014, 0.018, 0.012, 6, K.stoneDark, 0, 0.006, 0));
  g.add(Math.floor(Q() * 2) ? ball(0.009, gold(), 0, H + 0.006, 0, FLAT, 6, 4) : P(G.cone(0.008, 0.024, 4), gold(), 0, H + 0.012, 0, FLAT));
  g.add(box(0.06, 0.004, 0.004, K.woodDark, 0.03, H - 0.01, 0, FLAT));
  const flag = live(group(0.002, H - 0.012, 0));
  const W = 0.058;
  const L = 0.1;
  flag.add(box(W, L, 0.003, f, W / 2, -L / 2, 0));
  const charge = Math.abs(Math.round(seed)) % 7;
  const add = (w, h, x, y, r = 0) => flag.add(box(w, h, 0.0035, c, x, y, 0, { r: [0, 0, r], noCast: true }));
  if (charge === 0) add(0.012, 0.12, W / 2, -L / 2, 0.5);
  else if (charge === 1) { add(0.012, 0.05, W / 2 - 0.013, -L / 2, -0.7); add(0.012, 0.05, W / 2 + 0.013, -L / 2, 0.7); }
  else if (charge === 2) { add(W / 2, L / 2, W / 4, -L / 4); add(W / 2, L / 2, (3 * W) / 4, -(3 * L) / 4); }
  else if (charge === 3) add(W / 3, L, W / 2, -L / 2);
  else if (charge === 4) { add(0.01, L, W / 2, -L / 2); add(W, 0.01, W / 2, -L * 0.4); }
  else if (charge === 5) for (const [x, y] of [[0.015, -0.02], [0.043, -0.02], [0.029, -0.05], [0.015, -0.08], [0.043, -0.08]]) flag.add(P(G.cyl(0.009, 0.009, 0.0035, 5), c, x, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  else for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) add(W / 3, L / 5, (i + 0.5) * (W / 3), -(j + 0.5) * (L / 5));
  if (Q() > 0.5) flag.add(P(G.cone(0.02, 0.03, 3), '#7fdc58', W / 2, -L - 0.004, 0, { r: [0, 0, Math.PI], s: [1, 1, 0.12], noCast: true }));
  g.add(flag);
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 1.7 + ph * 3 + seed) * 0.35 - 0.2;
  };
  return still(g);
}

/**
 * A few sheep grazing, each its own: fleece cream or brown, a black face or a white one, one
 * lying down, one with its head down eating, a lamb that skips now and then. `n` up to four.
 */
export function eastSheep({ n = 3, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 101);
  const spots = [[0, 0], [0.09, 0.05], [-0.07, 0.07], [0.05, -0.07]];
  let lamb = null;
  for (let i = 0; i < Math.min(4, n); i++) {
    const [x, z] = spots[i];
    const fleece = Q() > 0.75 ? '#9a7a5a' : K.paper;
    const face = Q() > 0.5 ? '#2f2b3d' : '#f6e8d0';
    const k = i === n - 1 ? 0.65 : 0.9 + Q() * 0.2;
    const lying = i === 1;
    const s = group(x, 0, z);
    s.rotation.y = Q() * TAU;
    s.scale.setScalar(mm(k));
    s.add(P(G.ico(0.03, 1), fleece, 0, lying ? 0.026 : 0.05, 0, { s: [1.4, 0.95, 1] }));
    s.add(P(G.ico(0.018, 0), fleece, 0.01, lying ? 0.045 : 0.072, 0, FLAT));
    const head = group(0.045, lying ? 0.04 : 0.06, 0);
    head.add(P(G.sph(1, 6, 4), face, 0.012, 0, 0, { s: [0.018, 0.013, 0.012] }));
    for (const sz of [-1, 1]) head.add(box(0.012, 0.004, 0.006, face, 0.002, 0.006, sz * 0.012, { r: [sz * 0.4, 0, 0], noCast: true }));
    if (i === 2) head.rotation.z = -0.9;
    s.add(head);
    if (!lying) for (const [lx, lz] of [[0.025, 0.014], [0.025, -0.014], [-0.025, 0.014], [-0.025, -0.014]]) s.add(box(0.006, 0.03, 0.006, '#2f2b3d', lx, 0.015, lz));
    if (i === n - 1) lamb = live(s);
    g.add(s);
  }
  g.add(P(G.ico(0.012, 0), '#ffd24d', -0.02, 0.005, -0.06, FLAT), P(G.ico(0.01, 0), K.paper, 0.1, 0.005, -0.02, FLAT));
  g.userData.tick = (env, ph = 0) => {
    if (!lamb) return;
    const c = (((env.t + ph * 5 + seed) % 5) + 5) % 5;
    lamb.position.y = hump(c, 0, 0.35) * 0.04 + hump(c, 0.4, 0.75) * 0.03;
  };
  return still(g);
}

// ================================================================ the Jardin des Plantes, second pass

/**
 * A row of the garden's clipped plane trees along local z, `len` long: the crowns are cut square
 * into one long green curtain, every crown another height, width and green, with tufts that have
 * grown out since the last trim; under them the mottled trunks, each leaning its own way.
 */
export function eastClippedPlanes({ n = 5, len = 0.64, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 211);
  const step = len / n;
  const greens = ['#4fb84a', '#45ac43', '#5cc24a', '#3f9f45', '#58bb3f'];
  for (let i = 0; i < n; i++) {
    const z = mm(-len / 2 + step * (i + 0.5));
    const h0 = 0.15 + Q() * 0.02;
    const lean = (Q() - 0.5) * 0.12;
    g.add(cyl(0.011, 0.015, h0 + 0.02, 6, '#b8a58a', 0, (h0 + 0.02) / 2, z, { r: [lean, 0, (Q() - 0.5) * 0.1] }));
    for (let k = 0; k < 3; k++) g.add(box(0.012, 0.018, 0.004, pick(Q, ['#e8dcc0', '#8f8170', '#d4c4a2']), (Q() - 0.5) * 0.008, 0.03 + k * 0.04 + Q() * 0.02, z + 0.013, FLAT));
    g.add(P(G.cone(0.03, 0.016, 6), '#8f8170', 0, 0.008, z, FLAT));
    const cw = 0.1 + Q() * 0.016;
    const ch = 0.1 + Q() * 0.03;
    const green = greens[(i + seed) % greens.length];
    g.add(box(cw, ch, step * 1.02, green, 0, h0 + ch / 2, z));
    g.add(box(cw - 0.016, 0.014, step * 0.9, tone(green, 0.18), 0, h0 + ch + 0.007, z));
    g.add(box(cw * 0.9, 0.012, step * 0.86, tone(green, -0.2), 0, h0 - 0.004, z, FLAT));
    for (let k = 0; k < 3; k++) {
      const side = Q() > 0.5 ? 1 : -1;
      g.add(P(G.ico(0.016 + Q() * 0.01, 0), tone(green, 0.1 - Q() * 0.2), side * cw / 2, h0 + 0.02 + Q() * (ch - 0.02), z + (Q() - 0.5) * step * 0.7));
    }
    if (Q() > 0.55) g.add(P(G.ico(0.014, 0), tone(green, 0.25), (Q() - 0.5) * cw * 0.6, h0 + ch + 0.016, z + (Q() - 0.5) * step * 0.5, FLAT));
  }
  return g;
}

/**
 * The front of the Grande Galerie de l'Évolution, facing +z and kept low: the stone front with
 * its tall arched windows between pilasters, the projecting middle with three arched doors up a
 * flight of steps, the balustrade along the top, and behind it the zinc roof and the long glass
 * roof of the great hall. Two bronze beasts on plinths flank the steps.
 */
export function eastGalerie({ len = 0.9 } = {}) {
  const g = group();
  const D = 0.12;
  const H = 0.095;
  const front = D / 2;
  g.add(box(len, 0.014, D + 0.01, K.stoneDark, 0, 0.007, 0));
  g.add(box(len, H, D, K.stone, 0, 0.014 + H / 2, 0));
  g.add(box(len + 0.006, 0.008, D + 0.008, K.stoneShade, 0, 0.014 + H - 0.004, 0, FLAT));
  // the balustrade
  for (let x = -len / 2 + 0.012; x < len / 2 - 0.006; x += 0.016) g.add(box(0.005, 0.012, 0.005, K.cream, mm(x), 0.014 + H + 0.006, front - 0.004, FLAT));
  g.add(box(len, 0.004, 0.008, K.cream, 0, 0.014 + H + 0.014, front - 0.004, FLAT));
  // the roofs: zinc behind the balustrade, the glass hall along the middle
  g.add(P(ridgeRoof(len - 0.03, D - 0.03, 0.03), '#8f96a8', 0, 0.014 + H, -0.006));
  const glass = glassMat();
  g.add(P(ridgeRoof(len * 0.62, 0.05, 0.03), glass, 0, 0.014 + H + 0.022, -0.012));
  const base = 0.014 + H + 0.022;
  for (let x = -len * 0.3; x <= len * 0.3 + 0.001; x += 0.04) g.add(P(bar([[mm(x), base, -0.037], [mm(x), base + 0.031, -0.012], [mm(x), base, 0.013]], 0.0018, { sides: 3, seg: 4 }), K.iron, 0, 0, 0, FLAT));
  // the bays: arched windows between pilasters, skipping the middle
  const mid = 0.2;
  const bay = 0.05;
  for (let x = -len / 2 + bay / 2 + 0.01; x < len / 2 - 0.01; x += bay) {
    if (Math.abs(x) < mid / 2 + 0.01) continue;
    g.add(box(0.022, 0.044, 0.004, '#3a4f7a', mm(x), 0.05, front + 0.001, FLAT));
    g.add(P(G.cyl(0.011, 0.011, 0.004, 8, Math.PI), '#3a4f7a', mm(x), 0.072, front + 0.001, { r: [RIGHT, RIGHT, 0], noCast: true }));
    g.add(box(0.026, 0.004, 0.006, K.stoneShade, mm(x), 0.026, front + 0.002, FLAT));
    g.add(box(0.008, H - 0.012, 0.006, K.cream, mm(x + bay / 2), 0.014 + (H - 0.012) / 2, front + 0.002, FLAT));
  }
  // the middle: a projecting pavilion, a little taller, with three doors and the steps
  const MH = H + 0.03;
  g.add(box(mid, MH, 0.03, K.cream, 0, 0.014 + MH / 2, front + 0.008));
  g.add(box(mid + 0.008, 0.008, 0.036, K.stoneShade, 0, 0.014 + MH, front + 0.008, FLAT));
  g.add(P(G.cyl(0.03, 0.03, 0.03, 10, Math.PI), K.stone, 0, 0.014 + MH + 0.004, front + 0.008, { r: [RIGHT, RIGHT, 0] }));
  g.add(P(G.cyl(0.012, 0.012, 0.004, 8), '#3a4f7a', 0, 0.014 + MH + 0.014, front + 0.024, { r: [RIGHT, 0, 0], noCast: true }));
  for (const x of [-0.06, 0, 0.06]) {
    g.add(box(0.03, 0.05, 0.004, '#2f3b5c', x, 0.044, front + 0.024, FLAT));
    g.add(P(G.cyl(0.015, 0.015, 0.004, 8, Math.PI), '#2f3b5c', x, 0.069, front + 0.024, { r: [RIGHT, RIGHT, 0], noCast: true }));
    g.add(box(0.01, MH - 0.01, 0.006, K.stone, x + 0.03, 0.014 + (MH - 0.01) / 2, front + 0.025, FLAT));
  }
  g.add(box(0.01, MH - 0.01, 0.006, K.stone, -0.09, 0.014 + (MH - 0.01) / 2, front + 0.025, FLAT));
  for (let i = 0; i < 3; i++) g.add(box(mid - 0.02 + i * 0.03, 0.006, 0.012, i % 2 ? K.stoneShade : K.stone, 0, 0.003 + i * 0.005, front + 0.05 - i * 0.01));
  // the two beasts in bronze: an elephant and a rhinoceros, more or less
  const bronze = '#6d5a3a';
  for (const s of [-1, 1]) {
    const x = s * (mid / 2 + 0.03);
    g.add(box(0.03, 0.024, 0.03, K.stoneShade, x, 0.012, front + 0.04));
    g.add(P(G.sph(1, 7, 5), bronze, x, 0.044, front + 0.04, { s: [0.018, 0.013, 0.011] }));
    for (const [lx, lz] of [[-0.01, -0.006], [0.01, -0.006], [-0.01, 0.006], [0.01, 0.006]]) g.add(box(0.005, 0.014, 0.005, bronze, x + lx, 0.031, front + 0.04 + lz, FLAT));
    g.add(ball(0.009, bronze, x - s * 0.018, 0.05, front + 0.04, FLAT, 6, 4));
    if (s < 0) g.add(stick(bronze, [x + 0.026, 0.048, front + 0.04], [x + 0.034, 0.03, front + 0.042], 0.004, FLAT));
    else g.add(P(G.cone(0.004, 0.012, 4), K.stoneShade, x - 0.028, 0.06, front + 0.04, { r: [0, 0, 0.7], noCast: true }));
  }
  return g;
}

/**
 * The little maze hill with Buffon's gloriette on top: a round grassy hill wound with a spiral
 * walk between yew hedges, shrubs on its slopes, and at the summit the iron pavilion on its ring
 * of columns, its domed lattice roof and the sundial sphere above. A visitor climbs the spiral.
 */
export function eastMazeHill({ r = 0.15 } = {}) {
  const g = group();
  const H = r * 0.62;
  g.add(P(G.dome(r, 14, 6), '#5cb84a', 0, 0, 0, { s: [1, H / r, 1] }));
  const height = (d) => H * Math.sqrt(Math.max(0, 1 - (d / r) ** 2));
  const walk = [];
  const hedge = [];
  const turns = 2.2;
  for (let i = 0; i <= 44; i++) {
    const u = i / 44;
    const a = u * turns * TAU;
    const d = r * (0.94 - u * 0.78);
    walk.push([mm(Math.cos(a) * d), mm(height(d) + 0.003), mm(Math.sin(a) * d)]);
    const d2 = Math.min(r * 0.98, d + r * 0.18);
    hedge.push([mm(Math.cos(a) * d2), mm(height(d2) + 0.008), mm(Math.sin(a) * d2)]);
  }
  g.add(P(bar(walk, 0.007, { sides: 4, seg: 88 }), '#efe0bf', 0, 0, 0, { s: [1, 0.5, 1], noCast: true }));
  g.add(P(bar(hedge, 0.009, { sides: 5, seg: 88 }), '#2a8a4a'));
  const Q = rng(17);
  for (let i = 0; i < 9; i++) {
    const a = Q() * TAU;
    const d = r * (0.5 + Q() * 0.42);
    g.add(P(G.ico(0.012 + Q() * 0.008, 0), pick(Q, ['#2f9c4a', '#3fb85a', '#7fc24a', '#ff8fb0']), mm(Math.cos(a) * d), mm(height(d) + 0.008), mm(Math.sin(a) * d), FLAT));
  }
  // the gloriette
  const top = H;
  const iron = '#3a3340';
  g.add(cyl(0.04, 0.044, 0.008, 12, K.stoneShade, 0, top + 0.002, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(cyl(0.0025, 0.0025, 0.06, 4, iron, mm(Math.cos(a) * 0.034), top + 0.036, mm(Math.sin(a) * 0.034), FLAT));
  }
  g.add(P(G.tor(0.035, 0.003, 3, 16), iron, 0, top + 0.066, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.dome(0.038, 10, 4), mat(iron, { transparent: true, opacity: 0.55 }), 0, top + 0.066, 0, { s: [1, 0.8, 1], noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(P(bar([[Math.cos(a) * 0.037, 0, Math.sin(a) * 0.037], [Math.cos(a) * 0.028, 0.02, Math.sin(a) * 0.028], [0, 0.031, 0]].map((p) => p.map(mm)), 0.002, { sides: 3, seg: 6 }), iron, 0, top + 0.066, 0, FLAT));
  }
  g.add(P(G.tor(0.012, 0.0015, 3, 12), gold(), 0, top + 0.112, 0, FLAT), P(G.tor(0.012, 0.0015, 3, 12), gold(), 0, top + 0.112, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(ball(0.004, gold(), 0, top + 0.112, 0, FLAT, 5, 4), cyl(0.002, 0.002, 0.016, 4, iron, 0, top + 0.1, 0, FLAT));
  // the visitor on the spiral walk
  const walker = live(group());
  walker.add(...put(folk(K.violet, { head: SKIN[2], hair: '#f0cf6a' }), 0, 0, 0, 0, 0.55));
  g.add(walker);
  const route = walk.map(([x, y, z]) => [x, z, y]);
  const L = pathLength(route);
  g.userData.tick = (env, ph = 0) => {
    const u = (((env.t * 0.025 + ph) % 1) + 1) % 1;
    const k = u < 0.5 ? u * 2 : 2 - u * 2;
    runAlong(walker, route, k * L, 0.004, 0);
    if (u >= 0.5) walker.rotation.y += Math.PI;
  };
  return still(g);
}

/**
 * The old cedar of Lebanon on its mound: a broad trunk that forks low, and the great flat layers
 * of dark blue-green foliage held out sideways, each tier its own reach; a low iron railing round
 * the foot, a couple of fallen cones and the gravel ring where visitors stop to look up.
 */
export function eastCedarMound({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 307);
  g.add(P(G.dome(0.19, 14, 5), '#62bd4c', 0, 0, 0, { s: [1, 0.26, 1] }));
  g.add(P(G.tor(0.07, 0.01, 3, 16), '#efe0bf', 0, 0.042, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const y0 = 0.045;
  g.add(P(turned([[0, 0], [0.034, 0], [0.026, 0.02], [0.021, 0.07], [0.019, 0.1], [0, 0.1]], 8), '#7a5a44', 0, y0, 0));
  const limbs = [[0.08, 0.17, 0.03], [-0.07, 0.2, -0.04], [0.02, 0.26, -0.07], [-0.03, 0.15, 0.08]];
  for (const [x, y, z] of limbs) g.add(P(bar([[0, y0 + 0.08, 0], [x * 0.5, y0 + y * 0.8, z * 0.5], [x, y0 + y, z]].map((p) => p.map(mm)), 0.008, { sides: 5, seg: 6 }), '#6f4f3c'));
  const tiers = [[0.06, 0.13, 0.14], [-0.07, 0.16, 0.15], [0.03, 0.21, 0.12], [-0.02, 0.26, 0.1], [0.04, 0.3, 0.07]];
  const greens = ['#2f7a5a', '#2a6e52', '#357f5e', '#2c7656', '#3a8a62'];
  tiers.forEach(([x, y, rr], i) => {
    const ang = Q() * TAU;
    const ox = mm(x + Math.cos(ang) * 0.02);
    const oz = mm(Math.sin(ang) * 0.04 - x * 0.3);
    g.add(P(G.ico(rr, 1), greens[i], ox, y0 + y, oz, { s: [1, 0.24, 0.85 + Q() * 0.2] }));
    g.add(P(G.ico(rr * 0.7, 0), tone(greens[i], 0.15), ox + (Q() - 0.5) * 0.03, y0 + y + 0.016, oz + (Q() - 0.5) * 0.03, { s: [1, 0.3, 1] }));
  });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.add(box(0.003, 0.022, 0.003, K.iron, mm(Math.cos(a) * 0.05), 0.05, mm(Math.sin(a) * 0.05), FLAT));
  }
  g.add(P(G.tor(0.05, 0.0018, 3, 16), K.iron, 0, 0.06, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 3; i++) g.add(P(G.sph(0.007, 5, 4), '#8a6a4a', mm(0.09 + Q() * 0.04), 0.03, mm((Q() - 0.5) * 0.12), { s: [1, 1.3, 1], noCast: true }));
  return g;
}

/**
 * The botanical school: rows of long narrow beds on gravel, each row split into plots of another
 * family (round flowers, spikes, grasses, cabbage leaves, tall sunflowers, low mats), each plot
 * with its little blank tablet on a stake, the rows edged in clipped box.
 */
export function eastBotanySchool({ w = 0.62, d = 0.38, rows = 5, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 401);
  g.add(box(w, 0.004, d, '#efe0bf', 0, 0.002, 0, FLAT));
  const bed = (d - 0.03) / rows - 0.026;
  const colors = [K.red, K.pink, K.yellow, K.violet, K.orange, '#ffffff', '#8fb8ff', '#ff6fa0'];
  for (let r = 0; r < rows; r++) {
    const z = mm(-d / 2 + 0.03 + r * (bed + 0.026) + bed / 2);
    g.add(box(w - 0.04, 0.008, bed, '#8a5a3c', 0, 0.006, z));
    for (const s of [-1, 1]) g.add(box(w - 0.04, 0.012, 0.007, '#2f8f4a', 0, 0.008, mm(z + s * (bed / 2 + 0.002)), FLAT));
    const plots = 2 + Math.floor(Q() * 2);
    const pw = (w - 0.06) / plots;
    for (let p = 0; p < plots; p++) {
      const x0 = -w / 2 + 0.03 + p * pw;
      const kind = Math.floor(Q() * 6);
      const c = pick(Q, colors);
      const n = Math.max(3, Math.round(pw / 0.026));
      for (let i = 0; i < n; i++) {
        const x = mm(x0 + 0.014 + (i + Q() * 0.3) * ((pw - 0.024) / n));
        const zz = mm(z + (Q() - 0.5) * bed * 0.4);
        if (kind === 0) {
          g.add(P(G.ico(0.009, 0), K.leafDark, x, 0.016, zz, FLAT), P(G.ico(0.006, 0), c, x, 0.024, zz, FLAT));
        } else if (kind === 1) {
          g.add(P(G.cone(0.006, 0.032 + Q() * 0.01, 4), i % 2 ? c : tone(c, -0.2), x, 0.028, zz, FLAT));
        } else if (kind === 2) {
          for (const t of [-0.3, 0, 0.3]) g.add(box(0.002, 0.026, 0.004, i % 2 ? '#c9d67a' : '#9fc25a', mm(x + t * 0.01), 0.022, zz, { r: [0, 0, t], noCast: true }));
        } else if (kind === 3) {
          g.add(P(G.dome(0.01, 6, 3), i % 2 ? '#6fa89a' : '#7fb8a0', x, 0.01, zz, { s: [1, 0.8, 1], noCast: true }));
        } else if (kind === 4 && i % 2 === 0) {
          g.add(box(0.003, 0.05, 0.003, K.leafDark, x, 0.035, zz, FLAT), cyl(0.009, 0.009, 0.004, 7, K.yellow, x, 0.062, zz + 0.002, { r: [0.9, 0, 0], noCast: true }), cyl(0.004, 0.004, 0.005, 6, K.woodDark, x, 0.062, zz + 0.004, { r: [0.9, 0, 0], noCast: true }));
        } else {
          g.add(box(0.02, 0.006, 0.014, i % 2 ? c : tone(c, 0.4), x, 0.012, zz, FLAT));
        }
      }
      // the plot's tablet
      const tx = mm(x0 + 0.008);
      g.add(box(0.003, 0.024, 0.003, K.iron, tx, 0.016, mm(z + bed / 2 - 0.004), FLAT));
      g.add(box(0.016, 0.01, 0.002, K.paper, tx, 0.03, mm(z + bed / 2 - 0.003), { r: [-0.6, 0, 0], noCast: true }));
    }
  }
  return g;
}

/**
 * A green Paris park bench on cast-iron ends, facing +z, and who sits on it: `what` 0 a botanist
 * in a panama drawing in a sketchbook, the green specimen tin on its strap beside her; 1 a father
 * behind his paper while his child runs a hoop up and down the walk in front.
 */
export function eastBenchFolk({ what = 0, run = 0.16 } = {}) {
  const g = group();
  const bench = '#2f7a4f';
  for (const z of [-0.008, 0.006, 0.02]) g.add(box(0.12, 0.004, 0.011, bench, 0, 0.04, z));
  for (const y of [0.058, 0.075]) g.add(box(0.12, 0.012, 0.004, bench, 0, y, -0.019, { r: [-0.2, 0, 0] }));
  for (const s of [-1, 1]) {
    g.add(stick(K.iron, [s * 0.055, 0, 0.024], [s * 0.055, 0.04, 0.012], 0.006, FLAT), stick(K.iron, [s * 0.055, 0, -0.016], [s * 0.055, 0.082, -0.022], 0.006, FLAT));
    g.add(box(0.006, 0.004, 0.034, K.iron, s * 0.055, 0.05, 0.004, FLAT));
  }
  const seat = 0.042;
  if (what === 0) {
    const sitter = group(-0.02, seat, 0);
    sitter.add(...folk('#e6c18d', { head: SKIN[0], hat: null, sit: true, drop: 0.036, legs: '#6d5a3a' }));
    sitter.add(cyl(0.034, 0.034, 0.004, 9, '#f4e6c0', 0, 0.132, 0, FLAT), cyl(0.022, 0.022, 0.016, 9, '#f4e6c0', 0, 0.141, 0), cyl(0.0225, 0.0225, 0.004, 9, '#3a3340', 0, 0.137, 0, FLAT));
    sitter.add(box(0.05, 0.003, 0.036, K.paper, 0, 0.034, 0.05, { r: [-0.5, 0, 0], noCast: true }), box(0.05, 0.002, 0.036, '#9a6a44', 0, 0.032, 0.049, { r: [-0.5, 0, 0], noCast: true }));
    sitter.add(box(0.026, 0.002, 0.012, '#6fa89a', -0.008, 0.036, 0.048, { r: [-0.5, 0, 0], noCast: true }));
    sitter.add(stick('#e6c18d', [-0.023, 0.058, 0], [-0.012, 0.036, 0.04], 0.01, FLAT));
    const hand = live(group(0.023, 0.058, 0));
    hand.add(stick('#e6c18d', [0, 0, 0], [-0.005, -0.016, 0.042], 0.01, FLAT), box(0.003, 0.018, 0.003, K.yellow, -0.006, -0.012, 0.046, { r: [0.5, 0, 0.3], noCast: true }));
    sitter.add(hand);
    g.add(sitter);
    g.add(P(G.cyl(0.013, 0.013, 0.04, 9), '#3f8f5a', 0.035, seat + 0.014, 0.004, { r: [0, 0, RIGHT] }), cyl(0.0135, 0.0135, 0.004, 9, K.brass, 0.015, seat + 0.014, 0.004, { r: [0, 0, RIGHT], noCast: true }));
    g.add(P(G.tor(0.016, 0.0015, 3, 10, Math.PI), '#5a3a2a', 0.035, seat + 0.026, 0.004, { r: [0, RIGHT, 0], noCast: true }));
    g.userData.tick = (env, ph = 0) => {
      const t = env.t * 3 + ph * 7;
      hand.rotation.set(Math.sin(t) * 0.12, 0, Math.sin(t * 1.7) * 0.18);
    };
    return still(g);
  }
  const reader = group(0.02, seat, 0);
  reader.add(...folk('#3a6fd4', { head: SKIN[1], hat: '#2f2b3d', sit: true, drop: 0.036, legs: '#3a3340', arms: [[-1, 0.0, 0.01, 0.04], [1, 0.0, 0.01, 0.04]] }));
  reader.add(box(0.07, 0.05, 0.002, '#f4efe0', 0, 0.09, 0.046, { r: [-0.15, 0, 0], noCast: true }), box(0.07, 0.003, 0.0025, '#c4ae86', 0, 0.1, 0.0475, { r: [-0.15, 0, 0], noCast: true }), box(0.002, 0.05, 0.0025, '#c4ae86', 0, 0.09, 0.0472, { r: [-0.15, 0, 0], noCast: true }));
  g.add(reader);
  g.add(P(G.sph(1, 6, 4), '#c9925e', -0.04, seat + 0.012, 0.006, { s: [0.02, 0.012, 0.012] }));
  // the child with the hoop, up and down the walk in front
  const kid = live(group(0, 0, 0.09));
  const child = group();
  child.add(...put(folk(K.red, { head: SKIN[0], hair: '#f08a3c', arms: [[1, 0.01, -0.02, 0.04]] }), 0, 0, 0, 0, 0.7));
  kid.add(child);
  const hoop = live(group(0, 0.034, 0.05));
  hoop.add(P(G.tor(0.032, 0.0025, 3, 14), K.yellow, 0, 0, 0, { r: [0, RIGHT, 0], noCast: true }));
  kid.add(hoop, stick(K.woodDark, [0.016, 0.06, 0.028], [0.002, 0.04, 0.05], 0.003, FLAT));
  g.add(kid);
  g.add(span(group(), [[-run - 0.04, 0.1, 0.09], [run + 0.04, 0.1, 0.16]]));
  g.userData.tick = (env, ph = 0) => {
    const u = (((env.t * 0.12 + ph) % 1) + 1) % 1;
    const back = u > 0.5;
    const k = smooth(back ? (1 - u) * 2 : u * 2);
    kid.position.set(lerp(-run, run, k), Math.abs(Math.sin(env.t * 11)) * 0.006, 0.09);
    kid.rotation.y = back ? -RIGHT : RIGHT;
    hoop.rotation.x = -lerp(-run, run, k) / 0.032;
  };
  return still(g);
}

/**
 * Meadow flowers in a patch `w` by `d`: daisies, buttercups, cornflowers and clover heads with
 * tufts of longer grass between, scattered by the seed, kept out of `keep` ([x, z, r] circles).
 */
export function eastMeadow({ w = 0.4, d = 0.3, n = 40, seed = 0, keep = [] } = {}) {
  const g = group();
  const Q = rng(seed + 503);
  const flowers = ['#ffffff', '#ffffff', '#ffd24d', '#8fb8ff', '#ff9ac0', '#f7f0c0'];
  let placed = 0;
  for (let i = 0; i < n * 3 && placed < n; i++) {
    const x = mm((Q() - 0.5) * w);
    const z = mm((Q() - 0.5) * d);
    if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr)) continue;
    placed += 1;
    if (placed % 3 === 0) {
      g.add(P(G.cone(0.007, 0.018, 3), pick(Q, ['#4f9f3a', '#6fb848', '#8fbf4a']), x, 0.009, z, { r: [0, Q() * TAU, (Q() - 0.5) * 0.4], noCast: true }));
    } else {
      const c = pick(Q, flowers);
      g.add(P(G.ico(0.0055, 0), c, x, 0.008, z, { s: [1, 0.6, 1], noCast: true }));
      if (c === '#ffffff') g.add(ball(0.0025, '#ffcb47', x, 0.0115, z, FLAT, 4, 2));
    }
  }
  return g;
}

// ================================================================ the Bois de Vincennes round the moat

/**
 * A corner of the lake in the wood: the water as a quarter round in the corner beyond local
 * (-0.14, -0.14), its stone edge, reeds, the round temple on its rock island, a rowing boat that
 * pulls slowly along the bank and back, and a pair of ducks.
 */
export function eastRowingPond({ r = 0.34 } = {}) {
  const g = group();
  const c = [-0.14, -0.14];
  const arc = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * RIGHT;
    arc.push([mm(c[0] + Math.cos(a) * r), mm(c[1] + Math.sin(a) * r)]);
  }
  g.add(P(geo(`eastPond|${r}`, () => polySlab([c, ...arc], 0, 0.008)), waterMat(), 0, 0, 0, FLAT));
  g.add(P(bar(arc.map(([x, z]) => [x, 0.008, z]), 0.008, { sides: 4, seg: 36 }), K.stoneShade, 0, 0, 0, FLAT));
  const Q = rng(29);
  for (let i = 0; i < 5; i++) {
    const a = (0.12 + Q() * 0.76) * RIGHT;
    const d = r - 0.025;
    const x = mm(c[0] + Math.cos(a) * d);
    const z = mm(c[1] + Math.sin(a) * d);
    for (let k = 0; k < 4; k++) g.add(box(0.003, 0.03 + Q() * 0.02, 0.003, k % 2 ? '#6f9f3a' : '#8fbf4a', mm(x + (Q() - 0.5) * 0.02), 0.022, mm(z + (Q() - 0.5) * 0.02), { r: [(Q() - 0.5) * 0.4, 0, (Q() - 0.5) * 0.4], noCast: true }));
    if (i % 2) g.add(P(G.cone(0.004, 0.014, 4), '#7a4a2a', x, 0.05, z, FLAT));
  }
  // the temple on its island
  const tx = -0.1;
  const tz = -0.1;
  g.add(P(G.dod(0.035), '#c9b79a', tx, 0.012, tz, { s: [1, 0.55, 1] }), P(G.ico(0.018, 0), '#3fb85a', tx + 0.02, 0.018, tz + 0.016, { s: [1, 0.6, 1] }));
  g.add(cyl(0.028, 0.03, 0.008, 10, K.stone, tx, 0.03, tz));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    g.add(cyl(0.003, 0.003, 0.04, 5, K.cream, mm(tx + Math.cos(a) * 0.022), 0.055, mm(tz + Math.sin(a) * 0.022), FLAT));
  }
  g.add(cyl(0.028, 0.028, 0.006, 10, K.stone, tx, 0.078, tz), P(G.dome(0.026, 10, 4), K.stoneShade, tx, 0.081, tz), ball(0.005, K.stone, tx, 0.108, tz, FLAT, 5, 4));
  // the boat and its rower
  const boat = live(group());
  boat.add(P(G.sph(1, 8, 4, ), '#c9925e', 0, 0.01, 0, { s: [0.016, 0.009, 0.042] }), box(0.026, 0.003, 0.05, '#e6c18d', 0, 0.016, 0, FLAT));
  const rower = group(0, 0.014, 0);
  rower.add(...folk('#ffffff', { head: SKIN[1], hat: '#f4e6c0', sit: true, drop: 0 }));
  rower.scale.setScalar(0.6);
  boat.add(rower);
  const oars = live(group(0, 0.03, 0.004));
  for (const s of [-1, 1]) oars.add(stick(K.woodPale, [0, 0, 0], [s * 0.05, -0.024, 0.006], 0.003, FLAT), box(0.012, 0.002, 0.008, K.woodPale, s * 0.05, -0.024, 0.006, FLAT));
  boat.add(oars);
  g.add(boat);
  const ducks = live(group());
  for (const [dx, dz, k] of [[0, 0, 1], [0.03, -0.012, 0.85]]) ducks.add(...put(birdParts(1.1 * k, k < 1 ? '#a88a6a' : '#f4efe0', k < 1 ? '#7a5a3a' : '#2f7a5a', K.orange), dx, -0.01, dz));
  g.add(ducks);
  g.userData.tick = (env, ph = 0) => {
    const u = (((env.t * 0.05 + ph) % 1) + 1) % 1;
    const back = u > 0.5;
    const k = smooth(back ? (1 - u) * 2 : u * 2);
    const a = (0.15 + k * 0.7) * RIGHT;
    const d = r * 0.6;
    boat.position.set(c[0] + Math.cos(a) * d, Math.sin(env.t * 1.3) * 0.002, c[1] + Math.sin(a) * d);
    boat.rotation.y = -a + (back ? Math.PI : 0);
    oars.rotation.x = Math.sin(env.t * 3.4) * 0.5;
    oars.rotation.z = Math.cos(env.t * 3.4) * 0.15;
    const b = env.t * 0.08 + ph;
    ducks.position.set(c[0] + 0.088 + Math.cos(b) * 0.015, Math.sin(env.t * 2) * 0.002, c[1] + 0.088 + Math.sin(b) * 0.015);
    ducks.rotation.y = -b;
  };
  return still(g);
}

/**
 * A gravel ride through the wood along `path` ([x, z] points) and a cyclist on it, out and back:
 * a town bicycle with a basket and a baguette in it, the wheels turning, the legs pedalling.
 */
export function eastCyclist({ path = [[-0.2, 0], [0.2, 0]], seed = 0 } = {}) {
  const g = group();
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i];
    const [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    g.add(box(0.044, 0.003, mm(len + 0.03), '#e8d6ac', mm((ax + bx) / 2), 0.0015, mm((az + bz) / 2), { r: [0, Math.atan2(bx - ax, bz - az), 0], noCast: true }));
  }
  const rider = live(group());
  const bike = group();
  const frame = pick(rng(seed + 9), [K.teal, K.red, '#f4efe0', K.yellow]);
  const wheels = [-1, 1].map((s) => {
    const w = live(group(0, 0.026, s * 0.03));
    w.add(P(G.tor(0.024, 0.003, 3, 12), K.night, 0, 0, 0, { r: [0, RIGHT, 0] }));
    w.add(box(0.002, 0.044, 0.002, K.steelDark, 0, 0, 0, FLAT), box(0.002, 0.002, 0.044, K.steelDark, 0, 0, 0, FLAT));
    bike.add(w);
    return w;
  });
  bike.add(stick(frame, [0, 0.026, -0.03], [0, 0.05, 0.0], 0.004, FLAT), stick(frame, [0, 0.05, 0.0], [0, 0.026, 0.03], 0.004, FLAT), stick(frame, [0, 0.05, 0.0], [0, 0.068, 0.026], 0.004, FLAT));
  bike.add(stick(frame, [0, 0.03, 0.0], [0, 0.052, -0.004], 0.004, FLAT), box(0.012, 0.004, 0.018, K.night, 0, 0.056, -0.006, FLAT), box(0.03, 0.003, 0.003, K.steelDark, 0, 0.07, 0.026, FLAT));
  bike.add(box(0.022, 0.016, 0.018, K.strawDark, 0, 0.066, 0.04), box(0.006, 0.006, 0.04, '#e8b060', 0.004, 0.08, 0.04, { r: [0.4, 0, 0] }));
  const body = group(0, 0.056, -0.004);
  body.add(...folk(pick(rng(seed + 3), COATS), { head: SKIN[seed % 3], hat: null, hair: '#3a3340', sit: true, drop: 0, arms: [[-1, -0.01, -0.01, 0.03], [1, 0.01, -0.01, 0.03]] }));
  body.rotation.x = 0.25;
  bike.add(body);
  const legs = live(group(0, 0.03, 0));
  for (const s of [-1, 1]) legs.add(stick('#3a3340', [s * 0.008, 0.026, -0.004], [s * 0.01, 0, s * 0.008], 0.008, FLAT));
  bike.add(legs);
  rider.add(bike);
  g.add(rider);
  const pts = path.map(([x, z]) => [x, z]);
  const L = pathLength(pts);
  const xs = path.map((p) => p[0]);
  const zs = path.map((p) => p[1]);
  g.add(span(group(), [[Math.min(...xs), 0.12, Math.min(...zs)], [Math.max(...xs), 0.12, Math.max(...zs)]]));
  g.userData.tick = (env, ph = 0) => {
    const u = (((env.t * 0.05 + ph) % 1) + 1) % 1;
    const back = u > 0.5;
    const k = smooth(back ? (1 - u) * 2 : u * 2);
    const at = runAlong(rider, pts, k * L, 0, 0);
    if (back) rider.rotation.y = at.heading + Math.PI;
    const spin = env.t * 9;
    for (const w of wheels) w.rotation.x = spin;
    legs.rotation.x = Math.sin(spin * 0.5) * 0.5;
  };
  return still(g);
}

/**
 * A picnic on the grass: a gingham cloth, the wicker basket with its lid up, a baguette, a
 * bottle and a cheese; one friend sits with her knees up, the other lies back, hat over his eyes.
 */
export function eastPicnic({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 601);
  const check = pick(Q, [K.red, K.blue, '#3f9f45']);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.add(box(0.03, 0.002, 0.03, (i + j) % 2 ? check : '#fffaf0', mm(-0.045 + i * 0.03), 0.002, mm(-0.045 + j * 0.03), FLAT));
  g.add(box(0.034, 0.024, 0.024, K.strawDark, -0.03, 0.014, -0.03), box(0.036, 0.003, 0.026, K.straw, -0.03, 0.034, -0.042, { r: [-0.9, 0, 0] }), P(G.tor(0.012, 0.002, 3, 8, Math.PI), K.woodDark, -0.03, 0.026, -0.03, FLAT));
  g.add(box(0.008, 0.008, 0.06, '#e8b060', 0.02, 0.007, -0.02, { r: [0, 0.6, 0] }));
  g.add(cyl(0.007, 0.007, 0.03, 6, K.bottle, 0.035, 0.017, 0.03), cyl(0.003, 0.003, 0.012, 5, K.bottle, 0.035, 0.037, 0.03, FLAT));
  g.add(P(G.cyl(0.014, 0.014, 0.01, 8, 1.2), K.yellow, -0.004, 0.006, 0.02, FLAT));
  const sitter = group(-0.07, 0.003, 0.03);
  sitter.add(...folk(pick(Q, [K.pink, K.yellow, K.teal]), { head: SKIN[0], hair: '#6e4a2a', sit: true, drop: 0, arms: [[1, 0.01, -0.03, 0.04]] }));
  sitter.rotation.y = RIGHT;
  g.add(sitter);
  const lier = group(0.04, 0.026, -0.05);
  lier.add(...folk(pick(Q, [K.blue, K.violet, '#3d7f5a']), { head: SKIN[2], legs: '#f4e6c0' }));
  lier.add(cyl(0.032, 0.032, 0.004, 9, '#f4e6c0', 0, 0.13, 0.03, { r: [RIGHT, 0, 0], noCast: true }));
  lier.rotation.set(-RIGHT, 2.2, 0, 'YXZ');
  g.add(lier);
  return g;
}
