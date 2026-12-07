// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// The arts: the painter's corner, the bookshop, the couture workroom, the cinema, the flea market.
// These stand far too big on their faces, as still lifes, so each has to bear a close look: the
// outline first, then the one or two things that make it that thing and no other.
import * as THREE from 'three';
import { G, P, group, geo, glow, slab, frustum, pierced, turned, bar } from '../../kit.js';
import { smooth, sinceOf, cycle, live, fuse } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
const mm = (v) => Math.round(v * 1000) / 1000;
const K = {
  china: '#fffdf6', cream: '#f8ead0', linen: '#f1e3c8', linenShade: '#dccaa6', paper: '#fff6e2',
  red: '#e4483c', rouge: '#dc2f5a', pink: '#ff9fc4', blue: '#3a6fd4', navy: '#27376b', sky: '#bfe6ff',
  gold: '#ffcb47', brass: '#e9b23a', brassDark: '#c98a26', leaf: '#33c653', leafLight: '#86e04f', teal: '#2fb8a8',
  orange: '#ff9a3c', violet: '#8f5bd6',
  wood: '#c9925e', woodLight: '#e0b07a', woodDark: '#9b653b', woodDeep: '#7a4a2a',
  night: '#2f2b3d', plum: '#4b4270', steel: '#d5dae3', steelDark: '#9aa0ad', glass: '#e6f1f6',
};
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 8, h = 6) => P(G.sph(r, w, h), c, x, y, z, o);
const gilt = () => glow(K.gold, '#ffab00', 0.35);

/** A colour a little lighter or darker, for the second tone of a thing. */
function tone(hex, lightness, saturation = 0) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, saturation, lightness);
  return `#${c.getHexString()}`;
}

// ---------------------------------------------------------------- shapes of our own

const v3 = (p) => new THREE.Vector3(p[0], p[1], p[2]);

/** Points [x, y] round an ellipse, or along a part of it (then both ends are given). */
function ellipse(cx, cy, rx, ry, n = 16, a0 = 0, a1 = TAU) {
  const whole = a1 - a0 > TAU - 1e-6;
  const out = [];
  for (let i = 0; i < (whole ? n : n + 1); i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

/** A closed curve through [x, y] points, as `n` points. */
function loop(points, n = 48) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5);
  return curve.getSpacedPoints(n).slice(0, n).map((p) => [p.x, p.y]);
}

/** An open curve through [x, y, z] points, as `n` + 1 points. */
function curve3(points, n = 12) {
  const curve = new THREE.CatmullRomCurve3(points.map(v3), false, 'catmullrom', 0.5);
  return curve.getPoints(n).map((p) => [p.x, p.y, p.z]);
}

const outline = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** A shape of [x, y] points with holes cut through it. */
function holed(points, holes = []) {
  const s = outline(points);
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return s;
}

/** A shape standing in XY, `depth` thick toward +z from z = 0. */
function plate(key, shape, depth, bevel = 0) {
  return geo(`plate|${key}|${depth}|${bevel}`, () => {
    const g = new THREE.ExtrudeGeometry(shape(), {
      depth: bevel ? depth - bevel * 2 : depth, curveSegments: 6, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1,
    });
    if (bevel) g.translate(0, 0, bevel);
    return g;
  });
}

/** A shape lying flat: drawn as [x, z] seen from above, from y0 up by `height`. */
function lying(key, points, y0, height, { holes = [], bevel = 0 } = {}) {
  return geo(`lying|${key}|${y0}|${height}|${bevel}`, () => slab(holed(points.map(([x, z]) => [x, -z]), holes.map((h) => h.map(([x, z]) => [x, -z]))), y0, height, bevel));
}

const lofts = new Map();

/**
 * A closed solid through rings of [x, y, z] points (every ring the same count, going the same way
 * round), capped at both ends. It comes back as one shape per entry of `parts`, each a run of
 * ring-to-ring bands [from, to), so that a solid can change colour along its length.
 */
function loft(key, rings, parts = null) {
  const build = () => {
    let made = lofts.get(key);
    if (made) return made;
    const list = typeof rings === 'function' ? rings() : rings;
    const n = list[0].length;
    const bands = [];
    for (let j = 0; j < list.length - 1; j++) {
      const a = list[j];
      const b = list[j + 1];
      const band = [];
      for (let i = 0; i < n; i++) {
        const k = (i + 1) % n;
        band.push(a[i], a[k], b[k], a[i], b[k], b[i]);
      }
      bands.push(band);
    }
    const middle = (ring) => ring.reduce((m, p) => [m[0] + p[0] / n, m[1] + p[1] / n, m[2] + p[2] / n], [0, 0, 0]);
    const first = list[0];
    const last = list[list.length - 1];
    const c0 = middle(first);
    const c1 = middle(last);
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      bands[0].push(c0, first[k], first[i]);
      bands[bands.length - 1].push(c1, last[i], last[k]);
    }
    // Which way round the rings went decides which side is out: measure, and turn it if need be.
    let volume = 0;
    for (const band of bands) {
      for (let i = 0; i < band.length; i += 3) {
        const [a, b, c] = [band[i], band[i + 1], band[i + 2]];
        volume += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
      }
    }
    made = { bands, flip: volume < 0 };
    lofts.set(key, made);
    return made;
  };
  const part = (from, to) => geo(`loft|${key}|${from}|${to}`, () => {
    const { bands, flip } = build();
    const position = [];
    for (const band of bands.slice(from, to == null ? bands.length : to)) {
      for (let i = 0; i < band.length; i += 3) {
        const [a, b, c] = flip ? [band[i], band[i + 2], band[i + 1]] : [band[i], band[i + 1], band[i + 2]];
        position.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.computeVertexNormals();
    return g;
  });
  return parts ? parts.map(([from, to]) => part(from, to)) : part(0, null);
}

/**
 * A band of cloth, paper or tape along a path of [x, y, z] points: `width` across (a number, or a
 * function of how far along, 0 to 1) in the direction `side`, `thick` through.
 */
function strip(key, path, width, thick, side = [0, 0, 1]) {
  return loft(`strip|${key}`, () => {
    const list = typeof path === 'function' ? path() : path;
    const across = v3(side).normalize();
    return list.map((p, i) => {
      const along = v3(list[Math.min(list.length - 1, i + 1)]).sub(v3(list[Math.max(0, i - 1)])).normalize();
      const out = new THREE.Vector3().crossVectors(along, across).normalize();
      const w = (typeof width === 'function' ? width(i / (list.length - 1)) : width) / 2;
      const at = (a, b) => {
        const q = v3(p).addScaledVector(across, a * w).addScaledVector(out, (b * thick) / 2);
        return [q.x, q.y, q.z];
      };
      return [at(1, 1), at(-1, 1), at(-1, -1), at(1, -1)];
    });
  });
}

/** Rings of a solid of revolution that is not round: `radius(y index, angle)` at each height. */
function rings(heights, n, at) {
  return heights.map((y, j) => Array.from({ length: n }, (_, i) => at(j, (i / n) * TAU, y)));
}

const basis = new THREE.Matrix4();

/** Turns `o` so that its own +Y runs along `dir`, its +X kept level. */
function aim(o, dir) {
  const y = v3(dir).normalize();
  const x = new THREE.Vector3().crossVectors(y, new THREE.Vector3(0, 1, 0));
  if (x.lengthSq() < 1e-8) x.set(1, 0, 0);
  x.normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  o.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
  return o;
}

/**
 * A small picture in flat colours: `layers` of [colour, points or a function giving a Shape],
 * each lying on the one before, standing in XY from z = 0. Returns the meshes.
 */
function picture(key, layers, step = 0.0016) {
  return layers.map(([colour, shape], i) => P(
    plate(`pic|${key}|${i}`, () => (typeof shape === 'function' ? shape() : outline(shape)), mm(step * (i + 1))),
    colour, 0, 0, 0, FLAT,
  ));
}

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// ---------------------------------------------------------------- the studio

/** A dab of paint as it comes out of the tube: a soft heap drawn up into a peak. */
const DAB = [[0, 0], [1, 0], [1.07, 0.2], [0.9, 0.46], [0.56, 0.72], [0.24, 0.92], [0.1, 1.18], [0, 1.4]];

/** The parts of a brush lying along +Y from its foot: `kind` 0 a flat one, 1 a round pointed one. */
function brushParts(length, handle, paint, kind = 0) {
  const L = length;
  const parts = [
    P(turned([[0, 0], [0.006, 0.004], [0.014, mm(L * 0.26)], [0.011, mm(L * 0.62)], [0, mm(L * 0.62)]], 6), handle),
    cyl(0.0125, 0.0125, mm(L * 0.15), 6, K.steel, 0, L * 0.695, 0),
    cyl(0.0135, 0.0135, 0.006, 6, K.steelDark, 0, L * 0.63, 0, FLAT),
  ];
  if (kind === 0) {
    parts.push(P(frustum(0.026, 0.02, 0.036, 0.008, mm(L * 0.15)), '#7a5236', 0, L * 0.77, 0));
    parts.push(P(frustum(0.036, 0.008, 0.034, 0.004, mm(L * 0.08)), paint, 0, L * 0.92, 0));
  } else {
    parts.push(P(turned([[0, 0], [0.012, 0], [0.017, mm(L * 0.07)], [0.012, mm(L * 0.15)], [0.012, mm(L * 0.15)]], 6), '#7a5236', 0, L * 0.77, 0));
    parts.push(P(G.cone(0.012, mm(L * 0.09), 6), paint, 0, L * 0.965, 0));
  }
  return parts;
}

/** A painter's palette propped on its paint box: the dabs round its rim, brushes through the thumb hole, a tube left open. */
export function palette() {
  const g = group();
  const TILT = 0.2;
  const T = 0.034;
  const ZF = 0.35;
  const sn = Math.sin(TILT);
  const cs = Math.cos(TILT);
  // a point of the board (x, z as seen from above before it was tipped, h above its underside) in the prop's own space
  const at = (x, z, h = T) => [x, h * cs - (z - ZF) * sn, ZF + (z - ZF) * cs + h * sn];
  const board = group(0, 0, ZF);
  board.rotation.x = TILT;
  g.add(board);
  const on = (mesh, x, z, lift = 0) => {
    mesh.position.set(x, T + lift, z - ZF);
    board.add(mesh);
    return mesh;
  };

  // The board: a kidney with a bite out of its edge beside the thumb hole.
  const RIM = [[0.455, -0.1], [0.39, -0.26], [0.2, -0.345], [-0.1, -0.35], [-0.34, -0.26], [-0.455, -0.06], [-0.42, 0.16], [-0.24, 0.31],
    [0, 0.35], [0.2, 0.31], [0.285, 0.21], [0.275, 0.125], [0.36, 0.07], [0.44, 0.02]];
  const HOLE = [0.2, 0.0];
  board.add(P(geo('palette|board', () => slab(holed(
    loop(RIM.map(([x, z]) => [x, ZF - z]), 60),
    [ellipse(HOLE[0], ZF - HOLE[1], 0.074, 0.056, 14)],
  ), 0, T, 0.006)), K.wood));
  // A paler oval where the colours are mixed, and what was mixed there.
  on(P(lying('palette|worn', loop([[-0.2, -0.1], [-0.02, -0.14], [0.08, -0.03], [0.04, 0.12], [-0.14, 0.15], [-0.25, 0.04]], 20), 0, 0.003), K.woodLight, 0, 0, 0, FLAT), 0, 0);
  [['#ff8fa0', [-0.15, -0.02], 0.07, 0.045, 0.5], ['#9fdc7a', [-0.05, 0.07], 0.06, 0.04, -0.4], ['#b9a2f0', [-0.03, -0.07], 0.05, 0.034, 0.2], ['#ffd98a', [-0.16, 0.08], 0.04, 0.03, 1.1]]
    .forEach(([c, [x, z], rx, rz, turn], i) => {
      on(P(lying(`palette|smear${i}`, loop(ellipse(0, 0, rx, rz, 7).map(([px, pz], k) => [px * (1 + (k % 2) * 0.22), pz * (1 + ((k + 1) % 3) * 0.14)]), 14), 0.003, 0.004), c, 0, 0, 0, { r: [0, turn, 0], noCast: true }), x, z);
    });

  // The dabs, white the biggest, round the far rim from the warm colours to the cold.
  [[K.china, -0.01, -0.265, 0.066], [K.gold, -0.17, -0.24, 0.054], [K.orange, -0.295, -0.165, 0.05], [K.red, -0.365, -0.055, 0.056],
    [K.rouge, -0.36, 0.07, 0.048], [K.violet, -0.285, 0.185, 0.052], [K.blue, -0.16, 0.25, 0.056], [K.leaf, -0.02, 0.275, 0.05]]
    .forEach(([c, x, z, r], i) => {
      const s = [r * (1 + (i % 3) * 0.08), r * (0.62 + (i % 2) * 0.12), r * (1 - (i % 2) * 0.1)];
      on(P(turned(DAB, 8), c, 0, 0, 0, { s, r: [((i % 3) - 1) * 0.1, i * 1.3, ((i % 2) - 0.5) * 0.16] }), x, z, -0.002);
      // a second squeeze beside the first, and a streak dragged out of it toward the middle
      on(P(turned(DAB, 6), c, 0, 0, 0, { s: [r * 0.5, r * 0.42, r * 0.5], r: [0, i * 2.1, 0.2] }), x + Math.cos(i * 2.2) * r * 1.05, z + Math.sin(i * 2.2) * r * 1.05, -0.002);
    });

  // Three brushes stood through the thumb hole, their feet on the ground under it.
  const through = at(HOLE[0], HOLE[1], T / 2);
  [[[0.34, 0.86, -0.38], 0.5, '#f4d9a8', K.red, 0, [0.024, 0.012]], [[0.6, 0.74, -0.08], 0.44, K.red, K.blue, 1, [-0.006, -0.024]], [[0.04, 0.8, -0.6], 0.47, K.navy, K.gold, 0, [-0.03, 0.016]]]
    .forEach(([dir, length, handle, paint, kind, [ox, oz]]) => {
      const d = v3(dir).normalize();
      const k = (through[1] - 0.004) / d.y;
      const b = group(through[0] + ox - d.x * k, 0.004, through[2] + oz - d.z * k, ...brushParts(length, handle, paint, kind));
      aim(b, dir);
      g.add(b);
    });

  // The paint box it leans on: its lid, its clasp, the corners bound in brass.
  const BX = -0.215;
  const BZ = -0.222;
  g.add(box(0.35, 0.062, 0.25, K.woodDark, BX, 0.031, BZ));
  g.add(box(0.358, 0.006, 0.258, K.woodDeep, BX, 0.065, BZ, FLAT));
  g.add(box(0.35, 0.022, 0.25, K.woodDark, BX, 0.079, BZ));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) g.add(box(0.03, 0.094, 0.03, K.brass, BX + sx * 0.163, 0.047, BZ + sz * 0.113, FLAT));
  }
  g.add(box(0.04, 0.034, 0.008, K.brass, BX - 0.07, 0.062, BZ - 0.128, FLAT));
  g.add(P(bar([[-0.05, 0.05, 0], [-0.03, 0.05, -0.03], [0.03, 0.05, -0.03], [0.05, 0.05, 0]], 0.006, { sides: 4 }), K.woodDeep, BX, 0, BZ - 0.125, FLAT));

  // A tube of cobalt with its cap off, and what has come out of it.
  const tube = group(0.445, 0.007, 0.13);
  const [body, label, neck] = loft('palette|tube', () => [[0, 0.04, 0.003], [0.03, 0.039, 0.011], [0.075, 0.034, 0.024], [0.12, 0.03, 0.03], [0.15, 0.03, 0.03], [0.162, 0.014, 0.014], [0.182, 0.012, 0.012]]
    .map(([y, rx, rz]) => ellipse(0, 0, rx, rz, 10).map(([x, z]) => [x, y, z])), [[0, 2], [2, 4], [4, 6]]);
  tube.add(P(body, K.steel), P(label, K.blue), P(neck, K.steel));
  tube.add(box(0.084, 0.012, 0.012, K.steelDark, 0, 0.004, 0));
  aim(tube, [-0.5, 0.13, 0.86]);
  g.add(tube);
  g.add(P(bar([[0.352, 0.03, 0.29], [0.336, 0.02, 0.318], [0.3, 0.012, 0.34], [0.262, 0.012, 0.325], [0.268, 0.014, 0.295], [0.292, 0.024, 0.305]], 0.011, { sides: 5 }), K.blue));
  g.add(cyl(0.02, 0.017, 0.026, 8, K.navy, 0.44, 0.013, 0.31));
  return g;
}

/** A studio easel: the canvas clamped on its mast, a view of the mill on it, a jar of brushes and a rag on the ledge, the painter's beret on a corner. */
export function easel() {
  const g = group();
  const front = group();
  front.rotation.x = -0.2;
  g.add(front);
  const SPLAY = 0.15;
  const LEG = 0.99;
  const legX = (y) => 0.275 - (SPLAY * y) / LEG;

  // The frame: two legs that lean together, a stretcher, the ledge, a yoke, and the mast up the middle.
  for (const s of [-1, 1]) {
    front.add(P(frustum(0.046, 0.036, 0.036, 0.036, LEG, -s * SPLAY, 0), K.wood, s * 0.275, 0, 0));
    front.add(box(0.074, 0.03, 0.062, K.woodDark, s * 0.275, 0.015, 0));
    front.add(cyl(0.011, 0.011, 0.012, 6, K.brass, s * legX(0.9), 0.9, 0.022, { r: [RIGHT, 0, 0], noCast: true }));
  }
  front.add(box(mm(legX(0.15) * 2), 0.04, 0.028, K.wood, 0, 0.15, 0));
  front.add(box(mm(legX(0.9) * 2 + 0.03), 0.05, 0.03, K.wood, 0, 0.9, 0));
  front.add(box(0.05, 0.88, 0.026, K.woodLight, 0, 0.59, -0.006));
  front.add(box(0.064, 0.02, 0.034, K.woodDark, 0, 1.04, -0.006));
  const LEDGE = 0.3;
  front.add(box(0.66, 0.03, 0.104, K.woodDark, 0, LEDGE, 0.057));
  front.add(box(0.66, 0.05, 0.014, K.wood, 0, LEDGE + 0.008, 0.115));
  for (const s of [-1, 1]) front.add(P(frustum(0.03, 0.02, 0.03, 0.09, 0.07, 0, 0.035), K.wood, s * 0.225, LEDGE - 0.085, 0.028));
  const TOP = LEDGE + 0.015;

  // The canvas: its tacked edge, the stretcher behind it, the clamp that holds its top.
  const CW = 0.56;
  const CH = 0.46;
  const CZ = 0.033;
  front.add(box(CW, CH, 0.03, K.china, 0, TOP + CH / 2, CZ));
  front.add(box(CW - 0.05, CH - 0.05, 0.004, K.linen, 0, TOP + CH / 2, CZ - 0.016, FLAT));
  for (const s of [-1, 1]) {
    front.add(box(0.034, CH, 0.012, K.woodLight, s * (CW / 2 - 0.017), TOP + CH / 2, CZ - 0.02, FLAT));
    front.add(box(CW, 0.034, 0.012, K.woodLight, 0, TOP + CH / 2 + s * (CH / 2 - 0.017), CZ - 0.02, FLAT));
    for (let i = 0; i < 5; i++) front.add(box(0.006, 0.012, 0.012, K.brassDark, s * (CW / 2 + 0.002), TOP + 0.05 + i * 0.09, CZ, FLAT));
  }
  front.add(box(0.12, 0.05, 0.07, K.woodDark, 0, TOP + CH + 0.018, 0.022));
  front.add(cyl(0.016, 0.016, 0.02, 6, K.brass, 0, TOP + CH + 0.02, 0.064, { r: [RIGHT, 0, 0] }));
  front.add(box(0.05, 0.012, 0.008, K.brass, 0, TOP + CH + 0.02, 0.072, { r: [0, 0, 0.5], noCast: true }));

  // The painting: the mill on its hill, a low sun, poppies in the grass.
  const W2 = CW / 2 - 0.022;
  const PH = CH - 0.044;
  const blade = (a) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return outline([[0.012, -0.011], [0.108, -0.016], [0.108, 0.016], [0.012, 0.011]].map(([x, y]) => [x * c - y * s, 0.302 + x * s + y * c]));
  };
  const art = group(0, TOP + 0.022, CZ + 0.015, ...picture('easel', [
    [K.sky, rect(-W2, 0, W2, PH)],
    ['#e4f5ff', rect(-W2, 0.1, W2, 0.25)],
    [K.gold, ellipse(-0.155, 0.325, 0.046, 0.046, 12)],
    [K.china, () => [outline(ellipse(0.14, 0.335, 0.052, 0.022, 10)), outline(ellipse(0.175, 0.352, 0.034, 0.02, 8)), outline(ellipse(0.105, 0.35, 0.03, 0.017, 8))]],
    [K.leafLight, [[W2, 0], [W2, 0.03], ...ellipse(0.01, 0.03, 0.24, 0.19, 14, 0, Math.PI), [-W2, 0.03], [-W2, 0]]],
    ['#ffe9b8', [[-0.1, 0], [-0.02, 0], [0.03, 0.08], [0.0, 0.15], [0.018, 0.2], [0.002, 0.2], [-0.03, 0.15], [-0.02, 0.09]]],
    [K.leaf, [[-W2, 0], [W2, 0], [W2, 0.075], [0.17, 0.1], [0.06, 0.06], [-0.07, 0.09], [-0.19, 0.05], [-W2, 0.08]]],
    ['#fff1d6', [[-0.04, 0.19], [0.04, 0.19], [0.027, 0.29], [-0.027, 0.29]]],
    [K.red, () => [outline([[-0.036, 0.288], [0.036, 0.288], [0, 0.336]]), ...[[-0.18, 0.03], [-0.13, 0.055], [0.1, 0.04], [0.19, 0.06], [0.03, 0.025], [-0.06, 0.05]].map(([x, y]) => outline(ellipse(x, y, 0.012, 0.012, 6)))]],
    [K.woodDeep, () => [...[0.62, 0.62 + RIGHT, 0.62 + Math.PI, 0.62 - RIGHT].map(blade), outline(rect(-0.01, 0.19, 0.01, 0.225))]],
  ]));
  front.add(art);

  // On the ledge: a jar of brushes standing in their water, and a rag hung over the edge.
  const jar = group(0.225, TOP, 0.079);
  jar.add(P(turned([[0, 0], [0.026, 0], [0.03, 0.012], [0.03, 0.07], [0.025, 0.08], [0.028, 0.094], [0.022, 0.094], [0.022, 0.014], [0, 0.014]], 8), '#a9dfe8'));
  jar.add(cyl(0.022, 0.022, 0.004, 8, '#6fa9d8', 0, 0.056, 0, FLAT));
  [[[0.2, 1, 0.1], '#f4d9a8', K.red, 0], [[-0.22, 1, -0.02], K.red, K.gold, 1], [[0.02, 1, -0.2], K.navy, K.leaf, 0]].forEach(([dir, handle, paint, kind], i) => {
    const b = group((i - 1) * 0.008, 0.016, (i % 2) * 0.008, ...brushParts(0.4, handle, paint, kind));
    b.scale.setScalar(0.56);
    jar.add(aim(b, dir));
  });
  front.add(jar);
  const RAG = [[-0.21, TOP + 0.004, 0.058], [-0.21, TOP + 0.006, 0.096], [-0.21, TOP + 0.026, 0.118], [-0.214, TOP + 0.016, 0.132], [-0.218, TOP - 0.04, 0.135], [-0.214, TOP - 0.11, 0.129], [-0.21, TOP - 0.16, 0.137]];
  front.add(P(strip('easel|rag', () => curve3(RAG, 10), (u) => 0.13 + Math.sin(u * 5) * 0.014, 0.007, [1, 0, 0]), K.linen));
  [[K.red, -0.238, -0.05, 0.018], [K.blue, -0.186, -0.095, 0.022], [K.gold, -0.23, -0.13, 0.015]].forEach(([c, x, dy, r]) => {
    front.add(cyl(r, r, 0.004, 6, c, x, TOP + dy, 0.1375, { r: [RIGHT, 0, 0], noCast: true }));
  });

  // The beret, hung on the corner of the canvas.
  const beret = group(CW / 2 - 0.022, TOP + CH + 0.002, CZ + 0.004);
  beret.rotation.set(0.16, 0, -0.5);
  beret.scale.setScalar(0.78);
  beret.add(P(turned([[0, 0], [0.06, 0], [0.075, 0.012], [0.125, 0.02], [0.132, 0.036], [0.1, 0.056], [0.04, 0.066], [0, 0.068]], 10), K.navy));
  beret.add(cyl(0.006, 0.008, 0.03, 5, K.navy, 0, 0.08, 0));
  front.add(beret);

  // The back leg, hinged under the yoke, and the chain that stops it sliding away.
  g.add(box(0.04, 0.965, 0.034, K.wood, 0, 0.4525, -0.382, { r: [0.3555, 0, 0] }));
  g.add(box(0.07, 0.03, 0.07, K.woodDark, 0, 0.015, -0.55));
  g.add(box(0.06, 0.05, 0.05, K.brass, 0, 0.9, -0.208, { r: [0.08, 0, 0], noCast: true }));
  g.add(P(bar([[0, 0.3, -0.436], [0, 0.2, -0.3], [0, 0.155, -0.17], [0, 0.146, -0.052]], 0.006, { sides: 4 }), K.steelDark, 0, 0, 0, FLAT));
  return g;
}

// ---------------------------------------------------------------- the bookshop

/** The outline of a book's back, seen from its end: flat where it meets the boards, bowed between. */
const spineShape = (thick, bow, grow = 0) => () => outline([
  [0, -grow], [-(bow + grow) * 0.55, thick * 0.07 - grow], [-(bow + grow), thick * 0.28], [-(bow + grow), thick * 0.72],
  [-(bow + grow) * 0.55, thick * 0.93 + grow], [0, thick + grow],
].map(([x, y]) => [mm(x), mm(y)]));

/**
 * A closed book lying on y = 0, its back along Z at -X and its fore-edge at +X. `ribs` raised
 * bands across the back; `pages` the tone of the page edges; `extra` one of 'corners', 'label', 'clasps'.
 */
function bookParts({ len, wide, thick, cover, ribs = 4, pages = K.cream, extra = '', band = K.gold }) {
  const parts = [];
  const TC = 0.02;
  const BOW = 0.022;
  parts.push(box(wide, TC, len, cover, 0, TC / 2, 0), box(wide, TC, len, cover, 0, thick - TC / 2, 0));
  parts.push(P(plate(`spine|${thick}`, spineShape(thick, BOW), len), cover, -wide / 2, 0, -len / 2));
  for (let i = 0; i < ribs; i++) {
    const z = -len / 2 + (len * (i + 1)) / (ribs + 1);
    parts.push(P(plate(`rib|${thick}`, spineShape(thick, BOW, 0.007), 0.03), tone(cover, -0.06), -wide / 2, 0, z - 0.015));
  }
  for (const s of [-1, 1]) parts.push(P(plate(`line|${thick}`, spineShape(thick, BOW, 0.003), 0.012), band, -wide / 2, 0, s * (len / 2 - 0.03) - 0.006, FLAT));
  // the pages, set in from the boards, and the lines that show there are many of them
  const pw = mm(wide - 0.03);
  const pl = mm(len - 0.05);
  const ph = mm(thick - TC * 2);
  parts.push(box(pw, ph, pl, pages, -0.011, thick / 2, 0, FLAT));
  const edge = tone(pages, -0.1);
  for (const k of [0.3, 0.52, 0.74]) {
    parts.push(box(0.003, 0.004, mm(pl - 0.004), edge, -0.011 + pw / 2, TC + ph * k, 0, FLAT));
    for (const s of [-1, 1]) parts.push(box(mm(pw - 0.004), 0.004, 0.003, edge, -0.011, TC + ph * k, s * (pl / 2), FLAT));
  }
  if (extra === 'corners') {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * (wide / 2 + 0.002);
        const z = sz * (len / 2 + 0.002);
        parts.push(P(lying(`corner|${sx}|${sz}`, [[0, 0], [-sx * 0.085, 0], [0, -sz * 0.085]], 0, 0.005), band, x, thick - 0.001, z, FLAT));
      }
    }
    parts.push(P(plate(`label|${thick}`, spineShape(thick, BOW, 0.004), mm(len * 0.14)), band, -wide / 2, 0, -len * 0.07, FLAT));
  }
  if (extra === 'label') {
    parts.push(P(plate(`label|${thick}`, spineShape(thick, BOW, 0.004), mm(len * 0.24)), K.paper, -wide / 2, 0, len * 0.08, FLAT));
    parts.push(P(plate(`label2|${thick}`, spineShape(thick, BOW, 0.006), 0.016), K.red, -wide / 2, 0, len * 0.08 + 0.02, FLAT));
    parts.push(P(plate(`label2|${thick}`, spineShape(thick, BOW, 0.006), 0.016), K.red, -wide / 2, 0, len * 0.32 - 0.036, FLAT));
  }
  if (extra === 'clasps') {
    for (const s of [-1, 1]) {
      const z = s * len * 0.26;
      parts.push(box(0.11, 0.008, 0.04, band, wide / 2 - 0.05, thick + 0.003, z, FLAT));
      parts.push(box(0.008, mm(thick * 0.62), 0.04, band, wide / 2 + 0.004, thick * 0.71, z, FLAT));
      parts.push(cyl(0.012, 0.012, 0.012, 6, K.brassDark, wide / 2 - 0.085, thick + 0.008, z, FLAT));
      parts.push(box(0.012, 0.03, 0.05, K.brassDark, wide / 2 + 0.006, thick * 0.42, z, FLAT));
    }
  }
  return parts;
}

/** The top of an open book's leaves from the gutter out to the fore-edge: [x, y] above the board. */
const LEAF = [[0.006, 0.048], [0.03, 0.055], [0.05, 0.06], [0.08, 0.066], [0.14, 0.068], [0.22, 0.062], [0.288, 0.052]];

/** How high the leaves stand at `x` from the gutter, and how they slope there. */
function leafAt(x) {
  const a = Math.abs(x);
  let i = 0;
  while (i < LEAF.length - 2 && LEAF[i + 1][0] < a) i++;
  const [x0, y0] = LEAF[i];
  const [x1, y1] = LEAF[i + 1];
  const slope = (y1 - y0) / (x1 - x0);
  return [y0 + (a - x0) * slope, Math.sign(x) * slope];
}

/**
 * A leaning stack of old books in four bindings, one lying open on top with its leaves lifting, a
 * ribbon marker trailing down the stack, and a pair of spectacles left folded beside it. The
 * gutter of the open book is at 0.66 over the origin (that is where the owl sits).
 */
export function books() {
  const g = group();
  let y = 0;
  [
    [{ len: 0.92, wide: 0.62, thick: 0.17, cover: K.red, ribs: 5, pages: '#f6dc92', extra: 'corners' }, RIGHT + 0.08, -0.02, 0],
    [{ len: 0.74, wide: 0.56, thick: 0.14, cover: K.blue, ribs: 0, extra: 'label' }, Math.PI - 0.24, 0.035, -0.012],
    [{ len: 0.72, wide: 0.5, thick: 0.18, cover: '#2fb878', ribs: 3, pages: K.paper }, RIGHT - 0.2, -0.018, 0.012],
    [{ len: 0.58, wide: 0.44, thick: 0.12, cover: K.violet, ribs: 2, extra: 'clasps', band: K.brass }, -RIGHT + 0.13, 0.012, 0],
  ].forEach(([spec, turn, x, z]) => {
    const b = group(x, y, z, ...bookParts(spec));
    b.rotation.y = turn;
    g.add(b);
    y += spec.thick;
  });

  // The open one: its boards flat, the leaves in two swells that fall to the gutter.
  const open = group(0, y, 0);
  open.rotation.y = -0.15;
  g.add(open);
  open.add(box(0.63, 0.014, 0.43, K.navy, 0, 0.007, 0));
  open.add(box(0.05, 0.02, 0.43, K.navy, 0, 0.004, 0));
  const D = 0.39;
  for (const s of [-1, 1]) {
    open.add(P(plate(`leaves|${s}`, () => outline([[0.006, 0.014], [0.302, 0.014], ...LEAF.slice().reverse()].map(([px, py]) => [s * px, py])), D), K.paper, 0, 0, -D / 2));
    for (const k of [0.3, 0.6]) open.add(box(0.004, 0.003, D - 0.006, '#d9c9a0', s * (0.2905 + (1 - k) * 0.011), 0.014 + 0.036 * k, 0, { r: [0, 0, s * 0.3], noCast: true }));
    // lines of writing that follow the swell of the page
    const line = (z, from, to) => strip(`writing|${s}|${z}|${from}|${to}`, () => curve3(LEAF.map(([px, py]) => [s * px, py + 0.0012, z]), 12).filter(([px]) => s * px >= from && s * px <= to), 0.014, 0.0024);
    [[-0.15, 0.04, 0.26], [-0.115, 0.04, 0.26], [-0.08, 0.04, 0.2], [-0.03, 0.07, 0.26], [0.005, 0.04, 0.26], [0.04, 0.04, 0.26], [0.075, 0.04, 0.15], [0.125, 0.07, 0.26], [0.16, 0.04, 0.23]]
      .forEach(([z, from, to], i) => {
        if (s < 0 && i < 4) return;
        open.add(P(line(z, from, to), '#b9a888', 0, 0, 0, FLAT));
      });
  }
  // a picture at the head of the left page, a red capital on the right
  const onLeaf = (w, d, c, x, z, level = 0) => {
    const [h, slope] = leafAt(x);
    open.add(box(w, 0.004, d, c, x, h + 0.003 + level * 0.002, z, { r: [0, 0, Math.atan(slope)], noCast: true }));
  };
  onLeaf(0.15, 0.12, K.gold, -0.165, -0.1);
  onLeaf(0.126, 0.096, K.sky, -0.165, -0.1, 1);
  onLeaf(0.126, 0.04, K.leaf, -0.165, -0.072, 2);
  onLeaf(0.03, 0.03, K.gold, -0.13, -0.122, 2);
  onLeaf(0.036, 0.05, K.red, 0.06, -0.132);
  // leaves that have lifted and stand curling over the fore-edges
  [[1, 0.1, 0.004], [1, 0.055, -0.004], [-1, 0.08, 0], [-1, 0.04, 0.006]].forEach(([s, lift, dz], i) => {
    const path = () => curve3([[0.03, 0.06], [0.11, 0.075], [0.19, 0.08 + lift * 0.12], [0.26, 0.085 + lift * 0.5], [0.292, 0.08 + lift]].map(([px, py]) => [s * px, py, dz]), 10);
    open.add(P(strip(`lifted|${i}`, path, D - 0.012 - i * 0.004, 0.004), i % 2 ? K.paper : K.china));
  });

  // The ribbon marker: out of the gutter, over the edge and down the front of the stack.
  const RIBBON = [[0.0, 0.0535, 0.076], [0.0, 0.0535, 0.19], [0.004, 0.03, 0.222], [0.012, -0.05, 0.236], [0.02, -0.1, 0.248], [0.03, -0.118, 0.28], [0.04, -0.13, 0.31], [0.046, -0.19, 0.326], [0.05, -0.27, 0.33]];
  open.add(P(strip('books|ribbon', () => curve3(RIBBON, 16), 0.034, 0.005, [1, 0, 0]), K.rouge));

  // Spectacles, folded, resting on their arms.
  const specs = group(0.3, 0, 0.535);
  specs.rotation.y = 0.2;
  const rims = group(0, 0.012, 0.095);
  rims.rotation.x = 0.2;
  for (const s of [-1, 1]) {
    rims.add(P(G.tor(0.082, 0.009, 4, 14), gilt(), s * 0.103, 0, -0.092, { r: [RIGHT, 0, 0] }));
    rims.add(cyl(0.076, 0.076, 0.004, 14, '#d4eef8', s * 0.103, 0, -0.092, FLAT));
    rims.add(box(0.03, 0.003, 0.012, K.china, s * 0.103 - 0.02, 0.003, -0.12, { r: [0, 0.6, 0], noCast: true }));
    rims.add(box(0.016, 0.014, 0.014, gilt(), s * 0.192, 0, -0.105, FLAT));
  }
  rims.add(P(bar([[-0.024, 0, -0.1], [0, 0.004, -0.122], [0.024, 0, -0.1]], 0.007, { sides: 4 }), gilt(), 0, 0, 0, FLAT));
  specs.add(rims);
  specs.add(P(bar([[-0.196, 0.036, -0.012], [-0.06, 0.016, -0.05], [0.1, 0.008, -0.06], [0.15, 0.008, -0.04]], 0.006, { sides: 4 }), gilt(), 0, 0, 0, FLAT));
  specs.add(P(bar([[0.196, 0.036, -0.012], [0.06, 0.022, -0.075], [-0.1, 0.008, -0.09], [-0.15, 0.008, -0.07]], 0.006, { sides: 4 }), gilt(), 0, 0, 0, FLAT));
  g.add(specs);
  return g;
}

// ---------------------------------------------------------------- the couture workroom

/**
 * One tier of a skirt, as a solid: it widens from `r0` at `top` to `r1` at its hem, in knife
 * pleats (`folds` of them, `n` = twice that many sides). `lift` raises the hem at the front,
 * `sweep` draws it out behind. Returns the cloth and the band along its hem.
 */
function flounce(key, { top, hem, r0, r1, n, folds, deep, sweep = 0, lift = 0 }) {
  return loft(`flounce|${key}`, () => [0, 0.32, 0.64, 0.87, 1].map((t) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU;
    const front = (1 + Math.cos(a)) / 2;
    const y = top + (hem + lift * front * front - top) * t;
    const r = (r0 + (r1 - r0) * t ** 1.25) * (1 + deep * t * Math.cos(folds * a)) * (t === 1 ? 1.025 : 1) + sweep * (1 - front) ** 2 * t * t;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  })), [[0, 3], [3, 4]]);
}

/** A bow: two loops, a knot, seen from +Z. `w` is its whole width. */
function bowParts(w, c) {
  const r = w * 0.27;
  return [
    ...[-1, 1].map((s) => P(G.sph(r, 6, 5), c, s * w * 0.27, 0, 0, { s: [1, 0.66, 0.42], r: [0, 0, s * 0.38] })),
    P(G.sph(w * 0.11, 6, 4), tone(c, -0.08), 0, 0, w * 0.03, { s: [1, 1.1, 0.8] }),
  ];
}

/**
 * A couture gown on a dressmaker's dummy: a boned bodice, a skirt in three pleated tiers that
 * sweeps out behind into a train, a great bow at the back, and the dummy's own turned stand and
 * neck. The tape measure is still round its neck.
 */
export function gown({ color = K.rouge, trim = '#ff8fb0' } = {}) {
  const g = group();

  // The stand: a turned post on three bowed legs, two of them showing under the lifted hem.
  g.add(P(turned([[0, 0.03], [0.05, 0.03], [0.078, 0.05], [0.062, 0.08], [0.04, 0.1], [0.052, 0.13], [0.03, 0.16], [0.03, 0.3], [0, 0.3]], 8), K.wood));
  for (const a of [1.05, -1.05, Math.PI]) {
    const leg = group();
    leg.rotation.y = a;
    leg.add(P(bar([[0, 0.085, 0.04], [0, 0.1, 0.14], [0, 0.07, 0.26], [0, 0.034, 0.345]], 0.021, { sides: 5 }), K.wood));
    leg.add(ball(0.032, K.woodDark, 0, 0.032, 0.352, null, 7, 5));
    g.add(leg);
  }

  // The skirt, from the hem up: each tier tucked under the one above.
  const dark = tone(color, -0.05);
  [
    ['hem', { top: 0.3, hem: 0.02, r0: 0.3, r1: 0.415, n: 24, folds: 12, deep: 0.06, sweep: 0.095, lift: 0.115 }, color],
    ['mid', { top: 0.5, hem: 0.24, r0: 0.2, r1: 0.378, n: 20, folds: 10, deep: 0.075, sweep: 0.03, lift: 0.03 }, dark],
    ['hip', { top: 0.67, hem: 0.44, r0: 0.118, r1: 0.288, n: 16, folds: 8, deep: 0.08 }, color],
  ].forEach(([key, spec, c]) => {
    const [cloth, band] = flounce(key, spec);
    g.add(P(cloth, c), P(band, trim));
  });

  // The dummy and the bodice on it: a sash, the bodice to a straight neckline, linen above.
  const BODY = [
    [0.65, 0.122, 0], [0.7, 0.115, 0], [0.7, 0.108, 0], [0.76, 0.125, 0.004], [0.83, 0.155, 0.01], [0.89, 0.178, 0.014], [0.93, 0.186, 0.01],
    [0.93, 0.192, 0.01], [0.95, 0.194, 0.008], [0.95, 0.186, 0.008], [0.98, 0.19, 0.004], [1.008, 0.168, 0], [1.03, 0.112, 0], [1.048, 0.064, 0],
    [1.058, 0.052, 0], [1.105, 0.047, 0],
  ];
  const [sash, bodice, edge, form] = loft('gown|body', () => BODY.map(([y, r, dz]) => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * TAU;
    return [Math.sin(a) * r, y, Math.cos(a) * r * 0.76 + dz];
  })), [[0, 2], [2, 6], [6, 9], [9, 15]]);
  g.add(P(sash, trim), P(bodice, color), P(edge, trim), P(form, K.linen));
  // where the bodice lies at height y on the front of the dummy, x off its middle
  const chest = (x, y) => {
    let i = 0;
    while (i < BODY.length - 2 && BODY[i + 1][0] <= y) i++;
    const [y0, r0, d0] = BODY[i];
    const [y1, r1, d1] = BODY[i + 1];
    const k = y1 > y0 ? (y - y0) / (y1 - y0) : 0;
    const r = r0 + (r1 - r0) * k;
    return Math.sqrt(Math.max(0, r * r - x * x)) * 0.76 + d0 + (d1 - d0) * k;
  };
  for (const y of [0.755, 0.805, 0.855, 0.9]) g.add(ball(0.011, gilt(), 0, y, chest(0, y) + 0.003, FLAT, 6, 4));
  g.add(P(bar([[0, 0.955, chest(0, 0.955) + 0.001], [0, 0.99, chest(0, 0.99) + 0.001], [0, 1.02, chest(0, 1.02) + 0.001]], 0.004, { sides: 3 }), K.linenShade, 0, 0, 0, FLAT));
  // the arm plates, the wooden neck and its finial
  for (const s of [-1, 1]) g.add(cyl(0.052, 0.052, 0.014, 8, K.linenShade, s * 0.178, 0.985, 0, { r: [0, 0, -s * 1.2], s: [1, 1, 0.82] }));
  g.add(cyl(0.052, 0.05, 0.014, 10, K.wood, 0, 1.112, 0));
  g.add(P(turned([[0, 0], [0.03, 0], [0.034, 0.008], [0.016, 0.016], [0.012, 0.026], [0.024, 0.034], [0.026, 0.044], [0.014, 0.056], [0, 0.06]], 8), K.woodDark, 0, 1.119, 0));

  // The bow at the back of the waist, and its tails down the skirt.
  const bow = group(0, 0.695, -0.118, ...bowParts(0.3, trim));
  bow.rotation.y = Math.PI;
  g.add(bow);
  for (const s of [-1, 1]) {
    const tail = () => curve3([[s * 0.03, 0.68, -0.122], [s * 0.05, 0.6, -0.176], [s * 0.072, 0.52, -0.238], [s * 0.088, 0.455, -0.3], [s * 0.1, 0.36 + s * 0.02, -0.318]], 8);
    g.add(P(strip(`gown|tail${s}`, tail, (u) => 0.05 + u * 0.02, 0.008, [1, 0, 0]), trim));
  }

  // The tape measure round the neck, one end longer than the other, and pins in the shoulder.
  for (const s of [-1, 1]) {
    const end = s > 0 ? 0.775 : 0.725;
    const run = () => curve3([[s * 0.084, 1.046, -0.012], [s * 0.088, 1.034, 0.03], ...[1.0, 0.955, 0.9, 0.84, end].map((y, i) => [s * (0.086 - i * 0.004), y, chest(0.086 - i * 0.004, y) + 0.007])], 12);
    g.add(P(strip(`gown|tape${s}`, run, 0.026, 0.004, [1, 0, 0]), K.gold, 0, 0, 0, FLAT));
    g.add(box(0.028, 0.012, 0.006, K.steel, s * 0.07, end, chest(0.07, end) + 0.008, FLAT));
  }
  g.add(P(strip('gown|nape', [[-0.084, 1.046, -0.012], [-0.05, 1.054, -0.046], [0, 1.058, -0.056], [0.05, 1.054, -0.046], [0.084, 1.046, -0.012]], 0.026, 0.004, [0, 0.5, 1]), K.gold, 0, 0, 0, FLAT));
  [[K.red, -0.13, 0.985], [K.blue, -0.11, 1.0], [K.china, -0.145, 0.975]].forEach(([c, x, y], i) => {
    const z = chest(x, y);
    g.add(cyl(0.002, 0.002, 0.04, 3, K.steel, x - 0.006, y + 0.008, z + 0.012, { r: [0.9, 0, 0.4 + i * 0.2], noCast: true }));
    g.add(ball(0.009, c, x - 0.012 - i * 0.003, y + 0.019, z + 0.027, FLAT, 5, 4));
  });
  return g;
}

/** A wooden spool of thread: the windings, a loose end up through the eye of the needle stuck in it, and two pins. */
export function spool({ color = K.blue } = {}) {
  const g = group();
  g.add(P(turned([[0, 0], [0.135, 0], [0.15, 0.012], [0.15, 0.03], [0.132, 0.042], [0.07, 0.046], [0.07, 0.274], [0.132, 0.278], [0.15, 0.29], [0.15, 0.308],
    [0.135, 0.32], [0.042, 0.32], [0.042, 0.296], [0, 0.296]], 14), K.wood));
  g.add(cyl(0.105, 0.105, 0.004, 14, K.paper, 0, 0.3215, 0, FLAT));
  g.add(cyl(0.062, 0.062, 0.004, 12, color, 0, 0.3235, 0, FLAT));
  g.add(cyl(0.041, 0.041, 0.004, 10, K.woodDeep, 0, 0.298, 0, FLAT));
  // the thread, wound fuller in the middle, every turn of it showing
  const swell = (u) => 0.106 + Math.sin(u * Math.PI) * 0.014;
  const wound = Array.from({ length: 13 }, (_, i) => [mm(swell(i / 12) + (i % 2 ? 0.005 : 0)), mm(0.045 + (i / 12) * 0.23)]);
  g.add(P(turned([[0.07, 0.045], ...wound, [0.07, 0.275]], 14), color));
  const light = tone(color, 0.1);
  const turn = Array.from({ length: 17 }, (_, i) => {
    const u = i / 16;
    const a = 0.4 + u * 7.2;
    const r = swell(0.12 + u * 0.76) + 0.006;
    return [mm(Math.sin(a) * r), mm(0.073 + u * 0.175), mm(Math.cos(a) * r)];
  });
  g.add(P(bar(turn, 0.005, { sides: 4, seg: 48 }), light, 0, 0, 0, FLAT));
  // the needle, and the loose end that goes up through its eye and down to the floor
  const lean = [Math.sin(0.5), Math.cos(0.5), 0];
  const needle = group(0.06, 0.36, 0.02);
  needle.add(cyl(0.0075, 0.003, 0.42, 5, K.steel));
  needle.add(P(G.tor(0.012, 0.004, 4, 8), K.steel, 0, 0.212, 0, { s: [0.75, 1.5, 1] }));
  g.add(aim(needle, lean));
  const [ex, ey, ez] = turn[turn.length - 1];
  g.add(P(bar([[ex, ey, ez], [ex + 0.03, ey + 0.05, ez - 0.03], [0.1, 0.44, 0.0], [0.1615, 0.546, 0.02], [0.205, 0.44, 0.05], [0.212, 0.24, 0.07], [0.206, 0.07, 0.085], [0.19, 0.012, 0.11], [0.15, 0.008, 0.17],
    [0.085, 0.008, 0.195], [0.045, 0.008, 0.17], [0.07, 0.008, 0.14], [0.1, 0.008, 0.155]], 0.0045, { sides: 4, seg: 56 }), color, 0, 0, 0, FLAT));
  [[K.red, [-0.6, 0.55, 0.58], [-0.075, 0.2, 0.085]], [K.gold, [-0.2, 0.5, 0.84], [-0.02, 0.13, 0.112]]].forEach(([c, dir, at]) => {
    const pin = group(at[0], at[1], at[2]);
    pin.add(cyl(0.003, 0.003, 0.1, 4, K.steel, 0, 0.03, 0, FLAT));
    pin.add(ball(0.016, c, 0, 0.09, 0, null, 6, 5));
    g.add(aim(pin, dir));
  });
  return g;
}

/** Tailor's shears lying a little open, blades toward +X: a long bow for the fingers and a ring for the thumb, a ribbon between the blades. */
export function scissors({ color = K.red } = {}) {
  const g = group();
  const OPEN = 0.2;
  for (const s of [-1, 1]) {
    const half = group(0, s > 0 ? 0.024 : 0.01, 0);
    half.rotation.y = s * OPEN;
    const flip = (points) => points.map(([x, z]) => [x, z * s]);
    half.add(P(lying(`shear|${s}`, flip([[0.5, 0], [0.42, -0.02], [0.25, -0.038], [0.06, -0.046], [-0.03, -0.042], [-0.1, -0.018], [-0.2, 0.022], [-0.2, 0.062], [-0.1, 0.045], [-0.03, 0.034], [0.04, 0.012]]), 0, 0.014), K.steel));
    half.add(P(lying(`shear|edge|${s}`, flip([[0.494, 0.001], [0.05, 0.011], [0.05, -0.008]]), 0.014, 0.002), '#f6f8fc', 0, 0, 0, FLAT));
    half.add(P(lying(`shear|groove|${s}`, flip([[0.4, -0.014], [0.07, -0.03], [0.07, -0.022]]), 0.014, 0.002), K.steelDark, 0, 0, 0, FLAT));
    const [cx, cz, rx, rz, hx, hz, turn] = s > 0 ? [-0.283, 0.078, 0.1, 0.064, 0.07, 0.036, -0.22] : [-0.255, 0.07, 0.068, 0.068, 0.042, 0.042, 0];
    const round = (ax, az, n) => ellipse(0, 0, ax, az, n).map(([x, z]) => [cx + x * Math.cos(turn) - z * Math.sin(turn), (cz + x * Math.sin(turn) + z * Math.cos(turn)) * s]);
    half.add(P(lying(`shear|bow|${s}`, round(rx, rz, 18), -0.006, 0.026, { holes: [round(hx, hz, 14)], bevel: 0.005 }), color));
    g.add(half);
  }
  g.add(cyl(0.025, 0.025, 0.01, 8, K.brass, 0, 0.043, 0));
  g.add(box(0.036, 0.003, 0.007, K.night, 0, 0.0485, 0, { r: [0, 0.6, 0], noCast: true }));
  // a length of ribbon, over one blade and under the other, about to be cut
  const RIBBON = [[0.33, 0.004, 0.215], [0.33, 0.006, 0.16], [0.33, 0.03, 0.115], [0.33, 0.031, 0.07], [0.33, 0.019, 0.0], [0.33, 0.008, -0.06], [0.33, 0.004, -0.11], [0.33, 0.004, -0.215]];
  g.add(P(strip('shear|ribbon', () => curve3(RIBBON, 14), 0.07, 0.004, [1, 0, 0.12]), '#ff8fb0'));
  g.add(P(turned([[0, 0], [0.028, 0], [0.031, 0.004], [0.028, 0.009], [0.025, 0.04], [0.019, 0.051], [0, 0.054]], 8), gilt(), 0.12, 0, -0.165));
  g.add(P(turned([[0.0285, 0.009], [0.03, 0.013], [0.028, 0.017]], 8), K.brassDark, 0.12, 0, -0.165, FLAT));
  return g;
}

/** A bottle of scent in cut glass, with a jewel of a stopper and an atomiser: the nozzle to the front, the bulb and its tassel hanging at the side. */
export function perfume() {
  const g = group();
  const AMBER = '#ffc66b';
  // a flat flask with its corners cut: darker in the foot, clear glass above the scent
  const SECTION = [[0, 0.118, 0.06], [0.012, 0.118, 0.06], [0.03, 0.104, 0.052], [0.046, 0.13, 0.066], [0.2, 0.14, 0.07], [0.262, 0.124, 0.062], [0.306, 0.05, 0.04], [0.346, 0.04, 0.04]];
  const [foot, belly, neck] = loft('perfume|flask', () => SECTION.map(([y, w, d]) => {
    const c = d * 0.36;
    return [[w - c, y, d], [-(w - c), y, d], [-w, y, d - c], [-w, y, -(d - c)], [-(w - c), y, -d], [w - c, y, -d], [w, y, -(d - c)], [w, y, d - c]];
  }), [[0, 3], [3, 4], [4, 7]]);
  g.add(P(foot, '#f29a3c'), P(belly, AMBER), P(neck, '#ffe6b0'));
  for (const s of [-1, 1]) g.add(P(frustum(0.16, 0.12, 0.1, 0.07, 0.012), '#ffdc94', 0, 0.125, s * 0.0665, { r: [s * RIGHT, 0, 0] }));
  g.add(box(0.044, 0.044, 0.004, gilt(), 0, 0.125, 0.079, { r: [0, 0, Math.PI / 4], noCast: true }));
  g.add(P(turned([[0, 0.332], [0.05, 0.332], [0.056, 0.342], [0.056, 0.37], [0.046, 0.382], [0.03, 0.388], [0.03, 0.43], [0, 0.43]], 8), gilt()));
  g.add(P(turned([[0, 0], [0.02, 0], [0.03, 0.01], [0.046, 0.04], [0.03, 0.074], [0, 0.086]], 6), K.rouge, 0, 0.428, 0));
  // the atomiser: a brass tube across the collar, a nozzle one way, the hose and bulb the other
  const across = group(0, 0.408, 0);
  across.rotation.y = -0.46;
  across.add(cyl(0.011, 0.011, 0.15, 6, gilt(), 0, 0, 0.005, { r: [RIGHT, 0, 0] }));
  across.add(cyl(0.017, 0.012, 0.03, 6, gilt(), 0, 0, 0.09, { r: [RIGHT, 0, 0] }));
  g.add(across);
  g.add(P(bar([[0.03, 0.408, -0.058], [0.085, 0.414, -0.075], [0.15, 0.4, -0.07], [0.19, 0.36, -0.062], [0.2, 0.33, -0.06]], 0.009, { sides: 5 }), K.rouge));
  g.add(P(G.sph(0.046, 8, 6), K.rouge, 0.2, 0.29, -0.06, { s: [1, 1.22, 1] }));
  g.add(cyl(0.018, 0.012, 0.016, 6, gilt(), 0.2, 0.236, -0.06));
  g.add(cyl(0.003, 0.003, 0.05, 4, K.gold, 0.2, 0.206, -0.06, FLAT));
  g.add(ball(0.013, K.gold, 0.2, 0.178, -0.06, null, 6, 4));
  g.add(cyl(0.008, 0.023, 0.066, 7, K.gold, 0.2, 0.136, -0.06));
  return g;
}

/** A striped hat box with its lid ajar and tissue coming out, and the hat it held set on top: a straw boater with a ribbon and feathers. */
export function hatBox({ color = K.rouge } = {}) {
  const g = group();
  const R = 0.2;
  const H = 0.17;
  const N = 16;
  g.add(P(turned([[0, 0], [R, 0], [R, H], [R - 0.014, H], [R - 0.014, 0.014], [0, 0.014]], N), K.china));
  const apothem = R * Math.cos(Math.PI / N) + 0.001;
  for (let i = 0; i < N; i += 2) {
    const a = ((i + 0.5) / N) * TAU;
    g.add(box(mm(2 * R * Math.sin(Math.PI / N)), H - 0.004, 0.004, '#ffb3c8', Math.sin(a) * apothem, H / 2, Math.cos(a) * apothem, { r: [0, a, 0], noCast: true }));
  }
  g.add(P(turned([[R - 0.002, 0], [R + 0.006, 0], [R + 0.008, 0.006], [R + 0.008, 0.02], [R + 0.004, 0.026], [R - 0.002, 0.026]], N), color));

  // Tissue paper, pushed up by the lid and falling over the rim.
  const TISSUE = '#e6f8ef';
  const out = (a, reach, drop, w, c) => {
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const path = () => curve3([[0.08, 0.14], [0.15, 0.19], [0.2, 0.2], [0.213 + reach * 0.3, 0.18 - drop * 0.4], [0.217 + reach * 0.3, 0.17 - drop]].map(([r, y]) => [dx * r, y, dz * r]), 8);
    g.add(P(strip(`hatbox|tissue|${a}`, path, (u) => w * (0.8 + Math.sin(u * 3.1) * 0.25), 0.004, [dz, 0, -dx]), c));
  };
  out(-0.5, 0.03, 0.09, 0.16, TISSUE);
  out(0.25, 0.02, 0.04, 0.13, '#c4ecd9');
  out(1.5, 0.026, 0.07, 0.12, TISSUE);
  [[0.9, 0.17, 0.07], [2.0, 0.16, 0.06], [-0.1, 0.16, 0.08]].forEach(([a, r, h], i) => {
    g.add(P(G.cone(0.045, h, 3), i % 2 ? '#c4ecd9' : TISSUE, Math.sin(a) * r, 0.17 + h * 0.3, Math.cos(a) * r, { r: [0.5 - i * 0.2, i * 1.7, 0.3], s: [1, 1, 0.5] }));
  });

  // The lid, ajar: down on the rim at the back, held up at the front by the tissue.
  const hinge = group(-0.06, H + 0.004, -0.18);
  hinge.rotation.y = 0.32;
  const lid = group();
  lid.rotation.x = -0.24;
  hinge.add(lid);
  g.add(hinge);
  const LZ = R - 0.006;
  lid.add(P(turned([[0, 0.034], [R + 0.002, 0.034], [R + 0.002, 0], [R + 0.016, 0], [R + 0.016, 0.044], [R + 0.008, 0.052], [0, 0.052]], N), color, 0, -0.03, LZ));
  lid.add(P(turned([[R + 0.012, 0.004], [R + 0.02, 0.004], [R + 0.02, 0.014], [R + 0.012, 0.014]], N), gilt(), 0, -0.03, LZ));
  const TOP = 0.022;

  // The hat on the lid: straw, a ribbon tied in a bow, two feathers swept back.
  const hat = group(0.012, TOP, LZ + 0.004);
  hat.rotation.set(0.05, 0.6, -0.04);
  hat.scale.setScalar(0.86);
  lid.add(hat);
  const STRAW = '#ffe6a8';
  hat.add(P(turned([[0, 0], [0.15, 0], [0.174, 0.01], [0.176, 0.018], [0.15, 0.012], [0.09, 0.01], [0, 0.01]], 14), STRAW));
  hat.add(P(turned([[0.176, 0.012], [0.181, 0.014], [0.176, 0.02]], 14), tone(STRAW, -0.1), 0, 0, 0, FLAT));
  hat.add(P(turned([[0, 0.008], [0.094, 0.008], [0.09, 0.076], [0.08, 0.088], [0.04, 0.094], [0, 0.095]], 12), STRAW));
  hat.add(P(turned([[0.09, 0.012], [0.098, 0.012], [0.095, 0.044], [0.09, 0.044]], 12), K.navy));
  const bow = group(0.02, 0.03, 0.1, ...bowParts(0.1, K.navy));
  hat.add(bow);
  for (const s of [-1, 1]) hat.add(box(0.022, 0.006, 0.06, K.navy, 0.02 + s * 0.022, 0.014, 0.125, { r: [0, s * 0.35, 0], noCast: true }));
  [[K.teal, 0.3, 0.07, 1], [K.gold, 0.21, 0.05, 0.82]].forEach(([c, long, wide, k], i) => {
    const quill = () => curve3([[0.085, 0.036, 0.05], [0.125, 0.09 * k, 0.0], [0.13, 0.17 * k, -0.05], [0.1, 0.24 * k, -0.1 - i * 0.02], [0.05 - i * 0.03, 0.285 * k, -0.13 * (long / 0.3) - i * 0.03]], 10);
    hat.add(P(strip(`hatbox|feather${i}`, quill, (u) => wide * Math.sin(Math.min(1, u * 1.15 + 0.08) * Math.PI) ** 0.7 + 0.004, 0.006, [1, 0.25, 0.15]), c));
    hat.add(P(bar(quill(), 0.004, { sides: 3 }), tone(c, -0.14), 0, 0, 0, FLAT));
  });
  return g;
}

// ---------------------------------------------------------------- the cinema

const SKIES = ['#bfe6ff', '#cdeaff', '#ffe9b0', '#ffc98a', '#ff9d78', '#c58ad6', '#6f5fb0', '#3d3a6b'];

/**
 * A length of film lying flat on the face: the sprocket holes are really cut, and the frames tell
 * a little story from one end to the other, a red balloon going up as the sun goes down.
 */
export function filmStrip({ length = 2.4, width = 0.36 } = {}) {
  const g = group();
  const n = Math.max(1, Math.round(length / 0.3));
  const pitch = length / n;
  const key = `${length}|${width}`;
  const holes = [];
  const hz = width / 2 - 0.028;
  for (let i = 0; i < n * 4; i++) {
    const x = -length / 2 + ((i + 0.5) * pitch) / 4;
    for (const s of [-1, 1]) holes.push(rect(x - 0.016, s * hz - 0.012, x + 0.016, s * hz + 0.012));
  }
  g.add(P(lying(`film|${key}`, rect(-length / 2, -width / 2, length / 2, width / 2), 0, 0.007, { holes }), K.night));
  const fw = pitch - 0.05;
  const fh = width - 0.13;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const f = group(-length / 2 + (i + 0.5) * pitch, 0.0065, 0);
    f.rotation.x = -RIGHT;
    const dusk = u > 0.7;
    const bx = fw * (-0.3 + u * 0.6);
    const by = fh * (-0.12 + u * 0.4);
    const far = [[-fw / 2, -fh / 2], [fw / 2, -fh / 2], [fw / 2, -fh * 0.2], [fw * 0.2, -fh * 0.08], [-fw * 0.1, -fh * 0.2], [-fw / 2, -fh * 0.14]];
    const near = [[-fw / 2, -fh / 2], [fw / 2, -fh / 2], [fw / 2, -fh * 0.36], [fw * 0.1, -fh * 0.3], [-fw * 0.25, -fh * 0.38], [-fw / 2, -fh * 0.3]];
    f.add(...picture(`film|${key}|${i}`, [
      [SKIES[Math.min(SKIES.length - 1, Math.round(u * (SKIES.length - 1)))], rect(-fw / 2, -fh / 2, fw / 2, fh / 2)],
      dusk ? [K.china, ellipse(-fw * 0.26, fh * 0.28, 0.02, 0.02, 10)] : ['#ffd23f', ellipse(fw * 0.22, fh * (0.3 - u * 0.62), 0.03, 0.03, 10)],
      [dusk ? '#2c7a66' : '#58c98a', far],
      [dusk ? '#1f5e58' : K.leaf, near],
      [K.red, ellipse(bx, by, 0.03, 0.036, 10)],
      [K.woodLight, rect(bx - 0.009, by - 0.06, bx + 0.009, by - 0.046)],
    ], 0.001));
    g.add(f);
  }
  return g;
}

/**
 * A hand-cranked cine camera on a wooden tripod: two magazines of film on top that turn, a lens
 * in a square hood, a crank at the side that goes round with them.
 */
export function filmCamera() {
  const g = group();
  // the tripod: each leg two slats down to a brass clamp, one below it, a spike in the ground
  for (const [fx, fz] of [[-0.3, 0], [0.15, 0.26], [0.15, -0.26]]) {
    const top = [fx * 0.17, 0.49, fz * 0.17];
    const mid = [fx * 0.6, 0.23, fz * 0.6];
    const t = [-fz / 0.3, 0, fx / 0.3];
    for (const s of [-1, 1]) {
      g.add(P(bar([[top[0] + t[0] * s * 0.034, top[1], top[2] + t[2] * s * 0.034], [mid[0] + t[0] * s * 0.014, mid[1], mid[2] + t[2] * s * 0.014]], 0.01, { sides: 4 }), K.woodLight));
    }
    g.add(P(bar([[mid[0], mid[1] + 0.06, mid[2]], [fx, 0.03, fz]], 0.012, { sides: 4 }), K.wood));
    g.add(aim(cyl(0.02, 0.02, 0.056, 6, K.brass, mid[0], mid[1], mid[2]), t));
    g.add(P(G.cone(0.015, 0.04, 5), K.steelDark, fx, 0.02, fz, { r: [Math.PI, 0, 0] }));
  }
  g.add(cyl(0.07, 0.085, 0.03, 10, K.brass, 0, 0.495, 0));
  g.add(cyl(0.05, 0.062, 0.042, 10, K.night, 0, 0.529, 0));
  g.add(P(bar([[-0.03, 0.53, -0.03], [-0.12, 0.47, -0.2], [-0.16, 0.44, -0.29]], 0.008, { sides: 5 }), K.steel));
  g.add(aim(cyl(0.015, 0.013, 0.09, 6, K.woodLight, -0.172, 0.431, -0.317), [-0.04, -0.03, -0.09]));

  // the box
  g.add(box(0.3, 0.3, 0.42, K.plum, 0, 0.7, 0));
  for (const z of [-0.14, 0.14]) g.add(box(0.308, 0.308, 0.018, K.brass, 0, 0.7, z));
  g.add(box(0.24, 0.24, 0.01, K.night, 0, 0.7, 0.212));
  g.add(box(0.006, 0.2, 0.2, tone(K.plum, 0.09), 0.152, 0.7, 0, FLAT));
  g.add(cyl(0.026, 0.026, 0.01, 8, K.brass, 0.157, 0.68, -0.04, { r: [0, 0, RIGHT] }));
  g.add(cyl(0.022, 0.022, 0.008, 8, K.china, 0.157, 0.765, 0.055, { r: [0, 0, RIGHT], noCast: true }));
  g.add(box(0.004, 0.018, 0.004, K.red, 0.162, 0.771, 0.055, FLAT));
  // the finder down the other side
  g.add(box(0.05, 0.06, 0.34, K.night, -0.176, 0.8, 0));
  g.add(cyl(0.022, 0.03, 0.03, 8, K.brassDark, -0.176, 0.8, -0.184, { r: [-RIGHT, 0, 0] }));
  g.add(box(0.036, 0.044, 0.004, K.sky, -0.176, 0.8, 0.171, FLAT));
  // the lens, and its hood
  g.add(cyl(0.07, 0.07, 0.05, 10, K.brass, 0, 0.7, 0.24, { r: [RIGHT, 0, 0] }));
  g.add(cyl(0.056, 0.06, 0.04, 10, K.steel, 0, 0.7, 0.28, { r: [RIGHT, 0, 0] }));
  const sq = (h, z) => [[-h, 0.7 - h, z], [h, 0.7 - h, z], [h, 0.7 + h, z], [-h, 0.7 + h, z]];
  g.add(P(loft('cam|hood', [sq(0.066, 0.29), sq(0.112, 0.385), sq(0.102, 0.385), sq(0.058, 0.302)]), K.night));
  g.add(cyl(0.046, 0.046, 0.004, 10, '#6fc0ff', 0, 0.7, 0.304, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(cyl(0.013, 0.013, 0.004, 6, K.china, 0.016, 0.716, 0.3055, { r: [RIGHT, 0, 0], noCast: true }));

  // the magazines: reels with holes in their cheeks, more film on the front one than the back
  const reel = (key, x, y, z, R, pack) => {
    const r = fuse(`cam|reel|${key}`, () => {
      const holes = Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * TAU;
        return ellipse(Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58, R * 0.21, R * 0.21, 8);
      });
      const cheek = plate(`cam|cheek|${key}`, () => holed(ellipse(0, 0, R, R, 20), holes), 0.006);
      return [
        P(cheek, K.steel, -0.03, 0, 0, { r: [0, RIGHT, 0] }),
        P(cheek, K.steel, 0.024, 0, 0, { r: [0, RIGHT, 0] }),
        cyl(pack, pack, 0.048, 14, K.night, 0, 0, 0, { r: [0, 0, RIGHT] }),
        cyl(R * 0.2, R * 0.2, 0.074, 8, K.brass, 0, 0, 0, { r: [0, 0, RIGHT] }),
        box(0.078, R * 0.12, R * 0.12, K.red, 0, R * 0.12, 0),
      ];
    });
    r.position.set(x, y, z);
    g.add(r);
    g.add(box(0.012, y - 0.83, 0.034, K.night, x - 0.043, (y + 0.85) / 2 - 0.01, z));
    return r;
  };
  const front = reel('a', -0.02, 1.0, 0.13, 0.16, 0.118);
  const back = reel('b', 0.03, 1.03, -0.2, 0.19, 0.092);
  g.add(box(0.036, 0.15, 0.003, K.night, -0.02, 0.925, 0.012, FLAT));
  g.add(box(0.036, 0.18, 0.003, K.night, 0.03, 0.94, -0.108, FLAT));
  for (const [x, z] of [[-0.02, 0.012], [0.03, -0.108]]) g.add(box(0.056, 0.006, 0.02, K.brass, x, 0.853, z, FLAT));

  const crank = fuse('cam|crank', () => [
    cyl(0.011, 0.011, 0.034, 6, K.steel, 0.017, 0, 0, { r: [0, 0, RIGHT] }),
    box(0.01, 0.1, 0.022, K.steel, 0.036, 0.04, 0),
    cyl(0.014, 0.014, 0.05, 6, K.woodLight, 0.064, 0.082, 0, { r: [0, 0, RIGHT] }),
  ]);
  crank.position.set(0.158, 0.68, -0.04);
  g.add(crank);

  g.userData.tick = (env) => {
    const a = env.t * 0.5 + Math.max(0, sinceOf(env)) * 1.6;
    front.rotation.x = a;
    back.rotation.x = a * 0.85;
    crank.rotation.x = a * 1.5;
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/**
 * A clapperboard standing on its strut: a slate in a wooden frame with its chalked boxes, striped
 * sticks, a brass hinge, the chalk hanging on its string. The stick claps as it always did.
 */
export function clapper({ every = 11 } = {}) {
  const g = group();
  const b = group();
  b.rotation.x = -0.3;
  const CHALK = '#f4f1e6';
  b.add(box(0.51, 0.326, 0.024, K.night, 0, 0.177, 0));
  for (const s of [-1, 1]) b.add(box(0.016, 0.34, 0.03, K.woodLight, s * 0.262, 0.17, 0));
  b.add(box(0.508, 0.016, 0.03, K.woodLight, 0, 0.008, 0));
  const line = (w, h, x, y) => b.add(box(w, h, 0.002, CHALK, x, y, 0.0125, FLAT));
  line(0.5, 0.005, 0, 0.232);
  line(0.5, 0.005, 0, 0.124);
  line(0.005, 0.103, 0.0, 0.178);
  line(0.005, 0.105, -0.085, 0.07);
  line(0.005, 0.105, 0.085, 0.07);
  const scribble = (x0, x1, y, amp, n) => b.add(P(bar(Array.from({ length: n + 1 }, (_, i) => [mm(x0 + ((x1 - x0) * i) / n), mm(y + (i % 2 ? amp : -amp)), 0.0135]), 0.003, { sides: 3 }), CHALK, 0, 0, 0, FLAT));
  scribble(-0.2, 0.13, 0.283, 0.014, 9);
  scribble(-0.22, -0.05, 0.196, 0.009, 5);
  scribble(-0.22, -0.1, 0.158, 0.007, 4);
  scribble(0.04, 0.21, 0.178, 0.012, 5);
  for (let i = 0; i < 4; i++) line(0.005, 0.05, -0.215 + i * 0.022, 0.07);
  b.add(box(0.1, 0.005, 0.002, CHALK, -0.182, 0.07, 0.0132, { r: [0, 0, 0.5], noCast: true }));
  b.add(P(G.tor(0.027, 0.0035, 4, 12), CHALK, 0, 0.07, 0.0135, FLAT));
  [K.red, K.gold, K.leaf, K.blue].forEach((c, i) => b.add(box(0.028, 0.044, 0.002, c, 0.116 + i * 0.036, 0.07, 0.0125, FLAT)));

  const stripes = (lean) => [0, 1, 2, 3].map((k) => {
    const x = 0.1 + k * 0.108;
    return lean > 0 ? [[x, 0.002], [x + 0.05, 0.002], [x + 0.08, 0.058], [x + 0.03, 0.058]] : [[x + 0.03, 0.002], [x + 0.08, 0.002], [x + 0.05, 0.058], [x, 0.058]];
  });
  b.add(box(0.54, 0.06, 0.034, K.night, 0, 0.37, 0));
  stripes(1).forEach((pts, k) => b.add(P(plate(`clap|fixed|${k}`, () => outline(pts), 0.0015), CHALK, -0.27, 0.34, 0.017, FLAT)));
  b.add(box(0.07, 0.044, 0.04, K.brass, -0.225, 0.37, 0));
  b.add(cyl(0.022, 0.022, 0.046, 8, K.brassDark, -0.27, 0.4, 0, { r: [RIGHT, 0, 0] }));

  const hinge = live(group());
  hinge.rotation.x = -0.3;
  const stick = group(-0.27, 0.4, 0);
  stick.rotation.z = 0.3;
  stick.add(fuse('clapper|stick', () => [
    box(0.54, 0.06, 0.034, K.night, 0.27, 0.03, 0),
    box(0.07, 0.044, 0.04, K.brass, 0.045, 0.03, 0),
    ...stripes(-1).map((pts, k) => P(plate(`clap|stick|${k}`, () => outline(pts), 0.0015), CHALK, 0, 0, 0.017, FLAT)),
    ...[0, 1, 2, 3].map((k) => box(0.05, 0.0015, 0.034, CHALK, 0.125 + k * 0.108, 0.0605, 0, FLAT)),
  ]));
  hinge.add(stick);
  g.add(b, hinge);

  // what keeps it standing, and the chalk
  g.add(P(bar([[0, 0.25, -0.092], [0, 0.004, -0.192]], 0.009, { sides: 4 }), K.woodDark));
  g.add(P(bar([[0.268, 0.318, -0.086], [0.286, 0.27, -0.08], [0.288, 0.2, -0.08]], 0.0025, { sides: 3 }), K.cream, 0, 0, 0, FLAT));
  g.add(cyl(0.011, 0.011, 0.07, 6, K.china, 0.288, 0.165, -0.08, { r: [0, 0, 0.12] }));

  g.userData.tick = (env) => {
    const c = cycle(sinceOf(env), 0, every);
    const raised = c > every - 0.8 ? smooth((c - (every - 0.8)) / 0.6) * 0.35 : 0;
    const shut = c < 0 ? 0 : c < 0.1 ? c / 0.1 : 1 - smooth((c - 0.8) / 0.9);
    stick.rotation.z = (0.3 + raised) * (1 - shut);
  };
  return g;
}

/**
 * A box of popcorn: red and white stripes flaring to a scalloped rim, a badge on each side, the
 * corn heaped well over the top and a few pieces fallen round it.
 */
export function popcorn() {
  const g = group();
  const B = 0.1;
  const T = 0.145;
  const H = 0.25;
  const tilt = Math.atan((T - B) / H);
  const S = Math.hypot(H, T - B);
  g.add(P(frustum(B * 2, B * 2, T * 2, T * 2, H), K.china));
  for (let k = 0; k < 4; k++) {
    const face = group();
    face.rotation.y = k * RIGHT;
    const lean = group(0, 0, B);
    lean.rotation.x = tilt;
    face.add(lean);
    for (let j = 0; j < 5; j++) {
      const x0 = (j / 5 - 0.5) * 2;
      const x1 = ((j + 1) / 5 - 0.5) * 2;
      if (!(j % 2)) lean.add(P(plate(`pop|stripe|${j}`, () => outline([[x0 * B, 0.004], [x1 * B, 0.004], [x1 * T, S], [x0 * T, S]]), 0.003), K.red, 0, 0, 0, FLAT));
      const cx = ((x0 + x1) / 2) * T;
      const r = T / 5;
      lean.add(P(plate(`pop|scallop|${j}`, () => outline([[cx - r, -0.02], [cx + r, -0.02], ...ellipse(cx, 0, r, r, 6, 0, Math.PI)]), 0.012), j % 2 ? K.china : K.red, 0, S, -0.009));
    }
    lean.add(cyl(0.05, 0.05, 0.006, 10, gilt(), 0, S * 0.5, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
    lean.add(cyl(0.039, 0.039, 0.006, 10, K.china, 0, S * 0.5, 0.0055, { r: [RIGHT, 0, 0], noCast: true }));
    lean.add(P(G.sph(0.02, 6, 4), '#ffd23f', 0, S * 0.5, 0.008, { s: [1, 1, 0.3], noCast: true }));
    g.add(face);
  }

  const CORN = ['#fff6d6', K.china, '#ffe28a', '#fff0b8'];
  const kernel = (x, y, z, i, s = 1) => {
    const c = CORN[i % 4];
    const k = group(x, y, z);
    k.rotation.set(i * 1.3, i * 2.1, i * 0.7);
    k.scale.setScalar(s);
    k.add(P(G.dod(0.024), c));
    k.add(P(G.ico(0.017, 0), i % 3 ? c : '#ffd04a', 0.019, 0.008, 0));
    k.add(P(G.ico(0.016, 0), c, -0.012, 0.012, 0.014));
    g.add(k);
  };
  g.add(P(turned([[0, 0.2], [0.13, 0.2], [0.134, 0.27], [0.1, 0.32], [0.05, 0.36], [0, 0.375]], 8), '#fff0b8'));
  let i = 0;
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) kernel(x * 0.125, 0.272, z * 0.125, i++, 1.05);
  for (let q = 0; q < 4; q++) {
    const c = Math.cos(q * RIGHT);
    const s = Math.sin(q * RIGHT);
    for (const e of [-0.05, 0.045]) kernel(c * 0.142 - s * e, 0.276 + (i % 2) * 0.008, s * 0.142 + c * e, i++);
  }
  for (let q = 0; q < 9; q++) kernel(Math.cos(q * 0.7 + 0.3) * 0.094, 0.312 + (q % 3) * 0.006, Math.sin(q * 0.7 + 0.3) * 0.094, i++, 1.3);
  for (let q = 0; q < 6; q++) kernel(Math.cos(q * 1.05) * 0.052, 0.35 + (q % 2) * 0.006, Math.sin(q * 1.05) * 0.052, i++, 1.25);
  kernel(0.012, 0.386, -0.008, i++, 1.1);
  kernel(-0.03, 0.376, 0.02, i++);
  // spilt
  for (const [x, z] of [[0.165, 0.12], [-0.15, 0.14], [0.17, -0.04], [-0.165, -0.08], [0.03, 0.17], [-0.06, -0.172]]) kernel(x, 0.028, z, i++, 0.95);
  return g;
}

// ---------------------------------------------------------------- the flea market

/** The rings of the gramophone's horn: out along its length to the petalled mouth, then back down the inside. */
function hornRings() {
  const A = v3([0.575, 0.582, 0.575]).normalize();
  const U = new THREE.Vector3().crossVectors(A, new THREE.Vector3(0, 1, 0)).normalize();
  const V = new THREE.Vector3().crossVectors(U, A).normalize();
  const O = v3([-0.2, 0.53, -0.2]);
  const N = 16;
  const ring = ([d, r, petal]) => Array.from({ length: N }, (_, i) => {
    const a = (i / N) * TAU;
    const seam = i % 2;
    const rr = r * (seam ? 1 - 0.1 * petal : 1 + 0.03 * petal);
    const dd = d + (seam ? -0.016 : 0.012) * petal;
    const p = O.clone().addScaledVector(A, dd).addScaledVector(U, Math.cos(a) * rr).addScaledVector(V, Math.sin(a) * rr);
    return [p.x, p.y, p.z];
  });
  return [
    [0, 0.024, 0], [0.08, 0.03, 0], [0.18, 0.046, 0.05], [0.28, 0.078, 0.15], [0.36, 0.125, 0.3], [0.425, 0.19, 0.5], [0.47, 0.262, 0.75], [0.5, 0.345, 1],
    [0.49, 0.33, 1], [0.46, 0.25, 0.75], [0.416, 0.18, 0.5], [0.35, 0.115, 0.3], [0.27, 0.068, 0.15], [0.18, 0.036, 0.05],
  ].map(ring);
}

/**
 * A horn gramophone: a brass morning-glory horn in petals, a record that turns under the sound
 * box, a wooden case with a little door ajar in front and the winding crank at the side.
 */
export function gramophone() {
  const g = group();
  // the case
  g.add(box(0.49, 0.03, 0.49, K.woodDeep, 0, 0.015, 0));
  g.add(box(0.43, 0.16, 0.43, K.wood, 0, 0.11, 0));
  g.add(box(0.47, 0.022, 0.47, K.woodDark, 0, 0.201, 0));
  g.add(box(0.176, 0.096, 0.004, K.night, 0, 0.11, 0.2155, FLAT));
  const door = group(-0.09, 0.11, 0.216);
  door.rotation.y = -0.1;
  door.add(box(0.18, 0.1, 0.012, K.woodLight, 0.09, 0, 0.006));
  door.add(box(0.13, 0.058, 0.004, K.wood, 0.085, 0, 0.0135, FLAT));
  door.add(ball(0.011, gilt(), 0.162, 0, 0.02, FLAT, 6, 4));
  g.add(door);
  for (const s of [-1, 1]) g.add(box(0.032, 0.032, 0.004, K.woodLight, s * 0.158, 0.11, 0.2155, { r: [0, 0, Math.PI / 4], noCast: true }));
  for (const s of [-1, 1]) g.add(box(0.004, 0.1, 0.3, K.woodLight, s * 0.2155, 0.11, 0, FLAT));
  g.add(box(0.3, 0.1, 0.004, K.woodLight, 0, 0.11, -0.2155, FLAT));
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) g.add(box(0.03, 0.006, 0.03, gilt(), x * 0.22, 0.213, z * 0.22, FLAT));
  // the crank
  g.add(cyl(0.022, 0.022, 0.01, 8, K.brass, 0.221, 0.12, 0, { r: [0, 0, RIGHT] }));
  g.add(cyl(0.009, 0.009, 0.1, 6, K.steel, 0.265, 0.12, 0, { r: [0, 0, RIGHT] }));
  g.add(box(0.012, 0.09, 0.02, K.steel, 0.316, 0.083, 0));
  g.add(cyl(0.015, 0.013, 0.08, 6, K.woodLight, 0.36, 0.048, 0, { r: [0, 0, -RIGHT] }));

  // the turntable and the record
  g.add(cyl(0.18, 0.185, 0.012, 16, K.steelDark, 0.03, 0.218, 0.03));
  const record = fuse('gram|record', () => [
    cyl(0.19, 0.19, 0.01, 18, K.night, 0, 0.005, 0),
    P(turned([[0.15, 0.0096], [0.156, 0.0114], [0.162, 0.0096]], 18), K.plum, 0, 0, 0, FLAT),
    P(turned([[0.104, 0.0096], [0.11, 0.0114], [0.116, 0.0096]], 18), K.plum, 0, 0, 0, FLAT),
    cyl(0.07, 0.07, 0.003, 12, K.rouge, 0, 0.0113, 0, FLAT),
    cyl(0.016, 0.016, 0.002, 6, K.gold, 0.044, 0.0136, 0, FLAT),
    box(0.034, 0.0015, 0.01, K.cream, -0.032, 0.0134, 0.022, FLAT),
    ...[0, Math.PI].map((a) => P(lying('gram|shine', [[0.078, 0.006], [0.186, 0.034], [0.186, -0.034], [0.078, -0.006]], 0.0098, 0.0008), '#57527a', 0, 0, 0, { r: [0, a + 0.5, 0], noCast: true })),
  ]);
  record.position.set(0.03, 0.224, 0.03);
  g.add(record);
  g.add(cyl(0.006, 0.006, 0.022, 6, K.steel, 0.03, 0.243, 0.03));

  // the back bracket, the arm and its sound box
  g.add(P(turned([[0, 0], [0.04, 0], [0.042, 0.012], [0.024, 0.03], [0.02, 0.2], [0.028, 0.262], [0.03, 0.3], [0, 0.3]], 8), K.brassDark, -0.2, 0.212, -0.2));
  g.add(ball(0.04, K.brass, -0.2, 0.53, -0.2));
  g.add(P(bar([[-0.2, 0.5, -0.2], [-0.17, 0.42, -0.13], [-0.11, 0.32, -0.07], [-0.068, 0.272, -0.04]], 0.012, { sides: 6 }), K.brass));
  g.add(cyl(0.03, 0.03, 0.016, 8, K.steel, -0.06, 0.264, -0.034, { r: [RIGHT, 0, 0.6] }));
  g.add(cyl(0.002, 0.002, 0.03, 3, K.steelDark, -0.056, 0.245, -0.03, FLAT));

  // the horn
  const [outer, lip, inner, throat] = loft('gram|horn', hornRings, [[0, 7], [7, 9], [9, 11], [11, 13]]);
  g.add(P(outer, K.brass));
  g.add(P(lip, glow('#ffe08a', '#ffab00', 0.3)));
  g.add(P(inner, K.orange));
  g.add(P(throat, K.woodDeep));
  g.add(aim(cyl(0.034, 0.03, 0.05, 8, K.brassDark, -0.176, 0.554, -0.176), [0.575, 0.582, 0.575]));

  g.userData.tick = (env) => {
    record.rotation.y = -(env.t * 0.5 + Math.max(0, sinceOf(env)) * 2.8);
  };
  g.userData.tick({ t: 0, since: -1 });
  return g;
}

/**
 * A picture in its frame, leaning on a strut. `tone` 0 is a gilt frame of stepped moulding with
 * carved corners and a shell on top, round a landscape; any other tone an oval of walnut with a
 * ring of gilt beads and a bow, round a sail at sunset.
 */
export function frame({ tone: kind = 0 } = {}) {
  const g = group();
  const b = group();
  b.rotation.x = -0.28;
  g.add(b);
  const Z = -0.015;
  const art = group(0, 0.2, Z + 0.008);
  b.add(art);
  if (!kind) {
    b.add(box(0.33, 0.39, 0.006, K.woodDark, 0, 0.2, Z - 0.001));
    b.add(P(pierced(0.34, 0.4, 0.02, [[0, 0.04, 0.26, 0.32, 0]]), gilt(), 0, 0, Z));
    b.add(P(pierced(0.31, 0.37, 0.03, [[0, 0.035, 0.24, 0.3, 0]]), K.brass, 0, 0.015, Z));
    b.add(P(pierced(0.262, 0.322, 0.022, [[0, 0.021, 0.22, 0.28, 0]]), '#ffe9a8', 0, 0.039, Z));
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const x = sx * 0.146;
        const y = 0.2 + sy * 0.176;
        b.add(ball(0.021, gilt(), x, y, Z + 0.03, null, 6, 4));
        b.add(P(G.sph(0.013, 6, 4), gilt(), x - sx * 0.036, y, Z + 0.03, { s: [1.7, 0.8, 0.8] }));
        b.add(P(G.sph(0.013, 6, 4), gilt(), x, y - sy * 0.036, Z + 0.03, { s: [0.8, 1.7, 0.8] }));
      }
      b.add(box(0.026, 0.026, 0.008, '#fff0b0', sx * 0.1375, 0.2, Z + 0.029, { r: [0, 0, Math.PI / 4], noCast: true }));
    }
    b.add(box(0.026, 0.026, 0.008, '#fff0b0', 0, 0.0325, Z + 0.029, { r: [0, 0, Math.PI / 4], noCast: true }));
    // the shell on top
    b.add(P(plate('frame|shell', () => outline([[-0.05, -0.006], [0.05, -0.006], ...ellipse(0, 0, 0.05, 0.036, 8, 0, Math.PI)]), 0.02), gilt(), 0, 0.392, Z + 0.008));
    for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) b.add(box(0.005, 0.03, 0.004, K.brassDark, Math.sin(a) * 0.022, 0.396 + Math.cos(a) * 0.016, Z + 0.029, { r: [0, 0, -a], noCast: true }));
    art.add(...picture('frame|0', [
      ['#bfe6ff', rect(-0.115, -0.145, 0.115, 0.145)],
      ['#ffd23f', ellipse(0.05, 0.088, 0.028, 0.028, 10)],
      ['#9db8e8', [[-0.115, -0.02], [-0.06, 0.04], [-0.01, -0.005], [0.05, 0.05], [0.115, 0], [0.115, -0.145], [-0.115, -0.145]]],
      ['#ffd95a', [[-0.115, -0.04], [0.115, -0.03], [0.115, -0.145], [-0.115, -0.145]]],
      [K.leaf, [[-0.115, -0.09], [0, -0.075], [0.115, -0.1], [0.115, -0.145], [-0.115, -0.145]]],
      ['#1f8f5a', () => [outline(ellipse(-0.066, 0, 0.014, 0.062, 8)), outline(ellipse(-0.036, -0.018, 0.011, 0.045, 8))]],
      [K.china, rect(0.03, -0.07, 0.086, -0.03)],
      [K.red, [[0.022, -0.03], [0.094, -0.03], [0.058, -0.004]]],
    ], 0.0012));
  } else {
    const oval = (rx, ry, n = 26) => ellipse(0, 0.2, rx, ry, n);
    b.add(P(plate('frame|oval|back', () => outline(oval(0.16, 0.19)), 0.006), K.woodDark, 0, 0, Z - 0.004));
    b.add(P(plate('frame|oval|out', () => holed(oval(0.166, 0.196), [oval(0.124, 0.154)]), 0.024, 0.004), K.woodDeep, 0, 0, Z));
    b.add(P(plate('frame|oval|lip', () => holed(oval(0.13, 0.16), [oval(0.108, 0.138)]), 0.019), gilt(), 0, 0, Z));
    for (const [x, y] of ellipse(0, 0.2, 0.148, 0.178, 22)) b.add(P(G.ico(0.009, 0), gilt(), x, y, Z + 0.026, FLAT));
    b.add(group(0, 0.398, Z + 0.024, ...bowParts(0.12, K.gold)));
    for (const s of [-1, 1]) b.add(box(0.02, 0.07, 0.006, K.gold, s * 0.03, 0.356, Z + 0.027, { r: [0, 0, s * 0.4], noCast: true }));
    art.add(...picture('frame|1', [
      ['#ffb37a', rect(-0.115, -0.145, 0.115, 0.145)],
      ['#c58ad6', rect(-0.115, 0.07, 0.115, 0.145)],
      ['#fff0b0', ellipse(0.02, -0.005, 0.04, 0.04, 12)],
      [K.blue, rect(-0.115, -0.145, 0.115, -0.02)],
      ['#ffd98a', () => [outline(rect(-0.012, -0.045, 0.052, -0.037)), outline(rect(-0.002, -0.07, 0.042, -0.062)), outline(rect(0.008, -0.095, 0.032, -0.088))]],
      [K.plum, [[0.06, -0.02], [0.08, 0.012], [0.1, 0.002], [0.115, -0.02]]],
      [K.night, [[-0.08, -0.058], [-0.01, -0.058], [-0.022, -0.078], [-0.068, -0.078]]],
      [K.china, () => [outline([[-0.045, -0.054], [-0.005, -0.054], [-0.045, 0.03]]), outline([[-0.053, -0.054], [-0.053, 0.008], [-0.08, -0.054]])]],
    ], 0.0012));
  }
  g.add(P(bar([[0, 0.284, -0.097], [0, 0.004, -0.228]], 0.009, { sides: 4 }), K.woodDark));
  return g;
}

/**
 * A porcelain vase of flowers: a turned belly on a small foot, a painted blue band with gold
 * lines, two handles, and a loose bunch in it, one petal already fallen.
 */
export function vase() {
  const g = group();
  const N = 12;
  g.add(P(turned([[0, 0], [0.044, 0], [0.05, 0.008], [0.05, 0.016], [0.04, 0.03], [0.062, 0.06], [0.08, 0.1], [0.084, 0.135], [0.074, 0.175], [0.05, 0.208], [0.036, 0.228], [0.034, 0.248], [0.05, 0.266], [0.052, 0.272], [0.04, 0.272], [0.03, 0.25], [0, 0.25]], N), K.china));
  g.add(P(turned([[0.0445, 0.001], [0.052, 0.008], [0.052, 0.017], [0.0415, 0.031], [0.039, 0.03]], N), K.navy, 0, 0, 0, FLAT));
  g.add(P(turned([[0.072, 0.084], [0.0755, 0.085], [0.082, 0.1], [0.086, 0.135], [0.081, 0.155], [0.077, 0.156]], N), K.blue, 0, 0, 0, FLAT));
  g.add(P(turned([[0.069, 0.075], [0.0752, 0.08], [0.073, 0.085]], N), gilt(), 0, 0, 0, FLAT));
  g.add(P(turned([[0.078, 0.155], [0.0825, 0.16], [0.0755, 0.165]], N), gilt(), 0, 0, 0, FLAT));
  g.add(P(turned([[0.0365, 0.25], [0.0525, 0.2665], [0.0545, 0.2735], [0.04, 0.2745], [0.039, 0.272]], N), gilt(), 0, 0, 0, FLAT));
  g.add(cyl(0.031, 0.031, 0.003, N, '#2a9d4a', 0, 0.2515, 0, FLAT));
  const apothem = 0.0845 * Math.cos(Math.PI / N) + 0.0008;
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * TAU;
    if (i % 2) g.add(ball(0.006, gilt(), Math.sin(a) * (apothem + 0.001), 0.12, Math.cos(a) * (apothem + 0.001), FLAT, 5, 3));
    else g.add(box(0.017, 0.017, 0.003, K.china, Math.sin(a) * apothem, 0.12, Math.cos(a) * apothem, { r: [0, a, Math.PI / 4], noCast: true }));
  }
  for (const s of [-1, 1]) {
    g.add(P(bar([[s * 0.036, 0.236, 0], [s * 0.07, 0.247, 0], [s * 0.09, 0.225, 0], [s * 0.088, 0.19, 0], [s * 0.074, 0.166, 0]], 0.006, { sides: 5 }), K.navy));
    g.add(ball(0.009, gilt(), s * 0.074, 0.166, 0, FLAT, 6, 4));
  }

  // the bunch
  const STEM = '#2a9d4a';
  const stem = (x, y, z) => g.add(P(bar([[x * 0.1, 0.25, z * 0.1], [x * 0.55, 0.25 + (y - 0.25) * 0.6, z * 0.55], [x, y, z]], 0.0035, { sides: 3 }), STEM, 0, 0, 0, FLAT));
  // a tulip
  stem(-0.048, 0.36, 0.012);
  g.add(P(turned([[0, 0], [0.014, 0.003], [0.024, 0.02], [0.023, 0.038], [0.015, 0.052], [0, 0.04]], 6), K.red, -0.048, 0.356, 0.012, { r: [0.1, 0, 0.25] }));
  for (const [dx, dz] of [[0.012, 0], [-0.007, 0.011], [-0.007, -0.011]]) g.add(P(G.cone(0.011, 0.03, 4), K.red, -0.06 + dx, 0.398, 0.016 + dz, { r: [dz * 14, 0, 0.25 - dx * 14] }));
  // a daisy, turned to the front
  stem(0.05, 0.352, 0.034);
  const daisy = aim(group(0.052, 0.354, 0.036), [0.35, 0.7, 0.6]);
  daisy.add(cyl(0.034, 0.012, 0.012, 8, K.china, 0, 0.006, 0));
  daisy.add(ball(0.013, '#ffd23f', 0, 0.014, 0, null, 6, 4));
  g.add(daisy);
  // a rose, uppermost
  stem(0.004, 0.375, -0.022);
  g.add(P(G.dod(0.027), K.pink, 0.004, 0.384, -0.022));
  g.add(P(G.dod(0.016), K.rouge, 0.008, 0.398, -0.018, { r: [0.5, 0.4, 0] }));
  // a cornflower in front
  stem(-0.012, 0.33, 0.058);
  g.add(P(G.ico(0.022, 0), K.blue, -0.012, 0.336, 0.06));
  g.add(ball(0.009, K.violet, -0.012, 0.352, 0.066, FLAT, 5, 3));
  // two small ones at the sides
  stem(0.07, 0.318, -0.036);
  g.add(P(G.cone(0.016, 0.04, 5), K.orange, 0.072, 0.332, -0.037, { r: [-0.2, 0, -0.35] }));
  stem(-0.068, 0.322, -0.034);
  g.add(P(G.ico(0.017, 0), '#ffd23f', -0.07, 0.328, -0.035));
  // leaves hanging over the lip
  for (const [x, z, turn, droop] of [[0.045, 0.03, 0.9, -0.5], [-0.05, 0.022, -1.1, 0.55], [0.01, -0.05, 3, 0.4], [-0.02, 0.05, -0.2, 0.3]]) {
    g.add(P(G.sph(0.02, 6, 4), K.leaf, x, 0.285, z, { s: [0.55, 0.22, 1.9], r: [droop * 0.6, turn, 0] }));
  }
  g.add(P(G.sph(0.014, 6, 4), K.red, 0.066, 0.004, 0.052, { s: [1, 0.2, 0.7], r: [0, 0.6, 0] }));
  return g;
}
