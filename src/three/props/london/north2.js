// London: north2. Props are built the way docs/modelling.md says; see docs/london.md for what belongs here.
//
// North London's other half: B Hampstead Heath (Parliament Hill and its kites, the bathing ponds
// and their diving stage, Kenwood House, the old oaks, the fair on the lower fields, the City far
// off as a toy skyline), F Baker Street (the detective's table: a deerstalker, the pipe, the glass
// and a footprint cast, the violin, the chemistry, the slipper of tobacco, the dagger in the
// letters, the tea) and D Rain Again (an umbrella, a bowler, wellingtons with a frog, a puddle,
// a folded mac, a thermos). Every kind starts with `nx`; the faces are laid out in
// tools/city/london_faces/nx.py.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, pierced, turned, squareDome, bar, ridgeRoof, polySlab, archWall, openings, cornice, column, railing, roundedRect, slab } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, along, span,
  burst, burstPose, lerp, cycle, dogParts, WATER_DROPS,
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
/** Water, 0.076 under the land a prop stands on. */
const WATER = -0.076;

const K = {
  // the Heath
  grass: '#6fc35a', grassDark: '#55ad4b', grassLight: '#8fd56a', heather: '#b47ad8', gorse: '#ffd23f',
  gorseLeaf: '#3f8f4a', bracken: '#c9863a', sand: '#ead6a6', sandDark: '#d3bb88',
  leaf: '#3dbb5a', leafDark: '#24934a', leafLight: '#86d65a', oak: '#2f9a4c', oakLight: '#62bf4a', oakOlive: '#86b53e',
  bark: '#7a5236', barkDark: '#5a3b27', barkLight: '#9c6d48',
  // Kenwood: white stucco, slate
  stucco: '#fbf7ee', stuccoShade: '#e7dfcd', stuccoDark: '#cfc4ad', slate: '#62759a', slateDark: '#4b5d80',
  // the fair
  red: '#e4483c', cream: '#fff1d6', blue: '#2f6fd0', yellow: '#ffcb47', teal: '#2fb8a8', pink: '#ff8fb0', violet: '#9f7ae0',
  // everyone's
  white: '#fffaf0', iron: '#33313d', night: '#2e2a3c', window: '#3d5b8a', gold: '#ffcb47',
  wood: '#c08a52', woodDark: '#8a5a34', woodLight: '#dcae72', hut: '#3f8f6a', hutDark: '#2c6b4f',
  bronze: '#8a6a3a', bronzeDark: '#6a4f2a',
};
const gilt = () => glow(K.gold, '#ffab00', 0.45);
const pane = () => glow('#c9f0fa', '#7fd8f0', 0.25);
const lampLit = () => glow('#fff1c2', '#ffc24a', 0.7);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A square bar `t` thick from point a to point b ([x, y, z] each). */
function beam(a, b, t, color, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(t, mm(length), t), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A round rod from a to b, `r0` thick at a and `r1` at b. */
function rod(a, b, r0, color, seg = 5, o, r1 = r0) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(mm(r1), mm(r0), mm(length), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A thin line that moves: a box one unit long, laid from a to b by `stretch`. */
function cord(tint, w = 0.003) {
  const m = live(P(G.box(1, w, w), tint, 0, 0, 0, FLAT));
  m.rotation.order = 'YZX';
  m.raycast = () => {};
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

/** A wall skin with real openings and a dark plate behind them; the frame's +z looks out of the wall. */
function skin(w, h, holes, color, { t = 0.01, dark = K.window, crown = null, x = 0, y = 0 } = {}) {
  return [
    P(pierced(mm(w), mm(h), t, holes, crown), color, x, y, -t),
    box(w - 0.008, h - 0.008, 0.004, dark, x, y + h / 2, -t - 0.003, FLAT),
  ];
}

function rng(seed) {
  let a = (Math.imul((seed | 0) + 67, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];

/** A cone or a dome cut into `n` gores of alternating tints: umbrellas, tents, the hat's crown. */
function gores(rt, rb, h, n, tints, y = 0, seg = 1) {
  const out = [];
  const arc = TAU / n;
  for (let i = 0; i < n; i++) {
    const m = P(G.cyl(mm(rt), mm(rb), mm(h), seg, arc), tints[i % tints.length], 0, y + h / 2, 0);
    m.rotation.y = i * arc;
    out.push(m);
  }
  return out;
}

/** A small peg person sitting: the body shorter, the knees out toward +z. */
function sitterParts(body, { head = SKIN[0], hat = null, x = 0, y = 0, z = 0, legs = '#3b4a6b' } = {}) {
  return [
    P(G.cyl(0.02, 0.026, 0.06, 6), body, x, y + 0.03, z),
    box(0.04, 0.014, 0.044, legs, x, y + 0.006, z + 0.024),
    P(G.sph(0.028, 7, 5), head, x, y + 0.086, z),
    ...(hat ? [P(G.cyl(0.03, 0.03, 0.012, 7), hat, x, y + 0.114, z, FLAT)] : []),
  ];
}

/** A park bench along X, its seat toward +z. */
function benchParts(x, z, rot = 0, color = K.woodDark) {
  const out = [];
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const at = (lx, ly, lz) => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  const add = (w, h, d, col, lx, ly, lz) => {
    const [px, py, pz] = at(lx, ly, lz);
    out.push(box(w, h, d, col, px, py, pz, { r: [0, rot, 0] }));
  };
  add(0.1, 0.006, 0.03, color, 0, 0.028, 0);
  add(0.1, 0.022, 0.005, color, 0, 0.046, -0.016);
  for (const sx of [-1, 1]) add(0.005, 0.028, 0.03, K.iron, sx * 0.045, 0.014, 0);
  return out;
}

// ================================================================ B: Hampstead Heath

/**
 * Parliament Hill as mounds, each a soft dome h·(1 - u²)² over an oval of radius r (z squeezed by
 * sz). The hill's surface is the highest mound at a point.
 */
const HILL = [
  { x: 0, z: 0, r: 0.6, sz: 0.8, h: 0.31, c: K.grass },
  { x: 0.22, z: 0.16, r: 0.32, sz: 0.75, h: 0.15, c: K.grassLight },
  { x: -0.27, z: -0.13, r: 0.3, sz: 0.9, h: 0.22, c: K.grassDark },
];
export function hillY(x, z) {
  let y = 0;
  for (const m of HILL) {
    const u2 = ((x - m.x) / m.r) ** 2 + ((z - m.z) / (m.r * m.sz)) ** 2;
    if (u2 < 1) y = Math.max(y, m.h * (1 - u2) ** 2);
  }
  return y;
}

function moundGeo(r, h, rings = 9, seg = 16) {
  const profile = [];
  for (let i = rings; i >= 0; i--) {
    const u = i / rings;
    profile.push([mm(r * u), mm(h * (1 - u * u) ** 2)]);
  }
  return turned(profile, seg);
}

/** A path up the hill: a ribbon of sand following the ground through [x, z] points. */
function hillPath(points, r = 0.009, color = K.sand) {
  const pts = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.03));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      pts.push([mm(x), mm(hillY(x, z) + 0.002), mm(z)]);
    }
  }
  const [lx, lz] = points[points.length - 1];
  pts.push([lx, mm(hillY(lx, lz) + 0.002), lz]);
  return P(bar(pts, r, { sides: 6 }), color, 0, 0, 0, FLAT);
}

/** A gorse bush: a dark mound starred with yellow. */
function gorseParts(x, z, k = 1, seed = 1) {
  const Q = rng(seed);
  const y = hillY(x, z);
  const out = [P(G.ico(mm(0.032 * k), 0), K.gorseLeaf, x, y + 0.016 * k, z, { s: [1.3, 0.8, 1.1] })];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Q();
    out.push(P(G.ico(0.008, 0), K.gorse, x + Math.sin(a) * 0.03 * k, y + 0.02 * k + Q() * 0.012, z + Math.cos(a) * 0.024 * k, FLAT));
  }
  return out;
}

/** A tuft of bracken: brown-gold fronds fanned out. */
function brackenParts(x, z, seed = 1) {
  const Q = rng(seed + 40);
  const y = hillY(x, z);
  const out = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + Q() * 0.5;
    out.push(P(G.cone(0.012, 0.05, 4), i % 2 ? K.bracken : '#dca24a', x + Math.sin(a) * 0.012, y + 0.02, z + Math.cos(a) * 0.012, { r: [Math.cos(a) * 0.6, 0, -Math.sin(a) * 0.6] }));
  }
  return out;
}

/** A hawthorn on the slope, wind-bent toward the east. */
function hawthornParts(x, z, seed = 1) {
  const Q = rng(seed + 9);
  const y = hillY(x, z);
  const out = [rod([x, y - 0.004, z], [x + 0.02, y + 0.07, z - 0.006], 0.008, K.barkDark, 5, undefined, 0.005)];
  const tints = [K.leafDark, '#4aa64f', K.leaf];
  for (let i = 0; i < 3; i++) {
    out.push(P(G.ico(mm(0.026 + Q() * 0.012), 0), tints[i], x + 0.03 + (i - 1) * 0.024, y + 0.08 + Q() * 0.016, z + (Q() - 0.5) * 0.02, { s: [1.3, 0.75, 1] }));
  }
  out.push(P(G.ico(0.006, 0), '#f5f0ff', x + 0.04, y + 0.104, z + 0.012, FLAT), P(G.ico(0.006, 0), '#f5f0ff', x + 0.012, y + 0.098, z - 0.016, FLAT));
  return out;
}

/** Where the summit benches stand, in the hill's own coordinates. */
const SUMMIT = { x: 0.0, z: 0.02 };

/**
 * Parliament Hill: three green mounds of different tones, sand paths winding up, gorse and bracken
 * and a wind-bent hawthorn on its flanks, the benches on the top looking south at the City, and a
 * boy who rolls down the slope and climbs back up to do it again.
 */
export function nxParliamentHill() {
  const g = group();
  const add = (...m) => g.add(...m);
  for (const m of HILL) add(P(moundGeo(m.r, m.h), m.c, m.x, 0, m.z, { s: [1, 1, m.sz] }));
  // mown kite field on the top: a lighter oval laid on the summit
  add(P(moundGeo(0.16, 0.012, 4, 14), '#9ee07a', SUMMIT.x, hillY(SUMMIT.x, SUMMIT.z) - 0.009, SUMMIT.z, { s: [1, 1, 0.8], noCast: true }));
  // the paths: one from the south-west, one from the east, a short spur to the north
  add(hillPath([[-0.5, 0.42], [-0.36, 0.24], [-0.24, 0.17], [-0.1, 0.12], [SUMMIT.x - 0.02, SUMMIT.z + 0.07]]));
  add(hillPath([[0.6, 0.12], [0.42, 0.18], [0.26, 0.1], [0.14, 0.06], [SUMMIT.x + 0.08, SUMMIT.z + 0.04]]));
  add(hillPath([[SUMMIT.x - 0.04, SUMMIT.z - 0.06], [-0.08, -0.2], [-0.04, -0.33], [0.06, -0.47]], 0.007));
  // benches round the summit, looking south; people on two of them
  const ys = hillY(SUMMIT.x, SUMMIT.z);
  const bench = [[-0.1, 0.1, 0.35], [0.0, 0.13, 0], [0.11, 0.1, -0.35]];
  bench.forEach(([bx, bz, rot], i) => {
    const y = hillY(bx, bz);
    const parts = benchParts(bx, bz, rot);
    const b = group(0, y - 0.003, 0, ...parts);
    add(b);
    if (i !== 1) {
      const sit = group(bx, y + 0.026, bz - 0.004, ...sitterParts(i ? '#e4483c' : '#2f6fd0', { head: SKIN[i] }));
      sit.rotation.y = rot;
      sit.scale.setScalar(0.62);
      add(sit);
    }
  });
  // the view point: a stone drum with a bronze dial
  add(cyl(0.022, 0.026, 0.03, 8, K.stuccoShade, SUMMIT.x + 0.05, ys - 0.006, SUMMIT.z + 0.02));
  add(cyl(0.024, 0.024, 0.004, 8, K.bronze, SUMMIT.x + 0.05, ys + 0.024, SUMMIT.z + 0.02, FLAT));
  add(box(0.03, 0.003, 0.004, K.bronzeDark, SUMMIT.x + 0.05, ys + 0.029, SUMMIT.z + 0.026, { r: [0, -0.6, 0], noCast: true }));
  // gorse, bracken, a hawthorn, heather in the hollows
  [[-0.42, -0.2, 1.2, 1], [-0.32, -0.3, 0.9, 2], [0.32, -0.16, 1.1, 3], [-0.5, 0.06, 0.8, 4], [0.38, 0.26, 0.9, 5]]
    .forEach(([x, z, k, s]) => add(...gorseParts(x, z, k, s)));
  [[-0.2, -0.32, 1], [0.2, -0.3, 2], [-0.46, -0.06, 3], [0.42, -0.04, 4], [-0.3, 0.34, 5], [0.1, 0.36, 6]]
    .forEach(([x, z, s]) => add(...brackenParts(x, z, s)));
  add(...hawthornParts(-0.36, 0.14, 1), ...hawthornParts(0.24, -0.24, 2));
  for (const [x, z] of [[-0.52, -0.16], [-0.54, 0.2], [0.5, -0.12], [0.08, -0.4]]) {
    add(P(G.ico(0.02, 0), K.heather, x, hillY(x, z) + 0.004, z, { s: [1.6, 0.5, 1.2], noCast: true }));
  }
  // patches of long meadow grass with wild flowers in them, and a clump of birches at the north foot
  [[-0.3, 0.12, 9, 0.09], [0.3, -0.06, 10, 0.08], [-0.08, -0.3, 11, 0.07], [0.36, 0.3, 12, 0.06], [-0.48, -0.32, 13, 0.06]].forEach(([cx, cz, sd, r]) => {
    const Q = rng(sd);
    for (let i = 0; i < 14; i++) {
      const a = Q() * TAU;
      const d = Math.sqrt(Q()) * r;
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d * 0.8;
      const y = hillY(x, z);
      add(P(G.cone(0.008, 0.03, 4), i % 3 ? '#b8d65a' : '#a3c94e', mm(x), mm(y + 0.012), mm(z), { r: [0, i, 0], noCast: true }));
      if (i % 3 === 0) add(P(G.ico(0.005, 0), ['#ffffff', '#ffd24d', '#ff8fb0', '#b594ff'][(i / 3) % 4], mm(x + 0.008), mm(y + 0.026), mm(z), FLAT));
    }
  });
  for (const [x, z, s] of [[-0.42, -0.4, 1], [-0.34, -0.44, 2], [-0.5, -0.36, 3]]) {
    const y = hillY(x, z);
    add(cyl(0.004, 0.006, 0.1, 5, '#f4f0e6', x, y, z));
    add(box(0.008, 0.003, 0.0065, '#3b3440', x, y + 0.04, z + 0.004, FLAT), box(0.008, 0.003, 0.0065, '#3b3440', x, y + 0.07, z - 0.004, FLAT));
    add(P(G.ico(mm(0.032 + s * 0.004), 0), s === 2 ? K.leafLight : '#7ccf55', x, y + 0.11 + s * 0.008, z, { s: [0.8, 1.4, 0.8] }));
  }
  // a couple on a rug on the south slope with their flask
  {
    const x = -0.16;
    const z = 0.28;
    const y = hillY(x, z);
    const tilt = -Math.atan2(hillY(x, z + 0.04) - hillY(x, z - 0.04), 0.08);
    const rug = group(x, y, z);
    rug.rotation.x = tilt;
    rug.add(box(0.08, 0.004, 0.06, '#e4483c', 0, 0.002, 0, FLAT));
    for (const i of [-1, 0, 1]) rug.add(box(0.08, 0.005, 0.008, '#fff1d6', 0, 0.002, i * 0.02, FLAT));
    const a = group(-0.018, 0.004, -0.006, ...sitterParts('#ffcb47', { head: SKIN[1] }));
    a.scale.setScalar(0.55);
    const b = group(0.02, 0.004, -0.008, ...sitterParts('#2fb8a8', { head: SKIN[0], hat: '#e4483c' }));
    b.scale.setScalar(0.55);
    rug.add(a, b, cyl(0.006, 0.006, 0.026, 6, '#3a6fd4', 0.036, 0.004, 0.016));
    add(rug);
  }
  // the boy who rolls down the hill, again and again
  const ROLL = [[0.12, 0.2], [0.2, 0.36]];
  const boy = fuse('nxRollBoy', () => [
    P(G.cyl(0.016, 0.016, 0.06, 6), '#ff9a3c', 0, 0, 0, { r: [0, 0, RIGHT] }),
    box(0.03, 0.022, 0.026, '#3b4a6b', -0.04, 0, 0),
    P(G.sph(0.018, 7, 5), SKIN[2], 0.042, 0, 0),
  ]);
  const walker = fuse('nxRollBoyUp', () => personParts('#ff9a3c', { head: SKIN[2] }));
  walker.scale.setScalar(0.55);
  add(boy, walker);
  g.userData.tick = (env, ph = 0) => {
    const t = (env.t + ph * 4) % 7;
    const [[x0, z0], [x1, z1]] = ROLL;
    if (t < 2.6) {
      const k = easeOut(t / 2.6);
      const x = lerp(x0, x1, k);
      const z = lerp(z0, z1, k);
      boy.visible = true;
      walker.visible = false;
      boy.position.set(x, hillY(x, z) + 0.017, z);
      boy.rotation.set(-k * 14, Math.atan2(x1 - x0, z1 - z0) + RIGHT, 0);
    } else if (t < 3.2) {
      boy.visible = false;
      walker.visible = true;
      walker.position.set(x1, hillY(x1, z1), z1);
      walker.rotation.set(0, Math.PI, Math.sin(t * 20) * 0.08 * (3.2 - t));
    } else {
      const k = smooth((t - 3.2) / 3.6);
      const x = lerp(x1, x0, k);
      const z = lerp(z1, z0, k);
      boy.visible = false;
      walker.visible = true;
      walker.position.set(x, hillY(x, z) + Math.abs(Math.sin(t * 9)) * 0.004, z);
      walker.rotation.set(0, Math.atan2(x0 - x1, z0 - z1), 0);
    }
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * Kenwood House from the south: a white stucco villa, its middle a pediment on four giant
 * pilasters, a wing either side with tall arched windows (the library, the orangery), a balustrade
 * and urns on the skyline, a terrace before it, a bronze reclining figure on the lawn, and the
 * gardener mowing stripes to and fro.
 */
export function nxKenwood() {
  const g = group();
  const add = (...m) => g.add(...m);
  const CW = 0.24;
  const CH = 0.2;
  const CD = 0.15;
  // the terrace
  add(blk(0.66, 0.012, 0.22, K.stuccoShade, 0, 0, 0.02));
  add(blk(0.64, 0.004, 0.06, K.sand, 0, 0.012, 0.1, FLAT));
  // middle block
  const mid = group(0, 0.012, 0);
  mid.add(blk(CW - 0.004, CH, 0.135, K.stucco, 0, 0, -0.0175));
  for (const sx of [-1, 1]) mid.add(blk(0.006, CH, 0.018, K.stucco, sx * (CW / 2 - 0.003), 0, 0.056));
  const front = group(0, 0, CD / 2 - 0.01 + 0.0101);
  const holes = openings(CW - 0.02, 5, 3, { y: 0.03, pitch: 0.058, wide: 0.022, tall: 0.03, margin: 0.02 });
  front.add(...skin(CW, CH, holes, K.stucco, { t: 0.008 }));
  mid.add(front);
  // giant pilasters and the pediment
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.04;
    mid.add(blk(0.014, CH - 0.03, 0.008, K.white, x, 0.012, 0.069));
    mid.add(box(0.02, 0.008, 0.012, K.white, x, CH - 0.014, 0.069));
  }
  mid.add(...cornice(CW, CD, CH - 0.01, K.white, { z: -0.01, steps: 2, out: 0.008 }));
  const ped = new THREE.Shape();
  ped.moveTo(-0.09, 0);
  ped.lineTo(0.09, 0);
  ped.lineTo(0, 0.05);
  ped.closePath();
  const pedGeo = geo('nxKenwoodPed', () => new THREE.ExtrudeGeometry(ped, { depth: 0.02, bevelEnabled: false }));
  mid.add(P(pedGeo, K.white, 0, CH + 0.012, CD / 2 - 0.016));
  mid.add(P(G.cyl(0.012, 0.012, 0.004, 10), K.stuccoShade, 0, CH + 0.03, CD / 2 + 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  // the doorway on its steps, a fanlight over it
  mid.add(box(0.03, 0.044, 0.004, K.night, 0, 0.022, 0.066, FLAT));
  mid.add(P(G.cyl(0.015, 0.015, 0.004, 8, Math.PI), K.window, 0, 0.044, 0.066, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 3; i++) mid.add(blk(0.06 - i * 0.012, 0.004, 0.02 - i * 0.004, K.stuccoShade, 0, -0.012 + i * 0.004 + 0.012, CD / 2 + 0.012 - i * 0.004));
  // hipped slate roof, chimneys
  mid.add(P(frustum(CW - 0.01, CD - 0.02, CW - 0.12, 0.03, 0.05), K.slate, 0, CH + 0.016, -0.01));
  for (const sx of [-1, 1]) {
    mid.add(blk(0.024, 0.06, 0.018, K.stuccoShade, sx * 0.07, CH + 0.016, -0.04));
    mid.add(blk(0.03, 0.006, 0.022, K.white, sx * 0.07, CH + 0.074, -0.04));
    for (const p of [-1, 1]) mid.add(cyl(0.004, 0.004, 0.012, 5, '#c9573d', sx * 0.07 + p * 0.007, CH + 0.08, -0.04, FLAT));
  }
  add(mid);
  // the two wings: tall arched windows, balustrade with urns, a pedimented end pavilion
  for (const sx of [-1, 1]) {
    const WW = 0.2;
    const WH = 0.14;
    const wing = group(sx * (CW / 2 + WW / 2 - 0.005), 0.012, -0.01);
    wing.add(blk(WW - 0.004, WH, 0.104, K.stuccoShade, 0, 0, -0.018));
    for (const ex of [-1, 1]) wing.add(blk(0.006, WH, 0.02, K.stucco, ex * (WW / 2 - 0.003), 0, 0.042));
    const wf = group(0, 0, (CD - 0.03) / 2 - 0.01 + 0.0101);
    const arched = [];
    for (let i = 0; i < 4; i++) arched.push([mm((i - 1.5) * 0.044), 0.022, 0.024, 0.06, 1]);
    wf.add(...skin(WW, WH, arched, K.stucco, { t: 0.008, dark: sx < 0 ? '#3f6a5a' : K.window }));
    wing.add(wf);
    // pilasters between the arches
    for (let i = 0; i < 5; i++) wing.add(blk(0.008, WH - 0.02, 0.006, K.white, (i - 2) * 0.044, 0.004, (CD - 0.03) / 2 - 0.006));
    wing.add(...cornice(WW, CD - 0.03, WH - 0.006, K.white, { z: -0.01, steps: 1, out: 0.006 }));
    // balustrade on the roof edge
    const bz = (CD - 0.03) / 2 - 0.01;
    wing.add(blk(WW, 0.004, 0.012, K.white, 0, WH + 0.006, bz));
    wing.add(blk(WW, 0.004, 0.012, K.white, 0, WH + 0.026, bz));
    for (let i = 0; i < 12; i++) wing.add(cyl(0.003, 0.0035, 0.016, 5, K.white, (i - 5.5) * 0.016, WH + 0.01, bz, FLAT));
    for (const ux of [-0.09, 0.09]) wing.add(P(turned([[0, 0], [0.008, 0], [0.004, 0.008], [0.011, 0.016], [0.006, 0.026], [0, 0.03]], 6), K.white, ux, WH + 0.03, bz));
    wing.add(P(frustum(WW - 0.02, CD - 0.06, WW - 0.06, 0.03, 0.03), K.slateDark, 0, WH + 0.006, -0.02));
    // through one library window: a gilt frame on the far wall
    if (sx > 0) wing.add(box(0.014, 0.018, 0.003, gilt(), 0.022, 0.06, (CD - 0.03) / 2 - 0.0175, FLAT));
    if (sx < 0) {
      // the orangery's orange trees in tubs before it
      for (const ox of [-0.066, 0.066]) {
        wing.add(blk(0.018, 0.018, 0.018, K.white, ox, 0, CD / 2 + 0.01));
        wing.add(cyl(0.002, 0.002, 0.02, 4, K.barkDark, ox, 0.018, CD / 2 + 0.01, FLAT));
        wing.add(ball(0.02, K.leafDark, ox, 0.048, CD / 2 + 0.01));
        for (const [a, b] of [[0.01, 0.012], [-0.012, 0.006], [0.004, -0.014]]) wing.add(ball(0.004, '#ff9a3c', ox + a, 0.05, CD / 2 + 0.01 + b + 0.004, FLAT, 4, 3));
      }
    }
    add(wing);
  }
  // the lawn in front: mown stripes
  for (let i = 0; i < 6; i++) add(blk(0.09, 0.003, 0.15, i % 2 ? K.grassLight : '#7fd062', mm((i - 2.5) * 0.09), 0, 0.22, FLAT));
  // the bronze reclining figure: two pierced pieces in green patina on a low plinth
  const fx = -0.2;
  const fz = 0.25;
  add(blk(0.08, 0.016, 0.045, K.stuccoDark, fx, 0, fz));
  add(P(G.tor(0.016, 0.009, 6, 10), '#4f8a6e', fx - 0.018, 0.034, fz, { r: [0, 0.3, 0.2], s: [1, 1.2, 1] }));
  add(P(bar([[fx + 0.004, 0.018, fz], [fx + 0.016, 0.04, fz + 0.004], [fx + 0.032, 0.036, fz], [fx + 0.036, 0.018, fz - 0.004]], 0.009, { sides: 6 }), '#5f9a7e'));
  add(ball(0.009, '#4f8a6e', fx + 0.016, 0.046, fz + 0.002));
  // the gardener and his mower
  const mower = fuse('nxMower', () => [
    ...personParts('#2f8f4a', { head: SKIN[1], hat: '#ffcb47' }).map((m) => m),
    box(0.03, 0.012, 0.024, K.red, 0, 0.006, 0.05),
    beam([0, 0.06, 0.014], [0, 0.016, 0.044], 0.004, K.iron),
    box(0.03, 0.02, 0.016, '#9fd98a', 0, 0.014, 0.034),
  ]);
  mower.scale.setScalar(0.5);
  add(mower);
  g.userData.tick = (env, ph = 0) => {
    const t = (env.t * 0.18 + ph) % 2;
    const leg = t < 1 ? t : 2 - t;
    const x = lerp(0.04, 0.27, leg);
    mower.position.set(x, 0.003, t < 1 ? 0.15 : 0.29);
    mower.rotation.y = t < 1 ? RIGHT : -RIGHT;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * An old oak: a short fat trunk flaring into its roots, crooked limbs and a broad crown of three
 * greens. By seed a rope swing with a tyre, a hollow where an owl blinks out, or a seat round the
 * trunk with somebody reading.
 */
export function nxOldOak({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 7 + 3);
  const kind = (seed | 0) % 3;
  const k = 1.25 + Q() * 0.25;
  const tints = [[K.oak, K.oakLight, K.leafDark], [K.oakOlive, K.oak, '#4aa64f'], [K.leafDark, K.oakLight, K.oakOlive]][kind];
  g.add(P(turned([[0.05, 0], [0.034, 0.012], [0.026, 0.04], [0.024, 0.09], [0.03, 0.12], [0, 0.13]].map(([r, y]) => [mm(r * k), mm(y * k)]), 7), K.bark));
  // roots
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Q();
    g.add(rod([0, 0.012, 0], [Math.sin(a) * 0.06 * k, 0.002, Math.cos(a) * 0.06 * k], 0.01, K.barkDark, 4, undefined, 0.004));
  }
  // limbs and the crown
  const limbs = 4;
  const tops = [];
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * TAU + Q() * 0.8;
    const reach = (0.08 + Q() * 0.04) * k;
    const top = [Math.sin(a) * reach, (0.2 + Q() * 0.06) * k, Math.cos(a) * reach * 0.85];
    const elbow = [top[0] * 0.45 + (Q() - 0.5) * 0.02, 0.15 * k, top[2] * 0.45];
    g.add(rod([0, 0.11 * k, 0], elbow, 0.014, K.bark, 5, undefined, 0.01));
    g.add(rod(elbow, top, 0.01, K.barkDark, 5, undefined, 0.006));
    tops.push(top);
  }
  for (let i = 0; i < limbs; i++) {
    const [x, y, z] = tops[i];
    g.add(P(G.ico(mm((0.075 + Q() * 0.02) * k), 1), tints[i % 3], x, y + 0.02 * k, z, { s: [1.15, 0.8, 1.05] }));
  }
  g.add(P(G.ico(mm(0.09 * k), 1), tints[1], 0, 0.3 * k, 0, { s: [1.2, 0.75, 1.1] }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 1;
    g.add(P(G.ico(mm(0.05 * k), 0), tints[(i + 2) % 3], Math.sin(a) * 0.12 * k, 0.24 * k, Math.cos(a) * 0.1 * k, { s: [1.1, 0.8, 1] }));
  }
  // acorns? a few lighter leaf tips to break the outline
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    g.add(P(G.ico(0.018, 0), K.leafLight, Math.sin(a) * 0.15 * k, 0.26 * k + (i % 2) * 0.03, Math.cos(a) * 0.13 * k, FLAT));
  }
  if (kind === 0) {
    // the rope swing from the limb toward +x
    const limb = tops.reduce((best, p) => (p[2] > best[2] ? p : best), tops[0]);
    const hang = [limb[0] * 0.8, limb[1] - 0.02, limb[2] * 0.8];
    const swing = live(group(hang[0], hang[1], hang[2]));
    const rope = 0.17 * k;
    swing.add(box(0.002, rope, 0.002, K.cream, 0, -rope / 2, 0, FLAT));
    swing.add(P(G.tor(0.018, 0.007, 5, 10), '#2b2733', 0, -rope - 0.012, 0, { r: [0, 0, 0] }));
    const kid = group(0, -rope - 0.03, 0, ...sitterParts('#ff8fb0', { head: SKIN[0] }));
    kid.scale.setScalar(0.5);
    swing.add(kid);
    g.add(swing);
    g.userData.tick = (env, ph = 0) => {
      swing.rotation.x = Math.sin(env.t * 2.4 + ph * 3) * 0.32;
    };
  } else if (kind === 1) {
    // a hollow, and the owl in it
    g.add(P(G.sph(0.016, 7, 5), K.night, 0, 0.085 * k, 0.022 * k, { s: [0.8, 1.1, 0.4], noCast: true }));
    const owl = live(group(0, 0.08 * k, 0.024 * k));
    owl.add(ball(0.011, '#a8734c', 0, 0.004, 0, FLAT), ball(0.0045, '#ffe08a', -0.005, 0.008, 0.008, FLAT, 5, 4), ball(0.0045, '#ffe08a', 0.005, 0.008, 0.008, FLAT, 5, 4));
    owl.add(P(G.cone(0.003, 0.006, 4), '#ffab3a', 0, 0.003, 0.011, { r: [RIGHT, 0, 0], noCast: true }));
    const lids = live(box(0.02, 0.006, 0.003, '#855638', 0, 0.008, 0.0105, FLAT));
    owl.add(lids);
    g.add(owl);
    g.userData.tick = (env, ph = 0) => {
      const t = (env.t + ph * 5) % 4;
      lids.visible = t < 0.15;
      owl.rotation.y = Math.sin(env.t * 0.5 + ph) * 0.6;
    };
  } else {
    // the seat round the trunk, and a reader on it
    g.add(cyl(0.07 * k, 0.07 * k, 0.006, 8, K.woodLight, 0, 0.03, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.add(blk(0.005, 0.03, 0.005, K.woodDark, Math.sin(a) * 0.064 * k, 0, Math.cos(a) * 0.064 * k, FLAT));
    }
    const reader = group(0.02, 0.034, 0.07 * k, ...sitterParts('#9f7ae0', { head: SKIN[1], hat: '#3b4a6b' }));
    reader.scale.setScalar(0.62);
    reader.add(box(0.03, 0.022, 0.004, '#fffaf0', 0, 0.06, 0.03, { r: [-0.5, 0, 0], noCast: true }));
    g.add(reader);
  }
  return g;
}

/**
 * The men's pond's diving stage, from the bank out over the water (+z): a deck on piles, a high
 * board and a springboard, a ladder down, the lifeguard's green hut with a life ring, and a diver
 * who goes off the top board every few seconds.
 */
export function nxDivingStage() {
  const g = group();
  const add = (...m) => g.add(...m);
  const DW = 0.26;
  const D0 = -0.02;
  const D1 = 0.12;
  const DY = -0.02;
  // deck and piles
  add(box(DW, 0.008, D1 - D0, K.woodLight, 0, DY, (D0 + D1) / 2));
  for (let i = 0; i < 7; i++) add(box(0.002, 0.009, D1 - D0, K.wood, mm((i - 3) * 0.036), DY + 0.0005, (D0 + D1) / 2, FLAT));
  for (const x of [-DW / 2 + 0.01, 0, DW / 2 - 0.01]) for (const z of [0.02, D1 - 0.01]) add(cyl(0.006, 0.006, 0.08, 6, K.woodDark, x, WATER - 0.02, z));
  // rails at the sides
  for (const sx of [-1, 1]) add(...railing(D1 - D0, 0.03, K.white, { x: 0, y: DY + 0.004, z: 0, pitch: 0.03 }).map((m) => {
    const w = group(sx * (DW / 2 - 0.003), 0, (D0 + D1) / 2);
    w.rotation.y = RIGHT;
    w.add(m);
    return w;
  }));
  // the diving tower at the front: two posts, a high board, a springboard below
  const TX = 0.06;
  const TH = 0.15;
  for (const sx of [-1, 1]) add(blk(0.008, TH, 0.008, K.white, TX + sx * 0.022, DY, D1 - 0.016));
  add(box(0.06, 0.006, 0.05, K.white, TX, DY + TH, D1 - 0.004));
  add(box(0.028, 0.004, 0.06, '#2fb8a8', TX, DY + TH + 0.004, D1 + 0.03));
  for (let i = 0; i < 6; i++) add(box(0.03, 0.003, 0.006, K.white, TX + 0.026, DY + 0.02 + i * 0.022, D1 - 0.02, FLAT));
  for (const sx of [-1, 1]) add(blk(0.003, TH, 0.003, K.white, TX + 0.026 + sx * 0.014, DY, D1 - 0.02, FLAT));
  add(...railing(0.06, 0.03, K.white, { x: TX, y: DY + TH + 0.003, z: D1 - 0.028 }));
  add(box(0.024, 0.004, 0.07, '#ffcb47', -0.05, DY + 0.016, D1 + 0.03, { r: [0.08, 0, 0] }));
  add(blk(0.016, 0.016, 0.012, K.white, -0.05, DY, D1 - 0.004));
  // the ladder into the water
  for (const sx of [-1, 1]) add(beam([-0.1 + sx * 0.012, DY + 0.03, D1 - 0.002], [-0.1 + sx * 0.012, WATER - 0.02, D1 + 0.012], 0.003, '#c9c4bc', FLAT));
  for (let i = 0; i < 4; i++) add(box(0.024, 0.003, 0.003, '#c9c4bc', -0.1, DY - 0.006 - i * 0.022, D1 + 0.003 + i * 0.003, FLAT));
  // the lifeguard's hut on the bank, a ring on its wall, a bench and towels
  add(blk(0.09, 0.07, 0.06, K.hut, -0.06, DY, -0.07));
  for (let i = 0; i < 6; i++) add(box(0.092, 0.002, 0.062, K.hutDark, -0.06, DY + 0.008 + i * 0.011, -0.07, FLAT));
  add(P(ridgeRoof(0.07, 0.11, 0.035), '#c9573d', -0.06, DY + 0.07, -0.07, { r: [0, RIGHT, 0] }));
  add(box(0.024, 0.044, 0.003, K.white, -0.06, DY + 0.022, -0.039, FLAT));
  add(P(G.tor(0.012, 0.004, 5, 10), K.red, -0.026, DY + 0.045, -0.039, FLAT));
  for (let i = 0; i < 4; i++) add(P(G.tor(0.012, 0.0042, 5, 2, Math.PI / 4), K.white, -0.026, DY + 0.045, -0.0385, { r: [0, 0, i * RIGHT], noCast: true }));
  add(...benchParts(0.07, -0.06, 0, K.woodLight).map((m) => (m.position.y += DY, m)));
  add(box(0.03, 0.004, 0.016, K.blue, 0.05, DY + 0.031, -0.06, FLAT), box(0.028, 0.004, 0.016, K.yellow, 0.085, DY + 0.031, -0.062, FLAT));
  // the lifeguard on her high chair
  add(blk(0.004, 0.06, 0.004, K.white, 0.115, DY, D1 - 0.02), blk(0.004, 0.06, 0.004, K.white, 0.115, DY, D1 - 0.05));
  add(box(0.03, 0.004, 0.034, K.white, 0.115, DY + 0.06, D1 - 0.035));
  const guard = group(0.115, DY + 0.062, D1 - 0.04, ...sitterParts(K.red, { head: SKIN[1], hat: '#ffcb47' }));
  guard.scale.setScalar(0.55);
  add(guard);
  // the diver: up on the board, then off it into the water, then gone under for a while
  const diver = fuse('nxDiver', () => [
    P(G.cyl(0.012, 0.016, 0.058, 6), '#2b2733', 0, 0.029, 0),
    P(G.sph(0.016, 7, 5), SKIN[0], 0, 0.074, 0),
    P(G.sph(0.0165, 7, 4), '#e4483c', 0, 0.078, 0, { s: [1, 0.7, 1] }),
    box(0.008, 0.05, 0.008, SKIN[0], -0.016, 0.07, 0, { r: [0, 0, -0.25] }),
    box(0.008, 0.05, 0.008, SKIN[0], 0.016, 0.07, 0, { r: [0, 0, 0.25] }),
  ]);
  const splash = burst('nxDiveSplash', WATER_DROPS, 0.12);
  const ring = live(P(G.tor(1, 0.06, 3, 16), '#e9f8ff', 0, WATER + 0.002, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(diver, splash, ring);
  const BOARD = [TX, DY + TH + 0.006, D1 + 0.05];
  const SPLASH = [TX, WATER, D1 + 0.17];
  g.userData.tick = (env, ph = 0) => {
    const t = (env.t + ph * 6) % 6.5;
    ring.visible = false;
    ring.scale.setScalar(0.01);
    splash.visible = false;
    splash.scale.setScalar(0.01);
    if (t < 1.6) {
      // poised on the end of the board, a little bounce
      diver.visible = true;
      diver.position.set(BOARD[0], BOARD[1] + Math.max(0, Math.sin(t * 6)) * 0.008 * (t > 0.8 ? 1 : 0), BOARD[2] - 0.01);
      diver.rotation.set(0, 0, 0);
    } else if (t < 2.4) {
      // the dive: up, over and head first into the water
      const k = (t - 1.6) / 0.8;
      diver.visible = true;
      const y = lerp(BOARD[1], SPLASH[1] - 0.06, k * k) + Math.sin(k * Math.PI) * 0.05;
      diver.position.set(BOARD[0], y, lerp(BOARD[2] - 0.01, SPLASH[2], k));
      diver.rotation.set(Math.min(Math.PI, k * Math.PI * 1.05), 0, 0);
      if (diver.position.y < WATER + 0.02 && k > 0.6) diver.visible = false;
    } else {
      diver.visible = false;
      const k = (t - 2.4) / 1.4;
      burstPose(splash, k, SPLASH[0], SPLASH[1], SPLASH[2], { size: 0.06, height: 0.06 });
      if (t < 5) {
        ring.visible = true;
        const r = 0.012 + (t - 2.4) * 0.03;
        ring.position.set(SPLASH[0], WATER + 0.002, SPLASH[2]);
        ring.scale.set(r, r, Math.min(r, 0.05));
      }
    }
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** Swimmers in the bathing pond: capped heads and shoulders doing breaststroke round slow loops, a pair stopped to talk. */
export function nxSwimmers({ n = 4, seed = 1, rx = 0.12, rz = 0.07 } = {}) {
  const g = group();
  const Q = rng(seed * 5 + 1);
  const caps = [K.red, K.yellow, K.white, K.blue, K.pink, K.teal];
  const list = [];
  for (let i = 0; i < n; i++) {
    const cap = caps[(i + seed) % caps.length];
    const skin = SKIN[(i + seed) % 3];
    const s = fuse(`nxSwimmer|${cap}|${skin}`, () => [
      P(G.sph(1, 7, 4), skin, 0, 0.002, -0.012, { s: [0.016, 0.008, 0.026] }),
      P(G.sph(0.013, 7, 5), skin, 0, 0.01, 0.012),
      P(G.sph(0.0135, 7, 4), cap, 0, 0.014, 0.012, { s: [1, 0.75, 1] }),
    ]);
    const arms = live(group());
    for (const sx of [-1, 1]) arms.add(box(0.03, 0.004, 0.007, skin, sx * 0.018, 0.0, 0.004, { r: [0, sx * 0.5, 0], noCast: true }));
    s.add(arms);
    const ripple = P(G.tor(0.022, 0.0025, 3, 12), '#e9f8ff', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true });
    s.add(ripple);
    g.add(s);
    list.push({ s, arms, a0: Q() * TAU, sp: (0.12 + Q() * 0.1) * (i % 2 ? -1 : 1), r: 0.5 + Q() * 0.5, chat: i === n - 1 });
  }
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 3;
    for (const o of list) {
      const a = o.a0 + (o.chat ? Math.sin(t * 0.2) * 0.1 : t * o.sp);
      o.s.position.set(Math.cos(a) * rx * o.r, 0.002 + Math.sin(t * 2 + o.a0) * 0.002, Math.sin(a) * rz * o.r);
      o.s.rotation.y = o.chat ? o.a0 : -a + (o.sp > 0 ? Math.PI : 0);
      const stroke = Math.sin(t * 3 + o.a0);
      o.arms.scale.set(o.chat ? 0.4 : 0.6 + stroke * 0.4, 1, 1);
    }
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}
nxSwimmers.level = 'water';

/**
 * The helter-skelter at the fair on the lower fields: a striped tower, its slide wound three
 * times round it, a striped cone of a roof with a pennant, and riders coming down on their mats.
 */
export function nxHelterSkelter({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.05;
  const H = 0.32;
  const bands = 8;
  const tones = seed % 2 ? [K.red, K.cream] : [K.blue, K.cream];
  add(cyl(R + 0.01, R + 0.014, 0.012, 8, K.woodDark, 0, 0, 0));
  for (let i = 0; i < bands; i++) add(cyl(R - i * 0.002, R - i * 0.002 + 0.002, H / bands, 8, tones[i % 2], 0, 0.012 + (i * H) / bands, 0));
  // little windows up the tower
  for (let i = 1; i < 4; i++) {
    const a = i * 2.1;
    add(box(0.012, 0.018, 0.004, K.night, Math.sin(a) * (R - i * 0.005 + 0.001), 0.06 + i * 0.07, Math.cos(a) * (R - i * 0.005 + 0.001), { r: [0, a, 0], noCast: true }));
  }
  // the gallery and the roof
  add(cyl(R + 0.012, R + 0.004, 0.01, 8, K.yellow, 0, H + 0.012, 0));
  add(...gores(0.002, R + 0.02, 0.12, 8, [K.red, K.yellow], H + 0.022, 1));
  add(cyl(0.004, 0.004, 0.06, 5, K.iron, 0, H + 0.13, 0, FLAT));
  const flag = live(group(0, H + 0.18, 0));
  flag.add(P(polySlab([[0, 0], [0.05, 0.008], [0, 0.018]], 0, 0.002), K.teal, 0.002, -0.01, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(flag);
  // the slide: three turns down
  const turns = 2.6;
  const top = H - 0.02;
  const foot = 0.03;
  const slideAt = (u) => {
    const a = u * turns * TAU;
    const y = lerp(top, foot, u);
    const r = R + 0.03;
    return [Math.sin(a) * r, y, Math.cos(a) * r, a];
  };
  const pts = [];
  for (let i = 0; i <= 60; i++) {
    const [x, y, z] = slideAt(i / 60);
    pts.push([mm(x), mm(y), mm(z)]);
  }
  add(P(bar(pts, 0.012, { sides: 6, seg: 180 }), K.yellow));
  const rail = pts.map(([x, y, z]) => {
    const r = Math.hypot(x, z);
    return [mm((x / r) * (r + 0.012)), mm(y + 0.01), mm((z / r) * (r + 0.012))];
  });
  add(P(bar(rail, 0.0025, { sides: 4, seg: 180 }), K.red, 0, 0, 0, FLAT));
  // brackets from slide to tower
  for (let i = 1; i < 10; i++) {
    const [x, y, z] = slideAt(i / 10);
    add(beam([x * 0.6, y - 0.012, z * 0.6], [x, y - 0.01, z], 0.004, K.woodDark, FLAT));
  }
  // the run-out at the foot, the ticket booth, the door
  const [ex, , ez, ea] = slideAt(1);
  add(box(0.03, 0.006, 0.07, K.yellow, ex + Math.cos(ea) * 0.03, 0.018, ez - Math.sin(ea) * 0.03, { r: [0, ea + RIGHT, 0] }));
  add(box(0.018, 0.03, 0.004, K.night, 0, 0.012 + 0.015, R + 0.001, FLAT));
  add(blk(0.04, 0.05, 0.03, K.cream, -0.09, 0, 0.05));
  add(P(ridgeRoof(0.05, 0.04, 0.02), K.red, -0.09, 0.05, 0.05));
  add(box(0.02, 0.016, 0.004, K.night, -0.09, 0.03, 0.066, FLAT));
  // a stack of mats by the door
  for (let i = 0; i < 3; i++) add(box(0.03, 0.004, 0.02, ['#9f6a3a', '#c98a52', '#8a5a34'][i], 0.04, 0.002 + i * 0.004, 0.07, { r: [0, i * 0.3, 0], noCast: true }));
  // two riders on mats, one behind the other
  const riders = [K.pink, K.teal].map((c, i) => {
    const r = fuse(`nxSlider|${c}`, () => [
      box(0.024, 0.003, 0.034, '#b9773f', 0, 0, 0),
      ...sitterParts(c, { head: SKIN[i] }).map((m) => {
        m.position.y += 0.002;
        return m;
      }),
    ]);
    r.scale.setScalar(0.6);
    add(r);
    return r;
  });
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 3 + ph) * 0.3;
    riders.forEach((r, i) => {
      const u = ((env.t + ph * 4) * 0.22 + i * 0.5) % 1;
      const [x, y, z, a] = slideAt(u);
      r.position.set(x, y + 0.008, z);
      r.rotation.set(0, a + RIGHT, 0);
      r.visible = u > 0.02 && u < 0.98;
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * The swingboats: a striped A-frame with two little boats on rods, swung high by the people in
 * them pulling on their ropes, and a coconut shy beside it with one coconut always about to fall.
 */
export function nxSwingBoats({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const H = 0.2;
  const W = 0.18;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) add(beam([sx * W / 2, 0, sz * 0.06], [sx * W / 2, H, 0], 0.008, sz > 0 ? K.red : K.cream));
  }
  add(rod([-W / 2 - 0.01, H, 0], [W / 2 + 0.01, H, 0], 0.007, K.yellow, 8));
  for (const sx of [-1, 1]) add(ball(0.01, K.gold, sx * (W / 2 + 0.012), H, 0, FLAT));
  const boats = [[-0.04, K.blue, K.yellow], [0.045, K.teal, K.pink]].map(([x, hull, trim], i) => {
    const sw = live(group(x, H, 0));
    const L = 0.15;
    for (const sz of [-1, 1]) sw.add(box(0.003, L, 0.003, K.iron, 0, -L / 2, sz * 0.016, FLAT));
    sw.add(P(turned([[0, 0], [0.012, 0.002], [0.02, 0.016], [0.02, 0.022]], 8), hull, 0, -L - 0.012, 0, { s: [1, 1, 2.6] }));
    sw.add(box(0.044, 0.004, 0.004, trim, 0, -L + 0.012, 0, FLAT));
    for (const sz of [-1, 1]) {
      const p = group(0, -L - 0.004, sz * 0.03, ...sitterParts(i ? '#ffcb47' : '#e4483c', { head: SKIN[(i + (sz > 0 ? 1 : 0)) % 3] }));
      p.rotation.y = sz > 0 ? Math.PI : 0;
      p.scale.setScalar(0.5);
      sw.add(p);
    }
    add(sw);
    return sw;
  });
  // the coconut shy
  const cx = 0.0;
  const cz = 0.16;
  add(blk(0.16, 0.012, 0.05, K.woodDark, cx, 0, cz));
  for (let i = 0; i < 5; i++) {
    const x = cx + (i - 2) * 0.03;
    add(blk(0.003, 0.05, 0.003, K.woodLight, x, 0.012, cz, FLAT));
    add(box(0.01, 0.003, 0.01, K.yellow, x, 0.063, cz, FLAT));
    if (i !== 3) add(ball(0.009, '#7a5236', x, 0.073, cz, undefined, 6, 4));
  }
  const nut = live(ball(0.009, '#7a5236', cx + 0.03, 0.073, cz, undefined, 6, 4));
  add(nut);
  // striped back cloth on two posts
  for (const sx of [-1, 1]) add(blk(0.004, 0.11, 0.004, K.iron, cx + sx * 0.085, 0, cz - 0.03, FLAT));
  for (let i = 0; i < 6; i++) add(box(0.028, 0.06, 0.002, i % 2 ? K.red : K.cream, cx + (i - 2.5) * 0.028, 0.08, cz - 0.03, FLAT));
  const thrower = group(cx + 0.02, 0, cz + 0.13, ...personParts('#3a6fd4', { head: SKIN[seed % 3] }));
  thrower.scale.setScalar(0.62);
  thrower.rotation.y = Math.PI;
  add(thrower);
  const throwBall = live(ball(0.005, K.white, 0, 0, 0, FLAT, 5, 4));
  add(throwBall);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph * 2;
    boats.forEach((b, i) => {
      b.rotation.x = Math.sin(t * 1.9 + i * 2.2) * (0.55 + i * 0.15);
    });
    const c = (t % 4) / 4;
    // the ball flies from the hand to the coconut; the coconut rocks, and sometimes it topples
    const k = clamp01(c / 0.3);
    throwBall.visible = c < 0.3;
    throwBall.position.set(lerp(cx + 0.02, cx + 0.03, k), 0.1 + Math.sin(k * Math.PI) * 0.03 - k * 0.02, lerp(cz + 0.12, cz + 0.004, k));
    const knock = c > 0.3 ? hump(c, 0.3, 0.55) : 0;
    nut.rotation.z = knock * 0.6;
    nut.position.x = cx + 0.03 + knock * 0.004;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** A string of bunting along X between two poles, flags of six colours. */
export function nxBunting({ length = 0.6, seed = 1 } = {}) {
  const g = group();
  const tints = [K.red, K.yellow, K.blue, K.white, K.teal, K.pink];
  const H = 0.17;
  for (const sx of [-1, 1]) {
    g.add(blk(0.006, H + 0.01, 0.005, K.white, (sx * length) / 2, 0, 0, FLAT));
    g.add(ball(0.006, K.gold, (sx * length) / 2, H + 0.012, 0, FLAT, 5, 4));
  }
  const n = Math.round(length / 0.034);
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12 - 0.5) * length;
    pts.push([mm(x), mm(H - Math.sin((i / 12) * Math.PI) * 0.03), 0]);
  }
  g.add(P(bar(pts, 0.0012, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
  for (let i = 1; i < n; i++) {
    const u = i / n;
    const x = (u - 0.5) * length;
    const y = H - Math.sin(u * Math.PI) * 0.03;
    g.add(P(G.cone(0.013, 0.032, 3), tints[(i + seed) % tints.length], mm(x), mm(y - 0.016), 0, { r: [Math.PI, 0, 0], s: [1, 1, 0.3], noCast: true }));
  }
  return g;
}

/**
 * The City far off, seen from the top of the hill: a toy skyline on a hazy strip, in the lilacs
 * and blues of distance: St Paul's, the Shard, the Gherkin, the Walkie-Talkie, the Post Office
 * tower, Canary Wharf, a crane or two, and a tiny balloon drifting over it all.
 */
export function nxToySkyline({ length = 0.7 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const haze = ['#c9c6ea', '#b6b5e0', '#d9d4f0', '#a9add9', '#bfc9ea'];
  const glass = glow('#d8eefa', '#a8d8f0', 0.2);
  add(P(slab(roundedRect(length, 0.1, 0.04), 0, 0.012), '#d6d2ea'));
  add(P(slab(roundedRect(length - 0.04, 0.06, 0.03), 0.012, 0.004), '#c6dcc0', 0, 0, 0.012));
  const L = length / 2;
  // low roofs all along, in two rows
  const Q = rng(17);
  for (let i = 0; i < 22; i++) {
    const x = -L + 0.03 + (i / 21) * (length - 0.06);
    const h = 0.012 + Q() * 0.03;
    add(blk(0.018 + Q() * 0.012, h, 0.016, haze[i % 5], mm(x), 0.012, i % 2 ? -0.02 : 0.004, FLAT));
  }
  // the Post Office tower
  const bt = -L + 0.07;
  add(cyl(0.008, 0.01, 0.12, 8, haze[3], bt, 0.012, -0.01));
  for (let i = 0; i < 3; i++) add(cyl(0.012, 0.012, 0.006, 8, '#e9e6f8', bt, 0.1 + i * 0.012, -0.01, FLAT));
  add(cyl(0.002, 0.003, 0.03, 4, haze[3], bt, 0.132, -0.01, FLAT));
  // St Paul's
  const sp = -L + 0.2;
  add(blk(0.07, 0.03, 0.04, haze[2], sp, 0.012, -0.005));
  add(cyl(0.02, 0.022, 0.024, 10, haze[0], sp, 0.042, -0.005));
  add(P(G.dome(0.021, 10, 5), '#a6b3dc', sp, 0.066, -0.005));
  add(cyl(0.004, 0.005, 0.014, 6, haze[2], sp, 0.086, -0.005));
  add(ball(0.004, gilt(), sp, 0.104, -0.005, FLAT, 5, 4));
  for (const sx of [-1, 1]) {
    add(blk(0.01, 0.03, 0.01, haze[2], sp + sx * 0.03, 0.042, 0.01));
    add(P(G.cone(0.007, 0.014, 6), haze[0], sp + sx * 0.03, 0.079, 0.01));
  }
  // the Gherkin
  const gk = -L + 0.33;
  add(P(turned([[0, 0], [0.014, 0], [0.019, 0.03], [0.018, 0.06], [0.01, 0.085], [0, 0.094]], 10), '#9fb6dc', gk, 0.012, -0.012));
  for (let i = 0; i < 5; i++) add(P(G.tor(0.0185 - Math.abs(i - 2) * 0.0015, 0.0012, 3, 10), '#7f95c8', gk, 0.03 + i * 0.012, -0.012, { r: [RIGHT, 0, 0.3], noCast: true }));
  // the Walkie-Talkie, fatter at the top
  const wt = -L + 0.4;
  add(P(frustum(0.026, 0.02, 0.036, 0.024, 0.07), haze[3], wt, 0.012, 0.0));
  add(P(frustum(0.036, 0.024, 0.03, 0.022, 0.008), glass, wt, 0.082, 0.0));
  // the Shard, tallest of all, at the south side of the river
  const sh = -L + 0.48;
  add(P(frustum(0.05, 0.04, 0.004, 0.004, 0.2), glass, sh, 0.012, 0.02));
  add(P(frustum(0.03, 0.026, 0.002, 0.002, 0.13, 0.004, 0), '#c6e0f2', sh - 0.006, 0.012, 0.024, FLAT));
  // the river between, a sliver of blue under the Shard
  add(box(length - 0.08, 0.002, 0.012, '#9fd3ec', 0, 0.0165, 0.035, FLAT));
  // Canary Wharf far to the east: the tower with its pyramid, two more
  const cw = L - 0.08;
  add(blk(0.026, 0.12, 0.026, haze[4], cw, 0.012, -0.01));
  add(P(frustum(0.026, 0.026, 0.002, 0.002, 0.02), '#e9e6f8', cw, 0.132, -0.01));
  add(blk(0.02, 0.09, 0.02, haze[1], cw + 0.032, 0.012, 0.0), blk(0.02, 0.1, 0.02, haze[3], cw - 0.032, 0.012, 0.004));
  // cranes
  for (const [x, a] of [[-L + 0.27, 0.4], [L - 0.17, -0.7]]) {
    add(blk(0.003, 0.1, 0.003, '#f0b44a', x, 0.012, -0.02, FLAT));
    add(box(0.07, 0.003, 0.003, '#f0b44a', x + Math.cos(a) * 0.02, 0.11, -0.02 - Math.sin(a) * 0.02, { r: [0, a, 0], noCast: true }));
  }
  // the balloon
  const balloon = live(group());
  for (let i = 0; i < 8; i++) balloon.add(P(G.gore(0.016, i, 8), i % 2 ? K.yellow : K.red, 0, 0.02, 0, { s: [1, 1.15, 1] }));
  balloon.add(box(0.008, 0.007, 0.008, K.woodDark, 0, -0.006, 0));
  add(balloon);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t * 0.05 + ph;
    const u = (t % 1);
    balloon.position.set(lerp(-L + 0.05, L - 0.05, u), 0.2 + Math.sin(env.t * 0.7) * 0.012, 0.0);
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ================================================================ F: Baker Street (the detective's table)

const D = {
  plaster: '#f4ecdc', plasterShade: '#ddd0b8', tweed: '#b98a52', tweedDark: '#8a6238', tweedLight: '#d8b27a', check: '#9a6c3e',
  brass: '#e0a83a', brassDark: '#b9832a', steel: '#d8dde6', steelDark: '#a9b0bf', leather: '#7a3f2a', ink: '#2b2733',
  paper: '#fbf3df', paperShade: '#eadfc4', wax: '#d6343c', violin: '#c8642a', violinDark: '#8e3f1c', violinLight: '#e08a42',
  ebony: '#2a2228', calabash: '#e7a64a', calabashDark: '#c9822e', meerschaum: '#fbf1dc', tobacco: '#8a5530', tobaccoDark: '#6a3f22',
  slipper: '#d6343c', slipperDark: '#a8202c', green: '#43c46a', greenDark: '#2b9a52', amber: '#ffb347', blueLiquid: '#4aa3e8',
  china: '#fbf8f2', chinaBlue: '#3f6fc4', tea: '#a8622e',
};
const glassMat = () => mat('#dff6ff', { transparent: true, opacity: 0.42, depthWrite: false });

/**
 * The subject of F: the plaster bust of the detective (the decoy from the empty house, with the
 * bullet's hole in the back of its head), wearing the deerstalker: a crown of tweed gores ruled
 * with a check, a peak before and behind, the ear flaps tied up over the top with a bow, and a
 * scarf of checked wool round the plaster shoulders, on a turned plinth.
 */
export function nxBust() {
  const g = group();
  const add = (...m) => g.add(...m);
  // plinth
  add(P(turned([[0, 0], [0.13, 0], [0.13, 0.016], [0.112, 0.026], [0.1, 0.03], [0.09, 0.07], [0.104, 0.08], [0.12, 0.09], [0.12, 0.1], [0, 0.1]], 12), D.plasterShade));
  // shoulders and chest
  const SY = 0.1;
  add(P(turned([[0.075, 0], [0.09, 0.012], [0.118, 0.05], [0.142, 0.09], [0.152, 0.108], [0.146, 0.12], [0.11, 0.13], [0.06, 0.136], [0, 0.138]], 16), D.plaster, 0, SY, 0, { s: [1.08, 1, 0.52] }));
  // the collarbones and the breastbone, so the plaster reads as a chest and not a vase
  for (const sx of [-1, 1]) add(P(bar([[sx * 0.03, SY + 0.128, 0.05], [sx * 0.1, SY + 0.118, 0.04]], 0.006, { sides: 5 }), D.plaster));
  add(box(0.012, 0.05, 0.006, D.plasterShade, 0, SY + 0.07, 0.072, { r: [-0.35, 0, 0], noCast: true }));
  // the cut edge of the bust, a little lip above the plinth
  add(P(G.tor(0.085, 0.006, 4, 16), D.plasterShade, 0, SY + 0.004, 0, { r: [RIGHT, 0, 0], s: [1, 0.58, 1], noCast: true }));
  // the scarf
  add(P(G.tor(0.058, 0.02, 6, 14), D.tweedDark, 0, SY + 0.135, 0.004, { r: [RIGHT + 0.12, 0, 0], s: [1, 0.85, 1] }));
  add(P(G.tor(0.058, 0.021, 6, 14, Math.PI * 0.6), D.check, 0, SY + 0.135, 0.004, { r: [RIGHT + 0.12, 0, 0.6], s: [1, 0.85, 1], noCast: true }));
  add(box(0.03, 0.08, 0.012, D.tweedDark, 0.03, SY + 0.09, 0.075, { r: [0.18, 0, -0.1] }));
  add(box(0.03, 0.006, 0.013, D.check, 0.03, SY + 0.07, 0.077, { r: [0.18, 0, -0.1], noCast: true }));
  add(box(0.03, 0.006, 0.013, D.check, 0.032, SY + 0.1, 0.073, { r: [0.18, 0, -0.1], noCast: true }));
  // neck and head: long face, high brow, a nose like a hawk's
  add(cyl(0.032, 0.036, 0.06, 10, D.plaster, 0, SY + 0.13, -0.004));
  const HY = SY + 0.235;
  add(P(G.sph(1, 14, 10), D.plaster, 0, HY, 0, { s: [0.06, 0.08, 0.068] }));
  add(P(G.sph(1, 10, 6), D.plaster, 0, HY - 0.05, 0.016, { s: [0.04, 0.035, 0.045] }));
  add(P(G.cone(0.016, 0.052, 5), D.plaster, 0, HY - 0.008, 0.072, { r: [RIGHT + 0.6, 0, 0] }));
  add(P(G.sph(1, 8, 5), D.plaster, 0, HY - 0.062, 0.05, { s: [0.022, 0.016, 0.016] }));
  add(box(0.09, 0.012, 0.02, D.plaster, 0, HY + 0.018, 0.054, { r: [0.25, 0, 0] }));
  for (const sx of [-1, 1]) {
    add(P(G.sph(1, 7, 5), D.plasterShade, sx * 0.024, HY + 0.004, 0.058, { s: [0.012, 0.006, 0.006], noCast: true }));
    add(P(G.sph(1, 7, 5), D.plaster, sx * 0.058, HY - 0.004, -0.004, { s: [0.012, 0.022, 0.016] }));
  }
  add(box(0.03, 0.003, 0.006, D.plasterShade, 0, HY - 0.04, 0.064, FLAT));
  // the bullet's hole, at the back
  add(P(G.cyl(0.007, 0.007, 0.004, 7), D.ink, 0.01, HY - 0.01, -0.066, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 4; i++) add(box(0.016, 0.002, 0.002, D.plasterShade, 0.01 + Math.cos(i * 1.6) * 0.012, HY - 0.01 + Math.sin(i * 1.6) * 0.012, -0.066, { r: [0, 0, i * 1.6], noCast: true }));
  // the deerstalker
  const hat = group(0, HY + 0.05, -0.008);
  hat.rotation.set(-0.12, 0.12, 0);
  hat.scale.setScalar(1.06);
  const CR = 0.074;
  for (let i = 0; i < 6; i++) hat.add(P(G.gore(CR, i, 6), i % 2 ? D.tweed : D.tweedLight, 0, 0, 0, { s: [1, 0.95, 1.1] }));
  hat.add(cyl(CR + 0.003, CR + 0.004, 0.022, 14, D.tweedDark, 0, -0.006, 0, { s: [1, 1, 1.1] }));
  for (let i = 0; i < 3; i++) {
    const a = 0.35 + i * 0.35;
    hat.add(P(G.tor(mm(CR * Math.cos(a) + 0.001), 0.0022, 3, 18), D.check, 0, CR * 0.95 * Math.sin(a), 0, { r: [RIGHT, 0, 0], s: [1, 1.1, 1], noCast: true }));
  }
  for (let i = 0; i < 6; i++) hat.add(P(G.tor(CR + 0.0015, 0.0018, 3, 12, Math.PI / 2), D.check, 0, 0, 0, { r: [0, (i * TAU) / 6 + 0.26, 0], s: [1, 0.95, 1.1], noCast: true }));
  hat.add(ball(0.009, D.tweedDark, 0, CR * 0.95, 0));
  // the peaks, front and back: half-ovals tipped down
  const peakGeo = polySlab(Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI;
    return [mm(Math.cos(a) * 0.066), mm(Math.sin(a) * 0.06)];
  }), 0, 0.006, true);
  for (const sz of [-1, 1]) {
    const peak = group(0, -0.004, sz * CR * 1.0);
    peak.rotation.set(0, sz > 0 ? 0 : Math.PI, 0);
    const tip = group();
    tip.rotation.x = 0.16;
    tip.add(P(peakGeo, sz > 0 ? D.tweed : D.tweedLight));
    tip.add(P(G.tor(0.044, 0.0018, 3, 10, Math.PI), D.check, 0, 0.0065, 0, { r: [-RIGHT, 0, 0], s: [1.3, 1.1, 1], noCast: true }));
    peak.add(tip);
    hat.add(peak);
  }
  // the ear flaps, folded up and tied over the crown with a bow
  for (const sx of [-1, 1]) {
    const flap = group(sx * (CR + 0.004), 0.016, 0);
    flap.rotation.z = sx * -0.42;
    flap.add(box(0.008, 0.05, 0.062, D.tweedLight, 0, 0, 0));
    flap.add(box(0.009, 0.004, 0.064, D.check, 0, -0.008, 0, FLAT), box(0.009, 0.004, 0.064, D.check, 0, 0.012, 0, FLAT));
    hat.add(flap);
    hat.add(P(bar([[sx * 0.068, 0.036, 0], [sx * 0.04, 0.066, 0.004], [sx * 0.01, 0.075, 0.004]], 0.0022, { sides: 4 }), D.ink, 0, 0, 0, FLAT));
    hat.add(P(G.tor(0.009, 0.0025, 4, 8), D.ink, sx * 0.01, 0.078, 0.004, { r: [0, 0, sx * 0.4] }));
  }
  add(hat);
  return g;
}

/** The pipe rack: a curved calabash with its meerschaum cup in front, two briars in the rack behind, a curl of smoke. */
export function nxPipe() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.2, 0.012, 0.06, D.leather, 0, 0, -0.04));
  for (const sx of [-1, 1]) add(blk(0.012, 0.07, 0.012, D.violinDark, sx * 0.09, 0.012, -0.05));
  add(blk(0.2, 0.012, 0.016, D.violinDark, 0, 0.074, -0.05));
  for (let i = 0; i < 2; i++) {
    const x = -0.04 + i * 0.08;
    add(P(turned([[0, 0], [0.014, 0], [0.017, 0.02], [0.015, 0.036], [0.012, 0.036], [0.012, 0.006], [0, 0.006]], 8), i ? '#6a3f22' : '#8a5530', x, 0.016, -0.035));
    add(rod([x, 0.03, -0.045], [x, 0.09, -0.056], 0.004, D.ebony, 5));
  }
  const pipe = group(0.01, 0, 0.05);
  pipe.rotation.y = -0.35;
  pipe.add(P(turned([[0, 0], [0.018, 0.004], [0.028, 0.02], [0.032, 0.04], [0.028, 0.058], [0.024, 0.066], [0, 0.066]], 10), D.calabash, 0.07, 0, 0, { r: [0, 0, -0.2] }));
  pipe.add(P(turned([[0, 0], [0.024, 0], [0.026, 0.012], [0.02, 0.014], [0.018, 0.004], [0, 0.004]], 10), D.meerschaum, 0.084, 0.064, 0, { r: [0, 0, -0.2] }));
  pipe.add(cyl(0.018, 0.018, 0.003, 10, D.tobaccoDark, 0.086, 0.072, 0, FLAT));
  pipe.add(P(G.tor(0.028, 0.0025, 4, 12), D.brass, 0.073, 0.03, 0, { r: [RIGHT, 0, -0.2], noCast: true }));
  pipe.add(P(bar([[0.058, 0.014, 0], [0.02, 0.008, 0], [-0.03, 0.014, 0], [-0.08, 0.034, 0], [-0.11, 0.04, 0]], 0.006, { sides: 6 }), D.calabashDark));
  pipe.add(P(bar([[-0.105, 0.039, 0], [-0.15, 0.046, 0]], 0.005, { sides: 6 }), D.ebony));
  pipe.add(P(G.tor(0.006, 0.0018, 3, 8), D.brass, -0.104, 0.039, 0, { r: [0, RIGHT, 0], noCast: true }));
  add(pipe);
  const smoke = [];
  for (let i = 0; i < 5; i++) {
    const p = live(ball(0.01, '#eeeaf2', 0, 0, 0, FLAT, 6, 4));
    p.raycast = () => {};
    add(p);
    smoke.push(p);
  }
  const cup = new THREE.Vector3(0.086, 0.075, 0).applyEuler(new THREE.Euler(0, -0.35, 0)).add(new THREE.Vector3(0.01, 0, 0.05));
  g.userData.tick = (env, ph = 0) => {
    smoke.forEach((p, i) => {
      const u = ((env.t + ph * 3) * 0.25 + i / smoke.length) % 1;
      p.position.set(cup.x + Math.sin(u * 7 + i) * 0.02 * u, cup.y + u * 0.2, cup.z + Math.cos(u * 5) * 0.012 * u);
      p.scale.setScalar(0.5 + u * 1.6 - u * u * 1.4);
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** The plaster cast of a boot print, the ruler laid by it, and the tape measure half unrolled. */
export function nxFootprintCast() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(slab(roundedRect(0.16, 0.3, 0.05), 0, 0.03), D.plaster, 0, 0, 0, { r: [0, 0.2, 0] }));
  const print = group(0, 0.03, 0);
  print.rotation.y = 0.2;
  print.add(P(G.sph(1, 10, 3), D.plasterShade, 0, 0, -0.035, { s: [0.042, 0.004, 0.07] }));
  print.add(P(G.sph(1, 10, 3), D.plasterShade, 0, 0, 0.08, { s: [0.034, 0.004, 0.032] }));
  for (let i = 0; i < 5; i++) print.add(box(0.06, 0.004, 0.006, '#c9bba0', 0, 0.002, -0.08 + i * 0.022, FLAT));
  print.add(box(0.006, 0.006, 0.006, '#c9bba0', 0.02, 0.003, 0.074, FLAT));
  add(print);
  const ruler = group(0.12, 0, 0.02);
  ruler.rotation.y = 0.24;
  ruler.add(blk(0.028, 0.006, 0.34, '#f1cf7a'));
  for (let i = 0; i < 17; i++) ruler.add(box(i % 4 ? 0.008 : 0.014, 0.001, 0.0025, D.ink, -0.009 + (i % 4 ? 0 : 0.003), 0.0065, -0.16 + i * 0.02, FLAT));
  ruler.add(box(0.026, 0.0065, 0.006, D.brass, 0, 0.003, 0.168, FLAT), box(0.026, 0.0065, 0.006, D.brass, 0, 0.003, -0.168, FLAT));
  add(ruler);
  add(cyl(0.032, 0.032, 0.026, 12, D.leather, -0.13, 0, 0.12));
  add(cyl(0.012, 0.012, 0.028, 8, D.brass, -0.13, 0, 0.12));
  add(P(bar([[-0.1, 0.004, 0.13], [-0.06, 0.002, 0.16], [-0.01, 0.002, 0.17], [0.03, 0.002, 0.2]], 0.006, { sides: 3 }), '#fff1c2', 0, 0, 0, FLAT));
  return g;
}

/** The violin lying on the desk with its bow beside it: bouts, waist, f-holes, bridge, strings, the scroll. */
const violinShape = () => {
  const half = [[0, -0.16], [0.07, -0.155], [0.1, -0.11], [0.095, -0.06], [0.06, -0.02], [0.058, 0.02], [0.08, 0.05], [0.082, 0.09], [0.055, 0.125], [0, 0.13]];
  const s = new THREE.Shape();
  s.moveTo(0, -0.16);
  const pts = [...half.slice(1), ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y]), [0, -0.16]];
  s.splineThru(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return s;
};
export const VIOLIN_TOP = 0.054;
export function nxViolin({ bow = true } = {}) {
  const g = group();
  const v = group(0, 0.006, 0);
  v.add(P(geo('nxViolinBody', () => {
    const e = new THREE.ExtrudeGeometry(violinShape(), { depth: 0.03, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 5 });
    e.rotateX(-RIGHT);
    e.translate(0, 0.006, 0);
    return e;
  }), D.violin));
  v.add(P(geo('nxViolinRib', () => {
    const e = new THREE.ExtrudeGeometry(violinShape(), { depth: 0.014, bevelEnabled: false, curveSegments: 5 });
    e.rotateX(-RIGHT);
    e.scale(1.04, 1, 1.03);
    e.translate(0, 0.012, 0);
    return e;
  }), D.violinDark));
  const TOP = VIOLIN_TOP - 0.006;
  for (const sx of [-1, 1]) v.add(P(bar([[sx * 0.028, TOP, -0.025], [sx * 0.034, TOP, -0.005], [sx * 0.03, TOP, 0.015], [sx * 0.036, TOP, 0.035]], 0.003, { sides: 4 }), D.ink, 0, 0, 0, FLAT));
  // fingerboard over the neck, pegbox, scroll
  v.add(blk(0.022, 0.024, 0.13, D.violinDark, 0, 0.016, -0.2));
  v.add(P(frustum(0.03, 0.22, 0.02, 0.22, 0.01, 0, 0), D.ebony, 0, TOP, -0.12));
  v.add(blk(0.024, 0.026, 0.05, D.violinDark, 0, 0.016, -0.29));
  v.add(P(G.tor(0.013, 0.007, 6, 10), D.violin, 0, 0.034, -0.324, { r: [0, RIGHT, 0] }));
  v.add(ball(0.007, D.violinDark, 0, 0.034, -0.324, FLAT));
  for (const [sx, z] of [[-1, -0.275], [1, -0.283], [-1, -0.297], [1, -0.305]]) {
    v.add(box(0.034, 0.006, 0.006, D.ebony, sx * 0.024, 0.032, z));
    v.add(box(0.006, 0.014, 0.012, D.ebony, sx * 0.042, 0.032, z, FLAT));
  }
  v.add(box(0.05, 0.016, 0.004, '#f1cf7a', 0, TOP + 0.008, 0.012));
  v.add(P(frustum(0.034, 0.05, 0.016, 0.05, 0.006), D.ebony, 0, TOP, 0.09));
  v.add(P(G.sph(1, 8, 4), D.ebony, 0.045, TOP, 0.125, { s: [0.032, 0.008, 0.022] }));
  for (let i = 0; i < 4; i++) v.add(box(0.0015, 0.0015, 0.39, '#f4f0e6', (i - 1.5) * 0.008, TOP + 0.017, -0.1, FLAT));
  g.add(v);
  if (bow) g.add(bowParts(0.16, 0, 0));
  return g;
}
function bowParts(x, y, z) {
  const bow = group(x, y, z);
  bow.add(P(bar([[0, 0.014, -0.28], [0, 0.019, 0], [0, 0.014, 0.26]], 0.0035, { sides: 5 }), D.violinDark));
  bow.add(box(0.005, 0.002, 0.52, '#fffaf0', 0, 0.006, 0, FLAT));
  bow.add(blk(0.012, 0.02, 0.04, D.ebony, 0, 0, 0.24));
  bow.add(ball(0.004, '#f4f0e6', 0, 0.014, 0.236, FLAT, 5, 4));
  bow.add(blk(0.008, 0.016, 0.014, D.ink, 0, 0, -0.28));
  return bow;
}

/**
 * The chemistry corner: a tray with a rack of coloured test tubes, a round flask over a spirit
 * lamp with its coil running down into a beaker, a conical flask of green whose bubbles rise, a
 * mortar and a spill of crystals.
 */
export const CHEM_FLASK = [-0.06, 0.1];
export function nxChemistry() {
  const g = group();
  const add = (...m) => g.add(...m);
  const glassy = glassMat();
  add(P(slab(roundedRect(0.42, 0.32, 0.02), 0, 0.012), D.leather));
  add(P(slab(roundedRect(0.4, 0.3, 0.018), 0.012, 0.002), '#3a2a2a'));
  // rack of tubes
  const RX = -0.1;
  const RZ = -0.08;
  add(blk(0.17, 0.006, 0.04, D.violinDark, RX, 0.014, RZ));
  add(blk(0.17, 0.006, 0.04, D.violinDark, RX, 0.07, RZ));
  for (const sx of [-1, 1]) add(blk(0.008, 0.062, 0.04, D.violinDark, RX + sx * 0.085, 0.014, RZ));
  const liquids = ['#ff5d6c', D.amber, D.blueLiquid, D.green, '#b594ff'];
  liquids.forEach((c, i) => {
    const x = RX + (i - 2) * 0.03;
    const fill = 0.03 + (i % 3) * 0.012;
    add(cyl(0.009, 0.009, fill, 8, c, x, 0.022, RZ));
    add(cyl(0.01, 0.01, 0.1 - fill, 8, glassy, x, 0.022 + fill, RZ, FLAT));
  });
  // retort stand, round flask over the spirit lamp
  const SX = 0.08;
  const SZ = -0.07;
  add(blk(0.06, 0.008, 0.06, D.ink, SX + 0.04, 0.014, SZ));
  add(cyl(0.003, 0.003, 0.24, 5, D.ink, SX + 0.06, 0.02, SZ));
  add(box(0.06, 0.006, 0.006, D.ink, SX + 0.03, 0.15, SZ));
  add(P(G.tor(0.014, 0.003, 4, 10), D.ink, SX, 0.15, SZ, { r: [RIGHT, 0, 0] }));
  add(P(turned([[0, 0], [0.02, 0.002], [0.03, 0.006], [0.031, 0.03], [0.024, 0.044], [0, 0.044]], 10), D.brass, SX, 0.014, SZ));
  add(cyl(0.004, 0.004, 0.008, 5, '#f4f0e6', SX, 0.058, SZ, FLAT));
  const flame = live(P(G.cone(0.008, 0.026, 6), glow('#ffd24d', '#ff8a3c', 0.9), SX, 0.078, SZ, FLAT));
  flame.raycast = () => {};
  add(flame);
  add(ball(0.036, '#ff9a3c', SX, 0.172, SZ, undefined, 10, 6));
  add(P(G.sph(0.042, 10, 7), glassy, SX, 0.18, SZ, FLAT));
  add(cyl(0.01, 0.012, 0.06, 8, glassy, SX, 0.212, SZ, FLAT));
  add(P(bar([[SX, 0.27, SZ], [SX + 0.03, 0.29, SZ + 0.02], [SX + 0.08, 0.25, SZ + 0.06], [SX + 0.1, 0.18, SZ + 0.1], [SX + 0.1, 0.1, SZ + 0.13]], 0.005, { sides: 6 }), glassy, 0, 0, 0, FLAT));
  add(cyl(0.028, 0.028, 0.03, 10, '#ff9a3c', SX + 0.1, 0.014, SZ + 0.13));
  add(cyl(0.03, 0.03, 0.05, 10, glassy, SX + 0.1, 0.044, SZ + 0.13, FLAT));
  // the conical flask of green and its bubbles
  const [BX, BZ] = CHEM_FLASK;
  add(P(turned([[0, 0], [0.05, 0], [0.052, 0.006], [0.03, 0.06], [0, 0.06]], 12), D.green, BX, 0.014, BZ));
  add(P(turned([[0.03, 0], [0.012, 0.03], [0.012, 0.06], [0.016, 0.064], [0, 0.064]], 12), glassy, BX, 0.074, BZ, FLAT));
  const bubbles = [];
  for (let i = 0; i < 4; i++) {
    const b = live(ball(0.006, '#b9f5c4', 0, 0, 0, FLAT, 5, 4));
    b.raycast = () => {};
    add(b);
    bubbles.push(b);
  }
  // a mortar and pestle, a spill of crystals
  add(P(turned([[0, 0], [0.026, 0], [0.034, 0.02], [0.034, 0.034], [0.028, 0.034], [0.02, 0.014], [0, 0.014]], 10), '#e9e4f2', 0.12, 0.014, 0.1));
  add(rod([0.12, 0.03, 0.1], [0.14, 0.08, 0.08], 0.006, '#e9e4f2', 6));
  for (let i = 0; i < 6; i++) add(box(0.006, 0.006, 0.006, '#bfe9fb', 0.04 + dice(i) * 0.05, 0.016, 0.1 + dice(i + 9) * 0.04, { r: [i, i * 2, 0], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    flame.scale.set(1, 0.85 + Math.sin(env.t * 13 + ph) * 0.15, 1);
    bubbles.forEach((b, i) => {
      const u = ((env.t + ph) * 0.8 + i / 4) % 1;
      b.position.set(BX + Math.sin(i * 2.3) * 0.02 * (1 - u), 0.03 + u * 0.05, BZ + Math.cos(i * 1.7) * 0.02 * (1 - u));
      b.scale.setScalar(0.5 + u * 0.6);
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** The Persian slipper with its turned-up toe, stuffed with shag tobacco, a few shreds spilt. */
export function nxSlipper() {
  const g = group();
  const sl = group();
  sl.rotation.y = 0.3;
  sl.add(P(G.sph(1, 12, 7), D.slipper, 0, 0.03, 0, { s: [0.075, 0.034, 0.16] }));
  sl.add(P(G.sph(1, 12, 5), D.slipperDark, 0, 0.012, 0, { s: [0.08, 0.014, 0.168] }));
  sl.add(P(G.sph(1, 10, 5), D.tobacco, 0, 0.058, -0.06, { s: [0.054, 0.016, 0.075] }));
  for (let i = 0; i < 9; i++) sl.add(box(0.03, 0.004, 0.004, i % 2 ? D.tobaccoDark : '#a0663a', (dice(i) - 0.5) * 0.06, 0.066 + dice(i + 3) * 0.008, -0.06 + (dice(i + 7) - 0.5) * 0.09, { r: [0, i * 1.3, 0.2], noCast: true }));
  sl.add(P(G.tor(0.058, 0.006, 4, 14), D.brass, 0, 0.05, -0.06, { r: [RIGHT, 0, 0], s: [1, 1.35, 1] }));
  for (let i = 0; i < 6; i++) sl.add(box(0.03, 0.004, 0.006, D.brass, 0, 0.062, 0.07, { r: [0, (i * Math.PI) / 6, 0], noCast: true }));
  sl.add(P(bar([[0, 0.03, 0.14], [0, 0.05, 0.19], [0, 0.09, 0.2], [0, 0.1, 0.17]], 0.016, { sides: 6 }), D.slipper));
  sl.add(ball(0.012, D.brass, 0, 0.098, 0.162));
  g.add(sl);
  for (let i = 0; i < 7; i++) g.add(box(0.024, 0.003, 0.004, i % 2 ? D.tobaccoDark : '#a0663a', -0.08 + dice(i + 20) * 0.08, 0.002, -0.17 + dice(i + 30) * 0.06, { r: [0, i * 1.1, 0], noCast: true }));
  return g;
}

/** The letters pinned to the desk by a dagger stood upright through them: the unanswered post. */
export function nxDagger() {
  const g = group();
  const add = (...m) => g.add(...m);
  const tints = [D.paper, '#f6e6c8', D.paperShade, '#fff6e6', '#efe0c8'];
  for (let i = 0; i < 5; i++) {
    const e = group(dice(i) * 0.03 - 0.015, i * 0.006, dice(i + 4) * 0.03 - 0.015);
    e.rotation.y = (i - 2) * 0.22;
    e.add(blk(0.2, 0.006, 0.13, tints[i]));
    e.add(P(polySlab([[-0.1, -0.065], [0.1, -0.065], [0, 0]], 0, 0.0015), D.paperShade, 0, 0.006, 0, FLAT));
    if (i % 2 === 0) e.add(cyl(0.014, 0.014, 0.004, 8, D.wax, 0, 0.006, 0, FLAT));
    else e.add(box(0.03, 0.002, 0.036, ['#3f6fc4', '#2fa36b'][i % 2], 0.07, 0.007, -0.04, FLAT));
    add(e);
  }
  const dg = group(0.01, 0.03, 0);
  dg.rotation.set(0.1, 0.4, -0.06);
  dg.add(P(frustum(0.024, 0.005, 0.004, 0.003, 0.14), D.steel, 0, -0.03, 0));
  dg.add(box(0.002, 0.13, 0.0055, D.steelDark, 0, 0.04, 0, FLAT));
  dg.add(P(bar([[-0.05, 0.12, 0], [-0.03, 0.11, 0], [0, 0.112, 0], [0.03, 0.11, 0], [0.05, 0.12, 0]], 0.006, { sides: 6 }), D.brass));
  for (const sx of [-1, 1]) dg.add(ball(0.008, D.brass, sx * 0.052, 0.122, 0, FLAT));
  dg.add(cyl(0.01, 0.009, 0.07, 8, D.leather, 0, 0.115, 0));
  for (let i = 0; i < 4; i++) dg.add(P(G.tor(0.0105, 0.002, 3, 8), D.brass, 0, 0.13 + i * 0.016, 0, { r: [RIGHT, 0, 0], noCast: true }));
  dg.add(ball(0.014, D.brass, 0, 0.19, 0));
  dg.add(ball(0.006, D.wax, 0, 0.2, 0.01, FLAT));
  add(dg);
  return g;
}

/** A stack of leather books with a candle in a brass stick on top, wax run down its side, the flame wavering. */
export function nxBooks() {
  const g = group();
  const add = (...m) => g.add(...m);
  const covers = [['#7a2a2a', 0.2, 0.14, 0.035, 0.1], ['#2f5a7a', 0.18, 0.13, 0.03, -0.12], ['#3f6a3a', 0.16, 0.12, 0.028, 0.25]];
  let y = 0;
  for (const [c, w, d, h, rot] of covers) {
    const b = group(0, y, 0);
    b.rotation.y = rot;
    b.add(blk(w, h, d, c));
    b.add(blk(w - 0.012, h - 0.008, d - 0.004, D.paper, 0.004, 0.004, 0.002));
    b.add(box(0.004, h + 0.002, d + 0.002, D.brass, -w / 2 + 0.02, h / 2, 0, FLAT), box(0.004, h + 0.002, d + 0.002, D.brass, -w / 2 + 0.05, h / 2, 0, FLAT));
    add(b);
    y += h;
  }
  // a ribbon marker hanging out of the middle book
  add(box(0.008, 0.001, 0.05, '#e4483c', 0.03, 0.05, 0.085, { r: [0.9, 0, 0], noCast: true }));
  add(P(turned([[0, 0], [0.04, 0], [0.042, 0.006], [0.012, 0.012], [0.01, 0.05], [0.018, 0.056], [0.016, 0.062], [0, 0.062]], 10), D.brass, 0, y, 0));
  add(P(G.tor(0.012, 0.003, 4, 8), D.brass, 0.045, y + 0.008, 0, { r: [0, 0, RIGHT] }));
  add(cyl(0.011, 0.012, 0.09, 8, '#fff6e0', 0, y + 0.06, 0));
  add(P(bar([[0.009, y + 0.148, 0.004], [0.012, y + 0.12, 0.006], [0.01, y + 0.09, 0.008]], 0.004, { sides: 4 }), '#fff6e0', 0, 0, 0, FLAT));
  add(cyl(0.001, 0.001, 0.008, 3, D.ink, 0, y + 0.15, 0, FLAT));
  const flame = live(P(G.cone(0.007, 0.024, 6), glow('#ffd24d', '#ff8a3c', 0.9), 0, y + 0.168, 0, FLAT));
  flame.raycast = () => {};
  add(flame);
  g.userData.tick = (env, ph = 0) => {
    flame.scale.set(1, 0.85 + Math.sin(env.t * 11 + ph) * 0.15, 1);
    flame.rotation.z = Math.sin(env.t * 3 + ph) * 0.12;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** The pocket watch lying open, its hands going round, its chain coiled beside it with a fob seal. */
export function nxPocketWatch() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(cyl(0.05, 0.05, 0.016, 16, D.brass));
  add(cyl(0.043, 0.043, 0.002, 16, D.china, 0, 0.016, 0, FLAT));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    add(box(i % 3 ? 0.002 : 0.004, 0.001, 0.008, D.ink, Math.sin(a) * 0.036, 0.0185, Math.cos(a) * 0.036, { r: [0, a, 0], noCast: true }));
  }
  // the lid, open on its hinge, a little engraved star inside
  const lid = group(0, 0.008, -0.05);
  lid.rotation.x = -1.9;
  lid.add(cyl(0.05, 0.05, 0.008, 16, D.brassDark, 0, 0, 0.05));
  add(lid);
  add(cyl(0.008, 0.008, 0.012, 8, D.brass, 0.0, 0.002, 0.056, { r: [RIGHT, 0, 0] }));
  add(P(G.tor(0.012, 0.003, 4, 10), D.brass, 0, 0.008, 0.07, { r: [RIGHT, 0, 0] }));
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = i * 0.6;
    pts.push([mm(0.03 + Math.cos(a) * (0.03 + i * 0.002)), 0.004, mm(0.11 + Math.sin(a) * (0.03 + i * 0.002))]);
  }
  add(P(bar(pts, 0.0025, { sides: 4, seg: 64 }), D.brass, 0, 0, 0, FLAT));
  add(cyl(0.012, 0.016, 0.02, 8, D.brassDark, 0.09, 0, 0.14));
  add(cyl(0.01, 0.01, 0.003, 8, D.wax, 0.09, 0.02, 0.14, FLAT));
  const minute = live(box(0.003, 0.002, 0.034, D.ink, 0, 0.02, 0, FLAT));
  const hour = live(box(0.004, 0.002, 0.022, D.ink, 0, 0.021, 0, FLAT));
  minute.geometry = minute.geometry.clone().translate(0, 0, -0.015);
  hour.geometry = hour.geometry.clone().translate(0, 0, -0.009);
  add(minute, hour);
  g.userData.tick = (env, ph = 0) => {
    minute.rotation.y = -(env.t + ph * 10) * 0.5;
    hour.rotation.y = -(env.t + ph * 10) * 0.04;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** A cup of tea gone cold on its saucer, a spoon and a biscuit, and the ring an earlier cup left on the desk. */
export function nxTeacup() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(turned([[0, 0], [0.05, 0], [0.075, 0.008], [0.08, 0.012], [0.05, 0.006], [0, 0.006]], 14), D.china));
  add(P(G.tor(0.072, 0.003, 3, 16), D.chinaBlue, 0, 0.01, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(turned([[0, 0], [0.026, 0], [0.03, 0.006], [0.045, 0.03], [0.05, 0.056], [0.046, 0.056], [0.042, 0.032], [0, 0.03]], 14), D.china, 0, 0.008, 0));
  add(cyl(0.044, 0.044, 0.002, 14, D.tea, 0, 0.055, 0, FLAT));
  add(P(G.tor(0.049, 0.0025, 3, 16), D.chinaBlue, 0, 0.058, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(0.04, 0.003, 3, 14), D.chinaBlue, 0, 0.035, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(0.016, 0.004, 4, 10, Math.PI * 1.3), D.china, 0.052, 0.036, 0, { r: [0, 0, -RIGHT * 1.3] }));
  add(box(0.006, 0.003, 0.09, D.steel, 0.03, 0.016, 0.04, { r: [0, -0.5, 0] }));
  add(P(G.sph(1, 8, 4), D.steel, 0.052, 0.016, 0.077, { s: [0.012, 0.004, 0.016] }));
  add(cyl(0.024, 0.024, 0.006, 10, '#e0a85a', -0.05, 0.01, 0.045, { r: [0.12, 0, 0] }));
  for (let i = 0; i < 4; i++) add(ball(0.002, '#b9783a', -0.05 + Math.cos(i * 1.6) * 0.012, 0.017, 0.045 + Math.sin(i * 1.6) * 0.012, FLAT, 4, 3));
  add(P(G.tor(0.04, 0.003, 3, 16), '#7a4a2a', -0.1, 0, -0.08, { r: [RIGHT, 0, 0], noCast: true }));
  return g;
}

// ================================================================ D: Rain Again

const RAIN = { on: 1.5, off: 7.5 };
const R = {
  brolly: '#d9303a', brollyDark: '#b3222e', brollyLight: '#ef5a55', cane: '#8a5530', caneDark: '#6a3f22', steel: '#cfd5df',
  iron: '#3b3946', ironLight: '#55525f', welly: '#ffcb2f', wellyDark: '#e3a81c', sole: '#8a3a2a',
  bowler: '#2b2a33', bowlerLight: '#403e4c', satin: '#e9435a', lining: '#fff1d6',
  mac: '#d2a25e', macShade: '#b8864a', macDark: '#7e5a30', tartanRed: '#d6343c', tartanGreen: '#2f7a55', tartanNavy: '#2d3f73', tartanYellow: '#ffcb47',
  water: '#9fd0ea', waterDeep: '#7db8dc', rain: '#cfeaff', paper: '#f6f0e2', paperShade: '#e2d8c4',
  frog: '#6fce58', frogDark: '#4aa543', frogBelly: '#dcf4a6',
};

/**
 * The subject of D: a red umbrella standing open in a cast-iron umbrella stand, its eight gores
 * catching the light by turns, ribs and their silver tips, the strap and its popper hanging, a
 * walking stick in the stand beside it, and a pigeon sheltering under it.
 */
export const BROLLY = { rim: 0.5, R: 0.32, top: 0.7 };
export function nxUmbrella() {
  const g = group();
  const add = (...m) => g.add(...m);
  // the stand: a ribbed iron pot on its drip tray
  add(cyl(0.11, 0.12, 0.012, 14, R.iron, 0, 0, 0));
  add(P(G.tor(0.112, 0.006, 4, 16), R.ironLight, 0, 0.012, 0, { r: [RIGHT, 0, 0] }));
  add(P(turned([[0, 0], [0.07, 0], [0.078, 0.02], [0.072, 0.1], [0.08, 0.14], [0.084, 0.15], [0.07, 0.15], [0.07, 0.02], [0, 0.02]], 12), R.iron, 0, 0.012, 0));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    add(blk(0.008, 0.11, 0.008, R.ironLight, Math.sin(a) * 0.077, 0.03, Math.cos(a) * 0.077, FLAT));
  }
  add(P(G.tor(0.08, 0.005, 4, 16), R.ironLight, 0, 0.1, 0, { r: [RIGHT, 0, 0], noCast: true }));
  // the walking stick, leaning in the stand
  add(rod([0.03, 0.03, 0.02], [0.09, 0.42, 0.05], 0.007, R.caneDark, 6));
  add(ball(0.014, R.steel, 0.092, 0.43, 0.051));
  // the shaft and the crook handle, down in the stand
  add(cyl(0.006, 0.006, BROLLY.top - 0.08, 6, R.steel, 0, 0.08, 0));
  add(P(bar([[0, 0.1, 0], [0, 0.05, 0], [0.01, 0.025, 0], [0.03, 0.02, 0], [0.042, 0.035, 0]], 0.012, { sides: 6 }), R.cane));
  // the canopy: an inner ring of steep gores and an outer ring of shallow ones
  const n = 8;
  const arc = TAU / n;
  const ri = 0.17;
  for (let i = 0; i < n; i++) {
    const tint = i % 2 ? R.brolly : R.brollyDark;
    const inner = P(G.cyl(0.006, ri, 0.13, 1, arc), tint, 0, BROLLY.rim + 0.055 + 0.065, 0);
    inner.rotation.y = i * arc;
    const outer = P(G.cyl(ri, BROLLY.R, 0.055, 1, arc), i % 2 ? R.brollyLight : R.brolly, 0, BROLLY.rim + 0.0275, 0);
    outer.rotation.y = i * arc;
    add(inner, outer);
    // the rib tip at the corner where two gores meet, and the rib under it
    const a = i * arc;
    const tx = Math.sin(a) * BROLLY.R;
    const tz = Math.cos(a) * BROLLY.R;
    add(P(G.cone(0.006, 0.02, 5), R.steel, mm(tx * 1.02), BROLLY.rim - 0.006, mm(tz * 1.02), { r: [Math.PI, 0, 0], noCast: true }));
    add(beam([0, BROLLY.rim + 0.112, 0], [tx * 0.98, BROLLY.rim - 0.002, tz * 0.98], 0.003, R.steel, FLAT));
    add(beam([0, BROLLY.rim - 0.08, 0], [tx * 0.5, BROLLY.rim + 0.075, tz * 0.5], 0.003, R.steel, FLAT));
  }
  // the runner on the shaft, the ferrule and the knob on top
  add(cyl(0.012, 0.012, 0.03, 8, R.steel, 0, BROLLY.rim - 0.1, 0));
  add(cyl(0.012, 0.016, 0.012, 8, R.brollyDark, 0, BROLLY.top - 0.016, 0));
  add(cyl(0.004, 0.008, 0.05, 6, R.steel, 0, BROLLY.top - 0.006, 0));
  add(ball(0.007, R.steel, 0, BROLLY.top + 0.046, 0, FLAT));
  // the strap with its popper, hanging from the rim
  const sa = arc * 2.5;
  add(P(bar([[Math.sin(sa) * 0.3, BROLLY.rim, Math.cos(sa) * 0.3], [Math.sin(sa) * 0.31, BROLLY.rim - 0.05, Math.cos(sa) * 0.31], [Math.sin(sa) * 0.3, BROLLY.rim - 0.09, Math.cos(sa) * 0.3]], 0.006, { sides: 4 }), R.brollyDark, 0, 0, 0, { s: [1, 1, 1] }));
  add(cyl(0.008, 0.008, 0.004, 8, R.steel, Math.sin(sa) * 0.3, BROLLY.rim - 0.094, Math.cos(sa) * 0.3, FLAT));
  // the pigeon sheltering beside the stand
  const pg = group(-0.17, 0, 0.08);
  pg.rotation.y = 0.8;
  pg.add(P(G.sph(1, 8, 6), '#8d93a8', 0, 0.035, 0, { s: [0.03, 0.028, 0.045] }));
  pg.add(P(G.sph(1, 6, 4), '#6f7690', 0, 0.042, -0.02, { s: [0.026, 0.016, 0.034] }));
  pg.add(P(G.sph(0.018, 7, 5), '#a9afc2', 0, 0.066, 0.03));
  pg.add(P(G.sph(1, 6, 4), '#6fbf8f', 0, 0.052, 0.024, { s: [0.022, 0.012, 0.014], noCast: true }));
  pg.add(P(G.cone(0.005, 0.014, 4), '#ffab3a', 0, 0.066, 0.052, { r: [RIGHT, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) pg.add(ball(0.004, '#ff6f3a', sx * 0.011, 0.07, 0.042, FLAT, 4, 3));
  for (const sx of [-1, 1]) pg.add(blk(0.004, 0.012, 0.004, '#e46a6a', sx * 0.01, 0, 0.004, FLAT));
  pg.add(box(0.03, 0.006, 0.04, '#6f7690', 0, 0.03, -0.05, { r: [-0.3, 0, 0] }));
  add(pg);
  return g;
}

/**
 * A bowler hat lying upturned, crown down, rocking a little: its curled brim, the band with a
 * bow, the satin lining. It fills with rain while the rain falls, and the frog ends up in it.
 */
export const BOWLER = { r: 0.1, depth: 0.1 };
export function nxBowler() {
  const g = group();
  const hat = group(0, 0, 0);
  hat.rotation.z = 0.08;
  // the crown, upside down: a deep bowl
  hat.add(P(turned([[0, 0], [0.05, 0.002], [0.085, 0.02], [0.1, 0.05], [0.096, 0.09], [0.092, 0.1], [0.084, 0.1], [0.088, 0.09], [0.09, 0.05], [0.076, 0.024], [0.04, 0.012], [0, 0.012]], 16), R.bowler));
  // band and bow near the brim
  hat.add(cyl(0.097, 0.095, 0.022, 16, R.bowlerLight, 0, 0.072, 0));
  hat.add(P(G.tor(0.008, 0.004, 4, 8), R.bowlerLight, 0.096, 0.083, 0.02, { r: [0, RIGHT, 0] }));
  hat.add(P(G.tor(0.008, 0.004, 4, 8), R.bowlerLight, 0.096, 0.083, -0.004, { r: [0, RIGHT, 0] }));
  // the brim, curled up at its sides
  hat.add(P(turned([[0.09, 0.098], [0.13, 0.1], [0.142, 0.112], [0.136, 0.118], [0.126, 0.108], [0.09, 0.106]], 18), R.bowler, 0, 0, 0, { s: [1.08, 1, 0.94] }));
  // the satin lining with its little bow, at the bottom of the bowl
  hat.add(cyl(0.05, 0.05, 0.002, 12, R.lining, 0, 0.012, 0, FLAT));
  hat.add(box(0.02, 0.002, 0.008, R.satin, 0, 0.014, 0, FLAT));
  // rainwater inside, rising with the rain
  const water = live(P(G.cyl(1, 1, 0.003, 14), glow(R.water, '#7fc8f0', 0.15), 0, 0.02, 0, FLAT));
  water.raycast = () => {};
  hat.add(water);
  g.add(hat);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const k = s < 0 ? 0 : smooth((s - RAIN.on - 0.5) / 4.5);
    const y = 0.02 + k * 0.06;
    water.visible = k > 0.02;
    water.position.y = y;
    // the bowl's radius at that height
    const r = y < 0.05 ? lerp(0.04, 0.088, (y - 0.012) / 0.038) : lerp(0.088, 0.089, (y - 0.05) / 0.04);
    water.scale.set(r, 1, r);
    hat.rotation.z = 0.08 + Math.sin(env.t * 0.9) * 0.012;
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/** One yellow wellington boot standing, toe to +z: sole, heel, the shaft with its buckled strap, the open top. */
function bootParts(lean = 0) {
  const out = [];
  out.push(P(G.sph(1, 10, 6), R.welly, 0, 0.04, 0.04, { s: [0.052, 0.042, 0.085] }));
  out.push(box(0.1, 0.02, 0.2, R.sole, 0, 0.01, 0.03));
  out.push(blk(0.09, 0.03, 0.04, R.sole, 0, 0, -0.04));
  out.push(cyl(0.052, 0.056, 0.24, 12, R.welly, 0, 0.02, -0.03));
  out.push(P(G.tor(0.052, 0.008, 5, 14), R.wellyDark, 0, 0.26, -0.03, { r: [RIGHT, 0, 0] }));
  out.push(cyl(0.045, 0.045, 0.003, 12, '#5a2a22', 0, 0.26, -0.03, FLAT));
  // the strap and buckle at the side, a ridge round the ankle
  out.push(box(0.008, 0.016, 0.07, R.wellyDark, 0.056, 0.2, -0.03, FLAT));
  out.push(box(0.008, 0.018, 0.016, '#e9e4f2', 0.058, 0.2, -0.0, FLAT));
  out.push(P(G.tor(0.055, 0.005, 4, 14), R.wellyDark, 0, 0.05, -0.03, { r: [RIGHT, 0, 0], noCast: true }));
  out.push(box(0.016, 0.03, 0.01, R.wellyDark, 0, 0.21, -0.088, FLAT));
  return out;
}
export const BOOTS = [[0.0, 0.0, 0.2], [0.17, 0.06, -0.3]];
export const BOOT_TOP = 0.27;
/** The pair of wellingtons, one a little turned from the other. */
export function nxWellies() {
  const g = group();
  BOOTS.forEach(([x, z, rot]) => {
    const b = group(x, 0, z, ...bootParts());
    b.rotation.y = rot;
    g.add(b);
  });
  // mud on the soles, a few blades of grass stuck to one
  g.add(P(G.ico(0.012, 0), '#8a6a4a', 0.03, 0.01, 0.13, FLAT), P(G.ico(0.01, 0), '#8a6a4a', 0.2, 0.01, 0.16, FLAT));
  g.add(P(G.cone(0.003, 0.03, 3), '#5fae58', 0.04, 0.02, 0.135, { r: [0.5, 0, 0.3], noCast: true }));
  return g;
}

/** The mac, folded on the paving: its beige folds, the collar, buttons, the belt and buckle, the checked lining at the turned corner. */
export function nxMac() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(slab(roundedRect(0.34, 0.24, 0.03), 0, 0.03), R.mac));
  add(P(slab(roundedRect(0.33, 0.22, 0.03), 0.03, 0.025), R.macShade, 0.004, 0, -0.004));
  add(P(slab(roundedRect(0.3, 0.2, 0.03), 0.055, 0.02), R.mac, -0.004, 0, 0.004));
  // collar folded over at the top
  add(P(polySlab([[-0.15, -0.1], [0.15, -0.1], [0.12, -0.04], [0.02, -0.02], [-0.12, -0.04]], 0.075, 0.012), R.macShade));
  // the double row of buttons
  for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) add(cyl(0.008, 0.008, 0.004, 8, R.macDark, sx * 0.04, 0.075, -0.0 + i * 0.04, FLAT));
  // belt across with its buckle
  add(box(0.36, 0.008, 0.03, R.macShade, 0, 0.078, 0.06));
  add(box(0.036, 0.01, 0.034, R.macDark, 0.09, 0.08, 0.06));
  add(box(0.024, 0.012, 0.022, R.macShade, 0.09, 0.081, 0.06, FLAT));
  // the sleeves folded across the front, cuffs with their straps
  for (const [x0, z0, x1, z1] of [[-0.15, -0.05, 0.02, 0.08], [0.15, -0.06, -0.03, 0.09]]) {
    add(P(bar([[x0, 0.085, z0], [(x0 + x1) / 2, 0.092, (z0 + z1) / 2], [x1, 0.088, z1]], 0.018, { sides: 7 }), R.mac));
    add(P(G.tor(0.018, 0.004, 4, 10), R.macDark, x1, 0.088, z1, { r: [0, Math.atan2(x1 - x0, z1 - z0), 0], noCast: true }));
  }
  // the lapels
  for (const sx of [-1, 1]) add(P(polySlab([[sx * 0.01, -0.09], [sx * 0.07, -0.09], [sx * 0.035, -0.02]], 0.087, 0.006), R.macShade));
  // the big storm collar standing up at the back, its throat latch
  add(P(polySlab([[-0.16, -0.03], [0.16, -0.03], [0.13, 0.01], [0, 0.02], [-0.13, 0.01]], 0, 0.014), R.mac, 0, 0.078, -0.095, { r: [0.6, 0, 0] }));
  add(box(0.05, 0.012, 0.016, R.macDark, 0, 0.11, -0.12, FLAT));
  // the belt's loose end hanging over the edge
  add(P(bar([[0.18, 0.082, 0.06], [0.21, 0.06, 0.07], [0.22, 0.02, 0.08], [0.23, 0.004, 0.11]], 0.008, { sides: 4 }), R.macShade, 0, 0, 0, { s: [1, 1, 1] }));
  // the turned-back corner showing the check lining
  const corner = group(0.12, 0.075, 0.07);
  corner.rotation.y = -0.6;
  const stripes = [R.tartanRed, R.lining, R.tartanNavy, R.lining, R.tartanRed];
  stripes.forEach((c, i) => corner.add(box(0.012, 0.004, 0.07, c, (i - 2) * 0.012, 0.002, 0)));
  corner.add(box(0.06, 0.0045, 0.008, R.macDark, 0, 0.0024, 0.0, FLAT), box(0.06, 0.0045, 0.008, R.tartanYellow, 0, 0.0024, 0.022, FLAT));
  add(corner);
  return g;
}

/** A tartan thermos with its cup poured and steaming, a sandwich in greaseproof paper, and the newspaper with a corner torn off. */
export function nxThermos() {
  const g = group();
  const add = (...m) => g.add(...m);
  const FX = 0;
  const FZ = 0;
  add(cyl(0.05, 0.05, 0.03, 12, R.tartanNavy, FX, 0, FZ));
  const bands = [R.tartanGreen, R.tartanRed, R.tartanGreen, R.tartanNavy, R.tartanGreen, R.tartanRed];
  bands.forEach((c, i) => add(cyl(0.05, 0.05, 0.03, 12, c, FX, 0.03 + i * 0.03, FZ)));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(blk(0.008, 0.18, 0.004, i % 2 ? R.tartanYellow : R.tartanRed, FX + Math.sin(a) * 0.05, 0.02, FZ + Math.cos(a) * 0.05, { r: [0, a, 0], noCast: true }));
  }
  add(cyl(0.04, 0.05, 0.02, 12, '#cfd5df', FX, 0.21, FZ));
  add(cyl(0.02, 0.028, 0.02, 10, R.tartanNavy, FX, 0.23, FZ));
  add(P(G.tor(0.03, 0.006, 4, 10, Math.PI), R.tartanNavy, FX + 0.05, 0.12, FZ, { r: [0, 0, -RIGHT] }));
  // the cup, poured
  const CX = 0.12;
  const CZ = 0.05;
  add(cyl(0.04, 0.034, 0.06, 12, R.tartanRed, CX, 0, CZ));
  add(cyl(0.035, 0.035, 0.002, 12, '#a8622e', CX, 0.054, CZ, FLAT));
  add(P(G.tor(0.04, 0.004, 4, 12), '#cfd5df', CX, 0.06, CZ, { r: [RIGHT, 0, 0], noCast: true }));
  const steam = [];
  for (let i = 0; i < 4; i++) {
    const p = live(ball(0.012, '#ffffff', CX, 0.08, CZ, FLAT, 6, 4));
    p.raycast = () => {};
    add(p);
    steam.push(p);
  }
  // the sandwich in its paper
  add(P(frustum(0.1, 0.08, 0.09, 0.07, 0.03), R.paper, -0.1, 0, 0.09, { r: [0, 0.4, 0] }));
  add(box(0.09, 0.012, 0.06, '#f1d38a', -0.12, 0.034, 0.1, { r: [0, 0.4, 0] }));
  add(box(0.09, 0.006, 0.062, '#6fce58', -0.12, 0.043, 0.1, { r: [0, 0.4, 0], noCast: true }));
  add(box(0.09, 0.012, 0.06, '#f1d38a', -0.12, 0.052, 0.1, { r: [0, 0.4, 0] }));
  // the newspaper, a corner torn away (it is the paper boat)
  const np = group(0.04, 0, -0.14);
  np.rotation.y = -0.2;
  np.add(P(polySlab([[-0.14, -0.09], [0.08, -0.09], [0.14, -0.03], [0.14, 0.09], [-0.14, 0.09]], 0, 0.008), R.paper));
  for (let i = 0; i < 6; i++) np.add(box(0.08, 0.001, 0.008, '#b9b4c4', -0.06, 0.0085, -0.06 + i * 0.022, FLAT));
  for (let i = 0; i < 4; i++) np.add(box(0.05, 0.001, 0.006, '#b9b4c4', 0.07, 0.0085, 0.0 + i * 0.02, FLAT));
  np.add(box(0.05, 0.001, 0.05, '#8d93a8', 0.06, 0.0085, -0.06 + 0.02, FLAT));
  add(np);
  g.userData.tick = (env, ph = 0) => {
    steam.forEach((p, i) => {
      const u = ((env.t + ph) * 0.3 + i / 4) % 1;
      p.position.set(CX + Math.sin(u * 6 + i) * 0.012, 0.07 + u * 0.14, CZ + Math.cos(u * 4) * 0.008);
      p.scale.setScalar(0.4 + u - u * u * 0.9);
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** Fallen plane leaves in autumn colours, a few curled, scattered on the wet flags. */
export function nxLeaves({ n = 5, seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 3 + 11);
  const tints = ['#f0a23a', '#e4483c', '#ffcb47', '#c9822e', '#d96a2b'];
  const shape = [[0, -0.05], [0.025, -0.03], [0.05, -0.034], [0.04, -0.008], [0.06, 0.012], [0.03, 0.016], [0.02, 0.04], [0, 0.02], [-0.02, 0.04], [-0.03, 0.016], [-0.06, 0.012], [-0.04, -0.008], [-0.05, -0.034], [-0.025, -0.03]];
  for (let i = 0; i < n; i++) {
    const leaf = group((Q() - 0.5) * 0.3, 0.001 + i * 0.0012, (Q() - 0.5) * 0.2);
    leaf.rotation.set((Q() - 0.5) * 0.25, Q() * TAU, (Q() - 0.5) * 0.25);
    leaf.scale.setScalar(0.7 + Q() * 0.5);
    const c = pick(Q, tints);
    leaf.add(P(polySlab(shape, 0, 0.003), c));
    leaf.add(box(0.003, 0.002, 0.07, '#8a5530', 0, 0.003, 0.01, FLAT));
    g.add(leaf);
  }
  return g;
}

/** The drain in the gutter with a plane leaf stuck on its grate, and a snail on the kerb by it. */
export function nxDrain() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.2, 0.006, 0.13, R.iron));
  for (let i = 0; i < 7; i++) add(blk(0.012, 0.004, 0.11, R.ironLight, (i - 3) * 0.024, 0.006, 0, FLAT));
  add(blk(0.18, 0.004, 0.012, R.ironLight, 0, 0.006, 0, FLAT));
  // the leaf: five points and its stalk
  const leaf = group(0.04, 0.011, 0.01);
  leaf.rotation.y = 0.5;
  leaf.add(P(polySlab([[0, -0.05], [0.025, -0.03], [0.05, -0.034], [0.04, -0.008], [0.06, 0.012], [0.03, 0.016], [0.02, 0.04], [0, 0.02], [-0.02, 0.04], [-0.03, 0.016], [-0.06, 0.012], [-0.04, -0.008], [-0.05, -0.034], [-0.025, -0.03]], 0, 0.003), '#f0a23a'));
  leaf.add(box(0.003, 0.002, 0.05, '#c9822e', 0, 0.003, -0.005, FLAT), box(0.003, 0.002, 0.03, '#c9822e', 0, 0.003, 0.03, FLAT));
  add(leaf);
  // the snail on the kerb
  const sn = group(-0.07, 0, -0.1);
  sn.add(P(G.sph(1, 7, 4), '#c9b49a', 0, 0.006, 0.01, { s: [0.01, 0.008, 0.035] }));
  sn.add(P(G.tor(0.014, 0.008, 5, 10), '#a8734c', 0, 0.022, -0.005, { r: [0, RIGHT, 0] }));
  sn.add(P(G.tor(0.006, 0.004, 4, 8), '#d39a5c', 0.007, 0.022, -0.005, { r: [0, RIGHT, 0], noCast: true }));
  for (const sx of [-1, 1]) sn.add(beam([sx * 0.003, 0.01, 0.036], [sx * 0.008, 0.03, 0.044], 0.0025, '#c9b49a', FLAT));
  add(sn);
  return g;
}


// ---------------------------------------------------------------- D: small things on the flags

/** Things on the flags stand on the stone, a little above the land. */
const FLAG_Y = 0.008;

/**
 * A second, smaller puddle in a dip of the flags: its wet dark rim, a plane leaf afloat with its
 * stalk up, the sky's glint, and a ring of a drop now and then (more while the scene's rain falls).
 */
export function nxPuddleSmall({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 5 + 2);
  const edge = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU;
    const k = 1 + (Q() - 0.5) * 0.3;
    return [mm(Math.cos(a) * 0.1 * k), mm(Math.sin(a) * 0.065 * k)];
  });
  g.add(P(polySlab(edge.map(([x, z]) => [mm(x * 1.3), mm(z * 1.35)]), 0, 0.002, true), '#9d978f', 0, FLAG_Y - 0.001, 0, FLAT));
  g.add(P(polySlab(edge, 0, 0.003, true), glow(R.water, '#7fc8f0', 0.18), 0, FLAG_Y, 0, FLAT));
  g.add(P(polySlab([[-0.03, -0.006], [0.02, -0.012], [0.034, -0.004], [0.006, 0.006]], 0, 0.001), '#ffffff', -0.02, FLAG_Y + 0.0035, -0.018, FLAT));
  // the leaf afloat, its stalk cocked up
  const leaf = group(0.04, FLAG_Y + 0.004, 0.012);
  leaf.rotation.set(0.04, 1.1, -0.03);
  leaf.scale.setScalar(0.62);
  leaf.add(P(polySlab([[0, -0.05], [0.025, -0.03], [0.05, -0.034], [0.04, -0.008], [0.06, 0.012], [0.03, 0.016], [0.02, 0.04], [0, 0.02], [-0.02, 0.04], [-0.03, 0.016], [-0.06, 0.012], [-0.04, -0.008], [-0.05, -0.034], [-0.025, -0.03]], 0, 0.003), '#d96a2b'));
  leaf.add(box(0.003, 0.002, 0.05, '#a8501f', 0, 0.003, -0.005, FLAT));
  leaf.add(beam([0, 0.003, 0.04], [0, 0.016, 0.062], 0.004, '#8a5530', FLAT));
  g.add(leaf);
  // the ring of a drop
  const ring = live(P(G.tor(1, 0.12, 3, 14), '#e9f8ff', -0.03, FLAG_Y + 0.004, 0.0, { r: [RIGHT, 0, 0], noCast: true }));
  ring.scale.setScalar(0.01);
  g.add(ring);
  g.userData.tick = (env) => {
    const u = (env.t * 0.45 + seed * 0.3) % 1;
    const r = 0.004 + u * 0.04;
    ring.scale.set(r, r, r);
    ring.visible = u < 0.85;
  };
  return g;
}

/**
 * A snail crossing a flag, its silver trail drying behind it across the joint: a brown banded
 * shell wound tight, the soft grey foot stretching and drawing in, eye stalks feeling the air.
 */
export function nxSnail() {
  const g = group();
  const trail = [[-0.2, 0, -0.14], [-0.14, 0, -0.1], [-0.1, 0, -0.04], [-0.04, 0, -0.02], [0.0, 0, 0.0]];
  g.add(P(bar(trail.map(([x, , z]) => [x, 0, z]), 0.009, { sides: 6 }), glow('#c9d3de', '#eef6ff', 0.2), 0, FLAG_Y + 0.0005, 0, { s: [1, 0.12, 1], noCast: true }));
  for (const [x, z] of [[-0.17, -0.125], [-0.07, -0.026]]) g.add(ball(0.0025, '#eef4fa', x, FLAG_Y + 0.002, z, FLAT, 4, 3));
  const sn = live(group(0.012, FLAG_Y, 0.008));
  sn.rotation.y = 1.0;
  sn.scale.setScalar(1.35);
  const foot = live(group());
  foot.add(P(G.sph(1, 8, 5), '#b9b2a8', 0, 0.007, 0.01, { s: [0.013, 0.009, 0.045] }));
  foot.add(P(G.sph(1, 7, 4), '#c9c2b8', 0, 0.012, 0.042, { s: [0.01, 0.01, 0.014] }));
  const stalks = live(group(0, 0.016, 0.05));
  for (const sx of [-1, 1]) {
    stalks.add(beam([sx * 0.002, 0, 0], [sx * 0.008, 0.022, 0.008], 0.003, '#b9b2a8', FLAT));
    stalks.add(ball(0.003, '#3a3440', sx * 0.008, 0.023, 0.008, FLAT, 4, 3));
  }
  foot.add(stalks);
  sn.add(foot);
  // the shell: a banded whorl, a smaller one on it and its tip
  const shell = group(0, 0.03, -0.004);
  shell.rotation.set(0, RIGHT, 0.15);
  shell.add(P(G.tor(0.016, 0.011, 6, 12), '#a8734c'));
  shell.add(P(G.tor(0.0165, 0.0035, 3, 12), '#e6c08a', 0, 0, 0.009, { noCast: true }));
  shell.add(P(G.tor(0.007, 0.006, 5, 10), '#8a5a34', 0, 0.004, 0.006));
  shell.add(ball(0.006, '#6a3f22', 0, 0.004, 0.01, FLAT, 6, 4));
  sn.add(shell);
  g.add(sn);
  g.userData.tick = (env) => {
    const k = (Math.sin(env.t * 0.9) + 1) / 2;
    foot.scale.set(1, 1, 0.9 + 0.18 * k);
    stalks.rotation.set(Math.sin(env.t * 1.7) * 0.25, Math.sin(env.t * 1.1) * 0.3, 0);
  };
  return g;
}

/** Moss and a weed in a joint of the flags: cushions of two greens, by seed a daisy or a fern. */
export function nxMoss({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 13 + 7);
  const greens = ['#6fae4e', '#8cc45a', '#4f9a45', '#a6cf62'];
  const n = 5 + Math.floor(Q() * 3);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) - 0.5) * 0.12 + (Q() - 0.5) * 0.02;
    const r = 0.008 + Q() * 0.008;
    g.add(P(G.ico(1, 0), pick(Q, greens), x, FLAG_Y, (Q() - 0.5) * 0.012, { s: [r * 1.3, r * 0.7, r], r: [0, Q() * TAU, 0] }));
  }
  if (seed % 2) {
    // a daisy on its stalk, two leaves at its foot
    const x = (Q() - 0.5) * 0.06;
    g.add(beam([x, FLAG_Y, 0], [x + 0.004, FLAG_Y + 0.04, 0.002], 0.003, '#4f9a45', FLAT));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      g.add(P(G.sph(1, 4, 3), '#ffffff', x + 0.004 + Math.cos(a) * 0.008, FLAG_Y + 0.041, 0.002 + Math.sin(a) * 0.008, { s: [0.007, 0.002, 0.003], r: [0, -a, 0], noCast: true }));
    }
    g.add(ball(0.004, '#ffcb47', x + 0.004, FLAG_Y + 0.043, 0.002, FLAT, 5, 3));
    for (const sx of [-1, 1]) g.add(P(G.sph(1, 5, 3), '#5faa4a', x + sx * 0.012, FLAG_Y + 0.003, 0, { s: [0.012, 0.003, 0.005], r: [0, sx * 0.4, 0] }));
  } else {
    // a little fern unrolling
    const x = (Q() - 0.5) * 0.05;
    for (let i = 0; i < 3; i++) {
      const a = -0.6 + i * 0.6;
      g.add(P(bar([[x, FLAG_Y, 0], [x + Math.sin(a) * 0.016, FLAG_Y + 0.024, Math.cos(a) * 0.006], [x + Math.sin(a) * 0.03, FLAG_Y + 0.03, Math.cos(a) * 0.012]], 0.004, { sides: 4 }), '#5faa4a', 0, 0, 0, FLAT));
    }
    g.add(P(G.tor(0.005, 0.002, 3, 8), '#4f9a45', x, FLAG_Y + 0.036, 0, { noCast: true }));
  }
  return g;
}

/** A knitted glove dropped on the flags, fingers curled, a striped rib at the cuff and a pom of a tassel. */
export function nxGlove() {
  const g = group();
  const wool = '#3f6fc0';
  const woolDark = '#2d528f';
  const palm = [[-0.032, -0.04], [0.032, -0.04], [0.036, 0.0], [0.034, 0.036], [-0.034, 0.036], [-0.038, 0.0]];
  g.add(P(polySlab(palm, 0, 0.014, true), wool, 0, FLAG_Y, 0));
  // four fingers, the first two curled under a little
  [[-0.024, 0.06, 0.2], [-0.008, 0.07, -0.05], [0.008, 0.066, 0.05], [0.023, 0.052, -0.1]].forEach(([x, len, bend], i) => {
    const tip = [x + Math.sin(bend) * len, FLAG_Y + 0.006 + (i < 2 ? 0.002 : 0), -0.035 - Math.cos(bend) * len];
    const mid = [(x + tip[0]) / 2, FLAG_Y + 0.009, (-0.035 + tip[2]) / 2];
    g.add(P(bar([[x, FLAG_Y + 0.007, -0.03], mid, tip], 0.0075, { sides: 6 }), i % 2 ? wool : woolDark));
    g.add(ball(0.0075, i % 2 ? wool : woolDark, tip[0], tip[1], tip[2], FLAT, 6, 4));
  });
  // the thumb, out to the side
  g.add(P(bar([[0.03, FLAG_Y + 0.007, -0.005], [0.05, FLAG_Y + 0.008, -0.02], [0.062, FLAG_Y + 0.007, -0.04]], 0.008, { sides: 6 }), wool));
  g.add(ball(0.008, wool, 0.062, FLAG_Y + 0.007, -0.04, FLAT, 6, 4));
  // the cuff: ribbed, with a white stripe and a red one, and a pom on a cord
  g.add(blk(0.074, 0.016, 0.03, woolDark, 0, FLAG_Y, 0.05, { r: [0, 0.05, 0] }));
  for (let i = 0; i < 7; i++) g.add(box(0.004, 0.003, 0.03, wool, (i - 3) * 0.01, FLAG_Y + 0.017, 0.05, FLAT));
  g.add(box(0.075, 0.004, 0.006, '#fffaf0', 0, FLAG_Y + 0.016, 0.043, FLAT));
  g.add(box(0.075, 0.004, 0.005, '#e4483c', 0, FLAG_Y + 0.016, 0.056, FLAT));
  // the back of the hand: three raised stitch lines and a little white star of a motif
  for (const x of [-0.016, 0, 0.016]) g.add(box(0.002, 0.002, 0.05, woolDark, x, FLAG_Y + 0.015, -0.008, FLAT));
  for (let i = 0; i < 3; i++) g.add(box(0.014, 0.002, 0.003, '#fffaf0', 0, FLAG_Y + 0.016, 0.014, { r: [0, (i * Math.PI) / 3, 0], noCast: true }));
  g.add(beam([0.03, FLAG_Y + 0.008, 0.062], [0.05, FLAG_Y + 0.003, 0.085], 0.003, '#fffaf0', FLAT));
  g.add(P(G.ico(0.011, 0), '#fffaf0', 0.052, FLAG_Y + 0.009, 0.09));
  return g;
}

/**
 * Half a sandwich on the flags, two bites out of it, its lettuce frilling out, crumbs about; and
 * a pigeon a step away, eyeing it, head cocked, bobbing up its nerve.
 */
export function nxSandwichPigeon() {
  const g = group();
  // the slice: a triangle with two scalloped bites out of its long side
  const tri = [[-0.05, -0.04], [0.05, -0.04], [0.018, 0.0], [0.024, 0.014], [0.006, 0.02], [-0.006, 0.026], [0.0, 0.04], [-0.014, 0.046], [-0.05, 0.05]];
  const sw = group(0.03, FLAG_Y, 0.0);
  sw.rotation.y = 0.4;
  sw.add(P(polySlab(tri, 0, 0.008), '#c98d4a'));
  sw.add(P(polySlab(tri.map(([x, z]) => [mm(x * 0.88 - 0.004), mm(z * 0.88)]), 0, 0.009), '#f6e7c4', 0, 0, 0, FLAT));
  sw.add(P(polySlab(tri.map(([x, z]) => [mm(x * 1.08), mm(z * 1.06)]), 0, 0.004, true), '#7fce58', 0, 0.009, 0, FLAT));
  sw.add(P(polySlab(tri.map(([x, z]) => [mm(x * 0.96), mm(z * 0.96)]), 0, 0.004), '#ffd24d', 0, 0.013, 0, FLAT));
  for (const [x, z] of [[-0.02, -0.01], [0.012, -0.022]]) sw.add(cyl(0.012, 0.012, 0.004, 9, '#e4483c', x, 0.016, z, FLAT));
  sw.add(P(polySlab(tri, 0, 0.008), '#c98d4a', 0, 0.02, 0));
  sw.add(P(polySlab(tri.map(([x, z]) => [mm(x * 0.88 - 0.004), mm(z * 0.88)]), 0, 0.001), '#fbefd2', 0, 0.028, 0, FLAT));
  g.add(sw);
  for (const [x, z] of [[0.07, 0.03], [0.064, 0.046], [0.09, 0.012], [-0.01, 0.07], [0.04, 0.072]]) g.add(box(0.005, 0.004, 0.005, '#e9c98e', x, FLAG_Y + 0.002, z, { r: [0, x * 40, 0], noCast: true }));
  // the pigeon: a wood pigeon, plumper and pinker than the one under the umbrella
  const pg = live(group(-0.075, FLAG_Y, -0.02));
  pg.rotation.y = 1.25;
  pg.scale.setScalar(1.3);
  pg.add(P(G.sph(1, 8, 6), '#9aa0b4', 0, 0.036, 0, { s: [0.032, 0.03, 0.048] }));
  pg.add(P(G.sph(1, 7, 5), '#d9a6b0', 0, 0.034, 0.024, { s: [0.024, 0.022, 0.022], noCast: true }));
  for (const sx of [-1, 1]) {
    pg.add(P(G.sph(1, 6, 4), '#7d8399', sx * 0.016, 0.044, -0.012, { s: [0.016, 0.016, 0.04], r: [0.15, 0, sx * 0.2] }));
    pg.add(box(0.012, 0.002, 0.004, '#3a3848', sx * 0.022, 0.05, -0.012, { r: [0, 0, sx * 0.4], noCast: true }));
    pg.add(blk(0.004, 0.014, 0.004, '#e46a6a', sx * 0.01, 0, 0.004, FLAT));
  }
  pg.add(box(0.032, 0.006, 0.04, '#5f6578', 0, 0.034, -0.054, { r: [-0.25, 0, 0] }));
  pg.add(box(0.034, 0.002, 0.006, '#3a3848', 0, 0.031, -0.072, { r: [-0.25, 0, 0], noCast: true }));
  const head = live(group(0, 0.056, 0.03));
  head.add(P(G.sph(0.018, 7, 5), '#a9afc2', 0, 0.012, 0.006));
  head.add(P(G.sph(1, 6, 4), '#6fbf8f', 0, -0.002, 0, { s: [0.02, 0.012, 0.014], noCast: true }));
  head.add(box(0.012, 0.004, 0.004, '#fffaf0', 0.016, -0.004, -0.002, { r: [0, 0, 0.3], noCast: true }));
  head.add(P(G.cone(0.005, 0.016, 4), '#ffab3a', 0, 0.01, 0.028, { r: [RIGHT, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) head.add(ball(0.004, '#ffcf3a', sx * 0.011, 0.016, 0.016, FLAT, 4, 3));
  pg.add(head);
  g.add(pg);
  g.userData.tick = (env) => {
    const t = env.t;
    // bob, bob, a cocked look, a pause: four seconds round
    const u = (t * 0.25) % 1;
    const bob = u < 0.4 ? Math.max(0, Math.sin(u * 2.5 * TAU)) : 0;
    head.position.set(0, 0.056 - bob * 0.006, 0.03 + bob * 0.012);
    head.rotation.set(bob * 0.35, 0, u > 0.45 && u < 0.85 ? 0.45 : 0);
  };
  return g;
}

/** A conker split from its spiny case: the case gaping in two halves, the nut out, glossy, and one still in its bed. */
export function nxConker() {
  const g = group();
  const spines = (cx, cz, r, n, seed) => {
    const Q = rng(seed);
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = Q() * TAU;
      const e = 0.2 + Q() * 1.0;
      const x = Math.cos(a) * Math.cos(e) * r;
      const z = Math.sin(a) * Math.cos(e) * r;
      const y = Math.sin(e) * r * 0.7;
      out.push(P(G.cone(0.004, 0.018, 4), '#8cc45a', cx + x, FLAG_Y + y + 0.004, cz + z, { r: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9], noCast: true }));
    }
    return out;
  };
  // the two halves of the case, cups up, cream pith inside
  [[-0.03, 0.0, 0.3], [0.03, 0.012, -0.4]].forEach(([x, z, tilt], i) => {
    const half = group(x, FLAG_Y, z);
    half.rotation.set(0, i * 2.2, tilt * 0.4);
    half.add(P(G.dome(0.03, 9, 4), '#6fae4e', 0, 0.028, 0, { r: [Math.PI, 0, 0], s: [1, 0.85, 1] }));
    half.add(cyl(0.027, 0.027, 0.002, 10, '#e9d9a8', 0, 0.026, 0, FLAT));
    g.add(half);
    g.add(...spines(x, z, 0.03, 12, i + 3));
  });
  // one nut still in its bed
  g.add(P(G.sph(1, 9, 6), '#8a3f1e', 0.03, FLAG_Y + 0.038, 0.012, { s: [0.016, 0.012, 0.015] }));
  // the loose one, glossy, with its pale cap and a gleam
  g.add(P(G.sph(1, 10, 7), '#7a3418', -0.002, FLAG_Y + 0.017, 0.05, { s: [0.022, 0.017, 0.02] }));
  g.add(P(G.sph(1, 7, 4), '#d9c08a', -0.002, FLAG_Y + 0.03, 0.05, { s: [0.012, 0.005, 0.011], noCast: true }));
  g.add(P(G.sph(1, 5, 3), '#d98a62', 0.01, FLAG_Y + 0.026, 0.06, { s: [0.006, 0.003, 0.004], noCast: true }));
  return g;
}

/** A paper bag gone sodden in the rain: slumped, its top rolled, dark blots of wet, a torn corner, two chips escaping. */
export function nxPaperBag() {
  const g = group();
  const kraft = '#c9a06a';
  const wet = '#9c7444';
  // the bag on its side, slumped, its mouth open toward +x
  const body = group(0, FLAG_Y, 0);
  body.rotation.z = 0.04;
  body.add(P(frustum(0.1, 0.07, 0.1, 0.03, 0.036), kraft, -0.012, 0, 0, { r: [0, 0, 0] }));
  body.add(P(frustum(0.1, 0.03, 0.096, 0.026, 0.004), '#b98d58', -0.012, 0.036, 0, FLAT));
  // the mouth: a dark inside, its lip crumpled
  body.add(box(0.004, 0.026, 0.056, '#5a3f22', 0.04, 0.016, 0, FLAT));
  body.add(P(bar([[0.04, 0.032, -0.03], [0.046, 0.04, -0.012], [0.042, 0.034, 0.006], [0.048, 0.04, 0.022], [0.04, 0.032, 0.032]], 0.004, { sides: 4 }), kraft));
  // the folded bottom at the far end, and the side gusset crease
  body.add(box(0.006, 0.03, 0.068, '#a07a4a', -0.064, 0.016, 0));
  body.add(box(0.096, 0.002, 0.003, '#a07a4a', -0.012, 0.0365, 0.012, FLAT));
  // the wet: dark blots soaking through, and the sag where it went soft
  for (const [x, z, r] of [[-0.03, -0.008, 0.02], [0.012, 0.016, 0.013], [-0.05, 0.02, 0.01]]) body.add(P(G.sph(1, 8, 3), wet, x, 0.037, z, { s: [r, 0.0012, r * 0.8], noCast: true }));
  body.add(P(polySlab([[0, 0], [0.022, 0.0], [0.004, 0.02]], 0, 0.002), kraft, 0.02, 0.02, -0.036, { r: [RIGHT - 0.3, 0, 0.2] }));
  g.add(body);
  // chips spilling out of the mouth onto the stone
  [[0.062, 0.004, 0.6, '#ffd24d'], [0.072, -0.02, -0.3, '#f0b73c'], [0.09, 0.016, 1.2, '#ffd24d'], [0.052, 0.024, 0.2, '#e9a83a']].forEach(([x, z, r, c]) => g.add(box(0.03, 0.008, 0.008, c, x, FLAG_Y + 0.004, z, { r: [0, r, 0] })));
  return g;
}

// ---------------------------------------------------------------- B: the little scene

/** Where B's things stand (panel coordinates): keep in step with tools/city/london_faces/nx.py. */
const B_HILL = { x: -0.38, z: -0.08 };
const heathY = (x, z) => hillY(x - B_HILL.x, z - B_HILL.z);
const B_FLYERS = [[-0.5, -0.16], [-0.36, -0.2], [-0.24, -0.12]];
const B_KITES = [[K.red, K.yellow], [K.blue, K.white], [K.violet, K.pink]];
const B_DOG0 = [-0.1, -0.02];
const B_DOG1 = [0.4, 0.22];
const B_T = { knot: 1.5, tied: 3.0, down: 3.6, lift: 4.2, drift: 7.0, drop: 7.45, free: 9.5 };

function kiteFigure(tints, i) {
  const k = ghost(live(group()));
  k.rotation.order = 'YXZ';
  const sail = fuse(`nxKite|${tints.join()}`, () => [
    P(polySlab([[0, -0.07], [-0.045, -0.012], [0, 0.05]], 0, 0.003), tints[0], 0, 0, 0, { r: [RIGHT, 0, 0] }),
    P(polySlab([[0, -0.07], [0, 0.05], [0.045, -0.012]], 0, 0.003), tints[1], 0, 0, 0, { r: [RIGHT, 0, 0] }),
    box(0.003, 0.12, 0.004, K.woodDark, 0, 0.01, -0.002, FLAT),
    box(0.09, 0.003, 0.004, K.woodDark, 0, 0.012, -0.002, FLAT),
  ]);
  const tail = fuse(`nxKiteTail|${tints[1]}`, () => [
    beam([0, -0.05, 0], [0.012, -0.1, 0], 0.002, K.white, FLAT),
    beam([0.012, -0.1, 0], [-0.006, -0.15, 0], 0.002, K.white, FLAT),
    beam([-0.006, -0.15, 0], [0.004, -0.19, 0], 0.002, K.white, FLAT),
    ...[[0.006, -0.075], [0.004, -0.125], [-0.002, -0.17]].map(([x, y], j) => box(0.022, 0.009, 0.004, tints[j % 2], x, y, 0, { r: [0, 0, 0.5], noCast: true })),
  ]);
  k.add(sail, tail);
  k.userData.tail = tail;
  k.userData.phase = i * 2.1;
  return k;
}

const bAt = new THREE.Vector3();

/** The dog's place at s (panel coordinates, y above the land), and how high its knot rides over it. */
function bDogAt(s, out) {
  const [x0, z0] = B_DOG0;
  const [x1, z1] = B_DOG1;
  const y0 = heathY(x0, z0);
  if (s < B_T.down) return out.set(x0, y0, z0);
  if (s < B_T.lift) return out.set(x0, y0 + smooth((s - B_T.down) / (B_T.lift - B_T.down)) * 0.07, z0);
  if (s < B_T.drift) {
    const k = smooth((s - B_T.lift) / (B_T.drift - B_T.lift));
    const x = lerp(x0, x1, k);
    const z = lerp(z0, z1, k) + Math.sin(k * Math.PI) * -0.06;
    // a little above the ground under it, higher in the middle of the crossing
    const ground = Math.max(heathY(x, z), 0);
    const y = Math.max(ground + 0.08, lerp(y0 + 0.07, 0.16, k) + Math.sin(k * Math.PI) * 0.08);
    return out.set(x, y + Math.sin(s * 5) * 0.006, z);
  }
  if (s < B_T.drop) {
    const k = (s - B_T.drift) / (B_T.drop - B_T.drift);
    return out.set(x1, lerp(0.16, WATER - 0.045, k * k), z1);
  }
  const u = s - B_T.drop;
  const a = u * 0.8;
  return out.set(x1 + Math.sin(a) * 0.035, WATER - 0.045 + Math.sin(u * 4) * 0.003, z1 - 0.035 + Math.cos(a) * 0.035);
}

/**
 * B's scene: three kite flyers on the top of Parliament Hill. The kites cross, wind into one knot,
 * swoop and catch the collar of a little dog on the slope, lift it a hand's height and carry it
 * east over the Heath; a gust snatches the knot up and drops the dog into the bathing pond with a
 * splash among the swimmers. The kites shake themselves free; the dog paddles round and round.
 */
export function nxHeathScene() {
  const g = group();
  const flyers = B_FLYERS.map(([x, z], i) => {
    const f = fuse(`nxFlyer|${i}`, () => [
      ...personParts([K.teal, K.yellow, K.red][i], { head: SKIN[i], hat: [K.blue, null, K.yellow][i] }),
      box(0.012, 0.05, 0.012, [K.teal, K.yellow, K.red][i], 0.022, 0.1, 0.014, { r: [1.1, 0, 0] }),
    ]);
    f.scale.setScalar(0.8);
    f.position.set(x, heathY(x, z), z);
    g.add(f);
    return f;
  });
  const kites = B_KITES.map((t, i) => kiteFigure(t, i));
  const lines = kites.map(() => ghost(cord(K.white, 0.0022)));
  g.add(...kites, ...lines);
  // the tangle of string in the middle of the knot
  const tangle = ghost(fuse('nxTangle', () => [
    P(G.tor(0.016, 0.0018, 3, 10), K.white, 0, 0, 0, { r: [0.4, 0.2, 0] }),
    P(G.tor(0.014, 0.0018, 3, 10), K.white, 0, 0, 0, { r: [1.5, 0.9, 0.3] }),
    P(G.tor(0.012, 0.0018, 3, 10), K.white, 0, 0, 0, { r: [0.2, 1.6, 1.1] }),
  ]));
  g.add(tangle);
  const leash = ghost(cord(K.white, 0.0022));
  g.add(leash);
  // the dog
  const dog = ghost(fuse('nxHeathDog', () => [
    ...dogParts('#f2f0ea', '#3d2b35'),
    P(G.tor(0.026, 0.005, 4, 10), K.red, 0.06, 0.1, 0, { r: [0, RIGHT, 0.6], noCast: true }),
  ]));
  dog.scale.setScalar(0.75);
  g.add(dog);
  const splash = burst('nxDogSplash', WATER_DROPS, 0.12);
  const ring = ghost(live(P(G.tor(1, 0.08, 3, 16), '#e9f8ff', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true })));
  g.add(splash, ring);
  // gust streaks
  const gusts = [0, 1, 2].map((i) => {
    const m = ghost(live(box(0.16, 0.003, 0.003, K.white, 0, 0, 0, FLAT)));
    g.add(m);
    return m;
  });
  span(g, [[-1, 0.9, -1], [1, 0, 1]]);

  const hands = flyers.map((f) => new THREE.Vector3());
  const idle = (i, t, out) => {
    const [fx, fz] = B_FLYERS[i];
    const ph = i * 2.1;
    return out.set(fx + 0.24 + i * 0.06 + Math.sin(t * 0.6 + ph) * 0.05, heathY(fx, fz) + 0.4 + i * 0.05 + Math.sin(t * 1.3 + ph) * 0.03, fz - 0.1 + Math.cos(t * 0.8 + ph) * 0.05);
  };
  const knotOff = (i, s, out) => {
    const a = (i / 3) * TAU + s * 3;
    return out.set(Math.cos(a) * 0.032, Math.sin(a * 1.3) * 0.016, Math.sin(a) * 0.032);
  };
  const tmp = new THREE.Vector3();
  const off = new THREE.Vector3();
  const knot = new THREE.Vector3();
  const free = new THREE.Vector3();

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // where the knot is: high over the flyers at first, down onto the dog, over the pond, up in the gust
    bDogAt(Math.max(s, 0), bAt);
    let tied = 0;
    if (s >= B_T.knot && s < B_T.free) {
      if (s < B_T.tied) {
        knot.set(-0.2, heathY(-0.2, -0.2) + 0.46, -0.2);
      } else if (s < B_T.drop) {
        tmp.set(-0.2, heathY(-0.2, -0.2) + 0.46, -0.2);
        knot.copy(bAt).add(off.set(0, 0.13, 0));
        if (s < B_T.down) knot.lerpVectors(tmp, knot, smooth((s - B_T.tied) / (B_T.down - B_T.tied)));
      } else {
        const k = easeOut((s - B_T.drop) / 0.8);
        knot.set(B_DOG1[0] - k * 0.1, lerp(0.29, 0.6, k), B_DOG1[1] - k * 0.2);
      }
      // how far into the knot the kites are
      tied = s < B_T.tied ? smooth((s - B_T.knot) / (B_T.tied - B_T.knot)) : s < B_T.drop + 0.6 ? 1 : 1 - smooth((s - B_T.drop - 0.6) / (B_T.free - B_T.drop - 0.6));
    }
    kites.forEach((k, i) => {
      idle(i, t, free);
      if (tied > 0) {
        knotOff(i, s, off);
        tmp.copy(knot).add(off);
        k.position.lerpVectors(free, tmp, tied);
        k.rotation.set(-0.3 + tied * Math.sin(s * 4 + i) * 1.2, 0.3 + tied * s * 2.5 + i, tied * Math.cos(s * 3 + i) * 0.8);
      } else {
        k.position.copy(free);
        k.rotation.set(-0.25 + Math.sin(t * 1.1 + i) * 0.1, 0.25 + Math.sin(t * 0.5 + i) * 0.25, Math.sin(t * 0.9 + i * 2) * 0.25);
      }
      k.userData.tail.rotation.z = Math.sin(t * 2.3 + i) * 0.3;
      k.userData.tail.scale.y = 1 - tied * 0.75;
      // the flyer leans toward the pull; the line runs from the hand
      const f = flyers[i];
      const pull = s > B_T.tied && s < B_T.free ? hump(s, B_T.tied, B_T.free) : 0;
      f.rotation.set(0, Math.atan2(k.position.x - f.position.x, k.position.z - f.position.z), 0);
      f.rotateX(0.05 + pull * 0.28);
      hands[i].set(0.022, 0.112, 0.036).applyMatrix4(f.matrix.compose(f.position, f.quaternion, f.scale));
      stretch(lines[i], hands[i].x, hands[i].y, hands[i].z, k.position.x, k.position.y - 0.04, k.position.z);
    });
    tangle.visible = tied > 0.5;
    tangle.position.copy(knot);
    tangle.rotation.set(s * 2, s * 3, 0);
    // the dog
    dog.position.copy(bAt);
    const carried = s >= B_T.down && s < B_T.drop;
    const swimming = s >= B_T.drop;
    if (s < B_T.down) {
      dog.rotation.set(0, -0.6 + Math.sin(t * 0.7) * 0.4, 0);
      dog.position.y += s > B_T.tied ? Math.abs(Math.sin(t * 8)) * 0.01 : 0;
    } else if (carried) {
      const fall = s > B_T.drift ? (s - B_T.drift) / (B_T.drop - B_T.drift) : 0;
      dog.rotation.set(Math.sin(s * 9) * 0.15, -0.6 + s * 0.2, Math.sin(s * 7) * 0.2 + fall * 1.2);
    } else {
      const u = s - B_T.drop;
      dog.rotation.set(0, -u * 0.8 + Math.PI, Math.sin(u * 4) * 0.05);
    }
    leash.visible = carried && s < B_T.drift;
    if (leash.visible) stretch(leash, knot.x, knot.y - 0.01, knot.z, bAt.x + 0.03, bAt.y + 0.08, bAt.z);
    // splash and rings where it lands
    splash.visible = false;
    ring.visible = false;
    if (swimming) {
      const u = s - B_T.drop;
      burstPose(splash, u / 1.1, B_DOG1[0], WATER, B_DOG1[1], { size: 0.1, height: 0.1 });
      ring.visible = true;
      const r = u < 2.5 ? 0.02 + u * 0.05 : 0.05 + ((u * 0.5) % 1) * 0.03;
      ring.position.set(bAt.x, WATER + 0.002, bAt.z);
      ring.scale.set(r, r, Math.min(r, 0.05));
    }
    // the gust
    gusts.forEach((m, i) => {
      const k = (s - (B_T.drift - 0.3) - i * 0.12) / 0.8;
      m.visible = k > 0 && k < 1;
      if (m.visible) m.position.set(lerp(-0.4, 0.9, k), 0.35 + i * 0.07, 0.1 + i * 0.06);
    });
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

// ---------------------------------------------------------------- F: the little scene

/** Where F's things stand (panel coordinates): keep in step with tools/city/london_faces/nx.py. */
const F_CAST = [-0.32, 0.1];
const F_CHEM = [0.58, -0.56];
const F_CHEM_S = 1.35;
const F_VIOLIN_S = 1.3;
const F_VIOLIN = [0.56, 0.4, -35];
const F_FLASK = CHEM_FLASK;
const F_TRAIL = [[-0.32, 0.1], [-0.12, 0.0], [0.08, 0.04], [0.24, -0.12], [0.3, -0.22]];
const F_T = { lift: 1.0, slide: 1.5, stop: 5.5, foam: 5.9, foamTop: 6.8, bow: 7.4, note1: 7.95, note2: 8.55, rest: 9.4, done: 9.9 };
const F_GLASS_Y = 0.1;

const fAt = { x: 0, z: 0, y: 0, heading: 0 };
const F_TRAIL_LEN = F_TRAIL.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - F_TRAIL[i][0], p[1] - F_TRAIL[i][1]), 0);

function magnifierParts() {
  return [
    P(G.tor(0.075, 0.008, 5, 18), D.brass, 0, 0, 0, { r: [RIGHT, 0, 0] }),
    P(G.cyl(0.072, 0.072, 0.004, 18), glassMat(), 0, 0, 0, FLAT),
    cyl(0.008, 0.01, 0.024, 8, D.brassDark, 0.088, -0.004, 0, { r: [0, 0, RIGHT] }),
    P(turned([[0, 0], [0.01, 0], [0.013, 0.03], [0.012, 0.09], [0.015, 0.11], [0, 0.12]], 8), D.ebony, 0.098, 0, 0, { r: [0, 0, -RIGHT] }),
  ];
}

function noteParts(two) {
  const out = [
    P(G.sph(1, 7, 5), D.ink, 0, 0, 0, { s: [0.016, 0.011, 0.006], r: [0, 0, 0.4] }),
    box(0.004, 0.06, 0.004, D.ink, 0.013, 0.03, 0, FLAT),
    box(0.004, 0.028, 0.004, D.ink, 0.022, 0.05, 0, { r: [0, 0, 0.9], noCast: true }),
  ];
  if (two) {
    out.push(P(G.sph(1, 7, 5), D.ink, 0.034, 0.008, 0, { s: [0.016, 0.011, 0.006], r: [0, 0, 0.4] }));
    out.push(box(0.004, 0.06, 0.004, D.ink, 0.047, 0.038, 0, FLAT));
    out[2] = box(0.04, 0.008, 0.004, D.ink, 0.03, 0.062, 0, { r: [0, 0, 0.2], noCast: true });
  }
  return out;
}

/**
 * F's scene: the magnifying glass lifts off the footprint cast and slides over the desk by
 * itself; a trail of muddy footprints comes up under it, step by step, straight to the chemistry
 * set, where the green flask bubbles over in a heap of foam; then the bow rises off the desk and
 * the violin plays two notes. The glass settles on the blotter where the trail ends.
 */
export function nxBakerScene() {
  const g = group();
  const glass = ghost(fuse('nxMagnifier', magnifierParts));
  g.add(glass);
  // the footprints, left and right, along the trail
  const prints = [];
  const step = 0.075;
  for (let d = 0.2, i = 0; d < F_TRAIL_LEN - 0.02; d += step, i++) {
    along(F_TRAIL, d, fAt);
    const side = i % 2 ? 1 : -1;
    const px = fAt.x + Math.cos(fAt.heading) * 0.03 * side;
    const pz = fAt.z - Math.sin(fAt.heading) * 0.03 * side;
    const p = ghost(fuse(`nxPrint|${side}`, () => [
      P(G.sph(1, 8, 3), '#4a3220', 0, 0, 0.008, { s: [0.014, 0.002, 0.022] }),
      P(G.sph(1, 7, 3), '#4a3220', 0, 0, -0.024, { s: [0.011, 0.002, 0.011] }),
      box(0.008, 0.002, 0.003, '#4a3220', side * 0.004, 0, 0.034, FLAT),
    ]));
    p.position.set(mm(px), 0.009, mm(pz));
    p.rotation.y = fAt.heading;
    p.userData.k = 1.5;
    p.userData.d = d;
    p.visible = false;
    prints.push(p);
    g.add(p);
  }
  // the foam out of the flask, and its drips
  const foam = ghost(fuse('nxFoam', () => [
    ball(0.02, '#8ff0a8', 0, 0.01, 0, FLAT, 7, 5),
    ball(0.016, '#b9f5c4', 0.014, 0.024, 0.006, FLAT, 7, 5),
    ball(0.015, '#6fe08a', -0.012, 0.022, -0.008, FLAT, 7, 5),
    ball(0.012, '#b9f5c4', 0.002, 0.036, 0.004, FLAT, 6, 4),
  ]));
  const drips = [0, 1, 2].map((i) => {
    return ghost(live(P(G.sph(1, 6, 4), '#6fe08a', 0, 0, 0, { s: [0.008, 0.016, 0.008], noCast: true })));
  });
  const spill = ghost(live(P(G.cyl(1, 1, 0.003, 12), '#6fe08a', 0, 0, 0, FLAT)));
  const cf = group(F_CHEM[0], 0, F_CHEM[1]);
  cf.scale.setScalar(F_CHEM_S);
  cf.add(foam, spill, ...drips);
  g.add(cf);
  // the violin's bow and its notes, in the violin's own frame
  const vf = group(F_VIOLIN[0], 0, F_VIOLIN[1]);
  vf.rotation.y = THREE.MathUtils.degToRad(F_VIOLIN[2]);
  vf.scale.setScalar(F_VIOLIN_S);
  const bow = ghost(live(group()));
  bow.add(bowParts(0, 0, 0));
  vf.add(bow);
  const notes = [false, true].map((two) => {
    const n = ghost(fuse(`nxNote|${two}`, () => noteParts(two)));
    n.visible = false;
    vf.add(n);
    return n;
  });
  g.add(vf);
  span(g, [[-1, 0.5, -1], [1, 0, 1]]);

  const REST = { x: 0.16, y: 0, z: 0, ry: 0 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // the glass
    let d = 0;
    if (s < F_T.lift) {
      glass.position.set(F_CAST[0], 0.05, F_CAST[1]);
      glass.rotation.set(0, -0.5, 0);
    } else if (s < F_T.slide) {
      const k = smooth((s - F_T.lift) / (F_T.slide - F_T.lift));
      glass.position.set(F_CAST[0], lerp(0.05, F_GLASS_Y, k), F_CAST[1]);
      glass.rotation.set(0, -0.5, Math.sin(k * Math.PI) * 0.1);
    } else if (s < F_T.done) {
      const k = clamp01((s - F_T.slide) / (F_T.stop - F_T.slide));
      d = smooth(k) * F_TRAIL_LEN;
      along(F_TRAIL, d, fAt);
      const settle = smooth((s - F_T.rest) / (F_T.done - F_T.rest));
      glass.position.set(fAt.x, lerp(F_GLASS_Y + Math.sin(s * 3) * 0.006 * (1 - k), 0.016, settle), fAt.z);
      // the handle trails behind; at the end it tips toward the flask, then lies down
      const peer = hump(s, F_T.stop, F_T.bow) * 0.35;
      glass.rotation.set(0, fAt.heading + RIGHT, peer * (1 - settle));
    } else {
      d = F_TRAIL_LEN;
      along(F_TRAIL, d, fAt);
      glass.position.set(fAt.x, 0.016, fAt.z);
      glass.rotation.set(0, fAt.heading + RIGHT, 0);
    }
    if (s < F_T.slide) d = 0;
    for (const p of prints) {
      const k = clamp01((d - p.userData.d) / 0.05);
      p.visible = s >= 0 && k > 0;
      p.scale.set((0.3 + 0.7 * k) * 1.5, 1, (0.3 + 0.7 * k) * 1.5);
    }
    // the flask boils over
    const up = smooth((s - F_T.foam) / (F_T.foamTop - F_T.foam));
    const down = s > F_T.foamTop + 1.5 ? 1 - 0.55 * smooth((s - F_T.foamTop - 1.5) / 3) : 1;
    foam.visible = s >= F_T.foam;
    const neck = 0.014 + 0.06 + 0.064;
    foam.position.set(F_FLASK[0], neck + up * 0.02, F_FLASK[1]);
    foam.scale.setScalar(Math.max(0.01, up * down * (1 + Math.sin(t * 6) * 0.05)) * 1.6);
    drips.forEach((m, i) => {
      const a = i * 2.2 + 0.5;
      const k = clamp01((s - F_T.foam - 0.4 - i * 0.25) / 1.2);
      m.visible = s >= F_T.foam + 0.4 + i * 0.25;
      // down the outside of the glass: neck, then the cone
      const y = lerp(neck - 0.004, 0.022, k);
      const r = y > 0.074 ? 0.017 : lerp(0.054, 0.032, (y - 0.014) / 0.06);
      m.position.set(F_FLASK[0] + Math.sin(a) * r, y, F_FLASK[1] + Math.cos(a) * r);
    });
    spill.visible = s >= F_T.foam + 1.2;
    const sp = 0.06 * smooth((s - F_T.foam - 1.2) / 1.5);
    spill.scale.set(Math.max(0.001, sp), 1, Math.max(0.001, sp * 0.8));
    spill.position.set(F_FLASK[0] + 0.02, 0.0155, F_FLASK[1] + 0.02);
    // the violin: the bow lifts, turns across the strings, two strokes, and back to rest
    const lift = smooth((s - F_T.bow) / 0.5) * (1 - smooth((s - F_T.rest) / 0.5));
    const stroke = s > F_T.bow + 0.5 && s < F_T.rest ? Math.sin(((s - F_T.bow - 0.5) / (F_T.rest - F_T.bow - 0.5)) * Math.PI * 2) * 0.11 : 0;
    bow.position.set(lerp(REST.x, stroke, lift), lerp(0, VIOLIN_TOP + 0.012, lift) + hump(lift, 0, 1) * 0.12, lerp(REST.z, 0.036, lift));
    bow.rotation.set(0, lerp(0, RIGHT, lift), 0);
    notes.forEach((n, i) => {
      const at = i ? F_T.note2 : F_T.note1;
      const k = (s - at) / 2.2;
      n.visible = k > 0 && k < 1;
      if (!n.visible) return;
      n.position.set(-0.04 + i * 0.06 + Math.sin(k * 6 + i) * 0.02, 0.1 + k * 0.28, 0.02);
      n.rotation.set(0, -vf.rotation.y, Math.sin(k * 5) * 0.2);
      n.scale.setScalar(Math.min(1, k * 6) * (1 - k * k) * 1.4 + 0.001);
    });
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

// ---------------------------------------------------------------- D: the little scene

/** Where D's things stand (panel coordinates): keep in step with tools/city/london_faces/nx.py. */
const D_PUDDLE = [0.05, 0.2];
const D_BOOTS = [0.42, -0.5];
const D_BOWLER = [0.64, 0.3];
const D_BROLLY = [-0.45, -0.36];
const D_T = { cloud: 0.2, fill: RAIN.on, hop1: 3.0, hop2: 4.6, boat: 4.0, boatEnd: 8.0, sun: 8.0, bow: 8.4 };
/** Places with nothing standing on them, where the rain may fall to the ground: [x, z, r] to keep out of. */
const D_SOLID = [[-0.45, -0.36, 0.36], [0.5, -0.47, 0.17], [0.64, 0.3, 0.17], [-0.6, 0.42, 0.22], [-0.02, -0.66, 0.27], [0.3, 0.81, 0.1],
  [-0.3, 0.02, 0.13], [0.12, 0.6, 0.1], [0.89, 0.38, 0.09], [0.86, 0.6, 0.07], [0.84, -0.66, 0.06]];
/** The second, smaller puddle (nxPuddleSmall in nx.py): rings in it too while it rains. */
const D_PUDDLE2 = [-0.74, 0.04];

function puddleGeo() {
  return geo('nxPuddle', () => {
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const k = 1 + 0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.cos(a * 5);
      pts.push([mm(Math.cos(a) * 0.32 * k), mm(Math.sin(a) * 0.22 * k)]);
    }
    return polySlab(pts, 0, 0.004, true);
  });
}

function frogParts() {
  return [
    P(G.sph(1, 8, 6), R.frog, 0, 0.022, 0, { s: [0.03, 0.022, 0.036] }),
    P(G.sph(1, 7, 4), R.frogBelly, 0, 0.016, 0.01, { s: [0.024, 0.014, 0.026], noCast: true }),
    ...[-1, 1].flatMap((sx) => [
      ball(0.011, R.frog, sx * 0.016, 0.042, 0.018),
      ball(0.006, '#1d1a26', sx * 0.019, 0.048, 0.024, FLAT, 5, 4),
      P(G.sph(1, 6, 4), R.frogDark, sx * 0.03, 0.01, -0.016, { s: [0.012, 0.01, 0.024] }),
      box(0.008, 0.004, 0.02, R.frogDark, sx * 0.02, 0.004, 0.03, FLAT),
    ]),
    box(0.024, 0.003, 0.003, '#b5546b', 0, 0.03, 0.035, FLAT),
  ];
}

function paperBoatParts() {
  return [
    P(frustum(0.11, 0.05, 0.17, 0.065, 0.04), R.paper, 0, 0, 0),
    P(polySlab([[-0.07, 0], [0.07, 0], [0, -0.1]], 0, 0.004), R.paperShade, 0, 0.038, 0.004, { r: [RIGHT, 0, 0] }),
    P(polySlab([[-0.06, 0], [0.06, 0], [0, -0.085]], 0, 0.004), R.paper, 0, 0.038, -0.006, { r: [RIGHT, 0, 0] }),
    box(0.06, 0.012, 0.002, '#b9b4c4', -0.01, 0.07, 0.007, FLAT),
    box(0.04, 0.008, 0.002, '#b9b4c4', 0.0, 0.055, 0.007, FLAT),
  ];
}

const dHop = new THREE.Vector3();

/** Where the frog is at s: in boot one, then boot two, then the bowler. */
function frogAt(s, out) {
  const bootTop = (i) => {
    const [bx, bz] = BOOTS[i];
    return [D_BOOTS[0] + bx, BOOT_TOP - 0.03, D_BOOTS[1] + bz - 0.03];
  };
  const a = bootTop(0);
  const b = bootTop(1);
  const c = [D_BOWLER[0], 0.07, D_BOWLER[1]];
  const hop = (p, q, k, h) => out.set(lerp(p[0], q[0], k), lerp(p[1], q[1], k) + Math.sin(k * Math.PI) * h, lerp(p[2], q[2], k));
  if (s < D_T.hop1) return out.set(a[0], a[1] + (s > D_T.hop1 - 1 ? 0.012 : -0.01), a[2]);
  if (s < D_T.hop1 + 0.6) return hop(a, b, (s - D_T.hop1) / 0.6, 0.1);
  if (s < D_T.hop2) return out.set(b[0], b[1] + (s > D_T.hop2 - 0.5 ? 0.012 : 0), b[2]);
  if (s < D_T.hop2 + 0.9) return hop(b, c, (s - D_T.hop2) / 0.9, 0.22);
  return out.set(c[0], c[1] + Math.sin(s * 1.5) * 0.002, c[2]);
}

/**
 * D's scene: a grey cloud gathers over the paving and the rain comes down; the puddle spreads and
 * rings with drops, the umbrella sheds water off its tips. The frog in the wellington climbs out,
 * leaps to the other boot and on into the upturned bowler, now full of rainwater, for a bath. A
 * paper boat torn from the newspaper sails across the puddle; the rain stops, the cloud thins
 * away, the sun comes out and a rainbow rises over it all.
 */
export function nxRainScene() {
  const g = group();
  // the puddle and its rings
  const puddle = ghost(live(P(puddleGeo(), glow(R.water, '#7fc8f0', 0.18), D_PUDDLE[0], 0.006, D_PUDDLE[1], FLAT)));
  g.add(puddle);
  const rings = [0, 1, 2, 3, 4].map((i) => {
    const m = ghost(live(P(G.tor(1, 0.1, 3, 14), '#e9f8ff', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true })));
    g.add(m);
    return { m, x: D_PUDDLE[0] + (dice(i + 3) - 0.5) * 0.36, z: D_PUDDLE[1] + (dice(i + 11) - 0.5) * 0.22, ph: dice(i + 5) };
  });
  const rings2 = [[0.03, -0.012], [-0.05, 0.02]].map(([x, z], i) => {
    const m = ghost(live(P(G.tor(1, 0.12, 3, 14), '#e9f8ff', D_PUDDLE2[0] + x, 0.012, D_PUDDLE2[1] + z, { r: [RIGHT, 0, 0], noCast: true })));
    m.scale.setScalar(0.01);
    m.userData.ph = 0.4 + i * 0.45;
    g.add(m);
    return m;
  });
  // the rain: sheets of drops, each sheet falling on its own clock, only where nothing stands
  const sheets = [];
  for (let k = 0; k < 9; k++) {
    const spots = [];
    let tries = 0;
    while (spots.length < 6 && tries < 200) {
      tries++;
      const x = (dice(k * 31 + tries * 1.7) - 0.5) * 1.9;
      const z = (dice(k * 17 + tries * 2.3 + 5) - 0.5) * 1.9;
      if (D_SOLID.some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r)) continue;
      spots.push([mm(x), mm(z)]);
    }
    const sheet = ghost(fuse(`nxRain|${k}`, () => spots.map(([x, z]) => P(G.sph(1, 4, 3), R.rain, x, 0, z, { s: [0.004, 0.034, 0.004], noCast: true }))));
    sheet.userData.ph = dice(k * 7 + 1);
    sheets.push(sheet);
    g.add(sheet);
  }
  // water running off the umbrella's tips
  const drips = [1, 3, 5, 7].map((i) => {
    const a = (i * TAU) / 8;
    const m = ghost(live(P(G.sph(1, 4, 3), R.rain, 0, 0, 0, { s: [0.005, 0.014, 0.005], noCast: true })));
    m.userData.at = [D_BROLLY[0] + Math.sin(a) * BROLLY.R * 1.02, D_BROLLY[1] + Math.cos(a) * BROLLY.R * 1.02];
    g.add(m);
    return m;
  });
  // the cloud
  const cloud = ghost(fuse('nxCloud', () => [
    P(G.ico(0.14, 1), '#aeb4c6', 0, 0, 0, { s: [1.3, 0.7, 1] }),
    P(G.ico(0.11, 1), '#c3c8d6', 0.16, 0.03, 0.02, { s: [1.2, 0.8, 1] }),
    P(G.ico(0.1, 1), '#9ea4b8', -0.17, -0.01, -0.02, { s: [1.2, 0.7, 1] }),
    P(G.ico(0.09, 1), '#c3c8d6', 0.04, 0.08, -0.03),
    P(G.ico(0.08, 1), '#aeb4c6', 0.28, -0.02, 0.0),
  ]));
  g.add(cloud);
  // the sun and the rainbow
  const sun = ghost(fuse('nxSun', () => [
    P(G.sph(0.07, 12, 8), glow('#ffd24d', '#ffb000', 0.9), 0, 0, 0, FLAT),
    ...Array.from({ length: 8 }, (_, i) => P(G.cone(0.02, 0.06, 4), glow('#ffe07a', '#ffb000', 0.7), Math.cos((i * TAU) / 8) * 0.1, Math.sin((i * TAU) / 8) * 0.1, 0, { r: [0, 0, (i * TAU) / 8 - RIGHT], noCast: true })),
  ]));
  const bowColours = ['#ff5d6c', '#ff9a3c', '#ffd24d', '#6fce58', '#4aa3e8', '#9f7ae0'];
  const rainbow = ghost(fuse('nxRainbow', () => bowColours.map((c, i) => P(G.tor(mm(0.66 - i * 0.026), 0.014, 4, 32, Math.PI), c, 0, 0, 0, FLAT))));
  g.add(sun, rainbow);
  // the frog and the boat
  const frog = ghost(fuse('nxFrog', frogParts));
  frog.scale.setScalar(1.1);
  const boat = ghost(fuse('nxPaperBoat', paperBoatParts));
  g.add(frog, boat);
  span(g, [[-1, 1.1, -1], [1, 0, 1]]);

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    const raining = s >= RAIN.on && s < RAIN.off;
    const rain = s < 0 ? 0 : smooth((s - RAIN.on) / 0.4) * (1 - smooth((s - RAIN.off) / 0.6));
    // the cloud gathers, then thins away to the east
    const cl = s < 0 ? 0 : smooth((s - D_T.cloud) / 1.2) * (1 - smooth((s - RAIN.off) / 1.4));
    cloud.visible = cl > 0.01;
    cloud.scale.setScalar(Math.max(0.01, cl) * 1.6);
    cloud.position.set(-0.1 + (s > RAIN.off ? (s - RAIN.off) * 0.25 : 0), 0.95, -0.1);
    // the rain
    sheets.forEach((m) => {
      const u = (t * 1.4 + m.userData.ph) % 1;
      m.visible = rain > 0.05;
      m.position.y = (1 - u) * 0.9;
    });
    drips.forEach((m, i) => {
      const u = (t * 1.1 + i * 0.27) % 1;
      const on = s >= RAIN.on + 0.5 && s < RAIN.off + 1.5;
      m.visible = on;
      m.position.set(m.userData.at[0], (BROLLY.rim - 0.016) * (1 - u * u), m.userData.at[1]);
    });
    // the puddle spreads; drops ring in it while it rains, then one ring now and then
    const fill = s < 0 ? 0.35 : lerp(0.35, 1, smooth((s - D_T.fill) / 4));
    puddle.scale.set(fill, 1, fill);
    rings.forEach((r, i) => {
      const u = (t * (raining ? 1.3 : 0.25) + r.ph) % 1;
      const inside = Math.hypot((r.x - D_PUDDLE[0]) / 0.3, (r.z - D_PUDDLE[1]) / 0.2) < fill * 0.9;
      r.m.visible = inside && (raining || (s > RAIN.off && i === 0));
      const rad = 0.01 + u * 0.05;
      r.m.position.set(D_PUDDLE[0] + (r.x - D_PUDDLE[0]) * fill, 0.012, D_PUDDLE[1] + (r.z - D_PUDDLE[1]) * fill);
      r.m.scale.set(rad, rad, rad);
    });
    rings2.forEach((m) => {
      const u = (t * 1.5 + m.userData.ph) % 1;
      const rad = 0.004 + u * 0.035;
      m.visible = raining;
      m.scale.set(rad, rad, rad);
    });
    // the frog
    frogAt(Math.max(s, 0), dHop);
    frog.position.copy(dHop);
    const hopping = (s > D_T.hop1 && s < D_T.hop1 + 0.6) || (s > D_T.hop2 && s < D_T.hop2 + 0.9);
    frog.rotation.set(hopping ? -0.5 : 0, s < D_T.hop1 ? Math.sin(t * 0.8) * 0.4 : s < D_T.hop2 + 0.9 ? 0.6 : Math.sin(t * 0.5) * 0.3 + 2.4, 0);
    // the boat
    boat.visible = s >= D_T.boat;
    const bk = smooth((s - D_T.boat) / (D_T.boatEnd - D_T.boat));
    boat.position.set(lerp(D_PUDDLE[0] - 0.22, D_PUDDLE[0] + 0.18, bk), 0.01 + Math.sin(t * 2.2) * 0.003, D_PUDDLE[1] + 0.02 - Math.sin(bk * Math.PI) * 0.05);
    boat.rotation.set(Math.sin(t * 1.7) * 0.06, -0.3 + Math.sin(t * 0.6) * 0.15, Math.sin(t * 2.1) * 0.05);
    boat.scale.setScalar(Math.min(1, (s - D_T.boat) * 3 + 0.01));
    // the sun and the rainbow rise out of the paving
    const sk = s < 0 ? 0 : smooth((s - D_T.sun) / 1.2);
    sun.visible = sk > 0.01;
    sun.position.set(0.72, 0.72 + sk * 0.12, -0.8);
    sun.scale.setScalar(Math.max(0.01, sk));
    sun.rotation.z = t * 0.3;
    const rk = s < 0 ? 0 : smooth((s - D_T.bow) / 1.6);
    rainbow.visible = rk > 0.01;
    rainbow.position.set(0.05, lerp(-0.7, 0, rk), -0.88);
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}
