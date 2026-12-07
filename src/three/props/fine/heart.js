// The small things of the faces of level "heart" of Paris (prefix heart). See docs/paris-faces.md.
//
// Every export is a prop builder. What they have in common: each belongs to one place of the first
// level (the Louvre's court and quay, the breakfast table, the Concorde, the Champ de Mars, the
// island of Notre-Dame, the Luxembourg), each has something going on, and whatever moves is a
// plain function of env.t and env.since, marked live or fused; the rest merges into its tile.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, turned, bar, polySlab, archWall, roundedRect, slab } from '../../kit.js';
import {
  fuse, live, ghost, personParts, SKIN, smooth, hump, clamp01, sinceOf, cycle, flight, perched, span, STILL, heartGeo,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(r, w, h), c, x, y, z, o);

function rng(seed) {
  let a = (Math.imul((seed | 0) + 23, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const K = {
  stone: '#efe0c0', stoneShade: '#dcc9a2', stoneDark: '#c4ae86', marble: '#fbf6ea', marbleShade: '#e6dcc8',
  green: '#2f8f66', greenDark: '#1f6e4e', bronze: '#2f6657', bronzeDark: '#22493f', iron: '#4b3f52', night: '#3d2b35',
  red: '#e4483c', blue: '#3a6fd4', yellow: '#ffcb47', pink: '#ff8fb0', orange: '#ff9a3c', violet: '#9b7be0', teal: '#2fb8a8',
  navy: '#27376b', cream: '#fff6e4', paper: '#fffaf0', wood: '#c9925e', woodDark: '#96603a', leaf: '#3fb85a',
  china: '#fffdf6', chinaBlue: '#3f6fd0', silver: '#cfd6e2', silverDark: '#9aa5b8', rope: '#c2183a',
  pigeon: '#8d93a8', pigeonDark: '#5f6a8a', sparrow: '#b9824f', sparrowCap: '#7c4a2e',
};
const BRIGHT = [K.red, K.blue, K.yellow, K.pink, K.teal, K.orange, K.violet];
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const water = () => mat('#8fdcf2', { emissive: '#63c2e6', emissiveIntensity: 0.3 });

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
const spin = new THREE.Quaternion();
const turnBy = new THREE.Euler();

/** A square bar from a to b ([x, y, z] each), `w` thick. */
function stick(c, a, b, w = 0.006, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = aim.length();
  const m = P(G.box(w, mm(len), w), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(len));
  return m;
}

/** Moves finished parts as one thing: turned by ry (and tipped by rx, rolled by rz), scaled by s, set down at x, y, z. */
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
 * place from the shoulder. `sit` gives a seated one instead (the seat under the origin, legs to +z).
 */
function folk(body, { head = SKIN[0], hat = null, arms = [], sit = false, legs = body, drop = 0.03 } = {}) {
  const parts = [];
  const top = sit ? 0.07 : 0.092;
  if (sit) {
    parts.push(cyl(0.02, 0.028, 0.07, 6, body, 0, 0.035, 0), ball(0.031, head, 0, 0.1, 0, null, 7, 5));
    parts.push(box(0.044, 0.018, 0.04, legs, 0, 0.009, 0.036));
    if (drop > 0) parts.push(box(0.04, mm(drop), 0.014, legs, 0, mm(-drop / 2), 0.049));
  } else {
    parts.push(cyl(0.02, 0.03, 0.092, 6, body, 0, 0.046, 0), ball(0.031, head, 0, 0.122, 0, null, 7, 5));
  }
  if (hat) parts.push(cyl(0.034, 0.034, 0.014, 7, hat, 0, top + 0.061, 0, FLAT));
  for (const [side, dx, dy, dz] of arms) {
    const sh = [side * 0.023, top - 0.012, 0];
    parts.push(stick(body, sh, [sh[0] + dx, sh[1] + dy, sh[2] + dz], 0.011, FLAT));
  }
  return parts;
}

/** A small bird standing on the origin, head toward +z: a pigeon by default. */
function birdParts(k = 1, body = K.pigeon, head = K.pigeonDark, peck = false) {
  return [
    P(G.sph(1, 6, 4), body, 0, 0.02 * k, 0, { s: [0.016 * k, 0.015 * k, 0.025 * k], r: [peck ? 0.5 : -0.25, 0, 0] }),
    ball(0.0105 * k, head, 0, (peck ? 0.016 : 0.04) * k, (peck ? 0.024 : 0.014) * k),
    box(0.012 * k, 0.005 * k, 0.02 * k, head, 0, (peck ? 0.03 : 0.018) * k, -0.024 * k, { r: [peck ? 0.5 : -0.3, 0, 0], noCast: true }),
    box(0.004 * k, 0.004 * k, 0.008 * k, K.orange, 0, (peck ? 0.009 : 0.038) * k, (peck ? 0.036 : 0.027) * k, FLAT),
  ];
}

const still = (g) => {
  g.userData.tick(STILL, 0);
  return g;
};

// ================================================================ the Louvre

/**
 * The queue for the pyramid, head of the line at -x: gilt posts and a red rope down the near
 * side and round the corner at +x, and seven people who have been waiting a while. One holds her
 * ticket ready, one photographs the glass, a child has a balloon and cannot stand still, somebody
 * reads the plan of the museum, and the guide at the tail keeps her paddle up so that nobody is lost.
 */
export function heartQueue() {
  const g = group();
  const posts = [[-0.21, 0.042], [-0.105, 0.042], [0, 0.042], [0.105, 0.042], [0.21, 0.042], [0.21, -0.06], [0.21, -0.16]];
  posts.forEach(([x, z], i) => {
    g.add(cyl(0.0035, 0.0035, 0.058, 5, gold(), x, 0.031, z, FLAT), cyl(0.011, 0.013, 0.005, 6, gold(), x, 0.0025, z), ball(0.0065, gold(), x, 0.062, z, FLAT, 5, 3));
    if (i) {
      const [px, pz] = posts[i - 1];
      g.add(P(bar([[px, 0.054, pz], [(px + x) / 2, 0.04, (pz + z) / 2], [x, 0.054, z]], 0.003, { sides: 3, seg: 4 }), K.rope, 0, 0, 0, FLAT));
    }
  });
  const W = -RIGHT; // facing the head of the line
  // The one at the head, her ticket held out.
  g.add(...put(folk(K.red, { head: SKIN[1], hat: K.cream, arms: [[1, 0.006, 0.01, 0.036]] }), -0.17, 0, 0, W));
  g.add(box(0.014, 0.02, 0.003, K.paper, -0.212, 0.094, -0.022, FLAT));
  // The photographer: turned to the pyramid, a camera at his eye.
  g.add(...put(folk(K.blue, { head: SKIN[0], hat: K.yellow, arms: [[1, -0.012, 0.03, 0.03], [-1, 0.012, 0.03, 0.03]] }), -0.1, 0, -0.004, Math.PI));
  g.add(box(0.03, 0.02, 0.016, K.night, -0.1, 0.118, -0.04), cyl(0.008, 0.008, 0.012, 6, K.silverDark, -0.1, 0.118, -0.053, { r: [RIGHT, 0, 0], noCast: true }));
  // Mother and child; the child has the balloon.
  g.add(...put(folk(K.pink, { head: SKIN[2], arms: [[-1, -0.012, -0.03, 0.01]] }), 0.03, 0, 0.002, W));
  const kid = fuse('heartQueue|kid', () => [
    ...put(folk(K.yellow, { head: SKIN[0], arms: [[1, 0.004, 0.05, 0]] }), 0, 0, 0, W, 0.68),
    stick(K.paper, [0.004, 0.09, -0.016], [0.012, 0.19, -0.02], 0.002, FLAT),
    P(G.sph(1, 7, 5), K.red, 0.013, 0.215, -0.02, { s: [0.027, 0.032, 0.027] }),
  ]);
  kid.position.set(-0.034, 0, 0.004);
  g.add(kid);
  // The one with the plan, a rucksack on his back.
  g.add(...put(folk(K.green, { head: SKIN[0], hat: K.woodDark, arms: [[1, 0, 0.004, 0.034], [-1, 0, 0.004, 0.034]] }), 0.096, 0, 0, W));
  g.add(box(0.034, 0.003, 0.04, K.paper, 0.058, 0.086, 0, { r: [0, 0, -0.5], noCast: true }), box(0.026, 0.04, 0.034, K.orange, 0.123, 0.07, 0));
  // Round the corner: an old gentleman with a stick and a beret, and the guide.
  g.add(...put(folk('#8a8fa6', { head: SKIN[0], hat: K.night, arms: [[1, 0.014, -0.036, 0.016]] }), 0.158, 0, -0.03, W + 0.5));
  g.add(stick(K.woodDark, [0.142, 0.05, -0.046], [0.128, 0, -0.058], 0.004, FLAT));
  g.add(...put(folk(K.teal, { head: SKIN[1] }), 0.16, 0, -0.105, 0.3));
  g.add(...put(folk(K.violet, { head: SKIN[2], hat: K.paper }), 0.165, 0, -0.17, 0));
  const paddle = fuse('heartQueue|paddle', () => [
    stick(K.violet, [0, 0, 0], [0.004, 0.05, 0], 0.011, FLAT),
    stick(K.wood, [0.004, 0.04, 0], [0.004, 0.13, 0], 0.004, FLAT),
    cyl(0.02, 0.02, 0.004, 8, K.yellow, 0.004, 0.14, 0, { r: [RIGHT, 0, 0], noCast: true }),
  ]);
  paddle.position.set(0.19, 0.08, -0.17);
  g.add(paddle);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    kid.position.y = Math.abs(Math.sin(t * 3.3)) * 0.012 * (0.5 + 0.5 * Math.sin(t * 0.7));
    kid.rotation.z = Math.sin(t * 1.9) * 0.08;
    paddle.rotation.z = Math.sin(t * 2.4) * 0.22;
  };
  return still(g);
}

const POOL = 0.15;
const TRI = [[-POOL, -POOL], [POOL, -POOL], [-POOL, POOL]];
const TRI_IN = [[-POOL + 0.022, -POOL + 0.022], [POOL - 0.052, -POOL + 0.022], [-POOL + 0.022, POOL - 0.052]];

/**
 * One of the three-cornered pools that lie round the pyramid, full to the brim of its granite
 * rim; the right angle is at -x, -z. Seed 0 has a row of small jets, a child launching a paper
 * boat and a pigeon come to drink; seed 1 one tall jet and somebody sitting on the rim with her
 * feet in the water, her shoes beside her.
 */
export function heartPool({ seed = 0 } = {}) {
  const g = group();
  const odd = (seed | 0) % 2 === 1;
  g.add(P(geo('heartPool|rim', () => polySlab(TRI, 0, 0.02)), '#d9cdb4'));
  g.add(P(geo('heartPool|water', () => polySlab(TRI_IN, 0, 0.025)), water(), 0, 0, 0, FLAT));
  const jets = (odd ? [[-0.07, -0.07, 0.15]] : [[-0.09, -0.09, 0.07], [-0.04, -0.09, 0.09], [-0.09, -0.04, 0.09]]).map(([x, z, h]) => {
    const jet = live(P(G.cyl(0.003, 0.006, h, 5), water(), x, 0.025 + h / 2, z, FLAT));
    jet.userData.h = h;
    g.add(jet);
    g.add(P(G.tor(0.014, 0.003, 3, 8), '#dff4ff', x, 0.026, z, { r: [RIGHT, 0, 0], noCast: true }));
    return jet;
  });
  let boat = null;
  let bird = null;
  if (odd) {
    // Sitting on the long side, feet in the water.
    g.add(...put(folk(K.teal, { head: SKIN[1], hat: K.yellow, sit: true, legs: SKIN[1], drop: 0.012 }), 0.012, 0.022, 0.012, -Math.PI * 0.75));
    g.add(box(0.014, 0.008, 0.026, K.red, 0.064, 0.024, 0.0, { r: [0, 0.5, 0] }), box(0.014, 0.008, 0.026, K.red, 0.078, 0.024, -0.03, { r: [0, 1.1, 0] }));
    g.add(...put(birdParts(1), -0.14, 0.02, 0.1, 2.2));
  } else {
    g.add(...put(folk(K.orange, { head: SKIN[0], sit: true, legs: K.navy, drop: 0, arms: [[1, 0, -0.02, 0.03]] }), -0.136, 0.02, 0.0, RIGHT, 0.72));
    boat = fuse('heartPool|boat', () => [
      P(G.cone(0.014, 0.03, 4), K.paper, 0, 0.005, 0, { r: [RIGHT, 0, 0], s: [1, 1, 0.5] }),
      P(G.cone(0.01, 0.022, 3), K.paper, 0, 0.018, 0, FLAT),
    ]);
    g.add(boat);
    bird = fuse('heartPool|pigeon', () => birdParts(1, K.pigeon, K.pigeonDark, true));
    bird.position.set(0.085, 0.02, -0.14);
    bird.rotation.order = 'YXZ';
    g.add(bird);
  }
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const s = sinceOf(env);
    const leap = s >= 0 ? 1 + 0.9 * hump(s, 0.3, 3.5) : 1;
    jets.forEach((jet, i) => {
      const k = leap * (0.85 + 0.15 * Math.sin(t * 5 + i * 2.1));
      jet.scale.set(1, k, 1);
      jet.position.y = 0.025 + (jet.userData.h * k) / 2;
    });
    if (boat) {
      const a = t * 0.35;
      boat.position.set(-0.06 + Math.sin(a) * 0.03, 0.025 + Math.sin(t * 2.2) * 0.0015, -0.005 + Math.cos(a) * 0.022);
      boat.rotation.y = a + RIGHT;
    }
    if (bird) {
      const c = ((t % 3.4) + 3.4) % 3.4;
      bird.rotation.set(c < 1.8 ? -0.5 * Math.max(0, Math.sin(c * 5.2)) : -0.5, -2.4 + (c < 1.8 ? 0 : Math.sin((c - 1.8) * 3.9) * 0.7), 0);
    }
  };
  return still(g);
}

/**
 * A bookseller of the quays: green boxes bolted to a length of the river wall (along X; the
 * pavement is at -z), lids propped up over rows of old books, prints pegged on a line above them.
 * Seed 0: the seller in a folding chair with a book of his own, a customer leafing through one,
 * a cat asleep on the box that is still shut. Seed 1: he holds a big print up for a lady who
 * cannot decide, under a parasol. Seed 2: he is asleep under his hat, and a dog minds the stall.
 */
export function heartBouquiniste({ seed = 0 } = {}) {
  const g = group();
  const s = (((seed | 0) % 3) + 3) % 3;
  const Q = rng(seed);
  const tints = BRIGHT.map((c, i) => BRIGHT[(i * 3 + s * 2) % BRIGHT.length]);
  g.add(box(0.34, 0.05, 0.03, K.stone, 0, 0.025, 0), box(0.35, 0.008, 0.04, K.stoneShade, 0, 0.054, 0));
  const shut = s === 0 ? 2 : s === 2 ? 0 : -1;
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.108;
    g.add(box(0.096, 0.036, 0.036, K.green, x, 0.076, 0));
    if (i === shut) {
      g.add(box(0.1, 0.006, 0.04, K.greenDark, x, 0.097, 0));
      g.add(box(0.008, 0.012, 0.004, gold(), x, 0.08, -0.02, FLAT));
      continue;
    }
    // The lid, hinged on the river side and propped up; the books under it.
    g.add(box(0.1, 0.005, 0.044, K.greenDark, x, 0.118, 0.012, { r: [0.75, 0, 0] }));
    g.add(stick(K.iron, [x - 0.044, 0.094, -0.014], [x - 0.044, 0.124, -0.002], 0.003, FLAT), stick(K.iron, [x + 0.044, 0.094, -0.014], [x + 0.044, 0.124, -0.002], 0.003, FLAT));
    for (let j = 0; j < 6; j++) {
      const h = mm(0.014 + Q() * 0.012);
      g.add(box(0.012, h, 0.02, tints[(i * 2 + j) % tints.length], x - 0.036 + j * 0.0145, 0.094 + h / 2, -0.006, { r: [0, 0, (Q() - 0.5) * 0.3], noCast: true }));
    }
    // A print or two pinned inside the lid.
    g.add(box(0.03, 0.003, 0.024, K.paper, x - 0.022, 0.119, 0.006, { r: [0.75, 0, 0], noCast: true }), box(0.022, 0.0035, 0.016, tints[(i + 4) % tints.length], x - 0.022, 0.1195, 0.0055, { r: [0.75, 0, 0], noCast: true }));
    g.add(box(0.026, 0.003, 0.024, tints[(i + 2) % tints.length], x + 0.022, 0.119, 0.006, { r: [0.75, 0, 0], noCast: true }));
  }
  // The line of prints over the wall, between two poles.
  for (const sx of [-1, 1]) g.add(stick(K.iron, [sx * 0.166, 0.058, 0.004], [sx * 0.166, 0.2, 0.004], 0.004, FLAT));
  g.add(box(0.332, 0.002, 0.002, K.night, 0, 0.196, 0.004, FLAT));
  const flutter = [];
  for (let i = 0; i < 5; i++) {
    if (s === 1 && i === 2) continue;
    const w = mm(0.03 + Q() * 0.014);
    const h = mm(0.03 + Q() * 0.014);
    const sheet = group((i - 2) * 0.062 + (Q() - 0.5) * 0.01, 0.196, 0.004, box(w, h, 0.002, K.paper, 0, -h / 2, 0, FLAT), box(mm(w - 0.008), mm(h - 0.01), 0.003, tints[(i * 2 + 1) % tints.length], 0, -h / 2, 0, FLAT), box(mm(w * 0.4), mm(h * 0.3), 0.0036, tints[(i * 2 + 4) % tints.length], w * 0.1, -h * 0.4, 0, FLAT));
    g.add(i % 2 ? live(sheet) : sheet);
    if (i % 2) flutter.push(sheet);
  }
  let nod = null;
  let wag = null;
  if (s === 0) {
    // His chair, his book; the customer; the cat on the shut box.
    g.add(box(0.04, 0.004, 0.04, K.wood, -0.2, 0.04, -0.036), stick(K.woodDark, [-0.216, 0, -0.02], [-0.184, 0.04, -0.052], 0.004, FLAT), stick(K.woodDark, [-0.184, 0, -0.02], [-0.216, 0.04, -0.052], 0.004, FLAT));
    g.add(...put(folk(K.navy, { head: SKIN[0], hat: K.night, sit: true, legs: '#6b5560', drop: 0.036, arms: [[1, -0.012, 0.0, 0.03], [-1, 0.012, 0.0, 0.03]] }), -0.2, 0.042, -0.036, 1.2));
    g.add(box(0.03, 0.004, 0.022, K.red, -0.166, 0.104, -0.024, { r: [0.5, 1.2, 0], noCast: true }));
    nod = fuse('heartBouquiniste|reader', () => [...folk(K.yellow, { head: SKIN[2], arms: [[1, -0.012, 0.0, 0.032], [-1, 0.012, 0.0, 0.032]] }), box(0.032, 0.004, 0.024, K.paper, 0, 0.084, 0.04, { r: [0.4, 0, 0], noCast: true })]);
    nod.position.set(0.0, 0, -0.05);
    g.add(nod);
    g.add(P(G.sph(1, 6, 4), '#f0a850', 0.108, 0.108, 0, { s: [0.03, 0.012, 0.016] }), ball(0.011, '#f0a850', 0.134, 0.11, 0.004), box(0.03, 0.004, 0.005, '#d98a3a', 0.09, 0.103, 0.018, { r: [0, 0.4, 0], noCast: true }));
  } else if (s === 1) {
    g.add(...put(folk(K.green, { head: SKIN[1], hat: K.cream, arms: [[1, 0.0, 0.03, 0.03], [-1, 0.0, 0.03, 0.03]] }), -0.06, 0, -0.05, 1.9));
    g.add(box(0.07, 0.056, 0.003, K.paper, -0.022, 0.1, -0.063, { r: [0, 1.9, 0] }), box(0.056, 0.042, 0.004, K.blue, -0.021, 0.1, -0.0634, { r: [0, 1.9, 0], noCast: true }), box(0.018, 0.018, 0.005, K.yellow, -0.0205, 0.108, -0.058, { r: [0, 1.9, 0], noCast: true }));
    nod = fuse('heartBouquiniste|lady', () => folk(K.pink, { head: SKIN[0], hat: K.red, arms: [[1, 0.004, 0.03, 0.02]] }));
    nod.position.set(0.05, 0, -0.052);
    nod.rotation.y = -1.5;
    g.add(nod);
    // The parasol over the middle of the stall.
    g.add(stick(K.woodDark, [0.0, 0.058, 0.014], [0.0, 0.25, 0.014], 0.004, FLAT));
    g.add(P(G.cone(0.066, 0.028, 8), K.red, 0, 0.26, 0.014), P(G.cone(0.04, 0.019, 8), K.paper, 0, 0.268, 0.014, FLAT));
  } else {
    g.add(box(0.04, 0.004, 0.04, K.wood, 0.2, 0.04, -0.036), stick(K.woodDark, [0.216, 0, -0.02], [0.184, 0.04, -0.052], 0.004, FLAT), stick(K.woodDark, [0.184, 0, -0.02], [0.216, 0.04, -0.052], 0.004, FLAT));
    g.add(...put(folk('#7a5cc9', { head: SKIN[2], sit: true, legs: K.navy, drop: 0.036 }), 0.2, 0.042, -0.036, -1.2, 1, -0.3));
    g.add(cyl(0.036, 0.036, 0.006, 8, K.wood, 0.224, 0.15, -0.027, { r: [0, 0, -0.9] }), cyl(0.02, 0.022, 0.016, 7, K.wood, 0.23, 0.155, -0.027, { r: [0, 0, -0.9] }));
    // The dog, sitting up straight in front of the books.
    g.add(P(G.sph(1, 6, 4), '#f4efe2', 0.0, 0.03, -0.05, { s: [0.022, 0.03, 0.024] }), ball(0.016, '#f4efe2', 0.0, 0.066, -0.057), box(0.01, 0.01, 0.014, K.night, 0.0, 0.062, -0.073, FLAT));
    for (const sx of [-1, 1]) g.add(box(0.008, 0.018, 0.006, '#8a5a3c', sx * 0.013, 0.074, -0.053, { r: [0, 0, sx * 0.4], noCast: true }));
    wag = live(box(0.006, 0.028, 0.006, '#f4efe2', 0, 0.014, 0));
    const tail = live(group(0, 0.012, -0.028, wag));
    wag = tail;
    g.add(tail);
  }
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    flutter.forEach((sheet, i) => {
      sheet.rotation.x = Math.sin(t * 2.3 + i * 1.7) * 0.25;
    });
    if (nod) nod.rotation.x = s === 0 ? 0.12 + 0.08 * Math.sin(t * 0.8) : 0;
    if (nod && s === 1) nod.rotation.y = -1.5 + Math.sin(t * 0.9) * 0.3;
    if (wag) wag.rotation.z = Math.sin(t * 9) * 0.6;
  };
  return still(g);
}

/**
 * The small arch of the Carrousel, its three ways through along Z: rose marble columns, a deep
 * attic with its panels of relief, a statue over every column, and on top the gilt chariot and
 * four with a Victory at either hand. A pigeon rides the lead horse.
 */
export function heartCarrouselArch() {
  const g = group();
  const W = 0.24;
  const D = 0.08;
  g.add(P(archWall(W, 0, 0.128, D, [[-0.078, 0.019, 0.052], [0, 0.031, 0.074], [0.078, 0.019, 0.052]]), K.stone));
  g.add(box(W + 0.016, 0.01, D + 0.016, K.stoneShade, 0, 0.133, 0), box(W + 0.006, 0.006, D + 0.006, K.stone, 0, 0.141, 0));
  g.add(box(W - 0.01, 0.04, D - 0.008, K.stone, 0, 0.164, 0), box(W + 0.004, 0.008, D + 0.004, K.stoneShade, 0, 0.188, 0));
  for (const sz of [-1, 1]) {
    for (const x of [-0.115, -0.04, 0.04, 0.115]) {
      const z = sz * (D / 2 + 0.01);
      g.add(box(0.02, 0.022, 0.02, K.stoneShade, x, 0.011, z), cyl(0.0062, 0.0075, 0.094, 6, '#f0a3a0', x, 0.069, z), box(0.018, 0.012, 0.018, K.stoneShade, x, 0.122, z));
      // The soldier of the Empire who stands over it.
      g.add(cyl(0.006, 0.008, 0.03, 5, K.marble, x, 0.159, z), ball(0.007, K.marble, x, 0.18, z, FLAT, 5, 3));
    }
    for (const [x, c] of [[-0.078, '#f0a3a0'], [0, '#9fd4f0'], [0.078, '#f0a3a0']]) g.add(box(x ? 0.05 : 0.056, 0.022, 0.003, c, x, 0.164, sz * (D / 2 - 0.003), FLAT));
  }
  // The quadriga.
  const TOP = 0.192;
  g.add(box(0.11, 0.012, 0.05, K.stoneShade, 0, TOP + 0.006, 0));
  const Y = TOP + 0.012;
  for (const x of [-0.03, -0.01, 0.01, 0.03]) {
    g.add(box(0.012, 0.016, 0.034, gold(), x, Y + 0.024, 0.012, { r: [-0.12, 0, 0] }), box(0.009, 0.022, 0.012, gold(), x, Y + 0.04, 0.03, { r: [0.5, 0, 0] }), box(0.008, 0.01, 0.016, gold(), x, Y + 0.051, 0.04, { r: [0.5, 0, 0], noCast: true }));
    g.add(box(0.004, 0.018, 0.004, gold(), x, Y + 0.009, 0.024, FLAT), box(0.004, 0.018, 0.004, gold(), x, Y + 0.009, -0.002, FLAT));
  }
  g.add(box(0.05, 0.02, 0.016, gold(), 0, Y + 0.016, -0.02), cyl(0.008, 0.01, 0.034, 5, gold(), 0, Y + 0.043, -0.02), ball(0.008, gold(), 0, Y + 0.066, -0.02, FLAT, 5, 3));
  for (const sx of [-1, 1]) {
    g.add(cyl(0.007, 0.009, 0.034, 5, gold(), sx * 0.046, Y + 0.017, 0.006), ball(0.0075, gold(), sx * 0.046, Y + 0.04, 0.006, FLAT, 5, 3));
    g.add(box(0.003, 0.03, 0.016, gold(), sx * 0.046, Y + 0.034, -0.008, { r: [0.5, 0, sx * 0.3], noCast: true }));
  }
  const bird = fuse('heartCarrouselArch|pigeon', () => birdParts(0.8));
  bird.position.set(-0.03, Y + 0.056, 0.04);
  bird.rotation.order = 'YXZ';
  g.add(bird);
  // Somebody walking through the middle arch and looking up.
  g.add(...put(folk(K.blue, { head: SKIN[1], hat: K.paper }), 0.004, 0, D / 2 + 0.05, 0.3, 0.8));
  g.userData.tick = (env, ph = 0) => {
    const c = (((env.t + ph) % 5) + 5) % 5;
    bird.rotation.set(0, c < 3 ? 0 : Math.sin((c - 3) * 3.1) * 1.2, 0);
  };
  return still(g);
}

// ================================================================ the breakfast table
// Things of the table, at the size of the cup and the croissant (the cup is a tile across).

const dishGeo = (key, w, d, r, y, h) => geo(`heart|dish|${key}`, () => slab(roundedRect(w, d, r), y, h));

/**
 * The butter: a block on its oval dish, the paper folded back under it, one slice cut and fallen
 * over, two curls somebody scraped off and left, and the knife resting on the rim with a dab on
 * its blade.
 */
export function heartButter() {
  const g = group();
  const butter = '#ffe37a';
  g.add(P(dishGeo('butter0', 0.36, 0.23, 0.09, 0, 0.014), K.china));
  g.add(P(dishGeo('butter1', 0.33, 0.2, 0.08, 0.014, 0.003), K.chinaBlue, 0, 0, 0, FLAT));
  g.add(P(dishGeo('butter2', 0.31, 0.18, 0.07, 0.014, 0.006), K.china, 0, 0, 0, FLAT));
  g.add(box(0.2, 0.004, 0.13, '#f4ead2', -0.03, 0.022, 0), box(0.2, 0.0045, 0.016, K.yellow, -0.03, 0.022, 0.04, FLAT));
  g.add(box(0.15, 0.066, 0.094, butter, -0.045, 0.057, 0));
  g.add(box(0.014, 0.064, 0.092, butter, 0.068, 0.036, 0.004, { r: [0, 0.12, -1.25] }));
  for (const [x, z, a] of [[0.1, -0.05, 0.4], [0.115, 0.045, 2.2]]) g.add(P(G.tor(0.016, 0.007, 4, 8, Math.PI * 1.6), '#fff0a8', x, 0.034, z, { r: [0.3, a, 0], noCast: true }));
  // The knife: its handle out over the cloth, the blade on the rim.
  g.add(box(0.15, 0.004, 0.024, K.silver, 0.02, 0.03, 0.1, { r: [0, 0.35, 0.06] }), box(0.1, 0.014, 0.02, K.chinaBlue, 0.138, 0.024, 0.056, { r: [0, 0.35, 0.06] }));
  g.add(P(G.sph(1, 6, 4), butter, -0.03, 0.036, 0.116, { s: [0.02, 0.008, 0.012], noCast: true }));
  return g;
}

/**
 * A pot of strawberry jam with its cloth cover off and lying beside it, the spoon left standing
 * in it, a run down the glass and a blob on the table; and the wasp that found it, going round
 * and round over the rim.
 */
export function heartJam() {
  const g = group();
  const jam = '#c8243f';
  g.add(P(turned([[0, 0], [0.078, 0], [0.088, 0.012], [0.088, 0.14], [0.07, 0.166], [0, 0.166]], 10), jam));
  g.add(P(turned([[0.07, 0.166], [0.066, 0.188], [0.074, 0.194], [0.074, 0.206], [0.062, 0.206], [0.06, 0.168]], 10), '#e6f6f8'));
  g.add(cyl(0.0895, 0.0895, 0.062, 10, K.cream, 0, 0.078, 0, FLAT));
  g.add(P(G.sph(1, 6, 4), K.red, 0, 0.08, 0.088, { s: [0.022, 0.024, 0.008], noCast: true }), box(0.02, 0.008, 0.006, K.leaf, 0, 0.102, 0.088, FLAT));
  g.add(box(0.006, 0.1, 0.004, '#ffffff', -0.05, 0.078, 0.0745, { r: [0, -0.6, 0], noCast: true }));
  g.add(box(0.012, 0.05, 0.006, jam, 0.06, 0.15, 0.062, FLAT), P(G.sph(1, 6, 4), jam, 0.062, 0.122, 0.064, { s: [0.01, 0.014, 0.008], noCast: true }));
  // The spoon.
  g.add(stick(K.silver, [0.01, 0.15, -0.01], [0.085, 0.31, -0.05], 0.012), P(G.sph(1, 6, 4), K.silver, 0.089, 0.318, -0.052, { s: [0.016, 0.02, 0.01] }));
  // The cover: a round of checked cloth, its frill and the string.
  g.add(cyl(0.098, 0.105, 0.006, 12, K.paper, 0.2, 0.003, 0.08), cyl(0.076, 0.08, 0.012, 10, K.chinaBlue, 0.2, 0.01, 0.08));
  for (let i = 0; i < 4; i++) g.add(box(0.02, 0.003, 0.02, K.paper, 0.2 + Math.cos(i * RIGHT + 0.6) * 0.036, 0.0165, 0.08 + Math.sin(i * RIGHT + 0.6) * 0.036, FLAT));
  g.add(P(G.sph(1, 6, 4), jam, -0.13, 0.006, 0.09, { s: [0.03, 0.008, 0.022], noCast: true }), P(G.sph(1, 6, 4), jam, -0.165, 0.004, 0.06, { s: [0.012, 0.005, 0.01], noCast: true }));
  const wasp = fuse('heartJam|wasp', () => [
    P(G.sph(1, 6, 4), K.yellow, 0, 0, 0, { s: [0.009, 0.009, 0.018], noCast: true }),
    box(0.02, 0.004, 0.005, K.night, 0, 0.007, -0.004, FLAT), box(0.018, 0.004, 0.005, K.night, 0, 0.006, 0.006, FLAT),
    ball(0.007, K.night, 0, 0.002, 0.02, FLAT, 5, 3),
    box(0.03, 0.002, 0.012, '#ffffff', 0.018, 0.01, 0, { r: [0, 0.3, 0.4], noCast: true }), box(0.03, 0.002, 0.012, '#ffffff', -0.018, 0.01, 0, { r: [0, -0.3, -0.4], noCast: true }),
  ]);
  ghost(wasp);
  g.add(wasp);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const a = t * 2.3;
    const r = 0.12 + Math.sin(t * 1.3) * 0.03;
    wasp.position.set(Math.sin(a) * r, 0.27 + Math.sin(t * 3.1) * 0.03, Math.cos(a) * r);
    wasp.rotation.y = a + RIGHT;
  };
  return still(g);
}

/**
 * The sugar bowl: blue-banded china heaped with lumps, the lid leant against it at -x, the tongs lying
 * out along +x with a lump still in their jaws; and beyond them a file of ants that has found the
 * lump that fell, two of them carrying crystals away along local +X (to x 0.63).
 */
export function heartSugar() {
  const g = group();
  g.add(P(turned([[0, 0], [0.058, 0], [0.064, 0.012], [0.1, 0.05], [0.116, 0.1], [0.108, 0.102], [0.092, 0.06], [0, 0.05]], 12), K.china));
  g.add(P(G.tor(0.107, 0.006, 4, 12), K.chinaBlue, 0, 0.078, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) g.add(P(G.tor(0.022, 0.007, 4, 8, Math.PI), K.china, sx * 0.118, 0.07, 0, { r: [0, 0, -sx * RIGHT] }));
  const Q = rng(5);
  for (let i = 0; i < 10; i++) {
    const a = Q() * TAU;
    const r = i < 6 ? 0.055 : 0.02;
    g.add(box(0.036, 0.036, 0.036, i % 3 ? '#ffffff' : '#f3eee2', Math.sin(a) * r * Q(), (i < 6 ? 0.088 : 0.12) + Q() * 0.016, Math.cos(a) * r * Q(), { r: [Q(), Q() * 3, Q()] }));
  }
  // The lid leant against the bowl at -x; out along +x the tongs, and the lump that got away.
  g.add(cyl(0.1, 0.1, 0.012, 12, K.china, -0.12, 0.098, 0, { r: [0, 0, 1.25] }), ball(0.02, K.chinaBlue, -0.136, 0.103, 0, null, 6, 4));
  g.add(stick(K.silver, [0.15, 0.012, 0.05], [0.32, 0.012, 0.022], 0.01), stick(K.silver, [0.15, 0.012, 0.05], [0.32, 0.012, 0.078], 0.01), ball(0.012, K.silver, 0.146, 0.012, 0.05, null, 5, 3));
  g.add(box(0.034, 0.034, 0.034, '#ffffff', 0.33, 0.017, 0.05, { r: [0, 0.4, 0] }));
  g.add(box(0.036, 0.036, 0.036, '#ffffff', 0.4, 0.018, -0.03, { r: [0, 0.7, 0] }));
  for (const [x, z] of [[0.43, 0.0], [0.44, -0.06], [0.415, 0.016]]) g.add(box(0.008, 0.008, 0.008, '#ffffff', x, 0.004, z, FLAT));
  const ants = [0, 1, 2, 3, 4].map((i) => {
    const ant = fuse(`heartSugar|ant${i < 2 ? 1 : 0}`, () => [
      P(G.sph(1, 5, 3), K.night, -0.011, 0.007, 0, { s: [0.009, 0.006, 0.006], noCast: true }),
      ball(0.0045, K.night, 0, 0.007, 0, FLAT, 5, 3), ball(0.0055, K.night, 0.009, 0.008, 0, FLAT, 5, 3),
      box(0.004, 0.006, 0.02, K.night, 0, 0.003, 0, FLAT),
      ...(i < 2 ? [box(0.011, 0.011, 0.011, '#ffffff', 0.012, 0.019, 0, { r: [0.3, 0.5, 0], noCast: true })] : []),
    ]);
    g.add(ghost(ant));
    return ant;
  });
  const FROM = 0.43;
  const LEN = 0.2;
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    ants.forEach((ant, i) => {
      // Two go home loaded; the rest are on their way to the lump and face the other way.
      const u = (((t * 0.045 + i * 0.21) % 1) + 1) % 1;
      const out = i < 2;
      const d = out ? u : 1 - u;
      ant.position.set(FROM + d * LEN, 0, -0.03 + Math.sin(d * 9 + i) * 0.012 + (out ? 0.012 : -0.012));
      ant.rotation.y = (out ? 0 : Math.PI) + Math.cos(d * 9 + i) * 0.2;
    });
  };
  return still(g);
}

/**
 * The morning paper, folded (and without a word on it): a masthead, columns of grey lines, a
 * picture of a hill under the sun, the crossword half done with the pencil lying across it, and
 * a pair of spectacles left on top.
 */
export function heartNewspaper() {
  const g = group();
  const page = '#f6f0e2';
  const ink = '#b9b2a4';
  g.add(box(0.52, 0.02, 0.36, '#e9e2d0', 0, 0.01, 0), box(0.5, 0.008, 0.345, page, 0.004, 0.024, -0.004));
  g.add(P(G.cyl(0.014, 0.014, 0.52, 6, Math.PI), page, 0, 0.014, -0.18, { r: [0, 0, RIGHT], noCast: true }));
  const Y = 0.0285;
  g.add(box(0.3, 0.003, 0.034, K.night, -0.085, Y, -0.142, FLAT), box(0.47, 0.002, 0.004, K.night, 0.004, Y, -0.116, FLAT));
  g.add(box(0.1, 0.003, 0.012, K.red, 0.17, Y, -0.146, FLAT));
  // The picture.
  g.add(box(0.17, 0.003, 0.11, '#9fd4f0', -0.15, Y, -0.045, FLAT), box(0.17, 0.0036, 0.04, K.leaf, -0.15, Y, -0.01, FLAT));
  g.add(cyl(0.02, 0.02, 0.0036, 8, K.yellow, -0.11, Y, -0.07, FLAT), cyl(0.05, 0.05, 0.0034, 8, K.leaf, -0.19, Y, -0.03, FLAT));
  // Columns of text as lines.
  const Q = rng(3);
  for (const [x, z0, n] of [[0.0, -0.095, 6], [0.125, -0.095, 6], [-0.15, 0.04, 5], [0.0, 0.03, 3]]) {
    for (let i = 0; i < n; i++) {
      const w = mm(0.1 - (i === n - 1 ? 0.04 : Q() * 0.016));
      g.add(box(w, 0.002, 0.009, ink, x - (0.1 - w) / 2, Y, z0 + i * 0.02, FLAT));
    }
  }
  // The crossword and the pencil.
  g.add(box(0.11, 0.0024, 0.11, '#ffffff', 0.17, Y, 0.09, FLAT));
  for (const [i, j] of [[0, 0], [2, 0], [4, 1], [1, 2], [3, 2], [0, 3], [2, 4], [4, 4], [3, 0]]) g.add(box(0.02, 0.003, 0.02, K.night, 0.126 + i * 0.022, Y, 0.046 + j * 0.022, FLAT));
  g.add(cyl(0.007, 0.007, 0.17, 6, K.yellow, 0.09, Y + 0.008, 0.1, { r: [RIGHT, 0, 1.1] }), P(G.cone(0.007, 0.018, 6), K.wood, 0.174, Y + 0.008, 0.143, { r: [RIGHT, 0, 1.1 + Math.PI], noCast: true }), cyl(0.0075, 0.0075, 0.014, 6, K.pink, 0.008, Y + 0.008, 0.058, { r: [RIGHT, 0, 1.1], noCast: true }));
  // The spectacles.
  for (const sx of [-1, 1]) {
    g.add(P(G.tor(0.03, 0.005, 4, 10), K.woodDark, -0.02 + sx * 0.036, Y + 0.012, 0.09, { r: [RIGHT - 0.25, 0, 0] }));
    g.add(stick(K.woodDark, [-0.02 + sx * 0.066, Y + 0.012, 0.09], [-0.02 + sx * 0.03, Y + 0.004, 0.02], 0.005, FLAT));
  }
  g.add(box(0.014, 0.004, 0.004, K.woodDark, -0.02, Y + 0.016, 0.094, FLAT));
  return g;
}

/**
 * A linen napkin rolled in its ring, striped at either end, with the teaspoon nobody used laid
 * beside it.
 */
export function heartNapkin() {
  const g = group();
  const linen = '#fdf3dc';
  g.add(cyl(0.04, 0.04, 0.26, 8, linen, 0, 0.04, 0, { r: [0, 0, RIGHT] }));
  for (const sx of [-1, 1]) {
    g.add(P(G.cone(0.05, 0.05, 8), linen, sx * 0.145, 0.04, 0, { r: [0, 0, sx * RIGHT] }));
    g.add(cyl(0.0415, 0.0415, 0.012, 8, K.red, sx * 0.09, 0.04, 0, { r: [0, 0, RIGHT], noCast: true }), cyl(0.0415, 0.0415, 0.005, 8, K.red, sx * 0.07, 0.04, 0, { r: [0, 0, RIGHT], noCast: true }));
  }
  g.add(P(G.tor(0.045, 0.011, 5, 10), gold(), 0, 0.04, 0, { r: [0, RIGHT, 0] }));
  g.add(stick(K.silver, [-0.1, 0.006, 0.1], [0.04, 0.006, 0.085], 0.011), P(G.sph(1, 6, 4), K.silver, 0.07, 0.007, 0.082, { s: [0.03, 0.007, 0.02] }));
  return g;
}

/**
 * A bud vase with one tulip in it. The tulip nods; a ladybird climbs the glass, thinks better of
 * it and comes down again; one petal is on the table already and another keeps coming down.
 */
export function heartBudVase() {
  const g = group();
  const glass = mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });
  g.add(P(turned([[0, 0], [0.042, 0], [0.052, 0.015], [0.058, 0.08], [0.032, 0.16], [0.023, 0.22], [0.031, 0.24], [0.024, 0.24], [0, 0.225]], 10), glass));
  g.add(P(G.tor(0.056, 0.004, 3, 10), '#ffffff', 0, 0.08, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const flower = fuse('heartBudVase|tulip', () => {
    const parts = [P(bar([[0, 0, 0], [0.012, 0.11, 0.004], [0.03, 0.22, 0.008]], 0.006, { sides: 4, seg: 5 }), K.leaf)];
    parts.push(P(G.sph(1, 6, 4), K.leaf, 0.04, 0.07, 0.01, { s: [0.016, 0.06, 0.008], r: [0, 0, -0.5] }), P(G.sph(1, 6, 4), '#2fa05a', -0.025, 0.06, -0.004, { s: [0.016, 0.055, 0.008], r: [0, 0, 0.55] }));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      parts.push(P(G.sph(1, 6, 4), i % 2 ? '#f0503f' : K.red, 0.034 + Math.sin(a) * 0.02, 0.262, 0.008 + Math.cos(a) * 0.02, { s: [0.022, 0.046, 0.014], r: [Math.cos(a) * 0.2, a, -0.12] }));
    }
    parts.push(ball(0.014, K.yellow, 0.036, 0.262, 0.008, FLAT, 5, 3));
    return parts;
  });
  flower.position.y = 0.22;
  g.add(flower);
  const petal = (c) => P(G.sph(1, 6, 4), c, 0, 0, 0, { s: [0.024, 0.006, 0.04], noCast: true });
  const fallen = petal(K.red);
  fallen.position.set(0.11, 0.006, 0.06);
  fallen.rotation.y = 0.7;
  g.add(fallen);
  const falling = live(petal('#f0503f'));
  g.add(ghost(falling));
  const bug = fuse('heartBudVase|ladybird', () => [
    P(G.sph(1, 6, 4), K.red, 0, 0, 0.006, { s: [0.011, 0.014, 0.008], noCast: true }), ball(0.005, K.night, 0, 0.012, 0.006, FLAT, 5, 3),
    ball(0.003, K.night, 0.005, 0, 0.012, FLAT, 4, 2), ball(0.003, K.night, -0.005, -0.004, 0.012, FLAT, 4, 2),
  ]);
  bug.rotation.order = 'YXZ';
  g.add(ghost(bug));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    flower.rotation.z = Math.sin(t * 0.9) * 0.05;
    flower.rotation.x = Math.sin(t * 0.7 + 1) * 0.04;
    const c = ((t % 9) + 9) % 9;
    const k = clamp01(c / 3.2);
    falling.visible = c < 3.2;
    falling.position.set(0.05 - k * 0.14 + Math.sin(k * 9) * 0.03, 0.46 * (1 - k) + 0.006, 0.02 + k * 0.1);
    falling.rotation.set(Math.sin(k * 11) * 0.8, k * 4, Math.cos(k * 7) * 0.6);
    // The ladybird, up the belly of the vase and back.
    const u = 0.5 - 0.5 * Math.cos(t * 0.5);
    const y = 0.02 + u * 0.05;
    const r = 0.052 + ((0.058 - 0.052) * (y - 0.015)) / 0.065;
    bug.position.set(Math.sin(0.5) * r, y, Math.cos(0.5) * r);
    bug.rotation.set(0, 0.5, Math.sin(t * 0.5) > 0 ? 0 : Math.PI);
  };
  return still(g);
}

/**
 * A boiled egg in its cup on a plate: the top taken off and lying beside it, the yolk running
 * down the shell, soldiers of toast laid ready and one of them already standing in the egg.
 */
export function heartEggCup() {
  const g = group();
  const shell = '#f6d9b4';
  const toast = '#e9b566';
  const crust = '#b9783a';
  const yolk = '#ffb52e';
  g.add(cyl(0.15, 0.12, 0.014, 14, K.china, 0, 0.007, 0), P(G.tor(0.134, 0.005, 3, 14), K.chinaBlue, 0, 0.014, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(turned([[0, 0], [0.046, 0], [0.046, 0.008], [0.018, 0.03], [0.018, 0.046], [0.05, 0.076], [0.057, 0.112], [0.05, 0.112], [0, 0.09]], 10), K.chinaBlue, -0.04, 0.014, -0.02));
  g.add(P(G.tor(0.054, 0.004, 3, 10), K.china, -0.04, 0.126, -0.02, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(turned([[0, 0.1], [0.036, 0.11], [0.047, 0.14], [0.046, 0.17], [0.039, 0.19], [0.03, 0.184], [0, 0.184]], 10), shell, -0.04, 0.014, -0.02));
  g.add(cyl(0.033, 0.033, 0.004, 10, '#ffffff', -0.04, 0.2, -0.02, FLAT), P(G.sph(1, 6, 4), yolk, -0.04, 0.203, -0.02, { s: [0.02, 0.008, 0.02], noCast: true }));
  g.add(box(0.008, 0.04, 0.004, yolk, -0.022, 0.178, 0.022, { r: [0.2, 0.4, 0], noCast: true }), ball(0.006, yolk, -0.02, 0.156, 0.026, FLAT, 5, 3));
  // The cap of the egg, upside down on the plate.
  g.add(P(G.dome(0.036, 8, 3), shell, 0.07, 0.05, 0.06, { r: [Math.PI - 0.3, 0, 0.2] }), cyl(0.03, 0.03, 0.003, 8, '#ffffff', 0.07, 0.049, 0.058, { r: [-0.3, 0, 0.2], noCast: true }));
  // Soldiers.
  const soldier = (x, y, z, r) => [box(0.026, 0.014, 0.12, toast, x, y, z, { r }), box(0.03, 0.01, 0.124, crust, x, y - 0.002, z, { r, noCast: true })];
  g.add(...soldier(0.06, 0.024, -0.05, [0, 0.5, 0]), ...soldier(0.09, 0.024, -0.02, [0, 0.72, 0]), ...soldier(0.075, 0.036, -0.045, [0.1, -0.3, 0]));
  g.add(...soldier(-0.05, 0.24, -0.03, [RIGHT - 0.35, 0.3, 0]));
  g.add(stick(K.silver, [-0.1, 0.02, 0.09], [0.0, 0.02, 0.11], 0.009), P(G.sph(1, 6, 4), K.silver, 0.02, 0.021, 0.114, { s: [0.02, 0.006, 0.014] }));
  for (const [x, z] of [[0.13, 0.1], [-0.12, 0.13], [0.16, -0.09]]) g.add(box(0.008, 0.006, 0.008, toast, x, 0.003, z, { r: [0, x * 9, 0], noCast: true }));
  return g;
}

/**
 * A glass of orange juice with a striped straw and a slice on the rim, the half orange it came
 * out of lying cut side up beside it, and three pips.
 */
export function heartJuice() {
  const g = group();
  const juice = '#ffa62b';
  const pale = '#dff3f8';
  g.add(P(turned([[0, 0], [0.058, 0], [0.06, 0.02], [0, 0.02]], 10), pale));
  g.add(P(turned([[0, 0.02], [0.06, 0.02], [0.076, 0.25], [0, 0.25]], 10), juice));
  g.add(P(turned([[0.076, 0.25], [0.08, 0.31], [0.074, 0.31], [0.071, 0.252]], 10), pale));
  g.add(box(0.008, 0.2, 0.004, '#ffffff', -0.04, 0.15, 0.058, { r: [0.07, -0.6, 0], noCast: true }));
  for (const [x, z] of [[0.02, 0.02], [-0.03, -0.01], [0.0, -0.04], [0.04, -0.02]]) g.add(ball(0.008, '#ffd27a', x, 0.251, z, FLAT, 5, 3));
  // The straw: red and white, bent over at the top.
  const A = [-0.02, 0.2, -0.01];
  const B = [0.04, 0.38, -0.036];
  const on = (u) => [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u];
  for (let i = 0; i < 4; i++) g.add(stick(i % 2 ? K.red : '#ffffff', on(i / 4), on((i + 1) / 4), 0.012, FLAT));
  g.add(stick(K.red, B, [0.1, 0.395, -0.06], 0.012, FLAT));
  // The slice on the rim.
  g.add(cyl(0.045, 0.045, 0.01, 10, K.orange, -0.075, 0.31, 0.02, { r: [RIGHT, 0.5, 0] }), cyl(0.036, 0.036, 0.012, 10, '#ffc66b', -0.075, 0.31, 0.02, { r: [RIGHT, 0.5, 0], noCast: true }));
  // The half orange.
  const H = group(0.17, 0.062, 0.07);
  H.rotation.set(Math.PI - 0.12, 0, 0.1);
  H.add(P(G.dome(0.068, 10, 4), K.orange), cyl(0.06, 0.06, 0.004, 10, '#ffc66b', 0, -0.002, 0, FLAT));
  for (let i = 0; i < 4; i++) H.add(box(0.116, 0.0044, 0.006, '#fff1cc', 0, -0.0026, 0, { r: [0, (i / 4) * Math.PI, 0], noCast: true }));
  g.add(H);
  for (const [x, z] of [[0.09, 0.15], [0.12, 0.17], [0.06, 0.12]]) g.add(P(G.sph(1, 5, 3), '#fff1cc', x, 0.005, z, { s: [0.008, 0.005, 0.012], r: [0, x * 30, 0], noCast: true }));
  return g;
}

/**
 * The second bird of the table: a blue tit, smaller than the sparrow and busier, working through
 * the crumbs that lie round it. It pecks, hops to the next crumb, looks about and hops back.
 * Head toward +z; the crumbs lie along local X.
 */
export function heartTit() {
  const g = group();
  const crumb = '#f0b35c';
  for (const [x, z, s] of [[-0.09, 0.07, 1], [0.1, 0.06, 0.8], [0.0, 0.1, 0.6], [0.15, -0.03, 0.7], [-0.14, -0.02, 0.9], [0.04, -0.07, 0.5], [-0.05, 0.14, 0.5]]) {
    g.add(box(mm(0.02 * s), mm(0.014 * s), mm(0.018 * s), crumb, x, 0.007 * s, z, { r: [0, x * 20, 0.3], noCast: true }));
  }
  const bird = fuse('heartTit|bird', () => [
    P(G.sph(1, 7, 5), '#ffd84a', 0, 0.062, 0, { s: [0.044, 0.042, 0.058] }),
    box(0.012, 0.03, 0.07, '#5b8fd9', 0.04, 0.072, -0.012, { r: [0.25, 0, 0.1] }), box(0.012, 0.03, 0.07, '#5b8fd9', -0.04, 0.072, -0.012, { r: [0.25, 0, -0.1] }),
    box(0.03, 0.006, 0.004, '#ffffff', 0.047, 0.076, -0.002, FLAT), box(0.03, 0.006, 0.004, '#ffffff', -0.047, 0.076, -0.002, FLAT),
    box(0.03, 0.01, 0.07, '#3f73c9', 0, 0.066, -0.078, { r: [-0.35, 0, 0] }),
    ball(0.034, '#fffaf0', 0, 0.118, 0.034, null, 7, 5),
    P(G.sph(1, 6, 3), '#3a6fd4', 0, 0.138, 0.03, { s: [0.03, 0.016, 0.03], noCast: true }),
    box(0.071, 0.007, 0.03, K.night, 0, 0.121, 0.038, FLAT),
    P(G.cone(0.009, 0.026, 4), K.night, 0, 0.114, 0.076, { r: [RIGHT, 0, 0], noCast: true }),
    ball(0.012, K.night, 0, 0.092, 0.05, FLAT, 5, 3),
    box(0.005, 0.03, 0.005, '#6d7c94', 0.014, 0.014, 0.004, FLAT), box(0.005, 0.03, 0.005, '#6d7c94', -0.014, 0.014, 0.004, FLAT),
  ]);
  bird.rotation.order = 'YXZ';
  g.add(ghost(bird));
  const A = [-0.09, 0.0];
  const B = [0.1, -0.005];
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const c = ((t % 7) + 7) % 7;
    // 0..2.2 pecking at A, a hop over, 2.7..4.6 pecking at B and a look round, a hop back.
    const k = smooth((c - 2.2) / 0.5) - smooth((c - 6.3) / 0.5);
    const hop = hump(c, 2.2, 2.7) + hump(c, 6.3, 6.8);
    bird.position.set(A[0] + (B[0] - A[0]) * k, hop * 0.07, A[1] + (B[1] - A[1]) * k);
    const pecking = (c < 2.0) || (c > 2.8 && c < 4.4);
    const look = c > 4.6 && c < 6.2 ? Math.sin((c - 4.6) * 3.9) * 0.9 : 0;
    bird.rotation.set(pecking ? Math.max(0, Math.sin(c * 9)) * 0.75 : 0, (k > 0.5 ? 0.5 : -0.4) + look, 0);
  };
  return still(g);
}

// ================================================================ the Concorde

/**
 * One of the two fountains of the Concorde, and `kind` says which, for they are sisters and not
 * twins. 0, the Fountain of the Seas: green bronze, two broad bowls, six sea people sitting round
 * the foot with gilt fish that spout up into the lower bowl, and pigeons along the rim. 1, the
 * Fountain of the Rivers: dark bronze, three narrower bowls one over the other, four river people
 * with gilt sheaves and bunches of grapes, swans' necks spouting at the rim, and a dog up on its
 * hind legs having a drink. The jet on top leaps when the face is finished.
 */
export function heartConcordeFountain({ kind = 0 } = {}) {
  const g = group();
  const rivers = ((kind | 0) % 2 + 2) % 2 === 1;
  const bronze = rivers ? '#6a4a3a' : K.bronze;
  const dark = rivers ? '#4d342a' : K.bronzeDark;
  g.add(P(turned([[0, 0], [0.16, 0], [0.16, 0.03], [0.15, 0.037], [0.14, 0.037], [0.138, 0.012], [0, 0.012]], 16), K.stone));
  g.add(P(G.cyl(0.139, 0.139, 0.006, 16), water(), 0, 0.027, 0, FLAT));
  const profile = rivers
    ? [[0, 0.012], [0.034, 0.012], [0.03, 0.06], [0.018, 0.1], [0.07, 0.114], [0.078, 0.124], [0.016, 0.12], [0.013, 0.172], [0.05, 0.182], [0.056, 0.192], [0.012, 0.188], [0.01, 0.234], [0.032, 0.242], [0.036, 0.25], [0.006, 0.246], [0.005, 0.276], [0.013, 0.286], [0, 0.296]]
    : [[0, 0.012], [0.042, 0.012], [0.036, 0.05], [0.022, 0.09], [0.02, 0.122], [0.082, 0.14], [0.094, 0.154], [0.02, 0.15], [0.014, 0.2], [0.042, 0.212], [0.05, 0.224], [0.008, 0.22], [0.006, 0.25], [0.015, 0.262], [0, 0.272]];
  g.add(P(turned(profile, 9), bronze));
  const bowls = rivers ? [[0.074, 0.123], [0.053, 0.191], [0.034, 0.249]] : [[0.09, 0.153], [0.047, 0.223]];
  for (const [r, y] of bowls) {
    g.add(P(G.tor(r, 0.004, 3, 12), gold(), 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
    g.add(P(G.cyl(mm(r - 0.004), mm(r - 0.004), 0.003, 10), water(), 0, y + 0.001, 0, FLAT));
  }
  // The people round the foot, and what they hold.
  const n = rivers ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (rivers ? Math.PI / 4 : 0);
    const s = Math.sin(a);
    const c = Math.cos(a);
    const r = rivers ? 0.05 : 0.058;
    g.add(cyl(0.008, 0.012, 0.034, 5, i % 2 ? dark : bronze, s * r, 0.05, c * r), ball(0.0085, i % 2 ? dark : bronze, s * r, 0.075, c * r, null, 5, 3));
    g.add(box(0.016, 0.008, 0.022, i % 2 ? dark : bronze, s * (r + 0.014), 0.036, c * (r + 0.014), { r: [0, a, 0], noCast: true }));
    if (rivers) {
      if (i % 2) {
        g.add(cyl(0.005, 0.008, 0.04, 5, gold(), s * (r + 0.016), 0.066, c * (r + 0.016), { r: [c * 0.3, 0, -s * 0.3], noCast: true }));
      } else {
        for (const [dx, dy] of [[0, 0], [0.007, 0.006], [-0.007, 0.006], [0, 0.012]]) g.add(ball(0.006, K.violet, s * (r + 0.018) + c * dx, 0.05 + dy, c * (r + 0.018) - s * dx, FLAT, 5, 3));
      }
    } else {
      g.add(P(G.cone(0.007, 0.03, 4), gold(), s * (r + 0.018), 0.064, c * (r + 0.018), { r: [c * 0.5, 0, -s * 0.5], noCast: true }));
      g.add(P(bar([[s * (r + 0.02), 0.078, c * (r + 0.02)], [s * (r + 0.026), 0.15, c * (r + 0.026)], [s * (r + 0.012), 0.156, c * (r + 0.012)]], 0.0025, { sides: 3, seg: 4 }), water(), 0, 0, 0, FLAT));
    }
  }
  let dog = null;
  if (rivers) {
    // Swans' necks at the rim, spouting inward.
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      const s = Math.sin(a);
      const c = Math.cos(a);
      g.add(P(bar([[s * 0.146, 0.034, c * 0.146], [s * 0.15, 0.064, c * 0.15], [s * 0.13, 0.07, c * 0.13]], 0.005, { sides: 4, seg: 4 }), K.marble));
      g.add(P(bar([[s * 0.128, 0.068, c * 0.128], [s * 0.1, 0.06, c * 0.1], [s * 0.088, 0.03, c * 0.088]], 0.002, { sides: 3, seg: 4 }), water(), 0, 0, 0, FLAT));
    }
    dog = fuse('heartConcordeFountain|dog', () => [
      P(G.sph(1, 6, 4), '#f4efe2', 0, 0.036, 0.0, { s: [0.016, 0.03, 0.02], r: [0.5, 0, 0] }),
      ball(0.013, '#f4efe2', 0, 0.066, 0.02, null, 6, 4), box(0.009, 0.009, 0.014, K.night, 0, 0.062, 0.034, FLAT),
      box(0.007, 0.016, 0.005, '#8a5a3c', 0.011, 0.07, 0.014, FLAT), box(0.007, 0.016, 0.005, '#8a5a3c', -0.011, 0.07, 0.014, FLAT),
      box(0.006, 0.006, 0.026, '#f4efe2', 0.009, 0.048, 0.022, FLAT), box(0.006, 0.006, 0.026, '#f4efe2', -0.009, 0.048, 0.022, FLAT),
      box(0.006, 0.02, 0.006, '#f4efe2', 0, 0.022, -0.026, { r: [-0.7, 0, 0], noCast: true }),
    ]);
    dog.position.set(0.11, 0, 0.175);
    dog.rotation.y = Math.PI + 0.55;
    dog.rotation.order = 'YXZ';
    g.add(dog);
    g.add(...put(folk(K.yellow, { head: SKIN[2], arms: [[-1, 0.0, -0.01, 0.03]] }), 0.165, 0, 0.23, Math.PI + 0.55, 0.7));
    g.add(stick(K.red, [0.15, 0.058, 0.208], [0.118, 0.056, 0.184], 0.003, FLAT));
  } else {
    g.add(perched('heartConcordeFountain|rim', [[0.15, 0.036, 0.03], [0.142, 0.036, 0.062], [-0.11, 0.036, 0.105], [-0.05, 0.036, -0.146]]));
  }
  const top = profile[profile.length - 1][1];
  const jet = live(P(G.cyl(0.003, 0.007, 0.06, 5), water(), 0, top + 0.03, 0, FLAT));
  g.add(jet);
  const cap = live(P(G.sph(0.012, 6, 4), '#dff4ff', 0, top + 0.06, 0, FLAT));
  g.add(cap);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const s = sinceOf(env);
    const k = (s >= 0 ? 1 + 1.6 * hump(s, 0.2, 4) : 1) * (0.9 + 0.1 * Math.sin(t * 6));
    jet.scale.y = k;
    jet.position.y = top + 0.03 * k;
    cap.position.y = top + 0.06 * k;
    cap.scale.setScalar(0.8 + 0.3 * Math.sin(t * 8));
    if (dog) dog.rotation.x = 0.1 * Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 0.6) > 0 ? 1 : 0);
  };
  return still(g);
}

/**
 * A rostral column of the square: a green iron shaft on a stone foot with the prows of ships
 * standing out of it in three pairs, gilt at the beak, and lanterns on top. Even seeds are being
 * seen to by the lamplighter, up his ladder with a rag; odd ones are taller, carry three globes,
 * and have a pigeon on the topmost.
 */
export function heartRostral({ seed = 0 } = {}) {
  const g = group();
  const odd = ((seed | 0) % 2 + 2) % 2 === 1;
  const H = odd ? 0.33 : 0.28;
  const lamp = glow('#fff3c4', '#ffd76a', 0.9);
  g.add(box(0.07, 0.022, 0.07, K.stoneShade, 0, 0.011, 0), box(0.054, 0.034, 0.054, K.stone, 0, 0.039, 0), box(0.06, 0.008, 0.06, K.stoneShade, 0, 0.06, 0));
  g.add(cyl(0.011, 0.016, H, 8, K.bronze, 0, 0.064 + H / 2, 0));
  for (let i = 0; i < 3; i++) {
    const y = 0.064 + H * (0.22 + i * 0.25);
    const alongX = (i + (odd ? 1 : 0)) % 2 === 0;
    g.add(P(G.tor(0.016, 0.004, 3, 8), gold(), 0, y - 0.016, 0, { r: [RIGHT, 0, 0], noCast: true }));
    for (const side of [-1, 1]) {
      const x = alongX ? side * 0.034 : 0;
      const z = alongX ? 0 : side * 0.034;
      g.add(P(G.cone(0.013, 0.05, 4), K.bronzeDark, x, y, z, { r: alongX ? [0, 0, -side * RIGHT] : [side * RIGHT, 0, 0], s: [1, 1, 0.7] }));
      g.add(ball(0.006, gold(), x * 1.75, y, z * 1.75, FLAT, 5, 3));
    }
  }
  const TOP = 0.064 + H;
  g.add(box(0.034, 0.008, 0.034, gold(), 0, TOP + 0.004, 0));
  let bird = null;
  let arm = null;
  if (odd) {
    g.add(cyl(0.004, 0.004, 0.04, 5, K.bronze, 0, TOP + 0.028, 0, FLAT), box(0.07, 0.004, 0.004, K.bronze, 0, TOP + 0.022, 0, FLAT));
    g.add(P(G.sph(0.016, 7, 5), lamp, 0, TOP + 0.058, 0, FLAT), P(G.sph(0.013, 6, 4), lamp, 0.036, TOP + 0.036, 0, FLAT), P(G.sph(0.013, 6, 4), lamp, -0.036, TOP + 0.036, 0, FLAT));
    bird = fuse('heartRostral|pigeon', () => birdParts(0.9));
    bird.position.set(0, TOP + 0.073, 0);
    bird.rotation.order = 'YXZ';
    g.add(bird);
    // Somebody looking up at it, a hand to his hat.
    g.add(...put(folk(K.orange, { head: SKIN[1], hat: K.paper, arms: [[1, 0.004, 0.06, 0.004]] }), 0.07, 0, 0.07, -2.3, 0.8, -0.2));
  } else {
    g.add(cyl(0.018, 0.012, 0.03, 6, lamp, 0, TOP + 0.023, 0, FLAT), P(G.cone(0.022, 0.016, 6), K.bronzeDark, 0, TOP + 0.046, 0), ball(0.005, gold(), 0, TOP + 0.057, 0, FLAT, 5, 3));
    // The ladder and the lamplighter on it.
    const foot = [0.0, 0, 0.1];
    const head = [0.0, TOP - 0.02, 0.018];
    for (const sx of [-1, 1]) g.add(stick(K.wood, [sx * 0.016, foot[1], foot[2]], [sx * 0.016, head[1], head[2]], 0.005, FLAT));
    for (let i = 1; i < 7; i++) g.add(box(0.032, 0.004, 0.004, K.wood, 0, (head[1] * i) / 7, foot[2] + ((head[2] - foot[2]) * i) / 7, FLAT));
    const u = 0.6;
    const py = head[1] * u;
    const pz = foot[2] + (head[2] - foot[2]) * u + 0.02;
    g.add(...put(folk(K.navy, { head: SKIN[0], hat: K.night, arms: [[-1, 0, 0.02, -0.03]] }), 0, py, pz, Math.PI, 0.8, -0.2));
    arm = fuse('heartRostral|rag', () => [stick(K.navy, [0, 0, 0], [0, 0.05, -0.012], 0.009, FLAT), box(0.016, 0.014, 0.006, K.paper, 0, 0.056, -0.014, FLAT)]);
    arm.position.set(-0.02, py + 0.07, pz - 0.006);
    g.add(arm);
    g.add(cyl(0.012, 0.01, 0.018, 6, K.silverDark, 0.04, 0.009, 0.1));
  }
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    if (bird) bird.rotation.y = Math.floor(t / 2.3) * 1.3 + smooth((t / 2.3 - Math.floor(t / 2.3)) * 4) * 1.3;
    if (arm) arm.rotation.z = Math.sin(t * 5) * 0.35;
  };
  return still(g);
}

/**
 * A horse of Marly on its tall pedestal: white marble, rearing, and the groom who hangs on to
 * its bridle and leans back with all his weight. The horse faces +z. Odd seeds are its mirror
 * image (the pair stand either side of an avenue), and have a pigeon on the horse's head; even
 * ones have a wreath left at the foot.
 */
export function heartMarlyHorse({ seed = 0 } = {}) {
  const g = group();
  const odd = ((seed | 0) % 2 + 2) % 2 === 1;
  const m = odd ? -1 : 1;
  const w = K.marble;
  const sh = K.marbleShade;
  g.add(box(0.1, 0.012, 0.17, K.stoneShade, 0, 0.006, 0), box(0.076, 0.15, 0.146, K.stone, 0, 0.087, 0), box(0.092, 0.012, 0.162, K.stoneShade, 0, 0.168, 0));
  g.add(box(0.05, 0.07, 0.004, K.stoneShade, 0, 0.09, 0.0735, FLAT), box(0.004, 0.07, 0.1, K.stoneShade, m * 0.0385, 0.09, 0, FLAT));
  const Y = 0.174;
  g.add(P(G.dod(0.03), sh, 0, Y + 0.008, -0.03, { s: [1.1, 0.5, 1.5] }));
  // The horse.
  g.add(P(G.sph(1, 7, 5), w, 0, Y + 0.085, -0.006, { s: [0.024, 0.03, 0.054], r: [-0.8, 0, 0] }));
  g.add(stick(w, [0, Y + 0.105, 0.02], [0, Y + 0.165, 0.04], 0.024), box(0.006, 0.06, 0.014, sh, 0, Y + 0.142, 0.018, { r: [0.32, 0, 0], noCast: true }));
  g.add(box(0.017, 0.02, 0.042, w, 0, Y + 0.172, 0.06, { r: [0.55, 0, 0] }));
  for (const sx of [-1, 1]) {
    g.add(box(0.004, 0.012, 0.006, w, sx * 0.007, Y + 0.19, 0.046, FLAT));
    g.add(stick(w, [sx * 0.015, Y + 0.06, -0.03], [sx * 0.017, Y + 0.012, -0.04], 0.012), stick(w, [sx * 0.015, Y + 0.11, 0.03], [sx * 0.017, Y + 0.132, 0.068], 0.01), stick(w, [sx * 0.017, Y + 0.132, 0.068], [sx * 0.017, Y + 0.106, 0.082], 0.009));
  }
  g.add(stick(sh, [0, Y + 0.058, -0.044], [0, Y + 0.016, -0.074], 0.011));
  // The groom.
  const gx = m * 0.03;
  g.add(...put([cyl(0.009, 0.012, 0.062, 5, w, 0, 0.031, 0), ball(0.0115, w, 0, 0.073, 0, null, 6, 4)], gx, Y, 0.045, 0, 1, -0.3, m * 0.25));
  g.add(stick(w, [gx - m * 0.004, Y + 0.056, 0.04], [m * 0.006, Y + 0.158, 0.068], 0.007, FLAT));
  let bird = null;
  if (odd) {
    bird = fuse('heartMarlyHorse|pigeon', () => birdParts(0.8));
    bird.position.set(0, Y + 0.186, 0.058);
    bird.rotation.order = 'YXZ';
    g.add(bird);
  } else {
    g.add(P(G.tor(0.022, 0.008, 4, 9), K.leaf, 0, 0.03, 0.09, { r: [0.5, 0, 0] }));
    for (let i = 0; i < 4; i++) g.add(ball(0.006, i % 2 ? K.red : K.paper, Math.cos(i * 1.6 + 0.4) * 0.022, 0.03 + Math.sin(i * 1.6 + 0.4) * 0.019, 0.094 - Math.sin(i * 1.6 + 0.4) * 0.011, FLAT, 5, 3));
  }
  g.userData.tick = (env, ph = 0) => {
    if (!bird) return;
    const c = (((env.t + ph) % 6) + 6) % 6;
    bird.rotation.y = c < 4 ? 0.4 : 0.4 + Math.sin((c - 4) * 3.14) * 1.4;
  };
  return still(g);
}

/**
 * The policeman of the roundabout on his striped stand: kepi, white gloves, a white baton. He
 * waves one stream on, turns a quarter, holds up his hand to the next, and blows his whistle. A
 * small dog sits at the foot of the stand and watches the cars go round with its whole head.
 */
export function heartTrafficCop() {
  const g = group();
  g.add(cyl(0.05, 0.056, 0.014, 10, K.paper, 0, 0.007, 0), cyl(0.047, 0.047, 0.014, 10, K.blue, 0, 0.021, 0), cyl(0.046, 0.046, 0.012, 10, K.paper, 0, 0.034, 0));
  const cop = live(group(0, 0.04, 0));
  cop.add(fuse('heartTrafficCop|body', () => [
    ...folk(K.navy, { head: SKIN[0] }),
    cyl(0.03, 0.033, 0.016, 8, K.navy, 0, 0.152, 0, FLAT), cyl(0.031, 0.031, 0.006, 8, K.red, 0, 0.163, 0, FLAT), box(0.03, 0.004, 0.016, K.night, 0, 0.146, 0.034, FLAT),
    box(0.05, 0.008, 0.01, K.paper, 0, 0.062, 0.022, FLAT), ball(0.005, gold(), 0, 0.094, 0.026, FLAT, 4, 2),
  ]));
  const arms = [-1, 1].map((side) => {
    const arm = fuse(`heartTrafficCop|arm${side}`, () => [
      stick(K.navy, [0, 0, 0], [side * 0.044, 0, 0], 0.011, FLAT), ball(0.008, K.paper, side * 0.05, 0, 0, FLAT, 5, 3),
      ...(side > 0 ? [stick(K.paper, [0.05, 0, 0], [0.105, 0, 0], 0.006, FLAT)] : []),
    ]);
    arm.position.set(side * 0.022, 0.082, 0);
    cop.add(arm);
    return arm;
  });
  g.add(cop);
  const dog = fuse('heartTrafficCop|dog', () => [
    P(G.sph(1, 6, 4), '#c98d5a', 0, 0.026, 0, { s: [0.017, 0.026, 0.02] }), box(0.006, 0.006, 0.024, '#c98d5a', 0, 0.006, -0.026, FLAT),
  ]);
  dog.position.set(0.075, 0, 0.05);
  g.add(dog);
  const head = fuse('heartTrafficCop|dogHead', () => [
    ball(0.014, '#c98d5a', 0, 0, 0, null, 6, 4), box(0.01, 0.009, 0.014, '#fff3e0', 0, -0.003, 0.014, FLAT), ball(0.004, K.night, 0, -0.001, 0.022, FLAT, 4, 2),
    box(0.006, 0.014, 0.008, '#6b4630', 0.012, 0.004, -0.002, FLAT), box(0.006, 0.014, 0.008, '#6b4630', -0.012, 0.004, -0.002, FLAT),
  ]);
  head.position.set(0.075, 0.058, 0.056);
  g.add(head);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const beat = t / 3.2;
    const step = Math.floor(beat);
    const k = beat - step;
    cop.rotation.y = (step + smooth(k * 5)) * RIGHT;
    // The right arm beckons with the baton; the left goes up flat-handed for the second half.
    arms[1].rotation.z = 0.3 + Math.sin(t * 6) * 0.5 * (k < 0.55 ? 1 : 0.15);
    const up = smooth((k - 0.45) * 8);
    arms[0].rotation.z = 0.9 * (1 - up) - 1.25 * up;
    head.rotation.y = Math.sin(t * 0.9) * 1.2;
  };
  return still(g);
}

// ================================================================ the Champ de Mars

/**
 * A wedding photograph: the bride and groom side by side, facing +z, and at +z the photographer
 * bent under the black cloth of a camera on a tripod. His flash goes off every few seconds; the
 * veil lifts in the wind; a heart goes up over the two of them now and then, and when the face
 * is finished. Rice on the grass. Stand it so that the tower is behind the couple.
 */
export function heartWedding() {
  const g = group();
  const white = '#fffdf6';
  // The bride: a wide skirt, a bodice, a bouquet.
  g.add(P(G.cone(0.052, 0.104, 9), white, 0.034, 0.052, 0), cyl(0.014, 0.02, 0.034, 6, white, 0.034, 0.1, 0), ball(0.027, SKIN[0], 0.034, 0.138, 0, null, 7, 5));
  g.add(P(G.sph(1, 6, 3), '#e8b04a', 0.034, 0.152, -0.008, { s: [0.027, 0.018, 0.027], noCast: true }));
  for (const [dx, dy, c] of [[0, 0, K.pink], [0.01, 0.006, K.red], [-0.01, 0.004, K.paper], [0, 0.012, K.pink]]) g.add(ball(0.009, c, 0.034 + dx, 0.092 + dy, 0.03, FLAT, 5, 3));
  const veil = live(group(0.034, 0.156, -0.012, box(0.05, 0.11, 0.004, white, 0, -0.055, 0, FLAT)));
  g.add(veil);
  // The groom: a top hat, a red buttonhole, his arm through hers.
  g.add(...put(folk(K.night, { head: SKIN[1], arms: [[1, 0.014, -0.026, 0.012]] }), -0.036, 0, 0));
  g.add(cyl(0.036, 0.036, 0.005, 8, K.night, -0.036, 0.151, 0, FLAT), cyl(0.023, 0.025, 0.036, 8, K.night, -0.036, 0.171, 0), ball(0.006, K.red, -0.046, 0.082, 0.024, FLAT, 5, 3), box(0.012, 0.03, 0.004, white, -0.036, 0.078, 0.026, FLAT));
  // The camera on its tripod and the photographer under the cloth.
  const Z = 0.22;
  for (const [x, z] of [[-0.03, 0.03], [0.03, 0.03], [0, -0.04]]) g.add(stick(K.woodDark, [0, 0.092, Z], [x, 0, Z + z], 0.005, FLAT));
  g.add(box(0.044, 0.04, 0.044, K.wood, 0, 0.11, Z), box(0.03, 0.03, 0.022, K.night, 0, 0.11, Z - 0.03), cyl(0.011, 0.011, 0.01, 8, K.silver, 0, 0.11, Z - 0.045, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(...put([cyl(0.02, 0.03, 0.085, 6, '#7a5cc9', 0, 0.042, 0)], 0, 0, Z + 0.07, 0, 1, -0.45));
  g.add(P(G.sph(1, 7, 4), K.night, 0, 0.112, Z + 0.036, { s: [0.036, 0.03, 0.04] }), box(0.06, 0.05, 0.004, K.night, 0, 0.088, Z + 0.07, { r: [0.5, 0, 0], noCast: true }));
  g.add(stick('#7a5cc9', [0.02, 0.08, Z + 0.05], [0.058, 0.15, Z + 0.02], 0.01, FLAT), box(0.03, 0.006, 0.012, K.silver, 0.06, 0.155, Z + 0.018, FLAT));
  const flash = live(P(G.sph(0.03, 6, 4), glow('#ffffff', '#fff3a8', 1.6), 0.06, 0.168, Z + 0.016, FLAT));
  g.add(ghost(flash));
  for (let i = 0; i < 9; i++) g.add(box(0.005, 0.003, 0.005, i % 2 ? white : K.pink, Math.sin(i * 2.4) * 0.09, 0.0015, 0.05 + Math.cos(i * 1.7) * 0.05, FLAT));
  const heart = ghost(live(new THREE.Mesh(heartGeo(), mat(K.pink))));
  heart.castShadow = false;
  g.add(heart);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const s = sinceOf(env);
    veil.rotation.x = -0.25 - 0.2 * (0.5 + 0.5 * Math.sin(t * 1.7)) - 0.1 * Math.sin(t * 4.1);
    const c = ((t % 4.5) + 4.5) % 4.5;
    flash.visible = c < 0.18 || (c > 0.32 && c < 0.4);
    flash.scale.setScalar(c < 0.18 ? 1.3 : 0.8);
    const u = s >= 0 && s < 3 ? s / 3 : (((t % 7) + 7) % 7) / 3;
    heart.visible = u < 1;
    heart.position.set(0, 0.2 + u * 0.14, 0);
    heart.scale.setScalar(0.045 * Math.sin(Math.min(1, u * 1.2) * Math.PI) + 0.001);
    heart.rotation.y = Math.sin(t * 2) * 0.4;
  };
  return still(g);
}

/**
 * The man who sells little towers: a cloth on the ground with three rows of them, gold, silver
 * and every colour, no two rows the same size; he stands behind it (-z) and jingles a hoop of
 * tower key-rings at whoever passes; in front a visitor takes her own picture on a stick.
 */
export function heartSouvenir() {
  const g = group();
  g.add(box(0.22, 0.004, 0.13, K.navy, 0, 0.002, 0), box(0.2, 0.0046, 0.11, '#3f57a8', 0, 0.002, 0, FLAT));
  const tints = [gold(), K.silver, K.red, gold(), K.pink, K.silver, K.teal, gold()];
  for (let row = 0; row < 3; row++) {
    const h = [0.07, 0.048, 0.03][row];
    const n = [4, 6, 8][row];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (0.19 / n);
      const z = -0.036 + row * 0.036;
      g.add(P(G.cone(mm(h * 0.22), h, 4), tints[(i + row * 3) % tints.length], x, 0.004 + h / 2, z, { r: [0, Math.PI / 4, 0] }), box(mm(h * 0.26), mm(h * 0.06), mm(h * 0.26), K.night, x, 0.004 + h * 0.34, z, FLAT));
    }
  }
  g.add(...put(folk(K.orange, { head: SKIN[2], hat: K.red, arms: [[-1, -0.02, 0.05, 0.02], [1, 0.014, -0.03, 0.01]] }), -0.03, 0, -0.105, 0.2));
  const hoop = fuse('heartSouvenir|hoop', () => {
    const parts = [P(G.tor(0.026, 0.003, 3, 10), K.iron, 0, -0.026, 0)];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI + Math.PI;
      parts.push(P(G.cone(0.006, 0.02, 4), i % 2 ? gold() : K.silver, Math.cos(a) * 0.026, -0.026 + Math.sin(a) * 0.026 - 0.012, 0, FLAT));
    }
    return parts;
  });
  hoop.position.set(-0.07, 0.132, -0.082);
  g.add(hoop);
  g.add(box(0.05, 0.04, 0.034, '#e8643c', 0.13, 0.02, -0.08, { r: [0, 0.4, 0] }), box(0.052, 0.006, 0.036, K.paper, 0.13, 0.026, -0.08, { r: [0, 0.4, 0], noCast: true }), P(G.tor(0.014, 0.003, 3, 6, Math.PI), K.night, 0.13, 0.04, -0.08, { r: [0, 0.4, 0], noCast: true }));
  // The visitor and her stick.
  const lady = fuse('heartSouvenir|selfie', () => [
    ...folk(K.pink, { head: SKIN[0], hat: K.yellow, arms: [[1, 0.012, 0.03, 0.04]] }),
    stick(K.silverDark, [0.034, 0.108, 0.04], [0.05, 0.16, 0.11], 0.004, FLAT), box(0.018, 0.028, 0.004, K.night, 0.052, 0.168, 0.114, { r: [-0.5, 0, 0], noCast: true }),
  ]);
  lady.position.set(0.06, 0, 0.115);
  g.add(lady);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    hoop.rotation.z = Math.sin(t * 7) * 0.35 * (0.6 + 0.4 * Math.sin(t * 0.8));
    lady.rotation.y = Math.sin(t * 0.6) * 0.25;
    lady.rotation.z = Math.sin(t * 0.6 + 1) * 0.05;
  };
  return still(g);
}

/**
 * A game of petanque on a strip of gravel between planks, along X. One player throws from the
 * west end (the boule flies, lands, rolls and lies, every five seconds); one kneels at the other
 * end with a length of string to see which lies nearer; one watches with his hands behind him,
 * and the drinks wait on a small table.
 */
export function heartPetanque() {
  const g = group();
  const L = 0.44;
  const W = 0.15;
  g.add(box(L, 0.006, W, '#f0deb8', 0, 0.003, 0));
  for (const sz of [-1, 1]) g.add(box(L + 0.012, 0.014, 0.008, K.wood, 0, 0.007, sz * (W / 2 + 0.004)));
  for (const sx of [-1, 1]) g.add(box(0.008, 0.014, W, K.woodDark, sx * (L / 2 + 0.002), 0.007, 0));
  const steel = K.silver;
  const lead = '#8e98ad';
  for (const [x, z, c] of [[0.1, 0.02, steel], [0.13, -0.03, lead], [0.075, -0.012, steel], [0.15, 0.036, lead]]) g.add(ball(0.011, c, x, 0.017, z, null, 6, 4));
  g.add(ball(0.006, K.orange, 0.118, 0.012, 0.004, null, 5, 3));
  g.add(stick(K.paper, [0.118, 0.014, 0.004], [0.1, 0.02, 0.02], 0.002, FLAT));
  // The thrower, knees bent; the one who measures; the one who watches.
  g.add(...put(folk(K.blue, { head: SKIN[1], hat: K.paper, arms: [[-1, 0, -0.03, 0.02]] }), -0.2, 0, 0.01, RIGHT, 0.95, 0.25));
  const arm = fuse('heartPetanque|arm', () => [stick(K.blue, [0, 0, 0], [0, -0.05, 0], 0.011, FLAT)]);
  arm.position.set(-0.19, 0.078, 0.033);
  g.add(arm);
  g.add(...put(folk(K.red, { head: SKIN[0], sit: true, legs: K.navy, drop: 0, arms: [[1, 0.006, -0.02, 0.034]] }), 0.185, 0.012, 0.03, -RIGHT - 0.3, 0.9));
  g.add(...put(folk('#6b5560', { head: SKIN[2], hat: K.night, arms: [[1, -0.016, -0.03, -0.014], [-1, 0.016, -0.03, -0.014]] }), 0.02, 0, -0.125, 0.15));
  g.add(ball(0.01, steel, 0.03, 0.05, -0.142, FLAT, 6, 4));
  g.add(cyl(0.004, 0.004, 0.07, 5, K.iron, -0.11, 0.035, -0.135, FLAT), cyl(0.03, 0.03, 0.005, 8, K.green, -0.11, 0.072, -0.135), cyl(0.006, 0.008, 0.03, 6, '#2f8f66', -0.118, 0.09, -0.14), cyl(0.006, 0.005, 0.014, 6, '#ffe37a', -0.098, 0.082, -0.128, FLAT), cyl(0.006, 0.005, 0.014, 6, '#ffe37a', -0.106, 0.082, -0.118, FLAT));
  const boule = ghost(live(ball(0.011, steel, 0, 0, 0, null, 6, 4)));
  g.add(boule);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const c = ((t % 5) + 5) % 5;
    // The arm swings back and through; the boule leaves the hand at 1.0, lands at 1.9, rolls to 2.5.
    arm.rotation.z = c < 1 ? -0.9 * smooth(c / 0.7) + 2.3 * smooth((c - 0.7) / 0.3) : 1.4 * (1 - smooth((c - 1.2) / 1.2));
    const fly = clamp01((c - 1) / 0.9);
    const roll = smooth((c - 1.9) / 0.6);
    boule.visible = c >= 1 && c < 4.6;
    boule.position.set(-0.15 + fly * 0.16 + roll * 0.036, c < 1.9 ? 0.06 + Math.sin(fly * Math.PI) * 0.08 - fly * 0.043 : 0.017, 0.03 - fly * 0.05);
  };
  return still(g);
}

// ================================================================ the island of Notre-Dame

/**
 * Point zero: the brass star in its ring of stone from which the roads of France are measured.
 * Somebody stands on it on one foot and turns right round, for luck; a friend crouches to take
 * the picture; a pigeon does not see what the fuss is about.
 */
export function heartPointZero() {
  const g = group();
  g.add(cyl(0.075, 0.075, 0.005, 8, '#e3d2ae', 0, 0.0025, 0, { r: [0, Math.PI / 8, 0] }), cyl(0.06, 0.06, 0.007, 16, '#f3e6c8', 0, 0.0035, 0));
  g.add(P(G.tor(0.052, 0.004, 3, 16), gold(), 0, 0.007, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 4; i++) g.add(box(i % 2 ? 0.07 : 0.1, 0.003, i % 2 ? 0.01 : 0.014, gold(), 0, 0.008, 0, { r: [0, (i * Math.PI) / 4, 0], noCast: true }));
  g.add(ball(0.007, gold(), 0, 0.009, 0, FLAT, 5, 3));
  const dancer = fuse('heartPointZero|dancer', () => folk(K.teal, { head: SKIN[2], hat: K.yellow, arms: [[1, 0.04, 0.02, 0], [-1, -0.04, 0.02, 0]] }));
  dancer.position.y = 0.007;
  g.add(dancer);
  g.add(...put(folk(K.red, { head: SKIN[0], sit: true, legs: K.navy, drop: 0, arms: [[1, -0.01, 0.03, 0.03], [-1, 0.01, 0.03, 0.03]] }), 0.02, 0.014, 0.14, Math.PI + 0.15, 0.9));
  g.add(box(0.026, 0.018, 0.012, K.night, 0.016, 0.096, 0.106, FLAT));
  const bird = fuse('heartPointZero|pigeon', () => birdParts(1, K.pigeon, K.pigeonDark, true));
  bird.position.set(-0.11, 0, 0.06);
  bird.rotation.order = 'YXZ';
  bird.rotation.y = 1.2;
  g.add(bird);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const c = ((t % 6) + 6) % 6;
    dancer.rotation.y = smooth(c / 2.4) * TAU;
    dancer.position.y = 0.007 + hump(c, 0, 2.4) * 0.012 + (c > 3 && c < 3.4 ? hump(c, 3, 3.4) * 0.02 : 0);
    dancer.rotation.z = hump(c, 0, 2.4) * 0.12;
    bird.rotation.x = -0.4 * Math.max(0, Math.sin(t * 4.3));
  };
  return still(g);
}

/**
 * The man who feeds the sparrows in front of the cathedral: arms out, a bird on each hand and
 * one on his hat, a paper bag of seed at his feet, more of them going up and down about him;
 * and a small girl holding her own hand out very still, to whom one comes across now and then.
 */
export function heartBirdMan() {
  const g = group();
  const coat = '#7a5a48';
  g.add(P(G.cone(0.04, 0.09, 7), coat, 0, 0.045, 0), ...folk(coat, { head: SKIN[0], hat: K.night, arms: [[1, 0.05, 0.012, 0.01], [-1, -0.05, 0.02, 0.01]] }));
  g.add(box(0.03, 0.036, 0.022, K.paper, 0.05, 0.018, 0.03, { r: [0, 0.4, 0.1] }));
  const sp = (k = 0.62) => birdParts(k, K.sparrow, K.sparrowCap);
  g.add(...put(sp(), 0.078, 0.094, 0.01, -1.2), ...put(sp(), -0.076, 0.102, 0.01, 1), ...put(sp(), 0, 0.166, 0, 0.4), ...put(sp(), 0.03, 0, 0.06, 2.5), ...put(birdParts(0.62, K.sparrow, K.sparrowCap, true), -0.04, 0, 0.07, -2.2));
  g.add(...put(folk(K.yellow, { head: SKIN[1], arms: [[1, 0.004, 0.02, 0.04]] }), -0.03, 0, 0.16, Math.PI + 0.2, 0.66));
  const flock = [0, 1, 2].map((i) => {
    const bird = fuse('heartBirdMan|sparrow', () => sp());
    bird.rotation.order = 'YXZ';
    g.add(ghost(bird));
    return bird;
  });
  const HAND = [-0.048, 0.062, 0.132];
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    // Two go up from the ground and settle again, out to either side; the third crosses to the girl's hand and back.
    for (let i = 0; i < 2; i++) {
      const c = (((t + i * 1.9) % 3.6) + 3.6) % 3.6;
      const up = hump(c, 0, 1.3);
      const side = i ? -1 : 1;
      flock[i].position.set(side * (0.12 + up * 0.02), up * 0.1, 0.02 + i * 0.05);
      flock[i].rotation.set(up > 0 ? Math.sin(t * 40) * 0.3 : 0, side * 1.6 + Math.sin(t * 0.7 + i) * 0.4, 0);
    }
    const c = ((t % 8) + 8) % 8;
    const k = smooth((c - 1) / 0.9) - smooth((c - 5) / 0.9);
    const hop = hump(c, 1, 1.9) + hump(c, 5, 5.9);
    flock[2].position.set(-0.076 + (HAND[0] + 0.076) * k, 0.124 + (HAND[1] - 0.124) * k + hop * 0.035, 0.01 + (HAND[2] - 0.01) * k);
    flock[2].rotation.set(0, k > 0.5 ? Math.PI : 0.3, 0);
  };
  return still(g);
}

// ================================================================ the Luxembourg

const nag = (coat, mane, ear, k = 1) => [
  P(G.sph(1, 7, 5), coat, 0, 0.066 * k, 0, { s: [0.05 * k, 0.03 * k, 0.027 * k] }),
  stick(coat, [0.036 * k, 0.076 * k, 0], [0.058 * k, 0.112 * k, 0], 0.024 * k),
  box(0.04 * k, 0.022 * k, 0.022 * k, coat, 0.074 * k, 0.118 * k, 0, { r: [0, 0, -0.35] }),
  box(0.012 * k, 0.012 * k, 0.018 * k, '#3d2b35', 0.092 * k, 0.111 * k, 0, { r: [0, 0, -0.35], noCast: true }),
  box(0.008 * k, ear * k, 0.006 * k, coat, 0.058 * k, (0.128 + ear / 2) * k, 0.008 * k, FLAT), box(0.008 * k, ear * k, 0.006 * k, coat, 0.058 * k, (0.128 + ear / 2) * k, -0.008 * k, FLAT),
  box(0.012 * k, 0.04 * k, 0.008 * k, mane, 0.04 * k, 0.106 * k, 0, { r: [0, 0, -0.55], noCast: true }),
  ...[[-0.032, 0.012], [-0.032, -0.012], [0.032, 0.012], [0.032, -0.012]].map(([x, z]) => box(0.012 * k, 0.05 * k, 0.012 * k, coat, x * k, 0.025 * k, z * k)),
  stick(mane, [-0.048 * k, 0.074 * k, 0], [-0.064 * k, 0.03 * k, 0], 0.01 * k),
];

/**
 * The pony ride: a ring of sand round a strip of grass, `length` along local X with ends of
 * radius `r`. A man in a straw hat leads a brown pony with a child up, and a grey donkey comes
 * behind with a smaller child who waves the whole way; they go round and round. In the middle
 * the rail they are tied to at night, a bucket and a bale of hay.
 */
export function heartPony({ length = 0.34, r = 0.085 } = {}) {
  const g = group();
  const half = length / 2;
  const out = r + 0.045;
  const inn = r - 0.04;
  g.add(P(geo(`heartPony|track|${length}|${r}`, () => slab(roundedRect(length + out * 2, out * 2, out), 0, 0.004)), '#f1e3c2'));
  g.add(P(geo(`heartPony|isle|${length}|${r}`, () => slab(roundedRect(length + inn * 2, inn * 2, inn), 0, 0.007)), '#63c552'));
  for (const x of [-0.05, 0.05]) g.add(cyl(0.005, 0.006, 0.05, 5, K.woodDark, x, 0.03, 0));
  g.add(box(0.13, 0.008, 0.008, K.wood, 0, 0.052, 0), cyl(0.014, 0.011, 0.022, 7, K.blue, 0.1, 0.018, 0.008), box(0.04, 0.026, 0.028, '#f2d06b', -0.11, 0.02, -0.004, { r: [0, 0.3, 0] }), box(0.042, 0.004, 0.006, K.rope, -0.11, 0.034, -0.004, { r: [0, 0.3, 0], noCast: true }));
  const lead = fuse('heartPony|lead', () => put(folk(K.blue, { head: SKIN[1], hat: '#f0d28a', arms: [[1, 0.0, -0.01, -0.036]] }), 0, 0, 0, RIGHT));
  const pony = fuse('heartPony|pony', () => [
    ...nag('#b9773f', '#fff1d6', 0.016), box(0.04, 0.008, 0.058, K.red, -0.004, 0.097, 0),
    ...put(folk(K.yellow, { head: SKIN[0], hat: K.night }), -0.004, 0.092, 0, RIGHT, 0.62),
    stick(K.night, [0.09, 0.106, 0], [0.118, 0.074, 0.012], 0.003, FLAT),
  ]);
  const donkey = fuse('heartPony|donkey', () => [
    ...put(nag('#a3a8b8', '#6d7388', 0.034, 0.86), 0, 0, 0), box(0.034, 0.007, 0.05, K.teal, -0.004, 0.084, 0),
    ...put(folk(K.pink, { head: SKIN[2] }), -0.004, 0.08, 0, RIGHT, 0.54),
    stick(K.night, [0.078, 0.092, 0], [0.104, 0.07, 0], 0.003, FLAT),
  ]);
  const wave = fuse('heartPony|wave', () => [stick(K.pink, [0, 0, 0], [0, 0.034, 0], 0.007, FLAT)]);
  wave.position.set(-0.004, 0.122, 0.012);
  donkey.add(wave);
  g.add(lead, pony, donkey);
  span(g, [[-half - out - 0.04, 0.2, -out - 0.02], [half + out + 0.04, 0.2, out + 0.02]]);
  const bend = Math.PI * r;
  const total = 2 * length + 2 * bend;
  // Where somebody is who has gone `d` round the ring, and which way they face.
  const place = (o, d) => {
    const s = ((d % total) + total) % total;
    let x;
    let z;
    let turn;
    if (s < length) {
      x = -half + s; z = r; turn = 0;
    } else if (s < length + bend) {
      turn = (s - length) / r;
      x = half + Math.sin(turn) * r; z = Math.cos(turn) * r;
    } else if (s < 2 * length + bend) {
      x = half - (s - length - bend); z = -r; turn = Math.PI;
    } else {
      const f = (s - 2 * length - bend) / r;
      x = -half - Math.sin(f) * r; z = -Math.cos(f) * r; turn = Math.PI + f;
    }
    o.position.set(x, 0.004 + Math.abs(Math.sin(d * 60)) * 0.005, z);
    o.rotation.y = turn;
  };
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3;
    const d = t * 0.055;
    place(lead, d);
    place(pony, d - 0.125);
    place(donkey, d - 0.285);
    wave.rotation.x = Math.sin(t * 6) * 0.5;
    wave.rotation.z = -0.3;
  };
  return still(g);
}

/**
 * A length of the stone balustrade of the terrace, along X: balusters between two piers, an urn
 * of flowers on each (their colour goes by the seed). On even seeds a cat walks the rail from one
 * urn to the other and back; on odd ones somebody leans on it with a book, and a pigeon has an urn.
 */
export function heartBalustrade({ length = 0.5, seed = 0 } = {}) {
  const g = group();
  const odd = ((seed | 0) % 2 + 2) % 2 === 1;
  const bloom = BRIGHT[(((seed | 0) % BRIGHT.length) + BRIGHT.length) % BRIGHT.length];
  const L = mm(length);
  g.add(box(L, 0.008, 0.032, K.stoneShade, 0, 0.004, 0), box(L, 0.01, 0.036, K.stone, 0, 0.055, 0));
  const n = Math.max(3, Math.round((L - 0.05) / 0.03));
  for (let i = 0; i < n; i++) g.add(cyl(0.0045, 0.0085, 0.042, 4, K.stone, (i - (n - 1) / 2) * ((L - 0.06) / n), 0.029, 0, { r: [0, Math.PI / 4, 0], noCast: true }));
  for (const sx of [-1, 1]) {
    const x = sx * (L / 2 - 0.006);
    g.add(box(0.04, 0.062, 0.04, K.stone, x, 0.031, 0), box(0.048, 0.008, 0.048, K.stoneShade, x, 0.066, 0));
    g.add(P(turned([[0, 0], [0.012, 0], [0.006, 0.008], [0.015, 0.022], [0.018, 0.034], [0.013, 0.037], [0, 0.034]], 7), K.marble, x, 0.07, 0));
    for (let i = 0; i < 4; i++) g.add(ball(0.009, i === 3 ? K.leaf : i % 2 && sx > 0 ? K.paper : bloom, x + Math.sin(i * 2.1) * 0.009, 0.112 + (i === 3 ? -0.004 : (i % 2) * 0.007), Math.cos(i * 2.1) * 0.009, FLAT, 5, 3));
  }
  let cat = null;
  let bird = null;
  if (odd) {
    g.add(...put(folk(K.violet, { head: SKIN[0], hat: K.cream, arms: [[1, -0.006, 0.0, 0.03], [-1, 0.006, 0.0, 0.03]] }), -L * 0.12, 0, -0.045, 0, 1, 0.12));
    g.add(box(0.03, 0.004, 0.022, K.red, -L * 0.12, 0.074, -0.004, { r: [0.3, 0, 0], noCast: true }));
    bird = fuse('heartBalustrade|pigeon', () => birdParts(0.9));
    bird.position.set(L / 2 - 0.006, 0.122, 0);
    bird.rotation.order = 'YXZ';
    g.add(bird);
  } else {
    cat = fuse('heartBalustrade|cat', () => [
      P(G.sph(1, 6, 4), K.night, 0, 0.02, 0, { s: [0.026, 0.012, 0.011] }), ball(0.011, K.night, 0.026, 0.028, 0, null, 6, 4),
      box(0.005, 0.008, 0.004, K.night, 0.026, 0.04, 0.006, FLAT), box(0.005, 0.008, 0.004, K.night, 0.026, 0.04, -0.006, FLAT),
      stick(K.night, [-0.024, 0.022, 0], [-0.034, 0.052, 0], 0.005, FLAT),
      ...[-0.016, 0.016].flatMap((x) => [box(0.005, 0.014, 0.004, K.night, x, 0.007, 0.005, FLAT), box(0.005, 0.014, 0.004, K.night, x, 0.007, -0.005, FLAT)]),
      ball(0.003, K.yellow, 0.036, 0.03, 0.004, FLAT, 4, 2), ball(0.003, K.yellow, 0.036, 0.03, -0.004, FLAT, 4, 2),
    ]);
    cat.position.y = 0.06;
    g.add(cat);
  }
  const run = L - 0.16;
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    if (bird) bird.rotation.y = Math.sin(t * 0.8) * 1.3;
    if (!cat) return;
    const leg = run / 0.035;
    const round = (leg + 2.5) * 2;
    const c = ((t % round) + round) % round;
    const back = c >= leg + 2.5;
    const u = back ? c - leg - 2.5 : c;
    const x = (Math.min(1, u / leg) - 0.5) * run;
    cat.position.x = back ? -x : x;
    // At the end it sits a while and looks about before it turns.
    cat.rotation.y = (back ? Math.PI : 0) + smooth((u - leg - 1.6) / 0.9) * Math.PI;
    cat.position.y = 0.06 + (u < leg ? Math.abs(Math.sin(u * 8)) * 0.002 : 0);
  };
  return still(g);
}

/**
 * A little flock of flying pigeons, heading +x, for the bell-ringer: each bird a fat grey body with
 * a darker head and a fanned tail, wings that taper to dark tips and a pale bar across them. Two
 * poses, wings up and wings down, fused once each; `flap(t)` shows one or the other. Lighter and
 * finer than the shared `flight`, which read as grey slabs against the slate of the roofs.
 */
function pigeonFlock(n = 3, spread = 0.06, size = 1.3) {
  const SPOTS = [[0, 0, 0], [-0.62, 0.3, 0.7], [-0.75, -0.25, -0.65], [0.5, 0.4, -0.9], [-0.2, -0.5, 1]];
  const k = size;
  const wing = (side, lift) => {
    const out = [];
    const ca = Math.cos(lift);
    const sa = Math.sin(lift);
    // inner and outer halves of the wing, the outer one bent a little further
    const inner = [0.012 * k, 0.026 * k];
    const tip = [0.036 * k, 0.036 * k + 0.012 * k * Math.sin(lift * 1.4)];
    out.push(box(0.03 * k, 0.003 * k, 0.026 * k, '#b4bccd', 0, inner[1] * sa * 0.5, side * (inner[0] + 0.013 * k * ca), { r: [-side * lift, 0, 0], noCast: true }));
    out.push(box(0.022 * k, 0.003 * k, 0.026 * k, '#9aa3bb', -0.004 * k, tip[1] * sa * 0.9, side * (tip[0] * ca + 0.012 * k), { r: [-side * lift * 1.25, 0, 0], noCast: true }));
    out.push(box(0.012 * k, 0.0034 * k, 0.012 * k, '#5f6a8a', -0.01 * k, tip[1] * sa * 1.15, side * (tip[0] * ca + 0.03 * k), { r: [-side * lift * 1.4, 0.3 * side, 0], noCast: true }));
    out.push(box(0.004 * k, 0.0036 * k, 0.024 * k, '#e9edf5', 0.004 * k, inner[1] * sa * 0.55, side * (inner[0] + 0.016 * k * ca), { r: [-side * lift, 0, 0], noCast: true }));
    return out;
  };
  const make = (lift) => () => SPOTS.slice(0, n).flatMap(([sx, sy, sz]) => put([
    P(G.sph(1, 7, 5), '#c3c9d8', 0, 0, 0, { s: [0.026 * k, 0.014 * k, 0.015 * k] }),
    ball(0.0105 * k, '#6f7a99', 0.024 * k, 0.006 * k, 0, FLAT, 6, 4),
    box(0.008 * k, 0.003 * k, 0.004 * k, '#e9a15a', 0.035 * k, 0.004 * k, 0, FLAT),
    P(G.cone(0.012 * k, 0.026 * k, 4), '#8c95ad', -0.03 * k, 0.002 * k, 0, { r: [0, 0, RIGHT], s: [1, 1, 0.35], noCast: true }),
    ...wing(1, lift), ...wing(-1, lift),
  ], sx * spread, sy * spread * 0.5, sz * spread));
  const f = group();
  const up = fuse(`heartPigeons|${n}|${spread}|${size}|up`, make(0.8));
  const down = fuse(`heartPigeons|${n}|${spread}|${size}|down`, make(-0.45));
  f.add(up, down);
  f.rotation.order = 'YXZ';
  f.userData.flap = (t) => {
    const a = Math.floor(t * 9) % 2 === 0;
    up.visible = a;
    down.visible = !a;
  };
  f.userData.flap(0);
  return ghost(live(f));
}

// ================================================================ Notre-Dame: the bell-ringer, mended

/**
 * `bellRinger` of finalesCentre.js, copied here (this file is loaded after it and wins) because
 * its pigeons were placed for the old cathedral: on the rebuilt one their wheel went through the
 * west towers and round the foot of the spire, among the copper figures. Everything else is as it
 * was. Now the two little flocks lift straight off the ridge of the nave, wheel round the spire
 * at a distance (centre a little east of it, never nearer its axis than 0.24, never further west
 * than the towers' inner faces less a wing, never further south than the ringer's rope), always
 * above the gables, and come down onto the ridge where they rose from.
 */
export function bellRinger() {
  const g = group();
  const X = -0.48;
  const wood = '#8a5a3c';
  g.add(box(0.04, 0.035, 0.22, wood, X, 0.905, 0));
  for (const sz of [-1, 1]) g.add(box(0.022, 0.2, 0.022, wood, X, 1.02, sz * 0.075));
  g.add(box(0.03, 0.026, 0.19, wood, X, 1.13, 0));
  const bell = live(group(X, 1.115, 0));
  bell.add(cyl(0.022, 0.052, 0.075, 8, gold(), 0, -0.05, 0));
  bell.add(P(G.sph(0.014, 6, 4), '#7d4a12', 0, -0.098, 0, FLAT));
  g.add(bell);
  const OUT = 0.37;
  const LONG = 0.36;
  g.add(box(0.03, 0.03, 0.46, wood, X, 1.0, OUT - 0.2));
  const rope = live(group(X, 0.988, OUT));
  rope.add(box(0.008, LONG, 0.008, '#f1e3c2', 0, -LONG / 2, 0, FLAT));
  const ringer = fuse('ringer', () => [
    ...personParts('#3f8f5a', { head: SKIN[1], hat: '#7a4a2a' }),
    box(0.012, 0.06, 0.012, '#3f8f5a', -0.024, 0.13, 0, FLAT),
    box(0.012, 0.06, 0.012, '#3f8f5a', 0.024, 0.13, 0, FLAT),
  ]);
  ringer.scale.setScalar(1.25);
  ringer.position.y = -LONG - 0.19;
  rope.add(ringer);
  ghost(rope);
  g.add(rope);
  const rings = [0, 1, 2].map(() => {
    const ring = ghost(live(P(G.tor(0.1, 0.008, 4, 20), glow('#ffe27a', '#ffb300', 0.9), X, 1.05, 0, { r: [RIGHT, 0, 0], noCast: true })));
    ring.receiveShadow = false;
    ring.visible = false;
    g.add(ring);
    return ring;
  });
  // The pigeons sit on the ridge of the nave (top 0.51), three west of the spire, three east,
  // clear of the copper figures at x 0.03 and 0.17.
  const HOME = [[-0.25, 0], [0.3, 0]];
  const roost = perched('nave2', [-0.31, -0.25, -0.19, 0.25, 0.3, 0.345].map((x, i) => [x, 0.505, i % 2 ? 0.006 : -0.006]));
  g.add(roost);
  const flocks = [0, 1].map(() => {
    const f = pigeonFlock(3, 0.06, 1.15);
    f.visible = false;
    g.add(f);
    return f;
  });
  span(g, [[-0.6, 1.3, -0.5], [0.6, 1.3, 0.5]]);
  const CX = 0.12;
  const CZ = -0.05;
  const LIFT = 0.1;
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.5, 20);
    const ringing = c >= 0 && c < 7.6;
    const amp = ringing ? smooth(c / 0.8) * (1 - smooth((c - 5.8) / 1.8)) : 0;
    const swing = ringing ? Math.sin(c * 4.2) * (0.06 + amp * 0.85) : Math.sin(env.t * 1.1 + ph) * 0.06;
    rope.rotation.z = swing;
    bell.rotation.z = -swing * 0.75;
    rings.forEach((ring, k) => {
      const u = (c * 0.95 + k / 3) % 1;
      ring.visible = amp > 0.35 && u < 0.85;
      if (!ring.visible) return;
      ring.scale.setScalar(0.3 + u * 2.8);
      ring.position.y = 1.06 + u * 0.12;
    });
    const away = c >= 0.4 && c < 7.6;
    roost.visible = !away;
    flocks.forEach((f, k) => {
      f.visible = away;
      if (!away) return;
      const u = (c - 0.4) / 7.2;
      const rise = Math.sin(u * Math.PI);
      // West flock starts on the west of the wheel, east flock on the east, and both go round.
      const a = (k ? RIGHT : -RIGHT) + u * TAU * 2;
      const r = 0.27 + 0.06 * Math.min(1, rise * 1.6);
      const ox = CX + Math.sin(a) * r;
      const oy = 0.68 + rise * (0.42 + k * 0.14);
      const oz = CZ + Math.cos(a) * r * 0.75;
      // Up off the ridge first, then out onto the wheel; the same the other way at the end.
      const [hx, hz] = HOME[k];
      const out = smooth(Math.min(u, 1 - u) / 0.09);
      const up = smooth(Math.min(u, 1 - u) / 0.035);
      f.position.set(hx + (ox - hx) * out, 0.6 + LIFT * up + (oy - 0.6 - LIFT) * out, hz + (oz - hz) * out);
      f.rotation.set(0.3 * out, a, 0);
      f.userData.flap(env.t + k * 0.06);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ the Concorde, the corners and the near side

/**
 * One of the eight pavilions round the edge of the square, each carrying a great seated woman who
 * stands for a city of France: a stepped plinth, a sentry-box of stone with a round-headed niche
 * and pilasters, a cornice and a little balustrade, and on top the city herself, crowned with
 * towers. The seed picks the city: 0 the port (an anchor at her knee and a pigeon on her crown,
 * looking about), 1 the river town (an oar on her shoulder, a boy sitting on the plinth swinging
 * his legs), 2 the town of the harvest (a sheaf in her arm, a cat on the step flicking its tail
 * and a lady reading her guide up at her), 3 the city of silk (a lion at her feet, two lovers on
 * the step and a heart going up now and then).
 */
export function heartCityPavilion({ seed = 0 } = {}) {
  const g = group();
  const s = (((seed | 0) % 4) + 4) % 4;
  const tone = ['#f4ead4', '#efe0c0', '#f7eedc', '#ecdcb8'][s];
  const shade = K.stoneShade;
  // plinth in two steps, the box, its niche and pilasters
  g.add(box(0.17, 0.014, 0.17, shade, 0, 0.007, 0), box(0.15, 0.014, 0.15, tone, 0, 0.021, 0));
  g.add(box(0.12, 0.1, 0.12, tone, 0, 0.078, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.016, 0.1, 0.016, K.marble, x * 0.058, 0.078, z * 0.058));
  g.add(box(0.044, 0.05, 0.006, K.night, 0, 0.056, 0.0605, FLAT), cyl(0.022, 0.022, 0.006, 6, K.night, 0, 0.081, 0.0605, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.05, 0.006, 0.01, shade, 0, 0.03, 0.062, FLAT));
  g.add(box(0.136, 0.014, 0.136, shade, 0, 0.135, 0));
  // the balustrade: posts round the top, a rail on them
  for (const [x, z] of [[-0.055, -0.055], [0.055, -0.055], [-0.055, 0.055], [0.055, 0.055], [0, -0.056], [0, 0.056], [-0.056, 0], [0.056, 0]]) {
    g.add(box(0.008, 0.016, 0.008, K.marble, x, 0.152, z, FLAT));
  }
  for (const [w, d, x, z] of [[0.12, 0.008, 0, -0.056], [0.12, 0.008, 0, 0.056], [0.008, 0.12, -0.056, 0], [0.008, 0.12, 0.056, 0]]) g.add(box(w, 0.005, d, tone, x, 0.162, z, FLAT));
  // the city, seated, facing +z: her seat, a robe turned on the lathe (wide at the hem, close at
  // the waist, the shoulders), the lap and the folds falling over her knees, the head and a crown
  // of towers; one arm along the body to the lap, the other on whatever she holds
  const Y = 0.144;
  const robe = K.marble;
  const BZ = -0.014;
  g.add(box(0.074, 0.028, 0.052, tone, 0, Y + 0.014, BZ));
  g.add(P(turned([[0, 0], [0.034, 0], [0.032, 0.018], [0.024, 0.04], [0.019, 0.055], [0.024, 0.066], [0.021, 0.074], [0.008, 0.08], [0, 0.08]], 6), robe, 0, Y + 0.026, BZ));
  g.add(box(0.05, 0.016, 0.046, robe, 0, Y + 0.036, 0.012));
  g.add(P(turned([[0, 0], [0.03, 0], [0.026, 0.03], [0, 0.034]], 5, Math.PI, -RIGHT), robe, 0, Y + 0.002, 0.034, { s: [1, 1, 0.5] }));
  g.add(ball(0.016, robe, 0, Y + 0.12, BZ, null, 6, 4));
  g.add(P(turned([[0, 0], [0.015, 0], [0.016, 0.012], [0, 0.012]], 6), shade, 0, Y + 0.128, BZ));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    g.add(box(0.006, 0.008, 0.006, shade, mm(Math.sin(a) * 0.013), Y + 0.143, mm(BZ + Math.cos(a) * 0.013), FLAT));
  }
  g.add(P(bar([[-0.022, Y + 0.095, BZ], [-0.031, Y + 0.068, BZ + 0.008], [-0.022, Y + 0.05, 0.026]], 0.0055, { sides: 3, seg: 4 }), robe, 0, 0, 0, FLAT));
  g.add(P(bar([[0.022, Y + 0.095, BZ], [0.034, Y + 0.072, BZ + 0.01], [0.04, Y + 0.066, 0.022]], 0.0055, { sides: 3, seg: 4 }), robe, 0, 0, 0, FLAT));
  let moving = null;
  if (s === 0) {
    // the anchor at her right knee, the pigeon on her crown
    g.add(stick(K.bronzeDark, [0.05, Y + 0.002, 0.03], [0.05, Y + 0.07, 0.03], 0.006, FLAT), box(0.026, 0.005, 0.005, K.bronzeDark, 0.05, Y + 0.062, 0.03, FLAT));
    g.add(P(bar([[0.034, Y + 0.016, 0.03], [0.05, Y + 0.002, 0.03], [0.066, Y + 0.016, 0.03]], 0.004, { sides: 4, seg: 4 }), K.bronzeDark, 0, 0, 0, FLAT));
    moving = fuse('heartCityPavilion|pigeon', () => birdParts(0.9));
    moving.position.set(0, Y + 0.138, BZ);
  } else if (s === 1) {
    // the oar on her shoulder, the boy on the plinth with an ice cream
    g.add(stick(K.woodDark, [-0.03, Y + 0.002, 0.03], [0.03, Y + 0.13, -0.05], 0.006, FLAT), box(0.016, 0.004, 0.04, K.woodDark, -0.032, Y + 0.004, 0.044, { r: [0, 0.4, 0], noCast: true }));
    g.add(...put(folk(K.red, { head: SKIN[2], sit: true, legs: K.navy, drop: 0, arms: [[1, 0.004, -0.02, 0.01], [-1, -0.004, 0.03, 0.01]] }), 0.04, 0.028, 0.094, 0, 0.7));
    g.add(P(G.cone(0.007, 0.018, 5), K.wood, 0.024, 0.074, 0.11, { r: [Math.PI, 0, 0], noCast: true }), ball(0.008, K.pink, 0.024, 0.086, 0.11, FLAT, 5, 3));
    moving = fuse('heartCityPavilion|legs', () => [box(0.008, 0.026, 0.008, K.navy, -0.006, -0.013, 0, FLAT), box(0.008, 0.026, 0.008, K.navy, 0.006, -0.013, 0, FLAT)]);
    moving.position.set(0.04, 0.034, 0.12);
  } else if (s === 2) {
    // the sheaf in her arm, a sickle at her feet; the cat on the step, the lady with the guide
    for (let i = 0; i < 5; i++) g.add(stick('#e8b04a', [-0.03, Y + 0.03, 0.01], [mm(-0.042 + i * 0.006), Y + 0.105, (i % 2) * 0.008], 0.004, FLAT));
    g.add(ball(0.012, '#ffcb47', -0.03, Y + 0.105, 0.004, FLAT, 5, 3), P(G.tor(0.014, 0.002, 3, 8, Math.PI), K.silverDark, 0.03, Y + 0.004, 0.04, { r: [RIGHT, 0, 0], noCast: true }));
    g.add(P(G.sph(1, 6, 4), '#f29a3c', -0.05, 0.036, 0.07, { s: [0.022, 0.01, 0.014] }), ball(0.009, '#f29a3c', -0.07, 0.04, 0.072, null, 5, 3));
    g.add(box(0.004, 0.007, 0.004, '#f29a3c', -0.074, 0.05, 0.072, FLAT), box(0.004, 0.007, 0.004, '#f29a3c', -0.066, 0.05, 0.072, FLAT));
    g.add(...put(folk(K.teal, { head: SKIN[0], hat: K.yellow, arms: [[1, 0.004, 0.012, 0.034], [-1, -0.004, 0.012, 0.034]] }), 0.06, 0, 0.16, Math.PI));
    g.add(box(0.034, 0.024, 0.003, K.paper, 0.06, 0.098, 0.122, { r: [-0.5, 0, 0], noCast: true }));
    moving = fuse('heartCityPavilion|tail', () => [stick('#f29a3c', [0, 0, 0], [0.018, 0.008, 0.012], 0.005, FLAT)]);
    moving.position.set(-0.03, 0.034, 0.07);
  } else {
    // the lion at her feet; the lovers on the step, his arm round her, a heart now and then
    g.add(P(G.sph(1, 6, 4), '#e2ad45', 0.036, Y + 0.016, 0.03, { s: [0.024, 0.014, 0.014], r: [0, 0.6, 0] }), ball(0.012, '#c98a2a', 0.052, Y + 0.026, 0.046, null, 6, 4));
    g.add(...put(folk(K.pink, { head: SKIN[1], sit: true, legs: K.navy, drop: 0.012 }), -0.024, 0.028, 0.06, 0, 0.75));
    g.add(...put(folk(K.navy, { head: SKIN[0], hat: K.night, sit: true, drop: 0.012, arms: [[-1, -0.03, 0.006, 0]] }), 0.022, 0.028, 0.06, 0, 0.75));
    moving = ghost(live(new THREE.Mesh(heartGeo(), mat(K.red))));
    moving.castShadow = false;
  }
  g.add(moving);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + s * 1.7;
    if (s === 0) moving.rotation.y = Math.round(Math.sin(t * 0.7) * 2) * 0.7;
    else if (s === 1) moving.rotation.x = Math.sin(t * 3.4) * 0.5;
    else if (s === 2) moving.rotation.y = Math.sin(t * 1.3) * 0.6;
    else {
      const u = (((t % 5) + 5) % 5) / 1.6;
      moving.visible = u < 1;
      moving.position.set(0, 0.13 + u * 0.08, 0.06);
      moving.scale.setScalar(0.024 * Math.sin(Math.min(1, u) * Math.PI) + 0.001);
    }
  };
  return still(g);
}

/**
 * The near side of the square on the fourteenth of July: people come to see the jets go over,
 * standing along X over `w`, all different and all looking up. A father with his daughter on his
 * shoulders, she with a little flag that she waves; a woman shading her eyes under a straw hat; a
 * grandmother on a folding stool with her flask; a boy flying a toy jet over his head; a man
 * photographing the sky; a dog sitting up because everybody else is.
 */
export function heartFeteCrowd({ w = 0.46 } = {}) {
  const g = group();
  const X = (k) => mm((k - 0.5) * w);
  // the father, and the girl on his shoulders with her flag
  g.add(...put(folk(K.blue, { head: SKIN[1], arms: [[1, 0.0, 0.03, 0.02], [-1, 0.0, 0.03, 0.02]] }), X(0), 0, 0));
  const girl = fuse('heartFeteCrowd|girl', () => [
    ...put(folk(K.yellow, { head: SKIN[1], sit: true, legs: K.yellow, drop: 0, arms: [[1, 0.012, 0.05, 0.004]] }), 0, 0, -0.026, 0, 0.62),
    box(0.008, 0.03, 0.01, K.pink, -0.018, -0.006, 0.012, FLAT), box(0.008, 0.03, 0.01, K.pink, 0.018, -0.006, 0.012, FLAT),
  ]);
  girl.position.set(X(0), 0.142, 0);
  g.add(girl);
  const flag = fuse('heartFeteCrowd|flag', () => [
    stick(K.woodDark, [0, 0, 0], [0, 0.07, 0], 0.003, FLAT),
    box(0.012, 0.022, 0.002, K.blue, 0.006, 0.058, 0, FLAT), box(0.012, 0.022, 0.002, K.paper, 0.018, 0.058, 0, FLAT), box(0.012, 0.022, 0.002, K.red, 0.03, 0.058, 0, FLAT),
  ]);
  flag.position.set(X(0) + 0.034, 0.225, -0.024);
  g.add(flag);
  // the woman under the sun hat, a hand at her brow
  g.add(...put(folk(K.pink, { head: SKIN[0], arms: [[1, -0.012, 0.05, 0.03]] }), X(0.2), 0, 0.01));
  g.add(cyl(0.05, 0.05, 0.004, 8, '#f6e3b4', X(0.2), 0.152, 0.01, FLAT), cyl(0.024, 0.03, 0.022, 6, '#f6e3b4', X(0.2), 0.164, 0.01));
  // the grandmother on her stool, her flask on the ground
  for (const sx of [-1, 1]) g.add(stick(K.silverDark, [X(0.4) + sx * 0.018, 0, 0.018], [X(0.4) - sx * 0.018, 0.04, -0.018], 0.004, FLAT));
  g.add(box(0.04, 0.005, 0.036, K.red, X(0.4), 0.042, 0, FLAT));
  g.add(...put(folk(K.violet, { head: SKIN[0], hat: K.paper, sit: true, legs: K.violet, drop: 0.03, arms: [[1, 0.0, 0.012, 0.03]] }), X(0.4), 0.045, 0, 0.2));
  g.add(box(0.014, 0.036, 0.014, K.teal, X(0.4) + 0.04, 0.018, 0.03));
  // the boy and his toy jet, swooping over his head
  g.add(...put(folk(K.orange, { head: SKIN[2], arms: [[1, 0.004, 0.06, 0.0]] }), X(0.6), 0, 0.02, 0, 0.75));
  const jet = fuse('heartFeteCrowd|jet', () => [
    box(0.04, 0.008, 0.008, K.paper, 0, 0, 0), box(0.006, 0.006, 0.006, K.red, 0.022, 0, 0, FLAT),
    box(0.012, 0.002, 0.036, K.blue, -0.002, 0, 0, FLAT), box(0.008, 0.012, 0.002, K.red, -0.014, 0.006, 0, FLAT),
  ]);
  g.add(jet);
  // the man photographing the sky, camera up, leaning back
  g.add(...put([
    ...folk(K.green, { head: SKIN[1], hat: K.night, arms: [[1, -0.012, 0.04, 0.02], [-1, 0.012, 0.04, 0.02]] }),
    box(0.026, 0.018, 0.022, K.night, 0, 0.14, 0.024),
  ], X(0.8), 0, 0, 0, 1, -0.22));
  // the dog, sitting up and looking where everybody looks
  const dog = fuse('heartFeteCrowd|dog', () => [
    P(G.sph(1, 5, 4), K.paper, 0, 0.024, 0, { s: [0.015, 0.024, 0.017] }), ball(0.013, K.paper, 0, 0.054, 0.006, null, 5, 4),
    box(0.008, 0.012, 0.012, K.night, 0, 0.064, 0.012, { r: [0.6, 0, 0], noCast: true }), box(0.006, 0.014, 0.006, K.woodDark, 0.01, 0.064, 0, FLAT), box(0.006, 0.014, 0.006, K.woodDark, -0.01, 0.064, 0, FLAT),
    box(0.024, 0.004, 0.004, K.red, 0, 0.042, 0.008, FLAT),
  ]);
  dog.position.set(X(1), 0, 0.03);
  g.add(dog);
  const tail = fuse('heartFeteCrowd|tail', () => [stick(K.paper, [0, 0, 0], [0, 0.012, -0.022], 0.005, FLAT)]);
  tail.position.set(X(1), 0.006, 0.016);
  g.add(tail);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    flag.rotation.z = -0.15 + Math.sin(t * 5) * 0.3;
    const a = t * 1.6;
    jet.position.set(X(0.6) + Math.sin(a) * 0.035, 0.16 + Math.sin(a * 2) * 0.012, 0.02 + Math.cos(a) * 0.02);
    jet.rotation.set(0, a + Math.PI, Math.sin(a) * 0.4);
    tail.rotation.z = Math.sin(t * 9) * 0.6;
  };
  return still(g);
}
