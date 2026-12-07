// London: greenwich. Props are built the way docs/modelling.md says; see docs/london.md for what belongs here.
//
// Greenwich, faces L (Wapping Wharves), T (the Naval College & the Cutty Sark, a double face) and
// B (Canary Wharf, a double face), and their little scenes. Every kind starts with `gr`.
// Conventions as in common.js: a prop stands on y = 0 (the pavement), its origin at the middle of
// its footprint; the river's surface is at y = -0.08 below the bank; boats have their bow toward
// +X. The College, the Queen's House and the ship are built the way they stand on face T, the
// river (north) toward -z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, P, group, geo, mat, glow, frustum, pierced, turned, bar, ridgeRoof, polySlab, archWall } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, STILL, along, pathLength, span,
  runAlong, flight, perched, burst, burstPose, lerp, cycle, WATER_DROPS, duckParts,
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
/** A flat pane facing +z: two triangles. */
const pane = (w, h, c, x = 0, y = 0, z = 0, o = FLAT) => P(geo(`gr-pane|${mm(w)}|${mm(h)}`, () => new THREE.PlaneGeometry(mm(w), mm(h))), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
const lathe = (profile, seg) => turned(profile.map(([r, y]) => [mm(r), mm(y)]), seg);

/** Greenwich's colours. */
const K = {
  stone: '#f6ecd6', stoneShade: '#e6d7b8', stoneDark: '#cdb994', carved: '#fffaf0',
  lead: '#8597bd', leadDark: '#6b7ea6', leadLight: '#a5b5d6',
  window: '#3d5b8a', night: '#2c2a3a',
  white: '#fffaf0', cream: '#fbf3df', black: '#26252e', iron: '#2f2d38',
  gold: '#ffcb47', copper: '#d99a52', copperDark: '#b97c3a',
  teak: '#c98f55', teakDark: '#9c6a3c', deck: '#e8c48e', spar: '#3a3236', mast: '#c99a5e',
  rope: '#7a6450', canvas: '#fbf1da', canvasShade: '#eadcbc',
  glass: '#bfe6f2', glassDark: '#8fcbe0', steel: '#c9d3df', steelDark: '#9eabbd',
  brick: '#b4563c', brickDark: '#8f4030', red: '#d9262c', navy: '#1f3a6e',
  green: '#3fb85a', lawn: '#8fd27a', water: '#7fd0f0',
};
const gold = () => glow(K.gold, '#ffab00', 0.45);
const COATS = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#1f3f7a', '#8a6a4a'];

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

// ---------------------------------------------------------------- shapes of our own

/**
 * A wall skin facing +z: the pierced front from z = -t to 0 and a dark plate behind it. The block
 * it dresses should stop about 0.006 short of the skin.
 */
function skin(w, h, holes, color, { t = 0.01, dark = K.window, crown = null, x = 0, y = 0 } = {}) {
  return [
    P(pierced(mm(w), mm(h), t, holes, crown), color, x, y, -t),
    pane(w - 0.006, h - 0.006, dark, x, y + h / 2, -t - 0.002),
  ];
}

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out. */
function sideOf(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();
/** A square bar `t` thick from point a to point b. */
function beam(a, b, t, color, o) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(t, mm(length), t), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}
/** A round line (a rope, a stay) from a to b: a thin three-sided tube. */
function line(a, b, r, color) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.cyl(r, r, mm(length), 3), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, FLAT);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/** A bare shaft, five-sided, for a colonnade under an entablature. */
function bareShaft(h, r, color, x, y, z) {
  return P(geo(`gr-shaft|${mm(r)}|${mm(h)}`, () => new THREE.CylinderGeometry(mm(r), mm(r * 1.12), mm(h), 5, 1, true)), color, x, y + h / 2, z);
}

/** A plain shaft with a cap, cheap enough for a portico. */
function shaft(h, r, color, x, y, z, cap = color) {
  return [
    P(geo(`gr-shaft|${mm(r)}|${mm(h - 0.005)}`, () => new THREE.CylinderGeometry(mm(r), mm(r * 1.12), mm(h - 0.005), 5, 1, true)), color, x, y + (h - 0.005) / 2, z),
    box(r * 2.8, 0.005, r * 2.8, cap, x, y + h - 0.0025, z, FLAT),
  ];
}

/** Triangles given as corners, each drawn from both sides. */
function tris(key, pts) {
  return geo(key, () => {
    const pos = [];
    for (let i = 0; i + 2 < pts.length; i += 3) pos.push(...pts[i], ...pts[i + 1], ...pts[i + 2], ...pts[i], ...pts[i + 2], ...pts[i + 1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** A railing along X standing on y at z: rails and uprights. */
function railing(len, h, color, y = 0, z = 0, x = 0) {
  const n = Math.max(2, Math.round(len / 0.012));
  const out = [box(len, 0.003, 0.003, color, x, mm(y + h), z, FLAT)];
  for (let i = 0; i <= n; i++) out.push(box(0.002, h, 0.002, color, mm(x - len / 2 + (i / n) * len), mm(y + h / 2), z, FLAT));
  return out;
}

/** A triangular pediment in XY, `w` wide and `rise` high, `depth` thick toward +z. */
const pediment = (w, rise, depth) => pierced(mm(w), 0.003, depth, [], [[0, mm(rise)]]);

/** People standing still, as parts: [x, z, coat, hat] each. */
function folk(list, dx = 0, dz = 0) {
  return list.flatMap(([x, z, coat, hat], i) => personParts(coat, { head: SKIN[(i + Math.round(Math.abs(x) * 100)) % 3], hat, x: mm(x + dx), z: mm(z + dz) }));
}

// ---------------------------------------------------------------- the Naval College

/** Windows for a stone front `w` wide and `h` tall: a ground floor of arched windows, the tall windows of the floor above, a row of square attic lights. */
function wrenHoles(w, h, rich, pitch = 0.07) {
  const cols = Math.max(2, Math.round((w - 0.03) / pitch));
  const step = (w - 0.05) / Math.max(1, cols - 1);
  const holes = [];
  for (let i = 0; i < cols; i++) {
    const x = mm(-w / 2 + 0.025 + i * step);
    holes.push(rich ? [x, 0.026, 0.02, mm(h * 0.2), 1] : [x, 0.026, 0.02, mm(h * 0.24), 0]);
    holes.push([x, mm(h * 0.44), 0.022, mm(h * 0.25), 0]);
  }
  return holes;
}

/** The attic lights of a rich side, and every window of a plain one, as flat dark panes on the wall. */
function wrenPanes(w, h, rich, pitch) {
  const cols = Math.max(2, Math.round((w - 0.03) / pitch));
  const step = (w - 0.05) / Math.max(1, cols - 1);
  const out = [];
  for (let i = 0; i < cols; i++) {
    const x = mm(-w / 2 + 0.025 + i * step);
    if (rich) out.push(pane(0.016, mm(h * 0.08), K.window, x, mm(h * 0.84), 0.001));
    else out.push(pane(0.02, mm(h * 0.22), K.window, x, mm(0.026 + h * 0.11), 0.001), pane(0.022, mm(h * 0.25), K.window, x, mm(h * 0.565), 0.001));
  }
  return out;
}

/**
 * One block of the College: Portland stone, windows on the sides listed (0 +z, 1 +x, 2 -z, 3 -x),
 * a rusticated foot, bands between the storeys, a cornice, a parapet with urns, a low lead roof
 * with its chimneys.
 */
function wrenBlock(g, cx, cz, w, d, h, sides, seed = 1, rich = [sides[0]]) {
  const add = (...m) => g.add(...m);
  const t = 0.01;
  add(blk(w - 0.03, h, d - 0.03, K.stoneShade, cx, 0, cz));
  for (const k of [0, 1, 2, 3]) {
    const along = k % 2 ? d : w;
    const half = (k % 2 ? w : d) / 2;
    const s = sideOf(cx, cz, half, k);
    g.add(s);
    const r = rich.includes(k);
    if (r) s.add(...skin(along, h, wrenHoles(along, h, true, 0.078), K.stone, { t }));
    else s.add(box(along, h, t, K.stone, 0, h / 2, -t / 2));
    if (sides.includes(k)) s.add(...wrenPanes(along, h, r, r ? 0.078 : 0.1));
    // the band between the storeys, the cornice, pilasters at the corners (not where it faces another block)
    s.add(box(along + 0.014, 0.01, 0.014, K.stone, 0, mm(h - 0.005), 0.005));
    if (sides.includes(k)) {
      s.add(box(along + 0.004, 0.006, 0.008, K.stoneDark, 0, mm(h * 0.4), 0.003, FLAT));
      for (const e of [-1, 1]) s.add(box(0.016, h, 0.006, K.stoneShade, mm(e * (along / 2 - 0.008)), h / 2, 0.002));
    }
    // the parapet, and an urn on it every so often
    s.add(box(along, 0.02, 0.008, K.stone, 0, mm(h + 0.01), -0.002));
    s.add(P(G.cone(0.008, 0.026, 4), K.stone, 0, mm(h + 0.033), -0.002, FLAT));
  }
  // a low hipped lead roof behind the parapet, and stone chimney stacks on it
  add(P(frustum(mm(w - 0.04), mm(d - 0.04), mm(w * 0.6), 0.014, 0.034), K.lead, cx, h, cz));
  add(box(mm(w * 0.6 + 0.004), 0.006, 0.018, K.leadDark, cx, mm(h + 0.035), cz, FLAT));
  const Q = rng(seed);
  // dormers on the long slopes, two each side
  for (const side of [sides.includes(0) ? 1 : -1]) {
    for (const e of [-0.32, 0.32]) {
      const dx = mm(cx + e * w * 0.5);
      const dz = mm(cz + side * (d / 2 - 0.05));
      add(blk(0.02, 0.022, 0.02, K.window, dx, mm(h + 0.008), dz));
      const roof = P(ridgeRoof(0.028, 0.024, 0.014), K.leadDark, dx, mm(h + 0.03), dz);
      roof.rotation.y = RIGHT;
      add(roof);
    }
  }
  for (const e of [-1, 1]) {
    const x = mm(cx + e * w * (0.2 + Q() * 0.08));
    add(blk(0.034, 0.06, 0.018, K.stoneShade, x, mm(h + 0.01), cz));
    add(box(0.04, 0.006, 0.024, K.stone, x, mm(h + 0.07), cz, FLAT));
    add(cyl(0.005, 0.005, 0.014, 5, '#c97a55', x, mm(h + 0.073), cz, FLAT));
  }
}

/** A temple front against a wall facing +z: `n` columns, entablature, pediment. */
function portico(n, w, h, color = K.stone) {
  const parts = [];
  const step = (w - 0.02) / (n - 1);
  for (let i = 0; i < n; i++) parts.push(bareShaft(h, 0.0075, color, mm(-w / 2 + 0.01 + i * step), 0.014, 0.022));
  parts.push(blk(w + 0.016, 0.008, 0.036, K.stoneShade, 0, 0, 0.016), blk(w + 0.008, 0.006, 0.03, K.stone, 0, 0.008, 0.014)); // the steps
  parts.push(box(w + 0.006, 0.018, 0.036, color, 0, mm(h + 0.023), 0.016));
  parts.push(box(w + 0.002, 0.006, 0.03, K.stoneShade, 0, mm(h + 0.011), 0.017, FLAT));
  parts.push(P(pediment(w + 0.012, 0.044, 0.032), color, 0, mm(h + 0.032), 0));
  parts.push(P(pediment(w - 0.014, 0.03, 0.004), K.stoneDark, 0, mm(h + 0.037), 0.031));
  return parts;
}

/** Little blocks along X under a cornice. */
function dentilRow(len, y, z) {
  const n = Math.round(len / 0.012);
  const out = [];
  for (let i = 0; i < n; i++) out.push(box(0.005, 0.005, 0.005, K.stone, mm(-len / 2 + (i + 0.5) * (len / n)), y, z, FLAT));
  return out;
}

/**
 * One of Wren's twin domes, on its square pavilion: the drum ringed with paired columns, the
 * attic, a ribbed lead dome, the lantern, the gilt ball. A herring gull keeps watch on top.
 */
function wrenDome(g, x, z, base, clock, inner = 1) {
  const add = (...m) => g.add(...m);
  const w = 0.15;
  add(blk(w - 0.024, base, w - 0.024, K.stoneShade, x, 0, z));
  for (const k of [0, 1, 2, 3]) {
    const s = sideOf(x, z, w / 2, k);
    g.add(s);
    if (k === 2 || k === inner) {
      s.add(...skin(w, base, [[0, 0.02, 0.03, mm(base * 0.3), 1], [-0.042, mm(base * 0.45), 0.016, mm(base * 0.18), 0], [0.042, mm(base * 0.45), 0.016, mm(base * 0.18), 0]], K.stone, { t: 0.007 }));
      if (k !== 2) s.add(pane(0.03, 0.03, K.window, 0, mm(base * 0.62), 0.001));
    } else s.add(box(w, base, 0.007, K.stone, 0, base / 2, -0.0035));
    s.add(box(0.014, base, 0.008, K.stoneShade, -0.066, base / 2, 0.003), box(0.014, base, 0.008, K.stoneShade, 0.066, base / 2, 0.003));
    s.add(box(w + 0.016, 0.012, 0.014, K.stone, 0, mm(base - 0.004), 0.005));
    s.add(box(w + 0.004, 0.006, 0.008, K.stoneDark, 0, mm(base * 0.42), 0.003, FLAT));
  }
  // the clock on the west dome's pavilion, the wind dial on the east
  const face = sideOf(x, z, w / 2 + 0.006, 2, mm(base * 0.82));
  face.add(P(G.cyl(0.022, 0.022, 0.004, 10), clock ? K.white : K.leadLight, 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  face.add(P(G.tor(0.022, 0.003, 3, 10), gold(), 0, 0, 0.002, FLAT));
  face.add(box(0.0025, 0.016, 0.002, K.black, 0, 0.007, 0.003, FLAT), box(0.012, 0.0025, 0.002, K.black, 0.005, 0, 0.003, FLAT));
  g.add(face);
  // the drum and its paired columns
  const y0 = base;
  const dr = 0.054;
  const dh = 0.12;
  add(cyl(0.074, 0.076, 0.014, 12, K.stone, x, y0, z));
  add(cyl(dr, dr, dh, 12, K.stoneShade, x, mm(y0 + 0.014), z));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    for (const off of [-0.12, 0.12]) add(bareShaft(dh, 0.0052, K.stone, mm(x + Math.sin(a + off) * 0.067), mm(y0 + 0.014), mm(z + Math.cos(a + off) * 0.067)));
    // the window of the drum between the pairs
    const b = a + Math.PI / 6;
    add(pane(0.018, 0.046, K.window, mm(x + Math.sin(b) * (dr + 0.001)), mm(y0 + 0.07), mm(z + Math.cos(b) * (dr + 0.001)), { r: [0, b, 0], noCast: true }));
  }
  const y1 = mm(y0 + 0.014 + dh);
  add(cyl(0.076, 0.076, 0.012, 12, K.stone, x, y1, z));
  add(cyl(0.058, 0.06, 0.026, 12, K.stone, x, mm(y1 + 0.012), z));
  // the dome: ribbed lead, taller than a half sphere
  const y2 = mm(y1 + 0.038);
  const R = 0.058;
  const H = 0.082;
  const prof = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * RIGHT;
    prof.push([R * Math.cos(a), H * Math.sin(a)]);
  }
  add(P(lathe(prof, 12), K.lead, x, y2, z));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const pts = [];
    for (let j = 0; j <= 4; j++) {
      const b = (j / 4) * RIGHT * 0.92;
      pts.push([mm(x + Math.sin(a) * (R + 0.001) * Math.cos(b)), mm(y2 + (H + 0.001) * Math.sin(b)), mm(z + Math.cos(a) * (R + 0.001) * Math.cos(b))]);
    }
    add(P(bar(pts, 0.0026, { sides: 3, seg: 4 }), K.leadLight, 0, 0, 0, FLAT));
  }
  // a ring of little round windows at the dome's foot
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    add(box(0.012, 0.012, 0.004, K.stone, mm(x + Math.sin(a) * 0.056), mm(y2 + 0.016), mm(z + Math.cos(a) * 0.056), { r: [0, a, 0], noCast: true }));
  }
  // the lantern: a little temple of eight posts, its cap, the gilt ball and vane
  const y3 = mm(y2 + H - 0.006);
  add(cyl(0.022, 0.024, 0.008, 8, K.stone, x, y3, z));
  add(cyl(0.014, 0.014, 0.04, 8, K.window, x, mm(y3 + 0.008), z));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    add(box(0.006, 0.04, 0.006, K.stone, mm(x + Math.sin(a) * 0.017), mm(y3 + 0.028), mm(z + Math.cos(a) * 0.017), FLAT));
  }
  add(P(lathe([[0.024, 0], [0.023, 0.005], [0.014, 0.015], [0.005, 0.027], [0, 0.032]], 8), K.lead, x, mm(y3 + 0.048), z));
  add(ball(0.008, gold(), x, mm(y3 + 0.084), z, FLAT, 6, 4));
  add(box(0.002, 0.036, 0.002, K.iron, x, mm(y3 + 0.078), z, FLAT));
  add(box(0.018, 0.008, 0.002, gold(), mm(x + 0.008), mm(y3 + 0.092), z, FLAT));
  // the gull on the lantern's cap, looking out to the river
  add(...gullParts(mm(x + 0.012), mm(y3 + 0.058), mm(z - 0.01), -2.6));
  return mm(y3 + 0.1);
}

/** A herring gull standing, as parts: white body, grey back, yellow bill, facing `turn`. */
function gullParts(x, y, z, turn = 0) {
  const s = Math.sin(turn);
  const c = Math.cos(turn);
  const at = (f, u) => [mm(x + s * f + c * u), mm(z + c * f - s * u)];
  const [bx, bz] = at(0.012, 0);
  const [hx, hz] = at(0.022, 0);
  const [tx, tz] = at(-0.016, 0);
  return [
    P(G.sph(1, 6, 4), K.white, x, mm(y + 0.012), z, { s: [0.012, 0.011, 0.012] }),
    P(G.sph(1, 6, 4), '#b9c2d6', tx, mm(y + 0.016), tz, { s: [0.012, 0.005, 0.012], r: [0, turn, 0] }),
    ball(0.007, K.white, bx, mm(y + 0.024), bz),
    box(0.01, 0.003, 0.003, '#ffc93c', hx, mm(y + 0.022), hz, { r: [0, turn - RIGHT, 0], noCast: true }),
    box(0.002, 0.008, 0.002, '#f2a35a', x, mm(y + 0.002), z, FLAT),
  ];
}

/**
 * The Old Royal Naval College, as it stands on face T with the river toward -z: two pairs of
 * Portland stone blocks either side of the Grand Square, the twin domes on their pavilions at the
 * heads of the two colonnades that frame the view south to the Queen's House. Temple fronts face
 * the river and the square; the water gate's steps go down to the Thames between two piers with
 * stone globes; George II on his plinth in the square, a pigeon on his head; a tour guide with her
 * umbrella up leads a crocodile of visitors toward the river. About 1.6 by 0.75.
 */
export function grNavalCollege() {
  const g = group();
  const add = (...m) => g.add(...m);
  const GAP = 0.19; // half the width of the Grand Square
  // King Charles and Queen Anne on the river, King William and Queen Mary behind them
  for (const sx of [-1, 1]) {
    const cx = sx * (GAP + 0.29);
    wrenBlock(g, cx, -0.23, 0.58, 0.26, 0.25, sx < 0 ? [2, 1, 3] : [2, 3, 1], 3 + sx);
    wrenBlock(g, mm(sx * (GAP + 0.3)), 0.15, 0.56, 0.3, 0.21, [0, sx < 0 ? 3 : 1], 7 + sx);
    // the temple fronts: on the river, and on the square
    const river = sideOf(cx, -0.23, 0.13, 2);
    river.add(...portico(4, 0.14, 0.2));
    add(river);
    const square = sideOf(mm(sx * (GAP + 0.01)), -0.23, 0, sx < 0 ? 1 : 3);
    square.add(...portico(6, 0.2, 0.2));
    add(square);
    // the end pavilions on the river front stand forward a little
    for (const ex of [-0.25, 0.25]) {
      add(blk(0.08, 0.265, 0.018, K.stone, mm(cx + ex), 0, -0.365));
      add(P(pediment(0.086, 0.024, 0.02), K.stone, mm(cx + ex), 0.265, -0.374));
      for (const ey of [0.1, 0.19]) add(pane(0.03, 0.04, K.window, mm(cx + ex), ey, -0.3745).rotateY(Math.PI));
    }
    // the dome at the head of the colonnade
    const dx = mm(sx * (GAP + 0.072));
    wrenDome(g, dx, 0.03, 0.31, sx < 0, sx < 0 ? 1 : 3);
    // the colonnade: paired columns along the square, the entablature and balustrade over them
    const cxl = mm(sx * (GAP - 0.008));
    for (let i = 0; i < 7; i++) {
      const z = mm(0.125 + i * 0.03);
      for (const off of [-0.0065, 0.0065]) add(bareShaft(0.17, 0.0055, K.stone, cxl, 0.006, mm(z + off)));
    }
    add(blk(0.036, 0.018, 0.23, K.stone, mm(sx * (GAP + 0.003)), 0.17, 0.225));
    add(blk(0.032, 0.012, 0.22, K.stoneShade, mm(sx * (GAP + 0.003)), 0.188, 0.225));
    add(blk(0.038, 0.006, 0.24, K.stoneShade, mm(sx * (GAP + 0.003)), 0, 0.225, FLAT));
  }
  // The Grand Square's lawns and paths are drawn by the face; here its statue, piers and steps.
  add(blk(0.05, 0.014, 0.05, K.stoneShade, 0, 0, -0.17));
  add(blk(0.032, 0.07, 0.032, K.stone, 0, 0.014, -0.17));
  add(box(0.04, 0.008, 0.04, K.stone, 0, 0.088, -0.17));
  // George II in Roman dress, a pigeon on his laurels
  add(cyl(0.009, 0.013, 0.046, 6, '#e9e2d2', 0, 0.092, -0.17), ball(0.01, '#e9e2d2', 0, 0.146, -0.17));
  add(box(0.03, 0.005, 0.012, '#e9e2d2', 0.008, 0.12, -0.17, { r: [0, 0, -0.4] }));
  add(P(G.sph(1, 5, 4), '#8d93a8', 0, 0.16, -0.172, { s: [0.007, 0.006, 0.01] }), ball(0.004, '#a9afc2', 0, 0.167, -0.164, FLAT));
  // the water gate: two piers with stone globes, and steps down to the river
  for (const sx of [-1, 1]) {
    add(blk(0.028, 0.06, 0.028, K.stone, mm(sx * 0.07), 0, -0.36));
    add(box(0.034, 0.006, 0.034, K.stone, mm(sx * 0.07), 0.063, -0.36));
    add(ball(0.016, K.stoneShade, mm(sx * 0.07), 0.082, -0.36, null, 6, 5));
  }
  for (let i = 0; i < 5; i++) add(blk(0.11, mm(0.016 * (5 - i)), 0.016, i % 2 ? K.stoneShade : K.stone, 0, -0.08, mm(-0.38 - i * 0.016)));
  // railings along the river terrace either side of the gate
  for (const sx of [-1, 1]) {
    const x = mm(sx * 0.46);
    add(box(0.68, 0.004, 0.004, K.iron, x, 0.03, -0.395, FLAT));
    for (let i = 0; i <= 4; i++) add(box(0.003, 0.03, 0.003, K.iron, mm(x - 0.34 + i * 0.17), 0.015, -0.395, FLAT));
  }
  // the tour guide and her visitors, coming down the square to the river
  add(...folk([[0.03, -0.06, '#ff8a2a', null]]));
  add(box(0.002, 0.08, 0.002, K.iron, 0.05, 0.1, -0.06, FLAT), P(G.cone(0.035, 0.018, 8), '#ffcb47', 0.05, 0.145, -0.06, FLAT));
  add(...folk([[-0.02, 0.05, COATS[1], null], [0.035, 0.07, COATS[3], '#26252e'], [-0.01, 0.11, COATS[4], null], [0.03, 0.13, COATS[6], null], [-0.03, 0.17, COATS[9], '#ffcb47']], 0.01, -0.06));
  return g;
}

/**
 * The Queen's House, as it stands on face T looking north (-z) up the vista to the river: a white
 * Palladian cube, the ground floor rusticated, the tall windows of the hall floor, a balustrade
 * round the flat roof; on the north the horseshoe stair up to the terrace, on the south the
 * loggia of slender columns. A painter's chair and a cat on the stair.
 */
export function grQueensHouse() {
  const g = group();
  const add = (...m) => g.add(...m);
  const w = 0.4;
  const d = 0.19;
  const h = 0.2;
  const white = '#fffdf6';
  add(blk(w - 0.03, h, d - 0.03, '#ece4d2', 0, 0, 0));
  const holesFor = (len, loggia) => {
    const holes = [];
    const cols = Math.round(len / 0.05);
    for (let i = 0; i < cols; i++) {
      const x = mm(-len / 2 + 0.03 + i * ((len - 0.06) / (cols - 1)));
      if (loggia && Math.abs(x) < 0.07) continue;
      holes.push([x, 0.026, 0.02, 0.044, 0]);
      holes.push([x, 0.11, 0.022, 0.062, 0]);
    }
    if (loggia) holes.push([0, 0.1, 0.15, 0.08, 0]);
    return holes;
  };
  for (const k of [0, 1, 2, 3]) {
    const along = k % 2 ? d : w;
    const s = sideOf(0, 0, (k % 2 ? w : d) / 2, k);
    g.add(s);
    s.add(...skin(along, h, holesFor(along, k === 0), white, { dark: K.night }));
    s.add(box(along + 0.006, 0.014, 0.008, '#eee6d4', 0, 0.007, 0.003, FLAT));
    s.add(box(along + 0.006, 0.008, 0.01, white, 0, 0.092, 0.003, FLAT));
    for (const e of [-1, 1]) s.add(box(0.014, 0.09, 0.005, '#eee6d4', mm(e * (along / 2 - 0.007)), 0.045, 0.002, FLAT));
    s.add(box(along + 0.012, 0.008, 0.014, white, 0, mm(h - 0.002), 0.005));
    const n = Math.round(along / 0.018);
    s.add(box(along, 0.004, 0.008, white, 0, mm(h + 0.02), 0.001), box(along, 0.004, 0.008, white, 0, mm(h + 0.004), 0.001, FLAT));
    for (let i = 0; i < n; i++) s.add(box(0.004, 0.014, 0.004, white, mm(-along / 2 + (i + 0.5) * (along / n)), mm(h + 0.012), 0.001, FLAT));
  }
  add(box(w - 0.02, 0.004, d - 0.02, '#d8d2c4', 0, mm(h + 0.004), 0, FLAT));
  // the loggia on the south: six columns in the opening
  for (let i = 0; i < 6; i++) add(...shaft(0.08, 0.0055, white, mm(-0.065 + i * 0.026), 0.1, mm(d / 2 - 0.006)));
  add(box(0.15, 0.004, 0.03, '#e6dcc6', 0, 0.1, mm(d / 2 - 0.014), FLAT));
  add(...railing(0.15, 0.022, white, 0.1, mm(d / 2 + 0.002)));
  // the horseshoe stair on the north: two curved flights up to the terrace before the door
  const ty = 0.09;
  add(blk(0.12, ty, 0.05, white, 0, 0, mm(-d / 2 - 0.025)));
  add(box(0.126, 0.006, 0.056, white, 0, mm(ty + 0.003), mm(-d / 2 - 0.025)));
  add(...railing(0.12, 0.02, K.iron, mm(ty + 0.006), mm(-d / 2 - 0.05)));
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 7) * RIGHT;
      const x = mm(sx * (0.06 + Math.sin(a) * 0.05));
      const z = mm(-d / 2 - 0.05 - Math.cos(a) * 0.014 + Math.sin(a) * 0.012);
      add(blk(0.024, mm(ty - i * 0.011), 0.03, i % 2 ? '#efe8d8' : white, x, 0, z));
    }
  }
  // the door, the cat that has the terrace to itself
  add(box(0.03, 0.056, 0.004, K.night, 0, mm(ty + 0.034), mm(-d / 2 - 0.002), FLAT));
  add(P(G.sph(1, 6, 4), '#f08a3c', 0.035, mm(ty + 0.014), mm(-d / 2 - 0.03), { s: [0.014, 0.01, 0.009] }), ball(0.008, '#f08a3c', 0.047, mm(ty + 0.022), mm(-d / 2 - 0.03)));
  add(box(0.002, 0.002, 0.018, '#f08a3c', 0.02, mm(ty + 0.016), mm(-d / 2 - 0.03), { r: [0, 0.6, 0.6], noCast: true }));
  return g;
}

// ---------------------------------------------------------------- the Cutty Sark

/**
 * The hull of the clipper, keel on y = 0, bow toward +x: `L` long, `B` half-broad at the deck. One
 * geometry per band of the side between two heights (as fractions of the side), so that the
 * copper below the waterline, the black topsides and the gilt line can each have their colour.
 */
const HULL = { L: 0.74, B: 0.064, D: 0.13 };
const STATIONS = [[0, 0.5], [0.04, 0.66], [0.12, 0.84], [0.25, 0.96], [0.4, 1], [0.55, 0.98], [0.68, 0.88], [0.8, 0.66], [0.9, 0.38], [0.96, 0.16], [1, 0]];
/** The height of the rail at u (0 stern, 1 bow): the sheer rises at both ends, more at the bow. */
const railY = (u) => HULL.D + 0.014 * (1 - u) ** 3 + 0.03 * u ** 3;
/** The half-breadth at u and at the fraction f of the height of the side (0 keel, 1 rail). */
function breadth(u, f, hb) {
  // the section: flat-floored amidships, finer toward the ends, a little tumblehome at the rail
  const fine = 1 - Math.abs(u - 0.45) * 1.1;
  const floor = Math.max(0, Math.min(1, f / (0.25 + 0.35 * (1 - fine))));
  const round = Math.sqrt(1 - (1 - floor) ** 2);
  return hb * round * (f > 0.85 ? 1 - (f - 0.85) * 0.25 : 1);
}
function hullBand(f0, f1, rows = 3, inner = false) {
  return geo(`gr-hull|${f0}|${f1}|${rows}|${inner}`, () => {
    const pos = [];
    const pt = (u, f, side) => {
      const hb = HULL.B * STATIONS.reduce((acc, [su, sb], i) => {
        if (i === 0) return sb;
        const [pu, pb] = STATIONS[i - 1];
        return u >= pu && u <= su ? pb + ((u - pu) / (su - pu)) * (sb - pb) : acc;
      }, 0.5);
      const keel = 0.004 * Math.sin(u * Math.PI);
      const y = keel + f * (railY(u) - keel);
      return [mm(-HULL.L / 2 + u * HULL.L), mm(y), mm(side * breadth(u, f, hb) * (inner ? 0.93 : 1))];
    };
    const us = [];
    for (let i = 0; i <= 20; i++) us.push(i / 20);
    for (const side of [-1, 1]) {
      for (let r = 0; r < rows; r++) {
        const fa = f0 + ((f1 - f0) * r) / rows;
        const fb = f0 + ((f1 - f0) * (r + 1)) / rows;
        for (let i = 0; i < us.length - 1; i++) {
          const a = pt(us[i], fa, side);
          const b = pt(us[i + 1], fa, side);
          const c = pt(us[i + 1], fb, side);
          const d = pt(us[i], fb, side);
          if ((side > 0) !== inner) pos.push(...a, ...b, ...c, ...a, ...c, ...d);
          else pos.push(...a, ...c, ...b, ...a, ...d, ...c);
        }
      }
    }
    // the transom at the stern, closing the band
    const s0 = pt(0, f0, -1);
    const s1 = pt(0, f0, 1);
    const s2 = pt(0, f1, 1);
    const s3 = pt(0, f1, -1);
    pos.push(...s0, ...s2, ...s1, ...s0, ...s3, ...s2);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}
/** The deck, a little below the rail, as one flat-ish sheet following the sheer. */
function hullDeck(f = 0.93) {
  return geo(`gr-deck|${f}`, () => {
    const pos = [];
    const pt = (u, side) => {
      const hb = HULL.B * STATIONS.reduce((acc, [su, sb], i) => {
        if (i === 0) return sb;
        const [pu, pb] = STATIONS[i - 1];
        return u >= pu && u <= su ? pb + ((u - pu) / (su - pu)) * (sb - pb) : acc;
      }, 0.5);
      return [mm(-HULL.L / 2 + u * HULL.L), mm(railY(u) * f), mm(side * breadth(u, f, hb))];
    };
    for (let i = 0; i < 20; i++) {
      const a = pt(i / 20, -1);
      const b = pt((i + 1) / 20, -1);
      const c = pt((i + 1) / 20, 1);
      const d = pt(i / 20, 1);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** Where the masts stand (x) and how their yards go: [y, length] from the lowest up. */
const MASTS = [
  { x: 0.19, top: 0.74, yards: [[0.25, 0.28], [0.34, 0.25], [0.43, 0.22], [0.52, 0.17], [0.6, 0.13]] },
  { x: -0.03, top: 0.8, yards: [[0.26, 0.31], [0.36, 0.28], [0.46, 0.24], [0.55, 0.19], [0.64, 0.14]] },
  { x: -0.23, top: 0.62, yards: [[0.23, 0.21], [0.32, 0.18], [0.4, 0.15], [0.48, 0.11]] },
];
const SAIL_DEPTH = 0.026;

/** A square sail hanging from its yard at y = 0 down to -h: `wt` wide at the head, `wb` at the foot, bellied toward +x. */
function sailGeo(wt, wb, h) {
  return geo(`gr-sail|${wt}|${wb}|${h}`, () => {
    const pos = [];
    const N = 4;
    const M = 3;
    const pt = (i, j, off) => {
      const u = i / N - 0.5;
      const v = j / M;
      const w = wt + (wb - wt) * v;
      const belly = SAIL_DEPTH * Math.sin(v * Math.PI * 0.85) * (1 - (2 * u) ** 2 * 0.6);
      return [mm(belly + off), mm(-v * h), mm(u * w)];
    };
    for (const [off, flip] of [[0.0015, false], [-0.0015, true]]) {
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < M; j++) {
          const a = pt(i, j, off);
          const b = pt(i + 1, j, off);
          const c = pt(i + 1, j + 1, off);
          const d = pt(i, j + 1, off);
          if (flip) pos.push(...a, ...b, ...c, ...a, ...c, ...d);
          else pos.push(...a, ...c, ...b, ...a, ...d, ...c);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}
/** A triangular sail in its own XY plane: the luff up the Y axis from 0 to `h`, the foot out to `w` along +x... drawn toward -x (aft). */
function jibGeo(h, w) {
  return geo(`gr-jib|${h}|${w}`, () => {
    const pos = [];
    for (const [off, flip] of [[0.0012, false], [-0.0012, true]]) {
      const a = [0, 0, off];
      const b = [0, mm(h), off];
      const c = [mm(-w), mm(h * 0.05), mm(off + 0.012)];
      const m = [mm(-w * 0.4), mm(h * 0.4), mm(off + 0.014)];
      const tris = [[a, m, b], [a, c, m], [m, c, b]];
      for (const [p, q, r] of tris) {
        if (flip) pos.push(...p, ...r, ...q);
        else pos.push(...p, ...q, ...r);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** The parts of the ship that never move against her: hull, deck, deckhouses, masts, yards, rigging. */
function clipperParts() {
  const p = [];
  const { L, B } = HULL;
  p.push(P(hullBand(0, 0.42), K.copper));
  p.push(P(hullBand(0.42, 0.86), K.black));
  p.push(P(hullBand(0.86, 1, 1), K.black));
  p.push(P(hullBand(0.86, 1, 1, true), K.teakDark));
  p.push(P(hullDeck(), K.deck));
  // the gilt line along the sheer, the white carving at the bow and the gilt at the stern
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const u = 0.02 + (i / 10) * 0.9;
      const hb = HULL.B * STATIONS.reduce((acc, [su, sb], j) => {
        if (j === 0) return sb;
        const [pu, pb] = STATIONS[j - 1];
        return u >= pu && u <= su ? pb + ((u - pu) / (su - pu)) * (sb - pb) : acc;
      }, 0.5);
      pts.push([mm(-L / 2 + u * L), mm(railY(u) * 0.9), mm(side * (breadth(u, 0.9, hb) + 0.0012))]);
    }
    p.push(P(bar(pts, 0.0018, { sides: 3, seg: 20 }), gold(), 0, 0, 0, FLAT));
    // the carved scroll at the bow
    p.push(P(bar([[0.3, 0.15, side * 0.016], [0.33, 0.155, side * 0.009], [0.355, 0.148, side * 0.004]].map((q) => q.map(mm)), 0.003, { sides: 3 }), K.white, 0, 0, 0, FLAT));
    // white boats on davits each side, aft
    p.push(P(G.sph(1, 7, 4), K.white, -0.12, 0.16, mm(side * (B + 0.016)), { s: [0.04, 0.012, 0.014] }));
    p.push(box(0.002, 0.03, 0.002, K.iron, -0.15, 0.155, mm(side * (B + 0.008)), FLAT), box(0.002, 0.03, 0.002, K.iron, -0.09, 0.155, mm(side * (B + 0.008)), FLAT));
  }
  // the stern: a gilt crest under the rail
  p.push(box(0.003, 0.016, 0.05, gold(), mm(-L / 2 - 0.001), 0.122, 0, FLAT));
  // deckhouses: white sides, teak tops; the hatch; the wheel aft
  for (const [x, len] of [[0.08, 0.07], [-0.14, 0.06]]) {
    p.push(blk(len, 0.02, 0.05, K.white, x, 0.118, 0), box(mm(len + 0.006), 0.004, 0.056, K.teak, x, 0.14, 0, FLAT));
    for (let i = 0; i < 3; i++) p.push(box(0.008, 0.008, 0.002, K.window, mm(x - len / 3 + (i * len) / 3), 0.13, 0.0255, FLAT));
  }
  p.push(blk(0.04, 0.01, 0.04, K.teakDark, -0.07, 0.118, 0));
  p.push(P(G.tor(0.01, 0.0015, 3, 10), K.teak, -0.33, 0.145, 0, { r: [0, RIGHT, 0], noCast: true }));
  p.push(box(0.004, 0.02, 0.004, K.teakDark, -0.33, 0.128, 0, FLAT));
  // bowsprit and jib boom
  p.push(beam([0.36, 0.16, 0], [0.58, 0.2, 0], 0.008, K.spar));
  p.push(line([0.58, 0.2, 0], [0.36, 0.11, 0], 0.0012, K.rope));
  // Nannie the witch, the figurehead, reaching out with the grey mare's tail in her hand
  p.push(P(G.sph(1, 6, 4), K.white, 0.376, 0.128, 0, { s: [0.014, 0.022, 0.009], r: [0, 0, -0.7] }));
  p.push(ball(0.006, K.white, 0.388, 0.148, 0));
  p.push(beam([0.384, 0.14, 0], [0.41, 0.158, 0], 0.003, K.white));
  p.push(P(bar([[0.41, 0.158, 0], [0.418, 0.152, 0.004], [0.424, 0.14, 0.002]], 0.0026, { sides: 3 }), '#9aa0ae', 0, 0, 0, FLAT));
  // the masts, their tops, the yards and the shrouds
  for (const m of MASTS) {
    p.push(cyl(0.0055, 0.0075, mm(m.top * 0.42 - 0.12), 6, K.mast, m.x, 0.12, 0));
    p.push(cyl(0.004, 0.005, mm(m.top * 0.34), 6, K.mast, m.x, mm(m.top * 0.42 - 0.004), 0));
    p.push(cyl(0.0018, 0.003, mm(m.top * 0.26), 5, K.mast, m.x, mm(m.top * 0.74), 0));
    p.push(ball(0.004, K.white, m.x, m.top, 0, FLAT));
    // the top (a platform) and the crosstrees
    p.push(box(0.026, 0.003, 0.05, K.spar, mm(m.x + 0.002), mm(m.top * 0.42 - 0.004), 0));
    p.push(box(0.004, 0.003, 0.03, K.spar, m.x, mm(m.top * 0.76), 0, FLAT));
    for (const [y, len] of m.yards) {
      p.push(P(G.cyl(0.0022, 0.0022, len, 4), K.spar, mm(m.x + 0.006), y, 0, { r: [RIGHT, 0, 0], noCast: true }));
    }
    // shrouds from the lower masthead to the rail, three each side; topmast shrouds to the top's edge
    const hy = mm(m.top * 0.42 - 0.01);
    for (const side of [-1, 1]) {
      for (const dx of [-0.032, -0.016, 0]) p.push(line([m.x, hy, 0], [mm(m.x + dx), 0.15, mm(side * (B - 0.002))], 0.0011, K.rope));
      for (const dx of [-0.008, 0.004]) p.push(line([m.x, mm(m.top * 0.72), 0], [mm(m.x + dx), hy, mm(side * 0.024)], 0.0009, K.rope));
      // a backstay from the topgallant to the rail aft
      p.push(line([m.x, mm(m.top * 0.92), 0], [mm(m.x - 0.07), 0.152, mm(side * (B - 0.004))], 0.0009, K.rope));
      // footropes under the course yard, for the sailor to stand on
    }
  }
  // the stays, fore and aft
  const [fore, main, mizzen] = MASTS;
  p.push(line([fore.x, mm(fore.top * 0.42), 0], [0.4, 0.17, 0], 0.0012, K.rope));
  p.push(line([fore.x, mm(fore.top * 0.76), 0], [0.5, 0.19, 0], 0.0011, K.rope));
  p.push(line([fore.x, mm(fore.top * 0.97), 0], [0.575, 0.2, 0], 0.001, K.rope));
  p.push(line([main.x, mm(main.top * 0.42), 0], [mm(fore.x - 0.005), 0.14, 0], 0.0011, K.rope));
  p.push(line([main.x, main.top, 0], [fore.x, mm(fore.top * 0.76), 0], 0.0009, K.rope));
  p.push(line([mizzen.x, mizzen.top, 0], [main.x, mm(main.top * 0.72), 0], 0.0009, K.rope));
  // the red ensign at the stern, a long pennant at the main truck
  p.push(beam([-0.36, 0.13, 0], [-0.4, 0.2, 0], 0.003, K.mast));
  p.push(box(0.05, 0.03, 0.002, K.red, -0.42, 0.205, 0, { r: [0, 0, -0.15] }), box(0.02, 0.013, 0.003, K.navy, -0.405, 0.212, 0, { r: [0, 0, -0.15], noCast: true }));
  p.push(P(tris('gr-pennant', [[0, 0, 0], [-0.1, -0.012, 0.004], [0, -0.01, 0]]), K.red, main.x, main.top, 0, FLAT));
  // the spanker's gaff and boom on the mizzen
  p.push(beam([mizzen.x - 0.004, 0.25, 0], [mm(mizzen.x - 0.13), 0.28, 0], 0.003, K.spar));
  p.push(beam([mizzen.x - 0.004, 0.17, 0], [mm(mizzen.x - 0.15), 0.165, 0], 0.003, K.spar));
  return p;
}

/**
 * The sails, as meshes of their own: each square sail hangs from its yard and is drawn by its
 * scale.y (0.07 furled, 1 set); the jibs on the fore stays and the spanker by scale.x. Returns
 * [{ mesh, set(k) }] in the order they drop: courses first, upward, then the jibs and the spanker.
 */
function clipperSails(into) {
  const out = [];
  const canvas = K.canvas;
  MASTS.forEach((m, mi) => {
    m.yards.forEach(([y, len], i) => {
      const next = m.yards[i - 1];
      const h = i === 0 ? mm(y - 0.165) : mm(y - next[0] - 0.006);
      const wb = i === 0 ? mm(len * 0.92) : mm(next[1] * 0.96);
      const s = live(P(sailGeo(mm(len * 0.96), wb, h), i % 2 ? K.canvasShade : canvas, mm(m.x + 0.009), mm(y - 0.003), 0, FLAT));
      s.castShadow = true;
      into.add(s);
      out.push({ mesh: s, set: (k) => { s.scale.y = 0.1 + 0.9 * k; }, order: i * 3 + mi, kind: 'square' });
    });
  });
  // three jibs on the stays from the foremast to the bowsprit
  const fore = MASTS[0];
  const stays = [[[0.4, 0.17], [fore.x, fore.top * 0.42]], [[0.5, 0.19], [fore.x, fore.top * 0.76]], [[0.575, 0.2], [fore.x, fore.top * 0.97]]];
  stays.forEach(([[x0, y0], [x1, y1]], i) => {
    const len = mm(Math.hypot(x1 - x0, y1 - y0) * 0.78);
    const s = live(P(jibGeo(len, mm(len * 0.42)), canvas, mm(x0 - 0.01), mm(y0 + 0.006), 0, FLAT));
    s.castShadow = true;
    s.rotation.z = Math.atan2(x1 - x0, y1 - y0) * -1 + 0;
    s.rotation.z = -Math.atan2(x1 - x0, y1 - y0);
    into.add(s);
    out.push({ mesh: s, set: (k) => { s.scale.x = 0.06 + 0.94 * k; }, order: 20 + i, kind: 'jib' });
  });
  // the spanker: a four-sided sail between the gaff and the boom, aft of the mizzen
  const mz = MASTS[2];
  const sp = live(P(geo('gr-spanker', () => {
    const pts = [[0, 0.172], [-0.145, 0.168], [-0.125, 0.278], [0, 0.248]];
    const pos = [];
    for (const [off, flip] of [[0.0012, false], [-0.0012, true]]) {
      const v = pts.map(([x, y]) => [x, y, off]);
      const tris = [[v[0], v[1], v[2]], [v[0], v[2], v[3]]];
      for (const [a, b, c] of tris) pos.push(...(flip ? [...a, ...c, ...b] : [...a, ...b, ...c]));
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    gg.computeVertexNormals();
    return gg;
  }), canvas, mm(mz.x - 0.006), 0, 0.004, FLAT));
  sp.castShadow = true;
  into.add(sp);
  out.push({ mesh: sp, set: (k) => { sp.scale.x = 0.06 + 0.94 * k; }, order: 30, kind: 'spanker' });
  out.sort((a, b) => a.order - b.order);
  return out;
}

/** The glass "sea" she stands in, about her waterline: a slab with her shape cut from it. */
function glassSea(w, d, y, margin) {
  return geo(`gr-glassSea|${w}|${d}|${y}|${margin}`, () => {
    const s = new THREE.Shape();
    const hw = w / 2;
    const hd = d / 2;
    const r = 0.06;
    s.moveTo(-hw + r, -hd);
    s.lineTo(hw - r, -hd);
    s.quadraticCurveTo(hw, -hd, hw, -hd + r);
    s.lineTo(hw, hd - r);
    s.quadraticCurveTo(hw, hd, hw - r, hd);
    s.lineTo(-hw + r, hd);
    s.quadraticCurveTo(-hw, hd, -hw, hd - r);
    s.lineTo(-hw, -hd + r);
    s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    // the hole: the hull's outline at the glass, with a margin
    const hole = new THREE.Path();
    const f = 0.3;
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      const hb = HULL.B * STATIONS.reduce((acc, [su, sb], j) => {
        if (j === 0) return sb;
        const [pu, pb] = STATIONS[j - 1];
        return u >= pu && u <= su ? pb + ((u - pu) / (su - pu)) * (sb - pb) : acc;
      }, 0.5);
      pts.push([-HULL.L / 2 + u * HULL.L, breadth(u, f, hb) + margin]);
    }
    hole.moveTo(pts[0][0] - margin, -pts[0][1]);
    for (const [x, z] of pts) hole.lineTo(x, -z);
    hole.lineTo(pts[16][0] + margin * 2, 0);
    for (const [x, z] of [...pts].reverse()) hole.lineTo(x, z);
    hole.lineTo(pts[0][0] - margin, pts[0][1]);
    hole.closePath();
    s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: y, bevelEnabled: false, curveSegments: 4 });
    g.rotateX(-RIGHT);
    return g;
  });
}

/** The whole ship standing on y = 0 at her keel, sails furled: for the dock when no scene sails her. */
function clipperStatic(g) {
  for (const m of clipperParts()) g.add(m);
  const sails = group();
  const list = clipperSails(sails);
  for (const s of list) {
    s.set(0);
    s.mesh.userData.live = false;
  }
  g.add(sails);
}

/**
 * The Cutty Sark in her dry dock, as she stands on face T: lifted up on her cradle in a sea of
 * glass that ripples down to the ground round her, the black hull with its gilt line and the
 * yellow metal of her bottom showing above the glass, three masts with every yard crossed, sails
 * furled, Nannie the witch at the bow with the mare's tail in her fist. With `ship` false only
 * the dock is built (the face's scene brings the ship, to sail her).
 */
export function grCuttySark({ ship = true } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const GW = 0.86;
  const GD = 0.3;
  const GY = 0.034;
  // the glass sea: a skirt of glass sloping down to the paving, the sheet with her shape cut out
  add(P(glassSea(GW, GD, GY, 0.009), K.glass, 0, 0, 0));
  add(P(frustum(mm(GW + 0.05), mm(GD + 0.05), GW, GD, 0.012), K.glassDark, 0, 0, 0));
  // the mullions of the glass, in a fan from her hull outward
  for (let i = 0; i < 9; i++) {
    const x = mm(-GW / 2 + 0.06 + (i / 8) * (GW - 0.12));
    for (const side of [-1, 1]) add(box(0.003, 0.002, mm(GD / 2 - 0.07), K.steelDark, x, mm(GY + 0.001), mm(side * (GD / 4 + 0.035)), FLAT));
  }
  add(box(mm(GW - 0.04), 0.002, 0.003, K.steelDark, 0, mm(GY + 0.001), mm(GD / 2 - 0.03), FLAT));
  add(box(mm(GW - 0.04), 0.002, 0.003, K.steelDark, 0, mm(GY + 0.001), mm(-GD / 2 + 0.03), FLAT));
  // the entrance pavilion at the stern end, and a gangway up to her deck
  add(blk(0.05, 0.05, 0.08, K.glassDark, mm(-GW / 2 - 0.02), 0, 0.06));
  add(box(0.056, 0.006, 0.086, K.steel, mm(-GW / 2 - 0.02), 0.053, 0.06));
  add(beam([-GW / 2 + 0.01, 0.05, 0.06], [-0.3, 0.13, 0.06], 0.012, K.steelDark));
  // the gilt-lettered ... no: a ship's bell on a post by the entrance, and a capstan
  add(cyl(0.003, 0.003, 0.05, 4, K.iron, mm(-GW / 2 + 0.02), 0, -0.07), P(lathe([[0, 0], [0.01, 0], [0.008, 0.006], [0.006, 0.016], [0, 0.018]], 8), gold(), mm(-GW / 2 + 0.02), 0.034, -0.07));
  add(P(lathe([[0, 0], [0.018, 0], [0.012, 0.006], [0.012, 0.026], [0.018, 0.03], [0, 0.03]], 8), K.teakDark, mm(GW / 2 + 0.03), 0, 0.1));
  // a ring of bollards and chain round her
  for (let i = 0; i < 6; i++) {
    const x = mm(-0.3 + i * 0.12);
    add(cyl(0.006, 0.007, 0.026, 6, K.black, x, 0, mm(GD / 2 + 0.03)));
    if (i < 5) add(P(bar([[x, 0.02, GD / 2 + 0.03], [x + 0.06, 0.008, GD / 2 + 0.03], [x + 0.12, 0.02, GD / 2 + 0.03]].map((q) => q.map(mm)), 0.0016, { sides: 3 }), K.black, 0, 0, 0, FLAT));
  }
  if (ship) {
    const s = group(0, 0.008, 0);
    clipperStatic(s);
    add(s);
  }
  return g;
}

// ---------------------------------------------------------------- the Cutty Sark's scene

/** Where face T's scene puts the ship, from the scene's origin (the centre of T1). */
const CUTTY = { x: -0.5, z: 0.3, y: 0.008, every: 26 };
const TOURIST = { door: [-0.51, 0.06], spot: 0.235 };

/**
 * For face T, at the centre of its west half: the Cutty Sark sets sail in her dock. Her sails drop
 * one by one, courses first and up to the royals, then the jibs and the spanker; she lifts a
 * little on her cradle as if the glass were water and rolls gently; the gulls on her yards take
 * off and wheel round the masts; a sailor out on the main yardarm waves his cap, lets go of it,
 * and it tumbles down onto the head of a tourist who has come out of the museum to look up. The
 * tourist hops, looks up, waves, and goes back in wearing it. The sails are taken in from the
 * top down and she settles. Every 26 seconds.
 */
export function grCuttyScene({ every = CUTTY.every } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const ship = live(group(CUTTY.x, CUTTY.y, CUTTY.z));
  ship.rotation.order = 'YXZ';
  ship.add(fuse('grClipper', clipperParts));
  const sails = clipperSails(ship);
  add(ship);
  const main = MASTS[1];
  // the sailor on the main yardarm, aft of the yard, and his waving arm
  const SAILOR = [main.x - 0.02, 0.198, 0.132];
  const sailor = ghost(fuse('grSailor', () => [
    P(G.cyl(0.009, 0.013, 0.042, 6), K.navy, 0, 0.021, 0),
    ball(0.0125, SKIN[1], 0, 0.054, 0),
    box(0.03, 0.004, 0.004, K.navy, 0, 0.036, 0.008),
  ]));
  sailor.position.set(...SAILOR);
  ship.add(sailor);
  const arm = ghost(live(group(SAILOR[0], SAILOR[1] + 0.036, SAILOR[2] + 0.008)));
  arm.add(box(0.005, 0.028, 0.005, K.navy, 0, 0.014, 0), ball(0.004, SKIN[1], 0, 0.03, 0, FLAT));
  ship.add(arm);
  // his cap: on his head, then falling, then on the tourist's head
  const cap = ghost(live(group()));
  cap.add(P(G.cyl(0.011, 0.012, 0.006, 8), K.white, 0, 0.003, 0), P(G.cyl(0.0125, 0.0125, 0.002, 8), K.navy, 0, 0.001, 0, FLAT), box(0.012, 0.002, 0.01, K.black, 0, 0.001, 0.01, FLAT));
  add(cap);
  // the tourist: a red coat, a camera round the neck
  const tourist = ghost(fuse('grTourist', () => [
    ...personParts('#ff5a5f', { head: SKIN[0] }),
    box(0.02, 0.014, 0.012, K.black, 0, 0.085, 0.03),
    ball(0.005, K.glassDark, 0, 0.085, 0.037, FLAT),
  ]));
  tourist.rotation.order = 'YXZ';
  add(tourist);
  // the gulls: three sit on the main royal yard at rest; when the sails drop they fly round
  const ROYAL = main.yards[4][0];
  const perch = perched('grCuttyGulls', [[-0.04, 0, 0], [0, 0, 0.03], [0.05, 0, -0.02]], K.white, '#f4f1ee');
  perch.position.set(main.x + 0.006, ROYAL + 0.002, 0);
  perch.scale.setScalar(0.7);
  ship.add(perch);
  const flock = flight({ key: 'grGulls', n: 4, spread: 0.06, body: K.white, wing: '#c9d0de', size: 0.8 });
  add(flock);
  span(g, [[-0.98, 0, -0.1], [0.1, 0.9, 0.62]]);

  const v = new THREE.Vector3();
  const T0 = 0.3;
  const N = sails.length;
  const DROP = (i) => 0.6 + i * 0.2; // when sail i is let fall
  const FURL = (i) => 15.5 + (N - 1 - i) * 0.16; // when it is taken in again
  const CAP_GO = 7.4;
  const CAP_LAND = 8.3;
  const door = [CUTTY.x + TOURIST.door[0], CUTTY.z + TOURIST.door[1]];
  const spot = [CUTTY.x + main.x - 0.03, CUTTY.z + TOURIST.spot];
  const corner = [door[0], spot[1]];
  const outPath = [door, corner, spot];
  const backPath = [spot, corner, door];
  const len = pathLength(outPath);

  const play = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, T0, every);
    const on = c >= 0;
    const t = env.t;
    // ---- the sails: each drops with a little bounce, then fills and breathes; taken in later
    sails.forEach((sail, i) => {
      let k = 0;
      if (on) {
        const a = (c - DROP(i)) / 0.45;
        const b = (c - FURL(i)) / 0.5;
        k = a <= 0 ? 0 : a < 1 ? easeOut(a) * (1 + 0.12 * Math.sin(a * Math.PI)) : 1;
        if (b > 0) k = Math.max(0, 1 - smooth(b));
        else if (a >= 1) k = 1 + 0.03 * Math.sin(t * 2.2 + i);
      }
      sail.set(Math.min(1.04, k));
    });
    // ---- the ship: she lifts once the sails are set, rolls gently, settles when they are in
    const afloat = on ? smooth((c - 4.6) / 1.2) * (1 - smooth((c - 18.6) / 1.6)) : 0;
    ship.position.y = CUTTY.y + afloat * (0.022 + 0.004 * Math.sin(t * 1.3));
    ship.rotation.set(afloat * 0.012 * Math.sin(t * 1.1), 0, afloat * 0.006 * Math.sin(t * 0.8 + 1));
    // ---- the sailor waves his cap, and lets go
    const wave = on ? hump(c, 5.6, CAP_GO + 0.4) : 0;
    arm.rotation.set(0, 0, wave > 0 ? 0.5 * Math.sin(t * 9) * Math.min(1, wave * 3) - 0.2 : 2.6);
    ship.updateMatrix();
    cap.scale.setScalar(1);
    cap.visible = true;
    if (!on || c < CAP_GO) {
      // on his head, or in his raised hand while he waves
      if (wave > 0.2) v.set(SAILOR[0] - Math.sin(arm.rotation.z) * 0.032, SAILOR[1] + 0.036 + Math.cos(arm.rotation.z) * 0.032, SAILOR[2] + 0.008);
      else v.set(SAILOR[0], SAILOR[1] + 0.066, SAILOR[2]);
      v.applyMatrix4(ship.matrix);
      cap.position.copy(v);
      cap.rotation.set(0, 0, wave > 0.2 ? arm.rotation.z : 0);
    } else if (c < CAP_LAND) {
      const k = (c - CAP_GO) / (CAP_LAND - CAP_GO);
      v.set(SAILOR[0], SAILOR[1] + 0.07, SAILOR[2] + 0.01).applyMatrix4(ship.matrix);
      cap.position.set(lerp(v.x, spot[0], k), lerp(v.y, 0.162, k * k) + Math.sin(k * Math.PI) * 0.03, lerp(v.z, spot[1], easeOut(Math.min(1, k * 1.4))));
      cap.rotation.set(Math.sin(k * 9) * 0.8, k * 6, Math.cos(k * 7) * 0.6);
    }
    // ---- the tourist comes out of the museum, looks up, is capped, and goes back in
    const showT = on && c > 1 && c < 21.6;
    tourist.visible = showT;
    if (!showT) {
      if (on && c >= CAP_GO) cap.visible = false;
      return;
    }
    tourist.scale.setScalar(1);
    tourist.rotation.set(0, 0, 0);
    if (c < 3.4) {
      runAlong(tourist, outPath, ((c - 1) / 2.4) * len, 0.015, 0.05);
      if (c < 1.3) tourist.scale.setScalar(Math.max(0.01, (c - 1) / 0.3));
    } else if (c < 19) {
      tourist.position.set(spot[0], 0, spot[1]);
      // head back to look up at the masts; a hop when the cap lands; then a wave up at the sailor
      const hop = c > CAP_LAND && c < CAP_LAND + 0.8 ? Math.abs(Math.sin((c - CAP_LAND) * 8)) * 0.03 : 0;
      tourist.position.y = hop;
      tourist.rotation.set(c < 15 ? -0.18 : -0.05, Math.PI + Math.sin(c * 0.6) * 0.25, c > 9.5 && c < 12 ? Math.sin(t * 10) * 0.12 : 0);
    } else {
      runAlong(tourist, backPath, ((c - 19) / 2.4) * len, 0.015, 0.05);
      if (c > 21.3) tourist.scale.setScalar(Math.max(0.01, (21.6 - c) / 0.3));
    }
    if (c >= CAP_LAND) {
      const k = tourist.scale.x;
      // the cap sits on the head, tipped with it
      v.set(0, 0.153 * k, 0).applyEuler(tourist.rotation);
      cap.position.set(tourist.position.x + v.x, tourist.position.y + v.y, tourist.position.z + v.z);
      cap.rotation.copy(tourist.rotation);
      cap.scale.setScalar(1.3 * k);
    }
  };
  g.userData.tick = (env) => {
    play(env);
    // the gulls leave the royal yard when the sails drop, wheel round the masts, and come back
    const c = cycle(sinceOf(env), T0, every);
    const away = c >= 0 ? smooth((c - 2.4) / 0.6) * (1 - smooth((c - 20) / 1.5)) : 0;
    perch.visible = away < 0.05;
    flock.visible = away >= 0.05;
    if (flock.visible) {
      const a = env.t * 0.9;
      const r = 0.17 * away;
      const px = CUTTY.x + main.x;
      flock.position.set(px + Math.sin(a) * r, lerp(ROYAL + CUTTY.y, 0.76 + Math.sin(a * 2) * 0.04, away), CUTTY.z + Math.cos(a) * r * 0.8);
      flock.rotation.set(0, a + RIGHT, -0.3 * away);
      flock.userData.flap(env.t);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the foot tunnel, the pier

/**
 * The round entrance of the foot tunnel under the Thames: a drum of red brick with stone dressings,
 * its door to +z, under a dome of glass ribbed in green copper with a little lantern. By `seed`
 * somebody comes out of it: a cyclist wheeling his bike (no riding in the tunnel), or a woman with
 * a dachshund who has stopped to sniff the door.
 */
export function grTunnelDome({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const s = Math.abs(seed | 0) % 2;
  const R = 0.074;
  const H = 0.11;
  const brick = s ? '#c0623f' : K.brick;
  const rib = s ? '#4fa98a' : '#5fb596';
  add(cyl(0.086, 0.09, 0.014, 16, K.stoneShade, 0, 0, 0));
  add(cyl(R, R, H, 16, brick, 0, 0.014, 0));
  // stone pilasters round the drum, a band at the springing of the windows, a cornice
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    add(box(0.012, H, 0.006, K.stone, mm(Math.sin(a) * (R + 0.002)), mm(0.014 + H / 2), mm(Math.cos(a) * (R + 0.002)), { r: [0, a, 0] }));
  }
  add(cyl(R + 0.004, R + 0.004, 0.008, 16, K.stone, 0, 0.07, 0));
  add(cyl(R + 0.01, R + 0.008, 0.012, 16, K.stone, 0, mm(0.014 + H - 0.004), 0));
  // windows between the pilasters, and the door with its stone arch to +z
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const door = i === 0;
    const w = door ? 0.036 : 0.016;
    const h = door ? 0.07 : 0.03;
    const y = door ? 0.014 : 0.082;
    add(box(w, h, 0.004, K.night, mm(Math.sin(a) * (R + 0.001)), mm(y + h / 2), mm(Math.cos(a) * (R + 0.001)), { r: [0, a, 0], noCast: true }));
    add(P(G.tor(w / 2 + 0.002, 0.003, 3, 8, Math.PI), K.stone, mm(Math.sin(a) * (R + 0.003)), mm(y + h), mm(Math.cos(a) * (R + 0.003)), { r: [0, a, 0], noCast: true }));
    add(P(G.cyl(w / 2, w / 2, 0.004, 8, Math.PI), K.night, mm(Math.sin(a) * (R + 0.001)), mm(y + h), mm(Math.cos(a) * (R + 0.001)), { r: [RIGHT, a, RIGHT], noCast: true }));
  }
  add(blk(0.05, 0.008, 0.024, K.stoneShade, 0, 0, mm(R + 0.014)));
  // the glass dome with its copper ribs, and the lantern
  const y0 = mm(0.014 + H + 0.008);
  const prof = [];
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * RIGHT;
    prof.push([0.078 * Math.cos(a), 0.06 * Math.sin(a)]);
  }
  add(P(lathe(prof, 12), K.glass, 0, y0, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const pts = [];
    for (let j = 0; j <= 4; j++) {
      const b = (j / 4) * RIGHT * 0.9;
      pts.push([mm(Math.sin(a) * 0.079 * Math.cos(b)), mm(y0 + 0.061 * Math.sin(b)), mm(Math.cos(a) * 0.079 * Math.cos(b))]);
    }
    add(P(bar(pts, 0.0024, { sides: 3, seg: 4 }), rib, 0, 0, 0, FLAT));
  }
  add(P(G.tor(0.06, 0.0025, 3, 12), rib, 0, mm(y0 + 0.034), 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.016, 0.018, 0.022, 8, rib, 0, mm(y0 + 0.056), 0));
  add(P(G.cone(0.022, 0.024, 8), rib, 0, mm(y0 + 0.09), 0));
  add(ball(0.006, gold(), 0, mm(y0 + 0.106), 0, FLAT));
  if (s === 0) {
    // the cyclist, wheeling his bike out of the door
    const cx = 0.03;
    const cz = mm(R + 0.07);
    add(...personParts('#ffcb47', { head: SKIN[1], hat: null, x: cx, z: cz }));
    add(P(G.dome(0.034, 7, 3), '#2f6fd0', cx, 0.14, cz));
    for (const dx of [-0.045, 0.045]) add(P(G.tor(0.022, 0.003, 3, 12), K.black, mm(cx - 0.05 + dx), 0.024, mm(cz + 0.004), { noCast: true }));
    add(beam([cx - 0.095, 0.024, cz + 0.004], [cx - 0.05, 0.05, cz + 0.004], 0.004, K.red), beam([cx - 0.05, 0.05, cz + 0.004], [cx - 0.005, 0.024, cz + 0.004], 0.004, K.red));
    add(beam([cx - 0.05, 0.05, cz + 0.004], [cx - 0.02, 0.06, cz + 0.004], 0.004, K.red), box(0.004, 0.004, 0.03, K.black, mm(cx - 0.012), 0.062, mm(cz + 0.004), FLAT));
  } else {
    // a woman with a long little dog, nose to the door
    const wx = -0.05;
    const wz = mm(R + 0.06);
    add(...personParts('#7a5cc9', { head: SKIN[2], hat: '#ff8fb0', x: wx, z: wz }));
    add(P(G.sph(1, 6, 4), '#9a5a2c', 0.02, 0.022, mm(R + 0.035), { s: [0.032, 0.012, 0.011], r: [0, 0.5, 0] }));
    add(ball(0.01, '#9a5a2c', 0.044, 0.026, mm(R + 0.022)));
    add(P(bar([[wx + 0.02, 0.08, wz], [-0.01, 0.04, R + 0.05], [0.006, 0.026, R + 0.04]].map((q) => q.map(mm)), 0.0012, { sides: 3 }), '#ff4f6a', 0, 0, 0, FLAT));
  }
  return g;
}

/**
 * Greenwich Pier, afloat: a long steel pontoon along X with white rails, a waiting shelter with a
 * blue canopy, two piles it rides up and down on, and the gangway up to the bank to +z (which
 * stands 0.076 above the water). A man waits with a suitcase; a gull has the top of a pile.
 */
export function grPier({ length = 0.42 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = length;
  const D = 0.1;
  add(blk(L, 0.026, D, '#5b6478', 0, -0.012, 0));
  add(box(mm(L - 0.01), 0.004, mm(D - 0.01), '#d8d2c4', 0, 0.016, 0, FLAT));
  // rails along the river side and the ends
  add(...railing(L - 0.01, 0.026, K.white, 0.016, mm(-D / 2 + 0.004)));
  for (const e of [-1, 1]) {
    const r = group(mm(e * (L / 2 - 0.004)), 0, 0, ...railing(D - 0.01, 0.026, K.white, 0.016, 0));
    r.rotation.y = RIGHT;
    add(r);
  }
  // the shelter: posts, glass, a curved blue canopy
  const sx = mm(-L * 0.2);
  for (const [px, pz] of [[-0.05, -0.03], [0.05, -0.03], [-0.05, 0.03], [0.05, 0.03]]) add(box(0.004, 0.06, 0.004, K.steelDark, mm(sx + px), 0.046, pz, FLAT));
  add(box(0.1, 0.04, 0.003, K.glass, sx, 0.04, -0.03, FLAT));
  add(P(G.cyl(0.06, 0.06, 0.12, 8, Math.PI), '#2f6fd0', sx, 0.06, 0, { r: [0, 0, RIGHT], s: [1, 1, 0.6] }));
  add(blk(0.07, 0.012, 0.016, K.teak, sx, 0.016, -0.015));
  // the piles
  for (const px of [mm(-L / 2 + 0.03), mm(L / 2 - 0.03)]) {
    add(cyl(0.011, 0.011, 0.16, 8, '#2f3a4a', px, -0.06, mm(-D / 2 - 0.012)));
    add(P(G.tor(0.014, 0.003, 3, 10), K.white, px, 0.02, mm(-D / 2 - 0.012), { r: [RIGHT, 0, 0], noCast: true }));
  }
  add(...gullParts(mm(L / 2 - 0.03), 0.1, mm(-D / 2 - 0.012), 1.2));
  // the gangway: a ramp with rails from the pontoon up to the bank
  const gx = mm(L * 0.25);
  const a = [gx, 0.018, D / 2 - 0.01];
  const b = [gx, 0.076, D / 2 + 0.17];
  const ramp = beam(a, b, 0.001, '#9aa3b4');
  ramp.scale.set(36, 1, 4);
  add(ramp);
  for (const e of [-1, 1]) {
    add(line([gx + e * 0.018, a[1] + 0.03, a[2]], [gx + e * 0.018, b[1] + 0.03, b[2]], 0.002, K.white));
    for (let i = 0; i <= 3; i++) {
      const k = i / 3;
      add(box(0.002, 0.03, 0.002, K.white, mm(gx + e * 0.018), mm(lerp(a[1], b[1], k) + 0.015), mm(lerp(a[2], b[2], k)), FLAT));
    }
  }
  // the man waiting with his suitcase, and a lifebuoy on the rail
  add(...personParts('#3a6b5a', { head: SKIN[0], hat: '#8a6a4a', x: 0.08, y: 0.016, z: 0.01 }));
  add(blk(0.03, 0.024, 0.012, '#c9472f', 0.112, 0.016, 0.012), box(0.012, 0.004, 0.004, K.black, 0.112, 0.043, 0.012, FLAT));
  add(P(G.tor(0.013, 0.004, 4, 10), '#ff8a2a', mm(L * 0.35), 0.03, mm(-D / 2 + 0.002), FLAT));
  return g;
}
grPier.level = 'water';

// ---------------------------------------------------------------- Canary Wharf

/** A lit window: warm, a little aglow. */
const litPane = () => mat('#ffe9a8', { emissive: '#ffc24a', emissiveIntensity: 0.35 });

/**
 * The glass shaft of a tower, `w` by `d` from y0 up `h`: the glass, corner piers, fins up each
 * face, a frame round it every `band`, and a scatter of lit windows by seed. Returns the parts.
 */
function glassShaft(w, d, h, { glass, frame, y0 = 0, fins = 4, band = 0.12, lit = 6, seed = 1, skip = -1 }) {
  const p = [];
  const Q = rng(seed);
  p.push(blk(w - 0.008, h, d - 0.008, glass, 0, y0, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(blk(0.012, h, 0.012, frame, mm(sx * (w / 2 - 0.005)), y0, mm(sz * (d / 2 - 0.005))));
  for (let k = 0; k < 4; k++) {
    const along = k % 2 ? d : w;
    const half = (k % 2 ? w : d) / 2;
    const a = k * RIGHT;
    const out = (x, y, wd, ht, c, o = FLAT) => {
      const m = box(wd, ht, 0.004, c, 0, y, 0, o);
      m.position.set(Math.cos(a) * x + Math.sin(a) * (half - 0.002), y, -Math.sin(a) * x + Math.cos(a) * (half - 0.002));
      m.rotation.y = a;
      return m;
    };
    for (let i = 1; i < fins; i++) {
      const x = mm(-along / 2 + (i / fins) * along);
      if (k === 0 && skip >= 0 && Math.abs(x) < 0.03) continue;
      p.push(out(x, mm(y0 + h / 2), 0.004, h, frame));
    }
    for (let y = band; y < h - 0.02; y += band) p.push(out(0, mm(y0 + y), along, 0.005, frame));
    for (let i = 0; i < lit; i++) {
      const x = mm((Q() - 0.5) * (along - 0.04));
      const y = mm(y0 + 0.05 + Q() * (h - 0.1));
      p.push(out(x, y, 0.02, 0.014, litPane()));
    }
  }
  return p;
}

/** A peregrine falcon perched, as parts, facing `turn`. */
function falconParts(x, y, z, turn) {
  return [
    P(G.sph(1, 6, 4), '#5a6478', x, mm(y + 0.012), z, { s: [0.01, 0.014, 0.01], r: [0, turn, 0] }),
    P(G.sph(1, 6, 4), '#f1ead8', mm(x + Math.sin(turn) * 0.004), mm(y + 0.01), mm(z + Math.cos(turn) * 0.004), { s: [0.006, 0.01, 0.005], r: [0, turn, 0], noCast: true }),
    ball(0.007, '#3d4456', x, mm(y + 0.028), z),
    box(0.004, 0.003, 0.004, '#ffcb47', mm(x + Math.sin(turn) * 0.007), mm(y + 0.027), mm(z + Math.cos(turn) * 0.007), FLAT),
  ];
}

/**
 * A tower of Canary Wharf, by `kind`:
 * 0 the square one with the pyramid top (its light winks; a peregrine on the pyramid, a window
 *   cleaner's cradle halfway down), 1 a dark-glass bank with a crown on its flat top, 2 a blue
 *   bank stepping back in three tiers to a mast, 3 a slender tower in a white diagrid with a
 *   sloped top, 4 a squat green-glass one with a raked roof and a garden on it, 5 a round tower
 *   of flats, balconies all the way up, washing on one and a tomato plant on another.
 * Kinds 1 and 2 have a glass lift shaft up their front (+z), for the lifts of face B's scene.
 * `seed` varies the lit windows and the details.
 */
export function grTower({ kind = 0, seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const k = Math.abs(kind | 0) % 6;
  const Q = rng(seed * 7 + k);
  // a plinth of granite and glass doors for every one
  const foot = (w, d) => {
    add(blk(w + 0.03, 0.012, d + 0.03, '#d8d2c8', 0, 0, 0));
    add(blk(w * 0.5, 0.05, 0.01, '#3d4a5f', 0, 0.012, mm(d / 2 + 0.002)));
    add(blk(w * 0.6, 0.006, 0.03, '#c9d3df', 0, 0.062, mm(d / 2 + 0.012)));
  };
  if (k === 0) {
    const w = 0.26;
    const H = 1.1;
    foot(w, w);
    add(...glassShaft(w, w, H, { glass: '#9fb4cc', frame: '#e3e7ee', fins: 6, band: 0.1, lit: 7, seed }));
    // the chamfered corners at the top, and the pyramid with its winking light
    add(P(frustum(w, w, mm(w * 0.82), mm(w * 0.82), 0.05), '#dfe4ec', 0, H, 0));
    const pyr = P(G.cone(mm(w * 0.58), 0.2, 4), '#c9d0dc', 0, mm(H + 0.05 + 0.1), 0);
    pyr.rotation.y = Math.PI / 4;
    add(pyr);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      add(beam([Math.sin(a) * 0.105, H + 0.05, Math.cos(a) * 0.105].map(mm), [0, mm(H + 0.24), 0], 0.004, '#eef1f6'));
    }
    const lamp = live(ball(0.012, glow('#ff6a5a', '#ff2a1a', 1.1), 0, mm(H + 0.255), 0, FLAT, 8, 6));
    add(lamp);
    add(...falconParts(0.04, mm(H + 0.12), 0.06, 0.4));
    // the window cleaner's cradle on the front, on its two cables
    const cy = mm(H * 0.55 + Q() * 0.1);
    add(box(0.07, 0.016, 0.022, '#e9e4da', 0.03, cy, mm(w / 2 + 0.014)));
    add(...personParts('#ff8a2a', { head: SKIN[1], hat: '#ffcb47', x: 0.04, y: cy, z: mm(w / 2 + 0.016) }).map((m) => { m.scale.setScalar(0.45); m.position.y = mm(cy + (m.position.y - cy) * 0.45 + 0.006); return m; }));
    for (const dx of [-0.002, 0.062]) add(box(0.0016, mm(H + 0.04 - cy), 0.0016, K.iron, dx, mm((H + 0.04 + cy) / 2), mm(w / 2 + 0.014), FLAT));
    add(box(0.09, 0.012, 0.03, '#e9e4da', 0.03, mm(H + 0.044), mm(w / 2 + 0.006)));
    g.userData.tick = (env) => {
      lamp.visible = Math.sin(env.t * 3) > -0.2;
    };
  } else if (k === 1 || k === 2) {
    const blue = k === 2;
    const w = blue ? 0.22 : 0.24;
    const d = blue ? 0.22 : 0.2;
    const H = blue ? 0.78 : 0.9;
    const glass = blue ? '#7fa3c8' : '#5f7390';
    const frame = blue ? '#cfd7e2' : '#e7e9ee';
    foot(w, d);
    add(...glassShaft(w, d, H, { glass, frame, fins: 5, band: blue ? 0.08 : 0.1, lit: 6, seed, skip: 0 }));
    // the lift shaft up the front: a glass slot between two steel ribs
    add(blk(0.05, mm(H - 0.02), 0.012, '#bfe6f2', 0, 0.012, mm(d / 2 + 0.006)));
    for (const e of [-1, 1]) add(blk(0.006, mm(H - 0.02), 0.016, frame, mm(e * 0.027), 0.012, mm(d / 2 + 0.008)));
    if (blue) {
      // three tiers back to a mast
      add(...glassShaft(mm(w * 0.8), mm(d * 0.8), 0.1, { glass, frame, y0: H, fins: 3, band: 0.05, lit: 2, seed: seed + 3 }));
      add(...glassShaft(mm(w * 0.58), mm(d * 0.58), 0.08, { glass, frame, y0: mm(H + 0.1), fins: 2, band: 0.04, lit: 1, seed: seed + 5 }));
      add(blk(mm(w * 0.62), 0.008, mm(d * 0.62), frame, 0, mm(H + 0.18), 0));
      add(cyl(0.003, 0.005, 0.12, 5, '#eef1f6', 0, mm(H + 0.188), 0), live(ball(0.007, glow('#ff6a5a', '#ff2a1a', 1), 0, mm(H + 0.31), 0, FLAT)));
    } else {
      // a crown on the flat roof: a band of panels and the plant behind it
      add(blk(mm(w + 0.006), 0.05, mm(d + 0.006), '#e7e9ee', 0, H, 0));
      add(blk(mm(w - 0.02), 0.052, mm(d - 0.02), '#3d4a5f', 0, mm(H + 0.004), 0));
      add(blk(0.06, 0.03, 0.05, '#c9d0dc', -0.04, mm(H + 0.05), 0.0), blk(0.03, 0.02, 0.03, '#c9d0dc', 0.05, mm(H + 0.05), -0.03));
      for (let i = -5; i <= 5; i++) {
        add(box(0.004, 0.06, 0.008, '#f4f5f8', mm(i * 0.022), mm(H + 0.03), mm(d / 2 + 0.006), FLAT));
        if (Math.abs(i) <= 4) add(box(0.008, 0.06, 0.004, '#f4f5f8', mm(w / 2 + 0.006), mm(H + 0.03), mm(i * 0.022), FLAT), box(0.008, 0.06, 0.004, '#f4f5f8', mm(-w / 2 - 0.006), mm(H + 0.03), mm(i * 0.022), FLAT));
      }
    }
  } else if (k === 3) {
    const w = 0.16;
    const H = 0.92;
    foot(w, w);
    add(blk(w - 0.006, H, w - 0.006, '#7fc4c0', 0, 0, 0));
    // the diagrid: white diagonals crossing on every face
    const rows = 8;
    const step = (H - 0.02) / rows;
    for (let y = 0.05; y < H - 0.01; y += 0.038) add(blk(mm(w - 0.002), 0.003, mm(w - 0.002), '#4f8f8c', 0, mm(y), 0));
    for (let f = 0; f < 4; f++) {
      const a = f * RIGHT;
      const at = (x, y) => [mm(Math.cos(a) * x + Math.sin(a) * (w / 2)), mm(y), mm(-Math.sin(a) * x + Math.cos(a) * (w / 2))];
      for (let y = 0.02; y < H - step / 2; y += step) {
        add(beam(at(-w / 2, y), at(w / 2, y + step), 0.007, K.white));
        add(beam(at(w / 2, y), at(-w / 2, y + step), 0.007, K.white));
      }
    }
    // the raked top, its high edge to the north
    add(P(frustum(w, w, w, 0.01, 0.12, 0, mm(-w / 2 + 0.005)), '#8fc9c6', 0, H, 0));
    for (let i = -2; i <= 2; i++) add(beam([mm(i * 0.036), H + 0.002, mm(w / 2 + 0.001)], [mm(i * 0.036), mm(H + 0.121), mm(-w / 2 + 0.004)], 0.0025, K.white));
    add(...gullParts(0.03, mm(H + 0.02), 0.05, 0.6));
  } else if (k === 4) {
    const w = 0.24;
    const d = 0.2;
    const H = 0.56;
    foot(w, d);
    add(...glassShaft(w, d, H, { glass: '#6fb3b0', frame: '#e3eeee', fins: 6, band: 0.07, lit: 5, seed }));
    // the raked roof, and a little garden on its lower edge with a gardener and a bench
    add(P(frustum(w, d, w, 0.02, 0.1, 0, mm(-d / 2 + 0.01)), '#8cc3bf', 0, H, 0));
    for (let i = -3; i <= 3; i++) add(beam([mm(i * 0.036), mm(H + 0.012), mm(d / 2 - 0.055)], [mm(i * 0.036), mm(H + 0.101), mm(-d / 2 + 0.012)], 0.0025, '#e3eeee'));
    add(blk(mm(w - 0.02), 0.012, 0.05, '#7fcf6a', 0, H, mm(d / 2 - 0.03)));
    for (const x of [-0.08, -0.02, 0.07]) add(P(G.ico(0.016, 0), '#3fae5a', x, mm(H + 0.026), mm(d / 2 - 0.03)));
    add(...personParts('#3fb85a', { head: SKIN[2], hat: '#f2d9a0', x: 0.03, y: mm(H + 0.012), z: mm(d / 2 - 0.02) }).map((m) => { m.scale.setScalar(0.5); m.position.y = mm(H + 0.012 + (m.position.y - H - 0.012) * 0.5); return m; }));
  } else {
    const r = 0.1;
    const H = 0.8;
    add(cyl(r + 0.02, r + 0.02, 0.012, 12, '#d8d2c8', 0, 0, 0));
    add(cyl(r, r, H, 12, '#a9c7dd', 0, 0.012, 0));
    // three bands of balconies, each a different rhythm
    for (let y = 0.07; y < H; y += 0.05) {
      const band = y < H * 0.36 ? 0 : y < H * 0.7 ? 1 : 2;
      add(P(G.cyl(mm(r + (band === 1 ? 0.014 : 0.01)), mm(r + (band === 1 ? 0.014 : 0.01)), 0.006, 12, band === 2 ? Math.PI * 1.4 : TAU), band === 1 ? '#f2efe8' : '#e3e7ee', 0, mm(y), 0, { r: [0, band * 0.8 + y * 3, 0] }));
    }
    add(cyl(mm(r * 0.9), r, 0.04, 12, '#e3e7ee', 0, mm(H + 0.012), 0));
    for (let i = 0; i < 12; i++) {
      const a = ((i + 0.5) / 12) * TAU;
      add(box(0.004, mm(H - 0.01), 0.004, '#eef1f6', mm(Math.sin(a) * (r * 0.985)), mm(0.012 + (H - 0.01) / 2), mm(Math.cos(a) * (r * 0.985)), { r: [0, a, 0] }));
    }
    // somebody's washing, somebody's tomatoes
    const wy = mm(H * 0.42);
    add(box(0.05, 0.002, 0.002, K.white, 0, mm(wy + 0.03), mm(r + 0.012), FLAT));
    for (const [x, c] of [[-0.016, '#ff5a5f'], [0, '#ffcb47'], [0.016, '#2f6fd0']]) add(box(0.012, 0.016, 0.002, c, x, mm(wy + 0.02), mm(r + 0.012), FLAT));
    add(P(G.ico(0.012, 0), '#3fae5a', mm(r * 0.7), mm(H * 0.78 + 0.016), mm(r * 0.75)), ball(0.004, '#e4483c', mm(r * 0.7 + 0.008), mm(H * 0.78 + 0.02), mm(r * 0.75 + 0.006), FLAT));
    for (let i = 0; i < 8; i++) {
      const a = Q() * TAU;
      const y = mm(0.08 + Q() * (H - 0.12));
      add(box(0.016, 0.012, 0.003, litPane(), mm(Math.sin(a) * (r + 0.001)), y, mm(Math.cos(a) * (r + 0.001)), { r: [0, a, 0], noCast: true }));
    }
  }
  return g;
}

/** A closed loop through the corners of a rounded rectangle, as [x, z] points about `step` apart. */
function loopPath(x0, z0, x1, z1, r, step = 0.08) {
  const corners = [[x1 - r, z0 + r, -RIGHT], [x1 - r, z1 - r, 0], [x0 + r, z1 - r, RIGHT], [x0 + r, z0 + r, Math.PI]];
  // start on the north straight at x = 0 going west, as the train leaves the station
  const pts = [];
  const straight = (ax, az, bx, bz) => {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step));
    for (let i = 0; i < n; i++) pts.push([mm(ax + ((bx - ax) * i) / n), mm(az + ((bz - az) * i) / n)]);
  };
  const arc = (cx, cz, from) => {
    const n = Math.max(3, Math.round((r * RIGHT) / step));
    for (let i = 0; i < n; i++) {
      const a = from + (i / n) * RIGHT;
      pts.push([mm(cx + Math.cos(a) * r), mm(cz - Math.sin(a) * r)]);
    }
  };
  straight(0, z0, x0 + r, z0);
  arc(x0 + r, z0 + r, RIGHT);
  straight(x0, z0 + r, x0, z1 - r);
  arc(x0 + r, z1 - r, Math.PI);
  straight(x0 + r, z1, x1 - r, z1);
  arc(x1 - r, z1 - r, -RIGHT);
  straight(x1, z1 - r, x1, z0 + r);
  arc(x1 - r, z0 + r, 0);
  straight(x1 - r, z0, 0, z0);
  void corners;
  return pts;
}

/** A solid ribbon along a closed loop: `w` wide about the line, offset `off` sideways, from y0 up `h`. */
function ribbon(pts, w, y0, h, off = 0) {
  const key = `gr-ribbon|${pts.length}|${pts[0]}|${pts[5]}|${w}|${y0}|${h}|${off}`;
  return geo(key, () => {
    const n = pts.length;
    const side = (i, s) => {
      const p = pts[(i + n - 1) % n];
      const q = pts[(i + 1) % n];
      const dx = q[0] - p[0];
      const dz = q[1] - p[1];
      const l = Math.hypot(dx, dz) || 1;
      // the normal to the left of the way
      return [pts[i][0] + (dz / l) * (off + s * w / 2), pts[i][1] - (dx / l) * (off + s * w / 2)];
    };
    const pos = [];
    const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [lx0, lz0] = side(i, 1);
      const [rx0, rz0] = side(i, -1);
      const [lx1, lz1] = side(j, 1);
      const [rx1, rz1] = side(j, -1);
      const top = y0 + h;
      quad([lx0, top, lz0], [rx0, top, rz0], [rx1, top, rz1], [lx1, top, lz1]);
      quad([lx0, y0, lz0], [lx1, y0, lz1], [rx1, y0, rz1], [rx0, y0, rz0]);
      quad([lx0, y0, lz0], [lx0, top, lz0], [lx1, top, lz1], [lx1, y0, lz1]);
      quad([rx0, y0, rz0], [rx1, y0, rz1], [rx1, top, rz1], [rx0, top, rz0]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}

/** The loop of the little railway on face B, from the face's centre: the station is on its north side about x = 0. */
const DLR = { x0: -1.62, z0: -0.62, x1: 1.62, z1: 0.24, r: 0.3, y: 0.15 };
const DLR_LOOP = loopPath(DLR.x0, DLR.z0, DLR.x1, DLR.z1, DLR.r);
const STATION = { x0: -0.36, x1: 0.36, stairs: 0.24 };

/**
 * The driverless railway's viaduct looping round the towers of face B, at y = 0.15: concrete
 * piers like tuning forks, a deck with its two rails and the third rail, and the station on the
 * north side under a curved glass roof, its platforms either side of the track and a stair down
 * from each. Placed at the face's centre.
 */
export function grDLR() {
  const g = group();
  const add = (...m) => g.add(...m);
  const Y = DLR.y;
  add(P(ribbon(DLR_LOOP, 0.07, mm(Y - 0.018), 0.018), '#e6e1d8'));
  add(P(ribbon(DLR_LOOP, 0.08, mm(Y - 0.026), 0.008), '#c9c3b8'));
  for (const off of [-0.014, 0.014]) add(P(ribbon(DLR_LOOP, 0.004, Y, 0.004, off), '#6b6470'));
  add(P(ribbon(DLR_LOOP, 0.006, Y, 0.003, 0.028), '#9a8f84'));
  // the piers, every other point of the loop except under the station
  DLR_LOOP.forEach(([x, z], i) => {
    if (i % 3) return;
    if (Math.abs(z - DLR.z0) < 0.01 && x > STATION.x0 && x < STATION.x1) return;
    const p = DLR_LOOP[(i + 1) % DLR_LOOP.length];
    const a = Math.atan2(p[0] - x, p[1] - z);
    add(blk(0.026, mm(Y - 0.03), 0.02, '#d8d2c8', x, 0, z, { r: [0, a, 0] }));
    add(P(frustum(0.03, 0.022, 0.07, 0.03, 0.012), '#d8d2c8', x, mm(Y - 0.038), z, { r: [0, a, 0] }));
  });
  // the station: platforms either side, a stair down from each, the glass roof over its west part
  const sz = DLR.z0;
  const L = STATION.x1 - STATION.x0;
  const cx = (STATION.x0 + STATION.x1) / 2;
  for (const e of [-1, 1]) {
    add(blk(L, 0.022, 0.05, '#efe9df', cx, mm(Y - 0.008), mm(sz + e * 0.061)));
    add(box(L, 0.002, 0.006, '#ffcb47', cx, mm(Y + 0.015), mm(sz + e * 0.04), FLAT));
    add(blk(L, 0.026, 0.004, '#c9d3df', cx, mm(Y + 0.014), mm(sz + e * 0.084)));
    for (const x of [STATION.x0 + 0.03, cx, STATION.x1 - 0.03]) add(blk(0.024, mm(Y - 0.008), 0.024, '#d8d2c8', mm(x), 0, mm(sz + e * 0.061)));
    // the stair: steps down from the platform's east end, outward
    for (let i = 0; i < 6; i++) add(blk(0.04, mm(Y + 0.014 - (i + 1) * 0.026), 0.022, i % 2 ? '#e6e1d8' : '#efe9df', STATION.stairs, 0, mm(sz + e * (0.097 + i * 0.022))));
  }
  // the curved glass roof: ribs and a glass skin over the platforms
  const roofX0 = STATION.x0;
  const roofX1 = 0.12;
  const rl = roofX1 - roofX0;
  add(P(G.cyl(0.1, 0.1, rl, 10, Math.PI), '#bfe6f2', mm((roofX0 + roofX1) / 2), mm(Y + 0.07), sz, { r: [0, 0, RIGHT], s: [0.7, 1, 1] }));
  for (let i = 0; i <= 6; i++) {
    const x = mm(roofX0 + (i / 6) * rl);
    add(P(G.tor(0.1, 0.003, 3, 10, Math.PI), '#eef1f6', x, mm(Y + 0.07), sz, { r: [0, RIGHT, 0], s: [1, 0.7, 1], noCast: true }));
    add(box(0.004, 0.07, 0.004, '#eef1f6', x, mm(Y + 0.049), mm(sz - 0.098), FLAT), box(0.004, 0.07, 0.004, '#eef1f6', x, mm(Y + 0.049), mm(sz + 0.098), FLAT));
  }
  span(g, [[DLR.x0 - 0.05, 0, DLR.z0 - 0.12], [DLR.x1 + 0.05, 0.3, DLR.z1 + 0.05]]);
  return g;
}

/** A DLR car, nose toward +X: red, a white band, blue doors, a little light on the nose. */
function dlrCarParts(front) {
  const p = [];
  p.push(blk(0.11, 0.046, 0.044, '#d9262c', 0, 0.006, 0));
  p.push(box(0.112, 0.012, 0.046, K.white, 0, 0.04, 0, FLAT));
  p.push(box(0.1, 0.012, 0.0462, K.window, 0, 0.04, 0, FLAT));
  p.push(blk(0.106, 0.006, 0.04, '#9aa3b4', 0, 0.052, 0));
  for (const x of [-0.028, 0.028]) p.push(box(0.016, 0.03, 0.0464, '#2f6fd0', x, 0.028, 0, FLAT));
  p.push(blk(0.1, 0.008, 0.03, '#3a3440', 0, 0, 0));
  if (front) {
    p.push(P(frustum(0.046, 0.044, 0.03, 0.036, 0.02), '#d9262c', 0.055, 0.029, 0, { r: [0, 0, -RIGHT] }));
    p.push(box(0.006, 0.02, 0.036, K.window, 0.069, 0.04, 0, FLAT));
    p.push(box(0.004, 0.006, 0.01, glow('#fff3c4', '#ffd36a', 0.8), 0.075, 0.018, 0.012, FLAT), box(0.004, 0.006, 0.01, glow('#fff3c4', '#ffd36a', 0.8), 0.075, 0.018, -0.012, FLAT));
  }
  return p;
}

/**
 * The floating church of Canary Wharf: an old Dutch barge, black with a red rail, a white chapel
 * on her deck with arched windows, a little open bell turret with a gilt cross, geraniums in tubs,
 * the vicar on the gangplank with a mug of tea. Bow toward +X, afloat.
 */
export function grFloatingChurch() {
  const g = group();
  const add = (...m) => g.add(...m);
  const line = [[-0.17, -0.034], [0.12, -0.034], [0.19, 0], [0.12, 0.034], [-0.17, 0.034], [-0.18, 0]];
  add(P(polySlab(line, -0.014, 0.036), '#26252e'));
  add(P(polySlab(line.map(([x, z]) => [x * 0.96, z * 0.86]), 0.022, 0.004), '#c98f55'));
  add(P(bar([[-0.17, 0.026, -0.034], [0.12, 0.026, -0.034], [0.19, 0.026, 0], [0.12, 0.026, 0.034], [-0.17, 0.026, 0.034]], 0.0025, { sides: 3 }), '#d9262c', 0, 0, 0, FLAT));
  // the chapel: white walls with arched windows, a dark roof
  const holes = [[-0.06, 0.012, 0.014, 0.022, 1], [-0.02, 0.012, 0.014, 0.022, 1], [0.02, 0.012, 0.014, 0.022, 1], [0.06, 0.012, 0.014, 0.022, 1]];
  add(blk(0.18, 0.05, 0.036, '#f1ece2', -0.02, 0.026, 0));
  for (const e of [-1, 1]) {
    const s = group(-0.02, 0.026, mm(e * 0.0255));
    s.rotation.y = e > 0 ? 0 : Math.PI;
    s.add(...skin(0.19, 0.052, holes, K.white, { t: 0.004, dark: '#3d5b8a' }));
    add(s);
  }
  const roof = P(ridgeRoof(0.062, 0.2, 0.026), '#3a4a6a', -0.02, 0.078, 0);
  roof.rotation.y = RIGHT;
  add(roof);
  // the bell turret: four posts, a pyramid cap, a bell, the cross
  const tx = 0.05;
  for (const [px, pz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) add(box(0.004, 0.03, 0.004, K.white, mm(tx + px * 0.01), 0.104, mm(pz * 0.01), FLAT));
  add(P(G.cone(0.02, 0.026, 4), '#3a4a6a', tx, 0.132, 0, { r: [0, Math.PI / 4, 0] }));
  add(P(lathe([[0, 0], [0.008, 0], [0.006, 0.006], [0.004, 0.012], [0, 0.013]], 6), gold(), tx, 0.098, 0, FLAT));
  add(box(0.003, 0.024, 0.003, gold(), tx, 0.156, 0, FLAT), box(0.014, 0.003, 0.003, gold(), tx, 0.16, 0, FLAT));
  // tubs of geraniums fore and aft, a lifebuoy, the vicar with his tea on the gangplank
  for (const x of [0.11, 0.13, -0.14]) add(cyl(0.008, 0.007, 0.012, 6, '#8e5a36', x, 0.024, 0.018), ball(0.009, '#e4483c', x, 0.04, 0.018, FLAT));
  add(P(G.tor(0.011, 0.0035, 4, 10), '#ff8a2a', -0.12, 0.05, mm(0.035), FLAT));
  add(box(0.02, 0.003, 0.1, '#c98f55', -0.08, 0.04, 0.08, { r: [0.6, 0, 0] }));
  add(...personParts('#26252e', { head: SKIN[0], x: -0.08, y: 0.024, z: 0.0 }).map((m) => { m.scale.setScalar(0.55); m.position.y = mm(0.024 + (m.position.y - 0.024) * 0.55); return m; }));
  add(box(0.012, 0.004, 0.004, K.white, -0.08, 0.078, 0.012, FLAT), cyl(0.004, 0.004, 0.007, 6, '#2f6fd0', -0.072, 0.064, 0.012));
  return g;
}
grFloatingChurch.level = 'water';

/**
 * A white footbridge over a dock along its X, `length` long: a shallow arch of a deck on a curved
 * spine, its masts and stays in a fan, at bank level (y = 0) at both ends.
 */
export function grDockBridge({ length = 0.42 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = length;
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    pts.push([mm(-L / 2 + u * L), mm(0.035 * Math.sin(u * Math.PI)), 0]);
  }
  for (let i = 0; i < 8; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const deck = beam([a[0], a[1] + 0.004, 0], [b[0], b[1] + 0.004, 0], 0.001, '#e9e4da');
    deck.scale.set(8, 1, 60);
    add(deck);
    add(beam([a[0], a[1] - 0.006, 0], [b[0], b[1] - 0.006, 0], 0.012, K.white));
    for (const e of [-1, 1]) add(beam([a[0], a[1] + 0.032, e * 0.028], [b[0], b[1] + 0.032, e * 0.028], 0.003, K.steelDark));
  }
  // the mast at the middle, leaning, and its fan of stays to the deck
  const top = [0.02, 0.2, -0.05];
  add(beam([0, 0.03, -0.034], top, 0.007, K.white));
  for (let i = 0; i <= 6; i++) {
    const p = pts[1 + i];
    add(line(top, [p[0], p[1] + 0.004, -0.03], 0.0011, '#9eabbd'));
  }
  // two people stopped in the middle to watch the paddle-boarders, and a jogger
  add(...personParts('#d9262c', { head: SKIN[1], x: -0.02, y: 0.039, z: 0.012 }), ...personParts('#2f6fd0', { head: SKIN[0], hat: '#26252e', x: 0.02, y: 0.039, z: 0.014 }));
  return g;
}

/**
 * A banker on an electric scooter: dark suit, briefcase strapped on, coffee in one hand, a
 * lanyard flapping. With `path` ([x, z] points from the origin, there and back) he rides it.
 */
export function grBanker({ seed = 1, path = null } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const suit = ['#26252e', '#3a4a6a', '#5a5f6e', '#1f3a6e'][s % 4];
  const tie = ['#d9262c', '#ffcb47', '#2fb8a8', '#ff8fb0'][(s + 1) % 4];
  const rider = fuse(`grBanker|${s % 4}`, () => [
    box(0.1, 0.006, 0.026, '#3a3440', 0, 0.012, 0),
    P(G.tor(0.012, 0.004, 3, 8), K.black, 0.045, 0.012, 0, FLAT), P(G.tor(0.012, 0.004, 3, 8), K.black, -0.045, 0.012, 0, FLAT),
    beam([0.045, 0.012, 0], [0.04, 0.11, 0], 0.006, '#c9d3df'),
    box(0.006, 0.006, 0.04, K.black, 0.04, 0.11, 0, FLAT),
    ...personParts(suit, { head: SKIN[s % 3], x: -0.01, y: 0.016 }),
    box(0.004, 0.04, 0.012, tie, 0.012, 0.08, 0, FLAT),
    blk(0.03, 0.022, 0.008, '#7a4a2a', -0.02, 0.05, 0.03),
    cyl(0.006, 0.005, 0.016, 6, K.white, 0.026, 0.09, 0.03),
  ]);
  rider.rotation.order = 'YXZ';
  g.add(rider);
  if (path && path.length > 1) {
    const way = path.map(([x, z]) => [x, z]);
    const back = [...way, ...way.slice(0, -1).reverse()];
    const L = pathLength(back);
    const at = { x: 0, y: 0, z: 0, heading: 0 };
    span(g, way.map(([x, z]) => [x, 0, z]));
    g.userData.tick = (env) => {
      const d = (env.t * 0.16 + s * 0.7) % L;
      along(back, d, at);
      rider.position.set(at.x, 0, at.z);
      rider.rotation.set(0, at.heading - RIGHT, 0);
    };
    g.userData.tick(STILL);
  }
  return g;
}

/** Where face B's scene finds things, from the face's centre (where the scene stands). */
const WHARF = {
  every: 24,
  // the two towers with outside lifts: [x, z of the front of the lift shaft, top of the run]
  lifts: [[-0.62, -0.088, 0.8], [0.62, -0.078, 0.7]],
  board: [0.26, 0.48],
  water: -0.076,
  stopAt: 0.45, // the train waits with its nose here, east of the station
  dockAt: -0.15, // its nose at the station
};

/** A man in a suit on a paddleboard, paddle in hand: board along X, about 0.2 long. */
function boarderParts(tie = '#d9262c') {
  return [
    ...personParts('#26252e', { head: SKIN[0], x: 0, y: 0, z: 0 }),
    box(0.004, 0.036, 0.01, tie, 0, 0.075, 0.026, FLAT),
    box(0.02, 0.01, 0.004, K.white, 0, 0.1, 0.027, FLAT),
    beam([0.03, 0.14, 0.02], [0.06, -0.02, 0.05], 0.004, '#c98f55'),
    box(0.012, 0.03, 0.004, '#c98f55', 0.062, -0.03, 0.052, { r: [0, 0, 0.2] }),
  ];
}

/**
 * For face B, at its centre: lunchtime at Canary Wharf. The outside lifts of the two banks race
 * each other to the top, one smooth, one in fits and starts, and the one that dawdled wins by a
 * nose and flashes; they sink back down. A paddle-boarder in a suit on the middle dock wobbles,
 * windmills, and falls in with a splash, comes up spluttering beside his board and climbs back on.
 * The little driverless train runs its loop round the towers, and on its way back into the
 * station it stops: a duck and four ducklings have come up the stair and are crossing the track.
 * They go down the far stair and swim off along the north dock; the train pulls in, a child in the
 * front seat at its window. Every 24 seconds.
 */
export function grWharfScene({ every = WHARF.every } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  // ---- the lifts
  const cars = WHARF.lifts.map(([x, z], i) => {
    const car = ghost(fuse(`grLift|${i}`, () => [
      box(0.044, 0.034, 0.014, i ? '#ffe9a8' : '#dff4ff', 0, 0.017, 0.007),
      box(0.046, 0.004, 0.016, '#e3e7ee', 0, 0.002, 0.007), box(0.046, 0.004, 0.016, '#e3e7ee', 0, 0.034, 0.007),
      box(0.008, 0.02, 0.004, '#26252e', -0.006, 0.014, 0.015, FLAT), ball(0.005, SKIN[i + 1], -0.006, 0.028, 0.015, FLAT),
      box(0.008, 0.02, 0.004, i ? '#2f6fd0' : '#d9262c', 0.01, 0.014, 0.015, FLAT), ball(0.005, SKIN[i], 0.01, 0.028, 0.015, FLAT),
    ]));
    car.position.set(x, 0.03, z);
    add(car);
    return car;
  });
  const flash = ghost(live(P(G.tor(0.04, 0.004, 3, 14), glow('#fff3c4', '#ffd36a', 1.2), 0, 0, 0, FLAT)));
  add(flash);
  // ---- the paddle-boarder and his board
  const [bx, bz] = WHARF.board;
  const board = ghost(fuse('grBoard', () => [
    P(G.sph(1, 8, 3), '#ffcb47', 0, 0, 0, { s: [0.1, 0.006, 0.028] }),
    box(0.06, 0.002, 0.03, '#2fb8a8', 0, 0.005, 0, FLAT),
  ]));
  add(board);
  const man = ghost(fuse('grBoarder', boarderParts));
  man.rotation.order = 'YXZ';
  add(man);
  const splash = burst('grDockSplash', WATER_DROPS, 0.2);
  add(splash);
  const rings = [0, 1].map(() => {
    const r = ghost(live(P(G.tor(0.04, 0.003, 3, 14), mat('#dff4ff', { transparent: true, opacity: 0.8 }), bx, WHARF.water + 0.002, bz, { r: [RIGHT, 0, 0], noCast: true })));
    add(r);
    return r;
  });
  // ---- the train: two cars, the child in the front seat
  const lead = ghost(fuse('grDlrLead', () => [...dlrCarParts(true), ball(0.009, SKIN[1], 0.046, 0.044, 0.006, FLAT), box(0.006, 0.006, 0.004, '#ffcb47', 0.046, 0.058, 0.006, FLAT)]));
  const tail = ghost(fuse('grDlrTail', () => dlrCarParts(false)));
  add(lead, tail);
  // ---- the ducks
  const mum = ghost(fuse('grMum', () => duckParts('#8a6a4a', 0, 0, 1)));
  const chicks = ghost(fuse('grChicks', () => [0, 1, 2, 3].flatMap((i) => duckParts('#ffd94d', -0.05 - i * 0.04, (i % 2 ? 1 : -1) * 0.006, 0.55))));
  mum.rotation.order = 'YXZ';
  chicks.rotation.order = 'YXZ';
  add(mum, chicks);
  span(g, [[DLR.x0 - 0.05, -0.1, -0.95], [DLR.x1 + 0.05, 0.9, 0.62]]);

  const T0 = 0.3;
  const LAP = pathLength([...DLR_LOOP, DLR_LOOP[0]]);
  const LOOP = [...DLR_LOOP, DLR_LOOP[0]];
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const dHome = -WHARF.dockAt; // the station, measured west from the loop's start
  const dStop = LAP - WHARF.stopAt;
  const place = (car, d) => {
    along(LOOP, ((d % LAP) + LAP) % LAP, at);
    car.position.set(at.x, DLR.y + 0.004, at.z);
    car.rotation.set(0, at.heading - RIGHT, 0);
  };
  // the ducks' way: up from the south stair, across the platforms and the track, down the north stair, into the dock
  const sz = DLR.z0;
  const sx = STATION.stairs;
  const PY = DLR.y + 0.014;
  const duckWay = [
    [sx, sz + 0.2, 0.0], [sx, sz + 0.1, PY], [0.3, sz + 0.07, PY], [0.3, sz + 0.036, PY], [0.3, sz - 0.036, DLR.y + 0.004],
    [0.3, sz - 0.04, PY], [sx, sz - 0.1, PY], [sx, sz - 0.21, 0.0], [sx, sz - 0.25, WHARF.water], [-0.6, sz - 0.27, WHARF.water],
  ];
  const duckLen = pathLength(duckWay);

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, T0, every);
    const on = c >= 0;
    const t = env.t;
    // ---- the lifts: up, the slow one winning, a flash, then down again
    cars.forEach((car, i) => {
      const top = WHARF.lifts[i][2];
      let k = 0;
      if (on) {
        if (i === 0) k = smooth((c - 0.4) / 3.3);
        else {
          // in fits and starts: still, rush, still, rush
          const u = clamp01((c - 0.4) / 3.2);
          k = u + Math.sin(u * TAU * 3) / (TAU * 3);
        }
        if (c > 6.5) k *= 1 - smooth((c - 6.5) / 3);
      }
      car.position.y = 0.03 + clamp01(k) * (top - 0.03);
    });
    const f = on ? (c - 3.6) / 0.8 : -1;
    flash.visible = f > 0 && f < 1;
    if (flash.visible) {
      const [x, z] = WHARF.lifts[1];
      flash.position.set(x, cars[1].position.y + 0.017, z + 0.02);
      flash.scale.setScalar(0.5 + f * 1.4);
    }
    // ---- the paddle-boarder
    const drift = Math.sin(t * 0.25) * 0.08;
    board.position.set(bx + drift, WHARF.water + 0.004 + Math.sin(t * 1.7) * 0.002, bz);
    board.rotation.set(Math.sin(t * 1.3) * 0.03, 0, 0);
    man.visible = true;
    let lean = Math.sin(t * 1.3) * 0.03;
    let side = 0;
    let sink = 0;
    if (on && c > 3 && c < 5.2) lean = Math.sin((c - 3) * 9) * 0.25 * smooth((c - 3) / 1.5);
    if (on && c >= 5.2 && c < 9.4) {
      // over he goes; under; up beside the board; back on
      // first up out of the water beside the board, then across onto it: never through it
      const fall = smooth((c - 5.2) / 0.4);
      side = 0.062 * fall * (1 - smooth((c - 8.8) / 0.6));
      lean = 1.45 * fall * (1 - smooth((c - 6.6) / 0.5)) + 0.25 * Math.sin(c * 5) * hump(c, 7, 8.2);
      if (c < 6.6) sink = 0.14 * fall;
      else if (c < 8.2) sink = lerp(0.14, 0.085, smooth((c - 6.6) / 0.6));
      else if (c < 8.8) sink = lerp(0.085, -0.012, smooth((c - 8.2) / 0.6));
      else sink = lerp(-0.012, 0, smooth((c - 8.8) / 0.6));
      man.visible = !(c > 5.8 && c < 6.7);
      board.rotation.x += 0.2 * hump(c, 5.2, 6);
    }
    man.position.set(board.position.x, board.position.y + 0.006 - sink, bz + side);
    man.rotation.set(lean, Math.PI * 0.08 + Math.sin(t * 0.7) * 0.1, 0);
    const sp = on ? (c - 5.45) / 0.7 : -1;
    burstPose(splash, sp, board.position.x, WHARF.water, bz + 0.06, { size: 0.12, height: 0.07 });
    rings.forEach((r, i) => {
      const u = on ? (c - 5.4 - i * 0.4) / 1.4 : -1;
      r.visible = u > 0 && u < 1;
      if (r.visible) {
        r.position.set(board.position.x, WHARF.water + 0.002, bz + 0.05);
        r.scale.setScalar(0.4 + u * 1.6);
      }
    });
    // ---- the train: a lap from the station, a stop for the ducks, then in
    let d = dHome;
    if (on) {
      if (c < 0.6) d = dHome;
      else if (c < 11.6) {
        const u = (c - 0.6) / 11;
        d = dHome + (dStop - dHome) * (u - Math.sin(u * TAU) / TAU);
      } else if (c < 14.8) d = dStop;
      else d = dStop + (LAP + dHome - dStop) * smooth((c - 14.8) / 1.6);
    }
    place(lead, d);
    place(tail, d - 0.125);
    // ---- the ducks: up the stair, across, down, into the water and away
    const dk = on ? (c - 10.4) / 7 : -1;
    const showDucks = dk > 0 && dk < 1.4;
    mum.visible = showDucks;
    chicks.visible = showDucks;
    if (showDucks) {
      const dd = Math.min(dk, 1) * duckLen + Math.max(0, dk - 1) * 0.3;
      const follow = (fig, back) => {
        along(duckWay, Math.max(0, dd - back), at);
        let x = at.x;
        let z = at.z;
        if (dd - back > duckLen) x -= (dd - back - duckLen);
        const wet = at.y < -0.01;
        fig.position.set(x, at.y + (wet ? Math.sin(t * 2) * 0.002 : Math.abs(Math.sin(t * 12)) * 0.006), z);
        fig.rotation.set(0, dd - back > duckLen ? Math.PI : at.heading - RIGHT, wet ? 0 : Math.sin(t * 12) * 0.12);
      };
      follow(mum, 0);
      follow(chicks, 0.03);
      const fade = clamp01((1.4 - dk) / 0.15) * clamp01(dk / 0.03);
      mum.scale.setScalar(Math.max(0.01, fade));
      chicks.scale.setScalar(Math.max(0.01, fade));
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A paddle-boarder in a wetsuit on the dock, paddling to and fro along `path` (there and back), afloat. */
export function grPaddler({ seed = 1, path = null } = {}) {
  const g = group();
  const s = Math.abs(seed | 0);
  const board = ['#ff8a2a', '#2f6fd0', '#ff8fb0'][s % 3];
  const fig = fuse(`grPaddler|${s % 3}`, () => [
    P(G.sph(1, 8, 3), board, 0, 0.004, 0, { s: [0.09, 0.006, 0.026] }),
    ...personParts(['#26252e', '#3a4a6a', '#1f6b4a'][s % 3], { head: SKIN[s % 3], hat: s % 2 ? '#ffcb47' : null, y: 0.008 }),
    beam([0.03, 0.15, 0.024], [0.07, -0.02, 0.04], 0.004, '#3a3440'),
  ]);
  fig.rotation.order = 'YXZ';
  g.add(fig);
  const way = path && path.length > 1 ? [...path, ...path.slice(0, -1).reverse()] : null;
  const L = way ? pathLength(way) : 0;
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  if (way) span(g, path.map(([x, z]) => [x, 0, z]));
  g.userData.tick = (env) => {
    if (way) {
      along(way, (env.t * 0.05 + s * 1.3) % L, at);
      fig.position.set(at.x, Math.sin(env.t * 1.5 + s) * 0.002, at.z);
      fig.rotation.set(Math.sin(env.t * 1.2) * 0.03, at.heading - RIGHT, Math.sin(env.t * 2.4) * 0.02);
    } else fig.rotation.set(Math.sin(env.t * 1.2) * 0.03, 0, 0);
  };
  g.userData.tick(STILL);
  return g;
}
grPaddler.level = 'water';

/**
 * The glass shell over the escalators down to the tube: a long low bubble of glass on steel ribs,
 * its open mouth toward +z, the escalators going down into the dark inside it, a commuter just
 * off them with his coffee and a pigeon riding the handrail.
 */
export function grTubeShell() {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.14;
  const HT = 0.13;
  const D = 0.2;
  // the shell: the back half of a squashed dome, open at the front
  const shell = geo('gr-tubeshell', () => new THREE.SphereGeometry(1, 12, 5, Math.PI, Math.PI, 0, Math.PI / 2));
  add(P(shell, K.glass, 0, 0, 0, { s: [R, HT, D] }));
  for (let i = 1; i <= 5; i++) {
    const a = RIGHT + (i / 6) * Math.PI;
    const pts = [];
    for (let j = 0; j <= 4; j++) {
      const b = (j / 4) * RIGHT;
      pts.push([mm(Math.sin(a) * Math.cos(b) * R * 1.01), mm(Math.sin(b) * HT * 1.01), mm(Math.cos(a) * Math.cos(b) * D * 1.01)]);
    }
    add(P(bar(pts, 0.0028, { sides: 3, seg: 6 }), '#eef1f6', 0, 0, 0, FLAT));
  }
  add(P(G.tor(R, 0.004, 3, 12, Math.PI), '#eef1f6', 0, 0, 0, { s: [1, HT / R, 1], noCast: true }));
  // the dark well under it, the two escalators running down into it, the apron of granite
  add(box(mm(R * 2 - 0.02), 0.003, mm(D - 0.02), K.night, 0, 0.0015, mm(-D / 2 + 0.005), FLAT));
  add(box(mm(R * 2 + 0.04), 0.003, 0.05, '#d8d2c8', 0, 0.0015, 0.02, FLAT));
  for (const x of [-0.03, 0.03]) {
    add(box(0.034, 0.004, 0.16, '#c9d3df', x, 0.003, -0.08, FLAT));
    for (const e of [-1, 1]) add(box(0.004, 0.016, 0.17, '#3a3440', mm(x + e * 0.019), 0.008, -0.08, FLAT));
  }
  // the commuter just off the escalator, his coffee, the pigeon on the handrail
  add(...personParts('#3a4a6a', { head: SKIN[2], x: 0.03, y: 0.003, z: 0.025 }));
  add(cyl(0.007, 0.006, 0.018, 6, K.white, 0.058, 0.078, 0.035));
  add(P(G.sph(1, 5, 4), '#8d93a8', -0.049, 0.024, -0.04, { s: [0.008, 0.008, 0.012] }), ball(0.005, '#a9afc2', -0.049, 0.034, -0.03, FLAT));
  return g;
}

// ---------------------------------------------------------------- Wapping (face L)

/**
 * Face L's north bank in its own frame: gr.py lays everything along it turned by `rot` degrees,
 * so that in this frame the river wall runs straight along x at z = `bank` and the river is
 * toward +z. The hoist warehouse stands at x = `x` with its front (and its loopholes) at z =
 * `front`; its jib's pulley is `out` in front of the wall at height `jib`; the river stairs go
 * down at x = `stairs`; the foreshore at low tide runs out to z = `shore`.
 */
const WAP = { rot: 14, bank: -0.488, front: -0.58, x: -0.3, d: 0.2, w: 0.36, jib: 0.38, out: 0.055, stairs: -0.07, shore: -0.358, mud: -0.066, sill: 0.272 };

const BRICK = '#7b4a34';
const BRICK2 = '#8e5a3c';

/** Wooden crate parts, a `s` cube standing on its origin: boards, darker battens, a stencilled-looking band (no letters). */
function crateParts(s = 0.05, x = 0, y = 0, z = 0) {
  const out = [blk(s, s, s, '#c99a5a', x, y, z)];
  for (const e of [-1, 1]) {
    out.push(box(s + 0.002, 0.006, s + 0.002, '#9a6e3a', x, mm(y + s / 2 + e * s * 0.36), z, FLAT));
    out.push(box(0.006, s + 0.001, s + 0.002, '#9a6e3a', mm(x + e * s * 0.42), mm(y + s / 2), z, FLAT));
  }
  out.push(box(mm(s * 0.5), mm(s * 0.22), 0.002, '#e8742a', x, mm(y + s / 2), mm(z + s / 2 + 0.001), FLAT));
  return out;
}

/**
 * The hoist warehouse of Wapping, face L's subject: six floors of dark stock brick between
 * pilasters, barred arched windows, a stack of loophole doors up the middle with their leaves
 * swung open, a timber hood at the top over the jib and its pulley. On the quay in front, barrels,
 * sacks, a sack truck, bollards and a coil of rope, and a stack of crates, one with its lid off
 * and full of oranges. A cat asleep on a sill, pigeons along the jib, a lantern on its bracket.
 * Front (the river) toward +z.
 */
export function grWappingWharf({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 13 + 5);
  const { w, d } = WAP;
  const g0 = 0.08;
  const fh = 0.064;
  const h = mm(g0 + 5 * fh);
  add(blk(w - 0.026, h, d - 0.026, '#4a2e24', 0, 0, 0));
  const fy = (f) => mm(f === 0 ? 0 : g0 + (f - 1) * fh);
  // the front: arched windows in four columns, the loophole doors up the middle
  const front = [[0, 0.004, 0.07, 0.06, 1]];
  for (let f = 0; f < 6; f++) {
    for (const x of [-0.14, -0.082, 0.082, 0.14]) front.push([x, mm(fy(f) + (f ? 0.014 : 0.02)), 0.03, mm(f ? fh * 0.5 : 0.036), 1]);
    if (f) front.push([0, mm(fy(f) + 0.006), 0.046, mm(fh - 0.016), 0]);
  }
  const s0 = sideOf(0, 0, d / 2, 0);
  s0.add(...skin(w, h, front, BRICK, { t: 0.01 }));
  g.add(s0);
  for (const k of [1, 3]) {
    const holes = [];
    for (let f = 1; f < 6; f++) for (const x of [-0.05, 0.05]) holes.push([x, mm(fy(f) + 0.014), 0.028, mm(fh * 0.5), 1]);
    const s = sideOf(0, 0, w / 2, k);
    s.add(...skin(d, h, holes, BRICK2, { t: 0.01 }));
    g.add(s);
  }
  const back = [];
  for (let f = 1; f < 6; f++) for (const x of [-0.12, 0, 0.12]) back.push([x, mm(fy(f) + 0.014), 0.03, mm(fh * 0.5), 0]);
  const sb = sideOf(0, 0, d / 2, 2);
  sb.add(...skin(w, h, back, BRICK2, { t: 0.01 }));
  g.add(sb);
  // pilasters and the plinth of the front, the window bars, sills of stone
  for (const x of [-0.176, -0.111, 0.111, 0.176]) add(blk(0.014, h, 0.008, '#6a3e2c', x, 0, mm(d / 2 + 0.003)));
  add(blk(w + 0.006, 0.014, 0.01, '#5e5a58', 0, 0, mm(d / 2 + 0.004)));
  for (let f = 1; f < 6; f++) {
    for (const x of [-0.14, -0.082, 0.082, 0.14]) add(box(0.034, 0.004, 0.006, '#d8cdb4', x, mm(fy(f) + 0.012), mm(d / 2 + 0.002), FLAT));
    // the loophole's leaves, swung back against the wall, a different colour no two floors running
    const leaf = ['#2f6b4a', '#2f6b4a', '#7a3a2a', '#2f6b4a', '#3a4a6a'][f - 1];
    for (const e of [-1, 1]) add(box(0.004, mm(fh - 0.018), 0.024, leaf, mm(e * 0.029), mm(fy(f) + 0.006 + (fh - 0.018) / 2), mm(d / 2 + 0.014)));
    add(box(0.05, 0.004, 0.012, '#d8cdb4', 0, mm(fy(f) + 0.004), mm(d / 2 + 0.006), FLAT));
  }
  // parapet, a slate roof behind it, chimney
  add(blk(w + 0.008, 0.024, d + 0.008, '#5e3626', 0, h, 0));
  add(P(ridgeRoof(mm(w - 0.02), mm(d - 0.03), 0.06), '#4b5160', 0, mm(h + 0.02), 0));
  add(blk(0.03, 0.08, 0.03, '#6a3e2c', 0.13, mm(h + 0.02), -0.05), cyl(0.008, 0.008, 0.016, 6, '#b8603e', 0.13, mm(h + 0.1), -0.05, FLAT));
  // the hood over the top loophole, and the jib with its pulley
  const hy = mm(h - 0.03);
  add(blk(0.07, 0.05, 0.05, '#6e5a44', 0, hy, mm(d / 2 + 0.02)));
  add(P(ridgeRoof(0.08, 0.06, 0.03), '#4b5160', 0, mm(hy + 0.05), mm(d / 2 + 0.02), { r: [0, RIGHT, 0] }));
  add(beam([0, mm(WAP.jib + 0.012), mm(d / 2 + 0.03)], [0, mm(WAP.jib + 0.012), mm(d / 2 + WAP.out + 0.006)], 0.008, '#4a3a2c'));
  add(beam([0, mm(WAP.jib - 0.035), mm(d / 2 + 0.002)], [0, mm(WAP.jib + 0.008), mm(d / 2 + WAP.out - 0.004)], 0.005, '#4a3a2c'));
  add(P(G.cyl(0.011, 0.011, 0.006, 10), '#3a3440', 0, WAP.jib, mm(d / 2 + WAP.out), { r: [0, 0, RIGHT] }));
  // pigeons on the jib
  for (const z of [0.03, 0.045]) add(P(G.sph(1, 5, 4), '#8d93a8', 0, mm(WAP.jib + 0.024), mm(d / 2 + z), { s: [0.006, 0.007, 0.009], noCast: true }), ball(0.004, '#a9afc2', 0, mm(WAP.jib + 0.032), mm(d / 2 + z + 0.006), FLAT));
  // the cat asleep on a sill, curled; the lantern on its bracket
  add(P(G.sph(1, 6, 4), '#2a2a30', -0.14, mm(fy(2) + 0.022), mm(d / 2 + 0.01), { s: [0.012, 0.007, 0.009] }), ball(0.006, '#2a2a30', -0.13, mm(fy(2) + 0.024), mm(d / 2 + 0.012), FLAT));
  add(box(0.003, 0.003, 0.02, K.iron, 0.06, 0.07, mm(d / 2 + 0.01), FLAT), box(0.012, 0.016, 0.012, '#ffd98a', 0.06, 0.06, mm(d / 2 + 0.02)));
  // the quay: bollards, a coil of rope, barrels, sacks, a sack truck, the stack of crates
  const qz = mm(d / 2 + 0.06);
  for (const x of [-0.15, 0.15]) add(cyl(0.009, 0.011, 0.022, 7, '#2a2a30', x, 0, mm(qz + 0.02)), cyl(0.012, 0.012, 0.004, 7, '#2a2a30', x, 0.022, mm(qz + 0.02), FLAT));
  add(P(G.tor(0.012, 0.004, 4, 10), '#c9a86a', -0.115, 0.004, mm(qz + 0.024), { r: [RIGHT, 0, 0] }));
  for (let i = 0; i < 3; i++) add(cyl(0.012, 0.013, 0.028, 8, '#7a5236', mm(0.09 + i * 0.026), 0, mm(qz - 0.01)), cyl(0.0125, 0.0125, 0.003, 8, '#3a3440', mm(0.09 + i * 0.026), 0.019, mm(qz - 0.01), FLAT));
  add(P(G.cyl(0.012, 0.012, 0.028, 8), '#7a5236', 0.104, 0.04, mm(qz - 0.01), { r: [0, 0, RIGHT] }));
  for (let i = 0; i < 4; i++) add(P(G.sph(1, 6, 4), '#d8c79a', mm(-0.17 + (i % 2) * 0.02), mm(0.008 + Math.floor(i / 2) * 0.014), mm(qz - 0.02 + (i % 2) * 0.006), { s: [0.011, 0.008, 0.015], r: [0, i, 0] }));
  add(box(0.004, 0.05, 0.004, K.iron, -0.07, 0.025, mm(qz + 0.012), { r: [0.3, 0, 0] }), box(0.022, 0.003, 0.012, K.iron, -0.07, 0.003, mm(qz + 0.016), FLAT));
  add(P(G.cyl(0.007, 0.007, 0.004, 8), K.iron, -0.08, 0.007, mm(qz + 0.01), { r: [0, 0, RIGHT] }), P(G.cyl(0.007, 0.007, 0.004, 8), K.iron, -0.06, 0.007, mm(qz + 0.01), { r: [0, 0, RIGHT] }));
  const cx = 0.16;
  add(...crateParts(0.04, cx, 0, mm(qz - 0.034)), ...crateParts(0.04, mm(cx - 0.004), 0.04, mm(qz - 0.034)));
  add(...crateParts(0.04, mm(cx - 0.044), 0, mm(qz - 0.03)).slice(0, 5));
  for (let i = 0; i < 6; i++) add(ball(0.006, '#ff9a1f', mm(cx - 0.056 + (i % 3) * 0.011), 0.04, mm(qz - 0.04 + Math.floor(i / 3) * 0.012), FLAT, 5, 4));
  add(box(0.04, 0.003, 0.042, '#c99a5a', mm(cx - 0.044), 0.012, mm(qz + 0.0), { r: [0, 0.2, 1.3] }));
  void Q;
  return g;
}

/**
 * An iron footbridge between two warehouses across a narrow street, along Z, `length` long, its
 * deck at `y`: lattice sides, a rail, rivet plates where it meets the walls. By seed somebody is
 * crossing it with a trolley of boxes, or it has pots of geraniums and a cat on the rail.
 */
export function grIronLink({ length = 0.1, y = 0.2, seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = length;
  const wd = 0.05;
  const iron = seed % 2 ? '#2f4a58' : '#3a3440';
  add(box(wd, 0.008, L, iron, 0, mm(y + 0.004), 0));
  add(box(wd - 0.008, 0.002, L, '#8a7a68', 0, mm(y + 0.009), 0, FLAT));
  for (const e of [-1, 1]) {
    const x = mm(e * (wd / 2 - 0.002));
    add(box(0.003, 0.004, L, iron, x, mm(y + 0.05), 0, FLAT), box(0.003, 0.003, L, iron, x, mm(y + 0.012), 0, FLAT));
    const n = Math.max(2, Math.round(L / 0.03));
    for (let i = 0; i < n; i++) {
      const z0 = mm(-L / 2 + (i / n) * L);
      const z1 = mm(-L / 2 + ((i + 1) / n) * L);
      add(beam([x, mm(y + 0.012), z0], [x, mm(y + 0.05), z1], 0.002, iron), beam([x, mm(y + 0.05), z0], [x, mm(y + 0.012), z1], 0.002, iron));
    }
  }
  for (const e of [-1, 1]) add(box(mm(wd + 0.01), 0.06, 0.004, iron, 0, mm(y + 0.03), mm(e * (L / 2 - 0.002)), FLAT));
  // a bracket underneath, and the drip of rust
  add(beam([0, mm(y - 0.03), mm(L / 2 - 0.004)], [0, mm(y), mm(L / 2 - 0.03)], 0.003, iron), beam([0, mm(y - 0.03), mm(-L / 2 + 0.004)], [0, mm(y), mm(-L / 2 + 0.03)], 0.003, iron));
  if (seed % 2 === 0) {
    add(...personParts('#3a6fd4', { head: SKIN[1], hat: '#26252e', x: 0, y: mm(y + 0.01), z: -0.012 }));
    add(box(0.022, 0.004, 0.026, K.iron, 0, mm(y + 0.018), 0.028), ...crateParts(0.018, 0, mm(y + 0.02), 0.028), ...crateParts(0.016, 0.002, mm(y + 0.038), 0.026).slice(0, 1));
  } else {
    for (const z of [-0.03, 0, 0.03]) add(cyl(0.006, 0.005, 0.01, 6, '#b8603e', 0.016, mm(y + 0.01), z), ball(0.008, pick(rng(z * 100 + 7), ['#ff4a6a', '#ff7f9f', '#e8264a']), 0.016, mm(y + 0.024), z, FLAT));
    add(P(G.sph(1, 6, 4), '#e8a050', -0.022, mm(y + 0.058), 0.01, { s: [0.006, 0.006, 0.014] }), ball(0.006, '#e8a050', -0.022, mm(y + 0.064), 0.024, FLAT), box(0.002, 0.016, 0.002, '#e8a050', -0.022, mm(y + 0.048), -0.008, FLAT));
  }
  return g;
}

/**
 * The pub's deck over the river on its piles, at the bank's height, along X, `w` wide and `d`
 * out from the wall toward +z: planks, a white rail, two tables of drinkers, lanterns, and at the
 * far corner the old gallows post with its noose, a gull on top of it. Afloat (water level).
 */
export function grStiltPub({ w = 0.24, d = 0.13 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const y = 0.076;
  add(box(w, 0.008, d, '#8a6440', 0, mm(y - 0.004), mm(d / 2)));
  for (let i = 0; i < 8; i++) add(box(0.002, 0.001, d, '#6e4e32', mm(-w / 2 + (i + 0.5) * (w / 8)), y, mm(d / 2), FLAT));
  for (const x of [-w / 2 + 0.01, 0, w / 2 - 0.01]) for (const z of [0.04, d - 0.01]) add(cyl(0.006, 0.007, 0.1, 6, '#4a3a2c', mm(x), -0.03, z));
  for (const x of [-w / 2 + 0.01, w / 2 - 0.01]) add(beam([x, -0.01, 0.04], [x, mm(y - 0.008), mm(d - 0.01)], 0.004, '#4a3a2c'));
  add(...railing(w, 0.03, '#f4f0e6', y, mm(d - 0.002)));
  for (const e of [-1, 1]) {
    const rail = railing(d - 0.01, 0.03, '#f4f0e6', y, 0, 0);
    const s = group(mm(e * (w / 2 - 0.002)), 0, mm(d / 2));
    s.rotation.y = RIGHT;
    s.add(...rail);
    g.add(s);
  }
  // two tables and the drinkers at them
  for (const [x, z, cs] of [[-0.06, 0.06, ['#2f6fd0']], [0.05, 0.075, ['#d9262c', '#2fb85a']]]) {
    add(cyl(0.016, 0.016, 0.004, 8, '#6e4e32', x, mm(y + 0.034), z), cyl(0.003, 0.003, 0.034, 4, K.iron, x, y, z, FLAT));
    add(cyl(0.003, 0.003, 0.01, 5, '#ffd24d', mm(x + 0.006), mm(y + 0.038), z, FLAT), cyl(0.003, 0.003, 0.01, 5, '#3a2418', mm(x - 0.006), mm(y + 0.038), mm(z + 0.004), FLAT));
    cs.forEach((c, i) => {
      const a = (i / cs.length) * TAU + 0.6;
      add(...personParts(c, { head: SKIN[(i + 1) % 3], x: mm(x + Math.sin(a) * 0.03), y, z: mm(z + Math.cos(a) * 0.03) }).map((m) => { m.scale.setScalar(0.9); m.position.y = mm(y + (m.position.y - y) * 0.9); return m; }));
    });
  }
  // the gallows post at the corner, the noose, the gull
  const px = mm(w / 2 - 0.02);
  const pz = mm(d - 0.016);
  add(blk(0.008, 0.2, 0.008, '#3a2c20', px, y, pz));
  add(box(0.06, 0.008, 0.008, '#3a2c20', mm(px - 0.026), mm(y + 0.196), pz));
  add(beam([px, mm(y + 0.16), pz], [mm(px - 0.03), mm(y + 0.196), pz], 0.005, '#3a2c20'));
  add(box(0.0016, 0.05, 0.0016, '#c9a86a', mm(px - 0.05), mm(y + 0.17), pz, FLAT));
  add(P(G.tor(0.009, 0.0018, 3, 8), '#c9a86a', mm(px - 0.05), mm(y + 0.134), pz, { s: [1, 1.3, 1], noCast: true }));
  add(...gullParts(mm(px - 0.002), mm(y + 0.2), pz, 0.8));
  // lanterns on the rail posts
  for (const x of [-w / 2 + 0.004, w / 2 - 0.004]) add(box(0.01, 0.014, 0.01, '#ffd98a', mm(x), mm(y + 0.042), mm(d - 0.004)));
  return g;
}
grStiltPub.level = 'water';

/**
 * The foreshore at low tide below a river wall, along X, `length` long, from the wall (z = 0) out
 * `depth` toward +z where it meets the water: mud with banks of shingle on it, the ribs of an old
 * boat, a chain to a ring in the wall, old bottles and clay pipes, a heron fishing at the edge,
 * and, at `stairs` (x) if given, the stone river stairs down from the bank. Afloat (water level).
 */
export function grForeshore({ length = 1.4, depth = 0.13, stairs = null, seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 31 + 3);
  const top = 0.012;
  add(P(tris(`gr-shore|${length}|${depth}`, (() => {
    const L = length / 2;
    const a = [-L, top, 0], b = [L, top, 0], c = [L, 0.001, depth], e = [-L, 0.001, depth];
    return [a, c, b, a, e, c, a, [-L, 0.001, depth], [-L, -0.02, depth], b, [L, -0.02, depth], c];
  })()), '#8a7a62', 0, 0, 0));
  // shingle banks: low flattened lumps
  for (let i = 0; i < Math.round(length * 9); i++) {
    const x = mm(-length / 2 + 0.03 + Q() * (length - 0.06));
    const z = mm(0.015 + Q() * (depth - 0.04));
    add(P(G.ico(1, 0), pick(Q, ['#b8a98c', '#a89a80', '#c9bba0', '#9a8c74']), x, mm(top * (1 - z / depth) + 0.001), z, { s: [mm(0.02 + Q() * 0.03), 0.004, mm(0.012 + Q() * 0.015)], r: [0, Q() * 3, 0], noCast: true }));
  }
  // the ribs of an old boat sunk in the mud
  const rx = mm(-length / 2 + 0.12 + Q() * 0.1);
  for (let i = 0; i < 5; i++) add(P(G.tor(0.022, 0.0025, 3, 8, Math.PI), '#4a3a2c', mm(rx + i * 0.018), 0.004, 0.07, { r: [0, RIGHT, 0], s: [1, 0.8, 1] }));
  add(box(0.09, 0.004, 0.006, '#4a3a2c', mm(rx + 0.036), 0.006, 0.07));
  // the chain to the ring, bottles, pipes, a lost boot
  add(P(G.tor(0.006, 0.0015, 3, 8), K.iron, mm(length / 2 - 0.2), 0.05, 0.002, { noCast: true }));
  for (let i = 0; i < 6; i++) add(P(G.tor(0.004, 0.0012, 3, 6), '#5a4a40', mm(length / 2 - 0.2 + (i % 2) * 0.002), mm(0.045 - i * 0.008), mm(0.004 + i * 0.004), { r: [i % 2 ? RIGHT : 0, 0, 0], noCast: true }));
  for (let i = 0; i < 7; i++) {
    const x = mm(-length / 2 + 0.05 + Q() * (length - 0.1));
    const z = mm(0.02 + Q() * (depth - 0.05));
    if (i % 2) add(P(G.cyl(0.003, 0.003, 0.012, 5), pick(Q, ['#3f8a4a', '#2f5a3a', '#7a4a2a']), x, 0.008, z, { r: [RIGHT, Q() * 3, 0], noCast: true }));
    else add(P(G.cyl(0.0012, 0.0012, 0.014, 3), '#f4efe2', x, 0.008, z, { r: [RIGHT, Q() * 3, 0], noCast: true }), ball(0.003, '#f4efe2', mm(x + 0.007), 0.009, z, FLAT, 4, 3));
  }
  add(P(G.box(0.014, 0.012, 0.024), '#2a2420', mm(length / 2 - 0.36), 0.012, 0.05, { r: [0.2, 0.5, 0.1] }));
  // the heron at the water's edge, very still
  const hx = mm(length / 2 - 0.08);
  for (const e of [-1, 1]) add(box(0.0018, 0.04, 0.0018, '#d8b04a', hx, 0.02, mm(depth - 0.01 + e * 0.003), FLAT));
  add(P(G.sph(1, 6, 5), '#9aa4ae', hx, 0.05, mm(depth - 0.01), { s: [0.01, 0.012, 0.018], r: [0.3, 0, 0] }));
  add(P(G.cyl(0.003, 0.004, 0.03, 5), '#e8ecef', hx, 0.072, mm(depth - 0.006), { r: [-0.3, 0, 0] }), ball(0.006, '#e8ecef', hx, 0.088, mm(depth - 0.002), FLAT));
  add(P(G.cone(0.002, 0.016, 4), '#d8b04a', hx, 0.088, mm(depth + 0.008), { r: [RIGHT, 0, 0], noCast: true }), box(0.002, 0.002, 0.014, '#26252e', hx, 0.094, mm(depth - 0.008), FLAT));
  // the river stairs: worn stone steps down the wall, a rail of iron
  if (stairs != null) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const sy = mm(0.076 - ((i + 1) / n) * (0.076 - top));
      add(blk(0.06, mm(sy + 0.02), 0.014, i % 2 ? '#b9b2a4' : '#a9a294', stairs, -0.02, mm(0.007 + i * 0.013)));
    }
    add(blk(0.008, 0.09, mm(n * 0.013), '#8e8678', mm(stairs + 0.034), -0.02, mm((n * 0.013) / 2)));
    add(beam([mm(stairs - 0.028), 0.1, 0.002], [mm(stairs - 0.028), 0.04, mm(n * 0.013)], 0.002, K.iron));
  }
  return g;
}
grForeshore.level = 'water';

/** A hundred oranges as one mesh: each a little twenty-sided ball, moved by rewriting its corners. */
function orangeCloud(n, r) {
  const unit = new THREE.IcosahedronGeometry(r, 0);
  const base = unit.getAttribute('position').array;
  const per = base.length;
  const pos = new Float32Array(per * n);
  const nor = new Float32Array(per * n);
  unit.computeVertexNormals();
  const un = unit.getAttribute('normal').array;
  for (let i = 0; i < n; i++) nor.set(un, i * per);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -0.4), 1.2);
  const mesh = ghost(live(P(geom, '#ff9a1f', 0, 0, 0, FLAT)));
  mesh.frustumCulled = false;
  /** Puts orange i at (x, y, z), `s` its size (0 hides it). */
  mesh.userData.put = (i, x, y, z, s) => {
    const o = i * per;
    for (let k = 0; k < per; k += 3) {
      pos[o + k] = x + base[k] * s;
      pos[o + k + 1] = y + base[k + 1] * s;
      pos[o + k + 2] = z + base[k + 2] * s;
    }
  };
  mesh.userData.done = () => {
    geom.getAttribute('position').needsUpdate = true;
  };
  return mesh;
}

/** Where a thing moving along `pts` ([x, y, z, seconds to get there from the one before]) is at time t; returns false past the end. */
function legs(pts, t, out) {
  let s = t;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay, az] = pts[i - 1];
    const [bx, by, bz, dt] = pts[i];
    if (s <= dt) {
      const u = dt > 0 ? s / dt : 1;
      out[0] = lerp(ax, bx, u);
      out[1] = lerp(ay, by, u);
      out[2] = lerp(az, bz, u);
      out[3] = i;
      out[4] = u;
      return true;
    }
    s -= dt;
  }
  const last = pts[pts.length - 1];
  out[0] = last[0];
  out[1] = last[1];
  out[2] = last[2];
  out[3] = pts.length;
  out[4] = s;
  return false;
}

/**
 * For face L, at its centre and turned as WAP.rot says: a crate of oranges is hoisted from the
 * quay up the face of the hoist warehouse; the docker at the loophole reaches for it with his
 * hook, and the rope slips. The crate drops back onto the quay and bursts, and a hundred oranges
 * go everywhere: off the edge of the quay and down the river stairs onto the foreshore, into the
 * river, and away downstream bobbing. The docker clutches his head; the mudlarks on the
 * foreshore look up, then jump for joy, and one holds an orange high. Later a new crate is let
 * down on the rope to where the first one stood. Every 24 seconds.
 */
export function grOrangeScene({ every = 24 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const T0 = 0.4;
  const N = 100;
  const R = 0.0068;
  const X = WAP.x;
  const Z = mm(WAP.front + WAP.out);
  const W = WHARF.water;
  const crate = live(fuse('gr-orangecrate', () => crateParts(0.05, 0, 0, 0)));
  const rope = live(P(G.box(0.0018, 1, 0.0018), '#c9a86a', 0, 0, 0, FLAT));
  const hook = live(P(G.tor(0.005, 0.0015, 3, 8, Math.PI * 1.5), K.iron, 0, 0, 0, FLAT));
  const planks = burst('gr-planks', ['#c99a5a', '#9a6e3a', '#c99a5a', '#b8894a', '#9a6e3a', '#c99a5a', '#e8742a', '#c99a5a'], 0.3);
  const dust = burst('gr-dust', ['#e9dcc2', '#d8c9aa', '#efe4cf', '#e9dcc2', '#d8c9aa'], 0.4);
  const oranges = orangeCloud(N, R);
  add(crate, rope, hook, planks, dust, oranges);
  // the docker in the top loophole but two, his hook on a pole
  const docker = live(fuse('gr-docker', () => [
    ...personParts('#3a4a6a', { head: SKIN[1], hat: '#26252e' }),
    P(G.cyl(0.0018, 0.0018, 0.08, 3), '#6e4e32', 0.024, 0.09, 0.03, { r: [1.0, 0, 0], noCast: true }),
  ]));
  add(docker);
  // the mudlarks on the foreshore: a man with a bucket, a woman with a sieve, a boy
  const mud = mm(WAP.mud);
  const larks = [
    [-0.22, -0.425, '#6a8a4a', null, 1], [0.0, -0.395, '#c9543a', '#ffcb47', 0.95], [0.17, -0.43, '#2f6fd0', '#d9262c', 0.72],
  ].map(([x, z, coat, hat, s], i) => {
    const f = live(fuse(`gr-lark${i}`, () => [
      ...personParts(coat, { head: SKIN[i % 3], hat }),
      ...(i === 0 ? [cyl(0.012, 0.01, 0.02, 7, '#8d93a8', 0.034, 0, 0.01)] : []),
      ...(i === 1 ? [P(G.cyl(0.02, 0.02, 0.004, 10), '#b8a07a', 0, 0.06, 0.034, { noCast: true })] : []),
      ...(i === 2 ? [box(0.004, 0.05, 0.004, '#9a6e3a', 0.03, 0.04, 0.0)] : []),
    ]));
    f.scale.setScalar(s);
    f.userData.home = [x, z];
    add(f);
    return f;
  });
  const held = live(ball(0.008, '#ff9a1f', 0, 0, 0, FLAT, 6, 4));
  add(held);
  // every orange's way: out of the burst, then off the quay's edge or along to the stairs and
  // down them, over the mud to the water, and away with the tide
  const ways = [];
  for (let i = 0; i < N; i++) {
    const a = dice(i * 3 + 1) * TAU;
    const r0 = 0.012 + dice(i * 3 + 2) * 0.05;
    const bx = X + Math.cos(a) * r0;
    const bz = clamp01((Z + Math.sin(a) * r0 * 0.6 - (WAP.front + 0.008)) / 0.08) * 0.08 + WAP.front + 0.008;
    const jit = (dice(i * 7 + 5) - 0.5) * 0.04;
    const y0 = R;
    const pts = [[X, 0.03, Z, 0], [bx, y0, bz, 0.25 + dice(i) * 0.15]];
    if (i % 5 < 2) {
      // straight off the edge of the quay and down onto the mud
      pts.push([bx + jit * 0.5, y0, WAP.bank - 0.004, (WAP.bank - bz) / 0.12 + 0.05]);
      pts.push([bx + jit, mud + R, WAP.bank + 0.03, 0.22]);
    } else {
      // along the quay to the stairs, and down them
      const sx = WAP.stairs + jit * 0.6;
      pts.push([sx, y0, mm(WAP.bank - 0.03 + jit * 0.3), Math.abs(sx - bx) / 0.16 + 0.1]);
      pts.push([sx, y0, WAP.bank, 0.15]);
      pts.push([sx + jit * 0.2, mud + R, WAP.bank + 0.09, 0.55]);
    }
    const last = pts[pts.length - 1];
    pts.push([last[0] + jit * 2, mud + R * 0.6, WAP.shore + 0.004, (WAP.shore - last[2]) / 0.09]);
    pts.push([last[0] + jit * 2 + 0.01, W + R * 0.3, WAP.shore + 0.03 + dice(i * 11) * 0.06, 0.4]);
    ways.push({ pts, delay: dice(i * 5 + 3) * 0.9, drift: 0.02 + dice(i * 13) * 0.02, gone: 15.5 + dice(i * 17) * 3 });
  }
  const at = [0, 0, 0, 0, 0];
  span(g, [[-0.6, -0.1, -0.7], [0.5, 0.45, -0.25]]);

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, T0, every);
    const on = c >= 0;
    const t = env.t || 0;
    // ---- the crate on its rope: up, the slip, the fall; a new one let down later
    let cy = 0;
    let swing = 0;
    let shown = true;
    if (on) {
      if (c < 0.6) cy = 0;
      else if (c < 3.6) cy = (WAP.sill - 0.006) * smooth((c - 0.6) / 3);
      else if (c < 4.15) {
        cy = WAP.sill - 0.006;
        swing = -0.012 * smooth((c - 3.6) / 0.5);
      } else if (c < 4.3) cy = WAP.sill - 0.006 - 0.02 * smooth((c - 4.15) / 0.15);
      else if (c < 4.75) {
        const u = (c - 4.3) / 0.45;
        cy = (WAP.sill - 0.026) * (1 - u * u);
        swing = -0.012 * (1 - u);
      } else if (c < 18) shown = false;
      else if (c < 20.5) cy = (WAP.sill - 0.006) * (1 - smooth((c - 18) / 2.5));
    }
    crate.visible = shown;
    crate.position.set(X, cy, Z + swing);
    crate.rotation.set(on && c > 4.15 && c < 4.75 ? (c - 4.15) * 0.9 : Math.sin(t * 1.3) * 0.02 * (cy > 0.01 ? 1 : 0), 0, 0);
    // the rope from the pulley down to the crate, or loose and swinging once it has let go
    const top = WAP.jib - 0.012;
    let end = shown ? cy + 0.058 : top - 0.07;
    if (on && c >= 4.3 && c < 18) end = top - 0.05 - 0.02 * Math.sin(t * 3);
    if (on && c >= 4.15 && c < 4.75) end = Math.max(end, top - 0.06);
    const len = Math.max(0.004, top - end);
    rope.scale.set(1, len, 1);
    rope.position.set(X, top - len / 2, Z + (shown ? swing : 0));
    hook.position.set(X, end - 0.004, Z + (shown ? swing : 0));
    // ---- the burst
    burstPose(planks, on ? (c - 4.75) / 0.9 : -1, X, 0.006, Z, { size: 0.09, height: 0.05, stay: true });
    if (on && c > 13) {
      const f = clamp01(1 - (c - 13) / 2);
      planks.visible = f > 0.01 && c < 18;
      planks.scale.multiplyScalar(Math.max(0.01, f));
    }
    if (!on || c > 18) planks.visible = false;
    burstPose(dust, on ? (c - 4.72) / 0.8 : -1, X, 0.01, Z, { size: 0.12, height: 0.04 });
    // ---- the oranges
    for (let i = 0; i < N; i++) {
      const w = ways[i];
      const k = on ? c - 4.75 - w.delay * (i % 5 < 2 ? 0.3 : 1) : -1;
      if (k < 0 || c > w.gone + 1.2) {
        oranges.userData.put(i, X, -0.5, Z, 0);
        continue;
      }
      const moving = legs(w.pts, k, at);
      let [x, y, z] = at;
      if (at[3] === 1) y += Math.sin(at[4] * Math.PI) * 0.035;
      if (!moving) {
        // afloat: carried off downstream, bobbing
        x += at[4] * w.drift;
        z += Math.sin(at[4] * 0.7 + i) * 0.01;
        y += Math.sin(t * 2.2 + i) * 0.0015;
      } else if (at[3] === w.pts.length - 3 && i % 5 >= 2) {
        // bumping down the steps
        y += Math.abs(Math.sin(at[4] * Math.PI * 6)) * 0.008;
      }
      // round the mudlarks' boots, never through them
      if (y < 0.03) {
        for (const f of larks) {
          const [hx, hz] = f.userData.home;
          const dx = x - hx;
          const dz = z - hz;
          const dd = Math.hypot(dx, dz);
          const room = (f === larks[0] ? 0.05 : 0.034) * f.scale.x + R; // the first one's bucket too
          if (dd < room) {
            const k2 = dd > 1e-4 ? room / dd : 1;
            x = hx + (dd > 1e-4 ? dx * k2 : room);
            z = hz + dz * (dd > 1e-4 ? k2 : 0);
          }
        }
      }
      const sz = c > w.gone ? clamp01(1 - (c - w.gone) / 1.2) : 1;
      oranges.userData.put(i, x, y, z, sz);
    }
    oranges.userData.done();
    // ---- the docker: leans out with his hook, then clutches his head
    const lean = on ? 0.35 * hump(c, 3.2, 4.6) : 0;
    const woe = on ? hump(c, 4.4, 8.5) : 0;
    docker.position.set(X + 0.04, WAP.sill, WAP.front - 0.014);
    docker.rotation.set(lean - woe * 0.25, -0.5 + Math.sin(t * 9) * 0.15 * woe, Math.sin(t * 7) * 0.08 * woe);
    // ---- the mudlarks: combing the mud, then up, then jumping, one with an orange held high
    larks.forEach((f, i) => {
      const [hx, hz] = f.userData.home;
      const look = on ? clamp01((c - 5 - i * 0.2) / 0.5) * (1 - clamp01((c - 13 - i * 0.4) / 1)) : 0;
      const joy = on ? hump(c, 6.8 + i * 0.25, 11 + i * 0.3) : 0;
      const stoop = 0.45 * (1 - look) + 0.05 * Math.sin(t * 0.8 + i);
      f.position.set(hx + Math.sin(t * 0.3 + i * 2) * 0.006 * (1 - look), mud + Math.abs(Math.sin(t * 10 + i)) * 0.022 * joy, hz);
      f.rotation.set(stoop, lerp(Math.sin(t * 0.25 + i) * 0.6, Math.PI - 0.3 + i * 0.3, look), Math.sin(t * 10 + i) * 0.15 * joy);
    });
    const hold = on && c > 8 && c < 13.5;
    held.visible = hold;
    if (hold) {
      const f = larks[1];
      held.position.set(f.position.x + 0.01, f.position.y + 0.19 * 0.95 + Math.sin(t * 6) * 0.004, f.position.z);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the plazas of Canary Wharf (face B)

/** Somebody sitting on the ground or a ledge at y, facing `turn`: a short body, head, legs out in front. */
function sitter(coat, x, y, z, turn = 0, { head = SKIN[0], legs = '#2a2f3c', hair = null } = {}) {
  const s = group(x, y, z);
  s.rotation.y = turn;
  s.add(P(G.cyl(0.02, 0.027, 0.056, 6), coat, 0, 0.028, 0), P(G.sph(0.027, 6, 5), head, 0, 0.078, 0));
  s.add(box(0.034, 0.012, 0.05, legs, 0, 0.006, 0.026));
  if (hair) s.add(P(G.sph(0.028, 6, 4), hair, 0, 0.086, -0.004, { s: [1, 0.6, 1], noCast: true }));
  return s;
}

/**
 * A pocket lawn at lunchtime, `w` by `d`: office workers on the grass in their shirtsleeves with
 * lanyards, sandwiches and a salad box, one flat on his back with his tie over his face, one
 * on the phone; a pigeon closing in on the crumbs.
 */
export function grLunchLawn({ w = 0.26, d = 0.12 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(G.cyl(1, 1, 0.008, 16), '#7fcf6a', 0, 0.004, 0, { s: [w / 2, 1, d / 2] }));
  add(P(G.cyl(1, 1, 0.006, 16), '#c9c0ae', 0, 0.003, 0, { s: [w / 2 + 0.008, 1, d / 2 + 0.008], noCast: true }));
  add(sitter('#f4f6fa', -0.08, 0.008, 0.005, 0.5, { head: SKIN[1], hair: '#3a2418' }));
  add(sitter('#bcd4f0', -0.035, 0.008, -0.02, -0.4, { head: SKIN[0], legs: '#4a4f5c', hair: '#c9a060' }));
  add(sitter('#ffd0dc', 0.07, 0.008, 0.02, 2.6, { head: SKIN[2], legs: '#26252e', hair: '#1a1a1e' }));
  // lanyards
  for (const [x, z] of [[-0.08, 0.025], [-0.035, 0.0]]) add(box(0.012, 0.016, 0.002, '#d9262c', x, 0.05, z, FLAT));
  // a picnic between them: sandwich triangles, a salad box, a can, a cup
  add(box(0.03, 0.002, 0.024, '#fffaf0', -0.055, 0.01, 0.04, FLAT));
  add(P(G.cone(0.008, 0.004, 3), '#f2d9a0', -0.062, 0.013, 0.04, { r: [RIGHT, 0, 0], noCast: true }), P(G.cone(0.008, 0.004, 3), '#f2d9a0', -0.048, 0.013, 0.044, { r: [RIGHT, 1, 0], noCast: true }));
  add(box(0.018, 0.008, 0.012, '#9ad97e', 0.035, 0.012, 0.035), cyl(0.004, 0.004, 0.012, 6, '#d9262c', 0.05, 0.008, 0.04, FLAT), cyl(0.005, 0.004, 0.012, 6, K.white, -0.01, 0.008, 0.04, FLAT));
  // the one asleep on his back, tie over his face
  const nap = group(0.08, 0.012, -0.035);
  nap.rotation.set(0, 0.3, 0);
  nap.add(P(G.cyl(0.02, 0.026, 0.07, 6), '#f4f6fa', -0.035, 0.012, 0, { r: [0, 0, RIGHT] }), P(G.sph(0.026, 6, 5), SKIN[0], 0.02, 0.014, 0));
  nap.add(box(0.03, 0.003, 0.008, '#2f6fd0', 0.012, 0.03, 0, FLAT), box(0.05, 0.01, 0.026, '#2a2f3c', -0.09, 0.008, 0));
  add(nap);
  // the pigeon
  add(P(G.sph(1, 5, 4), '#8d93a8', -0.02, 0.016, 0.06, { s: [0.008, 0.008, 0.011], r: [0, -0.6, 0] }), ball(0.005, '#a9afc2', -0.026, 0.026, 0.052, FLAT));
  return g;
}

/**
 * A coffee kiosk on the plaza, its hatch to +z under a striped awning: the espresso machine
 * gleaming, the barista, a blackboard (blank), cups stacked; a queue of three stretching off
 * toward +x, the last of them with a dachshund who has sat down.
 */
export function grCoffeeKiosk() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.09, 0.1, 0.07, '#2f6b4a', 0, 0, 0));
  add(blk(0.1, 0.008, 0.08, '#e9e4da', 0, 0.1, 0));
  add(box(0.07, 0.04, 0.004, K.night, 0, 0.065, 0.034, FLAT));
  add(box(0.08, 0.006, 0.02, '#c9a86a', 0, 0.045, 0.042));
  // awning in stripes
  for (let i = 0; i < 6; i++) add(box(0.0155, 0.003, 0.03, i % 2 ? '#fffaf0' : '#d9262c', mm(-0.039 + i * 0.0156), 0.096, 0.048, { r: [0.35, 0, 0], noCast: true }));
  // machine, cups, barista's head, the blank board on an easel
  add(box(0.024, 0.016, 0.014, '#d4dbe6', -0.018, 0.056, 0.03, FLAT), ball(0.012, SKIN[1], 0.016, 0.072, 0.02, FLAT));
  for (let i = 0; i < 3; i++) add(cyl(0.004, 0.003, 0.006, 6, K.white, mm(0.022 + i * 0.008), 0.048, 0.044, FLAT));
  add(box(0.03, 0.04, 0.003, '#2a2a30', -0.06, 0.03, 0.05, { r: [-0.2, 0.3, 0] }), box(0.034, 0.044, 0.002, '#b8894a', -0.06, 0.03, 0.0485, { r: [-0.2, 0.3, 0], noCast: true }));
  // the queue
  add(...personParts('#ff8fb0', { head: SKIN[0], x: 0.02, z: 0.075 }));
  add(...personParts('#3a4a6a', { head: SKIN[2], x: 0.075, z: 0.085 }));
  add(...personParts('#c9a24a', { head: SKIN[1], hat: '#2f6b4a', x: 0.13, z: 0.09 }));
  add(P(G.sph(1, 6, 4), '#8a4a2a', 0.165, 0.012, 0.095, { s: [0.022, 0.009, 0.008] }), ball(0.007, '#8a4a2a', 0.186, 0.022, 0.095, FLAT), box(0.002, 0.03, 0.002, '#d9262c', 0.15, 0.03, 0.093, FLAT));
  return g;
}

/**
 * A sculpture on the plaza: a great tilted ring of red steel balanced on its edge on a granite
 * plinth, a smaller ring of brass turning inside it the other way; a pigeon sits on the top, and a
 * child stands with her arms out pretending to hold it up.
 */
export function grSculpture() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.09, 0.016, 0.09, '#9aa0a8', 0, 0, 0));
  add(P(G.tor(0.06, 0.008, 6, 20), '#d9262c', 0, 0.075, 0, { r: [0, 0.4, 0.18] }));
  add(P(G.tor(0.034, 0.005, 5, 16), '#d8b04a', 0, 0.075, 0, { r: [RIGHT, 0.9, 0] }));
  add(P(G.sph(1, 5, 4), '#8d93a8', 0.008, 0.144, 0, { s: [0.007, 0.007, 0.01] }), ball(0.004, '#a9afc2', 0.008, 0.151, 0.007, FLAT));
  // the child, arms up
  add(...personParts('#ffcb47', { head: SKIN[2], x: 0.075, z: 0.05 }).map((m) => { m.scale.setScalar(0.62); m.position.set(0.075, m.position.y * 0.62, 0.05); return m; }));
  for (const e of [-1, 1]) add(box(0.004, 0.03, 0.004, '#ffcb47', mm(0.075 + e * 0.014), 0.09, 0.05, { r: [0, 0, e * 0.4], noCast: true }));
  return g;
}

/**
 * A row of hire bikes in their docks along X, fronts to +z: steel posts, five bikes with
 * baskets and fat tyres, one dock empty, and a woman wheeling the sixth bike out.
 */
export function grBikeRack({ n = 6 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const step = 0.036;
  add(box(mm(n * step + 0.01), 0.004, 0.012, '#9aa0a8', 0, 0.002, -0.03, FLAT));
  const bike = (x, z, turn) => {
    const b = group(x, 0, z);
    b.rotation.y = turn;
    for (const e of [-1, 1]) b.add(P(G.tor(0.013, 0.0022, 3, 10), '#26252e', 0, 0.014, mm(e * 0.022), { r: [0, RIGHT, 0] }));
    b.add(beam([0, 0.016, -0.022], [0, 0.034, 0.004], 0.003, '#d8dde6'), beam([0, 0.034, 0.004], [0, 0.016, 0.022], 0.003, '#d8dde6'));
    b.add(beam([0, 0.016, -0.004], [0, 0.04, -0.01], 0.003, '#d8dde6'), box(0.006, 0.004, 0.012, '#26252e', 0, 0.043, -0.01, FLAT));
    b.add(box(0.026, 0.003, 0.003, '#26252e', 0, 0.044, 0.018, FLAT), box(0.014, 0.01, 0.012, '#d8dde6', 0, 0.036, 0.03));
    return b;
  };
  for (let i = 0; i < n; i++) {
    const x = mm(-(n - 1) * step / 2 + i * step);
    add(box(0.006, 0.03, 0.006, '#5a6070', x, 0.015, -0.03));
    if (i === 2 || i === n - 1) continue;
    add(bike(x, 0.0, 0));
  }
  // the one being wheeled away
  const ox = mm((n - 1) * step / 2 + 0.05);
  add(bike(ox, 0.05, 0.5));
  add(...personParts('#7a5cc9', { head: SKIN[1], hat: '#ffcb47', x: mm(ox - 0.03), z: 0.035 }));
  return g;
}

/**
 * A bench on the plaza with a man working on his laptop at it, the screen glowing, his coffee
 * beside him and his briefcase at his feet; a pigeon at the other end watching the screen.
 */
export function grLaptopBench() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.11, 0.004, 0.032, '#8a6440', 0, 0.026, 0), box(0.11, 0.02, 0.004, '#8a6440', 0, 0.042, -0.016));
  for (const e of [-1, 1]) add(blk(0.004, 0.026, 0.03, '#3a3440', mm(e * 0.05), 0, 0));
  add(sitter('#2a3a5c', -0.02, 0.03, -0.002, 0, { head: SKIN[0], legs: '#2a3a5c', hair: '#6a4a2a' }));
  add(box(0.034, 0.002, 0.022, '#c9ced8', -0.02, 0.05, 0.03, FLAT));
  add(box(0.034, 0.022, 0.002, '#c9ced8', -0.02, 0.061, 0.02, { r: [-0.25, 0, 0] }), box(0.03, 0.018, 0.001, '#bfe6ff', -0.02, 0.061, 0.0215, { r: [-0.25, 0, 0], noCast: true }));
  add(cyl(0.005, 0.004, 0.012, 6, K.white, 0.018, 0.03, 0.004, FLAT));
  add(blk(0.03, 0.022, 0.008, '#4a2e24', -0.03, 0, 0.034));
  add(P(G.sph(1, 5, 4), '#8d93a8', 0.042, 0.038, 0, { s: [0.007, 0.007, 0.01], r: [0, -1.2, 0] }), ball(0.004, '#a9afc2', 0.034, 0.046, 0.002, FLAT));
  return g;
}

/**
 * Three planters of timber on the plaza in a staggered row, each a different size and tree: a
 * round little hornbeam, a slim column of yew, and three white birch stems; somebody sits on the
 * edge of the big one with an ice cream.
 */
export function grPlanters() {
  const g = group();
  const add = (...m) => g.add(...m);
  const tub = (x, z, s) => add(blk(s, 0.03, s, '#8a6440', x, 0, z), blk(mm(s - 0.008), 0.032, mm(s - 0.008), '#5a4030', x, 0, z));
  tub(-0.1, 0, 0.06);
  add(cyl(0.004, 0.005, 0.05, 5, '#6a4a32', -0.1, 0.03, 0), P(G.ico(0.03, 1), '#4faa5a', -0.1, 0.1, 0));
  tub(0.0, 0.03, 0.045);
  add(P(G.cone(0.018, 0.1, 6), '#2f6b4a', 0.0, 0.082, 0.03));
  tub(0.1, -0.01, 0.07);
  for (const [dx, dz, h] of [[-0.012, 0.0, 0.11], [0.01, 0.01, 0.095], [0.004, -0.014, 0.12]]) add(cyl(0.003, 0.004, h, 5, '#f4f0e6', mm(0.1 + dx), 0.03, mm(-0.01 + dz)));
  add(P(G.ico(0.032, 0), '#9ad97e', 0.104, 0.13, -0.01, { s: [1, 1.3, 1] }));
  // the ice cream on the edge of the big tub
  add(sitter('#2fb8a8', 0.1, 0.032, 0.045, 0.2, { head: SKIN[2], hair: '#1a1a1e' }));
  add(P(G.cone(0.005, 0.012, 5), '#d8b04a', 0.118, 0.085, 0.07, { r: [Math.PI, 0, 0], noCast: true }), ball(0.006, '#ffb0c8', 0.118, 0.094, 0.07, FLAT));
  return g;
}

/**
 * A man at the dock's edge feeding the ducks, front (and the water) toward +z: his paper bag, a
 * scatter of crumbs on the water, a mallard, his mate and a duckling rushing in, and a coot that
 * has got there first. The ducks are on the water, `drop` below the quay.
 */
export function grDuckFeeder({ drop = 0.076 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  add(...personParts('#8a6a4a', { head: SKIN[0], hat: '#4a4f5c', z: -0.01 }));
  add(box(0.012, 0.016, 0.01, '#d8c79a', 0.026, 0.07, 0.014), box(0.004, 0.004, 0.024, SKIN[0], 0.024, 0.09, 0.02, FLAT));
  const water = group(0, -drop, 0);
  water.add(...duckParts('#7a5a3a', 0.0, 0.08, 0.5), ...duckParts('#5a6a4a', 0.05, 0.1, 0.55), ...duckParts('#9a7a4a', -0.04, 0.11, 0.3));
  water.add(P(G.sph(1, 6, 4), '#26252e', -0.03, 0.01, 0.06, { s: [0.014, 0.01, 0.012] }), ball(0.007, '#26252e', -0.02, 0.022, 0.056, FLAT), box(0.005, 0.004, 0.004, K.white, -0.013, 0.022, 0.054, FLAT));
  for (let i = 0; i < 8; i++) water.add(box(0.004, 0.002, 0.004, '#f2e6c8', mm(-0.04 + dice(i) * 0.09), 0.002, mm(0.05 + dice(i + 9) * 0.07), FLAT));
  add(water);
  return g;
}
