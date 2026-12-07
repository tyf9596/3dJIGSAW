// Versailles, west of Paris (level 6). See docs/modelling.md.
//
// This file: the palace and its forecourt (face T), the Grand Canal and the Apollo fountain
// (face L), and the little scenes of both. Every kind starts with `va`. The palace and whatever
// belongs to one place on the map is built in the map's own directions (x east, z south), not
// front-to-+z: the scene places it unturned.
import * as THREE from 'three';
import { G, P, group, mat, glow, geo, frustum, turned, squareDome, bar, ridgeRoof, polySlab, TOP_Y, WATER_Y } from '../../kit.js';
import {
  live, ghost, fuse, personParts, SKIN, STILL, sinceOf, smooth, clamp01, easeOut, hump, dice, lerp, span, burst, burstPose, WATER_DROPS, flight,
} from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const K = {
  stone: '#fbe6a6', stoneShade: '#edcf86', stoneDark: '#cfae72', carved: '#fff6dc',
  brick: '#e9907a', brickShade: '#d47862',
  slate: '#5878b0', slateDark: '#40608f', lead: '#93a8c4',
  window: '#36507f', door: '#7a4a34', marble: '#fffaf0', black: '#3b3440', rouge: '#c9584a',
  gold: '#ffcb47', goldDeep: '#e9a820', bronze: '#3f8a72', bronzeDark: '#2c6a58',
  white: '#fffaf0', blue: '#2f5fc4', red: '#d8433a', green: '#1c8c4a', greenLight: '#3fb35e',
  gravel: '#f1e3c2', wood: '#8a5a3c', woodDark: '#5f3d2a', water: '#dff4ff',
};
const gold = () => glow(K.gold, '#ffab00', 0.5);
const candle = () => glow('#ffe7a3', '#ffb84d', 0.7);
const jetMat = () => mat('#f2fbff', { transparent: true, opacity: 0.82, depthWrite: false });

/** A box by its centre. */
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
/** A box standing on y. */
const blk = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y + h / 2, z, o);
/** A cylinder (or a cone frustum) standing on y. */
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y + h / 2, z, o);
/** A cone standing on y. */
const cone = (r, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cone(mm(r), mm(h), seg), c, x, y + h / 2, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
/** A seeded run of numbers in 0..1. */
const rng = (seed) => {
  let s = (Math.floor(seed * 9301 + 49297) % 233280 + 233280) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
};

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

/** The same parts moved to (x, y, z) and turned by `turn` about the upright axis, as one group. */
function put(parts, x = 0, y = 0, z = 0, turn = 0, s = 1) {
  const g = group(x, y, z, ...parts);
  g.rotation.y = turn;
  g.scale.setScalar(s);
  return g;
}

function tris(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * A wall front with real openings and nothing wasted on what is never seen: the face (in XY, `w`
 * wide about x = 0, from y = 0 up to `h`, at z = 0 looking toward +z), the reveals of its openings
 * and its top and end edges, going back `t`. No back: it is set before a dark core. Holes are
 * [x, y, width, height, kind]: 0 a square head, 1 a round arch of `arc` straight pieces on top,
 * 2 round (y its lowest point). `crown` is the top edge as [x, y] points from right to left.
 */
function front(w, h, t, holes = [], crown = null, arc = 3) {
  return geo(`vaFront|${w}|${h}|${t}|${JSON.stringify(holes)}|${JSON.stringify(crown)}|${arc}`, () => {
    const outline = [[-w / 2, 0], [w / 2, 0], [w / 2, h], ...(crown || []), [-w / 2, h]];
    const rings = holes.map(([x, y, wide, tall, kind]) => {
      const r = wide / 2;
      const pts = [];
      if (kind === 2) {
        const n = arc * 2;
        for (let i = 0; i < n; i++) pts.push([x + Math.cos((i / n) * TAU) * r, y + r + Math.sin((i / n) * TAU) * r]);
      } else {
        pts.push([x - r, y], [x - r, y + tall]);
        if (kind === 1) for (let i = 1; i < arc; i++) pts.push([x + Math.cos(Math.PI * (1 - i / arc)) * r, y + tall + Math.sin(Math.PI * (1 - i / arc)) * r]);
        pts.push([x + r, y + tall], [x + r, y]);
      }
      return pts;
    });
    const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    for (const ring of rings) s.holes.push(new THREE.Path(ring.map(([x, y]) => new THREE.Vector2(x, y))));
    const flat = new THREE.ShapeGeometry(s);
    const whole = flat.toNonIndexed();
    const out = Array.from(whole.attributes.position.array);
    flat.dispose();
    whole.dispose();
    /** The strip behind edge a-b, facing toward (inward) or away from the point (cx, cy). */
    const edge = (a, b, cx, cy, inward) => {
      const nx = -(b[1] - a[1]);
      const ny = b[0] - a[0];
      const toward = nx * (cx - (a[0] + b[0]) / 2) + ny * (cy - (a[1] + b[1]) / 2) > 0;
      const [p, q] = toward === inward ? [a, b] : [b, a];
      out.push(p[0], p[1], 0, q[0], q[1], 0, q[0], q[1], -t, p[0], p[1], 0, q[0], q[1], -t, p[0], p[1], -t);
    };
    for (const ring of rings) {
      const cx = ring.reduce((sum, p) => sum + p[0], 0) / ring.length;
      const cy = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
      // The underside of a head is never seen from above: left out.
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        if (p[1] + q[1] > cy * 2 && Math.abs(q[0] - p[0]) > 1e-6) return;
        edge(p, q, cx, cy, true);
      });
    }
    for (let i = 1; i < outline.length; i++) edge(outline[i], outline[(i + 1) % outline.length], 0, h * 0.4, false);
    return tris(out);
  });
}

/**
 * A prism: the outline ([x, y] points, counter-clockwise seen from +z, convex) at z = 0, going
 * back `d`. Front and sides only, and no side under its first edge (it stands on something).
 */
function prism(outline, d) {
  return geo(`vaPrism|${JSON.stringify(outline)}|${d}`, () => {
    const out = [];
    for (let i = 1; i < outline.length - 1; i++) out.push(outline[0][0], outline[0][1], 0, outline[i][0], outline[i][1], 0, outline[i + 1][0], outline[i + 1][1], 0);
    for (let i = 1; i < outline.length; i++) {
      const a = outline[i];
      const b = outline[(i + 1) % outline.length];
      out.push(a[0], a[1], 0, a[0], a[1], -d, b[0], b[1], -d, a[0], a[1], 0, b[0], b[1], -d, b[0], b[1], 0);
    }
    return tris(out);
  });
}

/** A flat pane `w` by `h` in XY about the origin, looking toward +z. */
const pane = (w, h) => geo(`vaPane|${w}|${h}`, () => tris([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0]));
/** A flat disc of `n` sides in XY about the origin, looking toward +z. */
const fan = (r, n) => geo(`vaFan|${r}|${n}`, () => {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const b = ((i + 1) / n) * TAU;
    out.push(0, 0, 0, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(b) * r, Math.sin(b) * r, 0);
  }
  return tris(out);
});

/** Flat squares of a chequered floor: every other one of nx by nz cells, lying at y = 0, tops only. */
function checker(nx, nz, cell) {
  return geo(`vaChecker|${nx}|${nz}|${cell}`, () => {
    const out = [];
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        if ((i + j) % 2) continue;
        const x = (i - nx / 2) * cell;
        const z = (j - nz / 2) * cell;
        out.push(x, 0, z, x, 0, z + cell, x + cell, 0, z + cell, x, 0, z, x + cell, 0, z + cell, x + cell, 0, z);
      }
    }
    return tris(out);
  });
}

/** Holes for `n` bays `pitch` apart about `shift`: one hole per bay for each row [y, width, height, kind]. */
const bays = (n, pitch, rows, shift = 0) => rows.flatMap(([y, wide, tall, kind]) => Array.from({ length: n },
  (_, i) => [mm(shift + (i - (n - 1) / 2) * pitch), y, wide, tall, kind]));

/**
 * A frame standing on a wall: its origin at (x, y, z) on the wall's face, its +z pointing out of
 * the wall (turn 0 looks south, RIGHT east, PI north, -RIGHT west), its x along the wall.
 */
function frame(g, x, y, z, turn) {
  const s = group(x, y, z);
  s.rotation.y = turn;
  g.add(s);
  return s;
}

/** A wall front set on a face of a block (see `frame`); returns the frame, for what hangs on that wall. */
function skin(g, x, z, turn, w, h, holes, color, { y = 0, t = 0.012, crown = null, arc = 3 } = {}) {
  const s = frame(g, x, y, z, turn);
  s.add(P(front(mm(w), mm(h), t, holes, crown, arc), color));
  return s;
}

/** The dark inside of a block, seen through its windows: a little smaller than the block. */
const core = (cx, cz, w, d, h, y = 0, c = K.window) => blk(w - 0.014, h, d - 0.014, c, cx, y, cz);
/** A band right round a block (a string course, a cornice), its underside at y. */
const belt = (cx, cz, w, d, y, c, h = 0.008, out = 0.006) => box(w + out * 2, h, d + out * 2, c, cx, y + h / 2, cz);

/** A gilded urn with its flame, `s` high, standing on y. */
const urn = (s, x, y, z, c = gold()) => P(turned([[0.2, 0], [0.13, 0.3], [0.36, 0.66], [0, 1]].map(([a, b]) => [mm(a * s), mm(b * s)]), 4), c, x, y, z, FLAT);
/** A pointed finial standing on y. */
const pin = (r, h, x, y, z, c = gold()) => cone(r, h, 4, c, x, y, z, { r: [0, Math.PI / 4, 0], noCast: true });
/** A small carved figure standing on y: a tapering body and a head, `h` high. */
const carved = (h, c, x, y, z, lean = 0) => [
  cyl(h * 0.1, h * 0.18, h * 0.76, 4, c, x, y, z, { r: [0, 0.6, lean], noCast: true }),
  box(h * 0.2, h * 0.22, h * 0.2, c, x - lean * h * 0.4, y + h * 0.87, z, FLAT),
];
/** A column of few faces standing on y. */
const shaft = (h, r, c, x, y, z, seg = 5) => [
  cyl(r * 0.82, r, h * 0.92, seg, c, x, y, z),
  blk(r * 2.7, h * 0.08, r * 2.7, c, x, y + h * 0.92, z, FLAT),
];
/** A gilded dormer for a frame: a little gabled house whose face is at z, with its window. */
const dormer = (x, y, z, w = 0.028, h = 0.03, c = gold()) => [
  P(prism([[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, mm(h + w * 0.45)], [-w / 2, h]].map(([a, b]) => [mm(a), mm(b)]), 0.06), c, x, y, z),
  P(pane(mm(w * 0.5), mm(h * 0.62)), K.window, x, y + h * 0.52, z + 0.0012, FLAT),
];
/** A round gilded roof window (an oeil-de-boeuf) for a frame, leaning back with the slope. */
const bullseye = (x, y, z) => [
  P(G.cyl(0.017, 0.017, 0.06, 6), gold(), x, y, z - 0.03, { r: [RIGHT, 0, 0], noCast: true }),
  P(fan(0.011, 6), K.window, x, y, z + 0.0012, FLAT),
];
/** Somebody small at a window or on a balcony: a body and a head, 0.07 tall, standing on y. */
const tiny = (body, head, x, y, z, hat = null) => [
  cyl(0.009, 0.014, 0.042, 5, body, x, y, z, FLAT),
  P(G.sph(0.014, 5, 3), head, x, y + 0.055, z, FLAT),
  ...(hat ? [cyl(0.016, 0.016, 0.006, 5, hat, x, y + 0.066, z, FLAT)] : []),
];
/** A chimney stack standing on y. */
const chimney = (x, y, z, h, turn = 0) => [
  blk(0.034, h, 0.02, K.brick, x, y, z, { r: [0, turn, 0] }),
  blk(0.04, 0.008, 0.026, K.stone, x, y + h, z, { r: [0, turn, 0], noCast: true }),
];
/** A steep roof with a gilded rim round its flat lead top. `cut` 'w' or 'e' leaves that end upright (it meets a wall). */
function mansard(cx, cz, w, d, y, h, { inx = 0.05, inz = 0.05, ox = 0, oz = 0, color = K.slate, rim = true } = {}) {
  const w1 = mm(w - inx * 2);
  const d1 = mm(d - inz * 2);
  const parts = [P(frustum(mm(w), mm(d), w1, d1, mm(h), ox, oz), color, cx, y, cz)];
  if (rim && Math.min(w1, d1) < 0.03) {
    // a ridge: a gilded crest along it
    parts.push(blk(Math.max(w1, 0.008), 0.012, Math.max(d1, 0.008), gold(), cx + ox, y + h - 0.002, cz + oz, FLAT));
  } else if (rim) {
    parts.push(blk(w1 + 0.008, 0.007, d1 + 0.008, gold(), cx + ox, y + h - 0.003, cz + oz, FLAT));
    parts.push(blk(Math.max(0.01, w1 - 0.012), 0.004, Math.max(0.01, d1 - 0.012), K.lead, cx + ox, y + h + 0.004, cz + oz, FLAT));
  }
  return parts;
}

// ---------------------------------------------------------------- the palace

/** What the forecourt scene needs to know of the palace, in the palace's own coordinates. */
const PALACE = {
  court: 0.03, // the marble court's floor above the ground
  steps: -0.2, // where its steps begin, coming from the east
  roof: [-0.775, 0.56, 0], // the middle of the flat top of the great roof
};

/**
 * The château, in the map's directions: a great U open to the east. The long garden front runs
 * north-south along the west side, its middle standing forward with the lit windows of the Hall
 * of Mirrors; from it two pairs of wings come east, stepping apart, round the marble court
 * (black and white, raised on steps, rose brick) and the royal court (stone, closed by two
 * pavilions with columns and pediments and a gilded railing between them); the chapel stands up
 * above the north range. Slate roofs with gilded rims, dormers, urns and finials.
 * Stands on the middle of the west panel: 1.9 square.
 */
export function vaPalace() {
  const g = group();
  const S = K.stone;
  const H = 0.3;
  const GF = [0.03, 0.03, 0.075, 0];
  const PN = [0.16, 0.03, 0.062, 1];
  const ARC = [0.028, 0.032, 0.066, 1];

  // ---- the garden block and the Hall of Mirrors
  g.add(core(-0.775, 0, 0.35, 0.72, 0.37));
  const west = skin(g, -0.95, 0, -RIGHT, 0.72, 0.37, bays(13, 0.052, [ARC, [0.16, 0.032, 0.085, 1], [0.305, 0.026, 0.032, 0]]), S);
  west.add(box(0.69, 0.125, 0.002, candle(), 0, 0.215, -0.005, FLAT));
  // Three porticos stand forward of it: columns on the piers of the arcade, figures above.
  for (const [x0, cols] of [[0, [-0.078, -0.026, 0.026, 0.078]], [-0.26, [-0.026, 0.026]], [0.26, [-0.026, 0.026]]]) {
    for (const dx of cols) {
      west.add(blk(0.018, 0.142, 0.024, K.stoneShade, x0 + dx, 0, 0.012));
      west.add(...shaft(0.142, 0.0085, K.carved, x0 + dx, 0.142, 0.014));
    }
    const wide = cols.length * 0.052 + 0.012;
    west.add(blk(wide, 0.02, 0.03, S, x0, 0.284, 0.013));
    if (cols.length > 2) cols.forEach((dx, i) => west.add(...carved(0.05, K.carved, x0 + dx, 0.304, 0.014, (i % 2 ? 1 : -1) * 0.12)));
    else west.add(urn(0.05, x0, 0.304, 0.014));
  }
  for (const sz of [-1, 1]) {
    skin(g, -0.905, sz * 0.36, sz > 0 ? 0 : Math.PI, 0.09, 0.37, bays(1, 0.05, [ARC, [0.16, 0.032, 0.085, 1], [0.305, 0.026, 0.032, 0]]), S);
  }
  g.add(belt(-0.775, 0, 0.35, 0.72, 0.142, K.stoneShade));
  g.add(belt(-0.775, 0, 0.35, 0.72, 0.355, K.stoneShade, 0.015, 0.01));
  g.add(blk(0.012, 0.02, 0.72, S, -0.948, 0.37, 0));
  for (let i = 0; i < 4; i++) g.add(urn(0.045, -0.948, 0.39, (i - 1.5) * 0.19));
  g.add(...mansard(-0.775, 0, 0.33, 0.7, 0.37, 0.19, { inx: 0.115, inz: 0.11 }));
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) g.add(pin(0.012, 0.05, -0.775 + sx * 0.046, 0.56, sz * 0.236));
  // The foot of the sun machine of the little scene, in the middle of the leads.
  g.add(cyl(0.028, 0.036, 0.016, 8, gold(), PALACE.roof[0], 0.567, 0, FLAT));
  for (const [z, h] of [[-0.2, 0.09], [0.17, 0.11], [0.29, 0.07]]) g.add(...chimney(-0.875, 0.43, z, h));

  // ---- the marble court: its floor, its steps, the back wall with the clock and the King's balcony
  g.add(blk(0.36, PALACE.court, 0.3, K.marble, -0.42, 0, 0));
  g.add(P(checker(12, 10, 0.03), K.black, -0.42, PALACE.court + 0.0008, 0, FLAT));
  g.add(blk(0.02, 0.02, 0.3, K.carved, -0.23, 0, 0));
  g.add(blk(0.02, 0.01, 0.34, K.carved, -0.21, 0, 0));
  const CT = PALACE.court;
  for (const sx of [-1, 1]) {
    skin(g, -0.6, -sx * 0.1175, RIGHT, 0.065, 0.34, bays(1, 0.05, [[0.012, 0.03, 0.075, 0], [0.135, 0.03, 0.062, 1], [0.262, 0.024, 0, 2]], sx * -0.0075), K.brick, { y: CT, arc: 4 });
  }
  const back = skin(g, -0.592, 0, RIGHT, 0.17, 0.34, bays(3, 0.055, [[0.012, 0.03, 0.078, 1], [0.135, 0.032, 0.066, 1]]), K.carved,
    { y: CT, crown: [[0.05, 0.34], [0.05, 0.39], [0, 0.425], [-0.05, 0.39], [-0.05, 0.34]] });
  back.add(blk(0.096, 0.05, 0.012, K.carved, 0, 0.338, -0.007));
  back.add(P(G.cyl(0.03, 0.03, 0.006, 12), gold(), 0, 0.372, 0.003, { r: [RIGHT, 0, 0], noCast: true }));
  back.add(P(G.cyl(0.022, 0.022, 0.008, 12), K.blue, 0, 0.372, 0.004, { r: [RIGHT, 0, 0], noCast: true }));
  back.add(box(0.004, 0.02, 0.003, gold(), 0, 0.38, 0.009, FLAT));
  back.add(box(0.004, 0.014, 0.003, gold(), 0.005, 0.37, 0.009, { r: [0, 0, 1.9], noCast: true }));
  for (const sx of [-1, 1]) back.add(...carved(0.04, K.marble, sx * 0.066, 0.34, -0.002, sx * 0.5));
  back.add(pin(0.008, 0.03, 0, 0.425, -0.004));
  // the balcony on its pairs of red marble columns, the King out on it
  for (const x of [-0.078, -0.03, 0.03, 0.078]) back.add(...shaft(0.118, 0.007, K.rouge, x, 0, 0.026));
  back.add(blk(0.19, 0.01, 0.04, K.carved, 0, 0.118, 0.016));
  back.add(box(0.19, 0.02, 0.003, gold(), 0, 0.14, 0.034, FLAT));
  for (const sx of [-1, 1]) back.add(box(0.003, 0.02, 0.036, gold(), sx * 0.0935, 0.14, 0.017, FLAT));
  back.add(...tiny('#3f6fd0', SKIN[0], 0.012, 0.128, 0.018, K.gold), ...tiny('#e9a8c8', SKIN[0], -0.03, 0.128, 0.016));

  // ---- the wings, north and south
  for (const sz of [-1, 1]) {
    const inward = sz > 0 ? Math.PI : 0;
    const outward = sz > 0 ? 0 : Math.PI;

    // round the marble court: rose brick and stone, gilded dormers
    g.add(core(-0.42, sz * 0.245, 0.36, 0.19, H));
    const inner = skin(g, -0.42, sz * 0.15, inward, 0.36, 0.27, bays(6, 0.056, [[0.012, 0.03, 0.075, 0], [0.135, 0.03, 0.062, 1]]), K.brick, { y: CT });
    for (let i = 0; i <= 6; i += 2) inner.add(blk(0.01, 0.27, 0.005, K.carved, (i - 3) * 0.056, 0, 0.002, FLAT));
    inner.add(box(0.36, 0.008, 0.008, K.carved, 0, 0.122, 0.003, FLAT));
    inner.add(box(0.36, 0.014, 0.012, K.carved, 0, 0.263, 0.004, FLAT));
    for (let i = 0; i < 6; i++) inner.add(...dormer((i - 2.5) * 0.056, 0.272, -0.006));
    // a gilded balcony half-way along, with someone out on it who has seen the coach
    const bx = sz * 0.028;
    inner.add(box(0.07, 0.006, 0.02, K.carved, bx, 0.126, 0.012, FLAT));
    inner.add(box(0.07, 0.018, 0.003, gold(), bx, 0.138, 0.021, FLAT));
    inner.add(...tiny(sz > 0 ? '#7fc8a0' : '#f0b24a', SKIN[sz > 0 ? 1 : 2], bx, 0.129, 0.012));
    const end = skin(g, -0.24, sz * 0.245, RIGHT, 0.19, H, bays(3, 0.055, [GF, PN]), K.brick);
    for (const x of [-0.09, 0.09]) end.add(blk(0.012, H, 0.005, K.carved, x, 0, 0.002, FLAT));
    end.add(box(0.19, 0.008, 0.008, K.carved, 0, 0.146, 0.003, FLAT));
    end.add(box(0.19, 0.014, 0.012, K.carved, 0, 0.293, 0.004, FLAT));
    end.add(box(0.075, 0.006, 0.02, K.carved, 0, 0.15, 0.012, FLAT));
    end.add(box(0.075, 0.018, 0.003, gold(), 0, 0.162, 0.021, FLAT));
    end.add(...dormer(-0.045, 0.302, -0.006), ...dormer(0.045, 0.302, -0.006));
    g.add(...mansard(-0.42, sz * 0.245, 0.36, 0.19, H, 0.17, { inx: 0.035, inz: 0.089, ox: -0.035 }));
    for (const x of [-0.27, -0.4, -0.53]) g.add(pin(0.008, 0.035, x, H + 0.178, sz * 0.245));

    // round the royal court: a long stone range, its roof one height with its neighbour's
    g.add(core(-0.21, sz * 0.45, 0.82, 0.22, H));
    const royal = skin(g, -0.02, sz * 0.34, inward, 0.44, H, bays(7, 0.06, [GF, PN]), S);
    royal.add(box(0.44, 0.008, 0.008, K.stoneShade, 0, 0.146, 0.003, FLAT));
    royal.add(box(0.44, 0.014, 0.012, K.stoneShade, 0, 0.293, 0.004, FLAT));
    for (let i = 0; i < 7; i++) royal.add(...(i % 2 ? bullseye((i - 3) * 0.06, 0.325, -0.008) : dormer((i - 3) * 0.06, 0.302, -0.006)));
    // a door in the middle, under a little gilded canopy
    royal.add(box(0.05, 0.006, 0.022, gold(), 0, 0.118, 0.012, FLAT));
    for (const x of [-0.022, 0.022]) royal.add(box(0.004, 0.118, 0.004, gold(), x, 0.059, 0.02, FLAT));
    if (sz > 0) {
      const south = skin(g, -0.21, 0.56, 0, 0.82, H, bays(13, 0.06, [GF, PN]), S);
      south.add(box(0.83, 0.008, 0.008, K.stoneShade, 0, 0.146, 0.003, FLAT));
      south.add(box(0.83, 0.014, 0.012, K.stoneShade, 0, 0.293, 0.004, FLAT));
      for (let i = 0; i < 6; i++) south.add(...(i % 2 ? dormer((i - 2.5) * 0.12, 0.302, -0.006, 0.034, 0.034) : bullseye((i - 2.5) * 0.12, 0.325, -0.008)));
      // the long balcony of the Queen's rooms
      south.add(box(0.2, 0.006, 0.02, K.carved, -0.06, 0.15, 0.012, FLAT));
      south.add(box(0.2, 0.018, 0.003, gold(), -0.06, 0.162, 0.021, FLAT));
      south.add(P(prism([[-0.11, 0], [0.11, 0], [0, 0.05]], 0.02), K.carved, -0.06, 0.3, 0.012));
      south.add(P(fan(0.012, 8), gold(), -0.06, 0.318, 0.0135, FLAT));
      for (const x of [-0.165, 0.045]) south.add(blk(0.014, H, 0.008, K.carved, x, 0, 0.003, FLAT));
      south.add(...tiny('#c9a0e8', SKIN[0], -0.09, 0.153, 0.012, K.white));
    } else {
      const north = skin(g, -0.45, -0.56, Math.PI, 0.34, H, bays(3, 0.1, [PN]), S);
      north.add(box(0.34, 0.008, 0.008, K.stoneShade, 0, 0.146, 0.003, FLAT));
    }
    g.add(...mansard(-0.21, sz * 0.45, 0.82, 0.22, H, 0.18, { inx: 0, inz: 0.104 }));
    for (let i = 0; i < 4; i++) g.add(pin(0.008, 0.03 + (i % 2) * 0.012, -0.5 + i * 0.2, H + 0.188, sz * 0.45));
    for (const [x, h] of sz > 0 ? [[-0.5, 0.08], [-0.2, 0.1], [0.06, 0.07]] : [[-0.52, 0.1], [-0.4, 0.07]]) g.add(...chimney(x, H + 0.08, sz * 0.5, h + 0.03, RIGHT));

    // the pavilion that ends it: columns on a rusticated foot, a pediment with a gilded sun
    g.add(core(0.28, sz * 0.45, 0.16, 0.26, 0.34));
    const face = skin(g, 0.36, sz * 0.45, RIGHT, 0.26, 0.34, bays(3, 0.07, [[0.025, 0.034, 0.07, 1], [0.165, 0.032, 0.085, 0]]), K.carved, { crown: [[0, 0.41]] });
    for (const x of [-0.105, -0.035, 0.035, 0.105]) {
      face.add(blk(0.022, 0.142, 0.022, K.stoneShade, x, 0, 0.011));
      face.add(...shaft(0.158, 0.009, K.carved, x, 0.142, 0.012));
    }
    face.add(blk(0.25, 0.012, 0.03, K.stoneShade, 0, 0.142, 0.012, FLAT));
    face.add(blk(0.262, 0.022, 0.03, S, 0, 0.3, 0.012));
    face.add(P(prism([[-0.135, 0], [0.135, 0], [0, 0.07]], 0.03), K.carved, 0, 0.322, 0.027));
    face.add(P(G.cyl(0.017, 0.017, 0.006, 10), gold(), 0, 0.346, 0.029, { r: [RIGHT, 0, 0], noCast: true }));
    face.add(pin(0.009, 0.04, 0, 0.392, 0.012));
    for (const sx of [-1, 1]) face.add(urn(0.04, sx * 0.124, 0.322, 0.012));
    for (const [z, turn] of [[0.32, inward], [0.58, outward]]) {
      const side = skin(g, 0.28, sz * z, turn, 0.16, 0.34, bays(2, 0.07, [[0.025, 0.034, 0.07, 1], [0.165, 0.032, 0.085, 0]]), K.carved);
      side.add(box(0.16, 0.01, 0.008, K.stoneShade, 0, 0.147, 0.003, FLAT));
      side.add(box(0.16, 0.02, 0.012, S, 0, 0.33, 0.004, FLAT));
    }
    for (const z of [0.33, 0.57]) g.add(blk(0.02, 0.34, 0.02, K.carved, 0.21, 0, sz * z));
    g.add(P(squareDome(0.16, 0.26, [[1, 0], [0.92, 0.07], [0.62, 0.15], [0.5, 0.2], [0, 0.2]]), K.slate, 0.28, 0.34, sz * 0.45));
    g.add(blk(0.088, 0.007, 0.138, gold(), 0.28, 0.537, sz * 0.45, FLAT));
    g.add(urn(0.07, 0.28, 0.544, sz * 0.45));

    // the long garden wing
    g.add(core(-0.74, sz * 0.655, 0.24, 0.59, H));
    const garden = skin(g, -0.86, sz * 0.655, -RIGHT, 0.59, H, bays(9, 0.062, [ARC, PN]), S);
    garden.add(box(0.59, 0.01, 0.01, K.stoneShade, 0, 0.142, 0.004, FLAT));
    garden.add(blk(0.59, 0.022, 0.01, S, 0, H, -0.002, FLAT));
    for (let i = 0; i < 4; i++) garden.add(...(i % 2 ? carved(0.045, K.carved, sz * (i - 1.5) * 0.15, H + 0.022, -0.002, 0.1) : [urn(0.04, sz * (i - 1.5) * 0.15, H + 0.022, -0.002, K.carved)]));
    const east = skin(g, -0.62, sz * 0.755, RIGHT, 0.39, H, bays(sz > 0 ? 6 : 4, sz > 0 ? 0.062 : 0.09, [GF, PN]), S);
    east.add(box(0.39, 0.008, 0.008, K.stoneShade, 0, 0.146, 0.003, FLAT));
    for (let i = 0; i < 3; i++) east.add(...dormer((i - 1) * 0.124 + sz * 0.02, 0.302, -0.006));
    const tip = skin(g, -0.74, sz * 0.95, outward, 0.24, H, bays(3, 0.07, [GF, PN]), S);
    tip.add(box(0.24, 0.008, 0.008, K.stoneShade, 0, 0.146, 0.003, FLAT));
    g.add(belt(-0.74, sz * 0.655, 0.24, 0.59, H - 0.012, K.stoneShade, 0.012, 0.008));
    if (sz > 0) {
      g.add(...mansard(-0.74, 0.655, 0.24, 0.59, H, 0.16, { inx: 0.114, inz: 0.05, oz: -0.05 }));
      g.add(pin(0.01, 0.045, -0.74, H + 0.168, 0.84), pin(0.008, 0.03, -0.74, H + 0.168, 0.62));
      g.add(...chimney(-0.7, H + 0.06, 0.5, 0.11, RIGHT));
    } else {
      // The north wing ends in the opera house: a higher roof with a bell-shaped top.
      g.add(...mansard(-0.74, -0.59, 0.24, 0.46, H, 0.16, { inx: 0.114, inz: 0 }));
      g.add(blk(0.25, 0.05, 0.14, S, -0.74, H, -0.885));
      g.add(P(squareDome(0.25, 0.14, [[1, 0], [0.94, 0.06], [0.6, 0.13], [0.3, 0.16], [0.24, 0.21], [0, 0.21]]), K.slate, -0.74, H + 0.05, -0.885));
      g.add(urn(0.06, -0.74, H + 0.26, -0.885));
      g.add(...chimney(-0.7, H + 0.06, -0.52, 0.1, RIGHT));
    }
  }

  // ---- the gilded railing of the royal court, between the pavilions, open in the middle
  for (const sz of [-1, 1]) {
    g.add(blk(0.014, 0.018, 0.22, K.stoneShade, 0.33, 0, sz * 0.21));
    g.add(box(0.005, 0.005, 0.2, gold(), 0.33, 0.1, sz * 0.21, FLAT));
    for (let i = 0; i < 9; i++) {
      const z = sz * (0.125 + i * 0.022);
      g.add(box(0.004, i % 4 === 0 ? 0.11 : 0.09, 0.004, gold(), 0.33, i % 4 === 0 ? 0.073 : 0.063, z, FLAT));
      if (i % 4 === 0) g.add(pin(0.006, 0.02, 0.33, 0.128, z));
    }
    g.add(blk(0.03, 0.15, 0.03, K.carved, 0.33, 0, sz * 0.105));
    g.add(blk(0.038, 0.008, 0.038, K.stoneShade, 0.33, 0.15, sz * 0.105, FLAT));
    g.add(P(G.tor(0.012, 0.004, 4, 8), gold(), 0.33, 0.176, sz * 0.105, { r: [0, RIGHT, 0], noCast: true }));
    g.add(pin(0.008, 0.03, 0.33, 0.158, sz * 0.105));
  }

  // ---- the chapel: taller than everything, buttresses, a steep roof with a gilded crest and lantern
  const CH = 0.5;
  const TALL = [0.275, 0.038, 0.15, 1];
  const LOW = [0.045, 0.032, 0.11, 1];
  g.add(core(-0.07, -0.68, 0.42, 0.24, CH));
  const cn = skin(g, -0.07, -0.8, Math.PI, 0.42, CH, bays(5, 0.08, [LOW, TALL]), K.carved);
  cn.add(box(0.42, 0.01, 0.01, K.stoneShade, 0, 0.215, 0.004, FLAT));
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.08;
    cn.add(blk(0.018, 0.4, 0.03, K.carved, x, 0, 0.012));
    cn.add(blk(0.022, 0.012, 0.036, K.stoneShade, x, 0.215, 0.014, FLAT));
    cn.add(...carved(0.055, K.marble, x, CH + 0.02, 0.004, (i % 2 ? 1 : -1) * 0.1));
  }
  cn.add(blk(0.43, 0.02, 0.012, K.stoneShade, 0, CH, 0, FLAT));
  const cs = skin(g, -0.07, -0.56, 0, 0.42, 0.26, bays(5, 0.08, [[0.035, 0.038, 0.15, 1]]), K.carved, { y: 0.24 });
  cs.add(blk(0.43, 0.02, 0.012, K.stoneShade, 0, 0.26, 0, FLAT));
  for (let i = 0; i < 6; i++) cs.add(i % 2 ? urn(0.045, (i - 2.5) * 0.08, 0.28, 0.002) : pin(0.009, 0.045, (i - 2.5) * 0.08, 0.28, 0.002));
  const cw = skin(g, -0.28, -0.68, -RIGHT, 0.24, CH, [[0, 0.06, 0.05, 0.2, 1], [0, 0.36, 0.06, 0, 2]], K.carved, { crown: [[0, CH + 0.27]], arc: 4 });
  cw.add(box(0.24, 0.01, 0.01, K.stoneShade, 0, 0.3, 0.004, FLAT));
  // the apse, four-sided, toward the town
  const AX = 0.14;
  const AZ = -0.68;
  const AR = 0.12;
  g.add(cyl(AR - 0.008, AR - 0.008, CH, 4, K.window, AX, 0, AZ, { r: [0, Math.PI / 4, 0] }));
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) / 4) * Math.PI;
    const reach = AR * Math.cos(Math.PI / 8);
    const wide = mm(2 * AR * Math.sin(Math.PI / 8));
    const f = skin(g, AX + Math.sin(a) * reach, AZ + Math.cos(a) * reach, a, wide, CH, [LOW, TALL].map(([y, w, h, k]) => [0, y, w, h, k]), K.carved);
    f.add(box(wide, 0.01, 0.01, K.stoneShade, 0, 0.215, 0.004, FLAT));
    f.add(blk(wide + 0.006, 0.02, 0.012, K.stoneShade, 0, CH, 0, FLAT));
  }
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * Math.PI;
    const spoke = frame(g, AX + Math.sin(a) * AR, 0, AZ + Math.cos(a) * AR, a);
    spoke.add(blk(0.018, 0.4, 0.03, K.carved, 0, 0, 0.008));
    spoke.add(i % 2 ? urn(0.05, 0, CH + 0.02, 0) : pin(0.01, 0.05, 0, CH + 0.02, 0));
  }
  g.add(P(ridgeRoof(0.26, 0.43, 0.27), K.slate, -0.07, CH + 0.02, AZ, { r: [0, RIGHT, 0] }));
  g.add(P(G.cyl(0.002, 0.134, 0.27, 6, Math.PI), K.slate, AX, CH + 0.02 + 0.135, AZ));
  g.add(box(0.43, 0.014, 0.008, gold(), -0.07, CH + 0.297, AZ, FLAT));
  for (let i = 0; i < 5; i++) g.add(pin(0.007, 0.03 + (i % 2) * 0.012, -0.25 + i * 0.07, CH + 0.3, AZ));
  // the lantern, toward the apse
  g.add(cyl(0.026, 0.034, 0.03, 6, gold(), 0.09, CH + 0.27, AZ));
  g.add(cyl(0.016, 0.016, 0.06, 6, candle(), 0.09, CH + 0.3, AZ, FLAT));
  for (let i = 0; i < 6; i++) g.add(box(0.004, 0.06, 0.004, gold(), 0.09 + Math.sin(i * TAU / 6) * 0.019, CH + 0.33, AZ + Math.cos(i * TAU / 6) * 0.019, FLAT));
  g.add(cone(0.03, 0.08, 6, gold(), 0.09, CH + 0.36, AZ));
  g.add(ball(0.009, gold(), 0.09, CH + 0.447, AZ, FLAT));
  g.add(box(0.005, 0.034, 0.005, gold(), 0.09, CH + 0.47, AZ, FLAT));
  g.add(box(0.005, 0.005, 0.02, gold(), 0.09, CH + 0.474, AZ, FLAT));

  // ---- the royal standard over the south pavilion: white, with a gold fringe
  g.add(cyl(0.003, 0.004, 0.2, 5, K.carved, 0.28, 0.58, 0.45, FLAT));
  const flag = live(group(0.28, 0.75, 0.45));
  flag.add(box(0.09, 0.05, 0.004, K.white, 0.047, 0, 0, FLAT));
  flag.add(box(0.09, 0.008, 0.005, gold(), 0.047, -0.027, 0, FLAT));
  flag.add(box(0.012, 0.012, 0.006, gold(), 0.047, 0.004, 0, { r: [0, 0, Math.PI / 4], noCast: true }));
  g.add(flag);
  g.userData.tick = (env, ph) => {
    flag.rotation.y = 0.5 + Math.sin(env.t * 1.3 + ph) * 0.35;
    flag.rotation.z = Math.sin(env.t * 3.1 + ph) * 0.05;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- horses and people

/** A flat star of `n` rays in XY about the origin (tips at r1, hollows at r0), looking toward +z. */
const star = (r0, r1, n) => geo(`vaStar|${r0}|${r1}|${n}`, () => {
  const out = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU;
    const b = ((i + 1) / (n * 2)) * TAU;
    const ra = i % 2 ? r0 : r1;
    const rb = i % 2 ? r1 : r0;
    out.push(0, 0, 0, Math.cos(a) * ra, Math.sin(a) * ra, 0, Math.cos(b) * rb, Math.sin(b) * rb, 0);
  }
  return tris(out);
});
/** A gilded sun seen from both sides, standing in the plane across X. */
const sunDisc = (r, n, x, y, z, c = gold()) => [1, -1].map((s) => P(star(mm(r * 0.62), mm(r), n), c, x + s * 0.002, y, z, { r: [0, s * RIGHT, 0], noCast: true }));

const LEGS = {
  stand: [0, 0.06, 0, -0.06],
  walk: [0.75, -0.15, -0.3, 0.2],
  trot: [0.7, -0.35, -0.5, 0.45],
  leap: [1.1, 0.9, -0.5, -0.7],
};
/**
 * A horse, nose toward +X, standing on y = 0: 0.12 long, 0.13 to the ears. `pose` sets its legs
 * (near fore, off fore, near hind, off hind); `tack` a harness colour, `plume` a feather on its head.
 */
function horseParts(coat, { mane = coat, pose = 'stand', tack = null, plume = null, tail = mane } = {}) {
  const [a, b, c, d] = LEGS[pose];
  const leg = (x, z, t) => box(0.009, 0.052, 0.009, coat, x + Math.sin(t) * 0.026, 0.052 - Math.cos(t) * 0.026, z, { r: [0, 0, t] });
  const parts = [
    box(0.076, 0.033, 0.03, coat, 0, 0.068, 0),
    box(0.022, 0.05, 0.02, coat, 0.04, 0.097, 0, { r: [0, 0, -0.55] }),
    box(0.037, 0.018, 0.016, coat, 0.064, 0.118, 0, { r: [0, 0, -0.55] }),
    box(0.005, 0.011, 0.004, coat, 0.05, 0.133, 0.006, FLAT), box(0.005, 0.011, 0.004, coat, 0.05, 0.133, -0.006, FLAT),
    box(0.007, 0.046, 0.009, mane, 0.03, 0.104, 0, { r: [0, 0, -0.55], noCast: true }),
    box(0.009, 0.044, 0.009, tail, -0.046, 0.062, 0, { r: [0, 0, -0.35], noCast: true }),
    leg(0.03, 0.01, a), leg(0.03, -0.01, b), leg(-0.03, 0.01, c), leg(-0.03, -0.01, d),
  ];
  if (tack) parts.push(box(0.014, 0.037, 0.034, tack, 0.012, 0.068, 0, FLAT), box(0.024, 0.005, 0.02, tack, 0.058, 0.113, 0, { r: [0, 0, -0.55], noCast: true }));
  if (plume) parts.push(box(0.006, 0.026, 0.006, plume, 0.05, 0.148, 0, { r: [0, 0, 0.25], noCast: true }));
  return parts;
}

/** A gentleman of the court, 0.16 tall, facing +z: a coat with skirts, a white wig, a three-cornered hat. */
function sirParts(coat, { head = SKIN[0], hat = K.black, wig = K.white, trim = K.gold, legs = K.white, x = 0, y = 0, z = 0 } = {}) {
  const parts = [
    cyl(0.012, 0.014, 0.03, 5, legs, x, y, z),
    cyl(0.019, 0.034, 0.066, 6, coat, x, y + 0.028, z),
    box(0.007, 0.05, 0.004, trim, x, y + 0.064, z + 0.024, { r: [0.16, 0, 0], noCast: true }),
    ball(0.028, head, x, y + 0.118, z, null, 7, 5),
    P(G.sph(0.03, 6, 4), wig, x, y + 0.12, z - 0.009, { s: [1.04, 0.95, 0.86], noCast: true }),
  ];
  if (hat) parts.push(cyl(0.041, 0.041, 0.007, 3, hat, x, y + 0.143, z, FLAT), cyl(0.017, 0.02, 0.014, 5, hat, x, y + 0.148, z, FLAT));
  return parts;
}

/** A lady of the court, facing +z: a wide skirt, a tall white wig with a bow; a parasol if wanted. */
function ladyParts(dress, { head = SKIN[0], wig = K.white, trim = K.gold, parasol = null, x = 0, y = 0, z = 0 } = {}) {
  const parts = [
    cyl(0.017, 0.052, 0.074, 8, dress, x, y, z),
    box(0.105, 0.012, 0.03, trim, x, y + 0.012, z, FLAT),
    cyl(0.017, 0.014, 0.03, 6, dress, x, y + 0.074, z),
    ball(0.026, head, x, y + 0.118, z, null, 7, 5),
    P(G.sph(0.024, 6, 4), wig, x, y + 0.146, z - 0.004, { s: [1, 1.4, 1], noCast: true }),
    box(0.014, 0.008, 0.008, trim, x + 0.008, y + 0.172, z + 0.012, FLAT),
  ];
  if (parasol) {
    parts.push(beam([x + 0.03, y + 0.08, z + 0.01], [x + 0.05, y + 0.215, z - 0.012], 0.004, K.wood, FLAT));
    parts.push(P(G.cone(0.058, 0.03, 7), parasol, x + 0.051, y + 0.218, z - 0.013, { r: [-0.16, 0, -0.15] }));
  }
  return parts;
}

/** A child, 0.1 tall. */
const childParts = (coat, head = SKIN[0], x = 0, y = 0, z = 0) => [
  cyl(0.013, 0.022, 0.056, 5, coat, x, y, z),
  ball(0.022, head, x, y + 0.074, z, null, 6, 4),
];

/** A soldier of the guard, facing +z: blue coat, red facings, white belts, a black hat with a white edge. */
function guardParts({ x = 0, y = 0, z = 0, head = SKIN[0] } = {}) {
  return [
    cyl(0.012, 0.014, 0.034, 5, K.white, x, y, z),
    cyl(0.02, 0.03, 0.062, 6, K.blue, x, y + 0.032, z),
    box(0.044, 0.008, 0.044, K.red, x, y + 0.036, z, FLAT),
    box(0.006, 0.058, 0.004, K.white, x - 0.006, y + 0.066, z + 0.022, { r: [0.12, 0, 0.45], noCast: true }),
    box(0.006, 0.058, 0.004, K.white, x + 0.006, y + 0.066, z + 0.022, { r: [0.12, 0, -0.45], noCast: true }),
    ball(0.027, head, x, y + 0.118, z, null, 7, 5),
    cyl(0.041, 0.041, 0.006, 3, K.white, x, y + 0.141, z, FLAT),
    cyl(0.037, 0.037, 0.008, 3, K.black, x, y + 0.144, z, FLAT),
    cyl(0.017, 0.02, 0.014, 5, K.black, x, y + 0.15, z, FLAT),
  ];
}
/** His musket, held upright at the origin: the butt down. */
const musketParts = () => [
  box(0.007, 0.12, 0.007, K.woodDark, 0, 0.06, 0, FLAT),
  box(0.004, 0.05, 0.004, '#c9d2de', 0, 0.143, 0, FLAT),
];

/** A footman in the King's livery, facing +z: bare-headed, white wig. */
const footmanParts = (x = 0, y = 0, z = 0, head = SKIN[0]) => [
  ...sirParts(K.blue, { head, hat: null, trim: K.red, x, y, z }),
  box(0.046, 0.007, 0.046, K.red, x, y + 0.03, z, FLAT),
];

// ---------------------------------------------------------------- the gate of honour

/** When the gate swings open, in seconds after the face is finished. */
const GATE = { from: 0.3, to: 1.7, half: 0.11 };

/** What stands on a pier of the railing: six things, no two piers alike. */
function topping(kind, y) {
  switch (kind % 6) {
    case 0: return [urn(0.07, 0, y, 0)];
    case 1: return [
      ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => box(0.004, 0.04, 0.004, gold(), a * 0.014, y + 0.02, b * 0.014, FLAT)),
      blk(0.02, 0.03, 0.02, candle(), 0, y + 0.004, 0, FLAT),
      cone(0.028, 0.03, 4, gold(), 0, y + 0.04, 0, { r: [0, Math.PI / 4, 0], noCast: true }),
    ];
    case 2: return [...carved(0.07, K.marble, 0, y, 0, 0.12), P(G.tor(0.012, 0.004, 3, 6), gold(), 0.012, y + 0.05, 0.012, FLAT)];
    case 3: return [P(G.tor(0.016, 0.006, 4, 8), K.stoneShade, 0, y + 0.006, 0, { r: [RIGHT, 0, 0], noCast: true }), ball(0.02, gold(), 0, y + 0.028, 0, FLAT, 6, 4)];
    case 4: return [
      P(G.dome(0.02, 6, 3), K.carved, 0, y, 0),
      box(0.005, 0.03, 0.012, gold(), 0, y + 0.03, -0.004, { r: [-0.4, 0, 0], noCast: true }),
      beam([-0.022, y + 0.004, 0.01], [0.022, y + 0.05, -0.01], 0.004, gold(), FLAT), beam([0.022, y + 0.004, 0.01], [-0.022, y + 0.05, -0.01], 0.004, gold(), FLAT),
    ];
    default: return [
      box(0.02, 0.022, 0.04, K.carved, 0, y + 0.011, 0), box(0.018, 0.02, 0.016, K.carved, 0, y + 0.028, 0.02),
      box(0.024, 0.024, 0.01, gold(), 0, y + 0.028, 0.011, FLAT), box(0.005, 0.005, 0.03, K.carved, 0.008, y + 0.004, -0.03, { r: [0, 0.5, 0], noCast: true }),
    ];
  }
}

/**
 * The gilded gate and its railing, right across the forecourt along Z (it looks east): two great
 * piers with crowns, an arch of gilded iron with a sun over the way in, two leaves that swing
 * inward when the face is finished, and either side a railing of spears between piers that each
 * carry something else.
 */
export function vaGate({ half = 0.95 } = {}) {
  const g = group();
  const H = 0.32;
  for (const sz of [-1, 1]) {
    const z = sz * 0.137;
    g.add(blk(0.064, 0.02, 0.064, K.stoneShade, 0, 0, z), blk(0.05, H - 0.02, 0.05, K.carved, 0, 0.02, z), blk(0.064, 0.012, 0.064, K.stoneShade, 0, H, z));
    g.add(P(pane(0.03, 0.2), gold(), 0.0256, 0.17, z, { r: [0, RIGHT, 0], noCast: true }));
    // a crown on a cushion
    g.add(blk(0.04, 0.012, 0.04, K.red, 0, H + 0.012, z, FLAT), cyl(0.021, 0.017, 0.016, 6, gold(), 0, H + 0.024, z, FLAT));
    for (let i = 0; i < 4; i++) {
      const hoop = [[Math.sin(i * RIGHT) * 0.019, 0.04, Math.cos(i * RIGHT) * 0.019], [Math.sin(i * RIGHT) * 0.016, 0.058, Math.cos(i * RIGHT) * 0.016], [0, 0.066, 0]].map((p) => p.map(mm));
      g.add(P(bar(hoop, 0.003, { sides: 3, seg: 4 }), gold(), 0, H, z, FLAT));
    }
    g.add(ball(0.007, gold(), 0, H + 0.07, z, FLAT));
  }
  // the overthrow
  g.add(P(bar([[0, H + 0.006, -0.12], [0, H + 0.05, -0.075], [0, H + 0.062, 0], [0, H + 0.05, 0.075], [0, H + 0.006, 0.12]], 0.005, { sides: 4, seg: 12 }), gold(), 0, 0, 0, FLAT));
  g.add(P(bar([[0, H + 0.004, -0.11], [0, H + 0.024, -0.06], [0, H + 0.016, 0], [0, H + 0.024, 0.06], [0, H + 0.004, 0.11]], 0.003, { sides: 3, seg: 12 }), gold(), 0, 0, 0, FLAT));
  g.add(...sunDisc(0.04, 10, 0, H + 0.074, 0));
  g.add(...[1, -1].map((s) => P(fan(0.014, 8), K.goldDeep, s * 0.0035, H + 0.074, 0, { r: [0, s * RIGHT, 0], noCast: true })));

  const leaves = [-1, 1].map((sz) => {
    const leaf = fuse('vaGate|leaf', () => {
      const c = gold();
      const parts = [
        box(0.104, 0.006, 0.006, c, 0.054, 0.022, 0), box(0.104, 0.006, 0.006, c, 0.054, 0.165, 0),
        box(0.006, 0.2, 0.006, c, 0.004, 0.1, 0), box(0.006, 0.222, 0.006, c, 0.104, 0.111, 0),
        box(0.094, 0.03, 0.003, K.goldDeep, 0.054, 0.04, 0),
        P(bar([[0.004, 0.2, 0], [0.05, 0.196, 0], [0.104, 0.222, 0]], 0.003, { sides: 3, seg: 6 }), c),
        P(star(0.011, 0.02, 8), c, 0.054, 0.108, 0.002), P(star(0.011, 0.02, 8), c, 0.054, 0.108, -0.002, { r: [0, Math.PI, 0] }),
      ];
      for (let i = 0; i < 4; i++) {
        const x = 0.024 + i * 0.02;
        const top = 0.196 + (i > 1 ? (i - 1.5) * 0.02 : 0);
        parts.push(box(0.004, mm(top - 0.055), 0.004, c, x, (top + 0.055) / 2, 0), cone(0.005, 0.014, 4, c, x, top, 0));
      }
      return parts;
    });
    leaf.position.set(0, 0, sz * GATE.half);
    leaf.scale.y = 1.3;
    g.add(leaf);
    return leaf;
  });

  for (const sz of [-1, 1]) {
    const from = 0.165;
    const sections = Math.max(1, Math.round((half - from) / 0.265));
    const step = (half - from) / sections;
    g.add(blk(0.03, 0.03, half - from, K.stoneShade, 0, 0, sz * (from + half) / 2));
    for (let j = 0; j < sections; j++) {
      const z0 = from + j * step;
      const z1 = z0 + step;
      const pier = group(0, 0, sz * z1, blk(0.04, 0.19, 0.04, K.carved, 0, 0, 0), blk(0.05, 0.01, 0.05, K.stoneShade, 0, 0.19, 0, FLAT), ...topping(j + (sz > 0 ? 3 : 0), 0.2));
      pier.rotation.y = RIGHT;
      g.add(pier);
      const len = step - 0.04;
      const mid = sz * (z0 + len / 2);
      g.add(box(0.005, 0.005, len, gold(), 0, 0.052, mid, FLAT), box(0.006, 0.006, len, gold(), 0, 0.156, mid, FLAT));
      const count = Math.round(len / 0.03);
      for (let i = 0; i < count; i++) {
        const z = sz * (z0 + (i + 0.5) * (len / count));
        const tall = (i + j) % 2 === 0;
        g.add(box(0.004, tall ? 0.15 : 0.126, 0.004, gold(), 0, 0.03 + (tall ? 0.075 : 0.063), z, FLAT));
        if (tall) g.add(cone(0.006, 0.018, 4, gold(), 0, 0.18, z, FLAT));
      }
      // a gilded badge in the middle of the section: a sun, a ring, a smaller sun
      const badge = (j + (sz > 0 ? 1 : 0)) % 3;
      if (badge === 1) g.add(P(G.tor(0.016, 0.004, 3, 8), gold(), 0, 0.105, mid, { r: [0, RIGHT, 0], noCast: true }));
      else g.add(...sunDisc(badge ? 0.02 : 0.026, badge ? 12 : 8, 0, 0.105, mid));
    }
  }
  g.userData.tick = (env) => {
    const s = sinceOf(env);
    const k = s < 0 ? 0 : smooth((s - GATE.from) / (GATE.to - GATE.from));
    leaves.forEach((leaf, i) => {
      leaf.rotation.y = (i ? 1 : -1) * (RIGHT + k * 1.42);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A sentry box, its doorway toward +z: striped boards, a roof of its own cut, and by `seed`
 * whatever the last sentry left about it.
 */
export function vaSentryBox({ seed = 0 } = {}) {
  const g = group();
  const main = seed % 2 ? K.red : K.blue;
  const W = 0.076;
  const H = 0.15;
  g.add(core(0, 0, W, W, H));
  for (const k of [1, 2, 3]) {
    const f = frame(g, Math.sin(k * RIGHT) * W / 2, 0, Math.cos(k * RIGHT) * W / 2, k * RIGHT);
    f.add(P(pane(W, H), K.white, 0, H / 2, 0));
    for (const x of [-0.025, 0, 0.025]) f.add(P(pane(0.012, H), main, x, H / 2, 0.0008, FLAT));
  }
  const door = skin(g, 0, W / 2, 0, W, H, [[0, 0.005, 0.044, 0.092, 1]], K.white, { arc: 4, t: 0.008 });
  for (const x of [-0.031, 0.031]) door.add(P(pane(0.012, H), main, x, H / 2, 0.0008, FLAT));
  g.add(blk(W + 0.012, 0.008, W + 0.012, main, 0, H, 0));
  const roof = seed % 3;
  if (roof === 0) g.add(cone(0.066, 0.06, 4, K.slate, 0, H + 0.008, 0, { r: [0, Math.PI / 4, 0] }));
  else if (roof === 1) g.add(P(squareDome(W + 0.012, W + 0.012, [[1, 0], [0.9, 0.025], [0.5, 0.04], [0.2, 0.06], [0, 0.085]]), K.slate, 0, H + 0.008, 0));
  else g.add(P(ridgeRoof(W + 0.016, W + 0.016, 0.05), K.slate, 0, H + 0.008, 0, { r: [0, RIGHT, 0] }));
  const top = H + 0.008 + [0.06, 0.085, 0.05][roof];
  g.add(ball(0.009, gold(), 0, top + 0.004, 0, FLAT));
  if (seed % 4 === 0) {
    // a broom and a bucket
    g.add(beam([0.05, 0, 0.03], [0.042, 0.13, 0.008], 0.005, K.wood, FLAT), box(0.02, 0.02, 0.012, '#d9b65a', 0.051, 0.01, 0.031, { r: [0, 0, 0.06] }));
    g.add(cyl(0.013, 0.01, 0.022, 6, K.lead, 0.062, 0, -0.01));
  } else if (seed % 4 === 1) {
    // a lantern on a bracket
    g.add(beam([0.03, H - 0.01, 0.04], [0.03, H - 0.01, 0.066], 0.004, K.black, FLAT), blk(0.014, 0.02, 0.014, candle(), 0.03, H - 0.035, 0.064, FLAT), cone(0.012, 0.01, 4, K.black, 0.03, H - 0.015, 0.064, FLAT));
  } else if (seed % 4 === 2) {
    // a cat asleep in the doorway
    g.add(box(0.03, 0.014, 0.02, '#e8a85a', 0.002, 0.012, 0.03), box(0.013, 0.012, 0.014, '#e8a85a', 0.018, 0.016, 0.034), box(0.02, 0.005, 0.005, '#c98a3c', -0.012, 0.008, 0.042, FLAT));
  } else {
    // a hat hung on a nail, a pigeon on top
    g.add(cyl(0.02, 0.02, 0.005, 3, K.black, -0.04, 0.11, 0.02, { r: [0, 0, RIGHT], noCast: true }));
    g.add(ball(0.011, '#8d93a8', 0.004, top + 0.02, 0, { s: [1, 0.9, 1.4] }), ball(0.007, '#a9afc2', 0.004, top + 0.03, 0.012, FLAT));
  }
  return g;
}

// ---------------------------------------------------------------- the bronze king

/**
 * The King on horseback in bronze gone green, on a tall stone foot: the horse walking, the rider
 * pointing the way with his baton under a hat with a plume as big as his head. Pigeons think
 * nothing of him. He looks east (+x), down the avenue.
 */
/** A bronze horse for a statue, nose toward +X, prancing: rounded masses, a forefoot raised, a flowing tail. */
function statueHorse(B, D) {
  const leg = (a, b) => beam(a, b, 0.009, B);
  return [
    P(G.sph(1, 8, 6), B, 0, 0.07, 0, { s: [0.044, 0.023, 0.019] }),
    P(G.sph(1, 7, 5), B, 0.028, 0.074, 0, { s: [0.024, 0.024, 0.019] }),
    P(G.sph(1, 7, 5), B, -0.03, 0.073, 0, { s: [0.026, 0.024, 0.02] }),
    P(G.cyl(0.011, 0.017, 0.052, 6), B, 0.046, 0.1, 0, { r: [0, 0, -0.5] }),
    P(G.cyl(0.007, 0.012, 0.036, 6), B, 0.068, 0.118, 0, { r: [0, 0, -2.0] }),
    cone(0.004, 0.012, 4, B, 0.056, 0.124, 0.006, FLAT), cone(0.004, 0.012, 4, B, 0.056, 0.124, -0.006, FLAT),
    P(bar([[0.034, 0.12, 0], [0.046, 0.112, 0.004], [0.058, 0.098, 0.004], [0.062, 0.084, 0]], 0.005, { sides: 4 }), D),
    P(bar([[-0.052, 0.082, 0], [-0.066, 0.074, 0.004], [-0.072, 0.054, 0.008], [-0.066, 0.03, 0.006]], 0.007, { sides: 5 }), D),
    // the off fore raised and bent, the near fore planted, the hinds under him
    leg([0.03, 0.06, -0.01], [0.05, 0.05, -0.01]), leg([0.05, 0.05, -0.01], [0.052, 0.024, -0.01]),
    leg([0.03, 0.06, 0.01], [0.036, 0.004, 0.01]),
    leg([-0.034, 0.062, 0.01], [-0.026, 0.03, 0.01]), leg([-0.026, 0.03, 0.01], [-0.036, 0.004, 0.01]),
    leg([-0.034, 0.062, -0.01], [-0.044, 0.03, -0.01]), leg([-0.044, 0.03, -0.01], [-0.04, 0.004, -0.01]),
    box(0.03, 0.006, 0.042, D, 0, 0.09, 0, FLAT),
  ];
}

export function vaKing() {
  const g = group();
  g.add(blk(0.3, 0.014, 0.19, K.stoneShade, 0, 0, 0), blk(0.26, 0.014, 0.15, K.stone, 0, 0.014, 0));
  g.add(blk(0.2, 0.12, 0.1, K.carved, 0, 0.028, 0), blk(0.225, 0.014, 0.122, K.stoneShade, 0, 0.148, 0), blk(0.21, 0.008, 0.108, K.stone, 0, 0.162, 0));
  for (const sz of [-1, 1]) {
    g.add(box(0.13, 0.07, 0.004, gold(), 0, 0.09, sz * 0.051, FLAT));
    g.add(box(0.11, 0.05, 0.005, K.bronze, 0, 0.09, sz * 0.052, FLAT));
    g.add(...carved(0.03, K.bronze, -0.02, 0.07, sz * 0.056), ...carved(0.03, K.bronze, 0.022, 0.07, sz * 0.056, 0.2));
  }
  g.add(P(G.tor(0.022, 0.006, 4, 10), '#ff86ad', 0.115, 0.03, 0.02, { r: [1.2, 0.4, 0] }));
  for (const [x, z] of [[-0.14, -0.085], [0.14, -0.085], [-0.14, 0.085], [0.14, 0.085]]) {
    g.add(P(turned([[0.014, 0], [0.011, 0.04], [0.016, 0.05], [0, 0.062]], 5), K.stoneDark, x, 0, z));
  }
  const B = K.bronze;
  const D = K.bronzeDark;
  const rider = [
    ...statueHorse(B, D),
    box(0.02, 0.042, 0.024, B, 0.004, 0.106, 0, { r: [0, 0, 0.08] }),
    box(0.011, 0.04, 0.008, B, 0.012, 0.074, 0.019, { r: [0, 0, 0.3] }), box(0.011, 0.04, 0.008, B, 0.012, 0.074, -0.019, { r: [0, 0, 0.3] }),
    box(0.014, 0.05, 0.034, D, -0.014, 0.1, 0, { r: [0, 0, 0.35] }),
    ball(0.012, B, 0.005, 0.139, 0, null, 6, 4),
    box(0.018, 0.026, 0.03, D, -0.003, 0.132, 0),
    cyl(0.022, 0.022, 0.004, 3, B, 0.004, 0.15, 0, { r: [0, 0.5, 0] }),
    box(0.008, 0.024, 0.02, D, -0.006, 0.164, 0, { r: [0, 0, 0.5] }),
    beam([0.008, 0.122, -0.013], [0.046, 0.14, -0.03], 0.007, B), beam([0.046, 0.14, -0.03], [0.08, 0.156, -0.034], 0.004, D),
    beam([0.008, 0.12, 0.013], [0.03, 0.1, 0.012], 0.007, B),
  ];
  g.add(put(rider, 0, 0.17, 0, 0, 2.1));
  // the pigeons
  g.add(ball(0.012, '#8d93a8', -0.01, 0.54, 0.004, { s: [1.3, 0.9, 1] }), ball(0.007, '#a9afc2', 0, 0.55, 0.004, FLAT));
  g.add(ball(0.012, '#fffaf0', -0.075, 0.356, 0.006, { s: [1, 0.9, 1.3] }), ball(0.007, '#fffaf0', -0.075, 0.366, 0.018, FLAT));
  return g;
}

// ---------------------------------------------------------------- the ministers' wings

/**
 * One of the two long brick ranges that edge the outer court, along X, its pavilion with the
 * pediment at the east end. `court` (1 or -1) says which long side looks into the court (+z or
 * -z): the door is there. By `seed` one has a clock turret and a man up a ladder at a window,
 * the other a smoking chimney and a cat on the ridge.
 */
export function vaMinisterWing({ court = 1, seed = 0 } = {}) {
  const g = group();
  const H = 0.22;
  const rows = [[0.025, 0.028, 0.062, 0], [0.126, 0.028, 0.048, 1]];
  g.add(core(-0.05, 0, 0.5, 0.2, H));
  for (const sz of [-1, 1]) {
    const f = skin(g, -0.05, sz * 0.1, sz > 0 ? 0 : Math.PI, 0.5, H, bays(7, 0.066, rows), K.brick);
    for (let i = 0; i <= 7; i += sz === court ? 1 : 7) f.add(blk(0.009, H, 0.005, K.carved, (i - 3.5) * 0.066, 0, 0.002, FLAT));
    f.add(box(0.5, 0.007, 0.008, K.carved, 0, 0.108, 0.003, FLAT), box(0.5, 0.012, 0.012, K.carved, 0, H - 0.006, 0.004, FLAT));
    for (let i = 0; i < 4; i++) f.add(...dormer((i - 1.5) * 0.132, H + 0.002, -0.006, 0.03, 0.03, K.carved));
    if (sz === court) {
      // the door: steps, a gilded canopy
      f.add(blk(0.07, 0.008, 0.03, K.carved, 0, 0, 0.015), box(0.034, 0.08, 0.004, K.door, 0, 0.048, -0.004, FLAT));
      f.add(box(0.06, 0.006, 0.026, gold(), 0, 0.1, 0.013, FLAT), box(0.004, 0.092, 0.004, gold(), -0.027, 0.054, 0.024, FLAT), box(0.004, 0.092, 0.004, gold(), 0.027, 0.054, 0.024, FLAT));
    }
  }
  const west = skin(g, -0.3, 0, -RIGHT, 0.2, H, bays(3, 0.06, rows), K.brick);
  west.add(box(0.2, 0.007, 0.008, K.carved, 0, 0.108, 0.003, FLAT), box(0.2, 0.012, 0.012, K.carved, 0, H - 0.006, 0.004, FLAT));
  g.add(...mansard(-0.05, 0, 0.5, 0.2, H, 0.15, { inx: 0.02, inz: 0.094, ox: 0.02, rim: false }));
  g.add(box(0.46, 0.01, 0.014, K.lead, -0.03, H + 0.152, 0, FLAT));
  // the pavilion
  const PH = H + 0.04;
  g.add(core(0.26, 0, 0.12, 0.25, PH));
  const face = skin(g, 0.32, 0, RIGHT, 0.25, PH, bays(3, 0.07, [[0.025, 0.03, 0.07, 1], [0.135, 0.03, 0.062, 0]]), K.carved, { crown: [[0, PH + 0.06]] });
  face.add(box(0.25, 0.008, 0.008, K.stoneShade, 0, 0.118, 0.003, FLAT));
  face.add(P(prism([[-0.13, 0], [0.13, 0], [0, 0.062]], 0.014), K.stone, 0, PH, 0.008), P(fan(0.014, 8), gold(), 0, PH + 0.02, 0.0095, FLAT));
  face.add(box(0.26, 0.012, 0.014, K.stoneShade, 0, PH - 0.006, 0.004, FLAT));
  for (const sz of [-1, 1]) {
    const side = skin(g, 0.26, sz * 0.125, sz > 0 ? 0 : Math.PI, 0.12, PH, bays(1, 0.06, [[0.025, 0.03, 0.07, 1], [0.135, 0.03, 0.062, 0]]), K.carved);
    side.add(box(0.12, 0.012, 0.012, K.stoneShade, 0, PH - 0.006, 0.004, FLAT));
    g.add(blk(0.02, PH, 0.025, K.carved, 0.21, 0, sz * 0.1125));
  }
  g.add(P(squareDome(0.12, 0.25, [[1, 0], [0.9, 0.07], [0.5, 0.15], [0.42, 0.18], [0, 0.18]]), K.slate, 0.26, PH, 0));
  g.add(blk(0.056, 0.006, 0.11, gold(), 0.26, PH + 0.177, 0, FLAT), pin(0.008, 0.035, 0.26, PH + 0.183, 0.04), pin(0.008, 0.035, 0.26, PH + 0.183, -0.04));
  g.add(...chimney(-0.2, H + 0.06, -0.03, 0.13), ...chimney(0.1, H + 0.06, 0.03, 0.12));
  if (seed % 2 === 0) {
    // the clock turret
    g.add(blk(0.05, 0.05, 0.05, K.carved, -0.04, H + 0.14, 0));
    for (const sz of [-1, 1]) {
      g.add(P(fan(0.016, 10), gold(), -0.04, H + 0.166, sz * 0.0256, { r: [0, sz > 0 ? 0 : Math.PI, 0], noCast: true }));
      g.add(P(fan(0.011, 10), K.white, -0.04, H + 0.166, sz * 0.0262, { r: [0, sz > 0 ? 0 : Math.PI, 0], noCast: true }));
    }
    g.add(P(squareDome(0.06, 0.06, [[1, 0], [0.85, 0.02], [0.4, 0.035], [0.16, 0.055], [0, 0.08]]), K.slate, -0.04, H + 0.19, 0), ball(0.007, gold(), -0.04, H + 0.274, 0, FLAT));
    // a man up a ladder with a cloth, a bucket at the foot
    const lz = court * 0.1;
    const lx = 0.132;
    for (const dx of [-0.013, 0.013]) g.add(beam([lx + dx, 0, lz + court * 0.06], [lx + dx, 0.17, lz + court * 0.008], 0.004, K.wood, FLAT));
    for (let i = 1; i < 7; i++) g.add(box(0.026, 0.003, 0.003, K.wood, lx, i * 0.024, lz + court * (0.06 - i * 0.0073), FLAT));
    g.add(...tiny('#e8e0c8', SKIN[1], lx, 0.1, lz + court * 0.036, K.red), box(0.014, 0.012, 0.004, K.white, lx + 0.012, 0.15, lz + court * 0.012, FLAT));
    g.add(cyl(0.011, 0.009, 0.018, 6, K.lead, lx + 0.035, 0, lz + court * 0.05));
  } else {
    // a cat on the ridge, smoke from the chimney
    g.add(box(0.026, 0.014, 0.012, K.black, -0.09, H + 0.164, 0), box(0.012, 0.012, 0.012, K.black, -0.074, H + 0.174, 0), box(0.004, 0.022, 0.004, K.black, -0.104, H + 0.176, 0, { r: [0, 0, 0.4], noCast: true }));
    const puffs = [0, 1, 2].map(() => {
      const m = ghost(live(P(G.ico(0.016, 0), mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false }), -0.2, H + 0.2, -0.03, FLAT)));
      m.receiveShadow = false;
      g.add(m);
      return m;
    });
    g.userData.tick = (env, ph) => {
      puffs.forEach((m, i) => {
        const u = (env.t * 0.22 + i / 3 + ph * 0.1) % 1;
        m.position.set(-0.2 + u * 0.05 + Math.sin(u * 5 + i) * 0.008, H + 0.2 + u * 0.14, -0.03);
        m.scale.setScalar(0.5 + u * 1.1);
        m.visible = u < 0.92;
      });
    };
    g.userData.tick(STILL, 0);
  }
  return g;
}

// ---------------------------------------------------------------- carriages

/** A wheel of radius r in the XY plane about the origin: rim, hub, four spokes. */
function wheelParts(r, c = gold()) {
  return [
    P(G.tor(mm(r), mm(r * 0.13), 4, 10), c),
    box(r * 1.9, r * 0.12, r * 0.12, c), box(r * 0.12, r * 1.9, r * 0.12, c),
    P(G.cyl(mm(r * 0.22), mm(r * 0.22), mm(r * 0.4), 6), c, 0, 0, 0, { r: [RIGHT, 0, 0] }),
  ];
}
/** The four wheels of a coach at rest, for a model that does not roll. */
const wheelsAtRest = (c, turn = 0.4) => [[-0.042, 0.036, 1], [-0.042, 0.036, -1], [0.046, 0.026, 1], [0.046, 0.026, -1]].flatMap(([x, r, sz], i) => {
  const w = group(x, r, sz * 0.04, ...wheelParts(r, c));
  w.rotation.z = turn + i;
  return [w];
});

/**
 * The King's open coach of state, nose toward +X, without its wheels: a gilded shell on its
 * perch, a red cushion to sit on, a canopy with a crown and white plumes on four gilded posts,
 * the coachman's box in front, a footboard behind, lanterns.
 */
function galaCoachParts() {
  const c = gold();
  const parts = [
    box(0.13, 0.006, 0.008, K.woodDark, 0.004, 0.034, 0),
    P(frustum(0.07, 0.04, 0.112, 0.06, 0.03), c, 0, 0.04, 0),
    box(0.112, 0.006, 0.062, K.goldDeep, 0, 0.071, 0),
    box(0.09, 0.006, 0.052, K.red, 0, 0.076, 0, FLAT),
    P(star(0.008, 0.016, 8), c, 0, 0.056, 0.027, FLAT), P(star(0.008, 0.016, 8), c, 0, 0.056, -0.027, { r: [0, Math.PI, 0], noCast: true }),
    // the canopy
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => box(0.004, 0.166, 0.004, c, a * 0.051, 0.157, b * 0.027, FLAT)),
    box(0.116, 0.008, 0.066, c, 0, 0.243, 0),
    P(frustum(0.112, 0.062, 0.05, 0.026, 0.022), K.red, 0, 0.247, 0),
    cyl(0.013, 0.01, 0.01, 6, c, 0, 0.269, 0, FLAT), ball(0.007, c, 0, 0.286, 0, FLAT),
    ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => box(0.007, 0.024, 0.007, K.white, a * 0.052, 0.26, b * 0.028, { r: [b * 0.3, 0, -a * 0.3], noCast: true })),
    // the box seat and its hammercloth, the footboard
    box(0.022, 0.034, 0.04, K.woodDark, 0.07, 0.057, 0), box(0.034, 0.016, 0.054, K.blue, 0.072, 0.082, 0), box(0.036, 0.004, 0.056, c, 0.072, 0.076, 0, FLAT),
    box(0.03, 0.006, 0.05, K.woodDark, -0.07, 0.052, 0), box(0.006, 0.02, 0.05, c, -0.058, 0.062, 0, FLAT),
    box(0.008, 0.012, 0.008, candle(), 0.052, 0.09, 0.034, FLAT), box(0.008, 0.012, 0.008, candle(), 0.052, 0.09, -0.034, FLAT),
    box(0.075, 0.005, 0.005, K.woodDark, 0.104, 0.04, 0, FLAT),
  ];
  // the coachman with his whip, two footmen up behind
  const man = put([...sirParts(K.blue, { trim: K.red, hat: K.black }), beam([0.03, 0.07, 0.02], [0.05, 0.2, 0.09], 0.003, K.woodDark, FLAT)], 0.074, 0.09, 0, RIGHT, 0.72);
  const behind = [-1, 1].map((sz) => put(footmanParts(0, 0, 0, SKIN[sz > 0 ? 1 : 0]), -0.074, 0.055, sz * 0.013, RIGHT, 0.7));
  return [...parts, man, ...behind];
}

/** Everything under the given groups and meshes, as plain meshes with their place worked in: for `fuse`. */
function flatten(parts) {
  const root = group(0, 0, 0, ...parts);
  root.updateMatrixWorld(true);
  const out = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = new THREE.Mesh(o.geometry, o.material);
    m.castShadow = o.castShadow;
    o.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    out.push(m);
  });
  return out;
}

/**
 * Something on wheels waiting in the square, nose toward +X. `kind` 0: a light gig, its grey
 * horse with a nosebag on, the driver asleep. 1: a sedan chair set down, one porter fanning
 * himself with his hat, the other sat on the pole. 2: a baggage waggon piled with trunks and
 * hatboxes, a mule, a boy on top of the load.
 */
export function vaCarriage({ kind = 0 } = {}) {
  const g = group();
  if (kind % 3 === 0) {
    const green = '#2f8f6a';
    for (const sz of [-1, 1]) {
      const w = group(-0.03, 0.04, sz * 0.042, ...wheelParts(0.04, K.goldDeep));
      w.rotation.z = 0.3 + sz;
      g.add(w);
      g.add(beam([-0.01, 0.05, sz * 0.03], [0.14, 0.066, sz * 0.022], 0.005, K.woodDark, FLAT));
    }
    g.add(P(frustum(0.05, 0.05, 0.08, 0.06, 0.03), green, -0.03, 0.05, 0), box(0.012, 0.05, 0.06, green, -0.066, 0.1, 0, { r: [0, 0, 0.2] }));
    g.add(box(0.05, 0.008, 0.05, K.red, -0.03, 0.084, 0, FLAT), box(0.03, 0.004, 0.064, gold(), -0.068, 0.126, 0, FLAT));
    // the hood, folded back
    for (let i = 0; i < 3; i++) g.add(box(0.008, 0.05, 0.062, K.black, -0.082 - i * 0.008, 0.12, 0, { r: [0, 0, 0.5 + i * 0.25] }));
    g.add(put([...sirParts('#8a5a3c', { hat: K.black, trim: K.gold })], -0.03, 0.088, 0, RIGHT, 0.72));
    g.children[g.children.length - 1].rotation.z = -0.3;
    g.add(put(horseParts('#cfc8bc', { mane: '#8d8474', tack: K.woodDark }), 0.12, 0, 0, 0, 1.15));
    g.add(box(0.022, 0.024, 0.02, '#d9b65a', 0.203, 0.124, 0, { r: [0, 0, -0.5] }));
  } else if (kind % 3 === 1) {
    const body = '#2f6f8f';
    g.add(blk(0.06, 0.1, 0.05, body, 0, 0.012, 0), P(squareDome(0.066, 0.056, [[1, 0], [0.9, 0.012], [0.5, 0.024], [0, 0.03]]), K.black, 0, 0.112, 0));
    g.add(ball(0.006, gold(), 0, 0.146, 0, FLAT));
    for (const sz of [-1, 1]) {
      g.add(P(pane(0.03, 0.036), K.window, 0, 0.082, sz * 0.0256, { r: [0, sz > 0 ? 0 : Math.PI, 0], noCast: true }));
      g.add(box(0.064, 0.004, 0.003, gold(), 0, 0.056, sz * 0.026, FLAT), box(0.064, 0.004, 0.003, gold(), 0, 0.108, sz * 0.026, FLAT));
      g.add(box(0.26, 0.006, 0.006, K.woodDark, 0, 0.05, sz * 0.03));
    }
    g.add(P(pane(0.026, 0.07), K.window, 0.0306, 0.066, 0, { r: [0, RIGHT, 0], noCast: true }));
    for (const [x, z] of [[-0.024, -0.02], [0.024, -0.02], [-0.024, 0.02], [0.024, 0.02]]) g.add(blk(0.008, 0.012, 0.008, K.woodDark, x, 0, z, FLAT));
    // one porter fans himself with his hat, the other sits on the pole end
    g.add(...sirParts('#c9584a', { hat: null, trim: K.white, x: 0.15, z: 0.07, head: SKIN[1] }), cyl(0.03, 0.03, 0.006, 3, K.black, 0.172, 0.11, 0.09, { r: [RIGHT, 0, 0.3], noCast: true }));
    g.add(put(sirParts('#c9584a', { hat: K.black, trim: K.white, head: SKIN[2] }), -0.125, 0.012, 0.03, 0.6, 0.86));
  } else {
    for (const [x, r] of [[-0.05, 0.03], [0.05, 0.024]]) {
      for (const sz of [-1, 1]) {
        const w = group(x, r, sz * 0.04, ...wheelParts(r, K.wood));
        w.rotation.z = x * 9 + sz;
        g.add(w);
      }
    }
    g.add(box(0.16, 0.01, 0.07, K.wood, 0, 0.056, 0), box(0.16, 0.02, 0.005, K.woodDark, 0, 0.07, 0.034, FLAT), box(0.16, 0.02, 0.005, K.woodDark, 0, 0.07, -0.034, FLAT));
    g.add(box(0.06, 0.04, 0.05, '#8a4a34', -0.04, 0.081, 0, { r: [0, 0.1, 0] }), box(0.062, 0.006, 0.052, gold(), -0.04, 0.09, 0, { r: [0, 0.1, 0], noCast: true }));
    g.add(box(0.05, 0.03, 0.04, '#3f6fd0', 0.03, 0.076, 0.008, { r: [0, -0.2, 0] }), box(0.04, 0.026, 0.036, '#e9c46a', -0.03, 0.114, 0.004, { r: [0, 0.4, 0] }));
    g.add(cyl(0.02, 0.02, 0.022, 8, '#ff9fc4', 0.03, 0.091, 0.004), cyl(0.015, 0.015, 0.016, 8, '#9fd6c9', 0.034, 0.113, 0.006));
    g.add(...childParts('#e8e0c8', SKIN[0], -0.032, 0.127, 0.004), cyl(0.024, 0.024, 0.005, 6, '#d9b65a', -0.032, 0.21, 0.004, FLAT));
    g.add(box(0.08, 0.005, 0.005, K.woodDark, 0.115, 0.05, 0, FLAT));
    const mule = horseParts('#9a7b5c', { mane: '#5f3d2a', tack: K.woodDark });
    mule.push(box(0.005, 0.024, 0.005, '#9a7b5c', 0.046, 0.14, 0.007, { r: [0.3, 0, 0], noCast: true }), box(0.005, 0.024, 0.005, '#9a7b5c', 0.046, 0.14, -0.007, { r: [-0.3, 0, 0], noCast: true }));
    g.add(put(mule, 0.17, 0, 0, 0, 1.05));
    g.add(...sirParts('#6f8f4a', { hat: '#d9b65a', trim: K.white, x: 0.25, z: 0.05, head: SKIN[1] }), cone(0.006, 0.03, 5, '#ff9a3c', 0.255, 0.07, 0.02, { r: [0, 0, 1.2], noCast: true }));
  }
  return g;
}

// ---------------------------------------------------------------- the royal stables

/**
 * One of the two stables across the square, hinted: a horseshoe open to the west (toward the
 * palace), the gateway pavilion at the back of its court with a gilded horse leaping over the
 * arch, two low arms that spread and end in small pavilions. `kind` 0, the great stable: a horse
 * on the lunge goes round its groom in the sand. 1, the small one: a coach is being washed, a
 * dog sleeps by the hay.
 */
export function vaStables({ kind = 0 } = {}) {
  const g = group();
  const S = K.stone;
  g.add(core(0.2, 0, 0.12, 0.44, 0.14));
  skin(g, 0.26, 0, RIGHT, 0.44, 0.14, bays(5, 0.085, [[0.04, 0.03, 0.05, 0]]), S);
  g.add(...mansard(0.2, 0, 0.12, 0.44, 0.14, 0.09, { inx: 0.054, inz: 0.02, rim: false }));
  // the gateway
  g.add(core(0.18, 0, 0.14, 0.15, 0.22));
  frame(g, 0.2505, 0, 0, RIGHT).add(P(pane(0.15, 0.22), K.carved, 0, 0.11, 0));
  for (const sz of [-1, 1]) frame(g, 0.2, 0, sz * 0.22, sz > 0 ? 0 : Math.PI).add(P(pane(0.12, 0.14), S, 0, 0.07, 0));
  const gate = skin(g, 0.11, 0, -RIGHT, 0.15, 0.22, [[0, 0.004, 0.07, 0.085, 1]], K.carved, { crown: [[0, 0.275]], arc: 5 });
  gate.add(box(0.15, 0.01, 0.01, K.stoneShade, 0, 0.14, 0.004, FLAT));
  gate.add(put(horseParts(gold(), { pose: 'leap' }), -0.012, 0.15, 0.006, 0, 0.5));
  for (const x of [-0.062, 0.062]) gate.add(blk(0.016, 0.22, 0.01, K.stoneShade, x, 0, 0.004, FLAT));
  for (const sz of [-1, 1]) skin(g, 0.18, sz * 0.075, sz > 0 ? 0 : Math.PI, 0.14, 0.22, [[0, 0.13, 0.03, 0.045, 0]], K.carved);
  g.add(P(squareDome(0.15, 0.16, [[1, 0], [0.92, 0.05], [0.55, 0.11], [0.2, 0.13], [0, 0.17]]), K.slate, 0.18, 0.22, 0), pin(0.01, 0.045, 0.18, 0.385, 0));
  for (const sz of [-1, 1]) {
    const arm = group(-0.06, 0, sz * 0.265);
    arm.rotation.y = sz * 0.443;
    g.add(arm);
    arm.add(core(0, 0, 0.443, 0.1, 0.13));
    const inner = skin(arm, 0, -sz * 0.05, sz > 0 ? Math.PI : 0, 0.443, 0.13, bays(5, 0.08, [[0.004, 0.042, 0.062, 1]]), S, { arc: 4 });
    inner.add(box(0.443, 0.01, 0.01, K.stoneShade, 0, 0.122, 0.004, FLAT));
    for (const i of [-1, 1]) inner.add(...dormer(i * 0.12, 0.134, -0.006, 0.03, 0.028, K.carved));
    // somebody looks out over a half-door
    const stall = (sz > 0 ? 1 : -1) * (kind ? 0.08 : -0.16);
    inner.add(box(0.02, 0.04, 0.018, kind ? '#8a5a3c' : K.white, stall, 0.07, 0.004, { r: [0.5, 0, 0] }), box(0.016, 0.018, 0.03, kind ? '#8a5a3c' : K.white, stall, 0.086, 0.022, { r: [0.5, 0, 0] }));
    inner.add(box(0.04, 0.036, 0.004, K.door, stall, 0.022, -0.002, FLAT));
    const outer = skin(arm, 0, sz * 0.05, sz > 0 ? 0 : Math.PI, 0.443, 0.13, bays(3, 0.13, [[0.05, 0.03, 0.04, 0]]), S);
    outer.add(box(0.443, 0.01, 0.01, K.stoneShade, 0, 0.122, 0.004, FLAT));
    for (const x of [-0.195, -0.065, 0.065, 0.195]) outer.add(blk(0.014, 0.13, 0.006, K.carved, x, 0, 0.002, FLAT));
    frame(arm, 0.2215, 0, 0, RIGHT).add(P(pane(0.1, 0.13), S, 0, 0.065, 0));
    arm.add(...mansard(0, 0, 0.443, 0.1, 0.13, 0.085, { inx: 0, inz: 0.044, rim: false }), box(0.44, 0.008, 0.012, K.lead, 0, 0.215, 0, FLAT));
    arm.add(core(-0.25, 0, 0.09, 0.13, 0.17));
    for (const [x, z, turn, w] of [[-0.295, 0, -RIGHT, 0.13], [-0.25, 0.065, 0, 0.09], [-0.25, -0.065, Math.PI, 0.09]]) {
      skin(arm, x, z, turn, w, 0.17, [[0, 0.03, 0.03, 0.06, 1], [0, 0.118, 0.022, 0, 2]], K.carved);
    }
    arm.add(P(squareDome(0.1, 0.14, [[1, 0], [0.9, 0.04], [0.5, 0.09], [0, 0.11]]), K.slate, -0.25, 0.17, 0), kind === (sz > 0 ? 1 : 0) ? urn(0.05, -0.25, 0.28, 0) : pin(0.009, 0.04, -0.25, 0.28, 0));
    arm.add(...chimney(0.06 * sz, 0.17, 0.012, 0.09));
  }
  // the court
  g.add(cyl(0.15, 0.15, 0.004, 16, '#ecd49a', -0.1, 0, 0, FLAT));
  if (kind % 2 === 0) {
    const lunge = fuse('vaStables|lunge', () => flatten([
      put(sirParts('#c9584a', { hat: K.black, trim: K.white }), 0, 0, 0, RIGHT, 0.9),
      beam([0.02, 0.09, 0], [0.1, 0.1, 0], 0.002, K.woodDark, FLAT),
      put(horseParts('#8a5a3c', { mane: K.black, pose: 'trot', tack: K.red }), 0.105, 0, 0, RIGHT, 1),
    ]));
    lunge.position.set(-0.1, 0.004, 0);
    g.add(lunge);
    g.userData.tick = (env, ph) => {
      lunge.rotation.y = -(env.t * 0.9 + ph);
      lunge.position.y = 0.004 + Math.abs(Math.sin(env.t * 7 + ph)) * 0.004;
    };
    g.userData.tick(STILL, 0);
  } else {
    const coach = group(-0.12, 0.004, 0.02);
    coach.rotation.y = 0.5;
    coach.add(box(0.12, 0.006, 0.008, K.woodDark, 0, 0.034, 0), P(frustum(0.064, 0.044, 0.1, 0.052, 0.024), K.green, 0, 0.042, 0), box(0.1, 0.04, 0.052, K.green, 0, 0.086, 0));
    coach.add(P(frustum(0.106, 0.058, 0.07, 0.03, 0.014), K.black, 0, 0.106, 0), box(0.102, 0.005, 0.054, gold(), 0, 0.068, 0, FLAT));
    for (const sz of [-1, 1]) coach.add(P(pane(0.03, 0.022), K.window, 0, 0.092, sz * 0.0265, { r: [0, sz > 0 ? 0 : Math.PI, 0], noCast: true }));
    coach.add(...wheelsAtRest(K.goldDeep));
    g.add(coach);
    g.add(...sirParts('#e8e0c8', { hat: null, trim: K.blue, x: -0.03, z: 0.09, head: SKIN[1] }), beam([-0.045, 0.07, 0.085], [-0.085, 0.1, 0.06], 0.004, K.wood, FLAT));
    g.add(cyl(0.013, 0.01, 0.022, 6, K.lead, -0.01, 0.004, 0.11), P(fan(0.05, 8), '#9fdcf2', -0.11, 0.0075, 0.05, { r: [-RIGHT, 0, 0], noCast: true }));
    g.add(box(0.05, 0.03, 0.03, '#e3c15a', -0.19, 0.019, -0.07, { r: [0, 0.3, 0] }), box(0.05, 0.03, 0.03, '#d9b65a', -0.18, 0.049, -0.068, { r: [0, -0.2, 0] }));
    g.add(box(0.036, 0.016, 0.022, '#c98d5a', -0.14, 0.012, -0.09), box(0.016, 0.014, 0.016, '#c98d5a', -0.118, 0.014, -0.086), box(0.006, 0.006, 0.02, '#6b4630', -0.16, 0.008, -0.076, FLAT));
  }
  return g;
}

// ---------------------------------------------------------------- people of the court, basins, lanterns

/**
 * Two or three people of the court together, by `seed` (0 to 5): a lady under a parasol and a
 * gentleman bowing to her; two ladies with a lapdog; a priest and a child with a hoop; a fiddler
 * and somebody listening; a family being shown the sights; two gentlemen arguing over a plan.
 */
export function vaFolk({ seed = 0 } = {}) {
  const g = group();
  const k = ((seed % 6) + 6) % 6;
  if (k === 0) {
    g.add(...ladyParts('#ff9fc4', { parasol: '#fff1d6', trim: K.white, x: -0.05 }));
    const sir = put(sirParts('#3f8f7a', { hat: null }), 0.06, 0, 0.01, -1.2);
    sir.rotation.x = 0.5;
    g.add(sir, cyl(0.04, 0.04, 0.007, 3, K.black, 0.03, 0.05, 0.04, { r: [0.4, 0, 0.5] }));
  } else if (k === 1) {
    g.add(put(ladyParts('#9fd6c9', { trim: '#ff86ad' }), -0.05, 0, 0, 0.9), put(ladyParts('#ffd36b', { trim: K.blue, head: SKIN[1] }), 0.06, 0, 0.02, -0.9));
    g.add(P(fan(0.02, 5), '#ff86ad', -0.012, 0.1, 0.03, { r: [0, 0.6, 0.5] }));
    g.add(box(0.03, 0.016, 0.016, K.white, 0.01, 0.014, 0.08), box(0.014, 0.014, 0.014, K.white, 0.03, 0.022, 0.08), box(0.004, 0.012, 0.004, K.white, -0.008, 0.026, 0.08, FLAT));
  } else if (k === 2) {
    g.add(...sirParts(K.black, { hat: K.black, trim: K.white, wig: '#d9d2c4', x: -0.04 }));
    g.add(...childParts('#6fb7e8', SKIN[0], 0.05, 0, 0.03), P(G.tor(0.03, 0.003, 3, 10), '#d9b65a', 0.095, 0.03, 0.035, { r: [0, RIGHT, 0.15] }), beam([0.062, 0.05, 0.035], [0.09, 0.04, 0.035], 0.003, K.wood, FLAT));
  } else if (k === 3) {
    g.add(...sirParts('#b24a8a', { hat: K.black, trim: K.gold, x: -0.04, head: SKIN[1] }));
    g.add(box(0.012, 0.03, 0.008, '#b8703c', -0.016, 0.092, 0.02, { r: [0, 0, 1.1] }), beam([-0.03, 0.1, 0.03], [0.02, 0.085, 0.03], 0.002, K.white, FLAT));
    g.add(put(ladyParts('#c9a0e8', { trim: K.white, head: SKIN[2] }), 0.07, 0, 0.03, -1.1));
    g.add(cyl(0.022, 0.022, 0.004, 3, K.black, -0.02, 0, 0.08, FLAT), ball(0.005, K.gold, -0.02, 0.006, 0.08, FLAT));
  } else if (k === 4) {
    g.add(...sirParts('#4a7fb5', { hat: K.black, x: -0.06 }), ...ladyParts('#ff7f6b', { trim: K.white, x: 0.04, z: 0.01 }));
    g.add(...childParts('#ffd36b', SKIN[0], -0.01, 0, 0.07), ...childParts('#9fd6c9', SKIN[1], 0.1, 0, 0.07));
    g.add(beam([-0.04, 0.07, 0.02], [-0.02, 0.15, 0.06], 0.004, '#4a7fb5', FLAT));
  } else {
    g.add(put(sirParts('#8a5a3c', { hat: K.black, trim: K.gold }), -0.045, 0, 0, 0.8), put(sirParts('#5f8f4a', { hat: null, trim: K.gold, head: SKIN[2] }), 0.05, 0, 0, -0.8));
    g.add(box(0.06, 0.003, 0.045, K.white, 0.002, 0.075, 0.04, { r: [0.5, 0, 0] }), box(0.04, 0.0035, 0.004, K.blue, 0.002, 0.079, 0.042, { r: [0.5, 0, 0.3], noCast: true }));
  }
  return g;
}

/** When the fountains of the forecourt begin, in seconds after the face is finished. */
const FOUNTAINS = 6.4;

/**
 * A round basin in the court with a gilded group in the middle: by `seed` a dolphin with a child
 * on its back, or shells one over the other. Its jets wait for the face to be finished.
 */
export function vaBasin({ seed = 0 } = {}) {
  const g = group();
  g.add(cyl(0.105, 0.112, 0.028, 12, K.carved, 0, 0, 0), cyl(0.112, 0.112, 0.006, 12, K.stoneShade, 0, 0, 0, FLAT));
  g.add(cyl(0.092, 0.092, 0.004, 12, glow('#8fdcf7', '#3fb6e8', 0.35), 0, 0.027, 0, FLAT));
  const jets = [];
  const jet = (x, y, z, h, r = 0.006, lean = null) => {
    const m = ghost(live(P(G.cone(r, 1, 5), jetMat(), x, y, z, FLAT)));
    m.receiveShadow = false;
    if (lean) m.rotation.set(lean[0], 0, lean[1]);
    g.add(m);
    jets.push({ m, x, y, z, h, lean });
  };
  if (seed % 2 === 0) {
    g.add(cyl(0.03, 0.036, 0.02, 6, K.stoneShade, 0, 0.027, 0));
    g.add(P(bar([[-0.03, 0.06, 0], [-0.01, 0.052, 0], [0.012, 0.066, 0], [0.026, 0.09, 0]], 0.012, { sides: 5, seg: 6 }), gold()), box(0.004, 0.03, 0.034, gold(), -0.034, 0.064, 0, { r: [0, 0, 0.5] }));
    g.add(...tiny(gold(), gold(), -0.004, 0.066, 0));
    jet(0.03, 0.094, 0, 0.16, 0.007);
    for (let i = 0; i < 4; i++) jet(Math.sin(i * RIGHT + 0.8) * 0.07, 0.03, Math.cos(i * RIGHT + 0.8) * 0.07, 0.06, 0.004);
  } else {
    g.add(cyl(0.012, 0.02, 0.05, 6, K.stoneShade, 0, 0.027, 0), cyl(0.046, 0.012, 0.014, 8, gold(), 0, 0.077, 0), cyl(0.008, 0.01, 0.035, 5, K.stoneShade, 0, 0.09, 0));
    g.add(cyl(0.028, 0.008, 0.012, 8, gold(), 0, 0.125, 0), P(G.ico(0.01, 0), gold(), 0, 0.146, 0, FLAT));
    jet(0, 0.15, 0, 0.12, 0.006);
    for (let i = 0; i < 3; i++) jet(Math.sin(i * TAU / 3) * 0.04, 0.03, Math.cos(i * TAU / 3) * 0.04, 0.05, 0.02);
  }
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const k = s < 0 ? 0 : smooth((s - FOUNTAINS - (seed % 2) * 0.5) / 1.4);
    jets.forEach(({ m, y, h }, i) => {
      m.visible = k > 0.02;
      const tall = h * k * (1 + Math.sin(env.t * 6 + i * 1.7 + ph) * 0.08);
      m.scale.set(1, Math.max(0.001, tall), 1);
      m.position.y = y + tall / 2;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** A lantern on a post, gilded, of four makes by `seed`: one light, two on arms, a tall one with a crown, three on a candelabrum with a bird on top. */
export function vaLantern({ seed = 0 } = {}) {
  const g = group();
  const k = ((seed % 4) + 4) % 4;
  const h = [0.2, 0.18, 0.25, 0.21][k];
  g.add(cyl(0.012, 0.016, 0.02, 6, K.stoneShade, 0, 0, 0), cyl(0.004, 0.006, h, 5, K.black, 0, 0.02, 0));
  const lamp = (x, y, z) => [blk(0.016, 0.022, 0.016, candle(), x, y, z, FLAT), cone(0.016, 0.014, 4, gold(), x, y + 0.022, z, { r: [0, Math.PI / 4, 0], noCast: true }), box(0.02, 0.003, 0.02, gold(), x, y, z, FLAT)];
  if (k === 3) {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.3;
      g.add(P(bar([[0, h - 0.01, 0], [Math.sin(a) * 0.03, h + 0.004, Math.cos(a) * 0.03], [Math.sin(a) * 0.04, h + 0.012, Math.cos(a) * 0.04]], 0.003, { sides: 4 }), K.black), ...lamp(Math.sin(a) * 0.04, h + 0.012, Math.cos(a) * 0.04));
    }
    g.add(urn(0.03, 0, h + 0.004, 0), box(0.014, 0.009, 0.008, '#8d93a8', 0.002, h + 0.04, 0, FLAT), box(0.007, 0.007, 0.007, '#a9afc2', 0.01, h + 0.046, 0, FLAT));
    g.add(P(G.tor(0.009, 0.003, 3, 6), gold(), 0, h * 0.5, 0, { r: [RIGHT, 0, 0], noCast: true }));
  } else if (k === 1) {
    g.add(box(0.07, 0.004, 0.004, K.black, 0, h + 0.012, 0, FLAT), ...lamp(-0.034, h + 0.014, 0), ...lamp(0.034, h + 0.014, 0), ball(0.006, gold(), 0, h + 0.03, 0, FLAT));
  } else {
    g.add(...lamp(0, h + 0.02, 0));
    if (k === 2) g.add(P(G.tor(0.011, 0.003, 3, 6), gold(), 0, h + 0.062, 0, { r: [RIGHT, 0, 0], noCast: true }), ball(0.005, gold(), 0, h + 0.07, 0, FLAT));
  }
  return g;
}

// ---------------------------------------------------------------- the forecourt: the coach arrives

/** The palace's middle in the double face's coordinates (x -2 to 2): the scene is written in those. */
const PX = -1;
let coachWay = null;
/** The way of the coach: up the avenue from the east, round the bronze king, through both gates. */
function wayOfCoach() {
  if (!coachWay) {
    const pts = [[2.5, 0], [1.7, 0], [1.44, 0.04], [1.21, 0.2], [0.95, 0.262], [0.69, 0.2], [0.47, 0.04], [0.3, 0], [0, 0], [-0.6, 0], [-1.105, 0]];
    coachWay = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', 0.5);
    coachWay.arcLengthDivisions = 400;
    coachWay.total = coachWay.getLength();
  }
  return coachWay;
}
const wayAt = new THREE.Vector3();
const wayTo = new THREE.Vector3();
/** Puts something (nose toward +X) `d` along the coach's way, `side` to its left, `y` up. */
function ride(o, d, side = 0, y = 0) {
  const way = wayOfCoach();
  const u = clamp01(d / way.total);
  way.getPointAt(u, wayAt);
  way.getTangentAt(u, wayTo);
  o.position.set(wayAt.x + wayTo.z * side, y, wayAt.z - wayTo.x * side);
  o.rotation.y = Math.atan2(-wayTo.z, wayTo.x);
}
/** A point `d` along a path of [x, z] corners: sets out.x, out.z and out.heading (as a figure that faces +z turns). */
function walk(path, d, out) {
  let left = Math.max(0, d);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (left <= len || i === path.length - 2) {
      const k = Math.min(1, left / len);
      out.x = a[0] + (b[0] - a[0]) * k;
      out.z = a[1] + (b[1] - a[1]) * k;
      out.heading = Math.atan2(b[0] - a[0], b[1] - a[1]);
      return out;
    }
    left -= len;
  }
  return out;
}
const lengthOf = (path) => path.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
/** Turning from heading a to heading b the short way. */
const turnTo = (a, b, k) => a + (((b - a + Math.PI * 3) % TAU) - Math.PI) * k;

/**
 * The little scene of the palace (stand it on the middle of the double face, reach 2). Before
 * the face is finished two footmen wait in the marble court and the guards stand by their boxes.
 * Then: the guards present arms and the gate swings open (the gate does that itself), the King's
 * open coach comes up the avenue behind four horses, round the bronze king and through both
 * gates, the footmen run down the marble steps to meet it, the lady in it is handed down and
 * walks up into the marble court, and over the great roof a golden sun climbs its pole and
 * begins to turn (the basins of the court start to play: they do that themselves). After that
 * the horses nod, the sun turns and she curtsies to the balcony now and then.
 */
export function vaCourtScene() {
  const g = group();
  const way = wayOfCoach();
  const T0 = 0.3;
  const T1 = 6.5;
  const EDGE = 1.97; // they come over the edge of the face: nothing of them is drawn beyond it
  const DOWN = [6.9, 7.6];
  const stepY = (x) => clamp01((PX + PALACE.steps + 0.01 - x) / 0.04) * PALACE.court;

  const pairs = [['#fffaf0', K.red], ['#d6d0c6', K.blue]].map(([coat, plume], i) => {
    const f = ghost(fuse(`vaCourt|pair|${i}`, () => flatten([
      put(horseParts(coat, { pose: 'trot', tack: gold(), plume }), 0, 0, 0.025, 0, 1.05),
      put(horseParts(coat, { pose: 'walk', tack: gold(), plume }), 0.004, 0, -0.025, 0, 1.05),
      box(0.14, 0.004, 0.004, K.woodDark, 0, 0.05, 0, FLAT),
    ])));
    f.rotation.order = 'YXZ';
    f.visible = false;
    g.add(f);
    return f;
  });
  const coach = live(group());
  coach.add(fuse('vaCourt|coach', () => flatten(galaCoachParts())));
  const wheels = [[-0.042, 0.036, 1], [-0.042, 0.036, -1], [0.046, 0.026, 1], [0.046, 0.026, -1]].map(([x, r, sz]) => {
    const w = fuse(`vaCourt|wheel|${r}`, () => wheelParts(r));
    w.position.set(x, r, sz * 0.04);
    coach.add(w);
    return { w, r };
  });
  ghost(coach);
  coach.visible = false;
  g.add(coach);
  const SEAT = 0.079;
  const lady = ghost(fuse('vaCourt|lady', () => ladyParts('#ff8fb8', { trim: K.white })));
  lady.scale.setScalar(0.8);
  lady.rotation.order = 'YXZ';
  lady.visible = false;
  g.add(lady);
  const END = PX - 0.105 + 0.305; // where the coach stands at the end
  const ladyWalk = [[END, 0.125], [-1.14, 0.12], [-1.22, 0.095], [-1.31, 0.045], [-1.4, 0]];
  const ladyLength = lengthOf(ladyWalk);

  const footmen = [-1, 1].map((sz) => {
    const f = ghost(fuse('vaCourt|footman', () => footmanParts()));
    f.rotation.order = 'YXZ';
    g.add(f);
    const path = [[-1.33, sz * 0.105], [-1.26, sz * 0.105], [-1.19, sz * 0.13], [-1.13, sz * 0.215], [END + 0.06, sz * 0.215]];
    return { f, path, length: lengthOf(path), sz };
  });
  const guards = [-1, 1].map((sz) => {
    const body = fuse('vaCourt|guard', () => guardParts());
    const musket = fuse('vaCourt|musket', () => musketParts());
    const who = ghost(live(group(0.37, 0, sz * 0.2, body, musket)));
    g.add(who);
    return { who, musket, sz };
  });

  // The sun machine on the great roof.
  const BASE = PALACE.roof[1] + 0.023;
  const SX = PX + PALACE.roof[0];
  const pole = ghost(live(P(G.cyl(0.006, 0.009, 1, 6), gold(), SX, BASE, 0, FLAT)));
  g.add(pole);
  const sun = ghost(fuse('vaCourt|sun', () => flatten([
    ball(0.06, gold(), 0, 0, 0, null, 10, 7),
    ...sunDisc(0.16, 12, 0, 0, 0),
    put(sunDisc(0.13, 8, 0, 0, 0), 0, 0, 0, RIGHT),
  ])));
  g.add(sun);
  span(g, [[-1.95, 1.2, -0.3], [1.98, 0.05, 0.3]]);

  const at = { x: 0, z: 0, heading: 0 };
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const t = env.t;
    const on = s >= T0;
    const k = clamp01((s - T0) / (T1 - T0));
    const D = way.total * (1 - (1 - k) ** 1.6);
    const moving = on && k < 1;
    let arrived = 0;
    pairs.forEach((f, i) => {
      f.visible = on;
      if (!on) return;
      const d = D - i * 0.145;
      ride(f, d, 0, moving ? Math.abs(Math.sin(d * 42 + i)) * 0.008 : 0);
      const here = clamp01((EDGE - f.position.x) / 0.1);
      f.visible = here > 0;
      f.scale.setScalar(Math.max(0.001, here));
      f.rotation.z = moving ? Math.sin(d * 42 + i) * 0.05 : Math.sin(t * 1.3 + i * 2 + ph) * 0.018;
    });
    coach.visible = on;
    if (on) {
      const d = D - 0.305;
      ride(coach, d);
      arrived = clamp01((EDGE - coach.position.x) / 0.1);
      coach.visible = arrived > 0;
      coach.scale.setScalar(Math.max(0.001, arrived));
      for (const { w, r } of wheels) w.rotation.z = -Math.max(0, d) / r;
    }
    // the lady: on her cushion, handed down, up the steps, a curtsy to the balcony
    lady.visible = on && arrived > 0;
    lady.scale.setScalar(0.8 * Math.max(0.001, arrived));
    if (on && s < DOWN[0]) {
      lady.position.set(coach.position.x, SEAT * arrived, coach.position.z);
      lady.rotation.set(0, coach.rotation.y + RIGHT, 0);
    } else if (on && s < DOWN[1]) {
      const q = (s - DOWN[0]) / (DOWN[1] - DOWN[0]);
      lady.position.set(END, lerp(SEAT, 0, q) + Math.sin(q * Math.PI) * 0.075, 0.125 * q);
      lady.rotation.set(0, turnTo(-RIGHT, 0, smooth(q)), 0);
    } else if (on) {
      const q = clamp01((s - DOWN[1] - 0.2) / 2.7);
      walk(ladyWalk, ladyLength * q, at);
      const going = q > 0 && q < 1;
      lady.position.set(at.x, stepY(at.x) + (going ? Math.abs(Math.sin(q * ladyLength * 60)) * 0.006 : 0), at.z);
      lady.rotation.set(0, q >= 1 ? -RIGHT : turnTo(0, at.heading, smooth(q * 8)), 0);
      if (q >= 1) lady.scale.y = 0.8 * (1 - 0.14 * hump((s - 10.6) % 5, 0, 1.3));
    }
    // the footmen
    for (const { f, path, length, sz } of footmen) {
      const q = s < 0 ? 0 : smooth((s - 4.4) / 1.8);
      walk(path, length * q, at);
      const going = q > 0 && q < 1;
      f.position.set(at.x, stepY(at.x) + (going ? Math.abs(Math.sin(q * length * 50)) * 0.012 : 0), at.z);
      const rest = q <= 0 ? RIGHT : sz > 0 ? Math.PI : 0;
      f.rotation.set(going ? 0.15 : 0.55 * hump(s, 6.8, 9.2), going ? at.heading : rest, 0);
    }
    // the guards
    const p = s < 0 ? 0 : smooth((s - 0.15) / 0.5) * (1 - smooth((s - 5.8) / 0.7));
    for (const { who, musket, sz } of guards) {
      who.rotation.y = RIGHT + sz * p * RIGHT * 0.8;
      who.position.x = 0.37 - p * 0.03;
      musket.position.set(lerp(0.031, 0, p), lerp(0.03, 0.045, p), lerp(0.004, 0.036, p));
      musket.rotation.set(lerp(-0.2, 0, p), 0, 0);
    }
    // the sun
    const up = s < 0 ? 0 : smooth((s - 7) / 2.6);
    const high = up * 0.36 + (up >= 1 ? Math.sin(t * 1.1 + ph) * 0.008 : 0);
    pole.scale.y = Math.max(0.001, high);
    pole.position.y = BASE + high / 2;
    sun.position.set(SX, BASE + 0.068 + high, 0);
    sun.scale.setScalar(0.35 + 0.65 * up);
    sun.rotation.set(0, up * 5 + t * 0.35 * up, 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the gardens: marbles, vases, clipped yews

const lathe = (points, seg, c, x, y, z, o) => P(turned(points.map(([r, h]) => [mm(r), mm(h)]), seg), c, x, y, z, o);

/** A marble figure standing on y, facing +z: `hands` are where its two hands are, from its feet. */
function marbleFigure(c, y, hands = [[-0.03, 0.05, 0.01], [0.03, 0.05, 0.01]], head = [0, 0.112, 0]) {
  const parts = [
    cyl(0.013, 0.021, 0.062, 6, c, 0, y, 0),
    cyl(0.017, 0.013, 0.034, 6, c, 0, y + 0.06, 0),
    ball(0.016, c, head[0], y + head[1], head[2], null, 6, 4),
  ];
  hands.forEach((h, i) => parts.push(beam([i ? 0.017 : -0.017, y + 0.088, 0], [h[0], y + h[1], h[2]], 0.008, c, FLAT)));
  return parts;
}

/**
 * A white marble on its pedestal along the green carpet, by `seed` (0 to 5), each with its own
 * outline and something of its own going on: a huntress with her bow and hound (a sparrow on her
 * head), a flower goddess (somebody has hung a real wreath on her arm), a strong man leaning on
 * his club (a gardener's hat on it), a messenger on tiptoe on a ball (a pigeon on his hand), a
 * river god lying by his urn (a cat asleep against him), a faun at his pipes (ivy up the plinth).
 */
export function vaStatue({ seed = 0 } = {}) {
  const g = group();
  const k = ((seed % 6) + 6) % 6;
  const c = K.marble;
  const s = K.stoneShade;
  const square = (w, h) => [blk(w + 0.02, 0.012, w + 0.02, s), blk(w, h - 0.02, w, K.carved, 0, 0.012, 0), blk(w + 0.014, 0.008, w + 0.014, s, 0, h - 0.008, 0, FLAT)];
  const round = (r, h) => [cyl(r + 0.01, r + 0.012, 0.012, 8, s), cyl(r, r, h - 0.02, 8, K.carved, 0, 0.012, 0), cyl(r + 0.007, r + 0.007, 0.008, 8, s, 0, h - 0.008, 0, FLAT)];
  if (k === 0) {
    g.add(...square(0.066, 0.078), ...marbleFigure(c, 0.078, [[-0.052, 0.1, 0.012], [0.03, 0.135, -0.02]]));
    g.add(P(G.tor(0.036, 0.003, 3, 6, Math.PI), c, -0.052, 0.178, 0.012, { r: [0, 0, RIGHT], noCast: true }));
    g.add(box(0.012, 0.03, 0.01, c, 0.012, 0.165, -0.02, FLAT)); // her quiver
    g.add(box(0.03, 0.014, 0.012, c, 0.014, 0.096, 0.03), box(0.012, 0.012, 0.01, c, 0.032, 0.107, 0.03), box(0.004, 0.012, 0.004, c, 0, 0.106, 0.03, { r: [0, 0, 0.5], noCast: true }));
    g.add(box(0.013, 0.009, 0.008, '#8a5a3c', 0, 0.21, 0, FLAT), box(0.005, 0.004, 0.004, K.goldDeep, 0.009, 0.211, 0, FLAT));
  } else if (k === 1) {
    g.add(...round(0.036, 0.07), ...marbleFigure(c, 0.07, [[-0.02, 0.07, 0.022], [0.058, 0.1, 0.012]]));
    g.add(cyl(0.016, 0.011, 0.016, 6, c, -0.022, 0.126, 0.026)); // her basket
    g.add(ball(0.007, c, -0.026, 0.146, 0.026, FLAT), ball(0.007, c, -0.016, 0.147, 0.03, FLAT));
    g.add(P(G.tor(0.016, 0.005, 4, 8), '#ff86ad', 0.05, 0.152, 0.012, { r: [0.2, 0, 0], noCast: true }));
    g.add(ball(0.005, '#ffd24d', 0.05, 0.136, 0.016, FLAT), ball(0.005, K.white, 0.063, 0.148, 0.016, FLAT));
    g.add(P(G.tor(0.019, 0.004, 3, 7), c, 0, 0.196, 0, { r: [RIGHT, 0, 0], noCast: true }));
  } else if (k === 2) {
    g.add(...square(0.076, 0.062));
    const man = put(marbleFigure(c, 0, [[-0.04, 0.058, 0.004], [0.036, 0.1, 0.01]]), 0.008, 0.062, 0, 0, 1.12);
    man.rotation.z = -0.1;
    g.add(man);
    g.add(P(G.cyl(0.006, 0.013, 0.088, 5), c, -0.036, 0.106, 0.004, { r: [0, 0, -0.1] }));
    g.add(box(0.03, 0.05, 0.006, c, 0.012, 0.13, -0.02, { r: [0.15, 0, 0.2], noCast: true })); // the lion's skin down his back
    g.add(cyl(0.022, 0.022, 0.004, 8, '#f3cf6b', -0.04, 0.151, 0.004, FLAT), cyl(0.011, 0.012, 0.012, 6, '#f3cf6b', -0.04, 0.154, 0.004, FLAT), cyl(0.0125, 0.0125, 0.004, 6, K.red, -0.04, 0.155, 0.004, FLAT));
  } else if (k === 3) {
    g.add(...round(0.03, 0.09), ball(0.016, c, 0, 0.102, 0, null, 6, 4));
    const he = put(marbleFigure(c, 0, [[-0.05, 0.062, -0.01], [0.034, 0.168, 0.006]]), 0, 0.114, 0, 0, 0.95);
    he.rotation.set(0.12, 0, -0.14);
    he.add(box(0.016, 0.006, 0.004, c, -0.02, 0.124, 0, { r: [0, 0, 0.5], noCast: true }), box(0.016, 0.006, 0.004, c, 0.02, 0.124, 0, { r: [0, 0, -0.5], noCast: true }));
    he.add(box(0.006, 0.05, 0.006, c, -0.012, 0.03, -0.03, { r: [0.9, 0, 0], noCast: true })); // the leg that flies behind
    g.add(he);
    g.add(box(0.016, 0.011, 0.01, '#8d93a8', 0.058, 0.286, 0, FLAT), box(0.007, 0.007, 0.007, '#6f7690', 0.068, 0.293, 0, FLAT), box(0.012, 0.003, 0.008, '#6f7690', 0.048, 0.286, 0, { r: [0, 0, 0.4], noCast: true }));
  } else if (k === 4) {
    g.add(blk(0.19, 0.012, 0.09, s), blk(0.17, 0.04, 0.072, K.carved, 0, 0.012, 0), blk(0.18, 0.008, 0.082, s, 0, 0.052, 0, FLAT));
    g.add(P(G.cyl(0.02, 0.014, 0.085, 6), c, -0.03, 0.078, 0, { r: [0, 0, RIGHT + 0.12] })); // his legs along the plinth
    g.add(P(G.cyl(0.018, 0.02, 0.05, 6), c, 0.03, 0.092, 0, { r: [0, 0, 0.75] }));
    g.add(ball(0.017, c, 0.058, 0.128, 0, null, 6, 4), box(0.014, 0.02, 0.016, c, 0.056, 0.106, 0.004, FLAT)); // head and beard
    g.add(beam([0.04, 0.105, 0.012], [0.07, 0.066, 0.02], 0.008, c, FLAT));
    g.add(P(G.cyl(0.011, 0.018, 0.036, 6), c, 0.074, 0.074, 0.006, { r: [0, 0, -1.2] })); // the urn he pours from
    g.add(box(0.012, 0.05, 0.003, '#8fdcf7', 0.098, 0.045, 0.006, FLAT), cyl(0.03, 0.03, 0.003, 8, '#8fdcf7', 0.11, 0, 0.006, FLAT));
    g.add(box(0.03, 0.012, 0.016, '#e08a3c', -0.045, 0.066, 0.026, FLAT), ball(0.008, '#e08a3c', -0.028, 0.068, 0.028, FLAT), box(0.02, 0.004, 0.004, '#e08a3c', -0.058, 0.063, 0.036, { r: [0, 0.6, 0], noCast: true }));
  } else {
    const plinth = put(square(0.06, 0.07), 0, 0, 0, 0.2);
    plinth.rotation.z = 0.05;
    g.add(plinth);
    g.add(box(0.008, 0.05, 0.008, c, -0.012, 0.094, 0, { r: [0, 0, 0.25] }), box(0.008, 0.05, 0.008, c, 0.014, 0.094, 0.006, { r: [0.3, 0, -0.3] })); // goat's legs
    g.add(cyl(0.017, 0.013, 0.04, 6, c, 0, 0.116, 0), ball(0.016, c, 0, 0.17, 0.004, null, 6, 4));
    g.add(cone(0.004, 0.014, 4, c, -0.009, 0.182, 0, FLAT), cone(0.004, 0.014, 4, c, 0.009, 0.182, 0, FLAT));
    g.add(beam([-0.017, 0.148, 0], [-0.006, 0.158, 0.022], 0.007, c, FLAT), beam([0.017, 0.148, 0], [0.006, 0.158, 0.022], 0.007, c, FLAT));
    g.add(box(0.022, 0.005, 0.005, c, 0, 0.16, 0.024, { r: [0, 0, 0.3], noCast: true }));
    [[0.031, 0.02, 0.012], [0.031, 0.04, -0.01], [0.02, 0.058, 0.031], [-0.006, 0.03, 0.031], [0.031, 0.062, 0.016], [0.006, 0.074, 0.03]].forEach(([x, y, z], i) => g.add(box(0.012, 0.012, 0.004, i % 2 ? K.green : K.greenLight, x, y, z, { r: [0, x > 0.03 ? RIGHT : 0, i], noCast: true })));
  }
  return g;
}

/**
 * A great garden vase on its plinth, by `seed` (0 to 4): a white amphora with handles (a bird
 * drinks from it), a gilded bowl spilling flowers, a blue-and-white porcelain jar with its lid, a
 * bronze urn hung with a golden garland, a wide marble krater (a child hides behind it).
 */
export function vaVase({ seed = 0 } = {}) {
  const g = group();
  const k = ((seed % 5) + 5) % 5;
  if (k === 0) {
    g.add(blk(0.085, 0.01, 0.085, K.stoneShade), blk(0.066, 0.044, 0.066, K.carved, 0, 0.01, 0), blk(0.078, 0.008, 0.078, K.stoneShade, 0, 0.054, 0, FLAT));
    g.add(lathe([[0.014, 0], [0.02, 0.01], [0.012, 0.022], [0.038, 0.07], [0.032, 0.108], [0.014, 0.128], [0.023, 0.142], [0.016, 0.142]], 8, K.marble, 0, 0.062, 0));
    for (const sx of [-1, 1]) g.add(P(G.tor(0.016, 0.0035, 3, 5, Math.PI), K.marble, sx * 0.028, 0.176, 0, { r: [0, 0, -sx * RIGHT], noCast: true }));
    g.add(box(0.012, 0.008, 0.007, '#3b3440', 0.014, 0.21, 0.01, { r: [0, 0, -0.5], noCast: true }), box(0.006, 0.003, 0.003, K.goldDeep, 0.006, 0.207, 0.01, FLAT));
  } else if (k === 1) {
    g.add(cyl(0.04, 0.044, 0.012, 8, K.stoneShade), cyl(0.03, 0.034, 0.05, 8, K.carved, 0, 0.012, 0));
    g.add(lathe([[0.02, 0], [0.011, 0.016], [0.03, 0.034], [0.058, 0.058], [0.06, 0.066], [0.05, 0.066]], 8, gold(), 0, 0.062, 0));
    const r = rng(seed + 3);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU;
      const out = i < 6 ? 0.036 : 0.012;
      g.add(P(G.ico(0.014, 0), ['#ff5d6c', '#ff9fc4', '#fffaf0'][i % 3], Math.sin(a) * out, 0.134 + (i < 6 ? 0 : 0.012) + r() * 0.006, Math.cos(a) * out, { r: [i, i * 2, 0], noCast: true }));
    }
    g.add(box(0.008, 0.04, 0.006, K.greenLight, 0.058, 0.108, 0.012, { r: [0, 0, -0.25], noCast: true }), ball(0.007, '#ff5d6c', 0.064, 0.09, 0.012, FLAT));
  } else if (k === 2) {
    g.add(blk(0.08, 0.03, 0.08, K.carved), blk(0.09, 0.006, 0.09, '#3f6fd0', 0, 0.03, 0, FLAT));
    g.add(lathe([[0.02, 0], [0.036, 0.03], [0.038, 0.066], [0.022, 0.098], [0.026, 0.108]], 8, K.white, 0, 0.036, 0));
    g.add(cyl(0.0385, 0.037, 0.02, 8, '#3f6fd0', 0, 0.076, 0, FLAT), cyl(0.027, 0.03, 0.01, 8, '#3f6fd0', 0, 0.044, 0, FLAT));
    g.add(lathe([[0.03, 0], [0.026, 0.012], [0.008, 0.024], [0, 0.026]], 8, '#3f6fd0', 0, 0.144, 0), ball(0.007, gold(), 0, 0.174, 0, FLAT));
    for (let i = 0; i < 4; i++) g.add(box(0.008, 0.008, 0.003, '#3f6fd0', Math.sin(i * RIGHT + 0.4) * 0.034, 0.118, Math.cos(i * RIGHT + 0.4) * 0.034, { r: [0, i * RIGHT + 0.4, 0.8], noCast: true }));
  } else if (k === 3) {
    g.add(blk(0.06, 0.01, 0.06, K.stoneShade), P(frustum(0.05, 0.05, 0.036, 0.036, 0.09), K.carved, 0, 0.01, 0), blk(0.05, 0.008, 0.05, K.stoneShade, 0, 0.1, 0, FLAT));
    g.add(lathe([[0.012, 0], [0.008, 0.012], [0.03, 0.036], [0.034, 0.064], [0.018, 0.082], [0.027, 0.092], [0.01, 0.1], [0, 0.116]], 8, K.bronze, 0, 0.108, 0));
    g.add(P(G.tor(0.036, 0.005, 4, 8), gold(), 0, 0.158, 0, { r: [RIGHT + 0.25, 0, 0], noCast: true }));
    for (const sx of [-1, 1]) g.add(P(G.tor(0.009, 0.004, 3, 6), gold(), sx * 0.034, 0.184, 0, { r: [0, RIGHT, 0], noCast: true }));
    g.add(box(0.03, 0.004, 0.012, K.red, 0.02, 0.146, 0.034, { r: [0.3, 0, -0.5], noCast: true }));
  } else {
    g.add(blk(0.1, 0.012, 0.1, K.stoneShade), blk(0.08, 0.03, 0.08, K.carved, 0, 0.012, 0));
    g.add(lathe([[0.022, 0], [0.014, 0.016], [0.034, 0.034], [0.052, 0.092], [0.06, 0.1], [0.05, 0.1]], 8, K.marble, 0, 0.042, 0));
    g.add(cyl(0.0445, 0.039, 0.016, 8, K.stoneShade, 0, 0.094, 0, FLAT));
    for (const sx of [-1, 1]) g.add(box(0.014, 0.008, 0.012, K.marble, sx * 0.052, 0.112, 0, FLAT));
    g.add(...childParts('#ff8f5c', SKIN[0], -0.03, 0, -0.085), cyl(0.014, 0.016, 0.006, 6, '#f3cf6b', -0.03, 0.094, -0.085, FLAT));
    g.add(P(G.ico(0.012, 0), K.red, 0.055, 0.012, 0.07));
  }
  return g;
}

const GREENS = ['#1c8c4a', '#2f9d55', '#17794a', '#3aa85e'];
/**
 * A clipped yew in a round of raked earth, by `seed` (0 to 7) each of another cut: cone on ball on
 * drum, a twist (the shears still in it), a cube under a ball, three tiers (the top one not yet
 * cut, a ladder against it), an obelisk, a bird (a real blackbird looking at it), a grooved drum
 * under a hat, a mushroom (a child reading under it).
 */
export function vaClipped({ seed = 0 } = {}) {
  const g = group();
  const k = ((seed % 8) + 8) % 8;
  const c = GREENS[(k * 3 + 1) % 4];
  const stem = (y, h) => cyl(0.007, 0.009, h, 5, K.woodDark, 0, y, 0);
  g.add(cyl(0.056, 0.06, 0.005, 8, '#b08a62', 0, 0, 0, FLAT));
  if (k === 0) {
    g.add(stem(0, 0.03), cyl(0.05, 0.052, 0.05, 8, c, 0, 0.026, 0), P(G.ico(0.04, 1), c, 0, 0.112, 0), cone(0.034, 0.11, 8, c, 0, 0.14, 0));
  } else if (k === 1) {
    g.add(stem(0, 0.03));
    for (let i = 0; i < 7; i++) g.add(cyl((0.05 - i * 0.0055) * 0.78, 0.05 - i * 0.0055, 0.03, 6, c, Math.sin(i * 1.1) * 0.013, 0.02 + i * 0.03, Math.cos(i * 1.1) * 0.013, { r: [0, i * 0.5, 0] }));
    g.add(P(G.ico(0.016, 0), c, 0, 0.24, 0));
    g.add(box(0.004, 0.05, 0.004, '#c9d2de', 0.04, 0.1, 0.02, { r: [0, 0, -0.9], noCast: true }), box(0.004, 0.05, 0.004, '#c9d2de', 0.04, 0.106, 0.02, { r: [0, 0, -1.2], noCast: true }), box(0.02, 0.006, 0.006, K.red, 0.066, 0.118, 0.02, { r: [0, 0, 0.5], noCast: true }));
    for (let i = 0; i < 4; i++) g.add(box(0.01, 0.004, 0.008, c, 0.05 + dice(i) * 0.03, 0.006, 0.03 + dice(i + 4) * 0.04, { r: [0, i, 0], noCast: true }));
  } else if (k === 2) {
    g.add(stem(0, 0.024), blk(0.088, 0.086, 0.088, c, 0, 0.02, 0, { r: [0, 0.35, 0] }), stem(0.106, 0.03), P(G.ico(0.036, 1), c, 0, 0.166, 0));
  } else if (k === 3) {
    g.add(stem(0, 0.2), cyl(0.058, 0.064, 0.034, 8, c, 0, 0.026, 0), cyl(0.044, 0.05, 0.03, 8, c, 0, 0.09, 0));
    g.add(P(G.ico(0.04, 1), '#6fce6a', 0, 0.172, 0, { s: [1, 0.85, 1] }), box(0.008, 0.03, 0.008, '#6fce6a', 0.02, 0.212, 0.01, { r: [0.3, 0, -0.4], noCast: true }), box(0.008, 0.026, 0.008, '#6fce6a', -0.022, 0.206, -0.006, { r: [0, 0, 0.5], noCast: true }));
    g.add(beam([0.1, 0, -0.016], [0.04, 0.17, -0.016], 0.005, K.wood), beam([0.1, 0, 0.016], [0.04, 0.17, 0.016], 0.005, K.wood));
    for (let i = 1; i < 5; i++) g.add(box(0.004, 0.004, 0.034, K.wood, 0.1 - i * 0.012, i * 0.034, 0, FLAT));
  } else if (k === 4) {
    g.add(blk(0.07, 0.05, 0.07, c, 0, 0.004, 0), P(frustum(0.06, 0.06, 0.014, 0.014, 0.19), c, 0, 0.054, 0), P(G.ico(0.014, 0), c, 0, 0.25, 0));
  } else if (k === 5) {
    g.add(stem(0, 0.03), cyl(0.046, 0.05, 0.06, 8, c, 0, 0.024, 0));
    g.add(P(G.ico(0.036, 1), c, 0, 0.114, 0, { s: [1.3, 0.9, 0.9] }), box(0.016, 0.05, 0.016, c, 0.036, 0.15, 0, { r: [0, 0, -0.3] }), P(G.ico(0.015, 0), c, 0.05, 0.182, 0));
    g.add(cone(0.006, 0.02, 4, c, 0.07, 0.172, 0, { r: [0, 0, -RIGHT], noCast: true }), box(0.05, 0.03, 0.036, c, -0.056, 0.134, 0, { r: [0, 0, -0.5] }));
    g.add(box(0.016, 0.01, 0.009, K.black, 0.1, 0.012, 0.03, FLAT), box(0.007, 0.007, 0.007, K.black, 0.092, 0.02, 0.03, FLAT), box(0.006, 0.003, 0.003, K.goldDeep, 0.086, 0.02, 0.03, FLAT));
  } else if (k === 6) {
    g.add(stem(0, 0.03), cyl(0.042, 0.042, 0.06, 8, c, 0, 0.026, 0), cyl(0.028, 0.028, 0.014, 8, '#146b3d', 0, 0.086, 0), cyl(0.042, 0.042, 0.034, 8, c, 0, 0.1, 0), cone(0.054, 0.08, 8, c, 0, 0.134, 0));
  } else {
    g.add(stem(0, 0.11), P(G.dome(0.074, 8, 3), c, 0, 0.104, 0, { s: [1, 0.75, 1] }), cyl(0.074, 0.06, 0.012, 8, c, 0, 0.093, 0));
    g.add(...childParts('#6fb7e8', SKIN[1], 0.03, 0, 0.032), box(0.022, 0.003, 0.016, K.white, 0.03, 0.04, 0.056, { r: [0.6, 0, 0], noCast: true }));
  }
  return g;
}

/**
 * A garden pavilion. kind 0: a round music room of eight marble columns under a slate dome with
 * gilded ribs, somebody at the harpsichord and somebody singing to it. kind 1: the boathouse of
 * the King's little fleet, its three arches toward +z (set that side on the water): a hull hauled
 * out on the slip and being gilded, oars against the wall, the flag of the galleys on the roof.
 */
export function vaPavilion({ kind = 0 } = {}) {
  const g = group();
  if (kind === 0) {
    g.add(cyl(0.176, 0.186, 0.012, 8, K.stoneShade), cyl(0.158, 0.164, 0.012, 8, K.carved, 0, 0.012, 0));
    g.add(P(star(0.05, 0.12, 8), '#3f6fd0', 0, 0.0245, 0, { r: [-RIGHT, 0, 0], noCast: true }));
    for (let i = 0; i < 8; i++) {
      const x = Math.sin(i * TAU / 8) * 0.138;
      const z = Math.cos(i * TAU / 8) * 0.138;
      g.add(cyl(0.008, 0.01, 0.15, 6, K.marble, x, 0.024, z), blk(0.026, 0.008, 0.026, K.carved, x, 0.174, z, { r: [0, i * TAU / 8, 0], noCast: true }));
      g.add(beam([Math.sin(i * TAU / 8) * 0.152, 0.204, Math.cos(i * TAU / 8) * 0.152], [Math.sin(i * TAU / 8) * 0.05, 0.3, Math.cos(i * TAU / 8) * 0.05], 0.006, gold(), FLAT));
    }
    g.add(cyl(0.158, 0.158, 0.018, 8, K.carved, 0, 0.182, 0), cyl(0.164, 0.164, 0.006, 8, gold(), 0, 0.198, 0, FLAT));
    g.add(lathe([[0.152, 0], [0.136, 0.04], [0.1, 0.074], [0.05, 0.096], [0.018, 0.102], [0.018, 0.122], [0.026, 0.126], [0, 0.14]], 8, K.slate, 0, 0.204, 0));
    g.add(P(G.tor(0.014, 0.003, 3, 7), gold(), 0, 0.36, 0, FLAT), cyl(0.003, 0.003, 0.03, 4, gold(), 0, 0.342, 0, FLAT));
    // the harpsichord, its lid up, and the two who make the music
    g.add(box(0.085, 0.014, 0.04, '#b24a3a', 0.012, 0.074, -0.02), box(0.085, 0.003, 0.04, gold(), 0.012, 0.1, -0.038, { r: [1.0, 0, 0], noCast: true }), box(0.03, 0.004, 0.012, K.white, -0.02, 0.083, 0.004, FLAT));
    for (const [x, z] of [[-0.024, -0.034], [0.048, -0.034], [0.048, -0.006], [-0.024, -0.006]]) g.add(box(0.005, 0.044, 0.005, gold(), x, 0.046, z, FLAT));
    g.add(put(sirParts('#7a3fa0', { hat: null, trim: K.white }), -0.02, 0.016, 0.05, Math.PI, 0.78));
    g.add(put(ladyParts('#ffd36b', { trim: K.red, head: SKIN[1] }), 0.075, 0.024, 0.045, -0.6, 0.78), box(0.024, 0.003, 0.018, K.white, 0.062, 0.098, 0.066, { r: [0.7, -0.6, 0], noCast: true }));
  } else {
    const W = 0.38;
    const D = 0.18;
    const H = 0.11;
    g.add(core(0, 0, W, D, H));
    skin(g, 0, D / 2, 0, W, H, [[-0.12, 0.004, 0.086, 0.086, 1], [0, 0.004, 0.086, 0.086, 1], [0.12, 0.004, 0.086, 0.086, 1]], K.stone, { t: 0.016, arc: 4 });
    skin(g, 0, -D / 2, Math.PI, W, H, [[-0.1, 0.04, 0.03, 0.04, 0], [0.1, 0.04, 0.03, 0.04, 0]], K.stone);
    skin(g, W / 2, 0, RIGHT, D, H, [[0, 0.03, 0.034, 0.05, 1]], K.stoneShade);
    skin(g, -W / 2, 0, -RIGHT, D, H, [[0, 0.03, 0.034, 0.05, 1]], K.stoneShade);
    g.add(belt(0, 0, W, D, H, K.carved), ...mansard(0, 0, W + 0.024, D + 0.024, H + 0.008, 0.075, { inx: 0.07, inz: 0.098 }));
    for (const x of [-0.06, 0.06]) g.add(blk(0.012, H, 0.008, K.carved, x, 0, D / 2 + 0.004, FLAT));
    g.add(...chimney(-0.12, H + 0.03, -0.03, 0.07), ...dormer(0.07, H + 0.02, D / 2 - 0.02, 0.026, 0.026, K.carved));
    // the flag of the galleys
    g.add(cyl(0.003, 0.003, 0.11, 4, K.woodDark, 0.1, H + 0.07, 0, FLAT), box(0.05, 0.03, 0.003, K.red, 0.127, H + 0.16, 0, FLAT), box(0.05, 0.008, 0.0035, gold(), 0.127, H + 0.16, 0, FLAT));
    // the slip, and a hull on it getting its gold
    g.add(box(0.1, 0.008, 0.12, K.wood, 0.12, 0.004, D / 2 + 0.06, FLAT));
    const hull = group(0.12, 0.012, D / 2 + 0.03);
    hull.rotation.y = RIGHT;
    hull.add(P(polySlab([[-0.09, 0], [-0.06, 0.02], [0.05, 0.022], [0.1, 0], [0.05, -0.022], [-0.06, -0.02]], 0, 0.022), K.black), box(0.11, 0.006, 0.044, gold(), -0.005, 0.02, 0, FLAT), box(0.008, 0.04, 0.006, gold(), 0.098, 0.03, 0, { r: [0, 0, -0.5], noCast: true }));
    g.add(hull);
    g.add(put(sirParts('#d9c9a3', { hat: '#f3cf6b', wig: '#8a5a3c', trim: K.wood, head: SKIN[1] }), 0.05, 0, D / 2 + 0.085, 1.2, 0.9));
    g.add(cyl(0.012, 0.01, 0.016, 6, '#c9d2de', 0.03, 0, D / 2 + 0.13, FLAT), cyl(0.01, 0.01, 0.003, 6, gold(), 0.03, 0.015, D / 2 + 0.13, FLAT));
    // oars against the wall, each of another colour, and a coil of rope
    [K.red, K.blue, '#f3cf6b'].forEach((tint, i) => {
      const x = -0.19 + i * 0.016;
      g.add(beam([x, 0, D / 2 + 0.03 + i * 0.006], [x, 0.15 - i * 0.012, D / 2 + 0.012], 0.005, K.wood, FLAT), box(0.012, 0.034, 0.004, tint, x, 0.134 - i * 0.012, D / 2 + 0.014, FLAT));
    });
    g.add(P(G.tor(0.014, 0.005, 4, 8), '#d9c9a3', -0.1, 0.006, D / 2 + 0.05, { r: [RIGHT, 0, 0], noCast: true }));
    // the bows of a gondola looking out of the middle arch
    g.add(box(0.03, 0.012, 0.05, K.black, 0, 0.012, D / 2 + 0.012), box(0.006, 0.04, 0.012, gold(), 0, 0.036, D / 2 + 0.04, { r: [0.5, 0, 0], noCast: true }));
  }
  return g;
}

/**
 * A painter at his easel under a big parasol, facing +z (set that way toward what he paints): the
 * fountain coming along in gold and blue on the canvas, his brush hand at work, the paint box
 * open by the stool, his dog asleep in the shade.
 */
export function vaPainter() {
  const g = group();
  g.add(beam([-0.03, 0, 0.1], [0, 0.15, 0.085], 0.005, K.wood), beam([0.03, 0, 0.1], [0, 0.15, 0.085], 0.005, K.wood), beam([0, 0, 0.04], [0, 0.15, 0.085], 0.005, K.wood));
  const canvas = group(0, 0.096, 0.086);
  canvas.rotation.x = 0.16;
  canvas.add(box(0.084, 0.064, 0.005, K.white), box(0.076, 0.022, 0.002, '#8fdcf7', 0, -0.016, -0.0035, FLAT), box(0.076, 0.014, 0.002, K.greenLight, 0, 0.022, -0.0035, FLAT));
  canvas.add(box(0.026, 0.02, 0.0025, K.gold, -0.006, -0.002, -0.004, FLAT), box(0.004, 0.03, 0.0025, K.white, 0.012, 0.006, -0.004, FLAT), box(0.012, 0.012, 0.0025, K.gold, -0.026, 0.004, -0.004, FLAT));
  g.add(canvas, box(0.09, 0.005, 0.012, K.wood, 0, 0.062, 0.088, FLAT));
  g.add(cyl(0.016, 0.016, 0.006, 6, K.wood, 0, 0.036, 0, FLAT), box(0.004, 0.036, 0.004, K.woodDark, 0.01, 0.018, 0.008, FLAT), box(0.004, 0.036, 0.004, K.woodDark, -0.01, 0.018, 0.008, FLAT), box(0.004, 0.036, 0.004, K.woodDark, 0, 0.018, -0.012, FLAT));
  const him = put(sirParts('#7fa8d8', { hat: null, wig: '#5f3d2a', trim: K.white }), 0, 0.012, 0, 0, 0.92);
  g.add(him, P(G.sph(0.03, 6, 4), K.red, 0.004, 0.152, -0.004, { s: [1.15, 0.5, 1.1], noCast: true }));
  g.add(cyl(0.02, 0.02, 0.003, 7, K.wood, -0.034, 0.088, 0.03, { r: [0.3, 0, 0.2], noCast: true }));
  [K.red, K.gold, K.blue, K.white].forEach((tint, i) => g.add(ball(0.004, tint, -0.044 + i * 0.007, 0.091, 0.03 + (i % 2) * 0.008, FLAT)));
  const arm = ghost(live(group(0.02, 0.092, 0.012, beam([0, 0, 0], [0.012, 0.014, 0.04], 0.007, '#7fa8d8', FLAT), beam([0.012, 0.014, 0.04], [0.008, 0.022, 0.066], 0.003, K.woodDark, FLAT))));
  g.add(arm);
  // the parasol, the paint box, the dog
  g.add(beam([-0.07, 0, -0.04], [-0.04, 0.24, -0.01], 0.005, K.wood), P(G.cone(0.1, 0.04, 8), '#fff1d6', -0.04, 0.25, -0.01, { r: [0.1, 0, -0.12] }), P(G.cone(0.05, 0.022, 8), K.red, -0.041, 0.262, -0.011, { r: [0.1, 0, -0.12], noCast: true }));
  g.add(box(0.04, 0.012, 0.028, K.woodDark, 0.06, 0.006, 0.01), box(0.04, 0.003, 0.028, K.wood, 0.06, 0.024, -0.006, { r: [-1.1, 0, 0], noCast: true }));
  [K.red, K.blue, K.gold].forEach((tint, i) => g.add(box(0.008, 0.004, 0.016, tint, 0.048 + i * 0.012, 0.014, 0.01, FLAT)));
  g.add(box(0.04, 0.016, 0.02, '#f6ecd9', -0.08, 0.008, 0.04, { r: [0, 0.4, 0] }), box(0.016, 0.014, 0.016, '#f6ecd9', -0.058, 0.01, 0.052, FLAT), box(0.008, 0.004, 0.008, '#8a5a3c', -0.056, 0.019, 0.047, FLAT), box(0.02, 0.005, 0.005, '#f6ecd9', -0.1, 0.004, 0.026, { r: [0, 1, 0], noCast: true }));
  g.userData.tick = (env, ph) => {
    arm.rotation.set(Math.sin(env.t * 2.3 + ph) * 0.16, Math.sin(env.t * 3.1 + ph) * 0.3, 0);
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A gardener of the park, by `seed`: 0 wheels a barrow of clippings, his rake across it; 1 is up
 * a pair of steps with long shears that open and shut (stand him by a tree); 2 two boys carry an
 * orange tree in its white box between poles.
 */
export function vaGardener({ seed = 0 } = {}) {
  const g = group();
  const k = ((seed % 3) + 3) % 3;
  const smock = (tint, o) => sirParts(tint, { hat: '#f3cf6b', wig: '#8a5a3c', trim: K.wood, legs: '#6b7f9a', ...o });
  if (k === 0) {
    const man = put(smock('#6fa86a'), -0.07, 0, 0, RIGHT);
    man.rotation.z = -0.12;
    g.add(man);
    g.add(P(frustum(0.05, 0.04, 0.074, 0.056, 0.03), K.wood, 0.01, 0.03, 0), P(G.cyl(0.02, 0.02, 0.008, 8), K.woodDark, 0.06, 0.02, 0, { r: [RIGHT, 0, 0] }));
    g.add(beam([-0.05, 0.058, 0.022], [0.03, 0.036, 0.022], 0.005, K.woodDark, FLAT), beam([-0.05, 0.058, -0.022], [0.03, 0.036, -0.022], 0.005, K.woodDark, FLAT), box(0.005, 0.03, 0.005, K.woodDark, -0.02, 0.015, 0.018, FLAT), box(0.005, 0.03, 0.005, K.woodDark, -0.02, 0.015, -0.018, FLAT));
    [[0, 0.07, 0.006], [0.02, 0.066, -0.01], [-0.006, 0.064, -0.012], [0.024, 0.07, 0.012]].forEach(([x, y, z], i) => g.add(P(G.ico(0.016, 0), GREENS[i], x, y, z, { r: [i, i, 0], noCast: true })));
    g.add(beam([-0.03, 0.07, 0.03], [0.07, 0.09, -0.03], 0.004, K.wood, FLAT), box(0.004, 0.012, 0.03, K.woodDark, 0.072, 0.086, -0.03, { r: [0, 0.5, 0], noCast: true }));
  } else if (k === 1) {
    g.add(beam([-0.03, 0, 0.02], [0, 0.1, 0.02], 0.005, K.wood), beam([-0.03, 0, -0.02], [0, 0.1, -0.02], 0.005, K.wood), beam([0.04, 0, 0.02], [0, 0.1, 0.02], 0.005, K.wood), beam([0.04, 0, -0.02], [0, 0.1, -0.02], 0.005, K.wood));
    g.add(box(0.03, 0.005, 0.05, K.wood, 0, 0.1, 0), box(0.004, 0.004, 0.044, K.wood, -0.018, 0.04, 0, FLAT), box(0.004, 0.004, 0.044, K.wood, -0.009, 0.07, 0, FLAT));
    g.add(put(smock('#d98a4a', { head: SKIN[2] }), 0, 0.102, 0, RIGHT, 0.9));
    const blades = [1, -1].map((s) => {
      const b = ghost(live(group(0.03, 0.19, 0, box(0.07, 0.005, 0.004, '#c9d2de', 0.03, 0, 0, FLAT), box(0.03, 0.006, 0.006, K.woodDark, -0.014, 0, 0, FLAT))));
      g.add(b);
      return { b, s };
    });
    g.userData.tick = (env, ph) => {
      const open = 0.12 + Math.max(0, Math.sin(env.t * 5 + ph)) * 0.3;
      for (const { b, s } of blades) b.rotation.z = s * open + 0.1;
    };
    g.userData.tick(STILL, 0);
  } else {
    g.add(put(smock('#6f8fd0', { head: SKIN[1] }), -0.09, 0, 0, RIGHT, 0.82), put(smock('#b86a8a', { hat: K.red }), 0.09, 0, 0, -RIGHT, 0.82));
    g.add(beam([-0.1, 0.07, 0.028], [0.1, 0.07, 0.028], 0.005, K.wood, FLAT), beam([-0.1, 0.07, -0.028], [0.1, 0.07, -0.028], 0.005, K.wood, FLAT));
    g.add(blk(0.05, 0.046, 0.05, K.white, 0, 0.04, 0), box(0.054, 0.006, 0.054, '#9fd6c9', 0, 0.064, 0, FLAT), cyl(0.005, 0.006, 0.05, 5, K.woodDark, 0, 0.086, 0));
    g.add(P(G.ico(0.04, 1), K.green, 0, 0.165, 0));
    [[0.03, 0.17, 0.02], [-0.02, 0.19, 0.022], [0.006, 0.15, -0.036], [-0.034, 0.156, -0.012], [0.02, 0.198, -0.01]].forEach(([x, y, z]) => g.add(ball(0.007, '#ff9a2e', x, y, z, FLAT)));
  }
  return g;
}

// ---------------------------------------------------------------- the Grand Canal (face L)

/** When the Apollo fountain begins to play, in seconds after the face is finished. */
const APOLLO_JETS = 1.0;
/** How far the canal's water lies under the land: a scene on the land puts its boats this low. */
const AFLOAT = WATER_Y + 0.004 - TOP_Y;

/** A conch shell, its mouth toward +y: a twisted cone and a lip. */
const conch = (c, x, y, z, r = [0, 0, 0]) => [
  P(G.cone(0.011, 0.04, 5), c, x, y, z, { r, noCast: true }),
  P(G.tor(0.009, 0.003, 3, 6), c, x - Math.sin(r[2]) * 0.02, y + Math.cos(r[2]) * Math.cos(r[0]) * 0.02, z + Math.sin(r[0]) * 0.02, { r: [r[0] + RIGHT, 0, r[2]], noCast: true }),
];

/**
 * The fountain of Apollo, standing in its basin (it floats: give it the water of an oval about
 * 0.52 by 0.42), in the map's directions: the sun god drives his chariot up out of the sea toward
 * the palace in the east, four horses rearing out of the foam before him, two tritons blowing
 * their conches and two sea monsters spouting round him, all in gold. When the face is finished
 * the great jet behind him climbs, then the conches and the monsters begin to play.
 */
export function vaApollo() {
  const g = group();
  const G1 = gold();
  // the rocks of the sea bed and the foam about them
  g.add(P(G.ico(0.1, 1), '#cfd9e4', -0.02, -0.01, 0, { s: [1.5, 0.42, 1.05] }), P(G.ico(0.05, 0), '#b9c7d6', -0.1, 0.01, 0.05, { s: [1, 0.6, 1] }), P(G.ico(0.045, 0), '#b9c7d6', 0.05, 0.004, -0.06, { s: [1.2, 0.5, 1] }));
  [[0.13, 0, 0.11, 0.005], [-0.03, 0, 0.16, 0.004], [0.1, 0.09, 0.05, 0.004], [0.1, -0.09, 0.05, 0.004], [-0.16, 0.12, 0.04, 0.004], [-0.16, -0.12, 0.04, 0.004]].forEach(([x, z, r, t]) => g.add(P(G.tor(mm(r), t, 3, 16), K.white, x, 0.003, z, { r: [RIGHT, 0, 0], noCast: true })));
  // the chariot: a shell on two great wheels, a scroll for its prow
  const car = group(-0.05, 0.03, 0);
  car.add(P(polySlab([[-0.05, 0.034], [0.02, 0.036], [0.05, 0.02], [0.056, 0], [0.05, -0.02], [0.02, -0.036], [-0.05, -0.034], [-0.062, 0]], 0, 0.045, true), G1));
  car.add(P(bar([[0.05, 0.045, 0], [0.074, 0.06, 0], [0.08, 0.09, 0], [0.066, 0.1, 0], [0.058, 0.088, 0]], 0.008, { sides: 5, seg: 12 }), G1));
  car.add(box(0.12, 0.012, 0.08, G1, -0.004, 0.05, 0, FLAT));
  for (const sz of [-1, 1]) {
    car.add(P(G.tor(0.046, 0.007, 4, 12), G1, -0.01, 0.04, sz * 0.046), cyl(0.01, 0.01, 0.012, 6, G1, -0.01, 0.034, sz * 0.046, { r: [RIGHT, 0, 0], noCast: true }));
    for (let i = 0; i < 3; i++) car.add(box(0.088, 0.005, 0.005, G1, -0.01, 0.04, sz * 0.046, { r: [0, 0, (i * Math.PI) / 3], noCast: true }));
  }
  // Apollo, the reins in his left hand, his right flung up; the rays of the sun about his head
  const god = put(marbleFigure(G1, 0, [[0.05, 0.1, 0.02], [-0.02, 0.17, -0.02]]), 0, 0.058, 0, RIGHT, 1.45);
  car.add(god, ...sunDisc(0.05, 10, -0.01, 0.222, 0), box(0.04, 0.045, 0.006, '#ffe08a', -0.02, 0.16, 0.0, { r: [0, RIGHT, 0.35], noCast: true }));
  g.add(car);
  // the four horses leaping out of the water, fanned; each lifts its head another way
  const horses = [[0.11, -0.04, 0.12, 0.42, 'leap'], [0.125, 0.045, -0.1, 0.36, 'leap'], [0.04, -0.125, 0.5, 0.25, 'trot'], [0.045, 0.13, -0.5, 0.5, 'leap']];
  horses.forEach(([x, z, turn, rear, pose], i) => {
    const h = put(horseParts(i % 2 ? K.goldDeep : '#f0b52e', { pose, mane: G1, tail: G1, plume: K.white }), x, -0.04 + i * 0.004, z, turn, 1.25);
    h.rotation.z = rear;
    g.add(h);
    g.add(P(G.tor(0.032, 0.006, 3, 10), K.white, x + 0.01, 0.004, z, { r: [RIGHT, 0, 0], noCast: true }));
  });
  // a triton blowing his conch on each side, behind the chariot
  for (const sz of [-1, 1]) {
    const x = -0.15;
    const z = sz * 0.13;
    g.add(cyl(0.018, 0.026, 0.07, 6, K.goldDeep, x, -0.005, z, { r: [sz * -0.25, 0, 0] }), ball(0.019, K.goldDeep, x, 0.082, z - sz * 0.016, null, 6, 4), P(G.sph(0.02, 6, 4), '#fffaf0', x + 0.008, 0.074, z - sz * 0.012, { s: [0.8, 1.1, 0.8], noCast: true }));
    g.add(P(bar([[x + 0.04, 0.002, z], [x + 0.06, 0.03, z + sz * 0.02], [x + 0.05, 0.056, z + sz * 0.04], [x + 0.03, 0.05, z + sz * 0.05]], 0.009, { sides: 5, seg: 10 }), G1));
    g.add(...conch(G1, x, 0.104, z - sz * 0.03, [-sz * 0.6, 0, 0]), beam([x, 0.06, z], [x, 0.094, z - sz * 0.026], 0.008, G1, FLAT));
    g.add(P(G.tor(0.034, 0.006, 3, 10), K.white, x, 0.004, z, { r: [RIGHT, 0, 0], noCast: true }));
  }
  // two sea monsters, a fish with a gaping mouth and a whale, spouting up from the foam beside the wheels
  for (const sz of [-1, 1]) {
    const x = -0.01;
    const z = sz * 0.16;
    g.add(P(bar([[x - 0.06, -0.01, z + sz * 0.02], [x - 0.03, 0.03, z + sz * 0.01], [x, 0.04, z], [x + 0.02, 0.02, z - sz * 0.01]], 0.013, { sides: 6, seg: 10 }), G1));
    g.add(P(G.cone(0.016, 0.04, 5), G1, x - 0.07, 0.024, z + sz * 0.026, { r: [0, 0, 0.9], noCast: true }), box(0.03, 0.004, 0.022, G1, x - 0.084, 0.04, z + sz * 0.026, { r: [0, 0, 0.6], noCast: true }));
    g.add(P(G.ico(0.017, 0), G1, x + 0.024, 0.028, z - sz * 0.012), ball(0.005, K.black, x + 0.03, 0.04, z - sz * 0.026, FLAT));
  }
  // the jets: one great plume behind him, the conches arching outward, the monsters spouting high
  const jets = [];
  const jet = (x, y, z, h, r, lean = [0, 0], at = 0) => {
    const m = ghost(live(P(G.cone(r, 1, 6), jetMat(), x, y, z, FLAT)));
    m.receiveShadow = false;
    m.rotation.set(lean[0], 0, lean[1]);
    g.add(m);
    jets.push({ m, x, y, z, h, lean, at });
  };
  jet(-0.16, 0.03, 0, 0.5, 0.032, [0, 0], 0);
  jet(-0.16, 0.03, 0, 0.64, 0.014, [0, 0], 0.15);
  jet(-0.15, 0.12, -0.17, 0.17, 0.006, [-0.45, 0], 0.8);
  jet(-0.15, 0.12, 0.17, 0.17, 0.006, [0.45, 0], 0.9);
  jet(0.014, 0.04, -0.172, 0.18, 0.01, [-0.15, 0], 1.3);
  jet(0.014, 0.04, 0.172, 0.18, 0.01, [0.15, 0], 1.4);
  const spray = ghost(live(P(G.ico(1, 1), jetMat(), -0.16, 0.25, 0, FLAT)));
  spray.receiveShadow = false;
  g.add(spray);
  // the water falling back round the great jet: a bell, open at the foot
  const bell = ghost(live(P(geo('vaBell', () => new THREE.CylinderGeometry(0.004, 1, 1, 10, 1, true)), mat('#f2fbff', { transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), -0.16, 0.3, 0, FLAT)));
  bell.receiveShadow = false;
  g.add(bell);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    jets.forEach(({ m, x, y, z, h, lean, at }, i) => {
      const k = s < 0 ? 0 : smooth((s - APOLLO_JETS - at) / 1.3);
      m.visible = k > 0.02;
      const tall = h * k * (1 + Math.sin(env.t * 7 + i * 1.9 + ph) * 0.06);
      m.scale.set(1, Math.max(0.001, tall), 1);
      // a leaning jet grows from its foot along its own lean
      m.position.set(x - Math.sin(lean[1]) * tall / 2, y + Math.cos(lean[0]) * Math.cos(lean[1]) * tall / 2, z + Math.sin(lean[0]) * tall / 2);
    });
    const k = s < 0 ? 0 : smooth((s - APOLLO_JETS) / 1.3);
    spray.visible = k > 0.05;
    const r = 0.034 + 0.006 * Math.sin(env.t * 5 + ph);
    spray.scale.set(r * k + 0.0001, r * 0.55 * k + 0.0001, r * k + 0.0001);
    const top = 0.03 + 0.5 * k * (1 + Math.sin(env.t * 7 + ph) * 0.06);
    spray.position.y = top;
    const fall = smooth((k - 0.4) / 0.6);
    bell.visible = fall > 0.02;
    const drop = Math.max(0.001, (top - 0.2) * fall);
    bell.scale.set(0.055 * fall + 0.0001, drop, 0.055 * fall + 0.0001);
    bell.position.y = top - drop / 2;
  };
  g.userData.tick(STILL, 0);
  return g;
}
vaApollo.level = 'water';

/**
 * The parts of a gondola, bow toward +x, floating at y = 0, about 0.28 long; without its oar.
 * `kind` 0: black, its little black cabin shut, a lady peeping out; 1: black, open, a couple on
 * red cushions under a parasol; 2: the King's own, gilded, a blue canopy with gold fringe.
 */
function gondolaParts(kind) {
  const hull = kind === 2 ? '#1f2a4a' : K.black;
  const trim = kind === 2 ? gold() : '#8a8f9e';
  const parts = [
    P(polySlab([[-0.12, 0], [-0.09, 0.024], [0.05, 0.026], [0.12, 0.004], [0.12, -0.004], [0.05, -0.022], [-0.09, -0.021]], -0.008, 0.026, true), hull),
    box(0.15, 0.004, 0.036, kind === 2 ? '#c9584a' : '#7a4a34', -0.01, 0.019, 0.002, FLAT),
    P(bar([[0.11, 0.01, 0], [0.135, 0.03, 0], [0.15, 0.06, 0]], 0.007, { sides: 4, seg: 6 }), hull),
    P(bar([[-0.11, 0.01, 0], [-0.13, 0.03, 0], [-0.14, 0.055, 0]], 0.007, { sides: 4, seg: 6 }), hull),
    // the iron of the prow: a blade with six teeth, and the stern's curl
    box(0.006, 0.036, 0.004, trim, 0.152, 0.07, 0, FLAT),
    ...[0, 1, 2, 3, 4, 5].map((i) => box(0.014, 0.003, 0.003, trim, 0.16, 0.058 + i * 0.006 - (i === 5 ? 0 : 0), 0, FLAT)),
    box(0.012, 0.008, 0.004, trim, 0.158, 0.09, 0, { r: [0, 0, 0.4], noCast: true }),
    P(G.tor(0.008, 0.002, 3, 6, Math.PI), trim, -0.142, 0.06, 0, { noCast: true }),
    // the forcola, where the oar rests
    box(0.006, 0.03, 0.006, K.wood, -0.085, 0.032, 0.02, FLAT),
  ];
  if (kind === 0) {
    parts.push(blk(0.06, 0.03, 0.036, K.black, 0.015, 0.02, 0), P(G.cyl(0.018, 0.018, 0.06, 6), K.black, 0.015, 0.05, 0, { r: [0, 0, RIGHT] }));
    parts.push(P(pane(0.016, 0.014), '#ffe7a3', 0.015, 0.036, 0.0185, FLAT), box(0.008, 0.008, 0.002, trim, 0.046, 0.04, 0, FLAT));
    parts.push(ball(0.009, SKIN[0], 0.015, 0.038, 0.022, FLAT), P(G.sph(0.009, 5, 3), K.white, 0.013, 0.046, 0.022, { s: [1, 1.3, 1], noCast: true }));
  } else if (kind === 1) {
    parts.push(box(0.05, 0.012, 0.03, K.red, 0.02, 0.026, 0, FLAT), box(0.008, 0.026, 0.032, K.red, -0.006, 0.036, 0, FLAT));
    parts.push(put(ladyParts('#9fd6c9', { trim: K.white, parasol: '#fff1d6' }), 0.012, 0.022, -0.008, RIGHT, 0.55));
    parts.push(put(sirParts('#b24a8a', { hat: K.black, trim: K.gold, head: SKIN[1] }), 0.034, 0.022, 0.01, RIGHT, 0.55));
  } else {
    parts.push(box(0.17, 0.005, 0.054, gold(), -0.005, 0.016, 0, FLAT), box(0.06, 0.014, 0.034, K.red, 0.02, 0.026, 0, FLAT));
    for (const [x, z] of [[-0.016, -0.017], [-0.016, 0.017], [0.054, -0.017], [0.054, 0.017]]) parts.push(cyl(0.0025, 0.0025, 0.07, 4, gold(), x, 0.02, z, FLAT));
    parts.push(P(squareDome(0.08, 0.044, [[1, 0], [0.8, 0.01], [0.3, 0.02], [0, 0.022]]), K.blue, 0.019, 0.09, 0), box(0.082, 0.006, 0.046, gold(), 0.019, 0.088, 0, FLAT));
    parts.push(ball(0.006, gold(), 0.019, 0.116, 0, FLAT));
  }
  return parts;
}
/** The gondolier at the stern, facing the bow side, and his long oar: [body parts, oar parts] for a frame at the forcola. */
function gondolierParts(shirt = K.white) {
  const body = [
    cyl(0.009, 0.011, 0.034, 5, K.black, 0, 0, 0),
    cyl(0.013, 0.017, 0.04, 6, shirt, 0, 0.032, 0),
    ...[0.042, 0.056].map((y) => cyl(0.0172, 0.0172, 0.005, 6, shirt === K.white ? K.blue : K.white, 0, y, 0, FLAT)),
    ball(0.013, SKIN[0], 0, 0.086, 0, null, 6, 4),
    cyl(0.02, 0.02, 0.003, 6, '#f3d98a', 0, 0.097, 0, FLAT),
    cyl(0.012, 0.013, 0.01, 6, '#f3d98a', 0, 0.098, 0, FLAT),
    cyl(0.0131, 0.0131, 0.003, 6, K.red, 0, 0.1, 0, FLAT),
  ];
  const oar = [
    beam([0, 0.08, 0], [0.05, -0.05, 0.08], 0.005, K.wood, FLAT),
    box(0.012, 0.03, 0.003, K.wood, 0.05, -0.05, 0.08, { r: [0.5, 0.6, 0], noCast: true }),
  ];
  return [body, oar];
}

/** A gondola at her post, bow toward +x (floats): `kind` 0 to 2 as `gondolaParts`. The gondolier leans on his oar. */
export function vaGondola({ kind = 0 } = {}) {
  const g = group();
  const k = ((kind % 3) + 3) % 3;
  g.add(...gondolaParts(k));
  const [body, oarParts] = gondolierParts(k === 1 ? '#ffd36b' : K.white);
  g.add(put(body, -0.1, 0.02, 0, -RIGHT * 0.6));
  const oar = ghost(live(group(-0.1, 0.02, 0, ...oarParts)));
  g.add(oar);
  // a rope to the pole she is tied to, a blue-and-white pole with a gilded cap
  g.add(cyl(0.006, 0.006, 0.14, 6, K.white, 0.17, -0.02, 0.05), cyl(0.0062, 0.0062, 0.02, 6, K.blue, 0.17, 0.02, 0.05, FLAT), cyl(0.0062, 0.0062, 0.02, 6, K.blue, 0.17, 0.07, 0.05, FLAT), ball(0.009, gold(), 0.17, 0.125, 0.05, FLAT));
  g.add(beam([0.15, 0.06, 0], [0.17, 0.05, 0.048], 0.002, '#d9c9a3', FLAT));
  g.userData.tick = (env, ph) => {
    oar.rotation.set(0, Math.sin(env.t * 0.7 + ph) * 0.12, Math.sin(env.t * 0.5 + ph) * 0.05);
  };
  g.userData.tick(STILL, 0);
  return g;
}
vaGondola.level = 'water';

/** When the frigate fires her salute: three guns, in seconds after the face is finished. */
const SALUTE = [2.2, 2.9, 3.6];

/**
 * The King's little frigate, at anchor (it floats), bow toward +x, 0.42 long and 0.46 high: a
 * royal-blue hull with a band of gold and a row of gun ports, the high stern with its gilded
 * galleries and three lanterns, three masts with their sails furled on the yards, a lookout up
 * in the main top, pennants that stream. When the face is finished she fires a salute of three
 * guns from her near side (+z): a flash and a puff of smoke from each.
 */
export function vaFrigate() {
  const g = group();
  const hull = '#24407a';
  const L = 0.36;
  g.add(P(polySlab([[-0.17, 0.04], [0.08, 0.042], [0.16, 0.018], [0.19, 0], [0.16, -0.018], [0.08, -0.042], [-0.17, -0.04]], -0.01, 0.05, true), hull));
  g.add(P(polySlab([[-0.168, 0.043], [0.08, 0.045], [0.16, 0.02], [0.192, 0], [0.16, -0.02], [0.08, -0.045], [-0.168, -0.043]], 0.026, 0.008, true), gold()));
  g.add(box(0.3, 0.004, 0.07, '#d9b98a', -0.005, 0.04, 0, FLAT));
  // the stern castle, its gallery of gilded windows looking aft, three great lanterns
  g.add(blk(0.07, 0.05, 0.084, hull, -0.15, 0.03, 0), blk(0.074, 0.006, 0.088, gold(), -0.15, 0.08, 0, FLAT), blk(0.05, 0.02, 0.07, K.red, -0.16, 0.086, 0));
  g.add(box(0.004, 0.034, 0.07, gold(), -0.187, 0.06, 0, FLAT));
  for (let i = 0; i < 4; i++) g.add(P(pane(0.011, 0.016), candle(), -0.1895, 0.06, -0.025 + i * 0.0167, { r: [0, -RIGHT, 0], noCast: true }));
  for (const z of [-0.03, 0, 0.03]) g.add(cyl(0.006, 0.004, 0.018, 6, candle(), -0.19, 0.11, z, FLAT), cone(0.007, 0.01, 6, gold(), -0.19, 0.128, z, FLAT));
  // the beak: a gilded figure under the bowsprit, the bowsprit itself
  g.add(beam([0.17, 0.03, 0], [0.27, 0.1, 0], 0.007, K.woodDark), ...carved(0.04, gold(), 0.185, 0.02, 0, -0.7));
  // gun ports with their red lids up and a gun in each, both sides
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = -0.1 + i * 0.052;
      g.add(P(pane(0.012, 0.011), K.black, x, 0.016, sz * (0.0415 + (i === 4 ? -0.004 : 0)) + sz * 0.0012, { r: [0, sz > 0 ? 0 : Math.PI, 0], noCast: true }));
      g.add(box(0.012, 0.003, 0.009, K.red, x, 0.026, sz * 0.048, { r: [sz * -0.8, 0, 0], noCast: true }), P(G.cyl(0.003, 0.0035, 0.018, 5), K.black, x, 0.016, sz * 0.048, { r: [RIGHT, 0, 0], noCast: true }));
    }
  }
  // masts, tops, yards with their sails furled, the shrouds
  const masts = [[0.1, 0.36], [-0.01, 0.42], [-0.12, 0.3]];
  masts.forEach(([x, h], i) => {
    g.add(cyl(0.004, 0.007, h, 5, K.woodDark, x, 0.04, 0));
    g.add(cyl(0.016, 0.016, 0.006, 6, K.wood, x, 0.04 + h * 0.6, 0, FLAT));
    [0.32, 0.62, 0.86].forEach((f, j) => {
      const w = (0.14 - j * 0.035) * (i === 2 ? 0.8 : 1);
      const y = 0.04 + h * f;
      g.add(box(0.004, 0.004, w, K.woodDark, x, y, 0, FLAT), P(G.cyl(0.006 - j * 0.001, 0.006 - j * 0.001, mm(w * 0.9), 5), '#fff6dc', x - 0.004, y - 0.006, 0, { r: [RIGHT, 0, 0], noCast: true }));
    });
    for (const sz of [-1, 1]) g.add(beam([x - 0.02, 0.04, sz * 0.042], [x, 0.04 + h * 0.6, sz * 0.008], 0.002, '#5f4a3a', FLAT));
    g.add(beam([x, 0.04 + h, 0], [i === 0 ? 0.27 : masts[i - 1][0], i === 0 ? 0.1 : 0.04 + masts[i - 1][1] * 0.7, 0], 0.002, '#5f4a3a', FLAT));
  });
  // a set topsail on the foremast with a gilded sun on it, and the lookout in the main top
  g.add(box(0.004, 0.06, 0.1, '#fffaf0', 0.104, 0.04 + 0.36 * 0.74, 0, { r: [0, 0, -0.08] }), P(star(0.012, 0.02, 8), gold(), 0.1075, 0.04 + 0.36 * 0.74, 0, { r: [0, RIGHT, 0], noCast: true }));
  g.add(put(tiny('#d8433a', SKIN[1], 0, 0, 0, K.blue), -0.01, 0.04 + 0.42 * 0.6 + 0.006, 0.006, 0, 0.6));
  // sailors: one coiling a rope by the mainmast, an officer with his glass on the stern
  g.add(...tiny(K.white, SKIN[0], 0.04, 0.042, 0.018, K.red), P(G.tor(0.012, 0.004, 3, 8), '#d9c9a3', 0.055, 0.045, -0.018, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(...tiny(K.blue, SKIN[0], -0.14, 0.106, 0.012, K.black), box(0.026, 0.004, 0.004, gold(), -0.12, 0.158, 0.012, { r: [0, 0, 0.3], noCast: true }));
  // the anchor cable going down at the bow
  g.add(beam([0.15, 0.03, 0.02], [0.21, -0.01, 0.05], 0.003, '#5f4a3a', FLAT));
  // pennants and the ensign: they stream
  const flags = [];
  masts.forEach(([x, h], i) => {
    const f = ghost(live(group(x, 0.04 + h, 0, box(0.07 - i * 0.012, 0.008, 0.002, i === 1 ? K.white : K.red, (0.07 - i * 0.012) / 2, 0, 0, FLAT))));
    g.add(f);
    flags.push(f);
  });
  const ensign = ghost(live(group(-0.19, 0.1, 0, cyl(0.002, 0.002, 0.07, 4, K.woodDark, 0, 0, 0, FLAT), box(0.05, 0.034, 0.002, K.white, -0.025, 0.052, 0, FLAT), P(star(0.007, 0.013, 8), gold(), -0.025, 0.052, 0.0016, FLAT))));
  ensign.rotation.order = 'YXZ';
  g.add(ensign);
  flags.push(ensign);
  // the salute: a flash and a puff of smoke for each gun
  const puffs = SALUTE.map((_, i) => {
    const x = 0.002 + i * 0.052;
    const flash = ghost(live(P(G.ico(0.012, 0), candle(), x, 0.016, 0.07, FLAT)));
    const smoke = ghost(live(group(x, 0.016, 0.06, P(G.ico(1, 1), '#f4f1ea', 0, 0, 0, FLAT), P(G.ico(0.7, 1), K.white, 0.8, 0.5, 0.3, FLAT), P(G.ico(0.6, 1), '#e6e2da', -0.7, 0.6, -0.2, FLAT))));
    g.add(flash, smoke);
    return { flash, smoke, x };
  });
  span(g, [[-0.2, 0, -0.08], [0.28, 0.47, 0.16]]);
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const t = env.t;
    flags.forEach((f, i) => {
      if (f === ensign) f.rotation.set(Math.sin(t * 2.1 + ph) * 0.15, Math.PI - 0.5 + Math.sin(t * 1.3 + ph) * 0.2, 0);
      else f.rotation.set(Math.sin(t * 5 + i + ph) * 0.4, Math.PI * 0.9 + Math.sin(t * 1.7 + i) * 0.25, 0);
    });
    puffs.forEach(({ flash, smoke, x }, i) => {
      const a = s - SALUTE[i];
      flash.visible = a > 0 && a < 0.18;
      flash.scale.setScalar(1 + a * 6);
      const k = clamp01(a / 2.6);
      smoke.visible = a > 0 && k < 1;
      if (!smoke.visible) {
        smoke.scale.setScalar(0.0001);
        return;
      }
      const r = 0.01 + easeOut(k * 1.6) * 0.017;
      smoke.scale.setScalar(r * (1 - smooth((k - 0.7) / 0.3)) + 0.0001);
      smoke.position.set(x - k * 0.03, 0.03 + easeOut(k) * 0.2, 0.068 + smooth(k) * 0.06);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}
vaFrigate.level = 'water';

/**
 * The little scene of the Grand Canal (stand it on the middle of face L, reach 1; written in the
 * face's own coordinates, the canal along z = 0 from the west edge to its round head at x 0.05).
 * When the face is finished the King's gilded gondola comes in over the west edge and glides up
 * the canal, its gondolier rowing, to the two striped poles at the canal's head, where a gentleman
 * and a lady wait on the red carpet (the Apollo fountain bursts into play and the frigate fires
 * her salute meanwhile: they do that themselves). The gondola comes to rest, the gondolier
 * doffs his hat, the gentleman bows deep, the lady in the boat waves; then the artificer on the
 * north bank lights his rockets and three go up over the water and burst. After that the gondola
 * rocks at the poles, the two bow now and then, and a rocket goes up every so often.
 */
export function vaCanalScene() {
  const g = group();
  const T0 = 0.3;
  const T1 = 7.2;
  const EDGE = -0.97;
  const FROM = -1.12;
  const REST = -0.125;
  const boat = live(group());
  boat.add(fuse('vaCanal|gondola', () => flatten(gondolaParts(2))));
  const [body, oarParts] = gondolierParts(K.white);
  const man = fuse('vaCanal|gondolier', () => body.filter((m, i) => i < 5));
  const hat = fuse('vaCanal|hat', () => body.filter((m, i) => i >= 5).map((m) => { m.position.y -= 0.094; return m; }));
  const rower = group(-0.1, 0.02, 0, man, hat);
  rower.rotation.y = -RIGHT * 0.6;
  hat.position.y = 0.094;
  const oar = ghost(live(group(-0.1, 0.02, 0, ...oarParts)));
  boat.add(rower, oar);
  // the lady under the canopy, her arm to wave
  boat.add(fuse('vaCanal|passenger', () => flatten([put(ladyParts('#ff8fb8', { trim: K.white }), 0.022, 0.026, 0, RIGHT, 0.52)])));
  const wave = ghost(live(group(0.024, 0.075, 0.012, beam([0, 0, 0], [0.004, 0.03, 0.012], 0.006, '#ff8fb8', FLAT), ball(0.005, SKIN[0], 0.004, 0.032, 0.013, FLAT))));
  boat.add(wave);
  ghost(boat);
  boat.visible = false;
  g.add(boat);
  const wakes = [0, 1, 2].map(() => {
    const w = ghost(live(P(G.tor(1, 0.08, 3, 14), K.white, 0, AFLOAT + 0.002, 0, { r: [RIGHT, 0, 0], noCast: true })));
    w.receiveShadow = false;
    w.visible = false;
    g.add(w);
    return w;
  });

  // at the canal's head: two striped mooring poles in the water, the welcome on the red carpet
  for (const sz of [-1, 1]) {
    g.add(cyl(0.007, 0.007, 0.15, 6, K.white, 0.0, AFLOAT - 0.01, sz * 0.055), ...[0.03, 0.07, 0.11].map((y) => cyl(0.0072, 0.0072, 0.014, 6, K.blue, 0.0, AFLOAT + y, sz * 0.055, FLAT)), ball(0.011, gold(), 0.0, AFLOAT + 0.15, sz * 0.055, FLAT));
  }
  const host = ghost(fuse('vaCanal|host', () => sirParts('#3f8f7a', { hat: null, trim: K.gold })));
  host.rotation.order = 'YXZ';
  host.position.set(0.12, 0, -0.085);
  g.add(host);
  g.add(put(ladyParts('#c9a0e8', { trim: K.white, parasol: '#fff1d6', head: SKIN[1] }), 0.13, 0, 0.09, -RIGHT - 0.5, 1));
  g.add(cyl(0.03, 0.03, 0.006, 3, K.black, 0.15, 0, -0.14, FLAT), box(0.02, 0.014, 0.016, '#fffaf0', 0.17, 0, 0.13), box(0.012, 0.012, 0.012, '#fffaf0', 0.182, 0.012, 0.13, FLAT));

  // the artificer's frame on the north bank, his rockets in it
  const AX = -0.84;
  const AZ = -0.3;
  g.add(beam([AX - 0.03, 0, AZ - 0.02], [AX, 0.11, AZ], 0.006, K.wood), beam([AX + 0.03, 0, AZ - 0.02], [AX, 0.11, AZ], 0.006, K.wood), beam([AX, 0, AZ + 0.035], [AX, 0.11, AZ], 0.006, K.wood));
  g.add(box(0.05, 0.005, 0.05, K.woodDark, AX, 0.07, AZ, FLAT), blk(0.05, 0.03, 0.03, '#8a4a34', AX + 0.07, 0, AZ - 0.03), box(0.054, 0.004, 0.034, K.black, AX + 0.07, 0.032, AZ - 0.03, FLAT));
  const smith = put([...sirParts('#4a4a5a', { hat: '#8a4a34', trim: K.red, head: SKIN[1] }), beam([0.02, 0.07, 0.02], [0.05, 0.11, 0.06], 0.003, K.woodDark, FLAT), ball(0.005, candle(), 0.05, 0.112, 0.06, FLAT)], AX + 0.05, 0, AZ + 0.06, -2.4);
  g.add(smith);
  const COLORS = [
    ['#ff5d6c', '#ffd24d', '#ffffff', '#ff5d6c', '#ffd24d', '#ffffff', '#ff86ad', '#ffd24d'],
    ['#8fdcf7', '#ffffff', '#3f6fd0', '#8fdcf7', '#ffffff', '#3f6fd0', '#8fdcf7', '#ffffff'],
    ['#ffd24d', '#fff1a6', '#ffcb47', '#ffffff', '#ffd24d', '#fff1a6', '#ffcb47', '#ffffff'],
  ];
  const rockets = COLORS.map((tints, i) => {
    const r = ghost(live(group(0, 0, 0, cyl(0.005, 0.005, 0.03, 5, K.red, 0, 0, 0, FLAT), cone(0.006, 0.012, 5, gold(), 0, 0.03, 0, FLAT), cone(0.008, 0.03, 5, candle(), 0, -0.03, 0, { r: [Math.PI, 0, 0], noCast: true }))));
    r.visible = false;
    const b = burst(`vaRocket|${i}`, [...tints, ...tints, ...tints], 0.16);
    const core = ghost(live(P(G.ico(1, 1), glow(tints[0], tints[1], 0.9), 0, 0, 0, FLAT)));
    core.visible = false;
    const inner = burst(`vaRocketIn|${i}`, [...tints].reverse(), 0.2);
    const third = burst(`vaRocketThird|${i}`, [...tints, ...tints], 0.16);
    g.add(r, b, core, inner, third);
    return { r, b, core, inner, third, to: [[-0.8, 0.86, -0.1], [-0.7, 0.98, 0.06], [-0.9, 0.78, 0.12]][i] };
  });
  span(g, [[-1, 0, -1], [1, 1.1, 1]]);

  const FIRE = 8.6;
  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const t = env.t;
    const on = s >= T0;
    const k = clamp01((s - T0) / (T1 - T0));
    const x = lerp(FROM, REST, 1 - (1 - k) ** 1.8);
    const moving = on && k < 1;
    const here = on ? clamp01((x - (EDGE - 0.1)) / 0.1) : 0;
    boat.visible = here > 0;
    boat.scale.setScalar(Math.max(0.001, here));
    boat.position.set(x, AFLOAT + Math.sin(t * 1.6 + ph) * 0.0015, 0);
    boat.rotation.set(Math.sin(t * 1.2 + ph) * 0.03, 0, moving ? -0.02 : Math.sin(t * 0.9 + ph) * 0.012);
    // the stroke: the oar sweeps aft through the water and comes back
    const stroke = moving ? Math.sin(t * 3.2) : 0;
    oar.rotation.set(0, stroke * 0.35, moving ? Math.max(0, -Math.cos(t * 3.2)) * 0.12 : 0);
    rower.rotation.z = moving ? Math.sin(t * 3.2) * 0.1 : 0;
    // arrived: the gondolier doffs his hat, the gentleman bows, the lady waves
    const doff = on ? hump(s, T1 - 0.2, T1 + 1.6) : 0;
    hat.position.set(0.012 * doff, 0.094 + doff * 0.03, 0.006 * doff);
    hat.rotation.z = -doff * 0.9;
    const bow = on ? Math.max(hump(s, T1 + 0.1, T1 + 1.9), hump((s - T1) % 9, 5, 6.6)) : 0;
    host.rotation.set(bow * 0.6, -RIGHT + 0.5, 0);
    wave.rotation.set(0, 0, on && s > T1 ? Math.sin(t * 9) * 0.5 * hump(s, T1, T1 + 2.4) : 0);
    // the wake behind her while she moves
    wakes.forEach((w, i) => {
      const u = (t * 0.8 + i / 3) % 1;
      const fade = moving ? 1 - smooth((k - 0.85) / 0.15) : 0;
      w.visible = fade > 0.05 && here > 0.5;
      const r = (0.02 + u * 0.05) * fade + 0.0001;
      w.position.set(x - 0.15 - u * 0.12, AFLOAT + 0.002, 0);
      w.scale.set(r, r * 0.45, 0.02);
    });
    // rockets: three after the welcome, then one now and then
    const round = s < FIRE ? -1 : (s - FIRE) % 13;
    const first = s >= FIRE && s < FIRE + 13;
    rockets.forEach(({ r, b, core, inner, third, to }, i) => {
      const a = round - i * 0.8;
      const go = round >= 0 && (first || i === Math.floor((s - FIRE) / 13) % 3);
      const up = go ? clamp01(a / 1.1) : 0;
      r.visible = go && a > 0 && up < 1;
      if (r.visible) {
        const e = easeOut(up);
        r.position.set(lerp(AX, to[0], e), lerp(0.12, to[1], e), lerp(AZ, to[2], e));
        r.rotation.set((to[2] - AZ) * 0.6, 0, -(to[0] - AX) * 0.6);
      }
      const pop = go ? (a - 1.1) / 2.6 : 0;
      burstPose(b, pop, to[0], to[1], to[2], { size: 0.3, height: -0.06 });
      burstPose(inner, pop * 1.3, to[0], to[1], to[2], { size: 0.16, height: -0.03 });
      // the rings stand up across each other, so that the burst is a ball and not a halo
      b.rotation.x = 1.1 + i * 0.4;
      inner.rotation.z = RIGHT - i * 0.3;
      burstPose(third, pop, to[0], to[1], to[2], { size: 0.27, height: -0.05 });
      third.rotation.x = -1.0 - i * 0.3;
      core.visible = pop > 0 && pop < 0.25;
      core.position.set(to[0], to[1], to[2]);
      core.scale.setScalar(core.visible ? 0.02 + pop * 0.16 : 0.0001);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/** For the prop viewer only: `n` of one kind of this file in a row, `key` (seed or kind) running from 0. */
export function vaRow({ of = 'vaStatue', n = 6, gap = 0.24, key = 'seed' } = {}) {
  const g = group();
  const ticks = [];
  for (let i = 0; i < n; i++) {
    const one = ROW[of]({ [key]: i });
    one.position.x = (i - (n - 1) / 2) * gap;
    if (one.userData.tick) ticks.push(one.userData.tick);
    g.add(one);
  }
  g.userData.tick = (env, ph) => ticks.forEach((tick) => tick(env, ph));
  return g;
}

const ROW = { vaApollo, vaGondola, vaFrigate, vaStatue, vaVase, vaClipped, vaPavilion, vaGardener, vaFolk, vaCarriage, vaSentryBox, vaLantern, vaBasin, vaStables };
