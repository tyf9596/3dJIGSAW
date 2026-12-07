// London: westminster2. Props are built the way docs/modelling.md says; see docs/london.md for what belongs here.
//
// Westminster's other half: R the Embankment (Cleopatra's Needle, Charing Cross, the Jubilee
// footbridges, the gardens), F the South Bank (the London Eye, County Hall, the undercroft, the
// book market, the carousel) and D Afternoon Tea, a still life on a lace cloth. Every kind starts
// with `wx`; the faces are laid out in tools/city/london_faces/wx.py.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, archWall, turned, squareDome, bar, ridgeRoof, slab, roundedRect, polySlab } from '../../kit.js';
import {
  clamp01, smooth, easeOut, sinceOf, hump, dice, live, ghost, fuse, personParts, SKIN, STILL, along, span, runAlong,
  flight, perched, burst, burstPose, mouseParts, lerp, cycle, WATER_DROPS, heartGeo, crowdRows, trot,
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
  // Portland stone and granite
  stone: '#f3e6cc', stoneShade: '#e0cfae', stoneDark: '#c4ae88', carved: '#fff8ea',
  granite: '#c9c1d3', graniteShade: '#aba2bb', graniteDark: '#8d849f',
  pink: '#e48a6e', pinkShade: '#c86f58', pinkDark: '#a7584a',
  // metal, roofs, glass
  bronze: '#5f8068', bronzeDark: '#466352', bronzeLight: '#7fa287',
  slate: '#5b6f94', slateDark: '#445778', lead: '#8c9ab3',
  glass: '#9fe3f2', glassDeep: '#5cc3dc', window: '#3d5b8a', night: '#3b3246',
  iron: '#3f4a5a', green: '#2f7d5b', greenDark: '#22604a',
  red: '#e4483c', redDark: '#b8352e', white: '#fffaf0', gold: '#ffcb47', cream: '#fff1d6',
  wood: '#b9773f', woodDark: '#8a5530', brick: '#c8643f', brickDark: '#a64f33',
  lawn: '#6fcf5c', leaf: '#3dbb5a', leafDark: '#24934a',
};
const gilt = () => glow(K.gold, '#ffab00', 0.45);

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
 * A wall front with openings, like kit's `pierced`, with a pointed arch (kind 3) besides, and
 * round heads of `arc` straight pieces. `w` wide about x = 0, from y = 0 up to `h`, `depth`
 * thick toward +z from z = 0. Holes are [x, y, width, height, kind].
 */
function holed(w, h, depth, holes = [], crown = null, arc = 5) {
  return geo(`wxholed|${w}|${h}|${depth}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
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

// ================================================================ R: the Embankment

/**
 * A bronze sphinx lying on its bed, looking along +x: the long lion body with its chest raised,
 * the haunch, the forepaws stretched out, the striped headcloth with its lappets falling on the
 * chest either side of a calm face, the cobra on the brow. Stands on y = 0, about 0.17 long.
 */
function sphinxParts() {
  const b = K.bronze;
  const d = K.bronzeDark;
  const l = K.bronzeLight;
  const parts = [blk(0.17, 0.008, 0.064, d, 0, 0, 0)];
  const y = 0.008;
  parts.push(
    ball(1, b, -0.016, y + 0.026, 0, { s: [0.058, 0.025, 0.027] }),
    ball(1, b, -0.054, y + 0.03, 0, { s: [0.03, 0.03, 0.031] }),
    ball(1, b, 0.026, y + 0.036, 0, { s: [0.026, 0.036, 0.026] }),
  );
  // the ribs of the flank, the spine
  for (const x of [-0.03, -0.012, 0.006]) parts.push(box(0.004, 0.026, 0.056, d, x, y + 0.028, 0, FLAT));
  for (const sz of [-1, 1]) {
    // the forelegs and their paws, the hind paw tucked under the haunch
    parts.push(blk(0.058, 0.013, 0.015, b, 0.06, y, sz * 0.016));
    parts.push(box(0.016, 0.01, 0.019, l, 0.091, y + 0.005, sz * 0.016, FLAT));
    for (const t of [-1, 0, 1]) parts.push(box(0.004, 0.004, 0.003, d, 0.1, y + 0.004, sz * 0.016 + t * 0.006, FLAT));
    parts.push(blk(0.034, 0.014, 0.014, d, -0.044, y, sz * 0.03));
  }
  // the tail along the flank, curling up at the end
  parts.push(P(bar([[-0.082, y + 0.008, 0.02], [-0.05, y + 0.005, 0.035], [-0.01, y + 0.007, 0.034], [0.006, y + 0.018, 0.031]], 0.004, { sides: 4 }), d, 0, 0, 0, FLAT));
  // the head: the headcloth wide at the shoulders, striped, its lappets on the chest
  const hx = 0.044;
  const hy = y + 0.084;
  parts.push(P(frustum(0.03, 0.062, 0.03, 0.034, 0.05), b, hx - 0.006, hy - 0.04, 0));
  for (let i = 0; i < 4; i++) parts.push(box(0.032, 0.003, 0.065 - ((0.008 + i * 0.011) / 0.05) * 0.028, d, hx - 0.006, hy - 0.032 + i * 0.011, 0, FLAT));
  for (const sz of [-1, 1]) {
    parts.push(box(0.008, 0.042, 0.012, b, hx + 0.012, hy - 0.04, sz * 0.021));
    for (let i = 0; i < 3; i++) parts.push(box(0.009, 0.003, 0.013, d, hx + 0.012, hy - 0.054 + i * 0.012, sz * 0.021, FLAT));
  }
  // the face, its brow and nose, the beard, the cobra
  parts.push(box(0.022, 0.03, 0.024, l, hx + 0.008, hy - 0.006, 0));
  parts.push(box(0.004, 0.004, 0.02, d, hx + 0.02, hy + 0.002, 0, FLAT));
  parts.push(box(0.006, 0.008, 0.006, l, hx + 0.021, hy - 0.006, 0, FLAT));
  parts.push(box(0.008, 0.018, 0.008, d, hx + 0.014, hy - 0.028, 0, FLAT));
  parts.push(box(0.008, 0.012, 0.006, K.gold, hx + 0.016, hy + 0.014, 0, FLAT));
  return parts;
}

/** The granite plinth of a sphinx, 0.21 long: a foot, the die with its sunk panel, a cornice. */
function sphinxPlinth(scars) {
  const parts = [
    blk(0.226, 0.016, 0.11, K.graniteShade, 0, 0, 0),
    blk(0.21, 0.064, 0.094, K.granite, 0, 0.016, 0),
    blk(0.222, 0.01, 0.106, K.graniteShade, 0, 0.08, 0),
    blk(0.212, 0.006, 0.098, K.granite, 0, 0.09, 0),
  ];
  for (const sz of [-1, 1]) parts.push(blk(0.17, 0.04, 0.004, K.graniteShade, 0, 0.028, sz * 0.048, FLAT));
  if (scars) {
    // pitted where a bomb of 1917 caught it: the real one still shows the holes
    for (const [x, yy] of [[-0.06, 0.04], [-0.035, 0.058], [0.0, 0.034], [0.028, 0.052], [0.062, 0.038], [0.078, 0.06]]) {
      parts.push(P(G.cyl(0.0045, 0.0045, 0.003, 5), K.graniteDark, x, yy, 0.0505, { r: [RIGHT, 0, 0], noCast: true }));
    }
  }
  return parts;
}

/**
 * Cleopatra's Needle on the river wall: the pink granite obelisk pushed tall on its grey pedestal
 * and steps, a column of carved signs down every face, the bronze clasps at its foot and the
 * gilded cap of its point; a bronze sphinx on either side looking in at it; the granite parapet
 * along the river with a gap and steps going down to the water. Front (+z) is the river.
 */
export function wxNeedle() {
  const g = group();
  const add = (...m) => g.add(...m);
  // The stretch of river wall it stands on: a granite pavement; at its front the parapet, in two
  // halves either side of the stair that goes down to the water.
  add(blk(0.78, 0.008, 0.24, K.graniteShade, 0, 0, -0.01, FLAT));
  for (const sx of [-1, 1]) {
    const x = sx * 0.245;
    add(blk(0.29, 0.04, 0.026, K.granite, x, 0, 0.098));
    add(blk(0.296, 0.008, 0.034, K.graniteShade, x, 0.04, 0.098));
    for (const px of [-0.12, 0, 0.12]) add(blk(0.03, 0.05, 0.034, K.granite, x + px, 0, 0.098));
    // a bronze lion's head with its mooring ring on the river face of the wall
    add(box(0.016, 0.016, 0.008, K.bronze, x + sx * 0.06, 0.024, 0.114, FLAT));
    add(P(G.tor(0.008, 0.0022, 4, 8), K.bronzeDark, x + sx * 0.06, 0.011, 0.119, FLAT));
  }
  // the stair down: treads stepping toward the river, a newel either side
  for (let i = 0; i < 3; i++) add(blk(0.16, 0.007, 0.022, i % 2 ? K.granite : K.graniteShade, 0, 0, 0.098 + i * 0.012 - 0.01));
  for (const sx of [-1, 1]) add(blk(0.02, 0.06, 0.03, K.granite, sx * 0.09, 0, 0.098), P(G.sph(0.012, 6, 4), K.graniteShade, sx * 0.09, 0.066, 0.098));
  // The steps and the pedestal.
  const S = [[0.25, 0.016], [0.214, 0.016], [0.178, 0.016]];
  let y = 0.008;
  for (const [w, h] of S) {
    add(blk(w, h, w, K.graniteShade, 0, y, -0.03));
    y += h;
  }
  add(blk(0.15, 0.02, 0.15, K.granite, 0, y, -0.03));
  add(blk(0.13, 0.12, 0.13, K.granite, 0, y + 0.02, -0.03));
  // the panels of the die, sunk between corner strips
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, -0.03, 0.065, k, y + 0.02);
    s.add(blk(0.084, 0.084, 0.004, K.graniteShade, 0, 0.018, 0.0, FLAT));
    s.add(blk(0.05, 0.03, 0.004, K.bronze, 0, 0.045, 0.003, FLAT));
    g.add(s);
  }
  y += 0.14;
  add(blk(0.148, 0.012, 0.148, K.graniteShade, 0, y, -0.03));
  add(blk(0.122, 0.014, 0.122, K.granite, 0, y + 0.012, -0.03));
  y += 0.026;
  // The obelisk.
  const H = 0.64;
  const W0 = 0.088;
  const W1 = 0.056;
  add(P(frustum(W0, W0, W1, W1, H), K.pink, 0, y, -0.03));
  // its bronze clasps at the corners of the foot
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    add(P(frustum(0.026, 0.026, 0.008, 0.008, 0.03), K.bronze, sx * (W0 / 2 - 0.004), y, -0.03 + sz * (W0 / 2 - 0.004), FLAT));
  }
  // the pyramidion and its gilded cap, a pigeon who has the best seat in London
  add(P(frustum(W1, W1, 0.004, 0.004, 0.062), K.pinkShade, 0, y + H, -0.03));
  add(P(frustum(0.026, 0.026, 0.003, 0.003, 0.028), gilt(), 0, y + H + 0.035, -0.03, FLAT));
  add(...perchedPigeon(0, y + H + 0.066, -0.03, 0.8));
  // the carved signs: a column of them down the middle of every face, following the taper
  const glyph = [
    [0.022, 0.012, 0], [0.012, 0.012, 2], [0.02, 0.006, 0], [0.01, 0.022, 0], [0.018, 0.014, 1],
    [0.012, 0.012, 2], [0.022, 0.008, 0], [0.014, 0.018, 1], [0.02, 0.01, 0], [0.012, 0.012, 2],
  ];
  const slope = (W0 - W1) / 2 / H;
  for (let k = 0; k < 4; k++) {
    const s = group(0, y, -0.03);
    s.rotation.y = k * RIGHT;
    glyph.forEach(([w, h, kind], i) => {
      const gy = 0.06 + i * 0.054;
      const half = W0 / 2 - slope * gy;
      const shape = kind === 2
        ? P(G.cyl(w / 2, w / 2, 0.003, 6), K.pinkDark, (i % 3 - 1) * 0.004, gy, half + 0.0005, { r: [RIGHT - slope, 0, 0], noCast: true })
        : box(w, h, 0.003, K.pinkDark, kind === 1 ? 0.004 : 0, gy, half + 0.0005, { r: [slope, 0, 0], noCast: true });
      s.add(shape);
      if (kind === 1) s.add(box(0.006, 0.006, 0.003, K.pinkDark, -0.008, gy + h / 2, half + 0.0005, { r: [slope, 0, 0], noCast: true }));
    });
    // the two border lines of the column
    for (const sx of [-1, 1]) s.add(beam([sx * 0.019, 0.04, W0 / 2 + 0.0005], [sx * 0.013, 0.6, W0 / 2 - slope * 0.6 + 0.0005], 0.0025, K.pinkShade, FLAT));
    g.add(s);
  }
  // The sphinxes, each on its plinth, looking in at the needle; one still shows its scars.
  for (const sx of [-1, 1]) {
    const plinth = group(sx * 0.255, 0.008, -0.035, ...sphinxPlinth(sx < 0));
    g.add(plinth);
    const sph = group(sx * 0.255, 0.104, -0.035, ...sphinxParts());
    sph.scale.setScalar(1.3);
    sph.rotation.y = sx > 0 ? Math.PI : 0;
    g.add(sph);
  }
  // A gull standing on the head of the east sphinx.
  add(...gull(0.206, 0.104 + 0.135, -0.035, 2.6));
  return g;
}

/** A pigeon sitting at x, y, z, head toward +z, `k` its size. */
function perchedPigeon(x, y, z, k = 1) {
  return [
    ball(1, '#8d93a8', x, y + 0.012 * k, z, { s: [0.012 * k, 0.012 * k, 0.018 * k] }, 6, 4),
    ball(0.008 * k, '#a9afc2', x, y + 0.026 * k, z + 0.01 * k, FLAT, 6, 4),
    box(0.004 * k, 0.003 * k, 0.006 * k, '#ff9a3c', x, y + 0.025 * k, z + 0.019 * k, FLAT),
  ];
}

/** A herring gull standing at x, y, z, turned `turn` about Y. */
function gull(x, y, z, turn = 0) {
  const parts = [
    ball(1, K.white, 0, 0.014, 0, { s: [0.009, 0.01, 0.018] }, 6, 4),
    box(0.02, 0.006, 0.024, '#a9b3c4', 0, 0.018, -0.004, FLAT),
    ball(0.007, K.white, 0, 0.026, 0.014, FLAT, 6, 4),
    box(0.003, 0.003, 0.01, K.gold, 0, 0.025, 0.024, FLAT),
    box(0.002, 0.008, 0.002, '#ff9a3c', 0, 0.004, 0, FLAT),
  ];
  return parts.map((m) => {
    const p = m.position.clone().applyAxisAngle(UP, turn);
    m.position.set(x + p.x, y + p.y, z + p.z);
    m.rotation.y += turn;
    return m;
  });
}

/** A dormer on a mansard: a little gabled window `w` wide whose front is at z, standing on y. */
function dormer(w, h, x, y, z, { wall = K.stone, cap = K.slateDark } = {}) {
  return [
    blk(w, h, 0.03, wall, x, y, z - 0.015),
    box(w * 0.5, h * 0.55, 0.004, K.window, x, y + h * 0.5, z + 0.001, FLAT),
    P(ridgeRoof(mm(w + 0.01), 0.036, mm(w * 0.42)), cap, x, y + h, z - 0.016),
  ];
}

/** Iron cresting along X on a roof ridge: a rail with little spikes. */
function cresting(length, x, y, z, color = K.iron) {
  const out = [box(length, 0.004, 0.004, color, x, y + 0.002, z, FLAT)];
  const n = Math.max(2, Math.round(length / 0.018));
  for (let i = 0; i <= n; i++) out.push(box(0.003, 0.014, 0.003, color, x + (i / n - 0.5) * length, y + 0.009, z, FLAT));
  return out;
}

/** The holes of one storey-stacked front: `cols` bays across `w`, an arcade below, rows above. */
function hotelHoles(w, cols, rows) {
  const holes = [];
  const pitch = (w - 0.03) / cols;
  for (let c = 0; c < cols; c++) {
    const x = mm(-w / 2 + 0.015 + pitch * (c + 0.5));
    holes.push([x, 0.012, mm(pitch * 0.62), 0.036, 1]);
    rows.forEach(([y, tall, kind]) => holes.push([x, y, mm(pitch * 0.48), tall, kind]));
  }
  return holes;
}

/**
 * Charing Cross: the hotel that fronts the station, a French chateau in Portland stone pushed
 * up to six storeys, an arcade along its foot, round-headed windows on the grand floor, three
 * pavilions with tall slate roofs and iron cresting, dormers and chimneys between; behind its
 * west end the train shed, a glass barrel vault on brick walls, running back (-z) and forward
 * (+z) to where the railway leaves for the river (the bridge is `wxHungerford`). The cross that
 * stands in the forecourt is `wxEleanorCross`. Front +z.
 */
export function wxCharingCross() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.56;
  const D = 0.2;
  const H = 0.34;
  const rows = [[0.092, 0.036, 1], [0.152, 0.03, 0], [0.205, 0.028, 0], [0.255, 0.026, 0], [0.3, 0.02, 0]];
  // The body and its four walls.
  add(blk(W - 0.04, H, D - 0.04, K.stoneShade, 0, 0, 0));
  const front = sideOf(0, 0, D / 2, 0);
  front.add(...skin(W, H, hotelHoles(W, 11, rows), K.stone));
  g.add(front);
  for (const k of [1, 3]) {
    const s = sideOf(0, 0, W / 2, k);
    s.add(...skin(D, H, hotelHoles(D, 4, rows), K.stone));
    g.add(s);
  }
  const back = sideOf(0, 0, D / 2, 2);
  back.add(...skin(W, H, hotelHoles(W, 7, rows.slice(1, 4)), K.stoneShade));
  g.add(back);
  // Storey bands, the deep cornice and its balustrade.
  for (const [y, h] of [[0.072, 0.01], [0.135, 0.006], [0.24, 0.005]]) add(box(W + 0.006, h, D + 0.006, K.stoneDark, 0, y, 0));
  add(box(W + 0.02, 0.012, D + 0.02, K.stoneDark, 0, H + 0.006, 0));
  add(box(W + 0.03, 0.008, D + 0.03, K.stone, 0, H + 0.016, 0));
  // a stone balcony along the grand floor with its iron rail
  add(box(W + 0.012, 0.006, D + 0.024, K.stoneDark, 0, 0.088, 0));
  add(box(W + 0.012, 0.003, 0.003, K.iron, 0, 0.104, D / 2 + 0.011, FLAT));
  // The mansard over the whole length, with dormers and chimney stacks.
  add(P(frustum(W, D, W - 0.07, D - 0.09, 0.075), K.slate, 0, H + 0.02, 0));
  for (let i = 0; i < 6; i++) {
    const x = mm(-0.17 + i * 0.068);
    add(...dormer(0.026, 0.03, x, H + 0.024, D / 2 - 0.006));
  }
  add(...cresting(W - 0.09, 0, H + 0.095, 0));
  for (const x of [-0.12, 0.0, 0.12]) {
    add(blk(0.03, 0.06, 0.018, K.brick, x, H + 0.06, -0.02), blk(0.036, 0.008, 0.024, K.stoneDark, x, H + 0.12, -0.02));
    for (const dx of [-0.008, 0.008]) add(cyl(0.004, 0.004, 0.014, 5, K.brickDark, x + dx, H + 0.128, -0.02, FLAT));
  }
  // The three pavilions, standing forward and up, each under a tall pyramid of slate.
  for (const [x, w, extra] of [[-W / 2 + 0.055, 0.11, 0.05], [0, 0.1, 0.07], [W / 2 - 0.055, 0.11, 0.05]]) {
    const top = H + extra;
    add(blk(w - 0.04, top, D - 0.04, K.stone, x, 0, 0));
    for (const sx of [-1, 1]) add(blk(0.01, top, 0.03, K.stone, x + sx * (w / 2 - 0.005), 0, D / 2 - 0.008));
    add(blk(w, top - H, D - 0.012, K.stone, x, H, 0));
    const p = sideOf(x, 0, D / 2 + 0.007, 0);
    let holes = hotelHoles(w, 2, [...rows, [0.345, 0.024, 1]].filter(([y]) => y < top - 0.03));
    // the middle one is the way in: a tall arched door where the arcade and the first windows were
    if (x === 0) holes = [...holes.filter(([, y]) => y > 0.13), [0, 0, 0.056, 0.084, 1]];
    p.add(...skin(w, top, holes, K.stone));
    // quoins up its edges, a pediment over the grand floor
    for (const sx of [-1, 1]) for (let q = 0; q < 9; q++) p.add(box(0.012, 0.014, 0.004, q % 2 ? K.stone : K.carved, sx * (w / 2 - 0.006), 0.02 + q * (top - 0.04) / 8, 0.002, FLAT));
    p.add(P(holed(mm(w * 0.7), 0.004, 0.008, [], [[0, 0.024]]), K.carved, 0, 0.132, 0));
    g.add(p);
    add(box(w + 0.014, 0.012, D + 0.028, K.stoneDark, x, top + 0.006, 0));
    add(P(frustum(w + 0.004, D + 0.006, 0.024, mm((D + 0.006) * 0.55), 0.13), K.slateDark, x, top + 0.012, 0));
    add(...cresting(0.026, x, top + 0.142, 0), blk(0.006, 0.04, 0.006, K.iron, x, top + 0.142, 0, FLAT));
    add(P(G.sph(0.007, 6, 4), gilt(), x, top + 0.186, 0, FLAT));
    add(...dormer(0.03, 0.036, x, top + 0.024, D / 2 + 0.001, { cap: K.slate }));
  }
  // The station entrance: a glass-and-iron canopy along the arcade, lamps on brackets.
  add(box(0.26, 0.008, 0.07, K.green, 0, 0.124, D / 2 + 0.035), box(0.25, 0.004, 0.06, K.glass, 0, 0.13, D / 2 + 0.035, FLAT));
  for (const x of [-0.12, -0.06, 0.06, 0.12]) add(blk(0.006, 0.124, 0.006, K.green, x, 0, D / 2 + 0.066, FLAT));
  for (const x of [-0.16, 0.16]) add(P(G.sph(0.01, 6, 4), glow(K.cream, '#ffd27a', 0.7), x, 0.06, D / 2 + 0.012, FLAT));

  // The train shed behind the west end: brick walls, a glass vault on iron ribs, the tracks.
  const SX = -0.42;
  const SW = 0.24;
  const SZ0 = -0.26;
  const SZ1 = 0.46;
  const SL = SZ1 - SZ0;
  const SC = (SZ0 + SZ1) / 2;
  for (const sx of [-1, 1]) {
    const wall = group(SX + sx * (SW / 2 - 0.01), 0, SC);
    wall.rotation.y = sx * RIGHT;
    wall.add(P(holed(mm(SL), 0.13, 0.02, bays(9, SL / 9, (x) => [[x, 0.02, 0.05, 0.07, 1]]), null, 5), K.brick, 0, 0, -0.01));
    wall.add(box(SL - 0.01, 0.12, 0.004, K.night, 0, 0.06, -0.012, FLAT));
    wall.add(box(SL, 0.012, 0.03, K.stoneShade, 0, 0.13, 0));
    g.add(wall);
  }
  const vault = P(G.cyl(SW / 2, SW / 2, mm(SL), 12, Math.PI), glow(K.glass, '#7fd8f0', 0.18), SX, 0.142, SC, { r: [RIGHT, RIGHT, 0] });
  add(vault);
  for (let i = 0; i <= 8; i++) {
    const z = SZ0 + (SL * i) / 8;
    add(P(G.tor(SW / 2 + 0.004, 0.005, 3, 12, Math.PI), K.green, SX, 0.142, z, FLAT));
  }
  add(box(0.012, 0.012, SL, K.green, SX, 0.142 + SW / 2, SC, FLAT));
  // the gable at the river end, a half-moon of glass with its ribs fanning out
  add(P(G.cyl(SW / 2, SW / 2, 0.006, 12, Math.PI), glow(K.glass, '#7fd8f0', 0.18), SX, 0.142, SZ1, { r: [RIGHT, -RIGHT, 0], noCast: true }));
  for (let i = 1; i < 6; i++) {
    const a = (i / 6) * Math.PI;
    add(beam([SX, 0.142, SZ1 + 0.004], [SX + Math.cos(a) * SW / 2, 0.142 + Math.sin(a) * SW / 2, SZ1 + 0.004], 0.004, K.green, FLAT));
  }
  add(box(SW, 0.01, 0.016, K.green, SX, 0.142, SZ1, FLAT));
  add(P(G.cyl(SW / 2, SW / 2, 0.006, 12, Math.PI), glow(K.glass, '#7fd8f0', 0.18), SX, 0.142, SZ0, { r: [RIGHT, -RIGHT, 0], noCast: true }));
  add(box(SW, 0.01, 0.016, K.green, SX, 0.142, SZ0, FLAT));
  // the platform deck on the arches; a train waiting on the east road (the west one is the
  // bridge's train, which comes and goes)
  add(blk(SW - 0.03, 0.01, SL, '#8e7f74', SX, 0.09, SC, FLAT));
  add(blk(0.022, 0.012, SL - 0.04, K.stoneShade, SX + 0.008, 0.09, SC - 0.02, FLAT));
  add(...trainParts(3).map((m) => {
    m.position.x += SX + 0.05;
    m.position.y += 0.1;
    m.position.z += SZ1 - 0.06;
    return m;
  }));
  return g;
}

/**
 * The Eleanor Cross in the station forecourt: a Gothic spire of pale stone on octagonal steps,
 * a lower stage of eight gabled niches with a crowned figure in each, a second of open tracery
 * with its pinnacles, a lantern, and the tall crocketed spire with a cross on its point.
 */
export function wxEleanorCross() {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = K.stone;
  const D = K.stoneShade;
  let y = 0;
  [[0.085, 0.012], [0.072, 0.012], [0.06, 0.012]].forEach(([r, h], i) => {
    add(cyl(r, r, h, 8, i % 2 ? S : D, 0, y, 0));
    y += h;
  });
  add(cyl(0.05, 0.052, 0.014, 8, D, 0, y, 0));
  y += 0.014;
  // the lower stage: eight niches under gables, each with a crowned figure
  add(cyl(0.04, 0.04, 0.09, 8, S, 0, y, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    const s = group(Math.sin(a) * 0.04, y, Math.cos(a) * 0.04);
    s.rotation.y = a;
    s.add(P(holed(0.034, 0.072, 0.006, [[0, 0.01, 0.02, 0.04, 3]], [[0, 0.096]], 4), S, 0, 0, -0.002));
    s.add(box(0.02, 0.06, 0.003, K.window, 0, 0.04, -0.004, FLAT));
    s.add(cyl(0.004, 0.006, 0.03, 5, K.carved, 0, 0.012, -0.002, FLAT), P(G.sph(0.005, 5, 4), K.carved, 0, 0.047, -0.002, FLAT));
    s.add(box(0.008, 0.003, 0.003, gilt(), 0, 0.053, -0.002, FLAT));
    g.add(s);
    // a pinnacle on every angle
    const b = (i / 8) * TAU;
    add(cyl(0.004, 0.004, 0.08, 4, D, Math.sin(b) * 0.046, y, Math.cos(b) * 0.046, FLAT));
    add(P(G.cone(0.007, 0.026, 4), S, Math.sin(b) * 0.046, y + 0.093, Math.cos(b) * 0.046, FLAT));
  }
  y += 0.09;
  add(cyl(0.048, 0.044, 0.01, 8, D, 0, y, 0));
  y += 0.01;
  // the second stage: open tracery round a core, pinnacles round its top
  add(cyl(0.02, 0.02, 0.08, 8, S, 0, y, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    const s = group(Math.sin(a) * 0.031, y, Math.cos(a) * 0.031);
    s.rotation.y = a;
    s.add(P(holed(0.024, 0.062, 0.005, [[0, 0.008, 0.014, 0.03, 3]], [[0, 0.08]], 4), S, 0, 0, -0.0025));
    g.add(s);
    const b = (i / 8) * TAU;
    add(P(G.cone(0.005, 0.03, 4), D, Math.sin(b) * 0.034, y + 0.075, Math.cos(b) * 0.034, FLAT));
  }
  y += 0.08;
  add(cyl(0.032, 0.03, 0.008, 8, D, 0, y, 0));
  y += 0.008;
  // the lantern and the spire with its crockets
  add(cyl(0.016, 0.018, 0.05, 8, S, 0, y, 0));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    add(box(0.008, 0.026, 0.004, K.window, Math.sin(a) * 0.017, y + 0.025, Math.cos(a) * 0.017, { r: [0, a, 0], noCast: true }));
  }
  y += 0.05;
  add(P(G.cone(0.02, 0.14, 8), S, 0, y + 0.07, 0));
  for (let i = 0; i < 4; i++) {
    for (let k = 0; k < 4; k++) {
      const f = 0.15 + k * 0.2;
      const a = (k / 4) * TAU + i * 0.4;
      const r = 0.02 * (1 - f) + 0.003;
      add(box(0.006, 0.004, 0.006, D, Math.sin(a) * r, y + f * 0.14, Math.cos(a) * r, FLAT));
    }
  }
  y += 0.14;
  add(P(G.sph(0.006, 6, 4), D, 0, y, 0, FLAT));
  add(box(0.005, 0.03, 0.005, S, 0, y + 0.018, 0, FLAT), box(0.018, 0.005, 0.005, S, 0, y + 0.024, 0, FLAT));
  return g;
}

/** A little electric train along Z, nose toward +z: `cars` coaches, about 0.06 wide. */
function trainParts(cars, { body = '#f4efe2', band = '#2f9a9a', nose = K.gold } = {}) {
  const parts = [];
  const L = 0.16;
  for (let i = 0; i < cars; i++) {
    const z = -i * (L + 0.008);
    parts.push(blk(0.056, 0.052, L, body, 0, 0.008, z - L / 2));
    parts.push(box(0.058, 0.012, L, band, 0, 0.034, z - L / 2, FLAT));
    for (let w = 0; w < 4; w++) for (const sx of [-1, 1]) parts.push(box(0.003, 0.014, 0.026, K.window, sx * 0.0285, 0.046, z - 0.02 - w * 0.04, FLAT));
    parts.push(P(squareDome(0.056, L, [[1, 0], [0.82, 0.01], [0, 0.014]]), '#a9b0bf', 0, 0.06, z - L / 2));
    for (const dz of [-0.03, -L + 0.03]) parts.push(box(0.05, 0.01, 0.024, K.night, 0, 0.004, z + dz, FLAT));
  }
  // the cab end: a sloping nose in yellow, its windscreen and lamps
  parts.push(P(frustum(0.056, 0.03, 0.05, 0.012, 0.03, 0, -0.008), nose, 0, 0.008, 0.015));
  parts.push(box(0.044, 0.016, 0.004, K.window, 0, 0.05, 0.002, { r: [-0.3, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) parts.push(P(G.sph(0.005, 5, 4), glow(K.white, '#fff2c0', 0.8), sx * 0.018, 0.022, 0.03, FLAT));
  return parts;
}

/**
 * Hungerford Bridge and the Golden Jubilee footbridges, running along Z from the mouth of the
 * Charing Cross shed (z = -0.645) over the Embankment and out across the river (+z): a brick
 * viaduct of arches over the land, then iron girders on a pier in the stream, the rail deck 0.1
 * up; either side a white footbridge hung from leaning pylons by fans of cables, a stair down to
 * the Embankment at its land end, walkers on it. A train runs out over the river and back.
 * The bank is at z = 0.225; the river below it lies 0.08 under the land.
 */
export function wxHungerford({ bank = 0.2 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const Z0 = -0.645;
  const Z1 = 0.645;
  const BANK = bank;
  const DECK = 0.1;
  const RAIL = '#6d7c93';
  const RAILD = '#55637a';
  const BRICK = K.brick;
  const WHITE = '#fbf7ee';
  const DOWN = -0.085;
  // The viaduct over the land: a wall of arches each side, the infill between.
  const land = BANK - Z0;
  const n = 6;
  const arches = Array.from({ length: n }, (_, i) => [mm(-land / 2 + (land / n) * (i + 0.5)), 0.036, 0.04]);
  for (const sx of [-1, 1]) {
    const w = P(archWall(mm(land), 0, DECK - 0.012, 0.02, arches), BRICK, sx * 0.045, 0, (Z0 + BANK) / 2, { r: [0, RIGHT, 0] });
    add(w);
  }
  for (const [cx] of arches) add(box(0.07, 0.05, 0.004, K.night, 0, 0.026, (Z0 + BANK) / 2 + cx, { r: [0, RIGHT, 0], noCast: true }));
  add(blk(0.07, 0.012, land, BRICK, 0, DECK - 0.03, (Z0 + BANK) / 2, FLAT));
  // piers between the arches standing proud, a stone band under the deck
  for (let i = 0; i <= n; i++) {
    const z = Z0 + (land / n) * i;
    for (const sx of [-1, 1]) add(blk(0.014, DECK - 0.012, 0.024, K.brickDark, sx * 0.058, 0, z));
  }
  add(blk(0.122, 0.012, land, K.stoneShade, 0, DECK - 0.012, (Z0 + BANK) / 2));
  // The river: an abutment at the bank, a pier in mid-stream, the girders across.
  add(blk(0.13, DECK - 0.012 - DOWN, 0.06, K.granite, 0, DOWN, BANK + 0.02));
  const PIER = 0.47;
  add(blk(0.1, DECK - 0.012 - DOWN, 0.05, K.granite, 0, DOWN, PIER));
  add(P(G.cyl(0.05, 0.05, mm(DECK - 0.012 - DOWN), 6, Math.PI), K.granite, 0, (DECK - 0.012 + DOWN) / 2, PIER + 0.025, { r: [0, 0, 0] }));
  add(blk(0.11, 0.008, 0.06, K.graniteShade, 0, DECK - 0.02, PIER));
  const span0 = BANK + 0.05;
  const spanL = Z1 - span0;
  add(blk(0.12, 0.012, spanL, RAILD, 0, DECK - 0.012, span0 + spanL / 2));
  for (const sx of [-1, 1]) {
    const x = sx * 0.055;
    add(box(0.008, 0.008, spanL, RAIL, x, DECK + 0.045, span0 + spanL / 2));
    add(box(0.008, 0.008, spanL, RAIL, x, DECK + 0.004, span0 + spanL / 2));
    const m = 8;
    for (let i = 0; i <= m; i++) {
      const z = span0 + (spanL * i) / m;
      add(box(0.006, 0.042, 0.006, RAIL, x, DECK + 0.025, z, FLAT));
      if (i < m) add(beam([x, DECK + 0.004, z], [x, DECK + 0.045, z + spanL / m], 0.004, RAILD, FLAT));
    }
  }
  // the tracks along the whole length
  for (const tx of [-0.028, 0.028]) {
    for (const sx of [-1, 1]) add(box(0.003, 0.004, Z1 - Z0, '#9aa3b4', tx + sx * 0.011, DECK + 0.002, 0, FLAT));
  }
  add(blk(0.1, 0.002, Z1 - Z0, '#8e7f74', 0, DECK - 0.001, 0, FLAT));
  // signal posts along the line
  for (const z of [-0.3, 0.1]) {
    add(blk(0.004, 0.06, 0.004, K.iron, 0.05, DECK, z, FLAT), box(0.012, 0.018, 0.008, K.night, 0.05, DECK + 0.066, z, FLAT));
    add(P(G.sph(0.0035, 5, 4), glow('#7dff9a', '#3cff6e', 0.9), 0.05, DECK + 0.07, z + 0.005, FLAT));
  }

  // The footbridges, one each side, from their stair on the land out over the river.
  const F0 = -0.08;
  const FL = Z1 - F0;
  const FC = F0 + FL / 2;
  for (const sx of [-1, 1]) {
    const fx = sx * 0.12;
    add(blk(0.06, 0.008, FL, WHITE, fx, DECK - 0.008, FC));
    add(blk(0.052, 0.002, FL, '#d9cfbe', fx, DECK, FC, FLAT));
    for (const ex of [-1, 1]) add(box(0.003, 0.003, FL, WHITE, fx + ex * 0.028, DECK + 0.03, FC, FLAT));
    for (let i = 0; i <= 12; i++) for (const ex of [-1, 1]) add(box(0.002, 0.03, 0.002, WHITE, fx + ex * 0.028, DECK + 0.015, F0 + (FL * i) / 12, FLAT));
    // struts down to the girders and the pier
    for (const z of [0.0, BANK + 0.03, PIER]) add(beam([fx, DECK - 0.008, z], [sx * 0.062, DECK - 0.03, z], 0.006, WHITE, FLAT));
    // the leaning pylons, each with its fan of cables
    for (const [pz, k] of [[0.02, 0], [PIER, 1]]) {
      const foot = [sx * 0.15, k ? DOWN + 0.04 : 0.0, pz];
      const top = [sx * 0.165, 0.36 + k * 0.03, pz];
      if (k) add(blk(0.04, 0.045, 0.04, K.granite, sx * 0.15, DOWN, pz));
      else add(blk(0.03, 0.012, 0.03, K.granite, sx * 0.15, 0, pz));
      add(rod(foot, top, 0.007, WHITE, 6));
      add(P(G.sph(0.009, 6, 4), WHITE, top[0], top[1], top[2], FLAT));
      for (const dz of [-0.2, -0.12, -0.05, 0.05, 0.12, 0.2]) {
        const end = [fx + sx * 0.028, DECK + 0.002, pz + dz];
        if (end[2] < F0 || end[2] > Z1) continue;
        add(beam(top, end, 0.0022, '#e8e2d6', FLAT));
      }
      // a back-stay to the bank or the pier
    }
    // lamps along the rail
    for (let i = 0; i < 6; i++) add(P(G.sph(0.004, 5, 4), glow(K.cream, '#ffe08a', 0.7), fx + sx * 0.028, DECK + 0.034, F0 + 0.05 + i * 0.12, FLAT));
    // the stair down to the Embankment, toward -z
    for (let i = 0; i < 8; i++) add(blk(0.05, mm(DECK - i * 0.0125), 0.016, i % 2 ? WHITE : '#ece4d4', fx, 0, F0 - 0.008 - i * 0.016));
    add(box(0.003, 0.003, 0.14, WHITE, fx + sx * 0.026, DECK - 0.02, F0 - 0.07, { r: [-0.64, 0, 0], noCast: true }));
  }
  // People out on the footbridges, looking at the view: one with a camera, one with a dog.
  const walkers = [[-0.12, -0.02, '#e4483c', 0], [-0.12, 0.3, '#ffcb47', 1], [0.12, 0.12, '#3a6fd4', 2], [0.12, 0.5, '#7b4fd0', 0], [-0.13, 0.56, '#2fb8a8', 1]];
  for (const [x, z, c, k] of walkers) {
    const p = group(x, DECK, z, ...personParts(c, { head: SKIN[k] }));
    p.scale.setScalar(0.62);
    add(p);
  }
  add(box(0.012, 0.008, 0.01, K.night, -0.12 + 0.012, DECK + 0.075, 0.3 + 0.008, FLAT));
  // The train: out of the shed, over the river and off the face, and in again later.
  const train = fuse('wxHungerfordTrain', () => trainParts(3));
  train.position.set(-0.028, DECK, Z0);
  add(train);
  g.userData.tick = (env, ph = 0) => {
    const c = (env.t + ph * 3) % 18;
    // Out (nose first, toward +z) for 6 s, gone for 3, back in (nose first, toward -z) for 6.
    const k = c < 6 ? smooth(c / 6) : c < 9 ? 1 : c < 15 ? 1 - smooth((c - 9) / 6) : 0;
    const out = c < 9;
    train.rotation.y = out ? 0 : Math.PI;
    const z = lerp(Z0 - 0.15, Z1 + 0.6, k);
    train.position.z = out ? z : z - 0.34;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * The old paddle steamer moored along the Embankment as a pub, bow toward +x, about 0.42 long:
 * a black hull with its white rubbing band and red boot-top, the paddle boxes either side with
 * their fans, a long white saloon with round windows, the buff funnel with its black top, a mast
 * and bunting, parasols and drinkers on the upper deck, a gangway to the wall (-z), and somebody
 * fishing off the stern. Floats on the water.
 */
export function wxPaddleSteamer() {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = 0.42;
  const B = 0.1;
  const BLACK = '#2c2a35';
  // The hull: a block with a pointed bow and a rounded stern, the bands along it.
  const hull = new THREE.Shape();
  hull.moveTo(-L / 2 + 0.03, -B / 2);
  hull.lineTo(L / 2 - 0.08, -B / 2);
  hull.quadraticCurveTo(L / 2 - 0.01, -B / 2 + 0.01, L / 2, 0);
  hull.quadraticCurveTo(L / 2 - 0.01, B / 2 - 0.01, L / 2 - 0.08, B / 2);
  hull.lineTo(-L / 2 + 0.03, B / 2);
  hull.quadraticCurveTo(-L / 2, B / 2, -L / 2, 0);
  hull.quadraticCurveTo(-L / 2, -B / 2, -L / 2 + 0.03, -B / 2);
  const hullGeo = (inset, key) => geo(`wxSteamerHull|${key}`, () => {
    const g2 = slab(hull, 0, 1);
    g2.scale(1 - inset, 1, 1 - inset * 3);
    return g2;
  });
  add(P(hullGeo(0, 'a'), '#d9473c', 0, -0.03, 0, { s: [1, 0.016, 1] }));
  add(P(hullGeo(0, 'a'), BLACK, 0, -0.014, 0, { s: [1, 0.05, 1] }));
  add(P(hullGeo(-0.012, 'b'), K.white, 0, 0.026, 0, { s: [1, 0.008, 1], noCast: true }));
  add(P(hullGeo(0.012, 'c'), '#c99a62', 0, 0.036, 0, { s: [1, 0.004, 1], noCast: true }));
  // The paddle boxes: half-drums each side with a fan of slats and a crown.
  for (const sz of [-1, 1]) {
    const z = sz * (B / 2 + 0.012);
    add(P(G.cyl(0.05, 0.05, 0.024, 10, Math.PI), BLACK, 0.02, 0.016, z, { r: [RIGHT, -RIGHT, 0] }));
    for (let i = 1; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      add(beam([0.02, 0.018, z + sz * 0.0125], [0.02 + Math.cos(a) * 0.046, 0.018 + Math.sin(a) * 0.046, z + sz * 0.0125], 0.004, '#c99a62', FLAT));
    }
    add(P(G.tor(0.048, 0.003, 3, 10, Math.PI), '#c99a62', 0.02, 0.018, z + sz * 0.0125, FLAT));
    add(box(0.012, 0.008, 0.026, K.gold, 0.02, 0.068, z, FLAT));
  }
  // The saloon: white, with round windows, a teak rail round its roof.
  const SL = 0.26;
  add(blk(SL, 0.05, B - 0.02, K.white, -0.03, 0.04, 0));
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      add(P(G.cyl(0.007, 0.007, 0.003, 6), K.window, -0.03 - SL / 2 + 0.016 + i * 0.029, 0.066, sz * (B / 2 - 0.009), { r: [RIGHT, 0, 0], noCast: true }));
    }
  }
  add(blk(SL + 0.012, 0.006, B - 0.008, '#c99a62', -0.03, 0.09, 0));
  for (const sz of [-1, 1]) add(...[0, 1].map((k) => box(SL + 0.01, 0.003, 0.003, K.white, -0.03, 0.105 + k * 0.012, sz * (B / 2 - 0.006), FLAT)));
  for (let i = 0; i <= 10; i++) for (const sz of [-1, 1]) add(box(0.002, 0.024, 0.002, K.white, -0.03 - SL / 2 + (SL * i) / 10, 0.108, sz * (B / 2 - 0.006), FLAT));
  // the wheelhouse forward, the funnel amidships, the mast at the bow
  add(blk(0.04, 0.04, 0.05, K.white, 0.1, 0.096, 0), box(0.03, 0.012, 0.052, K.window, 0.1, 0.122, 0, FLAT));
  add(P(ridgeRoof(0.054, 0.06, 0.012), '#c99a62', 0.1, 0.136, 0, { r: [0, RIGHT, 0] }));
  const funnel = group(0.02, 0.096, 0);
  funnel.rotation.z = 0.16;
  funnel.add(cyl(0.017, 0.019, 0.11, 8, '#e7b45c'), cyl(0.0175, 0.0175, 0.025, 8, BLACK, 0, 0.105, 0));
  add(funnel);
  add(blk(0.005, 0.2, 0.005, K.woodDark, L / 2 - 0.05, 0.04, 0, FLAT));
  // bunting from the bow up to the masthead and down to the stern
  const flags = ['#e4483c', K.white, '#3a6fd4', K.gold];
  const line = (a, b, n) => {
    add(beam(a, b, 0.0015, K.night, FLAT));
    for (let i = 1; i < n; i++) {
      const k = i / n;
      const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - 0.006, a[2]];
      add(P(G.cone(0.006, 0.012, 3), flags[i % 4], p[0], p[1], p[2], { r: [Math.PI, 0, 0], noCast: true }));
    }
  };
  line([L / 2 - 0.005, 0.05, 0], [L / 2 - 0.05, 0.24, 0], 4);
  line([L / 2 - 0.05, 0.24, 0], [-L / 2 + 0.01, 0.1, 0], 9);
  const flag = live(group(L / 2 - 0.05, 0.236, 0));
  flag.add(box(0.03, 0.018, 0.002, '#e4483c', -0.016, 0, 0, FLAT), box(0.03, 0.005, 0.0025, K.white, -0.016, 0, 0, FLAT));
  add(flag);
  // On the upper deck: two parasols over tables, drinkers, a seagull on the funnel's lip.
  for (const [x, c, k] of [[-0.1, '#2f9a6a', 0], [-0.02 - 0.06, '#e4483c', 1]]) {
    const px = k ? -0.03 + 0.08 : x;
    add(cyl(0.012, 0.012, 0.004, 6, K.white, px, 0.096, 0, FLAT), blk(0.003, 0.05, 0.003, K.white, px, 0.096, 0, FLAT));
    add(P(G.cone(0.038, 0.022, 8), c, px, 0.157, 0));
    for (const [dz, col, s] of [[-0.022, k ? '#3a6fd4' : '#ffcb47', 0], [0.022, k ? '#ff8fb0' : '#7b4fd0', 2]]) {
      const p = group(px, 0.096, dz, ...personParts(col, { head: SKIN[s] }));
      p.scale.setScalar(0.38);
      add(p);
    }
  }
  add(...gull(0.035, 0.205, 0, 1.2));
  // Lifebuoys on the rail, hanging baskets along the saloon.
  for (const x of [-0.14, 0.06]) for (const sz of [-1, 1]) add(P(G.tor(0.009, 0.003, 4, 8), '#ff7a3c', x, 0.07, sz * (B / 2 + 0.002), FLAT));
  for (const x of [-0.12, -0.06, 0.0]) add(P(G.ico(0.008, 0), '#ff6fa8', x, 0.084, -(B / 2 + 0.004), FLAT));
  // The gangway to the wall, and an angler on the stern with his line in the water.
  add(beam([-0.04, 0.042, -B / 2], [-0.04, 0.09, -B / 2 - 0.12], 0.024, '#c99a62'));
  for (const sx of [-1, 1]) add(beam([-0.04 + sx * 0.012, 0.064, -B / 2], [-0.04 + sx * 0.012, 0.112, -B / 2 - 0.12], 0.0025, K.white, FLAT));
  const angler = group(-L / 2 + 0.03, 0.04, 0.02, ...personParts('#2f7d5b', { head: SKIN[1], hat: '#e7b45c' }));
  angler.scale.setScalar(0.45);
  add(angler);
  add(beam([-L / 2 + 0.03, 0.09, 0.02], [-L / 2 - 0.07, 0.15, 0.05], 0.002, K.woodDark, FLAT));
  add(beam([-L / 2 - 0.07, 0.15, 0.05], [-L / 2 - 0.07, 0.0, 0.05], 0.0008, K.white, FLAT));
  add(P(G.sph(0.004, 5, 4), '#e4483c', -L / 2 - 0.07, 0.004, 0.05, FLAT));
  g.userData.tick = (env, ph = 0) => {
    flag.rotation.y = Math.sin(env.t * 3.1 + ph) * 0.35;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}
wxPaddleSteamer.level = 'water';

/**
 * The bandstand of Embankment Gardens: an octagon of iron columns on a stone base with steps,
 * lacework brackets, an ogee roof of green and cream stripes with a gilt finial; a brass band
 * inside (the tuba's bell catches the sun), the conductor's arm going. About 0.3 across.
 */
export function wxBandstand({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.13;
  add(cyl(R + 0.012, R + 0.016, 0.03, 8, K.stoneShade, 0, 0, 0));
  add(cyl(R + 0.004, R + 0.004, 0.006, 8, K.stone, 0, 0.03, 0));
  for (let i = 0; i < 3; i++) add(blk(0.07, 0.03 - i * 0.01, 0.014, i % 2 ? K.stone : K.stoneShade, 0, 0, R + 0.02 + i * 0.012));
  // the railing round the floor, open at the steps
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    const b = ((i + 1) / 8) * TAU + TAU / 16;
    const p = (t, h) => [Math.sin(t) * (R - 0.004), 0.036 + h, Math.cos(t) * (R - 0.004)];
    const mid = (a + b) / 2;
    if (Math.abs(((mid + TAU) % TAU)) < 0.2 || Math.abs(mid - TAU) < 0.2) continue;
    add(beam(p(a, 0.03), p(b, 0.03), 0.004, K.green, FLAT));
    for (let k = 1; k < 4; k++) {
      const t = a + ((b - a) * k) / 4;
      add(box(0.003, 0.03, 0.003, K.green, Math.sin(t) * (R - 0.004), 0.051, Math.cos(t) * (R - 0.004), FLAT));
    }
  }
  // The columns, with lacy brackets at their heads, and the roof.
  const TOP = 0.2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16;
    const x = Math.sin(a) * R;
    const z = Math.cos(a) * R;
    add(cyl(0.005, 0.006, TOP - 0.036, 6, K.green, x, 0.036, z));
    add(P(G.tor(0.014, 0.0025, 3, 8, Math.PI), K.cream, x * 0.9, TOP - 0.018, z * 0.9, { r: [0, a + RIGHT, 0], noCast: true }));
  }
  add(cyl(R + 0.02, R + 0.016, 0.012, 8, K.cream, 0, TOP, 0));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    add(P(G.cone(0.006, 0.012, 3), K.green, Math.sin(a) * (R + 0.018), TOP - 0.006, Math.cos(a) * (R + 0.018), { r: [Math.PI, 0, 0], noCast: true }));
  }
  const OGEE = [[1, 0], [0.96, 0.08], [0.82, 0.22], [0.6, 0.4], [0.42, 0.58], [0.3, 0.78], [0.24, 0.92], [0.0, 1.0]];
  const roofR = R + 0.03;
  for (let i = 0; i < 8; i++) {
    add(P(turned(OGEE.map(([r, y]) => [mm(r * roofR), mm(y * 0.13)]), 8, TAU / 8, (i / 8) * TAU), i % 2 ? K.green : K.cream, 0, TOP + 0.012, 0));
  }
  add(cyl(0.012, 0.016, 0.02, 8, K.green, 0, TOP + 0.13, 0));
  add(P(turned([[0, 0], [0.01, 0], [0.012, 0.012], [0.004, 0.024], [0.006, 0.03], [0, 0.05]], 6), gilt(), 0, TOP + 0.148, 0, FLAT));
  // The band: four players round the music stands, their instruments catching the sun.
  const Q = rng(seed);
  const coats = ['#e4483c', '#e4483c', '#3a6fd4', '#e4483c'];
  const brass = glow(K.gold, '#ffab00', 0.4);
  [[-0.06, -0.04], [0.06, -0.04], [-0.07, 0.03], [0.065, 0.035]].forEach(([x, z], i) => {
    const p = group(x, 0.036, z, ...personParts(coats[i], { head: SKIN[Math.floor(Q() * 3)], hat: K.night }));
    p.scale.setScalar(0.7);
    add(p);
    if (i === 0) add(P(G.tor(0.016, 0.006, 4, 10), brass, x + 0.012, 0.11, z + 0.016, { r: [0.3, 0, 0], noCast: true }), P(G.cone(0.016, 0.02, 8), brass, x + 0.02, 0.13, z + 0.02, { noCast: true }));
    else add(beam([x + 0.006, 0.1, z + 0.016], [x + 0.03, 0.09, z + 0.05], 0.004, brass, FLAT), P(G.cone(0.008, 0.012, 6), brass, x + 0.032, 0.088, z + 0.054, { r: [-1.2, 0, 0], noCast: true }));
    add(blk(0.002, 0.07, 0.002, K.iron, x * 0.5, 0.036, z * 0.5 + 0.02, FLAT), box(0.026, 0.018, 0.002, K.white, x * 0.5, 0.11, z * 0.5 + 0.022, { r: [-0.5, 0, 0], noCast: true }));
  });
  const conductor = group(0, 0.036, 0.075);
  conductor.add(...personParts(K.night, { head: SKIN[0] }));
  conductor.scale.setScalar(0.72);
  conductor.rotation.y = Math.PI;
  add(conductor);
  const arm = live(group(0.016, 0.135, 0.07));
  arm.add(box(0.004, 0.004, 0.034, K.night, 0, 0, -0.017, FLAT), box(0.002, 0.002, 0.03, K.white, 0, 0.004, -0.044, FLAT));
  add(arm);
  g.userData.tick = (env, ph = 0) => {
    arm.rotation.x = Math.sin(env.t * 5.2 + ph) * 0.5 - 0.4;
    arm.rotation.y = Math.sin(env.t * 2.6 + ph) * 0.4;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * Embankment station's little river front: a single storey of Portland stone with a deep glass
 * canopy on iron brackets, the open doorway dark (people go in there), a lamp on a post,
 * the flower seller under the canopy. Front +z, about 0.3 wide.
 */
export function wxEmbankmentStation() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.3;
  const D = 0.14;
  const H = 0.125;
  add(blk(W - 0.03, H, D - 0.04, K.stoneShade, 0, 0, -0.01));
  const front = sideOf(0, 0, D / 2, 0);
  front.add(...skin(W, H, [[0, 0.0, 0.08, 0.06, 1], [-0.1, 0.03, 0.05, 0.05, 1], [0.1, 0.03, 0.05, 0.05, 1]], K.stone, { dark: K.night }));
  g.add(front);
  for (const k of [1, 3]) {
    const s = sideOf(0, 0, W / 2, k);
    s.add(...skin(D, H, [[0, 0.03, 0.04, 0.05, 1]], K.stone));
    g.add(s);
  }
  add(box(W + 0.012, 0.012, D + 0.012, K.stoneDark, 0, H + 0.006, 0));
  add(box(W - 0.04, 0.03, D - 0.04, K.stone, 0, H + 0.025, -0.006));
  // the parapet's central block, where a sign would be (left plain)
  add(blk(0.1, 0.034, 0.014, K.stone, 0, H + 0.012, D / 2 - 0.01));
  add(box(0.08, 0.02, 0.004, K.stoneShade, 0, H + 0.029, D / 2 - 0.002, FLAT));
  add(P(G.tor(0.009, 0.002, 3, 10), K.stoneDark, 0, H + 0.029, D / 2 + 0.0, FLAT));
  // the canopy
  add(box(W + 0.03, 0.006, 0.07, K.green, 0, H - 0.006, D / 2 + 0.035), box(W + 0.02, 0.003, 0.064, glow(K.glass, '#7fd8f0', 0.2), 0, H - 0.001, D / 2 + 0.035, FLAT));
  for (const x of [-0.12, -0.04, 0.04, 0.12]) add(beam([x, H - 0.04, D / 2], [x, H - 0.008, D / 2 + 0.06], 0.004, K.green, FLAT));
  // the blue lamp on its post
  add(blk(0.006, 0.16, 0.006, K.iron, -W / 2 - 0.03, 0, D / 2 + 0.03));
  add(box(0.022, 0.03, 0.022, glow('#5b8ff5', '#2f6cff', 0.7), -W / 2 - 0.03, 0.176, D / 2 + 0.03, FLAT));
  add(P(G.cone(0.018, 0.012, 4), K.iron, -W / 2 - 0.03, 0.197, D / 2 + 0.03, { r: [0, Math.PI / 4, 0], noCast: true }));
  // the flower seller's buckets under the canopy
  const tints = ['#ff6fa8', K.gold, '#ff7a3c', K.white, '#b594ff'];
  tints.forEach((c, i) => {
    const x = -0.13 + i * 0.022;
    add(cyl(0.009, 0.007, 0.02, 6, '#7f8fa6', x, 0, D / 2 + 0.03 + (i % 2) * 0.012, FLAT));
    add(P(G.ico(0.012, 0), c, x, 0.03, D / 2 + 0.03 + (i % 2) * 0.012, FLAT));
  });
  const seller = group(-0.06, 0, D / 2 + 0.04, ...personParts('#2f9a6a', { head: SKIN[2], hat: '#e4483c' }));
  seller.scale.setScalar(0.8);
  add(seller);
  return g;
}

// ---------------------------------------------------------------- R: the little scene

/**
 * Where tools/city/london_faces/wx.py stands the Needle, the station and the tube on face R: the
 * scene below works out its paths from these, so the two must agree.
 */
const R_NEEDLE = { x: -0.3, z: 0.58, rot: -22.6, s: 0.9 };
const R_DOOR = { x: -0.42, z: -0.6 };
const R_TUBE = { x: 0.26, z: 0.24, front: 0.26 - 0.07 * 1.4 };

/** A point given in the frame of the east sphinx (see wxNeedle) to the face's coordinates. */
function onSphinx(lx, ly, lz) {
  const n = R_NEEDLE;
  // the sphinx's own frame: turned half round, 1.3 times, on its plinth 0.104 up at (0.255, -0.035)
  const sx = 0.255 - lx * 1.3;
  const sy = 0.104 + ly * 1.3;
  const sz = -0.035 - lz * 1.3;
  const a = THREE.MathUtils.degToRad(n.rot);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [n.x + (sx * c + sz * s) * n.s, sy * n.s, n.z + (-sx * s + sz * c) * n.s];
}

const COMMUTERS = [
  ['#3d4a66', '#e4483c'], ['#c9a36a', '#2b2733'], ['#5a5f6e', '#ffcb47'], ['#2b2733', '#3a6fd4'],
  ['#7b4fd0', '#2fb8a8'], ['#a33b3b', '#fffaf0'], ['#3f6f5a', '#ff8fb0'],
];

/**
 * The Embankment's little scene, stood at the face centre. Rain. When the face is finished the
 * commuters pour out of Charing Cross, umbrellas going up as they leave the canopy, and file down
 * Villiers Street to the tube. A gust comes off the river: leaves and wind skim across and the
 * umbrellas turn inside out one after another along the line, like a wave, then pop back. The
 * same gust lifts the sheets off the busker's stand by the Needle; they tumble up, wheel, and
 * settle one by one on the east sphinx, one on its head. The commuters furl their umbrellas and
 * go down into the tube; the busker plays on to the sphinx. Then a calm loop.
 */
export function wxEmbankmentScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  const K_SC = 0.6;
  const PATH = [[R_DOOR.x, R_DOOR.z - 0.06], [R_DOOR.x, -0.48], [-0.13, -0.4], [-0.13, 0.24], [R_TUBE.front + 0.02, 0.24]];
  const LEN = PATH.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]), 0);
  const SPEED = 0.24;
  const START = 0.3;
  const GAP = 0.42;
  const at = { x: 0, y: 0, z: 0, heading: 0 };
  // The commuters, each a figure with an umbrella that can turn inside out.
  const walkers = COMMUTERS.map(([coat, brolly], i) => {
    const w = ghost(live(group()));
    w.rotation.order = 'YXZ';
    const body = fuse(`wxCommuter|${coat}|${i % 3}`, () => [
      ...personParts(coat, { head: SKIN[i % 3], hat: i % 3 === 1 ? '#2b2733' : null }),
      box(0.05, 0.06, 0.012, i % 2 ? '#6b4630' : '#2b2733', 0.0, 0.05, -0.034),
    ]);
    body.scale.setScalar(K_SC);
    w.add(body);
    const brollyG = group(0.024, 0, 0);
    brollyG.add(box(0.005, 0.12, 0.005, '#2b2733', 0, 0.09, 0, FLAT));
    brollyG.add(P(G.tor(0.008, 0.0025, 3, 6, Math.PI), '#2b2733', -0.008, 0.03, 0, FLAT));
    const canopy = group(0, 0.15, 0);
    // the canopy, its rib tips round the rim, the ferrule on top
    canopy.add(P(G.cone(0.056, 0.03, 8), brolly, 0, 0.015, 0, { noCast: true }));
    for (let k = 0; k < 8; k++) canopy.add(box(0.006, 0.004, 0.006, '#2b2733', Math.sin((k / 8) * TAU) * 0.056, 0.0, Math.cos((k / 8) * TAU) * 0.056, FLAT));
    canopy.add(box(0.004, 0.018, 0.004, '#2b2733', 0, 0.036, 0, FLAT));
    brollyG.add(canopy);
    w.add(brollyG);
    w.visible = false;
    add(w);
    return { w, canopy, brollyG, i };
  });
  // The busker by the Needle: a guitar, his case open for coins, a stand of sheet music.
  const BX = 0.13;
  const BZ = 0.63;
  const busker = live(group(BX, 0, BZ));
  busker.rotation.y = -RIGHT;
  const buskerBody = fuse('wxBusker', () => [
    ...personParts('#e07a2f', { head: SKIN[1], hat: '#3f6f5a' }),
    box(0.05, 0.016, 0.03, '#b9773f', 0.008, 0.07, 0.03, { r: [0, 0, 0.5] }),
    P(G.sph(0.022, 7, 5), '#d99a4e', -0.006, 0.062, 0.034, { s: [1, 1, 0.4] }),
    box(0.06, 0.006, 0.006, '#6b4630', 0.04, 0.09, 0.034, { r: [0, 0, 0.5] }),
  ]);
  busker.add(buskerBody);
  add(busker);
  add(box(0.07, 0.008, 0.04, '#2b2733', BX - 0.06, 0.004, BZ + 0.06, FLAT), box(0.064, 0.003, 0.034, '#c2423a', BX - 0.06, 0.009, BZ + 0.06, FLAT));
  for (const [dx, dz] of [[-0.01, 0.0], [0.01, 0.008], [0.004, -0.01]]) add(P(G.cyl(0.005, 0.005, 0.002, 6), K.gold, BX - 0.06 + dx, 0.012, BZ + 0.06 + dz, FLAT));
  const STAND = [BX - 0.07, BZ - 0.01];
  add(blk(0.003, 0.09, 0.003, K.iron, STAND[0], 0, STAND[1], FLAT));
  add(box(0.004, 0.04, 0.05, K.iron, STAND[0] + 0.003, 0.098, STAND[1], { r: [0, 0, -0.35], noCast: true }));
  for (const dx of [-1, 0, 1]) add(beam([STAND[0], 0.003, STAND[1]], [STAND[0] + dx * 0.02, 0.0, STAND[1] + (dx ? 0.012 : -0.02)], 0.002, K.iron, FLAT));
  // The sheets: on the stand, then on the wind, then on the sphinx.
  const REST = [onSphinx(-0.016, 0.061, 0.004), onSphinx(-0.054, 0.069, -0.008), onSphinx(0.038, 0.104, 0)];
  const sheets = [0, 1, 2].map((k) => {
    const m = ghost(live(P(G.box(0.034, 0.002, 0.046), '#fffaf0', 0, 0, 0, { noCast: true })));
    add(m);
    return m;
  });
  // The gust: streaks of wind and a few leaves skimming across from the river.
  const streaks = [0, 1, 2, 3].map((k) => {
    const m = ghost(live(P(bar([[0, 0, 0], [-0.08, 0.012, 0.01], [-0.16, 0.0, 0.0], [-0.22, -0.02, -0.01]], 0.003, { sides: 3 }), mat('#ffffff', { transparent: true, opacity: 0.75, depthWrite: false }), 0, 0, 0, { noCast: true })));
    m.visible = false;
    add(m);
    return m;
  });
  const leaves = ghost(fuse('wxLeaves', () => [0, 1, 2, 3, 4, 5].map((k) => P(G.box(0.016, 0.003, 0.01), ['#e7a33c', '#c9653a', '#7fbf4a'][k % 3], (dice(k) - 0.5) * 0.2, (dice(k + 7) - 0.5) * 0.08, (dice(k + 3) - 0.5) * 0.2, { r: [k, k * 2, 0], noCast: true }))));
  leaves.visible = false;
  add(leaves);
  span(g, [[-0.7, 0.5, -0.7], [0.4, 0.5, 0.8]]);

  const GUST = 3.4;
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    // the busker strums all the time
    buskerBody.position.y = Math.abs(Math.sin(t * 4.2)) * 0.004;
    buskerBody.rotation.z = Math.sin(t * 2.1) * 0.05;
    // commuters
    for (const { w, canopy, brollyG, i } of walkers) {
      const d = (s - START - i * GAP) * SPEED;
      if (s < 0 || d < 0 || d > LEN) {
        w.visible = false;
        continue;
      }
      runAlong(w, PATH, d, 0.006, 0);
      // inside the station and inside the tube they are not to be seen
      w.visible = w.position.z > R_DOOR.z - 0.012 && w.position.x < R_TUBE.front - 0.012;
      // the umbrella goes up once out from under the canopy, and is furled at the tube door
      const up = smooth((w.position.z - (R_DOOR.z + 0.06)) / 0.05) * (1 - smooth((w.position.x - (R_TUBE.front - 0.2)) / 0.08));
      const flipAt = GUST + 0.25 + i * 0.24;
      const flip = smooth((s - flipAt) / 0.22) * (1 - smooth((s - flipAt - 1.3) / 0.3));
      const pop = hump(s, flipAt + 1.3, flipAt + 1.75);
      canopy.scale.set(0.25 + 0.75 * up + pop * 0.15, (0.2 + 0.8 * up) * (1 - 2 * flip), 0.25 + 0.75 * up + pop * 0.15);
      canopy.rotation.z = flip * Math.sin(t * 17 + i) * 0.25;
      brollyG.rotation.z = -0.25 * flip;
      // a stagger back against the gust
      w.rotation.x = -0.2 * flip;
      brollyG.visible = up > 0.02;
    }
    // the gust's streaks and leaves cross the face from the south-east
    const k = clamp01((s - GUST) / 2.4);
    const blowing = s > GUST && k < 1;
    leaves.visible = blowing;
    streaks.forEach((m, j) => {
      const u = clamp01(k * 1.25 - j * 0.08);
      m.visible = blowing && u > 0 && u < 1;
      if (!m.visible) return;
      m.position.set(lerp(0.6, -0.6, u), 0.22 + j * 0.05 + Math.sin(u * 7 + j) * 0.02, lerp(0.9, 0.0, u) + j * 0.05);
      m.scale.setScalar(0.8 + j * 0.2);
    });
    if (blowing) {
      leaves.position.set(lerp(0.55, -0.55, k), 0.33 + Math.sin(k * 9) * 0.04 + hump(k, 0, 1) * 0.08, lerp(0.9, 0.2, k));
      leaves.rotation.set(t * 6, t * 4, 0);
    }
    // the sheets
    sheets.forEach((m, j) => {
      const go = GUST + 0.5 + j * 0.25;
      const land = go + 2.3 + j * 0.45;
      const from = [STAND[0] + 0.004, 0.12 + j * 0.002, STAND[1] + (j - 1) * 0.004];
      const to = REST[j];
      if (s < go) {
        m.position.set(from[0], from[1], from[2]);
        m.rotation.set(0, 0, -1.2);
        return;
      }
      if (s >= land) {
        // settled; now and then one stirs in the breeze
        const stir = j === 1 ? hump((s - land) % 6, 4.6, 5.4) : 0;
        m.position.set(to[0], to[1] + 0.002 + stir * 0.012, to[2]);
        m.rotation.set(0.12 * (j - 1) + stir * 0.4, 0.6 + j * 0.9, 0.08 * j);
        return;
      }
      const u = (s - go) / (land - go);
      // up and away west over the walk in a loop, then down onto the sphinx
      const loop = Math.sin(u * Math.PI);
      const x = lerp(from[0], to[0], easeOut(u)) + Math.sin(u * TAU) * 0.08 * (1 - u);
      const z = lerp(from[2], to[2], u) - loop * 0.12 + Math.cos(u * TAU * 1.5) * 0.03 * (1 - u);
      const y = lerp(from[1], to[1], smooth(u)) + loop * (0.26 + j * 0.05);
      m.position.set(x, y, z);
      m.rotation.set(u * 9 * (1 - u) + j, u * 6, Math.sin(u * 14) * 0.8 * (1 - u));
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * The York Watergate in the gardens: the old river gate of a palace, left high and dry when the
 * Embankment pushed the river away. Rusticated stone in bands, a round arch between two
 * niches, a broken entablature with a shield of arms, and two stone lions sitting on top.
 * Somebody has left a bunch of flowers on the step. Front +z, about 0.2 wide.
 */
export function wxWatergate() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.2;
  const H = 0.16;
  add(blk(W + 0.02, 0.012, 0.07, K.stoneShade, 0, 0, 0));
  add(P(holed(W, H, 0.05, [[0, 0, 0.06, 0.06, 1], [-0.07, 0.04, 0.026, 0.05, 1], [0.07, 0.04, 0.026, 0.05, 1]], null, 6), K.stone, 0, 0.012, -0.025));
  add(box(0.056, 0.1, 0.004, K.night, 0, 0.06, -0.02, FLAT));
  for (const x of [-0.07, 0.07]) add(box(0.024, 0.07, 0.004, K.stoneDark, x, 0.08, -0.02, FLAT));
  // the bands of rustication across the front, broken by the openings
  for (let i = 0; i < 6; i++) {
    const y = 0.026 + i * 0.024;
    for (const [x, w] of [[-0.085, 0.03], [0.085, 0.03], [-0.04, 0.02], [0.04, 0.02]]) add(box(w, 0.016, 0.006, i % 2 ? K.stone : K.carved, x, y, 0.027, FLAT));
  }
  for (let i = 0; i < 5; i++) {
    const a = Math.PI * (0.1 + i * 0.2);
    add(box(0.012, 0.018, 0.008, K.carved, Math.cos(a) * 0.038, 0.072 + Math.sin(a) * 0.038, 0.027, { r: [0, 0, a - RIGHT], noCast: true }));
  }
  // the entablature, its shield of arms in the middle, a lion at either end
  add(box(W + 0.016, 0.014, 0.064, K.stoneShade, 0, H + 0.019, 0));
  add(box(W + 0.024, 0.008, 0.07, K.stone, 0, H + 0.03, 0));
  add(blk(0.04, 0.05, 0.02, K.stone, 0, H + 0.034, 0), P(G.cyl(0.018, 0.018, 0.006, 8), K.carved, 0, H + 0.06, 0.012, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.sph(0.012, 6, 4), K.carved, 0, H + 0.09, 0, FLAT));
  for (const sx of [-1, 1]) {
    const lion = group(sx * 0.085, H + 0.034, 0);
    lion.add(box(0.026, 0.02, 0.03, K.stoneShade, 0, 0.01, 0));
    lion.add(ball(1, K.stone, 0, 0.034, 0.004, { s: [0.016, 0.022, 0.016] }));
    lion.add(ball(0.016, K.carved, 0, 0.056, 0.008), box(0.012, 0.01, 0.01, K.stone, 0, 0.052, 0.022, FLAT));
    lion.add(box(0.008, 0.02, 0.008, K.stone, -sx * 0.005, 0.01, 0.018, FLAT));
    add(lion);
  }
  // flowers on the step
  add(box(0.03, 0.006, 0.012, '#4c9a4a', 0.02, 0.015, 0.03, { r: [0, 0.4, 0], noCast: true }));
  for (const [dx, c] of [[0.008, '#ff6fa8'], [0.02, K.gold], [0.032, K.white]]) add(P(G.ico(0.006, 0), c, dx, 0.02, 0.03 + dx * 0.2, FLAT));
  return g;
}

/**
 * The air force memorial on the Embankment: a tall Portland stone pylon on its steps, wreaths
 * on its faces, and on its top a gilded eagle with its wings spread on a globe, looking out
 * over the river. A pigeon has dared to sit on one wing.
 */
export function wxEagle() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(blk(0.13, 0.012, 0.13, K.stoneShade, 0, 0, 0), blk(0.1, 0.012, 0.1, K.stone, 0, 0.012, 0));
  add(P(frustum(0.07, 0.07, 0.05, 0.05, 0.2), K.stone, 0, 0.024, 0));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, 0, 0.034, k, 0.024);
    s.add(P(G.tor(0.014, 0.003, 4, 10), K.bronze, 0, 0.13, 0.003, FLAT));
    s.add(box(0.03, 0.006, 0.003, K.stoneDark, 0, 0.05, 0.002, FLAT));
    g.add(s);
  }
  add(blk(0.06, 0.01, 0.06, K.stoneShade, 0, 0.224, 0));
  // the globe and the eagle on it, wings up and spread, head turned to the river (+z)
  const gold = gilt();
  add(P(G.sph(0.022, 8, 6), gold, 0, 0.256, 0));
  const eg = group(0, 0.276, 0);
  eg.add(ball(1, gold, 0, 0.014, 0, { s: [0.012, 0.018, 0.014] }, 6, 4));
  eg.add(ball(0.009, gold, 0, 0.036, 0.006, FLAT, 6, 4), box(0.006, 0.005, 0.01, '#e8a020', 0, 0.034, 0.016, FLAT));
  for (const sx of [-1, 1]) {
    eg.add(box(0.05, 0.004, 0.022, gold, sx * 0.032, 0.03, -0.002, { r: [0, 0, sx * 0.55] }));
    eg.add(box(0.034, 0.003, 0.016, gold, sx * 0.064, 0.054, -0.004, { r: [0, 0, sx * 0.9] }));
    for (let f = 0; f < 3; f++) eg.add(box(0.016, 0.003, 0.006, gold, sx * (0.07 + f * 0.004), 0.066 + f * 0.004, -0.006 + f * 0.007, { r: [0, 0, sx * 1.1], noCast: true }));
  }
  eg.add(box(0.014, 0.004, 0.024, gold, 0, 0.004, -0.018, { r: [0.4, 0, 0], noCast: true }));
  add(eg);
  add(...perchedPigeon(0.05, 0.318, 0, 0.6));
  return g;
}

// ================================================================ F: the South Bank

/** The London Eye's measures, shared by the wheel and its little scene. */
const EYE = { R: 0.4, hub: 0.53, out: 0.04, n: 16, spokes: 16, w: TAU / 60 };

/**
 * How far round the wheel has turned. It turns all the time; in the little scene it slows to a
 * stop at 1 s, stands from 2 s to 8 s while the proposal happens at the top, and gathers way again.
 */
function eyeAngle(env) {
  const s = sinceOf(env);
  if (s < 0) return env.t * EYE.w;
  const t0 = env.t - s;
  let u;
  if (s < 1) u = s;
  else if (s < 2) u = 1 + (s - 1) - 0.5 * (s - 1) ** 2;
  else if (s < 8) u = 1.5;
  else if (s < 9) u = 1.5 + 0.5 * (s - 8) ** 2;
  else u = 2 + (s - 9);
  return (t0 + u) * EYE.w;
}

/** The angle (from the top, toward +x) of capsule k at wheel angle a. */
const capsuleAngle = (a, k) => a + (k / EYE.n) * TAU;

/** One glass capsule, its long axis across the wheel (z): a white frame, the glass, a floor. */
function capsuleParts() {
  return [
    ball(1, glow('#bdf0fa', '#7fd8f0', 0.25), 0, 0, 0, { s: [0.026, 0.024, 0.046] }, 8, 6),
    P(G.tor(0.026, 0.003, 3, 10), K.white, 0, 0, 0.0, { s: [1, 0.93, 1] }),
    box(0.04, 0.006, 0.08, '#dfe6ee', 0, -0.019, 0),
    box(0.006, 0.01, 0.016, K.white, 0, 0.026, 0, FLAT),
  ];
}

/**
 * The London Eye standing at the river's edge, its wheel in the XY plane facing +z: the rim a
 * deep white truss of two rings, sixteen pairs of cable spokes to the hub, the hub on its
 * spindle held out by the white A-frame leaning back over the land (+z) on its two feet, the
 * boarding pier at its foot standing in the water, and sixteen capsules round the outside that
 * stay level as it turns. The pier and the feet: pier 0.4 x 0.16 at the bottom, feet at
 * x = +-0.14, z = 0.38. The river (0.08 below) lies under z < 0.08.
 */
export function wxLondonEye() {
  const g = group();
  const add = (...m) => g.add(...m);
  const { R, hub: HY, out } = EYE;
  // The wheel: one figure of three colours that turns about the hub.
  const wheel = fuse('wxEyeWheel', () => {
    const p = [];
    for (const dz of [-0.022, 0.022]) p.push(P(G.tor(R, 0.006, 4, 48), K.white, 0, 0, dz));
    p.push(P(G.tor(R - 0.028, 0.004, 3, 48), K.white, 0, 0, 0));
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * TAU;
      const b = ((i + 0.5) / 48) * TAU;
      const r0 = R - 0.028;
      p.push(beam([Math.sin(a) * R, Math.cos(a) * R, -0.022], [Math.sin(b) * r0, Math.cos(b) * r0, 0], 0.003, '#e9eef5'));
      p.push(beam([Math.sin(a) * R, Math.cos(a) * R, 0.022], [Math.sin(b) * r0, Math.cos(b) * r0, 0], 0.003, '#e9eef5'));
    }
    for (let i = 0; i < EYE.spokes; i++) {
      const a = ((i + 0.5) / EYE.spokes) * TAU;
      for (const dz of [-0.03, 0.03]) p.push(beam([Math.sin(a) * 0.05, Math.cos(a) * 0.05, dz], [Math.sin(a) * (R - 0.03), Math.cos(a) * (R - 0.03), 0], 0.0018, '#c9d3e0'));
    }
    // the hub: a drum with a ring of bolts
    p.push(P(G.cyl(0.05, 0.05, 0.07, 12), '#dfe6ee', 0, 0, 0, { r: [RIGHT, 0, 0] }));
    p.push(P(G.tor(0.05, 0.006, 3, 12), K.white, 0, 0, 0.036));
    p.push(P(G.tor(0.05, 0.006, 3, 12), K.white, 0, 0, -0.036));
    // the mountings of the capsules on the rim
    for (let k = 0; k < EYE.n; k++) {
      const a = (k / EYE.n) * TAU;
      p.push(box(0.014, out - 0.008, 0.05, '#dfe6ee', Math.sin(a) * (R + out / 2 - 0.004), Math.cos(a) * (R + out / 2 - 0.004), 0, { r: [0, 0, -a] }));
    }
    return p;
  });
  wheel.position.set(0, HY, 0);
  add(wheel);
  // The spindle and the A-frame: two legs from the feet up to the spindle's front end.
  add(P(G.cyl(0.016, 0.016, 0.14, 8), '#dfe6ee', 0, HY, 0.03, { r: [RIGHT, 0, 0] }));
  for (const sx of [-1, 1]) {
    add(rod([sx * 0.14, 0.0, 0.38], [sx * 0.02, HY, 0.09], 0.014, K.white, 8));
    add(blk(0.06, 0.02, 0.06, K.granite, sx * 0.14, 0, 0.38));
    // the struts between the legs
    add(rod([sx * 0.112, 0.12, 0.3], [-sx * 0.04, 0.38, 0.14], 0.005, K.white, 5));
  }
  add(rod([-0.1, 0.12, 0.3], [0.1, 0.12, 0.3], 0.006, K.white, 5));
  add(rod([-0.055, 0.3, 0.2], [0.055, 0.3, 0.2], 0.006, K.white, 5));
  // back-stays from the hub down into the river behind
  for (const sx of [-1, 1]) add(beam([sx * 0.01, HY, -0.04], [sx * 0.22, -0.06, -0.22], 0.003, '#c9d3e0', FLAT));
  for (const sx of [-1, 1]) add(blk(0.04, 0.03, 0.04, K.granite, sx * 0.22, -0.084, -0.22));
  // The boarding pier: a deck on piles in the water, its canopy, the queue's rails.
  const PY = 0.03;
  add(blk(0.42, 0.012, 0.16, '#d9cfbe', 0, PY - 0.012, -0.0));
  for (const x of [-0.18, -0.06, 0.06, 0.18]) for (const z of [-0.06, 0.06]) add(blk(0.014, PY - 0.012 + 0.085, 0.014, '#a9a1b8', x, -0.085, z));
  for (const sx of [-1, 1]) {
    add(blk(0.004, 0.06, 0.004, K.white, sx * 0.2, PY, 0.07, FLAT));
    add(box(0.42, 0.003, 0.003, K.white, 0, PY + 0.03, sx * 0.075, FLAT));
  }
  add(box(0.15, 0.004, 0.04, glow(K.glass, '#7fd8f0', 0.2), 0.12, PY + 0.06, 0.06, FLAT));
  for (const x of [0.05, 0.19]) add(blk(0.004, 0.06, 0.004, K.white, x, PY, 0.075, FLAT));
  // The capsules, kept level as the wheel turns.
  const caps = [];
  for (let k = 0; k < EYE.n; k++) {
    const c = fuse('wxEyeCapsule', capsuleParts);
    add(c);
    caps.push(c);
  }
  g.userData.tick = (env) => {
    const a = eyeAngle(env);
    wheel.rotation.z = -a;
    caps.forEach((c, k) => {
      const b = capsuleAngle(a, k);
      c.position.set(Math.sin(b) * (R + out), HY + Math.cos(b) * (R + out), 0);
    });
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/**
 * County Hall: the old seat of London's government, Portland stone under a steep red-tiled
 * roof, its centre a concave crescent with a giant colonnade, wings either side with rows of
 * windows, dormers and tall chimneys, a lantern on the roof's crown. Front +z, about 0.76 wide.
 */
export function wxCountyHall() {
  const g = group();
  const add = (...m) => g.add(...m);
  const TILE = '#d0604a';
  const TILED = '#b14d3c';
  const H = 0.24;
  const rows = [[0.07, 0.03, 1], [0.12, 0.028, 0], [0.165, 0.026, 0], [0.205, 0.022, 0]];
  // The two wings.
  for (const sx of [-1, 1]) {
    const cx = sx * 0.26;
    const W = 0.24;
    const D = 0.26;
    add(blk(W - 0.03, H, D - 0.03, K.stoneShade, cx, 0, 0));
    for (const k of [0, 2, sx > 0 ? 1 : 3]) {
      const len = k % 2 ? D : W;
      const s = sideOf(cx, 0, (k % 2 ? W : D) / 2, k);
      s.add(...skin(len, H, hotelHoles(len, k % 2 ? 6 : 5, rows), K.stone));
      g.add(s);
    }
    add(box(W + 0.012, 0.012, D + 0.012, K.stoneDark, cx, H + 0.006, 0));
    add(box(W + 0.006, 0.008, D + 0.006, K.stoneDark, cx, 0.05, 0));
    add(P(frustum(W + 0.006, D + 0.006, W - 0.1, D - 0.14, 0.1), TILE, cx, H + 0.012, 0));
    for (let i = 0; i < 3; i++) add(...dormer(0.026, 0.03, cx - 0.07 + i * 0.07, H + 0.016, D / 2 - 0.008, { cap: TILED }));
    for (const dx of [-0.07, 0.07]) {
      add(blk(0.024, 0.07, 0.02, K.stone, cx + dx, H + 0.07, -0.03), blk(0.03, 0.008, 0.026, K.stoneDark, cx + dx, H + 0.14, -0.03));
    }
  }
  // The crescent between them: a curved wall set back, eight giant columns before it, its roof.
  const CR = 0.16;
  const N = 9;
  for (let i = 0; i < N; i++) {
    const a = ((i - (N - 1) / 2) / (N - 1)) * 1.6;
    const x = Math.sin(a) * CR;
    const z = 0.13 - Math.cos(a) * CR + 0.05;
    const seg = group(x, 0, z);
    seg.rotation.y = -a;
    seg.add(...skin(0.04, H, [[0, 0.03, 0.022, 0.05, 1], [0, 0.12, 0.018, 0.03, 0], [0, 0.17, 0.016, 0.026, 0]], K.stone, { t: 0.01 }));
    g.add(seg);
  }
  add(blk(0.24, H, 0.12, K.stoneShade, 0, 0, -0.06));
  for (let i = 0; i < 8; i++) {
    const a = ((i - 3.5) / 7) * 1.5;
    const x = Math.sin(a) * (CR + 0.035);
    const z = 0.18 - Math.cos(a) * (CR + 0.035);
    add(cyl(0.009, 0.011, 0.17, 8, K.carved, x, 0.05, z));
    add(blk(0.024, 0.012, 0.024, K.stoneShade, x, 0.04, z), blk(0.026, 0.01, 0.026, K.stoneShade, x, 0.22, z));
  }
  // the entablature along the crescent, a balustrade on it
  for (let i = 0; i < 12; i++) {
    const a0 = ((i - 6) / 12) * 1.6;
    const a1 = ((i - 5) / 12) * 1.6;
    const r = CR + 0.035;
    add(beam([Math.sin(a0) * r, 0.236, 0.18 - Math.cos(a0) * r], [Math.sin(a1) * r, 0.236, 0.18 - Math.cos(a1) * r], 0.022, K.stoneDark));
  }
  add(P(frustum(0.26, 0.2, 0.14, 0.08, 0.09), TILE, 0, H + 0.012, -0.04));
  // the lantern at the crown of the roof, with its little green dome
  add(blk(0.06, 0.05, 0.06, K.stone, 0, H + 0.09, -0.04));
  for (let k = 0; k < 4; k++) {
    const s = sideOf(0, -0.04, 0.03, k, H + 0.09);
    s.add(box(0.016, 0.03, 0.003, K.window, 0, 0.026, 0.001, FLAT));
    g.add(s);
  }
  add(P(squareDome(0.068, 0.068, [[1, 0], [0.9, 0.02], [0.6, 0.04], [0, 0.05]]), K.green, 0, H + 0.14, -0.04));
  add(blk(0.004, 0.03, 0.004, gilt(), 0, H + 0.19, -0.04, FLAT));
  // flags on the wings, the steps up to the colonnade, and a couple taking a selfie on them
  for (const sx of [-1, 1]) {
    add(blk(0.004, 0.08, 0.004, K.iron, sx * 0.26, H + 0.11, 0.06, FLAT));
    add(box(0.04, 0.024, 0.002, sx > 0 ? '#3a6fd4' : '#e4483c', sx * 0.26 + 0.02, H + 0.175, 0.06, FLAT));
  }
  for (let i = 0; i < 3; i++) add(blk(0.3 - i * 0.02, 0.012, 0.03, i % 2 ? K.stone : K.stoneShade, 0, i * 0.012, 0.2 - i * 0.02));
  for (const [x, c] of [[-0.03, '#ff8fb0'], [0.0, '#3a6fd4']]) {
    const p = group(x, 0.036, 0.16, ...personParts(c, { head: SKIN[x ? 0 : 2] }));
    p.scale.setScalar(0.5);
    add(p);
  }
  add(beam([0.0, 0.1, 0.16], [0.03, 0.12, 0.2], 0.003, K.night, FLAT));
  return g;
}

/**
 * A carousel: a striped canopy with a scalloped valance and a gilt crown, a mirrored centre
 * pole, gallopers of different colours that rise and fall on brass poles, and a child waving.
 * It turns. About 0.3 across.
 */
export function wxCarousel({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.14;
  add(cyl(R + 0.012, R + 0.016, 0.02, 16, '#8a5a3c', 0, 0, 0));
  add(cyl(R + 0.004, R + 0.004, 0.004, 16, '#e7b45c', 0, 0.02, 0, FLAT));
  const spin = live(group());
  add(spin);
  const brass = glow(K.gold, '#ffab00', 0.4);
  spin.add(cyl(0.03, 0.03, 0.22, 8, '#c2e6ef', 0, 0.02, 0));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    spin.add(box(0.012, 0.18, 0.003, i % 2 ? '#ff6fa8' : K.gold, Math.sin(a) * 0.031, 0.12, Math.cos(a) * 0.031, { r: [0, a, 0], noCast: true }));
  }
  // the canopy: stripes, valance, crown
  const TOP = 0.24;
  for (let i = 0; i < 12; i++) {
    spin.add(P(G.cone(R + 0.03, 0.07, 12), i % 2 ? '#e4483c' : K.white, 0, TOP + 0.035, 0, { noCast: i > 0 }));
    break;
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    spin.add(beam([0, TOP + 0.07, 0], [Math.sin(a) * (R + 0.03), TOP, Math.cos(a) * (R + 0.03)], 0.006, K.white, FLAT));
    spin.add(P(G.sph(0.014, 6, 4), i % 2 ? K.gold : '#e4483c', Math.sin(a + 0.26) * (R + 0.03), TOP - 0.006, Math.cos(a + 0.26) * (R + 0.03), { s: [1, 0.7, 1], noCast: true }));
  }
  spin.add(cyl(R + 0.03, R + 0.03, 0.02, 24, '#3a6fd4', 0, TOP - 0.02, 0));
  spin.add(P(turned([[0, 0], [0.03, 0], [0.034, 0.012], [0.012, 0.03], [0.016, 0.04], [0, 0.06]], 8), brass, 0, TOP + 0.07, 0, FLAT));
  // the horses on their poles
  const coats = ['#fffaf0', '#2b2733', '#c98d5a', '#fffaf0', '#8fb9e8', '#e7b45c'];
  const saddles = ['#e4483c', K.gold, '#3a6fd4', '#2fb8a8', '#ff6fa8', '#7b4fd0'];
  const horses = coats.map((coat, i) => {
    const a = (i / coats.length) * TAU;
    const pole = group(Math.sin(a) * (R - 0.03), 0, Math.cos(a) * (R - 0.03));
    pole.rotation.y = a + RIGHT;
    pole.add(cyl(0.003, 0.003, TOP - 0.04, 5, brass, 0, 0.02, 0, FLAT));
    const horse = live(group(0, 0.07, 0));
    horse.add(ball(1, coat, 0, 0.02, 0, { s: [0.032, 0.016, 0.014] }));
    horse.add(box(0.014, 0.034, 0.012, coat, 0.028, 0.042, 0, { r: [0, 0, -0.5] }), box(0.026, 0.012, 0.012, coat, 0.044, 0.056, 0, { r: [0, 0, 0.3] }));
    horse.add(box(0.004, 0.02, 0.014, saddles[i], 0.022, 0.048, 0, { r: [0, 0, -0.5], noCast: true }));
    horse.add(box(0.024, 0.006, 0.018, saddles[i], -0.002, 0.036, 0, FLAT));
    for (const [x, r] of [[0.022, -0.8], [-0.024, 0.8]]) for (const z of [-0.006, 0.006]) horse.add(box(0.004, 0.026, 0.004, coat, x, 0.006, z, { r: [0, 0, r], noCast: true }));
    horse.add(box(0.006, 0.02, 0.004, saddles[(i + 2) % 6], -0.036, 0.024, 0, { r: [0, 0, 0.7], noCast: true }));
    pole.add(horse);
    spin.add(pole);
    return horse;
  });
  // one horse has a child on it, waving
  const rider = group(0, 0.046, 0, ...personParts('#ffcb47', { head: SKIN[seed % 3] }));
  rider.scale.setScalar(0.42);
  horses[1].add(rider);
  g.userData.tick = (env, ph = 0) => {
    spin.rotation.y = env.t * 0.7 + ph;
    horses.forEach((h, i) => {
      h.position.y = 0.07 + Math.sin(env.t * 2.4 + i * 1.3) * 0.022;
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * The undercroft of the Southbank Centre: a raw concrete hall raised on stout piers with its
 * terraces above, the skaters' den beneath it painted all over in bright shapes (no letters),
 * a quarter-pipe and a ledge, a skater rolling up and down the ramp, another sitting on her
 * board watching. Front +z, about 0.66 wide.
 */
export function wxUndercroft({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const C = '#cfc8bf';
  const CS = '#b7afa5';
  const CD = '#9d958c';
  const W = 0.66;
  const D = 0.36;
  const UP = 0.13;
  // the hall above: board-marked slabs in bands, a terrace with a rail, the fly tower at the back
  add(blk(W, 0.03, D, CS, 0, UP, 0));
  add(blk(W - 0.06, 0.14, D - 0.12, C, -0.02, UP + 0.03, -0.05));
  for (let i = 0; i < 5; i++) add(box(W - 0.058, 0.003, D - 0.118, CD, -0.02, UP + 0.05 + i * 0.024, -0.05, FLAT));
  add(blk(0.2, 0.1, 0.14, C, -0.16, UP + 0.17, -0.08));
  add(blk(0.21, 0.012, 0.15, CS, -0.16, UP + 0.27, -0.08));
  // a mural over the hall's front: big soft letterless shapes in every colour
  {
    const MZ = 0.0725;
    const QM = rng(seed + 31);
    const hues = ['#ff4f8b', '#ffcb47', '#2fb8a8', '#7b4fd0', '#ff7a3c', '#4fc36a', '#3a6fd4'];
    for (let i = 0; i < 9; i++) {
      const x = -0.29 + i * 0.066;
      add(P(G.cyl(mm(0.024 + QM() * 0.016), mm(0.024 + QM() * 0.016), 0.002, 10), hues[i % hues.length], x, UP + 0.07 + QM() * 0.06, MZ, { r: [RIGHT, 0, 0], s: [1.3, 1, 1], noCast: true }));
    }
    add(P(bar([[-0.3, UP + 0.06, MZ + 0.001], [-0.18, UP + 0.13, MZ + 0.001], [-0.05, UP + 0.07, MZ + 0.001], [0.08, UP + 0.14, MZ + 0.001], [0.24, UP + 0.08, MZ + 0.001]], 0.006, { sides: 3 }), '#fffaf0', 0, 0, 0, FLAT));
    add(P(bar([[-0.28, UP + 0.12, MZ + 0.002], [-0.12, UP + 0.08, MZ + 0.002], [0.02, UP + 0.15, MZ + 0.002], [0.2, UP + 0.1, MZ + 0.002]], 0.004, { sides: 3 }), '#2b2733', 0, 0, 0, FLAT));
  }
  // the roof garden: a lawn of wild flowers, two yellow huts, olive trees in tubs, a rail, a
  // café table and people up there in the sun
  const RT = UP + 0.17;
  add(blk(0.3, 0.006, 0.2, '#7cbf4f', 0.12, RT, -0.05));
  for (const [x, z, w, d] of [[0.04, -0.03, 0.1, 0.05], [0.2, -0.1, 0.08, 0.06]]) add(blk(w, 0.008, d, '#5ea43f', x, RT, z));
  const QF = rng(seed + 9);
  const petals = ['#ff6fa8', '#ffcb47', '#fffaf0', '#7b4fd0', '#ff7a3c'];
  for (let i = 0; i < 26; i++) add(P(G.sph(0.005, 5, 3), petals[i % petals.length], -0.02 + QF() * 0.28, RT + 0.009, -0.14 + QF() * 0.17, FLAT));
  for (const [x, z, ry] of [[0.02, -0.13, 0.2], [0.1, -0.13, -0.15]]) {
    const hut = group(x, RT + 0.006, z);
    hut.rotation.y = ry;
    hut.add(blk(0.05, 0.04, 0.035, '#ffcb47'), P(ridgeRoof(0.058, 0.042, 0.02), '#fffaf0', 0, 0.04, 0));
    hut.add(box(0.016, 0.026, 0.002, '#e4483c', 0, 0.013, 0.018, FLAT));
    add(hut);
  }
  for (const [x, z] of [[0.25, 0.04], [0.25, -0.13], [-0.03, 0.04]]) {
    add(cyl(0.012, 0.01, 0.018, 8, '#a7a3ad', x, RT, z));
    add(cyl(0.002, 0.002, 0.03, 4, K.woodDark, x, RT + 0.018, z, FLAT));
    add(ball(0.02, '#6f8f4a', x, RT + 0.055, z, { s: [1, 0.8, 1] }));
  }
  for (const [x, z] of [[-0.33, 0.07], [0.27, 0.07]]) add(box(0.004, 0.02, 0.004, K.iron, x, RT + 0.01, z, FLAT));
  add(box(0.6, 0.003, 0.003, K.iron, -0.03, RT + 0.02, 0.068, FLAT));
  add(cyl(0.012, 0.012, 0.002, 8, '#fffaf0', 0.16, RT + 0.024, 0.02, FLAT), cyl(0.002, 0.002, 0.024, 4, '#2b2733', 0.16, RT, 0.02, FLAT));
  add(cyl(0.001, 0.035, 0.012, 8, '#ff6fa8', 0.16, RT + 0.065, 0.02), cyl(0.0015, 0.0015, 0.065, 4, '#2b2733', 0.16, RT, 0.02, FLAT));
  for (const [x, z, c, k, ry] of [[0.12, 0.02, '#3a6fd4', 0, RIGHT], [0.2, 0.025, '#ff7a3c', 2, -RIGHT], [0.06, -0.07, '#fffaf0', 1, 0.4]]) {
    const p = group(x, RT + 0.006, z, ...personParts(c, { head: SKIN[k] }));
    p.scale.setScalar(0.5);
    p.rotation.y = ry;
    add(p);
  }
  add(box(W, 0.004, 0.004, K.iron, 0, UP + 0.06, D / 2 - 0.004, FLAT));
  for (let i = 0; i <= 16; i++) add(box(0.003, 0.03, 0.003, K.iron, -W / 2 + (W * i) / 16, UP + 0.045, D / 2 - 0.004, FLAT));
  for (const [x, c] of [[-0.2, '#e4483c'], [0.1, '#2fb8a8'], [0.24, '#ffcb47']]) {
    const p = group(x, UP + 0.03, D / 2 - 0.04, ...personParts(c, { head: SKIN[Math.abs(Math.round(x * 10)) % 3] }));
    p.scale.setScalar(0.5);
    add(p);
  }
  // the piers and the back wall of the den, painted
  const paint = ['#ff4f8b', '#ffcb47', '#2fb8a8', '#7b4fd0', '#ff7a3c', '#4fc36a', '#3a6fd4'];
  const Q = rng(seed + 3);
  add(blk(W - 0.04, UP, 0.02, CS, 0, 0, -D / 2 + 0.02));
  for (let i = 0; i < 14; i++) {
    const x = -W / 2 + 0.04 + Q() * (W - 0.08);
    const y = 0.012 + Q() * 0.09;
    const c = paint[i % paint.length];
    const kind = i % 3;
    if (kind === 0) add(box(0.03 + Q() * 0.05, 0.012 + Q() * 0.02, 0.003, c, x, y, -D / 2 + 0.031, { r: [0, 0, (Q() - 0.5) * 0.6], noCast: true }));
    else if (kind === 1) add(P(G.cyl(0.012 + Q() * 0.014, 0.012, 0.003, 8), c, x, y + 0.01, -D / 2 + 0.031, { r: [RIGHT, 0, 0], noCast: true }));
    else add(P(bar([[x - 0.03, y, -D / 2 + 0.032], [x - 0.01, y + 0.02, -D / 2 + 0.032], [x + 0.01, y - 0.005, -D / 2 + 0.032], [x + 0.03, y + 0.015, -D / 2 + 0.032]], 0.004, { sides: 3 }), c, 0, 0, 0, FLAT));
  }
  for (const x of [-0.29, -0.1, 0.1, 0.29]) {
    add(blk(0.04, UP, 0.04, C, x, 0, D / 2 - 0.05));
    for (let k = 0; k < 2; k++) add(box(0.03, 0.016, 0.002, paint[(Math.round(x * 100) + k * 3 + 70) % paint.length], x, 0.03 + k * 0.04, D / 2 - 0.029, { r: [0, 0, (k - 0.5) * 0.4], noCast: true }));
  }
  // the floor, a ledge and the quarter-pipe
  add(blk(W - 0.02, 0.004, D - 0.04, '#a7a3ad', 0, 0, 0, FLAT));
  add(blk(0.12, 0.018, 0.03, CD, 0.16, 0, -0.02));
  const ramp = new THREE.Shape();
  ramp.moveTo(0, 0);
  ramp.lineTo(0.07, 0);
  ramp.lineTo(0.07, 0.07);
  ramp.quadraticCurveTo(0.07, 0.0, 0.0, 0.0);
  const rampGeo = geo('wxQuarterPipe', () => new THREE.ExtrudeGeometry(ramp, { depth: 0.12, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.06));
  add(P(rampGeo, '#d9d2c6', -0.26, 0, -0.04, { r: [0, Math.PI, 0] }));
  add(box(0.004, 0.004, 0.12, K.iron, -0.26 - 0.07, 0.071, -0.04, FLAT));
  // a skater riding up the ramp and back, his board under his feet
  const skater = live(group(0, 0.004, -0.04));
  const sk = fuse('wxSkater', () => [
    ...personParts('#2fb8a8', { head: SKIN[1], hat: '#e4483c' }),
    box(0.06, 0.004, 0.018, '#2b2733', 0, -0.002, 0),
    ...[-0.02, 0.02].map((x) => P(G.cyl(0.005, 0.005, 0.02, 6), K.gold, x, -0.006, 0, { r: [RIGHT, 0, 0], noCast: true })),
  ]);
  sk.scale.setScalar(0.5);
  skater.add(sk);
  add(skater);
  const sitter = group(0.16, 0.018, -0.02, ...personParts('#ff6fa8', { head: SKIN[2] }));
  sitter.scale.setScalar(0.42);
  add(sitter);
  g.userData.tick = (env, ph = 0) => {
    // a run along the floor and up the pipe's curve, then back down
    const u = (Math.sin(env.t * 1.3 + ph) + 1) / 2;
    const x = lerp(0.05, -0.31, u);
    // on the curve (x < -0.26) the floor rises
    const into = clamp01((-0.26 - x) / 0.07);
    const lift = 0.07 * (1 - Math.sqrt(Math.max(0, 1 - into * into)));
    skater.position.set(x, 0.004 + lift, -0.04);
    skater.rotation.z = -into * 1.0;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * The book market under the bridge: a concrete span on two piers along X with the shadow
 * under it, trestle tables laid with books in every colour, boxes of prints, a seller in a
 * folding chair with his flask, browsers, and a cat asleep on a pile of books. About 0.7 long.
 */
export function wxBookMarket({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const L = 0.72;
  const C = '#cfc8bf';
  const CS = '#b7afa5';
  // the bridge span above: deck, parapets, lamps
  for (const x of [-L / 2 + 0.04, L / 2 - 0.04]) add(blk(0.05, 0.16, 0.2, CS, x, 0, 0));
  add(blk(L, 0.04, 0.22, C, 0, 0.16, 0));
  for (const sz of [-1, 1]) add(blk(L, 0.02, 0.012, CS, 0, 0.2, sz * 0.104));
  add(box(L - 0.1, 0.004, 0.2, '#7f7a86', 0, 0.158, 0, FLAT));
  for (const x of [-0.2, 0.0, 0.2]) add(P(G.sph(0.006, 5, 4), glow(K.cream, '#ffe08a', 0.8), x, 0.15, 0.04, FLAT));
  // the road on top: tarmac between two pavements, a broken centre line, lamp standards on the
  // parapets, people crossing on foot and a cyclist
  const TOP = 0.2;
  add(box(L - 0.004, 0.004, 0.12, '#5d5a66', 0, TOP + 0.002, 0, FLAT));
  for (const sz of [-1, 1]) add(box(L - 0.004, 0.008, 0.036, '#d8d0c4', 0, TOP + 0.004, sz * 0.078, FLAT));
  for (let i = 0; i < 7; i++) add(box(0.05, 0.001, 0.005, '#f4efe4', -L / 2 + 0.06 + i * 0.1, TOP + 0.0045, 0, FLAT));
  for (const x of [-0.24, 0.0, 0.24]) {
    for (const sz of [-1, 1]) {
      const lz = sz * 0.1;
      add(cyl(0.004, 0.006, 0.09, 6, '#2b2733', x + sz * 0.06, TOP + 0.02, lz, FLAT));
      add(box(0.024, 0.004, 0.004, '#2b2733', x + sz * 0.06, TOP + 0.108, lz - sz * 0.01, FLAT));
      add(P(G.sph(0.007, 6, 4), glow(K.cream, '#ffe08a', 0.7), x + sz * 0.06, TOP + 0.1, lz - sz * 0.02, FLAT));
    }
  }
  for (const [x, z, c, k, ry] of [[-0.18, -0.078, '#3a6fd4', 0, RIGHT], [0.05, -0.078, K.gold, 2, -RIGHT], [0.14, 0.078, '#4fc36a', 1, RIGHT]]) {
    const p = group(x, TOP + 0.008, z, ...personParts(c, { head: SKIN[k] }));
    p.scale.setScalar(0.55);
    p.rotation.y = ry;
    add(p);
  }
  const bike = fuse('wxCyclist', () => [
    ...[-0.022, 0.022].map((x) => P(G.cyl(0.013, 0.013, 0.003, 10), '#2b2733', x, 0.013, 0, { r: [RIGHT, 0, 0], noCast: true })),
    box(0.044, 0.003, 0.003, '#e4483c', 0, 0.022, 0, FLAT),
    box(0.003, 0.02, 0.003, '#e4483c', -0.006, 0.026, 0, FLAT),
    box(0.012, 0.024, 0.012, '#ff7a3c', -0.006, 0.048, 0, FLAT),
    P(G.sph(0.007, 6, 4), SKIN[1], 0.0, 0.066, 0, FLAT),
    P(G.sph(0.008, 6, 4), '#ffcb47', 0.0, 0.07, 0, { s: [1, 0.6, 1], noCast: true }),
  ]);
  bike.position.set(-0.1, TOP + 0.004, 0.03);
  bike.scale.setScalar(1.5);
  add(bike);
  // the tables of books
  const Q = rng(seed + 11);
  const spines = ['#e4483c', '#3a6fd4', K.gold, '#2fb8a8', '#7b4fd0', '#ff7a3c', '#fffaf0', '#4fc36a', '#2b2733', '#ff6fa8'];
  for (const [tx, tz] of [[-0.2, -0.02], [0.0, 0.04], [0.2, -0.02]]) {
    add(blk(0.16, 0.004, 0.07, K.wood, tx, 0.05, tz));
    for (const dx of [-0.07, 0.07]) for (const dz of [-0.028, 0.028]) add(blk(0.004, 0.05, 0.004, K.woodDark, tx + dx, 0, tz + dz, FLAT));
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 6; i++) {
        const c = spines[Math.floor(Q() * spines.length)];
        add(box(0.022, 0.006 + Q() * 0.004, 0.028, c, tx - 0.06 + i * 0.024, 0.058, tz - 0.016 + r * 0.032, { r: [0, (Q() - 0.5) * 0.4, 0], noCast: true }));
      }
    }
    // a row standing on end at the back
    for (let i = 0; i < 9; i++) add(box(0.007, 0.03, 0.022, spines[(i * 3 + Math.round(tx * 10) + 20) % spines.length], tx - 0.06 + i * 0.015, 0.07, tz - 0.03, { r: [0, 0, (i % 4 === 3 ? 0.3 : 0)], noCast: true }));
  }
  // the cat asleep on a stack
  add(box(0.04, 0.03, 0.03, spines[3], 0.29, 0.015, 0.07), box(0.036, 0.012, 0.028, spines[0], 0.29, 0.036, 0.07));
  add(ball(1, '#ff9a3c', 0.29, 0.05, 0.07, { s: [0.022, 0.011, 0.015] }), ball(0.01, '#ff9a3c', 0.31, 0.052, 0.075, FLAT));
  for (const sz of [-1, 1]) add(P(G.cone(0.004, 0.008, 3), '#ff9a3c', 0.312, 0.063, 0.075 + sz * 0.005, FLAT));
  add(P(bar([[0.268, 0.046, 0.07], [0.27, 0.044, 0.085], [0.29, 0.044, 0.09]], 0.003, { sides: 3 }), '#ff9a3c', 0, 0, 0, FLAT));
  // the seller in his chair, browsers at the tables
  add(blk(0.03, 0.022, 0.03, '#3f6f5a', -0.3, 0, -0.06), box(0.03, 0.03, 0.004, '#3f6f5a', -0.3, 0.04, -0.075, FLAT));
  const seller = group(-0.3, 0.012, -0.055, ...personParts('#8a5a3c', { head: SKIN[0], hat: '#2b2733' }));
  seller.scale.setScalar(0.5);
  add(seller);
  add(cyl(0.006, 0.006, 0.026, 6, '#c2423a', -0.27, 0, -0.03, FLAT));
  for (const [x, z, c, k] of [[-0.12, 0.1, '#7b4fd0', 1], [0.08, 0.12, '#e4483c', 0], [0.27, 0.0, '#3a6fd4', 2]]) {
    const p = group(x, 0, z, ...personParts(c, { head: SKIN[k] }));
    p.scale.setScalar(0.55);
    add(p);
    add(box(0.018, 0.024, 0.004, spines[k + 4], x, 0.07, z - 0.022, { r: [-0.4, 0, 0], noCast: true }));
  }
  return g;
}

/**
 * The sandcastle sculptor on the little beach the low tide leaves: a great castle of sand with
 * four towers, a keep and a moat, a bucket and spade, the sculptor kneeling at it with her
 * trowel, a hat put out for coins, a gull eyeing the lot. About 0.26 across.
 */
export function wxSandcastle() {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = '#e8c98a';
  const SS = '#d4b070';
  add(cyl(0.12, 0.13, 0.012, 12, SS, 0, 0, 0));
  add(P(G.tor(0.1, 0.008, 3, 16), '#7fd0e8', 0, 0.013, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(blk(0.12, 0.05, 0.12, S, 0, 0.012, 0));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    add(cyl(0.022, 0.026, 0.08, 8, S, sx * 0.06, 0.012, sz * 0.06));
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU;
      add(box(0.01, 0.012, 0.01, S, sx * 0.06 + Math.sin(a) * 0.017, 0.098, sz * 0.06 + Math.cos(a) * 0.017, FLAT));
    }
  }
  add(blk(0.06, 0.06, 0.06, S, 0, 0.062, 0));
  add(P(G.cone(0.034, 0.07, 4), SS, 0, 0.157, 0, { r: [0, Math.PI / 4, 0] }));
  add(box(0.024, 0.03, 0.004, '#a07a48', 0, 0.027, 0.061, FLAT));
  add(blk(0.002, 0.04, 0.002, K.woodDark, 0, 0.19, 0, FLAT), box(0.02, 0.012, 0.002, '#e4483c', 0.01, 0.222, 0, FLAT));
  for (const y of [0.04, 0.09]) for (const sx of [-1, 1]) add(box(0.004, 0.012, 0.004, '#a07a48', sx * 0.03, y + 0.03, 0.031, FLAT));
  // the sculptor kneeling with her trowel, her tools, the hat for coins
  const kneel = group(0.13, -0.03, 0.06, ...personParts('#2fb8a8', { head: SKIN[2], hat: '#ffcb47' }));
  kneel.scale.setScalar(0.62);
  kneel.rotation.y = -RIGHT;
  add(kneel);
  add(box(0.024, 0.004, 0.008, '#9aa3b4', 0.09, 0.06, 0.055, { r: [0, 0.4, 0.3], noCast: true }));
  add(cyl(0.016, 0.012, 0.028, 8, '#e4483c', -0.13, 0, 0.08), blk(0.004, 0.05, 0.004, K.wood, -0.14, 0, 0.1, { r: [0.3, 0, 0.2] }));
  add(cyl(0.02, 0.016, 0.012, 8, '#2b2733', 0.06, 0, 0.14), cyl(0.026, 0.026, 0.002, 8, '#2b2733', 0.06, 0.0, 0.14, FLAT));
  add(P(G.cyl(0.005, 0.005, 0.002, 6), K.gold, 0.06, 0.012, 0.14, FLAT));
  add(...gull(-0.09, 0.012, -0.08, 0.6));
  return g;
}

/** Where tools/city/london_faces/wx.py stands the Eye on face F (the scene works from it). */
const F_EYE = { x: 0.5, z: -0.74 };
const F_CHILD = { x: 0.24, z: -0.46 };

/**
 * The South Bank's little scene, stood at the face centre. When the face is finished the wheel
 * slows and stops; at the top, one capsule's door slides open and a man kneels on its step
 * before his girl; hearts float up. Below, a child lets go of a bunch of balloons, which drift
 * up and through the wheel between two spokes without touching them, and away into the sky;
 * the crowd by the pier claps and jumps. The door closes, the wheel turns on, and every so
 * often the crowd cheers again.
 */
export function wxEyeScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  const { R, hub: HY, out, n, spokes } = EYE;
  const EX = F_EYE.x;
  const EZ = F_EYE.z;
  // the proposal: a door and a step on the capsule, the couple, the hearts
  const top = ghost(live(group()));
  top.visible = false;
  add(top);
  top.add(box(0.03, 0.003, 0.016, '#dfe6ee', 0, -0.02, 0.056));
  const door = live(group(0, 0, 0.049));
  door.add(box(0.022, 0.032, 0.003, glow('#d9f6fc', '#9fe3f2', 0.35), 0, -0.002, 0), box(0.024, 0.003, 0.004, K.white, 0, 0.014, 0, FLAT));
  top.add(door);
  const her = fuse('wxHer', () => personParts('#ff6fa8', { head: SKIN[0] }));
  her.scale.setScalar(0.2);
  her.position.set(0.006, -0.0185, 0.054);
  const him = fuse('wxHim', () => [P(G.cyl(0.02, 0.03, 0.06, 6), '#2b2733', 0, 0.03, 0), P(G.sph(0.031, 7, 5), SKIN[1], 0, 0.09, 0)]);
  him.scale.setScalar(0.2);
  him.position.set(-0.008, -0.0185, 0.058);
  top.add(her, him);
  const ring = live(P(G.tor(0.003, 0.0012, 3, 8), gilt(), -0.004, -0.004, 0.064, FLAT));
  top.add(ring);
  const hearts = [0, 1, 2].map(() => {
    const h = ghost(live(P(heartGeo(), glow('#ff4f7a', '#ff2f5f', 0.6), 0, 0, 0, FLAT)));
    h.visible = false;
    add(h);
    return h;
  });
  // the child and the balloons
  const child = group(F_CHILD.x, 0, F_CHILD.z, ...personParts('#ffcb47', { head: SKIN[2], hat: '#3a6fd4' }));
  child.scale.setScalar(0.62);
  add(child);
  const arm = live(group(F_CHILD.x + 0.022, 0.07, F_CHILD.z));
  arm.add(box(0.008, 0.05, 0.008, '#ffcb47', 0, 0.025, 0, FLAT));
  add(arm);
  const tints = ['#e4483c', '#ffcb47', '#3a6fd4', '#ff6fa8', '#4fc36a'];
  const bunch = ghost(fuse('wxBalloons', () => {
    const p = [];
    tints.forEach((c, i) => {
      const a = (i / tints.length) * TAU;
      const x = Math.sin(a) * 0.014;
      const z = Math.cos(a) * 0.014;
      const y = 0.03 + (i % 2) * 0.012;
      p.push(ball(1, c, x, y, z, { s: [0.012, 0.015, 0.012] }, 7, 5));
      p.push(beam([x, y - 0.014, z], [0, 0, 0], 0.0012, '#fffaf0', FLAT));
    });
    return p;
  }));
  add(bunch);
  // the crowd by the pier, who clap
  const crowd = crowdRows({ n: 7, w: 0.48, rows: 1 });
  crowd.group.position.set(EX, 0, EZ + 0.22);
  // crowdRows makes full-size pegs, which here stand among the wheel's smaller folk: bring them down
  crowd.group.scale.setScalar(0.67);
  add(crowd.group);
  span(g, [[0, 1.6, -1], [1, 1.6, -0.2]]);

  const pitch = TAU / n;
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    crowd.tick({ t: env.t, since: s < 0 ? -1 : s - 5 }, ph);
    const t0 = env.t - Math.max(0, s);
    const stopA = (t0 + 1.5) * EYE.w;
    // the capsule nearest the top when the wheel stops
    const k = Math.round(-stopA / pitch);
    const b = stopA + k * pitch;
    const cx = EX + Math.sin(b) * (R + out);
    const cy = HY + Math.cos(b) * (R + out);
    top.visible = s >= 2 && s < 8.05;
    top.position.set(cx, cy, EZ);
    const open = smooth((s - 2.4) / 0.6) * (1 - smooth((s - 7.4) / 0.5));
    door.position.x = open * 0.024;
    her.visible = him.visible = open > 0.5;
    ring.visible = s > 3.2 && s < 7.6;
    him.position.y = -0.0185 - (s > 3 && s < 7.4 ? 0.004 : 0);
    hearts.forEach((h, j) => {
      const u = (s - 3.4 - j * 0.6) / 3;
      h.visible = s >= 0 && u > 0 && u < 1;
      if (!h.visible) return;
      h.position.set(cx + Math.sin(u * 7 + j) * 0.03, cy + 0.04 + u * 0.3, EZ + 0.07);
      h.scale.setScalar(0.035 * Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.5) * (1 - smooth((u - 0.75) / 0.25)) + 0.0001);
    });
    // the balloons: held, let go at 4.2, through the wheel between two spokes at 6.2, then away
    const hand = [F_CHILD.x + 0.022, 0.125, F_CHILD.z];
    const gapA = Math.round((-0.9 - stopA) / pitch) * pitch + stopA;
    const C = [EX + Math.sin(gapA) * 0.24, HY + Math.cos(gapA) * 0.24, EZ];
    const E = [C[0] - 0.12, 1.55, EZ - 0.45];
    let p;
    if (s < 4.2) {
      p = [hand[0], hand[1] + Math.sin(env.t * 2) * 0.004, hand[2]];
      arm.rotation.z = 0;
    } else if (s < 6.2) {
      const u = (s - 4.2) / 2;
      p = [lerp(hand[0], C[0], u), lerp(hand[1], C[1], u), lerp(hand[2], C[2], u)];
    } else if (s < 9.6) {
      const u = (s - 6.2) / 3.4;
      p = [lerp(C[0], E[0], u), lerp(C[1], E[1], u), lerp(C[2], E[2], u)];
    } else p = null;
    bunch.visible = !!p;
    if (p) {
      bunch.position.set(p[0], p[1], p[2]);
      bunch.rotation.y = env.t * 0.6;
    }
    // the child reaches after them
    arm.rotation.z = s >= 4.2 && s < 7 ? -0.3 * hump(s, 4.2, 7) : 0;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ================================================================ D: Afternoon Tea

const CHINA = '#fbf8f1';
const CHINA_BLUE = '#3f6fc4';
const TEA = '#b8652a';
const SCONE = '#e0a656';
const SCONE_TOP = '#c98a3e';
const CREAM = '#fff4d6';
const JAM = '#c8243a';

/** A china plate of radius r standing on y: a foot, a dished top, a blue band and a gold rim. */
function plateParts(r, y = 0, { band = CHINA_BLUE } = {}) {
  return [
    P(turned([[0, 0], [r * 0.45, 0], [r * 0.5, 0.006], [r * 0.92, 0.012], [r, 0.02], [r * 0.97, 0.022], [r * 0.5, 0.012], [0, 0.012]].map(([a, b]) => [mm(a), mm(b)]), 24), CHINA, 0, y, 0),
    P(G.tor(mm(r * 0.84), 0.004, 3, 24), band, 0, y + 0.015, 0, { r: [RIGHT, 0, 0], noCast: true }),
    P(G.tor(mm(r * 0.985), 0.0025, 3, 24), gilt(), 0, y + 0.021, 0, { r: [RIGHT, 0, 0], noCast: true }),
  ];
}

/** A finger sandwich lying at x, y, z: two slices and a filling, crusts off; `tri` cuts it corner to corner. */
function sandwich(x, y, z, fill, turn, tri = false) {
  const parts = [];
  const shape = tri ? G.cyl(0.04, 0.04, 0.014, 3) : G.box(0.07, 0.014, 0.034);
  for (const [dy, c] of [[0.007, '#fff6e2'], [0.019, fill], [0.031, '#fff6e2']]) {
    const m = P(shape, c, x, y + dy, z, { r: [0, turn, 0] });
    if (dy === 0.019) m.scale.set(1.04, 0.5, 1.04);
    parts.push(m);
  }
  return parts;
}

/** A scone at x, y, z: the golden round, its darker top; `split` opens it with cream and jam. */
function scone(x, y, z, split = false) {
  const parts = [P(G.cyl(0.042, 0.046, 0.04, 12), SCONE, x, y + 0.02, z), P(G.dome(0.042, 12, 4), SCONE_TOP, x, y + 0.04, z, { s: [1, 0.3, 1] })];
  if (split) {
    parts.push(P(G.cyl(0.04, 0.04, 0.012, 12), CREAM, x, y + 0.05, z), P(G.dome(0.028, 10, 4), JAM, x, y + 0.056, z, { s: [1, 0.4, 1] }));
    parts.push(P(G.cyl(0.042, 0.044, 0.022, 12), SCONE, x, y + 0.072, z), P(G.dome(0.042, 12, 4), SCONE_TOP, x, y + 0.083, z, { s: [1, 0.3, 1] }));
  }
  return parts;
}

/**
 * The three-tier cake stand: white china plates with blue bands and gold rims on a gilt rod
 * with its ring handle on top. Below, finger sandwiches (cucumber, egg, salmon, ham) in rows and
 * triangles; in the middle, scones, two split with clotted cream and jam; on top, little cakes
 * each its own: a pink fondant fancy, a chocolate eclair, a strawberry tart, a lemon tartlet,
 * macarons in a stack, a slice of Victoria sponge. About 0.6 across and a tile tall.
 */
export function wxCakeStand() {
  const g = group();
  const add = (...m) => g.add(...m);
  const ROD = gilt();
  const Y = [0.0, 0.36, 0.66];
  const RR = [0.3, 0.23, 0.17];
  add(cyl(0.04, 0.05, 0.02, 12, ROD, 0, 0, 0));
  add(cyl(0.008, 0.008, 0.9, 8, ROD, 0, 0.02, 0));
  Y.forEach((y, i) => {
    add(...plateParts(RR[i], y + 0.02));
    add(cyl(0.02, 0.016, 0.02, 8, ROD, 0, y + 0.034, 0, FLAT));
  });
  add(P(G.tor(0.04, 0.007, 4, 16), ROD, 0, 0.98, 0));
  add(P(G.sph(0.014, 8, 6), ROD, 0, 0.92, 0));
  // the sandwiches
  const fills = ['#7fcf5c', '#ffd24d', '#ff9a8a', '#f2a6a6'];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(...sandwich(Math.sin(a) * 0.19, 0.042, Math.cos(a) * 0.19, fills[i % 4], a, i % 2 === 1));
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    add(...sandwich(Math.sin(a) * 0.09, 0.042, Math.cos(a) * 0.09, fills[(i + 1) % 4], a + RIGHT));
  }
  // a sprig of cress on the cucumber
  add(P(G.ico(0.01, 0), '#4fc36a', 0.0, 0.082, 0.19, FLAT));
  // the scones
  [[0.12, 0.05, true], [-0.12, 0.07, false], [0.02, -0.14, true], [-0.04, 0.15, false]].forEach(([x, z, split]) => add(...scone(x, Y[1] + 0.04, z, split)));
  // the little cakes
  const y = Y[2] + 0.04;
  // a pink fondant fancy with its icing drizzle
  add(blk(0.05, 0.04, 0.05, '#ff9ec4', 0.09, y, 0.03), P(G.dome(0.022, 8, 4), '#ffb9d6', 0.09, y + 0.04, 0.03, { s: [1, 0.6, 1] }));
  for (let k = 0; k < 3; k++) add(box(0.052, 0.003, 0.004, '#fffaf0', 0.09, y + 0.042, 0.015 + k * 0.015, FLAT));
  // a chocolate eclair
  add(P(G.cyl(0.016, 0.016, 0.1, 8), '#e9b46a', -0.08, y + 0.016, 0.05, { r: [0, 0, RIGHT] }), P(G.cyl(0.0165, 0.0165, 0.098, 8, Math.PI), '#5b3220', -0.08, y + 0.018, 0.05, { r: [-RIGHT, 0, RIGHT] }));
  // a strawberry tart
  add(cyl(0.032, 0.026, 0.018, 12, '#e7b06a', 0.02, y, -0.09), cyl(0.028, 0.028, 0.004, 12, CREAM, 0.02, y + 0.018, -0.09, FLAT));
  for (let k = 0; k < 4; k++) add(P(G.cone(0.01, 0.02, 6), '#e8243a', 0.02 + Math.sin(k * 1.57) * 0.014, y + 0.028, -0.09 + Math.cos(k * 1.57) * 0.014, { r: [Math.PI, 0, 0], noCast: true }));
  // a lemon tartlet with a curl of zest
  add(cyl(0.026, 0.022, 0.016, 12, '#e7b06a', -0.1, y, -0.05), cyl(0.023, 0.023, 0.004, 12, '#ffe05a', -0.1, y + 0.016, -0.05, FLAT));
  add(P(G.tor(0.006, 0.002, 3, 8), '#ffcb2a', -0.1, y + 0.022, -0.05, FLAT));
  // macarons in a little stack
  ['#b9e6a0', '#ffc2d6', '#c9b4f0'].forEach((c, k) => {
    add(cyl(0.022, 0.022, 0.009, 12, c, -0.01, y + k * 0.022, 0.1), cyl(0.019, 0.019, 0.005, 12, '#fff6e2', -0.01, y + k * 0.022 + 0.009, 0.1, FLAT));
    add(cyl(0.022, 0.022, 0.009, 12, c, -0.01, y + k * 0.022 + 0.013, 0.1));
  });
  // a slice of Victoria sponge, jam and cream in its middle, sugar on top
  const slice = group(0.06, y, -0.0);
  slice.rotation.y = 0.6;
  slice.add(P(G.cyl(0.06, 0.06, 0.022, 10, 0.7), '#f4cf7c', 0, 0.011, 0), P(G.cyl(0.06, 0.06, 0.008, 10, 0.7), JAM, 0, 0.026, 0), P(G.cyl(0.06, 0.06, 0.022, 10, 0.7), '#f4cf7c', 0, 0.041, 0), P(G.cyl(0.058, 0.058, 0.002, 10, 0.7), '#fffaf0', 0, 0.053, 0, FLAT));
  add(slice);
  return g;
}

/** The milk jug: a white china jug with its lip and handle, a blue band, milk showing at the top. */
export function wxMilkJug() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(turned([[0, 0], [0.05, 0], [0.058, 0.03], [0.054, 0.08], [0.046, 0.12], [0.05, 0.14], [0.046, 0.14], [0.04, 0.12], [0, 0.12]], 16), CHINA, 0, 0, 0));
  add(P(G.tor(0.054, 0.004, 3, 16), CHINA_BLUE, 0, 0.05, 0, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.042, 0.042, 0.004, 16, '#fffdf6', 0, 0.116, 0, FLAT));
  add(P(frustum(0.03, 0.02, 0.022, 0.03, 0.02, 0, 0.02), CHINA, 0, 0.125, 0.04));
  add(P(bar([[0, 0.11, -0.046], [0, 0.11, -0.08], [0, 0.06, -0.085], [0, 0.03, -0.054]], 0.007, { sides: 6 }), CHINA, 0, 0, 0));
  return g;
}

/**
 * Clotted cream and strawberry jam in two little china pots, each with its spoon stuck in, on a
 * saucer: the cream thick and yellow-crusted, the jam with whole strawberries in it.
 */
export function wxCreamJam() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(...plateParts(0.14, 0));
  for (const [x, fill, top] of [[-0.055, CREAM, '#f4d98a'], [0.055, JAM, '#a81c30']]) {
    add(P(turned([[0, 0], [0.032, 0], [0.042, 0.04], [0.044, 0.06], [0.04, 0.06], [0, 0.05]], 14), CHINA, x, 0.012, 0));
    add(P(G.dome(0.038, 12, 4), fill, x, 0.06, 0, { s: [1, 0.45, 1] }));
    add(P(G.ico(0.012, 0), top, x + 0.012, 0.072, 0.008, FLAT));
    add(beam([x - 0.01, 0.065, 0], [x - 0.04, 0.13, -0.02], 0.005, '#c9cfd9', FLAT));
    add(P(G.sph(0.012, 6, 4), '#c9cfd9', x - 0.004, 0.062, 0.004, { s: [1, 0.35, 1.4], noCast: true }));
  }
  add(P(G.cone(0.012, 0.022, 6), '#e8243a', 0.06, 0.085, 0.006, { r: [2.6, 0, 0.3], noCast: true }));
  return g;
}

/** The silver tea strainer resting on its little drip bowl, a few leaves in its mesh. */
export function wxStrainer() {
  const g = group();
  const add = (...m) => g.add(...m);
  const SILVER = '#c9cfd9';
  add(P(turned([[0, 0], [0.03, 0], [0.05, 0.02], [0.054, 0.03], [0.05, 0.03], [0, 0.012]], 14), SILVER, 0, 0, 0));
  add(P(G.tor(0.04, 0.004, 3, 16), SILVER, 0, 0.034, 0, { r: [RIGHT, 0, 0] }));
  add(P(G.dome(0.038, 12, 4), '#9aa3b4', 0, 0.034, 0, { r: [Math.PI, 0, 0], s: [1, 0.6, 1] }));
  for (const [x, z] of [[0.01, 0.004], [-0.008, -0.01], [0.0, 0.014]]) add(box(0.01, 0.003, 0.006, '#5b3a22', x, 0.024, z, { r: [0, x * 100, 0], noCast: true }));
  add(box(0.09, 0.006, 0.014, SILVER, 0.08, 0.036, 0), P(G.tor(0.008, 0.003, 3, 8), SILVER, 0.13, 0.036, 0, { r: [RIGHT, 0, 0] }));
  return g;
}

/**
 * The newspaper, folded and propped up like a tent (somebody was doing the crossword: the
 * squares are there, the letters are not): columns of grey type-lines, a picture box, a fold.
 * The open end looks toward +x. About 0.36 long.
 */
export function wxNewspaper() {
  const g = group();
  const add = (...m) => g.add(...m);
  const PAPER = '#f4f0e6';
  const INK = '#9a97a3';
  const L = 0.36;
  const A = 0.55;
  for (const sz of [-1, 1]) {
    const leaf = group(0, 0, sz * 0.0);
    leaf.rotation.x = sz * A;
    leaf.add(box(L, 0.004, 0.2, PAPER, 0, 0, sz * 0.1));
    // type in columns, a picture, a heading bar, the crossword grid on one side
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 8; r++) {
        if (sz > 0 && c === 3 && r < 5) continue;
        leaf.add(box(0.07, 0.001, 0.006, INK, -0.13 + c * 0.085, 0.0026 * sz, sz * (0.04 + r * 0.018), FLAT));
      }
    }
    leaf.add(box(0.3, 0.001, 0.014, '#5b5866', 0, 0.0026 * sz, sz * 0.02, FLAT));
    if (sz > 0) {
      leaf.add(box(0.07, 0.001, 0.07, '#7f8fa6', 0.125, 0.0026, 0.07, FLAT));
      // somebody's reading glasses, left lying on the fold, their arms folded over the ridge
      for (const lx of [-0.045, 0.0]) {
        leaf.add(P(G.tor(0.018, 0.0028, 4, 14), '#5b3a22', lx, 0.006, 0.05, { r: [RIGHT, 0, 0], noCast: true }));
        leaf.add(P(G.cyl(0.016, 0.016, 0.001, 14), '#dff4ff', lx, 0.005, 0.05, FLAT));
        leaf.add(box(0.003, 0.003, 0.05, '#5b3a22', lx + (lx < 0 ? -0.017 : 0.017), 0.006, 0.026, FLAT));
      }
      leaf.add(box(0.01, 0.003, 0.003, '#5b3a22', -0.0225, 0.007, 0.05, FLAT));
    } else {
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) leaf.add(box(0.011, 0.001, 0.011, (i * 3 + j * 7) % 5 === 0 ? '#2b2733' : '#fffaf0', 0.1 + i * 0.013, -0.0026, -(0.12 + j * 0.013), FLAT));
    }
    g.add(leaf);
  }
  // the ridge of the fold is at the top; lift the whole tent so its edges rest on the cloth
  g.children.forEach((c) => {
    c.position.y = Math.sin(A) * 0.2 + 0.002;
  });
  // a pencil left by it
  add(P(G.cyl(0.004, 0.004, 0.12, 6), '#ffcb47', 0.05, 0.004, 0.17, { r: [RIGHT, 0.3, 0] }), P(G.cone(0.004, 0.012, 6), '#e7c08a', 0.05 + Math.sin(0.3) * 0.066, 0.004, 0.17 + Math.cos(0.3) * 0.066, { r: [RIGHT, 0.3, 0] }));
  return g;
}

/** Where wx.py puts the tea things on face D; the scene works from these. */
const D_POT = { x: 0.42, z: -0.42 };
const D_CUP = { x: 0.42, z: 0.0 };
const D_BOWL = { x: 0.78, z: -0.04 };
const D_PLATE = { x: -0.1, z: 0.2 };
const D_TENT = { x: -0.62, z: 0.56 };

/**
 * Afternoon Tea's little scene, stood at the face centre, with the teapot, the cup, the sugar
 * bowl and the side plate in it. When the face is finished the teapot in its knitted cosy
 * shivers, tips itself up and pours into the cup, the tea rising in it; it sets itself down. A
 * sugar lump hops out of the bowl, arcs over and drops in with a splash. Then a mouse in a tiny
 * bowler hat trots out of the folded newspaper, takes the scone off the side plate, and carries
 * it home. Steam curls from the cup; now and then the mouse looks out.
 */
export function wxTeaScene() {
  const g = group();
  const add = (...m) => g.add(...m);
  // ---- the teapot in its cosy, as one tilting figure about its front foot
  const pot = live(group(D_POT.x, 0, D_POT.z + 0.17));
  const potBody = group(0, 0, -0.17);
  potBody.add(P(turned([[0, 0], [0.09, 0], [0.13, 0.03], [0.145, 0.09], [0.13, 0.16], [0.09, 0.2], [0, 0.2]], 16), CHINA, 0, 0, 0));
  // the cosy: knitted rings in three colours, ribbed, a pompom on top
  const wool = ['#e4483c', '#ffcb47', '#3a8f6a', '#fffaf0'];
  const COSY = [[0.158, 0.03], [0.162, 0.07], [0.158, 0.11], [0.145, 0.15], [0.122, 0.19], [0.09, 0.225], [0.05, 0.25], [0.0, 0.26]];
  for (let i = 0; i < COSY.length - 1; i++) {
    const [r0, y0] = COSY[i];
    const [r1, y1] = COSY[i + 1];
    potBody.add(P(turned([[r0, 0], [r1, y1 - y0]].map(([a, b]) => [mm(a), mm(b)]), 16), wool[i % 4], 0, y0, 0));
  }
  potBody.add(P(G.tor(0.158, 0.008, 4, 20), wool[2], 0, 0.03, 0, { r: [RIGHT, 0, 0] }));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    potBody.add(box(0.006, 0.12, 0.006, '#c2362e', Math.sin(a) * 0.159, 0.09, Math.cos(a) * 0.159, { noCast: true }));
  }
  potBody.add(P(G.ico(0.035, 1), '#ff8fb0', 0, 0.285, 0));
  // the spout out of the front (+z) and the handle out of the back
  potBody.add(P(bar([[0, 0.08, 0.13], [0, 0.11, 0.2], [0, 0.18, 0.25], [0, 0.27, 0.3]], 0.018, { sides: 8 }), CHINA, 0, 0, 0));
  potBody.add(P(G.tor(0.02, 0.004, 3, 10), gilt(), 0, 0.27, 0.3, { r: [RIGHT + 0.6, 0, 0], noCast: true }));
  potBody.add(P(bar([[0, 0.18, -0.15], [0, 0.19, -0.22], [0, 0.11, -0.25], [0, 0.05, -0.15]], 0.016, { sides: 6 }), CHINA, 0, 0, 0));
  pot.add(potBody);
  add(pot);
  // a trivet under it
  add(cyl(0.17, 0.17, 0.008, 16, '#c9cfd9', D_POT.x, 0, D_POT.z, FLAT));
  // ---- the cup and saucer, the tea in it, the spoon
  add(...plateParts(0.15, 0).map((m) => {
    m.position.x += D_CUP.x;
    m.position.z += D_CUP.z;
    return m;
  }));
  add(P(turned([[0, 0], [0.04, 0], [0.05, 0.01], [0.075, 0.04], [0.09, 0.075], [0.092, 0.085], [0.086, 0.085], [0.07, 0.045], [0.04, 0.02], [0, 0.02]], 20), CHINA, D_CUP.x, 0.018, D_CUP.z));
  add(P(G.tor(0.072, 0.004, 3, 20), CHINA_BLUE, D_CUP.x, 0.07, D_CUP.z, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.tor(0.09, 0.003, 3, 20), gilt(), D_CUP.x, 0.103, D_CUP.z, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(bar([[0.085, 0.085, 0], [0.12, 0.08, 0], [0.12, 0.045, 0], [0.075, 0.045, 0]], 0.008, { sides: 6 }), CHINA, D_CUP.x, 0.018, D_CUP.z));
  add(box(0.12, 0.005, 0.014, '#c9cfd9', D_CUP.x - 0.02, 0.026, D_CUP.z + 0.115, { r: [0, 0.3, 0] }), P(G.sph(0.018, 8, 5), '#c9cfd9', D_CUP.x - 0.08, 0.026, D_CUP.z + 0.135, { s: [1, 0.3, 1.4], noCast: true }));
  const tea = live(P(G.cyl(1, 1, 0.004, 20), glow(TEA, '#8a3a10', 0.15), D_CUP.x, 0.04, D_CUP.z, FLAT));
  add(tea);
  const stream = ghost(live(P(G.cyl(0.008, 0.008, 1, 6), glow(TEA, '#8a3a10', 0.2), 0, 0, 0, FLAT)));
  stream.visible = false;
  add(stream);
  const steam = [0, 1, 2].map(() => {
    const m = ghost(live(P(G.sph(0.016, 6, 4), mat('#ffffff', { transparent: true, opacity: 0.6, depthWrite: false }), 0, 0, 0, FLAT)));
    m.visible = false;
    add(m);
    return m;
  });
  // ---- the sugar bowl with its lumps and tongs, the jumping lump, the splash
  add(P(turned([[0, 0], [0.04, 0], [0.07, 0.03], [0.08, 0.07], [0.075, 0.07], [0.06, 0.04], [0, 0.03]], 16), CHINA, D_BOWL.x, 0, D_BOWL.z));
  add(P(G.tor(0.078, 0.003, 3, 16), gilt(), D_BOWL.x, 0.07, D_BOWL.z, { r: [RIGHT, 0, 0], noCast: true }));
  for (const [dx, dz, r] of [[-0.02, 0.01, 0.2], [0.02, -0.01, 0.7], [0.0, 0.025, 1.1], [0.015, 0.02, 0.4], [-0.02, -0.02, 0.9]]) add(box(0.024, 0.024, 0.024, '#fffdf8', D_BOWL.x + dx, 0.06, D_BOWL.z + dz, { r: [0.2, r, 0.1] }));
  add(beam([D_BOWL.x - 0.03, 0.075, D_BOWL.z + 0.06], [D_BOWL.x + 0.07, 0.11, D_BOWL.z + 0.1], 0.006, '#c9cfd9', FLAT));
  add(beam([D_BOWL.x - 0.03, 0.075, D_BOWL.z + 0.06], [D_BOWL.x + 0.08, 0.1, D_BOWL.z + 0.08], 0.006, '#c9cfd9', FLAT));
  // the tongs have one more lump in their jaws, held up over the bowl
  add(box(0.022, 0.022, 0.022, '#fffdf8', D_BOWL.x + 0.078, 0.104, D_BOWL.z + 0.09, { r: [0.3, 0.5, 0.2] }));
  const lump = live(P(G.box(0.024, 0.024, 0.024), '#fffdf8', D_BOWL.x, 0.072, D_BOWL.z));
  add(lump);
  const splash = burst('wxTeaSplash', ['#d98a4a', TEA, '#fff1d6', '#d98a4a', TEA, '#fff1d6'], 0.12);
  add(splash);
  // ---- the side plate and its scone, the mouse in his bowler
  add(...plateParts(0.1, 0).map((m) => {
    m.position.x += D_PLATE.x;
    m.position.z += D_PLATE.z;
    return m;
  }));
  const sc = live(group(D_PLATE.x, 0.016, D_PLATE.z, ...scone(0, 0, 0, false)));
  add(sc);
  const mouse = ghost(fuse('wxMouse', () => [
    ...mouseParts('#a7a3b3'),
    P(G.cyl(0.013, 0.013, 0.012, 10), '#2b2733', 0.036, 0.054, 0),
    P(G.dome(0.013, 10, 4), '#2b2733', 0.036, 0.06, 0),
    P(G.cyl(0.02, 0.02, 0.002, 12), '#2b2733', 0.036, 0.049, 0),
    box(0.002, 0.005, 0.02, '#e4483c', 0.036, 0.053, 0, FLAT),
  ]));
  mouse.scale.setScalar(1.4);
  mouse.rotation.order = 'YXZ';
  add(mouse);
  span(g, [[-0.8, 0.5, -0.6], [0.9, 0.5, 0.7]]);

  // The tilt of the pot about its front foot, and where its spout's tip is then.
  const TIP = [0, 0.27, 0.3 - 0.17];
  const tipAt = (a) => [D_POT.x, TIP[1] * Math.cos(a) - TIP[2] * Math.sin(a), D_POT.z + 0.17 + TIP[1] * Math.sin(a) + TIP[2] * Math.cos(a)];
  const OUT = [D_TENT.x + 0.2, D_TENT.z];
  const dir = [D_PLATE.x - OUT[0], D_PLATE.z - OUT[1]];
  const dl = Math.hypot(dir[0], dir[1]);
  const STOP = [D_PLATE.x - (dir[0] / dl) * 0.14, D_PLATE.z - (dir[1] / dl) * 0.14];
  const IN = [D_TENT.x - 0.02, D_TENT.z];
  const goPath = [IN, OUT, STOP];
  const backPath = [STOP, OUT, IN];
  const goLen = Math.hypot(OUT[0] - IN[0], OUT[1] - IN[1]) + Math.hypot(STOP[0] - OUT[0], STOP[1] - OUT[1]);
  g.userData.tick = (env, ph = 0) => {
    const s = sinceOf(env);
    const t = env.t;
    // the pour
    const shiver = s >= 0 ? hump(s, 0, 0.8) * Math.sin(t * 40) * 0.04 : 0;
    const tilt = s < 0 ? 0 : 0.55 * smooth((s - 0.8) / 1.0) * (1 - smooth((s - 3.9) / 0.8));
    pot.rotation.x = tilt + shiver;
    pot.position.y = s >= 0 ? hump(s, 0, 0.8) * 0.01 : 0;
    const pouring = s > 1.8 && s < 4.0;
    stream.visible = pouring;
    const fill = s < 0 ? 0 : smooth((s - 1.9) / 2.0);
    const level = 0.04 + fill * 0.042;
    const rr = 0.045 + fill * 0.032;
    tea.position.y = level;
    tea.scale.set(rr, 1, rr);
    if (pouring) {
      const tip = tipAt(tilt);
      const drop = tip[1] - level;
      stream.position.set(tip[0], tip[1] - drop / 2, tip[2]);
      stream.scale.set(1, drop, 1);
    }
    // the lump: up out of the bowl, over, and in
    const lu = (s - 4.4) / 0.8;
    if (s < 4.4 || s < 0) {
      lump.visible = true;
      lump.position.set(D_BOWL.x, 0.072, D_BOWL.z);
    } else if (lu < 1) {
      lump.visible = true;
      lump.position.set(lerp(D_BOWL.x, D_CUP.x, lu), lerp(0.072, level, lu) + Math.sin(lu * Math.PI) * 0.3, lerp(D_BOWL.z, D_CUP.z, lu));
      lump.rotation.set(lu * 6, lu * 4, 0);
    } else lump.visible = false;
    burstPose(splash, (s - 5.2) / 0.6, D_CUP.x, level + 0.01, D_CUP.z, { size: 0.09, height: 0.08 });
    // steam once the cup is full
    steam.forEach((m, j) => {
      const u = ((t * 0.4 + j / 3) % 1);
      m.visible = fill > 0.5;
      m.position.set(D_CUP.x + Math.sin(u * 6 + j * 2) * 0.02, level + 0.02 + u * 0.22, D_CUP.z + Math.cos(u * 5 + j) * 0.015);
      m.scale.setScalar(0.6 + u * 1.2);
    });
    // the mouse
    const SP = 0.22;
    const m0 = 5.2;
    const m1 = m0 + goLen / SP;
    const m2 = m1 + 0.8;
    const m3 = m2 + goLen / SP;
    let carried = false;
    if (s < m0) {
      // before (and between his outings): only his nose and hat at the tent's mouth, now and then
      mouse.visible = false;
    } else if (s < m1) {
      mouse.visible = true;
      trot(mouse, goPath, (s - m0) * SP, 0.006);
    } else if (s < m2) {
      mouse.visible = true;
      trot(mouse, goPath, goLen, 0.0);
      carried = s > m1 + 0.4;
    } else if (s < m3) {
      mouse.visible = true;
      trot(mouse, backPath, (s - m2) * SP, 0.006);
      carried = true;
    } else {
      // home: he looks out of the tent every few seconds
      const peek = hump((s - m3) % 6, 3, 5);
      mouse.visible = peek > 0.05;
      mouse.position.set(D_TENT.x + 0.14 + peek * 0.08, 0, D_TENT.z);
      mouse.rotation.set(0, 0, 0);
    }
    if (mouse.visible && s < m3) {
      // inside the tent he is not to be seen
      mouse.visible = mouse.position.x > D_TENT.x + 0.22;
    }
    sc.visible = s < m3 - 0.6 && !(carried && mouse.position.x < D_TENT.x + 0.24);
    if (carried) {
      // the scone rides on his back
      sc.position.set(mouse.position.x, mouse.position.y + 0.08, mouse.position.z);
      sc.scale.setScalar(0.8);
    } else {
      sc.position.set(D_PLATE.x, 0.016, D_PLATE.z);
      sc.scale.setScalar(1);
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- D: more on the table

/** Crumbs, a handful of tiny bits of scone and pastry about x, z. */
function crumbs(x, z, n, spread, seed) {
  const Q = rng(seed);
  const out = [];
  for (let i = 0; i < n; i++) out.push(P(G.ico(mm(0.004 + Q() * 0.004), 0), i % 3 ? SCONE : SCONE_TOP, x + (Q() - 0.5) * spread, 0.004, z + (Q() - 0.5) * spread, FLAT));
  return out;
}

/**
 * A wicker basket of warm scones under a checked napkin, one corner turned back so that three
 * golden tops show, one scone already out on the cloth beside it with a bite gone. A little
 * curl of warmth rises from the gap now and then. About 0.24 across.
 */
export function wxSconeBasket() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W1 = '#c98f4e';
  const W2 = '#a8703a';
  add(P(turned([[0, 0], [0.09, 0], [0.11, 0.05], [0.115, 0.06], [0.108, 0.06], [0.1, 0.03], [0, 0.01]], 20), W1, 0, 0, 0));
  // the weave: bands round the side and ribs up it
  for (let k = 0; k < 3; k++) add(P(G.tor(mm(0.096 + k * 0.006), 0.0035, 3, 20), k % 2 ? W1 : W2, 0, 0.012 + k * 0.016, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    add(beam([Math.sin(a) * 0.092, 0.002, Math.cos(a) * 0.092], [Math.sin(a) * 0.114, 0.058, Math.cos(a) * 0.114], 0.004, W2, FLAT));
  }
  add(P(G.tor(0.112, 0.006, 4, 20), W2, 0, 0.06, 0, { r: [RIGHT, 0, 0] }));
  // the scones showing, and the napkin over the back half, checked, one corner folded up
  for (const [x, z] of [[0.03, 0.04], [-0.035, 0.035], [0.0, -0.01]]) add(...scone(x, 0.024, z));
  const nap = group(0, 0.07, -0.05);
  nap.rotation.y = 0.35;
  nap.add(box(0.21, 0.006, 0.12, '#fffaf0', 0, 0.01, 0, { r: [0.15, 0, 0] }));
  for (let i = 0; i < 5; i++) nap.add(box(0.012, 0.002, 0.12, '#5b8fd4', -0.08 + i * 0.04, 0.014, 0, { r: [0.15, 0, 0], noCast: true }));
  for (let j = 0; j < 3; j++) nap.add(box(0.21, 0.002, 0.012, '#5b8fd4', 0, 0.014 - (j - 1) * 0.04 * Math.sin(0.15), (j - 1) * 0.04, { r: [0.15, 0, 0], noCast: true }));
  nap.add(P(G.cone(0.05, 0.004, 3), '#fffaf0', 0.08, 0.03, 0.06, { r: [0.5, 0.3, 0.2] }));
  add(nap);
  // the handle arching over
  for (const sx of [-1, 1]) add(beam([sx * 0.108, 0.06, 0], [sx * 0.05, 0.2, 0], 0.008, W2), beam([sx * 0.05, 0.2, 0], [0, 0.215, 0], 0.008, W2));
  // the one out on the cloth, bitten: a pale notch and crumbs round it
  add(group(0.17, 0, 0.07, ...scone(0, 0, 0)));
  add(P(G.cyl(0.02, 0.02, 0.046, 8), '#fff0cf', 0.2, 0.022, 0.07));
  add(...crumbs(0.22, 0.1, 9, 0.06, 5));
  const warm = ghost(live(P(G.tor(0.014, 0.003, 3, 10, Math.PI * 1.3), mat('#ffffff', { transparent: true, opacity: 0.5, depthWrite: false }), 0.03, 0.1, 0.05, { noCast: true })));
  add(warm);
  g.userData.tick = (env) => {
    const u = (env.t * 0.35) % 1;
    warm.position.set(0.03 + Math.sin(u * 7) * 0.01, 0.1 + u * 0.12, 0.05);
    warm.scale.setScalar(0.6 + u);
    warm.visible = u < 0.85;
  };
  g.userData.tick({ t: 0 });
  return g;
}

/**
 * A long plate of finger sandwiches in a row, crusts off: cucumber, egg, salmon, ham; one at the
 * end has a neat round bite out of it, and two sprigs of cress have fallen on the plate.
 */
export function wxFingerSandwiches() {
  const g = group();
  const add = (...m) => g.add(...m);
  const plate = group(0, 0, 0, ...plateParts(0.13, 0));
  plate.scale.set(1.35, 1, 0.75);
  add(plate);
  const fills = ['#7fcf5c', '#ffd24d', '#ff9a8a', '#f2a6a6', '#7fcf5c'];
  for (let i = 0; i < 4; i++) add(...sandwich(-0.11 + i * 0.05, 0.016, 0, fills[i], RIGHT + (i % 2 ? 0.08 : -0.06)));
  // the bitten one, turned a little, a round bite out of its corner
  add(...sandwich(0.1, 0.016, 0.01, fills[4], RIGHT + 0.3));
  add(P(G.cyl(0.016, 0.016, 0.04, 10), '#fbf8f1', 0.11, 0.036, -0.024));
  add(P(G.ico(0.008, 0), '#4fc36a', -0.02, 0.03, 0.06, FLAT), P(G.ico(0.006, 0), '#4fc36a', 0.0, 0.03, 0.062, FLAT));
  add(...crumbs(0.15, 0.05, 6, 0.04, 8));
  return g;
}

/**
 * A little glass vase of sweet peas, frilly pink, mauve, white and deep red flowers on curling
 * stems with tendrils; one petal has fallen on the cloth and stirs in the draught.
 */
export function wxSweetPeas() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(P(turned([[0, 0], [0.035, 0], [0.04, 0.03], [0.026, 0.09], [0.03, 0.12], [0.034, 0.125], [0.028, 0.125], [0.022, 0.1], [0, 0.1]], 8), mat('#cfeef6', { transparent: true, opacity: 0.6 }), 0, 0, 0));
  add(cyl(0.024, 0.03, 0.06, 8, '#9fd7c2', 0, 0.012, 0, FLAT));
  const colours = ['#ff8fc0', '#c38be8', '#fffaf0', '#c22f56', '#ffb3d0', '#9d6fe0', '#ff6fa8'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + dice(i) * 0.4;
    const r = 0.06 + dice(i + 3) * 0.05;
    const top = [Math.sin(a) * r, 0.2 + dice(i + 9) * 0.07, Math.cos(a) * r];
    const mid = [top[0] * 0.4, 0.15, top[2] * 0.4];
    add(beam([0, 0.1, 0], mid, 0.003, '#5aa84a', FLAT), beam(mid, top, 0.003, '#5aa84a', FLAT));
    const c = colours[i % colours.length];
    // a sweet pea: a big frilled standard behind two wings and a keel
    const fl = group(top[0], top[1], top[2]);
    fl.rotation.set(0.3 * Math.cos(a), a, -0.3 * Math.sin(a));
    fl.add(P(G.sph(0.022, 7, 5), c, 0, 0.012, -0.004, { s: [1, 1, 0.35] }));
    fl.add(P(G.sph(0.012, 6, 4), c, -0.009, 0.0, 0.008, { s: [0.7, 1, 0.6] }), P(G.sph(0.012, 6, 4), c, 0.009, 0.0, 0.008, { s: [0.7, 1, 0.6] }));
    fl.add(P(G.sph(0.006, 5, 4), '#fffaf0', 0, -0.006, 0.012, FLAT));
    add(fl);
    if (i % 3 === 0) add(P(bar([top, [top[0] * 1.3, top[1] - 0.03, top[2] * 1.3], [top[0] * 1.2, top[1] - 0.05, top[2] * 1.45]], 0.0015, { sides: 3 }), '#7fc65a', 0, 0, 0, FLAT));
  }
  for (const [x, z, ry] of [[0.03, 0.05, 0.4], [-0.04, 0.04, 2.2]]) add(P(G.sph(0.016, 6, 4), '#5aa84a', x, 0.12, z, { s: [1.4, 0.25, 0.7], r: [0, ry, 0.5], noCast: true }));
  const petal = live(P(G.sph(0.018, 7, 4), '#ff8fc0', 0.09, 0.004, 0.06, { s: [1, 0.2, 0.8], noCast: true }));
  add(petal);
  g.userData.tick = (env) => {
    petal.rotation.y = Math.sin(env.t * 0.9) * 0.4;
    petal.rotation.z = Math.max(0, Math.sin(env.t * 1.7)) * 0.25;
  };
  g.userData.tick({ t: 0 });
  return g;
}

/**
 * A honey pot shaped like a skep, banded, with a wooden dipper through its lid and a golden drip
 * down its side; a bee circles it, comes down on the lid, and lifts off again.
 */
export function wxHoneyPot() {
  const g = group();
  const add = (...m) => g.add(...m);
  const H = '#f3b23a';
  const HD = '#d8902a';
  for (let k = 0; k < 5; k++) {
    const r0 = mm(0.05 - Math.pow(k / 5, 2) * 0.035);
    const r1 = mm(0.05 - Math.pow((k + 1) / 5, 2) * 0.035);
    add(cyl(r1, r0, 0.022, 14, k % 2 ? H : HD, 0, k * 0.022, 0));
  }
  add(P(G.dome(0.018, 10, 4), HD, 0, 0.11, 0), P(G.sph(0.008, 6, 4), H, 0, 0.128, 0));
  add(beam([0.006, 0.1, 0.004], [0.06, 0.2, 0.03], 0.006, '#c99a62'));
  for (let k = 0; k < 3; k++) add(cyl(0.012, 0.012, 0.005, 8, '#c99a62', 0.006 + k * 0.004, 0.084 + k * 0.006, 0.004, FLAT));
  add(P(bar([[0.035, 0.09, 0.03], [0.042, 0.06, 0.036], [0.048, 0.03, 0.034], [0.05, 0.005, 0.03]], 0.005, { sides: 5 }), glow(H, '#ff9a00', 0.3), 0, 0, 0, FLAT));
  add(P(G.sph(0.012, 7, 4), glow(H, '#ff9a00', 0.3), 0.055, 0.002, 0.03, { s: [1, 0.25, 1], noCast: true }));
  const bee = live(fuse('wxBee', () => [
    P(G.sph(0.008, 7, 5), '#ffcb2a', 0, 0, 0, { s: [1.4, 1, 1] }),
    box(0.003, 0.0165, 0.0165, '#2b2733', 0.002, 0, 0, FLAT),
    box(0.003, 0.0165, 0.0165, '#2b2733', -0.006, 0, 0, FLAT),
    P(G.sph(0.009, 6, 4), '#eef8ff', 0, 0.008, 0.008, { s: [0.6, 0.2, 1], noCast: true }),
    P(G.sph(0.009, 6, 4), '#eef8ff', 0, 0.008, -0.008, { s: [0.6, 0.2, 1], noCast: true }),
  ]));
  add(bee);
  g.userData.tick = (env) => {
    const u = (env.t % 7) / 7;
    if (u < 0.65) {
      const a = (u / 0.65) * TAU * 2;
      bee.position.set(Math.sin(a) * 0.1, 0.16 + Math.sin(a * 3) * 0.02, Math.cos(a) * 0.1);
      bee.rotation.set(0, a + RIGHT, 0);
    } else {
      // down on the lid by the knob, then up and away
      const k = smooth((u - 0.65) / 0.08) * (1 - smooth((u - 0.92) / 0.08));
      bee.position.set(lerp(0, 0.016, k), lerp(0.16, 0.136, k), lerp(0.1, 0.012, k));
      bee.rotation.set(0, RIGHT * 0.5, 0);
    }
  };
  g.userData.tick({ t: 0 });
  return g;
}

/**
 * The other cup, half drunk and left: a rose-painted cup on its saucer with a lipstick mark on
 * the rim, the teaspoon put down in the saucer, a slice of lemon on the side, a wisp of steam.
 */
export function wxSecondCup() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(...plateParts(0.1, 0, { band: '#d65a8a' }));
  add(P(turned([[0, 0], [0.03, 0], [0.038, 0.008], [0.058, 0.03], [0.068, 0.056], [0.069, 0.064], [0.064, 0.064], [0.053, 0.034], [0.03, 0.015], [0, 0.015]], 18), CHINA, 0, 0.014, 0));
  add(cyl(0.055, 0.055, 0.003, 18, glow(TEA, '#8a3a10', 0.12), 0, 0.054, 0, FLAT));
  // roses painted round it
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    add(P(G.sph(0.007, 6, 4), '#e8578a', Math.sin(a) * 0.063, 0.05, Math.cos(a) * 0.063, { s: [1, 1, 0.4], r: [0, a, 0], noCast: true }));
    add(P(G.sph(0.005, 5, 3), '#5aa84a', Math.sin(a + 0.15) * 0.062, 0.044, Math.cos(a + 0.15) * 0.062, { s: [1, 0.6, 0.4], r: [0, a, 0], noCast: true }));
  }
  // the lipstick mark on the rim, toward the front
  add(P(G.tor(0.0665, 0.0032, 3, 18, 0.35), '#d0233f', 0, 0.078, 0, { r: [RIGHT, 0, RIGHT - 0.17], noCast: true }));
  add(P(bar([[-0.064, 0.07, 0], [-0.095, 0.066, 0], [-0.095, 0.036, 0], [-0.058, 0.034, 0]], 0.007, { sides: 6 }), CHINA, 0, 0.0, 0));
  // the teaspoon in the saucer, and the lemon
  add(beam([0.05, 0.02, 0.06], [0.0, 0.018, 0.085], 0.004, '#c9cfd9', FLAT), P(G.sph(0.01, 7, 4), '#c9cfd9', 0.058, 0.02, 0.056, { s: [1, 0.3, 1.4], noCast: true }));
  add(P(G.cyl(0.016, 0.016, 0.004, 10, Math.PI), '#ffe05a', -0.06, 0.02, 0.055, { r: [0, 0.4, 0] }), P(G.cyl(0.013, 0.013, 0.0045, 10, Math.PI), '#fff6b8', -0.06, 0.02, 0.055, { r: [0, 0.4, 0], noCast: true }));
  const steam = ghost(live(P(G.tor(0.012, 0.0025, 3, 10, Math.PI * 1.2), mat('#ffffff', { transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.1, 0, { noCast: true })));
  add(steam);
  g.userData.tick = (env) => {
    const u = (env.t * 0.3 + 0.5) % 1;
    steam.position.set(Math.sin(u * 6) * 0.01, 0.08 + u * 0.14, 0);
    steam.rotation.y = u * 3;
    steam.visible = u < 0.85;
  };
  g.userData.tick({ t: 0 });
  return g;
}

/**
 * Left on the cloth: a jam spoon with a red drip running off it into a little spot on the lace,
 * crumbs, and a folded linen napkin in a silver ring.
 */
export function wxJamSpoon() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(beam([-0.06, 0.006, -0.01], [0.04, 0.01, 0.006], 0.006, '#c9cfd9'));
  add(P(G.sph(0.016, 8, 4), '#c9cfd9', 0.056, 0.008, 0.008, { s: [1.3, 0.35, 1], noCast: true }));
  add(P(G.dome(0.012, 8, 3), JAM, 0.056, 0.011, 0.008, { s: [1.2, 0.5, 0.9], noCast: true }));
  add(P(G.sph(0.006, 6, 4), JAM, 0.074, 0.006, 0.012, { s: [1, 1.3, 1], noCast: true }), P(G.cyl(0.016, 0.016, 0.002, 10), JAM, 0.08, 0.002, 0.014, FLAT));
  add(...crumbs(-0.02, 0.05, 8, 0.07, 13));
  // the napkin, folded in a long triangle with a silver ring round its middle
  const nap = group(-0.05, 0, 0.12);
  nap.rotation.y = -0.4;
  nap.add(P(G.cyl(0.06, 0.06, 0.012, 3), '#f6efe0', 0, 0.006, 0));
  nap.add(P(G.cyl(0.058, 0.058, 0.002, 3), '#e6d8bd', 0, 0.013, 0, FLAT));
  nap.add(P(G.tor(0.014, 0.004, 4, 12), '#c9cfd9', 0.0, 0.012, 0.0, { r: [0, RIGHT, 0], s: [1, 1, 1.6] }));
  add(nap);
  return g;
}

/**
 * A gold pocket watch lying open, its lid up and the face at four o clock (no numbers, just
 * ticks), the second hand going round; its chain trails off over the lace to a red fob.
 */
export function wxPocketWatch() {
  const g = group();
  const add = (...m) => g.add(...m);
  const GOLD = gilt();
  add(cyl(0.05, 0.05, 0.012, 20, GOLD, 0, 0, 0), cyl(0.044, 0.044, 0.002, 20, '#fffaf0', 0, 0.012, 0, FLAT));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    add(box(0.003, 0.001, i % 3 ? 0.006 : 0.01, '#2b2733', Math.sin(a) * 0.036, 0.0145, -Math.cos(a) * 0.036, { r: [0, -a, 0], noCast: true }));
  }
  // the hands at four: the minute hand straight up, the hour hand a third of the way round
  const hand = (len, a, w, c) => {
    const h = group(0, 0.0155, 0);
    h.rotation.y = -a;
    h.add(box(w, 0.0015, len, c, 0, 0, -len / 2, FLAT));
    return h;
  };
  add(hand(0.034, 0, 0.003, '#2b2733'), hand(0.022, (4 / 12) * TAU, 0.004, '#2b2733'));
  const sec = live(hand(0.03, 0, 0.0012, '#c2243a'));
  add(sec, cyl(0.004, 0.004, 0.004, 8, GOLD, 0, 0.014, 0, FLAT));
  // the open lid stood up behind, an engraved ring on it
  const lid = group(0, 0.008, -0.05);
  lid.rotation.x = -1.9;
  lid.add(P(G.cyl(0.05, 0.05, 0.008, 20), GOLD, 0, 0, -0.05));
  lid.add(P(G.tor(0.03, 0.002, 3, 16), '#e0a92a', 0, 0.005, -0.05, { r: [RIGHT, 0, 0], noCast: true }));
  add(lid);
  add(cyl(0.007, 0.007, 0.012, 8, GOLD, 0.054, 0.0, 0), P(G.tor(0.01, 0.0025, 3, 10), GOLD, 0.068, 0.006, 0, { r: [RIGHT, 0, 0] }));
  // the chain in loops over the cloth, and its fob
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const u = i / 14;
    pts.push([0.078 + u * 0.13, 0.003, Math.sin(u * 9) * 0.02 + u * 0.05]);
  }
  add(P(bar(pts, 0.0025, { sides: 4 }), GOLD, 0, 0, 0, FLAT));
  add(P(G.ico(0.012, 0), '#c22f56', 0.214, 0.01, 0.05));
  g.userData.tick = (env) => {
    sec.rotation.y = -Math.floor(env.t) * (TAU / 60);
  };
  g.userData.tick({ t: 0 });
  return g;
}

// ---------------------------------------------------------------- F: the South Bank, filled in

const COATS = ['#e4483c', '#3a6fd4', '#ffcb47', '#2fb8a8', '#7b4fd0', '#ff7a3c', '#4fc36a', '#ff6fa8', '#2b2733', '#fffaf0'];

/** A peg person at x, z turned ry, `k` choosing coat, skin and hat, scaled s. */
function folk(k, x, z, ry = 0, s = 0.75, y = 0) {
  const p = group(x, y, z, ...personParts(COATS[k % COATS.length], { head: SKIN[k % 3], hat: k % 4 === 1 ? '#2b2733' : k % 5 === 2 ? '#e4483c' : null }));
  p.rotation.y = ry;
  p.scale.setScalar(s);
  return p;
}

/**
 * The queue for the Eye: a glass ticket booth with a white canopy and the seller at her window,
 * chrome posts and red ropes in a double lane, and the queue in it, every one different: a
 * father with a child on his shoulders, someone reading a map, a couple taking a selfie, a boy
 * with a balloon, a woman with a pushchair. They shuffle forward a step now and then. Along +x,
 * about 0.4 long; the booth at -x.
 */
export function wxEyeQueue({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  // the booth
  add(blk(0.1, 0.012, 0.08, '#d8d0c4', -0.17, 0, 0));
  add(blk(0.09, 0.1, 0.07, '#9fe3f2', -0.17, 0.012, 0, { noCast: true }));
  for (const [x, z] of [[-0.215, -0.035], [-0.125, -0.035], [-0.215, 0.035], [-0.125, 0.035]]) add(blk(0.006, 0.1, 0.006, '#fffaf0', x, 0.012, z, FLAT));
  add(blk(0.09, 0.026, 0.07, '#fffaf0', -0.17, 0.012, 0));
  add(P(ridgeRoof(0.12, 0.1, 0.03, 0.04), '#fffaf0', -0.17, 0.112, 0));
  add(box(0.122, 0.008, 0.004, '#3a6fd4', -0.17, 0.118, 0.05, FLAT));
  add(folk(1, -0.17, -0.012, 0, 0.55, 0.012), box(0.03, 0.002, 0.02, '#fffaf0', -0.17, 0.04, 0.038, FLAT));
  // the posts and ropes: two lanes, the far one turning at the end
  const ROPE = '#c2243a';
  const posts = [[-0.1, -0.05], [0.02, -0.05], [0.14, -0.05], [0.24, -0.05], [-0.1, 0.0], [0.02, 0.0], [0.14, 0.0], [-0.1, 0.05], [0.02, 0.05], [0.14, 0.05], [0.24, 0.05]];
  for (const [x, z] of posts) add(cyl(0.005, 0.005, 0.05, 6, '#c9cfd9', x, 0, z, FLAT), cyl(0.012, 0.014, 0.004, 8, '#c9cfd9', x, 0, z, FLAT), P(G.sph(0.007, 6, 4), '#c9cfd9', x, 0.052, z, FLAT));
  const rope = (a, b) => add(P(bar([[a[0], 0.046, a[1]], [(a[0] + b[0]) / 2, 0.036, (a[1] + b[1]) / 2], [b[0], 0.046, b[1]]], 0.0025, { sides: 4 }), ROPE, 0, 0, 0, FLAT));
  rope([-0.1, -0.05], [0.02, -0.05]); rope([0.02, -0.05], [0.14, -0.05]); rope([0.14, -0.05], [0.24, -0.05]);
  rope([-0.1, 0.0], [0.02, 0.0]); rope([0.02, 0.0], [0.14, 0.0]);
  rope([-0.1, 0.05], [0.02, 0.05]); rope([0.02, 0.05], [0.14, 0.05]); rope([0.14, 0.05], [0.24, 0.05]);
  // the queue, coming in at +x on the near lane, round the end, and up the far lane to the booth
  const line = [];
  const slots = [[-0.07, -0.025, -RIGHT], [-0.02, -0.025, -RIGHT], [0.04, -0.025, -RIGHT], [0.1, -0.025, -RIGHT], [0.19, -0.025, -RIGHT], [0.21, 0.025, RIGHT], [0.12, 0.025, RIGHT], [0.05, 0.025, RIGHT]];
  slots.forEach(([x, z, ry], i) => {
    const p = live(folk(i + seed * 3, x, z, ry, 0.6));
    line.push(p);
    add(p);
  });
  // their bits: the child on shoulders, the map, the selfie stick, the balloon, the pushchair
  const ride = group(0, 0.096, 0, ...personParts('#ffcb47', { head: SKIN[2] }));
  ride.scale.setScalar(0.6);
  line[1].add(ride);
  line[2].add(box(0.06, 0.04, 0.002, '#9fd7c2', 0.0, 0.08, 0.04, { r: [-0.5, 0, 0], noCast: true }));
  line[3].add(beam([0.02, 0.07, 0], [0.04, 0.2, 0.05], 0.004, '#2b2733', FLAT), box(0.02, 0.03, 0.004, '#2b2733', 0.04, 0.2, 0.05, FLAT));
  line[5].add(beam([0.03, 0.07, 0], [0.03, 0.26, 0], 0.0015, '#fffaf0', FLAT), P(G.sph(0.03, 8, 6), '#ff6fa8', 0.03, 0.28, 0, { s: [1, 1.15, 1] }));
  line[6].add(blk(0.04, 0.03, 0.05, '#3f6f5a', 0.0, 0.02, 0.06), P(G.cyl(0.026, 0.026, 0.05, 8, Math.PI), '#3f6f5a', 0, 0.06, 0.06, { r: [0, 0, RIGHT] }));
  for (const dz of [0.04, 0.08]) line[6].add(P(G.cyl(0.01, 0.01, 0.004, 8), '#2b2733', -0.022, 0.01, dz, { r: [0, 0, RIGHT], noCast: true }));
  g.userData.tick = (env) => {
    // a shuffle forward every few seconds, then back to their places as the next lot comes in
    const u = (env.t % 6) / 6;
    const step = hump(u, 0.1, 0.35) * 0.02;
    line.forEach((p, i) => {
      const [x, z, ry] = slots[i];
      p.position.x = x + (z < 0 ? -step : step);
      p.position.y = Math.abs(Math.sin(env.t * 7 + i)) * 0.004 * (step > 0.002 ? 1 : 0);
    });
  };
  g.userData.tick({ t: 0 });
  return g;
}

/**
 * The bubble man: a figure in a striped top swinging two sticks with a loop of string between,
 * a bucket of soap at his feet; great wobbling bubbles leave the loop, drift up and away in the
 * breeze, catching the colours, and pop; two children run under them with their arms up.
 */
export function wxBubbles() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(folk(3, 0, 0, 0.3, 0.78));
  add(cyl(0.02, 0.016, 0.03, 8, '#3a6fd4', 0.05, 0, 0.03), cyl(0.017, 0.017, 0.002, 8, '#cfeef6', 0.05, 0.03, 0.03, FLAT));
  const arms = live(group(0, 0.08, 0.02));
  arms.add(beam([-0.02, 0, 0], [-0.05, 0.09, 0.03], 0.004, '#c99a62', FLAT), beam([0.02, 0, 0], [0.05, 0.09, 0.03], 0.004, '#c99a62', FLAT));
  arms.add(P(bar([[-0.05, 0.09, 0.03], [-0.04, 0.05, 0.07], [0.0, 0.035, 0.09], [0.04, 0.05, 0.07], [0.05, 0.09, 0.03]], 0.0012, { sides: 3 }), '#fffaf0', 0, 0, 0, FLAT));
  add(arms);
  const FILM = ['#bfe9ff', '#ffd6f2', '#e0ffd6', '#fff1b8'];
  const B = 0.06;
  const bubbles = FILM.map((c, i) => {
    // Built at the bubble's own size (B), so that wherever its tick does not run (the flat city map)
    // it stays a bubble and not a cloud the size of a tile.
    const b = ghost(live(P(G.sph(B, 12, 9), mat(c, { transparent: true, opacity: 0.38, depthWrite: false }), 0, 0.2, 0.09, { noCast: true })));
    const shine = P(G.sph(0.16 * B, 6, 4), mat('#ffffff', { transparent: true, opacity: 0.8, depthWrite: false }), -0.45 * B, 0.5 * B, 0.55 * B, { noCast: true });
    b.add(shine);
    add(b);
    return b;
  });
  const kids = [live(folk(7, 0.14, 0.1, -0.6, 0.55)), live(folk(4, 0.22, 0.02, -1.2, 0.5))];
  kids.forEach((k) => {
    k.add(box(0.012, 0.05, 0.012, SKIN[1], 0.02, 0.13, 0, FLAT));
    add(k);
  });
  g.userData.tick = (env) => {
    const t = env.t;
    arms.rotation.y = Math.sin(t * 0.8) * 0.5;
    arms.rotation.x = Math.sin(t * 1.6) * 0.15;
    bubbles.forEach((b, i) => {
      const u = ((t * 0.16 + i / bubbles.length) % 1);
      const r = 0.03 + Math.min(u * 4, 1) * (0.05 + (i % 2) * 0.025);
      b.position.set(0.02 + u * 0.32, 0.17 + u * 0.22 + Math.sin(u * 9 + i) * 0.02, 0.09 + Math.sin(u * 5 + i) * 0.06);
      const k = r / B;
      b.scale.set(k * (1 + Math.sin(t * 5 + i) * 0.06), k * (1 - Math.sin(t * 5 + i) * 0.06), k);
      b.visible = u < 0.92;
    });
    kids[0].position.set(0.14 + Math.sin(t * 0.9) * 0.05, Math.abs(Math.sin(t * 6)) * 0.008, 0.1 + Math.cos(t * 0.9) * 0.03);
    kids[1].position.set(0.22 + Math.sin(t * 0.7 + 2) * 0.04, Math.abs(Math.sin(t * 5 + 1)) * 0.008, 0.02);
  };
  g.userData.tick({ t: 0 });
  return g;
}

/**
 * The food market behind the Southbank Centre: four stalls, each its own, under strings of
 * bulbs: churros (red and white awning, a cone of churros and a pot of chocolate), steamed buns
 * (a green awning, a stack of bamboo steamers puffing), crepes (a blue awning, a round hotplate
 * with a crepe on it being spread), and juices (a yellow awning, fruit piled and a row of bright
 * cups). A long table in front with people eating. Along +x, about 0.62 wide; fronts to +z.
 */
export function wxFoodMarket() {
  const g = group();
  const add = (...m) => g.add(...m);
  const stall = (x, awning, stripe) => {
    add(blk(0.13, 0.05, 0.07, '#8a5530', x, 0, -0.02), blk(0.134, 0.006, 0.074, '#d8c3a0', x, 0.05, -0.02));
    for (const [dx, dz] of [[-0.06, -0.05], [0.06, -0.05], [-0.06, 0.03], [0.06, 0.03]]) add(blk(0.005, 0.13, 0.005, '#3f4a5a', x + dx, 0, -0.02 + dz, FLAT));
    for (let k = 0; k < 6; k++) add(box(0.024, 0.006, 0.1, k % 2 ? stripe : awning, x - 0.06 + k * 0.024, 0.14, -0.005, { r: [-0.22, 0, 0] }));
    for (let k = 0; k < 6; k++) add(P(G.cone(0.012, 0.014, 3), k % 2 ? stripe : awning, x - 0.06 + k * 0.024, 0.122, 0.045, { r: [Math.PI, 0, 0], noCast: true }));
  };
  // churros
  stall(-0.24, '#e4483c', '#fffaf0');
  add(folk(9, -0.27, -0.075, 0, 0.62));
  for (let k = 0; k < 5; k++) add(P(G.cyl(0.004, 0.004, 0.05, 6), '#d9953e', -0.21 + (k - 2) * 0.004, 0.09, 0.0, { r: [0, 0, (k - 2) * 0.15], noCast: true }));
  add(P(G.cone(0.014, 0.04, 8), '#fffaf0', -0.21, 0.07, 0.0, { r: [Math.PI, 0, 0] }), cyl(0.014, 0.012, 0.016, 8, '#5b3220', -0.18, 0.056, 0.0));
  // steamed buns
  stall(-0.08, '#3f9f5a', '#d9f2c6');
  for (let k = 0; k < 3; k++) add(cyl(0.026, 0.026, 0.016, 10, '#d9b46a', -0.06, 0.056 + k * 0.017, -0.01), P(G.tor(0.026, 0.002, 3, 12), '#b8903f', -0.06, 0.057 + k * 0.017, -0.01, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(G.dome(0.026, 10, 3), '#d9b46a', -0.06, 0.107, -0.01, { s: [1, 0.4, 1] }));
  for (const dx of [-0.11, -0.095]) add(P(G.sph(0.01, 7, 4), '#fff6e2', dx, 0.064, 0.0, { s: [1, 0.8, 1] }));
  add(folk(6, -0.11, -0.075, 0, 0.62));
  const puff = ghost(live(P(G.sph(0.02, 6, 4), mat('#ffffff', { transparent: true, opacity: 0.6, depthWrite: false }), -0.06, 0.13, -0.01, { noCast: true })));
  add(puff);
  // crepes
  stall(0.08, '#3a6fd4', '#fffaf0');
  add(cyl(0.03, 0.03, 0.006, 16, '#2b2733', 0.08, 0.056, 0.0), cyl(0.027, 0.027, 0.002, 16, '#f4d48a', 0.08, 0.062, 0.0, FLAT));
  add(folk(11, 0.1, -0.075, 0, 0.62));
  add(P(G.cyl(0.004, 0.004, 0.04, 6), '#c99a62', 0.08, 0.068, 0.0, { r: [0, 0.4, RIGHT], noCast: true }));
  for (const [dx, c] of [[0.115, '#5b3220'], [0.13, '#ffcb47']]) add(cyl(0.008, 0.008, 0.02, 6, c, dx, 0.056, 0.02));
  // juices
  stall(0.24, '#ffcb47', '#ff7a3c');
  for (const [dx, dz, c] of [[0.2, 0.0, '#ff7a3c'], [0.215, 0.012, '#ffcb47'], [0.207, -0.012, '#4fc36a'], [0.222, -0.004, '#e4483c'], [0.212, 0.0, '#ff7a3c']]) add(P(G.sph(0.009, 6, 4), c, dx, 0.064 + (dx === 0.212 ? 0.014 : 0), dz));
  ['#ff6fa8', '#ffcb47', '#7fcf5c', '#ff7a3c'].forEach((c, k) => add(cyl(0.008, 0.007, 0.022, 6, c, 0.25 + k * 0.018, 0.056, 0.02), cyl(0.0015, 0.0015, 0.02, 4, '#fffaf0', 0.252 + k * 0.018, 0.078, 0.02, FLAT)));
  add(folk(5, 0.26, -0.075, 0, 0.62));
  // the strings of bulbs between the stalls
  for (const z of [-0.06, 0.05]) {
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      pts.push([-0.31 + u * 0.62, 0.16 - Math.abs(Math.sin(u * Math.PI * 4)) * 0.02, z]);
    }
    add(P(bar(pts, 0.0012, { sides: 3 }), '#2b2733', 0, 0, 0, FLAT));
    for (let i = 1; i < 16; i += 2) add(P(G.sph(0.005, 5, 4), glow('#fff1b8', '#ffd24d', 0.9), pts[i][0], pts[i][1] - 0.006, z, FLAT));
  }
  // the long table and the people at it
  add(blk(0.36, 0.005, 0.05, '#b9773f', 0.0, 0.045, 0.12));
  for (const dx of [-0.16, 0.16]) add(blk(0.006, 0.045, 0.04, '#8a5530', dx, 0, 0.12, FLAT));
  for (const dz of [0.085, 0.155]) add(blk(0.34, 0.004, 0.018, '#b9773f', 0.0, 0.026, dz), blk(0.006, 0.026, 0.014, '#8a5530', 0, 0, dz, FLAT));
  [[-0.12, 0.085, 0, 1], [0.04, 0.085, 0, 6], [-0.03, 0.155, Math.PI, 2], [0.12, 0.155, Math.PI, 8]].forEach(([x, z, ry, k]) => add(folk(k, x, z, ry, 0.62, 0.0)));
  for (const [x, c] of [[-0.12, '#d9953e'], [0.04, '#ffcb47'], [-0.03, '#f4d48a'], [0.12, '#ff7a3c']]) add(cyl(0.012, 0.012, 0.006, 8, '#fffaf0', x, 0.05, 0.12 + (x < 0 && x > -0.1 ? 0.01 : -0.01), FLAT), cyl(0.008, 0.008, 0.008, 6, c, x, 0.056, 0.12 + (x < 0 && x > -0.1 ? 0.01 : -0.01), FLAT));
  g.userData.tick = (env) => {
    const u = (env.t * 0.5) % 1;
    puff.position.set(-0.06 + Math.sin(u * 5) * 0.01, 0.12 + u * 0.1, -0.01);
    puff.scale.setScalar(0.6 + u * 1.4);
    puff.visible = u < 0.85;
  };
  g.userData.tick({ t: 0 });
  return g;
}

/**
 * The skate spot in front of the undercroft: a long concrete ledge with a steel edge, a flat
 * rail, a low manual pad and a painted quarter of the paving, every block tagged in colour; one
 * skater ollies the ledge again and again, another carves round the pad, and two sit on the
 * ledge end with their boards. About 0.7 by 0.24.
 */
export function wxSkatePark({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const C = '#cfc8bf';
  const paint = ['#ff4f8b', '#ffcb47', '#2fb8a8', '#7b4fd0', '#ff7a3c', '#4fc36a', '#3a6fd4'];
  const Q = rng(seed + 21);
  // painted shapes on the ground: a big swoosh, rings, a star of colour
  // (lifted clear of the paving patch the face lays under it)
  const GY = 0.012;
  for (let i = 0; i < 7; i++) add(P(G.cyl(mm(0.03 + Q() * 0.03), mm(0.03 + Q() * 0.03), 0.003, 9), paint[i], -0.3 + i * 0.1, GY, 0.02 + (Q() - 0.5) * 0.1, FLAT));
  add(P(bar([[-0.33, GY + 0.002, 0.11], [-0.15, GY + 0.002, 0.07], [0.0, GY + 0.002, 0.11], [0.15, GY + 0.002, 0.06], [0.33, GY + 0.002, 0.1]], 0.014, { sides: 3 }), '#ff4f8b', 0, 0, 0, FLAT));
  add(P(bar([[-0.33, GY + 0.003, 0.13], [-0.1, GY + 0.003, 0.1], [0.1, GY + 0.003, 0.13], [0.33, GY + 0.003, 0.12]], 0.008, { sides: 3 }), '#ffcb47', 0, 0, 0, FLAT));
  // three tagged cubes at the back to sit on, each painted its own way, and a bench and a bin
  for (const [x, w, h, c1, c2] of [[0.0, 0.06, 0.05, '#7b4fd0', '#ffcb47'], [0.07, 0.05, 0.035, '#2fb8a8', '#ff4f8b'], [-0.07, 0.045, 0.04, '#ff7a3c', '#3a6fd4']]) {
    add(blk(w, h, w, C, x, GY, -0.135));
    add(box(w * 0.8, h * 0.5, 0.002, c1, x, GY + h * 0.45, -0.135 + w / 2 + 0.001, { r: [0, 0, 0.3], noCast: true }), box(w * 0.5, h * 0.35, 0.002, c2, x + w * 0.15, GY + h * 0.7, -0.135 + w / 2 + 0.002, { r: [0, 0, -0.4], noCast: true }));
    add(box(w + 0.002, 0.004, w * 0.6, c2, x, GY + h + 0.001, -0.135, FLAT));
  }
  add(blk(0.09, 0.004, 0.022, '#b9773f', 0.3, GY + 0.024, -0.1), blk(0.006, 0.024, 0.018, '#3f4a5a', 0.26, GY, -0.1, FLAT), blk(0.006, 0.024, 0.018, '#3f4a5a', 0.34, GY, -0.1, FLAT));
  add(cyl(0.014, 0.012, 0.04, 8, '#3f6f5a', 0.37, GY, -0.04));
  // the ledge, tagged
  add(blk(0.32, 0.03, 0.05, C, -0.16, GY, -0.07), box(0.32, 0.004, 0.004, '#8d93a8', -0.16, GY + 0.031, -0.045, FLAT));
  for (let i = 0; i < 6; i++) add(box(mm(0.03 + Q() * 0.03), 0.014, 0.002, paint[(i + 2) % paint.length], -0.3 + i * 0.055, GY + 0.015, -0.044, { r: [0, 0, (Q() - 0.5) * 0.5], noCast: true }));
  // the flat rail and the manual pad
  add(box(0.2, 0.004, 0.004, '#8d93a8', 0.2, GY + 0.034, -0.03, FLAT));
  for (const x of [0.12, 0.28]) add(blk(0.004, 0.032, 0.004, '#8d93a8', x, GY, -0.03, FLAT));
  add(blk(0.12, 0.014, 0.07, '#bdb4a9', 0.2, GY, 0.06));
  for (let i = 0; i < 3; i++) add(box(0.03, 0.008, 0.002, paint[(i + 4) % paint.length], 0.16 + i * 0.04, GY + 0.007, 0.096, FLAT));
  // a skater with a board: the body over a deck with wheels
  const skater = (coat, cap) => {
    const s = live(group());
    const f = fuse(`wxSk|${coat}|${cap}`, () => [
      ...personParts(coat, { head: SKIN[(coat.length + cap.length) % 3], hat: cap }),
      box(0.07, 0.005, 0.02, '#2b2733', 0, -0.002, 0),
      ...[-0.024, 0.024].map((x) => P(G.cyl(0.005, 0.005, 0.022, 6), '#ffcb47', x, -0.008, 0, { r: [RIGHT, 0, 0], noCast: true })),
    ]);
    f.position.y = 0.01;
    f.scale.setScalar(0.72);
    s.add(f);
    add(s);
    return s;
  };
  const ollie = skater('#2fb8a8', '#e4483c');
  const carver = skater('#ff7a3c', '#2b2733');
  // the two sitting on the ledge end with their boards
  for (const [x, k] of [[-0.29, 4], [-0.25, 7]]) {
    const p = folk(k, x, -0.07, 0, 0.62, GY + 0.012);
    add(p);
    add(box(0.05, 0.004, 0.016, paint[k % paint.length], x + 0.01, GY + 0.003, -0.02, { r: [0, 0.6, 0], noCast: true }));
  }
  g.userData.tick = (env) => {
    const t = env.t;
    // along the ledge and over it: a hop as he passes its middle
    const u = (t * 0.28) % 1;
    const x = lerp(-0.34, 0.02, u);
    const hop = hump(u, 0.35, 0.6);
    ollie.position.set(x, GY + hop * 0.06, -0.01 - hop * 0.05);
    ollie.rotation.set(0, 0, hop * 0.3);
    // round and round the pad
    const a = t * 0.9;
    carver.position.set(0.2 + Math.cos(a) * 0.13, GY, 0.06 + Math.sin(a) * 0.07);
    carver.rotation.set(Math.sin(a) * 0.15, -a - RIGHT, 0);
  };
  g.userData.tick({ t: 0 });
  return g;
}
