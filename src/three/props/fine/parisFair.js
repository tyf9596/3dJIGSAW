// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// The fair, the cafés and what moves about the streets: the carousel and the big wheel, the two
// balloons, the cafés, the statue of the Republic, the giraffe, the traffic of a roundabout, the
// booksellers' boxes, lamps and fountains. Same contract as everywhere: stand on y = 0, front to
// +z, movement a plain function of env.t and env.since.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, pierced, turned, bar, cornice, dentils, railing, slab, roundedRect } from '../../kit.js';
import { live, ghost, fuse, personParts, SKIN, smooth, hump, cycle, sinceOf, STILL } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o) => P(G.sph(r, 6, 4), c, x, y, z, o);

const F = {
  red: '#e4483c', redDark: '#b3332d', cream: '#fff3da', white: '#fffaf0', blue: '#3a6fd4', pink: '#ff8fb0',
  teal: '#2fb8a8', yellow: '#ffcb47', green: '#2fb85a', violet: '#8f5bd6', orange: '#ff9a3c',
  wood: '#dba15f', woodMid: '#bd7b45', woodDark: '#8e5632', stone: '#f3e6cc', stoneShade: '#e2d1b1', stoneDark: '#c9b694',
  iron: '#4b3f52', dark: '#3d2b35', zinc: '#6b82a8', zincDark: '#566c92', brick: '#c9785a', pot: '#e8956a',
  leaf: '#33c653', leafDark: '#1c9c48', bronze: '#4fa58c', bronzeDark: '#3a8873', window: '#4d618c', water: '#63c2e6',
};
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const bulb = () => glow('#fff0b0', '#ffc84a', 0.9);
const lamp = () => glow('#ffe08a', '#ffb84a', 0.8);
const pane = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });

// ---------------------------------------------------------------- parts of this file's own

function solid(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/** A square bar standing on y = 0 and twisted `turns` times over its height: barley-sugar poles. */
function twisted(h, r, turns = 2, steps = 8) {
  return geo(`fair|twisted|${h}|${r}|${turns}|${steps}`, () => {
    const at = (i, c) => {
      const a = (i / steps) * turns * TAU + (c * TAU) / 4;
      return [Math.sin(a) * r, (i / steps) * h, Math.cos(a) * r];
    };
    const out = [];
    for (let i = 0; i < steps; i++) {
      for (let c = 0; c < 4; c++) {
        const p = at(i, c);
        const q = at(i, c + 1);
        const s = at(i + 1, c + 1);
        const t = at(i + 1, c);
        out.push(...p, ...q, ...s, ...p, ...s, ...t);
      }
    }
    return solid(out);
  });
}

/**
 * A side view drawn as [x, y] points and given `width` along z, about z = 0; `bevel` cuts its
 * long edges off, so that a car or an animal drawn this way is not a slice of board.
 */
function profiled(points, width, bevel = 0) {
  return geo(`fair|profiled|${JSON.stringify(points)}|${width}|${bevel}`, () => {
    const s = new THREE.Shape();
    points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, bevel
      ? { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 }
      : { depth: width, bevelEnabled: false, curveSegments: 1 });
    g.translate(0, 0, -width / 2 + bevel);
    return g;
  });
}

/** Gores: a profile turned in `n` flat strips, each in the colour `tint(i)` gives it. */
function gores(profile, n, tint, y = 0) {
  const strip = turned(profile, 1, TAU / n, 0);
  return Array.from({ length: n }, (_, i) => P(strip, tint(i), 0, y, 0, { r: [0, (i * TAU) / n, 0] }));
}

const setM = new THREE.Matrix4();
const setQ = new THREE.Quaternion();
const setE = new THREE.Euler();
const setS = new THREE.Vector3();
const setP = new THREE.Vector3();

/** Moves finished parts as one thing: turned (ry, then tipped by rx and rz), scaled by `s`, set at x, y, z. */
function placed(parts, x = 0, y = 0, z = 0, { ry = 0, rx = 0, rz = 0, s = 1 } = {}) {
  setM.compose(setP.set(x, y, z), setQ.setFromEuler(setE.set(rx, ry, rz, 'YXZ')), setS.set(s, s, s));
  for (const part of parts) {
    part.updateMatrix();
    part.matrix.premultiply(setM);
    part.matrix.decompose(part.position, part.quaternion, part.scale);
  }
  return parts;
}

/** A peg person smaller than life, as parts. */
const folk = (body, scale, x, y, z, o = {}) => placed(personParts(body, o), x, y, z, { s: scale, ry: o.ry || 0 });

// ---------------------------------------------------------------- the carousel

/** A galloping wooden horse, nose toward +X, the pole it rides on through its middle. */
function horseParts(coat, cloth) {
  const g = gold();
  const parts = [
    P(G.sph(1, 6, 4), coat, 0, 0, 0, { s: [0.025, 0.0125, 0.0105] }),
    box(0.011, 0.028, 0.0095, coat, 0.021, 0.017, 0, { r: [0, 0, -0.6] }),
    P(frustum(0.013, 0.0095, 0.008, 0.007, 0.022), coat, 0.0255, 0.0315, 0, { r: [0, 0, -RIGHT - 0.5] }),
    box(0.004, 0.028, 0.004, g, 0.0155, 0.0205, 0, { r: [0, 0, -0.6], noCast: true }),
    box(0.0055, 0.026, 0.0055, g, -0.0312, -0.0052, 0, { r: [0, 0, -0.62], noCast: true }),
    box(0.021, 0.005, 0.0222, cloth, -0.002, 0.0112, 0, FLAT),
    box(0.012, 0.005, 0.013, g, -0.003, 0.0152, 0, FLAT),
  ];
  for (const sz of [-1, 1]) {
    parts.push(P(G.cone(0.003, 0.008, 3), coat, 0.0235, 0.0405, sz * 0.0035, FLAT));
    // forelegs thrown forward, hind legs back: one of each pair a little further than the other
    const fore = 0.7 + sz * 0.22;
    const hind = -0.62 + sz * 0.16;
    for (const [hx, hy, lean] of [[0.014, -0.007, fore], [-0.015, -0.006, hind]]) {
      const ax = -Math.sin(lean);
      const ay = Math.cos(lean);
      parts.push(box(0.0055, 0.027, 0.0055, coat, hx - ax * 0.0135, hy - ay * 0.0135, sz * 0.006, { r: [0, 0, lean], noCast: true }));
    }
  }
  return parts;
}

/**
 * A fairground carousel: a striped tent with a scalloped edge and lamps all round it, a drum of
 * mirrors, barley-sugar poles, and six horses that rise and fall as it turns, one with a rider.
 */
export function carousel() {
  const g = group();
  const DECK = 0.034;
  const RIM = 0.172;
  const N = 12;
  const RING = 0.107;
  g.add(cyl(0.143, 0.147, 0.012, 16, F.stoneShade, 0, 0.006, 0));
  g.add(cyl(0.135, 0.135, 0.012, 16, F.stone, 0, 0.018, 0));
  const ride = live(group());
  ride.add(fuse('fine|carousel|ride', () => {
    const parts = [];
    const add = (...m) => parts.push(...m);
    // The deck, with a red edge and darker boards so that its turning shows.
    add(cyl(0.128, 0.128, 0.012, N, F.wood, 0, DECK - 0.006, 0));
    add(cyl(0.132, 0.132, 0.006, N, F.red, 0, DECK - 0.008, 0, FLAT));
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * TAU;
      add(box(0.084, 0.002, 0.006, F.red, Math.cos(a) * 0.083, DECK, Math.sin(a) * 0.083, { r: [0, -a, 0], noCast: true }));
    }
    // The drum in the middle: a red skirt, mirrors and red panels in turn, gilt bands.
    const DRUM = 0.036;
    add(cyl(DRUM, DRUM, mm(RIM - DECK), 8, F.cream, 0, (RIM + DECK) / 2, 0));
    add(cyl(0.04, 0.042, 0.026, 8, F.red, 0, DECK + 0.013, 0));
    add(cyl(0.042, 0.042, 0.005, 8, gold(), 0, DECK + 0.0285, 0, FLAT));
    add(cyl(0.041, 0.041, 0.005, 8, gold(), 0, RIM - 0.02, 0, FLAT));
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      const ap = DRUM * Math.cos(Math.PI / 8) + 0.0006;
      add(box(0.018, 0.064, 0.002, i % 2 ? F.red : pane(), Math.sin(a) * ap, DECK + 0.07, Math.cos(a) * ap, { r: [0, a, 0], noCast: true }));
      if (i % 2) add(cyl(0.005, 0.005, 0.003, 6, gold(), Math.sin(a) * (ap + 0.001), DECK + 0.07, Math.cos(a) * (ap + 0.001), { r: [RIGHT, 0, 0], noCast: true }));
    }
    // The poles the horses ride.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      add(P(twisted(mm(RIM - DECK), 0.0042, 3, 6), gold(), Math.cos(a) * RING, DECK, Math.sin(a) * RING, FLAT));
    }
    // The tent: twelve gores, red and cream, drawn up to a point.
    const TENT = [[0.152, 0], [0.1, 0.026], [0.056, 0.043], [0.03, 0.064], [0.013, 0.082], [0, 0.086]];
    add(...gores(TENT, N, (i) => (i % 2 ? F.cream : F.red), RIM));
    // Its rounding board, a red band and a gilt boss on every side, a lamp at every corner,
    // and the scalloped edge hanging under it.
    const BOARD = 0.155;
    const ap = BOARD * Math.cos(Math.PI / N);
    add(cyl(BOARD, BOARD, 0.018, N, F.cream, 0, RIM - 0.005, 0));
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * TAU;
      const sx = Math.sin(a);
      const cz = Math.cos(a);
      add(box(0.062, 0.008, 0.002, F.red, sx * (ap + 0.0006), RIM - 0.004, cz * (ap + 0.0006), { r: [0, a, 0], noCast: true }));
      if (i % 2) add(cyl(0.0055, 0.0055, 0.004, 6, gold(), sx * (ap + 0.001), RIM - 0.004, cz * (ap + 0.001), { r: [RIGHT, 0, a], noCast: true }));
      add(P(G.cyl(0.0395, 0.0395, 0.004, 5, Math.PI), i % 2 ? F.red : F.cream, sx * (ap - 0.002), RIM - 0.014, cz * (ap - 0.002), { r: [0, a - RIGHT, -RIGHT], s: [0.38, 1, 1] }));
      const c = (i / N) * TAU;
      add(P(G.box(0.009, 0.009, 0.009), bulb(), Math.sin(c) * (BOARD + 0.002), RIM - 0.012, Math.cos(c) * (BOARD + 0.002), FLAT));
    }
    // The finial: a turned gilt spike and a pennant.
    add(cyl(0.031, 0.035, 0.006, N, gold(), 0, RIM + 0.062, 0, FLAT));
    add(P(turned([[0, 0], [0.016, 0], [0.011, 0.006], [0.005, 0.011], [0.011, 0.019], [0.012, 0.026], [0.006, 0.034], [0.0025, 0.04], [0.0025, 0.058], [0, 0.06]], 8), gold(), 0, RIM + 0.08, 0));
    add(P(G.cone(0.012, 0.03, 3), F.red, 0.017, RIM + 0.13, 0, { r: [0, 0, -RIGHT], s: [1, 1, 0.25], noCast: true }));
    return parts;
  }));
  // The horses go up and down in three sets, one out of step with the next. Each set is a pair
  // on opposite sides: a white horse with a coloured cloth, and one the other way round.
  const TINT = [F.pink, '#5fb3e8', '#5fd0b0'];
  const sets = TINT.map((tint, k) => {
    const set = fuse(`fine|carousel|horses|${k}`, () => {
      const parts = [];
      [k, k + 3].forEach((i, n) => {
        const a = (i / 6) * TAU;
        const horse = horseParts(n ? tint : F.white, n ? F.white : tint);
        // one child is having a ride
        if (k === 0 && n === 0) horse.push(...folk(tint, 0.4, -0.003, 0.014, 0, { head: SKIN[0] }));
        parts.push(...placed(horse, Math.cos(a) * RING, 0.084, Math.sin(a) * RING, { ry: RIGHT - a }));
      });
      return parts;
    });
    ride.add(set);
    return set;
  });
  g.add(ride);
  g.userData.tick = (env, ph) => {
    ride.rotation.y = env.t * 0.9 + ph;
    sets.forEach((set, k) => {
      set.position.y = Math.sin(env.t * 3 + k * 2.1) * 0.012;
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the big wheel

/** A car of the big wheel, hanging from its axle at the origin; `riders` are [shirt, skin] pairs. */
function gondolaParts(tint, riders) {
  const parts = [
    box(0.006, 0.02, 0.006, F.white, 0, -0.012, 0, FLAT),
    P(frustum(0.084, 0.068, 0.03, 0.026, 0.014), tint, 0, -0.034, 0),
    box(0.088, 0.004, 0.07, F.white, 0, -0.035, 0, FLAT),
    P(frustum(0.052, 0.05, 0.07, 0.062, 0.026), tint, 0, -0.082, 0),
    box(0.074, 0.005, 0.066, F.white, 0, -0.0545, 0, FLAT),
  ];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(0.004, 0.022, 0.004, F.white, sx * 0.033, -0.045, sz * 0.029, FLAT));
  riders.forEach(([shirt, skin], i) => {
    const x = (i - (riders.length - 1) / 2) * 0.03;
    parts.push(cyl(0.008, 0.011, 0.02, 5, shirt, x, -0.062, 0, FLAT), ball(0.0095, skin, x, -0.0475, 0, FLAT));
  });
  return parts;
}

/**
 * The big wheel, turning: two rings a side braced like a bridge, sixteen spokes, lamps on the
 * rim, eight cars that hang level all the way round and some people in them; A-frames to carry
 * it, a boarding deck behind railings, and a ticket booth with its queue. Faces +Z.
 */
export function ferrisWheel({ r = 0.4 } = {}) {
  const g = group();
  const hub = r + 0.12;
  const lilac = '#d9d0e4';
  const lilacDark = '#bfb3d1';
  const Z = 0.05; // the rings stand this far either side of the cars
  const LEG = 0.085;

  // The plinth: a step all round, and the boarding deck on it.
  g.add(P(geo('fine|ferris|plinth', () => slab(roundedRect(0.6, 0.27, 0.03), 0, 0.012)), lilacDark));
  g.add(box(0.52, 0.018, 0.21, lilac, 0, 0.021, 0));
  g.add(box(0.2, 0.002, 0.1, F.wood, 0, 0.031, 0, FLAT));
  const rail = { pitch: 0.03, bar: 0.004, y: 0.03 };
  g.add(...railing(0.5, 0.03, F.pink, { ...rail, z: -0.102 }));
  for (const sx of [-1, 1]) g.add(...railing(0.19, 0.03, F.pink, { ...rail, x: sx * 0.155, z: 0.102 }));

  // The two A-frames, tied and braced, the bearings on top of them and a pennant on each.
  const rise = mm(hub - 0.03);
  const tie = mm(0.03 + rise * 0.42);
  const reach = mm(0.2 * 0.58);
  const brace = mm(Math.hypot(0.2 + reach, tie - 0.03));
  for (const sz of [-1, 1]) {
    const z = sz * LEG;
    for (const sx of [-1, 1]) {
      g.add(P(frustum(0.034, 0.026, 0.02, 0.022, rise, -sx * 0.2, 0), F.white, sx * 0.2, 0.03, z));
      g.add(box(0.062, 0.012, 0.032, lilacDark, sx * 0.2, 0.036, z));
      g.add(box(brace, 0.008, 0.008, F.white, (sx * (0.2 - reach)) / 2, (0.03 + tie) / 2, z, { r: [0, 0, -sx * Math.atan2(tie - 0.03, 0.2 + reach)], noCast: true }));
    }
    g.add(box(mm(reach * 2 + 0.02), 0.012, 0.014, F.white, 0, tie, z));
    g.add(box(0.052, 0.052, 0.03, F.white, 0, hub, z));
    g.add(cyl(0.02, 0.02, 0.008, 8, gold(), 0, hub, sz * (LEG + 0.018), { r: [RIGHT, 0, 0], noCast: true }));
    g.add(cyl(0.003, 0.003, 0.09, 4, F.white, 0, hub + 0.07, z, FLAT));
    g.add(P(G.cone(0.014, 0.036, 3), sz > 0 ? F.red : F.blue, 0.02, hub + 0.1, z, { r: [0, 0, -RIGHT], s: [1, 1, 0.25], noCast: true }));
  }
  g.add(cyl(0.012, 0.012, mm(LEG * 2), 6, F.iron, 0, hub, 0, { r: [RIGHT, 0, 0] }));

  // The ticket booth, out at the end where the cars go over well above it, and the queue.
  const bx = mm(r * 0.75);
  g.add(box(0.11, 0.016, 0.12, lilacDark, bx + 0.012, 0.008, 0));
  g.add(box(0.07, 0.066, 0.07, F.cream, bx, 0.049, 0));
  g.add(box(0.074, 0.022, 0.074, F.red, bx, 0.027, 0));
  g.add(box(0.046, 0.026, 0.004, F.window, bx, 0.06, 0.0345, FLAT));
  g.add(box(0.054, 0.004, 0.014, F.wood, bx, 0.045, 0.04));
  g.add(ball(0.011, SKIN[1], bx, 0.062, 0.038, FLAT));
  g.add(box(0.09, 0.005, 0.09, F.cream, bx, 0.0845, 0));
  g.add(P(G.cone(0.06, 0.034, 4), F.red, bx, 0.104, 0, { r: [0, Math.PI / 4, 0] }));
  g.add(ball(0.006, gold(), bx, 0.125, 0, FLAT));
  for (const dx of [-0.03, 0, 0.03]) g.add(P(G.cyl(0.015, 0.015, 0.003, 4, Math.PI), F.cream, bx + dx, 0.082, 0.0455, { r: [0, -RIGHT, -RIGHT], s: [0.6, 1, 1], noCast: true }));
  const queue = [[F.blue, SKIN[0], 0.5, 0.215], [F.yellow, SKIN[2], 0.5, 0.165], [F.green, SKIN[1], 0.36, 0.128]];
  for (const [shirt, skin, k, x] of queue) g.add(...folk(shirt, k, x, 0.012, 0.121, { head: skin }));
  // the smallest of them holds a balloon
  g.add(box(0.002, 0.05, 0.002, F.white, 0.14, 0.085, 0.121, FLAT));
  g.add(P(G.sph(0.013, 6, 4), F.red, 0.14, 0.12, 0.121, { s: [1, 1.2, 1], noCast: true }));

  const wheel = live(group(0, hub, 0));
  wheel.add(fuse(`fine|ferris|wheel|${r}`, () => {
    const parts = [];
    const inner = mm(r * 0.86);
    const strut = mm(Math.hypot(r - inner * Math.cos(TAU / 16), inner * Math.sin(TAU / 16)));
    for (const sz of [-1, 1]) {
      const z = sz * Z;
      parts.push(P(G.tor(r, 0.0095, 4, 32), F.white, 0, 0, z));
      parts.push(P(G.tor(inner, 0.006, 3, 32), F.white, 0, 0, z, FLAT));
      parts.push(P(G.tor(mm(r * 0.34), 0.007, 3, 16), F.pink, 0, 0, z, FLAT));
      for (let i = 0; i < 8; i++) parts.push(box(mm(r * 2), 0.006, 0.006, F.white, 0, 0, z, { r: [0, 0, (i * Math.PI) / 8], noCast: true }));
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * TAU;
        const a1 = ((i + 1) / 16) * TAU;
        const [ra, rb] = i % 2 ? [inner, r] : [r, inner];
        const ax = Math.cos(a0) * ra;
        const ay = Math.sin(a0) * ra;
        const ex = Math.cos(a1) * rb;
        const ey = Math.sin(a1) * rb;
        parts.push(box(strut, 0.005, 0.005, F.white, (ax + ex) / 2, (ay + ey) / 2, z, { r: [0, 0, Math.atan2(ey - ay, ex - ax)], noCast: true }));
        parts.push(box(0.014, 0.014, 0.006, bulb(), Math.cos(a0) * r, Math.sin(a0) * r, z + sz * 0.0105, { r: [0, 0, a0], noCast: true }));
      }
    }
    // What ties the two sides together: the cars' axles on the rim, bars on the inner ring between them.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const rr = i % 2 ? inner : r;
      parts.push(cyl(0.004, 0.004, mm(Z * 2), 4, F.white, Math.cos(a) * rr, Math.sin(a) * rr, 0, { r: [RIGHT, 0, 0], noCast: true }));
    }
    parts.push(cyl(0.04, 0.04, mm(Z * 2 + 0.012), 8, F.pink, 0, 0, 0, { r: [RIGHT, 0, 0] }));
    parts.push(cyl(0.024, 0.024, mm(Z * 2 + 0.024), 8, gold(), 0, 0, 0, { r: [RIGHT, 0, 0], noCast: true }));
    return parts;
  }));
  const tints = [F.red, F.yellow, F.blue, F.white, F.pink, F.teal, F.orange, F.violet];
  const cars = tints.map((tint, i) => {
    const a = (i / tints.length) * TAU;
    const riders = i % 3 === 1 ? [] : i % 2 ? [[tints[(i + 3) % 8], SKIN[i % 3]]] : [[tints[(i + 2) % 8], SKIN[i % 3]], [tints[(i + 5) % 8], SKIN[(i + 1) % 3]]];
    const car = fuse(`fine|ferris|car|${i}`, () => gondolaParts(tint, riders));
    car.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    wheel.add(car);
    return car;
  });
  g.add(wheel);
  g.userData.tick = (env, ph) => {
    const a = env.t * (0.22 + (env.party || 0) * 0.5) + ph;
    wheel.rotation.z = a;
    for (const car of cars) car.rotation.z = -a;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the two balloons

/** The tethered balloon's envelope, mouth to crown: 0.32 at its widest, as it has always been. */
const BIG_ENVELOPE = [[0.03, -0.372], [0.062, -0.345], [0.15, -0.29], [0.245, -0.2], [0.305, -0.09], [0.32, 0.02], [0.3, 0.14], [0.24, 0.245], [0.14, 0.318], [0, 0.3456]];

/**
 * The tethered balloon of Parc André-Citroën riding high on its cable: gores in two colours, a
 * red crown, a belt hung with pennants, the ropes of its net drawn down to a ring gondola full of
 * people. On the ground its landing circle behind posts and ropes, the winch, a windsock, and the
 * man who minds the cable. Once the face is finished the balloon goes up a good deal higher every
 * so often, and he does not let go.
 */
export function bigBalloon() {
  const g = group();
  const NIGHT = '#4b4038';
  const FLOOR = 0.006;
  // The landing circle: a kerb, paving, a painted ring to come down on.
  g.add(P(turned([[0.15, 0], [0.186, 0], [0.186, 0.018], [0.178, 0.026], [0.158, 0.026], [0.15, 0.018], [0.15, 0]], 16), F.stoneShade));
  g.add(cyl(0.152, 0.152, FLOOR, 16, F.stone, 0, FLOOR / 2, 0, FLAT));
  g.add(P(turned([[0.1, 0], [0.116, 0], [0.116, 0.002], [0.1, 0.002], [0.1, 0]], 16), F.yellow, 0, FLOOR, 0, FLAT));
  // Posts and ropes round it, open at the front.
  const post = turned([[0, 0], [0.008, 0], [0.005, 0.008], [0.005, 0.03], [0.009, 0.036], [0, 0.044]], 5);
  const POSTS = 10;
  const at = (i, rr = 0.168) => [Math.sin(((i + 0.5) / POSTS) * TAU) * rr, Math.cos(((i + 0.5) / POSTS) * TAU) * rr];
  const [x0, z0] = at(0);
  const [x1, z1] = at(1);
  const swag = bar([[x0, 0.064, z0], [(x0 + x1) / 2 * 0.985, 0.05, (z0 + z1) / 2 * 0.985], [x1, 0.064, z1]], 0.0026, { sides: 3, seg: 4 });
  for (let i = 0; i < POSTS; i++) {
    const [x, z] = at(i);
    g.add(P(post, F.iron, x, 0.026, z, FLAT));
    if (i < POSTS - 1) g.add(P(swag, F.red, 0, 0, 0, { r: [0, (i / POSTS) * TAU, 0], noCast: true }));
  }
  // The winch, its cable run across the ground to a sheave under the balloon.
  const winch = group(-0.085, FLOOR, -0.045);
  winch.rotation.y = -Math.atan2(0.045, 0.085);
  winch.add(box(0.052, 0.006, 0.046, F.iron, 0, 0.003, 0));
  for (const sz of [-1, 1]) {
    winch.add(P(frustum(0.036, 0.005, 0.016, 0.005, 0.028), F.green, 0, 0.006, sz * 0.019));
    winch.add(cyl(0.017, 0.017, 0.003, 8, F.red, 0, 0.026, sz * 0.0145, { r: [RIGHT, 0, 0] }));
  }
  winch.add(cyl(0.011, 0.011, 0.028, 8, '#f1e3c2', 0, 0.026, 0, { r: [RIGHT, 0, 0] }));
  winch.add(box(0.004, 0.02, 0.004, F.iron, 0.004, 0.034, 0.025, { r: [0, 0, -0.5], noCast: true }));
  winch.add(box(0.08, 0.003, 0.003, NIGHT, 0.046, 0.004, 0, FLAT));
  g.add(winch);
  g.add(cyl(0.006, 0.006, 0.006, 6, F.iron, -0.01, FLOOR + 0.003, -0.005, FLAT));
  // Ballast, and a windsock on the kerb.
  for (const [x, z, turn] of [[-0.035, 0.105, 0.3], [-0.062, 0.092, 1.4], [-0.046, 0.097, 2.2]]) {
    g.add(P(G.ico(0.016, 0), '#d9c19a', x, FLOOR + (turn > 2 ? 0.026 : 0.01), z, { r: [0, turn, 0], s: [1.15, 0.68, 0.9] }));
  }
  const [wx, wz] = [0.118, -0.119];
  g.add(cyl(0.003, 0.0045, 0.19, 5, F.white, wx, 0.121, wz));
  const sock = fuse('fine|windsock', () => [[0.014, 0.0115, F.orange], [0.0115, 0.009, F.white], [0.009, 0.0065, F.orange]]
    .map(([wide, narrow, tint], i) => cyl(narrow, wide, 0.02, 6, tint, 0.014 + i * 0.02, 0, 0, { r: [0, 0, -RIGHT], noCast: true })));
  sock.position.set(wx, 0.208, wz);
  g.add(sock);

  // He hangs from his hands, which are where the group is: on a toggle made fast to the cable,
  // his arms up either side of his cap. He stands a step aside, so that the cable passes his ear.
  const HANDS = 0.27;
  const hang = live(group(0.04, HANDS, 0.02));
  const man = fuse('fine|mooring-man', () => [
    ...personParts(F.red, { head: SKIN[0], hat: NIGHT }),
    ...[-1, 1].flatMap((sx) => [
      box(0.012, 0.084, 0.012, F.red, sx * 0.035, 0.1255, 0, { r: [0, 0, sx * -0.272], noCast: true }),
      ball(0.0085, SKIN[0], sx * 0.046, 0.166, 0, FLAT),
    ]),
    box(0.108, 0.011, 0.011, NIGHT, 0, 0.168, 0, FLAT),
    box(0.034, 0.012, 0.022, F.blue, 0, 0.094, 0.012, FLAT),
  ]);
  man.scale.setScalar(1.6);
  man.position.set(0.022, FLOOR - HANDS, 0.011);
  man.rotation.y = -0.4636;
  hang.add(man);
  g.add(ghost(hang));

  const craft = live(group(0, 1.15, 0));
  craft.add(fuse('fine|bigBalloon|craft', () => {
    const parts = [];
    const add = (...m) => parts.push(...m);
    const N = 16;
    add(...gores(BIG_ENVELOPE, N, (i) => (i % 2 ? '#f6f6fb' : '#ffdb70')));
    add(P(turned([[0.152, 0.31], [0.148, 0.318], [0.078, 0.342], [0, 0.356]], N), F.red));
    add(ball(0.014, F.yellow, 0, 0.362, 0, FLAT));
    add(cyl(0.03, 0.022, 0.03, 8, '#ffdb70', 0, -0.385, 0));
    // The belt, and the pennants hanging from it.
    add(P(G.tor(0.318, 0.012, 4, N), F.green, 0, -0.01, 0, { r: [RIGHT, 0, 0] }));
    for (let i = 0; i < N; i++) {
      const a = ((i + 0.5) / N) * TAU;
      add(P(G.cone(0.022, 0.04, 3), i % 2 ? F.red : F.blue, Math.sin(a) * 0.311, -0.042, Math.cos(a) * 0.311, { r: [0, a, Math.PI], s: [1, 1, 0.2], noCast: true }));
    }
    // The foot of the net, and its ropes down to the gondola.
    add(P(G.tor(0.247, 0.006, 3, N), NIGHT, 0, -0.2, 0, { r: [RIGHT, 0, 0], noCast: true }));
    const GY = -0.47;
    const rope = bar([[0, -0.2, 0.247], [0, GY + 0.032, 0.113]], 0.003, { sides: 3 });
    for (let i = 0; i < 8; i++) add(P(rope, NIGHT, 0, 0, 0, { r: [0, (i / 8) * TAU, 0], noCast: true }));
    // The gondola: a ring of deck round the cable, a parapet, a rail, and the people on it.
    add(P(turned([[0.056, -0.008], [0.116, -0.008], [0.116, 0], [0.056, 0], [0.056, -0.008]], 12), F.wood, 0, GY, 0));
    add(P(turned([[0.108, 0], [0.117, 0], [0.117, 0.028], [0.108, 0.028], [0.108, 0]], 12), '#f6f6fb', 0, GY, 0));
    add(P(G.tor(0.1125, 0.0045, 3, 12), F.green, 0, GY + 0.03, 0, { r: [RIGHT, 0, 0], noCast: true }));
    add(P(G.tor(0.06, 0.003, 3, 12), F.green, 0, GY + 0.026, 0, { r: [RIGHT, 0, 0], noCast: true }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      add(box(0.003, 0.026, 0.003, F.green, Math.sin(a) * 0.06, GY + 0.013, Math.cos(a) * 0.06, FLAT));
    }
    const shirts = [F.red, F.blue, F.green, F.yellow, F.blue, F.red];
    shirts.forEach((shirt, i) => {
      const a = ((i + 0.5) / 6) * TAU + (i % 2 ? 0.12 : -0.1);
      add(...folk(shirt, 0.42, Math.sin(a) * 0.087, GY, Math.cos(a) * 0.087, { head: SKIN[i % 3] }));
    });
    add(cyl(0.004, 0.004, 1.5, 3, NIGHT, 0, -0.75, 0, FLAT));
    return parts;
  }));
  g.add(craft);
  g.userData.tick = (env, ph) => {
    const c = cycle(sinceOf(env), 0.5, 14);
    const lift = c < 0 ? 0 : smooth(c / 3) * (1 - smooth((c - 6.5) / 3.5));
    craft.position.y = 1.15 + Math.sin(env.t * 0.7 + ph) * 0.05 + lift * 0.85;
    craft.rotation.y = env.t * 0.12;
    // the cable is taut in his hands: as far as the balloon goes up, so does he
    const up = lift * 0.85;
    hang.position.y = HANDS + up;
    hang.rotation.z = up > 0 ? Math.sin(env.t * 3.1) * 0.3 * Math.min(1, up * 8) : 0;
    hang.rotation.x = up > 0 ? Math.sin(env.t * 2.3 + 1) * 0.2 * Math.min(1, up * 8) : 0;
    sock.rotation.y = 0.5 + Math.sin(env.t * 0.9 + ph) * 0.45 + Math.sin(env.t * 2.3) * 0.12;
    sock.rotation.z = -0.22 + Math.sin(env.t * 1.7 + ph) * 0.1;
  };
  g.userData.tick(STILL, 0);
  return g;
}

const HOT_AIR = [
  ['#ff7a59', '#fff3da', F.teal],
  [F.blue, F.yellow, F.red],
  [F.pink, F.white, F.violet],
];

/**
 * A hot-air balloon drifting high over its tile: gores in two colours that change over in a band
 * round its middle, a crown of a third; a wicker basket with sandbags hung on it, the burner
 * alight, and somebody waving. `kind` picks the colours.
 */
export function balloon({ kind = 0 } = {}) {
  const g = group();
  const n = HOT_AIR.length;
  const [a, b, c] = HOT_AIR[((Math.round(kind) % n) + n) % n];
  const N = 10;
  const SHAPE = [[0.034, -0.196], [0.052, -0.15], [0.086, -0.092], [0.116, -0.032], [0.13, 0.03], [0.118, 0.088], [0.082, 0.128], [0, 0.146]];
  const craft = live(group(0, 0.78, 0));
  craft.add(fuse(`fine|balloon|${a}|${b}|${c}`, () => {
    const parts = [];
    const add = (...m) => parts.push(...m);
    add(...gores(SHAPE.slice(0, 4), N, (i) => (i % 2 ? b : a)));
    add(...gores(SHAPE.slice(3, 6), N, (i) => (i % 2 ? a : b)));
    add(...gores(SHAPE.slice(5, 7), N, (i) => (i % 2 ? b : a)));
    add(P(turned([SHAPE[6], SHAPE[7]], N), c));
    add(cyl(0.037, 0.035, 0.01, N, c, 0, -0.2, 0));
    add(cyl(0.044, 0.044, 0.002, N, F.woodDark, 0, -0.165, 0, FLAT));
    // The basket on its four ropes, the burner slung between them.
    const rope = bar([[0.0215, -0.2, 0.0215], [0.0245, -0.25, 0.0245]], 0.0018, { sides: 3 });
    for (let i = 0; i < 4; i++) add(P(rope, F.woodDark, 0, 0, 0, { r: [0, i * RIGHT, 0], noCast: true }));
    for (const turn of [1, -1]) add(box(0.062, 0.003, 0.003, F.woodDark, 0, -0.2165, 0, { r: [0, (turn * Math.PI) / 4, 0], noCast: true }));
    add(box(0.014, 0.008, 0.014, F.woodDark, 0, -0.214, 0, FLAT));
    add(P(frustum(0.042, 0.042, 0.05, 0.05, 0.038), F.woodMid, 0, -0.29, 0));
    add(box(0.055, 0.006, 0.055, F.woodDark, 0, -0.25, 0));
    add(box(0.046, 0.005, 0.046, F.woodDark, 0, -0.282, 0, FLAT));
    for (let i = 0; i < 4; i++) {
      const sx = Math.round(Math.sin(i * RIGHT));
      const sz = Math.round(Math.cos(i * RIGHT));
      add(P(G.ico(0.008, 0), b, sx * 0.0315, -0.273, sz * 0.0315, { s: [1, 1.3, 1], noCast: true }));
      add(box(0.002, 0.018, 0.002, F.woodDark, sx * 0.0295, -0.258, sz * 0.0295, FLAT));
    }
    // Somebody aboard.
    add(cyl(0.008, 0.0105, 0.022, 6, c, 0.013, -0.246, 0.013, FLAT));
    add(ball(0.0105, SKIN[0], 0.013, -0.226, 0.013, FLAT));
    return parts;
  }));
  const arm = live(group(0.022, -0.238, 0.013));
  arm.add(box(0.0045, 0.022, 0.0045, c, 0, 0.011, 0, FLAT));
  craft.add(arm);
  const flame = live(P(G.cone(0.008, 0.03, 5), glow('#ffb347', '#ff7a1a', 1.2), 0, -0.195, 0, FLAT));
  craft.add(flame);
  g.add(craft);
  g.userData.tick = (env, ph) => {
    craft.position.y = 0.78 + Math.sin(env.t * 0.8 + ph) * 0.03;
    craft.rotation.y = env.t * 0.15 + ph;
    arm.rotation.z = -0.7 + Math.sin(env.t * 7 + ph) * 0.45;
    const lick = 0.8 + Math.abs(Math.sin(env.t * 9 + ph)) * 0.5;
    flame.scale.set(1, lick, 1);
    flame.position.y = -0.21 + 0.015 * lick;
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- cafés

const RATTAN = '#e0b060';
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.7, depthWrite: false });

/** A round bistro table standing at x, z, with something on it (`set` picks what). */
function tableParts(x, z, set = 0, h = 0.036, r = 0.017) {
  const parts = [
    cyl(r, r, 0.003, 6, F.white, x, h, z),
    cyl(0.002, 0.003, mm(h - 0.003), 4, F.iron, x, mm(h - 0.003) / 2 + 0.0015, z, FLAT),
    box(0.014, 0.003, 0.014, F.iron, x, 0.0015, z, { r: [0, 0.785, 0], noCast: true }),
  ];
  const top = h + 0.0015;
  if (set % 3 === 0) {
    parts.push(cyl(0.002, 0.0035, 0.013, 4, '#2f9a48', x - r * 0.3, top + 0.0065, z + r * 0.1, FLAT));
    parts.push(cyl(0.003, 0.002, 0.005, 4, F.yellow, x + r * 0.35, top + 0.0025, z - r * 0.2, FLAT));
  } else if (set % 3 === 1) {
    parts.push(cyl(0.0035, 0.0028, 0.005, 4, F.red, x + r * 0.3, top + 0.0025, z + r * 0.25, FLAT));
    parts.push(cyl(0.0035, 0.0028, 0.005, 4, F.blue, x - r * 0.35, top + 0.0025, z - r * 0.15, FLAT));
  } else {
    parts.push(cyl(0.006, 0.006, 0.002, 6, F.yellow, x, top + 0.001, z + r * 0.1, FLAT));
    parts.push(cyl(0.0035, 0.0028, 0.005, 4, F.red, x + r * 0.45, top + 0.0025, z - r * 0.3, FLAT));
  }
  return parts;
}

/** A rattan bistro chair: its seat about x, z, and `ry` turns the way it faces (+z as built). */
function chairParts(x, z, ry = 0, tint = F.red, k = 1) {
  return placed([
    box(0.016, 0.003, 0.016, RATTAN, 0, 0.021, 0),
    box(0.017, 0.022, 0.003, RATTAN, 0, 0.034, -0.0078, { r: [-0.12, 0, 0] }),
    box(0.013, 0.006, 0.0038, tint, 0, 0.038, -0.0082, { r: [-0.12, 0, 0], noCast: true }),
    box(0.0135, 0.02, 0.013, F.iron, 0, 0.01, 0, FLAT),
  ], x, 0, z, { ry, s: k });
}

/** A waiter in black with a long white apron, a tray on the flat of his hand. Full size: scale him down. */
function waiterParts() {
  return [
    ...personParts(F.dark, { head: SKIN[1] }),
    box(0.036, 0.052, 0.008, F.white, 0, 0.03, 0.0235, { r: [-0.11, 0, 0], noCast: true }),
    box(0.014, 0.008, 0.006, F.red, 0, 0.09, 0.02, FLAT),
    box(0.01, 0.01, 0.032, F.dark, 0.016, 0.08, 0.03, FLAT),
    cyl(0.022, 0.022, 0.004, 8, '#dfe6ee', 0.014, 0.088, 0.05, FLAT),
    cyl(0.004, 0.006, 0.024, 5, '#2f9a48', 0.007, 0.102, 0.048, FLAT),
    cyl(0.006, 0.0045, 0.01, 5, F.yellow, 0.022, 0.095, 0.055, FLAT),
  ];
}

/** A small black cat sitting, front to +z. Full size about 0.12 tall: scale it down. */
function catParts() {
  const coat = '#2b2633';
  return [
    P(G.sph(1, 6, 4), coat, 0, 0.036, 0, { s: [0.03, 0.04, 0.034] }),
    ball(0.025, coat, 0, 0.09, 0.012),
    ...[-1, 1].map((s) => P(G.cone(0.011, 0.024, 3), coat, s * 0.015, 0.117, 0.012, FLAT)),
    box(0.009, 0.009, 0.07, coat, 0.024, 0.014, -0.046, { r: [0.5, 0.4, 0], noCast: true }),
  ];
}

/**
 * The café on the corner, its turret looking at +X +Z: arched café windows under striped awnings
 * on both streets, the door in the corner, a balcony along the first floor, dormers in a zinc
 * roof, chimney stacks with their rows of pots (one smoking), a cat up there; and on the
 * pavement the terrace, with its customers, a waiter, the menu board and hedges in boxes.
 */
export function cornerCafe() {
  const g = group();
  const wall = '#fff1d6';
  const trim = '#ecd9b6';
  const shop = '#b03a48';
  const W = 0.32;
  const H = W / 2;
  const T = 0.012;
  const BASE = 0.11;
  const FL = 0.075;
  const UP = FL * 3;
  const TOP = BASE + UP;
  const C = H - 0.01; // the turret's axis
  const Z0 = H - T; // the back of a street front's skin

  // The block behind the two street fronts; its other two sides are plain party walls.
  const core = mm(W - T - 0.002);
  const off = -(T + 0.002) / 2;
  g.add(box(core, TOP, core, wall, off, TOP / 2, off));
  g.add(box(mm(W - T), BASE, 0.006, shop, -T / 2, BASE / 2, -H));
  g.add(box(0.006, BASE, mm(W - T), shop, -H, BASE / 2, -T / 2));
  g.add(box(W + 0.008, 0.008, W + 0.008, trim, 0, BASE + 0.001, 0, FLAT));
  g.add(...cornice(W, W, TOP, trim, { steps: 2, out: 0.012, h: 0.007 }));
  // The back: a door and a few small windows; the side: a blind wall with a chimney breast.
  g.add(box(0.03, 0.06, 0.004, F.dark, -0.06, 0.03, -H - 0.003, FLAT));
  for (const [x, y] of [[0.05, BASE + 0.04], [-0.06, BASE + 0.04], [0.05, BASE + 0.115], [-0.06, BASE + 0.19]]) {
    g.add(box(0.026, 0.034, 0.004, F.window, x, y, -H, FLAT));
  }
  g.add(box(0.008, TOP, 0.05, F.brick, -H - 0.002, TOP / 2, -0.035));

  for (const m of [1, -1]) {
    // m = 1: the +Z front; m = -1: the +X front, which is the same front seen in a mirror
    const face = group();
    face.rotation.y = m > 0 ? 0 : RIGHT;
    const add = (...parts) => face.add(...parts);
    const cols = [-0.105, -0.03, 0.045].map((x) => x * m);

    // The café: two wide arched windows and a door through the red front, the room lit behind them.
    add(P(pierced(W, BASE, T, [[-0.108 * m, 0.012, 0.06, 0.044, 1], [-0.03 * m, 0.012, 0.06, 0.044, 1], [0.05 * m, 0.004, 0.03, 0.056, 1]]), shop, 0, 0, Z0));
    add(box(0.15, 0.08, 0.002, pane(), -0.069 * m, 0.05, Z0 - 0.001, FLAT));
    for (const x of [-0.108, -0.03]) {
      add(box(0.003, 0.072, 0.003, F.cream, x * m, 0.048, Z0 + 0.0025, FLAT));
    }
    add(box(0.034, 0.074, 0.002, F.dark, 0.05 * m, 0.041, Z0 - 0.001, FLAT));
    add(box(0.21, 0.011, 0.003, gold(), -0.045 * m, BASE - 0.008, H + 0.0015, FLAT));

    // The awning: red and white, a scalloped edge hanging from it.
    const AW = 0.236;
    const ax = -0.042 * m;
    const TILT = 0.36;
    const REACH = 0.064;
    const ay = BASE - 0.016 - (Math.sin(TILT) * REACH) / 2;
    const az = H + (Math.cos(TILT) * REACH) / 2;
    add(box(AW, 0.007, REACH, F.red, ax, ay, az, { r: [TILT, 0, 0] }));
    for (let i = 0; i < 4; i++) add(box(mm(AW / 9), 0.008, mm(REACH + 0.0008), F.white, ax + (i - 1.5) * ((AW * 2) / 9), ay, az, { r: [TILT, 0, 0], noCast: true }));
    const ey = BASE - 0.016 - Math.sin(TILT) * REACH;
    const ez = H + Math.cos(TILT) * REACH;
    add(box(AW, 0.01, 0.003, F.white, ax, ey - 0.004, ez, FLAT));
    for (let i = 0; i < 9; i++) {
      add(P(G.cyl(mm(AW / 18), mm(AW / 18), 0.003, 2, Math.PI), i % 2 ? F.white : F.red, ax + (i - 4) * (AW / 9), ey - 0.009, ez, { r: [0, -RIGHT, -RIGHT], s: [0.62, 1, 1], noCast: true }));
    }

    // Three floors of windows cut through the wall, the glass dark behind them.
    const panes = [];
    for (let f = 0; f < 3; f++) {
      const y0 = mm(f * FL + (f === 0 ? 0.016 : 0.018));
      for (const x of cols) panes.push(f === 2 ? [x, y0, 0.028, 0.02, 1] : [x, y0, 0.028, f ? 0.04 : 0.048, 0]);
    }
    add(P(pierced(W, UP, T, panes), wall, 0, BASE, Z0));
    add(box(0.19, mm(UP - 0.02), 0.002, F.window, -0.03 * m, BASE + UP / 2, Z0 - 0.001, FLAT));
    // A balcony right along the first floor; sills above it, and geraniums on the second.
    const by = BASE + 0.008;
    add(box(0.25, 0.006, 0.024, trim, -0.036 * m, by, H + 0.012));
    add(...railing(0.246, 0.022, F.iron, { pitch: 0.035, bar: 0.003, x: -0.036 * m, y: by + 0.003, z: H + 0.021 }));
    add(box(0.003, 0.022, 0.02, F.iron, -0.159 * m, by + 0.014, H + 0.011, FLAT));
    for (const x of cols) {
      for (const f of [1, 2]) add(box(0.036, 0.005, 0.01, trim, x, BASE + f * FL + 0.0155, H + 0.004, FLAT));
    }
    for (const x of [cols[0], cols[2]]) {
      add(box(0.034, 0.01, 0.012, F.leafDark, x, BASE + FL + 0.023, H + 0.009, FLAT));
      add(box(0.01, 0.01, 0.01, F.red, x - 0.009, BASE + FL + 0.031, H + 0.01, FLAT));
      add(box(0.01, 0.01, 0.01, F.pink, x + 0.008, BASE + FL + 0.03, H + 0.009, FLAT));
    }
    add(...dentils(0.24, TOP - 0.005, H + 0.004, wall, { size: 0.008, pitch: 0.034, x: -0.04 * m }));

    // Dormers in the roof.
    const RY = TOP + 0.014;
    for (const x of cols) {
      add(box(0.036, 0.046, 0.04, wall, x, RY + 0.023, H - 0.024));
      add(box(0.02, 0.02, 0.002, pane(), x, RY + 0.033, H - 0.003, FLAT));
      add(P(frustum(0.046, 0.046, 0.004, 0.046, 0.016), F.zincDark, x, RY + 0.046, H - 0.022));
    }
    g.add(face);
  }

  // The roof, its chimney stacks and their pots.
  const RY = TOP + 0.014;
  g.add(P(frustum(W + 0.012, W + 0.012, W - 0.07, W - 0.07, 0.085), F.zinc, 0, RY, 0));
  g.add(box(W - 0.062, 0.008, W - 0.062, F.zincDark, 0, RY + 0.089, 0));
  const RT = RY + 0.093;
  const brickDark = '#b0644a';
  g.add(box(0.036, 0.085, 0.085, F.brick, -0.095, RT + 0.03, -0.035));
  g.add(box(0.043, 0.007, 0.092, brickDark, -0.095, RT + 0.076, -0.035));
  [-0.03, -0.01, 0.01, 0.03].forEach((dz, i) => {
    const tall = i === 1 ? 0.04 : 0.026;
    g.add(cyl(0.007, 0.009, tall, 5, F.pot, -0.095, RT + 0.0795 + tall / 2, -0.035 + dz));
  });
  g.add(box(0.075, 0.06, 0.032, F.brick, 0.02, RT + 0.02, -0.1));
  g.add(box(0.082, 0.007, 0.039, brickDark, 0.02, RT + 0.0535, -0.1));
  for (const dx of [-0.022, 0, 0.022]) g.add(cyl(0.007, 0.009, 0.026, 5, F.pot, 0.02 + dx, RT + 0.07, -0.1));
  g.add(P(G.cone(0.011, 0.012, 5), F.iron, 0.02, RT + 0.089, -0.1, FLAT));
  g.add(...placed(catParts(), -0.06, RT, 0.085, { s: 0.42, ry: 0.5 }));

  // The corner turret: eight sides, a window in each that shows on every floor, a slate spire.
  const TR = 0.062;
  const EIGHTH = Math.PI / 8;
  const AP = TR * Math.cos(EIGHTH);
  const TH = TOP + 0.05;
  const turn = { r: [0, EIGHTH, 0] };
  g.add(cyl(TR, TR, TH, 8, wall, C, TH / 2, C, turn));
  g.add(cyl(TR + 0.002, TR + 0.002, BASE, 8, shop, C, BASE / 2, C, turn));
  g.add(cyl(0.068, 0.068, 0.008, 8, trim, C, BASE + 0.001, C, turn));
  g.add(cyl(0.069, 0.069, 0.014, 8, trim, C, TOP + 0.007, C, turn));
  g.add(cyl(0.072, 0.072, 0.01, 8, trim, C, TH + 0.005, C, turn));
  g.add(P(turned([[0.074, 0], [0.066, 0.014], [0.05, 0.05], [0.032, 0.086], [0.016, 0.12], [0.007, 0.15], [0, 0.156]], 8), F.zincDark, C, TH + 0.01, C, turn));
  g.add(cyl(0.0025, 0.0025, 0.04, 4, F.iron, C, TH + 0.184, C, FLAT));
  g.add(ball(0.009, gold(), C, TH + 0.172, C, FLAT));
  g.add(P(G.cone(0.011, 0.028, 3), F.red, C + 0.016, TH + 0.196, C, { r: [0, 0, -RIGHT], s: [1, 1, 0.25], noCast: true }));
  const frame = pierced(0.034, 0.056, 0.006, [[0, 0.01, 0.02, 0.026, 1]]);
  const doorway = pierced(0.042, 0.092, 0.006, [[0, 0.003, 0.026, 0.058, 1]]);
  for (const a of [0, Math.PI / 4, RIGHT]) {
    const sx = Math.sin(a);
    const cz = Math.cos(a);
    for (let f = 0; f < 3; f++) {
      const y = BASE + f * FL + 0.012;
      g.add(box(0.032, 0.05, 0.004, trim, C + sx * AP, y + 0.027, C + cz * AP, { r: [0, a, 0], noCast: true }));
      g.add(box(0.02, 0.036, 0.002, F.window, C + sx * (AP + 0.0022), y + 0.028, C + cz * (AP + 0.0022), { r: [0, a, 0], noCast: true }));
    }
    const out = AP + 0.002;
    if (a === Math.PI / 4) {
      // the way in, with a lamp over it
      g.add(P(doorway, F.cream, C + sx * out, 0, C + cz * out, { r: [0, a, 0], noCast: true }));
      g.add(box(0.028, 0.074, 0.002, F.dark, C + sx * (out + 0.001), 0.039, C + cz * (out + 0.001), { r: [0, a, 0], noCast: true }));
      g.add(box(0.016, 0.03, 0.002, pane(), C + sx * (out + 0.0016), 0.052, C + cz * (out + 0.0016), { r: [0, a, 0], noCast: true }));
      g.add(box(0.05, 0.004, 0.018, F.stoneShade, C + sx * (out + 0.008), 0.002, C + cz * (out + 0.008), { r: [0, a, 0], noCast: true }));
      g.add(ball(0.007, lamp(), C + sx * (out + 0.01), 0.1, C + cz * (out + 0.01), FLAT));
    } else {
      g.add(P(frame, F.cream, C + sx * out, 0.03, C + cz * out, { r: [0, a, 0], noCast: true }));
      g.add(box(0.022, 0.038, 0.002, pane(), C + sx * (out + 0.001), 0.058, C + cz * (out + 0.001), { r: [0, a, 0], noCast: true }));
    }
  }

  // The sign, hung out over the pavement.
  g.add(P(bar([[0, 0, 0], [0, 0.012, 0.03], [0, 0, 0.05]], 0.003, { sides: 3 }), F.iron, -0.146, BASE + 0.13, H, FLAT));
  g.add(cyl(0.016, 0.016, 0.005, 8, F.red, -0.146, BASE + 0.108, H + 0.038, { r: [0, 0, RIGHT] }));
  g.add(cyl(0.009, 0.009, 0.007, 8, F.cream, -0.146, BASE + 0.108, H + 0.038, { r: [0, 0, RIGHT], noCast: true }));

  // The terrace on the +Z pavement: two tables, their chairs and who sits there, the waiter.
  const ROW = 0.245;
  [[-0.1, 0], [0.005, 1]].forEach(([tx, i]) => {
    g.add(...tableParts(tx, ROW, i));
    g.add(...chairParts(tx - 0.037, ROW, RIGHT, i ? F.blue : F.red), ...chairParts(tx + 0.037, ROW, -RIGHT, i ? F.blue : F.red));
  });
  g.add(...folk(F.blue, 0.52, -0.131, 0.004, ROW, { head: SKIN[0] }));
  g.add(...folk(F.yellow, 0.52, -0.069, 0.004, ROW, { head: SKIN[2], hat: F.red }));
  g.add(...folk('#8f5bd6', 0.52, -0.026, 0.004, ROW, { head: SKIN[1] }));
  g.add(...placed(waiterParts(), 0.088, 0, 0.25, { s: 0.6, ry: -RIGHT }));
  // On the +X pavement: one more table, the menu on its easel, and hedges in boxes at both ends.
  g.add(...tableParts(ROW, -0.09, 2));
  g.add(...chairParts(ROW, -0.127, 0, F.red), ...chairParts(ROW, -0.053, Math.PI, F.red));
  g.add(...folk(F.green, 0.52, ROW, 0.004, -0.121, { head: SKIN[0], hat: F.white }));
  g.add(...placed([
    box(0.024, 0.042, 0.003, F.dark, 0, 0.02, 0.007, { r: [-0.3, 0, 0] }),
    box(0.024, 0.042, 0.003, F.dark, 0, 0.02, -0.007, { r: [0.3, 0, 0] }),
    box(0.027, 0.004, 0.007, F.wood, 0, 0.041, 0, FLAT),
    ...[0.031, 0.023, 0.015].map((y, i) => box(0.016 - i * 0.003, 0.0025, 0.001, F.white, -i * 0.0015, y, 0.0088 + (0.02 - y) * 0.309, { r: [-0.3, 0, 0], noCast: true })),
  ], 0.238, 0, 0.04, { ry: RIGHT }));
  for (const [x, z, ry] of [[-0.153, 0.241, RIGHT], [0.241, -0.153, 0]]) {
    g.add(...placed([
      box(0.046, 0.018, 0.014, '#2f7d5b', 0, 0.009, 0),
      box(0.042, 0.016, 0.011, F.leaf, 0, 0.025, 0),
      box(0.012, 0.008, 0.012, F.leafDark, -0.008, 0.034, 0, FLAT),
    ], x, 0, z, { ry }));
  }

  // Smoke from the tall pot.
  const puffs = [0, 1].map(() => {
    const p = ghost(live(P(G.sph(0.02, 7, 5), puff(), 0, 0, 0, FLAT)));
    g.add(p);
    return p;
  });
  g.userData.tick = (env, ph) => {
    puffs.forEach((p, i) => {
      const k = (((env.t * 0.4 + i / 2 + ph) % 1) + 1) % 1;
      p.position.set(-0.095 + k * 0.04, RT + 0.125 + k * 0.2, -0.045);
      p.scale.setScalar((0.5 + k * 1.2) * (1 - smooth((k - 0.7) / 0.3)) + 0.001);
    });
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * Two pavement tables under striped parasols, one leaning: rattan chairs, a drink left on each
 * table, a hedge in a box behind them, and a sparrow after the crumbs.
 */
export function cafe() {
  const g = group();
  const SHADE = [[0.049, -0.009], [0.051, 0], [0.029, 0.02], [0, 0.03]];
  const spots = [[-0.058, 0.006, F.red, 0.097, 0.07, 0.5], [0.062, 0.03, '#3f8f7a', 0.085, -0.1, 2.2]];
  spots.forEach(([x, z, tint, rim, lean, turn], i) => {
    g.add(...tableParts(x, z, i, 0.04, 0.022));
    g.add(...placed([
      cyl(0.0025, 0.0025, mm(rim + 0.02), 4, F.iron, 0, mm(rim + 0.02) / 2, 0, FLAT),
      ...gores(SHADE, 8, (k) => (k % 2 ? F.cream : tint), rim),
      cyl(0.047, 0.047, 0.002, 8, tint, 0, rim - 0.001, 0, FLAT),
      box(0.007, 0.007, 0.007, gold(), 0, rim + 0.033, 0, FLAT),
    ], x, 0, z, { rz: lean, ry: turn }));
    for (const side of [-1, 1]) {
      const a = turn + (side > 0 ? 0.3 : Math.PI + 0.1);
      g.add(...chairParts(x + Math.sin(a) * 0.043, z + Math.cos(a) * 0.043, a + Math.PI, i ? '#3f8f7a' : F.red, 1.15));
    }
  });
  // the hedge in its box, and somebody small
  g.add(box(0.2, 0.02, 0.02, '#2f7d5b', 0, 0.01, -0.05));
  g.add(box(0.19, 0.018, 0.015, F.leaf, 0, 0.029, -0.05));
  for (const [x, c] of [[-0.07, F.red], [-0.01, F.pink], [0.05, F.red], [0.085, F.yellow]]) g.add(box(0.01, 0.008, 0.01, c, x, 0.04, -0.05, FLAT));
  g.add(P(G.sph(1, 6, 4), '#a8734c', 0.005, 0.006, 0.07, { s: [0.0055, 0.0055, 0.008], r: [0, 0.6, 0] }));
  g.add(ball(0.004, '#855638', 0.0075, 0.0125, 0.0735, FLAT));
  g.add(P(G.cone(0.0015, 0.004, 3), F.orange, 0.01, 0.012, 0.0768, { r: [RIGHT, 0, -0.6], noCast: true }));
  return g;
}

// ---------------------------------------------------------------- the monument and the giraffe

/** A pigeon standing on the origin, beak to +z. */
function pigeonParts(coat = '#8e9bb5', dark = '#6f7c98') {
  return [
    P(G.sph(1, 6, 4), coat, 0, 0.011, 0, { s: [0.008, 0.008, 0.013], r: [-0.25, 0, 0] }),
    box(0.009, 0.009, 0.009, dark, 0, 0.021, 0.009, FLAT),
    P(G.cone(0.002, 0.006, 3), F.orange, 0, 0.02, 0.016, { r: [RIGHT, 0, 0], noCast: true }),
    box(0.008, 0.002, 0.011, dark, 0, 0.011, -0.014, { r: [-0.3, 0, 0], noCast: true }),
  ];
}

/** One of the three stone figures that sit round the monument, facing +z; `kind` picks what she holds. */
function allegoryParts(kind) {
  const c = F.white;
  const parts = [
    box(0.064, 0.036, 0.04, F.stoneShade, 0, 0.018, -0.012),
    P(frustum(0.056, 0.032, 0.048, 0.024, 0.05), c, 0, 0, 0.026),
    box(0.052, 0.022, 0.05, c, 0, 0.047, 0.006),
    cyl(0.017, 0.025, 0.062, 6, c, 0, 0.088, -0.008),
    ball(0.016, c, 0, 0.134, -0.006),
  ];
  if (kind === 0) {
    // a torch held high
    parts.push(box(0.008, 0.05, 0.008, c, 0.027, 0.126, 0, { r: [0, 0, -0.35] }));
    parts.push(cyl(0.004, 0.003, 0.03, 4, F.stoneShade, 0.037, 0.16, 0, FLAT));
    parts.push(P(G.cone(0.008, 0.022, 5), F.yellow, 0.037, 0.186, 0, FLAT));
  } else if (kind === 1) {
    // a standard
    parts.push(cyl(0.0025, 0.0025, 0.13, 4, F.stoneShade, -0.031, 0.095, 0.014, FLAT));
    parts.push(P(G.cone(0.012, 0.036, 3), F.bronze, -0.012, 0.146, 0.014, { r: [0, 0, -RIGHT], s: [1, 1, 0.25], noCast: true }));
  } else {
    // a sheaf of corn, and a child at her knee
    parts.push(cyl(0.012, 0.006, 0.042, 5, F.yellow, 0.031, 0.079, 0.02, FLAT));
    parts.push(cyl(0.007, 0.01, 0.03, 5, c, -0.032, 0.045, 0.03, FLAT));
    parts.push(ball(0.009, c, -0.032, 0.068, 0.03, FLAT));
  }
  return parts;
}

/** The bronze lion, walking toward +x. */
function lionParts() {
  const c = F.bronze;
  const d = F.bronzeDark;
  return [
    box(0.062, 0.03, 0.028, c, -0.006, 0.047, 0),
    ...[[-0.03, 0.009], [-0.03, -0.009], [0.018, 0.009], [0.018, -0.009]].map(([x, z]) => box(0.011, 0.034, 0.011, c, x, 0.017, z)),
    ball(0.024, d, 0.03, 0.058, 0),
    ball(0.0155, c, 0.046, 0.064, 0),
    box(0.014, 0.011, 0.014, c, 0.06, 0.059, 0, FLAT),
    P(bar([[-0.036, 0.056, 0], [-0.052, 0.062, 0], [-0.058, 0.046, 0], [-0.054, 0.034, 0]], 0.003, { sides: 3 }), c),
    ball(0.006, d, -0.054, 0.03, 0, FLAT),
  ];
}

/**
 * The monument to the Republic: steps, a drum set with bronze reliefs, three stone figures seated
 * round the pedestal (the torch, the standard, the sheaf), the lion and the urn out in front, and
 * Marianne in bronze on top with her cap, her laurels, the olive branch held up and the tablet at
 * her side. Pigeons have found her. Faces +Z.
 */
export function marianne() {
  const g = group();
  const B = F.bronze;
  const BD = F.bronzeDark;

  g.add(P(turned([[0.265, 0], [0.265, 0.022], [0.238, 0.022], [0.238, 0.044], [0.212, 0.044], [0.212, 0.062], [0, 0.062]], 16), F.stoneShade));
  g.add(P(turned([[0.2, 0.06], [0.2, 0.082], [0.185, 0.092], [0.185, 0.2], [0.2, 0.21], [0.2, 0.225], [0, 0.225]], 12), F.stone));
  for (let i = 1; i < 11; i++) {
    const a = ((i + 0.5) / 12) * TAU;
    const out = 0.185 * Math.cos(TAU / 24) + 0.001;
    g.add(box(0.068, 0.078, 0.006, i % 2 ? B : BD, Math.sin(a) * out, 0.146, Math.cos(a) * out, { r: [0, a, 0], noCast: true }));
  }
  g.add(P(turned([[0.128, 0.223], [0.118, 0.38], [0.14, 0.394], [0.14, 0.412], [0.122, 0.43], [0, 0.43]], 12), F.stone));
  g.add(cyl(0.1215, 0.123, 0.022, 12, B, 0, 0.335, 0, FLAT));

  [60, 180, 300].forEach((deg, k) => {
    const a = (deg * Math.PI) / 180;
    g.add(...placed(allegoryParts(k), Math.sin(a) * 0.152, 0.225, Math.cos(a) * 0.152, { ry: a }));
  });

  // The lion on its own block in front of the steps, the urn it guards beside it.
  g.add(box(0.11, 0.064, 0.062, F.stone, 0, 0.076, 0.201));
  g.add(box(0.118, 0.006, 0.07, F.stoneShade, 0, 0.109, 0.201));
  g.add(...placed(lionParts(), -0.004, 0.112, 0.196, { s: 0.92 }));
  g.add(P(turned([[0.007, 0], [0.011, 0.007], [0.011, 0.018], [0.006, 0.023], [0.009, 0.028], [0, 0.03]], 6), F.yellow, 0.034, 0.112, 0.222));

  // Marianne.
  g.add(cyl(0.062, 0.072, 0.02, 8, BD, 0, 0.44, 0));
  g.add(P(turned([[0.058, 0], [0.05, 0.05], [0.036, 0.12], [0.03, 0.16], [0.035, 0.19], [0.03, 0.215], [0.014, 0.23], [0, 0.23]], 8), B, 0, 0.45, 0));
  g.add(ball(0.026, B, 0, 0.7, 0));
  g.add(P(G.cone(0.025, 0.045, 6), BD, 0, 0.735, 0.004, { r: [0.55, 0, 0] }));
  g.add(P(G.tor(0.0265, 0.004, 3, 8), F.yellow, 0, 0.712, 0, { r: [RIGHT, 0, 0], noCast: true }));
  g.add(box(0.013, 0.09, 0.013, B, -0.052, 0.7, 0, { r: [0, 0, 0.5] }));
  g.add(box(0.004, 0.05, 0.004, F.yellow, -0.078, 0.762, 0, { r: [0, 0, 0.2], noCast: true }));
  for (const [x, y, lean] of [[-0.089, 0.766, 0.95], [-0.071, 0.776, -0.8], [-0.088, 0.784, 0.6]]) {
    g.add(P(G.cone(0.007, 0.022, 3), F.yellow, x, y, 0, { r: [0, 0, lean], s: [1, 1, 0.3], noCast: true }));
  }
  g.add(box(0.012, 0.075, 0.012, B, 0.041, 0.625, 0.01, { r: [0, 0, 0.305] }));
  g.add(box(0.034, 0.05, 0.008, BD, 0.058, 0.565, 0.016, { r: [0, 0, -0.15] }));

  // Pigeons: one on the pedestal at her feet, one on the lion, one pecking about on the steps.
  g.add(...placed(pigeonParts(), -0.085, 0.43, 0.075, { ry: -0.9 }));
  g.add(...placed(pigeonParts(), -0.012, 0.169, 0.196, { ry: 1.9, s: 0.9 }));
  const bird = live(fuse('fine|pigeon', () => pigeonParts()));
  const at = -0.75;
  bird.position.set(Math.sin(at) * 0.225, 0.044, Math.cos(at) * 0.225);
  bird.rotation.order = 'YXZ';
  bird.rotation.y = at + RIGHT;
  g.add(bird);
  g.userData.tick = (env, ph) => {
    bird.rotation.x = Math.max(0, Math.sin(env.t * 2.2 + ph)) ** 6 * 0.65;
  };
  g.userData.tick(STILL, 0);
  return g;
}

/**
 * A giraffe, nose to +X: a sloping back, long legs with a knee in them, patches right through
 * its hide, a tufted tail; the neck swings from the shoulder with its mane, its horns and its
 * ears. With `eats` it reaches down for the branch somebody holds up and chews it.
 */
export function giraffe({ eats = false } = {}) {
  const g = group();
  const coat = '#f5c84b';
  const spot = '#b0692f';
  const hoof = '#6b4423';
  const patch = (r, len, x, y, turn) => cyl(r, r, len, 5, spot, x, y, 0, { r: [RIGHT, turn, 0], noCast: true });

  g.add(P(profiled([[-0.106, 0.258], [-0.112, 0.3], [-0.088, 0.336], [0.058, 0.378], [0.104, 0.362], [0.116, 0.31], [0.092, 0.25], [0.02, 0.232], [-0.06, 0.24]], 0.085, 0.012), coat));
  for (const [x, z, lean] of [[0.08, 0.022, 0.04], [0.07, -0.022, -0.07], [-0.08, 0.022, -0.04], [-0.07, -0.022, 0.06]]) {
    g.add(cyl(0.02, 0.0095, 0.258, 5, coat, x, 0.146, z, { r: [0, 0, lean] }));
    g.add(cyl(0.012, 0.0135, 0.02, 4, hoof, mm(x + Math.sin(lean) * 0.129), 0.01, z));
  }
  g.add(patch(0.023, 0.089, -0.066, 0.294, 0.3), patch(0.02, 0.089, -0.02, 0.318, 1.1), patch(0.021, 0.089, 0.024, 0.28, 0.7), patch(0.019, 0.089, 0.068, 0.326, 0), patch(0.012, 0.089, -0.024, 0.268, 0.5), patch(0.011, 0.089, 0.026, 0.338, 0.2));
  g.add(P(bar([[-0.106, 0.305, 0], [-0.118, 0.27, 0], [-0.12, 0.2, 0]], 0.004, { sides: 3 }), coat));
  g.add(P(G.cone(0.008, 0.032, 4), spot, -0.12, 0.186, 0, { r: [Math.PI, 0, 0], noCast: true }));
  // a small bird rides on its back
  g.add(P(G.sph(1, 6, 4), F.white, -0.04, 0.357, 0, { s: [0.011, 0.007, 0.007] }));
  g.add(box(0.007, 0.007, 0.007, F.white, -0.031, 0.365, 0, FLAT));
  g.add(P(G.cone(0.002, 0.007, 3), F.red, -0.025, 0.365, 0, { r: [0, 0, -RIGHT], noCast: true }));

  const neck = live(group(0.085, 0.31, 0));
  neck.add(fuse('fine|giraffe|neck', () => [
    P(G.sph(0.039, 5, 3), coat),
    P(frustum(0.072, 0.05, 0.03, 0.03, 0.335), coat),
    box(0.009, 0.27, 0.012, spot, -0.027, 0.185, 0, { r: [0, 0, -0.063] }),
    P(profiled([[-0.014, 0.33], [-0.016, 0.366], [0.004, 0.382], [0.034, 0.38], [0.074, 0.36], [0.1, 0.35], [0.103, 0.334], [0.088, 0.322], [0.02, 0.32]], 0.05, 0.011), coat),
    box(0.012, 0.016, 0.034, hoof, 0.099, 0.342, 0),
    box(0.007, 0.008, 0.05, hoof, 0.052, 0.356, 0),
    ...[-1, 1].flatMap((s) => [
      cyl(0.004, 0.005, 0.022, 4, spot, 0.012, 0.39, s * 0.011),
      box(0.008, 0.006, 0.008, hoof, 0.012, 0.403, s * 0.011),
      P(G.cone(0.008, 0.03, 4), coat, -0.004, 0.368, s * 0.032, { r: [s * 1.25, 0, 0] }),
    ]),
    patch(0.018, 0.048, 0.004, 0.075, 0.2), patch(0.014, 0.043, -0.004, 0.16, 0.9), patch(0.011, 0.038, 0.003, 0.24, 0.5),
  ]));
  g.add(neck);
  let frond = null;
  if (eats) {
    frond = live(group(0.1, 0.33, 0));
    frond.visible = false;
    frond.add(fuse('fine|giraffe|frond', () => [
      P(G.cone(0.012, 0.042, 4), F.leaf, 0.018, 0, 0, { r: [0, 0, -RIGHT], s: [1, 1, 0.35] }),
      P(G.cone(0.01, 0.034, 4), F.leafDark, 0.012, 0.012, 0, { r: [0, 0, -0.8], s: [1, 1, 0.35] }),
      P(G.cone(0.01, 0.034, 4), F.leafDark, 0.012, -0.012, 0, { r: [0, 0, -2.3], s: [1, 1, 0.35] }),
    ]));
    neck.add(frond);
  }

  g.userData.tick = (env, ph) => {
    const s = sinceOf(env);
    const sway = Math.sin(env.t * 0.9 + ph) * 0.08;
    if (!eats) {
      const glad = s < 0 ? 0 : Math.max(1 - smooth((s - 5) / 2), 0.5 * hump(s % 9, 0, 2.4));
      neck.rotation.z = -0.5 + sway + glad * (0.38 + Math.sin(env.t * 7) * 0.1);
      return;
    }
    const c = s < 1 ? -1 : (s - 1) % 13;
    const down = c < 0 ? 0 : smooth(c / 1.5) * (1 - smooth((c - 3.2) / 1.1));
    const tug = c >= 1.5 && c < 3.2 ? Math.sin(c * 15) * 0.035 : 0;
    const chew = c < 0 ? 0 : smooth((c - 3.6) / 0.9) * (1 - smooth((c - 8) / 1));
    neck.rotation.z = -0.5 + sway * (1 - down) - 0.52 * down + tug + chew * (0.16 + Math.sin(c * 11) * 0.03);
    frond.visible = c >= 3 && c < 8.6;
    if (frond.visible) frond.scale.setScalar(Math.max(0.05, 1 - smooth((c - 4.5) / 4)));
  };
  g.userData.tick(STILL, 0);
  return g;
}

// ---------------------------------------------------------------- the traffic

const TYRE = F.dark;
const GLASS = '#bfe6f2';

/** Both wheels of an axle at x: they stand on the road and show a little outside the body. */
function axle(x, r = 0.012, w = 0.06) {
  return [
    cyl(r, r, w, 8, TYRE, x, r, 0, { r: [RIGHT, 0, 0] }),
    cyl(mm(r * 0.45), mm(r * 0.45), w + 0.002, 5, F.cream, x, r, 0, { r: [RIGHT, 0, 0], noCast: true }),
  ];
}

const headlights = (x, y) => [-1, 1].map((s) => box(0.004, 0.007, 0.009, F.yellow, x, y, s * 0.017, FLAT));

/** Every vehicle has its nose to +x and its wheels on y = 0. A small car with a round back. */
function carParts() {
  return [
    P(profiled([[-0.055, 0.013], [-0.058, 0.03], [-0.05, 0.041], [0.022, 0.043], [0.05, 0.037], [0.058, 0.027], [0.056, 0.013]], 0.056, 0.006), F.red),
    P(profiled([[-0.05, 0.04], [-0.04, 0.059], [-0.02, 0.069], [0.008, 0.069], [0.023, 0.042]], 0.05, 0.008), F.cream),
    box(0.034, 0.013, 0.052, GLASS, -0.01, 0.054, 0, FLAT),
    box(0.003, 0.022, 0.03, GLASS, 0.0159, 0.0557, 0, { r: [0, 0, 0.507], noCast: true }),
    ...axle(-0.034), ...axle(0.034),
    ...headlights(0.057, 0.031),
    box(0.004, 0.005, 0.05, TYRE, 0.058, 0.017, 0, FLAT),
    box(0.004, 0.005, 0.05, TYRE, -0.058, 0.017, 0, FLAT),
    // a case strapped on the roof
    box(0.02, 0.008, 0.026, F.wood, -0.006, 0.073, 0, FLAT),
  ];
}

/** A delivery van, square as a box, crates on its roof. */
function vanParts() {
  return [
    P(profiled([[-0.06, 0.014], [-0.06, 0.075], [0.022, 0.075], [0.035, 0.05], [0.056, 0.045], [0.06, 0.032], [0.06, 0.014]], 0.056, 0.004), F.cream),
    box(0.074, 0.012, 0.0575, F.blue, -0.02, 0.04, 0, FLAT),
    box(0.003, 0.02, 0.04, GLASS, 0.0292, 0.0629, 0, { r: [0, 0, 0.479], noCast: true }),
    box(0.014, 0.013, 0.0575, GLASS, 0.012, 0.061, 0, FLAT),
    box(0.058, 0.003, 0.044, TYRE, -0.024, 0.0765, 0, FLAT),
    box(0.02, 0.012, 0.02, F.wood, -0.04, 0.084, 0.006, FLAT),
    box(0.016, 0.009, 0.018, F.blue, -0.016, 0.0825, -0.008, FLAT),
    ...axle(-0.036), ...axle(0.036),
    ...headlights(0.059, 0.036),
  ];
}

/** A taxi: a chequered band along it and a lit sign on the roof. */
function taxiParts() {
  return [
    P(profiled([[-0.058, 0.013], [-0.06, 0.034], [-0.05, 0.041], [0.05, 0.041], [0.06, 0.033], [0.058, 0.013]], 0.056, 0.005), F.yellow),
    P(profiled([[-0.036, 0.04], [-0.026, 0.063], [0.012, 0.063], [0.026, 0.04]], 0.05, 0.007), F.yellow),
    box(0.034, 0.012, 0.052, GLASS, -0.007, 0.052, 0, FLAT),
    box(0.003, 0.017, 0.032, GLASS, 0.0197, 0.0519, 0, { r: [0, 0, 0.547], noCast: true }),
    box(0.003, 0.017, 0.032, GLASS, -0.0316, 0.0518, 0, { r: [0, 0, -0.41], noCast: true }),
    box(0.072, 0.006, 0.0572, F.cream, 0, 0.03, 0, FLAT),
    ...[-0.027, -0.009, 0.009, 0.027].map((x) => box(0.009, 0.006, 0.0578, TYRE, x, 0.03, 0, FLAT)),
    box(0.012, 0.007, 0.022, lamp(), -0.007, 0.0665, 0, FLAT),
    ...axle(-0.036), ...axle(0.036),
    box(0.004, 0.005, 0.05, TYRE, 0.06, 0.018, 0, FLAT),
    box(0.004, 0.005, 0.05, TYRE, -0.06, 0.018, 0, FLAT),
  ];
}

/** A bus with its top deck open and people up there. */
function busParts() {
  const riders = [[-0.044, 0.011, F.blue], [-0.02, -0.011, F.red], [0.004, 0.011, F.yellow], [0.028, -0.011, F.blue]];
  return [
    P(profiled([[-0.066, 0.014], [-0.066, 0.06], [0.058, 0.06], [0.066, 0.048], [0.066, 0.014]], 0.056, 0.004), F.green),
    box(0.1, 0.014, 0.0575, GLASS, -0.008, 0.044, 0, FLAT),
    ...[-0.04, -0.008, 0.024].map((x) => box(0.005, 0.014, 0.058, F.green, x, 0.044, 0, FLAT)),
    box(0.134, 0.012, 0.058, F.cream, -0.001, 0.066, 0),
    box(0.004, 0.012, 0.046, GLASS, 0.062, 0.078, 0, FLAT),
    ...riders.flatMap(([x, z, c]) => [cyl(0.007, 0.009, 0.016, 5, c, x, 0.08, z, FLAT), ball(0.0085, SKIN[0], x, 0.0945, z, FLAT)]),
    ...axle(-0.042), ...axle(0.042),
    ...headlights(0.065, 0.03),
  ];
}

/** A scooter and its rider, scarf flying. */
function scooterParts() {
  return [
    cyl(0.009, 0.009, 0.007, 8, TYRE, -0.024, 0.009, 0, { r: [RIGHT, 0, 0] }),
    cyl(0.009, 0.009, 0.007, 8, TYRE, 0.025, 0.009, 0, { r: [RIGHT, 0, 0] }),
    P(profiled([[-0.036, 0.014], [-0.036, 0.034], [-0.012, 0.036], [-0.004, 0.018], [0.014, 0.017], [0.014, 0.011], [-0.02, 0.011]], 0.02, 0.004), F.teal),
    box(0.005, 0.032, 0.02, F.teal, 0.018, 0.03, 0, { r: [0, 0, 0.22] }),
    box(0.014, 0.006, 0.009, F.teal, 0.025, 0.02, 0, FLAT),
    box(0.003, 0.003, 0.03, TYRE, 0.0135, 0.047, 0, FLAT),
    box(0.005, 0.007, 0.007, F.yellow, 0.019, 0.043, 0, FLAT),
    box(0.022, 0.005, 0.013, TYRE, -0.022, 0.038, 0, FLAT),
    cyl(0.008, 0.0095, 0.028, 5, F.red, -0.02, 0.054, 0, { r: [0, 0, -0.18] }),
    ball(0.009, SKIN[0], -0.016, 0.076, 0),
    P(G.dome(0.0105, 6, 3), F.cream, -0.016, 0.0765, 0, FLAT),
    P(G.cone(0.005, 0.022, 3), F.blue, -0.034, 0.068, 0, { r: [0, 0, RIGHT], s: [1, 1, 0.3], noCast: true }),
  ];
}

/** Somebody on a bicycle in a striped jersey and a beret, the bread on the carrier. */
function bikeParts() {
  const lean = { r: [0, 0, -0.4], noCast: true };
  return [
    P(G.tor(0.0115, 0.0018, 3, 10), TYRE, -0.021, 0.0133, 0, FLAT),
    P(G.tor(0.0115, 0.0018, 3, 10), TYRE, 0.021, 0.0133, 0, FLAT),
    P(bar([[-0.021, 0.0133, 0], [-0.006, 0.034, 0], [0.014, 0.032, 0], [0.021, 0.0133, 0]], 0.0014, { sides: 3 }), F.red),
    P(bar([[-0.006, 0.034, 0], [0, 0.015, 0], [0.014, 0.032, 0]], 0.0014, { sides: 3 }), F.red),
    box(0.003, 0.012, 0.003, F.red, 0.015, 0.038, 0, FLAT),
    box(0.003, 0.003, 0.02, TYRE, 0.016, 0.044, 0, FLAT),
    box(0.01, 0.003, 0.006, TYRE, -0.007, 0.037, 0, FLAT),
    cyl(0.0075, 0.0085, 0.03, 5, F.blue, -0.001, 0.052, 0, lean),
    cyl(0.0088, 0.0094, 0.004, 5, F.cream, -0.0033, 0.0465, 0, lean),
    cyl(0.0084, 0.0088, 0.004, 5, F.cream, 0.0013, 0.0575, 0, lean),
    ball(0.0085, SKIN[0], 0.0085, 0.0745, 0),
    cyl(0.0095, 0.0095, 0.004, 6, TYRE, 0.0078, 0.083, 0, { r: [0, 0, 0.2], noCast: true }),
    box(0.004, 0.024, 0.004, TYRE, -0.003, 0.028, 0.005, { r: [0, 0, -0.5], noCast: true }),
    box(0.004, 0.024, 0.004, TYRE, -0.004, 0.028, -0.005, { r: [0, 0, 0.3], noCast: true }),
    cyl(0.003, 0.003, 0.04, 4, F.wood, -0.02, 0.046, 0, { r: [0, 0, 1.2], noCast: true }),
  ];
}

const VEHICLES = [carParts, vanParts, taxiParts, busParts, scooterParts, bikeParts];

/**
 * What goes round a roundabout, nose to tail on a ring of radius `r`: no two alike. A small
 * round-backed car, a delivery van, a taxi, an open-topped bus, a scooter and a cyclist take the
 * `n` places in turn, and which one leads depends on the ring, so that two roundabouts differ.
 */
export function traffic({ r = 0.52, n = 5 } = {}) {
  const g = group();
  const ring = live(group());
  const lead = Math.round(r * 100 + n) % 6;
  ring.add(fuse(`fine|traffic|${r}|${n}`, () => {
    const parts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (i % 2) * 0.35;
      parts.push(...placed(VEHICLES[(i + lead) % 6](), Math.sin(a) * r, 0, Math.cos(a) * r, { ry: a }));
    }
    return parts;
  }));
  g.add(ring);
  g.userData.tick = (env, ph) => {
    ring.rotation.y = env.t * 0.45 + ph;
  };
  return g;
}

// ---------------------------------------------------------------- along the quay and the pavement

/**
 * The booksellers' boxes on the quay wall: one with its lid up and prints pinned inside it, one
 * propped half open over its stacks, one shut with the cat asleep on it; and the bookseller at
 * the end of the row on a folding chair, reading the paper. As thin as the wall it sits on, and
 * the same from the pavement as from the river.
 */
export function bookstalls() {
  const g = group();
  const green = '#2f7d5b';
  const lidGreen = '#256349';
  const TOP = 0.042;
  const BY = TOP + 0.024;
  const HINGE = 0.013;
  const LID = 0.028;
  g.add(box(0.196, 0.036, 0.022, F.stone, -0.026, 0.018, 0));
  g.add(box(0.202, 0.006, 0.028, F.stoneShade, -0.026, 0.039, 0));
  const chest = (x) => g.add(box(0.058, 0.024, 0.026, green, x, TOP + 0.012, 0));
  // a lid standing on its hinge along the `side` edge, leaning `lean` from upright over the box;
  // prints pinned to its under side
  const lid = (x, side, lean, prints) => {
    const cy = BY + (Math.cos(lean) * LID) / 2;
    const cz = side * (HINGE - (Math.sin(lean) * LID) / 2);
    g.add(box(0.058, LID, 0.003, lidGreen, x, cy, cz, { r: [-side * lean, 0, 0] }));
    prints.forEach(([dx, w, h, c]) => {
      g.add(box(w, h, 0.001, c, x + dx, cy - Math.sin(lean) * 0.0021, cz - side * Math.cos(lean) * 0.0021, { r: [-side * lean, 0, 0], noCast: true }));
    });
  };
  const spines = [F.red, F.cream, F.blue, F.yellow, F.teal, F.pink, F.orange];

  const x1 = -0.09;
  chest(x1);
  lid(x1, 1, 0.3, [[-0.018, 0.013, 0.018, F.cream], [0, 0.014, 0.016, F.pink], [0.018, 0.012, 0.019, F.yellow]]);
  [0.01, 0.008, 0.011, 0.007, 0.01, 0.009].forEach((h, i) => {
    g.add(box(0.0078, h, 0.015, spines[i], x1 + (i - 2.5) * 0.0088, BY + h / 2, -0.004, FLAT));
  });

  const x2 = -0.026;
  chest(x2);
  lid(x2, -1, 0.8, [[-0.013, 0.017, 0.014, F.cream], [0.012, 0.014, 0.016, F.teal]]);
  [[-0.018, 0.006, 3], [-0.002, 0.008, 5], [0.016, 0.005, 6]].forEach(([dx, h, c]) => {
    g.add(box(0.014, h, 0.01, spines[c], x2 + dx, BY + h / 2, 0.006, FLAT));
    g.add(box(0.012, 0.002, 0.009, spines[(c + 2) % 7], x2 + dx + 0.001, BY + h + 0.001, 0.006, FLAT));
  });
  for (const s of [-1, 1]) g.add(box(0.0015, 0.0195, 0.0015, F.iron, x2 + s * 0.027, BY + 0.0095, 0.0098, { r: [-0.23, 0, 0], noCast: true }));

  const x3 = 0.038;
  chest(x3);
  g.add(box(0.06, 0.004, 0.029, lidGreen, x3, BY + 0.002, 0));
  g.add(box(0.005, 0.006, 0.002, F.yellow, x3, BY - 0.006, -0.0138, FLAT));
  g.add(box(0.005, 0.006, 0.002, F.yellow, x3, BY - 0.006, 0.0138, FLAT));
  const cat = F.pot;
  g.add(P(G.sph(1, 6, 4), cat, x3 - 0.004, BY + 0.0095, 0, { s: [0.013, 0.0065, 0.009] }));
  g.add(ball(0.006, cat, x3 + 0.01, BY + 0.0105, 0.004, FLAT));
  for (const dx of [0.0075, 0.0125]) g.add(P(G.cone(0.0025, 0.005, 3), cat, x3 + dx, BY + 0.0175, 0.004, FLAT));
  g.add(P(bar([[x3 - 0.016, BY + 0.006, 0], [x3 - 0.012, BY + 0.006, 0.01], [x3 + 0.002, BY + 0.005, 0.011]], 0.002, { sides: 3 }), cat));

  // The bookseller, on a folding chair at the end of the row.
  const sx = 0.096;
  for (const z of [-0.011, 0.011]) {
    for (const lean of [-0.55, 0.55]) g.add(box(0.002, 0.03, 0.002, F.iron, sx, 0.013, z, { r: [0, 0, lean], noCast: true }));
  }
  g.add(box(0.024, 0.002, 0.024, F.red, sx, 0.026, 0));
  g.add(box(0.002, 0.022, 0.024, F.red, sx + 0.017, 0.042, 0, { r: [0, 0, -0.2] }));
  g.add(...folk(F.blue, 0.5, sx, 0.027, 0, { head: SKIN[1], hat: F.dark }));
  g.add(box(0.002, 0.016, 0.022, F.cream, sx - 0.019, 0.062, 0, { r: [0, 0, -0.5], noCast: true }));
  return g;
}

/** The cast-iron post every street lamp stands on: a moulded foot, a gilt ring, a knop under the top. */
function lampPost(top) {
  return [
    P(turned([[0.02, 0], [0.02, 0.007], [0.013, 0.012], [0.0105, 0.03], [0.0135, 0.034], [0.0075, 0.042], [0.0052, 0.062], [0.0042, mm(top - 0.008)], [0.0068, mm(top - 0.004)], [0.0042, top], [0, top]], 6), F.iron),
    cyl(0.0085, 0.0085, 0.004, 6, F.yellow, 0, 0.047, 0, FLAT),
  ];
}

/** A four-sided lantern, wider at the top, under a little roof; its foot at x, y and `k` times life size. */
function lanternParts(x, y, k = 1) {
  const v = (n) => mm(n * k);
  return [
    box(v(0.011), v(0.005), v(0.011), F.iron, x, y + v(0.0025), 0, FLAT),
    P(frustum(v(0.015), v(0.015), v(0.027), v(0.027), v(0.03)), lamp(), x, y + v(0.005), 0, FLAT),
    box(v(0.031), v(0.003), v(0.031), F.iron, x, y + v(0.0365), 0, FLAT),
    P(G.cone(v(0.021), v(0.014), 4), F.iron, x, y + v(0.045), 0, { r: [0, Math.PI / 4, 0], noCast: true }),
    box(v(0.005), v(0.007), v(0.005), F.iron, x, y + v(0.0545), 0, FLAT),
  ];
}

/**
 * A street lamp, and `kind` says which: 0 a lantern on its post with the lamplighter's ladder
 * bar, 1 a boulevard lamp with a lantern hung from each of two swan-neck arms, 2 a tall
 * candelabra of three globes, 3 a lantern with a basket of flowers hung either side.
 */
export function streetLamp({ kind = 0 } = {}) {
  const g = group();
  const k = ((Math.round(kind) % 4) + 4) % 4;
  if (k === 0 || k === 3) {
    g.add(...lampPost(0.16), ...lanternParts(0, 0.16));
  }
  if (k === 0) {
    g.add(box(0.046, 0.003, 0.003, F.iron, 0, 0.142, 0, FLAT));
    for (const s of [-1, 1]) {
      g.add(box(0.005, 0.005, 0.005, F.iron, s * 0.024, 0.142, 0, FLAT));
      g.add(P(G.tor(0.006, 0.0014, 3, 8), F.iron, s * 0.01, 0.1345, 0, FLAT));
    }
  } else if (k === 1) {
    g.add(...lampPost(0.17));
    g.add(P(G.cone(0.007, 0.03, 6), F.iron, 0, 0.185, 0, FLAT));
    g.add(box(0.006, 0.006, 0.006, F.yellow, 0, 0.202, 0, FLAT));
    for (const s of [-1, 1]) {
      g.add(P(bar([[0, 0.16, 0], [s * 0.012, 0.186, 0], [s * 0.026, 0.196, 0], [s * 0.037, 0.188, 0]], 0.0022, { sides: 4 }), F.iron));
      g.add(P(G.tor(0.0065, 0.0016, 3, 8), F.iron, s * 0.011, 0.167, 0, FLAT));
      g.add(...lanternParts(s * 0.037, 0.1474, 0.7));
    }
  } else if (k === 2) {
    g.add(...lampPost(0.19));
    const globe = (x, y, r) => {
      g.add(cyl(mm(r * 0.5), mm(r * 0.28), 0.006, 6, F.iron, x, y + 0.003, 0, FLAT));
      g.add(ball(r, lamp(), x, mm(y + 0.005 + r), 0, FLAT));
      g.add(P(G.cone(mm(r * 0.4), 0.008, 5), F.iron, x, mm(y + 0.007 + r * 2), 0, FLAT));
    };
    globe(0, 0.19, 0.016);
    for (const s of [-1, 1]) {
      g.add(P(bar([[0, 0.166, 0], [s * 0.018, 0.158, 0], [s * 0.036, 0.166, 0], [s * 0.036, 0.178, 0]], 0.0022, { sides: 4 }), F.iron));
      g.add(P(G.tor(0.006, 0.0014, 3, 8), F.iron, s * 0.013, 0.17, 0, FLAT));
      globe(s * 0.036, 0.178, 0.014);
    }
  } else if (k === 3) {
    g.add(box(0.07, 0.003, 0.003, F.iron, 0, 0.128, 0, FLAT));
    const blooms = [F.red, F.pink, F.yellow];
    for (const s of [-1, 1]) {
      const x = s * 0.034;
      g.add(P(G.tor(0.006, 0.0014, 3, 8), F.iron, s * 0.011, 0.1355, 0, FLAT));
      g.add(box(0.0012, 0.016, 0.0012, F.iron, x, 0.1185, 0, FLAT));
      g.add(cyl(0.012, 0.006, 0.009, 6, F.woodDark, x, 0.106, 0));
      g.add(P(G.sph(1, 6, 4), F.leaf, x, 0.1125, 0, { s: [0.0135, 0.007, 0.0135] }));
      g.add(box(0.006, 0.006, 0.006, blooms[s > 0 ? 0 : 1], x - 0.006, 0.119, 0.004, FLAT));
      g.add(box(0.006, 0.006, 0.006, blooms[s > 0 ? 1 : 2], x + 0.005, 0.12, -0.003, FLAT));
      g.add(box(0.005, 0.005, 0.005, blooms[s > 0 ? 2 : 0], x + 0.002, 0.117, 0.009, FLAT));
      g.add(box(0.004, 0.013, 0.004, F.leafDark, x + s * 0.011, 0.104, 0.002, FLAT));
    }
  }
  return g;
}

// ---------------------------------------------------------------- the fountains

const poolWater = () => mat('#63c2e6', { emissive: '#63c2e6', emissiveIntensity: 0.3 });
const jetWater = () => mat('#ffffff', { transparent: true, opacity: 0.85 });
const fallWater = () => mat('#ffffff', { transparent: true, opacity: 0.6, depthWrite: false });

/** A toy sailing boat afloat at the origin, bows to +x. */
function boatParts() {
  return [
    P(profiled([[-0.011, 0.005], [0.013, 0.005], [0.007, -0.001], [-0.009, -0.001]], 0.009, 0.002), F.red),
    box(0.0012, 0.024, 0.0012, F.white, 0.001, 0.017, 0, FLAT),
    P(G.cone(0.009, 0.02, 3), F.white, -0.0035, 0.018, 0, { s: [1, 1, 0.12], noCast: true }),
  ];
}

/**
 * A fountain in a round basin, and `kind` says which: 0 a bowl on a baluster, water spilling
 * from its lip, pigeons on the rim and a toy boat going round; 1 two bowls one over the other;
 * 2 a bronze figure holding up a shell, a ring of small jets round her; 3 a wall with a niche
 * and a lion's mask that spouts into the basin. The basin, the water level and the leap of the
 * jet when the face is finished are the same for all of them.
 */
export function fountain({ kind = 0 } = {}) {
  const g = group();
  const k = ((Math.round(kind) % 4) + 4) % 4;
  const fall = (x, y0, y1, z, turn, w = 0.012) => g.add(box(w, mm(y1 - y0), 0.003, fallWater(), x, (y0 + y1) / 2, z, { r: [0, turn, 0], noCast: true }));

  // The basin: a moulded kerb, the water in it.
  g.add(P(turned([[0.16, 0], [0.16, 0.01], [0.15, 0.016], [0.15, 0.034], [0.157, 0.04], [0.157, 0.046], [0.138, 0.046], [0.134, 0.03]], 12), F.stone));
  g.add(P(G.cyl(0.136, 0.136, 0.01, 12), poolWater(), 0, 0.035, 0, FLAT));

  let top = 0.086; // where the jet springs from
  let jx = 0;
  let jz = 0;
  let ring = null;

  if (k === 0) {
    g.add(P(turned([[0.03, 0.03], [0.03, 0.044], [0.02, 0.05], [0.013, 0.06], [0.018, 0.07], [0.012, 0.076], [0.04, 0.08], [0.058, 0.087], [0.06, 0.091], [0.054, 0.091], [0.05, 0.084], [0, 0.084]], 8), F.stone));
    g.add(P(G.cyl(0.051, 0.051, 0.003, 8), poolWater(), 0, 0.0845, 0, FLAT));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + TAU / 16;
      fall(Math.sin(a) * 0.057, 0.04, 0.09, Math.cos(a) * 0.057, a);
    }
    g.add(...placed(pigeonParts(), 0.105, 0.046, 0.102, { ry: -2.3 }));
    g.add(...placed(pigeonParts('#b9a79a', '#8f7b6e'), -0.142, 0.046, 0.04, { ry: 1.2 }));
  } else if (k === 1) {
    top = 0.134;
    g.add(P(turned([[0.034, 0.03], [0.034, 0.044], [0.018, 0.052], [0.014, 0.066], [0.03, 0.072], [0.08, 0.08], [0.086, 0.086], [0.086, 0.091], [0.079, 0.091], [0.072, 0.084], [0.016, 0.084], [0.012, 0.102], [0.018, 0.118], [0.04, 0.126], [0.046, 0.132], [0.046, 0.137], [0.04, 0.137], [0.036, 0.13], [0, 0.13]], 8), F.stone));
    g.add(P(G.cyl(0.076, 0.076, 0.003, 8), poolWater(), 0, 0.0865, 0, FLAT));
    g.add(P(G.cyl(0.038, 0.038, 0.003, 8), poolWater(), 0, 0.1325, 0, FLAT));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + TAU / 16;
      fall(Math.sin(a) * 0.081, 0.04, 0.09, Math.cos(a) * 0.081, a);
      fall(Math.sin(a + TAU / 8) * 0.044, 0.088, 0.136, Math.cos(a + TAU / 8) * 0.044, a + TAU / 8, 0.009);
    }
    g.add(...placed(pigeonParts(), -0.06, 0.091, 0.056, { ry: -0.8 }));
  } else if (k === 2) {
    top = 0.203;
    g.add(P(turned([[0.042, 0.03], [0.042, 0.05], [0.03, 0.056], [0.03, 0.09], [0.036, 0.096], [0, 0.096]], 6), F.stone));
    g.add(P(turned([[0.024, 0], [0.019, 0.03], [0.012, 0.05], [0.014, 0.062], [0.008, 0.07], [0, 0.07]], 6), F.bronze, 0, 0.096, 0));
    g.add(ball(0.011, F.bronze, 0, 0.175, 0));
    for (const s of [-1, 1]) g.add(box(0.005, 0.04, 0.005, F.bronze, s * 0.0125, 0.178, 0, { r: [0, 0, s * 0.22] }));
    g.add(cyl(0.021, 0.008, 0.008, 6, F.yellow, 0, 0.199, 0));
    ring = live(fuse('fine|fountain|ring', () => {
      const parts = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU;
        parts.push(P(G.cone(0.007, 0.07, 4), jetWater(), Math.sin(a) * 0.092, 0.035, Math.cos(a) * 0.092, { r: [-0.3 * Math.cos(a), 0, 0.3 * Math.sin(a)], noCast: true }));
      }
      return parts;
    }));
    ring.position.y = 0.04;
    g.add(ring);
  } else {
    top = 0.046;
    jz = 0.035;
    g.add(box(0.26, 0.062, 0.046, F.stoneShade, 0, 0.031, -0.122));
    g.add(P(pierced(0.24, 0.17, 0.04, [[0, 0.028, 0.084, 0.078, 1]]), F.stone, 0, 0.062, -0.142));
    g.add(box(0.1, 0.13, 0.004, F.stoneDark, 0, 0.15, -0.138, FLAT));
    for (const s of [-1, 1]) g.add(box(0.022, 0.17, 0.006, F.stoneShade, s * 0.104, 0.147, -0.1, FLAT));
    g.add(box(0.262, 0.008, 0.05, F.stoneShade, 0, 0.236, -0.122));
    g.add(P(frustum(0.262, 0.05, 0.002, 0.05, 0.036), F.stone, 0, 0.24, -0.122));
    g.add(ball(0.011, F.stoneShade, 0, 0.283, -0.122));
    // the lion's mask in the niche, and what it spouts
    g.add(P(G.sph(1, 6, 4), F.bronzeDark, 0, 0.152, -0.128, { s: [0.027, 0.027, 0.012] }));
    g.add(ball(0.015, F.yellow, 0, 0.15, -0.118));
    for (const s of [-1, 1]) g.add(box(0.008, 0.008, 0.006, F.yellow, s * 0.014, 0.168, -0.122, FLAT));
    g.add(box(0.008, 0.005, 0.006, F.dark, 0, 0.143, -0.105, FLAT));
    g.add(box(0.009, 0.112, 0.004, fallWater(), 0, 0.0915, -0.078, { r: [-0.5, 0, 0], noCast: true }));
    g.add(cyl(0.008, 0.012, 0.014, 6, F.bronze, 0, 0.039, jz));
    g.add(...placed(pigeonParts(), 0.09, 0.251, -0.112, { ry: 0.5 }));
  }

  // The jet, and the water falling back from the top of a high one.
  const high = mm((0.07 * (0.41 - top)) / 0.324);
  const wide = Math.max(0.75, high / 0.07);
  const jet = live(P(G.cone(0.016, high, 6), jetWater(), jx, top + high / 2, jz, FLAT));
  const crown = live(P(G.dome(0.07, 10, 3), fallWater(), jx, top + high, jz, FLAT));
  crown.receiveShadow = false;
  crown.visible = false;
  g.add(jet, crown);

  // And on the plain one a toy boat sails round the bowl.
  let boat = null;
  if (k === 0) {
    boat = live(fuse('fine|fountain|boat', boatParts));
    boat.rotation.order = 'YXZ';
    g.add(boat);
  }

  g.userData.tick = (env, ph) => {
    // A finished face sets it playing: high for the first seconds, and again every so often.
    const since = sinceOf(env);
    const glad = since < 0 ? 0 : Math.max(1 - smooth((since - 4) / 2), hump(since % 8, 0, 2.6));
    const s = 1 + Math.sin(env.t * 5 + ph) * 0.18 + glad * (3 + Math.sin(env.t * 9 + ph) * 0.5);
    jet.scale.set(1 + glad * 1.2, s, 1 + glad * 1.2);
    jet.position.y = top + (high / 2) * s;
    crown.visible = glad > 0.08;
    if (crown.visible) {
      const spread = glad * wide * (1 + Math.sin(env.t * 11 + ph) * 0.12);
      crown.position.y = top + high * s - 0.05 * wide * glad;
      crown.scale.set(spread, glad * 0.7 * wide, spread);
    }
    if (ring) ring.scale.y = 1 + Math.sin(env.t * 6 + ph) * 0.12 + glad * 1.1;
    if (boat) {
      const a = env.t * 0.22 + ph;
      boat.position.set(Math.sin(a) * 0.098, 0.04 + Math.sin(env.t * 2.3 + ph) * 0.0008, Math.cos(a) * 0.098);
      boat.rotation.y = a;
      boat.rotation.z = Math.sin(env.t * 1.7 + ph) * 0.09;
    }
  };
  g.userData.tick(STILL, 0);
  return g;
}
