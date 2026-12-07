// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// Park life: what people and animals do on a lawn, as small props, so that a park is a place
// where something is going on and not one green sheet with a tree stamped over it. Each stands on
// y = 0 with its front toward +z; whatever moves is a plain function of the clocks it is given.
import * as THREE from 'three';
import { G, P, group, frustum, ridgeRoof, pierced, turned, bar, polySlab, geo } from '../../kit.js';
import { smooth, hump, sinceOf, dice, lerp, clamp01, live, ghost, fuse, SKIN, perched, duckParts, span } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(r, w, h), c, x, y, z, o);

const K = {
  stone: '#f3e6cc', stoneShade: '#e2d1b1', stoneDark: '#c9b694',
  marble: '#fffaf0', marbleShade: '#eadfca',
  bronze: '#4fa58c', bronzeDark: '#3b8a74', gilt: '#d99a3e', giltDark: '#b97a2a', umber: '#96704a', umberDark: '#7a5838',
  gold: '#ffcb47', plaque: '#d6a851', chair: '#2f8f5b',
  red: '#e4483c', blue: '#3a6fd4', navy: '#27376b', yellow: '#ffcb47', white: '#fffaf0', pink: '#ff8fb0',
  teal: '#2fb8a8', orange: '#ff9a3c', violet: '#b594ff', sky: '#7fc4ee',
  slate: '#5b7fb5', slateDark: '#40608f',
  iron: '#4b3f52', wood: '#dba15f', woodMid: '#bd7b45', woodDark: '#8e5632', straw: '#f2c96b', wicker: '#d9a45c',
  dark: '#3d2b35', sand: '#f8dc8c', leaf: '#33c653', leafDark: '#1c9c48',
};
const SHIRTS = [K.red, K.blue, K.yellow, K.pink, K.teal, K.violet, K.orange, K.white];

function rng(seed) {
  let a = (Math.imul(seed | 0, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (list, r) => list[Math.min(list.length - 1, Math.floor(r * list.length))];

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
const spin = new THREE.Quaternion();
const turnBy = new THREE.Euler();

/** A square bar from a to b ([x, y, z] each), `w` thick: legs, arms, poles, rails. */
function stick(c, a, b, w = 0.008, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = aim.length();
  const m = P(G.box(w, mm(len), w), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(len));
  return m;
}

/** A round limb from a to b, `r0` thick at a and `r1` at b. */
function limb(c, a, b, r0, r1 = r0, seg = 5) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = aim.length();
  const m = P(G.cyl(r1, r0, mm(len), seg), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(len));
  return m;
}

/**
 * Moves finished parts as one thing: rolled by rz, tipped by rx, turned by ry, scaled by s and
 * set down at x, y, z. Figures are built about their own origin and then put where they belong.
 */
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
 * A peg person facing +z. 'stand': feet on the origin. 'sit': the seat is under the origin and
 * the shins hang `drop` below it. 'ground': sitting on the origin with the legs out in front.
 */
function peg(body, { head = SKIN[0], hat = null, pose = 'stand', legs = body, drop = 0.03, round = true } = {}) {
  const skull = round ? G.sph(0.031, 7, 5) : G.sph(0.031, 6, 4);
  if (pose === 'stand') {
    const parts = [cyl(0.02, 0.03, 0.092, 6, body, 0, 0.046, 0), P(skull, head, 0, 0.122, 0)];
    if (hat) parts.push(cyl(0.034, 0.034, 0.014, 7, hat, 0, 0.153, 0, FLAT));
    return parts;
  }
  const parts = [cyl(0.02, 0.028, 0.07, 6, body, 0, 0.035, 0), P(skull, head, 0, 0.1, 0)];
  if (hat) parts.push(cyl(0.034, 0.034, 0.014, 7, hat, 0, 0.131, 0, FLAT));
  if (pose === 'sit') {
    parts.push(box(0.044, 0.018, 0.04, legs, 0, 0.009, 0.036));
    if (drop > 0) parts.push(box(0.04, mm(drop), 0.014, legs, 0, mm(-drop / 2), 0.049));
  } else {
    parts.push(box(0.044, 0.016, 0.062, legs, 0, 0.008, 0.047));
  }
  return parts;
}

// ---------------------------------------------------------------- statues

/** A stepped stone pedestal w × d, its die `h` high. Returns the height of its top. */
function pedestal(g, w, d, h, tone, shade) {
  g.add(box(mm(w + 0.036), 0.012, mm(d + 0.036), shade, 0, 0.006, 0));
  g.add(box(mm(w + 0.016), 0.014, mm(d + 0.016), tone, 0, 0.019, 0));
  g.add(box(w, h, d, tone, 0, mm(0.026 + h / 2), 0));
  g.add(box(mm(w + 0.02), 0.01, mm(d + 0.02), shade, 0, mm(0.031 + h), 0));
  g.add(box(mm(w + 0.006), 0.008, mm(d + 0.006), tone, 0, mm(0.04 + h), 0));
  g.add(box(mm(w * 0.56), mm(h * 0.4), 0.004, K.plaque, 0, mm(0.026 + h * 0.52), mm(d / 2 + 0.001), FLAT));
  return mm(0.044 + h);
}

/** A queen of France in marble: a bell of a gown, a ruff, a cloak down her back, crown and sceptre in gilt. */
function queenParts() {
  const m = K.marble;
  const s = K.marbleShade;
  return [
    cyl(0.018, 0.05, 0.105, 7, m, 0, 0.0525, 0),
    cyl(0.053, 0.055, 0.008, 7, s, 0, 0.004, 0),
    cyl(0.022, 0.017, 0.045, 6, m, 0, 0.125, 0),
    cyl(0.031, 0.031, 0.007, 8, s, 0, 0.151, 0),
    ball(0.02, m, 0, 0.172, 0),
    cyl(0.018, 0.013, 0.016, 5, K.gold, 0, 0.197, 0),
    P(frustum(0.094, 0.022, 0.05, 0.014, 0.147, 0, 0.03), s, 0, 0.001, -0.05),
    stick(m, [0.022, 0.14, 0], [0.046, 0.106, 0.016], 0.011),
    stick(K.gold, [0.048, 0.05, 0.02], [0.052, 0.2, 0.022], 0.005),
    ball(0.009, K.gold, 0.052, 0.206, 0.022, null, 5, 3),
    stick(m, [-0.022, 0.14, 0], [-0.032, 0.102, 0.022], 0.011),
    ball(0.011, K.gold, -0.034, 0.1, 0.032, null, 5, 3),
  ];
}

/** A bronze lion along X, one forepaw on a ball, its tail curled up over its back. */
function lionParts() {
  const c = K.bronze;
  const d = K.bronzeDark;
  return [
    box(0.1, 0.046, 0.044, c, -0.005, 0.073, 0),
    ...[-1, 1].map((s) => box(0.017, 0.052, 0.016, c, -0.045, 0.026, s * 0.014)),
    box(0.017, 0.052, 0.016, c, 0.036, 0.026, -0.014),
    stick(c, [0.034, 0.066, 0.014], [0.07, 0.04, 0.014], 0.016),
    ball(0.018, K.gold, 0.072, 0.018, 0.014),
    P(G.ico(0.04, 0), d, 0.038, 0.1, 0),
    box(0.036, 0.036, 0.036, c, 0.068, 0.11, 0),
    box(0.02, 0.018, 0.024, c, 0.094, 0.102, 0),
    ...[-1, 1].map((s) => box(0.008, 0.012, 0.008, c, 0.058, 0.132, s * 0.013)),
    P(bar([[-0.052, 0.085, 0], [-0.082, 0.09, 0.004], [-0.096, 0.116, 0.006], [-0.08, 0.142, 0.004]], 0.0055, { sides: 4, seg: 5 }), c),
    P(G.ico(0.012, 0), d, -0.076, 0.148, 0.004),
  ];
}

/** A marble head and shoulders, laurels in its hair. It stands on a herm, which is not part of it. */
function bustParts() {
  const m = K.marble;
  return [
    P(frustum(0.084, 0.044, 0.036, 0.03, 0.046), m),
    cyl(0.012, 0.014, 0.02, 5, m, 0, 0.052, 0),
    ball(0.027, m, 0, 0.082, 0, null, 7, 5),
    box(0.008, 0.013, 0.01, m, 0, 0.079, 0.027),
    box(0.03, 0.012, 0.012, K.marbleShade, 0, 0.064, 0.02),
    P(G.tor(0.0235, 0.004, 4, 8), K.gold, 0, 0.093, -0.002, { r: [RIGHT + 0.28, 0, 0] }),
  ];
}

/** A general on a horse that lifts a forefoot, his sword up: bronze, along X. */
function riderParts() {
  const c = K.bronze;
  const d = K.bronzeDark;
  return [
    box(0.115, 0.046, 0.042, c, 0, 0.099, 0),
    stick(c, [0.045, 0.105, 0], [0.082, 0.166, 0], 0.03),
    box(0.05, 0.024, 0.024, c, 0.1, 0.168, 0, { r: [0, 0, -0.5] }),
    ...[-1, 1].map((s) => box(0.006, 0.014, 0.006, c, 0.08, 0.19, s * 0.008)),
    ...[[-0.045, 0.014], [-0.045, -0.014], [0.045, -0.014]].map(([x, z]) => box(0.014, 0.078, 0.014, c, x, 0.039, z)),
    stick(c, [0.045, 0.08, 0.014], [0.078, 0.064, 0.014], 0.014),
    stick(c, [0.078, 0.064, 0.014], [0.072, 0.032, 0.014], 0.012),
    stick(d, [-0.058, 0.116, 0], [-0.088, 0.05, 0], 0.014),
    cyl(0.014, 0.019, 0.056, 5, c, -0.005, 0.15, 0),
    ball(0.017, c, -0.005, 0.194, 0),
    box(0.052, 0.008, 0.022, d, -0.005, 0.211, 0),
    ...[-1, 1].map((s) => stick(c, [0, 0.126, s * 0.026], [0.014, 0.076, s * 0.028], 0.013)),
    stick(c, [-0.002, 0.167, 0.016], [0.03, 0.202, 0.024], 0.011),
    stick(K.gold, [0.03, 0.202, 0.024], [0.062, 0.28, 0.024], 0.005),
  ];
}

/** A dancer on one leg, the other out behind her, her arms flung wide: gilt bronze, along X. */
function dancerParts() {
  const c = K.gilt;
  return [
    limb(c, [0, 0, 0], [0, 0.09, 0], 0.007, 0.01),
    box(0.028, 0.006, 0.014, c, 0.006, 0.003, 0),
    limb(c, [-0.004, 0.09, 0], [-0.092, 0.138, 0], 0.01, 0.006),
    limb(c, [0, 0.086, 0], [0.034, 0.142, 0], 0.016, 0.013, 6),
    cyl(0.038, 0.014, 0.012, 8, K.gold, 0.002, 0.092, 0, { r: [0, 0, -0.5] }),
    ball(0.017, c, 0.048, 0.164, 0),
    ball(0.009, c, 0.037, 0.18, 0, null, 5, 3),
    stick(c, [0.034, 0.142, 0.01], [0.096, 0.202, 0.02], 0.009),
    stick(c, [0.03, 0.14, -0.01], [-0.022, 0.174, -0.056], 0.009),
  ];
}

/** A man sitting on a rock with his chin on his fist, working something out: dark bronze, facing +z. */
function thinkerParts() {
  const c = K.umber;
  const seat = 0.055;
  return [
    P(frustum(0.085, 0.075, 0.06, 0.05, seat, 0.004, -0.006), K.stoneDark, 0, 0, -0.02),
    box(0.046, 0.022, 0.034, c, 0, seat + 0.011, -0.018),
    ...[-1, 1].flatMap((s) => [
      stick(c, [s * 0.014, seat + 0.012, -0.012], [s * 0.016, seat + 0.014, 0.034], 0.016),
      stick(c, [s * 0.016, seat + 0.012, 0.034], [s * 0.016, 0.008, 0.038], 0.013),
      box(0.014, 0.008, 0.024, c, s * 0.016, 0.004, 0.044),
    ]),
    limb(c, [0, seat + 0.014, -0.02], [0, seat + 0.072, 0.014], 0.019, 0.023, 6),
    ball(0.021, c, 0, seat + 0.092, 0.038, null, 7, 5),
    stick(c, [0.025, seat + 0.068, 0.016], [0.016, seat + 0.03, 0.034], 0.012),
    stick(c, [0.016, seat + 0.03, 0.034], [0.006, seat + 0.074, 0.044], 0.011),
    stick(c, [-0.025, seat + 0.068, 0.014], [-0.02, seat + 0.03, 0.03], 0.012),
    stick(c, [-0.02, seat + 0.029, 0.03], [0, seat + 0.027, 0.046], 0.011),
  ];
}

// What each statue stands on (w, d, h of the die), where a pigeon may sit on it, and whether it shows its side.
const STATUES = {
  queen: { make: queenParts, w: 0.1, d: 0.1, h: 0.12, roosts: [[0, 0.205, 0], [-0.03, 0.146, -0.03]] },
  lion: { make: lionParts, w: 0.22, d: 0.085, h: 0.07, roosts: [[0.066, 0.128, 0], [-0.03, 0.096, 0]], side: true },
  bust: { make: bustParts, w: 0, d: 0, h: 0.19, roosts: [[0, 0.108, 0]] },
  rider: { make: riderParts, w: 0.17, d: 0.075, h: 0.13, roosts: [[-0.005, 0.215, 0], [-0.04, 0.122, 0]], side: true },
  dancer: { make: dancerParts, w: 0, d: 0, h: 0.12, roosts: [[0.048, 0.181, 0], [0.096, 0.207, 0.02]], side: true },
  thinker: { make: thinkerParts, w: 0.1, d: 0.125, h: 0.09, roosts: [[0, 0.168, 0.038], [0, 0.132, -0.004]] },
};
const STONES = [[K.stone, K.stoneShade], ['#f8e6d6', '#ead0bb'], ['#f7f2e4', '#e4dcc8']];

/**
 * A statue on its pedestal. `kind`: 'queen' (marble, crowned), 'lion' (a paw on a ball), 'bust'
 * (a head on a herm), 'rider' (on horseback, sword up), 'dancer' (on one leg), 'thinker' (chin
 * on fist). `seed` deals the stone, the height of the pedestal, which way a figure in profile
 * faces, flowers left at its foot, and whether a pigeon has taken it for a perch.
 */
export function statue({ kind = 'queen', seed = 1 } = {}) {
  const g = group();
  const what = STATUES[kind] || STATUES.queen;
  const Q = rng(seed * 13 + Object.keys(STATUES).indexOf(kind) * 101 + 5);
  const [tone, shade] = pick(STONES, Q());
  const h = mm(what.h * (0.85 + Q() * 0.4));
  let top;
  if (kind === 'bust') {
    // A herm: a pillar that widens upward.
    g.add(box(0.09, 0.012, 0.09, shade, 0, 0.006, 0));
    g.add(P(frustum(0.05, 0.05, 0.072, 0.06, h), tone, 0, 0.012, 0));
    g.add(box(0.084, 0.01, 0.07, shade, 0, mm(0.017 + h), 0));
    g.add(box(0.03, mm(h * 0.3), 0.004, K.plaque, 0, mm(0.012 + h * 0.6), mm(0.0265 + 0.003 * 0.6), FLAT));
    top = mm(0.022 + h);
  } else if (kind === 'dancer') {
    // A drum.
    g.add(cyl(0.052, 0.058, 0.012, 10, shade, 0, 0.006, 0));
    g.add(cyl(0.036, 0.042, h, 8, tone, 0, mm(0.012 + h / 2), 0));
    g.add(cyl(0.048, 0.044, 0.01, 10, shade, 0, mm(0.017 + h), 0));
    top = mm(0.022 + h);
  } else {
    top = pedestal(g, what.w, what.d, h, tone, shade);
  }
  const turned180 = what.side && Q() < 0.5;
  g.add(...put(what.make(), 0, top, 0, turned180 ? Math.PI : 0));
  if (Q() < 0.4) {
    // Somebody has left flowers.
    const z = mm((what.d || 0.09) / 2 + 0.034);
    const x = mm((Q() - 0.5) * 0.05);
    g.add(box(0.03, 0.006, 0.012, K.leafDark, x, 0.004, z, { r: [0, 0.4, 0], noCast: true }));
    [K.pink, K.yellow, K.white].forEach((c, i) => g.add(P(G.ico(0.008, 0), c, x - 0.012 + i * 0.009, 0.01, z + 0.004 - i * 0.004, FLAT)));
  }
  if (Q() < 0.62) {
    const spot = pick(what.roosts, Q());
    const sx = turned180 ? -1 : 1;
    const bird = perched('statue', [[0, 0, 0]]);
    bird.scale.setScalar(0.6);
    bird.position.set(sx * spot[0], top + spot[1], sx * spot[2]);
    bird.rotation.order = 'YXZ';
    g.add(bird);
    const lot = seed * 7.3 + 1;
    g.userData.tick = (env, ph) => {
      // It looks about, turns, and pecks at the bronze.
      const t = env.t * 0.3 + ph;
      const k = Math.floor(t);
      const u = t - k;
      bird.rotation.y = lerp((dice(k + lot) - 0.5) * 2.6, (dice(k + 1 + lot) - 0.5) * 2.6, smooth((u - 0.8) / 0.2));
      bird.rotation.x = (hump(u, 0.25, 0.37) + hump(u, 0.42, 0.54)) * 0.6;
    };
    g.userData.tick({ t: 0, since: -1 }, 0);
  }
  return g;
}

// ---------------------------------------------------------------- the bandstand

/**
 * A park bandstand: eight slender iron columns on a stone drum, a tented zinc roof with a small
 * cap and a gilt finial, a railing between the columns, steps up the front. Three bandsmen play
 * inside: the tuba pumps, the trombone's slide goes in and out, the drummer beats the bass drum.
 */
export function bandstand() {
  const g = group();
  const R = 0.2;
  const TURN = Math.PI / 8;
  const FLOOR = 0.052;
  const H = 0.3;
  const eight = { r: [0, TURN, 0] };
  g.add(cyl(R + 0.03, R + 0.04, 0.02, 8, K.stoneShade, 0, 0.01, 0, eight));
  g.add(cyl(R + 0.008, R + 0.014, 0.028, 8, K.stone, 0, 0.034, 0, eight));
  g.add(cyl(R - 0.006, R - 0.006, 0.004, 8, K.wood, 0, 0.05, 0, { r: [0, TURN, 0], noCast: true }));
  g.add(box(0.12, 0.017, 0.05, K.stoneShade, 0, 0.0085, 0.24));
  g.add(box(0.12, 0.017, 0.03, K.stone, 0, 0.0255, 0.224));

  const RC = R - 0.014;
  const post = (i) => [Math.sin(TURN + (i * Math.PI) / 4) * RC, Math.cos(TURN + (i * Math.PI) / 4) * RC];
  for (let i = 0; i < 8; i++) {
    const [x, z] = post(i);
    g.add(cyl(0.006, 0.009, H, 4, K.white, x, FLOOR + H / 2, z));
    if (i === 7) continue; // the side with the steps stays open
    const [nx, nz] = post(i + 1);
    const a = [x, FLOOR + 0.062, z];
    const b = [nx, FLOOR + 0.062, nz];
    g.add(stick(K.chair, a, b, 0.008, FLAT));
    g.add(stick(K.chair, [x, FLOOR + 0.008, z], [nx, FLOOR + 0.058, nz], 0.004, FLAT));
    g.add(stick(K.chair, [x, FLOOR + 0.058, z], [nx, FLOOR + 0.008, nz], 0.004, FLAT));
  }

  // The roof: a fascia under the eaves, the tent, its cap, the finial.
  const EAVES = FLOOR + H;
  g.add(P(turned([[0.196, -0.026], [0.212, -0.026], [0.212, 0], [0.196, 0], [0.196, -0.026]], 8), K.white, 0, EAVES, 0, eight));
  g.add(P(turned([[0, 0], [0.226, 0], [0.23, 0.012], [0.14, 0.046], [0.07, 0.078], [0.036, 0.112], [0.03, 0.128], [0, 0.128]], 8), K.slate, 0, EAVES, 0, eight));
  g.add(P(turned([[0, 0], [0.064, 0], [0.066, 0.006], [0.022, 0.034], [0.007, 0.062], [0, 0.062]], 8), K.slateDark, 0, EAVES + 0.128, 0, eight));
  g.add(cyl(0.003, 0.004, 0.04, 4, K.gold, 0, EAVES + 0.206, 0, FLAT));
  g.add(ball(0.013, K.gold, 0, EAVES + 0.2, 0, FLAT));

  // The band, each facing out: red coats, blue caps, brass.
  const brass = K.gold;
  const seat = (x, z) => {
    const s = group(x, FLOOR, z);
    s.rotation.y = Math.atan2(x, z);
    g.add(s);
    return s;
  };
  const man = (x, z, head, extra) => g.add(...put([...peg(K.red, { head, hat: K.navy, round: false }), ...extra], x, FLOOR, z, Math.atan2(x, z)));

  // The tuba: coiled on his chest, its bell up past his ear.
  man(-0.07, 0.055, SKIN[0], [
    stick(K.red, [-0.022, 0.08, 0.008], [-0.012, 0.062, 0.04], 0.011),
    stick(K.red, [0.022, 0.08, 0.008], [0.03, 0.074, 0.04], 0.011),
  ]);
  const tuba = fuse('band|tuba', () => [
    P(G.tor(0.022, 0.008, 3, 7), brass, 0.008, 0.066, 0.046),
    stick(brass, [0.03, 0.074, 0.046], [0.062, 0.112, 0.03], 0.01),
    cyl(0.034, 0.01, 0.05, 7, brass, 0.064, 0.136, 0.028),
  ]);
  seat(-0.07, 0.055).add(tuba);

  // The trombone: its bell forward over his left shoulder, the slide in his right hand.
  man(0.07, 0.05, SKIN[2], [
    stick(K.red, [0.022, 0.08, 0.008], [0.016, 0.108, 0.04], 0.011),
    stick(K.red, [-0.022, 0.08, 0.008], [-0.01, 0.1, 0.05], 0.011),
    stick(brass, [0.014, 0.116, 0.024], [0.014, 0.116, 0.088], 0.006),
    cyl(0.018, 0.005, 0.03, 6, brass, 0.014, 0.116, 0.1, { r: [RIGHT, 0, 0] }),
  ]);
  const slide = fuse('band|slide', () => [
    stick(brass, [-0.004, 0.108, 0.03], [-0.004, 0.108, 0.086], 0.004),
    stick(brass, [-0.014, 0.108, 0.03], [-0.014, 0.108, 0.086], 0.004),
    box(0.014, 0.004, 0.004, brass, -0.009, 0.108, 0.086),
  ]);
  seat(0.07, 0.05).add(slide);

  // The bass drum, worn on the chest, and the hand that beats it.
  man(0, -0.085, SKIN[1], [
    cyl(0.04, 0.04, 0.03, 8, K.blue, 0, 0.07, 0.068, { r: [0, 0, RIGHT] }),
    cyl(0.035, 0.035, 0.034, 8, K.white, 0, 0.07, 0.068, { r: [0, 0, RIGHT] }),
    stick(K.red, [0.022, 0.08, 0.008], [0.05, 0.1, 0.062], 0.011),
    stick(K.red, [-0.022, 0.08, 0.008], [-0.03, 0.1, 0.06], 0.011),
  ]);
  const mallet = fuse('band|mallet', () => [
    stick(K.white, [0, 0, 0], [0, -0.03, 0], 0.004),
    ball(0.009, K.white, 0, -0.034, 0, null, 5, 3),
  ]);
  mallet.position.set(0.052, 0.104, 0.068);
  seat(0, -0.085).add(mallet);

  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    // A march at two beats a second: oom on the drum, pah on the tuba.
    const beat = t * 2;
    const u = beat - Math.floor(beat);
    mallet.rotation.z = -0.25 - 0.58 * Math.max(1 - smooth(u / 0.3), smooth((u - 0.86) / 0.14));
    tuba.position.y = Math.abs(Math.sin((beat + 0.5) * Math.PI)) * 0.007;
    slide.position.z = 0.014 + 0.014 * Math.sin(t * 2.6) + 0.006 * Math.sin(t * 6.1);
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- the green chairs

const BACK = Math.atan2(0.044, 0.058);

/** One garden chair facing +z: 'up' (upright), 'arm' (with arms), 'low' (the low one that lies back). */
function chairParts(kind, c = K.chair) {
  const leg = 0.005;
  if (kind === 'low') {
    return [
      box(0.046, 0.005, 0.046, c, 0, 0.027, 0.001, { r: [-0.22, 0, 0] }),
      ...[-1, 1].flatMap((s) => [
        stick(c, [s * 0.02, 0, 0.02], [s * 0.02, 0.052, 0.02], leg),
        stick(c, [s * 0.02, 0, -0.03], [s * 0.02, 0.024, -0.02], leg),
        stick(c, [s * 0.02, 0.02, -0.02], [s * 0.02, 0.078, -0.064], leg),
        box(0.005, 0.004, 0.052, c, s * 0.02, 0.052, -0.006, { r: [0.1, 0, 0] }),
      ]),
      ...[0.32, 0.62, 0.92].map((k) => box(0.046, 0.013, 0.004, c, 0, mm(0.02 + 0.058 * k), mm(-0.02 - 0.044 * k), { r: [-BACK, 0, 0] })),
    ];
  }
  const parts = [
    box(0.042, 0.005, 0.04, c, 0, 0.036, 0),
    ...[-1, 1].flatMap((s) => [
      stick(c, [s * 0.018, 0, 0.017], [s * 0.018, kind === 'arm' ? 0.058 : 0.036, 0.017], leg),
      stick(c, [s * 0.018, 0, -0.022], [s * 0.018, 0.088, -0.03], leg),
    ]),
    box(0.042, 0.012, 0.004, c, 0, 0.064, -0.028, { r: [-0.09, 0, 0] }),
    box(0.042, 0.012, 0.004, c, 0, 0.082, -0.0295, { r: [-0.09, 0, 0] }),
  ];
  if (kind === 'arm') for (const s of [-1, 1]) parts.push(box(0.005, 0.004, 0.044, c, s * 0.018, 0.058, -0.005));
  return parts;
}

/** Somebody lying back in the low chair (built about that chair's origin), feet up on a chair at z = 0.105. */
function loungerParts(shirt, head) {
  // The line of the chair's back, and the way off it: the body lies a little clear of the slats.
  const dy = Math.cos(BACK);
  const dz = -Math.sin(BACK);
  const off = 0.03;
  const hip = [0, 0.02 + dz * -off + dy * 0.004, -0.02 + dy * off + dz * 0.004];
  const neck = [0, hip[1] + dy * 0.066, hip[2] + dz * 0.066];
  const face = [0, neck[1] + dy * 0.028 + 0.004, neck[2] + dz * 0.028 + 0.004];
  return [
    limb(shirt, hip, neck, 0.024, 0.02, 6),
    ball(0.029, head, face[0], face[1], face[2], null, 7, 5),
    ...[-1, 1].flatMap((s) => [
      stick(K.navy, [s * 0.011, hip[1], hip[2] + 0.004], [s * 0.011, 0.0455, 0.102], 0.012),
      box(0.012, 0.018, 0.008, head, s * 0.011, 0.056, 0.106),
      stick(shirt, [s * 0.024, neck[1] - 0.008, neck[2] + 0.008], [s * 0.03, 0.06, -0.002], 0.01),
    ]),
    // the paper over the face, folded down its middle
    ...[-1, 1].map((s) => box(0.034, 0.002, 0.036, K.white, s * 0.0155, face[1] - dz * 0.031, face[2] + dy * 0.031,
      { r: [RIGHT - BACK, 0, s * -0.36], noCast: true })),
  ];
}

/**
 * The green iron chairs of a Paris garden, left as the last people sat in them: `n` of them in
 * twos and threes turned toward each other. One pair is a low chair that lies back and a chair
 * pulled up in front of it for the feet (in some seeds somebody is asleep there under a
 * newspaper); a book or a straw hat has been left on another.
 */
export function greenChairs({ n = 5, seed = 1 } = {}) {
  const g = group();
  const count = Math.max(2, Math.min(9, Math.round(n)));
  const Q = rng(seed * 31 + count);
  const sizes = [2];
  for (let left = count - 2; left > 0;) {
    const s = left <= 3 ? left : Q() < 0.5 ? 2 : 3;
    sizes.push(s);
    left -= s;
  }
  const m = sizes.length;
  let keepsake = 1 + Math.floor(Q() * (count - 2)); // which chair after the pair gets the book or the hat
  let index = 0;
  sizes.forEach((size, k) => {
    const cx = (k - (m - 1) / 2) * 0.21 + (Q() - 0.5) * 0.03;
    const cz = (Q() - 0.5) * 0.12;
    if (k === 0) {
      const ry = (Q() - 0.5) * 0.9;
      const set = [...chairParts('low'), ...put(chairParts('up'), 0, 0, 0.105, Math.PI + (Q() - 0.5) * 0.3)];
      if (Q() < 0.6) set.push(...loungerParts(pick(SHIRTS, Q()), pick(SKIN, Q())));
      else set.push(...put(hatParts(), 0.004, 0.0385, 0.105, Q() * 3));
      // The pair is built about the low chair; it is set down about its own middle.
      g.add(...put(put(set, 0, 0, -0.03), cx, 0, cz, ry));
      index += 2;
      return;
    }
    const reach = size === 1 ? 0 : size === 2 ? 0.05 : 0.064;
    const a0 = Q() * TAU;
    for (let i = 0; i < size; i++) {
      const a = a0 + (i * TAU) / size + (Q() - 0.5) * 0.4;
      const ry = a + Math.PI + (Q() - 0.5) * 0.7;
      const parts = chairParts(Q() < 0.35 ? 'arm' : 'up');
      if (index - 1 === keepsake || (size === 1 && keepsake >= 0)) {
        parts.push(...(Q() < 0.5 ? put(hatParts(), 0.003, 0.0385, 0.002, Q() * 3) : bookParts(pick([K.red, K.blue, K.yellow], Q()))));
        keepsake = -1;
      }
      g.add(...put(parts, cx + Math.sin(a) * reach, 0, cz + Math.cos(a) * reach, ry));
      index += 1;
    }
  });
  return g;
}

/** A straw hat with a ribbon, lying on its brim on the origin. */
function hatParts() {
  return [
    cyl(0.019, 0.019, 0.003, 8, K.straw, 0, 0.0015, 0),
    cyl(0.01, 0.012, 0.011, 6, K.straw, 0, 0.0085, 0),
    cyl(0.0125, 0.0128, 0.004, 6, K.red, 0, 0.005, 0, FLAT),
  ];
}

/** A book left face down on a chair's seat. */
function bookParts(cover) {
  return [
    box(0.02, 0.003, 0.026, cover, 0.003, 0.0445, 0.002, { r: [0, 0.5, 0.0] }),
    box(0.018, 0.004, 0.024, K.white, 0.003, 0.0405, 0.002, { r: [0, 0.5, 0], noCast: true }),
  ];
}

/** A clock that stands still: a prop poses itself with it once as it is built. */
const STILL = { t: 0, since: -1 };

// ---------------------------------------------------------------- the picnic

const BLANKETS = [[K.yellow, null], [K.teal, K.white], [K.pink, null], [K.blue, K.white], [K.white, K.orange], [K.violet, K.white]];

/**
 * A picnic on the grass: a blanket, plain or striped, a wicker basket with a loaf sticking out,
 * a bottle, two plates. `seed` deals the blanket and the company: a couple, with a sparrow that
 * hops up to steal from a plate, or a family whose child throws a ball up and catches it.
 */
export function picnic({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 17 + 3);
  const [cloth, stripe] = pick(BLANKETS, Q());
  const family = Q() < 0.5;
  const W = 0.28;
  const D = 0.2;
  const TOP = 0.004;
  g.add(box(W, TOP, D, cloth, 0, TOP / 2, 0, FLAT));
  if (stripe) for (let i = 0; i < 4; i++) g.add(box(0.024, 0.0046, D - 0.002, stripe, mm(-0.105 + i * 0.07), 0.0023, 0, FLAT));

  // The basket, its handle, a napkin and a loaf.
  const bx = -0.08;
  const bz = -0.04;
  g.add(P(frustum(0.05, 0.036, 0.062, 0.046, 0.034), K.wicker, bx, TOP, bz));
  g.add(box(0.066, 0.005, 0.05, K.woodMid, bx, TOP + 0.0365, bz));
  g.add(P(bar([[-0.03, 0.04, 0], [-0.02, 0.072, 0], [0.02, 0.072, 0], [0.03, 0.04, 0]], 0.003, { sides: 3, seg: 5 }), K.woodMid, bx, TOP, bz, FLAT));
  g.add(box(0.03, 0.006, 0.032, K.white, bx - 0.013, TOP + 0.042, bz, { r: [0, 0.3, 0.2], noCast: true }));
  g.add(stick('#e8b56a', [bx + 0.012, TOP + 0.03, bz], [bx + 0.03, TOP + 0.088, bz + 0.012], 0.011));
  // The bottle and the plates.
  g.add(cyl(0.009, 0.009, 0.034, 6, '#2f9b78', -0.005, TOP + 0.017, -0.07));
  g.add(cyl(0.0035, 0.007, 0.018, 5, '#2f9b78', -0.005, TOP + 0.043, -0.07));
  const plates = [[0, -0.022], [0.052, -0.055]];
  for (const [x, z] of plates) g.add(cyl(0.017, 0.013, 0.004, 7, K.white, x, TOP + 0.002, z, FLAT));
  g.add(P(G.cyl(0.011, 0.011, 0.009, 3), K.yellow, plates[0][0], TOP + 0.0085, plates[0][1], FLAT));
  g.add(P(G.ico(0.007, 0), K.red, plates[1][0] - 0.004, TOP + 0.01, plates[1][1], FLAT));
  g.add(P(G.ico(0.006, 0), '#8fd14f', plates[1][0] + 0.006, TOP + 0.009, plates[1][1] + 0.003, FLAT));

  // Two grown-ups facing each other across the food, one with a glass up.
  const shirtA = pick(SHIRTS, Q());
  const shirtB = pick(SHIRTS.filter((c) => c !== shirtA && c !== cloth), Q());
  g.add(...put([
    ...peg(shirtA, { head: pick(SKIN, Q()), hat: K.straw, pose: 'ground', legs: K.navy }),
    stick(shirtA, [0.022, 0.062, 0.006], [0.036, 0.086, 0.034], 0.011),
    cyl(0.006, 0.004, 0.012, 5, K.white, 0.038, 0.096, 0.036, FLAT),
    stick(shirtA, [-0.022, 0.062, 0.006], [-0.03, 0.03, 0.03], 0.011),
  ], -0.088, TOP, 0.048, RIGHT));
  g.add(...put([
    ...peg(shirtB, { head: pick(SKIN, Q()), pose: 'ground', legs: '#5b7fc4' }),
    stick(shirtB, [0.022, 0.062, 0.006], [0.02, 0.05, 0.04], 0.011),
    stick(shirtB, [-0.022, 0.062, 0.006], [-0.02, 0.05, 0.04], 0.011),
    box(0.03, 0.008, 0.012, '#e8b56a', 0, 0.052, 0.046),
  ], 0.092, TOP, 0.03, -RIGHT));

  if (family) {
    // The child, off the blanket, and the ball over its head.
    const shirt = pick(SHIRTS.filter((c) => c !== shirtA && c !== shirtB), Q());
    const kx = 0.03;
    const kz = 0.16;
    g.add(...put([
      ...peg(shirt, { head: pick(SKIN, Q()), round: false }),
      ...[-1, 1].map((s) => stick(shirt, [s * 0.022, 0.082, 0], [s * 0.031, 0.166, 0], 0.011)),
    ], kx, 0, kz, 0, 0.72));
    const toy = live(ball(0.02, shirt === K.red ? K.yellow : K.red, kx, 0.134, kz, null, 7, 5));
    g.add(toy);
    g.userData.tick = (env, ph) => {
      // Up, down into the hands, a moment held, up again.
      const u = clamp01((((env.t * 0.62 + ph) % 1) - 0.14) / 0.86);
      toy.position.y = 0.134 + 0.2 * 4 * u * (1 - u);
      toy.rotation.x = env.t * 3;
    };
  } else {
    g.add(ball(0.02, K.red, 0.115, 0.02, 0.135, null, 7, 5));
    const bird = perched('sparrow', [[0, 0, 0]], '#a8734c', '#855638');
    bird.scale.setScalar(0.62);
    bird.rotation.order = 'YXZ';
    g.add(bird);
    const home = [0.126, -0.086];
    const dish = [plates[1][0] + 0.03, plates[1][1] - 0.012];
    const face = Math.atan2(dish[0] - home[0], dish[1] - home[1]);
    g.userData.tick = (env, ph) => {
      // Three hops up to the plate, a few pecks, three hops back, a look round.
      const c = (env.t + ph * 2) % 8;
      const there = smooth(c / 1.5) - smooth((c - 4.4) / 1.5);
      const hops = c < 1.5 ? c / 0.5 : c > 4.4 && c < 5.9 ? (c - 4.4) / 0.5 : 0;
      bird.position.set(lerp(home[0], dish[0], there), TOP + Math.abs(Math.sin(hops * Math.PI)) * 0.014, lerp(home[1], dish[1], there));
      bird.rotation.y = c < 4.2 ? face : c < 4.4 ? face + smooth((c - 4.2) / 0.2) * Math.PI : c < 6.3 ? face + Math.PI : face + Math.PI * (1 + smooth((c - 6.3) / 0.3));
      bird.rotation.x = c > 1.7 && c < 4 ? Math.max(0, Math.sin((c - 1.7) * 7)) * 0.7 : 0;
    };
  }
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the playground

/**
 * A corner for children: a slide that one child climbs, comes down and runs round to climb
 * again, a pair of swings with a child going high on one, and a sandpit with a bucket, a spade,
 * a castle and somebody small at work in it. `seed` deals who wears what.
 */
export function playground({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 23 + 9);
  const kit = [K.pink, K.teal, K.violet, K.orange, K.white].map((c) => [Q(), c]).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
  const KID = 0.68;

  // The slide: a ladder up the back, a platform between four posts, the chute down the front.
  const SX = -0.17;
  const TOP = 0.115;
  g.add(box(0.058, 0.006, 0.048, K.yellow, SX, TOP - 0.003, -0.075));
  for (const s of [-1, 1]) {
    for (const z of [-0.053, -0.097]) g.add(stick(K.blue, [SX + s * 0.027, 0, z], [SX + s * 0.027, TOP + 0.042, z], 0.006));
    g.add(box(0.005, 0.005, 0.05, K.blue, SX + s * 0.027, TOP + 0.042, -0.075, FLAT));
    g.add(stick(K.blue, [SX + s * 0.017, 0, -0.142], [SX + s * 0.017, TOP - 0.004, -0.1], 0.005));
    g.add(stick(K.red, [SX + s * 0.025, TOP + 0.005, -0.05], [SX + s * 0.025, 0.021, 0.092], 0.007));
  }
  for (let i = 1; i <= 3; i++) g.add(box(0.034, 0.004, 0.006, K.yellow, SX, mm((TOP * i) / 4), mm(-0.142 + (0.042 * i) / 4), FLAT));
  const SLOPE = Math.atan2(TOP - 0.014, 0.142);
  g.add(box(0.046, 0.004, 0.176, K.yellow, SX, (TOP + 0.014) / 2 - 0.002, 0.02, { r: [SLOPE, 0, 0] }));
  g.add(box(0.046, 0.004, 0.03, K.yellow, SX, 0.012, 0.105));
  g.add(box(0.05, 0.01, 0.006, K.blue, SX, 0.005, 0.112));
  const slider = fuse(`play|slider|${kit[0]}`, () => put(peg(kit[0], { head: SKIN[1], round: false }), 0, 0, 0, 0, KID));
  slider.rotation.order = 'YXZ';
  g.add(slider);

  // The swings: two A-frames, a beam, two seats on their ropes.
  const WX = 0.085;
  const BEAM = 0.185;
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) g.add(stick(K.red, [WX + e * 0.056, 0, s * 0.1], [WX, BEAM, s * 0.1], 0.007));
  }
  g.add(stick(K.red, [WX, BEAM, -0.106], [WX, BEAM, 0.106], 0.009));
  const hang = (key, z, rider) => {
    const s = fuse(key, () => [
      ...[-1, 1].map((e) => stick(K.navy, [0, 0, e * 0.027], [0, -0.13, e * 0.027], 0.003)),
      box(0.018, 0.004, 0.062, K.navy, 0, -0.13, 0),
      ...rider(),
    ]);
    s.position.set(WX, BEAM, z);
    g.add(s);
    return s;
  };
  const high = hang(`play|swing|${kit[1]}`, 0.046, () => put(peg(kit[1], { head: SKIN[0], pose: 'sit', drop: 0.026, round: false }), 0, -0.128, 0, RIGHT, KID));
  const idle = hang('play|swing', -0.046, () => []);

  // The sandpit, and who is in it.
  const PX = -0.068;
  const PZ = 0.092;
  g.add(box(0.094, 0.007, 0.1, K.sand, PX, 0.0035, PZ, FLAT));
  for (const s of [-1, 1]) {
    g.add(box(0.11, 0.013, 0.008, K.woodMid, PX, 0.0065, PZ + s * 0.054));
    g.add(box(0.008, 0.013, 0.1, K.woodMid, PX + s * 0.051, 0.0065, PZ));
  }
  g.add(cyl(0.011, 0.008, 0.016, 6, K.red, PX + 0.026, 0.015, PZ + 0.03));
  g.add(cyl(0.01, 0.012, 0.014, 6, '#e9c46a', PX + 0.024, 0.014, PZ - 0.022));
  g.add(P(G.cone(0.009, 0.012, 5), '#e9c46a', PX + 0.024, 0.027, PZ - 0.022));
  g.add(cyl(0.007, 0.009, 0.01, 5, '#e9c46a', PX + 0.004, 0.012, PZ - 0.03));
  g.add(stick(K.blue, [PX - 0.004, 0.009, PZ + 0.03], [PX + 0.008, 0.03, PZ + 0.036], 0.004, FLAT));
  g.add(box(0.012, 0.003, 0.012, K.blue, PX - 0.006, 0.0085, PZ + 0.028, { r: [0, 0.3, 0], noCast: true }));
  g.add(...put([
    ...peg(kit[2], { head: SKIN[2], hat: K.yellow, pose: 'ground', round: false }),
    stick(kit[2], [0.022, 0.06, 0.006], [0.03, 0.03, 0.04], 0.011),
  ], PX - 0.024, 0.007, PZ + 0.004, RIGHT, KID));

  // The round the slide's child makes: up the ladder, over the platform, down, and back.
  const LAP = [[SX, 0.15], [SX - 0.065, 0.13], [SX - 0.065, -0.15], [SX, -0.172]];
  const lapLength = LAP.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - LAP[i][0], p[1] - LAP[i][1]), 0);
  const where = { x: 0, z: 0 };
  const onLap = (d) => {
    let left = d;
    for (let i = 0; i < LAP.length - 1; i++) {
      const len = Math.hypot(LAP[i + 1][0] - LAP[i][0], LAP[i + 1][1] - LAP[i][1]);
      if (left <= len || i === LAP.length - 2) {
        const k = Math.min(1, left / len);
        where.x = lerp(LAP[i][0], LAP[i + 1][0], k);
        where.z = lerp(LAP[i][1], LAP[i + 1][1], k);
        return;
      }
      left -= len;
    }
  };
  // How high its seat is at z on the chute and the run-out, leaning `lean` with the slope: on the
  // surface, and never with its lower edge in the flat at the bottom.
  const seated = (z, lean) => Math.max(
    z < 0.088 ? TOP + 0.002 - clamp01((z + 0.052) / 0.14) * (TOP - 0.014) : 0.016,
    z > 0.07 ? 0.015 + 0.0204 * Math.sin(lean) : 0,
  );
  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    high.rotation.z = Math.sin(t * 2.5) * 0.62;
    idle.rotation.z = Math.sin(t * 2.5 * 1.06 + 1) * 0.1;
    const c = (t * 0.8) % 8;
    let x = SX;
    let y = 0;
    let z = 0;
    let lean = 0;
    if (c < 1.6) {
      // up the ladder, a rung at a time
      const k = c / 1.6;
      y = (TOP + 0.002) * k + Math.abs(Math.sin(k * Math.PI * 4)) * 0.006;
      z = lerp(-0.172, -0.124, k);
      lean = 0.25;
    } else if (c < 2.3) {
      const k = smooth((c - 1.6) / 0.7);
      y = TOP + 0.002 + Math.sin(k * Math.PI) * 0.012;
      z = lerp(-0.124, -0.07, k);
      lean = 0.25 * (1 - k);
    } else if (c < 3.4) {
      // down the chute, faster and faster, sitting square on it
      const k = ((c - 2.3) / 1.1) ** 2;
      z = lerp(-0.07, 0.086, k);
      lean = SLOPE * smooth((z + 0.07) / 0.03);
      y = seated(z, lean);
    } else if (c < 3.8) {
      const k = smooth((c - 3.4) / 0.4);
      z = lerp(0.086, 0.106, k);
      lean = SLOPE * (1 - k);
      y = seated(z, lean);
    } else if (c < 4.2) {
      const k = (c - 3.8) / 0.4;
      z = lerp(0.106, 0.15, k);
      y = lerp(0.016, 0, k) + Math.sin(k * Math.PI) * 0.03;
    } else {
      const d = ((c - 4.2) / 3.8) * lapLength;
      onLap(d);
      x = where.x;
      z = where.z;
      y = Math.abs(Math.sin(d * 38)) * 0.012;
      lean = 0.12;
    }
    slider.position.set(x, y, z);
    slider.rotation.set(lean, c >= 4.2 && c < 7.7 ? Math.PI : 0, 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the puppet theatre

/**
 * A puppet booth in red and white stripes with a curved top. In its opening a fellow in yellow
 * lays about him with a stick and a crocodile snaps at him; three children sit on the grass in
 * front, and the one in the middle cannot sit still.
 */
export function puppetTheatre() {
  const g = group();
  const W = 0.17;
  const HT = 0.285;
  const DP = 0.1;
  const BZ = -0.09;
  const FRONT = BZ + DP / 2;
  const SILL = 0.125;
  const OPEN_W = 0.118;
  const OPEN_H = 0.1;
  const red = K.red;
  const white = K.white;
  g.add(P(pierced(W, HT, 0.012, [[0, SILL, OPEN_W, OPEN_H, 0]], [[0.06, HT + 0.026], [0, HT + 0.04], [-0.06, HT + 0.026]]), white, 0, 0, FRONT - 0.012));
  for (const s of [-1, 1]) g.add(box(0.006, HT, DP - 0.012, white, s * (W / 2 - 0.003), HT / 2, BZ - 0.006));
  g.add(box(W, HT, 0.006, white, 0, HT / 2, BZ - DP / 2 + 0.003));
  g.add(box(W - 0.012, 0.006, DP - 0.018, white, 0, HT - 0.003, BZ - 0.003));
  g.add(box(W - 0.014, 0.2, 0.003, K.navy, 0, 0.135, BZ - DP / 2 + 0.0075, FLAT));
  // Its stripes, the playboard, the curtains and the pelmet.
  for (const x of [-0.068, -0.034, 0, 0.034, 0.068]) g.add(box(0.017, SILL - 0.006, 0.002, red, x, (SILL - 0.006) / 2, FRONT + 0.001, FLAT));
  for (const s of [-1, 1]) {
    for (const dz of [-0.034, 0, 0.034]) g.add(box(0.002, HT - 0.01, 0.017, red, s * (W / 2 + 0.001), (HT - 0.01) / 2, BZ + dz, FLAT));
    g.add(box(0.014, OPEN_H, 0.006, red, s * (OPEN_W / 2 - 0.005), SILL + OPEN_H / 2, FRONT - 0.006, FLAT));
  }
  g.add(box(OPEN_W + 0.026, 0.006, 0.022, K.woodMid, 0, SILL - 0.003, FRONT + 0.005));
  g.add(box(OPEN_W + 0.02, 0.014, 0.004, red, 0, SILL + OPEN_H + 0.003, FRONT + 0.002, FLAT));
  for (const x of [-0.04, 0, 0.04]) g.add(P(G.cone(0.012, 0.016, 3), K.yellow, x, SILL + OPEN_H - 0.01, FRONT + 0.002, { r: [Math.PI, 0, 0], s: [1, 1, 0.3], noCast: true }));
  g.add(box(0.096, 0.016, 0.002, red, 0, HT + 0.006, FRONT + 0.001, FLAT));
  g.add(ball(0.012, K.gold, 0, HT + 0.048, FRONT - 0.006, null, 5, 3));

  // The puppets, on hands that come up from below the playboard.
  const hero = fuse('puppet|hero', () => [
    cyl(0.009, 0.013, 0.06, 6, K.yellow, 0, -0.03, 0),
    ball(0.015, SKIN[0], 0, 0.012, 0),
    P(G.cone(0.013, 0.024, 5), K.yellow, 0, 0.036, 0),
    stick(K.yellow, [0.008, -0.008, 0], [0.026, 0.002, -0.004], 0.007),
    stick(SKIN[1], [0.026, -0.008, -0.004], [0.031, 0.044, -0.004], 0.006),
  ]);
  hero.position.set(-0.03, SILL + 0.032, FRONT - 0.05);
  const croc = fuse('puppet|croc', () => [
    cyl(0.009, 0.011, 0.06, 6, '#3fae4a', 0, -0.03, 0),
    box(0.02, 0.018, 0.018, '#3fae4a', 0, 0.008, 0),
    box(0.032, 0.007, 0.016, '#3fae4a', -0.023, 0.014, 0, { r: [0, 0, -0.28] }),
    box(0.032, 0.006, 0.016, '#3fae4a', -0.023, -0.001, 0, { r: [0, 0, 0.2] }),
    box(0.024, 0.004, 0.012, K.white, -0.022, 0.0095, 0, { r: [0, 0, -0.28], noCast: true }),
    box(0.024, 0.004, 0.012, K.white, -0.022, 0.003, 0, { r: [0, 0, 0.2], noCast: true }),
    ...[-1, 1].map((s) => ball(0.005, K.white, 0.002, 0.02, s * 0.006, FLAT, 5, 3)),
  ]);
  croc.position.set(0.034, SILL + 0.03, FRONT - 0.026);
  g.add(hero, croc);

  // The audience.
  const seats = [[-0.072, 0.075, K.blue, SKIN[2]], [0, 0.095, K.teal, SKIN[0]], [0.07, 0.07, K.pink, SKIN[1]]];
  let keen = null;
  seats.forEach(([x, z, shirt, head], i) => {
    const make = () => put([
      ...peg(shirt, { head, pose: 'ground', round: false, hat: i === 2 ? K.yellow : null }),
      ...(i === 0 ? [stick(shirt, [0.022, 0.06, 0.006], [0.036, 0.1, 0.03], 0.011)] : []),
    ], 0, 0, 0, Math.PI + (i - 1) * -0.35, 0.72);
    if (i === 1) {
      keen = fuse('puppet|keen', make);
      keen.position.set(x, 0, z);
      g.add(keen);
    } else {
      g.add(...put(make(), x, 0, z));
    }
  });

  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    const blow = hump((t * 0.8) % 1, 0.05, 0.45);
    hero.position.y = SILL + 0.032 + Math.sin(t * 5.2) * 0.007;
    hero.rotation.z = -0.1 - 0.5 * blow;
    croc.position.x = 0.034 - 0.012 * hump((t * 0.8 + 0.4) % 1, 0, 0.5);
    croc.position.y = SILL + 0.03 + Math.sin(t * 4.1 + 1) * 0.006;
    croc.rotation.z = Math.sin(t * 9) * 0.1;
    keen.position.y = Math.abs(Math.sin(t * 7)) * 0.014 * hump(t % 4.5, 0, 1.8);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the beehives

const HIVE = ['#ffd24d', '#8fc7f0', '#fffaf0', '#ff9fb0', '#9fe0a8', '#c7a6ff'];
const ROOFS = ['#cf7d5d', K.slate, '#cf7d5d', '#3f8f7a'];

/**
 * `n` painted wooden hives in a row, each on its legs under its own little roof, no two the same
 * height or colours. The last one stands open: its upper box and its roof are on the grass, and
 * a beekeeper in white with a veiled hat lifts a frame of comb out of it to look at. Bees go
 * round over the row.
 */
export function beehives({ n = 3 } = {}) {
  const g = group();
  const count = Math.max(1, Math.min(6, Math.round(n)));
  const pitch = 0.105;
  const x0 = -(count / 2) * pitch;
  const LEGS = 0.026;
  const hiveTop = [];
  for (let i = 0; i < count; i++) {
    const x = mm(x0 + i * pitch);
    const open = i === count - 1;
    const boxes = open ? 1 : 2 + ((i * 5 + count) % 3 === 1 ? 1 : 0);
    for (const s of [-1, 1]) g.add(box(0.008, LEGS, 0.054, K.woodDark, x + s * 0.024, LEGS / 2, 0));
    g.add(box(0.066, 0.005, 0.074, K.woodMid, x, LEGS + 0.0025, 0.005));
    let y = LEGS + 0.005;
    for (let k = 0; k < boxes; k++) {
      const h = k === 0 ? 0.036 : 0.028;
      g.add(box(0.06, h, 0.06, HIVE[(i * 2 + k * 3) % HIVE.length], x, mm(y + h / 2), 0));
      y = mm(y + h);
    }
    g.add(box(0.028, 0.006, 0.002, K.dark, x, LEGS + 0.01, 0.031, FLAT));
    if (open) {
      // The frames show in the open top; the box and the roof taken off it lie beside it.
      g.add(box(0.052, 0.003, 0.052, K.woodDark, x, y + 0.0005, 0, FLAT));
      for (const dz of [-0.016, 0, 0.016]) g.add(box(0.05, 0.004, 0.006, K.wood, x, y + 0.002, dz, FLAT));
      g.add(box(0.06, 0.028, 0.06, HIVE[(i * 2 + 3) % HIVE.length], x - 0.04, 0.014, 0.1, { r: [0, 0.35, 0] }));
      g.add(P(ridgeRoof(0.08, 0.078, 0.022), ROOFS[i % ROOFS.length], x - 0.04, 0.028, 0.1, { r: [0, 0.2, 0] }));
    } else {
      g.add(box(0.07, 0.004, 0.068, K.white, x, y + 0.002, 0));
      g.add(P(ridgeRoof(0.082, 0.08, 0.024), ROOFS[i % ROOFS.length], x, y + 0.004, 0));
      y += 0.028;
    }
    hiveTop.push(y);
  }
  const ox = mm(x0 + (count - 1) * pitch);
  const oy = hiveTop[count - 1];

  // The beekeeper, facing the open hive from its far side.
  const kx = ox + 0.078;
  const pale = '#f1f0dc';
  g.add(...put([
    cyl(0.02, 0.03, 0.092, 6, K.white, 0, 0.046, 0),
    cyl(0.03, 0.034, 0.058, 7, pale, 0, 0.121, 0),
    box(0.036, 0.03, 0.004, '#75805e', 0, 0.123, 0.0305, FLAT),
    cyl(0.045, 0.045, 0.005, 8, K.straw, 0, 0.152, 0),
    cyl(0.022, 0.027, 0.018, 6, K.straw, 0, 0.163, 0),
  ], kx, 0, 0.004, -RIGHT));
  const arms = fuse('bees|frame', () => [
    ...[-1, 1].map((s) => stick(K.white, [s * 0.022, 0, 0], [s * 0.027, 0.002, 0.058], 0.011)),
    box(0.058, 0.005, 0.006, '#ffb52e', 0, -0.001, 0.062),
    box(0.05, 0.03, 0.005, '#ffb52e', 0, -0.018, 0.062),
  ]);
  const reach = group(kx, 0.082, 0.004, arms);
  reach.rotation.y = -RIGHT;
  g.add(reach);
  // The smoker, set down by his feet.
  g.add(cyl(0.01, 0.011, 0.024, 6, '#9aa7c2', kx + 0.01, 0.012, 0.06));
  g.add(P(G.cone(0.01, 0.014, 6), '#9aa7c2', kx + 0.01, 0.031, 0.06));
  g.add(box(0.008, 0.02, 0.016, K.woodDark, kx + 0.024, 0.012, 0.06));

  // Bees: one lot wide over the row, one close over the open hive.
  const swarm = (key, tint, m, r0, r1, rise) => ghost(fuse(key, () => Array.from({ length: m }, (_, i) => {
    const a = (i / m) * TAU + dice(i * 3.1 + m) * 0.9;
    const r = lerp(r0, r1, dice(i * 5.3 + 2));
    return box(0.005, 0.0045, 0.005, tint, mm(Math.cos(a) * r), mm(dice(i * 7.7 + 1) * rise), mm(Math.sin(a) * r), FLAT);
  })));
  const over = Math.max(...hiveTop.slice(0, -1), oy + 0.07);
  const reachOut = mm(Math.min(0.1, 0.03 + count * 0.022));
  const wide = swarm(`bees|wide|${reachOut}`, '#ffb52e', 7, 0.03, reachOut, 0.05);
  wide.position.set(mm(x0 + ((count - 2) / 2) * pitch), over + 0.022, 0);
  const close = swarm('bees|close', K.dark, 5, 0.008, 0.026, 0.045);
  close.position.set(ox, Math.max(oy + 0.075, 0.136), 0);
  g.add(wide, close);

  g.userData.tick = (env, ph) => {
    const t = env.t + ph;
    arms.rotation.x = -0.55 + 0.2 * Math.sin(t * 0.9);
    wide.rotation.y = t * 1.5;
    wide.position.y = over + 0.022 + Math.sin(t * 2.3) * 0.006;
    close.rotation.y = -t * 2.6;
    close.rotation.x = Math.sin(t * 1.1) * 0.12;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- ways to go along

/** A closed way through [x, z] corners: `at(d, out)` is the point d along it (d wraps round). */
function loopWay(points) {
  const n = points.length;
  const lens = points.map((p, i) => Math.hypot(points[(i + 1) % n][0] - p[0], points[(i + 1) % n][1] - p[1]));
  const total = lens.reduce((a, b) => a + b, 0);
  const at = (d, out) => {
    let left = ((d % total) + total) % total;
    for (let i = 0; i < n; i++) {
      if (left <= lens[i] || i === n - 1) {
        const a = points[i];
        const b = points[(i + 1) % n];
        const k = lens[i] ? Math.min(1, left / lens[i]) : 0;
        out.x = lerp(a[0], b[0], k);
        out.z = lerp(a[1], b[1], k);
        return out;
      }
      left -= lens[i];
    }
    return out;
  };
  return { total, at, points };
}

/** There and back between a and b: two lanes `r` either side of the line, joined by half circles. */
function stadium(a, b, r) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  const n = [-u[1], u[0]];
  const pts = [[a[0] - n[0] * r, a[1] - n[1] * r]];
  for (let k = 0; k <= 8; k++) {
    const f = (k / 8) * Math.PI;
    pts.push([b[0] + r * (-n[0] * Math.cos(f) + u[0] * Math.sin(f)), b[1] + r * (-n[1] * Math.cos(f) + u[1] * Math.sin(f))]);
  }
  for (let k = 0; k < 8; k++) {
    const f = (k / 8) * Math.PI;
    pts.push([a[0] + r * (n[0] * Math.cos(f) - u[0] * Math.sin(f)), a[1] + r * (n[1] * Math.cos(f) - u[1] * Math.sin(f))]);
  }
  return loopWay(pts);
}

const wayA = { x: 0, z: 0 };
const wayB = { x: 0, z: 0 };

/**
 * Where something whose nose is toward +X is when it is `d` along a way and `side` to the inside
 * of it: sets out.x, out.z and out.heading (its rotation.y). The heading is taken across a short
 * stretch, so corners are turned and not snapped round.
 */
function ride(way, d, side, out) {
  way.at(d - 0.02, wayA);
  way.at(d + 0.02, wayB);
  const hx = wayB.x - wayA.x;
  const hz = wayB.z - wayA.z;
  const len = Math.hypot(hx, hz) || 1;
  way.at(d, out);
  out.x += (-hz / len) * side;
  out.z += (hx / len) * side;
  out.heading = Math.atan2(-hz, hx);
  return out;
}

/** Marks the ground a way covers, so that every tile under it gets its copy of the prop. */
function spanWay(g, way, pad, h) {
  const xs = way.points.map((p) => p[0]);
  const zs = way.points.map((p) => p[1]);
  return span(g, [[Math.min(...xs) - pad, h, Math.min(...zs) - pad], [Math.max(...xs) + pad, h, Math.max(...zs) + pad]]);
}

/** A thin bar one unit long, to be stretched between two points every tick: a lead, a string, an arm. */
function cord(tint, w = 0.004) {
  const m = live(P(G.box(1, w, w), tint, 0, 0, 0, FLAT));
  m.rotation.order = 'YZX';
  return m;
}

function stretch(m, ax, ay, az, bx, by, bz) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const flat = Math.hypot(dx, dz);
  m.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  m.scale.x = Math.max(0.001, Math.hypot(flat, dy));
  m.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, flat));
}

const spot = { x: 0, z: 0, heading: 0 };
const spot2 = { x: 0, z: 0, heading: 0 };

// ---------------------------------------------------------------- swans

/** A swan afloat, bill toward +X, about 0.13 long; `down` has its neck bent to the water. */
function swanParts(down) {
  const w = K.white;
  const parts = [
    P(G.sph(1, 7, 4), w, 0, 0.02, 0, { s: [0.05, 0.03, 0.034] }),
    P(G.cone(0.016, 0.04, 4), w, -0.05, 0.036, 0, { r: [0, 0, 1] }),
    ...[-1, 1].map((s) => P(G.sph(1, 5, 3), w, -0.01, 0.04, s * 0.02, { s: [0.04, 0.022, 0.013], r: [s * 0.3, 0, 0.14] })),
  ];
  if (down) {
    parts.push(P(bar([[0.034, 0.03, 0], [0.06, 0.054, 0], [0.082, 0.038, 0], [0.088, 0.004, 0]], 0.0075, { sides: 4, seg: 5 }), w));
    parts.push(ball(0.012, w, 0.089, 0, 0, null, 5, 3));
  } else {
    parts.push(P(bar([[0.034, 0.03, 0], [0.058, 0.056, 0], [0.046, 0.088, 0], [0.058, 0.11, 0]], 0.0075, { sides: 4, seg: 5 }), w));
    parts.push(P(G.sph(1, 5, 3), w, 0.066, 0.114, 0, { s: [0.016, 0.012, 0.012] }));
    parts.push(box(0.02, 0.007, 0.009, K.orange, 0.086, 0.108, 0, { r: [0, 0, -0.25], noCast: true }));
  }
  return parts;
}

function cygnetParts() {
  const c = '#cfc7b6';
  return [
    P(G.sph(1, 5, 3), c, 0, 0.009, 0, { s: [0.024, 0.016, 0.017] }),
    ball(0.01, c, 0.02, 0.028, 0, null, 5, 3),
    box(0.009, 0.004, 0.006, '#8d8474', 0.032, 0.026, 0, FLAT),
  ];
}

/**
 * `n` swans on the water with two or three grey cygnets after them, one swan with its neck down
 * to feed. They keep to a slow round about the prop's middle, about 0.4 across. `seed` deals who
 * swims where. Floats: its origin lies on the water.
 */
export function swans({ n = 3, seed = 1 } = {}) {
  const g = group();
  const count = Math.max(1, Math.min(5, Math.round(n)));
  const R = 0.15;
  const flock = ghost(fuse(`swans|${count}|${seed}`, () => {
    const Q = rng(seed * 41 + count);
    const parts = [];
    const feeder = count === 1 ? -1 : 1 + Math.floor(Q() * (count - 1));
    let a = 0.5;
    for (let i = 0; i < count; i++) {
      const r = R + (Q() - 0.5) * 0.045;
      parts.push(...put(swanParts(i === feeder), Math.sin(a) * r, 0, Math.cos(a) * r, a + (i === feeder ? -0.5 : (Q() - 0.5) * 0.3)));
      a -= (0.15 + Q() * 0.05) / R;
    }
    a += 0.05 / R;
    const young = 2 + Math.floor(Q() * 2);
    for (let i = 0; i < young; i++) {
      const r = R + (i % 2 ? 0.014 : -0.012);
      parts.push(...put(cygnetParts(), Math.sin(a) * r, 0, Math.cos(a) * r, a + (Q() - 0.5) * 0.4));
      a -= 0.056 / R;
    }
    return parts;
  }));
  g.add(flock);
  span(g, [[-R - 0.1, 0.12, -R - 0.1], [R + 0.1, 0.12, R + 0.1]]);
  g.userData.tick = (env, ph) => {
    const t = env.t;
    flock.rotation.y = t * 0.15 + ph;
    flock.position.set(Math.sin(t * 0.21 + ph) * 0.02, Math.sin(t * 1.7 + ph) * 0.0025, Math.cos(t * 0.17 + ph) * 0.02);
  };
  g.userData.tick(STILL, 0);
  return g;
}
swans.level = 'water';

// ---------------------------------------------------------------- ducks in a line

/** A duck, bill toward +X: afloat, or up on its feet. */
function duckBits(body, bill, k, afoot) {
  const lift = afoot ? 0.012 * k : 0;
  const parts = [
    P(G.sph(1, 7, 5), body, 0, 0.02 * k + lift, 0, { s: [0.042 * k, 0.026 * k, 0.03 * k] }),
    P(G.sph(1, 6, 4), body, 0.03 * k, 0.052 * k + lift, 0, { s: 0.019 * k }),
    box(0.02, 0.008, 0.016, bill, 0.052 * k, 0.049 * k + lift, 0, { s: k, noCast: true }),
    box(0.02, 0.014, 0.02, body, -0.044 * k, 0.034 * k + lift, 0, { r: [0, 0, 0.6], s: k }),
  ];
  if (afoot) for (const s of [-1, 1]) parts.push(box(0.018, 0.004, 0.012, bill, 0.006 * k, 0.002, s * 0.013 * k, { s: [k, 1, k], noCast: true }));
  return parts;
}

function duckTrain(n, path, afloat) {
  const g = group();
  const count = Math.max(1, Math.min(6, Math.round(n)));
  const way = stadium(path ? path[0] : [-0.2, 0], path ? path[1] : [0.2, 0], 0.075);
  const birds = [];
  for (let i = 0; i <= count; i++) {
    const mother = i === 0;
    const f = fuse(`duck|${afloat ? 'afloat' : 'afoot'}|${mother ? 'mother' : 'young'}`,
      () => (mother ? duckBits(K.white, K.orange, 1.15, !afloat) : duckBits('#ffdf5e', '#ffdf5e', 0.62, !afloat)));
    f.rotation.order = 'YXZ';
    g.add(afloat ? ghost(f) : f);
    birds.push({ f, lag: mother ? 0 : 0.1 + (i - 1) * 0.062, step: mother ? 75 : 125, last: i === count && i > 1 });
  }
  spanWay(g, way, 0.08, 0.1);
  g.userData.tick = (env, ph) => {
    const d = env.t * 0.045 + (ph / TAU) * way.total;
    birds.forEach(({ f, lag, step, last }, i) => {
      // The last one dawdles and then has to hurry.
      const di = d - lag - (last ? 0.012 * (1 + Math.sin(env.t * 0.8 + ph)) : 0);
      ride(way, di, 0, spot);
      if (afloat) {
        f.position.set(spot.x, Math.sin(env.t * 3 + i * 1.3) * 0.002, spot.z);
        f.rotation.set(0, spot.heading + Math.sin(di * 60) * 0.08, 0);
      } else {
        // A waddle: over onto one foot and then the other, once for every step it takes.
        f.position.set(spot.x, Math.abs(Math.sin(di * step)) * 0.004, spot.z);
        f.rotation.set(Math.sin(di * step) * 0.2, spot.heading, 0);
      }
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A white duck leading `n` yellow ducklings across the grass and back, waddling in step with the
 * ground they cover. `path` is [[x, z], [x, z]], the line they walk there and back along (default
 * 0.4 along X). With `water: true` they swim instead (for a tile of water; in a scene use ducksAfloat).
 */
export function ducksLine({ n = 3, water = false, path = null } = {}) {
  return duckTrain(n, path, !!water);
}

/** The same family on the water: a duck and `n` ducklings paddling there and back along `path`. Floats. */
export function ducksAfloat({ n = 3, path = null } = {}) {
  return duckTrain(n, path, true);
}
ducksAfloat.level = 'water';

// ---------------------------------------------------------------- the peacock

/**
 * A peacock, taller than life. Its train lies folded on the grass behind it; every so often,
 * and when its face is finished, it lifts the train into a fan of eyes and shivers it.
 */
export function peacock() {
  const g = group();
  const blue = '#2563d9';
  const green = '#1fa86a';
  const k = 0.8;
  const still = [];
  for (const s of [-1, 1]) {
    still.push(stick('#c9a56a', [s * 0.009, 0, 0.002], [s * 0.009, 0.03, 0], 0.004, FLAT));
    still.push(box(0.008, 0.003, 0.016, '#c9a56a', s * 0.009, 0.0015, 0.008, FLAT));
  }
  still.push(P(G.sph(1, 7, 5), blue, 0, 0.048, 0, { s: [0.022, 0.024, 0.036] }));
  for (const s of [-1, 1]) still.push(P(G.sph(1, 5, 3), K.teal, s * 0.018, 0.05, -0.004, { s: [0.008, 0.016, 0.026] }));
  still.push(limb(blue, [0, 0.058, 0.022], [0, 0.108, 0.032], 0.01, 0.006));
  still.push(ball(0.011, blue, 0, 0.114, 0.035));
  still.push(P(G.cone(0.005, 0.014, 4), '#f6e3a8', 0, 0.112, 0.05, { r: [RIGHT, 0, 0], noCast: true }));
  for (const dx of [-0.009, 0, 0.009]) {
    still.push(stick(blue, [dx * 0.3, 0.123, 0.033], [dx, 0.146, 0.03], 0.002, FLAT));
    still.push(box(0.006, 0.006, 0.006, K.teal, dx, 0.148, 0.03, FLAT));
  }

  still.push(box(0.022, 0.012, 0.03, green, 0, 0.052, -0.036, { r: [-0.4, 0, 0] }));
  g.add(...put(still, 0, 0, 0, 0, k));

  // The train, built lying flat behind its root: a scalloped fan, a blue heart, an eye at every tip.
  const rim = [[0, 0.004]];
  const heart = [[0, 0.002]];
  const eyes = [];
  for (let i = 0; i <= 8; i++) {
    const a = -1.4 + i * 0.35;
    const r = i % 2 ? 0.108 : 0.122;
    rim.push([mm(Math.sin(a) * r), mm(-Math.cos(a) * r)]);
    heart.push([mm(Math.sin(a) * 0.058), mm(-Math.cos(a) * 0.058)]);
    if (i >= 1 && i <= 7) eyes.push([mm(Math.sin(a) * 0.09), mm(-Math.cos(a) * 0.09)]);
  }
  const fan = fuse('peacock|fan', () => [
    P(geo('peacockFan', () => polySlab(rim, 0, 0.004)), green),
    P(geo('peacockHeart', () => polySlab(heart, 0.004, 0.0015)), blue, 0, 0, 0, FLAT),
    ...eyes.flatMap(([x, z]) => [
      cyl(0.014, 0.014, 0.002, 6, K.gold, x, 0.005, z, FLAT),
      cyl(0.008, 0.008, 0.002, 6, blue, x, 0.0065, z, FLAT),
    ]),
  ]);
  fan.position.set(0, 0.063 * k, -0.031 * k);
  fan.scale.setScalar(k);
  g.add(fan);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const c = (env.t + ph * 2) % 13;
    const idle = smooth((c - 5) / 1.3) * (1 - smooth((c - 10.5) / 1.2));
    const glad = s < 0 ? 0 : smooth((s - 0.3) / 1.2) * (1 - smooth((s - 5.5) / 1.2));
    const open = Math.max(idle, glad);
    const shiver = open > 0.9 ? Math.sin(env.t * 24) : 0;
    fan.rotation.x = lerp(-0.4, 1.4, open) + shiver * 0.02;
    fan.rotation.z = shiver * 0.025;
    fan.scale.x = k * lerp(0.3, 1, smooth(open));
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- dogs, and who walks or runs with them

// Three breeds, nose toward +X: the parts (coat, markings), how big it is drawn, where its collar is.
const DOGS = {
  sausage: {
    k: 0.75, collar: [0.046, 0.05], step: 95,
    make: (c, m) => [
      box(0.1, 0.028, 0.028, c, 0, 0.03, 0),
      box(0.034, 0.028, 0.026, c, 0.062, 0.046, 0),
      box(0.024, 0.013, 0.015, c, 0.088, 0.04, 0),
      ball(0.005, m, 0.101, 0.042, 0, FLAT, 5, 3),
      ...[-1, 1].map((s) => box(0.01, 0.024, 0.005, m, 0.056, 0.04, s * 0.0155)),
      ...[[-0.036, 0.009], [-0.036, -0.009], [0.036, 0.009], [0.036, -0.009]].map(([x, z]) => box(0.01, 0.018, 0.009, c, x, 0.009, z)),
      stick(c, [-0.05, 0.036, 0], [-0.072, 0.058, 0], 0.006),
    ],
  },
  poodle: {
    k: 0.9, collar: [0.03, 0.088], step: 70,
    make: (c, m) => [
      box(0.056, 0.032, 0.028, c, 0, 0.062, 0),
      ...[[-0.02, 0.009], [-0.02, -0.009], [0.02, 0.009], [0.02, -0.009]].map(([x, z]) => box(0.008, 0.048, 0.008, c, x, 0.024, z)),
      P(G.ico(0.024, 0), c, 0.022, 0.07, 0),
      P(G.ico(0.018, 0), c, 0.044, 0.1, 0),
      box(0.02, 0.01, 0.011, c, 0.064, 0.096, 0),
      ball(0.005, m, 0.075, 0.098, 0, FLAT, 5, 3),
      P(G.ico(0.012, 0), c, 0.04, 0.121, 0),
      ...[-1, 1].map((s) => box(0.008, 0.022, 0.006, m, 0.036, 0.094, s * 0.019)),
      stick(c, [-0.028, 0.074, 0], [-0.04, 0.1, 0], 0.005),
      P(G.ico(0.01, 0), c, -0.042, 0.106, 0),
      ...[-1, 1].map((s) => P(G.ico(0.008, 0), c, 0.02, 0.008, s * 0.009)),
    ],
  },
  hound: {
    k: 0.85, collar: [0.05, 0.1], step: 48,
    make: (c, m) => [
      box(0.1, 0.046, 0.04, c, 0, 0.076, 0),
      box(0.044, 0.04, 0.036, c, 0.066, 0.112, 0),
      box(0.03, 0.02, 0.022, c, 0.098, 0.104, 0),
      ball(0.006, m, 0.114, 0.108, 0, FLAT, 5, 3),
      ...[-1, 1].map((s) => box(0.012, 0.02, 0.008, m, 0.054, 0.14, s * 0.014)),
      ...[[-0.036, 0.012], [-0.036, -0.012], [0.036, 0.012], [0.036, -0.012]].map(([x, z]) => box(0.013, 0.056, 0.013, c, x, 0.028, z)),
      stick(c, [-0.05, 0.09, 0], [-0.085, 0.126, 0], 0.008),
    ],
  },
};
const COATS = { sausage: ['#a8603a', '#6b3f28'], poodle: [K.white, '#d9cdb8'], hound: ['#e8b04a', '#8e5632'] };

/** One dog as a moving figure. With `plain` it is all one colour (one mesh instead of two). */
function dogFigure(breed, plain) {
  const kind = DOGS[breed];
  const [coat, mark] = COATS[breed];
  const f = fuse(`dog|${breed}|${plain}`, () => kind.make(coat, plain ? coat : mark));
  f.scale.setScalar(kind.k);
  f.rotation.order = 'YXZ';
  return f;
}

/**
 * Somebody walking one to three dogs (`seed` deals how many, which, and the walker's coat) out
 * along `path` ([[x, z], [x, z]], default 0.5 along X) and back, a lane either side of the line.
 * The big dog pulls ahead, the poodle trots beside, the sausage dog is towed behind. Each lead
 * is a thin bar from the walker's hand to a collar; everybody bobs once for every step they take.
 */
export function dogWalker({ seed = 1, path = null } = {}) {
  const g = group();
  const Q = rng(seed * 29 + 11);
  const way = stadium(path ? path[0] : [-0.25, 0], path ? path[1] : [0.25, 0], 0.06);
  const coat = pick([K.red, K.blue, K.teal, K.violet, K.yellow, K.pink], Q());
  const walker = fuse(`walker|${coat}`, () => put([
    ...peg(coat, { head: pick(SKIN, dice(seed)), hat: coat }),
    stick(coat, [-0.02, 0.08, 0.004], [-0.034, 0.086, 0.014], 0.011),
  ], 0, 0, 0, RIGHT));
  walker.rotation.order = 'YXZ';
  g.add(walker);
  const count = 1 + Math.floor(Q() * 3);
  const slots = [{ lag: 0.16, side: 0 }, { lag: -0.095, side: 0.018 }, { lag: 0.075, side: 0.044 }];
  const breeds = count === 1 ? [pick(['hound', 'poodle', 'sausage'], Q())] : count === 2 ? [Q() < 0.5 ? 'hound' : 'poodle', 'sausage'] : ['hound', 'sausage', 'poodle'];
  if (count === 1) slots[0].lag = 0.12;
  const pack = breeds.map((breed, i) => {
    const f = dogFigure(breed, count === 3);
    const lead = cord(pick([K.red, K.dark, K.blue], Q()));
    g.add(f, lead);
    return { f, lead, kind: DOGS[breed], ...slots[i] };
  });
  spanWay(g, way, 0.12, 0.18);
  g.userData.tick = (env, ph) => {
    const d = env.t * 0.07 + (ph / TAU) * way.total;
    ride(way, d, 0, spot);
    const bob = Math.abs(Math.sin(d * 32)) * 0.006;
    walker.position.set(spot.x, bob, spot.z);
    walker.rotation.set(Math.sin(d * 32) * 0.05, spot.heading, 0);
    // The hand: a little forward and to the inside, where the leads cannot cross the walker.
    const cos = Math.cos(spot.heading);
    const sin = Math.sin(spot.heading);
    const hx = spot.x + cos * 0.014 + sin * 0.034;
    const hz = spot.z - sin * 0.014 + cos * 0.034;
    for (const { f, lead, kind, lag, side } of pack) {
      const di = d + lag;
      ride(way, di, side, spot2);
      const hop = Math.abs(Math.sin(di * kind.step)) * 0.008 * kind.k;
      f.position.set(spot2.x, hop, spot2.z);
      f.rotation.set(0, spot2.heading, Math.sin(di * kind.step) * 0.1);
      const reach = kind.collar[0] * kind.k;
      stretch(lead, hx, 0.086 + bob, hz,
        spot2.x + Math.cos(spot2.heading) * reach, kind.collar[1] * kind.k + hop, spot2.z - Math.sin(spot2.heading) * reach);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A runner going round `path` (a closed ring of [x, z] corners; default a circle of radius 0.3),
 * arms and legs going in step with the ground covered. `seed` deals the shirt and the company: a
 * small dog that keeps up behind, or a three-wheeled pram pushed in front.
 */
export function jogger({ path = null, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 37 + 2);
  const way = loopWay(path && path.length >= 3 ? path : Array.from({ length: 24 }, (_, i) => [mm(Math.sin((i / 24) * TAU) * 0.3), mm(Math.cos((i / 24) * TAU) * 0.3)]));
  const shirt = pick([K.pink, K.yellow, K.teal, K.orange, K.red, K.white], Q());
  const skin = pick(SKIN, Q());
  const runner = live(group());
  runner.rotation.order = 'YXZ';
  runner.add(fuse(`jogger|${shirt}|${skin}`, () => [
    cyl(0.02, 0.026, 0.054, 6, shirt, 0, 0.074, 0),
    cyl(0.026, 0.026, 0.016, 6, K.navy, 0, 0.039, 0),
    ball(0.029, skin, 0, 0.128, 0, null, 7, 5),
    cyl(0.0275, 0.0275, 0.008, 7, K.navy, 0, 0.14, 0, FLAT),
  ]));
  // A leg and the arm of the other side swing as one piece about the middle of the body.
  const limbs = [-1, 1].map((s) => {
    const f = fuse(`jogger|limbs|${skin}|${s}`, () => [
      stick(skin, [0, -0.03, s * 0.011], [0, -0.064, s * 0.011], 0.012),
      stick(skin, [0, 0.03, -s * 0.032], [0, 0.002, -s * 0.032], 0.009),
      stick(skin, [0, 0.002, -s * 0.032], [0.02, 0.008, -s * 0.032], 0.009),
    ]);
    f.position.y = 0.066;
    runner.add(f);
    return f;
  });
  g.add(runner);
  const pram = Q() < 0.5;
  let friend;
  if (pram) {
    const tint = pick([K.yellow, K.red, K.teal, K.blue].filter((c) => c !== shirt), Q());
    friend = fuse(`pram|${tint}`, () => [
      box(0.06, 0.026, 0.036, tint, 0, 0.045, 0),
      box(0.03, 0.026, 0.036, K.white, -0.014, 0.066, 0, { r: [0, 0, 0.35] }),
      ...[[-0.02, 0.022, 0.014], [-0.02, -0.022, 0.014], [0.038, 0, 0.012]].map(([x, z, r]) => cyl(r, r, 0.006, 7, K.dark, x, r, z, { r: [RIGHT, 0, 0] })),
      stick(K.dark, [-0.02, 0.014, 0], [0.038, 0.012, 0], 0.005),
      box(0.006, 0.02, 0.04, K.dark, -0.02, 0.024, 0),
      ...[-1, 1].map((s) => stick(K.dark, [-0.03, 0.05, s * 0.016], [-0.06, 0.086, s * 0.016], 0.004)),
      box(0.004, 0.004, 0.036, K.dark, -0.06, 0.086, 0),
    ]);
  } else {
    friend = dogFigure(Q() < 0.5 ? 'sausage' : 'poodle', false);
  }
  friend.rotation.order = 'YXZ';
  g.add(friend);
  const step = pram ? 0 : DOGS.sausage.step;
  spanWay(g, way, 0.1, 0.2);
  g.userData.tick = (env, ph) => {
    const d = env.t * 0.16 + (ph / TAU) * way.total;
    ride(way, d, 0, spot);
    const stride = Math.sin(d * 45);
    runner.position.set(spot.x, Math.abs(stride) * 0.012, spot.z);
    runner.rotation.set(0, spot.heading, -0.16);
    limbs[0].rotation.z = stride * 0.6;
    limbs[1].rotation.z = -stride * 0.6;
    const di = d + (pram ? 0.105 : -0.13);
    ride(way, di, 0, spot2);
    friend.position.set(spot2.x, pram ? 0 : Math.abs(Math.sin(di * step)) * 0.007, spot2.z);
    friend.rotation.set(0, spot2.heading, pram ? 0 : Math.sin(di * step) * 0.1);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the gardener

/**
 * A gardener in a straw hat watering a round bed of flowers: the can tips, the water runs, the
 * can comes back up. Beside them a red wheelbarrow of seedlings with a rake leant on its rim,
 * and a robin on one handle that keeps looking round.
 */
export function gardener() {
  const g = group();
  // The barrow, its wheel toward +X, then turned a little and set down to the left.
  const barrow = [
    P(frustum(0.05, 0.034, 0.086, 0.056, 0.03), K.red, 0, 0.028, 0),
    box(0.074, 0.004, 0.046, '#7a5238', 0, 0.0585, 0, FLAT),
    cyl(0.018, 0.018, 0.008, 8, K.dark, 0.05, 0.018, 0, { r: [RIGHT, 0, 0] }),
    cyl(0.006, 0.006, 0.011, 6, K.yellow, 0.05, 0.018, 0, { r: [RIGHT, 0, 0], noCast: true }),
    ...[-1, 1].flatMap((s) => [
      stick(K.iron, [0.05, 0.018, s * 0.007], [0.02, 0.031, s * 0.014], 0.004),
      stick(K.iron, [-0.03, 0, s * 0.016], [-0.026, 0.03, s * 0.016], 0.005),
      stick(K.wood, [-0.028, 0.04, s * 0.024], [-0.085, 0.052, s * 0.026], 0.006),
    ]),
    ...[[-0.02, -0.008, K.pink], [0.002, 0.004, K.yellow], [0.024, -0.006, K.white]].flatMap(([x, z, tint]) => [
      P(G.cone(0.01, 0.02, 5), K.leaf, x, 0.07, z),
      ball(0.007, tint, x, 0.084, z, FLAT, 5, 3),
    ]),
    // the rake: its foot on the grass, its handle against the rim, its teeth in the air
    stick(K.wood, [-0.012, 0, 0.052], [-0.012, 0.15, 0.004], 0.006),
    box(0.04, 0.005, 0.005, K.iron, -0.012, 0.15, 0.004),
    ...[-2, -1, 0, 1, 2].map((i) => box(0.003, 0.004, 0.014, K.iron, -0.012 + i * 0.009, 0.149, -0.004, FLAT)),
  ];
  const BX = -0.1;
  const BZ = -0.01;
  const BY = 0.3;
  g.add(...put(barrow, BX, 0, BZ, BY));

  const GX = 0.06;
  const GZ = -0.02;
  g.add(...put(peg(K.blue, { head: SKIN[1], hat: K.straw }), GX, 0, GZ));
  g.add(box(0.03, 0.04, 0.004, K.leaf, GX, 0.045, GZ + 0.028, FLAT));
  const HX = GX + 0.03;
  const HY = 0.07;
  const HZ = GZ + 0.055;
  g.add(stick(K.white, [GX + 0.022, 0.082, GZ + 0.006], [HX, HY + 0.003, HZ - 0.005], 0.01));

  // the bed
  g.add(cyl(0.044, 0.048, 0.005, 8, '#7a5238', HX, 0.0025, HZ + 0.04, FLAT));
  [[-0.022, 0.05, 0.028, K.red], [0.002, 0.066, 0.03, K.yellow], [0.024, 0.046, 0.026, K.violet], [0, 0.043, 0.018, K.white], [-0.016, 0.07, 0.024, K.orange], [0.022, 0.07, 0.02, K.pink]]
    .forEach(([x, z, h, tint]) => {
      g.add(stick(K.leaf, [HX + x, 0.004, HZ + z], [HX + x, h - 0.004, HZ + z], 0.004, FLAT));
      g.add(P(G.ico(0.008, 0), tint, HX + x, h, HZ + z, FLAT));
    });

  // The can, built about the top of its handle: that is where the hand holds it and where it tips.
  const can = fuse('gardener|can', () => [
    cyl(0.013, 0.013, 0.024, 7, K.teal, 0, -0.022, 0),
    stick(K.teal, [0, -0.03, 0.012], [0, -0.012, 0.04], 0.005),
    cyl(0.007, 0.005, 0.005, 6, K.teal, 0, -0.011, 0.041, { r: [0.95, 0, 0] }),
    P(bar([[0, -0.012, -0.009], [0, 0, -0.005], [0, 0, 0.005], [0, -0.012, 0.009]], 0.003, { sides: 4, seg: 3 }), K.teal),
  ]);
  can.position.set(HX, HY, HZ);
  const water = live(P(frustum(0.014, 0.014, 0.005, 0.005, 1), '#8fd3f4', HX, 0.005, HZ, FLAT));
  const bird = perched('robin', [[0, 0, 0]], '#8a6a4a', '#e8663c');
  bird.scale.setScalar(0.6);
  const hx = -0.085;
  const hz = 0.026;
  const perch = [BX + hx * Math.cos(BY) + hz * Math.sin(BY), 0.055, BZ - hx * Math.sin(BY) + hz * Math.cos(BY)];
  g.add(can, water, bird);
  const look = (k) => 2 + Math.sin(k * 2.4) * 1.1;
  g.userData.tick = (env, ph) => {
    const c = (env.t + ph * 1.4) % 9;
    const pour = smooth((c - 1) / 0.9) * (1 - smooth((c - 5.6) / 0.9));
    const tilt = 0.12 + pour * 0.63;
    can.rotation.x = tilt;
    // where the rose of the can is now: the water falls from there
    const ry = HY - 0.012 * Math.cos(tilt) - 0.04 * Math.sin(tilt);
    const rz = HZ - 0.012 * Math.sin(tilt) + 0.04 * Math.cos(tilt);
    water.visible = pour > 0.8;
    water.position.z = rz + 0.004;
    water.scale.set(1 + Math.sin(env.t * 23) * 0.2, Math.max(0.01, ry - 0.012), 1);
    const q = (env.t + ph) / 1.7;
    const u = q - Math.floor(q);
    const turn = smooth(u / 0.12);
    bird.rotation.y = lerp(look(Math.floor(q) - 1), look(Math.floor(q)), turn);
    bird.position.set(perch[0], perch[1] + Math.sin(Math.PI * turn) * 0.006, perch[2]);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the kite

/**
 * A child flying a kite: the kite rides high to one side (about 0.3 along X and 0.5 up), wanders,
 * dips when the wind drops and is pulled back up, its tail of bows streaming under it. `seed`
 * deals the colours.
 */
export function kiteFlyer({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 13 + 5);
  const shirt = pick([K.yellow, K.red, K.teal, K.pink], Q());
  const tints = pick([[K.red, K.yellow], [K.blue, K.orange], [K.violet, K.white], [K.teal, K.pink]], Q());
  g.add(...put(peg(shirt, { head: pick(SKIN, Q()), hat: K.blue }), 0, 0, 0, 1.1, 0.82));
  const hand = [0.036, 0.1, -0.006];
  g.add(stick(shirt, [0.012, 0.066, -0.004], hand, 0.009));
  g.add(stick(shirt, [0.006, 0.064, 0.014], [0.026, 0.05, 0.022], 0.009));
  g.add(cyl(0.007, 0.007, 0.014, 6, K.red, 0.028, 0.05, 0.025, { r: [RIGHT, 0, 0] }));

  // The kite is built lying flat, its top toward +z, about the point the string is tied to.
  const kite = live(group());
  kite.rotation.order = 'YXZ';
  const sail = ghost(fuse(`kite|${tints.join()}`, () => [
    P(polySlab([[0, 0.05], [-0.036, 0.012], [0, -0.07]], 0, 0.003), tints[0]),
    P(polySlab([[0, 0.05], [0, -0.07], [0.036, 0.012]], 0, 0.003), tints[1]),
  ]));
  const tail = ghost(fuse(`kite|tail|${tints[1]}`, () => [
    stick(tints[1], [0, 0, 0], [0.01, 0, -0.045], 0.003, FLAT),
    stick(tints[1], [0.01, 0, -0.045], [-0.008, 0, -0.09], 0.003, FLAT),
    stick(tints[1], [-0.008, 0, -0.09], [0.004, 0, -0.13], 0.003, FLAT),
    ...[[0.005, -0.022], [0.001, -0.068], [-0.002, -0.11]].map(([x, z]) => box(0.02, 0.004, 0.009, tints[1], x, 0, z, { r: [0, 0.5, 0], noCast: true })),
  ]));
  kite.add(sail, tail);
  const line = ghost(cord(K.white, 0.003));
  g.add(kite, line);
  span(g, [[-0.06, 0.62, -0.16], [0.42, 0.62, 0.1]]);
  g.userData.tick = (env, ph) => {
    const t = env.t + ph * 3;
    const lull = Math.pow(Math.max(0, Math.sin(t * 0.55)), 6);
    const x = 0.27 + Math.sin(t * 0.7) * 0.07;
    const y = 0.47 + Math.sin(t * 1.4) * 0.03 - lull * 0.05;
    const z = -0.05 + Math.cos(t * 0.9) * 0.05;
    kite.position.set(x, y, z);
    kite.rotation.set(-RIGHT - 0.5 - lull * 0.2, 0.5 + Math.sin(t * 0.45) * 0.2, 0);
    const rock = Math.cos(t * 0.7) * 0.3;
    sail.rotation.y = rock;
    tail.position.set(-0.07 * Math.sin(rock), 0.0015, -0.07 * Math.cos(rock));
    tail.rotation.y = Math.sin(t * 2.3) * 0.3;
    stretch(line, hand[0], hand[1], hand[2], x, y, z);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- boats for hire

/** A toy sailing boat standing on the origin, its bow toward +X. */
function toyBoat(hull, sail, jib = false) {
  const parts = [
    P(frustum(0.02, 0.007, 0.032, 0.012, 0.008), hull),
    P(frustum(0.016, 0.002, 0.002, 0.002, 0.03, -0.006, 0), sail, -0.002, 0.008, 0),
  ];
  if (jib) parts.push(P(frustum(0.009, 0.002, 0.001, 0.002, 0.02, -0.004, 0), sail, 0.011, 0.008, 0));
  return parts;
}

/**
 * The cart that hires out toy boats by the pond: two rows of little boats with sails of every
 * colour, a bucket of bamboo sticks to push them off with, and the attendant on a stool under a
 * yellow parasol, holding one up and waving it at whoever passes. A pennant flaps on the cart.
 */
export function toyBoatStall() {
  const g = group();
  const CX = -0.04;
  const sails = [K.red, K.yellow, K.blue, K.orange, K.white, K.pink, K.violet];
  const hulls = [K.white, K.navy, K.red, K.white, K.teal, K.white, K.yellow];
  const cart = [
    box(0.2, 0.045, 0.08, K.chair, 0, 0.0525, 0),
    box(0.21, 0.006, 0.09, K.wood, 0, 0.078, 0),
    box(0.09, 0.022, 0.003, K.white, 0.02, 0.054, 0.0415, FLAT),
    ...[-1, 1].flatMap((s) => [
      cyl(0.03, 0.03, 0.006, 8, K.woodMid, -0.05, 0.03, s * 0.046, { r: [RIGHT, 0, 0] }),
      box(0.012, 0.012, 0.009, K.red, -0.05, 0.03, s * 0.047, { r: [0, 0, 0.78], noCast: true }),
      box(0.008, 0.03, 0.008, K.woodDark, 0.085, 0.015, s * 0.03),
      stick(K.wood, [-0.1, 0.07, s * 0.03], [-0.15, 0.086, s * 0.03], 0.006),
    ]),
    box(0.19, 0.07, 0.005, K.white, 0, 0.116, -0.036),
    box(0.19, 0.012, 0.006, K.red, 0, 0.145, -0.036, FLAT),
    box(0.19, 0.004, 0.03, K.wood, 0, 0.112, -0.019),
    ...[-0.07, -0.025, 0.02, 0.065].flatMap((x, i) => put(toyBoat(hulls[i], sails[i]), x, 0.081, 0.022)),
    ...[-0.048, -0.003, 0.042].flatMap((x, i) => put(toyBoat(hulls[i + 4], sails[i + 4]), x, 0.114, -0.018)),
    stick(K.white, [-0.093, 0.15, -0.036], [-0.093, 0.205, -0.036], 0.004),
  ];
  g.add(...put(cart, CX, 0, 0));

  // the sticks
  const SX = 0.085;
  const SZ = 0.066;
  g.add(cyl(0.016, 0.013, 0.03, 7, K.blue, SX, 0.015, SZ));
  [[-0.016, 0.004, 0.112], [0.014, 0.012, 0.104], [0.002, -0.012, 0.118], [0.018, -0.006, 0.098]]
    .forEach(([dx, dz, h]) => g.add(stick(K.straw, [SX + dx * 0.3, 0.004, SZ + dz * 0.3], [SX + dx, h, SZ + dz], 0.004, FLAT)));

  // the attendant and the parasol
  const AX = 0.15;
  g.add(cyl(0.02, 0.022, 0.03, 6, K.woodMid, AX, 0.015, 0));
  g.add(...put(peg(K.white, { head: SKIN[2], hat: K.navy, pose: 'sit', legs: K.navy, drop: 0.03 }), AX, 0.03, 0));
  g.add(box(0.03, 0.006, 0.004, K.navy, AX, 0.07, 0.024, FLAT), box(0.03, 0.006, 0.004, K.navy, AX, 0.084, 0.0215, FLAT));
  const PX = 0.2;
  const PZ = -0.045;
  g.add(box(0.007, 0.22, 0.007, K.white, PX, 0.11, PZ));
  g.add(P(G.cone(0.11, 0.04, 8), K.yellow, PX, 0.237, PZ));
  g.add(cyl(0.11, 0.11, 0.008, 8, K.white, PX, 0.213, PZ));
  g.add(box(0.012, 0.012, 0.012, K.red, PX, 0.26, PZ, FLAT));

  const arm = fuse('boatStall|arm', () => [
    stick(K.white, [0, 0, 0], [-0.03, 0.032, 0.012], 0.01),
    ...put(toyBoat(K.white, K.red, true), -0.036, 0.036, 0.014),
  ]);
  arm.position.set(AX - 0.024, 0.092, 0.006);
  const flag = fuse('boatStall|flag', () => [box(0.034, 0.016, 0.002, K.red, 0.019, 0, 0, FLAT)]);
  flag.position.set(CX - 0.093, 0.196, -0.036);
  g.add(arm, flag);
  g.userData.tick = (env, ph) => {
    const c = (env.t + ph * 1.2) % 7;
    const calling = smooth(c / 0.5) * (1 - smooth((c - 3.2) / 0.5));
    arm.rotation.z = -0.15 + calling * (0.15 + Math.sin(env.t * 5) * 0.28);
    flag.rotation.y = Math.sin(env.t * 5.5 + ph) * 0.45 + Math.sin(env.t * 1.3) * 0.3;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- chess

/**
 * Two people at a stone chess table, a third standing over the board to watch. One player has
 * his chin on his fist. Every few seconds a hand goes out, lifts a piece to the next square and
 * comes back; then the other answers.
 */
export function chessPlayers({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 17 + 3);
  const shirts = [pick([K.teal, K.red, K.violet], Q()), pick([K.orange, K.blue, K.pink], Q())];
  const TOP = 0.066;
  g.add(cyl(0.018, 0.022, 0.006, 8, K.stoneShade, 0, 0.003, 0));
  g.add(cyl(0.008, 0.01, 0.052, 6, K.stone, 0, 0.032, 0));
  g.add(box(0.074, 0.008, 0.074, K.stone, 0, TOP - 0.004, 0));
  g.add(box(0.052, 0.002, 0.052, K.white, 0, TOP + 0.001, 0, FLAT));
  const sq = (i) => mm(-0.0195 + i * 0.013);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) g.add(box(0.013, 0.0012, 0.013, K.slateDark, sq(i), TOP + 0.0022, sq(j), FLAT));
  const MEN = [K.white, '#4a3a44'];
  const BASE = TOP + 0.002;
  [[0, 0, 0], [0, 1, 1], [1, 0, 0]].forEach(([i, j, king]) => {
    g.add(cyl(0.004, 0.005, king ? 0.017 : 0.012, 5, MEN[0], sq(i), BASE + (king ? 0.0085 : 0.006), sq(j), FLAT));
    g.add(cyl(0.004, 0.005, king ? 0.017 : 0.012, 5, MEN[1], sq(3 - i), BASE + (king ? 0.0085 : 0.006), sq(j), FLAT));
  });

  const SX = 0.082;
  for (const s of [-1, 1]) {
    g.add(cyl(0.022, 0.024, 0.03, 7, K.stone, s * SX, 0.015, 0));
    g.add(...put(peg(shirts[s < 0 ? 0 : 1], { head: pick(SKIN, Q()), hat: s < 0 ? K.slateDark : null, pose: 'sit', legs: s < 0 ? K.navy : K.umber }), s * SX, 0.03, 0, -s * RIGHT));
  }
  // chin on fist: an elbow on the table's edge
  g.add(stick(shirts[1], [0.076, 0.09, -0.023], [0.036, 0.072, -0.021], 0.009));
  g.add(stick(shirts[1], [0.036, 0.072, -0.021], [0.05, 0.106, -0.01], 0.009));
  // the one who watches, leaning in over the board
  g.add(...put([...peg(K.umber, { head: pick(SKIN, Q()), hat: K.red }), cyl(0.023, 0.023, 0.008, 7, K.yellow, 0, 0.094, 0)], 0.008, 0, -0.088, 0, 1, 0.13));

  const sides = [-1, 1].map((s, i) => {
    const arm = cord(shirts[i], 0.009);
    const man = live(P(G.cyl(0.004, 0.005, 0.012, 5), MEN[i], 0, 0, 0, FLAT));
    g.add(arm, man);
    const z = sq(i ? 2 : 3);
    return { arm, man, z, from: s * 0.0195, to: s * 0.0065, shoulder: [s * 0.076, 0.092, 0.023], rest: [s * 0.041, TOP + 0.006, 0.024], start: i ? 8 : 1 };
  });
  g.userData.tick = (env, ph) => {
    const tt = env.t + ph * 2;
    const n = Math.floor(tt / 14);
    const c = tt - n * 14;
    for (const p of sides) {
      // Out and back on the even rounds, back and out on the odd ones: the piece is always where it was left.
      const a = n % 2 ? p.to : p.from;
      const b = n % 2 ? p.from : p.to;
      const c0 = c - p.start;
      const k = smooth((c0 - 0.8) / 1);
      const x = lerp(a, b, k);
      const lift = Math.sin(Math.PI * k) * 0.008;
      p.man.position.set(x, BASE + 0.006 + lift, p.z);
      const grip = smooth(c0 / 0.8) * (1 - smooth((c0 - 1.8) / 0.8));
      stretch(p.arm, p.shoulder[0], p.shoulder[1], p.shoulder[2],
        lerp(p.rest[0], x, grip), lerp(p.rest[1], BASE + 0.018 + lift, grip), lerp(p.rest[2], p.z, grip));
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- on the grass in the sun

/** A beach towel with three stripes, 0.19 long along X. */
function towelParts(tint, stripe) {
  return [
    box(0.19, 0.003, 0.075, tint, 0, 0.0015, 0, FLAT),
    ...[-0.05, 0.05].map((x) => box(0.022, 0.0036, 0.075, stripe, x, 0.0018, 0, FLAT)),
  ];
}

/** Somebody reading on their front, propped on their elbows, head toward +X. Their shins are made apart: they kick. */
function readerParts(shirt, skin, cover) {
  return [
    box(0.06, 0.016, 0.036, K.navy, -0.045, 0.012, 0),
    limb(shirt, [-0.018, 0.015, 0], [0.036, 0.032, 0], 0.018, 0.017, 6),
    ball(0.027, skin, 0.06, 0.053, 0, null, 6, 4),
    cyl(0.031, 0.031, 0.005, 7, K.straw, 0.06, 0.078, 0, FLAT),
    cyl(0.015, 0.018, 0.012, 5, K.straw, 0.06, 0.086, 0),
    ...[-1, 1].flatMap((s) => [
      stick(skin, [0.034, 0.03, s * 0.02], [0.05, 0.008, s * 0.026], 0.009),
      stick(skin, [0.05, 0.0075, s * 0.026], [0.086, 0.0075, s * 0.01], 0.008),
      box(0.024, 0.003, 0.017, cover, 0.104, 0.0075, s * 0.0085, { r: [s * -0.3, 0, 0] }),
      box(0.021, 0.003, 0.015, K.white, 0.104, 0.0098, s * 0.0085, { r: [s * -0.3, 0, 0], noCast: true }),
    ]),
  ];
}

/** Somebody on their back with a knee up, hands behind the head and a straw hat over the face, head toward +X. */
function baskerParts(suit, skin) {
  return [
    limb(suit, [-0.03, 0.02, 0], [0.034, 0.02, 0], 0.017, 0.018, 6),
    ball(0.027, skin, 0.058, 0.025, 0, null, 6, 4),
    ...put(hatParts(), 0.062, 0.05, 0, 0, 1.15, 0, -0.2),
    stick(skin, [-0.036, 0.016, 0.011], [-0.066, 0.048, 0.011], 0.012),
    stick(skin, [-0.066, 0.048, 0.011], [-0.092, 0.008, 0.011], 0.011),
    stick(skin, [-0.036, 0.012, -0.011], [-0.108, 0.009, -0.011], 0.012),
    ...[-1, 1].flatMap((s) => [
      stick(skin, [0.03, 0.02, s * 0.02], [0.05, 0.009, s * 0.042], 0.009),
      stick(skin, [0.05, 0.009, s * 0.042], [0.07, 0.009, s * 0.026], 0.009),
    ]),
  ];
}

/**
 * People on the grass in the sun: one reading on their front with their feet kicking in the air,
 * one flat on their back under a straw hat beside a radio that lets notes go. `seed` deals
 * whether it is both of them (seed 1), the reader alone or the sleeper alone, and the towels.
 */
export function sunbathers({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 23 + 9);
  const mode = ((Math.round(seed) - 1) % 3 + 3) % 3; // 0 both, 1 the reader, 2 the sleeper
  const towels = [[K.red, K.white], [K.teal, K.yellow], [K.blue, K.white], [K.orange, K.white], [K.pink, K.violet]];
  const first = Math.floor(Q() * towels.length);
  const moving = [];
  if (mode !== 2) {
    const z = mode === 0 ? 0.056 : 0;
    const skin = pick(SKIN, Q());
    g.add(...put(towelParts(...towels[first]), 0, 0, z));
    g.add(...put(readerParts(pick([K.yellow, K.white, K.violet], Q()), skin, pick([K.red, K.blue, K.leaf], Q())), -0.01, 0.003, z));
    g.add(box(0.008, 0.003, 0.02, K.pink, -0.075, 0.0015, z + 0.052, { r: [0, 0.3, 0], noCast: true }), box(0.008, 0.003, 0.02, K.pink, -0.06, 0.0015, z + 0.055, { r: [0, -0.2, 0], noCast: true }));
    const shins = [-1, 1].map((s) => {
      const f = fuse(`sunbather|shin|${skin}`, () => [stick(skin, [0, 0, 0], [0, 0.046, 0], 0.011), box(0.02, 0.008, 0.011, skin, -0.006, 0.05, 0)]);
      f.position.set(-0.085, 0.015, z + s * 0.01);
      g.add(f);
      return f;
    });
    moving.push((env, ph) => {
      const k = Math.sin(env.t * 1.5 + ph);
      shins[0].rotation.z = 0.25 + k * 0.45;
      shins[1].rotation.z = 0.25 - k * 0.45;
    });
  }
  if (mode !== 1) {
    const x0 = mode === 0 ? 0.012 : 0;
    const z0 = mode === 0 ? -0.062 : -0.02;
    const turn = 0.1;
    const skin = pick(SKIN, Q());
    g.add(...put(towelParts(...towels[(first + 1 + Math.floor(Q() * 3)) % towels.length]), x0, 0, z0, turn));
    g.add(...put(baskerParts(pick([K.red, K.navy, K.leaf], Q()), skin), x0, 0.003, z0, turn));
    // the radio, on the grass by the towel
    const lx = 0.01;
    const lz = 0.062;
    const rx = x0 + lx * Math.cos(turn) + lz * Math.sin(turn);
    const rz = z0 - lx * Math.sin(turn) + lz * Math.cos(turn);
    g.add(...put([
      box(0.034, 0.022, 0.013, K.red, 0, 0.011, 0),
      box(0.014, 0.014, 0.002, K.white, -0.006, 0.011, 0.0068, FLAT),
      stick(K.iron, [0.013, 0.022, 0], [0.024, 0.052, 0], 0.003, FLAT),
    ], rx, 0, rz, 0.35));
    const notes = [0, 1].map(() => {
      const f = ghost(fuse('sunbather|note', () => [
        P(G.ico(0.006, 0), K.dark, 0, 0, 0, FLAT),
        box(0.004, 0.02, 0.004, K.dark, 0.005, 0.01, 0, { r: [0, 0, -0.2], noCast: true }),
      ]));
      g.add(f);
      return f;
    });
    moving.push((env, ph) => {
      notes.forEach((f, i) => {
        const u = (((env.t * 0.3 + i * 0.5 + ph) % 1) + 1) % 1;
        f.position.set(rx - 0.004 + Math.sin(u * 7 + i * 2) * 0.012, 0.034 + u * 0.09, rz);
        f.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u)) * 1.1);
        f.rotation.z = Math.sin(u * 9 + i) * 0.3;
      });
    });
  }
  g.userData.tick = (env, ph) => { for (const m of moving) m(env, ph); };
  g.userData.tick(STILL, 0);
  return g;
}
