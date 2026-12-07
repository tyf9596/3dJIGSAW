// The small things of the faces of level "north" of Paris (prefix north). See docs/paris-faces.md.
//
// Every export is a prop builder, front toward +z, standing on y = 0. Each belongs to one place of
// the fifth level (La Villette, the Canal Saint-Martin, the football ground, Montmartre, the
// Buttes-Chaumont, the Bastille), has something going on, and is never twice alike where it takes
// a seed. Whatever moves is a plain function of env.t and env.since, marked live or fused; the
// rest merges into its tile.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, turned, bar, frustum, pierced, squareDome, ridgeRoof, railing } from '../../kit.js';
import { planeTree } from './garden.js';
import { fuse, live, ghost, SKIN, smooth, hump, clamp01, sinceOf, cycle, dice, STILL, lerp, span, burst, burstPose } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);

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
function dealt(Q, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Q() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const K = {
  red: '#e4483c', blue: '#3a6fd4', yellow: '#ffcb47', pink: '#ff8fb0', orange: '#ff9a3c', violet: '#9b7be0', teal: '#2fb8a8',
  green: '#2fb85a', navy: '#27376b', night: '#3d2b35', iron: '#4b3f52', cream: '#fff6e4', paper: '#fffaf0', white: '#fffaf0',
  wood: '#c9925e', woodDark: '#96603a', stone: '#efe0c0', stoneShade: '#dcc9a2', stoneDark: '#c4ae86',
  steel: '#8396b0', steelDark: '#5e6e88', steelLight: '#b4c3d6', leaf: '#3fb85a', lawn: '#62d24a', lawnDark: '#4fbf3f',
  sky: '#9fd3f0', skyDark: '#6fb6e0', moon: '#fff1c4',
};
const BRIGHT = [K.red, K.blue, K.yellow, K.pink, K.teal, K.orange, K.violet, K.green];

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
const spin = new THREE.Quaternion();
const turnBy = new THREE.Euler();

/** A square bar from a to b ([x, y, z] each), `w` thick. */
function stick(c, a, b, w = 0.006, o = FLAT) {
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
 * place from the shoulder. `sit` gives a seated one (the seat under the origin, legs to +z, the
 * shins hanging `drop` down). `k` scales it (a child is about 0.7).
 */
function folk(body, { head = SKIN[0], hat = null, arms = [], sit = false, legs = body, drop = 0.03, hair = null, k = 1 } = {}) {
  const parts = [];
  const top = sit ? 0.07 : 0.092;
  if (sit) {
    parts.push(cyl(0.02, 0.028, 0.07, 6, body, 0, 0.035, 0), ball(0.031, head, 0, 0.1, 0, null, 7, 5));
    parts.push(box(0.044, 0.018, 0.04, legs, 0, 0.009, 0.036));
    if (drop > 0) parts.push(box(0.04, drop, 0.014, legs, 0, -drop / 2, 0.049));
  } else {
    parts.push(cyl(0.02, 0.03, 0.092, 6, body, 0, 0.046, 0), ball(0.031, head, 0, 0.122, 0, null, 7, 5));
  }
  if (hat) parts.push(cyl(0.034, 0.034, 0.014, 7, hat, 0, top + 0.061, 0, FLAT));
  if (hair) parts.push(ball(0.033, hair, 0, top + 0.036, -0.006, FLAT, 7, 5));
  for (const [side, dx, dy, dz] of arms) {
    const sh = [side * 0.023, top - 0.012, 0];
    parts.push(stick(body, sh, [sh[0] + dx, sh[1] + dy, sh[2] + dz], 0.011));
  }
  if (k !== 1) put(parts, 0, 0, 0, 0, k);
  return parts;
}

const still = (g) => {
  g.userData.tick(STILL, 0);
  return g;
};

/** A disc standing up in the XY plane (a moon on a screen, a wheel seen from the side). */
const upright = (r, h, seg, c, x, y, z, o = {}) => P(G.cyl(mm(r), mm(r), mm(h), seg), c, x, y, z, { ...o, r: [RIGHT, 0, 0] });

// ================================================================ La Villette (T)

/**
 * A deckchair facing +z: wooden frame, a sling of two stripes. Returns parts. The seat's low
 * front is at z = +0.03, its back up at z = -0.035.
 */
function deckchair(a, b) {
  const parts = [];
  for (const sx of [-1, 1]) {
    parts.push(stick(K.woodDark, [sx * 0.025, 0, 0.038], [sx * 0.025, 0.08, -0.036], 0.005));
    parts.push(stick(K.woodDark, [sx * 0.025, 0, -0.03], [sx * 0.025, 0.042, 0.008], 0.004));
  }
  const tilt = { r: [0.86, 0, 0] };
  parts.push(box(0.046, 0.004, 0.092, a, 0, 0.042, 0.002, tilt));
  parts.push(box(0.016, 0.005, 0.088, b, -0.0115, 0.042, 0.002, tilt), box(0.016, 0.005, 0.088, b, 0.0115, 0.042, 0.002, tilt));
  return parts;
}

/** Somebody lying back in a deckchair (put on the chair's origin). */
function lounger(shirt, head, legs) {
  return [
    cyl(0.019, 0.024, 0.06, 6, shirt, 0, 0.06, -0.012, { r: [-0.86, 0, 0] }),
    ball(0.028, head, 0, 0.096, -0.04, null, 7, 5),
    box(0.04, 0.016, 0.05, legs, 0, 0.034, 0.03, { r: [0.25, 0, 0] }),
    box(0.036, 0.034, 0.014, legs, 0, 0.018, 0.058),
  ];
}

/**
 * The open-air cinema of the meadow at La Villette: a big screen on scaffolding with its guy
 * ropes, a speaker either side, two rows of deckchairs each in its own stripes, and a projector at
 * the back with its reels going round. On the screen a film everybody knows: the moon with a
 * rocket in its eye. A child at the back stands up on her chair and waves at the screen.
 */
export function northCinema({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 3);
  const add = (...m) => g.add(...m);
  const SW = 0.38;
  // scaffolding, frame and screen
  for (const sx of [-1, 1]) {
    add(box(0.014, 0.34, 0.014, K.night, sx * (SW / 2 + 0.006), 0.17, 0));
    add(stick(K.iron, [sx * (SW / 2 + 0.006), 0.3, -0.006], [sx * (SW / 2 + 0.006), 0, -0.13], 0.008));
    add(stick(K.iron, [sx * (SW / 2 + 0.006), 0.16, -0.006], [sx * (SW / 2 - 0.08), 0, -0.1], 0.006));
    add(stick('#d9cbb0', [sx * (SW / 2 + 0.006), 0.33, 0], [sx * (SW / 2 + 0.12), 0, -0.04], 0.002));
    add(box(0.012, 0.01, 0.012, K.woodDark, sx * (SW / 2 + 0.12), 0.005, -0.04));
    // speakers on crates
    add(box(0.05, 0.03, 0.04, K.wood, sx * (SW / 2 + 0.05), 0.015, 0.03), box(0.044, 0.07, 0.038, K.night, sx * (SW / 2 + 0.05), 0.065, 0.03));
    add(upright(0.014, 0.004, 10, '#6b5f74', sx * (SW / 2 + 0.05), 0.078, 0.05, FLAT), upright(0.008, 0.004, 8, '#6b5f74', sx * (SW / 2 + 0.05), 0.046, 0.05, FLAT));
  }
  add(box(SW + 0.02, 0.006, 0.01, K.night, 0, 0.34, 0));
  add(box(SW, 0.23, 0.01, K.night, 0, 0.205, 0));
  add(box(SW - 0.02, 0.21, 0.004, K.paper, 0, 0.205, 0.007));
  add(box(SW - 0.05, 0.18, 0.003, '#24305e', 0, 0.207, 0.0095, FLAT));
  // the film: a moon with a face, a rocket in its eye, stars and a ringed planet
  const mx = 0.06;
  const my = 0.2;
  add(upright(0.062, 0.003, 14, K.moon, mx, my, 0.0115, FLAT));
  add(upright(0.012, 0.002, 8, '#f2dc9c', mx - 0.03, my - 0.03, 0.0135, FLAT), upright(0.008, 0.002, 8, '#f2dc9c', mx + 0.032, my + 0.03, 0.0135, FLAT));
  add(box(0.012, 0.006, 0.002, K.night, mx + 0.024, my + 0.012, 0.014, FLAT));
  add(box(0.034, 0.005, 0.002, '#c46a52', mx + 0.006, my - 0.026, 0.014, { r: [0, 0, 0.12], noCast: true }));
  add(box(0.006, 0.004, 0.002, '#c46a52', mx - 0.012, my - 0.022, 0.014, { r: [0, 0, 0.6], noCast: true }));
  // the rocket, nose in the moon's other eye
  const rocket = [
    P(G.cone(0.011, 0.026, 8), '#cfd6e2', 0, 0, 0, { r: [-RIGHT, 0, 0] }),
    cyl(0.011, 0.011, 0.04, 8, '#cfd6e2', 0, 0, 0.033, { r: [RIGHT, 0, 0] }),
    box(0.03, 0.003, 0.012, K.red, 0, 0, 0.05),
  ];
  add(...put(rocket, mx - 0.016, my + 0.016, 0.03, 0.5, 1, -0.35));
  [[-0.15, 0.27], [-0.1, 0.16], [-0.04, 0.28], [0.15, 0.27], [0.16, 0.14], [-0.15, 0.13]].forEach(([x, y], i) => add(box(i % 2 ? 0.006 : 0.008, i % 2 ? 0.006 : 0.008, 0.002, glow('#fff6c4', '#ffe27a', 0.8), x, y, 0.012, { r: [0, 0, 0.78], noCast: true })));
  add(upright(0.016, 0.002, 10, '#ff9fb0', -0.1, 0.235, 0.012, FLAT), P(G.tor(0.025, 0.003, 4, 14), '#ffd24d', -0.1, 0.235, 0.0125, { r: [0.3, 0, 0.4], noCast: true }));
  // the deckchairs, two rows facing the screen, no two alike
  const stripes = dealt(Q, BRIGHT);
  const fabric = [K.paper, K.cream, '#bfe6f2', '#ffe0a8'];
  const crowd = [];
  let n = 0;
  for (const [row, z] of [[0, 0.17], [1, 0.27]]) {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.072 + (row ? 0.03 : -0.01);
      const ry = Math.PI + (Q() - 0.5) * 0.35;
      add(...put(deckchair(fabric[(i + row) % 4], stripes[n % stripes.length]), x, 0, z, ry));
      const who = Q();
      if (who < 0.62 && !(row === 1 && i === 1)) {
        add(...put(lounger(stripes[(n + 3) % stripes.length], SKIN[(n + row) % 3], pick(Q, [K.navy, '#6b5560', K.blue, '#8a8fa6'])), x, 0, z, ry));
        if (who < 0.25) add(...put([box(0.016, 0.02, 0.014, K.red, 0, 0, 0), box(0.0165, 0.006, 0.0145, K.paper, 0, 0.004, 0), ball(0.009, '#fff3c4', 0, 0.013, 0, FLAT, 5, 3)], x + 0.034, 0, z - 0.006, ry));
      } else if (who < 0.8 && !(row === 1 && i === 1)) {
        add(box(0.028, 0.004, 0.022, pick(Q, [K.red, K.blue, K.teal]), x, 0.045, z, { r: [0, Q(), 0], noCast: true }));
      }
      crowd.push([x, z]);
      n++;
    }
  }
  // the child standing on a chair at the back, waving
  const kidAt = crowd[5];
  const kid = fuse('northCinema|kid', () => folk(K.yellow, { head: SKIN[1], hair: '#8a5a3c', k: 0.7, arms: [[1, 0.01, 0.04, -0.01], [-1, -0.004, -0.03, 0.004]] }));
  kid.position.set(kidAt[0], 0.04, kidAt[1]);
  kid.rotation.y = Math.PI;
  add(kid);
  // the projector on its stand at the back, two reels going round
  const pz = 0.4;
  for (const [x, z] of [[-0.03, pz + 0.03], [0.03, pz + 0.03], [0, pz - 0.035]]) add(stick(K.iron, [x, 0, z], [0, 0.075, pz], 0.005));
  add(box(0.05, 0.036, 0.07, '#6b5f74', 0, 0.095, pz), box(0.03, 0.026, 0.03, K.night, 0, 0.095, pz - 0.045));
  add(upright(0.012, 0.014, 8, glow('#fff6c4', '#ffe27a', 1), 0, 0.095, pz - 0.062, FLAT));
  const reels = [-0.02, 0.03].map((dz) => {
    const r = live(P(G.tor(0.024, 0.004, 4, 12), K.night, 0, 0.14, pz + dz, { r: [0, RIGHT, 0], noCast: true }));
    r.add(box(0.004, 0.046, 0.004, K.night, 0, 0, 0, FLAT), box(0.004, 0.004, 0.046, K.night, 0, 0, 0, FLAT));
    r.rotation.order = 'YXZ';
    add(r);
    return r;
  });
  add(...put(folk('#8a8fa6', { head: SKIN[2], hat: K.night, arms: [[-1, 0.01, -0.01, -0.03]] }), 0.07, 0, pz + 0.02, Math.PI + 0.3));
  g.userData.tick = (env, ph = 0) => {
    for (const r of reels) r.rotation.x = env.t * 2.4 + ph;
    const wave = Math.sin(env.t * 9 + ph);
    kid.position.y = 0.04 + Math.abs(Math.sin(env.t * 3.1 + ph)) * 0.012;
    kid.rotation.z = wave * 0.06;
  };
  return still(g);
}

/**
 * The bicycle buried in the meadow: only the top of a front wheel, the handlebars, the saddle and
 * a pedal come up out of the grass, each from its own mound, all in pale sky blue. A boy walks
 * the top of the tyre like a tightrope, arms out, and a girl sits on the saddle swinging her legs.
 */
export function northBicycle({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const frame = K.sky;
  const R = 0.12;
  const wx = 0.16;
  const mound = (x, z, r, c = K.lawnDark) => add(P(G.sph(1, 10, 6), c, x, 0, z, { s: [r, r * 0.42, r * 0.85] }));
  // the wheel: tyre, rim, spokes and a half-sunk hub
  add(P(G.tor(R, 0.014, 6, 22, Math.PI), '#3d4a66', wx, 0, 0));
  add(P(G.tor(R - 0.016, 0.006, 4, 20, Math.PI), frame, wx, 0, 0, FLAT));
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * Math.PI;
    add(stick('#e9f4fb', [wx, 0.012, 0], [wx + Math.cos(a) * (R - 0.02), Math.sin(a) * (R - 0.02), 0], 0.003));
  }
  add(upright(0.022, 0.03, 10, frame, wx, 0.006, 0));
  mound(wx - R, 0, 0.04);
  mound(wx + R, 0, 0.04, '#58c845');
  mound(wx, 0, 0.05);
  // the fork and the handlebars
  for (const sz of [-1, 1]) add(stick(frame, [wx, 0.01, sz * 0.024], [0.075, 0.145, sz * 0.02], 0.011));
  add(box(0.024, 0.014, 0.056, frame, 0.075, 0.148, 0));
  add(stick(frame, [0.075, 0.15, 0], [0.045, 0.172, 0], 0.016));
  add(P(bar([[0.03, 0.17, -0.08], [0.05, 0.18, -0.05], [0.045, 0.175, 0], [0.05, 0.18, 0.05], [0.03, 0.17, 0.08]], 0.008, { sides: 6 }), frame, 0, 0, 0));
  for (const sz of [-1, 1]) add(cyl(0.011, 0.011, 0.034, 6, K.paper, 0.026, 0.17, sz * 0.092, { r: [RIGHT, 0, 0] }));
  add(cyl(0.016, 0.016, 0.01, 8, frame, 0.042, 0.17, 0));
  add(cyl(0.008, 0.008, 0.02, 6, K.yellow, 0.05, 0.18, 0.06, FLAT));
  // the saddle on its post, the pedal on its crank
  add(stick(frame, [-0.2, 0, 0], [-0.22, 0.14, 0], 0.014));
  mound(-0.2, 0, 0.045, '#58c845');
  add(P(G.sph(1, 8, 5), K.navy, -0.225, 0.152, 0, { s: [0.052, 0.016, 0.03] }));
  add(P(G.sph(1, 6, 4), K.navy, -0.18, 0.15, 0, { s: [0.03, 0.012, 0.014] }));
  add(stick(frame, [-0.06, 0, 0.09], [-0.03, 0.07, 0.1], 0.012));
  add(box(0.05, 0.012, 0.028, K.paper, -0.028, 0.074, 0.112, { r: [0, 0.2, 0] }), box(0.054, 0.004, 0.012, '#3d4a66', -0.028, 0.081, 0.112, { r: [0, 0.2, 0], noCast: true }));
  mound(-0.06, 0.09, 0.035);
  // the girl on the saddle
  const girl = fuse('northBicycle|girl', () => put(folk(K.pink, { head: SKIN[0], hair: '#e9c46a', sit: true, legs: K.navy, drop: 0.04, k: 0.7, arms: [[1, 0.004, -0.02, 0.02], [-1, -0.004, -0.02, 0.02]] }), 0, 0, 0, RIGHT));
  girl.position.set(-0.225, 0.16, 0);
  add(girl);
  // the boy on the tyre
  const boy = fuse(`northBicycle|boy|${seed % 2}`, () => folk(seed % 2 ? K.teal : K.orange, { head: SKIN[seed % 2 ? 2 : 1], k: 0.7, arms: [[1, 0.05, 0.012, 0], [-1, -0.05, 0.012, 0]] }));
  boy.rotation.order = 'YXZ';
  add(boy);
  g.userData.tick = (env, ph = 0) => {
    const a = RIGHT + Math.sin(env.t * 0.7 + ph) * 0.55;
    boy.position.set(wx + Math.cos(a) * (R + 0.012), Math.sin(a) * (R + 0.012), 0);
    boy.rotation.set(0, RIGHT * Math.sign(Math.cos(env.t * 0.7 + ph)), (a - RIGHT) * 1 + Math.sin(env.t * 5) * 0.08);
    girl.rotation.z = Math.sin(env.t * 2 + ph) * 0.04;
  };
  return still(g);
}

/**
 * A submarine of the navy, retired to dry land by the canal: a long grey hull on three concrete
 * cradles, portholes down its side, the conning tower with its rail and a periscope that keeps
 * looking round, rudders and a propeller at the tail, a stair up to the deck. Every so often a
 * sailor in a striped jersey and a red pompom puts his head out of the forward hatch.
 */
export function northSubmarine() {
  const g = group();
  const add = (...m) => g.add(...m);
  const H = 0.085;
  const hullProfile = [[0, 0], [0.014, 0.01], [0.032, 0.05], [0.046, 0.12], [0.05, 0.22], [0.048, 0.33], [0.038, 0.4], [0.02, 0.44], [0, 0.46]];
  const hull = P(turned(hullProfile, 12), K.steel, 0.23, H, 0, { r: [0, 0, RIGHT] });
  add(hull);
  add(P(turned(hullProfile.map(([r, y]) => [mm(r * 1.03), y]), 12, Math.PI, Math.PI), '#c2493f', 0.23, H - 0.002, 0, { r: [0, 0, RIGHT], s: [1, 1, 1] }));
  // the deck and the tower
  add(box(0.3, 0.008, 0.036, K.steelDark, 0.01, H + 0.05, 0));
  add(P(frustum(0.1, 0.034, 0.08, 0.026, 0.07), K.steel, -0.02, H + 0.05, 0));
  add(box(0.08, 0.006, 0.028, K.steelDark, -0.02, H + 0.123, 0));
  for (const sz of [-1, 1]) add(...railing(0.07, 0.02, K.iron, { pitch: 0.018, x: -0.02, y: H + 0.126, z: sz * 0.013 }));
  add(box(0.03, 0.004, 0.028, K.steel, 0.03, H + 0.04, 0, { r: [0, 0, 0.1] }));
  const scope = live(group(-0.04, H + 0.126, 0));
  scope.add(cyl(0.004, 0.004, 0.07, 5, K.steelDark, 0, 0.035, 0), box(0.012, 0.008, 0.008, K.steelDark, 0.004, 0.072, 0), box(0.002, 0.006, 0.006, K.sky, 0.011, 0.072, 0, FLAT));
  add(scope);
  add(cyl(0.002, 0.002, 0.05, 4, K.steelDark, 0.0, H + 0.15, 0, FLAT));
  add(box(0.02, 0.014, 0.002, K.blue, 0.009, H + 0.165, 0, FLAT), box(0.007, 0.0145, 0.0025, K.paper, 0.009, H + 0.165, 0, FLAT), box(0.007, 0.0145, 0.0025, K.red, 0.016, H + 0.165, 0, FLAT));
  // portholes along the near side, hatches along the deck
  for (let i = 0; i < 6; i++) add(upright(0.006, 0.006, 8, '#bfe6f2', -0.15 + i * 0.06, H + 0.012, 0.046, FLAT));
  add(cyl(0.012, 0.012, 0.006, 8, K.steelDark, 0.12, H + 0.057, 0));
  add(cyl(0.012, 0.012, 0.004, 8, K.steelDark, 0.11, H + 0.068, -0.004, { r: [0, 0, 1.2] }));
  // rudders and the propeller
  add(box(0.05, 0.004, 0.1, K.steelDark, -0.19, H, 0), box(0.05, 0.1, 0.004, K.steelDark, -0.19, H, 0));
  const prop = live(group(-0.236, H, 0));
  for (let i = 0; i < 3; i++) prop.add(box(0.004, 0.036, 0.012, '#d9a54a', 0, 0.018, 0, { r: [(i / 3) * TAU, 0.4, 0] }));
  prop.children.forEach((b, i) => {
    const a = (i / 3) * TAU;
    b.position.set(0, Math.cos(a) * 0.018, Math.sin(a) * 0.018);
    b.rotation.set(a, 0, 0.4);
  });
  prop.add(ball(0.008, '#d9a54a', 0, 0, 0, FLAT));
  add(prop);
  // the cradles and the stair
  for (const x of [-0.12, 0.04, 0.18]) {
    add(box(0.04, 0.044, 0.11, '#e8dcc8', x, 0.022, 0), box(0.044, 0.006, 0.114, '#cdbfa6', x, 0.003, 0));
  }
  for (let i = 0; i < 5; i++) add(box(0.04, 0.008, 0.018, K.stoneShade, 0.075, 0.012 + i * 0.026, 0.13 - i * 0.017));
  for (const sx of [-1, 1]) add(stick(K.iron, [0.075 + sx * 0.022, 0.03, 0.14], [0.075 + sx * 0.022, 0.15, 0.045], 0.004));
  // the sailor
  const sailor = fuse('northSubmarine|sailor', () => [
    cyl(0.018, 0.02, 0.05, 7, K.paper, 0, 0.025, 0),
    cyl(0.0185, 0.0195, 0.008, 7, K.navy, 0, 0.012, 0, FLAT), cyl(0.0185, 0.019, 0.008, 7, K.navy, 0, 0.03, 0, FLAT),
    ball(0.024, SKIN[0], 0, 0.068, 0, null, 7, 5),
    cyl(0.026, 0.024, 0.012, 8, K.paper, 0, 0.09, 0, FLAT),
    ball(0.008, K.red, 0, 0.1, 0, FLAT, 5, 3),
    stick(K.paper, [0.018, 0.04, 0], [0.04, 0.085, 0.01], 0.008),
  ]);
  sailor.scale.setScalar(0.72);
  sailor.position.set(0.12, H, 0);
  add(sailor);
  g.userData.tick = (env, ph = 0) => {
    scope.rotation.y = Math.sin(env.t * 0.5 + ph) * 2.4;
    prop.rotation.x = env.t * 0.8;
    const u = (env.t + ph * 3) % 9;
    const up = smooth(u / 0.6) * (1 - smooth((u - 3.4) / 0.6));
    sailor.position.y = H + up * 0.04;
    sailor.visible = up > 0.02;
    sailor.rotation.y = Math.sin(env.t * 1.5) * 0.6 * up;
  };
  return still(g);
}

/**
 * The dragon of the children's garden: a teal dragon whose back rises in humps out of a lawn,
 * with orange spines, a grinning head with horns and a red tongue, a ladder up the last hump and
 * a slide down its tail. A child climbs, slides down the tail and runs round to climb again;
 * another rides on its head.
 */
export function northDragon({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const body = seed % 2 ? '#4f9bf0' : '#2fb8a8';
  const belly = seed % 2 ? '#b9dcff' : '#bff0d8';
  const spine = seed % 2 ? '#ffcb47' : '#ff9a3c';
  const back = [[-0.27, 0.15, 0], [-0.23, 0.12, 0], [-0.18, 0.05, 0], [-0.14, 0.0, 0], [-0.09, 0.08, 0], [-0.03, 0.14, 0], [0.02, 0.08, 0], [0.05, 0.0, 0], [0.09, 0.07, 0], [0.13, 0.11, 0], [0.17, 0.05, 0], [0.21, 0.0, 0], [0.25, 0.03, 0], [0.265, 0.07, 0], [0.25, 0.09, 0]];
  add(P(bar(back, 0.03, { sides: 8, seg: 70 }), body, 0, 0, 0));
  add(P(bar(back.slice(0, 4).map(([x, y]) => [x + 0.004, y - 0.012, 0]), 0.026, { sides: 6, seg: 16 }), belly, 0, 0, 0));
  // spines on the crowns of the humps and a fan at the tail
  [[-0.21, 0.145, 0.5], [-0.05, 0.168, -0.4], [-0.025, 0.172, 0], [0.0, 0.16, 0.5], [0.11, 0.135, -0.3], [0.135, 0.14, 0.1], [0.158, 0.125, 0.6]].forEach(([x, y, r]) => add(P(G.cone(0.014, 0.034, 4), spine, x, y, 0, { r: [0, 0, r] })));
  add(P(G.cone(0.03, 0.05, 4), spine, 0.24, 0.115, 0, { r: [0, 0, 0.9], s: [1, 1, 0.35] }));
  // the head: a round skull, a long snout, the jaw dropped open, eyes on top, horns swept back
  const hx = -0.3;
  const hy = 0.17;
  add(P(G.sph(1, 9, 7), body, hx, hy, 0, { s: [0.05, 0.042, 0.046] }));
  add(P(G.sph(1, 8, 6), body, hx - 0.05, hy - 0.004, 0, { s: [0.045, 0.024, 0.034] }));
  add(P(G.sph(1, 8, 5), belly, hx - 0.04, hy - 0.04, 0, { s: [0.042, 0.012, 0.03], r: [0, 0, -0.35] }));
  add(box(0.034, 0.006, 0.026, K.red, hx - 0.045, hy - 0.026, 0, { r: [0, 0, -0.2], noCast: true }));
  for (const sz of [-1, 1]) {
    add(ball(0.016, K.paper, hx + 0.004, hy + 0.04, sz * 0.022, FLAT, 7, 5), ball(0.008, K.night, hx - 0.008, hy + 0.044, sz * 0.026, FLAT, 5, 3));
    add(P(G.cone(0.009, 0.06, 5), spine, hx + 0.04, hy + 0.04, sz * 0.024, { r: [sz * 0.25, 0, -1.05] }));
    add(ball(0.006, K.night, hx - 0.092, hy + 0.008, sz * 0.012, FLAT, 4, 3));
    add(P(G.cone(0.006, 0.014, 4), K.paper, hx - 0.07, hy - 0.022, sz * 0.02, { r: [Math.PI, 0, 0], noCast: true }));
  }
  // two puffs of smoke from the nostrils, now and then
  const puffs = [0, 1].map((i) => {
    const p = ghost(live(ball(0.014, mat('#ffffff', { transparent: true, opacity: 0.8, depthWrite: false }), hx - 0.1, hy + 0.01, (i ? 1 : -1) * 0.012, FLAT, 6, 4)));
    add(p);
    return p;
  });
  // belly patches where it meets the lawn
  for (const x of [-0.14, 0.05, 0.21]) add(P(G.sph(1, 8, 4), '#4fbf3f', x, 0, 0, { s: [0.05, 0.016, 0.05] }));
  // the ladder up the last hump, the slide down the tail
  const lx = 0.13;
  for (const sz of [0.04, 0.072]) add(stick(K.yellow, [lx + 0.04, 0, sz], [lx + 0.012, 0.13, sz], 0.006));
  for (let i = 1; i < 5; i++) add(stick(K.yellow, [lx + 0.04 - i * 0.0056, i * 0.026, 0.04], [lx + 0.04 - i * 0.0056, i * 0.026, 0.072], 0.004));
  const S0 = [0.15, 0.145];
  const S1 = [0.36, 0.012];
  const ang = Math.atan2(S0[1] - S1[1], S1[0] - S0[0]);
  const len = Math.hypot(S1[0] - S0[0], S0[1] - S1[1]);
  add(box(len, 0.006, 0.05, K.red, (S0[0] + S1[0]) / 2, (S0[1] + S1[1]) / 2, 0.056, { r: [0, 0, -ang] }));
  for (const sz of [0.031, 0.081]) add(box(len, 0.016, 0.004, '#ff6a5a', (S0[0] + S1[0]) / 2, (S0[1] + S1[1]) / 2 + 0.006, sz, { r: [0, 0, -ang] }));
  add(stick(K.yellow, [S1[0] - 0.02, 0, 0.056], [S1[0] - 0.02, 0.022, 0.056], 0.006));
  add(box(0.04, 0.008, 0.05, K.red, S1[0] + 0.012, 0.006, 0.056));
  // a child riding the highest hump
  add(...put(folk(K.yellow, { head: SKIN[2], hair: K.night, sit: true, legs: K.blue, drop: 0.024, k: 0.6, arms: [[1, 0.0, 0.04, 0.0], [-1, 0, 0.03, 0.01]] }), -0.03, 0.168, 0, -RIGHT));
  // the child who slides
  const kid = fuse(`northDragon|kid|${seed % 3}`, () => folk(pick(rng(seed), [K.pink, K.violet, K.orange]), { head: SKIN[seed % 3], k: 0.62, arms: [[1, 0.03, 0.03, 0], [-1, -0.03, 0.03, 0]] }));
  kid.rotation.order = 'YXZ';
  add(kid);
  const way = (u, out) => {
    // 0-2 s climb, 2-2.6 s sit down at the top, 2.6-3.4 s slide, 3.4-6 s run back round
    if (u < 2) {
      const k = u / 2;
      out.set(lx + 0.03 - k * 0.02, k * 0.13, 0.056);
      return [0, -RIGHT, 0];
    }
    if (u < 2.6) {
      out.set(S0[0], S0[1] + 0.003, 0.056);
      return [0, RIGHT, 0];
    }
    if (u < 3.4) {
      const k = smooth((u - 2.6) / 0.8);
      out.set(lerp(S0[0], S1[0], k), lerp(S0[1], S1[1], k) + 0.003, 0.056);
      return [0, RIGHT, -ang];
    }
    const k = (u - 3.4) / 2.6;
    const a = k * Math.PI;
    out.set(lerp(S1[0] + 0.02, lx + 0.05, k), Math.abs(Math.sin(k * 30)) * 0.008, 0.056 + Math.sin(a) * 0.1);
    return [0, k < 0.5 ? Math.PI * 0.75 : -Math.PI * 0.75 - 0.3, 0];
  };
  const at = new THREE.Vector3();
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t * 0.9 + ph * 2 + seed) % 6;
    const [rx, ry, rz] = way(u, at);
    kid.position.copy(at);
    kid.rotation.set(rx, ry, rz);
    puffs.forEach((p, i) => {
      const k = ((env.t + ph) % 4.5) / 1.4 - i * 0.12;
      p.visible = k > 0 && k < 1;
      p.position.set(hx - 0.1 - k * 0.07, hy + 0.01 + k * 0.05, (i ? 1 : -1) * (0.012 + k * 0.02));
      p.scale.setScalar(0.4 + k * 1.2);
    });
  };
  return still(g);
}

// ================================================================ the Canal Saint-Martin (F)

const QUAY_DROP = -0.08; // the water's surface, from the top of the quay

/**
 * Friends sitting on the edge of the quay with their legs over the water (the edge along x at
 * z = 0, the water toward +z). `seed` deals who is there and what they brought: a bottle and two
 * glasses, a guitar, a baguette, a book, a dog that would rather be lying down. One of them sways
 * to the music.
 */
export function northQuaySitters({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed * 5 + 1);
  const add = (...m) => g.add(...m);
  const n = 2 + (seed % 2);
  const coats = dealt(Q, ['#e4483c', '#3a6fd4', '#ffcb47', '#2fb8a8', '#ff8fb0', '#9b7be0', '#f08a3c']);
  const legs = dealt(Q, [K.navy, '#6b5560', '#3a6fd4', '#8a8fa6', '#c2b280']);
  const hairs = ['#3d2b35', '#8a5a3c', '#e9c46a', '#c4502e'];
  const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 0.075 + (Q() - 0.5) * 0.012);
  let sway = null;
  xs.forEach((x, i) => {
    const arms = i === 0 ? [[1, 0.012, -0.02, 0.026], [-1, -0.03, -0.04, -0.01]] : [[1, 0.006, -0.03, 0.02], [-1, -0.006, -0.03, 0.02]];
    const parts = folk(coats[i], { head: SKIN[(seed + i) % 3], hair: i % 2 ? null : hairs[(seed + i) % 4], hat: i % 2 && Q() < 0.6 ? pick(Q, [K.night, K.yellow, '#c2183a']) : null, sit: true, legs: legs[i], drop: 0.05, arms });
    put(parts, x, 0.0, -0.034, (Q() - 0.5) * 0.4);
    if (i === n - 1) {
      sway = fuse(`northQuaySitters|${seed}|${i}`, () => parts);
      add(sway);
    } else add(...parts);
  });
  const what = seed % 4;
  const at = (xs[0] + xs[1]) / 2;
  if (what === 0 || what === 2) {
    // a bottle and two glasses between the first two
    add(cyl(0.008, 0.008, 0.04, 6, '#2f6b4a', at, 0.02, -0.03), cyl(0.003, 0.004, 0.016, 5, '#2f6b4a', at, 0.048, -0.03), box(0.012, 0.012, 0.002, K.cream, at, 0.024, -0.021, FLAT));
    add(cyl(0.006, 0.004, 0.016, 6, '#c2183a', at + 0.016, 0.008, -0.018), cyl(0.006, 0.004, 0.016, 6, '#c2183a', at - 0.017, 0.008, -0.012));
  }
  if (what === 1 || what === 2) {
    // a guitar on the lap of the first
    const gx = xs[0];
    add(...put([
      P(G.sph(1, 8, 5), '#d98a3c', 0, 0, 0, { s: [0.024, 0.008, 0.02] }), P(G.sph(1, 8, 5), '#d98a3c', 0.026, 0, 0, { s: [0.018, 0.008, 0.016] }),
      upright(0.006, 0.002, 8, K.night, 0.012, 0.0, 0.0, { noCast: true }),
      box(0.07, 0.006, 0.01, K.woodDark, 0.07, 0.002, 0), box(0.016, 0.008, 0.014, K.woodDark, 0.11, 0.002, 0),
    ], gx - 0.01, 0.06, -0.002, -0.4, 1, -1.2, 0.5));
  }
  if (what === 3) {
    // a baguette and a paper bag of cherries
    add(cyl(0.008, 0.008, 0.11, 6, '#e0a95c', at, 0.008, -0.04, { r: [0, 0.3, RIGHT] }));
    add(box(0.022, 0.026, 0.018, '#e9d6b0', at + 0.03, 0.013, -0.05), ball(0.005, '#c2183a', at + 0.03, 0.028, -0.05, FLAT, 5, 3), ball(0.005, '#c2183a', at + 0.036, 0.027, -0.046, FLAT, 5, 3));
  }
  if (seed % 3 === 1) {
    // the dog, lying behind them
    add(...put([
      P(G.sph(1, 7, 5), '#c98d5a', 0, 0.018, 0, { s: [0.04, 0.018, 0.022] }), ball(0.016, '#c98d5a', 0.04, 0.024, 0, null, 6, 4),
      box(0.012, 0.016, 0.008, '#6b4630', 0.036, 0.036, 0.012), box(0.012, 0.016, 0.008, '#6b4630', 0.036, 0.036, -0.012),
      ball(0.004, K.night, 0.056, 0.024, 0, FLAT, 4, 3), box(0.03, 0.006, 0.006, '#c98d5a', -0.05, 0.012, 0.01, { r: [0, 0.6, 0] }),
    ], xs[n - 1] + 0.03, 0, -0.1, 0.4));
  } else {
    // a bag left behind them
    add(box(0.03, 0.026, 0.016, pick(Q, ['#ffcb47', '#2fb8a8', '#e4483c']), xs[n - 1] + 0.02, 0.013, -0.09, { r: [0, 0.5, 0] }));
  }
  g.userData.tick = (env, ph = 0) => {
    sway.rotation.z = Math.sin(env.t * 2.2 + ph + seed) * 0.06;
  };
  return still(g);
}

/**
 * A child skimming a stone across the canal (the bank along x at z = 0, the water toward +z):
 * the arm goes back and whips round, the stone skips four times, each skip leaving a ring that
 * opens on the water, and sinks short of the far side. A friend watches with her hands up.
 */
export function northSkipper({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const coat = seed % 2 ? '#ff9a3c' : '#3a6fd4';
  const kid = live(group(0, 0, -0.02));
  kid.add(fuse(`northSkipper|body|${coat}`, () => folk(coat, { head: SKIN[seed % 3], hat: seed % 2 ? null : '#e4483c', hair: seed % 2 ? '#3d2b35' : null, legs: K.navy, k: 0.72, arms: [[-1, -0.01, -0.03, 0.01]] })));
  const arm = live(group(0.016, 0.06, 0));
  arm.add(stick(coat, [0, 0, 0], [0.012, -0.002, 0.04], 0.008), ball(0.006, '#9a9aa8', 0.013, -0.002, 0.044, FLAT, 5, 3));
  kid.add(arm);
  add(kid);
  add(...put(folk(seed % 2 ? '#9b7be0' : '#2fb8a8', { head: SKIN[(seed + 1) % 3], hair: '#8a5a3c', k: 0.68, arms: [[1, 0.004, 0.03, 0.006], [-1, -0.004, 0.03, 0.006]] }), -0.06, 0, -0.05, 0.6));
  // a little heap of flat stones at their feet
  [[0.03, -0.04], [0.038, -0.03], [0.026, -0.028]].forEach(([x, z], i) => add(P(G.sph(1, 5, 3), '#b8b2c4', x, 0.003, z, { s: [0.008, 0.003, 0.007], r: [0, i, 0] })));
  const stone = ghost(live(P(G.sph(1, 6, 4), '#9a9aa8', 0, 0, 0, { s: [0.009, 0.004, 0.008], noCast: true })));
  add(stone);
  const HOPS = [0.07, 0.15, 0.215, 0.265, 0.3];
  const ripple = mat('#e9f8ff', { transparent: true, opacity: 0.85, depthWrite: false });
  const rings = HOPS.map((z) => {
    const r = ghost(live(P(G.tor(0.02, 0.0025, 3, 14), ripple, 0.016, QUAY_DROP + 0.004, z, { r: [RIGHT, 0, 0], noCast: true })));
    add(r);
    return r;
  });
  span(g, [[-0.08, 0.1, -0.08], [0.05, 0.1, 0.33]]);
  const EVERY = 5.5;
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t + ph * 2 + seed * 1.7) % EVERY;
    // the throw: wind up 0-0.6 s, whip at 0.6-0.8
    const wind = u < 0.6 ? smooth(u / 0.6) : 1 - smooth((u - 0.6) / 0.2);
    arm.rotation.set(-1.2 * wind, 0, 0);
    kid.rotation.y = -0.5 * wind;
    // the stone: from the hand, then from hop to hop, lower each time
    const fly = u - 0.8;
    stone.visible = fly >= 0 && fly < 1.6;
    if (stone.visible) {
      const t = fly / 1.6;
      const z = HOPS[HOPS.length - 1] * Math.sqrt(t);
      let i = HOPS.findIndex((h) => z < h);
      if (i < 0) i = HOPS.length - 1;
      const z0 = i ? HOPS[i - 1] : 0.02;
      const k = clamp01((z - z0) / (HOPS[i] - z0));
      const y0 = i ? QUAY_DROP + 0.006 : 0.06;
      const peak = i ? 0.04 / i : 0.02;
      stone.position.set(0.016, lerp(y0, QUAY_DROP + 0.006, k) + Math.sin(k * Math.PI) * peak, z);
      stone.rotation.y = fly * 30;
    }
    rings.forEach((r, i) => {
      // the stone reaches hop i when sqrt(t) = HOPS[i] / last
      const hit = 0.8 + 1.6 * (HOPS[i] / HOPS[HOPS.length - 1]) ** 2;
      const age = u - hit;
      r.visible = age > 0 && age < 1.4;
      if (r.visible) r.scale.setScalar(0.4 + age * 1.6);
    });
  };
  return still(g);
}

/**
 * A plane tree of the quays that leans out over the water toward +z, as they do along the canal.
 * `seed` gives another tree, `lean` how far it leans.
 */
export function northLeaningPlane({ seed = 0, lean = 0.2 } = {}) {
  const g = group();
  const t = planeTree({ seed });
  t.rotation.x = lean;
  g.add(t);
  // the roots heave the paving where it leans
  g.add(P(G.sph(1, 8, 4), '#d6c4a0', 0, 0, -0.01, { s: [0.05, 0.012, 0.04] }));
  return g;
}

/**
 * A washing line across a street, from one house front to the other, along x over `length`, at
 * height `h`: shirts, a sheet, socks and a striped jersey, all moving in the wind. Iron brackets
 * at both ends.
 */
export function northLaundry({ length = 0.4, h = 0.24, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed * 3 + 7);
  const add = (...m) => g.add(...m);
  const L = length;
  const sag = 0.025;
  for (const sx of [-1, 1]) {
    add(box(0.008, 0.008, 0.03, K.iron, sx * L / 2, h, 0, FLAT), stick(K.iron, [sx * L / 2, h - 0.03, -0.012], [sx * L / 2, h, 0.0], 0.005));
  }
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const x = -L / 2 + (L * i) / 8;
    pts.push([mm(x), mm(h - sag * (1 - (2 * x / L) ** 2)), 0]);
  }
  add(P(bar(pts, 0.0018, { sides: 3 }), '#fffaf0', 0, 0, 0, FLAT));
  const kinds = dealt(Q, ['shirt', 'sheet', 'socks', 'stripes', 'shirt', 'dress', 'towel']);
  const tints = dealt(Q, ['#e4483c', '#3a6fd4', '#ffcb47', '#ff8fb0', '#2fb8a8', '#fffaf0', '#9b7be0']);
  const pieces = [];
  const n = Math.max(3, Math.round(L / 0.075));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (L * (i + 0.5)) / n;
    const y = h - sag * (1 - (2 * x / L) ** 2);
    const kind = kinds[i % kinds.length];
    const c = tints[i % tints.length];
    const p = live(group(x, y, 0));
    if (kind === 'shirt') p.add(box(0.03, 0.034, 0.004, c, 0, -0.019, 0, FLAT), box(0.05, 0.01, 0.004, c, 0, -0.007, 0, FLAT));
    else if (kind === 'sheet') p.add(box(0.06, 0.05, 0.003, '#f6efe0', 0, -0.026, 0, FLAT));
    else if (kind === 'socks') p.add(box(0.008, 0.024, 0.004, c, -0.008, -0.013, 0, FLAT), box(0.008, 0.024, 0.004, c, 0.008, -0.013, 0, FLAT), box(0.012, 0.006, 0.004, c, 0.012, -0.024, 0, FLAT));
    else if (kind === 'stripes') {
      p.add(box(0.032, 0.036, 0.004, '#fffaf0', 0, -0.02, 0, FLAT));
      for (let j = 0; j < 3; j++) p.add(box(0.0325, 0.004, 0.0045, K.navy, 0, -0.008 - j * 0.011, 0, FLAT));
    } else if (kind === 'dress') p.add(P(G.cyl(0.008, 0.022, 0.044, 6), c, 0, -0.024, 0, { s: [1, 1, 0.25], noCast: true }));
    else p.add(box(0.03, 0.044, 0.003, c, 0, -0.024, 0, FLAT), box(0.03, 0.004, 0.0035, '#fffaf0', 0, -0.04, 0, FLAT));
    p.add(box(0.004, 0.008, 0.006, K.woodDark, 0, 0, 0, FLAT));
    add(p);
    pieces.push(p);
  }
  g.userData.tick = (env, ph = 0) => {
    pieces.forEach((p, i) => {
      p.rotation.x = 0.2 + Math.sin(env.t * 2.3 + i * 0.9 + ph) * 0.25;
    });
  };
  return still(g);
}

/**
 * The swing bridge of the canal and its keeper: an iron deck with lattice sides on a round pier
 * in the middle of the water (the canal along z, the deck across it along x, `length` long), and
 * the keeper's striped hut on the bank at +x. Every so often the keeper walks the capstan round
 * and the deck turns on its pier, `open` radians, to let the water through; it waits, and turns back.
 */
export function northSwingBridge({ length: L = 0.42, open = 1.05, every = 14, seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.07;
  // the pier, standing up out of the water
  add(cyl(0.05, 0.056, 0.08, 12, K.stoneShade, 0, QUAY_DROP + 0.03, 0), cyl(0.046, 0.046, 0.008, 12, K.iron, 0, -0.006, 0));
  // the deck: planks, lattice parapets, a lamp in the middle
  const deck = fuse(`northSwingBridge|deck|${L}`, () => {
    const parts = [];
    const d = { add: (...m) => parts.push(...m) };
  d.add(box(L, 0.008, W, '#8a7a66', 0, 0, 0), box(L - 0.01, 0.003, W - 0.012, '#c9a678', 0, 0.0055, 0, FLAT));
    for (const sz of [-1, 1]) {
    d.add(box(L, 0.005, 0.005, '#2f6b4a', 0, 0.045, sz * (W / 2 - 0.003), FLAT), box(L, 0.004, 0.004, '#2f6b4a', 0, 0.01, sz * (W / 2 - 0.003), FLAT));
    for (let i = 0; i < 9; i++) {
      const x = -L / 2 + (L * (i + 0.5)) / 9;
      d.add(box(0.004, 0.05, 0.004, '#2f6b4a', x, 0.028, sz * (W / 2 - 0.003), { r: [0, 0, i % 2 ? 0.6 : -0.6], noCast: true }));
    }
  }
  d.add(cyl(0.004, 0.004, 0.1, 5, '#2f6b4a', 0, 0.05, W / 2 - 0.003, FLAT), ball(0.01, glow('#fff3c4', '#ffd66b', 0.7), 0, 0.105, W / 2 - 0.003, FLAT, 6, 4));
    return parts;
  });
  deck.position.y = 0.004;
  add(deck);
  // the keeper's hut on the +x bank, and the capstan
  const hx = L / 2 + 0.07;
  add(box(0.06, 0.08, 0.06, K.paper, hx, 0.04, -0.07));
  for (let i = 0; i < 3; i++) add(box(0.0605, 0.01, 0.0605, '#2f6b4a', hx, 0.012 + i * 0.026, -0.07, FLAT));
  add(P(squareDome(0.074, 0.074, [[1, 0], [0.7, 0.02], [0.3, 0.032], [0, 0.036]]), '#2f6b4a', hx, 0.08, -0.07));
  add(box(0.002, 0.044, 0.026, '#bfe6f2', hx - 0.0305, 0.05, -0.07, FLAT));
  add(cyl(0.012, 0.016, 0.04, 8, K.iron, hx - 0.02, 0.02, 0.05));
  const capstan = live(group(hx - 0.02, 0.04, 0.05));
  capstan.add(box(0.1, 0.006, 0.006, K.woodDark, 0, 0, 0, FLAT));
  add(capstan);
  const keeper = fuse(`northSwingBridge|keeper|${seed % 2}`, () => folk(seed % 2 ? '#3a6fd4' : '#2f6b4a', { head: SKIN[seed % 3], hat: K.night, legs: K.navy, arms: [[1, 0.0, -0.01, 0.034], [-1, 0.0, -0.01, 0.034]] }));
  keeper.rotation.order = 'YXZ';
  add(keeper);
  span(g, [[-L / 2 - 0.02, 0.12, -L / 2 - 0.02], [hx + 0.05, 0.12, L / 2 + 0.02]]);
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t + ph * 3) % every;
    // turns open 1-3.5 s, stays, turns back 7-9.5 s
    const k = smooth((u - 1) / 2.5) * (1 - smooth((u - 7) / 2.5));
    deck.rotation.y = k * open;
    const winding = (u > 1 && u < 3.5) || (u > 7 && u < 9.5);
    const a = 0.7 + (winding ? (u > 7 ? u - 7 : u - 1) * 2.4 : u > 3.5 && u < 7 ? 6 : 0);
    capstan.rotation.y = a;
    // the keeper pushes on the end of the bar
    keeper.position.set(hx - 0.02 + Math.cos(a) * 0.062, 0, 0.05 - Math.sin(a) * 0.062);
    keeper.rotation.set(winding ? 0.15 : 0, a + Math.PI, 0);
  };
  return still(g);
}

// ================================================================ Allez les Bleus (B)

const BLEU = '#2f5fc4';
const ROUGE = '#e4483c';
const BLANC = '#fffaf0';
const TRI = [BLEU, BLANC, ROUGE];

/** A long scarf in three colours held up between two hands at [x, y, z] and [x, y, z]. */
function scarf(a, b, k = 0) {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const t0 = i / 6;
    const t1 = (i + 1) / 6;
    const sag = (t) => Math.sin(t * Math.PI) * -0.012;
    parts.push(stick(TRI[(i + k) % 3], [lerp(a[0], b[0], t0), lerp(a[1], b[1], t0) + sag(t0), lerp(a[2], b[2], t0)], [lerp(a[0], b[0], t1), lerp(a[1], b[1], t1) + sag(t1), lerp(a[2], b[2], t1)], 0.012));
  }
  // the fringes hanging from both ends
  for (const p of [a, b]) parts.push(box(0.01, 0.022, 0.003, BLANC, p[0], p[1] - 0.014, p[2], FLAT));
  return parts;
}

/**
 * Supporters on match day, facing +z: three or four of them, each doing another thing. `seed`
 * deals them: a scarf held up over the head, a big drum beaten with both sticks, a flag swung on
 * a pole, a horn, a cockerel hat, cheeks painted in the three colours. They jump, wildly when a
 * goal goes in (when the face is finished) and now and then anyway.
 */
export function northFans({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed * 11 + 4);
  const roles = dealt(Q, ['scarf', 'drum', 'flag', 'horn', 'scarf2', 'rooster']).slice(0, 3 + (seed % 2));
  const shirts = dealt(Q, [BLEU, BLEU, BLANC, '#27376b', ROUGE, BLEU]);
  const movers = [];
  roles.forEach((role, i) => {
    const x = (i - (roles.length - 1) / 2) * 0.065 + (Q() - 0.5) * 0.015;
    const z = (i % 2) * -0.04 + (Q() - 0.5) * 0.02;
    const shirt = shirts[i];
    const head = SKIN[(seed + i) % 3];
    const make = () => {
      const p = [];
      let arms = [[1, 0.006, -0.03, 0.01], [-1, -0.006, -0.03, 0.01]];
      if (role === 'scarf' || role === 'scarf2') arms = [[1, 0.012, 0.055, 0.004], [-1, -0.012, 0.055, 0.004]];
      if (role === 'drum') arms = [[1, 0.006, -0.02, 0.03], [-1, -0.006, -0.01, 0.03]];
      if (role === 'flag') arms = [[1, 0.004, 0.05, 0.006], [-1, 0.0, -0.03, 0.01]];
      if (role === 'horn') arms = [[1, -0.012, 0.022, 0.022], [-1, 0.004, -0.03, 0.01]];
      p.push(...folk(shirt, { head, legs: role === 'drum' ? BLANC : K.navy, hat: role === 'rooster' ? null : Q() < 0.4 ? pick(Q, [BLEU, ROUGE, BLANC]) : null, hair: Q() < 0.5 ? pick(Q, ['#3d2b35', '#e9c46a', '#8a5a3c']) : null, arms }));
      // painted cheeks
      p.push(box(0.004, 0.014, 0.003, BLEU, -0.012, 0.122, 0.029, FLAT), box(0.004, 0.014, 0.003, ROUGE, -0.004, 0.122, 0.031, FLAT));
      if (shirt === BLEU) p.push(box(0.03, 0.006, 0.004, ROUGE, 0, 0.07, 0.024, FLAT), box(0.01, 0.01, 0.004, BLANC, 0.008, 0.078, 0.024, FLAT));
      if (role === 'scarf') p.push(...scarf([-0.035, 0.137, 0.004], [0.035, 0.137, 0.004], i));
      if (role === 'scarf2') p.push(...scarf([-0.035, 0.137, 0.004], [0.035, 0.137, 0.004], i + 1), box(0.03, 0.03, 0.003, BLANC, 0, 0.115, 0.004, FLAT));
      if (role === 'drum') {
        p.push(P(G.cyl(0.03, 0.03, 0.03, 10), ROUGE, 0, 0.055, 0.04, { r: [0, 0, RIGHT] }));
        p.push(P(G.cyl(0.031, 0.031, 0.004, 10), BLANC, -0.016, 0.055, 0.04, { r: [0, 0, RIGHT], noCast: true }), P(G.cyl(0.031, 0.031, 0.004, 10), BLANC, 0.016, 0.055, 0.04, { r: [0, 0, RIGHT], noCast: true }));
        p.push(stick(BLANC, [-0.03, 0.09, 0.0], [0.03, 0.09, 0.0], 0.003));
      }
      if (role === 'flag') {
        p.push(stick(K.woodDark, [0.03, 0.06, 0.006], [0.03, 0.26, 0.006], 0.004));
        TRI.forEach((c, j) => p.push(box(0.03, 0.06, 0.003, c, 0.048 + j * 0.03, 0.225, 0.006, FLAT)));
      }
      if (role === 'horn') p.push(P(G.cone(0.014, 0.08, 7), ROUGE, 0.0, 0.125, 0.07, { r: [-RIGHT + 0.25, 0, 0] }));
      if (role === 'rooster') {
        p.push(ball(0.03, BLANC, 0, 0.15, 0, FLAT, 7, 5), box(0.008, 0.024, 0.03, ROUGE, 0, 0.18, 0.0, FLAT), box(0.012, 0.008, 0.012, '#ffb21a', 0, 0.15, 0.034, FLAT));
        p.push(box(0.004, 0.03, 0.02, BLEU, 0, 0.16, -0.032, { r: [0.6, 0, 0], noCast: true }));
      }
      return p;
    };
    const f = fuse(`northFans|${seed}|${i}|${role}`, make);
    f.position.set(x, 0, z);
    f.rotation.y = (Q() - 0.5) * 0.5;
    g.add(f);
    movers.push([f, i * 1.3 + seed, role]);
  });
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const wild = s < 0 ? 0 : Math.max(1 - smooth((s - 6) / 2), 0.7 * hump(s % 9, 4.2, 6.5));
    for (const [f, off, role] of movers) {
      const beat = role === 'drum' ? Math.abs(Math.sin(env.t * 6 + off)) * 0.006 : 0;
      f.position.y = Math.max(beat, (0.01 + wild * 0.06) * Math.abs(Math.sin(env.t * (6 + wild * 3) + off + ph)));
      if (role === 'flag') f.rotation.z = Math.sin(env.t * 3 + off) * 0.12;
    }
  };
  return still(g);
}

/**
 * A brass band (the banda of the south-west, come up for the match), facing +z in a shallow
 * arc: a sousaphone wrapped round its player, a trombone whose slide goes in and out, two
 * trumpets, a big drum, all in red with white berets, and the leader in front with a baton.
 */
export function northBrassBand({ seed = 0 } = {}) {
  const g = group();
  const brass = glow('#ffcb47', '#e0a000', 0.25);
  const jacket = seed % 2 ? '#27376b' : '#d43a33';
  const player = (key, x, z, extra, arms) => {
    const f = fuse(`northBand|${seed}|${key}`, () => [
      ...folk(jacket, { head: SKIN[(x * 100 | 0) % 3 < 0 ? 0 : Math.abs((x * 100) | 0) % 3], hat: null, legs: BLANC, arms }),
      cyl(0.035, 0.035, 0.008, 8, BLANC, 0.004, 0.15, -0.004, { r: [0, 0, 0.25], noCast: true }),
      box(0.006, 0.05, 0.004, BLANC, 0.012, 0.07, 0.024, { r: [0, 0, 0.5], noCast: true }),
      ...extra(),
    ]);
    f.position.set(x, 0, z);
    f.rotation.y = -x * 1.4;
    g.add(f);
    return f;
  };
  const members = [];
  // the sousaphone
  members.push(player('tuba', -0.13, -0.04, () => [
    P(G.tor(0.03, 0.007, 5, 14), brass, 0, 0.085, 0, { r: [0, 0, 0.3] }),
    P(turned([[0.006, 0], [0.01, 0.02], [0.02, 0.04], [0.042, 0.055], [0.044, 0.058]], 10), brass, 0.02, 0.15, -0.01, { r: [-0.3, 0, -0.3] }),
  ], [[1, 0.0, -0.02, 0.03]]));
  // the trombone: its slide is a part of its own that moves
  const bone = player('bone', -0.06, 0.01, () => [
    stick(brass, [0.004, 0.122, 0.03], [0.004, 0.122, 0.09], 0.005),
    P(G.cone(0.016, 0.03, 8), brass, 0.004, 0.122, 0.105, { r: [RIGHT, 0, 0] }),
  ], [[1, -0.01, 0.022, 0.03], [-1, 0.01, 0.022, 0.04]]);
  const slide = live(group(0.004, 0.11, 0.06));
  slide.add(box(0.004, 0.004, 0.08, brass, 0, 0, 0.04, FLAT), box(0.004, 0.012, 0.004, brass, 0, 0.006, 0.08, FLAT));
  bone.add(slide);
  members.push(bone);
  // two trumpets, held up
  for (const [x, z] of [[0.01, 0.02], [0.075, 0.0]]) {
    members.push(player(`trumpet${x}`, x, z, () => [
      stick(brass, [0, 0.115, 0.03], [0, 0.13, 0.08], 0.006),
      P(G.cone(0.012, 0.02, 8), brass, 0, 0.133, 0.09, { r: [RIGHT - 0.3, 0, 0] }),
    ], [[1, -0.016, 0.02, 0.03], [-1, 0.016, 0.02, 0.04]]));
  }
  // the big drum
  members.push(player('drum', 0.14, -0.04, () => [
    P(G.cyl(0.045, 0.045, 0.03, 12), BLANC, 0, 0.07, 0.04, { r: [0, 0, RIGHT] }),
    P(G.cyl(0.046, 0.046, 0.006, 12), BLEU, -0.016, 0.07, 0.04, { r: [0, 0, RIGHT], noCast: true }), P(G.cyl(0.046, 0.046, 0.006, 12), ROUGE, 0.016, 0.07, 0.04, { r: [0, 0, RIGHT], noCast: true }),
    ball(0.008, BLANC, -0.03, 0.09, 0.06, FLAT, 5, 3),
  ], [[1, -0.004, -0.01, 0.03], [-1, -0.004, -0.01, 0.034]]));
  // the leader, with a baton
  const lead = fuse(`northBand|${seed}|lead`, () => [
    ...folk(BLANC, { head: SKIN[2], hat: jacket, legs: jacket, arms: [[1, 0.01, 0.05, 0.0], [-1, -0.01, -0.03, 0.0]] }),
    stick(K.paper, [0.034, 0.13, 0], [0.04, 0.17, 0.0], 0.003),
  ]);
  lead.position.set(0, 0, 0.12);
  lead.rotation.y = Math.PI;
  g.add(lead);
  g.userData.tick = (env, ph = 0) => {
    members.forEach((m, i) => {
      m.rotation.z = Math.sin(env.t * 4 + i * 0.7 + ph) * 0.05;
      m.position.y = Math.abs(Math.sin(env.t * 4 + i)) * 0.004;
    });
    slide.position.z = 0.06 + (Math.sin(env.t * 4 + ph) * 0.5 + 0.5) * 0.03;
    lead.rotation.z = Math.sin(env.t * 4 + ph) * 0.1;
  };
  return still(g);
}

/**
 * A food truck by the ground, serving side toward +z: a rounded van with its hatch propped up as
 * an awning, a striped valance, a counter with a cone of chips and a sausage in bread on it,
 * pictures of the food on a board (no words), the cook inside, two people waiting, and steam
 * from the grill on the roof.
 */
export function northFoodTruck({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const body = seed % 2 ? '#ffcb47' : '#2fb8a8';
  const trim = seed % 2 ? '#e4483c' : '#fff6e4';
  const L = 0.3;
  const H = 0.13;
  const D = 0.14;
  // the van: chassis, body with rounded roof, cab at +x
  add(box(L, 0.02, D - 0.02, '#4b3f52', 0, 0.026, 0));
  add(box(L - 0.07, H - 0.03, D, body, -0.035, 0.035 + (H - 0.03) / 2, 0));
  add(P(squareDome(L - 0.07, D, [[1, 0], [0.9, 0.012], [0.6, 0.02], [0, 0.024]]), body, -0.035, 0.035 + H - 0.03, 0));
  add(P(frustum(0.07, D, 0.04, D - 0.01, 0.07, -0.01, 0), body, L / 2 - 0.035, 0.035, 0));
  add(box(0.003, 0.036, D - 0.03, '#bfe6f2', L / 2 - 0.022, 0.085, 0, { r: [0, 0, 0.42], noCast: true }));
  add(box(0.072, 0.03, 0.003, '#bfe6f2', L / 2 - 0.035, 0.07, D / 2 + 0.001, FLAT));
  for (const x of [-0.1, 0.1]) for (const z of [-1, 1]) add(upright(0.024, 0.014, 10, K.night, x, 0.024, z * (D / 2 - 0.004)), upright(0.01, 0.016, 8, K.steelLight, x, 0.024, z * (D / 2 - 0.004), FLAT));
  add(box(L - 0.07, 0.012, D + 0.002, trim, -0.035, 0.05, 0, FLAT));
  // the serving hatch: a dark opening, the flap held up on two struts, a striped valance
  const hx = -0.045;
  add(box(0.17, 0.06, 0.003, '#3d2b35', hx, 0.115, D / 2 + 0.0005, FLAT));
  add(box(0.18, 0.004, 0.06, body, hx, 0.152, D / 2 + 0.028, { r: [-0.25, 0, 0] }));
  for (let i = 0; i < 6; i++) add(box(0.03, 0.012, 0.003, i % 2 ? BLANC : trim, hx - 0.075 + i * 0.03, 0.142, D / 2 + 0.056, FLAT));
  for (const sx of [-1, 1]) add(stick(K.iron, [hx + sx * 0.08, 0.09, D / 2], [hx + sx * 0.08, 0.15, D / 2 + 0.05], 0.003));
  add(box(0.18, 0.006, 0.03, K.paper, hx, 0.087, D / 2 + 0.014));
  // on the counter: a cone of chips, a sausage in bread, the mustard
  add(P(G.cone(0.01, 0.026, 6), K.paper, hx - 0.04, 0.1, D / 2 + 0.016, { r: [Math.PI, 0, 0] }));
  for (let i = 0; i < 4; i++) add(box(0.003, 0.016, 0.003, '#ffd24d', hx - 0.044 + i * 0.003, 0.118, D / 2 + 0.016 + (i % 2) * 0.003, { r: [0, 0, (i - 1.5) * 0.2], noCast: true }));
  add(cyl(0.007, 0.007, 0.04, 6, '#e0a95c', hx + 0.03, 0.095, D / 2 + 0.016, { r: [0, 0, RIGHT] }), cyl(0.0045, 0.0045, 0.046, 6, '#b0442e', hx + 0.03, 0.101, D / 2 + 0.016, { r: [0, 0, RIGHT], noCast: true }));
  add(cyl(0.006, 0.006, 0.02, 6, '#ffcb47', hx + 0.07, 0.1, D / 2 + 0.01), cyl(0.002, 0.004, 0.008, 5, '#e4483c', hx + 0.07, 0.114, D / 2 + 0.01, FLAT));
  // the picture board on the side: a sausage, a cone, a cup
  add(box(0.08, 0.05, 0.004, K.night, -0.1, 0.095, -D / 2 - 0.002), box(0.03, 0.01, 0.002, '#e0a95c', -0.12, 0.105, -D / 2 - 0.005, FLAT), box(0.012, 0.02, 0.002, '#ffd24d', -0.08, 0.1, -D / 2 - 0.005, FLAT));
  // the cook inside, and two waiting
  const cook = fuse('northFoodTruck|cook', () => [...folk(BLANC, { head: SKIN[1], hat: BLANC, arms: [[1, 0.0, -0.02, 0.03], [-1, 0.0, -0.02, 0.03]] }), cyl(0.024, 0.02, 0.03, 7, BLANC, 0, 0.17, 0, FLAT)]);
  cook.position.set(hx, 0.04, D / 2 - 0.035);
  add(cook);
  add(...put(folk(BLEU, { head: SKIN[2], hat: ROUGE, legs: K.navy, arms: [[1, 0.0, -0.01, 0.03]] }), hx - 0.03, 0, D / 2 + 0.08, Math.PI + 0.2));
  add(...put(folk('#27376b', { head: SKIN[0], hair: '#e9c46a', legs: BLANC, arms: [[1, 0.0, 0.03, 0.02]] }), hx + 0.06, 0, D / 2 + 0.13, Math.PI - 0.4, 0.9));
  // the stove pipe and its steam
  add(cyl(0.008, 0.008, 0.04, 6, K.steelDark, -0.12, 0.17, -0.02));
  const PUFF = mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false });
  const steam = [0, 1, 2].map(() => {
    const p = ghost(live(ball(0.014, PUFF, -0.12, 0.2, -0.02, FLAT, 6, 4)));
    add(p);
    return p;
  });
  g.userData.tick = (env, ph = 0) => {
    cook.position.x = hx + Math.sin(env.t * 0.9 + ph) * 0.05;
    steam.forEach((p, i) => {
      const u = ((env.t * 0.5 + i / 3 + ph) % 1);
      p.position.set(-0.12 + u * 0.03, 0.2 + u * 0.09, -0.02);
      p.scale.setScalar(0.5 + u * 1.3);
      p.visible = u < 0.9;
    });
  };
  return still(g);
}

/**
 * A photographer behind the goal line, facing +z: down on one knee, a long white lens on a
 * monopod, a second camera round the neck, a bag and a stool. When the goal goes in (the face
 * finished) the flash goes off, again and again.
 */
export function northPhotographer({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const vest = seed % 2 ? '#ff9a3c' : '#c8e64a';
  add(cyl(0.02, 0.026, 0.06, 6, vest, 0, 0.05, 0), ball(0.028, SKIN[seed % 3], 0, 0.1, 0.006, null, 7, 5), cyl(0.03, 0.03, 0.01, 7, K.night, 0, 0.126, 0.004, FLAT));
  add(box(0.04, 0.018, 0.05, K.navy, 0, 0.009, 0.02), box(0.036, 0.034, 0.014, K.navy, -0.012, 0.017, 0.05));
  add(box(0.024, 0.024, 0.03, K.night, 0, 0.1, 0.04), P(G.cyl(0.011, 0.013, 0.09, 8), K.paper, 0, 0.1, 0.1, { r: [RIGHT, 0, 0] }), upright(0.009, 0.004, 8, K.night, 0, 0.1, 0.146, FLAT));
  add(stick(K.iron, [0, 0.09, 0.09], [0, 0, 0.1], 0.004));
  for (const sx of [-1, 1]) add(stick(vest, [sx * 0.02, 0.07, 0], [sx * 0.008, 0.095, 0.04], 0.01));
  add(box(0.05, 0.03, 0.03, K.night, 0.05, 0.015, -0.02, { r: [0, 0.4, 0] }), box(0.018, 0.018, 0.02, '#6b5f74', -0.035, 0.07, 0.02));
  const flash = ghost(live(ball(0.014, glow('#ffffff', '#ffffff', 2), 0, 0.125, 0.04, FLAT, 6, 4)));
  add(flash);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.5, 14);
    const busy = c > 4.1 && c < 7.5;
    flash.visible = busy && Math.floor(env.t * 6) % 3 === 0;
  };
  return still(g);
}

/**
 * The substitutes' bench, facing +z: a bench with its own little roof, three in blue tracksuits
 * sitting with their bottles, the manager standing with arms folded, a bag of balls, and one
 * substitute warming up beside it, knees up, never stopping.
 */
export function northSubsBench({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.3;
  add(box(W, 0.008, 0.05, K.paper, 0, 0.04, -0.01));
  for (const sx of [-1, 1]) add(box(0.008, 0.04, 0.05, K.steelDark, sx * (W / 2 - 0.004), 0.02, -0.01));
  add(box(W + 0.02, 0.12, 0.006, '#bfe6f2', 0, 0.06, -0.05, { noCast: true }));
  add(box(W + 0.02, 0.006, 0.08, '#bfe6f2', 0, 0.123, -0.016, { r: [0.15, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) add(box(0.006, 0.12, 0.07, K.steelLight, sx * (W / 2 + 0.008), 0.06, -0.016));
  [[-0.09, 0], [-0.025, 1], [0.04, 2]].forEach(([x, i]) => {
    add(...put(folk(BLEU, { head: SKIN[(i + seed) % 3], hair: i === 1 ? '#e9c46a' : null, legs: BLEU, sit: true, drop: 0.035, arms: [[1, 0.004, -0.03, 0.02], [-1, -0.004, -0.03, 0.02]] }), x, 0.044, 0.0, (i - 1) * 0.2));
    add(box(0.004, 0.0425, 0.004, BLANC, x, 0.071, 0.024, FLAT));
    add(cyl(0.006, 0.006, 0.024, 6, i % 2 ? '#2fb8a8' : '#e4483c', x + 0.03, 0.012, 0.04));
  });
  add(...put(folk('#27376b', { head: SKIN[1], hat: null, hair: '#cfd6e2', legs: '#27376b', arms: [[1, -0.03, 0.0, 0.016], [-1, 0.03, 0.0, 0.02]] }), 0.11, 0, 0.05, -0.3));
  // the bag of balls
  add(P(G.sph(1, 8, 5), '#ffffff', -0.17, 0.03, 0.05, { s: [0.03, 0.03, 0.03] }));
  for (let i = 0; i < 4; i++) add(ball(0.012, BLANC, -0.17 + Math.cos(i * 1.7) * 0.012, 0.03 + (i % 2) * 0.014, 0.05 + Math.sin(i * 1.7) * 0.012, FLAT, 6, 4));
  add(P(G.tor(0.03, 0.002, 3, 12), K.night, -0.17, 0.042, 0.05, { r: [RIGHT, 0, 0], noCast: true }));
  // the one warming up
  const warm = fuse(`northSubsBench|warm|${seed % 3}`, () => folk(seed % 2 ? '#ffcb47' : BLEU, { head: SKIN[(seed + 2) % 3], legs: K.navy, arms: [[1, 0.02, 0.04, 0.0], [-1, -0.02, 0.04, 0.0]] }));
  warm.position.set(0.22, 0, 0.06);
  add(warm);
  g.userData.tick = (env, ph = 0) => {
    warm.position.y = Math.abs(Math.sin(env.t * 7 + ph)) * 0.025;
    warm.rotation.y = Math.sin(env.t * 0.6) * 0.8;
  };
  return still(g);
}

/** Paper in the three colours and gold lying on the grass after a goal, over a disc `r` across. */
export function northConfetti({ seed = 0, r = 0.16 } = {}) {
  const g = group();
  const Q = rng(seed * 13 + 9);
  const tints = [BLEU, BLANC, ROUGE, '#ffcb47', BLEU, ROUGE];
  for (let i = 0; i < 34; i++) {
    const a = Q() * TAU;
    const d = Math.sqrt(Q()) * r;
    g.add(box(0.012, 0.002, 0.008, tints[i % tints.length], Math.cos(a) * d, 0.002 + (i % 3) * 0.0006, Math.sin(a) * d, { r: [0, Q() * 3, 0], noCast: true }));
  }
  for (let i = 0; i < 3; i++) {
    const a = Q() * TAU;
    const d = Q() * r;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    g.add(P(bar([[x, 0.002, z], [x + 0.02, 0.004, z + 0.015], [x + 0.04, 0.002, z - 0.005], [x + 0.06, 0.003, z + 0.01]], 0.002, { sides: 3 }), tints[i + 1], 0, 0, 0, FLAT));
  }
  return g;
}

// ================================================================ Montmartre (L)

/** The picture on an easel, in the XY plane facing +z, `w` by `h`: one of six, by `kind`. */
function picture(kind, w, h) {
  const p = [];
  const at = (x, y) => [mm(x * w), mm(y * h)];
  const blob = (c, x, y, sx, sy, d = 0.0035) => {
    const [px, py] = at(x, y);
    p.push(P(G.sph(1, 7, 5), c, px, py, d, { s: [mm(sx * w), mm(sy * h), 0.0015], noCast: true }));
  };
  const bandH = (c, y, hh) => p.push(box(w, mm(hh * h), 0.003, c, 0, mm(y * h), 0.0025, FLAT));
  if (kind === 0) {
    // a sunset over the roofs
    bandH('#ffb36b', 0.25, 0.5); bandH('#ff7f6b', -0.05, 0.25); bandH('#6b5f9e', -0.32, 0.36);
    blob('#ffe27a', 0.15, 0.08, 0.14, 0.14);
    for (let i = 0; i < 4; i++) p.push(box(mm(w * 0.16), mm(h * (0.12 + (i % 2) * 0.08)), 0.003, '#3d2b55', mm((i - 1.5) * w * 0.22), mm(-h * 0.3), 0.004, FLAT));
  } else if (kind === 1) {
    // the sea and a sail
    bandH('#bfe6f2', 0.2, 0.6); bandH('#3a6fd4', -0.3, 0.4);
    p.push(P(G.cone(mm(w * 0.12), mm(h * 0.4), 3), BLANC, 0, mm(-h * 0.02), 0.004, { noCast: true }));
    blob('#ffe27a', -0.28, 0.3, 0.1, 0.1);
  } else if (kind === 2) {
    // a vase of sunflowers
    bandH('#4f6fd0', 0, 1);
    p.push(box(mm(w * 0.22), mm(h * 0.3), 0.003, '#e07a4f', 0, mm(-h * 0.28), 0.0035, FLAT));
    [[-0.18, 0.12], [0.12, 0.2], [0.02, 0.32], [0.24, 0.02], [-0.06, 0.06]].forEach(([x, y]) => { blob('#ffcb47', x, y, 0.11, 0.09); blob('#8a5a3c', x, y, 0.04, 0.035, 0.005); });
  } else if (kind === 3) {
    // a portrait: a face, a hat, a red scarf
    bandH('#f2dcc0', 0, 1);
    blob(SKIN[0], 0, 0.06, 0.2, 0.2);
    p.push(box(mm(w * 0.5), mm(h * 0.1), 0.003, K.night, 0, mm(h * 0.25), 0.0045, FLAT));
    p.push(box(mm(w * 0.5), mm(h * 0.14), 0.003, '#c2183a', 0, mm(-h * 0.22), 0.0045, FLAT));
    blob('#3d2b35', -0.07, 0.08, 0.03, 0.03, 0.005); blob('#3d2b35', 0.07, 0.08, 0.03, 0.03, 0.005);
  } else if (kind === 4) {
    // the white domes on the hill, against blue
    bandH('#9fd3f0', 0.1, 0.8); bandH('#62b84a', -0.4, 0.2);
    blob(BLANC, 0, -0.05, 0.2, 0.2); blob(BLANC, -0.24, -0.12, 0.1, 0.1); blob(BLANC, 0.24, -0.12, 0.1, 0.1);
    p.push(box(mm(w * 0.42), mm(h * 0.16), 0.003, BLANC, 0, mm(-h * 0.22), 0.004, FLAT));
  } else {
    // something modern: squares and a circle
    bandH(BLANC, 0, 1);
    p.push(box(mm(w * 0.4), mm(h * 0.4), 0.003, '#e4483c', mm(-w * 0.2), mm(h * 0.18), 0.004, FLAT));
    p.push(box(mm(w * 0.3), mm(h * 0.25), 0.003, '#3a6fd4', mm(w * 0.24), mm(-h * 0.25), 0.004, FLAT));
    blob('#ffcb47', 0.2, 0.22, 0.14, 0.14);
    p.push(box(0.003, h, 0.003, K.night, mm(w * 0.06), 0, 0.0045, FLAT));
  }
  return p;
}

/**
 * A painter of the Place du Tertre at work, facing -z toward the easel (the picture faces +z, the
 * passer-by): a parasol in two colours over the pitch, the easel with its picture (`seed` picks
 * one of six, never the same twice running), a stool, a paint box, a finished canvas propped up
 * for sale. The brush hand dabs, and the painter leans back now and then to look.
 */
export function northTertrePainter({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 7 + 2);
  const shades = [['#e4483c', BLANC], ['#2fb8a8', '#fff6e4'], ['#ffcb47', '#3a6fd4'], ['#9b7be0', BLANC], ['#2f8f66', '#ffcb47'], ['#ff8fb0', BLANC]];
  const [sa, sb] = shades[seed % shades.length];
  // the parasol
  add(cyl(0.003, 0.003, 0.26, 5, K.iron, 0.05, 0.13, -0.02, FLAT));
  add(P(G.cone(0.13, 0.05, 8), sa, 0.05, 0.255, -0.02));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    add(box(0.012, 0.012, 0.004, i % 2 ? sb : sa, 0.05 + Math.sin(a) * 0.125, 0.227, -0.02 + Math.cos(a) * 0.125, { r: [0, a, 0], noCast: true }));
  }
  add(ball(0.006, sa, 0.05, 0.285, -0.02, FLAT, 5, 3));
  // the easel and its picture
  const ez = -0.06;
  for (const sx of [-1, 1]) add(stick(K.wood, [sx * 0.03, 0, ez + 0.01], [sx * 0.012, 0.16, ez], 0.005));
  add(stick(K.wood, [0, 0, ez - 0.05], [0, 0.15, ez], 0.005));
  add(box(0.08, 0.006, 0.012, K.wood, 0, 0.065, ez + 0.006));
  const pic = group(0, 0.11, ez + 0.006);
  pic.rotation.y = Math.PI;
  pic.rotation.x = -0.08;
  const PW = 0.07;
  const PH = 0.07;
  pic.add(box(PW + 0.008, PH + 0.008, 0.004, '#f6efe0', 0, 0, 0));
  const kinds = [seed % 6, (seed + 3) % 6];
  for (const m of picture(kinds[0], PW, PH)) pic.add(m);
  add(pic);
  // a finished one propped against the stool, facing the street
  const sold = group(0.08, 0.032, 0.03);
  sold.rotation.set(-0.25, 0.3, 0);
  sold.add(box(0.058, 0.058, 0.004, '#c9925e', 0, 0, -0.001));
  for (const m of picture(kinds[1], 0.05, 0.05)) sold.add(m);
  add(sold);
  // the stool and the paint box
  add(cyl(0.018, 0.018, 0.006, 8, K.woodDark, 0, 0.045, 0.02));
  for (const [x, z] of [[-0.012, 0.008], [0.012, 0.008], [0, 0.034]]) add(stick(K.woodDark, [x, 0, 0.02 + z - 0.02], [x * 0.5, 0.044, 0.02], 0.004));
  add(box(0.04, 0.014, 0.026, K.woodDark, -0.05, 0.007, 0.0), box(0.04, 0.003, 0.026, '#ffcb47', -0.05, 0.0155, 0.0, FLAT));
  [[-0.06, '#e4483c'], [-0.05, '#3a6fd4'], [-0.04, '#2fb85a']].forEach(([x, c]) => add(ball(0.004, c, x, 0.018, 0.004, FLAT, 4, 3)));
  // the painter, on the stool, facing the easel
  const coat = pick(Q, ['#2f5fc4', '#9b7be0', '#e9d6b0', '#2f8f66', '#c2183a']);
  const hat = pick(Q, [K.night, '#c2183a', '#2f5fc4']);
  const body = fuse(`northTertre|${seed % 5}`, () => [
    ...folk(coat, { head: SKIN[seed % 3], hat: null, sit: true, legs: K.navy, drop: 0.04, arms: [[-1, 0.0, -0.01, -0.03]] }),
    P(G.cyl(0.032, 0.03, 0.01, 8), hat, 0.004, 0.13, 0, { r: [0, 0, 0.2] }),
    ball(0.006, hat, 0.01, 0.138, 0, FLAT, 4, 3),
    box(0.03, 0.004, 0.022, '#c9925e', -0.03, 0.06, -0.025, { r: [0, 0.4, 0], noCast: true }),
  ]);
  body.rotation.order = 'YXZ';
  body.position.set(0, 0.048, 0.02);
  body.rotation.y = Math.PI;
  add(body);
  const hand = live(group(0, 0.11, 0.02));
  hand.add(stick(coat, [0, 0, 0], [0.024, -0.004, -0.034], 0.009), stick(K.woodDark, [0.024, -0.004, -0.034], [0.024, 0.006, -0.052], 0.002));
  hand.rotation.y = Math.PI;
  add(hand);
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t * 0.4 + ph + seed * 0.37) % 1;
    const look = hump(u, 0.75, 1);
    body.rotation.x = -0.2 * look;
    hand.rotation.x = Math.sin(env.t * 7 + seed) * 0.15 * (1 - look);
    hand.position.z = 0.02 + 0.01 * look;
  };
  return still(g);
}

/** A cat: `seed` 0 sitting with its tail curled round, 1 lying stretched out, 2 back arched. Faces +z. */
export function northCat({ seed = 0 } = {}) {
  const g = group();
  const coats = [['#3d2b35', '#ffd24d'], ['#f2823a', '#2fb85a'], ['#d8d2c8', '#3a6fd4'], ['#7c6a5e', '#ffd24d']];
  const [coat, eye] = coats[seed % coats.length];
  const pose = seed % 3;
  const head = (y, z) => [
    ball(0.017, coat, 0, y, z, null, 7, 5),
    P(G.cone(0.007, 0.014, 4), coat, -0.009, y + 0.016, z, { r: [0, 0.8, 0] }), P(G.cone(0.007, 0.014, 4), coat, 0.009, y + 0.016, z, { r: [0, 0.8, 0] }),
    box(0.005, 0.004, 0.002, eye, -0.007, y + 0.003, z + 0.016, FLAT), box(0.005, 0.004, 0.002, eye, 0.007, y + 0.003, z + 0.016, FLAT),
  ];
  if (pose === 0) {
    g.add(P(G.sph(1, 7, 5), coat, 0, 0.022, 0, { s: [0.02, 0.025, 0.022] }), ...head(0.056, 0.004));
    g.add(P(bar([[0.016, 0.004, -0.01], [0.028, 0.004, 0.006], [0.02, 0.004, 0.022], [0.006, 0.006, 0.026]], 0.004, { sides: 4 }), coat, 0, 0, 0));
  } else if (pose === 1) {
    g.add(P(G.sph(1, 7, 5), coat, 0, 0.012, -0.01, { s: [0.016, 0.012, 0.034] }), ...head(0.02, 0.03));
    g.add(P(bar([[0, 0.006, -0.04], [0.012, 0.004, -0.06], [0.024, 0.004, -0.066]], 0.004, { sides: 4 }), coat, 0, 0, 0));
  } else {
    g.add(P(bar([[0, 0.0, -0.024], [0, 0.04, -0.012], [0, 0.044, 0.004], [0, 0.0, 0.018]], 0.011, { sides: 6, seg: 12 }), coat, 0, 0, 0), ...head(0.036, 0.026));
    g.add(P(bar([[0, 0.012, -0.026], [0, 0.04, -0.034], [0.004, 0.062, -0.03]], 0.004, { sides: 4 }), coat, 0, 0, 0));
  }
  g.scale.setScalar(0.62);
  return group(0, 0, 0, g);
}

/**
 * The funicular of Montmartre: a track climbing along x, from the foot at x = 0 (y 0) up to
 * the top at x = `run` (y = `rise`), on a stone ramp with steps beside it, a little station with
 * a glass roof at the top, and the car, sloped glass cabin of two colours, going up and down. A
 * cat sleeps on the top station's roof.
 */
export function northFunicular({ run = 0.46, rise = 0.22, seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const len = Math.hypot(run, rise);
  const ang = Math.atan2(rise, run);
  const mid = [run / 2, rise / 2];
  // the ramp: a sloped slab on a wall that grows out of the ground
  add(box(len, 0.014, 0.09, K.stoneShade, mid[0], mid[1] - 0.008, 0, { r: [0, 0, ang] }));
  add(P(polyWall(run, rise), K.stoneDark, 0, 0, 0));
  for (const sz of [-0.022, 0.022]) add(box(len, 0.005, 0.006, K.iron, mid[0], mid[1] + 0.002, sz, { r: [0, 0, ang], noCast: true }));
  // the steps beside it, with a railing
  const nSteps = 9;
  for (let i = 0; i < nSteps; i++) {
    const t = (i + 0.5) / nSteps;
    add(box(run / nSteps + 0.004, 0.012, 0.05, K.stone, t * run, t * rise - 0.002, 0.07));
  }
  add(stick(K.iron, [0, 0.05, 0.094], [run, rise + 0.05, 0.094], 0.004));
  // the top station
  const sx = run + 0.03;
  add(box(0.06, 0.1, 0.11, K.stone, sx, rise + 0.05 - 0.002, 0.01));
  add(P(pierced(0.11, 0.08, 0.004, [[-0.026, 0.0, 0.03, 0.05, 1], [0.026, 0.0, 0.03, 0.05, 1]]), K.stone, sx - 0.031, rise, 0.01, { r: [0, -RIGHT, 0] }));
  add(P(squareDome(0.08, 0.13, [[1, 0], [0.8, 0.02], [0.4, 0.034], [0, 0.04]]), '#7fb8d8', sx, rise + 0.098, 0.01));
  const cat = northCat({ seed: 1 });
  cat.position.set(sx, rise + 0.12, 0.01);
  cat.rotation.y = -RIGHT;
  add(cat);
  // the car
  const car = fuse(`northFunicular|car|${seed % 2}`, () => {
    const c = seed % 2 ? '#e4483c' : '#2fb8a8';
    return [
      box(0.08, 0.012, 0.05, K.night, 0, 0.012, 0),
      P(frustum(0.08, 0.05, 0.07, 0.048, 0.06), c, 0, 0.018, 0),
      box(0.066, 0.026, 0.052, '#bfe6f2', 0, 0.056, 0, FLAT),
      box(0.074, 0.008, 0.054, BLANC, 0, 0.074, 0),
      ...folk('#ffcb47', { head: SKIN[1], k: 0.4 }).map((m) => { m.position.x += 0.014; m.position.y += 0.03; return m; }),
    ];
  });
  car.rotation.order = 'ZYX';
  add(car);
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t * 0.08 + ph) % 1;
    const k = smooth(clamp01(u < 0.5 ? u * 2.4 - 0.1 : (1 - u) * 2.4 - 0.1));
    const d = 0.06 + k * (len - 0.14);
    car.position.set(Math.cos(ang) * d, Math.sin(ang) * d + 0.004, 0);
    car.rotation.z = ang;
  };
  return still(g);
}

/** The side wall under a ramp: a right triangle in the XY plane, `run` by `rise`, 0.06 thick. */
function polyWall(run, rise) {
  return geo(`north|ramp|${run}|${rise}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(run, 0);
    s.lineTo(run, rise - 0.014);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false });
    g.translate(0, 0, -0.03);
    return g;
  });
}

/**
 * A cabaret of the boulevard at the foot of the hill, front toward +z: a red front with a row
 * of lit bulbs round its door, a striped canopy, posters of dancers (shapes only, no words), and
 * on its roof a little red windmill whose sails turn. A dancer in a frilled skirt kicks her leg
 * high at the door; a doorman in a top hat.
 */
export function northCabaret({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.26;
  const H = 0.16;
  const D = 0.16;
  const red = '#d23a3a';
  const lit = glow('#fff3c4', '#ffd66b', 0.9);
  add(box(W, H, D, red, 0, H / 2, 0));
  add(box(W + 0.01, 0.012, D + 0.01, '#9e2a2f', 0, H + 0.006, 0));
  add(P(pierced(W - 0.02, H - 0.02, 0.006, [[0, 0, 0.07, 0.08, 1], [-0.085, 0.07, 0.04, 0.03, 0], [0.085, 0.07, 0.04, 0.03, 0]]), '#f6d0a8', 0, 0, D / 2));
  add(box(0.07, 0.11, 0.002, '#3d2b35', 0, 0.055, D / 2 + 0.0005, FLAT));
  for (const x of [-0.085, 0.085]) add(box(0.04, 0.03, 0.002, '#ffcb47', x, 0.085, D / 2 + 0.0005, FLAT));
  // bulbs round the door
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI - (i / 10) * Math.PI;
    add(ball(0.004, lit, Math.cos(a) * 0.045, 0.08 + Math.sin(a) * 0.045, D / 2 + 0.008, FLAT, 4, 3));
  }
  // the canopy
  for (let i = 0; i < 6; i++) add(box(0.04, 0.004, 0.05, i % 2 ? BLANC : red, -0.1 + i * 0.04, 0.115, D / 2 + 0.025, { r: [0.3, 0, 0] }));
  // posters: a dancer in silhouette, a top hat and cane
  const poster = (x, kind) => {
    add(box(0.04, 0.06, 0.003, '#ffcb47', x, 0.05, D / 2 + 0.006, FLAT));
    if (kind) add(box(0.006, 0.03, 0.002, K.night, x, 0.05, D / 2 + 0.0085, { r: [0, 0, 0.5], noCast: true }), P(G.cone(0.014, 0.02, 6), '#e4483c', x - 0.004, 0.042, D / 2 + 0.008, { s: [1, 1, 0.1], noCast: true }));
    else add(box(0.018, 0.016, 0.002, K.night, x, 0.06, D / 2 + 0.0085, FLAT), box(0.026, 0.003, 0.002, K.night, x, 0.052, D / 2 + 0.0085, FLAT), box(0.002, 0.03, 0.002, K.night, x + 0.012, 0.036, D / 2 + 0.0085, FLAT));
  };
  poster(-0.11, 1);
  poster(0.11, 0);
  // the mill on the roof
  const mx = 0.06;
  add(cyl(0.03, 0.04, 0.1, 8, red, mx, H + 0.06, -0.02), P(G.cone(0.044, 0.05, 8), '#7a2f3a', mx, H + 0.135, -0.02));
  add(box(0.02, 0.03, 0.004, lit, mx, H + 0.06, 0.016, FLAT));
  const sails = live(group(mx, H + 0.1, 0.028));
  for (let i = 0; i < 4; i++) {
    const arm = group();
    arm.rotation.z = (i / 4) * TAU;
    arm.add(box(0.004, 0.1, 0.004, K.woodDark, 0, 0.05, 0, FLAT), box(0.026, 0.07, 0.003, '#f6efe0', 0.014, 0.06, 0.002, FLAT));
    for (let j = 0; j < 3; j++) arm.add(ball(0.0035, lit, 0.028, 0.035 + j * 0.025, 0.004, FLAT, 4, 3));
    sails.add(arm);
  }
  sails.add(ball(0.008, '#ffcb47', 0, 0, 0.004, FLAT));
  add(sails);
  // a cat on the roof's edge, and the people at the door
  const cat = northCat({ seed: 2 });
  cat.position.set(-0.08, H + 0.012, 0.03);
  add(cat);
  const dancer = live(group(-0.06, 0, D / 2 + 0.05));
  dancer.add(fuse('northCabaret|dancer', () => [
    cyl(0.014, 0.018, 0.04, 6, '#ff8fb0', 0, 0.085, 0), ball(0.024, SKIN[0], 0, 0.124, 0, null, 7, 5), ball(0.022, '#c4502e', 0, 0.135, -0.006, FLAT, 6, 4),
    P(G.cone(0.04, 0.03, 10), '#fffaf0', 0, 0.068, 0, { r: [Math.PI, 0, 0] }), P(G.cone(0.034, 0.026, 10), '#e4483c', 0, 0.075, 0, { r: [Math.PI, 0, 0] }),
    stick('#ff8fb0', [0.016, 0.1, 0], [0.04, 0.13, 0], 0.008), stick('#ff8fb0', [-0.016, 0.1, 0], [-0.04, 0.13, 0], 0.008),
    stick(K.night, [-0.006, 0.055, 0], [-0.006, 0, 0], 0.008),
  ]));
  const leg = live(group(0.006, 0.058, 0));
  leg.add(stick(K.night, [0, 0, 0], [0, -0.056, 0], 0.008), box(0.01, 0.006, 0.018, K.night, 0, -0.058, 0.006, FLAT));
  dancer.add(leg);
  add(dancer);
  add(...put([...folk(K.night, { head: SKIN[2], legs: K.night, arms: [[1, 0.006, -0.03, 0.01], [-1, -0.006, -0.03, 0.01]] }), cyl(0.022, 0.022, 0.04, 8, K.night, 0, 0.17, 0, FLAT), cyl(0.034, 0.034, 0.004, 8, K.night, 0, 0.152, 0, FLAT)], 0.07, 0, D / 2 + 0.05, 0.2));
  g.userData.tick = (env, ph = 0) => {
    sails.rotation.z = -env.t * 1.2 - ph;
    const kick = Math.max(0, Math.sin(env.t * 4 + ph));
    leg.rotation.x = -kick * 2.2;
    dancer.position.y = (1 - kick) * 0.004;
  };
  return still(g);
}

// ================================================================ the Buttes-Chaumont (R)

/**
 * The grotto of the Buttes-Chaumont, mouth toward +z: a heap of rock with a high arch cut into
 * it, stalactites hanging from the roof of the arch, a thin fall of water inside landing in a
 * pool, ferns at the foot, a visitor with a lantern stepping in, a child who calls into the dark.
 */
export function northGrotto({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const rock = '#b9a58c';
  const rockDark = '#988470';
  const rockLight = '#d2c0a4';
  // the rock: lumps round an arch
  [[-0.1, 0.07, -0.02, 0.09, rock], [0.1, 0.07, -0.02, 0.09, rockDark], [0, 0.15, -0.04, 0.1, rockLight], [-0.06, 0.18, -0.07, 0.07, rock],
    [0.07, 0.17, -0.08, 0.075, rockDark], [-0.15, 0.03, 0.02, 0.05, rockLight], [0.15, 0.03, 0.03, 0.05, rock], [0, 0.07, -0.1, 0.1, rockDark]]
    .forEach(([x, y, z, r, c], i) => add(P(G.dod(r), c, x, y, z, { r: [i, i * 0.7, 0], s: [1, 0.85, 0.9] })));
  // the mouth: a dark arch in front of the rock
  add(P(pierced(0.14, 0.15, 0.03, []), '#3d3340', 0, 0, 0.02, { s: [1, 1, 1] }));
  add(P(archGeo(), '#2a2230', 0, 0, 0.046));
  // the arch's lip of light stone round the mouth
  add(P(G.tor(0.055, 0.012, 5, 12, Math.PI), rockLight, 0, 0.09, 0.062));
  for (const sx of [-1, 1]) add(box(0.024, 0.09, 0.024, rockLight, sx * 0.055, 0.045, 0.062));
  // stalactites
  [[-0.03, 0.025], [-0.008, 0.04], [0.014, 0.03], [0.034, 0.02]].forEach(([x, l]) => add(P(G.cone(0.006, l, 4), rockLight, x, 0.13 - l / 2, 0.068, { r: [Math.PI, 0, 0], noCast: true })));
  // the fall inside and its pool
  const fall = live(box(0.012, 0.1, 0.004, glow('#9fe3f7', '#4cc3ee', 0.45), 0.02, 0.06, 0.07, FLAT));
  add(fall);
  add(P(G.cyl(0.04, 0.04, 0.004, 10), glow('#8fdcf2', '#4cc3ee', 0.3), 0.02, 0.003, 0.1, { s: [1, 1, 0.6], noCast: true }));
  // ferns
  [[-0.08, 0.1], [0.09, 0.11], [-0.12, 0.06], [0.13, 0.08]].forEach(([x, z], i) => {
    for (let j = 0; j < 4; j++) add(box(0.006, 0.004, 0.04, i % 2 ? '#3fb85a' : '#2f8f66', x, 0.012, z, { r: [0.4, (j / 4) * TAU, 0], noCast: true }));
  });
  // the visitor with the lantern, and the child
  add(...put([...folk('#9b7be0', { head: SKIN[seed % 3], hat: '#3d2b35', legs: K.navy, arms: [[1, 0.0, 0.0, -0.034]] })], 0.035, 0, 0.14, Math.PI + 0.2));
  const lamp = ball(0.008, glow('#fff3c4', '#ffd66b', 1.2), 0.06, 0.07, 0.11, FLAT, 6, 4);
  add(lamp);
  const kid = fuse(`northGrotto|kid|${seed % 2}`, () => folk(seed % 2 ? '#ffcb47' : '#e4483c', { head: SKIN[(seed + 1) % 3], k: 0.66, arms: [[1, 0.0, 0.03, -0.02], [-1, 0.0, 0.03, -0.02]] }));
  kid.position.set(-0.06, 0, 0.16);
  kid.rotation.y = Math.PI;
  add(kid);
  g.userData.tick = (env, ph = 0) => {
    fall.scale.x = 1 + Math.sin(env.t * 9 + ph) * 0.15;
    kid.position.y = Math.abs(Math.sin(env.t * 2 + ph)) * 0.008;
  };
  return still(g);
}

/** A solid round-headed arch outline (the dark of the grotto), in XY, 0.004 thick. */
function archGeo() {
  return geo('north|grottoArch', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.046, 0);
    s.lineTo(0.046, 0);
    s.lineTo(0.046, 0.09);
    s.absarc(0, 0.09, 0.046, 0, Math.PI, false);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 6 });
  });
}

/**
 * A wedding being photographed, facing +z: the bride with a long veil and a bouquet, the groom
 * in a grey morning coat, a flower girl, two guests throwing petals, and the photographer in
 * front, on one knee, then up again. Every so often the bride throws the bouquet and the petals
 * go up.
 */
export function northWedding({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  // the bride: a wide white skirt, a veil down her back, a bouquet
  add(P(G.cone(0.05, 0.1, 10), BLANC, -0.03, 0.05, 0), cyl(0.016, 0.02, 0.04, 7, BLANC, -0.03, 0.105, 0));
  add(ball(0.028, SKIN[seed % 3], -0.03, 0.144, 0, null, 7, 5), ball(0.027, '#8a5a3c', -0.03, 0.152, -0.006, FLAT, 7, 5));
  add(P(G.cone(0.03, 0.13, 6), mat('#ffffff', { transparent: true, opacity: 0.75, depthWrite: false }), -0.03, 0.1, -0.03, { r: [-0.35, 0, 0], s: [1, 1, 0.4], noCast: true }));
  add(P(G.sph(1, 6, 4), '#f0f2f8', -0.03, 0.006, -0.08, { s: [0.04, 0.006, 0.06], noCast: true }));
  add(P(G.sph(1, 6, 4), '#ffe9f0', -0.034, 0.175, -0.004, { s: [0.022, 0.006, 0.022], noCast: true }));
  // the groom
  add(...put(folk('#8a8fa6', { head: SKIN[(seed + 2) % 3], hair: '#3d2b35', legs: '#5a5f72', arms: [[-1, -0.012, -0.004, 0.026]] }), 0.035, 0, 0));
  add(box(0.008, 0.012, 0.003, '#e4483c', 0.035, 0.08, 0.026, FLAT), box(0.012, 0.03, 0.004, BLANC, 0.035, 0.07, 0.024, FLAT));
  // the bouquet: on its own, so that it can fly
  const bouquet = ghost(fuse('northWedding|bouquet', () => [
    P(G.cone(0.008, 0.02, 6), '#2fb85a', 0, 0, 0, { r: [Math.PI, 0, 0] }),
    ball(0.012, '#ff8fb0', 0, 0.012, 0, null, 6, 4), ball(0.006, '#ffcb47', 0.007, 0.018, 0.004, FLAT, 4, 3), ball(0.006, BLANC, -0.006, 0.019, -0.002, FLAT, 4, 3),
  ]));
  add(bouquet);
  // the flower girl and two guests
  add(...put(folk('#ffd1e0', { head: SKIN[1], hair: '#e9c46a', k: 0.6, arms: [[1, 0.0, -0.01, 0.024]] }), -0.09, 0, 0.04, 0.4));
  add(P(G.sph(1, 6, 4), '#c9925e', -0.075, 0.045, 0.058, { s: [0.012, 0.008, 0.012] }));
  add(...put(folk('#2fb8a8', { head: SKIN[2], hat: '#ffcb47', legs: K.navy, arms: [[1, 0.006, 0.05, 0.0], [-1, -0.006, 0.05, 0.0]] }), 0.1, 0, -0.04, -0.5));
  add(...put(folk('#9b7be0', { head: SKIN[0], hair: '#c4502e', legs: '#6b5560', arms: [[1, 0.006, 0.05, 0.0], [-1, -0.006, 0.05, 0.0]] }), -0.12, 0, -0.06, 0.5));
  // the photographer
  const photo = fuse('northWedding|photo', () => [
    ...folk('#3d2b35', { head: SKIN[1], hat: null, hair: '#3d2b35', legs: '#3d2b35', arms: [[1, -0.012, 0.03, 0.02], [-1, 0.012, 0.03, 0.02]] }),
    box(0.026, 0.02, 0.02, K.night, 0, 0.12, 0.04), cyl(0.008, 0.008, 0.02, 8, K.night, 0, 0.12, 0.056, { r: [RIGHT, 0, 0] }),
  ]);
  photo.rotation.order = 'YXZ';
  photo.position.set(0, 0, 0.24);
  photo.rotation.y = Math.PI;
  add(photo);
  const flash = ghost(live(ball(0.01, glow('#ffffff', '#ffffff', 2), 0, 0.14, 0.2, FLAT, 5, 3)));
  add(flash);
  const petals = burst('petals', ['#ff8fb0', '#fffaf0', '#ffd1e0', '#ff8fb0', '#fffaf0', '#ffcb47', '#ffd1e0', '#ff8fb0'], 0.12);
  add(petals);
  span(g, [[-0.16, 0.4, -0.1], [0.16, 0.4, 0.28]]);
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t + ph * 2) % 10;
    // the photographer kneels for 0-4 s, stands and steps back 4-6 s
    const kneel = smooth(u / 0.5) * (1 - smooth((u - 4) / 0.5));
    photo.position.set(0, -kneel * 0.03, 0.24 + (1 - kneel) * 0.02);
    photo.rotation.x = -kneel * 0.15;
    flash.visible = (u > 1 && u < 1.15) || (u > 2.6 && u < 2.75);
    flash.position.y = 0.14 - kneel * 0.03;
    // the bouquet goes up at 6-7.6 s and comes back to her
    const k = clamp01((u - 6) / 1.6);
    const up = Math.sin(k * Math.PI);
    bouquet.position.set(-0.018, 0.09 + up * 0.22, 0.024 + up * 0.06);
    bouquet.rotation.z = k * TAU * 2;
    burstPose(petals, u < 1 ? (u - 0.2) / 0.8 : (u - 6) / 1.4, 0, 0.12, 0.02, { size: 0.14, height: 0.12 });
  };
  return still(g);
}

// ================================================================ the Place de la Bastille (D)

/**
 * The opera of the Bastille, hinted: its curved glass front toward +z, a grid of pale stone
 * frames over blue glass, a great drum of glass rising behind, the deep square arch of the
 * entrance, and the wide steps where people sit. `w` is the width of the front.
 */
export function northOpera({ w = 0.5 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const glass = '#9fcbe6';
  const frame = '#eef0f4';
  const H = 0.3;
  // the curved front: a slice of a wide cylinder, glass behind a grid
  const R = 0.7;
  const arc = 2 * Math.asin(w / 2 / R);
  const front = new THREE.Mesh(geo(`north|operaFront|${w}`, () => new THREE.CylinderGeometry(R, R, H, 18, 1, true, -arc / 2, arc)), mat(glass));
  front.position.set(0, H / 2, -R + 0.06);
  front.castShadow = true;
  front.receiveShadow = true;
  add(front);
  // the roof over the curve: the arc and a straight back edge, no wedge behind
  const roof = new THREE.Mesh(geo(`north|operaRoof|${w}`, () => {
    const s = new THREE.Shape();
    for (let i = 0; i <= 18; i++) {
      const a = -arc / 2 + (arc * i) / 18;
      const x = Math.sin(a) * (R + 0.008), z = -R + 0.06 + Math.cos(a) * (R + 0.008);
      if (i === 0) s.moveTo(x, -z); else s.lineTo(x, -z);
    }
    s.lineTo(w / 2, 0.06);
    s.lineTo(-w / 2, 0.06);
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false });
    e.rotateX(-Math.PI / 2);
    return e;
  }), mat(frame));
  roof.position.y = H - 0.002;
  roof.castShadow = true;
  add(roof);
  [-1, 1].forEach((sd) => add(box(0.016, H, 0.07, frame, sd * (w / 2 - 0.004), H / 2, -0.015)));
  for (let i = 0; i <= 8; i++) {
    const a = -arc / 2 + (arc * i) / 8;
    add(box(0.012, H, 0.012, frame, Math.sin(a) * (R + 0.004), H / 2, -R + 0.06 + Math.cos(a) * (R + 0.004)));
  }
  for (let j = 1; j < 5; j++) {
    add(P(G.tor(R + 0.004, 0.005, 3, 18, arc), frame, 0, (j * H) / 5, -R + 0.06, { r: [RIGHT, 0, RIGHT - arc / 2], noCast: true }));
  }
  // the block behind and the glass drum
  add(box(w * 0.96, H - 0.01, 0.2, '#dde2ea', 0, (H - 0.01) / 2, -0.12));
  add(cyl(0.12, 0.12, 0.12, 16, glass, -w * 0.18, H + 0.05, -0.12), P(G.tor(0.12, 0.006, 3, 16), frame, -w * 0.18, H + 0.11, -0.12, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.125, 0.125, 0.012, 16, frame, -w * 0.18, H - 0.006, -0.12));
  add(box(w * 0.4, 0.07, 0.12, '#cfd6e2', w * 0.22, H + 0.035, -0.14));
  // the stage tower behind, darker, with its ribbed side
  add(box(w * 0.42, 0.16, 0.14, '#8e98ae', w * 0.02, H + 0.08, -0.25));
  for (let i = 0; i < 5; i++) add(box(0.008, 0.16, 0.004, '#b9c1d2', w * 0.02 - w * 0.18 + i * w * 0.09, H + 0.08, -0.178, FLAT));
  // lit panes here and there in the glass: the foyers behind it, warm in the evening
  const lit = [[1, 1], [2, 3], [3, 1], [4, 2], [5, 3], [6, 1], [6, 4], [2, 2], [7, 2]];
  lit.forEach(([i, j], n) => {
    const a = -arc / 2 + (arc * (i + 0.5)) / 8;
    const pane = box(((arc / 8) * R) * 0.8, (H / 5) * 0.72, 0.004, n % 3 ? '#ffe3a1' : '#ffc76b', Math.sin(a) * (R + 0.003), (j + 0.5) * (H / 5), -R + 0.06 + Math.cos(a) * (R + 0.003), { r: [0, a, 0], noCast: true });
    add(pane);
  });
  // two long banners down the glass, plain colours
  [[-0.32, '#e4483c'], [0.32, '#2f5fc4']].forEach(([f, c]) => {
    const a = f * arc;
    const x = Math.sin(a) * (R + 0.012), z = -R + 0.06 + Math.cos(a) * (R + 0.012);
    add(box(0.05, 0.2, 0.004, c, x, H - 0.12, z, { r: [0, a, 0], noCast: true }));
    add(box(0.05, 0.022, 0.005, '#ffcb47', x, H - 0.2, z + 0.001, { r: [0, a, 0], noCast: true }));
    add(box(0.06, 0.006, 0.01, frame, x, H - 0.017, z, { r: [0, a, 0] }));
  });
  // planters with clipped trees along the forecourt
  [-0.42, 0.4].forEach((f) => {
    const x = f * w;
    add(box(0.05, 0.03, 0.05, '#cfc6b6', x, 0.015, 0.2), ball(0.035, f < 0 ? '#5fae4a' : '#4c9a46', x, 0.075, 0.2, null, 7, 5), cyl(0.005, 0.005, 0.03, 5, K.woodDark, x, 0.04, 0.2, FLAT));
  });
  // the square arch of the entrance, the steps and people sitting on them
  add(box(0.13, 0.15, 0.03, frame, w * 0.18, 0.075, 0.075), box(0.1, 0.13, 0.032, '#3d4a66', w * 0.18, 0.065, 0.076, FLAT));
  for (let i = 0; i < 3; i++) add(box(w + 0.04, 0.012, 0.03, '#e9e4dc', 0, 0.006 + i * 0.012, 0.13 - i * 0.025));
  [[-0.14, '#e4483c'], [-0.05, '#2fb8a8'], [0.08, '#ffcb47']].forEach(([x, c], i) => add(...put(folk(c, { head: SKIN[i % 3], sit: true, legs: K.navy, drop: 0.012, k: 0.85 }), x, 0.036, 0.12, (i - 1) * 0.3)));
  return g;
}

/**
 * A carousel of its own kind, for the Bastille: no horses, but balloons and little flying
 * machines hung from a striped crown on a turning mast, a crank-organ at its foot, and the
 * children aboard going round and up and down.
 */
export function northCarousel({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.13;
  const stripes = ['#e4483c', '#fffaf0', '#2f5fc4'];
  add(cyl(R + 0.02, R + 0.025, 0.014, 16, '#c9925e', 0, 0.007, 0), cyl(R + 0.008, R + 0.008, 0.004, 16, '#ffcb47', 0, 0.016, 0, FLAT));
  const ride = live(group(0, 0, 0));
  ride.add(cyl(0.012, 0.012, 0.22, 8, '#ffcb47', 0, 0.12, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ride.add(P(G.cone(R + 0.035, 0.07, 3), stripes[i % 3], 0, 0.25, 0, { r: [0, a, 0], s: [1, 1, 1] }));
    ride.add(box(0.06, 0.016, 0.004, stripes[(i + 1) % 3], Math.sin(a) * (R + 0.03), 0.212, Math.cos(a) * (R + 0.03), { r: [0, a, 0], noCast: true }));
  }
  ride.add(ball(0.016, '#ffcb47', 0, 0.3, 0, FLAT, 6, 4), cyl(0.002, 0.002, 0.04, 4, K.iron, 0, 0.32, 0, FLAT), box(0.03, 0.016, 0.002, '#e4483c', 0.016, 0.33, 0, FLAT));
  const riders = [];
  const N = 6;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const hang = group(Math.sin(a) * (R - 0.02), 0, Math.cos(a) * (R - 0.02));
    hang.rotation.y = a + RIGHT;
    hang.add(cyl(0.0018, 0.0018, 0.2, 4, '#ffcb47', 0, 0.12, 0, FLAT));
    const seat = group(0, 0.05, 0);
    if (i % 3 === 0) {
      // a balloon with a basket
      seat.add(ball(0.03, stripes[(i + seed) % 3], 0, 0.085, 0, null, 8, 6), box(0.026, 0.02, 0.026, '#c9925e', 0, 0.02, 0));
    } else if (i % 3 === 1) {
      // a flying machine: a body, wings, a propeller
      seat.add(P(G.sph(1, 8, 5), '#2fb8a8', 0, 0.03, 0, { s: [0.04, 0.018, 0.018] }), box(0.012, 0.004, 0.09, '#fffaf0', 0, 0.04, 0), box(0.004, 0.024, 0.004, K.woodDark, 0.042, 0.03, 0));
    } else {
      // a rocket with a round window
      seat.add(cyl(0.016, 0.016, 0.05, 8, '#cfd6e2', 0, 0.035, 0), P(G.cone(0.016, 0.03, 8), '#e4483c', 0, 0.075, 0), upright(0.007, 0.003, 8, '#9fd3f0', 0, 0.045, 0.016, FLAT));
    }
    seat.add(...folk(BRIGHT[(i + seed) % BRIGHT.length], { head: SKIN[i % 3], k: 0.5 }).map((m) => { m.position.y += i % 3 === 0 ? 0.03 : 0.045; return m; }));
    hang.add(seat);
    ride.add(hang);
    riders.push(seat);
  }
  add(ride);
  // the organ at its foot, and its player
  add(box(0.06, 0.05, 0.035, '#c2183a', R + 0.06, 0.025, 0.04), box(0.05, 0.02, 0.004, '#ffcb47', R + 0.06, 0.035, 0.058, FLAT));
  for (let i = 0; i < 5; i++) add(cyl(0.004, 0.004, 0.02 + i * 0.004, 5, '#ffcb47', R + 0.04 + i * 0.01, 0.06 + i * 0.002, 0.03, FLAT));
  add(...put(folk('#2f6b4a', { head: SKIN[1], hat: K.night, legs: K.navy, arms: [[-1, 0.0, -0.01, -0.03]] }), R + 0.06, 0, 0.1, Math.PI));
  g.userData.tick = (env, ph = 0) => {
    ride.rotation.y = env.t * 0.7 + ph;
    riders.forEach((s, i) => {
      s.position.y = 0.05 + Math.sin(env.t * 2.1 + i * 1.3) * 0.02;
    });
  };
  return still(g);
}

/**
 * Skaters on the open paving of the square, round a little ramp and a rail: one goes up the
 * ramp and pops into the air with the board turning under him, one slides along the rail, a
 * third sits on the kerb with her board, watching. `seed` changes the clothes.
 */
export function northSkaters({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  // the ramp (along +x), the rail, the box
  add(P(frustum(0.08, 0.08, 0.002, 0.08, 0.04, 0.039, 0), '#c8ccd8', -0.12, 0, 0));
  add(box(0.18, 0.004, 0.004, K.iron, 0.06, 0.04, 0.1), box(0.004, 0.04, 0.004, K.iron, -0.02, 0.02, 0.1), box(0.004, 0.04, 0.004, K.iron, 0.14, 0.02, 0.1));
  add(box(0.06, 0.03, 0.05, '#e9e4dc', 0.17, 0.015, -0.06));
  const board = (c) => [box(0.05, 0.004, 0.014, c, 0, 0.008, 0), ...[-0.016, 0.016].map((x) => box(0.004, 0.006, 0.016, '#cfd6e2', x, 0.003, 0, FLAT))];
  const shirts = [['#ff9a3c', '#3a6fd4'], ['#9b7be0', '#ffcb47'], ['#2fb85a', '#e4483c']][seed % 3];
  const mk = (key, shirt, deck) => {
    const f = fuse(`northSkaters|${seed}|${key}`, () => [...board(deck), ...folk(shirt, { head: SKIN[(seed + key.length) % 3], hat: key === 'a' ? '#e4483c' : null, legs: K.navy, arms: [[1, 0.03, 0.01, 0], [-1, -0.03, 0.01, 0]] }).map((m) => { m.position.y += 0.008; return m; })]);
    f.rotation.order = 'YXZ';
    add(f);
    return f;
  };
  const a = mk('a', shirts[0], '#3d2b35');
  const b = mk('bb', shirts[1], '#e4483c');
  add(...put([...folk('#ff8fb0', { head: SKIN[2], hair: '#3d2b35', sit: true, legs: K.navy, drop: 0.02 }), ...board('#2fb8a8').map((m) => { m.position.set(0.04, 0.006, 0.03); m.rotation.y = 1; return m; })], 0.17, 0.03, -0.06, 0.4));
  span(g, [[-0.26, 0.2, -0.1], [0.22, 0.2, 0.14]]);
  g.userData.tick = (env, ph = 0) => {
    // a: a loop toward the ramp along x at z 0, up it and into the air, down and round
    const u = (env.t * 0.25 + ph) % 1;
    if (u < 0.5) {
      const k = u / 0.5;
      const x = lerp(0.12, -0.08, k);
      const onRamp = clamp01((x - -0.16) / 0.08);
      a.position.set(x, x < -0.08 ? 0 : 0, 0);
      a.rotation.set(0, -RIGHT, 0);
      a.position.y = 0;
    } else if (u < 0.7) {
      const k = (u - 0.5) / 0.2;
      a.position.set(lerp(-0.08, -0.16, k), Math.min(0.04, k * 0.05) + Math.sin(k * Math.PI) * 0.06, 0);
      a.rotation.set(0, -RIGHT + k * Math.PI, Math.sin(k * Math.PI) * 0.3);
    } else {
      const k = (u - 0.7) / 0.3;
      a.position.set(lerp(-0.16, 0.12, k), 0, Math.sin(k * Math.PI) * -0.06);
      a.rotation.set(0, RIGHT, 0);
    }
    // b: along the rail and off its end, back on the ground beside it
    const v = (env.t * 0.3 + ph + 0.4) % 1;
    if (v < 0.5) {
      b.position.set(lerp(-0.02, 0.14, v / 0.5), 0.04, 0.1);
      b.rotation.set(0, 0, 0);
    } else {
      const k = (v - 0.5) / 0.5;
      b.position.set(lerp(0.18, -0.06, k), Math.max(0, 0.04 - k * 0.3), 0.16 - Math.sin(k * Math.PI) * 0.02);
      b.rotation.set(0, -RIGHT, 0);
    }
  };
  return still(g);
}

/** A small yacht moored in the harbour, bow toward +x: white hull, a mast, a furled sail, a flag. */
export function northYacht({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const hull = [K.paper, '#2f5fc4', '#e9d6b0'][seed % 3];
  const stripe = [K.navy, BLANC, '#c2183a'][seed % 3];
  add(P(G.sph(1, 10, 6), hull, 0, 0.0, 0, { s: [0.09, 0.03, 0.03] }), box(0.15, 0.004, 0.044, stripe, 0, 0.016, 0, FLAT));
  add(box(0.12, 0.006, 0.04, '#e9d6b0', 0, 0.02, 0), box(0.05, 0.022, 0.03, BLANC, -0.01, 0.034, 0), box(0.003, 0.012, 0.03, '#9fd3f0', 0.0155, 0.036, 0, FLAT));
  add(cyl(0.003, 0.003, 0.2, 5, K.iron, 0.02, 0.12, 0, FLAT), box(0.08, 0.012, 0.012, '#f6efe0', -0.02, 0.06, 0));
  add(stick('#cfd6e2', [0.02, 0.22, 0], [0.09, 0.02, 0], 0.0015), stick('#cfd6e2', [0.02, 0.22, 0], [-0.06, 0.02, 0], 0.0015));
  const flag = live(box(0.03, 0.016, 0.002, [K.red, '#ffcb47', '#2fb8a8'][seed % 3], 0.035, 0.212, 0, FLAT));
  add(flag);
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 3 + ph) * 0.4;
  };
  return still(g);
}
northYacht.level = 'water';
