// Tokyo: Tokyo Tower, Shibuya Crossing, Asakusa (faces T F R). Kinds start with tk.
// Props are built the way docs/modelling.md says; docs/japan.md is the plan and the faces module
// is tools/city/japan_faces/tk.py.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z. The little scenes are written in their face's own coordinates (placed at the face centre).
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, turned, bar, ridgeRoof, pierced, openings } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, lerp, STILL, heartGeo,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);

/** Tokyo's colours. */
const T = {
  tower: '#ff5a2c', towerDark: '#d9431f', white: '#fff6ec', whiteShade: '#e9ddd0',
  verm: '#e8442f', vermDark: '#b8302a', roof: '#4c556e', roofDark: '#3a4157', roofLight: '#6a7591',
  wood: '#6b4231', woodDark: '#4a2c22', plaster: '#fbf4e6', gold: '#ffc93c', stone: '#d6d0dc', stoneDark: '#b1aabb',
  brick: '#c9573f', brickShade: '#a8442f', trim: '#f6ead2', slate: '#565f78', copper: '#5fb39a',
  asphalt: '#5c5f6e', glass: '#8fd3ec', glassDark: '#4f7fa8', concrete: '#dfe2ea', concreteShade: '#c3c7d3',
  ink: '#2b2733', red: '#e8352f', green: '#33b56a', yellow: '#ffd23f', pink: '#ff8fb5', blue: '#3a72d8', purple: '#7b4fb8',
  leaf: '#3fb85a', lawn: '#7fd36a', bronze: '#7a6a4f', bronzeDark: '#5a4c38', akita: '#f2d3a6', akitaDark: '#d9a86b',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.4);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.6);
const paperLamp = (c = '#ff5a3c') => glow(c, c, 0.45);
const DS = (c) => mat(c, { side: THREE.DoubleSide });

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A square bar `t` thick from point a to point b ([x, y, z] each). */
function beam(a, b, t, color, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(mm(t), mm(length), mm(t)), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A small seeded random source. */
function rng(seed) {
  let s = (Math.abs(seed | 0) * 9301 + 49297) % 233280 || 1;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

// ---------------------------------------------------------------- roofs

/**
 * The skirt of a Japanese roof over a w × d rectangle: four sheets from the eaves up to an opening
 * `upper` of the size (0 closes it to a point), sagging (steep near the top, flat at the eaves) and
 * with the corners swept up by `lift`. Double-sided: the eaves are seen from below too.
 */
function roofSheet(w, d, h, upper = 0.45, lift = 0.03, seg = 6, rows = 5) {
  return geo(`tkRoof|${w}|${d}|${h}|${upper}|${lift}|${seg}|${rows}`, () => {
    const pos = [];
    const pt = (side, s, i) => {
      const t = i / rows;
      const r = 1 - (1 - upper) * t;
      const y = h * t ** 1.7 + lift * Math.abs(s) ** 2.4 * (1 - t) ** 1.3;
      const a = s * r;
      if (side === 0) return [a * w / 2, y, r * d / 2];
      if (side === 1) return [r * w / 2, y, -a * d / 2];
      if (side === 2) return [-a * w / 2, y, -r * d / 2];
      return [-r * w / 2, y, a * d / 2];
    };
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < rows; i++) {
        for (let j = 0; j < seg; j++) {
          const s0 = -1 + (2 * j) / seg;
          const s1 = -1 + (2 * (j + 1)) / seg;
          const a = pt(side, s0, i);
          const b = pt(side, s1, i);
          const c = pt(side, s1, i + 1);
          const e = pt(side, s0, i + 1);
          pos.push(...a, ...b, ...c, ...a, ...c, ...e);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** The eave line of a roofSheet, as a closed loop of points (for a fascia bar). */
function eaveLoop(w, d, lift, y = 0, seg = 6) {
  const pts = [];
  for (let side = 0; side < 4; side++) {
    for (let j = 0; j < seg; j++) {
      const s = -1 + (2 * j) / seg;
      const ly = y + lift * Math.abs(s) ** 2.4;
      if (side === 0) pts.push([mm(s * w / 2), mm(ly), mm(d / 2)]);
      else if (side === 1) pts.push([mm(w / 2), mm(ly), mm(-s * d / 2)]);
      else if (side === 2) pts.push([mm(-s * w / 2), mm(ly), mm(-d / 2)]);
      else pts.push([mm(-w / 2), mm(ly), mm(s * d / 2)]);
    }
  }
  return pts;
}

/**
 * A temple roof standing on y = 0 over a w × d plan: the swept skirt, and over it (gable) a
 * hip-and-gable top with its ridge along the longer side, or (no gable) a pyramid to a point.
 */
function templeRoof(w, d, h, color, { fascia = T.woodDark, lift = 0.03, gable = true, upper = 0.5, ridge = T.roofDark, ends = T.roofDark } = {}) {
  w = mm(w); d = mm(d); h = mm(h);
  const g = group();
  const hs = gable ? mm(h * 0.55) : h;
  g.add(P(roofSheet(w, d, hs, gable ? upper : 0, lift), DS(color)));
  g.add(P(bar(eaveLoop(w, d, lift, -0.003), 0.005, { closed: true, sides: 4 }), fascia, 0, 0, 0, FLAT));
  if (gable) {
    const long = Math.max(w, d);
    const short = Math.min(w, d);
    const across = mm(short * upper * 1.08);
    const length = mm(long * upper + (long - short) * (1 - upper) * 0.45);
    const top = mm(h - hs + 0.012);
    const r = P(ridgeRoof(across, length, top, 0), DS(color), 0, hs - 0.012, 0);
    if (w > d) r.rotation.y = RIGHT;
    g.add(r);
    g.add(box(w > d ? length + 0.01 : 0.014, 0.014, w > d ? 0.014 : length + 0.01, ridge, 0, h + 0.004, 0));
    for (const s of [-1, 1]) {
      const ex = w > d ? s * (length / 2 + 0.006) : 0;
      const ez = w > d ? 0 : s * (length / 2 + 0.006);
      g.add(box(0.016, 0.026, 0.016, ends, ex, h + 0.012, ez));
      g.add(P(G.cone(0.009, 0.022, 4), ends, ex, h + 0.034, ez, { r: [0, Math.PI / 4, 0] }));
    }
  } else {
    g.add(cyl(0.008, 0.012, 0.02, 6, ridge, 0, h - 0.004, 0));
  }
  return g;
}

/** A pillar standing on y with a stone foot. */
function pillar(h, r, color, x, z, y = 0) {
  return [cyl(r, r * 1.08, h, 8, color, x, y, z), cyl(r * 1.5, r * 1.7, 0.012, 8, T.stone, x, y, z, FLAT)];
}

/** A person under an umbrella, as parts. */
function umbrellaParts(body, canopy, { head = SKIN[0], x = 0, z = 0, k = 1, tip = '#ffffff' } = {}) {
  return [
    ...personParts(body, { head, x, z }),
    P(G.cyl(0.0025, 0.0025, 0.04, 4), T.ink, x, 0.178, z),
    box(0.008, 0.04, 0.008, body, x + 0.026, 0.11, z + 0.006, { r: [0.5, 0, -0.6], noCast: true }),
    P(G.cone(mm(0.046 * k), mm(0.026 * k), 8), canopy, x, 0.198, z),
    P(G.cyl(0.003, 0.003, 0.008, 4), tip, x, mm(0.198 + 0.015 * k), z, FLAT),
  ];
}

// ================================================================ T: Tokyo Tower

/** The tower's half-width at each storey of the lattice, foot to the antenna's base. */
const TOWER = [[0, 0.25], [0.05, 0.2], [0.1, 0.166], [0.17, 0.136], [0.25, 0.113], [0.34, 0.096], [0.44, 0.081],
  [0.52, 0.069], [0.6, 0.058], [0.68, 0.048], [0.76, 0.04], [0.84, 0.032], [0.92, 0.025]];
/** Orange or white, each stretch of the lattice, from the foot up. */
const BANDS = [0, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const CORNERS = [[-1, 1], [1, 1], [1, -1], [-1, -1]];

function towerWidth(y) {
  for (let i = 0; i < TOWER.length - 1; i++) {
    const [y0, w0] = TOWER[i];
    const [y1, w1] = TOWER[i + 1];
    if (y <= y1) return w0 + ((w1 - w0) * (y - y0)) / (y1 - y0);
  }
  return TOWER[TOWER.length - 1][1];
}

/** The deck of a tower, an eight-sided drum of `r` with two rings of lit windows, its foot at y. */
function deckParts(r, y, color) {
  const o = { r: [0, Math.PI / 8, 0] };
  const win = glow('#bfeaff', '#7fd0ff', 0.35);
  return [
    cyl(r * 0.86, r * 0.72, 0.022, 8, color, 0, y - 0.022, 0, o),
    cyl(r, r, 0.03, 8, color, 0, y, 0, o),
    cyl(r * 1.025, r * 1.025, 0.017, 8, win, 0, y + 0.006, 0, o),
    cyl(r * 0.93, r * 0.96, 0.026, 8, color, 0, y + 0.03, 0, o),
    cyl(r * 0.955, r * 0.955, 0.014, 8, win, 0, y + 0.036, 0, o),
    cyl(r * 0.72, r * 0.94, 0.012, 8, T.whiteShade, 0, y + 0.056, 0, o),
  ];
}

/**
 * Tokyo Tower: the red-and-white lattice tower, four legs splayed wide over the low hall at its
 * foot, arches between them, the main deck and the top deck ringed with lit windows, the banded
 * antenna. A lift runs up the middle, and the red lamps on the decks blink. About 1.34 tall.
 */
export function tkTower() {
  const g = group();
  const n = TOWER.length;
  for (let i = 0; i < n - 1; i++) {
    const [y0] = TOWER[i];
    const [y1] = TOWER[i + 1];
    const w0 = towerWidth(y0);
    const w1 = towerWidth(y1);
    const color = BANDS[i] ? T.white : T.tower;
    const t = Math.max(0.009, 0.026 - i * 0.0016);
    for (const [sx, sz] of CORNERS) g.add(beam([sx * w0, y0, sz * w0], [sx * w1, y1, sz * w1], t, color));
    if (i < 2) continue;
    for (let k = 0; k < 4; k++) {
      const [ax, az] = CORNERS[k];
      const [bx, bz] = CORNERS[(k + 1) % 4];
      const a0 = [ax * w0, y0, az * w0];
      const b0 = [bx * w0, y0, bz * w0];
      const a1 = [ax * w1, y1, az * w1];
      const b1 = [bx * w1, y1, bz * w1];
      g.add(beam(a0, b1, 0.0055, color), beam(b0, a1, 0.0055, color), beam(a1, b1, 0.007, color));
      // A K brace in the tall stretches low down.
      if (y1 - y0 > 0.075) {
        const ym = (y0 + y1) / 2;
        const wm = towerWidth(ym);
        g.add(beam([ax * wm, ym, az * wm], [bx * wm, ym, bz * wm], 0.005, color));
      }
    }
  }
  // The arches between the legs, two deep, and the feet on their piers.
  for (let k = 0; k < 4; k++) {
    const [ax, az] = CORNERS[k];
    const [bx, bz] = CORNERS[(k + 1) % 4];
    for (const [top, foot, r] of [[0.118, 0.03, 0.008], [0.165, 0.07, 0.005]]) {
      const pts = [];
      for (let j = 0; j <= 8; j++) {
        const u = j / 8;
        const y = foot + (top - foot) * Math.sin(u * Math.PI) ** 0.6;
        const w = towerWidth(y) - 0.002;
        pts.push([mm((ax + (bx - ax) * u) * w), mm(y), mm((az + (bz - az) * u) * w)]);
      }
      g.add(P(bar(pts, r, { sides: 4 }), T.tower));
    }
    g.add(blk(0.07, 0.028, 0.07, T.concreteShade, ax * 0.25, 0, az * 0.25));
    g.add(blk(0.05, 0.012, 0.05, T.concrete, ax * 0.25, 0.028, az * 0.25, FLAT));
  }
  // The hall at the foot: four storeys of white with bands of glass, a terrace and a sign of colour.
  const win = glow('#c8eeff', '#8fd8ff', 0.25);
  g.add(blk(0.27, 0.075, 0.27, T.white, 0, 0, 0));
  for (const y of [0.018, 0.045]) g.add(blk(0.276, 0.014, 0.276, win, 0, y, 0, FLAT));
  g.add(blk(0.29, 0.006, 0.29, T.whiteShade, 0, 0.075, 0, FLAT));
  g.add(blk(0.2, 0.012, 0.2, T.white, 0, 0.081, 0));
  g.add(blk(0.08, 0.03, 0.006, T.tower, 0, 0.03, 0.14, FLAT));
  g.add(blk(0.05, 0.016, 0.004, T.yellow, 0, 0.037, 0.144, FLAT));
  // The lift shaft up the middle, to the main deck.
  g.add(cyl(0.014, 0.016, 0.36, 6, T.whiteShade, 0, 0.08, 0));
  g.add(...deckParts(0.118, 0.44, T.white));
  g.add(...deckParts(0.064, 0.745, T.white));
  // Lattice ring at the top and the antenna in bands.
  g.add(cyl(0.032, 0.032, 0.01, 4, T.tower, 0, 0.915, 0, { r: [0, Math.PI / 4, 0] }));
  const stack = [[0.022, 0.024, 0.06, T.white], [0.018, 0.02, 0.06, T.tower], [0.014, 0.016, 0.06, T.white],
    [0.011, 0.013, 0.07, T.tower], [0.007, 0.009, 0.08, T.white], [0.0035, 0.0055, 0.08, T.tower]];
  let y = 0.925;
  for (const [rt, rb, h, c] of stack) {
    g.add(cyl(rt, rb, h, 6, c, 0, y, 0));
    y += h;
  }
  g.add(P(G.tor(0.026, 0.004, 3, 8), T.whiteShade, 0, 1.0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.tor(0.018, 0.003, 3, 8), T.whiteShade, 0, 1.12, 0, { r: [RIGHT, 0, 0], noCast: true }));
  // The red lamps: on the corners of both decks and the tip.
  const lamps = live(fuse('tkTowerLamps', () => {
    const red = glow('#ff3b30', '#ff1a10', 0.9);
    const parts = [ball(0.008, red, 0, y + 0.004, 0)];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + Math.PI / 8;
      parts.push(ball(0.0055, red, Math.cos(a) * 0.1, 0.502, Math.sin(a) * 0.1));
      if (k % 2 === 0) parts.push(ball(0.005, red, Math.cos(a) * 0.055, 0.806, Math.sin(a) * 0.055));
    }
    return parts;
  }));
  g.add(lamps);
  // The lift: a lit cab climbing the shaft.
  const cab = live(blk(0.024, 0.03, 0.024, glow('#fff0b0', '#ffd560', 0.6), 0.026, 0, 0));
  g.add(cab);
  g.add(blk(0.004, 0.36, 0.004, T.whiteShade, 0.026, 0.08, -0.013, FLAT));
  g.userData.tick = (env, ph = 0) => {
    lamps.visible = Math.floor(env.t * 1.2 + ph) % 2 === 0;
    const k = (Math.sin(env.t * 0.45 + ph) + 1) / 2;
    cab.position.y = 0.083 + smooth(k) * 0.3;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The great temple gate at the tower's foot: two storeys of vermilion, five bays across, a pent
 * roof between the storeys, a balcony round the upper one and a big hip-and-gable roof with its
 * corners swept up. A monk sweeps the steps.
 */
export function tkTempleGate() {
  const g = group();
  const W = 0.38;
  const D = 0.15;
  g.add(blk(W + 0.05, 0.022, D + 0.06, T.stone, 0, 0, 0));
  g.add(blk(0.2, 0.011, 0.03, T.stoneDark, 0, 0, D / 2 + 0.045, FLAT));
  g.add(blk(0.2, 0.011, 0.03, T.stoneDark, 0, 0, -D / 2 - 0.045, FLAT));
  const base = 0.022;
  const xs = [-0.18, -0.108, -0.036, 0.036, 0.108, 0.18];
  for (const x of xs) for (const z of [-D / 2 + 0.01, 0, D / 2 - 0.01]) g.add(...pillar(0.13, 0.0085, T.verm, x, z, base));
  // Tie beams, brackets and the walls of the two end bays.
  for (const z of [-D / 2 + 0.01, D / 2 - 0.01]) {
    g.add(box(W + 0.01, 0.012, 0.014, T.verm, 0, base + 0.118, z));
    g.add(box(W + 0.02, 0.008, 0.016, T.white, 0, base + 0.131, z, FLAT));
    for (const x of xs) g.add(box(0.022, 0.012, 0.024, T.vermDark, x, base + 0.142, z, FLAT));
  }
  for (const s of [-1, 1]) {
    g.add(blk(0.066, 0.1, D - 0.03, T.plaster, s * 0.144, base, 0));
    // Lattice windows on the end bays, front and back.
    for (const z of [D / 2 - 0.016, -D / 2 + 0.016]) {
      g.add(blk(0.05, 0.05, 0.004, T.woodDark, s * 0.144, base + 0.035, z, FLAT));
      for (let i = 0; i < 4; i++) g.add(blk(0.003, 0.05, 0.006, T.verm, s * 0.144 - 0.018 + i * 0.012, base + 0.035, z, FLAT));
    }
  }
  // The three middle bays: great doors folded open, dark within.
  g.add(blk(0.21, 0.1, 0.006, T.woodDark, 0, base, -0.004));
  for (const x of [-0.072, 0, 0.072]) {
    for (const s of [-1, 1]) g.add(blk(0.03, 0.098, 0.006, T.verm, x + s * 0.03, base, 0.016, { r: [0, s * 1.2, 0] }));
  }
  // The pent roof, then the upper storey with its balcony.
  const pent = group(0, base + 0.15, 0);
  pent.add(P(roofSheet(0.47, 0.24, 0.035, 0.7, 0.016), DS(T.roof)));
  pent.add(P(bar(eaveLoop(0.47, 0.24, 0.016, -0.002), 0.004, { closed: true }), T.woodDark, 0, 0, 0, FLAT));
  g.add(pent);
  const up = base + 0.175;
  g.add(blk(0.4, 0.01, 0.19, T.woodDark, 0, up - 0.008, 0));
  for (const [len, z, ry] of [[0.4, 0.095, 0], [0.4, -0.095, 0], [0.19, 0.2, RIGHT], [0.19, -0.2, RIGHT]]) {
    const r = group(ry ? z : 0, up, ry ? 0 : z);
    r.rotation.y = ry;
    for (const m of railingParts(len, 0.022, T.verm)) r.add(m);
    g.add(r);
  }
  g.add(blk(0.33, 0.075, 0.12, T.plaster, 0, up, 0));
  for (const x of [-0.165, -0.099, -0.033, 0.033, 0.099, 0.165]) {
    g.add(blk(0.009, 0.075, 0.125, T.verm, x, up, 0));
  }
  for (const x of [-0.066, 0, 0.066]) {
    for (const z of [0.061, -0.061]) g.add(blk(0.04, 0.042, 0.004, T.woodDark, x, up + 0.016, z, FLAT));
  }
  g.add(box(0.34, 0.01, 0.13, T.verm, 0, up + 0.08, 0));
  const top = templeRoof(0.5, 0.27, 0.15, T.roof, { lift: 0.04 });
  top.position.y = up + 0.084;
  g.add(top);
  // A plaque of gold under the upper eave.
  g.add(blk(0.05, 0.03, 0.005, T.ink, 0, up + 0.03, 0.098, FLAT));
  g.add(blk(0.04, 0.02, 0.004, gold(), 0, up + 0.035, 0.1, FLAT));
  // The monk with his broom.
  const monk = fuse('tkMonk', () => [
    ...personParts('#3d3a4a', { head: SKIN[0] }),
    P(G.cyl(0.032, 0.036, 0.05, 7), '#f0e6d6', 0, 0.06, 0),
  ]);
  monk.position.set(0.06, 0, D / 2 + 0.075);
  monk.scale.setScalar(0.8);
  g.add(monk);
  const broom = live(group(0.08, 0.09 * 0.8, D / 2 + 0.085));
  broom.add(box(0.004, 0.09, 0.004, '#c9925e', 0, -0.045, 0, FLAT));
  broom.add(P(G.cone(0.014, 0.03, 5), '#e8c46a', 0, -0.09, 0, { r: [Math.PI, 0, 0], noCast: true }));
  g.add(broom);
  g.userData.tick = (env, ph = 0) => {
    const w = Math.sin(env.t * 3 + ph);
    broom.rotation.z = 0.3 + w * 0.35;
    monk.rotation.y = -0.4 + w * 0.15;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A balustrade along X on y = 0: rails, posts, and knobs at the ends. */
function railingParts(length, h, color) {
  const parts = [
    box(length, 0.004, 0.005, color, 0, h, 0, FLAT),
    box(length, 0.003, 0.004, color, 0, h * 0.45, 0, FLAT),
  ];
  const n = Math.max(2, Math.round(length / 0.04));
  for (let i = 0; i <= n; i++) parts.push(box(0.005, h, 0.005, color, (i / n - 0.5) * length, h / 2, 0, FLAT));
  return parts;
}

/**
 * The great hall of the temple: a stone podium and steps, a veranda of dark wood, lattice doors in
 * vermilion, a purple curtain with white crests across the front, a porch roof over the steps,
 * and a vast hip-and-gable roof. Brass lanterns sway under the porch.
 */
export function tkTempleHall({ w = 0.46, d = 0.3, red = false } = {}) {
  const g = group();
  w = mm(w); d = mm(d);
  g.add(blk(w + 0.05, 0.035, d + 0.05, T.stone, 0, 0, 0));
  g.add(blk(w + 0.065, 0.008, d + 0.065, T.stoneDark, 0, 0, 0, FLAT));
  for (let i = 0; i < 3; i++) g.add(blk(0.16, 0.035 - i * 0.012, 0.025, T.stone, 0, 0, d / 2 + 0.035 + i * 0.022));
  const y0 = 0.035;
  g.add(blk(w, 0.01, d, T.woodDark, 0, y0, 0));
  const wallH = 0.12;
  g.add(blk(w - 0.07, wallH, d - 0.07, T.plaster, 0, y0 + 0.01, 0));
  // Pillars round the veranda.
  const nx = 7;
  const nz = 5;
  for (let i = 0; i < nx; i++) {
    const x = mm(-w / 2 + 0.012 + (i * (w - 0.024)) / (nx - 1));
    for (const z of [d / 2 - 0.012, -d / 2 + 0.012]) g.add(...pillar(wallH, 0.008, T.verm, x, z, y0 + 0.01));
  }
  for (let i = 1; i < nz - 1; i++) {
    const z = mm(-d / 2 + 0.012 + (i * (d - 0.024)) / (nz - 1));
    for (const x of [w / 2 - 0.012, -w / 2 + 0.012]) g.add(...pillar(wallH, 0.008, T.verm, x, z, y0 + 0.01));
  }
  // Lattice doors on the front and sides.
  const doorY = y0 + 0.018;
  for (let i = 0; i < 5; i++) {
    const x = mm((i - 2) * 0.072);
    g.add(blk(0.058, 0.085, 0.004, T.vermDark, x, doorY, (d - 0.07) / 2 + 0.002, FLAT));
    for (let k = 0; k < 4; k++) g.add(blk(0.058, 0.003, 0.006, T.verm, x, doorY + 0.012 + k * 0.02, (d - 0.07) / 2 + 0.003, FLAT));
    for (let k = 0; k < 3; k++) g.add(blk(0.003, 0.085, 0.006, T.verm, x - 0.018 + k * 0.018, doorY, (d - 0.07) / 2 + 0.003, FLAT));
  }
  // Beams over the pillars and the purple curtain with its white crests.
  g.add(blk(w + 0.01, 0.012, d + 0.01, T.verm, 0, y0 + 0.01 + wallH, 0));
  g.add(blk(w * 0.84, 0.026, 0.004, T.purple, 0, y0 + wallH - 0.024, d / 2 + 0.006, FLAT));
  for (const x of [-w * 0.28, 0, w * 0.28]) {
    g.add(P(G.cyl(0.011, 0.011, 0.003, 10), T.white, x, y0 + wallH - 0.011, d / 2 + 0.009, { r: [RIGHT, 0, 0], noCast: true }));
  }
  for (let i = 0; i < 9; i++) g.add(box(0.004, 0.012, 0.003, T.white, -w * 0.42 + (i * w * 0.84) / 8, y0 + wallH - 0.03, d / 2 + 0.008, FLAT));
  // The great roof.
  const roof = templeRoof(w + 0.12, d + 0.12, 0.24, T.roof, { lift: 0.045 });
  roof.position.y = y0 + 0.01 + wallH + 0.012;
  g.add(roof);
  // The porch: two pillars at the foot of the steps and a gable roof running out over them.
  const pz = d / 2 + 0.055;
  for (const x of [-0.07, 0.07]) g.add(...pillar(0.12, 0.007, T.verm, x, pz, 0.035));
  g.add(box(0.16, 0.01, 0.1, T.verm, 0, 0.16, d / 2 + 0.02));
  const porch = P(ridgeRoof(0.2, 0.13, 0.045, 0), DS(T.roof), 0, 0.164, d / 2 + 0.03);
  g.add(porch);
  g.add(box(0.012, 0.01, 0.135, T.roofDark, 0, 0.212, d / 2 + 0.03, FLAT));
  // The offering box on the top step.
  g.add(blk(0.09, 0.03, 0.035, T.woodDark, 0, 0.045, d / 2 + 0.01));
  for (let i = 0; i < 6; i++) g.add(blk(0.09, 0.002, 0.004, T.wood, 0, 0.075, d / 2 - 0.004 + i * 0.006, FLAT));
  // The brass lanterns: they sway.
  const lanterns = (red ? [0] : [-0.045, 0.045]).map((x) => {
    const l = live(group(x, 0.158, d / 2 + 0.06));
    l.add(box(0.002, 0.02, 0.002, T.ink, 0, -0.01, 0, FLAT));
    if (red) {
      // One great red paper lantern under the porch, black-capped.
      l.add(P(turned([[0, -0.09], [0.02, -0.09], [0.032, -0.08], [0.036, -0.06], [0.034, -0.04], [0.024, -0.026], [0, -0.026]], 9), paperLamp('#e8352f'), 0, 0, 0));
      l.add(cyl(0.022, 0.022, 0.008, 9, T.ink, 0, -0.03, 0));
      l.add(cyl(0.021, 0.021, 0.008, 9, T.ink, 0, -0.094, 0));
      l.add(P(G.tor(0.036, 0.003, 3, 10), T.ink, 0, -0.06, 0, { r: [RIGHT, 0, 0], noCast: true }));
    } else {
      l.add(P(turned([[0, -0.045], [0.012, -0.04], [0.016, -0.03], [0.016, -0.025], [0.012, -0.02], [0.004, -0.02], [0, -0.02]], 6), gold(), 0, 0, 0));
    }
    g.add(l);
    return l;
  });
  g.userData.tick = (env, ph = 0) => {
    lanterns.forEach((l, i) => {
      l.rotation.x = Math.sin(env.t * 1.3 + i + ph) * 0.12;
      l.rotation.z = Math.sin(env.t * 0.9 + i * 2 + ph) * 0.08;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Rows of little stone figures in red knitted caps and red bibs on stepped stone shelves, each with
 * a paper pinwheel that spins in the wind; a stone lantern and a water basin with a ladle at the
 * ends. Along X, `length` long.
 */
export function tkJizoGarden({ length = 0.42, seed = 1 } = {}) {
  const g = group();
  const L = mm(length);
  const Q = rng(seed * 7 + 3);
  g.add(blk(L + 0.04, 0.012, 0.15, '#cfc6b4', 0, 0, 0));
  g.add(blk(L, 0.018, 0.05, T.stoneDark, 0, 0.012, -0.04));
  g.add(blk(L, 0.008, 0.05, T.stone, 0, 0.012, 0.012, FLAT));
  const n = Math.max(4, Math.round(L / 0.05));
  const spots = [];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < n; i++) {
      const x = mm(-L / 2 + 0.03 + (i * (L - 0.06)) / (n - 1) + (row ? 0.012 : 0));
      spots.push([x, row ? 0.03 : 0.02, row ? -0.04 : 0.012, Q()]);
    }
  }
  const caps = ['#e8352f', '#d92a3a', '#f0453a', '#e23c55'];
  for (const [x, y, z, r] of spots) {
    const k = 0.85 + r * 0.3;
    g.add(cyl(0.011 * k, 0.014 * k, 0.03 * k, 7, T.stone, x, y, z));
    g.add(ball(0.0115 * k, T.stone, x, y + 0.04 * k, z));
    g.add(ball(0.0125 * k, caps[Math.floor(r * 4)], x, y + 0.046 * k, z, { s: [1, 0.75, 1] }, 7, 4));
    g.add(ball(0.004, caps[Math.floor(r * 4)], x, y + 0.057 * k, z, FLAT, 4, 3));
    g.add(P(G.cone(0.014 * k, 0.02 * k, 5), caps[(Math.floor(r * 4) + 1) % 4], x, y + 0.022 * k, z + 0.004, { r: [0, 0, Math.PI], noCast: true }));
  }
  // The pinwheels: two poses shown in turn, which reads as spinning.
  const tints = ['#ffd23f', '#3fb0e8', '#ff7fb0', '#7fd36a', '#ffffff', '#b594ff'];
  const wheels = (turn) => () => {
    const parts = [];
    spots.forEach(([x, y, z, r], i) => {
      const px = x + 0.016;
      const py = y + 0.075;
      const pz = z + 0.006;
      parts.push(box(0.002, 0.07, 0.002, '#e8e0d0', px, py - 0.035, pz, FLAT));
      for (let b = 0; b < 4; b++) {
        const a = turn + (b * Math.PI) / 2 + r;
        parts.push(box(0.012, 0.007, 0.002, tints[(i + b) % tints.length], px + Math.cos(a) * 0.007, py + Math.sin(a) * 0.007, pz + 0.002, { r: [0, 0, a + 0.4], noCast: true }));
      }
    });
    return parts;
  };
  const a = fuse(`tkPinwheels|${L}|${seed}|a`, wheels(0));
  const b = fuse(`tkPinwheels|${L}|${seed}|b`, wheels(Math.PI / 4));
  g.add(a, b);
  // The lantern at one end and the basin at the other.
  const ex = L / 2 + 0.035;
  g.add(cyl(0.012, 0.016, 0.05, 6, T.stone, -ex, 0, 0));
  g.add(blk(0.034, 0.022, 0.034, T.stone, -ex, 0.05, 0));
  g.add(blk(0.018, 0.012, 0.036, lit(), -ex, 0.055, 0, FLAT));
  g.add(P(G.cone(0.034, 0.025, 4), T.stoneDark, -ex, 0.085, 0, { r: [0, Math.PI / 4, 0] }));
  g.add(ball(0.006, T.stoneDark, -ex, 0.1, 0));
  g.add(cyl(0.022, 0.026, 0.026, 7, T.stoneDark, ex, 0, 0));
  g.add(cyl(0.018, 0.018, 0.002, 8, '#8fd0ee', ex, 0.025, 0, FLAT));
  g.add(box(0.04, 0.003, 0.003, '#c9925e', ex - 0.004, 0.03, 0.006, { r: [0, 0.3, 0.2], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    const on = Math.floor(env.t * 7 + ph * 3) % 2 === 0;
    a.visible = on;
    b.visible = !on;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The red-brick station at the east end of the line: three storeys of brick banded in white stone,
 * an arcade, a central pavilion with a clock whose hands move, and an eight-sided domed hall at
 * each end. Along X, `length` long; the front to +z.
 */
export function tkStation({ length = 0.8 } = {}) {
  const g = group();
  const L = mm(length);
  const D = 0.15;
  const H = 0.15;
  const winDark = '#3b3f5c';
  const wings = [[-L / 4 - 0.02, L / 2 - 0.16], [L / 4 + 0.02, L / 2 - 0.16]];
  for (const [cx, len] of wings) {
    const lw = mm(len);
    g.add(blk(lw, H, D - 0.04, T.brick, cx, 0, 0));
    g.add(blk(lw - 0.01, H - 0.01, 0.004, winDark, cx, 0.005, D / 2 - 0.017, FLAT));
    g.add(blk(lw - 0.01, H - 0.01, 0.004, winDark, cx, 0.005, -D / 2 + 0.017, FLAT));
    const holes = openings(lw, Math.max(3, Math.round(lw / 0.032)), 3, { y: 0.018, pitch: 0.045, wide: 0.014, tall: 0.024, kinds: [1, 0, 0], margin: 0.012 });
    for (const s of [1, -1]) {
      const f = P(pierced(lw, H, 0.008, holes), T.brick, cx, 0, s * (D / 2 - 0.01));
      if (s < 0) f.rotation.y = Math.PI;
      g.add(f);
      for (const y of [0.012, 0.058, 0.103]) g.add(box(lw + 0.004, 0.006, 0.006, T.trim, cx, y, s * (D / 2 - 0.004), FLAT));
    }
    g.add(box(lw + 0.008, 0.01, D - 0.005, T.trim, cx, H, 0));
    // The slate roof with dormers.
    g.add(P(ridgeRoof(D - 0.03, lw, 0.05, 0.02), T.slate, cx, H + 0.005, 0, { r: [0, RIGHT, 0] }));
    for (let i = 0; i < 4; i++) {
      const dx = cx + (i - 1.5) * (lw / 4.2);
      g.add(blk(0.016, 0.018, 0.012, T.trim, dx, H + 0.006, D / 2 - 0.035));
      g.add(P(G.cone(0.012, 0.014, 4), T.slate, dx, H + 0.03, D / 2 - 0.035, { r: [0, Math.PI / 4, 0] }));
    }
  }
  // The central pavilion with its clock.
  g.add(blk(0.12, H + 0.04, D, T.brick, 0, 0, 0));
  g.add(blk(0.04, 0.05, 0.004, winDark, 0, 0, D / 2 + 0.001, FLAT));
  g.add(P(G.cyl(0.02, 0.02, 0.04, 3, Math.PI), winDark, 0, 0.05, D / 2 + 0.001, { r: [RIGHT, 0, 0], s: [1, 0.2, 1], noCast: true }));
  for (const y of [0.012, 0.058, 0.103, H + 0.035]) g.add(box(0.124, 0.006, D + 0.004, T.trim, 0, y, 0, FLAT));
  g.add(P(G.cyl(0.026, 0.026, 0.006, 14), T.white, 0, 0.13, D / 2 + 0.002, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.tor(0.026, 0.003, 3, 14), gold(), 0, 0.13, D / 2 + 0.005, FLAT));
  const minute = live(group(0, 0.13, D / 2 + 0.007));
  minute.add(box(0.003, 0.022, 0.002, T.ink, 0, 0.009, 0, FLAT));
  const hour = live(group(0, 0.13, D / 2 + 0.008));
  hour.add(box(0.004, 0.014, 0.002, T.ink, 0, 0.005, 0, FLAT));
  g.add(minute, hour);
  g.add(P(G.cone(0.1, 0.07, 4), T.slate, 0, H + 0.075, 0, { r: [0, Math.PI / 4, 0], s: [0.85, 1, 1.1] }));
  g.add(cyl(0.004, 0.004, 0.03, 4, gold(), 0, H + 0.11, 0));
  // The domed halls at the ends.
  for (const s of [-1, 1]) {
    const x = s * (L / 2 - 0.075);
    const o = { r: [0, Math.PI / 8, 0] };
    g.add(cyl(0.085, 0.09, H + 0.03, 8, T.brick, x, 0, 0, o));
    for (const y of [0.012, 0.058, 0.103, H + 0.025]) g.add(cyl(0.093, 0.093, 0.006, 8, T.trim, x, y, 0, { ...o, noCast: true }));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      g.add(box(0.018, 0.03, 0.004, winDark, x + Math.sin(a) * 0.085, 0.07, Math.cos(a) * 0.085, { r: [0, a, 0], noCast: true }));
      g.add(box(0.016, 0.042, 0.004, winDark, x + Math.sin(a) * 0.085, 0.02, Math.cos(a) * 0.085, { r: [0, a, 0], noCast: true }));
    }
    g.add(P(turned([[0.095, 0], [0.094, 0.03], [0.08, 0.075], [0.055, 0.11], [0.03, 0.128], [0.018, 0.133], [0.018, 0.145], [0, 0.15]], 8), '#66718f', x, H + 0.03, 0, o));
    g.add(P(G.tor(0.08, 0.004, 3, 8), gold(), x, H + 0.08, 0, { r: [RIGHT, 0, Math.PI / 8], noCast: true }));
    g.add(cyl(0.008, 0.012, 0.025, 6, gold(), x, H + 0.175, 0));
    g.add(ball(0.008, gold(), x, H + 0.205, 0));
  }
  // Planters along the front.
  for (let i = 0; i < 5; i++) {
    const x = mm((i - 2) * (L / 5.4));
    if (Math.abs(x) < 0.07) continue;
    g.add(blk(0.04, 0.014, 0.018, T.stone, x, 0, D / 2 + 0.03));
    g.add(ball(0.016, i % 2 ? '#ff7fb0' : T.leaf, x, 0.022, D / 2 + 0.03, { s: [1.3, 0.7, 0.6] }));
  }
  g.userData.tick = (env, ph = 0) => {
    const m = env.t * 0.25 + ph;
    minute.rotation.z = -m;
    hour.rotation.z = -m / 12 - 1.4;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ street life

/** Steam: three puffs as one figure, rising and thinning in a loop. Returns [figure, tick]. */
function steam(key, x, y, z, size = 1) {
  const puffs = ghost(fuse(`tkSteam|${key}|${size}`, () => [0, 1, 2].map((i) => ball(0.012 * size * (1 + i * 0.35), '#ffffff', (i % 2 ? 0.006 : -0.004) * size, i * 0.022 * size, 0, FLAT, 6, 4))));
  puffs.position.set(x, y, z);
  const tick = (env, ph = 0) => {
    const k = ((env.t * 0.7 + ph) % 1 + 1) % 1;
    puffs.position.y = y + k * 0.022 * size;
    puffs.scale.setScalar(1 - k * 0.25);
  };
  return [puffs, tick];
}

/**
 * A street food cart: a wooden counter on two wheels, a little roof, a curtain of cloth strips and
 * red paper lanterns that sway. `kind`: 'ramen' (the cook in his headband, a pot steaming, one of
 * the two on the stools slurping), 'oden' (a pot of skewers in a grid, a cat asleep on the roof
 * twitching its tail), 'taiyaki' (fish-shaped cakes on the griddle, a child waiting with one).
 */
export function tkYatai({ kind = 'ramen', seed = 1 } = {}) {
  const g = group();
  const ticks = [];
  const wood = seed % 2 ? '#a8693e' : '#8a5634';
  const cloth = { ramen: '#2f4c8f', oden: '#e8352f', taiyaki: '#3f8f7a' }[kind] || '#2f4c8f';
  // The cart.
  g.add(blk(0.17, 0.055, 0.07, wood, 0, 0.022, -0.01));
  for (let i = 0; i < 4; i++) g.add(blk(0.004, 0.05, 0.004, '#6b4231', -0.06 + i * 0.04, 0.024, 0.026, FLAT));
  g.add(blk(0.19, 0.007, 0.095, '#d9b07a', 0, 0.077, 0));
  for (const s of [-1, 1]) {
    g.add(P(G.cyl(0.026, 0.026, 0.008, 10), T.ink, s * 0.09, 0.026, -0.01, { r: [0, 0, RIGHT] }));
    g.add(P(G.cyl(0.008, 0.008, 0.01, 6), '#d9b07a', s * 0.09, 0.026, -0.01, { r: [0, 0, RIGHT], noCast: true }));
  }
  for (const [x, z] of [[-0.088, 0.04], [0.088, 0.04], [-0.088, -0.04], [0.088, -0.04]]) g.add(blk(0.007, 0.09, 0.007, wood, x, 0.084, z));
  g.add(P(ridgeRoof(0.12, 0.22, 0.035, 0), DS(kind === 'oden' ? '#7d5a3c' : '#c9573f'), 0, 0.174, 0, { r: [0, RIGHT, 0] }));
  g.add(box(0.22, 0.006, 0.006, T.woodDark, 0, 0.176, 0.06, FLAT));
  // The curtain strips.
  for (let i = 0; i < 5; i++) g.add(blk(0.034, 0.03, 0.002, cloth, -0.072 + i * 0.036, 0.142, 0.062, FLAT));
  g.add(box(0.012, 0.012, 0.003, T.white, 0, 0.16, 0.064, FLAT));
  // The lanterns.
  for (const s of [-1, 1]) {
    const l = live(group(s * 0.1, 0.17, 0.062));
    l.add(box(0.002, 0.012, 0.002, T.ink, 0, -0.006, 0, FLAT));
    l.add(P(turned([[0, -0.05], [0.006, -0.05], [0.014, -0.044], [0.016, -0.032], [0.014, -0.02], [0.006, -0.014], [0, -0.014]], 7), paperLamp('#ff4a33'), 0, 0, 0));
    l.add(cyl(0.007, 0.007, 0.004, 6, T.ink, 0, -0.052, 0, FLAT));
    g.add(l);
    ticks.push((env, ph) => { l.rotation.z = Math.sin(env.t * 1.6 + s + ph) * 0.18; });
  }
  // Stools.
  for (const x of [-0.05, 0.05]) {
    g.add(cyl(0.016, 0.016, 0.006, 8, T.red, x, 0.038, 0.09));
    g.add(cyl(0.004, 0.004, 0.038, 4, '#c3c7d3', x, 0, 0.09, FLAT));
  }
  const sitter = (body, x, extra = []) => fuse(`tkSitter|${body}|${extra.length}`, () => [
    ...personParts(body, { head: SKIN[(seed + 1) % 3], y: 0.02 }),
    ...extra,
  ]);
  if (kind === 'ramen') {
    const cook = fuse('tkRamenCook', () => [
      ...personParts('#ffffff', { head: SKIN[1] }),
      P(G.tor(0.031, 0.006, 4, 9), '#ffffff', 0, 0.132, 0, { r: [RIGHT, 0, 0], noCast: true }),
      blk(0.05, 0.05, 0.004, '#2f4c8f', 0, 0.02, 0.028, FLAT),
    ]);
    cook.position.set(0.02, 0, -0.08);
    g.add(cook);
    ticks.push((env, ph) => { cook.rotation.y = Math.sin(env.t * 0.8 + ph) * 0.5; });
    g.add(cyl(0.028, 0.026, 0.04, 9, '#c3c7d3', -0.05, 0.081, -0.015));
    g.add(cyl(0.025, 0.025, 0.002, 9, '#f2d58a', -0.05, 0.12, -0.015, FLAT));
    const [puff, puffTick] = steam(`ramen${seed}`, -0.05, 0.13, -0.015, 1);
    g.add(puff);
    ticks.push(puffTick);
    for (const x of [-0.05, 0.05]) {
      g.add(P(turned([[0, 0], [0.01, 0], [0.018, 0.012], [0.019, 0.016], [0, 0.016]], 8), T.red, x, 0.081, 0.035));
      g.add(cyl(0.016, 0.016, 0.002, 8, '#f6d27a', x, 0.094, 0.035, FLAT));
      g.add(box(0.03, 0.002, 0.002, '#c9925e', x + 0.01, 0.1, 0.03, { r: [0, 0.3, 0.3], noCast: true }));
    }
    const a = sitter('#e86a3a', -0.05);
    a.position.set(-0.05, 0, 0.1);
    a.rotation.y = Math.PI;
    const b = sitter('#3fae8a', 0.05);
    b.position.set(0.05, 0, 0.1);
    b.rotation.y = Math.PI;
    g.add(a, b);
    // The slurp: noodles from the bowl to her mouth.
    const noodles = live(group(0.05, 0.096, 0.04));
    noodles.add(box(0.008, 0.06, 0.004, '#f6d27a', 0, 0.03, 0, FLAT));
    g.add(noodles);
    ticks.push((env, ph) => {
      const k = (env.t * 0.5 + ph) % 1;
      noodles.scale.y = 0.15 + 0.85 * Math.sin(Math.min(1, k * 1.6) * Math.PI) ** 2;
      noodles.rotation.x = 0.55;
      b.rotation.x = -0.12 * hump(k, 0, 0.6);
    });
  } else if (kind === 'oden') {
    g.add(blk(0.09, 0.02, 0.05, '#c3c7d3', -0.02, 0.081, -0.005));
    g.add(blk(0.084, 0.002, 0.044, '#e9c27a', -0.02, 0.1, -0.005, FLAT));
    const bits = ['#fff3c4', '#c98d5a', '#f2e6d0', '#ffd23f', '#d9a273', '#8a5a3c'];
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        const x = -0.05 + i * 0.02;
        const z = -0.015 + j * 0.02;
        g.add(box(0.002, 0.03, 0.002, '#e8c890', x, 0.115, z, FLAT));
        if ((i + j) % 2) g.add(ball(0.007, bits[(i + j * 3) % 6], x, 0.11, z, FLAT, 5, 4));
        else g.add(P(G.cone(0.009, 0.012, 3), bits[(i + j * 3) % 6], x, 0.108, z, { noCast: true }));
      }
    }
    const [puff, puffTick] = steam(`oden${seed}`, -0.02, 0.12, -0.005, 1.2);
    g.add(puff);
    ticks.push(puffTick);
    for (const x of [0.05, 0.075]) g.add(cyl(0.008, 0.007, 0.022, 6, '#ffffff', x, 0.081, 0.02));
    const a = sitter('#4f5872', 0);
    a.position.set(0.05, 0, 0.1);
    a.rotation.y = Math.PI;
    g.add(a);
    // The cat on the roof: curled up, its tail swishing.
    const cat = fuse('tkRoofCat', () => [
      ball(0.026, '#f2a24a', 0, 0.014, 0, null, 7, 5),
      ball(0.015, '#f2a24a', 0.024, 0.02, 0.01),
      P(G.cone(0.006, 0.01, 3), '#f2a24a', 0.026, 0.036, 0.003, { noCast: true }),
      P(G.cone(0.006, 0.01, 3), '#f2a24a', 0.022, 0.036, 0.018, { noCast: true }),
      box(0.012, 0.002, 0.002, T.ink, 0.034, 0.022, 0.014, FLAT),
    ]);
    cat.position.set(-0.04, 0.2, 0.012);
    cat.rotation.z = -0.32;
    cat.scale.set(1, 0.85, 1);
    g.add(cat);
    const tail = live(group(-0.064, 0.205, 0.012));
    tail.add(box(0.034, 0.008, 0.008, '#e08a3a', -0.017, 0, 0));
    g.add(tail);
    ticks.push((env, ph) => { tail.rotation.y = Math.sin(env.t * 2.2 + ph) * 0.6; tail.rotation.z = -0.32; });
  } else {
    g.add(blk(0.12, 0.012, 0.05, T.ink, -0.01, 0.081, -0.01));
    for (let i = 0; i < 5; i++) {
      const fish = P(G.sph(1, 6, 4), '#e8a54a', -0.055 + i * 0.022, 0.097, -0.01, { s: [0.009, 0.004, 0.014], noCast: true });
      g.add(fish);
      g.add(P(G.cone(0.006, 0.008, 3), '#e8a54a', -0.055 + i * 0.022, 0.097, -0.027, { r: [-RIGHT, 0, 0], noCast: true }));
    }
    const kid = fuse('tkTaiyakiKid', () => [
      ...personParts('#ffd23f', { head: SKIN[0], hat: '#e8352f' }),
      P(G.sph(1, 6, 4), '#e8a54a', 0.02, 0.09, 0.03, { s: [0.008, 0.005, 0.014] }),
    ]);
    kid.position.set(0.06, 0, 0.12);
    kid.scale.setScalar(0.7);
    kid.rotation.y = Math.PI;
    g.add(kid);
    ticks.push((env, ph) => { kid.position.y = Math.abs(Math.sin(env.t * 4 + ph)) * 0.01; });
  }
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

const TAXI = ['#2c3e75', '#ffd23f', '#33a36a', '#f1e8d4', '#1f2230', '#e8573f'];

/** A Tokyo taxi as parts, nose to +z: a boxy saloon with mirrors on its wings and a lamp on its roof. */
function taxiParts(color) {
  const glass = '#7fb8d8';
  const parts = [
    blk(0.06, 0.03, 0.13, color, 0, 0.014, 0),
    blk(0.054, 0.028, 0.068, glass, 0, 0.044, -0.008),
    blk(0.058, 0.005, 0.07, color, 0, 0.072, -0.008),
    blk(0.062, 0.004, 0.132, '#c3c7d3', 0, 0.026, 0, FLAT),
    blk(0.02, 0.014, 0.012, '#fff3c4', 0, 0.077, -0.008),
    blk(0.064, 0.008, 0.006, '#c3c7d3', 0, 0.014, 0.066, FLAT),
    blk(0.064, 0.008, 0.006, '#c3c7d3', 0, 0.014, -0.066, FLAT),
    blk(0.03, 0.016, 0.03, '#ffffff', 0, 0.042, -0.006, FLAT),
  ];
  for (const s of [-1, 1]) {
    parts.push(ball(0.006, glow('#fff6d0', '#ffe08a', 0.6), s * 0.02, 0.032, 0.065, FLAT, 5, 3));
    parts.push(box(0.012, 0.006, 0.004, '#e8352f', s * 0.022, 0.032, -0.066, FLAT));
    parts.push(box(0.003, 0.012, 0.003, T.ink, s * 0.026, 0.05, 0.05, FLAT));
    parts.push(box(0.008, 0.006, 0.003, T.ink, s * 0.028, 0.058, 0.05, FLAT));
    for (const z of [0.042, -0.042]) parts.push(P(G.cyl(0.014, 0.014, 0.01, 8), T.ink, s * 0.03, 0.014, z, { r: [0, 0, RIGHT] }));
  }
  if (color === '#f1e8d4') parts.push(blk(0.062, 0.006, 0.132, '#e8352f', 0, 0.03, 0, FLAT));
  return parts;
}

/**
 * A Tokyo taxi. With `path` ([[x, z], …] from its origin) it drives there and back along it, turning
 * at each end; without, it waits at the kerb with its lamp lit. Colour by `seed`.
 */
export function tkTaxi({ seed = 0, path = null, speed = 0.14 } = {}) {
  const g = group();
  const color = TAXI[Math.abs(seed | 0) % TAXI.length];
  const car = fuse(`tkTaxi|${color}`, () => taxiParts(color));
  g.add(car);
  if (!path || path.length < 2) {
    g.userData.tick = (env, ph = 0) => { car.position.y = Math.abs(Math.sin(env.t * 9 + ph)) * 0.0015; };
    return g;
  }
  const lens = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    lens.push(l);
    total += l;
  }
  const pause = 1.6;
  const run = total / speed;
  const period = 2 * (run + pause);
  const at = (d) => {
    let left = d;
    for (let i = 0; i < lens.length; i++) {
      if (left <= lens[i] || i === lens.length - 1) {
        const k = Math.min(1, left / lens[i]);
        const [ax, az] = path[i];
        const [bx, bz] = path[i + 1];
        return [ax + (bx - ax) * k, az + (bz - az) * k, Math.atan2(bx - ax, bz - az)];
      }
      left -= lens[i];
    }
    return [path[0][0], path[0][1], 0];
  };
  span(g, path.map(([x, z]) => [x, 0.05, z]));
  g.userData.tick = (env) => {
    const u = ((env.t + seed * 3.7) % period + period) % period;
    let x;
    let z;
    let h;
    if (u < run) {
      [x, z, h] = at(smooth(u / run) * total);
    } else if (u < run + pause) {
      [x, z, h] = at(total);
      h += Math.PI * smooth((u - run) / pause);
    } else if (u < 2 * run + pause) {
      [x, z, h] = at((1 - smooth((u - run - pause) / run)) * total);
      h += Math.PI;
    } else {
      [x, z, h] = at(0);
      h += Math.PI + Math.PI * smooth((u - 2 * run - pause) / pause);
    }
    car.position.set(x, 0, z);
    car.rotation.y = h;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A crow, beak to +z, as parts. */
function crowParts() {
  return [
    P(G.sph(1, 6, 4), '#2b2d3f', 0, 0.022, 0, { s: [0.016, 0.016, 0.026] }),
    ball(0.012, '#2b2d3f', 0, 0.04, 0.018),
    P(G.cone(0.005, 0.016, 4), '#3d3f52', 0, 0.04, 0.034, { r: [RIGHT, 0, 0], noCast: true }),
    box(0.014, 0.004, 0.02, '#2b2d3f', 0, 0.022, -0.03, { r: [0.4, 0, 0], noCast: true }),
    ball(0.003, '#ffffff', 0.007, 0.044, 0.024, FLAT, 4, 3),
    ball(0.003, '#ffffff', -0.007, 0.044, 0.024, FLAT, 4, 3),
  ];
}

/**
 * Two concrete poles with cross-arms, insulators and transformer drums, the wires sagging
 * between them and a tangle of cables dropping to the houses; one crow walks along a wire,
 * another on a pole top caws. Along X, `length` between the poles.
 */
export function tkCrowPole({ length = 0.5, seed = 1 } = {}) {
  const g = group();
  const L = mm(length);
  const H = 0.42;
  const pole = '#c9c6cf';
  for (const [x, h] of [[-L / 2, H], [L / 2, H - 0.03]]) {
    g.add(cyl(0.008, 0.012, h, 6, pole, x, 0, 0));
    for (const y of [h - 0.02, h - 0.07]) {
      g.add(box(0.006, 0.006, 0.09, '#8a8794', x, y, 0));
      for (const z of [-0.035, 0, 0.035]) g.add(cyl(0.004, 0.004, 0.01, 5, '#f2f2f2', x, y + 0.003, z, FLAT));
    }
    for (let i = 0; i < 4; i++) g.add(box(0.012, 0.002, 0.004, '#ffd23f', x, 0.03 + i * 0.012, 0.011, FLAT));
  }
  // The transformer drums on the first pole.
  for (const z of [-0.02, 0.02]) g.add(cyl(0.013, 0.013, 0.04, 8, '#a9b6a8', -L / 2 + 0.018, H - 0.16, z));
  g.add(box(0.006, 0.006, 0.06, '#8a8794', -L / 2 + 0.01, H - 0.12, 0, FLAT));
  // The wires.
  const sag = 0.04;
  const wireY = (x, y0, y1) => {
    const k = (x + L / 2) / L;
    return y0 + (y1 - y0) * k - sag * 4 * k * (1 - k);
  };
  const wires = [[H - 0.017, H - 0.047, -0.035], [H - 0.017, H - 0.047, 0.035], [H - 0.067, H - 0.097, 0], [H - 0.067, H - 0.097, 0.035]];
  for (const [y0, y1, z] of wires) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const x = -L / 2 + (i / 8) * L;
      pts.push([mm(x), mm(wireY(x, y0, y1)), z]);
    }
    g.add(P(bar(pts, 0.0018, { sides: 3 }), T.ink, 0, 0, 0, FLAT));
  }
  // A tangle of cables dropping off to the houses behind.
  for (let i = 0; i < 3; i++) {
    g.add(P(bar([[-L / 2, H - 0.12 - i * 0.02, 0], [-L / 2 - 0.04, H - 0.18 - i * 0.03, -0.06], [-L / 2 - 0.05 - i * 0.02, H - 0.2, -0.14]], 0.0016, { sides: 3 }), T.ink, 0, 0, 0, FLAT));
  }
  // The walking crow and the one that caws.
  const walker = fuse('tkCrow', crowParts);
  walker.rotation.y = RIGHT;
  g.add(walker);
  const cawer = live(group(L / 2, H - 0.03 + 0.004, 0));
  const body = fuse('tkCrow', crowParts);
  cawer.add(body);
  g.add(cawer);
  const [y0, y1, wz] = wires[2];
  g.userData.tick = (env, ph = 0) => {
    const u = ((env.t * 0.08 + ph + seed * 0.3) % 1 + 1) % 1;
    const k = 0.2 + 0.6 * (u < 0.5 ? u * 2 : 2 - u * 2);
    const x = -L / 2 + k * L;
    walker.position.set(x, wireY(x, y0, y1) - 0.006 + Math.abs(Math.sin(env.t * 6)) * 0.003, wz);
    walker.rotation.y = u < 0.5 ? RIGHT : -RIGHT;
    const caw = hump((env.t * 0.4 + seed) % 1, 0.1, 0.35);
    body.rotation.x = -caw * 0.6;
    cawer.rotation.y = Math.sin(env.t * 0.3 + seed) * 1.2;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- T: the little scene

let wingGeos = null;

/** The moth's wings: a fore and a hind wing reaching out along +x, flat in XZ. */
function mothWings() {
  if (wingGeos) return wingGeos;
  const flat = (shape) => {
    const g = new THREE.ShapeGeometry(shape, 6);
    g.rotateX(RIGHT);
    return g;
  };
  const fore = new THREE.Shape();
  fore.moveTo(0, 0.02);
  fore.bezierCurveTo(0.06, 0.07, 0.15, 0.09, 0.2, 0.06);
  fore.bezierCurveTo(0.21, 0.02, 0.17, -0.02, 0.1, -0.02);
  fore.bezierCurveTo(0.05, -0.02, 0.02, -0.01, 0, -0.01);
  fore.closePath();
  const band = new THREE.Shape();
  band.moveTo(0.05, 0.035);
  band.bezierCurveTo(0.1, 0.07, 0.16, 0.07, 0.185, 0.05);
  band.bezierCurveTo(0.17, 0.035, 0.12, 0.03, 0.05, 0.02);
  band.closePath();
  const hind = new THREE.Shape();
  hind.moveTo(0, -0.0);
  hind.bezierCurveTo(0.05, 0.0, 0.13, -0.02, 0.13, -0.07);
  hind.bezierCurveTo(0.12, -0.11, 0.06, -0.1, 0.03, -0.07);
  hind.bezierCurveTo(0.01, -0.05, 0, -0.03, 0, -0.02);
  hind.closePath();
  wingGeos = { fore: flat(fore), band: flat(band), hind: flat(hind) };
  return wingGeos;
}

/** One side's wings as parts, reaching to +x from the hinge. */
function wingParts() {
  const w = mothWings();
  return [
    P(w.fore, DS('#ff9a3c'), 0, 0, 0),
    P(w.band, DS('#ffd23f'), 0, 0.002, 0, FLAT),
    P(w.hind, DS('#ffc24a'), 0, -0.001, 0),
    P(G.cyl(0.018, 0.018, 0.002, 10), DS('#3d2b35'), 0.13, 0.003, 0.03, FLAT),
    P(G.cyl(0.011, 0.011, 0.002, 10), DS('#fff6ec'), 0.13, 0.004, 0.03, FLAT),
    P(G.cyl(0.012, 0.012, 0.002, 10), DS('#ff7fb0'), 0.08, 0.001, -0.06, FLAT),
  ];
}

/**
 * Tokyo Tower, the little scene (stand it at the face centre; `tx, tz` is where the tower stands,
 * `px, pz` where the two with cameras wait). A giant moth, round-eyed and friendly, comes gliding
 * in high from the south-east, circles once and settles on the tip of the antenna with its wings
 * spread; the two below snap it, flash after flash. Then it rests there, fanning its wings, and
 * every so often flutters them.
 */
export function tkTowerScene({ tx = -0.45, tz = -0.22, px = 0.25, pz = -0.4 } = {}) {
  const g = group();
  const moth = live(group());
  const bodyParts = () => [
    P(G.sph(1, 8, 6), '#fff3d6', 0, 0, 0.0, { s: [0.024, 0.024, 0.032] }),
    P(G.sph(1, 8, 6), '#ffd9a0', 0, -0.004, -0.05, { s: [0.022, 0.02, 0.04] }),
    P(G.tor(0.018, 0.004, 4, 10), '#e8823a', 0, -0.004, -0.04, { noCast: true }),
    P(G.tor(0.015, 0.004, 4, 10), '#e8823a', 0, -0.004, -0.066, { noCast: true }),
    ball(0.019, '#fff3d6', 0, 0.004, 0.036, null, 8, 6),
    ball(0.009, glow('#5fd0ff', '#2fa8ff', 0.5), 0.012, 0.01, 0.046, FLAT, 6, 4),
    ball(0.009, glow('#5fd0ff', '#2fa8ff', 0.5), -0.012, 0.01, 0.046, FLAT, 6, 4),
    ball(0.003, '#ffffff', 0.014, 0.015, 0.053, FLAT, 4, 3),
    ball(0.003, '#ffffff', -0.01, 0.015, 0.053, FLAT, 4, 3),
    P(bar([[0.006, 0.018, 0.045], [0.02, 0.05, 0.06], [0.04, 0.06, 0.05]], 0.0025), '#e8823a', 0, 0, 0, FLAT),
    P(bar([[-0.006, 0.018, 0.045], [-0.02, 0.05, 0.06], [-0.04, 0.06, 0.05]], 0.0025), '#e8823a', 0, 0, 0, FLAT),
    ...[-1, 1].flatMap((s) => [0.012, -0.004].map((z) => box(0.003, 0.03, 0.003, '#8a5a3c', s * 0.012, -0.022, z, { r: [0, 0, s * 0.4], noCast: true }))),
  ];
  moth.add(fuse('tkMothBody', bodyParts));
  const wings = [-1, 1].map((s) => {
    const w = live(group(s * 0.016, 0.008, 0.0));
    const parts = fuse('tkMothWing', wingParts);
    if (s < 0) parts.scale.x = -1;
    w.add(parts);
    moth.add(w);
    return [w, s];
  });
  g.add(ghost(moth));
  // The two with cameras.
  const snappers = [[px, pz, '#ff8fb0', 0], [px + 0.09, pz + 0.03, '#3fae8a', 1]].map(([x, z, body, i]) => {
    const who = fuse(`tkSnapper|${body}`, () => [
      ...personParts(body, { head: SKIN[i + 1], hat: i ? null : '#ffd23f' }),
      i ? box(0.04, 0.018, 0.03, '#ffd23f', 0, 0.06, -0.026, FLAT) : box(0.03, 0.04, 0.008, '#e8352f', 0, 0.06, -0.022, FLAT),
    ]);
    who.position.set(x, 0, z);
    who.rotation.y = Math.atan2(tx - x, tz - z);
    g.add(who);
    const arm = live(group(0.024, 0.1, 0));
    arm.add(box(0.008, 0.045, 0.008, body, 0, -0.022, 0, FLAT));
    arm.add(box(0.02, 0.014, 0.012, T.ink, 0, -0.048, 0, FLAT));
    const flash = live(ball(0.012, glow('#ffffff', '#ffffff', 1.2), 0, -0.05, 0.01, FLAT));
    arm.add(flash);
    who.add(arm);
    return [arm, flash, i];
  });
  span(g, [[-1, 0, -1], [1, 1.7, 1]]);

  // The flight: a curve from high in the south-east, round, and down onto the tip.
  const TIP = 1.345;
  const REST = TIP + 0.048;
  const p0 = [0.9, 1.55, 0.85];
  const p1 = [tx + 0.75, 1.75, tz - 0.55];
  const p2 = [tx - 0.15, 1.62, tz + 0.15];
  const p3 = [tx, REST, tz];
  const bez = (k, i) => {
    const m = 1 - k;
    return m * m * m * p0[i] + 3 * m * m * k * p1[i] + 3 * m * k * k * p2[i] + k * k * k * p3[i];
  };
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    let flap;
    let heading = 0;
    if (s < 0.4) {
      moth.visible = false;
      flap = 0;
    } else if (s < 6) {
      moth.visible = true;
      const k = easeOut((s - 0.4) / 5.6);
      const x = bez(k, 0);
      const y = bez(k, 1);
      const z = bez(k, 2);
      const k2 = Math.min(1, k + 0.02);
      heading = Math.atan2(bez(k2, 0) - x, bez(k2, 2) - z);
      moth.position.set(x, y + Math.sin(s * 5) * 0.01 * (1 - k), z);
      moth.rotation.set(0.15 * (1 - k), heading, Math.sin(s * 1.3) * 0.15 * (1 - k));
      flap = Math.sin(s * 9) * 0.6 * (1 - k * 0.6);
    } else {
      moth.visible = true;
      const end = Math.atan2(p3[0] - bez(0.98, 0), p3[2] - bez(0.98, 2));
      const turn = smooth((s - 6) / 2.5);
      heading = lerp(end, 0, turn);
      moth.position.set(p3[0], p3[1], p3[2]);
      moth.rotation.set(0, heading, 0);
      const flutter = hump((s - 6) % 9, 5.5, 7);
      flap = 0.12 + Math.sin(env.t * 1.4 + ph) * 0.18 * (1 - turn * 0.4) + flutter * Math.sin(env.t * 12) * 0.35;
    }
    for (const [w, sd] of wings) w.rotation.z = sd * flap;
    for (const [arm, flash, i] of snappers) {
      const up = s < 0 ? 0 : smooth((s - 2 - i * 0.4) / 0.8);
      arm.rotation.x = -0.3 - up * 2.2;
      flash.visible = up > 0.9 && Math.floor(env.t * 3 + i * 1.7) % 4 === 0 && s < 14;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: Shibuya Crossing

const SQ = 0.36; // half the side of the scramble's square of asphalt
const WALK = 0.29; // where the four straight crossings run, from the middle

/**
 * The scramble's ground: a square of asphalt where the two avenues cross, zebra stripes along its
 * four sides and corner to corner both ways, stop lines on the four arms, and kerb stones at the
 * corners. Stand it at the face centre.
 */
export function tkScramble() {
  const g = group();
  const Y = 0.012;
  g.add(blk(SQ * 2, Y, SQ * 2, T.asphalt, 0, 0, 0));
  const stripe = '#fbf8f2';
  // The four straight crossings: bars across the way you walk.
  const n = 15;
  for (let i = 0; i < n; i++) {
    const u = mm(-SQ + 0.035 + (i * (SQ * 2 - 0.07)) / (n - 1));
    if (Math.abs(u) > SQ - 0.1) continue;
    for (const s of [-1, 1]) {
      g.add(blk(0.022, 0.0025, 0.1, stripe, u, Y, s * WALK, FLAT));
      g.add(blk(0.1, 0.0025, 0.022, stripe, s * WALK, Y, u, FLAT));
    }
  }
  // Corner to corner, both ways, a hair higher each so that they never share a plane.
  const m = 20;
  for (const [k, lift] of [[1, 0.0008], [-1, 0.0016]]) {
    for (let i = 0; i < m; i++) {
      const t = -SQ + 0.06 + (i * (SQ * 2 - 0.12)) / (m - 1);
      if (Math.abs(t) < 0.03) continue;
      g.add(blk(0.1, 0.0025, 0.022, stripe, mm(t), Y + lift, mm(k * t), { r: [0, k * Math.PI / 4, 0], noCast: true }));
    }
  }
  // Stop lines on the arms, and the kerb stones round the four corners.
  for (const [x, z, w, d] of [[0, -SQ - 0.03, 0.2, 0.012], [0, SQ + 0.03, 0.2, 0.012], [-SQ - 0.03, 0, 0.012, 0.2], [SQ + 0.03, 0, 0.012, 0.2]]) {
    g.add(blk(w, 0.003, d, stripe, x, 0.008, z, FLAT));
  }
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.add(blk(0.25, 0.014, 0.012, '#c3c7d3', sx * (SQ - 0.125 + 0.24), 0, sz * (SQ + 0.006)));
    g.add(blk(0.012, 0.014, 0.25, '#c3c7d3', sx * (SQ + 0.006), 0, sz * (SQ - 0.125 + 0.24)));
  }
  return g;
}

/**
 * Who crosses where: six little groups of three, each from one corner to another (the four sides
 * and the two diagonals), back the other way next round. [startX, startZ, endX, endZ, delay, speed]
 * for the leader; the file trails 0.08 apart behind.
 */
const CROSSERS = [
  [-0.46, -WALK, 0.62, -WALK, 1.2, 0.17],
  [0.46, WALK, -0.62, WALK, 0.8, 0.183],
  [-WALK, 0.46, -WALK, -0.62, 0.76, 0.15],
  [WALK, -0.46, WALK, 0.62, 1.16, 0.174],
  [-0.44, -0.44, 0.56, 0.56, 0, 0.248],
  [0.44, -0.44, -0.56, 0.56, 2.8, 0.24],
];
const FILE = [0, 0.08, 0.16];
const ROUND = 14; // seconds from one green to the next
const GREEN = [1, 12.5]; // when, in a round, the walkers' lights are green
const CROWD_S = 1.1; // the walkers' scale: big enough to read at game distance

/**
 * Where crosser group i stands at `s` seconds after the face was finished: its middle's x, z and
 * heading, and whether it walks. Out and back in alternate rounds; before the first, at the start.
 */
function crosserAt(i, s, out = {}) {
  const [ax, az, bx, bz, delay, v] = CROSSERS[i];
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const ux = dx / len;
  const uz = dz / len;
  let d = 0;
  let back = false;
  out.walking = false;
  if (s >= 0) {
    const round = Math.floor(s / ROUND);
    const t = s - round * ROUND - GREEN[0] - 0.4 - delay;
    const k = clamp01(t / (len / v));
    out.walking = k > 0 && k < 1;
    back = round % 2 === 1;
    d = back ? len * (1 - k) : len * k;
  }
  // The group's middle stands a file's half-length behind the leader (the figure is at CROWD_S).
  out.x = ax + ux * (d - FILE[1] * CROWD_S);
  out.z = az + uz * (d - FILE[1] * CROWD_S);
  out.heading = Math.atan2(ux, uz) + (back ? Math.PI : 0);
  out.ux = ux;
  out.uz = uz;
  return out;
}

const CROWD_COATS = ['#3a4a7a', '#e86a3a', '#f2ede2', '#2b2733', '#7b4fb8', '#3fae8a', '#c9573f', '#ffd23f'];
const CROWD_BRELLAS = ['#ff5a7a', '#3fb0e8', '#ffd23f', '#ffffff', '#7fd36a', '#ff8a3c', '#b594ff', '#e8352f', '#2f4c8f'];

/**
 * Shibuya Crossing, the little scene (stand it at the face centre). The lights at the four corners
 * stand red for the cars; when the face is finished every walker's light turns green at once and
 * six little files of people under umbrellas set off together, along all four sides and corner to
 * corner, weaving past each other in the middle, and wait on the far kerb. Then round after round,
 * there and back again.
 */
export function tkScrambleScene() {
  const g = group();
  // The signal posts: a post with a box for the walkers on each corner.
  const posts = [[-0.4, -0.17, RIGHT], [0.17, -0.4, Math.PI], [0.4, 0.17, -RIGHT], [-0.17, 0.4, 0]];
  for (const [x, z, ry] of posts) {
    g.add(cyl(0.005, 0.006, 0.17, 6, '#8a8794', x, 0, z));
    const head = group(x, 0.13, z);
    head.rotation.y = ry;
    head.add(blk(0.026, 0.05, 0.016, '#3d3f52', 0, 0, 0.012));
    head.add(box(0.016, 0.014, 0.004, '#5a3434', 0, 0.036, 0.021, FLAT));
    head.add(box(0.016, 0.014, 0.004, '#2f4a3c', 0, 0.014, 0.021, FLAT));
    head.add(box(0.03, 0.004, 0.012, '#3d3f52', 0, 0.052, 0.018, FLAT));
    g.add(head);
    // A box for the cars too, round the corner.
    const car = group(x, 0.15, z);
    car.rotation.y = ry + RIGHT;
    car.add(blk(0.05, 0.018, 0.014, '#3d3f52', 0, 0, 0.01));
    for (const [k, c] of [[-1, '#2f4a3c'], [0, '#5a5434'], [1, '#e8352f']]) car.add(ball(0.006, c === '#e8352f' ? glow('#ff3b30', '#ff1a10', 0.6) : c, k * 0.015, 0.009, 0.018, FLAT, 5, 3));
    g.add(car);
  }
  const lamps = (color, emissive, dy) => live(fuse(`tkWalkLamp|${color}`, () => posts.map(([x, z, ry]) => {
    const m = box(0.016, 0.014, 0.004, glow(color, emissive, 1), x + Math.sin(ry) * 0.0225, 0.13 + dy, z + Math.cos(ry) * 0.0225, { r: [0, ry, 0], noCast: true });
    return m;
  })));
  const red = lamps('#ff4a3c', '#ff2a1a', 0.036);
  const green = lamps('#5dff9a', '#2adf6a', 0.014);
  g.add(red, green);
  // The crowd: six files of three under umbrellas.
  const groups = CROSSERS.map((_, i) => {
    const fig = ghost(fuse(`tkCrossers|${i}`, () => FILE.flatMap((off, j) => {
      const k = i * 3 + j;
      return umbrellaParts(CROWD_COATS[k % CROWD_COATS.length], CROWD_BRELLAS[(k * 5) % CROWD_BRELLAS.length], {
        head: SKIN[k % 3], x: 0, z: mm(FILE[1] - off), k: 0.75,
      });
    })));
    fig.scale.setScalar(CROWD_S);
    g.add(fig);
    return fig;
  });
  const at = {};
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const r = s < 0 ? -1 : s % ROUND;
    const go = r >= GREEN[0] && r < GREEN[1];
    const blink = go && r > GREEN[1] - 1.5 && Math.floor(r * 4) % 2 === 0;
    green.visible = go && !blink;
    red.visible = !go;
    groups.forEach((fig, i) => {
      crosserAt(i, s, at);
      fig.position.set(at.x, at.walking ? Math.abs(Math.sin(env.t * 10 + i)) * 0.006 : 0, at.z);
      fig.rotation.y = at.heading + (at.walking ? Math.sin(env.t * 10 + i) * 0.04 : Math.sin(env.t * 0.7 + i * 2 + ph) * 0.12);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
/** For checking: where each walker of the scene stands at s (an array of [x, z]). */
tkScrambleScene.walkers = (s) => CROSSERS.flatMap((_, i) => {
  const at = crosserAt(i, s);
  const c = Math.cos(at.heading);
  const n = Math.sin(at.heading);
  return FILE.map((off) => {
    const lz = (FILE[1] - off) * CROWD_S;
    return [at.x + n * lz, at.z + c * lz];
  });
});

/** A sitting Akita as parts, looking toward +z: in bronze for the statue, or in his own coat. */
function akitaParts(coat, dark, belly) {
  return [
    P(G.sph(1, 7, 5), coat, 0, 0.03, -0.02, { s: [0.03, 0.03, 0.036] }),
    P(G.sph(1, 7, 5), coat, 0, 0.06, 0.008, { s: [0.024, 0.036, 0.024], r: [-0.3, 0, 0] }),
    P(G.sph(1, 6, 4), belly, 0, 0.055, 0.024, { s: [0.016, 0.026, 0.01] }),
    ball(0.024, coat, 0, 0.1, 0.018, null, 7, 5),
    P(G.box(0.022, 0.016, 0.024), belly, 0, 0.093, 0.04),
    ball(0.005, T.ink, 0, 0.1, 0.053, FLAT, 4, 3),
    ...[-1, 1].map((s) => P(G.cone(0.009, 0.02, 4), dark, s * 0.012, 0.126, 0.012, { r: [0, 0, -s * 0.2] })),
    ...[-1, 1].map((s) => ball(0.0035, T.ink, s * 0.009, 0.108, 0.039, FLAT, 4, 3)),
    ...[-1, 1].map((s) => blk(0.011, 0.05, 0.011, coat, s * 0.012, 0, 0.022)),
    ...[-1, 1].map((s) => P(G.sph(1, 5, 4), coat, s * 0.022, 0.014, -0.004, { s: [0.01, 0.012, 0.022] })),
    P(G.tor(0.014, 0.006, 4, 8, Math.PI * 1.5), dark, 0, 0.055, -0.05, { r: [0, RIGHT, 0] }),
  ];
}

/** The same dog standing, nose toward +z, for the walk and the jump. */
function akitaStanding(coat, dark, belly) {
  return [
    P(G.sph(1, 7, 5), coat, 0, 0.06, 0, { s: [0.026, 0.026, 0.05] }),
    P(G.sph(1, 6, 4), belly, 0, 0.05, 0.01, { s: [0.016, 0.014, 0.03] }),
    ball(0.023, coat, 0, 0.09, 0.05, null, 7, 5),
    P(G.box(0.02, 0.016, 0.024), belly, 0, 0.082, 0.072),
    ball(0.005, T.ink, 0, 0.088, 0.085, FLAT, 4, 3),
    ...[-1, 1].map((s) => P(G.cone(0.009, 0.02, 4), dark, s * 0.012, 0.115, 0.044, { r: [0, 0, -s * 0.2] })),
    ...[-1, 1].map((s) => ball(0.0035, T.ink, s * 0.009, 0.097, 0.07, FLAT, 4, 3)),
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => blk(0.011, 0.045, 0.011, coat, sx * 0.013, 0, sz * 0.03)),
    P(G.tor(0.014, 0.006, 4, 8, Math.PI * 1.5), dark, 0, 0.09, -0.045, { r: [0, RIGHT, 0] }),
  ];
}

/**
 * The Hachiko square: the faithful dog in bronze on his granite plinth, an old green tram car on a
 * few yards of track, flower tubs, a bench. When the face is finished his master steps out of the
 * green car in coat and bowler hat; the bronze turns to a living dog who stands, wags, leaps down
 * and greets him in bounds, then sits at his feet; every few seconds the master bends to pat him.
 * Stand it with the plinth to the north-east.
 */
export function tkHachikoSquare() {
  const g = group();
  // The green car on its track.
  const car = group(-0.08, 0, 0.12);
  car.add(blk(0.4, 0.008, 0.07, '#8a7a6a', 0, 0, 0));
  for (const z of [-0.022, 0.022]) car.add(blk(0.4, 0.006, 0.006, '#8a8794', 0, 0.008, z, FLAT));
  for (const x of [-0.2, 0.2]) car.add(blk(0.012, 0.03, 0.06, '#e8352f', x, 0.008, 0));
  const body = '#5fae58';
  car.add(blk(0.34, 0.02, 0.085, '#3d3f52', 0, 0.014, 0));
  car.add(blk(0.33, 0.04, 0.09, body, 0, 0.034, 0));
  car.add(blk(0.332, 0.008, 0.092, '#f2e6c8', 0, 0.06, 0, FLAT));
  car.add(blk(0.33, 0.03, 0.09, '#cfe8c0', 0, 0.068, 0));
  car.add(P(G.cyl(0.05, 0.05, 0.33, 10, Math.PI), body, 0, 0.098, 0, { r: [0, 0, RIGHT], s: [1, 1, 0.92] }));
  car.rotation.y = 0;
  for (let i = 0; i < 7; i++) {
    const x = -0.135 + i * 0.045;
    for (const z of [0.0455, -0.0455]) car.add(box(0.03, 0.022, 0.003, '#3b5f7a', x, 0.083, z, FLAT));
  }
  for (const s of [-1, 1]) {
    car.add(box(0.004, 0.024, 0.07, '#3b5f7a', s * 0.166, 0.085, 0, FLAT));
    car.add(ball(0.007, glow('#fff6d0', '#ffe08a', 0.5), s * 0.167, 0.05, 0, FLAT, 5, 3));
  }
  car.add(box(0.036, 0.06, 0.004, '#3d3f52', 0.08, 0.044, -0.046, FLAT));
  car.add(cyl(0.004, 0.004, 0.04, 4, '#3d3f52', 0.05, 0.14, 0));
  const door = live(box(0.034, 0.058, 0.004, '#4f9a4a', 0.08, 0.044, -0.0495, FLAT));
  car.add(door);
  g.add(car);
  // The plinth and the flower tubs, the bench.
  const PX = 0.17;
  const PZ = -0.06;
  g.add(blk(0.11, 0.014, 0.09, T.stoneDark, PX, 0, PZ));
  g.add(blk(0.085, 0.06, 0.07, '#a9a4b4', PX, 0.014, PZ));
  g.add(blk(0.095, 0.008, 0.08, T.stoneDark, PX, 0.074, PZ));
  for (const [x, z, c] of [[0.02, -0.12, '#ff7fb0'], [0.3, 0.02, '#ffd23f'], [0.3, -0.15, '#b594ff']]) {
    g.add(cyl(0.024, 0.02, 0.026, 8, '#c9925e', x, 0, z));
    g.add(ball(0.024, '#3fb85a', x, 0.034, z, { s: [1, 0.6, 1] }));
    g.add(ball(0.007, c, x + 0.008, 0.044, z, FLAT, 4, 3));
    g.add(ball(0.007, c, x - 0.01, 0.042, z + 0.006, FLAT, 4, 3));
  }
  g.add(blk(0.1, 0.006, 0.026, '#c9925e', -0.12, 0.03, -0.1));
  for (const x of [-0.16, -0.08]) g.add(blk(0.006, 0.03, 0.022, T.ink, x, 0, -0.1, FLAT));
  g.add(blk(0.1, 0.022, 0.005, '#c9925e', -0.12, 0.036, -0.113));
  // The dog three ways: the bronze, the living one sitting, the living one on his feet.
  const facing = -2.3;
  const bronze = fuse('tkHachikoBronze', () => akitaParts('#7d6a4a', '#5d4c34', '#8f7c5a'));
  const sitting = fuse('tkHachikoSit', () => akitaParts(T.akita, T.akitaDark, '#fff6ec'));
  const standing = fuse('tkHachikoStand', () => akitaStanding(T.akita, T.akitaDark, '#fff6ec'));
  for (const d of [bronze, sitting, standing]) {
    d.scale.setScalar(0.9);
    g.add(ghost(d));
  }
  const tail = live(group());
  tail.add(P(G.tor(0.012, 0.005, 4, 8, Math.PI * 1.4), T.akitaDark, 0, 0, 0, { r: [0, RIGHT, 0] }));
  g.add(tail);
  // The master.
  const master = ghost(fuse('tkMaster', () => [
    ...personParts('#5a5f74', { head: SKIN[0] }),
    cyl(0.03, 0.03, 0.004, 9, '#2b2733', 0, 0.148, 0, FLAT),
    cyl(0.02, 0.022, 0.022, 8, '#2b2733', 0, 0.15, 0),
    box(0.008, 0.03, 0.004, '#e8352f', 0, 0.08, 0.026, FLAT),
    box(0.03, 0.024, 0.01, '#6b4231', 0.03, 0.04, 0, FLAT),
  ]));
  g.add(master);
  const arm = live(group(-0.026, 0.1, 0));
  arm.add(box(0.008, 0.045, 0.008, '#5a5f74', 0, -0.022, 0, FLAT));
  master.add(arm);
  span(g, [[-0.3, 0, -0.2], [0.35, 0.2, 0.2]]);
  // Where he walks: out of the door (the car's north side) to the plinth's south-west.
  const DOOR = [0.0, 0.03];
  const STAND = [0.06, 0.0];
  const GROUND = [0.17, 0.045];
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    door.position.x = 0.08 + 0.034 * (s < 0 ? 0 : smooth(s / 0.4) * (1 - smooth((s - 1.4) / 0.4)));
    // ---- the master
    if (s < 0.5) {
      master.visible = false;
    } else {
      master.visible = true;
      const k = smooth((s - 0.5) / 2.6);
      master.position.set(lerp(DOOR[0], STAND[0], k), Math.abs(Math.sin(s * 9)) * 0.006 * (k > 0 && k < 1 ? 1 : 0), lerp(DOOR[1], STAND[1], k));
      master.rotation.set(0, k < 1 ? Math.atan2(STAND[0] - DOOR[0], STAND[1] - DOOR[1]) : Math.atan2(GROUND[0] - STAND[0], GROUND[1] - STAND[1]), 0);
      const bend = s > 7 ? hump((s - 7) % 5, 0.5, 2.5) : hump(s, 5, 6.8);
      master.rotation.x = bend * 0.35;
      arm.rotation.x = -0.2 - bend * 1.3 - (s > 3 && s < 4.5 ? hump(s, 3, 4.5) * 2.4 : 0);
      arm.rotation.z = s > 3 && s < 4.5 ? Math.sin(env.t * 10) * 0.3 : 0;
    }
    // ---- the dog: bronze, then alive on the plinth, the leap, the greeting, sitting at his feet
    const alive = s >= 2.6;
    const top = 0.082;
    bronze.visible = !alive;
    let where;
    let pose;
    let y = top;
    let face = facing;
    if (s < 3.8) {
      where = [PX, PZ];
      pose = s < 3.2 ? 'sit' : 'stand';
    } else if (s < 4.5) {
      const k = (s - 3.8) / 0.7;
      where = [lerp(PX, GROUND[0], k), lerp(PZ, GROUND[1], k)];
      y = lerp(top, 0, k) + Math.sin(k * Math.PI) * 0.06;
      pose = 'stand';
      face = Math.atan2(GROUND[0] - PX, GROUND[1] - PZ);
    } else if (s < 7) {
      where = GROUND;
      y = Math.abs(Math.sin((s - 4.5) * 5)) * 0.03 * (1 - smooth((s - 6.2) / 0.8));
      pose = 'stand';
      face = Math.atan2(STAND[0] - GROUND[0], STAND[1] - GROUND[1]);
    } else {
      where = GROUND;
      y = 0;
      pose = 'sit';
      face = Math.atan2(STAND[0] - GROUND[0], STAND[1] - GROUND[1]);
    }
    if (!alive) pose = 'bronze';
    for (const [d, name] of [[bronze, 'bronze'], [sitting, 'sit'], [standing, 'stand']]) {
      d.visible = pose === name;
      d.position.set(where[0], y, where[1]);
      d.rotation.y = face;
    }
    // The tail: on his back, wagging hard while he greets.
    tail.visible = alive;
    const wag = s < 7 ? 14 : 6;
    const back = pose === 'sit' ? [-0.05, 0.055] : [-0.045, 0.09];
    tail.position.set(where[0] + Math.sin(face) * back[0] * 0.9, y + back[1] * 0.9, where[1] + Math.cos(face) * back[0] * 0.9);
    tail.rotation.set(0, face + Math.sin(env.t * wag + ph) * 0.5, 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- picture screens

/** The pictures a big screen cycles through: flat shapes in the XY plane, w × h. */
function screenPictures(w, h) {
  const z = 0.002;
  const pics = [];
  // A big cat face.
  pics.push(() => [
    box(w, h, 0.002, glow('#3fb0e8', '#2f90d8', 0.5), 0, 0, 0, FLAT),
    P(G.cyl(h * 0.34, h * 0.34, 0.002, 12), glow('#ffb04a', '#ff9a3c', 0.6), 0, -h * 0.04, z, { r: [RIGHT, 0, 0], noCast: true }),
    ...[-1, 1].map((s) => P(G.cone(h * 0.12, h * 0.2, 3), glow('#ffb04a', '#ff9a3c', 0.6), s * h * 0.2, h * 0.3, z, { s: [1, 1, 0.05], noCast: true })),
    ...[-1, 1].map((s) => ball(h * 0.045, T.ink, s * h * 0.12, h * 0.02, z * 2, FLAT, 5, 3)),
    ball(h * 0.03, '#ff7fb0', 0, -h * 0.08, z * 2, FLAT, 5, 3),
  ]);
  // A fish leaping.
  pics.push(() => [
    box(w, h, 0.002, glow('#ff8fb5', '#ff6f9f', 0.5), 0, 0, 0, FLAT),
    P(G.sph(1, 8, 5), glow('#ffffff', '#dff4ff', 0.5), -w * 0.05, 0, z, { s: [w * 0.26, h * 0.2, 0.002], r: [0, 0, 0.3], noCast: true }),
    P(G.cone(h * 0.16, h * 0.18, 3), glow('#ffffff', '#dff4ff', 0.5), w * 0.24, h * 0.1, z, { r: [0, 0, -RIGHT + 0.3], s: [1, 1, 0.05], noCast: true }),
    ball(h * 0.035, T.ink, -w * 0.2, -h * 0.02, z * 2, FLAT, 5, 3),
    ...[0, 1, 2].map((i) => ball(h * (0.04 + i * 0.015), glow('#dff4ff', '#bfe9fb', 0.6), -w * 0.36 + i * 0.03, h * (0.18 + i * 0.08), z, FLAT, 5, 3)),
  ]);
  // A heart among sparkles.
  pics.push(() => [
    box(w, h, 0.002, glow('#ffd23f', '#ffb000', 0.5), 0, 0, 0, FLAT),
    P(heartGeo(), glow('#e8352f', '#ff1a10', 0.5), 0, 0, z, { s: [h * 0.6, h * 0.6, 0.01], noCast: true }),
    ...[[-0.36, 0.3], [0.36, -0.25], [0.3, 0.32], [-0.3, -0.3]].map(([x, y]) => ball(h * 0.04, glow('#ffffff', '#ffffff', 0.8), x * w, y * h, z, FLAT, 4, 3)),
  ]);
  // A wave and a sun.
  pics.push(() => [
    box(w, h, 0.002, glow('#7fd36a', '#4fc05a', 0.45), 0, 0, 0, FLAT),
    P(G.cyl(h * 0.2, h * 0.2, 0.002, 12), glow('#fff6d0', '#ffe08a', 0.8), w * 0.22, h * 0.15, z, { r: [RIGHT, 0, 0], noCast: true }),
    ...[0, 1, 2, 3].map((i) => P(G.cyl(h * 0.14, h * 0.14, 0.002, 10, Math.PI), glow('#2f4c8f', '#2f4c8f', 0.4), -w * 0.33 + i * w * 0.2, -h * 0.28, z, { r: [RIGHT, 0, 0], noCast: true })),
  ]);
  return pics;
}

/** A big screen w × h on the front of a building, its pictures turning every few seconds. */
function bigScreen(g, key, w, h, x, y, z, ry = 0, every = 3.2) {
  const holder = group(x, y, z);
  holder.rotation.y = ry;
  holder.add(box(w + 0.012, h + 0.012, 0.008, '#2b2733', 0, 0, -0.005));
  const pics = screenPictures(w, h).map((make, i) => {
    const pic = live(fuse(`tkScreen|${key}|${w}|${h}|${i}`, make));
    holder.add(pic);
    return pic;
  });
  g.add(holder);
  return (env, ph = 0) => {
    const n = Math.floor((env.t + ph * 3) / every) % pics.length;
    pics.forEach((p, i) => { p.visible = i === n; });
  };
}

/** A row of shop fronts at the foot of a tower: glass, awnings in stripes, a little sign of colour. */
function shopFronts(g, w, z, y = 0, seed = 0) {
  const tints = ['#ff8fb5', '#ffd23f', '#3fb0e8', '#7fd36a', '#ff8a3c'];
  const n = Math.max(2, Math.round(w / 0.07));
  for (let i = 0; i < n; i++) {
    const x = mm(-w / 2 + (i + 0.5) * (w / n));
    g.add(blk(w / n - 0.008, 0.04, 0.004, glow('#c8eeff', '#8fd8ff', 0.25), x, y + 0.004, z + 0.002, FLAT));
    g.add(P(G.box(mm(w / n - 0.006), 0.004, 0.026), tints[(i + seed) % tints.length], x, y + 0.05, z + 0.012, { r: [0.35, 0, 0] }));
  }
}

/**
 * The towers of Shibuya, each a different shape by `seed`: 0 a round silver tower with a tall fin
 * in front carrying a picture banner; 1 a glass block whose whole front is one great screen of
 * changing pictures; 2 the tall new tower in stepped glass with fins, an open deck on top with
 * people at the rail, a screen low on its side; 3 a narrow building hung with a stack of lit signs
 * of colour and little balconies, lanterns along its foot. Front to +z.
 */
export function tkScreenTower({ seed = 0 } = {}) {
  const g = group();
  const ticks = [];
  const glass = glow('#bfe6f5', '#8fd0ec', 0.18);
  const kind = Math.abs(seed | 0) % 4;
  if (kind === 0) {
    g.add(blk(0.26, 0.06, 0.24, T.concrete, 0, 0, 0));
    shopFronts(g, 0.24, 0.12, 0, 1);
    g.add(cyl(0.1, 0.1, 0.48, 12, '#e8ebf2', 0, 0.06, -0.01));
    for (let i = 0; i < 7; i++) g.add(cyl(0.102, 0.102, 0.03, 12, glass, 0, 0.09 + i * 0.062, -0.01, FLAT));
    g.add(cyl(0.085, 0.1, 0.02, 12, T.concreteShade, 0, 0.54, -0.01));
    g.add(cyl(0.004, 0.004, 0.1, 4, '#8a8794', 0.04, 0.56, -0.03, FLAT));
    // The fin and its banner.
    g.add(blk(0.05, 0.66, 0.05, '#c3c7d3', 0, 0, 0.1));
    const bands = ['#ff5a7a', '#ffd23f', '#3fb0e8', '#7fd36a', '#b594ff'];
    const banner = (shift) => () => bands.map((_, i) => box(0.036, 0.075, 0.004, glow(bands[(i + shift) % 5], bands[(i + shift) % 5], 0.5), 0, 0.2 + i * 0.08, 0.127, FLAT));
    const a = live(fuse('tkBanner|0', banner(0)));
    const b = live(fuse('tkBanner|1', banner(2)));
    g.add(a, b);
    ticks.push((env, ph) => { const on = Math.floor(env.t / 2 + ph) % 2 === 0; a.visible = on; b.visible = !on; });
  } else if (kind === 1) {
    g.add(blk(0.3, 0.36, 0.22, '#cfd6e4', 0, 0, 0));
    for (let i = 0; i < 8; i++) g.add(blk(0.006, 0.36, 0.226, '#e8ebf2', -0.15 + 0.003 + i * (0.294 / 7), 0, 0, FLAT));
    for (let i = 1; i < 6; i++) g.add(blk(0.304, 0.004, 0.226, '#e8ebf2', 0, i * 0.06, 0, FLAT));
    g.add(blk(0.296, 0.07, 0.006, glass, 0, 0.0, 0.11, FLAT));
    shopFronts(g, 0.28, 0.113, 0, 3);
    ticks.push(bigScreen(g, 'qf', 0.26, 0.2, 0, 0.22, 0.118));
    g.add(blk(0.31, 0.016, 0.23, T.concreteShade, 0, 0.36, 0));
    g.add(blk(0.08, 0.04, 0.06, '#c3c7d3', -0.07, 0.376, -0.04));
    g.add(blk(0.02, 0.06, 0.02, '#8a8794', 0.09, 0.376, -0.05, FLAT));
  } else if (kind === 2) {
    const tiers = [[0.26, 0.4, 0.22], [0.23, 0.3, 0.2], [0.2, 0.22, 0.17]];
    let y = 0;
    tiers.forEach(([w, h, d], i) => {
      g.add(blk(w, h, d, i % 2 ? '#9fc8e4' : '#b5d6ec', 0, y, -0.01 * i));
      const fins = Math.round(w / 0.022);
      for (let k = 0; k <= fins; k++) g.add(blk(0.005, h, 0.006, '#f2f5fa', -w / 2 + (k * w) / fins, y, d / 2 - 0.01 * i + 0.002, FLAT));
      g.add(blk(w + 0.01, 0.008, d + 0.01, '#f2f5fa', 0, y + h, -0.01 * i));
      y += h + 0.008;
    });
    // The open deck on top: a frame, a rail and little people looking out.
    g.add(blk(0.17, 0.01, 0.14, '#e8ebf2', 0, y, -0.02));
    for (const [x, z] of [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.04], [0.08, 0.04]]) g.add(blk(0.006, 0.07, 0.006, '#f2f5fa', x, y, z, FLAT));
    g.add(P(G.tor(0.1, 0.005, 3, 4), '#f2f5fa', 0, y + 0.07, -0.02, { r: [RIGHT, 0, Math.PI / 4], s: [1.05, 0.8, 1], noCast: true }));
    for (const m of railingParts(0.16, 0.02, '#c3c7d3')) {
      m.position.y += y + 0.01;
      m.position.z += 0.05;
      g.add(m);
    }
    const watchers = fuse('tkDeckFolk', () => [
      ...personParts('#e8352f', { head: SKIN[0], x: -0.04, z: 0.035 }),
      ...personParts('#3a72d8', { head: SKIN[1], x: 0.03, z: 0.03 }),
      ...personParts('#ffd23f', { head: SKIN[2], x: 0.0, z: -0.04 }),
    ]);
    watchers.scale.setScalar(0.6);
    watchers.position.set(0, y + 0.01, -0.01);
    g.add(watchers);
    ticks.push((env, ph) => { watchers.rotation.y = Math.sin(env.t * 0.4 + ph) * 0.3; });
    shopFronts(g, 0.24, 0.111, 0, 2);
    ticks.push(bigScreen(g, 'ss', 0.14, 0.1, 0.132, 0.16, 0.0, RIGHT, 2.6));
  } else {
    g.add(blk(0.2, 0.48, 0.18, '#f2d9c8', 0, 0, 0));
    for (let i = 1; i < 7; i++) {
      g.add(blk(0.21, 0.006, 0.19, '#e0bfa8', 0, i * 0.068, 0, FLAT));
      g.add(blk(0.16, 0.03, 0.004, '#4f7fa8', -0.01, i * 0.068 - 0.04, 0.091, FLAT));
      g.add(blk(0.03, 0.022, 0.02, '#e8ebf2', -0.08, i * 0.068 - 0.04, 0.1));
    }
    const signs = ['#ff5a7a', '#ffd23f', '#3fb0e8', '#ff8a3c', '#7fd36a', '#b594ff', '#ffffff'];
    for (let i = 0; i < 7; i++) {
      g.add(blk(0.03, 0.05, 0.05, glow(signs[i], signs[i], 0.45), 0.1, 0.06 + i * 0.058, 0.07));
      g.add(blk(0.034, 0.004, 0.054, '#3d3f52', 0.1, 0.06 + i * 0.058 + 0.05, 0.07, FLAT));
    }
    for (let i = 0; i < 4; i++) {
      g.add(P(turned([[0, -0.03], [0.008, -0.028], [0.012, -0.018], [0.008, -0.008], [0, -0.006]], 6), paperLamp('#ff4a33'), -0.075 + i * 0.045, 0.07, 0.1));
    }
    g.add(blk(0.2, 0.008, 0.04, '#3d3f52', 0, 0.072, 0.1, FLAT));
    g.add(blk(0.18, 0.05, 0.004, glow('#ffe9a8', '#ffc24a', 0.35), 0, 0.004, 0.091, FLAT));
    g.add(blk(0.06, 0.04, 0.04, '#c3c7d3', 0.05, 0.48, -0.03));
    g.add(cyl(0.012, 0.012, 0.06, 6, '#8fd0ee', -0.05, 0.48, -0.02));
  }
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Capsule-toy machines, two tiers of them in a row along X: coloured boxes with round windows full
 * of capsules, an orange crank each. A child crouches at one and turns its crank; a capsule rolls
 * out into the tray and she bounces with joy.
 */
export function tkGachapon({ n = 5, seed = 1 } = {}) {
  const g = group();
  const tints = ['#ff5a7a', '#3fb0e8', '#ffd23f', '#7fd36a', '#b594ff', '#ff8a3c', '#ffffff'];
  const caps = ['#ff5a7a', '#ffd23f', '#3fb0e8', '#7fd36a', '#ffffff', '#ff8a3c'];
  const W = 0.046;
  const L = n * W;
  g.add(blk(L + 0.01, 0.006, 0.05, '#c3c7d3', 0, 0, 0));
  for (let i = 0; i < n; i++) {
    const x = mm(-L / 2 + W / 2 + i * W);
    for (const tier of [0, 1]) {
      const y = 0.006 + tier * 0.085;
      const c = tints[(i * 2 + tier + seed) % tints.length];
      g.add(blk(W - 0.004, 0.04, 0.04, c, x, y, 0));
      g.add(blk(W - 0.004, 0.045, 0.04, c, x, y + 0.04, 0));
      g.add(P(G.cyl(0.016, 0.016, 0.004, 10), '#e8f6ff', x, y + 0.062, 0.02, { r: [RIGHT, 0, 0], noCast: true }));
      for (let k = 0; k < 5; k++) {
        const a = k * 1.3 + i + tier;
        g.add(ball(0.0055, caps[(k + i + tier) % caps.length], x + Math.cos(a) * 0.008, y + 0.058 + Math.sin(a) * 0.008, 0.022, FLAT, 5, 3));
      }
      g.add(P(G.cyl(0.007, 0.007, 0.004, 8), '#ff8a3c', x, y + 0.024, 0.021, { r: [RIGHT, 0, 0], noCast: true }));
      g.add(box(0.016, 0.01, 0.003, T.ink, x, y + 0.01, 0.0205, FLAT));
    }
  }
  // The child, the crank she turns, the capsule that rolls out.
  const kx = mm(-L / 2 + W / 2 + 2 * W);
  const kid = fuse('tkGachaKid', () => [
    ...personParts('#ff8fb5', { head: SKIN[0], hat: '#ffd23f' }),
    blk(0.03, 0.03, 0.012, '#3fb0e8', 0, 0.05, -0.028, FLAT),
  ]);
  kid.scale.setScalar(0.62);
  kid.rotation.y = Math.PI;
  g.add(kid);
  const crank = live(group(kx, 0.03, 0.024));
  crank.add(box(0.003, 0.012, 0.003, '#c9925e', 0, 0.005, 0, FLAT));
  g.add(crank);
  const capsule = live(group());
  capsule.add(P(G.dome(0.008, 6, 3), '#ff5a7a', 0, 0, 0, FLAT));
  capsule.add(P(G.dome(0.008, 6, 3), '#ffffff', 0, 0, 0, { r: [Math.PI, 0, 0], noCast: true }));
  g.add(capsule);
  g.userData.tick = (env, ph = 0) => {
    const u = ((env.t / 6 + ph * 0.3 + seed * 0.17) % 1 + 1) % 1;
    const turning = u < 0.35;
    crank.rotation.z = turning ? u * 30 : 0;
    const out = clamp01((u - 0.35) / 0.12);
    capsule.visible = u > 0.35 && u < 0.9;
    capsule.position.set(kx, 0.012 + (1 - out) * 0.004, 0.02 + out * 0.03);
    capsule.rotation.x = out * 6;
    const joy = hump(u, 0.5, 0.62) + hump(u, 0.64, 0.76);
    kid.position.set(kx, joy * 0.02, 0.085);
    kid.rotation.y = Math.PI + (u > 0.5 ? Math.sin(env.t * 8) * 0.2 * (u < 0.8 ? 1 : 0) : 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ R: Asakusa

/** A big red paper lantern as parts, hanging from its top at y = 0: `r` round, `h` tall. */
function bigLanternParts(r, h, { band = T.ink, crest = true } = {}) {
  const prof = [[0, -h], [r * 0.62, -h], [r * 0.9, -h * 0.88], [r, -h * 0.66], [r, -h * 0.34], [r * 0.9, -h * 0.12], [r * 0.62, 0], [0, 0]].map(([a, b]) => [mm(a), mm(b)]);
  const parts = [
    P(turned(prof, 12), paperLamp('#e8352f'), 0, 0, 0),
    cyl(r * 0.66, r * 0.66, h * 0.1, 12, band, 0, -h * 0.06, 0),
    cyl(r * 0.66, r * 0.66, h * 0.1, 12, band, 0, -h * 1.04, 0),
    cyl(r * 0.5, r * 0.5, h * 0.03, 12, gold(), 0, -h * 1.08, 0, FLAT),
  ];
  // Ribs of the paper, and in place of writing a black band with a white thundercloud crest.
  for (const k of [0.22, 0.78]) parts.push(P(G.tor(mm(r * 0.985), 0.0025, 3, 14), '#b8302a', 0, mm(-h * k), 0, { r: [RIGHT, 0, 0], noCast: true }));
  if (crest) {
    parts.push(cyl(r * 1.006, r * 1.006, h * 0.2, 12, band, 0, -h * 0.6, 0, FLAT));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      parts.push(ball(h * 0.05, T.white, Math.sin(a) * r * 1.01, -h * 0.5, Math.cos(a) * r * 1.01, { s: [1, 0.7, 0.4], r: [0, a, 0], noCast: true }, 6, 3));
    }
  }
  return parts;
}

/** A guardian god in a niche, as parts: `kind` 0 the wind god (green, his bag of winds over his head), 1 the thunder god (red, a ring of drums). */
function guardianParts(kind) {
  const skin = kind ? '#e8443a' : '#4fae7a';
  const parts = [
    blk(0.06, 0.03, 0.05, T.stoneDark, 0, 0, 0),
    P(G.cyl(0.02, 0.028, 0.06, 7), '#f0e6d6', 0, 0.06, 0),
    blk(0.05, 0.02, 0.03, '#3f8f7a', 0, 0.03, 0),
    ball(0.02, skin, 0, 0.108, 0, null, 7, 5),
    ...[-1, 1].map((s) => P(G.cone(0.006, 0.014, 4), '#ffd23f', s * 0.01, 0.13, 0.002, { r: [0, 0, -s * 0.4], noCast: true })),
    ...[-1, 1].map((s) => ball(0.004, '#ffffff', s * 0.008, 0.112, 0.018, FLAT, 4, 3)),
    ...[-1, 1].map((s) => box(0.012, 0.04, 0.012, skin, s * 0.03, 0.095, 0.006, { r: [0, 0, -s * 0.8] })),
  ];
  if (kind) {
    parts.push(P(G.tor(0.05, 0.004, 3, 12, Math.PI * 1.2), '#c9925e', 0, 0.12, -0.012, { r: [0, 0, -0.1 * Math.PI] }));
    for (let i = 0; i < 6; i++) {
      const a = -0.1 * Math.PI + (i / 5) * Math.PI * 1.2;
      parts.push(P(G.cyl(0.01, 0.01, 0.01, 8), '#e8352f', Math.cos(a) * 0.05, 0.12 + Math.sin(a) * 0.05, -0.012, { r: [RIGHT, 0, 0], noCast: true }));
    }
  } else {
    parts.push(P(bar([[-0.04, 0.11, -0.005], [-0.03, 0.16, -0.01], [0.0, 0.175, -0.012], [0.03, 0.16, -0.01], [0.04, 0.11, -0.005]], 0.008, { sides: 5 }), '#fff6ec'));
  }
  return parts;
}

/**
 * The thunder gate: a vermilion gate of three bays under a great dark roof with upswept corners;
 * the wind god and the thunder god glare out from behind red grilles in the side bays, and in the
 * open middle bay hangs the huge red paper lantern with its black bands and white crest, swaying a
 * little. Long side along X; you walk through it along Z.
 */
export function tkThunderGate() {
  const g = group();
  const W = 0.44;
  const D = 0.16;
  g.add(blk(W + 0.04, 0.016, D + 0.05, T.stone, 0, 0, 0));
  const xs = [-0.2, -0.09, 0.09, 0.2];
  const H = 0.3;
  for (const x of xs) for (const z of [-0.065, 0.065]) g.add(...pillar(H, 0.011, T.verm, x, z, 0.016));
  for (const x of [-0.2, 0.2]) g.add(...pillar(H, 0.01, T.verm, x, 0, 0.016));
  // Beams, brackets.
  for (const z of [-0.065, 0.065]) {
    g.add(box(W + 0.02, 0.018, 0.02, T.verm, 0, 0.016 + H - 0.01, z));
    g.add(box(W + 0.03, 0.01, 0.024, T.white, 0, 0.016 + H + 0.004, z, FLAT));
    for (const x of xs) g.add(box(0.028, 0.016, 0.03, T.vermDark, x, 0.016 + H + 0.016, z, FLAT));
  }
  g.add(box(0.2, 0.016, D - 0.02, T.verm, 0, 0.016 + H - 0.008, 0));
  // The side bays: back walls, the gods, grilles in front.
  for (const s of [-1, 1]) {
    const x = s * 0.145;
    g.add(blk(0.1, H - 0.02, 0.012, T.plaster, x, 0.016, -0.01));
    g.add(blk(0.1, 0.02, 0.07, T.woodDark, x, 0.016, 0.03));
    const god = group(x, 0.036, 0.035);
    for (const m of guardianParts(s > 0 ? 0 : 1)) god.add(m);
    g.add(god);
    for (let i = 0; i < 7; i++) g.add(blk(0.004, 0.2, 0.004, T.verm, x - 0.045 + i * 0.015, 0.036, 0.068, FLAT));
    g.add(box(0.1, 0.008, 0.006, T.verm, x, 0.036 + 0.2, 0.068, FLAT));
    g.add(box(0.1, 0.008, 0.006, T.verm, x, 0.11, 0.068, FLAT));
  }
  // The roof.
  const roof = templeRoof(0.6, 0.32, 0.22, T.roof, { lift: 0.045 });
  roof.position.y = 0.016 + H + 0.024;
  g.add(roof);
  g.add(blk(0.07, 0.04, 0.006, T.ink, 0, 0.016 + H + 0.04, 0.1, FLAT));
  g.add(blk(0.056, 0.03, 0.004, gold(), 0, 0.016 + H + 0.045, 0.104, FLAT));
  // The lantern, hanging from the middle beam.
  const lantern = live(group(0, 0.016 + H - 0.016, 0));
  for (const m of bigLanternParts(0.066, 0.13)) lantern.add(m);
  g.add(lantern);
  g.userData.tick = (env, ph = 0) => {
    lantern.rotation.x = Math.sin(env.t * 0.9 + ph) * 0.05;
    lantern.rotation.z = Math.sin(env.t * 0.7 + ph * 2) * 0.03;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** What a stall of the lane sells, as parts on its counter (about 0.06 wide, front at +z). */
function wares(kind, x, y, z) {
  const p = [];
  const at = (dx, dy, dz) => [x + dx, y + dy, z + dz];
  if (kind === 0) {
    // Folding fans opened on a rack.
    const c = ['#ff8fb5', '#3fb0e8', '#ffd23f', '#e8352f'];
    for (let i = 0; i < 4; i++) p.push(P(G.cyl(0.016, 0.016, 0.003, 8, Math.PI), c[i], ...at(-0.024 + i * 0.016, 0.03 + (i % 2) * 0.012, -0.012), { r: [RIGHT, 0, 0], noCast: true }));
  } else if (kind === 1) {
    // Rice crackers in stacks, a grill.
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) p.push(cyl(0.009, 0.009, 0.004, 8, '#c98d5a', ...at(-0.02 + i * 0.02, 0.004 * k, 0.01), FLAT));
    p.push(blk(0.05, 0.012, 0.025, T.ink, ...at(0, 0, -0.016)));
  } else if (kind === 2) {
    // Paper umbrellas, one open.
    p.push(P(G.cone(0.03, 0.016, 10), '#e8352f', ...at(0.0, 0.05, -0.01), { noCast: true }));
    p.push(box(0.002, 0.045, 0.002, T.woodDark, ...at(0, 0.024, -0.01), FLAT));
    for (const [dx, c] of [[-0.025, '#3f8f7a'], [0.025, '#2f4c8f']]) p.push(cyl(0.005, 0.005, 0.05, 6, c, ...at(dx, 0, 0.01)));
  } else if (kind === 3) {
    // Sweet dumplings on sticks and a box of moulded sweets.
    for (let i = 0; i < 4; i++) {
      p.push(box(0.002, 0.04, 0.002, '#e8c890', ...at(-0.02 + i * 0.013, 0.02, 0.008), FLAT));
      for (let k = 0; k < 3; k++) p.push(ball(0.0055, ['#ff9fc0', '#ffffff', '#8fd36a'][k], ...at(-0.02 + i * 0.013, 0.022 + k * 0.01, 0.008), FLAT, 5, 3));
    }
    p.push(blk(0.04, 0.008, 0.024, '#ffffff', ...at(0.005, 0, -0.014)));
  } else if (kind === 4) {
    // Masks of foxes and of a long-nosed goblin on the back wall.
    p.push(P(G.cone(0.012, 0.028, 5), T.white, ...at(-0.016, 0.05, -0.02), { r: [RIGHT, 0, 0] }));
    p.push(P(G.cone(0.012, 0.028, 5), '#e8352f', ...at(0.016, 0.05, -0.02), { r: [RIGHT, 0, 0] }));
    p.push(box(0.002, 0.02, 0.012, '#e8352f', ...at(-0.016, 0.06, -0.01), FLAT));
  } else {
    // Rolls of patterned cloth.
    const c = ['#7b4fb8', '#3fb0e8', '#ff8fb5', '#ffd23f'];
    for (let i = 0; i < 4; i++) p.push(P(G.cyl(0.007, 0.007, 0.05, 7), c[i], ...at(0, 0.008 + i * 0.014, 0), { r: [0, 0, RIGHT] }));
  }
  return p;
}

/**
 * A row of the lane's stalls along X, fronts to +z, about 0.1 deep: a long tiled roof, vermilion
 * shutters folded up, and under each a counter of its own wares (fans, crackers, umbrellas,
 * dumplings, masks, cloth), a coloured sign with no writing, a little lantern, a spray of paper
 * blossom along the eaves. A cracker seller fans his grill and the smoke rises.
 */
export function tkNakamise({ length = 0.5, seed = 1 } = {}) {
  const g = group();
  const L = mm(length);
  const D = 0.1;
  const n = Math.max(2, Math.round(L / 0.075));
  const w = L / n;
  const H = 0.09;
  g.add(blk(L, H, D * 0.5, T.plaster, 0, 0, -D * 0.25));
  g.add(blk(L, 0.01, D, '#d9cbb4', 0, 0, 0));
  // The backs: a dark plinth, little barred windows, vents.
  g.add(blk(L + 0.002, 0.016, 0.004, T.woodDark, 0, 0, -D * 0.5 - 0.001, FLAT));
  for (let i = 0; i < Math.round(L / 0.06); i++) {
    const x = mm(-L / 2 + 0.03 + i * 0.06);
    g.add(blk(0.026, 0.02, 0.004, T.woodDark, x, 0.045, -D * 0.5 - 0.001, FLAT));
    for (let k = 0; k < 3; k++) g.add(blk(0.003, 0.02, 0.005, T.wood, x - 0.008 + k * 0.008, 0.045, -D * 0.5 - 0.002, FLAT));
  }
  // The roof: a long lean-to slope toward the lane.
  const roof = P(G.box(mm(L + 0.01), 0.008, 0.075), T.roof, 0, H + 0.022, 0.0, { r: [-0.4, 0, 0] });
  g.add(roof);
  g.add(blk(L + 0.012, 0.012, 0.012, T.roofDark, 0, H + 0.036, -0.03));
  g.add(box(L + 0.01, 0.006, 0.006, T.woodDark, 0, H + 0.008, 0.035, FLAT));
  const signs = ['#e8352f', '#2f4c8f', '#3f8f7a', '#ffd23f', '#7b4fb8', '#ff8a3c'];
  let fanner = null;
  for (let i = 0; i < n; i++) {
    const x = mm(-L / 2 + (i + 0.5) * w);
    const kind = (i + seed) % 6;
    g.add(blk(0.004, H, D * 0.9, T.verm, -L / 2 + i * w + 0.002, 0, -0.004));
    g.add(blk(w - 0.01, 0.025, 0.02, '#c9925e', x, 0.01, 0.025));
    g.add(blk(w - 0.012, 0.012, 0.004, '#a8693e', x, 0.01, 0.036, FLAT));
    g.add(blk(w - 0.01, 0.014, 0.004, T.verm, x, H - 0.016, 0.042, FLAT));
    g.add(blk(w * 0.5, 0.012, 0.003, signs[(i + seed * 2) % signs.length], x, H - 0.015, 0.045, FLAT));
    for (const m of wares(kind, x, 0.035, 0.018)) g.add(m);
    // A little lantern under the eave of every other stall.
    if (i % 2 === 0) {
      g.add(P(turned([[0, -0.03], [0.008, -0.028], [0.011, -0.018], [0.008, -0.008], [0, -0.006]], 6), paperLamp('#ff6a3a'), x + w / 2 - 0.004, H + 0.002, 0.04));
    }
    // Blossom sprays along the eave.
    for (let k = 0; k < 2; k++) g.add(ball(0.008, k % 2 ? '#ff9fc0' : '#ffd0e0', x - 0.015 + k * 0.03, H + 0.012, 0.044, { s: [1.6, 0.8, 0.8], noCast: true }, 5, 3));
    // A keeper in each, behind the counter.
    if ((i + seed) % 3 !== 2) {
      const keeper = personParts(['#2f4c8f', '#e8f0f6', '#7d5a3c', '#e86a3a'][(i + seed) % 4], { head: SKIN[(i + seed) % 3], x: x + 0.008, z: -0.012 });
      for (const m of keeper) {
        m.scale.setScalar(0.75);
        m.position.y *= 0.75;
        g.add(m);
      }
    }
    if (kind === 1 && !fanner) {
      const arm = live(group(x + 0.02, 0.07, -0.004));
      arm.add(box(0.005, 0.03, 0.005, '#2f4c8f', 0, -0.015, 0, FLAT));
      arm.add(P(G.cyl(0.012, 0.012, 0.002, 6, Math.PI), '#ffd23f', 0, -0.032, 0, { r: [RIGHT, 0, 0], noCast: true }));
      g.add(arm);
      const [puff, puffTick] = steam(`nakamise${seed}`, x, 0.06, 0.002, 1.1);
      g.add(puff);
      fanner = (env, ph) => {
        arm.rotation.x = -0.8 + Math.sin(env.t * 9 + ph) * 0.5;
        puffTick(env, ph);
      };
    }
  }
  g.userData.tick = (env, ph = 0) => { if (fanner) fanner(env, ph); };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The five-storey pagoda: a stone platform, five storeys of vermilion stepping in as they rise,
 * each under a wide dark roof swept up at the corners with bells at the tips, white plaster and
 * dark doors between the posts, and the bronze spire of nine rings with its flame on top.
 */
export function tkPagoda() {
  const g = group();
  g.add(blk(0.24, 0.02, 0.24, T.stone, 0, 0, 0));
  for (let i = 0; i < 3; i++) g.add(blk(0.06, 0.02 - i * 0.006, 0.02, T.stoneDark, 0, 0, 0.13 + i * 0.016, FLAT));
  let y = 0.02;
  for (let i = 0; i < 5; i++) {
    const w = mm(0.15 - i * 0.012);
    const h = mm(0.07 - i * 0.003);
    g.add(blk(w, h, w, T.plaster, 0, y, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(blk(0.01, h, 0.01, T.verm, sx * (w / 2 - 0.003), y, sz * (w / 2 - 0.003)));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const door = group(Math.sin(a) * (w / 2 + 0.001), y, Math.cos(a) * (w / 2 + 0.001));
      door.rotation.y = a;
      door.add(blk(w * 0.36, h * 0.66, 0.003, T.woodDark, 0, 0.006, 0, FLAT));
      door.add(blk(0.006, h, 0.004, T.verm, -w * 0.25, 0, 0.001, FLAT));
      door.add(blk(0.006, h, 0.004, T.verm, w * 0.25, 0, 0.001, FLAT));
      g.add(door);
    }
    g.add(blk(w + 0.008, 0.008, w + 0.008, T.verm, 0, y + h - 0.004, 0));
    const rw = mm(w + 0.11 - i * 0.004);
    const roof = group(0, y + h + 0.002, 0);
    roof.add(P(roofSheet(rw, rw, i === 4 ? 0.05 : 0.034, i === 4 ? 0 : 0.4, 0.024), DS(T.roof)));
    roof.add(P(bar(eaveLoop(rw, rw, 0.024, -0.002), 0.004, { closed: true }), T.woodDark, 0, 0, 0, FLAT));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) roof.add(ball(0.005, gold(), sx * rw * 0.49, 0.012, sz * rw * 0.49, FLAT, 4, 3));
    g.add(roof);
    y += h + 0.03;
  }
  // The spire.
  g.add(blk(0.04, 0.02, 0.04, T.roofDark, 0, y - 0.016, 0));
  g.add(cyl(0.006, 0.006, 0.24, 6, '#a8875a', 0, y, 0));
  for (let k = 0; k < 9; k++) g.add(P(G.tor(0.016 - k * 0.0008, 0.0035, 3, 8), '#b8955f', 0, y + 0.04 + k * 0.016, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.cone(0.012, 0.03, 6), gold(), 0, y + 0.21, 0));
  g.add(ball(0.009, gold(), 0, y + 0.236, 0));
  return g;
}

/**
 * The great bronze incense burner in front of the hall: a cauldron on lion's feet under its own
 * little roof, a bed of sand bristling with sticks, smoke rising; round it three visitors waft the
 * smoke over their heads for good health.
 */
export function tkIncense({ seed = 1 } = {}) {
  const g = group();
  const bronze = '#6f6a52';
  g.add(blk(0.13, 0.014, 0.13, T.stone, 0, 0, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    g.add(box(0.012, 0.03, 0.012, bronze, Math.sin(a) * 0.035, 0.028, Math.cos(a) * 0.035, { r: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3] }));
  }
  g.add(P(turned([[0, 0.04], [0.04, 0.042], [0.052, 0.06], [0.054, 0.08], [0.05, 0.088], [0.044, 0.088], [0, 0.088]], 10), bronze));
  g.add(cyl(0.044, 0.044, 0.004, 10, '#e9dcc4', 0, 0.086, 0, FLAT));
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const r = 0.01 + (i % 3) * 0.01;
    g.add(box(0.002, 0.02, 0.002, '#c9573f', Math.sin(a) * r, 0.098, Math.cos(a) * r, FLAT));
  }
  for (const [x, z] of [[-0.04, -0.04], [0.04, -0.04], [-0.04, 0.04], [0.04, 0.04]]) g.add(cyl(0.003, 0.003, 0.05, 4, bronze, x, 0.088, z));
  const top = group(0, 0.138, 0);
  top.add(P(roofSheet(0.11, 0.11, 0.03, 0, 0.012, 4, 3), DS(bronze)));
  g.add(top);
  g.add(ball(0.008, gold(), 0, 0.174, 0));
  const ticks = [];
  for (const [k, dy] of [[0, 0], [1, 0.03]]) {
    const [puff, puffTick] = steam(`incense${k}`, k ? 0.012 : -0.008, 0.11 + dy, 0, 1.6);
    g.add(puff);
    ticks.push((env, ph) => puffTick(env, ph + k * 0.5));
  }
  // The visitors, wafting smoke over themselves.
  const coats = ['#ff8fb5', '#2f4c8f', '#ffd23f', '#3fae8a'];
  [0, 1, 2].forEach((i) => {
    const a = (i / 3) * TAU + 0.5 + seed;
    const x = Math.sin(a) * 0.1;
    const z = Math.cos(a) * 0.1;
    const who = fuse(`tkWafter|${coats[(i + seed) % 4]}`, () => personParts(coats[(i + seed) % 4], { head: SKIN[i] }));
    who.position.set(x, 0, z);
    who.rotation.y = Math.atan2(-x, -z);
    who.scale.setScalar(0.85);
    g.add(who);
    const arm = live(group(0.024, 0.1, 0));
    arm.add(box(0.008, 0.045, 0.008, coats[(i + seed) % 4], 0, -0.022, 0, FLAT));
    who.add(arm);
    ticks.push((env, ph) => {
      arm.rotation.x = -1.6 - Math.sin(env.t * 2.5 + i * 2 + ph) * 0.9;
    });
  });
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The tall new broadcast tower across the river: three legs that grow together into a round
 * shaft of pale steel lattice, two rings of lit glass for the decks, the slim mast above, about
 * 1.45 tall: taller than Tokyo Tower, as it should be.
 */
export function tkSkytree() {
  const g = group();
  const steel = '#f2f7fc';
  const shade = '#c3d2e4';
  // The three legs, braced.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    const b = ((i + 1) / 3) * TAU;
    g.add(beam([Math.sin(a) * 0.055, 0, Math.cos(a) * 0.055], [Math.sin(a) * 0.03, 0.3, Math.cos(a) * 0.03], 0.014, steel));
    for (const [y0, y1] of [[0, 0.1], [0.1, 0.2], [0.2, 0.3]]) {
      const r0 = 0.055 - (y0 / 0.3) * 0.025;
      const r1 = 0.055 - (y1 / 0.3) * 0.025;
      g.add(beam([Math.sin(a) * r0, y0, Math.cos(a) * r0], [Math.sin(b) * r1, y1, Math.cos(b) * r1], 0.004, shade));
    }
    g.add(blk(0.026, 0.014, 0.026, T.concreteShade, Math.sin(a) * 0.055, 0, Math.cos(a) * 0.055));
  }
  // The shaft in stretches, a lattice of diagonals round each.
  const stretches = [[0.3, 0.72, 0.03, 0.024], [0.8, 1.06, 0.022, 0.017]];
  for (const [y0, y1, r0, r1] of stretches) {
    g.add(cyl(r1, r0, y1 - y0, 8, steel, 0, y0, 0));
    const n = 8;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      const pts = [];
      for (let j = 0; j <= 4; j++) {
        const t = j / 4;
        const r = (r0 + (r1 - r0) * t) * 1.08;
        const aa = a + t * 1.2;
        pts.push([mm(Math.sin(aa) * r), mm(y0 + (y1 - y0) * t), mm(Math.cos(aa) * r)]);
      }
      g.add(P(bar(pts, 0.0018, { sides: 3 }), shade, 0, 0, 0, FLAT));
    }
  }
  const win = glow('#bfeaff', '#7fd0ff', 0.4);
  // The first deck: three rings.
  g.add(cyl(0.05, 0.04, 0.025, 12, steel, 0, 0.7, 0));
  g.add(cyl(0.052, 0.052, 0.03, 12, win, 0, 0.725, 0));
  g.add(cyl(0.047, 0.052, 0.012, 12, steel, 0, 0.755, 0));
  g.add(cyl(0.04, 0.047, 0.012, 12, win, 0, 0.767, 0));
  g.add(cyl(0.024, 0.04, 0.02, 12, steel, 0, 0.779, 0));
  // The second deck, the slim ring.
  g.add(cyl(0.034, 0.026, 0.014, 12, steel, 0, 1.06, 0));
  g.add(cyl(0.036, 0.036, 0.022, 12, win, 0, 1.074, 0));
  g.add(cyl(0.02, 0.036, 0.016, 12, steel, 0, 1.096, 0));
  // The mast.
  g.add(cyl(0.012, 0.016, 0.14, 6, shade, 0, 1.11, 0));
  g.add(cyl(0.007, 0.01, 0.13, 6, steel, 0, 1.25, 0));
  g.add(cyl(0.002, 0.005, 0.08, 4, shade, 0, 1.38, 0));
  const tip = live(ball(0.006, glow('#ff3b30', '#ff1a10', 0.9), 0, 1.462, 0, FLAT, 5, 3));
  g.add(tip);
  g.userData.tick = (env, ph = 0) => { tip.visible = Math.floor(env.t * 1.1 + ph) % 2 === 0; };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A red bridge over the river along X, `length` long: a deck at bank level with railings and lamp
 * posts, three shallow red arches and two stone piers standing in the water (the river's surface
 * is 0.08 below the bank).
 */
export function tkRiverBridge({ length = 0.48 } = {}) {
  const g = group();
  const L = mm(length);
  const red = '#e8352f';
  g.add(blk(L, 0.014, 0.12, T.concreteShade, 0, -0.012, 0));
  g.add(blk(L, 0.004, 0.09, '#9a98a8', 0, 0.002, 0, FLAT));
  const span = L / 3;
  for (const s of [-1, 1]) {
    // Piers.
    g.add(blk(0.03, 0.08, 0.13, T.stone, s * span / 2, -0.09, 0));
    g.add(P(G.cone(0.03, 0.03, 4), T.stone, s * span / 2, -0.03, 0.075, { r: [RIGHT, Math.PI / 4, 0], s: [1, 0.5, 1] }));
  }
  for (let k = -1; k <= 1; k++) {
    const cx = k * span;
    for (const z of [-0.05, 0.05]) {
      const pts = [];
      for (let j = 0; j <= 6; j++) {
        const u = j / 6 - 0.5;
        pts.push([mm(cx + u * (span - 0.03)), mm(-0.014 - 0.055 * (1 - (u * 2) ** 2) * -1 - 0.07), z]);
      }
      g.add(P(bar(pts, 0.008, { sides: 4 }), red));
      for (let j = 1; j < 6; j++) {
        const u = j / 6 - 0.5;
        const yb = -0.014 - 0.07 + 0.055 * (1 - (u * 2) ** 2);
        g.add(box(0.004, mm(-0.012 - yb), 0.004, red, mm(cx + u * (span - 0.03)), mm((yb - 0.012) / 2), z, FLAT));
      }
    }
  }
  for (const z of [-0.055, 0.055]) {
    for (const m of railingParts(L, 0.022, red)) {
      m.position.y += 0.004;
      m.position.z += z;
      g.add(m);
    }
  }
  for (const x of [-L / 2 + 0.02, 0, L / 2 - 0.02]) {
    for (const z of [-0.055, 0.055]) {
      g.add(cyl(0.003, 0.004, 0.07, 5, T.ink, x, 0.004, z));
      g.add(ball(0.008, lit(), x, 0.08, z, FLAT, 5, 3));
    }
  }
  return g;
}

/** There and back along a path of [x, z] points with a pause at each end: [x, z, heading]. */
function shuttle(path, speed, pause, t) {
  const lens = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    lens.push(l);
    total += l;
  }
  const at = (d) => {
    let left = d;
    for (let i = 0; i < lens.length; i++) {
      if (left <= lens[i] || i === lens.length - 1) {
        const k = Math.min(1, left / lens[i]);
        const [ax, az] = path[i];
        const [bx, bz] = path[i + 1];
        return [ax + (bx - ax) * k, az + (bz - az) * k, Math.atan2(bx - ax, bz - az)];
      }
      left -= lens[i];
    }
    return [path[0][0], path[0][1], 0];
  };
  const run = total / speed;
  const period = 2 * (run + pause);
  const u = ((t % period) + period) % period;
  if (u < run) return at(smooth(u / run) * total);
  if (u < run + pause) return at(total);
  if (u < 2 * run + pause) {
    const [x, z, h] = at((1 - smooth((u - run - pause) / run)) * total);
    return [x, z, h + Math.PI];
  }
  const [x, z, h] = at(0);
  return [x, z, h + Math.PI];
}

/**
 * The river's water bus from the future: a long silver hull like a little spaceship, a bubble of
 * glass from end to end with passengers inside, fins at the stern, a wake behind. It plies there
 * and back along `path` ([x, z] from its origin), drifting round to face its way at each end.
 * Floats.
 */
export function tkWaterBus({ path = null, seed = 0 } = {}) {
  const g = group();
  const boat = live(group());
  boat.add(fuse('tkWaterBus', () => [
    P(G.sph(1, 12, 6), '#d9e2ee', 0, 0.006, 0, { s: [0.04, 0.022, 0.13] }),
    P(G.sph(1, 12, 6), glow('#9fe4f5', '#5fd0ef', 0.3), 0, 0.022, -0.005, { s: [0.03, 0.022, 0.1] }),
    box(0.084, 0.004, 0.2, '#9fb0c8', 0, 0.006, -0.005, FLAT),
    ...[-1, 1].map((s) => box(0.004, 0.03, 0.03, '#c3d2e4', s * 0.032, 0.02, -0.11, { r: [0, 0, s * 0.5] })),
    box(0.004, 0.03, 0.03, '#c3d2e4', 0, 0.035, -0.115),
    ...[-1, 1].map((s) => ball(0.005, glow('#ffe08a', '#ffd040', 0.8), s * 0.015, 0.012, 0.128, FLAT, 4, 3)),
    ...[0, 1, 2, 3].flatMap((i) => personParts(['#e86a3a', '#ffd23f', '#3a72d8', '#ff8fb5'][i], { head: SKIN[i % 3], x: (i % 2 ? 0.01 : -0.01), z: -0.05 + i * 0.03 })).map((m) => {
      m.scale.setScalar(0.35);
      m.position.y = m.position.y * 0.35 + 0.012;
      return m;
    }),
  ]));
  const wake = live(group(0, 0.001, -0.14));
  wake.add(P(G.cone(0.04, 0.08, 6), '#eef8ff', 0, 0, 0, { r: [-RIGHT, 0, 0], s: [1, 0.05, 1], noCast: true }));
  boat.add(wake);
  g.add(ghost(boat));
  if (path && path.length > 1) span(g, path.map(([x, z]) => [x, 0.05, z]));
  g.userData.tick = (env) => {
    const [x, z, h] = path && path.length > 1 ? shuttle(path, 0.08, 3, env.t + seed * 7) : [0, 0, 0];
    boat.position.set(x, Math.sin(env.t * 1.8) * 0.003, z);
    boat.rotation.set(0, h, Math.sin(env.t * 1.3) * 0.02);
    wake.scale.set(1, 1, 0.6 + Math.abs(Math.sin(env.t * 3)) * 0.4);
  };
  g.userData.tick(STILL, 0);
  return g;
}
tkWaterBus.level = 'water';

/**
 * Asakusa, the little scene (stand it at the face centre). The festival: a drummer on his tall
 * drum by the hall strikes up, and the portable shrine, black and gold with its phoenix on top,
 * rises on the shoulders of six bearers in indigo coats. Shouting in time, they carry it out of
 * the forecourt between the stalls, turn down the lane toward the thunder gate, and there heave it
 * up and down, higher and higher; then they rest it on their shoulders, bouncing now and then while
 * the drum answers.
 */
export function tkMikoshiScene({ sx = 0.11, sz = -0.34, tx = -0.36, drumX = 0.32, drumZ = -0.36 } = {}) {
  const g = group();
  // The bearers: six in happi coats with headbands, poles on their shoulders.
  const bearers = ghost(fuse('tkBearers', () => {
    const parts = [];
    for (const side of [-1, 1]) {
      for (const along of [-0.06, 0, 0.06]) {
        const x = side * 0.09;
        const coat = along === 0 ? '#e8f0f6' : '#2f4c8f';
        for (const m of personParts(coat, { head: SKIN[(along * 50 + side + 3) % 3 | 0] })) {
          m.position.x += x;
          m.position.z += along;
          parts.push(m);
        }
        parts.push(P(G.tor(0.031, 0.006, 4, 9), '#ffffff', x, 0.13, along, { r: [RIGHT, 0, 0], noCast: true }));
        parts.push(box(0.008, 0.04, 0.008, coat, x - side * 0.022, 0.12, along, { r: [0, 0, side * 0.6], noCast: true }));
      }
    }
    return parts;
  }));
  bearers.scale.setScalar(0.75);
  // The shrine and its poles, one moving piece.
  const shrine = ghost(fuse('tkMikoshi', () => {
    const p = [];
    for (const s of [-1, 1]) p.push(box(0.008, 0.008, 0.2, '#8e5632', s * 0.032, 0, 0));
    p.push(box(0.07, 0.006, 0.008, '#8e5632', 0, 0, 0.07), box(0.07, 0.006, 0.008, '#8e5632', 0, 0, -0.07));
    p.push(blk(0.08, 0.014, 0.08, T.ink, 0, 0.004, 0));
    p.push(blk(0.086, 0.004, 0.086, gold(), 0, 0.018, 0, FLAT));
    p.push(blk(0.056, 0.05, 0.056, T.ink, 0, 0.022, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(blk(0.007, 0.05, 0.007, gold(), sx * 0.028, 0.022, sz * 0.028, FLAT));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      p.push(box(0.03, 0.03, 0.002, gold(), Math.sin(a) * 0.029, 0.047, Math.cos(a) * 0.029, { r: [0, a, 0], noCast: true }));
    }
    p.push(P(roofSheet(0.1, 0.1, 0.05, 0, 0.012, 4, 4), DS(T.ink), 0, 0.072, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(ball(0.005, gold(), sx * 0.05, 0.084, sz * 0.05, FLAT, 4, 3));
    // The phoenix on top, wings up.
    p.push(P(G.sph(1, 6, 4), gold(), 0, 0.132, 0, { s: [0.008, 0.01, 0.016] }));
    for (const s of [-1, 1]) p.push(box(0.03, 0.004, 0.012, gold(), s * 0.014, 0.142, -0.002, { r: [0, 0, s * 0.6], noCast: true }));
    p.push(box(0.004, 0.018, 0.012, gold(), 0, 0.13, -0.016, { r: [-0.6, 0, 0], noCast: true }));
    // Tassels of purple cord at the corners.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(0.004, 0.024, 0.004, T.purple, sx * 0.045, 0.062, sz * 0.045, FLAT));
    return p;
  }));
  const carry = live(group());
  carry.add(bearers, shrine);
  g.add(carry);
  // The drum on its tall stand, and the drummer whose arms swing.
  const drum = group(drumX, 0, drumZ);
  drum.add(blk(0.06, 0.05, 0.05, '#8e5632', 0, 0, 0));
  drum.add(P(G.cyl(0.036, 0.036, 0.05, 12), '#a8693e', 0, 0.085, 0, { r: [RIGHT, 0, 0] }));
  drum.add(P(G.cyl(0.034, 0.034, 0.052, 12), '#f2e6c8', 0, 0.085, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (const s of [-1, 1]) drum.add(P(G.tor(0.035, 0.003, 3, 12), T.gold, 0, 0.085, s * 0.026, FLAT));
  drum.rotation.y = -0.6;
  g.add(drum);
  const drummer = fuse('tkDrummer', () => [
    ...personParts('#e8352f', { head: SKIN[1] }),
    P(G.tor(0.031, 0.006, 4, 9), '#ffffff', 0, 0.13, 0, { r: [RIGHT, 0, 0], noCast: true }),
  ]);
  drummer.position.set(drumX + Math.sin(-0.6) * -0.07, 0, drumZ + Math.cos(-0.6) * -0.07);
  drummer.rotation.y = -0.6;
  g.add(drummer);
  const sticks = [-1, 1].map((s) => {
    const arm = live(group(s * 0.026, 0.1, 0));
    arm.add(box(0.008, 0.04, 0.008, '#e8352f', 0, -0.02, 0, FLAT));
    arm.add(box(0.003, 0.05, 0.003, '#e8c890', 0, -0.045, 0.012, { r: [0.8, 0, 0], noCast: true }));
    drummer.add(arm);
    return [arm, s];
  });
  span(g, [[-0.5, 0, -0.5], [0.45, 0.3, 0.1]]);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    let x = sx;
    let z = sz;
    let heading = 0;
    let walk = 0;
    let heave = 0;
    if (s >= 0) {
      if (s < 1) {
        heave = hump(s, 0.3, 1) * 0.3;
      } else if (s < 3.5) {
        const k = smooth((s - 1) / 2.5);
        z = lerp(sz, 0, k);
        walk = 1;
      } else if (s < 4.3) {
        z = 0;
        heading = -RIGHT * smooth((s - 3.5) / 0.8);
      } else if (s < 7.8) {
        z = 0;
        heading = -RIGHT;
        x = lerp(sx, tx, smooth((s - 4.3) / 3.5));
        walk = 1;
      } else {
        z = 0;
        x = tx;
        heading = -RIGHT;
        const big = s < 10.5 ? Math.abs(Math.sin((s - 7.8) * 3.5)) * (0.6 + 0.4 * Math.sin(Math.min(1, (s - 7.8) / 2.7) * RIGHT)) : 0;
        const calm = s >= 10.5 ? Math.abs(Math.sin((s - 10.5) * 3.5)) * hump((s - 10.5) % 6, 0, 1.8) * 0.5 : 0;
        heave = big + calm;
      }
    }
    carry.position.set(x, walk ? Math.abs(Math.sin(env.t * 9)) * 0.006 : 0, z);
    carry.rotation.y = heading;
    // The shrine rides the bearers' shoulders and is heaved above them on the beat.
    shrine.position.set(0, 0.084 + heave * 0.05, 0);
    bearers.position.y = heave * 0.012;
    // The drummer: steady beats while the shrine moves, a roll when they heave.
    const beating = s >= 0 && (s < 11 || hump((s - 10.5) % 6, 0, 1.8) > 0);
    for (const [arm, sd] of sticks) {
      arm.rotation.x = -1.1 - (beating ? Math.abs(Math.sin(env.t * 7 + (sd > 0 ? 0 : 1.6))) * 1.2 : 0.2);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ F: round the crossing

/** A city bicycle as parts, along z, wheels on the ground: a step-through frame, a basket. */
function bikeParts(frame, { basket = true, seat = T.ink, x = 0, z = 0 } = {}) {
  const R = 0.017;
  const p = (a, b, c) => [x + a, b, z + c];
  const parts = [
    P(G.tor(R, 0.003, 3, 9), T.ink, x, R, z + 0.027, { r: [0, RIGHT, 0] }),
    P(G.tor(R, 0.003, 3, 9), T.ink, x, R, z - 0.027, { r: [0, RIGHT, 0] }),
    beam(p(0, R, -0.027), p(0, 0.014, -0.002), 0.004, frame),
    beam(p(0, 0.014, -0.002), p(0, 0.044, -0.013), 0.004, frame),
    beam(p(0, R, -0.027), p(0, 0.044, -0.013), 0.003, frame),
    beam(p(0, 0.014, -0.002), p(0, 0.046, 0.017), 0.004, frame),
    beam(p(0, 0.052, 0.016), p(0, R, 0.027), 0.003, '#c3c7d3'),
    box(0.026, 0.003, 0.003, '#c3c7d3', x, 0.053, z + 0.016, FLAT),
    box(0.008, 0.004, 0.016, seat, x, 0.047, z - 0.014, FLAT),
    box(0.012, 0.003, 0.026, frame, x, 0.037, z - 0.03, FLAT),
  ];
  if (basket) parts.push(blk(0.018, 0.012, 0.016, '#e8ebf2', x, 0.04, z + 0.035, FLAT));
  return parts;
}

/** A small red paper lantern hanging from y = 0, as a mesh. */
function hangLamp(c = '#ff4a33', s = 1) {
  return P(turned([[0, -0.03], [0.008, -0.028], [0.012, -0.018], [0.008, -0.008], [0, -0.006]].map(([a, b]) => [mm(a * s), mm(b * s)]), 6), paperLamp(c));
}

/**
 * The mouth of a covered shopping street: a tall gate with a red arch hung with lights and a gold
 * fan on top, a glass vault on ribs running back, little shops down both sides with lit windows,
 * striped awnings, blade signs and wares; paper blossom garlands sway under the vault and a
 * shopper with a bag strolls in and out. Front (the mouth) to +z; w across, d deep.
 */
export function tkArcade({ w = 0.3, d = 0.26, seed = 1 } = {}) {
  const g = group();
  const ticks = [];
  const R = rng(seed);
  const WALL = 0.13;
  const SD = 0.07; // depth of the shops
  // The floor: pale tiles with a running inlay of colour down the middle.
  g.add(blk(w, 0.008, d, '#e6dccb', 0, 0, 0));
  for (let i = 0; i < 7; i++) {
    g.add(blk(0.026, 0.002, 0.026, ['#e8a87c', '#9fc8e4', '#f2c94c'][i % 3], 0, 0.008, mm(-d / 2 + 0.03 + (i * (d - 0.06)) / 6), { r: [0, Math.PI / 4, 0], noCast: true }));
  }
  // The shops down both sides, facing the lane.
  const walls = ['#f2e6d6', '#e9d3c0', '#dfe6ee', '#f6ead2', '#e8dcef', '#e2eedb'];
  const tints = ['#ff8fb5', '#ffd23f', '#3fb0e8', '#7fd36a', '#ff8a3c', '#b594ff'];
  const goods = ['#ff5a3c', '#ffd23f', '#7fd36a', '#ffffff', '#ff8fb5', '#3fb0e8'];
  const n = 4;
  const len = (d - 0.02) / n;
  let k = Math.floor(R() * 6);
  for (const s of [-1, 1]) {
    const x = mm(s * (w / 2 - SD / 2));
    const face = mm(s * (w / 2 - SD));
    for (let i = 0; i < n; i++, k++) {
      const z = mm(-d / 2 + 0.01 + len * (i + 0.5));
      g.add(blk(SD, WALL, len - 0.003, walls[k % walls.length], x, 0.008, z));
      g.add(blk(SD + 0.004, 0.008, len, '#c3c7d3', x, 0.008 + WALL - 0.04, z, FLAT));
      g.add(box(0.003, 0.05, len - 0.016, glow('#fff1d6', '#ffcf80', 0.4), face - s * 0.0015, 0.04, z, FLAT));
      g.add(P(G.box(0.03, 0.004, mm(len - 0.008)), tints[k % tints.length], mm(face - s * 0.014), 0.078, z, { r: [0, 0, s * 0.4] }));
      // Wares on a little table under the awning.
      g.add(blk(0.016, 0.022, len - 0.024, '#a8693e', mm(face - s * 0.01), 0.008, z));
      for (let j = 0; j < 3; j++) {
        g.add(ball(0.0055, goods[(k + j) % goods.length], mm(face - s * 0.01), 0.034, mm(z - len * 0.28 + j * len * 0.28), FLAT, 5, 3));
      }
      // A blade sign of colour, out over the lane.
      g.add(blk(0.026, 0.022, 0.004, glow(tints[(k + 2) % tints.length], tints[(k + 2) % tints.length], 0.45), mm(face - s * 0.015), 0.098, mm(z + len * 0.32)));
    }
  }
  // The glass vault on its ribs.
  const VY = WALL + 0.008;
  const glass = mat('#d6eef6', { side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false });
  g.add(P(G.cyl(mm(w / 2), mm(w / 2), mm(d), 14, Math.PI), glass, 0, VY, 0, { r: [0, RIGHT, RIGHT], s: [0.45, 1, 1], noCast: true }));
  for (let i = 0; i <= 4; i++) {
    g.add(P(G.tor(mm(w / 2 + 0.003), 0.004, 3, 14, Math.PI), '#8a93a8', 0, VY, mm(-d / 2 + 0.004 + (i * (d - 0.008)) / 4), { s: [1, 0.45, 1] }));
  }
  g.add(blk(0.012, 0.008, d, '#8a93a8', 0, VY + (w / 2) * 0.45 - 0.002, 0));
  // The gate at the mouth: posts, the red arch with its lights, a gold fan on top.
  const GZ = mm(d / 2 + 0.008);
  for (const s of [-1, 1]) {
    g.add(blk(0.024, 0.26, 0.024, '#e8352f', mm(s * (w / 2 + 0.004)), 0, GZ));
    g.add(blk(0.032, 0.02, 0.032, T.ink, mm(s * (w / 2 + 0.004)), 0, GZ));
    g.add(blk(0.028, 0.008, 0.028, gold(), mm(s * (w / 2 + 0.004)), 0.26, GZ));
  }
  const AY = 0.19;
  g.add(P(G.tor(mm(w / 2 + 0.004), 0.016, 4, 16, Math.PI), '#e8352f', 0, AY, GZ, { s: [1, 0.55, 1] }));
  g.add(P(G.tor(mm(w / 2 - 0.016), 0.005, 3, 16, Math.PI), gold(), 0, AY, mm(GZ + 0.006), { s: [1, 0.5, 1], noCast: true }));
  const bulbs = live(fuse('tkArcadeBulbs', () => Array.from({ length: 11 }, (_, i) => {
    const a = (i / 10) * Math.PI;
    return ball(0.0085, glow(i % 2 ? '#fff1a8' : '#ff9ac0', i % 2 ? '#ffd84a' : '#ff6f9f', 0.9), mm(Math.cos(a) * (w / 2 + 0.004)), mm(AY + Math.sin(a) * (w / 2 + 0.004) * 0.55), mm(GZ + 0.017), FLAT, 5, 3);
  })));
  g.add(bulbs);
  const top = mm(AY + (w / 2 + 0.004) * 0.55 + 0.012);
  g.add(P(G.cyl(0.05, 0.05, 0.008, 12, Math.PI), gold(), 0, top, GZ, { r: [0, RIGHT, RIGHT] }));
  for (let i = 0; i < 5; i++) {
    const a = ((i + 0.5) / 5) * Math.PI;
    g.add(P(G.cyl(0.0035, 0.0035, 0.046, 4), '#e8352f', mm(Math.cos(a) * 0.023), mm(top + Math.sin(a) * 0.023), mm(GZ + 0.006), { r: [0, 0, a - RIGHT], noCast: true }));
  }
  g.add(ball(0.012, '#e8352f', 0, top, mm(GZ + 0.006), FLAT, 6, 4));
  // A flower tub at each post.
  for (const s of [-1, 1]) {
    const x = mm(s * (w / 2 + 0.036));
    g.add(cyl(0.018, 0.015, 0.024, 8, '#c9925e', x, 0, GZ));
    g.add(ball(0.019, '#3fb85a', x, 0.032, GZ, { s: [1, 0.7, 1] }));
    for (let j = 0; j < 3; j++) g.add(ball(0.006, ['#ff7fb0', '#ffffff', '#ffd23f'][j], mm(x + Math.cos(j * 2.1) * 0.01), 0.042, mm(GZ + Math.sin(j * 2.1) * 0.01), FLAT, 4, 3));
  }
  // Blossom garlands hanging from the ribs, swaying.
  const garlands = [];
  for (let i = 1; i < 4; i++) {
    for (const s of [-1, 1]) {
      const gz = mm(-d / 2 + 0.004 + (i * (d - 0.008)) / 4);
      const x = mm(s * 0.045);
      const hang = live(group(x, mm(VY + Math.sqrt(1 - (0.045 / (w / 2)) ** 2) * (w / 2) * 0.45 - 0.004), gz));
      hang.add(P(G.cyl(0.0012, 0.0012, 0.05, 3), '#c3c7d3', 0, -0.025, 0, FLAT));
      for (let j = 0; j < 3; j++) hang.add(ball(0.008 - j * 0.001, [T.pink, '#ffffff', '#ff6f9e'][(i + j) % 3], 0, mm(-0.016 - j * 0.016), 0, FLAT, 6, 4));
      g.add(hang);
      garlands.push(hang);
    }
  }
  ticks.push((env, ph) => garlands.forEach((h, i) => { h.rotation.z = Math.sin(env.t * 1.3 + i * 0.9 + ph) * 0.18; h.rotation.x = Math.sin(env.t * 1.1 + i * 1.7) * 0.1; }));
  // The lights on the arch blink.
  ticks.push((env, ph) => { bulbs.visible = Math.floor(env.t * 2 + ph) % 3 !== 0; });
  // A shopper with a bag strolls the lane, in and out.
  const shopper = ghost(fuse(`tkShopper|${seed}`, () => [
    ...personParts(['#7b4fb8', '#e86a3a', '#3fae8a'][seed % 3], { head: SKIN[seed % 3] }),
    blk(0.022, 0.026, 0.008, '#ffd23f', 0.03, 0.03, 0, FLAT),
    P(G.tor(0.006, 0.0015, 3, 6, Math.PI), T.ink, 0.03, 0.056, 0, FLAT),
  ]));
  shopper.scale.setScalar(0.72);
  g.add(shopper);
  const path = [[-0.012, -d / 2 + 0.04], [-0.012, d / 2 + 0.03]];
  ticks.push((env, ph) => {
    const [x, z, h] = shuttle(path, 0.035, 2.5, env.t + ph * 7 + seed);
    shopper.position.set(x, 0.008 + Math.abs(Math.sin(env.t * 9)) * 0.003, z);
    shopper.rotation.y = h;
  });
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The police box on the corner: a little house of pale stone on a brick plinth under a steep gable
 * with white bargeboards, a round window, a gold star crest, the red lamp over the door that
 * glows and fades, a notice board of coloured cards, the white bicycle. The officer at the door
 * salutes every few seconds, then points the way. Front to +z.
 */
export function tkKoban({ seed = 1 } = {}) {
  const g = group();
  const ticks = [];
  g.add(blk(0.15, 0.01, 0.13, T.stoneDark, 0, 0, 0));
  g.add(blk(0.11, 0.13, 0.085, '#eee9df', 0, 0.01, -0.01));
  g.add(blk(0.112, 0.03, 0.087, '#9a5a44', 0, 0.01, -0.01));
  for (let i = 0; i < 4; i++) g.add(blk(0.113, 0.0015, 0.088, '#7d4636', 0, 0.016 + i * 0.006, -0.01, FLAT));
  // The glass front with its door.
  g.add(box(0.084, 0.06, 0.003, glow('#e6f6ff', '#bfe6ff', 0.35), 0, 0.075, 0.0335, FLAT));
  for (const x of [-0.042, -0.014, 0.014, 0.042]) g.add(box(0.004, 0.064, 0.005, '#3d3f52', x, 0.075, 0.034, FLAT));
  g.add(box(0.088, 0.005, 0.005, '#3d3f52', 0, 0.106, 0.034, FLAT));
  g.add(box(0.003, 0.012, 0.004, '#c3c7d3', 0.01, 0.07, 0.037, FLAT));
  g.add(blk(0.09, 0.006, 0.03, '#c3c7d3', 0, 0.01, 0.05));
  // The gable roof, its white bargeboards, the round window and the crest.
  g.add(P(ridgeRoof(0.14, 0.12, 0.065), '#3a4157', 0, 0.14, -0.006));
  for (const s of [-1, 1]) g.add(beam([s * 0.072, 0.138, 0.056], [0, 0.207, 0.056], 0.008, '#f2ede2'));
  g.add(P(G.cyl(0.011, 0.011, 0.003, 10), glow('#fff1d6', '#ffcf80', 0.45), 0, 0.165, 0.0545, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.cyl(0.012, 0.012, 0.004, 5), gold(), 0, 0.124, 0.037, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(P(G.cyl(0.006, 0.006, 0.005, 5), '#e8b52f', 0, 0.124, 0.038, { r: [RIGHT, Math.PI / 5, 0], noCast: true }));
  // The red lamp on its bracket at the corner.
  g.add(box(0.004, 0.004, 0.02, '#3d3f52', 0.047, 0.128, 0.04, FLAT));
  g.add(ball(0.0105, '#a8302a', 0.047, 0.12, 0.052, FLAT, 7, 5));
  const lamp = live(ball(0.0115, glow('#ff4a3c', '#ff2a1a', 1.2), 0.047, 0.12, 0.052, FLAT, 7, 5));
  g.add(lamp);
  ticks.push((env, ph) => { lamp.visible = Math.sin(env.t * 2.2 + ph) > -0.3; });
  // The notice board on the side, a potted plant, a little stand board.
  g.add(blk(0.003, 0.045, 0.058, '#c9925e', 0.0565, 0.04, -0.01));
  ['#ffffff', '#ffd23f', '#9fc8e4', '#ff8fb5', '#ffffff', '#7fd36a'].forEach((c, i) => {
    g.add(box(0.002, 0.014, 0.016, c, 0.0585, mm(0.051 + (i % 2) * 0.019), mm(-0.03 + Math.floor(i / 2) * 0.02), FLAT));
  });
  g.add(cyl(0.01, 0.008, 0.016, 7, '#c9925e', -0.04, 0.01, 0.052));
  g.add(ball(0.013, '#3fb85a', -0.04, 0.033, 0.052, { s: [1, 1.2, 1] }));
  g.add(box(0.022, 0.03, 0.003, '#f2ede2', 0.064, 0.03, 0.05, { r: [0.15, -0.3, 0] }));
  g.add(box(0.016, 0.004, 0.0035, T.red, 0.064, 0.04, 0.0515, { r: [0.15, -0.3, 0], noCast: true }));
  // The white bicycle.
  const bike = group(-0.073, 0.01, 0.0);
  for (const m of bikeParts('#f2ede2', { basket: true })) bike.add(m);
  g.add(bike);
  // The officer: navy, cap with a peak, white gloves.
  const officer = ghost(fuse('tkOfficer', () => [
    ...personParts('#2f3d66', { head: SKIN[1] }),
    cyl(0.03, 0.033, 0.02, 9, '#2f3d66', 0, 0.142, 0),
    box(0.032, 0.003, 0.016, T.ink, 0, 0.143, 0.028, FLAT),
    ball(0.004, gold(), 0, 0.152, 0.03, FLAT, 4, 3),
    cyl(0.0255, 0.0255, 0.007, 8, T.ink, 0, 0.057, 0, FLAT),
    ball(0.005, '#ffffff', 0.026, 0.06, 0.008, FLAT, 4, 3),
  ]));
  officer.scale.setScalar(0.68);
  officer.position.set(0.018, 0.01, 0.077);
  g.add(officer);
  const arm = live(group(-0.024, 0.098, 0));
  arm.add(box(0.008, 0.045, 0.008, '#2f3d66', 0, -0.022, 0, FLAT));
  arm.add(ball(0.006, '#ffffff', 0, -0.047, 0, FLAT, 4, 3));
  officer.add(arm);
  ticks.push((env, ph) => {
    const u = ((env.t + ph * 3 + seed) % 9 + 9) % 9;
    const salute = smooth(u / 0.4) * (1 - smooth((u - 1.8) / 0.4));
    const point = smooth((u - 4) / 0.5) * (1 - smooth((u - 6.5) / 0.5));
    officer.rotation.y = point * 0.7;
    arm.rotation.x = -0.1 - salute * 2.1 - point * 1.45;
    arm.rotation.z = salute * 0.35;
  });
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * An alley of tiny bars, each shack its own: wood walls, a tin roof sloping to the lane, a lit
 * upstairs window with a lattice, a short split curtain over a lit door, a red lantern, a blade
 * sign of colour, crates and buckets at the foot. A string of bulbs and tangled wires cross over
 * the lane; at its mouth a frame of lanterns. A grill smokes at one door; a ginger cat sits on the
 * tallest roof and now and then stands and stretches. The lane runs along z, its mouth to +z.
 */
export function tkBarAlley({ length = 0.28, seed = 1 } = {}) {
  const g = group();
  const ticks = [];
  const R = rng(seed);
  const LANE = 0.06;
  const D = 0.075;
  g.add(blk(LANE + 0.01, 0.006, length, '#8f8a8e', 0, 0, 0));
  for (let i = 0; i < 9; i++) g.add(blk(0.024, 0.0015, 0.022, '#a9a4ac', i % 2 ? 0.013 : -0.012, 0.006, mm(-length / 2 + 0.02 + (i * (length - 0.04)) / 8), FLAT));
  const woods = ['#7a4a32', '#5d3a2a', '#9a6a44', '#6b4231', '#84563a', '#a07a5a'];
  const tins = ['#5a6f8a', '#8a4a3a', '#4c556e', '#6f7a5a', '#7a5f8a', '#4a5a52'];
  const curtains = ['#2f4c8f', '#e8352f', '#f2ede2', '#3f8f7a', '#7b4fb8', '#ffd23f'];
  const signs = ['#ff5a7a', '#ffd23f', '#3fb0e8', '#ffffff', '#7fd36a', '#ff8a3c'];
  const n = 4;
  const L = length / n;
  const lanterns = [];
  let catSpot = null;
  let tallest = 0;
  let k = Math.floor(R() * 6);
  for (const s of [-1, 1]) {
    for (let i = 0; i < n; i++, k++) {
      const z = mm(-length / 2 + L * (i + 0.5));
      const h = mm(0.13 + R() * 0.07);
      const x = mm(s * (LANE / 2 + D / 2));
      const front = mm(s * (LANE / 2));
      const out = -s; // from the shack's front toward the lane
      g.add(blk(D, h, L - 0.004, woods[k % woods.length], x, 0, z));
      // Planks on the lower front, an upper floor jutting a little over the lane.
      for (let j = 0; j < 3; j++) g.add(box(0.002, 0.002, L - 0.008, '#3a2a22', mm(front + out * 0.001), mm(0.02 + j * 0.02), z, FLAT));
      g.add(blk(0.01, 0.05, L - 0.006, woods[(k + 3) % woods.length], mm(front + out * 0.004), mm(h - 0.06), z));
      g.add(box(0.002, 0.024, L * 0.5, glow('#ffe1a8', '#ffb050', 0.4), mm(front + out * 0.0095), mm(h - 0.035), z, FLAT));
      for (const dz of [-0.008, 0.008]) g.add(box(0.002, 0.026, 0.002, '#3a2a22', mm(front + out * 0.0105), mm(h - 0.035), mm(z + dz), FLAT));
      // The roof of tin, sloping down to the lane.
      const tin = tins[(k * 2 + 1) % tins.length];
      g.add(P(G.box(mm(D + 0.012), 0.005, mm(L - 0.002)), tin, mm(x - out * 0.002), mm(h + 0.008), z, { r: [0, 0, s * 0.3] }));
      // The lit door, its curtain, the lantern, the sign.
      g.add(box(0.002, 0.05, mm(L * 0.46), glow('#ffd9a0', '#ffb050', 0.5), mm(front + out * 0.001), 0.03, mm(z - L * 0.12), FLAT));
      const cc = curtains[k % curtains.length];
      for (let j = 0; j < 3; j++) g.add(box(0.002, 0.022, mm(L * 0.14), cc, mm(front + out * 0.003), 0.05, mm(z - L * 0.12 + (j - 1) * L * 0.155), FLAT));
      g.add(box(0.003, 0.003, mm(L * 0.5), '#3a2a22', mm(front + out * 0.003), 0.062, mm(z - L * 0.12), FLAT));
      const lan = live(group(mm(front + out * 0.012), 0.105, mm(z + L * 0.3)));
      lan.add(hangLamp(k % 5 === 2 ? '#fff1d6' : '#ff4a33', 0.85));
      lan.add(P(G.cyl(0.0045, 0.0045, 0.004, 6), T.ink, 0, -0.004, 0, FLAT));
      g.add(lan);
      lanterns.push(lan);
      g.add(blk(0.014, 0.024, 0.004, glow(signs[k % signs.length], signs[k % signs.length], 0.5), mm(front + out * 0.009), 0.09, mm(z - L * 0.36)));
      // At the foot: a crate of bottles, a bucket, a potted plant or a stool.
      const fx = mm(front + out * 0.008);
      const fz = mm(z + L * 0.3);
      const foot = k % 4;
      if (foot === 0) {
        g.add(blk(0.014, 0.012, 0.014, '#3a72d8', fx, 0.006, fz));
        for (const [a, b] of [[-0.004, -0.004], [0.004, 0.004], [-0.004, 0.004]]) g.add(cyl(0.002, 0.002, 0.008, 4, '#4f8a4a', fx + a, 0.018, fz + b, FLAT));
      } else if (foot === 1) {
        g.add(cyl(0.008, 0.006, 0.014, 7, '#9aa3b4', fx, 0.006, fz));
      } else if (foot === 2) {
        g.add(cyl(0.009, 0.008, 0.012, 7, '#c9925e', fx, 0.006, fz));
        g.add(ball(0.01, '#3fb85a', fx, 0.024, fz, { s: [1, 1.3, 1] }));
      } else {
        g.add(cyl(0.008, 0.008, 0.003, 8, '#e8352f', fx, 0.02, fz, FLAT));
        g.add(cyl(0.002, 0.002, 0.014, 4, T.ink, fx, 0.006, fz, FLAT));
      }
      if (h > tallest) { tallest = h; catSpot = [x, h, z, s]; }
    }
  }
  // The grill smoking at one door.
  const gx = mm(-LANE / 2 + 0.009);
  const gz = mm(-length / 2 + L * 1.5 - 0.012);
  g.add(blk(0.012, 0.022, 0.018, '#3d3f52', gx, 0.006, gz));
  g.add(blk(0.012, 0.003, 0.016, glow('#ff7a3c', '#ff4a1a', 0.8), gx, 0.028, gz, FLAT));
  const [smoke, smokeTick] = steam('alley', gx, 0.036, gz, 0.7);
  g.add(smoke);
  ticks.push(smokeTick);
  // Over the lane: a string of bulbs, wires.
  const bulbs = [];
  for (let i = 0; i < 6; i++) {
    const a = [mm(((i % 2 ? 1 : -1) * LANE) / 2), 0.13, mm(-length / 2 + 0.02 + (i * (length - 0.04)) / 6)];
    const b = [mm(((i % 2 ? -1 : 1) * LANE) / 2), 0.13, mm(-length / 2 + 0.02 + ((i + 1) * (length - 0.04)) / 6)];
    g.add(P(bar([a, [mm((a[0] + b[0]) / 2), 0.118, mm((a[2] + b[2]) / 2)], b], 0.0011, { sides: 3, seg: 4 }), T.ink, 0, 0, 0, FLAT));
    bulbs.push([(a[0] + b[0]) / 2, 0.114, (a[2] + b[2]) / 2], [(a[0] * 3 + b[0]) / 4, 0.12, (a[2] * 3 + b[2]) / 4]);
  }
  bulbs.forEach(([x, y, z], i) => g.add(ball(0.0035, glow(i % 3 ? '#fff1a8' : '#ff9ac0', i % 3 ? '#ffd84a' : '#ff6f9f', 0.9), mm(x), mm(y), mm(z), FLAT, 4, 3)));
  for (const [z0, y0] of [[-0.3, 0.22], [0.15, 0.24]]) {
    const z = mm(z0 * length);
    g.add(P(bar([[-LANE / 2 - D, y0, z], [0, y0 - 0.025, mm(z + 0.01)], [LANE / 2 + D, y0 - 0.01, mm(z + 0.03)]], 0.0012, { sides: 3, seg: 6 }), T.ink, 0, 0, 0, FLAT));
  }
  // The frame of lanterns at the mouth.
  const MZ = mm(length / 2 - 0.004);
  for (const s of [-1, 1]) g.add(blk(0.006, 0.17, 0.006, '#3a2a22', mm(s * (LANE / 2 + 0.004)), 0, MZ));
  g.add(blk(LANE + 0.02, 0.008, 0.008, '#3a2a22', 0, 0.162, MZ));
  for (let i = 0; i < 4; i++) {
    const m = hangLamp(i % 2 ? '#fff1d6' : '#ff4a33', 0.75);
    m.position.set(mm(-LANE / 2 + 0.008 + (i * (LANE - 0.016)) / 3), 0.162, MZ);
    g.add(m);
  }
  ticks.push((env, ph) => lanterns.forEach((l, i) => { l.rotation.x = Math.sin(env.t * 1.4 + i * 1.3 + ph) * 0.16; l.rotation.z = Math.sin(env.t * 1.1 + i) * 0.1; }));
  // The ginger cat on the tallest roof: sits, then stands and stretches, tail flicking.
  const [cx, ch, cz, cs] = catSpot;
  const cat = live(group(mm(cx + cs * 0.012), mm(ch + 0.008 + 0.0025 + Math.sin(0.3) * 0.012), cz));
  const ginger = '#ff9a4a';
  const sit = fuse('tkAlleyCatSit', () => [
    P(G.sph(1, 6, 5), ginger, 0, 0.012, 0, { s: [0.01, 0.013, 0.012] }),
    ball(0.0085, ginger, 0, 0.029, 0.006, null, 6, 4),
    ...[-1, 1].map((s) => P(G.cone(0.0035, 0.008, 4), ginger, s * 0.005, 0.037, 0.005)),
    P(G.sph(1, 5, 4), '#fff6ec', 0, 0.012, 0.009, { s: [0.006, 0.008, 0.004] }),
  ]);
  const stand = fuse('tkAlleyCatStand', () => [
    P(G.sph(1, 6, 5), ginger, 0, 0.016, 0, { s: [0.009, 0.008, 0.02] }),
    ball(0.0085, ginger, 0, 0.022, 0.022, null, 6, 4),
    ...[-1, 1].map((s) => P(G.cone(0.0035, 0.008, 4), ginger, s * 0.005, 0.03, 0.022)),
    ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => blk(0.004, 0.012, 0.004, ginger, a * 0.005, 0, b * 0.012)),
  ]);
  cat.add(sit, stand);
  const tail = live(group(0, 0.008, -0.012));
  tail.add(P(G.cyl(0.0022, 0.0026, 0.024, 4), ginger, 0, 0.011, -0.004, { r: [-0.4, 0, 0] }));
  cat.add(tail);
  cat.rotation.y = cs > 0 ? 0.4 : -0.4;
  g.add(cat);
  ticks.push((env, ph) => {
    const u = ((env.t + ph * 4 + seed) % 10 + 10) % 10;
    const up = u > 6 && u < 8.5;
    sit.visible = !up;
    stand.visible = up;
    tail.position.set(0, up ? 0.018 : 0.008, up ? -0.02 : -0.012);
    tail.rotation.set(up ? -0.9 : 0, 0, Math.sin(env.t * (up ? 6 : 2.5) + ph) * 0.4);
  });
  g.userData.tick = (env, ph = 0) => ticks.forEach((t) => t(env, ph));
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A bicycle park by the kerb: a pale slab with a yellow line, a low rail behind, bikes of every
 * colour nosed in at a slant with a gap or two, a little pay post and a bollard at each end. A
 * leek sticks out of one basket; a cat sleeps curled in another and lifts its head to look round
 * now and then. Row along X, the bikes' fronts to +z.
 */
export function tkBikePark({ length = 0.26, seed = 1 } = {}) {
  const g = group();
  const R = rng(seed);
  g.add(blk(length, 0.005, 0.1, '#cfc8bb', 0, 0, 0));
  g.add(blk(length - 0.01, 0.0015, 0.006, '#f2c94c', 0, 0.005, 0.044, FLAT));
  // The rail behind the rear wheels.
  g.add(blk(length - 0.02, 0.004, 0.004, '#8a8794', 0, 0.03, -0.044));
  for (let i = 0; i < 4; i++) g.add(blk(0.005, 0.034, 0.005, '#8a8794', mm(-length / 2 + 0.01 + (i * (length - 0.02)) / 3), 0, -0.044, FLAT));
  // The bikes.
  const frames = ['#e8352f', '#f2ede2', '#3a72d8', '#ffd23f', '#33b56a', '#ff8fb5', '#2b2733', '#7b4fb8', '#3fb0e8', '#ff8a3c'];
  const STEP = 0.029;
  const m = Math.floor((length - 0.04) / STEP);
  const gaps = new Set([2 + Math.floor(R() * 3)]);
  let catAt = null;
  let leekAt = null;
  for (let i = 0; i < m; i++) {
    if (gaps.has(i)) continue;
    const x = mm(-length / 2 + 0.028 + i * STEP);
    const bike = group(x, 0.005, 0.0);
    bike.rotation.y = 0.12;
    for (const p of bikeParts(frames[(i * 3 + seed) % frames.length], { basket: i % 3 !== 1, seat: i % 4 === 2 ? '#6b4231' : T.ink })) bike.add(p);
    g.add(bike);
    if (i % 3 !== 1) {
      if (catAt === null && i >= 4) catAt = i;
      else if (leekAt === null && i !== catAt) leekAt = i;
    }
  }
  const basketAt = (i) => [mm(-length / 2 + 0.028 + i * STEP + Math.sin(0.12) * 0.035), mm(Math.cos(0.12) * 0.035)];
  if (leekAt !== null) {
    const [x, z] = basketAt(leekAt);
    g.add(P(G.cyl(0.003, 0.003, 0.05, 5), '#f2ede2', x, 0.06, z, { r: [0.5, 0, 0.3] }));
    g.add(P(G.cyl(0.0035, 0.002, 0.03, 5), '#5fb85a', mm(x - 0.009), 0.09, mm(z + 0.016), { r: [0.5, 0, 0.3] }));
  }
  // The cat curled in a basket.
  const [kx, kz] = basketAt(catAt === null ? 0 : catAt);
  g.add(P(G.sph(1, 7, 5), '#3d3f52', kx, 0.063, kz, { s: [0.011, 0.006, 0.01] }));
  const head = live(group(kx, 0.066, mm(kz + 0.006)));
  head.add(ball(0.006, '#3d3f52', 0, 0.002, 0, null, 6, 4));
  for (const s of [-1, 1]) head.add(P(G.cone(0.0028, 0.006, 4), '#3d3f52', s * 0.0035, 0.008, 0));
  for (const s of [-1, 1]) head.add(ball(0.0014, '#ffd23f', s * 0.0025, 0.003, 0.0055, FLAT, 4, 3));
  g.add(head);
  // The pay post, the bollards.
  const px = mm(length / 2 - 0.01);
  g.add(blk(0.012, 0.05, 0.012, '#c3c7d3', px, 0.005, -0.02));
  g.add(box(0.002, 0.016, 0.009, glow('#7fd3ff', '#3fb0e8', 0.6), mm(px - 0.007), 0.04, -0.02, FLAT));
  g.add(ball(0.003, glow('#5dff9a', '#2adf6a', 0.8), mm(px - 0.007), 0.026, -0.02, FLAT, 4, 3));
  for (const s of [-1, 1]) g.add(cyl(0.005, 0.006, 0.03, 6, '#565f78', mm(s * (length / 2 - 0.006)), 0.005, 0.038));
  g.userData.tick = (env, ph = 0) => {
    const u = ((env.t * 0.13 + ph + seed * 0.3) % 1 + 1) % 1;
    const up = hump(u, 0.55, 0.85);
    head.position.y = 0.066 + up * 0.008;
    head.rotation.y = up * Math.sin(env.t * 1.5) * 0.8;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A long raised planter of granite: clipped azalea mounds in pink and magenta bloom, a slim young
 * tree, a lamp post with two globes, and a bench along its front where a girl sits with her phone
 * and swings her feet; a sparrow hops about on the paving before her. Row along X, the bench to +z.
 */
export function tkPlanter({ length = 0.26, seed = 1 } = {}) {
  const g = group();
  const R = rng(seed);
  g.add(blk(length, 0.04, 0.05, '#c9c3cf', 0, 0, -0.01));
  g.add(blk(length + 0.006, 0.006, 0.056, '#e0dbe4', 0, 0.04, -0.01));
  g.add(blk(length - 0.01, 0.002, 0.042, '#6b4a3a', 0, 0.046, -0.01, FLAT));
  const blooms = ['#ff6fa8', '#d9369a', '#ffffff', '#ff9ac0'];
  const TX = mm(length * 0.2);
  const LX = mm(-length * 0.4);
  const mounds = 6;
  for (let i = 0; i < mounds; i++) {
    const x = mm(-length / 2 + 0.024 + (i * (length - 0.048)) / (mounds - 1));
    if (Math.abs(x - TX) < 0.02 || Math.abs(x - LX) < 0.02) continue;
    const r = mm(0.019 + R() * 0.006);
    g.add(P(G.ico(r, 0), i % 2 ? '#3f9a4a' : '#4fae52', x, 0.054, -0.01, { s: [1.15, 0.75, 1.0], r: [0, R() * 3, 0] }));
    for (let j = 0; j < 4; j++) {
      const a = j * 1.6 + i;
      g.add(ball(0.0055, blooms[(i + j) % blooms.length], mm(x + Math.cos(a) * r * 0.7), mm(0.06 + (j % 2) * 0.005), mm(-0.01 + Math.sin(a) * r * 0.6), FLAT, 4, 3));
    }
  }
  // The young tree.
  g.add(cyl(0.005, 0.007, 0.15, 6, '#7a6460', TX, 0.046, -0.01));
  g.add(cyl(0.012, 0.012, 0.004, 8, '#565f78', TX, 0.048, -0.01, FLAT));
  for (const [dx, dy, dz, r, c] of [[0, 0.2, -0.01, 0.042, '#5fb85a'], [0.026, 0.175, 0.0, 0.03, '#7fcf5a'], [-0.024, 0.18, -0.02, 0.032, '#4fae52'], [0.004, 0.235, -0.014, 0.026, '#8fd86a']]) {
    g.add(P(G.ico(r, 0), c, mm(TX + dx), dy, dz, { s: [1, 0.85, 1] }));
  }
  // The lamp post.
  g.add(cyl(0.004, 0.006, 0.22, 6, '#3d3f52', LX, 0.046, -0.01));
  for (const s of [-1, 1]) {
    g.add(beam([LX, 0.25, -0.01], [mm(LX + s * 0.026), 0.258, -0.01], 0.003, '#3d3f52'));
    g.add(ball(0.009, glow('#fff6d0', '#ffe08a', 0.7), mm(LX + s * 0.026), 0.25, -0.01, FLAT, 6, 4));
  }
  g.add(ball(0.005, '#3d3f52', LX, 0.268, -0.01, FLAT, 4, 3));
  // The bench and the girl on it.
  const BX = mm(-length * 0.08);
  g.add(blk(0.1, 0.005, 0.022, '#c9925e', BX, 0.028, 0.028));
  for (let j = 0; j < 3; j++) g.add(box(0.1, 0.001, 0.002, '#a8693e', BX, 0.0335, mm(0.02 + j * 0.008), FLAT));
  for (const dx of [-0.04, 0.04]) g.add(blk(0.004, 0.028, 0.018, '#565f78', mm(BX + dx), 0, 0.028, FLAT));
  const girl = ghost(fuse('tkBenchGirl', () => [
    P(G.cyl(0.02, 0.026, 0.07, 6), '#ff8fb5', 0, 0.035, 0),
    P(G.sph(0.03, 7, 5), SKIN[2], 0, 0.1, 0),
    P(G.sph(0.032, 7, 5), '#2b2733', 0, 0.106, -0.006, { s: [1, 0.9, 1] }),
    box(0.012, 0.02, 0.003, glow('#bfe6ff', '#7fd3ff', 0.8), 0, 0.075, 0.034, { r: [-0.6, 0, 0], noCast: true }),
    ...[-1, 1].map((s) => box(0.008, 0.008, 0.03, '#ff8fb5', s * 0.012, 0.06, 0.02, FLAT)),
  ]));
  girl.scale.setScalar(0.7);
  girl.position.set(mm(BX - 0.02), 0.033, 0.026);
  g.add(girl);
  const legs = [-1, 1].map((s) => {
    const leg = live(group(mm(BX - 0.02 + s * 0.0085), 0.03, 0.04));
    leg.add(box(0.006, 0.026, 0.006, SKIN[2], 0, -0.013, 0, FLAT));
    leg.add(box(0.007, 0.005, 0.01, '#e8352f', 0, -0.027, 0.002, FLAT));
    g.add(leg);
    return leg;
  });
  // The sparrow.
  const bird = live(group());
  bird.add(P(G.sph(1, 6, 4), '#8a6a4a', 0, 0.008, 0, { s: [0.006, 0.006, 0.009] }));
  bird.add(ball(0.0045, '#6b4a3a', 0, 0.014, 0.006, null, 5, 4));
  bird.add(P(G.cone(0.0015, 0.004, 3), '#ffd23f', 0, 0.014, 0.011, { r: [RIGHT, 0, 0], noCast: true }));
  bird.add(box(0.003, 0.002, 0.008, '#5a4a3a', 0, 0.009, -0.01, { r: [0.4, 0, 0], noCast: true }));
  g.add(bird);
  const hops = [[0.04, 0.07], [0.06, 0.075], [0.075, 0.066], [0.06, 0.062]];
  g.userData.tick = (env, ph = 0) => {
    legs.forEach((leg, i) => { leg.rotation.x = Math.sin(env.t * 3 + i * Math.PI + ph) * 0.35; });
    girl.rotation.x = Math.sin(env.t * 0.8 + ph) * 0.04;
    const t = env.t * 1.2 + ph * 3 + seed;
    const i = ((Math.floor(t) % hops.length) + hops.length) % hops.length;
    const f = t - Math.floor(t);
    const a = hops[i];
    const b = hops[(i + 1) % hops.length];
    const k = smooth(f / 0.3);
    bird.position.set(mm(BX + lerp(a[0], b[0], k)), Math.sin(clamp01(f / 0.3) * Math.PI) * 0.01, lerp(a[1], b[1], k));
    bird.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]) + (f > 0.5 ? Math.sin(env.t * 9) * 0.3 : 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// @@end
