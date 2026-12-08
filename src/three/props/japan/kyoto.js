// Kyoto: the Golden Pavilion on its mirror pond (T), the Thousand Gates (R), the Bamboo Grove (L).
// Kinds start with ky. docs/japan.md is the plan; docs/modelling.md says how a prop is made.
//
// Conventions as in the rest of Japan: a prop stands on y = 0 with its origin at the centre of its
// footprint, its front to +z; a bridge runs along X with its roadway at bank level (the water's
// surface is 0.08 below). The gate tunnel and the little scenes are written in their face's own
// coordinates (placed at the face centre with reach 1). Whatever stands on a `hill` works out the
// ground under it with hillY(), which follows the hill's own faceted dome exactly.
import * as THREE from 'three';
import { G, P, group, geo, glow, pierced, turned, bar, polySlab, railing } from '../../kit.js';
import {
  fuse, live, ghost, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, lerp, along, pathLength, personParts,
  burst, burstPose, WATER_DROPS, STILL,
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
const egg = (sx, sy, sz, c, x = 0, y = 0, z = 0, o = {}) => P(G.sph(1, o.w || 7, o.h || 5), c, x, y, z, { r: o.r, noCast: o.noCast, s: [mm(sx), mm(sy), mm(sz)] });
const rock = (r, c, x, y, z, s = [1, 0.7, 1], rot = [0, 0, 0]) => P(G.dod(mm(r)), c, x, y, z, { s, r: rot });
/** The water's surface, below the land. */
const WY = -0.08;

/** Kyoto's colours: gold leaf and cypress shingle, vermilion and black, moss, gravel, bamboo. */
const K = {
  shingle: '#5d4c48', shingleDark: '#45383a', shingleLight: '#7a665d',
  wood: '#c99a68', woodDark: '#7c5134', woodDeep: '#4e3226', plaster: '#fbf4e4', plasterShade: '#e9dcc2',
  verm: '#e8452c', vermDark: '#bf3322', vermOld: '#ee6a36', vermNew: '#f2502a', black: '#27232b', ink: '#1d1b22',
  stone: '#d8d1c3', stoneDark: '#aaa293', stoneLight: '#ebe6da', stoneWarm: '#c8b89c',
  moss: '#6cc24e', mossDark: '#459e40', mossLight: '#9ad65c',
  gravel: '#f2ede1', gravelLine: '#dcd3bf', foam: '#f4fbff', water: '#9fdcf2',
  maple: '#e8402c', mapleOrange: '#f77b2a', leaf: '#4fb85a', leafDark: '#33994a',
  bamboo: '#7ccc4c', bambooDark: '#4f9e3c', bambooLight: '#b8e070', bambooOld: '#c9c46a',
  thatch: '#c09a5c', thatchDark: '#987640', earth: '#e6cfa2', paper: '#fff4dc', white: '#fffaf0',
  red: '#d9332a', redCloth: '#e23b33', night: '#2b2630', robe: '#3b3440', saffron: '#f0a23a',
  fox: '#ec8a3c', foxDark: '#c4622a', heron: '#d3d7e0', heronDark: '#8f95a8', koi: '#ff7a2e',
};
const gold = () => glow('#f7c63e', '#e39c00', 0.42);
const lit = () => glow('#ffe9b0', '#ffb43a', 0.85);

function rng(seed) {
  let a = (Math.imul((seed | 0) + 97, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];
const wrap = (v, n) => ((v % n) + n) % n;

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

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out from the centre. */
function sideOf(parent, cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  parent.add(s);
  return s;
}

// ---------------------------------------------------------------- shapes of our own

/** Triangles from a list of [a, b, c, hint], each turned to face along its hint (the way out). */
function facing(list) {
  const out = [];
  const u = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (const [a, b, c, hint] of list) {
    u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    v.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    u.cross(v);
    if (u.x * hint[0] + u.y * hint[1] + u.z * hint[2] < 0) out.push(...a, ...c, ...b);
    else out.push(...a, ...b, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * A Japanese roof over a w × d rectangle, its eaves at y = 0, rising concave to a ridge `ridge`
 * long along X (0 makes a pyramid) at height h. The corners of the eaves sweep up by `lift` × h.
 * `top` under 1 cuts it off level at that fraction of the way in: the skirt roof between storeys.
 * `th` is the depth of the eave board.
 */
function eaveRoof(w, d, h, { ridge = 0, lift = 0.25, top = 1, th = 0.012, n = 4, curve = 1.8 } = {}) {
  return geo(`kyRoof|${w}|${d}|${h}|${ridge}|${lift}|${top}|${th}|${n}|${curve}`, () => {
    const L = lift * h;
    const ring = (s, dy = 0) => {
      const hx = w / 2 + (ridge / 2 - w / 2) * s;
      const hz = (d / 2) * (1 - s);
      const corners = [[hx, hz], [-hx, hz], [-hx, -hz], [hx, -hz]];
      const pts = [];
      for (let k = 0; k < 4; k++) {
        const [ax, az] = corners[k];
        const [bx, bz] = corners[(k + 1) % 4];
        for (let i = 0; i < n; i++) {
          const q = i / n;
          const c = Math.abs(2 * q - 1) ** 3;
          const grow = 1 + 0.05 * c * (1 - s);
          pts.push([(ax + (bx - ax) * q) * grow, h * s ** curve + dy + L * c * (1 - s) ** 2, (az + (bz - az) * q) * grow]);
        }
      }
      return pts;
    };
    const steps = [0, 0.14, 0.3, 0.48, 0.66, 0.83, 1].map((s) => s * top);
    const rings = steps.map((s) => ring(s));
    const under = ring(0, -th);
    const list = [];
    const m = under.length;
    const quad = (a, b, c, d2, hint) => {
      list.push([a, b, c, hint], [a, c, d2, hint]);
    };
    const last = rings[rings.length - 1];
    const cap = [0, h * top ** curve, 0];
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m;
      const mid = [(under[i][0] + under[j][0]) / 2, 0, (under[i][2] + under[j][2]) / 2];
      quad(under[i], under[j], rings[0][j], rings[0][i], mid);
      list.push([under[i], under[j], [0, -th, 0], [0, -1, 0]]);
      for (let k = 0; k < rings.length - 1; k++) quad(rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], [mid[0], 1, mid[2]]);
      if (top < 1) list.push([last[i], last[j], cap, [0, 1, 0]]);
    }
    return facing(list);
  });
}

/**
 * The skirt roof between two storeys: it runs out `over` past a wi × di floor above it and drops
 * `rise` to its eaves. Returns the geometry; its flat top is the floor of the storey above.
 */
function skirtRoof(wi, di, over, rise, { lift = 0.022, curve = 1.3, th = 0.012 } = {}) {
  const w = wi + over * 2;
  const d = di + over * 2;
  const s = 1 - di / d;
  const ridge = Math.max(0, (2 * (wi / 2 - (w / 2) * (1 - s))) / s);
  const h = rise / s ** curve;
  return eaveRoof(mm(w), mm(d), mm(h), { ridge: mm(ridge), top: mm(s), lift: mm(lift / h), curve, th });
}

/** A ridge cap along X with its ends curled up: the tiles at the ends of a ridge. */
function ridgeCap(len, color, y, { t = 0.012, curl = 0.016, x = 0, z = 0 } = {}) {
  return [
    box(len, t, t, color, x, y + t / 2, z),
    ...[-1, 1].map((s) => box(t * 1.3, curl + t, t * 1.3, color, mm(x + s * (len / 2)), y + (curl + t) / 2, z, { r: [0, 0, -s * 0.3] })),
  ];
}

/** A lattice shutter in a frame facing +z: a dark board with light bars, w × h from (x, y). */
function latticeParts(w, h, x, y, { frame = K.woodDeep, bars = K.wood, cols = 3, rows = 3, z = 0 } = {}) {
  const parts = [box(w, h, 0.004, frame, x, y + h / 2, z + 0.002)];
  for (let i = 1; i < cols; i++) parts.push(box(0.003, h - 0.004, 0.003, bars, mm(x - w / 2 + (i * w) / cols), y + h / 2, z + 0.005, FLAT));
  for (let j = 1; j < rows; j++) parts.push(box(w - 0.004, 0.003, 0.003, bars, x, mm(y + (j * h) / rows), z + 0.005, FLAT));
  return parts;
}

// ---------------------------------------------------------------- the hills

/**
 * The faceted dome of the `hill` kind (G.dome(1, 8, 3), scaled r, h, r), as triangles in plan:
 * whatever stands on a hill asks hillY for the ground under it, so that it neither floats nor sinks.
 */
const DOME = (() => {
  const grid = [];
  for (let iy = 0; iy <= 3; iy++) {
    const th = (iy / 3) * RIGHT;
    const row = [];
    for (let ix = 0; ix <= 8; ix++) {
      const ph = (ix / 8) * TAU;
      row.push([-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th)]);
    }
    grid.push(row);
  }
  const out = [];
  for (let iy = 0; iy < 3; iy++) {
    for (let ix = 0; ix < 8; ix++) {
      const a = grid[iy][ix + 1];
      const b = grid[iy][ix];
      const c = grid[iy + 1][ix];
      const d = grid[iy + 1][ix + 1];
      if (iy !== 0) out.push([a, b, d]);
      out.push([b, c, d]);
    }
  }
  return out;
})();

function domeY(x, z) {
  if (x * x + z * z > 1) return 0;
  for (const [a, b, c] of DOME) {
    const det = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
    if (Math.abs(det) < 1e-9) continue;
    const l1 = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / det;
    const l2 = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / det;
    const l3 = 1 - l1 - l2;
    if (l1 >= -1e-6 && l2 >= -1e-6 && l3 >= -1e-6) return l1 * a[1] + l2 * b[1] + l3 * c[1];
  }
  return 0;
}

/** The ground's height at x, z among hills given as [cx, cz, r, h] (all in one frame). */
function hillY(hills, x, z) {
  let y = 0;
  for (const [cx, cz, r, h] of hills || []) y = Math.max(y, domeY((x - cx) / r, (z - cz) / r) * h);
  return y;
}

// ---------------------------------------------------------------- people of Kyoto

/** A peg person in a kimono with an obi, as parts at x, z: `colors` [kimono, obi]. */
function kimonoParts(colors, { x = 0, y = 0, z = 0, head = SKIN[0], hair = K.ink, parasol = null } = {}) {
  const [cloth, obi] = colors;
  const parts = [
    P(G.cyl(0.019, 0.029, 0.094, 7), cloth, x, y + 0.047, z),
    P(G.cyl(0.0205, 0.023, 0.018, 7), obi, x, y + 0.072, z, FLAT),
    box(0.02, 0.014, 0.01, obi, x, y + 0.074, z - 0.02, FLAT),
    ball(0.03, head, x, y + 0.122, z, null, 7, 5),
    ball(0.024, hair, x, y + 0.146, z - 0.008, FLAT, 6, 4),
  ];
  if (parasol) {
    parts.push(box(0.003, 0.09, 0.003, K.woodDark, x + 0.026, y + 0.13, z + 0.01, FLAT));
    parts.push(P(G.cone(0.07, 0.03, 10), parasol, x + 0.026, y + 0.19, z + 0.01, FLAT));
    parts.push(P(G.cyl(0.071, 0.071, 0.003, 10), K.white, x + 0.026, y + 0.175, z + 0.01, FLAT));
  }
  return parts;
}

/** A monk in a dark robe with a saffron stole, shaven head, as parts at x, z. */
function monkParts({ x = 0, y = 0, z = 0 } = {}) {
  return [
    P(G.cyl(0.021, 0.031, 0.095, 7), K.robe, x, y + 0.0475, z),
    box(0.012, 0.07, 0.044, K.saffron, x + 0.006, y + 0.06, z, { r: [0, 0, 0.35], noCast: true }),
    ball(0.03, SKIN[0], x, y + 0.124, z, null, 7, 5),
  ];
}

// ================================================================ T: the Golden Pavilion

/** The phoenix of the roof, feet on its origin, facing +z, wings left out (see phoenixWing). */
function phoenixParts() {
  const m = gold();
  return [
    cyl(0.003, 0.005, 0.012, 6, m, 0, 0, 0),
    egg(0.012, 0.012, 0.022, m, 0, 0.022, 0, { r: [-0.3, 0, 0] }),
    P(bar([[0, 0.026, 0.012], [0, 0.042, 0.021], [0, 0.054, 0.017]], 0.0045, { sides: 5 }), m),
    ball(0.008, m, 0, 0.058, 0.019),
    P(G.cone(0.0035, 0.012, 4), m, 0, 0.056, 0.031, { r: [RIGHT, 0, 0], noCast: true }),
    box(0.002, 0.016, 0.008, m, 0, 0.069, 0.012, { r: [-0.6, 0, 0], noCast: true }),
    ...[-1, 0, 1].map((s) => P(bar([[0, 0.02, -0.016], [s * 0.006, 0.021, -0.05], [s * 0.013, 0.028, -0.084], [s * 0.018, 0.048, -0.106]].map((p) => p.map(mm)), 0.003, { sides: 4 }), m)),
    ...[-1, 1].map((s) => ball(0.005, m, mm(s * 0.018), 0.05, -0.106, FLAT, 5, 3)),
  ];
}

/** One wing of the phoenix, hinged at the origin and reaching out along ±x (side). */
function phoenixWingParts(side) {
  const m = gold();
  return [
    box(0.04, 0.003, 0.026, m, side * 0.02, 0, 0),
    box(0.03, 0.003, 0.018, m, side * 0.05, 0.006, -0.006, { r: [0, 0, side * 0.3] }),
    ...[0, 1, 2].map((i) => box(0.005, 0.003, 0.032, m, mm(side * (0.026 + i * 0.016)), 0.002 + i * 0.003, -0.02, FLAT)),
  ];
}

/** A seated figure in gold with its halo, about 0.08 tall, facing +z. */
function buddhaParts(x, y, z) {
  const m = gold();
  return [
    cyl(0.022, 0.018, 0.012, 8, m, x, y, z),
    egg(0.022, 0.016, 0.016, m, x, y + 0.02, z + 0.002),
    egg(0.014, 0.022, 0.012, m, x, y + 0.04, z),
    ball(0.011, m, x, y + 0.068, z + 0.002, null, 7, 5),
    ball(0.005, m, x, y + 0.081, z + 0.001, FLAT, 5, 3),
    P(G.cyl(0.03, 0.03, 0.002, 12), m, x, y + 0.06, z - 0.014, { r: [RIGHT, 0, 0], noCast: true }),
  ];
}

/**
 * The Golden Pavilion, its front to +z and over the water: a stone footing that goes down into the
 * pond, a first storey of plain wood and white plaster with its lattice shutters propped open and
 * a gilded figure inside, a little fishing pavilion jutting over the water on the west; above it two
 * storeys in gold leaf with balconies, bell-shaped windows on the top one, cypress-shingle roofs
 * whose corners sweep up, and the phoenix on the peak. On the water before it lies its reflection,
 * drawn in flat colour and wavering. About 0.5 × 0.42, 0.92 high; the reflection reaches to z 0.75.
 * `phoenix` false leaves the bird to the face's little scene.
 */
export function kyGoldenPavilion({ phoenix = true } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const au = gold();
  const FRONT = 0.21;
  // ---- the footing: rough stones down to the bed of the pond at the front
  add(blk(0.52, 0.12, 0.42, K.stoneDark, 0, -0.1, 0));
  add(blk(0.53, 0.014, 0.43, K.stone, 0, 0.02, 0));
  for (let i = 0; i < 7; i++) add(rock(0.032, i % 2 ? K.stone : K.stoneWarm, mm(-0.24 + i * 0.08), -0.066, FRONT, [1.15, 0.75, 0.7], [i, i * 2.1, 0]));
  for (const sx of [-1, 1]) add(rock(0.03, K.stone, mm(sx * 0.27), -0.06, 0.12, [0.8, 0.8, 1.2], [sx, 1, 0]));

  // ---- the first storey: the Chamber of Dharma Waters, plain wood and plaster
  const y1 = 0.034;
  add(blk(0.48, 0.012, 0.37, K.wood, 0, y1, 0));
  const f0 = y1 + 0.012;
  add(blk(0.36, 0.17, 0.26, K.plaster, 0, f0, -0.01));
  add(blk(0.364, 0.016, 0.264, K.woodDark, 0, f0, -0.01));
  // the edge posts round the veranda and the head beams on them
  const px = [-0.225, -0.135, -0.045, 0.045, 0.135, 0.225];
  for (const x of px) for (const z of [-0.172, 0.172]) add(cyl(0.007, 0.007, 0.17, 6, K.woodDark, x, f0, z));
  for (const x of [-0.225, 0.225]) for (const z of [-0.06, 0.06]) add(cyl(0.007, 0.007, 0.17, 6, K.woodDark, x, f0, z));
  for (const z of [-0.172, 0.172]) add(box(0.47, 0.016, 0.014, K.woodDark, 0, f0 + 0.162, z));
  for (const x of [-0.225, 0.225]) add(box(0.014, 0.016, 0.36, K.woodDark, x, f0 + 0.162, 0));
  // the front: a shutter at each end, the middle open with its shutters propped out, the figure inside
  const front = sideOf(g, 0, -0.01, 0.13, 0, f0);
  for (const x of [-0.18, -0.09, 0.09, 0.18]) front.add(box(0.01, 0.17, 0.006, K.woodDark, x, 0.085, 0.003));
  for (const x of [-0.135, 0.135]) front.add(...latticeParts(0.078, 0.084, x, 0.07));
  front.add(box(0.172, 0.148, 0.004, K.night, 0, 0.076, 0.002, FLAT));
  front.add(...buddhaParts(0, 0.002, 0.014));
  for (const x of [-0.044, 0.044]) {
    const prop = group(x, 0.162, 0.006);
    prop.rotation.x = -1.12;
    prop.add(...latticeParts(0.084, 0.07, 0, -0.07));
    front.add(prop);
  }
  for (const k of [1, 2, 3]) {
    const half = k === 2 ? 0.13 : 0.18;
    const wall = sideOf(g, 0, -0.01, half, k, f0);
    const n = k === 2 ? 3 : 2;
    const pitch = k === 2 ? 0.11 : 0.11;
    for (let i = 0; i < n; i++) wall.add(...latticeParts(0.09, 0.08, mm((i - (n - 1) / 2) * pitch), 0.075));
    wall.add(box(k === 2 ? 0.36 : 0.26, 0.01, 0.005, K.woodDark, 0, 0.07, 0.003, FLAT));
  }
  // the fishing pavilion over the water on the west
  const fx = -0.29;
  const fz = 0.13;
  add(blk(0.1, 0.01, 0.13, K.wood, fx, y1 + 0.002, fz));
  for (const [x, z] of [[-0.045, -0.058], [0.045, -0.058], [-0.045, 0.058], [0.045, 0.058]]) add(cyl(0.006, 0.006, 0.255, 6, K.woodDark, fx + x, -0.1, fz + z));
  add(...railing(0.1, 0.03, K.woodDark, { pitch: 0.025, x: fx, y: f0, z: fz + 0.062 }));
  add(P(eaveRoof(0.15, 0.17, 0.05, { ridge: 0.07, lift: 0.3, curve: 1.3 }), K.shingle, fx, 0.15, fz));
  add(...ridgeCap(0.07, K.shingleDark, 0.198, { x: fx, z: fz, t: 0.008, curl: 0.01 }));

  // ---- the first roof, a skirt under the second storey
  const r1 = 0.214;
  add(P(skirtRoof(0.44, 0.34, 0.085, 0.04), K.shingle, 0, r1, 0));

  // ---- the second storey: the Tower of Sound Waves, in gold
  const y2 = r1 + 0.04;
  add(blk(0.44, 0.01, 0.34, K.woodDark, 0, y2, 0));
  const f2 = y2 + 0.01;
  add(blk(0.34, 0.14, 0.24, au, 0, f2, 0));
  for (const [x, z] of [[-0.17, -0.12], [0.17, -0.12], [-0.17, 0.12], [0.17, 0.12]]) add(blk(0.014, 0.14, 0.014, K.woodDeep, x, f2, z));
  for (let k = 0; k < 4; k++) {
    const along = k % 2 === 0;
    const wall = sideOf(g, 0, 0, along ? 0.12 : 0.17, k, f2);
    if (k === 0) {
      wall.add(box(0.07, 0.11, 0.004, K.night, 0, 0.055, 0.002, FLAT));
      wall.add(box(0.08, 0.008, 0.006, au, 0, 0.112, 0.004, FLAT));
      for (const x of [-0.11, 0.11]) wall.add(...latticeParts(0.075, 0.07, x, 0.035, { frame: K.woodDeep, bars: '#f7c63e', cols: 4, rows: 2 }));
      for (const x of [-0.055, 0.055]) wall.add(box(0.01, 0.14, 0.006, K.woodDeep, x, 0.07, 0.003));
    } else {
      const n = along ? 3 : 2;
      for (let i = 0; i < n; i++) wall.add(...latticeParts(0.068, 0.07, mm((i - (n - 1) / 2) * (along ? 0.11 : 0.1)), 0.035, { frame: K.woodDeep, bars: '#f7c63e', cols: 4, rows: 2 }));
    }
    wall.add(box(along ? 0.34 : 0.24, 0.012, 0.006, K.woodDeep, 0, 0.128, 0.003, FLAT));
    // the balcony: gilt balusters, a dark hand rail
    const deck = sideOf(g, 0, 0, along ? 0.164 : 0.214, k, f2);
    deck.add(...railing(along ? 0.43 : 0.33, 0.034, au, { pitch: 0.03, bar: 0.004 }));
    deck.add(box(along ? 0.44 : 0.34, 0.006, 0.008, K.woodDeep, 0, 0.036, 0, FLAT));
  }

  // ---- the second roof
  const r2 = f2 + 0.14;
  add(P(skirtRoof(0.3, 0.3, 0.085, 0.04), K.shingle, 0, r2, 0));

  // ---- the third storey: the Cupola of the Ultimate, gold, its windows shaped like bells
  const y3 = r2 + 0.04;
  add(blk(0.3, 0.008, 0.3, K.woodDark, 0, y3, 0));
  const f3 = y3 + 0.008;
  add(blk(0.2, 0.12, 0.2, K.night, 0, f3, 0));
  const bell = [[-0.05, 0.026, 0.044, 0.044, 1], [0.05, 0.026, 0.044, 0.044, 1]];
  for (let k = 0; k < 4; k++) {
    const face = sideOf(g, 0, 0, 0.1, k, f3);
    face.add(P(pierced(0.22, 0.12, 0.01, bell), au, 0, 0, -0.004));
    for (const x of [-0.05, 0.05]) {
      face.add(box(0.003, 0.05, 0.003, '#f7c63e', x, 0.05, 0.004, FLAT));
      face.add(P(G.cone(0.007, 0.012, 4), au, x, 0.107, 0.006, { noCast: true }));
    }
    const deck = sideOf(g, 0, 0, 0.144, k, f3);
    deck.add(...railing(0.29, 0.03, au, { pitch: 0.03, bar: 0.004 }));
  }
  for (const [x, z] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) add(blk(0.012, 0.12, 0.012, au, x, f3, z));

  // ---- the top roof: a pyramid in shingle with gilt eaves, the finial, the phoenix
  const r3 = f3 + 0.12;
  add(P(eaveRoof(0.42, 0.42, 0.22, { lift: 0.16, curve: 1.9, th: 0.016 }), K.shingle, 0, r3, 0));
  const apex = r3 + 0.22;
  add(P(turned([[0, 0], [0.016, 0], [0.014, 0.01], [0.007, 0.016], [0.007, 0.03], [0.012, 0.034], [0, 0.036]].map((p) => p.map(mm)), 7), au, 0, apex - 0.01, 0));
  if (phoenix) {
    const bird = group(0, apex + 0.026, 0);
    bird.scale.setScalar(1.3);
    bird.add(...phoenixParts());
    for (const s of [-1, 1]) {
      const wing = group(s * 0.008, 0.032, 0);
      wing.rotation.set(0, s * 1.15, s * 0.35);
      wing.add(...phoenixWingParts(s));
      bird.add(wing);
    }
    add(bird);
  }

  // ---- the reflection on the pond: each band of the building, flattened and wavering
  const RY = WY + 0.003;
  const k = 0.6;
  const zAt = (y) => mm(FRONT + y * k);
  const bands = [
    [0.03, 0.2, 0.47, '#cdd8e0'], [0.2, 0.228, 0.6, '#4b5468'], [0.228, 0.254, 0.44, '#59617a'],
    [0.254, 0.404, 0.34, '#d9b24c'], [0.404, 0.444, 0.47, '#4b5468'], [0.444, 0.572, 0.22, '#d9b24c'],
  ];
  bands.forEach(([a, b, w, c], i) => {
    const za = zAt(a);
    const zb = zAt(b);
    const n = zb - za > 0.05 ? 3 : 1;
    for (let j = 0; j < n; j++) {
      const z0 = za + ((zb - za) * j) / n;
      add(box(mm(w * (1 - 0.03 * ((i + j) % 2))), 0.002, mm((zb - za) / n), c, mm(((i + j) % 2 ? 1 : -1) * 0.005), RY, mm(z0 + (zb - za) / n / 2), FLAT));
    }
  });
  add(box(0.06, 0.002, 0.07, '#3a4258', 0, RY, zAt(0.11), FLAT));
  add(P(polySlab([[-0.21, zAt(0.572)], [0.21, zAt(0.572)], [0.004, zAt(0.79)], [-0.004, zAt(0.79)]], 0, 0.002), '#4b5468', 0, RY - 0.001, 0, FLAT));
  add(box(0.012, 0.002, mm(zAt(0.9) - zAt(0.79)), '#d9b24c', 0, RY, mm((zAt(0.9) + zAt(0.79)) / 2), FLAT));
  // the shimmer: pale streaks that drift across the reflection
  const shimmer = ghost(fuse('kyShimmer', () => [
    box(0.2, 0.002, 0.004, K.foam, -0.04, RY + 0.002, zAt(0.15), FLAT),
    box(0.14, 0.002, 0.004, K.foam, 0.08, RY + 0.002, zAt(0.33), FLAT),
    box(0.24, 0.002, 0.004, K.foam, -0.02, RY + 0.002, zAt(0.5), FLAT),
    box(0.1, 0.002, 0.004, K.foam, 0.05, RY + 0.002, zAt(0.68), FLAT),
  ]));
  add(shimmer);
  g.userData.tick = (env, ph = 0) => {
    shimmer.position.x = Math.sin(env.t * 0.5 + ph) * 0.05;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A grey heron on a stone in the pond, legs in the shallows: it stands still, then strikes, comes
 * up with a fish wriggling in its bill, and swallows it. Every `every` seconds, by seed. Floats.
 */
export function kyHeron({ seed = 0, every = 9 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  g.add(rock(0.05, K.stoneDark, 0, -0.03, 0, [1.25, 0.8, 1.05], [0.2, s, 0]));
  g.add(rock(0.03, K.stone, 0.045, -0.03, 0.02, [1, 0.7, 1], [s, 0.4, 0]));
  g.add(P(G.cyl(0.05, 0.05, 0.004, 10), K.mossDark, -0.01, 0.0075, -0.005, { s: [1, 1, 0.8], noCast: true }));
  const FOOT = 0.009;
  for (const x of [-0.008, 0.008]) {
    g.add(box(0.004, 0.055, 0.004, '#c9a24a', x, FOOT + 0.0275, 0));
    g.add(box(0.012, 0.002, 0.016, '#c9a24a', x, FOOT + 0.001, 0.004, FLAT));
  }
  // body, hinged at the hips so that it can lean in to strike
  const body = live(group(0, FOOT + 0.055, 0));
  body.add(fuse('kyHeronBody', () => [
    egg(0.02, 0.019, 0.04, K.heron, 0, 0.012, -0.004, { r: [-0.25, 0, 0] }),
    egg(0.021, 0.012, 0.032, K.heronDark, 0, 0.018, -0.014, { r: [-0.3, 0, 0] }),
    box(0.012, 0.004, 0.03, K.heronDark, 0, 0.012, -0.044, { r: [0.4, 0, 0], noCast: true }),
  ]));
  g.add(body);
  const neck = live(group(0, 0.024, 0.026));
  neck.add(fuse('kyHeronNeck', () => [
    P(bar([[0, 0, 0], [0, 0.022, 0.012], [0, 0.04, 0.0], [0, 0.058, 0.006]], 0.0055, { sides: 5 }), K.white),
    egg(0.011, 0.01, 0.014, K.white, 0, 0.062, 0.008),
    P(G.cone(0.0045, 0.03, 4), '#f2b83a', 0, 0.06, 0.03, { r: [RIGHT, 0, 0], noCast: true }),
    box(0.003, 0.003, 0.022, K.ink, 0, 0.066, -0.01, { r: [0.4, 0, 0], noCast: true }),
    box(0.012, 0.002, 0.004, K.ink, 0, 0.064, 0.012, FLAT),
  ]));
  body.add(neck);
  const fish = ghost(fuse('kyHeronFish', () => [
    egg(0.004, 0.006, 0.014, '#cfe3ef', 0, 0, 0),
    box(0.002, 0.008, 0.006, '#a9c6d8', 0, 0, -0.016, FLAT),
  ]));
  fish.position.set(0, 0.06, 0.05);
  neck.add(fish);
  g.userData.tick = (env, ph = 0) => {
    const c = wrap(env.t + s * 3.7 + ph * 2, every);
    const strike = hump(c, 0.4, 1.4);
    const gulp = c > 1.2 && c < 3.6;
    body.rotation.x = strike * 0.55;
    neck.rotation.x = strike * 1.05 + (gulp ? hump(c, 2.6, 3.6) * -0.5 : 0) + Math.sin(env.t * 0.7 + s) * 0.05;
    neck.rotation.y = c > 4 ? Math.sin(env.t * 0.5 + s) * 0.5 : 0;
    fish.visible = gulp && c < 3.2;
    fish.rotation.y = Math.sin(env.t * 30) * 0.5;
  };
  g.userData.tick(STILL, 0);
  return g;
}
kyHeron.level = 'water';

/**
 * A dry garden: a bed of white gravel raked into lines, rings drawn round three islands of rock and
 * moss, a kerb of dark stone; a monk walks the front of it pulling his rake. w × d.
 */
export function kyZenGarden({ w = 0.5, d = 0.34, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 5);
  const W = mm(w);
  const D = mm(d);
  g.add(blk(W, 0.01, D, K.gravel, 0, 0, 0));
  for (const s of [-1, 1]) {
    g.add(blk(W + 0.028, 0.018, 0.014, K.stoneDark, 0, 0, mm(s * (D / 2 + 0.007))));
    g.add(blk(0.014, 0.018, D, K.stoneDark, mm(s * (W / 2 + 0.007)), 0, 0));
  }
  // three islands of rock: where they sit, how big
  const isles = [
    [-W * 0.27, -D * 0.12, 0.055], [W * 0.12, -D * 0.2, 0.04], [W * 0.3, D * 0.08, 0.034],
  ].map(([x, z, r]) => [mm(x + (Q() - 0.5) * 0.03), mm(z + (Q() - 0.5) * 0.02), r]);
  const tones = [K.stoneDark, K.stoneWarm, '#9d9488', K.stone];
  isles.forEach(([x, z, r], i) => {
    g.add(P(G.cyl(mm(r * 0.95), mm(r * 1.05), 0.012, 9), i % 2 ? K.moss : K.mossDark, x, 0.012, z, { noCast: true }));
    g.add(rock(r * 0.75, tones[i], x, 0.03, z, [1, 1.4 - i * 0.2, 0.9], [i, Q() * 3, 0.2]));
    g.add(rock(r * 0.42, tones[(i + 2) % 4], mm(x + r * 0.6), 0.02, mm(z + r * 0.3), [1, 0.9, 1], [Q() * 3, i, 0]));
    if (i === 0) g.add(rock(r * 0.36, tones[3], mm(x - r * 0.62), 0.016, mm(z - r * 0.2), [1.2, 0.8, 1], [1, 2, 0]));
    for (const k of [1.45, 1.9]) g.add(P(G.tor(mm(r * k), 0.0028, 3, 18), K.gravelLine, x, 0.011, z, { r: [RIGHT, 0, 0], noCast: true }));
  });
  // the raked lines, broken round the rings
  for (let z = -D / 2 + 0.02; z < D / 2 - 0.01; z += 0.022) {
    let cuts = [];
    for (const [x, zc, r] of isles) {
      const R = r * 1.9 + 0.01;
      const dz = z - zc;
      if (Math.abs(dz) < R) {
        const half = Math.sqrt(R * R - dz * dz);
        cuts.push([x - half, x + half]);
      }
    }
    cuts = cuts.sort((a, b) => a[0] - b[0]);
    let x0 = -W / 2 + 0.008;
    const segs = [];
    for (const [a, b] of cuts) {
      if (a > x0) segs.push([x0, a]);
      x0 = Math.max(x0, b);
    }
    if (W / 2 - 0.008 > x0) segs.push([x0, W / 2 - 0.008]);
    for (const [a, b] of segs) if (b - a > 0.01) g.add(box(mm(b - a), 0.003, 0.004, K.gravelLine, mm((a + b) / 2), 0.0115, mm(z), FLAT));
  }
  // the monk and his rake
  const monk = fuse('kyMonkRake', () => [
    ...monkParts(),
    box(0.004, 0.004, 0.11, K.woodDark, 0.02, 0.06, -0.05, { r: [-0.55, 0, 0], noCast: true }),
    box(0.05, 0.008, 0.006, K.woodDark, 0.02, 0.016, -0.1, FLAT),
  ]);
  monk.scale.setScalar(0.85);
  g.add(monk);
  const lane = mm(D / 2 - 0.045);
  const reach = W / 2 - 0.07;
  g.userData.tick = (env, ph = 0) => {
    const a = env.t * 0.3 + ph + seed;
    const x = Math.sin(a) * reach;
    monk.position.set(x, 0.01, lane);
    monk.rotation.y = Math.cos(a) >= 0 ? RIGHT : -RIGHT;
    monk.position.y = 0.01 + Math.abs(Math.sin(env.t * 6)) * 0.003;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The thatched tea hut on its mossy rise: earthen walls on a stone plinth, a round window with a
 * bamboo cross, the low crawl-in door, a heavy thatch with a bamboo ridge; beside it the stone
 * basin fed by a bamboo pipe, and the deer-scarer, a bamboo tube that fills, tips and clacks.
 */
export function kyTeaHut({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(G.cyl(0.2, 0.22, 0.016, 10), K.mossDark, 0, 0.008, 0.01, { s: [1, 1, 0.85] }));
  add(blk(0.2, 0.022, 0.16, K.stone, 0, 0.012, 0));
  add(blk(0.17, 0.11, 0.13, K.earth, 0, 0.034, 0));
  for (const [x, z] of [[-0.085, -0.065], [0.085, -0.065], [-0.085, 0.065], [0.085, 0.065]]) add(cyl(0.007, 0.008, 0.118, 6, K.woodDark, x, 0.032, z));
  add(box(0.18, 0.01, 0.14, K.woodDark, 0, 0.145, 0));
  const front = sideOf(g, 0, 0, 0.065, 0, 0.034);
  front.add(box(0.06, 0.06, 0.004, K.night, 0.03, 0.06, 0.002, FLAT));
  front.add(P(G.cyl(0.032, 0.032, 0.006, 14), K.earth, 0.03, 0.06, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
  front.add(P(G.tor(0.026, 0.004, 3, 14), K.woodDark, 0.03, 0.06, 0.008, FLAT));
  front.add(box(0.004, 0.05, 0.004, K.bambooOld, 0.03, 0.06, 0.009, FLAT));
  front.add(box(0.05, 0.004, 0.004, K.bambooOld, 0.03, 0.06, 0.009, FLAT));
  front.add(box(0.032, 0.036, 0.004, K.woodDeep, -0.045, 0.025, 0.003, FLAT));
  front.add(box(0.028, 0.004, 0.006, K.woodDark, -0.045, 0.045, 0.004, FLAT));
  for (const x of [-0.02, 0.07]) front.add(box(0.006, 0.11, 0.004, K.woodDark, x, 0.055, 0.003, FLAT));
  // the thatch, thick and soft-edged, with a ridge of bamboo bound in black
  add(P(eaveRoof(0.27, 0.24, 0.12, { ridge: 0.1, lift: 0.06, curve: 1.15, th: 0.03 }), K.thatch, 0, 0.17, 0));
  add(P(eaveRoof(0.275, 0.245, 0.02, { ridge: 0.2, lift: 0.3, curve: 1, th: 0.008, top: 0.25 }), K.thatchDark, 0, 0.142, 0));
  add(...ridgeCap(0.13, K.bambooOld, 0.284, { t: 0.016, curl: 0.012 }));
  for (const x of [-0.04, 0, 0.04]) add(box(0.006, 0.02, 0.02, K.ink, x, 0.3, 0, FLAT));
  // stepping stones up to the door
  for (const [x, z, r] of [[-0.05, 0.115, 0.022], [-0.02, 0.165, 0.02], [0.03, 0.21, 0.024]]) add(P(G.cyl(r, r * 1.05, 0.01, 7), K.stoneLight, x, 0.01, z, { s: [1, 1, 0.8] }));
  // the basin and the bamboo pipe that feeds it
  const bx = 0.15;
  const bz = 0.12;
  add(rock(0.03, K.stoneDark, bx, 0.012, bz, [1.3, 0.7, 1.2], [0.3, seed, 0]));
  add(cyl(0.024, 0.028, 0.03, 8, K.stone, bx, 0.01, bz));
  add(P(G.cyl(0.018, 0.018, 0.002, 10), K.water, bx, 0.039, bz, FLAT));
  add(box(0.004, 0.06, 0.004, K.bambooDark, bx + 0.06, 0.03, bz - 0.02));
  add(beam([bx + 0.06, 0.058, bz - 0.02], [bx + 0.012, 0.05, bz], 0.007, K.bamboo));
  add(box(0.05, 0.003, 0.004, K.woodDark, bx - 0.005, 0.042, bz + 0.006, { r: [0, 0.4, 0.15], noCast: true }));
  add(cyl(0.006, 0.005, 0.008, 6, K.woodDark, bx - 0.028, 0.04, bz + 0.016, FLAT));
  // the deer-scarer: a tube on a pivot that fills, tips onto a stone, and swings back
  const sx = 0.17;
  const sz = 0.02;
  for (const s of [-1, 1]) add(blk(0.006, 0.05, 0.006, K.bambooDark, sx, 0, sz + s * 0.012));
  add(rock(0.014, K.stone, sx - 0.045, 0.006, sz, [1, 0.7, 1]));
  add(beam([sx + 0.07, 0.07, sz], [sx + 0.03, 0.062, sz], 0.006, K.bamboo));
  const tube = live(group(sx, 0.045, sz));
  tube.add(fuse('kyScarer', () => [
    P(G.cyl(0.007, 0.007, 0.09, 6), K.bamboo, -0.01, 0, 0, { r: [0, 0, RIGHT] }),
    P(G.cyl(0.0075, 0.0075, 0.004, 6), K.bambooLight, -0.01, 0, 0, { r: [0, 0, RIGHT], noCast: true }),
  ]));
  add(tube);
  const drip = ghost(live(ball(0.004, K.water, bx + 0.012, 0.05, bz, FLAT, 4, 3)));
  add(drip);
  g.userData.tick = (env, ph = 0) => {
    const c = wrap(env.t + ph * 3 + seed, 4.5);
    const fill = smooth(c / 3.6);
    const tip = c > 3.6 ? hump(c, 3.6, 4.5) : 0;
    tube.rotation.z = -0.32 + fill * 0.12 + tip * 0.62;
    const f = wrap(env.t * 1.6, 1);
    drip.position.y = 0.05 - f * 0.012;
    drip.visible = f < 0.8;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The Dragon Gate falls: a cliff of stacked dark stones with a white ribbon of water dropping from
 * its lip into the pond (it streams), foam at its foot and, half out of the water, the carp stone
 * leaping up it. Its foot is at the bank (z 0.05), the falls face +z over the water.
 */
export function kyDragonGate({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 11);
  const tones = [K.stoneDark, '#8f877c', '#a39a8c', K.stoneWarm];
  add(rock(0.09, tones[0], 0, 0.03, -0.04, [1.3, 1, 0.8], [0.2, 0.5, 0]));
  add(rock(0.07, tones[1], -0.075, 0.1, -0.03, [0.9, 1.5, 0.8], [0.4, 1.1, 0.1]));
  add(rock(0.065, tones[2], 0.08, 0.09, -0.035, [0.9, 1.6, 0.8], [1.2, 0.3, 0.2]));
  add(rock(0.05, tones[3], -0.05, 0.19, -0.04, [1, 1, 0.9], [0.6, 2, 0]));
  add(rock(0.055, tones[0], 0.05, 0.19, -0.05, [1.1, 0.9, 1], [2, 0.7, 0]));
  add(rock(0.04, tones[1], 0.0, 0.215, -0.07, [1.2, 0.8, 1], [1, 1, 1]));
  add(rock(0.05, tones[2], -0.11, 0.02, 0.03, [1, 0.8, 1], [Q() * 3, 1, 0]));
  add(rock(0.045, tones[3], 0.11, 0.0, 0.04, [1, 0.8, 1], [Q() * 3, 2, 0]));
  for (const [x, y, z] of [[-0.06, 0.25, -0.05], [0.07, 0.24, -0.06], [-0.12, 0.08, 0.02]]) add(egg(0.03, 0.012, 0.025, K.moss, x, y, z));
  // the water: a sheet from the lip down to the pond
  const top = 0.2;
  add(box(0.05, mm(top - WY), 0.006, K.water, 0, mm((top + WY) / 2), 0.03, FLAT));
  add(box(0.056, 0.008, 0.03, K.water, 0, top + 0.002, 0.016, FLAT));
  const streams = live(fuse('kyFallsStreaks', () => {
    const parts = [];
    for (let i = 0; i < 6; i++) parts.push(box(0.006, 0.05, 0.002, K.foam, mm(-0.018 + (i % 4) * 0.012), mm(i * 0.06), 0.034, FLAT));
    return parts;
  }));
  const holder = group(0, 0, 0);
  holder.add(streams);
  add(holder);
  const foam = live(fuse('kyFallsFoam', () => [
    P(G.ico(0.03, 0), K.foam, 0, 0, 0, { s: [1.3, 0.35, 1], noCast: true }),
    P(G.ico(0.018, 0), K.white, 0.03, 0, 0.02, { s: [1, 0.4, 1], noCast: true }),
    P(G.ico(0.016, 0), K.white, -0.03, 0, 0.018, { s: [1, 0.4, 1], noCast: true }),
  ]));
  foam.position.set(0, WY + 0.004, 0.05);
  add(foam);
  // the carp stone, leaping, half out of the water
  add(egg(0.018, 0.04, 0.016, '#9d9488', -0.05, WY + 0.02, 0.07, { r: [0.3, 0, 0.35] }));
  add(P(G.cone(0.014, 0.02, 4), '#9d9488', -0.064, WY + 0.06, 0.064, { r: [0.2, 0, 0.4], noCast: true }));
  g.userData.tick = (env) => {
    streams.position.y = top - 0.05 - wrap(env.t * 0.35, 0.06) - 0.2;
    streams.visible = true;
    foam.scale.set(1 + Math.sin(env.t * 5) * 0.08, 1, 1 + Math.cos(env.t * 4) * 0.08);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** Visitors on the gravel: a pair in kimono under a parasol, a girl with a camera, by seed. */
export function kyVisitors({ seed = 0 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0) % 3;
  const pairs = [[['#e8577a', '#ffd34d'], ['#4a7fd6', '#ffffff']], [['#7a5cc9', '#ffcb47'], ['#2fa88a', '#ff8fb0']], [['#f5a8c4', '#c8232c'], ['#ffcb47', '#e8452c']]];
  const [a, b] = pairs[s];
  const one = fuse(`kyVisitorA|${s}`, () => kimonoParts(a, { parasol: s === 1 ? '#7fc8f0' : '#ff8fb0' }));
  one.position.set(-0.03, 0, 0);
  const two = fuse(`kyVisitorB|${s}`, () => [
    ...kimonoParts(b, { hair: '#5a3a28' }),
    box(0.022, 0.016, 0.012, K.ink, 0.006, 0.112, 0.03, FLAT),
  ]);
  two.position.set(0.035, 0, 0.01);
  g.add(one, two);
  g.userData.tick = (env, ph = 0) => {
    one.rotation.y = Math.sin(env.t * 0.6 + ph) * 0.3;
    two.rotation.y = -0.3 + Math.sin(env.t * 0.9 + ph + 1) * 0.25;
    two.position.y = Math.abs(Math.sin(env.t * 1.3 + ph)) > 0.97 ? 0.004 : 0;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The Golden Pavilion, the little scene (stand it at the face centre). The phoenix on the roof
 * stirs, spreads its wings and lifts off; it sweeps once round over the mirror pond, its golden
 * glint running over the water beneath it, and skims low; two koi leap after the glint and fall
 * back with a splash; the phoenix climbs, comes round and settles on its peak, folds its wings and
 * shakes out its tail. Afterwards it stretches its wings now and then.
 * `perch` [x, y, z] is the top of the finial in face coordinates; `pond` [x, z] the middle of the
 * open water; `koi` two [x, z] where the fish leap.
 */
export function kyPavilionScene({ perch = [0, 0.82, -0.08], pond = [0, 0.42], koi = [[-0.42, 0.5], [-0.34, 0.6]] } = {}) {
  const g = group();
  const [px, py, pz] = perch;
  const [cx, cz] = pond;
  const bird = live(group(px, py, pz));
  bird.scale.setScalar(1.3);
  bird.add(fuse('kyPhoenix', phoenixParts));
  const wings = [-1, 1].map((s) => {
    const w = live(group(s * 0.008, 0.032, 0));
    w.add(fuse(`kyPhoenixWing|${s}`, () => phoenixWingParts(s)));
    bird.add(w);
    return [w, s];
  });
  g.add(ghost(bird));
  const glint = ghost(live(fuse('kyGlint', () => [
    P(G.cyl(0.03, 0.03, 0.002, 4), '#e9c25a', 0, 0, 0, { s: [1, 1, 0.5], noCast: true }),
    box(0.07, 0.002, 0.004, K.foam, 0, 0.001, 0.012, FLAT),
  ])));
  g.add(glint);
  const fish = koi.map(([x, z], i) => {
    const f = ghost(fuse(`kyKoi|${i}`, () => [
      egg(0.01, 0.011, 0.03, i ? K.white : K.koi, 0, 0, 0),
      egg(0.008, 0.006, 0.014, i ? K.koi : K.white, 0, 0.007, 0.004, FLAT),
      box(0.002, 0.016, 0.014, i ? K.koi : '#ffb05a', 0, 0, -0.034, FLAT),
    ]));
    f.visible = false;
    g.add(f);
    return [f, x, z, i];
  });
  const splashes = koi.map((_, i) => {
    const b = burst(`kyKoiSplash|${i}`, WATER_DROPS, 0.2);
    g.add(b);
    return b;
  });
  span(g, [[-1, 0, -1], [1, 1.2, 1]]);
  // The flight: up off the peak, out over the pond, low over the water, round and home.
  const curve = new THREE.CatmullRomCurve3([
    [px, py, pz], [px, py + 0.2, pz + 0.02], [cx + 0.36, py + 0.05, cz - 0.08], [cx + 0.28, 0.42, cz + 0.26],
    [cx - 0.1, 0.3, cz + 0.2], [cx - 0.4, 0.42, cz + 0.02], [px - 0.14, py + 0.2, pz + 0.2], [px, py + 0.07, pz + 0.04], [px, py, pz],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
  const at = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const FLY = [1.2, 8.2];
  const LEAP = 4.9;
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    let open = 0.35;
    let flap = 0;
    let fold = 1;
    if (s >= 0 && s < FLY[0]) {
      open = 0.35 + smooth(s / 0.8) * 0.8;
      fold = 1 - smooth(s / 0.8);
      flap = Math.sin(s * 14) * 0.25 * smooth(s);
      bird.position.set(px, py + hump(s, 0.6, 1.2) * 0.01, pz);
      bird.rotation.set(0, 0, 0);
    } else if (s >= FLY[0] && s < FLY[1]) {
      const u = smooth((s - FLY[0]) / (FLY[1] - FLY[0]));
      curve.getPointAt(u, at);
      curve.getPointAt(Math.min(1, u + 0.01), ahead);
      bird.position.copy(at);
      const dx = ahead.x - at.x;
      const dz = ahead.z - at.z;
      const flat = Math.hypot(dx, dz);
      if (flat > 1e-5) bird.rotation.set(-Math.atan2(ahead.y - at.y, flat) * 0.6, Math.atan2(dx, dz), Math.sin(u * TAU) * 0.3);
      const glide = at.y < 0.5 ? 0.6 : 1;
      open = 0.5;
      fold = 0;
      flap = Math.sin(env.t * 16) * 0.6 * glide;
    } else if (s >= FLY[1]) {
      const k = s - FLY[1];
      open = 0.5 - smooth(k / 0.8) * 0.15;
      fold = smooth(k / 0.8);
      bird.position.set(px, py, pz);
      bird.rotation.set(0, 0, Math.sin(k * 9) * 0.15 * (1 - smooth(k / 1.2)));
      // now and then it stretches its wings
      const c = s > 11 ? wrap(s - 11, 9) : 9;
      fold -= hump(c, 0, 1.6);
      open += hump(c, 0, 1.6) * 0.5;
      flap = hump(c, 0, 1.6) * Math.sin(env.t * 12) * 0.2;
    } else {
      bird.position.set(px, py, pz);
      bird.rotation.set(0, 0, 0);
    }
    for (const [w, sd] of wings) w.rotation.set(0, sd * 1.15 * fold, sd * (open + flap));
    // its glint on the water, under it while it is over the pond
    const flying = s >= FLY[0] && s < FLY[1];
    glint.visible = flying;
    if (flying) {
      glint.position.set(bird.position.x, WY + 0.004, bird.position.z + 0.04);
      glint.rotation.y = bird.rotation.y;
    }
    // the koi leap after it
    for (const [f, x, z, i] of fish) {
      const k = s - LEAP - i * 0.3;
      f.visible = k > 0 && k < 0.9;
      if (f.visible) {
        const q = k / 0.9;
        f.position.set(x + q * 0.1, WY - 0.012 + Math.sin(q * Math.PI) * 0.13, z - q * 0.03);
        f.rotation.set(-Math.cos(q * Math.PI) * 1.1, RIGHT * 0.9, 0);
      }
      burstPose(splashes[i], k < 0.45 ? (k + 0.05) / 0.4 : (k - 0.85) / 0.45, x + (k < 0.45 ? 0 : 0.1), WY, z - (k < 0.45 ? 0 : 0.03), { size: 0.04, height: 0.04 });
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}
/**
 * A knot of garden rocks at the water's edge: they reach down to the pond's bed, so they can stand
 * on a bank, an island's rim or out in the water. One leans; one carries a cushion of moss; a
 * turtle suns itself on another (by seed).
 */
export function kyRocks({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 31);
  const tones = [K.stoneDark, '#968d80', K.stoneWarm, '#b7ae9e'];
  const n = 3 + (seed % 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + Q();
    const d = i ? 0.03 + Q() * 0.025 : 0;
    const r = i ? 0.022 + Q() * 0.014 : 0.036;
    g.add(rock(r, tones[i % 4], mm(Math.sin(a) * d), mm(-0.05 + r * (i ? 0.9 : 1.6)), mm(Math.cos(a) * d), [1, i ? 1.6 : 2.4, 0.9], [Q() * 0.4, Q() * 3, i === 1 ? 0.35 : 0]));
  }
  g.add(egg(0.02, 0.008, 0.016, K.moss, 0, 0.034, 0.004));
  if (seed % 2 === 0) {
    const t = group(0.03, 0.016, 0.02);
    t.rotation.y = 0.8;
    t.add(egg(0.014, 0.007, 0.018, '#5e7a3a', 0, 0.006, 0), ball(0.005, '#7a9a4a', 0, 0.006, 0.018, FLAT, 5, 3));
    g.add(t);
  }
  return g;
}

// ================================================================ R: the Thousand Gates

const GATE_REDS = ['#e8452c', '#f2502a', '#e14a2a', '#ee6a36', '#d9442e', '#f05a2c', '#e75a3a'];
const GATE_CAPS = ['#27232b', '#2f282d', '#352d31'];

/**
 * One gate of the Inari kind, standing on y = 0: black-socked posts, the tie beam through them,
 * the little strut, the lintel and its black cap swept up at the ends. Opening along X, the way
 * through along Z. Parts.
 */
function gateParts(W, H, r, col, cap, seg = 5, strut = true, deep = 1) {
  const parts = [];
  for (const s of [-1, 1]) {
    const x = mm((s * W) / 2);
    parts.push(cyl(r * 1.22, r * 1.28, 0.032, seg, K.black, x, -0.004, 0));
    parts.push(cyl(r * 0.9, r, H - 0.024, seg, col, x, 0.024, 0));
  }
  const ny = mm(H * 0.74);
  parts.push(box(W + r * 5, r * 1.1, r * deep, col, 0, ny, 0));
  if (strut) parts.push(box(r * 0.9, mm(H - ny), r * 0.8, col, 0, mm((ny + H) / 2), 0));
  parts.push(box(W + r * 4.4, r * 1.2, r * 1.5 * deep, col, 0, mm(H + r * 0.6), 0));
  parts.push(box(W + r * 5.4, r * 1.1, r * 1.9 * deep, cap, 0, mm(H + r * 1.75), 0));
  for (const s of [-1, 1]) parts.push(box(r * 2.2, r * 1.1, r * 1.9 * deep, cap, mm(s * (W / 2 + r * 3.5)), mm(H + r * 1.95), 0, { r: [0, 0, s * 0.26] }));
  return parts;
}

const at = { x: 0, y: 0, z: 0, heading: 0 };

/**
 * Where every gate of a tunnel stands: `lines` are polylines of [x, z] (one tunnel each), the
 * gates `pitch` apart along them, each on a stone step cut level into the hill; the steps never go
 * down, so the tunnel climbs as a stair. Lanterns stand beside every fifth gate of the last line.
 * The same layout serves the tunnel and the scene that runs through it.
 */
function tunnelLayout(lines, hills, seed, pitch) {
  const Q = rng(seed + 7);
  const tunnels = lines.map((line) => {
    const len = pathLength(line);
    const n = Math.max(2, Math.round(len / pitch) + 1);
    const step = len / (n - 1);
    let prev = 0;
    const gates = [];
    for (let i = 0; i < n; i++) {
      along(line, i * step, at);
      const a = { ...at };
      along(line, Math.min(len, i * step + 0.02), at);
      const b = { ...at };
      along(line, Math.max(0, i * step - 0.02), at);
      const heading = Math.atan2(b.x - at.x, b.z - at.z);
      const big = Q() < 0.13;
      const W = mm((big ? 0.136 : 0.118) + Q() * 0.012);
      const H = mm(big ? 0.205 + Q() * 0.015 : 0.17 + Q() * 0.022);
      const r = big ? 0.0112 : 0.0088 + Q() * 0.0012;
      const nx = Math.cos(heading);
      const nz = -Math.sin(heading);
      const ys = [-1, -0.5, 0, 0.5, 1].map((k) => hillY(hills, a.x + nx * k * (W / 2 + 0.012), a.z + nz * k * (W / 2 + 0.012)));
      const base = mm(Math.max(prev, ...ys) + 0.004);
      prev = base;
      gates.push({
        x: mm(a.x), z: mm(a.z), heading, base, low: Math.min(...ys), W, H, r, big,
        color: pick(Q, GATE_REDS), cap: pick(Q, GATE_CAPS), moss: Q() < 0.12, paper: Q() < 0.1, lean: Q() < 0.15 ? (Q() - 0.5) * 0.06 : 0,
        skip: i > 1 && i < n - 2 && Q() < 0.04,
      });
    }
    return { line, len, step, gates };
  });
  const main = tunnels[tunnels.length - 1];
  const lanterns = [];
  main.gates.forEach((gt, i) => {
    if (i % 5 !== 2) return;
    const side = (i / 5) % 2 < 1 ? 1 : -1;
    const off = gt.W / 2 + 0.05;
    const x = mm(gt.x + Math.cos(gt.heading) * off * side);
    const z = mm(gt.z - Math.sin(gt.heading) * off * side);
    lanterns.push({ x, z, y: mm(hillY(hills, x, z)), i, heading: gt.heading });
  });
  return { tunnels, lanterns };
}

/** A small stone lantern of the tunnel, foot at the origin, as parts (its window left dark). */
function tunnelLanternParts(q) {
  return [
    cyl(0.018, 0.022, 0.012, 6, K.stoneDark, 0, -0.012, 0),
    cyl(0.008, 0.01, 0.04, 6, K.stone, 0, 0, 0),
    blk(0.03, 0.008, 0.03, K.stone, 0, 0.04, 0),
    blk(0.024, 0.026, 0.024, K.stone, 0, 0.048, 0),
    P(G.cone(0.026, 0.02, 4), q ? K.stoneDark : '#9d9488', 0, 0.084, 0, { r: [0, Math.PI / 4, 0] }),
    ball(0.006, K.stone, 0, 0.097, 0, FLAT, 5, 3),
    egg(0.012, 0.004, 0.01, K.moss, 0.004, 0.091, 0.006, { noCast: true }),
  ];
}

/**
 * The Thousand Gates: tunnels of vermilion gates, packed close, climbing the hill as a stair of
 * stone steps. No two gates alike: their reds run from fresh to sun-faded, some are taller (the
 * gifts of richer donors), some lean a little with age, some carry moss on the cap or a paper
 * zigzag; here and there a gate is missing. Small stone lanterns stand beside the main tunnel.
 * Stand it at the face centre (reach 1): `lines` are the tunnels in face coordinates, `hills` the
 * `hill`s it climbs ([cx, cz, r, h]).
 */
export function kyGateTunnel({ lines = [[[-0.5, 0], [0.5, 0]]], hills = [], seed = 0, pitch = 0.05 } = {}) {
  const g = group();
  const { tunnels, lanterns } = tunnelLayout(lines, hills, seed, pitch);
  for (const { gates, step } of tunnels) {
    gates.forEach((gt, i) => {
      const f = group(gt.x, gt.base, gt.z);
      f.rotation.y = gt.heading;
      const drop = mm(gt.base - gt.low + 0.03);
      f.add(blk(gt.W + 0.03, 0.012, step + 0.002, i % 3 ? K.stone : K.stoneWarm, 0, -0.012, 0));
      if (drop > 0.045) f.add(blk(gt.W + 0.05, mm(drop - 0.012), step + 0.004, i % 2 ? K.mossDark : '#3f9446', 0, -drop, 0));
      if (!gt.skip) {
        const body = group();
        body.rotation.z = gt.lean;
        body.add(...gateParts(gt.W, gt.H, gt.r, gt.color, gt.cap, 5, gt.big, 1.35));
        if (gt.moss) body.add(egg(0.022, 0.006, 0.012, K.moss, mm(gt.W * 0.25), mm(gt.H + gt.r * 2.6), 0, { noCast: true }));
        if (gt.paper) {
          for (const s of [-1, 1]) body.add(box(0.006, 0.02, 0.002, K.white, mm(s * 0.025), mm(gt.H * 0.74 - 0.018), 0.008, { r: [0, 0, s * 0.3], noCast: true }));
        }
        f.add(body);
      }
      g.add(f);
    });
  }
  lanterns.forEach((l, j) => {
    const f = group(l.x, l.y, l.z);
    f.rotation.y = l.heading;
    f.scale.setScalar(1.45);
    f.add(...tunnelLanternParts(j % 2));
    f.add(box(0.016, 0.016, 0.026, K.night, 0, 0.061, 0, FLAT));
    g.add(f);
  });
  return g;
}

/**
 * The first great gate: a tall vermilion gate on stone plinths, gilt bands on its black socks, a
 * black plaque framed in gold with a gilt crest instead of words, and a thick straw rope with paper
 * zigzags slung under the tie beam. Opening along X; turn it to stand across the way in.
 */
export function kyGreatTorii({ w = 0.34 } = {}) {
  const g = group();
  const W = mm(w);
  const H = mm(W * 1.2);
  const r = mm(W * 0.058);
  for (const s of [-1, 1]) {
    const x = mm((s * W) / 2);
    g.add(blk(r * 3.4, 0.03, r * 3.4, K.stoneDark, x, 0, 0));
    g.add(blk(r * 3, 0.006, r * 3, K.stone, x, 0.03, 0, FLAT));
    g.add(cyl(r * 1.06, r * 1.06, 0.005, 8, gold(), x, 0.074, 0, FLAT));
  }
  const parts = gateParts(W, H, r, K.verm, K.black, 8);
  const body = group(0, 0.036, 0);
  body.add(...parts);
  // the plaque on the strut
  const py = mm(H * 0.86);
  body.add(box(r * 3.2, r * 4, 0.01, gold(), 0, py, r * 0.5));
  body.add(box(r * 2.5, r * 3.3, 0.004, K.black, 0, py, mm(r * 0.5 + 0.006), FLAT));
  body.add(P(G.cyl(mm(r * 0.7), mm(r * 0.7), 0.003, 10), gold(), 0, py, mm(r * 0.5 + 0.009), { r: [RIGHT, 0, 0], noCast: true }));
  // the straw rope and its paper zigzags
  const ry = mm(H * 0.74 - r * 1.6);
  body.add(P(bar([[-W / 2 + r, ry, 0], [-W * 0.2, ry - 0.02, 0], [0, ry - 0.026, 0], [W * 0.2, ry - 0.02, 0], [W / 2 - r, ry, 0]].map((q) => q.map(mm)), mm(r * 0.6), { sides: 5, seg: 16 }), '#e3c77e'));
  for (const x of [-W * 0.24, 0, W * 0.24]) {
    const yy = mm(ry - (x ? 0.02 : 0.026) - 0.012);
    for (const k of [0, 1, 2]) body.add(box(0.008, 0.009, 0.002, K.white, mm(x + (k % 2 ? 0.004 : -0.002)), mm(yy - k * 0.009), 0.006, { r: [0, 0, k % 2 ? -0.5 : 0.5], noCast: true }));
  }
  g.add(body);
  return g;
}

/** The thing a stone fox holds in its mouth, by kind: 0 a key, 1 the jewel, 2 a scroll, 3 rice. */
function foxHoldParts(kind, y, z) {
  const au = gold();
  if (kind === 0) return [P(G.tor(0.006, 0.0018, 3, 8), au, 0.012, y, z, { r: [0, RIGHT, 0], noCast: true }), box(0.022, 0.003, 0.003, au, 0, y, z, FLAT), box(0.003, 0.006, 0.003, au, -0.009, y - 0.004, z, FLAT)];
  if (kind === 1) return [ball(0.008, K.white, 0, y, z + 0.002, FLAT, 6, 4), P(G.cone(0.005, 0.008, 6), K.white, 0, y + 0.009, z + 0.002, FLAT), cyl(0.005, 0.004, 0.003, 6, au, 0, y - 0.01, z, FLAT)];
  if (kind === 2) return [P(G.cyl(0.004, 0.004, 0.03, 6), K.paper, 0, y, z, { r: [0, 0, RIGHT], noCast: true }), ...[-1, 1].map((s) => P(G.cyl(0.005, 0.005, 0.003, 6), K.red, s * 0.015, y, z, { r: [0, 0, RIGHT], noCast: true }))];
  return [...[-0.006, 0, 0.006].map((x, i) => box(0.003, 0.03, 0.003, '#f2c94c', x, y + 0.004, z, { r: [0, 0, (i - 1) * 0.3], noCast: true })), box(0.016, 0.004, 0.005, K.red, 0, y - 0.004, z, FLAT)];
}

/** A stone fox sitting upright, red bib round its neck, as parts on y (tail curled to `side`). */
function stoneFoxParts(kind, side = 1, y = 0, stone = '#e6e1d5') {
  return [
    egg(0.016, 0.03, 0.019, stone, 0, y + 0.028, 0, { r: [-0.15, 0, 0] }),
    egg(0.018, 0.012, 0.022, stone, 0, y + 0.008, -0.004),
    ...[-1, 1].map((s) => box(0.007, 0.028, 0.007, stone, s * 0.008, y + 0.016, 0.014)),
    ball(0.014, stone, 0, y + 0.064, 0.006, null, 7, 5),
    P(G.cone(0.008, 0.024, 5), stone, 0, y + 0.06, 0.026, { r: [RIGHT, 0, 0] }),
    ball(0.003, K.ink, 0, y + 0.06, 0.038, FLAT, 4, 3),
    ...[-1, 1].map((s) => P(G.cone(0.0065, 0.024, 4), stone, s * 0.008, y + 0.084, 0.002, { r: [0, 0, -s * 0.15] })),
    ...[-1, 1].map((s) => P(G.cone(0.003, 0.01, 4), K.red, s * 0.008, y + 0.082, 0.006, { r: [0, 0, -s * 0.15], noCast: true })),
    P(bar([[0, y + 0.012, -0.018], [side * 0.012, y + 0.03, -0.03], [side * 0.014, y + 0.06, -0.026], [side * 0.006, y + 0.08, -0.016]].map((q) => q.map(mm)), 0.0075, { sides: 5 }), stone),
    ball(0.008, K.white, mm(side * 0.006), y + 0.084, -0.016, FLAT, 5, 4),
    P(G.cone(0.02, 0.022, 7), K.redCloth, 0, y + 0.046, 0.004, { r: [Math.PI, 0, 0], s: [1, 1, 0.78], noCast: true }),
    ...foxHoldParts(kind, y + 0.054, 0.04),
  ];
}

/**
 * A messenger fox in stone on its plinth, sitting up proud in a red bib, holding in its mouth a
 * key, the wish-granting jewel, a scroll or a sheaf of rice (by seed); its tail curls the other
 * way when `side` is -1, so that a pair faces each other. About 0.16 tall.
 */
export function kyFoxStatue({ seed = 0, side = 1 } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  g.add(blk(0.07, 0.016, 0.07, K.stoneDark, 0, 0, 0));
  g.add(blk(0.056, 0.05, 0.056, s % 2 ? K.stone : K.stoneWarm, 0, 0.016, 0));
  g.add(blk(0.064, 0.008, 0.064, K.stoneLight, 0, 0.066, 0));
  g.add(egg(0.014, 0.004, 0.01, K.moss, 0.022, 0.074, -0.02, { noCast: true }));
  g.add(...stoneFoxParts(s % 4, side < 0 ? -1 : 1, 0.074, s % 3 === 2 ? '#d9d3c5' : '#e6e1d5'));
  return g;
}

/**
 * The tower gate of the shrine: two storeys of vermilion and white on a stone base, the way
 * through the middle bay, a guardian archer seated in each side bay, a balcony round the upper
 * storey and a hipped-and-gabled roof of cypress shingle with gilt fittings. Front to +z.
 */
export function kyRomon() {
  const g = group();
  const add = (...m) => g.add(...m);
  const au = gold();
  add(blk(0.42, 0.03, 0.24, K.stoneDark, 0, 0, 0));
  add(blk(0.43, 0.006, 0.25, K.stone, 0, 0.03, 0, FLAT));
  add(blk(0.14, 0.015, 0.05, K.stone, 0, 0, 0.14));
  const f0 = 0.036;
  // the lower storey: posts in three rows
  const xs = [-0.18, -0.06, 0.06, 0.18];
  for (const x of xs) for (const z of [-0.09, 0, 0.09]) add(cyl(0.0085, 0.0095, 0.15, 7, K.verm, x, f0, z));
  for (const z of [-0.09, 0.09]) {
    add(box(0.38, 0.014, 0.014, K.verm, 0, f0 + 0.13, z));
    add(box(0.38, 0.03, 0.01, K.plaster, 0, f0 + 0.153, z));
  }
  for (const x of [-0.18, 0.18]) add(box(0.012, 0.03, 0.19, K.plaster, x, f0 + 0.153, 0));
  for (const x of xs) for (const z of [-0.096, 0.096]) add(box(0.012, 0.01, 0.006, au, x, f0 + 0.13, z, FLAT));
  // the side bays: a white wall at the back and a guardian seated before it
  for (const s of [-1, 1]) {
    const x = s * 0.12;
    add(box(0.11, 0.12, 0.012, K.plaster, x, f0 + 0.06, -0.04));
    add(...railing(0.11, 0.035, K.vermDark, { pitch: 0.022, x, y: f0, z: 0.088 }));
    add(blk(0.06, 0.03, 0.04, K.woodDark, x, f0, 0.0));
    const robe = s < 0 ? '#2f6fd0' : '#d9262c';
    add(P(G.cyl(0.018, 0.03, 0.06, 7), robe, x, f0 + 0.06, 0.0));
    add(ball(0.016, '#f2c9a0', x, f0 + 0.1, 0.002, null, 6, 4));
    add(box(0.01, 0.03, 0.02, K.black, x, f0 + 0.12, -0.004));
    add(P(bar([[x + s * 0.03, f0 + 0.04, 0.02], [x + s * 0.04, f0 + 0.08, 0.026], [x + s * 0.03, f0 + 0.12, 0.02]].map((q) => q.map(mm)), 0.002, { sides: 3 }), K.woodDeep));
    add(box(0.012, 0.004, 0.034, '#2fb85a', x, f0 + 0.066, 0.018, FLAT));
  }
  // the pent roof, the upper storey with its balcony, the top roof
  const r1 = f0 + 0.17;
  add(P(skirtRoof(0.32, 0.16, 0.07, 0.04), K.shingle, 0, r1, 0));
  const y2 = r1 + 0.04;
  add(blk(0.32, 0.01, 0.16, K.vermDark, 0, y2, 0));
  add(blk(0.26, 0.09, 0.1, K.plaster, 0, y2 + 0.01, 0));
  for (const x of [-0.13, -0.045, 0.045, 0.13]) for (const z of [-0.05, 0.05]) add(blk(0.01, 0.09, 0.01, K.verm, x, y2 + 0.01, z));
  for (const z of [-0.052, 0.052]) {
    for (const x of [-0.088, 0.088]) {
      const f = group(x, y2 + 0.03, z);
      if (z < 0) f.rotation.y = Math.PI;
      f.add(...latticeParts(0.07, 0.05, 0, 0, { frame: K.verm, bars: K.white, cols: 4, rows: 2 }));
      add(f);
    }
  }
  for (let k = 0; k < 4; k++) {
    const along = k % 2 === 0;
    const deck = sideOf(g, 0, 0, along ? 0.078 : 0.158, k, y2 + 0.01);
    deck.add(...railing(along ? 0.31 : 0.15, 0.028, K.verm, { pitch: 0.028, bar: 0.004 }));
  }
  const r2 = y2 + 0.1;
  add(box(0.3, 0.014, 0.13, K.verm, 0, r2 - 0.002, 0));
  add(P(eaveRoof(0.46, 0.3, 0.15, { ridge: 0.22, lift: 0.22, curve: 1.5, th: 0.014 }), K.shingle, 0, r2 + 0.006, 0));
  add(...ridgeCap(0.24, K.shingleDark, r2 + 0.15, { t: 0.014, curl: 0.022 }));
  for (const s of [-1, 1]) add(ball(0.008, au, mm(s * 0.13), r2 + 0.17, 0, FLAT, 6, 4));
  return g;
}

/**
 * The tea stall on the climb: a little booth with its own roof, a bench draped in red felt under a
 * great red parasol, tea and a plate of fried-tofu rice parcels (the foxes' favourite) and sweet
 * dumplings on sticks; a kettle on the brazier, steam rising; a cat asleep on the bench, its tail
 * flicking; a plain red banner on a pole.
 */
export function kyTeaStall({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.26, 0.012, 0.16, K.woodDark, 0, 0, 0));
  // the booth
  add(blk(0.12, 0.11, 0.08, K.wood, -0.06, 0.012, -0.04));
  add(blk(0.124, 0.012, 0.03, K.woodDark, -0.06, 0.06, 0.004));
  add(box(0.1, 0.05, 0.004, K.night, -0.06, 0.095, 0.0, FLAT));
  add(P(eaveRoof(0.18, 0.14, 0.05, { ridge: 0.1, lift: 0.3, curve: 1.3 }), K.shingle, -0.06, 0.124, -0.04));
  add(...ridgeCap(0.1, K.shingleDark, 0.172, { x: -0.06, z: -0.04, t: 0.008, curl: 0.01 }));
  add(cyl(0.012, 0.014, 0.016, 7, K.ink, -0.08, 0.072, 0.005));
  add(P(turned([[0, 0], [0.014, 0], [0.016, 0.01], [0.012, 0.02], [0.004, 0.024], [0, 0.024]], 8), K.black, -0.08, 0.088, 0.005));
  add(box(0.012, 0.003, 0.003, K.black, -0.064, 0.102, 0.005, FLAT));
  // a red paper lantern under the eave
  add(box(0.002, 0.012, 0.002, K.ink, -0.02, 0.112, 0.03, FLAT));
  add(P(turned([[0, 0], [0.01, 0.002], [0.013, 0.012], [0.01, 0.022], [0, 0.024]], 8), glow('#ff6a4a', '#ff3a1a', 0.5), -0.02, 0.084, 0.03));
  // the bench in red felt, tea and food on it
  for (const [x, z] of [[-0.02, 0.03], [0.1, 0.03], [-0.02, 0.07], [0.1, 0.07]]) add(blk(0.006, 0.04, 0.006, K.woodDark, x, 0.012, z));
  add(blk(0.14, 0.008, 0.05, K.redCloth, 0.04, 0.052, 0.05));
  add(box(0.14, 0.012, 0.002, K.redCloth, 0.04, 0.05, 0.076, FLAT));
  add(blk(0.05, 0.004, 0.03, K.black, 0.0, 0.06, 0.05, FLAT));
  for (const x of [-0.012, 0.012]) add(cyl(0.006, 0.005, 0.01, 7, '#7fc8a0', x, 0.064, 0.05, FLAT));
  add(cyl(0.02, 0.016, 0.004, 9, K.white, 0.05, 0.06, 0.05));
  for (const [x, z] of [[0.042, 0.044], [0.058, 0.048], [0.05, 0.058]]) add(egg(0.008, 0.006, 0.006, '#d9952e', x, 0.068, z, { noCast: true }));
  add(box(0.03, 0.002, 0.002, K.wood, 0.074, 0.064, 0.05, { r: [0, 0.3, 0], noCast: true }));
  ['#ffb3cc', K.white, '#8fd06a'].forEach((c, i) => add(ball(0.005, c, mm(0.066 + i * 0.008), 0.065, mm(0.047 + i * 0.003), FLAT, 5, 3)));
  // the parasol
  add(box(0.004, 0.2, 0.004, K.woodDark, 0.12, 0.112, 0.07));
  add(P(G.cone(0.13, 0.05, 12), K.redCloth, 0.12, 0.235, 0.07));
  add(P(G.cyl(0.131, 0.131, 0.004, 12), K.red, 0.12, 0.208, 0.07, FLAT));
  add(P(G.cyl(0.03, 0.03, 0.012, 8), K.white, 0.12, 0.214, 0.07, FLAT));
  // the banner
  add(box(0.004, 0.2, 0.004, K.woodDark, 0.12, 0.112, -0.06));
  add(box(0.035, 0.12, 0.003, K.redCloth, 0.1, 0.15, -0.06, FLAT));
  add(box(0.035, 0.012, 0.004, K.white, 0.1, 0.2, -0.06, FLAT));
  // the cat on the end of the bench, its tail alive
  const cx = 0.095;
  const cz = 0.052;
  add(egg(0.02, 0.012, 0.014, K.white, cx, 0.066, cz));
  add(egg(0.01, 0.008, 0.009, '#f08a3c', cx + 0.004, 0.072, cz - 0.004, { noCast: true }));
  add(ball(0.011, K.white, cx - 0.018, 0.072, cz + 0.004, FLAT, 6, 4));
  for (const s of [-1, 1]) add(P(G.cone(0.004, 0.008, 3), s < 0 ? K.ink : '#f08a3c', cx - 0.02, 0.083, cz + 0.004 + s * 0.006, FLAT));
  const tail = live(group(cx + 0.02, 0.066, cz));
  tail.add(box(0.026, 0.004, 0.004, K.ink, 0.013, 0, 0, FLAT));
  add(tail);
  const steam = ghost(live(fuse('kySteam', () => [ball(0.006, K.white, 0, 0, 0, FLAT, 5, 3), ball(0.005, K.white, 0.004, 0.012, 0.002, FLAT, 5, 3), ball(0.004, K.white, -0.002, 0.024, 0, FLAT, 5, 3)])));
  add(steam);
  g.userData.tick = (env, ph = 0) => {
    tail.rotation.y = Math.sin(env.t * 1.4 + ph + seed) * 0.6;
    const f = wrap(env.t * 0.5 + ph, 1);
    steam.position.set(-0.064 + f * 0.01, 0.11 + f * 0.04, 0.005);
    steam.scale.setScalar(0.6 + f * 0.8);
    steam.visible = f < 0.85;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The prayer boards: a little roofed rack hung with fox-faced boards (each face painted by a
 * different hand: one smiles, one winks, one is fierce) and strings of white paper fortunes tied in
 * knots. One board swings. Along X, about 0.24 long.
 */
export function kyEmaRack({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 3);
  for (const x of [-0.11, 0.11]) add(blk(0.012, 0.14, 0.012, K.woodDark, x, 0, 0));
  for (const y of [0.06, 0.1]) add(box(0.23, 0.006, 0.008, K.wood, 0, y, 0));
  add(P(eaveRoof(0.27, 0.07, 0.03, { ridge: 0.2, lift: 0.4, curve: 1.2 }), K.shingle, 0, 0.14, 0));
  const face = (x, y, z, q, dz = 0.003) => {
    const parts = [
      P(G.cyl(0.017, 0.017, 0.004, 3), K.white, x, y, z, { r: [RIGHT, 0, 0], s: [1, 1, 1] }),
      ...[-1, 1].map((s) => P(G.cyl(0.006, 0.006, 0.005, 3), K.red, mm(x + s * 0.011), mm(y + 0.006), z + dz * 0.4, { r: [RIGHT, 0, 0], noCast: true })),
    ];
    const mood = Math.floor(q * 3);
    for (const s of [-1, 1]) {
      const wink = mood === 1 && s > 0;
      parts.push(box(0.009, wink ? 0.0015 : 0.0025, 0.002, mood === 2 ? K.red : K.ink, mm(x + s * 0.006), mm(y - 0.0), z + dz, { r: [0, 0, s * (mood === 2 ? -0.5 : 0.35)], noCast: true }));
    }
    parts.push(ball(0.0025, K.ink, x, mm(y - 0.009), z + dz, FLAT, 4, 3));
    if (mood === 0) parts.push(box(0.008, 0.0015, 0.002, K.red, x, mm(y - 0.012), z + dz, FLAT));
    return parts;
  };
  for (const [row, y] of [[0, 0.083], [1, 0.043]]) {
    for (let i = 0; i < 6; i++) {
      if (row === 1 && i === 2) continue;
      const x = mm(-0.09 + i * 0.036 + (row ? 0.018 : 0));
      add(...face(x, y, 0.006, Q()));
    }
  }
  const swing = live(group(-0.018, 0.06, 0.006));
  swing.add(...face(0, -0.017, 0, 0.1));
  add(swing);
  // the fortunes tied on two lines behind
  for (const [y, n] of [[0.118, 9], [0.03, 8]]) {
    add(box(0.22, 0.002, 0.002, K.ink, 0, y, -0.008, FLAT));
    for (let i = 0; i < n; i++) add(box(0.008, 0.012, 0.004, K.white, mm(-0.1 + (i * 0.2) / (n - 1) + (Q() - 0.5) * 0.008), y - 0.004, -0.008, { r: [0, Q(), Q() - 0.5], noCast: true }));
  }
  g.userData.tick = (env, ph = 0) => {
    swing.rotation.z = Math.sin(env.t * 2.2 + ph + seed) * 0.25;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The water pavilion where you rinse your hands: four vermilion posts under a gabled roof, a long
 * stone trough with bamboo ladles laid across it, and a bronze fox on a rock pouring a thread of
 * water into it.
 */
export function kyChozuya() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.22, 0.012, 0.16, K.stone, 0, 0, 0));
  for (const [x, z] of [[-0.09, -0.06], [0.09, -0.06], [-0.09, 0.06], [0.09, 0.06]]) add(cyl(0.007, 0.008, 0.14, 6, K.verm, x, 0.012, z));
  for (const z of [-0.06, 0.06]) add(box(0.2, 0.012, 0.012, K.verm, 0, 0.146, z));
  add(P(eaveRoof(0.27, 0.21, 0.07, { ridge: 0.14, lift: 0.3, curve: 1.4 }), K.shingle, 0, 0.152, 0));
  add(...ridgeCap(0.15, K.shingleDark, 0.222, { t: 0.01, curl: 0.014 }));
  add(blk(0.15, 0.045, 0.07, '#a39a8c', 0, 0.012, 0));
  add(blk(0.13, 0.002, 0.05, K.water, 0, 0.057, 0, FLAT));
  for (let i = 0; i < 3; i++) {
    const x = mm(-0.04 + i * 0.03);
    add(box(0.004, 0.003, 0.07, K.bambooOld, x, 0.06, 0.02, { r: [0, 0.15 * (i - 1), 0], noCast: true }));
    add(cyl(0.007, 0.006, 0.01, 7, K.bambooOld, x, 0.058, -0.012, FLAT));
  }
  add(rock(0.022, K.stoneDark, 0.05, 0.06, -0.02, [1, 0.9, 1], [0.4, 1, 0]));
  add(egg(0.01, 0.014, 0.012, K.bronze || '#4f9a86', 0.05, 0.088, -0.02));
  add(ball(0.009, '#4f9a86', 0.05, 0.104, -0.012, null, 6, 4));
  add(P(G.cone(0.005, 0.014, 4), '#4f9a86', 0.05, 0.101, 0.0, { r: [RIGHT, 0, 0] }));
  for (const s of [-1, 1]) add(P(G.cone(0.004, 0.012, 3), '#4f9a86', mm(0.05 + s * 0.006), 0.117, -0.014));
  add(box(0.003, 0.04, 0.003, K.water, 0.05, 0.078, 0.008, FLAT));
  const drops = ghost(live(fuse('kyChozuDrops', () => [ball(0.003, K.foam, 0, 0, 0, FLAT, 4, 3), ball(0.0025, K.foam, 0.004, -0.012, 0.002, FLAT, 4, 3)])));
  add(drops);
  g.userData.tick = (env) => {
    const f = wrap(env.t * 1.3, 1);
    drops.position.set(0.05, 0.09 - f * 0.03, 0.008);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** Tiny votive gates as parts: n of them in a heap round (0, 0), no two the same size or red. */
function miniGates(Q, n, spread, y = 0) {
  const parts = [];
  for (let i = 0; i < n; i++) {
    const a = Q() * TAU;
    const d = Math.sqrt(Q()) * spread;
    const W = mm(0.026 + Q() * 0.02);
    const f = group(mm(Math.sin(a) * d), y, mm(Math.cos(a) * d));
    f.rotation.y = Q() * TAU;
    f.add(...gateParts(W, mm(W * 1.15), 0.003, pick(Q, GATE_REDS), K.black, 4));
    parts.push(f);
  }
  return parts;
}

/**
 * A mound of the faithful: stones stacked as little altars on a heap of rock, crowded with tiny
 * votive gates of every size and a few stone foxes; a candle burns in a glass box.
 */
export function kyOtsuka({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed + 19);
  g.add(rock(0.1, '#9d9488', 0, 0.0, 0, [1.4, 0.45, 1.2], [0, 0.3, 0]));
  g.add(rock(0.06, K.stoneDark, -0.04, 0.04, -0.02, [1.2, 0.6, 1], [0.2, 1, 0]));
  g.add(blk(0.05, 0.07, 0.024, K.stoneWarm, -0.03, 0.05, -0.05));
  g.add(blk(0.06, 0.012, 0.034, K.stoneDark, -0.03, 0.12, -0.05));
  g.add(blk(0.036, 0.05, 0.02, K.stone, 0.05, 0.03, -0.06));
  g.add(...miniGates(Q, 9, 0.1, 0.04));
  const little = group(0.07, 0.03, 0.03);
  little.scale.setScalar(0.55);
  little.add(blk(0.036, 0.02, 0.036, K.stoneDark, 0, 0, 0), ...stoneFoxParts(1, 1, 0.02));
  g.add(little);
  g.add(blk(0.016, 0.022, 0.016, '#bfe6f2', 0.0, 0.055, 0.07));
  g.add(cyl(0.003, 0.003, 0.012, 5, lit(), 0.0, 0.058, 0.07, FLAT));
  return g;
}

/**
 * The shrine on the top of the hill: a small hall in vermilion and white on a stone podium that
 * sinks into the slope, an offering box before it, a gilt bell on a red-and-white rope, its pair of
 * stone foxes and, beside it, a heap of little votive gates. Front to +z.
 */
export function kyHillShrine({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 23);
  add(blk(0.22, 0.14, 0.2, K.stoneDark, 0, -0.12, -0.02));
  add(blk(0.23, 0.008, 0.21, K.stone, 0, 0.02, -0.02, FLAT));
  add(blk(0.08, 0.012, 0.04, K.stone, 0, 0.0, 0.1));
  const f = 0.028;
  add(blk(0.14, 0.1, 0.11, K.plaster, 0, f, -0.04));
  for (const [x, z] of [[-0.075, -0.1], [0.075, -0.1], [-0.075, 0.02], [0.075, 0.02], [-0.075, 0.07], [0.075, 0.07]]) add(cyl(0.006, 0.007, 0.11, 6, K.verm, x, f, z));
  add(box(0.17, 0.012, 0.012, K.verm, 0, f + 0.1, 0.07));
  add(box(0.17, 0.012, 0.012, K.verm, 0, f + 0.1, 0.02));
  const door = sideOf(g, 0, -0.04, 0.055, 0, f);
  door.add(...latticeParts(0.1, 0.07, 0, 0.012, { frame: K.verm, bars: '#f7c63e', cols: 4, rows: 3 }));
  add(P(eaveRoof(0.24, 0.26, 0.09, { ridge: 0.12, lift: 0.3, curve: 1.4 }), K.shingle, 0, f + 0.104, -0.02));
  add(...ridgeCap(0.13, K.shingleDark, f + 0.19, { z: -0.02, t: 0.012, curl: 0.016 }));
  for (const s of [-1, 1]) add(ball(0.006, gold(), mm(s * 0.07), f + 0.21, -0.02, FLAT, 5, 4));
  // offering box, bell and rope
  add(blk(0.06, 0.03, 0.03, K.woodDark, 0, f, 0.045));
  for (let i = 0; i < 4; i++) add(box(0.056, 0.003, 0.004, K.wood, 0, f + 0.031, mm(0.034 + i * 0.007), FLAT));
  add(ball(0.01, gold(), 0, f + 0.09, 0.05, null, 7, 5));
  add(P(bar([[0, f + 0.08, 0.05], [0.003, f + 0.05, 0.052], [-0.002, f + 0.03, 0.05]], 0.003, { sides: 4 }), K.redCloth));
  add(box(0.004, 0.02, 0.004, K.white, 0.004, f + 0.06, 0.053, FLAT));
  // the foxes, the votive gates
  for (const s of [-1, 1]) {
    const fox = group(mm(s * 0.085), 0.028, 0.1);
    fox.rotation.y = -s * 0.3;
    fox.add(blk(0.036, 0.03, 0.036, K.stoneDark, 0, 0, 0));
    fox.add(...stoneFoxParts(s < 0 ? 1 : 0, -s, 0.03));
    add(fox);
  }
  const heap = group(0.15, 0.02, -0.04);
  heap.add(rock(0.05, '#9d9488', 0, -0.01, 0, [1.2, 0.5, 1.2], [0, 1, 0]));
  heap.add(...miniGates(Q, 6, 0.04, 0.012));
  add(heap);
  return g;
}

/** A real fox, running: orange coat, white chest and tail tip, black socks; nose to +z. Parts. */
function foxParts() {
  return [
    egg(0.016, 0.016, 0.036, K.fox, 0, 0.044, 0),
    egg(0.012, 0.013, 0.014, K.white, 0, 0.04, 0.024, { noCast: true }),
    ball(0.016, K.fox, 0, 0.064, 0.04, null, 7, 5),
    P(G.cone(0.008, 0.024, 5), K.white, 0, 0.058, 0.064, { r: [RIGHT, 0, 0] }),
    ball(0.004, K.ink, 0, 0.058, 0.076, FLAT, 4, 3),
    ...[-1, 1].map((s) => P(G.cone(0.0075, 0.02, 4), K.fox, s * 0.009, 0.082, 0.036, { r: [0, 0, -s * 0.2] })),
    ...[-1, 1].map((s) => ball(0.0025, K.ink, s * 0.007, 0.068, 0.054, FLAT, 4, 3)),
    ...[[-0.008, 0.02], [0.008, 0.02], [-0.008, -0.02], [0.008, -0.02]].map(([x, z]) => box(0.007, 0.03, 0.007, K.ink, x, 0.016, z)),
    egg(0.015, 0.014, 0.034, K.fox, 0, 0.058, -0.05, { r: [0.55, 0, 0] }),
    egg(0.009, 0.009, 0.012, K.white, 0, 0.074, -0.078, { r: [0.55, 0, 0], noCast: true }),
  ];
}

/**
 * The Thousand Gates, the little scene (stand it at the face centre, with the tunnel's own
 * arguments). A girl from the shops sets a dish with a parcel of fried tofu before the great gate
 * and steps back; a fox slips out from under the trees, snatches the parcel and is off through the
 * gate and up the tunnel of gates, the lanterns lighting one after another as it passes, till it
 * sits by the shrine on the top. The girl jumps, then waves; the fox licks its lips, its tail sways.
 * `plate` [x, z] where the dish goes, `girl` [x, z] where she starts, `den` the [x, z] points the
 * fox comes by (it appears at the first), `rest` [x, z] where it sits at the top.
 */
export function kyFoxScene({ lines = [[[-0.5, 0], [0.5, 0]]], hills = [], seed = 0, pitch = 0.05, plate = [-0.08, 0.04], girl = [-0.3, 0.08], den = [[-0.5, -0.42], [-0.5, -0.25]], gate = [0.0, 0.02], rest = [0.3, -0.3] } = {}) {
  const g = group();
  const { tunnels, lanterns } = tunnelLayout(lines, hills, seed, pitch);
  // the route: from the den to the dish, through the gate, up each tunnel in turn, to the top
  const legs = [];
  const leg = (pts, stairs = null, spacing = 1) => legs.push({ pts, stairs, spacing, len: pathLength(pts) });
  leg([...den, plate]);
  const t0 = tunnels[0];
  const last = tunnels[tunnels.length - 1];
  leg([plate, gate, t0.line[0]]);
  const route = tunnels.length > 1 ? [t0, last] : [t0];
  route.forEach((tn, i) => {
    leg(tn.line, tn.gates.map((gt) => gt.base), tn.step);
    const next = route[i + 1];
    if (next) leg([tn.line[tn.line.length - 1], next.line[0]]);
  });
  leg([last.line[last.line.length - 1], rest]);
  const yOn = (lg, d, x, z) => {
    if (!lg.stairs) return hillY(hills, x, z);
    const i = Math.max(0, Math.min(lg.stairs.length - 1, Math.round(d / lg.spacing)));
    return lg.stairs[i];
  };
  const runLen = legs.slice(1).reduce((s, l) => s + l.len, 0);
  const T = { walk: [0, 1.6], place: 2.0, back: [2.2, 2.9], out: 2.5, grab: [3.4, 3.8], run: [3.8, 9.2] };
  const speed = runLen / (T.run[1] - T.run[0]);
  // when the fox passes each lantern's gate
  const mainStart = legs.slice(1, legs.length - 1).reduce((s, l) => s + l.len, 0) - last.len;
  const passAt = lanterns.map((l) => T.run[0] + (mainStart + l.i * last.step) / speed);

  const girlFig = fuse('kyFoxGirl', () => kimonoParts(['#ff8fb0', '#ffd34d'], { hair: K.ink }));
  girlFig.scale.setScalar(0.85);
  g.add(girlFig);
  const dish = ghost(fuse('kyFoxDish', () => [cyl(0.016, 0.012, 0.004, 9, K.white, 0, 0, 0), cyl(0.017, 0.017, 0.001, 9, K.red, 0, 0.004, 0, FLAT)]));
  const parcel = ghost(fuse('kyParcel', () => [egg(0.009, 0.006, 0.007, '#d9952e', 0, 0, 0, { noCast: true })]));
  g.add(dish, parcel);
  const fox = ghost(fuse('kyFox', foxParts));
  g.add(fox);
  const lights = lanterns.map((l) => {
    const on = ghost(live(box(0.027, 0.026, 0.041, lit(), l.x, mm(l.y + 0.061 * 1.45), l.z, FLAT)));
    on.rotation.y = l.heading;
    g.add(on);
    return on;
  });
  span(g, [[-1, 0, -1], [1, 0.6, 1]]);
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  const foxAt = (d) => {
    let left = d;
    for (const lg of legs.slice(1)) {
      if (left <= lg.len || lg === legs[legs.length - 1]) {
        const dd = Math.min(left, lg.len);
        along(lg.pts, dd, spot);
        spot.y = yOn(lg, dd, spot.x, spot.z);
        return spot;
      }
      left -= lg.len;
    }
    return spot;
  };
  const [gx, gz] = girl;
  const [dx, dz] = plate;
  const stand = [gx + (dx - gx) * 0.72, gz + (dz - gz) * 0.72];
  const back = [gx + (dx - gx) * 0.4, gz + (dz - gz) * 0.4];
  const face = Math.atan2(dx - gx, dz - gz);
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    // ---- the girl
    let px = gx;
    let pz = gz;
    let bob = 0;
    let bow = 0;
    if (s >= T.walk[0] && s < T.walk[1]) {
      const k = smooth((s - T.walk[0]) / (T.walk[1] - T.walk[0]));
      px = lerp(gx, stand[0], k);
      pz = lerp(gz, stand[1], k);
      bob = Math.abs(Math.sin(s * 11)) * 0.006;
    } else if (s >= T.walk[1] && s < T.back[0]) {
      [px, pz] = stand;
      bow = hump(s, T.walk[1], T.back[0]) * 0.5;
    } else if (s >= T.back[0]) {
      const k = smooth((s - T.back[0]) / (T.back[1] - T.back[0]));
      px = lerp(stand[0], back[0], k);
      pz = lerp(stand[1], back[1], k);
      if (s < T.back[1]) bob = Math.abs(Math.sin(s * 11)) * 0.005;
    }
    const jump = hump(s, T.grab[0], T.grab[0] + 0.5) * 0.05;
    const cheer = s > 10 ? hump(wrap(s - 10, 6), 0, 0.8) * 0.025 : 0;
    girlFig.position.set(px, bob + jump + cheer, pz);
    girlFig.rotation.set(bow, s > T.grab[1] && s < T.run[1] ? face + 0.9 : face, 0);
    // ---- the dish: in her hands, then on the ground
    const placed = s >= T.place;
    dish.position.set(placed ? dx : px + Math.sin(face) * 0.03, placed ? 0.002 : girlFig.position.y + 0.07, placed ? dz : pz + Math.cos(face) * 0.03);
    dish.visible = s >= 0;
    // ---- the fox
    fox.visible = s >= T.out;
    parcel.visible = s >= 0 && s < 10.2;
    if (s < T.out) {
      fox.position.set(den[0][0], 0, den[0][1]);
      fox.scale.setScalar(0.001);
    } else if (s < T.grab[0]) {
      const k = (s - T.out) / (T.grab[0] - T.out);
      along(legs[0].pts, smooth(k) * legs[0].len * 0.86, spot);
      fox.scale.setScalar(Math.min(1, k * 4));
      fox.position.set(spot.x, Math.abs(Math.sin(s * 18)) * 0.008, spot.z);
      fox.rotation.set(0, spot.heading, 0);
    } else if (s < T.run[0]) {
      fox.scale.setScalar(1);
      fox.rotation.x = hump(s, T.grab[0], T.grab[1]) * 0.5;
    } else {
      fox.scale.setScalar(1);
      const d = Math.min(runLen, (s - T.run[0]) * speed);
      foxAt(d);
      const running = d < runLen;
      fox.position.set(spot.x, spot.y + (running ? Math.abs(Math.sin(d * 40)) * 0.012 : 0), spot.z);
      fox.rotation.set(running ? 0.1 : 0, running ? spot.heading : spot.heading + Math.PI * smooth((s - T.run[1]) / 0.8), 0);
    }
    // the parcel: on the dish, then in the fox's jaws
    if (s < T.grab[0] + 0.2) {
      parcel.position.copy(dish.position);
      parcel.position.y += 0.009;
    } else {
      const h = fox.rotation.y;
      parcel.position.set(fox.position.x + Math.sin(h) * 0.07, fox.position.y + 0.056, fox.position.z + Math.cos(h) * 0.07);
    }
    // ---- the lanterns light as it passes
    lights.forEach((on, j) => {
      on.visible = s >= passAt[j];
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ L: the Bamboo Grove

/**
 * The long wooden bridge over the Katsura, along X, its roadway level with the banks at both ends:
 * a plank deck on a row of slender timber bents (three legs, a cap, a cross brace, a cutwater on
 * the upstream leg), a low railing of weathered wood, stone abutments, and a lamp on a post at each
 * corner. Upstream is -z.
 */
export function kyTogetsuBridge({ length = 0.5 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = mm(length);
  const RAIL = '#b08455';
  const RAILD = '#8a6440';
  add(blk(L, 0.014, 0.17, K.wood, 0, -0.014, 0));
  for (let i = 0; i < Math.round(L / 0.03); i++) add(box(0.002, 0.002, 0.17, K.woodDark, mm(-L / 2 + 0.015 + i * 0.03), 0.0005, 0, FLAT));
  for (const s of [-1, 1]) add(box(L, 0.016, 0.01, K.woodDark, 0, -0.012, mm(s * 0.088)));
  // the railings
  for (const s of [-1, 1]) {
    const z = mm(s * 0.08);
    const n = Math.round(L / 0.045);
    for (let i = 0; i <= n; i++) add(blk(0.008, 0.038, 0.008, RAILD, mm(-L / 2 + (i * L) / n), 0, z));
    add(box(L, 0.007, 0.01, RAIL, 0, 0.038, z));
    add(box(L, 0.004, 0.005, RAIL, 0, 0.018, z, FLAT));
  }
  // the bents in the water
  const span = L - 0.1;
  const bents = Math.max(2, Math.round(span / 0.07));
  for (let i = 0; i <= bents; i++) {
    const x = mm(-span / 2 + (i * span) / bents);
    for (const z of [-0.064, 0, 0.064]) add(cyl(0.0065, 0.0075, 0.1, 6, K.woodDark, x, -0.112, z));
    add(box(0.014, 0.012, 0.16, K.woodDeep, x, -0.024, 0));
    add(beam([x, -0.09, -0.064], [x, -0.035, 0.064], 0.005, K.woodDeep, FLAT));
    add(P(G.cone(0.012, 0.05, 3), K.woodDeep, x, -0.088, -0.078, { r: [0, Math.PI, 0], s: [1, 1, 1.6] }));
  }
  // the abutments and the lamps
  for (const s of [-1, 1]) {
    add(blk(0.05, 0.1, 0.2, K.stoneDark, mm(s * (L / 2 - 0.025)), -0.112, 0));
    for (const z of [-0.08, 0.08]) {
      const x = mm(s * (L / 2 - 0.012));
      add(blk(0.01, 0.08, 0.01, RAILD, x, 0.038, z));
      add(box(0.024, 0.026, 0.024, glow('#fff1cf', '#ffc46a', 0.45), x, 0.13, z));
      add(P(G.cone(0.022, 0.016, 4), K.shingle, x, 0.151, z, { r: [0, Math.PI / 4, 0] }));
    }
  }
  return g;
}
kyTogetsuBridge.level = 'span';

/**
 * A wall of tall bamboo along X, its path side to +z: culms of several greens and heights leaning
 * out over the path, crowns of leaves overlapping high up, a brushwood fence along the foot on the
 * path side, fallen leaves and new shoots. It sways in three sets; when its face is finished, a gust
 * runs through it. `length` along X, `depth` back from the fence.
 */
export function kyBambooGrove({ length = 0.8, depth = 0.3, seed = 0, gust = 1 } = {}) {
  const g = group();
  const Q = rng(seed + 41);
  const Lh = mm(length);
  const D = mm(depth);
  const greens = [K.bamboo, K.bambooDark, K.bambooLight, '#62b848', K.bambooOld];
  const leaves = ['#5fbf4a', '#3fa045', '#86d45a', '#4caf52'];
  const culms = [];
  const rows = Math.max(2, Math.round(D / 0.09));
  for (let r = 0; r < rows; r++) {
    const z = mm(D / 2 - 0.05 - (r * (D - 0.07)) / Math.max(1, rows - 1));
    const n = Math.round(Lh / 0.05);
    for (let i = 0; i < n; i++) {
      const x = mm(-Lh / 2 + 0.03 + (i + (r % 2) * 0.5) * (Lh - 0.06) / n + (Q() - 0.5) * 0.02);
      if (Math.abs(x) > Lh / 2 - 0.01) continue;
      const front = r === 0;
      const h = mm((front ? 0.62 : 0.7) + Q() * 0.26);
      culms.push({ x, z: mm(z + (Q() - 0.5) * 0.02), h, lean: mm((front ? 0.16 : 0.08) + Q() * 0.08), side: (Q() - 0.5) * 0.12, tint: pick(Q, greens), set: (i + r) % 3, r: mm(0.005 + Q() * 0.0025) });
    }
  }
  const sets = [0, 1, 2].map((k) => {
    const set = live(fuse(`kyBamboo|${seed}|${Lh}|${D}|${k}`, () => {
      const p = [];
      for (const c of culms) {
        if (c.set !== k) continue;
        // the culm turns about its own foot, so that the foot stays where it was planted
        const dir = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(c.lean, 0, c.side));
        p.push(P(G.cyl(c.r * 0.8, c.r, c.h, 5), c.tint, mm(c.x + (dir.x * c.h) / 2), mm((dir.y * c.h) / 2), mm(c.z + (dir.z * c.h) / 2), { r: [c.lean, 0, c.side] }));
        // a node ring, a shade darker, and the crown of leaves at the top
        for (const u of [0.42]) p.push(P(G.cyl(mm(c.r * 1.15), mm(c.r * 1.15), 0.004, 5), K.bambooDark, mm(c.x + dir.x * c.h * u), mm(dir.y * c.h * u), mm(c.z + dir.z * c.h * u), { r: [c.lean, 0, c.side], noCast: true }));
        const tx = mm(c.x + dir.x * c.h);
        const ty = mm(dir.y * c.h);
        const tz = mm(c.z + dir.z * c.h);
        const li = wrap(Math.floor(c.x * 97 + c.z * 31), 4);
        // sprays of slim blades hanging from twigs about the top, the last one at the very tip
        for (let j = 0; j < 4; j++) {
          const a = c.x * 40 + c.z * 13 + j * 2.1;
          const u = 0.74 + j * 0.085;
          const out = j === 3 ? 0.006 : 0.03;
          const bx = mm(c.x + dir.x * c.h * u + Math.sin(a) * out);
          const by = mm(dir.y * c.h * u);
          const bz = mm(c.z + dir.z * c.h * u + Math.cos(a) * out);
          for (let k2 = 0; k2 < 3; k2++) {
            const b = a + (k2 - 1) * 0.9;
            p.push(P(G.cone(0.009, 0.062, 3), k2 === 1 ? leaves[li] : leaves[(li + 2 + j) % 4], mm(bx + Math.sin(b) * 0.014), by, mm(bz + Math.cos(b) * 0.014), { r: [Math.cos(b) * 1.9, 0, -Math.sin(b) * 1.9], s: [1, 1, 0.4], noCast: k2 !== 1 }));
          }
        }
      }
      return p;
    }));
    // it sways by a shear, so that every foot stays planted however long the wall
    set.matrixAutoUpdate = false;
    g.add(set);
    return set;
  });
  // the brushwood fence on the path side, and the litter of leaves at the foot
  const fz = mm(D / 2 + 0.01);
  g.add(blk(Lh, 0.05, 0.014, '#a3784a', 0, 0, fz));
  g.add(P(G.cyl(0.011, 0.011, Lh, 6), '#8a6238', 0, 0.054, fz, { r: [0, 0, RIGHT] }));
  for (let i = 0; i <= Math.round(Lh / 0.12); i++) g.add(blk(0.01, 0.062, 0.018, K.woodDeep, mm(-Lh / 2 + i * 0.12), 0, fz));
  for (let i = 0; i < Math.round(Lh / 0.025); i++) g.add(box(0.003, 0.05, 0.002, '#7a5530', mm(-Lh / 2 + 0.012 + i * 0.025), 0.025, mm(fz + 0.008), FLAT));
  g.add(blk(Lh, 0.004, D, '#b9a35a', 0, 0, 0, FLAT));
  for (let i = 0; i < 4; i++) {
    const x = mm((Q() - 0.5) * (Lh - 0.1));
    const z = mm((Q() - 0.5) * (D - 0.08));
    g.add(P(turned([[0, 0], [0.012, 0], [0.008, 0.02], [0.003, 0.034], [0, 0.04]], 6), '#9a6a3a', x, 0, z));
  }
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const wave = s >= 0 ? hump(s, 0.2, 3.2) : 0;
    sets.forEach((set, k) => {
      const run = wave * gust * Math.sin(env.t * 4 + k * 0.9) * 0.05;
      const w = Math.sin(env.t * 1.1 + k * 0.7 + ph) * 0.018 + Math.sin(env.t * 2.3 + k) * 0.005 + run;
      set.matrix.set(1, -w, 0, 0, 0, 1, 0, 0, 0, w * 0.5, 1, 0, 0, 0, 0, 1);
      set.matrixWorldNeedsUpdate = true;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The little shrine in the bamboo: a gate of black wood with its bark on, a brushwood fence round
 * a mossy court, a small hall with a thick bark roof, a stone for wishes that pilgrims stroke, and
 * a pair of lanterns. Front to +z.
 */
export function kyNonomiya() {
  const g = group();
  const add = (...m) => g.add(...m);
  const BARK = '#4b3a32';
  add(P(G.cyl(0.17, 0.18, 0.01, 10), K.mossDark, 0, 0.005, -0.04, { s: [1, 1, 0.8] }));
  // the black gate
  for (const s of [-1, 1]) {
    add(cyl(0.011, 0.013, 0.2, 7, BARK, mm(s * 0.07), 0, 0.12));
    add(rock(0.018, K.stoneDark, mm(s * 0.07), 0.004, 0.12, [1, 0.5, 1]));
  }
  add(P(G.cyl(0.011, 0.011, 0.2, 7), BARK, 0, 0.2, 0.12, { r: [0, 0, RIGHT] }));
  add(P(G.cyl(0.008, 0.008, 0.17, 7), BARK, 0, 0.16, 0.12, { r: [0, 0, RIGHT] }));
  add(P(bar([[-0.07, 0.15, 0.124], [0, 0.138, 0.126], [0.07, 0.15, 0.124]], 0.005, { sides: 5 }), '#e3c77e'));
  for (const x of [-0.03, 0.03]) add(box(0.006, 0.016, 0.002, K.white, x, 0.13, 0.13, FLAT));
  // the fence round the court
  for (const s of [-1, 1]) {
    add(blk(0.012, 0.05, 0.2, '#a3784a', mm(s * 0.15), 0, -0.04));
    add(blk(0.07, 0.05, 0.012, '#a3784a', mm(s * 0.115), 0, 0.12));
  }
  add(blk(0.31, 0.05, 0.012, '#a3784a', 0, 0, -0.14));
  // the hall
  add(blk(0.12, 0.015, 0.09, K.stone, 0, 0, -0.06));
  add(blk(0.09, 0.07, 0.07, K.wood, 0, 0.015, -0.06));
  add(box(0.04, 0.05, 0.004, K.woodDeep, 0, 0.045, -0.024, FLAT));
  add(P(eaveRoof(0.15, 0.13, 0.06, { ridge: 0.08, lift: 0.15, curve: 1.1, th: 0.02 }), '#6e5446', 0, 0.085, -0.06));
  add(...ridgeCap(0.09, K.shingleDark, 0.145, { z: -0.06, t: 0.01, curl: 0.012 }));
  add(...[-1, 1].map((s) => box(0.004, 0.02, 0.004, gold(), mm(s * 0.03), 0.162, -0.06, FLAT)));
  // the wishing stone, the lanterns
  add(rock(0.03, '#5e5a58', -0.08, 0.02, 0.02, [1.3, 0.8, 1], [0.3, 1, 0]));
  for (const s of [-1, 1]) {
    add(cyl(0.01, 0.012, 0.05, 6, K.stone, mm(s * 0.11), 0, 0.06));
    add(blk(0.02, 0.018, 0.02, glow('#fff1cf', '#ffc46a', 0.4), mm(s * 0.11), 0.05, 0.06));
    add(P(G.cone(0.02, 0.014, 4), K.stoneDark, mm(s * 0.11), 0.075, 0.06, { r: [0, Math.PI / 4, 0] }));
  }
  return g;
}

/**
 * The riverside tea house: a two-storey house of dark timber and paper screens with a tiled roof,
 * a deck on stilts out over the water with a red-felt bench and a great red parasol, paper lanterns
 * strung along the eaves, a short curtain over the door, and a guest at the rail sipping tea while
 * the hostess fans the brazier. Its deck is to +z (turn it to face the river).
 */
export function kyRiverTeaHouse({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  // the house
  add(blk(0.3, 0.012, 0.18, K.stone, 0, 0, -0.06));
  add(blk(0.28, 0.12, 0.16, K.plaster, 0, 0.012, -0.06));
  for (const x of [-0.14, -0.07, 0, 0.07, 0.14]) add(blk(0.01, 0.12, 0.01, K.woodDeep, x, 0.012, 0.02));
  const front = sideOf(g, 0, -0.06, 0.08, 0, 0.012);
  front.add(...latticeParts(0.06, 0.06, -0.105, 0.04, { frame: K.woodDeep, bars: K.paper, cols: 3, rows: 2 }));
  front.add(...latticeParts(0.06, 0.06, 0.105, 0.04, { frame: K.woodDeep, bars: K.paper, cols: 3, rows: 2 }));
  front.add(box(0.06, 0.1, 0.004, K.night, 0, 0.05, 0.002, FLAT));
  front.add(box(0.064, 0.034, 0.003, '#2f4f8a', 0, 0.083, 0.006, FLAT));
  front.add(box(0.003, 0.032, 0.004, K.white, 0, 0.083, 0.008, FLAT));
  add(P(skirtRoof(0.24, 0.12, 0.05, 0.03), '#5b6276', 0, 0.132, -0.06));
  add(blk(0.24, 0.08, 0.12, K.plaster, 0, 0.162, -0.06));
  const up = sideOf(g, 0, -0.06, 0.06, 0, 0.162);
  for (const x of [-0.08, 0, 0.08]) up.add(...latticeParts(0.06, 0.05, x, 0.015, { frame: K.woodDeep, bars: K.paper, cols: 3, rows: 2 }));
  add(P(eaveRoof(0.32, 0.2, 0.09, { ridge: 0.16, lift: 0.25, curve: 1.4 }), '#5b6276', 0, 0.242, -0.06));
  add(...ridgeCap(0.17, '#444a5d', 0.33, { z: -0.06, t: 0.012, curl: 0.016 }));
  // the deck over the water
  add(blk(0.3, 0.012, 0.16, K.wood, 0, -0.012, 0.1));
  for (const x of [-0.14, -0.05, 0.05, 0.14]) for (const z of [0.04, 0.17]) add(cyl(0.006, 0.006, 0.12, 6, K.woodDark, x, -0.13, z));
  add(...railing(0.3, 0.03, K.woodDark, { pitch: 0.03, z: 0.178 }));
  add(blk(0.12, 0.006, 0.04, K.redCloth, 0.05, 0.036, 0.12));
  for (const [x, z] of [[0.0, 0.105], [0.1, 0.105], [0.0, 0.135], [0.1, 0.135]]) add(blk(0.006, 0.036, 0.006, K.woodDark, x, 0, z));
  add(box(0.004, 0.22, 0.004, K.woodDark, -0.08, 0.11, 0.12));
  add(P(G.cone(0.11, 0.045, 12), K.redCloth, -0.08, 0.235, 0.12));
  add(P(G.cyl(0.111, 0.111, 0.004, 12), K.red, -0.08, 0.21, 0.12, FLAT));
  // the lanterns along the eaves
  for (let i = 0; i < 5; i++) {
    const x = mm(-0.12 + i * 0.06);
    add(box(0.002, 0.012, 0.002, K.ink, x, 0.12, 0.03, FLAT));
    add(P(turned([[0, 0], [0.008, 0.002], [0.01, 0.01], [0.008, 0.018], [0, 0.02]], 7), glow(i % 2 ? '#ff6a4a' : '#fff1cf', i % 2 ? '#ff3a1a' : '#ffc46a', 0.5), x, 0.094, 0.03));
  }
  // the guest with her cup, the hostess with her fan
  const guest = fuse('kyTeaGuest', () => [...kimonoParts(['#7a5cc9', '#ffcb47']), cyl(0.008, 0.006, 0.01, 7, '#7fc8a0', 0.02, 0.1, 0.02, FLAT)]);
  guest.scale.setScalar(0.85);
  guest.position.set(0.03, 0, 0.15);
  guest.rotation.y = 0.4;
  add(guest);
  const host = fuse('kyTeaHost', () => kimonoParts(['#2fa88a', '#ff8fb0']));
  host.scale.setScalar(0.85);
  host.position.set(0.11, 0, 0.06);
  host.rotation.y = -2.4;
  add(host);
  const fan = live(group(0.11, 0.08, 0.06));
  fan.add(P(G.cyl(0.022, 0.022, 0.002, 6, Math.PI), '#ffcb47', 0.0, 0, 0.022, { r: [RIGHT, 0, 0], noCast: true }));
  add(fan);
  add(cyl(0.014, 0.012, 0.022, 8, K.ink, 0.13, 0, 0.1));
  g.userData.tick = (env, ph = 0) => {
    fan.rotation.y = -2.4 + Math.sin(env.t * 6 + ph) * 0.4;
    guest.rotation.y = 0.4 + Math.sin(env.t * 0.4 + ph + seed) * 0.3;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A Japanese macaque sitting, red face and grey-brown coat, about 0.07 tall, facing +z. Parts. */
function monkeyParts(coat = '#9a7f66', x = 0, z = 0, k = 1, ry = 0) {
  const f = (v) => mm(v * k);
  const o = (dx, dz) => [mm(x + (dx * Math.cos(ry) + dz * Math.sin(ry)) * k), mm(z + (-dx * Math.sin(ry) + dz * Math.cos(ry)) * k)];
  const [hx, hz] = o(0, 0.006);
  const [fx, fz] = o(0, 0.018);
  const [bx, bz] = o(0, -0.004);
  const [tx, tz] = o(0, -0.02);
  return [
    egg(f(0.017), f(0.02), f(0.016), coat, bx, f(0.024), bz),
    egg(f(0.012), f(0.006), f(0.012), coat, ...[o(0, 0.012)].map(([a, b]) => [a, f(0.006), b])[0]),
    ball(f(0.014), coat, hx, f(0.054), hz, null, 6, 5),
    egg(f(0.009), f(0.009), f(0.004), '#e8747a', fx, f(0.052), fz, { noCast: true }),
    ...[-1, 1].map((s) => { const [ex, ez] = o(s * 0.012, 0.004); return ball(f(0.004), '#e8747a', ex, f(0.058), ez, FLAT, 4, 3); }),
    ...[-1, 1].map((s) => { const [ax, az] = o(s * 0.015, 0.008); return box(f(0.006), f(0.024), f(0.006), coat, ax, f(0.02), az, { r: [0, ry, 0] }); }),
    box(f(0.004), f(0.004), f(0.012), '#7a604a', tx, f(0.012), tz, { r: [0, ry, 0], noCast: true }),
  ];
}

/**
 * Monkeys on the hill: a mother with her baby riding on her back, two grooming (the hand of one
 * busy in the coat of the other), and a young one sitting apart with a persimmon, looking about.
 * Each sits on the slope under it: give the `hills` and where the prop stands (`at`, face
 * coordinates). By seed.
 */
export function kyMonkeys({ seed = 0, hills = [], at = [0, 0] } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const base = hillY(hills, at[0], at[1]);
  const sit = (o, x, z, ry = 0) => {
    o.position.set(x, mm(hillY(hills, at[0] + x, at[1] + z) - base), z);
    o.rotation.y = ry;
    g.add(o);
    return o;
  };
  const mother = group();
  mother.add(...monkeyParts('#9a7f66', 0, 0, 1.1, 0));
  mother.add(...monkeyParts('#a88c70', 0, -0.012, 0.55, 0).map((m) => { m.position.y += 0.034; return m; }));
  sit(mother, -0.05, 0, 0.5);
  sit(fuse('kyGroomed', () => monkeyParts('#8f7660', 0, 0, 1, 0)), 0.045, 0.035, Math.PI);
  const groomer = sit(fuse('kyGroomer', () => monkeyParts('#a3866a', 0, 0, 1, 0)), 0.045, -0.01, 0);
  const hand = live(group(0.039, 0.04 + groomer.position.y, -0.0));
  hand.add(box(0.006, 0.006, 0.022, '#a3866a', 0, 0, 0.011, FLAT));
  g.add(hand);
  const young = sit(fuse(`kyYoungMonkey|${s % 2}`, () => [...monkeyParts(s % 2 ? '#b0957a' : '#8f7660', 0, 0, 0.75, 0), ball(0.008, '#f28a2e', 0, 0.026, 0.016, FLAT, 6, 4)]), -0.03, 0.08, 0);
  const youngY = young.position.y;
  g.userData.tick = (env, ph = 0) => {
    hand.rotation.x = 0.3 + Math.sin(env.t * 5 + ph) * 0.4;
    groomer.rotation.y = Math.sin(env.t * 0.7 + ph) * 0.2;
    young.rotation.y = Math.sin(env.t * 0.5 + ph + s) * 1.2;
    young.position.y = youngY + (Math.sin(env.t * 3 + ph) > 0.97 ? 0.004 : 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The weir across the river: a low step of stone the water spills over in a white line, foam
 * churning at its foot. Along X, `length` from bank to bank; it sits in the water. Floats.
 */
export function kyWeir({ length = 0.42 } = {}) {
  const g = group();
  const L = mm(length);
  g.add(blk(L, 0.036, 0.05, '#a39a8c', 0, -0.026, 0));
  for (let i = 0; i < Math.round(L / 0.05); i++) g.add(rock(0.016, i % 2 ? K.stoneDark : '#b8ad9c', mm(-L / 2 + 0.025 + i * 0.05), 0.006, -0.03, [1.2, 0.5, 0.8], [0, i, 0]));
  g.add(box(L, 0.003, 0.05, '#cfe9f2', 0, 0.0115, 0, FLAT));
  g.add(box(L, 0.022, 0.006, K.foam, 0, 0.0, 0.027, FLAT));
  const foam = live(fuse(`kyWeirFoam|${L}`, () => {
    const parts = [];
    const n = Math.round(L / 0.04);
    for (let i = 0; i < n; i++) parts.push(P(G.ico(0.014, 0), i % 2 ? K.white : K.foam, mm(-L / 2 + 0.02 + i * (L - 0.04) / Math.max(1, n - 1)), 0, mm(0.04 + (i % 3) * 0.008), { s: [1.4, 0.35, 1], noCast: true }));
    return parts;
  }));
  g.add(foam);
  g.userData.tick = (env) => {
    foam.position.set(Math.sin(env.t * 2) * 0.004, 0.0, Math.sin(env.t * 3.1) * 0.004);
    foam.scale.set(1, 1 + Math.sin(env.t * 5) * 0.25, 1);
  };
  g.userData.tick(STILL, 0);
  return g;
}
kyWeir.level = 'water';

/** A punt along Z (bow to +z), its deck near the waterline: parts, laid about its middle. */
function puntParts() {
  return [
    blk(0.058, 0.024, 0.19, K.woodDark, 0, -0.01, 0),
    blk(0.046, 0.004, 0.18, K.wood, 0, 0.012, 0, FLAT),
    ...[-1, 1].map((sd) => box(0.005, 0.006, 0.19, '#b98a58', mm(sd * 0.027), 0.015, 0, FLAT)),
    P(G.cone(0.029, 0.05, 4), K.woodDark, 0, 0.002, 0.12, { r: [RIGHT, Math.PI / 4, 0], s: [1, 1, 0.55] }),
    blk(0.058, 0.008, 0.008, K.woodDeep, 0, 0.012, -0.092, FLAT),
    blk(0.036, 0.012, 0.034, K.redCloth, 0, 0.012, -0.034),
    box(0.03, 0.003, 0.02, '#f2c94c', 0, 0.026, -0.034, FLAT),
  ];
}

/**
 * The Bamboo Grove, the little scene (stand it at the face centre). A boatman poles his punt down
 * the river and noses it up to the long bridge; a monkey sitting on the bridge rail leans out and
 * lifts the straw hat off his head, tries it on, hops down and scampers off along the bridge and
 * up the hill to its family, wearing it. The boatman shakes his fist, then turns his punt about
 * and goes back to poling up and down above the bridge; the monkey sits on the hill in his hat
 * and now and then sets it straight. `bridge` [x0, x1, z] is the deck (face coordinates), `stop`
 * [x, z] where the punt waits (between two bents), `river` [x, z] the middle of its calm beat
 * above the bridge, `hills` the monkeys' hills, `home` [x, z] where the monkey sits.
 */
export function kyMonkeyScene({ bridge = [0.116, 0.616, 0], stop = [0.333, -0.218], river = [0.39, -0.5], hills = [], home = [0.74, -0.6] } = {}) {
  const g = group();
  const [x0, x1, bz] = bridge;
  const [rx, rz] = river;
  const BOAT_Y = WY + 0.004;
  const RAIL_Z = bz - 0.08;
  const RAIL_Y = 0.042;
  const MAN_Z = 0.06;
  const mx = stop[0];
  // the punt and its boatman (his arm with the pole is alive), the hat, the monkey
  const boat = live(group());
  boat.add(fuse('kyPunt', puntParts));
  const man = fuse('kyBoatman', () => personParts('#2f4f8a', { head: SKIN[1] }));
  man.position.set(0, 0.016, MAN_Z);
  man.scale.setScalar(0.9);
  boat.add(man);
  const arm = live(group(0.024, 0.104, MAN_Z));
  arm.add(box(0.008, 0.045, 0.008, '#2f4f8a', 0, -0.022, 0, FLAT));
  arm.add(box(0.004, 0.26, 0.004, K.bambooOld, 0, -0.06, 0.004, FLAT));
  boat.add(arm);
  g.add(ghost(boat));
  const MAN_HEAD = 0.016 + 0.153 * 0.9;
  const hat = ghost(fuse('kyStrawHat', () => [P(G.cone(0.034, 0.02, 9), '#e3c77e', 0, 0.01, 0), cyl(0.0345, 0.0345, 0.003, 9, '#c4a55c', 0, 0, 0, FLAT)]));
  g.add(hat);
  const monkey = ghost(live(group()));
  monkey.rotation.order = 'YXZ';
  monkey.add(fuse('kyHatMonkey', () => monkeyParts('#9a7f66', 0, 0, 1, 0)));
  const reach = live(group(0, 0.032, 0.01));
  reach.add(box(0.006, 0.006, 0.032, '#9a7f66', 0, 0, 0.016, FLAT));
  monkey.add(reach);
  g.add(monkey);
  span(g, [[x0 - 0.1, 0, -1], [1, 0.4, 0.2]]);
  const T = { come: [0, 3.0], lean: [3.1, 4.1], grab: 3.6, wear: 4.3, hop: [4.5, 4.8], run: [4.8, 7.8], turn: [7.2, 9.4] };
  // the monkey's way: along the deck, off the end, up the hill to its family
  const route = [[mx, bz - 0.03], [x1 - 0.02, bz - 0.03], [x1 + 0.05, bz - 0.06], [x1 + 0.09, bz - 0.2], [home[0] - 0.02, home[1] + 0.16], home];
  const routeLen = pathLength(route);
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  const START = [rx + 0.03, -0.92];
  const beat = (t) => [rx + Math.sin(t * 0.21) * 0.025, rz + 0.17 * Math.cos(t * 0.16)];
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    // ---- the punt: bow to +z on its way down, bow to -z once it turns back
    let px;
    let pz;
    let ph = 0;
    if (s < T.turn[0]) {
      const k = s < 0 ? 0 : easeOut(clamp01(s / T.come[1]));
      px = lerp(START[0], stop[0], k);
      pz = lerp(START[1], stop[1], k);
    } else {
      const [lx, lz] = beat(Math.max(0, s - T.turn[1]));
      const k = smooth(clamp01((s - T.turn[0]) / (T.turn[1] - T.turn[0])));
      px = lerp(stop[0], lx, k);
      pz = lerp(stop[1], lz, k);
      ph = Math.PI * k + (s > T.turn[1] ? Math.sin(env.t * 0.5) * 0.08 : 0);
    }
    boat.position.set(px, BOAT_Y + Math.sin(env.t * 2) * 0.002, pz);
    boat.rotation.set(0, ph, Math.sin(env.t * 1.6) * 0.03);
    const poling = (s >= 0 && s < T.come[1] - 0.3) || s > T.turn[0];
    const angry = s > T.grab + 0.2 && s < T.turn[0];
    arm.rotation.x = angry ? -2.5 + Math.sin(env.t * 14) * 0.45 : poling ? -0.4 + Math.sin(env.t * 2.4) * 0.35 : -0.15;
    man.rotation.y = angry ? Math.sin(env.t * 7) * 0.25 : 0;
    // ---- the monkey: on the rail, leaning out, hopping down, running, sitting at home
    let mxp = mx;
    let myp = RAIL_Y;
    let mzp = RAIL_Z;
    let mh = Math.PI;
    let lean = 0;
    let arm2 = 1.3;
    if (s >= T.lean[0] && s < T.lean[1]) {
      const k = hump(s, T.lean[0], T.lean[1]);
      lean = k * 0.75;
      arm2 = 1.3 - k * 1.7;
    }
    if (s >= T.lean[1] && s < T.hop[0]) arm2 = 1.3 - hump(s, T.lean[1] - 0.2, T.hop[0]) * 3.2;
    if (s >= T.hop[0] && s < T.hop[1]) {
      const k = (s - T.hop[0]) / (T.hop[1] - T.hop[0]);
      myp = RAIL_Y * (1 - k) + Math.sin(k * Math.PI) * 0.03;
      mzp = lerp(RAIL_Z, bz - 0.03, k);
      mh = Math.PI - RIGHT * smooth(k);
    } else if (s >= T.hop[1]) {
      const d = Math.min(routeLen, ((s - T.hop[1]) / (T.run[1] - T.hop[1])) * routeLen);
      along(route, d, spot);
      mxp = spot.x;
      mzp = spot.z;
      const ground = spot.x <= x1 ? 0 : hillY(hills, spot.x, spot.z);
      const running = d < routeLen;
      myp = ground + (running ? Math.abs(Math.sin(d * 55)) * 0.012 : 0);
      mh = running ? spot.heading : spot.heading + Math.PI * smooth(clamp01((s - T.run[1]) / 0.6));
      if (running) lean = 0.35;
      // at home it sets the hat straight now and then
      if (!running) arm2 = 1.3 - hump(wrap(s - T.run[1], 6), 1, 2) * 3.2;
    }
    monkey.position.set(mxp, myp, mzp);
    monkey.rotation.set(lean, mh, 0);
    reach.rotation.x = arm2;
    // ---- the hat: on the boatman, lifted by the monkey, on the monkey
    if (s < T.grab) {
      hat.position.set(px + Math.sin(ph) * MAN_Z, BOAT_Y + MAN_HEAD, pz + Math.cos(ph) * MAN_Z);
      hat.rotation.set(0, ph, 0);
    } else if (s < T.wear) {
      const k = smooth((s - T.grab) / (T.wear - T.grab));
      const hx = stop[0];
      const hz = stop[1] + MAN_Z;
      hat.position.set(lerp(hx, mxp, k), lerp(BOAT_Y + MAN_HEAD, myp + 0.066, k) + Math.sin(k * Math.PI) * 0.035, lerp(hz, mzp, k));
      hat.rotation.set(Math.sin(k * Math.PI) * 0.5, k * 2.5, 0);
    } else {
      // on its head: the head sits forward of the body as the monkey leans
      const hy = 0.066 * Math.cos(lean);
      const fwd = 0.066 * Math.sin(lean) + 0.006;
      hat.position.set(mxp + Math.sin(mh) * fwd, myp + hy, mzp + Math.cos(mh) * fwd);
      hat.rotation.set(0.12, mh, 0.1);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// @@KYOTO-MORE
