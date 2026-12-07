// The small things of the four squares of Paris (prefix place). See docs/paris-faces.md.
//
// Every export is a prop builder. Each belongs to one of the four squares that rise between the
// levels of the flat city (the Opéra, the République, the Invalides, the Place d'Italie) and to no
// other place; each has something going on, and whatever moves is a plain function of env.t (the
// squares keep no finishing clock of their own), marked live or fused; the rest merges into its tile.
// Most figures are drawn at the size of the game's peg person (0.16 tall) and set down smaller
// on the squares (s 0.55 to 0.7), where the landmarks are pushed less far past true size.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, turned, bar, polySlab, frustum, ridgeRoof, squareDome, pierced } from '../../kit.js';
import { fuse, live, ghost, personParts, SKIN, smooth, hump, clamp01, STILL, span } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(r, w, h), c, x, y, z, o);
const egg = (sx, sy, sz, c, x = 0, y = 0, z = 0, r = [0, 0, 0], w = 7, h = 5) => P(G.sph(1, w, h), c, x, y, z, { s: [sx, sy, sz], r });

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

const K = {
  stone: '#efe0c0', stoneShade: '#dcc9a2', stoneDark: '#c4ae86', bronze: '#3c7a66', bronzeDark: '#285446', bronzeLight: '#5c9c84',
  iron: '#4b3f52', night: '#2f2430', ink: '#1d1a26', cream: '#fff6e4', paper: '#fffaf0', wood: '#c9925e', woodDark: '#96603a',
  red: '#e4483c', ruby: '#c8283a', rubyDark: '#951b2c', blue: '#3a6fd4', navy: '#27376b', yellow: '#ffcb47', pink: '#ff8fb0',
  orange: '#ff9a3c', violet: '#9b7be0', teal: '#2fb8a8', green: '#2f8f66', emerald: '#1f8a5e', leaf: '#3fb85a', leafDark: '#25864a',
  grey: '#8a8fa6', silver: '#cfd6e2', silverDark: '#9aa5b8', pigeon: '#8d93a8', pigeonDark: '#5f6a8a',
  horse: '#f4efe6', horseShade: '#d9d2c6', bay: '#8a5636', bayDark: '#5e3622', tyre: '#2a2530', white: '#fffaf0',
};
const BRIGHT = [K.red, K.blue, K.yellow, K.pink, K.teal, K.orange, K.violet];
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lamp = () => glow('#fff0b8', '#ffc24a', 0.8);
const water = () => mat('#8fdcf2', { emissive: '#63c2e6', emissiveIntensity: 0.3 });
const glass = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.2 });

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
 * place from the shoulder. `sit` seats them (the seat under the origin, legs to +z).
 */
function folk(body, { head = SKIN[0], hat = null, arms = [], sit = false, legs = body, drop = 0.03, hands = null } = {}) {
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
    const hand = [sh[0] + dx, sh[1] + dy, sh[2] + dz];
    parts.push(stick(body, sh, hand, 0.011, FLAT));
    if (hands) parts.push(ball(0.007, hands, hand[0], hand[1], hand[2], FLAT, 5, 3));
  }
  return parts;
}

/** A lady in a long gown facing +z: a bell of a skirt, a fitted bodice, gloves to the elbow, hair up. */
function lady(gown, { head = SKIN[0], hair = '#5a3424', arms = [[1, 0.01, -0.04, 0.012], [-1, -0.01, -0.04, 0.012]], gloves = K.white, stole = null, train = 0 } = {}) {
  const parts = [
    P(turned([[0, 0], [0.038, 0], [0.034, 0.012], [0.024, 0.05], [0.016, 0.08], [0.014, 0.088], [0, 0.088]], 9), gown),
    cyl(0.013, 0.016, 0.03, 7, gown, 0, 0.1, 0),
    ball(0.028, head, 0, 0.132, 0, null, 7, 5),
    ball(0.017, hair, 0, 0.152, -0.012, FLAT, 6, 4),
    box(0.036, 0.012, 0.02, hair, 0, 0.146, -0.006, FLAT),
  ];
  if (stole) parts.push(P(G.tor(0.018, 0.007, 4, 8), stole, 0, 0.11, 0, { r: [RIGHT, 0, 0], noCast: true }));
  if (train) parts.push(P(polySlab([[-0.03, 0], [0.03, 0], [0.02, train], [-0.02, train]], 0, 0.004), gown, 0, 0.001, -0.02, FLAT));
  for (const [side, dx, dy, dz] of arms) {
    const sh = [side * 0.017, 0.11, 0];
    const el = [sh[0] + dx * 0.5, sh[1] + dy * 0.5, sh[2] + dz * 0.5];
    const hand = [sh[0] + dx, sh[1] + dy, sh[2] + dz];
    parts.push(stick(head, sh, el, 0.008, FLAT), stick(gloves, el, hand, 0.008, FLAT));
  }
  return parts;
}

/** A gentleman facing +z: dark legs, a coat, a white shirt front, and a hat (`top`, `cap`, `kepi` or none). */
function gent(coat, { head = SKIN[0], hat = 'top', hatColor = K.ink, legs = K.ink, arms = [[1, 0.004, -0.044, 0.008], [-1, -0.004, -0.044, 0.008]], shirt = K.white, tails = false } = {}) {
  const parts = [
    box(0.014, 0.05, 0.016, legs, -0.009, 0.025, 0), box(0.014, 0.05, 0.016, legs, 0.009, 0.025, 0),
    cyl(0.018, 0.022, 0.06, 7, coat, 0, 0.08, 0),
    box(0.014, 0.034, 0.004, shirt, 0, 0.092, 0.019, FLAT),
    ball(0.028, head, 0, 0.13, 0, null, 7, 5),
  ];
  if (tails) parts.push(box(0.03, 0.04, 0.006, coat, 0, 0.05, -0.02, { r: [-0.25, 0, 0], noCast: true }));
  if (hat === 'top') parts.push(cyl(0.034, 0.034, 0.004, 9, hatColor, 0, 0.151, 0, FLAT), cyl(0.02, 0.019, 0.04, 9, hatColor, 0, 0.172, 0, FLAT));
  else if (hat === 'cap') parts.push(cyl(0.029, 0.029, 0.012, 8, hatColor, 0, 0.152, 0, FLAT), box(0.03, 0.003, 0.018, K.ink, 0, 0.147, 0.026, FLAT));
  else if (hat === 'kepi') parts.push(cyl(0.022, 0.026, 0.03, 8, hatColor, 0, 0.16, 0, FLAT), box(0.028, 0.003, 0.016, K.ink, 0, 0.148, 0.026, FLAT));
  for (const [side, dx, dy, dz] of arms) {
    const sh = [side * 0.02, 0.104, 0];
    parts.push(stick(coat, sh, [sh[0] + dx, sh[1] + dy, sh[2] + dz], 0.01, FLAT), ball(0.007, head, sh[0] + dx, sh[1] + dy, sh[2] + dz, FLAT, 5, 3));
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

/** A spoked wheel standing in the XY plane (axle along Z), its foot on y = 0. */
function wheel(r, c, hub, x, z, { spokes = 4, tube = 0.006, tyre = null } = {}) {
  const parts = [P(G.tor(r, tube, 4, 12), tyre || c, x, r, z, FLAT), cyl(tube * 1.6, tube * 1.6, 0.012, 6, hub, x, r, z, { r: [RIGHT, 0, 0], noCast: true })];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI;
    parts.push(box(mm(r * 2), 0.003, 0.003, c, x, r, z, { r: [0, 0, a], noCast: true }));
  }
  return parts;
}

const still = (g) => {
  g.userData.tick(STILL, 0);
  return g;
};

const GOWNS = [K.ruby, K.emerald, '#f4ead2', K.navy, '#e8b23a', '#a65fc9', K.pink, '#2fa6b8'];

// ================================================================ the Opéra

/**
 * The gala night at the foot of the grand stair: a red carpet that runs from the kerb up the
 * three steps, gilt posts with velvet ropes down both sides, and on it a couple who walk up from
 * their carriage, stop on the top step and turn for the cameras. A diva in emerald poses with
 * her train spread out; behind the ropes three photographers whose flashes go off in turn, a fan
 * holding out an autograph book, a child on her father's shoulders. The foot of the stair is at
 * the origin, the carpet runs to +z; drawn at peg size (set it down at s 0.6).
 */
export function placeGala() {
  const g = group();
  const RUN = 0.66;
  const W = 0.15;
  // The carpet: up the stair (the three treads and their risers, at the opera's own step heights
  // over 0.6) and along the ground, with a gilt edge either side.
  const treads = [[0, 0.0267, 0.0667], [0.0667, 0.0467, 0.0417], [0.1083, 0.0667, 0.05]];
  for (const [z0, y, d] of treads) {
    g.add(box(W, 0.004, d, K.ruby, 0, y + 0.002, -(z0 + d / 2)));
    g.add(box(W, y, 0.004, K.rubyDark, 0, y / 2, -z0 + 0.002, FLAT));
  }
  g.add(box(W, 0.02, RUN, K.ruby, 0, 0.01, RUN / 2));
  for (const sx of [-1, 1]) g.add(box(0.008, 0.021, RUN, gold(), sx * (W / 2 + 0.002), 0.0105, RUN / 2, FLAT));
  g.add(box(W + 0.012, 0.022, 0.012, gold(), 0, 0.011, RUN, FLAT));
  // The posts and the ropes.
  const zs = [0.05, 0.2, 0.35, 0.5, 0.63];
  for (const sx of [-1, 1]) {
    const x = sx * 0.112;
    zs.forEach((z, i) => {
      g.add(cyl(0.012, 0.016, 0.006, 6, gold(), x, 0.003, z), cyl(0.004, 0.004, 0.07, 4, gold(), x, 0.04, z, FLAT), ball(0.009, gold(), x, 0.078, z, FLAT, 5, 3));
      if (i) g.add(P(bar([[x, 0.07, zs[i - 1]], [x, 0.05, (z + zs[i - 1]) / 2], [x, 0.07, z]], 0.0045, { sides: 4, seg: 6 }), K.ruby, 0, 0, 0, FLAT));
    });
  }
  // The diva by the right-hand rope (the couple pass her on the left), her train spread behind her.
  g.add(...put(lady(K.emerald, { head: SKIN[1], hair: '#1d1a26', train: 0.11, stole: K.white, arms: [[1, 0.016, -0.03, 0.0], [-1, -0.03, 0.03, 0.01]] }), 0.062, 0.0225, 0.2, -0.2));
  g.add(ball(0.006, gold(), 0.04, 0.168, 0.195, FLAT));
  // The photographers, crouched or standing behind the ropes, and their flashes.
  const flashes = [];
  for (const [x, z, ry, crouch, coat] of [[0.17, 0.22, -RIGHT, 0, K.grey], [0.165, 0.45, -RIGHT - 0.3, 1, '#5b6b8a'], [-0.17, 0.36, RIGHT + 0.2, 0, '#6b5560']]) {
    const sx = Math.sign(x);
    const dip = crouch ? 0.03 : 0;
    g.add(...put(gent(coat, { head: SKIN[crouch], hat: crouch ? 'cap' : null, hatColor: K.navy, shirt: coat, arms: [[1, -0.01, -0.006, 0.04], [-1, 0.01, -0.006, 0.04]] }), x, -dip, z, ry));
    const cx = x - sx * 0.05;
    const cy = 0.098 - dip;
    g.add(box(0.026, 0.022, 0.03, K.ink, cx, cy, z, FLAT), cyl(0.009, 0.009, 0.016, 7, K.silverDark, cx - sx * 0.02, cy, z, { r: [0, 0, RIGHT], noCast: true }));
    g.add(box(0.01, 0.024, 0.01, K.silver, cx, cy + 0.024, z, FLAT));
    const flash = live(ball(0.018, lamp(), cx, cy + 0.044, z, FLAT, 8, 6));
    g.add(flash);
    flashes.push(flash);
  }
  // A fan with an autograph book held out over the rope, and a child on her father's shoulders.
  g.add(...put(folk(K.yellow, { head: SKIN[2], hat: K.red, arms: [[-1, -0.05, 0.03, 0.0]] }), -0.165, 0, 0.12, RIGHT));
  g.add(box(0.02, 0.026, 0.004, K.paper, -0.1, 0.112, 0.12, { r: [0, RIGHT, 0.3], noCast: true }));
  g.add(...put(gent('#3a6fd4', { head: SKIN[0], hat: null, arms: [[1, 0.0, 0.05, 0.0], [-1, 0.0, 0.05, 0.0]] }), -0.17, 0, 0.56, RIGHT));
  const child = fuse('placeGala|child', () => folk(K.pink, { head: SKIN[0], arms: [[1, 0.02, 0.05, 0.0], [-1, -0.02, 0.05, 0.0]] }));
  child.scale.setScalar(0.62);
  child.position.set(-0.17, 0.142, 0.56);
  child.rotation.y = RIGHT;
  g.add(child);
  // The couple from the carriage: she in ruby, he in tails, arm in arm.
  const couple = fuse('placeGala|couple', () => [
    ...put(lady(K.ruby, { head: SKIN[0], hair: '#c8873a', stole: '#f4ead2', arms: [[1, 0.012, -0.028, 0.01], [-1, 0.02, -0.03, 0.012]] }), -0.026, 0, 0),
    ...put(gent(K.ink, { head: SKIN[0], tails: true, arms: [[-1, -0.012, -0.03, 0.01], [1, 0.004, -0.044, 0.008]] }), 0.028, 0, 0),
    ball(0.008, '#ffffff', 0.045, 0.108, 0.016, FLAT),
  ]);
  g.add(couple);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    // 0-7 s up the carpet, 7-9 up the steps, then a turn and a wave for the cameras till 14.
    const c = ((t % 14) + 14) % 14;
    const walk = clamp01(c / 7);
    let z = RUN - 0.06 - walk * (RUN - 0.06);
    let y = 0.02;
    // They stop on the first tread: the house's own guests stand further up.
    if (c > 7) {
      const k = clamp01((c - 7) / 1.2);
      z = -k * 0.025;
      y = 0.02 + smooth(k * 3) * 0.0087;
    }
    const turn = smooth((c - 9.2) / 0.8);
    couple.position.set(-0.04, y + (c < 8.2 ? Math.abs(Math.sin(c * 7)) * 0.004 : 0), z);
    couple.rotation.y = Math.PI + turn * Math.PI;
    flashes.forEach((f, i) => {
      const k = (t * 0.9 + i * 0.37) % 1.3;
      f.visible = k < 0.09;
    });
    child.rotation.z = Math.sin(t * 4.1) * 0.12;
  };
  return still(g);
}

/**
 * What the guests arrive in, nose toward +x. `kind` 'carriage': a black lacquered coach with
 * claret panels and gilt lamps behind a pair of greys in red plumes, the coachman up on his box
 * with the whip, a footman holding the door for a lady in white. 'car': a long motor car of the
 * twenties with a tall gilt radiator, swept wings and white-walled tyres, the chauffeur standing
 * by the open door, cap under his arm. The seed deals the paint and who steps out. Peg size.
 */
export function placeArrival({ kind = 'carriage', seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const live1 = [];
  if (kind === 'car') {
    const paint = pick(Q, [['#7a1f34', K.ink], ['#f1e4c4', '#1f5c45'], ['#27376b', '#cfd6e2'], ['#1f5c45', '#e8d6a8']]);
    const [body, trim] = paint;
    const W2 = 0.052;
    // Wheels with white walls, the spare on the side.
    for (const x of [-0.11, 0.1]) for (const z of [-W2 - 0.008, W2 + 0.008]) {
      g.add(cyl(0.036, 0.036, 0.018, 12, K.tyre, x, 0.036, z, { r: [RIGHT, 0, 0] }));
      g.add(cyl(0.022, 0.022, 0.02, 10, K.white, x, 0.036, z, { r: [RIGHT, 0, 0], noCast: true }), cyl(0.01, 0.01, 0.022, 6, gold(), x, 0.036, z, { r: [RIGHT, 0, 0], noCast: true }));
    }
    // The chassis, the running boards and the swept wings.
    g.add(box(0.3, 0.02, 0.1, K.ink, -0.005, 0.044, 0));
    for (const sz of [-1, 1]) {
      g.add(box(0.12, 0.006, 0.026, trim, -0.005, 0.034, sz * 0.066, FLAT));
      for (const x of [-0.11, 0.1]) g.add(P(G.tor(0.044, 0.009, 4, 8, Math.PI), trim, x, 0.036, sz * 0.06, { s: [1, 1, 2] }));
    }
    // The bonnet with its louvres, the radiator, the mascot, the lamps.
    g.add(box(0.1, 0.05, 0.072, body, 0.08, 0.078, 0));
    g.add(P(squareDome(0.1, 0.072, [[1, 0], [0.8, 0.008], [0, 0.012]]), body, 0.08, 0.103, 0));
    for (let i = 0; i < 4; i++) for (const sz of [-1, 1]) g.add(box(0.014, 0.03, 0.002, K.ink, 0.05 + i * 0.02, 0.078, sz * 0.037, FLAT));
    g.add(box(0.012, 0.064, 0.07, gold(), 0.136, 0.078, 0), box(0.004, 0.05, 0.056, '#a8742c', 0.142, 0.078, 0, FLAT));
    g.add(stick(gold(), [0.138, 0.11, 0], [0.146, 0.126, 0], 0.005, FLAT), box(0.012, 0.004, 0.02, gold(), 0.148, 0.128, 0, { r: [0, 0, 0.3], noCast: true }));
    for (const sz of [-1, 1]) {
      g.add(stick(K.ink, [0.13, 0.05, sz * 0.03], [0.15, 0.07, sz * 0.042], 0.004, FLAT));
      g.add(ball(0.016, lamp(), 0.154, 0.074, sz * 0.044, FLAT, 8, 6), cyl(0.017, 0.017, 0.008, 8, gold(), 0.146, 0.074, sz * 0.044, { r: [0, 0, RIGHT], noCast: true }));
    }
    // The cab: the chauffeur's open front, the closed saloon behind, the trunk.
    g.add(box(0.06, 0.03, 0.09, body, 0.0, 0.07, 0));
    g.add(stick(K.ink, [0.025, 0.085, 0], [0.04, 0.14, 0], 0.004, FLAT));
    g.add(box(0.008, 0.045, 0.074, glass(), 0.036, 0.13, 0, { r: [0, 0, -0.2], noCast: true }));
    g.add(P(G.tor(0.014, 0.003, 3, 10), K.ink, 0.012, 0.11, -0.018, { r: [0, RIGHT, 0.5], noCast: true }));
    g.add(box(0.13, 0.11, 0.094, body, -0.085, 0.11, 0));
    for (const sz of [-1, 1]) {
      g.add(box(0.044, 0.04, 0.002, glass(), -0.05, 0.13, sz * 0.0475, FLAT), box(0.044, 0.04, 0.002, glass(), -0.11, 0.13, sz * 0.0475, FLAT));
      g.add(box(0.13, 0.008, 0.003, trim, -0.085, 0.104, sz * 0.048, FLAT));
    }
    g.add(box(0.002, 0.04, 0.07, glass(), -0.151, 0.13, 0, FLAT));
    g.add(box(0.14, 0.008, 0.1, trim, -0.085, 0.169, 0));
    g.add(P(squareDome(0.13, 0.092, [[1, 0], [0.7, 0.01], [0, 0.014]]), trim, -0.085, 0.173, 0));
    g.add(box(0.03, 0.05, 0.08, K.ink, -0.165, 0.075, 0), box(0.034, 0.006, 0.084, K.woodDark, -0.165, 0.103, 0, FLAT));
    // The spare wheel on the near wing, and the open door on the near side.
    g.add(cyl(0.03, 0.03, 0.014, 12, K.tyre, 0.03, 0.065, 0.073, { r: [RIGHT, 0, 0] }), cyl(0.018, 0.018, 0.016, 8, K.white, 0.03, 0.065, 0.073, { r: [RIGHT, 0, 0], noCast: true }));
    const door = group(-0.06, 0.06, 0.048);
    door.add(box(0.048, 0.1, 0.006, body, -0.024, 0.05, 0), box(0.034, 0.036, 0.007, glass(), -0.024, 0.075, 0, FLAT));
    door.rotation.y = -1.2;
    g.add(door);
    // The chauffeur at the door, and who steps out.
    g.add(...put(gent('#3d4a5c', { head: SKIN[seed % 2], hat: 'cap', hatColor: '#3d4a5c', legs: '#3d4a5c', shirt: '#3d4a5c', arms: [[1, 0.03, -0.03, 0.01], [-1, -0.004, -0.044, 0.008]] }), -0.03, 0, 0.12, -0.3));
    const out = Q() < 0.5;
    const who = fuse(`placeArrival|car|${out}`, () => (out
      ? lady('#f4ead2', { head: SKIN[2], hair: K.ink, stole: '#fff', arms: [[1, 0.03, 0.0, 0.01], [-1, -0.01, -0.04, 0.01]] })
      : gent(K.ink, { head: SKIN[0], tails: true, arms: [[1, 0.02, 0.0, 0.02], [-1, -0.004, -0.044, 0.008]] })));
    who.position.set(-0.08, 0.0, 0.1);
    g.add(who);
    live1.push(who);
    const puffs = [0, 1, 2].map((i) => {
      const p = live(ball(0.01 + i * 0.004, mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false }), -0.19, 0.03, -0.03, FLAT, 6, 4));
      g.add(p);
      return p;
    });
    g.userData.tick = (env, ph = 0) => {
      const t = env.t + ph;
      who.rotation.y = 0.2 + Math.sin(t * 0.8) * 0.5;
      who.position.z = 0.1 + Math.sin(t * 0.5) * 0.01;
      puffs.forEach((p, i) => {
        const k = ((t * 0.6 + i / 3) % 1);
        p.position.set(-0.19 - k * 0.07, 0.03 + k * 0.05, -0.03 - k * 0.02);
        p.scale.setScalar(0.6 + k * 1.2);
      });
    };
    return still(g);
  }

  // ---- the carriage
  const panel = pick(Q, ['#6e1a2c', '#1f4f6e', '#1f5c45']);
  const coat = pick(Q, [[K.horse, K.horseShade], [K.bay, K.bayDark]]);
  // The wheels: the big pair behind, the small pair under the box.
  for (const z of [-0.07, 0.07]) {
    g.add(...wheel(0.058, '#e8b23a', K.ink, -0.11, z, { spokes: 5, tyre: K.ink }));
    g.add(...wheel(0.044, '#e8b23a', K.ink, 0.02, z, { spokes: 4, tyre: K.ink }));
  }
  g.add(box(0.012, 0.012, 0.15, K.ink, -0.11, 0.058, 0, FLAT), box(0.012, 0.012, 0.15, K.ink, 0.02, 0.044, 0, FLAT));
  // The body hung between them: a lacquered box with a bowed bottom, claret panels, glass, a gilt crest.
  g.add(P(turned([[0, 0], [0.05, 0.0], [0.064, 0.02], [0.066, 0.03], [0, 0.03]], 8), K.ink, -0.06, 0.062, 0, { s: [1.3, 1, 0.9] }));
  g.add(box(0.15, 0.09, 0.108, K.ink, -0.06, 0.136, 0));
  for (const sz of [-1, 1]) {
    g.add(box(0.05, 0.05, 0.003, panel, -0.06, 0.12, sz * 0.055, FLAT), box(0.03, 0.03, 0.003, glass(), -0.06, 0.155, sz * 0.0555, FLAT));
    g.add(box(0.038, 0.034, 0.003, glass(), -0.115, 0.15, sz * 0.055, FLAT), box(0.038, 0.034, 0.003, glass(), -0.005, 0.15, sz * 0.055, FLAT));
    g.add(cyl(0.008, 0.008, 0.003, 8, gold(), -0.06, 0.112, sz * 0.057, { r: [RIGHT, 0, 0], noCast: true }));
  }
  g.add(box(0.162, 0.008, 0.118, K.ink, -0.06, 0.185, 0), box(0.14, 0.004, 0.098, panel, -0.06, 0.191, 0, FLAT));
  for (const [x, z] of [[-0.13, -0.05], [-0.13, 0.05], [0.01, -0.05], [0.01, 0.05]]) g.add(ball(0.006, gold(), x, 0.196, z, FLAT, 5, 3));
  // The box seat in front, the coachman with his whip, the gilt lamps at the corners.
  g.add(box(0.05, 0.05, 0.1, K.ink, 0.04, 0.11, 0), box(0.04, 0.03, 0.1, panel, 0.065, 0.08, 0, FLAT));
  for (const sz of [-1, 1]) {
    g.add(stick(gold(), [0.02, 0.16, sz * 0.058], [0.02, 0.19, sz * 0.058], 0.004, FLAT));
    g.add(P(G.cyl(0.01, 0.007, 0.022, 6), lamp(), 0.02, 0.2, sz * 0.058, FLAT), P(G.cone(0.011, 0.012, 6), gold(), 0.02, 0.217, sz * 0.058, FLAT));
  }
  g.add(...put(gent('#2a3a5c', { head: SKIN[0], hat: 'top', arms: [[1, 0.03, -0.02, 0.03], [-1, 0.03, -0.02, 0.03]] }), 0.04, 0.085, 0, RIGHT, 1));
  const whip = live(group(0.07, 0.17, 0.02));
  whip.add(stick(K.woodDark, [0, 0, 0], [0.05, 0.08, 0], 0.004, FLAT), P(bar([[0.05, 0.08, 0], [0.09, 0.07, 0], [0.11, 0.04, 0]], 0.0015, { sides: 3 }), K.ink, 0, 0, 0, FLAT));
  g.add(whip);
  // The pole, the traces and the pair.
  g.add(stick(K.woodDark, [0.065, 0.06, 0], [0.24, 0.1, 0], 0.008, FLAT));
  const heads = [];
  for (const z of [-0.036, 0.036]) {
    const [c, d] = coat;
    const hx = 0.13;
    g.add(egg(0.062, 0.032, 0.028, c, hx + 0.06, 0.122, z));
    for (const [lx, lz] of [[0.025, -0.012], [0.025, 0.012], [0.095, -0.012], [0.095, 0.012]]) {
      g.add(stick(c, [hx + lx, 0.11, z + lz], [hx + lx + 0.004, 0.0, z + lz], 0.011, FLAT), box(0.014, 0.01, 0.014, K.ink, hx + lx + 0.004, 0.005, z + lz, FLAT));
    }
    g.add(P(bar([[hx, 0.13, z], [hx - 0.018, 0.11, z], [hx - 0.022, 0.07, z]], 0.008, { sides: 4 }), d, 0, 0, 0, FLAT));
    // Harness: a red breast collar, a strap over the back.
    g.add(P(G.tor(0.026, 0.005, 4, 10), K.ruby, hx + 0.1, 0.13, z, { r: [0, RIGHT, 0.4], noCast: true }), box(0.012, 0.064, 0.003, K.ink, hx + 0.05, 0.13, z, { r: [RIGHT, 0, 0], noCast: true }));
    const head = fuse(`placeArrival|head|${c}`, () => [
      P(frustum(0.034, 0.024, 0.022, 0.018, 0.07, 0.016, 0), c, -0.01, -0.012, 0, { r: [0, 0, -0.35] }),
      P(frustum(0.026, 0.02, 0.016, 0.014, 0.05, 0, 0), c, 0.034, 0.06, 0, { r: [0, 0, -2.0] }),
      box(0.02, 0.05, 0.005, d, -0.006, 0.03, 0, { r: [0, 0, -0.35], noCast: true }),
      ...[-1, 1].map((s) => box(0.006, 0.016, 0.006, c, 0.022, 0.078, s * 0.007, { r: [0, 0, -0.3], noCast: true })),
      ball(0.0035, K.ink, 0.042, 0.06, 0.009, FLAT, 4, 3), ball(0.0035, K.ink, 0.042, 0.06, -0.009, FLAT, 4, 3),
      box(0.03, 0.004, 0.022, K.ink, 0.05, 0.046, 0, { r: [0, 0, -0.5], noCast: true }),
      egg(0.008, 0.02, 0.008, K.ruby, 0.016, 0.098, 0, [0, 0, -0.4]),
    ]);
    head.position.set(hx + 0.1, 0.13, z);
    g.add(head);
    heads.push(head);
  }
  // The footman holding the door; the lady in white stepping down.
  const door = group(-0.085, 0.09, 0.055);
  door.add(box(0.05, 0.09, 0.005, K.ink, 0.025, 0.045, 0), box(0.034, 0.03, 0.006, panel, 0.025, 0.032, 0, FLAT), box(0.03, 0.028, 0.006, glass(), 0.025, 0.07, 0, FLAT));
  door.rotation.y = 1.1;
  g.add(door);
  g.add(box(0.03, 0.006, 0.02, K.ink, -0.06, 0.045, 0.07, FLAT));
  g.add(...put(gent('#2a3a5c', { head: SKIN[1], hat: 'top', shirt: '#e8b23a', arms: [[1, 0.012, -0.01, 0.04], [-1, -0.004, -0.044, 0.008]] }), -0.14, 0, 0.11, 0.6));
  const who = fuse(`placeArrival|carriage|${seed % 2}`, () => (seed % 2
    ? lady('#f4ead2', { head: SKIN[0], hair: '#e8c070', stole: K.pink, arms: [[1, 0.03, 0.0, 0.02], [-1, -0.01, -0.04, 0.01]] })
    : lady('#a65fc9', { head: SKIN[2], hair: K.ink, stole: '#f4ead2', arms: [[1, 0.03, 0.0, 0.02], [-1, -0.01, -0.04, 0.01]] })));
  who.position.set(-0.05, 0.0, 0.12);
  g.add(who);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    heads.forEach((h, i) => {
      h.rotation.z = -0.1 + Math.max(0, Math.sin(t * 1.3 + i * 2.2)) * 0.35;
    });
    whip.rotation.z = Math.sin(t * 0.9) * 0.15;
    who.rotation.y = 0.4 + Math.sin(t * 0.6) * 0.4;
  };
  return still(g);
}

/**
 * The corps de ballet warming up outside the stage door: a portable barre, one dancer at it
 * lifting her leg in slow battements, one turning on point in the middle, one sitting on a
 * trunk tying her ribbons; the ballet master with his cane keeps time; a rail of tutus waits.
 * Front to +z; peg size.
 */
export function placeDancers() {
  const g = group();
  const TUTU = ['#ffd3e2', '#ffffff', '#cfe8ff'];
  // The barre.
  for (const x of [-0.11, 0.11]) g.add(stick(K.silverDark, [x, 0, -0.04], [x, 0.1, -0.04], 0.006, FLAT), box(0.04, 0.005, 0.012, K.silverDark, x, 0.003, -0.04, FLAT));
  g.add(P(G.cyl(0.005, 0.005, 0.24, 6), K.wood, 0, 0.1, -0.04, { r: [0, 0, RIGHT], noCast: true }));
  // A trunk with its lid up, shoes and a towel on it.
  g.add(box(0.09, 0.05, 0.05, '#8a5636', 0.14, 0.025, 0.09), box(0.092, 0.006, 0.052, K.woodDark, 0.14, 0.053, 0.09, FLAT));
  for (const x of [0.11, 0.17]) g.add(box(0.006, 0.05, 0.054, gold(), x, 0.025, 0.09, FLAT));
  // The rail of tutus.
  for (const x of [-0.2, -0.08]) g.add(stick(K.iron, [x, 0, 0.12], [x, 0.14, 0.12], 0.005, FLAT));
  g.add(stick(K.iron, [-0.2, 0.14, 0.12], [-0.08, 0.14, 0.12], 0.004, FLAT));
  [K.pink, '#ffffff', '#cfe8ff', '#ffd27a'].forEach((c, i) => {
    const x = -0.185 + i * 0.033;
    g.add(stick(K.iron, [x, 0.14, 0.12], [x, 0.125, 0.12], 0.002, FLAT), cyl(0.008, 0.012, 0.02, 6, c, x, 0.112, 0.12, FLAT), cyl(0.028, 0.028, 0.006, 9, c, x, 0.1, 0.12, { r: [RIGHT, 0, 0], noCast: true }));
  });
  const dancer = (tutu, leg, hair = '#5a3424', skin = SKIN[0]) => [
    stick(skin, [-0.006, 0, 0], [-0.006, 0.07, 0], 0.009, FLAT),
    cyl(0.01, 0.012, 0.03, 7, tutu, 0, 0.09, 0), cyl(0.04, 0.04, 0.006, 10, tutu, 0, 0.075, 0), cyl(0.032, 0.032, 0.005, 10, '#ffffff', 0, 0.081, 0, FLAT),
    ball(0.022, skin, 0, 0.124, 0), ball(0.012, hair, 0, 0.142, -0.006, FLAT, 6, 4),
    stick(skin, [0.012, 0.1, 0], [0.05, 0.13, 0.0], 0.006, FLAT), stick(skin, [-0.012, 0.1, 0], [-0.05, 0.13, 0.0], 0.006, FLAT),
    box(0.012, 0.008, 0.016, K.pink, -0.006, 0.004, 0.004, FLAT),
    ...(leg ? [] : [stick(skin, [0.006, 0, 0], [0.006, 0.07, 0], 0.009, FLAT), box(0.012, 0.008, 0.016, K.pink, 0.006, 0.004, 0.004, FLAT)]),
  ];
  // At the barre: her working leg moves on its own.
  const barre = group(0, 0, 0.0);
  barre.add(...dancer(TUTU[0], true));
  const leg = live(group(0.006, 0.07, 0));
  leg.add(stick(SKIN[0], [0, 0, 0], [0, -0.07, 0], 0.009, FLAT), box(0.012, 0.008, 0.016, K.pink, 0, -0.068, 0.004, FLAT));
  barre.add(leg);
  barre.rotation.y = RIGHT;
  g.add(barre);
  // On point in the middle, turning.
  const turner = fuse('placeDancers|turner', () => [
    ...dancer(TUTU[2], true, '#c8873a', SKIN[1]),
    stick(SKIN[1], [0.006, 0.07, 0], [0.03, 0.045, 0.0], 0.009, FLAT), stick(SKIN[1], [0.03, 0.045, 0.0], [0.006, 0.03, 0.0], 0.008, FLAT),
  ]);
  turner.position.set(-0.04, 0.0, 0.1);
  g.add(turner);
  // On the trunk, tying her ribbons.
  g.add(...put(folk(TUTU[1], { head: SKIN[2], sit: true, legs: SKIN[2], drop: 0.05, arms: [[1, 0.0, -0.04, 0.03], [-1, 0.0, -0.04, 0.03]] }), 0.14, 0.056, 0.09, -0.4));
  g.add(cyl(0.04, 0.04, 0.005, 10, '#ffffff', 0.14, 0.066, 0.09, FLAT), ball(0.012, K.ink, 0.14, 0.18, 0.078, FLAT, 6, 4));
  // The ballet master in black, his cane.
  const master = fuse('placeDancers|master', () => [
    ...gent(K.ink, { head: SKIN[0], hat: null, shirt: K.white, arms: [[1, 0.03, -0.03, 0.03], [-1, -0.004, -0.044, 0.008]] }),
    box(0.036, 0.008, 0.012, '#c8283a', 0, 0.12, 0.016, FLAT),
    ball(0.02, '#d8d8d8', 0, 0.15, -0.006, FLAT, 6, 4),
  ]);
  master.position.set(-0.04, 0, -0.14);
  master.rotation.y = 0.3;
  g.add(master);
  const cane = live(group(-0.01, 0.07, -0.12));
  cane.add(stick(K.woodDark, [0, 0, 0], [0.02, -0.07, 0.02], 0.005, FLAT), ball(0.006, gold(), 0, 0, 0, FLAT, 5, 3));
  g.add(cane);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    leg.rotation.x = -hump((t * 0.5) % 2, 0, 1) * 1.4;
    turner.rotation.y = t * 2.6;
    turner.position.y = 0.004 + Math.abs(Math.sin(t * 1.3)) * 0.004;
    cane.rotation.x = Math.abs(Math.sin(t * 3.14)) * -0.3;
  };
  return still(g);
}

/**
 * The flower seller of the stair: a green barrow on two wheels, buckets of roses, lilies and
 * violets heaped in it, a parasol over the lot; she holds a red rose out to a gentleman who has
 * already found his purse, and his lady pretends not to see. Front to +z; peg size.
 */
export function placeFlowerSeller({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  g.add(...wheel(0.04, K.woodDark, K.ink, 0, 0.0, { spokes: 4, tube: 0.006 }).map((m) => { m.position.z = -0.055; return m; }));
  g.add(...wheel(0.04, K.woodDark, K.ink, 0, 0.0, { spokes: 4, tube: 0.006 }).map((m) => { m.position.z = 0.055; return m; }));
  g.add(box(0.18, 0.012, 0.1, K.green, -0.02, 0.06, 0), box(0.18, 0.03, 0.005, K.green, -0.02, 0.08, 0.05, FLAT), box(0.18, 0.03, 0.005, K.green, -0.02, 0.08, -0.05, FLAT));
  g.add(box(0.005, 0.03, 0.1, K.green, -0.11, 0.08, 0, FLAT), box(0.005, 0.03, 0.1, K.green, 0.07, 0.08, 0, FLAT));
  for (const sz of [-1, 1]) g.add(stick(K.woodDark, [-0.11, 0.066, sz * 0.04], [-0.2, 0.05, sz * 0.045], 0.007, FLAT));
  g.add(stick(K.woodDark, [-0.11, 0.06, -0.04], [-0.12, 0, -0.04], 0.007, FLAT));
  const bunches = [[K.ruby, K.red], ['#ffffff', '#fff1b0'], ['#9b7be0', '#6f4fc0'], [K.pink, '#ffc2d6'], ['#ffcb47', K.orange], [K.red, K.pink]];
  for (let i = 0; i < 6; i++) {
    const x = -0.09 + (i % 3) * 0.06;
    const z = i < 3 ? -0.022 : 0.022;
    const [a, b] = bunches[(i + seed) % bunches.length];
    g.add(cyl(0.017, 0.013, 0.03, 7, i % 2 ? K.silver : '#c9925e', x, 0.08, z));
    for (let k = 0; k < 5; k++) {
      const an = k * 1.3 + Q();
      g.add(P(G.ico(0.011, 0), k % 2 ? a : b, x + Math.sin(an) * 0.011, 0.104 + (k % 3) * 0.006, z + Math.cos(an) * 0.011, FLAT));
    }
    g.add(ball(0.009, K.leaf, x + 0.012, 0.1, z - 0.008, FLAT, 4, 3));
  }
  g.add(stick(K.iron, [0.06, 0.07, 0.0], [0.06, 0.29, 0.0], 0.005, FLAT));
  const shade = pick(Q, [[K.ruby, K.cream], [K.green, K.cream], [K.navy, K.yellow]]);
  g.add(P(G.cone(0.1, 0.04, 8), shade[0], 0.06, 0.296, 0), P(G.cone(0.056, 0.023, 8), shade[1], 0.06, 0.305, 0, FLAT), ball(0.006, gold(), 0.06, 0.32, 0, FLAT));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    g.add(box(0.03, 0.012, 0.003, shade[1], 0.06 + Math.sin(a) * 0.088, 0.27, Math.cos(a) * 0.088, { r: [0, a, 0], noCast: true }));
  }
  // The seller in her shawl, the rose held out.
  const seller = fuse(`placeFlowerSeller|${seed % 2}`, () => [
    ...lady(seed % 2 ? '#5b6b8a' : '#7a3a4a', { head: SKIN[seed % 3], hair: '#8a5636', gloves: SKIN[seed % 3], arms: [[1, 0.0, 0.0, 0.05], [-1, -0.01, -0.04, 0.01]] }),
    P(G.cone(0.03, 0.04, 6), '#e8b23a', 0, 0.1, 0, FLAT),
    stick(K.leafDark, [0.017, 0.11, 0.05], [0.017, 0.13, 0.07], 0.003, FLAT), ball(0.008, K.ruby, 0.017, 0.134, 0.072, FLAT, 5, 4),
  ]);
  seller.position.set(0.0, 0, 0.11);
  g.add(seller);
  g.add(...put(gent('#5a4636', { head: SKIN[0], hat: 'top', arms: [[1, 0.0, -0.01, 0.04], [-1, -0.004, -0.044, 0.008]] }), 0.03, 0, 0.27, Math.PI));
  g.add(box(0.012, 0.016, 0.006, '#8a5636', 0.01, 0.094, 0.232, FLAT));
  g.add(...put(lady(K.teal, { head: SKIN[1], hair: '#1d1a26', stole: '#fff', arms: [[1, 0.0, 0.03, 0.01], [-1, -0.01, -0.04, 0.01]] }), 0.1, 0, 0.29, Math.PI - 0.9));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    seller.rotation.y = Math.sin(t * 0.7) * 0.25;
  };
  return still(g);
}

// ================================================================ the République

/** A quarter pipe in XY, `r` high and as deep, its deck `deck` wide behind, extruded `w` along z about 0. */
function quarterPipe(r, deck, w) {
  return geo(`placeQuarter|${r}|${deck}|${w}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    for (let i = 1; i <= 8; i++) {
      const f = (i / 8) * RIGHT;
      s.lineTo(r * Math.sin(f), r - r * Math.cos(f));
    }
    s.lineTo(r + deck, r);
    s.lineTo(r + deck, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 4 });
    g.translate(0, 0, -w / 2);
    return g;
  });
}

const BOARD = (c) => [box(0.05, 0.004, 0.016, c, 0, 0.008, 0), ...[-0.016, 0.016].map((x) => box(0.006, 0.006, 0.018, K.paper, x, 0.003, 0, FLAT))];

/** A skater on a board along X, knees bent, arms out: feet on the origin. */
function skaterParts(shirt, cap, skin, deck) {
  return [
    ...BOARD(deck),
    stick('#2d3e66', [-0.01, 0.01, 0], [0.0, 0.05, 0], 0.011, FLAT), stick('#2d3e66', [0.012, 0.01, 0], [0.004, 0.05, 0], 0.011, FLAT),
    P(G.cyl(0.018, 0.022, 0.05, 6), shirt, 0.004, 0.074, 0, { r: [0, 0, -0.2] }),
    ball(0.024, skin, 0.01, 0.116, 0, null, 7, 5),
    cyl(0.026, 0.026, 0.01, 7, cap, 0.01, 0.134, 0, FLAT), box(0.022, 0.003, 0.02, cap, 0.03, 0.13, 0, FLAT),
    stick(shirt, [0.004, 0.09, 0.02], [-0.02, 0.07, 0.06], 0.009, FLAT), stick(shirt, [0.004, 0.09, -0.02], [0.03, 0.08, -0.06], 0.009, FLAT),
  ];
}

/**
 * The skaters' corner: a mini ramp of two quarter pipes with steel coping and a sprayed side
 * (stripes and blobs, no words), a flat rail beside it. One rider pumps from wall to wall; another
 * rides up and down the rail, ollies on and grinds; a girl sits on the deck with her board beside
 * her, a friend films. Front to +z; peg size.
 */
export function placeSkate() {
  const g = group();
  const R = 0.1;
  const FLATW = 0.22;
  const W = 0.24;
  const conc = '#d9d4cc';
  const concDark = '#bdb6ab';
  for (const sx of [-1, 1]) {
    const q = P(quarterPipe(R, 0.07, W), conc, sx * FLATW / 2, 0, 0);
    if (sx < 0) q.rotation.y = Math.PI;
    g.add(q);
    g.add(P(G.cyl(0.005, 0.005, W, 6), K.silverDark, sx * (FLATW / 2 + R), R, 0, { r: [RIGHT, 0, 0], noCast: true }));
    // The railing at the back of the deck, the paint on the side walls.
    const back = sx * (FLATW / 2 + R + 0.066);
    g.add(stick(K.iron, [back, R, -W / 2 + 0.01], [back, R + 0.07, -W / 2 + 0.01], 0.005, FLAT), stick(K.iron, [back, R, W / 2 - 0.01], [back, R + 0.07, W / 2 - 0.01], 0.005, FLAT));
    g.add(stick(K.iron, [back, R + 0.07, -W / 2 + 0.01], [back, R + 0.07, W / 2 - 0.01], 0.005, FLAT));
    for (const sz of [-1, 1]) {
      const x0 = sx * (FLATW / 2 + 0.06);
      g.add(box(0.05, 0.03, 0.002, sx > 0 ? K.pink : K.teal, x0, 0.04, sz * (W / 2 + 0.001), FLAT));
      g.add(box(0.03, 0.05, 0.0025, sx > 0 ? K.yellow : K.violet, x0 + sx * 0.04, 0.06, sz * (W / 2 + 0.0015), { r: [0, 0, 0.5], noCast: true }));
      g.add(ball(0.016, sx > 0 ? K.blue : K.orange, x0 - sx * 0.02, 0.075, sz * (W / 2), { s: [1, 1, 0.15], noCast: true }));
    }
  }
  g.add(box(FLATW, 0.006, W, concDark, 0, 0.003, 0));
  // The flat rail in front.
  const RZ = 0.2;
  for (const x of [-0.16, 0.16]) g.add(stick(K.iron, [x, 0, RZ], [x, 0.04, RZ], 0.008, FLAT));
  g.add(box(0.36, 0.008, 0.01, K.silverDark, 0, 0.044, RZ));
  // The rider on the ramp, and the one on the rail.
  const pump = fuse('placeSkate|pump', () => skaterParts(K.red, K.ink, SKIN[1], K.yellow));
  const grind = fuse('placeSkate|grind', () => skaterParts(K.teal, K.orange, SKIN[2], K.violet));
  g.add(pump, grind);
  // On the deck, her board beside her; her friend with his telephone up.
  g.add(...put(folk(K.yellow, { head: SKIN[0], hat: K.pink, sit: true, legs: '#2d3e66', drop: 0.05 }), -FLATW / 2 - R - 0.03, R, -0.06, RIGHT));
  g.add(...put(BOARD(K.green), -FLATW / 2 - R - 0.03, R, 0.03, 0.4));
  g.add(...put(folk(K.blue, { head: SKIN[2], hat: K.ink, legs: '#2d3e66', arms: [[1, -0.004, 0.03, 0.03], [-1, 0.004, 0.03, 0.03]] }), 0.1, 0, RZ + 0.08, Math.PI + 0.3));
  g.add(box(0.018, 0.03, 0.004, K.ink, 0.096, 0.13, RZ + 0.042, FLAT));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    // From wall to wall: on the flat it runs level, up the walls it follows the curve.
    const x = Math.sin(t * 1.9) * 0.185;
    const d = Math.max(0, Math.abs(x) - FLATW / 2);
    const k = Math.min(d / R, 0.98);
    const y = R - Math.sqrt(Math.max(0, 1 - k * k)) * R;
    const fwd = Math.cos(t * 1.9) > 0;
    pump.position.set(x, y, 0);
    pump.rotation.set(0, fwd ? 0 : Math.PI, Math.sign(x) * Math.asin(k) * (fwd ? 1 : -1));
    // The rail: run in, pop, slide, drop, every 2.6 s, there and back.
    const c = (t % 5.2) / 2.6;
    const dir = c < 1 ? 1 : -1;
    const f = c % 1;
    const gx = dir * (-0.26 + f * 0.52);
    const on = f > 0.2 && f < 0.8;
    const air = hump(f, 0.12, 0.28) * 0.06 + hump(f, 0.74, 0.9) * 0.03;
    grind.position.set(gx, on ? 0.048 : air, RZ);
    grind.rotation.set(0, (dir > 0 ? 0 : Math.PI) + (on ? 0.25 : 0), 0);
  };
  return still(g);
}

const JUNK = ['lamp', 'gramophone', 'frames', 'cage', 'plates', 'globe', 'radio', 'records', 'bust', 'teapot', 'clock', 'mirror'];

/** One thing for sale at a brocante, standing on y = 0 about the origin. */
function junk(kind, Q) {
  const tint = pick(Q, BRIGHT);
  switch (kind) {
    case 'lamp': return [cyl(0.012, 0.016, 0.006, 7, gold(), 0, 0.003, 0), cyl(0.003, 0.003, 0.05, 5, gold(), 0, 0.03, 0, FLAT), P(G.cyl(0.012, 0.026, 0.026, 8), tint, 0, 0.062, 0)];
    case 'gramophone': return [box(0.04, 0.02, 0.04, K.woodDark, 0, 0.01, 0), stick(gold(), [0, 0.02, 0], [0.01, 0.05, 0], 0.004, FLAT), P(G.cone(0.026, 0.05, 9), gold(), 0.024, 0.062, 0, { r: [0, 0, 1.1] })];
    case 'frames': return [0, 1].flatMap((i) => [box(0.04 - i * 0.008, 0.05 - i * 0.01, 0.006, gold(), i * 0.012, 0.025, i * 0.012, { r: [-0.25, 0, 0] }), box(0.03 - i * 0.008, 0.038 - i * 0.01, 0.007, i ? K.blue : '#5c9c84', i * 0.012, 0.025, i * 0.012, { r: [-0.25, 0, 0], noCast: true })]);
    case 'cage': return [cyl(0.018, 0.018, 0.004, 8, gold(), 0, 0.002, 0), P(G.dome(0.018, 8, 3), gold(), 0, 0.03, 0, FLAT), ...[0, 1, 2].map((i) => P(G.cyl(0.0015, 0.0015, 0.028, 3), gold(), Math.sin(i * 2.1) * 0.017, 0.016, Math.cos(i * 2.1) * 0.017, FLAT)), ball(0.007, K.yellow, 0, 0.012, 0, FLAT, 5, 3)];
    case 'plates': return [0, 1, 2, 3].map((i) => cyl(0.02, 0.016, 0.004, 9, i % 2 ? K.paper : '#cfe0ff', 0, 0.002 + i * 0.004, 0, FLAT)).concat([cyl(0.022, 0.022, 0.004, 9, K.blue, 0.03, 0.022, -0.006, { r: [-1.2, 0, 0], noCast: true })]);
    case 'globe': return [cyl(0.01, 0.014, 0.006, 6, K.woodDark, 0, 0.003, 0), stick(K.woodDark, [0, 0.006, 0], [0, 0.028, 0], 0.004, FLAT), ball(0.02, '#4fa3d8', 0, 0.045, 0, null, 8, 6), P(G.tor(0.022, 0.002, 3, 10, Math.PI), gold(), 0, 0.045, 0, { r: [0, 0.6, RIGHT], noCast: true }), ball(0.009, K.leaf, 0.012, 0.052, 0.01, FLAT, 4, 3)];
    case 'radio': return [P(squareDome(0.05, 0.03, [[1, 0], [1, 0.025], [0.6, 0.04], [0, 0.045]]), K.wood, 0, 0, 0), box(0.03, 0.02, 0.002, '#e8d6a8', 0, 0.02, 0.015, FLAT), cyl(0.004, 0.004, 0.004, 5, K.woodDark, 0.018, 0.01, 0.016, { r: [RIGHT, 0, 0], noCast: true })];
    case 'records': return [box(0.044, 0.03, 0.044, K.wood, 0, 0.015, 0), ...[0, 1, 2, 3].map((i) => box(0.04, 0.04, 0.002, i % 2 ? K.ink : tint, 0, 0.03, -0.015 + i * 0.01, { r: [0.15 * i - 0.2, 0, 0], noCast: true }))];
    case 'bust': return [box(0.02, 0.01, 0.02, K.stone, 0, 0.005, 0), cyl(0.016, 0.02, 0.02, 6, '#f4ead2', 0, 0.02, 0), ball(0.014, '#f4ead2', 0, 0.042, 0, null, 6, 4)];
    case 'teapot': return [ball(0.016, tint, 0, 0.016, 0, { s: [1, 0.8, 1] }, 7, 5), stick(tint, [0.012, 0.014, 0], [0.028, 0.026, 0], 0.004, FLAT), P(G.tor(0.009, 0.003, 3, 6), tint, -0.016, 0.018, 0, FLAT), ball(0.004, gold(), 0, 0.031, 0, FLAT, 4, 3)];
    case 'clock': return [box(0.034, 0.05, 0.02, K.woodDark, 0, 0.025, 0), cyl(0.012, 0.012, 0.004, 9, K.paper, 0, 0.032, 0.011, { r: [RIGHT, 0, 0], noCast: true }), P(G.dome(0.017, 7, 2), K.woodDark, 0, 0.05, 0, FLAT)];
    default: return [box(0.04, 0.06, 0.006, gold(), 0, 0.03, 0, { r: [-0.2, 0, 0] }), box(0.032, 0.05, 0.007, '#d8eef6', 0, 0.03, 0, { r: [-0.2, 0, 0], noCast: true })];
  }
}

/**
 * A brocante table along X, buyers to +z: a trestle under a cloth, six finds no two alike (a
 * gramophone, a bird cage, a globe, gilt frames, plates, a lamp with a coloured shade, a radio…),
 * an armchair or a rocking horse on the pavement, the dealer in a folding chair with his flask,
 * and somebody turning a find over in their hands. The seed deals everything.
 */
export function placeBrocante({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 7);
  const cloth = pick(Q, ['#f4ead2', '#d7e6f5', '#f6d6d0', '#e3f0d4']);
  g.add(box(0.3, 0.006, 0.1, K.wood, 0, 0.066, 0));
  g.add(box(0.302, 0.03, 0.002, cloth, 0, 0.054, 0.05, FLAT), box(0.302, 0.004, 0.1, cloth, 0, 0.0705, 0, FLAT));
  for (const x of [-0.12, 0.12]) for (const s of [-1, 1]) g.add(stick(K.woodDark, [x - 0.02 * s, 0, -0.04], [x + 0.02 * s, 0.064, 0.04], 0.006, FLAT));
  const kinds = [...JUNK];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(Q() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
  }
  for (let i = 0; i < 6; i++) g.add(...put(junk(kinds[i], Q), -0.125 + i * 0.05, 0.0725, i % 2 ? -0.018 : 0.016, (Q() - 0.5) * 0.6));
  // On the pavement: an armchair, or a rocking horse.
  if (seed % 2) {
    const c = pick(Q, ['#b84a5a', '#4f7fb8', '#7fa85a']);
    g.add(box(0.05, 0.02, 0.05, c, 0.2, 0.03, 0.03), box(0.05, 0.05, 0.012, c, 0.2, 0.06, 0.008), box(0.01, 0.03, 0.05, c, 0.175, 0.04, 0.03), box(0.01, 0.03, 0.05, c, 0.225, 0.04, 0.03));
    for (const [x, z] of [[0.18, 0.01], [0.22, 0.01], [0.18, 0.05], [0.22, 0.05]]) g.add(box(0.006, 0.02, 0.006, K.woodDark, x, 0.01, z, FLAT));
  } else {
    g.add(P(G.tor(0.05, 0.004, 3, 10, Math.PI * 0.6), K.woodDark, 0.2, 0.05, 0.03, { r: [0, 0, Math.PI * 1.2], noCast: true }));
    g.add(egg(0.03, 0.016, 0.012, '#f4ead2', 0.2, 0.04, 0.03), box(0.012, 0.03, 0.01, '#f4ead2', 0.226, 0.06, 0.03, { r: [0, 0, -0.4] }));
    g.add(box(0.016, 0.012, 0.01, '#f4ead2', 0.236, 0.074, 0.03), box(0.006, 0.024, 0.012, K.ruby, 0.218, 0.064, 0.03, FLAT));
    for (const x of [0.186, 0.214]) g.add(stick('#f4ead2', [x, 0.035, 0.03], [x + (x < 0.2 ? -0.008 : 0.008), 0.004, 0.03], 0.005, FLAT));
  }
  // The dealer, the flask; the customer.
  const coat = pick(Q, ['#6b5560', '#5b6b8a', '#8a6a3a']);
  g.add(box(0.04, 0.004, 0.04, '#3f8f7a', -0.2, 0.04, -0.02), stick(K.silverDark, [-0.216, 0, -0.004], [-0.184, 0.04, -0.036], 0.004, FLAT), stick(K.silverDark, [-0.184, 0, -0.004], [-0.216, 0.04, -0.036], 0.004, FLAT));
  g.add(...put(folk(coat, { head: SKIN[seed % 3], hat: pick(Q, [K.ink, '#8a6a3a', K.navy]), sit: true, legs: K.ink, drop: 0.036, arms: [[1, 0.006, 0.0, 0.03]] }), -0.2, 0.042, -0.02, 0.4));
  g.add(cyl(0.007, 0.007, 0.03, 6, '#3f8f7a', -0.18, 0.102, 0.012, FLAT));
  const shirt = pick(Q, BRIGHT);
  const find = kinds[6];
  const buyer = fuse(`placeBrocante|buyer|${seed}`, () => [
    ...folk(shirt, { head: SKIN[(seed + 1) % 3], hat: seed % 2 ? K.cream : null, arms: [[1, -0.012, 0.01, 0.03], [-1, 0.012, 0.01, 0.03]] }),
    ...put(junk(find, rng(seed)), 0, 0.09, 0.04),
  ]);
  buyer.position.set(0.05 + (Q() - 0.5) * 0.08, 0, 0.11);
  g.add(buyer);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    buyer.rotation.y = Math.PI + Math.sin(t * 0.6) * 0.35;
  };
  return still(g);
}

/**
 * A demonstration gathered at the foot of the statue: ten people in three ranks behind a long
 * banner held up on poles (plain cloth, nothing written), placards, a drum and a bunch of
 * balloons; the one in front with the loudhailer turns to the others, and the ranks bounce as
 * they answer. Front to +z; peg size.
 */
export function placeDemo() {
  const g = group();
  const ranks = [
    [[-0.12, 0.0], [-0.04, 0.0], [0.04, 0.0], [0.12, 0.0]],
    [[-0.16, -0.08], [-0.07, -0.085], [0.03, -0.08], [0.12, -0.085]],
    [[-0.08, -0.16], [0.06, -0.16]],
  ];
  const shirts = [K.red, K.yellow, K.teal, K.blue, K.orange, K.violet, K.pink, '#2fb85a', '#f4ead2', K.navy];
  // The front rank bounces as one figure; the ranks behind stand (and merge into the tile).
  const people = (k) => {
    const parts = [];
    let n = 0;
    ranks.forEach((rank, r) => rank.forEach(([x, z], i) => {
      const id = n++;
      if ((r === 0) !== (k === 0)) return;
      const up = r === 0 && (i === 0 || i === 3);
      const sign = r === 1 && (i === 1 || i === 2);
      parts.push(...put(folk(shirts[id], { head: SKIN[id % 3], hat: id % 4 === 1 ? K.ink : id % 5 === 2 ? K.red : null, legs: id % 2 ? K.navy : '#4a4f63', arms: up || sign ? [[i < 2 ? 1 : -1, 0, 0.06, 0.01]] : [[1, 0.01, 0.02, 0.03]] }), x, 0, z));
      if (sign) {
        const hx = x + (i < 2 ? 0.023 : -0.023);
        parts.push(stick(K.woodDark, [hx, 0.08, z + 0.01], [hx, 0.25, z + 0.01], 0.004, FLAT));
        parts.push(box(0.07, 0.05, 0.005, ['#ffffff', K.yellow][i - 1], hx, 0.25, z + 0.01), box(0.074, 0.054, 0.003, [K.red, K.ink][i - 1], hx, 0.25, z + 0.006, FLAT));
      }
    }));
    return parts;
  };
  const front = fuse('placeDemo|front', () => people(0));
  g.add(front, ...people(1));
  // The banner on its poles, held by the two at the ends of the front rank.
  const banner = (x0, x1, z, y, c, edge) => {
    g.add(stick(K.woodDark, [x0, 0.1, z], [x0, y + 0.04, z], 0.005, FLAT), stick(K.woodDark, [x1, 0.1, z], [x1, y + 0.04, z], 0.005, FLAT));
    g.add(box(x1 - x0, 0.06, 0.004, c, (x0 + x1) / 2, y, z + 0.004), box(x1 - x0, 0.01, 0.005, edge, (x0 + x1) / 2, y - 0.032, z + 0.004, FLAT));
  };
  banner(-0.143, 0.143, 0.03, 0.17, '#ffffff', K.red);
  // The drum, the loudhailer.
  g.add(cyl(0.024, 0.024, 0.026, 9, K.red, 0.16, 0.06, 0.04, { r: [RIGHT, 0, 0] }), cyl(0.025, 0.025, 0.004, 9, K.paper, 0.16, 0.06, 0.054, { r: [RIGHT, 0, 0], noCast: true }));
  const leader = fuse('placeDemo|leader', () => [
    ...folk(K.green, { head: SKIN[1], hat: K.orange, legs: K.navy, arms: [[1, 0.0, 0.02, 0.03], [-1, 0.0, -0.04, 0.0]] }),
    P(G.cone(0.016, 0.034, 7), K.paper, 0.023, 0.104, 0.046, { r: [-RIGHT, 0, 0] }), box(0.008, 0.016, 0.008, K.ink, 0.023, 0.096, 0.03, FLAT),
  ]);
  leader.position.set(0.0, 0, 0.13);
  g.add(leader);
  // The balloons.
  const bunch = live(group(-0.165, 0.11, 0.0));
  [[0, 0.17, 0, K.red], [0.03, 0.15, 0.02, K.yellow], [-0.025, 0.155, -0.01, K.teal], [0.01, 0.2, -0.02, K.pink], [-0.02, 0.19, 0.025, K.blue]].forEach(([x, y, z, c]) => {
    bunch.add(stick(K.paper, [0, 0, 0], [x, y - 0.025, z], 0.0018, FLAT), P(G.sph(1, 7, 5), c, x, y, z, { s: [0.022, 0.027, 0.022], noCast: true }));
  });
  g.add(bunch);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const chant = Math.max(0, Math.sin(t * 0.9));
    front.position.y = chant * 0.012 * Math.abs(Math.sin(t * 7));
    leader.rotation.y = Math.PI * smooth(Math.sin(t * 0.45) * 2);
    bunch.rotation.z = Math.sin(t * 1.3) * 0.12;
    bunch.rotation.x = Math.sin(t * 1.7) * 0.08;
  };
  return still(g);
}

/**
 * The water mirror: a sheet of water a finger deep laid flush in the paving, a grid of little
 * jets that rise and fall in waves across it, and the children who run through them: one with her
 * arms up, one chasing her, one dashing to and fro, a small one sitting in the wet; a father with
 * a pushchair waits at the edge with the towels. Front to +z; peg size.
 */
export function placeMirror() {
  const g = group();
  const W = 0.6;
  const D = 0.36;
  g.add(box(W + 0.03, 0.006, D + 0.03, '#d9d0c0', 0, 0.003, 0));
  g.add(box(W, 0.008, D, water(), 0, 0.004, 0, FLAT));
  const jets = [];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      const x = (i - 2) * 0.11;
      const z = (j - 1) * 0.1;
      g.add(P(G.tor(0.01, 0.002, 3, 8), '#e9f8ff', x, 0.009, z, { r: [RIGHT, 0, 0], noCast: true }));
      const jet = live(P(G.cyl(0.003, 0.006, 1, 5), water(), x, 0.008, z, FLAT));
      jet.userData.k = i * 0.7 + j * 0.4;
      g.add(jet);
      jets.push(jet);
    }
  }
  const kid = (shirt, skin, arms) => folk(shirt, { head: skin, legs: skin, arms });
  const kids = [
    fuse('placeMirror|a', () => kid(K.yellow, SKIN[0], [[1, 0.01, 0.05, 0.0], [-1, -0.01, 0.05, 0.0]])),
    fuse('placeMirror|b', () => kid(K.red, SKIN[2], [[1, 0.01, -0.01, 0.04], [-1, -0.01, -0.01, -0.04]])),
    fuse('placeMirror|c', () => kid('#2fb85a', SKIN[1], [[1, 0.03, 0.0, 0.0], [-1, -0.03, 0.0, 0.0]])),
  ];
  kids.forEach((k) => {
    k.scale.setScalar(0.7);
    g.add(k);
  });
  // The small one sitting in the wet, kicking.
  g.add(...put(folk(K.pink, { head: SKIN[0], sit: true, legs: SKIN[0], drop: 0, arms: [[1, 0.02, 0.03, 0.0], [-1, -0.02, 0.03, 0.0]] }), 0.2, 0.0, 0.1, -0.4, 0.62));
  // The father, the pushchair and the towels.
  g.add(...put(gent('#5b6b8a', { head: SKIN[1], hat: null, shirt: '#5b6b8a', legs: '#3d4a5c', arms: [[1, 0.0, -0.01, 0.04], [-1, 0.0, -0.01, 0.04]] }), -0.37, 0, 0.12, RIGHT));
  g.add(...wheel(0.014, K.ink, K.silver, -0.3, 0.1, { spokes: 2, tube: 0.003 }), ...wheel(0.014, K.ink, K.silver, -0.3, 0.14, { spokes: 2, tube: 0.003 }));
  g.add(box(0.05, 0.03, 0.04, K.teal, -0.28, 0.05, 0.12), P(G.dome(0.026, 8, 3), K.teal, -0.265, 0.064, 0.12, { r: [0, 0, -0.9], noCast: true }), stick(K.ink, [-0.3, 0.06, 0.12], [-0.33, 0.1, 0.12], 0.004, FLAT));
  g.add(box(0.03, 0.006, 0.02, K.yellow, -0.285, 0.068, 0.12, { r: [0, 0.3, 0], noCast: true }), box(0.03, 0.006, 0.02, K.pink, -0.29, 0.074, 0.12, { r: [0, -0.2, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    jets.forEach((jet) => {
      const h = 0.01 + 0.07 * Math.max(0, Math.sin(t * 2.2 - jet.userData.k));
      jet.scale.y = h;
      jet.position.y = 0.008 + h / 2;
    });
    // Through the jets in loops of their own: two on one figure of eight, one dashing to and fro.
    for (const [k, lag] of [[0, 0], [1, 0.9]]) {
      const a = t * 0.9 - lag;
      kids[k].position.set(Math.sin(a) * 0.2, Math.abs(Math.sin(t * 9 + k)) * 0.008, Math.sin(a * 2) * 0.08);
      kids[k].rotation.y = Math.atan2(Math.cos(a) * 0.2, Math.cos(a * 2) * 0.16);
    }
    const c = Math.sin(t * 0.7);
    kids[2].position.set(0.12 + c * 0.1, Math.abs(Math.sin(t * 8)) * 0.006, -0.13);
    kids[2].rotation.y = Math.cos(t * 0.7) > 0 ? RIGHT : -RIGHT;
  };
  return still(g);
}

/**
 * The bronze lion at the foot of the Republic, bigger than life: on a granite plinth, one paw on
 * the ballot urn it guards, the mane in heavy locks; a boy has climbed onto its back and holds
 * on, his mother below takes the picture. Front to +z, the lion walking to +x; peg size.
 */
export function placeLion() {
  const g = group();
  const B = K.bronze;
  const BD = K.bronzeDark;
  const BL = K.bronzeLight;
  g.add(box(0.44, 0.04, 0.2, '#b9b1c4', 0, 0.02, 0), box(0.42, 0.012, 0.18, '#a49cb2', 0, 0.046, 0), box(0.46, 0.01, 0.22, '#a49cb2', 0, 0.005, 0));
  const y0 = 0.052;
  // Body and haunch, the chest, the legs.
  g.add(egg(0.12, 0.06, 0.058, B, -0.01, y0 + 0.12, 0, [0, 0, 0.06], 9, 6));
  g.add(egg(0.062, 0.062, 0.054, BD, -0.09, y0 + 0.11, 0, [0, 0, 0], 8, 5));
  g.add(egg(0.06, 0.07, 0.056, B, 0.08, y0 + 0.13, 0, [0, 0, -0.2], 8, 5));
  for (const [x, z, lift] of [[0.09, 0.03, 0], [0.11, -0.03, 0.05], [-0.1, 0.035, 0], [-0.1, -0.035, 0]]) {
    g.add(stick(B, [x, y0 + 0.11, z], [x + 0.01 + lift * 0.4, y0 + 0.012 + lift, z], 0.03, FLAT));
    g.add(egg(0.022, 0.012, 0.02, BD, x + 0.016 + lift * 0.5, y0 + 0.01 + lift, z));
  }
  // The urn under the raised paw.
  g.add(P(turned([[0, 0], [0.024, 0], [0.032, 0.03], [0.026, 0.06], [0.014, 0.07], [0.018, 0.078], [0, 0.08]], 9), BL, 0.18, y0, -0.03));
  g.add(egg(0.024, 0.012, 0.02, BD, 0.17, y0 + 0.07, -0.03));
  // The head in its mane: locks of bronze round a broad face.
  const hx = 0.14;
  const hy = y0 + 0.2;
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    g.add(P(G.dod(0.03), i % 2 ? B : BD, hx - 0.01, hy + Math.cos(a) * 0.045, Math.sin(a) * 0.048, { s: [0.9, 1.1, 0.9], r: [a, 0.3, 0.2] }));
  }
  g.add(egg(0.04, 0.042, 0.038, BD, hx - 0.03, hy - 0.004, 0));
  g.add(egg(0.036, 0.036, 0.034, B, hx + 0.012, hy, 0, [0, 0, -0.1], 8, 6));
  g.add(egg(0.022, 0.018, 0.024, BL, hx + 0.044, hy - 0.016, 0), box(0.01, 0.008, 0.014, BD, hx + 0.064, hy - 0.006, 0, FLAT));
  for (const s of [-1, 1]) g.add(ball(0.005, K.ink, hx + 0.038, hy + 0.012, s * 0.016, FLAT, 4, 3), ball(0.01, BD, hx - 0.004, hy + 0.036, s * 0.026, FLAT, 5, 3));
  // The tail, curled up to its tuft.
  g.add(P(bar([[-0.13, y0 + 0.12, 0], [-0.17, y0 + 0.08, 0.01], [-0.19, y0 + 0.04, 0.03], [-0.17, y0 + 0.02, 0.06]], 0.007, { sides: 4 }), B, 0, 0, 0, FLAT), egg(0.014, 0.012, 0.012, BD, -0.168, y0 + 0.02, 0.066));
  // The boy on its back, holding on; his mother with the camera.
  const rider = fuse('placeLion|rider', () => folk(K.red, { head: SKIN[1], hat: K.blue, sit: true, legs: K.navy, drop: 0.04, arms: [[1, 0.0, 0.0, 0.04], [-1, 0.0, 0.0, 0.04]] }));
  rider.scale.setScalar(0.75);
  rider.position.set(0.02, y0 + 0.17, 0);
  rider.rotation.y = RIGHT;
  g.add(rider);
  // She stands off to the west corner, clear of the avenue that runs south from the plinth.
  const ma = 1.95;
  const [mx, mz] = [-0.28, 0.12];
  g.add(...put(lady('#f08a3c', { head: SKIN[0], hair: '#5a3424', gloves: SKIN[0], arms: [[1, -0.01, 0.02, 0.04], [-1, 0.01, 0.02, 0.04]] }), mx, 0, mz, ma));
  g.add(box(0.026, 0.016, 0.012, K.ink, mx + Math.sin(ma) * 0.04, 0.142, mz + Math.cos(ma) * 0.04, { r: [0, ma, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    rider.rotation.z = Math.sin(t * 2.6) * 0.1;
    rider.position.y = y0 + 0.17 + Math.abs(Math.sin(t * 2.6)) * 0.006;
  };
  return still(g);
}

/**
 * A nod to a film of Paris: a boy in a grey coat with his satchel, walking to school, and the red
 * balloon that follows him on its own, no string, a little behind and above, bobbing; when he
 * stops to look back at it, it stops too. He walks along X; peg size.
 */
export function placeRedBalloon() {
  const g = group();
  const boy = fuse('placeRedBalloon|boy', () => [
    ...folk('#8a8fa6', { head: SKIN[0], hat: null, legs: '#5a5f73', arms: [[1, 0.0, -0.04, 0.0], [-1, 0.0, -0.04, -0.004]] }),
    box(0.03, 0.03, 0.012, '#8a5636', 0.0, 0.07, -0.026), ball(0.031, '#c8873a', 0, 0.13, -0.004, FLAT, 6, 4),
  ]);
  g.add(boy);
  const balloon = live(group());
  balloon.add(egg(0.03, 0.036, 0.03, K.ruby, 0, 0, 0, [0, 0, 0], 9, 7), P(G.cone(0.006, 0.008, 5), K.rubyDark, 0, -0.038, 0, { r: [Math.PI, 0, 0], noCast: true }));
  g.add(ghost(balloon));
  span(g, [[-0.32, 0, 0], [0.32, 0.3, 0]]);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    // Along the pavement and back, a pause at each end to look round at it.
    const c = (((t % 16) + 16) % 16) / 16;
    const go = c < 0.5 ? smooth((c - 0.06) / 0.38) : 1 - smooth((c - 0.56) / 0.38);
    const dir = c < 0.5 ? 1 : -1;
    const walking = (c > 0.06 && c < 0.44) || (c > 0.56 && c < 0.94);
    boy.position.set(-0.28 + go * 0.56, walking ? Math.abs(Math.sin(t * 9)) * 0.006 : 0, 0);
    boy.rotation.y = walking ? dir * RIGHT : -dir * RIGHT;
    const lag = c < 0.5 ? smooth((c - 0.1) / 0.38) : 1 - smooth((c - 0.6) / 0.38);
    balloon.position.set(-0.28 + lag * 0.56 - dir * 0.05, 0.24 + Math.sin(t * 1.6) * 0.012, -0.02 + Math.sin(t * 1.1) * 0.01);
  };
  return still(g);
}

// ================================================================ the Invalides

/**
 * A horse standing with its nose to +x, hooves on y = 0, about 0.2 long: the body, the legs, the
 * tail; and, apart, the parts of its head and neck (for a figure that nods), set at `neck`.
 */
function horse(coat, dark, { mane = dark, socks = null } = {}) {
  const body = [
    egg(0.07, 0.036, 0.032, coat, 0, 0.132, 0, [0, 0, 0], 8, 5),
    egg(0.036, 0.038, 0.034, coat, -0.05, 0.13, 0, [0, 0, 0], 7, 5),
    egg(0.034, 0.04, 0.03, coat, 0.05, 0.135, 0, [0, 0, 0], 7, 5),
  ];
  for (const [x, z] of [[0.05, 0.014], [0.05, -0.014], [-0.052, 0.014], [-0.052, -0.014]]) {
    body.push(stick(coat, [x, 0.12, z], [x + 0.004, 0.012, z], 0.013, FLAT));
    if (socks) body.push(box(0.014, 0.024, 0.014, socks, x + 0.004, 0.024, z, FLAT));
    body.push(box(0.016, 0.012, 0.016, K.ink, x + 0.005, 0.006, z, FLAT));
  }
  body.push(P(bar([[-0.082, 0.148, 0], [-0.1, 0.12, 0.004], [-0.104, 0.07, 0.006]], 0.008, { sides: 4 }), dark, 0, 0, 0, FLAT));
  const head = [
    P(frustum(0.036, 0.026, 0.024, 0.02, 0.075, 0.018, 0), coat, -0.012, -0.014, 0, { r: [0, 0, -0.4] }),
    P(frustum(0.028, 0.022, 0.017, 0.015, 0.054, 0, 0), coat, 0.036, 0.064, 0, { r: [0, 0, -2.0] }),
    box(0.022, 0.054, 0.006, mane, -0.008, 0.032, 0, { r: [0, 0, -0.4], noCast: true }),
    ...[-1, 1].map((s) => box(0.006, 0.017, 0.006, coat, 0.024, 0.083, s * 0.007, { r: [0, 0, -0.3], noCast: true })),
    ball(0.0035, K.ink, 0.045, 0.064, 0.01, FLAT, 4, 3), ball(0.0035, K.ink, 0.045, 0.064, -0.01, FLAT, 4, 3),
    box(0.032, 0.004, 0.024, K.ink, 0.054, 0.05, 0, { r: [0, 0, -0.5], noCast: true }),
  ];
  return { body, head, neck: [0.07, 0.14, 0] };
}

/** One old gun on its wooden carriage, muzzle to +z: `len` long, `fat` thick at the breech; `bronze` or iron. */
function gun(x, z, { len = 0.2, fat = 0.024, metal = K.bronze, wood = '#8a5636', raise = 0.15, mortar = false, turn = 0 } = {}) {
  const parts = [];
  if (mortar) {
    parts.push(box(0.09, 0.03, 0.09, wood, 0, 0.015, 0), P(turned([[0, 0], [0.034, 0], [0.04, 0.02], [0.03, 0.06], [0.034, 0.07], [0.02, 0.07], [0.02, 0.01], [0, 0.01]], 9), metal, 0, 0.03, 0.006, { r: [0.5, 0, 0] }));
    return put(parts, x, 0, z, turn);
  }
  for (const s of [-1, 1]) {
    parts.push(box(0.012, 0.04, len * 0.7, wood, s * 0.024, 0.04, -len * 0.1, { r: [0.12, 0, 0] }));
    parts.push(...wheel(0.034, wood, K.ink, 0, 0, { spokes: 4, tube: 0.006 }).map((m) => { m.position.x = s * 0.04; m.position.z = len * 0.12; m.rotation.y += RIGHT; return m; }));
  }
  parts.push(box(0.06, 0.008, 0.008, K.ink, 0, 0.034, len * 0.12, FLAT), stick(wood, [0, 0.02, -len * 0.42], [0, 0.0, -len * 0.62], 0.012, FLAT));
  const barrel = P(turned([[0, 0], [fat * 0.7, 0], [fat, 0.012], [fat, 0.03], [fat * 0.86, 0.034], [fat * 0.7, len * 0.7], [fat * 0.62, len * 0.92], [fat * 0.78, len * 0.95], [fat * 0.78, len], [fat * 0.4, len], [0, len * 0.99]].map(([a, b]) => [mm(a), mm(b)]), 9), metal, 0, 0.066, -len * 0.38, { r: [RIGHT - raise, 0, 0] });
  parts.push(barrel, ball(mm(fat * 0.5), metal, 0, 0.062, -len * 0.4, FLAT, 5, 4));
  return put(parts, x, 0, z, turn);
}

/**
 * The row of old guns along the edge of the lawn, muzzles out to +z, each of a different age:
 * a long bronze culverin, an iron field gun, a fat howitzer, a squat mortar; pyramids of shot
 * between them, a rammer lying in the grass, and a small boy sitting astride the howitzer, made
 * to get down by nobody. Along X; peg size.
 */
export function placeCannonRow() {
  const g = group();
  g.add(...gun(-0.3, 0, { len: 0.28, fat: 0.022, metal: '#6aa080', raise: 0.08 }));
  g.add(...gun(-0.1, 0, { len: 0.2, fat: 0.022, metal: '#4b4f5e', wood: '#5a6b48', raise: 0.12 }));
  g.add(...gun(0.1, 0, { len: 0.16, fat: 0.032, metal: K.bronze, raise: 0.22, turn: -0.08 }));
  g.add(...gun(0.3, 0.01, { mortar: true, metal: '#4b4f5e', turn: 0.3 }));
  for (const [cx, cz] of [[-0.2, 0.06], [0.2, 0.07]]) {
    for (const [x, y, z] of [[-0.012, 0.011, -0.007], [0.012, 0.011, -0.007], [0, 0.011, 0.013], [0, 0.03, 0]]) g.add(ball(0.011, '#3d3f4a', cx + x, y, cz + z, null, 6, 4));
  }
  g.add(stick(K.wood, [-0.05, 0.004, 0.1], [0.06, 0.004, 0.12], 0.005, FLAT), cyl(0.008, 0.008, 0.02, 6, K.ink, 0.065, 0.006, 0.121, { r: [0, 0, RIGHT], noCast: true }));
  const boy = fuse('placeCannonRow|boy', () => folk(K.yellow, { head: SKIN[2], hat: K.red, sit: true, legs: K.navy, drop: 0.03, arms: [[1, 0.0, 0.04, 0.02], [-1, 0.0, -0.02, 0.03]] }));
  boy.scale.setScalar(0.7);
  boy.position.set(0.1, 0.075, -0.04);
  boy.rotation.y = RIGHT;
  g.add(boy);
  g.add(...put(birdParts(1), -0.3, 0.075, 0.04, 0.5));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    boy.rotation.z = Math.sin(t * 3.1) * 0.12;
  };
  return still(g);
}

/**
 * Pétanque under the trees: a raked gravel pitch with a timber edge, the jack and the boules lying
 * close; one player crouched at the circle swings and throws, the boule arcs over and lands, rolls
 * and settles; one stoops with a tape to measure; two old friends argue it, one with his glass.
 * Pitch along X; peg size.
 */
export function placePetanque() {
  const g = group();
  const L = 0.5;
  const D = 0.2;
  g.add(box(L, 0.008, D, '#e8d4a8', 0, 0.004, 0));
  for (const s of [-1, 1]) g.add(box(L + 0.012, 0.014, 0.008, K.woodDark, 0, 0.007, s * (D / 2 + 0.004)), box(0.008, 0.014, D, K.woodDark, s * (L / 2 + 0.002), 0.007, 0));
  for (let i = 0; i < 6; i++) g.add(box(0.006, 0.0012, 0.12, '#d7c194', -0.18 + i * 0.07, 0.0085, (i % 2 - 0.5) * 0.03, { r: [0, 0.3, 0], noCast: true }));
  g.add(P(G.tor(0.022, 0.002, 3, 12), K.red, -0.2, 0.009, 0.0, { r: [RIGHT, 0, 0], noCast: true }));
  const JX = 0.17;
  g.add(ball(0.006, K.orange, JX, 0.014, 0.01, FLAT, 5, 4));
  for (const [x, z, c] of [[JX + 0.03, 0.03, K.silver], [JX - 0.03, -0.01, K.silverDark], [JX + 0.05, -0.03, '#c8b89a']]) g.add(ball(0.011, c, x, 0.019, z, null, 7, 5));
  // The thrower at the circle.
  const thrower = group(-0.2, 0.008, 0.0);
  thrower.add(...put(folk('#f4ead2', { head: SKIN[0], hat: K.navy, legs: '#6b5560' }), 0, -0.024, 0, RIGHT, 1, 0, -0.35));
  const arm = live(group(0, 0.068, -0.02));
  arm.add(stick('#f4ead2', [0, 0, 0], [0, -0.05, 0], 0.011, FLAT), ball(0.011, K.silver, 0, -0.056, 0, FLAT, 6, 4));
  thrower.add(arm);
  thrower.rotation.y = 0;
  g.add(thrower);
  const flying = live(ball(0.011, K.silver, 0, 0, 0, null, 7, 5));
  g.add(flying);
  // The measurer, the two who argue.
  g.add(...put(folk(K.blue, { head: SKIN[1], hat: K.cream, legs: K.ink, arms: [[1, 0.0, -0.06, 0.03], [-1, 0.0, -0.06, 0.03]] }), JX - 0.06, -0.02, -0.06, 0.6, 1, 0.5));
  g.add(stick(K.yellow, [JX - 0.03, 0.012, -0.035], [JX, 0.012, 0.005], 0.003, FLAT));
  g.add(...put(gent('#8a6a3a', { head: SKIN[2], hat: 'cap', hatColor: K.ink, legs: '#4a4f63', shirt: K.cream, arms: [[1, 0.03, 0.0, 0.02], [-1, -0.004, -0.044, 0.008]] }), 0.05, 0, 0.17, Math.PI - 0.4));
  g.add(cyl(0.006, 0.005, 0.016, 6, '#ffd27a', 0.03, 0.115, 0.15, FLAT));
  const friend = fuse('placePetanque|friend', () => gent('#3f8f7a', { head: SKIN[0], hat: 'cap', hatColor: '#c8283a', legs: K.ink, shirt: K.cream, arms: [[1, 0.02, 0.03, 0.03], [-1, -0.02, 0.03, 0.03]] }));
  friend.position.set(0.14, 0, 0.17);
  friend.rotation.y = Math.PI + 0.5;
  g.add(friend);
  // A bench at the side with a jacket over it.
  g.add(box(0.14, 0.006, 0.03, K.wood, -0.05, 0.04, -0.15), box(0.14, 0.03, 0.006, K.wood, -0.05, 0.06, -0.164));
  for (const x of [-0.11, 0.01]) g.add(box(0.006, 0.04, 0.03, K.iron, x, 0.02, -0.15, FLAT));
  g.add(box(0.04, 0.03, 0.026, '#5b6b8a', -0.08, 0.052, -0.152, { r: [0.2, 0.3, 0] }));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const c = ((t % 5) + 5) % 5;
    // 0-1 the swing back, 1-1.3 forward and let go, 1.3-2.6 the flight, 2.6-3.4 the roll, then rest.
    const back = c < 1 ? smooth(c) : c < 1.3 ? 1 - smooth((c - 1) / 0.3) * 1.6 : -0.6 + smooth((c - 1.3) / 1.5) * 0.6;
    arm.rotation.z = back * 1.4;
    const fly = clamp01((c - 1.3) / 1.3);
    const roll = clamp01((c - 2.6) / 0.8);
    flying.visible = c > 1.25;
    // It comes to rest a hand's breadth beside the jack, touching nothing.
    const x = -0.2 + fly * 0.32 + easeOutRoll(roll) * 0.03;
    const z = 0.014 + (fly * 0.6 + easeOutRoll(roll) * 0.4) * 0.026;
    flying.position.set(x, c > 1.25 ? 0.019 + Math.sin(fly * Math.PI) * 0.14 * (1 - roll) : 0, z);
    friend.rotation.y = Math.PI + 0.5 + Math.sin(t * 1.1) * 0.35;
  };
  return still(g);
}

const easeOutRoll = (k) => 1 - (1 - k) * (1 - k);

/**
 * A kick-about on the grass: jumpers dropped for goalposts at either end, five children and one
 * father who still thinks he is quick. The ball goes from foot to foot in turn, each kicker turns
 * to follow it, and the small dog chases it the whole way. Along X; peg size.
 */
export function placeKickabout() {
  const g = group();
  // The goals: two heaps of jumpers at each end.
  for (const [x, z, c] of [[-0.3, -0.07, K.red], [-0.3, 0.07, K.blue], [0.3, -0.07, K.yellow], [0.3, 0.07, '#2fb85a']]) {
    g.add(egg(0.022, 0.009, 0.016, c, x, 0.008, z, [0, x * 3, 0]), box(0.018, 0.006, 0.016, c, x + 0.012, 0.004, z + 0.01, { r: [0, 0.6, 0], noCast: true }));
  }
  g.add(box(0.03, 0.024, 0.02, '#8a5636', -0.34, 0.012, 0.13, { r: [0, 0.4, 0] }), cyl(0.008, 0.008, 0.024, 6, K.teal, -0.31, 0.012, 0.15));
  const spots = [[-0.24, 0.0], [-0.08, -0.1], [0.06, 0.08], [0.2, -0.05], [-0.05, 0.12], [0.24, 0.09]];
  const shirts = [K.red, K.blue, K.yellow, '#2fb85a', K.orange, '#5b6b8a'];
  const players = spots.map(([x, z], i) => {
    const big = i === 5;
    const p = fuse(`placeKickabout|${i}`, () => folk(shirts[i], { head: SKIN[i % 3], hat: i === 2 ? K.ink : null, legs: i % 2 ? K.navy : SKIN[i % 3], arms: [[1, 0.02, -0.03, 0.0], [-1, -0.02, -0.03, 0.0]] }));
    p.scale.setScalar(big ? 1 : 0.72);
    p.position.set(x, 0, z);
    g.add(p);
    return p;
  });
  const ballMesh = live(ball(0.012, K.paper, 0, 0.012, 0, null, 7, 5));
  g.add(ballMesh);
  const dog = fuse('placeKickabout|dog', () => [
    box(0.05, 0.022, 0.022, '#f4ead2', 0, 0.034, 0), box(0.024, 0.022, 0.022, '#f4ead2', 0.032, 0.05, 0), box(0.012, 0.01, 0.012, K.ink, 0.048, 0.046, 0, FLAT),
    ...[-1, 1].map((s) => box(0.008, 0.014, 0.004, '#c8873a', 0.026, 0.064, s * 0.008, FLAT)),
    ...[[-0.018, 0.008], [-0.018, -0.008], [0.018, 0.008], [0.018, -0.008]].map(([x, z]) => box(0.008, 0.024, 0.008, '#f4ead2', x, 0.012, z, FLAT)),
    box(0.006, 0.02, 0.006, '#c8873a', -0.03, 0.052, 0, { r: [0, 0, 0.6], noCast: true }),
  ]);
  g.add(dog);
  const order = [0, 1, 2, 3, 5, 4];
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const per = 1.4;
    const n = order.length;
    const step = Math.floor(((t / per) % n + n) % n);
    const k = ((t / per) % 1 + 1) % 1;
    const a = spots[order[step]];
    const b = spots[order[(step + 1) % n]];
    // From the kicker's foot to the receiver's, never through either of them.
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / len;
    const uz = (b[1] - a[1]) / len;
    const foot = 0.028;
    const x = a[0] + ux * foot + (b[0] - a[0] - ux * 2 * foot) * smooth(k);
    const z = a[1] + uz * foot + (b[1] - a[1] - uz * 2 * foot) * smooth(k);
    ballMesh.position.set(x, 0.012 + Math.sin(k * Math.PI) * 0.03, z);
    ballMesh.rotation.z = -t * 9;
    players.forEach((p, i) => {
      p.rotation.y = Math.atan2(x - spots[i][0], z - spots[i][1]);
      const kicking = i === order[step] && k < 0.2;
      p.position.y = kicking ? hump(k, 0, 0.2) * 0.01 : 0;
    });
    // The dog runs rings round the game, outside the players and the goals, now and then
    // checking its pace: never across anyone's feet.
    const da = t * 0.9 + Math.sin(t * 0.7) * 0.6;
    const dx = Math.cos(da) * 0.46;
    const dz = 0.03 + Math.sin(da) * 0.28;
    dog.position.set(dx, Math.abs(Math.sin(t * 12)) * 0.006, dz);
    dog.rotation.y = Math.atan2(-Math.cos(da) * 0.28, -Math.sin(da) * 0.46);
  };
  return still(g);
}

/**
 * Rabbits out on the lawn at dusk: six of them, no two the same coat or doing the same thing: one
 * grazing, one sitting up with its ears high listening, one washing its face, two hopping about
 * after each other, a young one at the burrow mouth under a clump of clover. Peg size.
 */
export function placeRabbits() {
  const g = group();
  const COATS = [['#b08a6a', '#8a6a4f'], ['#d8c8b4', '#b8a48c'], ['#7d6a5c', '#5e4e42'], ['#efe6d8', '#d4c6b2'], ['#a08060', '#7a5c40'], ['#c4a484', '#9c7c5c']];
  const rabbit = (coat, dark, pose) => {
    const up = pose === 'up';
    const graze = pose === 'graze';
    const parts = [
      egg(0.03, up ? 0.032 : 0.022, 0.022, coat, up ? -0.006 : 0, up ? 0.036 : 0.024, 0, [0, 0, up ? 1.1 : 0.1]),
      ball(0.009, '#ffffff', up ? -0.03 : -0.03, up ? 0.016 : 0.026, 0, FLAT, 5, 3),
    ];
    const hx = up ? 0.01 : graze ? 0.034 : 0.026;
    const hy = up ? 0.07 : graze ? 0.014 : 0.04;
    parts.push(ball(0.016, coat, hx, hy, 0, null, 6, 5), ball(0.004, '#ffb0c0', hx + 0.016, hy - 0.002, 0, FLAT, 4, 3));
    for (const s of [-1, 1]) {
      parts.push(ball(0.0035, K.ink, hx + 0.01, hy + 0.006, s * 0.011, FLAT, 4, 3));
      const ear = up ? [0, 0.04] : graze ? [-0.02, 0.022] : [-0.016, 0.032];
      parts.push(P(G.sph(1, 5, 4), dark, hx + ear[0] * 0.5, hy + 0.012 + ear[1] * 0.5, s * 0.006, { s: [0.006, 0.02, 0.0045], r: [s * 0.15, 0, up ? 0 : graze ? 1.0 : 0.6], noCast: true }));
    }
    if (!up) parts.push(egg(0.016, 0.008, 0.01, dark, -0.012, 0.008, 0.012), egg(0.016, 0.008, 0.01, dark, -0.012, 0.008, -0.012));
    return parts;
  };
  g.add(...put(rabbit(...COATS[0], 'graze'), -0.15, 0, -0.04, 0.4));
  g.add(...put(rabbit(...COATS[1], 'up'), 0.0, 0, -0.12, -1.2));
  g.add(...put(rabbit(...COATS[2], 'sit'), 0.16, 0, 0.08, 2.4));
  // The burrow under the clover, a young one at its mouth.
  g.add(P(G.dome(0.05, 8, 3), '#79c457', -0.2, 0, 0.14, { s: [1, 0.5, 0.8] }), egg(0.024, 0.012, 0.014, '#3d2b22', -0.16, 0.006, 0.15, [0, 0.4, 0]));
  for (const [x, z] of [[-0.24, 0.12], [-0.19, 0.17], [-0.22, 0.1]]) g.add(ball(0.007, '#fff6e4', x, 0.026, z, FLAT, 4, 3), ball(0.006, '#ff9fc0', x + 0.012, 0.022, z + 0.004, FLAT, 4, 3));
  g.add(...put(rabbit(...COATS[3], 'sit'), -0.14, 0, 0.16, 0.2, 0.7));
  // The two who chase each other in hops.
  const hoppers = [fuse('placeRabbits|a', () => rabbit(...COATS[4], 'sit')), fuse('placeRabbits|b', () => rabbit(...COATS[5], 'sit'))];
  hoppers.forEach((h) => g.add(h));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    hoppers.forEach((h, i) => {
      const a = t * 0.55 - i * 0.7;
      const x = 0.08 + Math.sin(a) * 0.12;
      const z = 0.0 + Math.sin(a * 2) * 0.06;
      const hop = Math.abs(Math.sin(t * 6.5 + i));
      h.position.set(x, hop * 0.022, z);
      h.rotation.set(0, Math.atan2(-Math.cos(a * 2) * 0.12, Math.cos(a) * 0.12), (hop - 0.5) * 0.3);
    });
  };
  return still(g);
}

/**
 * A clipped yew set straight into the grass, the shears' work showing: `seed` picks the cut (a
 * cone, a cone on a cone, an obelisk, a ball on a cone, a drum with a finial, a stack of three
 * discs) and then its height, its girth and its green. A ring of bark mulch round its foot.
 */
export function placeYew({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed * 3 + 1);
  const kind = ((seed | 0) % 6 + 6) % 6;
  const green = pick(Q, ['#2f6b4a', '#3a7d52', '#2a5f44', '#447f4e']);
  const light = pick(Q, ['#4c9460', '#5aa36a']);
  const h = mm(0.16 + Q() * 0.08);
  const r = mm(0.045 + Q() * 0.02);
  g.add(cyl(r * 1.25, r * 1.35, 0.006, 9, '#7a5a40', 0, 0.003, 0));
  if (kind === 0) g.add(P(G.cone(r, h, 8), green, 0, h / 2, 0));
  else if (kind === 1) g.add(P(G.cone(r * 1.1, h * 0.55, 8), green, 0, h * 0.28, 0), P(G.cone(r * 0.75, h * 0.5, 8), light, 0, h * 0.7, 0));
  else if (kind === 2) g.add(P(frustum(r * 1.6, r * 1.6, r * 0.5, r * 0.5, h * 0.9, 0, 0), green), P(G.cone(r * 0.4, h * 0.14, 4), light, 0, h * 0.97, 0, { r: [0, Math.PI / 4, 0] }));
  else if (kind === 3) g.add(P(G.cone(r * 1.05, h * 0.6, 8), green, 0, h * 0.3, 0), stick('#6b4a30', [0, h * 0.55, 0], [0, h * 0.72, 0], 0.01, FLAT), P(G.ico(r * 0.75, 1), light, 0, h * 0.8, 0));
  else if (kind === 4) g.add(cyl(r, r * 1.05, h * 0.55, 9, green, 0, h * 0.275, 0), P(G.dome(r, 9, 3), green, 0, h * 0.55, 0), ball(r * 0.35, light, 0, h * 0.62 + r, 0, null, 6, 4));
  else [1.2, 0.9, 0.6].forEach((k, i) => g.add(cyl(r * k, r * k * 1.05, h * 0.2, 9, i % 2 ? light : green, 0, h * (0.1 + i * 0.3), 0), stick('#6b4a30', [0, h * (0.2 + i * 0.3), 0], [0, h * (0.2 + i * 0.3 + 0.1), 0], 0.008, FLAT)));
  return g;
}

/** A bandsman of the Garde: blue tunic, red trousers with a black stripe, the plumed kepi. */
function bandsman(tunic = '#22305a') {
  return [
    box(0.014, 0.05, 0.016, '#c8283a', -0.009, 0.025, 0), box(0.014, 0.05, 0.016, '#c8283a', 0.009, 0.025, 0),
    cyl(0.018, 0.022, 0.06, 7, tunic, 0, 0.08, 0), box(0.04, 0.006, 0.026, K.white, 0, 0.068, 0, FLAT),
    box(0.03, 0.008, 0.006, gold(), 0, 0.1, 0.018, FLAT),
    ball(0.026, SKIN[0], 0, 0.13, 0, null, 7, 5),
    cyl(0.021, 0.025, 0.03, 8, '#22305a', 0, 0.158, 0, FLAT), cyl(0.022, 0.022, 0.006, 8, '#c8283a', 0, 0.172, 0, FLAT),
    box(0.026, 0.003, 0.014, K.ink, 0, 0.145, 0.024, FLAT), egg(0.007, 0.018, 0.007, '#c8283a', 0, 0.19, 0),
  ];
}

/**
 * The band of the Garde républicaine playing on the steps of the church: a drum major in front
 * who throws his mace up and catches it, two side drums and a big bass drum, two horns, a tuba
 * whose bell sways, cornets raised. They mark time, rank by rank. Facing +z; peg size.
 */
export function placeBand() {
  const g = group();
  const rows = [];
  // Front rank: cornets and horns.
  const front = fuse('placeBand|front', () => [-0.09, -0.03, 0.03, 0.09].flatMap((x, i) => {
    const p = [...bandsman()];
    if (i % 3 === 0) p.push(P(G.tor(0.016, 0.004, 4, 10), gold(), 0, 0.1, 0.03, { noCast: true }), P(G.cone(0.012, 0.02, 8), gold(), 0.012, 0.09, 0.03, { r: [0, 0, -RIGHT], noCast: true }));
    else p.push(stick(gold(), [0, 0.12, 0.02], [0, 0.13, 0.07], 0.006, FLAT), P(G.cone(0.011, 0.02, 8), gold(), 0, 0.133, 0.078, { r: [RIGHT, 0, 0], noCast: true }));
    p.push(stick('#22305a', [0.02, 0.1, 0], [0.006, 0.12, 0.04], 0.01, FLAT), stick('#22305a', [-0.02, 0.1, 0], [-0.006, 0.12, 0.04], 0.01, FLAT));
    return put(p, x, 0, 0);
  }));
  // Middle rank: side drums and the bass drum.
  const mid = fuse('placeBand|mid', () => [[-0.09, 0], [0, 1], [0.09, 0]].flatMap(([x, big]) => {
    const p = [...bandsman()];
    if (big) p.push(cyl(0.04, 0.04, 0.03, 12, K.white, 0, 0.085, 0.03, { r: [0, 0, RIGHT] }), cyl(0.041, 0.041, 0.006, 12, '#c8283a', -0.017, 0.085, 0.03, { r: [0, 0, RIGHT], noCast: true }), cyl(0.041, 0.041, 0.006, 12, '#c8283a', 0.017, 0.085, 0.03, { r: [0, 0, RIGHT], noCast: true }));
    else p.push(cyl(0.022, 0.022, 0.022, 9, gold(), 0, 0.07, 0.032), cyl(0.023, 0.023, 0.004, 9, K.white, 0, 0.082, 0.032, FLAT), ...[-1, 1].map((s) => stick(K.wood, [s * 0.01, 0.09, 0.03], [s * 0.016, 0.1, 0.05], 0.003, FLAT)));
    return put(p, x, 0, -0.07);
  }));
  // Back rank: the tuba and two trombones.
  const back = fuse('placeBand|back', () => [[-0.07, 0], [0, 1], [0.07, 0]].flatMap(([x, tuba]) => {
    const p = [...bandsman()];
    if (tuba) p.push(P(G.tor(0.026, 0.008, 4, 10), gold(), 0, 0.1, 0.022, { noCast: true }), P(turned([[0.008, 0], [0.012, 0.03], [0.034, 0.06], [0.028, 0.062]], 10), gold(), 0.0, 0.12, 0.012, { r: [-0.4, 0, 0], noCast: true }));
    else p.push(stick(gold(), [0, 0.125, 0.02], [0, 0.11, 0.1], 0.004, FLAT), stick(gold(), [0.008, 0.12, 0.02], [0.008, 0.105, 0.09], 0.004, FLAT), P(G.cone(0.012, 0.02, 8), gold(), 0, 0.108, 0.11, { r: [RIGHT + 0.15, 0, 0], noCast: true }));
    return put(p, x, 0, -0.14);
  }));
  g.add(front, mid, back);
  rows.push(front, mid, back);
  // The drum major and his mace.
  const major = fuse('placeBand|major', () => [...bandsman('#1a2448'), stick('#1a2448', [0.02, 0.1, 0], [0.04, 0.15, 0.01], 0.01, FLAT), stick('#1a2448', [-0.02, 0.1, 0], [-0.026, 0.06, 0.01], 0.01, FLAT), box(0.05, 0.008, 0.004, gold(), 0, 0.09, 0.02, { r: [0, 0, 0.6], noCast: true })]);
  major.position.set(0, 0, 0.09);
  g.add(major);
  const mace = live(group());
  mace.add(stick(K.ink, [0, -0.05, 0], [0, 0.05, 0], 0.005, FLAT), ball(0.012, gold(), 0, 0.055, 0, FLAT, 6, 4), ball(0.006, gold(), 0, -0.052, 0, FLAT, 5, 3));
  g.add(mace);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    rows.forEach((r, i) => {
      r.position.y = Math.max(0, Math.sin(t * 6 + i * Math.PI)) * 0.006;
    });
    const c = ((t % 4) + 4) % 4;
    const up = hump(c, 0.4, 1.6);
    mace.position.set(0.04, 0.17 + up * 0.18, 0.1);
    mace.rotation.set(0, 0, c < 1.6 && c > 0.4 ? (c - 0.4) * 9 : 0.3);
  };
  return still(g);
}

/**
 * A trooper of the Garde républicaine on horseback: blue tunic with red facings, white breeches,
 * black boots, the gilt helmet with its black horsehair mane and red plume, the sabre held up.
 * The horse is a bay or a black by the seed, with white socks on some; it tosses its head and
 * swishes its tail. Horse to +x; peg size.
 */
export function placeHorseGuard({ seed = 0 } = {}) {
  const g = group();
  const [coat, dark] = (seed | 0) % 2 ? ['#2a2228', '#141016'] : [K.bay, K.bayDark];
  const h = horse(coat, dark, { socks: (seed | 0) % 3 === 1 ? '#fff6e4' : null });
  g.add(...h.body);
  // Saddle cloth and the rider.
  g.add(box(0.06, 0.004, 0.07, '#22305a', -0.004, 0.166, 0), box(0.062, 0.003, 0.072, gold(), -0.004, 0.163, 0, FLAT));
  const y = 0.168;
  for (const s of [-1, 1]) {
    g.add(box(0.014, 0.034, 0.012, K.white, 0.004, y + 0.0, s * 0.034, { r: [s * 0.3, 0, 0] }), box(0.014, 0.04, 0.014, K.ink, 0.008, y - 0.03, s * 0.04, FLAT));
  }
  g.add(cyl(0.017, 0.021, 0.058, 7, '#22305a', 0, y + 0.034, 0), box(0.006, 0.05, 0.03, '#c8283a', 0.018, y + 0.034, 0, FLAT));
  g.add(ball(0.025, SKIN[seed % 3], 0, y + 0.082, 0, null, 7, 5));
  g.add(P(G.dome(0.027, 8, 3), gold(), 0, y + 0.09, 0, FLAT), box(0.006, 0.012, 0.034, gold(), 0, y + 0.118, 0, FLAT));
  g.add(P(bar([[0.004, y + 0.122, 0], [-0.03, y + 0.11, 0], [-0.05, y + 0.07, 0]], 0.007, { sides: 4 }), K.ink, 0, 0, 0, FLAT));
  g.add(egg(0.006, 0.022, 0.006, '#c8283a', 0.016, y + 0.13, 0.016, [0, 0, -0.2]));
  g.add(stick('#22305a', [0, y + 0.06, 0.02], [0.03, y + 0.05, 0.03], 0.01, FLAT), stick(K.silver, [0.032, y + 0.05, 0.03], [0.036, y + 0.17, 0.03], 0.004, FLAT), box(0.02, 0.004, 0.008, gold(), 0.033, y + 0.052, 0.03, FLAT));
  g.add(stick('#22305a', [0, y + 0.06, -0.02], [0.05, y + 0.03, -0.012], 0.01, FLAT));
  const head = fuse(`placeHorseGuard|head|${coat}`, () => [...h.head, box(0.008, 0.03, 0.03, '#c8283a', 0.03, 0.05, 0, { r: [0, 0, -2.0], noCast: true })]);
  head.position.set(...h.neck);
  g.add(head);
  const tail = live(group(-0.1, 0.13, 0));
  tail.add(P(bar([[0, 0, 0], [-0.014, -0.04, 0], [-0.012, -0.08, 0]], 0.009, { sides: 4 }), dark, 0, 0, 0, FLAT));
  g.add(tail);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed * 1.7;
    head.rotation.z = -0.05 + Math.max(0, Math.sin(t * 0.9)) ** 4 * 0.4;
    tail.rotation.x = Math.sin(t * 2.3) * 0.35 * Math.max(0, Math.sin(t * 0.5));
  };
  return still(g);
}

// ================================================================ the Place d'Italie

const LACQUER = '#d8262f';
const LACQUER_DARK = '#a51b25';

/**
 * The dragon dance come up from the Chinese quarter: one long dragon carried on poles by five
 * dancers in yellow, its great head with horns, goggling eyes and a beard, its body in red and
 * gold scales with a fringe, weaving after the dancer with the pearl on a stick; the drummer
 * beats the big drum at the side and the cymbals clash. They wind a figure of eight. Peg size.
 */
export function placeDragon() {
  const g = group();
  const N = 5;
  const dancer = (i) => {
    const p = [
      box(0.014, 0.05, 0.016, K.ink, -0.009, 0.025, 0), box(0.014, 0.05, 0.016, K.ink, 0.009, 0.025, 0),
      cyl(0.018, 0.022, 0.05, 7, K.yellow, 0, 0.074, 0), box(0.042, 0.008, 0.026, LACQUER, 0, 0.06, 0, FLAT),
      ball(0.025, SKIN[i % 3], 0, 0.118, 0, null, 7, 5),
      stick(K.yellow, [0.02, 0.09, 0], [0.006, 0.13, 0.01], 0.01, FLAT), stick(K.yellow, [-0.02, 0.09, 0], [-0.006, 0.13, 0.01], 0.01, FLAT),
      stick(K.woodDark, [0, 0.1, 0.012], [0, 0.2, 0.0], 0.006, FLAT),
    ];
    if (i === 0) {
      // The head: a red box of a skull, a gold snout, the jaw open, eyes, horns, a white beard.
      p.push(box(0.07, 0.06, 0.08, LACQUER, 0, 0.23, 0.02), box(0.06, 0.026, 0.05, gold(), 0, 0.22, 0.075), box(0.056, 0.012, 0.05, LACQUER_DARK, 0, 0.196, 0.07, { r: [0.35, 0, 0] }));
      for (const s of [-1, 1]) {
        p.push(ball(0.014, K.paper, s * 0.028, 0.258, 0.05, FLAT, 6, 4), ball(0.007, K.ink, s * 0.03, 0.26, 0.062, FLAT, 4, 3));
        p.push(stick(gold(), [s * 0.02, 0.26, 0.0], [s * 0.04, 0.31, -0.04], 0.008, FLAT), ball(0.007, gold(), s * 0.04, 0.31, -0.04, FLAT, 4, 3));
        p.push(box(0.01, 0.04, 0.03, '#2fb85a', s * 0.04, 0.24, 0.0, { r: [0, 0, s * 0.5], noCast: true }));
      }
      p.push(egg(0.03, 0.02, 0.012, K.paper, 0, 0.19, 0.05), ball(0.01, K.pink, 0, 0.21, 0.1, FLAT, 5, 3));
    } else {
      const last = i === N - 1;
      p.push(P(G.cyl(last ? 0.012 : 0.032, 0.035, 0.11, 8), LACQUER, 0, 0.21, 0, { r: [RIGHT, 0, 0] }));
      for (let k = 0; k < 3; k++) p.push(P(G.cone(0.012, 0.022, 4), gold(), 0, 0.245, -0.035 + k * 0.035, FLAT));
      for (const s of [-1, 1]) p.push(box(0.004, 0.022, 0.1, gold(), s * 0.034, 0.182, 0, FLAT));
      if (last) p.push(P(G.cone(0.03, 0.05, 6), gold(), 0, 0.21, -0.075, { r: [-RIGHT, 0, 0], noCast: true }));
    }
    return p;
  };
  const figures = Array.from({ length: N }, (_, i) => {
    const f = fuse(`placeDragon|${i}`, () => dancer(i));
    g.add(f);
    return f;
  });
  const pearl = fuse('placeDragon|pearl', () => [
    ...folk(LACQUER, { head: SKIN[1], hat: K.ink, legs: K.ink, arms: [[1, 0.0, 0.06, 0.02]] }),
    stick(K.woodDark, [0.023, 0.14, 0.02], [0.023, 0.24, 0.04], 0.005, FLAT), ball(0.022, gold(), 0.023, 0.26, 0.045, FLAT, 8, 6),
  ]);
  g.add(pearl);
  // The drum on its stand, the drummer and the cymbals, at the side.
  g.add(cyl(0.05, 0.05, 0.06, 12, LACQUER, 0.0, 0.08, 0.3, { r: [RIGHT, 0, 0] }), cyl(0.052, 0.052, 0.006, 12, '#f4ead2', 0, 0.08, 0.333, { r: [RIGHT, 0, 0], noCast: true }));
  for (const s of [-1, 1]) g.add(stick(K.woodDark, [s * 0.04, 0, 0.3], [s * 0.03, 0.06, 0.3], 0.008, FLAT));
  g.add(...put(folk(K.yellow, { head: SKIN[2], hat: LACQUER, legs: K.ink }), 0.0, 0, 0.39, Math.PI));
  const sticks = live(group(0, 0.1, 0.36));
  sticks.add(stick(K.woodDark, [0.02, 0, 0], [0.02, 0.0, -0.03], 0.005, FLAT), stick(K.woodDark, [-0.02, 0, 0], [-0.02, 0.0, -0.03], 0.005, FLAT));
  g.add(sticks);
  g.add(...put(folk('#2fb85a', { head: SKIN[0], legs: K.ink, arms: [[1, -0.012, 0.0, 0.03], [-1, 0.012, 0.0, 0.03]] }), 0.1, 0, 0.36, Math.PI + 0.6));
  const cymbals = [live(cyl(0.02, 0.02, 0.003, 9, gold(), 0, 0, 0, { r: [0, 0, RIGHT], noCast: true })), live(cyl(0.02, 0.02, 0.003, 9, gold(), 0, 0, 0, { r: [0, 0, RIGHT], noCast: true }))];
  cymbals.forEach((c) => g.add(c));
  span(g, [[-0.34, 0, -0.2], [0.34, 0.32, 0.2]]);
  // An oval walked at an even pace (so the dancers keep their spacing round the ends and the
  // body never crosses itself): a table of arc length round it, looked up by distance.
  const oval = (a) => [Math.sin(a) * 0.26, Math.cos(a) * 0.14];
  const STEPS = 240;
  const arc = [0];
  for (let k = 1; k <= STEPS; k++) {
    const [x0, z0] = oval(((k - 1) / STEPS) * TAU);
    const [x1, z1] = oval((k / STEPS) * TAU);
    arc.push(arc[k - 1] + Math.hypot(x1 - x0, z1 - z0));
  }
  const LOOP = arc[STEPS];
  const at = (d) => {
    const m = ((d % LOOP) + LOOP) % LOOP;
    let k = 1;
    while (arc[k] < m) k++;
    return oval(((k - 1 + (m - arc[k - 1]) / (arc[k] - arc[k - 1])) / STEPS) * TAU);
  };
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const d0 = t * 0.09;
    const place = (f, d, lift) => {
      const [x, z] = at(d);
      const [x2, z2] = at(d + 0.01);
      f.position.set(x, lift, z);
      f.rotation.y = Math.atan2(x2 - x, z2 - z);
    };
    place(pearl, d0 + 0.13, Math.abs(Math.sin(t * 5)) * 0.008);
    figures.forEach((f, i) => place(f, d0 - i * 0.1, Math.max(0, Math.sin(t * 4 - i * 0.9)) * 0.035));
    sticks.rotation.x = Math.abs(Math.sin(t * 6)) * 0.6;
    const clash = Math.abs(Math.sin(t * 3));
    cymbals[0].position.set(0.1 + 0.004 + clash * 0.02, 0.1, 0.33);
    cymbals[1].position.set(0.1 - 0.004 - clash * 0.02, 0.1, 0.33);
  };
  return still(g);
}

/**
 * A string of red lanterns between two lacquered posts with gilt caps: seven of them, no two the
 * same size, each with a gold rim top and bottom and a red tassel, swinging a little out of step.
 * Along X, `length` long; peg size.
 */
export function placeLanterns({ length = 0.8, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 11);
  const H = 0.36;
  for (const s of [-1, 1]) {
    const x = (s * length) / 2;
    g.add(cyl(0.012, 0.014, H, 6, LACQUER, x, H / 2, 0), cyl(0.018, 0.02, 0.012, 6, K.stoneDark, x, 0.006, 0), P(G.cone(0.018, 0.03, 6), gold(), x, H + 0.015, 0, FLAT));
  }
  const n = 7;
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const k = i / 12;
    pts.push([-length / 2 + k * length, H - 0.01 - Math.sin(k * Math.PI) * 0.06, 0]);
  }
  g.add(P(bar(pts, 0.002, { sides: 3 }), K.ink, 0, 0, 0, FLAT));
  const lights = [];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / (n + 1);
    const x = -length / 2 + k * length;
    const y = H - 0.01 - Math.sin(k * Math.PI) * 0.06;
    const r = mm(0.022 + Q() * 0.012);
    const lan = live(group(x, y, 0));
    lan.add(stick(K.ink, [0, 0, 0], [0, -0.018, 0], 0.002, FLAT));
    lan.add(P(G.sph(1, 8, 6), glow(LACQUER, '#ff5a3a', 0.35), 0, -0.018 - r, 0, { s: [r, r * 0.85, r], noCast: true }));
    lan.add(cyl(r * 0.55, r * 0.55, 0.006, 8, gold(), 0, -0.018 - r * 0.15, 0, FLAT), cyl(r * 0.55, r * 0.55, 0.006, 8, gold(), 0, -0.018 - r * 1.85, 0, FLAT));
    lan.add(box(0.004, 0.02, 0.004, '#ffcb47', 0, -0.03 - r * 2, 0, FLAT));
    lan.userData.k = Q() * 6;
    g.add(lan);
    lights.push(lan);
  }
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    lights.forEach((l) => {
      l.rotation.z = Math.sin(t * 1.4 + l.userData.k) * 0.12;
      l.rotation.x = Math.sin(t * 1.1 + l.userData.k * 1.3) * 0.08;
    });
  };
  return still(g);
}

/**
 * A noodle stall: a cart under a red and gold awning with a lantern, the big pot steaming, bowls
 * stacked, the cook in his white cap pulling a skein of noodles out to his arms' length and back;
 * two customers on stools slurping from their bowls. And, sitting up on the edge of the counter
 * by the pot in a chef's toque of his own, a small grey rat with a fine nose, sniffing the steam
 * (a nod to a certain Parisian cook). Counter along X, customers to +z; peg size.
 */
export function placeNoodles() {
  const g = group();
  // The cart.
  g.add(box(0.3, 0.08, 0.1, LACQUER, 0, 0.05, 0), box(0.31, 0.008, 0.12, K.wood, 0, 0.094, 0.004));
  g.add(box(0.3, 0.012, 0.002, gold(), 0, 0.07, 0.051, FLAT), box(0.12, 0.04, 0.002, '#f4ead2', 0, 0.045, 0.051, FLAT));
  for (const x of [-0.12, 0.12]) g.add(cyl(0.012, 0.012, 0.01, 8, K.ink, x, 0.01, 0.052, { r: [RIGHT, 0, 0] }));
  // Posts and awning, scalloped edge, the lantern.
  for (const x of [-0.14, 0.14]) g.add(stick(K.woodDark, [x, 0.1, -0.045], [x, 0.3, -0.045], 0.007, FLAT));
  g.add(P(ridgeRoof(0.16, 0.34, 0.04), LACQUER, 0, 0.3, 0.0, { r: [0, RIGHT, 0] }));
  for (let i = 0; i < 8; i++) g.add(ball(0.012, i % 2 ? gold() : K.yellow, -0.15 + i * 0.043, 0.296, 0.08, { s: [1, 0.6, 0.4], noCast: true }));
  const lan = live(group(0.15, 0.29, 0.07));
  lan.add(stick(K.ink, [0, 0, 0], [0, -0.02, 0], 0.002, FLAT), P(G.sph(1, 8, 6), glow(LACQUER, '#ff5a3a', 0.35), 0, -0.042, 0, { s: [0.022, 0.026, 0.022], noCast: true }), box(0.004, 0.018, 0.004, K.yellow, 0, -0.078, 0, FLAT));
  g.add(lan);
  // The pot and its steam, bowls, chopsticks in a pot, a bottle.
  g.add(cyl(0.036, 0.032, 0.05, 10, K.silverDark, -0.07, 0.123, -0.01), cyl(0.037, 0.037, 0.004, 10, K.silver, -0.07, 0.149, -0.01, FLAT), cyl(0.032, 0.032, 0.002, 10, '#f3d9a0', -0.07, 0.146, -0.01, FLAT));
  const steam = [0, 1, 2].map((i) => {
    const p = live(ball(0.014, mat('#ffffff', { transparent: true, opacity: 0.55, depthWrite: false }), -0.07, 0.17, -0.01, FLAT, 6, 4));
    g.add(p);
    return p;
  });
  for (let i = 0; i < 4; i++) g.add(cyl(0.018, 0.012, 0.012, 9, i % 2 ? K.paper : '#cfe0ff', 0.06, 0.104 + i * 0.008, -0.02, FLAT));
  g.add(cyl(0.008, 0.008, 0.024, 6, LACQUER_DARK, 0.1, 0.11, -0.03), stick(K.wood, [0.1, 0.12, -0.03], [0.102, 0.14, -0.03], 0.003, FLAT), stick(K.wood, [0.098, 0.12, -0.03], [0.094, 0.142, -0.032], 0.003, FLAT));
  g.add(cyl(0.007, 0.009, 0.034, 6, '#5c3a1e', 0.125, 0.115, 0.02, FLAT));
  // The cook behind, his arms out and in with the skein.
  g.add(...put(gent(K.white, { head: SKIN[1], hat: null, legs: K.ink, shirt: K.white, arms: [] }), 0.0, 0, -0.1, 0));
  g.add(cyl(0.024, 0.02, 0.026, 8, K.white, 0, 0.167, -0.1, FLAT));
  const arms = [-1, 1].map((s) => {
    const a = live(group(s * 0.02, 0.104, -0.1));
    a.add(stick(K.white, [0, 0, 0], [s * 0.03, -0.01, 0.04], 0.01, FLAT), ball(0.007, SKIN[1], s * 0.03, -0.01, 0.04, FLAT, 5, 3));
    g.add(a);
    return a;
  });
  const skein = live(box(1, 0.004, 0.006, '#f3d9a0', 0, 0.094, -0.06, FLAT));
  g.add(skein);
  // Two on stools, bowls up, chopsticks going.
  for (const [x, c, sk] of [[-0.08, K.blue, 0], [0.07, '#2fb85a', 2]]) {
    g.add(cyl(0.02, 0.016, 0.004, 8, K.wood, x, 0.07, 0.1), stick(K.woodDark, [x, 0, 0.1], [x, 0.068, 0.1], 0.008, FLAT));
    g.add(...put(folk(c, { head: SKIN[sk], sit: true, legs: K.ink, drop: 0.06, arms: [[1, -0.01, 0.01, -0.03], [-1, 0.01, 0.01, -0.03]] }), x, 0.072, 0.1, Math.PI));
    g.add(cyl(0.016, 0.01, 0.012, 8, K.paper, x, 0.15, 0.07, FLAT));
  }
  // The rat in the toque.
  const rat = fuse('placeNoodles|rat', () => [
    egg(0.014, 0.018, 0.012, '#8d8fa0', 0, 0.018, 0, [-0.3, 0, 0]),
    egg(0.01, 0.009, 0.014, '#8d8fa0', 0, 0.038, 0.01), ball(0.004, '#ff9fc4', 0, 0.038, 0.024, FLAT, 4, 3),
    ...[-1, 1].map((s) => P(G.cyl(0.007, 0.007, 0.002, 8), '#c9a0b0', s * 0.009, 0.048, 0.004, { r: [RIGHT, 0, 0], noCast: true })),
    cyl(0.008, 0.009, 0.012, 7, K.white, 0, 0.054, 0.002, FLAT), ball(0.011, K.white, 0, 0.066, 0.002, FLAT, 6, 4),
    P(bar([[0, 0.006, -0.01], [0.0, 0.002, -0.03], [0.02, 0.002, -0.045]], 0.002, { sides: 3 }), '#c9a0b0', 0, 0, 0, FLAT),
  ]);
  rat.position.set(-0.02, 0.098, 0.035);
  rat.rotation.y = -0.6;
  g.add(rat);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const pull = 0.5 + 0.5 * Math.sin(t * 2.4);
    arms.forEach((a, i) => {
      a.rotation.y = (i ? -1 : 1) * pull * 0.9;
    });
    skein.scale.x = 0.03 + pull * 0.09;
    steam.forEach((p, i) => {
      const k = (t * 0.5 + i / 3) % 1;
      p.position.set(-0.07 + Math.sin(t + i * 2) * 0.01, 0.16 + k * 0.1, -0.01);
      p.scale.setScalar(0.6 + k * 1.1);
    });
    rat.rotation.x = Math.max(0, Math.sin(t * 3.1)) ** 3 * -0.35;
    lan.rotation.z = Math.sin(t * 1.3) * 0.12;
  };
  return still(g);
}

/**
 * The cinema on the square: an art-deco front in cream with a stepped crown, a tall fin of
 * coloured glass edged with bulbs, a canopy whose rim of lamps chases round, three poster frames
 * (shapes and colours, no titles), glass doors lit from inside, the cashier in her booth, a queue
 * with popcorn, and an usherette at the door. Front to +z; peg size (about 1.1 wide).
 */
export function placeCinema() {
  const g = group();
  const W = 1.1;
  const D = 0.3;
  const H = 0.62;
  const cream = '#f4e6c8';
  const shade = '#e2cfa8';
  const lit = glow('#ffe2a0', '#ffb347', 0.6);
  // The block, set back in steps toward the top, with a dark body behind its openings.
  // The body stops short of the pierced front (no two faces in one plane); dark panels behind
  // the windows read as the unlit house within.
  g.add(box(W - 0.004, H, D - 0.026, cream, 0, H / 2, -(D + 0.026) / 2));
  for (const x of [-0.42, -0.3, 0.3, 0.42]) g.add(box(0.07, 0.24, 0.003, '#3d2b35', x, 0.42, -0.0225, FLAT));
  // A string course round three sides, and the back: stage door, its lamp, downpipes, vents.
  g.add(box(W + 0.008, 0.014, D - 0.02, shade, 0, 0.27, -D / 2 - 0.008));
  g.add(box(0.11, 0.17, 0.012, '#7a2a35', 0.25, 0.085, -D - 0.002), box(0.13, 0.012, 0.03, shade, 0.25, 0.18, -D - 0.012), ball(0.008, lit, 0.33, 0.16, -D - 0.008, FLAT, 4, 3));
  g.add(box(0.13, 0.04, 0.03, shade, 0.25, 0.005, -D - 0.015));
  for (const x of [-0.5, 0.06]) g.add(cyl(0.008, 0.008, H, 6, '#8d7b62', x, H / 2, -D - 0.008, { noCast: true }));
  for (const x of [-0.36, -0.18]) g.add(box(0.1, 0.06, 0.004, shade, x, 0.4, -D - 0.002, FLAT), box(0.086, 0.008, 0.006, '#8d7b62', x, 0.39, -D - 0.004, FLAT), box(0.086, 0.008, 0.006, '#8d7b62', x, 0.41, -D - 0.004, FLAT));
  g.add(box(0.12, 0.05, 0.08, '#b7a78c', -0.34, H + 0.05, -D + 0.07), cyl(0.02, 0.02, 0.06, 8, '#b7a78c', 0.38, H + 0.05, -D + 0.06));
  g.add(P(pierced(W, H, 0.02, [
    [0, 0.006, 0.42, 0.165, 0],
    ...[-0.42, -0.3, 0.3, 0.42].map((x) => [x, 0.3, 0.06, 0.2, 1]),
  ]), cream, 0, 0, -0.02));
  g.add(box(W + 0.03, 0.02, D + 0.03, shade, 0, H, -D / 2), box(W * 0.7, 0.08, D * 0.8, cream, 0, H + 0.05, -D / 2), box(W * 0.7 + 0.02, 0.012, D * 0.8 + 0.02, shade, 0, H + 0.09, -D / 2), box(W * 0.36, 0.07, D * 0.6, cream, 0, H + 0.13, -D / 2));
  for (const x of [-0.53, -0.18, 0.18, 0.53]) g.add(box(0.03, H, 0.01, shade, x, H / 2, 0.004));
  // The fin: coloured glass between two cream edges, bulbs up both edges.
  const fz = 0.03;
  g.add(box(0.03, 0.5, 0.14, cream, 0.0, H + 0.02, fz, {}));
  for (const [y, c] of [[0.46, '#ff5a7a'], [0.56, '#ffcb47'], [0.66, '#3fc0d8'], [0.76, '#9b7be0'], [0.86, '#ff8a3c']]) g.add(box(0.034, 0.08, 0.1, glow(c, c, 0.35), 0, y, fz, FLAT));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.add(ball(0.006, lit, s * 0.018, 0.42 + i * 0.055, fz + 0.072, FLAT, 4, 3));
  // The canopy over the doors and its chasing lamps.
  g.add(box(0.7, 0.05, 0.16, cream, 0, 0.21, 0.08), box(0.72, 0.012, 0.17, '#c8283a', 0, 0.24, 0.08));
  const bulbs = [];
  for (let i = 0; i < 18; i++) {
    const m = live(ball(0.007, lit, -0.34 + i * 0.04, 0.2, 0.162, FLAT, 4, 3));
    g.add(m);
    bulbs.push(m);
  }
  // The doors lit inside, the posters either side.
  g.add(box(0.4, 0.15, 0.004, lit, 0, 0.085, -0.016, FLAT));
  for (const x of [-0.1, 0, 0.1]) g.add(box(0.008, 0.16, 0.008, gold(), x, 0.08, -0.008, FLAT));
  [[-0.36, '#27376b', K.yellow, K.red], [0.36, '#2f8f66', K.pink, K.paper], [-0.47, '#c8283a', '#ffcb47', K.ink]].forEach(([x, bg, a, b], i) => {
    const px = i === 2 ? 0.47 : x;
    g.add(box(0.085, 0.13, 0.008, gold(), px, 0.1, 0.004), box(0.07, 0.115, 0.01, bg, px, 0.1, 0.004));
    g.add(ball(0.022, a, px, 0.12, 0.01, { s: [1, 1, 0.2], noCast: true }), box(0.05, 0.012, 0.012, b, px, 0.07, 0.008, { r: [0, 0, i * 0.4], noCast: true }));
  });
  // The cashier's booth, the cashier.
  g.add(box(0.1, 0.1, 0.08, '#c8283a', -0.27, 0.05, 0.08), box(0.08, 0.05, 0.002, glass(), -0.27, 0.12, 0.121, FLAT), P(G.dome(0.055, 8, 3), gold(), -0.27, 0.15, 0.08), box(0.1, 0.005, 0.085, gold(), -0.27, 0.15, 0.08, FLAT));
  g.add(ball(0.02, SKIN[0], -0.27, 0.125, 0.08, FLAT, 6, 4), ball(0.014, '#c8873a', -0.27, 0.142, 0.074, FLAT, 5, 3));
  // The queue and the usherette.
  const queue = [[-0.18, 0.2, K.violet, 0], [-0.08, 0.24, K.teal, 1], [0.02, 0.27, K.orange, 2], [0.12, 0.28, K.blue, 0], [0.22, 0.27, '#f4ead2', 1]];
  queue.forEach(([x, z, c, sk], i) => {
    if (i % 2) g.add(...put(lady(c, { head: SKIN[sk], hair: i === 1 ? K.ink : '#c8873a', gloves: SKIN[sk], arms: [[1, -0.01, -0.03, 0.02], [-1, 0.01, -0.04, 0.01]] }), x, 0, z, -RIGHT - 0.3));
    else g.add(...put(folk(c, { head: SKIN[sk], hat: i === 2 ? K.ink : null, arms: [[1, 0.0, -0.01, 0.03]] }), x, 0, z, -RIGHT - 0.3));
  });
  g.add(box(0.018, 0.024, 0.014, '#ffffff', -0.165, 0.105, 0.225), box(0.019, 0.025, 0.004, K.red, -0.165, 0.105, 0.232, FLAT), ball(0.01, '#fff1b0', -0.165, 0.12, 0.225, FLAT, 5, 3));
  const usher = fuse('placeCinema|usher', () => [...folk('#c8283a', { head: SKIN[2], hat: '#c8283a', legs: K.ink, arms: [[1, 0.03, 0.0, 0.02]] }), cyl(0.006, 0.006, 0.03, 6, K.ink, 0.05, 0.08, 0.02, { r: [0, 0, RIGHT], noCast: true }), ball(0.007, lit, 0.068, 0.08, 0.02, FLAT, 4, 3)]);
  usher.position.set(0.24, 0, 0.1);
  g.add(usher);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const head = Math.floor(t * 8) % 3;
    bulbs.forEach((b, i) => {
      b.visible = i % 3 !== head;
    });
    usher.rotation.y = -0.4 + Math.sin(t * 0.5) * 0.4;
  };
  return still(g);
}
