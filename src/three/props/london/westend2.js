// London: westend2. Props are built the way docs/modelling.md says; see docs/london.md for what belongs here.
//
// The West End's other half: L Oxford Street & Regent Street (the toyshop, the Tudor store, the
// stone quadrants of Oxford Circus, angels strung across the street), R the British Museum (the
// portico, the glass-roofed court and its reading room, the treasures on the forecourt) and
// B King's Cross & St Pancras (the red Gothic hotel and its shed, the two brick arches of King's
// Cross, the canal basin with its narrowboats and gasholders). Every kind starts with `wz`; the
// faces are laid out in tools/city/london_faces/wz.py.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, turned, squareDome, bar, ridgeRoof, polySlab } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, STILL, along, span, runAlong,
  flight, lerp, cycle, pathLength,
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
  // Portland stone
  stone: '#f4e8cf', stoneShade: '#e2d2b2', stoneDark: '#c9b38e', carved: '#fff8ea',
  // brick: St Pancras red, King's Cross yellow stock
  red: '#c9503a', redShade: '#a8402f', redDark: '#86342a', yellow: '#e8c98a', yellowShade: '#cfae6c', yellowDark: '#b08f55',
  // roofs, glass, iron
  slate: '#5b6f94', slateDark: '#445778', lead: '#8c9ab3', copper: '#5fb59a',
  glass: '#9fe3f2', window: '#3d5b8a', night: '#2f3550', iron: '#3f4a5a', ironBlue: '#5b8fc9',
  white: '#fffaf0', cream: '#fff1d6', gold: '#ffcb47', black: '#26252e',
  pillar: '#e4483c', pillarDark: '#b8352e', navy: '#27376b', green: '#2f7d5b',
  wood: '#b9773f', woodDark: '#8a5530', timber: '#2e2830', plaster: '#fbf3e2',
  teddy: '#b9773f', teddyDark: '#8e5632', teddyMuzzle: '#f1d3a6',
};
const gilt = () => glow(K.gold, '#ffab00', 0.45);
const shopLight = () => glow('#fff0c4', '#ffc861', 0.55);
const warm = () => glow('#ffe9a8', '#ffc24a', 0.7);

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

/**
 * A wall front with openings, in XY: `w` wide about x = 0, from y = 0 up to `h`, `depth` thick
 * toward +z from z = 0. Holes are [x, y, width, height, kind]: kind 0 square, 1 round-headed,
 * 2 round, 3 pointed (Gothic). `crown` is the top edge as points [x, y] from right to left.
 */
function holed(w, h, depth, holes = [], crown = null, arc = 5) {
  return geo(`wzholed|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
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
      } else {
        p.moveTo(x - r, y);
        p.lineTo(x - r, y + tall);
        if (kind === 1) {
          for (let i = 1; i < arc; i++) {
            const a = Math.PI * (1 - i / arc);
            p.lineTo(x + Math.cos(a) * r, y + tall + Math.sin(a) * r);
          }
        } else if (kind === 3) {
          p.lineTo(x - r * 0.6, y + tall + r * 1.15);
          p.lineTo(x, y + tall + r * 1.75);
          p.lineTo(x + r * 0.6, y + tall + r * 1.15);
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

/** A wall skin with its openings and a dark plate behind them, for a frame whose +z looks out of the wall. */
function skin(w, h, holes, color, { t = 0.012, dark = K.window, crown = null, x = 0, y = 0, arc = 5 } = {}) {
  return [
    P(holed(mm(w), mm(h), t, holes, crown, arc), color, x, y, -t),
    box(w - 0.01, h - 0.01, 0.004, dark, x, y + h / 2, -t - 0.003, FLAT),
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

function rng(seed) {
  let a = (Math.imul((seed | 0) + 41, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A balustrade along X standing on y: a plinth, the little turned balusters, a coping. */
function balustrade(length, color, { x = 0, y = 0, z = 0, h = 0.026, pitch = 0.012 } = {}) {
  const parts = [blk(length, 0.004, 0.014, color, x, y, z), blk(length + 0.004, 0.005, 0.016, color, x, y + h - 0.005, z)];
  const n = Math.max(2, Math.round(length / pitch));
  const post = G.cyl(0.0032, 0.0024, mm(h - 0.009), 4);
  for (let i = 0; i < n; i++) parts.push(P(post, color, x + (i + 0.5 - n / 2) * (length / n), y + 0.004 + (h - 0.009) / 2, z, FLAT));
  return parts;
}

// ================================================================ L: Oxford Street & Regent Street

/** A teddy bear sitting, facing +z, about 1 unit tall at scale 1 (scale it down). */
function teddyParts(fur = K.teddy, dark = K.teddyDark, { wave = false, bow = '#e4483c' } = {}) {
  const parts = [
    ball(0.3, fur, 0, 0.32, 0, { s: [1, 1.08, 0.9] }, 8, 6),
    ball(0.19, K.teddyMuzzle, 0, 0.3, 0.17, { s: [1, 1.2, 0.6] }, 8, 6),
    ball(0.25, fur, 0, 0.78, 0.02, null, 8, 6),
    ball(0.11, K.teddyMuzzle, 0, 0.72, 0.22, { s: [1, 0.8, 0.8] }, 7, 5),
    ball(0.045, K.black, 0, 0.76, 0.3, FLAT, 6, 4),
    ball(0.03, K.black, -0.09, 0.86, 0.22, FLAT, 6, 4),
    ball(0.03, K.black, 0.09, 0.86, 0.22, FLAT, 6, 4),
    box(0.05, 0.012, 0.01, K.black, 0, 0.68, 0.3, { r: [0, 0, 0], noCast: true }),
  ];
  for (const sx of [-1, 1]) {
    parts.push(ball(0.085, fur, sx * 0.19, 0.99, 0, { s: [1, 1, 0.6] }, 7, 5));
    parts.push(ball(0.05, dark, sx * 0.19, 0.99, 0.03, { s: [1, 1, 0.5] }, 6, 4));
    // legs stretched out in front, pads up
    parts.push(ball(0.12, fur, sx * 0.16, 0.12, 0.2, { s: [1, 0.9, 1.6] }, 7, 5));
    parts.push(ball(0.085, K.teddyMuzzle, sx * 0.16, 0.13, 0.39, { s: [1, 1.1, 0.4] }, 7, 5));
    if (!(wave && sx > 0)) parts.push(ball(0.09, fur, sx * 0.29, 0.38, 0.08, { s: [0.8, 1.5, 0.8], r: [0.3, 0, sx * 0.5] }, 7, 5));
  }
  // a ribbon bow at the neck
  parts.push(ball(0.05, bow, 0, 0.57, 0.22, FLAT, 6, 4));
  for (const sx of [-1, 1]) parts.push(P(G.cone(0.07, 0.12, 4), bow, sx * 0.08, 0.57, 0.21, { r: [0, 0, sx * RIGHT], noCast: true }));
  return parts;
}

/** A toy soldier doorman with a drum, facing +z, about 0.17 tall. */
function soldierParts(x = 0, z = 0) {
  return [
    cyl(0.011, 0.011, 0.05, 6, K.navy, x - 0.009, 0, z), cyl(0.011, 0.011, 0.05, 6, K.navy, x + 0.009, 0, z),
    box(0.016, 0.008, 0.024, K.black, x - 0.009, 0.004, z + 0.004, FLAT), box(0.016, 0.008, 0.024, K.black, x + 0.009, 0.004, z + 0.004, FLAT),
    cyl(0.02, 0.024, 0.056, 7, K.pillar, x, 0.05, z),
    box(0.006, 0.054, 0.05, K.white, x, 0.078, z, { r: [0, 0, 0.62], noCast: true }),
    box(0.05, 0.008, 0.05, K.white, x, 0.054, z, FLAT),
    ...[0.064, 0.08, 0.094].map((y) => ball(0.0035, gilt(), x, y, z + 0.024, FLAT, 5, 3)),
    ...[-1, 1].map((s) => ball(0.008, gilt(), x + s * 0.024, 0.104, z, FLAT, 5, 3)),
    ball(0.02, SKIN[0], x, 0.124, z),
    ...[-1, 1].map((s) => ball(0.005, '#ff8f9a', x + s * 0.011, 0.119, z + 0.017, FLAT, 5, 3)),
    cyl(0.021, 0.019, 0.05, 8, K.black, x, 0.135, z),
    box(0.03, 0.004, 0.006, gilt(), x, 0.142, z + 0.019, FLAT),
    // the drum on his belly and its sticks
    cyl(0.018, 0.018, 0.022, 10, K.white, x, 0.05, z + 0.03, { r: [RIGHT, 0, 0] }),
    cyl(0.019, 0.019, 0.004, 10, K.pillar, x, 0.05, z + 0.02, { r: [RIGHT, 0, 0], noCast: true }),
    cyl(0.019, 0.019, 0.004, 10, K.pillar, x, 0.05, z + 0.04, { r: [RIGHT, 0, 0], noCast: true }),
  ];
}

/**
 * The great toyshop: six floors of Portland stone over a red shopfront whose four windows each hold
 * a different world (a rocket among planets, a dolls' house, a tower of blocks, a jack-in-the-box),
 * a row of coloured flags out over the street, a toy soldier with a drum at the door, and a giant
 * teddy sitting on the cornice with his legs over the edge, waving at the street. Front to +z,
 * 0.56 wide, 0.3 deep, the door at x = 0 (the little scene's train comes out of it).
 */
export function wzToyshop() {
  const g = group();
  const W = 0.56;
  const D = 0.3;
  const Z = D / 2;
  const shopH = 0.13;
  const H = 0.5;
  const stone = K.stone;
  const shade = K.stoneShade;
  const red = '#d63a34';
  const redDark = '#a92a2a';

  // The body, and its upper fronts on the three sides that show.
  g.add(blk(W - 0.04, H, D - 0.04, stone, 0, 0, 0));
  const upper = (w, cols, rows) => bays(cols, (w - 0.08) / (cols - 1), (x) => Array.from({ length: rows }, (_, r) => [x, 0.018 + r * 0.074, 0.034, r === 0 ? 0.044 : 0.04, r === 0 ? 1 : 0]));
  const front = sideOf(0, 0, Z, 0, shopH);
  front.add(...skin(W, H - shopH, upper(W, 7, 5), stone));
  // the middle three bays stand forward between giant pilasters
  for (const sx of [-1, 1]) front.add(blk(0.008, H - shopH, 0.026, stone, sx * 0.121, 0, 0.012));
  front.add(...skin(0.24, H - shopH - 0.01, upper(0.24, 3, 5).map(([x, y, w, h, k]) => [mm(x * 1.6), y, w, h, k]), stone, { t: 0.01 }).map((m) => {
    m.position.z += 0.025;
    return m;
  }));
  for (const x of [-0.125, -0.042, 0.042, 0.125]) front.add(blk(0.016, H - shopH - 0.03, 0.012, shade, x, 0.01, 0.03));
  for (const x of [-0.125, -0.042, 0.042, 0.125]) front.add(blk(0.022, 0.012, 0.016, stone, x, H - shopH - 0.03, 0.031));
  // storey bands
  for (const y of [0.074, 0.148, 0.222, 0.296]) front.add(box(W + 0.004, 0.006, 0.012, shade, 0, y + 0.003, 0.004, FLAT));
  g.add(front);
  for (const k of [1, 3]) {
    const s = sideOf(0, 0, W / 2, k, shopH);
    s.add(...skin(D, H - shopH, upper(D, 3, 5), stone));
    for (const y of [0.074, 0.148, 0.222, 0.296]) s.add(box(D + 0.004, 0.006, 0.012, shade, 0, y + 0.003, 0.004, FLAT));
    g.add(s);
    const low = sideOf(0, 0, W / 2, k);
    low.add(...skin(D, shopH, bays(3, 0.08, (x) => [[x, 0.02, 0.05, 0.08, 1]]), stone, { dark: shopLight() }));
    g.add(low);
  }
  const back = sideOf(0, 0, Z, 2);
  back.add(...skin(W, H, upper(W, 5, 6).map(([x, y, w, h, k]) => [x, y + 0.03, w, h, 0]), shade));
  g.add(back);

  // The cornice, the parapet with its balustrade, and the slate attic with round dormers.
  g.add(blk(W + 0.03, 0.012, D + 0.03, shade, 0, H, 0));
  g.add(blk(W + 0.042, 0.01, D + 0.042, stone, 0, H + 0.012, 0));
  for (const sx of [-1, 1]) {
    g.add(...balustrade(W * 0.36, stone, { x: sx * W * 0.3, y: H + 0.022, z: Z + 0.012, pitch: 0.016 }));
  }
  g.add(P(frustum(W - 0.02, D - 0.04, W - 0.12, D - 0.16, 0.09), K.slate, 0, H + 0.022, -0.01));
  for (const [x, z, f] of [[-0.2, Z - 0.05, 1], [0.2, Z - 0.05, 1], [-0.17, -Z + 0.05, -1], [0, -Z + 0.05, -1], [0.17, -Z + 0.05, -1]]) {
    g.add(blk(0.036, 0.036, 0.04, stone, x, H + 0.04, z));
    g.add(P(G.cyl(0.018, 0.018, 0.04, 8, Math.PI), stone, x, H + 0.076, z, { r: [RIGHT, 0, RIGHT] }));
    g.add(box(0.022, 0.026, 0.004, K.window, x, H + 0.058, z + f * 0.021, FLAT));
  }
  // chimney stacks at either end, with their pots
  for (const sx of [-1, 1]) {
    g.add(blk(0.03, 0.08, 0.07, K.stoneShade, sx * 0.235, H + 0.04, -0.03));
    g.add(blk(0.036, 0.008, 0.076, stone, sx * 0.235, H + 0.12, -0.03));
    for (const dz of [-0.022, 0, 0.022]) g.add(cyl(0.006, 0.007, 0.022, 6, '#d9825a', sx * 0.235, H + 0.128, -0.03 + dz));
  }
  // the middle: a pediment over the forward bays, and the giant teddy sitting in front of it
  g.add(P(holed(0.27, 0.06, 0.03, [[0, 0.012, 0.03, 0, 2]], [[0, 0.105]]), stone, 0, H + 0.022, Z - 0.03));
  g.add(cyl(0.017, 0.017, 0.004, 10, K.pillar, 0, H + 0.049, Z + 0.001, { r: [RIGHT, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) g.add(P(G.cone(0.012, 0.05, 6), gilt(), sx * 0.13, H + 0.1, Z - 0.015, FLAT));
  // flagpoles on the roof
  for (const [x, c] of [[-0.24, '#2f6fd0'], [0.24, '#ffcb47']]) {
    g.add(cyl(0.003, 0.003, 0.14, 4, K.white, x, H + 0.03, -0.06, FLAT));
    g.add(box(0.05, 0.03, 0.003, c, x + 0.027, H + 0.152, -0.06, FLAT));
  }

  // The red shopfront: four windows and the door, a gilt fascia, the lit displays behind.
  const shop = sideOf(0, 0, Z, 0);
  const holes = [[-0.215, 0.022, 0.095, 0.08, 0], [-0.105, 0.022, 0.095, 0.08, 0], [0, 0, 0.068, 0.084, 1], [0.105, 0.022, 0.095, 0.08, 0], [0.215, 0.022, 0.095, 0.08, 0]];
  shop.add(P(holed(W, shopH, 0.014, holes), red, 0, 0, 0));
  shop.add(box(W - 0.01, shopH - 0.01, 0.004, shopLight(), 0, shopH / 2, -0.05, FLAT));
  shop.add(box(W + 0.012, 0.014, 0.022, redDark, 0, shopH - 0.004, 0.006));
  shop.add(box(W - 0.02, 0.006, 0.004, gilt(), 0, shopH - 0.004, 0.018, FLAT));
  for (const sx of [-1, 1]) shop.add(box(W / 2 - 0.04, 0.006, 0.02, gilt(), sx * (W / 4 + 0.02), 0.019, 0.006, FLAT));
  // the floors of the windows, and the window boxes' sides
  for (const x of [-0.215, -0.105, 0.105, 0.215]) shop.add(box(0.095, 0.004, 0.05, K.white, x, 0.023, -0.02, FLAT));
  for (const x of [-0.16, -0.052, 0.052, 0.16]) shop.add(box(0.014, shopH, 0.05, red, x, shopH / 2, -0.024));
  // window 1: a rocket among planets
  shop.add(cyl(0.012, 0.012, 0.05, 8, K.white, -0.225, 0.025, -0.024));
  shop.add(P(G.cone(0.012, 0.024, 8), red, -0.225, 0.087, -0.024, FLAT));
  for (const a of [0, 2.1, 4.2]) shop.add(P(G.cone(0.008, 0.022, 3), red, -0.225 + Math.sin(a) * 0.012, 0.036, -0.024 + Math.cos(a) * 0.012, FLAT));
  shop.add(ball(0.004, K.ironBlue, -0.225, 0.06, -0.011, FLAT, 5, 3));
  shop.add(ball(0.014, '#ff9f3c', -0.19, 0.075, -0.03, FLAT));
  shop.add(P(G.tor(0.022, 0.003, 3, 14), '#ffd24d', -0.19, 0.075, -0.03, { r: [1.2, 0, 0.3], noCast: true }));
  shop.add(ball(0.008, '#8fd3f4', -0.25, 0.09, -0.032, FLAT));
  for (const [x, y] of [[-0.245, 0.05], [-0.2, 0.045], [-0.18, 0.096]]) shop.add(ball(0.0025, K.gold, x, y, -0.035, FLAT, 4, 3));
  // window 2: a dolls' house with lit rooms and a pink roof
  shop.add(blk(0.05, 0.045, 0.026, K.cream, -0.105, 0.025, -0.026));
  shop.add(P(ridgeRoof(0.026, 0.056, 0.022), '#ff8fb0', -0.105, 0.07, -0.026, { r: [0, RIGHT, 0] }));
  for (const [x, y] of [[-0.118, 0.034], [-0.092, 0.034], [-0.118, 0.054], [-0.092, 0.054]]) shop.add(box(0.01, 0.01, 0.003, warm(), x, y, -0.012, FLAT));
  shop.add(box(0.008, 0.014, 0.003, '#2f6fd0', -0.105, 0.032, -0.012, FLAT));
  shop.add(ball(0.009, '#ffcb47', -0.07, 0.034, -0.02, FLAT));
  shop.add(cyl(0.006, 0.006, 0.014, 6, '#7fd36a', -0.14, 0.025, -0.02, FLAT));
  // window 3: a tower of blocks and a spinning top
  const blocks = ['#e4483c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9'];
  [[-0.016, 0, 0.12], [0, 0, -0.1], [0.016, 0, 0.3], [-0.008, 1, 0.5], [0.008, 1, -0.2], [0, 2, 0.15]].forEach(([dx, row, r], i) => {
    shop.add(box(0.014, 0.014, 0.014, blocks[i], 0.095 + dx, 0.032 + row * 0.0145, -0.026, { r: [0, r, 0], noCast: true }));
  });
  shop.add(P(turned([[0, 0], [0.004, 0.004], [0.014, 0.012], [0.012, 0.016], [0.003, 0.02], [0.0015, 0.03], [0, 0.03]], 8), '#2fb8a8', 0.132, 0.025, -0.02, FLAT));
  // window 4: a jack-in-the-box and a ball
  shop.add(blk(0.026, 0.026, 0.026, '#7a5cc9', 0.21, 0.025, -0.026));
  shop.add(box(0.03, 0.003, 0.026, '#ffcb47', 0.21, 0.064, -0.036, { r: [-1.1, 0, 0], noCast: true }));
  shop.add(P(bar([[0, 0, 0], [0.004, 0.006, 0], [-0.004, 0.012, 0], [0.004, 0.018, 0], [0, 0.024, 0]], 0.0018, { sides: 4 }), K.white, 0.21, 0.051, -0.026, FLAT));
  shop.add(ball(0.011, '#ffe0c4', 0.21, 0.084, -0.026, FLAT));
  shop.add(ball(0.004, K.pillar, 0.21, 0.083, -0.015, FLAT, 5, 3));
  shop.add(P(G.cone(0.011, 0.024, 6), '#2fb85a', 0.21, 0.104, -0.026, FLAT));
  shop.add(ball(0.004, '#ffcb47', 0.21, 0.117, -0.026, FLAT, 5, 3));
  shop.add(ball(0.014, '#e4483c', 0.242, 0.039, -0.02, FLAT));
  shop.add(box(0.029, 0.004, 0.004, K.white, 0.242, 0.039, -0.006, FLAT));
  // the door: two leaves of glass, a step, a red canopy over it
  shop.add(box(0.06, 0.084, 0.004, '#5c3a2a', 0, 0.042, -0.006, FLAT));
  for (const sx of [-1, 1]) shop.add(box(0.022, 0.06, 0.003, shopLight(), sx * 0.015, 0.046, -0.004, FLAT));
  shop.add(blk(0.09, 0.006, 0.03, K.stoneShade, 0, 0, 0.016));
  shop.add(P(G.cyl(0.05, 0.05, 0.11, 8, Math.PI), red, 0, shopH + 0.004, 0.038, { r: [0, 0, RIGHT], s: [1, 1, 0.8] }));
  shop.add(box(0.11, 0.004, 0.06, redDark, 0, shopH + 0.002, 0.034, FLAT));
  for (const sx of [-1, 1]) shop.add(rod([sx * 0.05, shopH + 0.002, 0.07], [sx * 0.05, shopH + 0.05, 0.012], 0.002, K.iron, 4, FLAT));
  // the soldier at the door
  shop.add(...soldierParts(0.06, 0.04));
  // the flags over the street, on poles out from the first floor
  const flags = ['#e4483c', '#ffcb47', '#2f6fd0', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8'];
  [-0.24, -0.16, -0.08, 0.08, 0.16, 0.24].forEach((x, i) => {
    const pole = group(x, shopH + 0.06, 0.004);
    pole.rotation.x = 0.55;
    pole.add(cyl(0.002, 0.002, 0.1, 4, K.white, 0, 0, 0, FLAT));
    pole.add(ball(0.004, gilt(), 0, 0.102, 0, FLAT, 5, 3));
    pole.add(box(0.003, 0.05, 0.04, flags[i], 0, 0.07, 0.02, FLAT));
    pole.add(box(0.0032, 0.014, 0.04, K.white, 0, 0.07, 0.02, FLAT));
    shop.add(pole);
  });
  g.add(shop);

  // The giant teddy on the cornice, his legs over the edge; his right paw waves.
  const bear = group(-0.0, H + 0.022, Z - 0.0);
  bear.add(...teddyParts(K.teddy, K.teddyDark, { wave: true }).map((m) => m));
  bear.scale.setScalar(0.17);
  g.add(bear);
  const paw = live(group(0.038, H + 0.022 + 0.085, Z + 0.008));
  paw.add(ball(1, K.teddy, 0, 0.03, 0, { s: [0.016, 0.036, 0.016] }));
  paw.add(ball(1, K.teddyMuzzle, 0, 0.056, 0.008, { s: [0.01, 0.01, 0.006], noCast: true }));
  g.add(paw);
  // A toy giraffe has put its head out of a third-floor window to look at the street.
  const gx = -0.235;
  const gy = shopH + 0.018 + 2 * 0.074;
  g.add(rod([gx, gy + 0.01, Z - 0.01], [gx + 0.008, gy + 0.075, Z + 0.035], 0.006, '#ffcb47', 6));
  g.add(box(0.016, 0.014, 0.03, '#ffcb47', gx + 0.008, gy + 0.08, Z + 0.046, { r: [0.3, 0, 0] }));
  g.add(box(0.012, 0.01, 0.012, '#e8b13a', gx + 0.008, gy + 0.076, Z + 0.062, { r: [0.3, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) {
    g.add(cyl(0.0018, 0.0018, 0.012, 4, '#8a5530', gx + 0.008 + sx * 0.005, gy + 0.09, Z + 0.04, FLAT));
    g.add(ball(0.0028, '#8a5530', gx + 0.008 + sx * 0.005, gy + 0.097, Z + 0.04, FLAT, 4, 3));
    g.add(ball(0.0022, K.black, gx + 0.008 + sx * 0.0082, gy + 0.084, Z + 0.054, FLAT, 4, 3));
  }
  for (const [dy, dz] of [[0.02, 0.006], [0.042, 0.018], [0.06, 0.028]]) g.add(ball(0.0045, '#b8742f', gx + 0.004 + dy * 0.1, gy + dy, Z + dz + 0.002, FLAT, 4, 3));
  // A kite flies from the roof on a long string.
  const kite = live(group(0.22, H + 0.13, -0.06));
  kite.add(P(bar([[0, 0, 0], [0.03, 0.07, 0.03], [0.07, 0.15, 0.04]], 0.0008, { sides: 3 }), K.white, 0, 0, 0, FLAT));
  const sail = group(0.07, 0.15, 0.04);
  sail.add(P(G.cyl(0.03, 0.03, 0.003, 4), '#e4483c', 0, 0, 0, { s: [0.75, 1, 1.2], r: [RIGHT, 0, 0], noCast: true }));
  sail.add(box(0.003, 0.004, 0.07, '#ffcb47', 0, 0, 0.001, { r: [RIGHT, 0, 0], noCast: true }));
  sail.add(P(bar([[0, -0.036, 0], [0.006, -0.05, 0], [-0.004, -0.064, 0], [0.004, -0.08, 0]], 0.001, { sides: 3 }), '#2f6fd0', 0, 0, 0, FLAT));
  for (const y of [-0.05, -0.066]) sail.add(box(0.008, 0.004, 0.003, '#2fb85a', 0, y, 0, FLAT));
  kite.add(sail);
  g.add(kite);
  // Balloons tied to the parapet at the corner, bobbing.
  const bunch = live(group(W / 2 - 0.02, H + 0.05, Z));
  const tints = ['#e4483c', '#ffcb47', '#2f6fd0', '#ff8fb0', '#2fb85a'];
  tints.forEach((c, i) => {
    const a = i * 1.3;
    const top = [Math.sin(a) * 0.022, 0.1 + (i % 3) * 0.018, Math.cos(a) * 0.018];
    bunch.add(P(bar([[0, 0, 0], [top[0] * 0.5, top[1] * 0.5, top[2] * 0.4], [top[0], top[1] - 0.016, top[2]]], 0.0009, { sides: 3 }), K.white, 0, 0, 0, FLAT));
    bunch.add(ball(0.016, c, top[0], top[1], top[2], { s: [1, 1.2, 1], noCast: true }));
  });
  g.add(bunch);

  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    paw.rotation.z = -0.5 + Math.sin(t * 5) * 0.45 * (0.5 + 0.5 * Math.sin(t * 0.7));
    bunch.rotation.z = Math.sin(t * 1.1) * 0.12;
    bunch.rotation.x = Math.sin(t * 0.8 + 1) * 0.08;
    kite.rotation.z = Math.sin(t * 0.9) * 0.08;
    kite.rotation.y = Math.sin(t * 0.6 + 2) * 0.15;
    sail.rotation.z = Math.sin(t * 2.3) * 0.25;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A storey of black timber on white plaster in XY, `w` wide and `h` tall, standing on y = 0 at
 * z = 0, facing +z: posts, a rail at sill height, braces in the panels without windows, and leaded
 * windows at the given x. Returns the meshes.
 */
function timberStorey(w, h, wins, { oak = K.timber, plaster = K.plaster, glass = K.window, posts = 7, braces = true, x = 0, y = 0, z = 0 } = {}) {
  const parts = [box(w, h, 0.006, plaster, x, y + h / 2, z - 0.003)];
  const t = 0.008;
  parts.push(box(w + 0.004, t, 0.006, oak, x, y + t / 2, z + 0.001), box(w + 0.004, t, 0.006, oak, x, y + h - t / 2, z + 0.001));
  parts.push(box(w, t * 0.7, 0.005, oak, x, y + h * 0.38, z + 0.001, FLAT));
  const step = w / (posts - 1);
  for (let i = 0; i < posts; i++) parts.push(box(t, h, 0.006, oak, x - w / 2 + i * step, y + h / 2, z + 0.001, FLAT));
  for (let i = 0; i < posts - 1; i++) {
    const cx = x - w / 2 + (i + 0.5) * step;
    const win = wins.find((v) => Math.abs(v - (cx - x)) < step / 2);
    if (win != null) {
      const ww = step - t * 1.6;
      const wh = h * 0.42;
      const wy = y + h * 0.38 + wh / 2 + 0.006;
      parts.push(box(ww, wh, 0.004, glass, cx, wy, z + 0.0005, FLAT));
      // the leading: a lattice of thin bars
      for (let k = 1; k < 3; k++) parts.push(box(0.0018, wh, 0.005, oak, cx - ww / 2 + (k * ww) / 3, wy, z + 0.002, FLAT));
      parts.push(box(ww, 0.0018, 0.005, oak, cx, wy, z + 0.002, FLAT));
    } else if (braces) {
      const x0 = cx - step / 2 + t / 2;
      const x1 = cx + step / 2 - t / 2;
      const y0 = y + t;
      const y1 = y + h * 0.38;
      parts.push(beam(i % 2 ? [x0, y0, z + 0.002] : [x1, y0, z + 0.002], i % 2 ? [x1, y1, z + 0.002] : [x0, y1, z + 0.002], 0.006, oak, FLAT));
      const y2 = y + h - t;
      parts.push(beam([x0, y1, z + 0.002], [x1, y2, z + 0.002], 0.006, oak, FLAT), beam([x1, y1, z + 0.002], [x0, y2, z + 0.002], 0.006, oak, FLAT));
    }
  }
  return parts;
}

/**
 * The half-timbered store, built (so the story goes) of the oak of two old warships: three jettied
 * storeys of black timber and white plaster over a shopfront of leaded bays, three steep gables
 * with carved bargeboards, clustered brick chimneys, a gilt ship sailing on the ridge as a
 * weathervane, buckets of flowers at the door, and a clock over the door round whose dial a little
 * knight chases a dragon. Front to +z, 0.5 wide, 0.26 deep.
 */
export function wzTudorStore() {
  const g = group();
  const W = 0.5;
  const D = 0.26;
  const Z = D / 2;
  const oak = K.timber;
  const tile = '#9a4a3c';
  g.add(blk(W - 0.03, 0.4, D - 0.03, K.plaster, 0, 0, 0));
  // The ground floor: dark oak, four leaded bays, the arched door.
  const shop = sideOf(0, 0, Z - 0.01, 0);
  shop.add(blk(W, 0.11, 0.01, '#4a3428', 0, 0, -0.005));
  for (const x of [-0.17, 0.17, -0.09, 0.09]) {
    const bay = group(x, 0.018, 0);
    bay.add(blk(0.07, 0.07, 0.022, '#4a3428', 0, 0, 0.011));
    bay.add(box(0.06, 0.058, 0.004, shopLight(), 0, 0.037, 0.0225, FLAT));
    for (let k = 1; k < 4; k++) bay.add(box(0.0018, 0.058, 0.005, oak, -0.03 + k * 0.015, 0.037, 0.024, FLAT));
    for (let k = 1; k < 3; k++) bay.add(box(0.06, 0.0018, 0.005, oak, 0, 0.008 + k * 0.019, 0.024, FLAT));
    bay.add(blk(0.078, 0.006, 0.03, oak, 0, 0.07, 0.012));
    shop.add(bay);
  }
  shop.add(P(holed(0.06, 0.1, 0.012, [[0, 0, 0.04, 0.06, 1]]), oak, 0, 0, 0));
  shop.add(box(0.04, 0.08, 0.004, '#2a1d17', 0, 0.04, -0.002, FLAT));
  shop.add(box(0.008, 0.008, 0.004, gilt(), 0.01, 0.045, 0.001, FLAT));
  // the clock over the door: a white dial in a gilt ring on an oak block
  shop.add(blk(0.05, 0.05, 0.016, oak, 0, 0.112, 0.012));
  shop.add(cyl(0.02, 0.02, 0.004, 14, K.white, 0, 0.137, 0.022, { r: [RIGHT, 0, 0], noCast: true }));
  shop.add(P(G.tor(0.02, 0.0025, 3, 14), gilt(), 0, 0.137, 0.024, FLAT));
  shop.add(box(0.002, 0.014, 0.002, K.black, 0, 0.142, 0.026, FLAT));
  shop.add(box(0.01, 0.002, 0.002, K.black, 0.004, 0.137, 0.026, FLAT));
  g.add(shop);
  const knight = live(group(0, 0.137, Z + 0.016));
  knight.add(box(0.006, 0.01, 0.004, '#d9d9e6', 0.026, 0, 0, FLAT), ball(0.003, '#d9d9e6', 0.026, 0.007, 0, FLAT, 4, 3), box(0.012, 0.0012, 0.002, gilt(), 0.031, 0.003, 0, FLAT));
  knight.add(box(0.012, 0.006, 0.004, '#2fb85a', -0.026, 0, 0, FLAT), P(G.cone(0.003, 0.008, 4), '#2fb85a', -0.034, 0.002, 0, { r: [0, 0, RIGHT], noCast: true }), box(0.004, 0.006, 0.0042, '#e4483c', -0.02, 0.005, 0, FLAT));
  g.add(knight);
  // Flowers in buckets on stands either side of the door.
  const blooms = ['#ff6f9a', '#ffd24d', '#b594ff', '#ff8a3c', '#fffaf0', '#e4483c'];
  for (const sx of [-1, 1]) {
    g.add(blk(0.05, 0.026, 0.03, '#7a5a3a', sx * 0.06, 0, Z + 0.03));
    for (let i = 0; i < 3; i++) {
      const x = sx * 0.06 + (i - 1) * 0.016;
      g.add(cyl(0.007, 0.006, 0.012, 6, '#8c9ab3', x, 0.026, Z + 0.03));
      g.add(ball(0.009, blooms[(i + (sx > 0 ? 3 : 0)) % 6], x, 0.045, Z + 0.03, FLAT, 6, 4));
    }
  }

  // Three jettied storeys, each standing a little further out over the street.
  const floors = [[0.11, 0.1, 0.006], [0.21, 0.1, 0.014], [0.31, 0.09, 0.022]];
  floors.forEach(([y, h, out], f) => {
    const front = sideOf(0, 0, Z + out, 0, y);
    front.add(...timberStorey(W + out * 2, h, f === 1 ? [-0.18, 0.18] : [-0.18, -0.105, 0.105, 0.18], { posts: 8 }));
    front.add(blk(W + out * 2 + 0.01, 0.008, out + 0.012, oak, 0, -0.008, -out / 2));
    g.add(front);
    for (const k of [1, 3]) {
      const s = sideOf(0, 0, W / 2 + out * 0.4, k, y);
      s.add(...timberStorey(D, h, [0], { posts: 5 }));
      g.add(s);
    }
    // two oriels on the middle floor
    if (f === 1) {
      for (const x of [-0.06, 0.06]) {
        const oriel = group(x, y + 0.03, Z + out + 0.012);
        oriel.add(blk(0.072, 0.006, 0.026, oak, 0, -0.006, 0));
        oriel.add(box(0.066, 0.05, 0.004, K.window, 0, 0.025, 0.011, FLAT));
        for (let k = 1; k < 4; k++) oriel.add(box(0.0018, 0.05, 0.005, oak, -0.033 + k * 0.0165, 0.025, 0.013, FLAT));
        oriel.add(box(0.066, 0.0018, 0.005, oak, 0, 0.025, 0.013, FLAT));
        for (const sx of [-1, 1]) oriel.add(box(0.004, 0.05, 0.026, oak, sx * 0.034, 0.025, 0));
        oriel.add(blk(0.076, 0.006, 0.03, oak, 0, 0.05, 0));
        g.add(oriel);
      }
    }
  });
  const back = sideOf(0, 0, Z, 2, 0.11);
  back.add(...timberStorey(W, 0.29, [-0.17, 0, 0.17], { posts: 6, braces: false }));
  g.add(back);

  // The roof: a ridge along X, and three gables to the street with bargeboards and finials.
  const roofY = 0.4;
  g.add(P(ridgeRoof(D + 0.05, W + 0.05, 0.15), tile, 0, roofY, 0, { r: [0, RIGHT, 0] }));
  for (const x of [-0.16, 0, 0.16]) {
    const gw = 0.13;
    const gh = 0.13;
    g.add(P(ridgeRoof(gw + 0.02, 0.17, gh + 0.008), tile, x, roofY, Z + 0.046 - 0.085));
    const face = group(x, roofY, Z + 0.046);
    face.add(P(holed(gw, 0.001, 0.008, [], [[0, gh]]), K.plaster, 0, 0, -0.008));
    face.add(box(0.034, 0.036, 0.004, K.window, 0, 0.036, 0.0005, FLAT));
    face.add(box(0.0018, 0.036, 0.005, oak, 0, 0.036, 0.002, FLAT));
    face.add(box(0.006, gh * 0.4, 0.005, oak, 0, gh * 0.72, 0.001, FLAT));
    face.add(beam([-gw / 2 + 0.01, 0.006, 0.001], [-0.017, 0.054, 0.001], 0.006, oak, FLAT), beam([gw / 2 - 0.01, 0.006, 0.001], [0.017, 0.054, 0.001], 0.006, oak, FLAT));
    face.add(box(gw * 0.8, 0.006, 0.005, oak, 0, 0.06, 0.001, FLAT));
    // the carved bargeboards and the finial
    for (const sx of [-1, 1]) face.add(beam([sx * (gw / 2 + 0.01), -0.004, 0.006], [0, gh + 0.008, 0.006], 0.01, oak, FLAT));
    face.add(cyl(0.003, 0.003, 0.03, 4, oak, 0, gh, 0.006, FLAT));
    face.add(ball(0.005, gilt(), 0, gh + 0.032, 0.006, FLAT, 5, 3));
    g.add(face);
  }
  // Chimneys: clusters of twisted brick shafts.
  for (const [x, z] of [[-0.21, -0.05], [0.215, -0.06]]) {
    g.add(blk(0.05, 0.13, 0.03, '#b0553c', x, roofY + 0.02, z));
    for (const dx of [-0.013, 0.013]) {
      g.add(P(G.cyl(0.009, 0.009, 0.06, 6), '#c8643f', x + dx, roofY + 0.18, z, { r: [0, 0.4, 0] }));
      g.add(P(G.cyl(0.0092, 0.0092, 0.06, 6), '#b0553c', x + dx, roofY + 0.18, z, { r: [0, 0.4 + Math.PI / 6, 0] }));
      g.add(cyl(0.012, 0.012, 0.008, 6, '#a64f33', x + dx, roofY + 0.21, z));
    }
  }
  // The gilt ship on the ridge.
  const ship = group(0.06, roofY + 0.14, 0);
  ship.add(cyl(0.003, 0.003, 0.06, 4, K.iron, 0, 0, 0, FLAT));
  const hull = live(group(0, 0.07, 0));
  hull.add(box(0.06, 0.012, 0.012, gilt(), 0, 0, 0), box(0.018, 0.01, 0.012, gilt(), -0.03, 0.008, 0, FLAT), box(0.01, 0.006, 0.012, gilt(), 0.032, 0.006, 0, FLAT));
  for (const [x, h] of [[-0.016, 0.05], [0.006, 0.062], [0.024, 0.04]]) {
    hull.add(box(0.002, h, 0.002, gilt(), x, h / 2, 0, FLAT));
    hull.add(box(0.018, h * 0.32, 0.002, gilt(), x, h * 0.5, 0, FLAT), box(0.013, h * 0.24, 0.002, gilt(), x, h * 0.83, 0, FLAT));
  }
  ship.add(hull);
  g.add(ship);
  g.userData.tick = (env) => {
    knight.rotation.z = -env.t * 0.9;
    hull.rotation.y = Math.sin(env.t * 0.3) * 0.4;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ R: the British Museum

/** An Ionic column standing on y: a base, a fluted-looking shaft of few sides, a capital with its two scrolls. */
function ionic(h, r, color, shade, x = 0, y = 0, z = 0) {
  const shaft = turned([[0, 0], [mm(r * 1.5), 0], [mm(r * 1.5), mm(h * 0.03)], [r, mm(h * 0.07)], [mm(r * 0.86), mm(h * 0.9)], [mm(r * 1.08), mm(h * 0.92)], [0, mm(h * 0.92)]], 6);
  return [
    P(shaft, color, x, y, z),
    box(r * 3, h * 0.04, r * 1.9, color, x, y + h * 0.94, z),
    ...[-1, 1].map((s) => P(G.cyl(mm(r * 0.62), mm(r * 0.62), mm(r * 2), 4), shade, x + s * r * 1.35, y + h * 0.93, z, { r: [RIGHT, 0, 0], noCast: true })),
    box(r * 3.4, h * 0.03, r * 3.4, color, x, y + h * 0.985, z),
  ];
}

/** The glass roof of the Great Court as one surface: from a w x d rectangle at y0 up to a ring of radius r at y1. */
function courtRoof(w, d, r, y0, y1, tint) {
  return geo(`wzCourtRoof|${w}|${d}|${r}|${y0}|${y1}|${tint}`, () => {
    const N = 40;
    const M = 5;
    const at = (i, j) => {
      const a = (i / N) * TAU;
      const cx = Math.cos(a);
      const cz = Math.sin(a);
      const k = Math.min(w / 2 / Math.max(Math.abs(cx), 1e-6), d / 2 / Math.max(Math.abs(cz), 1e-6));
      const u = j / M;
      const x = lerp(cx * k, cx * r, u);
      const z = lerp(cz * k, cz * r, u);
      return [x, y0 + (y1 - y0) * Math.sin((u * Math.PI) / 2), z];
    };
    const pos = [];
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < M; j++) {
        const a = at(i, j);
        const b = at(i + 1, j);
        const c = at(i + 1, j + 1);
        const e = at(i, j + 1);
        // the two triangles of each pane alternate in tint, which draws the diagonal grid
        // panes in a checker of two tints
        if ((i + j) % 2 === tint) pos.push(...a, ...e, ...c, ...a, ...c, ...b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  });
}

/**
 * The British Museum, its front to +z: the long Ionic colonnade with the portico and its pediment
 * of figures in the middle, the two wings that come forward round the forecourt with pediments of
 * their own, banners between the columns, and behind the front range the Great Court under its
 * glass roof, the round Reading Room in the middle of it. The origin is the Reading Room's centre;
 * the front steps reach z = 0.56, the wings z = 0.7; 1.6 wide, from z = -0.47.
 */
export function wzBritishMuseum() {
  const g = group();
  const stone = K.stone;
  const shade = K.stoneShade;
  const RH = 0.25; // height of the ranges
  const roofLead = '#b4bccc';
  // The four ranges round the court.
  const ranges = [
    // [x, z, w, d]
    [0, 0.36, 0.96, 0.13], [0, -0.39, 0.96, 0.15], [-0.53, -0.015, 0.14, 0.9], [0.53, -0.015, 0.14, 0.9],
  ];
  for (const [x, z, w, d] of ranges) {
    g.add(blk(w, RH, d, stone, x, 0, z));
    g.add(blk(w + 0.012, 0.012, d + 0.012, shade, x, RH, z));
    g.add(P(frustum(w - 0.01, d - 0.01, Math.max(0.02, w - 0.07), Math.max(0.02, d - 0.07), 0.022), roofLead, x, RH + 0.012, z));
  }
  // The outer walls of the side ranges and the back: rows of windows.
  for (const sx of [-1, 1]) {
    const s = sideOf(sx * 0.53, -0.18, 0.07 + 0.001, sx > 0 ? 1 : 3);
    s.add(...skin(0.56, RH, openings(0.56, 7, 2, 0.05, 0.1), stone));
    g.add(s);
  }
  const north = sideOf(0, -0.39, 0.076, 2);
  north.add(...skin(0.96, RH, openings(0.96, 11, 2, 0.05, 0.1), shade));
  g.add(north);

  // The front range's wall behind the colonnade, with its tall windows and the great door.
  const FZ = 0.36 + 0.065;
  const wall = sideOf(0, 0, FZ, 0);
  wall.add(...skin(0.96, RH, [[0, 0.03, 0.06, 0.12, 0], ...bays(9, 0.1, (x) => (Math.abs(x) < 0.01 ? [] : [[x, 0.06, 0.036, 0.1, 0]]))], stone, { dark: K.night }));
  g.add(wall);
  // The colonnade: a podium, the columns, the entablature with its frieze and cornice.
  const CZ = FZ + 0.045;
  const ch = 0.19;
  g.add(blk(0.98, 0.03, 0.1, shade, 0, 0, FZ + 0.03));
  for (let i = 0; i < 4; i++) g.add(blk(0.3, 0.008, 0.016, stone, 0, i * 0.008, FZ + 0.08 + 0.07 - i * 0.016));
  const colX = [-0.44, -0.37, -0.3, -0.23, 0.23, 0.3, 0.37, 0.44];
  const portX = [-0.175, -0.125, -0.075, -0.025, 0.025, 0.075, 0.125, 0.175];
  for (const x of colX) g.add(...ionic(ch, 0.011, stone, shade, x, 0.03, CZ));
  for (const x of portX) g.add(...ionic(ch, 0.012, stone, shade, x, 0.03, CZ + 0.07));
  g.add(blk(0.98, 0.028, 0.06, stone, 0, 0.03 + ch, CZ - 0.005));
  g.add(blk(0.99, 0.008, 0.07, shade, 0, 0.03 + ch + 0.028, CZ - 0.005));
  // the portico, standing forward: its own podium, entablature and the pediment of figures
  const PZ = CZ + 0.07;
  g.add(blk(0.42, 0.03, 0.12, shade, 0, 0, PZ - 0.03));
  g.add(blk(0.41, 0.028, 0.11, stone, 0, 0.03 + ch, PZ - 0.035));
  g.add(blk(0.42, 0.008, 0.12, shade, 0, 0.03 + ch + 0.028, PZ - 0.035));
  const peak = 0.07;
  const pedY = 0.03 + ch + 0.036;
  g.add(P(ridgeRoof(0.41, 0.12, peak), shade, 0, pedY, PZ - 0.04));
  g.add(P(ridgeRoof(0.43, 0.11, peak + 0.008), roofLead, 0, pedY + 0.004, PZ - 0.05));
  // the raking cornices and the cornice under the tympanum, its sculpted figures standing and reclining
  g.add(box(0.42, 0.008, 0.012, stone, 0, pedY + 0.002, PZ + 0.022));
  for (const sx of [-1, 1]) g.add(beam([sx * 0.214, pedY + 0.004, PZ + 0.024], [0, pedY + peak + 0.008, PZ + 0.024], 0.01, stone));
  const figure = (x, h, lie = 0) => {
    const f = group(x, pedY + 0.006, PZ + 0.022);
    f.add(cyl(0.006, 0.008, h * 0.7, 5, K.carved, 0, 0, 0), ball(0.0055, K.carved, 0, h * 0.82, 0, FLAT, 5, 3));
    f.rotation.z = lie;
    return f;
  };
  for (const [x, h, lie] of [[0, 0.05, 0], [-0.03, 0.042, 0], [0.03, 0.042, 0], [-0.06, 0.032, 0.25], [0.06, 0.032, -0.25], [-0.1, 0.022, 1.2], [0.1, 0.022, -1.2], [-0.135, 0.014, 1.4], [0.135, 0.014, -1.4]]) {
    g.add(figure(x, h, lie));
  }
  // acroteria on the ends and the peak
  for (const [x, y] of [[0, pedY + peak + 0.012], [-0.205, pedY + 0.006], [0.205, pedY + 0.006]]) g.add(P(G.cone(0.012, 0.024, 4), stone, x, y + 0.012, PZ + 0.018));
  // the banners hanging between the outer columns of the portico
  for (const [x, c] of [[-0.15, '#c8232c'], [0.15, '#27376b']]) {
    g.add(box(0.03, 0.12, 0.003, c, x, 0.03 + ch - 0.07, PZ - 0.012, FLAT));
    g.add(box(0.03, 0.012, 0.0035, K.gold, x, 0.03 + ch - 0.1, PZ - 0.012, FLAT));
    g.add(box(0.006, 0.006, 0.0035, K.white, x, 0.03 + ch - 0.05, PZ - 0.012, FLAT));
    g.add(box(0.036, 0.003, 0.004, K.iron, x, 0.03 + ch - 0.008, PZ - 0.012, FLAT));
  }
  // the steps up to the portico
  for (let i = 0; i < 4; i++) g.add(blk(0.46 - i * 0.01, 0.0075, 0.03, i % 2 ? stone : shade, 0, i * 0.0075, PZ + 0.07 - i * 0.012));

  // The wings, forward round the forecourt: pilasters along their inner sides, a pediment on each end.
  for (const sx of [-1, 1]) {
    const x = sx * 0.64;
    g.add(blk(0.22, RH - 0.02, 0.34, stone, x, 0, 0.52));
    g.add(blk(0.232, 0.012, 0.352, shade, x, RH - 0.02, 0.52));
    g.add(P(ridgeRoof(0.22, 0.34, 0.05), roofLead, x, RH - 0.008, 0.52));
    const inner = sideOf(x, 0.52, 0.11 + 0.001, sx > 0 ? 3 : 1);
    inner.add(...skin(0.34, RH - 0.02, bays(4, 0.075, (bx) => [[bx, 0.06, 0.03, 0.1, 0]]), stone));
    for (const px of [-0.15, -0.075, 0, 0.075, 0.15]) inner.add(blk(0.014, RH - 0.06, 0.01, shade, px + 0.0375 * 0, 0.03, 0.005));
    inner.add(box(0.34, 0.02, 0.016, stone, 0, RH - 0.035, 0.008));
    g.add(inner);
    const outer = sideOf(x, 0.52, 0.11 + 0.001, sx > 0 ? 1 : 3);
    outer.add(...skin(0.34, RH - 0.02, bays(4, 0.075, (bx) => [[bx, 0.06, 0.03, 0.1, 0]]), shade));
    g.add(outer);
    const end = sideOf(x, 0.52, 0.17 + 0.001, 0);
    end.add(...skin(0.22, RH - 0.02, [[0, 0.06, 0.04, 0.1, 1]], stone));
    for (const px of [-0.09, -0.03, 0.03, 0.09]) end.add(...ionic(RH - 0.05, 0.009, stone, shade, px, 0.012, 0.018));
    end.add(blk(0.23, 0.012, 0.03, shade, 0, 0, 0.018));
    end.add(blk(0.224, 0.02, 0.034, stone, 0, RH - 0.038, 0.016));
    end.add(P(holed(0.23, 0.001, 0.034, [], [[0, 0.05]]), stone, 0, RH - 0.018, 0));
    end.add(P(holed(0.19, 0.001, 0.004, [], [[0, 0.038]]), shade, 0, RH - 0.014, 0.034));
    end.add(...[-1, 1].map((s) => beam([s * 0.118, RH - 0.018, 0.03], [0, RH + 0.034, 0.03], 0.008, stone, FLAT)));
    g.add(end);
  }

  // The Great Court: its floor, the Reading Room drum, and the glass roof from the ranges to the drum.
  const CW = 0.92;
  const CD = 0.62;
  g.add(blk(CW, 0.01, CD, '#f1e9da', 0, 0, -0.015));
  g.add(cyl(0.16, 0.16, RH + 0.05, 20, K.carved, 0, 0, -0.015));
  g.add(cyl(0.168, 0.168, 0.01, 20, shade, 0, RH + 0.05, -0.015));
  g.add(cyl(0.15, 0.155, 0.03, 20, K.carved, 0, RH + 0.06, -0.015));
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU;
    g.add(box(0.016, 0.018, 0.004, K.window, Math.sin(a) * 0.152, RH + 0.075, -0.015 + Math.cos(a) * 0.152, { r: [0, a, 0], noCast: true }));
  }
  g.add(cyl(0.155, 0.155, 0.006, 20, shade, 0, RH + 0.09, -0.015));
  g.add(P(G.dome(0.148, 20, 5), '#c3cfe0', 0, RH + 0.094, -0.015, { s: [1, 0.36, 1] }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const pts = [0, 1, 2, 3, 4].map((k) => {
      const e = (k / 4) * (Math.PI / 2) * 0.86;
      return [Math.sin(a) * Math.cos(e) * 0.149, RH + 0.094 + Math.sin(e) * 0.149 * 0.36 + 0.001, -0.015 + Math.cos(a) * Math.cos(e) * 0.149];
    });
    g.add(P(bar(pts, 0.0025, { sides: 3, seg: 7 }), K.white, 0, 0, 0, FLAT));
  }
  g.add(cyl(0.03, 0.034, 0.02, 10, K.carved, 0, RH + 0.14, -0.015));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    g.add(box(0.008, 0.012, 0.002, K.window, Math.sin(a) * 0.033, RH + 0.151, -0.015 + Math.cos(a) * 0.033, { r: [0, a, 0], noCast: true }));
  }
  g.add(P(G.dome(0.034, 10, 3), K.copper, 0, RH + 0.16, -0.015));
  g.add(ball(0.006, gilt(), 0, RH + 0.198, -0.015, FLAT, 5, 3));
  // the Reading Room's portals at the four points, seen through the glass
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    g.add(box(0.04, 0.08, 0.02, K.night, Math.sin(a) * 0.155, 0.04 + 0.01, -0.015 + Math.cos(a) * 0.155, { r: [0, a, 0], noCast: true }));
  }
  for (const tint of [0, 1]) {
    g.add(P(courtRoof(CW, CD, 0.165, RH + 0.035, RH + 0.062, tint), tint ? '#c8eef7' : '#b2e4f1', 0, 0, -0.015, FLAT));
  }
  // the white ribs over the glass: every fourth one from the corners in
  const ribs = 20;
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * TAU + 0.02;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    const k = Math.min(CW / 2 / Math.max(Math.abs(cx), 1e-6), CD / 2 / Math.max(Math.abs(cz), 1e-6));
    const p0 = [cx * k, RH + 0.037, cz * k - 0.015];
    const pm = [lerp(cx * k, cx * 0.165, 0.5), RH + 0.037 + 0.027 * Math.sin(Math.PI / 4) + 0.002, lerp(cz * k, cz * 0.165, 0.5) - 0.015];
    const p1 = [cx * 0.168, RH + 0.062, cz * 0.168 - 0.015];
    g.add(beam(p0, pm, 0.0035, K.white, FLAT), beam(pm, p1, 0.0035, K.white, FLAT));
  }
  // Pigeons on the pediment's peak and a flag on the roof.
  g.add(cyl(0.003, 0.003, 0.12, 4, K.white, 0.3, RH + 0.04, -0.39, FLAT));
  const flag = live(group(0.3, RH + 0.15, -0.39));
  // the Union flag: the blue field, the white and red saltires, the white-bordered red cross
  const FA = Math.atan2(0.035, 0.06);
  flag.add(box(0.06, 0.035, 0.003, K.navy, 0.031, 0, 0, FLAT));
  for (const sa of [-1, 1]) {
    flag.add(box(0.062, 0.007, 0.0034, K.white, 0.031, 0, 0, { r: [0, 0, sa * FA], noCast: true }));
    flag.add(box(0.062, 0.0025, 0.0037, '#c8232c', 0.031, sa * 0.0012, 0, { r: [0, 0, sa * FA], noCast: true }));
  }
  flag.add(box(0.06, 0.012, 0.004, K.white, 0.031, 0, 0, FLAT), box(0.012, 0.035, 0.004, K.white, 0.031, 0, 0, FLAT));
  flag.add(box(0.06, 0.007, 0.0044, '#c8232c', 0.031, 0, 0, FLAT), box(0.007, 0.035, 0.0044, '#c8232c', 0.031, 0, 0, FLAT));
  g.add(flag);
  g.userData.tick = (env) => {
    flag.rotation.y = Math.sin(env.t * 1.7) * 0.25;
  };
  return g;
}

/** Holes for `cols` x `rows` windows on a wall `w` wide, from y0 every `pitch`. */
function openings(w, cols, rows, y0, pitch, wide = 0.028, tall = 0.06) {
  return bays(cols, (w - 0.06) / (cols - 1), (x) => Array.from({ length: rows }, (_, r) => [x, mm(y0 + r * pitch), wide, tall, r === 0 ? 1 : 0]));
}

// ================================================================ B: King's Cross & St Pancras

/** A pointed arch outline (a shed's section) w wide, rising to `h`, as [x, y] points from the right foot round to the left. */
function pointedArch(w, h, n = 8) {
  const r = w * 0.8;
  const pts = [];
  // two arcs of radius r whose centres stand inside the opposite feet
  const peakY = h;
  const springY = h - Math.sqrt(r * r - (r - w / 2) ** 2);
  for (let i = 0; i <= n; i++) {
    const a = Math.acos((r - w / 2) / r) * (i / n);
    pts.push([w / 2 - r + r * Math.cos(a), springY + r * Math.sin(a)]);
  }
  for (let i = n - 1; i >= 0; i--) {
    const a = Math.acos((r - w / 2) / r) * (i / n);
    pts.push([-(w / 2 - r + r * Math.cos(a)), springY + r * Math.sin(a)]);
  }
  pts[n] = [0, peakY];
  return pts;
}

/** The shell of a vault along Z: the band between the arch `pts` and the same arch `t` inside it, `len` long, from point index i0 to i1. */
function vault(pts, t, len, i0, i1) {
  return geo(`wzVault|${JSON.stringify(pts)}|${t}|${len}|${i0}|${i1}`, () => {
    const s = new THREE.Shape();
    const part = pts.slice(i0, i1 + 1);
    const inner = part.map(([x, y]) => {
      const k = 1 - t / Math.max(0.05, Math.hypot(x, y));
      return [x * k, y - t * 0.6];
    });
    s.moveTo(part[0][0], part[0][1]);
    for (const [x, y] of part.slice(1)) s.lineTo(x, y);
    for (const [x, y] of inner.reverse()) s.lineTo(x, y);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    return g;
  });
}

/**
 * St Pancras: the red Gothic hotel along its front (+z), five storeys of pointed windows banded
 * with stone, steep slate roofs crowded with dormers, a carriage arch in the middle, a low tower
 * at the west end and the great clock tower at the east, its spire ringed with pinnacles; and
 * behind it the train shed, one pointed span of sky-blue iron and glass, its end screen glazed,
 * two trains nosing out under it. The origin is the hotel's middle; it is 0.84 wide, 0.14 deep,
 * the shed 0.54 wide and reaching z = -0.66.
 */
export function wzStPancras() {
  const g = group();
  const red = K.red;
  const redShade = K.redShade;
  const stone = K.stone;
  const slate = K.slate;
  const W = 0.84;
  const D = 0.14;
  const H = 0.3;
  const Z = D / 2;
  g.add(blk(W - 0.042, H, D - 0.042, red, 0, 0, 0));
  // The front: pointed windows in five rows, the carriage arch, stone bands and string courses.
  const holes = [];
  const cols = 15;
  for (let c = 0; c < cols; c++) {
    const x = mm(-W / 2 + 0.04 + c * ((W - 0.08) / (cols - 1)));
    if (Math.abs(x + 0.05) < 0.04) continue;
    for (let r = 0; r < 4; r++) holes.push([x, mm(0.025 + r * 0.068), r === 0 ? 0.03 : 0.024, r === 0 ? 0.03 : 0.028, 3]);
  }
  holes.push([-0.05, 0, 0.07, 0.07, 3]);
  const front = sideOf(0, 0, Z, 0);
  front.add(...skin(W, H, holes, red, { dark: K.night }));
  for (const y of [0.068, 0.136, 0.204, 0.272]) front.add(box(W + 0.004, 0.006, 0.01, stone, 0, y - 0.004, 0.002, FLAT));
  front.add(box(W + 0.006, 0.012, 0.014, stone, 0, H - 0.006, 0.002));
  // stone shafts between the bays of the ground floor, and the arch's moulding
  for (let c = 0; c < cols; c += 2) front.add(blk(0.008, 0.064, 0.008, stone, -W / 2 + 0.04 + (c + 0.5) * ((W - 0.08) / (cols - 1)), 0, 0.004));
  front.add(P(bar(pointedArch(0.084, 0.118, 5).map(([x, y]) => [x - 0.05, y, 0.004]), 0.005, { sides: 4 }), stone, 0, 0, 0, FLAT));
  g.add(front);
  for (const k of [1, 3]) {
    const s = sideOf(0, 0, W / 2, k);
    s.add(...skin(D, H, [0, 1, 2, 3].map((r) => [0, mm(0.025 + r * 0.068), 0.024, 0.028, 3]), red, { dark: K.night }));
    g.add(s);
  }
  // The roofs: a steep run of slate with a ridge of iron cresting, gabled dormers, chimneys.
  g.add(P(ridgeRoof(D + 0.02, W + 0.01, 0.13, 0.03), slate, 0, H, 0, { r: [0, RIGHT, 0] }));
  g.add(box(W - 0.08, 0.006, 0.004, K.iron, 0, H + 0.133, 0, FLAT));
  for (let i = 0; i < 18; i++) g.add(P(G.cone(0.004, 0.014, 4), K.iron, -W / 2 + 0.06 + i * ((W - 0.12) / 17), H + 0.14, 0, FLAT));
  for (const x of [-0.35, -0.19, 0.04, 0.22]) {
    const dm = group(x, H, Z - 0.012);
    dm.add(blk(0.036, 0.05, 0.03, red, 0, 0, 0));
    dm.add(P(ridgeRoof(0.044, 0.034, 0.03), slate, 0, 0.05, 0));
    dm.add(P(holed(0.036, 0.05, 0.004, [[0, 0.01, 0.016, 0.018, 3]], [[0, 0.07]]), stone, 0, 0, 0.015));
    dm.add(box(0.016, 0.03, 0.002, K.night, 0, 0.022, 0.014, FLAT));
    dm.add(cyl(0.002, 0.002, 0.02, 4, K.iron, 0, 0.07, 0.006, FLAT));
    g.add(dm);
  }
  for (const x of [-0.3, -0.12, 0.2]) {
    g.add(blk(0.024, 0.1, 0.05, redShade, x, H + 0.06, -0.02));
    g.add(blk(0.03, 0.008, 0.056, stone, x, H + 0.16, -0.02));
  }
  // tall Gothic gables breaking the roof line, each with a rose window and pinnacles beside it
  for (const x of [-0.27, 0.13]) {
    const gb = group(x, H, Z - 0.004);
    gb.add(P(holed(0.1, 0.03, 0.012, [[0, 0.038, 0.04, 0, 2]], [[0, 0.13]]), red, 0, 0, -0.01));
    gb.add(cyl(0.021, 0.021, 0.003, 12, K.night, 0, 0.058, -0.009, { r: [RIGHT, 0, 0], noCast: true }));
    for (const a of [0, 1.05, 2.1]) gb.add(box(0.042, 0.003, 0.004, stone, 0, 0.058, -0.004, { r: [0, 0, a], noCast: true }));
    gb.add(P(ridgeRoof(0.104, 0.1, 0.104), slate, 0, 0.028, -0.06));
    for (const sx of [-1, 1]) {
      gb.add(beam([sx * 0.054, 0.028, 0.004], [0, 0.132, 0.004], 0.008, stone, FLAT));
      gb.add(blk(0.012, 0.06, 0.012, stone, sx * 0.058, 0, -0.004));
      gb.add(P(G.cone(0.009, 0.04, 4), slate, sx * 0.058, 0.08, -0.004, { r: [0, Math.PI / 4, 0] }));
    }
    gb.add(P(G.cone(0.007, 0.03, 4), stone, 0, 0.145, 0, { r: [0, Math.PI / 4, 0] }));
    g.add(gb);
  }
  // the middle pavilion over the carriage arch: taller, with a steep hipped roof and a lantern
  g.add(blk(0.12, 0.06, D + 0.016, red, -0.05, H, 0));
  g.add(box(0.124, 0.008, D + 0.02, stone, -0.05, H + 0.004, 0, FLAT));
  g.add(P(frustum(0.13, D + 0.024, 0.03, 0.04, 0.12), slate, -0.05, H + 0.06, 0));
  g.add(P(holed(0.12, 0.06, 0.006, [[-0.03, 0.012, 0.022, 0.026, 3], [0.03, 0.012, 0.022, 0.026, 3]]), red, -0.05, H, Z + 0.008));
  g.add(box(0.11, 0.05, 0.003, K.night, -0.05, H + 0.03, Z + 0.006, FLAT));
  g.add(cyl(0.003, 0.004, 0.05, 4, K.iron, -0.05, H + 0.18, 0, FLAT));
  g.add(ball(0.006, gilt(), -0.05, H + 0.235, 0, FLAT, 5, 3));

  // The low west tower: a square shaft to a pyramid with lucarnes.
  const WX = -W / 2 + 0.05;
  g.add(blk(0.076, H + 0.12, 0.076, red, WX, 0, 0.01));
  g.add(blk(0.1, H + 0.02, 0.1, red, WX, 0, 0.01));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(WX, 0.01, 0.05, k, H + 0.02);
    s.add(...skin(0.1, 0.1, [[-0.02, 0.02, 0.018, 0.04, 3], [0.02, 0.02, 0.018, 0.04, 3]], red, { dark: K.night }));
    g.add(s);
  }
  g.add(blk(0.112, 0.01, 0.112, stone, WX, H + 0.12, 0.01));
  g.add(P(G.cone(0.08, 0.16, 4), slate, WX, H + 0.21, 0.01, { r: [0, Math.PI / 4, 0] }));
  g.add(ball(0.007, gilt(), WX, H + 0.295, 0.01, FLAT, 5, 3));

  // The clock tower at the east end: the shaft, the clock stage with four faces, the spire and pinnacles.
  const TX = 0.31;
  const TZ = 0.01;
  const TW = 0.11;
  g.add(blk(TW - 0.024, 0.58, TW - 0.024, red, TX, 0, TZ));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(TX, TZ, TW / 2, k, H + 0.01);
    s.add(...skin(TW, 0.15, [[-0.024, 0.02, 0.02, 0.06, 3], [0.024, 0.02, 0.02, 0.06, 3]], red, { dark: K.night }));
    s.add(box(TW + 0.006, 0.008, 0.012, stone, 0, 0.004, 0.002, FLAT));
    g.add(s);
    const c = sideOf(TX, TZ, TW / 2 + 0.006, k, 0.58);
    c.add(blk(TW + 0.024, 0.11, 0.012, stone, 0, 0, -0.006));
    c.add(cyl(0.036, 0.036, 0.006, 16, K.white, 0, 0.055, 0.002, { r: [RIGHT, 0, 0], noCast: true }));
    c.add(P(G.tor(0.036, 0.004, 3, 16), gilt(), 0, 0.055, 0.004, FLAT));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      c.add(box(0.003, 0.007, 0.002, K.black, Math.sin(a) * 0.029, 0.055 + Math.cos(a) * 0.029, 0.006, { r: [0, 0, -a], noCast: true }));
    }
    c.add(P(holed(TW + 0.024, 0.001, 0.008, [], [[0, 0.05]]), stone, 0, 0.11, -0.004));
    g.add(c);
  }
  g.add(blk(TW + 0.024, 0.11, TW + 0.024, stone, TX, 0.58, TZ));
  // the clock hands, one pair per face, moving together
  const hands = [];
  for (let k = 0; k < 4; k++) {
    const a = k * RIGHT;
    const face = group(TX + Math.sin(a) * (TW / 2 + 0.013), 0.635, TZ + Math.cos(a) * (TW / 2 + 0.013));
    face.rotation.y = a;
    const hour = live(group(0, 0, 0.004));
    hour.add(box(0.004, 0.018, 0.002, K.black, 0, 0.008, 0, FLAT));
    const minute = live(group(0, 0, 0.006));
    minute.add(box(0.003, 0.027, 0.002, K.black, 0, 0.012, 0, FLAT));
    face.add(hour, minute);
    g.add(face);
    hands.push([hour, minute]);
  }
  // the spire: a tall slate pyramid, lucarnes on its faces, pinnacles on the corners, a gilt vane
  g.add(P(G.cone(0.088, 0.3, 4), slate, TX, 0.69 + 0.15 + 0.04, TZ, { r: [0, Math.PI / 4, 0] }));
  g.add(P(G.cone(0.03, 0.06, 4), redShade, TX, 0.69 + 0.03, TZ, { r: [0, Math.PI / 4, 0] }));
  for (let k = 0; k < 4; k++) {
    const a = k * RIGHT;
    const l = group(TX + Math.sin(a) * 0.044, 0.73, TZ + Math.cos(a) * 0.044);
    l.rotation.y = a;
    l.add(blk(0.03, 0.04, 0.02, stone, 0, 0, 0));
    l.add(P(holed(0.03, 0.04, 0.004, [[0, 0.008, 0.014, 0.016, 3]], [[0, 0.06]]), stone, 0, 0, 0.01));
    l.add(box(0.014, 0.02, 0.002, K.night, 0, 0.018, 0.009, FLAT));
    g.add(l);
  }
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const px = TX + dx * (TW / 2 + 0.008);
    const pz = TZ + dz * (TW / 2 + 0.008);
    g.add(blk(0.018, 0.05, 0.018, stone, px, 0.69, pz));
    g.add(P(G.cone(0.013, 0.08, 4), slate, px, 0.78, pz, { r: [0, Math.PI / 4, 0] }));
    g.add(ball(0.004, gilt(), px, 0.822, pz, FLAT, 4, 3));
  }
  g.add(cyl(0.002, 0.003, 0.06, 4, K.iron, TX, 1.03, TZ, FLAT));
  g.add(ball(0.006, gilt(), TX, 1.065, TZ, FLAT, 5, 3));
  g.add(box(0.03, 0.012, 0.002, gilt(), TX + 0.01, 1.05, TZ, FLAT));

  // The train shed behind: a brick foot each side, the pointed vault of slate below and glass
  // above, sky-blue ribs, the glazed screen at the north end, two trains nosing out.
  const SW = 0.54;
  const SH = 0.36;
  const SL = 0.58;
  const SZ = -Z - SL / 2 + 0.01;
  const arch = pointedArch(SW, SH, 8);
  for (const sx of [-1, 1]) {
    g.add(blk(0.03, 0.05, SL, red, sx * (SW / 2 - 0.005), 0, SZ));
    const side = sideOf(sx * (SW / 2 - 0.005), SZ, 0.015, sx > 0 ? 1 : 3);
    side.add(...skin(SL, 0.05, bays(8, 0.07, (x) => [[x, 0.008, 0.03, 0.022, 1]]), red, { dark: K.night, t: 0.006 }));
    g.add(side);
  }
  const glassShed = '#bfe6f2';
  g.add(P(vault(arch, 0.012, SL, 0, 4), '#7d8db0', 0, 0.05, SZ));
  g.add(P(vault(arch, 0.012, SL, 12, 16), '#7d8db0', 0, 0.05, SZ));
  g.add(P(vault(arch, 0.012, SL, 4, 12), glassShed, 0, 0.05, SZ, FLAT));
  // the ribs over it, every so often, and the ridge
  for (let i = 0; i < 7; i++) {
    const z = SZ - SL / 2 + 0.02 + i * ((SL - 0.04) / 6);
    g.add(P(bar(arch.map(([x, y]) => [x * 1.005, y + 0.003, 0]), 0.004, { sides: 3, seg: 14 }), '#7fb2e5', 0, 0.05, z, FLAT));
  }
  for (const k of [4, 12]) g.add(box(0.006, 0.006, SL, '#7fb2e5', arch[k][0], 0.05 + arch[k][1] + 0.004, SZ, FLAT));
  // the north screen: glass in a blue frame, mullions and a transom
  const endZ = SZ - SL / 2;
  const screen = new THREE.Shape();
  screen.moveTo(arch[0][0], arch[0][1]);
  for (const [x, y] of arch.slice(1)) screen.lineTo(x, y);
  screen.closePath();
  g.add(P(geo(`wzScreen|${SW}|${SH}`, () => new THREE.ShapeGeometry(screen)), glassShed, 0, 0.05, endZ + 0.004, FLAT));
  g.add(P(geo(`wzScreenBack|${SW}|${SH}`, () => new THREE.ShapeGeometry(screen).rotateY(Math.PI)), glassShed, 0, 0.05, endZ + 0.003, FLAT));
  g.add(P(bar(arch.map(([x, y]) => [x, y, 0]), 0.005, { sides: 4, seg: 20 }), '#7fb2e5', 0, 0.05, endZ + 0.002, FLAT));
  for (const x of [-0.18, -0.09, 0, 0.09, 0.18]) {
    const top = SH * Math.sqrt(Math.max(0, 1 - (x / (SW / 2)) ** 2)) * 0.97;
    g.add(box(0.004, top, 0.004, '#7fb2e5', x, 0.05 + top / 2, endZ + 0.002, FLAT));
  }
  g.add(box(SW - 0.02, 0.004, 0.004, '#7fb2e5', 0, 0.05 + 0.12, endZ + 0.002, FLAT));
  // two trains nosing out of the north end, under the screen
  for (const [x, c] of [[-0.19, '#ffcb47'], [-0.06, '#fffaf0']]) {
    const t = group(x, 0, endZ);
    t.add(blk(0.058, 0.056, 0.16, K.white, 0, 0.006, 0.05));
    t.add(ball(1, c, 0, 0.034, -0.03, { s: [0.029, 0.028, 0.07] }, 8, 6));
    t.add(box(0.06, 0.03, 0.006, c, 0, 0.02, -0.03));
    t.add(box(0.044, 0.014, 0.03, K.night, 0, 0.05, -0.04, { r: [-0.45, 0, 0], noCast: true }));
    t.add(box(0.06, 0.008, 0.16, '#27376b', 0, 0.03, 0.05, FLAT));
    for (const sx of [-1, 1]) t.add(ball(0.005, warm(), sx * 0.017, 0.024, -0.086, FLAT, 4, 3));
    g.add(t);
  }
  span(g, [[-SW / 2, 0.01, endZ - 0.12]]);
  g.userData.tick = (env) => {
    const minutes = env.t * 0.5;
    for (const [hour, minute] of hands) {
      minute.rotation.z = -(minutes % 60) / 60 * TAU;
      hour.rotation.z = -((minutes / 60 + 4) % 12) / 12 * TAU;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- L: the stone fronts and their windows

const DRESSES = ['#e4483c', '#2f6fd0', '#ff8fb0', '#2fb85a', '#7a5cc9', '#ffcb47', '#2fb8a8', '#f08a3c'];

/**
 * What stands in a shop window 0.07 wide, its floor at y, its glass at z: `kind` 0 a mannequin in
 * a gown, 1 shoes on steps, 2 hats on stands, 3 a little Christmas tree among parcels, 4 a stack of
 * gift boxes, 5 a row of handbags. Returns the meshes.
 */
function display(kind, x, y, z, seed = 0) {
  const c1 = DRESSES[seed % DRESSES.length];
  const c2 = DRESSES[(seed + 3) % DRESSES.length];
  const p = [];
  if (kind === 0) {
    p.push(P(G.cone(0.016, 0.05, 6), c1, x, y + 0.025, z, FLAT), cyl(0.006, 0.008, 0.02, 5, c1, x, y + 0.048, z, FLAT));
    p.push(ball(0.007, '#f4ece0', x, y + 0.074, z, FLAT, 5, 4), cyl(0.0015, 0.0015, 0.004, 3, K.iron, x, y, z, FLAT));
    p.push(P(G.cone(0.01, 0.03, 5), c2, x + 0.024, y + 0.015, z + 0.002, FLAT), ball(0.005, '#f4ece0', x + 0.024, y + 0.036, z + 0.002, FLAT, 5, 3));
  } else if (kind === 1) {
    for (let i = 0; i < 3; i++) {
      p.push(blk(0.06 - i * 0.016, 0.012, 0.012, K.white, x, y + i * 0.012, z - i * 0.004, FLAT));
      p.push(box(0.012, 0.006, 0.006, i % 2 ? c1 : c2, x - 0.008 + i * 0.006, y + i * 0.012 + 0.015, z - i * 0.004, FLAT));
    }
  } else if (kind === 2) {
    for (const [dx, c] of [[-0.02, c1], [0.0, c2], [0.02, K.black]]) {
      p.push(cyl(0.0015, 0.0015, 0.03 + Math.abs(dx) * 0.6, 3, K.iron, x + dx, y, z, FLAT));
      const top = y + 0.03 + Math.abs(dx) * 0.6;
      p.push(cyl(0.011, 0.011, 0.002, 8, c, x + dx, top, z, FLAT), cyl(0.006, 0.007, 0.008, 8, c, x + dx, top, z, FLAT));
    }
  } else if (kind === 3) {
    p.push(P(G.cone(0.02, 0.05, 6), '#2f9b58', x, y + 0.03, z, FLAT), P(G.cone(0.014, 0.03, 6), '#3dbb5a', x, y + 0.055, z, FLAT));
    p.push(P(G.cone(0.006, 0.01, 5), gilt(), x, y + 0.075, z, FLAT));
    for (const [dx, dy, c] of [[-0.012, 0.022, K.pillar], [0.01, 0.034, K.gold], [-0.004, 0.048, K.ironBlue]]) p.push(ball(0.003, c, x + dx, y + dy, z + 0.012, FLAT, 4, 3));
    p.push(blk(0.016, 0.012, 0.012, c1, x - 0.024, y, z + 0.006, FLAT), blk(0.014, 0.01, 0.012, c2, x + 0.024, y, z + 0.006, FLAT));
  } else if (kind === 4) {
    for (const [dx, dy, w, c] of [[-0.012, 0, 0.026, c1], [0.014, 0, 0.022, c2], [0, 0.022, 0.02, K.white], [0.002, 0.04, 0.012, c1]]) {
      p.push(blk(w, w * 0.8, 0.016, c, x + dx, y + dy, z, FLAT), box(0.003, w * 0.8 + 0.001, 0.017, K.gold, x + dx, y + dy + w * 0.4, z, FLAT));
    }
  } else {
    for (const [dx, c] of [[-0.02, c1], [0, K.black], [0.02, c2]]) {
      p.push(blk(0.016, 0.012, 0.008, c, x + dx, y + 0.02, z, FLAT), blk(0.012, 0.02, 0.004, K.white, x + dx, y, z, FLAT));
      p.push(P(G.tor(0.005, 0.0012, 3, 6, Math.PI), c, x + dx, y + 0.032, z, FLAT));
    }
  }
  return p;
}

/** A stone shopfront in XY of `n` windows `pitch` apart, lit behind, each with its own display. Returns the meshes. */
function shopRow(n, pitch, h, seed, { frame = K.stoneShade, fascia = K.stone, x = 0 } = {}) {
  const w = n * pitch;
  const holes = bays(n, pitch, (bx, i) => {
    const arched = (seed + i) % 3 === 0;
    return [[bx, 0.014, mm(pitch * 0.74), mm(h - 0.03 - (arched ? pitch * 0.37 : 0)), arched ? 1 : 0]];
  });
  const p = [P(holed(mm(w), h, 0.01, holes), frame, x, 0, -0.01)];
  p.push(box(w - 0.006, h - 0.006, 0.003, shopLight(), x, h / 2, -0.04, FLAT));
  p.push(box(w - 0.006, 0.003, 0.03, K.white, x, 0.0145, -0.025, FLAT));
  for (let i = 0; i < n; i++) {
    const bx = x + (i - (n - 1) / 2) * pitch;
    p.push(...display((seed * 3 + i * 5) % 6, bx, 0.016, -0.022, seed + i));
    if (i < n - 1) p.push(box(0.006, h, 0.03, frame, bx + pitch / 2, h / 2, -0.024));
  }
  p.push(box(w + 0.004, 0.012, 0.014, fascia, x, h + 0.002, 0.002));
  return p;
}

/**
 * A block of Regent Street's Portland stone: shops of plate glass below, three storeys behind a
 * giant order of pilasters, a cornice and balustrade, a slate mansard with dormers and flags.
 * `corner` +1 or -1 rounds that end into a drum that rises to a cupola, as the four corners of
 * Oxford Circus do. Front to +z, `length` long, 0.16 deep.
 */
export function wzRegentBlock({ length = 0.6, seed = 1, corner = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const L = mm(Math.max(0.3, length));
  const D = 0.16;
  const Z = D / 2;
  const H = 0.34;
  const shopH = 0.1;
  const stone = K.stone;
  const shade = K.stoneShade;
  const R = 0.085;
  const cx = corner ? -corner * R * 0.5 : 0;
  const main = mm(L - (corner ? R : 0));
  g.add(blk(main - 0.036, shopH + 0.02, D - 0.1, stone, cx, 0, -0.03));
  g.add(blk(main - 0.036, H - shopH, D - 0.04, stone, cx, shopH, 0));
  g.add(box(main, 0.006, 0.05, shade, cx, 0.003, Z - 0.03, FLAT));
  // the shops: a run of windows, each different
  const nShops = Math.max(2, Math.round(main / 0.085));
  const front = sideOf(cx, 0, Z, 0);
  front.add(...shopRow(nShops, mm(main / nShops), shopH, seed));
  // the storeys above: windows, pilasters through three floors, bands
  const cols = Math.max(3, Math.round(main / 0.07));
  const pitch = (main - 0.05) / (cols - 1);
  const holes = [];
  for (let c = 0; c < cols; c++) {
    const x = mm(-main / 2 + 0.025 + c * pitch);
    holes.push([x, 0.016, 0.028, 0.048, 0], [x, 0.09, 0.028, 0.042, 0], [x, 0.16, 0.026, 0.034, 1]);
  }
  const up = sideOf(cx, 0, Z, 0, shopH + 0.012);
  up.add(...skin(main, H - shopH - 0.012, holes, stone));
  for (let c = 0; c < cols - 1; c++) up.add(blk(0.012, 0.19, 0.008, shade, -main / 2 + 0.025 + (c + 0.5) * pitch, 0.012, 0.004));
  up.add(box(main + 0.004, 0.008, 0.014, shade, 0, 0.004, 0.004));
  // little iron balconies on the first floor
  for (let c = 0; c < cols; c += 2) up.add(...railingFront(0.04, 0.016, K.iron, -main / 2 + 0.025 + c * pitch, 0.012, 0.012));
  g.add(up);
  for (const k of corner ? [corner > 0 ? 3 : 1] : [1, 3]) {
    const s = sideOf(cx, 0, main / 2, k);
    s.add(...skin(D, H, [[0, 0.03, 0.05, 0.05, 1], [0, 0.13, 0.028, 0.048, 0], [0, 0.2, 0.028, 0.042, 0], [0, 0.27, 0.026, 0.034, 1]], stone));
    g.add(s);
  }
  const back = sideOf(cx, 0, Z, 2);
  back.add(...skin(main, H, bays(Math.max(2, cols - 2), (main - 0.06) / Math.max(1, cols - 3), (x) => [[x, 0.06, 0.026, 0.04, 0], [x, 0.15, 0.026, 0.04, 0], [x, 0.24, 0.026, 0.04, 0]]), shade));
  g.add(back);
  // the cornice, the balustrade, the mansard
  g.add(blk(main + 0.02, 0.012, D + 0.02, shade, cx, H, 0));
  g.add(...balustrade(main - 0.02, stone, { x: cx, y: H + 0.012, z: Z + 0.004, pitch: 0.016 }));
  g.add(P(frustum(main - 0.02, D - 0.02, main - 0.08, D - 0.1, 0.07), K.slate, cx, H + 0.012, -0.005));
  const dormers = Math.max(2, Math.round(main / 0.12));
  for (let i = 0; i < dormers; i++) {
    const x = cx + (i - (dormers - 1) / 2) * ((main - 0.1) / Math.max(1, dormers - 1));
    g.add(blk(0.03, 0.032, 0.03, stone, x, H + 0.02, Z - 0.03));
    g.add(P(ridgeRoof(0.036, 0.032, 0.016), K.slateDark, x, H + 0.052, Z - 0.03));
    g.add(box(0.016, 0.02, 0.003, K.window, x, H + 0.036, Z - 0.0135, FLAT));
  }
  // flags on poles above the cornice, by seed
  const flagN = 1 + Math.floor(Q() * 2);
  for (let i = 0; i < flagN; i++) {
    const x = cx + (i - (flagN - 1) / 2) * main * 0.5;
    g.add(cyl(0.0025, 0.0025, 0.1, 4, K.white, x, H + 0.07, -0.02, FLAT));
    g.add(box(0.04, 0.026, 0.003, DRESSES[Math.floor(Q() * DRESSES.length)], x + 0.021, H + 0.155, -0.02, FLAT));
  }
  if (corner) {
    // the rounded corner: a drum of shops and windows, rising to a cupola
    const dx = corner * (L / 2 - R);
    const drum = group(dx, 0, 0);
    drum.add(cyl(R - 0.006, R - 0.006, H + 0.05, 14, stone, 0, 0, 0));
    for (let i = 0; i < 5; i++) {
      const a = corner * (i / 4) * RIGHT;
      const f = group(Math.sin(a) * (R - 0.004), 0, Math.cos(a) * (R - 0.004));
      f.rotation.y = a;
      f.add(box(0.04, shopH - 0.02, 0.004, shopLight(), 0, shopH / 2, 0.001, FLAT));
      f.add(...display((seed + i) % 6, 0, 0.014, -0.006, seed + i * 2));
      for (const y of [0.13, 0.2, 0.27]) f.add(box(0.022, 0.04, 0.004, K.window, 0, y + 0.02, 0.001, FLAT));
      f.add(box(0.03, 0.006, 0.01, shade, 0, 0.115, 0.002, FLAT));
      drum.add(f);
    }
    for (let i = 0; i <= 5; i++) {
      const a = corner * ((i - 0.5) / 4) * RIGHT;
      if (i === 0 || i === 5) continue;
      drum.add(blk(0.01, 0.2, 0.01, shade, Math.sin(a) * R, shopH + 0.02, Math.cos(a) * R));
    }
    drum.add(cyl(R + 0.008, R + 0.008, 0.012, 14, shade, 0, H, 0));
    drum.add(cyl(R - 0.004, R - 0.004, 0.06, 14, stone, 0, H + 0.012, 0));
    drum.add(cyl(R + 0.002, R + 0.002, 0.008, 14, shade, 0, H + 0.072, 0));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      drum.add(box(0.018, 0.034, 0.004, K.window, Math.sin(a) * (R - 0.003), H + 0.042, Math.cos(a) * (R - 0.003), { r: [0, a, 0], noCast: true }));
    }
    drum.add(P(G.dome(R - 0.006, 14, 5), K.lead, 0, H + 0.08, 0, { s: [1, 0.9, 1] }));
    drum.add(cyl(0.014, 0.018, 0.03, 8, stone, 0, H + 0.15, 0));
    drum.add(P(G.cone(0.016, 0.03, 8), K.lead, 0, H + 0.195, 0));
    drum.add(ball(0.006, gilt(), 0, H + 0.216, 0, FLAT, 5, 3));
    g.add(drum);
  }
  return g;
}

/** A balcony rail along X in front of a wall: a rail and bars, standing on y. Returns the meshes. */
function railingFront(length, h, color, x, y, z) {
  const p = [box(length, 0.003, 0.012, color, x, y + 0.0015, z, FLAT), box(length, 0.003, 0.003, color, x, y + h, z + 0.005, FLAT)];
  const n = Math.round(length / 0.008);
  for (let i = 0; i <= n; i++) p.push(box(0.0015, h, 0.0015, color, x - length / 2 + (i / n) * length, y + h / 2, z + 0.005, FLAT));
  return p;
}

/**
 * The curve of Regent Street: a long stone front bowed round an arc, a colonnade of paired columns
 * along its foot with lit shops behind, three storeys over it, a balustrade and a slate roof with a
 * domed pavilion at the middle. Its front (concave) looks to +z; 0.84 long, about 0.2 deep.
 */
export function wzRegentCrescent() {
  const g = group();
  const n = 7;
  const R = 1.1;
  const spread = 0.76 / R;
  const segW = (2 * R * Math.sin(spread / n / 2)) + 0.004;
  const D = 0.15;
  const H = 0.3;
  const stone = K.stone;
  const shade = K.stoneShade;
  for (let i = 0; i < n; i++) {
    const a = -spread / 2 + (i + 0.5) * (spread / n);
    // centre of the arc lies at z = R in front: the front is concave toward +z
    const x = Math.sin(a) * R;
    const z = R - Math.cos(a) * R;
    const seg = group(x, 0, z);
    seg.rotation.y = -a;
    seg.add(blk(segW - 0.004, H, 0.066, stone, 0, 0, -0.095));
    // the back, seen across the seam: plain sashes in four rows
    const back = group(0, 0, -0.146);
    back.rotation.y = Math.PI;
    back.add(...skin(segW, H, [-0.03, 0.03].flatMap((x) => [[x, 0.03, 0.024, 0.042, 0], [x, 0.1, 0.024, 0.042, 0], [x, 0.17, 0.024, 0.038, 0], [x, 0.236, 0.022, 0.03, 1]]), stone));
    seg.add(back);
    // the colonnade: a covered walk in front of the shops
    seg.add(box(segW - 0.006, 0.08, 0.003, shopLight(), 0, 0.045, -0.035, FLAT));
    seg.add(...display((i * 2 + 1) % 6, -0.025, 0.006, -0.03, i), ...display((i * 2 + 4) % 6, 0.025, 0.006, -0.03, i + 3));
    seg.add(blk(segW, 0.006, 0.05, shade, 0, 0, -0.012));
    for (const cxp of [-segW / 2 + 0.012, segW / 2 - 0.012]) {
      seg.add(...ionic(0.09, 0.006, stone, shade, cxp, 0.006, 0.006));
    }
    seg.add(blk(segW, 0.016, 0.05, stone, 0, 0.096, -0.012));
    seg.add(...balustrade(segW, stone, { y: 0.112, z: 0.008, h: 0.018, pitch: 0.014 }));
    // the storeys above, set back over the colonnade
    const f = group(0, 0.112, -0.035);
    f.add(...skin(segW, H - 0.112, [[-0.03, 0.03, 0.026, 0.044, 0], [0.03, 0.03, 0.026, 0.044, 0], [-0.03, 0.1, 0.026, 0.044, 0], [0.03, 0.1, 0.026, 0.044, 0], [-0.03, 0.16, 0.024, 0.016, 1], [0.03, 0.16, 0.024, 0.016, 1]], stone));
    f.add(box(segW + 0.002, 0.006, 0.01, shade, 0, 0.088, 0.003, FLAT));
    if (i % 2 === 0) for (const sx of [-1, 1]) f.add(blk(0.01, 0.17, 0.008, shade, sx * (segW / 2 - 0.005), 0.012, 0.004));
    seg.add(f);
    seg.add(blk(segW + 0.01, 0.012, D - 0.02, shade, 0, H, -D / 2 - 0.005));
    seg.add(P(frustum(segW + 0.004, D - 0.04, segW + 0.004, D - 0.12, 0.06), K.slate, 0, H + 0.012, -D / 2 - 0.01));
    if (i !== 3) {
      seg.add(blk(0.026, 0.03, 0.026, stone, 0, H + 0.012, -0.05));
      seg.add(P(ridgeRoof(0.032, 0.03, 0.014), K.slateDark, 0, H + 0.042, -0.05));
      seg.add(box(0.014, 0.018, 0.003, K.window, 0, H + 0.028, -0.036, FLAT));
    }
    // a chimney stack behind every other bay
    if (i % 2) {
      seg.add(blk(0.05, 0.07, 0.02, shade, 0, H + 0.012, -D + 0.02));
      for (const dx of [-0.014, 0, 0.014]) seg.add(cyl(0.005, 0.006, 0.016, 6, '#d9825a', dx, H + 0.082, -D + 0.02));
    }
    g.add(seg);
  }
  // the middle pavilion: a raised attic, a dome and a lantern, and a gilt figure on top
  g.add(blk(0.16, 0.05, D - 0.03, stone, 0, H, -D / 2 - 0.005));
  g.add(blk(0.17, 0.01, D - 0.02, shade, 0, H + 0.05, -D / 2 - 0.005));
  for (const x of [-0.05, 0, 0.05]) g.add(box(0.026, 0.03, 0.004, K.window, x, H + 0.025, -0.019, FLAT));
  g.add(P(squareDome(0.15, 0.11, [[1, 0], [0.92, 0.04], [0.7, 0.075], [0.4, 0.095], [0, 0.1]]), K.lead, 0, H + 0.06, -D / 2 - 0.005));
  g.add(cyl(0.016, 0.018, 0.03, 8, stone, 0, H + 0.16, -D / 2 - 0.005));
  g.add(P(G.cone(0.018, 0.02, 8), K.lead, 0, H + 0.2, -D / 2 - 0.005));
  const fig = group(0, H + 0.21, -D / 2 - 0.005);
  fig.add(cyl(0.004, 0.006, 0.024, 5, gilt(), 0, 0, 0, FLAT), ball(0.004, gilt(), 0, 0.028, 0, FLAT, 5, 3), beam([0, 0.02, 0], [0.012, 0.04, 0], 0.0025, gilt(), FLAT));
  g.add(fig);
  return g;
}

/**
 * The department store: a long front behind a giant order of Ionic columns three floors high,
 * bronze-green windows between them, a deep shopfront of lit windows, a canopy over the door and
 * above it the clock with the gilt Queen of Time standing on it, a row of flags on the roof.
 * Front to +z, 0.8 long, 0.2 deep.
 */
export function wzDeptStore() {
  const g = group();
  const W = 0.8;
  const D = 0.2;
  const Z = D / 2;
  const H = 0.36;
  const shopH = 0.1;
  const stone = '#f6ecd6';
  const shade = K.stoneShade;
  const bronze = '#3f7a5a';
  g.add(blk(W - 0.042, shopH + 0.02, D - 0.1, stone, 0, 0, -0.04));
  g.add(blk(W - 0.042, H - shopH, D - 0.04, stone, 0, shopH, 0));
  const front = sideOf(0, 0, Z, 0);
  front.add(...shopRow(9, mm(W / 9), shopH, 7, { frame: bronze, fascia: stone }));
  g.add(front);
  // the giant order: columns standing on the shop fascia, bronze windows between, the entablature
  const up = sideOf(0, 0, Z, 0, shopH + 0.012);
  const n = 12;
  const pitch = (W - 0.04) / (n - 1);
  up.add(blk(W, 0.2, 0.004, bronze, 0, 0, -0.014));
  for (let i = 0; i < n - 1; i++) {
    const x = -W / 2 + 0.02 + (i + 0.5) * pitch;
    for (const y of [0.02, 0.085, 0.15]) up.add(box(pitch - 0.024, 0.05, 0.004, K.window, x, y + 0.025, -0.011, FLAT));
    for (const y of [0.075, 0.14]) up.add(box(pitch - 0.016, 0.01, 0.006, bronze, x, y, -0.01, FLAT));
  }
  for (let i = 0; i < n; i++) up.add(...ionic(0.2, 0.01, stone, shade, -W / 2 + 0.02 + i * pitch, 0, 0.002));
  up.add(blk(W + 0.01, 0.03, 0.03, stone, 0, 0.2, -0.008));
  up.add(blk(W + 0.02, 0.01, 0.038, shade, 0, 0.23, -0.008));
  g.add(up);
  for (const k of [1, 3]) {
    const s = sideOf(0, 0, W / 2, k);
    s.add(...skin(D, H, [[0, 0.02, 0.06, 0.06, 0], [-0.04, 0.14, 0.026, 0.05, 0], [0.04, 0.14, 0.026, 0.05, 0], [-0.04, 0.22, 0.026, 0.05, 0], [0.04, 0.22, 0.026, 0.05, 0], [0, 0.29, 0.02, 0.03, 1]], stone));
    g.add(s);
  }
  const back = sideOf(0, 0, Z, 2);
  back.add(...skin(W, H, bays(9, 0.085, (x) => [[x, 0.06, 0.026, 0.05, 0], [x, 0.15, 0.026, 0.05, 0], [x, 0.24, 0.026, 0.05, 0]]), shade));
  g.add(back);
  // the attic storey set back, its roof, the flags
  g.add(blk(W - 0.06, 0.05, D - 0.06, stone, 0, H - 0.01, -0.01));
  for (let i = 0; i < 10; i++) g.add(box(0.03, 0.026, 0.004, K.window, -W / 2 + 0.07 + i * ((W - 0.14) / 9), H + 0.016, Z - 0.039, FLAT));
  g.add(blk(W - 0.05, 0.008, D - 0.05, shade, 0, H + 0.04, -0.01));
  for (let i = 0; i < 5; i++) {
    const x = -0.3 + i * 0.15;
    g.add(cyl(0.0025, 0.0025, 0.1, 4, K.white, x, H + 0.048, Z - 0.05, FLAT));
    g.add(box(0.04, 0.026, 0.003, i % 2 ? '#ffcb47' : '#2fb85a', x + 0.021, H + 0.135, Z - 0.05, FLAT));
  }
  // the canopy over the door and the Queen of Time on her clock above it
  const can = group(0, shopH + 0.016, Z + 0.03);
  can.add(box(0.16, 0.012, 0.06, bronze, 0, 0, 0));
  can.add(box(0.164, 0.004, 0.064, gilt(), 0, -0.006, 0, FLAT));
  for (const sx of [-1, 1]) can.add(rod([sx * 0.07, -0.004, 0.026], [sx * 0.07, 0.05, -0.03], 0.002, bronze, 4, FLAT));
  can.add(blk(0.05, 0.04, 0.03, bronze, 0, 0.006, -0.01));
  can.add(cyl(0.018, 0.018, 0.004, 12, K.white, 0, 0.026, 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  can.add(P(G.tor(0.018, 0.003, 3, 12), gilt(), 0, 0.026, 0.008, FLAT));
  can.add(box(0.002, 0.013, 0.002, K.black, 0, 0.03, 0.01, FLAT), box(0.01, 0.002, 0.002, K.black, 0.004, 0.026, 0.01, FLAT));
  // the figure: a gilt lady with outstretched arms, her robe blowing
  can.add(P(G.cone(0.016, 0.05, 6), gilt(), 0, 0.071, -0.01, FLAT), ball(0.007, gilt(), 0, 0.1, -0.01, FLAT, 5, 4));
  can.add(beam([-0.03, 0.09, -0.01], [0.03, 0.09, -0.01], 0.004, gilt(), FLAT));
  can.add(P(G.cone(0.006, 0.02, 4), gilt(), 0.034, 0.093, -0.01, { r: [0, 0, -RIGHT], noCast: true }));
  g.add(can);
  return g;
}

// ---------------------------------------------------------------- L: the lights over the streets

const bulb = () => glow('#fff6d8', '#ffd27a', 0.8);
const angelLight = () => glow('#fffaf0', '#ffe2a0', 0.65);

/** Points of a wire hung from x0 to x1 at height y, sagging by `sag` in the middle. */
const sagging = (x0, x1, y, sag, n = 8, z = 0) => Array.from({ length: n + 1 }, (_, i) => {
  const k = i / n;
  return [mm(lerp(x0, x1, k)), mm(y - sag * 4 * k * (1 - k)), z];
});

/**
 * Regent Street's Christmas angels: a wire strung across the street at about 0.3, beaded with
 * bulbs, and from it a great angel of light with her wings swept wide, a halo, and (by seed) a
 * trumpet or her arms raised. She sways in the wind. Across its X, `span` wide.
 */
export function wzAngelLights({ seed = 1, span = 0.44 } = {}) {
  const g = group();
  const half = span / 2;
  const top = 0.31;
  const wire = sagging(-half, half, top, 0.035, 10);
  g.add(P(bar(wire, 0.0012, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
  wire.forEach(([x, y], i) => {
    if (i % 1 === 0 && i > 0 && i < wire.length - 1) g.add(ball(0.0045, bulb(), x, y - 0.004, 0, FLAT, 5, 3));
  });
  for (const sx of [-1, 1]) g.add(box(0.008, 0.012, 0.008, K.iron, sx * half, top, 0, FLAT));
  const angel = live(group(0, top - 0.035, 0));
  // she hangs a little in front of the wire on a short stay, so her wings clear it as she sways
  const body = group(0, -0.02, 0.048);
  body.add(P(G.cone(0.022, 0.075, 7), angelLight(), 0, -0.04, 0, FLAT));
  body.add(ball(0.011, angelLight(), 0, 0.006, 0, FLAT, 6, 4));
  body.add(P(G.tor(0.012, 0.0018, 3, 10), gilt(), 0, 0.022, -0.002, { r: [1.2, 0, 0], noCast: true }));
  // the wings: one broad shape each side, raised high, its trailing edge cut into long feathers
  const wing = [[0, 0.01], [0.012, -0.02], [0.03, -0.05], [0.052, -0.074], [0.072, -0.086], [0.084, -0.088], [0.078, -0.07],
    [0.086, -0.06], [0.074, -0.046], [0.08, -0.034], [0.064, -0.024], [0.066, -0.01], [0.048, -0.004], [0.046, 0.01], [0.028, 0.008], [0.02, 0.02]];
  for (const sx of [-1, 1]) {
    const pts = wing.map(([x, z]) => [sx * x, z]);
    if (sx < 0) pts.reverse();
    const wg = group(sx * 0.004, 0, -0.006);
    wg.rotation.y = sx * 0.35;
    wg.add(P(polySlab(pts, -0.0015, 0.003), angelLight(), 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
    // a gilt edge along the top of the wing
    wg.add(P(bar([[0, -0.01, 0.002], [sx * 0.012, 0.02, 0.002], [sx * 0.03, 0.05, 0.002], [sx * 0.052, 0.074, 0.002], [sx * 0.084, 0.088, 0.002]], 0.0013, { sides: 3 }), gilt(), 0, 0, 0, FLAT));
    body.add(wg);
  }
  const Q = rng(seed);
  if (Q() < 0.5) {
    // a long trumpet to her lips
    body.add(P(G.cone(0.006, 0.05, 6), gilt(), 0.026, -0.004, 0.012, { r: [0, 0, -1.2], noCast: true }));
  } else {
    for (const sx of [-1, 1]) body.add(beam([sx * 0.008, -0.004, 0.004], [sx * 0.016, 0.026, 0.008], 0.004, angelLight(), FLAT));
  }
  angel.add(P(bar([[0, 0, 0], [0, -0.008, 0.02], [0, -0.014, 0.04]], 0.0009, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
  angel.add(body);
  angel.scale.setScalar(1.25);
  g.add(angel);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed * 1.7;
    angel.rotation.x = Math.sin(t * 0.9) * 0.07;
    angel.rotation.y = Math.sin(t * 0.5) * 0.08;
  };
  g.userData.tick(STILL, 0);
  return ghost(g);
}

/**
 * Oxford Street's lights: a wire across the street hung with great glowing baubles, stars and
 * snowflakes in turn, which turn slowly. Across its X, `span` wide.
 */
export function wzOxfordLights({ seed = 1, span = 0.3 } = {}) {
  const g = group();
  const half = span / 2;
  const top = 0.3;
  const wire = sagging(-half, half, top, 0.03, 8);
  g.add(P(bar(wire, 0.0012, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
  const tints = [['#ff6f9a', '#ff4f7a'], ['#7fd4ff', '#3fb0ff'], ['#ffe27a', '#ffb800'], ['#b58cff', '#8a5cff'], ['#7fffb0', '#2fd87a']];
  const hangs = [];
  [-0.1, 0, 0.1].forEach((x, i) => {
    const y = top - 0.03 * 4 * ((x + half) / span) * (1 - (x + half) / span);
    const [c, e] = tints[(seed + i) % tints.length];
    const h = live(group(x, y, 0));
    h.add(P(bar([[0, 0, 0], [0, -0.025, 0]], 0.0008, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
    if ((seed + i) % 3 === 0) {
      h.add(ball(0.024, glow(c, e, 0.5), 0, -0.05, 0, FLAT, 8, 6));
      h.add(cyl(0.005, 0.005, 0.006, 6, gilt(), 0, -0.027, 0, FLAT));
    } else if ((seed + i) % 3 === 1) {
      for (let k = 0; k < 3; k++) h.add(box(0.05, 0.005, 0.004, glow(c, e, 0.6), 0, -0.05, 0, { r: [0, 0, (k * Math.PI) / 3], noCast: true }));
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        h.add(box(0.012, 0.004, 0.004, glow(c, e, 0.6), Math.cos(a) * 0.018, -0.05 + Math.sin(a) * 0.018, 0, { r: [0, 0, a + RIGHT], noCast: true }));
      }
    } else {
      h.add(P(G.cyl(0.03, 0.03, 0.006, 5), glow(c, e, 0.55), 0, -0.055, 0, { r: [RIGHT, 0, 0], noCast: true }));
      h.add(ball(0.008, '#fffaf0', 0, -0.055, 0.004, FLAT, 5, 3));
    }
    g.add(h);
    hangs.push(h);
  });
  for (let i = 1; i < wire.length - 1; i++) g.add(ball(0.004, bulb(), wire[i][0], wire[i][1] - 0.004, 0, FLAT, 4, 3));
  g.userData.tick = (env, ph = 0) => {
    hangs.forEach((h, i) => {
      h.rotation.y = env.t * 0.6 + i * 1.3 + ph;
      h.rotation.z = Math.sin(env.t * 1.1 + i) * 0.06;
    });
  };
  g.userData.tick(STILL, 0);
  return ghost(g);
}

/**
 * Carnaby's lane: `n` strings across a lane 0.18 wide along Z, each hung with something different:
 * giant coloured stars, a row of bunting, glowing hearts, umbrellas upside down, big baubles.
 */
export function wzLaneLights({ n = 5, length = 0.9 } = {}) {
  const g = group();
  const half = 0.09;
  const top = 0.24;
  const colours = ['#ff4f7a', '#ffcb47', '#2fb8a8', '#7a5cc9', '#2f6fd0', '#2fb85a', '#f08a3c'];
  for (let i = 0; i < n; i++) {
    const z = -length / 2 + (i + 0.5) * (length / n);
    const wire = sagging(-half, half, top, 0.025, 6, z);
    g.add(P(bar(wire, 0.001, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
    const kind = i % 5;
    wire.forEach(([x, y], k) => {
      if (k === 0 || k === wire.length - 1) return;
      const c = colours[(i * 3 + k) % colours.length];
      if (kind === 0) {
        for (let r = 0; r < 2; r++) g.add(P(G.cone(0.012, 0.02, 3), glow(c, c, 0.4), x, y - 0.014, z, { r: [0, 0, r * Math.PI], noCast: true }));
      } else if (kind === 1) {
        g.add(P(G.cone(0.01, 0.022, 3), c, x, y - 0.012, z, { r: [Math.PI, 0, 0], noCast: true }));
      } else if (kind === 2) {
        g.add(ball(0.009, glow(c, c, 0.45), x, y - 0.014, z, FLAT, 6, 4));
      } else if (kind === 3) {
        g.add(P(G.cone(0.016, 0.012, 6), c, x, y - 0.018, z, { r: [Math.PI, 0, 0], noCast: true }));
        g.add(cyl(0.001, 0.001, 0.012, 3, K.iron, x, y - 0.012, z, FLAT));
      } else {
        g.add(ball(0.011, c, x, y - 0.016, z, FLAT, 6, 4), cyl(0.003, 0.003, 0.004, 5, gilt(), x, y - 0.004, z, FLAT));
      }
    });
    for (const sx of [-1, 1]) g.add(box(0.006, 0.01, 0.006, K.iron, sx * half, top, z, FLAT));
  }
  return ghost(g);
}

// ---------------------------------------------------------------- L: the people and the street

/** A shopper standing at x, z facing +z: a coat, a head, a hat or not, and bags in each hand. Returns the meshes. */
function shopperParts(x, z, Q, { coat, bags = 2, tree = false, boxes = false } = {}) {
  const c = coat || DRESSES[Math.floor(Q() * DRESSES.length)];
  const p = personParts(c, { head: SKIN[Math.floor(Q() * 3)], hat: Q() < 0.4 ? ['#26252e', '#c8232c', '#fffaf0'][Math.floor(Q() * 3)] : null, x, z });
  p.push(box(0.05, 0.012, 0.012, ['#fffaf0', '#c8232c', '#2f6fd0'][Math.floor(Q() * 3)], x, 0.104, z + 0.004, FLAT));
  const bagTints = ['#ffcb47', '#c8232c', '#26252e', '#fffaf0', '#2fb85a', '#ff8fb0', '#7a5cc9'];
  for (let i = 0; i < bags; i++) {
    const sx = i % 2 ? 1 : -1;
    const t = bagTints[Math.floor(Q() * bagTints.length)];
    p.push(blk(0.012, 0.03, 0.026, t, x + sx * 0.03, 0.026, z + (i > 1 ? 0.016 : 0)));
    p.push(P(G.tor(0.006, 0.0012, 3, 6, Math.PI), K.black, x + sx * 0.03, 0.056, z + (i > 1 ? 0.016 : 0), { r: [0, RIGHT, 0], noCast: true }));
  }
  if (tree) {
    p.push(P(G.cone(0.03, 0.12, 6), '#2f9b58', x + 0.01, 0.13, z - 0.02, { r: [1.2, 0, 0.2], noCast: true }));
    p.push(cyl(0.004, 0.004, 0.03, 4, K.woodDark, x + 0.006, 0.1, z + 0.04, { r: [1.2, 0, 0.2], noCast: true }));
  }
  if (boxes) {
    for (const [dy, w, t] of [[0.06, 0.044, '#c8232c'], [0.09, 0.036, '#2fb85a'], [0.114, 0.028, '#ffcb47']]) {
      p.push(blk(w, 0.026, w, t, x, dy, z + 0.03, FLAT), box(0.004, 0.027, w + 0.001, K.gold, x, dy + 0.013, z + 0.03, FLAT));
    }
  }
  return p;
}

/**
 * A few shoppers together, laden: bags of every colour, by seed one carrying a Christmas tree on
 * the shoulder and another a tower of parcels up to the nose, and a child pulling at a hand.
 */
export function wzShoppers({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 7 + 2);
  const n = 2 + (seed % 2);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.07 + (Q() - 0.5) * 0.02;
    const z = (Q() - 0.5) * 0.04;
    const f = group(x, 0, z, ...shopperParts(0, 0, Q, { bags: 1 + Math.floor(Q() * 3), tree: i === 0 && seed % 3 === 1, boxes: i === n - 1 && seed % 2 === 0 }));
    f.rotation.y = (Q() - 0.5) * 1.6;
    g.add(f);
  }
  // a child on a parent's hand, looking up at the lights
  if (seed % 2 === 1) {
    const kid = group(0.045, 0, 0.05, ...personParts(DRESSES[(seed + 5) % 8], { head: SKIN[seed % 3], hat: '#c8232c' }));
    kid.scale.setScalar(0.62);
    kid.add(ball(0.012, '#fffaf0', 0, 0.172, 0, FLAT, 5, 3));
    g.add(kid);
    // a balloon on a string from the child's hand
    g.add(P(bar([[0.06, 0.06, 0.05], [0.065, 0.14, 0.05], [0.07, 0.2, 0.052]], 0.0008, { sides: 3 }), K.white, 0, 0, 0, FLAT));
    g.add(ball(0.02, '#e4483c', 0.07, 0.22, 0.052, { s: [1, 1.2, 1], noCast: true }));
  }
  return g;
}

/**
 * A pedicab: a tricycle rickshaw under a hood strung with fairy lights, a speaker glowing at the
 * back, the rider pedalling and a couple of tourists in the seat taking a photograph. Nose to +x.
 */
export function wzPedicab({ seed = 1 } = {}) {
  const g = group();
  const hood = ['#e4483c', '#2f6fd0', '#7a5cc9', '#ffcb47'][seed % 4];
  // the wheels: one in front, two at the back
  const wheel = (x, z) => P(G.tor(0.022, 0.004, 4, 12), K.black, x, 0.026, z, FLAT);
  g.add(wheel(0.07, 0), wheel(-0.05, -0.04), wheel(-0.05, 0.04));
  g.add(cyl(0.003, 0.003, 0.09, 4, K.iron, -0.05, 0.026, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(beam([0.07, 0.026, 0], [0.03, 0.06, 0], 0.005, '#c8c8d6', FLAT), beam([0.03, 0.06, 0], [-0.02, 0.05, 0], 0.005, '#c8c8d6', FLAT));
  g.add(box(0.012, 0.004, 0.02, K.black, 0.02, 0.074, 0, FLAT));
  // the seat box and the hood
  g.add(blk(0.06, 0.04, 0.08, hood, -0.05, 0.034, 0));
  g.add(blk(0.05, 0.008, 0.07, K.black, -0.048, 0.074, 0));
  // the hood: a back, a roof sloping forward, bows at the sides, fairy lights along its edge
  g.add(box(0.004, 0.08, 0.084, hood, -0.082, 0.118, 0));
  g.add(box(0.07, 0.004, 0.086, hood, -0.05, 0.16, 0, { r: [0, 0, -0.12] }));
  for (const sz of [-1, 1]) g.add(beam([-0.082, 0.08, sz * 0.042], [-0.016, 0.152, sz * 0.042], 0.003, K.iron, FLAT), box(0.07, 0.03, 0.002, hood, -0.05, 0.14, sz * 0.043, { r: [0, 0, -0.12], noCast: true }));
  for (let i = 0; i < 7; i++) g.add(ball(0.0035, glow(DRESSES[i % 8], DRESSES[i % 8], 0.6), -0.016, 0.152, -0.042 + i * 0.014, FLAT, 4, 3));
  g.add(blk(0.016, 0.016, 0.024, K.black, -0.09, 0.05, 0), box(0.002, 0.01, 0.01, glow('#7fd4ff', '#3fb0ff', 0.7), -0.099, 0.058, 0, FLAT));
  // the rider, leaning to the pedals, and the two in the seat
  g.add(...personParts('#2fb85a', { head: SKIN[1], hat: K.black, x: 0.025, y: 0.03, z: 0 }).map((m) => {
    m.rotation.z = -0.2;
    return m;
  }));
  g.add(...personParts('#ff8fb0', { head: SKIN[0], x: -0.05, y: 0.04, z: -0.02 }), ...personParts('#3f8fd0', { head: SKIN[2], x: -0.05, y: 0.04, z: 0.022 }));
  g.add(box(0.012, 0.01, 0.006, K.black, -0.03, 0.15, 0.03, FLAT));
  g.scale.setScalar(0.95);
  return g;
}

/**
 * A chestnut seller: a black barrow with a glowing brazier and a drum of roasting nuts, paper
 * cones in a rack, the seller in a flat cap and scarf, and a puff of smoke going up. Front to +z.
 */
export function wzChestnutCart({ seed = 1 } = {}) {
  const g = group();
  g.add(P(G.tor(0.022, 0.004, 4, 12), K.black, -0.04, 0.024, 0.032, { r: [0, 0, 0], noCast: true }), P(G.tor(0.022, 0.004, 4, 12), K.black, -0.04, 0.024, -0.032, FLAT));
  g.add(blk(0.1, 0.035, 0.06, '#26252e', 0, 0.03, 0));
  g.add(box(0.11, 0.004, 0.07, '#c8232c', 0, 0.067, 0, FLAT));
  g.add(cyl(0.02, 0.024, 0.026, 8, '#5a5a66', 0.02, 0.069, 0));
  g.add(cyl(0.017, 0.017, 0.004, 8, glow('#ff8a3c', '#ff5a00', 0.9), 0.02, 0.095, 0, FLAT));
  for (let i = 0; i < 6; i++) g.add(ball(0.004, '#7a3f22', 0.02 + Math.sin(i * 2) * 0.01, 0.099, Math.cos(i * 2) * 0.01, FLAT, 4, 3));
  g.add(cyl(0.003, 0.003, 0.06, 4, '#5a5a66', 0.045, 0.069, -0.02, FLAT));
  // paper cones in a rack
  for (let i = 0; i < 3; i++) g.add(P(G.cone(0.006, 0.02, 5), '#f1e3c2', -0.03 + i * 0.012, 0.08, 0.022, { r: [Math.PI, 0, 0], noCast: true }));
  // handles and the seller
  for (const sz of [-1, 1]) g.add(box(0.06, 0.004, 0.004, K.woodDark, -0.075, 0.06, sz * 0.025, FLAT));
  g.add(...personParts('#6b4a3a', { head: SKIN[seed % 3], hat: '#5a5048', x: -0.11, z: 0 }));
  g.add(box(0.03, 0.012, 0.03, '#c8232c', -0.11, 0.098, 0.004, FLAT));
  const smoke = live(group(0.02, 0.11, 0));
  const puffs = [0, 1, 2].map((k) => {
    const pf = ball(0.012 + k * 0.004, '#f2f0ea', 0, 0, 0, FLAT, 6, 4);
    smoke.add(pf);
    return pf;
  });
  g.add(smoke);
  g.userData.tick = (env, ph = 0) => {
    puffs.forEach((pf, k) => {
      const u = ((env.t * 0.35 + ph + k / 3) % 1 + 1) % 1;
      pf.position.set(Math.sin(u * 4 + k) * 0.01, u * 0.12, u * 0.02);
      pf.scale.setScalar(0.4 + u * 0.9);
      pf.visible = u < 0.92;
    });
  };
  g.userData.tick(STILL, 0);
  return ghost(g);
}

/**
 * A busker on an upturned crate with a guitar, its case open in front with coins in it, a little
 * amplifier, and a scruffy dog asleep on his coat. He nods to his own tune. Front to +z.
 */
export function wzBusker({ seed = 1 } = {}) {
  const g = group();
  g.add(blk(0.04, 0.03, 0.035, '#b9773f', 0, 0, 0));
  const man = live(group(0, 0.03, 0));
  man.add(...personParts('#3f6fb0', { head: SKIN[(seed + 1) % 3], hat: '#26252e' }));
  const guitar = group(0.006, 0.05, 0.026);
  guitar.add(ball(1, '#d98a3c', 0, 0, 0, { s: [0.02, 0.026, 0.008] }), ball(0.005, '#3d2b20', 0.004, 0.004, 0.006, FLAT, 5, 3));
  guitar.add(box(0.006, 0.05, 0.004, '#5a3a22', 0.016, 0.03, 0, { r: [0, 0, -0.9], noCast: true }));
  guitar.rotation.z = -0.5;
  man.add(guitar);
  g.add(man);
  g.add(blk(0.07, 0.008, 0.032, '#2a2030', 0.0, 0, 0.07), blk(0.064, 0.003, 0.026, '#c8232c', 0, 0.008, 0.07, FLAT));
  for (let i = 0; i < 5; i++) g.add(cyl(0.004, 0.004, 0.002, 6, i % 2 ? gilt() : '#c8c8d6', -0.02 + i * 0.01, 0.011, 0.066 + (i % 2) * 0.008, FLAT));
  g.add(blk(0.026, 0.03, 0.02, K.black, -0.05, 0, 0.01), box(0.016, 0.016, 0.002, '#5a5a66', -0.05, 0.016, 0.021, FLAT));
  // the dog, curled on a coat
  g.add(blk(0.05, 0.004, 0.04, '#7a5a3a', 0.06, 0, 0.03));
  g.add(ball(1, '#e9dcc4', 0.06, 0.016, 0.03, { s: [0.024, 0.014, 0.018] }), ball(0.01, '#e9dcc4', 0.078, 0.018, 0.042), ball(0.004, '#3d2b20', 0.086, 0.017, 0.05, FLAT, 4, 3));
  g.add(box(0.008, 0.012, 0.004, '#c9a77a', 0.074, 0.028, 0.044, { r: [0, 0, 0.5], noCast: true }));
  g.userData.tick = (env, ph = 0) => {
    man.rotation.x = Math.abs(Math.sin((env.t + ph) * 3.4)) * 0.08;
    guitar.rotation.z = -0.5 + Math.sin((env.t + ph) * 6.8) * 0.05;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- L: the little scene

/** A tin engine and its carriages, nose toward +z: returns [engine parts, car parts]. */
function toyTrainParts() {
  const engine = [
    blk(0.022, 0.006, 0.036, K.black, 0, 0.004, 0),
    cyl(0.009, 0.009, 0.024, 8, '#e4483c', 0, 0.018, 0.004, { r: [RIGHT, 0, 0] }),
    P(G.tor(0.009, 0.0015, 3, 8), gilt(), 0, 0.018, 0.012, FLAT),
    blk(0.02, 0.022, 0.012, '#2f6fd0', 0, 0.01, -0.012),
    blk(0.024, 0.004, 0.016, '#ffcb47', 0, 0.032, -0.012, FLAT),
    cyl(0.004, 0.0055, 0.014, 6, K.black, 0, 0.026, 0.01),
    P(G.cone(0.007, 0.008, 4), '#ffcb47', 0, 0.006, 0.022, { r: [RIGHT, 0, 0], noCast: true }),
  ];
  for (const sx of [-1, 1]) for (const z of [-0.01, 0.01]) engine.push(cyl(0.006, 0.006, 0.003, 8, '#ffcb47', sx * 0.012, 0.006, z, { r: [0, 0, RIGHT], noCast: true }));
  const car = (c, load) => {
    const p = [blk(0.02, 0.014, 0.028, c, 0, 0.004, 0), box(0.022, 0.003, 0.03, '#ffcb47', 0, 0.019, 0, FLAT)];
    for (const sx of [-1, 1]) for (const z of [-0.008, 0.008]) p.push(cyl(0.0055, 0.0055, 0.003, 8, K.black, sx * 0.011, 0.006, z, { r: [0, 0, RIGHT], noCast: true }));
    p.push(...load);
    return p;
  };
  return [
    engine,
    car('#2fb85a', [box(0.01, 0.01, 0.01, '#ff8fb0', 0, 0.025, -0.005, { r: [0, 0.4, 0] }), box(0.009, 0.009, 0.009, '#ffcb47', 0.002, 0.025, 0.007, FLAT)]),
    car('#7a5cc9', [ball(0.008, '#e4483c', 0, 0.027, 0, FLAT, 6, 4)]),
  ];
}

/** A teddy on a red tricycle, nose to +z; the front wheel group is returned to turn. */
function trikeTeddy() {
  const g = group();
  const front = live(group(0, 0.013, 0.02));
  front.add(P(G.tor(0.011, 0.0025, 3, 10), K.black, 0, 0, 0, { r: [0, RIGHT, 0], noCast: true }), box(0.004, 0.004, 0.024, '#c8c8d6', 0, 0, 0, { r: [0, 0, 0], noCast: true }));
  front.add(box(0.003, 0.003, 0.003, '#c8c8d6', 0, 0, 0, FLAT));
  g.add(front);
  for (const sx of [-1, 1]) g.add(P(G.tor(0.008, 0.002, 3, 8), K.black, sx * 0.016, 0.01, -0.016, { r: [0, RIGHT, 0], noCast: true }));
  g.add(beam([0, 0.013, 0.02], [0, 0.03, 0.012], 0.004, '#e4483c', FLAT), beam([0, 0.03, 0.012], [0, 0.022, -0.016], 0.005, '#e4483c', FLAT));
  g.add(box(0.034, 0.004, 0.004, '#e4483c', 0, 0.01, -0.016, FLAT), box(0.026, 0.003, 0.003, '#c8c8d6', 0, 0.042, 0.016, FLAT));
  const bear = group(0, 0.022, -0.006, ...teddyParts(K.teddy, K.teddyDark, { bow: '#2f6fd0' }));
  bear.scale.setScalar(0.05);
  g.add(bear);
  return [g, front];
}

/**
 * For Regent Street (stand it at the face centre, reach 1): the toyshop's window comes alive. Its
 * door opens, a tin train puffs out onto the pavement, runs round the feet of a shopper laden with
 * bags (she hops, and turns to follow it) and back inside; then a teddy bear on a red tricycle
 * pedals out after it the same way round, she claps, and the bear waves from the door. A calm
 * loop follows, and the train comes out again every `every` seconds. The door is at
 * (-0.21, -0.17), the shopper at (-0.15, -0.05) (see wz.py).
 */
export function wzToyTrainScene({ every = 18 } = {}) {
  const g = group();
  const SX = -0.123;
  const SZ = -0.05;
  const R = 0.055;
  const STEP = 0.006;
  // the route: out of the door, round the shopper clockwise as seen from above, and back in
  const ring = [];
  for (let i = 0; i <= 14; i++) {
    const a = -RIGHT - 0.5 + (i / 14) * (TAU + 0.15);
    ring.push([mm(SX + Math.cos(a) * R), mm(SZ + Math.sin(a) * R), 0]);
  }
  const route = [[-0.26, -0.185, STEP], [-0.182, -0.185, STEP], [-0.172, -0.18, 0], [-0.158, -0.14, 0], ...ring, [-0.172, -0.125, 0], [-0.178, -0.152, 0], [-0.184, -0.152, STEP], [-0.26, -0.152, STEP]];
  const total = pathLength(route);
  const [engine, ...cars] = toyTrainParts();
  const train = [ghost(fuse('wzToyEngine', () => engine)), ...cars.map((c, i) => ghost(fuse(`wzToyCar${i}`, () => c)))];
  for (const t of train) g.add(t);
  const [trike, wheel] = trikeTeddy();
  g.add(ghost(live(trike)));
  const puff = ghost(live(ball(0.008, '#ffffff', 0, 0, 0, FLAT, 6, 4)));
  g.add(puff);
  // the shopper: back to the street, looking in the window, a bag in each hand
  const Q = rng(31);
  const shopper = ghost(fuse('wzSceneShopper', () => shopperParts(0, 0, Q, { coat: '#2fb8a8', bags: 2 })));
  shopper.rotation.order = 'YXZ';
  g.add(shopper);
  span(g, [[-0.27, 0.01, -0.2], [-0.09, 0.2, 0.01]]);
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  const place = (o, d, bob = 0) => {
    const inside = d < 0 || d > total;
    along(route, clamp01(d / total) * total, spot);
    o.visible = !inside && spot.x > -0.2;
    o.position.set(spot.x, spot.y + bob, spot.z);
    o.rotation.y = spot.heading;
    return spot;
  };
  const SPEED = 0.13;
  const T0 = 0.8;
  const TED = 5.6;
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.4, every);
    const run = c < 0 ? -1 : c;
    // the train: engine first, the cars 0.034 behind each other
    train.forEach((t, i) => place(t, (run - T0) * SPEED - i * 0.034, Math.abs(Math.sin(run * 30 + i)) * 0.0015));
    const head = (run - T0) * SPEED;
    puff.visible = head > 0.03 && head < total;
    if (puff.visible) {
      along(route, Math.max(0, head - 0.004), spot);
      const u = (run * 2.2) % 1;
      puff.position.set(spot.x, 0.045 + u * 0.05, spot.z);
      puff.scale.setScalar(0.5 + u * 1.2);
    }
    // the teddy on his tricycle
    const td = (run - TED) * 0.105;
    place(trike, td, Math.abs(Math.sin(run * 14)) * 0.002);
    wheel.rotation.x = run * 12;
    // the shopper: hops when the train reaches her, turns to watch it go round, claps for the bear
    let turn = RIGHT * -1;
    let hop = 0;
    let lean = 0;
    const near = (d) => d > 0.08 && d < total - 0.06;
    if (near(head)) {
      along(route, head, spot);
      turn = Math.atan2(spot.x - SX, spot.z - SZ);
      hop = hump(run, T0 + 0.55, T0 + 0.95) * 0.04;
      lean = 0.25;
    } else if (near(td)) {
      along(route, td, spot);
      turn = Math.atan2(spot.x - SX, spot.z - SZ);
      hop = Math.abs(Math.sin(run * 9)) * 0.012;
    } else if (run > TED + total / 0.105 && run < TED + total / 0.105 + 2) {
      hop = Math.abs(Math.sin(run * 10)) * 0.01;
      turn = -RIGHT;
    } else {
      turn = -RIGHT + Math.sin(env.t * 0.6) * 0.25;
    }
    shopper.position.set(SX, hop, SZ);
    shopper.rotation.set(lean * 0.4, turn, 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- R: the forecourt

/**
 * The Museum's railings along Great Russell Street: a low stone wall, iron bars with gilt spear
 * tips, stone piers every so often with lamps on the tallest, and the gates in the middle standing
 * open. Along its X, `length` long.
 */
export function wzMuseumRailings({ length = 1.96 } = {}) {
  const g = group();
  const half = length / 2;
  const stone = K.stone;
  const gate = 0.09;
  for (const sx of [-1, 1]) {
    const x0 = sx * gate;
    const x1 = sx * half;
    const len = Math.abs(x1 - x0);
    const cx = (x0 + x1) / 2;
    g.add(blk(len, 0.014, 0.022, stone, cx, 0, 0));
    g.add(box(len, 0.003, 0.004, K.iron, cx, 0.062, 0, FLAT));
    g.add(box(len, 0.003, 0.004, K.iron, cx, 0.024, 0, FLAT));
    const n = Math.round(len / 0.018);
    for (let i = 0; i <= n; i++) {
      const x = Math.min(x0, x1) + (i / n) * len;
      g.add(box(0.0025, 0.062, 0.0025, K.iron, x, 0.045, 0, FLAT));
      g.add(P(G.cone(0.0032, 0.01, 4), gilt(), x, 0.079, 0, FLAT));
    }
  }
  // the piers: the pair at the gates with lamps, plainer ones along the run
  const piers = [-gate, gate];
  for (let x = 0.4; x < half; x += 0.36) piers.push(x, -x);
  for (const x of piers) {
    const big = Math.abs(x) === gate;
    const h = big ? 0.11 : 0.085;
    g.add(blk(0.028, h, 0.032, stone, x, 0, 0));
    g.add(blk(0.034, 0.008, 0.038, K.stoneShade, x, h, 0));
    if (big) {
      g.add(cyl(0.004, 0.006, 0.05, 6, K.iron, x, h + 0.008, 0));
      g.add(P(turned([[0, 0], [0.012, 0.004], [0.014, 0.02], [0.009, 0.03], [0, 0.034]], 6), warm(), x, h + 0.054, 0, FLAT));
      g.add(P(G.cone(0.012, 0.012, 6), K.iron, x, h + 0.094, 0, FLAT));
    } else {
      g.add(ball(0.01, stone, x, h + 0.018, 0, null, 6, 4));
    }
  }
  // the open gates, swung back
  for (const sx of [-1, 1]) {
    const leaf = group(sx * (gate - 0.016), 0, 0);
    leaf.rotation.y = sx * 1.25;
    leaf.add(box(0.07, 0.003, 0.003, K.iron, -sx * 0.035, 0.07, 0, FLAT), box(0.07, 0.003, 0.003, K.iron, -sx * 0.035, 0.012, 0, FLAT));
    for (let i = 0; i < 5; i++) {
      const x = -sx * (0.006 + i * 0.015);
      leaf.add(box(0.0025, 0.07, 0.0025, K.iron, x, 0.04, 0, FLAT), P(G.cone(0.003, 0.01, 4), gilt(), x, 0.08, 0, FLAT));
    }
    leaf.add(P(G.tor(0.012, 0.002, 3, 10), gilt(), -sx * 0.035, 0.044, 0, FLAT));
    g.add(leaf);
  }
  return g;
}

/**
 * The lion of Knidos: a great stone lion lying on its plinth, forepaws out, its mane in heavy
 * locks, looking out over the forecourt. When the face is finished, after the mummy's fright, it
 * opens its jaws in a long yawn (in step with `wzNightMuseumScene`, every 16 seconds). Nose to +z.
 */
export function wzStoneLion({ every = 16 } = {}) {
  const g = group();
  const st = '#e7dcc6';
  const sh = '#cdbf9f';
  const dk = '#b3a37f';
  g.add(blk(0.16, 0.03, 0.1, K.stoneShade, 0, 0, 0), blk(0.17, 0.008, 0.11, K.stone, 0, 0.03, 0));
  const y = 0.038;
  // the body lying, the haunch, the tail round the flank
  g.add(ball(1, st, -0.02, y + 0.028, -0.01, { s: [0.04, 0.03, 0.065] }, 8, 6));
  g.add(ball(1, st, -0.03, y + 0.026, -0.05, { s: [0.035, 0.03, 0.03] }, 7, 5));
  g.add(P(bar([[-0.05, y + 0.008, -0.06], [-0.055, y + 0.006, -0.02], [-0.048, y + 0.008, 0.02], [-0.04, y + 0.016, 0.03]], 0.004, { sides: 4 }), sh, 0, 0, 0, FLAT));
  for (const sx of [-1, 1]) {
    g.add(blk(0.016, 0.014, 0.05, st, sx * 0.018, y, 0.045), box(0.018, 0.01, 0.016, sh, sx * 0.018, y + 0.006, 0.072, FLAT));
    for (const t of [-1, 0, 1]) g.add(box(0.004, 0.004, 0.004, dk, sx * 0.018 + t * 0.005, y + 0.004, 0.081, FLAT));
  }
  // the head on its mane: the lower jaw opens for the yawn
  const head = live(group(0, y + 0.06, 0.035));
  head.add(ball(1, sh, 0, 0, -0.008, { s: [0.04, 0.042, 0.032] }, 8, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    head.add(ball(0.012, sh, Math.sin(a) * 0.036, Math.cos(a) * 0.036, -0.004, FLAT, 5, 4));
  }
  head.add(ball(1, st, 0, 0.004, 0.022, { s: [0.026, 0.026, 0.024] }, 7, 5));
  head.add(blk(0.024, 0.012, 0.026, st, 0, -0.008, 0.036));
  head.add(box(0.012, 0.008, 0.006, dk, 0, -0.002, 0.05, FLAT));
  for (const sx of [-1, 1]) {
    head.add(box(0.008, 0.003, 0.004, dk, sx * 0.011, 0.012, 0.042, FLAT));
    head.add(ball(0.008, sh, sx * 0.022, 0.03, 0.004, FLAT, 5, 3));
  }
  const jaw = live(group(0, -0.016, 0.026));
  jaw.add(blk(0.022, 0.008, 0.024, st, 0, -0.008, 0.012));
  jaw.add(box(0.016, 0.004, 0.02, '#c96a5a', 0, 0.001, 0.012, FLAT));
  head.add(jaw);
  g.add(head);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.4, every);
    const yawn = c < 0 ? 0 : hump(c, 8.4, 10.2);
    jaw.rotation.x = smooth(yawn * 1.4) * 0.7;
    head.rotation.x = -yawn * 0.35;
    head.rotation.y = c >= 0 && c > 10.2 && c < 11.6 ? Math.sin((c - 10.2) * 4.5) * 0.12 : Math.sin(env.t * 0.25 + ph) * 0.08;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The stone friend from Easter Island: a dark basalt head and shoulders on a plinth, the heavy
 * brow, long nose and long ears, a pigeon sitting on top of its head. Looks to +z.
 */
export function wzMoai() {
  const g = group();
  const rock = '#6d6370';
  const dark = '#544b58';
  g.add(blk(0.08, 0.03, 0.07, K.stoneShade, 0, 0, 0), blk(0.086, 0.006, 0.076, K.stone, 0, 0.03, 0));
  g.add(P(frustum(0.06, 0.042, 0.052, 0.036, 0.06), rock, 0, 0.036, -0.004));
  for (const sx of [-1, 1]) g.add(box(0.006, 0.04, 0.03, dark, sx * 0.03, 0.06, 0.004, { r: [0, 0, sx * 0.1] }));
  // the head: long, the brow standing out, the nose long and flat, the lips pursed
  g.add(P(frustum(0.046, 0.04, 0.05, 0.044, 0.1), rock, 0, 0.094, -0.002));
  g.add(blk(0.052, 0.014, 0.012, dark, 0, 0.162, 0.018));
  g.add(P(frustum(0.014, 0.018, 0.008, 0.008, 0.05, 0, 0.008), dark, 0, 0.114, 0.022, { r: [0, 0, 0] }));
  g.add(box(0.026, 0.008, 0.012, dark, 0, 0.11, 0.02, FLAT));
  for (const sx of [-1, 1]) {
    g.add(box(0.012, 0.008, 0.006, '#2e2833', sx * 0.012, 0.152, 0.022, FLAT));
    g.add(box(0.008, 0.06, 0.014, dark, sx * 0.028, 0.13, -0.004));
  }
  g.add(blk(0.054, 0.012, 0.048, dark, 0, 0.194, -0.002));
  // the pigeon on its head
  g.add(ball(1, '#8d93a8', 0, 0.216, 0, { s: [0.012, 0.011, 0.018] }, 6, 4), ball(0.007, '#a9afc2', 0, 0.228, 0.012, FLAT, 5, 3));
  g.add(box(0.005, 0.003, 0.006, '#ffab3a', 0, 0.226, 0.021, FLAT));
  return g;
}

/**
 * A winged bull of Assyria: a stone block carved as a bull with a man's bearded head under a tall
 * crown, the wings swept back along its side, five legs (as the sculptors gave them, so that it
 * looks right from the front and from the side). Nose to +z.
 */
export function wzLamassu() {
  const g = group();
  const st = '#e3d5b8';
  const sh = '#c9b690';
  const dk = '#a8936a';
  // the plinth, with a band
  g.add(blk(0.068, 0.012, 0.16, K.stoneShade, 0, 0, 0), box(0.07, 0.004, 0.162, sh, 0, 0.012, 0, FLAT));
  // the body: a block with a deep chest and a round haunch
  g.add(blk(0.04, 0.042, 0.1, st, 0, 0.044, -0.006));
  g.add(ball(1, st, 0, 0.068, 0.036, { s: [0.022, 0.026, 0.026] }, 8, 6), ball(1, st, 0, 0.066, -0.048, { s: [0.021, 0.022, 0.022] }, 8, 6));
  // five legs (two seen from the front, four from the side), each with a hoof
  for (const [x, z] of [[-0.013, 0.05], [0.013, 0.05], [-0.013, -0.052], [0.013, -0.052], [0.013, 0.022]]) {
    g.add(blk(0.011, 0.034, 0.013, st, x, 0.016, z), blk(0.013, 0.006, 0.015, dk, x, 0.014, z));
  }
  // the wings: tiers of feathers along each flank, sweeping up toward the back
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const L = 0.1 - k * 0.018;
      g.add(box(0.004, 0.012, L, k % 2 ? sh : st, sx * (0.023 + k * 0.001), 0.074 + k * 0.011, -0.014 - k * 0.006 - L * 0.08, { r: [-0.16, 0, 0], noCast: true }));
      for (let f = 0; f < 4 - k; f++) g.add(box(0.0045, 0.009, 0.002, dk, sx * (0.023 + k * 0.001), 0.071 + k * 0.011 + f * 0.0008, 0.03 - k * 0.012 - f * 0.02, FLAT));
    }
  }
  // the head: a calm face, a long beard of curls, the horned crown with its feather rim
  g.add(blk(0.032, 0.04, 0.028, st, 0, 0.072, 0.056));
  g.add(box(0.008, 0.008, 0.004, st, 0, 0.098, 0.071, FLAT));
  for (const sx of [-1, 1]) {
    g.add(box(0.007, 0.003, 0.002, '#5a4a38', sx * 0.008, 0.103, 0.0705, FLAT));
    g.add(box(0.004, 0.012, 0.008, sh, sx * 0.018, 0.1, 0.058, FLAT));
  }
  g.add(box(0.012, 0.002, 0.002, '#8a7a5a', 0, 0.091, 0.0705, FLAT));
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 4 - (r > 2 ? 1 : 0); i++) {
      const n = 4 - (r > 2 ? 1 : 0);
      g.add(ball(0.0042, r % 2 ? sh : st, (i - (n - 1) / 2) * 0.0075, 0.084 - r * 0.007, 0.071 - r * 0.001, FLAT, 4, 3));
    }
  }
  g.add(P(frustum(0.03, 0.028, 0.026, 0.024, 0.028), sh, 0, 0.11, 0.056));
  for (let i = 0; i < 3; i++) g.add(P(G.tor(0.0155 - i * 0.0008, 0.0016, 3, 10), st, 0, 0.115 + i * 0.008, 0.056, { r: [RIGHT, 0, 0], s: [1, 0.95, 1], noCast: true }));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    g.add(box(0.004, 0.007, 0.003, st, Math.sin(a) * 0.012, 0.14, 0.056 + Math.cos(a) * 0.011, { r: [0, a, 0], noCast: true }));
  }
  // the tail, ending in a curled tuft
  g.add(P(bar([[0, 0.07, -0.068], [0, 0.058, -0.078], [0.002, 0.036, -0.08], [0.004, 0.024, -0.077]], 0.0035, { sides: 4 }), sh, 0, 0, 0, FLAT));
  g.add(ball(0.006, dk, 0.004, 0.022, -0.076, FLAT, 5, 4));
  return g;
}

/**
 * The school party drawing the treasures: four children on folding stools in an arc, each with a
 * sketchbook on the knee and a pencil, backpacks dropped in a heap, one child drawing the pigeon
 * instead. They face -z (toward what they draw); about 0.24 across.
 */
export function wzSketchers({ seed = 1 } = {}) {
  const g = group();
  const coats = ['#ffcb47', '#e4483c', '#2f6fd0', '#2fb85a', '#ff8fb0'];
  [[-0.09, 0.0], [-0.035, 0.02], [0.03, 0.02], [0.085, 0.0]].forEach(([x, z], i) => {
    const kid = group(x, 0, z);
    kid.rotation.y = Math.PI + (x * 2.2);
    kid.add(cyl(0.012, 0.014, 0.026, 4, K.iron, 0, 0, 0, FLAT), box(0.026, 0.004, 0.022, '#2f7d5b', 0, 0.027, 0, FLAT));
    const body = group(0, 0.028, 0, ...personParts(coats[(i + seed) % 5], { head: SKIN[(i + seed) % 3], hat: i === 2 ? '#c8232c' : null }));
    body.scale.setScalar(0.62);
    kid.add(body);
    kid.add(box(0.03, 0.003, 0.022, K.white, 0, 0.066, 0.016, { r: [0.9, 0, 0], noCast: true }));
    kid.add(box(0.026, 0.0015, 0.016, '#d8d0c4', 0, 0.067, 0.0175, { r: [0.9, 0, 0], noCast: true }));
    kid.add(box(0.002, 0.002, 0.018, '#ffcb47', 0.01, 0.07, 0.022, { r: [0.4, 0.3, 0], noCast: true }));
    g.add(kid);
  });
  // the heap of backpacks
  for (const [x, z, c] of [[0.0, -0.035, '#7a5cc9'], [0.02, -0.03, '#2fb8a8'], [0.01, -0.045, '#f08a3c']]) g.add(blk(0.02, 0.022, 0.014, c, x, 0, z, { r: [0, x * 20, 0.2] }));
  return g;
}

/**
 * An ice-cream van: pale with a stripe, a giant cone with a scoop on its roof, a serving hatch
 * with the seller leaning out and a cone in his hand, a child on tiptoe at the hatch. Nose to +x.
 */
export function wzIceCreamVan({ seed = 1 } = {}) {
  const g = group();
  const body = '#fff6e6';
  const stripe = ['#ff8fb0', '#7fd4ff', '#ffcb47'][seed % 3];
  for (const [x, z] of [[0.06, 0.035], [0.06, -0.035], [-0.06, 0.035], [-0.06, -0.035]]) g.add(cyl(0.016, 0.016, 0.01, 8, K.black, x, 0.016, z, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(blk(0.2, 0.09, 0.08, body, -0.01, 0.012, 0));
  g.add(blk(0.05, 0.05, 0.078, body, 0.105, 0.012, 0));
  g.add(box(0.026, 0.03, 0.08, K.window, 0.118, 0.046, 0, { r: [0, 0, 0.35], noCast: true }));
  g.add(box(0.255, 0.012, 0.082, stripe, 0.01, 0.04, 0, FLAT));
  g.add(box(0.2, 0.006, 0.082, stripe, -0.01, 0.1, 0, FLAT));
  // the hatch on the +z side with its awning and the seller
  g.add(box(0.08, 0.044, 0.004, K.night, -0.02, 0.07, 0.04, FLAT));
  g.add(box(0.09, 0.004, 0.03, stripe, -0.02, 0.096, 0.052, { r: [-0.3, 0, 0], noCast: true }));
  g.add(...personParts('#fffaf0', { head: SKIN[seed % 3], hat: '#fffaf0', x: -0.02, y: -0.034, z: 0.026 }));
  g.add(box(0.08, 0.004, 0.012, '#d8d0c4', -0.02, 0.05, 0.046, FLAT));
  // the giant cone on the roof
  g.add(P(G.cone(0.026, 0.07, 8), '#d9a35f', -0.03, 0.137, 0, { r: [Math.PI, 0, 0] }));
  g.add(ball(0.03, '#ff9fc4', -0.03, 0.18, 0, null, 8, 6), ball(0.006, '#c8232c', -0.03, 0.212, 0, FLAT, 5, 3));
  g.add(box(0.004, 0.02, 0.004, '#5a3a22', -0.02, 0.2, 0.01, { r: [0.3, 0, -0.3], noCast: true }));
  // the child at the hatch on tiptoe
  const kid = group(-0.02, 0.004, 0.08, ...personParts('#2fb85a', { head: SKIN[(seed + 2) % 3] }));
  kid.scale.setScalar(0.66);
  g.add(kid);
  return g;
}

// ---------------------------------------------------------------- R: the little scene

/** The mummy case standing, its back half (the lid is apart): gold, with bands of blue. Face to +z. */
function caseParts(front) {
  const gold = '#e8b84a';
  const blue = '#2f5fb0';
  const p = [];
  const z = front ? 0.008 : -0.008;
  const sz = front ? 1 : -1;
  p.push(P(frustum(0.06, 0.016, 0.048, 0.016, 0.16), gold, 0, 0.012, z));
  p.push(ball(1, gold, 0, 0.17, z, { s: [0.032, 0.03, 0.016] }, 8, 5));
  if (front) {
    p.push(box(0.03, 0.034, 0.004, '#e7c08a', 0, 0.165, z + 0.01, FLAT));
    for (const sx of [-1, 1]) {
      p.push(box(0.01, 0.003, 0.003, K.black, sx * 0.008, 0.172, z + 0.0125, FLAT));
      p.push(box(0.012, 0.05, 0.004, blue, sx * 0.024, 0.15, z + 0.006, FLAT));
    }
    p.push(box(0.006, 0.02, 0.004, '#2e2833', 0, 0.14, z + 0.012, FLAT));
    for (let i = 0; i < 4; i++) p.push(box(0.05 - i * 0.003, 0.006, 0.004, i % 2 ? blue : '#c8232c', 0, 0.12 - i * 0.022, z + 0.009, FLAT));
    p.push(beam([-0.018, 0.13, z + 0.012], [0.012, 0.106, z + 0.012], 0.005, blue, FLAT), beam([0.018, 0.13, z + 0.012], [-0.012, 0.106, z + 0.012], 0.005, blue, FLAT));
    p.push(box(0.02, 0.008, 0.004, gilt(), 0, 0.03, z + 0.009, FLAT));
  } else {
    p.push(box(0.05, 0.15, 0.004, '#3a2a22', 0, 0.09, 0.001, FLAT));
  }
  return p;
}

/** A mummy, about 0.15 tall, facing +z: wrapped, the bandages in bands, two eyes peering out. */
function mummyParts(arms) {
  const wrap = '#efe6d0';
  const band = '#d8ccb0';
  const p = [cyl(0.018, 0.02, 0.1, 7, wrap, 0, 0, 0), ball(0.022, wrap, 0, 0.122, 0, null, 7, 5)];
  for (const y of [0.02, 0.045, 0.07, 0.092, 0.115, 0.132]) p.push(cyl(0.0205, 0.0205, 0.004, 7, band, 0, y, 0, { r: [0.15, 0, 0.1], noCast: true }));
  for (const sx of [-1, 1]) p.push(box(0.008, 0.005, 0.003, K.black, sx * 0.008, 0.126, 0.021, FLAT), box(0.004, 0.004, 0.0032, K.white, sx * 0.008, 0.126, 0.0215, FLAT));
  if (arms === 'out') for (const sx of [-1, 1]) p.push(blk(0.012, 0.012, 0.05, wrap, sx * 0.022, 0.08, 0.025));
  else for (const sx of [-1, 1]) p.push(blk(0.012, 0.05, 0.012, wrap, sx * 0.024, 0.1, 0, { r: [0, 0, sx * 0.35] }));
  // the loose end of a bandage trailing behind
  p.push(box(0.008, 0.002, 0.04, band, 0.006, 0.05, -0.03, { r: [0.4, 0, 0], noCast: true }));
  return p;
}

/** The schoolteacher, facing +z: a cardigan, a skirt, a bun, glasses, a clipboard; or arms up in a scream. */
function teacherParts(scream) {
  const p = [
    P(G.cone(0.03, 0.06, 7), '#7a5cc9', 0, 0.03, 0),
    cyl(0.019, 0.023, 0.05, 7, '#c8643f', 0, 0.05, 0),
    ball(0.02, SKIN[0], 0, 0.122, 0, null, 7, 5),
    ball(0.012, '#8a5a3c', 0, 0.14, -0.014, FLAT, 6, 4),
    ball(0.019, '#8a5a3c', 0, 0.128, -0.006, { s: [1, 0.9, 1], noCast: true }, 7, 5),
  ];
  for (const sx of [-1, 1]) p.push(P(G.tor(0.006, 0.0012, 3, 8), K.black, sx * 0.008, 0.124, 0.019, FLAT));
  if (scream) {
    for (const sx of [-1, 1]) p.push(blk(0.01, 0.05, 0.01, '#c8643f', sx * 0.026, 0.1, 0, { r: [0, 0, sx * 0.4] }));
    p.push(ball(0.006, '#5a2a2a', 0, 0.112, 0.019, FLAT, 5, 4));
  } else {
    p.push(box(0.03, 0.04, 0.004, '#b9773f', 0.0, 0.08, 0.026, { r: [-0.4, 0, 0] }), box(0.026, 0.03, 0.002, K.white, 0, 0.082, 0.029, { r: [-0.4, 0, 0], noCast: true }));
  }
  return p;
}

/**
 * For the British Museum's forecourt (stand it at the face centre, reach 1): night at the museum.
 * The mummy case at (-0.16, 0.16) creaks open and the mummy shuffles out, arms out, toward the
 * schoolteacher at (0.22, 0.34), who is watching her class draw. She turns round; they see each
 * other; both scream and jump, and run opposite ways: the mummy back into its case, slamming the
 * lid, the teacher off east to (0.6, 0.37), where she crouches and peeps, then creeps back to her
 * class. The stone lion yawns (it keeps its own time, in step). Every `every` seconds again.
 */
export function wzNightMuseumScene({ every = 16 } = {}) {
  const g = group();
  const CX = -0.16;
  const CZ = 0.16;
  g.add(blk(0.08, 0.012, 0.05, K.stoneShade, CX, 0, CZ));
  const back = group(CX, 0.012, CZ, ...caseParts(false));
  g.add(back);
  // the lid, hinged on its west edge
  const lid = live(group(CX - 0.03, 0.012, CZ + 0.002));
  lid.add(...caseParts(true).map((m) => {
    m.position.x += 0.03;
    return m;
  }));
  g.add(lid);
  const walking = ghost(fuse('wzMummyWalk', () => mummyParts('out')));
  const fright = ghost(fuse('wzMummyFright', () => mummyParts('up')));
  const calm = ghost(fuse('wzTeacher', () => teacherParts(false)));
  const scream = ghost(fuse('wzTeacherScream', () => teacherParts(true)));
  for (const f of [walking, fright, calm, scream]) {
    f.rotation.order = 'YXZ';
    g.add(f);
  }
  span(g, [[-0.22, 0.01, 0.1], [0.66, 0.2, 0.42]]);
  const out = [[CX, CZ + 0.026], [CX, CZ + 0.07], [-0.06, 0.32], [0.09, 0.34]];
  const outLen = pathLength(out);
  // she bolts east along the path and crouches behind the nose of the ice-cream van (at x 0.55)
  const home = [[0.22, 0.345], [0.36, 0.37], [0.49, 0.372]];
  const homeLen = pathLength(home);
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.4, every);
    // the lid: opens at 0.4..1.4, stands open, slams at about 7.2
    let open = 0;
    if (c >= 0) open = smooth((c - 0.4) / 1.0) * (1 - smooth((c - 7.0) / 0.25));
    lid.rotation.y = -open * 2.2;
    // the mummy
    let mx = CX;
    let mz = CZ + 0.004;
    let mh = 0;
    let my = 0;
    let scared = false;
    let shown = c >= 0 && c > 1.3 && c < 7.15;
    if (shown) {
      if (c < 4.5) {
        const d = clamp01((c - 1.4) / 3.0) * outLen;
        along(out, d, spot);
        mx = spot.x;
        mz = spot.z;
        mh = spot.heading;
        my = Math.abs(Math.sin(c * 7)) * 0.006;
      } else if (c < 5.3) {
        along(out, outLen, spot);
        mx = spot.x;
        mz = spot.z;
        mh = RIGHT + Math.sin(c * 30) * 0.1;
        my = hump(c, 4.5, 5.0) * 0.05;
        scared = true;
      } else {
        // the dash back, fast, into the case
        const d = (1 - clamp01((c - 5.3) / 1.6)) * outLen;
        along(out, d, spot);
        mx = spot.x;
        mz = spot.z;
        mh = spot.heading + Math.PI;
        my = Math.abs(Math.sin(c * 16)) * 0.014;
        scared = true;
        if (d < 0.01) shown = false;
      }
    }
    walking.visible = shown && !scared;
    fright.visible = shown && scared;
    for (const f of [walking, fright]) {
      f.position.set(mx, my, mz);
      f.rotation.set(0, mh, 0);
    }
    // the teacher
    let tx = home[0][0];
    let tz = home[0][1];
    let th = 0.6;
    let ty = 0;
    let fear = false;
    let crouch = 1;
    if (c >= 0) {
      if (c < 3.9) {
        th = 0.6 + Math.sin(c * 1.1) * 0.2;
      } else if (c < 4.4) {
        th = lerp(0.6, -RIGHT, smooth((c - 3.9) / 0.5));
      } else if (c < 5.3) {
        th = -RIGHT;
        ty = hump(c, 4.5, 5.0) * 0.06;
        fear = true;
      } else if (c < 7.2) {
        along(home, clamp01((c - 5.3) / 1.6) * homeLen, spot);
        tx = spot.x;
        tz = spot.z;
        th = spot.heading;
        ty = Math.abs(Math.sin(c * 16)) * 0.016;
        fear = true;
      } else if (c < 10.5) {
        // crouched, peeping back toward the case, trembling
        tx = home[2][0];
        tz = home[2][1];
        th = -RIGHT + Math.sin(c * 1.5) * 0.4;
        crouch = 0.8;
        tx += Math.sin(c * 40) * 0.0015;
      } else if (c < 13.5) {
        along(home, (1 - clamp01((c - 10.5) / 3)) * homeLen, spot);
        tx = spot.x;
        tz = spot.z;
        th = spot.heading + Math.PI;
        ty = Math.abs(Math.sin(c * 6)) * 0.006;
      }
    }
    calm.visible = !fear;
    scream.visible = fear;
    for (const f of [calm, scream]) {
      f.position.set(tx, ty, tz);
      f.rotation.set(0, th, 0);
      f.scale.set(1, crouch, 1);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- B: King's Cross and the canal

/**
 * King's Cross: a plain front of yellow brick with two great arched windows, one for each shed,
 * the clock tower standing on the pier between them, a low glazed arcade along the foot, and
 * behind, the two round-roofed sheds of brick and glass. Front to +z; 0.5 wide, the front at
 * z = 0.14, the sheds back to z = -0.5.
 */
export function wzKingsCross() {
  const g = group();
  const Y = K.yellow;
  const YS = K.yellowShade;
  const W = 0.5;
  const FZ = 0.14;
  const H = 0.3;
  const glassShed = '#bfe6f2';
  // the front wall with its two great arches, and the plates of glass behind them
  const front = group(0, 0, FZ);
  front.add(P(holed(W, H, 0.03, [[-0.125, 0.07, 0.19, 0.09, 1], [0.125, 0.07, 0.19, 0.09, 1]], null, 8), Y, 0, 0, -0.03));
  for (const sx of [-1, 1]) {
    front.add(box(0.2, 0.2, 0.004, '#a9d8e8', sx * 0.125, 0.16, -0.026, FLAT));
    // the glazing bars: mullions and transoms in the arch
    for (const x of [-0.06, -0.03, 0, 0.03, 0.06]) {
      const top = 0.16 + Math.sqrt(Math.max(0, 0.095 ** 2 - x * x));
      front.add(box(0.003, top - 0.07, 0.004, '#f1e9da', sx * 0.125 + x, 0.07 + (top - 0.07) / 2, -0.022, FLAT));
    }
    for (const y of [0.1, 0.13, 0.16, 0.19]) front.add(box(0.19, 0.003, 0.004, '#f1e9da', sx * 0.125, y, -0.022, FLAT));
    front.add(P(bar(Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI;
      return [sx * 0.125 + Math.cos(a) * 0.1, 0.16 + Math.sin(a) * 0.1, 0.002];
    }), 0.006, { sides: 4 }), YS, 0, 0, 0, FLAT));
  }
  // the low arcade along the foot: a glazed loggia of little arches
  front.add(P(holed(W + 0.02, 0.065, 0.012, bays(9, 0.054, (x) => [[x, 0.006, 0.036, 0.034, 1]])), YS, 0, 0, 0.0));
  front.add(box(W, 0.06, 0.004, shopLight(), 0, 0.034, -0.004, FLAT));
  front.add(box(W + 0.03, 0.008, 0.02, Y, 0, 0.069, 0.006));
  front.add(blk(W + 0.01, 0.012, 0.034, YS, 0, H - 0.012, -0.016));
  // the side piers, broad
  for (const sx of [-1, 1]) front.add(blk(0.04, H + 0.02, 0.04, Y, sx * (W / 2 - 0.01), 0, -0.02));
  g.add(front);
  // the clock tower on the middle pier
  const T = group(0, 0, FZ - 0.03);
  T.add(blk(0.06, H + 0.02, 0.06, Y, 0, 0, 0));
  T.add(blk(0.072, 0.11, 0.072, Y, 0, H, 0));
  for (let k = 0; k < 4; k++) {
    const a = k * RIGHT;
    const f = group(Math.sin(a) * 0.037, H + 0.055, Math.cos(a) * 0.037);
    f.rotation.y = a;
    f.add(cyl(0.024, 0.024, 0.004, 14, K.white, 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
    f.add(P(G.tor(0.024, 0.003, 3, 14), K.iron, 0, 0, 0.002, FLAT));
    f.add(box(0.002, 0.016, 0.002, K.black, 0, 0.006, 0.004, FLAT), box(0.011, 0.002, 0.002, K.black, 0.004, 0, 0.004, FLAT));
    T.add(f);
  }
  T.add(blk(0.084, 0.01, 0.084, YS, 0, H + 0.11, 0));
  T.add(blk(0.05, 0.05, 0.05, Y, 0, H + 0.12, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.026, k, H + 0.13);
    s.add(box(0.014, 0.026, 0.004, K.night, 0, 0.014, 0, FLAT));
    T.add(s);
  }
  T.add(blk(0.06, 0.008, 0.06, YS, 0, H + 0.17, 0));
  T.add(P(G.cone(0.04, 0.05, 4), K.slate, 0, H + 0.203, 0, { r: [0, Math.PI / 4, 0] }));
  T.add(cyl(0.002, 0.002, 0.04, 4, K.iron, 0, H + 0.228, 0, FLAT), box(0.022, 0.002, 0.002, K.iron, 0, H + 0.255, 0, FLAT));
  g.add(T);
  // the two sheds: brick side walls with arches, a round glass roof with ribs, a ridge vent
  const SL = 0.62;
  const SZ = FZ - 0.03 - SL / 2;
  for (const sx of [-1, 1]) {
    const cx = sx * 0.125;
    g.add(blk(0.25, 0.13, SL, Y, cx, 0, SZ));
    const roof = turnedVault(0.24, SL);
    g.add(P(roof, glassShed, cx, 0.13, SZ, FLAT));
    for (let i = 0; i < 7; i++) {
      const z = SZ - SL / 2 + 0.03 + i * ((SL - 0.06) / 6);
      g.add(P(G.tor(0.12, 0.004, 3, 14, Math.PI), '#8c9ab3', cx, 0.13, z, FLAT));
    }
    g.add(blk(0.03, 0.02, SL, '#8c9ab3', cx, 0.245, SZ));
    g.add(blk(0.036, 0.004, SL, K.slateDark, cx, 0.265, SZ));
    const side = sideOf(cx, SZ, 0.125, sx > 0 ? 1 : 3);
    side.add(...skin(SL, 0.13, bays(9, 0.066, (x) => [[x, 0.02, 0.036, 0.06, 1]]), Y, { dark: K.night }));
    g.add(side);
  }
  g.add(blk(0.03, 0.15, SL, YS, 0, 0, SZ));
  // the shed ends at the north, glazed under their arches
  for (const sx of [-1, 1]) {
    g.add(P(halfDisc(0.12), '#a9d8e8', sx * 0.125, 0.13, SZ - SL / 2 - 0.002, FLAT));
    g.add(P(G.tor(0.12, 0.005, 3, 14, Math.PI), '#8c9ab3', sx * 0.125, 0.13, SZ - SL / 2, FLAT));
    for (const x of [-0.06, 0, 0.06]) g.add(box(0.004, Math.sqrt(0.12 ** 2 - x * x), 0.004, '#8c9ab3', sx * 0.125 + x, 0.13 + Math.sqrt(0.12 ** 2 - x * x) / 2, SZ - SL / 2 - 0.003, FLAT));
  }
  return g;
}

/** A half disc in XY, standing on its diameter, seen from both sides. */
function halfDisc(r) {
  return geo(`wzHalfDisc|${r}`, () => {
    const s = new THREE.Shape();
    s.moveTo(r, 0);
    s.absarc(0, 0, r, 0, Math.PI, false);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false, curveSegments: 10 });
  });
}

/** A half cylinder along Z: the round roof of a shed, `w` wide and `len` long, its base on y = 0. */
function turnedVault(w, len) {
  return geo(`wzTurnedVault|${w}|${len}`, () => {
    const c = new THREE.CylinderGeometry(w / 2, w / 2, len, 14, 1, true, -RIGHT, Math.PI);
    c.rotateX(-RIGHT);
    return c;
  });
}

/**
 * The three gasholder frames by the canal, kept and joined: rings of slim iron columns tied by
 * lattice girders, and inside them round blocks of flats of different heights, balconies all
 * round, a garden on one roof. Along X, about 0.5 long.
 */
export function wzGasholders() {
  const g = group();
  const iron = '#4f5f7a';
  const frames = [[-0.15, 0.32, 0.18, '#e9dcc4'], [0.0, 0.32, 0.26, '#d8e2ea'], [0.15, 0.32, 0.12, '#e6d6c8']];
  frames.forEach(([x, h, flats, wall], f) => {
    const R = 0.088;
    const cols = 12;
    for (let i = 0; i < cols; i++) {
      const a = (i / cols) * TAU;
      const px = x + Math.sin(a) * R;
      const pz = Math.cos(a) * R;
      // where two frames meet, they share columns: skip the ones inside a neighbour
      if (f > 0 && Math.hypot(px - frames[f - 1][0], pz) < R - 0.005) continue;
      g.add(cyl(0.0035, 0.0045, h, 5, iron, px, 0, pz, FLAT));
      g.add(box(0.01, 0.008, 0.01, iron, px, h + 0.004, pz, FLAT));
    }
    for (const y of [h * 0.36, h * 0.68, h]) g.add(P(G.tor(R, 0.003, 3, 24), iron, x, y, 0, { r: [RIGHT, 0, 0], noCast: true }));
    // the lattice between the top two rings: diagonal braces all round
    for (let i = 0; i < cols; i++) {
      const a = (i / cols) * TAU;
      const b = ((i + 1) / cols) * TAU;
      g.add(beam([x + Math.sin(a) * R, h * 0.68, Math.cos(a) * R], [x + Math.sin(b) * R, h, Math.cos(b) * R], 0.0025, iron, FLAT));
    }
    // the flats inside
    const r = R - 0.02;
    g.add(cyl(r, r, flats, 14, wall, x, 0, 0));
    for (let k = 1; k * 0.034 < flats; k++) {
      g.add(cyl(r + 0.006, r + 0.006, 0.004, 14, '#5a6070', x, k * 0.034, 0, FLAT));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU + k * 0.3;
        g.add(box(0.016, 0.018, 0.003, K.window, x + Math.sin(a) * (r + 0.001), k * 0.034 - 0.014, Math.cos(a) * (r + 0.001), { r: [0, a, 0], noCast: true }));
      }
    }
    g.add(cyl(r + 0.004, r + 0.004, 0.006, 14, '#c8c8d6', x, flats, 0));
    if (f === 0) {
      // a garden on the roof, with a little tree
      g.add(cyl(r - 0.01, r - 0.01, 0.006, 14, '#6fcf5c', x, flats + 0.004, 0, FLAT));
      g.add(cyl(0.003, 0.004, 0.03, 4, K.woodDark, x + 0.02, flats + 0.01, 0.01), ball(0.018, '#3dbb5a', x + 0.02, flats + 0.05, 0.01, null, 6, 4));
    }
  });
  return g;
}

/**
 * The Granary: a long warehouse of yellow-grey brick, four floors of arched windows, a loading
 * gable in the middle with its hoist, and before it the square's fountains: rows of jets that
 * rise and fall in waves. Front to +z, 0.56 long, the fountains out to z = 0.14.
 */
export function wzGranary() {
  const g = group();
  const brick = '#d8c08e';
  const shade = '#bfa774';
  const W = 0.56;
  const D = 0.12;
  const H = 0.2;
  g.add(blk(W - 0.02, H, 0.088, brick, 0, 0, -0.009));
  const front = sideOf(0, 0, D / 2, 0);
  front.add(...skin(W, H, bays(11, 0.05, (x) => [0, 1, 2, 3].map((r) => [x, mm(0.016 + r * 0.046), 0.024, 0.024, 1])), brick, { dark: shopLight() }));
  for (const y of [0.046, 0.092, 0.138]) front.add(box(W + 0.002, 0.004, 0.008, shade, 0, y + 0.002, 0.002, FLAT));
  g.add(front);
  g.add(P(ridgeRoof(D + 0.02, W + 0.02, 0.05), K.slate, 0, H, 0, { r: [0, RIGHT, 0] }));
  // the middle gable, its loading doors and hoist beam
  g.add(blk(0.12, H + 0.02, D + 0.02, brick, 0, 0, 0.006));
  g.add(P(holed(0.12, 0.001, 0.01, [], [[0, 0.06]]), brick, 0, H + 0.02, D / 2 + 0.006));
  g.add(P(ridgeRoof(0.13, D + 0.04, 0.06), K.slate, 0, H + 0.02, 0.006));
  for (let r = 0; r < 4; r++) g.add(box(0.03, 0.034, 0.004, '#7a3f2a', 0, 0.02 + r * 0.048 + 0.017, D / 2 + 0.017, FLAT));
  g.add(box(0.006, 0.006, 0.05, K.woodDark, 0, H + 0.04, D / 2 + 0.03, FLAT), P(bar([[0, H + 0.036, D / 2 + 0.05], [0, H - 0.04, D / 2 + 0.05]], 0.0012, { sides: 3 }), K.iron, 0, 0, 0, FLAT));
  g.add(blk(0.016, 0.014, 0.014, '#b9773f', 0, H - 0.055, D / 2 + 0.05));
  // the fountains: four rows of jets
  const jets = [];
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 9; i++) {
      const x = -0.2 + i * 0.05;
      const z = D / 2 + 0.05 + r * 0.035;
      g.add(cyl(0.006, 0.006, 0.002, 6, '#8c9ab3', x, 0, z, FLAT));
      const j = live(P(G.cyl(0.003, 0.0045, 1, 5), glow('#dff4ff', '#bfe9fb', 0.25), x, 0, z, FLAT));
      jets.push([j, i, r]);
      g.add(j);
    }
  }
  g.userData.tick = (env) => {
    for (const [j, i, r] of jets) {
      const h = 0.01 + 0.05 * Math.max(0, Math.sin(env.t * 2.2 - i * 0.6 - r * 0.9));
      j.scale.y = h;
      j.position.y = h / 2;
    }
  };
  g.userData.tick(STILL, 0);
  return ghost(g);
}

/**
 * The trolley that has gone halfway through a wall: a stretch of brick wall with a plain arched
 * sign, and a luggage trolley piled with a trunk and a cage, its front half already gone, a long
 * striped scarf left hanging from the handle. A child stands in front, working up the nerve.
 * Front to +z.
 */
export function wzTrolleyWall() {
  const g = group();
  const brick = '#b8553c';
  g.add(blk(0.18, 0.13, 0.03, brick, 0, 0, 0));
  for (let r = 0; r < 6; r++) g.add(box(0.18, 0.002, 0.031, '#9c4632', 0, 0.02 + r * 0.02, 0, FLAT));
  g.add(blk(0.19, 0.008, 0.036, '#e9dcc4', 0, 0.13, 0));
  g.add(box(0.05, 0.03, 0.004, K.black, 0.04, 0.105, 0.017, FLAT), box(0.044, 0.024, 0.005, '#c8232c', 0.04, 0.105, 0.017, FLAT));
  // the trolley, half in: the back half shows on the +z side
  const t = group(-0.02, 0, 0.015);
  t.add(box(0.05, 0.004, 0.05, '#8c9ab3', 0, 0.02, 0.025));
  for (const sx of [-1, 1]) {
    t.add(cyl(0.006, 0.006, 0.004, 6, K.black, sx * 0.022, 0.006, 0.042, { r: [0, 0, RIGHT], noCast: true }));
    t.add(beam([sx * 0.024, 0.02, 0.05], [sx * 0.024, 0.075, 0.062], 0.004, '#8c9ab3', FLAT));
  }
  t.add(box(0.052, 0.004, 0.004, '#8c9ab3', 0, 0.075, 0.062, FLAT));
  t.add(blk(0.046, 0.03, 0.04, '#7a3f22', 0, 0.022, 0.02), box(0.048, 0.003, 0.042, gilt(), 0, 0.037, 0.02, FLAT));
  t.add(blk(0.03, 0.03, 0.026, '#c9a77a', 0, 0.052, 0.014));
  // the scarf
  for (let i = 0; i < 5; i++) t.add(box(0.006, 0.01, 0.003, i % 2 ? '#c8232c' : '#ffcb47', 0.014, 0.07 - i * 0.01, 0.064, FLAT));
  g.add(t);
  const kid = group(0.05, 0, 0.055, ...personParts('#27376b', { head: SKIN[0] }));
  kid.scale.setScalar(0.7);
  kid.add(P(G.tor(0.016, 0.003, 3, 8), K.black, 0, 0.125, 0.026, FLAT));
  kid.rotation.y = Math.PI * 0.9;
  g.add(kid);
  return g;
}

/**
 * A narrowboat on the canal, nose to +x: a long hull of black and red, the cabin painted in its
 * colours with roses-and-castles panels, brass portholes, a chimney with a wisp of smoke, flower
 * pots and a bicycle on the roof, and by seed a cat asleep or the steerer at the tiller.
 */
export function wzNarrowboat({ seed = 1 } = {}) {
  const g = group();
  const paints = [['#2f7d5b', '#c8232c'], ['#27376b', '#ffcb47'], ['#a92a2a', '#2f7d5b'], ['#7a3fa0', '#ffcb47']];
  const [body, trim] = paints[seed % paints.length];
  const L = 0.2;
  g.add(blk(L, 0.022, 0.044, K.black, 0, -0.012, 0));
  g.add(P(G.cone(0.022, 0.03, 4), K.black, L / 2 + 0.012, -0.001, 0, { r: [0, 0, -RIGHT], s: [1, 1, 1] }));
  g.add(box(L + 0.004, 0.004, 0.046, trim, 0, 0.008, 0, FLAT));
  // the cabin stops short of the stern, leaving a deck for the steerer to stand on
  g.add(blk(0.125, 0.034, 0.038, body, 0.0035, 0.01, 0));
  g.add(blk(0.129, 0.004, 0.042, '#e9dcc4', 0.0035, 0.044, 0));
  g.add(box(0.04, 0.002, 0.04, '#5a4a38', -0.08, 0.011, 0, FLAT));
  for (let i = 0; i < 3; i++) {
    const x = -0.045 + i * 0.025;
    for (const sz of [-1, 1]) {
      g.add(cyl(0.0055, 0.0055, 0.003, 8, gilt(), x, 0.027, sz * 0.0195, { r: [RIGHT, 0, 0], noCast: true }));
      g.add(cyl(0.0035, 0.0035, 0.0034, 8, K.window, x, 0.027, sz * 0.0196, { r: [RIGHT, 0, 0], noCast: true }));
    }
  }
  // the painted panels: a castle and a rose on each side
  for (const sz of [-1, 1]) {
    g.add(box(0.026, 0.016, 0.002, '#f1e3c2', 0.045, 0.027, sz * 0.0198, FLAT));
    g.add(ball(0.005, '#e4483c', 0.04, 0.027, sz * 0.021, FLAT, 5, 3), ball(0.004, '#ff8fb0', 0.05, 0.026, sz * 0.021, FLAT, 4, 3));
  }
  // the chimney, pots, the bicycle
  g.add(cyl(0.004, 0.004, 0.024, 6, K.black, 0.04, 0.046, -0.008), cyl(0.006, 0.006, 0.004, 6, gilt(), 0.04, 0.07, -0.008, FLAT));
  for (const [x, c] of [[-0.048, '#e4483c'], [-0.038, '#ffcb47'], [-0.028, '#b594ff']]) g.add(cyl(0.005, 0.004, 0.008, 6, '#c96a48', x, 0.046, 0.01), ball(0.006, c, x, 0.058, 0.01, FLAT, 5, 3));
  g.add(P(G.tor(0.009, 0.0015, 3, 8), K.black, 0.0, 0.058, 0.0, { r: [RIGHT, 0, 0], noCast: true }), P(G.tor(0.009, 0.0015, 3, 8), K.black, 0.028, 0.058, 0.0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.03, 0.002, 0.002, trim, 0.014, 0.062, 0, FLAT));
  // the stern: the tiller, and the steerer or a cat
  g.add(beam([-L / 2, 0.016, 0], [-L / 2 - 0.03, 0.036, 0], 0.004, gilt(), FLAT));
  if (seed % 2) {
    // the steerer on the stern deck, a hand on the tiller
    const coat = ['#ffcb47', '#2fb8a8'][seed % 2];
    const steer = group(-0.079, 0.012, 0, ...personParts(coat, { head: SKIN[seed % 3], hat: '#26252e' }));
    steer.scale.setScalar(0.7);
    g.add(steer, beam([-0.09, 0.07, 0.006], [-L / 2 - 0.012, 0.03, 0.004], 0.006, coat, FLAT));
  } else {
    g.add(ball(1, '#ff9f3c', 0.06, 0.054, 0.008, { s: [0.014, 0.008, 0.01] }, 6, 4), ball(0.007, '#ff9f3c', 0.072, 0.056, 0.012, FLAT, 5, 3));
  }
  const smoke = live(group(0.04, 0.08, -0.008));
  const puffs = [0, 1].map((k) => {
    const pf = ball(0.008 + k * 0.004, '#f2f0ea', 0, 0, 0, FLAT, 6, 4);
    smoke.add(pf);
    return pf;
  });
  g.add(smoke);
  g.userData.tick = (env, ph = 0) => {
    puffs.forEach((pf, k) => {
      const u = ((env.t * 0.3 + ph + k / 2) % 1 + 1) % 1;
      pf.position.set(-u * 0.03, u * 0.07, 0);
      pf.scale.setScalar(0.5 + u);
      pf.visible = u < 0.9;
    });
    g.rotation.z = Math.sin(env.t * 1.1 + ph) * 0.02;
  };
  g.userData.tick(STILL, 0);
  return ghost(g);
}
wzNarrowboat.level = 'water';

/** The mouth of the tunnel where the line leaves: a brick portal in a green bank. Faces +z. */
export function wzTunnel() {
  const g = group();
  g.add(P(frustum(0.3, 0.12, 0.24, 0.04, 0.1, 0, -0.03), '#6fcf5c', 0, 0, -0.04));
  g.add(P(holed(0.16, 0.13, 0.02, [[0, 0, 0.1, 0.05, 1]], [[0, 0.15]]), '#b8553c', 0, 0, 0.0));
  g.add(box(0.1, 0.1, 0.004, '#1d1a26', 0, 0.05, 0.002, FLAT));
  g.add(blk(0.17, 0.012, 0.03, '#e9dcc4', 0, 0.125, 0.008));
  g.add(P(bar(Array.from({ length: 7 }, (_, i) => {
    const a = (i / 6) * Math.PI;
    return [Math.cos(a) * 0.056, 0.05 + Math.sin(a) * 0.056, 0.022];
  }), 0.006, { sides: 4 }), '#e9dcc4', 0, 0, 0, FLAT));
  for (const sx of [-1, 1]) g.add(blk(0.024, 0.14, 0.03, '#a64f33', sx * 0.082, 0, 0.006));
  g.add(ball(0.04, '#3dbb5a', -0.1, 0.1, -0.03, null, 6, 4), ball(0.03, '#58bf5c', 0.11, 0.09, -0.02, null, 6, 4));
  return g;
}

/**
 * A street piano left out for anyone to play: an upright painted in bright patterns, the lid up,
 * a stool and someone playing with a flourish, a pigeon walking along the top. Front to +z.
 */
export function wzStreetPiano({ seed = 1 } = {}) {
  const g = group();
  const paint = ['#2fb8a8', '#ff8fb0', '#ffcb47'][seed % 3];
  g.add(blk(0.08, 0.07, 0.03, paint, 0, 0, 0));
  g.add(blk(0.084, 0.006, 0.034, '#26252e', 0, 0.07, 0));
  g.add(blk(0.08, 0.006, 0.026, '#26252e', 0, 0.04, 0.026));
  g.add(box(0.076, 0.004, 0.012, K.white, 0, 0.045, 0.03, FLAT));
  for (let i = 0; i < 6; i++) g.add(box(0.004, 0.003, 0.006, K.black, -0.03 + i * 0.012, 0.048, 0.027, FLAT));
  for (const [x, y, c] of [[-0.024, 0.02, '#e4483c'], [0.0, 0.03, '#2f6fd0'], [0.024, 0.018, '#7a5cc9'], [-0.01, 0.055, '#2fb85a']]) g.add(cyl(0.008, 0.008, 0.002, 8, c, x, y, 0.016, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.03, 0.02, 0.002, K.white, 0, 0.062, 0.018, { r: [-0.2, 0, 0], noCast: true }));
  g.add(blk(0.04, 0.026, 0.024, '#5a3a22', 0, 0, 0.07));
  const player = live(group(0, 0.026, 0.07, ...personParts('#e4483c', { head: SKIN[(seed + 1) % 3], hat: '#ffcb47' })));
  g.add(player);
  g.add(ball(1, '#8d93a8', 0.03, 0.086, 0, { s: [0.01, 0.01, 0.015] }, 6, 4), ball(0.006, '#a9afc2', 0.03, 0.098, 0.01, FLAT, 5, 3));
  g.userData.tick = (env, ph = 0) => {
    player.rotation.z = Math.sin((env.t + ph) * 3) * 0.1;
    player.position.y = 0.026 + Math.abs(Math.sin((env.t + ph) * 6)) * 0.004;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- B: the little scene

/** A red steam engine with its tender, nose toward +z, its front at z = 0: about 0.23 long. */
function expressEngineParts() {
  const red = '#c8232c';
  const redDark = '#9c1c24';
  const p = [];
  // the frame, the buffer beam, the boiler, the smokebox, the chimney and dome
  p.push(blk(0.05, 0.012, 0.16, K.black, 0, 0.02, -0.08));
  p.push(blk(0.06, 0.016, 0.008, red, 0, 0.018, -0.004));
  for (const sx of [-1, 1]) p.push(cyl(0.005, 0.005, 0.01, 6, K.black, sx * 0.02, 0.026, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
  p.push(P(G.cyl(0.024, 0.024, 0.1, 10), red, 0, 0.056, -0.075, { r: [RIGHT, 0, 0] }));
  for (const z of [-0.04, -0.075, -0.11]) p.push(P(G.cyl(0.0245, 0.0245, 0.004, 10), gilt(), 0, 0.056, z, { r: [RIGHT, 0, 0], noCast: true }));
  p.push(P(G.cyl(0.025, 0.025, 0.026, 10), K.black, 0, 0.056, -0.018, { r: [RIGHT, 0, 0] }));
  p.push(cyl(0.017, 0.017, 0.004, 10, K.black, 0, 0.056, -0.004, { r: [RIGHT, 0, 0] }));
  p.push(cyl(0.008, 0.011, 0.03, 8, K.black, 0, 0.074, -0.02), cyl(0.012, 0.012, 0.005, 8, K.black, 0, 0.1, -0.02));
  p.push(P(G.dome(0.012, 8, 3), gilt(), 0, 0.078, -0.07));
  // the cab: sides with round windows, a roof
  p.push(blk(0.06, 0.07, 0.046, red, 0, 0.026, -0.148));
  p.push(blk(0.066, 0.006, 0.054, K.black, 0, 0.096, -0.148));
  for (const sx of [-1, 1]) p.push(cyl(0.008, 0.008, 0.003, 8, K.window, sx * 0.0302, 0.076, -0.14, { r: [0, 0, RIGHT], noCast: true }));
  p.push(box(0.04, 0.02, 0.003, K.window, 0, 0.078, -0.124, FLAT));
  // the wheels: three big drivers each side, a little bogie in front, the coupling rods
  for (const sx of [-1, 1]) {
    for (const z of [-0.06, -0.095, -0.13]) {
      p.push(cyl(0.019, 0.019, 0.006, 12, red, sx * 0.03, 0.019, z, { r: [0, 0, RIGHT] }));
      p.push(cyl(0.006, 0.006, 0.0065, 6, gilt(), sx * 0.03, 0.019, z, { r: [0, 0, RIGHT], noCast: true }));
    }
    for (const z of [-0.018, -0.036]) p.push(cyl(0.01, 0.01, 0.005, 8, K.black, sx * 0.028, 0.01, z, { r: [0, 0, RIGHT] }));
    p.push(box(0.003, 0.004, 0.075, '#c8c8d6', sx * 0.0345, 0.012, -0.095, FLAT));
    p.push(blk(0.008, 0.01, 0.13, redDark, sx * 0.03, 0.04, -0.085));
  }
  // the lamps on the buffer beam and the headboard
  for (const sx of [-1, 0, 1]) p.push(box(0.006, 0.008, 0.004, K.white, sx * 0.018, 0.032, 0.0, FLAT));
  // the tender: coal heaped on top
  p.push(blk(0.056, 0.05, 0.06, red, 0, 0.012, -0.21));
  p.push(box(0.058, 0.004, 0.062, gilt(), 0, 0.04, -0.21, FLAT));
  p.push(P(G.dome(0.026, 6, 3), '#26252e', 0, 0.062, -0.21, { s: [1, 0.6, 1.1] }));
  for (const sx of [-1, 1]) for (const z of [-0.192, -0.228]) p.push(cyl(0.012, 0.012, 0.005, 8, K.black, sx * 0.026, 0.012, z, { r: [0, 0, RIGHT] }));
  return p;
}

/** A maroon coach with a cream band of windows and a grey roof, nose toward +z, 0.14 long, centred. */
function coachParts(k) {
  const p = [blk(0.056, 0.056, 0.14, '#7a2030', 0, 0.014, 0), blk(0.057, 0.022, 0.136, '#f1e3c2', 0, 0.04, 0)];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 5; i++) p.push(box(0.002, 0.014, 0.018, K.window, sx * 0.0286, 0.051, -0.052 + i * 0.026, FLAT));
    for (const z of [-0.045, 0.045]) p.push(cyl(0.01, 0.01, 0.005, 8, K.black, sx * 0.024, 0.01, z, { r: [0, 0, RIGHT] }));
  }
  p.push(P(G.cyl(0.03, 0.03, 0.14, 8, Math.PI), '#8c9ab3', 0, 0.07, 0, { r: [RIGHT, 0, 0], s: [1, 1, 0.4] }));
  // faces at the windows
  p.push(ball(0.006, SKIN[k % 3], 0.022, 0.05, -0.026 + k * 0.026, FLAT, 5, 3));
  return p;
}

/** A snowy owl, facing +z, wings up (lift > 0) or down. */
function owlParts(lift) {
  const white = '#fbf8f0';
  const fleck = '#c9c3b6';
  const p = [
    P(G.sph(1, 8, 6), white, 0, 0.02, 0, { s: [0.018, 0.016, 0.026] }),
    ball(0.014, white, 0, 0.034, 0.018, null, 7, 5),
    box(0.004, 0.004, 0.006, '#3d3a3a', 0, 0.03, 0.032, FLAT),
  ];
  for (const sx of [-1, 1]) {
    p.push(ball(0.0035, '#ffcb47', sx * 0.006, 0.037, 0.03, FLAT, 4, 3));
    p.push(box(0.042, 0.004, 0.022, white, sx * (0.02 + 0.016 * Math.cos(lift)), 0.024 + 0.02 * Math.sin(lift), 0, { r: [0, 0, sx * lift], noCast: true }));
    p.push(box(0.012, 0.0042, 0.016, fleck, sx * (0.03 + 0.024 * Math.cos(lift)), 0.024 + 0.03 * Math.sin(lift), -0.002, { r: [0, 0, sx * lift], noCast: true }));
  }
  p.push(box(0.012, 0.003, 0.016, white, 0, 0.018, -0.026, FLAT));
  return p;
}

/** The boy: a dark coat, round glasses, a red-and-gold scarf, facing +z. */
function boyParts() {
  const p = personParts('#26252e', { head: SKIN[0] });
  p.push(ball(0.031, '#3a2a22', 0, 0.13, -0.004, { s: [1, 0.7, 1], noCast: true }, 7, 4));
  for (const sx of [-1, 1]) p.push(P(G.tor(0.008, 0.0015, 3, 8), K.black, sx * 0.012, 0.122, 0.029, FLAT));
  for (let i = 0; i < 4; i++) p.push(cyl(0.024 - i * 0.0005, 0.024, 0.005, 7, i % 2 ? '#ffcb47' : '#a92a2a', 0, 0.088 + i * 0.005, 0, FLAT));
  p.push(box(0.008, 0.04, 0.004, '#a92a2a', 0.01, 0.07, 0.022, FLAT));
  return p;
}

/**
 * For King's Cross and St Pancras (stand it at the face centre, reach 1). A red steam express
 * stands at the open platform east of King's Cross (the line x = 0.84). When the face is finished
 * it whistles and pulls out north into the tunnel at z = -0.92. With the whistle a white owl
 * bursts out of the cage on a luggage trolley on the platform, climbs over King's Cross and flies
 * twice round St Pancras's clock tower; the boy with the trolley runs after it, down the platform
 * and along Euston Road's pavement to the corner, where it comes down onto his head. He walks
 * back with it, it hops into its cage, and the train backs out of the tunnel for the next time.
 */
export function wzKingsCrossScene({ every = 20 } = {}) {
  const g = group();
  const X = 0.84;
  const FRONT = -0.12;
  const engine = ghost(fuse('wzExpressEngine', expressEngineParts));
  const coaches = [0, 1].map((k) => ghost(fuse(`wzCoach${k}`, () => coachParts(k))));
  const cars = [[engine, 0], [coaches[0], 0.315], [coaches[1], 0.46]];
  for (const [c] of cars) {
    c.rotation.y = Math.PI;
    g.add(c);
  }
  const puffs = [0, 1, 2, 3].map(() => {
    const pf = ghost(live(ball(0.014, '#ffffff', 0, 0, 0, FLAT, 7, 5)));
    g.add(pf);
    return pf;
  });
  // the trolley on the platform and its cage
  const TX = 0.745;
  const TZ = 0.12;
  const PY = 0.012;
  const trolley = group(TX, PY, TZ);
  trolley.add(box(0.05, 0.004, 0.07, '#8c9ab3', 0, 0.018, 0));
  for (const sx of [-1, 1]) {
    for (const z of [-0.026, 0.026]) trolley.add(cyl(0.006, 0.006, 0.004, 6, K.black, sx * 0.018, 0.006, z, { r: [0, 0, RIGHT], noCast: true }));
    trolley.add(beam([sx * 0.018, 0.02, 0.034], [sx * 0.018, 0.072, 0.048], 0.004, '#8c9ab3', FLAT));
  }
  trolley.add(box(0.04, 0.004, 0.004, '#8c9ab3', 0, 0.072, 0.048, FLAT));
  trolley.add(blk(0.036, 0.026, 0.06, '#7a3f22', 0, 0.02, 0), box(0.038, 0.003, 0.062, gilt(), 0, 0.033, 0, FLAT));
  trolley.add(cyl(0.028, 0.028, 0.004, 10, gilt(), 0, 0.046, -0.008));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    if (i === 0 || i === 11 || i === 1) continue;
    trolley.add(box(0.002, 0.05, 0.002, gilt(), Math.sin(a) * 0.026, 0.075, -0.008 + Math.cos(a) * 0.026, FLAT));
  }
  trolley.add(P(G.tor(0.026, 0.0015, 3, 12), gilt(), 0, 0.1, -0.008, { r: [RIGHT, 0, 0], noCast: true }));
  trolley.add(P(G.dome(0.027, 10, 3), gilt(), 0, 0.1, -0.008, FLAT), P(G.tor(0.005, 0.0012, 3, 6), gilt(), 0, 0.13, -0.008, FLAT));
  const door = live(group(-0.013, 0.05, 0.016));
  for (const x of [0, 0.013, 0.026]) door.add(box(0.002, 0.05, 0.002, gilt(), x, 0.025, 0, FLAT));
  door.add(box(0.028, 0.002, 0.002, gilt(), 0.013, 0.048, 0, FLAT));
  trolley.add(door);
  g.add(trolley);
  const up = ghost(fuse('wzOwlUp', () => owlParts(0.8)));
  const down = ghost(fuse('wzOwlDown', () => owlParts(-0.4)));
  const sit = ghost(fuse('wzOwlSit', () => owlParts(-1.2)));
  const owl = group();
  owl.add(up, down, sit);
  for (const o of [up, down, sit]) o.scale.setScalar(0.72);
  owl.rotation.order = 'YXZ';
  g.add(ghost(live(owl)));
  const boy = ghost(fuse('wzBoy', boyParts));
  boy.rotation.order = 'YXZ';
  g.add(boy);
  span(g, [[-0.42, 0.9, 0.2], [0.9, 0.01, -1.0], [0.9, 0.01, 0.55]]);

  // the boy's run: down the platform, off its end, west along the pavement to the corner
  const run = [[TX, TZ + 0.085, PY], [TX, 0.29, PY], [0.73, 0.33, 0], [0.68, 0.5, 0], [0.2, 0.5, 0]];
  const runLen = pathLength(run);
  // the owl: up over the platform, across over King's Cross, round the tower, down to the boy
  const TOWER = [-0.225, 0.38];
  const RING = 0.17;
  const RY = 0.8;
  const climb = [[TX, TZ - 0.008, PY + 0.05], [0.76, 0.2, 0.4], [0.62, 0.4, 0.72], [TOWER[0] + RING, TOWER[1] + 0.04, RY]];
  const climbLen = pathLength(climb.map(([x, z, y]) => [x, z])) + 0.7;
  const spot = { x: 0, y: 0, z: 0, heading: 0 };
  const at3 = (path, k) => {
    // k from 0 to 1 along a path of [x, z, y], by straight pieces of equal share
    const n = path.length - 1;
    const i = Math.min(n - 1, Math.floor(k * n));
    const u = k * n - i;
    const [ax, az, ay] = path[i];
    const [bx, bz, by] = path[i + 1];
    return [lerp(ax, bx, u), lerp(az, bz, u), lerp(ay, by, u), Math.atan2(bx - ax, bz - az)];
  };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.4, every);
    // ---- the train: out from 1.2 s, gone by about 6.8 s, backing in from 13 to 17 s
    let front = FRONT;
    let moving = 0;
    if (c >= 1.2 && c < 13) {
      front = FRONT - 0.045 * (c - 1.2) ** 2;
      moving = 1;
    } else if (c >= 13 && c < 17) {
      front = FRONT - 1.5 * (1 - smooth((c - 13) / 4));
      moving = 0.4;
    }
    for (const [car, off] of cars) {
      const z = front + off;
      car.visible = z > -0.95 && z < 0.6;
      car.position.set(X, Math.abs(Math.sin(env.t * 20 + off * 9)) * 0.0012 * moving, z);
    }
    // steam: a white burst with the whistle, then puffs from the chimney while it moves
    const chimneyZ = front + 0.02;
    puffs.forEach((pf, k) => {
      let show = false;
      if (c >= 0 && c < 1.4) {
        const u = clamp01((c - 0.4 - k * 0.12) / 0.9);
        show = u > 0 && u < 1;
        pf.position.set(X + (k - 1.5) * 0.01, 0.1 + u * 0.12, chimneyZ + 0.02);
        pf.scale.setScalar(0.6 + u * 1.4);
      } else if (moving && chimneyZ > -0.9) {
        const u = ((c * 1.6 + k / 4) % 1);
        show = true;
        pf.position.set(X + Math.sin(k * 2) * 0.008, 0.1 + u * 0.1, chimneyZ + u * 0.12);
        pf.scale.setScalar(0.5 + u * 1.1);
      }
      pf.visible = show;
    });
    // ---- the owl
    let ox = TX;
    let oz = TZ - 0.008;
    let oy = PY + 0.05;
    let oh = 0;
    let flying = false;
    let tilt = 0;
    const T1 = 1.5;
    const T2 = T1 + 2.2;
    const T3 = T2 + 4.2;
    const T4 = T3 + 1.6;
    // the boy's place, for the landing and the walk home
    let bx = TX;
    let bz = TZ + 0.085;
    let by = PY;
    let bh = Math.PI;
    let jump = 0;
    const B1 = 1.9;
    const B2 = B1 + runLen / 0.2;
    const W1 = T4 + 1.2;
    const W2 = W1 + runLen / 0.11;
    if (c >= B1 && c < B2) {
      along(run, (c - B1) * 0.2, spot);
      bx = spot.x;
      bz = spot.z;
      by = spot.y + Math.abs(Math.sin(c * 16)) * 0.014;
      bh = spot.heading;
    } else if (c >= B2 && c < W1) {
      along(run, runLen, spot);
      bx = spot.x;
      bz = spot.z;
      bh = Math.atan2(TOWER[0] - bx, TOWER[1] - bz);
      jump = c < T4 ? Math.abs(Math.sin(c * 7)) * 0.03 : 0;
    } else if (c >= W1 && c < W2) {
      along(run, runLen - (c - W1) * 0.11, spot);
      bx = spot.x;
      bz = spot.z;
      by = spot.y + Math.abs(Math.sin(c * 8)) * 0.006;
      bh = spot.heading + Math.PI;
    } else if (c >= W2) {
      bh = Math.PI;
    }
    boy.position.set(bx, by + jump, bz);
    boy.rotation.set(0, bh, 0);
    if (c >= T1 && c < T2) {
      const [x, z, y, h] = at3(climb, smooth((c - T1) / (T2 - T1)));
      ox = x;
      oz = z;
      oy = y;
      oh = h;
      flying = true;
    } else if (c >= T2 && c < T3) {
      const a = ((c - T2) / (T3 - T2)) * TAU * 2;
      ox = TOWER[0] + Math.cos(a) * RING;
      oz = TOWER[1] + 0.04 - Math.sin(a) * RING;
      oy = RY + Math.sin(a * 2) * 0.02;
      oh = Math.atan2(-Math.sin(a), -Math.cos(a));
      tilt = 0.35;
      flying = true;
    } else if (c >= T3 && c < T4) {
      // down to the boy's head
      const k = smooth((c - T3) / (T4 - T3));
      const sx0 = TOWER[0] + RING;
      const sz0 = TOWER[1] + 0.04;
      ox = lerp(sx0, bx, k);
      oz = lerp(sz0, bz, k);
      oy = lerp(RY, by + 0.165, k) + Math.sin(k * Math.PI) * 0.05;
      oh = Math.atan2(bx - sx0, bz - sz0);
      flying = k < 0.96;
    } else if (c >= T4 && c < W2 + 0.4) {
      ox = bx;
      oz = bz;
      oy = boy.position.y + 0.165;
      oh = bh;
    } else if (c >= W2 + 0.4 && c < W2 + 1.2) {
      // a hop back into the cage
      const k = smooth((c - W2 - 0.4) / 0.8);
      ox = TX;
      oz = lerp(TZ + 0.085, TZ - 0.008, k);
      oy = lerp(PY + 0.165, PY + 0.05, k) + Math.sin(k * Math.PI) * 0.07;
      oh = Math.PI;
      flying = true;
    } else {
      oh = Math.PI + Math.sin(env.t * 0.8) * 0.6;
    }
    owl.position.set(ox, oy, oz);
    owl.rotation.set(0, oh, 0);
    owl.rotation.z = tilt;
    const flap = Math.floor(env.t * 8) % 2 === 0;
    up.visible = flying && flap;
    down.visible = flying && !flap;
    sit.visible = !flying;
    // the cage door: open while the owl is out
    const outside = c >= T1 - 0.1 && c < W2 + 1.1;
    door.rotation.y = outside ? -1.6 : 0;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ==================================================================== the forecourt's people

/** A pigeon facing +z, feet on its origin: grey (or white, or brown) with a sheen at the neck. */
function pigeonParts(tint = '#8c93a3', neck = '#5fa89a') {
  return [
    ball(1, tint, 0, 0.009, 0, { s: [0.0075, 0.0075, 0.011] }, 6, 4),
    ball(0.0055, tint, 0, 0.017, 0.008, null, 5, 4),
    ball(0.004, neck, 0, 0.0135, 0.0065, FLAT, 5, 3),
    P(G.cone(0.0015, 0.004, 4), '#d9825a', 0, 0.017, 0.015, { r: [RIGHT, 0, 0], noCast: true }),
    box(0.008, 0.002, 0.008, tint, 0, 0.008, -0.012, { r: [0.4, 0, 0], noCast: true }),
    box(0.0015, 0.006, 0.0015, '#d9825a', 0, 0.003, 0.001, FLAT),
  ];
}


/** A seated peg person's top half, on a seat at its origin: torso, head, a hat if given. */
function sitterParts(body, { head = SKIN[0], hat = null } = {}) {
  const p = [cyl(0.019, 0.024, 0.056, 6, body, 0, 0, 0), ball(0.029, head, 0, 0.082, 0, null, 7, 5)];
  if (hat) p.push(cyl(0.032, 0.032, 0.012, 7, hat, 0, 0.104, 0, FLAT));
  return p;
}

/** An arm from the shoulder of a peg person (body at x, z), raised `lift` (0 down, 1 straight up). */
const armTo = (x, z, sx, lift, color, side = 0) => beam([x + sx * 0.02, 0.082, z], [x + sx * (0.028 + Math.sin(lift * 1.6) * 0.01), 0.082 - Math.cos(lift * Math.PI) * 0.04, z + side], 0.009, color, FLAT);

/**
 * A guided tour waiting to go in: a guide at the head of the line holding a yellow umbrella high,
 * and her party behind her: a man with a child on his shoulders, a couple sharing a map, a backpacker,
 * a woman photographing the guide, a latecomer jogging up. The line runs along x from the guide at
 * -x; about 0.32 long.
 */
export function wzMuseumQueue({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed + 50);
  const coats = ['#2f6fd0', '#e4483c', '#2fb85a', '#7a5cc9', '#ff8fb0', '#2fb8a8', '#ffcb47', '#26252e'];
  const pick = () => coats[Math.floor(Q() * coats.length)];
  // the guide: a red jacket, a lanyard, the umbrella up on a long arm
  const guide = live(group(-0.13, 0, 0));
  guide.add(...personParts('#c8232c', { head: SKIN[1] }));
  guide.add(box(0.012, 0.016, 0.003, K.white, 0, 0.07, 0.021, FLAT));
  guide.add(beam([0.02, 0.082, 0], [0.026, 0.15, 0.004], 0.009, '#c8232c', FLAT));
  guide.add(armTo(0, 0, -1, 0.1, '#c8232c'));
  const brolly = live(group(0.027, 0.15, 0.004));
  brolly.add(cyl(0.0016, 0.0016, 0.07, 4, K.black, 0, 0, 0, FLAT));
  brolly.add(P(G.cone(0.034, 0.016, 8), '#ffcb47', 0, 0.078, 0, { noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    brolly.add(ball(0.003, i % 2 ? '#2f6fd0' : '#c8232c', Math.sin(a) * 0.033, 0.069, Math.cos(a) * 0.033, FLAT, 4, 3));
  }
  brolly.add(P(G.cone(0.005, 0.008, 6), '#2f6fd0', 0, 0.09, 0, { noCast: true }));

  guide.add(brolly);
  guide.rotation.y = RIGHT;
  g.add(guide);
  // the party, facing the guide
  const party = [];
  const xs = [-0.07, -0.03, 0.005, 0.045, 0.085, 0.13];
  xs.forEach((x, i) => {
    const z = (Q() - 0.5) * 0.018;
    const p = live(group(x, 0, z));
    p.rotation.y = -RIGHT + (Q() - 0.5) * 0.4;
    const coat = pick();
    p.add(...personParts(coat, { head: SKIN[Math.floor(Q() * 3)], hat: i === 3 ? '#fffaf0' : null }));
    if (i === 0) {
      // the child on his father's shoulders, arms up
      p.add(...personParts('#ffcb47', { head: SKIN[2], y: 0.12 }).map((m) => { m.scale.multiplyScalar(0.55); m.position.y = 0.15 + (m.position.y - 0.12) * 0.55; return m; }));
      for (const sx of [-1, 1]) p.add(beam([sx * 0.01, 0.19, 0], [sx * 0.022, 0.215, 0], 0.006, '#ffcb47', FLAT));
    } else if (i === 1) {
      // a map held open between two hands
      p.add(box(0.05, 0.034, 0.002, '#fff1d6', 0, 0.09, 0.03, { r: [-0.5, 0, 0], noCast: true }));
      p.add(box(0.02, 0.012, 0.0024, '#9fd9a8', -0.008, 0.094, 0.03, { r: [-0.5, 0, 0], noCast: true }), box(0.016, 0.004, 0.0024, '#7fb2e5', 0.012, 0.086, 0.03, { r: [-0.5, 0, 0], noCast: true }));
      p.add(armTo(0, 0, -1, 0.4, coat, 0.02), armTo(0, 0, 1, 0.4, coat, 0.02));
    } else if (i === 2) {
      // a backpacker: a tall pack with a rolled mat on top
      p.add(blk(0.034, 0.06, 0.02, '#2f7d5b', 0, 0.04, -0.028), cyl(0.008, 0.008, 0.04, 6, '#ff8a3d', 0, 0.105, -0.028, { r: [0, 0, RIGHT], noCast: true }));
    } else if (i === 3) {
      // photographing the guide
      p.add(blk(0.016, 0.012, 0.01, K.black, 0, 0.116, 0.03), armTo(0, 0, -1, 0.5, coat, 0.025), armTo(0, 0, 1, 0.5, coat, 0.025));
    } else if (i === 4) {
      p.add(blk(0.016, 0.03, 0.03, '#c8643f', 0.028, 0.012, 0), P(G.tor(0.006, 0.0012, 3, 6, Math.PI), K.black, 0.028, 0.044, 0, { r: [0, RIGHT, 0], noCast: true }));
    }
    party.push(p);
    g.add(p);
  });
  span(g, [[-0.17, 0, -0.04], [0.17, 0.24, 0.04]]);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    brolly.rotation.y = t * 1.2;
    brolly.position.y = 0.15 + Math.abs(Math.sin(t * 2.4)) * 0.008;
    party.forEach((p, i) => {
      p.position.y = Math.max(0, Math.sin(t * 1.3 + i * 1.7)) * 0.003;
      if (i === 5) p.position.x = xs[5] + Math.max(0, Math.sin(t * 0.4)) * 0.03;
    });
    party[3].rotation.y = -RIGHT + Math.sin(t * 0.7) * 0.3;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A coffee cart: a tricycle with a painted box, a striped awning, a gleaming machine that puffs
 * steam, a tower of cups, a chalkboard of coloured dots; the barista behind, a customer in front
 * with a small dog sitting up begging for the biscuit. Front to +z; about 0.14 by 0.12.
 */
export function wzCoffeeCart({ seed = 1 } = {}) {
  const g = group();
  const paint = ['#2f7d5b', '#27376b', '#c8232c'][seed % 3];
  const stripe = ['#fffaf0', '#ffcb47', '#fffaf0'][seed % 3];
  // the trike: two front wheels under the box, one behind for the rider
  for (const sx of [-1, 1]) g.add(P(G.tor(0.014, 0.0028, 4, 10), K.black, sx * 0.04, 0.016, 0.005, { r: [0, RIGHT, 0], noCast: true }));
  g.add(P(G.tor(0.014, 0.0028, 4, 10), K.black, 0, 0.016, -0.06, { r: [0, RIGHT, 0], noCast: true }));
  g.add(beam([0, 0.03, -0.06], [0, 0.03, -0.02], 0.005, K.iron, FLAT), beam([0, 0.03, -0.06], [0, 0.06, -0.06], 0.004, K.iron, FLAT));
  g.add(box(0.016, 0.004, 0.01, K.black, 0, 0.062, -0.062, FLAT));
  g.add(blk(0.1, 0.05, 0.055, paint, 0, 0.022, 0.005));
  g.add(box(0.102, 0.006, 0.057, K.woodDark, 0, 0.075, 0.005, FLAT));
  g.add(box(0.07, 0.03, 0.002, '#e2d2b2', 0, 0.047, 0.034, FLAT));
  for (let i = 0; i < 4; i++) g.add(ball(0.004, ['#ffcb47', '#ff8fb0', K.white, '#9fd9a8'][i], -0.024 + i * 0.016, 0.047, 0.035, FLAT, 4, 3));
  // the machine and the cups
  g.add(blk(0.034, 0.03, 0.026, '#c9d3e0', -0.018, 0.078, -0.004));
  g.add(P(G.dome(0.01, 8, 3), gilt(), -0.018, 0.108, -0.004));
  g.add(box(0.03, 0.004, 0.004, K.black, -0.018, 0.088, 0.01, FLAT));
  for (let i = 0; i < 5; i++) g.add(cyl(0.0055, 0.0045, 0.008, 6, K.white, 0.026, 0.078 + i * 0.0075, -0.004, FLAT));
  // the awning: poles and a striped roof
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(cyl(0.0016, 0.0016, 0.08, 4, K.iron, sx * 0.048, 0.078, 0.005 + sz * 0.025, FLAT));
  for (let i = 0; i < 6; i++) g.add(box(0.019, 0.004, 0.07, i % 2 ? stripe : paint, -0.048 + i * 0.0192, 0.16, 0.012, { r: [0.12, 0, 0], noCast: true }));
  for (let i = 0; i < 6; i++) g.add(P(G.cone(0.0095, 0.008, 3), i % 2 ? stripe : paint, -0.048 + i * 0.0192, 0.149, 0.048, { r: [Math.PI, 0, 0], noCast: true }));
  // a little chalkboard standing in front
  const board = group(0.07, 0, 0.05);
  board.rotation.y = -0.4;
  board.add(beam([-0.012, 0, -0.008], [-0.012, 0.05, 0], 0.003, K.woodDark, FLAT), beam([0.012, 0, -0.008], [0.012, 0.05, 0], 0.003, K.woodDark, FLAT));
  board.add(box(0.026, 0.034, 0.003, '#2e2830', 0, 0.03, -0.003, { r: [0.15, 0, 0], noCast: true }));
  for (let i = 0; i < 3; i++) board.add(box(0.014 - i * 0.003, 0.003, 0.0034, ['#fffaf0', '#ffcb47', '#ff8fb0'][i], 0, 0.04 - i * 0.009, -0.0015, { r: [0.15, 0, 0], noCast: true }));
  g.add(board);
  // the barista behind, handing a cup over the top
  const barista = group(0, 0, -0.04);
  barista.add(...personParts('#26252e', { head: SKIN[2], hat: '#c8643f' }));
  barista.add(box(0.03, 0.05, 0.003, '#fff1d6', 0, 0.06, 0.022, FLAT));
  barista.add(beam([0.02, 0.082, 0], [0.024, 0.1, 0.05], 0.008, '#26252e', FLAT), cyl(0.005, 0.004, 0.009, 6, K.white, 0.024, 0.1, 0.054, FLAT));
  g.add(barista);
  // the customer and the begging dog
  const cust = group(-0.02, 0, 0.075);
  cust.rotation.y = Math.PI;
  cust.add(...personParts('#2fb8a8', { head: SKIN[0], hat: '#ffcb47' }));
  cust.add(beam([-0.02, 0.082, 0], [-0.03, 0.065, 0.012], 0.008, '#2fb8a8', FLAT), box(0.008, 0.004, 0.004, '#c9a06a', -0.032, 0.062, 0.016, FLAT));
  g.add(cust);
  const dog = live(group(-0.055, 0, 0.09));
  dog.rotation.y = -2.4;
  dog.add(ball(1, K.white, 0, 0.018, 0, { s: [0.009, 0.014, 0.009], r: [-0.4, 0, 0] }, 6, 4), ball(0.008, K.white, 0, 0.032, 0.006, null, 6, 4));
  dog.add(ball(0.004, '#c8643f', 0, 0.029, 0.013, FLAT, 4, 3), ball(0.0025, K.black, 0, 0.031, 0.015, FLAT, 4, 3));
  for (const sx of [-1, 1]) dog.add(box(0.004, 0.01, 0.003, '#c8643f', sx * 0.006, 0.038, 0.003, { r: [0, 0, sx * 0.4], noCast: true }), box(0.003, 0.012, 0.003, K.white, sx * 0.004, 0.024, 0.008, { r: [-0.9, 0, 0], noCast: true }));
  dog.add(P(bar([[0, 0.032, 0.002], [0.02, 0.05, -0.02], [0.03, 0.062, -0.04]], 0.0007, { sides: 3 }), '#c8232c', 0, 0, 0, FLAT));
  g.add(dog);
  // steam from the machine
  const puffs = [];
  for (let i = 0; i < 3; i++) {
    const p = live(ball(0.006, K.white, -0.018, 0.12, -0.004, FLAT, 5, 4));
    puffs.push(p);
    g.add(p);
  }
  span(g, [[-0.07, 0, -0.08], [0.09, 0.17, 0.1]]);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    puffs.forEach((p, i) => {
      const u = (t * 0.6 + i / 3) % 1;
      p.position.set(-0.018 + Math.sin(u * 5 + i) * 0.004, 0.115 + u * 0.03, -0.004 - u * 0.006);
      p.scale.setScalar(0.4 + u * 0.9);
      p.visible = u < 0.85;
    });
    dog.position.y = Math.abs(Math.sin(t * 3)) * 0.004;
    dog.rotation.y = -2.4 + Math.sin(t * 2) * 0.15;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A school party at lunch, sitting in a row along a low stone ledge: legs swinging, lunchboxes
 * open, one waving a sandwich that a pigeon on the end of the ledge has its eye on, the teacher
 * at the end counting heads. The ledge runs along x, the children face +z; about 0.3 long.
 */
export function wzLunchRow({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed + 70);
  const L = 0.26;
  g.add(blk(L, 0.022, 0.034, K.stoneShade, 0, 0, 0), box(L + 0.006, 0.004, 0.038, K.stone, 0, 0.024, 0, FLAT));
  const jumpers = ['#e4483c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9'];
  const legs = [];
  let lucky = null;
  for (let i = 0; i < 6; i++) {
    const x = -L / 2 + 0.022 + i * ((L - 0.044) / 5);
    const kid = group(x, 0.026, 0.002);
    const body = group(0, 0, 0, ...personParts(jumpers[(i + seed) % 6], { head: SKIN[(i + seed) % 3], hat: i === 4 ? '#c8232c' : null }));
    body.scale.setScalar(0.55);
    kid.add(body);
    // knees forward, shins hanging over the edge
    for (const sx of [-1, 1]) {
      kid.add(box(0.007, 0.007, 0.022, '#27376b', sx * 0.006, 0.004, 0.012, FLAT));
      const shin = live(group(sx * 0.006, 0.004, 0.022));
      shin.add(box(0.006, 0.024, 0.006, '#27376b', 0, -0.012, 0, FLAT), box(0.007, 0.005, 0.011, K.black, 0, -0.025, 0.003, FLAT));
      kid.add(shin);
      legs.push([shin, i * 1.3 + sx]);
    }
    // a lunchbox beside each, in its own colour
    const lb = jumpers[(i + 3) % 6];
    g.add(blk(0.014, 0.008, 0.01, lb, x + 0.016, 0.026, -0.006), box(0.0145, 0.002, 0.0105, K.white, x + 0.016, 0.035, -0.006, FLAT));
    if (i === 1) {
      // the sandwich, waved high
      lucky = live(group(x, 0.026, 0.002));
      lucky.add(beam([0.011, 0.045, 0], [0.018, 0.075, 0.01], 0.005, jumpers[(i + seed) % 6], FLAT));
      lucky.add(box(0.012, 0.005, 0.012, '#fff1d6', 0.019, 0.078, 0.011, FLAT), box(0.013, 0.002, 0.013, '#9fd9a8', 0.019, 0.0785, 0.011, FLAT));
      g.add(lucky);
    }
    g.add(kid);
  }
  // the pigeon on the end of the ledge, leaning toward the sandwich
  const pig = live(group(-L / 2 + 0.004, 0.026, 0.004, ...pigeonParts()));
  pig.rotation.y = RIGHT;
  g.add(pig);
  // the teacher at the other end, counting with a pointing hand
  const teach = group(L / 2 + 0.03, 0, 0.03);
  teach.rotation.y = -RIGHT - 0.3;
  teach.add(...personParts('#2f7d5b', { head: SKIN[1] }));
  teach.add(box(0.022, 0.03, 0.003, '#fff1d6', -0.012, 0.08, 0.024, { r: [-0.4, 0, 0], noCast: true }));
  const point = live(group(0.02, 0.085, 0));
  point.add(beam([0, 0, 0], [0, 0.0, 0.04], 0.007, '#2f7d5b', FLAT));
  teach.add(point);
  g.add(teach);
  span(g, [[-0.16, 0, -0.03], [0.2, 0.12, 0.06]]);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    for (const [shin, k] of legs) shin.rotation.x = Math.sin(t * 3.2 + k) * 0.5;
    lucky.position.y = 0.026 + Math.abs(Math.sin(t * 2.5)) * 0.006;
    pig.rotation.z = Math.max(0, Math.sin(t * 1.4)) * 0.3;
    point.rotation.y = -0.6 + ((t * 0.5) % 1.2);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A park bench with a reader behind a broadsheet, a takeaway cup at her side, a pigeon on the
 * back rail reading over her shoulder, and a small dog asleep underneath. The page turns now and
 * then. The bench runs along x, its front to +z; about 0.1 long.
 */
export function wzReaderBench({ seed = 1 } = {}) {
  const g = group();
  const L = 0.1;
  for (const sx of [-1, 1]) {
    g.add(box(0.004, 0.026, 0.026, K.iron, sx * (L / 2 - 0.004), 0.013, 0, FLAT));
    g.add(beam([sx * (L / 2 - 0.004), 0.024, -0.012], [sx * (L / 2 - 0.004), 0.052, -0.018], 0.004, K.iron, FLAT));
  }
  for (let i = 0; i < 3; i++) g.add(box(L, 0.003, 0.008, K.wood, 0, 0.026, -0.009 + i * 0.009, FLAT));
  for (let i = 0; i < 2; i++) g.add(box(L, 0.008, 0.003, K.wood, 0, 0.036 + i * 0.011, -0.016 - i * 0.002, { r: [-0.2, 0, 0], noCast: true }));
  // the reader, sitting, the paper held wide
  const reader = group(-0.012, 0.028, 0);
  reader.add(...sitterParts(['#c8643f', '#2f6fd0', '#7a5cc9'][seed % 3], { head: SKIN[seed % 3], hat: seed % 2 ? '#26252e' : null }));
  for (const sx of [-1, 1]) reader.add(box(0.008, 0.008, 0.026, '#3d4452', sx * 0.007, 0.004, 0.014, FLAT), box(0.007, 0.026, 0.007, '#3d4452', sx * 0.007, -0.012, 0.026, FLAT));
  const paper = group(0, 0.072, 0.04);
  paper.add(box(0.06, 0.042, 0.002, '#f3efe4', 0, 0, 0, { r: [-0.15, 0, 0], noCast: true }));
  for (let r = 0; r < 4; r++) for (const sx of [-1, 1]) paper.add(box(0.022, 0.003, 0.0024, '#a9a39a', sx * 0.015, 0.013 - r * 0.008, 0.0004, { r: [-0.15, 0, 0], noCast: true }));
  paper.add(box(0.02, 0.012, 0.0024, '#c9b38e', -0.015, 0.012, 0.0006, { r: [-0.15, 0, 0], noCast: true }));
  const page = live(group(0, 0, 0.001));
  page.add(box(0.03, 0.042, 0.0022, '#fbf8ee', 0.015, 0, 0, FLAT));
  paper.add(page);
  reader.add(paper);
  g.add(reader);
  g.add(cyl(0.005, 0.004, 0.012, 6, K.white, 0.03, 0.028, 0.002, FLAT), cyl(0.0052, 0.0052, 0.003, 6, '#c8643f', 0.03, 0.04, 0.002, FLAT));
  const pig = live(group(0.012, 0.051, -0.018, ...pigeonParts('#a8afbf')));
  pig.rotation.y = -0.6;
  g.add(pig);
  // the dog asleep under the bench, curled
  g.add(ball(1, '#c9a06a', 0.01, 0.008, 0.002, { s: [0.016, 0.008, 0.012] }, 7, 4), ball(0.006, '#c9a06a', 0.024, 0.007, 0.006, null, 5, 4));
  g.add(box(0.004, 0.003, 0.006, '#8a5a3c', 0.026, 0.012, 0.004, { r: [0, 0, 0.5], noCast: true }));
  span(g, [[-0.06, 0, -0.03], [0.06, 0.13, 0.05]]);
  g.userData.tick = (env, ph = 0) => {
    const t = (env.t + ph + seed * 2.3) % 7;
    page.rotation.y = -smooth((t - 5) / 0.6) * Math.PI * (t < 6.4 ? 1 : 0);
    pig.rotation.y = -0.6 + Math.sin(env.t * 1.1) * 0.5;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Bicycles locked to Sheffield stands: each a different bike: a red racer, a shopper with a basket
 * of flowers, a child's bike with stabilisers, a cargo bike, and one locked by its front wheel only,
 * the rest of it gone. The stands run along x, 0.045 apart; the bikes lean on their +z side.
 */
export function wzBikeRack({ seed = 1, n = 5 } = {}) {
  const g = group();
  const L = (n - 1) * 0.045;
  const wheel = (x, y, z, r = 0.017) => P(G.tor(r, 0.0022, 4, 12), K.black, x, y, z, { r: [0, 0, 0], noCast: true });
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + i * 0.045;
    g.add(P(bar([[0, 0, -0.02], [0, 0.036, -0.02], [0, 0.044, -0.01], [0, 0.044, 0.01], [0, 0.036, 0.02], [0, 0, 0.02]], 0.0022, { sides: 4 }), K.iron, x, 0, 0, FLAT));
    const kind = (i + seed) % 5;
    const b = group(x + 0.01, 0, 0);
    b.rotation.y = RIGHT;
    b.rotation.z = 0.06;
    const tint = ['#c8232c', '#7fd4ff', '#ff8fb0', '#2f7d5b', '#ffcb47'][kind];
    if (kind === 4) {
      // only the front wheel left, still locked to the stand
      b.add(wheel(0.025, 0.017, 0), P(bar([[0.025, 0.017, 0], [0.02, 0.034, 0]], 0.0016, { sides: 3 }), tint, 0, 0, 0, FLAT));
      b.add(box(0.012, 0.004, 0.006, K.gold, 0.008, 0.02, 0, FLAT));
      g.add(b);
      continue;
    }
    const r = kind === 2 ? 0.012 : 0.017;
    const wx = kind === 2 ? 0.02 : 0.03;
    b.add(wheel(-wx, r, 0, r), wheel(wx, r, 0, r));
    b.add(P(bar([[-wx, r, 0], [-0.004, r + 0.002, 0], [wx * 0.55, r + 0.022, 0], [-wx * 0.4, r + 0.024, 0], [-wx, r, 0]], 0.0018, { sides: 3 }), tint, 0, 0, 0, FLAT));
    b.add(beam([wx * 0.55, r + 0.022, 0], [wx, r, 0], 0.003, tint, FLAT));
    b.add(box(0.012, 0.003, 0.006, K.black, -wx * 0.45, r + 0.03, 0, FLAT), beam([-wx * 0.4, r + 0.024, 0], [-wx * 0.45, r + 0.029, 0], 0.002, K.iron, FLAT));
    b.add(box(0.003, 0.003, 0.02, K.iron, wx * 0.6, r + 0.032, 0, FLAT), beam([wx * 0.55, r + 0.022, 0], [wx * 0.6, r + 0.032, 0], 0.002, K.iron, FLAT));
    if (kind === 1) {
      b.add(blk(0.016, 0.012, 0.016, '#c9a06a', wx + 0.006, r + 0.024, 0));
      for (let f = 0; f < 4; f++) b.add(ball(0.004, ['#e4483c', '#ffcb47', '#ff8fb0', '#7a5cc9'][f], wx + 0.002 + (f % 2) * 0.008, r + 0.04, -0.004 + Math.floor(f / 2) * 0.008, FLAT, 4, 3));
    }
    if (kind === 2) for (const sz of [-1, 1]) b.add(P(G.tor(0.005, 0.0015, 3, 6), K.white, -wx - 0.004, 0.006, sz * 0.012, FLAT));
    if (kind === 3) b.add(blk(0.034, 0.016, 0.022, '#c9a06a', wx + 0.024, 0.012, 0), wheel(wx + 0.03, 0.012, 0, 0.012));
    g.add(b);
  }
  return g;
}

/**
 * A man on a folding stool with a paper bag, scattering crumbs to a ring of pigeons: grey ones,
 * a white one, a fat one, a brown one, and the boldest standing on his flat cap. The crumbs fly
 * in an arc every couple of seconds and the birds hop in. About 0.16 across.
 */
export function wzCrumbFeeder({ seed = 1 } = {}) {
  const g = group();
  g.add(beam([-0.012, 0, -0.01], [0.012, 0.03, 0.01], 0.003, K.iron, FLAT), beam([0.012, 0, -0.01], [-0.012, 0.03, 0.01], 0.003, K.iron, FLAT));
  g.add(box(0.03, 0.004, 0.024, '#2f7d5b', 0, 0.031, 0, FLAT));
  const man = group(0, 0.032, 0);
  man.add(...sitterParts('#8a5a3c', { head: SKIN[seed % 3], hat: '#5b5f6a' }));
  for (const sx of [-1, 1]) man.add(box(0.008, 0.008, 0.024, '#3d4452', sx * 0.007, 0.004, 0.014, FLAT), box(0.007, 0.03, 0.007, '#3d4452', sx * 0.007, -0.013, 0.026, FLAT));
  man.add(blk(0.014, 0.018, 0.01, '#d9b88a', -0.024, 0.012, 0.02), beam([-0.02, 0.046, 0], [-0.024, 0.03, 0.02], 0.008, '#8a5a3c', FLAT));
  const arm = live(group(0.02, 0.046, 0));
  arm.add(beam([0, 0, 0], [0.006, -0.01, 0.035], 0.008, '#8a5a3c', FLAT));
  man.add(arm);
  const capBird = live(group(0, 0.11, 0, ...pigeonParts('#7d8494')));
  man.add(capBird);
  g.add(man);
  // the crumbs in flight
  const crumbs = [];
  for (let i = 0; i < 6; i++) {
    const c = live(box(0.003, 0.002, 0.003, '#e8c98f', 0, 0, 0, FLAT));
    crumbs.push(c);
    g.add(c);
  }
  // the ring of pigeons
  const tints = ['#8c93a3', K.white, '#6e7585', '#a37a5a', '#8c93a3', '#9aa1b0', '#6e7585'];
  const birds = tints.map((tint, i) => {
    const a = -1.2 + i * 0.42;
    const r = 0.05 + (i % 2) * 0.018;
    const b = live(group(Math.sin(a) * r, 0, 0.03 + Math.cos(a) * r, ...pigeonParts(tint)));
    if (i === 2) b.scale.setScalar(1.35);
    b.userData.home = [Math.sin(a) * r, 0.03 + Math.cos(a) * r, a];
    g.add(b);
    return b;
  });
  span(g, [[-0.08, 0, -0.03], [0.08, 0.15, 0.1]]);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed;
    const k = (t % 2.4) / 2.4;
    arm.rotation.x = -Math.sin(Math.min(1, k * 3) * Math.PI) * 0.9;
    crumbs.forEach((c, i) => {
      const u = clamp01((k - 0.15) / 0.5);
      const a = -0.7 + i * 0.28;
      const d = 0.02 + u * (0.04 + (i % 3) * 0.012);
      c.position.set(0.02 + Math.sin(a) * d, 0.1 * (1 - u) + Math.sin(u * Math.PI) * 0.03 + 0.003, 0.02 + Math.cos(a) * d);
      c.visible = k > 0.15;
    });
    birds.forEach((b, i) => {
      const [hx, hz, a] = b.userData.home;
      const hop = Math.max(0, Math.sin(t * 2.2 + i * 1.9));
      b.position.set(hx * (1 - hop * 0.15), hop * 0.006, hz - (hz - 0.03) * hop * 0.15);
      b.rotation.set(Math.max(0, Math.sin(t * 6 + i)) * 0.5, a + Math.PI + Math.sin(t + i) * 0.3, 0);
    });
    capBird.rotation.y = Math.sin(t * 0.9) * 1.2;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ==================================================================== the station squares

/** A wheeled suitcase standing behind (at -z of) a hand at (x, y, z): the case, its wheels, the handle. */
function luggageParts(x, z, tint, { tall = 0.04, lean = 0.35 } = {}) {
  const cz = z - 0.03;
  return [
    blk(0.026, tall, 0.014, tint, x, 0.004, cz, { r: [lean, 0, 0] }),
    box(0.027, 0.004, 0.015, tone(tint), x, 0.004 + tall * 0.5, cz + Math.sin(lean) * tall * 0.5, { r: [lean, 0, 0], noCast: true }),
    ...[-1, 1].map((s) => cyl(0.004, 0.004, 0.003, 6, K.black, x + s * 0.01, 0.002, cz - 0.004, { r: [0, 0, RIGHT], noCast: true })),
    beam([x, 0.004 + tall * Math.cos(lean), cz + tall * Math.sin(lean)], [x, 0.062, z - 0.004], 0.0025, K.iron, FLAT),
  ];
}
/** A slightly darker or lighter tint, for bands. */
function tone(hex, k = -0.12) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, k);
  return '#' + c.getHexString();
}

/**
 * The taxi queue at the rank: a post with an amber lamp at its head, a yellow line along the kerb,
 * and the queue: a woman with a hatbox tower, a businessman checking his watch, a backpacker sitting
 * on his pack, a family whose child rides on the suitcase, a man with a cello case. The line runs
 * along x toward the post at -x; about 0.3 long.
 */
export function wzTaxiQueue({ seed = 1 } = {}) {
  const g = group();
  // the rank post and its glowing lamp, the kerb line
  g.add(cyl(0.003, 0.003, 0.12, 5, K.black, -0.165, 0, -0.03, FLAT), blk(0.022, 0.018, 0.01, glow('#ffcb47', '#ff9e1a', 0.7), -0.165, 0.12, -0.03));
  g.add(box(0.38, 0.003, 0.008, '#ffcb47', 0.02, 0.0015, -0.05, FLAT));
  const people = [];
  const add = (x, z, build) => {
    const p = live(group(x, 0, z));
    p.rotation.y = -RIGHT;
    build(p);
    people.push(p);
    g.add(p);
    return p;
  };
  // 1: hatboxes, stacked high in her arms
  add(-0.125, 0, (p) => {
    p.add(...personParts('#ff8fb0', { head: SKIN[0], hat: '#fffaf0' }));
    for (const [y, r, c] of [[0.05, 0.016, '#7fd4ff'], [0.066, 0.013, '#ffcb47'], [0.079, 0.01, '#fff1d6']]) p.add(cyl(r, r, 0.013, 8, c, 0, y, 0.03, FLAT), P(G.tor(r, 0.0012, 3, 8), '#c8232c', 0, y + 0.007, 0.03, { r: [RIGHT, 0, 0], noCast: true }));
  });
  // 2: the businessman checking his watch, his case beside him
  const watch = live(group(0.02, 0.082, 0));
  watch.add(beam([0, 0, 0], [0, -0.004, 0.03], 0.008, '#3d4452', FLAT));
  add(-0.058, 0.005, (p) => {
    p.add(...personParts('#3d4452', { head: SKIN[2] }));
    p.add(box(0.006, 0.03, 0.003, '#c8232c', 0, 0.07, 0.021, FLAT), watch);
    p.add(...luggageParts(-0.03, 0.02, '#26252e', { tall: 0.034, lean: 0 }));
  });
  // 3: the backpacker, sitting on his huge pack, chin on his hand
  add(0.01, -0.004, (p) => {
    p.add(blk(0.03, 0.03, 0.026, '#2f7d5b', 0, 0, 0), cyl(0.008, 0.008, 0.032, 6, '#ff8a3d', 0, 0.034, -0.008, { r: [0, 0, RIGHT], noCast: true }));
    p.add(cyl(0.019, 0.024, 0.05, 6, '#ffcb47', 0, 0.03, 0), ball(0.027, SKIN[1], 0, 0.105, 0.002, null, 7, 5), cyl(0.028, 0.028, 0.01, 7, '#c8232c', 0, 0.126, 0, FLAT));
    for (const sx of [-1, 1]) p.add(box(0.008, 0.008, 0.026, '#27376b', sx * 0.008, 0.032, 0.016, FLAT), box(0.007, 0.028, 0.007, '#27376b', sx * 0.008, 0.016, 0.028, FLAT));
    p.add(beam([0.012, 0.06, 0.01], [0.004, 0.084, 0.026], 0.007, '#ffcb47', FLAT));
  });
  // 4: the family: a mother pulling a case with the child riding on it
  add(0.078, 0.003, (p) => {
    p.add(...personParts('#2fb8a8', { head: SKIN[1] }));
    p.add(...luggageParts(0, 0, '#c8232c', { tall: 0.036, lean: 0.25 }));
    const kid = group(0, 0.045, -0.03, ...personParts('#ffcb47', { head: SKIN[0], hat: '#2f6fd0' }));
    kid.scale.setScalar(0.45);
    p.add(kid);
  });
  // 5: a man with a cello case almost as tall as he is
  add(0.165, 0, (p) => {
    p.add(...personParts('#7a5cc9', { head: SKIN[2], hat: '#26252e' }));
    p.add(ball(1, '#8a5530', 0.03, 0.06, -0.006, { s: [0.016, 0.055, 0.012] }, 7, 5), cyl(0.004, 0.006, 0.03, 5, '#8a5530', 0.03, 0.115, -0.006, FLAT));
  });
  span(g, [[-0.19, 0, -0.06], [0.21, 0.16, 0.05]]);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + seed;
    watch.rotation.x = -Math.max(0, Math.sin(t * 0.9)) * 1.1;
    people.forEach((p, i) => {
      p.position.y = i === 2 ? 0 : Math.max(0, Math.sin(t * 1.6 + i * 2.1)) * 0.003;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A long timber planter of the Granary Square kind: slatted sides, a deck bench along its front,
 * ornamental grasses that sway, lavender, and (by seed) a little birch; a couple sharing chips on
 * the bench, or a man asleep under a newspaper. Runs along x, `length` long, the bench on +z.
 */
export function wzPlanter({ seed = 1, length = 0.3 } = {}) {
  const g = group();
  const Q = rng(seed + 90);
  const L = mm(length);
  g.add(blk(L, 0.034, 0.05, '#a7774a', 0, 0, 0));
  for (let i = 0; i < Math.round(L / 0.012); i++) g.add(box(0.002, 0.034, 0.052, '#8a5f3a', -L / 2 + 0.006 + i * 0.012, 0.017, 0, FLAT));
  g.add(box(L, 0.004, 0.05, '#5a4a38', 0, 0.034, 0, FLAT));
  // the bench along the front
  g.add(blk(L - 0.02, 0.022, 0.036, '#c99a64', 0, 0, 0.043), box(L - 0.02, 0.003, 0.038, '#d9ad78', 0, 0.0235, 0.043, FLAT));
  // grasses in clumps, lavender, a birch
  const sway = [];
  const n = Math.max(3, Math.round(L / 0.04));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + 0.02 + i * ((L - 0.04) / (n - 1));
    const k = Math.floor(Q() * 3);
    if (seed % 2 && x > L / 2 - 0.05) continue;
    const clump = live(group(x, 0.036, (Q() - 0.5) * 0.016));
    if (k === 0) {
      for (let j = 0; j < 5; j++) clump.add(P(G.cone(0.003, 0.05, 3), ['#b9c76a', '#d9c27a', '#9fb85a'][j % 3], (j - 2) * 0.004, 0.025, 0, { r: [0, 0, (j - 2) * 0.18], noCast: true }));
    } else if (k === 1) {
      for (let j = 0; j < 4; j++) clump.add(cyl(0.0015, 0.0015, 0.03, 3, '#7da35a', (j - 1.5) * 0.006, 0, 0, FLAT), ball(0.0045, '#9b7fd4', (j - 1.5) * 0.006, 0.032, 0, FLAT, 4, 3));
    } else {
      clump.add(ball(1, '#4f9a5a', 0, 0.012, 0, { s: [0.016, 0.014, 0.016] }, 6, 4), ball(0.004, '#fffaf0', 0.006, 0.02, 0.006, FLAT, 4, 3), ball(0.004, '#ffcb47', -0.007, 0.018, -0.004, FLAT, 4, 3));
    }
    sway.push([clump, Q() * 6]);
    g.add(clump);
  }
  if (seed % 2) {
    const birch = live(group(L / 2 - 0.03, 0.036, -0.006));
    birch.add(cyl(0.004, 0.005, 0.1, 5, '#f2efe8', 0, 0, 0), ...[0.03, 0.055, 0.075].map((y) => box(0.0085, 0.003, 0.004, K.black, 0, y, 0.003, FLAT)));
    birch.add(ball(1, '#9fd06a', 0, 0.11, 0, { s: [0.028, 0.034, 0.028] }, 7, 5), ball(1, '#7fbf5a', 0.012, 0.13, 0.006, { s: [0.018, 0.02, 0.018] }, 6, 4));
    sway.push([birch, 1]);
    g.add(birch);
  }
  // who sits on the bench
  if (seed % 3 !== 1) {
    for (const [dx, c, h] of [[-0.04, '#e4483c', SKIN[0]], [0.012, '#2f6fd0', SKIN[2]]]) {
      g.add(...sitterParts(c, { head: h }).map((m) => { m.position.x += dx; m.position.y += 0.025; m.position.z += 0.05; return m; }));
      for (const sx of [-1, 1]) g.add(box(0.007, 0.007, 0.024, '#3d4452', dx + sx * 0.007, 0.029, 0.07, FLAT), box(0.007, 0.026, 0.007, '#3d4452', dx + sx * 0.007, 0.013, 0.08, FLAT));
    }
    // a cone of chips held out between them
    g.add(blk(0.012, 0.01, 0.01, '#fffaf0', -0.014, 0.062, 0.08), ...[-0.004, 0, 0.004].map((dx) => box(0.002, 0.01, 0.002, '#ffcb47', -0.014 + dx, 0.076, 0.08, FLAT)));
  } else {
    // asleep along the bench under an open newspaper
    g.add(cyl(0.016, 0.018, 0.08, 6, '#8a5a3c', -0.01, 0.042, 0.045, { r: [0, 0, RIGHT], noCast: true }), ball(0.019, SKIN[1], 0.048, 0.044, 0.045, null, 6, 4));
    g.add(box(0.05, 0.002, 0.036, '#f3efe4', -0.01, 0.062, 0.045, { r: [0, 0, 0.12], noCast: true }));
  }
  span(g, [[-L / 2, 0, -0.03], [L / 2, 0.16, 0.09]]);
  g.userData.tick = (env, ph = 0) => {
    for (const [c, k] of sway) c.rotation.z = Math.sin(env.t * 1.3 + k + ph) * 0.08;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A docking station of hire bikes: a rail of docks with the heavy red bikes standing in them, a
 * terminal with a blank map board; at the end dock a woman tugging at a bike that will not let go,
 * until it does. The rail runs along x; bikes point to +z; `n` docks 0.036 apart.
 */
export function wzBikeHire({ n = 6 } = {}) {
  const g = group();
  const L = (n - 1) * 0.036;
  g.add(blk(L + 0.03, 0.006, 0.016, '#8c9ab3', 0, 0, -0.03));
  g.add(blk(0.026, 0.1, 0.018, '#5b6f94', -L / 2 - 0.04, 0, -0.03), box(0.02, 0.05, 0.002, '#c9e7f0', -L / 2 - 0.04, 0.065, -0.02, FLAT));
  g.add(box(0.012, 0.008, 0.002, glow('#7fd4ff', '#4fb6e0', 0.5), -L / 2 - 0.04, 0.03, -0.02, FLAT));
  const bike = () => {
    const parts = [];
    for (const z of [-0.026, 0.026]) parts.push(P(G.tor(0.016, 0.0028, 4, 12), K.black, 0, 0.017, z, { r: [0, RIGHT, 0], noCast: true }));
    parts.push(P(bar([[0, 0.017, -0.026], [0, 0.026, -0.004], [0, 0.04, 0.018], [0, 0.017, 0.026]], 0.0024, { sides: 3 }), '#c8232c', 0, 0, 0, FLAT));
    parts.push(beam([0, 0.017, -0.026], [0, 0.044, -0.014], 0.004, '#c8232c', FLAT), box(0.008, 0.003, 0.012, K.black, 0, 0.046, -0.014, FLAT));
    parts.push(box(0.024, 0.003, 0.003, K.iron, 0, 0.05, 0.02, FLAT), blk(0.016, 0.006, 0.012, K.iron, 0, 0.04, 0.03));
    for (const z of [-0.026, 0.026]) parts.push(box(0.005, 0.003, 0.02, '#e2e6ec', 0, 0.035, z, { r: [z > 0 ? 0.3 : -0.3, 0, 0], noCast: true }));
    return parts;
  };
  for (let i = 0; i < n - 1; i++) {
    const x = -L / 2 + i * 0.036;
    g.add(blk(0.008, 0.024, 0.008, '#5b6f94', x, 0, -0.03));
    g.add(...bike().map((m) => { m.position.x += x; return m; }));
  }
  // the stubborn bike and its rider
  const xs = L / 2;
  g.add(blk(0.008, 0.024, 0.008, '#5b6f94', xs, 0, -0.03));
  const stuck = live(group(xs, 0, 0, ...bike()));
  g.add(stuck);
  const rider = live(group(xs + 0.002, 0, 0.078));
  rider.rotation.y = Math.PI;
  rider.add(...personParts('#ffcb47', { head: SKIN[1], hat: '#2fb85a' }));
  for (const sx of [-1, 1]) rider.add(beam([sx * 0.018, 0.082, 0], [sx * 0.008, 0.05, 0.038], 0.008, '#ffcb47', FLAT));
  g.add(rider);
  span(g, [[-L / 2 - 0.06, 0, -0.04], [L / 2 + 0.03, 0.16, 0.1]]);
  g.userData.tick = (env, ph = 0) => {
    const t = (env.t + ph) % 6;
    // four tugs that fail, then it comes away, she wheels it back a little, and docks it again
    const tug = t < 3.2 ? Math.max(0, Math.sin(t * 2 * Math.PI / 0.8)) * 0.006 : t < 4.2 ? smooth((t - 3.2) / 0.4) * 0.03 : 0.03 * (1 - smooth((t - 4.6) / 1.2));
    stuck.position.z = tug;
    rider.position.z = 0.078 + tug;
    rider.rotation.x = t < 3.2 ? -tug * 6 : 0;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Travellers with their luggage between two covered stair entrances to the Underground: a woman
 * towing a case, a backpacker with a guitar, a father pulling a case his daughter rides on, a lady
 * with a hatbox. Two lanes (eastbound at -z, westbound at +z); they come up one stair, cross, and go
 * down the other, out of sight under the canopy. Along x, `length` long.
 */
export function wzTravellers({ length = 0.6, seed = 1 } = {}) {
  const g = group();
  const L = mm(length);
  const LANE = 0.036;
  // the two stair entrances: three walls, a canopy roof, a dark stairwell floor
  for (const sx of [-1, 1]) {
    const e = group(sx * (L / 2 - 0.04), 0, 0);
    e.rotation.y = sx > 0 ? 0 : Math.PI;
    e.add(blk(0.08, 0.004, 0.13, '#3d4452', 0, 0, 0));
    e.add(blk(0.006, 0.18, 0.13, '#e2d2b2', 0.04, 0, 0));
    for (const sz of [-1, 1]) e.add(blk(0.08, 0.05, 0.006, '#e2d2b2', 0, 0, sz * 0.065), blk(0.006, 0.18, 0.006, K.green, -0.04, 0, sz * 0.065));
    e.add(blk(0.1, 0.008, 0.15, K.green, 0, 0.18, 0), blk(0.1, 0.004, 0.15, '#5fa89a', 0, 0.188, 0));
    e.add(box(0.07, 0.012, 0.002, glow('#fff0c4', '#ffc861', 0.5), -0.0, 0.165, sx > 0 ? 0 : 0, FLAT));
    g.add(e);
  }
  const walkers = [
    { dir: 1, phase: 0, build: (p) => { p.add(...personParts('#e4483c', { head: SKIN[0] }), ...luggageParts(0.0, -0.01, '#2f6fd0')); } },
    { dir: -1, phase: 0.3, build: (p) => { p.add(...personParts('#2fb85a', { head: SKIN[2], hat: '#ffcb47' }), blk(0.03, 0.05, 0.02, '#c8643f', 0, 0.06, -0.026)); p.add(ball(1, '#8a5530', 0.012, 0.09, -0.04, { s: [0.012, 0.035, 0.006], r: [0, 0, 0.3] }, 6, 4)); } },
    { dir: 1, phase: 0.55, build: (p) => {
      p.add(...personParts('#3d4452', { head: SKIN[1] }), ...luggageParts(0.0, -0.01, '#ffcb47', { tall: 0.036 }));
      const kid = group(0, 0.04, -0.045, ...personParts('#ff8fb0', { head: SKIN[1] }));
      kid.scale.setScalar(0.42);
      p.add(kid);
    } },
    { dir: -1, phase: 0.8, build: (p) => { p.add(...personParts('#7a5cc9', { head: SKIN[0], hat: '#fffaf0' }), cyl(0.014, 0.014, 0.02, 8, '#7fd4ff', 0.03, 0.04, 0, FLAT), P(G.tor(0.006, 0.0012, 3, 6, Math.PI), K.black, 0.03, 0.06, 0, { r: [0, RIGHT, 0], noCast: true })); } },
  ];
  const run = L - 0.1;
  const ws = walkers.map((w) => {
    const p = live(group());
    w.build(p);
    p.rotation.y = w.dir > 0 ? RIGHT : -RIGHT;
    p.position.z = w.dir > 0 ? -LANE : LANE;
    g.add(p);
    return [p, w];
  });
  span(g, [[-L / 2, 0, -0.08], [L / 2, 0.2, 0.08]]);
  g.userData.tick = (env, ph = 0) => {
    const SPEED = 0.05;
    for (const [p, w] of ws) {
      const u = (((env.t + ph + seed) * SPEED) / run + w.phase) % 1;
      const x = -run / 2 + u * run;
      p.position.x = w.dir > 0 ? x : -x;
      // down the stair at the far end, up the stair at the near end, out of sight under the canopy
      const edge = Math.min(u, 1 - u) * run;
      p.position.y = -0.12 * (1 - smooth(edge / 0.05)) + Math.abs(Math.sin(env.t * 9 + w.phase * 7)) * 0.003;
      p.visible = edge > 0.008;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A grid of fountain jets flush with the paving, rising and falling in waves that sweep across;
 * a child in a swimsuit dashing through in a loop, jets ducking out of the way where she runs; a
 * toddler in a yellow raincoat stamping in a puddle; a parent waiting at the edge with a towel.
 * `cols` x `rows` jets 0.05 apart, centred on the origin.
 */
export function wzFountainGrid({ cols = 8, rows = 4 } = {}) {
  const g = group();
  const SP = 0.05;
  const W = (cols - 1) * SP;
  const D = (rows - 1) * SP;
  g.add(blk(W + 0.05, 0.004, D + 0.05, '#d8ccb4', 0, 0, 0));
  g.add(box(W + 0.03, 0.001, D + 0.03, '#c9e7f0', 0, 0.0045, 0, FLAT));
  const jets = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const x = -W / 2 + c * SP;
      const z = -D / 2 + r * SP;
      g.add(cyl(0.005, 0.005, 0.002, 6, '#8c9ab3', x, 0.004, z, FLAT));
      const j = live(P(G.cyl(0.0028, 0.0045, 1, 5), glow('#e6f7ff', '#bfe9fb', 0.3), x, 0, z, FLAT));
      const cap = live(ball(0.0042, glow('#ffffff', '#dff4ff', 0.35), x, 0, z, FLAT, 5, 3));
      jets.push([j, cap, x, z, c, r]);
      g.add(j, cap);
    }
  }
  // the runner: a loop round the lanes between the jets
  const run = [[-W / 2 + SP * 0.5, -D / 2 - 0.02], [-W / 2 + SP * 0.5, D / 2 + 0.02], [-W / 2 + SP * 2.5, D / 2 + 0.02], [-W / 2 + SP * 2.5, -D / 2 - 0.02], [W / 2 - SP * 1.5, -D / 2 - 0.02], [W / 2 - SP * 1.5, D / 2 + 0.02], [W / 2 - SP * 0.5, D / 2 + 0.035], [-W / 2 + SP * 0.5, D / 2 + 0.045], [-W / 2 + SP * 0.5, -D / 2 - 0.02]];
  const runLen = pathLength(run);
  const kid = live(group());
  const kb = group(0, 0, 0, ...personParts('#ff8fb0', { head: SKIN[1] }));
  kb.scale.setScalar(0.55);
  kid.add(kb);
  for (const sx of [-1, 1]) kid.add(beam([sx * 0.011, 0.045, 0], [sx * 0.02, 0.075, 0], 0.005, SKIN[1], FLAT));
  g.add(kid);
  // the toddler stamping, the parent with the towel
  const tod = live(group(-W / 2 - 0.045, 0, -D / 2 + 0.01));
  const tb = group(0, 0, 0, ...personParts('#ffcb47', { head: SKIN[0], hat: '#ffcb47' }));
  tb.scale.setScalar(0.42);
  tod.add(tb, ...[-1, 1].map((sx) => blk(0.007, 0.012, 0.009, '#2f7d5b', sx * 0.006, 0, 0.002)));
  g.add(tod, cyl(0.022, 0.022, 0.001, 8, '#c9e7f0', -W / 2 - 0.045, 0.004, -D / 2 + 0.01, FLAT));
  const parent = group(-W / 2 - 0.05, 0, D / 2 + 0.03);
  parent.rotation.y = RIGHT * 0.7;
  parent.add(...personParts('#2f6fd0', { head: SKIN[2] }), box(0.03, 0.044, 0.003, '#ff8fb0', 0, 0.07, 0.03, FLAT), ...[-1, 1].map((sx) => beam([sx * 0.02, 0.082, 0], [sx * 0.014, 0.09, 0.028], 0.008, '#2f6fd0', FLAT)));
  g.add(parent);
  span(g, [[-W / 2 - 0.08, 0, -D / 2 - 0.05], [W / 2 + 0.05, 0.12, D / 2 + 0.06]]);
  const spot = { x: 0, z: 0, heading: 0 };
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    along(run, ((t * 0.09) % runLen), spot);
    kid.position.set(spot.x, Math.abs(Math.sin(t * 14)) * 0.008, spot.z);
    kid.rotation.y = spot.heading;
    for (const [j, cap, x, z, c, r] of jets) {
      const wave = 0.5 + 0.5 * Math.sin(t * 2.2 - c * 0.7 - r * 0.5);
      const near = Math.hypot(x - spot.x, z - spot.z);
      const h = (0.012 + 0.07 * wave * wave) * smooth((near - 0.02) / 0.02);
      j.scale.y = Math.max(0.001, h);
      j.position.y = h / 2 + 0.004;
      j.visible = h > 0.002;
      cap.position.y = h + 0.006;
      cap.visible = h > 0.002;
    }
    tod.position.y = Math.abs(Math.sin(t * 5)) * 0.008;
  };
  g.userData.tick(STILL, 0);
  return g;
}
