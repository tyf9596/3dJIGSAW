// The small things of the faces of level "west" of Paris (prefix west). See docs/paris-faces.md.
//
// Every export is a prop builder. Each belongs to one place of the third level (the Étoile, the
// Isle of Swans, the Bois de Boulogne, La Défense, the couturier's table, the Parc André-Citroën),
// each has something going on, and whatever moves is a plain function of env.t and env.since,
// marked live or fused; the rest merges into its tile.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, turned, bar, polySlab, roundedRect, slab, squareDome } from '../../kit.js';
import {
  fuse, live, ghost, personParts, SKIN, smooth, hump, clamp01, sinceOf, cycle, span, STILL, dice, lerp, along, pathLength, dogParts,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);

function rng(seed) {
  let a = (Math.imul((seed | 0) + 31, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];

const K = {
  stone: '#efe0c0', stoneShade: '#dcc9a2', stoneDark: '#c4ae86', cream: '#fff6e4', paper: '#fffaf0',
  iron: '#4b3f52', night: '#3d2b35', tyre: '#2e2633', navy: '#27376b', navyDark: '#1d2850',
  red: '#e4483c', blue: '#3a6fd4', yellow: '#ffcb47', pink: '#ff8fb0', orange: '#ff9a3c', violet: '#9b7be0', teal: '#2fb8a8',
  green: '#2fb85a', greenDark: '#1f6e4e', leaf: '#3fb85a', leafDark: '#2a9a4a', wood: '#c9925e', woodDark: '#96603a',
  glass: '#bfe6f2', glassDark: '#5d7b9a', silver: '#cfd6e2', silverDark: '#9aa5b8', bronze: '#a8743f', bronzeDark: '#7d5530',
  water: '#8fdcf2', hull: '#fffaf0',
};
const BRIGHT = [K.red, K.blue, K.yellow, K.pink, K.teal, K.orange, K.violet];
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const pane = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });
const waterMat = () => mat('#a9e6f7', { emissive: '#63c2e6', emissiveIntensity: 0.35, transparent: true, opacity: 0.85 });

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
function folk(body, { head = SKIN[0], hat = null, hair = null, arms = [], sit = false, legs = body, drop = 0.03 } = {}) {
  const parts = [];
  const top = sit ? 0.07 : 0.092;
  if (sit) {
    parts.push(cyl(0.02, 0.028, 0.07, 6, body, 0, 0.035, 0), ball(0.031, head, 0, 0.1, 0, null, 7, 5));
    parts.push(box(0.044, 0.018, 0.04, legs, 0, 0.009, 0.036));
    if (drop > 0) parts.push(box(0.04, drop, 0.014, legs, 0, -drop / 2, 0.049));
  } else {
    parts.push(cyl(0.02, 0.03, 0.092, 6, body, 0, 0.046, 0), ball(0.031, head, 0, 0.122, 0, null, 7, 5));
  }
  const hy = top + 0.03;
  if (hair) parts.push(P(G.dome(0.033, 7, 3), hair, 0, hy + 0.002, -0.004, FLAT));
  if (hat) parts.push(cyl(0.034, 0.034, 0.014, 7, hat, 0, top + 0.061, 0, FLAT));
  for (const [side, dx, dy, dz] of arms) {
    const sh = [side * 0.023, top - 0.012, 0];
    parts.push(stick(body, sh, [sh[0] + dx, sh[1] + dy, sh[2] + dz], 0.011, FLAT));
  }
  return parts;
}

const still = (g) => {
  g.userData.tick(STILL, 0);
  return g;
};

// ================================================================ the Étoile

/**
 * A sightseeing coach pulled up at the kerb, nose toward +X: a long cream body with a sweep of
 * colour down its flank, tinted windows in a band, the panoramic roof, big mirrors hung forward
 * like ears. The door is open; the guide stands by it with her umbrella up so that her party can
 * find her, one of them is still on the step, one photographs the arch and one has the map
 * upside down. `seed` deals the livery and the party.
 */
export function westCoach({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const add = (...m) => g.add(...m);
  const L = 0.24;
  const W = 0.07;
  const H = 0.082;
  const band = pick(Q, [K.teal, K.red, K.blue, K.violet]);
  const body = K.cream;
  const tint = '#41567a';
  const hl = L / 2;
  const hw = W / 2;
  // The body on its wheels: a lower skirt, the window band, the roof; the nose sloped back.
  add(box(L - 0.01, 0.034, W, body, -0.005, 0.026, 0));
  add(P(frustum(0.03, W, 0.012, W - 0.006, 0.05), body, hl - 0.018, 0.043, 0, { r: [0, 0, -0.42] }));
  add(box(L - 0.03, 0.03, W - 0.002, tint, -0.012, 0.058, 0, FLAT));
  for (let i = 0; i < 6; i++) add(box(0.005, 0.03, W + 0.001, body, -hl + 0.02 + i * 0.038, 0.058, 0, FLAT));
  add(box(L - 0.012, 0.012, W, body, -0.006, 0.079, 0));
  add(box(L - 0.07, 0.004, W - 0.024, '#9fd8ea', -0.02, 0.0865, 0, FLAT));
  add(box(0.05, 0.01, W - 0.03, K.silver, -0.07, 0.09, 0));
  // The windscreen, the grille, the lamps, the sweep of livery and the number-less plate.
  add(box(0.004, 0.034, W - 0.008, tint, hl - 0.004, 0.06, 0, { r: [0, 0, -0.34], noCast: true }));
  add(box(0.003, 0.01, W - 0.02, K.silverDark, hl - 0.006, 0.022, 0, FLAT));
  for (const sz of [-1, 1]) add(box(0.004, 0.008, 0.012, K.yellow, hl - 0.006, 0.026, sz * (hw - 0.01), FLAT));
  for (const sz of [-1, 1]) {
    add(P(bar([[-hl + 0.01, 0.03, sz * (hw + 0.001)], [-0.02, 0.026, sz * (hw + 0.001)], [0.05, 0.05, sz * (hw + 0.001)], [hl - 0.025, 0.05, sz * (hw + 0.001)]], 0.004, { sides: 4 }), band, 0, 0, 0, FLAT));
    // The mirrors on their long arms, forward of the windscreen.
    add(P(bar([[hl - 0.03, 0.075, sz * hw], [hl + 0.006, 0.08, sz * (hw + 0.01)], [hl + 0.012, 0.064, sz * (hw + 0.01)]], 0.0016, { sides: 3 }), K.night, 0, 0, 0, FLAT));
    add(box(0.004, 0.016, 0.008, K.night, hl + 0.013, 0.058, sz * (hw + 0.01), FLAT));
  }
  for (const x of [-hl + 0.04, hl - 0.05]) {
    for (const sz of [-1, 1]) {
      add(cyl(0.015, 0.015, 0.01, 10, K.tyre, x, 0.015, sz * (hw - 0.003), { r: [RIGHT, 0, 0] }));
      add(cyl(0.007, 0.007, 0.011, 6, K.silver, x, 0.015, sz * (hw - 0.002), { r: [RIGHT, 0, 0], noCast: true }));
    }
  }
  // The door open on the kerb side (+z), its step, and the luggage hatch up behind it.
  const dx = hl - 0.05;
  add(box(0.026, 0.05, 0.002, K.night, dx, 0.038, hw + 0.001, FLAT));
  add(box(0.003, 0.048, 0.014, tint, dx + 0.016, 0.038, hw + 0.008, { r: [0, 0.6, 0], noCast: true }));
  add(box(0.026, 0.004, 0.012, K.silverDark, dx, 0.008, hw + 0.006, FLAT));
  add(box(0.05, 0.003, 0.026, band, -0.05, 0.05, hw + 0.012, { r: [-1.1, 0, 0], noCast: true }));
  add(box(0.044, 0.022, 0.026, '#e9a23b', -0.05, 0.011, hw + 0.022, { r: [0, 0.15, 0] }), box(0.03, 0.03, 0.02, '#c84b6a', -0.022, 0.015, hw + 0.03, { r: [0, -0.2, 0] }));
  add(box(0.004, 0.012, 0.004, K.iron, -0.022, 0.036, hw + 0.03, FLAT));
  // The party.
  const coats = [...BRIGHT].sort(() => Q() - 0.5);
  const S = 0.46;
  // The guide, umbrella high.
  const gx = dx + 0.03;
  const gz = hw + 0.05;
  add(...put(folk(K.navy, { head: SKIN[1], hair: '#3d2b35', arms: [[1, 0.004, 0.06, 0.004]] }), gx, 0, gz, -0.6, S));
  const brolly = live(group(gx + 0.016, 0, gz + 0.006));
  brolly.add(stick(K.night, [0, 0.07, 0], [0, 0.17, 0], 0.003, FLAT));
  const canopy = coats[0];
  brolly.add(P(G.cone(0.034, 0.018, 8), canopy, 0, 0.17, 0), P(G.cone(0.034, 0.018, 8), K.paper, 0, 0.168, 0, { s: [0.55, 1.02, 0.55], noCast: true }));
  brolly.add(ball(0.004, K.yellow, 0, 0.181, 0, FLAT));
  add(brolly);
  // Still on the step, holding the rail.
  add(...put(folk(coats[1], { head: SKIN[0], arms: [[-1, -0.012, 0.0, -0.02]] }), dx, 0.008, hw + 0.012, 0.2, S));
  // Photographing the arch: turned away, the camera up.
  add(...put(folk(coats[2], { head: SKIN[2], hat: K.yellow, arms: [[1, -0.01, 0.024, -0.03], [-1, 0.01, 0.024, -0.03]] }), -0.01, 0, hw + 0.07, Math.PI - 0.4, S));
  add(box(0.018, 0.012, 0.01, K.night, -0.003, 0.074, hw + 0.05, FLAT));
  // The map the wrong way up, held wide.
  const mapper = live(group(0.07, 0, hw + 0.085));
  mapper.add(...put(folk(coats[3], { head: SKIN[0], arms: [[1, 0.006, 0.02, 0.03], [-1, -0.006, 0.02, 0.03]] }), 0, 0, 0, 0, S));
  mapper.add(box(0.05, 0.034, 0.002, K.paper, 0, 0.066, 0.028, { r: [-0.4, 0, 0], noCast: true }), box(0.024, 0.016, 0.003, '#8fd17a', 0.008, 0.068, 0.029, { r: [-0.4, 0, 0], noCast: true }), box(0.012, 0.022, 0.003, '#8fdcf2', -0.014, 0.066, 0.029, { r: [-0.4, 0, 0], noCast: true }));
  add(mapper);
  g.userData.tick = (env, ph = 0) => {
    brolly.rotation.y = env.t * 0.8 + ph;
    brolly.position.y = Math.abs(Math.sin(env.t * 1.7 + ph)) * 0.008;
    mapper.rotation.y = Math.sin(env.t * 0.5 + ph) * 0.6;
  };
  return still(g);
}

/** A racing cyclist, nose toward +X, about 0.06 long, in a jersey of `shirt`; `up` out of the saddle. */
function riderParts(shirt, { head = SKIN[0], helmet = K.paper, shorts = K.night, frame = K.silver, up = false } = {}) {
  const lean = up ? -0.15 : -0.9;
  return [
    P(G.tor(0.013, 0.0016, 3, 7), K.tyre, -0.022, 0.0146, 0, FLAT),
    P(G.tor(0.013, 0.0016, 3, 7), K.tyre, 0.022, 0.0146, 0, FLAT),
    P(bar([[-0.022, 0.0146, 0], [-0.006, 0.036, 0], [0.016, 0.035, 0], [0.022, 0.0146, 0]], 0.0013, { sides: 3 }), frame, 0, 0, 0, FLAT),
    P(bar([[-0.006, 0.036, 0], [0, 0.016, 0], [0.016, 0.035, 0]], 0.0013, { sides: 3 }), frame, 0, 0, 0, FLAT),
    P(bar([[0.026, 0.033, -0.008], [0.022, 0.04, -0.008], [0.022, 0.04, 0.008], [0.026, 0.033, 0.008]], 0.0012, { sides: 3 }), K.night, 0, 0, 0, FLAT),
    // The body bent low over the bars, the legs, the helmet like a drop.
    cyl(0.0068, 0.0082, 0.032, 5, shirt, up ? 0.0 : 0.004, up ? 0.055 : 0.047, 0, { r: [0, 0, lean] }),
    box(0.012, 0.012, 0.014, shorts, -0.006, 0.039, 0, FLAT),
    stick(shorts, [-0.004, 0.036, 0.005], [0.004, 0.022, 0.006], 0.005, FLAT),
    stick(shorts, [-0.004, 0.036, -0.005], [-0.006, 0.02, -0.006], 0.005, FLAT),
    stick(shirt, [0.006, 0.054, 0.006], [0.022, 0.041, 0.008], 0.0035, FLAT),
    stick(shirt, [0.006, 0.054, -0.006], [0.022, 0.041, -0.008], 0.0035, FLAT),
    ball(0.0075, head, up ? 0.012 : 0.02, up ? 0.072 : 0.06, 0, FLAT, 5, 3),
    P(G.sph(1, 5, 3), helmet, up ? 0.01 : 0.018, up ? 0.077 : 0.065, 0, { s: [0.012, 0.006, 0.0085], noCast: true }),
  ];
}

/**
 * The last lap of the great race round the Étoile: a pack of riders on the outer lane of the
 * ring (`r`), the yellow jersey at the head of it, the polka dots and the green close behind,
 * the team colours bunched up, one rider out of the saddle trying to get away, a straggler
 * dropping back, and the camera motorbike riding alongside with the cameraman turned round.
 * They ride the way the traffic goes.
 */
export function westPeloton({ r = 0.69 } = {}) {
  const g = group();
  const ring = live(group());
  g.add(ring);
  // Places on the ring as [angle behind the leader, lane out from r], and who rides there.
  const PACK = [
    [0, 0, K.yellow, { helmet: K.yellow }],
    [0.085, -0.02, K.paper, { helmet: K.red, shorts: K.red }],
    [0.09, 0.022, K.green, {}],
    [0.17, -0.012, K.red, { head: SKIN[2], frame: K.blue }],
    [0.265, 0.016, K.orange, { frame: K.night }],
  ];
  const dotty = (parts) => {
    // red dots on the climber's white jersey
    for (const [dx, dy, dz] of [[0.002, 0.052, 0.007], [0.008, 0.046, -0.007], [-0.004, 0.044, 0.007]]) parts.push(ball(0.0024, K.red, dx, dy, dz, FLAT, 4, 3));
    return parts;
  };
  const place = (parts, a, lane) => put(parts, Math.sin(-a) * (r + lane), 0, Math.cos(-a) * (r + lane), -a);
  const pack = fuse(`westPeloton|pack|${r}`, () => PACK.slice(1).flatMap(([a, lane, shirt, o], i) => {
    const parts = riderParts(shirt, o);
    if (i === 0) dotty(parts);
    return place(parts, a, lane);
  }));
  const leader = fuse('westPeloton|leader', () => riderParts(K.yellow, { helmet: K.yellow }));
  const breaker = fuse('westPeloton|breaker', () => riderParts(K.violet, { up: true, head: SKIN[1] }));
  const straggler = fuse('westPeloton|straggler', () => riderParts('#c84b6a', { head: SKIN[0], frame: K.night }));
  // The camera bike: a motorbike, its rider, and the cameraman facing back with the camera on his shoulder.
  const moto = fuse('westPeloton|moto', () => [
    P(G.tor(0.014, 0.004, 4, 10), K.tyre, -0.026, 0.017, 0, FLAT),
    P(G.tor(0.014, 0.004, 4, 10), K.tyre, 0.028, 0.017, 0, FLAT),
    box(0.05, 0.02, 0.022, K.silver, 0, 0.03, 0),
    box(0.02, 0.016, 0.03, K.paper, 0.02, 0.044, 0),
    box(0.03, 0.008, 0.02, K.night, -0.012, 0.045, 0, FLAT),
    ...put(folk(K.navy, { head: SKIN[0], hat: K.paper }), 0.004, 0.034, 0, RIGHT, 0.42),
    ...put(folk(K.red, { head: SKIN[1], arms: [[1, 0.0, 0.03, 0.0]] }), -0.022, 0.044, 0, -RIGHT, 0.42),
    box(0.03, 0.016, 0.014, K.night, -0.034, 0.1, 0.012, FLAT),
    cyl(0.006, 0.006, 0.01, 6, K.silverDark, -0.052, 0.1, 0.012, { r: [0, 0, RIGHT], noCast: true }),
  ]);
  ring.add(pack, leader, breaker, straggler, moto);
  const at = (fig, a, lane, bob = 0) => {
    fig.position.set(Math.sin(-a) * (r + lane), bob, Math.cos(-a) * (r + lane));
    fig.rotation.y = -a;
  };
  g.userData.tick = (env, ph = 0) => {
    // The whole bunch goes round; within it the breakaway surges and is caught, the straggler sags back.
    ring.rotation.y = env.t * 0.45 + ph;
    const surge = 0.5 + 0.5 * Math.sin(env.t * 0.7 + ph);
    at(leader, 0, 0, 0);
    at(breaker, -0.05 - surge * 0.09, 0.03, Math.abs(Math.sin(env.t * 9)) * 0.003);
    at(straggler, 0.36 + (0.5 + 0.5 * Math.sin(env.t * 0.43 + 1)) * 0.12, -0.012);
    at(moto, 0.07 + Math.sin(env.t * 0.5) * 0.02, 0.065);
  };
  return still(g);
}

/**
 * The traffic policeman of the Étoile on his white drum: dark blue tunic, white gloves and
 * sleeves, the képi; one hand held up flat to stop a lane, the other sweeping the next one on,
 * the whistle at his lips. Every few seconds he turns smartly to face the next avenue.
 */
export function westGendarme() {
  const g = group();
  // The drum, striped, with a little step.
  g.add(cyl(0.05, 0.054, 0.012, 12, K.paper, 0, 0.006, 0));
  g.add(cyl(0.046, 0.05, 0.03, 12, K.paper, 0, 0.027, 0));
  g.add(cyl(0.047, 0.047, 0.008, 12, K.red, 0, 0.026, 0, FLAT));
  g.add(cyl(0.05, 0.048, 0.006, 12, K.silver, 0, 0.045, 0));
  g.add(box(0.03, 0.012, 0.022, K.silver, 0, 0.006, 0.058));
  const man = live(group(0, 0.048, 0));
  const Y = 0.9;
  man.add(...put([
    cyl(0.02, 0.026, 0.05, 7, K.navyDark, 0, 0.025, 0),
    cyl(0.022, 0.021, 0.046, 7, K.navy, 0, 0.072, 0),
    box(0.046, 0.006, 0.03, K.paper, 0, 0.056, 0, FLAT),
    stick(K.paper, [0.012, 0.094, 0.0], [-0.004, 0.056, 0.02], 0.004, FLAT),
    ball(0.024, SKIN[0], 0, 0.118, 0, null, 7, 5),
    cyl(0.021, 0.025, 0.026, 8, K.navy, 0, 0.144, -0.002),
    cyl(0.022, 0.022, 0.004, 8, K.red, 0, 0.134, -0.002, FLAT),
    box(0.03, 0.004, 0.016, K.night, 0, 0.133, 0.022, { r: [0.25, 0, 0], noCast: true }),
    box(0.01, 0.005, 0.012, K.silver, 0, 0.11, 0.025, FLAT),
  ], 0, 0, 0, 0, Y));
  // The stopping hand, up and flat, and the sweeping arm on a shoulder pivot.
  man.add(...put([stick(K.navy, [-0.024, 0.088, 0], [-0.03, 0.14, 0.006], 0.011, FLAT), box(0.014, 0.018, 0.006, K.paper, -0.031, 0.152, 0.008, FLAT)], 0, 0, 0, 0, Y));
  const arm = group(0.024 * Y, 0.088 * Y, 0);
  arm.add(...put([stick(K.navy, [0, 0, 0], [0.04, -0.01, 0.01], 0.011, FLAT), stick(K.paper, [0.038, -0.01, 0.01], [0.052, -0.012, 0.014], 0.012, FLAT)], 0, 0, 0, 0, Y));
  man.add(arm);
  g.add(man);
  g.userData.tick = (env, ph = 0) => {
    const turn = Math.floor((env.t + ph * 3) / 4);
    const into = ((env.t + ph * 3) % 4) / 4;
    man.rotation.y = (turn + smooth(into / 0.08)) * (TAU / 6);
    arm.rotation.y = -0.4 - Math.sin(env.t * 4 + ph) * 0.6;
    arm.rotation.z = 0.25;
  };
  return still(g);
}

/**
 * Who is up on the terrace of the arch, in two groups that keep to its two ends: a child on her
 * father's shoulders pointing down the avenues, a couple taking their picture at arm's length,
 * an old gentleman with a guidebook, and a girl leaning on the parapet with her chin in her
 * hands. Built about the arch's own middle, its terrace `w` wide and `d` long (along local Z).
 */
export function westRoofTourists({ d = 0.8, w = 0.4 } = {}) {
  const g = group();
  const S = 0.62;
  const ez = d / 2 - 0.05;
  // At the north end: father and child, the old gentleman.
  const dad = live(group(0.1, 0, -ez));
  dad.add(...put(folk(K.blue, { head: SKIN[1], arms: [[1, 0.0, 0.04, 0.0], [-1, 0.0, 0.04, 0.0]] }), 0, 0, 0, Math.PI, S));
  dad.add(...put(folk(K.pink, { head: SKIN[1], hair: '#7c4a2e', arms: [[1, 0.004, 0.02, 0.045]] }), 0, 0.07, 0.014, Math.PI, S * 0.62));
  g.add(dad);
  g.add(...put(folk('#2f5d57', { head: SKIN[0], hat: '#e9d6b0', arms: [[1, 0.004, 0.01, 0.03], [-1, -0.004, 0.01, 0.03]] }), -0.1, 0, -ez + 0.02, Math.PI + 0.7, S));
  g.add(box(0.03, 0.022, 0.004, K.red, -0.105, 0.064, -ez - 0.012, { r: [-0.6, 0.7, 0], noCast: true }));
  // At the south end: the selfie and the dreamer at the parapet.
  const pair = live(group(-0.08, 0, ez));
  pair.add(...put(folk(K.yellow, { head: SKIN[0], arms: [[1, 0.012, 0.05, -0.03]] }), 0, 0, 0, Math.PI, S));
  pair.add(...put(folk(K.red, { head: SKIN[2], hair: '#3d2b35', arms: [[-1, -0.01, 0.0, -0.01]] }), 0.035, 0, 0.002, Math.PI, S));
  pair.add(stick(K.night, [-0.012, 0.09, -0.02], [-0.02, 0.13, -0.07], 0.003, FLAT), box(0.012, 0.018, 0.003, K.night, -0.02, 0.134, -0.073, FLAT));
  g.add(pair);
  g.add(...put(folk(K.violet, { head: SKIN[1], hair: '#e9a23b', arms: [[1, 0.0, 0.03, 0.03], [-1, 0.0, 0.03, 0.03]] }), 0.11, 0, ez, 0, S));
  g.userData.tick = (env, ph = 0) => {
    dad.rotation.y = Math.sin(env.t * 0.4 + ph) * 0.5;
    pair.position.y = Math.abs(Math.sin(env.t * 0.9 + ph)) * 0.004;
    pair.rotation.y = Math.sin(env.t * 0.3 + ph) * 0.25;
  };
  return still(g);
}

/**
 * Under the great arch, round the flame: two wreaths of laurel on their easels, one with a
 * tricolour sash, and a small spray of red flowers laid flat on the slab. The flame itself is the
 * arch's own; this keeps a little way off it (inner radius `r`).
 */
export function westWreaths({ r = 0.075 } = {}) {
  const g = group();
  [[-1, K.leafDark, true], [1, K.leaf, false]].forEach(([side, leaf, sash]) => {
    const z = side * (r + 0.03);
    const parts = [
      stick(K.woodDark, [-0.012, 0, 0.012], [0, 0.07, 0], 0.004, FLAT),
      stick(K.woodDark, [0.012, 0, 0.012], [0, 0.07, 0], 0.004, FLAT),
      stick(K.woodDark, [0, 0, -0.014], [0, 0.07, 0], 0.004, FLAT),
      P(G.tor(0.026, 0.009, 5, 12), leaf, 0, 0.058, 0.002, { r: [-0.15, 0, 0] }),
    ];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      parts.push(ball(0.008, i % 2 ? K.leafDark : K.leaf, Math.cos(a) * 0.026, 0.058 + Math.sin(a) * 0.026, 0.008, FLAT, 4, 3));
    }
    if (sash) {
      parts.push(box(0.008, 0.04, 0.003, K.blue, -0.008, 0.03, 0.012, { r: [0, 0, 0.12], noCast: true }));
      parts.push(box(0.008, 0.042, 0.003, K.paper, 0, 0.03, 0.012, FLAT));
      parts.push(box(0.008, 0.04, 0.003, K.red, 0.008, 0.03, 0.012, { r: [0, 0, -0.12], noCast: true }));
    } else {
      for (let i = 0; i < 5; i++) parts.push(ball(0.006, K.red, Math.cos(i * 0.6 + 3.6) * 0.026, 0.058 + Math.sin(i * 0.6 + 3.6) * 0.026, 0.012, FLAT, 4, 3));
    }
    g.add(...put(parts, 0, 0, z, side > 0 ? -RIGHT : RIGHT));
  });
  // The spray of flowers on the slab, at the foot of the flame.
  for (let i = 0; i < 5; i++) g.add(stick(K.leafDark, [r - 0.01, 0.004, (i - 2) * 0.006], [r + 0.03, 0.004, (i - 2) * 0.01], 0.003, FLAT), ball(0.006, i % 2 ? K.red : '#ff5d6c', r + 0.032, 0.006, (i - 2) * 0.01, FLAT, 4, 3));
  return g;
}

// ================================================================ the Isle of Swans

/** A hull outline in the board plane, bow toward +X: `l` long, `w` wide, `bow` how far the bow narrows. */
function hullPts(l, w, bow = 0.08, stern = 0.02) {
  const hl = l / 2;
  const hw = w / 2;
  return [
    [hl, 0], [hl - bow * 0.35, hw * 0.62], [hl - bow, hw], [-hl + stern, hw], [-hl, hw * 0.7],
    [-hl, -hw * 0.7], [-hl + stern, -hw], [hl - bow, -hw], [hl - bow * 0.35, -hw * 0.62],
  ].map(([x, z]) => [mm(x), mm(z)]);
}
const hullGeo = (key, pts, y0, h) => geo(`westHull|${key}|${y0}|${h}`, () => polySlab(pts, y0, h, true));

/**
 * A péniche that people live on, moored along the quay, bow toward +X. Its hold has become a
 * long glazed living room under a roof that is all garden: planters of lavender and tomatoes,
 * a little olive tree in a tub, a sunflower taller than anyone, two deckchairs with somebody
 * asleep under a straw hat, a string of bunting from the wheelhouse to a pole at the bow, and
 * the dinghy hung up at the stern. The stove pipe smokes, the bunting stirs and the hat rises
 * and falls with the sleeper's breathing. Floats: its origin lies on the water.
 */
export function westPeniche({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const add = (...m) => g.add(...m);
  const L = 0.44;
  const W = 0.085;
  const [hullC, trim, room] = pick(Q, [['#2f5d57', '#e4483c', '#fff1d6'], ['#27376b', '#ffcb47', '#fdeee0'], ['#7a2f3f', '#2fb8a8', '#fff6e4']]);
  // The hull, a gunwale of a second colour, the deck.
  add(P(hullGeo('hb', hullPts(L, W, 0.07, 0.012), -0.022, 0.044), hullC));
  add(P(hullGeo('hbTrim', hullPts(L + 0.004, W + 0.004, 0.072, 0.012), 0.018, 0.008), trim, 0, 0, 0, FLAT));
  add(P(hullGeo('hbDeck', hullPts(L - 0.008, W - 0.008, 0.066, 0.012), 0.026, 0.002), K.wood, 0, 0, 0, FLAT));
  // The long room with its windows, under the roof garden.
  const RX = -0.03;
  const RL = 0.26;
  add(box(RL, 0.04, W - 0.024, room, RX, 0.048, 0));
  for (let i = 0; i < 7; i++) {
    const x = RX - RL / 2 + 0.022 + i * 0.036;
    for (const sz of [-1, 1]) add(box(0.022, 0.022, 0.002, pane(), x, 0.05, sz * ((W - 0.024) / 2 + 0.001), FLAT));
  }
  add(box(RL + 0.012, 0.006, W - 0.012, K.woodDark, RX, 0.071, 0));
  // The garden on the roof: planters along both sides with lavender and with tomatoes on canes.
  for (const sz of [-1, 1]) {
    add(box(RL - 0.02, 0.012, 0.014, '#b7683f', RX, 0.08, sz * 0.026));
    for (let i = 0; i < 7; i++) {
      const x = RX - RL / 2 + 0.02 + i * 0.036;
      if (sz < 0) {
        add(P(G.cone(0.009, 0.022, 5), '#8a6fd6', x, 0.097, -0.026, FLAT), stick(K.leafDark, [x, 0.086, -0.026], [x, 0.094, -0.026], 0.006, FLAT));
      } else if (i % 2 === 0) {
        add(stick(K.woodDark, [x, 0.086, 0.026], [x, 0.122, 0.026], 0.002, FLAT));
        add(ball(0.009, K.leaf, x, 0.1, 0.026, FLAT, 5, 3), ball(0.0045, K.red, x + 0.006, 0.098, 0.031, FLAT, 4, 3), ball(0.004, K.red, x - 0.004, 0.106, 0.032, FLAT, 4, 3));
      } else {
        add(ball(0.008, '#5fae58', x, 0.092, 0.026, FLAT, 5, 3));
      }
    }
  }
  // The olive tree in its tub, the sunflower, the deckchairs and the sleeper.
  add(cyl(0.012, 0.009, 0.016, 7, '#d2a35a', RX + 0.1, 0.082, 0), stick(K.woodDark, [RX + 0.1, 0.09, 0], [RX + 0.102, 0.13, 0.002], 0.004, FLAT));
  add(P(G.ico(0.022, 0), '#8fae6a', RX + 0.1, 0.142, 0, { s: [1, 0.75, 1] }), P(G.ico(0.014, 0), '#a5c07e', RX + 0.11, 0.152, 0.008, { s: [1, 0.8, 1], noCast: true }));
  add(stick('#4f9a3c', [RX - 0.11, 0.08, 0.026], [RX - 0.108, 0.17, 0.026], 0.003, FLAT));
  add(cyl(0.014, 0.014, 0.004, 10, '#ffcb47', RX - 0.106, 0.172, 0.03, { r: [1.2, 0, 0], noCast: true }), cyl(0.007, 0.007, 0.005, 8, '#7c4a2e', RX - 0.106, 0.172, 0.032, { r: [1.2, 0, 0], noCast: true }));
  const stripes = pick(Q, [[K.blue, K.paper], [K.red, K.paper], [K.teal, K.yellow]]);
  for (const [cx, k] of [[RX - 0.05, 0], [RX + 0.02, 1]]) {
    add(box(0.03, 0.003, 0.03, stripes[k], cx, 0.088, 0, { r: [0, 0, 0.5], noCast: true }));
    add(box(0.03, 0.003, 0.026, stripes[1 - k], cx + 0.022, 0.081, 0, { r: [0, 0, -0.1], noCast: true }));
    add(stick(K.woodDark, [cx - 0.01, 0.074, -0.014], [cx + 0.02, 0.1, -0.014], 0.003, FLAT), stick(K.woodDark, [cx - 0.01, 0.074, 0.014], [cx + 0.02, 0.1, 0.014], 0.003, FLAT));
  }
  // The sleeper in the first chair, the straw hat over the face.
  add(...put([cyl(0.016, 0.018, 0.05, 6, K.teal, 0, 0.025, 0), ball(0.019, SKIN[1], 0, 0.06, 0, null, 6, 4), box(0.034, 0.012, 0.03, '#f2d39a', 0.03, 0.006, 0)], RX - 0.05, 0.088, 0, 0, 1, 0, -1.05));
  const hat = live(group(RX - 0.08, 0.104, 0));
  hat.add(cyl(0.022, 0.022, 0.003, 9, '#e9c46a', 0, 0, 0, FLAT), cyl(0.012, 0.014, 0.01, 8, '#e9c46a', 0, 0.006, 0, FLAT), cyl(0.0125, 0.0125, 0.003, 8, K.red, 0, 0.004, 0, FLAT));
  hat.rotation.z = 0.9;
  add(hat);
  // The wheelhouse aft, its stove pipe, the dinghy at the stern on two davits.
  const WX = -L / 2 + 0.05;
  add(box(0.05, 0.05, W - 0.02, room, WX, 0.052, 0), box(0.056, 0.006, W - 0.012, trim, WX, 0.08, 0));
  for (const sz of [-1, 1]) add(box(0.03, 0.022, 0.002, pane(), WX, 0.06, sz * ((W - 0.02) / 2 + 0.001), FLAT));
  add(box(0.002, 0.022, 0.04, pane(), WX + 0.026, 0.06, 0, FLAT));
  add(cyl(0.004, 0.004, 0.04, 5, K.iron, WX - 0.01, 0.1, 0.018, FLAT));
  for (const sz of [-1, 1]) add(P(bar([[-L / 2 + 0.01, 0.03, sz * 0.02], [-L / 2 - 0.012, 0.075, sz * 0.02], [-L / 2 - 0.026, 0.07, sz * 0.02]], 0.002, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
  add(P(hullGeo('hbDinghy', hullPts(0.06, 0.026, 0.02, 0.004), 0, 0.012), K.paper, -L / 2 - 0.026, 0.05, 0, { r: [0, RIGHT, 0] }));
  add(box(0.024, 0.004, 0.02, K.orange, -L / 2 - 0.026, 0.06, 0, FLAT));
  // The bunting from the wheelhouse roof to a pole at the bow.
  add(stick(K.woodDark, [L / 2 - 0.05, 0.026, 0], [L / 2 - 0.05, 0.13, 0], 0.004, FLAT));
  const flags = fuse(`westPeniche|bunting|${L}`, () => {
    const parts = [];
    const a = [WX + 0.02, 0.086];
    const b = [L / 2 - 0.05, 0.128];
    for (let i = 1; i < 12; i++) {
      const k = i / 12;
      const x = lerp(a[0], b[0], k);
      const y = lerp(a[1], b[1], k) - Math.sin(k * Math.PI) * 0.016;
      parts.push(P(G.cone(0.006, 0.014, 3), BRIGHT[i % BRIGHT.length], x, y - 0.008, 0, { r: [Math.PI, 0, 0], s: [1, 1, 0.3], noCast: true }));
    }
    parts.push(P(bar([[a[0], a[1], 0], [lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5) - 0.016, 0], [b[0], b[1], 0]], 0.0008, { sides: 3 }), K.night));
    return parts;
  });
  add(flags);
  // A tabby on the foredeck, watching the water; mooring lines to the quay side (-z).
  add(P(G.sph(1, 6, 4), '#e39a4c', L / 2 - 0.085, 0.036, -0.014, { s: [0.016, 0.011, 0.01] }), ball(0.008, '#e39a4c', L / 2 - 0.07, 0.045, -0.018, FLAT));
  for (const sz of [-1, 1]) add(P(G.cone(0.003, 0.006, 3), '#e39a4c', L / 2 - 0.07, 0.054, -0.018 + sz * 0.004, FLAT));
  const tail = live(stick('#c8803c', [0, 0, 0], [-0.02, 0.01, 0], 0.003, FLAT));
  tail.position.set(L / 2 - 0.1, 0.034, -0.014);
  add(tail);
  for (const x of [-L / 2 + 0.03, L / 2 - 0.04]) add(P(bar([[x, 0.03, -W / 2], [x + 0.01, 0.0, -W / 2 - 0.03], [x + 0.016, 0.07, -W / 2 - 0.06]], 0.0015, { sides: 3 }), '#d9c6a0', 0, 0, 0, FLAT));
  const smoke = live(group(WX - 0.01, 0.12, 0.018));
  smoke.add(ball(0.008, mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false }), 0, 0, 0, FLAT), ball(0.011, mat('#ffffff', { transparent: true, opacity: 0.55, depthWrite: false }), 0.006, 0.02, 0, FLAT));
  add(ghost(smoke));
  g.userData.tick = (env, ph = 0) => {
    g.position.y = Math.sin(env.t * 1.3 + ph) * 0.0025;
    g.rotation.x = Math.sin(env.t * 0.9 + ph) * 0.012;
    flags.rotation.x = Math.sin(env.t * 2.1 + ph) * 0.08;
    hat.position.y = 0.104 + Math.sin(env.t * 1.4 + ph) * 0.0025;
    tail.rotation.y = Math.sin(env.t * 2.5 + ph) * 0.8;
    const u = (env.t * 0.35 + ph) % 1;
    smoke.position.set(WX - 0.01 - u * 0.03, 0.12 + u * 0.05, 0.018);
    smoke.scale.setScalar(0.6 + u * 0.9);
  };
  return still(g);
}
westPeniche.level = 'water';

/**
 * Anglers on the quay, their lines over the edge toward +z where the water lies `drop` below.
 * seed 0: an old man on a folding stool with his rod in a rest, a keepnet down in the water, a
 * thermos, and a heron standing a little way off waiting for its share. seed 1: a father and a
 * child sharing one rod, the bucket between them, a cat with its nose in the bucket. The floats
 * bob; now and then one goes under and the rod tip dips.
 */
export function westFishers({ seed = 0, drop = 0.076, reach = 0.16 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = -drop;
  const tip = [0.0, 0.13, reach * 0.7];
  const floatAt = [0.01, W + 0.004, reach];
  const rod = live(group(0, 0.06, -0.01));
  const line = live(group());
  const float = live(group(floatAt[0], floatAt[1], floatAt[2]));
  float.add(ball(0.006, K.red, 0, 0.004, 0, FLAT, 5, 3), ball(0.005, K.paper, 0, -0.002, 0, FLAT, 5, 3));
  const lineMesh = P(G.box(0.0012, 1, 0.0012), K.paper, 0, 0, 0, FLAT);
  line.add(lineMesh);
  let heron = null;
  let cat = null;
  if (seed % 2 === 0) {
    // The stool, the old man, the rod rest.
    add(stick(K.iron, [-0.014, 0, -0.04], [0.014, 0.04, -0.012], 0.003, FLAT), stick(K.iron, [0.014, 0, -0.04], [-0.014, 0.04, -0.012], 0.003, FLAT));
    add(box(0.036, 0.004, 0.026, '#3f9a80', 0, 0.041, -0.026));
    add(...put(folk('#7a8f4e', { head: SKIN[0], hat: '#5d4a3a', sit: true, drop: 0.035, arms: [[1, -0.006, -0.01, 0.03], [-1, 0.006, -0.01, 0.03]] }), 0, 0.044, -0.03, 0));
    add(stick(K.iron, [0.03, 0, 0.0], [0.03, 0.05, 0.004], 0.003, FLAT), box(0.012, 0.004, 0.006, K.iron, 0.03, 0.05, 0.004, FLAT));
    add(cyl(0.008, 0.008, 0.03, 7, '#3a6fd4', -0.036, 0.015, -0.01), cyl(0.0082, 0.0082, 0.006, 7, K.silver, -0.036, 0.032, -0.01, FLAT));
    add(box(0.04, 0.022, 0.024, '#5aa0a0', 0.05, 0.011, -0.04), box(0.04, 0.004, 0.024, '#3f8080', 0.05, 0.024, -0.04, FLAT));
    // The keepnet hanging down into the water from the quay edge.
    add(P(bar([[-0.03, 0.0, 0.04], [-0.034, -0.03, 0.05], [-0.03, W + 0.004, 0.06]], 0.0015, { sides: 3 }), K.night, 0, 0, 0, FLAT));
    add(P(G.tor(0.014, 0.0015, 3, 10), K.night, -0.03, W + 0.006, 0.07, { r: [RIGHT, 0, 0], noCast: true }));
    // The heron: grey, long-legged, its neck drawn in, waiting.
    heron = live(group(0.12, 0, 0.01));
    heron.add(
      stick('#e9b44c', [-0.004, 0, 0], [-0.003, 0.05, 0], 0.003, FLAT), stick('#e9b44c', [0.004, 0, 0.002], [0.003, 0.05, 0], 0.003, FLAT),
      P(G.sph(1, 6, 4), '#9aa5b8', 0, 0.066, 0, { s: [0.018, 0.017, 0.032], r: [-0.4, 0, 0] }),
      P(G.sph(1, 5, 4), '#6f7690', 0, 0.066, -0.016, { s: [0.016, 0.012, 0.022], r: [-0.6, 0, 0], noCast: true }),
      stick('#e8ecf3', [0, 0.078, 0.014], [0, 0.098, 0.012], 0.008, FLAT),
      ball(0.009, '#e8ecf3', 0, 0.104, 0.014, FLAT, 5, 4),
      box(0.003, 0.003, 0.018, '#3d2b35', 0, 0.108, 0.008, { r: [-0.3, 0, 0], noCast: true }),
      box(0.004, 0.005, 0.026, '#e9b44c', 0, 0.102, 0.03, FLAT),
    );
    add(heron);
  } else {
    // Father and child on the quay edge, one rod between them, the bucket and the cat.
    add(...put(folk('#3a6fd4', { head: SKIN[2], arms: [[1, -0.006, -0.01, 0.034], [-1, 0.006, -0.01, 0.034]] }), -0.02, 0, -0.03, 0));
    add(...put(folk(K.yellow, { head: SKIN[2], hat: K.red, arms: [[-1, 0.016, 0.0, 0.03]] }), 0.03, 0, -0.01, 0, 0.62));
    add(cyl(0.014, 0.011, 0.024, 8, '#2fb8a8', 0.07, 0.012, -0.02), P(G.tor(0.012, 0.0012, 3, 8, Math.PI), K.iron, 0.07, 0.024, -0.02, { noCast: true }));
    add(cyl(0.012, 0.012, 0.002, 8, K.water, 0.07, 0.022, -0.02, FLAT));
    cat = live(group(0.1, 0, -0.03));
    cat.add(
      P(G.sph(1, 6, 4), K.night, 0, 0.018, 0, { s: [0.022, 0.014, 0.012] }),
      ball(0.01, K.night, -0.022, 0.03, 0, FLAT),
      P(G.cone(0.004, 0.008, 3), K.night, -0.024, 0.042, 0.005, FLAT), P(G.cone(0.004, 0.008, 3), K.night, -0.024, 0.042, -0.005, FLAT),
      stick(K.night, [0.02, 0.02, 0], [0.034, 0.05, 0.004], 0.004, FLAT),
      ...[[-0.012, 0.005], [-0.012, -0.005], [0.012, 0.005], [0.012, -0.005]].map(([x, z]) => stick(K.night, [x, 0, z], [x, 0.012, z], 0.004, FLAT)),
    );
    add(cat);
  }
  rod.add(stick(K.woodDark, [0, 0, 0], [tip[0], tip[1] - 0.06, tip[2] + 0.01], 0.004, FLAT));
  rod.add(cyl(0.006, 0.006, 0.006, 6, K.silver, 0, 0.01, 0.01, { r: [RIGHT, 0, 0], noCast: true }));
  add(rod, line, float);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const rodTip = new THREE.Vector3(tip[0], tip[1] - 0.06, tip[2] + 0.01);
  g.userData.tick = (env, ph = 0) => {
    const c = (env.t + ph * 4) % 9;
    const bite = hump(c, 6, 7.2);
    float.position.y = floatAt[1] + Math.sin(env.t * 2.4 + ph) * 0.002 - bite * 0.012;
    rod.rotation.x = bite * 0.25;
    a.copy(rodTip).applyEuler(rod.rotation).add(rod.position);
    b.copy(float.position);
    lineMesh.scale.y = Math.max(0.001, a.distanceTo(b));
    line.position.copy(a).add(b).multiplyScalar(0.5);
    line.quaternion.setFromUnitVectors(UP, b.sub(a).normalize());
    if (heron) heron.rotation.y = -0.5 + bite * 0.6 + Math.sin(env.t * 0.3 + ph) * 0.1;
    if (cat) {
      const dip = hump((env.t + ph * 3) % 7, 2, 5);
      cat.rotation.z = -dip * 0.5;
      cat.position.x = 0.1 - dip * 0.012;
    }
  };
  return still(g);
}

/**
 * A rowing four on the reach, bow toward +X: a needle of a shell, four rowers in one kit
 * swinging together, their oars sweeping out and dipping in time, the cox in the stern calling
 * the stroke. It holds its place, surging a little with each stroke. Floats.
 */
export function westFour({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const kit = pick(Q, [K.red, K.blue, K.violet]);
  const L = 0.34;
  const boat = live(group());
  boat.add(P(hullGeo('scull', hullPts(L, 0.028, 0.12, 0.08), -0.008, 0.02), K.paper));
  boat.add(P(hullGeo('scullStripe', hullPts(L + 0.002, 0.03, 0.12, 0.08), 0.004, 0.004), kit, 0, 0, 0, FLAT));
  boat.add(box(0.03, 0.004, 0.02, K.woodDark, 0.13, 0.013, 0, FLAT), box(0.03, 0.004, 0.02, K.woodDark, -0.13, 0.013, 0, FLAT));
  const seats = [0.075, 0.025, -0.025, -0.075];
  // The cox, small, at the stern, facing forward.
  boat.add(...put(folk(K.yellow, { head: SKIN[1], hat: K.navy, sit: true, drop: 0, arms: [[1, 0.0, 0.03, 0.01]] }), -0.12, 0.006, 0, RIGHT, 0.45));
  g.add(boat);
  // Each rower and the oar pivot together; even rowers row to +z, odd to -z (a sweep boat).
  const crew = seats.map((x, i) => {
    const r = live(group(x, 0.012, 0));
    r.add(...put([
      cyl(0.016, 0.02, 0.04, 6, kit, 0, 0.02, 0),
      ball(0.017, SKIN[i % 3], 0, 0.052, 0, null, 6, 4),
      P(G.dome(0.018, 6, 3), K.paper, 0, 0.056, 0, FLAT),
      box(0.04, 0.012, 0.022, K.navy, 0.02, 0.006, 0),
    ], 0, 0, 0, 0, 0.75));
    boat.add(r);
    const side = i % 2 ? -1 : 1;
    const oar = live(group(x, 0.02, side * 0.016));
    oar.add(stick(K.woodDark, [0, 0, 0], [0, 0, side * 0.11], 0.0035, FLAT));
    oar.add(box(0.008, 0.002, 0.026, kit, 0, 0, side * 0.11, FLAT));
    oar.add(stick(K.night, [0, 0, 0], [0, 0.004, -side * 0.02], 0.003, FLAT));
    boat.add(oar);
    return { r, oar, side };
  });
  // Riggers, the iron arms that carry the oarlocks out from the hull.
  seats.forEach((x, i) => {
    const side = i % 2 ? -1 : 1;
    boat.add(stick(K.silverDark, [x - 0.008, 0.014, side * 0.008], [x, 0.022, side * 0.018], 0.002, FLAT), stick(K.silverDark, [x + 0.008, 0.014, side * 0.008], [x, 0.022, side * 0.018], 0.002, FLAT));
  });
  g.userData.tick = (env, ph = 0) => {
    const a = ((env.t * 1.6 + ph) * TAU) / 2.2;
    const sweep = Math.sin(a);
    const lift = Math.cos(a);
    for (const { r, oar, side } of crew) {
      oar.rotation.y = side * sweep * 0.5;
      oar.rotation.x = side * (lift > 0 ? -0.04 : 0.12) * Math.abs(lift);
      r.rotation.z = sweep * 0.35;
    }
    boat.position.x = Math.sin(a - 0.6) * 0.008;
    boat.position.y = Math.sin(env.t * 1.5 + ph) * 0.002;
  };
  return still(g);
}
westFour.level = 'water';

// ================================================================ the Bois de Boulogne

/** The shell of a wooden rowing boat, bow toward +X, about 0.17 long: hull, gunwale, thwarts. */
function skiffParts(hullC, trim) {
  return [
    P(hullGeo('skiff', hullPts(0.17, 0.064, 0.05, 0.01), -0.014, 0.03), hullC),
    P(hullGeo('skiffRim', hullPts(0.174, 0.068, 0.052, 0.01), 0.014, 0.004), trim, 0, 0, 0, FLAT),
    P(hullGeo('skiffIn', hullPts(0.156, 0.05, 0.044, 0.008), 0.0165, 0.001), K.wood, 0, 0, 0, FLAT),
    box(0.012, 0.004, 0.052, K.woodDark, 0.035, 0.012, 0, FLAT),
    box(0.012, 0.004, 0.056, K.woodDark, -0.02, 0.012, 0, FLAT),
    box(0.024, 0.004, 0.044, K.woodDark, -0.062, 0.012, 0, FLAT),
  ];
}

/**
 * The hired boats of the lake, bow toward +X, each another story. kind 'family': mother at the
 * oars, a child in the bow trailing a hand in the water, the baby in a sun hat in the stern; the
 * oars dip in time. kind 'dog': nobody aboard but the dog, standing on the bow seat and barking
 * at the shore, one oar shipped and the other floating loose alongside; the boat turns slowly
 * where the wind has taken it. Floats.
 */
export function westRowboat({ kind = 'family', seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + (kind === 'dog' ? 7 : 0));
  const [hullC, trim] = pick(Q, [['#3f9a80', K.paper], ['#3a6fd4', K.yellow], ['#e4483c', K.paper], ['#f2b84b', K.blue]]);
  const boat = live(group());
  boat.add(fuse(`westRowboat|${hullC}|${trim}`, () => skiffParts(hullC, trim)));
  g.add(boat);
  let tick;
  if (kind === 'dog') {
    // One oar lies along the thwarts; the other is adrift a little way off, turning on the water.
    boat.add(stick(K.woodDark, [0.05, 0.02, 0.012], [-0.07, 0.02, -0.006], 0.004, FLAT), box(0.03, 0.002, 0.012, K.wood, -0.074, 0.02, -0.007, FLAT));
    const loose = live(group(0.03, 0, -0.08));
    loose.add(stick(K.woodDark, [-0.05, 0.002, 0], [0.04, 0.002, 0], 0.004, FLAT), box(0.032, 0.002, 0.012, K.wood, 0.05, 0.002, 0, FLAT));
    g.add(loose);
    // The dog, a spaniel, front paws up on the bow, ears and tail going.
    const dog = live(group(0.04, 0.016, 0));
    const coat = '#e9d2a8';
    const patchC = '#9a5a33';
    dog.add(fuse('westRowboat|spaniel', () => [
      P(G.sph(1, 7, 5), coat, 0, 0.03, 0, { s: [0.034, 0.022, 0.018], r: [0, 0, 0.35] }),
      P(G.sph(1, 6, 4), patchC, -0.01, 0.036, 0, { s: [0.016, 0.014, 0.0185], noCast: true }),
      ...[[-0.022, 0.008], [-0.022, -0.008], [0.016, 0.008], [0.016, -0.008]].map(([x, z]) => stick(coat, [x, 0, z], [x * 0.7, 0.024, z], 0.007, FLAT)),
      ball(0.016, coat, 0.036, 0.056, 0, null, 6, 5),
      box(0.016, 0.01, 0.012, coat, 0.052, 0.05, 0, FLAT),
      ball(0.004, K.night, 0.06, 0.052, 0, FLAT, 4, 3),
      box(0.016, 0.03, 0.006, patchC, 0.032, 0.046, 0.016, { r: [0.25, 0, 0.15], noCast: true }),
      box(0.016, 0.03, 0.006, patchC, 0.032, 0.046, -0.016, { r: [-0.25, 0, 0.15], noCast: true }),
      box(0.012, 0.004, 0.008, K.red, 0.03, 0.04, 0, FLAT),
    ]));
    const tail = live(stick(coat, [0, 0, 0], [-0.016, 0.018, 0], 0.005, FLAT));
    tail.position.set(-0.032, 0.03, 0);
    dog.add(tail);
    boat.add(dog);
    tick = (env, ph) => {
      boat.rotation.y = Math.sin(env.t * 0.13 + ph) * 0.8;
      boat.rotation.z = Math.sin(env.t * 1.1 + ph) * 0.03;
      boat.position.y = Math.sin(env.t * 1.4 + ph) * 0.002;
      const bark = Math.max(0, Math.sin(env.t * 6 + ph)) * (Math.sin(env.t * 0.7 + ph) > 0 ? 1 : 0);
      dog.rotation.z = bark * 0.12;
      tail.rotation.x = Math.sin(env.t * 14 + ph) * 0.6;
      loose.rotation.y = env.t * 0.08 + ph;
      loose.position.y = Math.sin(env.t * 1.2 + ph + 1) * 0.0015;
    };
  } else {
    // Mother at the oars facing the stern, the child in the bow, the baby in the stern.
    const mum = live(group(0.0, 0.016, 0));
    mum.add(fuse('westRowboat|mum', () => put(folk(K.pink, { head: SKIN[0], hair: '#c96d32', sit: true, drop: 0, arms: [[1, 0.0, -0.01, 0.03], [-1, 0.0, -0.01, 0.03]] }), 0, 0, 0, -RIGHT, 0.62)));
    boat.add(mum);
    boat.add(...put(folk(K.yellow, { head: SKIN[1], hair: '#3d2b35', sit: true, drop: 0, arms: [[1, 0.0, -0.04, 0.03]] }), 0.05, 0.016, -0.006, RIGHT - 0.5, 0.5));
    boat.add(...put([cyl(0.014, 0.018, 0.03, 6, K.paper, 0, 0.015, 0), ball(0.014, SKIN[2], 0, 0.04, 0, null, 6, 4), cyl(0.022, 0.022, 0.003, 8, K.teal, 0, 0.05, 0, FLAT), cyl(0.011, 0.013, 0.008, 8, K.teal, 0, 0.055, 0, FLAT)], -0.06, 0.014, 0));
    const oars = [-1, 1].map((side) => {
      const o = live(group(-0.008, 0.024, side * 0.03));
      o.add(stick(K.woodDark, [0.02, 0, -side * 0.02], [-0.02, -0.01, side * 0.07], 0.0035, FLAT), box(0.026, 0.002, 0.01, trim, -0.024, -0.012, side * 0.08, { r: [0, side * 0.4, 0], noCast: true }));
      boat.add(o);
      return o;
    });
    tick = (env, ph) => {
      const a = env.t * 3 + ph;
      oars.forEach((o, i) => {
        o.rotation.y = (i ? 1 : -1) * Math.sin(a) * 0.45;
        o.rotation.x = (i ? 1 : -1) * Math.max(0, Math.cos(a)) * 0.1;
      });
      mum.rotation.z = -Math.sin(a) * 0.2;
      boat.position.y = Math.sin(env.t * 1.4 + ph) * 0.002;
      boat.rotation.x = Math.sin(env.t * 1.1 + ph) * 0.03;
    };
  }
  g.userData.tick = tick;
  return still(g);
}
westRowboat.level = 'water';

/** A crag of stacked faceted rocks: [x, y, z, r, tone] each; tones are the stone and its shade. */
function rocks(list, tones = ['#c9bfae', '#b3a892', '#a89c86', '#d6ccb9']) {
  return list.map(([x, y, z, r, t], i) => P(G.dod(mm(r)), tones[t % tones.length], x, y, z, { r: [i * 0.7, i * 1.3, i * 0.4], s: [1, 0.78, 1] }));
}

/**
 * The Great Cascade of the Bois: a mound of piled rock on the shore with a dark grotto under an
 * arch of boulders, and the water coming over the lip in a white sheet into the lake at +z,
 * where it churns. Ferns and a leaning pine on the top; a couple stand in the grotto mouth to
 * be photographed. The sheet runs, the foam rolls, and a spray of drops rises and falls.
 * Stands on land; the water lies `drop` below at z 0.12 and beyond.
 */
export function westGrotto({ drop = 0.076 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = -drop;
  // The mound: a broad base of rocks, two flanks, and the lip over the fall.
  add(...rocks([
    [-0.16, 0.03, -0.02, 0.07, 0], [-0.1, 0.06, -0.07, 0.08, 1], [0.0, 0.08, -0.1, 0.09, 2], [0.1, 0.06, -0.07, 0.08, 0], [0.17, 0.03, -0.01, 0.065, 3],
    [-0.14, 0.11, -0.04, 0.055, 3], [0.13, 0.1, -0.04, 0.06, 1], [-0.06, 0.15, -0.06, 0.06, 0], [0.06, 0.16, -0.05, 0.06, 3], [0.0, 0.2, -0.08, 0.05, 1],
    [-0.13, 0.04, 0.035, 0.045, 2], [0.15, 0.035, 0.03, 0.05, 2], [-0.2, 0.02, 0.025, 0.04, 1], [0.21, 0.02, 0.02, 0.04, 0],
  ]));
  // The grotto mouth under its arch of boulders, dark inside, to the left of the fall.
  add(P(G.sph(1, 8, 5), '#3b3140', -0.09, 0.03, 0.035, { s: [0.045, 0.05, 0.03] }));
  add(...rocks([[-0.135, 0.06, 0.05, 0.03, 0], [-0.09, 0.09, 0.055, 0.032, 3], [-0.045, 0.065, 0.055, 0.028, 1]]));
  add(...put(folk(K.red, { head: SKIN[0], hair: '#3d2b35' }), -0.1, 0, 0.05, 0.3, 0.42), ...put(folk(K.blue, { head: SKIN[1] }), -0.075, 0, 0.055, -0.2, 0.46));
  // The lip and the fall: a sheet from the lip down past the shore into the lake.
  const LX = 0.06;
  add(box(0.09, 0.012, 0.05, '#b3a892', LX, 0.17, 0.0));
  add(box(0.078, 0.004, 0.05, K.water, LX, 0.178, 0.0, FLAT));
  const sheetH = 0.17 - W;
  const sheet = P(G.box(0.07, mm(sheetH), 0.008), waterMat(), LX, (0.17 + W) / 2, 0.045, { r: [0.36, 0, 0], noCast: true });
  sheet.receiveShadow = false;
  add(sheet);
  // Streaks that run down the sheet, and foam where it lands.
  const streaks = fuse('westGrotto|streaks', () => [-0.024, -0.008, 0.01, 0.026].map((x, i) => box(0.006, 0.05, 0.004, K.paper, x, -i * 0.04, 0, FLAT)));
  streaks.position.set(LX, 0.17, 0.004);
  streaks.rotation.x = 0.36;
  add(ghost(streaks));
  const foam = live(group(LX, W + 0.006, 0.1));
  foam.add(fuse('westGrotto|foam', () => [0, 1, 2, 3, 4, 5, 6].map((i) => ball(0.016 + (i % 3) * 0.004, i % 2 ? K.paper : '#dff4ff', Math.cos(i * 0.9) * 0.032, 0, Math.sin(i * 0.9) * 0.02, FLAT, 5, 3))));
  add(ghost(foam));
  const spray = live(group(LX, W, 0.1));
  spray.add(fuse('westGrotto|spray', () => [0, 1, 2, 3, 4].map((i) => ball(0.005, '#dff4ff', Math.cos(i * 1.3) * 0.03, 0.02 + (i % 2) * 0.02, Math.sin(i * 1.3) * 0.02, FLAT, 4, 3))));
  add(ghost(spray));
  // Ferns along the ledges and a pine leaning out over the top.
  for (const [x, y, z, a] of [[-0.15, 0.12, 0.0, 0.4], [0.16, 0.1, 0.01, -0.5], [-0.03, 0.2, -0.03, 0.1], [0.12, 0.16, -0.06, -0.2], [-0.12, 0.16, -0.06, 0.6]]) {
    for (let i = 0; i < 4; i++) add(box(0.006, 0.004, 0.04, i % 2 ? K.leafDark : K.leaf, x, y, z, { r: [-0.5, a + (i * TAU) / 4, 0], noCast: true }));
  }
  add(stick(K.woodDark, [-0.02, 0.2, -0.08], [-0.06, 0.32, -0.06], 0.012, FLAT));
  add(P(G.cone(0.06, 0.07, 6), '#25806a', -0.065, 0.31, -0.06), P(G.cone(0.045, 0.06, 6), '#2f9b78', -0.068, 0.36, -0.06), P(G.cone(0.03, 0.05, 6), '#4fb98a', -0.07, 0.4, -0.06));
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t * 1.4 + ph) % 1;
    streaks.position.y = 0.17 - u * 0.1;
    streaks.position.z = 0.004 + u * 0.037;
    foam.rotation.y = env.t * 0.9 + ph;
    foam.scale.set(1 + Math.sin(env.t * 5 + ph) * 0.08, 1, 1 + Math.cos(env.t * 4 + ph) * 0.08);
    const v = (env.t * 0.9 + ph) % 1;
    spray.position.y = W + Math.sin(v * Math.PI) * 0.05;
    spray.scale.setScalar(0.6 + v * 0.8);
    spray.visible = v < 0.92;
  };
  return still(g);
}

/** A horse, nose toward +X, about 0.15 long: body, neck and head, mane and tail; its legs apart. */
function horseBody(coat, mane) {
  return [
    P(G.sph(1, 8, 6), coat, 0, 0.1, 0, { s: [0.06, 0.034, 0.03] }),
    stick(coat, [0.04, 0.11, 0], [0.068, 0.15, 0], 0.03, FLAT),
    P(frustum(0.022, 0.024, 0.016, 0.016, 0.05), coat, 0.07, 0.15, 0, { r: [0, 0, -2.1] }),
    box(0.012, 0.016, 0.004, mane, 0.058, 0.15, 0.0, { r: [0, 0, -0.75], noCast: true }),
    box(0.03, 0.01, 0.006, mane, 0.055, 0.145, 0, { r: [0, 0, 0.75], noCast: true }),
    P(G.cone(0.005, 0.012, 3), coat, 0.07, 0.178, 0.006, FLAT), P(G.cone(0.005, 0.012, 3), coat, 0.07, 0.178, -0.006, FLAT),
    ball(0.003, K.night, 0.088, 0.16, 0.009, FLAT, 4, 3), ball(0.003, K.night, 0.088, 0.16, -0.009, FLAT, 4, 3),
  ];
}

/**
 * A rider on the bridle path: a bay horse at a walk, its legs going in pairs, its head nodding
 * with the step, the tail swinging; the rider upright in a dark jacket and a velvet helmet.
 * They go out along `path` ([[x, z], [x, z]]) and back, turning wide at each end.
 */
export function westRider({ path = [[-0.4, 0], [0.4, 0]], seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const [coat, mane] = pick(Q, [['#8a5330', '#3d2b35'], ['#f2efe6', '#c9bfae'], ['#3d2b35', '#1d1a26']]);
  const jacket = pick(Q, [K.navy, '#2f5d57', '#7a2f3f']);
  const fig = live(group());
  fig.rotation.order = 'YXZ';
  fig.add(fuse(`westRider|${coat}|${jacket}`, () => [
    ...horseBody(coat, mane),
    box(0.03, 0.006, 0.034, '#7c4a2e', 0.0, 0.135, 0, FLAT),
    box(0.024, 0.02, 0.003, '#d9c6a0', 0.0, 0.12, 0.031, FLAT),
    ...put(folk(jacket, { head: SKIN[0], arms: [[1, 0.026, -0.03, 0.0], [-1, 0.026, -0.03, 0.0]] }), -0.004, 0.13, 0, RIGHT, 0.62),
    P(G.dome(0.021, 7, 3), K.night, -0.004, 0.214, 0, FLAT),
    box(0.014, 0.003, 0.02, K.night, 0.012, 0.212, 0, FLAT),
    stick(K.night, [-0.004, 0.14, 0.024], [0.004, 0.105, 0.032], 0.006, FLAT),
    stick(K.night, [-0.004, 0.14, -0.024], [0.004, 0.105, -0.032], 0.006, FLAT),
    stick(K.night, [0.018, 0.15, 0.0], [0.07, 0.14, 0.0], 0.0015, FLAT),
  ]));
  const legs = [[0.038, 0.012, 0], [0.038, -0.012, 1], [-0.036, 0.012, 1], [-0.036, -0.012, 0]].map(([x, z, pair]) => {
    const l = live(group(x, 0.09, z));
    l.add(stick(coat, [0, 0, 0], [0, -0.07, 0], 0.012, FLAT), box(0.012, 0.012, 0.012, K.night, 0, -0.084, 0, FLAT));
    fig.add(l);
    return { l, pair };
  });
  const tail = live(group(-0.058, 0.11, 0));
  tail.add(stick(mane, [0, 0, 0], [-0.016, -0.05, 0], 0.01, FLAT));
  fig.add(tail);
  g.add(fig);
  const [a, b] = path;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  span(g, [[a[0], 0.2, a[1]], [b[0], 0.2, b[1]]]);
  g.userData.tick = (env, ph = 0) => {
    const T = len / 0.05 + 2.5;
    const c = (env.t + ph * 7) % (T * 2);
    const back = c >= T;
    const u = (back ? c - T : c);
    const k = smooth((u - 1.25) / (T - 2.5)) * 0 + clamp01((u - 1.25) / (T - 2.5));
    const d = back ? 1 - k : k;
    fig.position.set(lerp(a[0], b[0], d), 0, lerp(a[1], b[1], d));
    // At each end the horse comes round on the spot.
    const turning = u < 1.25 ? smooth(u / 1.25) : 1;
    fig.rotation.y = dir + (back ? Math.PI * turning : Math.PI * (1 - turning)) + (back ? 0 : 0);
    const walking = u > 1.25 && u < T - 1.25 ? 1 : 0.35;
    const step = env.t * 6 + ph;
    for (const { l, pair } of legs) l.rotation.z = Math.sin(step + pair * Math.PI) * 0.32 * walking;
    fig.position.y = Math.abs(Math.sin(step)) * 0.004 * walking;
    tail.rotation.x = Math.sin(env.t * 1.7 + ph) * 0.4;
  };
  return still(g);
}

/**
 * Deer at the edge of the wood: a stag with his antlers up, watching, and a doe and her spotted
 * fawn grazing. Every so often the doe's head comes up too and her ears turn; the fawn springs
 * a little way and comes back to her.
 */
export function westDeer({ seed = 0 } = {}) {
  const g = group();
  const coat = '#c07a45';
  const belly = '#f2dcc0';
  const deer = (k, antlers) => {
    const parts = [
      P(G.sph(1, 7, 5), coat, 0, 0.07 * k, 0, { s: [0.045 * k, 0.026 * k, 0.022 * k] }),
      P(G.sph(1, 6, 4), belly, 0, 0.062 * k, 0, { s: [0.04 * k, 0.018 * k, 0.0225 * k], noCast: true }),
      ...[[0.03, 0.01], [0.03, -0.01], [-0.03, 0.01], [-0.03, -0.01]].map(([x, z]) => stick(coat, [x * k, 0.06 * k, z * k], [x * k, 0, z * k], 0.007 * k, FLAT)),
      box(0.01 * k, 0.012 * k, 0.012 * k, belly, -0.046 * k, 0.08 * k, 0, FLAT),
    ];
    if (antlers) {
      for (const s of [-1, 1]) {
        parts.push(P(bar([[0, 0, 0], [-0.004, 0.02, s * 0.012], [-0.01, 0.04, s * 0.02], [-0.004, 0.056, s * 0.028]].map(([x, y, z]) => [mm(x * k), mm(y * k), mm(z * k)]), 0.0022 * k, { sides: 3 }), '#e8d6b0', 0.05 * k, 0.125 * k, 0, FLAT));
        parts.push(stick('#e8d6b0', [0.046 * k, 0.15 * k, s * 0.016 * k], [0.06 * k, 0.162 * k, s * 0.018 * k], 0.003 * k, FLAT));
      }
    }
    return parts;
  };
  const head = (k) => [
    stick(coat, [0, 0, 0], [0.018 * k, 0.04 * k, 0], 0.014 * k, FLAT),
    P(G.sph(1, 6, 4), coat, 0.028 * k, 0.046 * k, 0, { s: [0.018 * k, 0.012 * k, 0.011 * k] }),
    ball(0.004 * k, K.night, 0.044 * k, 0.044 * k, 0, FLAT, 4, 3),
    P(G.cone(0.006 * k, 0.018 * k, 4), coat, 0.018 * k, 0.062 * k, 0.01 * k, { r: [0.5, 0, 0], noCast: true }),
    P(G.cone(0.006 * k, 0.018 * k, 4), coat, 0.018 * k, 0.062 * k, -0.01 * k, { r: [-0.5, 0, 0], noCast: true }),
  ];
  // The stag, head up.
  const stag = group(0.12, 0, -0.04);
  stag.add(fuse('westDeer|stag', () => [...deer(1.25, true), ...put(head(1.25), 0.05, 0.085, 0, 0, 1, 0, 0)]));
  stag.rotation.y = 2.4;
  g.add(stag);
  // The doe, grazing, her head on a pivot.
  const doe = group(-0.04, 0, 0.02);
  doe.add(fuse('westDeer|doe', () => deer(1, false)));
  const doeHead = live(group(0.04, 0.08, 0));
  doeHead.add(fuse('westDeer|doeHead', () => head(1)));
  doe.add(doeHead);
  doe.rotation.y = -0.3;
  g.add(doe);
  // The fawn, spotted, beside her.
  const fawn = live(group(-0.06, 0, 0.07));
  fawn.add(fuse('westDeer|fawn', () => [
    ...deer(0.7, false), ...put(head(0.7), 0.035, 0.06, 0, 0, 1, 0, 0),
    ...[[0.008, 0.012], [-0.01, 0.011], [0.0, -0.012], [-0.018, -0.01], [0.018, -0.009]].map(([x, z]) => ball(0.0035, K.paper, x, 0.064, z, FLAT, 4, 3)),
  ]));
  fawn.rotation.order = 'YXZ';
  g.add(fawn);
  g.userData.tick = (env, ph = 0) => {
    const c = (env.t + ph * 5 + seed) % 8;
    const up = hump(c, 4, 6.5);
    doeHead.rotation.z = -1.5 * (1 - up) + 0.2 * up;
    doeHead.rotation.y = up * Math.sin(env.t * 2) * 0.4;
    const hop = hump(c, 1, 2.6);
    fawn.position.x = -0.06 + Math.sin(hop * Math.PI * 0.5) * 0.05;
    fawn.position.y = Math.abs(Math.sin(c * 9)) * 0.02 * hop;
    fawn.rotation.y = 0.4 - hop * 0.6;
  };
  return still(g);
}

// ================================================================ La Défense

/**
 * The red stabile of the esplanade (a sculpture of our own after the great ones there): five
 * curved red plates of sheet steel standing on pointed feet and leaning into one another like a
 * spider about to walk off, bolted where they meet, with a skateboard left against one foot.
 */
export function westStabile({ color = '#e4352b' } = {}) {
  const g = group();
  const plate = (pts, t = 0.012) => polySlab(pts, 0, t);
  // Each leg is a flat curved plate stood upright: an arch of points in its own XY, turned about Y.
  const LEGS = [[0, 0.3, 0.2], [1.3, 0.26, 0.17], [2.5, 0.24, 0.22], [3.8, 0.28, 0.16], [5.1, 0.22, 0.19]];
  LEGS.forEach(([a, h, reach], i) => {
    const pts = [[0, 0], [0.012, 0], [reach * 0.55, h * 0.62], [reach * 0.9, h * 0.94], [reach, h], [reach * 0.82, h * 0.98], [reach * 0.45, h * 0.6], [-0.004, 0.02]]
      .map(([x, y]) => [mm(x), mm(y)]);
    const m = P(geo(`westStabile|${i}`, () => {
      const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      const gg = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false, curveSegments: 4 });
      gg.translate(0, 0, -0.006);
      return gg;
    }), color, 0, 0, 0);
    const foot = 0.17;
    m.position.set(Math.cos(a) * foot, 0, Math.sin(a) * foot);
    m.rotation.y = -a + Math.PI;
    g.add(m);
    g.add(cyl(0.008, 0.012, 0.01, 6, '#a32a22', Math.cos(a) * foot, 0.005, Math.sin(a) * foot, FLAT));
  });
  // The crown where the plates meet: a fin and a disc of bolts.
  g.add(cyl(0.045, 0.045, 0.012, 9, color, 0, 0.28, 0), P(plate([[0, 0], [0.09, 0], [0.04, 0.12]], 0.01), color, -0.04, 0.29, 0.005, { r: [RIGHT, 0, 0] }));
  for (let i = 0; i < 6; i++) g.add(ball(0.005, '#a32a22', Math.cos(i) * 0.035, 0.287, Math.sin(i) * 0.035, FLAT, 4, 3));
  g.add(box(0.06, 0.004, 0.018, K.yellow, 0.2, 0.004, 0.02, { r: [0, 0.4, 0] }));
  for (const dx of [-0.02, 0.02]) g.add(cyl(0.004, 0.004, 0.018, 6, K.paper, 0.2 + dx * 0.92, 0.004, 0.02 + dx * 0.39, { r: [RIGHT, 0.4, 0], noCast: true }));
  return g;
}

/**
 * The giant bronze thumb (our own, after the famous one): a thumb taller than a man, nail and
 * knuckle creases and all, on a low plinth; a child has climbed onto the plinth and is measuring
 * herself against the nail, and a pigeon sits on the tip.
 */
export function westThumb() {
  const g = group();
  const B = '#b47a3e';
  const BD = '#8f5d2c';
  g.add(box(0.16, 0.03, 0.13, '#d8d2e6', 0, 0.015, 0), box(0.17, 0.006, 0.14, '#efeaf6', 0, 0.033, 0, FLAT));
  const thumb = group(0, 0.036, 0);
  thumb.add(P(turned([[0, 0], [0.05, 0], [0.056, 0.05], [0.052, 0.12], [0.056, 0.17], [0.05, 0.24], [0.036, 0.29], [0.016, 0.315], [0, 0.32]].map(([r, y]) => [r, y]), 12), B, 0, 0, 0, { s: [1, 1, 0.8] }));
  // The nail on the front, the creases at the knuckle.
  thumb.add(P(G.sph(1, 8, 6), '#c98f52', 0, 0.255, 0.03, { s: [0.03, 0.045, 0.012], r: [-0.25, 0, 0] }));
  thumb.add(box(0.05, 0.004, 0.006, '#d9a36a', 0, 0.226, 0.04, { r: [-0.2, 0, 0], noCast: true }));
  for (const y of [0.13, 0.142, 0.154]) thumb.add(P(G.tor(0.054, 0.0025, 3, 12, Math.PI), BD, 0, y, 0, { r: [RIGHT, 0, 0], s: [1, 0.8, 1], noCast: true }));
  thumb.rotation.z = -0.08;
  g.add(thumb);
  g.add(...put(folk(K.pink, { head: SKIN[2], hair: '#3d2b35', arms: [[1, -0.012, 0.03, -0.01]] }), 0.07, 0.036, 0.04, -0.6, 0.6));
  const bird = live(group(-0.022, 0.355, 0));
  bird.add(P(G.sph(1, 6, 4), '#8d93a8', 0, 0.015, 0, { s: [0.012, 0.011, 0.018] }), ball(0.008, '#5f6a8a', 0, 0.03, 0.01, FLAT), box(0.004, 0.003, 0.006, K.orange, 0, 0.03, 0.019, FLAT));
  g.add(bird);
  g.userData.tick = (env, ph = 0) => {
    bird.rotation.y = Math.floor((env.t + ph) / 1.7) % 3 - 1;
  };
  return still(g);
}

/**
 * Lunch on the steps of the esplanade, along local X: a low granite ledge and the office people
 * sitting on it in shirtsleeves, ties over shoulders, sandwiches and salad boxes and coffee; one
 * on the phone walking up and down, one has kicked off her shoes, and pigeons below wait for
 * crumbs, one of them flying up when somebody's sandwich comes down.
 */
export function westLunch({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const L = 0.4;
  g.add(box(L, 0.04, 0.07, '#c9c3d9', 0, 0.02, 0), box(L + 0.01, 0.006, 0.076, '#e3def0', 0, 0.043, 0, FLAT));
  const SHIRTS = ['#ffffff', '#cfe3ff', '#ffd6e0', '#e9f7d9'];
  const sit = [-0.15, -0.07, 0.03, 0.12];
  const eaters = [];
  sit.forEach((x, i) => {
    const shirt = SHIRTS[(i + seed) % 4];
    const fig = live(group(x, 0.046, 0.004));
    fig.add(...put(folk(shirt, { head: SKIN[(i + 1) % 3], hair: pick(Q, ['#3d2b35', '#7c4a2e', '#e9a23b']), sit: true, legs: pick(Q, [K.navy, '#3b3350', '#5d4a3a']), drop: 0.04, arms: [[1, -0.012, 0.0, 0.03], [-1, 0.012, 0.0, 0.03]] }), 0, 0, 0, 0, 0.62));
    if (i % 2 === 0) fig.add(box(0.008, 0.03, 0.003, pick(Q, [K.red, K.blue, '#7a2f3f']), 0, 0.045, 0.014, FLAT));
    fig.add(box(0.026, 0.01, 0.018, i % 2 ? '#f2d39a' : '#8fd17a', 0, 0.042, 0.03, FLAT));
    g.add(fig);
    eaters.push(fig);
  });
  // Coffee cups and a salad box on the ledge; her shoes on the paving.
  g.add(cyl(0.007, 0.006, 0.016, 6, K.paper, -0.11, 0.054, 0.0), cyl(0.0072, 0.0072, 0.004, 6, '#7c4a2e', -0.11, 0.061, 0.0, FLAT));
  g.add(box(0.03, 0.012, 0.02, '#fffaf0', 0.17, 0.052, -0.01), box(0.028, 0.002, 0.018, '#5fae58', 0.17, 0.059, -0.01, FLAT));
  g.add(box(0.016, 0.006, 0.008, K.red, 0.02, 0.003, 0.06, FLAT), box(0.016, 0.006, 0.008, K.red, 0.04, 0.003, 0.066, { r: [0, 0.5, 0], noCast: true }));
  // The one on the phone, up and down in front.
  const phone = live(group(0, 0, 0.12));
  phone.add(...put(folk('#3a6fd4', { head: SKIN[0], arms: [[1, 0.0, 0.03, 0.0]] }), 0, 0, 0, 0, 0.62));
  phone.add(box(0.004, 0.012, 0.007, K.night, 0.016, 0.082, 0.0, FLAT));
  g.add(phone);
  // Pigeons waiting.
  const birds = [[-0.1, 0.1], [0.06, 0.09], [0.15, 0.12]].map(([x, z], i) => {
    const b = live(group(x, 0, z));
    b.add(P(G.sph(1, 6, 4), '#8d93a8', 0, 0.015, 0, { s: [0.012, 0.011, 0.018] }), ball(0.008, '#5f6a8a', 0, 0.03, 0.01, FLAT), box(0.004, 0.003, 0.006, K.orange, 0, 0.03, 0.019, FLAT));
    b.rotation.y = Math.PI + i;
    g.add(b);
    return b;
  });
  g.userData.tick = (env, ph = 0) => {
    eaters.forEach((f, i) => {
      f.rotation.x = Math.max(0, Math.sin(env.t * 1.3 + i * 1.7 + ph)) * 0.12;
    });
    const w = Math.sin(env.t * 0.35 + ph);
    phone.position.x = w * 0.16;
    phone.rotation.y = Math.cos(env.t * 0.35 + ph) > 0 ? RIGHT : -RIGHT;
    birds.forEach((b, i) => {
      const hop = hump((env.t * 0.6 + i * 0.37 + ph) % 3, 0, 0.6);
      b.position.y = hop * 0.03;
      b.rotation.x = Math.sin(env.t * 4 + i) * 0.2 * (1 - hop);
    });
  };
  return still(g);
}

/**
 * A skateboarder on the esplanade: a granite block to grind along local X, and the skater
 * rolling up, popping the board, sliding along the edge and landing off the end, then carving
 * round to go again. A friend sits on the far end filming on a phone.
 */
export function westSkater() {
  const g = group();
  g.add(box(0.18, 0.035, 0.05, '#bdb6cf', 0, 0.0175, 0), box(0.182, 0.004, 0.052, '#9e97b3', 0, 0.035, 0, FLAT));
  g.add(...put(folk('#ff9a3c', { head: SKIN[2], hat: '#2fb8a8', sit: true, drop: 0.03, arms: [[1, 0.0, 0.03, 0.02]] }), 0.08, 0.035, -0.012, -0.5, 0.55));
  g.add(box(0.004, 0.012, 0.008, K.night, 0.088, 0.088, 0.004, FLAT));
  const sk = live(group());
  sk.rotation.order = 'YXZ';
  const board = group();
  board.add(box(0.06, 0.004, 0.016, '#c84b6a', 0, 0.008, 0), ...[-0.02, 0.02].flatMap((x) => [cyl(0.004, 0.004, 0.018, 6, K.yellow, x, 0.004, 0, { r: [RIGHT, 0, 0], noCast: true })]));
  sk.add(board);
  sk.add(...put(folk('#2fb85a', { head: SKIN[0], hat: K.red, legs: K.navy, arms: [[1, 0.03, 0.0, 0.0], [-1, -0.03, 0.01, 0.0]] }), 0, 0.01, 0, RIGHT, 0.62, 0, 0));
  g.add(sk);
  // A loop: approach along -X side, ollie at x -0.12, grind to 0.07, drop, carve back round on the near side.
  const loop = [[-0.3, 0.12], [-0.22, 0.02], [-0.12, 0], [0.07, 0], [0.18, 0.02], [0.28, 0.12], [0.2, 0.2], [-0.2, 0.2], [-0.3, 0.12]];
  const total = pathLength(loop);
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  span(g, [[-0.32, 0.2, -0.05], [0.32, 0.2, 0.24]]);
  g.userData.tick = (env, ph = 0) => {
    const d = ((env.t * 0.16 + ph * 0.1) % 1) * total;
    along(loop.map(([x, z]) => [x, z]), d, spot);
    let y = 0;
    if (spot.x > -0.15 && spot.x < 0.1 && spot.z < 0.03) y = 0.037;
    const pop = Math.abs(spot.x + 0.13) < 0.03 && spot.z < 0.03 ? (1 - Math.abs(spot.x + 0.13) / 0.03) * 0.03 : 0;
    sk.position.set(spot.x, y + pop, spot.z);
    sk.rotation.set(0, spot.heading - RIGHT, y > 0 ? 0 : -0.15);
    board.rotation.z = pop > 0 ? 0.3 : 0;
  };
  return still(g);
}

/**
 * The fountain of coloured jets on the esplanade (our own, after the one there): a long shallow
 * pool lined in stripes of mosaic, three rows of jets along its middle that rise and fall in a
 * wave running from one end to the other, and twice a minute all at once.
 */
export function westAgam({ len = 0.42, wide = 0.2 } = {}) {
  const g = group();
  const COLS = [K.red, K.yellow, K.blue, K.teal, K.pink, K.violet, K.orange];
  g.add(P(geo(`westAgam|rim|${len}|${wide}`, () => slab(roundedRect(len + 0.03, wide + 0.03, 0.03), 0, 0.022)), '#e3def0'));
  const n = 14;
  for (let i = 0; i < n; i++) g.add(box(len / n, 0.002, wide - 0.006, COLS[i % COLS.length], -len / 2 + (i + 0.5) * (len / n), 0.023, 0, FLAT));
  g.add(P(geo(`westAgam|water|${len}|${wide}`, () => slab(roundedRect(len, wide, 0.02), 0, 0.006)), waterMat(), 0, 0.02, 0, FLAT));
  const jets = [];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      const x = -len / 2 + 0.03 + i * ((len - 0.06) / 8);
      const z = (row - 1) * 0.055;
      g.add(cyl(0.006, 0.007, 0.006, 6, K.silver, x, 0.028, z, FLAT));
      const j = live(group(x, 0.028, z));
      const col = P(G.cyl(0.004, 0.006, 1, 5), waterMat(), 0, 0.5, 0, FLAT);
      const cap = ball(0.007, '#ffffff', 0, 1, 0, FLAT, 5, 3);
      j.add(col);
      j.add(cap);
      j.userData.cap = cap;
      j.userData.col = col;
      g.add(ghost(j));
      jets.push({ j, i, row });
    }
  }
  g.userData.tick = (env, ph = 0) => {
    const all = hump((env.t + ph) % 30, 0, 3);
    for (const { j, i, row } of jets) {
      const wave = 0.5 + 0.5 * Math.sin(env.t * 2.2 - i * 0.7 + row * 1.2 + ph);
      const h = Math.max(0.01, 0.03 + wave * 0.1 * (row === 1 ? 1.3 : 0.9) + all * 0.12);
      j.userData.col.scale.set(1, h, 1);
      j.userData.col.position.y = h / 2;
      j.userData.cap.position.y = h;
    }
  };
  return still(g);
}

/**
 * The window cleaners' cradle on the side of a tower (its face toward +z): two arms out over the
 * roof edge at `top`, steel ropes down to a long gondola with a rail, two cleaners in yellow
 * hard hats, one wiping in wide circles with the squeegee, one waving at the planes. It crawls
 * down the face and back up.
 */
export function westCradle({ top = 1.2, low = 0.3, w = 0.16 } = {}) {
  const g = group();
  for (const sx of [-1, 1]) g.add(box(0.008, 0.008, 0.07, K.silverDark, sx * (w / 2 - 0.01), top + 0.01, 0.025), box(0.016, 0.02, 0.016, K.silverDark, sx * (w / 2 - 0.01), top + 0.01, -0.01));
  const cradle = live(group(0, top - 0.2, 0.05));
  cradle.add(box(w, 0.006, 0.04, K.silverDark, 0, 0, 0), box(w, 0.03, 0.003, K.yellow, 0, 0.017, 0.019), box(w, 0.003, 0.04, K.silver, 0, 0.034, 0, FLAT));
  for (const sx of [-1, 0, 1]) cradle.add(box(0.003, 0.034, 0.003, K.silver, sx * (w / 2 - 0.002), 0.017, -0.019, FLAT));
  cradle.add(...put(folk('#3a6fd4', { head: SKIN[0], hat: K.yellow, arms: [[1, 0.0, 0.03, -0.03]] }), -0.035, 0.003, 0, Math.PI, 0.5));
  cradle.add(...put(folk('#ff9a3c', { head: SKIN[2], hat: K.yellow, arms: [[-1, -0.01, 0.05, 0.0]] }), 0.04, 0.003, 0, 0, 0.5));
  cradle.add(box(0.03, 0.022, 0.014, '#2fb8a8', 0.0, 0.016, 0.004, FLAT));
  const sq = live(group(-0.035, 0.07, -0.024));
  sq.add(stick(K.night, [0, 0, 0], [0.0, 0.03, -0.004], 0.003, FLAT), box(0.03, 0.004, 0.004, K.night, 0, 0.032, -0.005, FLAT));
  cradle.add(sq);
  g.add(cradle);
  const ropes = [-1, 1].map((sx) => {
    const r = live(P(G.box(0.0018, 1, 0.0018), K.night, sx * (w / 2 - 0.01), 0, 0.05, FLAT));
    g.add(r);
    return r;
  });
  span(g, [[-w, top + 0.05, 0], [w, low, 0.08]]);
  g.userData.tick = (env, ph = 0) => {
    const k = 0.5 + 0.5 * Math.cos((env.t + ph * 10) * 0.12);
    const y = lerp(low, top - 0.12, k);
    cradle.position.y = y;
    for (const r of ropes) {
      const h = top + 0.01 - (y + 0.034);
      r.scale.y = Math.max(0.001, h);
      r.position.y = y + 0.034 + h / 2;
    }
    sq.rotation.z = Math.sin(env.t * 3 + ph) * 0.8;
    sq.position.x = -0.035 + Math.cos(env.t * 3 + ph) * 0.012;
  };
  return still(g);
}

// ================================================================ the couturier's table

/**
 * A tomato pin cushion with its strawberry of emery on a string, stuck full of pins with heads
 * of every colour and one threaded needle; two mice of the house (a nod to a certain pair from a
 * fairy-tale film: the thin one in a red cap, the plump one in a yellow shirt) are carrying off
 * a pin between them and keep stopping to argue about it.
 */
export function westPinCushion() {
  const g = group();
  const R = 0.11;
  g.add(P(G.sph(1, 12, 8), '#e4352b', 0, R * 0.62, 0, { s: [R, R * 0.62, R] }));
  for (let i = 0; i < 6; i++) g.add(P(G.tor(R * 0.98, 0.004, 3, 16, Math.PI), '#b82a22', 0, R * 0.62, 0, { r: [0, (i * Math.PI) / 6, 0], s: [1, 0.62, 1], noCast: true }));
  g.add(P(G.cone(0.03, 0.03, 5), '#3f9a3c', 0, R * 1.26, 0), cyl(0.004, 0.004, 0.03, 5, '#2f7a2c', 0, R * 1.4, 0, FLAT));
  // Pins: a head on a steel shank, stuck in at an angle all over the top.
  const heads = [K.yellow, K.blue, K.paper, K.pink, K.teal, K.violet, K.orange, '#2fb85a', K.yellow, K.paper, K.blue];
  heads.forEach((c, i) => {
    const a = i * 2.4;
    const t = 0.35 + (i % 4) * 0.13;
    const nx = Math.cos(a) * Math.sin(t);
    const ny = Math.cos(t);
    const nz = Math.sin(a) * Math.sin(t);
    const base = [nx * R * 0.9, R * 0.62 + ny * R * 0.55, nz * R * 0.9];
    const end = [base[0] + nx * 0.05, base[1] + ny * 0.05, base[2] + nz * 0.05];
    g.add(stick(K.silver, base, end, 0.003, FLAT), ball(0.009, c, end[0], end[1], end[2], FLAT, 6, 4));
  });
  // The threaded needle and its thread trailing away over the table.
  g.add(stick(K.silver, [0.03, 0.13, 0.03], [0.07, 0.2, 0.05], 0.003, FLAT));
  g.add(P(bar([[0.07, 0.2, 0.05], [0.12, 0.18, 0.08], [0.16, 0.06, 0.12], [0.2, 0.004, 0.18], [0.26, 0.004, 0.16]], 0.0022, { sides: 3 }), K.violet, 0, 0, 0, FLAT));
  // The strawberry.
  g.add(P(bar([[-0.08, 0.1, 0.02], [-0.12, 0.08, 0.05], [-0.14, 0.03, 0.08]], 0.0018, { sides: 3 }), '#3f9a3c', 0, 0, 0, FLAT));
  g.add(P(G.cone(0.024, 0.04, 7), '#e4352b', -0.145, 0.022, 0.09, { r: [Math.PI, 0, 0] }), P(G.cone(0.02, 0.012, 5), '#3f9a3c', -0.145, 0.045, 0.09, FLAT));
  // The two mice and their pin.
  const mice = live(group(0.04, 0, 0.17));
  const mouse = (shirt, cap, x, plump) => {
    const k = plump ? 1.25 : 1;
    return [
      P(G.sph(1, 7, 5), '#a59a8e', x, 0.024 * k, 0, { s: [0.02 * k, 0.026 * k, 0.018 * k] }),
      P(G.sph(1, 6, 4), shirt, x, 0.022 * k, 0, { s: [0.021 * k, 0.017 * k, 0.019 * k], noCast: true }),
      ball(0.014, '#b9ada0', x, 0.056 * k, 0, null, 6, 5),
      ball(0.004, '#ff9fc4', x, 0.054 * k, 0.014, FLAT, 4, 3),
      ...[-1, 1].map((s) => cyl(0.009, 0.009, 0.003, 8, '#ffb9cf', x + s * 0.012, 0.07 * k, -0.002, { r: [RIGHT, 0, 0], noCast: true })),
      ...(cap ? [P(G.cone(0.011, 0.016, 6), cap, x, 0.074 * k, 0.002, { r: [-0.3, 0, 0], noCast: true })] : []),
      stick('#d9a3b0', [x, 0.01, -0.016], [x + 0.01, 0.004, -0.05], 0.003, FLAT),
    ];
  };
  mice.add(fuse('westPinCushion|mice', () => [
    ...mouse(K.red, K.red, -0.04, false),
    ...mouse(K.yellow, '#3f9a3c', 0.04, true),
    stick(K.silver, [-0.05, 0.04, 0.012], [0.06, 0.04, 0.012], 0.003, FLAT),
    ball(0.009, K.pink, 0.06, 0.04, 0.012, FLAT, 6, 4),
  ]));
  g.add(mice);
  g.userData.tick = (env, ph = 0) => {
    const c = (env.t * 0.5 + ph) % 4;
    const go = c < 2.6 ? c / 2.6 : 1 - (c - 2.6) / 1.4;
    mice.position.x = 0.04 + go * 0.12;
    mice.position.y = Math.abs(Math.sin(env.t * 8)) * 0.004 * (c < 2.6 ? 1 : 0);
    mice.rotation.y = c < 2.6 ? 0 : Math.PI;
  };
  return still(g);
}

/**
 * Thimbles: `n` of them (two to three), each its own: a steel one with its dimples, a gilt one
 * with a band of flowers, a china one painted blue; one lies on its side and has rolled.
 */
export function westThimbles({ n = 3, seed = 0 } = {}) {
  const g = group();
  const KINDS = [[K.silver, K.silverDark], ['#ffcb47', '#e09b20'], ['#fffaf0', K.blue], ['#f3b6c6', '#c84b6a']];
  for (let i = 0; i < n; i++) {
    const [c, band] = KINDS[(i + seed) % KINDS.length];
    const parts = [
      P(turned([[0, 0], [0.034, 0], [0.034, 0.008], [0.03, 0.05], [0.022, 0.066], [0, 0.07]], 10), c, 0, 0, 0),
      P(G.tor(0.034, 0.004, 4, 12), band, 0, 0.006, 0, { r: [RIGHT, 0, 0], noCast: true }),
    ];
    for (let k = 0; k < 10; k++) parts.push(ball(0.004, band, Math.cos(k * 0.63) * 0.027, 0.04 + (k % 2) * 0.012, Math.sin(k * 0.63) * 0.027, FLAT, 4, 3));
    const lying = i === n - 1;
    g.add(...put(parts, [-0.06, 0.04, 0.0][i], lying ? 0.034 : 0, [0.0, 0.05, 0.08][i], i * 0.9, 1, lying ? RIGHT : 0));
  }
  return g;
}

/** Buttons spilt from their tin over the table: of many sorts, sizes and colours, flat on the cloth. */
export function westButtons({ seed = 0, r = 0.14 } = {}) {
  const g = group();
  const Q = rng(seed);
  // The tin, its lid off and leaning.
  g.add(cyl(0.05, 0.05, 0.03, 12, '#3a6fd4', -r * 0.6, 0.015, -r * 0.3), cyl(0.046, 0.046, 0.004, 12, '#2a5fc4', -r * 0.6, 0.029, -r * 0.3, FLAT));
  g.add(cyl(0.053, 0.053, 0.008, 12, '#ffcb47', -r * 0.6 - 0.07, 0.03, -r * 0.3, { r: [0, 0, 1.2] }));
  const TONES = [K.red, K.yellow, K.paper, K.teal, K.pink, '#7c4a2e', K.navy, '#c84b6a', '#2fb85a', '#e9d6b0'];
  for (let i = 0; i < 16; i++) {
    const a = Q() * TAU;
    const d = Math.sqrt(Q()) * r;
    const x = -r * 0.4 + Math.cos(a) * d;
    const z = Math.sin(a) * d * 0.8;
    const s = 0.012 + Q() * 0.018;
    const c = TONES[Math.floor(Q() * TONES.length)];
    const sort = i % 4;
    if (sort === 3) {
      // a shank button: a dome
      g.add(P(G.dome(mm(s), 8, 3), c, x, 0.0, z));
    } else {
      g.add(cyl(s, s, 0.006, sort === 2 ? 6 : 12, c, x, 0.003, z));
      if (sort === 0) g.add(P(G.tor(s * 0.8, 0.0018, 3, 12), K.paper, x, 0.0065, z, { r: [RIGHT, 0, 0], noCast: true }));
      const holes = sort === 1 ? 2 : 4;
      for (let h = 0; h < holes; h++) {
        const ha = (h / holes) * TAU + 0.6;
        g.add(cyl(0.0025, 0.0025, 0.002, 4, K.night, x + Math.cos(ha) * s * 0.35, 0.0065, z + Math.sin(ha) * s * 0.35, FLAT));
      }
    }
  }
  // Three still in the tin.
  for (let i = 0; i < 3; i++) g.add(cyl(0.015, 0.015, 0.006, 10, TONES[i * 3], -r * 0.6 + (i - 1) * 0.02, 0.031, -r * 0.3 + (i % 2) * 0.012, FLAT));
  return g;
}

/**
 * Fabric swatches fanned out from the pin that holds them: seven cut squares of cloth, each a
 * colour and a weave of its own (a stripe, a check, a dot, plain silk), a pinked edge on each.
 */
export function westSwatches({ seed = 0 } = {}) {
  const g = group();
  const CLOTH = [['#2a3f7a', '#f2efe6'], ['#e4352b', '#ffd2c8'], ['#2fb8a8', '#fffaf0'], ['#ffcb47', '#e08a2c'], ['#9b7be0', '#d8c8ff'], ['#2f5d57', '#9fd4a6'], ['#ff8fb0', '#ffffff']];
  for (let i = 0; i < 7; i++) {
    const [base, mark] = CLOTH[(i + seed) % CLOTH.length];
    const a = -0.9 + i * 0.3;
    const sw = group(0, 0.002 + i * 0.0025, 0);
    sw.rotation.y = a;
    sw.add(box(0.1, 0.002, 0.07, base, 0.075, 0, 0));
    for (let k = 0; k < 6; k++) sw.add(P(G.cone(0.006, 0.008, 3), base, 0.13, 0, -0.03 + k * 0.012, { r: [0, 0, -RIGHT], s: [1, 1, 0.25], noCast: true }));
    const weave = i % 4;
    if (weave === 0) for (let k = 0; k < 4; k++) sw.add(box(0.1, 0.0022, 0.006, mark, 0.075, 0.0003, -0.027 + k * 0.018, FLAT));
    if (weave === 1) for (let k = 0; k < 4; k++) sw.add(box(0.006, 0.0022, 0.07, mark, 0.035 + k * 0.025, 0.0003, 0, FLAT), box(0.1, 0.0022, 0.005, mark, 0.075, 0.0003, -0.027 + k * 0.018, FLAT));
    if (weave === 2) for (let k = 0; k < 8; k++) sw.add(cyl(0.004, 0.004, 0.0024, 6, mark, 0.04 + (k % 4) * 0.022, 0.0003, -0.018 + Math.floor(k / 4) * 0.034, FLAT));
    g.add(sw);
  }
  g.add(cyl(0.008, 0.008, 0.03, 6, K.silver, 0.01, 0.015, 0, FLAT), ball(0.01, K.red, 0.01, 0.032, 0, FLAT));
  return g;
}

/**
 * The designer's sketch: a sheet of drawing paper with a gown drawn on it in a few lines and a
 * wash of colour, a smaller sheet under it, the pencil and a cake of tailor's chalk in two
 * colours beside it. No writing anywhere.
 */
export function westSketch({ ink = '#e4352b' } = {}) {
  const g = group();
  g.add(box(0.16, 0.003, 0.22, '#f3ecdc', -0.03, 0.0015, 0.02, { r: [0, 0.25, 0] }));
  const sheet = group(0, 0.004, 0);
  sheet.rotation.y = -0.1;
  sheet.add(box(0.18, 0.003, 0.24, K.paper, 0, 0, 0));
  const line = (pts, c = '#3d2b35', w = 0.0018) => sheet.add(P(bar(pts.map(([x, z]) => [x, 0.0022, z]), w, { sides: 3 }), c, 0, 0, 0, FLAT));
  // The figure: head, neck, a fitted bodice, a skirt that sweeps out; a wash of colour on the skirt.
  sheet.add(P(G.tor(0.012, 0.0016, 3, 10), '#3d2b35', 0, 0.0022, -0.085, { r: [RIGHT, 0, 0], noCast: true }));
  line([[-0.006, -0.072], [-0.02, -0.05], [-0.014, -0.01], [-0.06, 0.08], [0.0, 0.088], [0.06, 0.08], [0.014, -0.01], [0.02, -0.05], [0.006, -0.072]]);
  sheet.add(P(polySlab([[-0.012, 0.0], [-0.055, 0.075], [0.0, 0.082], [0.055, 0.075], [0.012, 0.0]], 0.0018, 0.001), ink, 0, 0, 0, FLAT));
  line([[-0.02, -0.05], [-0.034, -0.02], [-0.03, 0.01]]);
  line([[-0.07, -0.06], [-0.05, -0.04]], '#9aa5b8');
  line([[0.05, 0.03], [0.075, 0.03], [0.08, 0.05]], '#9aa5b8');
  // A small swatch of the cloth pinned at the corner.
  sheet.add(box(0.03, 0.002, 0.03, ink, 0.06, 0.003, -0.09, { r: [0, 0.3, 0] }), cyl(0.003, 0.003, 0.02, 4, K.silver, 0.062, 0.006, -0.09, { r: [RIGHT, 0, 0.4], noCast: true }));
  g.add(sheet);
  // The pencil, the chalk.
  g.add(cyl(0.007, 0.007, 0.16, 6, K.yellow, 0.13, 0.007, 0.0, { r: [RIGHT, 0, 0.2] }), P(G.cone(0.007, 0.022, 6), '#f2d39a', 0.146, 0.007, -0.088, { r: [-RIGHT, 0, -0.2], noCast: true }));
  g.add(P(G.cyl(0.026, 0.026, 0.008, 3), '#f2efe6', 0.13, 0.004, 0.13, { r: [0, 0.4, 0] }), P(G.cyl(0.024, 0.024, 0.008, 3), '#4f8fd6', 0.09, 0.004, 0.16, { r: [0, 1.3, 0] }));
  return g;
}

/**
 * A dressmaker's dummy on its turned stand, half pinned: a length of cloth draped from one
 * shoulder and pinned down one side, the other side still bare; a tape measure hangs round its
 * neck (its ticks, no figures), and a pincushion bracelet rides on the stand.
 */
export function westDummy({ cloth = '#2fb8a8', seed = 0 } = {}) {
  const g = group();
  const LIN = '#efe2c8';
  g.add(cyl(0.06, 0.07, 0.012, 3, K.woodDark, 0, 0.006, 0));
  for (let i = 0; i < 3; i++) g.add(stick(K.woodDark, [0, 0.03, 0], [Math.cos(i * 2.09) * 0.07, 0.004, Math.sin(i * 2.09) * 0.07], 0.008, FLAT));
  g.add(cyl(0.007, 0.009, 0.2, 6, K.wood, 0, 0.12, 0), cyl(0.016, 0.016, 0.012, 8, K.woodDark, 0, 0.2, 0));
  // The torso: a turned bust flattened front to back, a neck and its cap.
  g.add(P(turned([[0, 0], [0.05, 0], [0.058, 0.03], [0.05, 0.08], [0.062, 0.13], [0.056, 0.16], [0.03, 0.18], [0.016, 0.19], [0.016, 0.22], [0, 0.22]], 10), LIN, 0, 0.21, 0, { s: [1, 1, 0.72] }));
  g.add(cyl(0.018, 0.016, 0.01, 8, K.woodDark, 0, 0.435, 0), ball(0.008, K.woodDark, 0, 0.447, 0, FLAT));
  // The draped cloth: down from the left shoulder across the front to the right hip, pinned.
  g.add(P(polySlab([[-0.05, -0.04], [-0.02, -0.04], [0.06, 0.04], [0.065, 0.075], [-0.06, 0.06]], 0, 0.006), cloth, 0, 0.37, 0.036, { r: [-RIGHT + 0.12, 0, 0] }));
  g.add(P(polySlab([[-0.065, 0.0], [-0.02, 0.0], [-0.03, 0.14], [-0.08, 0.15]], 0, 0.005), cloth, 0, 0.21, 0.04, { r: [-RIGHT + 0.05, 0, 0] }));
  for (const [x, y] of [[-0.04, 0.4], [-0.01, 0.37], [0.02, 0.34], [0.045, 0.31], [-0.06, 0.3], [-0.06, 0.26]]) g.add(ball(0.004, [K.yellow, K.red, K.blue][Math.round(y * 100) % 3], x, y, 0.046, FLAT, 4, 3));
  // The tape round the neck, its ends hanging down the front.
  g.add(P(G.tor(0.022, 0.0025, 3, 12), K.yellow, 0, 0.405, 0, { r: [RIGHT + 0.2, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) {
    g.add(box(0.008, 0.11, 0.002, K.yellow, sx * 0.022, 0.35, 0.044 + (sx > 0 ? 0.004 : 0), { r: [0.05, 0, sx * 0.05], noCast: true }));
    for (let k = 0; k < 8; k++) g.add(box(0.004, 0.0012, 0.0024, K.night, sx * 0.022 - 0.002, 0.3 + k * 0.012, 0.046 + (sx > 0 ? 0.004 : 0), FLAT));
  }
  return g;
}

/** A spill of curling ribbon over the table: two colours, in loose spirals and a bow. */
export function westRibbon({ colors = ['#ff8fb0', '#ffcb47'] } = {}) {
  const g = group();
  colors.forEach((c, k) => {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = t * TAU * 3.2 + k * 1.4;
      pts.push([mm(-0.14 + t * 0.28 + Math.cos(a) * 0.025), mm(0.012 + Math.abs(Math.sin(a)) * 0.018), mm((k - 0.5) * 0.07 + Math.sin(a) * 0.025)]);
    }
    g.add(P(bar(pts, 0.004, { sides: 3, seg: 80 }), c, 0, 0, 0, FLAT));
  });
  // The bow at one end.
  for (const s of [-1, 1]) g.add(P(G.tor(0.022, 0.006, 3, 10), colors[0], 0.16 + s * 0.022, 0.008, -0.01, { r: [RIGHT, 0, 0], s: [1, 0.6, 1] }));
  g.add(ball(0.009, colors[0], 0.16, 0.008, -0.01, FLAT), box(0.006, 0.003, 0.05, colors[0], 0.15, 0.002, 0.02, { r: [0, 0.4, 0], noCast: true }), box(0.006, 0.003, 0.05, colors[0], 0.17, 0.002, 0.02, { r: [0, -0.4, 0], noCast: true }));
  return g;
}

// ================================================================ the Parc André-Citroën

/**
 * The dancing jets between the two glasshouses: a square of pale paving set with a grid of
 * nozzles that shoot up in patterns (a wave across, a ring, all at once), and children running
 * through it in their summer things, one with her arms up in the spray, one fleeing a jet that
 * has just caught him; a father at the edge holds the towel. `w` by `d`, along local X.
 */
export function westJets({ w = 0.44, d = 0.3, seed = 0 } = {}) {
  const g = group();
  g.add(P(geo(`westJets|${w}|${d}`, () => slab(roundedRect(w, d, 0.03), 0, 0.006)), '#efe6d6'));
  g.add(P(geo(`westJets|wet|${w}|${d}`, () => slab(roundedRect(w - 0.04, d - 0.04, 0.02), 0, 0.002)), '#d9e8ef', 0, 0.006, 0, FLAT));
  const NX = 6;
  const NZ = 4;
  const jets = [];
  for (let i = 0; i < NX; i++) {
    for (let k = 0; k < NZ; k++) {
      const x = -w / 2 + 0.05 + i * ((w - 0.1) / (NX - 1));
      const z = -d / 2 + 0.05 + k * ((d - 0.1) / (NZ - 1));
      g.add(cyl(0.007, 0.007, 0.002, 6, K.silverDark, x, 0.009, z, FLAT));
      const j = live(group(x, 0.008, z));
      const col = P(G.cyl(0.0035, 0.006, 1, 5), waterMat(), 0, 0.5, 0, FLAT);
      const cap = ball(0.008, '#ffffff', 0, 1, 0, FLAT, 5, 3);
      j.add(col, cap);
      g.add(ghost(j));
      jets.push({ j, col, cap, x, z, i, k });
    }
  }
  // The children: three running a loop through the grid, and the girl in the spray.
  const kids = [['#ff8fb0', SKIN[0]], ['#ffcb47', SKIN[2]], ['#2fb8a8', SKIN[1]]].map(([c, h], i) => {
    const kid = live(group());
    kid.rotation.order = 'YXZ';
    kid.add(fuse(`westJets|kid|${i}`, () => put(folk(c, { head: h, hair: i === 1 ? '#3d2b35' : '#7c4a2e', arms: i === 0 ? [[1, 0.01, 0.04, 0.0], [-1, -0.01, 0.04, 0.0]] : [[1, 0.0, -0.02, 0.03], [-1, 0.0, -0.02, -0.03]] }), 0, 0, 0, 0, 0.55)));
    g.add(kid);
    return kid;
  });
  const girl = live(group(0.02, 0.006, 0.0));
  girl.add(...put(folk('#9b7be0', { head: SKIN[1], hair: '#e9a23b', arms: [[1, 0.01, 0.05, 0.0], [-1, -0.01, 0.05, 0.0]] }), 0, 0, 0, 0, 0.55));
  g.add(girl);
  // The father with the towel, at the near edge.
  g.add(...put(folk('#3a6fd4', { head: SKIN[0], arms: [[1, 0.012, -0.01, 0.03]] }), w / 2 + 0.03, 0, d / 2 - 0.02, -0.8, 0.62));
  g.add(box(0.03, 0.05, 0.004, K.orange, w / 2 + 0.03, 0.032, d / 2 + 0.006, { r: [0, -0.8, 0], noCast: true }));
  const loop = [[-0.17, -0.1], [0.0, -0.11], [0.17, -0.08], [0.18, 0.08], [0.0, 0.1], [-0.18, 0.08], [-0.17, -0.1]];
  const total = pathLength(loop);
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 5;
    const mode = Math.floor(t / 6) % 3;
    for (const { col, cap, x, z, i, k } of jets) {
      let h;
      if (mode === 0) h = 0.5 + 0.5 * Math.sin(t * 3 - i * 0.9);
      else if (mode === 1) h = 0.5 + 0.5 * Math.sin(t * 3 - Math.hypot(x, z) * 30);
      else h = Math.sin(t * 2) > 0.3 ? 1 : 0.05 + 0.05 * ((i + k) % 2);
      const hh = Math.max(0.004, 0.02 + h * 0.12);
      col.scale.set(1, hh, 1);
      col.position.y = hh / 2;
      cap.position.y = hh;
    }
    kids.forEach((kid, i) => {
      const dd = ((t * 0.11 + i / 3) % 1) * total;
      along(loop, dd, spot);
      kid.position.set(spot.x, 0.006 + Math.abs(Math.sin(dd * 40)) * 0.012, spot.z);
      kid.rotation.set(0.15, spot.heading, 0);
    });
    girl.rotation.y = t * 1.5;
    girl.position.y = 0.006 + Math.abs(Math.sin(t * 5)) * 0.01;
  };
  return still(g);
}

/**
 * One of the serial gardens: a long room of planting, along local Z, hedged low on its two long
 * sides, a rill of water down its middle falling over little steps, its own colour in flower and
 * leaf, and at the far end (-z) a small glass pavilion. `hue` picks the colour and its planting:
 * 0 white (grasses and white roses), 1 gold (yellow flowers and clipped balls), 2 red (red
 * spikes and copper leaves), 3 silver (grey cushions and lavender), 4 blue (blue flowers and
 * tall irises), 5 green (ferns and box). A gardener works in some of them.
 */
export function westGardenRoom({ hue = 0, w = 0.1, l = 0.36, gardener = false } = {}) {
  const g = group();
  const HUES = [
    ['#f7f3ea', '#cfd8c4', '#b9d39a'], ['#ffcb47', '#f2a93b', '#8fcf5a'], ['#e4352b', '#b34a2e', '#7aa84e'],
    ['#c9d1dc', '#9b7be0', '#a8b8a0'], ['#4f8fd6', '#7b6fd6', '#6fb86a'], ['#3f9a3c', '#2f7a2c', '#5cc464'],
  ];
  const [main, second, leaf] = HUES[hue % HUES.length];
  const Q = rng(hue * 7 + 3);
  g.add(box(w, 0.006, l, '#b58e62', 0, 0.003, 0));
  for (const sx of [-1, 1]) g.add(box(0.014, 0.024, l, '#2f8a45', sx * (w / 2 - 0.007), 0.012, 0));
  // The rill: a narrow channel down the middle, three steps of water.
  for (let i = 0; i < 3; i++) g.add(box(0.014, 0.004, l / 3 - 0.01, waterMat(), 0, 0.007 + (2 - i) * 0.002, -l / 3 + i * (l / 3), FLAT));
  // The planting either side of the rill, of the room's colour.
  for (let i = 0; i < 9; i++) {
    for (const sx of [-1, 1]) {
      const x = sx * (w / 4 + 0.004);
      const z = -l / 2 + 0.03 + i * ((l - 0.06) / 8);
      const c = Q() < 0.6 ? main : second;
      const style = hue % 6;
      if (style === 0 || style === 3) g.add(P(G.ico(0.011, 0), Q() < 0.5 ? leaf : c, x, 0.014, z, { s: [1, 0.7, 1], noCast: true }));
      else if (style === 2 || style === 4) g.add(P(G.cone(0.007, 0.03 + Q() * 0.02, 5), c, x, 0.024, z, FLAT));
      else if (style === 1) g.add(ball(0.011, i % 2 ? leaf : c, x, 0.016, z, FLAT, 6, 4));
      else g.add(P(G.cone(0.012, 0.016, 5), leaf, x, 0.014, z, { r: [0, i, 0], noCast: true }));
      if (style === 0 && i % 2) g.add(ball(0.005, c, x, 0.026, z, FLAT, 4, 3));
      if (style === 5 && i % 3 === 0) g.add(ball(0.006, '#ffffff', x, 0.024, z, FLAT, 4, 3));
    }
  }
  // The pavilion: four thin posts, a glass box, a gilt finial of the room's colour.
  const pz = -l / 2 - 0.035;
  g.add(box(0.06, 0.004, 0.05, '#e3def0', 0, 0.002, pz));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(box(0.003, 0.07, 0.003, K.paper, sx * 0.026, 0.037, pz + sz * 0.021, FLAT));
  g.add(box(0.05, 0.06, 0.04, pane(), 0, 0.034, pz, FLAT), box(0.058, 0.006, 0.048, K.paper, 0, 0.074, pz));
  g.add(P(G.cone(0.008, 0.014, 4), main, 0, 0.084, pz, FLAT));
  if (gardener) {
    const man = live(group(0.0, 0.006, l / 2 + 0.02));
    man.add(...put(folk('#2f5d57', { head: SKIN[1], hat: '#e9c46a', arms: [[1, 0.0, -0.03, 0.03]] }), 0, 0, 0, Math.PI, 0.55));
    man.add(stick(K.woodDark, [0.015, 0.05, -0.02], [0.02, 0.0, -0.05], 0.003, FLAT));
    g.add(man);
    g.userData.tick = (env, ph = 0) => {
      man.rotation.x = -Math.max(0, Math.sin(env.t * 2 + ph)) * 0.3;
    };
    return still(g);
  }
  return g;
}

/**
 * The Arc's own finale, mended for the dressed roof: the three parachutes in blue, white and red
 * come down onto the roof terrace (`top`, its floor) one after the other, between the tourists.
 * Whoever lands gathers the canopy into a bundle at his side, rather than spreading it over the
 * people round him, and jumps about. Back in the sky every `every` seconds.
 */
export function westParaDrop({ top = 0.776, every = 14 } = {}) {
  const g = group();
  const jumpers = ['#3a6fd4', '#fffaf0', '#e4483c'].map((tint, i) => {
    const j = group();
    const man = fuse(`westJumper|${i}`, () => [
      ...personParts('#27376b', { head: SKIN[i] }),
      box(0.012, 0.07, 0.012, '#27376b', -0.03, 0.125, 0, { r: [0, 0, 0.5], noCast: true }),
      box(0.012, 0.07, 0.012, '#27376b', 0.03, 0.125, 0, { r: [0, 0, -0.5], noCast: true }),
    ]);
    man.scale.setScalar(1.3);
    const chute = live(fuse(`westChute|${tint}`, () => [
      P(G.dome(0.15, 10, 4), tint, 0, 0.4, 0, { s: [1, 0.7, 1] }),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => box(0.005, 0.22, 0.005, tint, sx * 0.065, 0.3, sz * 0.065, { r: [sz * 0.36, 0, -sx * 0.36], noCast: true })),
    ]));
    j.add(man, chute);
    j.visible = false;
    g.add(ghost(live(j)));
    return { j, chute, z: (i - 1) * 0.25 };
  });
  span(g, [[-0.3, 2.4, -0.5], [0.3, 2.4, 0.5]]);
  const FALL = 4.2;
  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0.3, every);
    jumpers.forEach(({ j, chute, z }, i) => {
      const u = c - i * 0.8;
      const gone = smooth((c - (every - 1.6)) / 0.4);
      j.visible = c >= 0 && u > 0 && gone < 1;
      if (!j.visible) return;
      const fall = clamp01(u / FALL);
      const down = u >= FALL;
      const sway = (1 - fall) * Math.sin(u * 2.2 + i * 2);
      const hop = down ? Math.abs(Math.sin((u - FALL) * 7)) * 0.035 * (1 - smooth((u - FALL - 2) / 3)) : 0;
      j.position.set(sway * 0.12, top + (1 - fall) * 1.6 + hop, z + sway * 0.04 * (i - 1));
      j.rotation.z = sway * -0.25;
      j.scale.setScalar(1 - gone);
      // The canopy sinks and is gathered in: a small round bundle on the roof by his side.
      const open = down ? 1 - smooth((u - FALL) / 0.9) : 1;
      const k = 0.16 + 0.84 * open;
      chute.scale.set(k, k, k);
      chute.position.set((1 - open) * 0.06, -(1 - open) * (0.04 + hop), (1 - open) * 0.02);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
