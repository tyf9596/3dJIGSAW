// London: Kensington & Chelsea, faces T (Hyde Park & the Serpentine), L (Albertopolis: the Albert
// Hall, the Albert Memorial, the Natural History Museum) and R (Hyde Park Corner: Wellington Arch,
// Apsley House, a grand store). Props are built the way docs/modelling.md says; see
// docs/london.md for what belongs here and docs/london-workers.md ("ke") for the brief.
//
// Conventions: a prop stands on y = 0 with its origin at the centre of its footprint, its front to
// +z. Water lies 0.08 below the ground (a pond's surface is at y = -0.076 for a prop on the bank).
// The little scenes (ke…Scene) are placed at their face's centre with reach 1 and are written in
// the face's own coordinates: where the face's props stand is in the constants below, which
// tools/city/london_faces/ke.py uses too.
import * as THREE from 'three';
import { G, P, group, geo, glow, frustum, turned, bar, ridgeRoof, archWall, polySlab, squareDome, column, cornice } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, smooth, hump, clamp01, easeOut, span, sinceOf, cycle, lerp, along, pathLength,
  flight, perched, burst, burstPose, dogParts, duckParts, WATER_DROPS, STILL, dice,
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
/** A four-sided spike standing on y. */
const spike = (r, h, c, x = 0, y = 0, z = 0, o) => P(G.cone(mm(r), mm(h), 4), c, x, y + h / 2, z, { r: [0, Math.PI / 4, 0], ...o });

/** Kensington's colours. */
const K = {
  brick: '#c8553f', brickShade: '#a9432f', brickDark: '#8a3426', terra: '#e59a66', terraLight: '#f4c99d', terraDark: '#c97648',
  cream: '#f7ead0', creamShade: '#e3cfa9', creamDark: '#c9b28a', portland: '#f4eedf', portlandShade: '#ddd2b9',
  lead: '#8ea8c4', leadDark: '#6c86a6', glass: '#a8e2f0', window: '#3b4f7c', door: '#6e3a2a', night: '#2b2838',
  nhm: '#efd6b0', nhmBlue: '#8aa7c9', nhmShade: '#d7b98f', bone: '#fbf1da',
  marble: '#fbf8f0', marbleShade: '#e6e0d2', bronze: '#3f8a72', bronzeDark: '#2d6b58', mosaic: '#3f63b8',
  red: '#d9262c', redDark: '#a91c24', blue: '#2f5fc0', white: '#fffaf0', black: '#26252e', navy: '#22305a',
  green: '#1f6b4a', greenDark: '#164f37', greenLight: '#3c9a6a', goldLeaf: '#e9b94a',
  sand: '#e8cf9a', sandDark: '#d4b47a', water: '#7fd0ee', lawn: '#5fc95f', leaf: '#3fb85a', leafDark: '#2a9a4c',
  wood: '#b8784a', woodDark: '#8a5432', canvasA: '#2fa36a', canvasB: '#f2efe4',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const lit = () => glow('#ffe9a8', '#ffc24a', 0.7);

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Vector3();

/** A square bar `t` thick from point a to point b ([x, y, z] each). */
function beam(a, b, t, color, o = FLAT) {
  aim.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const length = aim.length();
  const m = P(G.box(mm(t), mm(length), mm(t)), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, o);
  m.quaternion.setFromUnitVectors(UP, aim.divideScalar(length));
  return m;
}

/**
 * A wall front in XY with openings: `w` wide about x = 0, from y = 0 up to `h`, `depth` thick
 * toward +z. Holes are [x, y, width, height, kind]: 0 square, 1 round arch, 2 round (y its lowest
 * point), 3 pointed (gothic). `crown` is the top edge as [x, y] points from right to left.
 */
function holed(w, h, depth, holes = [], crown = null, arc = 5) {
  return geo(`keHoled|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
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
 * A wall skin with its openings and the dark behind them, for a frame whose z = 0 is the face of
 * the wall and whose +z points out of it (see `sideOf`).
 */
function skin(w, h, holes, color, { t = 0.01, dark = K.window, crown = null, x = 0, y = 0, arc = 5, back = null, sunk = t + 0.003 } = {}) {
  const [bw, bh, by] = back || [w - 0.008, h - 0.008, h / 2];
  return [
    P(holed(mm(w), mm(h), t, holes, crown, arc), color, x, y, -t),
    box(bw, bh, 0.004, dark, x, y + by, -sunk, FLAT),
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
  let a = (Math.imul((seed | 0) + 97, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];

// ================================================================ L: Albertopolis

/** The Albert Hall's drum: its centre in the hall's frame, half-axes, number of facets, heights. */
const HALL = { rx: 0.37, rz: 0.31, n: 24, low: 0.16, high: 0.29, frieze: 0.325, top: 0.342, dome: 0.19 };

/** A point on the hall's outline at angle a (0 is +z, the south front), `out` beyond the wall. */
const hallAt = (a, out = 0, rx = HALL.rx, rz = HALL.rz) => [Math.sin(a) * (rx + out), Math.cos(a) * (rz + out)];

/**
 * The Royal Albert Hall: an oval drum of red brick on a stone plinth, two storeys of arched
 * windows between terracotta pilasters, the mosaic frieze running right round under the cornice,
 * a balustrade, and the shallow dome of glass and iron with its ribs and its crown. Four porches,
 * the south one grand with a loggia and a pediment, steps down to the street. Pigeons on the
 * cornice. About 0.8 x 0.7; the crown at about 0.52.
 */
export function keAlbertHall() {
  const g = group();
  const { rx: RX, rz: RZ, n: N } = HALL;
  const add = (...m) => g.add(...m);
  const ell = (geom, color, y, out, o = {}) => P(geom, color, 0, y, 0, { s: [RX + out, 1, RZ + out], ...o });

  // The core inside the skins, the plinth, the bands between the storeys.
  add(ell(G.cyl(1, 1, HALL.top, N), K.brickShade, HALL.top / 2, -0.018));
  add(ell(G.cyl(1, 1.02, 0.024, N), K.creamShade, 0.012, 0.016));
  add(ell(G.cyl(1, 1, 0.012, N), K.cream, HALL.low + 0.002, 0.006));
  add(ell(G.cyl(1, 1, 0.008, N), K.cream, HALL.high - 0.004, 0.005));
  add(ell(G.cyl(1, 1, 0.01, N), K.cream, HALL.frieze + 0.003, 0.009));
  add(ell(G.cyl(1, 1, 0.006, N), K.creamShade, HALL.frieze + 0.011, 0.014));
  // The flat leads behind the parapet.
  add(ell(G.cyl(1, 1, 0.004, N), K.leadDark, HALL.top + 0.002, -0.012));

  // The facets: one wall between every two corners of the outline.
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * TAU;
    const a1 = ((i + 1) / N) * TAU;
    const [x0, z0] = hallAt(a0);
    const [x1, z1] = hallAt(a1);
    const w = mm(Math.hypot(x1 - x0, z1 - z0) + 0.002);
    const f = group((x0 + x1) / 2, 0, (z0 + z1) / 2);
    // The frame's +z must point outward: the chord runs from p0 to p1 counter-clockwise seen
    // from above, so its outward normal is (dz, -dx) of the chord turned the right way.
    const nx = z1 - z0;
    const nz = -(x1 - x0);
    f.rotation.y = Math.atan2(-nx, -nz);
    // Lower storey: a tall arched window; upper storey: a pair under a round light.
    const lower = mm(HALL.low - 0.024);
    f.add(...skin(w, lower, [[0, 0.03, mm(w * 0.42), 0.064, 1]], K.brick, { y: 0.024, t: 0.008, arc: 4 }));
    const upper = mm(HALL.high - HALL.low - 0.016);
    f.add(...skin(w, upper, [[-mm(w * 0.2), 0.018, mm(w * 0.22), 0.042, 1], [mm(w * 0.2), 0.018, mm(w * 0.22), 0.042, 1]], K.brick, { y: HALL.low + 0.012, t: 0.008, arc: 4 }));
    // A terracotta pilaster at the corner, both storeys.
    f.add(blk(0.012, HALL.high - 0.03, 0.008, K.terra, -w / 2, 0.024, 0.002));
    // The frieze: terracotta framing a panel of blue mosaic, a pale figure group in its middle.
    f.add(box(w, 0.03, 0.004, K.terra, 0, HALL.high + 0.017, -0.004, FLAT));
    f.add(box(mm(w * 0.78), 0.02, 0.004, K.mosaic, 0, HALL.high + 0.017, -0.002, FLAT));
    f.add(box(mm(w * 0.22), 0.012, 0.004, K.terraLight, 0, HALL.high + 0.016, 0, FLAT));
    add(f);
  }

  // The dome: a shallow bowl of iron and glass, a ring of glass round the crown, the ribs.
  const D = HALL.dome;
  const bowl = [[1, 0], [0.98, 0.07], [0.92, 0.2], [0.82, 0.36], [0.68, 0.53], [0.5, 0.7], [0.3, 0.84], [0.12, 0.94], [0, 0.96]];
  const prof = bowl.map(([r, y]) => [mm(r * 0.94), mm(y * D)]);
  add(ell(turned(prof, N), K.lead, HALL.top, -0.022));
  const glassBand = bowl.slice(4, 8).map(([r, y]) => [mm(r * 0.94 + 0.012), mm(y * D + 0.002)]);
  add(ell(turned(glassBand, N), glow(K.glass, '#bfefff', 0.25), HALL.top, -0.022, FLAT));
  for (let i = 0; i < N; i += 2) {
    const a = (i / N) * TAU;
    const pts = bowl.slice(0, 8).map(([r, y]) => {
      const rr = r * 0.94 * (RX - 0.022) + 0.004;
      const rz = r * 0.94 * (RZ - 0.022) + 0.004;
      return [mm(Math.sin(a) * rr), mm(HALL.top + y * D + 0.003), mm(Math.cos(a) * rz)];
    });
    add(P(bar(pts, 0.0035, { sides: 3, seg: 8 }), K.leadDark, 0, 0, 0, FLAT));
  }
  // The crown: a little drum of glass and its lead cap.
  const CY = HALL.top + D * 0.92;
  add(cyl(0.05, 0.056, 0.03, 12, glow(K.glass, '#bfefff', 0.25), 0, CY, 0));
  add(cyl(0.058, 0.058, 0.006, 12, K.leadDark, 0, CY + 0.03, 0));
  add(P(turned([[0.058, 0], [0.05, 0.012], [0.03, 0.022], [0.008, 0.028], [0, 0.03]], 12), K.lead, 0, CY + 0.036, 0));
  add(ball(0.007, gold(), 0, CY + 0.07, 0, FLAT));
  add(cyl(0.002, 0.002, 0.012, 4, K.leadDark, 0, CY + 0.06, 0, FLAT));

  // The porches. The south one: three arches below, a loggia of three more above, a pediment.
  const porch = (k, w, deep, grand) => {
    const s = sideOf(0, 0, 0, k);
    const [px, pz] = hallAt(k * RIGHT, deep - 0.03);
    const reach = Math.hypot(px, pz);
    const f = group(0, 0, reach);
    s.add(f);
    const H1 = 0.15;
    f.add(blk(w, H1, deep + 0.05, K.brickShade, 0, 0, -deep / 2 - 0.02));
    const front = group(0, 0, 0.006);
    f.add(front);
    front.add(...skin(w, H1, bays(3, w * 0.3, (x) => [[x, 0.02, mm(w * 0.19), 0.07, 1]]), K.cream, { t: 0.01, dark: K.door }));
    for (const x of [-1, -0.33, 0.33, 1]) front.add(blk(0.014, H1, 0.01, K.terra, mm(x * (w / 2 - 0.007)), 0, 0.001));
    for (const sx of [-1, 1]) {
      const side = group(sx * w / 2, 0, -deep / 2 + 0.006);
      side.rotation.y = sx * RIGHT;
      side.add(...skin(deep + 0.03, H1, [[0, 0.02, 0.03, 0.07, 1]], K.cream, { t: 0.008, dark: K.door }));
      f.add(side);
    }
    f.add(box(w + 0.014, 0.012, deep + 0.044, K.creamShade, 0, H1 + 0.006, -deep / 2 + 0.006));
    if (grand) {
      const H2 = 0.1;
      f.add(blk(w - 0.01, H2, deep, K.brick, 0, H1 + 0.012, -deep / 2));
      const up = group(0, H1 + 0.012, 0.002);
      f.add(up);
      up.add(...skin(w - 0.01, H2, bays(3, w * 0.3, (x) => [[x, 0.012, mm(w * 0.16), 0.05, 1]]), K.terra, { t: 0.008, dark: K.window }));
      up.add(...Array.from({ length: 13 }, (_, i) => blk(0.004, 0.014, 0.004, K.cream, mm((i - 6) * ((w - 0.03) / 12)), 0, 0.008, FLAT)));
      up.add(box(w - 0.02, 0.004, 0.006, K.cream, 0, 0.016, 0.008, FLAT));
      // The pediment with a round window, and a lamp at either corner.
      const ped = group(0, H1 + 0.012 + H2, 0);
      f.add(ped);
      ped.add(P(holed(mm(w + 0.004), 0.004, 0.03, [[0, 0.016, 0.026, 0, 2]], [[0, 0.07]]), K.cream, 0, 0, -0.024));
      ped.add(cyl(0.013, 0.013, 0.004, 10, K.mosaic, 0, 0.016 + 0.013, -0.024, { r: [RIGHT, 0, 0], noCast: true }));
      ped.add(P(ridgeRoof(mm(w + 0.012), mm(deep), 0.072), K.creamShade, 0, 0, -deep / 2 - 0.006));
      ped.position.y = H1 + 0.012 + H2;
      for (const sx of [-1, 1]) {
        f.add(cyl(0.004, 0.004, 0.03, 4, K.black, sx * (w / 2 + 0.002), H1 + 0.012, 0.004, FLAT));
        f.add(ball(0.008, lit(), sx * (w / 2 + 0.002), H1 + 0.05, 0.004, FLAT));
      }
    } else {
      f.add(P(ridgeRoof(mm(w + 0.006), mm(deep + 0.04), 0.05), K.creamShade, 0, H1 + 0.012, -deep / 2 + 0.006));
    }
    // Steps down to the pavement.
    for (let k2 = 0; k2 < 3; k2++) f.add(blk(w * 0.8 - k2 * 0.01, 0.006, 0.014, K.creamShade, 0, k2 * 0.006, 0.02 - k2 * 0.008, FLAT));
    add(s);
  };
  porch(0, 0.22, 0.07, true);
  porch(2, 0.2, 0.06, true);
  porch(1, 0.12, 0.04, false);
  porch(3, 0.12, 0.04, false);

  return g;
}

/** The four marble groups at the Memorial's corners: an animal of each continent with its riders. */
function continent(kind) {
  const m = K.marble;
  const s = K.marbleShade;
  const parts = [blk(0.08, 0.028, 0.06, K.portlandShade, 0, 0, 0), blk(0.086, 0.006, 0.066, K.portland, 0, 0.028, 0, FLAT)];
  const y = 0.034;
  if (kind === 0) {
    // Asia: the elephant, trunk curled, a rider on its back.
    parts.push(P(G.sph(1, 7, 5), m, 0, y + 0.04, 0, { s: [0.036, 0.026, 0.022] }));
    for (const [x, z] of [[-0.02, -0.012], [-0.02, 0.012], [0.02, -0.012], [0.02, 0.012]]) parts.push(cyl(0.008, 0.008, 0.026, 6, m, x, y, z));
    parts.push(ball(0.017, m, 0.036, y + 0.05, 0, null, 7, 5));
    parts.push(P(bar([[0.048, y + 0.045, 0], [0.058, y + 0.026, 0], [0.056, y + 0.012, 0], [0.064, y + 0.008, 0]], 0.0045, { sides: 4 }), m, 0, 0, 0, FLAT));
    for (const sz of [-1, 1]) parts.push(box(0.004, 0.024, 0.02, s, 0.03, y + 0.05, sz * 0.016, { r: [0, sz * 0.5, 0], noCast: true }));
    parts.push(box(0.034, 0.008, 0.03, K.goldLeaf, -0.002, y + 0.064, 0, FLAT));
    parts.push(cyl(0.006, 0.009, 0.026, 5, m, -0.004, y + 0.068, 0), ball(0.007, m, -0.004, y + 0.1, 0));
  } else if (kind === 1) {
    // Africa: the camel, high hump and long neck.
    parts.push(P(G.sph(1, 7, 5), m, 0, y + 0.044, 0, { s: [0.03, 0.016, 0.016] }));
    parts.push(ball(0.014, m, -0.004, y + 0.058, 0));
    for (const [x, z] of [[-0.02, -0.008], [-0.02, 0.008], [0.02, -0.008], [0.02, 0.008]]) parts.push(cyl(0.004, 0.004, 0.034, 5, m, x, y, z));
    parts.push(beam([0.022, y + 0.046, 0], [0.04, y + 0.078, 0], 0.01, m, {}));
    parts.push(box(0.022, 0.01, 0.01, m, 0.046, y + 0.08, 0));
    parts.push(cyl(0.006, 0.009, 0.024, 5, s, -0.026, y, 0.016), ball(0.007, m, -0.026, y + 0.03, 0.016));
  } else if (kind === 2) {
    // America: the bison, all shoulders, head down.
    parts.push(P(G.sph(1, 7, 5), m, 0.006, y + 0.036, 0, { s: [0.034, 0.024, 0.022] }));
    parts.push(P(G.sph(1, 6, 4), m, -0.022, y + 0.03, 0, { s: [0.02, 0.016, 0.016] }));
    parts.push(ball(0.014, s, 0.036, y + 0.026, 0));
    for (const sz of [-1, 1]) parts.push(P(G.cone(0.004, 0.014, 4), s, 0.04, y + 0.04, sz * 0.012, { r: [0, 0, -0.4] }));
    for (const [x, z] of [[-0.022, -0.01], [-0.022, 0.01], [0.02, -0.01], [0.02, 0.01]]) parts.push(cyl(0.005, 0.005, 0.018, 5, m, x, y, z));
    parts.push(cyl(0.006, 0.009, 0.03, 5, m, 0.0, y + 0.05, 0.0), ball(0.007, m, 0, y + 0.086, 0));
  } else {
    // Europe: the bull, horns forward, a lady seated on it.
    parts.push(P(G.sph(1, 7, 5), m, 0, y + 0.034, 0, { s: [0.034, 0.018, 0.018] }));
    parts.push(ball(0.013, m, 0.034, y + 0.04, 0));
    for (const sz of [-1, 1]) parts.push(beam([0.04, y + 0.05, sz * 0.008], [0.05, y + 0.062, sz * 0.018], 0.004, s, FLAT));
    for (const [x, z] of [[-0.02, -0.01], [-0.02, 0.01], [0.02, -0.01], [0.02, 0.01]]) parts.push(cyl(0.005, 0.005, 0.02, 5, m, x, y, z));
    parts.push(cyl(0.007, 0.012, 0.03, 5, s, -0.004, y + 0.048, 0), ball(0.008, m, -0.004, y + 0.086, 0));
    parts.push(box(0.004, 0.03, 0.004, K.goldLeaf, 0.004, y + 0.08, 0.008, FLAT));
  }
  return parts;
}

/**
 * The Albert Memorial: the gilt prince seated under a Gothic canopy on clustered columns of
 * polished granite, gables bright with mosaic, a tiered spire of black and gold up to the cross;
 * the podium with its marble frieze on broad steps, and at the four corners the marble groups
 * of the continents (an elephant, a camel, a bison, a bull). About 0.46 square, 0.85 high.
 */
export function keAlbertMemorial() {
  const g = group();
  const add = (...m) => g.add(...m);
  // The steps and the podium.
  [[0.46, 0], [0.41, 0.012], [0.36, 0.024]].forEach(([w, y]) => add(blk(w, 0.012, w, y ? K.portland : K.portlandShade, 0, y, 0)));
  const PY = 0.036;
  add(blk(0.25, 0.05, 0.25, K.marble, 0, PY, 0));
  add(blk(0.262, 0.008, 0.262, K.portlandShade, 0, PY, 0, FLAT));
  add(blk(0.264, 0.01, 0.264, K.portland, 0, PY + 0.05, 0, FLAT));
  for (let k = 0; k < 4; k++) {
    // The frieze of the podium: a procession of figures in relief, every side its own rhythm.
    const s = sideOf(0, 0, 0.125, k, PY + 0.012);
    for (let i = 0; i < 9; i++) {
      const h = 0.022 + ((i * 7 + k * 3) % 5) * 0.002;
      s.add(blk(0.008, h, 0.004, K.marbleShade, (i - 4) * 0.026 + ((i + k) % 2) * 0.004, 0.004, 0.001, FLAT));
    }
    g.add(s);
  }
  // The four groups on the corners of the lowest step, looking out.
  [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], i) => {
    const c = group(sx * 0.17, 0.012, sz * 0.17, ...continent(i));
    c.rotation.y = Math.atan2(sx, sz) - RIGHT;
    add(c);
  });

  // The canopy: clustered columns at the corners, a pointed arch and a gable on every side.
  const CY = PY + 0.06;
  const H = 0.2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * 0.1;
      const z = sz * 0.1;
      add(blk(0.05, 0.016, 0.05, K.portlandShade, x, CY, z));
      for (const [dx, dz] of [[0.011, 0.011], [-0.011, 0.011], [0.011, -0.011], [-0.011, -0.011]]) add(cyl(0.007, 0.008, H - 0.03, 6, '#d98f8a', x + dx, CY + 0.016, z + dz));
      add(cyl(0.024, 0.018, 0.014, 6, gold(), x, CY + H - 0.014, z));
    }
  }
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.122, k, CY);
    s.add(P(holed(0.27, H + 0.04, 0.016, [[0, 0, 0.15, 0.12, 3]], [[0, H + 0.13]], 6), K.portland, 0, 0, -0.016));
    // The gable's mosaic: a gold field with a blue roundel, and a gilt edge to the arch.
    s.add(P(holed(0.2, 0.004, 0.004, [], [[0, 0.07]]), gold(), 0, H + 0.024, 0.001, FLAT));
    s.add(cyl(0.018, 0.018, 0.004, 10, K.mosaic, 0, H + 0.05, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
    s.add(P(bar([[-0.075, 0.12, 0.002], [-0.058, 0.17, 0.002], [-0.026, 0.198, 0.002], [0, 0.208, 0.002], [0.026, 0.198, 0.002], [0.058, 0.17, 0.002], [0.075, 0.12, 0.002]], 0.004, { sides: 3 }), gold(), 0, 0, 0, FLAT));
    // Pinnacles on the corners.
    for (const x of [-0.13, 0.13]) {
      s.add(blk(0.02, 0.05, 0.02, K.portland, x, H, -0.01));
      s.add(spike(0.014, 0.07, gold(), x, H + 0.05, -0.01));
    }
    g.add(s);
  }
  // The vault: deep blue, starred with gold.
  add(blk(0.226, 0.006, 0.226, K.mosaic, 0, CY + H - 0.002, 0, FLAT));
  for (const [x, z] of [[-0.05, -0.04], [0.04, -0.06], [0.0, 0.03], [-0.06, 0.06], [0.06, 0.05]]) add(box(0.008, 0.002, 0.008, K.goldLeaf, x, CY + H - 0.004, z, FLAT));
  add(blk(0.25, 0.04, 0.25, K.portland, 0, CY + H + 0.004, 0));

  // The prince: seated on a pedestal, the catalogue of the Great Exhibition on his knee. All gold.
  const pr = group(0, CY, 0.0);
  pr.add(blk(0.07, 0.04, 0.06, K.marbleShade, 0, 0, 0));
  pr.add(blk(0.05, 0.022, 0.04, gold(), 0, 0.04, -0.004));
  pr.add(P(frustum(0.05, 0.034, 0.036, 0.024, 0.05), gold(), 0, 0.062, -0.012));
  pr.add(blk(0.044, 0.012, 0.03, gold(), 0, 0.05, 0.022));
  pr.add(blk(0.04, 0.026, 0.01, gold(), 0, 0.03, 0.036));
  pr.add(ball(0.014, gold(), 0, 0.126, -0.01, null, 7, 5));
  pr.add(box(0.026, 0.004, 0.018, gold(), 0.012, 0.066, 0.026, { r: [0.3, 0, 0], noCast: true }));
  add(pr);

  // The spire: two tiers of arcades with gilt angels at the corners, the needle in bands of
  // black and gold, the orb and the cross.
  const SY = CY + H + 0.044;
  add(blk(0.17, 0.06, 0.17, K.night, 0, SY, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.087, k, SY);
    s.add(...skin(0.17, 0.06, bays(4, 0.038, (x) => [[x, 0.006, 0.024, 0.03, 3]]), K.goldLeaf, { t: 0.006, dark: K.night }));
    g.add(s);
  }
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    add(cyl(0.006, 0.01, 0.03, 5, gold(), x * 0.085, SY + 0.06, z * 0.085), ball(0.007, gold(), x * 0.085, SY + 0.098, z * 0.085));
    add(box(0.024, 0.016, 0.003, gold(), x * 0.085, SY + 0.084, z * 0.085, { r: [0, Math.atan2(x, z) + RIGHT, 0.3], noCast: true }));
  }
  add(blk(0.18, 0.008, 0.18, gold(), 0, SY + 0.06, 0, FLAT));
  add(blk(0.11, 0.06, 0.11, K.night, 0, SY + 0.068, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.056, k, SY + 0.068);
    s.add(...skin(0.11, 0.06, bays(2, 0.05, (x) => [[x, 0.006, 0.026, 0.032, 3]]), K.goldLeaf, { t: 0.005, dark: K.night }));
    g.add(s);
  }
  const NY = SY + 0.128;
  // A slim needle: little gilt gables round its foot, bands of gold all the way up.
  add(P(G.cyl(0.003, 0.044, 0.3, 8), K.night, 0, NY + 0.15, 0, { r: [0, Math.PI / 8, 0] }));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.04, k, NY);
    s.add(P(holed(0.05, 0.02, 0.006, [[0, 0.0, 0.02, 0.012, 3]], [[0, 0.05]]), gold(), 0, 0, -0.004, FLAT));
    g.add(s);
  }
  for (const [y, r] of [[0.07, 0.035], [0.13, 0.026], [0.19, 0.018], [0.24, 0.011]]) add(cyl(r, r + 0.003, 0.008, 8, gold(), 0, NY + y, 0, { r: [0, Math.PI / 8, 0] }));
  add(ball(0.011, gold(), 0, NY + 0.305, 0, FLAT, 7, 5));
  add(box(0.006, 0.05, 0.006, gold(), 0, NY + 0.34, 0, FLAT));
  add(box(0.028, 0.006, 0.006, gold(), 0, NY + 0.346, 0, FLAT));
  return g;
}

/** A tower in bands of buff and blue terracotta, `w` square and `h` to the eaves, a pyramid roof. */
function stripedTower(w, h, roof, { open = 2 } = {}) {
  const parts = [];
  let y = 0;
  let i = 0;
  const top = h - 0.07;
  while (y < top - 0.001) {
    const blue = i % 2 === 1;
    const bh = Math.min(blue ? 0.012 : 0.03, top - y);
    parts.push(blk(blue ? w + 0.006 : w, bh, blue ? w + 0.006 : w, blue ? K.nhmBlue : K.nhm, 0, y, 0));
    y += bh;
    i++;
  }
  // The belfry: arched openings on every side, a cornice, the pyramid and its finial.
  parts.push(blk(w - 0.006, 0.07, w - 0.006, K.night, 0, top, 0, FLAT));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, w / 2, k, top);
    s.add(...skin(w, 0.07, bays(open, w / (open + 0.6), (x) => [[x, 0.008, mm(w / (open + 1.4)), 0.034, 1]]), K.nhm, { t: 0.006, dark: K.night }));
    parts.push(s);
  }
  parts.push(blk(w + 0.016, 0.01, w + 0.016, K.nhmBlue, 0, h, 0));
  parts.push(P(G.cone(mm((w + 0.01) * 0.71), mm(roof), 4), K.slate || '#5b6f8f', 0, h + 0.01 + roof / 2, 0, { r: [0, Math.PI / 4, 0] }));
  parts.push(ball(0.008, gold(), 0, h + 0.012 + roof, 0, FLAT));
  return parts;
}

/**
 * The Natural History Museum: a Romanesque front in bands of buff and blue terracotta, the
 * great round-arched door between two tall striped towers, wings of arched windows and a
 * pavilion with a pyramid roof at either end. Through the door the hall, and in it the long
 * skeleton of a sauropod whose head comes out through the arch to look at the visitors; a boy
 * on the steps points up at it. About 0.86 wide, 0.26 deep, 0.68 high.
 */
export function keNHM() {
  const g = group();
  const add = (...m) => g.add(...m);
  const D = 0.22;
  const FZ = D / 2;
  // The wings: two storeys of arched windows, blue string courses, slate roofs.
  for (const sx of [-1, 1]) {
    const cx = sx * 0.265;
    const W = 0.2;
    add(blk(W - 0.02, 0.2, D - 0.05, K.nhmShade, cx, 0, -0.02));
    const f = group(cx, 0, FZ - 0.01);
    f.add(...skin(W, 0.2, bays(4, 0.046, (x) => [[x, 0.03, 0.026, 0.036, 1], [x, 0.112, 0.022, 0.034, 1]]), K.nhm, { t: 0.008 }));
    for (const y of [0.0, 0.094, 0.186]) f.add(box(W, 0.01, 0.008, K.nhmBlue, 0, y + 0.005, 0.002));
    add(f);
    add(P(ridgeRoof(D - 0.01, W, 0.07), '#5b6f8f', cx, 0.2, -0.01, { r: [0, RIGHT, 0] }));
    // The end pavilion.
    const px = sx * 0.39;
    add(blk(0.07, 0.27, D - 0.01, K.nhmShade, px, 0, 0));
    add(blk(0.09, 0.27, 0.012, K.nhmShade, px, 0, -D / 2 - 0.004));
    const pf = group(px, 0, FZ + 0.01);
    pf.add(...skin(0.09, 0.27, [[0, 0.03, 0.03, 0.05, 1], [0, 0.13, 0.026, 0.04, 1], [0, 0.21, 0.02, 0, 2]], K.nhm, { t: 0.008 }));
    for (const y of [0.0, 0.11, 0.2, 0.262]) pf.add(box(0.096, 0.012, 0.01, K.nhmBlue, 0, y + 0.006, 0.002));
    add(pf);
    const ps = sideOf(px, 0, 0.045, sx > 0 ? 1 : 3);
    ps.add(...skin(D + 0.02, 0.27, bays(3, 0.07, (x) => [[x, 0.03, 0.026, 0.05, 1], [x, 0.13, 0.022, 0.04, 1]]), K.nhm, { t: 0.008 }));
    for (const y of [0.0, 0.11, 0.2, 0.262]) ps.add(box(D + 0.026, 0.012, 0.01, K.nhmBlue, 0, y + 0.006, 0.002));
    add(ps);
    add(P(squareDome(0.1, D + 0.03, [[1, 0], [0.8, 0.05], [0.4, 0.1], [0, 0.12]]), '#5b6f8f', px, 0.27, 0));
    add(ball(0.007, gold(), px, 0.395, 0, FLAT));
    // The twin towers beside the door.
    const tower = group(sx * 0.13, 0, FZ - 0.03, ...stripedTower(0.075, 0.5, 0.15));
    add(tower);
  }

  // The middle: the porch with its great arch, a gable, and the hall seen through the door.
  const MW = 0.17;
  const MH = 0.28;
  const front = group(0, 0, FZ + 0.03);
  front.add(P(holed(MW, MH, 0.03, [[0, 0.0, 0.1, 0.1, 1]], [[MW / 2, MH], [0, MH + 0.07]], 8), K.nhm, 0, 0, -0.03));
  // The orders of the arch, in blue and buff, stepping in.
  const arc = (r, y0) => Array.from({ length: 9 }, (_, i) => {
    const a = Math.PI * (i / 8);
    return [mm(Math.cos(a) * r), mm(y0 + Math.sin(a) * r), 0.003];
  });
  front.add(P(bar([[0.062, 0, 0.003], ...arc(0.062, 0.1), [-0.062, 0, 0.003]], 0.006, { sides: 4 }), K.nhmBlue, 0, 0, 0, FLAT));
  front.add(P(bar([[0.074, 0, 0.002], ...arc(0.074, 0.1), [-0.074, 0, 0.002]], 0.005, { sides: 4 }), K.nhm, 0, 0, 0.002, FLAT));
  for (const y of [0.19, 0.27]) front.add(box(MW + 0.004, 0.01, 0.008, K.nhmBlue, 0, y, 0.0));
  front.add(...[-0.05, -0.017, 0.017, 0.05].map((x) => box(0.016, 0.03, 0.004, K.night, x, 0.225, -0.001, FLAT)));
  front.add(P(G.cyl(0.004, 0.012, 0.05, 5), K.nhmShade, 0, MH + 0.095, -0.012));
  front.add(ball(0.009, K.nhmShade, 0, MH + 0.128, -0.012));
  add(front);
  // The hall: dark walls, a floor, and the skeleton.
  add(box(MW - 0.02, 0.004, 0.18, '#c9b28a', 0, 0.002, -0.01, FLAT));
  add(box(MW - 0.02, MH - 0.02, 0.006, '#4a3a48', 0, (MH - 0.02) / 2, -0.1));
  for (const sx of [-1, 1]) {
    add(box(0.006, MH - 0.02, 0.2, '#5a4858', sx * (MW / 2 - 0.013), (MH - 0.02) / 2, 0.0));
    add(blk(0.01, MH, D + 0.02, K.nhmShade, sx * (MW / 2 - 0.005), 0, -0.01));
  }
  add(box(MW - 0.02, 0.006, 0.2, '#5a4858', 0, MH - 0.02, 0.0));
  add(blk(MW, MH, 0.012, K.nhmShade, 0, 0, -D / 2 - 0.004));
  add(P(ridgeRoof(MW + 0.01, D + 0.03, 0.08), '#5b6f8f', 0, MH, -0.005));
  const B = K.bone;
  const spine = [[-0.06, 0.03, -0.09], [-0.045, 0.06, -0.08], [-0.02, 0.085, -0.06], [0.0, 0.09, -0.035], [0.01, 0.1, -0.005], [0.012, 0.12, 0.04], [0.01, 0.126, 0.1], [0.004, 0.112, 0.155]];
  add(P(bar(spine, 0.0045, { sides: 4, seg: 24 }), B, 0, 0, 0, FLAT));
  add(P(bar([[-0.06, 0.03, -0.09], [-0.068, 0.012, -0.075], [-0.062, 0.004, -0.05]], 0.003, { sides: 3 }), B, 0, 0, 0, FLAT));
  for (let i = 0; i < 5; i++) {
    const t = -0.068 + i * 0.012;
    const yb = 0.084 + i * 0.002;
    add(P(bar([[-0.016, yb, t], [-0.03, yb - 0.025, t + 0.004], [-0.012, yb - 0.045, t + 0.006], [0.004, yb - 0.04, t + 0.006], [0.016, yb - 0.022, t + 0.004], [0.004, yb, t]], 0.0022, { sides: 3 }), B, 0, 0, 0, FLAT));
  }
  for (const [x, z] of [[-0.03, -0.07], [0.0, -0.07], [-0.02, -0.025], [0.012, -0.03]]) add(P(bar([[x, 0.07, z], [x + 0.002, 0.035, z + 0.004], [x, 0.004, z]], 0.0035, { sides: 3 }), B, 0, 0, 0, FLAT));
  add(box(0.018, 0.014, 0.03, B, 0.004, 0.104, 0.17, { r: [0.45, 0, 0] }));
  add(box(0.014, 0.004, 0.022, B, 0.004, 0.092, 0.176, { r: [0.7, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) add(box(0.004, 0.005, 0.005, K.night, 0.004 + sx * 0.008, 0.11, 0.166, FLAT));
  // Steps, railings, and the boy pointing up at the head.
  for (let k = 0; k < 3; k++) add(blk(MW + 0.06 - k * 0.02, 0.006, 0.05 - k * 0.012, K.portlandShade, 0, k * 0.006, FZ + 0.06 - k * 0.006, FLAT));
  const boy = group(0.075, 0.0, FZ + 0.1, ...personParts(K.red, { head: SKIN[1] }));
  boy.scale.setScalar(0.7);
  boy.add(beam([0.02, 0.1, 0], [0.03, 0.16, -0.02], 0.012, K.red, FLAT));
  boy.rotation.y = Math.PI + 0.9;
  add(boy);
  return g;
}

// ================================================================ R: Hyde Park Corner

/**
 * A horse, nose toward +x, hooves on y = 0, about 0.12 long: barrel, chest, arched neck, a long
 * head, four legs, the tail. `rear` lifts the forehand (the front legs paw the air).
 */
function horseParts(coat, { x = 0, z = 0, y = 0, rear = 0, mane = null, legs = coat, stride = 0 } = {}) {
  const m = mane || coat;
  const lift = rear * 0.05;
  const parts = [
    P(G.sph(1, 8, 6), coat, x, y + 0.064 + lift * 0.4, z, { s: [0.045, 0.024, 0.02], r: [0, 0, rear * 0.45] }),
    ball(0.021, coat, x + 0.03, y + 0.07 + lift, z, null, 7, 5),
    ball(0.019, coat, x - 0.03, y + 0.066, z, null, 7, 5),
    beam([x + 0.034, y + 0.074 + lift, z], [x + 0.056, y + 0.11 + lift * 1.3, z], 0.022, coat, {}),
    beam([x + 0.03, y + 0.086 + lift, z], [x + 0.05, y + 0.122 + lift * 1.3, z], 0.006, m),
    box(0.036, 0.016, 0.015, coat, x + 0.07, y + 0.108 + lift * 1.3, z, { r: [0, 0, -0.7] }),
    box(0.004, 0.012, 0.004, coat, x + 0.058, y + 0.13 + lift * 1.3, z + 0.005, FLAT),
    box(0.004, 0.012, 0.004, coat, x + 0.058, y + 0.13 + lift * 1.3, z - 0.005, FLAT),
    beam([x - 0.046, y + 0.074, z], [x - 0.062, y + 0.034, z], 0.008, m),
  ];
  for (const sz of [-1, 1]) {
    const k = sz * stride;
    parts.push(beam([x - 0.03, y + 0.058, z + sz * 0.009], [x - 0.032 - k * 0.012, y + 0.002, z + sz * 0.009], 0.009, legs));
    if (rear > 0.3) {
      parts.push(beam([x + 0.032, y + 0.06 + lift, z + sz * 0.009], [x + 0.054, y + 0.05 + lift + sz * 0.008, z + sz * 0.009], 0.008, legs));
      parts.push(beam([x + 0.054, y + 0.05 + lift + sz * 0.008, z + sz * 0.009], [x + 0.058, y + 0.024 + lift + sz * 0.01, z + sz * 0.009], 0.007, legs));
    } else {
      parts.push(beam([x + 0.03, y + 0.058, z + sz * 0.009], [x + 0.032 + k * 0.012, y + 0.002, z + sz * 0.009], 0.009, legs));
    }
  }
  return parts;
}

/**
 * Wellington Arch: a Corinthian arch of Portland stone, the passage through it tall enough for a
 * rider with his sword up; paired columns on both fronts, an entablature, an attic with panels,
 * and on top the great bronze quadriga: four horses rearing abreast, the chariot with its boy
 * driver, and Peace with her wings spread coming down on it, a gilt wreath held out. The passage
 * runs along z. About 0.42 x 0.24, the wreath at about 0.78.
 */
export function keWellingtonArch() {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = K.portland;
  const SH = K.portlandShade;
  const W = 0.4;
  const D = 0.16;
  // Plinth and the body with the passage.
  add(blk(W + 0.04, 0.014, D + 0.08, SH, 0, 0, 0));
  add(blk(W + 0.02, 0.01, D + 0.06, S, 0, 0.014, 0, FLAT));
  const Y0 = 0.024;
  add(P(archWall(W, 0, 0.29, D, [[0, 0.075, 0.2]]), S, 0, Y0, 0));
  // The ends: pilasters at the corners, a tall panel with a bronze wreath between them.
  for (const sx of [-1, 1]) {
    const e = sideOf(0, 0, W / 2, sx > 0 ? 1 : 3, Y0);
    for (const x of [-0.06, 0.06]) e.add(blk(0.022, 0.26, 0.008, S, x, 0.0, 0.004));
    e.add(box(0.07, 0.15, 0.004, SH, 0, 0.11, 0.002, FLAT));
    e.add(P(G.tor(0.02, 0.005, 3, 10), K.bronze, 0, 0.225, 0.005, FLAT));
    e.add(box(0.1, 0.01, 0.008, SH, 0, 0.2, 0.004, FLAT));
    g.add(e);
  }
  for (const sz of [-1, 1]) {
    const fz = sz * (D / 2);
    // Paired columns either side of the arch, on pedestals.
    for (const x of [-0.165, -0.115, 0.115, 0.165]) {
      add(blk(0.034, 0.04, 0.034, S, x, Y0, fz + sz * 0.02));
      add(column(0.22, 0.013, S, { x, y: Y0 + 0.04, z: fz + sz * 0.02, seg: 8 }));
      add(box(0.03, 0.012, 0.03, SH, x, Y0 + 0.256, fz + sz * 0.02, FLAT));
    }
    // The keystone, the spandrels with a wreath in each, the impost band.
    add(box(0.024, 0.036, 0.012, SH, 0, Y0 + 0.268, fz + sz * 0.004));
    for (const x of [-0.07, 0.07]) add(P(G.tor(0.016, 0.004, 3, 10), K.bronze, x, Y0 + 0.248, fz + sz * 0.004, FLAT));
    add(box(W, 0.008, 0.006, SH, 0, Y0 + 0.2, fz + sz * 0.003, FLAT));
    for (const x of [-0.14, 0.14]) add(box(0.046, 0.08, 0.004, SH, x, Y0 + 0.11, fz + sz * 0.002, FLAT));
  }
  // The entablature over the columns (it breaks forward over each pair), the attic.
  const EY = Y0 + 0.29;
  add(blk(W + 0.02, 0.03, D + 0.012, S, 0, EY - 0.024, 0));
  for (const sz of [-1, 1]) for (const x of [-0.14, 0.14]) add(blk(0.092, 0.034, 0.03, S, x, EY - 0.028, sz * (D / 2 + 0.014)));
  add(...cornice(W + 0.02, D + 0.012, EY + 0.006, SH, { steps: 2, out: 0.01, h: 0.008 }));
  add(blk(W - 0.06, 0.07, D - 0.02, S, 0, EY + 0.022, 0));
  for (const sz of [-1, 1]) {
    for (const x of [-0.1, 0, 0.1]) add(box(0.07, 0.04, 0.004, SH, x, EY + 0.057, sz * ((D - 0.02) / 2 + 0.001), FLAT));
  }
  add(blk(W - 0.05, 0.01, D - 0.01, SH, 0, EY + 0.092, 0));

  // The quadriga: a plinth, four horses abreast rearing toward +z, the chariot, the driver, Peace.
  const QY = EY + 0.102;
  add(blk(0.24, 0.024, 0.13, SH, 0, QY, 0));
  const Q = group(0, QY + 0.024, -0.02);
  Q.scale.setScalar(1.25);
  [-0.069, -0.023, 0.023, 0.069].forEach((x, i) => {
    const h = group(x, 0, 0.012, ...horseParts(K.bronze, { rear: 0.55 + (i % 2) * 0.25, mane: K.bronzeDark, legs: K.bronzeDark }));
    h.rotation.y = -RIGHT + (x > 0 ? -0.12 : 0.12) * (Math.abs(x) > 0.05 ? 1 : 0.4);
    Q.add(h);
  });
  // The chariot behind them: a curved box on two wheels.
  Q.add(P(turned([[0.0, 0], [0.04, 0], [0.042, 0.03], [0.036, 0.05]], 8, Math.PI, RIGHT), K.bronze, 0, 0.02, -0.05, FLAT));
  for (const sx of [-1, 1]) Q.add(P(G.tor(0.022, 0.004, 3, 10), K.bronzeDark, sx * 0.044, 0.024, -0.05, { r: [0, RIGHT, 0], noCast: true }));
  // The boy driving, reins in hand.
  Q.add(cyl(0.008, 0.012, 0.04, 5, K.bronze, 0, 0.05, -0.04), ball(0.009, K.bronze, 0, 0.1, -0.04));
  Q.add(beam([0, 0.08, -0.03], [0, 0.09, 0.02], 0.004, K.bronzeDark));
  // Peace, winged, alighting on the chariot with the wreath held high.
  const peace = group(0, 0.09, -0.07);
  peace.add(P(G.cone(0.03, 0.11, 7), K.bronze, 0, 0.055, 0, { r: [0.15, 0, 0] }));
  peace.add(cyl(0.009, 0.012, 0.04, 6, K.bronze, 0, 0.09, 0.008));
  peace.add(ball(0.012, K.bronze, 0, 0.142, 0.01, null, 7, 5));
  for (const sx of [-1, 1]) {
    peace.add(box(0.06, 0.03, 0.004, K.bronzeDark, sx * 0.038, 0.13, -0.008, { r: [0.2, sx * 0.35, sx * -0.55] }));
    peace.add(box(0.04, 0.018, 0.004, K.bronze, sx * 0.03, 0.115, -0.004, { r: [0.2, sx * 0.35, sx * -0.3] }));
  }
  peace.add(beam([0.008, 0.12, 0.01], [0.028, 0.19, 0.03], 0.007, K.bronze));
  peace.add(P(G.tor(0.014, 0.004, 3, 10), gold(), 0.03, 0.2, 0.032, { r: [0.4, 0, 0], noCast: true }));
  Q.add(peace);
  add(Q);
  return g;
}

/** A rider in the saddle of a horse from `horseParts` (nose +x): legs astride, body, head, hat. */
function riderParts(coat, { x = 0, z = 0, y = 0, head = SKIN[0], hat = K.black, plume = null, cuirass = null, sword = false, bicorne = false } = {}) {
  const parts = [
    box(0.02, 0.026, 0.044, K.white, x - 0.004, y + 0.086, z),
    ...[-1, 1].map((s) => beam([x - 0.002, y + 0.09, z + s * 0.02], [x + 0.008, y + 0.05, z + s * 0.024], 0.008, K.black)),
    cyl(0.013, 0.016, 0.048, 6, coat, x - 0.004, y + 0.094, z),
    ball(0.013, head, x - 0.002, y + 0.155, z, null, 7, 5),
  ];
  if (cuirass) parts.push(cyl(0.017, 0.0175, 0.022, 6, cuirass, x - 0.004, y + 0.11, z));
  if (bicorne) parts.push(box(0.012, 0.014, 0.04, hat, x - 0.002, y + 0.17, z, { r: [0.2, 0, 0] }));
  else {
    parts.push(cyl(0.012, 0.014, 0.018, 6, hat, x - 0.002, y + 0.162, z));
    if (plume) parts.push(beam([x - 0.002, y + 0.18, z], [x - 0.016, y + 0.16, z], 0.007, plume));
  }
  if (sword) parts.push(beam([x + 0.004, y + 0.12, z + 0.016], [x + 0.03, y + 0.21, z + 0.02], 0.0035, '#e8eef6'));
  return parts;
}

/**
 * The Duke of Wellington on his horse, in bronze on a granite plinth, with a soldier of four of
 * his regiments standing guard at its corners: a Grenadier, a Highlander, a Welsh Fusilier and
 * an Inniskilling dragoon. About 0.2 x 0.12, 0.36 high. The Duke looks toward Apsley House.
 */
export function keDukeStatue() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.2, 0.012, 0.13, K.portlandShade, 0, 0, 0));
  add(blk(0.16, 0.12, 0.08, '#b9a6a6', 0, 0.012, 0));
  add(blk(0.17, 0.012, 0.09, '#a99595', 0, 0.132, 0));
  add(box(0.1, 0.05, 0.004, K.bronzeDark, 0, 0.07, 0.041, FLAT));
  add(group(0, 0.144, 0, ...horseParts(K.bronze, { mane: K.bronzeDark, stride: 0.6 }), ...riderParts(K.bronze, { head: K.bronze, hat: K.bronzeDark, bicorne: true })));
  [[-1, 1, '#d9262c'], [1, 1, '#2f4f8f'], [1, -1, '#3f8a72'], [-1, -1, '#d9262c']].forEach(([sx, sz], i) => {
    const s = group(sx * 0.09, 0.012, sz * 0.055, ...personParts(K.bronze, { head: K.bronze, hat: i === 0 ? K.bronzeDark : null }));
    s.scale.setScalar(0.55);
    if (i === 0) s.add(cyl(0.03, 0.03, 0.05, 6, K.bronzeDark, 0, 0.17, 0));
    if (i === 1) s.add(cyl(0.034, 0.04, 0.02, 6, K.bronzeDark, 0, 0.03, 0));
    g.add(s);
  });
  return g;
}

/**
 * Apsley House, Number One London: three storeys of honey stone with sash windows, a portico of
 * four Corinthian columns under a pediment, area railings, a flag on the roof. On the doorstep a
 * footman has put out a pair of polished boots. About 0.36 x 0.22, 0.4 high to the flag.
 */
export function keApsleyHouse() {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = '#ecd3a0';
  const SH = '#d6b77f';
  const W = 0.36;
  const D = 0.2;
  const H = 0.27;
  add(blk(W + 0.02, 0.016, D + 0.02, SH, 0, 0, 0));
  add(blk(W - 0.03, H, D - 0.03, SH, 0, 0.016, 0));
  for (let k = 0; k < 4; k++) {
    const len = k % 2 ? D : W;
    const s = sideOf(0, 0, (k % 2 ? W : D) / 2, k, 0.016);
    const cols = k % 2 ? 3 : 5;
    s.add(...skin(len, H, bays(cols, (len - 0.06) / (cols - 1), (x) => [[x, 0.03, 0.03, 0.05, 0], [x, 0.12, 0.03, 0.05, 0], [x, 0.205, 0.026, 0.03, 0]]), S, { t: 0.008 }));
    for (const y of [0.1, 0.19]) s.add(box(len + 0.004, 0.008, 0.008, SH, 0, y, 0.002));
    // White sashes in the windows.
    for (let i = 0; i < cols; i++) {
      const x = mm((i - (cols - 1) / 2) * ((len - 0.06) / (cols - 1)));
      for (const y of [0.055, 0.145]) s.add(box(0.03, 0.003, 0.003, K.white, x, y, -0.004, FLAT));
    }
    g.add(s);
  }
  add(...cornice(W, D, H + 0.016, SH, { steps: 2, out: 0.008, h: 0.008 }));
  add(blk(W - 0.01, 0.02, D - 0.01, S, 0, H + 0.032, 0));
  for (let i = 0; i < 11; i++) add(blk(0.006, 0.014, 0.006, K.cream, (i - 5) * 0.032, H + 0.052, D / 2 - 0.006, FLAT));
  add(box(W - 0.02, 0.005, 0.008, K.cream, 0, H + 0.068, D / 2 - 0.006, FLAT));
  add(P(frustum(W - 0.04, D - 0.04, W - 0.16, 0.02, 0.05), '#7d8eaa', 0, H + 0.052, 0));
  // The portico.
  const PZ = D / 2;
  add(blk(0.2, 0.024, 0.09, S, 0, 0, PZ + 0.04));
  for (let k = 0; k < 3; k++) add(blk(0.12, 0.008, 0.02, SH, 0, k * 0.008, PZ + 0.094 - k * 0.012, FLAT));
  for (const x of [-0.075, -0.025, 0.025, 0.075]) add(column(0.2, 0.011, K.cream, { x, y: 0.024, z: PZ + 0.07, seg: 8 }));
  add(blk(0.2, 0.024, 0.09, S, 0, 0.224, PZ + 0.04));
  add(P(holed(0.2, 0.004, 0.08, [], [[0, 0.05]]), K.cream, 0, 0.248, PZ + 0.002));
  add(P(holed(0.2, 0.004, 0.004, [], [[0, 0.05]]), SH, 0, 0.252, PZ + 0.083, FLAT));
  add(box(0.05, 0.08, 0.004, K.door, 0, 0.064, PZ + 0.001, FLAT));
  // The boots, set out on the step.
  for (const x of [-0.008, 0.008]) {
    add(blk(0.009, 0.026, 0.01, K.black, x, 0.024, PZ + 0.03));
    add(blk(0.009, 0.006, 0.018, K.black, x, 0.024, PZ + 0.036, FLAT));
  }
  // Area railings and lamps.
  for (const sx of [-1, 1]) {
    add(...Array.from({ length: 8 }, (_, i) => blk(0.003, 0.04, 0.003, K.black, sx * (0.11 + i * 0.01), 0.016, PZ + 0.03, FLAT)));
    add(box(0.075, 0.004, 0.004, K.black, sx * 0.145, 0.054, PZ + 0.03, FLAT));
    add(cyl(0.003, 0.003, 0.06, 4, K.black, sx * 0.11, 0.016, PZ + 0.03, FLAT), ball(0.008, lit(), sx * 0.11, 0.084, PZ + 0.03, FLAT));
  }
  // The flag on the roof.
  add(cyl(0.003, 0.003, 0.1, 4, K.white, 0, H + 0.1, 0, FLAT));
  const flag = live(group(0, H + 0.19, 0));
  flag.add(box(0.05, 0.03, 0.003, K.blue, 0.026, 0, 0, FLAT));
  for (const sg of [-1, 1]) flag.add(box(0.056, 0.005, 0.0035, K.white, 0.026, 0, 0, { r: [0, 0, sg * 0.54], noCast: true }), box(0.054, 0.0022, 0.004, K.red, 0.026, 0, 0, { r: [0, 0, sg * 0.54], noCast: true }));
  flag.add(box(0.05, 0.009, 0.0045, K.white, 0.026, 0, 0, FLAT), box(0.012, 0.03, 0.0045, K.white, 0.026, 0, 0, FLAT));
  flag.add(box(0.05, 0.005, 0.005, K.red, 0.026, 0, 0, FLAT), box(0.007, 0.03, 0.005, K.red, 0.026, 0, 0, FLAT));
  add(flag);
  g.userData.tick = (env) => {
    flag.rotation.y = Math.sin(env.t * 1.6) * 0.25;
  };
  return g;
}

/** A shop-window display: kind 0..6, standing on y = 0 at x in a window about 0.05 wide. */
function display(kind, x, y, z) {
  const parts = [];
  const at = (m) => parts.push(m);
  if (kind === 0) {
    // A teddy bear as big as the window.
    at(ball(0.016, '#c98d5a', x, y + 0.016, z)); at(ball(0.011, '#c98d5a', x, y + 0.04, z));
    for (const s of [-1, 1]) at(ball(0.005, '#a86f40', x + s * 0.009, y + 0.05, z));
    at(box(0.012, 0.004, 0.004, K.red, x, y + 0.03, z + 0.008, FLAT));
  } else if (kind === 1) {
    // Hats on stands of three heights.
    [[-0.016, 0.02, K.red], [0, 0.03, '#2fa3c0'], [0.016, 0.024, '#ffd24d']].forEach(([dx, h, c]) => {
      at(cyl(0.002, 0.002, h, 4, K.goldLeaf, x + dx, y, z, FLAT));
      at(cyl(0.01, 0.01, 0.003, 8, c, x + dx, y + h, z, FLAT)); at(cyl(0.006, 0.006, 0.008, 8, c, x + dx, y + h + 0.002, z, FLAT));
    });
  } else if (kind === 2) {
    // A tiered cake.
    [[0.016, 0], [0.012, 0.012], [0.008, 0.022]].forEach(([r, h]) => at(cyl(r, r, 0.01, 8, '#fff1f4', x, y + h, z)));
    at(ball(0.004, K.red, x, y + 0.036, z, FLAT));
  } else if (kind === 3) {
    // A mannequin in a red gown.
    at(P(G.cone(0.014, 0.04, 7), '#c8213a', x, y + 0.02, z)); at(ball(0.006, K.white, x, y + 0.046, z, FLAT));
  } else if (kind === 4) {
    // A pyramid of gift boxes, green and gold.
    [[-0.01, 0, K.green], [0.01, 0, K.goldLeaf], [0, 0.014, K.red], [0, 0.026, K.green]].forEach(([dx, h, c]) => at(blk(0.014, 0.012, 0.012, c, x + dx, y + h, z, FLAT)));
  } else if (kind === 5) {
    // A rocking horse.
    at(P(G.tor(0.016, 0.002, 3, 8, Math.PI), K.woodDark, x, y + 0.016, z, { r: [0, 0, Math.PI], noCast: true }));
    at(box(0.026, 0.01, 0.008, K.white, x, y + 0.022, z, FLAT)); at(box(0.008, 0.014, 0.006, K.white, x + 0.012, y + 0.03, z, FLAT));
    at(box(0.004, 0.012, 0.007, K.red, x - 0.004, y + 0.03, z, FLAT));
  } else {
    // A grand piano, lid up.
    at(blk(0.03, 0.01, 0.02, K.black, x, y + 0.01, z, FLAT));
    at(box(0.028, 0.002, 0.018, K.black, x, y + 0.03, z - 0.004, { r: [0.6, 0, 0], noCast: true }));
    for (const dx of [-0.012, 0.012]) at(blk(0.003, 0.01, 0.003, K.black, x + dx, y, z, FLAT));
  }
  return parts;
}

/**
 * A grand department store in the manner of Knightsbridge: five storeys of salmon terracotta
 * with cream bands, a green copper dome over the middle of the front, green awnings edged in
 * gold over windows that each show something else (a teddy bear, hats, a cake, a gown, gifts, a
 * rocking horse, a piano), little lights along the cornices, and a doorman in a green greatcoat
 * and top hat at the door. Dressed on its front (+z) and on its +x side, a street corner.
 * About 0.56 x 0.38, 0.62 high to the finial.
 */
export function keStore() {
  const g = group();
  const add = (...m) => g.add(...m);
  const T = '#e48e6c';
  const TS = '#c9714f';
  const CR = K.cream;
  const W = 0.56;
  const D = 0.38;
  const H = 0.36;
  const GF = 0.1;
  add(blk(W - 0.03, H, D - 0.03, TS, 0, 0, 0));
  const bulbs = glow('#fff1c0', '#ffd36a', 0.8);
  let item = 0;
  for (const [k, len] of [[0, W], [1, D], [2, W], [3, D]]) {
    const s = sideOf(0, 0, (k % 2 ? W : D) / 2, k);
    const dressed = k < 2;
    const n = Math.round(len / 0.08);
    const pitch = (len - 0.06) / (n - 1);
    // Upper storeys.
    s.add(...skin(len, H - GF, bays(n, pitch, (x) => [[x, 0.02, 0.03, 0.04, 0], [x, 0.09, 0.03, 0.04, 0], [x, 0.16, 0.028, 0.04, 1], [x, 0.225, 0.024, 0.02, 0]]), T, { y: GF, t: 0.008 }));
    for (const y of [GF + 0.075, GF + 0.145]) s.add(box(len + 0.004, 0.007, 0.008, CR, 0, y, 0.002));
    if (dressed) {
      // The shop windows: a dark frame, the glass lit from inside, a display in each.
      s.add(blk(len, GF, 0.008, K.greenDark, 0, 0, -0.004));
      for (let i = 0; i < n; i++) {
        const x = mm((i - (n - 1) / 2) * pitch);
        const door = k === 0 && i === Math.floor(n / 2);
        if (door) {
          s.add(box(0.05, 0.075, 0.004, '#6a4a2a', x, 0.0375, 0.001, FLAT));
          s.add(box(0.05, 0.004, 0.004, K.goldLeaf, x, 0.078, 0.002, FLAT));
          continue;
        }
        s.add(box(0.058, 0.064, 0.003, glow('#fff3d6', '#ffcf7a', 0.35), x, 0.044, 0.001, FLAT));
        for (const p of display(item++ % 7, x, 0.016, 0.006)) s.add(p);
        s.add(box(0.064, 0.004, 0.004, K.goldLeaf, x, 0.08, 0.004, FLAT));
        // The awning: green, a gold valance.
        s.add(box(0.066, 0.004, 0.04, K.green, x, 0.088, 0.024, { r: [0.42, 0, 0] }));
        s.add(box(0.066, 0.008, 0.003, K.goldLeaf, x, 0.079, 0.042, FLAT));
      }
      // Lights along the cornices.
      for (const y of [GF, H - 0.004]) for (let i = 0; i < n * 2; i++) s.add(box(0.005, 0.005, 0.005, bulbs, mm(-len / 2 + 0.02 + (i * (len - 0.04)) / (n * 2 - 1)), y, 0.006, FLAT));
    } else {
      s.add(...skin(len, GF, bays(n, pitch, (x) => [[x, 0.0, 0.04, 0.07, 0]]), TS, { t: 0.008 }));
    }
    s.add(box(len + 0.004, 0.012, 0.01, CR, 0, GF, 0.003));
    g.add(s);
  }
  add(...cornice(W, D, H, CR, { steps: 2, out: 0.008, h: 0.008 }));
  add(blk(W - 0.02, 0.03, D - 0.02, TS, 0, H + 0.016, 0));
  add(P(frustum(W - 0.04, D - 0.04, W - 0.16, D - 0.16, 0.07), '#6a7d9c', 0, H + 0.016, 0));
  // On the roof: dormers along the dressed sides, chimney stacks, a glass lantern over the hall.
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.09;
    if (Math.abs(x) < 0.1) continue;
    add(blk(0.03, 0.03, 0.03, T, x, H + 0.03, D / 2 - 0.04), P(ridgeRoof(0.036, 0.034, 0.018), '#6a7d9c', x, H + 0.06, D / 2 - 0.04));
    add(box(0.016, 0.016, 0.003, K.window, x, H + 0.045, D / 2 - 0.024, FLAT));
  }
  for (const z of [-0.08, 0.04]) {
    add(blk(0.03, 0.03, 0.03, T, W / 2 - 0.04, H + 0.03, z), P(ridgeRoof(0.034, 0.036, 0.018), '#6a7d9c', W / 2 - 0.04, H + 0.06, z, { r: [0, RIGHT, 0] }));
    add(box(0.003, 0.016, 0.016, K.window, W / 2 - 0.024, H + 0.045, z, FLAT));
  }
  for (const [x, z] of [[-0.2, -0.12], [0.08, -0.13], [-0.2, 0.06]]) {
    add(blk(0.04, 0.05, 0.022, TS, x, H + 0.03, z));
    for (const dx of [-0.012, 0, 0.012]) add(cyl(0.004, 0.004, 0.012, 5, '#c9714f', x + dx, H + 0.08, z, FLAT));
  }
  add(P(ridgeRoof(0.12, 0.1, 0.04), glow(K.glass, '#bfefff', 0.2), 0.08, H + 0.086, -0.04, { r: [0, RIGHT, 0] }));
  add(blk(0.126, 0.004, 0.106, K.greenDark, 0.08, H + 0.084, -0.04, FLAT));
  // Turrets on the dressed corner and the far ends of the front.
  for (const [x, z] of [[W / 2, D / 2], [-W / 2, D / 2], [W / 2, -D / 2]]) {
    add(cyl(0.03, 0.03, 0.05, 8, T, x - Math.sign(x) * 0.02, H, z - Math.sign(z) * 0.02));
    add(P(turned([[0.034, 0], [0.032, 0.02], [0.02, 0.04], [0.004, 0.056], [0, 0.06]], 8), K.greenLight, x - Math.sign(x) * 0.02, H + 0.05, z - Math.sign(z) * 0.02));
    add(ball(0.005, gold(), x - Math.sign(x) * 0.02, H + 0.112, z - Math.sign(z) * 0.02, FLAT));
  }
  // The dome over the middle of the front: a drum with round windows, the copper dome, a lantern.
  const DZ = D / 2 - 0.08;
  add(blk(0.16, 0.05, 0.1, T, 0, H + 0.016, DZ));
  add(P(holed(0.16, 0.05, 0.008, [[0, 0.01, 0.026, 0, 2], [-0.05, 0.01, 0.02, 0, 2], [0.05, 0.01, 0.02, 0, 2]]), CR, 0, H + 0.016, DZ + 0.05));
  add(cyl(0.065, 0.07, 0.05, 12, T, 0, H + 0.066, DZ));
  add(cyl(0.072, 0.072, 0.008, 12, CR, 0, H + 0.116, DZ));
  add(P(turned([[0.07, 0], [0.068, 0.025], [0.056, 0.055], [0.034, 0.08], [0.012, 0.092], [0, 0.094]], 12), K.greenLight, 0, H + 0.124, DZ));
  for (let i = 0; i < 8; i++) add(P(bar([[0, 0.0, 0.071], [0, 0.025, 0.069], [0, 0.055, 0.057], [0, 0.08, 0.035]], 0.003, { sides: 3 }), K.goldLeaf, 0, H + 0.124, DZ, { r: [0, (i / 8) * TAU, 0], noCast: true }));
  add(cyl(0.014, 0.016, 0.03, 6, CR, 0, H + 0.214, DZ), ball(0.008, gold(), 0, H + 0.254, DZ, FLAT));
  // The doorman.
  const man = group(0.035, 0, D / 2 + 0.03, ...personParts(K.green, { head: SKIN[1], hat: K.black }));
  man.scale.setScalar(0.75);
  man.add(cyl(0.022, 0.022, 0.032, 7, K.black, 0, 0.168, 0));
  man.add(box(0.004, 0.06, 0.004, K.goldLeaf, 0, 0.06, 0.03, FLAT));
  add(man);
  return g;
}

// ================================================================ T: Hyde Park & the Serpentine

/** The depth of a pond's surface below the bank, for things that float or swim. */
const POND = -0.076;

/**
 * The Serpentine Bridge: five low arches of pale stone on cutwaters, a balustrade either side, a
 * lamp at each pier, the roadway at bank level running along X. Stands on the lake bed.
 * `length` 0.5.
 */
export function keSerpentineBridge({ length = 0.5 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = '#efe6d2';
  const SH = '#d8ccb2';
  const L = length;
  const DEEP = 0.13;
  const n = 5;
  const span = L / n;
  const r = mm(span * 0.36);
  const arches = Array.from({ length: n }, (_, i) => [mm(-L / 2 + span * (i + 0.5)), r, -0.07]);
  add(P(archWall(mm(L), -0.1, 0.0, DEEP, arches), S, 0, 0, 0));
  add(box(L + 0.02, 0.006, DEEP + 0.008, SH, 0, 0.003, 0, FLAT));
  add(box(L + 0.02, 0.004, DEEP - 0.04, '#d9cfbd', 0, 0.006, 0, FLAT));
  for (let i = 1; i < n; i++) {
    const x = mm(-L / 2 + span * i);
    for (const sz of [-1, 1]) {
      // A cutwater: a pointed nose on the pier, and over it a refuge in the parapet.
      add(P(G.cyl(0.022, 0.022, 0.08, 3), SH, x, -0.06, sz * (DEEP / 2 + 0.008), { r: [0, sz > 0 ? 0 : Math.PI, 0] }));
    }
    add(cyl(0.003, 0.003, 0.07, 4, K.black, x, 0.006, DEEP / 2 - 0.006, FLAT), ball(0.009, lit(), x, 0.082, DEEP / 2 - 0.006, FLAT));
  }
  for (const sz of [-1, 1]) {
    add(box(L + 0.02, 0.008, 0.016, S, 0, 0.034, sz * (DEEP / 2 - 0.008)));
    const posts = Math.round(L / 0.016);
    for (let i = 0; i < posts; i++) add(blk(0.005, 0.026, 0.005, S, mm(-L / 2 + 0.008 + i * (L - 0.016) / (posts - 1)), 0.006, sz * (DEEP / 2 - 0.008), FLAT));
    add(box(L + 0.02, 0.006, 0.014, SH, 0, 0.008, sz * (DEEP / 2 - 0.008), FLAT));
  }
  // A heron on the parapet, fishing.
  const heron = group(-L / 2 + span * 1.5, 0.038, -DEEP / 2 + 0.008);
  heron.add(P(G.sph(1, 6, 4), '#b9c2d6', 0, 0.03, 0, { s: [0.012, 0.016, 0.022] }), beam([0, 0.04, 0.012], [0, 0.07, 0.02], 0.004, '#b9c2d6'));
  heron.add(box(0.004, 0.004, 0.024, '#ffcb47', 0, 0.07, 0.034, FLAT), beam([0, 0.016, 0], [0, 0.0, 0.0], 0.003, '#ffcb47'));
  heron.add(box(0.006, 0.02, 0.016, '#7a8296', 0, 0.034, -0.012, FLAT));
  heron.rotation.y = Math.PI;
  add(heron);
  return g;
}

/** A pedal boat, bow toward +x: a white hull, two seats, a paddle box, a canopy by seed. */
function pedaloParts(seed, { x = 0, z = 0, ry = 0, people = true } = {}) {
  const Q = rng(seed * 7 + 3);
  const c = pick(Q, [K.blue, '#ffcb47', '#2fb8a8', K.red]);
  const parts = [];
  const put = (m) => {
    const p = m.position;
    const ox = p.x;
    const oz = p.z;
    p.x = x + ox * Math.cos(ry) + oz * Math.sin(ry);
    p.z = z - ox * Math.sin(ry) + oz * Math.cos(ry);
    m.rotation.y += ry;
    parts.push(m);
  };
  put(P(G.sph(1, 8, 4), K.white, 0, 0.004, 0, { s: [0.05, 0.016, 0.03] }));
  put(box(0.07, 0.01, 0.05, c, -0.004, 0.012, 0));
  put(box(0.024, 0.024, 0.044, c, 0.02, 0.02, 0));
  put(P(G.cyl(0.014, 0.014, 0.008, 8), K.white, -0.012, 0.022, 0.026, { r: [RIGHT, 0, 0], noCast: true }));
  put(P(G.cyl(0.014, 0.014, 0.008, 8), K.white, -0.012, 0.022, -0.026, { r: [RIGHT, 0, 0], noCast: true }));
  if (people) {
    const shirts = [K.red, '#2f6fd0', '#ffcb47', '#3fb85a', '#ff8fb0'];
    for (const sz of [-1, 1]) {
      put(cyl(0.009, 0.012, 0.03, 5, pick(Q, shirts), -0.012, 0.016, sz * 0.012));
      put(ball(0.01, SKIN[Math.floor(Q() * 3)], -0.012, 0.056, sz * 0.012));
    }
  }
  return parts;
}

/**
 * The boathouse on the north shore: a long timber house with a green roof and a white veranda,
 * a jetty out over the water on piles, pedal boats tied along it (none quite like another), a
 * ticket hatch with a man in a striped blazer, and a lifebuoy. Front (+z) to the water; the jetty
 * runs out 0.2 beyond the front. About 0.34 x 0.36.
 */
export function keBoathouse() {
  const g = group();
  const add = (...m) => g.add(...m);
  const WD = '#f2ead8';
  const WS = '#dfd3b8';
  const RF = '#3f8f6a';
  add(blk(0.3, 0.012, 0.14, K.wood, 0, 0, -0.04));
  // A shell with real windows all round, the core kept inside them.
  add(blk(0.242, 0.1, 0.082, WD, 0, 0.012, -0.05));
  const f = group(0, 0.012, 0.0);
  f.add(...skin(0.26, 0.1, [[-0.08, 0.02, 0.05, 0.05, 0], [0.0, 0.0, 0.05, 0.07, 1], [0.08, 0.02, 0.05, 0.05, 0]], WD, { t: 0.006, dark: '#3b4f7c' }));
  add(f);
  const back = sideOf(0, -0.05, 0.05, 2, 0.012);
  back.add(...skin(0.26, 0.1, bays(4, 0.06, (x) => [[x, 0.03, 0.034, 0.044, 1]]), WD, { t: 0.006, dark: '#3b4f7c' }));
  add(back);
  for (const k of [1, 3]) {
    const sd = sideOf(0, -0.05, 0.13, k, 0.012);
    sd.add(...skin(0.1, 0.1, [[0, 0.03, 0.04, 0.044, 1]], WD, { t: 0.006, dark: '#3b4f7c' }));
    add(sd);
  }
  // Boards between the windows, a skirting and a cornice line.
  for (const x of [-0.125, -0.04, 0.04, 0.125]) add(box(0.004, 0.1, 0.003, WS, x, 0.062, 0.001, FLAT));
  add(box(0.27, 0.008, 0.11, WS, 0, 0.016, -0.05, FLAT), box(0.27, 0.006, 0.11, WS, 0, 0.106, -0.05, FLAT));
  add(P(ridgeRoof(0.16, 0.3, 0.07, 0.03), RF, 0, 0.112, -0.05, { r: [0, RIGHT, 0] }));
  add(box(0.31, 0.006, 0.17, RF, 0, 0.112, -0.04, FLAT));
  // A white cupola on the ridge with a pennant.
  add(box(0.034, 0.03, 0.034, K.white, 0, 0.17, -0.05), box(0.04, 0.004, 0.04, RF, 0, 0.2, -0.05, FLAT));
  for (const sx of [-1, 1]) add(box(0.002, 0.018, 0.036, '#3b4f7c', sx * 0.0175, 0.176, -0.05, FLAT), box(0.036, 0.018, 0.002, '#3b4f7c', 0, 0.176, -0.05 + sx * 0.0175, FLAT));
  add(P(G.cone(0.028, 0.03, 4), RF, 0, 0.204, -0.05, { r: [0, Math.PI / 4, 0] }));
  add(cyl(0.0015, 0.0015, 0.06, 4, K.white, 0, 0.23, -0.05, FLAT));
  add(P(G.cone(0.008, 0.04, 3), '#2f7a4f', 0.02, 0.28, -0.05, { r: [0, 0, -RIGHT], s: [1, 1, 0.25], noCast: true }));
  // Hanging baskets under the eaves, and oars stacked against the east end.
  for (const [x, c] of [[-0.112, '#ff7fa8'], [0.04, '#ffd04a'], [0.112, '#c77dff']]) {
    add(cyl(0.0008, 0.0008, 0.016, 3, K.woodDark, x, 0.092, 0.075, FLAT));
    add(P(G.sph(0.009, 6, 4), '#5b8f3a', x, 0.088, 0.075, { noCast: true }));
    for (let k = 0; k < 4; k++) add(P(G.sph(0.004, 4, 3), c, x + Math.cos(k * 1.6) * 0.007, 0.09, 0.075 + Math.sin(k * 1.6) * 0.007, { noCast: true }));
  }
  for (let k = 0; k < 4; k++) {
    const z = -0.075 + k * 0.016;
    add(beam([0.142 + k * 0.001, 0.014, z], [0.134, 0.1, z + 0.004], 0.003, k % 2 ? K.wood : '#c98b4a'));
    add(P(G.box(0.003, 0.022, 0.009), k % 2 ? K.wood : '#c98b4a', 0.143 + k * 0.001, 0.024, z, { r: [0, 0, 0.09] }));
  }
  // A duck waits its turn at the hatch.
  const duck = group(0.03, 0.012, 0.062, ...duckParts('#8a6a4a', 0, 0, 0.42));
  duck.rotation.y = Math.PI * 0.85;
  add(duck);
  // Veranda posts and its rail.
  for (let i = 0; i < 6; i++) add(cyl(0.004, 0.004, 0.1, 5, K.white, -0.14 + i * 0.056, 0.012, 0.04, FLAT));
  add(box(0.3, 0.004, 0.004, K.white, 0, 0.05, 0.04, FLAT));
  // The jetty on piles over the water, and the boats along it.
  add(box(0.06, 0.008, 0.26, K.wood, 0.1, -0.004, 0.17));
  for (let i = 0; i < 4; i++) for (const sx of [-1, 1]) add(cyl(0.004, 0.004, 0.08, 5, K.woodDark, 0.1 + sx * 0.026, -0.084, 0.08 + i * 0.07, FLAT));
  for (const [i, z] of [[1, 0.15], [2, 0.21], [3, 0.27]]) {
    for (const m of pedaloParts(i, { x: 0.0, z, ry: 0, people: false })) {
      m.position.y += POND;
      add(m);
    }
  }
  add(P(G.tor(0.014, 0.004, 4, 10), K.red, 0.137, 0.03, 0.12, { r: [0, RIGHT, 0], noCast: true }));
  add(cyl(0.003, 0.003, 0.05, 4, K.white, 0.132, 0.004, 0.12, FLAT));
  // The man at the hatch, in a striped blazer and a boater.
  const man = group(-0.08, 0.012, 0.03, ...personParts(K.red, { head: SKIN[0], hat: '#f2dc8a' }));
  for (const y of [0.03, 0.05, 0.07]) man.add(cyl(0.031, 0.026, 0.006, 6, K.white, 0, y, 0, FLAT));
  man.scale.setScalar(0.7);
  add(man);
  return g;
}

/**
 * The Lido on the south shore: a low pavilion with a colonnade of white piers and a flat roof
 * with a sun terrace, striped umbrellas over café tables, a little diving board out over the
 * water. Front (+z) to the water. About 0.3 x 0.12.
 */
export function keLido() {
  const g = group();
  const add = (...m) => g.add(...m);
  const WH = K.white;
  add(blk(0.3, 0.008, 0.16, K.portlandShade, 0, 0, 0.02));
  add(blk(0.28, 0.07, 0.05, '#f6e7c4', 0, 0.008, -0.03));
  for (let i = 0; i < 7; i++) add(blk(0.01, 0.07, 0.01, WH, -0.135 + i * 0.045, 0.008, 0.0));
  add(blk(0.3, 0.012, 0.08, WH, 0, 0.078, -0.012));
  for (let i = 0; i < 6; i++) add(box(0.03, 0.04, 0.003, i % 2 ? '#3f8f6a' : '#2fa3c0', -0.112 + i * 0.045, 0.04, -0.004, FLAT));
  add(box(0.3, 0.004, 0.004, '#2fa3c0', 0, 0.096, 0.026, FLAT));
  for (let i = 0; i < 12; i++) add(blk(0.003, 0.014, 0.003, WH, -0.14 + i * 0.0255, 0.09, 0.026, FLAT));
  // The back, to the park: changing-room windows high up, a door in the middle under a canopy,
  // a band of blue tiles and a lifebelt.
  add(box(0.284, 0.012, 0.004, '#2fa3c0', 0, 0.02, -0.056, FLAT));
  for (const x of [-0.11, -0.075, -0.04, 0.04, 0.075, 0.11]) {
    add(box(0.024, 0.014, 0.004, '#3b4f7c', x, 0.058, -0.0565, FLAT), box(0.028, 0.003, 0.006, WH, x, 0.05, -0.057, FLAT));
  }
  add(box(0.03, 0.05, 0.004, '#2f6a8a', 0, 0.033, -0.0565, FLAT), box(0.05, 0.004, 0.02, WH, 0, 0.064, -0.064, FLAT));
  for (const sx of [-1, 1]) add(cyl(0.0015, 0.0015, 0.056, 4, WH, sx * 0.022, 0.008, -0.072, FLAT));
  add(P(G.tor(0.009, 0.003, 4, 10), K.red, -0.022 - 0.04, 0.04, -0.058, FLAT));
  // Umbrellas over café tables at the water's edge, people between them, deckchairs.
  [[-0.1, '#ff6f7d'], [0.0, '#ffd24d'], [0.1, '#2fb8a8']].forEach(([x, c]) => {
    add(cyl(0.002, 0.002, 0.08, 4, WH, x, 0.008, 0.068, FLAT));
    add(P(G.cone(0.03, 0.016, 8), c, x, 0.088, 0.068));
    add(cyl(0.012, 0.012, 0.003, 6, WH, x, 0.03, 0.068, FLAT));
    for (const sx of [-1, 1]) add(blk(0.007, 0.016, 0.007, '#c9c2b0', x + sx * 0.019, 0.008, 0.068, FLAT));
  });
  [[-0.05, '#ff8fb0', 0, 0.4], [0.052, '#2f6fd0', 1, -0.5]].forEach(([x, c, k, ry]) => {
    const p = group(x, 0.008, 0.072, ...personParts(c, { head: SKIN[k] }));
    p.scale.setScalar(0.52);
    p.rotation.y = ry;
    add(p);
  });
  [[-0.135, '#ff6f7d'], [0.135, '#2fb8a8']].forEach(([x, c]) => {
    const d = group(x, 0.008, 0.06);
    d.add(box(0.016, 0.003, 0.034, c, 0, 0.012, 0, { r: [-0.35, 0, 0] }), box(0.016, 0.002, 0.02, c, 0, 0.022, -0.02, { r: [-1.0, 0, 0] }));
    for (const sx of [-1, 1]) d.add(beam([sx * 0.008, 0, 0.016], [sx * 0.008, 0.028, -0.026], 0.002, K.wood), beam([sx * 0.008, 0, -0.012], [sx * 0.008, 0.014, 0.006], 0.002, K.wood));
    add(d);
  });
  // The diving board.
  add(blk(0.016, 0.012, 0.016, WH, 0.0, 0.008, 0.092));
  add(box(0.012, 0.004, 0.06, '#2fa3c0', 0.0, 0.022, 0.12, FLAT));
  return g;
}

/**
 * Swimmers in the Lido's corner of the lake, inside a line of floats: heads and arms doing the
 * crawl and breaststroke, a swimming cap of every colour, one floating on her back. On the water.
 */
export function keSwimmers({ seed = 1 } = {}) {
  const g = group();
  // The floats on their rope.
  const floats = [];
  for (let i = 0; i <= 10; i++) floats.push([mm(-0.15 + i * 0.03), 0.0, mm(-0.1 - Math.sin((i / 10) * Math.PI) * 0.02)]);
  g.add(P(bar(floats.map(([x, , z]) => [x, 0.004, z]), 0.0015, { sides: 3 }), K.white, 0, 0, 0, FLAT));
  floats.forEach(([x, , z], i) => g.add(ball(0.007, i % 2 ? K.red : K.white, x, 0.004, z, FLAT)));
  const Q = rng(seed);
  const caps = [K.red, '#ffcb47', '#2fb8a8', K.white, '#ff8fb0'];
  const swimmers = [];
  for (let i = 0; i < 5; i++) {
    const s = live(group(mm(-0.11 + i * 0.055), 0, mm(-0.03 - Q() * 0.05)));
    s.add(ball(0.011, SKIN[i % 3], 0, 0.006, 0), P(G.dome(0.0115, 7, 3), caps[i], 0, 0.009, 0, FLAT));
    const arm = live(group(0, 0.004, 0));
    arm.add(beam([0, 0, 0.004], [0.0, 0.0, 0.03], 0.006, SKIN[i % 3]));
    s.add(arm);
    s.rotation.y = Q() * TAU;
    g.add(s);
    swimmers.push({ s, arm, k: Q() * 6, x0: s.position.x, z0: s.position.z });
  }
  g.userData.tick = (env) => {
    for (const { s, arm, k, x0, z0 } of swimmers) {
      const t = env.t * 0.5 + k;
      s.position.x = x0 + Math.sin(t) * 0.012;
      s.position.z = z0 + Math.cos(t * 0.8) * 0.01;
      s.position.y = Math.sin(env.t * 3 + k) * 0.002;
      arm.rotation.y = env.t * 4 + k;
      arm.rotation.x = Math.sin(env.t * 4 + k) * 0.6;
    }
  };
  return g;
}
keSwimmers.level = 'water';

/**
 * The statue of the boy who never grew up: on a bronze tree stump that fairies, squirrels,
 * rabbits and mice climb, he stands blowing his pipes; below, two live rabbits, one nibbling the
 * grass, one sitting up to listen. On a round lawn kerb. About 0.16 across, 0.3 high.
 */
export function kePeterPan() {
  const g = group();
  const add = (...m) => g.add(...m);
  const BR = '#5a8a6a';
  const BD = '#3f6a52';
  add(cyl(0.08, 0.085, 0.012, 12, K.portlandShade, 0, 0, 0));
  add(P(turned([[0.06, 0], [0.056, 0.03], [0.044, 0.07], [0.04, 0.1], [0.03, 0.14], [0.034, 0.16], [0.0, 0.17]], 7), BR, 0, 0.012, 0));
  // Roots splaying out over the plinth, bark ribs and broken-off branches.
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    add(beam([Math.sin(a) * 0.052, 0.026, Math.cos(a) * 0.052], [Math.sin(a) * 0.074, 0.013, Math.cos(a) * 0.074], 0.01, i % 2 ? BR : BD));
  }
  // Bark ribs that follow the stump's own taper.
  const RIB = [[0.0575, 0.016], [0.0545, 0.042], [0.0425, 0.082], [0.0385, 0.112], [0.0305, 0.15]];
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + 0.1;
    for (let k = 0; k < RIB.length - 1; k++) {
      const [r0, y0] = RIB[k];
      const [r1, y1] = RIB[k + 1];
      const a0 = a + k * 0.04;
      const a1 = a + (k + 1) * 0.04;
      add(beam([Math.sin(a0) * r0, y0, Math.cos(a0) * r0], [Math.sin(a1) * r1, y1, Math.cos(a1) * r1], 0.004, BD));
    }
  }
  for (const [a, y, l] of [[0.8, 0.09, 0.03], [3.6, 0.12, 0.024], [5.1, 0.06, 0.028]]) {
    add(beam([Math.sin(a) * 0.04, y, Math.cos(a) * 0.04], [Math.sin(a) * (0.04 + l), y + 0.022, Math.cos(a) * (0.04 + l)], 0.008, BR));
  }
  // Fairies with wings, a mouse and a squirrel climbing the stump.
  const fairy = (a, y, r, lean) => {
    const f = group(Math.sin(a) * r, y, Math.cos(a) * r);
    f.rotation.y = a;
    f.add(cyl(0.004, 0.006, 0.016, 5, '#7fae8c', 0, 0, 0.002), ball(0.0045, '#7fae8c', 0, 0.02, 0.003));
    f.add(beam([0, 0.012, 0.003], [0.008 * lean, 0.03, 0.006], 0.0025, '#7fae8c'));
    for (const sx of [-1, 1]) f.add(P(G.sph(1, 5, 3), '#a8d0b4', sx * 0.008, 0.014, -0.003, { s: [0.009, 0.012, 0.002], r: [0, sx * 0.5, sx * 0.4], noCast: true }));
    return f;
  };
  add(fairy(0.4, 0.06, 0.054, 1), fairy(2.6, 0.1, 0.047, -1), fairy(4.4, 0.14, 0.04, 1), fairy(5.6, 0.035, 0.06, -1));
  const mouse = group(Math.sin(1.6) * 0.05, 0.08, Math.cos(1.6) * 0.05);
  mouse.rotation.y = 1.6;
  mouse.add(P(G.sph(1, 5, 4), BD, 0, 0, 0.004, { s: [0.006, 0.01, 0.006] }), ball(0.004, BD, 0, 0.011, 0.006), beam([0, -0.008, 0.002], [0.004, -0.022, 0.006], 0.0015, BD));
  add(mouse);
  const squirrel = group(Math.sin(3.2) * 0.05, 0.1, Math.cos(3.2) * 0.05);
  squirrel.rotation.y = 3.2;
  squirrel.add(P(G.sph(1, 5, 4), BR, 0, 0, 0.006, { s: [0.007, 0.012, 0.007] }), ball(0.005, BR, 0, 0.014, 0.008));
  squirrel.add(P(G.tor(0.009, 0.004, 4, 7, Math.PI * 1.3), BR, 0, -0.004, 0.0, { r: [0, RIGHT, 0] }));
  add(squirrel);
  // A ring of bedding plants round the plinth.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * TAU;
    add(P(G.sph(0.009, 5, 3), i % 2 ? '#ff9ec4' : '#fff2a8', Math.sin(a) * 0.092, 0.006, Math.cos(a) * 0.092, { s: [1, 0.7, 1], noCast: true }));
  }
  // The boy, piping.
  const boy = group(0, 0.182, 0);
  boy.add(beam([-0.006, 0, 0], [-0.008, 0.04, 0], 0.008, BR), beam([0.006, 0, 0], [0.01, 0.04, 0.004], 0.008, BR));
  boy.add(cyl(0.011, 0.013, 0.044, 6, BR, 0, 0.04, 0), ball(0.012, BR, 0, 0.098, 0.002, null, 7, 5));
  boy.add(P(G.cone(0.012, 0.016, 5), BD, 0, 0.114, -0.002, { r: [-0.4, 0, 0] }));
  boy.add(beam([0.008, 0.075, 0.004], [0.004, 0.09, 0.02], 0.005, BR), box(0.016, 0.006, 0.004, BD, 0, 0.092, 0.024, FLAT));
  add(boy);
  // The rabbits.
  const bunny = (x, z, ry, up) => {
    const b = group(x, 0, z);
    b.rotation.y = ry;
    b.add(P(G.sph(1, 6, 4), '#c9b49a', 0, up ? 0.02 : 0.012, 0, { s: [0.014, up ? 0.02 : 0.012, 0.012] }));
    b.add(ball(0.009, '#c9b49a', up ? 0.002 : 0.014, up ? 0.042 : 0.02, 0));
    for (const s of [-1, 1]) b.add(box(0.003, 0.016, 0.006, '#c9b49a', up ? 0.0 : 0.012, up ? 0.058 : 0.034, s * 0.004, { r: [s * 0.2, 0, up ? 0 : -0.5], noCast: true }));
    b.add(ball(0.005, K.white, up ? -0.012 : -0.014, 0.012, 0, FLAT));
    return b;
  };
  add(bunny(0.1, 0.05, 0.4, false), bunny(-0.09, 0.07, 2.2, true));
  return g;
}

/**
 * Speakers' Corner: a man on a soapbox under a placard with a picture of a pie on it, waving his
 * arms; round him a heckler with his hands cupped, a lady with an umbrella pointed like a sword,
 * a tourist with a camera, and a man asleep on a folding stool. The orator's arms move.
 * About 0.3 across.
 */
export function keSpeakersCorner() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.05, 0.034, 0.04, K.wood, 0, 0, 0));
  for (const y of [0.012, 0.024]) add(box(0.052, 0.002, 0.042, K.woodDark, 0, y, 0, FLAT));
  const orator = group(0, 0.034, 0, ...personParts('#5a4a8a', { head: SKIN[0], hat: '#3a3040' }));
  add(orator);
  const arms = [-1, 1].map((s) => {
    const a = live(group(s * 0.022, 0.12, 0));
    a.add(beam([0, 0, 0], [s * 0.01, 0.04, 0.006], 0.01, '#5a4a8a'));
    orator.add(a);
    return a;
  });
  // The placard: a pie on it, nothing else.
  add(cyl(0.003, 0.003, 0.24, 4, K.woodDark, -0.034, 0.0, -0.02, FLAT));
  add(box(0.08, 0.06, 0.004, K.white, -0.034, 0.25, -0.02));
  add(P(G.cyl(0.018, 0.018, 0.004, 8, Math.PI * 1.6), '#e7a64a', -0.034, 0.25, -0.016, { r: [RIGHT, 0, 0], noCast: true }));
  // The crowd.
  const crowd = [
    [-0.09, 0.08, '#d9262c', 0, 0.4], [0.08, 0.1, '#2f6fd0', 1, -0.5], [0.0, 0.13, '#ffcb47', 2, 0.0], [0.12, -0.02, '#3fb85a', 0, -1.2],
  ];
  crowd.forEach(([x, z, c, k, ry], i) => {
    const p = group(x, 0, z, ...personParts(c, { head: SKIN[k], hat: i === 1 ? '#7a5c3a' : null }));
    p.rotation.y = Math.PI + ry;
    p.scale.setScalar(0.85);
    if (i === 0) p.add(beam([0.015, 0.11, 0.02], [0.0, 0.13, 0.04], 0.009, c), beam([-0.015, 0.11, 0.02], [0.0, 0.13, 0.04], 0.009, c));
    if (i === 1) p.add(beam([0.02, 0.1, 0.0], [0.02, 0.16, 0.06], 0.004, K.black), P(G.cone(0.02, 0.02, 6), K.black, 0.02, 0.165, 0.066, { r: [-1.1, 0, 0] }));
    if (i === 2) p.add(box(0.02, 0.014, 0.012, K.black, 0, 0.12, 0.036, FLAT));
    add(p);
  });
  const sleeper = group(-0.12, 0, -0.06);
  sleeper.add(beam([-0.012, 0, -0.01], [0.012, 0.04, 0.01], 0.004, K.woodDark), beam([0.012, 0, -0.01], [-0.012, 0.04, 0.01], 0.004, K.woodDark));
  sleeper.add(box(0.03, 0.004, 0.03, K.canvasA, 0, 0.042, 0, FLAT));
  sleeper.add(cyl(0.02, 0.026, 0.07, 6, '#8a6a4a', 0, 0.044, 0), ball(0.024, SKIN[1], 0.0, 0.13, 0.014), box(0.05, 0.002, 0.036, K.white, 0, 0.158, 0.008, { r: [0.3, 0, 0] }));
  add(sleeper);
  g.userData.tick = (env) => {
    const t = env.t;
    arms[0].rotation.z = 0.4 + Math.sin(t * 3.1) * 0.5;
    arms[1].rotation.z = -0.3 + Math.sin(t * 2.3 + 1) * 0.7;
    arms[1].rotation.x = Math.sin(t * 1.7) * 0.4;
    orator.rotation.y = Math.sin(t * 0.7) * 0.5;
  };
  return g;
}

/**
 * A horse chestnut in autumn: a broad dome of leaves going gold and rust, white bark, and spiky
 * green cases that fall in turn, bounce and split to show the shiny conker; under it a boy with
 * a conker on a string. About 0.36 across, 0.48 high.
 */
export function keConkerTree({ seed = 1 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Q = rng(seed);
  add(P(turned([[0.04, 0], [0.03, 0.03], [0.026, 0.16], [0.03, 0.2], [0, 0.2]], 7), '#a8836a', 0, 0, 0));
  for (const a of [0.4, 2.5, 4.4]) add(beam([0, 0.17, 0], [Math.sin(a) * 0.08, 0.25, Math.cos(a) * 0.08], 0.016, '#a8836a'));
  const tones = ['#3fa04a', '#7fbf3a', '#e0b23a', '#d87a2e', '#5aaf44', '#c9a032'];
  const lumps = [[0, 0.33, 0, 0.13], [0.1, 0.29, 0.05, 0.1], [-0.1, 0.3, -0.03, 0.1], [0.03, 0.3, -0.1, 0.095], [-0.04, 0.28, 0.1, 0.09], [0.0, 0.41, 0.0, 0.09], [0.12, 0.24, -0.06, 0.07]];
  lumps.forEach(([x, y, z, r], i) => add(P(G.ico(mm(r), 1), tones[(i + seed) % tones.length], x, y, z, { r: [Q(), Q(), Q()] })));
  // Spiky cases in the leaves.
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + Q();
    add(P(G.ico(0.01, 0), '#8fd04a', Math.sin(a) * 0.15, 0.23 + Q() * 0.06, Math.cos(a) * 0.15, FLAT));
  }
  // Fallen conkers on the grass, and the boy with his on a string.
  for (let i = 0; i < 5; i++) add(ball(0.007, '#8a3f1f', mm((Q() - 0.5) * 0.3), 0.006, mm((Q() - 0.5) * 0.3), FLAT));
  const boy = group(0.13, 0, 0.12, ...personParts('#2fb8a8', { head: SKIN[2] }));
  boy.scale.setScalar(0.65);
  boy.add(beam([0.02, 0.1, 0.02], [0.03, 0.14, 0.05], 0.01, '#2fb8a8'));
  add(boy);
  const conker = live(group(0.13 + 0.02, 0.0926, 0.12 + 0.032));
  conker.add(beam([0, 0, 0], [0, -0.04, 0], 0.0015, K.white), ball(0.007, '#8a3f1f', 0, -0.045, 0, FLAT));
  add(conker);
  // Falling cases: three at a time, each on its own clock.
  const falls = [0, 1, 2].map((i) => {
    const c = live(group());
    c.add(P(G.ico(0.011, 0), '#8fd04a', 0, 0, 0, FLAT));
    const nut = live(ball(0.008, '#8a3f1f', 0, 0, 0, FLAT));
    c.add(nut);
    add(c);
    return { c, nut, x: [-0.08, 0.06, 0.1][i], z: [0.05, -0.1, 0.06][i], y0: [0.22, 0.25, 0.21][i], k: i * 1.7 };
  });
  g.userData.tick = (env) => {
    conker.rotation.z = Math.sin(env.t * 4) * 0.5;
    conker.rotation.x = Math.cos(env.t * 3) * 0.3;
    for (const f of falls) {
      const u = (env.t * 0.6 + f.k) % 5;
      const y = u < 0.6 ? f.y0 - (u / 0.6) ** 2 * (f.y0 - 0.01) : u < 0.9 ? 0.01 + Math.sin(((u - 0.6) / 0.3) * Math.PI) * 0.025 : 0.01;
      f.c.position.set(f.x + (u > 0.6 ? Math.min(u - 0.6, 0.3) * 0.06 : 0), y, f.z);
      f.c.children[0].visible = u < 1.2;
      f.c.visible = u < 4.2;
      f.nut.position.y = u > 1.2 ? -0.002 : 0;
      f.nut.visible = u > 0.9;
    }
  };
  return g;
}

/**
 * A rider on Rotten Row: a horse at a trot (chestnut, grey, black or bay by seed) and its rider
 * in a riding hat. With `path` (there and back, relative to its origin) they ride it.
 */
export function keRider({ seed = 1, path = null } = {}) {
  const g = group();
  const Q = rng(seed + 31);
  const coat = pick(Q, ['#a8582e', '#d9d2c8', '#2b2630', '#7a4a2a']);
  const jacket = pick(Q, ['#2f4f3a', K.navy, '#7a2a3a', '#c9a07a']);
  const legsA = fuse(`keRiderA|${seed}`, () => [...horseParts(coat, { stride: 0.8, mane: '#2b2630', legs: coat }), ...riderParts(jacket, { head: SKIN[seed % 3], hat: K.black })]);
  const legsB = fuse(`keRiderB|${seed}`, () => [...horseParts(coat, { stride: -0.8, mane: '#2b2630', legs: coat }), ...riderParts(jacket, { head: SKIN[seed % 3], hat: K.black })]);
  const body = live(group());
  body.add(legsA, legsB);
  g.add(body);
  const line = path ? [...path, ...path.slice(0, -1).reverse()].map(([x, z]) => [x, z]) : null;
  const len = line ? pathLength(line) : 0;
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env) => {
    const step = Math.floor(env.t * 6 + seed) % 2 === 0;
    legsA.visible = step;
    legsB.visible = !step;
    if (!line) {
      body.position.y = step ? 0.004 : 0;
      return;
    }
    along(line, (env.t * 0.09 + seed * 0.37) % len, at);
    body.position.set(at.x, step ? 0.005 : 0, at.z);
    body.rotation.y = at.heading - RIGHT;
  };
  g.userData.tick(STILL);
  return g;
}

// ---------------------------------------------------------------- T: the dog and the swans

/** Where the park scene plays, in face T's coordinates (see ke.py: the lake, the Row, the picnic). */
const PARK = {
  blanket: [0.53, -0.16], dog: [0.43, -0.17], bank: [0.45, -0.255], water: [0.42, -0.37],
  swans: [0.36, -0.5], land: [-0.18, -0.7], back: [0.48, -0.35], out: [0.49, -0.255], shake: [0.45, -0.205],
  lane: 0.056, ground: 0.011,
};

/** A swan afloat, bill toward +x. */
/**
 * Three swans on the wing, heading +z: necks stretched out, black-knobbed orange bills, wings in
 * two panels each with grey tips; two poses swapped by userData.flap(t), as flight() does.
 */
function swansFlying(key) {
  const W = K.white;
  const SPOTS = [[0, 0, 0], [0.014, 0.016, -0.13], [-0.01, 0.03, -0.25]];
  const make = (lift) => () => SPOTS.flatMap(([x, y, z]) => {
    const parts = [
      P(G.sph(1, 7, 4), W, x, y, z, { s: [0.024, 0.02, 0.05], noCast: true }),
      P(bar([[x, y + 0.006, z + 0.04], [x, y + 0.012, z + 0.075], [x, y + 0.014, z + 0.098]], 0.0075, { sides: 4, seg: 3 }), W),
      P(G.sph(1, 5, 3), W, x, y + 0.015, z + 0.104, { s: [0.01, 0.01, 0.014], noCast: true }),
      box(0.007, 0.006, 0.016, '#ff9a3c', x, y + 0.012, z + 0.12, { noCast: true }),
      box(0.008, 0.007, 0.004, K.black, x, y + 0.014, z + 0.112, { noCast: true }),
      P(G.cone(0.012, 0.024, 4), W, x, y, z - 0.058, { r: [-RIGHT, 0, 0], noCast: true }),
    ];
    for (const side of [-1, 1]) {
      const inner = 0.044;
      const ix = x + side * (0.012 + (inner / 2) * Math.cos(lift));
      const iy = y + 0.008 + (inner / 2) * Math.sin(lift);
      parts.push(box(inner, 0.005, 0.04, W, ix, iy, z + 0.004, { r: [0, 0, side * lift], noCast: true }));
      const tipLift = lift * 1.5;
      const ox = x + side * (0.012 + inner * Math.cos(lift) + 0.021 * Math.cos(tipLift));
      const oy = y + 0.008 + inner * Math.sin(lift) + 0.021 * Math.sin(tipLift);
      parts.push(box(0.044, 0.004, 0.03, '#eceae2', ox, oy, z - 0.002, { r: [0, side * 0.18, side * tipLift], noCast: true }));
      parts.push(box(0.016, 0.004, 0.026, '#b9bcc4', ox + side * 0.024 * Math.cos(tipLift), oy + 0.024 * Math.sin(tipLift), z - 0.006, { r: [0, side * 0.3, side * tipLift], noCast: true }));
    }
    return parts;
  });
  const g = group();
  const up = fuse(`${key}|up`, make(0.6));
  const down = fuse(`${key}|down`, make(-0.35));
  g.add(up, down);
  g.rotation.order = 'YXZ';
  g.userData.flap = (t) => {
    const a = Math.floor(t * 5) % 2 === 0;
    up.visible = a;
    down.visible = !a;
  };
  g.userData.flap(0);
  return ghost(live(g));
}

function swanAfloat(x = 0, z = 0, ry = 0) {
  const w = K.white;
  const parts = [
    P(G.sph(1, 7, 4), w, 0, 0.018, 0, { s: [0.046, 0.026, 0.03] }),
    P(G.cone(0.014, 0.036, 4), w, -0.046, 0.032, 0, { r: [0, 0, 1] }),
    ...[-1, 1].map((s) => P(G.sph(1, 5, 3), w, -0.01, 0.034, s * 0.018, { s: [0.036, 0.02, 0.012], r: [s * 0.3, 0, 0.14] })),
    P(bar([[0.03, 0.026, 0], [0.052, 0.05, 0], [0.042, 0.08, 0], [0.052, 0.1, 0]], 0.0068, { sides: 4, seg: 5 }), w),
    P(G.sph(1, 5, 3), w, 0.058, 0.104, 0, { s: [0.014, 0.011, 0.011] }),
    box(0.018, 0.006, 0.008, '#ff9a3c', 0.076, 0.098, 0, { r: [0, 0, -0.25], noCast: true }),
    box(0.005, 0.006, 0.009, K.black, 0.066, 0.104, 0, FLAT),
  ];
  for (const m of parts) {
    const p = m.position;
    const ox = p.x;
    p.x = x + ox * Math.cos(ry) + p.z * Math.sin(ry);
    p.z = z - ox * Math.sin(ry) + p.z * Math.cos(ry);
    m.rotation.y += ry;
  }
  return parts;
}

/** A mounted trooper of the Household Cavalry, nose +x, in two strides (for a trot). */
function trooper(key, blues, stride) {
  return fuse(`keTrooper|${key}|${blues}|${stride}`, () => [
    ...horseParts(blues ? '#2b2630' : '#1f1b22', { stride, mane: '#141118', legs: '#141118' }),
    box(0.03, 0.006, 0.05, blues ? K.navy : K.redDark, -0.004, 0.084, 0, FLAT),
    ...riderParts(blues ? K.navy : K.red, { head: SKIN[0], hat: '#d8dde6', plume: blues ? K.red : K.white, cuirass: '#d8dde6' }),
    beam([0.004, 0.11, 0.018], [0.012, 0.16, 0.02], 0.0035, '#e8eef6'),
  ]);
}

/**
 * The Serpentine, when face T is finished: a terrier at a picnic sees the swans, barks, races
 * to the bank and leaps in. The swans run along the water and take off, circle over the boats
 * and come down again far off by the bridge; the two pedal boats near the dog paddle away in a
 * hurry, spinning. Along Rotten Row two troopers of the Household Cavalry trot past, eyes front,
 * as if nothing were happening. The dog swims back, climbs out, trots up to the picnic and
 * shakes himself all over the picnickers, who leap up with their arms in the air, and then lies
 * down on their blanket as pleased as can be. Then the calm: the swans glide, the boats bob.
 */
export function keParkScene() {
  const g = group();
  const [BX, BZ] = PARK.blanket;
  // Everything on land stands on the lawn and the kerb, a little above the bare ground.
  const GY = PARK.ground;
  // The picnic: a checked blanket, a basket, a bottle, sandwiches.
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) g.add(box(0.03, 0.003, 0.027, (i + j) % 2 ? K.white : '#e4483c', BX - 0.045 + i * 0.03, GY + 0.0015, BZ - 0.027 + j * 0.027, FLAT));
  g.add(blk(0.03, 0.02, 0.02, K.wood, BX + 0.04, GY + 0.003, BZ + 0.022), P(G.tor(0.01, 0.002, 3, 8, Math.PI), K.woodDark, BX + 0.04, GY + 0.023, BZ + 0.022, FLAT));
  g.add(cyl(0.004, 0.005, 0.022, 6, '#3f8f4a', BX - 0.03, GY + 0.003, BZ + 0.02, FLAT), blk(0.016, 0.006, 0.012, '#f7e1b0', BX - 0.012, GY + 0.003, BZ - 0.01, FLAT));
  // The picnickers, sitting.
  const sitters = [[BX + 0.012, BZ + 0.0, '#2f6fd0', 1, 2.4], [BX + 0.04, BZ - 0.03, '#ffcb47', 0, 3.4]].map(([x, z, c, k, ry]) => {
    const p = live(group(x, GY + 0.003, z));
    p.add(fuse(`keSitter|${c}`, () => [
      cyl(0.02, 0.028, 0.06, 6, c, 0, 0.03, 0), ball(0.024, SKIN[k], 0, 0.085, 0, null, 7, 5),
      box(0.05, 0.012, 0.02, '#4a5a7a', 0.022, 0.006, 0, FLAT),
    ]));
    const arms = live(group(0, 0.05, 0));
    arms.add(fuse(`keSitterArms|${c}`, () => [beam([0, 0, 0.022], [0.03, -0.028, 0.026], 0.01, c), beam([0, 0, -0.022], [0.03, -0.028, -0.026], 0.01, c)]));
    p.add(arms);
    p.rotation.y = ry;
    g.add(p);
    return { p, arms, ry };
  });

  // The dog: a wire-haired terrier.
  const dog = ghost(live(group()));
  const dogBody = fuse('keTerrier', () => dogParts('#e6c08a', '#8a5a34'));
  dogBody.scale.setScalar(0.6);
  dog.add(dogBody);
  g.add(dog);
  const ripple = ghost(live(P(G.tor(0.04, 0.004, 3, 16), '#dff4ff', 0, POND + 0.002, 0, { r: [RIGHT, 0, 0], noCast: true })));
  g.add(ripple);
  const spray = burst('keDogShake', [...WATER_DROPS, ...WATER_DROPS], 0.18);
  g.add(spray);
  const splash = burst('keDogSplash', WATER_DROPS, 0.22);
  g.add(splash);

  // The swans: three afloat as one figure, and the same three on the wing.
  const swansOn = ghost(fuse('keSwans3', () => [...swanAfloat(0, 0, 0), ...swanAfloat(-0.07, 0.05, 0.3), ...swanAfloat(-0.06, -0.06, -0.2)]));
  g.add(swansOn);
  // Come down again in single file, out in the open water between the bridge and the boats.
  const swansDown = ghost(fuse('keSwans3L', () => [...swanAfloat(-0.09, 0.01, 0.05), ...swanAfloat(0, -0.012, -0.04), ...swanAfloat(0.09, 0.012, 0.03)]));
  g.add(swansDown);
  const swansUp = swansFlying('keSwansUp');
  g.add(swansUp);

  // The pedal boats: two by the dog's end of the lake.
  const boats = [[0.6, -0.48, 0.68, -0.4, 2.2, 1], [0.4, -0.6, 0.5, -0.57, -1.4, 2]].map(([x0, z0, x1, z1, spin, seed]) => {
    const b = live(fuse(`kePedalo|${seed}`, () => pedaloParts(seed)));
    g.add(b);
    return { b, x0, z0, x1, z1, spin, seed };
  });

  // Two troopers on Rotten Row, nose to tail.
  const troop = [0, 1].map((i) => {
    const t = live(group());
    const a = trooper(i, i === 1, 0.8);
    const b = trooper(i, i === 1, -0.8);
    t.add(a, b);
    t.visible = false;
    g.add(t);
    return { t, a, b, lag: i * 0.55 };
  });

  span(g, [[-1, 0.25, -0.92], [1, 0.25, 0.12]]);
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  const go = (path, k) => {
    const L = pathLength(path);
    return along(path, clamp01(k) * L, at);
  };
  const face = (o, dx, dz) => {
    o.rotation.y = Math.atan2(dx, dz) - RIGHT;
  };
  const SW = PARK.swans;
  const LD = PARK.land;
  const flyPath = [[SW[0], SW[1], 0.0], [SW[0] - 0.15, SW[1] - 0.05, 0.16], [0.05, -0.68, 0.22], [-0.11, -0.72, 0.12], [LD[0], LD[1], 0.06]];

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // ---- the dog
    const D = PARK;
    let swim = false;
    dog.rotation.set(0, 0, 0);
    dogBody.position.set(0, 0, 0);
    if (s < 1.4) {
      dog.position.set(D.dog[0], GY + (s >= 1.0 ? Math.abs(Math.sin((s - 1.0) * 16)) * 0.02 : 0), D.dog[1]);
      face(dog, SW[0] - D.dog[0], SW[1] - D.dog[1]);
    } else if (s < 2.0) {
      go([D.dog, D.bank], (s - 1.4) / 0.6);
      dog.position.set(at.x, GY + Math.abs(Math.sin(s * 30)) * 0.016, at.z);
      face(dog, D.bank[0] - D.dog[0], D.bank[1] - D.dog[1]);
    } else if (s < 2.4) {
      const k = (s - 2.0) / 0.4;
      const y = lerp(GY, POND - 0.03, k * k) + Math.sin(k * Math.PI) * 0.06;
      dog.position.set(lerp(D.bank[0], D.water[0], k), y, lerp(D.bank[1], D.water[1], k));
      face(dog, D.water[0] - D.bank[0], D.water[1] - D.bank[1]);
      dog.rotation.z = -0.5 + k * 0.6;
    } else if (s < 5.8) {
      swim = true;
      let p;
      if (s < 3.6) p = go([D.water, SW], (s - 2.4) / 1.2);
      else if (s < 4.2) {
        const a = (s - 3.6) * 6;
        at.x = SW[0] + Math.sin(a) * 0.02;
        at.z = SW[1] + 0.02 - Math.cos(a) * 0.02;
        at.heading = a + RIGHT;
        p = at;
      } else p = go([[SW[0], SW[1] + 0.02], D.back], (s - 4.2) / 1.6);
      dog.position.set(p.x, POND - 0.03 + Math.sin(t * 9) * 0.003, p.z);
      dog.rotation.y = p.heading - RIGHT;
    } else if (s < 6.2) {
      // A scramble: up first, against the bank, then over the edge and on to the kerb.
      const k = (s - 5.8) / 0.4;
      const h = k * k;
      dog.position.set(lerp(D.back[0], D.out[0], h), lerp(POND - 0.03, GY, smooth(Math.min(1, k * 1.7))) + Math.sin(k * Math.PI) * 0.012, lerp(D.back[1], D.out[1], h));
      face(dog, D.out[0] - D.back[0], D.out[1] - D.back[1]);
      dog.rotation.z = 0.5 * Math.sin(Math.min(1, k * 1.3) * Math.PI);
    } else if (s < 6.5) {
      go([D.out, D.shake], (s - 6.2) / 0.3);
      dog.position.set(at.x, GY + Math.abs(Math.sin(s * 30)) * 0.012, at.z);
      face(dog, D.shake[0] - D.out[0], D.shake[1] - D.out[1]);
    } else {
      dog.position.set(D.shake[0], GY, D.shake[1]);
      face(dog, 1, 0.3);
      if (s < 7.6) dog.rotation.x = Math.sin(s * 40) * 0.35;
      else {
        // Lying down by the blanket, tail going.
        dogBody.position.y = -0.012;
        dog.rotation.z = Math.sin(t * 8) * 0.04;
      }
    }
    ripple.visible = swim || (s >= 2.3 && s < 2.8);
    if (ripple.visible) {
      ripple.position.x = dog.position.x;
      ripple.position.z = dog.position.z;
      ripple.scale.setScalar(1 + Math.sin(t * 6) * 0.15);
    }
    burstPose(splash, s >= 2.35 && s < 3.0 ? (s - 2.35) / 0.65 : 0, D.water[0], POND, D.water[1], { size: 0.14, height: 0.1 });
    burstPose(spray, s >= 6.5 && s < 7.7 ? (s - 6.5) / 1.2 : 0, D.shake[0], GY + 0.06, D.shake[1], { size: 0.17, height: 0.05 });

    // ---- the picnickers: up with their arms in the air when the spray comes, then down again
    sitters.forEach(({ p, arms }, i) => {
      const up = hump(s, 6.6 + i * 0.1, 8.4);
      p.position.y = GY + 0.003 + up * 0.05 * Math.abs(Math.sin((s - 6.6) * 7));
      p.rotation.x = -up * 0.25;
      arms.rotation.z = up * 2.4;
      arms.position.y = 0.05 + up * 0.012;
    });

    // ---- the swans
    const fly = s >= 2.6 && s < 5.6;
    swansOn.visible = !fly;
    swansDown.visible = false;
    swansUp.visible = fly;
    if (fly) {
      const k = (s - 2.6) / 3.0;
      const n = flyPath.length - 1;
      const u = clamp01(k) * n;
      const i = Math.min(n - 1, Math.floor(u));
      const f = u - i;
      const a = flyPath[i];
      const b = flyPath[i + 1];
      swansUp.position.set(lerp(a[0], b[0], f), POND + 0.03 + lerp(a[2], b[2], f), lerp(a[1], b[1], f));
      swansUp.rotation.set(0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0);
      swansUp.userData.flap(t);
    } else {
      const there = s >= 5.6;
      swansOn.visible = !there;
      swansDown.visible = there;
      if (there) {
        swansDown.position.set(LD[0] + Math.sin(t * 0.3) * 0.008, POND + Math.sin(t * 1.7) * 0.002, LD[1] + Math.cos(t * 0.23) * 0.006);
        swansDown.rotation.y = Math.PI + Math.sin(t * 0.2) * 0.08;
      } else {
        swansOn.position.set(SW[0] + Math.sin(t * 0.3) * 0.015, POND + Math.sin(t * 1.7) * 0.002, SW[1] + Math.cos(t * 0.23) * 0.012);
        swansOn.rotation.y = Math.PI + Math.sin(t * 0.2) * 0.3;
      }
    }

    // ---- the pedal boats
    for (const { b, x0, z0, x1, z1, spin, seed } of boats) {
      const k = s < 2.8 ? 0 : smooth((s - 2.8) / 1.8);
      b.position.set(lerp(x0, x1, k) + Math.sin(t * 0.4 + seed) * 0.006, POND + Math.sin(t * 2 + seed) * 0.002, lerp(z0, z1, k) + Math.cos(t * 0.37 + seed) * 0.006);
      b.rotation.set(0, seed * 1.3 + spin * k * Math.PI + Math.sin(t * 0.5 + seed) * 0.1, 0);
    }

    // ---- the Household Cavalry along Rotten Row, west to east, unmoved
    for (const { t: tr, a, b, lag } of troop) {
      const x = s < 0 ? -9 : -1.12 + (s - 3.0 - lag) * 0.3;
      tr.visible = x > -1.1 && x < 1.1;
      if (!tr.visible) continue;
      const step = Math.floor(t * 6 + lag * 3) % 2 === 0;
      a.visible = step;
      b.visible = !step;
      tr.position.set(x, step ? 0.004 : 0, PARK.lane);
    }
  };
  g.userData.tick(STILL);
  return g;
}


// ---------------------------------------------------------------- L: Proms night

/** Where the Albert Hall stands on face L (ke.py HALL_AT), and the queue's way in at its east door. */
const HALL_AT = [-0.4, 0.52];
const QUEUE = [[-0.005, 0.52], [0.07, 0.52], [0.07, 0.97]];

/** A little flag on a stick poking out of a window, flying toward +x: kind 0 the Union flag. */
function flagParts(kind, x, y, z, ry, bend) {
  const parts = [];
  const f = group(x, y, z);
  f.rotation.set(0, ry, -0.7);
  f.add(beam([0, 0, 0], [0, 0.05, 0], 0.0025, K.white));
  const w = 0.03;
  const h = 0.02;
  const fl = group(0, 0.04, 0);
  fl.rotation.set(0, bend, 0.7);
  if (kind === 0) {
    fl.add(box(w, h, 0.002, K.blue, w / 2, 0, 0, FLAT));
    fl.add(box(w, h * 0.3, 0.003, K.white, w / 2, 0, 0, FLAT), box(w * 0.22, h, 0.003, K.white, w / 2, 0, 0, FLAT));
    fl.add(box(w, h * 0.14, 0.004, K.red, w / 2, 0, 0, FLAT), box(w * 0.1, h, 0.004, K.red, w / 2, 0, 0, FLAT));
  } else {
    const bands = [[K.red, K.white, K.red], ['#2fb85a', K.white, '#ff8a3c'], [K.blue, '#ffcb47', K.blue], [K.white, K.red, K.white]][kind % 4];
    bands.forEach((c, i) => fl.add(box(w, h / 3, 0.002, c, w / 2, h / 2 - (i + 0.5) * (h / 3), 0, FLAT)));
  }
  f.add(fl);
  f.updateMatrixWorld(true);
  f.traverse((o) => {
    if (o.isMesh) {
      const m = o.clone();
      o.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      parts.push(m);
    }
  });
  return parts;
}

/**
 * Proms night at the Albert Hall, on face L. Before the face is finished the queue stands along
 * Exhibition Road, flags in hand. Then it shuffles in at the east door, one by one; the windows
 * light up all round the drum and the glass of the dome glows; at the last night flags of every
 * colour pop out of the upper windows and flutter; a conductor in tails climbs out on to the
 * roof over the south porch, conducts the whole of South Kensington with his baton, and takes
 * his bows. After that the music goes on: notes keep rising from the dome.
 */
export function kePromsScene() {
  const g = group();
  const [HX, HZ] = HALL_AT;
  const { rx: RX, rz: RZ, n: N } = HALL;
  const ell = (geom, material, y, out, o = {}) => P(geom, material, HX, y, HZ, { s: [RX + out, 1, RZ + out], ...o });

  // The queue: eight people, every one different, some with flags.
  const looks = [[K.red, 0, '#ffcb47', 1], ['#2f6fd0', 1, null, 0], ['#ffcb47', 2, K.white, 0], ['#3fb85a', 0, null, 1], ['#ff8fb0', 1, '#f2dc8a', 0], [K.navy, 2, null, 1], ['#ff8a3c', 0, null, 0], ['#7a5cc9', 1, K.red, 1]];
  const qLen = pathLength(QUEUE);
  const queue = looks.map(([c, k, hat, flag], i) => {
    const f = ghost(live(fuse(`kePrommer|${i}`, () => {
      const p = personParts(c, { head: SKIN[k], hat });
      if (flag) p.push(...flagParts(0, 0.022, 0.09, 0.0, 0, 0.2));
      return p;
    })));
    f.scale.setScalar(0.8);
    g.add(f);
    return { f, d0: 0.08 + i * 0.056, go: 0.3 + i * 0.42 };
  });

  // The lights: a glowing ring behind each storey's windows, the glowing glass of the dome.
  const lights = live(group());
  lights.add(ell(G.cyl(1, 1, 0.08, N), glow('#ffe9a8', '#ffc24a', 0.9), 0.095, -0.0098, FLAT));
  lights.add(ell(G.cyl(1, 1, 0.07, N), glow('#ffe9a8', '#ffc24a', 0.9), HALL.low + 0.06, -0.0098, FLAT));
  const bowl = [[1, 0], [0.98, 0.07], [0.92, 0.2], [0.82, 0.36], [0.68, 0.53], [0.5, 0.7], [0.3, 0.84], [0.12, 0.94], [0, 0.96]];
  const band = bowl.slice(4, 8).map(([r, y]) => [mm(r * 0.94 + 0.014), mm(y * HALL.dome + 0.004)]);
  lights.add(ell(turned(band, N), glow('#fff0b0', '#ffb347', 1.2), HALL.top, -0.022, FLAT));
  lights.visible = false;
  g.add(lights);

  // The flags out of the upper windows, in two flutters shown in turn.
  const flutter = [0.35, -0.35].map((bend, v) => {
    const f = ghost(live(fuse(`kePromFlags|${v}`, () => {
      const parts = [];
      for (let i = 0; i < N; i++) {
        const a = ((i + 0.5) / N) * TAU;
        const [x, z] = hallAt(a, 0.002);
        parts.push(...flagParts(i % 3 === 0 ? 0 : i, HX + x, HALL.low + 0.06, HZ + z, a - RIGHT, bend));
      }
      return parts;
    })));
    f.visible = false;
    g.add(f);
    return f;
  });

  // The conductor on the roof over the south porch: tails, white front, a baton.
  const CZ = HZ + 0.282;
  const conductor = ghost(live(group(HX, HALL.top + 0.004, CZ)));
  const body = live(group());
  body.add(fuse('keConductor', () => [
    ...personParts(K.black, { head: SKIN[0] }),
    box(0.016, 0.05, 0.006, K.white, 0, 0.07, 0.022, FLAT), box(0.012, 0.006, 0.004, K.black, 0, 0.094, 0.026, FLAT),
    box(0.03, 0.05, 0.012, K.black, 0, 0.03, -0.024, { r: [-0.2, 0, 0] }), ball(0.032, '#e8e2d8', 0, 0.14, -0.004, null, 7, 4),
  ]));
  const baton = live(group(0.024, 0.1, 0.0));
  baton.add(beam([0, 0, 0], [0.006, 0.0, 0.034], 0.009, K.black), beam([0.006, 0.0, 0.034], [0.01, 0.0, 0.074], 0.0025, K.white));
  body.add(baton);
  const otherArm = live(group(-0.024, 0.1, 0));
  otherArm.add(beam([0, 0, 0], [-0.004, 0.0, 0.036], 0.009, K.black));
  body.add(otherArm);
  conductor.add(body);
  conductor.scale.setScalar(0.55);
  g.add(conductor);

  // Notes rising from the dome.
  const notes = [0, 1, 2, 3].map((i) => {
    const n = ghost(live(fuse(`keNote|${i % 2}`, () => (i % 2
      ? [ball(0.012, K.black, 0, 0, 0, FLAT, 6, 4), box(0.004, 0.04, 0.004, K.black, 0.01, 0.02, 0, FLAT), box(0.016, 0.004, 0.004, K.black, 0.016, 0.04, 0, { r: [0, 0, -0.5], noCast: true })]
      : [ball(0.011, K.black, -0.014, 0, 0, FLAT, 6, 4), ball(0.011, K.black, 0.016, 0.004, 0, FLAT, 6, 4), box(0.004, 0.036, 0.004, K.black, -0.005, 0.018, 0, FLAT), box(0.004, 0.036, 0.004, K.black, 0.025, 0.022, 0, FLAT), box(0.032, 0.006, 0.004, K.black, 0.01, 0.038, 0, { r: [0, 0, 0.12], noCast: true })]))));
    n.visible = false;
    g.add(n);
    return n;
  });

  span(g, [[-0.85, 0.9, 0.05], [0.2, 0.0, 1.0]]);
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    // The queue: standing (and fidgeting) till their turn, then walking in.
    for (const q of queue) {
      let d = q.d0;
      let walking = false;
      if (s >= q.go) {
        d = q.d0 - (s - q.go) * 0.22;
        walking = true;
      }
      q.f.visible = d > 0;
      if (!q.f.visible) continue;
      along(QUEUE, Math.min(qLen, d), at);
      q.f.position.set(at.x, walking ? Math.abs(Math.sin(s * 22 + q.d0 * 9)) * 0.008 : 0, at.z);
      q.f.rotation.y = at.heading + Math.PI + (walking ? 0 : Math.sin(t * 0.8 + q.d0 * 20) * 0.4);
    }
    // Lights and flags.
    lights.visible = s >= 3.6;
    const flags = s >= 4.6;
    const which = Math.floor(t * 5) % 2;
    flutter.forEach((f, i) => {
      f.visible = flags && i === which;
    });
    // The conductor climbs up out of the leads, conducts, bows; then conducts on, gently.
    conductor.visible = s >= 5.6;
    if (conductor.visible) {
      const up = smooth((s - 5.6) / 0.6);
      conductor.position.y = HALL.top + 0.004 - (1 - up) * 0.09;
      const bow = Math.max(hump(s, 8.2, 9.0), hump(s, 9.2, 10.0));
      body.rotation.x = bow * 0.9;
      const busy = s < 8.2 ? 1 : s > 10 ? 0.4 : 0.1;
      baton.rotation.set(-0.6 + Math.sin(t * 7) * 0.5 * busy - (bow > 0.1 ? 0.8 : 0), 0, Math.cos(t * 7) * 0.4 * busy);
      otherArm.rotation.set(-0.8 + Math.sin(t * 3.5) * 0.4 * busy, 0, 0);
      conductor.rotation.y = s < 8.2 ? Math.sin(t * 0.6) * 0.35 : 0;
    }
    // Notes: four on the go, each a few seconds from the crown up into the sky.
    notes.forEach((n, i) => {
      const u = s < 6.2 ? -1 : ((s - 6.2) / 3.2 + i / notes.length) % 1;
      n.visible = u > 0 && u < 0.92;
      if (!n.visible) return;
      n.position.set(HX + Math.sin(u * 7 + i * 2) * 0.06 + (i - 1.5) * 0.04, HALL.top + HALL.dome + 0.08 + u * 0.4, HZ + Math.cos(u * 5 + i) * 0.03);
      n.rotation.set(0, Math.sin(u * 4) * 0.4, Math.sin(u * 9 + i) * 0.3);
      n.scale.setScalar(0.6 + Math.sin(u * Math.PI) * 0.5);
    });
  };
  g.userData.tick(STILL);
  return g;
}

// ---------------------------------------------------------------- R: the Household Cavalry

/** The ring road round Wellington Arch on face R (ke.py RING_R), and the shopper's corner. */
const RING = 0.39;
const SHOPPER = [-0.56, 0.2];

/** A red double-decker for the scene's traffic, nose toward +x, 0.32 long. */
function busParts() {
  const R = '#d9262c';
  const parts = [
    blk(0.32, 0.075, 0.1, R, 0, 0.022, 0), blk(0.32, 0.075, 0.1, R, 0, 0.103, 0), box(0.322, 0.008, 0.102, '#fff6d8', 0, 0.1, 0, FLAT),
    box(0.3, 0.032, 0.104, '#2b3550', -0.004, 0.068, 0, FLAT), box(0.3, 0.032, 0.104, '#2b3550', -0.004, 0.145, 0, FLAT),
    box(0.006, 0.05, 0.08, '#2b3550', 0.16, 0.13, 0, FLAT), box(0.004, 0.034, 0.07, '#2b3550', 0.161, 0.058, 0, FLAT),
    blk(0.33, 0.006, 0.104, '#a91c24', 0, 0.178, 0, FLAT),
  ];
  for (const x of [-0.1, 0.11]) for (const z of [-0.048, 0.048]) parts.push(P(G.cyl(0.022, 0.022, 0.014, 8), '#26252e', x, 0.022, z, { r: [RIGHT, 0, 0] }));
  // Faces on the top deck.
  for (const [x, k] of [[-0.08, 0], [0.02, 1], [0.1, 2]]) parts.push(ball(0.012, SKIN[k], x, 0.15, 0.04, FLAT));
  return parts;
}

/** A black cab, nose toward +x, 0.2 long, its light on. */
function cabParts() {
  const B = '#1f1d26';
  const parts = [
    blk(0.2, 0.05, 0.085, B, 0, 0.016, 0),
    P(frustum(0.13, 0.08, 0.1, 0.07, 0.045), B, -0.01, 0.066, 0),
    box(0.096, 0.03, 0.082, '#3b4f7c', -0.01, 0.088, 0, FLAT), box(0.004, 0.028, 0.06, '#3b4f7c', 0.045, 0.086, 0, FLAT),
    box(0.03, 0.01, 0.014, glow('#ffd36a', '#ffb000', 0.8), 0.02, 0.116, 0, FLAT),
    box(0.006, 0.02, 0.06, '#c9ccd6', 0.101, 0.036, 0, FLAT),
  ];
  for (const x of [-0.06, 0.065]) for (const z of [-0.04, 0.04]) parts.push(P(G.cyl(0.018, 0.018, 0.012, 8), '#26252e', x, 0.018, z, { r: [RIGHT, 0, 0] }));
  return parts;
}

/**
 * The Household Cavalry at Hyde Park Corner, on face R. When the face is finished the traffic
 * going round the Arch slows and waits; four troopers ride in from Knightsbridge two by two in
 * single file, Life Guards in red with white plumes and Blues and Royals with red, swords at the
 * slope, and go through the Arch. On the corner by the store a shopper with a tower of green
 * hat boxes cranes to look: the top box slides off and the second trooper catches it on the
 * point of his sword without breaking step, and rides on through the Arch with it. When they
 * have gone the bus and the cab go round again.
 */
export function keCavalryScene() {
  const g = group();
  // The troopers.
  const riders = [0, 1, 2, 3].map((i) => {
    const blues = i % 2 === 1;
    const r = ghost(live(group()));
    const a = trooper(`c${i}`, blues, 0.8);
    const b = trooper(`c${i}`, blues, -0.8);
    r.add(a, b);
    r.visible = false;
    g.add(r);
    return { r, a, b, lag: i * 0.42 };
  });
  // The shopper and her boxes.
  const shopper = ghost(live(group(SHOPPER[0], 0, SHOPPER[1])));
  shopper.add(fuse('keShopper', () => [
    ...personParts('#ff8fb0', { head: SKIN[1], hat: '#ffcb47' }),
    beam([0.02, 0.09, 0], [0.02, 0.1, 0.03], 0.01, '#ff8fb0'), beam([-0.02, 0.09, 0], [-0.02, 0.1, 0.03], 0.01, '#ff8fb0'),
    ...[0, 1, 2, 3].map((k) => cyl(0.026 - k * 0.002, 0.026 - k * 0.002, 0.03, 8, k % 2 ? K.goldLeaf : K.green, 0, 0.1 + k * 0.03, 0.036)),
  ]));
  shopper.rotation.y = Math.PI;
  g.add(shopper);
  const hatBox = ghost(live(group()));
  hatBox.add(cyl(0.018, 0.018, 0.026, 8, K.green, 0, -0.013, 0), cyl(0.019, 0.019, 0.004, 8, K.goldLeaf, 0, 0.012, 0, FLAT));
  g.add(hatBox);
  // The traffic.
  const bus = ghost(live(fuse('keRingBus', busParts)));
  const cab = ghost(live(fuse('keRingCab', cabParts)));
  // Sized for the ring: everything keeps 0.03 or more from the Arch's plinth, the island kerb
  // (radius 0.32) and the outer kerb (0.48) at every angle.
  bus.scale.setScalar(0.75);
  cab.scale.setScalar(0.7);
  g.add(bus, cab);

  span(g, [[-1, 0.4, -0.5], [1, 0.4, 0.5]]);
  const SPEED = 0.32;
  const xOf = (s, lag) => -1.15 + (s - 1.0 - lag) * SPEED;
  // The box: off the top at TIP, onto the sword of trooper 1 at CATCH.
  const CATCH = 1.0 + riders[1].lag + (SHOPPER[0] + 0.03 + 1.15) / SPEED;
  const TIP = CATCH - 0.55;
  // Round the ring, clockwise seen from above (angle 0 east, PI/2 south), waiting at the stops
  // before the two crossings while the troopers pass.
  const W = 0.42;
  const STOPS = [-0.72, Math.PI - 0.72];
  const HOLD = [0.2, 9.6];
  const angle = (t, s, off) => {
    const free = (t - Math.max(0, s)) * W + off;
    if (s < HOLD[0]) return free + Math.max(0, s) * W;
    const at0 = free + HOLD[0] * W;
    // The next stop ahead of where it was when the hold began.
    let stop = Infinity;
    for (const base of STOPS) {
      let a = base + Math.ceil((at0 - base) / TAU) * TAU;
      if (a < at0 + 0.02) a += TAU;
      stop = Math.min(stop, a);
    }
    if (s < HOLD[1]) return Math.min(stop, at0 + (s - HOLD[0]) * W);
    return Math.min(stop, at0 + (HOLD[1] - HOLD[0]) * W) + (s - HOLD[1]) * W;
  };
  const place = (o, a) => {
    o.position.set(Math.cos(a) * RING, 0, Math.sin(a) * RING);
    o.rotation.y = -a - RIGHT;
  };

  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const t = env.t;
    riders.forEach(({ r, a, b, lag }, i) => {
      const x = s < 0 ? -9 : xOf(s, lag);
      r.visible = x > -1.1 && x < 1.1;
      if (!r.visible) return;
      const step = Math.floor(t * 6 + i * 1.7) % 2 === 0;
      a.visible = step;
      b.visible = !step;
      r.position.set(x, step ? 0.004 : 0, 0);
    });
    // The box.
    const x1 = xOf(s, riders[1].lag);
    if (s < TIP) {
      hatBox.visible = true;
      hatBox.position.set(SHOPPER[0], 0.1 + 4 * 0.03 + 0.013, SHOPPER[1] - 0.036);
      hatBox.rotation.set(0, 0, 0);
    } else if (s < CATCH) {
      const k = (s - TIP) / (CATCH - TIP);
      const tipAt = [x1 + 0.012, 0.172, 0.02];
      const from = [SHOPPER[0], 0.233, SHOPPER[1] - 0.036];
      hatBox.visible = true;
      hatBox.position.set(lerp(from[0], tipAt[0], k), lerp(from[1], tipAt[1], k) + Math.sin(k * Math.PI) * 0.06, lerp(from[2], tipAt[2], k));
      hatBox.rotation.set(k * 4, 0, k * 3);
    } else {
      hatBox.visible = riders[1].r.visible;
      hatBox.position.set(x1 + 0.012, 0.172 + riders[1].r.position.y, 0.02);
      hatBox.rotation.set(0, t * 0.5, 0.15);
    }
    // The shopper cranes to see, then claps.
    const look = hump(s, 1.5, CATCH + 2.5);
    shopper.rotation.y = Math.PI + look * 0.6;
    shopper.position.y = s > CATCH && s < CATCH + 1.5 ? Math.abs(Math.sin((s - CATCH) * 12)) * 0.012 : 0;
    // The traffic.
    place(bus, angle(t, s, 0));
    place(cab, angle(t, s, Math.PI));
  };
  g.userData.tick(STILL);
  return g;
}
