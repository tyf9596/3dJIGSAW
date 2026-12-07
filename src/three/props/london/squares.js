// London: what stands on the four squares between the levels (kinds prefixed sq). See docs/london.md.
//
// Piccadilly Circus, Vauxhall Cross, Elephant & Castle and the Square Mile. A square is never a
// jigsaw and no tick ever runs on it: everything here is posed as it is built and stays so.
import * as THREE from 'three';
import { G, P, group, geo, glow, frustum, archWall, pierced, openings, turned, bar, cornice, dentils, railing, ridgeRoof, column } from '../../kit.js';
import { personParts, SKIN } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(mm(w), mm(h), mm(d)), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(mm(rt), mm(rb), mm(h), seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(mm(r), w, h), c, x, y, z, o);
const cone = (r, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cone(mm(r), mm(h), seg), c, x, y, z, o);
/** Whatever is given, turned about the prop's axis: for things set out round a centre. */
const spoke = (a, ...kids) => {
  const g = group(0, 0, 0, ...kids);
  g.rotation.y = a;
  return g;
};
const put = (o, x = 0, y = 0, z = 0, ry = 0, s = 1) => {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  o.scale.setScalar(s);
  return o;
};

const K = {
  stone: '#f6ecd6', stoneShade: '#e4d5b6', stoneDark: '#c9b792', rag: '#dccfb2',
  brick: '#c9654a', brickDark: '#a54d3a', stock: '#d9b27a', stockDark: '#b98a5e',
  slate: '#66728f', slateDark: '#4c5672', copper: '#6fbf9f', copperDark: '#4f9a84', bronze: '#35705f',
  red: '#e23b2e', redDark: '#a82a2a', iron: '#3d3846', night: '#2c2a3a', cream: '#fff6e4', white: '#fffaf0',
  glass: '#8fd8ea', glassDeep: '#55b4d6', glassDark: '#2f6f9a', window: '#3d5b8a',
  lawn: '#63c96a', leaf: '#3fb85a', leafDark: '#2a9450', gold: '#ffcb47', steel: '#dfe6ee', steelDark: '#9aa7bd',
  wood: '#c9925e', woodDark: '#96603a', blue: '#3a6fd4', navy: '#27376b', yellow: '#ffcb47', pink: '#ff8fb0', teal: '#2fb8a8',
  orange: '#ff9a3c', violet: '#9b7be0', water: '#8fdcf7', hay: '#f0cf6a', concrete: '#ead9bd', pigeon: '#8d93a8', pigeonDark: '#5f6a8a',
};
const gold = () => glow(K.gold, '#ffab00', 0.45);
const lit = (c = '#ffe08a', e = '#ffb347', k = 0.7) => glow(c, e, k);
const screen = (c) => glow(c, c, 0.55);

// ---------------------------------------------------------------- shapes of our own

function solid(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * One level of a tower: `n` points round a rounded outline hw x hd (p 2 an oval, higher squarer)
 * at height y, counter-clockwise from above; `tx`, `tz` tilt it, `twist` turns it.
 */
function ring(y, hw, hd, { p = 2, n = 16, ox = 0, oz = 0, tx = 0, tz = 0, twist = 0 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = twist + (i / n) * TAU;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const x = hw * Math.sign(s) * Math.abs(s) ** (2 / p);
    const z = hd * Math.sign(c) * Math.abs(c) ** (2 / p);
    out.push([ox + x, y + tx * x + tz * z, oz + z]);
  }
  return out;
}

/** The skin through a stack of rings; `pick(i, j)` keeps only some of its facets (for a second colour). */
function skin(key, rings, pick = null, caps = true) {
  return geo(`sqSkin|${key}`, () => {
    const out = [];
    const tri = (a, b, c) => out.push(...a, ...b, ...c);
    const n = rings[0].length;
    for (let j = 0; j < rings.length - 1; j++) {
      for (let i = 0; i < n; i++) {
        if (pick && !pick(i, j)) continue;
        const a = rings[j][i];
        const b = rings[j][(i + 1) % n];
        const c = rings[j + 1][(i + 1) % n];
        const d = rings[j + 1][i];
        tri(a, b, c);
        tri(a, c, d);
      }
    }
    if (caps) {
      for (const [ringAt, up] of [[rings[0], false], [rings[rings.length - 1], true]]) {
        const mid = [0, 0, 0];
        for (const q of ringAt) for (let k = 0; k < 3; k++) mid[k] += q[k] / n;
        for (let i = 0; i < n; i++) {
          if (up) tri(mid, ringAt[i], ringAt[(i + 1) % n]);
          else tri(mid, ringAt[(i + 1) % n], ringAt[i]);
        }
      }
    }
    return solid(out);
  });
}

/** A thin square bar from a to b ([x, y, z] each). */
function strut(a, b, t, color) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const m = P(G.box(t, mm(d.length()), t), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, FLAT);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** A striped awning sloping down toward +z, with its valance. */
function awning(w, d, n, a, b, { x = 0, y = 0, z = 0, tilt = 0.28, valance = 0.014 } = {}) {
  const parts = [];
  const strip = mm(w / n);
  for (let i = 0; i < n; i++) parts.push(box(strip, 0.006, d, i % 2 ? b : a, x + (i - (n - 1) / 2) * strip, y, z, { r: [tilt, 0, 0] }));
  if (valance) {
    const fy = y - (Math.sin(tilt) * d) / 2 - valance / 2 + 0.002;
    const fz = z + (Math.cos(tilt) * d) / 2 - 0.002;
    for (let i = 0; i < n; i++) parts.push(box(strip, valance, 0.004, i % 2 ? a : b, x + (i - (n - 1) / 2) * strip, fy, fz, FLAT));
  }
  return parts;
}

// ---------------------------------------------------------------- figures

/** A peg person at x, z, facing `turn` (0 is +z), leaning forward by `lean`; `extra` is what they carry. */
function peg(body, x, z, { y = 0, head = SKIN[0], hat = null, s = 1, turn = 0, lean = 0, roll = 0, extra = [] } = {}) {
  const g = group(x, y, z, ...personParts(body, { head, hat }), ...extra);
  g.rotation.order = 'YXZ';
  g.rotation.set(lean, turn, roll);
  g.scale.setScalar(s);
  return g;
}

/** A peg person sitting on a seat at height y, facing `turn`; the shins hang `drop` down. */
function sit(body, x, y, z, { head = SKIN[0], hat = null, legs = body, turn = 0, drop = 0.03, s = 1, extra = [] } = {}) {
  const g = group(x, y, z,
    P(G.cyl(0.019, 0.026, 0.05, 6), body, 0, 0.025, 0), P(G.sph(0.03, 7, 5), head, 0, 0.075, 0),
    box(0.04, 0.02, 0.04, legs, 0, 0.0105, 0.03), ...extra);
  if (drop > 0.008) g.add(box(0.036, drop, 0.014, legs, 0, -drop / 2 + 0.001, 0.043));
  if (hat) g.add(P(G.cyl(0.033, 0.033, 0.013, 7), hat, 0, 0.105, 0, FLAT));
  g.rotation.y = turn;
  g.scale.setScalar(s);
  return g;
}

// What a peg person carries, in their own coordinates (front toward +z).
const cup = (side = 1) => [cyl(0.007, 0.0055, 0.016, 6, K.white, side * 0.027, 0.078, 0.018, FLAT), cyl(0.0075, 0.0075, 0.003, 6, K.woodDark, side * 0.027, 0.0875, 0.018, FLAT)];
const brolly = (c, { side = 1, tip = K.iron, out = false } = {}) => [
  cyl(0.002, 0.002, 0.13, 4, tip, side * 0.03, 0.135, 0.004, FLAT),
  out
    ? cone(0.06, 0.04, 8, c, side * 0.03, 0.222, 0.004, { r: [Math.PI, 0, 0] })
    : cone(0.078, 0.03, 8, c, side * 0.012, 0.204, 0.004),
];
const caseOf = (c = K.woodDark, side = -1) => [box(0.009, 0.03, 0.042, c, side * 0.034, 0.03, 0), box(0.004, 0.012, 0.014, c, side * 0.034, 0.05, 0, FLAT)];
const bowler = (c = K.night) => [cyl(0.037, 0.037, 0.004, 8, c, 0, 0.15, 0, FLAT), P(G.sph(0.027, 7, 4), c, 0, 0.155, 0, { s: [1, 0.85, 1], noCast: true })];
const topHat = (c = K.night, band = K.red) => [cyl(0.036, 0.036, 0.004, 8, c, 0, 0.15, 0, FLAT), cyl(0.024, 0.022, 0.034, 8, c, 0, 0.169, 0), cyl(0.0235, 0.0235, 0.007, 8, band, 0, 0.156, 0, FLAT)];

/** A pigeon at x, z with its head toward `a`: standing, pecking or on the wing. */
function pigeon(x, z, a = 0, { y = 0, peck = false, fly = false, body = K.pigeon, head = K.pigeonDark, k = 1 } = {}) {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const at = (f) => [x + s * f * k, z + c * f * k];
  const [hx, hz] = at(peck ? 0.024 : 0.014);
  const [tx, tz] = at(-0.024);
  const [bx, bz] = at(peck ? 0.036 : 0.027);
  const parts = [
    P(G.sph(1, 6, 4), body, x, y + 0.02 * k, z, { s: [0.016 * k, 0.015 * k, 0.025 * k], r: [peck ? 0.5 : -0.25, a, 0] }),
    ball(0.0105 * k, head, hx, y + (peck ? 0.016 : 0.04) * k, hz),
    box(0.012 * k, 0.005 * k, 0.02 * k, head, tx, y + (peck ? 0.03 : 0.018) * k, tz, { r: [peck ? 0.5 : -0.3, a, 0], noCast: true }),
    box(0.004 * k, 0.004 * k, 0.008 * k, K.orange, bx, y + (peck ? 0.009 : 0.038) * k, bz, { r: [peck ? 0.9 : 0, a, 0], noCast: true }),
  ];
  if (fly) {
    for (const side of [-1, 1]) {
      const w = P(G.box(mm(0.04 * k), mm(0.004 * k), mm(0.022 * k)), '#b9bfd2', 0, 0, 0, FLAT);
      const wing = group(x + c * side * 0.018 * k, y + 0.036 * k, z - s * side * 0.018 * k, w);
      wing.rotation.order = 'YXZ';
      wing.rotation.set(0, a, side * 0.85);
      parts.push(wing);
    }
  }
  return parts;
}

/** A park bench along X, its back to -z. */
function bench(x, z, turn = 0, c = K.woodDark) {
  const g = group(x, 0, z, box(0.13, 0.007, 0.036, c, 0, 0.04, 0), box(0.13, 0.03, 0.006, c, 0, 0.066, -0.018, { r: [-0.15, 0, 0] }));
  for (const sx of [-1, 1]) g.add(box(0.008, 0.04, 0.034, K.iron, sx * 0.055, 0.02, 0), box(0.006, 0.05, 0.006, K.iron, sx * 0.055, 0.058, -0.018, FLAT));
  g.rotation.y = turn;
  return g;
}

/** A small tree: a trunk and a crown of a few lumps. */
function treeLet(x, z, h = 0.16, c = K.leaf, c2 = K.leafDark, trunk = K.woodDark) {
  return [
    cyl(0.007, 0.011, h * 0.6, 5, trunk, x, h * 0.3, z),
    P(G.ico(mm(h * 0.3), 1), c, x, h * 0.72, z),
    P(G.ico(mm(h * 0.2), 0), c2, x + h * 0.16, h * 0.58, z + h * 0.08),
    P(G.ico(mm(h * 0.17), 0), c, x - h * 0.15, h * 0.62, z - h * 0.06),
  ];
}

/** A round limb from a to b ([x, y, z?] each), `r` thick at a and `rt` at b. */
function rod(a, b, r, c, seg = 5, rt = r * 0.8) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0));
  const m = P(G.cyl(mm(rt), mm(r), mm(d.length()), seg), c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ((a[2] || 0) + (b[2] || 0)) / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

// ---------------------------------------------------------------- Piccadilly Circus

/** The winged archer, about 0.17 tall, aiming toward +x: on one foot, the other leg flung back, the bow drawn. */
function archer() {
  const S = '#eef2f8';
  const SD = '#c9d2e0';
  const f = group();
  const hip = [0.012, 0.06];
  const sh = [0.04, 0.105];
  const draw = [0.04, 0.111];
  f.add(
    rod([0, 0], hip, 0.007, S),
    box(0.02, 0.005, 0.009, SD, 0.005, 0.0025, 0),
    rod(hip, sh, 0.0125, S, 6, 0.015),
    box(0.03, 0.012, 0.03, SD, 0.02, 0.07, 0, { r: [0, 0, -0.5] }),
    ball(0.0135, S, 0.05, 0.124, 0, null, 7, 5),
    ball(0.008, SD, 0.044, 0.133, 0, FLAT),
    rod(hip, [-0.036, 0.074], 0.0068, S),
    rod([-0.036, 0.074], [-0.062, 0.098], 0.005, S),
    rod(sh, [0.088, 0.109], 0.0048, S),
    rod(sh, [0.02, 0.116], 0.0048, S),
    rod([0.02, 0.116], draw, 0.004, S),
    P(G.tor(0.04, 0.003, 4, 8, 1.9), gold(), 0.05, 0.109, 0, { r: [0, 0, -0.95] }),
    strut([0.0733, 0.1415, 0], [...draw, 0], 0.0016, K.white),
    strut([0.0733, 0.0765, 0], [...draw, 0], 0.0016, K.white),
    strut([...draw, 0], [0.108, 0.109, 0], 0.0024, gold()),
    cone(0.005, 0.014, 4, gold(), 0.113, 0.109, 0, { r: [0, 0, -RIGHT] }),
  );
  for (const sz of [-1, 1]) f.add(cone(0.021, 0.08, 4, S, 0.004, 0.137, sz * 0.015, { r: [sz * 0.38, 0, 0.6], s: [1, 1, 0.3] }));
  return f;
}

/**
 * The Shaftesbury fountain: eight-sided steps, a bronze fountain of two basins gone green, and
 * on top of it the winged archer on one foot. People sit on the steps; a pigeon has the top basin.
 */
export function sqEros() {
  const g = group();
  const add = (...m) => g.add(...m);
  const E = Math.PI / 8;
  [[0.29, K.stoneDark], [0.25, K.stoneShade], [0.21, K.stone]].forEach(([r, c], i) => add(cyl(r, r + 0.006, 0.016, 8, c, 0, 0.008 + i * 0.016, 0, { r: [0, E, 0] })));
  const Y0 = 0.048;
  add(P(turned([[0, 0], [0.13, 0], [0.135, 0.018], [0.1, 0.03], [0.07, 0.05], [0.066, 0.085], [0.15, 0.118], [0.157, 0.134], [0.149, 0.137], [0.14, 0.127], [0.07, 0.127],
    [0.05, 0.172], [0.046, 0.198], [0.098, 0.22], [0.104, 0.232], [0.098, 0.235], [0.09, 0.226], [0.05, 0.226], [0.03, 0.272], [0.037, 0.29], [0.022, 0.304], [0, 0.31]], 8), K.copperDark, 0, Y0, 0, { r: [0, E, 0] }));
  add(cyl(0.143, 0.143, 0.004, 8, K.water, 0, Y0 + 0.131, 0, { r: [0, E, 0], noCast: true }), cyl(0.093, 0.093, 0.004, 8, K.water, 0, Y0 + 0.23, 0, { r: [0, E, 0], noCast: true }));
  for (let i = 0; i < 8; i++) {
    const a = i * (TAU / 8);
    const s = Math.sin(a);
    const c = Math.cos(a);
    // A fish's head at every corner of the stem, and under every other one a jet into the lower basin.
    add(ball(0.014, K.bronze, s * 0.07, Y0 + 0.07, c * 0.07, { s: [1, 1.3, 1] }));
    add(box(0.012, 0.03, 0.012, K.bronze, s * 0.118, Y0 + 0.02, c * 0.118, { r: [0, a, 0] }));
    if (i % 2) add(P(bar([[s * 0.1, Y0 + 0.228, c * 0.1], [s * 0.118, Y0 + 0.2, c * 0.118], [s * 0.126, Y0 + 0.135, c * 0.126]].map((q) => q.map(mm)), 0.004, { sides: 3, seg: 5 }), '#dff4ff', 0, 0, 0, FLAT));
  }
  add(put(archer(), -0.012, Y0 + 0.308, 0, 0, 1.45));
  add(...pigeon(-0.07, 0.07, 2.2, { y: Y0 + 0.234 }));

  // On the steps: a couple, a tourist with a camera, somebody with a sandwich, somebody asleep on a rucksack.
  const seat = (a, t, body, o) => add(sit(body, Math.sin(a) * 0.214 + Math.cos(a) * t, 0.032, Math.cos(a) * 0.214 - Math.sin(a) * t, { turn: a, drop: 0.016, ...o }));
  seat(0, -0.03, K.red, { head: SKIN[1], legs: K.navy });
  seat(0, 0.022, '#7a5cc9', { head: SKIN[0], hat: K.yellow, legs: '#f0e6d2' });
  seat(TAU / 8, 0, K.teal, { head: SKIN[2], legs: K.night, extra: [box(0.022, 0.014, 0.012, K.night, 0, 0.074, 0.03), cyl(0.006, 0.006, 0.008, 6, K.glass, 0, 0.074, 0.039, { r: [RIGHT, 0, 0], noCast: true })] });
  seat(-TAU / 8, 0.01, K.yellow, { head: SKIN[0], legs: K.blue, extra: [box(0.02, 0.008, 0.012, '#f1d9a0', 0.008, 0.06, 0.03, FLAT)] });
  seat(TAU * 0.375, 0, K.blue, { head: SKIN[1], hat: K.red, legs: K.woodDark });
  seat(-TAU / 4, -0.01, '#f08a3c', { head: SKIN[2], legs: K.navy, extra: [box(0.03, 0.036, 0.022, '#2fb85a', 0.04, 0.02, -0.004)] });
  seat(TAU / 2, 0.02, K.pink, { head: SKIN[0], legs: K.white });
  add(...pigeon(0.21, 0.18, 0.8, { y: 0.016, peck: true }), ...pigeon(-0.23, 0.13, -1.9, { y: 0.016 }));
  return g;
}

/**
 * The corner of the Circus: a stone building bent round a quarter circle and hung with giant
 * screens of plain colour. Its square corner is the prop's origin; the curve faces +x and +z.
 */
export function sqScreens() {
  const g = group();
  const add = (...m) => g.add(...m);
  const R = 0.5;
  const pie = (r, h, c, y, a0 = 0, a1 = RIGHT, seg = 12, rt = r) => {
    const m = P(G.cyl(mm(rt), mm(r), mm(h), seg, mm(a1 - a0)), c, 0, y + h / 2, 0);
    m.rotation.y = a0;
    return m;
  };
  const TOP = 0.66;
  add(pie(R + 0.012, 0.012, K.stoneDark, 0));
  add(pie(R - 0.014, 0.1, '#2b3350', 0.012));
  // The shops: piers, and every window between them lit a colour of its own.
  const SHOP = ['#ffe08a', '#ffd0e0', '#c8f0ff', '#ffe08a', '#d8ffd0', '#ffe8b0', '#ffd0e0', '#c8f0ff'];
  for (let k = 0; k <= 8; k++) {
    const a = 0.03 + (k / 8) * (RIGHT - 0.06);
    add(spoke(a, box(0.024, 0.1, 0.024, K.stone, 0, 0.062, R - 0.01), box(0.03, 0.012, 0.03, K.stoneShade, 0, 0.018, R - 0.01)));
    if (k < 8) {
      const b = a + (RIGHT - 0.06) / 8;
      add(pie(R - 0.01, 0.066, lit(SHOP[k], SHOP[k], 0.35), 0.026, a + 0.035, b - 0.035, 2));
      add(pie(R + 0.022, 0.006, [K.red, K.teal, K.navy, K.red, '#2f8f66', K.navy, K.red, K.teal][k], 0.096, a + 0.03, b - 0.03, 2, R - 0.004));
    }
  }
  add(pie(R + 0.006, 0.022, K.stoneShade, 0.112), pie(R - 0.004, TOP - 0.134, K.stone, 0.134));
  add(box(0.008, TOP + 0.11, R, K.stoneShade, 0.004, (TOP + 0.11) / 2, R / 2), box(R, TOP + 0.11, 0.008, K.stoneShade, R / 2, (TOP + 0.11) / 2, 0.004));
  // The two plain sides toward the streets behind: rows of sash windows, a string course, a
  // service door, a drainpipe, and one window where somebody has left a box of geraniums.
  for (const side of [0, 1]) {
    const at = (u, y, o, m) => {
      if (side) {
        m.position.set(-o, y, u);
        m.rotation.y = RIGHT;
      } else m.position.set(u, y, -o);
      return m;
    };
    for (let row = 0; row < 5; row++) {
      const y = 0.165 + row * 0.097;
      for (let col = 0; col < 5; col++) {
        const u = 0.07 + col * 0.085;
        add(at(u, y + 0.027, 0.0005, box(0.028, row === 4 ? 0.04 : 0.054, 0.004, K.window, 0, 0, 0, FLAT)));
        add(at(u, y - 0.003, 0.003, box(0.036, 0.006, 0.008, K.stone, 0, 0, 0, FLAT)));
        if (row === 2 && col === (side ? 1 : 3)) add(at(u, y + 0.006, 0.009, box(0.034, 0.012, 0.012, '#e23b2e', 0, 0, 0, FLAT)));
      }
    }
    add(at(R / 2, 0.128, 0.002, box(R - 0.01, 0.012, 0.006, K.stone, 0, 0, 0, FLAT)));
    add(at(0.12 + side * 0.18, 0.04, 0.0005, box(0.04, 0.068, 0.004, K.night, 0, 0, 0, FLAT)), at(0.12 + side * 0.18, 0.078, 0.004, box(0.05, 0.008, 0.01, K.stoneShade, 0, 0, 0, FLAT)));
    add(at(0.03 + side * 0.4, 0.06, 0.004, box(0.026, 0.05, 0.003, '#ffe08a', 0, 0, 0, FLAT)));
    add(at(0.465, (TOP + 0.02) / 2, 0.006, cyl(0.005, 0.005, TOP + 0.02, 5, K.iron)));
  }
  // The stone bay left at either end of the curve, with its windows.
  for (const a of [0.055, 0.14, RIGHT - 0.14, RIGHT - 0.055]) {
    for (let row = 0; row < 5; row++) {
      const y = 0.165 + row * 0.097;
      add(spoke(a, box(0.028, row === 4 ? 0.04 : 0.058, 0.008, K.window, 0, y + 0.029, R - 0.004, FLAT), box(0.036, 0.006, 0.014, K.stoneShade, 0, y - 0.004, R - 0.002, FLAT),
        ...(row === 1 ? [box(0.036, 0.004, 0.02, K.iron, 0, y + 0.012, R + 0.006, FLAT)] : [])));
    }
  }
  // The screens: a dark frame, and three pictures made of nothing but colour.
  const A0 = 0.215;
  const A1 = RIGHT - 0.215;
  add(pie(R, 0.5, K.night, 0.14, A0 - 0.015, A1 + 0.015));
  const Y0 = 0.152;
  const ROWS = 6;
  const CH = 0.476 / ROWS;
  const cell = (c, a0, a1, row, rows = 1) => add(pie(R + 0.006, CH * rows - 0.004, screen(c), Y0 + row * CH + 0.002, a0 + 0.004, a1 - 0.004, 2));
  // A sunset, bottom to top, and the sun in it.
  const SUN = ['#ff4f8b', '#ff6a6a', '#ff8a4c', '#ffab3c', '#ffcf5a', '#ffe9a0'];
  SUN.forEach((c, row) => cell(c, A0, A0 + 0.4, row));
  add(spoke(A0 + 0.2, cyl(0.058, 0.058, 0.006, 14, screen('#fff8d8'), 0, Y0 + 0.2, R + 0.007, { r: [RIGHT, 0, 0] })));
  // Bars that rise and fall, each a colour.
  const BARS = [['#3a6fd4', 4], ['#2fb8a8', 2], ['#7be0c0', 5], ['#ffcb47', 3]];
  BARS.forEach(([c, n], i) => {
    const a = A0 + 0.42 + i * 0.075;
    cell(c, a, a + 0.075, 0, n);
    cell('#1b2456', a, a + 0.075, n, ROWS - n);
  });
  // A chequer with one bright diagonal.
  const C0 = A0 + 0.74;
  const CW = (A1 - C0) / 5;
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < 5; col++) cell(col === row % 5 ? '#ffe14d' : (col + row) % 2 ? '#e0409a' : '#7a5cc9', C0 + col * CW, C0 + (col + 1) * CW, row);
  }
  // Cornice, a slate mansard with dormers, a copper cupola over the middle of the curve.
  add(pie(R + 0.012, 0.014, K.stoneShade, TOP), pie(R + 0.022, 0.01, K.stone, TOP + 0.014));
  add(pie(R - 0.002, 0.1, K.slate, TOP + 0.024, 0, RIGHT, 12, R - 0.075), pie(R - 0.075, 0.008, K.slateDark, TOP + 0.124));
  for (let k = 0; k < 7; k++) {
    if (k === 3) continue;
    const a = 0.12 + k * ((RIGHT - 0.24) / 6);
    add(spoke(a, box(0.044, 0.052, 0.05, K.stone, 0, TOP + 0.052, R - 0.036), box(0.026, 0.03, 0.006, K.window, 0, TOP + 0.05, R - 0.009, FLAT),
      P(ridgeRoof(0.054, 0.058, 0.018), K.slateDark, 0, TOP + 0.078, R - 0.036)));
  }
  add(spoke(RIGHT / 2,
    cyl(0.062, 0.068, 0.07, 10, K.stone, 0, TOP + 0.06, R - 0.09),
    ...[-1, 0, 1].map((i) => box(0.018, 0.034, 0.006, K.window, i * 0.036, TOP + 0.066, R - 0.09 + 0.064 - Math.abs(i) * 0.012, { r: [0, i * 0.55, 0], noCast: true })),
    cyl(0.07, 0.07, 0.008, 10, K.stoneShade, 0, TOP + 0.099, R - 0.09),
    P(turned([[0, 0], [0.064, 0], [0.058, 0.03], [0.04, 0.056], [0.016, 0.07], [0.012, 0.09], [0.018, 0.094], [0.006, 0.104], [0, 0.13]], 10), K.copper, 0, TOP + 0.103, R - 0.09),
    ball(0.008, gold(), 0, TOP + 0.236, R - 0.09, FLAT)));
  for (const [x, z, h] of [[0.06, 0.2, 0.07], [0.2, 0.06, 0.09], [0.07, 0.07, 0.05]]) {
    add(box(0.05, h, 0.03, K.brick, x, TOP + 0.132 + h / 2, z), box(0.056, 0.008, 0.036, K.stoneShade, x, TOP + 0.132 + h, z));
    for (const dx of [-0.014, 0.014]) add(cyl(0.006, 0.007, 0.018, 5, '#e8956a', x + dx, TOP + 0.145 + h, z, FLAT));
  }
  // Under the screens: people looking up, one of them taking the picture.
  const gazer = (a, r, body, o) => add(peg(body, Math.sin(a) * r, Math.cos(a) * r, { turn: a + Math.PI, ...o }));
  gazer(0.5, R + 0.1, K.blue, { head: SKIN[1], lean: -0.25, extra: [box(0.02, 0.014, 0.01, K.night, 0, 0.128, 0.03, FLAT)] });
  gazer(0.64, R + 0.085, K.pink, { head: SKIN[0], hat: K.white, s: 0.9 });
  gazer(0.98, R + 0.09, '#2fb85a', { head: SKIN[2], lean: -0.2 });
  gazer(1.1, R + 0.11, K.yellow, { head: SKIN[0], s: 0.66, lean: -0.3 });
  add(...pigeon(0.3, 0.3, 0.6, { y: TOP + 0.132 }), ...pigeon(0.33, 0.27, 2.2, { y: TOP + 0.132 }));
  return g;
}

/**
 * A West End theatre, its front toward +z: doors under a canopy edged with bulbs, a lit foyer
 * behind arched windows and columns, a pediment, a copper dome with a gilded figure on it, the
 * brick fly tower behind with its fire escape, and the evening's queue on the pavement.
 */
export function sqTheatre() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.52;
  const F = 0.1; // the front wall's z
  add(box(W + 0.05, 0.012, 0.27, K.stoneDark, 0, 0.006, 0.01));
  add(box(W, 0.4, 0.186, K.stone, 0, 0.212, -0.007));
  // Ground floor: three doors with the light of the foyer in them, and a picture either side.
  add(box(0.32, 0.11, 0.004, lit('#ffd98a', '#ffb347', 0.6), 0, 0.068, F - 0.013));
  add(P(pierced(W, 0.14, 0.014, [[-0.11, 0, 0.07, 0.075, 1], [0, 0, 0.07, 0.075, 1], [0.11, 0, 0.07, 0.075, 1]]), K.stone, 0, 0.012, F - 0.012));
  for (const x of [-0.11, 0, 0.11]) add(box(0.004, 0.09, 0.004, K.redDark, x, 0.058, F - 0.006, FLAT), box(0.07, 0.004, 0.004, K.redDark, x, 0.088, F - 0.006, FLAT));
  [[-0.215, ['#ff8fb0', '#3a6fd4', '#ffcb47']], [0.215, ['#2fb8a8', '#e23b2e', '#fff6e4']]].forEach(([x, c]) => {
    add(box(0.056, 0.088, 0.006, gold(), x, 0.076, F + 0.003));
    add(box(0.046, 0.04, 0.008, c[0], x, 0.094, F + 0.004, FLAT), box(0.046, 0.034, 0.008, c[1], x, 0.055, F + 0.004, FLAT), cyl(0.012, 0.012, 0.01, 8, c[2], x, 0.086, F + 0.004, { r: [RIGHT, 0, 0], noCast: true }));
  });
  // The canopy: deep red, a gilt edge, bulbs all the way round, two chains up to the wall.
  const CW = 0.4;
  const CZ = F + 0.055;
  add(box(CW, 0.016, 0.11, K.redDark, 0, 0.163, CZ), box(CW - 0.03, 0.004, 0.08, K.red, 0, 0.172, CZ - 0.006, FLAT));
  add(box(CW + 0.008, 0.022, 0.005, gold(), 0, 0.162, CZ + 0.057), ...[-1, 1].map((sx) => box(0.005, 0.022, 0.118, gold(), sx * (CW / 2 + 0.002), 0.162, CZ)));
  const bulb = lit('#fff3c4', '#ffd96a', 1);
  for (let i = 0; i < 13; i++) add(ball(0.0065, bulb, (i / 12 - 0.5) * (CW - 0.02), 0.152, CZ + 0.052, FLAT));
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) add(ball(0.0065, bulb, sx * (CW / 2 - 0.004), 0.152, CZ + 0.03 - i * 0.027, FLAT));
    add(strut([sx * 0.17, 0.172, CZ + 0.04], [sx * 0.17, 0.27, F], 0.003, K.iron));
  }
  // First floor: the foyer's three tall windows between four columns.
  add(box(W - 0.06, 0.17, 0.004, lit('#ffe6a8', '#ffb347', 0.5), 0, 0.28, F - 0.013));
  add(P(pierced(W, 0.224, 0.014, [[-0.13, 0.036, 0.07, 0.1, 1], [0, 0.036, 0.07, 0.1, 1], [0.13, 0.036, 0.07, 0.1, 1]]), K.stone, 0, 0.152, F - 0.012));
  add(box(W + 0.012, 0.01, 0.034, K.stoneShade, 0, 0.181, F + 0.006));
  for (const x of [-0.2, -0.065, 0.065, 0.2]) add(column(0.19, 0.012, K.cream, { x, y: 0.186, z: F + 0.012 }));
  for (const x of [-0.13, 0, 0.13]) add(...railing(0.07, 0.022, K.iron, { pitch: 0.012, bar: 0.003, x, y: 0.186, z: F + 0.006 }), box(0.004, 0.13, 0.004, K.stoneShade, x, 0.26, F - 0.004, FLAT));
  add(box(W + 0.02, 0.03, 0.21, K.stoneShade, 0, 0.391, -0.003), ...dentils(W, 0.412, F + 0.012, K.stone, { pitch: 0.026 }), ...cornice(W, 0.19, 0.406, K.stone, { steps: 2, out: 0.022, z: -0.005 }));
  // The pediment with its gilt roundel, a balustrade either side of it, urns on the corners.
  add(P(pierced(0.3, 0.02, 0.03, [], [[0, 0.1]]), K.stone, 0, 0.428, F - 0.03), cyl(0.022, 0.022, 0.008, 10, gold(), 0, 0.466, F + 0.001, { r: [RIGHT, 0, 0] }));
  for (const sx of [-1, 1]) {
    add(...railing(0.1, 0.03, K.stone, { pitch: 0.014, bar: 0.005, x: sx * 0.205, y: 0.428, z: F - 0.008 }));
    add(P(turned([[0, 0], [0.012, 0], [0.006, 0.008], [0.014, 0.022], [0.01, 0.034], [0, 0.042]], 6), K.stoneShade, sx * 0.25, 0.458, F - 0.008));
  }
  // The dome over the foyer and the gilded figure on top of it, one arm up.
  add(cyl(0.085, 0.09, 0.05, 12, K.stone, 0, 0.453, -0.01), cyl(0.094, 0.094, 0.008, 12, K.stoneShade, 0, 0.482, -0.01));
  add(P(turned([[0, 0], [0.086, 0], [0.08, 0.036], [0.06, 0.07], [0.03, 0.09], [0.016, 0.096], [0.016, 0.112], [0.022, 0.116], [0, 0.124]], 12), K.copper, 0, 0.486, -0.01));
  const Y = 0.61;
  add(rod([0, Y, -0.01], [0, Y + 0.04, -0.01], 0.008, gold(), 5, 0.006), ball(0.0075, gold(), 0, Y + 0.048, -0.01, FLAT), rod([0.004, Y + 0.034, -0.01], [0.02, Y + 0.064, -0.01], 0.003, gold(), 4), ball(0.005, gold(), 0.021, Y + 0.068, -0.01, FLAT));
  // The fly tower: brick, taller than all the rest, a fire escape zigzagging down its side.
  const TZ = -0.2;
  add(box(0.44, 0.56, 0.2, K.brick, 0, 0.28, TZ), box(0.46, 0.012, 0.22, K.stoneShade, 0, 0.566, TZ), box(0.446, 0.014, 0.206, K.brickDark, 0, 0.4, TZ));
  add(box(0.1, 0.05, 0.08, K.slate, -0.1, 0.597, TZ), cyl(0.012, 0.012, 0.05, 6, K.steelDark, 0.12, 0.597, TZ + 0.03), cone(0.02, 0.014, 6, K.steelDark, 0.12, 0.628, TZ + 0.03));
  const EX = 0.224;
  for (let i = 0; i < 4; i++) {
    const y = 0.13 + i * 0.1;
    add(box(0.03, 0.004, 0.11, K.iron, EX + 0.014, y, TZ, FLAT), box(0.016, 0.034, 0.004, K.night, EX, y + 0.02, TZ + (i % 2 ? 0.035 : -0.035), FLAT));
    add(strut([EX + 0.028, y + 0.022, TZ - 0.055], [EX + 0.028, y + 0.022, TZ + 0.055], 0.003, K.iron));
    if (i) add(strut([EX + 0.016, y - 0.1, TZ + (i % 2 ? -0.045 : 0.045)], [EX + 0.016, y, TZ + (i % 2 ? 0.045 : -0.045)], 0.005, K.iron));
  }
  add(strut([EX + 0.016, 0.006, TZ + 0.06], [EX + 0.016, 0.13, TZ - 0.045], 0.005, K.iron));
  // Round the back: the scene dock's tall doors standing open, a painted flat of a castle being
  // carried in, the stage door with its lamp, a stagehand on his break, louvres up in the brick.
  const BZ = TZ - 0.1;
  add(box(0.12, 0.2, 0.004, K.night, 0.08, 0.1, BZ - 0.001), box(0.13, 0.012, 0.01, K.stoneShade, 0.08, 0.206, BZ - 0.004));
  for (const sx of [-1, 1]) add(box(0.06, 0.19, 0.006, '#2f6f5a', 0.08 + sx * 0.085, 0.095, BZ - 0.03, { r: [0, sx * 0.9, 0] }));
  const flat = group(0.08, 0, BZ - 0.06);
  flat.add(box(0.1, 0.13, 0.006, '#e9dcc0', 0, 0.075, 0), box(0.07, 0.07, 0.007, '#9aa7bd', 0, 0.05, 0.0005), box(0.02, 0.1, 0.007, '#9aa7bd', -0.03, 0.06, 0.0005), box(0.02, 0.1, 0.007, '#9aa7bd', 0.03, 0.06, 0.0005));
  for (const x of [-0.03, 0, 0.03]) flat.add(cone(0.014, 0.022, 4, K.red, x, 0.124 - (x ? 0 : -0.012), 0.001, { r: [0, Math.PI / 4, 0] }));
  flat.add(box(0.016, 0.026, 0.007, K.night, 0, 0.028, 0.0006, FLAT));
  flat.rotation.set(-0.12, 0, 0);
  add(flat, peg('#2f3a5a', 0.012, BZ - 0.062, { turn: 0.15, lean: 0.12, head: SKIN[1] }), peg('#5a4a3a', 0.148, BZ - 0.062, { turn: -0.15, lean: 0.12, head: SKIN[0], hat: K.night }));
  add(box(0.04, 0.07, 0.004, '#7a2a2a', -0.12, 0.047, BZ - 0.001), box(0.05, 0.012, 0.02, K.stoneShade, -0.12, 0.088, BZ - 0.01), ball(0.007, lit(), -0.092, 0.075, BZ - 0.008, FLAT));
  add(peg(K.white, -0.17, BZ - 0.035, { turn: Math.PI - 0.5, head: SKIN[2], extra: [cyl(0.002, 0.002, 0.016, 4, K.white, 0.02, 0.105, 0.02, { r: [0, 0, 1.2], noCast: true })] }));
  for (const x of [-0.15, -0.05, 0.05, 0.15]) {
    add(box(0.05, 0.06, 0.004, K.night, x, 0.48, BZ - 0.001));
    for (let k = 0; k < 4; k++) add(box(0.05, 0.004, 0.008, K.brickDark, x, 0.458 + k * 0.014, BZ - 0.004, { r: [0.5, 0, 0], noCast: true }));
  }
  // The tall sign on the corner: no words, only lights.
  add(box(0.014, 0.2, 0.05, K.redDark, -W / 2 - 0.02, 0.3, F + 0.03), box(0.03, 0.006, 0.006, K.iron, -W / 2 - 0.008, 0.38, F + 0.03, FLAT), box(0.03, 0.006, 0.006, K.iron, -W / 2 - 0.008, 0.22, F + 0.03, FLAT));
  for (let i = 0; i < 5; i++) add(cyl(0.014, 0.014, 0.018, 8, i % 2 ? bulb : lit('#ffcb47', '#ffab00', 0.8), -W / 2 - 0.02, 0.22 + i * 0.04, F + 0.03, { r: [0, 0, RIGHT], s: [0.8, 1, 0.8] }));
  // A red carpet between brass posts, the doorman, two arriving, and the queue.
  add(box(0.09, 0.004, 0.2, K.red, 0, 0.014, F + 0.1, FLAT));
  for (const sx of [-1, 1]) {
    for (const z of [F + 0.04, F + 0.17]) add(cyl(0.004, 0.006, 0.04, 5, gold(), sx * 0.062, 0.032, z), ball(0.006, gold(), sx * 0.062, 0.054, z, FLAT));
    add(P(bar([[sx * 0.062, 0.05, F + 0.04], [sx * 0.062, 0.036, F + 0.105], [sx * 0.062, 0.05, F + 0.17]], 0.003, { sides: 3, seg: 6 }), K.redDark, 0, 0, 0, FLAT));
  }
  add(peg(K.red, 0.052, F + 0.016, { y: 0.012, turn: -0.4, head: SKIN[1], extra: topHat(K.night, gold()) }));
  add(peg(K.night, -0.016, F + 0.15, { y: 0.014, turn: Math.PI, head: SKIN[0], extra: bowler() }), peg(K.pink, 0.02, F + 0.155, { y: 0.014, turn: Math.PI, head: SKIN[2], s: 0.94, extra: [cone(0.034, 0.05, 7, K.pink, 0, 0.025, 0)] }));
  [[K.teal, 0], [K.yellow, 2], [K.navy, 1], ['#f08a3c', 0], [K.violet, 2]].forEach(([c, h], i) => add(peg(c, -0.11 - i * 0.05, F + 0.05 + (i % 2) * 0.012, { y: 0.012, turn: RIGHT - 0.2 + (i % 3) * 0.3, head: SKIN[h], s: i === 3 ? 0.7 : 1, hat: i === 2 ? K.red : null })));
  return g;
}

/**
 * A flock of pigeons: some at the crumbs an old lady throws them from her bench, some going up
 * all at once because a child has run in among them, one sitting it out on the back of the bench.
 */
export function sqPigeons() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(bench(-0.12, -0.08, 0.5));
  add(sit('#9b7be0', -0.128, 0.044, -0.076, { turn: 0.5, head: SKIN[0], hat: '#ffe9a8', legs: '#6a5a8a', drop: 0.04, extra: [box(0.022, 0.026, 0.016, '#e8c48a', 0.03, 0.03, 0.026), box(0.03, 0.005, 0.005, '#9b7be0', 0.02, 0.05, 0.03, { r: [0, 0.6, 0], noCast: true })] }));
  add(...pigeon(-0.072, -0.118, 1.2, { y: 0.082 }));
  const crumbs = [[-0.03, 0.02], [0, 0.05], [-0.06, 0.06], [0.02, 0], [-0.01, 0.09], [-0.085, 0.02], [0.03, 0.06]];
  for (const [x, z] of crumbs) add(box(0.006, 0.004, 0.006, '#f1d9a0', x, 0.002, z, { r: [0, x * 40, 0], noCast: true }));
  const DARK = ['#8d93a8', '#7a8098', '#a3a9bc', '#f0ece4', '#6f7690'];
  [[-0.05, 0.03, 0.6, 1], [0.01, 0.07, -2.4, 1], [-0.07, 0.085, 0.2, 1], [0.035, 0.02, -1.2, 0], [-0.02, 0.115, 3.3, 1], [-0.1, 0.045, 1.4, 0], [0.055, 0.085, -2.9, 1], [-0.045, -0.02, 0.2, 0]]
    .forEach(([x, z, a, peck], i) => add(...pigeon(x, z, a, { peck: !!peck, body: DARK[i % 5], k: 0.92 + (i % 3) * 0.08 })));
  // The child, arms out, and what went up in front of them.
  add(peg(K.red, 0.15, 0.1, { turn: 1.1, lean: 0.35, s: 0.62, head: SKIN[1], hat: K.yellow, extra: [box(0.11, 0.012, 0.012, K.red, 0, 0.082, 0, FLAT)] }));
  [[0.2, 0.05, 0.07, 1.3], [0.24, 0.12, 0.12, 0.7], [0.19, 0.16, 0.17, 1.8], [0.27, 0.03, 0.2, 1.1], [0.3, 0.14, 0.26, 0.4], [0.16, -0.02, 0.24, 2.2]]
    .forEach(([x, z, y, a], i) => add(...pigeon(x, z, a, { y, fly: true, body: DARK[(i + 2) % 5] })));
  add(box(0.008, 0.002, 0.014, '#b9bfd2', 0.21, 0.001, 0.09, { r: [0, 0.7, 0], noCast: true }));
  return g;
}

/**
 * A living statue: silver from hat to shoes, frozen in the middle of a step on a silver box. A
 * pigeon has taken him for a real one; a child is not so sure; the hat for coins waits in front.
 */
export function sqLivingStatue() {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = '#dfe6f0';
  const SD = '#b4c0d2';
  add(box(0.07, 0.05, 0.07, SD, 0, 0.025, 0), box(0.078, 0.008, 0.078, S, 0, 0.054, 0));
  add(peg(S, 0, 0, { y: 0.058, head: S, lean: 0.18, turn: 0.3, extra: [
    ...topHat(S, SD), box(0.012, 0.05, 0.012, SD, 0.03, 0.07, 0.016, { r: [-0.9, 0, 0] }), cyl(0.0025, 0.0025, 0.1, 4, SD, 0.032, 0.05, 0.05, { r: [0.25, 0, 0], noCast: true }),
    box(0.012, 0.04, 0.012, SD, -0.03, 0.09, -0.01, { r: [0.7, 0, 0.3] }), box(0.03, 0.04, 0.006, SD, 0, 0.05, -0.03, { r: [0.5, 0, 0], noCast: true }),
    ...pigeon(0.004, 0.002, 2.2, { y: 0.17, k: 0.8 }),
  ] }));
  // The hat with a few coins in it, and somebody's suitcase of spare silver.
  add(cyl(0.022, 0.016, 0.02, 8, K.night, 0.02, 0.01, 0.1), cyl(0.03, 0.03, 0.003, 8, K.night, 0.02, 0.0015, 0.1, FLAT));
  for (const [x, z] of [[0.016, 0.098], [0.026, 0.104], [0.05, 0.12]]) add(cyl(0.005, 0.005, 0.002, 6, gold(), x, z > 0.11 ? 0.001 : 0.021, z, FLAT));
  add(box(0.06, 0.036, 0.02, K.woodDark, -0.075, 0.018, -0.03, { r: [0, 0.4, 0] }), box(0.02, 0.006, 0.004, K.gold, -0.075, 0.039, -0.03, { r: [0, 0.4, 0], noCast: true }));
  // Lookers-on: a child up close, pointing; two grown-ups, one filming, one dropping a coin.
  add(peg(K.yellow, 0.09, 0.07, { turn: -2.2, s: 0.6, head: SKIN[0], lean: -0.12, extra: [box(0.012, 0.012, 0.05, K.yellow, -0.024, 0.09, 0.03, { r: [-0.5, 0, 0], noCast: true })] }));
  add(peg(K.blue, -0.06, 0.15, { turn: 2.9, head: SKIN[2], extra: [box(0.016, 0.026, 0.006, K.night, 0, 0.12, 0.034, FLAT)] }));
  add(peg('#2fb85a', 0.1, 0.16, { turn: -2.7, head: SKIN[1], hat: K.red, lean: 0.2 }));
  return g;
}

// ---------------------------------------------------------------- Vauxhall Cross

const ZC = '#f4ead0'; // the cream of the ziggurat
const ZS = '#e2d4b4';
const ZG = '#45b48f'; // its green glass
const ZGD = '#2c8771';

/**
 * The riverside headquarters of the secret service: cream terraces stepping down toward the river
 * (+z) and out to either side, every storey banded with green glass between cream fins, two
 * towers and a glass pyramid on top, aerials and a dish. On a high terrace a gentleman in black
 * tie is having a drink he did not stir; a cat keeps watch on the parapet below.
 */
export function sqZiggurat() {
  const g = group();
  const add = (...m) => g.add(...m);
  // The granite podium along the river walk, its arcade of green gates.
  add(box(0.9, 0.05, 0.7, K.stoneDark, 0, 0.025, -0.02), box(0.92, 0.008, 0.72, K.stoneShade, 0, 0.054, -0.02));
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.12;
    add(box(0.07, 0.036, 0.004, ZGD, x, 0.02, 0.332), box(0.08, 0.006, 0.008, ZS, x, 0.041, 0.333, FLAT));
  }
  /** One block: cream, a band of green glass across each named face, fins over it, a lip on top. */
  const tier = (w, d, y0, h, x, z, faces = 'f') => {
    add(box(w, h, d, ZC, x, y0 + h / 2, z));
    add(box(w + 0.012, 0.012, d + 0.012, ZS, x, y0 + h - 0.006, z));
    const gh = mm(Math.min(h * 0.62, 0.09));
    const gy = y0 + h - 0.014 - gh / 2 - 0.008;
    const fins = (len, put1) => {
      const n = Math.max(2, Math.round(len / 0.036));
      for (let k = 1; k < n; k++) put1(-len / 2 + (k * len) / n);
    };
    for (const f of faces) {
      if (f === 'f' || f === 'b') {
        const s = f === 'f' ? 1 : -1;
        add(box(w - 0.02, gh, 0.004, ZG, x, gy, z + s * (d / 2 + 0.001), FLAT));
        fins(w - 0.02, (u) => add(box(0.006, gh + 0.004, 0.008, ZC, x + u, gy, z + s * (d / 2 + 0.003), FLAT)));
        if (s > 0) add(box(w - 0.004, 0.016, 0.004, ZGD, x, y0 + h + 0.008, z + d / 2 - 0.004, FLAT));
      } else {
        const s = f === 'r' ? 1 : -1;
        add(box(0.004, gh, d - 0.02, ZG, x + s * (w / 2 + 0.001), gy, z, FLAT));
        fins(d - 0.02, (u) => add(box(0.008, gh + 0.004, 0.006, ZC, x + s * (w / 2 + 0.003), gy, z + u, FLAT)));
      }
    }
  };
  // The core and its four steps down to the river.
  tier(0.34, 0.3, 0.058, 0.7, 0, -0.15, 'flrb');
  // Two cream piers rising up the front of the core to the crown, and a tall slot of glass between.
  for (const s of [-1, 1]) add(box(0.05, 0.74, 0.05, ZC, s * 0.15, 0.428, 0.0), box(0.058, 0.014, 0.058, ZS, s * 0.15, 0.8, 0.0), box(0.012, 0.6, 0.004, ZGD, s * 0.15, 0.38, 0.0265, FLAT));
  [[0.6, 0.08, 0.42], [0.46, 0.15, 0.5], [0.32, 0.22, 0.58], [0.18, 0.29, 0.66]].forEach(([top, front, w]) => tier(w, front + 0.26, 0.058, top - 0.058, 0, (front - 0.26) / 2, 'f'));
  // The wings stepping out to either side.
  for (const s of [-1, 1]) {
    [[0.52, 0.27, -0.3, 0.02], [0.38, 0.34, -0.28, 0.06], [0.24, 0.41, -0.26, 0.1]].forEach(([top, outer, back, front]) => {
      const w = outer - 0.17;
      tier(w, front - back, 0.058, top - 0.058, s * (0.17 + w / 2), (front + back) / 2, s > 0 ? 'rfb' : 'lfb');
    });
  }
  // The crown: two towers, a pyramid of glass between, aerials and the dish.
  const T = 0.758;
  for (const s of [-1, 1]) {
    add(box(0.09, 0.12, 0.13, ZC, s * 0.105, T + 0.06, -0.16), box(0.1, 0.012, 0.14, ZS, s * 0.105, T + 0.126, -0.16));
    add(box(0.004, 0.07, 0.1, ZG, s * 0.152, T + 0.06, -0.16, FLAT), box(0.07, 0.07, 0.004, ZG, s * 0.105, T + 0.06, -0.093, FLAT));
    for (const u of [-0.02, 0.02]) add(box(0.008, 0.074, 0.006, ZC, s * 0.105 + u, T + 0.06, -0.091, FLAT));
  }
  add(P(frustum(0.13, 0.2, 0.02, 0.06, 0.1), ZGD, 0, T, -0.16), P(frustum(0.11, 0.18, 0.012, 0.05, 0.09), ZG, 0, T + 0.004, -0.15));
  add(cyl(0.003, 0.004, 0.16, 4, K.steelDark, -0.12, T + 0.2, -0.19, FLAT), cyl(0.002, 0.003, 0.11, 4, K.steelDark, 0.11, T + 0.18, -0.2, FLAT), ball(0.006, '#ff5a3c', -0.12, T + 0.282, -0.19, FLAT));
  add(cyl(0.004, 0.005, 0.03, 5, K.steelDark, 0.12, T + 0.141, -0.12), P(G.dome(0.03, 8, 3), K.white, 0.12, T + 0.168, -0.11, { r: [-1.1, 0.6, 0], s: [1, 0.45, 1] }));
  // Little clipped trees in tubs along the terraces, never two the same.
  [[-0.12, 0.6, 0.06, 0.028, K.leaf], [0.15, 0.46, 0.13, 0.022, K.leafDark], [-0.2, 0.32, 0.2, 0.03, '#7fd068'], [0.08, 0.32, 0.2, 0.02, K.leaf], [0.3, 0.24, 0.08, 0.024, K.leafDark], [-0.34, 0.24, 0.06, 0.02, K.leaf]]
    .forEach(([x, y, z, r, c], i) => {
      add(box(0.024, 0.016, 0.024, ZS, x, y + 0.02, z));
      if (i % 2) add(ball(r, c, x, y + 0.028 + r, z, null, 7, 5));
      else add(cone(r, r * 3, 7, c, x, y + 0.028 + r * 1.5, z));
    });
  // The gentleman in black tie, glass in hand, at the edge of the second terrace.
  add(peg('#1d1f2a', 0.1, 0.13, { y: 0.46, turn: 0.3, head: SKIN[0], extra: [
    box(0.016, 0.03, 0.004, K.white, 0, 0.075, 0.026, FLAT), box(0.012, 0.005, 0.004, K.night, 0, 0.09, 0.028, FLAT),
    box(0.008, 0.032, 0.008, '#1d1f2a', 0.03, 0.08, 0.016, { r: [-0.6, 0, 0.3] }), cone(0.008, 0.01, 6, K.glass, 0.036, 0.104, 0.032, { r: [Math.PI, 0, 0], noCast: true }), cyl(0.001, 0.001, 0.01, 3, K.glass, 0.036, 0.094, 0.032, FLAT),
  ] }));
  // The cat on the lowest parapet, tail hanging over.
  const cat = group(-0.16, 0.176, 0.29);
  cat.add(P(G.sph(1, 6, 4), K.night, 0, 0.014, 0, { s: [0.016, 0.013, 0.012] }), ball(0.01, K.night, 0.016, 0.026, 0), cone(0.004, 0.008, 3, K.night, 0.012, 0.037, 0.004), cone(0.004, 0.008, 3, K.night, 0.02, 0.037, -0.004),
    rod([-0.014, 0.012, 0], [-0.02, -0.02, 0.006], 0.003, K.night, 4));
  cat.rotation.y = -0.4;
  add(cat);
  return g;
}

/**
 * The bus station's roof: a long low canopy of steel that rises at its east end into a ski jump
 * pointing at the sky, its back laid with solar panels. Under it the stands, a lit board, a bench
 * and the people waiting, one of them running.
 */
export function sqBusStation() {
  const g = group();
  const add = (...m) => g.add(...m);
  const STEEL = '#e8edf3';
  const STEEL2 = '#b9c3d2';
  const SOLAR = '#2b3f78';
  // The island the stands are on.
  add(box(0.86, 0.014, 0.22, K.stoneShade, -0.02, 0.007, 0), box(0.84, 0.004, 0.2, K.concrete, -0.02, 0.016, 0, FLAT));
  for (const z of [-0.108, 0.108]) add(box(0.86, 0.006, 0.006, K.yellow, -0.02, 0.016, z, FLAT));
  // The profile of the roof: level, then sweeping up.
  const pts = [];
  const H = 0.21;
  for (let i = 0; i <= 6; i++) pts.push([-0.44 + i * 0.1, H]);
  for (let i = 1; i <= 14; i++) {
    const a = (i / 14) * (RIGHT * 0.86);
    pts.push([0.16 + Math.sin(a) * 0.3, H + (1 - Math.cos(a)) * 0.4]);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const k = Math.max(0, (i - 6) / 14);
    const wide = mm(0.2 - k * 0.15);
    const o = { r: [0, 0, ang] };
    add(box(len + 0.004, 0.014, wide, STEEL, (x0 + x1) / 2, (y0 + y1) / 2, 0, o));
    add(box(len - 0.006, 0.004, wide - 0.03, SOLAR, (x0 + x1) / 2 - Math.sin(ang) * 0.008, (y0 + y1) / 2 + Math.cos(ang) * 0.008, 0, { r: [0, 0, ang], noCast: true }));
    add(box(len + 0.004, 0.006, wide + 0.006, STEEL2, (x0 + x1) / 2 + Math.sin(ang) * 0.009, (y0 + y1) / 2 - Math.cos(ang) * 0.009, 0, { r: [0, 0, ang], noCast: true }));
    if (i < 6) for (const s of [-1, 1]) add(box(0.04, 0.003, 0.003, '#7d8aa3', (x0 + x1) / 2, y0 + 0.0095, s * 0.03, FLAT));
  }
  // Pairs of raking legs under the level part, and two great struts under the jump.
  for (const x of [-0.36, -0.14, 0.08]) {
    for (const s of [-1, 1]) add(rod([x, 0.016, s * 0.03], [x + 0.02, H - 0.007, s * 0.075], 0.006, STEEL2, 5, 0.004));
    add(box(0.03, 0.006, 0.18, STEEL2, x + 0.02, H - 0.01, 0, FLAT));
  }
  for (const s of [-1, 1]) add(rod([0.26, 0.016, s * 0.05], [0.38, 0.33, s * 0.02], 0.008, STEEL2, 5, 0.005));
  // On the island: a shelter of glass, a lit board, a bench, a bin.
  add(box(0.16, 0.09, 0.004, K.glass, -0.24, 0.062, -0.07, FLAT), box(0.164, 0.006, 0.05, STEEL2, -0.24, 0.11, -0.052, FLAT));
  for (const x of [-0.318, -0.162]) add(box(0.006, 0.096, 0.006, STEEL2, x, 0.064, -0.07, FLAT));
  add(box(0.12, 0.006, 0.026, K.woodDark, -0.24, 0.044, -0.055), box(0.006, 0.024, 0.02, K.iron, -0.29, 0.03, -0.055, FLAT), box(0.006, 0.024, 0.02, K.iron, -0.19, 0.03, -0.055, FLAT));
  add(box(0.008, 0.12, 0.008, K.iron, 0.0, 0.076, -0.06), box(0.07, 0.04, 0.01, K.night, 0.0, 0.13, -0.06));
  for (let r = 0; r < 3; r++) add(box(0.052 - r * 0.012, 0.006, 0.002, ['#ffcb47', '#7be0c0', '#ff9a3c'][r], -0.004 + r * 0.006, 0.142 - r * 0.011, -0.0545, FLAT));
  add(cyl(0.014, 0.012, 0.04, 7, '#2f8f66', 0.14, 0.036, -0.07), cyl(0.015, 0.015, 0.006, 7, K.iron, 0.14, 0.059, -0.07, FLAT));
  // The waiting: a woman with a pram, a man reading, a child with a toy plane, a woman on the
  // bench with shopping, and one running for it with his coat flying.
  add(sit('#7a5cc9', -0.27, 0.047, -0.058, { head: SKIN[1], legs: K.navy, drop: 0.026, extra: [box(0.03, 0.03, 0.02, '#ff8fb0', 0.042, -0.012, 0.012)] }));
  add(sit(K.teal, -0.21, 0.047, -0.058, { head: SKIN[0], hat: K.night, legs: '#5a4a3a', drop: 0.026, extra: [box(0.04, 0.03, 0.003, '#f3eee2', 0, 0.06, 0.032, { r: [-0.4, 0, 0], noCast: true })] }));
  add(peg(K.yellow, -0.08, 0.04, { y: 0.016, turn: 0.4, head: SKIN[2], extra: [
    box(0.05, 0.03, 0.035, K.navy, 0.05, 0.03, 0.03), cyl(0.016, 0.016, 0.006, 8, K.night, 0.05, 0.012, 0.012, { r: [RIGHT, 0, 0] }), cyl(0.016, 0.016, 0.006, 8, K.night, 0.05, 0.012, 0.05, { r: [RIGHT, 0, 0] }), box(0.004, 0.004, 0.03, K.night, 0.03, 0.06, 0.03, FLAT)] }));
  add(peg(K.red, 0.06, 0.06, { y: 0.016, turn: -0.6, s: 0.62, head: SKIN[0], extra: [box(0.09, 0.006, 0.02, K.white, 0, 0.13, 0.02, { r: [0, 0, 0.2] }), box(0.012, 0.006, 0.07, K.white, 0, 0.13, 0.03, FLAT)] }));
  add(peg('#5a6d8c', 0.15, 0.05, { y: 0.016, turn: -RIGHT, lean: 0.45, head: SKIN[1], extra: [box(0.05, 0.05, 0.006, '#5a6d8c', 0, 0.06, -0.034, { r: [0.9, 0, 0] }), ...caseOf()] }));
  add(...pigeon(-0.3, 0.02, 1.2, { y: H + 0.009 }), ...pigeon(0.4, 0.07, -0.4, { y: 0.017, peck: true }));
  return g;
}

/**
 * One of the great bronze women who stand on the bridge's piers, on a granite pedestal at the
 * bridge foot. kind 0 holds a model of a domed building and a pair of compasses (Architecture);
 * kind 1 a tall vase on her hip (Pottery), with a pigeon on her head; kind 2 an armillary
 * sphere held high (Science).
 */
export function sqBronzeLady({ kind = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const B = '#3f7560';
  const BL = '#6aa58a';
  const GR = '#c9c1b6';
  const GRD = '#a69d92';
  // The pedestal: a cutwater base, a shaft with a sunk panel, a moulded cap.
  add(box(0.15, 0.03, 0.15, GRD, 0, 0.015, 0), box(0.13, 0.012, 0.13, GR, 0, 0.036, 0));
  add(box(0.105, 0.15, 0.105, GR, 0, 0.117, 0), box(0.07, 0.1, 0.004, GRD, 0, 0.117, 0.054, FLAT), box(0.004, 0.1, 0.07, GRD, 0.054, 0.117, 0, FLAT));
  add(cyl(0.08, 0.084, 0.01, 4, GRD, 0, 0.197, 0, { r: [0, Math.PI / 4, 0] }), box(0.13, 0.012, 0.13, GR, 0, 0.208, 0));
  add(P(G.tor(0.02, 0.003, 3, 12), '#d8b24a', 0, 0.12, 0.057, FLAT), P(G.tor(0.02, 0.003, 3, 12), '#d8b24a', 0.057, 0.12, 0, { r: [0, RIGHT, 0], noCast: true }));
  const Y = 0.214;
  // The figure: a long robe falling in folds, the body, a head with her hair up.
  add(P(turned([[0, 0], [0.042, 0], [0.04, 0.012], [0.032, 0.05], [0.024, 0.09], [0.02, 0.11], [0, 0.112]], 9), B, 0, Y, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    add(box(0.006, 0.08, 0.006, BL, Math.sin(a) * 0.033, Y + 0.044, Math.cos(a) * 0.033, { r: [-Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], noCast: true }));
  }
  add(P(G.sph(1, 7, 5), B, 0, Y + 0.13, 0, { s: [0.02, 0.03, 0.016] }), ball(0.016, BL, 0, Y + 0.17, 0.002, null, 7, 5), ball(0.009, B, 0, Y + 0.18, -0.012, FLAT));
  add(box(0.05, 0.012, 0.026, B, 0, Y + 0.106, 0, { r: [0, 0, 0.12] }));
  if (kind === 0) {
    // Architecture: the little domed building held up on her left hand, compasses in her right.
    add(rod([-0.018, Y + 0.145, 0], [-0.04, Y + 0.17, 0.016], 0.006, B, 5), rod([-0.04, Y + 0.17, 0.016], [-0.042, Y + 0.2, 0.018], 0.005, B, 5));
    add(box(0.04, 0.006, 0.03, BL, -0.042, Y + 0.205, 0.018), cyl(0.014, 0.014, 0.016, 8, B, -0.042, Y + 0.216, 0.018), P(G.dome(0.014, 8, 3), BL, -0.042, Y + 0.224, 0.018), cyl(0.002, 0.002, 0.012, 4, BL, -0.042, Y + 0.243, 0.018, FLAT));
    add(rod([0.018, Y + 0.145, 0], [0.034, Y + 0.1, 0.02], 0.005, B, 5), strut([0.036, 0.095 + Y, 0.022], [0.03, 0.05 + Y, 0.03], 0.003, BL), strut([0.036, 0.095 + Y, 0.022], [0.046, 0.052 + Y, 0.028], 0.003, BL));
  } else if (kind === 1) {
    // Pottery: a tall two-handled vase resting on her hip.
    add(rod([0.018, Y + 0.145, 0], [0.04, Y + 0.11, 0.012], 0.006, B, 5));
    add(P(turned([[0, 0], [0.012, 0], [0.018, 0.02], [0.02, 0.04], [0.012, 0.06], [0.008, 0.07], [0.012, 0.078], [0, 0.078]], 8), BL, 0.046, Y + 0.05, 0.016));
    for (const s of [-1, 1]) add(P(G.tor(0.008, 0.002, 3, 6, Math.PI), B, 0.046 + s * 0.014, Y + 0.112, 0.016, { r: [0, 0, s * RIGHT], noCast: true }));
    add(rod([-0.018, Y + 0.145, 0], [-0.02, Y + 0.09, 0.014], 0.005, B, 5));
    add(...pigeon(0, 0, 0.6, { y: Y + 0.178, k: 0.7 }));
  } else {
    // Science: an armillary sphere held over her head with both hands.
    for (const s of [-1, 1]) add(rod([s * 0.018, Y + 0.145, 0], [s * 0.034, Y + 0.196, 0.006], 0.005, B, 5), ball(0.006, B, s * 0.032, Y + 0.2, 0.006, FLAT));
    add(ball(0.009, '#d8b24a', 0, Y + 0.226, 0.006, FLAT), cyl(0.0015, 0.0015, 0.07, 3, BL, 0, Y + 0.226, 0.006, { r: [0, 0, 0.4], noCast: true }));
    for (const [rx, rz] of [[0, 0], [RIGHT, 0], [0.45, 0.9], [RIGHT, 0.4]]) add(P(G.tor(0.03, 0.0022, 3, 14), BL, 0, Y + 0.226, 0.006, { r: [rx, 0, rz], noCast: true }));
  }
  return g;
}

/**
 * A brick railway viaduct along X, `length` long, broken in the middle by an iron span `gap` wide
 * over the road. Every arch has been let to somebody: a cafe, a garage with a car on the go, a
 * bike shop, a brewery, a climbing wall, a florist, a painted shutter, a bakery with its oven, a
 * lock-up with a cat, a community garden. A three-car train stands on top across the span.
 */
export function sqViaduct({ length = 1.9, gap = 0.28 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const H = 0.24;
  const D = 0.16;
  const hl = mm((length - gap) / 2);
  const N = 5;
  const pitch = hl / N;
  const R = 0.056;
  const SPRING = 0.122;
  const arches = [];
  for (let i = 0; i < N; i++) arches.push([mm(-hl / 2 + pitch * (i + 0.5)), R, SPRING]);
  let n = 0;
  for (const side of [-1, 1]) {
    const cx = side * (gap / 2 + hl / 2);
    add(P(archWall(hl, 0, H - 0.03, D, arches), K.brick, cx, 0, 0));
    add(box(hl, 0.03, D + 0.012, K.brickDark, cx, H - 0.015, 0), box(hl + 0.004, 0.008, D + 0.02, K.stoneShade, cx, H - 0.034, 0));
    add(box(hl, 0.012, D + 0.004, K.stoneShade, cx, 0.006, 0));
    for (let i = 0; i <= N; i++) {
      const x = cx - hl / 2 + i * pitch;
      for (const s of [-1, 1]) add(box(0.022, H - 0.05, 0.008, K.brickDark, x, (H - 0.05) / 2, s * (D / 2 + 0.003)));
    }
    // What is in the arches, west to east.
    const order = side < 0 ? [0, 1, 2, 3, 4] : [5, 6, 7, 8, 9];
    arches.forEach(([ax]) => {
      const x = cx + ax;
      const what = order[n % 5];
      n += 1;
      add(box(R * 2 - 0.004, SPRING + R, 0.006, K.night, x, (SPRING + R) / 2, -0.02, FLAT));
      const F = D / 2 - 0.012;
      const glazed = (c, e = 0.4) => add(box(R * 2 - 0.01, SPRING + R * 0.8, 0.004, lit(c, c, e), x, (SPRING + R * 0.8) / 2, F - 0.004, FLAT), box(0.006, SPRING, 0.008, K.iron, x, SPRING / 2, F, FLAT), box(R * 2 - 0.004, 0.006, 0.008, K.iron, x, SPRING - 0.01, F, FLAT));
      if (what === 0) {
        glazed('#ffe1a8');
        for (const [dx, c] of [[-0.03, K.teal], [0.035, K.orange]]) {
          add(cyl(0.016, 0.016, 0.004, 8, K.white, x + dx, 0.036, D / 2 + 0.05), cyl(0.002, 0.002, 0.034, 4, K.iron, x + dx, 0.018, D / 2 + 0.05, FLAT));
          add(cyl(0.0015, 0.0015, 0.09, 3, K.iron, x + dx, 0.08, D / 2 + 0.05, FLAT), cone(0.036, 0.022, 8, c, x + dx, 0.13, D / 2 + 0.05));
        }
        add(sit(K.pink, x - 0.03, 0.026, D / 2 + 0.078, { turn: Math.PI, head: SKIN[1], legs: K.navy, drop: 0.014, s: 0.8, extra: cup(1) }));
      } else if (what === 1) {
        // The garage: a little red car with its bonnet up, and the mechanic's legs out from under it.
        const car = group(x, 0, D / 2 - 0.01);
        car.add(box(0.06, 0.028, 0.1, K.red, 0, 0.026, 0), box(0.054, 0.024, 0.05, K.red, 0, 0.052, -0.012), box(0.05, 0.02, 0.004, K.glass, 0, 0.052, 0.014, FLAT));
        car.add(box(0.056, 0.004, 0.034, K.red, 0, 0.06, 0.05, { r: [-0.9, 0, 0] }));
        for (const [wx, wz] of [[-0.03, -0.032], [0.03, -0.032], [-0.03, 0.032], [0.03, 0.032]]) car.add(cyl(0.012, 0.012, 0.008, 8, K.night, wx, 0.012, wz, { r: [0, 0, RIGHT] }));
        car.add(box(0.026, 0.008, 0.05, '#2f4f8a', 0.012, 0.005, 0.07), box(0.012, 0.01, 0.014, K.night, 0.004, 0.006, 0.096), box(0.012, 0.01, 0.014, K.night, 0.02, 0.006, 0.092));
        add(car, box(0.024, 0.03, 0.016, '#c9302c', x + 0.045, 0.015, D / 2 + 0.03), box(0.026, 0.005, 0.018, K.steelDark, x + 0.045, 0.032, D / 2 + 0.03, FLAT));
      } else if (what === 2) {
        glazed('#d8f0ff', 0.25);
        for (const [dx, c] of [[-0.035, K.blue], [0.03, K.yellow]]) {
          const bike = group(x + dx, 0, D / 2 + 0.03);
          for (const s of [-1, 1]) bike.add(P(G.tor(0.014, 0.002, 3, 10), K.night, s * 0.02, 0.016, 0, FLAT));
          bike.add(strut([-0.02, 0.016, 0], [0.004, 0.038, 0], 0.003, c), strut([0.004, 0.038, 0], [0.02, 0.016, 0], 0.003, c), strut([-0.02, 0.016, 0], [0.006, 0.018, 0], 0.003, c), box(0.01, 0.003, 0.006, K.night, -0.006, 0.044, 0, FLAT));
          bike.rotation.y = 0.2 * dx * 30;
          add(bike);
        }
      } else if (what === 3) {
        add(box(0.05, SPRING, 0.006, K.woodDark, x - 0.028, SPRING / 2, F + 0.02, { r: [0, -1.1, 0] }), box(0.05, SPRING, 0.006, K.woodDark, x + 0.028, SPRING / 2, F + 0.02, { r: [0, 1.1, 0] }));
        for (const [bx, by, bz] of [[-0.03, 0, 0.05], [0, 0, 0.05], [0.03, 0, 0.05], [-0.015, 0.034, 0.05], [0.015, 0.034, 0.05], [0, 0.068, 0.05]]) {
          add(P(turned([[0, 0], [0.013, 0], [0.016, 0.017], [0.013, 0.034], [0, 0.034]], 7), K.wood, x + bx, by, D / 2 + bz - 0.02));
          add(cyl(0.0165, 0.0165, 0.003, 7, K.iron, x + bx, by + 0.009, D / 2 + bz - 0.02, FLAT), cyl(0.0165, 0.0165, 0.003, 7, K.iron, x + bx, by + 0.025, D / 2 + bz - 0.02, FLAT));
        }
      } else if (what === 4) {
        add(box(R * 2 - 0.01, SPRING + R * 0.8, 0.004, '#f3eee2', x, (SPRING + R * 0.8) / 2, -0.012, FLAT));
        [[-0.03, 0.03, K.red], [0.02, 0.05, K.yellow], [-0.01, 0.08, K.blue], [0.035, 0.1, '#2fb85a'], [-0.03, 0.12, K.pink], [0.01, 0.14, K.orange], [0.04, 0.03, K.violet], [-0.04, 0.07, K.teal]]
          .forEach(([dx, y, c]) => add(ball(0.006, c, x + dx, y, -0.008, FLAT, 5, 3)));
        add(peg(K.orange, x + 0.004, -0.002, { y: 0.06, turn: Math.PI, s: 0.75, head: SKIN[2], roll: 0.2, extra: [box(0.008, 0.03, 0.008, K.orange, 0.026, 0.09, 0, { r: [0, 0, -0.6] }), box(0.008, 0.03, 0.008, K.orange, -0.026, 0.07, 0, { r: [0, 0, 0.9] })] }));
        add(box(0.08, 0.012, 0.05, '#5a6d8c', x, 0.006, 0.02));
      } else if (what === 5) {
        glazed('#e8ffd8', 0.25);
        [[-0.04, K.red], [-0.014, K.yellow], [0.012, K.pink], [0.038, K.violet]].forEach(([dx, c], i) => {
          add(cyl(0.011, 0.009, 0.022, 7, '#6f8aa3', x + dx, 0.011, D / 2 + 0.022));
          add(ball(0.013 + (i % 2) * 0.003, c, x + dx, 0.034 + (i % 2) * 0.004, D / 2 + 0.022, null, 6, 4), ball(0.008, K.leaf, x + dx + 0.006, 0.026, D / 2 + 0.03, FLAT, 5, 3));
        });
      } else if (what === 6) {
        add(box(R * 2 - 0.006, SPRING, 0.004, '#4f6fa8', x, SPRING / 2, F, FLAT));
        for (let k = 0; k < 7; k++) add(box(R * 2 - 0.006, 0.003, 0.006, '#3d5b8a', x, 0.012 + k * 0.016, F + 0.001, FLAT));
        add(ball(0.03, K.yellow, x - 0.02, 0.06, F + 0.0, { s: [1, 1, 0.12], noCast: true }), box(0.05, 0.02, 0.004, K.pink, x + 0.02, 0.09, F + 0.003, { r: [0, 0, 0.5], noCast: true }), cone(0.022, 0.04, 3, K.teal, x + 0.03, 0.04, F + 0.002, { s: [1, 1, 0.1], noCast: true }));
      } else if (what === 7) {
        glazed('#ffcf8a', 0.45);
        add(P(G.dome(0.04, 8, 3), '#c9654a', x, 0.03, -0.0), box(0.03, 0.022, 0.004, lit('#ff8a3c', '#ff5a1c', 1), x, 0.042, 0.036, FLAT));
        add(peg(K.white, x - 0.035, D / 2 + 0.03, { turn: 0.4, head: SKIN[0], extra: [cyl(0.028, 0.028, 0.016, 8, K.white, 0, 0.16, 0, FLAT), box(0.07, 0.004, 0.04, K.wood, 0.03, 0.08, 0.03, { r: [0, 0.4, 0] }), cyl(0.016, 0.016, 0.004, 8, '#ffcf5a', 0.045, 0.084, 0.04, FLAT)] }));
      } else if (what === 8) {
        add(box(R * 2 - 0.006, SPRING * 0.55, 0.004, K.red, x, SPRING * 0.725, F, FLAT));
        for (let k = 0; k < 4; k++) add(box(R * 2 - 0.006, 0.003, 0.006, K.redDark, x, SPRING * 0.5 + k * 0.016, F + 0.001, FLAT));
        const cat = group(x + 0.02, 0, F + 0.03);
        cat.add(P(G.sph(1, 6, 4), '#f08a3c', 0, 0.016, 0, { s: [0.012, 0.016, 0.011] }), ball(0.01, '#f08a3c', 0, 0.036, 0.004), cone(0.004, 0.008, 3, '#f08a3c', -0.005, 0.047, 0.004), cone(0.004, 0.008, 3, '#f08a3c', 0.005, 0.047, 0.004));
        cat.add(P(G.tor(0.012, 0.003, 3, 8, Math.PI), '#d96a2b', 0.006, 0.003, 0.01, { r: [RIGHT, 0, 0], noCast: true }));
        add(cat);
      } else {
        for (const [dx, c, h] of [[-0.035, K.leaf, 0.05], [0, '#7fd068', 0.034], [0.035, K.leafDark, 0.06]]) {
          add(box(0.03, 0.022, 0.03, K.wood, x + dx, 0.011, D / 2 + 0.02));
          add(cone(0.016, h, 6, c, x + dx, 0.022 + h / 2, D / 2 + 0.02));
        }
        add(ball(0.008, K.red, x + 0.004, 0.03, D / 2 + 0.024, FLAT), ball(0.007, K.red, x - 0.03, 0.045, D / 2 + 0.026, FLAT));
      }
    });
  }
  // The iron span over the road: two girders braced in a lattice, and the deck.
  const SPAN = gap + 0.05;
  const BL = '#3f7f8a';
  add(box(SPAN, 0.014, D, BL, 0, H - 0.052, 0));
  for (const s of [-1, 1]) {
    const z = s * (D / 2 + 0.004);
    add(box(SPAN, 0.008, 0.012, BL, 0, H - 0.04, z), box(SPAN, 0.008, 0.012, BL, 0, H + 0.022, z));
    const m = 6;
    for (let k = 0; k < m; k++) {
      const x0 = -SPAN / 2 + (k * SPAN) / m;
      const x1 = x0 + SPAN / m;
      add(strut([x0, H - 0.04, z], [x1, H + 0.022, z], 0.006, BL), strut([x1, H - 0.04, z], [x0, H + 0.022, z], 0.006, BL));
    }
  }
  // Ballast, the rails, and the train.
  add(box(length, 0.008, D - 0.03, '#9a8f86', 0, H + 0.004, 0));
  for (const s of [-1, 1]) add(box(length, 0.006, 0.006, '#c9ced8', 0, H + 0.011, s * 0.026, FLAT));
  const CAR = 0.25;
  const coach = (x, lead) => {
    const c = group(x, H + 0.014, 0);
    c.add(box(CAR, 0.06, 0.074, K.white, 0, 0.036, 0), box(CAR - 0.01, 0.01, 0.066, '#c9ced8', 0, 0.071, 0));
    c.add(box(CAR - 0.02, 0.02, 0.076, '#27376b', 0, 0.044, 0, FLAT), box(CAR, 0.008, 0.076, K.red, 0, 0.018, 0, FLAT));
    for (const dx of [-0.07, 0.07]) c.add(box(0.03, 0.04, 0.077, '#2f6fd0', dx, 0.036, 0, FLAT), box(0.05, 0.012, 0.06, K.night, dx, 0.006, 0));
    for (let k = 0; k < 4; k++) c.add(ball(0.007, SKIN[k % 3], -0.1 + k * 0.065, 0.048, 0.033, FLAT, 5, 3));
    if (lead) c.add(box(0.012, 0.05, 0.072, K.yellow, (lead * CAR) / 2, 0.034, 0), box(0.006, 0.018, 0.05, K.night, (lead * (CAR + 0.012)) / 2, 0.05, 0, FLAT), ball(0.005, lit('#fff3c4', '#ffd96a', 1), (lead * (CAR + 0.014)) / 2, 0.022, 0.024, FLAT), ball(0.005, lit('#fff3c4', '#ffd96a', 1), (lead * (CAR + 0.014)) / 2, 0.022, -0.024, FLAT));
    return c;
  };
  add(coach(-CAR - 0.006, -1), coach(0, 0), coach(CAR + 0.006, 1));
  return g;
}

const GOAT = { white: ['#f6f1e6', '#d9cfbd'], brown: ['#a86b3c', '#7c4a2e'], black: ['#3d3846', '#f6f1e6'], gold: ['#e0b070', '#b9844a'] };

/** A goat at x, z facing `turn`, 0.1 long: standing, up on its hind legs, or lying down. */
function goat(coat, x, z, turn = 0, { pose = 'stand', y = 0, k = 1 } = {}) {
  const [c, d] = GOAT[coat];
  const g = group(x, y, z);
  const body = group();
  const lie = pose === 'lie';
  const by = lie ? 0.026 : 0.052;
  body.add(P(G.sph(1, 7, 5), c, 0, by, 0, { s: [0.024, 0.022, 0.042] }));
  if (coat === 'black') body.add(P(G.sph(1, 6, 4), d, 0, by - 0.004, 0.012, { s: [0.022, 0.016, 0.022], noCast: true }));
  if (lie) {
    for (const s of [-1, 1]) body.add(box(0.008, 0.008, 0.04, d, s * 0.02, 0.008, 0.01));
  } else {
    for (const [lx, lz] of [[-0.013, 0.026], [0.013, 0.026], [-0.013, -0.026], [0.013, -0.026]]) {
      body.add(box(0.008, 0.036, 0.008, c, lx, 0.026, lz), box(0.009, 0.008, 0.009, K.night, lx, 0.004, lz, FLAT));
    }
  }
  body.add(rod([0, by + 0.008, 0.032], [0, by + 0.036, 0.046], 0.009, c, 5, 0.007));
  const head = group(0, by + 0.04, 0.052);
  head.add(P(G.sph(1, 6, 4), c, 0, 0, 0.008, { s: [0.011, 0.012, 0.019], r: [0.5, 0, 0] }), box(0.012, 0.01, 0.012, d, 0, -0.008, 0.022));
  for (const s of [-1, 1]) {
    head.add(box(0.016, 0.004, 0.008, d, s * 0.013, 0.004, 0.002, { r: [0, 0, s * -0.4], noCast: true }));
    head.add(rod([s * 0.005, 0.008, 0], [s * 0.009, 0.024, -0.012], 0.003, '#c9b48a', 4, 0.0015));
    head.add(ball(0.0025, K.night, s * 0.008, 0.004, 0.016, FLAT, 4, 3));
  }
  head.add(cone(0.004, 0.014, 4, d, 0, -0.018, 0.018, { r: [Math.PI, 0, 0], noCast: true }));
  body.add(head, box(0.006, 0.014, 0.006, c, 0, by + 0.018, -0.042, { r: [-0.6, 0, 0], noCast: true }));
  if (pose === 'up') {
    // Reared up, the front hooves on the rail, the head turned down to the hand that feeds it.
    body.position.set(0, 0.017, 0);
    body.rotation.x = -0.7;
    head.rotation.x = 0.7;
  }
  g.add(body);
  g.rotation.y = turn;
  g.scale.setScalar(k);
  return g;
}

/**
 * The city farm in the corner: a paddock fenced in timber with goats in every mood (the king of
 * the mound, one up on the rail being fed by a child, one asleep, one at the hay), a pig at ease in
 * its mud, two hens, a red barn with hay in its loft door and a cockerel on the vane, and the
 * farmer with her barrow.
 */
export function sqCityFarm() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.6;
  const D = 0.44;
  // Fence: three sides of rails, and the gate side with the gate swung open.
  const fence = (len, x, z, ry) => {
    const f = group(x, 0, z, ...railing(len, 0.05, K.woodDark, { pitch: 0.07, bar: 0.007 }));
    f.add(box(len, 0.006, 0.005, K.woodDark, 0, 0.026, 0, FLAT));
    f.rotation.y = ry;
    add(f);
  };
  fence(W, 0, -D / 2, 0);
  fence(D, -W / 2, 0, RIGHT);
  fence(D, W / 2, 0, RIGHT);
  fence(W - 0.12, 0.06, D / 2, 0);
  const gate = group(-W / 2 + 0.002, 0, D / 2, ...railing(0.1, 0.05, K.wood, { pitch: 0.033, bar: 0.006, x: 0.05 }));
  gate.rotation.y = 0.9;
  add(gate);
  // Mud for the pig, straw by the barn.
  add(P(G.cyl(0.08, 0.08, 0.004, 9), '#9a6a45', 0.17, 0.002, 0.1, { s: [1, 1, 0.7], noCast: true }), P(G.cyl(0.07, 0.07, 0.004, 8), '#f0cf6a', -0.18, 0.002, -0.08, { s: [1, 1, 0.8], noCast: true }));
  // The barn.
  const barn = group(-0.19, 0, -0.13);
  barn.add(box(0.16, 0.1, 0.12, K.red, 0, 0.05, 0), P(ridgeRoof(0.18, 0.13, 0.06), K.slate, 0, 0.1, 0, { r: [0, RIGHT, 0] }));
  barn.add(box(0.05, 0.07, 0.004, K.redDark, 0.03, 0.035, 0.061), strut([0.006, 0.002, 0.064], [0.054, 0.068, 0.064], 0.004, K.white), strut([0.054, 0.002, 0.064], [0.006, 0.068, 0.064], 0.004, K.white));
  barn.add(box(0.054, 0.004, 0.004, K.white, 0.03, 0.071, 0.064, FLAT), box(0.03, 0.026, 0.004, K.night, -0.04, 0.12, 0.061, FLAT));
  for (const [dx, dy] of [[-0.05, 0.11], [-0.04, 0.108], [-0.03, 0.112]]) add(box(0.004, 0.02, 0.004, K.hay, -0.19 + dx, dy, -0.13 + 0.066, { r: [0.6 + dx * 9, 0, dx * 10], noCast: true }));
  barn.add(cyl(0.002, 0.002, 0.05, 3, K.iron, 0.06, 0.17, 0, FLAT));
  const rooster = group(0.06, 0.196, 0);
  rooster.add(box(0.02, 0.012, 0.004, K.night, 0, 0, 0, FLAT), box(0.004, 0.016, 0.004, K.night, -0.012, 0.006, 0, { r: [0, 0, 0.5], noCast: true }), box(0.006, 0.006, 0.004, K.red, 0.008, 0.009, 0, FLAT));
  barn.add(rooster, box(0.028, 0.002, 0.002, K.iron, 0.06, 0.186, 0, FLAT), box(0.002, 0.002, 0.028, K.iron, 0.06, 0.186, 0, FLAT));
  add(barn);
  // The mound, a cable drum for a table, the hay rack and the trough.
  add(P(turned([[0, 0], [0.09, 0], [0.07, 0.022], [0.04, 0.042], [0, 0.05]], 9), '#7fd068', 0.1, 0, -0.1), P(G.dod(0.016), K.rock, 0.12, 0.03, -0.07));
  add(cyl(0.035, 0.035, 0.008, 9, K.wood, 0.22, 0.004, -0.14), cyl(0.016, 0.016, 0.03, 8, K.woodDark, 0.22, 0.023, -0.14), cyl(0.035, 0.035, 0.008, 9, K.wood, 0.22, 0.042, -0.14));
  add(box(0.08, 0.05, 0.03, K.woodDark, -0.04, 0.045, -0.19), box(0.074, 0.02, 0.024, K.hay, -0.04, 0.066, -0.19));
  for (let k = 0; k < 5; k++) add(box(0.003, 0.05, 0.003, K.wood, -0.072 + k * 0.016, 0.045, -0.174, FLAT));
  add(box(0.012, 0.06, 0.012, K.woodDark, -0.08, 0.03, -0.19), box(0.012, 0.06, 0.012, K.woodDark, 0, 0.03, -0.19));
  add(box(0.07, 0.022, 0.026, K.steelDark, 0.02, 0.011, 0.06), box(0.062, 0.003, 0.018, K.water, 0.02, 0.021, 0.06, FLAT));
  add(cyl(0.03, 0.03, 0.05, 10, K.hay, -0.08, 0.03, 0.12, { r: [RIGHT, 0, 0.3] }), P(G.tor(0.024, 0.002, 3, 10), '#d9b04a', -0.08, 0.03, 0.12, { r: [0, 0.3 + RIGHT, 0], noCast: true }));
  // The goats.
  add(goat('white', 0.1, -0.1, 0.8, { y: 0.05 }));
  add(goat('brown', 0.0, 0.185, 0.0, { pose: 'up' }));
  add(goat('black', -0.17, 0.02, 2.3, { pose: 'lie' }));
  add(goat('gold', -0.04, -0.15, Math.PI, { k: 0.9 }));
  add(goat('white', 0.23, -0.1, -2.2, { y: 0.046, k: 0.55 }));
  // The pig in its mud.
  const pig = group(0.17, 0, 0.1);
  pig.add(P(G.sph(1, 7, 5), '#ffb3c1', 0, 0.022, 0, { s: [0.03, 0.022, 0.044] }), cyl(0.011, 0.012, 0.012, 7, '#ff9ab0', 0, 0.026, 0.046, { r: [RIGHT, 0, 0] }));
  for (const s of [-1, 1]) pig.add(cone(0.008, 0.014, 3, '#ff9ab0', s * 0.014, 0.044, 0.03, { r: [0.5, 0, s * 0.4] }), box(0.01, 0.01, 0.024, '#ffb3c1', s * 0.03, 0.006, s * 0.01, { r: [0, 0, s * 1.2] }));
  pig.add(P(G.tor(0.006, 0.0018, 3, 8), '#ff9ab0', 0, 0.03, -0.046, FLAT), box(0.014, 0.004, 0.004, K.night, 0, 0.034, 0.042, FLAT));
  pig.rotation.set(0, -0.6, 0.5);
  add(pig);
  // Two hens.
  [[-0.24, 0.06, 0.5, K.white], [-0.2, 0.15, -1.2, '#b9673a']].forEach(([x, z, a, c]) => {
    const h = group(x, 0, z, P(G.sph(1, 6, 4), c, 0, 0.018, 0, { s: [0.012, 0.012, 0.017], r: [0.4, 0, 0] }), ball(0.008, c, 0, 0.024, 0.014), box(0.003, 0.006, 0.006, K.red, 0, 0.033, 0.014, FLAT), box(0.004, 0.004, 0.006, K.yellow, 0, 0.022, 0.024, FLAT), box(0.008, 0.012, 0.004, c, 0, 0.028, -0.016, { r: [-0.5, 0, 0], noCast: true }));
    h.rotation.y = a;
    add(h);
  });
  // Outside the fence: the child with a handful of feed, the farmer with her barrow.
  add(peg(K.yellow, 0.0, D / 2 + 0.06, { turn: Math.PI, s: 0.62, head: SKIN[1], hat: K.red, extra: [box(0.008, 0.008, 0.05, K.yellow, 0.02, 0.085, 0.03, FLAT)] }));
  add(peg('#2f6fd0', -0.3, D / 2 + 0.1, { turn: 2.5, head: SKIN[0], extra: [cyl(0.034, 0.034, 0.008, 8, '#f0cf6a', 0, 0.155, 0, FLAT), cyl(0.002, 0.002, 0.16, 4, K.woodDark, 0.03, 0.08, 0.01, FLAT), ...[-1, 0, 1].map((t) => box(0.002, 0.02, 0.002, K.steelDark, 0.03 + t * 0.006, 0.168, 0.01, FLAT))] }));
  const barrow = group(-0.22, 0, D / 2 + 0.12);
  barrow.add(P(frustum(0.05, 0.07, 0.07, 0.09, 0.03), '#2f8f66', 0, 0.02, 0), box(0.06, 0.012, 0.08, K.hay, 0, 0.052, 0), cyl(0.012, 0.012, 0.008, 8, K.night, 0, 0.012, 0.05, { r: [0, 0, RIGHT] }));
  for (const s of [-1, 1]) barrow.add(box(0.004, 0.004, 0.08, K.woodDark, s * 0.024, 0.03, -0.05, { r: [-0.3, 0, 0], noCast: true }));
  barrow.rotation.y = 0.6;
  add(barrow);
  return g;
}

// ---------------------------------------------------------------- Elephant & Castle

/**
 * The emblem of the place on its pedestal: an elephant, trunk raised, with a castle on its back
 * over a red saddle cloth with a gold fringe; a pennant on the castle, a sparrow on the tusk.
 * Flower beds at the pedestal's foot. Front toward +z.
 */
export function sqElephant() {
  const g = group();
  const add = (...m) => g.add(...m);
  const E = '#a7a9c4';
  const ED = '#878aa8';
  const EL = '#c3c5da';
  // The pedestal.
  add(box(0.24, 0.024, 0.3, K.stoneDark, 0, 0.012, 0), box(0.21, 0.016, 0.27, K.stoneShade, 0, 0.032, 0));
  add(box(0.18, 0.16, 0.24, K.cream, 0, 0.12, 0), box(0.14, 0.11, 0.004, '#2f6f5a', 0, 0.12, 0.121, FLAT), box(0.004, 0.11, 0.2, '#2f6f5a', 0.091, 0.12, 0, FLAT), box(0.004, 0.11, 0.2, '#2f6f5a', -0.091, 0.12, 0, FLAT));
  add(P(G.tor(0.024, 0.004, 3, 12), gold(), 0, 0.12, 0.124, FLAT));
  add(...cornice(0.18, 0.24, 0.2, K.stoneShade, { steps: 2, out: 0.012 }), box(0.19, 0.01, 0.25, K.cream, 0, 0.227, 0));
  for (const [x, c] of [[-0.06, K.red], [0, K.yellow], [0.06, K.pink]]) {
    add(box(0.05, 0.018, 0.03, '#7c4a2e', x, 0.009, 0.17));
    for (const dx of [-0.014, 0, 0.014]) add(ball(0.009, dx ? c : K.white, x + dx, 0.022, 0.17, FLAT, 5, 3), ball(0.007, K.leaf, x + dx + 0.006, 0.018, 0.176, FLAT, 4, 3));
  }
  const Y = 0.232;
  // Legs, standing square; toenails.
  for (const [x, z] of [[-0.03, 0.05], [0.03, 0.05], [-0.03, -0.05], [0.03, -0.05]]) {
    add(cyl(0.016, 0.019, 0.06, 7, E, x, Y + 0.03, z));
    for (const a of [-0.5, 0, 0.5]) add(ball(0.004, EL, x + Math.sin(a) * 0.018, Y + 0.004, z + Math.cos(a) * 0.018, FLAT, 4, 3));
  }
  // Body, head, the great ears, tusks, the trunk raised in a curl, the tail with its tuft.
  add(P(G.sph(1, 9, 7), E, 0, Y + 0.09, 0, { s: [0.05, 0.048, 0.08] }));
  add(P(G.sph(1, 8, 6), E, 0, Y + 0.115, 0.078, { s: [0.036, 0.04, 0.034] }));
  for (const s of [-1, 1]) {
    add(P(G.cyl(0.034, 0.034, 0.006, 8), ED, s * 0.04, Y + 0.112, 0.064, { r: [0, s * 0.5, RIGHT], s: [1, 1, 1.2] }));
    add(ball(0.0045, K.night, s * 0.022, Y + 0.124, 0.104, FLAT, 4, 3));
    add(rod([s * 0.016, Y + 0.088, 0.1], [s * 0.02, Y + 0.084, 0.136], 0.005, K.white, 5, 0.002));
  }
  add(P(bar([[0, Y + 0.1, 0.106], [0, Y + 0.07, 0.128], [0, Y + 0.08, 0.152], [0, Y + 0.12, 0.162], [0, Y + 0.155, 0.156], [0, Y + 0.168, 0.14]], 0.011, { sides: 6, seg: 14 }), E, 0, 0, 0));
  add(cyl(0.008, 0.009, 0.006, 6, ED, 0, Y + 0.17, 0.137, { r: [-0.9, 0, 0] }));
  add(rod([0, Y + 0.1, -0.078], [0, Y + 0.05, -0.092], 0.003, ED, 4), cone(0.006, 0.014, 5, K.night, 0, Y + 0.044, -0.094, { r: [Math.PI, 0, 0] }));
  // The saddle cloth and its fringe.
  add(box(0.108, 0.008, 0.09, K.red, 0, Y + 0.136, -0.004), box(0.112, 0.006, 0.094, K.redDark, 0, Y + 0.13, -0.004, FLAT));
  for (const s of [-1, 1]) {
    add(box(0.006, 0.05, 0.08, K.red, s * 0.052, Y + 0.11, -0.004, { r: [0, 0, s * 0.15] }));
    add(box(0.006, 0.008, 0.08, gold(), s * 0.056, Y + 0.084, -0.004, { r: [0, 0, s * 0.15], noCast: true }));
  }
  // The castle: a tower of gold stone with merlons, arrow slits and a pennant.
  const C0 = Y + 0.14;
  add(box(0.07, 0.07, 0.07, K.yellow, 0, C0 + 0.035, -0.004), box(0.078, 0.008, 0.078, '#e0a92a', 0, C0 + 0.074, -0.004));
  for (let i = 0; i < 4; i++) {
    for (const t of [-1, 0, 1]) {
      const a = (i * Math.PI) / 2;
      const ox = Math.sin(a) * 0.034 + Math.cos(a) * t * 0.026;
      const oz = Math.cos(a) * 0.034 - Math.sin(a) * t * 0.026;
      add(box(0.014, 0.016, 0.014, K.yellow, ox, C0 + 0.086, -0.004 + oz));
    }
    add(spoke((i * Math.PI) / 2, box(0.008, 0.024, 0.003, K.night, 0, C0 + 0.04, 0.032, FLAT)));
  }
  add(box(0.024, 0.032, 0.004, K.redDark, 0, C0 + 0.016, 0.0325, FLAT), cyl(0.012, 0.012, 0.004, 8, K.redDark, 0, C0 + 0.032, 0.0325, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.0018, 0.0018, 0.07, 4, K.iron, 0, C0 + 0.13, -0.004, FLAT), P(G.cone(0.014, 0.045, 3), K.red, 0.024, C0 + 0.152, -0.004, { r: [0, 0, -RIGHT], s: [1, 1, 0.12], noCast: true }));
  // A sparrow on the tusk.
  add(P(G.sph(1, 5, 4), '#a8734c', 0.022, Y + 0.094, 0.13, { s: [0.006, 0.006, 0.009] }), ball(0.004, '#855638', 0.022, Y + 0.101, 0.135, FLAT, 4, 3));
  return g;
}

/**
 * The polished steel box in the middle of the roundabout (a memorial to a scientist born nearby):
 * a big shining cube of panels in two tones of steel, louvred at the top, on a dark plinth in a
 * ring of lawn. Somebody is taking their own picture in it; a boy rides a scooter round it.
 */
export function sqFaradayBox() {
  const g = group();
  const add = (...m) => g.add(...m);
  const S1 = '#eef2f7';
  const S2 = '#c9d1de';
  const S3 = '#aab5c7';
  const W = 0.24;
  const H = 0.2;
  add(box(W + 0.06, 0.016, W + 0.06, '#5a6070', 0, 0.008, 0), box(W + 0.03, 0.008, W + 0.03, '#7a8090', 0, 0.02, 0));
  add(box(W, H, W, S2, 0, 0.024 + H / 2, 0));
  // The panels of every side: a grid, alternate panels standing out a touch; one shows the sky.
  for (let side = 0; side < 4; side++) {
    const parts = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        const tone = side === 0 && r === 1 && c === 2 ? '#bfe6f7' : (r + c + side) % 2 ? S1 : S3;
        parts.push(box(W / 4 - 0.006, (H - 0.04) / 3 - 0.006, 0.004, tone, -W / 2 + (c + 0.5) * (W / 4), 0.024 + 0.008 + (r + 0.5) * ((H - 0.04) / 3), W / 2 + 0.002, FLAT));
      }
    }
    for (let k = 0; k < 6; k++) parts.push(box(W - 0.02, 0.003, 0.006, S3, 0, 0.024 + H - 0.028 + k * 0.0045, W / 2 + 0.002, { r: [0.6, 0, 0], noCast: true }));
    add(spoke((side * Math.PI) / 2, ...parts));
  }
  add(box(W + 0.012, 0.01, W + 0.012, S1, 0, 0.024 + H + 0.005, 0), box(W - 0.04, 0.012, W - 0.04, S3, 0, 0.024 + H + 0.016, 0));
  // Somebody taking their own picture in the shine of it, and a boy on a scooter.
  add(peg(K.pink, 0.04, W / 2 + 0.11, { turn: Math.PI, head: SKIN[1], extra: [box(0.008, 0.06, 0.008, K.pink, 0.02, 0.1, -0.02, { r: [-0.8, 0, 0] }), box(0.014, 0.022, 0.004, K.night, 0.02, 0.13, -0.05, FLAT)] }));
  const kid = peg(K.blue, -0.17, 0.1, { turn: 0.3, s: 0.6, lean: 0.15, head: SKIN[2], hat: K.red, extra: [
    box(0.016, 0.006, 0.08, K.steelDark, 0, 0.004, 0.0), cyl(0.008, 0.008, 0.008, 6, K.night, 0, 0.008, 0.035, { r: [0, 0, RIGHT] }), cyl(0.008, 0.008, 0.008, 6, K.night, 0, 0.008, -0.035, { r: [0, 0, RIGHT] }),
    cyl(0.003, 0.003, 0.12, 4, K.steelDark, 0, 0.065, 0.035, FLAT), box(0.05, 0.005, 0.005, K.night, 0, 0.124, 0.035, FLAT)] });
  kid.position.y = 0.01;
  add(kid);
  return g;
}

/**
 * The tall tower of the Elephant: an oval shaft in stripes of dark glass and white, cut off at the
 * top by a slanting blade with three round holes through it, a wind turbine turning in each. A
 * podium of shops at its foot. About 1.3 tall.
 */
export function sqStrata() {
  const g = group();
  const add = (...m) => g.add(...m);
  const WH = '#f4f6fa';
  const DK = '#3b4766';
  const N = 20;
  const TOP = 0.98;
  const rings = [0, 0.3, 0.6, TOP].map((y) => ring(y, mm(0.105 - y * 0.012), mm(0.078 - y * 0.008), { p: 2.6, n: N }));
  add(P(skin('strataW', rings, (i) => i % 2 === 0), WH, 0, 0, 0));
  add(P(skin('strataD', rings.map((r) => r.map(([x, y, z]) => [x * 0.995, y, z * 0.995])), (i) => i % 2 === 1), DK, 0, 0, 0));
  for (let k = 1; k < 12; k++) add(P(G.cyl(1, 1, 0.004, N), '#d9dfea', 0, k * 0.08, 0, { s: [0.106 - k * 0.001, 1, 0.079 - k * 0.0007], noCast: true }));
  // The blade with its three wind tunnels.
  const BW = 0.2;
  const holes = [[0, 0.04, 0.07, 0, 2], [0, 0.13, 0.07, 0, 2], [0, 0.22, 0.066, 0, 2]].map(([x, y, w, t, k], i) => [mm(x + (i - 1) * 0.0), y, w, t, k]);
  add(P(pierced(BW, 0.27, 0.12, holes, [[BW / 2, 0.37], [-BW / 2, 0.29]]), WH, 0, TOP, -0.06));
  add(box(0.008, 0.29, 0.124, DK, -BW / 2 - 0.004, TOP + 0.145, 0), box(0.008, 0.37, 0.124, DK, BW / 2 + 0.004, TOP + 0.185, 0));
  [0.075, 0.165, 0.253].forEach((y, i) => {
    const cy = TOP + y;
    add(cyl(0.008, 0.008, 0.03, 8, K.steelDark, 0, cy, 0, { r: [RIGHT, 0, 0] }), cone(0.008, 0.014, 8, WH, 0, cy, 0.022, { r: [RIGHT, 0, 0] }));
    for (let b = 0; b < 5; b++) {
      const a = (b / 5) * TAU + i * 0.4;
      add(box(0.005, 0.03, 0.002, WH, Math.sin(a) * 0.017, cy + Math.cos(a) * 0.017, 0.012, { r: [0, 0.4, -a], noCast: true }));
    }
  });
  // The podium of shops.
  add(box(0.34, 0.07, 0.26, K.stoneShade, 0, 0.035, 0.04), box(0.32, 0.05, 0.004, lit('#ffe7b0', '#ffb347', 0.4), 0, 0.03, 0.172, FLAT), box(0.35, 0.008, 0.27, WH, 0, 0.074, 0.04));
  for (let k = 0; k < 6; k++) add(box(0.006, 0.06, 0.008, DK, -0.15 + k * 0.06, 0.03, 0.174, FLAT));
  [[-0.1, K.teal], [0.02, K.orange], [0.12, K.violet]].forEach(([x, c]) => add(...awning(0.06, 0.03, 3, c, K.white, { x, y: 0.064, z: 0.186, valance: 0.008 })));
  add(peg(K.yellow, -0.05, 0.23, { turn: 2.6, head: SKIN[2], extra: cup(-1) }), peg('#2f6fd0', 0.08, 0.24, { turn: -2.9, head: SKIN[0], extra: [box(0.026, 0.032, 0.012, '#ff8fb0', 0.034, 0.04, 0)] }));
  return g;
}

/**
 * A council tower block: concrete floors with balconies whose panels each household painted its
 * own colour, washing out on one, a satellite dish here and there, a mural at the foot, the plant
 * room on the roof. `seed` changes the height, the colours, who is out on a balcony.
 */
export function sqTowerBlock({ seed = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const floors = seed % 2 ? 13 : 10;
  const FH = 0.046;
  const W = seed % 2 ? 0.2 : 0.24;
  const D = 0.14;
  const C = seed % 2 ? '#e8e2d6' : '#efe3cc';
  const PAL = seed % 2 ? ['#3a6fd4', '#2fb8a8', '#7be0c0', '#9b7be0'] : ['#e85a3c', '#ffcb47', '#ff9a3c', '#ff8fb0'];
  const H = floors * FH + 0.05;
  add(box(W, H, D, C, 0, H / 2, 0));
  // The lobby, glass and a canopy.
  add(box(W * 0.5, 0.04, 0.004, lit('#e8f6ff', '#bfe6f7', 0.3), 0, 0.024, D / 2 + 0.001, FLAT), box(W * 0.6, 0.006, 0.03, K.steelDark, 0, 0.05, D / 2 + 0.014));
  for (let f = 0; f < floors; f++) {
    const y = 0.05 + f * FH;
    add(box(W + 0.006, 0.006, D + 0.006, '#d6cdbd', 0, y, 0, FLAT));
    for (let c = 0; c < 3; c++) {
      const x = (c - 1) * (W / 3);
      const panel = PAL[(f * 3 + c * 2 + seed) % PAL.length];
      add(box(W / 3 - 0.02, 0.028, 0.004, K.window, x, y + 0.02, D / 2 + 0.001, FLAT));
      add(box(W / 3 - 0.012, 0.018, 0.026, panel, x, y + 0.012, D / 2 + 0.014));
    }
    for (let c = 0; c < 2; c++) add(box(0.004, 0.026, 0.03, K.window, (c ? 1 : -1) * (W / 2 + 0.001), y + 0.02, (c - 0.5) * 0.06, FLAT));
    // The back: the access deck's rail, kitchen windows and front doors in turn.
    add(box(W, 0.012, 0.004, '#d6cdbd', 0, y + 0.01, -D / 2 - 0.006, FLAT));
    for (let c = 0; c < 4; c++) {
      const x = (c - 1.5) * (W / 4);
      add(box(c % 2 ? 0.014 : 0.03, c % 2 ? 0.032 : 0.018, 0.004, c % 2 ? PAL[(f + c + seed) % PAL.length] : K.window, x, y + (c % 2 ? 0.022 : 0.026), -D / 2 - 0.001, FLAT));
    }
  }
  add(box(0.03, H, 0.03, C, W / 2 - 0.02, H / 2, -D / 2 - 0.012), box(0.004, H - 0.04, 0.012, K.window, W / 2 - 0.02, H / 2, -D / 2 - 0.028, FLAT));
  // Life on the balconies.
  const R = (k) => (seed * 7 + k * 3) % floors;
  const wy = 0.05 + R(1) * FH;
  add(box(W / 3 - 0.02, 0.002, 0.002, K.white, -W / 3, wy + 0.042, D / 2 + 0.022, FLAT));
  [K.red, K.white, K.blue, K.yellow].forEach((c, i) => add(box(0.012, 0.016, 0.002, c, -W / 3 - 0.02 + i * 0.014, wy + 0.034, D / 2 + 0.022, FLAT)));
  const dy = 0.05 + R(2) * FH;
  add(P(G.dome(0.014, 7, 3), K.white, W / 3, dy + 0.034, D / 2 + 0.02, { r: [1.2, 0, 0], noCast: true }));
  const py = 0.05 + R(3) * FH + 0.018;
  add(box(0.014, 0.022, 0.012, K.pink, 0, py + 0.011, D / 2 + 0.016), ball(0.009, SKIN[seed % 3], 0, py + 0.03, D / 2 + 0.016, FLAT), box(0.004, 0.02, 0.004, K.pink, 0.01, py + 0.036, D / 2 + 0.018, { r: [0, 0, -0.4], noCast: true }));
  add(box(0.012, 0.012, 0.01, '#f08a3c', W / 3 - 0.03, 0.05 + R(4) * FH + 0.03, D / 2 + 0.016));
  // The roof: plant room, aerials, a gull.
  add(box(W + 0.01, 0.01, D + 0.01, '#d6cdbd', 0, H + 0.005, 0), box(W * 0.4, 0.05, D * 0.6, C, -W * 0.15, H + 0.035, 0), box(W * 0.42, 0.006, D * 0.62, '#d6cdbd', -W * 0.15, H + 0.062, 0));
  add(cyl(0.002, 0.002, 0.08, 3, K.iron, W * 0.3, H + 0.05, -0.02, FLAT), box(0.03, 0.002, 0.002, K.iron, W * 0.3, H + 0.08, -0.02, FLAT));
  add(P(G.sph(1, 5, 4), K.white, W * 0.2, H + 0.02, 0.03, { s: [0.009, 0.008, 0.016] }), box(0.034, 0.002, 0.01, '#c9d1de', W * 0.2, H + 0.026, 0.03, FLAT));
  // A mural on the end wall: hills, a sun, a bird, in flat colour.
  add(P(G.cyl(0.05, 0.05, 0.004, 10, Math.PI), '#2fb85a', -W / 2 - 0.002, 0.004, 0.0, { r: [0, 0, RIGHT], noCast: true }), ball(0.018, '#ffcb47', -W / 2 - 0.003, 0.09, -0.03, { s: [0.2, 1, 1], noCast: true }), box(0.004, 0.012, 0.03, '#3a6fd4', -W / 2 - 0.003, 0.11, 0.03, { r: [0.4, 0, 0], noCast: true }));
  return g;
}

/**
 * The street market: four stalls under awnings of four colours, each selling something of its
 * own: a pyramid of fruit, bolts of bright cloth, crates of records with a turntable going, and a
 * grill sending up smoke. The people in between, one with a dog that has its eye on the grill.
 */
export function sqMarket() {
  const g = group();
  const add = (...m) => g.add(...m);
  const stall = (x, a, b, goods) => {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(cyl(0.003, 0.003, 0.12, 4, K.iron, x + sx * 0.058, 0.06, sz * 0.04, FLAT));
    add(box(0.12, 0.006, 0.08, K.wood, x, 0.05, 0), box(0.116, 0.044, 0.002, '#e8dcc4', x, 0.026, 0.04, FLAT));
    add(...awning(0.13, 0.1, 5, a, b, { x, y: 0.128, z: 0.004, tilt: 0.25, valance: 0.012 }));
    goods(x);
  };
  // Fruit and veg.
  stall(-0.3, '#2fb85a', K.white, (x) => {
    [['#ff9a3c', -0.035], [K.red, 0], ['#8fd04a', 0.035]].forEach(([c, dx]) => {
      for (const [ox, oy, oz] of [[-0.008, 0, -0.008], [0.008, 0, -0.008], [-0.008, 0, 0.008], [0.008, 0, 0.008], [0, 0.011, 0]]) add(ball(0.0085, c, x + dx + ox, 0.062 + oy, oz, FLAT, 5, 3));
    });
    add(box(0.02, 0.006, 0.012, K.yellow, x + 0.012, 0.058, 0.03, { r: [0, 0.3, 0.2] }), box(0.02, 0.006, 0.012, K.yellow, x + 0.016, 0.062, 0.028, { r: [0, -0.2, -0.1] }));
    add(peg(K.navy, x, -0.08, { head: SKIN[1], hat: K.white }));
  });
  // Cloth.
  stall(-0.1, K.violet, K.yellow, (x) => {
    ['#e23b2e', '#ffcb47', '#2fb8a8', '#ff8fb0', '#3a6fd4'].forEach((c, i) => add(cyl(0.008, 0.008, 0.05, 6, c, x - 0.04 + i * 0.02, 0.058, -0.012, { r: [RIGHT, 0, 0] })));
    add(box(0.05, 0.07, 0.002, '#ff9a3c', x - 0.03, 0.08, -0.04, FLAT), box(0.04, 0.06, 0.002, '#2fb85a', x + 0.025, 0.086, -0.04, FLAT));
    add(peg('#e23b2e', x + 0.02, -0.08, { head: SKIN[2], extra: [cone(0.03, 0.03, 6, '#ffcb47', 0, 0.16, 0, { r: [0, 0, 0] })] }));
  });
  // Records.
  stall(0.1, '#e23b2e', K.night, (x) => {
    for (const dx of [-0.03, 0.01]) {
      add(box(0.034, 0.02, 0.05, K.woodDark, x + dx, 0.063, 0.004));
      for (let k = 0; k < 4; k++) add(box(0.03, 0.026, 0.002, [K.pink, K.yellow, K.teal, K.white][(k + (dx > 0 ? 2 : 0)) % 4], x + dx, 0.068, -0.016 + k * 0.01, { r: [-0.25, 0, 0], noCast: true }));
    }
    add(box(0.03, 0.008, 0.03, K.night, x + 0.045, 0.057, 0.0), cyl(0.012, 0.012, 0.002, 10, '#1d1f2a', x + 0.045, 0.062, 0, FLAT), ball(0.003, K.red, x + 0.045, 0.063, 0, FLAT));
    add(peg(K.night, x, -0.08, { head: SKIN[0], extra: [P(G.tor(0.03, 0.004, 3, 8, Math.PI), K.red, 0, 0.122, 0, { r: [0, 0, 0], noCast: true })] }));
  });
  // The grill.
  stall(0.3, K.orange, '#fff6e4', (x) => {
    add(box(0.07, 0.01, 0.04, K.night, x, 0.058, 0), box(0.066, 0.004, 0.036, lit('#ff8a3c', '#ff5a1c', 0.9), x, 0.064, 0, FLAT));
    for (let k = 0; k < 4; k++) add(box(0.004, 0.004, 0.044, K.steelDark, x - 0.024 + k * 0.016, 0.068, 0, FLAT), ball(0.005, '#a8582a', x - 0.024 + k * 0.016, 0.071, -0.008, FLAT, 4, 3), ball(0.005, '#2fb85a', x - 0.024 + k * 0.016, 0.071, 0.006, FLAT, 4, 3));
    [[0, 0.1, 0.014], [0.012, 0.13, 0.011], [-0.008, 0.16, 0.009]].forEach(([dx, y, r]) => add(ball(r, '#f3eee8', x + dx, y + 0.06, -0.02, FLAT, 5, 4)));
    add(peg(K.white, x, -0.08, { head: SKIN[2], extra: [cyl(0.028, 0.028, 0.02, 8, K.white, 0, 0.16, 0, FLAT)] }));
  });
  // The shoppers, and the dog.
  add(peg(K.teal, -0.22, 0.12, { turn: Math.PI - 0.3, head: SKIN[0], extra: [box(0.026, 0.03, 0.012, '#f3eee2', 0.034, 0.03, 0)] }));
  add(peg('#9b7be0', 0.0, 0.11, { turn: Math.PI + 0.4, head: SKIN[1], s: 0.95 }));
  add(peg(K.yellow, 0.2, 0.13, { turn: Math.PI, head: SKIN[2], extra: cup(1) }));
  const dog = group(0.33, 0, 0.1);
  dog.add(P(G.sph(1, 6, 4), '#c98d5a', 0, 0.03, 0, { s: [0.014, 0.014, 0.026] }), ball(0.012, '#c98d5a', 0, 0.05, 0.026), box(0.008, 0.012, 0.012, '#6b4630', 0, 0.046, 0.04, FLAT));
  for (const [lx, lz] of [[-0.008, 0.014], [0.008, 0.014], [-0.008, -0.014], [0.008, -0.014]]) dog.add(box(0.006, 0.022, 0.006, '#c98d5a', lx, 0.011, lz));
  for (const s of [-1, 1]) dog.add(box(0.008, 0.014, 0.004, '#6b4630', s * 0.011, 0.054, 0.022, { r: [0, 0, s * 0.3], noCast: true }));
  dog.add(box(0.004, 0.016, 0.004, '#c98d5a', 0, 0.044, -0.026, { r: [-0.6, 0, 0], noCast: true }));
  dog.rotation.y = Math.PI + 0.2;
  add(dog);
  return g;
}

/**
 * The war museum in its park: a portico of six columns under a pediment, wings either side, a tall
 * drum and copper dome behind with its lantern, and on the lawn in front the two great naval guns
 * side by side, their barrels long enough to reach the gate. Front toward +z.
 */
export function sqWarMuseum() {
  const g = group();
  const add = (...m) => g.add(...m);
  const ST = '#f3e6cc';
  const SS = '#dcc9a6';
  const W = 0.78;
  // The wings and the centre block.
  add(box(W, 0.016, 0.3, SS, 0, 0.008, -0.12));
  add(P(pierced(W, 0.2, 0.012, openings(W, 12, 2, { y: 0.03, pitch: 0.09, wide: 0.028, tall: 0.04, kinds: [0, 1], margin: 0.04, skip: (c) => c === 5 || c === 6 })), ST, 0, 0.016, 0.0));
  add(box(W - 0.01, 0.19, 0.26, K.window, 0, 0.11, -0.13), box(W, 0.2, 0.25, ST, 0, 0.116, -0.14));
  add(...cornice(W, 0.27, 0.212, SS, { steps: 2, out: 0.01, z: -0.13 }), box(W + 0.02, 0.016, 0.29, ST, 0, 0.237, -0.13));
  add(...railing(W - 0.02, 0.02, ST, { pitch: 0.016, bar: 0.005, y: 0.244, z: 0.008 }));
  // The portico.
  const PW = 0.26;
  add(box(PW + 0.04, 0.02, 0.12, SS, 0, 0.026, 0.07), box(PW + 0.06, 0.012, 0.13, SS, 0, 0.01, 0.075));
  for (let i = 0; i < 6; i++) add(column(0.24, 0.011, ST, { x: -PW / 2 + (i * PW) / 5, y: 0.036, z: 0.1 }));
  add(box(PW + 0.03, 0.03, 0.11, ST, 0, 0.29, 0.07), ...dentils(PW + 0.02, 0.31, 0.126, SS, { pitch: 0.018 }));
  add(P(pierced(PW + 0.05, 0.016, 0.11, [], [[0, 0.09]]), ST, 0, 0.305, 0.015), P(pierced(PW + 0.01, 0.01, 0.004, [], [[0, 0.066]]), SS, 0, 0.318, 0.126));
  add(cyl(0.02, 0.02, 0.006, 10, gold(), 0, 0.35, 0.128, { r: [RIGHT, 0, 0] }));
  add(box(0.06, 0.12, 0.004, K.night, 0, 0.096, 0.012), P(G.cyl(0.03, 0.03, 0.004, 8, Math.PI), K.night, 0, 0.156, 0.012, { r: [RIGHT, 0, 0], noCast: true }));
  // The drum and the dome.
  const DZ = -0.12;
  add(cyl(0.11, 0.11, 0.1, 14, ST, 0, 0.29, DZ), cyl(0.118, 0.118, 0.012, 14, SS, 0, 0.346, DZ));
  const drum = group(0, 0, DZ);
  for (let i = 0; i < 14; i++) drum.add(spoke((i / 14) * TAU, column(0.09, 0.006, ST, { x: 0, y: 0.244, z: 0.116 }), box(0.018, 0.05, 0.004, K.window, 0, 0.29, 0.106, FLAT)).rotateY(TAU / 28));
  add(drum);
  add(P(turned([[0, 0], [0.112, 0], [0.108, 0.04], [0.09, 0.09], [0.06, 0.13], [0.02, 0.152], [0, 0.156]], 14), K.copper, 0, 0.352, DZ));
  for (let i = 0; i < 7; i++) add(group(0, 0, DZ, spoke((i / 7) * TAU, P(bar([[0, 0.352, 0.112], [0, 0.392, 0.108], [0, 0.442, 0.09], [0, 0.482, 0.06], [0, 0.504, 0.02]], 0.004, { sides: 3, seg: 8 }), K.copperDark, 0, 0, 0, FLAT))));
  add(cyl(0.02, 0.024, 0.05, 8, ST, 0, 0.53, DZ), P(G.dome(0.024, 8, 3), K.copper, 0, 0.555, DZ), cyl(0.003, 0.004, 0.04, 4, gold(), 0, 0.596, DZ), ball(0.008, gold(), 0, 0.62, DZ, FLAT));
  // The two guns on the lawn, side by side, the barrels reaching for the gate.
  for (const s of [-1, 1]) {
    const gun = group(s * 0.12, 0, 0.3);
    gun.add(box(0.1, 0.02, 0.08, '#7a8090', 0, 0.01, 0), box(0.08, 0.04, 0.06, '#8d93a8', 0, 0.04, -0.01));
    gun.add(P(G.cyl(0.02, 0.022, 0.05, 10), '#6f7690', 0, 0.06, -0.03, { r: [RIGHT, 0, 0] }));
    gun.add(P(turned([[0, 0], [0.019, 0], [0.018, 0.05], [0.015, 0.12], [0.013, 0.24], [0.015, 0.25], [0.012, 0.252], [0, 0.252]], 10), '#5f6a8a', 0, 0.06, -0.01, { r: [RIGHT - 0.05, 0, 0] }));
    gun.add(P(G.cyl(0.007, 0.007, 0.004, 8), K.night, 0, 0.073, 0.243, { r: [RIGHT - 0.05, 0, 0], noCast: true }));
    add(gun);
  }
  // A school party and its teacher going in.
  [[K.yellow, -0.03, 0.2, 0.6], [K.red, 0.0, 0.22, 0.6], ['#2fb85a', 0.03, 0.21, 0.6], [K.blue, 0.06, 0.23, 0.6], ['#5a4a3a', 0.04, 0.17, 1]].forEach(([c, x, z, k], i) => add(peg(c, x, z, { turn: Math.PI + (i - 2) * 0.1, s: k, head: SKIN[i % 3], hat: i === 4 ? null : K.navy })));
  return g;
}

// ---------------------------------------------------------------- The Square Mile

const GS = '#eeeadf'; // Guildhall stone, cooler than the West End's
const GSS = '#d4cfc2';
const GSD = '#b4ae9f';

/** A row of merlons along X, `len` long at height y, z. */
function battlements(len, y, z, c, { size = 0.014, x = 0 } = {}) {
  const n = Math.max(2, Math.round(len / (size * 2)));
  const out = [];
  for (let i = 0; i < n; i++) out.push(box(size, size, size, c, x - len / 2 + (i + 0.5) * (len / n), y + size / 2, z));
  return out;
}

/**
 * The Guildhall: the Gothic front with its tall porch between two octagonal turrets, pinnacles
 * along the battlements, traceried windows lit gold, and behind it the long slate roof of the Great
 * Hall with its little lantern. The City's flag over the porch; the beadle with his mace at the
 * door. Front toward +z.
 */
export function sqGuildhall() {
  const g = group();
  const add = (...m) => g.add(...m);
  const F = 0.08;
  // The hall behind: walls, a steep slate roof, its lantern.
  add(box(0.36, 0.3, 0.44, GSS, 0, 0.15, -0.2));
  add(P(ridgeRoof(0.38, 0.44, 0.16), K.slate, 0, 0.3, -0.2));
  add(cyl(0.022, 0.026, 0.05, 6, GS, 0, 0.47, -0.2), P(G.cone(0.03, 0.07, 6), K.copperDark, 0, 0.53, -0.2), ball(0.007, gold(), 0, 0.57, -0.2, FLAT));
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z = -0.36 + k * 0.1;
    add(P(pierced(0.06, 0.15, 0.006, [[0, 0.02, 0.03, 0.09, 1]]), GS, s * 0.183, 0.1, z, { r: [0, s * RIGHT, 0] }), box(0.004, 0.13, 0.04, K.window, s * 0.181, 0.18, z, FLAT));
  }
  // The wings either side of the porch.
  for (const s of [-1, 1]) {
    const x = s * 0.22;
    add(box(0.25, 0.26, 0.14, GS, x, 0.13, F - 0.07));
    add(box(0.23, 0.2, 0.004, lit('#ffe2a0', '#ffb347', 0.35), x, 0.13, F + 0.001));
    add(P(pierced(0.25, 0.25, 0.012, [[-0.07, 0.05, 0.05, 0.11, 1], [0, 0.05, 0.05, 0.11, 1], [0.07, 0.05, 0.05, 0.11, 1]]), GS, x, 0, F + 0.002));
    for (const dx of [-0.07, 0, 0.07]) add(box(0.004, 0.13, 0.004, GSD, x + dx, 0.12, F + 0.01, FLAT), box(0.05, 0.004, 0.004, GSD, x + dx, 0.15, F + 0.01, FLAT));
    add(box(0.26, 0.012, 0.15, GSS, x, 0.262, F - 0.07), ...battlements(0.25, 0.268, F + 0.004, GS));
    for (const dx of [-0.12, 0.12]) add(cyl(0.012, 0.014, 0.27, 6, GSS, x + dx, 0.135, F + 0.004), P(G.cone(0.014, 0.05, 6), GS, x + dx, 0.295, F + 0.004), ball(0.005, GS, x + dx, 0.322, F + 0.004, FLAT));
  }
  // The porch: higher, deeper, with its great arch and the tall window over it.
  add(box(0.2, 0.44, 0.16, GS, 0, 0.22, F - 0.06));
  add(box(0.09, 0.12, 0.004, K.night, 0, 0.06, F + 0.019), P(G.cyl(0.045, 0.045, 0.004, 10, Math.PI), K.night, 0, 0.12, F + 0.019, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(pierced(0.2, 0.44, 0.012, [[0, 0, 0.1, 0.12, 1], [0, 0.22, 0.08, 0.13, 1]]), GS, 0, 0, F + 0.02));
  add(box(0.076, 0.15, 0.004, lit('#ffe2a0', '#ffb347', 0.5), 0, 0.3, F + 0.019), box(0.004, 0.16, 0.004, GSD, 0, 0.29, F + 0.033, FLAT), box(0.08, 0.004, 0.004, GSD, 0, 0.3, F + 0.033, FLAT));
  add(P(G.tor(0.022, 0.003, 3, 10), GSD, 0, 0.385, F + 0.033, FLAT));
  add(box(0.21, 0.012, 0.17, GSS, 0, 0.44, F - 0.06), ...battlements(0.2, 0.446, F + 0.022, GS, { size: 0.016 }));
  // The two turrets, eight-sided, with their pinnacle caps.
  for (const s of [-1, 1]) {
    const x = s * 0.112;
    add(cyl(0.03, 0.032, 0.5, 8, GS, x, 0.25, F + 0.01), cyl(0.036, 0.034, 0.014, 8, GSS, x, 0.5, F + 0.01));
    for (let k = 0; k < 3; k++) add(box(0.008, 0.03, 0.004, K.night, x, 0.12 + k * 0.12, F + 0.042, FLAT));
    add(P(turned([[0, 0], [0.032, 0], [0.026, 0.02], [0.012, 0.09], [0.004, 0.13], [0, 0.14]], 8), GSS, x, 0.507, F + 0.01));
    for (let k = 1; k < 8; k += 2) add(cone(0.006, 0.03, 4, GS, x + Math.sin((k / 8) * TAU) * 0.03, 0.53, F + 0.01 + Math.cos((k / 8) * TAU) * 0.03));
    add(ball(0.007, gold(), x, 0.652, F + 0.01, FLAT));
  }
  // The flag of the City over the porch: white with its red cross.
  add(cyl(0.003, 0.003, 0.15, 4, K.iron, 0, 0.53, F - 0.06, FLAT));
  const flag = group(0.034, 0.58, F - 0.06);
  flag.add(box(0.064, 0.042, 0.003, K.white, 0, 0, 0), box(0.064, 0.01, 0.004, K.red, 0, 0, 0, FLAT), box(0.012, 0.042, 0.004, K.red, -0.008, 0, 0, FLAT));
  flag.rotation.y = -0.25;
  add(flag);
  // Steps, the beadle with his mace, a visitor with a guidebook.
  add(box(0.16, 0.008, 0.05, GSS, 0, 0.004, F + 0.045), box(0.13, 0.008, 0.03, GSS, 0, 0.012, F + 0.035));
  add(peg('#1d2a5a', 0.06, F + 0.065, { turn: 0.2, head: SKIN[0], extra: [...topHat(K.night, gold()), box(0.05, 0.05, 0.03, K.red, 0, 0.08, -0.008), cyl(0.004, 0.004, 0.09, 5, gold(), 0.03, 0.1, 0.02, FLAT), ball(0.01, gold(), 0.03, 0.15, 0.02, FLAT)] }));
  add(peg('#2fb8a8', -0.08, F + 0.12, { turn: Math.PI - 0.3, lean: -0.15, head: SKIN[2], extra: [box(0.03, 0.004, 0.02, K.yellow, 0, 0.09, 0.03, { r: [-0.6, 0, 0], noCast: true })] }));
  return g;
}

/**
 * A Wren steeple (Bow church): a plain square tower with a great round-arched door, the belfry
 * with its louvred arches, a round temple of columns, a smaller one on scrolled buttresses, an
 * obelisk spire, and on top the gilt dragon of the weathervane. The nave runs back from it.
 */
export function sqSteeple() {
  const g = group();
  const add = (...m) => g.add(...m);
  const T = 0.15;
  // The nave behind.
  add(box(0.2, 0.2, 0.3, GSS, 0, 0.1, -0.24), P(ridgeRoof(0.21, 0.3, 0.07), K.slate, 0, 0.2, -0.24));
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) add(P(G.cyl(0.018, 0.018, 0.004, 8, Math.PI), K.window, s * 0.101, 0.13, -0.33 + k * 0.09, { r: [0, 0, s * RIGHT], noCast: true }), box(0.004, 0.05, 0.036, K.window, s * 0.101, 0.1, -0.33 + k * 0.09, FLAT));
  // Eaves, a round-headed east window with tracery, a vestry door, buttress piers.
  for (const s of [-1, 1]) add(box(0.012, 0.012, 0.31, GSS, s * 0.102, 0.195, -0.24), box(0.012, 0.2, 0.016, GSS, s * 0.104, 0.1, -0.385), box(0.01, 0.012, 0.3, GSD, s * 0.102, 0.006, -0.24, FLAT));
  add(box(0.05, 0.08, 0.004, K.window, 0, 0.1, -0.3915, FLAT), P(G.cyl(0.025, 0.025, 0.004, 10, Math.PI), K.window, 0, 0.14, -0.3915, { r: [RIGHT, 0, 0], noCast: true }));
  add(box(0.004, 0.1, 0.006, GSS, 0, 0.11, -0.393, FLAT), box(0.05, 0.004, 0.006, GSS, 0, 0.115, -0.393, FLAT), P(G.tor(0.026, 0.004, 3, 12, Math.PI), GSS, 0, 0.14, -0.393, FLAT));
  add(box(0.03, 0.05, 0.004, K.woodDark, 0.102, 0.025, -0.15, { r: [0, RIGHT, 0], noCast: true }), box(0.006, 0.008, 0.04, GSS, 0.104, 0.054, -0.15, FLAT));
  // The clock on its bracket, hung out over the street the way Bow's is.
  add(box(0.03, 0.012, 0.012, K.iron, T / 2 + 0.015, 0.29, 0), box(0.004, 0.05, 0.05, K.navy, T / 2 + 0.03, 0.29, 0));
  for (const s of [-1, 1]) {
    add(P(G.cyl(0.02, 0.02, 0.004, 12), K.cream, T / 2 + 0.03 + s * 0.003, 0.29, 0, { r: [0, 0, RIGHT], noCast: true }), P(G.tor(0.02, 0.003, 3, 12), gold(), T / 2 + 0.03 + s * 0.005, 0.29, 0, { r: [0, RIGHT, 0], noCast: true }));
    add(box(0.002, 0.014, 0.003, K.night, T / 2 + 0.03 + s * 0.006, 0.296, 0, FLAT), box(0.002, 0.003, 0.011, K.night, T / 2 + 0.03 + s * 0.006, 0.29, s * 0.005, FLAT));
  }
  add(ball(0.007, gold(), T / 2 + 0.03, 0.322, 0, FLAT));
  // The tower.
  add(box(T, 0.36, T, GS, 0, 0.18, 0));
  add(box(T + 0.012, 0.014, T + 0.012, GSS, 0, 0.007, 0), box(T + 0.01, 0.01, T + 0.01, GSS, 0, 0.18, 0));
  add(box(0.05, 0.09, 0.004, K.night, 0, 0.045, T / 2 + 0.001), P(G.cyl(0.025, 0.025, 0.004, 8, Math.PI), K.night, 0, 0.09, T / 2 + 0.001, { r: [RIGHT, 0, 0], noCast: true }));
  add(P(pierced(0.08, 0.13, 0.008, [[0, 0, 0.05, 0.09, 1]]), GSS, 0, 0.005, T / 2), box(0.09, 0.012, 0.02, GSS, 0, 0.142, T / 2 + 0.006));
  for (let side = 0; side < 4; side++) {
    add(spoke((side * Math.PI) / 2,
      box(0.02, 0.04, 0.004, K.window, 0, 0.24, T / 2 + 0.001, FLAT),
      P(pierced(T, 0.11, 0.008, [[0, 0.016, 0.06, 0.06, 1]]), GS, 0, 0.36, T / 2 - 0.006),
      box(0.056, 0.09, 0.004, K.night, 0, 0.41, T / 2 - 0.008, FLAT),
      ...[0, 1, 2, 3].map((k) => box(0.056, 0.004, 0.01, GSD, 0, 0.39 + k * 0.018, T / 2 - 0.004, { r: [0.5, 0, 0], noCast: true })),
      column(0.11, 0.008, GS, { x: -0.06, y: 0.36, z: T / 2 + 0.006 }), column(0.11, 0.008, GS, { x: 0.06, y: 0.36, z: T / 2 + 0.006 })));
  }
  add(box(T + 0.02, 0.016, T + 0.02, GSS, 0, 0.478, 0), ...[0, 1, 2, 3].map((k) => spoke((k * Math.PI) / 2, ...railing(T + 0.01, 0.022, GS, { pitch: 0.014, bar: 0.005, y: 0.486, z: T / 2 + 0.004 }))));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(P(turned([[0, 0], [0.012, 0], [0.006, 0.01], [0.012, 0.024], [0.004, 0.036], [0, 0.04]], 6), GSS, x * (T / 2 + 0.004), 0.486, z * (T / 2 + 0.004)));
  // The round temple of columns.
  add(cyl(0.05, 0.05, 0.1, 10, GSS, 0, 0.536, 0));
  for (let k = 0; k < 10; k++) add(spoke((k / 10) * TAU, column(0.09, 0.006, GS, { x: 0, y: 0.486, z: 0.06 })));
  add(cyl(0.068, 0.068, 0.014, 10, GSS, 0, 0.583, 0));
  // Scroll buttresses up to the small temple.
  for (let k = 0; k < 8; k++) add(spoke((k / 8) * TAU + 0.2, P(bar([[0, 0.59, 0.06], [0, 0.61, 0.054], [0, 0.635, 0.036], [0, 0.66, 0.03]], 0.006, { sides: 4, seg: 6 }), GS, 0, 0, 0)));
  add(cyl(0.028, 0.034, 0.08, 8, GS, 0, 0.63, 0), cyl(0.036, 0.036, 0.01, 8, GSS, 0, 0.674, 0));
  for (let k = 0; k < 6; k++) add(spoke((k / 6) * TAU, column(0.05, 0.004, GS, { x: 0, y: 0.678, z: 0.03 })));
  add(cyl(0.022, 0.022, 0.05, 8, GSS, 0, 0.703, 0), cyl(0.038, 0.038, 0.008, 8, GSS, 0, 0.732, 0));
  // The obelisk spire and the dragon.
  add(P(frustum(0.034, 0.034, 0.008, 0.008, 0.2), GS, 0, 0.736, 0), ball(0.01, gold(), 0, 0.944, 0, FLAT), cyl(0.0015, 0.0015, 0.03, 3, K.iron, 0, 0.966, 0, FLAT));
  const dragon = group(0, 0.985, 0);
  dragon.add(P(G.sph(1, 6, 4), gold(), 0, 0, 0, { s: [0.024, 0.008, 0.007] }), cone(0.006, 0.026, 4, gold(), -0.034, 0.002, 0, { r: [0, 0, RIGHT] }), ball(0.007, gold(), 0.026, 0.008, 0, FLAT));
  dragon.add(cone(0.016, 0.026, 3, gold(), 0, 0.016, 0, { s: [1, 1, 0.2] }), box(0.008, 0.003, 0.003, K.red, 0.034, 0.006, 0, FLAT));
  add(dragon);
  return g;
}

/**
 * The old parish pump: a stone pillar with a bronze wolf's head for the spout, a lamp on top, a
 * trough at its foot where a dog is having a drink, and a bucket somebody left.
 */
export function sqPump() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(box(0.07, 0.012, 0.07, GSD, 0, 0.006, 0));
  add(P(frustum(0.05, 0.05, 0.04, 0.04, 0.15), GS, 0, 0.012, 0), box(0.054, 0.012, 0.054, GSS, 0, 0.168, 0), P(frustum(0.046, 0.046, 0.01, 0.01, 0.03), GSS, 0, 0.174, 0));
  add(box(0.03, 0.05, 0.004, GSS, 0, 0.09, 0.0235, FLAT));
  // The wolf's head and the spout, the handle at the side.
  add(P(G.sph(1, 6, 4), K.bronze, 0, 0.1, 0.03, { s: [0.012, 0.012, 0.014] }), cone(0.008, 0.018, 5, K.bronze, 0, 0.096, 0.046, { r: [RIGHT, 0, 0] }), cone(0.004, 0.008, 3, K.bronze, -0.006, 0.112, 0.03), cone(0.004, 0.008, 3, K.bronze, 0.006, 0.112, 0.03));
  add(cyl(0.003, 0.003, 0.03, 5, K.bronze, 0, 0.082, 0.05, FLAT), rod([0.024, 0.12, 0], [0.05, 0.09, 0.0], 0.004, K.iron, 4));
  // The lamp.
  add(cyl(0.004, 0.005, 0.05, 5, K.iron, 0, 0.228, 0), P(turned([[0, 0], [0.012, 0], [0.018, 0.024], [0.012, 0.03], [0.004, 0.04], [0, 0.042]], 6), K.iron, 0, 0.25, 0), cyl(0.011, 0.014, 0.022, 6, lit(), 0, 0.262, 0));
  // The trough, the dog, the bucket.
  add(box(0.08, 0.022, 0.04, GSS, 0, 0.011, 0.07), box(0.07, 0.003, 0.03, K.water, 0, 0.021, 0.07, FLAT));
  const dog = group(0.05, 0, 0.11);
  dog.add(P(G.sph(1, 6, 4), K.white, 0, 0.026, 0, { s: [0.012, 0.012, 0.022] }), ball(0.01, K.white, -0.016, 0.03, -0.012), box(0.008, 0.012, 0.006, K.woodDark, -0.022, 0.036, -0.004, FLAT), P(G.sph(1, 5, 4), K.woodDark, 0.004, 0.032, 0.004, { s: [0.008, 0.006, 0.01], noCast: true }));
  for (const [lx, lz] of [[-0.006, -0.012], [0.006, -0.012], [-0.006, 0.012], [0.006, 0.012]]) dog.add(box(0.005, 0.02, 0.005, K.white, lx, 0.01, lz));
  dog.add(box(0.004, 0.014, 0.004, K.white, 0, 0.038, 0.022, { r: [0.6, 0, 0], noCast: true }));
  dog.rotation.y = 0.8;
  add(dog, P(turned([[0, 0], [0.01, 0], [0.013, 0.022], [0, 0.022]], 7), K.steelDark, -0.05, 0, 0.06), P(G.tor(0.011, 0.0012, 3, 8, Math.PI), K.iron, -0.05, 0.022, 0.06, FLAT));
  return g;
}

/**
 * A livery company's hall: a Palladian front over a rusticated ground floor, gilded gates in
 * the railings, three heraldic banners on poles (a chevron, a cross, quarters), a cupola with a
 * gilded grasshopper turning on the vane. Front toward +z.
 */
export function sqLiveryHall() {
  const g = group();
  const add = (...m) => g.add(...m);
  const W = 0.4;
  const F = 0.08;
  const ST = '#f1e6cf';
  const SS = '#d9c8a6';
  add(box(W, 0.3, 0.22, ST, 0, 0.15, F - 0.11));
  // Ground floor in rusticated bands, the doorway in the middle.
  for (let k = 0; k < 5; k++) add(box(W + 0.008, 0.016, 0.006, k % 2 ? SS : ST, 0, 0.01 + k * 0.022, F + 0.002, FLAT));
  add(box(0.05, 0.08, 0.006, K.night, 0, 0.04, F + 0.005), P(G.cyl(0.025, 0.025, 0.006, 8, Math.PI), K.night, 0, 0.08, F + 0.005, { r: [RIGHT, 0, 0], noCast: true }), box(0.03, 0.03, 0.004, gold(), 0, 0.1, F + 0.009, FLAT));
  for (const x of [-0.13, -0.07, 0.07, 0.13]) add(box(0.03, 0.05, 0.004, K.window, x, 0.05, F + 0.006, FLAT));
  // The piano nobile: pilasters, tall windows with pediments, the big pediment.
  add(box(W + 0.012, 0.012, 0.012, SS, 0, 0.116, F + 0.004));
  for (const x of [-0.15, -0.075, 0, 0.075, 0.15]) {
    add(box(0.032, 0.09, 0.004, lit('#ffe2a0', '#ffb347', 0.4), x, 0.18, F + 0.001), box(0.038, 0.006, 0.012, SS, x, 0.124, F + 0.004));
    add(P(pierced(0.046, 0.012, 0.008, [], [[0, 0.026]]), SS, x, 0.228, F));
  }
  for (const x of [-0.19, -0.1125, -0.0375, 0.0375, 0.1125, 0.19]) add(box(0.012, 0.16, 0.008, SS, x, 0.2, F + 0.002));
  add(...cornice(W, 0.22, 0.28, SS, { steps: 2, out: 0.01, z: F - 0.11 }), P(pierced(W * 0.6, 0.01, 0.03, [], [[0, 0.07]]), ST, 0, 0.3, F - 0.025), P(G.tor(0.016, 0.004, 3, 10), gold(), 0, 0.33, F + 0.006, FLAT));
  // Sides and back are dressed too: band course, quoins, two floors of sashes, a back door.
  const BZ = F - 0.11;
  add(box(W + 0.01, 0.012, 0.232, SS, 0, 0.116, BZ));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0; k < 6; k++) {
    const y = 0.02 + k * 0.044;
    add(box(0.02 - (k % 2) * 0.008, 0.02, 0.006, SS, sx * (W / 2 - 0.006 + (k % 2) * 0.004), y, BZ + sz * 0.112, FLAT), box(0.006, 0.02, 0.02 - (k % 2) * 0.008, SS, sx * 0.202, y, BZ + sz * (0.106 - (k % 2) * 0.004), FLAT));
  }
  for (const s of [-1, 1]) for (const z of [-0.07, 0, 0.07]) {
    add(box(0.004, 0.044, 0.026, K.window, s * 0.2015, 0.056, BZ + z, FLAT));
    add(box(0.004, 0.07, 0.03, K.window, s * 0.2015, 0.185, BZ + z, FLAT), box(0.008, 0.005, 0.038, SS, s * 0.202, 0.148, BZ + z, FLAT), box(0.008, 0.008, 0.038, SS, s * 0.202, 0.226, BZ + z, FLAT));
  }
  for (const x of [-0.15, -0.075, 0.075, 0.15]) add(box(0.03, 0.044, 0.004, K.window, x, 0.056, BZ - 0.1115, FLAT));
  for (const x of [-0.15, -0.075, 0, 0.075, 0.15]) add(box(0.032, 0.07, 0.004, x === 0 ? lit('#ffe2a0', '#ffb347', 0.4) : K.window, x, 0.185, BZ - 0.1115, FLAT), box(0.04, 0.005, 0.008, SS, x, 0.148, BZ - 0.112, FLAT));
  add(box(0.036, 0.07, 0.004, K.woodDark, 0, 0.035, BZ - 0.1115, FLAT), box(0.05, 0.01, 0.014, SS, 0, 0.075, BZ - 0.114), box(0.06, 0.006, 0.03, GSD, 0, 0.003, BZ - 0.126, FLAT));
  // A lead flat behind a balustrade, chimney stacks at the ends.
  add(box(W - 0.03, 0.012, 0.19, '#8d9298', 0, 0.306, BZ, FLAT));
  for (const [len, x, z, ry] of [[W - 0.12, 0, BZ - 0.106, 0], [0.2, -W / 2 + 0.006, BZ, Math.PI / 2], [0.2, W / 2 - 0.006, BZ, Math.PI / 2]]) {
    const r = group(x, 0.302, z, ...railing(len, 0.024, ST, { pitch: 0.012, bar: 0.005 }));
    r.rotation.y = ry;
    add(r);
  }
  for (const s of [-1, 1]) add(box(0.05, 0.06, 0.03, ST, s * 0.15, 0.33, BZ - 0.07), box(0.056, 0.008, 0.036, SS, s * 0.15, 0.362, BZ - 0.07), cyl(0.006, 0.006, 0.02, 5, '#b4583a', s * 0.16, 0.374, BZ - 0.07), cyl(0.006, 0.006, 0.02, 5, '#b4583a', s * 0.14, 0.374, BZ - 0.07));
  // The cupola and its grasshopper.
  add(cyl(0.03, 0.03, 0.04, 8, ST, 0, 0.32, F - 0.12), cyl(0.034, 0.034, 0.006, 8, SS, 0, 0.342, F - 0.12), P(G.dome(0.032, 8, 3), K.copper, 0, 0.345, F - 0.12), cyl(0.002, 0.002, 0.05, 3, K.iron, 0, 0.395, F - 0.12, FLAT));
  const hop = group(0, 0.425, F - 0.12);
  hop.add(P(G.sph(1, 6, 4), gold(), 0, 0, 0, { s: [0.022, 0.007, 0.007] }), ball(0.006, gold(), 0.022, 0.002, 0, FLAT));
  for (const s of [-1, 1]) hop.add(rod([-0.004, 0.002, s * 0.004], [-0.018, 0.016, s * 0.008], 0.0022, gold(), 3), rod([-0.018, 0.016, s * 0.008], [-0.026, -0.004, s * 0.009], 0.0018, gold(), 3));
  hop.add(rod([0.026, 0.006, 0], [0.04, 0.018, 0.006], 0.001, gold(), 3), rod([0.026, 0.006, 0], [0.04, 0.018, -0.006], 0.001, gold(), 3));
  add(hop);
  // Three banners over the door, each of its own heraldry.
  [[-0.11, K.navy, 'chevron'], [0, K.red, 'cross'], [0.11, '#2f8f66', 'quarters']].forEach(([x, c, kind]) => {
    add(rod([x, 0.22, F + 0.004], [x, 0.25, F + 0.06], 0.003, gold(), 4));
    const b = group(x, 0.2, F + 0.06);
    b.add(box(0.036, 0.05, 0.003, c, 0, 0, 0), cone(0.018, 0.014, 3, c, 0, -0.031, 0, { r: [Math.PI, 0, 0], s: [1, 1, 0.1], noCast: true }));
    if (kind === 'chevron') b.add(box(0.026, 0.006, 0.004, gold(), -0.007, 0.0, 0.001, { r: [0, 0, 0.6], noCast: true }), box(0.026, 0.006, 0.004, gold(), 0.007, 0.0, 0.001, { r: [0, 0, -0.6], noCast: true }));
    else if (kind === 'cross') b.add(box(0.036, 0.008, 0.004, K.white, 0, 0.004, 0.001, FLAT), box(0.008, 0.05, 0.004, K.white, 0, 0, 0.001, FLAT));
    else b.add(box(0.018, 0.025, 0.004, K.yellow, -0.009, 0.0125, 0.001, FLAT), box(0.018, 0.025, 0.004, K.yellow, 0.009, -0.0125, 0.001, FLAT));
    add(b);
  });
  // Railings with gilded gates, and the company's man in a gown at them.
  for (const s of [-1, 1]) add(...railing(0.14, 0.05, K.iron, { pitch: 0.012, bar: 0.004, x: s * 0.13, z: F + 0.06 }));
  for (const s of [-1, 1]) {
    const gate = group(s * 0.06, 0, F + 0.06, ...railing(0.05, 0.06, gold(), { pitch: 0.01, bar: 0.004, x: -s * 0.025 }));
    gate.rotation.y = s * 0.9;
    add(gate, box(0.012, 0.07, 0.012, K.iron, s * 0.06, 0.035, F + 0.06), ball(0.008, gold(), s * 0.06, 0.076, F + 0.06, FLAT));
  }
  add(peg('#2a2140', 0.02, F + 0.03, { turn: 0.2, head: SKIN[0], extra: [P(G.cone(0.034, 0.1, 7), '#2a2140', 0, 0.05, -0.002), box(0.06, 0.01, 0.026, '#c9302c', 0, 0.094, 0, FLAT), cyl(0.03, 0.03, 0.01, 4, K.night, 0, 0.155, 0, { r: [0, Math.PI / 4, 0], noCast: true })] }));
  return g;
}

/**
 * A boundary dragon of the City: silver, wings up and ribbed in red, a red tongue, rearing on
 * its hind legs and holding the shield of the City (white, a red cross). kind 0 stands high on a
 * granite pedestal; kind 1 on a low cream plinth by the kerb, with a pigeon who does not care.
 */
/** A dragon's wing membrane on side s: scalloped between the ribs, from the shoulder out. */
function dragonWing(s) {
  return geo(`sqDragonWing|${s}`, () => {
    const E = [s * 0.03, 0.05, -0.012];
    const R = [0, 0, -0.002];
    const T = [[s * 0.06, 0.06, -0.022], [s * 0.058, 0.03, -0.022], [s * 0.046, 0.008, -0.02], [s * 0.012, -0.004, -0.006]];
    const toward = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const tris = [];
    for (let i = 0; i < T.length - 1; i++) {
      const m = toward(toward(T[i], T[i + 1], 0.5), E, 0.35);
      tris.push([E, T[i], m], [E, m, T[i + 1]]);
    }
    tris.push([R, E, T[T.length - 1]]);
    const pos = [];
    for (const [a, b, c] of tris) pos.push(...a, ...b, ...c, ...a, ...c, ...b);
    return solid(pos);
  });
}

export function sqDragon({ kind = 0 } = {}) {
  const g = group();
  const add = (...m) => g.add(...m);
  const S = '#dfe5ee';
  const SD = '#aab5c7';
  let Y;
  if (kind === 0) {
    add(box(0.12, 0.024, 0.12, '#8d8c9a', 0, 0.012, 0), box(0.09, 0.2, 0.09, '#a7a6b4', 0, 0.124, 0), box(0.1, 0.012, 0.1, '#8d8c9a', 0, 0.23, 0));
    add(box(0.06, 0.13, 0.004, '#8d8c9a', 0, 0.124, 0.046, FLAT), P(G.tor(0.018, 0.003, 3, 10), gold(), 0, 0.13, 0.049, FLAT));
    for (let k = 1; k < 4; k++) add(spoke((k * Math.PI) / 2, box(0.06, 0.13, 0.004, '#8d8c9a', 0, 0.124, 0.046, FLAT), box(0.03, 0.03, 0.004, '#b9b8c6', 0, 0.13, 0.049, { r: [0, 0, Math.PI / 4], noCast: true })));
    add(box(0.104, 0.008, 0.104, '#b9b8c6', 0, 0.034, 0), box(0.098, 0.008, 0.098, '#b9b8c6', 0, 0.22, 0));
    Y = 0.236;
  } else {
    add(box(0.09, 0.07, 0.07, K.cream, 0, 0.035, 0), box(0.1, 0.01, 0.08, K.stoneShade, 0, 0.075, 0), box(0.07, 0.03, 0.004, K.red, 0, 0.035, 0.036, FLAT));
    Y = 0.08;
  }
  const d = group(0, Y, 0);
  // Hind legs and the tail curled round behind.
  for (const s of [-1, 1]) d.add(rod([s * 0.012, 0.0, 0.004], [s * 0.014, 0.03, -0.006], 0.007, S, 5), box(0.014, 0.004, 0.018, SD, s * 0.012, 0.002, 0.008));
  d.add(P(bar([[0, 0.03, -0.012], [0, 0.012, -0.04], [0.02, 0.006, -0.05], [0.03, 0.02, -0.036]], 0.006, { sides: 5, seg: 10 }), S, 0, 0, 0), cone(0.008, 0.016, 3, K.red, 0.032, 0.03, -0.03, { r: [0, 0, -0.5], s: [1, 1, 0.3] }));
  // Body upright, chest, neck, head looking out with its jaws a little open.
  d.add(P(G.sph(1, 7, 5), S, 0, 0.055, 0, { s: [0.018, 0.034, 0.016], r: [0.15, 0, 0] }));
  d.add(rod([0, 0.08, 0.004], [0, 0.104, 0.014], 0.009, S, 5, 0.007));
  d.add(P(G.sph(1, 6, 4), S, 0, 0.112, 0.022, { s: [0.01, 0.009, 0.016] }), box(0.012, 0.004, 0.016, S, 0, 0.104, 0.032, { r: [0.3, 0, 0] }), box(0.004, 0.003, 0.014, K.red, 0, 0.106, 0.038, FLAT));
  for (const s of [-1, 1]) d.add(cone(0.003, 0.012, 3, SD, s * 0.005, 0.124, 0.014, { r: [-0.5, 0, s * 0.2] }), ball(0.0025, K.red, s * 0.006, 0.116, 0.03, FLAT, 4, 3));
  // The wings: a frame of ribs with red membranes, raised.
  for (const s of [-1, 1]) {
    const w = group(s * 0.012, 0.074, -0.01);
    w.add(rod([0, 0, 0], [s * 0.03, 0.05, -0.01], 0.003, S, 4), rod([s * 0.03, 0.05, -0.01], [s * 0.06, 0.06, -0.02], 0.0025, S, 4));
    for (const [tx, ty] of [[0.06, 0.06], [0.058, 0.03], [0.046, 0.008]]) w.add(rod([s * 0.03, 0.05, -0.01], [s * tx, ty, -0.02], 0.0018, S, 3));
    w.add(P(dragonWing(s), K.red, 0, 0, 0));
    d.add(w);
  }
  // The shield held up in front, and the forelegs holding it.
  d.add(P(G.cyl(0.026, 0.026, 0.004, 3), K.white, 0, 0.05, 0.03, { r: [RIGHT, 0, Math.PI], s: [1, 1, 1.25] }));
  d.add(P(G.cyl(0.028, 0.028, 0.003, 3), SD, 0, 0.05, 0.028, { r: [RIGHT, 0, Math.PI], s: [1, 1, 1.25] }));
  d.add(box(0.03, 0.006, 0.003, K.red, 0, 0.06, 0.0335, FLAT), box(0.006, 0.042, 0.003, K.red, 0, 0.052, 0.0335, FLAT));
  for (const s of [-1, 1]) d.add(rod([s * 0.014, 0.075, 0.008], [s * 0.02, 0.066, 0.032], 0.004, S, 4));
  add(d);
  if (kind === 1) add(...pigeon(0.032, -0.022, -0.8, { y: 0.08, k: 0.8 }));
  return g;
}

/**
 * People of the City going about it: a man with a briefcase and an umbrella, two with coffees in
 * conversation, a woman running late, a courier on a bicycle with a box on his back, a beggar's
 * dog asleep. Spread over about 0.4 x 0.3.
 */
export function sqCityFolk() {
  const g = group();
  const add = (...m) => g.add(...m);
  add(peg('#2f3a5a', -0.12, -0.06, { turn: 0.5, head: SKIN[0], extra: [...bowler(), ...brolly(K.night, { side: -1 }), ...caseOf(K.woodDark, 1)] }));
  add(peg('#5a6d8c', 0.0, 0.0, { turn: RIGHT, head: SKIN[1], extra: cup(1) }), peg('#7a3a4a', 0.06, 0.004, { turn: -RIGHT, head: SKIN[2], extra: cup(-1) }));
  add(peg('#1d1f2a', 0.14, -0.1, { turn: 2.6, lean: 0.16, head: SKIN[0], extra: [...brolly('#e23b2e', { side: 1, out: true }), box(0.02, 0.03, 0.012, K.red, -0.03, 0.04, 0)] }));
  // The courier.
  const bike = group(-0.06, 0, 0.12);
  for (const s of [-1, 1]) bike.add(P(G.tor(0.022, 0.003, 3, 12), K.night, s * 0.034, 0.024, 0, FLAT));
  bike.add(strut([-0.034, 0.024, 0], [0.0, 0.06, 0], 0.004, '#2fb85a'), strut([0.0, 0.06, 0], [0.034, 0.024, 0], 0.004, '#2fb85a'), strut([-0.034, 0.024, 0], [0.004, 0.026, 0], 0.004, '#2fb85a'), strut([0.03, 0.03, 0], [0.026, 0.076, 0], 0.003, K.iron), box(0.004, 0.003, 0.03, K.iron, 0.026, 0.076, 0, FLAT));
  const rider = group(-0.008, 0.05, 0);
  rider.add(P(G.cyl(0.016, 0.02, 0.05, 6), '#2fb85a', 0, 0.03, 0, { r: [0, 0, -0.7] }), ball(0.018, SKIN[1], 0.026, 0.066, 0), P(G.dome(0.02, 7, 3), K.yellow, 0.026, 0.074, 0, FLAT), box(0.034, 0.034, 0.03, '#2fb85a', -0.02, 0.062, 0, { r: [0, 0, -0.3] }), box(0.03, 0.006, 0.006, '#1d1f2a', 0.008, 0.004, 0.012, { r: [0, 0, -0.5], noCast: true }));
  bike.add(rider);
  bike.rotation.y = -0.3;
  add(bike);
  // A dog asleep on a blanket by the wall.
  add(box(0.06, 0.003, 0.04, '#c9302c', 0.14, 0.0015, 0.1, FLAT), P(G.sph(1, 6, 4), '#c98d5a', 0.14, 0.012, 0.1, { s: [0.022, 0.011, 0.014] }), ball(0.01, '#c98d5a', 0.122, 0.012, 0.112, FLAT), box(0.008, 0.004, 0.01, '#6b4630', 0.118, 0.02, 0.112, FLAT));
  return g;
}

// ---------------------------------------------------------------- small life for the open ground

/**
 * A pedal rickshaw of the West End, travelling toward +x: a pink hood trimmed with glowing strips
 * and a gold fringe, the rider bent over the bars, two visitors behind, one holding up a camera.
 */
export function sqRickshaw() {
  const g = group();
  const add = (...m) => g.add(...m);
  const PK = '#e2367a';
  const wheel = (x, z, r) => {
    add(P(G.tor(r, 0.0045, 4, 14), K.night, x, r, z), cyl(0.006, 0.006, 0.014, 6, K.steelDark, x, r, z, { r: [RIGHT, 0, 0], noCast: true }));
    for (let k = 0; k < 4; k++) add(box(0.0018, r * 1.9, 0.0018, K.steel, x, r, z, { r: [0, 0, (k * Math.PI) / 4], noCast: true }));
  };
  wheel(-0.05, -0.056, 0.027);
  wheel(-0.05, 0.056, 0.027);
  wheel(0.085, 0, 0.024);
  add(box(0.004, 0.004, 0.11, K.iron, -0.05, 0.027, 0, FLAT));
  // The carriage: tub, cushion, back, hood on struts.
  add(box(0.07, 0.036, 0.1, PK, -0.055, 0.058, 0), box(0.06, 0.012, 0.092, K.cream, -0.05, 0.082, 0), box(0.074, 0.004, 0.104, K.gold, -0.055, 0.04, 0, FLAT));
  add(box(0.008, 0.07, 0.1, PK, -0.088, 0.11, 0));
  add(box(0.08, 0.006, 0.112, PK, -0.06, 0.182, 0, { r: [0, 0, -0.12] }), box(0.006, 0.03, 0.112, PK, -0.097, 0.165, 0));
  for (const s of [-1, 1]) {
    add(rod([-0.02, 0.076, s * 0.05], [-0.024, 0.178, s * 0.054], 0.0025, K.steel, 4));
    add(box(0.08, 0.004, 0.004, screen('#7cf3ff'), -0.06, 0.177, s * 0.057, { r: [0, 0, -0.12], noCast: true }));
  }
  for (let k = 0; k < 6; k++) add(ball(0.004, gold(), -0.021, 0.183 - (k % 2) * 0.004, -0.05 + k * 0.02, FLAT, 4, 3));
  // The frame, the bars, the saddle, a pedal.
  add(rod([-0.02, 0.06, 0], [0.085, 0.024, 0], 0.004, K.steelDark, 4), rod([0.02, 0.095, 0], [0.04, 0.032, 0], 0.0035, K.steelDark, 4));
  add(rod([0.085, 0.024, 0], [0.072, 0.115, 0], 0.0035, K.steelDark, 4), rod([0.072, 0.115, -0.026], [0.072, 0.115, 0.026], 0.003, K.iron, 4));
  add(box(0.024, 0.007, 0.014, K.night, 0.02, 0.098, 0), cyl(0.01, 0.01, 0.004, 8, K.iron, 0.04, 0.032, 0.012, { r: [RIGHT, 0, 0], noCast: true }), box(0.012, 0.003, 0.008, K.night, 0.05, 0.024, 0.016, FLAT));
  add(box(0.008, 0.008, 0.008, lit('#fff4c0', '#ffe08a', 0.8), 0.078, 0.1, 0, FLAT));
  // The rider, leaning in, and the two behind.
  add(sit('#2f8f66', 0.016, 0.1, 0, { turn: RIGHT, drop: 0.05, head: SKIN[2], hat: K.night }));
  add(sit('#f2c14e', -0.05, 0.088, -0.026, { turn: RIGHT, drop: 0.04, head: SKIN[0], s: 0.9 }));
  add(sit('#3a6fd4', -0.05, 0.088, 0.026, { turn: RIGHT, drop: 0.04, head: SKIN[1], s: 0.9, extra: [box(0.022, 0.016, 0.012, K.night, 0, 0.07, 0.036), cyl(0.005, 0.005, 0.006, 6, K.glassDark, 0, 0.07, 0.044, { r: [RIGHT, 0, 0], noCast: true })] }));
  return g;
}

/**
 * A bus shelter, open toward +z: a dark frame, a glass back and end, a lit picture panel at the
 * other end (shapes only), a perch seat, the stop's flag on its pole, a bin; three people waiting,
 * one of them leaning out to see if the bus is coming.
 */
export function sqBusStop() {
  const g = group();
  const add = (...m) => g.add(...m);
  const FR = '#4a4f5e';
  const L = 0.3;
  for (const x of [-L / 2, L / 2]) for (const z of [-0.035, 0.03]) add(box(0.008, 0.2, 0.008, FR, x, 0.1, z));
  add(box(L + 0.02, 0.01, 0.09, FR, 0, 0.205, -0.002), box(L + 0.024, 0.006, 0.094, K.steelDark, 0, 0.213, -0.002, FLAT));
  add(box(L - 0.01, 0.15, 0.003, K.glass, 0, 0.115, -0.036), box(L - 0.01, 0.006, 0.006, FR, 0, 0.04, -0.036, FLAT), box(L - 0.01, 0.006, 0.006, FR, 0, 0.19, -0.036, FLAT));
  add(box(0.003, 0.15, 0.06, K.glass, -L / 2, 0.115, 0));
  // The lit panel: a hill, a sun and a sky, no words.
  add(box(0.012, 0.16, 0.07, FR, L / 2, 0.11, 0), box(0.014, 0.13, 0.056, screen('#9fe0ff'), L / 2, 0.11, 0, FLAT));
  for (const s of [-1, 1]) add(P(G.dome(0.03, 8, 3), screen('#5fcf6a'), L / 2 + s * 0.008, 0.05, 0.004, { s: [0.2, 1, 1.2], noCast: true }), ball(0.012, screen('#ffcb47'), L / 2 + s * 0.008, 0.14, -0.012, FLAT));
  // The perch, the pole, the bin.
  add(box(0.14, 0.008, 0.022, K.steelDark, -0.05, 0.07, -0.02), box(0.006, 0.07, 0.006, FR, -0.05, 0.035, -0.024, FLAT));
  add(cyl(0.0035, 0.0035, 0.26, 5, K.steelDark, L / 2 + 0.06, 0.13, 0.05), box(0.004, 0.04, 0.05, K.red, L / 2 + 0.06, 0.24, 0.05), box(0.005, 0.016, 0.03, K.white, L / 2 + 0.06, 0.24, 0.05, FLAT));
  add(box(0.01, 0.06, 0.03, K.white, L / 2 + 0.06, 0.12, 0.05), box(0.012, 0.05, 0.022, K.yellow, L / 2 + 0.06, 0.12, 0.05, FLAT));
  add(cyl(0.018, 0.016, 0.06, 8, K.night, -L / 2 - 0.035, 0.03, 0.03), cyl(0.02, 0.02, 0.008, 8, K.steelDark, -L / 2 - 0.035, 0.064, 0.03));
  // Waiting: a grandmother on the perch with her tartan trolley, a girl at her phone, a man leaning out.
  add(sit('#8a5a9e', -0.08, 0.072, -0.012, { head: SKIN[0], hat: '#c9302c', drop: 0.06, s: 0.95 }));
  add(box(0.03, 0.05, 0.02, '#c9302c', -0.03, 0.03, 0.02), box(0.032, 0.006, 0.022, '#2a6e3f', -0.03, 0.032, 0.02, FLAT), box(0.032, 0.006, 0.022, '#2a6e3f', -0.03, 0.048, 0.02, FLAT), cyl(0.008, 0.008, 0.024, 6, K.night, -0.03, 0.008, 0.032, { r: [0, 0, RIGHT], noCast: true }), rod([-0.03, 0.055, 0.02], [-0.03, 0.09, 0.006], 0.002, K.iron, 4));
  add(peg('#ff8fb0', 0.03, 0.01, { turn: 0.3, head: SKIN[1], extra: [box(0.012, 0.02, 0.003, screen('#bfe8ff'), 0.012, 0.1, 0.03, { r: [0.9, 0, 0], noCast: true }), box(0.032, 0.04, 0.02, '#3a6fd4', 0, 0.075, -0.026)] }));
  add(peg('#5b6b8c', 0.2, 0.07, { turn: RIGHT, lean: 0.12, head: SKIN[2], extra: [...caseOf(K.night)] }));
  return g;
}
