// London: city. Props are built the way docs/modelling.md says; see docs/london.md for what belongs here.
//
// The City, faces T (St Paul's & London Bridge), L (Bankside & the Globe), R (Tower Bridge & the
// Tower), and their little scenes. Every kind starts with `ct`. Conventions as in common.js: a
// prop stands on y = 0 (the pavement) with its front toward +z; the river's surface is at
// y = -0.08 and its bed at -0.084; boats have their bow toward +X.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, turned, squareDome, bar, ridgeRoof, polySlab, archWall, railing } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, STILL, along, pathLength, span,
  runAlong, flight, perched, burst, burstPose, lerp, cycle, WATER_DROPS,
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
/** A flat pane facing +z (a window, a plate behind openings): two triangles. */
const pane = (w, h, c, x = 0, y = 0, z = 0, o = FLAT) => P(geo(`ct-pane|${mm(w)}|${mm(h)}`, () => new THREE.PlaneGeometry(mm(w), mm(h))), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);

/** The City's colours. */
const K = {
  stone: '#f4e9d1', stoneShade: '#e0d1b1', stoneDark: '#c4b08b', carved: '#fff8ea',
  lead: '#6f88b3', leadDark: '#566f9c', leadLight: '#8fa6cc',
  window: '#3d5b8a', night: '#2f2d40', door: '#7a3f2c',
  brick: '#b4563c', brickDark: '#8f4030', brickLight: '#cf7a55', soot: '#5a4440',
  timber: '#3b2a2a', plaster: '#fbf1dc', thatch: '#d9ab5c', thatchDark: '#b98a42',
  wood: '#b67a46', woodDark: '#7d4f2e', woodLight: '#d9a066',
  iron: '#2f2d38', steel: '#c9d3df', steelDark: '#9eabbd',
  blueChain: '#4fa9e0', blueDark: '#2f7fc0',
  red: '#d9262c', redDark: '#a91c24', gold: '#ffcb47', white: '#fffaf0', black: '#26252e',
  green: '#3fb85a', greenDark: '#2a9a4c', leaf: '#4cc46a',
  beef: '#b3202a', beefTrim: '#ffcb47', raven: '#1f1d2b', ravenSheen: '#3a3f66',
  water: '#7fd0f0', flame: '#ff8a3c', flameCore: '#ffe07a',
};
const gold = () => glow(K.gold, '#ffab00', 0.45);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);
const COATS = ['#d9262c', '#2f6fd0', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#1f3f7a', '#8a6a4a'];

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

// ---------------------------------------------------------------- shapes of our own

/**
 * A wall front in XY with openings through it, `w` wide about x = 0 from y = 0 to `h`, `depth`
 * thick toward +z. Holes [x, y, width, height, kind]: 0 square head, 1 round arch, 2 round
 * window, 3 pointed arch.
 */
function holed(w, h, depth, holes = [], crown = null, arc = 5) {
  return geo(`ct-holed|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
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

/**
 * A wall skin for a frame (see sideOf): the pierced front from z = -t to 0 and a dark plate
 * behind it. The block it dresses should stop about 0.02 short of the frame.
 */
function skin(w, h, holes, color, { t = 0.012, dark = K.window, crown = null, x = 0, y = 0, arc = 5 } = {}) {
  return [
    P(holed(mm(w), mm(h), t, holes, crown, arc), color, x, y, -t),
    pane(w - 0.01, h - 0.01, dark, x, y + h / 2, -t - 0.002),
  ];
}

/** A frame on side k of a block about (cx, cz): k quarter turns from +z, its origin `half` out. */
function sideOf(cx, cz, half, k, y = 0) {
  const a = k * RIGHT;
  const s = group(cx + Math.sin(a) * half, y, cz + Math.cos(a) * half);
  s.rotation.y = a;
  return s;
}

/** Holes for `n` bays `pitch` apart about x = 0: `make(x, i)` gives the holes of one bay. */
const bays = (n, pitch, make) => Array.from({ length: n }, (_, i) => make(mm((i - (n - 1) / 2) * pitch), i)).flat();

/** Frames round an upright axis, each turned to look outward, holding what make(i) returns. */
function ringOf(g, n, reach, { cx = 0, cz = 0, y = 0, turn = 0 }, make) {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    const parts = make(i);
    if (!parts.length) continue;
    const s = group(cx + Math.sin(a) * reach, y, cz + Math.cos(a) * reach, ...parts);
    s.rotation.y = a;
    g.add(s);
  }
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

/**
 * A plain shaft with a base and a cap, cheap enough for a colonnade. `cap` null leaves the cap off,
 * for shafts standing right under a cornice or an entablature that hides it.
 */
function shaft(h, r, color, x, y, z, cap = color) {
  const hb = cap ? h - 0.006 : h;
  const body = P(geo(`ct-shaft|${mm(r)}|${mm(hb)}`, () => new THREE.CylinderGeometry(mm(r), mm(r * 1.15), mm(hb), 5, 1, true)), color, x, y + hb / 2, z);
  return cap ? [body, box(r * 2.8, 0.006, r * 2.8, cap, x, y + h - 0.003, z, FLAT)] : [body];
}

/** A balustrade along X: a top rail on a row of squat balusters. */
/** Birds sitting at [x, y, z] spots, as one figure: like act.js's perched, in fewer triangles. */
function pigeons(key, spots, body = '#8d93a8', head = '#a9afc2') {
  return ghost(fuse(`ctPigeons|${key}`, () => spots.flatMap(([x, y, z], i) => [
    P(G.sph(1, 5, 3), body, x, y + 0.02, z, { s: [0.02, 0.02, 0.03] }),
    P(G.sph(0.013, 4, 3), head, x + (i % 2 ? 0.006 : -0.006), y + 0.044, z + 0.016, { noCast: true }),
  ])));
}

function balustrade(length, h, color, x = 0, y = 0, z = 0, pitch = 0.02) {
  const n = Math.max(2, Math.round(length / pitch));
  const parts = [box(length, 0.005, 0.012, color, x, y + h - 0.0025, z), box(length, 0.004, 0.012, color, x, y + 0.002, z, FLAT)];
  for (let i = 0; i < n; i++) parts.push(box(0.005, h - 0.008, 0.005, color, x + (i - (n - 1) / 2) * (length / n), y + h / 2, z, FLAT));
  return parts;
}

/** Part of a dome: the upper half of a sphere over the turn phi0 .. phi0 + arc (0 .. PI is the +z half). */
const hemi = (r, phi0 = 0, arc = TAU, w = 10, h = 4) => geo(`ct-hemi|${r}|${phi0}|${arc}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h, phi0, arc, 0, Math.PI / 2));

/** A triangular pediment in XY `w` wide and `rise` high, `depth` thick toward +z. */
const pediment = (w, rise, depth) => holed(mm(w), 0.004, depth, [], [[0, mm(rise)]]);

// ---------------------------------------------------------------- St Paul's

/**
 * St Paul's lying west to east, its west front toward -x and the crossing on the origin: the
 * two-storey portico with its pediment between the two baroque west towers, the long two-storey
 * body with its balustrade, the transepts with their half-round porches, the apse; and the dome,
 * pushed tall: the ring of columns round the drum, the Stone Gallery, the attic, the ribbed lead
 * dome, the lantern and the gilt ball and cross. Pigeons on the gallery; on the steps the old
 * woman who sells crumbs for the birds, with her customers about her feet.
 */
export function ctStPauls() {
  const g = group();
  const S = K.stone;
  const SH = K.stoneShade;
  const SD = K.stoneDark;
  const add = (...m) => g.add(...m);
  const BODY = 0.25; // height of the body above its plinth
  const B0 = 0.022; // top of the plinth
  const W = 0.18; // width of nave and choir
  const WEST = -0.36; // the west face of the body
  const EAST = 0.3; // where the apse begins

  // The plinth and the steps up to the west door.
  add(blk(0.86, B0, 0.3, SH, -0.05, 0, 0));
  for (let i = 0; i < 3; i++) add(blk(0.05 - i * 0.012, B0 - i * 0.007, 0.26 - i * 0.02, SD, WEST - 0.13 + i * 0.012, 0, 0));
  add(blk(0.6, B0, 0.68, SH, 0, 0, 0));

  // Nave and choir: one long two-storey block, pilasters, windows, a balustrade on top.
  add(blk(EAST - WEST, BODY, W - 0.04, S, (EAST + WEST) / 2, B0, 0));
  for (const k of [0, 2]) {
    for (const [cx, len, n] of [[-0.235, 0.25, 4], [0.205, 0.19, 3]]) {
      const s = sideOf(cx, 0, W / 2, k, B0);
      s.add(...skin(len, 0.13, bays(n, 0.06, (x) => [[x, 0.03, 0.026, 0.05, 1]]), S, { arc: 3 }));
      s.add(...skin(len, 0.12, bays(n, 0.06, (x) => [[x, 0.035, 0.022, 0.035, 0]]), S, { y: 0.13 }));
      for (let i = 0; i <= n; i++) s.add(blk(0.012, BODY, 0.008, S, mm((i - n / 2) * 0.06), 0, 0.002));
      s.add(box(len + 0.004, 0.01, 0.016, SH, 0, 0.13, 0.004));
      g.add(s);
    }
  }
  // Mouldings round the whole body at the storey and at the top.
  add(box(EAST - WEST + 0.012, 0.01, W + 0.012, SH, (EAST + WEST) / 2, B0 + 0.128, 0));
  add(box(EAST - WEST + 0.016, 0.012, W + 0.016, SH, (EAST + WEST) / 2, B0 + BODY + 0.006, 0));
  for (const [cx, len] of [[-0.235, 0.25], [0.205, 0.19]]) for (const sz of [-1, 1]) add(...balustrade(len, 0.026, S, cx, B0 + BODY + 0.012, sz * (W / 2 + 0.002), 0.04));
  // The lead roof behind the balustrade.
  add(P(frustum(EAST - WEST - 0.01, W - 0.03, EAST - WEST - 0.01, 0.02, 0.05), K.lead, (EAST + WEST) / 2, B0 + BODY + 0.012, 0));

  // The apse: a half round with its windows, a half dome of lead.
  add(P(G.cyl(0.08, 0.08, BODY, 12, Math.PI), S, EAST, B0 + BODY / 2, 0, { r: [0, 0, 0] }));
  add(P(G.cyl(0.086, 0.086, 0.012, 12, Math.PI), SH, EAST, B0 + BODY + 0.006, 0));
  add(P(hemi(0.08, RIGHT, Math.PI), K.lead, EAST, B0 + BODY + 0.012, 0, { s: [1, 0.7, 1] }));
  ringOf(g, 5, 0.081, { cx: EAST, y: B0, turn: Math.PI * 0.1 }, (i) => (Math.sin(Math.PI * 0.1 + (i / 5) * TAU) > 0.05
    ? [pane(0.018, 0.045, K.window, 0, 0.06, 0), pane(0.016, 0.034, K.window, 0, 0.17, 0), box(0.03, 0.008, 0.006, SH, 0, 0.13, 0, FLAT)]
    : []));

  // The transepts, each ending in a half-round porch of columns under a half dome.
  const TW = 0.2;
  const TL = 0.25;
  add(blk(TW - 0.04, BODY, TL * 2 - 0.04, S, 0, B0, 0));
  for (const k of [1, 3]) {
    // (sides of the transept arms, facing +x and -x)
    for (const sz of [-1, 1]) {
      const s = sideOf(0, sz * 0.17, TW / 2, k, B0);
      s.add(...skin(0.14, 0.13, bays(2, 0.06, (x) => [[x, 0.03, 0.026, 0.05, 1]]), S, { arc: 3 }));
      s.add(...skin(0.14, 0.12, bays(2, 0.06, (x) => [[x, 0.035, 0.022, 0.035, 0]]), S, { y: 0.13 }));
      g.add(s);
    }
  }
  add(box(TW + 0.012, 0.01, TL * 2 + 0.012, SH, 0, B0 + 0.128, 0));
  add(box(TW + 0.016, 0.012, TL * 2 + 0.016, SH, 0, B0 + BODY + 0.006, 0));
  add(P(frustum(TW - 0.03, TL * 2 - 0.01, 0.02, TL * 2 - 0.01, 0.05), K.lead, 0, B0 + BODY + 0.012, 0));
  for (const sz of [-1, 1]) {
    const end = sideOf(0, 0, TL, sz > 0 ? 0 : 2, B0);
    // The end wall: a door, a round window over it, a pediment.
    end.add(...skin(TW, BODY, [[0, 0, 0.05, 0.07, 1], [0, 0.155, 0.05, 0, 2]], S));
    end.add(pane(0.05, 0.1, K.door, 0, 0.05, -0.0125));
    end.add(P(pediment(TW + 0.02, 0.06, 0.02), SH, 0, BODY + 0.012, -0.012));
    end.add(P(pediment(TW - 0.02, 0.045, 0.004), S, 0, BODY + 0.016, 0.008, FLAT));
    for (const sx of [-1, 1]) end.add(...balustrade(0.03, 0.026, S, sx * 0.085, BODY + 0.012, 0.0));
    // The porch: six columns on a half circle, an entablature and a little half dome.
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (i / 5) - RIGHT;
      end.add(...shaft(0.13, 0.008, S, Math.sin(a) * 0.065, 0, Math.cos(a) * 0.065, null));
    }
    end.add(P(G.cyl(0.078, 0.078, 0.016, 10, Math.PI), SH, 0, 0.138, 0, { r: [0, -RIGHT, 0] }));
    end.add(P(hemi(0.072, 0, Math.PI), K.lead, 0, 0.146, 0, { s: [1, 0.8, 1] }));
    // steps down from the porch
    for (let i = 0; i < 2; i++) end.add(blk(0.16 - i * 0.02, 0.008, 0.02, SD, 0, -B0 + i * 0.008, 0.09 - i * 0.012, FLAT));
    g.add(end);
  }

  // The west front: a wider block carrying the two towers, the portico of paired columns in two
  // storeys, the pediment on top.
  const FX = WEST - 0.01;
  add(blk(0.1, BODY, 0.36, S, WEST + 0.03, B0, 0));
  const front = sideOf(WEST + 0.03, 0, 0.07, 3, B0);
  front.add(...skin(0.38, 0.13, [[0, 0, 0.05, 0.075, 1], [-0.1, 0.03, 0.024, 0.05, 1], [0.1, 0.03, 0.024, 0.05, 1], [-0.155, 0.03, 0.024, 0.05, 1], [0.155, 0.03, 0.024, 0.05, 1]], S, { arc: 3 }));
  front.add(...skin(0.38, 0.12, [[0, 0.02, 0.04, 0.05, 1], [-0.1, 0.035, 0.022, 0.035, 0], [0.1, 0.035, 0.022, 0.035, 0], [-0.155, 0.035, 0.022, 0.035, 0], [0.155, 0.035, 0.022, 0.035, 0]], S, { y: 0.13, arc: 3 }));
  front.add(pane(0.05, 0.09, K.door, 0, 0.045, -0.0125));
  // Lower order: six pairs... four pairs in front, the outer ones against the towers.
  const PZ = 0.04; // how far the portico stands out of the front
  for (const x of [-0.105, -0.075, -0.035, -0.012, 0.012, 0.035, 0.075, 0.105]) front.add(...shaft(0.128, 0.0075, S, x, 0, PZ, SH));
  front.add(box(0.25, 0.014, 0.05, SH, 0, 0.135, PZ - 0.01));
  front.add(...[-0.06, -0.02, 0.02, 0.06].map((x) => box(0.02, 0.004, 0.004, SD, x, 0.135, PZ + 0.016, FLAT)));
  // Upper order, narrower.
  for (const x of [-0.075, -0.052, -0.012, 0.012, 0.052, 0.075]) front.add(...shaft(0.11, 0.0068, S, x, 0.142, PZ - 0.006, SH));
  front.add(box(0.19, 0.014, 0.046, SH, 0, 0.259, PZ - 0.012));
  front.add(P(pediment(0.2, 0.07, 0.04), SH, 0, 0.266, PZ - 0.034));
  front.add(P(pediment(0.16, 0.05, 0.004), S, 0, 0.272, PZ + 0.006, FLAT));
  // the figures on the pediment: Paul in the middle, two at the corners
  for (const [x, y, k] of [[0, 0.34, 1.0], [-0.098, 0.27, 0.8], [0.098, 0.27, 0.8]]) {
    add(...[cyl(0.006 * k, 0.009 * k, 0.03 * k, 6, K.carved, WEST - 0.085, B0 + y, -x), ball(0.006 * k, K.carved, WEST - 0.085, B0 + y + 0.036 * k, -x, FLAT)]);
  }
  g.add(front);
  for (const sz of [-1, 1]) add(...balustrade(0.05, 0.026, S, WEST + 0.03, B0 + BODY + 0.012, sz * 0.12, 0.014).map((m) => {
    m.rotation.y = RIGHT;
    return m;
  }));

  // The two west towers: a square stage with a column at each corner, a round stage of columns,
  // an onion of lead and a gilt pineapple.
  for (const sz of [-1, 1]) {
    const tz = sz * 0.125;
    const tx = WEST + 0.01;
    const y0 = B0 + BODY + 0.012;
    add(blk(0.076, 0.15, 0.076, S, tx, y0, tz));
    for (let k = 0; k < 4; k++) {
      const s = sideOf(tx, tz, 0.055, k, y0);
      s.add(...skin(0.07, 0.15, [[0, 0.03, 0.03, 0.08, 1]], S, { t: 0.01, arc: 3 }));
      g.add(s);
    }
    add(blk(0.122, 0.014, 0.122, SH, tx, y0 + 0.15, tz));
    for (const [cx, cz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      add(...shaft(0.15, 0.008, S, tx + cx * 0.046, y0, tz + cz * 0.046, SH));
      add(blk(0.016, 0.01, 0.016, SH, tx + cx * 0.052, y0 + 0.164, tz + cz * 0.052), P(G.cone(0.008, 0.04, 4), S, tx + cx * 0.052, y0 + 0.194, tz + cz * 0.052, { r: [0, Math.PI / 4, 0] }));
    }
    add(cyl(0.04, 0.04, 0.09, 10, S, tx, y0 + 0.164, tz));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      add(...shaft(0.09, 0.005, S, tx + Math.sin(a) * 0.046, y0 + 0.164, tz + Math.cos(a) * 0.046, null));
    }
    add(cyl(0.054, 0.054, 0.012, 10, SH, tx, y0 + 0.254, tz));
    add(P(turned([[0.046, 0], [0.05, 0.02], [0.04, 0.045], [0.02, 0.065], [0.012, 0.08], [0.016, 0.09], [0.008, 0.1], [0, 0.104]], 10), K.lead, tx, y0 + 0.266, tz));
    add(P(turned([[0, 0], [0.01, 0.006], [0.012, 0.018], [0.007, 0.03], [0, 0.036]], 6), gold(), tx, y0 + 0.368, tz, FLAT));
  }

  // The dome. A square base over the crossing, the drum with its ring of columns, the Stone
  // Gallery, the attic with its windows, the lead dome with its ribs, the Golden Gallery and the
  // lantern, the ball and the cross.
  const D0 = B0 + BODY + 0.012;
  add(blk(0.24, 0.04, 0.24, S, 0, D0, 0));
  add(cyl(0.2, 0.2, 0.024, 16, SH, 0, D0 + 0.04, 0));
  const DR = D0 + 0.064; // foot of the drum
  const DH = 0.15; // the drum's colonnade
  add(cyl(0.15, 0.15, DH, 16, S, 0, DR, 0));
  ringOf(g, 16, 0.151, { y: DR, turn: TAU / 32 }, (i) => (i % 2
    ? [pane(0.022, 0.06, K.window, 0, 0.07, 0)]
    : [pane(0.018, 0.045, K.window, 0, 0.06, 0)]));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    add(...shaft(DH, 0.0075, S, Math.sin(a) * 0.182, DR, Math.cos(a) * 0.182, null));
  }
  add(cyl(0.198, 0.198, 0.016, 16, SH, 0, DR + DH, 0));
  add(P(G.tor(0.192, 0.004, 3, 16), S, 0, DR + DH + 0.03, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    add(box(0.006, 0.016, 0.006, S, Math.sin(a) * 0.192, DR + DH + 0.022, Math.cos(a) * 0.192, FLAT));
  }
  const AT = DR + DH + 0.016;
  add(cyl(0.158, 0.162, 0.075, 16, S, 0, AT, 0));
  ringOf(g, 16, 0.161, { y: AT, turn: TAU / 32 }, () => [pane(0.016, 0.034, K.window, 0, 0.034, 0)]);
  add(cyl(0.168, 0.168, 0.012, 16, SH, 0, AT + 0.075, 0));
  const DM = AT + 0.087;
  const domeProfile = [[0.16, 0], [0.158, 0.05], [0.148, 0.1], [0.128, 0.15], [0.098, 0.192], [0.062, 0.222], [0.03, 0.238], [0, 0.242]];
  add(P(turned(domeProfile, 16), K.lead, 0, DM, 0));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const pts = domeProfile.slice(0, 7).map(([r, y]) => [mm(Math.sin(a) * (r + 0.004)), mm(DM + y), mm(Math.cos(a) * (r + 0.004))]);
    add(P(bar(pts, 0.004, { sides: 3, seg: 5 }), K.leadLight, 0, 0, 0, FLAT));
  }
  // Little round windows low on the dome, one in every other gore.
  ringOf(g, 8, 0.158, { y: DM + 0.04, turn: TAU / 32 }, () => [pane(0.014, 0.014, K.leadDark, 0, 0, 0.003)]);
  const LT = DM + 0.236;
  add(cyl(0.04, 0.04, 0.008, 12, SH, 0, LT, 0));
  add(P(G.tor(0.04, 0.003, 3, 12), gold(), 0, LT + 0.022, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.026, 0.03, 0.07, 8, S, 0, LT + 0.008, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    add(blk(0.012, 0.07, 0.03, S, Math.sin(a) * 0.028, LT + 0.008, Math.cos(a) * 0.028, { r: [0, a, 0] }));
  }
  ringOf(g, 8, 0.027, { y: LT + 0.02, turn: TAU / 16 }, () => [pane(0.008, 0.03, K.window, 0, 0.015, 0)]);
  add(cyl(0.036, 0.036, 0.008, 8, SH, 0, LT + 0.078, 0));
  add(P(turned([[0.03, 0], [0.026, 0.016], [0.014, 0.03], [0.008, 0.05], [0.004, 0.06], [0, 0.064]], 8), K.lead, 0, LT + 0.086, 0));
  add(ball(0.016, gold(), 0, LT + 0.162, 0, FLAT, 7, 4));
  add(box(0.006, 0.05, 0.006, gold(), 0, LT + 0.198, 0, FLAT));
  add(box(0.006, 0.006, 0.03, gold(), 0, LT + 0.208, 0, FLAT));

  // A visitor on the Stone Gallery with a camera, and pigeons on its rail.
  const visitor = group(0.12, DR + DH + 0.016, 0.13, ...personParts('#ff8fb0', { head: SKIN[0], hat: '#2f6fd0' }));
  visitor.scale.setScalar(0.42);
  visitor.rotation.y = 0.8;
  add(visitor);
  const roost = pigeons('ctStPaulsGallery', [[-0.191, 0.029], [-0.183, -0.06], [0.06, -0.182], [0.178, -0.072]].map(([x, z]) => [x / 0.6, 0, z / 0.6]));
  roost.scale.setScalar(0.6);
  roost.position.y = DR + DH + 0.024;
  add(roost);

  // On the steps: the bird woman under her shawl, her basket and the bags of crumbs, the birds
  // round her feet; one sits on her hat.
  const BW = group(WEST - 0.19, 0, 0.07);
  BW.add(cyl(0.022, 0.036, 0.07, 7, '#6b4a6a', 0, 0, 0));
  BW.add(P(G.cone(0.034, 0.05, 7), '#8a6a8a', 0, 0.075, 0));
  BW.add(ball(0.019, SKIN[0], 0, 0.11, 0, FLAT));
  BW.add(cyl(0.026, 0.026, 0.006, 8, '#4b3a4a', 0, 0.128, 0));
  BW.add(cyl(0.013, 0.017, 0.018, 8, '#4b3a4a', 0, 0.131, 0));
  BW.add(box(0.008, 0.005, 0.008, '#ff8fb0', 0.012, 0.142, 0.012, FLAT));
  BW.add(cyl(0.016, 0.012, 0.018, 6, K.woodLight, -0.026, 0, 0.026));
  BW.add(P(G.tor(0.014, 0.002, 3, 8, Math.PI), K.woodDark, -0.026, 0.018, 0.026, FLAT));
  for (let i = 0; i < 3; i++) BW.add(box(0.008, 0.01, 0.006, K.white, -0.032 + i * 0.007, 0.022, 0.026, FLAT));
  add(BW);
  const birds = pigeons('ctBirdWoman', [[-0.05, 0, 0.04], [0.045, 0, 0.05], [0.0, 0, 0.078], [-0.062, 0, -0.02], [0.052, 0, -0.03], [-0.03, 0, 0.07], [0.0, 0.124, 0.0]].map(([x, y, z]) => [x / 0.65, y / 0.65, z / 0.65]), '#9aa0bd', '#7d86ad');
  birds.scale.setScalar(0.65);
  birds.position.set(WEST - 0.19, 0, 0.07);
  add(birds);
  g.userData.tick = (env, ph = 0) => {
    // The birds at her feet peck: the flock bobs.
    birds.position.y = Math.max(0, Math.sin(env.t * 5.1 + ph)) * 0.006;
    birds.rotation.y = Math.sin(env.t * 0.7 + ph) * 0.15;
  };
  return g;
}

// ---------------------------------------------------------------- London Bridge

/** A City dragon on its plinth, silver, holding the white shield with its red cross; faces +z, turned by `turn`. */
function dragonParts(x, y, z, turn = 0) {
  const SIL = '#d9dfe8';
  const SD = '#aab4c4';
  const p = [];
  const put = (m, dx, dy, dz) => {
    m.position.set(x + dx * Math.cos(turn) + dz * Math.sin(turn), y + dy, z - dx * Math.sin(turn) + dz * Math.cos(turn));
    m.rotation.y += turn;
    return m;
  };
  p.push(put(box(0.036, 0.05, 0.036, '#e6dccb'), 0, 0.025, 0));
  p.push(put(box(0.042, 0.006, 0.042, '#c9bfa9'), 0, 0.053, 0));
  // the body rearing up, the head, the tongue
  p.push(put(P(G.sph(1, 6, 4), SIL, 0, 0, 0, { s: [0.012, 0.022, 0.012] }), 0, 0.078, -0.004));
  p.push(put(P(G.sph(0.007, 6, 4), SIL), 0, 0.104, 0.006));
  p.push(put(box(0.008, 0.008, 0.016, SIL, 0, 0, 0, { r: [0.3, 0, 0] }), 0, 0.106, 0.012));
  p.push(put(P(G.cone(0.003, 0.012, 4), K.red, 0, 0, 0, FLAT), 0, 0.116, 0.002));
  for (const s of [-1, 1]) {
    p.push(put(P(G.cone(0.016, 0.034, 3), SD, 0, 0, 0, { r: [0, 0, s * 0.9], s: [1, 1, 0.25] }), s * 0.016, 0.1, -0.008));
    p.push(put(box(0.004, 0.004, 0.004, K.red, 0, 0, 0, FLAT), s * 0.03, 0.112, -0.008));
  }
  p.push(put(P(bar([[0, 0.06, -0.01], [0, 0.058, -0.024], [0, 0.07, -0.03], [0, 0.08, -0.024]], 0.003, { sides: 3 }), SIL), 0, 0, 0));
  p.push(put(box(0.02, 0.026, 0.004, K.white), 0, 0.08, 0.014));
  p.push(put(box(0.004, 0.024, 0.002, K.red, 0, 0, 0, FLAT), 0, 0.08, 0.0165));
  p.push(put(box(0.018, 0.004, 0.002, K.red, 0, 0, 0, FLAT), 0, 0.084, 0.0165));
  return p;
}

/**
 * London Bridge along its X, the roadway at bank level (y = 0) 0.24 wide: three arches of grey
 * granite on piers with cutwaters, a parapet with lanterns over the piers, the City's two silver
 * dragons guarding its +x end, and a file of commuters in bowler hats walking to work.
 */
export function ctLondonBridge({ length = 0.78 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const len = mm(length);
  const GR = '#ddd5c4';
  const GD = '#bdb2a0';
  const GL = '#ece6da';
  const SPAN = 0.16;
  const PIER = 0.05;
  const centres = [-(SPAN + PIER), 0, SPAN + PIER].map(mm);
  // The roadway and its pavements on a deck.
  add(box(len, 0.016, 0.24, GD, 0, -0.006, 0));
  add(box(len, 0.003, 0.15, '#b9b1c9', 0, 0.0035, 0, FLAT));
  for (const s of [-1, 1]) add(box(len, 0.006, 0.036, '#f6ecd9', 0, 0.003, s * 0.093, FLAT));
  // The spandrel walls with the arches cut from them, and a ring of voussoirs round each arch.
  add(P(archWall(len, -0.086, -0.012, 0.22, centres.map((cx) => [cx, SPAN / 2, -0.086])), GR, 0, 0, 0));
  for (const cx of centres) {
    for (const s of [-1, 1]) add(P(G.tor(SPAN / 2 + 0.006, 0.006, 3, 10, Math.PI), GL, cx, -0.086, s * 0.111, FLAT));
  }
  // Cutwaters up and down stream of each pier, and a band along the deck's edge.
  for (const px of [-(SPAN + PIER) / 2, (SPAN + PIER) / 2]) {
    for (const s of [-1, 1]) {
      add(P(G.cyl(0.026, 0.026, 0.07, 3), GR, px, -0.05, s * 0.12, { r: [0, s > 0 ? 0 : Math.PI, 0], s: [1, 1, 1.4] }));
      add(P(G.cone(0.026, 0.02, 3), GD, px, -0.005, s * 0.12, { r: [0, s > 0 ? 0 : Math.PI, 0], s: [1, 1, 1.4] }));
    }
  }
  for (const s of [-1, 1]) add(box(len, 0.008, 0.012, GL, 0, -0.012, s * 0.114));
  // The parapets: solid, with a coping and a pilaster over each pier, where a lantern stands.
  for (const s of [-1, 1]) {
    add(box(len, 0.03, 0.012, GR, 0, 0.015, s * 0.114));
    add(box(len + 0.004, 0.005, 0.018, GL, 0, 0.0325, s * 0.114));
    for (const px of [-(SPAN + PIER) / 2, (SPAN + PIER) / 2, -len / 2 + 0.03]) {
      add(box(0.03, 0.04, 0.022, GR, px, 0.02, s * 0.114));
      add(cyl(0.003, 0.004, 0.07, 5, K.iron, px, 0.04, s * 0.114));
      add(box(0.024, 0.003, 0.003, K.iron, px, 0.1, s * 0.114, FLAT));
      for (const q of [-1, 1]) {
        add(box(0.011, 0.016, 0.011, lit(), px + q * 0.012, 0.085, s * 0.114, FLAT));
        add(P(G.cone(0.009, 0.01, 4), K.iron, px + q * 0.012, 0.098, s * 0.114, { r: [0, Math.PI / 4, 0], noCast: true }));
      }
    }
  }
  // The dragons, outside the parapets at the City end, looking along the bridge.
  for (const s of [-1, 1]) add(...dragonParts(len / 2 - 0.03, 0, s * 0.15, -RIGHT));
  // Commuters walking to work along the +z pavement, bowlers and umbrellas, toward +x.
  const walkers = ghost(fuse('ctCommuters', () => {
    const p = [];
    [[0, '#26252e'], [0.07, '#1f3f7a'], [0.15, '#5a4440']].forEach(([x, coat], i) => {
      p.push(...personParts(coat, { head: SKIN[i % 3], x: -x, z: 0 }));
      p.push(cyl(0.022, 0.022, 0.005, 8, K.black, -x, 0.15, 0, FLAT), cyl(0.014, 0.017, 0.014, 8, K.black, -x, 0.155, 0, FLAT));
      p.push(box(0.003, 0.09, 0.003, K.black, -x + 0.012, 0.045, 0.03, FLAT));
      p.push(box(0.03, 0.022, 0.008, '#8a5a3c', -x - 0.002, 0.04, -0.03));
    });
    return p;
  }));
  add(walkers);
  span(g, [[-len / 2, 0.15, -0.16], [len / 2, 0.15, 0.16]]);
  g.userData.tick = (env, ph = 0) => {
    const run = len - 0.04;
    const d = (env.t * 0.045 + ph * 0.1) % run;
    walkers.position.set(-len / 2 + 0.02 + d, Math.abs(Math.sin(env.t * 9)) * 0.003, 0.088);
    // They come up onto the bridge from nothing at one end and are gone at the other.
    const k = Math.min(1, d / 0.1, (run - d) / 0.1);
    walkers.scale.setScalar(0.75 * Math.max(0.001, k));
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Monument

/**
 * The Monument to the Great Fire: a pedestal with its carved panel and a dragon at each corner,
 * the fluted Doric column, the caged balcony with somebody up there, and the gilt urn of flames.
 * The urn's middle is at y = 0.62 (the scene flares it).
 */
export function ctMonument() {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = K.stone;
  const SH = K.stoneShade;
  const SD = K.stoneDark;
  // Steps, the pedestal, its mouldings.
  add(blk(0.16, 0.008, 0.16, SD, 0, 0, 0), blk(0.14, 0.008, 0.14, SH, 0, 0.008, 0));
  add(blk(0.1, 0.11, 0.1, S, 0, 0.016, 0));
  add(blk(0.112, 0.012, 0.112, SH, 0, 0.016, 0), blk(0.114, 0.014, 0.114, SH, 0, 0.126, 0));
  // the panels: on the front the relief (London fallen on a rock, Time lifting her, the King), plain on the others
  for (let q = 0; q < 4; q++) {
    const s = sideOf(0, 0, 0.05, q, 0.03);
    s.add(box(0.07, 0.07, 0.004, SH, 0, 0.045, 0.002));
    if (q === 0) {
      s.add(box(0.016, 0.03, 0.004, SD, -0.02, 0.04, 0.005, FLAT), ball(0.008, SD, -0.02, 0.062, 0.005, FLAT));
      s.add(box(0.014, 0.034, 0.004, SD, 0.004, 0.042, 0.005, FLAT), ball(0.007, SD, 0.004, 0.064, 0.005, FLAT));
      s.add(box(0.018, 0.04, 0.004, SD, 0.025, 0.045, 0.005, FLAT), ball(0.008, gold(), 0.025, 0.071, 0.005, FLAT));
      s.add(box(0.06, 0.01, 0.004, SD, 0, 0.022, 0.005, FLAT));
    }
    g.add(s);
  }
  // Iron railings round the steps, with a gate at the front and a lamp at each front corner.
  for (let q = 0; q < 4; q++) {
    const s = sideOf(0, 0, 0.074, q, 0.016);
    if (q === 0) for (const x of [-0.045, 0.045]) s.add(...railing(0.05, 0.03, K.iron, { x, pitch: 0.012 }));
    else s.add(...railing(0.14, 0.03, K.iron, { pitch: 0.012 }));
    g.add(s);
  }
  for (const x of [-0.07, 0.07]) add(cyl(0.003, 0.004, 0.09, 5, K.iron, x, 0.016, 0.074), box(0.012, 0.016, 0.012, lit(), x, 0.114, 0.074, FLAT), P(G.cone(0.01, 0.012, 4), K.iron, x, 0.128, 0.074, { r: [0, Math.PI / 4, 0], noCast: true }));
  // The column: a base, the shaft with its flutes, the capital.
  add(cyl(0.04, 0.044, 0.012, 12, SH, 0, 0.14, 0));
  add(P(turned([[0.036, 0], [0.034, 0.1], [0.031, 0.25], [0.027, 0.44], [0.0, 0.44]], 14), S, 0, 0.152, 0));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + 0.2;
    add(P(G.box(0.003, 0.43, 0.003), SH, Math.sin(a) * 0.033, 0.372, Math.cos(a) * 0.033, { r: [-Math.cos(a) * 0.02, 0, Math.sin(a) * 0.02], noCast: true }));
  }
  add(cyl(0.032, 0.03, 0.012, 12, SH, 0, 0.592, 0));
  add(blk(0.07, 0.014, 0.07, S, 0, 0.604, 0));
  // The balcony: a cage of iron round the top.
  add(P(G.tor(0.046, 0.0025, 3, 8), K.iron, 0, 0.646, 0, { r: [RIGHT, 0, Math.PI / 8], noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(box(0.003, 0.03, 0.003, K.iron, Math.sin(a) * 0.045, 0.633, Math.cos(a) * 0.045, FLAT));
  }
  const visitor = group(0.026, 0.618, 0.022, ...personParts('#2fb8a8', { head: SKIN[1], hat: '#ffcb47' }));
  visitor.scale.setScalar(0.28);
  add(visitor);
  // The drum, and the urn of gilt flames on it.
  add(cyl(0.02, 0.024, 0.036, 8, S, 0, 0.618, 0));
  add(cyl(0.026, 0.026, 0.006, 8, SH, 0, 0.654, 0));
  add(ball(0.024, gold(), 0, 0.68, 0, FLAT, 8, 6));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const up = i % 2 ? 0.5 : 0.25;
    add(P(G.cone(0.008, 0.03, 4), gold(), Math.sin(a) * 0.018, 0.692 + up * 0.01, Math.cos(a) * 0.018, { r: [Math.cos(a) * up, 0, -Math.sin(a) * up], noCast: true }));
  }
  add(P(G.cone(0.01, 0.04, 5), gold(), 0, 0.716, 0, FLAT));
  return g;
}

// ---------------------------------------------------------------- Wren's steeples

/**
 * A City church by Wren: a stone nave with tall round-headed windows under a lead roof, the
 * tower at its -x end, and on it one of four steeples by `kind`: 0 the wedding cake (tiers of
 * arcades shrinking to an obelisk), 1 Bow (a round temple of columns, a gilt dragon vane),
 * 2 a black lead needle on an ogee, 3 a lantern and cupola, with a gilt clock hung out over the street.
 */
export function ctWrenChurch({ kind = 0, seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed * 7 + kind);
  const S = pick(Q, ['#f4e9d1', '#efe2c4', '#f6eddc']);
  const SH = K.stoneShade;
  const k = ((kind | 0) % 4 + 4) % 4;
  const NL = mm(0.17 + Q() * 0.03);
  const NW = 0.1;
  const NH = 0.1;
  // The nave.
  add(blk(NL - 0.03, NH, NW - 0.032, S, 0.03, 0, 0));
  for (const side of [0, 2]) {
    const s = sideOf(0.03, 0, NW / 2, side);
    s.add(...skin(NL, NH, bays(3, 0.05, (x) => [[x, 0.025, 0.022, 0.04, 1]]), S));
    s.add(box(NL + 0.006, 0.008, 0.012, SH, 0, NH, -0.004));
    g.add(s);
  }
  const east = sideOf(0.03, 0, NL / 2, 1);
  east.add(...skin(NW, NH, [[0, 0.025, 0.03, 0.045, 1]], S));
  g.add(east);
  add(P(ridgeRoof(NW + 0.008, NL, 0.045), k === 2 ? K.leadDark : K.lead, 0.03, NH + 0.004, 0, { r: [0, RIGHT, 0] }));
  // The tower.
  const TX = mm(0.03 - NL / 2 - 0.03);
  const TW = 0.064;
  const TH = 0.2;
  add(blk(TW - 0.032, TH, TW - 0.032, S, TX, 0, 0));
  for (let q = 0; q < 4; q++) {
    const s = sideOf(TX, 0, TW / 2, q);
    s.add(...skin(TW, TH, q === 3 ? [[0, 0, 0.026, 0.045, 1], [0, 0.13, 0.022, 0.035, 1]] : [[0, 0.07, 0.016, 0.03, 1], [0, 0.13, 0.022, 0.035, 1]], S));
    s.add(box(TW + 0.004, 0.006, 0.01, SH, 0, 0.11, -0.004));
    g.add(s);
  }
  add(blk(TW + 0.014, 0.012, TW + 0.014, SH, TX, TH, 0));
  const Y = TH + 0.012;
  if (k === 0) {
    // The wedding cake: four octagonal tiers of open arches, each smaller, an obelisk on top.
    let y = Y;
    for (let i = 0; i < 4; i++) {
      const r = 0.034 - i * 0.006;
      const h = 0.05 - i * 0.008;
      add(cyl(r * 0.55, r * 0.55, h, 8, '#e9dcc0', TX, y, 0));
      for (let j = 0; j < 8; j++) {
        const a = (j / 8) * TAU;
        add(box(0.006, h, 0.006, S, TX + Math.sin(a) * r, y + h / 2, Math.cos(a) * r, FLAT));
      }
      add(cyl(r + 0.006, r + 0.006, 0.007, 8, SH, TX, y + h, 0));
      y += h + 0.007;
    }
    add(P(G.cone(0.012, 0.07, 4), S, TX, y + 0.035, 0, { r: [0, Math.PI / 4, 0] }));
    add(ball(0.006, gold(), TX, y + 0.075, 0, FLAT));
  } else if (k === 1) {
    // Bow: corner pinnacles, a round temple of columns, a stage of brackets, an obelisk, the dragon.
    for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) add(P(G.cone(0.008, 0.035, 4), SH, TX + x * 0.034, Y + 0.0175, z * 0.034, { r: [0, Math.PI / 4, 0] }));
    add(cyl(0.022, 0.022, 0.06, 8, S, TX, Y, 0));
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * TAU;
      add(...shaft(0.06, 0.004, S, TX + Math.sin(a) * 0.031, Y, Math.cos(a) * 0.031, SH));
    }
    add(cyl(0.036, 0.036, 0.008, 10, SH, TX, Y + 0.06, 0));
    add(P(turned([[0.024, 0], [0.02, 0.02], [0.012, 0.03], [0.014, 0.04], [0.008, 0.05]], 8), S, TX, Y + 0.068, 0));
    add(P(G.cone(0.009, 0.08, 4), S, TX, Y + 0.158, 0, { r: [0, Math.PI / 4, 0] }));
    add(ball(0.006, gold(), TX, Y + 0.2, 0, FLAT));
    add(box(0.024, 0.008, 0.003, gold(), TX + 0.004, Y + 0.214, 0, FLAT));
    add(P(G.cone(0.006, 0.014, 3), gold(), TX + 0.002, Y + 0.222, 0, { s: [1, 1, 0.3], noCast: true }));
    add(box(0.006, 0.01, 0.003, gold(), TX + 0.017, Y + 0.221, 0, FLAT));
  } else if (k === 2) {
    // A lead ogee, a little balcony, a tall needle.
    add(P(turned([[0.032, 0], [0.034, 0.012], [0.028, 0.03], [0.016, 0.045], [0.012, 0.055], [0.014, 0.06], [0, 0.062]], 8), K.night, TX, Y, 0));
    add(P(G.tor(0.016, 0.002, 3, 8), K.iron, TX, Y + 0.058, 0, { r: [RIGHT, 0, 0], noCast: true }));
    add(P(G.cone(0.01, 0.16, 6), K.night, TX, Y + 0.14, 0));
    add(ball(0.007, gold(), TX, Y + 0.22, 0, FLAT));
    add(box(0.003, 0.02, 0.003, gold(), TX, Y + 0.235, 0, FLAT));
  } else {
    // A lantern of eight sides with a lead cupola; a clock hung over the street on a bracket.
    add(cyl(0.028, 0.03, 0.06, 8, S, TX, Y, 0));
    ringOf(g, 8, 0.029, { cx: TX, y: Y, turn: TAU / 16 }, () => [pane(0.012, 0.036, K.window, 0, 0.03, 0)]);
    add(cyl(0.034, 0.034, 0.008, 8, SH, TX, Y + 0.06, 0));
    add(P(turned([[0.03, 0], [0.028, 0.02], [0.018, 0.038], [0.008, 0.046], [0.004, 0.06], [0, 0.065]], 8), K.lead, TX, Y + 0.068, 0));
    add(ball(0.006, gold(), TX, Y + 0.136, 0, FLAT));
    add(box(0.004, 0.004, 0.05, K.iron, TX, 0.15, TW / 2 + 0.02, FLAT));
    add(cyl(0.022, 0.022, 0.008, 12, K.night, TX, 0.126, TW / 2 + 0.05, { r: [0, 0, RIGHT] }));
    for (const s of [-1, 1]) {
      add(cyl(0.018, 0.018, 0.002, 12, K.white, TX + s * 0.005, 0.129, TW / 2 + 0.05, { r: [0, 0, RIGHT], noCast: true }));
      add(box(0.002, 0.012, 0.0025, K.night, TX + s * 0.0065, 0.135, TW / 2 + 0.05, FLAT));
      add(box(0.002, 0.0025, 0.009, K.night, TX + s * 0.0065, 0.13, TW / 2 + 0.054, FLAT));
    }
    add(ball(0.005, gold(), TX, 0.155, TW / 2 + 0.05, FLAT));
  }
  // A pigeon on the roof ridge.
  const pigeon = perched(`ctWrenRoof${k}`, [[0, 0, 0]]);
  pigeon.scale.setScalar(0.5);
  pigeon.position.set(mm(0.03 + (Q() - 0.5) * 0.1), NH + 0.044, 0);
  add(pigeon);
  return g;
}

// ---------------------------------------------------------------- the Millennium footbridge

/**
 * The Millennium footbridge along its X: a thin silver deck on ribs, carried by the cables that
 * run low along both its sides from one bank to the other over two Y-shaped piers in the river.
 * The deck sways a little, as it did on the day it opened; walkers cross it both ways.
 */
export function ctMillennium({ length = 0.8 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const len = mm(length);
  const half = len / 2;
  const PX = 0.16;
  const CZ = 0.058;
  const CON = '#d8dbe2';
  // The piers: a stem out of the water, two arms up to the cables, a cutwater at the foot.
  for (const px of [-PX, PX]) {
    add(box(0.024, 0.07, 0.036, CON, px, -0.064, 0));
    add(P(G.cyl(0.018, 0.018, 0.05, 3), CON, px, -0.07, 0.02, { s: [1, 1, 1.2] }), P(G.cyl(0.018, 0.018, 0.05, 3), CON, px, -0.07, -0.02, { r: [0, Math.PI, 0], s: [1, 1, 1.2] }));
    for (const s of [-1, 1]) add(beam([px, -0.032, s * 0.008], [px, 0.008, s * CZ], 0.01, K.steelDark));
  }
  // The ends: a low plinth at each bank, a lamp on it.
  for (const s of [-1, 1]) {
    add(blk(0.05, 0.01, 0.1, '#d9d3c7', s * (half - 0.025), 0, 0));
    for (const z of [-0.045, 0.045]) add(cyl(0.004, 0.004, 0.006, 6, K.steelDark, s * (half - 0.01), 0.01, z, FLAT));
  }
  // What sways: the deck, its ribs, its rails and the cables, and the walkers on it.
  const deck = fuse(`ctMillDeck|${len}`, () => {
    const p = [];
    p.push(box(len - 0.02, 0.006, 0.05, '#eef1f5', 0, 0.012, 0));
    p.push(box(len - 0.02, 0.002, 0.03, '#c9b48f', 0, 0.0155, 0, FLAT));
    for (const s of [-1, 1]) {
      p.push(box(len - 0.02, 0.014, 0.0025, '#cfe6f2', 0, 0.023, s * 0.026, FLAT));
      p.push(box(len - 0.02, 0.003, 0.004, K.steel, 0, 0.031, s * 0.026, FLAT));
    }
    const n = Math.round((len - 0.04) / 0.04);
    for (let i = 0; i <= n; i++) p.push(box(0.006, 0.004, 0.13, K.steelDark, -half + 0.02 + (i * (len - 0.04)) / n, 0.008, 0));
    for (const s of [-1, 1]) {
      for (const dy of [0, 0.007]) {
        const pts = [[-half + 0.01, 0.006], [-0.3, 0.004], [-PX, 0.008], [-0.08, 0.0], [0, -0.002], [0.08, 0.0], [PX, 0.008], [0.3, 0.004], [half - 0.01, 0.006]]
          .map(([x, y]) => [mm(x), mm(y + dy), s * CZ]);
        p.push(P(bar(pts, 0.0025, { sides: 4, seg: 24 }), K.steel));
      }
    }
    return p;
  });
  g.add(deck);
  const walkers = [['#ff8fb0', '#ffcb47', 1], ['#2fb8a8', null, -1], ['#7a5cc9', '#26252e', 1]].map(([coat, hat, dir], i) => {
    const w = fuse(`ctMillWalker|${coat}`, () => personParts(coat, { head: SKIN[i % 3], hat }));
    w.scale.setScalar(0.7);
    w.userData.dir = dir;
    deck.add(w);
    return w;
  });
  g.userData.tick = (env, ph = 0) => {
    deck.rotation.x = Math.sin(env.t * 2.3 + ph) * 0.025;
    walkers.forEach((w, i) => {
      const run = len - 0.12;
      const d = ((env.t * 0.04 + i * 0.27) % run);
      const x = w.userData.dir > 0 ? -run / 2 + d : run / 2 - d;
      w.position.set(x, 0.015 + Math.abs(Math.sin(env.t * 8 + i)) * 0.003, (i - 1) * 0.012);
      w.rotation.set(0, w.userData.dir > 0 ? RIGHT : -RIGHT, 0);
      // Leaning against the sway, as everybody did.
      w.rotation.z = -deck.rotation.x * 4 * w.userData.dir;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Pudding Lane

/**
 * The king's baker's in Pudding Lane: a narrow timber-framed house leaning out over the street,
 * its shop window open with loaves on the board, a painted sign with a loaf on it, the bread
 * oven bulging out of its side under a tall brick chimney, a cat asleep on the sill and a basket
 * of loaves on a barrel. Its shop window is at (-0.02, 0.04, 0.062) (the scene's smoke comes out there).
 */
export function ctBakery() {
  const g = group();
  const add = (...m) => g.add(...m);
  const PL = K.plaster;
  const TB = K.timber;
  const W = 0.13;
  const D = 0.1;
  // Ground floor: plaster between posts, the shop window and the door.
  add(blk(W - 0.02, 0.08, D - 0.02, PL, 0, 0, 0));
  const front = sideOf(0, 0, D / 2, 0);
  front.add(...skin(W, 0.08, [[-0.022, 0.024, 0.056, 0.036, 0], [0.04, 0, 0.026, 0.06, 0]], PL, { dark: '#3a2a26' }));
  front.add(box(0.06, 0.006, 0.02, K.woodDark, -0.022, 0.024, 0.006));
  for (const [x, c] of [[-0.04, '#d99a55'], [-0.026, '#c9803f'], [-0.012, '#e3ad66'], [0.0, '#b9773a']]) front.add(P(G.sph(1, 6, 4), c, x, 0.031, 0.006, { s: [0.007, 0.005, 0.009] }));
  front.add(box(0.022, 0.03, 0.003, K.woodDark, 0.04, 0.015, 0.001));
  for (const x of [-W / 2 + 0.004, 0.012, W / 2 - 0.004]) front.add(box(0.008, 0.08, 0.006, TB, x, 0.04, 0.001));
  front.add(box(W, 0.008, 0.008, TB, 0, 0.078, 0.002));
  g.add(front);
  for (const k of [1, 3]) {
    const s = sideOf(0, 0, W / 2, k);
    s.add(box(D, 0.08, 0.004, PL, 0, 0.04, -0.002));
    for (const x of [-D / 2 + 0.004, 0, D / 2 - 0.004]) s.add(box(0.008, 0.08, 0.004, TB, x, 0.04, 0.001));
    s.add(beam([-0.04, 0.005, 0.001], [-0.004, 0.075, 0.001], 0.006, TB));
    g.add(s);
  }
  // The upper floor, jettied out over the street, its windows leaded.
  const UY = 0.08;
  add(blk(W + 0.004, 0.072, D + 0.004, PL, 0, UY, 0.01));
  add(box(W + 0.012, 0.008, D + 0.016, TB, 0, UY + 0.002, 0.01));
  const upper = sideOf(0, 0.01, D / 2 + 0.002, 0, UY);
  for (const x of [-W / 2 + 0.005, -0.022, 0.022, W / 2 - 0.005]) upper.add(box(0.007, 0.072, 0.004, TB, x, 0.036, 0.002));
  upper.add(beam([-0.06, 0.004, 0.002], [-0.03, 0.068, 0.002], 0.005, TB), beam([0.06, 0.004, 0.002], [0.03, 0.068, 0.002], 0.005, TB));
  upper.add(box(0.034, 0.03, 0.003, '#7fb6d9', 0, 0.036, 0.002), box(0.04, 0.004, 0.006, TB, 0, 0.019, 0.004));
  upper.add(box(0.002, 0.03, 0.004, TB, 0, 0.036, 0.004), box(0.034, 0.002, 0.004, TB, 0, 0.036, 0.004));
  for (const k of [1, 3]) {
    const s = sideOf(0, 0.01, W / 2 + 0.002, k, UY);
    for (const x of [-D / 2 + 0.004, 0, D / 2 - 0.004]) s.add(box(0.007, 0.072, 0.004, TB, x, 0.036, 0.001));
    s.add(beam([0.004, 0.004, 0.001], [0.046, 0.068, 0.001], 0.005, TB), box(0.022, 0.02, 0.003, '#7fb6d9', -0.026, 0.04, 0.001));
    g.add(s);
  }
  // a pot of herbs on the upper sill
  upper.add(cyl(0.006, 0.005, 0.01, 6, '#e0865a', 0.008, 0.021, 0.008), P(G.ico(0.008, 0), K.leaf, 0.008, 0.032, 0.008, FLAT));
  g.add(upper);
  // The gable to the street, timbered, and the tiled roof.
  const RY = UY + 0.072;
  add(P(ridgeRoof(W + 0.024, D + 0.03, 0.08), '#c45a3c', 0, RY, 0.01));
  const gable = sideOf(0, 0.01, D / 2 + 0.002, 0, RY);
  gable.add(P(pediment(W + 0.002, 0.076, 0.006), PL, 0, 0, -0.004));
  gable.add(box(0.006, 0.06, 0.004, TB, 0, 0.03, 0.003), beam([-0.05, 0.004, 0.003], [0, 0.05, 0.003], 0.005, TB), beam([0.05, 0.004, 0.003], [0, 0.05, 0.003], 0.005, TB));
  gable.add(box(0.016, 0.016, 0.003, '#7fb6d9', -0.022, 0.022, 0.002));
  g.add(gable);
  // The oven bulging out of the west side, and the chimney over it.
  add(P(hemi(0.04, 0, TAU, 8, 3), K.brickLight, -W / 2 - 0.006, 0, -0.01, { s: [0.8, 1.1, 1] }));
  add(blk(0.036, 0.3, 0.04, K.brick, -W / 2 - 0.012, 0, -0.03));
  add(blk(0.044, 0.01, 0.048, K.brickDark, -W / 2 - 0.012, 0.3, -0.03));
  for (const x of [-0.006, 0.008]) add(cyl(0.006, 0.007, 0.022, 6, '#e0865a', -W / 2 - 0.012 + x, 0.31, -0.03));
  // The sign: an iron bracket and a board with a loaf on it.
  add(box(0.004, 0.004, 0.05, K.iron, W / 2 - 0.01, 0.15, D / 2 + 0.03, FLAT));
  const sign = live(group(W / 2 - 0.01, 0.148, D / 2 + 0.046));
  sign.add(box(0.004, 0.032, 0.03, '#2f6b52', 0, -0.018, 0));
  sign.add(P(G.sph(1, 6, 4), '#e3ad66', 0.003, -0.018, 0, { s: [0.002, 0.008, 0.011], noCast: true }), P(G.sph(1, 6, 4), '#e3ad66', -0.003, -0.018, 0, { s: [0.002, 0.008, 0.011], noCast: true }));
  add(sign);
  // A barrel with a basket of loaves; the cat asleep on the shop sill.
  add(cyl(0.02, 0.018, 0.04, 8, K.wood, 0.05, 0, D / 2 + 0.03));
  add(P(G.tor(0.019, 0.002, 3, 8), K.iron, 0.05, 0.028, D / 2 + 0.03, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.02, 0.016, 0.014, 8, '#d9a066', 0.05, 0.04, D / 2 + 0.03));
  for (const [x, z, c] of [[-0.006, 0, '#c9803f'], [0.007, 0.004, '#e3ad66'], [0, -0.007, '#b9773a']]) add(P(G.sph(1, 6, 4), c, 0.05 + x, 0.057, D / 2 + 0.03 + z, { s: [0.009, 0.006, 0.006] }));
  const cat = group(-0.05, 0.027, D / 2 + 0.008);
  cat.add(P(G.sph(1, 6, 4), '#f08a3c', 0, 0.008, 0, { s: [0.014, 0.008, 0.009] }), ball(0.007, '#f08a3c', 0.012, 0.012, 0.002, FLAT), P(G.tor(0.008, 0.002, 3, 6, Math.PI), '#f08a3c', -0.006, 0.004, 0.006, { r: [RIGHT, 0, 0], noCast: true }));
  cat.add(P(G.cone(0.003, 0.005, 3), '#f08a3c', 0.014, 0.02, 0, FLAT), P(G.cone(0.003, 0.005, 3), '#f08a3c', 0.01, 0.02, 0.004, FLAT));
  add(cat);
  g.userData.tick = (env, ph = 0) => {
    sign.rotation.x = Math.sin(env.t * 1.4 + ph) * 0.12;
  };
  return g;
}

// ---------------------------------------------------------------- Southwark Cathedral

/**
 * Southwark Cathedral, along its X with its south side to +z: a Gothic nave of grey-gold stone
 * with lancet windows between buttresses, a lower Lady Chapel at the east end, and the square
 * crossing tower with its battlements and four tall pinnacles.
 */
export function ctSouthwark() {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = '#e8dcc0';
  const SH = '#cbbd9c';
  const SD = '#a99a7a';
  const roof = '#6f7fa0';
  // Nave, chancel, Lady Chapel.
  for (const [cx, len, h, w] of [[-0.1, 0.22, 0.11, 0.12], [0.12, 0.1, 0.11, 0.12], [0.215, 0.09, 0.07, 0.1]]) {
    add(blk(len - 0.02, h, w - 0.03, S, cx, 0, 0));
    for (const k of [0, 2]) {
      const s = sideOf(cx, 0, w / 2, k);
      const n = Math.max(1, Math.round(len / 0.055));
      s.add(...skin(len, h, bays(n, len / n, (x) => [[x, 0.025, 0.018, 0.04, 3]]), S));
      for (let i = 0; i <= n; i++) s.add(blk(0.012, h * 0.85, 0.014, SH, mm(-len / 2 + (i * len) / n), 0, 0.004), P(G.cone(0.006, 0.02, 4), SH, mm(-len / 2 + (i * len) / n), h * 0.85 + 0.01, 0.004, { r: [0, Math.PI / 4, 0], noCast: true }));
      g.add(s);
    }
    add(box(len, 0.01, w + 0.006, SH, cx, h + 0.005, 0));
    add(P(ridgeRoof(w, len, 0.05), roof, cx, h + 0.01, 0, { r: [0, RIGHT, 0] }));
  }
  // The west front: a great pointed window and a door.
  const west = sideOf(-0.1, 0, 0.11, 3);
  west.add(...skin(0.12, 0.11, [[0, 0, 0.026, 0.035, 3], [0, 0.055, 0.04, 0.03, 3]], S));
  west.add(P(pediment(0.124, 0.05, 0.01), S, 0, 0.11, -0.01));
  g.add(west);
  const east = sideOf(0.215, 0, 0.045, 1);
  east.add(...skin(0.1, 0.07, [[-0.025, 0.02, 0.016, 0.03, 3], [0, 0.02, 0.016, 0.034, 3], [0.025, 0.02, 0.016, 0.03, 3]], S));
  g.add(east);
  // The tower over the crossing.
  const TX = 0.03;
  add(blk(0.09, 0.16, 0.13, S, TX, 0, 0));
  add(blk(0.05, 0.2, 0.05, S, TX, 0.16, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(TX, 0, 0.04, k, 0.16);
    s.add(...skin(0.08, 0.2, [[-0.014, 0.1, 0.014, 0.05, 3], [0.014, 0.1, 0.014, 0.05, 3], [0, 0.03, 0.018, 0.03, 3]], S));
    s.add(box(0.084, 0.008, 0.01, SH, 0, 0.09, -0.002));
    // the battlements
    for (let i = 0; i < 4; i++) s.add(blk(0.012, 0.014, 0.012, S, -0.03 + i * 0.02, 0.2, -0.004));
    g.add(s);
  }
  add(blk(0.088, 0.008, 0.088, SH, TX, 0.36, 0));
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    add(blk(0.018, 0.04, 0.018, S, TX + x * 0.04, 0.36, z * 0.04));
    add(P(G.cone(0.012, 0.08, 4), SH, TX + x * 0.04, 0.44, z * 0.04, { r: [0, Math.PI / 4, 0] }));
    add(ball(0.005, gold(), TX + x * 0.04, 0.483, z * 0.04, FLAT));
  }
  add(blk(0.01, 0.05, 0.01, SD, TX, 0.368, 0), box(0.03, 0.006, 0.004, gold(), TX + 0.008, 0.42, 0, FLAT));
  return g;
}

// ---------------------------------------------------------------- the scene of face T: the Great Fire remembered

/** Where the scene of face T finds its props (face coordinates), as ct.py places them. */
const FIRE = {
  urn: [0.3, 0.68, -0.62], // the Monument's urn
  window: [0.615, 0.05, -0.52], // the bakery's shop window (the bakery turned to face west)
  door: [0.6, -0.455],
  chimney: [0.71, 0.33, -0.577],
  lane: 0.5, // Pudding Lane, x
  chain: [[0.56, -0.2], [0.545, -0.27], [0.545, -0.34], [0.55, -0.41], [0.555, -0.475]],
  baker: [[0.6, -0.455], [0.5, -0.43], [0.45, -0.36], [0.44, -0.3]],
};

/**
 * For face T, at the face's centre: the Great Fire remembered. Smoke rises from the bakery in
 * Pudding Lane and flames show in its window; the Monument's urn flares up like a beacon; the
 * baker runs out with a smoking tray of loaves; five neighbours run down the lane and make a chain
 * from the river, passing buckets hand to hand (the first dips them in the Thames); three throws,
 * and the last one puts it out in one great splash; everybody cheers. They stand about a while,
 * then go home up the lane and the baker goes back in. Every 26 seconds.
 */
export function ctFireScene({ every = 26 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const PUFF = mat('#6b6470', { transparent: true, opacity: 0.8, depthWrite: false });
  const WHITE = mat('#f4f1ee', { transparent: true, opacity: 0.8, depthWrite: false });
  const flame = glow(K.flame, '#ff5a1a', 1.2);
  const core = glow(K.flameCore, '#ffb300', 1.2);
  // The urn's flare: tongues of fire round the gilt ball, and a ring of light.
  const flare = ghost(live(group(...FIRE.urn)));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    flare.add(P(G.cone(0.016, 0.07, 4), i % 2 ? flame : core, Math.sin(a) * 0.02, 0.04, Math.cos(a) * 0.02, { r: [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4], noCast: true }));
  }
  flare.add(P(G.cone(0.022, 0.11, 5), core, 0, 0.07, 0, FLAT));
  const halo = P(G.tor(0.05, 0.006, 3, 16), glow('#ffe27a', '#ffb300', 0.9), 0, 0.02, 0, { r: [RIGHT, 0, 0], noCast: true });
  flare.add(halo);
  add(flare);
  // The fire in the shop window.
  const fire = ghost(live(group(...FIRE.window)));
  for (const [x, z, h] of [[0.006, -0.02, 0.05], [0.008, 0, 0.065], [0.006, 0.02, 0.045]]) {
    fire.add(P(G.cone(0.012, h, 4), flame, x, h / 2, z, FLAT), P(G.cone(0.006, h * 0.6, 4), core, x + 0.004, h * 0.3, z, FLAT));
  }
  add(fire);
  // Smoke: puffs that rise from the chimney and from the window, and the white steam after.
  const puffs = [0, 1, 2, 3, 4, 5].map((i) => {
    const m = ghost(live(P(G.ico(0.025, 0), i < 4 ? PUFF : WHITE, 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    add(m);
    return m;
  });
  // The baker: white coat and cap, a tray of loaves, smoke off it.
  const baker = ghost(fuse('ctBaker', () => [
    ...personParts('#fffaf0', { head: SKIN[0] }),
    cyl(0.026, 0.03, 0.03, 7, '#fffaf0', 0, 0.152, 0),
    box(0.07, 0.005, 0.05, K.iron, 0.04, 0.085, 0),
    ...[[0.025, -0.012], [0.045, 0.01], [0.055, -0.01]].map(([x, z]) => P(G.sph(1, 6, 4), '#5a3a2a', x, 0.092, z, { s: [0.012, 0.007, 0.009] })),
    box(0.008, 0.008, 0.05, '#fffaf0', 0.02, 0.085, 0, FLAT),
  ]));
  baker.rotation.order = 'YXZ';
  add(baker);
  const trayPuff = ghost(live(P(G.ico(0.016, 0), PUFF, 0, 0, 0, FLAT)));
  add(trayPuff);
  // The neighbours of the chain, each a different coat and hat.
  const coats = [['#2f6fd0', '#7a4a2a'], ['#3fb85a', null], ['#8a6a4a', '#26252e'], ['#ff8fb0', '#fffaf0'], ['#f08a3c', '#2f6b52']];
  const folk = coats.map(([coat, hat], i) => {
    const f = ghost(fuse(`ctChain|${i}`, () => [
      ...personParts(coat, { head: SKIN[i % 3], hat }),
      box(0.012, 0.05, 0.012, coat, 0.03, 0.085, 0, { r: [0, 0, -1.2] }),
    ]));
    f.rotation.order = 'YXZ';
    add(f);
    return f;
  });
  // Buckets: three of them going up the chain one after another, and the water each throws.
  const bucketShape = () => [cyl(0.014, 0.011, 0.022, 7, K.wood), P(G.tor(0.014, 0.0018, 3, 8), K.iron, 0, 0.018, 0, { r: [RIGHT, 0, 0], noCast: true }), P(G.tor(0.012, 0.0015, 3, 8, Math.PI), K.iron, 0, 0.022, 0, FLAT)];
  const buckets = [0, 1, 2].map(() => {
    const b = ghost(fuse('ctBucket', bucketShape));
    add(b);
    return b;
  });
  const throws = [0, 1, 2].map(() => {
    const w = ghost(live(P(G.sph(1, 6, 4), mat('#9fdcf5', { transparent: true, opacity: 0.85 }), 0, 0, 0, { s: [0.016, 0.012, 0.03], noCast: true })));
    add(w);
    return w;
  });
  const splash = burst('ctFireSplash', WATER_DROPS, 0.2);
  add(splash);
  const rings = [0, 1].map(() => {
    const r = ghost(live(P(G.tor(0.03, 0.003, 3, 14), mat('#dff4ff', { transparent: true, opacity: 0.8 }), FIRE.chain[0][0], -0.078, -0.13, { r: [RIGHT, 0, 0], noCast: true })));
    add(r);
    return r;
  });
  span(g, [[0.25, 0, -1], [0.95, 0.8, -0.12]]);

  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const face = (o, tx, tz) => Math.atan2(tx - o.position.x, tz - o.position.z);
  const T0 = 0.3;
  // When each throw lands, and how much fire is left after it.
  const LAND = [5.95, 6.75, 7.55];
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, T0, every);
    const on = c >= 0;
    // ---- the fire and the smoke
    let heat = 0;
    if (on) heat = smooth(c / 0.6) * (c < LAND[0] ? 1 : c < LAND[1] ? 0.62 : c < LAND[2] ? 0.3 : 0);
    fire.visible = heat > 0.01;
    if (fire.visible) {
      fire.scale.set(1, heat * (0.8 + 0.25 * Math.sin(env.t * 17)), 1);
      fire.children.forEach((m, i) => { m.position.y = 0.03 + Math.sin(env.t * 23 + i) * 0.004; });
    }
    puffs.forEach((m, i) => {
      if (!on) { m.visible = false; return; }
      if (i < 4) {
        // grey smoke while it burns, from the chimney (0, 1) and the window (2, 3)
        const u = (c * 0.55 + i * 0.25) % 1;
        const fromChimney = i < 2;
        const [x, y, z] = fromChimney ? FIRE.chimney : [FIRE.window[0] - 0.02, FIRE.window[1] + 0.08, FIRE.window[2]];
        m.visible = heat > 0.05;
        m.position.set(x - u * 0.04, y + u * 0.22, z + Math.sin(u * 5 + i) * 0.02);
        m.scale.setScalar((0.5 + u * 1.3) * (0.4 + heat * 0.8));
      } else {
        // the white steam of the last splash
        const k = (c - LAND[2]) / 1.8;
        m.visible = k > 0 && k < 1;
        m.position.set(FIRE.window[0] - 0.01 + (i - 4.5) * 0.03, FIRE.window[1] + 0.05 + k * 0.25, FIRE.window[2] + (i - 4.5) * 0.02);
        m.scale.setScalar(0.6 + k * 1.6);
      }
    });
    // ---- the Monument's urn: it flares as the fire breaks out, and once more at the cheer
    const blaze = on ? Math.max(hump(c, 0.4, 5.4), 0.7 * hump(c, 7.8, 9.6)) : 0;
    flare.visible = blaze > 0.02;
    if (flare.visible) {
      flare.scale.set(0.4 + blaze * 0.9, 0.3 + blaze * (1.1 + 0.15 * Math.sin(env.t * 15)), 0.4 + blaze * 0.9);
      halo.scale.setScalar(1 + ((c * 1.4) % 1) * 1.6);
    }
    // ---- the baker: out of the door with his tray, across to the kerb, back in at the end
    const bakerOut = on && c >= 0.9 && c < 23.6;
    baker.visible = bakerOut;
    trayPuff.visible = bakerOut && c < 7.6;
    if (bakerOut) {
      const route = FIRE.baker;
      const len = pathLength(route);
      if (c < 2.6) {
        runAlong(baker, route, ((c - 0.9) / 1.7) * len, 0.03, 0.25);
      } else if (c < 22) {
        baker.position.set(route[3][0], 0, route[3][1]);
        // he watches the chain, jumps at the splash, then fans himself with the tray
        const hop = c > 7.7 && c < 9.4 ? Math.abs(Math.sin((c - 7.7) * 9)) * 0.03 : 0;
        baker.position.y = hop;
        baker.rotation.set(0, face(baker, FIRE.chain[3][0], FIRE.chain[3][1]) + (c > 9.4 ? Math.sin(env.t * 2) * 0.4 : 0), 0);
      } else {
        const back = [route[3], route[2], route[1], route[0]];
        runAlong(baker, back, ((c - 22) / 1.6) * len, 0.02, 0.1);
        if (c > 23.3) baker.scale.setScalar(Math.max(0.001, (23.6 - c) / 0.3));
      }
      if (c < 23.3) baker.scale.setScalar(1);
      if (trayPuff.visible) {
        const u = (c * 1.3) % 1;
        trayPuff.position.set(baker.position.x + Math.sin(baker.rotation.y) * 0.04, 0.1 + u * 0.12 + baker.position.y, baker.position.z + Math.cos(baker.rotation.y) * 0.04);
        trayPuff.scale.setScalar(0.5 + u);
      }
    }
    // ---- the chain: they run down the lane to their places, pass buckets, cheer, go home
    folk.forEach((f, i) => {
      const [px, pz] = FIRE.chain[i];
      const arrive = 1.6 + (4 - i) * 0.25; // the nearest place is taken first
      const start = arrive - 1.3;
      const leave = 21.6 + i * 0.3;
      f.visible = on && c >= start && c < leave + 1.6;
      if (!f.visible) return;
      const route = [[FIRE.lane, -0.97], [FIRE.lane, pz - 0.02], [px, pz]];
      const len = pathLength(route);
      f.scale.setScalar(1);
      if (c < arrive) {
        runAlong(f, route, ((c - start) / 1.3) * len, 0.03, 0.22);
      } else if (c < leave) {
        f.position.set(px, 0, pz);
        const next = FIRE.chain[i + 1] || [FIRE.window[0], FIRE.window[2]];
        const prev = FIRE.chain[i - 1] || [px, -0.12];
        // turned toward whoever hands them the bucket, then toward whoever takes it
        const sw = Math.sin(env.t * 6 + i);
        const toward = c < 8 ? (sw > 0 ? face(f, prev[0], prev[1]) : face(f, next[0], next[1])) : face(f, FIRE.window[0], FIRE.window[2]);
        f.rotation.set(0, toward, 0);
        f.position.y = c > 7.7 && c < 9.6 ? Math.abs(Math.sin((c - 7.7) * 8 + i)) * 0.035 : 0;
      } else {
        const back = [[px, pz], [FIRE.lane, pz - 0.02], [FIRE.lane, -0.97]];
        runAlong(f, back, ((c - leave) / 1.6) * len, 0.02, 0.1);
        f.scale.setScalar(Math.max(0.001, Math.min(1, (leave + 1.6 - c) / 0.3)));
      }
    });
    // Buckets: each one is dipped at 3.4 + 0.8 k, then goes up the chain, a hop per hand.
    buckets.forEach((b, k) => {
      const t0 = 3.0 + 0.8 * k;
      const u = c - t0;
      b.visible = on && u >= 0 && u < LAND[k] - t0 - 0.35;
      if (!b.visible) return;
      const [x0, z0] = FIRE.chain[0];
      if (u < 0.6) {
        // down into the river on its rope, and up again
        const d = Math.sin((u / 0.6) * Math.PI);
        b.position.set(x0, 0.07 - d * 0.14, z0 + 0.03 + d * 0.04);
        b.rotation.set(d * 0.4, 0, 0);
      } else {
        const hop = (u - 0.6) / 0.48;
        const j = Math.min(3, Math.floor(hop));
        const f = Math.min(1, hop - j);
        const [ax, az] = FIRE.chain[j];
        const [bx, bz] = FIRE.chain[j + 1];
        b.position.set(lerp(ax, bx, f), 0.075 + Math.sin(f * Math.PI) * 0.03, lerp(az, bz, f));
        b.rotation.set(0, 0, Math.sin(f * Math.PI) * 0.3);
      }
    });
    // rings on the water where the buckets dip
    rings.forEach((r, k) => {
      const u = ((c - 3.25) % 0.8) / 0.8 + k * 0.3;
      r.visible = on && c > 3.25 && c < 5.4 && u < 1;
      if (r.visible) r.scale.setScalar(0.4 + u * 1.4);
    });
    // The throws: from the last of the chain into the window.
    throws.forEach((w, k) => {
      const u = (c - (LAND[k] - 0.35)) / 0.35;
      w.visible = on && u >= 0 && u < 1;
      if (!w.visible) return;
      const [sx, sz] = FIRE.chain[4];
      w.position.set(lerp(sx, FIRE.window[0] - 0.01, u), 0.09 + Math.sin(u * Math.PI) * 0.05 - u * 0.02, lerp(sz, FIRE.window[2], u));
      w.scale.set(0.016 + u * 0.01, 0.012, 0.03);
      w.rotation.y = face(w, FIRE.window[0], FIRE.window[2]);
    });
    const big = on ? (c - LAND[2]) / 0.6 : -1;
    const small = on ? Math.max((c - LAND[0]) / 0.45 < 1 ? (c - LAND[0]) / 0.45 : -1, (c - LAND[1]) / 0.45 < 1 ? (c - LAND[1]) / 0.45 : -1) : -1;
    if (big >= 0 && big < 1) burstPose(splash, big, FIRE.window[0] - 0.015, FIRE.window[1], FIRE.window[2], { size: 0.12, height: 0.08 });
    else burstPose(splash, small, FIRE.window[0] - 0.015, FIRE.window[1], FIRE.window[2], { size: 0.06, height: 0.04 });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the Globe

const lathe = (profile, seg) => turned(profile.map(([r, y]) => [mm(r), mm(y)]), seg);

/**
 * Shakespeare's Globe, round (twenty sides) and open to the sky: white plaster between black
 * timbers outside, three galleries of spectators inside, a ring of thatch, two stair turrets. The
 * stage thrusts into the yard from the north (-z): the painted wall behind it with its two doors,
 * the heavens on two marbled pillars, the trapdoor, the hut on the roof with the flag that says a
 * play is on today. Kept for the scene: the stage's floor at y = 0.035 from z = -0.11 to -0.02,
 * x within 0.06, the trapdoor at (0, -0.06), the yard open within r = 0.14.
 */
export function ctGlobe() {
  const g = group();
  const add = (...m) => g.add(...m);
  const PL = K.plaster;
  const TB = K.timber;
  const N = 20;
  const R = 0.2;
  const RI = 0.15;
  const H = 0.15;
  // The outer wall, its timbers and its rails; small leaded windows on the upper floors.
  add(P(lathe([[R, 0], [R, H]], N), PL));
  for (const y of [0.003, 0.05, 0.1, H - 0.004]) add(P(lathe([[R + 0.004, y - 0.004], [R + 0.004, y + 0.004]], N), TB, 0, 0, 0, FLAT));
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    const c = R * Math.cos(Math.PI / N);
    // a post at every corner, a brace in every bay
    add(box(0.008, H, 0.008, TB, Math.sin(a) * (R + 0.002), H / 2, Math.cos(a) * (R + 0.002), { r: [0, a, 0] }));
    const b = a + Math.PI / N;
    const s = group(Math.sin(b) * (c + 0.002), 0, Math.cos(b) * (c + 0.002));
    s.rotation.y = b;
    s.add(beam([-0.026, 0.054, 0], [0.026, 0.096, 0], 0.005, TB));
    if (i % 2) s.add(box(0.016, 0.022, 0.003, '#7fb6d9', 0, 0.125, 0.001, FLAT));
    if (i % 3 === 0) s.add(beam([-0.026, 0.004, 0], [0.026, 0.046, 0], 0.005, TB));
    g.add(s);
  }
  // Inside: the back of the galleries (dark), their floors, their rails and posts.
  add(P(lathe([[0.17, H], [0.17, 0]], N), '#4a3a36'));
  for (const y of [0.05, 0.1]) add(P(lathe([[0.17, y], [RI, y]], N), K.woodDark));
  for (const y of [0, 0.05, 0.1]) add(P(lathe([[RI, y + 0.02], [RI, y]], N), K.wood));
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU;
    add(box(0.007, H, 0.007, K.woodDark, Math.sin(a) * RI, H / 2, Math.cos(a) * RI, { r: [0, a, 0] }));
  }
  // The audience in the galleries: a head over the rail in every other bay, three floors up.
  const Q = rng(17);
  const crowd = fuse('ctGlobeGalleries', () => {
    const p = [];
    for (let f = 0; f < 3; f++) {
      for (let i = 0; i < N; i++) {
        const a = ((i + 0.5 + f * 0.3) / N) * TAU;
        // none where the stage house stands
        if (Math.cos(a) < -0.6 || (i + f) % 2) continue;
        const r = RI + 0.008;
        p.push(box(0.016, 0.022, 0.012, pick(Q, COATS), Math.sin(a) * r, f * 0.05 + 0.024, Math.cos(a) * r, { r: [0, a, 0] }));
        p.push(P(G.ico(0.008, 0), SKIN[i % 3], Math.sin(a) * r, f * 0.05 + 0.042, Math.cos(a) * r, FLAT));
      }
    }
    return p;
  });
  add(crowd);
  // The thatch, its ridge round the top.
  add(P(lathe([[R + 0.016, H - 0.004], [0.182, H + 0.05], [RI - 0.006, H - 0.002], [R + 0.016, H - 0.004]], N), K.thatch));
  add(P(lathe([[0.186, H + 0.044], [0.182, H + 0.054], [0.176, H + 0.044]], N), K.thatchDark, 0, 0, 0, FLAT));
  // The yard: beaten earth and straw.
  add(P(G.cyl(RI, RI, 0.004, N), '#d9c08f', 0, 0.002, 0, FLAT));
  // The stage house: the painted wall with its doors, the gallery over it, the heavens and the stage.
  const FZ = -0.11;
  add(box(0.2, H, 0.014, '#a33a32', 0, H / 2, FZ - 0.01));
  for (const x of [-0.06, 0.06]) {
    add(P(holed(0.034, 0.07, 0.004, [], [[0.017, 0.07], [0, 0.085], [-0.017, 0.07]]), '#3a2a26', x, 0.035, FZ - 0.002, FLAT));
    add(box(0.04, 0.004, 0.006, K.gold, x, 0.123, FZ, FLAT));
  }
  add(box(0.05, 0.065, 0.004, '#6b2a3a', 0, 0.0675, FZ - 0.002, FLAT));
  for (const x of [-0.1, -0.03, 0.03, 0.1]) add(box(0.008, H, 0.008, K.gold, x, H / 2, FZ - 0.001, FLAT));
  add(...railing(0.2, 0.02, K.gold, { y: 0.1, z: FZ + 0.012, pitch: 0.02 }));
  add(box(0.2, 0.006, 0.026, K.woodDark, 0, 0.1, FZ + 0.006));
  // the stage, with its trap
  add(blk(0.12, 0.035, 0.09, K.woodLight, 0, 0, FZ + 0.045));
  add(box(0.124, 0.004, 0.094, K.wood, 0, 0.033, FZ + 0.045, FLAT));
  for (let i = 0; i < 4; i++) add(box(0.003, 0.0022, 0.09, K.woodDark, -0.045 + i * 0.03, 0.0362, FZ + 0.045, FLAT));
  // the pillars and the heavens, blue with gold stars underneath
  for (const x of [-0.05, 0.05]) {
    add(P(turned([[0, 0], [0.008, 0], [0.008, 0.006], [0.006, 0.01], [0.0045, 0.08], [0.0075, 0.087], [0.0075, 0.095], [0, 0.095]], 8), '#d98c7a', x, 0.035, FZ + 0.075));
  }
  add(blk(0.15, 0.01, 0.1, K.woodDark, 0, 0.13, FZ + 0.04));
  add(box(0.13, 0.002, 0.08, '#2f4f9a', 0, 0.1295, FZ + 0.045, FLAT));
  for (const [x, z] of [[-0.04, 0.03], [0.01, 0.06], [0.045, 0.035], [-0.02, 0.07], [0.03, 0.075], [-0.05, 0.055]]) add(box(0.006, 0.0015, 0.006, gold(), x, 0.1285, FZ + z, FLAT));
  // the hut on the roof, and the flag
  add(blk(0.12, 0.06, 0.07, PL, 0, H, FZ - 0.025));
  for (const x of [-0.058, 0, 0.058]) add(box(0.006, 0.06, 0.006, TB, x, H + 0.03, FZ + 0.011));
  add(P(ridgeRoof(0.08, 0.13, 0.04), K.thatch, 0, H + 0.06, FZ - 0.025, { r: [0, RIGHT, 0] }));
  add(cyl(0.003, 0.003, 0.12, 5, K.woodDark, 0, H + 0.08, FZ - 0.025));
  const flag = live(group(0.003, H + 0.185, FZ - 0.025));
  flag.add(box(0.05, 0.03, 0.003, '#fffaf0', 0.025, 0, 0, FLAT), box(0.05, 0.006, 0.0035, K.red, 0.025, 0, 0, FLAT), box(0.006, 0.03, 0.0035, K.red, 0.02, 0, 0, FLAT));
  add(flag);
  // Two stair turrets on the south side, their doors and caps.
  for (const s of [-1, 1]) {
    const a = Math.PI + s * 2.3;
    const x = Math.sin(a) * (R + 0.02);
    const z = Math.cos(a) * (R + 0.02);
    add(cyl(0.034, 0.034, H + 0.01, 8, PL, x, 0, z));
    for (const y of [0.05, 0.1]) add(cyl(0.036, 0.036, 0.007, 8, TB, x, y, z));
    add(P(G.cone(0.044, 0.07, 8), K.thatch, x, H + 0.045, z));
    add(box(0.02, 0.04, 0.003, '#3a2a26', x + Math.sin(a) * 0.034, 0.02, z + Math.cos(a) * 0.034, { r: [0, a, 0], noCast: true }));
  }
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 2.1 + ph) * 0.3;
    crowd.position.y = Math.abs(Math.sin(env.t * 1.3 + ph)) * 0.002;
  };
  return g;
}

// ---------------------------------------------------------------- the power station that is a gallery

/**
 * The brick power station that is now a gallery, its front toward +z: a long wall of brown brick
 * with tall slits of windows, the glass light-box along the roof, the single square chimney in
 * the middle pushed very tall with its glowing glass crown, the twisted brick pyramid of the new
 * wing behind, the ramp down into the turbine hall at the west end, and the giant bronze spider
 * outside on the lawn.
 */
export function ctTateModern() {
  const g = group();
  const add = (...m) => g.add(...m);
  const BR = '#9b5a3e';
  const BD = '#7a4430';
  const BL = '#b56f4e';
  const L = 0.66;
  const D = 0.24;
  const H = 0.2;
  add(blk(L - 0.03, H, D - 0.03, BR, 0, 0, 0));
  for (const k of [0, 2]) {
    const s = sideOf(0, 0, D / 2, k);
    const holes = [];
    for (const x of [-0.27, -0.21, -0.15, 0.15, 0.21, 0.27]) for (const dx of [-0.012, 0.012]) holes.push([mm(x + dx), 0.03, 0.012, 0.15, 0]);
    s.add(...skin(L, H, holes, BR, { dark: '#3d3a4a' }));
    for (const x of [-0.3, -0.24, -0.18, -0.12, 0.12, 0.18, 0.24, 0.3]) s.add(blk(0.014, H, 0.006, BD, x, 0, 0.001));
    s.add(box(L, 0.008, 0.008, BL, 0, H - 0.01, 0.002));
    g.add(s);
  }
  for (const k of [1, 3]) {
    const s = sideOf(0, 0, L / 2, k);
    s.add(...skin(D, H, k === 3 ? [[0, 0, 0.12, 0.09, 0]] : [[-0.05, 0.03, 0.012, 0.15, 0], [0.05, 0.03, 0.012, 0.15, 0]], BR, { dark: '#2f2d38' }));
    g.add(s);
  }
  // the ramp down into the turbine hall at the west end
  add(P(frustum(0.1, 0.12, 0.1, 0.12, 0.004), '#cfc3ad', -L / 2 - 0.05, 0, 0, FLAT));
  add(P(polySlab([[-L / 2 - 0.1, -0.06], [-L / 2, -0.06], [-L / 2, 0.06], [-L / 2 - 0.1, 0.06]], 0, 0.003), '#bdb09a', 0, 0.002, 0, FLAT));
  // The light-box along the roof.
  add(blk(L - 0.12, 0.035, 0.07, glow('#d9f0f5', '#9fd8e8', 0.35), 0, H, 0));
  for (let i = 0; i < 9; i++) add(box(0.004, 0.036, 0.072, '#4f5a6a', -0.24 + i * 0.06, H + 0.018, 0, FLAT));
  add(box(L - 0.11, 0.005, 0.075, '#4f5a6a', 0, H + 0.037, 0));
  // The chimney, in the middle of the front, standing on the front wall.
  const CZ = D / 2 - 0.05;
  add(P(frustum(0.08, 0.08, 0.068, 0.068, 0.62), BR, 0, H, CZ));
  for (let i = 0; i < 6; i++) add(box(0.074 - i * 0.002, 0.006, 0.074 - i * 0.002, BD, 0, H + 0.08 + i * 0.1, CZ));
  for (const [x, z] of [[-1, 0], [1, 0], [0, 1]]) add(box(x ? 0.003 : 0.02, 0.5, z ? 0.003 : 0.02, BD, x * 0.036, H + 0.3, CZ + z * 0.036, FLAT));
  add(blk(0.072, 0.05, 0.072, glow('#e8f6f8', '#bfe8f0', 0.6), 0, H + 0.62, CZ));
  for (const x of [-0.024, 0, 0.024]) add(box(0.003, 0.05, 0.074, '#4f5a6a', x, H + 0.645, CZ, FLAT), box(0.074, 0.05, 0.003, '#4f5a6a', 0, H + 0.645, CZ + x, FLAT));
  add(blk(0.078, 0.006, 0.078, '#4f5a6a', 0, H + 0.67, CZ));
  // The new wing behind: a twisted pyramid of brick lattice.
  const wing = P(frustum(0.22, 0.16, 0.12, 0.1, 0.34, 0.02, -0.01), BL, 0.14, 0, -D / 2 - 0.05);
  add(wing);
  for (let i = 0; i < 6; i++) {
    const k = i / 6;
    add(P(frustum(mm(0.222 - k * 0.1), mm(0.162 - k * 0.06), mm(0.222 - k * 0.1), mm(0.162 - k * 0.06), 0.006), BD, mm(0.14 + k * 0.02), 0.03 + i * 0.055, mm(-D / 2 - 0.05 - k * 0.01), FLAT));
  }
  // The spider on the lawn in front, high on her eight thin legs.
  const SX = 0.2;
  const SZ = D / 2 + 0.13;
  const BRZ = '#4a3a30';
  add(P(G.sph(1, 8, 6), BRZ, SX, 0.16, SZ, { s: [0.022, 0.018, 0.03] }), ball(0.012, BRZ, SX, 0.158, SZ + 0.03, FLAT));
  add(P(G.sph(1, 6, 4), '#e6e0d6', SX, 0.145, SZ - 0.004, { s: [0.012, 0.01, 0.016], noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    const ox = Math.sin(a);
    const oz = Math.cos(a);
    add(P(bar([[SX + ox * 0.01, 0.16, SZ + oz * 0.012], [SX + ox * 0.06, 0.2, SZ + oz * 0.06], [SX + ox * 0.1, 0.1, SZ + oz * 0.1], [SX + ox * 0.11, 0.0, SZ + oz * 0.11]].map((p) => p.map(mm)), 0.003, { sides: 3, seg: 9 }), BRZ));
  }
  // Visitors on the lawn, looking up at her.
  const v = fuse('ctTateVisitors', () => [
    ...personParts('#ffcb47', { head: SKIN[0], x: SX - 0.16, z: SZ + 0.03 }),
    ...personParts('#2fb8a8', { head: SKIN[2], hat: '#d9262c', x: SX - 0.12, z: SZ + 0.08 }),
  ]);
  v.scale.setScalar(0.8);
  add(v);
  g.userData.tick = (env, ph = 0) => {
    v.rotation.y = Math.sin(env.t * 0.4 + ph) * 0.05;
  };
  return g;
}

// ---------------------------------------------------------------- the Golden Hinde

/**
 * Drake's galleon afloat in her dock, bow toward +X: a hull of black, red and gold, the high
 * stern castle with its gallery of windows, the forecastle, three masts with their sails half
 * set, the rigging, the long pennant and St George's flags; a lantern at the stern. Somebody in a
 * red headscarf and a battered hat leans on the yard of the mainmast, as a certain captain would.
 * Bobs at its mooring.
 */
export function ctGoldenHinde() {
  const g = group();
  const parts = [];
  const add = (...m) => parts.push(...m);
  const BLK = '#2a2430';
  const RED = '#c2302c';
  const GLD = '#e8b13a';
  // The hull: a black bottom widening to the gunwale, the red and gold band, the castles.
  add(P(frustum(0.22, 0.05, 0.27, 0.08, 0.045), BLK, -0.01, -0.025, 0));
  add(P(G.cone(0.04, 0.07, 4), BLK, 0.155, 0.0, 0, { r: [0, 0, -RIGHT], s: [1, 1, 1] }));
  add(blk(0.27, 0.028, 0.082, RED, -0.01, 0.02, 0));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) add(box(0.01, 0.01, 0.002, GLD, -0.13 + i * 0.03, 0.034, s * 0.042, { r: [0, 0, Math.PI / 4], noCast: true }));
  add(box(0.272, 0.004, 0.086, GLD, -0.01, 0.049, 0));
  add(box(0.25, 0.003, 0.07, K.woodLight, -0.01, 0.046, 0, FLAT));
  // stern castle with windows and a gallery, a lantern
  add(blk(0.07, 0.06, 0.082, RED, -0.115, 0.048, 0));
  add(box(0.074, 0.004, 0.086, GLD, -0.115, 0.108, 0));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add(box(0.012, 0.012, 0.002, '#3d5b8a', -0.135 + i * 0.022, 0.08, s * 0.042, FLAT));
  add(box(0.002, 0.03, 0.06, '#3d5b8a', -0.151, 0.08, 0, FLAT), box(0.006, 0.004, 0.084, GLD, -0.153, 0.066, 0));
  add(cyl(0.006, 0.006, 0.016, 6, lit(), -0.15, 0.115, 0, FLAT), P(G.cone(0.008, 0.01, 6), GLD, -0.15, 0.136, 0, FLAT));
  // forecastle
  add(blk(0.05, 0.03, 0.072, RED, 0.1, 0.048, 0), box(0.054, 0.004, 0.076, GLD, 0.1, 0.08, 0));
  // bowsprit and the figurehead
  add(beam([0.12, 0.06, 0], [0.24, 0.1, 0], 0.006, K.woodDark));
  add(ball(0.01, GLD, 0.165, 0.045, 0, FLAT));
  // Masts, yards, sails.
  const masts = [[0.07, 0.2, 0.06], [-0.01, 0.28, 0.08], [-0.095, 0.2, 0.05]];
  for (const [x, h, w] of masts) {
    add(cyl(0.004, 0.006, h, 5, K.woodDark, x, 0.05, 0));
    add(box(0.003, 0.003, w * 1.6, K.woodDark, x, 0.05 + h * 0.75, 0, FLAT));
    add(box(0.003, 0.003, w * 1.2, K.woodDark, x, 0.05 + h * 0.98, 0, FLAT));
    // a sail half set under the lower yard, bellied a little forward
    add(P(G.cyl(w * 0.9, w * 0.9, h * 0.3, 8, Math.PI * 0.5), K.white, x - w * 0.62, 0.05 + h * 0.6, 0, { r: [0, -Math.PI * 0.25, 0], noCast: true }));
    add(P(G.cyl(0.006, 0.006, 0.008, 6), K.woodDark, x, 0.05 + h * 0.82, 0, FLAT));
  }
  // flags: St George's on each top, the long pennant on the main
  for (const [x, h] of masts) {
    add(box(0.03, 0.02, 0.002, K.white, x + 0.016, 0.05 + h + 0.012, 0, FLAT));
    add(box(0.03, 0.004, 0.0025, K.red, x + 0.016, 0.05 + h + 0.012, 0, FLAT), box(0.004, 0.02, 0.0025, K.red, x + 0.016, 0.05 + h + 0.012, 0, FLAT));
  }
  // rigging: shrouds from each mast top down to the sides
  for (const [x, h] of masts) for (const s of [-1, 1]) add(P(bar([[x, 0.05 + h * 0.95, 0], [x - 0.02, 0.05, s * 0.042]], 0.0012, { sides: 3 }), '#6b5a48', 0, 0, 0, FLAT));
  add(P(bar([[0.07, 0.25, 0], [0.235, 0.1, 0]], 0.0012, { sides: 3 }), '#6b5a48', 0, 0, 0, FLAT), P(bar([[-0.01, 0.33, 0], [0.07, 0.25, 0]], 0.0012, { sides: 3 }), '#6b5a48', 0, 0, 0, FLAT));
  // the captain on the main yard, and two visitors on deck
  /** A peg person shrunk by k about its feet at (x, y, z). */
  const small = (meshes, k, x, y, z) => meshes.map((m) => {
    m.scale.multiplyScalar(k);
    m.position.set(x + m.position.x * k, y + m.position.y * k, z + m.position.z * k);
    return m;
  });
  add(...small([...personParts('#f4ead6', { head: SKIN[1], hat: '#4a3a30' }), box(0.026, 0.008, 0.026, K.red, 0, 0.138, 0, FLAT)], 0.42, -0.01, 0.05 + 0.28 * 0.75 + 0.002, 0.03));
  add(...small(personParts('#2f6fd0', { head: SKIN[0] }), 0.4, 0.03, 0.048, 0.02));
  add(...small(personParts('#ff8fb0', { head: SKIN[2], hat: '#ffcb47' }), 0.4, -0.05, 0.048, -0.018));
  const ship = fuse('ctGoldenHinde', () => parts);
  g.add(ship);
  const pennant = live(group(-0.01, 0.05 + 0.28 - 0.01, 0));
  pennant.add(P(G.cone(0.006, 0.09, 3), RED, 0.045, 0, 0, { r: [0, 0, -RIGHT], s: [1, 1, 0.2], noCast: true }));
  ship.add(pennant);
  g.userData.tick = (env, ph = 0) => {
    ship.position.y = Math.sin(env.t * 1.3 + ph) * 0.004;
    ship.rotation.x = Math.sin(env.t * 0.9 + ph) * 0.03;
    pennant.rotation.y = Math.sin(env.t * 3 + ph) * 0.25;
  };
  g.userData.tick(STILL, 0);
  return g;
}
ctGoldenHinde.level = 'water';

// ---------------------------------------------------------------- the Clink

/**
 * The Clink, the old prison of Bankside: a squat house of sooty brick with a studded door and
 * barred slits, a prisoner's hand waving through the bars, an iron cage hung out on a bracket,
 * and the stocks on the pavement with somebody sitting in them, looking sorry.
 */
export function ctClink() {
  const g = group();
  const add = (...m) => g.add(...m);
  const SB = '#9a5c48';
  const SBD = '#6a3d32';
  const W = 0.22;
  add(blk(W - 0.02, 0.12, 0.12, SB, 0, 0, 0));
  const front = sideOf(0, 0, 0.07, 0);
  front.add(...skin(W, 0.12, [[-0.04, 0, 0.036, 0.05, 1], [0.04, 0.05, 0.026, 0.018, 0], [0.085, 0.05, 0.018, 0.018, 0]], SB, { dark: '#1e1a24' }));
  front.add(pane(0.036, 0.06, K.woodDark, -0.04, 0.03, -0.0125));
  for (const [x, y] of [[-0.05, 0.02], [-0.03, 0.02], [-0.05, 0.04], [-0.03, 0.04]]) front.add(ball(0.0022, K.iron, x, y, -0.011, FLAT));
  for (const cx of [0.04, 0.085]) for (const dx of [-0.006, 0, 0.006]) front.add(box(0.0025, 0.02, 0.0025, K.iron, cx + dx, 0.06, -0.006, FLAT));
  for (const y of [0.03, 0.09]) front.add(box(W, 0.004, 0.004, SBD, 0, y, 0.001, FLAT));
  // a stone surround to the door, a lamp over it
  for (const x of [-0.062, -0.018]) front.add(blk(0.008, 0.05, 0.006, '#d9cdb4', x, 0, 0.002));
  front.add(P(G.tor(0.022, 0.004, 3, 8, Math.PI), '#d9cdb4', -0.04, 0.05, 0.002, FLAT));
  front.add(box(0.012, 0.016, 0.012, lit(), -0.04, 0.095, 0.012, FLAT), box(0.003, 0.003, 0.014, K.iron, -0.04, 0.09, 0.006, FLAT));
  g.add(front);
  add(blk(W + 0.008, 0.012, 0.13, SBD, 0, 0.12, 0));
  add(P(frustum(W, 0.12, W - 0.06, 0.02, 0.05), '#6c7890', 0, 0.132, 0));
  add(blk(0.03, 0.05, 0.03, SBD, 0.07, 0.14, -0.02));
  // the hand at the window
  const hand = live(group(0.04, 0.062, 0.071));
  hand.add(box(0.008, 0.016, 0.006, SKIN[0], 0, 0.008, 0, FLAT), box(0.006, 0.02, 0.008, '#8a7a6a', 0, -0.004, -0.004, FLAT));
  add(hand);
  // the cage on its bracket
  add(box(0.004, 0.004, 0.05, K.iron, -0.09, 0.11, 0.09, FLAT), box(0.004, 0.02, 0.004, K.iron, -0.09, 0.1, 0.066, FLAT));
  const cage = live(group(-0.09, 0.108, 0.112));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    cage.add(box(0.002, 0.045, 0.002, K.iron, Math.sin(a) * 0.014, -0.03, Math.cos(a) * 0.014, FLAT));
  }
  cage.add(P(G.cone(0.016, 0.012, 6), K.iron, 0, -0.004, 0, FLAT), P(G.cyl(0.015, 0.015, 0.003, 6), K.iron, 0, -0.053, 0, FLAT));
  add(cage);
  // the stocks on the pavement, with a sorry somebody in them
  const SX = 0.06;
  const SZ = 0.13;
  for (const x of [-0.035, 0.035]) add(box(0.008, 0.06, 0.012, K.woodDark, SX + x, 0.03, SZ));
  add(box(0.08, 0.014, 0.012, K.wood, SX, 0.026, SZ), box(0.08, 0.004, 0.013, K.woodDark, SX, 0.02, SZ, FLAT));
  add(box(0.036, 0.012, 0.024, K.wood, SX, 0.012, SZ - 0.022));
  add(box(0.026, 0.03, 0.02, '#8a7a6a', SX, 0.037, SZ - 0.024), ball(0.011, SKIN[0], SX, 0.063, SZ - 0.022, FLAT));
  for (const x of [-0.01, 0.01]) add(box(0.007, 0.007, 0.03, '#6a5a4a', SX + x, 0.022, SZ + 0.006, FLAT), ball(0.004, SKIN[0], SX + x, 0.026, SZ + 0.008, FLAT));
  g.userData.tick = (env, ph = 0) => {
    hand.rotation.z = Math.sin(env.t * 6 + ph) * 0.5;
    hand.visible = Math.sin(env.t * 0.7 + ph) > -0.3;
    cage.rotation.x = Math.sin(env.t * 1.1 + ph) * 0.12;
  };
  return g;
}

// ---------------------------------------------------------------- the scene of face L: the play

/** Where the Globe stands on face L (as ct.py places it, unturned). */
const GLOBE = [0.2, 0.32];

/**
 * For face L, at the face's centre: the play at the Globe. An actor in black declaims on the
 * stage with a skull in his hand; a groundling throws a cabbage and he ducks; the trapdoor opens
 * and a ghost rises out of it, the groundlings shrink back; then actor and ghost bow together
 * while the yard jumps and cheers; the ghost sinks again, the trap shuts. Every 22 seconds.
 * Everybody in the Globe is at half size, to fit its galleries.
 */
export function ctGlobePlay({ every = 22 } = {}) {
  const g = group();
  const inside = group(GLOBE[0], 0, GLOBE[1]);
  g.add(inside);
  const add = (...m) => inside.add(...m);
  const STAGE = 0.0373;
  const k = 0.5;
  // The trapdoor: a dark hole and its hinged lid.
  add(box(0.026, 0.0008, 0.026, '#1e1a24', 0.02, STAGE + 0.0002, -0.055, FLAT));
  const lid = live(group(0.007, STAGE + 0.0012, -0.055));
  lid.add(box(0.026, 0.0016, 0.026, K.wood, 0.013, 0, 0, FLAT));
  add(lid);
  // The actor: black doublet, a white ruff, a skull in his raised hand.
  const actor = ghost(fuse('ctHamlet', () => [
    ...personParts('#26252e', { head: SKIN[0] }),
    P(G.cyl(0.036, 0.036, 0.01, 8), K.white, 0, 0.097, 0, FLAT),
    box(0.012, 0.06, 0.012, '#26252e', 0.03, 0.1, 0.012, { r: [0.6, 0, -0.5] }),
    ball(0.014, '#f4efe2', 0.05, 0.135, 0.036, FLAT),
  ]));
  actor.scale.setScalar(k);
  actor.rotation.order = 'YXZ';
  add(actor);
  // The ghost, a pale sheet with dark eyes, out of the trap.
  const SHEET = mat('#eef4ff', { transparent: true, opacity: 0.78 });
  const spook = ghost(live(group(0.02, STAGE, -0.055)));
  spook.add(P(G.cone(0.034, 0.12, 8), SHEET, 0, 0.06, 0, FLAT), P(G.sph(0.028, 8, 6), SHEET, 0, 0.12, 0, FLAT));
  for (const x of [-0.01, 0.01]) spook.add(box(0.007, 0.01, 0.004, '#2f2d40', x, 0.124, 0.025, FLAT));
  spook.scale.set(k, 0.001, k);
  spook.visible = false;
  add(spook);
  // The groundlings, in three sets that move out of step.
  const spots = [[-0.09, -0.035], [0.09, -0.04], [-0.07, 0.02], [-0.025, 0.035], [0.03, 0.03], [0.075, 0.02], [-0.05, 0.075], [0.0, 0.085], [0.055, 0.075], [-0.1, 0.05], [0.1, 0.055], [0.02, 0.115]];
  const sets = [0, 1, 2].map((s) => {
    const set = ghost(fuse(`ctGroundlings|${s}`, () => spots.filter((_, i) => i % 3 === s).flatMap(([x, z], i) => {
      const coat = COATS[(i * 3 + s * 4) % COATS.length];
      return personParts(coat, { head: SKIN[(i + s) % 3], hat: (i + s) % 2 ? '#7a4a2a' : null, x: x / k, z: z / k });
    })));
    set.scale.setScalar(k);
    add(set);
    return set;
  });
  // The cabbage.
  const cabbage = ghost(fuse('ctCabbage', () => [P(G.ico(0.012, 1), '#7ccf5a'), P(G.ico(0.009, 0), '#a8e07a', 0.003, 0.003, 0.002, FLAT)]));
  cabbage.visible = false;
  add(cabbage);
  span(g, [[GLOBE[0] - 0.25, 0, GLOBE[1] - 0.25], [GLOBE[0] + 0.25, 0.3, GLOBE[1] + 0.25]]);
  const FROM = [0.075, 0.07, 0.02];
  const TO = [-0.005, STAGE + 0.012, -0.045];
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, 0.3, every);
    const on = c >= 0;
    // the actor: declaiming (his arm and the skull rising and falling), the duck, the bow
    const duck = on ? hump(c, 2.85, 3.5) : 0;
    const bow = on ? hump(c, 7.4, 9.4) : 0;
    const fright = on ? hump(c, 4.0, 6.0) : 0;
    actor.position.set(-0.02 - duck * 0.012 - fright * 0.01, STAGE, -0.075);
    actor.rotation.set(-duck * 0.5 - fright * 0.25 + bow * 0.7, Math.sin(env.t * 0.9) * 0.3 + fright * 0.7, Math.sin(env.t * 2.4) * 0.06);
    // the cabbage: thrown at 2.4, lands at 3.2, lies on the stage until the trap opens
    const u = on ? (c - 2.4) / 0.8 : -1;
    cabbage.visible = u >= 0 && c < 9.8;
    if (cabbage.visible) {
      const f = clamp01(u);
      cabbage.position.set(lerp(FROM[0], TO[0], f), lerp(FROM[1], TO[1], f) + Math.sin(f * Math.PI) * 0.09, lerp(FROM[2], TO[2], f));
      cabbage.rotation.set(f * 6, f * 3, 0);
      if (c > 9.3) cabbage.scale.setScalar(Math.max(0.001, (9.8 - c) / 0.5));
      else cabbage.scale.setScalar(1);
    }
    // the trap: open from 3.8 to 10.8
    const open = on ? smooth((c - 3.8) / 0.25) * (1 - smooth((c - 10.6) / 0.3)) : 0;
    lid.rotation.z = open * 1.9;
    // the ghost: rises 4.0..5.0, sways, bows with the actor, sinks 9.8..10.6
    const up = on ? smooth((c - 4.0) / 1.0) * (1 - smooth((c - 9.8) / 0.8)) : 0;
    spook.visible = up > 0.01;
    if (spook.visible) {
      spook.scale.set(k, k * up, k);
      spook.position.y = STAGE + up * 0.004 + Math.sin(env.t * 3) * 0.002 * up;
      spook.rotation.set(bow * 0.6, Math.sin(env.t * 1.7) * 0.4, Math.sin(env.t * 2.3) * 0.08);
    }
    // the groundlings: a ripple of attention, a shrink at the ghost, jumping at the bow
    sets.forEach((set, i) => {
      const cheer = bow * Math.abs(Math.sin(env.t * 9 + i * 2.1)) * 0.03;
      set.position.set(0, cheer + Math.abs(Math.sin(env.t * 1.5 + i)) * 0.002, fright * 0.012);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- Tower Bridge

/**
 * The timing of face R's scene, shared by the bridge (its bascules) and the scene (the bus, the
 * barge, the raven): seconds into a round of `every` that starts `start` after the face is done.
 */
const TOWER = { start: 0.3, every: 26, bridge: [0.4, 0], pivot: 0.12, rot: 55 };
/** How far the bascules stand open (radians) at c seconds into the round. */
function basculeAngle(c) {
  if (c < 0) return 0;
  return 1.25 * smooth((c - 2.0) / 2.6) * (1 - smooth((c - 7.8) / 1.6));
}

/** A small figure: parts made at full size, the group scaled by k. */
function small(parts, x, y, z, k, turn = 0) {
  const s = group(x, y, z, ...parts);
  s.scale.setScalar(k);
  s.rotation.y = turn;
  return s;
}

/** Road on a bridge deck along X, `len` long about x: the slab, the road, the walks, the rails. */
function deckParts(len, x) {
  return [
    box(len, 0.012, 0.16, '#d3c8ae', x, -0.006, 0),
    box(len, 0.002, 0.1, '#a9a3b8', x, 0.001, 0, FLAT),
    ...[-1, 1].flatMap((s) => [
      box(len, 0.004, 0.03, '#f6ecd9', x, 0.002, s * 0.065, FLAT),
      box(len, 0.02, 0.004, K.blueChain, x, 0.012, s * 0.079, FLAT),
      box(len, 0.004, 0.007, K.blueDark, x, 0.023, s * 0.079, FLAT),
    ]),
  ];
}

/** One side of a lattice girder along X, `len` long and `h` deep, centred on (0, y, z). */
function girder(len, h, y, z) {
  const p = [box(len, 0.006, 0.006, K.blueChain, 0, y + h / 2 - 0.003, z, FLAT), box(len, 0.006, 0.006, K.blueChain, 0, y - h / 2 + 0.003, z, FLAT)];
  const n = Math.max(2, Math.round(len / h));
  for (let i = 0; i < n; i++) {
    const x0 = -len / 2 + (i * len) / n;
    const x1 = x0 + len / n;
    p.push(beam([x0, y - h / 2, z], [x1, y + h / 2, z], 0.004, K.white, FLAT), beam([x0, y + h / 2, z], [x1, y - h / 2, z], 0.004, K.blueChain, FLAT));
  }
  return p;
}

/**
 * Tower Bridge along its X: two Gothic towers on piers in the river, each with four turrets and
 * a tall slate roof and an arch at its foot for the road; the two high walkways of blue and white
 * lattice between them; the bascules, which lift for the ships in face R's scene; the blue
 * suspension chains swinging down from the towers to the shore towers at either end.
 */
/**
 * `skew` (degrees) turns the piers about their centres so that they run with the river when the
 * bridge is laid across it at a slant: on the map it stands at rot 55, so skew 35.
 */
export function ctTowerBridge({ bascules = true, skew = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const ST = '#ece4d0';
  const SH = '#d3c8ae';
  const SL = '#5f6f96';
  const TX = 0.17;
  for (const s of [-1, 1]) {
    const x = s * TX;
    // the pier, pointed up and down stream
    const pw = skew ? 0.2 : 0.12;
    const pl = skew ? 0.3 : 0.26;
    const pier = group(x, 0, 0, blk(pw, 0.09, pl, '#d9d1bf', 0, -0.088, 0), box(pw + 0.01, 0.008, pl + 0.01, SH, 0, -0.008, 0));
    for (const e of [-1, 1]) pier.add(P(G.cyl(pw / 2, pw / 2, 0.09, 3), '#d9d1bf', 0, -0.043, e * pl / 2, { r: [0, e > 0 ? 0 : Math.PI, 0], s: [1, 1, 0.9] }));
    pier.rotation.y = (skew * Math.PI) / 180;
    add(pier);
    // the arch over the road, the deck through it
    add(P(archWall(0.24, 0, 0.22, 0.1, [[0, 0.085, 0.09]]), ST, x, 0, 0, { r: [0, RIGHT, 0] }));
    add(...deckParts(0.1, s * 0.17));
    add(box(0.108, 0.008, 0.25, SH, x, 0.2, 0), box(0.104, 0.012, 0.016, K.blueDark, x, 0.188, 0.118, FLAT), box(0.104, 0.012, 0.016, K.blueDark, x, 0.188, -0.118, FLAT));
    // lamp standards on the walks either side of the arch, blue with gilt lanterns
    for (const e of [-1, 1]) {
      const lx = x + s * 0.068;
      add(cyl(0.003, 0.005, 0.045, 6, K.blueDark, lx, 0.004, e * 0.07, FLAT), P(G.cyl(0.007, 0.005, 0.012, 6), lit(), lx, 0.055, e * 0.07, FLAT), P(G.cone(0.008, 0.008, 6), gold(), lx, 0.065, e * 0.07, FLAT));
    }
    // the body of the tower with its pointed windows
    add(blk(0.06, 0.28, 0.16, ST, x, 0.22, 0));
    for (let k = 0; k < 4; k++) {
      const side = k % 2 === 1;
      const wide = side ? 0.2 : 0.1;
      const f = sideOf(x, 0, side ? 0.05 : 0.1, k, 0.22);
      const holes = side
        ? [[-0.05, 0.03, 0.022, 0.05, 3], [0.05, 0.03, 0.022, 0.05, 3], [0, 0.03, 0.03, 0.06, 3], [-0.05, 0.14, 0.022, 0.06, 3], [0.05, 0.14, 0.022, 0.06, 3], [0, 0.13, 0.032, 0.08, 3]]
        : [[0, 0.03, 0.022, 0.05, 3], [0, 0.13, 0.028, 0.08, 3]];
      f.add(...skin(wide, 0.28, holes, ST, { dark: '#3d4a6a' }));
      f.add(box(wide + 0.004, 0.008, 0.01, SH, 0, 0.105, -0.004), box(wide + 0.006, 0.01, 0.014, SH, 0, 0.275, -0.004));
      g.add(f);
    }
    // the turrets at the corners, their slate caps and gilt finials
    for (const [cx, cz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const tx = x + cx * 0.05;
      const tz = cz * 0.105;
      add(cyl(0.022, 0.024, 0.56, 8, ST, tx, 0, tz));
      add(cyl(0.026, 0.026, 0.008, 8, SH, tx, 0.21, tz), cyl(0.027, 0.027, 0.01, 8, SH, tx, 0.5, tz));
      add(P(G.cone(0.027, 0.11, 8), SL, tx, 0.615, tz), ball(0.006, gold(), tx, 0.675, tz, FLAT));
    }
    // the roof: a tall slate pyramid, gilt cresting, the spire
    add(P(frustum(0.1, 0.2, 0.04, 0.12, 0.1), SL, x, 0.5, 0));
    add(box(0.004, 0.006, 0.12, gold(), x, 0.603, 0, FLAT));
    add(P(G.cone(0.03, 0.12, 6), SL, x, 0.66, 0), ball(0.007, gold(), x, 0.725, 0, FLAT), box(0.003, 0.03, 0.003, gold(), x, 0.745, 0, FLAT));
  }
  // The high walkways, blue and white, floored and roofed.
  for (const e of [-1, 1]) {
    add(...girder(0.24, 0.05, 0.43, e * 0.058), ...girder(0.24, 0.05, 0.43, e * 0.092));
    add(box(0.24, 0.006, 0.04, K.blueDark, 0, 0.408, e * 0.075), box(0.244, 0.006, 0.046, K.white, 0, 0.458, e * 0.075));
  }
  // a visitor waving from the walkway
  add(small([...personParts('#ff8fb0', { head: SKIN[1] }), box(0.012, 0.06, 0.012, '#ff8fb0', 0.03, 0.12, 0, { r: [0, 0, -0.5] })], -0.05, 0.411, 0.075, 0.26, RIGHT));
  // The side spans, the shore towers and the chains.
  for (const s of [-1, 1]) {
    add(...deckParts(0.25, s * 0.345));
    const sx = s * 0.47;
    add(P(archWall(0.22, 0, 0.15, 0.06, [[0, 0.085, 0.04]]), ST, sx, 0, 0, { r: [0, RIGHT, 0] }));
    add(box(0.07, 0.008, 0.23, SH, sx, 0.154, 0));
    for (const e of [-1, 1]) add(cyl(0.017, 0.017, 0.19, 8, ST, sx, 0, e * 0.11), P(G.cone(0.02, 0.06, 8), SL, sx, 0.22, e * 0.11), ball(0.004, gold(), sx, 0.252, e * 0.11, FLAT));
    add(...deckParts(0.14, s * 0.54));
    for (const e of [-1, 1]) {
      const pts = [[0.22, 0.43], [0.26, 0.28], [0.3, 0.17], [0.34, 0.11], [0.38, 0.1], [0.42, 0.12], [0.46, 0.15]].map(([px, py]) => [mm(s * px), py, e * 0.085]);
      add(P(bar(pts, 0.007, { sides: 4, seg: 18 }), K.blueChain));
      for (const [hx, hy] of [[0.26, 0.28], [0.3, 0.17], [0.34, 0.11], [0.38, 0.1]]) add(box(0.003, hy - 0.024, 0.003, K.blueDark, s * hx, hy / 2 + 0.012, e * 0.083, FLAT));
    }
  }
  // The bascules, each hinged at its tower's inner face. On the map they belong to face R's scene
  // (ctTowerScene), which lifts them on its own clock; `bascules` keeps them here for the viewer.
  if (bascules) {
    for (const s of [-1, 1]) add(...basculeLeaf(s).children.map((m) => (m.position.x += s * TOWER.pivot, m)));
  }
  return g;
}

/** One bascule leaf as a group hinged at its origin, reaching 0.118 toward -s along X. */
function basculeLeaf(s) {
  return group(0, 0, 0, ...deckParts(0.118, -s * 0.061), box(0.004, 0.014, 0.16, K.gold, -s * 0.118, -0.006, 0, FLAT));
}

// ---------------------------------------------------------------- the Tower of London

/** A raven standing, beak toward +x: black with a blue sheen. */
function ravenParts(k = 1) {
  return [
    P(G.sph(1, 6, 4), K.raven, 0, 0.018 * k, 0, { s: [0.018 * k, 0.013 * k, 0.011 * k], r: [0, 0, 0.35] }),
    ball(0.009 * k, K.ravenSheen, 0.016 * k, 0.03 * k, 0, FLAT),
    P(G.cone(0.004 * k, 0.014 * k, 4), K.black, 0.03 * k, 0.029 * k, 0, { r: [0, 0, -RIGHT], noCast: true }),
    box(0.016 * k, 0.003 * k, 0.008 * k, K.raven, -0.02 * k, 0.012 * k, 0, { r: [0, 0, 0.4], noCast: true }),
    box(0.002 * k, 0.01 * k, 0.002 * k, '#3a3a40', 0.002 * k, 0.005 * k, 0.004 * k, FLAT),
    box(0.002 * k, 0.01 * k, 0.002 * k, '#3a3a40', 0.002 * k, 0.005 * k, -0.004 * k, FLAT),
  ];
}

/** A Yeoman Warder at full peg size: red coat with gold bands and a white ruff. No hat. */
function warderParts() {
  return [
    ...personParts(K.beef, { head: SKIN[0] }),
    P(G.cyl(0.031, 0.031, 0.008, 7), K.beefTrim, 0, 0.03, 0, FLAT),
    P(G.cyl(0.026, 0.026, 0.006, 7), K.beefTrim, 0, 0.07, 0, FLAT),
    P(G.cyl(0.018, 0.024, 0.008, 8), '#f4ead6', 0, 0.097, 0, FLAT),
  ];
}
/** The Warder's flat black hat with its red band, its brim at y = 0. */
function warderHatParts() {
  return [P(G.cyl(0.04, 0.04, 0.006, 8), K.black, 0, 0, 0, FLAT), P(G.cyl(0.027, 0.031, 0.02, 8), K.black, 0, 0.01, 0, FLAT), P(G.cyl(0.0315, 0.0315, 0.005, 8), K.red, 0, 0.005, 0, FLAT)];
}
/** How high the hat's brim sits on a Warder's head, at full peg size. */
const HAT_Y = 0.146;

/** A wall from (x0, z0) to (x1, z1), `h` to the walk and crenellated above it. */
function crenelWall(x0, z0, x1, z1, h, t, color, y = 0) {
  const len = mm(Math.hypot(x1 - x0, z1 - z0));
  const n = Math.max(2, Math.round(len / 0.024));
  const pitch = len / n;
  const top = h + 0.012;
  const crown = [];
  for (let i = 0; i < n; i++) {
    const a = len / 2 - i * pitch - pitch * 0.5;
    crown.push([mm(a), top], [mm(a), h], [mm(a - pitch * 0.45), h], [mm(a - pitch * 0.45), top]);
  }
  const w = group((x0 + x1) / 2, y, (z0 + z1) / 2, P(holed(len, top, t, [], crown), color, 0, 0, -t / 2));
  w.rotation.y = Math.atan2(x1 - x0, z1 - z0) - RIGHT;
  return w;
}

/**
 * The Tower of London, its river front toward +z: the White Tower in the middle (pale stone, a
 * turret at each corner under a lead onion and a gilt vane, one of them round), the inner wall
 * with its towers, the outer curtain wall with round bastions, the dry moat of grass, Traitors'
 * Gate at the water with its portcullis, ravens on the green, Yeoman Warders, and the guard at
 * his box with a raven on its roof. About 0.86 x 0.6.
 */
export function ctTower() {
  const g = group();
  const add = (...m) => g.add(...m);
  const ST = '#ebe1c8';
  const SH = '#cfc1a0';
  const LEAD = '#6f7f9e';
  const OW = 0.8;
  const OD = 0.54;
  const Y = 0.008;
  // The moat: grass inside a stone lip.
  add(blk(OW + 0.06, 0.006, OD + 0.06, SH, 0, 0, 0), blk(OW + 0.04, Y, OD + 0.04, '#86cf6e', 0, 0, 0));
  /** A round tower. */
  const drum = (x, z, r, h) => {
    add(cyl(r, r * 1.06, h, 10, ST, x, Y, z), cyl(r + 0.003, r + 0.003, 0.006, 10, SH, x, Y + h * 0.55, z));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      add(blk(0.01, 0.012, 0.008, ST, x + Math.sin(a) * (r - 0.003), Y + h, z + Math.cos(a) * (r - 0.003), { r: [0, a, 0], noCast: true }));
    }
    add(pane(0.008, 0.018, '#3d3a4a', x, Y + h * 0.75, z + r * 1.03 + 0.001));
  };
  // Outer wall and its bastions; a gap in the river front for Traitors' Gate.
  const ox = OW / 2 - 0.02;
  const oz = OD / 2 - 0.02;
  add(crenelWall(-ox, -oz, ox, -oz, 0.07, 0.03, ST, Y), crenelWall(ox, -oz, ox, oz, 0.07, 0.03, ST, Y), crenelWall(-ox, oz, -ox, -oz, 0.07, 0.03, ST, Y));
  add(crenelWall(-ox, oz, -0.07, oz, 0.07, 0.03, ST, Y), crenelWall(0.07, oz, ox, oz, 0.07, 0.03, ST, Y));
  for (const [x, z] of [[-ox, -oz], [ox, -oz], [ox, oz], [-ox, oz]]) drum(x, z, 0.045, 0.1);
  drum(0, -oz, 0.035, 0.09);
  drum(-ox, 0, 0.035, 0.09);
  drum(ox, 0, 0.035, 0.09);
  // Traitors' Gate: a dark arch on the water stairs, the portcullis down.
  add(P(archWall(0.14, 0, 0.1, 0.05, [[0, 0.045, 0.035]]), ST, 0, Y, oz));
  add(blk(0.15, 0.008, 0.056, SH, 0, Y + 0.1, oz));
  add(pane(0.09, 0.08, '#1e1a24', 0, Y + 0.04, oz - 0.02));
  for (let i = 0; i < 7; i++) add(box(0.003, 0.075, 0.003, K.iron, -0.039 + i * 0.013, Y + 0.0375, oz + 0.027, FLAT));
  for (let i = 0; i < 4; i++) add(box(0.09, 0.003, 0.003, K.iron, 0, Y + 0.012 + i * 0.018, oz + 0.028, FLAT));
  add(box(0.1, 0.003, 0.02, '#5aa9cf', 0, Y + 0.002, oz + 0.008, FLAT));
  // The inner wall, its square towers and gatehouse.
  const ix = 0.26;
  const iz = 0.17;
  add(crenelWall(-ix, -iz, ix, -iz, 0.09, 0.026, ST, Y), crenelWall(ix, -iz, ix, iz, 0.09, 0.026, ST, Y), crenelWall(-ix, iz, -ix, -iz, 0.09, 0.026, ST, Y));
  add(crenelWall(-ix, iz, -0.06, iz, 0.09, 0.026, ST, Y), crenelWall(0.06, iz, ix, iz, 0.09, 0.026, ST, Y));
  for (const [x, z] of [[-ix, -iz], [ix, -iz], [ix, iz], [-ix, iz]]) {
    add(blk(0.05, 0.12, 0.05, ST, x, Y, z), blk(0.056, 0.006, 0.056, SH, x, Y + 0.12, z));
    add(P(G.cone(0.04, 0.04, 4), LEAD, x, Y + 0.146, z, { r: [0, Math.PI / 4, 0] }));
    add(pane(0.01, 0.02, '#3d3a4a', x, Y + 0.08, z + 0.026));
  }
  add(blk(0.12, 0.12, 0.05, ST, 0, Y, iz), blk(0.126, 0.006, 0.056, SH, 0, Y + 0.12, iz));
  add(P(archWall(0.05, 0, 0.06, 0.004, [[0, 0.018, 0.03]]), SH, 0, Y, iz + 0.027));
  add(pane(0.036, 0.046, '#3d2a26', 0, Y + 0.025, iz + 0.026));
  // The green, a path to the keep.
  add(blk(ix * 2 - 0.02, 0.004, iz * 2 - 0.02, '#8fd27a', 0, Y, 0));
  add(box(0.04, 0.002, iz - 0.05, '#e6d6b4', 0, Y + 0.005, iz / 2 + 0.025, FLAT));
  // The White Tower.
  const WX = -0.03;
  const WZ = -0.02;
  const WW = 0.2;
  const WD = 0.17;
  const WH = 0.26;
  const B = Y + 0.004;
  add(blk(WW - 0.04, WH, WD - 0.04, ST, WX, B, WZ));
  for (let k = 0; k < 4; k++) {
    const side = k % 2 === 1;
    const wide = side ? WD : WW;
    const f = sideOf(WX, WZ, side ? WW / 2 : WD / 2, k, B);
    const holes = bays(3, wide / 3, (x) => [[x, 0.05, 0.014, 0.028, 1], [x, 0.125, 0.016, 0.04, 1], [x, 0.205, 0.014, 0.03, 1]]);
    const crown = [];
    const n = Math.round(wide / 0.022);
    for (let i = 0; i < n; i++) {
      const a = wide / 2 - (i + 0.25) * (wide / n);
      crown.push([mm(a), WH], [mm(a), WH + 0.016], [mm(a - wide / n / 2), WH + 0.016], [mm(a - wide / n / 2), WH]);
    }
    crown.push([mm(-wide / 2), WH]);
    f.add(...skin(wide, WH, holes, ST, { dark: '#3d3a4a', crown }));
    for (const x of [-wide / 6, wide / 6]) f.add(blk(0.012, WH, 0.008, SH, mm(x), 0, 0.002));
    if (k === 0) f.add(blk(0.028, 0.05, 0.004, K.door, wide / 4, 0.045, 0.001, FLAT));
    g.add(f);
  }
  add(blk(WW - 0.02, 0.006, WD - 0.02, SH, WX, B + WH - 0.006, WZ));
  add(P(frustum(WW - 0.04, WD - 0.04, WW - 0.08, WD - 0.08, 0.02), LEAD, WX, B + WH, WZ));
  // its four turrets: three square, the north-east one round, each under a lead onion and a vane
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const tx = WX + cx * (WW / 2);
    const tz = WZ + cz * (WD / 2);
    const round = cx > 0 && cz < 0;
    if (round) add(cyl(0.03, 0.03, WH + 0.06, 10, ST, tx, B, tz));
    else add(blk(0.05, WH + 0.06, 0.05, ST, tx, B, tz));
    const top = B + WH + 0.06;
    add(round ? cyl(0.034, 0.034, 0.008, 10, SH, tx, top, tz) : blk(0.056, 0.008, 0.056, SH, tx, top, tz));
    add(P(turned([[0.026, 0], [0.032, 0.018], [0.026, 0.036], [0.012, 0.05], [0.004, 0.064], [0, 0.07]], 8), LEAD, tx, top + 0.008, tz));
    add(cyl(0.0015, 0.0015, 0.04, 4, gold(), tx, top + 0.075, tz, FLAT));
    add(P(G.cone(0.008, 0.018, 3), gold(), tx + 0.008, top + 0.104, tz, { r: [0, 0, -RIGHT], s: [1, 1, 0.3], noCast: true }));
    add(ball(0.004, gold(), tx, top + 0.116, tz, FLAT));
  }
  // a timber stair up to its door on the south side
  add(P(frustum(0.03, 0.07, 0.03, 0.01, 0.06, 0, -0.03), K.woodDark, WX + WW / 4, B, WZ + WD / 2 + 0.035));
  // Flag on the roof.
  const FX = WX - 0.04;
  const FZ = WZ + 0.04;
  add(cyl(0.002, 0.002, 0.09, 4, K.iron, FX, B + WH + 0.02, FZ));
  const flag = live(group(FX, B + WH + 0.1, FZ));
  flag.add(box(0.05, 0.03, 0.002, '#2f4f9a', 0.025, 0, 0, FLAT), box(0.05, 0.006, 0.0025, K.red, 0.025, 0, 0, FLAT), box(0.006, 0.03, 0.0025, K.red, 0.02, 0, 0, FLAT));
  add(flag);
  // The ravens on the green, two Warders talking, the guard at his box with a raven on its roof.
  for (const [x, z, turn] of [[-0.19, 0.1, 0.4], [0.13, 0.11, 2.2], [0.18, -0.08, 4], [-0.2, -0.1, 5.3]]) add(small(ravenParts(), x, Y + 0.004, z, 0.8, turn));
  for (const [x, z, turn] of [[-0.13, 0.09, 1.2], [-0.1, 0.1, -1.9]]) add(small([...warderParts(), ...warderHatParts().map((m) => (m.position.y += HAT_Y, m))], x, Y + 0.004, z, 0.45, turn));
  add(small([...personParts(K.red, { head: SKIN[0] }), cyl(0.03, 0.034, 0.06, 8, K.black, 0, 0.13, 0, FLAT)], 0.12, Y, iz + 0.05, 0.45));
  add(blk(0.036, 0.09, 0.036, K.black, 0.17, Y, iz + 0.05), P(ridgeRoof(0.042, 0.042, 0.02, 0.012), K.black, 0.17, Y + 0.09, iz + 0.05));
  add(pane(0.03, 0.075, '#efe6d6', 0.17, Y + 0.042, iz + 0.069));
  for (let i = 0; i < 4; i++) add(pane(0.03, 0.006, K.red, 0.17, Y + 0.012 + i * 0.02, iz + 0.07));
  add(small(ravenParts(), 0.17, Y + 0.104, iz + 0.05, 0.8, 1.2));
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 1.9 + ph) * 0.3;
  };
  return g;
}

// ---------------------------------------------------------------- HMS Belfast and City Hall

/**
 * The cruiser moored above Tower Bridge, bow toward +X: a long grey hull with a pointed bow,
 * dazzle paint in blues and greys, four turrets of three guns, the bridge, two raked funnels,
 * tripod masts, and dressed overall with signal flags from bow to stern. Afloat.
 */
export function ctBelfast() {
  const g = group();
  const add = (...m) => g.add(...m);
  const G1 = '#9aa6b8';
  const G2 = '#6f7f99';
  const G3 = '#c9d2de';
  const L = 0.48;
  add(P(frustum(L - 0.06, 0.036, L, 0.062, 0.02), G2, -0.02, -0.02, 0));
  add(blk(L, 0.022, 0.062, G1, -0.02, 0, 0));
  add(P(G.cone(0.031, 0.08, 4), G1, 0.26, 0.011, 0, { r: [RIGHT / 2, 0, -RIGHT], s: [1, 1, 0.72] }));
  add(P(G.cone(0.031, 0.06, 4), G2, 0.25, -0.006, 0, { r: [RIGHT / 2, 0, -RIGHT], s: [1, 1, 0.5] }));
  // dazzle: slanted panels of darker and lighter grey down the sides
  for (const e of [-1, 1]) {
    for (const [x, w, c, r] of [[-0.18, 0.05, G2, 0.25], [-0.08, 0.06, G3, -0.25], [0.04, 0.05, '#5a6a88', 0.25], [0.15, 0.04, G3, -0.25]]) {
      add(box(w, 0.012, 0.002, c, x, 0.01, e * 0.0315, { r: [0, 0, r], noCast: true }));
    }
  }
  add(box(L, 0.003, 0.058, '#b9a98a', -0.02, 0.0235, 0, FLAT));
  // rails along the deck edges, white lifeboats on their davits either side of the funnels
  for (const e of [-1, 1]) {
    add(box(L - 0.04, 0.0015, 0.0015, '#e9eef4', -0.03, 0.033, e * 0.029, FLAT));
    for (const x of [-0.06, -0.12]) add(P(G.sph(1, 6, 3), K.white, x, 0.06, e * 0.027, { s: [0.016, 0.006, 0.007], noCast: true }), box(0.002, 0.012, 0.002, G2, x, 0.052, e * 0.024, FLAT));
  }
  // turrets: two forward, two aft, the second of each pair raised to fire over the first
  for (const [x, dir, y] of [[0.16, 1, 0.025], [0.095, 1, 0.05], [-0.15, -1, 0.05], [-0.21, -1, 0.025]]) {
    if (y > 0.03) add(cyl(0.018, 0.018, y - 0.025, 8, G1, x, 0.025, 0));
    add(blk(0.04, 0.018, 0.036, G1, x, y, 0), P(G.cone(0.02, 0.008, 6), G1, x, y + 0.022, 0, FLAT));
    for (const z of [-0.01, 0, 0.01]) add(cyl(0.0022, 0.0022, 0.05, 4, G2, x + dir * 0.04, y + 0.009, z, { r: [0, 0, -dir * RIGHT], noCast: true }));
  }
  // bridge and superstructure
  add(blk(0.11, 0.045, 0.046, G1, 0.015, 0.025, 0), blk(0.05, 0.03, 0.04, G3, 0.035, 0.07, 0));
  add(box(0.012, 0.008, 0.042, '#3d4a66', 0.058, 0.09, 0, FLAT));
  add(blk(0.09, 0.03, 0.044, G1, -0.085, 0.025, 0));
  for (const x of [-0.02, -0.08]) add(P(frustum(0.03, 0.026, 0.028, 0.024, 0.07, -0.015, 0), G3, x, 0.05, 0), box(0.026, 0.006, 0.022, '#3a3a48', x - 0.015, 0.123, 0, FLAT));
  // tripod masts and yards
  const masts = [[0.035, 0.1, 0.2], [-0.12, 0.055, 0.17]];
  for (const [x, y, h] of masts) {
    add(cyl(0.003, 0.004, h, 4, G2, x, y, 0));
    for (const e of [-1, 1]) add(beam([x, y + h * 0.6, 0], [x - 0.03, y, e * 0.018], 0.003, G2));
    add(box(0.003, 0.003, 0.06, G2, x, y + h * 0.8, 0, FLAT));
  }
  // dressed overall: a line of signal flags over the mastheads, an ensign at the stern
  const flags = ['#d9262c', '#ffcb47', '#2f6fd0', '#fffaf0', '#2fb85a', '#ff8fb0', '#2f6fd0'];
  const line = [[0.29, 0.03], [0.035, 0.3], [-0.12, 0.225], [-0.255, 0.04]];
  for (let i = 0; i < 3; i++) add(beam([line[i][0], line[i][1], 0], [line[i + 1][0], line[i + 1][1], 0], 0.0012, '#3a3a40', FLAT));
  for (let i = 0; i < 16; i++) {
    const seg = i < 8 ? 0 : i < 11 ? 1 : 2;
    const f = seg === 0 ? (i + 0.5) / 8 : seg === 1 ? (i - 8 + 0.5) / 3 : (i - 11 + 0.5) / 5;
    const [ax, ay] = line[seg];
    const [bx, by] = line[seg + 1];
    add(box(0.008, 0.011, 0.0015, flags[i % flags.length], ax + (bx - ax) * f, ay + (by - ay) * f - 0.007, 0, FLAT));
  }
  add(cyl(0.0015, 0.0015, 0.05, 4, G2, -0.255, 0.022, 0, FLAT), box(0.03, 0.018, 0.002, K.white, -0.27, 0.06, 0, FLAT), box(0.03, 0.004, 0.0025, K.red, -0.27, 0.06, 0, FLAT));
  // a sailor at the bow, waving at the bridge
  add(small([...personParts('#f4f6fa', { head: SKIN[2], hat: '#fffaf0' }), box(0.012, 0.06, 0.012, '#f4f6fa', 0.03, 0.12, 0, { r: [0, 0, -0.5] })], 0.215, 0.025, 0.012, 0.3, -RIGHT));
  return g;
}
ctBelfast.level = 'water';

/**
 * City Hall on the south bank: a glass egg leaning back away from its front, its floors stepping
 * out one over another with dark bands between the glass; the sunken amphitheatre before it.
 */
export function ctCityHall() {
  const g = group();
  const add = (...m) => g.add(...m);
  const GLASS = glow('#bfe6f2', '#7fd4e8', 0.2);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const r = mm(0.1 * Math.sin(Math.PI * (0.18 + u * 0.72)) + 0.012);
    const y = i * 0.024;
    add(cyl(r, r * 0.97, 0.02, 14, GLASS, 0, y, -u * 0.05, { s: [1, 1, 0.85] }));
    add(cyl(r + 0.002, r + 0.002, 0.004, 14, '#4f5a6a', 0, y + 0.02, -u * 0.05, { s: [1, 1, 0.85], noCast: true }));
  }
  add(P(G.sph(0.045, 10, 4), GLASS, 0, n * 0.024, -0.05, { s: [1, 0.35, 0.85] }));
  // the sunken amphitheatre in front, people sitting on its steps
  for (let i = 0; i < 3; i++) add(cyl(0.1 - i * 0.022, 0.1 - i * 0.022, 0.004, 16, i % 2 ? '#d6cfc2' : '#e4ddd0', 0, 0.001 + i * 0.002, 0.17, FLAT));
  add(small(personParts('#ffcb47', { head: SKIN[1] }), -0.05, 0.007, 0.18, 0.45, 2.5), small(personParts('#2fb8a8', { head: SKIN[0] }), 0.04, 0.007, 0.2, 0.45, -2.6));
  add(small(personParts('#7a5cc9', { head: SKIN[2] }), 0.0, 0.007, 0.13, 0.45, 3.1));
  return g;
}

// ---------------------------------------------------------------- face R's scene

/**
 * Where face R's scene plays, in the face's own coordinates (they must agree with ct.py): the
 * bridge's road runs along z at x = BRIDGE; the bus waits at the north end; the Warder stands by
 * his cannon on the wharf east of the Tower, whose keep's roof is at ROOF.
 */
const RIVER = { bridge: 0.4, lane: 0.022, water: -0.08 };
/**
 * The bridge's frame for the scene: the bridge stands at (RIVER.bridge, 0) turned TOWER.rot, so in
 * this frame (turned TOWER.rot - 90) its road runs along +z from north to south, as if square.
 */
const SLANT = ((TOWER.rot - 90) * Math.PI) / 180;
const toFace = (x, z) => [RIVER.bridge + x * Math.cos(SLANT) + z * Math.sin(SLANT), -x * Math.sin(SLANT) + z * Math.cos(SLANT)];
/** The roads off the bridge's ends, bending to the face's edges (they match ct.py's strips). */
const ROAD_N = [[0.82, -1.06], [0.83, -0.75], [0.807, -0.582]];
const ROAD_S = [[-0.007, 0.582], [-0.03, 0.75], [-0.02, 1.06]];
const DECK = 0.61;
const WHARF = { warder: [0.15, -0.42], chase: [0.03, -0.46], cannon: [0.08, -0.37] };
const ROOF = [-0.49, 0.292, -0.66];

/** A red double-decker going toward +z, its floor at y = 0: about 0.11 long, 0.065 tall. */
function busParts() {
  const R = K.red;
  const p = [
    box(0.04, 0.028, 0.11, R, 0, 0.018, 0),
    box(0.04, 0.026, 0.108, R, 0, 0.046, -0.001),
    box(0.041, 0.004, 0.11, '#f4ead6', 0, 0.033, 0, FLAT),
    box(0.038, 0.004, 0.104, '#7a1a20', 0, 0.061, -0.001, FLAT),
  ];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      p.push(box(0.002, 0.012, 0.02, '#3d5b8a', s * 0.0205, 0.048, -0.039 + i * 0.026, FLAT));
      if (i) p.push(box(0.002, 0.011, 0.02, '#3d5b8a', s * 0.0205, 0.021, -0.039 + i * 0.026, FLAT));
    }
    for (const z of [-0.033, 0.035]) p.push(P(G.cyl(0.009, 0.009, 0.006, 8), K.black, s * 0.019, 0.009, z, { r: [0, 0, RIGHT], noCast: true }));
  }
  p.push(box(0.034, 0.012, 0.002, '#3d5b8a', 0, 0.048, 0.0545, FLAT), box(0.034, 0.012, 0.002, '#3d5b8a', 0, 0.023, 0.0555, FLAT));
  p.push(box(0.006, 0.004, 0.002, '#ffe9a8', -0.013, 0.01, 0.0555, FLAT), box(0.006, 0.004, 0.002, '#ffe9a8', 0.013, 0.01, 0.0555, FLAT));
  return p;
}

/** A Thames sailing barge, bow toward +X, its waterline at y = 0: black hull, red-brown sails. */
function bargeParts() {
  const SAIL = '#b4532f';
  const SAIL2 = '#c96a3a';
  return [
    P(frustum(0.14, 0.036, 0.16, 0.05, 0.022), K.black, 0, -0.006, 0),
    P(G.cone(0.025, 0.04, 4), K.black, 0.095, 0.005, 0, { r: [RIGHT / 2, 0, -RIGHT], s: [1, 1, 0.8] }),
    box(0.15, 0.003, 0.046, '#b67a46', 0, 0.0165, 0, FLAT),
    box(0.03, 0.012, 0.03, '#7d4f2e', -0.055, 0.016, 0),
    ...[-1, 1].map((s) => box(0.05, 0.03, 0.003, '#7d4f2e', 0.02, 0.006, s * 0.027, { r: [0, 0, 0.2], noCast: true })),
    // mast, sprit, topmast, bowsprit
    cyl(0.0025, 0.003, 0.26, 4, '#7d4f2e', 0.03, 0.015, 0),
    beam([0.03, 0.03, 0], [-0.07, 0.22, 0], 0.003, '#7d4f2e', FLAT),
    beam([0.03, 0.06, 0], [0.13, 0.01, 0], 0.0025, '#7d4f2e', FLAT),
    // the spritsail behind the mast, the topsail above, the foresail before
    P(frustum(0.1, 0.002, 0.04, 0.002, 0.16, -0.045, 0), SAIL, -0.025, 0.04, 0),
    P(frustum(0.045, 0.002, 0.004, 0.002, 0.07, -0.018, 0), SAIL2, 0.01, 0.205, 0),
    P(frustum(0.07, 0.002, 0.004, 0.002, 0.15, -0.033, 0), SAIL2, 0.075, 0.03, 0),
    // the skipper at the wheel
    ...personParts('#2f6fd0', { head: SKIN[1], hat: K.black, x: -0.065, y: 0.018 }).map((m) => (m.scale.multiplyScalar(0.3), m.position.set(-0.065, 0.018 + (m.position.y - 0.018) * 0.3, 0), m)),
  ];
}

/** A cannon on its wooden carriage, muzzle toward +z. */
function cannonParts() {
  return [
    blk(0.018, 0.008, 0.04, K.woodDark, 0, 0.004, 0),
    P(G.cyl(0.006, 0.008, 0.05, 8), K.iron, 0, 0.018, 0.006, { r: [RIGHT - 0.12, 0, 0] }),
    ball(0.008, K.iron, 0, 0.017, -0.019, FLAT),
    ...[-1, 1].flatMap((s) => [P(G.cyl(0.008, 0.008, 0.004, 8), K.woodDark, s * 0.011, 0.008, 0.008, { r: [0, 0, RIGHT], noCast: true }), P(G.cyl(0.007, 0.007, 0.004, 8), K.woodDark, s * 0.011, 0.007, -0.012, { r: [0, 0, RIGHT], noCast: true })]),
  ];
}

const flyPos = new THREE.Vector3();
/** A point along a polyline of [x, y, z] corners, f from 0 to 1 by length. */
function polyAt(pts, f, out) {
  let total = 0;
  const lens = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1], pts[i + 1][2] - pts[i][2]);
    lens.push(l);
    total += l;
  }
  let left = clamp01(f) * total;
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(1, left / lens[i]) : 0;
      out.set(lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k), lerp(pts[i][2], pts[i + 1][2], k));
      return Math.atan2(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]) - RIGHT;
    }
    left -= lens[i];
  }
  return 0;
}

/**
 * Face R's scene, a round of `every` seconds. A Thames barge comes down the river under full sail;
 * the bascules rise for her, and the bus that was already crossing jumps the opening gap and
 * lands on the far side. The barge passes through, the bridge closes. Then a raven hops from the
 * cannon on the wharf, steals the Yeoman Warder's hat, and carries it up onto the roof of the
 * White Tower while he shakes his fist below; a while later it brings it back and drops it on his
 * head. The barge comes back up the river in the next round.
 */
export function ctTowerScene({ every = TOWER.every } = {}) {
  const g = group();
  const k = 0.45;
  // the bus
  // the bascules of the bridge (which stands at x = RIVER.bridge along z), lifted on this clock
  const frame = group(RIVER.bridge, 0, 0);
  frame.rotation.y = SLANT;
  g.add(frame);
  const leaves = [-1, 1].map((s) => {
    const hinge = group(0, 0, s * TOWER.pivot);
    hinge.rotation.y = -RIGHT;
    const leaf = live(fuse(`ctBascule|${s}`, () => basculeLeaf(s).children));
    hinge.add(leaf);
    frame.add(hinge);
    return leaf;
  });
  const bus = ghost(fuse('ctBus', busParts));
  bus.rotation.order = 'YXZ';
  g.add(bus);
  // the barge
  const barge = ghost(fuse('ctBarge', bargeParts));
  g.add(barge);
  // the Warder, his hat, the cannon, the raven
  const warder = ghost(fuse('ctWarder', warderParts));
  warder.scale.setScalar(k);
  g.add(warder);
  const hat = ghost(fuse('ctWarderHat', warderHatParts));
  hat.scale.setScalar(k);
  g.add(hat);
  const cannon = group(WHARF.cannon[0], 0, WHARF.cannon[1], ...cannonParts());
  cannon.rotation.y = 0.3;
  g.add(cannon);
  const raven = ghost(live(group()));
  raven.add(fuse('ctRaven', () => ravenParts(0.8)));
  const wings = [-1, 1].map((s) => {
    const w = live(group(-0.002, 0.024 * 0.8, s * 0.006));
    w.add(box(0.02, 0.002, 0.03, K.raven, -0.004, 0, s * 0.015, { noCast: true }));
    raven.add(w);
    return w;
  });
  g.add(raven);
  span(g, [[-0.6, -0.1, -1], [1, 0.45, 1]]); // the bus's roads reach both edges
  const PERCH = [WHARF.cannon[0], 0.026, WHARF.cannon[1] - 0.006];
  const head = (x, z, lift = 0) => [x, HAT_Y * k + lift, z];
  const OUT = [[0, 0, 0], [-0.08, 0.4, -0.66], [-0.3, 0.42, -0.66], [ROOF[0], ROOF[1], ROOF[2]]];
  const HOME = [[ROOF[0], ROOF[1], ROOF[2]], [-0.3, 0.42, -0.66], [-0.08, 0.36, -0.56], [WHARF.chase[0], 0.13, WHARF.chase[1]]];
  const BACK = [[WHARF.chase[0], 0.13, WHARF.chase[1]], [0.06, 0.12, -0.42], PERCH];
  const tmp = new THREE.Vector3();
  // The bus's whole route as one line on the face: the north road, the bridge, the south road.
  const route = [...ROAD_N, toFace(0, -DECK), toFace(0, DECK), ...ROAD_S];
  let toN = 0;
  for (let i = 0; i < ROAD_N.length; i++) {
    const [ax, az] = route[i];
    const [bx, bz] = route[i + 1];
    toN += Math.hypot(bx - ax, bz - az);
  }
  const routeLength = pathLength(route.map(([x, z]) => [x, z, 0]));
  const spotOnRoute = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const c = cycle(s, TOWER.start, every);
    const round = s < TOWER.start ? -1 : Math.floor((s - TOWER.start) / every);
    const a = basculeAngle(c);
    const tan = Math.tan(a);
    leaves[0].rotation.z = a;
    leaves[1].rotation.z = -a;
    // The bus: waits, crosses, climbs the rising leaf, jumps, lands, drives off south.
    let bz = -0.85;
    let by = 0;
    let pitch = 0;
    let shown = true;
    if (c >= 0) {
      if (c < 2.45) {
        bz = lerp(-0.85, -0.02, c / 2.45);
        if (bz > -0.12) {
          by = (bz + 0.12) * tan + 0.055 * Math.sin(a);
          pitch = -a;
        }
      } else if (c < 2.95) {
        const f = (c - 2.45) / 0.5;
        const y0 = 0.1 * tan + 0.055 * Math.sin(a);
        bz = lerp(-0.02, 0.2, f);
        by = lerp(y0, 0.002, f) + 0.08 * 4 * f * (1 - f);
        pitch = -Math.atan2(0.002 - y0 + 0.32 * (1 - 2 * f), 0.22) * 0.8;
      } else if (c < 6.4) {
        const f = (c - 2.95) / 3.45;
        bz = lerp(0.2, 1.62, f);
        by = hump(c, 2.95, 3.25) * 0.008;
        pitch = hump(c, 2.95, 3.15) * 0.08;
      } else if (c > 24.4) {
        bz = lerp(-1.2, -0.85, (c - 24.4) / (every - 24.4));
      } else shown = false;
    }
    // bz is the distance along the road in the bridge's frame; off the deck the bus follows the
    // bending roads, keeping to the left.
    let yaw = SLANT;
    let fx;
    let fz;
    if (Math.abs(bz) <= DECK) {
      [fx, fz] = toFace(RIVER.lane, bz);
    } else {
      const d = toN + bz + DECK;
      along(route.map(([x, z]) => [x, z, 0]), d, spotOnRoute);
      const hx = Math.sin(spotOnRoute.heading);
      const hz = Math.cos(spotOnRoute.heading);
      fx = spotOnRoute.x + hz * RIVER.lane;
      fz = spotOnRoute.z - hx * RIVER.lane;
      yaw = spotOnRoute.heading;
      shown = shown && d > 0.03 && d < routeLength - 0.03;
    }
    bus.visible = shown;
    bus.position.set(fx, by, fz);
    bus.rotation.set(pitch, yaw, Math.sin(env.t * 11) * 0.01 * (c > 2.95 && c < 3.4 ? 1 : 0));
    // The barge: down the river (eastward, from behind City Hall, so that she never stands in
    // front of the bus's jump) in even rounds, back up in odd ones.
    const west = round >= 0 && round % 2 === 1;
    const f = c < 0 ? 0 : smooth(c / 12);
    const bx = west ? lerp(0.92, -0.15, f) : lerp(-0.15, 0.92, f);
    barge.position.set(bx, RIVER.water + Math.sin(env.t * 1.6) * 0.002, 0);
    barge.rotation.set(Math.sin(env.t * 1.3) * 0.03, west ? Math.PI : 0, 0);
    // The raven and the hat.
    const [wx0, wz0] = WHARF.warder;
    const [wx1, wz1] = WHARF.chase;
    const run = c < 0 ? 0 : smooth((c - 10.2) / 1.4) * (1 - smooth((c - 22.6) / 2));
    const wx = lerp(wx0, wx1, run);
    const wz = lerp(wz0, wz1, run);
    const jump = c < 0 ? 0 : hump(c, 9.8, 10.2) * 0.015 + (c > 12 && c < 19 ? Math.abs(Math.sin(c * 7)) * 0.006 : 0) + hump(c, 21.3, 21.6) * 0.008;
    warder.position.set(wx, jump, wz);
    const look = c > 11.6 && c < 21.6 ? Math.atan2(ROOF[0] - wx, ROOF[2] - wz) : run > 0.01 && run < 0.99 ? (c < 15 ? Math.atan2(wx1 - wx0, wz1 - wz0) : Math.atan2(wx0 - wx1, wz0 - wz1)) : -0.6;
    warder.rotation.set(c > 12 && c < 19 ? Math.sin(c * 7) * 0.08 : 0, look, 0);
    let flap = 0;
    let rx = PERCH[0];
    let ry = PERCH[1];
    let rz = PERCH[2];
    let heading = -1;
    let carried = false;
    let onRoof = false;
    if (c >= 9.3 && c < 9.8) {
      const u = (c - 9.3) / 0.5;
      const to = head(wx0, wz0, 0.024);
      rx = lerp(PERCH[0], to[0], u);
      ry = lerp(PERCH[1], to[1], u) + Math.sin(u * Math.PI) * 0.03;
      rz = lerp(PERCH[2], to[2], u);
      heading = Math.atan2(to[0] - PERCH[0], to[2] - PERCH[2]) - RIGHT;
      flap = 1;
    } else if (c >= 9.8 && c < 12.6) {
      const u = smooth((c - 9.8) / 2.8);
      const from = head(wx0, wz0, 0.024);
      OUT[0] = from;
      heading = polyAt(OUT, u, flyPos);
      rx = flyPos.x;
      ry = flyPos.y + Math.sin(u * Math.PI) * 0.04;
      rz = flyPos.z;
      flap = u < 0.97 ? 1 : 0;
      carried = true;
    } else if (c >= 12.6 && c < 19) {
      [rx, ry, rz] = ROOF;
      heading = RIGHT + Math.sin(c * 0.8) * 0.4;
      onRoof = true;
    } else if (c >= 19 && c < 21.5) {
      const u = smooth((c - 19) / 2.5);
      heading = polyAt(HOME, u, flyPos);
      rx = flyPos.x;
      ry = flyPos.y + Math.sin(u * Math.PI) * 0.03;
      rz = flyPos.z;
      flap = 1;
      carried = true;
    } else if (c >= 21.5 && c < 23.4) {
      const u = smooth((c - 21.5) / 1.9);
      heading = polyAt(BACK, u, flyPos);
      rx = flyPos.x;
      ry = flyPos.y + Math.sin(u * Math.PI) * 0.03;
      rz = flyPos.z;
      flap = u < 0.95 ? 1 : 0;
    } else if (c >= 0 && c < 9.3) heading = -1 + Math.sin(c * 1.3) * 0.3;
    raven.position.set(rx, ry, rz);
    raven.rotation.set(0, heading, flap ? Math.sin(env.t * 4) * 0.08 : 0);
    const beat = flap ? Math.sin(env.t * 22) * 0.9 : -0.1;
    wings[0].rotation.x = beat;
    wings[1].rotation.x = -beat;
    // the hat: on his head, in the raven's beak, on the roof, falling back onto his head
    if (carried) {
      tmp.set(0.036, 0.006, 0).applyAxisAngle(UP, heading);
      hat.position.set(rx + tmp.x, ry + tmp.y, rz + tmp.z);
      hat.rotation.set(0.3, heading, 0.2);
    } else if (onRoof) {
      hat.position.set(ROOF[0] + 0.035, ROOF[1], ROOF[2]);
      hat.rotation.set(0, 0, 0);
    } else {
      const drop = c >= 21.5 && c < 21.8 ? (1 - (c - 21.5) / 0.3) * 0.05 : 0;
      hat.position.set(wx, jump + HAT_Y * k + drop + (c > 9.8 && c < 9.9 ? 0.02 : 0), wz);
      hat.rotation.set(warder.rotation.x, look, 0);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the south bank by City Hall

/**
 * The Scoop, the sunken amphitheatre by City Hall: rings of stone steps going down to a round
 * floor, an audience sitting on the steps of one side, a busker with a guitar on the floor and his
 * open case, a dog in the front row watching him.
 */
export function ctScoop() {
  const g = group();
  const add = (...m) => g.add(...m);
  const prof = [[0.15, 0], [0.15, 0.024]];
  for (let i = 0; i < 5; i++) {
    const r = 0.15 - (i + 1) * 0.02;
    const y = 0.024 - i * 0.0045;
    prof.push([mm(r + 0.02), y], [mm(r), y], [mm(r), mm(y - 0.0045)]);
  }
  prof.push([0, 0.0015]);
  add(P(turned(prof, 20), '#e6ddcc', 0, 0, 0));
  add(P(G.tor(0.15, 0.004, 3, 20), '#cfc4b0', 0, 0.024, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.05, 0.05, 0.002, 16, '#cdbfa6', 0, 0.0015, 0, FLAT));
  // the audience on the north half of the steps, facing the floor
  const k = 0.42;
  const crowd = fuse('ctScoopCrowd', () => {
    const parts = [];
    let n = 0;
    for (let row = 0; row < 3; row++) {
      const r = 0.14 - row * 0.02;
      const y = 0.024 - row * 0.0045;
      const count = 6 - row;
      for (let i = 0; i < count; i++) {
        const a = Math.PI * (0.62 + ((i + 0.5) / count) * 0.76);
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r;
        const s = group(x, y - 0.03 * k, z, ...personParts(COATS[(n * 3 + row) % COATS.length], { head: SKIN[n % 3], hat: n % 4 === 1 ? '#ffcb47' : null }));
        s.scale.setScalar(k);
        s.updateMatrixWorld(true);
        for (const m of s.children) {
          m.applyMatrix4(s.matrix);
          parts.push(m);
        }
        n++;
      }
    }
    return parts;
  });
  add(crowd);
  // the busker, his guitar, his open case with coins; the dog
  const busker = live(group(0, 0.0015, 0.015));
  busker.add(...personParts('#2fb8a8', { head: SKIN[1], hat: '#26252e' }), P(G.sph(1, 8, 5), K.woodLight, 0.02, 0.06, 0.03, { s: [0.022, 0.026, 0.008] }), box(0.008, 0.004, 0.05, K.woodDark, 0.01, 0.075, 0.03, { r: [0, 0.5, 0.6], noCast: true }));
  busker.scale.setScalar(k);
  add(busker);
  add(box(0.03, 0.004, 0.016, '#7a1a20', 0.025, 0.0035, 0.035, FLAT), box(0.026, 0.002, 0.012, '#ffcb47', 0.025, 0.006, 0.035, FLAT));
  const dog = live(group(-0.025, 0.0015, -0.015, blk(0.026, 0.012, 0.01, '#c9a06a', 0, 0.008, 0), ball(0.008, '#c9a06a', 0.016, 0.026, 0, FLAT), box(0.004, 0.008, 0.003, '#8a6a4a', 0.014, 0.034, 0.005, FLAT), box(0.012, 0.003, 0.003, '#c9a06a', -0.016, 0.022, 0, { r: [0, 0, 0.8], noCast: true })));
  dog.rotation.y = -RIGHT + 0.4;
  add(dog);
  g.userData.tick = (env, ph = 0) => {
    busker.rotation.y = Math.PI + Math.sin(env.t * 1.1 + ph) * 0.5;
    busker.position.y = 0.0015 + Math.abs(Math.sin(env.t * 4 + ph)) * 0.002;
    crowd.position.y = Math.max(0, Math.sin(env.t * 2.2 + ph)) * 0.0015;
    dog.rotation.z = Math.sin(env.t * 6 + ph) * 0.05;
  };
  return g;
}

/**
 * A tour group on the south bank: the guide with her umbrella held high, her flock of tourists in
 * sun hats and backpacks round her, one taking a picture of the bridge with his arms up.
 */
export function ctTourGroup({ seed = 1 } = {}) {
  const g = group();
  const Q = rng(seed * 7 + 3);
  const k = 0.42;
  const guide = live(group(0, 0, 0));
  guide.add(...personParts('#ff8fb0', { head: SKIN[1] }), box(0.008, 0.1, 0.008, K.iron, 0.03, 0.12, 0, FLAT));
  const umbrella = live(group(0.03, 0.17, 0));
  umbrella.add(P(G.cone(0.06, 0.03, 8), '#ffcb47', 0, 0.015, 0), ...[0, 1, 2, 3].map((i) => box(0.12, 0.004, 0.006, '#d9262c', 0, 0.003, 0, { r: [0, (i * Math.PI) / 4, 0], noCast: true })), ball(0.006, K.iron, 0, 0.034, 0, FLAT));
  guide.add(umbrella);
  guide.scale.setScalar(k);
  g.add(guide);
  const spots = [[0.06, 0.02], [0.05, -0.035], [0.085, -0.005], [0.03, 0.055], [0.1, 0.04], [0.02, -0.065]];
  const flock = fuse(`ctTourists|${seed}`, () => spots.flatMap(([x, z], i) => {
    const hat = pick(Q, ['#fffaf0', '#ffcb47', '#2fb8a8', null]);
    const coat = pick(Q, COATS);
    const parts = personParts(coat, { head: SKIN[(i + seed) % 3], hat, x: x / k, z: z / k });
    parts.push(box(0.03, 0.04, 0.018, pick(Q, ['#2f6fd0', '#3fb85a', '#7a5cc9']), x / k, 0.06, z / k - 0.026, FLAT));
    return parts;
  }));
  flock.scale.setScalar(k);
  g.add(flock);
  const snapper = live(group(0.12, 0, -0.03, ...personParts('#f08a3c', { head: SKIN[0], hat: '#26252e' }), box(0.012, 0.06, 0.012, '#f08a3c', 0.02, 0.13, 0.02, { r: [-0.4, 0, -0.3] }), box(0.012, 0.06, 0.012, '#f08a3c', -0.02, 0.13, 0.02, { r: [-0.4, 0, 0.3] }), box(0.03, 0.02, 0.014, K.black, 0, 0.165, 0.04, FLAT)));
  snapper.scale.setScalar(k);
  g.add(snapper);
  g.userData.tick = (env, ph = 0) => {
    umbrella.rotation.z = Math.sin(env.t * 2.3 + ph) * 0.25;
    umbrella.rotation.y = env.t * 0.8;
    guide.rotation.y = Math.sin(env.t * 0.6 + ph) * 0.6 - RIGHT;
    flock.position.y = Math.abs(Math.sin(env.t * 1.7 + ph)) * 0.0015;
    snapper.position.y = Math.abs(Math.sin(env.t * 3 + ph)) > 0.97 ? 0.004 : 0;
  };
  return g;
}

/**
 * A ticket kiosk for the river boats and the bridge: a little blue booth with a striped awning, a
 * hatch with the seller's head in it, a board of pictures (a bridge, a boat), a short queue, and a
 * gull on the roof eyeing someone's chips.
 */
export function ctKiosk({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const BLUE = '#2f6fd0';
  add(blk(0.08, 0.09, 0.06, BLUE, 0, 0, 0), blk(0.088, 0.008, 0.068, K.white, 0, 0.09, 0));
  add(P(ridgeRoof(0.09, 0.07, 0.02), '#1f3f7a', 0, 0.098, 0));
  add(pane(0.05, 0.03, '#ffe9a8', 0, 0.055, 0.0305), box(0.06, 0.004, 0.012, K.white, 0, 0.038, 0.036, FLAT));
  add(ball(0.009, SKIN[seed % 3], 0, 0.058, 0.02, FLAT), cyl(0.01, 0.01, 0.004, 7, '#d9262c', 0, 0.066, 0.02, FLAT));
  // the striped awning over the hatch
  for (let i = 0; i < 5; i++) add(box(0.018, 0.003, 0.03, i % 2 ? K.white : '#d9262c', -0.036 + i * 0.018, 0.082, 0.044, { r: [0.35, 0, 0], noCast: true }));
  // the board on its side: pictures of the bridge and a boat
  const side = group(0.0405, 0.02, 0);
  side.rotation.y = RIGHT;
  side.add(pane(0.05, 0.05, K.white, 0, 0.03, 0), pane(0.02, 0.016, '#7fd0f0', -0.012, 0.042, 0.001), box(0.004, 0.016, 0.001, '#5f6f96', -0.018, 0.046, 0.002, FLAT), box(0.004, 0.016, 0.001, '#5f6f96', -0.006, 0.046, 0.002, FLAT), pane(0.022, 0.012, '#d9262c', 0.012, 0.018, 0.001));
  add(side);
  // the queue
  const k = 0.42;
  for (const [x, z, i] of [[0.0, 0.07, 0], [0.012, 0.11, 1], [-0.006, 0.15, 2]]) {
    const p = group(x, 0, z, ...personParts(COATS[(i * 4 + seed) % COATS.length], { head: SKIN[(i + seed) % 3], hat: i === 1 ? '#2fb8a8' : null }));
    p.scale.setScalar(k);
    add(p);
  }
  add(box(0.012, 0.008, 0.008, '#fffaf0', 0.016, 0.045, 0.15, FLAT), box(0.008, 0.004, 0.004, '#ffcb47', 0.016, 0.05, 0.15, FLAT));
  const gull = live(group(0.01, 0.118, -0.01, P(G.sph(1, 6, 4), K.white, 0, 0.012, 0, { s: [0.016, 0.011, 0.01] }), ball(0.007, K.white, 0.014, 0.022, 0, FLAT), P(G.cone(0.003, 0.01, 4), '#ffcb47', 0.024, 0.021, 0, { r: [0, 0, -RIGHT], noCast: true }), box(0.016, 0.003, 0.012, '#aab4c4', -0.006, 0.014, 0, FLAT)));
  gull.rotation.y = -1.2;
  add(gull);
  g.userData.tick = (env, ph = 0) => {
    gull.rotation.y = -1.2 + Math.sin(env.t * 0.9 + ph) * 0.5;
    gull.position.y = 0.118 + (Math.sin(env.t * 2.7 + ph) > 0.92 ? 0.006 : 0);
  };
  return g;
}
