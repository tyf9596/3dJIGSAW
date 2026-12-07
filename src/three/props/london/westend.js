// London: the West End, faces T (Covent Garden), F (Theatreland & Chinatown) and D (Trafalgar
// Square). Props are built the way docs/modelling.md says; see docs/london.md for what belongs here
// and docs/london-workers.md ("we") for the brief. The faces are laid out in
// tools/city/london_faces/we.py.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z. The little scenes are written in their face's own coordinates (placed at the face centre).
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, frustum, archWall, turned, squareDome, bar, ridgeRoof, column, railing, warp, openings, cornice } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, lerp, dice, STILL,
  flight, burst, burstPose, dogParts,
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
const cone = (r, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cone(mm(r), mm(h), seg), c, x, y + h / 2, z, o);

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

/** The West End's colours. */
const W = {
  // Covent Garden: warm stucco and granite, dark green iron, slate
  stone: '#f3e5c8', stoneShade: '#dfcca8', stoneDark: '#c2ab84', granite: '#d9c9bb', graniteDark: '#b9a798',
  slate: '#66778f', slateDark: '#51607a', iron: '#2f6b5a', ironDark: '#23503f',
  brick: '#c9714f', brickDark: '#a85a3e', brickPale: '#d99a72',
  // Portland stone for the square, and its bronze
  portland: '#f6eedc', portlandShade: '#e2d5ba', portlandDark: '#c5b493', bronze: '#4c7f6c', bronzeDark: '#34604f',
  lionBronze: '#5a6f62', lionDark: '#425449',
  // theatre and Chinatown
  plum: '#7a2f45', plumDark: '#5c2134', cherry: '#d42a35', cherryDark: '#a01c28', jade: '#2f9a78', jadeDark: '#20765b',
  goldLeaf: '#ffc93c', terracotta: '#e08a63', terracottaDark: '#c46e4a',
  window: '#3b4f7c', night: '#2b2838', door: '#7a3f2c', white: '#fffaf0', black: '#26252e', cream: '#fff1d6',
  leaf: '#3fb85a', leafDark: '#2a9a4c', water: '#7fd0ee',
  pink: '#ff8fb0', yellow: '#ffcb47', orange: '#f08a3c', violet: '#8f6fd0', blue: '#2f6fd0', teal: '#2fb8a8', red: '#d9262c',
};
const COATS = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#1f3f7a', '#8a6a4a'];
const FLOWERS = ['#ff5d8f', '#ffd24d', '#fffaf0', '#b594ff', '#ff8a3c', '#ff4d5e', '#f9a8ff'];
const glass = () => mat('#a9e3f3', { emissive: '#6cc8e0', emissiveIntensity: 0.28 });
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const bulb = () => glow('#fff4c8', '#ffd25a', 1.1);
const flame = () => glow('#ffb347', '#ff7a1a', 1.4);
const flameCore = () => glow('#fff2a0', '#ffd23a', 1.6);
const lanternRed = () => glow('#ff3b3b', '#e0141e', 0.55);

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

/**
 * A wall front in XY with openings: `w` wide about x = 0, from y = 0 up to `h`, `depth` thick
 * toward +z. Holes are [x, y, width, height, kind]: 0 square, 1 round arch, 2 round (y its lowest
 * point), 5 a half-round lunette (y its springing line). `crown` is the top edge as [x, y] points
 * from right to left.
 */
function holed(w, h, depth, holes = [], crown = null, arc = 6) {
  return geo(`weHoled|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(w / 2, h);
    if (crown) for (const [x, y] of crown) s.lineTo(x, y);
    s.lineTo(-w / 2, h);
    s.closePath();
    for (const [x, y, wide, tall, kind] of holes) {
      const r = wide / 2;
      const p = new THREE.Path();
      if (kind === 2) {
        const n = arc * 2;
        p.moveTo(x + r, y + r);
        for (let i = 1; i < n; i++) {
          const a = (i / n) * TAU;
          p.lineTo(x + Math.cos(a) * r, y + r + Math.sin(a) * r);
        }
      } else if (kind === 5) {
        p.moveTo(x - r, y);
        for (let i = 1; i < arc * 2; i++) {
          const a = Math.PI * (1 - i / (arc * 2));
          p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        }
        p.lineTo(x + r, y);
      } else {
        p.moveTo(x - r, y);
        p.lineTo(x - r, y + tall);
        if (kind === 1) {
          for (let i = 1; i < arc; i++) {
            const a = Math.PI * (1 - i / arc);
            p.lineTo(x + Math.cos(a) * r, y + tall + Math.sin(a) * r);
          }
        }
        p.lineTo(x + r, y + tall);
        p.lineTo(x + r, y);
      }
      p.closePath();
      s.holes.push(p);
    }
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 });
  });
}

/**
 * A wall skin with its openings and the dark behind them, for a frame whose z = 0 is the face of
 * the wall and whose +z points out of it.
 */
function skin(w, h, holes, color, { t = 0.008, dark = W.window, crown = null, x = 0, y = 0, arc = 6 } = {}) {
  return [
    P(holed(mm(w), mm(h), t, holes, crown, arc), color, x, y, -t),
    box(w - 0.006, h - 0.006, 0.003, dark, x, y + h / 2, -t - 0.003, FLAT),
  ];
}

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out from the centre. */
function sideOf(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

/** Holes for `n` bays `pitch` apart about x = 0: `make(x, i)` gives the holes of one bay. */
const bays = (n, pitch, make) => Array.from({ length: n }, (_, i) => make(mm((i - (n - 1) / 2) * pitch), i)).flat();

/** A Tuscan column standing on y at (x, z), granite. */
const tuscan = (h, r, color, x, y, z, seg = 6) => column(mm(h), mm(r), color, { x, y, z, seg });

/** A pediment: a low triangular prism `w` wide, `h` high and `d` deep, its foot on y, facing +z. */
function pediment(w, h, d, color) {
  return geo(`wePed|${w}|${h}|${d}`, () => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0);
    s.lineTo(w / 2, 0);
    s.lineTo(0, h);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
    g.translate(0, 0, -d / 2);
    return g;
  });
}

/** A hanging basket of flowers, its hook at (x, y, z). */
function basketParts(x, y, z, tint) {
  return [
    box(0.002, 0.012, 0.002, W.ironDark, x, y - 0.006, z, FLAT),
    ball(0.015, W.leaf, x, y - 0.02, z, FLAT, 5, 3),
    ball(0.009, tint, x + 0.004, y - 0.016, z + 0.006, FLAT, 5, 3),
  ];
}

/**
 * An arched iron frame round a half-round of glass, standing in XY on y = 0, facing +z: the
 * springing at y = 0, radius `r`, pushed up by `lift`, with `n` radial bars from the hub.
 */
function fanParts(r, lift, n, iron, t = 0.006) {
  const R = mm(r + 0.006);
  const crown = [];
  for (let i = 1; i < 10; i++) {
    const a = (i / 10) * Math.PI;
    crown.push([mm(Math.cos(a) * R), mm(Math.sin(a) * R)]);
  }
  const parts = [
    P(holed(mm(R * 2), 0.001, t, [[0, 0.002, mm(r * 2 - 0.004), 0, 5]], crown, 8), iron, 0, 0, 0, { s: [1, lift, 1] }),
    P(G.cyl(mm(r), mm(r), 0.003, 10, Math.PI), glass(), 0, 0, 0.001, { r: [RIGHT, RIGHT, 0], s: [lift, 1, 1], noCast: true }),
  ];
  for (let i = 1; i < n; i++) {
    const a = (i / n) * Math.PI;
    parts.push(beam([0, 0, t - 0.001], [Math.cos(a) * r, Math.sin(a) * r * lift, t - 0.001], 0.0028, iron, FLAT));
  }
  return parts;
}

// ================================================================ T: Covent Garden

/**
 * The market hall of Covent Garden, long along X: an outer range of shops behind a granite
 * colonnade on each long side, two halls under glass barrel vaults with iron ribs, and a raised
 * middle range with its own glazed lantern; at each end a portico of two tall columns under a
 * pediment, glass lunettes over the hall ends, corner pavilions with urns. Flower baskets hang
 * along the colonnades and pigeons sit on the ridge. About 1.0 x 0.5, 0.36 tall.
 */
export function weMarketHall() {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = 0.96; // length along X
  const R = 0.1; // depth of each outer range
  const H = 0.11; // depth of each glass hall
  const M = 0.08; // depth of the middle range
  const D = R * 2 + H * 2 + M; // 0.48
  const zN = -D / 2 + R / 2; // the north range's middle
  const zS = D / 2 - R / 2;
  const zHN = -M / 2 - H / 2; // the north hall's middle
  const zHS = M / 2 + H / 2;
  const B = 0.014; // the plinth
  const COL = 0.112; // the colonnade's height
  const UPPER = 0.07; // the upper storey of the ranges
  const TOP = B + COL + UPPER; // eaves of the outer ranges
  const nCols = 8;
  const pitch = mm((L - 0.2) / (nCols - 1));
  const SHOPS = [W.jade, W.cherry, '#2f5fa8', W.yellow, W.plum, '#f08a3c', W.jadeDark, '#e85a8a', '#1f3f7a', W.cherryDark];

  // ---- the plinth and its step
  add(blk(L + 0.05, B * 0.5, D + 0.05, W.graniteDark, 0, 0, 0));
  add(blk(L + 0.03, B * 0.5, D + 0.03, W.granite, 0, B * 0.5, 0));

  // ---- the outer ranges: a row of little shops behind the colonnade, the upper storey, slates
  for (const side of [-1, 1]) {
    const zc = side < 0 ? zN : zS;
    const outer = zc + side * R / 2; // the outer face line
    const wall = zc + side * (R / 2 - 0.03); // the shop wall, set back behind the columns
    add(blk(L - 0.04, COL + UPPER, R - 0.03, W.stoneShade, 0, B, zc - side * 0.015));
    for (let i = 0; i < nCols - 1; i++) {
      const x = mm((i + 0.5 - (nCols - 1) / 2) * pitch);
      const tint = SHOPS[(i * 3 + (side > 0 ? 5 : 0)) % SHOPS.length];
      add(blk(pitch - 0.016, COL - 0.012, 0.006, tint, x, B, wall + side * 0.003)); // the shopfront's frame
      add(blk(pitch - 0.03, 0.056, 0.004, glass(), x - 0.008, B + 0.024, wall + side * 0.007, FLAT)); // its window
      add(blk(0.018, 0.064, 0.004, W.night, x + mm(pitch / 2 - 0.022), B, wall + side * 0.007, FLAT)); // its door
      add(blk(pitch - 0.02, 0.014, 0.006, W.night, x, B + COL - 0.036, wall + side * 0.006, FLAT)); // the fascia board
      // the shop's wares out under the colonnade: crates of fruit, a rail of scarves or a pot of flowers
      const ware = (i + (side > 0 ? 1 : 0)) % 3;
      const wz = wall + side * 0.026;
      if (ware === 0) {
        add(blk(0.03, 0.016, 0.018, W.door, x - 0.01, B, wz));
        add(blk(0.026, 0.006, 0.014, [W.orange, W.red, '#7ed65a'][i % 3], x - 0.01, B + 0.016, wz, FLAT)); // heaped with fruit
        add(ball(0.007, [W.red, '#7ed65a', W.orange][i % 3], x - 0.004, B + 0.023, wz, FLAT, 5, 3));
      } else if (ware === 1) {
        add(beam([x - 0.02, B + 0.05, wz], [x + 0.016, B + 0.05, wz], 0.002, W.ironDark, FLAT));
        for (let j = 0; j < 3; j++) add(box(0.008, 0.03, 0.003, FLOWERS[(i + j) % FLOWERS.length], x - 0.014 + j * 0.012, B + 0.034, wz, FLAT));
      } else {
        add(cyl(0.012, 0.009, 0.016, 6, '#e0865a', x, B, wz));
        add(ball(0.016, W.leaf, x, B + 0.026, wz, FLAT, 5, 3));
        add(ball(0.006, FLOWERS[i % FLOWERS.length], x + 0.006, B + 0.036, wz + side * 0.008, FLAT, 5, 3));
      }
    }
    for (let i = 0; i < nCols; i++) {
      const x = mm((i - (nCols - 1) / 2) * pitch);
      add(tuscan(COL, 0.0085, W.granite, x, B, outer - side * 0.009, 5));
    }
    // the upper storey, flush with the columns, with its small square windows
    const up = sideOf(0, zc, R / 2, side < 0 ? 2 : 0, B + COL);
    up.add(...skin(L, UPPER, bays(nCols - 1, pitch, (x) => [[x, 0.02, 0.026, 0.03, 0]]), W.stone, { dark: W.window, arc: 3 }));
    add(up);
    add(blk(L - 0.02, 0.006, R - 0.004, W.stone, 0, B + COL - 0.003, zc)); // the soffit over the walk
    add(box(L + 0.012, 0.008, 0.012, W.stoneDark, 0, B + COL + 0.004, outer)); // a band at the floor line
    add(box(L + 0.016, 0.01, R + 0.016, W.stoneShade, 0, TOP + 0.005, zc)); // the cornice
    // a low slate roof over the range, hipped at its ends, with chimney stacks
    add(P(ridgeRoof(R + 0.006, L - 0.02, 0.036, 0.03), W.slate, 0, TOP + 0.01, zc, { r: [0, RIGHT, 0] }));
    for (const x of [-0.3, 0, 0.3]) {
      add(blk(0.018, 0.034, 0.024, W.stoneShade, x, TOP + 0.026, zc - side * 0.01));
      add(cyl(0.004, 0.004, 0.01 + (x > 0 ? 0.003 : 0), 5, W.terracotta, x, TOP + 0.06, zc - side * 0.01, FLAT));
    }
    // flower baskets hanging under the soffit, between the columns
    for (let i = 0; i < nCols - 1; i += 2) {
      const x = mm((i + 0.5 - (nCols - 1) / 2) * pitch);
      add(...basketParts(x, B + COL - 0.006, outer - side * 0.012, FLOWERS[(i / 2 + (side > 0 ? 3 : 0)) % FLOWERS.length]));
    }
  }

  // ---- the middle range: taller, arched clerestory, a glazed lantern along its ridge
  const MID = TOP + 0.05;
  add(blk(L - 0.026, MID - B, M, W.stone, 0, B, 0));
  for (const side of [-1, 1]) {
    const face = sideOf(0, 0, M / 2 + 0.012, side < 0 ? 2 : 0, TOP - 0.02);
    face.add(...skin(L - 0.06, 0.07, bays(10, 0.084, (x) => [[x, 0.012, 0.034, 0.032, 1]]), W.stone, { dark: W.window, arc: 3 }));
    add(face);
  }
  add(box(L - 0.014, 0.012, M + 0.018, W.stoneShade, 0, MID + 0.006, 0));
  add(box(L - 0.004, 0.006, M + 0.026, W.stoneDark, 0, MID + 0.015, 0));
  add(P(ridgeRoof(M - 0.012, L - 0.1, 0.05, 0), glass(), 0, MID + 0.018, 0, { r: [0, RIGHT, 0], noCast: true }));
  for (let i = 0; i <= 6; i++) {
    const x = mm((i / 6 - 0.5) * (L - 0.12));
    add(beam([x, MID + 0.018, -M / 2 + 0.006], [x, MID + 0.068, 0], 0.004, W.iron, FLAT), beam([x, MID + 0.018, M / 2 - 0.006], [x, MID + 0.068, 0], 0.004, W.iron, FLAT));
  }
  add(box(L - 0.09, 0.006, 0.008, W.iron, 0, MID + 0.07, 0, FLAT));

  // ---- the two halls under tall glass barrel vaults with iron ribs
  const SPRING = TOP + 0.004; // where the vaults spring
  const VR = H / 2 + 0.004;
  const LIFT = 1.5; // the vaults are pushed up into a tall, proud curve
  for (const zc of [zHN, zHS]) {
    add(P(G.cyl(VR, VR, L - 0.03, 14, Math.PI), glass(), 0, SPRING, zc, { r: [0, 0, RIGHT], s: [LIFT, 1, 1], noCast: true }));
    for (let i = 0; i <= 7; i++) {
      const x = mm((i / 7 - 0.5) * (L - 0.04));
      add(P(G.tor(mm(VR + 0.002), 0.0032, 3, 10, Math.PI), W.iron, x, SPRING, zc, { r: [0, RIGHT, 0], s: [1, LIFT, 1], noCast: true }));
    }
    add(box(L - 0.02, 0.007, 0.007, W.iron, 0, SPRING + VR * LIFT + 0.002, zc, FLAT));
    add(blk(L - 0.03, SPRING - B, H, W.night, 0, B, zc)); // the hall below, seen through the glass
  }

  // ---- the ends: a tall portico on the middle range, lunettes over the halls, corner pavilions
  for (const end of [-1, 1]) {
    const ex = end * (L / 2);
    const k = end < 0 ? 3 : 1;
    // the hall ends: a wall with a round-headed doorway and a glass lunette fanned with iron above
    for (const zc of [zHN, zHS]) {
      const f = sideOf(ex, zc, 0, k, B);
      f.add(...skin(H + 0.004, SPRING - B, [[0, 0, 0.05, 0.08, 1]], W.stone, { dark: W.night, arc: 3 }));
      const lun = group(0, SPRING - B, -0.004);
      lun.add(...fanParts(VR, LIFT, 6, W.iron));
      f.add(lun);
      add(f);
    }
    // the portico: two tall granite columns between square piers, the entablature and a pediment
    const PH = MID - B; // the columns rise the full height of the middle range
    const p = sideOf(ex, 0, 0.03, k, B);
    for (const x of [-0.026, 0.026]) p.add(tuscan(PH, 0.011, W.granite, x, 0, 0, 8));
    for (const x of [-0.064, 0.064]) p.add(blk(0.024, PH, 0.03, W.stone, x, 0, -0.012));
    p.add(blk(0.158, 0.022, 0.05, W.stone, 0, PH, -0.012));
    p.add(blk(0.17, 0.006, 0.056, W.stoneShade, 0, PH + 0.022, -0.012));
    p.add(P(pediment(0.17, 0.05, 0.05), W.stoneShade, 0, PH + 0.028, -0.012));
    p.add(P(pediment(0.13, 0.034, 0.004), W.stoneDark, 0, PH + 0.034, 0.014));
    p.add(P(G.sph(0.009, 6, 4), gold(), 0, PH + 0.084, -0.012, FLAT));
    p.add(...skin(0.1, PH - 0.02, [[0, 0, 0.044, 0.1, 1], [0, 0.135, 0.03, 0, 2]], W.stoneShade, { dark: W.night, arc: 3 }).map((m) => {
      m.position.z -= 0.028;
      return m;
    }));
    add(p);
    // corner pavilions: a little taller than the range, with a hipped slate cap and urns
    for (const side of [-1, 1]) {
      const pz = side * (D / 2 - R / 2);
      const px = end * (L / 2 - 0.045);
      add(blk(0.1, TOP - B + 0.02, R + 0.012, W.stone, px, B, pz));
      add(box(0.112, 0.012, R + 0.024, W.stoneShade, px, TOP + 0.026, pz));
      add(P(frustum(0.1, R + 0.012, 0.03, 0.03, 0.04), W.slateDark, px, TOP + 0.032, pz));
      const fx = sideOf(px, pz, R / 2 + 0.018, side < 0 ? 2 : 0, B);
      fx.add(...skin(0.1, TOP - B + 0.012, [[0, 0, 0.046, 0.074, 1], [0, 0.13, 0.04, 0.03, 1]], W.stone, { dark: W.window, arc: 3 }));
      add(fx);
      for (const [dx, dz] of [[end * 0.046, side * 0.05], [-end * 0.046, side * 0.05]]) {
        add(P(turned([[0, 0], [0.007, 0], [0.004, 0.006], [0.009, 0.014], [0.006, 0.022], [0.002, 0.026], [0, 0.03]], 6), W.stoneShade, px + dx, TOP + 0.032, pz + dz));
      }
      add(P(G.sph(0.007, 6, 4), gold(), px, TOP + 0.078, pz, FLAT));
    }
  }

  // ---- pigeons along the lantern's ridge, one turned the other way
  for (const [x, ry] of [[-0.28, 0.3], [0.18, 2.6]]) {
    add(ball(0.009, '#8d93a8', x, MID + 0.082, 0, { s: [1, 0.9, 1.4], r: [0, ry, 0] }));
    add(ball(0.0055, '#a9afc2', x + Math.sin(ry) * 0.009, MID + 0.09, Math.cos(ry) * 0.009, FLAT, 5, 3));
  }
  return g;
}

/**
 * The actors' church (St Paul's, Covent Garden): a plain brick box under a great roof whose eaves
 * reach far out on brackets, and in front the portico that made it famous, two fat Tuscan
 * columns and two square piers under a deep pediment. A little bell turret rides the ridge at the
 * back. Under the portico a flower girl with her basket sits on the step (a nod to a certain
 * musical) and an actor in black rehearses with a skull. Front (the portico) to +z; about
 * 0.3 x 0.5, 0.36 tall.
 */
export function weActorsChurch() {
  const g = group();
  const add = (...m) => g.add(...m);
  const BW = 0.3; // the body's width
  const BL = 0.4; // its length (along Z)
  const WH = 0.25; // the walls' height
  const PD = 0.12; // the portico's depth
  const RH = 0.13; // the roof's rise
  const zb = -0.05; // the body's middle
  const front = zb + BL / 2; // the front wall
  const brick = '#b9644a';
  const brickDark = '#9a5038';
  // the platform the portico stands on, with steps down to the piazza
  add(blk(BW + 0.04, 0.012, BL + PD + 0.03, W.granite, 0, 0, zb + PD / 2));
  for (let i = 0; i < 2; i++) add(blk(BW + 0.03 - i * 0.02, 0.006, 0.016, W.graniteDark, 0, 0.012 + i * 0.006 - 0.006, front + PD + 0.02 - i * 0.012));
  // the brick body, stone quoins at its corners
  add(blk(BW, WH, BL, brick, 0, 0.012, zb));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let i = 0; i < 7; i++) add(blk(0.016 + (i % 2) * 0.008, 0.022, 0.016 + ((i + 1) % 2) * 0.008, W.stone, sx * (BW / 2 - 0.004), 0.016 + i * 0.035, zb + sz * (BL / 2 - 0.004)));
    }
  }
  // tall arched windows down each side, a round window and a door in front
  for (const side of [1, 3]) {
    const f = sideOf(0, zb, BW / 2 + 0.009, side, 0.012);
    f.add(...skin(BL - 0.05, WH - 0.03, bays(3, 0.11, (x) => [[x, 0.06, 0.046, 0.11, 1]]), brickDark, { t: 0.004, dark: W.window }));
    for (const x of [-0.11, 0, 0.11]) f.add(box(0.056, 0.006, 0.008, W.stone, x, 0.06, 0.002, FLAT), box(0.008, 0.012, 0.006, W.stone, x, 0.06 + 0.11 + 0.023 + 0.004, 0.001, FLAT));
    add(f);
  }
  const ff = sideOf(0, zb, BL / 2 + 0.009, 0, 0.012);
  ff.add(...skin(BW - 0.03, WH - 0.01, [[0, 0, 0.064, 0.11, 0], [0, 0.15, 0.05, 0, 2]], brickDark, { t: 0.004, dark: W.night }));
  ff.add(blk(0.08, 0.01, 0.008, W.stone, 0, 0.11, 0.002, FLAT));
  ff.add(blk(0.062, 0.11, 0.003, W.door, 0, 0, -0.003, FLAT));
  add(ff);
  // the great roof: its ridge along Z, running out over the portico; broad eaves on brackets
  const RL = BL + PD + 0.012;
  const rz = zb + PD / 2 + 0.006;
  add(P(ridgeRoof(BW + 0.07, RL, RH, 0), '#8f5a44', 0, 0.012 + WH + 0.014, rz));
  add(P(ridgeRoof(BW + 0.05, RL - 0.004, RH - 0.006, 0), '#a8684e', 0, 0.012 + WH + 0.012, rz)); // the tiles' warmer underside
  add(blk(BW + 0.07, 0.014, RL, W.stone, 0, 0.012 + WH, rz)); // the deep eaves band
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 11; i++) add(blk(0.026, 0.008, 0.01, W.stoneShade, sx * (BW / 2 + 0.016), 0.012 + WH - 0.008, zb - BL / 2 + 0.03 + i * ((RL - 0.05) / 10)));
  }
  // the pediment in front, a tympanum set back, a round window in it
  const pz = zb + BL / 2 + PD + 0.012;
  add(P(pediment(BW + 0.07, RH, 0.012), W.stone, 0, 0.012 + WH + 0.014, pz - 0.004));
  add(P(pediment(BW + 0.02, RH - 0.024, 0.004), W.stoneShade, 0, 0.012 + WH + 0.02, pz + 0.004));
  add(P(G.cyl(0.018, 0.018, 0.006, 10), W.window, 0, 0.012 + WH + 0.062, pz + 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(0.019, 0.004, 3, 12), W.stone, 0, 0.012 + WH + 0.062, pz + 0.008, FLAT));
  // the portico: two fat Tuscan columns between square piers, and a ceiling over them
  const cz = front + PD - 0.014;
  for (const x of [-0.05, 0.05]) add(tuscan(WH, 0.019, W.stone, x, 0.012, cz, 8));
  for (const x of [-BW / 2 + 0.012, BW / 2 - 0.012]) add(blk(0.026, WH, 0.026, W.stone, x, 0.012, cz));
  add(blk(BW + 0.012, 0.012, PD, W.stoneShade, 0, 0.012 + WH - 0.012, front + PD / 2));
  // the bell turret on the ridge at the back: an open lantern with a lead cap and a vane
  const tz = zb - BL / 2 + 0.05;
  const ty = 0.012 + WH + 0.014 + RH * 0.75;
  add(blk(0.05, 0.03, 0.05, W.stone, 0, ty, tz));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(blk(0.008, 0.036, 0.008, W.stone, dx * 0.018, ty + 0.03, tz + dz * 0.018));
  add(P(G.cyl(0.008, 0.01, 0.014, 8), gold(), 0, ty + 0.042, tz, FLAT));
  add(blk(0.054, 0.006, 0.054, W.stoneShade, 0, ty + 0.066, tz));
  add(P(turned([[0, 0], [0.03, 0], [0.024, 0.016], [0.01, 0.028], [0.004, 0.036], [0, 0.05]], 8), '#5d6d86', 0, ty + 0.072, tz));
  add(beam([0, ty + 0.12, tz], [0, ty + 0.15, tz], 0.003, W.black, FLAT));
  add(box(0.022, 0.008, 0.002, gold(), 0.008, ty + 0.145, tz, FLAT));
  // a clock face on the pediment's back gable
  add(P(G.cyl(0.024, 0.024, 0.005, 12), W.white, 0, 0.012 + WH + 0.062, zb - BL / 2 - 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  add(box(0.003, 0.018, 0.002, W.black, 0, 0.012 + WH + 0.068, zb - BL / 2 - 0.01, FLAT), box(0.014, 0.003, 0.002, W.black, 0.006, 0.012 + WH + 0.062, zb - BL / 2 - 0.01, FLAT));
  // under the portico: the flower girl on the step with her basket, an actor with a skull
  const fz = front + PD - 0.004;
  add(...personParts('#6b4f3a', { head: SKIN[0], x: -0.085, y: 0.012, z: fz }));
  add(box(0.05, 0.03, 0.04, '#c4553f', -0.085, 0.012 + 0.08, fz, { r: [0, 0, 0], noCast: true })); // her shawl
  add(cyl(0.04, 0.04, 0.004, 10, '#e9c98a', -0.085, 0.012 + 0.148, fz, FLAT), cyl(0.026, 0.03, 0.014, 8, '#e9c98a', -0.085, 0.012 + 0.15, fz, FLAT));
  add(ball(0.007, W.pink, -0.06, 0.012 + 0.158, fz + 0.006, FLAT, 5, 3)); // a flower in her hat
  add(cyl(0.028, 0.022, 0.024, 8, '#c9925e', -0.04, 0.012, fz + 0.012));
  add(P(G.tor(0.022, 0.003, 3, 10, Math.PI), '#8e5a36', -0.04, 0.036, fz + 0.012, FLAT));
  for (let i = 0; i < 7; i++) add(ball(0.0095, FLOWERS[i % FLOWERS.length], -0.04 + Math.sin(i * 1.3) * 0.014, 0.04 + (i % 2) * 0.006, fz + 0.012 + Math.cos(i * 1.3) * 0.012, FLAT, 5, 3));
  add(...personParts(W.black, { head: SKIN[1], x: 0.085, y: 0.012, z: front + 0.06 }));
  add(box(0.008, 0.048, 0.008, W.black, 0.11, 0.012 + 0.092, front + 0.076, { r: [-1.2, 0, 0.3], noCast: true })); // his arm out
  add(ball(0.012, '#f4ead2', 0.114, 0.012 + 0.102, front + 0.104, FLAT, 6, 4)); // the skull
  add(ball(0.0035, W.black, 0.11, 0.012 + 0.104, front + 0.115, FLAT, 4, 3), ball(0.0035, W.black, 0.119, 0.012 + 0.104, front + 0.115, FLAT, 4, 3));
  return g;
}

/**
 * The Opera House as the piazza sees it: on the right its cream front, a rusticated ground
 * storey carrying six Corinthian columns, a frieze and a pediment, the tall fly tower behind; on
 * the left the Floral Hall, a glass barrel vault on iron ribs whose end is one great fan window.
 * On the loggia between the columns a soprano in a horned helmet sings to the square. Front to
 * +z; about 0.66 x 0.36, 0.42 tall.
 */
export function weOperaHouse() {
  const g = group();
  const add = (...m) => g.add(...m);
  const stucco = '#f4ead6';
  const stuccoShade = '#e0d2b4';
  const stuccoDark = '#c8b692';
  // ---- the Opera House block, x 0 .. 0.34
  const ox = 0.17;
  const OW = 0.34;
  const OD = 0.34;
  const BASE = 0.09; // the rusticated ground storey
  const COLH = 0.15;
  const ENT = BASE + COLH;
  add(blk(OW, ENT + 0.03, OD, stuccoShade, ox, 0, 0));
  // the rusticated base: bands of stone and round-headed openings
  const base = sideOf(ox, 0, OD / 2 + 0.034, 0, 0);
  base.add(...skin(OW, BASE, bays(5, 0.062, (x) => [[x, 0, 0.034, 0.05, 1]]), stucco, { dark: W.night, t: 0.03 }));
  for (let i = 1; i < 5; i++) base.add(box(OW + 0.002, 0.003, 0.002, stuccoDark, 0, i * (BASE / 5), 0.001, FLAT));
  add(base);
  add(blk(OW + 0.01, 0.01, 0.04, stuccoShade, ox, BASE, OD / 2 + 0.012)); // the loggia's floor
  // six Corinthian columns: a shaft with a flared, leafy capital
  for (let i = 0; i < 6; i++) {
    const x = ox + (i - 2.5) * 0.056;
    add(column(COLH, 0.0105, stucco, { x, y: BASE + 0.01, z: OD / 2 + 0.018, seg: 8 }));
    add(cyl(0.017, 0.01, 0.016, 8, stuccoShade, x, BASE + 0.01 + COLH - 0.02, OD / 2 + 0.018));
  }
  // the wall of the loggia behind the columns, with tall windows
  const loggia = sideOf(ox, 0, OD / 2 + 0.012, 0, BASE + 0.01);
  loggia.add(...skin(OW, COLH, bays(5, 0.056, (x) => [[x, 0.02, 0.026, 0.08, 1]]), stuccoShade, { dark: W.window }));
  add(loggia);
  add(blk(OW + 0.012, 0.024, 0.05, stucco, ox, ENT + 0.01, OD / 2 + 0.008)); // the entablature
  add(box(OW + 0.004, 0.01, 0.003, '#c9b083', ox, ENT + 0.022, OD / 2 + 0.034, FLAT)); // the frieze
  add(blk(OW + 0.024, 0.008, 0.058, stuccoShade, ox, ENT + 0.034, OD / 2 + 0.008));
  add(P(pediment(OW * 0.72, 0.06, 0.05), stucco, ox, ENT + 0.042, OD / 2 + 0.006));
  add(P(pediment(OW * 0.58, 0.044, 0.004), stuccoDark, ox, ENT + 0.048, OD / 2 + 0.032));
  add(P(turned([[0, 0], [0.01, 0], [0.006, 0.01], [0.012, 0.02], [0, 0.034]], 6), gold(), ox, ENT + 0.102, OD / 2 + 0.006, FLAT));
  // the roof, and the tall fly tower over the stage behind
  add(P(frustum(OW, OD - 0.04, OW - 0.06, OD - 0.12, 0.04), W.slate, ox, ENT + 0.03, -0.02));
  add(blk(0.2, 0.17, 0.16, stuccoShade, ox + 0.02, ENT + 0.03, -0.08));
  add(box(0.212, 0.012, 0.172, stuccoDark, ox + 0.02, ENT + 0.206, -0.08));
  const fly = sideOf(ox + 0.02, -0.08, 0.092, 0, ENT + 0.03);
  fly.add(...skin(0.2, 0.17, bays(4, 0.044, (x) => [[x, 0.11, 0.02, 0.03, 1]]), stuccoShade, { dark: W.window }));
  add(fly);
  for (const k of [1, 3]) {
    const side = sideOf(ox + 0.02, -0.08, 0.112, k, ENT + 0.03);
    side.add(...skin(0.16, 0.17, bays(3, 0.044, (x) => [[x, 0.11, 0.02, 0.03, 1]]), stuccoShade, { dark: W.window }));
    add(side);
  }
  // pilaster strips at the fly tower's corners, a band under its windows, a low slate cap
  for (const [dx, dz] of [[-0.1, -0.08], [0.1, -0.08], [-0.1, 0.08], [0.1, 0.08]]) add(blk(0.018, 0.17, 0.018, stucco, ox + 0.02 + dx, ENT + 0.03, -0.08 + dz));
  add(box(0.222, 0.008, 0.182, stucco, ox + 0.02, ENT + 0.128, -0.08));
  add(P(frustum(0.2, 0.16, 0.12, 0.06, 0.04), W.slate, ox + 0.02, ENT + 0.212, -0.08));
  add(blk(0.03, 0.014, 0.03, stuccoDark, ox + 0.02, ENT + 0.252, -0.08), P(G.sph(0.007, 6, 4), gold(), ox + 0.02, ENT + 0.272, -0.08, FLAT));
  // ---- the Floral Hall, x -0.33 .. 0: a glass barrel vault along Z on low walls
  const fx = -0.165;
  const FR = 0.155; // the vault's radius
  const FW = 0.1; // its walls' height
  const LIFT = 1.25;
  const FL = 0.3;
  add(blk(FR * 2, FW, FL, stuccoShade, fx, 0, -0.01));
  for (const side of [1, 3]) {
    const s = sideOf(fx, -0.01, FR + 0.012, side, 0);
    s.add(...skin(FL - 0.02, FW, bays(5, 0.054, (x) => [[x, 0.012, 0.034, 0.05, 1]]), stucco, { dark: W.night }));
    add(s);
  }
  add(box(FR * 2 + 0.014, 0.01, FL + 0.012, stuccoDark, fx, FW + 0.004, -0.01));
  add(P(G.cyl(FR, FR, FL, 16, Math.PI), glass(), fx, FW + 0.008, -0.01, { r: [RIGHT, RIGHT, 0], s: [LIFT, 1, 1], noCast: true }));
  for (let i = 0; i <= 7; i++) {
    const z = -0.01 + (i / 7 - 0.5) * (FL - 0.01);
    add(P(G.tor(mm(FR + 0.002), 0.0036, 3, 14, Math.PI), W.iron, fx, FW + 0.008, z, { s: [1, LIFT, 1], noCast: true }));
  }
  add(box(0.008, 0.008, FL, W.iron, fx, FW + 0.008 + FR * LIFT, -0.01, FLAT));
  // the fan window at the front end of the vault: an iron frame, glass, radial bars, a hub
  const fan = group(fx, FW + 0.008, -0.01 + FL / 2 + 0.002);
  fan.add(...fanParts(FR, LIFT, 8, W.iron));
  fan.add(P(G.tor(0.05, 0.0035, 3, 10, Math.PI), W.iron, 0, 0.004, 0.005, { s: [1, LIFT, 1], noCast: true }));
  fan.add(P(G.cyl(0.012, 0.012, 0.006, 10, Math.PI), W.iron, 0, 0.004, 0.006, { r: [RIGHT, RIGHT, 0], noCast: true }));
  add(fan);
  // the hall's front below the fan: a glass screen between iron posts
  const screen = sideOf(fx, -0.01, FL / 2 + 0.01, 0, 0);
  screen.add(...skin(FR * 2, FW, bays(4, 0.07, (x) => [[x, 0.006, 0.05, 0.07, 1]]), W.iron, { dark: '#7fb9cc', t: 0.006 }));
  add(screen);
  // a lamp standard either side of the hall's door
  for (const sx of [-1, 1]) {
    const lx = fx + sx * (FR + 0.02);
    add(cyl(0.004, 0.006, 0.1, 6, W.black, lx, 0, FL / 2 + 0.03), P(G.sph(0.012, 6, 4), lit(), lx, 0.112, FL / 2 + 0.03, FLAT));
  }
  // ---- the soprano on the loggia: a gown, a horned helmet, arms flung wide
  const diva = group(ox + 0.028, BASE + 0.01, OD / 2 + 0.03);
  diva.scale.setScalar(0.72);
  diva.add(cyl(0.016, 0.04, 0.09, 8, '#c22a5a', 0, 0, 0));
  diva.add(ball(0.03, '#c22a5a', 0, 0.098, 0, null, 7, 5));
  diva.add(ball(0.024, SKIN[0], 0, 0.135, 0, null, 7, 5));
  diva.add(P(G.dome(0.026, 8, 3), '#c9ced8', 0, 0.14, 0));
  for (const s of [-1, 1]) {
    diva.add(P(G.cone(0.007, 0.034, 5), W.cream, s * 0.03, 0.17, 0, { r: [0, 0, -s * 0.6], noCast: true }));
    diva.add(box(0.044, 0.009, 0.009, SKIN[0], s * 0.044, 0.118, 0.006, { r: [0, 0, s * 0.5], noCast: true }));
    diva.add(ball(0.009, '#ffcb47', s * 0.018, 0.122, -0.012, FLAT, 5, 3)); // her plaits
  }
  add(diva);
  // windows down the Opera House's side and along the Floral Hall's back
  const ow = sideOf(ox, 0, OW / 2 + 0.011, 1, BASE + 0.01);
  ow.add(...skin(OD - 0.04, COLH, bays(4, 0.07, (x) => [[x, 0.03, 0.026, 0.07, 1]]), stuccoShade, { dark: W.window }));
  add(ow);
  return g;
}

/** The parts of a flower barrow (no seller): a wooden cart on two big wheels, tiers of buckets. */
function barrowParts(seed) {
  const Q = rng(seed + 7);
  const parts = [];
  const wood = pick(Q, ['#2f6b5a', '#b2452f', '#2f5fa8', '#c9925e']);
  const trim = pick(Q, [W.yellow, W.cream, W.cherry]);
  // the bed, its rails and the two shafts at the back
  parts.push(blk(0.15, 0.012, 0.08, wood, 0, 0.042, 0));
  parts.push(blk(0.15, 0.016, 0.004, trim, 0, 0.054, 0.04), blk(0.15, 0.016, 0.004, trim, 0, 0.054, -0.04));
  for (const s of [-1, 1]) parts.push(box(0.07, 0.006, 0.006, '#8e5a36', -0.1, 0.05, s * 0.032, { r: [0, 0, -0.2] }));
  parts.push(blk(0.008, 0.042, 0.008, '#8e5a36', 0.06, 0, 0));
  // the wheels: rim, hub and spokes
  for (const s of [-1, 1]) {
    parts.push(P(G.tor(0.034, 0.004, 3, 12), '#5a3a24', -0.02, 0.036, s * 0.046));
    parts.push(P(G.cyl(0.008, 0.008, 0.01, 6), trim, -0.02, 0.036, s * 0.046, { r: [RIGHT, 0, 0], noCast: true }));
    for (let i = 0; i < 3; i++) parts.push(box(0.064, 0.003, 0.003, '#8e5a36', -0.02, 0.036, s * 0.046, { r: [0, 0, (i / 3) * Math.PI], noCast: true }));
  }
  // buckets in two tiers, each with its own flowers (stems and heads)
  const tiers = [[-0.045, 0.054, -0.024], [0.045, 0.054, -0.024], [-0.045, 0.054, 0.024], [0.045, 0.054, 0.024], [0, 0.07, 0]];
  tiers.forEach(([x, y, z], i) => {
    const tint = FLOWERS[(i + Math.floor(Q() * 7)) % FLOWERS.length];
    parts.push(cyl(0.017, 0.013, 0.026, 7, i === 4 ? '#c9ced8' : '#9aa7b8', x, y, z));
    parts.push(ball(0.02, W.leafDark, x, y + 0.03, z, FLAT, 6, 4));
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + i;
      parts.push(ball(0.009, k === 3 ? W.white : tint, x + Math.sin(a) * 0.013, y + 0.04 + (k % 2) * 0.006, z + Math.cos(a) * 0.013, FLAT, 5, 3));
    }
  });
  // paper cones of bunched flowers lying ready at the front
  for (let i = 0; i < 2; i++) {
    parts.push(P(G.cone(0.008, 0.04, 5), W.cream, 0.05, 0.062, -0.012 + i * 0.024, { r: [0, 0, RIGHT], noCast: true }));
    parts.push(ball(0.009, FLOWERS[(seed + i * 3) % FLOWERS.length], 0.026, 0.062, -0.012 + i * 0.024, FLAT, 5, 3));
  }
  return parts;
}

/**
 * A Covent Garden flower barrow: a painted cart on two wheels with buckets of flowers in tiers,
 * and by seed its seller in an apron, a striped umbrella over it or a dog asleep underneath.
 * Front to +z, about 0.2 long.
 */
export function weFlowerBarrow({ seed = 1 } = {}) {
  const g = group();
  g.add(...barrowParts(seed));
  const Q = rng(seed);
  const extra = (seed | 0) % 3;
  if (extra === 0 || extra === 2) {
    g.add(...personParts(pick(Q, COATS), { head: SKIN[(seed | 0) % 3], x: 0.03, z: 0.08 }));
    g.add(box(0.044, 0.05, 0.006, W.white, 0.03, 0.04, 0.106, FLAT)); // the apron
  }
  if (extra === 1 || extra === 2) {
    const a = pick(Q, [W.cherry, W.jade, W.blue]);
    g.add(cyl(0.002, 0.002, 0.2, 4, W.black, 0.02, 0.04, 0, FLAT));
    for (let i = 0; i < 8; i++) {
      const seg = P(G.cyl(0.002, 0.1, 0.04, 8, TAU / 8), i % 2 ? W.white : a, 0.02, 0.22, 0, { r: [0, (i / 8) * TAU, 0], noCast: true });
      g.add(seg);
    }
  }
  if (extra === 1) {
    g.add(...dogParts('#d9a273', '#8e5a36').map((m) => {
      m.position.x = m.position.x * 0.7 - 0.02;
      m.position.y *= 0.5;
      m.position.z = m.position.z * 0.7 + 0.01;
      m.scale.multiplyScalar(0.7);
      return m;
    }));
  }
  return g;
}

/**
 * A living statue: a busker painted all over in gold (or silver, by seed) on a little crate, in a
 * bowler hat with a cane, as still as bronze; a hat at his feet with coins in it. Every so often
 * he tips the hat and winks, and the child watching him jumps back.
 */
export function weLivingStatue({ seed = 1 } = {}) {
  const g = group();
  const metal = (seed | 0) % 2 ? glow('#ffcb47', '#c98a00', 0.28) : glow('#d9dfe8', '#8ea0b8', 0.25);
  const cloth = (seed | 0) % 2 ? '#b88a2e' : '#8f99a8';
  // the pedestal, draped in a painted cloth with a fringe, and the hat on the ground for coins
  g.add(blk(0.07, 0.044, 0.07, cloth, 0, 0, 0), blk(0.08, 0.008, 0.08, metal, 0, 0.044, 0));
  g.add(P(frustum(0.082, 0.082, 0.072, 0.072, 0.03), metal, 0, 0.002, 0), box(0.084, 0.004, 0.084, cloth, 0, 0.004, 0, FLAT));
  g.add(cyl(0.016, 0.018, 0.016, 8, W.black, 0.03, 0, 0.075), cyl(0.026, 0.026, 0.003, 10, W.black, 0.03, 0, 0.075, FLAT));
  for (let i = 0; i < 3; i++) g.add(P(G.cyl(0.004, 0.004, 0.002, 6), gold(), 0.026 + i * 0.004, 0.0165, 0.073 + (i % 2) * 0.004, FLAT));
  // the statue, frozen mid-stride: legs, a frock coat, a waistcoat, the head, one hand on the cane
  const man = group(0, 0.052, 0);
  for (const sx of [-1, 1]) man.add(P(G.box(0.012, 0.04, 0.013), metal, sx * 0.008, 0.02, sx * 0.006, { r: [sx * 0.15, 0, 0] }));
  man.add(P(G.cyl(0.019, 0.027, 0.05, 7), metal, 0, 0.06, 0));
  man.add(P(G.box(0.042, 0.036, 0.026), metal, 0, 0.098, 0), P(G.box(0.014, 0.03, 0.004), cloth, 0, 0.1, 0.013, FLAT));
  man.add(P(G.sph(0.016, 7, 5), metal, 0, 0.13, 0.002), P(G.box(0.004, 0.006, 0.006), metal, 0, 0.128, 0.019, FLAT));
  man.add(beam([-0.024, 0.11, 0], [-0.036, 0.072, 0.016], 0.01, metal, FLAT));
  man.add(beam([-0.038, 0.074, 0.018], [-0.044, 0, 0.026], 0.004, metal, FLAT), P(G.tor(0.007, 0.0025, 3, 6, Math.PI), metal, -0.031, 0.075, 0.018, FLAT));
  g.add(man);
  const arm = live(group(0.026, 0.108, 0));
  arm.add(P(G.box(0.01, 0.046, 0.01), metal, 0, -0.02, 0, FLAT));
  man.add(arm);
  const hat = live(group(0, 0.142, 0.002));
  hat.add(P(G.cyl(0.022, 0.022, 0.004, 10), metal, 0, 0.002, 0, FLAT), P(G.dome(0.016, 8, 3), metal, 0, 0.004, 0, { s: [1, 1.2, 1] }));
  man.add(hat);
  // a child in a bright coat, watching with her hands behind her back
  const kid = fuse(`weStatueKid|${seed}`, () => personParts(COATS[((seed | 0) + 4) % COATS.length], { head: SKIN[((seed | 0) + 1) % 3] }));
  kid.scale.setScalar(0.62);
  g.add(kid);
  g.userData.tick = (env, ph = 0) => {
    const u = (env.t + ph * 3.1) % 7;
    const tip = hump(u, 4.6, 6.0);
    arm.rotation.x = -tip * 2.6;
    arm.rotation.z = tip * 0.4;
    hat.position.set(tip * 0.022, 0.142 + tip * 0.022, 0.002 + tip * 0.004);
    hat.rotation.z = -tip * 0.6;
    const jump = hump(u, 4.75, 5.35);
    kid.position.set(0.02, jump * 0.04, 0.15 + smooth((u - 4.7) / 0.4) * 0.03 * (u < 6.4 ? 1 : 1 - smooth((u - 6.4) / 0.5)));
    kid.rotation.x = -jump * 0.3;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A string quartet playing in the piazza: two violins, a viola and a cello on folding chairs in
 * a little arc, music stands before them, an open case for coins. Their bows saw and their
 * heads nod to the beat. Front (the audience) to +z, about 0.32 wide.
 */
export function weStringQuartet({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed + 3);
  const seats = [[-0.12, 0.0, 0.5], [-0.04, -0.04, 0.2], [0.04, -0.04, -0.2], [0.12, 0.0, -0.5]];
  const coats = [W.black, '#1f3f7a', W.black, '#5c2134'];
  const players = [];
  seats.forEach(([x, z, ry], i) => {
    const seat = group(x, 0, z);
    seat.rotation.y = ry;
    // the chair
    seat.add(blk(0.05, 0.004, 0.044, '#8e5a36', 0, 0.05, 0), blk(0.05, 0.05, 0.004, '#8e5a36', 0, 0.05, -0.022));
    for (const [dx, dz] of [[-0.02, 0.018], [0.02, 0.018], [-0.02, -0.018], [0.02, -0.018]]) seat.add(blk(0.004, 0.05, 0.004, '#5a3a24', dx, 0, dz, FLAT));
    // the player, sitting (body lifted onto the chair, legs forward)
    const body = fuse(`weQuartet|${i}|${seed}`, () => [
      ...personParts(coats[i], { head: SKIN[(i + (seed | 0)) % 3], y: 0.035 }),
      blk(0.03, 0.012, 0.04, coats[i], 0, 0.04, 0.03),
      blk(0.024, 0.04, 0.012, coats[i], 0, 0, 0.05),
      ...(i === 3 ? [ball(0.034, '#a0522d', 0.0, 0.075, 0.048, { s: [1, 1.4, 0.6] }), box(0.006, 0.06, 0.004, '#3d2418', 0.0, 0.14, 0.05), blk(0.003, 0.03, 0.003, W.black, 0, 0.02, 0.05, FLAT)] : []),
      ...(i === 0 || i === 1 ? [box(0.014, 0.008, 0.044, '#c06a2a', 0.022, 0.14, 0.022, { r: [0.3, 0.4, 0] })] : []),
      ...(i === 2 ? [box(0.016, 0.009, 0.05, '#9a4a1f', 0.022, 0.138, 0.024, { r: [0.3, 0.4, 0] })] : []),
    ]);
    seat.add(body);
    const head = body;
    // the bow arm: a group about the shoulder with the bow in its hand
    const arm = live(group(0.024, 0.14, 0.01));
    arm.add(box(0.009, 0.044, 0.009, coats[i], 0, -0.02, 0, FLAT));
    arm.add(box(i === 3 ? 0.07 : 0.06, 0.002, 0.002, '#f4e3c0', 0.0, -0.04, 0.012, FLAT));
    if (i === 3) arm.position.set(0.03, 0.1, 0.03);
    body.add(arm);
    // the music stand
    seat.add(cyl(0.002, 0.002, 0.11, 4, W.black, 0, 0, 0.1, FLAT), box(0.05, 0.034, 0.003, W.white, 0, 0.12, 0.096, { r: [-0.5, 0, 0], noCast: true }));
    g.add(seat);
    players.push([arm, head, i]);
  });
  // the open case on the ground with a scatter of coins, a chalked bucket hat
  g.add(blk(0.08, 0.008, 0.03, '#5c2134', 0, 0, 0.12), blk(0.074, 0.003, 0.024, '#c22a5a', 0, 0.008, 0.12, FLAT));
  for (let i = 0; i < 4; i++) g.add(P(G.cyl(0.004, 0.004, 0.002, 6), gold(), -0.02 + i * 0.012, 0.012, 0.12 + (i % 2 - 0.5) * 0.008, FLAT));
  const beat = 1.5 + Q() * 0.4;
  g.userData.tick = (env, ph = 0) => {
    for (const [arm, head, i] of players) {
      const k = Math.sin(env.t * beat * TAU + i * 0.7 + ph);
      arm.rotation.z = 0.9 + k * 0.45;
      arm.rotation.x = -0.3;
      head.rotation.z = Math.sin(env.t * beat * Math.PI + i) * 0.06;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The great theatre of the face: an Edwardian front in cream terracotta, three bays with a
 * tall arched window over the doors, paired columns and a balustraded balcony, statues against
 * the sky; at its left corner a tower in four stages, an open colonnaded drum and a lit globe on a
 * crown that turns slowly; a glass canopy over the doors fringed with bulbs, a frame of bulbs
 * round a blank bill, poster cases, brass doors; the fly tower in brick behind, an iron fire
 * escape zigzagging down its side. Front to +z; about 0.56 x 0.42, 0.86 tall with the globe.
 */
export function weTheatre() {
  const g = group();
  const add = (...m) => g.add(...m);
  const tc = '#f2dcc0'; // terracotta cream
  const tcShade = '#dfc29e';
  const tcDark = '#c7a37a';
  const brick = '#b8604a';
  const brickDark = '#96493a';
  const FW = 0.44; // the front block's width
  const FD = 0.36;
  const FH = 0.36;
  const fz = FD / 2; // the front line
  // ---- the fly tower and the auditorium behind, in brick
  add(blk(FW - 0.04, FH + 0.12, 0.18, brick, 0.02, 0, -0.08));
  add(box(FW - 0.02, 0.012, 0.192, W.stoneShade, 0.02, FH + 0.126, -0.08));
  add(P(frustum(FW - 0.05, 0.17, FW - 0.16, 0.06, 0.05), W.slate, 0.02, FH + 0.132, -0.08));
  for (const x of [-0.08, 0.12]) add(blk(0.03, 0.05, 0.03, brickDark, x, FH + 0.132, -0.12), cyl(0.006, 0.006, 0.014, 5, W.terracotta, x, FH + 0.182, -0.12, FLAT));
  for (const side of [1, 3]) {
    const s = sideOf(0.02, -0.08, (FW - 0.04) / 2 + 0.011, side, 0);
    s.add(...skin(0.17, FH + 0.12, bays(3, 0.05, (x) => [[x, 0.3, 0.02, 0.04, 1], [x, 0.12, 0.02, 0.04, 1]]), brick, { dark: W.window, t: 0.006 }));
    add(s);
  }
  // the iron fire escape down the fly tower's east side: landings and zigzag flights
  const ex = 0.02 + (FW - 0.04) / 2 + 0.03;
  for (let i = 0; i < 4; i++) {
    const y = 0.09 + i * 0.1;
    add(blk(0.04, 0.004, 0.11, W.black, ex, y, -0.08, FLAT));
    add(...railing(0.11, 0.024, W.black, { x: 0, y: 0, z: 0 }).map((m) => {
      m.rotation.y = RIGHT;
      m.position.set(ex + 0.02, y + m.position.y, -0.08 - m.position.x);
      return m;
    }));
    if (i > 0) add(beam([ex, y, -0.08 + (i % 2 ? 0.045 : -0.045)], [ex, y - 0.1, -0.08 + (i % 2 ? -0.045 : 0.045)], 0.012, W.black, FLAT));
  }
  // ---- the front block: ground floor, the piano nobile, the attic
  add(blk(FW, FH, FD - 0.08, tcShade, 0, 0, 0.04));
  // ground floor: brass doors between rusticated piers
  const gf = sideOf(0, 0.04, (FD - 0.08) / 2 + 0.017, 0, 0);
  gf.add(...skin(FW, 0.11, bays(5, 0.07, (x) => [[x, 0, 0.044, 0.074, 0]]), tc, { dark: '#4a2a22', t: 0.012 }));
  for (let i = 1; i < 4; i++) gf.add(box(FW + 0.002, 0.003, 0.002, tcDark, 0, i * 0.028, 0.001, FLAT));
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.07;
    gf.add(box(0.002, 0.07, 0.003, gold(), x, 0.035, -0.008, FLAT));
    gf.add(box(0.04, 0.003, 0.003, gold(), x, 0.05, -0.008, FLAT));
  }
  add(gf);
  // poster cases on the piers: frames of brass round blank bills in red and gold
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.07;
    add(box(0.022, 0.04, 0.004, gold(), x, 0.05, fz + 0.002, FLAT));
    add(box(0.017, 0.034, 0.004, [W.cherry, '#1f3f7a', W.cherry, '#2f9a78'][i], x, 0.05, fz + 0.004, FLAT));
  }
  // the canopy: a slim iron-and-glass awning on brackets, bulbs along its edge
  add(blk(FW - 0.04, 0.012, 0.09, W.black, 0, 0.122, fz + 0.045));
  add(blk(FW - 0.05, 0.004, 0.08, glass(), 0, 0.134, fz + 0.04, FLAT));
  for (const x of [-0.17, -0.06, 0.06, 0.17]) add(beam([x, 0.09, fz + 0.004], [x, 0.122, fz + 0.08], 0.005, W.black, FLAT));
  for (let i = 0; i < 17; i++) add(P(G.sph(0.0045, 5, 3), bulb(), (i / 16 - 0.5) * (FW - 0.05), 0.12, fz + 0.092, FLAT));
  for (let i = 0; i < 4; i++) {
    for (const sx of [-1, 1]) add(P(G.sph(0.0045, 5, 3), bulb(), sx * (FW - 0.05) / 2, 0.12, fz + 0.012 + i * 0.026, FLAT));
  }
  // over the canopy, the bill: a panel framed in bulbs (blank: no letters)
  add(blk(0.2, 0.05, 0.01, W.plum, 0, 0.14, fz + 0.08));
  add(blk(0.184, 0.036, 0.004, W.cream, 0, 0.147, fz + 0.086, FLAT));
  add(box(0.15, 0.006, 0.003, W.cherry, 0, 0.17, fz + 0.089, FLAT), box(0.1, 0.005, 0.003, W.plum, 0, 0.158, fz + 0.089, FLAT));
  for (let i = 0; i < 12; i++) {
    for (const y of [0.137, 0.193]) add(P(G.sph(0.004, 5, 3), bulb(), (i / 11 - 0.5) * 0.19, y, fz + 0.088, FLAT));
  }
  // the piano nobile: paired columns either side of a tall arched window, balconies
  const up = sideOf(0, 0.04, (FD - 0.08) / 2 + 0.011, 0, 0.11);
  up.add(...skin(FW, 0.16, [[0, 0.03, 0.1, 0.08, 1], [-0.15, 0.04, 0.04, 0.06, 1], [0.15, 0.03, 0.05, 0.085, 1]], tc, { dark: W.window, t: 0.006 }));
  add(up);
  for (const x of [-0.088, -0.066, 0.066, 0.088]) add(column(0.15, 0.008, tc, { x, y: 0.12, z: fz + 0.012, seg: 6 }));
  add(...railing(0.12, 0.022, tcShade, { pitch: 0.012, bar: 0.005, x: 0, y: 0.14, z: fz + 0.07 }));
  add(...railing(0.06, 0.02, tcShade, { pitch: 0.012, bar: 0.005, x: -0.15, y: 0.14, z: fz + 0.016 }));
  // the south balcony is deep, out over the canopy: the leading lady comes out on it (weLionDanceScene)
  add(...railing(0.07, 0.024, tcShade, { pitch: 0.012, bar: 0.005, x: 0.15, y: 0.145, z: fz + 0.078 }));
  for (const sx of [-1, 1]) add(...railing(0.052, 0.024, tcShade, { pitch: 0.012, bar: 0.005 }).map((m) => {
    m.rotation.y = RIGHT;
    m.position.set(0.15 + sx * 0.034, 0.145 + m.position.y, fz + 0.052 - m.position.x);
    return m;
  }));
  add(blk(0.07, 0.004, 0.024, tcShade, -0.15, 0.136, fz + 0.012), blk(0.076, 0.006, 0.07, tcShade, 0.15, 0.139, fz + 0.046));
  add(box(0.012, 0.01, 0.012, gold(), 0.15, 0.255, fz + 0.016, FLAT));
  // glazing bars of the great window, a keystone, a cartouche
  add(box(0.003, 0.13, 0.003, W.ironDark, 0, 0.21, fz - 0.004, FLAT), box(0.1, 0.003, 0.003, W.ironDark, 0, 0.22, fz - 0.004, FLAT));
  add(blk(0.018, 0.024, 0.012, tcDark, 0, 0.268, fz + 0.002));
  // the entablature, attic storey with round windows, the balustrade and statues on it
  add(box(FW + 0.016, 0.014, FD - 0.06, tcShade, 0, 0.278, 0.04));
  const at = sideOf(0, 0.04, (FD - 0.08) / 2 + 0.011, 0, 0.285);
  at.add(...skin(FW, 0.075, bays(5, 0.07, (x) => [[x, 0.016, 0.03, 0, 2]]), tc, { dark: W.window, t: 0.006 }));
  add(at);
  add(box(FW + 0.02, 0.01, FD - 0.056, tcDark, 0, FH + 0.005, 0.04));
  add(...railing(FW - 0.02, 0.024, tc, { pitch: 0.014, bar: 0.006, x: 0, y: FH + 0.01, z: fz - 0.002 }));
  for (const x of [-0.06, 0.06, 0.18]) {
    add(blk(0.024, 0.02, 0.024, tc, x, FH + 0.01, fz - 0.004));
    add(...personParts(tcShade, { head: tcShade, x, y: FH + 0.03, z: fz - 0.004 }).map((m) => {
      m.scale.multiplyScalar(0.55);
      m.position.y = FH + 0.03 + (m.position.y - FH - 0.03) * 0.55;
      return m;
    }));
  }
  // windows down the front block's sides
  for (const k of [1, 3]) {
    const sd = sideOf(0, 0.04, FW / 2 + 0.011, k, 0.11);
    sd.add(...skin(FD - 0.1, 0.24, bays(3, 0.08, (x) => [[x, 0.04, 0.03, 0.07, 1], [x, 0.18, 0.026, 0, 2]]), tc, { dark: W.window, t: 0.006 }));
    add(sd);
  }
  // the brick fly tower's back: pilaster strips and a dark loading door
  for (let i = 0; i < 5; i++) add(blk(0.014, FH + 0.12, 0.008, brickDark, 0.02 + (i - 2) * 0.09, 0, -0.174, FLAT));
  add(blk(0.06, 0.1, 0.006, W.night, 0.065, 0, -0.174, FLAT));
  // the mansard over the front block
  add(P(frustum(FW, FD - 0.08, FW - 0.08, FD - 0.18, 0.06), W.slate, 0, FH + 0.01, 0.04));
  // ---- the corner tower at the left: four stages, an open drum, a crown and the globe
  const tx = -FW / 2 + 0.05;
  const tz = fz - 0.05;
  add(blk(0.12, FH + 0.12, 0.12, tc, tx, 0, tz));
  for (const k of [0, 3]) {
    const t = sideOf(tx, tz, 0.071, k, 0.11);
    t.add(...skin(0.12, 0.31, [[0, 0.04, 0.04, 0.08, 1], [0, 0.17, 0.034, 0.05, 1], [0, 0.26, 0.03, 0, 2]], tc, { dark: W.window, t: 0.006 }));
    t.add(box(0.124, 0.008, 0.008, tcShade, 0, 0.145, 0.003, FLAT));
    add(t);
  }
  add(box(0.136, 0.014, 0.136, tcShade, tx, FH + 0.12, tz));
  // stage two: a square lantern with columns at its corners
  add(blk(0.09, 0.1, 0.09, tcShade, tx, FH + 0.127, tz));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(column(0.1, 0.007, tc, { x: tx + dx * 0.05, y: FH + 0.127, z: tz + dz * 0.05, seg: 6 }));
  for (const k of [0, 3]) {
    const t = sideOf(tx, tz, 0.054, k, FH + 0.127);
    t.add(...skin(0.09, 0.1, [[0, 0.02, 0.034, 0.05, 1]], tcShade, { dark: W.window, t: 0.004 }));
    add(t);
  }
  add(box(0.12, 0.014, 0.12, tc, tx, FH + 0.234, tz));
  // stage three: the open drum, a ring of columns round a dark core
  const dy = FH + 0.241;
  add(cyl(0.034, 0.034, 0.08, 8, W.night, tx, dy, tz));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(column(0.08, 0.005, tc, { x: tx + Math.sin(a) * 0.047, y: dy, z: tz + Math.cos(a) * 0.047, seg: 5 }));
  }
  add(cyl(0.058, 0.058, 0.012, 12, tcShade, tx, dy + 0.08, tz));
  // stage four: a ribbed dome, the crown of brackets, and the globe that turns
  add(P(turned([[0, 0], [0.054, 0], [0.05, 0.02], [0.04, 0.04], [0.024, 0.056], [0.012, 0.062], [0, 0.064]], 12), tcShade, tx, dy + 0.092, tz));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    add(beam([tx + Math.sin(a) * 0.012, dy + 0.15, tz + Math.cos(a) * 0.012], [tx + Math.sin(a) * 0.03, dy + 0.18, tz + Math.cos(a) * 0.03], 0.006, gold(), FLAT));
  }
  const globe = live(group(tx, dy + 0.21, tz));
  globe.add(P(G.sph(0.034, 12, 8), glow('#f7f2e2', '#ffd98a', 0.55), 0, 0, 0));
  for (let i = 0; i < 3; i++) globe.add(P(G.tor(0.035, 0.0025, 3, 16), gold(), 0, 0, 0, { r: [0, (i / 3) * Math.PI, 0], noCast: true }));
  globe.add(P(G.tor(0.035, 0.0025, 3, 16), gold(), 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(globe);
  add(P(G.cone(0.006, 0.03, 5), gold(), tx, dy + 0.26, tz, FLAT));
  g.userData.tick = (env, ph = 0) => {
    globe.rotation.y = env.t * 0.6 + ph;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A Chinese roof with upturned eaves, as one closed mesh: a hipped roof `w` by `d`, `h` high,
 * its slopes curved (shallow at the eaves, steep near the ridge), its corners swept up by `lift`.
 * Standing on y = 0.
 */
function sweptRoof(w, d, h, lift, color) {
  const geom = geo(`weSwept|${w}|${d}|${h}|${lift}`, () => {
    const n = 8;
    const th = Math.min(0.008, h * 0.3);
    const slope = h / (Math.min(w, d) / 2);
    const at = (i, j, under) => {
      const u = (i / n) * 2 - 1;
      const v = (j / n) * 2 - 1;
      const e = Math.min((1 - Math.abs(u)) * w / 2, (1 - Math.abs(v)) * d / 2);
      const t = Math.min(1, (e * slope) / h);
      let y = h * t ** 1.5 + lift * (Math.abs(u) * Math.abs(v)) ** 3 + lift * 0.25 * (1 - t) ** 3;
      if (under) y -= th * (1 - t * 0.5);
      return [u * w / 2, y, v * d / 2];
    };
    const pos = [];
    const quad = (a, b, c, e) => pos.push(...a, ...b, ...c, ...a, ...c, ...e);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        quad(at(i, j + 1, false), at(i + 1, j + 1, false), at(i + 1, j, false), at(i, j, false));
        quad(at(i, j, true), at(i + 1, j, true), at(i + 1, j + 1, true), at(i, j + 1, true));
      }
    }
    // the four edges, top to underside
    for (let k = 0; k < n; k++) {
      quad(at(k, n, true), at(k + 1, n, true), at(k + 1, n, false), at(k, n, false));
      quad(at(k + 1, 0, true), at(k, 0, true), at(k, 0, false), at(k + 1, 0, false));
      quad(at(0, k, true), at(0, k + 1, true), at(0, k + 1, false), at(0, k, false));
      quad(at(n, k + 1, true), at(n, k, true), at(n, k, false), at(n, k + 1, false));
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.computeVertexNormals();
    return out;
  });
  return P(geom, color);
}

/** Gold dragon-fish finials curling up at the two ends of a ridge `len` long along X, at height y. */
function finials(len, y, z = 0) {
  return [-1, 1].map((s) => P(G.tor(0.012, 0.004, 3, 8, Math.PI * 1.3), gold(), s * (len / 2), y + 0.01, z, { r: [0, 0, s > 0 ? -0.4 : Math.PI + 0.4], noCast: true }));
}

/**
 * The Chinatown gate: four red pillars on white stone feet, a wide middle opening and two narrow
 * ones, painted beams in blue, green and gold, a band of gilt brackets, and three green-tiled
 * roofs with upturned eaves, the middle one highest, gold finials on every ridge; a pair of
 * stone lions guards the foot. The street runs through it along Z. About 0.56 wide, 0.44 tall.
 */
export function weChinaGate() {
  const g = group();
  const add = (...m) => g.add(...m);
  const red = W.cherry;
  const tile = '#2f9a78';
  const tileDark = '#20765b';
  const PH = 0.25; // the pillars' height
  const pillars = [-0.2, -0.1, 0.1, 0.2];
  for (const x of pillars) {
    const tall = Math.abs(x) < 0.15 ? PH + 0.06 : PH;
    add(blk(0.05, 0.03, 0.05, '#f4ead6', x, 0, 0), blk(0.042, 0.008, 0.042, '#e0d2b4', x, 0.03, 0));
    add(cyl(0.014, 0.016, tall, 10, red, x, 0.038, 0));
    add(cyl(0.017, 0.017, 0.01, 10, gold(), x, 0.038 + tall - 0.02, 0));
    // slanting struts from the outer pillars, as on the real gate
    if (Math.abs(x) > 0.15) {
      for (const s of [-1, 1]) add(beam([x, 0.03, s * 0.07], [x, 0.18, s * 0.012], 0.01, red, FLAT));
      for (const s of [-1, 1]) add(blk(0.026, 0.014, 0.026, '#f4ead6', x, 0, s * 0.07));
    }
  }
  // the middle beam and its painted panels, the bracket band, then the middle roof
  const mb = PH + 0.038 + 0.03;
  add(blk(0.26, 0.04, 0.034, red, 0, mb - 0.034, 0));
  add(blk(0.17, 0.026, 0.038, '#2f5fa8', 0, mb - 0.027, 0));
  add(blk(0.13, 0.016, 0.04, tile, 0, mb - 0.022, 0));
  add(blk(0.05, 0.03, 0.042, gold(), 0, mb - 0.03, 0)); // the plaque, blank gold
  add(blk(0.24, 0.012, 0.044, red, 0, mb + 0.006, 0));
  for (let i = 0; i < 11; i++) add(blk(0.012, 0.012, 0.052, i % 2 ? gold() : tile, -0.1 + i * 0.02, mb + 0.018, 0, FLAT));
  add(blk(0.25, 0.006, 0.07, red, 0, mb + 0.03, 0));
  const mr = sweptRoof(0.34, 0.12, 0.07, 0.035, tile);
  mr.position.y = mb + 0.036;
  add(mr);
  add(blk(0.2, 0.012, 0.012, tileDark, 0, mb + 0.1, 0), ...finials(0.2, mb + 0.1));
  add(P(G.sph(0.012, 8, 5), gold(), 0, mb + 0.125, 0, FLAT));
  // the side beams and their lower roofs
  for (const s of [-1, 1]) {
    const sx = s * 0.15;
    const sb = PH + 0.038;
    add(blk(0.12, 0.03, 0.03, red, sx, sb - 0.028, 0));
    add(blk(0.08, 0.018, 0.034, tile, sx, sb - 0.023, 0));
    for (let i = 0; i < 5; i++) add(blk(0.012, 0.01, 0.046, i % 2 ? tile : gold(), sx - 0.04 + i * 0.02, sb + 0.002, 0, FLAT));
    add(blk(0.13, 0.006, 0.06, red, sx, sb + 0.012, 0));
    const r = sweptRoof(0.17, 0.1, 0.05, 0.026, tile);
    r.position.set(sx, sb + 0.018, 0);
    add(r);
    add(blk(0.09, 0.01, 0.01, tileDark, sx, sb + 0.064, 0), ...finials(0.09, sb + 0.064).map((m) => {
      m.position.x += sx;
      return m;
    }));
    // a red lantern hanging in each side opening
    add(box(0.002, 0.03, 0.002, W.black, sx, sb - 0.045, 0, FLAT));
    add(P(G.sph(0.018, 8, 6), lanternRed(), sx, sb - 0.075, 0, { s: [1, 1.2, 1] }));
    add(cyl(0.008, 0.008, 0.005, 6, gold(), sx, sb - 0.058, 0, FLAT), cyl(0.008, 0.008, 0.005, 6, gold(), sx, sb - 0.1, 0, FLAT));
    add(box(0.004, 0.02, 0.004, W.yellow, sx, sb - 0.112, 0, FLAT));
  }
  // the stone lions at the foot of the middle pillars, a ball under one paw
  for (const s of [-1, 1]) {
    const lx = s * 0.1;
    const lz = 0.07;
    add(blk(0.044, 0.024, 0.04, '#e0d2b4', lx, 0, lz));
    add(ball(0.018, '#f4ead6', lx, 0.044, lz - 0.004, { s: [1, 1.1, 1.2] }));
    add(ball(0.016, '#f4ead6', lx, 0.072, lz + 0.006, null, 7, 5));
    for (let i = 0; i < 5; i++) add(ball(0.006, '#e0d2b4', lx + Math.sin(i * 1.26) * 0.014, 0.074 + Math.cos(i * 1.26) * 0.012, lz - 0.004, FLAT, 4, 3)); // the curls of the mane
    add(ball(0.009, s > 0 ? '#e0d2b4' : W.cherry, lx + s * 0.014, 0.034, lz + 0.016, FLAT, 6, 4));
  }
  return g;
}

/** A roast duck hanging by its neck from a hook, glossy brown, as parts at (x, y, z) (the hook's height). */
function duckHung(x, y, z) {
  return [
    box(0.0015, 0.014, 0.0015, '#9aa7b8', x, y - 0.007, z, FLAT),
    P(G.cyl(0.003, 0.004, 0.014, 5), '#b4561f', x, y - 0.02, z, FLAT),
    P(G.sph(0.012, 6, 4), '#c2621f', x, y - 0.038, z, { s: [1, 1.35, 0.85], noCast: true }),
  ];
}

/**
 * A row of Soho houses with Chinatown restaurants on their ground floors, along X, fronts to +z:
 * three to four storeys of brick or stucco, sash windows, and below each a shopfront in red, gold
 * or jade with a little green-tiled canopy whose eaves turn up; roast ducks hang in one window,
 * red lanterns in pairs, a gilt vertical sign (blank) on brackets; a cook takes the air at a door.
 * `n` houses over `length`; varied by seed.
 */
export function weChinatownRow({ length = 0.8, n = 4, seed = 1, floors = 0, back = false } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 11);
  const BRICKS = ['#c9714f', '#b8604a', '#d99a72', '#f3e5c8', '#a85a3e', '#e8cfa8'];
  const FRONTS = [W.cherry, '#1f3f7a', W.jade, W.cherryDark, '#2b2838'];
  const w = length / n;
  const D = 0.16;
  let x0 = -length / 2;
  for (let i = 0; i < n; i++) {
    const x = x0 + w / 2;
    x0 += w;
    const storeys = floors || 3 + Math.floor(Q() * 2);
    const H = 0.07 + storeys * 0.075 + (floors ? [0, 0.026, 0.01, 0.036][i % 4] : 0);
    const wall = BRICKS[Math.floor(Q() * BRICKS.length)];
    const front = FRONTS[(i + seed) % FRONTS.length];
    add(blk(w - 0.004, H, D, wall, x, 0, 0));
    // the upper floors: two or three sash windows a floor, a moulding at each floor line
    const cols = w > 0.17 ? 3 : 2;
    const up = sideOf(x, 0, D / 2 + 0.011, 0, 0.09);
    up.add(...skin(w - 0.004, H - 0.09, openings(w - 0.004, cols, storeys - 1, { y: 0.02, pitch: 0.075, wide: 0.028, tall: 0.044, margin: 0.024 }), wall, { dark: W.window }));
    add(up);
    for (let f = 1; f < storeys; f++) add(box(w - 0.002, 0.004, 0.006, W.stone, x, 0.09 + f * 0.075 - 0.012, D / 2 + 0.012, FLAT));
    if (back) {
      // the back, where the kitchens are: windows on every floor, a lit back door, an extractor
      // box and its duct up the wall, crates of greens by the step
      const bk = sideOf(x, 0, D / 2 + 0.011, 2, 0);
      bk.add(...skin(w - 0.004, H, [...openings(w - 0.004, cols, storeys, { y: 0.03, pitch: 0.075, wide: 0.028, tall: 0.044, margin: 0.024, skip: (col, row) => row === 0 && col === 0 }), [-w * 0.3, 0, 0.026, 0.06, 0]], wall, { dark: W.window }));
      bk.add(blk(0.022, 0.056, 0.002, i % 2 ? lit() : '#24584a', -w * 0.3, 0, -0.006, FLAT));
      add(bk);
      add(blk(0.03, 0.024, 0.016, '#c9ced8', x + w * 0.22, 0.1, -D / 2 - 0.018), box(0.008, H - 0.12, 0.008, '#a9afc2', x + w * 0.22, 0.12 + (H - 0.12) / 2, -D / 2 - 0.018, FLAT));
      add(blk(0.024, 0.016, 0.018, '#8e5a36', x - w * 0.05, 0, -D / 2 - 0.024), blk(0.02, 0.006, 0.014, (i + seed) % 2 ? '#7ed65a' : W.orange, x - w * 0.05, 0.016, -D / 2 - 0.024, FLAT));
    }
    add(box(w + 0.004, 0.01, D + 0.014, wall === '#f3e5c8' ? W.stoneDark : W.stone, x, H + 0.005, 0));
    // a slate mansard with a dormer, or a parapet with chimney pots
    const roofQ = Q();
    if (floors ? (i + seed) % 2 === 0 : roofQ < 0.5) {
      add(P(frustum(w - 0.004, D, w - 0.03, D - 0.06, 0.05), W.slate, x, H + 0.01, 0));
      add(blk(0.03, 0.03, 0.03, W.stone, x, H + 0.02, D / 2 - 0.03), blk(0.022, 0.018, 0.004, W.window, x, H + 0.026, D / 2 - 0.014, FLAT));
    } else {
      add(blk(w - 0.004, 0.024, 0.01, wall, x, H + 0.01, D / 2 - 0.005));
      add(blk(0.024, 0.04, 0.03, wall, x + w * 0.25, H + 0.01, -0.02));
      for (const k of [-1, 1]) add(cyl(0.005, 0.005, 0.016, 5, W.terracotta, x + w * 0.25 + k * 0.006, H + 0.05, -0.02, FLAT));
    }
    // the restaurant front: a coloured frame, a big window, a door, gold trim
    const sf = sideOf(x, 0, D / 2 + 0.013, 0, 0);
    sf.add(...skin(w - 0.006, 0.085, [[-w * 0.12, 0.016, w * 0.48, 0.05, 0], [w * 0.3, 0, 0.03, 0.066, 0]], front, { dark: i % 2 ? '#ffd98a' : W.night, t: 0.008 }));
    sf.add(box(w - 0.006, 0.004, 0.004, gold(), 0, 0.083, 0.002, FLAT));
    add(sf);
    // roast ducks in a row in the window, or a fish tank glowing, or a cake stand
    const show = (i + seed) % 3;
    if (show === 0) {
      for (let k = 0; k < 4; k++) add(...duckHung(x - w * 0.12 + (k - 1.5) * 0.02, 0.07, D / 2 + 0.006));
      add(box(w * 0.46, 0.002, 0.002, '#9aa7b8', x - w * 0.12, 0.071, D / 2 + 0.006, FLAT));
    } else if (show === 1) {
      add(blk(w * 0.36, 0.034, 0.02, glow('#7fd0ee', '#3fa8d0', 0.35), x - w * 0.12, 0.024, D / 2 + 0.004, FLAT));
      add(ball(0.006, W.orange, x - w * 0.12 - 0.01, 0.04, D / 2 + 0.014, FLAT, 5, 3), ball(0.005, W.red, x - w * 0.12 + 0.012, 0.034, D / 2 + 0.014, FLAT, 5, 3));
    } else {
      for (let k = 0; k < 3; k++) add(cyl(0.01, 0.012, 0.012, 8, ['#ffe1a8', '#ffb3c6', '#fff1d6'][k], x - w * 0.12 + (k - 1) * 0.026, 0.028, D / 2 + 0.004, FLAT));
    }
    // the little tiled canopy with turned-up corners over the shopfront
    const c = sweptRoof(w - 0.01, 0.05, 0.022, 0.012, i % 2 ? '#2f9a78' : '#20765b');
    c.position.set(x, 0.092, D / 2 + 0.03);
    add(c);
    add(box(w - 0.012, 0.006, 0.006, W.cherry, x, 0.09, D / 2 + 0.05, FLAT));
    // a pair of red lanterns under the canopy, a vertical gilt sign on brackets
    for (const s of [-1, 1]) {
      const lx = x + s * (w / 2 - 0.022);
      add(box(0.0015, 0.012, 0.0015, W.black, lx, 0.084, D / 2 + 0.04, FLAT));
      add(P(G.sph(0.011, 7, 5), lanternRed(), lx, 0.068, D / 2 + 0.04, { s: [1, 1.2, 1], noCast: true }));
      add(box(0.003, 0.01, 0.003, W.yellow, lx, 0.051, D / 2 + 0.04, FLAT));
    }
    if (Q() < 0.7) {
      const sx = x + w / 2 - 0.016;
      add(blk(0.022, 0.1, 0.006, W.cherry, sx, 0.12, D / 2 + 0.03));
      add(blk(0.016, 0.09, 0.008, gold(), sx, 0.125, D / 2 + 0.03, FLAT));
      add(box(0.004, 0.004, 0.024, W.black, sx, 0.215, D / 2 + 0.018, FLAT), box(0.004, 0.004, 0.024, W.black, sx, 0.13, D / 2 + 0.018, FLAT));
    }
    // flower boxes or a little balcony on the first floor, by chance
    if (Q() < 0.5) {
      add(blk(w * 0.6, 0.012, 0.016, '#8e5a36', x, 0.104, D / 2 + 0.02));
      for (let k = 0; k < 4; k++) add(ball(0.007, k % 2 ? W.leaf : FLOWERS[(k + i) % FLOWERS.length], x + (k - 1.5) * w * 0.14, 0.12, D / 2 + 0.02, FLAT, 5, 3));
    }
  }
  // a cook in whites on a step at a door, taking a breather
  const cx = -length / 2 + w * (1 + ((seed | 0) % Math.max(1, n - 1))) - w * 0.2;
  add(...personParts(W.white, { head: SKIN[(seed | 0) % 3], x: cx, z: D / 2 + 0.05 }));
  add(cyl(0.028, 0.022, 0.03, 8, W.white, cx, 0.152, D / 2 + 0.05, FLAT));
  return g;
}

/**
 * Strings of red lanterns hung across a street: `n` wires along X, `length` long, sagging
 * between two posts (when `posts`), at `height`, `gap` apart along Z, each with a row of red
 * and a few gold lanterns. They sway in the breeze, and swing hard while the lion dances past
 * (the scene's seconds 2 to 9).
 */
export function weLanterns({ length = 0.7, n = 2, gap = 0.18, height = 0.3, posts = true, seed = 1 } = {}) {
  const g = group();
  const strings = [];
  for (let s = 0; s < n; s++) {
    const z = (s - (n - 1) / 2) * gap;
    const k = Math.max(3, Math.round(length / 0.07));
    const str = fuse(`weLanternString|${length}|${height}|${k}|${(seed + s) % 3}`, () => {
      const parts = [];
      const pts = [];
      for (let i = 0; i <= 12; i++) {
        const u = i / 12 - 0.5;
        pts.push([u * length, -0.04 * (1 - 4 * u * u), 0]);
      }
      parts.push(P(bar(pts, 0.0015, { sides: 3 }), W.black, 0, 0, 0, FLAT));
      for (let i = 0; i < k; i++) {
        const u = (i + 0.5) / k - 0.5;
        const y = -0.04 * (1 - 4 * u * u);
        const goldOne = (i + seed + s) % 5 === 2;
        parts.push(box(0.0015, 0.012, 0.0015, W.black, u * length, y - 0.006, 0, FLAT));
        parts.push(P(G.sph(0.014, 7, 5), goldOne ? glow('#ffcb47', '#ff9a00', 0.6) : lanternRed(), u * length, y - 0.026, 0, { s: [1, 1.15, 1], noCast: true }));
        parts.push(P(G.cyl(0.007, 0.007, 0.004, 5), gold(), u * length, y - 0.011, 0, FLAT), P(G.cyl(0.007, 0.007, 0.004, 5), gold(), u * length, y - 0.042, 0, FLAT));
        parts.push(box(0.003, 0.014, 0.003, W.yellow, u * length, y - 0.051, 0, FLAT));
      }
      return parts;
    });
    str.position.set(0, height, z);
    g.add(str);
    strings.push([str, s]);
    if (posts) {
      for (const e of [-1, 1]) {
        g.add(cyl(0.005, 0.007, height + 0.01, 6, W.cherryDark, e * length / 2, 0, z));
        g.add(P(G.sph(0.008, 6, 4), gold(), e * length / 2, height + 0.016, z, FLAT));
        g.add(cyl(0.012, 0.014, 0.012, 6, W.cherryDark, e * length / 2, 0, z));
      }
    }
  }
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const hard = s < 0 ? 0 : hump(s, 2, 9.5);
    for (const [str, i] of strings) str.rotation.x = Math.sin(env.t * (1.3 + hard * 2.2) + i * 1.7 + ph) * (0.06 + hard * 0.3);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The pagoda phone box of Chinatown: a red kiosk with its many-paned glass, crowned by a little
 * two-tiered pagoda roof in green tiles with turned-up eaves and a gold finial; by seed somebody
 * is inside, on the phone. About 0.08 square, 0.28 tall.
 */
export function wePagodaPhone({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const red = W.cherry;
  const S = 0.08;
  const H = 0.18;
  add(blk(S + 0.01, 0.008, S + 0.01, '#b9a798', 0, 0, 0));
  add(blk(S, H, S, red, 0, 0.008, 0));
  for (let k = 0; k < 4; k++) {
    const f = sideOf(0, 0, S / 2 + 0.006, k, 0.008);
    f.add(...skin(S - 0.004, H - 0.03, [[0, 0.02, S - 0.026, 0.12, 0]], red, { dark: k === 0 && seed % 2 ? '#bfe6f2' : '#bfe6f2', t: 0.004 }));
    for (let i = 1; i < 3; i++) f.add(box(0.003, 0.12, 0.003, red, (i - 1.5) * 0.018, 0.08, -0.002, FLAT));
    for (let i = 1; i < 6; i++) f.add(box(S - 0.026, 0.003, 0.003, red, 0, 0.02 + i * 0.02, -0.002, FLAT));
    f.add(box(S - 0.02, 0.012, 0.004, '#f4ead6', 0, H - 0.012, 0.001, FLAT)); // the blank, lit band at the top
    add(f);
  }
  add(blk(S + 0.012, 0.008, S + 0.012, red, 0, H + 0.006, 0));
  const r1 = sweptRoof(S + 0.05, S + 0.05, 0.03, 0.016, '#2f9a78');
  r1.position.y = H + 0.012;
  add(r1);
  add(blk(S - 0.02, 0.022, S - 0.02, red, 0, H + 0.036, 0));
  const r2 = sweptRoof(S + 0.016, S + 0.016, 0.026, 0.012, '#20765b');
  r2.position.y = H + 0.054;
  add(r2);
  add(P(turned([[0, 0], [0.008, 0], [0.004, 0.01], [0.007, 0.018], [0, 0.04]], 6), gold(), 0, H + 0.074, 0, FLAT));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(P(G.sph(0.004, 4, 3), gold(), dx * (S / 2 + 0.024), H + 0.034, dz * (S / 2 + 0.024), FLAT));
  if (seed % 2) {
    add(...personParts(pick(rng(seed), COATS), { head: SKIN[seed % 3], x: 0, y: 0.008, z: 0 }).map((m) => {
      m.scale.multiplyScalar(0.92);
      return m;
    }));
    add(box(0.008, 0.024, 0.008, '#26252e', 0.026, 0.122, 0.006, { r: [0, 0, 0.3], noCast: true }));
  }
  return g;
}

/**
 * Nelson's Column, pushed very tall: a stepped granite base, the square pedestal with a bronze
 * relief let into each face, four low plinths running out north, south, east and west for the
 * lions (the lions themselves belong to the scene, weLionScene); a fluted granite shaft with a
 * moulded foot, a bronze Corinthian capital, a round drum, and the admiral on top in his sideways
 * hat, an empty sleeve pinned across his coat, leaning on his sword by a coil of rope, a pigeon on
 * his hat. About 0.6 across with the plinths, 1.36 tall.
 */
export function weNelsonColumn() {
  const g = group();
  const add = (...m) => g.add(...m);
  const granite = '#e9dfcf';
  const graniteShade = '#d3c6b1';
  const graniteDark = '#b7a892';
  const bronze = '#4c6b5f';
  const bronzeDark = '#35504a';
  // the stepped base
  add(blk(0.3, 0.02, 0.3, graniteDark, 0, 0, 0));
  add(blk(0.27, 0.02, 0.27, graniteShade, 0, 0.02, 0));
  add(blk(0.24, 0.02, 0.24, granite, 0, 0.04, 0));
  // the four lion plinths, long low blocks out from the base, with a moulded top
  for (let k = 0; k < 4; k++) {
    const a = k * RIGHT;
    const out = 0.2;
    const px = Math.sin(a) * out;
    const pz = Math.cos(a) * out;
    const along = k % 2 === 0;
    add(blk(along ? 0.1 : 0.2, 0.05, along ? 0.2 : 0.1, graniteShade, px, 0, pz));
    add(blk(along ? 0.108 : 0.208, 0.008, along ? 0.208 : 0.108, granite, px, 0.05, pz));
    add(blk(along ? 0.112 : 0.212, 0.006, along ? 0.212 : 0.112, graniteDark, px, 0, pz));
  }
  // the pedestal with its bronze reliefs, a cornice and a blocking course
  const PY = 0.06;
  add(blk(0.17, 0.16, 0.17, granite, 0, PY, 0));
  add(blk(0.186, 0.014, 0.186, graniteShade, 0, PY, 0));
  for (let k = 0; k < 4; k++) {
    const f = sideOf(0, 0, 0.085, k, PY + 0.03);
    f.add(blk(0.12, 0.09, 0.006, bronzeDark, 0, 0, 0.002));
    f.add(blk(0.11, 0.08, 0.004, bronze, 0, 0.005, 0.006));
    // little figures in relief: a battle at sea, by bumps of bronze
    for (let i = 0; i < 5; i++) f.add(blk(0.01, 0.03 + (i % 2) * 0.012, 0.006, bronzeDark, -0.04 + i * 0.02, 0.016, 0.009, FLAT));
    f.add(box(0.08, 0.004, 0.004, bronzeDark, 0, 0.07, 0.009, FLAT));
    add(f);
  }
  add(...cornice(0.17, 0.17, PY + 0.16, graniteShade, { steps: 2, out: 0.01, h: 0.01 }));
  add(blk(0.15, 0.03, 0.15, granite, 0, PY + 0.18, 0));
  // the shaft: a moulded foot, then a fluted shaft that narrows a little
  const SY = PY + 0.21;
  const SH = 0.78;
  add(P(turned([[0, 0], [0.06, 0], [0.06, 0.014], [0.052, 0.022], [0.056, 0.03], [0.046, 0.042], [0.042, 0.05], [0, 0.05]], 16), graniteShade, 0, SY, 0));
  add(P(turned([[0, 0], [0.042, 0], [0.04, SH * 0.3], [0.036, SH * 0.7], [0.033, SH], [0, SH]], 16), granite, 0, SY + 0.05, 0));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU + TAU / 32;
    add(beam([Math.sin(a) * 0.0405, SY + 0.06, Math.cos(a) * 0.0405], [Math.sin(a) * 0.0325, SY + 0.04 + SH, Math.cos(a) * 0.0325], 0.004, graniteShade, FLAT));
  }
  // the bronze capital: a bell of acanthus, volutes at its corners, the square abacus
  const CY = SY + 0.05 + SH;
  add(P(turned([[0, 0], [0.036, 0], [0.042, 0.02], [0.052, 0.04], [0.06, 0.052], [0, 0.052]], 12), bronze, 0, CY, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(P(G.cone(0.012, 0.03, 4), bronzeDark, Math.sin(a) * 0.04, CY + 0.02, Math.cos(a) * 0.04, { r: [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4], noCast: true }));
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(P(G.tor(0.008, 0.004, 3, 6), bronzeDark, dx * 0.05, CY + 0.046, dz * 0.05, { r: [0, Math.atan2(dx, dz) + RIGHT, 0], noCast: true }));
  add(blk(0.13, 0.016, 0.13, bronzeDark, 0, CY + 0.052, 0));
  // the drum the statue stands on
  const DY = CY + 0.068;
  add(P(turned([[0, 0], [0.05, 0], [0.046, 0.01], [0.044, 0.05], [0.05, 0.056], [0.05, 0.064], [0, 0.064]], 12), granite, 0, DY, 0));
  // the admiral, in grey stone, facing south down Whitehall (+z)
  const NY = DY + 0.064;
  const adm = group(0, NY, 0);
  adm.scale.setScalar(1.45);
  add(adm);
  const stone = '#c9c4ba';
  const stoneDark = '#aaa49a';
  adm.add(cyl(0.022, 0.03, 0.04, 8, stoneDark, 0, 0, 0)); // the coat's skirts
  adm.add(cyl(0.022, 0.024, 0.05, 8, stone, 0, 0.04, 0)); // the body
  adm.add(box(0.05, 0.012, 0.03, stone, 0, 0.088, 0)); // the shoulders
  adm.add(box(0.008, 0.044, 0.008, stoneDark, 0.012, 0.064, 0.022, { r: [0, 0, 1.1], noCast: true })); // the empty sleeve pinned across
  adm.add(box(0.008, 0.05, 0.008, stone, -0.03, 0.07, 0.004, { r: [0, 0, -0.18] })); // the arm resting on the sword
  adm.add(beam([-0.036, 0.046, 0.008], [-0.04, 0, 0.012], 0.004, stoneDark, FLAT)); // the sword
  adm.add(P(G.sph(0.016, 7, 5), stone, 0, 0.108, 0.002)); // the head
  // the bicorne, worn sideways (its points to either shoulder)
  adm.add(P(G.cyl(0.022, 0.022, 0.006, 10, Math.PI), stoneDark, 0, 0.122, 0, { r: [RIGHT, 0, RIGHT], s: [1, 1, 1.3], noCast: true }));
  adm.add(box(0.05, 0.016, 0.01, stoneDark, 0, 0.128, 0, { r: [0, 0, 0] }));
  adm.add(P(G.tor(0.016, 0.006, 4, 8), stoneDark, 0.03, 0.004, -0.014, { r: [RIGHT, 0, 0], noCast: true })); // the coil of rope
  // a pigeon on the hat
  adm.add(ball(0.009, '#8d93a8', 0.008, 0.142, 0, { s: [1.4, 0.9, 1], r: [0, 0.4, 0] }), ball(0.006, '#a9afc2', 0.02, 0.15, 0.004, FLAT, 5, 3));
  return g;
}

/**
 * A Trafalgar fountain; the square has two and they differ. kind 0: a basin with lobes like a
 * four-leafed clover, a tall stem of two bowls and a high jet. kind 1: a round basin, a wide
 * shell bowl on a pedestal, and bronze mermaids and dolphins at the rim spouting into it. Water
 * glints and the jets play. About 0.34 across.
 */
export function weFountain({ kind = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const stone = '#ece2d0';
  const stoneShade = '#d6c8b0';
  const water = glow('#8fdcf5', '#4ab7e0', 0.25);
  const R = 0.16;
  if (kind === 0) {
    // the clover basin: four rounded lobes and a square middle
    for (let k = 0; k < 4; k++) {
      const a = k * RIGHT + Math.PI / 4;
      const cx = Math.sin(a) * 0.07;
      const cz = Math.cos(a) * 0.07;
      add(cyl(0.1, 0.1, 0.03, 14, stoneShade, cx, 0, cz));
    }
    add(blk(0.16, 0.03, 0.16, stoneShade, 0, 0, 0));
    for (let k = 0; k < 4; k++) {
      const a = k * RIGHT + Math.PI / 4;
      add(cyl(0.09, 0.09, 0.03, 14, water, Math.sin(a) * 0.07, 0.002, Math.cos(a) * 0.07, FLAT));
    }
    add(blk(0.15, 0.03, 0.15, water, 0, 0.002, 0, FLAT));
    for (let k = 0; k < 4; k++) {
      const a = k * RIGHT + Math.PI / 4;
      add(P(G.tor(0.095, 0.008, 3, 14), stone, Math.sin(a) * 0.07, 0.032, Math.cos(a) * 0.07, { r: [RIGHT, 0, 0], noCast: true }));
    }
    add(P(turned([[0, 0], [0.04, 0], [0.026, 0.02], [0.016, 0.07], [0.02, 0.09], [0.08, 0.1], [0.085, 0.11], [0.02, 0.11], [0.012, 0.15], [0.016, 0.17], [0.05, 0.18], [0.052, 0.19], [0.012, 0.19], [0.008, 0.21], [0, 0.21]], 14), stone, 0, 0.02, 0));
    add(cyl(0.078, 0.078, 0.006, 14, water, 0, 0.125, 0, FLAT), cyl(0.046, 0.046, 0.006, 12, water, 0, 0.205, 0, FLAT));
  } else {
    add(cyl(R, R, 0.034, 20, stoneShade, 0, 0, 0));
    add(P(G.tor(R, 0.009, 3, 20), stone, 0, 0.034, 0, { r: [RIGHT, 0, 0], noCast: true }));
    add(cyl(R - 0.008, R - 0.008, 0.032, 20, water, 0, 0.003, 0, FLAT));
    add(P(turned([[0, 0], [0.034, 0], [0.024, 0.02], [0.018, 0.08], [0.03, 0.09], [0.1, 0.11], [0.104, 0.122], [0.03, 0.118], [0.016, 0.13], [0, 0.13]], 16), stone, 0, 0.02, 0));
    add(cyl(0.094, 0.094, 0.006, 16, water, 0, 0.13, 0, FLAT));
    // the bronze group at the rim: three mermaids and three dolphins, turn about
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const x = Math.sin(a) * (R - 0.02);
      const z = Math.cos(a) * (R - 0.02);
      if (i % 2) {
        // a dolphin, nose down, tail curled up, spouting inward
        add(P(G.sph(0.016, 7, 5), W.bronze, x, 0.06, z, { s: [1, 1.5, 1], r: [0, a, 0.4] }));
        add(P(G.cone(0.01, 0.03, 5), W.bronzeDark, x * 0.93, 0.03, z * 0.93, { r: [Math.PI, 0, 0], noCast: true }));
        add(P(G.tor(0.012, 0.004, 3, 6, Math.PI), W.bronzeDark, x * 1.04, 0.092, z * 1.04, { r: [0, a, 0], noCast: true }));
      } else {
        // a mermaid sitting on the rim, her tail curled into the water, a shell held up
        add(cyl(0.008, 0.012, 0.034, 6, W.bronze, x, 0.04, z));
        add(P(G.sph(0.009, 6, 4), W.bronze, x, 0.082, z));
        add(P(G.tor(0.014, 0.005, 3, 6, Math.PI), W.bronzeDark, x * 0.92, 0.038, z * 0.92, { r: [0, a + RIGHT, RIGHT], noCast: true }));
        add(box(0.004, 0.03, 0.004, W.bronze, x * 0.96, 0.09, z * 0.96, { r: [0.3, a, 0], noCast: true }));
        add(P(G.dome(0.008, 6, 2), W.bronzeDark, x * 0.92, 0.106, z * 0.92, FLAT));
      }
    }
  }
  // the jets: white plumes that rise and fall; spouts from the dolphins on kind 1
  const jets = live(group());
  if (kind === 0) {
    jets.add(P(G.cone(0.012, 0.16, 6), mat('#e9f8ff', { transparent: true, opacity: 0.8 }), 0, 0.31, 0, FLAT));
    jets.add(P(G.sph(0.02, 6, 4), mat('#e9f8ff', { transparent: true, opacity: 0.7 }), 0, 0.39, 0, FLAT));
  } else {
    jets.add(P(G.cone(0.01, 0.12, 6), mat('#e9f8ff', { transparent: true, opacity: 0.8 }), 0, 0.21, 0, FLAT));
    for (let i = 1; i < 6; i += 2) {
      const a = (i / 6) * TAU;
      jets.add(beam([Math.sin(a) * (R - 0.03), 0.06, Math.cos(a) * (R - 0.03)], [Math.sin(a) * 0.09, 0.03, Math.cos(a) * 0.09], 0.006, mat('#e9f8ff', { transparent: true, opacity: 0.75 }), FLAT));
    }
  }
  g.add(ghost(jets));
  g.userData.tick = (env, ph = 0) => {
    const k = 1 + Math.sin(env.t * 3.1 + ph) * 0.08;
    jets.scale.set(1, k, 1);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The National Gallery along the north of the square: a long, low Portland front on a terrace,
 * wings of pilasters and blind niches, a portico of eight Corinthian columns under a pediment in
 * the middle with the little dome on its drum behind, and a pepper-pot turret at each end of the
 * portico's wings; wide steps down to the square. On the steps a painter at her easel copies the
 * Column. Front to +z; about 0.86 x 0.3, 0.38 tall with the dome.
 */
export function weGallery({ length = 0.86 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const st = W.portland;
  const sh = W.portlandShade;
  const dk = W.portlandDark;
  const D = 0.2;
  const H = 0.17;
  const T = 0.03; // the terrace it stands on
  const zf = D / 2; // its front
  add(blk(length + 0.04, T, D + 0.1, '#d9cdb8', 0, 0, 0.03));
  for (const s of [-1, 1]) {
    const rl = (length - 0.36) / 2;
    add(...railing(rl, 0.022, dk, { pitch: 0.02, bar: 0.006, x: s * (0.18 + rl / 2), y: T, z: zf + 0.075 }));
  }
  // the long body and its rusticated foot
  add(blk(length, H, D, sh, 0, T, 0));
  add(blk(length + 0.008, 0.03, D + 0.008, dk, 0, T, 0));
  // the wings' fronts: pilasters between blind niches, a frieze, the balustrade on top
  const wingW = (length - 0.26) / 2;
  for (const s of [-1, 1]) {
    const wx = s * (0.13 + wingW / 2);
    const f = sideOf(wx, 0, zf + 0.011, 0, T + 0.03);
    f.add(...skin(wingW, H - 0.05, bays(5, wingW / 5.4, (x) => [[x, 0.016, 0.024, 0.05, 1]]), st, { dark: dk }));
    for (let i = 0; i <= 5; i++) f.add(blk(0.01, H - 0.05, 0.006, sh, (i / 5 - 0.5) * (wingW - 0.02), 0, 0.002, FLAT));
    add(f);
    // a pepper-pot turret where each wing meets the portico: a drum and a little dome
    const px = s * 0.15;
    add(cyl(0.028, 0.028, 0.05, 10, st, px, T + H, zf - 0.04));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      add(blk(0.006, 0.05, 0.006, sh, px + Math.sin(a) * 0.028, T + H, zf - 0.04 + Math.cos(a) * 0.028, FLAT));
    }
    add(P(turned([[0, 0], [0.032, 0], [0.028, 0.014], [0.018, 0.028], [0.006, 0.036], [0, 0.04]], 10), '#7f95a8', px, T + H + 0.05, zf - 0.04));
    add(P(G.sph(0.006, 6, 4), gold(), px, T + H + 0.094, zf - 0.04, FLAT));
    // a corner pavilion at the far end of each wing, a little forward and taller
    const ex = s * (length / 2 - 0.05);
    add(blk(0.106, H + 0.02, D + 0.04, st, ex, T, 0.02));
    const pf = sideOf(ex, 0.02, (D + 0.04) / 2 + 0.011, 0, T + 0.03);
    pf.add(...skin(0.1, H - 0.03, [[0, 0.02, 0.034, 0.07, 1]], st, { dark: dk }));
    pf.add(blk(0.008, H - 0.03, 0.006, sh, -0.04, 0, 0.002, FLAT), blk(0.008, H - 0.03, 0.006, sh, 0.04, 0, 0.002, FLAT));
    add(pf);
    add(box(0.11, 0.012, D + 0.05, sh, ex, T + H + 0.026, 0.02));
    add(blk(0.06, 0.022, 0.03, st, ex, T + H + 0.032, 0.02 + (D + 0.04) / 2 - 0.02));
  }
  add(...cornice(length, D, T + H, sh, { steps: 2, out: 0.008, h: 0.009 }));
  add(...railing(length - 0.24, 0.018, st, { pitch: 0.012, bar: 0.005, x: 0, y: T + H + 0.018, z: zf + 0.004 }));
  add(P(frustum(length - 0.24, D - 0.02, length - 0.3, D - 0.1, 0.03), W.slate, 0, T + H + 0.018, -0.005));
  // the portico: eight columns, the entablature, the pediment, steps up to it
  const PW = 0.26;
  const pz = zf + 0.05;
  for (let i = 0; i < 5; i++) add(blk(0.34 - i * 0.004, T - 0.006 * (i + 1), 0.016, i % 2 ? sh : st, 0, 0, zf + 0.088 + 0.016 * i));
  add(blk(PW + 0.02, 0.016, 0.1, st, 0, T, pz - 0.01));
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * (PW / 7.6);
    add(column(H - 0.004, 0.0085, st, { x, y: T + 0.016, z: pz + 0.03, seg: 8 }));
    add(cyl(0.013, 0.0085, 0.014, 8, sh, x, T + 0.016 + H - 0.024, pz + 0.03));
  }
  const ey = T + 0.012 + H;
  add(blk(PW + 0.02, 0.026, 0.1, st, 0, ey, pz - 0.006));
  add(box(PW + 0.03, 0.008, 0.106, sh, 0, ey + 0.03, pz - 0.006));
  add(P(pediment(PW + 0.03, 0.06, 0.1), st, 0, ey + 0.034, pz - 0.006));
  add(P(pediment(PW - 0.03, 0.044, 0.004), dk, 0, ey + 0.04, pz + 0.046));
  // the dome on its drum, behind the pediment
  const dz = -0.01;
  add(cyl(0.06, 0.06, 0.07, 14, st, 0, T + H + 0.02, dz));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    add(blk(0.008, 0.07, 0.008, sh, Math.sin(a) * 0.06, T + H + 0.02, dz + Math.cos(a) * 0.06, FLAT));
  }
  add(cyl(0.066, 0.066, 0.01, 14, sh, 0, T + H + 0.09, dz));
  add(P(turned([[0, 0], [0.062, 0], [0.058, 0.02], [0.046, 0.042], [0.028, 0.058], [0.012, 0.066], [0, 0.068]], 14), '#7f95a8', 0, T + H + 0.1, dz));
  add(cyl(0.012, 0.014, 0.03, 8, st, 0, T + H + 0.166, dz));
  add(P(turned([[0, 0], [0.016, 0], [0.008, 0.012], [0, 0.02]], 8), '#7f95a8', 0, T + H + 0.196, dz));
  add(P(G.sph(0.006, 6, 4), gold(), 0, T + H + 0.22, dz, FLAT));
  // the painter at her easel on the terrace, copying the view
  const ix = 0.3;
  const iz = zf + 0.05;
  add(...personParts('#ff8fb0', { head: SKIN[0], hat: '#2f6fd0', x: ix, y: T, z: iz }));
  add(beam([ix - 0.016, T, iz + 0.05], [ix, T + 0.12, iz + 0.04], 0.004, '#8e5a36', FLAT), beam([ix + 0.016, T, iz + 0.05], [ix, T + 0.12, iz + 0.04], 0.004, '#8e5a36', FLAT), beam([ix, T, iz + 0.02], [ix, T + 0.12, iz + 0.04], 0.004, '#8e5a36', FLAT));
  add(box(0.05, 0.04, 0.004, W.white, ix, T + 0.1, iz + 0.047, { r: [-0.15, 0, 0], noCast: true }));
  add(box(0.004, 0.03, 0.002, '#7f95a8', ix + 0.006, T + 0.1, iz + 0.05, { r: [-0.15, 0, 0], noCast: true }), box(0.03, 0.006, 0.002, '#8fdcf5', ix, T + 0.115, iz + 0.05, { r: [-0.15, 0, 0], noCast: true }));
  return g;
}

/**
 * St Martin-in-the-Fields: a temple front of six Corinthian columns under a pediment, a long
 * body with two storeys of round-headed windows, and rising out of the roof behind the pediment
 * the steeple, pushed tall: a square clock stage with a dial on every side, an open belfry, an
 * octagonal lantern and a slender obelisk spire with a gilt ball and vane. Front to +z; about
 * 0.26 x 0.46, 0.9 tall.
 */
export function weStMartin() {
  const g = group();
  const add = (...m) => g.add(...m);
  const st = W.portland;
  const sh = W.portlandShade;
  const dk = W.portlandDark;
  const BW = 0.24;
  const BL = 0.34;
  const H = 0.2;
  const zb = -0.06;
  const front = zb + BL / 2;
  add(blk(BW + 0.03, 0.014, BL + 0.12, sh, 0, 0, zb + 0.05));
  for (let i = 0; i < 3; i++) add(blk(BW + 0.04 - i * 0.012, 0.005, 0.014, i % 2 ? sh : st, 0, 0.014 - 0.005 * (i + 1), front + 0.12 - i * 0.012));
  add(blk(BW, H, BL, sh, 0, 0.014, zb));
  for (const side of [1, 3]) {
    const f = sideOf(0, zb, BW / 2 + 0.011, side, 0.014);
    f.add(...skin(BL - 0.02, H, [...bays(5, 0.062, (x) => [[x, 0.024, 0.028, 0.04, 1], [x, 0.11, 0.028, 0.05, 1]])], st, { dark: W.window }));
    for (let i = 0; i <= 5; i++) f.add(blk(0.01, H, 0.005, sh, (i / 5 - 0.5) * (BL - 0.04), 0, 0.002, FLAT));
    add(f);
  }
  add(...cornice(BW, BL, 0.014 + H, sh, { steps: 2, out: 0.008, h: 0.009, z: zb }));
  add(...railing(BL - 0.04, 0.016, st, { pitch: 0.012, bar: 0.005 }).map((m) => {
    m.rotation.y = RIGHT;
    const x = m.position.x;
    m.position.set(BW / 2 - 0.004, 0.014 + H + 0.018 + m.position.y, zb - x);
    return m;
  }));
  add(P(ridgeRoof(BW - 0.01, BL, 0.07, 0), W.slate, 0, 0.014 + H + 0.018, zb));
  // the temple front: six columns, an entablature, the pediment running into the roof
  const pz = front + 0.06;
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * (BW / 5.6);
    add(column(H - 0.004, 0.0095, st, { x, y: 0.014, z: pz, seg: 8 }));
    add(cyl(0.014, 0.0095, 0.014, 8, sh, x, 0.014 + H - 0.022, pz));
  }
  add(blk(BW + 0.012, 0.024, 0.1, st, 0, 0.014 + H - 0.004, front + 0.03));
  add(box(BW + 0.02, 0.008, 0.106, sh, 0, 0.014 + H + 0.024, front + 0.03));
  add(P(pediment(BW + 0.02, 0.07, 0.1), st, 0, 0.014 + H + 0.028, front + 0.03));
  add(P(pediment(BW - 0.03, 0.05, 0.004), dk, 0, 0.014 + H + 0.034, front + 0.082));
  add(P(G.cyl(0.012, 0.012, 0.005, 10), W.window, 0, 0.014 + H + 0.054, front + 0.085, { r: [RIGHT, 0, 0], noCast: true }));
  // the steeple, rising from the roof just behind the pediment
  const sz = front - 0.06;
  let y = 0.014 + H + 0.018;
  add(blk(0.09, 0.1, 0.09, st, 0, y, sz));
  y += 0.1;
  add(box(0.1, 0.01, 0.1, sh, 0, y + 0.005, sz));
  y += 0.01;
  // the clock stage: a dial on each face
  add(blk(0.08, 0.07, 0.08, st, 0, y, sz));
  for (let k = 0; k < 4; k++) {
    const f = sideOf(0, sz, 0.042, k, y + 0.035);
    f.add(P(G.cyl(0.024, 0.024, 0.004, 14), W.night, 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
    f.add(P(G.tor(0.024, 0.003, 3, 14), gold(), 0, 0, 0.002, FLAT));
    f.add(box(0.003, 0.018, 0.002, gold(), 0, 0.007, 0.004, FLAT), box(0.012, 0.003, 0.002, gold(), 0.005, 0, 0.004, FLAT));
    add(f);
  }
  y += 0.07;
  add(box(0.09, 0.01, 0.09, sh, 0, y + 0.005, sz));
  y += 0.01;
  // the belfry: open arches on every side, urns at the corners
  add(blk(0.05, 0.08, 0.05, W.night, 0, y, sz));
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    add(blk(0.018, 0.08, 0.018, st, dx * 0.03, y, sz + dz * 0.03));
    add(P(turned([[0, 0], [0.006, 0], [0.003, 0.006], [0.007, 0.014], [0.002, 0.02], [0, 0.024]], 6), st, dx * 0.034, y + 0.09, sz + dz * 0.034));
  }
  for (let k = 0; k < 4; k++) {
    const f = sideOf(0, sz, 0.038, k, y);
    f.add(P(holed(0.074, 0.08, 0.006, [[0, 0, 0.034, 0.05, 1]]), st, 0, 0, -0.003));
    add(f);
  }
  y += 0.08;
  add(box(0.08, 0.01, 0.08, sh, 0, y + 0.005, sz));
  y += 0.01;
  // the octagonal lantern with round windows
  add(cyl(0.03, 0.032, 0.06, 8, st, 0, y, sz));
  for (let i = 0; i < 8; i += 2) {
    const a = (i / 8) * TAU + TAU / 16;
    add(P(G.cyl(0.008, 0.008, 0.004, 8), W.night, Math.sin(a) * 0.031, y + 0.032, sz + Math.cos(a) * 0.031, { r: [RIGHT, a, 0], noCast: true }));
  }
  y += 0.06;
  add(cyl(0.036, 0.036, 0.008, 8, sh, 0, y, sz));
  y += 0.008;
  // the obelisk spire, the ball and the vane
  add(P(G.cone(0.026, 0.2, 8), st, 0, y + 0.1, sz));
  add(P(G.sph(0.008, 6, 4), gold(), 0, y + 0.205, sz, FLAT));
  add(box(0.002, 0.03, 0.002, W.black, 0, y + 0.225, sz, FLAT), box(0.022, 0.008, 0.002, gold(), 0.009, y + 0.236, sz, FLAT));
  // a choir boy late for evensong runs up the steps, music under his arm
  add(...personParts('#c22a2a', { head: SKIN[2], x: 0.07, y: 0.004, z: front + 0.12 }).map((m) => {
    m.scale.multiplyScalar(0.7);
    m.position.y = 0.004 + (m.position.y - 0.004) * 0.7;
    return m;
  }));
  add(box(0.044, 0.024, 0.044, W.white, 0.07, 0.004 + 0.06, front + 0.12, { r: [0, 0.3, 0] })); // his surplice
  return g;
}

/**
 * The fourth plinth and the odd thing on it this year: a giant pink flamingo on one leg in a
 * bowler hat, with a pigeon on the hat looking very pleased with itself. About 0.14 square,
 * 0.42 tall.
 */
export function weFourthPlinth() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.16, 0.02, 0.16, '#d6c8b0', 0, 0, 0));
  add(blk(0.13, 0.13, 0.13, W.portland, 0, 0.02, 0));
  add(...cornice(0.13, 0.13, 0.15, W.portlandShade, { steps: 2, out: 0.008, h: 0.008 }));
  add(blk(0.12, 0.012, 0.12, W.portland, 0, 0.166, 0));
  const pink = '#ff7fa8';
  const pinkDark = '#e05a88';
  const y = 0.178;
  add(cyl(0.024, 0.03, 0.008, 10, pinkDark, 0, y, 0)); // the foot
  add(beam([0, y, 0], [0.004, y + 0.11, 0], 0.007, pinkDark, FLAT)); // the standing leg
  add(beam([0.004, y + 0.11, 0], [0.03, y + 0.09, 0.004], 0.006, pinkDark, FLAT), beam([0.03, y + 0.09, 0.004], [0.006, y + 0.07, 0.004], 0.006, pinkDark, FLAT)); // the tucked leg
  add(P(G.sph(0.05, 10, 7), pink, 0, y + 0.14, 0, { s: [1.3, 0.9, 0.85] }));
  add(P(G.sph(0.03, 8, 5), pinkDark, -0.05, y + 0.15, 0, { s: [1.2, 0.6, 0.7] })); // the tail feathers
  const neck = [[0.05, y + 0.15, 0], [0.07, y + 0.2, 0], [0.04, y + 0.24, 0], [0.04, y + 0.27, 0], [0.06, y + 0.3, 0]];
  add(P(bar(neck, 0.011, { sides: 6 }), pink, 0, 0, 0));
  add(P(G.sph(0.018, 8, 6), pink, 0.062, y + 0.305, 0));
  add(P(G.cone(0.009, 0.04, 6), W.white, 0.086, y + 0.3, 0, { r: [0, 0, -2.2], noCast: true }));
  add(P(G.cone(0.006, 0.016, 6), W.black, 0.1, y + 0.286, 0, { r: [0, 0, -2.6], noCast: true }));
  add(ball(0.004, W.black, 0.07, y + 0.31, 0.014, FLAT, 4, 3), ball(0.004, W.black, 0.07, y + 0.31, -0.014, FLAT, 4, 3));
  // the bowler, tipped at an angle; the pigeon on it
  add(cyl(0.024, 0.024, 0.004, 12, W.black, 0.056, y + 0.322, 0, { r: [0, 0, 0.25] }));
  add(P(G.dome(0.016, 10, 4), W.black, 0.058, y + 0.324, 0, { r: [0, 0, 0.25] }));
  add(ball(0.009, '#8d93a8', 0.062, y + 0.346, 0, { s: [1.4, 0.9, 1], r: [0, 0.4, 0] }), ball(0.006, '#a9afc2', 0.074, y + 0.354, 0.004, FLAT, 5, 3));
  // the wings folded, a darker pink, and a few loose feathers on the plinth
  for (const s of [-1, 1]) add(P(G.sph(0.034, 8, 5), pinkDark, -0.006, y + 0.148, s * 0.03, { s: [1.3, 0.6, 0.4], r: [0, 0, 0.2] }));
  add(box(0.012, 0.002, 0.004, pink, 0.04, 0.18, 0.05, { r: [0, 0.6, 0], noCast: true }));
  return g;
}

/**
 * One of the square's other plinths and its bronze: kind 'king' a bareheaded king on a walking
 * horse, one arm raised; kind 'general' a general in a frock coat resting on his sword and
 * holding out a rolled map; kind 'admiral' an admiral with a telescope to his eye, looking up at
 * the Column. A pigeon has claimed each (the map, the telescope, the king's hand). About 0.14 square.
 */
export function wePlinthStatue({ kind = 'general' } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const b = W.bronze;
  const bd = W.bronzeDark;
  const king = kind === 'king';
  const tall = king ? 0.1 : 0.13;
  const pw = 0.1;
  const pd = king ? 0.15 : 0.1;
  // the plinth: a granite step, a moulded foot, the Portland block with a blank bronze plaque
  add(blk(pw + 0.04, 0.012, pd + 0.04, '#cbbfa8', 0, 0, 0));
  add(blk(pw + 0.022, 0.012, pd + 0.022, '#d6c8b0', 0, 0.012, 0));
  add(blk(pw, tall, pd, W.portland, 0, 0.024, 0));
  add(...cornice(pw, pd, 0.024 + tall, W.portlandShade, { steps: 2, out: 0.006, h: 0.007 }));
  add(blk(pw * 0.6, tall * 0.36, 0.004, bd, 0, 0.024 + tall * 0.34, pd / 2 + 0.001));
  add(blk(pw * 0.5, tall * 0.28, 0.003, b, 0, 0.024 + tall * 0.38, pd / 2 + 0.003, FLAT));
  const y = 0.038 + tall;
  let top;
  let perch = [0, 0];
  if (king) {
    // the horse walks forward, one foreleg raised; the king rides bareheaded in a long cloak
    add(blk(0.05, 0.006, 0.12, bd, 0, y, 0));
    add(P(G.sph(0.04, 9, 6), b, 0, y + 0.075, 0, { s: [0.62, 0.62, 1.35] }));
    for (const [dx, dz, lift] of [[-0.014, 0.034, 0.024], [0.014, 0.034, 0], [-0.014, -0.036, 0], [0.014, -0.04, 0.006]]) {
      const knee = lift ? [dx, y + 0.038, dz + 0.02] : [dx, y + 0.032, dz];
      add(beam([dx, y + 0.07, dz], knee, 0.01, b, FLAT), beam(knee, [dx, y + 0.006 + lift, dz + (lift ? 0.004 : 0)], 0.008, bd, FLAT));
    }
    add(beam([0, y + 0.085, 0.04], [0, y + 0.13, 0.066], 0.02, b));
    add(P(G.sph(0.014, 7, 5), b, 0, y + 0.134, 0.082, { s: [0.75, 0.8, 1.5], r: [0.5, 0, 0] }));
    add(...[-1, 1].map((s) => cone(0.004, 0.012, 4, bd, s * 0.006, y + 0.146, 0.07, FLAT)));
    add(box(0.005, 0.046, 0.008, bd, 0, y + 0.114, 0.044, { r: [0.52, 0, 0], noCast: true })); // the mane
    add(P(bar([[0, y + 0.085, -0.052], [0, y + 0.07, -0.07], [0, y + 0.03, -0.074]], 0.006, { sides: 4 }), bd, 0, 0, 0, FLAT)); // the tail
    // the rider: legs down the flanks, his body, the cloak falling over the horse's rump
    add(...[-1, 1].map((s) => beam([s * 0.024, y + 0.1, 0.0], [s * 0.028, y + 0.062, 0.012], 0.01, bd, FLAT)));
    add(cyl(0.015, 0.02, 0.05, 8, b, 0, y + 0.1, -0.004));
    add(box(0.034, 0.056, 0.008, bd, 0, y + 0.112, -0.022, { r: [-0.3, 0, 0] }), box(0.044, 0.008, 0.02, bd, 0, y + 0.088, -0.03, FLAT)); // the cloak, falling over the rump
    add(beam([0.014, y + 0.14, 0.002], [0.03, y + 0.17, 0.03], 0.008, b, FLAT)); // the arm raised in greeting
    add(P(G.sph(0.013, 7, 5), b, 0, y + 0.162, -0.002));
    add(box(0.022, 0.005, 0.022, bd, 0, y + 0.172, -0.004, FLAT)); // the laurel wreath
    top = y + 0.178;
    perch = [0.03, 0.03];
  } else {
    // a standing officer in a frock coat; the general rests on his sword and holds out a rolled
    // map, the admiral puts a telescope to his eye and looks up at the Column
    const admiral = kind === 'admiral';
    add(blk(0.06, 0.008, 0.06, bd, 0, y, 0));
    for (const s of [-1, 1]) add(blk(0.012, 0.036, 0.014, bd, s * 0.009, y + 0.008, 0.002));
    add(cyl(0.021, 0.028, 0.044, 8, b, 0, y + 0.03, -0.002));
    add(blk(0.042, 0.04, 0.028, b, 0, y + 0.072, 0));
    add(box(0.008, 0.04, 0.003, bd, 0, y + 0.09, 0.0145, FLAT)); // the row of buttons down the front
    for (const s of [-1, 1]) add(P(G.sph(0.01, 6, 4), admiral ? W.goldLeaf : bd, s * 0.022, y + 0.11, 0, { s: [1.2, 0.5, 1] }));
    add(cyl(0.008, 0.01, 0.01, 6, b, 0, y + 0.112, 0));
    add(P(G.sph(0.014, 7, 5), b, 0, y + 0.132, 0.002));
    if (admiral) {
      add(P(G.cyl(0.02, 0.02, 0.006, 10, Math.PI), bd, 0, y + 0.142, 0, { r: [RIGHT, 0, RIGHT], s: [1, 1, 1.3], noCast: true })); // a bicorne, fore and aft
      add(beam([0.022, y + 0.106, 0], [0.018, y + 0.128, 0.03], 0.008, b, FLAT), beam([-0.022, y + 0.106, 0], [-0.01, y + 0.122, 0.026], 0.008, b, FLAT));
      add(P(G.cyl(0.004, 0.006, 0.05, 6), bd, 0.004, y + 0.142, 0.034, { r: [1.0, 0, 0], noCast: true })); // the telescope, tilted up
      add(beam([-0.022, y + 0.1, -0.01], [-0.03, y + 0.05, -0.02], 0.004, bd, FLAT)); // a sword at his hip
      top = y + 0.15;
      perch = [0.004, 0.056];
    } else {
      add(cyl(0.014, 0.014, 0.014, 8, bd, 0, y + 0.142, 0.002), blk(0.03, 0.003, 0.018, bd, 0, y + 0.142, 0.01, FLAT)); // the kepi and its peak
      add(beam([-0.022, y + 0.106, 0], [-0.03, y + 0.07, 0.012], 0.008, b, FLAT)); // the arm down to the sword
      add(beam([-0.032, y + 0.075, 0.016], [-0.036, y + 0.008, 0.026], 0.005, bd, FLAT), box(0.016, 0.003, 0.004, bd, -0.032, y + 0.075, 0.016, FLAT));
      add(beam([0.022, y + 0.106, 0], [0.04, y + 0.1, 0.034], 0.008, b, FLAT)); // the arm held out
      add(P(G.cyl(0.005, 0.005, 0.036, 6), W.portlandShade, 0.046, y + 0.1, 0.044, { r: [0, 0, RIGHT], noCast: true })); // the rolled map
      top = y + 0.104;
      perch = [0.05, 0.044];
    }
  }
  // the pigeon that has made the statue its own
  add(ball(0.009, '#8d93a8', perch[0], top + 0.006, perch[1], { s: [1, 0.9, 1.4], r: [0, 0.7, 0] }), ball(0.006, '#a9afc2', perch[0] + 0.006, top + 0.014, perch[1] + 0.008, FLAT, 5, 3));
  return g;
}

/**
 * A second, smaller theatre along the street, its style by seed: odd seeds red brick and
 * terracotta under a stepped Dutch gable with pinnacles and three tall arched windows; even seeds
 * cream stucco with a bowed middle on columns and a balustrade of urns. Either way a canopy over
 * the doors with a blank bill in a frame of bulbs that chase round it. Front to +z; about
 * 0.36 x 0.26, 0.42 tall.
 */
export function weTheatreFront({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const brick = (seed | 0) % 2 === 1;
  const wall = brick ? '#b8604a' : '#f4ead6';
  const wallShade = brick ? '#96493a' : '#e0d2b4';
  const dress = brick ? '#f2dcc0' : '#c8b692';
  const bill = brick ? '#1f3f7a' : W.jadeDark;
  const FW = 0.36;
  const FD = 0.26;
  const H = 0.32;
  const fz = FD / 2;
  add(blk(FW, H, FD, wall, 0, 0, 0));
  add(blk(FW - 0.06, H + 0.06, FD - 0.1, wallShade, 0, 0, -0.04)); // the house behind the front
  // the sides: two rows of windows over a fire exit, a band at each floor
  for (const k of [1, 3]) {
    const sd = sideOf(0, 0, FW / 2 + 0.011, k, 0);
    sd.add(...skin(FD - 0.02, H - 0.01, [[-0.07, 0, 0.036, 0.07, 0], ...bays(3, 0.07, (x) => [[x, 0.15, 0.03, 0.055, brick ? 1 : 0], [x, 0.235, 0.03, 0.045, brick ? 1 : 0]])], wall, { dark: W.window, arc: 3 }));
    sd.add(blk(0.032, 0.066, 0.002, '#5c2134', -0.07, 0, -0.006, FLAT));
    for (const y of [0.12, 0.2]) sd.add(box(FD - 0.016, 0.008, 0.006, dress, 0, y + 0.004, 0.001, FLAT));
    add(sd);
  }
  // the ground floor: four doors in a dressed stone frame
  const gf = sideOf(0, 0, fz + 0.011, 0, 0);
  gf.add(...skin(FW, 0.1, bays(4, 0.075, (x) => [[x, 0, 0.044, 0.07, brick ? 1 : 0]]), dress, { dark: '#4a2a22', t: 0.008 }));
  add(gf);
  for (let i = 0; i < 4; i++) add(box(0.03, 0.002, 0.003, gold(), (i - 1.5) * 0.075, 0.04, fz + 0.004, FLAT));
  if (brick) {
    // three tall arched windows, terracotta bands, the stepped gable with its pinnacles and a round window
    const up = sideOf(0, 0, fz + 0.011, 0, 0.12);
    up.add(...skin(FW, H - 0.12, bays(3, 0.1, (x) => [[x, 0.03, 0.05, 0.11, 1]]), wall, { dark: W.window }));
    add(up);
    for (const y of [0.12, 0.2, H]) add(box(FW + 0.006, 0.008, 0.008, dress, 0, y, fz + 0.006, FLAT));
    const steps = [[0.18, 0], [0.18, 0.03], [0.12, 0.03], [0.12, 0.07], [0.06, 0.07], [0.06, 0.11], [-0.06, 0.11], [-0.06, 0.07], [-0.12, 0.07], [-0.12, 0.03], [-0.18, 0.03], [-0.18, 0]];
    const gable = P(holed(FW, 0.001, 0.02, [[0, 0.03, 0.04, 0, 2]], steps.map(([x, y]) => [x, y]).slice(1, -1), 8), wall, 0, H, fz - 0.02);
    add(gable);
    add(box(0.044, 0.044, 0.003, W.window, 0, H + 0.052, fz - 0.019, FLAT));
    for (const [x, y] of [[-0.18, 0.03], [0.18, 0.03], [-0.12, 0.07], [0.12, 0.07], [-0.06, 0.11], [0.06, 0.11]]) {
      add(blk(0.014, 0.024, 0.014, dress, x - Math.sign(x) * 0.007, H + y, fz - 0.01));
      add(cone(0.009, 0.026, 4, dress, x - Math.sign(x) * 0.007, H + y + 0.024, fz - 0.01, { r: [0, Math.PI / 4, 0] }));
    }
    add(P(ridgeRoof(FW - 0.02, FD - 0.03, 0.09, 0), W.slate, 0, H, -0.01));
  } else {
    // the bowed middle on four columns, side windows, a balustrade with urns
    const up = sideOf(0, 0, fz + 0.011, 0, 0.12);
    up.add(...skin(FW, H - 0.12, [[-0.13, 0.04, 0.036, 0.08, 1], [0.13, 0.04, 0.036, 0.08, 1], [-0.13, 0.15, 0.03, 0, 2], [0.13, 0.15, 0.03, 0, 2]], wall, { dark: W.window }));
    add(up);
    add(P(G.cyl(0.1, 0.1, H - 0.12, 14, Math.PI), wall, 0, 0.12 + (H - 0.12) / 2, fz, { r: [0, -RIGHT, 0] }));
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) / 4) * Math.PI - RIGHT;
      add(column(H - 0.13, 0.008, dress, { x: Math.sin(a) * 0.105, y: 0.12, z: fz + Math.cos(a) * 0.105, seg: 6 }));
      add(box(0.024, 0.06, 0.004, W.window, Math.sin(a + 0.2) * 0.098, 0.2, fz + Math.cos(a + 0.2) * 0.098, { r: [0, a + 0.2, 0], noCast: true }));
    }
    add(P(G.cyl(0.115, 0.115, 0.014, 14, Math.PI), dress, 0, H + 0.007, fz, { r: [0, -RIGHT, 0] }));
    add(box(FW + 0.014, 0.012, FD + 0.01, dress, 0, H + 0.006, 0));
    add(...railing(FW - 0.02, 0.026, wall, { pitch: 0.014, bar: 0.006, x: 0, y: H + 0.012, z: fz }));
    for (const x of [-0.16, -0.05, 0.05, 0.16]) add(P(turned([[0, 0], [0.008, 0], [0.005, 0.008], [0.011, 0.018], [0.007, 0.028], [0.002, 0.032], [0, 0.036]], 6), dress, x, H + 0.04, fz));
    add(P(turned([[0, 0], [0.07, 0], [0.06, 0.03], [0.036, 0.055], [0.012, 0.066], [0, 0.068]], 10), '#7f95a8', 0, H + 0.012, fz - 0.02));
    add(P(G.sph(0.008, 6, 4), gold(), 0, H + 0.09, fz - 0.02, FLAT));
  }
  // the canopy, its bulbs, and the bill above it with bulbs that chase round the frame
  add(blk(FW - 0.03, 0.01, 0.08, W.black, 0, 0.11, fz + 0.04));
  add(blk(FW - 0.04, 0.003, 0.07, glass(), 0, 0.12, fz + 0.036, FLAT));
  for (let i = 0; i < 13; i++) add(P(G.sph(0.0042, 5, 3), bulb(), (i / 12 - 0.5) * (FW - 0.04), 0.108, fz + 0.082, FLAT));
  add(blk(0.2, 0.05, 0.008, bill, 0, 0.123, fz + 0.074));
  add(blk(0.18, 0.034, 0.003, W.cream, 0, 0.131, fz + 0.079, FLAT));
  add(box(0.14, 0.006, 0.003, brick ? W.cherry : '#1f3f7a', 0, 0.152, fz + 0.081, FLAT), box(0.1, 0.004, 0.003, W.goldLeaf, 0, 0.14, fz + 0.081, FLAT));
  const ring = [];
  for (let i = 0; i < 11; i++) ring.push([(i / 10 - 0.5) * 0.19, 0.123]);
  for (let i = 0; i < 11; i++) ring.push([(0.5 - i / 10) * 0.19, 0.175]);
  const chase = [0, 1].map((k) => fuse(`weChase|${seed % 2}|${k}`, () => ring.filter((_, i) => i % 2 === k).map(([x, y]) => P(G.sph(0.0042, 5, 3), bulb(), x, y, fz + 0.08, FLAT))));
  chase.forEach((c) => add(c));
  g.userData.tick = (env, ph = 0) => {
    const on = Math.floor(env.t * 3 + ph * 7) % 2;
    chase[0].visible = on === 0;
    chase[1].visible = on === 1;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The stage door down the side alley: a stretch of sooty brick wall with a green door under a
 * lamp, a rope on brass posts, and the queue waiting for autographs: a girl on tiptoe with a
 * programme held high, a man with roses, a pair in matching scarves, a boy on his father's
 * shoulders; the doorman in his peaked cap. Front to +z, about 0.4 long.
 */
export function weStageDoor({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed + 5);
  const BR = '#96493a';
  const BR_DARK = '#7d3c2f';
  // the theatre's side wall: sooty brick between pilasters, a row of arched dressing-room windows
  add(blk(0.42, 0.3, 0.03, BR_DARK, 0, 0, -0.05));
  const front = group(0, 0, -0.022);
  front.add(...skin(0.4, 0.3, [[-0.12, 0, 0.056, 0.106, 0], ...[-0.15, -0.05, 0.05, 0.15].map((x) => [x, 0.16, 0.038, 0.07, 1])], BR, { dark: W.night }));
  add(front);
  for (const x of [-0.198, 0, 0.198]) add(blk(0.024, 0.3, 0.012, BR_DARK, x, 0, -0.016));
  add(blk(0.43, 0.014, 0.034, W.stoneShade, 0, 0.3, -0.04), blk(0.44, 0.006, 0.04, W.stone, 0, 0.314, -0.04));
  add(blk(0.41, 0.008, 0.012, W.stoneShade, 0, 0.14, -0.018)); // a stone band under the windows
  [-0.15, -0.05, 0.05, 0.15].forEach((x, i) => {
    add(blk(0.046, 0.006, 0.016, W.stone, x, 0.154, -0.016)); // the sill
    if (i === 2) add(blk(0.034, 0.066, 0.002, lit(), x, 0.162, -0.0305, FLAT)); // one dressing room lit
  });
  // in the lit window, a dress on its stand; on the sill next door, a pot of geraniums
  add(cone(0.012, 0.03, 6, '#ff8fb0', 0.05, 0.166, -0.027, FLAT), box(0.008, 0.012, 0.004, '#ff8fb0', 0.05, 0.2, -0.027, FLAT));
  add(cyl(0.008, 0.006, 0.01, 6, W.terracotta, 0.15, 0.157, -0.014), ball(0.01, W.leaf, 0.15, 0.174, -0.014, FLAT, 5, 3), ball(0.005, W.red, 0.154, 0.18, -0.008, FLAT, 4, 3));
  // the green stage door in its opening, a brass knob, a glass canopy on brackets and a lamp
  add(blk(0.054, 0.104, 0.004, '#24584a', -0.12, 0, -0.029));
  add(blk(0.044, 0.04, 0.002, '#2e6f5d', -0.12, 0.052, -0.026, FLAT), blk(0.044, 0.036, 0.002, '#2e6f5d', -0.12, 0.008, -0.026, FLAT));
  add(box(0.005, 0.005, 0.006, gold(), -0.1, 0.055, -0.024, FLAT));
  add(blk(0.072, 0.006, 0.05, W.ironDark, -0.12, 0.124, 0.002), blk(0.066, 0.003, 0.046, glass(), -0.12, 0.13, 0.002, FLAT));
  for (const x of [-0.152, -0.088]) add(beam([x, 0.124, -0.012], [x, 0.104, -0.022], 0.004, W.ironDark, FLAT), beam([x, 0.124, 0.026], [x, 0.16, -0.022], 0.003, W.ironDark, FLAT));
  add(P(G.sph(0.009, 6, 4), lit(), -0.12, 0.112, 0.016, FLAT), box(0.002, 0.012, 0.002, W.black, -0.12, 0.12, 0.016, FLAT));
  // the theatre cat asleep on the canopy, its tail hanging over the edge
  add(ball(0.013, '#f08a3c', -0.11, 0.142, 0.0, { s: [1.5, 0.75, 1] }, 6, 4), ball(0.009, '#f08a3c', -0.132, 0.146, 0.006, FLAT, 6, 4));
  add(...[-1, 1].map((s) => cone(0.004, 0.007, 3, '#f08a3c', -0.134, 0.152, 0.006 + s * 0.005, FLAT)));
  add(beam([-0.098, 0.138, 0.008], [-0.098, 0.137, 0.033], 0.004, '#f08a3c', FLAT), beam([-0.098, 0.137, 0.033], [-0.098, 0.108, 0.034], 0.004, '#f08a3c', FLAT));
  add(blk(0.05, 0.02, 0.004, W.cream, -0.05, 0.1, -0.018, FLAT), blk(0.04, 0.003, 0.002, gold(), -0.05, 0.106, -0.0155, FLAT)); // the plate by the door, blank
  // posters in gilt frames along the wall: a mask on one, a dancer's spotlight on the other
  [[0.035, '#2b2838', W.white], [0.125, '#7a2f45', W.yellow]].forEach(([x, bg, fg]) => {
    add(blk(0.056, 0.078, 0.004, gold(), x, 0.03, -0.019), blk(0.048, 0.07, 0.002, bg, x, 0.034, -0.016, FLAT));
    add(P(G.sph(0.013, 6, 4), fg, x, 0.074, -0.015, { s: [1.3, 0.8, 0.2] }), box(0.03, 0.006, 0.002, fg, x, 0.046, -0.0145, FLAT));
  });
  // the doorman
  add(...personParts('#1f3f7a', { head: SKIN[1], hat: '#1f3f7a', x: -0.185, z: 0.02 }));
  add(box(0.04, 0.004, 0.02, W.black, -0.185, 0.154, 0.036, FLAT));
  // the rope on its posts
  const posts = [-0.07, 0.07, 0.19];
  for (const x of posts) add(cyl(0.004, 0.006, 0.07, 6, gold(), x, 0, 0.08), P(G.sph(0.007, 6, 4), gold(), x, 0.074, 0.08, FLAT));
  add(P(bar([[-0.07, 0.06, 0.08], [0, 0.045, 0.08], [0.07, 0.06, 0.08], [0.13, 0.045, 0.08], [0.19, 0.06, 0.08]], 0.003), '#c22a2a', 0, 0, 0, FLAT));
  // the queue, behind the rope
  const fans = [];
  const coats = [COATS[(seed + 1) % 10], '#ff8fb0', '#2fb8a8', '#2fb8a8', '#8a6a4a'];
  [[-0.05, 0.03], [0.02, 0.035], [0.08, 0.03], [0.12, 0.034], [0.18, 0.03]].forEach(([x, z], i) => {
    const fan = fuse(`weFan|${seed}|${i}`, () => {
      const parts = personParts(coats[i], { head: SKIN[(i + seed) % 3], hat: i === 4 ? '#3d2b35' : null });
      if (i === 2 || i === 3) parts.push(box(0.064, 0.012, 0.012, '#ffcb47', 0, 0.096, 0.004, FLAT), box(0.012, 0.04, 0.008, '#ffcb47', 0.02, 0.07, 0.022, FLAT));
      if (i === 1) parts.push(box(0.008, 0.06, 0.008, '#ff8fb0', 0.024, 0.13, 0.006, FLAT), box(0.026, 0.034, 0.003, W.white, 0.026, 0.17, 0.01, FLAT));
      if (i === 0) {
        parts.push(beam([0.02, 0.09, 0.02], [0.03, 0.06, 0.045], 0.003, '#2fb85a', FLAT));
        for (let k = 0; k < 3; k++) parts.push(ball(0.008, '#d9262c', 0.03 + (k - 1) * 0.008, 0.1, 0.03, FLAT, 5, 3));
      }
      if (i === 4) parts.push(...personParts('#ffcb47', { head: SKIN[0], y: 0.13, z: -0.004 }).map((m) => {
        m.scale.multiplyScalar(0.6);
        m.position.y = 0.13 + (m.position.y - 0.13) * 0.6;
        return m;
      }));
      return parts;
    });
    fan.position.set(x, 0, z);
    fan.rotation.y = -0.5 + Q() * 0.3;
    add(fan);
    fans.push(fan);
  });
  g.userData.tick = (env, ph = 0) => {
    fans.forEach((f, i) => {
      f.position.y = i === 1 ? Math.max(0, Math.sin(env.t * 2.4 + ph)) * 0.014 : 0;
      f.rotation.z = Math.sin(env.t * 0.9 + i * 1.7 + ph) * 0.04;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A fire torch for juggling, along its own Y about its middle: a striped stick and a wick. */
function torchParts() {
  return [
    box(0.005, 0.05, 0.005, W.white, 0, 0, 0, FLAT),
    box(0.0055, 0.008, 0.0055, W.cherry, 0, -0.012, 0, FLAT),
    box(0.0055, 0.008, 0.0055, W.cherry, 0, 0.008, 0, FLAT),
    box(0.009, 0.012, 0.009, '#3d2b35', 0, 0.029, 0, FLAT),
  ];
}

/**
 * The little scene of Covent Garden, in the face's own coordinates. Under the hall, a ring of
 * people watches a busker on a very tall unicycle juggle three torches. When the face is done
 * he lights them and juggles fire; he wobbles, throws higher, the crowd gasps and leans back;
 * he leaps off as the unicycle topples, somersaults and lands in the flower barrow in a burst of
 * petals; the torches fall on the cobbles and go out; he sits dazed, then rises out of the
 * flowers with a bouquet held high and bows, and the crowd cheers. Then he waves the bouquet and
 * bows now and again, and the crowd claps.
 */
export function weJugglerScene() {
  const g = group();
  const C = [-0.1, 0.26]; // the middle of the ring
  const BAR = [0.15, 0.3]; // the barrow he lands in
  const HUB = 0.026; // the wheel's radius
  const SEAT = 0.2; // the seat's height
  // ---- the barrow: a painted cart heaped with flowers instead of buckets
  const barrow = group(BAR[0], 0, BAR[1]);
  barrow.add(blk(0.17, 0.012, 0.09, '#2f6b5a', 0, 0.042, 0));
  for (const s of [-1, 1]) barrow.add(blk(0.17, 0.02, 0.005, W.yellow, 0, 0.054, s * 0.045), blk(0.005, 0.02, 0.09, W.yellow, s * 0.085, 0.054, 0));
  for (const s of [-1, 1]) barrow.add(box(0.07, 0.006, 0.006, '#8e5a36', -0.11, 0.05, s * 0.034, { r: [0, 0, -0.2] }));
  barrow.add(blk(0.008, 0.042, 0.008, '#8e5a36', 0.07, 0, 0));
  for (const s of [-1, 1]) {
    barrow.add(P(G.tor(0.034, 0.004, 3, 12), '#5a3a24', -0.02, 0.036, s * 0.05));
    for (let i = 0; i < 3; i++) barrow.add(box(0.064, 0.003, 0.003, '#8e5a36', -0.02, 0.036, s * 0.05, { r: [0, 0, (i / 3) * Math.PI], noCast: true }));
  }
  g.add(barrow);
  const heap = live(group(BAR[0], 0.058, BAR[1]));
  heap.add(P(G.sph(0.07, 10, 6), W.leafDark, 0, 0, 0, { s: [1.15, 0.5, 0.6], noCast: false }));
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4;
    const r = 0.02 + (i % 4) * 0.014;
    heap.add(P(G.sph(0.011, 5, 3), FLOWERS[i % FLOWERS.length], Math.cos(a) * r * 1.1, 0.026 - r * 0.25, Math.sin(a) * r * 0.55, FLAT));
  }
  g.add(heap);
  // the flower seller by her barrow
  const seller = fuse('weSeller', () => [
    ...personParts('#8e5a36', { head: SKIN[0] }),
    box(0.05, 0.03, 0.04, '#ff8fb0', 0, 0.085, 0, FLAT),
    cyl(0.036, 0.036, 0.004, 10, '#e9c98a', 0, 0.154, 0, FLAT),
  ]);
  seller.position.set(BAR[0] + 0.05, 0, BAR[1] + 0.09);
  g.add(seller);
  // ---- the crowd round the ring, in three sets that move out of step
  const angles = [28, 52, 78, 102, 128, 152, 178, 204, 232];
  const sets = [0, 1, 2].map((k) => {
    const set = fuse(`weRing|${k}`, () => {
      const parts = [];
      angles.forEach((deg, i) => {
        if (i % 3 !== k) return;
        const a = (deg * Math.PI) / 180;
        const x = C[0] + Math.cos(a) * 0.18;
        const z = C[1] - Math.sin(a) * 0.18;
        const kid = i === 4 || i === 8;
        const p = personParts(COATS[(i * 3 + 1) % COATS.length], { head: SKIN[i % 3], hat: i === 2 ? '#3d2b35' : i === 6 ? W.cherry : null, x, z });
        if (kid) p.forEach((m) => {
          m.position.y *= 0.65;
          m.scale.multiplyScalar(0.65);
        });
        parts.push(...p);
      });
      return parts;
    });
    g.add(set);
    return set;
  });
  // ---- the unicycle: a wheel that turns, the tall post, the seat
  const rig = live(group(C[0], HUB, C[1]));
  rig.rotation.order = 'ZXY';
  const wheel = live(group());
  wheel.add(P(G.tor(HUB - 0.003, 0.0035, 3, 12), W.black, 0, 0, 0, { r: [0, RIGHT, 0] }));
  for (let i = 0; i < 3; i++) wheel.add(box(0.002, (HUB - 0.004) * 2, 0.002, '#c9ced8', 0, 0, 0, { r: [(i / 3) * Math.PI, 0, 0], noCast: true }));
  rig.add(wheel);
  rig.add(box(0.02, 0.004, 0.004, '#c9ced8', 0, 0, 0, FLAT));
  rig.add(blk(0.005, SEAT - HUB - 0.006, 0.005, W.cherry, 0, 0, 0));
  rig.add(box(0.016, 0.008, 0.034, W.black, 0, SEAT - HUB, 0));
  g.add(rig);
  // ---- the busker: a peg person in a striped waistcoat, his legs down to the pedals, two arms
  const man = live(group());
  man.add(fuse('weBusker', () => [
    ...personParts('#2f6fd0', { head: SKIN[1], hat: W.cherry, y: 0 }),
    box(0.044, 0.016, 0.044, W.yellow, 0, 0.07, 0, FLAT),
    box(0.03, 0.01, 0.046, W.white, 0, 0.09, 0, FLAT),
  ]));
  const legs = live(group());
  legs.add(beam([-0.012, 0.01, 0], [-0.012, -0.19, 0.012], 0.01, '#1f3f7a', FLAT), beam([0.012, 0.01, 0], [0.012, -0.19, -0.012], 0.01, '#1f3f7a', FLAT));
  man.add(legs);
  const arms = [-1, 1].map((s) => {
    const arm = live(group(s * 0.026, 0.085, 0.004));
    arm.add(box(0.009, 0.042, 0.009, '#2f6fd0', 0, -0.02, 0, FLAT));
    man.add(arm);
    return arm;
  });
  const bouquet = live(group(0, -0.044, 0));
  bouquet.add(P(G.cone(0.014, 0.04, 6), W.cream, 0, -0.006, 0, { r: [Math.PI, 0, 0], noCast: true }));
  for (let i = 0; i < 5; i++) bouquet.add(ball(0.009, FLOWERS[(i + 1) % FLOWERS.length], Math.sin(i * 1.3) * 0.01, 0.02 + (i % 2) * 0.006, Math.cos(i * 1.3) * 0.01, FLAT, 5, 3));
  arms[1].add(bouquet);
  g.add(man);
  // ---- the torches and their flames
  const torches = [0, 1, 2].map(() => {
    const t = live(group());
    t.add(fuse('weTorch', torchParts));
    const fire = live(group(0, 0.04, 0));
    fire.add(P(G.cone(0.011, 0.034, 6), flame(), 0, 0.012, 0, FLAT), P(G.sph(0.007, 5, 4), flameCore(), 0, 0.004, 0, FLAT));
    t.add(fire);
    t.userData.fire = fire;
    g.add(ghost(t));
    return t;
  });
  const petals = burst('wePetals', [...FLOWERS, ...FLOWERS], 0.16);
  g.add(petals);
  span(g, [[-1, 0.4, -1], [1, 0.4, 1]]);

  const LAND = [[-0.18, 0.21], [-0.02, 0.19], [-0.16, 0.34]];
  const hands = { x: 0, y: 0 };
  /** Where torch i is in the juggle at clock t, relative to the busker's hands: [x, y, spin]. */
  const juggle = (t, i, high) => {
    const u = (t * 0.9 + i / 3) % 1;
    const half = u < 0.5 ? u * 2 : (u - 0.5) * 2;
    const dir = u < 0.5 ? 1 : -1;
    return [dir * (half - 0.5) * 0.06, 4 * half * (1 - half) * high, u * TAU * 2];
  };
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- the rig: pedalling to and fro, then the wobble, then the fall
    const pre = s < 0;
    const rock = pre ? Math.sin(t * 1.6) * 0.012 : 0;
    const drift = smooth((s - 4.4) / 1.1) * 0.06;
    const ride = s < 5.5 ? Math.sin(t * 1.2) * 0.025 * (s > 0.6 ? 1 : 0.3) : 0;
    const rx = C[0] + drift;
    const rz = C[1] + ride + rock;
    const wob = s > 4.4 && s < 5.6 ? Math.sin((s - 4.4) * 11) * 0.32 * smooth((s - 4.4) / 1.0) : 0;
    const fall = s < 5.5 ? 0 : easeOut(clamp01((s - 5.5) / 0.55)) ** 1.4;
    const lean = s < 5.5 ? Math.sin(t * 2.3) * 0.04 : 0;
    rig.position.set(rx, HUB, rz);
    rig.rotation.set(fall * 1.68 + lean * 0.5, 0, wob + lean * 0.3);
    wheel.rotation.x = -(rz - C[1]) / HUB + (s > 5.5 ? fall * 1.4 : 0);
    // ---- the busker: on the seat, then the leap, the somersault, the landing, the rise
    let mx = rx;
    let my = SEAT + 0.022;
    let mz = rz;
    let spin = 0;
    let tilt = wob;
    let bow = 0;
    if (s >= 5.5) {
      const k = clamp01((s - 5.5) / 0.7);
      const fx = BAR[0];
      const fz = BAR[1] - 0.01;
      mx = lerp(rx, fx, smooth(k));
      mz = lerp(rz, fz, smooth(k));
      const sitY = 0.058 + 0.005;
      my = lerp(SEAT + 0.022, sitY, k) + Math.sin(k * Math.PI) * 0.16;
      spin = -k * TAU;
      tilt = 0;
      if (s >= 6.2) {
        spin = 0;
        const rise = smooth((s - 7.2) / 0.6);
        my = sitY + rise * 0.05 - (1 - rise) * 0.0;
        bow = s > 7.9 ? hump(s, 7.9, 8.5) * 0.6 + hump(s, 8.5, 9.1) * 0.6 + (s > 9.4 ? hump((s - 9.4) % 5, 2.6, 3.6) * 0.55 : 0) : 0;
      }
    }
    man.position.set(mx, my, mz);
    man.rotation.set(bow, 0, tilt + spin + (s > 6.2 && s < 7.2 ? Math.sin(t * 9) * 0.12 : 0));
    // the arms: juggling, flung up in the leap, holding on, then the bouquet held high
    const juggling = s < 5.5;
    arms.forEach((arm, i) => {
      if (juggling) arm.rotation.set(-1.1 + Math.sin(t * 5.6 + i * Math.PI) * 0.25, 0, (i ? -1 : 1) * 0.15);
      else if (s < 6.2) arm.rotation.set(-2.8, 0, (i ? -1 : 1) * 0.5);
      else if (s < 7.2) arm.rotation.set(-0.3, 0, (i ? -1 : 1) * 0.6);
      else if (i === 1) arm.rotation.set(-2.9 + (s > 9.4 ? Math.sin(t * 6) * 0.25 : 0), 0, -0.2);
      else arm.rotation.set(-0.4 - bow, 0, 0.3);
    });
    bouquet.rotation.x = -arms[1].rotation.x;
    legs.scale.y = s < 5.5 ? 1 : s < 5.75 ? lerp(1, 0.25, (s - 5.5) / 0.25) : 0.25;
    bouquet.visible = s >= 7.2;
    bouquet.scale.setScalar(smooth((s - 7.2) / 0.3) || 0.001);
    // ---- the torches: held, juggled, thrown wild, falling, going out on the cobbles
    const lit = s < 0 ? 0 : smooth(s / 0.8);
    const high = 0.1 + smooth((s - 4.4) / 1.0) * 0.1;
    torches.forEach((torch, i) => {
      const fire = torch.userData.fire;
      if (s < 0.6) {
        // held, two in one hand and one in the other
        const side = i === 0 ? -1 : 1;
        torch.position.set(mx + side * 0.032, my + 0.06 + i * 0.006, mz + 0.03);
        torch.rotation.set(0.5, 0, side * 0.3 + i * 0.2);
      } else if (s < 5.5) {
        const [jx, jy, sp] = juggle(t + ph, i, high);
        const c = Math.cos(wob);
        const sn = Math.sin(wob);
        const lx = jx;
        const ly = 0.075 + jy;
        torch.position.set(mx + lx * c - ly * sn, my + lx * sn + ly * c, mz + 0.035);
        torch.rotation.set(0, 0, sp + wob);
      } else {
        const k = clamp01((s - 5.5) / 0.8);
        const [jx, jy] = juggle(5.5 + ph, i, high);
        const sx = rx + jx;
        const sy = SEAT + 0.1 + jy;
        const land = LAND[i];
        torch.position.set(lerp(sx, land[0], k), lerp(sy, 0.006, k) + Math.sin(k * Math.PI) * (0.1 + i * 0.03), lerp(rz + 0.035, land[1], k));
        torch.rotation.set(k < 1 ? k * 9 : RIGHT, i * 1.3, k < 1 ? k * 7 : 0);
        if (k >= 1) torch.rotation.set(0, i * 1.3, RIGHT);
      }
      const out = s < 6.3 ? 1 : 1 - smooth((s - 6.3) / 0.6);
      const f = lit * out;
      fire.visible = f > 0.02;
      fire.scale.set(0.6 + f * 0.4, (0.4 + f * 0.6) * (1 + Math.sin(t * 17 + i) * 0.12), 0.6 + f * 0.4);
    });
    // ---- the burst of petals and the heap squashing as he lands
    burstPose(petals, (s - 6.2) / 0.9, BAR[0], 0.1, BAR[1], { size: 0.12, height: 0.14 });
    const squash = hump(s, 6.15, 6.6);
    heap.scale.set(1 + squash * 0.15, 1 - squash * 0.35, 1 + squash * 0.15);
    // ---- the crowd: claps, the gasp, the cheer, and claps again now and then
    const gasp = hump(s, 4.9, 5.8);
    const oh = hump(s, 6.1, 6.7);
    const cheer = s < 0 ? 0 : Math.max(hump(s, 7.3, 9.5), s > 9.5 ? 0.5 * hump((s - 9.5) % 6, 0, 1.6) : 0);
    const clap = s > 1 && s < 4.5 ? 1 : 0;
    sets.forEach((set, k) => {
      const beat = Math.abs(Math.sin(t * 7 + k * 2.1 + ph));
      set.position.y = clap * beat * 0.006 + cheer * beat * 0.05 + oh * 0.03;
      set.position.x = gasp * Math.sin(k * 2.3) * 0.006;
      set.rotation.x = 0;
    });
    seller.position.x = BAR[0] + 0.05 + oh * 0.03;
    seller.position.y = oh * 0.03;
    seller.rotation.z = -oh * 0.3;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** The head of a dancing lion, nose toward +x, about its neck: a big red-and-gold mask with
 * a mirror on its brow, a horn, fur trims, huge eyes; the lower jaw is a part of its own. */
function lionHeadParts() {
  const red = '#e0262e';
  const gold = '#ffc93c';
  const fur = '#fff6e0';
  return [
    box(0.056, 0.05, 0.066, red, 0.022, 0.034, 0),
    box(0.046, 0.014, 0.07, gold, 0.026, 0.064, 0),
    ball(0.018, gold, 0.056, 0.048, 0, { s: [0.5, 1, 1] }),
    P(G.cyl(0.008, 0.008, 0.004, 8), '#cfe8f5', 0.05, 0.062, 0, { r: [0, 0, RIGHT], noCast: true }), // the mirror on its brow
    P(G.cone(0.006, 0.022, 5), gold, 0.03, 0.08, 0, { r: [0, 0, -0.3], noCast: true }), // the horn
    ...[-1, 1].flatMap((s) => [
      ball(0.012, W.white, 0.05, 0.046, s * 0.02, FLAT, 6, 4),
      ball(0.0065, W.black, 0.06, 0.047, s * 0.021, FLAT, 5, 3),
      box(0.016, 0.006, 0.018, '#2f9a78', 0.05, 0.06, s * 0.02, { r: [0, 0, 0.2], noCast: true }), // the eyelids
      box(0.016, 0.03, 0.006, gold, 0.012, 0.064, s * 0.034, { r: [0.3 * s, 0, 0], noCast: true }), // the ears
    ]),
    ...[0, 1, 2, 3, 4, 5, 6].map((i) => ball(0.01, fur, 0.0, 0.012 + i * 0.011, (i % 2 ? 1 : -1) * 0.033, FLAT, 5, 3)),
    ...[0, 1, 2, 3].map((i) => ball(0.009, fur, 0.012 + i * 0.012, 0.07, (i % 2 ? 0.02 : -0.02), FLAT, 5, 3)),
    box(0.012, 0.02, 0.052, W.white, 0.058, 0.02, 0, FLAT), // the upper teeth
  ];
}

function lionJawParts() {
  return [
    box(0.044, 0.012, 0.058, '#e0262e', 0.02, -0.006, 0),
    box(0.01, 0.008, 0.046, W.white, 0.038, 0.002, 0, FLAT),
    ...[0, 1, 2].map((i) => ball(0.008, '#fff6e0', 0.008 + i * 0.012, -0.014, 0, FLAT, 5, 3)), // the beard
  ];
}

/** The lion's cloth back, from its neck (x = 0) back toward -x: a red tunnel with gold scales and a fringe, the tail. */
function lionBackParts() {
  const red = '#e0262e';
  const parts = [P(G.cyl(0.04, 0.04, 0.12, 10, Math.PI), red, -0.055, 0.075, 0, { r: [0, 0, RIGHT], s: [1.1, 1, 1] })];
  for (let i = 0; i < 4; i++) parts.push(P(G.tor(0.041, 0.004, 3, 10, Math.PI), i % 2 ? '#ffc93c' : '#2f9a78', -0.01 - i * 0.03, 0.075, 0, { r: [0, RIGHT, 0], s: [1, 1.1, 1], noCast: true }));
  for (let i = 0; i < 9; i++) {
    for (const sd of [-1, 1]) parts.push(box(0.01, 0.014, 0.003, i % 2 ? '#fff6e0' : '#ffc93c', -0.11 + i * 0.013, 0.07, sd * 0.042, FLAT));
  }
  parts.push(ball(0.02, '#fff6e0', -0.12, 0.09, 0, null, 6, 4), ball(0.014, '#ffc93c', -0.135, 0.1, 0, FLAT, 5, 3));
  return parts;
}

/** A dancer's leg in yellow trousers with a furry cuff, hanging from its hip at the origin. */
function lionLeg() {
  const leg = live(group());
  leg.add(box(0.014, 0.06, 0.014, '#ffcb47', 0, -0.03, 0, FLAT), ball(0.01, '#fff6e0', 0, -0.054, 0, FLAT, 5, 3), box(0.02, 0.008, 0.014, W.black, 0.004, -0.062, 0, FLAT));
  return leg;
}

/**
 * The little scene of Theatreland & Chinatown, in the face's own coordinates. West of the gate a
 * drummer and a cymbal player stand ready and a dancing lion lies asleep. When the face is done
 * the drum starts; the lion wakes and shakes its head, then winds east under the gate and down
 * Gerrard Street, weaving, while the lanterns overhead swing; it crosses to the great theatre and
 * stops below the deep balcony. The balcony doors open, the leading lady steps out and bows; the
 * lion rears up and bows to her, she throws it a rose and it catches it in its jaws. Then it sits
 * nodding to the drum while she waves, and every few seconds it shakes its mane and blinks.
 */
export function weLionDanceScene() {
  const g = group();
  // ---- the path: a curve from west of the gate, through it, weaving down the street, across the road
  const curve = new THREE.CatmullRomCurve3([
    [-0.9, 0.05], [-0.8, 0.05], [-0.62, 0.05], [-0.5, 0.05], [-0.42, 0.11], [-0.32, 0.01], [-0.22, 0.1],
    [-0.1, 0.04], [0.0, 0.09], [0.08, 0.11], [0.13, 0.11],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
  const LEN = curve.getLength();
  const at = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const place = (o, d, dy = 0) => {
    const u = clamp01(d / LEN);
    curve.getPointAt(u, at);
    curve.getTangentAt(u, tan);
    o.position.set(at.x, at.y + dy, at.z);
    o.rotation.y = Math.atan2(-tan.z, tan.x);
  };
  // ---- the lion: a front half (the head and the front dancer's legs) and a back half
  const front = live(group());
  const head = live(group(0.01, 0.06, 0));
  head.add(fuse('weLionHead', lionHeadParts));
  const jaw = live(group(0.01, 0.026, 0));
  jaw.add(fuse('weLionJaw', lionJawParts));
  head.add(jaw);
  const lids = live(group());
  lids.add(fuse('weLionLids', () => [-1, 1].map((s) => ball(0.0125, '#2f9a78', 0.051, 0.047, s * 0.02, FLAT, 6, 4))));
  head.add(lids);
  const rose = live(group(0.056, 0.016, 0));
  rose.add(box(0.03, 0.002, 0.002, '#2fb85a', 0, 0, 0, FLAT), ball(0.007, '#d9262c', 0.016, 0.002, 0, FLAT, 5, 3));
  jaw.add(rose);
  front.add(head);
  const fLegs = [-1, 1].map((s) => {
    const leg = lionLeg();
    leg.position.set(-0.01, 0.064, s * 0.018);
    front.add(leg);
    return leg;
  });
  front.add(box(0.03, 0.03, 0.05, '#e0262e', -0.01, 0.075, 0, FLAT)); // the collar of cloth
  const back = live(group());
  back.add(fuse('weLionBack', lionBackParts));
  const bLegs = [-1, 1].map((s) => {
    const leg = lionLeg();
    leg.position.set(-0.1, 0.064, s * 0.018);
    back.add(leg);
    return leg;
  });
  g.add(front, back);
  // ---- the band at the gate: a drummer at a big drum on a stand, a cymbal player
  const DR = [-0.76, 0.19];
  g.add(cyl(0.032, 0.032, 0.05, 12, '#d9262c', DR[0], 0.05, DR[1] - 0.045));
  g.add(P(G.tor(0.032, 0.003, 3, 12), gold(), DR[0], 0.1, DR[1] - 0.045, { r: [RIGHT, 0, 0], noCast: true }), P(G.tor(0.032, 0.003, 3, 12), gold(), DR[0], 0.05, DR[1] - 0.045, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cyl(0.03, 0.03, 0.002, 12, '#fff1d6', DR[0], 0.1, DR[1] - 0.045, FLAT));
  for (const [dx, dz] of [[-0.02, -0.02], [0.02, -0.02], [0, 0.02]]) g.add(beam([DR[0] + dx, 0, DR[1] - 0.045 + dz], [DR[0] + dx * 0.5, 0.05, DR[1] - 0.045 + dz * 0.5], 0.004, '#8e5a36', FLAT));
  const drummer = fuse('weDrummer', () => [...personParts(W.black, { head: SKIN[1] }), box(0.044, 0.012, 0.044, W.cherry, 0, 0.07, 0, FLAT)]);
  drummer.position.set(DR[0], 0, DR[1]);
  g.add(drummer);
  const sticks = [-1, 1].map((s) => {
    const arm = live(group(DR[0] + s * 0.026, 0.09, DR[1] - 0.004));
    arm.add(box(0.008, 0.04, 0.008, W.black, 0, -0.018, 0, FLAT), box(0.003, 0.003, 0.04, '#c9925e', 0, -0.036, -0.02, FLAT));
    g.add(arm);
    return arm;
  });
  const CY = [-0.77, -0.08];
  const cymbalist = fuse('weCymbalist', () => [...personParts('#ffcb47', { head: SKIN[0] }), box(0.044, 0.012, 0.044, W.cherry, 0, 0.07, 0, FLAT)]);
  cymbalist.position.set(CY[0], 0, CY[1]);
  g.add(cymbalist);
  const cymbals = [-1, 1].map((s) => {
    const c = live(group(CY[0] + s * 0.03, 0.1, CY[1] + 0.03));
    c.add(P(G.cyl(0.018, 0.018, 0.003, 10), gold(), 0, 0, 0, { r: [0, 0, RIGHT], noCast: true }), ball(0.004, gold(), -s * 0.003, 0, 0, FLAT, 4, 3));
    g.add(c);
    return c;
  });
  // ---- the leading lady on the theatre's balcony, the balcony doors, the rose she throws
  const LADY = [0.325, 0.145, 0.11];
  const doors = [-1, 1].map((s) => {
    const d = live(group(0.363, 0.144, LADY[2] + s * 0.025));
    d.add(box(0.004, 0.11, 0.024, '#5c2134', 0, 0.055, -s * 0.012), box(0.005, 0.07, 0.016, glass(), 0.002, 0.06, -s * 0.012, FLAT));
    g.add(d);
    return d;
  });
  const lady = live(group(LADY[0], LADY[1], LADY[2]));
  lady.add(fuse('weLeadingLady', () => [
    cyl(0.012, 0.034, 0.08, 10, '#f0e6ff', 0, 0, 0),
    cyl(0.03, 0.036, 0.008, 10, '#c9a8ff', 0, 0, 0, FLAT),
    ball(0.024, '#f0e6ff', 0, 0.084, 0, null, 7, 5),
    ball(0.022, SKIN[0], 0, 0.118, 0, null, 7, 5),
    ball(0.02, '#3d2418', -0.004, 0.124, 0, null, 7, 5),
    box(0.024, 0.006, 0.006, gold(), 0.004, 0.14, 0, FLAT),
    ...[-1, 1].map((s) => ball(0.006, '#9fe0ff', 0.004, 0.1, s * 0.02, FLAT, 4, 3)),
  ]));
  lady.rotation.y = Math.PI;
  lady.scale.setScalar(0.85);
  const ladyArm = live(group(0, 0.098, -0.026));
  ladyArm.add(box(0.008, 0.04, 0.008, SKIN[0], 0, -0.02, 0, FLAT));
  lady.add(ladyArm);
  g.add(lady);
  const flyRose = live(group());
  flyRose.add(box(0.03, 0.002, 0.002, '#2fb85a', 0, 0, 0, FLAT), ball(0.007, '#d9262c', 0.016, 0.002, 0, FLAT, 5, 3));
  g.add(ghost(flyRose));
  span(g, [[-0.95, 0.3, -0.15], [0.4, 0.3, 0.25]]);

  const ARRIVE = 7.0;
  const START = 1.5;
  const BODY = 0.032; // how far behind the head the back half follows (its barrel meets the collar)
  const D0 = 0.12; // where the head starts along the path
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- how far along: asleep, then dancing down the path, then still
    const k = s < START ? 0 : clamp01((s - START) / (ARRIVE - START));
    const d = lerp(D0, LEN, k * k * (3 - 2 * k) * 0.3 + k * 0.7);
    place(front, d);
    place(back, Math.max(0, d - BODY));
    const moving = s > START && s < ARRIVE;
    const asleep = s < 0.2 ? 1 : 1 - smooth((s - 0.2) / 0.8);
    // weave: the head sways side to side as it goes
    const sway = moving ? Math.sin(t * 7) * 0.35 : 0;
    // the rear and the bow before the lady; the calm nodding afterwards
    const rear = hump(s, 8.0, 9.0);
    const bowL = hump(s, 8.9, 9.8);
    const after = s > 10.6;
    const shake = after ? hump((s - 10.6) % 6, 3.5, 4.4) : hump(s, 0.6, 1.4);
    head.position.set(0.01 + rear * 0.02, 0.06 - asleep * 0.035 + rear * 0.05 - bowL * 0.022 + (moving ? Math.abs(Math.sin(t * 7)) * 0.008 : 0), 0);
    head.rotation.set(Math.sin(t * 18) * 0.25 * shake, sway, rear * 0.6 - bowL * 0.5 - asleep * 0.2 + (after ? Math.sin(t * 4.4) * 0.08 : 0));
    jaw.rotation.z = -(moving ? Math.max(0, Math.sin(t * 5)) * 0.4 : 0) - rear * 0.5 - hump(s, 9.9, 10.5) * 0.5;
    lids.visible = asleep > 0.5 || (s > 0 && (t * 0.7 + ph) % 3 < 0.12);
    front.position.y += rear * 0.03;
    front.rotation.z = rear * 0.35;
    back.position.y = -asleep * 0.03;
    // the legs step while it dances; the front pair lift as it rears
    const step = moving ? Math.sin(d * 70) : 0;
    fLegs.forEach((leg, i) => {
      leg.rotation.z = (i ? step : -step) * 0.5 - rear * 0.5;
      leg.scale.y = 1 - asleep * 0.5;
    });
    bLegs.forEach((leg, i) => {
      leg.rotation.z = (i ? -step : step) * 0.5 + rear * 0.25;
      leg.scale.y = 1 - asleep * 0.5;
    });
    // ---- the band
    const playing = s > 0;
    sticks.forEach((arm, i) => {
      arm.rotation.x = playing ? 0.6 + Math.max(0, Math.sin(t * 9 + i * Math.PI)) * 0.8 : 0.3;
    });
    const clash = playing ? Math.abs(Math.sin(t * 4.5)) : 1;
    cymbals.forEach((c, i) => {
      c.position.x = CY[0] + (i ? 1 : -1) * (0.008 + clash * 0.024);
    });
    drummer.position.y = playing ? Math.abs(Math.sin(t * 4.5)) * 0.004 : 0;
    // ---- the balcony: the doors open, she steps out, bows, throws the rose, waves
    const open = smooth((s - 7.0) / 0.6);
    doors.forEach((dr, i) => {
      dr.rotation.y = (i ? 1 : -1) * open * 1.8;
    });
    const out = smooth((s - 7.2) / 0.6);
    lady.visible = s > 7.05;
    lady.position.set(LADY[0] + 0.006 * (1 - out), LADY[1], LADY[2]);
    lady.scale.setScalar(0.85 * (0.7 + 0.3 * out));
    const ladyBow = hump(s, 8.0, 8.9) * 0.55 + (after ? hump((s - 10.6) % 6, 1, 2) * 0.4 : 0);
    lady.rotation.set(0, Math.PI, -ladyBow);
    const throwIt = hump(s, 9.2, 9.7);
    ladyArm.rotation.x = -(throwIt * 2.6 + (after ? 2.6 + Math.sin(t * 6) * 0.3 : 0.2));
    // the rose: from her hand in an arc into the lion's jaws
    const rk = clamp01((s - 9.45) / 0.55);
    flyRose.visible = s > 9.45 && s < 10.0;
    const mouthX = front.position.x + 0.07;
    flyRose.position.set(lerp(LADY[0] - 0.02, mouthX, rk), lerp(LADY[1] + 0.12, 0.1, rk) + Math.sin(rk * Math.PI) * 0.08, lerp(LADY[2], front.position.z, rk));
    flyRose.rotation.set(rk * 6, 0, rk * 4);
    rose.visible = s >= 10.0;
  };
  g.userData.tick(STILL, 0);
  return g;
}

const LION = '#4f5f58';
const LION_DARK = '#3a4842';
const LION_LIGHT = '#66786f';

/** A bronze lion's body lying like a sphinx, nose toward +x, on y = 0: torso, haunch, forelegs, paws. */
function bronzeBodyParts() {
  return [
    ball(0.05, LION, -0.012, 0.039, 0, { s: [1.5, 0.75, 0.8] }, 9, 6),
    ball(0.034, LION, -0.06, 0.03, 0, { s: [1.1, 0.9, 1.15] }, 8, 5),
    ...[-1, 1].flatMap((s) => [
      box(0.07, 0.016, 0.018, LION, 0.05, 0.009, s * 0.022),
      ball(0.012, LION_LIGHT, 0.088, 0.009, s * 0.022, { s: [1.3, 0.8, 1] }, 6, 4),
      ball(0.018, LION_DARK, -0.06, 0.016, s * 0.03, { s: [1.4, 0.8, 0.5] }, 6, 4), // the hind leg tucked
    ]),
    box(0.03, 0.01, 0.004, LION_DARK, 0.0, 0.05, 0, FLAT), // the ridge of the back
  ];
}

/** The lion's head about its neck (at the origin), nose toward +x: a heavy mane, the face, the ears. */
function bronzeHeadParts() {
  const parts = [ball(0.034, LION_DARK, -0.006, 0.01, 0, { s: [0.9, 1.1, 1.05] }, 8, 6)];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    parts.push(P(G.dod(0.014), LION_DARK, -0.004, 0.012 + Math.sin(a) * 0.028, Math.cos(a) * 0.028, { r: [a, i, 0] }));
  }
  parts.push(
    box(0.034, 0.034, 0.032, LION, 0.026, 0.012, 0), // the face
    box(0.022, 0.018, 0.022, LION_LIGHT, 0.046, 0.004, 0), // the muzzle
    box(0.008, 0.008, 0.012, '#2b3632', 0.058, 0.01, 0, FLAT), // the nose
    box(0.012, 0.006, 0.034, LION_DARK, 0.038, 0.03, 0, FLAT), // the brow
    ...[-1, 1].map((s) => ball(0.008, LION, 0.012, 0.034, s * 0.016, FLAT, 5, 3)),
    ...[-1, 1].map((s) => ball(0.003, '#e8e2c8', 0.043, 0.02, s * 0.009, FLAT, 4, 3)),
  );
  return parts;
}

/**
 * The little scene of Trafalgar Square, in the face's own coordinates: the four bronze lions on
 * their plinths round the Column, a constable south of it with his back to them and a pigeon.
 * When the face is done the lions come alive one by one: each looks round, stretches with its
 * rump in the air and yawns wide; a pigeon lands on the south lion's nose and is swatted off with
 * a paw; then the constable turns round, and in that instant all four are bronze again. He
 * stares, scratches his helmet, turns back, and now and then one lion steals a look at him.
 */
export function weLionScene() {
  const g = group();
  const PY = 0.058; // the plinths' top
  const R = 0.2; // how far out the lions lie
  const order = [1, 0, 3, 2]; // east, south, west, north wake in turn
  const lions = [0, 1, 2, 3].map((k) => {
    const a = k * RIGHT;
    const root = group(Math.sin(a) * R, PY, Math.cos(a) * R);
    root.rotation.y = Math.atan2(-Math.cos(a), Math.sin(a));
    const body = live(group());
    body.add(fuse('weBronzeLion', bronzeBodyParts));
    const head = live(group(0.046, 0.058, 0));
    head.add(fuse('weBronzeLionHead', bronzeHeadParts));
    const jaw = live(group(0.04, -0.004, 0));
    jaw.add(fuse('weBronzeLionJaw', () => [box(0.024, 0.008, 0.022, LION_LIGHT, 0.008, -0.004, 0), box(0.008, 0.004, 0.018, '#c96a6a', 0.004, 0.001, 0, FLAT)]));
    head.add(jaw);
    body.add(head);
    const paw = live(group(0.03, 0.012, 0.022));
    paw.add(box(0.05, 0.014, 0.016, LION, 0.024, 0, 0), ball(0.011, LION_LIGHT, 0.05, 0, 0, { s: [1.3, 0.8, 1] }, 6, 4));
    body.add(paw);
    const tail = live(group(-0.088, 0.022, 0));
    tail.add(P(bar([[0, 0, 0], [-0.02, -0.012, 0.02], [0.0, -0.018, 0.045], [0.04, -0.018, 0.048]], 0.004, { sides: 4 }), LION, 0, 0, 0, FLAT), ball(0.007, LION_DARK, 0.045, -0.018, 0.048, FLAT, 5, 3));
    body.add(tail);
    root.add(body);
    g.add(root);
    return { body, head, jaw, paw, tail, k, wake: 0.6 + order.indexOf(k) * 0.9 };
  });
  // ---- the constable south of the Column
  const COP = [0.15, 0.33];
  const cop = live(group(COP[0], 0, COP[1]));
  cop.add(fuse('weConstable', () => [
    ...personParts('#1b2a4a', { head: SKIN[0] }),
    P(G.dome(0.03, 10, 4), '#1b2a4a', 0, 0.14, 0, { s: [1, 1.5, 1.1] }),
    cyl(0.034, 0.034, 0.004, 10, '#1b2a4a', 0, 0.14, 0, FLAT),
    ball(0.006, '#c9ced8', 0, 0.188, 0, FLAT, 5, 3),
    box(0.012, 0.014, 0.004, '#c9ced8', 0, 0.168, 0.03, FLAT),
    box(0.046, 0.006, 0.046, '#141f38', 0, 0.06, 0, FLAT),
    ...[-0.012, 0.012].map((y) => box(0.006, 0.006, 0.004, '#c9ced8', 0, 0.075 + y, 0.031, FLAT)),
  ]));
  const copArm = live(group(0.026, 0.09, 0));
  copArm.add(box(0.009, 0.044, 0.009, '#1b2a4a', 0, -0.02, 0, FLAT));
  cop.add(copArm);
  g.add(cop);
  // ---- the pigeon that lands on the south lion's nose
  const bird = ghost(live(group()));
  const wingsUp = fuse('wePigeonUp', () => [
    ball(0.012, '#8d93a8', 0, 0, 0, { s: [1, 0.9, 1.5] }, 6, 4), ball(0.008, '#a9afc2', 0, 0.01, 0.014, FLAT, 5, 3),
    box(0.002, 0.004, 0.003, '#ff9a3c', 0, 0.008, 0.024, FLAT),
    ...[-1, 1].map((s) => box(0.03, 0.003, 0.016, '#6f7690', s * 0.018, 0.012, 0, { r: [0, 0, s * 0.7], noCast: true })),
  ]);
  const wingsDown = fuse('wePigeonDown', () => [
    ball(0.012, '#8d93a8', 0, 0, 0, { s: [1, 0.9, 1.5] }, 6, 4), ball(0.008, '#a9afc2', 0, 0.01, 0.014, FLAT, 5, 3),
    box(0.002, 0.004, 0.003, '#ff9a3c', 0, 0.008, 0.024, FLAT),
    ...[-1, 1].map((s) => box(0.03, 0.003, 0.016, '#6f7690', s * 0.016, -0.006, 0, { r: [0, 0, -s * 0.5], noCast: true })),
  ]);
  const wingsFolded = fuse('wePigeonSit', () => [
    ball(0.012, '#8d93a8', 0, 0, 0, { s: [1, 0.9, 1.5] }, 6, 4), ball(0.008, '#a9afc2', 0, 0.01, 0.014, FLAT, 5, 3),
    box(0.002, 0.004, 0.003, '#ff9a3c', 0, 0.008, 0.024, FLAT),
  ]);
  bird.add(wingsUp, wingsDown, wingsFolded);
  g.add(bird);
  span(g, [[-0.6, 0.8, -0.6], [0.6, 0.8, 0.9]]);

  // where the south lion's nose is, in face coordinates, when it holds still
  const NOSE = [0, PY + 0.058 + 0.026, R + 0.046 + 0.064];
  const FREEZE = 7.25;
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    for (const L of lions) {
      const w = s - L.wake;
      let alive = s < 0 ? 0 : smooth(w / 0.4) * (s < FREEZE ? 1 : 0);
      // after the freeze, one lion at a time steals a look while the constable's back is turned
      let peek = 0;
      if (s > 10.5) {
        const u = (s - 10.5) % 8;
        const who = Math.floor((s - 10.5) / 8) % 4;
        if (who === L.k) peek = hump(u, 1.5, 3.2);
      }
      const look = alive * Math.sin(Math.max(0, w) * 2.2) * 0.6 * (w < 1.4 ? 1 : 0) + peek * (L.k === 0 ? 0.9 : -0.9);
      L.body.scale.y = 1 + alive * Math.sin(t * 2.4 + L.k) * 0.03;
      const stretch = alive * hump(w, 1.3, 2.5);
      const yawn = alive * hump(w, 2.3, 3.3);
      L.body.position.set(stretch * 0.012, stretch * 0.03, 0);
      L.body.rotation.z = -stretch * 0.32;
      L.head.rotation.set(0, look, yawn * 0.5 + stretch * 0.25);
      L.jaw.rotation.z = -yawn * 0.7;
      L.tail.rotation.y = alive * Math.sin(t * 3 + L.k) * 0.5 + peek * Math.sin(t * 8) * 0.3;
      // the south lion swats the pigeon off its nose
      const swat = L.k === 0 ? alive * hump(s, 5.7, 6.2) : 0;
      L.paw.rotation.set(-swat * 0.6, 0, swat * 1.2);
      L.paw.position.y = 0.012 + swat * 0.03;
    }
    // ---- the pigeon: flies in, sits on the nose, is swatted off and flies away
    const vis = s > 4.2 && s < 7.8;
    bird.visible = vis;
    if (vis) {
      let x;
      let y;
      let z;
      let heading = 0;
      let mode = 'fly';
      if (s < 5.0) {
        const k = smooth((s - 4.2) / 0.8);
        x = lerp(0.6, NOSE[0], k);
        y = lerp(0.6, NOSE[1], k) + Math.sin(k * Math.PI) * 0.05;
        z = lerp(0.8, NOSE[2], k);
        heading = Math.atan2(NOSE[0] - 0.6, NOSE[2] - 0.8);
      } else if (s < 5.85) {
        x = NOSE[0];
        y = NOSE[1] + Math.abs(Math.sin(t * 5)) * 0.003;
        z = NOSE[2];
        heading = Math.PI + Math.sin(t * 3) * 0.6;
        mode = 'sit';
      } else {
        const k = (s - 5.85) / 1.9;
        x = lerp(NOSE[0], -0.7, k);
        y = NOSE[1] + k * 0.7 + Math.sin(k * 9) * 0.02;
        z = lerp(NOSE[2], 0.9, k);
        heading = Math.atan2(-0.7, 0.9 - NOSE[2]);
      }
      bird.position.set(x, y, z);
      bird.rotation.set(mode === 'fly' ? -0.2 : 0, heading, s > 5.85 && s < 6.3 ? (s - 5.85) * 14 : 0);
      const flap = Math.floor(t * 12) % 2 === 0;
      wingsUp.visible = mode === 'fly' && flap;
      wingsDown.visible = mode === 'fly' && !flap;
      wingsFolded.visible = mode === 'sit';
    }
    // ---- the constable: back to the lions, rocking on his heels; turns; stares; scratches; turns back
    const turn = s < 0 ? 0 : smooth((s - 7.0) / 0.25) * (1 - smooth((s - 9.6) / 0.5));
    cop.rotation.y = Math.PI * turn;
    cop.position.y = Math.max(0, Math.sin(t * 1.8 + ph)) * 0.004 * (1 - turn);
    const scratch = hump(s, 8.0, 9.4);
    copArm.rotation.set(-scratch * 2.9, 0, scratch * Math.sin(t * 14) * 0.25);
  };
  g.userData.tick(STILL, 0);
  return g;
}
