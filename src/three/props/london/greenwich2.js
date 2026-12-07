// London: greenwich2. Props are built the way docs/modelling.md says; see docs/london.md for what belongs here.
//
// Greenwich's other half (level GR, the brick): R the Thames Barrier, the Dome and the cable car;
// F (double) Greenwich Park and the Observatory on its hill; D (double) Longitude, a still life of
// the navigator's table. Every kind starts with `gx`; the faces are laid out in
// tools/city/london_faces/gx.py, which must agree with the R_, F_ and D_ constants below.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, turned, squareDome, bar, ridgeRoof, polySlab, pierced } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, STILL, span,
  flight, burst, burstPose, lerp, cycle, WATER_DROPS, along, pathLength, dogParts,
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

const K = {
  // the Dome and the barrier
  skin: '#fbf8f2', skinShade: '#e4e2e6', seam: '#c9cdd8', yellow: '#ffc72e', yellowDark: '#e39f17',
  steel: '#eef2f7', steelShade: '#c3ccda', steelDark: '#8d9ab2', gate: '#5d7f9a', gateDark: '#3f5d78',
  concrete: '#ddd6c8', concreteShade: '#beb4a3', concreteDark: '#9b917f',
  // the park and the Observatory
  brick: '#c8643f', brickShade: '#a94f33', brickDark: '#8a3f2b', stone: '#f3e6cc', stoneShade: '#ddc9a6',
  lead: '#7f8fa8', leadDark: '#5f6f88', bronze: '#a8703a', bronzeDark: '#7d5028', copper: '#4fa58a',
  lawn: '#6fcf5c', lawnDark: '#4fb44f', leaf: '#3dbb5a', leafDark: '#24934a', bark: '#8e5a36',
  // the table
  wood: '#b9773f', woodDark: '#8a5530', woodLight: '#d39a5c', brass: '#e2aa3c', brassDark: '#b07f22',
  paper: '#f4e6c4', paperShade: '#e2cfa3', ink: '#4a3a52', sea: '#9fd3d6', seaDeep: '#78bcc4',
  // common
  glass: '#9fe3f2', glassDeep: '#5cc3dc', window: '#3d5b8a', night: '#3b3246', iron: '#3f4a5a',
  red: '#e4483c', redDark: '#b8352e', white: '#fffaf0', gold: '#ffcb47', cream: '#fff1d6', blue: '#3a6fd4',
  navy: '#1f3f7a', water: '#3fb0dc', foam: '#f2fbff',
};
const gilt = () => glow(K.gold, '#ffab00', 0.45);
const pane = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const COATS = ['#e4483c', '#3a6fd4', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#1f3f7a', '#8a6a4a'];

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

/** A round rod `r` thick from a to b. */
function rod(a, b, r, color, seg = 5, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(r, r, mm(length), seg), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

function rng(seed) {
  let a = (Math.imul((seed | 0) + 59, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];

/** A closed solid from flat-shaded triangles given as [x, y, z] corner lists. */
function tris(list) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(2), 3));
  g.computeVertexNormals();
  return g;
}

/** A flat board `w` wide and `t` thick from a to b, level across its width: walkways, gangways, planks. */
function plank(a, b, w, t, color, o) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const run = Math.hypot(dx, dz);
  const f = group((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  f.rotation.order = 'YXZ';
  f.rotation.set(-Math.atan2(dy, run), Math.atan2(dx, dz), 0);
  f.add(P(G.box(mm(w), mm(t), mm(Math.hypot(run, dy) + 0.001)), color, 0, 0, 0, o));
  return f;
}

/** A small peg person at `k` of the usual size, fused, for crowds on roofs and hills. */
function tiny(key, body, k, { head = SKIN[0], hat = null } = {}) {
  const f = fuse(`gxTiny|${key}|${body}|${head}|${hat}`, () => personParts(body, { head, hat }));
  f.scale.setScalar(k);
  return f;
}

/** A point on a 3D polyline of [x, y, z] corners, `d` along it; writes x, y, z and the heading into out. */
function along3(path, d, out) {
  let left = Math.max(0, d);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (left <= len || i === path.length - 2) {
      const k = len > 0 ? Math.min(1, left / len) : 0;
      out.x = a[0] + (b[0] - a[0]) * k;
      out.y = a[1] + (b[1] - a[1]) * k;
      out.z = a[2] + (b[2] - a[2]) * k;
      out.heading = Math.atan2(b[0] - a[0], b[2] - a[2]);
      return out;
    }
    left -= len;
  }
  return out;
}
const length3 = (path) => path.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - path[i][0], p[1] - path[i][1], p[2] - path[i][2]), 0);

// ================================================================ R: the Dome

/** The Dome's measures: radius, height of the crown over the drum, the drum, the masts. */
const DOME = { R: 0.37, H: 0.13, drum: 0.022, bays: 12, mastR: 0.25, mastH: 0.33, lean: 0.035 };

/** Height of the Dome's skin over the drum at radius r (a flattened cap). */
function domeY(r) {
  const k = clamp01(r / DOME.R);
  return DOME.H * (1 - k * k) ** 0.62;
}

/**
 * The skin of the Dome: a low cap whose fabric swells up between the twelve cable lines, every
 * bay in facets of its own, so that it reads as a tent pulled taut rather than a bowl.
 */
function domeSkin() {
  return geo('gxDomeSkin', () => {
    const { R, bays } = DOME;
    const sub = 4;
    const rings = 7;
    const n = bays * sub;
    const at = (i, j) => {
      const a = (i / n) * TAU;
      const r = R * (1 - j / rings);
      const frac = (i % sub) / sub;
      const swell = Math.sin(frac * Math.PI) * 0.011 * Math.sin((j / rings) * Math.PI * 0.9 + 0.25);
      return [Math.sin(a) * r, DOME.drum + domeY(r) + swell, Math.cos(a) * r];
    };
    const out = [];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < rings; j++) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i + 1, j + 1);
        const d = at(i, j + 1);
        if (j === rings - 1) out.push([a, b, c]);
        else out.push([a, b, c], [a, c, d]);
      }
    }
    return tris(out);
  });
}

/** A lattice mast `h` tall from its foot at the origin, leaning `lean` toward +x at its top. */
function mastParts(h, lean, color = K.yellow, dark = K.yellowDark) {
  const p = [];
  const legs = [0, 1, 2].map((k) => (k / 3) * TAU + 0.3);
  const w0 = 0.011;
  const w1 = 0.006;
  const at = (k, t) => {
    const w = lerp(w0, w1, t);
    return [Math.cos(legs[k]) * w + lean * t, h * t, Math.sin(legs[k]) * w];
  };
  for (let k = 0; k < 3; k++) p.push(rod(at(k, 0), at(k, 1), 0.0028, color, 3));
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t0 = (i + 0.1) / tiers;
    const t1 = (i + 0.9) / tiers;
    for (let k = 0; k < 3; k++) p.push(beam(at(k, t0), at((k + 1) % 3, t1), 0.0024, dark, FLAT));
  }
  p.push(P(G.cone(0.009, 0.03, 5), color, lean, h + 0.012, 0));
  p.push(ball(0.004, K.red, lean, h + 0.03, 0, FLAT, 5, 4));
  return p;
}

/**
 * The Dome on its peninsula: the white tent on a glazed drum, twelve yellow lattice masts leaning
 * out through it on their cables, the round service towers at its foot, the glass doors. Over its
 * back runs the climbers' walkway, and a line of climbers in harnesses goes slowly up it; the
 * first one waves from the platform at the top.
 */
export function gxDome() {
  const g = group();
  const add = (...m) => g.add(...m);
  const { R, H, drum, bays, mastR, mastH, lean } = DOME;
  // the drum: dark glazing in a white frame, the skin over it
  add(cyl(R - 0.004, R - 0.004, drum, 36, K.window, 0, 0, 0));
  add(cyl(R + 0.003, R + 0.003, 0.004, 36, K.skinShade, 0, drum - 0.003, 0));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    add(box(0.004, drum, 0.004, K.skinShade, Math.sin(a) * (R - 0.002), drum / 2, Math.cos(a) * (R - 0.002), { r: [0, a, 0], noCast: true }));
  }
  add(P(domeSkin(), K.skin));
  // the cable lines in the valleys of the fabric, and the ring at the crown
  for (let i = 0; i < bays; i++) {
    const a = (i / bays) * TAU;
    const pts = [];
    for (let j = 0; j <= 6; j++) {
      const r = R * (1 - j / 6) * 0.995 + 0.012 * (j / 6);
      pts.push([mm(Math.sin(a) * r), mm(drum + domeY(r) + 0.0015), mm(Math.cos(a) * r)]);
    }
    add(P(bar(pts, 0.0018, { sides: 3, seg: 18 }), K.seam, 0, 0, 0, FLAT));
  }
  add(P(G.tor(0.034, 0.003, 4, 20), K.seam, 0, drum + H + 0.001, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.032, 0.034, 0.006, 20, K.glassDeep, 0, drum + H - 0.003, 0, FLAT));
  // the masts and their cables: each one ties down to the skin inside and out
  for (let i = 0; i < bays; i++) {
    const a = (i / bays) * TAU + Math.PI / bays;
    const m = group(Math.sin(a) * mastR, 0, Math.cos(a) * mastR);
    m.rotation.y = a - RIGHT;
    for (const part of fuseless(mastParts(mastH, lean))) m.add(part);
    add(m);
    const top = [Math.sin(a) * (mastR + lean), mastH - 0.01, Math.cos(a) * (mastR + lean)];
    for (const [r, da] of [[0.12, 0.1], [0.34, -0.05]]) {
      const b = a + da;
      add(beam(top, [Math.sin(b) * r, drum + domeY(r), Math.cos(b) * r], 0.0016, K.steelDark, FLAT));
    }
    add(cyl(0.014, 0.018, 0.008, 6, K.yellowDark, Math.sin(a) * (mastR + 0.012), drum + domeY(mastR + 0.012) - 0.004, Math.cos(a) * (mastR + 0.012)));
  }
  // the service towers round the foot, each with its coloured band and roof plant
  const cores = [[0.6, '#e4483c'], [1.6, '#3a6fd4'], [2.75, '#ffc72e'], [3.9, '#2fb8a8'], [5.0, '#ff8fb0']];
  for (const [a, band] of cores) {
    const x = Math.sin(a) * (R + 0.005);
    const z = Math.cos(a) * (R + 0.005);
    add(cyl(0.03, 0.032, 0.085, 10, K.steelShade, x, 0, z));
    add(cyl(0.031, 0.031, 0.012, 10, band, x, 0.05, z));
    add(cyl(0.022, 0.022, 0.014, 8, K.steelDark, x, 0.085, z));
    for (const s of [-1, 1]) add(blk(0.012, 0.016, 0.012, K.steel, x + s * 0.012, 0.085, z));
  }
  // the main doors to the south: a glass porch with a canopy
  for (const a of [0.15, -0.95]) {
    const s = group(Math.sin(a) * (R + 0.02), 0, Math.cos(a) * (R + 0.02));
    s.rotation.y = a;
    s.add(blk(0.09, 0.04, 0.04, K.window, 0, 0, -0.01));
    s.add(blk(0.084, 0.034, 0.002, pane(), 0, 0, 0.011, FLAT));
    for (let i = 0; i < 5; i++) s.add(blk(0.004, 0.036, 0.004, K.white, -0.04 + i * 0.02, 0, 0.012, FLAT));
    s.add(box(0.11, 0.006, 0.06, K.white, 0, 0.044, 0.002));
    add(s);
  }
  // the climbers' walkway: up the north-west side to a platform on the crown, and down again
  const wa = -2.3;
  const walk = [];
  for (let j = 0; j <= 8; j++) {
    const r = R * (1 - j / 8) * 0.98 + 0.045 * (j / 8);
    walk.push([Math.sin(wa) * r + Math.cos(wa) * 0.02 * (j / 8), drum + domeY(r) + 0.006, Math.cos(wa) * r - Math.sin(wa) * 0.02 * (j / 8)]);
  }
  for (let j = 0; j < walk.length - 1; j++) {
    const a = walk[j];
    const b = walk[j + 1];
    add(plank(a, b, 0.016, 0.002, K.skinShade));
    for (const s of [-1, 1]) {
      const ox = Math.cos(wa) * 0.009 * s;
      const oz = -Math.sin(wa) * 0.009 * s;
      add(rod([a[0] + ox, a[1] + 0.012, a[2] + oz], [b[0] + ox, b[1] + 0.012, b[2] + oz], 0.0011, K.iron, 3, FLAT));
      add(rod([a[0] + ox, a[1], a[2] + oz], [a[0] + ox, a[1] + 0.012, a[2] + oz], 0.001, K.iron, 3, FLAT));
    }
  }
  const crown = walk[walk.length - 1];
  add(cyl(0.03, 0.03, 0.004, 10, K.skinShade, crown[0], crown[1] - 0.002, crown[2]));
  add(P(G.tor(0.028, 0.0012, 3, 14), K.iron, crown[0], crown[1] + 0.014, crown[2], { r: [RIGHT, 0, 0], noCast: true }));
  // the climbers: four go slowly up, the leader waits on the platform and waves
  const climbers = [0, 1, 2, 3].map((k) => {
    const c = tiny(`climb${k}`, ['#3a6fd4', '#e4483c', '#2fb8a8', '#ffcb47'][k], 0.34, { head: SKIN[k % 3], hat: '#fffaf0' });
    add(c);
    return c;
  });
  const leader = tiny('leader', '#3a6fd4', 0.34, { head: SKIN[1], hat: '#fffaf0' });
  leader.position.set(crown[0] + 0.012, crown[1], crown[2] - 0.006);
  add(leader);
  const arm = live(group());
  arm.add(rod([0, 0, 0], [0, 0.016, 0], 0.0016, '#3a6fd4', 3, FLAT));
  add(arm);
  const len = length3(walk);
  const spot = {};
  g.userData.tick = (env, ph = 0) => {
    climbers.forEach((c, k) => {
      const d = (((env.t * 0.012 + ph * 0.1 + k * 0.17) % 1) + 1) % 1;
      along3(walk, d * len * 0.92, spot);
      c.position.set(spot.x, spot.y, spot.z);
      c.rotation.y = spot.heading;
      c.visible = d > 0.02;
    });
    arm.position.set(leader.position.x + 0.008, leader.position.y + 0.032, leader.position.z);
    arm.rotation.z = -0.4 + Math.sin(env.t * 7 + ph) * 0.4;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** Parts to add one by one (a plain list; named so that the intent shows where it is used). */
const fuseless = (parts) => parts;

// ================================================================ R: the Thames Barrier

/**
 * Where the barrier stands on R (keep in step with gx.py): its centre, its turn (degrees), the
 * width of water it spans, its piers. The river runs along the barrier's local X, the sea to +X.
 */
const R_BARRIER = { x: 0.62, z: -0.51, rot: 5.2, span: 0.58, n: 4 };
const PIER = { w: 0.034, len: 0.15, pivot: -0.02, R: 0.1 };

/** Where the gaps between the piers lie along the barrier, and how wide each is. */
function barrierGaps(span = R_BARRIER.span, n = R_BARRIER.n) {
  const gap = (span - n * PIER.w) / (n + 1);
  return Array.from({ length: n + 1 }, (_, i) => ({ z: mm(-span / 2 + gap / 2 + i * (gap + PIER.w)), w: mm(gap) }));
}
const pierZ = (i, span = R_BARRIER.span, n = R_BARRIER.n) => {
  const gap = (span - n * PIER.w) / (n + 1);
  return mm(-span / 2 + (i + 1) * gap + (i + 0.5) * PIER.w);
};

/** How far gate i stands up at scene time s: 0 asleep in its sill, 1 upright against the sea. */
function gateUp(s, i) {
  if (s < 0) return 0;
  return smooth((s - 0.6 - i * 0.22) / 1.3) * (1 - smooth((s - 8.2 - (4 - i) * 0.15) / 1.4));
}

/** One of the silver hoods: a pointed shell drawn out along X. */
function hood() {
  // a pointed arch: two circles meeting at the crown
  return turned([[1, 0], [0.96, 0.2], [0.914, 0.354], [0.769, 0.566], [0.618, 0.707], [0.4, 0.849], [0.248, 0.919], [0, 1]], 12);
}

/** A pier: its concrete foot in the river, the machinery deck, and three stepped silver shells. */
function pierParts(big = false) {
  const p = [];
  const k = big ? 1.25 : 1;
  const L = PIER.len * k;
  const W = PIER.w * (big ? 1.6 : 1);
  // the foot, pointed up and down stream, standing on the bed
  p.push(blk(L - W, 0.11, W, K.concrete, 0, -0.1, 0));
  for (const s of [-1, 1]) p.push(P(G.cyl(W / 2, W / 2, 0.11, 3), K.concrete, s * (L - W) / 2, -0.045, 0, { r: [0, s > 0 ? 0 : Math.PI, 0], s: [1.6, 1, 1] }));
  p.push(blk(L - W + 0.006, 0.006, W + 0.006, K.concreteShade, 0, 0.004, 0));
  p.push(blk(L - W, 0.004, W + 0.002, K.concreteDark, 0, -0.03, 0, FLAT));
  // the three shells, the tallest downstream, each a step lower toward the sea
  const shells = [[-0.026, 0.07, 0.12, 0.92], [0.016, 0.052, 0.088, 0.86], [0.046, 0.034, 0.058, 0.78]];
  shells.forEach(([x, len, h, wk], j) => {
    p.push(P(hood(), j === 1 ? K.steelShade : K.steel, x * k, 0.01, 0, { s: [mm(len * k), mm(h * k), mm(W * wk * 0.5 * 1.25)] }));
  });
  p.push(blk(0.07 * k, 0.012, W * 0.62, K.steelDark, -0.004 * k, 0.01, 0));
  // the crest along the tallest shell, and the lights at either end
  p.push(box(0.004, 0.02 * k, 0.004, K.steelDark, -0.026 * k, 0.13 * k + 0.01, 0, FLAT));
  p.push(ball(0.0045, glow('#7dff9a', '#2fe06a', 0.8), (L / 2 - 0.006), 0.022, 0, FLAT, 5, 4));
  p.push(ball(0.0045, glow('#ff8a7a', '#ff3a2a', 0.8), -(L / 2 - 0.006), 0.022, 0, FLAT, 5, 4));
  p.push(cyl(0.0015, 0.0015, 0.014, 4, K.iron, L / 2 - 0.006, 0.006, 0, FLAT), cyl(0.0015, 0.0015, 0.014, 4, K.iron, -(L / 2 - 0.006), 0.006, 0, FLAT));
  // the yellow rocking beam of the gate's arm on either flank of the deck
  for (const s of [-1, 1]) p.push(box(0.06 * k, 0.008, 0.004, K.yellow, 0.01, 0.004, s * (W / 2 + 0.002), { r: [0, 0, 0.18] }));
  return p;
}

/** A gate: a curved steel plate on arms about the pivot (the group's origin), `w` long across the river. */
function gateGeo(w) {
  return geo(`gxGate|${w}`, () => {
    const s = new THREE.Shape();
    const a0 = -0.72;
    const a1 = 0.27;
    const r0 = PIER.R;
    const r1 = PIER.R + 0.007;
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const a = lerp(a0, a1, i / n);
      if (i === 0) s.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      else s.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    }
    for (let i = n; i >= 0; i--) {
      const a = lerp(a0, a1, i / n);
      s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 2 });
    g.translate(0, 0, -w / 2);
    return g;
  });
}

function gateParts(w) {
  const p = [P(gateGeo(w), K.gate)];
  // stiffeners behind the plate, and a yellow lip along its crest
  for (const a of [-0.45, -0.15, 0.12]) p.push(box(0.008, 0.004, w - 0.004, K.gateDark, Math.cos(a) * (PIER.R - 0.004), Math.sin(a) * (PIER.R - 0.004), 0, { r: [0, 0, a], noCast: true }));
  p.push(box(0.006, 0.006, w, K.yellow, Math.cos(0.27) * (PIER.R + 0.003), Math.sin(0.27) * (PIER.R + 0.003), 0, FLAT));
  return p;
}

/**
 * The Thames Barrier across the river along its local Z: silver hooded piers on concrete feet,
 * bigger ones on the banks with the control tower on the south one, and between them the steel
 * gates asleep in their sills. When the face is finished the gates turn up out of the water
 * against the sea (the scene's wave breaks on them) and lie down again afterwards.
 */
export function gxBarrier({ span = R_BARRIER.span, n = R_BARRIER.n } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  for (let i = 0; i < n; i++) {
    const f = fuse('gxPier', () => pierParts(false));
    f.userData.live = false;
    f.position.z = pierZ(i, span, n);
    add(f);
  }
  // the bank piers, half on the land: concrete quays round them
  for (const s of [-1, 1]) {
    const z = s * (span / 2 + 0.03);
    for (const m of pierParts(true)) {
      m.position.z += z;
      add(m);
    }
    add(blk(0.32, 0.012, 0.11, K.concreteShade, 0, -0.004, s * (span / 2 + 0.06)));
    for (const x of [-0.15, -0.12, 0.12, 0.15]) add(cyl(0.004, 0.004, 0.022, 5, K.iron, x, 0.008, s * (span / 2 + 0.11)));
  }
  // the control tower on the south bank: a stalk, the glazed cab looking up the river
  const tz = span / 2 + 0.13;
  add(blk(0.06, 0.12, 0.05, K.concrete, -0.05, 0, tz));
  add(blk(0.04, 0.2, 0.04, K.white, -0.05, 0, tz));
  add(P(frustum(0.08, 0.06, 0.1, 0.07, 0.04), K.window, -0.05, 0.2, tz));
  add(P(frustum(0.1, 0.07, 0.106, 0.076, 0.006), K.white, -0.05, 0.24, tz));
  for (let i = 0; i < 4; i++) add(box(0.003, 0.038, 0.072, K.white, -0.05 - 0.045 + i * 0.03, 0.22, tz, FLAT));
  add(cyl(0.002, 0.002, 0.06, 4, K.iron, -0.03, 0.246, tz, FLAT), ball(0.004, K.red, -0.03, 0.306, tz, FLAT, 5, 4));
  for (let i = 0; i < 4; i++) add(blk(0.062, 0.004, 0.052, K.concreteDark, -0.05, 0.03 + i * 0.024, tz, FLAT));
  // the gates, one in every gap; asleep under the water until the scene wakes them
  const gates = barrierGaps(span, n).map((gap, i) => {
    const gate = live(group(0, PIER.pivot, gap.z));
    for (const m of gateParts(mm(gap.w - 0.003))) gate.add(m);
    add(gate);
    return gate;
  });
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    gates.forEach((gate, i) => {
      gate.rotation.z = -RIGHT * (1 - gateUp(s, i));
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ R: the cable car

/**
 * The cable car runs along its local Z: the ground station on the peninsula (+z), the tall
 * twisted tower by the river, and the raised station on the north bank (-z). Keep in step with gx.py.
 */
const R_CABLE = { x: -0.78, z: 0, south: 0.56, tower: 0.04, north: -0.9, towerH: 0.58, lowY: 0.12, highY: 0.34, side: 0.045 };

/** The loop the grips run round: north on the east cable, round the wheel, south on the west one. */
function cableLoop() {
  const { south, tower, north, towerH, lowY, highY, side } = R_CABLE;
  const line = (x) => {
    const pts = [[x, lowY, south], [x, lowY, south - 0.07]];
    for (let i = 1; i <= 5; i++) {
      const k = i / 5;
      pts.push([x, lerp(lowY, towerH, k) - Math.sin(k * Math.PI) * 0.035, lerp(south - 0.07, tower, k)]);
    }
    for (let i = 1; i <= 7; i++) {
      const k = i / 7;
      pts.push([x, lerp(towerH, highY, k) - Math.sin(k * Math.PI) * 0.06, lerp(tower, north + 0.06, k)]);
    }
    pts.push([x, highY, north]);
    return pts;
  };
  const east = line(side);
  const west = line(-side).reverse();
  // round the wheels: at the north end from east to west by way of -z, at the south by way of +z
  const round = (cz, y, dir) => Array.from({ length: 5 }, (_, i) => {
    const a = ((i + 1) / 6) * Math.PI;
    return [mm(Math.cos(a) * side), y, mm(cz + dir * Math.sin(a) * side)];
  });
  return [...east, ...round(north, highY, -1), ...west, ...round(south, lowY, 1).map(([x, y, z]) => [-x, y, z]), east[0]];
}

/** A cabin: an egg of glass on a coloured sill, its roof and the hanger up to the grip (at the origin). */
function gondolaParts(color, who) {
  const p = [];
  const y = -0.062;
  p.push(P(G.sph(1, 9, 6), color, 0, y - 0.003, 0, { s: [0.019, 0.015, 0.024] }));
  p.push(P(G.sph(1, 9, 6), pane(), 0, y + 0.006, 0, { s: [0.0172, 0.0135, 0.022], noCast: true }));
  p.push(P(G.cyl(0.011, 0.016, 0.006, 9), K.white, 0, y + 0.018, 0));
  p.push(P(G.cyl(0.0025, 0.0025, 0.034, 4), K.steelDark, 0, y + 0.038, 0, FLAT));
  p.push(box(0.008, 0.006, 0.014, K.steelDark, 0, 0, 0, FLAT));
  // somebody inside, looking out
  p.push(ball(0.0055, SKIN[who % 3], 0.004, y + 0.006, 0.008, FLAT, 5, 4));
  return p;
}

/** A twisted lattice tower `h` tall: four legs that turn a quarter round as they rise. */
function towerParts(h, foot = 0.06, top = 0.016) {
  const p = [];
  const legs = 4;
  const rows = 7;
  const at = (k, j) => {
    const t = j / rows;
    const a = (k / legs) * TAU + Math.PI / 4 + t * RIGHT * 1.5;
    const r = lerp(foot, top, Math.sqrt(t));
    return [mm(Math.cos(a) * r), mm(h * t), mm(Math.sin(a) * r)];
  };
  for (let k = 0; k < legs; k++) {
    const pts = Array.from({ length: rows + 1 }, (_, j) => at(k, j));
    p.push(P(bar(pts, 0.0042, { sides: 4, seg: 14 }), K.steel));
    for (let j = 1; j < rows; j++) p.push(beam(at(k, j), at((k + 1) % legs, j + 1), 0.0022, K.steelShade, FLAT));
  }
  for (let j = 2; j < rows; j += 2) {
    const ring = Array.from({ length: legs }, (_, k) => at(k, j));
    for (let k = 0; k < legs; k++) p.push(beam(ring[k], ring[(k + 1) % legs], 0.0022, K.steelShade, FLAT));
  }
  p.push(cyl(foot * 1.2, foot * 1.3, 0.016, 8, K.concrete, 0, 0, 0));
  return p;
}

/** How hard the cabins swing at scene time s: a jolt when the wave breaks, dying away. */
const cabinJolt = (s) => (s > 4.3 ? Math.exp(-(s - 4.3) * 0.55) : 0);

/**
 * The cable car over the river: the ground station on the peninsula with its queue, the twisted
 * white tower by the water, the raised station on the north bank, the two cables, and six
 * cabins going round. When the barrier's wave breaks (in the scene) the cabins swing on their
 * hangers and steady again.
 */
export function gxCableCar() {
  const g = group();
  const add = (...m) => g.add(...m);
  const { south, tower, north, towerH, lowY, highY, side } = R_CABLE;
  // the tower and its head: a cross arm carrying the sheaves of both cables
  for (const m of towerParts(towerH - 0.012)) {
    m.position.z += tower;
    add(m);
  }
  add(box(side * 2 + 0.03, 0.01, 0.022, K.steel, 0, towerH - 0.008, tower));
  for (const s of [-1, 1]) {
    add(box(0.008, 0.012, 0.05, K.steelDark, s * side, towerH - 0.002, tower));
    for (const dz of [-0.016, 0, 0.016]) add(P(G.cyl(0.005, 0.005, 0.006, 8), K.iron, s * side, towerH + 0.002, tower + dz, { r: [0, 0, RIGHT], noCast: true }));
  }
  add(ball(0.006, K.red, 0, towerH + 0.012, tower, FLAT, 5, 4));
  // the ground station: a platform under a curved roof on slender legs, open on every side
  const roofY = lowY + 0.045;
  add(blk(0.17, 0.05, 0.2, K.concreteShade, 0, 0, south + 0.02));
  add(blk(0.15, 0.003, 0.18, K.concrete, 0, 0.05, south + 0.02, FLAT));
  for (const [x, z] of [[-0.08, -0.07], [0.08, -0.07], [-0.08, 0.11], [0.08, 0.11]]) add(cyl(0.004, 0.004, roofY - 0.05, 5, K.steelDark, x, 0.05, south + z));
  add(P(squareDome(0.2, 0.24, [[1, 0], [0.9, 0.012], [0.6, 0.022], [0, 0.026]]), K.white, 0, roofY, south + 0.02));
  add(box(0.2, 0.006, 0.24, K.steelShade, 0, roofY - 0.003, south + 0.02));
  add(P(G.cyl(0.04, 0.04, 0.008, 14), K.steelDark, 0, lowY + 0.012, south, { noCast: true }));
  // steps up to it and the queue
  for (let i = 0; i < 4; i++) add(blk(0.06, 0.012 * (i + 1), 0.02, K.concrete, 0.115, 0, south + 0.1 - i * 0.02));
  [[0.15, 0.17], [0.17, 0.2], [0.135, 0.23], [0.16, 0.26]].forEach(([x, z], i) => {
    for (const m of personParts(COATS[(i * 3 + 1) % COATS.length], { head: SKIN[i % 3], hat: i === 2 ? K.red : null })) {
      m.position.multiplyScalar(0.42);
      m.scale.multiplyScalar(0.42);
      m.position.x += x;
      m.position.z += south + z - 0.07;
      add(m);
    }
  });
  // the raised station on the north bank: a glass box on four legs, the wheel inside
  const deck = highY - 0.075;
  for (const [x, z] of [[-0.075, -0.05], [0.075, -0.05], [-0.075, 0.06], [0.075, 0.06]]) add(cyl(0.006, 0.008, deck, 6, K.steel, x, 0, north + z));
  add(blk(0.18, 0.012, 0.15, K.steelShade, 0, deck - 0.012, north + 0.005));
  add(blk(0.17, 0.003, 0.14, K.concrete, 0, deck, north + 0.005, FLAT));
  for (const [x, z] of [[-0.085, -0.065], [0.085, -0.065], [-0.085, 0.07], [0.085, 0.07]]) add(cyl(0.003, 0.003, 0.11, 4, K.steelDark, x, deck, north + z));
  add(P(squareDome(0.2, 0.17, [[1, 0], [0.88, 0.012], [0.55, 0.02], [0, 0.022]]), K.white, 0, deck + 0.11, north + 0.002));
  add(box(0.2, 0.006, 0.17, K.steelShade, 0, deck + 0.107, north + 0.002));
  add(P(G.cyl(0.04, 0.04, 0.008, 14), K.steelDark, 0, highY + 0.012, north, { noCast: true }));
  add(blk(0.05, deck - 0.012, 0.04, K.glassDeep, -0.06, 0, north - 0.03));
  // the two cables
  const loop = cableLoop();
  const half = loop.findIndex((p) => p[0] < 0);
  add(P(bar(loop.slice(0, half), 0.0012, { sides: 3, seg: 60 }), K.iron, 0, 0, 0, FLAT));
  add(P(bar(loop.slice(half - 1, loop.length - 1), 0.0012, { sides: 3, seg: 60 }), K.iron, 0, 0, 0, FLAT));
  // the cabins
  const colours = [K.red, K.white, K.blue, K.white, '#2fb8a8', K.white];
  const cabins = colours.map((c, i) => {
    const grip = live(group());
    grip.rotation.order = 'YXZ';
    const swing = fuse(`gxCabin|${c}|${i % 3}`, () => gondolaParts(c, i));
    grip.add(swing);
    add(grip);
    return { grip, swing };
  });
  const len = length3(loop);
  const spot = {};
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const jolt = cabinJolt(s);
    cabins.forEach(({ grip, swing }, i) => {
      along3(loop, ((((env.t * 0.012 + i / colours.length) % 1) + 1) % 1) * len, spot);
      grip.position.set(spot.x, spot.y, spot.z);
      grip.rotation.y = spot.heading;
      swing.rotation.x = Math.sin(env.t * 1.3 + i) * 0.03 + jolt * 0.45 * Math.sin((s - 4.3) * 5.2 + i * 0.5);
      swing.rotation.z = jolt * 0.2 * Math.sin((s - 4.3) * 4.1 + i);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ R: the smaller things

/**
 * The steel cloud on the riverside: hundreds of short bars thrown about at random, thickest where
 * a standing man would be, so that a figure looms out of the haze. On a low plinth with a bench
 * and somebody on it, looking up.
 */
export function gxQuantumCloud({ seed = 3 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed);
  add(blk(0.12, 0.012, 0.12, K.concreteShade, 0, 0, 0));
  add(blk(0.1, 0.004, 0.1, K.concrete, 0, 0.012, 0, FLAT));
  const H = 0.26;
  // the man inside: head, body, legs, each an oval the bars crowd into
  const parts = [[0, 0.225, 0, 0.018, 0.022, 0.016], [0, 0.16, 0, 0.03, 0.05, 0.02], [-0.012, 0.07, 0, 0.012, 0.055, 0.012], [0.012, 0.07, 0, 0.012, 0.055, 0.012]];
  const bars = [];
  for (let i = 0; i < 62; i++) {
    let c;
    if (i < 40) {
      const [cx, cy, cz, rx, ry, rz] = parts[i % 4 === 0 ? 0 : i % 4 === 1 ? 1 : i % 2 ? 1 : 2 + (i % 3 === 0 ? 1 : 0)];
      c = [cx + (Q() - 0.5) * 2 * rx, cy + (Q() - 0.5) * 2 * ry, cz + (Q() - 0.5) * 2 * rz];
    } else {
      const a = Q() * TAU;
      const r = 0.03 + Q() * 0.045;
      c = [Math.cos(a) * r, 0.04 + Q() * (H - 0.03), Math.sin(a) * r];
    }
    const a = Q() * TAU;
    const e = (Q() - 0.5) * 2.4;
    const l = 0.03 + Q() * 0.03;
    const d = [Math.cos(a) * Math.cos(e) * l / 2, Math.sin(e) * l / 2, Math.sin(a) * Math.cos(e) * l / 2];
    bars.push([[c[0] - d[0], c[1] - d[1] + 0.016, c[2] - d[2]], [c[0] + d[0], c[1] + d[1] + 0.016, c[2] + d[2]]]);
  }
  // the cloud hangs on a few long bars from the plinth
  for (const [x, z] of [[-0.035, -0.02], [0.03, 0.025], [0.01, -0.035]]) bars.push([[x, 0.016, z], [x * 0.3, 0.12, z * 0.3]]);
  bars.forEach(([a, b], i) => add(beam(a, b, i % 5 === 0 ? 0.0028 : 0.002, i % 3 ? '#7d8799' : '#5f6a7c', FLAT)));
  // somebody on the bench below it, head back
  add(blk(0.06, 0.012, 0.018, K.woodDark, 0.0, 0, 0.09), blk(0.064, 0.004, 0.022, K.wood, 0, 0.012, 0.09));
  const sitter = personParts(COATS[seed % COATS.length], { head: SKIN[seed % 3], hat: null, x: 0.012, y: 0.0, z: 0.09 });
  sitter[0].scale.set(0.5, 0.36, 0.5);
  sitter[0].position.y = 0.032;
  sitter[1].scale.setScalar(0.5);
  sitter[1].position.set(0.012, 0.062, 0.094);
  add(...sitter);
  return g;
}

/**
 * A slice of a ship: a few metres cut out of a sand dredger, standing on piles in the river by the
 * path, rusty hull and white bridge, every deck open at the cut like a doll's house: a bunk, a
 * galley, the wheel. A gull keeps the bridge.
 */
export function gxSlice() {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = 0.05;
  const B = 0.1;
  const rust = '#b4553a';
  const rustDark = '#8a3f2b';
  const base = -0.06;
  // piles into the bed
  for (const [x, z] of [[-0.015, -0.035], [0.015, -0.035], [-0.015, 0.035], [0.015, 0.035]]) add(cyl(0.005, 0.005, 0.06, 5, K.concreteDark, x, -0.105, z));
  // the hull section, its sides flaring: a wedge front and back of the cut, open at both ends
  const hull = [[-B / 2, 0.05], [-B / 2 + 0.006, 0.02], [-B / 2 + 0.02, 0.004], [-0.01, 0], [0.01, 0], [B / 2 - 0.02, 0.004], [B / 2 - 0.006, 0.02], [B / 2, 0.05]];
  for (let i = 0; i < hull.length - 1; i++) {
    const [z0, y0] = hull[i];
    const [z1, y1] = hull[i + 1];
    add(plank([0, base + y0, z0], [0, base + y1, z1], L, 0.004, i % 2 ? rust : rustDark));
  }
  add(blk(L, 0.003, B - 0.004, '#3f3a44', 0, base + 0.048, 0));
  add(blk(L + 0.002, 0.004, B + 0.004, K.white, 0, base + 0.05, 0));
  // the hold below: a pile of sand, the engine's flank
  add(P(G.cone(0.03, 0.02, 7), '#e6c27a', 0, base + 0.014, 0.012, { s: [1.4, 1, 1] }));
  add(blk(0.03, 0.022, 0.024, '#5f6f88', 0, base + 0.006, -0.028));
  // the superstructure: two decks of cabins and the bridge on top, the cut showing every room
  const decks = [[base + 0.054, 0.032, 0.08, '#cfe8d8'], [base + 0.088, 0.03, 0.068, '#f8e7c4'], [base + 0.12, 0.028, 0.06, '#dce6f4']];
  decks.forEach(([y, h, w, room], j) => {
    add(blk(L, 0.003, w + 0.006, K.white, 0, y + h, -0.008));
    for (const s of [-1, 1]) add(blk(L, h, 0.003, K.white, 0, y, -0.008 + s * w / 2));
    add(blk(0.002, h - 0.002, w - 0.004, room, 0, y, -0.008));
    add(blk(0.003, h, 0.003, K.white, 0, y, -0.008 + (j - 1) * 0.02));
  });
  // inside: a bunk, the galley stove, the wheel with its compass
  add(blk(0.03, 0.006, 0.028, '#e4483c', 0, base + 0.058, 0.012), blk(0.03, 0.004, 0.012, K.white, 0, base + 0.064, 0.02));
  add(blk(0.02, 0.016, 0.016, '#5f6a7c', 0, base + 0.092, -0.03));
  add(P(G.tor(0.008, 0.0015, 4, 10), K.woodDark, 0.0, base + 0.136, 0.0, { r: [0, RIGHT, 0], noCast: true }));
  add(blk(0.008, 0.008, 0.004, K.woodDark, 0, base + 0.122, 0.0));
  // the bridge's windows along the cut, a mast and a horn
  for (const s of [-1, 1]) add(box(0.002, 0.012, 0.05, K.window, s * (L / 2 + 0.001), base + 0.141, -0.008, FLAT));
  add(cyl(0.002, 0.003, 0.08, 5, K.white, 0, base + 0.148, -0.03), box(0.026, 0.003, 0.003, K.white, 0, base + 0.205, -0.03));
  add(ball(0.004, '#ffcb47', 0, base + 0.23, -0.03, FLAT, 5, 4));
  add(cyl(0.004, 0.006, 0.01, 6, rust, 0.01, base + 0.148, 0.02));
  // the gull on the rail
  add(P(G.sph(1, 6, 4), '#fffaf0', 0.006, base + 0.158, 0.034, { s: [0.009, 0.008, 0.014] }), box(0.004, 0.003, 0.006, '#ffb43c', 0.006, base + 0.162, 0.047, FLAT));
  add(box(0.02, 0.002, 0.008, '#c9cdd8', 0.006, base + 0.16, 0.032, FLAT));
  return g;
}

/**
 * The old red lightship at the wharf, riding at her mooring: red hull, white deckhouse, the
 * lantern on its lattice tower amidships (it glows), a lifeboat, a man painting her rail.
 */
export function gxLightship() {
  const g = group();
  const craft = live(group());
  g.add(craft);
  const add = (...m) => craft.add(...m);
  const red = '#d63a2e';
  // the hull: a long six-sided slab, pointed at the bow (+x)
  const pts = [[0.11, 0], [0.075, 0.032], [-0.08, 0.034], [-0.1, 0.02], [-0.1, -0.02], [-0.08, -0.034], [0.075, -0.032]];
  add(P(polySlab(pts, -0.012, 0.034), red));
  add(P(polySlab(pts.map(([x, z]) => [x * 0.97, z * 0.88]), 0.022, 0.004), '#c9b28a'));
  add(P(polySlab(pts, -0.014, 0.006), '#3f3a44'));
  // deckhouse, the lantern tower and its light, the lifeboat in davits
  add(blk(0.07, 0.022, 0.04, K.white, -0.03, 0.026, 0));
  add(blk(0.074, 0.004, 0.044, red, -0.03, 0.048, 0));
  for (let i = 0; i < 4; i++) add(box(0.008, 0.008, 0.002, K.window, -0.055 + i * 0.016, 0.038, 0.0205, FLAT));
  const top = 0.15;
  for (const [x, z] of [[-0.012, -0.012], [0.012, -0.012], [-0.012, 0.012], [0.012, 0.012]]) add(rod([x * 1.6 + 0.02, 0.026, z * 1.6], [x * 0.6 + 0.02, top, z * 0.6], 0.0022, red, 4));
  for (const y of [0.06, 0.1]) add(box(0.04 - y * 0.15, 0.003, 0.04 - y * 0.15, red, 0.02, y, 0, FLAT));
  add(cyl(0.016, 0.016, 0.004, 8, red, 0.02, top, 0));
  add(cyl(0.011, 0.011, 0.02, 8, glow('#fff6c8', '#ffd24a', 0.9), 0.02, top + 0.004, 0));
  add(P(G.cone(0.014, 0.014, 8), red, 0.02, top + 0.031, 0));
  add(cyl(0.002, 0.004, 0.06, 5, K.white, -0.085, 0.022, 0));
  add(P(G.sph(1, 7, 5), K.white, 0.055, 0.04, 0.026, { s: [0.024, 0.008, 0.009] }));
  for (const x of [0.04, 0.07]) add(rod([x, 0.022, 0.03], [x, 0.05, 0.026], 0.0015, K.iron, 3, FLAT));
  // the painter at the rail with his pot
  add(...personParts('#3a6fd4', { head: SKIN[1], hat: K.white, x: 0.07, y: 0.022, z: -0.02 }).map((m) => {
    m.position.y = 0.022 + (m.position.y - 0.022) * 0.45;
    m.scale.multiplyScalar(0.45);
    return m;
  }));
  add(cyl(0.004, 0.004, 0.006, 6, '#d63a2e', 0.078, 0.022, -0.014));
  g.userData.tick = (env, ph = 0) => {
    craft.position.y = Math.sin(env.t * 1.1 + ph) * 0.003;
    craft.rotation.x = Math.sin(env.t * 0.9 + ph) * 0.025;
    craft.rotation.z = Math.sin(env.t * 0.7 + ph * 2) * 0.012;
  };
  g.userData.tick(STILL, 0);
  return g;
}
gxLightship.level = 'water';

/**
 * The wharf's little lighthouse: a two-storey brick store with a cast-iron lantern on its roof,
 * a gallery round it and a weathervane; chains and a buoy laid up on the quay beside it.
 */
export function gxLighthouse() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.12, 0.09, 0.08, K.brick, 0, 0, 0));
  add(blk(0.126, 0.008, 0.086, K.stone, 0, 0.09, 0));
  add(P(ridgeRoof(0.08, 0.12, 0.03), '#5f6f88', 0, 0.098, 0, { r: [0, RIGHT, 0] }));
  for (const x of [-0.04, 0, 0.04]) {
    for (const y of [0.018, 0.056]) add(box(0.018, 0.024, 0.003, K.window, x, y + 0.012, 0.041, FLAT), box(0.022, 0.003, 0.004, K.stone, x, y + 0.026, 0.042, FLAT));
  }
  add(box(0.018, 0.034, 0.004, '#2f6a4a', 0.0, 0.017, 0.042, FLAT));
  // the lantern tower on the west end
  const x = -0.035;
  add(cyl(0.024, 0.026, 0.05, 8, K.white, x, 0.098, 0));
  add(cyl(0.032, 0.032, 0.005, 8, '#3f4a5a', x, 0.148, 0));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    add(box(0.002, 0.012, 0.002, '#3f4a5a', x + Math.cos(a) * 0.03, 0.159, Math.sin(a) * 0.03, FLAT));
  }
  add(P(G.tor(0.03, 0.0012, 3, 16), '#3f4a5a', x, 0.165, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.019, 0.019, 0.034, 8, glow('#fff6c8', '#ffd24a', 0.7), x, 0.153, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    add(box(0.002, 0.034, 0.002, '#3f4a5a', x + Math.cos(a) * 0.02, 0.17, Math.sin(a) * 0.02, FLAT));
  }
  add(P(G.cone(0.024, 0.024, 8), '#d63a2e', x, 0.199, 0));
  add(ball(0.004, '#3f4a5a', x, 0.213, 0, FLAT, 5, 4), cyl(0.001, 0.001, 0.02, 3, '#3f4a5a', x, 0.213, 0, FLAT));
  add(box(0.016, 0.006, 0.001, gilt(), x + 0.004, 0.228, 0, FLAT));
  // a buoy and chain laid up on the quay
  add(P(G.cone(0.02, 0.04, 8), '#d63a2e', 0.09, 0.02, 0.03), ball(0.008, '#3f4a5a', 0.09, 0.044, 0.03, FLAT, 6, 4));
  add(P(G.cyl(0.022, 0.022, 0.006, 8), '#3f4a5a', 0.09, 0.003, 0.03));
  add(P(bar([[0.07, 0.002, 0.05], [0.05, 0.003, 0.06], [0.03, 0.002, 0.05], [0.02, 0.002, 0.065]], 0.0025, { sides: 3 }), '#5f6a7c', 0, 0, 0, FLAT));
  return g;
}

/** A floating pier: a pontoon on its piles, a covered gangway up to the bank, lifebelts, a waiting couple. */
export function gxPontoon({ length = 0.3 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const y = -0.072;
  add(blk(length, 0.016, 0.06, K.steelDark, 0, y - 0.006, 0));
  add(blk(length - 0.004, 0.003, 0.056, '#c9b28a', 0, y + 0.01, 0, FLAT));
  for (const x of [-length / 2 + 0.02, length / 2 - 0.02]) add(cyl(0.007, 0.007, 0.16, 6, K.steelDark, x, y - 0.03, -0.038), ball(0.007, K.yellow, x, y + 0.13, -0.038, FLAT, 5, 4));
  // the waiting room: a glass box with a curved roof
  add(blk(0.09, 0.034, 0.036, pane(), 0.04, y + 0.013, 0.004));
  add(P(squareDome(0.1, 0.046, [[1, 0], [0.8, 0.008], [0, 0.012]]), K.white, 0.04, y + 0.047, 0.004));
  for (const x of [-0.004, 0.084]) add(blk(0.004, 0.034, 0.038, K.white, x, y + 0.013, 0.004));
  // the gangway: rising to the bank at +z, rails on either side
  const a = [-0.07, y + 0.013, 0.02];
  const b = [-0.07, 0.006, 0.17];
  add(plank(a, b, 0.03, 0.004, K.steelShade));
  for (const s of [-1, 1]) add(rod([a[0] + s * 0.015, a[1] + 0.016, a[2]], [b[0] + s * 0.015, b[1] + 0.016, b[2]], 0.0015, K.white, 3, FLAT));
  // lifebelts and the couple waiting with a pushchair
  for (const x of [-length / 2 + 0.01, length / 2 - 0.05]) add(P(G.tor(0.007, 0.0025, 4, 10), '#ff7a2a', x, y + 0.02, 0.031, { noCast: true }));
  add(...personParts('#2fb8a8', { head: SKIN[0], x: -0.02, y: y + 0.012, z: 0.005 }).map((m) => {
    m.position.y = y + 0.012 + (m.position.y - y - 0.012) * 0.45;
    m.scale.multiplyScalar(0.45);
    return m;
  }));
  add(blk(0.016, 0.012, 0.01, '#ff8fb0', 0.0, y + 0.016, 0.005), P(G.cyl(0.004, 0.004, 0.012, 6), '#3f3a44', 0.0, y + 0.016, 0.005, { r: [RIGHT, 0, 0], noCast: true }));
  return g;
}

/** A grey heron standing in the reeds on one leg, neck folded; now and then it stabs at a fish. */
export function gxHeron({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  add(rod([0, 0, 0], [0, 0.05, 0], 0.0018, '#d8a04a', 3, FLAT));
  add(rod([0.004, 0.03, 0], [0.012, 0.036, 0.004], 0.0016, '#d8a04a', 3, FLAT));
  add(P(G.sph(1, 7, 5), '#b9c0cc', 0, 0.068, 0, { s: [0.024, 0.017, 0.014], r: [0, 0, 0.35] }));
  add(P(G.sph(1, 6, 4), '#8d93a8', -0.014, 0.068, 0, { s: [0.016, 0.012, 0.015], r: [0, 0, 0.3] }));
  const neck = live(group(0.016, 0.075, 0));
  neck.add(rod([0, 0, 0], [0.006, 0.026, 0], 0.004, '#e6e9ef', 4));
  neck.add(ball(0.007, '#e6e9ef', 0.006, 0.03, 0, FLAT, 6, 4));
  neck.add(box(0.012, 0.002, 0.006, '#2f2a33', 0.008, 0.035, 0, FLAT));
  neck.add(P(G.cone(0.0035, 0.026, 4), '#ffb43c', 0.022, 0.03, 0, { r: [0, 0, -RIGHT], noCast: true }));
  add(neck);
  g.userData.tick = (env, ph = 0) => {
    const k = hump((env.t + seed * 3.1 + ph) % 9, 7.6, 8.4);
    neck.rotation.z = -k * 1.1;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ R: the little scene

/** The wave's cross-section: a steep curling front toward -x, a long back toward the sea. */
function waveGeo(w, crest = false) {
  return geo(`gxWave|${w}|${crest}`, () => {
    const pts = crest
      ? [[-0.024, 0.034], [-0.016, 0.047], [-0.004, 0.054], [0.012, 0.056], [0.03, 0.047], [0.014, 0.046], [-0.002, 0.044], [-0.014, 0.038]]
      : [[-0.008, 0], [-0.014, 0.018], [-0.02, 0.032], [-0.012, 0.046], [0.004, 0.053], [0.026, 0.046], [0.05, 0.03], [0.08, 0.012], [0.11, 0]];
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    g.translate(0, 0, -w / 2);
    return g;
  });
}

function fishParts() {
  return [
    P(G.sph(1, 8, 6), '#dfe8f2', 0, 0, 0, { s: [0.014, 0.008, 0.005] }),
    P(G.sph(1, 7, 4), '#5f7fa8', 0.001, 0.003, 0, { s: [0.012, 0.0045, 0.0053] }),
    P(G.sph(1, 6, 4), '#ff9a7a', 0.002, -0.0035, 0, { s: [0.009, 0.0028, 0.0052] }),
    P(G.cone(0.008, 0.011, 4), '#ff7a5a', -0.019, 0, 0, { r: [0, 0, RIGHT], s: [1, 1, 0.35] }),
    P(G.cone(0.004, 0.008, 3), '#ff7a5a', 0, 0.009, 0, { s: [1.4, 1, 0.3] }),
    P(G.sph(0.0024, 5, 4), '#ffffff', 0.009, 0.0022, 0.0042, FLAT),
    P(G.sph(0.0014, 4, 3), '#1d1a26', 0.0096, 0.0022, 0.0055, FLAT),
  ];
}

/**
 * The Thames Barrier's little scene, at the face centre. The barrier's gates turn up out of the
 * river (gxBarrier does that itself); a big wave rolls in from the sea, rears up against the
 * gates and bursts into spray; up on the cable the cabins swing and steady (gxCableCar); a fish
 * flung out of the spray lands on the south quay, flops twice, and throws itself back in. The
 * gulls come round, and the gates go down again.
 */
export function gxBarrierScene() {
  const g = group();
  const frame = group(R_BARRIER.x, 0, R_BARRIER.z);
  frame.rotation.y = (R_BARRIER.rot * Math.PI) / 180;
  g.add(frame);
  const add = (...m) => frame.add(...m);
  const W = 0.5;
  const WATER = -0.076;
  const wave = ghost(live(group()));
  wave.add(P(waveGeo(W), mat(K.water)), P(waveGeo(W - 0.004, true), K.foam, 0, 0, 0, FLAT));
  wave.visible = false;
  add(wave);
  const gaps = barrierGaps();
  const sprays = gaps.map((gap, i) => {
    const b = burst(`gxSpray${i % 2}`, [...WATER_DROPS, ...WATER_DROPS, '#ffffff', '#dff4ff'], 0.22);
    add(b);
    return b;
  });
  // a plume of white water over every gate, rising and falling back
  const plumes = gaps.map((gap, i) => {
    const p = ghost(fuse(`gxPlume${i % 2}`, () => [0, 1, 2, 3, 4].map((k) => P(G.ico(1, 0), k % 2 ? '#ffffff' : '#dff4ff',
      Math.sin(k * 2.1 + i) * 0.35, k * 0.45, Math.cos(k * 1.7 + i) * 0.35, { s: 0.55 - k * 0.07, noCast: true }))));
    p.visible = false;
    add(p);
    return p;
  });
  const fish = ghost(fuse('gxFish', fishParts));
  fish.scale.setScalar(2.4);
  fish.rotation.order = 'YXZ';
  fish.visible = false;
  add(fish);
  const gulls = flight({ key: 'gxGulls', n: 4, spread: 0.08, body: '#fffaf0', wing: '#dfe3ea', size: 0.9 });
  gulls.visible = false;
  g.add(gulls);
  span(g, [[-1, 0.4, -1], [1, 0.4, 1]]);

  const A = [0.13, WATER + 0.01, gaps[gaps.length - 1].z];
  const B = [0.135, 0.022, 0.345];
  const C = [0.2, WATER - 0.01, 0.2];
  const hop = (p, q, k, h) => [lerp(p[0], q[0], k), lerp(p[1], q[1], k) + Math.sin(k * Math.PI) * h, lerp(p[2], q[2], k)];
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    // the wave: in from the sea, rearing as it comes, breaking on the gates at 4.3
    const k = (s - 1.4) / 2.9;
    wave.visible = s >= 1.4 && s < 4.9;
    if (wave.visible) {
      const x = k < 1 ? lerp(0.42, 0.14, smooth(k) * 0.4 + k * 0.6) : 0.14;
      const rise = k < 1 ? 0.35 + 0.65 * smooth(k) : 1 - smooth((s - 4.3) / 0.6);
      wave.position.set(x, WATER - 0.002, Math.sin(env.t * 2 + ph) * 0.003);
      wave.scale.set(1.2, Math.max(0.01, rise * 2.3), 1);
    }
    sprays.forEach((b, i) => burstPose(b, (s - 4.25 - (i % 3) * 0.08) / 1.2, 0.13, WATER + 0.02, gaps[i].z, { size: 0.13, height: 0.3 }));
    plumes.forEach((p, i) => {
      const u = (s - 4.25 - (i % 2) * 0.1) / 1.4;
      p.visible = u > 0 && u < 1;
      if (!p.visible) return;
      const k = Math.sin(Math.min(1, u * 1.6) * Math.PI * 0.5) * (1 - smooth((u - 0.55) / 0.45));
      p.position.set(0.152 - u * 0.015, WATER + 0.01, gaps[i].z);
      p.scale.set(0.035 + k * 0.01, 0.01 + k * 0.11, 0.035 + k * 0.01);
    });
    // the fish: out of the spray onto the quay, two flops, and back into the river
    let p = null;
    let roll = RIGHT;
    if (s >= 4.4 && s < 5.2) {
      const u = (s - 4.4) / 0.8;
      p = hop(A, B, u, 0.16);
      roll = u * TAU * 1.5;
    } else if (s >= 5.2 && s < 7.4) {
      const u = (s - 5.2) % 1.1;
      p = [B[0], B[1] + (u < 0.35 ? Math.sin((u / 0.35) * Math.PI) * 0.022 : 0), B[2]];
      roll = RIGHT + (u < 0.35 ? Math.sin((u / 0.35) * Math.PI) * 1.2 : 0);
    } else if (s >= 7.4 && s < 8.1) {
      const u = (s - 7.4) / 0.7;
      p = hop(B, C, u, 0.06);
      roll = RIGHT + u * TAU;
    }
    fish.visible = !!p;
    if (p) {
      fish.position.set(p[0], p[1], p[2]);
      fish.rotation.set(0, -RIGHT, roll);
    }
    // the gulls come round over the barrier after the splash, and stay a while
    const gk = (s - 4.6) / 9;
    gulls.visible = gk > 0 && gk < 1;
    if (gulls.visible) {
      const a = gk * TAU * 1.4;
      gulls.position.set(R_BARRIER.x - 0.05 + Math.cos(a) * 0.28, 0.34 + Math.sin(gk * Math.PI) * 0.1, R_BARRIER.z + Math.sin(a) * 0.22);
      gulls.rotation.y = -a;
      gulls.userData.flap(env.t);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: the hill

/**
 * The Observatory's hill in Greenwich Park, in its own coordinates (keep in step with gx.py): it
 * stands at face (x, z), its plateau `top` high and `flat` across, its foot `foot` out, all of
 * it drawn out `sx` times along X. The meridian runs across it at local x = 0.
 */
const F_HILL = { x: -1.0, z: -0.32, top: 0.15, flat: 0.34, foot: 0.64, sx: 1.55 };

/** How far out the foot of the hill lies in direction a (radians from +x toward +z). */
function hillFoot(a) {
  const north = Math.sin(a) < 0 ? 0.9 + 0.1 * (1 + Math.sin(a)) : 1;
  return F_HILL.foot * north * (1 + 0.06 * Math.sin(a * 3 + 1) + 0.04 * Math.cos(a * 5 + 2));
}

/** The height of the hill's ground at local (x, z). */
function hillY(x, z) {
  const { top, flat, sx } = F_HILL;
  const u = x / sx;
  const d = Math.hypot(u, z);
  if (d <= flat) return top;
  const foot = hillFoot(Math.atan2(z, u));
  if (d >= foot) return 0;
  const k = (d - flat) / (foot - flat);
  // a crest that rounds over, a long slope, and a foot that runs out into the park
  return top * (1 - (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)));
}

/** A ribbon `w` wide along [x, z] points, lying `lift` over the hill's ground. */
function drapeGeo(key, points, w, lift = 0.003) {
  return geo(`gxDrape|${key}|${w}`, () => {
    const pts = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, z0] = points[i];
      const [x1, z1] = points[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.03));
      for (let j = 0; j < n; j++) pts.push([lerp(x0, x1, j / n), lerp(z0, z1, j / n)]);
    }
    pts.push(points[points.length - 1]);
    const out = [];
    const side = (i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(-(b[1] - a[1]) / l) * (w / 2), ((b[0] - a[0]) / l) * (w / 2)];
    };
    const at = (i, s) => {
      const [nx, nz] = side(i);
      const x = pts[i][0] + nx * s;
      const z = pts[i][1] + nz * s;
      return [x, hillY(x, z) + lift, z];
    };
    for (let i = 0; i < pts.length - 1; i++) {
      const a = at(i, -1);
      const b = at(i, 1);
      const c = at(i + 1, 1);
      const d = at(i + 1, -1);
      out.push([a, c, b], [a, d, c]);
    }
    return tris(out);
  });
}

/** The hill's ground as sectors from the crest to the foot, every other one mown a shade darker. */
function hillGeo(part) {
  return geo(`gxHill|${part}`, () => {
    const { flat, sx } = F_HILL;
    const n = 40;
    const rings = 7;
    const out = [];
    const at = (i, j) => {
      const a = (i / n) * TAU;
      const r = lerp(flat, hillFoot(a) * 1.01, j / rings);
      const x = Math.cos(a) * r * sx;
      const z = Math.sin(a) * r;
      return [x, j === rings ? -0.002 : hillY(x, z), z];
    };
    for (let i = 0; i < n; i++) {
      const stripe = Math.floor(i / 2) % 2;
      if (part === 'top') {
        out.push([[0, F_HILL.top, 0], at(i + 1, 0), at(i, 0)]);
        continue;
      }
      if (stripe !== part) continue;
      for (let j = 0; j < rings; j++) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i + 1, j + 1);
        const d = at(i, j + 1);
        out.push([a, b, c], [a, c, d]);
      }
    }
    return tris(out);
  });
}

/**
 * The hill under the Observatory: a plateau of gravel and lawn on a round green hill, mown in
 * stripes, steeper to the north; a zig-zag path up the north face, a straight one from the
 * south, the brass meridian running over it from foot to foot, a bench or two. Children roll
 * down the north slope, one after another, and run back up.
 */
/** An uneven patch lying on the hill's ground round local (cx, cz): worn grass, lush grass, a bed. */
function hillPatchGeo(key, cx, cz, rx, rz, seed, lift = 0.0025) {
  return geo(`gxHillPatch|${key}`, () => {
    const n = 14;
    const rings = 3;
    const out = [];
    const at = (i, j) => {
      const a = (i / n) * TAU;
      const k = (j / rings) * (1 + 0.22 * Math.sin(a * 3 + seed) + 0.12 * Math.cos(a * 5 + seed * 2.3));
      const x = cx + Math.cos(a) * rx * k;
      const z = cz + Math.sin(a) * rz * k;
      return [x, hillY(x, z) + lift, z];
    };
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < rings; j++) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i + 1, j + 1);
        const d = at(i, j + 1);
        if (j === 0) out.push([a, c, d]);
        else out.push([a, c, b], [a, d, c]);
      }
    }
    return tris(out);
  });
}

/** A group standing on the hill's ground at local (x, z). */
const onHill = (x, z, turn = 0) => {
  const g = group(x, hillY(x, z), z);
  g.rotation.y = turn;
  return g;
};

/** A park bench: slats, a back, iron ends; seat toward +z. */
function benchParts(c = K.wood) {
  return [
    blk(0.06, 0.004, 0.018, c, 0, 0.014, 0), blk(0.06, 0.016, 0.004, c, 0, 0.018, -0.009),
    ...[-1, 1].map((s) => blk(0.004, 0.014, 0.016, K.iron, s * 0.026, 0, 0)),
  ];
}

/**
 * The life on the hill's slopes, so that no stretch of it is bare lawn: the grass worn pale in
 * patches and lush in others, trodden paths zig-zagging down the south and west faces, a sweet
 * chestnut with its twisted trunk and a bench under it, a rose garden round a sundial, a picnic
 * on a tartan blanket with its hamper, a kite flyer, a dog after a frisbee, the corner of the
 * deer park's paling at the north-west foot. Returns the tick for what moves.
 */
function hillLife(add) {
  // worn and lush patches, in irregular shapes where feet and shade have made them
  [[-0.3, 0.45, 0.14, 0.07, 1, '#a9d873'], [0.3, 0.5, 0.12, 0.08, 2, '#a9d873'], [-0.7, 0.05, 0.1, 0.12, 3, '#4fae4a'],
    [0.72, 0.28, 0.1, 0.06, 4, '#4fae4a'], [-0.62, 0.32, 0.09, 0.07, 5, '#bcd88a'], [0.55, -0.32, 0.12, 0.07, 6, '#a9d873'],
    [-0.5, -0.45, 0.1, 0.06, 7, '#4fae4a'], [0.85, 0.02, 0.06, 0.05, 8, '#bcd88a'], [0.15, -0.5, 0.09, 0.12, 10, '#bcd88a'],
    [-0.1, -0.56, 0.12, 0.05, 11, '#4fae4a'], [0.42, -0.52, 0.09, 0.06, 12, '#a9d873'], [-0.85, 0.3, 0.08, 0.06, 13, '#a9d873'],
    [0.62, -0.12, 0.07, 0.05, 14, '#4fae4a']].forEach(([x, z, rx, rz, seed, c], i) => {
    add(P(hillPatchGeo(`p${i}`, x, z, rx, rz, seed, 0.0022 + i * 0.0001), c, 0, 0, 0, FLAT));
  });
  // the trodden paths zig-zagging down the south face and the west
  add(P(drapeGeo('worn1', [[-0.12, 0.33], [-0.3, 0.4], [-0.14, 0.48], [-0.32, 0.56], [-0.2, 0.66]], 0.028, 0.0035), '#d8d49c', 0, 0, 0, FLAT));
  add(P(drapeGeo('worn2', [[-0.55, -0.12], [-0.72, -0.2], [-0.62, -0.3], [-0.86, -0.38]], 0.024, 0.0035), '#d8d49c', 0, 0, 0, FLAT));
  // the sweet chestnut on the west slope: a trunk twisted in ribs, a broad crown, pale catkins, a bench under
  const tree = onHill(-0.86, -0.04, 0.4);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    tree.add(rod([Math.cos(a) * 0.016, 0, Math.sin(a) * 0.016], [Math.cos(a + 1.6) * 0.012, 0.11, Math.sin(a + 1.6) * 0.012], 0.008, i % 2 ? K.bark : '#6e4428', 4));
  }
  tree.add(cyl(0.016, 0.022, 0.1, 6, '#7a4a2c', 0, 0, 0));
  for (const [x, y, z, r, c] of [[0, 0.17, 0, 0.075, '#4f9a3c'], [0.06, 0.15, 0.03, 0.055, '#5fae44'], [-0.06, 0.15, -0.02, 0.058, '#3f8a34'], [0.02, 0.2, -0.05, 0.05, '#6ab84c'], [-0.03, 0.21, 0.05, 0.045, '#4f9a3c']]) {
    tree.add(ball(r, c, x, y, z, undefined, 8, 6));
  }
  for (let i = 0; i < 12; i++) {
    const a = dice(i * 3.3) * TAU;
    const h = 0.13 + dice(i * 1.7) * 0.09;
    tree.add(box(0.004, 0.014, 0.004, '#f0e08a', Math.cos(a) * 0.075, h, Math.sin(a) * 0.075, { r: [0.4, a, 0], noCast: true }));
  }
  tree.add(group(0.0, 0, 0.06, ...benchParts('#9a6a42')));
  add(tree);
  // the rose garden: a bed round a sundial on its pedestal
  add(P(hillPatchGeo('roseBed', -0.56, 0.44, 0.075, 0.06, 9, 0.003), '#7a5a3c', 0, 0, 0, FLAT));
  add(P(hillPatchGeo('roseLawn', -0.56, 0.44, 0.035, 0.03, 2, 0.0035), '#8fd86a', 0, 0, 0, FLAT));
  ['#e4483c', '#ff8fb0', '#ffcb47', '#fffaf0', '#e4483c', '#ff8fb0', '#c8243a', '#ffb0c8'].forEach((c, i) => {
    const a = (i / 8) * TAU;
    const b = onHill(-0.56 + Math.cos(a) * 0.055, 0.44 + Math.sin(a) * 0.045);
    b.add(ball(0.013, '#3f8a34', 0, 0.01, 0, undefined, 6, 4), ball(0.005, c, 0.005, 0.02, 0.003, FLAT, 5, 4), ball(0.004, c, -0.006, 0.018, -0.004, FLAT, 5, 4));
    add(b);
  });
  const dial = onHill(-0.56, 0.44);
  dial.add(cyl(0.008, 0.011, 0.03, 8, K.stone, 0, 0, 0), cyl(0.016, 0.016, 0.003, 12, K.brass, 0, 0.03, 0));
  dial.add(P(tris([[[0, 0.033, -0.012], [0, 0.046, -0.012], [0, 0.033, 0.012]], [[0, 0.033, -0.012], [0, 0.033, 0.012], [0, 0.046, -0.012]]]), K.brassDark, 0, 0, 0, FLAT));
  add(dial);
  // the picnic on the south-east slope: a tartan blanket, the hamper, plates, a couple sitting
  const px = 0.5;
  const pz = 0.42;
  add(P(drapeGeo('rug', [[px - 0.055, pz], [px + 0.055, pz]], 0.085, 0.003), '#c8243a', 0, 0, 0, FLAT));
  for (const dz of [-0.025, 0, 0.025]) add(P(drapeGeo(`rugA${dz}`, [[px - 0.055, pz + dz], [px + 0.055, pz + dz]], 0.008, 0.0036), '#1f3f7a', 0, 0, 0, FLAT));
  for (const dx of [-0.03, 0, 0.03]) add(P(drapeGeo(`rugB${dx}`, [[px + dx, pz - 0.042], [px + dx, pz + 0.042]], 0.006, 0.0038), '#2fb85a', 0, 0, 0, FLAT));
  const hamper = onHill(px + 0.035, pz - 0.015, 0.3);
  hamper.add(blk(0.034, 0.022, 0.024, '#c9a06a', 0, 0, 0), blk(0.036, 0.004, 0.026, '#a8803a', 0, 0.022, 0));
  hamper.add(P(G.tor(0.011, 0.002, 3, 8, Math.PI), '#7a5a3c', 0, 0.026, 0, { noCast: true }));
  for (let i = 0; i < 4; i++) hamper.add(box(0.035, 0.0015, 0.025, '#b8904a', 0, 0.004 + i * 0.005, 0, FLAT));
  add(hamper);
  const plates = onHill(px - 0.02, pz + 0.01);
  plates.add(cyl(0.012, 0.012, 0.002, 8, K.white, -0.01, 0.003, 0.02, FLAT), ball(0.006, '#e4483c', -0.01, 0.008, 0.02, FLAT, 5, 4));
  plates.add(cyl(0.004, 0.005, 0.022, 6, '#2f8a5a', 0.012, 0.003, 0.024), cyl(0.012, 0.012, 0.002, 8, K.white, 0.024, 0.003, -0.01, FLAT));
  add(plates);
  for (const [dx, dz, c, turn] of [[-0.035, -0.02, '#ffcb47', 0.4], [0.0, -0.035, '#3a6fd4', -0.3]]) {
    const sitter = onHill(px + dx, pz + dz, turn);
    const body = tiny(`sit${c}`, c, 0.5, { head: SKIN[turn > 0 ? 0 : 1] });
    body.position.y = -0.02;
    sitter.add(body);
    add(sitter);
  }
  // the deer park's paling, its corner at the north-west foot
  const pal = [[-0.6, -0.64], [-0.88, -0.52], [-0.95, -0.3]];
  for (let k = 0; k < pal.length - 1; k++) {
    const [ax, az] = pal[k];
    const [bx, bz] = pal[k + 1];
    const n = Math.round(Math.hypot(bx - ax, bz - az) / 0.016);
    for (let i = 0; i <= n; i++) {
      const x = lerp(ax, bx, i / n);
      const z = lerp(az, bz, i / n);
      const tall = i % 6 === 0;
      add(blk(tall ? 0.008 : 0.005, tall ? 0.05 : 0.04, tall ? 0.008 : 0.004, tall ? '#5a3a22' : '#7a5232', x, hillY(x, z), z));
    }
    for (const h of [0.014, 0.032]) add(beam([ax, hillY(ax, az) + h, az], [bx, hillY(bx, bz) + h, bz], 0.004, '#6a4428'));
  }
  // the kite flyer on the east slope, and the kite on its line
  const flyer = onHill(0.72, 0.16, -0.6);
  flyer.add(tiny('kiteFlyer', '#7a5cc9', 0.55, { head: SKIN[2] }));
  add(flyer);
  const fy = hillY(0.72, 0.16);
  const kite = live(group());
  kite.add(P(flat([[0, 0.03], [0.02, 0], [0, -0.04], [-0.02, 0]], 0, 0.002), '#ff4f6a', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  kite.add(P(flat([[0, 0.03], [0.02, 0], [0, 0]], 0.0021, 0.001), '#ffcb47', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }), P(flat([[0, -0.04], [-0.02, 0], [0, 0]], 0.0021, 0.001), '#ffcb47', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const bows = [0, 1, 2, 3].map((i) => {
    const b = box(0.008, 0.003, 0.003, ['#3a6fd4', '#ffcb47', '#2fb85a', '#ff8fb0'][i], 0, -0.05 - i * 0.018, 0, FLAT);
    kite.add(b);
    return b;
  });
  add(kite);
  const line = live(P(G.cyl(0.0008, 0.0008, 1, 3), '#fffaf0', 0, 0, 0, FLAT));
  add(line);
  const hand = new THREE.Vector3(0.725, fy + 0.07, 0.17);
  const dir = new THREE.Vector3();
  // a photographer with a tripod on the north slope, taking the view over the river
  const photo = onHill(0.46, -0.5, Math.PI + 0.3);
  photo.add(tiny('photo', '#3b3246', 0.55, { head: SKIN[1], hat: '#e4483c' }));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    photo.add(rod([0.03 + Math.cos(a) * 0.014, 0, 0.03 + Math.sin(a) * 0.014], [0.03, 0.06, 0.03], 0.0016, K.iron, 3));
  }
  photo.add(box(0.018, 0.012, 0.012, '#2a2026', 0.03, 0.066, 0.03), cyl(0.005, 0.005, 0.01, 6, '#5f6f88', 0.03, 0.062, 0.042, { r: [RIGHT, 0, 0] }));
  add(photo);
  // a small child on the east slope with a red balloon on a string
  const kid = onHill(0.7, -0.25, 0.8);
  kid.add(tiny('balloonKid', '#ffcb47', 0.4, { head: SKIN[2] }));
  add(kid);
  const ky0 = hillY(0.7, -0.25);
  const balloon = live(group());
  balloon.add(ball(0.018, '#e4483c', 0, 0, 0, undefined, 8, 6), P(G.cone(0.004, 0.006, 4), '#e4483c', 0, -0.02, 0));
  add(balloon);
  const string = live(P(G.cyl(0.0006, 0.0006, 1, 3), '#fffaf0', 0, 0, 0, FLAT));
  add(string);
  const kidHand = new THREE.Vector3(0.7, ky0 + 0.045, -0.245);
  const sdir = new THREE.Vector3();
  // a dog after a frisbee on the lower west slope; its thrower stands by
  const tx = -0.66;
  const tz = 0.2;
  const thrower = onHill(tx, tz, 1.2);
  thrower.add(tiny('frisbee', '#2fb8a8', 0.55, { head: SKIN[0], hat: K.red }));
  add(thrower);
  const dog = live(group());
  const dogBody = fuse('gxHillDog', () => dogParts('#f2f0ea', '#3b3246'));
  dogBody.scale.setScalar(0.42);
  dog.add(dogBody);
  add(dog);
  const disc = live(P(G.cyl(0.012, 0.012, 0.003, 10), '#e4483c', 0, 0, 0, FLAT));
  add(disc);
  const far = [-0.8, 0.38];
  return (env) => {
    const t = env.t;
    // the kite rides high to the north-east and dips
    const kx = 0.9 + Math.sin(t * 0.6) * 0.04;
    const ky = fy + 0.42 + Math.sin(t * 0.9) * 0.03;
    const kz = -0.05 + Math.cos(t * 0.5) * 0.03;
    kite.position.set(kx, ky, kz);
    kite.rotation.set(-0.3, -0.6, Math.sin(t * 1.3) * 0.25);
    bows.forEach((b, i) => {
      b.position.x = Math.sin(t * 3 - i * 0.8) * 0.006 * (i + 1);
    });
    dir.set(kx, ky, kz).sub(hand);
    line.position.copy(hand).addScaledVector(dir, 0.5);
    line.scale.set(1, dir.length(), 1);
    line.quaternion.setFromUnitVectors(UP, dir.normalize());
    // the balloon bobs and leans on its string
    balloon.position.set(0.7 + Math.sin(t * 0.9) * 0.015, ky0 + 0.15 + Math.sin(t * 1.4) * 0.008, -0.25 + Math.cos(t * 0.7) * 0.012);
    sdir.copy(balloon.position).sub(kidHand);
    sdir.y -= 0.02;
    string.position.copy(kidHand).addScaledVector(sdir, 0.5);
    string.scale.set(1, sdir.length(), 1);
    string.quaternion.setFromUnitVectors(UP, sdir.normalize());
    // the frisbee: thrown, flies out down the slope; the dog runs, catches it, trots back
    const u = t % 5;
    let dx;
    let dz;
    let carry = false;
    let face;
    if (u < 1.5) {
      const k = u / 1.5;
      dx = lerp(tx + 0.03, far[0], smooth(k));
      dz = lerp(tz + 0.02, far[1], smooth(k));
      face = Math.atan2(far[0] - tx, far[1] - tz);
      const fk = clamp01(u / 1.3);
      const fx = lerp(tx, far[0], fk);
      const fz = lerp(tz, far[1], fk);
      disc.position.set(fx, hillY(fx, fz) + 0.06 + Math.sin(fk * Math.PI) * 0.05 - fk * 0.03, fz);
      disc.rotation.set(0.15, t * 9, 0);
    } else if (u < 1.8) {
      dx = far[0];
      dz = far[1];
      face = Math.atan2(far[0] - tx, far[1] - tz);
      carry = true;
    } else {
      const k = smooth((u - 1.8) / 2.6);
      dx = lerp(far[0], tx + 0.03, k);
      dz = lerp(far[1], tz + 0.02, k);
      face = Math.atan2(tx - far[0], tz - far[1]);
      carry = true;
    }
    const run = u < 1.5 || (u > 1.8 && u < 4.4);
    dog.position.set(dx, hillY(dx, dz) + (run ? Math.abs(Math.sin(t * 14)) * 0.008 : 0), dz);
    dog.rotation.y = face - RIGHT;
    if (carry) {
      disc.position.set(dx + Math.sin(face) * 0.05, hillY(dx, dz) + 0.038, dz + Math.cos(face) * 0.05);
      disc.rotation.set(RIGHT * 0.8, face, 0);
    }
  };
}

export function gxParkHill() {
  const g = group();
  const add = (...m) => g.add(...m);
  const { top, flat, sx } = F_HILL;
  add(P(hillGeo(0), K.lawn), P(hillGeo(1), '#5fc25a'), P(hillGeo('top'), '#e9dcc0'));
  // the plateau: gravel, a lawn round its rim
  const rim = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU;
    rim.push([Math.cos(a) * (flat - 0.025) * sx, Math.sin(a) * (flat - 0.025)]);
  }
  add(P(drapeGeo('rim', rim, 0.04, 0.0015), '#7fd36a', 0, 0, 0, FLAT));
  // paths: the zig-zag up the north face, the walk up from the south, a path round the east
  const zig = [[-0.62, -0.62], [-0.2, -0.5], [-0.5, -0.4], [-0.12, -0.3], [-0.04, -0.29]];
  add(P(drapeGeo('zig', zig, 0.045), '#eadcbf', 0, 0, 0, FLAT));
  add(P(drapeGeo('south', [[0.06, 0.7], [0.07, 0.45], [0.06, 0.29]], 0.07), '#eadcbf', 0, 0, 0, FLAT));
  add(P(drapeGeo('east', [[0.95, 0.05], [0.7, -0.02], [0.43, -0.05]], 0.05), '#eadcbf', 0, 0, 0, FLAT));
  // the meridian in brass over the whole hill, with a granite kerb either side
  const line = [[0, -0.72], [0, -0.4], [0, -0.2], [0, 0.2], [0, 0.4], [0, 0.72]];
  add(P(drapeGeo('meridianStone', line, 0.06, 0.004), '#d9d2c4', 0, 0, 0, FLAT));
  add(P(drapeGeo('meridian', line, 0.022, 0.006), gilt(), 0, 0, 0, FLAT));
  // benches on the crest, facing the view north
  for (const [x, z, r] of [[0.44, 0.1, -1.9], [0.34, 0.24, -2.3]]) {
    const y = hillY(x, z);
    const b = group(x, y, z);
    b.rotation.y = Math.PI + r;
    b.add(blk(0.06, 0.004, 0.018, K.wood, 0, 0.014, 0), blk(0.06, 0.016, 0.004, K.wood, 0, 0.018, -0.009));
    for (const s of [-1, 1]) b.add(blk(0.004, 0.014, 0.016, K.iron, s * 0.026, 0, 0));
    add(b);
  }
  const life = hillLife(add);
  // the children rolling down the slopes and running back up: two on the north face, one on the south
  const kids = [0, 1, 2].map((k) => {
    const c = live(group());
    c.add(fuse(`gxKid|${k}`, () => personParts(['#ff6fa8', '#ffcb47', '#3a6fd4'][k], { head: SKIN[(k + 1) % 3] }).map((m) => {
      m.position.y -= 0.075;
      return m;
    })));
    c.children[0].scale.setScalar(0.55);
    add(c);
    return c;
  });
  const lane = (k) => (k === 2 ? [0.22, 0.37, 0.62] : [0.1 + k * 0.09, -0.36, -0.64]);
  g.userData.tick = (env, ph = 0) => {
    life(env);
    kids.forEach((c, k) => {
      const [x, z0, z1] = lane(k);
      const u = (((env.t + ph * 3 + k * 2.7) % 8) + 8) % 8;
      let z;
      let roll = 0;
      let upright = true;
      if (u < 2.4) {
        const v = smooth(u / 2.4);
        z = lerp(z0, z1, v);
        roll = v * TAU * 3;
        upright = false;
      } else if (u < 3.2) z = z1;
      else z = lerp(z1, z0, (u - 3.2) / 4.8);
      const y = hillY(x, z);
      c.position.set(x, y + (upright ? 0.04 : 0.016), z);
      const down = z1 > z0 ? 1 : -1;
      c.rotation.set(upright ? 0 : roll * down, upright ? (u >= 3.2 ? (down > 0 ? Math.PI : 0) : 0) : 0, upright ? 0 : RIGHT);
      if (upright && u >= 3.2) c.position.y += Math.abs(Math.sin(u * 9)) * 0.006;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: the Observatory

/** A wall front with openings and a dark plate behind them; the frame's +z looks out of the wall. */
function skin(w, h, holes, color, { t = 0.008, dark = K.window, crown = null, x = 0, y = 0 } = {}) {
  return [
    P(pierced(mm(w), mm(h), t, holes, crown), color, x, y, -t),
    box(w - 0.006, h - 0.006, 0.003, dark, x, y + h / 2, -t - 0.002, FLAT),
  ];
}

/** Holes for `n` windows `pitch` apart about x = 0, at y, `wide` by `tall`, of the given head. */
const row = (n, pitch, y, wide, tall, kind) => Array.from({ length: n }, (_, i) => [mm((i - (n - 1) / 2) * pitch), y, wide, tall, kind]);

/** Stone quoins up a corner at (x, z): blocks of alternating length. */
function quoins(x, z, h, sx, sz, color = K.stone) {
  const p = [];
  const n = Math.max(2, Math.round(h / 0.016));
  for (let i = 0; i < n; i++) {
    const long = i % 2 === 0;
    p.push(box(long ? 0.016 : 0.01, mm(h / n - 0.002), long ? 0.01 : 0.016, color, x - sx * (long ? 0.004 : 0.001), (i + 0.5) * (h / n), z - sz * (long ? 0.001 : 0.004), FLAT));
  }
  return p;
}

/** A brick block w × d × h at (x, z) with windows on its front and back, stone quoins and a cornice. */
function brickBlock(add, { x, z, w, d, h, front, back = null, quoin = true }) {
  // a core set back behind the skins, plain side walls, and the pierced fronts with dark behind
  add(blk(w - 0.026, h, d - 0.026, K.brickShade, x, 0, z));
  for (const s of [-1, 1]) add(blk(0.012, h, d, K.brick, x + s * (w / 2 - 0.006), 0, z));
  for (const [s, holes] of [[1, front], [-1, back || front]]) {
    const f = group(x, 0, z + s * (d / 2));
    f.rotation.y = s > 0 ? 0 : Math.PI;
    for (const m of skin(w, h, holes, K.brick)) f.add(m);
    add(f);
  }
  if (quoin) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(...quoins(x + sx * (w / 2), z + sz * (d / 2), h, -sx, -sz));
  add(...cornice(w, d, h - 0.004, K.stone, x, z));
}

function cornice(w, d, y, color, x = 0, z = 0) {
  return [blk(w + 0.008, 0.006, d + 0.008, color, x, y, z), blk(w + 0.016, 0.005, d + 0.016, color, x, y + 0.006, z)];
}

/** Window surrounds: a white sill and a keystone over every hole of a wall at (x, z) facing +z. */
function dressings(add, holes, x, z, s = 1) {
  for (const [hx, hy, wide, tall, kind] of holes) {
    const top = hy + tall + (kind === 1 ? wide / 2 : 0);
    add(box(wide + 0.006, 0.004, 0.006, K.stone, x + s * hx, hy - 0.002, z + s * 0.002, FLAT));
    add(box(0.008, 0.008, 0.005, K.stone, x + s * hx, top + 0.002, z + s * 0.002, FLAT));
  }
}

/** Where the time ball rides on its mast (prop coordinates), and how high it is at scene time s. */
const BALL = { x: -0.19, z: -0.17, low: 0.285, high: 0.36 };
function ballY(s) {
  if (s < 0) return BALL.low;
  // it climbs, waits at the top, and at one o'clock drops; then is wound back down slowly
  const climb = smooth((s - 0.4) / 2.2);
  const drop = s >= 3.6 ? clamp01((s - 3.6) / 0.28) ** 2 : 0;
  return lerp(BALL.low, BALL.high, climb * (1 - drop));
}

/**
 * The Royal Observatory on its hill, the meridian at its local x = 0: Flamsteed House in red brick
 * and white stone, the tall octagon room in the middle with its turrets, the red time ball on
 * its mast (it climbs and drops at one o'clock in the scene); the Meridian Building with the slit
 * in its roof that the line runs through; the courtyard with the brass line, its wall, the gate
 * and the big twenty-four-hour clock on the wall.
 */
export function gxObservatory() {
  const g = group();
  const add = (...m) => g.add(...m);
  const fx = -0.235;
  const fz = -0.145;
  // ---- Flamsteed House
  add(blk(0.34, 0.012, 0.16, K.stoneShade, fx, 0, fz));
  const wingHoles = [...row(2, 0.04, 0.02, 0.018, 0.03, 1), ...row(2, 0.04, 0.068, 0.018, 0.024, 0)];
  for (const s of [-1, 1]) {
    const wx = fx + s * 0.108;
    brickBlock(add, { x: wx, z: fz, w: 0.092, d: 0.11, h: 0.108, front: wingHoles });
    dressings(add, wingHoles, wx, fz + 0.055);
    add(P(frustum(0.1, 0.118, 0.04, 0.06, 0.036), K.lead, wx, 0.119, fz));
    add(blk(0.016, 0.03, 0.022, K.brickShade, wx + s * 0.018, 0.13, fz - 0.02), blk(0.02, 0.005, 0.026, K.stone, wx + s * 0.018, 0.16, fz - 0.02));
    for (const dx of [-0.004, 0.004]) add(cyl(0.003, 0.003, 0.01, 5, K.brickDark, wx + s * 0.018 + dx, 0.165, fz - 0.02));
  }
  // the octagon room: taller, its great round-headed windows, a balustrade, two turrets
  const midHoles = [...row(3, 0.036, 0.02, 0.018, 0.032, 1), ...row(3, 0.036, 0.085, 0.022, 0.05, 1)];
  brickBlock(add, { x: fx, z: fz, w: 0.13, d: 0.13, h: 0.17, front: midHoles });
  dressings(add, midHoles, fx, fz + 0.065);
  add(blk(0.03, 0.06, 0.012, K.stone, fx, 0.012, fz + 0.068));
  add(box(0.02, 0.04, 0.004, '#3f5d78', fx, 0.032, fz + 0.074, FLAT));
  add(P(G.cyl(0.016, 0.016, 0.006, 8, Math.PI), K.stone, fx, 0.072, fz + 0.072, { r: [RIGHT, 0, RIGHT], noCast: true }));
  for (let i = 0; i < 9; i++) add(cyl(0.0025, 0.003, 0.012, 5, K.stone, fx - 0.06 + i * 0.015, 0.181, fz + 0.064, FLAT));
  add(blk(0.134, 0.004, 0.004, K.stone, fx, 0.193, fz + 0.064, FLAT));
  // the turrets: the west one with a lead cupola, the east one bearing the mast
  for (const s of [-1, 1]) {
    const tx = fx + s * 0.045;
    const tz = fz - 0.025;
    add(blk(0.034, 0.05, 0.034, K.brick, tx, 0.17, tz));
    for (const k of [0, 1, 2, 3]) {
      const f = sideOf(tx, tz, 0.017, k, 0.17);
      f.add(...skin(0.034, 0.05, [[0, 0.012, 0.012, 0.022, 1]], K.brick, { t: 0.004 }));
      add(f);
    }
    add(...cornice(0.034, 0.034, 0.215, K.stone, tx, tz));
    add(P(turned([[0.022, 0], [0.02, 0.012], [0.014, 0.024], [0.006, 0.03], [0.003, 0.034], [0, 0.036]], 8), K.lead, tx, 0.226, tz));
    if (s < 0) add(cyl(0.0015, 0.0015, 0.02, 4, K.iron, tx, 0.26, tz, FLAT), ball(0.004, gilt(), tx, 0.282, tz, FLAT, 5, 4));
  }
  // the mast with its cross-trees, stays and vane; the red ball rides on it
  const mx = BALL.x;
  const mz = BALL.z;
  add(cyl(0.004, 0.005, 0.2, 6, K.white, mx, 0.226, mz));
  add(box(0.074, 0.004, 0.004, K.white, mx, 0.39, mz, FLAT), box(0.004, 0.004, 0.074, K.white, mx, 0.39, mz, FLAT));
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(rod([mx + dx * 0.035, 0.39, mz + dz * 0.035], [mx + dx * 0.025, 0.236, mz + dz * 0.025], 0.0009, K.iron, 3, FLAT));
  add(ball(0.005, gilt(), mx, 0.43, mz, FLAT, 6, 4), box(0.026, 0.008, 0.002, gilt(), mx + 0.008, 0.442, mz, FLAT));
  const timeBall = live(group(mx, BALL.low, mz));
  timeBall.add(ball(0.02, '#e4483c', 0, 0, 0, null, 10, 7), P(G.tor(0.0202, 0.002, 4, 16), '#b8352e', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(timeBall);
  // ---- the Meridian Building: long and low, the slit in its roof right over the line
  const mxB = 0.04;
  const mzB = -0.135;
  const mHoles = row(4, 0.036, 0.018, 0.016, 0.03, 1);
  brickBlock(add, { x: mxB, z: mzB, w: 0.17, d: 0.11, h: 0.082, front: mHoles });
  dressings(add, mHoles, mxB, mzB + 0.055);
  for (const [x0, x1] of [[mxB - 0.088, -0.006], [0.006, mxB + 0.088]]) {
    add(P(ridgeRoof(0.12, mm(x1 - x0), 0.03, 0), K.lead, mm((x0 + x1) / 2), 0.09, mzB, { r: [0, RIGHT, 0] }));
  }
  add(blk(0.012, 0.03, 0.11, K.night, 0, 0.082, mzB));
  for (const s of [-1, 1]) add(box(0.004, 0.024, 0.11, K.leadDark, s * 0.009, 0.104, mzB, { r: [0, 0, s * 0.5], noCast: true }));
  // ---- the courtyard: its paving, the brass line through it, a low wall to the south with the gate and the clock
  add(blk(0.6, 0.003, 0.32, '#efe5d0', -0.04, 0, 0.09, FLAT));
  for (let i = 0; i < 6; i++) add(box(0.6, 0.0012, 0.004, '#ddd0b6', -0.04, 0.0035, -0.05 + i * 0.06, FLAT));
  const wallZ = 0.25;
  for (const [x0, x1] of [[-0.34, -0.05], [0.05, 0.26]]) {
    add(blk(x1 - x0, 0.05, 0.022, K.brick, (x0 + x1) / 2, 0, wallZ));
    add(blk(x1 - x0 + 0.006, 0.006, 0.028, K.stone, (x0 + x1) / 2, 0.05, wallZ));
  }
  for (const s of [-1, 1]) {
    add(blk(0.026, 0.07, 0.03, K.stone, s * 0.05, 0, wallZ));
    add(ball(0.012, K.stone, s * 0.05, 0.084, wallZ, null, 8, 6));
    add(...railBars(s));
  }
  // the gate clock: a big white dial of twenty-four hours, hands at one
  const ck = group(-0.17, 0.03, wallZ + 0.012);
  ck.add(cyl(0.026, 0.026, 0.006, 16, K.night, 0, -0.003, 0, { r: [RIGHT, 0, 0] }));
  ck.add(P(G.cyl(0.023, 0.023, 0.004, 16), K.white, 0, 0, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    ck.add(box(i % 6 ? 0.002 : 0.003, i % 6 ? 0.004 : 0.007, 0.002, K.night, Math.sin(a) * 0.018, Math.cos(a) * 0.018, 0.0065, { r: [0, 0, -a], noCast: true }));
  }
  ck.add(box(0.003, 0.016, 0.002, K.night, 0.004, -0.007, 0.0075, { r: [0, 0, 0.5], noCast: true }));
  ck.add(box(0.002, 0.02, 0.002, K.night, -0.004, 0.009, 0.0085, { r: [0, 0, 0.4], noCast: true }));
  ck.add(box(0.06, 0.005, 0.008, K.stone, 0, 0.03, 0));
  add(ck);
  // the standard measures beside it on the wall: brass studs of the yard and the foot
  add(box(0.07, 0.006, 0.004, gilt(), -0.27, 0.026, wallZ + 0.012, FLAT), box(0.004, 0.012, 0.005, gilt(), -0.305, 0.026, wallZ + 0.012, FLAT), box(0.004, 0.012, 0.005, gilt(), -0.235, 0.026, wallZ + 0.012, FLAT));
  // lamps at the gate
  for (const s of [-1, 1]) {
    add(cyl(0.003, 0.004, 0.09, 5, K.iron, s * 0.075, 0, wallZ + 0.03));
    add(P(G.cone(0.012, 0.022, 5), K.iron, s * 0.075, 0.106, wallZ + 0.03), cyl(0.008, 0.006, 0.016, 5, lit(), s * 0.075, 0.087, wallZ + 0.03));
  }
  g.userData.tick = (env) => {
    timeBall.position.y = ballY(sinceOf(env));
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** The iron gate's two leaves, opened back against the wall. */
function railBars(s) {
  const p = [];
  for (let i = 0; i < 5; i++) p.push(box(0.002, 0.05, 0.002, K.iron, s * (0.065 + i * 0.008), 0.025, 0.25 + 0.018, FLAT));
  p.push(box(0.04, 0.003, 0.002, K.iron, s * 0.081, 0.048, 0.268, FLAT), box(0.04, 0.003, 0.002, K.iron, s * 0.081, 0.008, 0.268, FLAT));
  return p;
}

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out from the centre. */
function sideOf(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

/** How far the telescope dome is open at scene time s: 0 shut, 1 the shutter back and the telescope up. */
const domeOpen = (s) => (s < 0 ? 0 : smooth((s - 4.4) / 1.3) * (1 - smooth((s - 9.4) / 1.2)));

/**
 * The Great Equatorial Building: a cross of red brick with stone dressings, a drum on its crossing
 * and the brown onion dome that houses the great telescope, ribbed, with its shutter slit toward
 * +z. In the scene the shutter slides back and the telescope swings up out of the slit.
 */
export function gxGreatDome() {
  const g = group();
  const add = (...m) => g.add(...m);
  // the cross: two arms of brick, a stone band, windows on every end
  for (const turn of [0, RIGHT]) {
    const arm = group();
    arm.rotation.y = turn;
    arm.add(blk(0.16, 0.07, 0.06, K.brick, 0, 0, 0));
    arm.add(blk(0.164, 0.006, 0.064, K.stone, 0, 0.034, 0), blk(0.168, 0.007, 0.068, K.stone, 0, 0.07, 0));
    for (const s of [-1, 1]) {
      const f = group(s * 0.08, 0, 0);
      f.rotation.y = s * RIGHT;
      f.add(...skin(0.06, 0.07, [[0, 0.012, 0.016, 0.014, 1], [0, 0.044, 0.016, 0.012, 1]], K.brick, { t: 0.004 }));
      f.add(...quoins(-0.03, 0, 0.07, 1, 0), ...quoins(0.03, 0, 0.07, -1, 0));
      arm.add(f);
    }
    add(arm);
  }
  // the drum, its balcony rail, the dome
  add(cyl(0.064, 0.066, 0.05, 12, K.brick, 0, 0.07, 0));
  add(cyl(0.072, 0.072, 0.006, 16, K.stone, 0, 0.12, 0));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    add(box(0.002, 0.014, 0.002, K.iron, Math.sin(a) * 0.07, 0.133, Math.cos(a) * 0.07, FLAT));
  }
  add(P(G.tor(0.07, 0.0015, 3, 24), K.iron, 0, 0.14, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const prof = [[0.062, 0], [0.072, 0.02], [0.075, 0.042], [0.068, 0.066], [0.05, 0.088], [0.028, 0.104], [0.012, 0.118], [0.004, 0.13], [0, 0.134]];
  const slit = 0.5;
  const y0 = 0.126;
  add(P(turned(prof, 20, TAU - slit, slit / 2), '#8a5a3a', 0, y0, 0));
  // the ribs between the gores
  for (let i = 1; i < 10; i++) {
    const a = slit / 2 + (i / 10) * (TAU - slit);
    const pts = prof.slice(0, 8).map(([r, y]) => [mm(Math.sin(a) * (r + 0.0015)), mm(y0 + y), mm(Math.cos(a) * (r + 0.0015))]);
    add(P(bar(pts, 0.0016, { sides: 3 }), '#6f4529', 0, 0, 0, FLAT));
  }
  // inside, seen through the slit: a dark back, the floor
  add(P(G.cyl(0.06, 0.06, 0.004, 16), K.night, 0, y0 + 0.002, 0, FLAT));
  add(P(turned(prof.map(([r, y]) => [r * 0.94, y]), 10, Math.PI, RIGHT), K.night, 0, y0, -0.002, FLAT));
  add(ball(0.008, gilt(), 0, y0 + 0.14, 0, FLAT, 6, 4));
  // the shutter (outside the skin, a little larger) and the telescope
  const shutter = live(group(0, y0, 0));
  shutter.add(P(turned(prof.map(([r, y]) => [r * 1.04, y * 1.02]), 4, slit + 0.06, -slit / 2 - 0.03), '#9a6a46'));
  add(shutter);
  const scope = live(group(0, y0 + 0.008, 0));
  scope.add(P(G.cyl(0.009, 0.011, 0.09, 8), K.white, 0, 0.045, 0), P(G.cyl(0.012, 0.012, 0.008, 8), K.navy, 0, 0.02, 0));
  scope.add(P(G.cyl(0.0105, 0.0105, 0.004, 8), K.night, 0, 0.091, 0, FLAT));
  add(scope);
  add(blk(0.016, 0.01, 0.02, K.navy, 0, y0 + 0.002, -0.006));
  g.userData.tick = (env) => {
    const k = domeOpen(sinceOf(env));
    shutter.rotation.y = k * (slit + 0.1);
    shutter.position.y = y0 + k * 0.003;
    scope.rotation.x = 0.12 + k * 0.62;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The planetarium: a bronze cone cut through at a slant (the cut faces the north star, the cone's
 * flank lines up with the meridian), set in a pool of white stone, with the South Building's
 * small white dome behind it and children counting the brass rings.
 */
export function gxPlanetarium() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(cyl(0.09, 0.095, 0.01, 18, K.stoneShade, 0, 0, 0), cyl(0.085, 0.085, 0.004, 18, '#f3ead9', 0, 0.01, 0, FLAT));
  // the cone, cut by a tilted plane: drawn as a lathe whose top ring is lifted along a slope
  const cone = geo('gxPlanetCone', () => {
    const c = new THREE.CylinderGeometry(0.012, 0.05, 0.13, 16, 5, false).toNonIndexed();
    c.translate(0, 0.065, 0);
    const p = c.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), 0.08 + p.getZ(i) * 0.9));
    c.computeVertexNormals();
    return c;
  });
  add(P(cone, '#b07a3c', 0, 0.012, 0));
  // the glass disc on the cut, tilted to the sky
  add(P(G.cyl(0.03, 0.03, 0.003, 14), pane(), 0, 0.093, -0.004, { r: [-0.73, 0, 0], s: [1, 1, 1.25], noCast: true }));
  for (const y of [0.03, 0.05]) add(P(G.tor(0.05 - y * 0.3, 0.0015, 3, 18), gilt(), 0, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
  // the South Building's dome behind it
  add(blk(0.12, 0.05, 0.06, '#d9845a', 0, 0, -0.12), blk(0.124, 0.006, 0.064, K.stone, 0, 0.05, -0.12));
  for (const x of [-0.04, 0, 0.04]) add(box(0.016, 0.026, 0.003, K.window, x, 0.026, -0.0895, FLAT));
  add(cyl(0.028, 0.03, 0.02, 10, K.stone, 0, 0.056, -0.12));
  add(P(G.dome(0.028, 12, 5), '#f5f7fa', 0, 0.076, -0.12));
  // a child walking round, counting
  add(...personParts('#ffcb47', { head: SKIN[2], hat: '#e4483c' }).map((m) => {
    m.position.multiplyScalar(0.55);
    m.scale.multiplyScalar(0.55);
    m.position.x += 0.07;
    m.position.z += 0.06;
    m.position.y += 0.014;
    return m;
  }));
  return g;
}

/**
 * General Wolfe on the brow of the hill: a bronze figure in a long coat on a tall stone pedestal,
 * one hand on his sword, looking out over the river; a coin telescope on a post beside him, and a
 * pigeon on his hat.
 */
export function gxWolfe() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.07, 0.012, 0.07, K.stoneShade, 0, 0, 0));
  add(blk(0.05, 0.09, 0.05, K.stone, 0, 0.012, 0));
  add(blk(0.058, 0.008, 0.058, K.stoneShade, 0, 0.1, 0), blk(0.052, 0.006, 0.052, K.stoneShade, 0, 0.012, 0));
  add(box(0.024, 0.024, 0.003, K.bronzeDark, 0, 0.055, 0.0255, FLAT));
  // the figure: boots, the long coat flaring, the waistcoat, head, tricorn hat, cloak over one arm
  const b = '#4f7a62';
  const bd = '#3a5e4b';
  const y = 0.108;
  add(blk(0.01, 0.024, 0.012, bd, -0.007, y, 0), blk(0.01, 0.024, 0.012, bd, 0.007, y, 0));
  add(P(G.cyl(0.013, 0.02, 0.05, 7), b, 0, y + 0.045, 0));
  add(P(G.cyl(0.012, 0.012, 0.022, 7), bd, 0, y + 0.075, 0));
  add(ball(0.009, b, 0, y + 0.096, 0.001, null, 7, 5));
  add(P(G.cyl(0.006, 0.016, 0.006, 3), bd, 0, y + 0.105, 0, { r: [0, 0.5, 0] }));
  add(rod([0.012, y + 0.08, 0], [0.02, y + 0.05, 0.008], 0.004, b, 5));
  add(rod([-0.012, y + 0.08, 0], [-0.022, y + 0.058, 0.01], 0.004, b, 5));
  add(rod([-0.02, y + 0.05, 0.012], [-0.01, y + 0.012, 0.018], 0.0018, bd, 3));
  add(P(G.cone(0.016, 0.06, 6), bd, -0.012, y + 0.05, -0.008, { r: [0.15, 0, 0.12] }));
  // the pigeon on his hat
  add(P(G.sph(1, 6, 4), '#8d93a8', 0.002, y + 0.115, 0, { s: [0.006, 0.006, 0.01] }), ball(0.004, '#a9afc2', 0.002, y + 0.122, 0.006, FLAT, 5, 4));
  // the coin telescope
  add(cyl(0.003, 0.004, 0.06, 5, K.iron, 0.06, 0, 0.03));
  add(P(G.cyl(0.006, 0.008, 0.026, 7), '#3a6fd4', 0.06, 0.066, 0.036, { r: [RIGHT - 0.25, 0, 0] }));
  add(box(0.012, 0.01, 0.01, '#3a6fd4', 0.06, 0.058, 0.03));
  return g;
}

/** A fallow deer: spotted coat, white rump, a buck with flat palmate antlers. `pose` stand, graze, look. */
function fallowParts(buck, pose, seed) {
  const p = [];
  const coat = ['#c98a4a', '#b57a3e', '#d79a58'][seed % 3];
  const dark = '#7d5028';
  // body, rump, legs
  p.push(P(G.sph(1, 8, 6), coat, 0, 0.07, 0, { s: [0.042, 0.022, 0.02] }));
  p.push(P(G.sph(1, 6, 4), '#fff3e0', -0.036, 0.074, 0, { s: [0.01, 0.014, 0.014] }));
  for (const [x, z] of [[0.026, 0.009], [0.026, -0.009], [-0.026, 0.009], [-0.026, -0.009]]) p.push(rod([x, 0.06, z], [x + (x > 0 ? 0.002 : -0.002), 0, z], 0.0032, coat, 4));
  for (let i = 0; i < 7; i++) p.push(ball(0.0035, '#fff3e0', -0.025 + i * 0.008, 0.086 - (i % 2) * 0.004, (i % 2 ? 1 : -1) * 0.012, FLAT, 4, 3));
  p.push(box(0.004, 0.012, 0.004, dark, -0.044, 0.08, 0, { r: [0, 0, 0.6], noCast: true }));
  // neck and head by pose
  const head = pose === 'graze' ? [0.05, 0.02] : pose === 'look' ? [0.044, 0.12] : [0.05, 0.11];
  p.push(rod([0.032, 0.078, 0], [head[0], head[1], 0], 0.009, coat, 6));
  p.push(P(G.sph(1, 7, 5), coat, head[0] + 0.008, head[1], pose === 'look' ? 0.006 : 0, { s: [0.016, 0.01, 0.009] }));
  p.push(ball(0.003, '#1d1a26', head[0] + 0.022, head[1] - 0.001, 0, FLAT, 4, 3));
  for (const s of [-1, 1]) p.push(box(0.004, 0.012, 0.008, coat, head[0] + 0.002, head[1] + 0.01, s * 0.008, { r: [s * 0.6, 0, 0], noCast: true }));
  if (buck) {
    // the palms: flat, notched plates on short beams
    for (const s of [-1, 1]) {
      const bx = head[0] + 0.002;
      const by = head[1] + 0.012;
      p.push(rod([bx, by, s * 0.004], [bx - 0.004, by + 0.014, s * 0.014], 0.0016, '#e9d6b0', 3, FLAT));
      p.push(box(0.022, 0.016, 0.003, '#e9d6b0', bx - 0.01, by + 0.024, s * 0.018, { r: [s * 0.35, 0.2 * s, 0.25] }));
      for (let i = 0; i < 3; i++) p.push(box(0.003, 0.008, 0.002, '#e9d6b0', bx - 0.018 + i * 0.008, by + 0.034, s * 0.021, { r: [s * 0.35, 0, 0.25], noCast: true }));
    }
  }
  return p;
}

/** Fallow deer of the park: `kind` buck, doe or fawn, standing, grazing or looking round by `pose`. */
export function gxDeer({ kind = 'doe', pose = 'graze', seed = 1 } = {}) {
  const g = group();
  for (const m of fallowParts(kind === 'buck', pose, seed)) g.add(m);
  if (kind === 'fawn') g.scale.setScalar(0.66);
  if (kind === 'buck') g.scale.setScalar(1.15);
  return g;
}

/**
 * The deer park's fence: a run of chestnut paling between oak posts along its local X, with a
 * kissing gate in it, `length` long.
 */
export function gxPaling({ length = 1, gate = 0.3 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const n = Math.round(length / 0.012);
  for (let i = 0; i <= n; i++) {
    const x = -length / 2 + (i / n) * length;
    if (Math.abs(x - gate) < 0.03) continue;
    add(box(0.004, 0.034 + (i % 3) * 0.003, 0.003, i % 2 ? '#a07850' : '#8e6a44', x, 0.019, 0, FLAT));
  }
  for (const y of [0.012, 0.03]) add(box(length, 0.003, 0.004, '#7d5a38', 0, y, -0.003, FLAT));
  for (let i = 0; i <= Math.round(length / 0.15); i++) add(blk(0.008, 0.044, 0.008, '#6f4c30', -length / 2 + i * (length / Math.round(length / 0.15)), 0, -0.004));
  // the kissing gate: a little curved pen and the swinging leaf
  add(P(G.cyl(0.022, 0.022, 0.03, 8, Math.PI), '#7d5a38', gate, 0.015, -0.01, { r: [0, -RIGHT, 0] }));
  add(blk(0.004, 0.04, 0.004, '#6f4c30', gate - 0.028, 0, 0), blk(0.004, 0.04, 0.004, '#6f4c30', gate + 0.028, 0, 0));
  return g;
}

/**
 * Queen Elizabeth's Oak: a vast hollow trunk, dead these hundred years and lying where it fell,
 * ivy over it, a little railing round it; a squirrel looking out of the hollow.
 */
export function gxOldOak() {
  const g = group();
  const add = (...m) => g.add(...m);
  const bark = '#8a6a4f';
  const barkDark = '#6d5240';
  // the hollow stump: an open ring of bark pieces round a dark heart
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    if (i === 2) continue;
    const h = 0.06 + dice(i * 3.1) * 0.05;
    add(P(G.box(0.03, h, 0.018), i % 2 ? bark : barkDark, Math.sin(a) * 0.04, h / 2, Math.cos(a) * 0.04, { r: [0.08 * Math.sin(i), a, 0.06 * Math.cos(i)] }));
  }
  add(cyl(0.036, 0.04, 0.012, 8, '#3d2b25', 0, 0, 0, FLAT));
  // the fallen trunk lying out from it, a broken limb
  add(rod([0.04, 0.03, 0.01], [0.2, 0.024, 0.04], 0.026, bark, 7));
  add(rod([0.14, 0.03, 0.03], [0.2, 0.07, -0.02], 0.009, barkDark, 5));
  add(ball(0.026, barkDark, 0.205, 0.024, 0.04, null, 7, 5));
  // ivy over it
  for (let i = 0; i < 10; i++) add(P(G.ico(0.012 + dice(i) * 0.008, 0), i % 2 ? '#2f8f4a' : '#3fae55', 0.03 + dice(i * 7) * 0.16, 0.045 + dice(i * 3) * 0.03, -0.01 + dice(i * 5) * 0.05, FLAT));
  // the railing round it
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    add(box(0.003, 0.036, 0.003, K.iron, 0.08 + Math.cos(a) * 0.17, 0.018, 0.02 + Math.sin(a) * 0.09, FLAT));
  }
  const ringPts = Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * TAU;
    return [mm(0.08 + Math.cos(a) * 0.17), 0.034, mm(0.02 + Math.sin(a) * 0.09)];
  });
  add(P(bar(ringPts, 0.002, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
  // the squirrel in the hollow, looking out
  add(P(G.sph(1, 6, 4), '#9a9aa8', 0.0, 0.07, 0.03, { s: [0.01, 0.014, 0.01] }), ball(0.007, '#9a9aa8', 0.0, 0.088, 0.034, FLAT, 5, 4));
  add(P(G.sph(1, 5, 4), '#b4b4c0', -0.008, 0.08, 0.022, { s: [0.006, 0.016, 0.008], r: [0.4, 0, 0.3] }));
  return g;
}

/**
 * The park's bandstand: an octagon of iron columns on a brick base, a red and white striped roof
 * with a spike and a weathervane, and the brass band playing in it; their tubas glint and the
 * conductor's arm goes up and down.
 */
export function gxBandstand({ seed = 2 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.1;
  add(cyl(R + 0.01, R + 0.014, 0.03, 8, K.brick, 0, 0, 0));
  add(cyl(R + 0.016, R + 0.016, 0.006, 8, K.stone, 0, 0.03, 0));
  for (let i = 0; i < 3; i++) add(blk(0.04, 0.01 * (i + 1), 0.016, K.stone, 0, 0, R + 0.02 + 0.016 * (2 - i)));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    add(cyl(0.003, 0.004, 0.09, 6, '#2f6a4a', Math.sin(a) * R, 0.036, Math.cos(a) * R));
    // the railing between the columns, but for the steps
    if (i !== 7) {
      const b = ((i + 1) / 8) * TAU + TAU / 16;
      add(beam([Math.sin(a) * R, 0.056, Math.cos(a) * R], [Math.sin(b) * R, 0.056, Math.cos(b) * R], 0.003, '#2f6a4a', FLAT));
    }
    // the fretwork bracket under the eaves
    add(box(0.024, 0.01, 0.002, '#2f6a4a', Math.sin(a) * (R - 0.012), 0.118, Math.cos(a) * (R - 0.012), { r: [0, a + RIGHT, 0], noCast: true }));
  }
  // the roof: striped in red and white, a spike and a vane
  for (let i = 0; i < 8; i++) {
    const p = P(G.cyl(0.004, R + 0.03, 0.05, 1, TAU / 8), i % 2 ? K.white : '#d63a2e', 0, 0.151, 0, { r: [0, (i / 8) * TAU, 0] });
    add(p);
  }
  add(P(G.cyl(R + 0.03, R + 0.03, 0.006, 8), '#2f6a4a', 0, 0.124, 0));
  add(cyl(0.0025, 0.0025, 0.05, 4, '#2f6a4a', 0, 0.172, 0, FLAT), box(0.026, 0.008, 0.002, gilt(), 0.006, 0.215, 0, FLAT));
  // the band: four players in red coats round the conductor
  const tuba = (x, z, a) => [
    P(G.tor(0.009, 0.003, 4, 10), gilt(), x, 0.07, z, { r: [0, a, 0], noCast: true }),
    P(G.cone(0.009, 0.014, 8), gilt(), x, 0.086, z, { r: [0, 0, 0], noCast: true }),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    const x = Math.sin(a) * 0.055;
    const z = Math.cos(a) * 0.055;
    for (const m of personParts('#c8243a', { head: SKIN[(i + seed) % 3], hat: K.navy, x, y: 0.036, z })) {
      m.position.y = 0.036 + (m.position.y - 0.036) * 0.6;
      m.scale.multiplyScalar(0.6);
      m.position.x = x;
      m.position.z = z;
      add(m);
    }
    if (i % 2 === 0) add(...tuba(x * 0.7, z * 0.7, a));
    else add(box(0.016, 0.003, 0.004, gilt(), x * 0.75, 0.08, z * 0.75, { r: [0, a, 0.3], noCast: true }));
  }
  const conductor = fuse('gxConductor', () => personParts(K.navy, { head: SKIN[0] }));
  conductor.scale.setScalar(0.62);
  conductor.position.set(0, 0.036, 0);
  conductor.userData.live = false;
  add(conductor);
  const arm = live(group(0.012, 0.036 + 0.075, 0));
  arm.add(rod([0, 0, 0], [0.004, 0.022, 0.006], 0.0018, K.navy, 3, FLAT), rod([0.004, 0.022, 0.006], [0.006, 0.036, 0.008], 0.0007, K.white, 3, FLAT));
  add(arm);
  g.userData.tick = (env, ph = 0) => {
    arm.rotation.z = Math.sin(env.t * 6 + ph) * 0.35 - 0.2;
    arm.rotation.x = Math.sin(env.t * 3 + ph) * 0.2;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: the little scene

/** Someone standing with a foot either side of the line, legs apart along X, phone held up. */
function straddlerParts(coat, legs, head) {
  return [
    rod([-0.022, 0, 0], [-0.004, 0.06, 0], 0.007, legs, 5),
    rod([0.022, 0, 0], [0.004, 0.06, 0], 0.007, legs, 5),
    P(G.cyl(0.018, 0.024, 0.05, 7), coat, 0, 0.083, 0),
    P(G.sph(0.022, 7, 5), head, 0, 0.125, 0),
    rod([0.016, 0.098, 0], [0.012, 0.118, 0.026], 0.005, coat, 4),
    rod([-0.016, 0.098, 0], [-0.012, 0.118, 0.026], 0.005, coat, 4),
    box(0.02, 0.026, 0.004, K.night, 0, 0.128, 0.032, FLAT),
  ];
}

/** Where the tourists stand (face coordinates, y on the ground under them) and what they wear. */
const F_TOURISTS = [
  [-1.18, -0.3, 0.15, '#e4483c'], [-1.24, -0.16, 0.15, '#3a6fd4'], [-0.86, -0.32, 0.15, '#ffcb47'],
  [-0.82, -0.18, 0.15, '#2fb8a8'], [-1.12, -0.1, 0.15, '#ff8fb0'], [-0.9, -0.1, 0.15, '#7a5cc9'],
  [-0.62, -0.34, 0.15, '#f08a3c'], [-1.3, -0.08, 0.15, '#2fb85a'],
  [-0.3, 0.46, 0, '#1f3f7a'], [0.36, 0.34, 0, '#e4483c'], [1.02, 0.12, 0, '#ffcb47'], [-1.62, 0.66, 0, '#3a6fd4'],
];

/**
 * Greenwich Park's little scene, at the double face's centre. One o'clock: the red ball on the
 * Observatory climbs its mast and drops (gxObservatory does that), and at the drop everybody on
 * the hill and in the park lifts a wrist and checks the watch at once; the pigeons go up off the
 * courtyard. Then the great dome opens (gxGreatDome) and a comet goes over the park with its tail
 * streaming; everyone points; it is gone, the dome closes.
 */
export function gxObservatoryScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  // the two on the line, one each side of the courtyard
  for (const [x, z, coat, turn] of [[-1, -0.24, '#e4483c', 0.3], [-1, -0.14, '#2fb8a8', Math.PI - 0.2]]) {
    const f = group(x, 0.15, z, ...straddlerParts(coat, K.navy, SKIN[turn > 1 ? 2 : 0]));
    f.rotation.y = turn;
    f.scale.setScalar(0.52);
    add(f);
  }
  // everybody else, an arm each that can rise to the wrist or point at the sky
  const arms = F_TOURISTS.map(([x, z, y, coat], i) => {
    const body = group(x, y, z, ...personParts(coat, { head: SKIN[i % 3], hat: i % 4 === 1 ? K.white : null }));
    body.scale.setScalar(0.5);
    body.rotation.y = dice(i * 2.3) * TAU;
    add(body);
    const arm = live(group(x, y + 0.049, z));
    arm.rotation.order = 'YXZ';
    arm.rotation.y = body.rotation.y;
    arm.add(rod([0.012, 0, 0], [0.012, -0.029, 0.004], 0.0036, coat, 4));
    arm.add(ball(0.0035, gilt(), 0.012, -0.029, 0.006, FLAT, 4, 3));
    add(arm);
    return arm;
  });
  // the pigeons off the courtyard
  const birds = flight({ key: 'gxPigeons', n: 6, spread: 0.07, size: 0.9 });
  birds.visible = false;
  add(birds);
  // the comet: a bright head and two tails
  const comet = ghost(live(group()));
  comet.add(ball(0.03, glow('#ffffff', '#dff6ff', 1.0), 0, 0, 0, FLAT, 8, 6));
  comet.add(P(G.cone(0.028, 0.5, 8), glow('#cdeeff', '#9fdcff', 0.8), 0, 0, -0.27, { r: [-RIGHT, 0, 0], noCast: true }));
  comet.add(P(G.cone(0.016, 0.34, 6), glow('#fff3c8', '#ffd27a', 0.8), 0.02, 0.02, -0.19, { r: [-RIGHT, 0.2, 0], noCast: true }));
  comet.visible = false;
  add(comet);
  span(g, [[-2, 1.2, -1], [2, 1.2, 1]]);

  const from = [-1.9, 0.95, -0.85];
  const to = [1.9, 0.75, 0.1];
  const head = Math.atan2(to[0] - from[0], to[2] - from[2]);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    // the watches: up at the drop, a long look, down; then a point at the comet
    const check = s < 0 ? 0 : hump(clamp01((s - 3.62) / 2.2), 0, 1) > 0 ? smooth((s - 3.62) / 0.35) * (1 - smooth((s - 5.2) / 0.5)) : 0;
    const point = s < 0 ? 0 : smooth((s - 6.1) / 0.5) * (1 - smooth((s - 8.8) / 0.6));
    arms.forEach((arm, i) => {
      const lag = dice(i * 5.7) * 0.12;
      const c = s < 0 ? 0 : smooth((s - 3.62 - lag) / 0.35) * (1 - smooth((s - 5.2 - lag) / 0.5));
      arm.rotation.x = -c * 1.45 - point * 2.6;
      arm.rotation.z = c * 0.9;
    });
    void check;
    // pigeons up off the courtyard at the drop, round, and away over the park
    const b = (s - 3.65) / 4.5;
    birds.visible = b > 0 && b < 1;
    if (birds.visible) {
      const a = b * TAU * 0.8;
      birds.position.set(-1.0 + Math.sin(a) * 0.35 + b * 0.8, 0.22 + Math.sin(b * Math.PI) * 0.35 + b * 0.2, -0.22 + (1 - Math.cos(a)) * 0.2);
      birds.rotation.y = a + RIGHT;
      birds.userData.flap(env.t);
    }
    // the comet
    const k = (s - 5.8) / 3.2;
    comet.visible = k > 0 && k < 1;
    if (comet.visible) {
      comet.position.set(lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k));
      comet.rotation.y = head;
      const glowK = Math.sin(k * Math.PI);
      comet.scale.setScalar(0.4 + glowK * 0.8);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ D: Longitude, the navigator's table

/**
 * Where things lie on the table (face coordinates of the double face, keep in step with gx.py).
 * The chart lies on the west half, its middle on the meridian; the bottle on the east half with
 * its neck toward the chart. D_COURSE is the pricked course, a loop round the island: the
 * dividers prick its first steps, the ship sails all of it, from the bottle's side and back.
 */
const D_CHART = { x: -1.0, z: 0.0, w: 1.8, d: 1.5, y: 0.0085, top: 0.014 };
const D_BOTTLE = { x: 0.36, z: 0.55, yc: 0.118, y: 0.008 };
const D_COURSE = [[-0.25, 0.45], [-0.55, 0.42], [-0.85, 0.3], [-1.1, 0.08], [-1.22, -0.2], [-1.08, -0.4], [-0.78, -0.42], [-0.55, -0.25], [-0.45, 0.05], [-0.32, 0.3], [-0.25, 0.45]];
const D_DIVIDERS = { L: 0.17, H: 0.27, steps: 6 };
/** Where the dividers hop to when they have done, out of the ship's way: on the coast. */
const D_REST = [-1.5, 0.36];

const INK = '#4a3a52';

/** Points `L` apart (straight-line) along a polyline of [x, z], from its start. */
function stepsAlong(path, L, n) {
  const out = [path[0]];
  let seg = 0;
  let at = path[0];
  for (let k = 0; k < n; k++) {
    let found = null;
    for (let i = seg; i < path.length - 1 && !found; i++) {
      const [ax, az] = path[i];
      const [bx, bz] = path[i + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const fx = ax - at[0];
      const fz = az - at[1];
      const A = dx * dx + dz * dz;
      const B = 2 * (fx * dx + fz * dz);
      const C = fx * fx + fz * fz - L * L;
      const disc = B * B - 4 * A * C;
      if (disc < 0) continue;
      const t = (-B + Math.sqrt(disc)) / (2 * A);
      if (t >= 0 && t <= 1) {
        found = [ax + dx * t, az + dz * t];
        seg = i;
      }
    }
    if (!found) break;
    out.push(found);
    at = found;
  }
  return out;
}
const D_PRICKS = stepsAlong(D_COURSE, D_DIVIDERS.L, D_DIVIDERS.steps);

/** A flat shape of [x, z] points lying from height y, `h` thick. */
const flat = (pts, y, h) => polySlab(pts.map(([x, z]) => [mm(x), mm(z)]), y, h);

/**
 * A prism along X from x0, `len` long, whose cross-section is the [y, z] points: the putty sea
 * in the bottle. Built from polySlab turned on its side.
 */
function prismX(section, x0, len, color, x = 0, y = 0, z = 0) {
  return P(polySlab(section.map(([yy, zz]) => [-yy, zz]), x0, len), color, x, y, z, { r: [0, 0, -RIGHT] });
}

/**
 * The sea chart, spread over the west half of the table: cream paper rolled up at both ends, a
 * tinted sea, a coast with hills and woods down its west side, an island in the middle of the
 * course and two islets, the latitude and longitude grid in faint ink with the meridian of
 * Greenwich laid in brass, the course dashed in red ink, a compass rose with its rhumb lines, a
 * cartouche on the land, a parallel rule lying across the south, and a sea serpent in the far
 * corner where nobody has sailed.
 */
export function gxChart() {
  const g = group();
  const add = (...m) => g.add(...m);
  const { w, d } = D_CHART;
  const y = 0.004;
  const at = ([fx, fz]) => [fx - D_CHART.x, fz - D_CHART.z];
  add(blk(w, y, d, K.paper, 0, 0, 0));
  // the rolls at either end, each with its shadowy inner turn and a ribbon tie
  for (const s of [-1, 1]) {
    add(P(G.cyl(0.034, 0.034, d, 14), K.paper, s * (w / 2 + 0.02), 0.034, 0, { r: [RIGHT, 0, 0] }));
    add(P(G.cyl(0.02, 0.02, d + 0.004, 10), K.paperShade, s * (w / 2 + 0.02), 0.036, 0, { r: [RIGHT, 0, 0], noCast: true }));
    add(P(G.tor(0.036, 0.005, 4, 14), '#c8243a', s * (w / 2 + 0.02), 0.034, s * 0.5, { noCast: true }));
  }
  // the sea, and over it the land
  const sea = [[-0.8, -0.74], [0.88, -0.74], [0.88, 0.74], [-0.35, 0.74], [-0.6, 0.5], [-0.78, 0.1]];
  add(P(flat(sea, y, 0.0015), K.sea, 0, 0, 0, FLAT));
  const coast = [[-0.88, -0.75], [-0.74, -0.6], [-0.66, -0.32], [-0.74, -0.06], [-0.6, 0.2], [-0.48, 0.44], [-0.3, 0.6], [-0.28, 0.75], [-0.88, 0.75]];
  // the shallows: a paler band all along the shore, then the land on it
  add(P(flat(coast.slice(0, -1).map(([x, z]) => [x + 0.04, z]).concat([[-0.88, 0.75]]), y, 0.002), '#d8efe6', 0, 0, 0, FLAT));
  add(P(flat(coast, y, 0.003), '#efdcb2', 0, 0, 0));
  const isle = [[0.06, -0.04], [0.16, -0.18], [0.3, -0.14], [0.34, 0.0], [0.22, 0.08], [0.08, 0.06]];
  add(P(flat(isle.map(([x, z]) => [x + (x - 0.2) * 0.3, z + (z + 0.05) * 0.3]), y, 0.002), '#d8efe6', 0, 0, 0, FLAT));
  add(P(flat(isle, y, 0.004), '#efdcb2', 0, 0, 0));
  for (const [x, z, r] of [[0.42, 0.63, 0.04], [0.74, -0.6, 0.03], [0.8, -0.52, 0.02]]) add(cyl(r, r, 0.004, 7, '#efdcb2', x, y, z));
  // hills as little cones, woods as dots, a town with a church on the coast
  for (const [x, z, h] of [[-0.82, -0.5, 0.03], [-0.8, 0.3, 0.025], [-0.78, -0.2, 0.035], [-0.7, 0.55, 0.02], [0.2, -0.06, 0.03]]) add(P(G.cone(0.028, h, 5), '#c8a66a', x, y + 0.004 + h / 2, z));
  for (let i = 0; i < 9; i++) add(cyl(0.012, 0.012, 0.005, 6, i % 3 ? '#7fae6a' : '#5f9a58', -0.84 + dice(i * 3) * 0.08, y + 0.004, -0.66 + i * 0.16));
  add(blk(0.02, 0.016, 0.016, '#c96a4a', -0.66, y + 0.004, -0.06), P(G.cone(0.008, 0.03, 4), '#c96a4a', -0.66, y + 0.035, -0.04));
  // the grid in faint ink; the meridian of Greenwich in brass
  for (let i = -2; i <= 2; i++) add(box(w - 0.06, 0.001, 0.003, '#c7b38c', 0, y + 0.0035, i * 0.3, FLAT));
  for (let i = -3; i <= 3; i++) if (i !== 0) add(box(0.003, 0.001, d - 0.06, '#c7b38c', i * 0.26, y + 0.0035, 0, FLAT));
  add(box(0.022, 0.003, d - 0.02, gilt(), 0, y + 0.003, 0, FLAT));
  // the border, graduated in black and white like any chart's, and its inner rule
  const edge = 0.028;
  for (const [len, across, ox, oz, alongX] of [[w, d, 0, -d / 2 + edge / 2, true], [w, d, 0, d / 2 - edge / 2, true], [d, w, -w / 2 + edge / 2, 0, false], [d, w, w / 2 - edge / 2, 0, false]]) {
    const n = Math.round(len / 0.06);
    for (let i = 0; i < n; i++) {
      const c = ((i + 0.5) / n - 0.5) * len;
      const piece = len / n;
      const col = i % 2 ? INK : '#fbf3de';
      add(alongX ? box(piece, 0.0012, edge * 0.45, col, ox + c, y + 0.0042, oz, FLAT) : box(edge * 0.45, 0.0012, piece, col, ox, y + 0.0042, oz + c, FLAT));
    }
    void across;
  }
  for (const s of [-1, 1]) {
    add(box(w - 0.04, 0.001, 0.003, INK, 0, y + 0.0042, s * (d / 2 - 0.046), FLAT));
    add(box(0.003, 0.001, d - 0.09, INK, s * (w / 2 - 0.046), y + 0.0042, 0, FLAT));
  }
  // deep water to the east, a shade darker, and soundings in little groups of dots
  add(P(flat([[0.48, -0.7], [0.84, -0.7], [0.84, 0.7], [0.62, 0.7], [0.66, 0.3], [0.56, -0.1], [0.62, -0.4]], y + 0.0016, 0.0008), '#9fd0c6', 0, 0, 0, FLAT));
  for (let i = 0; i < 26; i++) {
    const x = -0.5 + dice(i * 7.3) * 1.3;
    const z = -0.6 + dice(i * 3.1) * 1.2;
    if (x < -0.45 && z > 0.2) continue;
    const n = 1 + (i % 3);
    for (let j = 0; j < n; j++) add(box(0.005, 0.001, 0.005, '#6f8a8a', x + j * 0.009, y + 0.004, z, FLAT));
  }
  // a scale of leagues in the south-east corner: a bar of black and white with end ticks
  for (let i = 0; i < 6; i++) add(box(0.04, 0.0012, 0.012, i % 2 ? INK : '#fbf3de', 0.5 + i * 0.04, y + 0.0042, 0.63, FLAT));
  add(box(0.244, 0.001, 0.002, INK, 0.6, y + 0.0045, 0.622, FLAT), box(0.244, 0.001, 0.002, INK, 0.6, y + 0.0045, 0.638, FLAT));
  // a little ship drawn in ink far out to the east, sailing off the chart
  add(P(flat([[0.7, 0.04], [0.76, 0.04], [0.745, 0.06], [0.715, 0.06]], y + 0.004, 0.001), INK, 0, 0, 0, FLAT));
  add(P(flat([[0.728, 0.04], [0.73, -0.02], [0.75, 0.035]], y + 0.004, 0.001), '#8a7a6a', 0, 0, 0, FLAT));
  // the course dashed in red ink
  const course = D_COURSE.map(at);
  for (let i = 0; i < course.length - 1; i++) {
    const [ax, az] = course[i];
    const [bx, bz] = course[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.round(len / 0.045);
    for (let j = 0; j < n; j++) {
      const k = (j + 0.5) / n;
      add(box(0.004, 0.001, 0.022, '#c8243a', lerp(ax, bx, k), y + 0.0045, lerp(az, bz, k), { r: [0, Math.atan2(bx - ax, bz - az), 0], noCast: true }));
    }
  }
  // the compass rose: sixteen points, two rings, the north arrow; rhumb lines out across the sea
  const rx = 0.52;
  const rz = -0.48;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const len = i % 4 === 0 ? 0.13 : i % 2 === 0 ? 0.09 : 0.06;
    const half = i % 4 === 0 ? 0.13 : 0.1;
    const pts = [[0, 0], [Math.sin(a - half) * 0.02, Math.cos(a - half) * 0.02], [Math.sin(a) * len, Math.cos(a) * len], [Math.sin(a + half) * 0.02, Math.cos(a + half) * 0.02]];
    add(P(flat(pts.map(([x, z]) => [rx + x, rz + z]), y + 0.0016 + (i % 4 === 0 ? 0.001 : i % 2 === 0 ? 0.0005 : 0), 0.001), i === 8 ? '#c8243a' : i % 4 === 0 ? INK : i % 2 ? '#b9a27a' : '#8a7a6a', 0, 0, 0, FLAT));
    if (i % 2 === 0) {
      // a rhumb line out from the rose, stopping short of the chart's border
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      const room = Math.min(dx > 1e-3 ? (w / 2 - 0.07 - rx) / dx : dx < -1e-3 ? (-w / 2 + 0.07 - rx) / dx : 9, dz > 1e-3 ? (d / 2 - 0.07 - rz) / dz : dz < -1e-3 ? (-d / 2 + 0.07 - rz) / dz : 9);
      const far = Math.min(0.62, room);
      if (far > 0.16) add(box(0.002, 0.0008, far - 0.12, '#c9b58e', rx + dx * (far + 0.12) / 2, y + 0.0018, rz + dz * (far + 0.12) / 2, { r: [0, a, 0], noCast: true }));
    }
  }
  add(P(G.tor(0.1, 0.002, 3, 28), INK, rx, y + 0.0022, rz, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(0.085, 0.0012, 3, 28), INK, rx, y + 0.0022, rz, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.cone(0.008, 0.026, 4), '#c8243a', rx, y + 0.013, rz - 0.15));
  add(ball(0.012, gilt(), rx, y + 0.004, rz, FLAT, 6, 4));
  // the cartouche on the land: a scroll with its ends rolled, a ribbon and a crest with no words
  const cx = -0.62;
  const cz = 0.62;
  add(blk(0.3, 0.003, 0.13, '#f8ecd0', cx, y, cz), blk(0.26, 0.001, 0.1, '#efe0bf', cx, y + 0.003, cz, FLAT));
  for (const s of [-1, 1]) add(P(G.cyl(0.012, 0.012, 0.13, 8), '#f8ecd0', cx + s * 0.155, y + 0.012, cz, { r: [RIGHT, 0, 0] }));
  add(box(0.18, 0.0008, 0.008, '#c8243a', cx, y + 0.0045, cz + 0.03, FLAT), box(0.12, 0.0008, 0.004, INK, cx, y + 0.0045, cz - 0.01, FLAT), box(0.1, 0.0008, 0.004, INK, cx, y + 0.0045, cz - 0.03, FLAT));
  add(cyl(0.02, 0.02, 0.003, 10, '#3a6fd4', cx + 0.1, y + 0.003, cz - 0.02), cyl(0.012, 0.012, 0.0035, 8, gilt(), cx + 0.1, y + 0.003, cz - 0.02));
  // the sea serpent of the far corner: three humps, a curl of tail, a head with a red tongue
  const sx = -0.42;
  const sz = -0.62;
  for (let i = 0; i < 3; i++) add(P(G.tor(0.024 - i * 0.003, 0.008, 5, 10, Math.PI), i % 2 ? '#3f9a6a' : '#2f8a5a', sx + i * 0.065, y, sz + i * 0.01, { r: [0, 0.15, 0] }));
  add(P(G.tor(0.016, 0.005, 4, 8, Math.PI * 1.3), '#2f8a5a', sx - 0.07, y + 0.004, sz - 0.01, { r: [RIGHT, 0, 1] }));
  add(P(G.sph(1, 7, 5), '#3f9a6a', sx + 0.2, y + 0.022, sz + 0.02, { s: [0.024, 0.017, 0.015] }));
  for (const s of [-1, 1]) add(ball(0.004, K.white, sx + 0.21, y + 0.032, sz + 0.02 + s * 0.008, FLAT, 4, 3));
  add(P(G.cone(0.004, 0.022, 4), '#e4483c', sx + 0.232, y + 0.016, sz + 0.02, { r: [0, 0, -1.3], noCast: true }));
  // drawn waves, here and there
  for (const [x, z] of [[0.3, -0.36], [0.66, 0.22], [0.36, 0.56], [-0.3, -0.38], [0.76, -0.16], [-0.16, 0.6]]) {
    for (const o of [0, 0.03]) add(P(G.tor(0.014, 0.0018, 3, 6, Math.PI), '#7fb8b0', x + o, y + 0.002, z, { r: [-RIGHT, 0, 0], noCast: true }));
  }
  // the parallel rule lying on the chart: two ebony rules on brass links
  const pr = group(0.05, y, -0.64);
  pr.add(blk(0.5, 0.012, 0.04, '#2a2026', 0, 0, -0.03), blk(0.5, 0.012, 0.04, '#2a2026', 0.02, 0, 0.035));
  for (const s of [-1, 1]) {
    pr.add(box(0.012, 0.003, 0.08, K.brass, s * 0.16 + 0.01, 0.0135, 0.002, { r: [0, 0.25, 0] }));
    pr.add(cyl(0.008, 0.008, 0.004, 8, K.brassDark, s * 0.16 + 0.002, 0.012, -0.03), cyl(0.008, 0.008, 0.004, 8, K.brassDark, s * 0.16 + 0.022, 0.012, 0.035));
    pr.add(box(0.05, 0.004, 0.01, K.brass, s * 0.2, 0.014, -0.03), box(0.05, 0.004, 0.01, K.brass, s * 0.2 + 0.02, 0.014, 0.035));
  }
  pr.rotation.y = -0.08;
  add(pr);
  return g;
}

/** The seconds hand's turn at time t: it jumps on each second and shivers as it lands. */
function tickAngle(t) {
  const whole = Math.floor(t);
  const f = t - whole;
  const kick = f < 0.2 ? Math.sin((f / 0.2) * Math.PI * 2) * 0.05 * (1 - f / 0.2) : 0;
  return -((whole % 60) + Math.min(1, f / 0.06) + kick) * (TAU / 60);
}

/**
 * The marine chronometer in its box, the hero of the table: a mahogany case on a plinth with brass
 * corners, handles and a blank plate; the lid thrown back, lined in blue; inside, slung in brass
 * gimbal rings so that it lies level whatever the ship does, the brass bowl with its white dial:
 * hour marks, minute dots, gilded hands at ten to two, the small seconds dial whose hand ticks
 * round once a minute, the power reserve. The winding key lies by the box on a blue ribbon.
 */
export function gxChronometer() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.5;
  const D = 0.5;
  const H = 0.16;
  const mahog = '#8a3f2b';
  const mahogLight = '#a5523a';
  const mahogDark = '#6a2e20';
  // the case: a base plinth, the box, the raised rim of the upper tier
  add(blk(W + 0.03, 0.02, D + 0.03, mahogDark, 0, 0, 0));
  add(blk(W, H, D, mahog, 0, 0.02, 0));
  add(blk(W + 0.012, 0.014, D + 0.012, mahogLight, 0, H + 0.006, 0));
  // brass at the corners and along the top edges
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    add(blk(0.026, H + 0.016, 0.026, K.brass, sx * (W / 2 - 0.008), 0.02, sz * (D / 2 - 0.008)));
    add(blk(0.06, 0.004, 0.012, K.brass, sx * (W / 2 - 0.035), H + 0.02, sz * (D / 2 + 0.002)), blk(0.012, 0.004, 0.06, K.brass, sx * (W / 2 + 0.002), H + 0.02, sz * (D / 2 - 0.035)));
  }
  // the handles, a ring on a plate each side; the blank plate and the keyhole on the front
  for (const s of [-1, 1]) {
    add(box(0.006, 0.05, 0.09, K.brassDark, s * (W / 2 + 0.003), 0.11, 0));
    add(P(G.tor(0.03, 0.005, 5, 10, Math.PI), K.brass, s * (W / 2 + 0.012), 0.1, 0, { r: [0, RIGHT, Math.PI], noCast: true }));
  }
  add(box(0.13, 0.055, 0.004, K.brass, 0, 0.09, D / 2 + 0.002), box(0.11, 0.038, 0.003, '#f0c868', 0, 0.09, D / 2 + 0.004, FLAT));
  add(box(0.03, 0.036, 0.005, K.brassDark, 0, H - 0.01, D / 2 + 0.003), box(0.006, 0.014, 0.003, '#2a2026', 0, H - 0.012, D / 2 + 0.006, FLAT));
  // a stringing of pale inlay round the front and sides
  for (const yy of [0.04, H - 0.03]) {
    add(box(W - 0.07, 0.004, 0.002, '#e8c79a', 0, yy, D / 2 + 0.001, FLAT));
    for (const s of [-1, 1]) add(box(0.002, 0.004, D - 0.07, '#e8c79a', s * (W / 2 + 0.001), yy, 0, FLAT));
  }
  // the well inside, lined in velvet below the rim
  add(blk(W - 0.05, 0.004, D - 0.05, '#2f2430', 0, H + 0.016, 0, FLAT));
  // the lid, thrown back on its hinges, lined in blue silk, a brass roundel let into it
  const lid = group(0, H + 0.02, -D / 2 - 0.006);
  lid.rotation.x = -1.95;
  lid.add(blk(W + 0.012, 0.03, D + 0.012, mahog, 0, 0, D / 2 + 0.006));
  lid.add(blk(W + 0.014, 0.008, D + 0.014, mahogLight, 0, 0.026, D / 2 + 0.006));
  lid.add(box(W - 0.04, 0.003, D - 0.04, '#5a7a9a', 0, -0.001, D / 2 + 0.006, FLAT));
  lid.add(P(G.cyl(0.08, 0.08, 0.003, 16), K.brass, 0, -0.003, D / 2 + 0.006, FLAT), P(G.tor(0.08, 0.004, 4, 20), '#f0c868', 0, -0.004, D / 2 + 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  // engraved on the roundel: a ring, a star of eight rays, a ship's wheel in the middle
  lid.add(P(G.tor(0.06, 0.0015, 3, 20), K.brassDark, 0, -0.005, D / 2 + 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    lid.add(box(0.003, 0.001, 0.05, K.brassDark, Math.sin(a) * 0.032, -0.0052, D / 2 + 0.006 + Math.cos(a) * 0.032, { r: [0, a, 0], noCast: true }));
  }
  lid.add(P(G.tor(0.016, 0.003, 3, 12), K.brassDark, 0, -0.0055, D / 2 + 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  // the silk's quilted lines, and a brass catch at the lid's front edge
  for (const s of [-1, 1]) lid.add(box(0.002, 0.001, D - 0.06, '#7a9aba', s * 0.13, -0.003, D / 2 + 0.006, FLAT), box(W - 0.06, 0.001, 0.002, '#7a9aba', 0, -0.003, D / 2 + 0.006 + s * 0.15, FLAT));
  lid.add(box(0.03, 0.03, 0.006, K.brass, 0, 0.012, D + 0.012));
  add(lid);
  for (const s of [-1, 1]) add(P(G.cyl(0.008, 0.008, 0.06, 8), K.brass, s * 0.15, H + 0.02, -D / 2 - 0.004, { r: [0, 0, RIGHT] }));
  // the gimbals: an outer ring on two pivots in posts, an inner ring on two more at right angles
  const top = H + 0.06;
  const outer = 0.2;
  add(P(G.tor(outer, 0.008, 5, 36), K.brass, 0, top, 0, { r: [RIGHT, 0, 0] }));
  add(P(G.tor(outer - 0.024, 0.006, 5, 36), '#f0c868', 0, top - 0.004, 0, { r: [RIGHT, 0, 0] }));
  for (const s of [-1, 1]) {
    add(blk(0.026, top - H - 0.016, 0.03, K.brassDark, s * (outer + 0.014), H + 0.016, 0));
    add(ball(0.014, K.brass, s * (outer + 0.014), top, 0, FLAT, 8, 5));
    add(P(G.cyl(0.007, 0.007, 0.03, 8), K.brass, 0, top - 0.004, s * (outer - 0.012), { r: [RIGHT, 0, 0], noCast: true }));
  }
  // the bowl: rounded brass under, a bezel, the white dial
  const R = 0.155;
  add(P(turned([[0, -0.06], [R * 0.6, -0.058], [R * 0.9, -0.035], [R, -0.004], [R, 0.012], [0, 0.012]], 24), K.brass, 0, top, 0));
  add(P(G.tor(R, 0.008, 5, 36), '#f0c868', 0, top + 0.014, 0, { r: [RIGHT, 0, 0] }));
  add(P(G.cyl(R - 0.004, R - 0.004, 0.004, 36), K.white, 0, top + 0.012, 0, FLAT));
  // the dial: a chapter ring, hour marks (heavier at the quarters), minute dots, no figures
  const dy = top + 0.0145;
  add(P(G.tor(R - 0.028, 0.0015, 3, 36), INK, 0, dy, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(R - 0.012, 0.0012, 3, 36), INK, 0, dy, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const big = i % 3 === 0;
    add(box(big ? 0.01 : 0.005, 0.002, big ? 0.03 : 0.02, INK, Math.sin(a) * (R - 0.045), dy, Math.cos(a) * (R - 0.045), { r: [0, a, 0], noCast: true }));
  }
  for (let i = 0; i < 60; i++) {
    if (i % 5 === 0) continue;
    const a = (i / 60) * TAU;
    add(box(0.002, 0.0015, 0.008, INK, Math.sin(a) * (R - 0.02), dy, Math.cos(a) * (R - 0.02), { r: [0, a, 0], noCast: true }));
  }
  // the hands at ten to two, gilded, with a boss
  for (const [a, len, wd, yy] of [[-1.05, 0.075, 0.009, 0.002], [1.05, 0.11, 0.006, 0.004]]) {
    add(box(wd, 0.002, len, gilt(), -Math.sin(a) * len * 0.42, dy + yy, -Math.cos(a) * len * 0.42, { r: [0, a, 0], noCast: true }));
    add(P(G.cone(wd * 0.9, 0.016, 4), gilt(), -Math.sin(a) * len * 0.92, dy + yy, -Math.cos(a) * len * 0.92, { r: [-RIGHT, a, 0], noCast: true }));
  }
  add(cyl(0.009, 0.009, 0.007, 10, gilt(), 0, dy, 0, FLAT));
  // the seconds dial with its ticking hand, the power reserve up top
  const sz0 = 0.07;
  add(P(G.tor(0.03, 0.0012, 3, 20), INK, 0, dy, sz0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    add(box(0.0018, 0.0015, 0.007, INK, Math.sin(a) * 0.024, dy, sz0 + Math.cos(a) * 0.024, { r: [0, a, 0], noCast: true }));
  }
  const hand = live(group(0, dy + 0.003, sz0));
  hand.add(box(0.003, 0.0016, 0.032, '#2f3a8a', 0, 0, -0.012, FLAT), cyl(0.0045, 0.0045, 0.003, 8, '#2f3a8a', 0, -0.0015, 0, FLAT));
  add(hand);
  add(P(G.tor(0.024, 0.0012, 3, 14, Math.PI), INK, 0, dy, -0.05, { r: [-RIGHT, 0, 0], noCast: true }));
  add(box(0.002, 0.0015, 0.022, '#2f3a8a', 0.007, dy + 0.001, -0.06, { r: [0, 0.4, 0], noCast: true }));
  // the glass over all, catching the light
  add(P(G.cyl(R - 0.002, R - 0.002, 0.004, 36), mat('#e8fbff', { transparent: true, opacity: 0.18, depthWrite: false }), 0, top + 0.024, 0, FLAT));
  add(box(0.012, 0.001, 0.16, '#ffffff', -0.05, top + 0.027, -0.02, { r: [0, 0.7, 0], noCast: true }));
  // the key on its blue ribbon, lying by the box
  const key = group(W / 2 + 0.08, 0, 0.14);
  key.rotation.y = 0.5;
  key.add(box(0.012, 0.01, 0.07, K.brass, 0, 0.005, 0), box(0.018, 0.012, 0.012, K.brassDark, 0, 0.006, -0.038));
  key.add(P(G.tor(0.018, 0.005, 4, 12), K.brass, 0, 0.005, 0.05, { r: [RIGHT, 0, 0] }));
  add(key);
  add(P(bar([[W / 2 + 0.11, 0.003, 0.19], [W / 2 + 0.16, 0.003, 0.24], [W / 2 + 0.12, 0.003, 0.3], [W / 2 + 0.18, 0.003, 0.35]], 0.005, { sides: 3 }), '#2f6fd0', 0, 0, 0, FLAT));
  g.userData.tick = (env) => {
    hand.rotation.y = tickAngle(env.t);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The sextant, lying on its three little legs: a brass frame of a sixth of a circle with round
 * openings in it, the silvered scale along its arc, the index arm swinging from the apex with
 * its mirror, its vernier and magnifier; the horizon mirror half silvered, with a speck of sun
 * caught in it; the coloured shades folded down by the index mirror; the little telescope; the
 * wooden handle under. The arm creeps along the arc as if someone were taking a sight.
 */
export function gxSextant() {
  const g = group();
  const add = (...m) => g.add(...m);
  const F = 0.05;
  const R = 0.34;
  const ax = 0;
  const az = -0.2;
  const spread = 0.56;
  const on = (phi, r, y = F) => [ax + Math.sin(phi) * r, y, az + Math.cos(phi) * r];
  // the legs and the handle under the frame
  for (const p of [on(0, 0.03), on(-0.45, R - 0.02), on(0.45, R - 0.02)]) add(cyl(0.008, 0.006, F - 0.006, 6, K.brassDark, p[0], 0, p[2]));
  add(rod([-0.06, 0.022, 0.0], [0.07, 0.022, 0.05], 0.014, '#6a3a22', 8));
  for (const p of [[-0.06, 0, 0.0], [0.07, 0, 0.05]]) add(blk(0.016, F - 0.006, 0.016, K.brass, p[0], 0.0, p[2]));
  // the frame: two side bars, the arc limb, the round openings and their spokes
  for (const s of [-1, 1]) add(beam(on(0, 0.0), on(s * spread, R), 0.016, K.brass));
  add(P(G.tor(R, 0.012, 4, 28, spread * 2), K.brass, ax, F, az, { r: [RIGHT, 0, RIGHT - spread], s: [1, 1, 0.7] }));
  add(P(G.tor(R - 0.024, 0.009, 4, 28, spread * 2), '#e8eef2', ax, F + 0.004, az, { r: [RIGHT, 0, RIGHT - spread], s: [1, 1, 0.4] }));
  for (let i = 0; i <= 24; i++) {
    const phi = -spread + (i / 24) * spread * 2;
    const p = on(phi, R - 0.024, F + 0.008);
    add(box(0.0016, 0.002, i % 4 === 0 ? 0.016 : 0.009, INK, p[0], p[1], p[2], { r: [0, phi, 0], noCast: true }));
  }
  for (const [r, rr] of [[0.15, 0.05], [0.25, 0.035]]) {
    const c = on(0, r);
    add(P(G.tor(rr, 0.007, 4, 18), K.brass, c[0], F, c[2], { r: [RIGHT, 0, 0] }));
    for (const s of [-1, 1]) add(beam([c[0] + s * rr, F, c[2]], on(s * spread, r / Math.cos(spread) * 0.98), 0.01, K.brass));
  }
  add(beam(on(0, 0.03), on(0, 0.1), 0.012, K.brass));
  // the horizon mirror on the left bar, half silver half clear, a speck of sun in it
  const hm = on(-spread, 0.17, F + 0.03);
  const mirror = group(hm[0], hm[1], hm[2]);
  mirror.rotation.y = 0.5;
  mirror.add(box(0.04, 0.044, 0.004, K.brassDark, 0, 0, 0), box(0.017, 0.036, 0.002, '#dfe9f2', -0.009, 0, 0.003, FLAT), box(0.017, 0.036, 0.002, '#9fd8e6', 0.009, 0, 0.003, FLAT));
  mirror.add(ball(0.005, glow('#fff7c0', '#ffd24a', 1.2), -0.009, 0.006, 0.005, FLAT, 6, 4));
  add(mirror, blk(0.02, 0.02, 0.02, K.brass, hm[0], F, hm[2]));
  // the little telescope on its bracket by the right bar, looking at the horizon mirror
  const tA = on(spread * 0.55, 0.26, F + 0.04);
  const tB = on(spread * 0.15, 0.1, F + 0.04);
  add(rod(tA, tB, 0.013, K.brass, 10), rod(tA, [tA[0] + (tA[0] - tB[0]) * 0.15, tA[1], tA[2] + (tA[2] - tB[2]) * 0.15], 0.009, '#2a2026', 8));
  add(blk(0.02, 0.03, 0.02, K.brassDark, (tA[0] + tB[0]) / 2, F, (tA[2] + tB[2]) / 2));
  // the shades: red, green and blue glass on hinges by the index mirror
  ['#e4483c', '#2fb85a', '#3a6fd4'].forEach((c, i) => {
    const sh = group(-0.05, F + 0.012 + i * 0.006, -0.12 + i * 0.012);
    sh.rotation.set(-0.15 * i, 0.3, 0);
    sh.add(box(0.034, 0.003, 0.034, mat(c, { transparent: true, opacity: 0.8 }), 0, 0, 0, FLAT), box(0.038, 0.003, 0.006, K.brass, 0, 0, -0.018, FLAT));
    add(sh);
  });
  // the index arm, its mirror at the apex, the vernier and drum and the magnifier at the arc
  const arm = live(group(ax, F + 0.012, az));
  arm.add(box(0.02, 0.006, R + 0.02, K.brass, 0, 0, (R + 0.02) / 2));
  arm.add(cyl(0.022, 0.022, 0.008, 12, K.brassDark, 0, -0.002, 0));
  arm.add(box(0.05, 0.05, 0.006, K.brassDark, 0, 0.03, -0.006), box(0.042, 0.042, 0.002, '#e8f1f8', 0, 0.03, -0.002, FLAT));
  arm.add(box(0.06, 0.01, 0.03, K.brass, 0, 0.002, R - 0.02), box(0.04, 0.002, 0.012, '#e8eef2', 0, 0.008, R - 0.024, FLAT));
  arm.add(P(G.cyl(0.016, 0.016, 0.014, 12), K.brassDark, 0.04, 0.0, R - 0.03, { r: [0, 0, RIGHT] }));
  arm.add(rod([0, 0.01, R - 0.05], [-0.04, 0.03, R - 0.04], 0.003, K.brass, 4), P(G.tor(0.014, 0.003, 4, 12), K.brass, -0.04, 0.03, R - 0.04, { r: [1.1, 0, 0] }), P(G.cyl(0.012, 0.012, 0.002, 10), pane(), -0.04, 0.03, R - 0.04, { r: [1.1 - RIGHT, 0, 0], noCast: true }));
  add(arm);
  g.userData.tick = (env) => {
    arm.rotation.y = 0.18 + Math.sin(env.t * 0.35) * 0.16 + Math.sin(env.t * 1.3) * 0.015;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A brass spyglass lying on the table: the barrel in red leather with a stitched seam and brass
 * bands, the sunshade and the big lens at one end, three draw tubes and the eyepiece at the
 * other; its cap lies by it on a chain. A mouse sits at the big end and looks into the lens,
 * nose twitching, tail swinging.
 */
export function gxSpyglass() {
  const g = group();
  const add = (...m) => g.add(...m);
  const r0 = 0.044;
  const y = 0.046;
  const tube = (x0, x1, r, c, seg = 14) => P(G.cyl(r, r, mm(x1 - x0), seg), c, (x0 + x1) / 2, y, 0, { r: [0, 0, RIGHT] });
  const band = (x, r, c = K.brass) => P(G.cyl(r, r, 0.014, 14), c, x, y, 0, { r: [0, 0, RIGHT] });
  add(tube(-0.06, 0.3, r0, '#9a3a2e'));
  add(box(0.36, 0.004, 0.004, '#c86a52', 0.12, y + r0, 0, FLAT));
  for (let i = 0; i < 12; i++) add(box(0.008, 0.002, 0.006, '#f0d2a0', -0.04 + i * 0.03, y + r0 + 0.002, 0, FLAT));
  add(band(-0.06, r0 + 0.004), band(0.11, r0 + 0.003, '#f0c868'), band(0.3, r0 + 0.004));
  add(tube(0.3, 0.37, 0.048, K.brass), P(G.tor(0.048, 0.004, 4, 16), '#f0c868', 0.37, y, 0, { r: [0, RIGHT, 0] }));
  add(P(G.cyl(0.04, 0.04, 0.004, 16), glow('#bfe8ff', '#7fd4f0', 0.5), 0.365, y, 0, { r: [0, 0, RIGHT], noCast: true }));
  add(box(0.004, 0.026, 0.006, '#ffffff', 0.368, y + 0.01, -0.01, { r: [0.5, 0, 0], noCast: true }));
  // the draw tubes, each a little narrower, a rim at each end; the eyepiece
  [[-0.17, -0.06, 0.036], [-0.26, -0.17, 0.029], [-0.33, -0.26, 0.023]].forEach(([x0, x1, r], i) => {
    add(tube(x0, x1, r, i % 2 ? '#f0c868' : K.brass, 12), band(x0 + 0.006, r + 0.003, K.brassDark));
  });
  add(tube(-0.37, -0.33, 0.017, '#2a2026', 10), P(G.tor(0.017, 0.003, 4, 12), K.brass, -0.37, y, 0, { r: [0, RIGHT, 0] }));
  // the cap on its chain
  add(P(G.cyl(0.05, 0.05, 0.02, 14), K.brass, 0.46, 0.05, 0.12, { r: [0.2, 0, RIGHT] }));
  add(P(bar([[0.3, y - 0.01, r0], [0.34, 0.004, 0.08], [0.4, 0.004, 0.1], [0.44, 0.02, 0.1]], 0.002, { sides: 3 }), K.brassDark, 0, 0, 0, FLAT));
  // the mouse at the big end
  const mouse = group(0.44, 0, -0.03);
  mouse.rotation.y = -RIGHT - 0.3;
  mouse.add(P(G.sph(1, 8, 6), '#a09aa6', 0, 0.022, 0, { s: [0.022, 0.02, 0.032] }));
  const head = live(group(0, 0.03, 0.03));
  head.add(P(G.sph(1, 8, 6), '#a09aa6', 0, 0, 0.006, { s: [0.015, 0.014, 0.02] }));
  for (const s of [-1, 1]) {
    head.add(P(G.cyl(0.01, 0.01, 0.003, 10), '#c9b8c4', s * 0.012, 0.014, -0.002, { r: [RIGHT, 0, s * 0.3] }), P(G.cyl(0.007, 0.007, 0.0035, 8), '#ff9fb8', s * 0.012, 0.014, -0.0005, { r: [RIGHT, 0, s * 0.3], noCast: true }));
    head.add(ball(0.0028, K.night, s * 0.008, 0.005, 0.018, FLAT, 4, 3));
    head.add(box(0.03, 0.0008, 0.0008, '#e8e2ea', s * 0.012, 0, 0.026, { r: [0, s * 0.2, 0], noCast: true }));
  }
  head.add(ball(0.004, '#ff8fa8', 0, 0, 0.028, FLAT, 5, 4));
  mouse.add(head);
  for (const s of [-1, 1]) mouse.add(ball(0.007, '#c9b8c4', s * 0.012, 0.005, 0.02, FLAT, 5, 4));
  const tail = live(group(0, 0.01, -0.028));
  tail.add(P(bar([[0, 0, 0], [0.01, -0.006, -0.03], [-0.01, -0.008, -0.06], [0.006, -0.008, -0.085]], 0.0022, { sides: 4 }), '#d9a8b8', 0, 0, 0, FLAT));
  mouse.add(tail);
  add(mouse);
  g.userData.tick = (env) => {
    const t = env.t;
    const sniff = Math.max(0, Math.sin(t * 2.3)) ** 6;
    head.position.z = 0.03 + sniff * 0.004 * Math.sin(t * 30);
    head.rotation.x = -0.15 + Math.sin(t * 0.7) * 0.1;
    tail.rotation.y = Math.sin(t * 1.6) * 0.5;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A pocket compass in a round brass box, its lid thrown open with a mirror and a sighting slot in
 * it: a card painted with the rose, a glass, and the needle, red to the north, which never quite
 * settles; every so often it swings away and comes back. A lanyard of red cord lies coiled by it.
 */
export function gxCompass() {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.11;
  add(P(turned([[0, 0], [R * 0.92, 0], [R, 0.008], [R, 0.04], [R - 0.008, 0.044], [0, 0.044]], 24), K.brass, 0, 0, 0));
  add(P(G.tor(R - 0.004, 0.005, 4, 28), '#f0c868', 0, 0.044, 0, { r: [RIGHT, 0, 0] }));
  add(cyl(R - 0.01, R - 0.01, 0.002, 28, K.cream, 0, 0.044, 0, FLAT));
  // the card: the rose in eight points, a ring of marks
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const len = i % 2 ? 0.05 : 0.085;
    const pts = [[0, 0], [Math.sin(a - 0.3) * 0.016, Math.cos(a - 0.3) * 0.016], [Math.sin(a) * len, Math.cos(a) * len], [Math.sin(a + 0.3) * 0.016, Math.cos(a + 0.3) * 0.016]];
    add(P(flat(pts, 0.046, 0.001), i === 4 ? '#c8243a' : i % 2 ? '#8a7a6a' : INK, 0, 0, 0, FLAT));
  }
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU;
    add(box(0.0016, 0.001, i % 4 ? 0.006 : 0.012, INK, Math.sin(a) * (R - 0.02), 0.0465, Math.cos(a) * (R - 0.02), { r: [0, a, 0], noCast: true }));
  }
  // the needle on its pivot
  const needle = live(group(0, 0.052, 0));
  needle.add(P(flat([[-0.008, 0], [0, -0.085], [0.008, 0]], 0, 0.003), '#e4483c', 0, 0, 0, FLAT), P(flat([[0.008, 0], [0, 0.085], [-0.008, 0]], 0, 0.003), '#2f3a8a', 0, 0, 0, FLAT));
  needle.add(cyl(0.007, 0.007, 0.006, 8, K.brass, 0, 0, 0, FLAT));
  add(needle);
  add(cyl(R - 0.008, R - 0.008, 0.003, 28, mat('#e8fbff', { transparent: true, opacity: 0.2, depthWrite: false }), 0, 0.058, 0, FLAT));
  // the lid, open: a mirror inside and a sighting slot, a hinge, the ring for the lanyard
  const lid = group(0, 0.044, -R);
  lid.rotation.x = -1.8;
  lid.add(P(G.cyl(R, R, 0.014, 24), K.brass, 0, 0.007, R, {}), cyl(R - 0.02, R - 0.02, 0.002, 20, '#a9cde4', 0, -0.002, R, FLAT));
  lid.add(P(G.tor(R - 0.02, 0.004, 4, 24), '#f0c868', 0, -0.002, R, { r: [RIGHT, 0, 0], noCast: true }));
  lid.add(box(0.03, 0.003, 0.004, '#2a2026', 0, -0.003, R + 0.055, FLAT), box(0.03, 0.002, 0.012, '#e8f4ff', -0.03, -0.003, R - 0.03, { r: [0, 0.6, 0], noCast: true }));
  add(lid, P(G.cyl(0.008, 0.008, 0.05, 8), K.brassDark, 0, 0.044, -R, { r: [0, 0, RIGHT] }));
  add(P(G.tor(0.014, 0.003, 4, 10), K.brass, R + 0.012, 0.02, 0, { r: [0, RIGHT, 0] }));
  add(P(bar([[R + 0.02, 0.004, 0], [R + 0.08, 0.004, 0.04], [R + 0.06, 0.004, 0.12], [R - 0.02, 0.004, 0.14], [R - 0.03, 0.004, 0.08], [R + 0.04, 0.004, 0.08]], 0.004, { sides: 4 }), '#c8243a', 0, 0, 0, FLAT));
  g.userData.tick = (env) => {
    const t = env.t;
    const swing = hump(t % 9, 6, 8.2);
    needle.rotation.y = Math.sin(t * 0.8) * 0.06 + Math.sin(t * 2.1) * 0.02 + swing * Math.sin((t % 9 - 6) * 6) * 0.6;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The ship's bottle, lying in its wooden cradle with the neck toward the chart: green glass, the
 * cork in the neck sealed with red wax, a paper tag on a string. Inside, a sea of blue putty and
 * a tiny lighthouse with its lamp lit, where the ship (the scene's) lies. When the scene starts
 * the cork pops out and rolls to rest on the table; when the ship is home it flies back in.
 */
export function gxBottle() {
  const g = group();
  const add = (...m) => g.add(...m);
  const yc = D_BOTTLE.yc;
  const glass = mat('#bfe8cf', { transparent: true, opacity: 0.34, depthWrite: false });
  const profile = [[0.0, -0.26], [0.088, -0.26], [0.1, -0.245], [0.1, 0.18], [0.094, 0.215], [0.06, 0.255], [0.042, 0.28], [0.04, 0.345], [0.047, 0.35], [0.047, 0.365], [0.04, 0.37]];
  add(P(turned(profile, 22), glass, 0, yc, 0, { r: [0, 0, RIGHT], noCast: true }));
  // the glint along the top, and the punt at the bottom
  add(box(0.36, 0.002, 0.012, '#ffffff', 0.02, yc + 0.098, -0.018, { r: [0.35, 0, 0], noCast: true }));
  add(P(G.sph(0.05, 10, 4, 0), mat('#a8d8c0', { transparent: true, opacity: 0.3, depthWrite: false }), 0.255, yc, 0, { s: [0.3, 1, 1], noCast: true }));
  // the putty sea inside, with a few white crests, and the lighthouse on its rock
  const rr = 0.093;
  const top = -0.05;
  const phi0 = Math.asin(-top / rr);
  const sec = [];
  for (let i = 0; i <= 10; i++) {
    const p = phi0 + ((Math.PI - 2 * phi0) * i) / 10;
    sec.push([-rr * Math.sin(p), rr * Math.cos(p)]);
  }
  add(prismX(sec, -0.2, 0.42, '#3f8fd0', 0, yc, 0));
  for (const [x, z] of [[-0.12, 0.03], [-0.02, -0.04], [0.1, 0.04], [0.16, -0.03]]) add(P(G.sph(1, 6, 3), K.foam, x, yc + top + 0.002, z, { s: [0.018, 0.004, 0.008], noCast: true }));
  add(P(G.sph(1, 7, 4), '#8a8a7a', 0.19, yc + top, 0.02, { s: [0.028, 0.016, 0.024] }));
  add(cyl(0.008, 0.011, 0.04, 8, K.white, 0.19, yc + top + 0.01, 0.02), cyl(0.0085, 0.0095, 0.008, 8, K.red, 0.19, yc + top + 0.024, 0.02, FLAT));
  add(ball(0.006, lit(), 0.19, yc + top + 0.054, 0.02, FLAT, 6, 4), P(G.cone(0.009, 0.01, 8), K.red, 0.19, yc + top + 0.064, 0.02));
  // the cradle: two wooden saddles on a base board
  add(blk(0.42, 0.012, 0.24, K.woodDark, 0.02, 0, 0));
  for (const x of [-0.12, 0.16]) for (const s of [-1, 1]) add(blk(0.04, 0.05, 0.03, K.wood, x, 0.012, s * 0.098));
  add(box(0.08, 0.003, 0.03, K.brass, 0.02, 0.0135, 0.1, FLAT));
  // the tag on its string round the neck
  add(P(G.tor(0.043, 0.0015, 3, 12), '#e8dcc0', -0.3, yc, 0, { r: [0, RIGHT, 0], noCast: true }));
  add(rod([-0.3, yc - 0.042, 0.004], [-0.29, 0.03, 0.05], 0.0012, '#e8dcc0', 3), box(0.04, 0.026, 0.002, '#f8ecd0', -0.29, 0.016, 0.06, { r: [-1.2, 0.3, 0] }));
  // the cork, sealed with red wax
  const cork = live(group());
  cork.add(P(G.cyl(0.036, 0.033, 0.05, 10), '#c9a06a', 0, 0, 0, { r: [0, 0, RIGHT] }), P(G.cyl(0.038, 0.038, 0.008, 10), '#c8243a', -0.026, 0, 0, { r: [0, 0, RIGHT] }));
  add(cork);
  const home = [-0.37, yc, 0];
  const out = [-0.3, 0.036, 0.17];
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const away = s < 0 ? 0 : smooth((s - 2.9) / 0.4) * (1 - smooth((s - 9.15) / 0.4));
    const flying = s < 0 ? 0 : hump(s, 2.9, 3.3) + hump(s, 9.15, 9.55);
    cork.position.set(lerp(home[0], out[0], away), lerp(home[1], out[1], away) + flying * 0.12, lerp(home[2], out[2], away));
    cork.rotation.set(0, away * 0.9, flying * 2.2);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A candle in a brass chamberstick: a dish with a finger ring, the socket, the candle with wax
 * run down its sides, the flame (it flickers), the snuffer resting in the dish. A moth goes round
 * and round the flame.
 */
export function gxCandle() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(turned([[0, 0], [0.1, 0], [0.11, 0.012], [0.104, 0.016], [0.09, 0.008], [0.03, 0.01], [0, 0.01]], 20), K.brass, 0, 0, 0));
  add(P(G.tor(0.105, 0.004, 4, 24), '#f0c868', 0, 0.014, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(0.026, 0.006, 5, 12), K.brass, 0.125, 0.02, 0, { r: [0, 0, 0] }), box(0.03, 0.004, 0.016, K.brass, 0.105, 0.012, 0));
  add(cyl(0.032, 0.036, 0.05, 12, K.brass, 0, 0.008, 0), P(G.tor(0.034, 0.005, 4, 14), '#f0c868', 0, 0.058, 0, { r: [RIGHT, 0, 0], noCast: true }));
  const H = 0.2;
  add(cyl(0.026, 0.027, H, 12, '#fff3d8', 0, 0.05, 0));
  add(cyl(0.022, 0.022, 0.006, 10, '#ffe6b0', 0, 0.05 + H - 0.003, 0, FLAT));
  // drips down the sides, a puddle of wax on the dish
  for (let i = 0; i < 6; i++) {
    const a = dice(i * 4.1) * TAU;
    const len = 0.03 + dice(i * 2.7) * 0.06;
    add(P(G.sph(1, 5, 4), '#fff3d8', Math.sin(a) * 0.026, 0.05 + H - len / 2, Math.cos(a) * 0.026, { s: [0.007, len / 2, 0.007] }));
  }
  add(P(G.sph(1, 8, 3), '#fff3d8', 0.04, 0.012, 0.03, { s: [0.03, 0.004, 0.022], noCast: true }));
  add(rod([0, 0.05 + H, 0], [0.002, 0.05 + H + 0.016, 0], 0.0018, K.night, 3));
  // the flame, two layers, and its glow
  const flame = live(group(0, 0.05 + H + 0.012, 0));
  flame.add(P(G.sph(1, 8, 6), glow('#ffb43c', '#ff8a1a', 1.2), 0, 0.022, 0, { s: [0.014, 0.03, 0.014], noCast: true }));
  flame.add(P(G.sph(1, 8, 6), glow('#fffbe0', '#fff0a0', 1.5), 0, 0.016, 0, { s: [0.007, 0.016, 0.007], noCast: true }));
  add(flame);
  // the snuffer, lying in the dish
  add(P(G.cone(0.016, 0.034, 8), K.brassDark, -0.06, 0.03, 0.04, { r: [0, 0.6, 1.2] }), rod([-0.045, 0.024, 0.05], [0.0, 0.016, 0.075], 0.003, K.brass, 4));
  // the moth
  const moth = live(group());
  const wings = [-1, 1].map((s) => {
    const w = group();
    w.add(P(flat([[0, 0], [s * 0.016, -0.006], [s * 0.02, 0.008], [s * 0.006, 0.01]], 0, 0.001), '#cbb8a0', 0, 0, 0, FLAT));
    moth.add(w);
    return w;
  });
  moth.add(P(G.sph(1, 5, 4), '#8a7a6a', 0, 0, 0, { s: [0.003, 0.003, 0.009] }));
  add(moth);
  const fy = 0.05 + H + 0.03;
  g.userData.tick = (env) => {
    const t = env.t;
    const f = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 29 + 1) * 0.06;
    flame.scale.set(1 / Math.sqrt(f), f, 1 / Math.sqrt(f));
    flame.rotation.z = Math.sin(t * 3.3) * 0.08;
    const a = t * 2.4;
    const r = 0.07 + Math.sin(t * 0.9) * 0.015;
    moth.position.set(Math.cos(a) * r, fy + Math.sin(t * 3.1) * 0.02, Math.sin(a) * r);
    moth.rotation.y = -a;
    const flap = Math.sin(t * 40) * 0.8;
    wings[0].rotation.z = flap;
    wings[1].rotation.z = -flap;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A rounded square of side `w` with corner radius `r`, as [x, z] points; `bite` takes a bite out of the +x +z corner. */
function biscuitOutline(w, r, bite) {
  const h = w / 2 - r;
  const corner = (sx, sz, a0) => {
    const out = [];
    for (let i = 0; i <= 4; i++) {
      const a = a0 + (i / 4) * RIGHT;
      out.push([sx * h + Math.cos(a) * r, sz * h + Math.sin(a) * r]);
    }
    return out;
  };
  const rest = [...corner(-1, 1, RIGHT), ...corner(-1, -1, Math.PI), ...corner(1, -1, Math.PI * 1.5)];
  if (!bite) return [...corner(1, 1, 0), ...rest];
  const br = w * 0.28;
  const arc = [];
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * 1.5 - (i / 6) * RIGHT;
    const k = i === 0 || i === 6 ? 1 : 1 + (i % 2) * 0.1;
    arc.push([w / 2 + Math.cos(a) * br * k, w / 2 + Math.sin(a) * br * k]);
  }
  return [...arc, ...rest];
}

/**
 * Ship's biscuit: two squares of hard tack, the top one with a bite out of it, pricked in rows,
 * crumbs about. A weevil comes out of one of the holes, walks a round of the biscuit, looks over
 * the edge and goes back in.
 */
export function gxBiscuit() {
  const g = group();
  const add = (...m) => g.add(...m);
  const w = 0.17;
  const under = group(0.02, 0, -0.02);
  under.rotation.y = 0.5;
  under.add(P(polySlab(biscuitOutline(w, 0.02, false), 0, 0.026), '#d8a860', 0, 0, 0));
  under.add(P(polySlab(biscuitOutline(w - 0.012, 0.016, false), 0.026, 0.002), '#e8c07a', 0, 0, 0, FLAT));
  add(under);
  const topY = 0.028;
  const top = group(0, topY, 0);
  top.rotation.set(0.04, -0.1, -0.03);
  top.add(P(polySlab(biscuitOutline(w, 0.02, true), 0, 0.026), '#dcae66', 0, 0, 0));
  top.add(P(polySlab(biscuitOutline(w - 0.014, 0.016, false).map(([x, z]) => [x * 0.94 - 0.004, z * 0.94 - 0.004]), 0.026, 0.002), '#efc884', 0, 0, 0, FLAT));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = -0.054 + i * 0.036;
    const z = -0.054 + j * 0.036;
    if (x > 0.02 && z > 0.02) continue;
    top.add(cyl(0.0045, 0.0045, 0.002, 6, '#9a6a32', x, 0.028, z, FLAT));
  }
  add(top);
  for (let i = 0; i < 7; i++) add(blk(0.008 + dice(i) * 0.006, 0.005, 0.007, '#d8a860', 0.1 + dice(i * 3) * 0.06, 0, 0.06 + dice(i * 5) * 0.06, { r: [0, dice(i * 7) * 3, 0] }));
  // the weevil: a dark beetle with a long snout and six little legs
  const weevil = live(group());
  weevil.add(P(G.sph(1, 6, 4), '#5a3a24', 0, 0.006, 0, { s: [0.006, 0.005, 0.01] }), ball(0.004, '#4a2e1c', 0, 0.006, 0.011, FLAT, 5, 4));
  weevil.add(rod([0, 0.006, 0.014], [0, 0.002, 0.024], 0.0013, '#4a2e1c', 3));
  for (const s of [-1, 1]) for (const k of [-1, 0, 1]) weevil.add(rod([s * 0.004, 0.004, k * 0.005], [s * 0.009, 0, k * 0.007], 0.0008, '#3a2416', 3, FLAT));
  top.add(weevil);
  const hole = [-0.018, -0.018];
  g.userData.tick = (env) => {
    const u = env.t % 10;
    // out of the hole, round a loop, a look over the edge, back down the hole
    let x = hole[0];
    let z = hole[1];
    let y = 0.028;
    let head = 0;
    if (u < 0.8) {
      y = 0.028 - (1 - u / 0.8) * 0.012;
    } else if (u < 7.6) {
      const k = (u - 0.8) / 6.8;
      const a = k * TAU;
      x = hole[0] + Math.sin(a) * 0.04 - Math.sin(a * 2) * 0.012;
      z = hole[1] - 0.04 + Math.cos(a) * 0.04;
      const da = 0.01;
      const nx = hole[0] + Math.sin(a + da) * 0.04 - Math.sin((a + da) * 2) * 0.012;
      const nz = hole[1] - 0.04 + Math.cos(a + da) * 0.04;
      head = Math.atan2(nx - x, nz - z);
      // stops at the edge and peers
      y = 0.028;
    } else if (u < 8.4) {
      y = 0.028 - ((u - 7.6) / 0.8) * 0.012;
    } else {
      y = 0.01;
    }
    weevil.position.set(x, y, z);
    weevil.rotation.y = head;
    weevil.visible = y > 0.017;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The inkwell: a squat pewter pot with its ink, a quill standing in it with a grey and white
 * feather, a drip down the side, and a blot on the table beside it.
 */
export function gxInkwell() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(turned([[0, 0], [0.06, 0], [0.066, 0.008], [0.062, 0.04], [0.05, 0.05], [0.024, 0.054], [0.024, 0.062], [0.028, 0.066], [0, 0.066]], 16), '#9aa2ae', 0, 0, 0));
  add(cyl(0.022, 0.022, 0.004, 12, '#141026', 0, 0.062, 0, FLAT));
  add(P(G.tor(0.062, 0.004, 4, 18), '#b8c0cc', 0, 0.04, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.sph(1, 5, 4), '#141026', 0.04, 0.045, 0.03, { s: [0.004, 0.014, 0.004], r: [0, 0, -0.6], noCast: true }));
  add(P(polySlab([[0.08, 0.02], [0.12, 0.0], [0.15, 0.03], [0.13, 0.07], [0.09, 0.06]], 0, 0.002, true), '#2a2040', 0, 0, 0, FLAT));
  add(cyl(0.006, 0.006, 0.002, 6, '#2a2040', 0.16, 0, 0.08, FLAT));
  // the quill: a shaft from the ink, the vane curving up and back
  const q = group(0, 0.06, 0);
  q.rotation.set(0.5, 0.4, 0.15);
  q.add(rod([0, -0.03, 0], [0, 0.3, 0], 0.003, '#f0ead8', 4));
  q.add(P(flat([[0, 0.04], [0.03, 0.12], [0.036, 0.22], [0.016, 0.31], [0, 0.3]], 0, 0.002), '#f4f0e6', 0, 0, 0, { r: [-RIGHT, 0, 0], noCast: true }));
  q.add(P(flat([[0, 0.06], [-0.018, 0.14], [-0.02, 0.24], [-0.008, 0.3], [0, 0.3]], 0, 0.002), '#b9b8c6', 0, 0, 0, { r: [-RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 4; i++) q.add(box(0.03, 0.002, 0.0015, '#d9d6e0', 0.016, 0.1 + i * 0.05, 0.002, { r: [0, 0, 0.5], noCast: true }));
  add(q);
  return g;
}

// ================================================================ D: the little scene

/** The ship in the bottle: a full-rigged ship a fifth of a tile long, bow toward +z, keel on y = 0. */
function shipParts() {
  const out = [];
  const hull = [[0, 0.1], [0.018, 0.07], [0.025, 0.02], [0.024, -0.06], [0.018, -0.095], [-0.018, -0.095], [-0.024, -0.06], [-0.025, 0.02], [-0.018, 0.07]];
  const sc = (k, dy = 0) => hull.map(([x, z]) => [x * k, z * (k > 1 ? 1.01 : k) + dy]);
  out.push(P(flat(sc(0.8), 0, 0.012), '#2a2026', 0, 0, 0));
  out.push(P(flat(sc(1.06), 0.012, 0.005), K.gold, 0, 0, 0));
  out.push(P(flat(hull, 0.017, 0.009), '#2a2026', 0, 0, 0));
  out.push(P(flat(sc(0.88, -0.004), 0.026, 0.002), K.woodLight, 0, 0, 0, FLAT));
  // the quarterdeck and its stern windows, the bowsprit
  out.push(blk(0.04, 0.012, 0.035, '#3a2a2a', 0, 0.026, -0.074), blk(0.036, 0.004, 0.002, lit(), 0, 0.02, -0.096, FLAT));
  out.push(rod([0, 0.026, 0.09], [0, 0.046, 0.15], 0.0025, K.woodDark, 4));
  // three masts, each with its sails, a little bellied
  [[0.05, 0.1, 0.05], [0, 0.12, 0.058], [-0.05, 0.092, 0.046]].forEach(([z, h, w], i) => {
    out.push(cyl(0.0028, 0.0035, h, 5, K.woodDark, 0, 0.026, z));
    const n = i === 1 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const sw = w * (1 - k * 0.22);
      const sh = (h - 0.02) / (n + 0.4);
      out.push(box(sw, sh, 0.003, '#fffaf0', 0, 0.04 + k * sh * 1.05 + sh / 2, z + 0.004, { r: [-0.12, 0, 0], noCast: true }));
      out.push(box(sw + 0.006, 0.0025, 0.0025, K.woodDark, 0, 0.04 + k * sh * 1.05 + sh, z, FLAT));
    }
  });
  // the jib, a pennant at the main top
  out.push(P(tris([[[0, 0.044, 0.145], [0, 0.11, 0.054], [0, 0.034, 0.06]], [[0, 0.044, 0.145], [0, 0.034, 0.06], [0, 0.11, 0.054]]]), '#fffaf0', 0, 0, 0, FLAT));
  out.push(box(0.002, 0.006, 0.026, K.red, 0, 0.142, -0.012, FLAT));
  return out;
}

/** The dividers, standing on one point at the origin with the other at (0, 0, L): brass legs, steel points, a hinge with a knob. */
function dividerParts() {
  const { L, H } = D_DIVIDERS;
  const out = [];
  const apex = [0, H, L / 2];
  for (const z of [0, L]) {
    const foot = [0, 0, z];
    const knee = [0, H * 0.28, lerp(z, L / 2, 0.28)];
    out.push(rod(knee, apex, 0.0065, K.brass, 6), rod(foot, knee, 0.0035, '#c9d2dc', 5));
  }
  out.push(P(G.cyl(0.018, 0.018, 0.012, 12), K.brassDark, apex[0], apex[1], apex[2], { r: [0, 0, RIGHT] }));
  out.push(ball(0.009, '#f0c868', 0, H + 0.022, L / 2, FLAT, 6, 5), cyl(0.004, 0.004, 0.014, 6, K.brass, 0, H + 0.008, L / 2));
  out.push(P(G.tor(0.06, 0.003, 3, 10, 0.9), K.brass, 0, H * 0.55, L / 2, { r: [0, RIGHT, -RIGHT - 0.45], noCast: true }));
  return out;
}

/** The angle the dividers turn to, standing at `a`, to put their other point on `b` (for rotation.y). */
const facing = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
/** The shortest turn from angle a0 to a1. */
const turnTo = (a0, a1) => a0 + ((((a1 - a0 + Math.PI) % TAU) + TAU) % TAU) - Math.PI;

/**
 * Longitude's little scene, over the whole double face. The dividers walk across the chart from
 * the bottle's side, pricking the course step by step, and hop off onto the coast. The bottle's
 * cork pops (gxBottle does that); the ship slips out through the neck, small as it squeezes and
 * full size again over the table, lands on the chart and sails the pricked course round the
 * island, a wake behind it, rocking; back at the bottle it goes in through the neck again and
 * lies by its lighthouse, and the cork comes home.
 */
export function gxLongitudeScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  const { L } = D_DIVIDERS;
  const P0 = D_PRICKS[0];
  const behind = [P0[0], P0[1] - L];
  // the dividers, built with their planted point at the group's origin
  const div = live(group());
  div.rotation.order = 'YXZ';
  div.add(fuse('gxDividers', dividerParts));
  add(div);
  // the prick marks, each showing once its point has gone in
  const pricks = D_PRICKS.map(([x, z]) => {
    const m = cyl(0.006, 0.006, 0.0015, 6, '#2a2026', x, D_CHART.top, z, FLAT);
    m.add(P(G.tor(0.011, 0.0012, 3, 10), '#c8243a', 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
    add(live(m));
    return m;
  });
  // the ship and its wake
  const ship = live(group());
  ship.add(fuse('gxShipInBottle', shipParts));
  add(ship);
  const wake = [0, 1, 2, 3, 4, 5].map((k) => {
    const m = live(P(G.sph(1, 6, 3), K.foam, 0, D_CHART.top + 0.001, 0, { s: [0.022 - k * 0.002, 0.002, 0.012], noCast: true }));
    add(m);
    return m;
  });
  span(g, [[-2, 0.3, -1], [2, 0.3, 1]]);

  // the ship's way out of the bottle and down onto the chart, with its size along the way
  const B = D_BOTTLE;
  const C0 = D_COURSE[0];
  const yc = B.y + B.yc;
  const sea = D_CHART.top;
  const exit = [
    [B.x + 0.04, yc - 0.062, B.z, 1],
    [B.x - 0.17, yc - 0.062, B.z, 1],
    [B.x - 0.33, yc - 0.024, B.z, 0.24],
    [B.x - 0.43, yc - 0.02, B.z, 0.26],
    [B.x - 0.58, 0.2, B.z - 0.04, 0.85],
    [C0[0], sea, C0[1], 1],
  ];
  const exitLen = [0];
  for (let i = 1; i < exit.length; i++) exitLen.push(exitLen[i - 1] + Math.hypot(exit[i][0] - exit[i - 1][0], exit[i][1] - exit[i - 1][1], exit[i][2] - exit[i - 1][2]));
  const onExit = (u) => {
    const d = u * exitLen[exitLen.length - 1];
    let i = 1;
    while (i < exit.length - 1 && exitLen[i] < d) i++;
    const k = clamp01((d - exitLen[i - 1]) / (exitLen[i] - exitLen[i - 1]));
    const a = exit[i - 1];
    const b = exit[i];
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)];
  };
  const courseLen = pathLength(D_COURSE);
  const pt = {};
  const onCourse = (d) => {
    along(D_COURSE, Math.min(courseLen, Math.max(0, d)), pt);
    return [pt.x, pt.z];
  };

  const T_STEP = 0.42;
  const T0 = 0.3;
  const n = D_PRICKS.length - 1;
  const T_HOP = T0 + n * T_STEP + 0.1;
  const restHead = 0.7;
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- the dividers
    let at = P0;
    let head = facing(P0, behind);
    let lift = 0;
    let hy = 0;
    if (s >= T0) {
      const k = Math.min(n - 1, Math.floor((s - T0) / T_STEP));
      const u = clamp01((s - T0 - k * T_STEP) / (T_STEP * 0.85));
      at = D_PRICKS[k];
      const from = k === 0 ? behind : D_PRICKS[k - 1];
      const a0 = facing(at, from);
      const a1 = turnTo(a0, facing(at, D_PRICKS[k + 1]));
      head = lerp(a0, a1, smooth(u));
      lift = Math.sin(u * Math.PI) * 0.5;
    }
    let px = at[0];
    let pz = at[1];
    if (s >= T_HOP) {
      // a hop off the course onto the coast, turning as they go
      const u = smooth((s - T_HOP) / 0.7);
      const last = D_PRICKS[n - 1];
      px = lerp(last[0], D_REST[0], u);
      pz = lerp(last[1], D_REST[1], u);
      const a0 = facing(last, D_PRICKS[n]);
      head = lerp(a0, turnTo(a0, restHead) + TAU, u);
      hy = Math.sin(u * Math.PI) * 0.16;
      lift = Math.sin(u * Math.PI) * 0.25;
    }
    div.position.set(px, sea + hy, pz);
    div.rotation.set(-lift, head, 0);
    // ---- the pricks
    pricks.forEach((m, i) => {
      const when = i === 0 ? T0 : T0 + (i - 1) * T_STEP + T_STEP * 0.85;
      m.visible = s >= when;
    });
    // ---- the ship
    let x;
    let y;
    let z;
    let k = 1;
    let yaw;
    let sailing = -1;
    if (s < 3.2 || s >= 9.1) {
      [x, y, z] = exit[0];
      yaw = s < 3.2 ? -RIGHT : RIGHT;
    } else if (s < 4.0 || s >= 8.3) {
      const out = s < 4.0;
      const u = out ? smooth((s - 3.2) / 0.8) : 1 - smooth((s - 8.3) / 0.8);
      [x, y, z, k] = onExit(u);
      const [x2, , z2] = onExit(clamp01(u + (out ? 0.02 : -0.02)));
      yaw = Math.atan2(x2 - x, z2 - z);
      if (Math.abs(x2 - x) + Math.abs(z2 - z) < 1e-5) yaw = out ? -RIGHT : RIGHT;
    } else {
      const d = smooth((s - 4.0) / 4.3) * courseLen;
      sailing = d;
      [x, z] = onCourse(d);
      const [xa, za] = onCourse(d - 0.04);
      const [xb, zb] = onCourse(d + 0.04);
      yaw = Math.atan2(xb - xa, zb - za);
      y = sea + Math.sin(t * 5) * 0.002;
    }
    ship.position.set(x, y, z);
    ship.scale.setScalar(k);
    ship.rotation.set(sailing >= 0 ? Math.sin(t * 4.2) * 0.05 : 0, yaw, sailing >= 0 ? Math.sin(t * 3.1) * 0.08 : 0);
    // ---- the wake
    wake.forEach((m, i) => {
      const d = sailing - 0.035 * (i + 1);
      m.visible = sailing > 0 && d > 0;
      if (!m.visible) return;
      const [wx, wz] = onCourse(d);
      const [xa, za] = onCourse(d - 0.02);
      m.position.set(wx, sea + 0.001, wz);
      m.rotation.y = Math.atan2(wx - xa, wz - za);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The ship's log, lying open: a brown leather cover, two blocks of ruled pages bowed up toward
 * the spine, a red ribbon trailing out, a pencil across it. Now and then one page lifts in a
 * draught, stands up, and settles back.
 */
export function gxLogbook() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.17;
  const D = 0.24;
  add(blk(W * 2 + 0.02, 0.006, D + 0.02, '#6a3a22', 0, 0, 0));
  add(box(0.014, 0.004, D + 0.02, '#4a2816', 0, 0.007, 0, FLAT));
  for (const s of [-1, 1]) {
    const leaf = group(s * 0.004, 0.006, 0);
    leaf.rotation.z = s * -0.06;
    leaf.add(blk(W, 0.016, D, '#f6ecd4', (s * W) / 2, 0, 0));
    for (let i = 0; i < 9; i++) leaf.add(box(W - 0.03, 0.0008, 0.002, '#9fb6d0', (s * W) / 2, 0.0164, -D / 2 + 0.035 + i * 0.022, FLAT));
    leaf.add(box(0.002, 0.0008, D - 0.03, '#d98a8a', s * 0.03, 0.0164, 0, FLAT));
    add(leaf);
  }
  // a few lines written on the left page, in ink, as squiggles; a little drawn sun and a coast
  for (let i = 0; i < 5; i++) add(box(0.06 + dice(i) * 0.05, 0.0008, 0.003, INK, -W / 2 - 0.01 + dice(i * 2) * 0.02, 0.0235, -D / 2 + 0.035 + i * 0.022, FLAT));
  add(P(G.tor(0.012, 0.0015, 3, 10), '#e39f17', W / 2 + 0.02, 0.0235, 0.06, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(bar([[0.04, 0.0235, 0.1], [0.08, 0.0235, 0.09], [0.1, 0.0235, 0.105], [0.14, 0.0235, 0.095]], 0.0015, { sides: 3 }), INK, 0, 0, 0, FLAT));
  // the ribbon and the pencil
  add(P(bar([[0, 0.023, -0.08], [0.01, 0.012, D / 2 + 0.01], [0.03, 0.002, D / 2 + 0.05], [0.02, 0.002, D / 2 + 0.08]], 0.004, { sides: 3 }), '#c8243a', 0, 0, 0, FLAT));
  const pencil = group(0.05, 0.028, -0.02);
  pencil.rotation.set(0, 0.7, RIGHT);
  pencil.add(P(G.cyl(0.006, 0.006, 0.17, 6), '#ffcb47', 0, 0, 0), P(G.cone(0.006, 0.02, 6), '#e8c79a', 0, 0.095, 0), P(G.cyl(0.0062, 0.0062, 0.012, 6), '#e48aa0', 0, -0.09, 0));
  add(pencil);
  // the page that lifts
  const page = live(group(0, 0.024, 0));
  page.add(blk(W - 0.006, 0.001, D - 0.008, '#fbf4e2', (W - 0.006) / 2, 0, 0, FLAT));
  for (let i = 0; i < 9; i++) page.add(box(W - 0.03, 0.0008, 0.002, '#9fb6d0', W / 2, 0.0012, -D / 2 + 0.035 + i * 0.022, FLAT));
  add(page);
  g.userData.tick = (env) => {
    const u = env.t % 11;
    page.rotation.z = hump(u, 7, 9.6) * 1.2 + Math.sin(env.t * 9) * 0.03 * hump(u, 7, 9.6);
  };
  g.userData.tick(STILL, 0);
  return g;
}
