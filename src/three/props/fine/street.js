// Finer versions of props: see docs/modelling.md. Every export here is a prop builder; a kind
// built here takes the place of the builder of the same name in the older files.
//
// Street furniture, street people and boats: the small things that give a street or a quay a life
// of its own, so that a face need not repeat the same lamp and tree. Most take a `seed` (or a
// `kind`) and are never twice alike. Whatever moves is a plain function of env.t and env.since,
// and is either marked live or a fused figure; the rest merges into its tile.
import * as THREE from 'three';
import { G, P, group, geo, mat, glow, frustum, pierced, turned, squareDome, bar, slab, polySlab, railing } from '../../kit.js';
import { fuse, live, ghost, personParts, SKIN, dogParts, heartGeo, clamp01, smooth, hump } from '../act.js';

const RIGHT = Math.PI / 2;
const TAU = Math.PI * 2;
const FLAT = { noCast: true };
/** Sizes are snapped to the millimetre so that equal parts share one shape. */
const mm = (v) => Math.round(v * 1000) / 1000;
const box = (w, h, d, c, x = 0, y = 0, z = 0, o) => P(G.box(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, seg, c, x = 0, y = 0, z = 0, o) => P(G.cyl(rt, rb, h, seg), c, x, y, z, o);
const ball = (r, c, x = 0, y = 0, z = 0, o, w = 6, h = 4) => P(G.sph(r, w, h), c, x, y, z, o);

function rng(seed) {
  let a = (Math.imul((seed | 0) + 17, 2654435761) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (Q, list) => list[Math.min(list.length - 1, Math.floor(Q() * list.length))];
/** The list in an order of the seed's own. */
function dealt(Q, list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Q() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const K = {
  green: '#2f8f66', greenDark: '#1f6e4e', greenLight: '#5cc094',
  iron: '#4b3f52', night: '#3d2b35', cream: '#fff6e4', paper: '#fffaf0', stone: '#e9d6b0', stoneDark: '#cdb68c',
  red: '#e4483c', blue: '#3a6fd4', yellow: '#ffcb47', pink: '#ff8fb0', orange: '#ff9a3c', violet: '#9b7be0', teal: '#2fb8a8',
  leaf: '#3fb85a', wood: '#c9925e', woodDark: '#96603a', hull: '#fffaf0', deck: '#ecd2a0', pot: '#e8956a',
  pigeon: '#8d93a8', pigeonDark: '#5f6a8a',
};
const BRIGHT = [K.red, K.blue, K.yellow, K.pink, K.teal, K.orange, K.violet];
const COATS = ['#e4483c', '#3a6fd4', '#ffcb47', '#2fb85a', '#ff8fb0', '#7a5cc9', '#2fb8a8', '#f08a3c', '#27376b'];
const pane = () => mat('#bfe6f2', { emissive: '#7fd4e8', emissiveIntensity: 0.25 });
const gold = () => glow('#ffcb47', '#ffab00', 0.45);
const puff = () => mat('#ffffff', { transparent: true, opacity: 0.75, depthWrite: false });

// ---------------------------------------------------------------- shapes of our own

function solid(positions) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Every other gore of a parasol: the rim `r` out at y = 0, the tip at y = h. `odd` picks which
 * half, so that two of them in two colours make a striped canopy. Each gore is a closed wedge.
 */
function gores(r, h, n, odd, t = 0.004) {
  return geo(`gores|${r}|${h}|${n}|${odd}|${t}`, () => {
    const out = [];
    const tri = (a, b, c) => out.push(...a, ...b, ...c);
    for (let i = odd; i < n; i += 2) {
      const a0 = (i / n) * TAU;
      const a1 = ((i + 1) / n) * TAU;
      const p0 = [Math.sin(a0) * r, 0, Math.cos(a0) * r];
      const p1 = [Math.sin(a1) * r, 0, Math.cos(a1) * r];
      const q0 = [p0[0], -t, p0[2]];
      const q1 = [p1[0], -t, p1[2]];
      const top = [0, h, 0];
      const low = [0, h - t, 0];
      tri(top, p0, p1);
      tri(low, q1, q0);
      tri(p0, q0, q1);
      tri(p0, q1, p1);
      tri(top, low, q0);
      tri(top, q0, p0);
      tri(top, q1, low);
      tri(top, p1, q1);
    }
    return solid(out);
  });
}

/** A striped parasol canopy as two meshes, its rim at y = 0. */
const canopy = (r, h, n, a, b, x = 0, y = 0, z = 0) => [P(gores(r, h, n, 0), a, x, y, z), P(gores(r, h, n, 1), b, x, y, z)];

/** An outline of [x, z] points scaled about x = cx. */
const grow = (pts, kx, kz = kx, cx = 0) => pts.map(([x, z]) => [mm(cx + (x - cx) * kx), mm(z * kz)]);
/** Narrows a hull toward its keel: at y0 its outline is k of what it is from y1 up. */
function flare(g, [y0, y1, k, cx = 0]) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = k + (1 - k) * clamp01((p.getY(i) - y0) / (y1 - y0));
    p.setXYZ(i, cx + (p.getX(i) - cx) * s, p.getY(i), p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}
const hullSlab = (key, pts, y0, h, keel = null) => geo(`hull|${key}|${y0}|${h}|${keel}`, () => (keel ? flare(polySlab(pts, y0, h), keel) : polySlab(pts, y0, h)));

/** The ring between two outlines of [x, z] points, from y0 up by h: the sides of an open boat. */
function rimSlab(key, outer, inner, y0, h, keel = null) {
  return geo(`rim|${key}|${y0}|${h}|${keel}`, () => {
    const s = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z)));
    s.holes.push(new THREE.Path(inner.map(([x, z]) => new THREE.Vector2(x, -z))));
    return keel ? flare(slab(s, y0, h), keel) : slab(s, y0, h);
  });
}

/** A thin square bar from a to b, both [y, z], at a given x: the tubes of a bicycle, the legs of an easel. */
function strut(a, b, t, color, x = 0) {
  const dy = b[0] - a[0];
  const dz = b[1] - a[1];
  return P(G.box(t, mm(Math.hypot(dy, dz)), t), color, x, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { r: [Math.atan2(dz, dy), 0, 0], noCast: true });
}

/** A striped awning sloping down toward +z: `n` strips in two colours across `w`, with a valance. */
function awning(w, d, n, a, b, { x = 0, y = 0, z = 0, tilt = 0.28, valance = 0.014 } = {}) {
  const parts = [];
  const strip = mm(w / n);
  for (let i = 0; i < n; i++) {
    parts.push(box(strip, 0.006, d, i % 2 ? b : a, x + (i - (n - 1) / 2) * strip, y, z, { r: [tilt, 0, 0] }));
  }
  if (valance) {
    const fy = y - Math.sin(tilt) * d / 2 - valance / 2 + 0.002;
    const fz = z + Math.cos(tilt) * d / 2 - 0.002;
    for (let i = 0; i < n; i++) parts.push(box(strip, valance + (i % 2 ? 0 : 0.005), 0.004, i % 2 ? a : b, x + (i - (n - 1) / 2) * strip, fy - (i % 2 ? 0 : 0.0025), fz, FLAT));
  }
  return parts;
}

// ---------------------------------------------------------------- figures

/** A peg person sitting, facing +z, on a seat `y` high; the shins hang `drop` down from it. */
function sitParts(body, { head = SKIN[0], hat = null, legs = body, x = 0, y = 0, z = 0, drop = y } = {}) {
  const parts = [
    P(G.cyl(0.019, 0.026, 0.05, 6), body, x, y + 0.025, z),
    P(G.sph(0.03, 7, 5), head, x, y + 0.075, z),
    box(0.04, 0.02, 0.04, legs, x, y + 0.0105, z + 0.03),
  ];
  if (drop > 0.008) parts.push(box(0.036, mm(drop), 0.014, legs, x, y - drop / 2 + 0.001, z + 0.043));
  if (hat) parts.push(P(G.cyl(0.033, 0.033, 0.013, 7), hat, x, y + 0.105, z, FLAT));
  return parts;
}

/** A beret, or a boater, for the top of a head at x, y, z (y the crown of the head). */
const beret = (c, x, y, z) => [P(G.sph(1, 6, 3), c, x + 0.004, y - 0.004, z, { s: [0.035, 0.012, 0.033], noCast: true }), box(0.005, 0.008, 0.005, c, x, y + 0.009, z, FLAT)];
const boater = (c, band, x, y, z, k = 1) => [
  cyl(0.04 * k, 0.04 * k, 0.005 * k, 8, c, x, y - 0.006 * k, z, FLAT),
  cyl(0.024 * k, 0.025 * k, 0.016 * k, 7, c, x, y + 0.004 * k, z, FLAT),
  ...(band ? [cyl(0.0262 * k, 0.0262 * k, 0.006 * k, 7, band, x, y, z, FLAT)] : []),
];

/** A pigeon standing at x, z with its head toward `a` (0 is +z); `peck` puts its head down. */
function pigeonParts(x, z, a = 0, { y = 0, peck = false, body = K.pigeon, head = K.pigeonDark, k = 1 } = {}) {
  const s = Math.sin(a);
  const c = Math.cos(a);
  const at = (f) => [x + s * f * k, z + c * f * k];
  const [hx, hz] = at(peck ? 0.024 : 0.014);
  const [tx, tz] = at(-0.024);
  const [bx, bz] = at(peck ? 0.036 : 0.027);
  return [
    P(G.sph(1, 6, 4), body, x, y + 0.02 * k, z, { s: [0.016 * k, 0.015 * k, 0.025 * k], r: [peck ? 0.5 : -0.25, a, 0] }),
    P(G.sph(0.0105 * k, 6, 4), head, hx, y + (peck ? 0.016 : 0.04) * k, hz),
    box(0.012 * k, 0.005 * k, 0.02 * k, head, tx, y + (peck ? 0.03 : 0.018) * k, tz, { r: [peck ? 0.5 : -0.3, a, 0], noCast: true }),
    box(0.004 * k, 0.004 * k, 0.008 * k, K.orange, bx, y + (peck ? 0.009 : 0.038) * k, bz, { r: [peck ? 0.9 : 0, a, 0], noCast: true }),
  ];
}

/** A bicycle along Z, its front wheel toward +z, standing on y = 0. About 0.12 long, 0.08 high. */
function bikeParts(color, { basket = false, noFront = false } = {}) {
  const dark = K.night;
  const bb = [0.027, -0.004];
  const parts = [
    P(G.tor(0.021, 0.0035, 3, 8), dark, 0, 0.0245, -0.036, { r: [0, RIGHT, 0] }),
    strut(bb, [0.066, -0.016], 0.004, color),
    strut(bb, [0.062, 0.0245], 0.005, color),
    strut(bb, [0.0245, -0.036], 0.0035, color),
    strut([0.08, 0.02], [0.0245, 0.036], 0.004, color),
    box(0.012, 0.005, 0.022, dark, 0, 0.069, -0.018, FLAT),
    box(0.036, 0.004, 0.004, dark, 0, 0.081, 0.019, FLAT),
  ];
  if (!noFront) parts.push(P(G.tor(0.021, 0.0035, 3, 8), dark, 0, 0.0245, 0.036, { r: [0, RIGHT, 0] }));
  if (basket) {
    parts.push(box(0.026, 0.016, 0.018, K.wood, 0, 0.07, 0.034));
    parts.push(cyl(0.003, 0.003, 0.026, 4, '#e8b56a', 0.004, 0.084, 0.034, { r: [0.3, 0, 0.5], noCast: true }));
  }
  return parts;
}

// ---------------------------------------------------------------- boats

const TOUR_KEEL = [-0.012, 0.036, 0.84, 0.022];
const HULL_TOUR = [[-0.136, -0.03], [-0.128, -0.041], [0.05, -0.043], [0.11, -0.034], [0.15, -0.017], [0.18, 0], [0.15, 0.017], [0.11, 0.034], [0.05, 0.043], [-0.128, 0.041], [-0.136, 0.03]];

/**
 * A Seine excursion boat, bow toward local +X: a long white hull, a glazed saloon, an open top
 * deck with its rows of sightseers, the wheelhouse forward and a flag at the stern. It rides the
 * water as one figure.
 */
export function boat() {
  const g = group();
  const craft = fuse('tourBoat', () => {
    const p = [
      P(hullSlab('tourBand', grow(HULL_TOUR, 1.012, 1.045, 0.022), -0.012, 0.022, TOUR_KEEL), K.red),
      P(hullSlab('tour', HULL_TOUR, -0.01, 0.046, TOUR_KEEL), K.hull),
      P(hullSlab('tourDeck', grow(HULL_TOUR, 0.95, 0.88, 0.022), 0.036, 0.003), K.deck, 0, 0, 0, FLAT),
      // The saloon: glass, with the white of the window posts in front of it.
      box(0.176, 0.032, 0.054, pane(), -0.028, 0.055, 0),
      box(0.004, 0.034, 0.062, K.hull, -0.12, 0.056, 0),
      box(0.004, 0.034, 0.062, K.hull, 0.064, 0.056, 0),
      // The top deck, its rail, and the wheelhouse at the forward end of it.
      box(0.2, 0.005, 0.07, K.hull, -0.028, 0.0755, 0),
      box(0.19, 0.002, 0.058, K.deck, -0.028, 0.079, 0, FLAT),
      box(0.003, 0.003, 0.07, K.hull, -0.1265, 0.0925, 0, FLAT),
      box(0.03, 0.02, 0.04, pane(), 0.052, 0.09, 0),
      box(0.038, 0.004, 0.05, K.red, 0.052, 0.102, 0),
      P(G.tor(0.009, 0.003, 3, 8), K.red, 0.067, 0.056, 0, { r: [0, RIGHT, 0], noCast: true }),
      box(0.022, 0.008, 0.022, K.hull, 0.105, 0.043, 0),
      // The flag at the stern.
      cyl(0.002, 0.002, 0.064, 4, K.hull, -0.13, 0.071, 0, FLAT),
      box(0.011, 0.021, 0.003, K.blue, -0.1365, 0.092, 0, FLAT),
      box(0.011, 0.021, 0.003, K.hull, -0.1475, 0.092, 0, FLAT),
      box(0.011, 0.021, 0.003, K.red, -0.1585, 0.092, 0, FLAT),
    ];
    const windows = [0, 1, 2, 3, 4, 5].map((i) => [mm((i - 2.5) * 0.029), 0.008, 0.021, 0.019, 0]);
    p.push(P(pierced(0.184, 0.034, 0.004, windows), K.hull, -0.028, 0.039, 0.027));
    p.push(P(pierced(0.184, 0.034, 0.004, windows), K.hull, -0.028, 0.039, -0.027, { r: [0, Math.PI, 0] }));
    for (const sz of [-1, 1]) p.push(...railing(0.196, 0.016, K.hull, { pitch: 0.03, bar: 0.003, x: -0.028, y: 0.078, z: sz * 0.0335 }));
    // Sightseers in two rows, a seat left empty here and there, and one on his feet at the stern.
    const shirts = [K.red, K.blue, K.hull];
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 6; i++) {
        if ((i * 5 + row * 3) % 7 === 2) continue;
        const x = -0.108 + i * 0.026;
        const z = (row ? 0.014 : -0.014) + ((i * 3 + row) % 3 - 1) * 0.002;
        p.push(cyl(0.006, 0.008, 0.016, 5, shirts[(i + row * 2) % 3], x, 0.088, z, FLAT));
        p.push(ball(0.0078, SKIN[(i + row) % 2], x, 0.101, z, FLAT, 5, 3));
      }
    }
    p.push(cyl(0.006, 0.009, 0.026, 5, K.blue, -0.117, 0.093, 0.004, FLAT), ball(0.0078, SKIN[0], -0.117, 0.111, 0.004, FLAT, 5, 3));
    return p;
  });
  g.add(craft);
  g.userData.tick = (env, ph = 0) => {
    craft.position.y = Math.sin(env.t * 1.6 + ph) * 0.005;
    craft.rotation.x = Math.sin(env.t * 1.2 + ph) * 0.045;
    craft.rotation.z = Math.sin(env.t * 0.9 + ph * 2) * 0.022;
  };
  return g;
}

const HULL_ROW = [[-0.062, -0.021], [-0.052, -0.028], [0.03, -0.027], [0.07, -0.017], [0.1, 0], [0.07, 0.017], [0.03, 0.027], [-0.052, 0.028], [-0.062, 0.021]];
const ROW_IN = grow(HULL_ROW, 0.87, 0.74, 0.019);
const ROW_KEEL = [-0.008, 0.033, 0.7, 0.019];
const ROW_PAINT = [[K.wood, '#a8703f', K.red], [K.hull, K.wood, K.blue], ['#3fa57a', K.wood, K.cream]];

/** A small sitter for the boats, facing -x, the seat under them at the origin. */
const boatSitter = (body, head, x = 0, turn = 1) => [
  P(G.cyl(0.012, 0.017, 0.036, 6), body, x, 0.018, 0),
  P(G.sph(0.018, 7, 5), head, x, 0.051, 0),
  box(0.028, 0.012, 0.024, body, x - turn * 0.018, 0.006, 0),
];

/**
 * A rowing boat, bow toward local +X. kind 0: somebody rowing, the oars dipping and coming
 * back; 1: a couple adrift under a parasol that twirls; 2: an angler, whose float bobs and now
 * and then goes under.
 */
export function rowboat({ kind = 0 } = {}) {
  const g = group();
  const k = ((kind | 0) % 3 + 3) % 3;
  const [paint, floor, trim] = ROW_PAINT[k];
  const body = live(group());
  g.add(body);
  body.add(fuse(`rowHull|${k}`, () => {
    const p = [
      P(hullSlab('row', HULL_ROW, -0.008, 0.017, ROW_KEEL), paint),
      P(rimSlab('row', HULL_ROW, ROW_IN, 0.009, 0.024, ROW_KEEL), paint),
      P(rimSlab('rowTrim', grow(HULL_ROW, 1.03, 1.07, 0.019), ROW_IN, 0.033, 0.004), trim),
      P(hullSlab('rowFloor', ROW_IN, 0.009, 0.003, ROW_KEEL), floor, 0, 0, 0, FLAT),
      box(0.012, 0.004, 0.044, floor, 0.026, 0.027, 0),
      box(0.012, 0.004, 0.044, floor, -0.026, 0.027, 0),
      box(0.014, 0.004, 0.02, floor, 0.064, 0.027, 0),
    ];
    if (k === 1) for (const sz of [-1, 1]) p.push(box(0.088, 0.003, 0.004, K.cream, 0.004, 0.0305, sz * 0.014, FLAT), box(0.02, 0.002, 0.008, K.cream, 0.056, 0.0305, sz * 0.014, FLAT));
    if (k === 2) p.push(cyl(0.008, 0.006, 0.013, 6, K.blue, 0.064, 0.0355, 0), box(0.004, 0.012, 0.008, K.orange, 0.064, 0.046, 0.002, { r: [0, 0, 0.4], noCast: true }));
    return p;
  }));

  if (k === 0) {
    const rower = fuse('rower', () => [
      ...boatSitter('#3a6fd4', SKIN[0]),
      ...boater('#ffe9a8', K.red, 0, 0.071, 0, 0.56),
    ]);
    rower.position.set(0.026, 0.029, 0);
    body.add(rower);
    const oars = [1, -1].map((side) => {
      const oar = fuse('oar', () => [
        cyl(0.0022, 0.0022, 0.082, 4, K.cream, 0, 0, 0.02, { r: [RIGHT, 0, 0] }),
        box(0.012, 0.003, 0.026, K.cream, 0, 0, 0.07),
      ]);
      oar.rotation.order = 'YXZ';
      oar.position.set(-0.002, 0.0415, side * 0.0285);
      body.add(oar);
      return oar;
    });
    g.userData.tick = (env, ph = 0) => {
      const f = env.t * 2.3 + ph;
      const a = Math.cos(f) * 0.5;
      const dip = 0.37 + 0.17 * Math.max(-1, Math.min(1, Math.sin(f) * 2.2));
      oars[0].rotation.set(dip, a, 0);
      oars[1].rotation.set(dip, Math.PI - a, 0);
      rower.rotation.z = Math.cos(f) * 0.24;
      body.position.set(Math.sin(f - 0.5) * 0.004, Math.sin(env.t * 1.7 + ph) * 0.004, 0);
      body.rotation.set(Math.sin(env.t * 1.1 + ph) * 0.03, 0, Math.sin(env.t * 1.3 + ph) * 0.03);
    };
  } else if (k === 1) {
    body.add((() => {
      const pair = fuse('rowCouple', () => [
        ...boatSitter('#27376b', SKIN[1], -0.026, -1),
        ...boater('#ffe9a8', '#27376b', -0.026, 0.071, 0, 0.56),
        ...boatSitter(K.pink, SKIN[0], 0.026, 1),
        ball(0.008, '#8a5a3c', 0.031, 0.068, 0, FLAT, 5, 4),
      ]);
      pair.position.y = 0.029;
      return pair;
    })());
    const shade = fuse('rowParasol', () => [
      cyl(0.0018, 0.0018, 0.07, 4, K.cream, 0, 0.035, 0, FLAT),
      ...canopy(0.05, 0.016, 8, K.pink, K.cream, 0, 0.066, 0),
      ball(0.004, K.cream, 0, 0.084, 0, FLAT, 5, 3),
    ]);
    shade.position.set(0.012, 0.058, 0.01);
    shade.rotation.order = 'ZXY';
    body.add(shade);
    g.userData.tick = (env, ph = 0) => {
      shade.rotation.set(0.12, env.t * 0.9 + ph, -0.2);
      body.position.y = Math.sin(env.t * 1.5 + ph) * 0.004;
      body.rotation.set(Math.sin(env.t * 1.1 + ph) * 0.045, Math.sin(env.t * 0.31 + ph) * 0.2, Math.sin(env.t * 1.3 + ph) * 0.03);
    };
  } else {
    const angler = fuse('angler', () => [
      ...boatSitter('#e4483c', SKIN[2]),
      ...boater('#fff6e4', '#3fa57a', 0, 0.071, 0, 0.56),
    ]);
    angler.position.set(-0.026, 0.029, 0);
    angler.rotation.y = RIGHT;
    body.add(angler);
    const rod = fuse('rod', () => [box(0.0028, 0.1, 0.0028, K.woodDark, 0, 0.05, 0, FLAT)]);
    rod.position.set(-0.026, 0.058, 0.02);
    body.add(rod);
    const line = live(box(0.0015, 1, 0.0015, K.paper, 0, 0, 0, FLAT));
    const float = live(ball(0.006, K.red, 0, 0, 0, FLAT, 6, 4));
    g.add(ghost(line), ghost(float));
    g.userData.tick = (env, ph = 0) => {
      const t = env.t + ph * 1.7;
      const bite = hump(t % 7.5, 5.6, 6.3);
      const lift = hump(t % 7.5, 6.1, 7.1);
      const tilt = 0.86 - lift * 0.3;
      rod.rotation.x = tilt;
      body.position.y = Math.sin(env.t * 1.5 + ph) * 0.004;
      body.rotation.set(Math.sin(env.t * 1.1 + ph) * 0.04, 0, Math.sin(env.t * 1.3 + ph) * 0.03);
      const tipY = 0.058 + Math.cos(tilt) * 0.1 + body.position.y;
      const tipZ = 0.02 + Math.sin(tilt) * 0.1;
      const fy = 0.004 + Math.sin(t * 3.1) * 0.002 - bite * 0.011;
      float.position.set(-0.026, fy, tipZ);
      line.position.set(-0.026, (tipY + fy) / 2, tipZ);
      line.scale.y = Math.max(0.01, tipY - fy);
    };
  }
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

const HULL_BARGE = [[-0.27, -0.03], [-0.262, -0.045], [-0.24, -0.054], [0.19, -0.054], [0.236, -0.046], [0.262, -0.028], [0.272, 0], [0.262, 0.028], [0.236, 0.046], [0.19, 0.054], [-0.24, 0.054], [-0.262, 0.045], [-0.27, 0.03]];

/**
 * A péniche moored at the quay, bow toward local +X: the long black hull, the hatch covers, a
 * cabin and wheelhouse aft, geraniums, a bicycle, the washing out on a line, and the ship's cat
 * on the cabin roof. It lies still at its moorings; the washing, the cat's tail and the stove do not.
 */
export function barge({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const BLACK = '#2c2d3c';
  const [trim, cover, CAT, CAT_TAIL] = [
    ['#d2473b', ['#3f9a80', '#2f8a70'], '#fffaf0', '#3d2b35'],
    ['#2f9b78', ['#d9735a', '#c9614c'], '#f08a3c', '#d96a2b'],
    ['#3a6fd4', ['#e0a030', '#cf8f24'], '#f08a3c', '#d96a2b'],
    ['#e08a2c', ['#5b7fb5', '#4a6da3'], '#3d2b35', '#fffaf0'],
  ][((seed | 0) % 4 + 4) % 4];
  const add = (...m) => g.add(...m);

  add(P(hullSlab('bargeBand', grow(HULL_BARGE, 1.008, 1.03), -0.014, 0.022), '#d2473b'));
  add(P(hullSlab('barge', HULL_BARGE, -0.012, 0.054), BLACK));
  add(P(hullSlab('bargeStrake', grow(HULL_BARGE, 1.008, 1.03), 0.034, 0.01), K.cream));
  add(P(hullSlab('bargeDeck', grow(HULL_BARGE, 0.96, 0.86), 0.044, 0.002), K.deck, 0, 0, 0, FLAT));

  // The hold: a coaming and its row of hatch covers.
  add(box(0.28, 0.012, 0.078, K.cream, 0.055, 0.052, 0));
  for (let i = 0; i < 7; i++) add(P(frustum(0.04, 0.084, 0.04, 0.05, 0.016), cover[i % 2], -0.065 + i * 0.04, 0.058, 0));
  const TOP = 0.074;

  // The cabin, with portholes through its sides, and the wheelhouse on the after end of it.
  add(box(0.106, 0.03, 0.074, pane(), -0.16, 0.061, 0));
  const ports = [[-0.035, 0.008, 0.013, 0, 2], [-0.004, 0.008, 0.013, 0, 2]];
  add(P(pierced(0.11, 0.03, 0.005, ports), K.cream, -0.16, 0.046, 0.037));
  add(P(pierced(0.11, 0.03, 0.005, ports.map(([x, ...r]) => [-x, ...r])), K.cream, -0.16, 0.046, -0.037, { r: [0, Math.PI, 0] }));
  for (const x of [-0.2135, -0.1065]) add(box(0.004, 0.03, 0.084, K.cream, x, 0.061, 0));
  add(box(0.118, 0.004, 0.092, trim, -0.16, 0.078, 0));
  const ROOF = 0.08;
  add(P(G.tor(0.009, 0.003, 3, 8), K.orange, -0.127, 0.061, 0.0435, FLAT));
  add(box(0.038, 0.036, 0.052, pane(), -0.1875, ROOF + 0.018, 0));
  const lights = [[-0.0095, 0.012, 0.013, 0.018, 0], [0.0095, 0.012, 0.013, 0.018, 0]];
  for (const sz of [-1, 1]) add(P(pierced(0.045, 0.038, 0.004, lights), K.wood, -0.1875, ROOF, sz * 0.026, { r: [0, sz > 0 ? 0 : Math.PI, 0] }));
  add(P(pierced(0.06, 0.038, 0.004, [[-0.014, 0.012, 0.02, 0.018, 0], [0.014, 0.012, 0.02, 0.018, 0]]), K.wood, -0.169, ROOF, 0, { r: [0, RIGHT, 0] }));
  add(box(0.004, 0.038, 0.06, K.wood, -0.212, ROOF + 0.019, 0));
  add(box(0.058, 0.005, 0.072, K.cream, -0.1875, ROOF + 0.0405, 0));

  // On the cabin roof: geraniums along one side, the stove pipe, the cat.
  for (const x of [-0.154, -0.134, -0.114]) {
    add(cyl(0.007, 0.005, 0.01, 5, K.pot, x, ROOF + 0.005, 0.035));
    add(P(G.ico(0.009, 0), K.leaf, x, ROOF + 0.015, 0.035, FLAT));
    add(P(G.ico(0.005, 0), K.red, x - 0.004, ROOF + 0.023, 0.037, FLAT), P(G.ico(0.0045, 0), '#ff6f91', x + 0.005, ROOF + 0.021, 0.032, FLAT));
  }
  add(cyl(0.004, 0.004, 0.034, 5, K.iron, -0.117, ROOF + 0.017, -0.03), P(G.cone(0.008, 0.006, 5), K.iron, -0.117, ROOF + 0.04, -0.03, FLAT));
  const cx = -0.138;
  const cz = -0.006;
  add(P(G.sph(1, 6, 4), CAT, cx, ROOF + 0.011, cz, { s: [0.011, 0.012, 0.015] }));
  add(P(G.sph(0.0085, 6, 4), CAT, cx, ROOF + 0.025, cz + 0.011));
  for (const sx of [-1, 1]) add(P(G.cone(0.0035, 0.007, 3), CAT, cx + sx * 0.005, ROOF + 0.034, cz + 0.011, FLAT));
  const tail = live(group(cx, ROOF + 0.005, cz - 0.013, box(0.004, 0.004, 0.022, CAT_TAIL, 0, 0.004, -0.009, { r: [0.5, 0, 0], noCast: true })));
  add(tail);

  // The bicycle, stood on the hatch covers.
  const bike = group(-0.035, TOP, -0.012, ...bikeParts(pick(Q, [K.red, K.yellow, K.blue]), { basket: true }));
  bike.rotation.y = RIGHT;
  bike.scale.setScalar(0.8);
  add(bike);

  // The washing, between two posts.
  for (const x of [0.035, 0.185]) add(cyl(0.0025, 0.0025, 0.07, 4, K.iron, x, TOP + 0.035, 0, FLAT));
  add(P(bar([[0.035, TOP + 0.068, 0], [0.11, TOP + 0.062, 0], [0.185, TOP + 0.068, 0]], 0.0014, { sides: 3, seg: 4 }), K.paper, 0, 0, 0, FLAT));
  const tints = dealt(Q, [K.paper, K.red, K.blue, K.yellow]);
  const washing = fuse(`washing|${tints.join('')}`, () => [
    box(0.024, 0.026, 0.003, tints[0], -0.052, -0.012, 0, FLAT),
    box(0.008, 0.012, 0.003, tints[0], -0.068, -0.006, 0, { r: [0, 0, 0.5], noCast: true }),
    box(0.008, 0.012, 0.003, tints[0], -0.036, -0.006, 0, { r: [0, 0, -0.5], noCast: true }),
    box(0.034, 0.03, 0.003, tints[1], -0.012, -0.016, 0, FLAT),
    box(0.009, 0.034, 0.003, tints[2], 0.02, -0.018, 0, FLAT),
    box(0.009, 0.034, 0.003, tints[2], 0.031, -0.018, 0, FLAT),
    box(0.02, 0.008, 0.003, tints[2], 0.0255, -0.003, 0, FLAT),
    box(0.012, 0.016, 0.003, tints[3], 0.052, -0.009, 0, FLAT),
    box(0.012, 0.016, 0.003, tints[3], 0.066, -0.009, 0, FLAT),
  ]);
  washing.position.set(0.11, TOP + 0.064, 0);
  add(washing);

  // Forward: the windlass, a coil of rope, a tub of flowers; a flag aft, fenders over the side.
  add(box(0.016, 0.012, 0.03, K.iron, 0.226, 0.052, 0), cyl(0.007, 0.007, 0.036, 6, trim, 0.226, 0.06, 0, { r: [RIGHT, 0, 0] }));
  add(P(G.tor(0.011, 0.0035, 3, 8), '#e8c98a', 0.246, 0.0495, 0.014, { r: [RIGHT, 0, 0], noCast: true }));
  add(cyl(0.004, 0.0045, 0.012, 5, K.iron, 0.252, 0.052, -0.012));
  add(cyl(0.011, 0.009, 0.014, 6, K.pot, 0.206, 0.053, -0.026));
  add(P(G.ico(0.013, 0), K.leaf, 0.206, 0.066, -0.026, FLAT));
  add(P(G.ico(0.006, 0), K.red, 0.201, 0.077, -0.024, FLAT), P(G.ico(0.006, 0), '#ff6f91', 0.212, 0.075, -0.03, FLAT), P(G.ico(0.005, 0), K.red, 0.207, 0.078, -0.033, FLAT));
  add(cyl(0.0018, 0.0018, 0.06, 4, K.cream, -0.258, 0.076, 0, FLAT));
  [K.blue, K.paper, K.red].forEach((c, i) => add(box(0.011, 0.02, 0.003, c, -0.2645 - i * 0.011, 0.096, 0, FLAT)));
  for (const x of [-0.16, -0.01, 0.14]) add(cyl(0.006, 0.006, 0.018, 5, K.paper, x, 0.026, 0.0625));

  const smoke = [0, 1].map(() => {
    const m = ghost(live(P(G.ico(0.01, 0), puff(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    add(m);
    return m;
  });
  g.userData.tick = (env, ph = 0) => {
    washing.rotation.x = Math.sin(env.t * 1.9 + ph) * 0.24 + Math.sin(env.t * 3.3 + ph) * 0.06;
    tail.rotation.y = Math.sin(env.t * 2.6 + ph) * 0.7 * (0.4 + 0.6 * hump((env.t + ph) % 5, 0, 3));
    smoke.forEach((m, i) => {
      const u = ((env.t * 0.45 + ph + i * 0.5) % 1 + 1) % 1;
      m.position.set(-0.117 - u * 0.03, ROOF + 0.05 + u * 0.075, -0.03);
      m.scale.setScalar(0.5 + u * 1.3 - smooth((u - 0.7) / 0.3) * 1.75);
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}
barge.level = 'water';

// ---------------------------------------------------------------- street furniture

/** A sparrow, head toward +z, standing on its origin. */
const sparrowParts = (body = '#b9824f', cap = '#7c4a2e') => [
  P(G.sph(1, 6, 4), body, 0, 0.013, 0, { s: [0.0105, 0.0105, 0.0165] }),
  P(G.sph(0.0075, 6, 4), cap, 0, 0.026, 0.01),
  box(0.007, 0.004, 0.014, cap, 0, 0.014, -0.019, { r: [-0.35, 0, 0], noCast: true }),
  box(0.003, 0.003, 0.006, cap, 0, 0.025, 0.018, FLAT),
];

/**
 * A Morris column: the green advertising drum under its little dome, pasted all round with
 * posters in flat colours. Even seeds have the bill-poster at work with his long brush, a ladder
 * and a bucket of paste; odd ones a pigeon that has the dome to itself.
 */
export function morrisColumn({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const N = 8;
  const R = 0.05;
  const TURN = { r: [0, Math.PI / N, 0] };
  const APO = R * Math.cos(Math.PI / N);
  g.add(P(turned([[0, 0], [0.066, 0], [0.066, 0.012], [0.057, 0.02], [0.057, 0.034], [R, 0.04], [R, 0.215], [0.057, 0.222], [0.066, 0.236], [0.066, 0.244], [0, 0.244]], N), K.green, 0, 0, 0, TURN));
  g.add(P(turned([[0, 0], [0.074, 0], [0.074, 0.007], [0.056, 0.013], [0.048, 0.036], [0.03, 0.058], [0.009, 0.07], [0, 0.094]], N), K.greenDark, 0, 0.244, 0, TURN));
  g.add(P(G.sph(0.009, 6, 4), gold(), 0, 0.342, 0, FLAT));

  // The posters: one tall sheet to a side, or two, each a flat colour with one bold shape on it.
  const inks = [K.red, K.yellow, K.blue, K.pink, K.teal, K.orange, K.cream, K.violet];
  const paste = (a, y, h, ground, ink, shape) => {
    const out = APO + 0.0016;
    g.add(box(0.031, h, 0.003, ground, Math.sin(a) * out, y + h / 2, Math.cos(a) * out, { r: [0, a, 0], noCast: true }));
    const o2 = out + 0.0012;
    const [w, hh, dy] = shape === 0 ? [0.031, mm(h * 0.26), h * 0.3] : shape === 1 ? [0.014, mm(h * 0.5), -h * 0.08] : [0.02, 0.02, h * 0.12];
    g.add(box(w, hh, 0.003, ink, Math.sin(a) * o2, y + h / 2 + dy, Math.cos(a) * o2, { r: [0, a, 0], noCast: true }));
  };
  for (let j = 0; j < N; j++) {
    const a = (j / N) * TAU;
    const ground = inks[(j * 3 + (seed | 0)) % inks.length];
    const ink = inks[(j * 3 + (seed | 0) + 2 + Math.floor(Q() * 3)) % inks.length];
    if (Q() < 0.45) {
      paste(a, 0.05, 0.154, ground, ink === ground ? K.night : ink, Math.floor(Q() * 3));
    } else {
      paste(a, 0.05, 0.07, ground, ink === ground ? K.night : ink, Math.floor(Q() * 3));
      paste(a, 0.128, 0.076, inks[(j * 5 + (seed | 0) + 4) % inks.length], K.paper, Math.floor(Q() * 3));
    }
  }

  if (((seed | 0) % 2 + 2) % 2 === 0) {
    // The bill-poster: he works a long brush up and down the sheet in front of him.
    const coat = pick(Q, ['#3a6fd4', '#27376b', '#7a5cc9']);
    g.add(...personParts(coat, { head: SKIN[(seed | 0) % 3], hat: K.cream, x: 0.004, z: APO + 0.05 }));
    const brush = fuse('pasteBrush', () => [
      box(0.004, 0.1, 0.004, K.wood, 0, 0.05, 0, FLAT),
      box(0.024, 0.01, 0.007, K.cream, 0, 0.105, -0.001, FLAT),
    ]);
    brush.position.set(0.004, 0.08, APO + 0.0105);
    g.add(brush);
    g.add(cyl(0.012, 0.01, 0.018, 6, K.cream, -0.05, 0.009, APO + 0.06));
    // His ladder, leant against the next side round.
    const ladder = group();
    for (const sx of [-1, 1]) ladder.add(strut([0, 0.118], [0.2, APO + 0.006], 0.005, K.wood, sx * 0.014));
    for (let i = 1; i <= 3; i++) {
      const u = i / 4;
      ladder.add(box(0.028, 0.004, 0.004, K.wood, 0, 0.2 * u, 0.118 + (APO + 0.006 - 0.118) * u, FLAT));
    }
    ladder.rotation.y = (TAU / N) * 2;
    g.add(ladder);
    g.userData.tick = (env, ph = 0) => {
      const f = env.t * 2.1 + ph;
      brush.position.y = 0.075 + (0.5 + 0.5 * Math.sin(f)) * 0.028;
      brush.position.x = 0.004 + Math.sin(f * 0.37) * 0.004;
    };
  } else {
    const bird = fuse('columnPigeon', () => pigeonParts(0, 0, 0));
    g.add(bird);
    g.userData.tick = (env, ph = 0) => {
      // It shuffles round the dome a step at a time, with a hop in each step.
      const beat = (env.t + ph) / 2.2;
      const step = Math.floor(beat);
      const k = smooth((beat - step) * 3.5);
      const a = (step + k) * 0.9 + ph;
      bird.position.set(Math.sin(a) * 0.03, 0.2925 + Math.sin(k * Math.PI) * 0.008, Math.cos(a) * 0.03);
      bird.rotation.y = a + RIGHT;
    };
    g.userData.tick({ t: 0, since: -1 }, 0);
  }
  return g;
}

/**
 * A Wallace fountain: the small green cast-iron drinking fountain, four caryatids holding up a
 * scaled dome over a thread of water. A sparrow has come to the basin to drink.
 */
export function wallaceFountain() {
  const g = group();
  const TURN = { r: [0, Math.PI / 8, 0] };
  const WATER = mat('#8fdcf2', { emissive: '#63c2e6', emissiveIntensity: 0.3 });
  g.add(P(turned([[0, 0], [0.062, 0], [0.062, 0.012], [0.05, 0.02], [0.045, 0.086], [0.05, 0.092], [0.064, 0.1], [0.064, 0.109], [0.052, 0.109], [0.05, 0.1], [0, 0.1]], 8), K.green, 0, 0, 0, TURN));
  // Sunk panels round the pedestal, a lighter green.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    g.add(box(0.026, 0.044, 0.004, K.greenLight, Math.sin(a) * 0.0435, 0.052, Math.cos(a) * 0.0435, { r: [0, a, 0], noCast: true }));
  }
  g.add(P(G.cyl(0.05, 0.05, 0.005, 8), WATER, 0, 0.1035, 0, { r: [0, Math.PI / 8, 0], noCast: true }));
  g.add(cyl(0.036, 0.04, 0.012, 8, K.green, 0, 0.108, 0, TURN));
  const FOOT = 0.114;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const s = Math.sin(a);
    const c = Math.cos(a);
    const x = s * 0.026;
    const z = c * 0.026;
    g.add(cyl(0.0065, 0.0105, 0.058, 5, K.greenLight, x, FOOT + 0.029, z));
    g.add(ball(0.0085, K.greenLight, x, FOOT + 0.066, z, null, 5, 3));
    for (const side of [-1, 1]) {
      g.add(box(0.004, 0.026, 0.004, K.greenLight, x + c * side * 0.0105, FOOT + 0.07, z - s * side * 0.0105, { r: [0, a, side * -0.35], noCast: true }));
    }
  }
  const DOME = FOOT + 0.082;
  g.add(P(turned([[0, 0], [0.046, 0], [0.053, 0.008], [0.044, 0.02], [0.034, 0.042], [0.012, 0.058], [0.007, 0.07], [0.012, 0.078], [0, 0.104]], 8), K.greenDark, 0, DOME, 0, TURN));
  const thread = live(P(G.cyl(0.003, 0.005, 0.082, 5), WATER, 0, FOOT + 0.041, 0, FLAT));
  g.add(thread);
  const bird = fuse('sparrow', () => sparrowParts());
  const at = 0.9;
  bird.scale.setScalar(0.78);
  bird.rotation.order = 'YXZ';
  bird.position.set(Math.sin(at) * 0.058, 0.109, Math.cos(at) * 0.058);
  g.add(bird);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    thread.scale.set(1 + Math.sin(t * 11) * 0.25, 1, 1 + Math.cos(t * 9) * 0.25);
    // Three sips, then a look round.
    const c = ((t % 4.6) + 4.6) % 4.6;
    const sip = c < 2.4 ? Math.max(0, Math.sin(c * 3.93)) : 0;
    bird.rotation.set(sip * 0.55, at + Math.PI + (c < 2.4 ? 0 : Math.sin((c - 2.4) * 2.9) * 1.1), 0);
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * A newspaper kiosk: green, with a dome roof and a spike on it, the papers of the day on the
 * counter, magazines in racks down the front and the sides, the seller inside, and a stand of
 * postcards that turns.
 */
export function newsKiosk({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const add = (...m) => g.add(...m);
  const W = 0.16;
  const D = 0.13;
  const H = 0.185;
  const T = 0.008;
  const F = D / 2;
  const tints = dealt(Q, BRIGHT);
  add(box(W + 0.014, 0.012, D + 0.014, K.greenDark, 0, 0.006, 0));
  add(box(W, H, T, K.green, 0, H / 2, -F + T / 2));
  for (const sx of [-1, 1]) add(box(T, H, D - T * 2, K.green, sx * (W / 2 - T / 2), H / 2, 0));
  add(P(pierced(W, H, T, [[0, 0.076, 0.116, 0.092, 0]]), K.green, 0, 0, F - T));
  add(box(W - T * 2, H - 0.02, 0.002, K.night, 0, H / 2, -F + T + 0.001, FLAT));
  // The counter and what lies on it; the racks under it and down the sides.
  add(box(0.128, 0.007, 0.034, K.cream, 0, 0.0745, F + 0.007));
  add(box(0.03, 0.012, 0.022, K.paper, -0.04, 0.084, F + 0.01), box(0.03, 0.009, 0.022, '#ffc9b0', -0.004, 0.0825, F + 0.01));
  add(box(0.026, 0.005, 0.02, tints[0], 0.036, 0.0805, F + 0.01, { r: [0, 0.2, 0] }), box(0.026, 0.005, 0.02, tints[1], 0.038, 0.0855, F + 0.011, { r: [0, -0.15, 0] }));
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 4; i++) add(box(0.025, 0.021, 0.004, tints[(i + row * 3) % tints.length], (i - 1.5) * 0.033, 0.03 + row * 0.026, F + 0.004 - row * 0.001, { r: [-0.18, 0, 0], noCast: true }));
  }
  for (const sx of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 2; i++) add(box(0.004, 0.03, 0.034, tints[(i * 2 + row + (sx > 0 ? 3 : 0)) % tints.length], sx * (W / 2 + 0.003), 0.06 + row * 0.052, (i - 0.5) * 0.046, { r: [0, 0, sx * 0.14], noCast: true }));
    }
  }
  // The eaves with their fringe, the dome, the spike.
  add(box(W + 0.04, 0.008, D + 0.04, K.greenDark, 0, H + 0.004, 0));
  for (let i = 0; i < 6; i++) add(box(0.02, 0.012, 0.004, K.greenLight, (i - 2.5) * 0.033, H - 0.005, F + 0.018, FLAT));
  add(P(squareDome(W + 0.024, D + 0.024, [[1, 0], [0.93, 0.014], [0.72, 0.042], [0.44, 0.064], [0.16, 0.076], [0, 0.08]]), K.green, 0, H + 0.008, 0));
  add(P(turned([[0, 0], [0.014, 0], [0.007, 0.008], [0.011, 0.016], [0.003, 0.026], [0, 0.052]], 6), K.greenDark, 0, H + 0.084, 0));
  add(P(G.sph(0.006, 6, 4), gold(), 0, H + 0.14, 0, FLAT));
  // A bundle of papers just delivered, still tied up.
  add(box(0.04, 0.022, 0.03, K.paper, -W / 2 - 0.04, 0.011, 0.04, { r: [0, 0.3, 0] }));
  add(box(0.042, 0.0235, 0.004, K.red, -W / 2 - 0.04, 0.011, 0.04, { r: [0, 0.3, 0], noCast: true }));
  add(box(0.128, 0.006, 0.004, K.yellow, 0, 0.068, F + 0.0225, FLAT));

  const coat = pick(Q, COATS);
  const seller = fuse(`kioskSeller|${coat}|${(seed | 0) % 3}`, () => personParts(coat, { head: SKIN[(seed | 0) % 3], hat: K.night }));
  seller.position.set(0, 0.014, -0.012);
  add(seller);

  // The postcard stand.
  const px = W / 2 + 0.046;
  const pz = 0.04;
  add(cyl(0.012, 0.015, 0.006, 6, K.iron, px, 0.003, pz), cyl(0.002, 0.002, 0.118, 4, K.iron, px, 0.062, pz, FLAT));
  const cards = [tints[2], tints[3], K.paper];
  const stand = fuse(`postcards|${cards.join('')}`, () => {
    const p = [P(G.cone(0.016, 0.012, 6), cards[0], 0, 0.068, 0)];
    for (let tier = 0; tier < 2; tier++) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * TAU + tier * 0.6;
        p.push(box(0.017, 0.022, 0.003, cards[(i + tier) % 3], Math.sin(a) * 0.012, tier * 0.03 + 0.012, Math.cos(a) * 0.012, { r: [0, a, 0] }));
      }
    }
    return p;
  });
  stand.position.set(px, 0.052, pz);
  add(stand);
  g.userData.tick = (env, ph = 0) => {
    stand.rotation.y = env.t * 0.6 + ph;
    seller.position.x = Math.sin(env.t * 0.45 + ph) * 0.03;
    seller.position.y = 0.014 + Math.abs(Math.sin(env.t * 2.2 + ph)) * 0.004;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * An art-nouveau métro entrance: green iron railings round a stair going down, two tall stalks
 * that bend over with a red lamp each, and the sign panel between them (no letters). Somebody
 * comes up the stair, has a look at the weather, and goes down again.
 */
export function metroEntrance({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const add = (...m) => g.add(...m);
  const W = 0.2;
  const L = 0.3;
  const hw = W / 2;
  const hl = L / 2;
  const IN = W - 0.036;
  for (const sx of [-1, 1]) add(box(0.018, 0.012, L, K.stone, sx * (hw - 0.009), 0.006, 0));
  add(box(IN, 0.012, 0.018, K.stone, 0, 0.006, -hl + 0.009));
  // The stair: each tread a little lower and a good deal darker than the one before.
  const TREAD = ['#e9d6b0', '#d0bb98', '#ad9a84', '#877670', '#62536a', '#473850'];
  const run = (L - 0.018) / TREAD.length;
  TREAD.forEach((c, i) => {
    const h = mm(0.0075 - i * 0.0012);
    add(box(IN, h, mm(run), c, 0, h / 2, hl - run * (i + 0.5), FLAT));
  });

  // Railings: posts with a point on them, two rails, and a shield in every bay.
  const post = (x, z) => {
    add(box(0.007, 0.076, 0.007, K.green, x, 0.05, z));
    add(P(G.cone(0.007, 0.014, 4), K.green, x, 0.095, z, { r: [0, Math.PI / 4, 0], noCast: true }));
  };
  const ZS = [-0.141, -0.047, 0.047];
  for (const sx of [-1, 1]) {
    const x = sx * (hw - 0.009);
    for (const z of ZS) post(x, z);
    add(box(0.005, 0.005, 0.286, K.green, x, 0.082, 0, FLAT), box(0.004, 0.004, 0.286, K.green, x, 0.026, 0, FLAT));
    for (const z of [-0.094, 0, 0.094]) {
      add(P(G.cyl(0.024, 0.024, 0.004, 6), K.greenLight, x, 0.054, z, { r: [0, 0, RIGHT], s: [1, 1, 0.82], noCast: true }));
    }
  }
  post(0, -0.141);
  add(box(0.18, 0.005, 0.005, K.green, 0, 0.082, -0.141, FLAT), box(0.18, 0.004, 0.004, K.green, 0, 0.026, -0.141, FLAT));
  for (const x of [-0.046, 0.046]) add(P(G.cyl(0.024, 0.024, 0.004, 6), K.greenLight, x, 0.054, -0.141, { r: [RIGHT, 0, 0], s: [0.82, 1, 1], noCast: true }));

  // The two stalks and their lamps, and the sign hung between them.
  const Z = 0.141;
  const lamp = glow('#ff7a3c', '#ff4a1a', 0.75);
  for (const sx of [-1, 1]) {
    const stalk = [[0.091, 0.012], [0.098, 0.1], [0.101, 0.2], [0.094, 0.28], [0.074, 0.328], [0.05, 0.336], [0.036, 0.32]].map(([x, y]) => [sx * x, y, Z]);
    add(P(bar(stalk, 0.0058, { sides: 4, seg: 10 }), K.green));
    add(cyl(0.008, 0.013, 0.034, 6, K.green, sx * 0.092, 0.029, Z));
    add(P(G.cone(0.012, 0.014, 5), K.greenDark, sx * 0.036, 0.316, Z, FLAT));
    add(P(G.sph(1, 6, 4), lamp, sx * 0.036, 0.294, Z, { s: [0.014, 0.021, 0.014], noCast: true }));
    add(box(0.02, 0.006, 0.006, K.green, sx * 0.091, 0.218, Z, FLAT));
  }
  add(box(0.168, 0.05, 0.006, K.green, 0, 0.218, Z));
  add(box(0.152, 0.036, 0.009, '#ffd96a', 0, 0.218, Z, FLAT));
  add(box(0.112, 0.012, 0.011, K.cream, 0, 0.218, Z, FLAT));
  for (const sx of [-1, 1]) add(box(0.012, 0.012, 0.011, K.green, sx * 0.066, 0.218, Z, FLAT));
  add(P(bar([[-0.084, 0.244, Z], [-0.042, 0.258, Z], [0, 0.262, Z], [0.042, 0.258, Z], [0.084, 0.244, Z]], 0.004, { sides: 3, seg: 8 }), K.green, 0, 0, 0, FLAT));

  const coat = pick(Q, COATS);
  const hat = pick(Q, [K.night, '#27376b', K.cream, K.red]);
  const who = fuse(`commuter|${coat}|${hat}|${(seed | 0) % 3}`, () => personParts(coat, { head: SKIN[(seed | 0) % 3], hat }));
  add(who);
  // The stair goes down toward the back: whoever is on it sinks out of sight into the ground.
  const TOP_Z = 0.07;
  const LOW_Z = -0.1;
  const DEEP = 0.17;
  g.userData.tick = (env, ph = 0) => {
    const u = (((env.t + ph * 3) % 13) + 13) % 13;
    let k; // 0 at the foot of the stair, 1 at the top
    let out = 0; // and how far out onto the pavement
    if (u < 3.4) k = u / 3.4;
    else if (u < 7) {
      k = 1;
      out = smooth((u - 3.4) / 0.8) - smooth((u - 6.2) / 0.8);
    } else if (u < 10.4) k = 1 - (u - 7) / 3.4;
    else k = -1;
    who.visible = k >= 0;
    if (!who.visible) return;
    const step = k < 1 ? Math.abs(Math.sin(u * 7.4)) * 0.006 : 0;
    who.position.set(Math.sin(u * 1.3) * 0.012 * out, -DEEP * (1 - k) + step, LOW_Z + (TOP_Z - LOW_Z) * k + out * 0.045);
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * A row of cast-iron bollards along local X with a chain from one to the next; one length of
 * chain has come unhooked and lies on the ground. A sparrow sits on one of them and now and then
 * flits to its neighbour.
 */
export function bollards({ n = 5, length = 0.5, seed = 0 } = {}) {
  const g = group();
  const count = Math.max(2, Math.min(14, Math.round(n)));
  const Q = rng(seed);
  const post = turned([[0, 0], [0.014, 0], [0.01, 0.009], [0.008, 0.05], [0.0125, 0.055], [0.0065, 0.062], [0.0105, 0.071], [0, 0.082]], 5);
  const gap = mm(length / (count - 1));
  const at = (i) => (i - (count - 1) / 2) * gap;
  const loose = count > 3 ? Math.floor(Q() * (count - 1)) : -1;
  for (let i = 0; i < count; i++) {
    g.add(P(post, K.iron, at(i), 0, 0));
    if (i === count - 1) break;
    const mid = (at(i) + at(i + 1)) / 2;
    if (i === loose) {
      g.add(P(bar([[-gap / 2, 0.056, 0], [-gap / 2 + 0.012, 0.02, 0.004], [-gap / 2 + 0.03, 0.004, 0.012], [-gap / 2 + 0.07, 0.003, 0.02]].map((p) => p.map(mm)), 0.0028, { sides: 3, seg: 6 }), K.iron, mid, 0, 0, FLAT));
    } else {
      g.add(P(bar([[-gap / 2, 0.056, 0], [0, mm(0.056 - Math.min(0.03, gap * 0.22)), 0], [gap / 2, 0.056, 0]].map((p) => p.map(mm)), 0.0028, { sides: 3, seg: 4 }), K.iron, mid, 0, 0, FLAT));
    }
  }
  const home = Math.min(count - 2, Math.floor(Q() * (count - 1)));
  const bird = fuse('sparrow', () => sparrowParts());
  g.add(bird);
  g.userData.tick = (env, ph = 0) => {
    const c = (((env.t + ph * 2) % 11) + 11) % 11;
    // On its own post, across to the next (a hop of half a second), and back again.
    const k = c < 4.5 ? 0 : c < 5 ? (c - 4.5) / 0.5 : c < 10.5 ? 1 : 1 - (c - 10.5) / 0.5;
    const flying = k > 0 && k < 1;
    bird.position.set(at(home) + gap * smooth(k), 0.081 + (flying ? Math.sin(k * Math.PI) * 0.05 : 0), 0);
    bird.rotation.y = flying ? (c < 6 ? RIGHT : -RIGHT) : Math.floor((env.t + ph) * 0.9) * 1.9;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** A rack of city bicycles along local X, each a colour of its own; one has a basket and the bread in it. */
export function bikeRack({ n = 4, seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const count = Math.max(1, Math.min(8, Math.round(n)));
  const gap = 0.064;
  const tints = dealt(Q, [K.red, K.blue, K.yellow, K.teal, K.pink, K.orange, K.violet, K.leaf]);
  const span = count * gap;
  g.add(box(mm(span + 0.012), 0.005, 0.005, K.iron, 0, 0.04, 0.066, FLAT));
  for (let i = 0; i <= count; i += 2) g.add(box(0.005, 0.04, 0.005, K.iron, (i - count / 2) * gap, 0.02, 0.066, FLAT));
  if (count % 2) g.add(box(0.005, 0.04, 0.005, K.iron, (count / 2) * gap, 0.02, 0.066, FLAT));
  const loaded = Math.floor(Q() * count);
  const small = count > 2 ? (loaded + 1 + Math.floor(Q() * (count - 1))) % count : -1;
  const robbed = (seed | 0) % 3 === 1 && count > 1 ? (loaded + count - 1) % count : -1;
  for (let i = 0; i < count; i++) {
    const bike = group((i - (count - 1) / 2) * gap, 0, 0, ...bikeParts(tints[i % tints.length], { basket: i === loaded, noFront: i === robbed }));
    bike.rotation.set(i === robbed ? -0.09 : 0, (Q() - 0.5) * 0.2, (Q() - 0.5) * 0.22);
    if (i === small) bike.scale.setScalar(0.7);
    g.add(bike);
  }
  return g;
}

/** A motor scooter on its stand, front toward local +X, the helmet left on the seat. */
export function scooter({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const paint = pick(Q, ['#7fd6c2', K.red, '#ffe9a8', K.yellow, '#8fc3ff', K.pink]);
  const lid = pick(Q, [K.red, K.blue, K.paper, K.orange, K.leaf].filter((c) => c !== paint));
  for (const x of [-0.046, 0.05]) g.add(cyl(0.019, 0.019, 0.012, 8, K.night, x, 0.019, 0, { r: [RIGHT, 0, 0] }));
  g.add(P(G.sph(1, 7, 4), paint, -0.04, 0.043, 0, { s: [0.044, 0.027, 0.022] }));
  g.add(box(0.052, 0.008, 0.03, paint, 0.006, 0.025, 0));
  g.add(box(0.008, 0.064, 0.04, paint, 0.036, 0.054, 0, { r: [0, 0, 0.22] }));
  g.add(P(G.sph(1, 6, 3), paint, 0.05, 0.031, 0, { s: [0.025, 0.016, 0.011] }));
  g.add(box(0.062, 0.01, 0.026, K.night, -0.036, 0.0725, 0));
  g.add(cyl(0.004, 0.004, 0.032, 5, K.iron, 0.028, 0.096, 0, { r: [0, 0, 0.22] }));
  g.add(box(0.008, 0.007, 0.058, K.iron, 0.025, 0.111, 0));
  g.add(P(G.sph(0.0075, 6, 4), glow('#fff3c4', '#ffd96a', 0.6), 0.036, 0.098, 0, FLAT));
  for (const sz of [-1, 1]) {
    g.add(box(0.002, 0.018, 0.002, K.iron, 0.025, 0.123, sz * 0.023, FLAT));
    g.add(box(0.003, 0.008, 0.009, K.cream, 0.025, 0.133, sz * 0.023, FLAT));
  }
  g.add(P(G.sph(0.0155, 7, 5), lid, -0.028, 0.091, 0, { s: [1.12, 0.92, 1] }));
  g.add(box(0.005, 0.009, 0.022, K.night, -0.012, 0.089, 0, FLAT));
  g.add(box(0.004, 0.008, 0.014, K.red, -0.084, 0.05, 0, FLAT));
  g.add(box(0.004, 0.02, 0.03, K.iron, -0.006, 0.01, 0, FLAT));
  if ((seed | 0) % 2 === 0) {
    // Shopping strapped on behind: a crate, a loaf, a bunch of flowers.
    g.add(box(0.03, 0.02, 0.028, K.wood, -0.068, 0.082, 0));
    g.add(cyl(0.003, 0.003, 0.032, 4, '#e8b56a', -0.066, 0.098, 0.006, { r: [0.35, 0, 0.3], noCast: true }));
    g.add(P(G.ico(0.008, 0), K.pink, -0.072, 0.099, -0.008, FLAT));
  } else {
    g.add(box(0.034, 0.03, 0.034, K.cream, -0.07, 0.087, 0), box(0.036, 0.005, 0.036, paint, -0.07, 0.1045, 0, FLAT));
  }
  return g;
}

const octa = (r) => geo(`octa|${r}`, () => new THREE.OctahedronGeometry(r, 0));
const ZINC = '#b6c2d4';

/** A bucket of flowers at x, y, z: a few kinds of bunch, in the colour given. */
function bucketParts(x, y, z, bloom, kind, turn = 0) {
  const parts = [cyl(0.014, 0.011, 0.022, 5, ZINC, x, y + 0.011, z)];
  if (kind === 1) {
    // Tall spikes.
    for (let i = 0; i < 3; i++) {
      const a = turn + i * 2.1;
      parts.push(P(G.cone(0.0075, 0.046, 4), bloom, x + Math.sin(a) * 0.007, y + 0.047, z + Math.cos(a) * 0.007, { r: [Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22], noCast: true }));
    }
    parts.push(P(G.cone(0.012, 0.016, 4), K.leaf, x, y + 0.028, z, { r: [Math.PI, 0, 0], noCast: true }));
  } else if (kind === 2) {
    // One great sunflower and a bud.
    parts.push(box(0.003, 0.03, 0.003, K.leaf, x, y + 0.036, z, FLAT));
    parts.push(cyl(0.015, 0.015, 0.004, 7, bloom, x, y + 0.052, z + 0.002, { r: [0.9, turn, 0], noCast: true }));
    parts.push(box(0.01, 0.006, 0.01, '#7a4a2e', x, y + 0.054, z + 0.004, { r: [0.9, turn, 0], noCast: true }));
  } else {
    parts.push(P(G.cone(0.022, 0.022, 5), K.leaf, x, y + 0.031, z, { r: [Math.PI, turn, 0], noCast: true }));
    for (let i = 0; i < 3; i++) {
      const a = turn + i * 2.1;
      parts.push(P(octa(0.0125), bloom, x + Math.sin(a) * 0.011, y + 0.046 + (i % 2) * 0.005, z + Math.cos(a) * 0.011, { r: [0, a, 0], noCast: true }));
    }
  }
  return parts;
}

/**
 * A flower stall: buckets of cut flowers in three tiers under a striped awning, and the florist
 * walking up and down in front of them with a bunch in her arms.
 */
export function flowerStall({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const add = (...m) => g.add(...m);
  const [ca, cb] = pick(Q, [[K.pink, K.cream], [K.green, K.cream], [K.red, K.cream], [K.violet, K.cream], [K.yellow, K.paper], [K.teal, K.cream]]);
  const W = 0.26;
  for (let i = 0; i < 3; i++) add(box(W, 0.03 + i * 0.03, 0.052, i % 2 ? K.green : K.greenDark, 0, 0.015 + i * 0.015, 0.062 - i * 0.052));
  const blooms = dealt(Q, [K.red, K.yellow, K.pink, K.violet, K.orange, K.paper, '#ff6f91', K.blue]);
  let b = 0;
  for (let tier = 0; tier < 3; tier++) {
    const cols = tier === 2 ? 2 : 3;
    for (let i = 0; i < cols; i++) {
      const x = (cols === 3 ? (i - 1) * 0.086 : (i - 0.5) * 0.12) + (Q() - 0.5) * 0.02;
      const kind = tier === 2 ? 1 + (i + (seed | 0)) % 2 : Q() < 0.25 ? 1 : 0;
      add(...bucketParts(mm(x), 0.03 + tier * 0.03, 0.062 - tier * 0.052 + (Q() - 0.5) * 0.008, kind === 2 ? K.yellow : blooms[b % blooms.length], kind, mm(Q() * 3)));
      b += 1;
    }
  }
  for (const sx of [-1, 1]) add(box(0.006, 0.27, 0.006, K.cream, sx * 0.142, 0.135, -0.076), box(0.006, 0.232, 0.006, K.cream, sx * 0.142, 0.116, 0.056));
  add(...awning(0.31, 0.15, 5, ca, cb, { y: 0.254, z: -0.008, tilt: 0.27 }));
  // Two tubs out on the pavement, too big for the stand.
  [[-0.158, 0.1, 2, K.yellow], [0.166, 0.086, 0, blooms[(b + 2) % blooms.length]]].forEach(([x, z, kind, tint], i) => {
    const tub = group(x, 0, z, ...bucketParts(0, 0, 0, tint, kind, i * 1.3 + 0.4));
    tub.scale.setScalar(1.45);
    add(tub);
  });

  const coat = pick(Q, ['#e4483c', '#3a6fd4', '#7a5cc9', '#f08a3c', '#fff6e4']);
  const bunch = blooms[(seed | 0) % blooms.length];
  const florist = fuse(`florist|${coat}|${bunch}|${(seed | 0) % 3}`, () => [
    ...personParts(coat, { head: SKIN[(seed | 0) % 3] }),
    ...boater('#ffe9a8', null, 0, 0.155, 0),
    P(G.cone(0.016, 0.03, 5), K.leaf, 0, 0.082, 0.03, { r: [Math.PI - 0.5, 0, 0], noCast: true }),
    P(octa(0.011), bunch, -0.008, 0.1, 0.038, FLAT), P(octa(0.011), bunch, 0.008, 0.102, 0.036, FLAT), P(octa(0.01), K.paper, 0, 0.108, 0.03, FLAT),
  ]);
  add(florist);
  g.userData.tick = (env, ph = 0) => {
    // Along the front of the stall and back, with a stop at each end to look the flowers over.
    const f = env.t * 0.33 + ph;
    const sway = Math.sin(f);
    const pace = Math.max(-1, Math.min(1, sway * 1.6));
    const moving = Math.abs(sway * 1.6) < 1 ? 1 : 0;
    florist.position.set(0.012 + pace * 0.085, moving * Math.abs(Math.sin(env.t * 6 + ph)) * 0.006, 0.146);
    florist.rotation.y = moving ? (Math.cos(f) > 0 ? RIGHT : -RIGHT) : Math.PI + Math.sin(env.t * 1.3 + ph) * 0.4;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** What a market stall may have in a crate: the colour of the heap, of what lies on it, and its shape. */
const GOODS = [
  ['#e4483c', '#ff6f5a', 0], ['#ff9a3c', '#ffb65c', 0], ['#ffd24d', '#ffe680', 0], ['#8fd14f', '#e4483c', 0],
  ['#7a4fb0', '#9b6fd0', 1], ['#5fc45a', '#9be06a', 3], ['#ff8a2a', '#3fb85a', 2], ['#c93a5a', '#3fb85a', 0],
  ['#f3e6b0', '#fff6d0', 1], ['#3fa55a', '#ffd24d', 1],
];

/**
 * A market stall: fruit and vegetables in crates on a trestle under a striped awning, a pair of
 * brass scales that never quite settle, and the seller behind. The seed deals the goods and the colours.
 */
export function marketStall({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const add = (...m) => g.add(...m);
  const [ca, cb] = pick(Q, [[K.red, K.cream], [K.blue, K.cream], [K.yellow, K.paper], ['#2f9b78', K.cream], [K.orange, K.paper]]);
  const W = 0.3;
  const D = 0.13;
  const TOP = 0.07;
  add(box(W, 0.008, D, K.wood, 0, TOP - 0.004, 0));
  add(box(W, 0.046, 0.004, ca, 0, TOP - 0.031, D / 2 - 0.001));
  for (const sx of [-1, 1]) add(box(0.01, TOP - 0.008, D - 0.03, K.woodDark, sx * 0.125, (TOP - 0.008) / 2, -0.004));
  add(box(W, 0.016, 0.06, K.woodDark, 0, TOP + 0.008, -0.035));

  const goods = dealt(Q, GOODS);
  const crate = (x, y, z, [heap, bit, shape], i) => {
    add(box(0.088, 0.016, 0.054, '#e2b077', x, y + 0.008, z));
    if (shape === 3) {
      // Heads of lettuce.
      for (const dx of [-0.022, 0.022]) add(P(G.ico(0.019, 0), dx < 0 ? heap : bit, x + dx, y + 0.024, z + dx * 0.2, { r: [0, i + dx * 30, 0] }));
      return;
    }
    add(P(G.sph(1, 6, 3), heap, x, y + 0.014, z, { s: [0.038, 0.016, 0.022] }));
    for (const dx of [-0.016, 0.014]) {
      const at = [x + dx, y + 0.03, z + dx * 0.3];
      if (shape === 1) add(P(G.sph(1, 5, 3), bit, ...at, { s: [0.016, 0.008, 0.008], r: [0, 0.5 + dx * 40, 0.2], noCast: true }));
      else if (shape === 2) add(P(G.cone(0.006, 0.03, 4), heap, ...at, { r: [0, dx * 30, RIGHT - 0.1], noCast: true }), box(0.006, 0.006, 0.006, bit, at[0] + 0.017, at[1] + 0.002, at[2], FLAT));
      else add(P(G.ico(0.0095, 0), bit, ...at, FLAT));
    }
    if (i < 3) add(box(0.014, 0.02, 0.002, K.paper, x + 0.028, y + 0.03, z - 0.022, FLAT));
  };
  for (let i = 0; i < 3; i++) crate((i - 1) * 0.096, TOP, 0.032, goods[i], i);
  for (let i = 0; i < 2; i++) crate(-0.096 + i * 0.096, TOP + 0.016, -0.034, goods[3 + i], 3 + i);

  // The scales, on the end of the back shelf.
  const sx = 0.108;
  const sy = TOP + 0.016;
  const sz = -0.034;
  add(box(0.034, 0.006, 0.02, K.iron, sx, sy + 0.003, sz), box(0.004, 0.034, 0.004, K.iron, sx, sy + 0.022, sz));
  const beam = fuse(`scales|${goods[0][0]}`, () => [
    P(G.box(0.058, 0.003, 0.003), gold(), 0, 0, 0),
    ...[-1, 1].flatMap((s) => [
      P(G.box(0.002, 0.016, 0.002), gold(), s * 0.027, -0.008, 0, FLAT),
      P(G.cyl(0.012, 0.008, 0.004, 6), gold(), s * 0.027, -0.018, 0),
    ]),
    P(G.ico(0.008, 0), goods[0][0], -0.027, -0.009, 0, FLAT),
    box(0.008, 0.008, 0.008, K.iron, 0.027, -0.012, 0, FLAT),
  ]);
  beam.position.set(sx, sy + 0.042, sz);
  add(beam);

  for (const s of [-1, 1]) add(box(0.006, 0.272, 0.006, K.cream, s * 0.168, 0.136, -0.1), box(0.006, 0.234, 0.006, K.cream, s * 0.168, 0.117, 0.042));
  add(...awning(0.36, 0.16, 5, ca, cb, { y: 0.256, z: -0.028, tilt: 0.27 }));
  // Spare crates on the ground, and something too big for the table.
  add(box(0.07, 0.018, 0.05, '#e2b077', -0.12, 0.009, 0.115, { r: [0, 0.2, 0] }), box(0.07, 0.018, 0.05, '#d19a5c', -0.116, 0.027, 0.113, { r: [0, -0.15, 0] }));
  const big = pick(Q, [['#ff9a3c', 0.7], ['#6fce58', 1.15], ['#ffd24d', 0.9]]);
  add(P(G.sph(1, 7, 4), big[0], 0.118, 0.022 * big[1], 0.112, { s: [0.03, 0.022 * big[1], 0.03] }), box(0.005, 0.008, 0.005, K.leaf, 0.118, 0.044 * big[1] + 0.002, 0.112, FLAT));

  const coat = pick(Q, COATS);
  const seller = fuse(`grocer|${coat}|${(seed | 0) % 3}`, () => [
    ...personParts(coat, { head: SKIN[(seed | 0) % 3] }),
    P(G.cyl(0.0225, 0.0285, 0.05, 6), K.paper, 0, 0.03, 0.003, FLAT),
    ...beret(K.night, 0, 0.153, 0),
  ]);
  add(seller);
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    beam.rotation.z = Math.sin(t * 1.7) * 0.16 * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.23)));
    seller.position.set(-0.03 + Math.sin(t * 0.4) * 0.07, Math.abs(Math.sin(t * 2.4)) * 0.004, -0.108);
    seller.rotation.y = Math.sin(t * 0.7) * 0.5;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * A crêpe cart under a striped parasol: the hot plate with a crêpe on it steaming, the jars, the
 * vendor behind, and a queue of two in front, the smaller of them not good at waiting.
 */
export function crepeCart({ seed = 0 } = {}) {
  const g = group();
  const Q = rng(seed);
  const add = (...m) => g.add(...m);
  const [ca, cb] = pick(Q, [[K.red, K.cream], [K.blue, K.cream], [K.yellow, K.paper], [K.teal, K.cream]]);
  add(box(0.15, 0.06, 0.08, K.cream, 0, 0.075, 0));
  add(box(0.126, 0.036, 0.003, ca, 0, 0.075, 0.04, FLAT));
  add(box(0.164, 0.007, 0.094, K.wood, 0, 0.1085, 0));
  for (const sz of [-1, 1]) {
    add(P(G.tor(0.036, 0.0045, 3, 9), K.night, -0.03, 0.0405, sz * 0.05));
    add(cyl(0.009, 0.009, 0.012, 5, ca, -0.03, 0.0405, sz * 0.05, { r: [RIGHT, 0, 0], noCast: true }));
    add(box(0.066, 0.004, 0.003, K.woodDark, -0.03, 0.0405, sz * 0.05, { r: [0, 0, 0.6], noCast: true }));
  }
  add(box(0.006, 0.046, 0.006, K.iron, 0.062, 0.023, 0));
  add(box(0.05, 0.005, 0.07, K.woodDark, -0.098, 0.092, 0, FLAT));
  const TOP = 0.112;
  add(cyl(0.031, 0.031, 0.006, 10, K.night, -0.032, TOP + 0.003, 0.006));
  add(cyl(0.026, 0.026, 0.002, 8, '#f6d98a', -0.032, TOP + 0.007, 0.006, FLAT));
  add(cyl(0.017, 0.017, 0.004, 3, '#f0c56a', 0.03, TOP + 0.002, 0.018, FLAT), cyl(0.017, 0.017, 0.004, 3, '#f6d98a', 0.033, TOP + 0.006, 0.016, { r: [0, 0.7, 0], noCast: true }));
  add(cyl(0.007, 0.007, 0.018, 5, '#7a4a2e', 0.058, TOP + 0.009, -0.022), cyl(0.007, 0.007, 0.014, 5, K.red, 0.04, TOP + 0.007, -0.026));
  add(cyl(0.0035, 0.0035, 0.184, 4, K.iron, 0.012, TOP + 0.092, -0.03, FLAT));
  add(...canopy(0.118, 0.04, 8, ca, cb, 0.012, TOP + 0.15, -0.03), ball(0.007, ca, 0.012, TOP + 0.194, -0.03, FLAT, 5, 3));

  const cook = fuse(`crepeCook|${(seed | 0) % 3}`, () => [
    ...personParts(K.paper, { head: SKIN[((seed | 0) + 1) % 3] }),
    cyl(0.024, 0.02, 0.026, 6, K.paper, 0, 0.162, 0, FLAT),
  ]);
  cook.position.set(-0.03, 0, -0.088);
  add(cook);
  const coat = pick(Q, COATS);
  add(...personParts(coat, { head: SKIN[(seed | 0) % 3], hat: pick(Q, [K.night, K.cream, '#27376b']), x: -0.03, z: 0.098 }));
  const kid = fuse(`crepeKid|${ca}`, () => personParts(ca === K.yellow ? K.blue : K.yellow, { head: SKIN[((seed | 0) + 2) % 3] }));
  kid.scale.setScalar(0.7);
  add(kid);
  const steam = [0, 1].map(() => {
    const m = ghost(live(P(G.ico(0.01, 0), puff(), 0, 0, 0, FLAT)));
    m.receiveShadow = false;
    add(m);
    return m;
  });
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    cook.position.y = Math.abs(Math.sin(t * 2.1)) * 0.004;
    cook.rotation.y = Math.sin(t * 0.8) * 0.4;
    // Two hops, a look round the grown-up in front, and a wait.
    const c = ((t % 5) + 5) % 5;
    const hop = c < 1.2 ? Math.abs(Math.sin((c / 0.6) * Math.PI)) * 0.022 : 0;
    const peek = hump(c, 2, 4.2);
    kid.position.set(-0.026 + peek * 0.04, hop, 0.158);
    steam.forEach((m, i) => {
      const u = ((t * 0.55 + i * 0.5) % 1 + 1) % 1;
      m.position.set(-0.032 + Math.sin(u * 5 + i * 2) * 0.006, TOP + 0.02 + u * 0.075, 0.006);
      m.scale.setScalar(0.45 + u * 1.1 - smooth((u - 0.65) / 0.35) * 1.5);
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** A yellow post box on its foot, two slots under a cap; a letter that did not quite go in, a parcel that never will. */
export function postBox() {
  const g = group();
  const Y = '#ffcf3a';
  const YD = '#f0ae1c';
  const NAVY = '#27376b';
  g.add(box(0.064, 0.008, 0.046, K.iron, 0, 0.004, 0));
  g.add(box(0.05, 0.03, 0.034, NAVY, 0, 0.021, 0));
  g.add(box(0.072, 0.086, 0.046, Y, 0, 0.079, -0.002));
  g.add(box(0.062, 0.014, 0.001, K.night, 0, 0.0935, 0.0215, FLAT));
  g.add(P(pierced(0.072, 0.086, 0.004, [[-0.017, 0.054, 0.024, 0.007, 0], [0.017, 0.054, 0.024, 0.007, 0]]), Y, 0, 0.036, 0.021));
  g.add(P(frustum(0.082, 0.058, 0.058, 0.036, 0.016), YD, 0, 0.122, 0));
  g.add(box(0.082, 0.005, 0.058, YD, 0, 0.1215, 0, FLAT));
  g.add(box(0.05, 0.026, 0.002, NAVY, 0, 0.066, 0.0258, FLAT), box(0.022, 0.009, 0.002, K.paper, -0.009, 0.07, 0.0268, FLAT));
  g.add(box(0.018, 0.002, 0.016, K.paper, 0.017, 0.0935, 0.03, { r: [0.3, 0, 0.12], noCast: true }));
  g.add(box(0.004, 0.004, 0.002, K.red, 0.022, 0.0925, 0.0372, { r: [0.3, 0, 0.12], noCast: true }));
  g.add(box(0.044, 0.03, 0.034, '#d9a760', 0.07, 0.015, 0.012, { r: [0, 0.35, 0] }));
  g.add(box(0.046, 0.0315, 0.005, K.paper, 0.07, 0.015, 0.012, { r: [0, 0.35, 0], noCast: true }));
  return g;
}

/**
 * A street clock on a cast-iron post, a face to the front and one to the back, whose hands go
 * round: an hour in forty seconds.
 */
export function streetClock({ seed = 0 } = {}) {
  const g = group();
  const CY = 0.272;
  g.add(P(turned([[0, 0], [0.024, 0], [0.024, 0.012], [0.015, 0.022], [0.012, 0.056], [0.017, 0.062], [0.009, 0.072], [0.0075, 0.205], [0.013, 0.212], [0.013, 0.224], [0, 0.224]], 6), K.green));
  g.add(cyl(0.05, 0.05, 0.028, 12, K.green, 0, CY, 0, { r: [RIGHT, 0, 0] }));
  g.add(cyl(0.041, 0.041, 0.031, 12, K.cream, 0, CY, 0, { r: [RIGHT, 0, 0], noCast: true }));
  for (const sx of [-1, 1]) g.add(P(bar([[sx * 0.008, 0.19, 0], [sx * 0.034, 0.204, 0], [sx * 0.042, 0.247, 0]], 0.0035, { sides: 3, seg: 5 }), K.green, 0, 0, 0, FLAT));
  g.add(P(turned([[0, 0], [0.014, 0], [0.007, 0.008], [0.011, 0.017], [0, 0.034]], 6), K.greenDark, 0, CY + 0.049, 0));
  g.add(P(G.sph(0.007, 6, 4), gold(), 0, CY + 0.088, 0, FLAT));
  const hands = [1, -1].map((side) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU;
      g.add(box(i % 2 ? 0.008 : 0.004, i % 2 ? 0.004 : 0.008, 0.002, K.night, Math.sin(a) * 0.034, CY + Math.cos(a) * 0.034, side * 0.016, FLAT));
    }
    const face = group(0, CY, side * 0.0155);
    face.rotation.y = side > 0 ? 0 : Math.PI;
    const hour = live(group(0, 0, 0, box(0.006, 0.024, 0.002, K.night, 0, 0.009, 0.0012, FLAT)));
    const minute = live(group(0, 0, 0, box(0.004, 0.036, 0.002, K.red, 0, 0.014, 0.0034, FLAT)));
    face.add(hour, minute, box(0.008, 0.008, 0.005, K.night, 0, 0, 0.0025, FLAT));
    g.add(face);
    return [hour, minute];
  });
  g.userData.tick = (env) => {
    const time = 10.15 + (seed | 0) * 1.37 + env.t / 40;
    for (const [hour, minute] of hands) {
      hour.rotation.z = -(time / 12) * TAU;
      minute.rotation.z = -(time % 1) * TAU;
    }
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

// ---------------------------------------------------------------- street people

const NAVY = '#27376b';
const UP = new THREE.Vector3(0, 1, 0);

/** A thin square rod from a to b, each [x, y, z]. */
function rod(a, b, t, color, o = FLAT) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
  return P(G.box(t, mm(len), t), color, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { ...o, r: [e.x, e.y, e.z] });
}

/** What somebody sitting wears on the head (the seat at y = 0, the crown of the head at `y`). */
function hatFor(kind, c, y = 0.107) {
  if (kind === 'beret') return beret(c, 0, y, 0);
  if (kind === 'boater') return boater(c, null, 0, y, 0, 0.86);
  if (kind === 'cap') return [cyl(0.029, 0.032, 0.01, 7, c, 0, y + 0.001, 0, FLAT), box(0.03, 0.004, 0.018, c, 0, y - 0.003, 0.03, FLAT)];
  // Hair done up in a bun.
  return [P(G.sph(0.0285, 6, 4), c, 0, y - 0.024, -0.008, FLAT), P(G.sph(0.011, 5, 3), c, 0, y - 0.004, -0.028, FLAT)];
}

/**
 * Seats somebody at x, y, z facing `a`: the legs stay still, and the rest comes back as one piece
 * with its origin on the seat (a moving figure if `key` is given), so that it can lean.
 */
function sitter(g, x, y, z, a, { body, head = SKIN[0], legs = body, drop = y, hat = null, hatColor = K.night, key = null } = {}) {
  const lower = group(x, y, z, box(0.04, 0.02, 0.04, legs, 0, 0.0105, 0.03), box(0.036, mm(drop), 0.014, legs, 0, mm(-drop / 2 + 0.001), 0.043));
  lower.rotation.y = a;
  g.add(lower);
  const make = () => [P(G.cyl(0.019, 0.026, 0.05, 6), body, 0, 0.025, 0), P(G.sph(0.03, 7, 5), head, 0, 0.075, 0), ...(hat ? hatFor(hat, hatColor) : [])];
  const top = key ? fuse(`${key}|${body}|${head}|${hat}|${hatColor}`, make) : group(0, 0, 0, ...make());
  top.position.set(x, y, z);
  top.rotation.order = 'YXZ';
  top.rotation.y = a;
  g.add(top);
  return top;
}

const TABLETOPS = [K.greenDark, '#c9433a', NAVY, K.cream];
const SHADES = [[K.red, K.cream], [K.green, K.cream], [K.blue, K.paper], [K.yellow, K.paper], ['#f08a3c', K.cream]];
const TABLE = 0.071;

/** A folding bistro chair facing +z, its seat 0.042 up. */
const chairParts = (c) => [
  box(0.036, 0.005, 0.04, c, 0, 0.0395, -0.002),
  box(0.036, 0.04, 0.003, c, 0, 0.063, -0.0235, { r: [-0.1, 0, 0] }),
  strut([0, 0.016], [0.038, -0.016], 0.003, K.iron, -0.016),
  strut([0, -0.016], [0.038, 0.016], 0.003, K.iron, 0.016),
];

/** What is on a table, five ways. */
function tableGoods(kind, top) {
  const T = TABLE;
  const china = top === K.cream ? K.red : K.paper;
  const glass = pane();
  const cup = (x, z) => [cyl(0.0085, 0.0085, 0.0015, 5, china, x, T + 0.0008, z, FLAT), cyl(0.0055, 0.0045, 0.007, 5, china, x, T + 0.005, z, FLAT)];
  if (kind === 0) return [...cup(0.012, -0.01), ...cup(-0.013, 0.009)];
  if (kind === 1) return [P(G.cyl(0.005, 0.008, 0.02, 5), glass, 0.002, T + 0.01, -0.004, FLAT), P(G.cyl(0.004, 0.003, 0.009, 5), glass, -0.016, T + 0.0045, 0.008, FLAT), P(G.cyl(0.004, 0.003, 0.009, 5), glass, 0.017, T + 0.0045, 0.01, FLAT)];
  if (kind === 2) return [cyl(0.012, 0.012, 0.0015, 6, china, 0.008, T + 0.0008, 0.006, FLAT), P(G.sph(1, 5, 3), '#e2a85a', 0.008, T + 0.005, 0.006, { s: [0.009, 0.0038, 0.005], r: [0, 0.6, 0], noCast: true }), ...cup(-0.015, -0.008)];
  if (kind === 3) return [cyl(0.0045, 0.0045, 0.018, 5, '#2d6a4a', 0, T + 0.009, -0.006, FLAT), cyl(0.002, 0.003, 0.009, 4, '#2d6a4a', 0, T + 0.0225, -0.006, FLAT), cyl(0.0042, 0.002, 0.009, 5, '#b8324a', -0.015, T + 0.0045, 0.008, FLAT), cyl(0.0042, 0.002, 0.009, 5, '#b8324a', 0.016, T + 0.0045, 0.006, FLAT)];
  return [cyl(0.004, 0.005, 0.012, 5, K.blue, 0.01, T + 0.006, -0.008, FLAT), ball(0.006, K.pink, 0.01, T + 0.017, -0.008, FLAT, 5, 3), box(0.024, 0.0015, 0.017, K.paper, -0.01, T + 0.0008, 0.008, { r: [0, 0.4, 0], noCast: true })];
}

/**
 * A café terrace: `n` round tables, each with two folding chairs, and a parasol to every pair.
 * No two sets alike: the table top, the chairs, what has been ordered and who is sitting all
 * come from the seed. A couple of customers lean in to talk in turn; a sparrow has the table
 * nobody took.
 */
export function cafeTables({ n = 2, seed = 0 } = {}) {
  const g = group();
  const s = seed | 0;
  const Q = rng(seed);
  const count = Math.max(1, Math.min(6, n | 0));
  const tops = dealt(Q, TABLETOPS);
  const chairs = dealt(Q, [K.red, K.green, K.blue, K.yellow, K.teal, '#f08a3c']);
  const goods = dealt(Q, [0, 1, 2, 3, 4]);
  const coats = dealt(Q, COATS);
  const hats = dealt(Q, ['beret', 'boater', 'hair', null, 'cap']);
  const [sa, sb] = pick(Q, SHADES);
  const R = 0.076;
  const guests = [];
  const sets = [];
  let seated = 0;
  for (let i = 0; i < count; i++) {
    const cx = (i - (count - 1) / 2) * 0.17;
    const cz = 0.045 + (Q() - 0.5) * 0.02;
    sets.push(cx);
    const top = tops[i % tops.length];
    g.add(group(cx, 0, cz, cyl(0.034, 0.034, 0.005, 8, top, 0, 0.0685, 0), cyl(0.0035, 0.0035, 0.062, 4, K.iron, 0, 0.035, 0, FLAT), cyl(0.008, 0.016, 0.006, 5, K.iron, 0, 0.003, 0)));
    const stuff = group(cx, 0, cz, ...tableGoods(goods[i % goods.length], top));
    stuff.rotation.y = Q() * TAU;
    g.add(stuff);
    const people = count === 1 ? 2 : i === 0 ? (Q() < 0.5 ? 2 : 1) : i === 1 ? 2 - seated : [1, 0, 2][(i + s) % 3];
    const a0 = RIGHT + 0.35 + Q() * 0.45;
    const first = Q() < 0.6 ? 0 : 1;
    for (let k = 0; k < 2; k++) {
      const a = a0 + k * Math.PI;
      const taken = people === 2 || (people === 1 && k === first);
      const chair = group(cx + Math.sin(a) * R, 0, cz + Math.cos(a) * R, ...chairParts(chairs[(i * 2 + k) % chairs.length]));
      chair.rotation.y = a + Math.PI + (taken ? 0 : (Q() - 0.5) * 1.1);
      g.add(chair);
      if (!taken) continue;
      const hat = hats[seated % hats.length];
      const fig = sitter(g, cx + Math.sin(a) * (R - 0.008), 0.042, cz + Math.cos(a) * (R - 0.008), a + Math.PI, {
        body: coats[seated % coats.length],
        head: SKIN[(s + seated) % 3],
        legs: pick(Q, [NAVY, K.night, '#6b5560', K.stoneDark]),
        hat,
        hatColor: hat === 'boater' ? '#f3dfa0' : hat === 'hair' ? pick(Q, ['#f1ece2', '#7c4a2e', K.night]) : pick(Q, [K.night, K.red, NAVY]),
        key: 'cafeGuest',
      });
      guests.push([fig, a + Math.PI]);
      seated++;
    }
    if (!people) {
      const bird = group(cx + 0.012, TABLE, cz - 0.014, ...sparrowParts());
      bird.rotation.y = Q() * TAU;
      bird.scale.setScalar(0.72);
      g.add(bird);
    }
  }
  for (let k = 0; k * 2 < count; k++) {
    const px = k * 2 + 1 < count ? (sets[k * 2] + sets[k * 2 + 1]) / 2 : sets[k * 2] + 0.04;
    const pz = -0.05;
    g.add(cyl(0.02, 0.024, 0.012, 6, K.stone, px, 0.006, pz), cyl(0.003, 0.003, 0.2, 4, K.iron, px, 0.112, pz, FLAT));
    g.add(...canopy(0.078, 0.034, 6, sa, sb, px, 0.178, pz), box(0.008, 0.008, 0.008, sa, px, 0.214, pz, FLAT));
  }
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    guests.forEach(([fig, a], i) => {
      fig.rotation.y = a + Math.sin(t * 0.6 + i * 1.9) * 0.14;
      fig.rotation.x = 0.1 * Math.max(0, Math.sin(t * 0.9 + i * 2.6));
    });
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * An accordion player in a striped jersey and a beret: the bellows open and close, his head keeps
 * time and two notes float up. His cap is on the ground with the day's coins in it, and a pigeon
 * has stopped to listen.
 */
export function accordionist({ seed = 0 } = {}) {
  const g = group();
  const s = seed | 0;
  const Q = rng(seed);
  const striped = s % 2 === 0;
  const coat = striped ? NAVY : pick(Q, ['#7a5cc9', K.red, K.teal, '#f08a3c']);
  const skin = SKIN[s % 3];
  const felt = pick(Q, [K.night, K.red, NAVY]);
  const fold = pick(Q, [K.red, K.teal, '#7a5cc9']);
  g.add(P(G.cyl(0.02, 0.03, 0.092, 6), coat, 0, 0.046, 0));
  if (striped) {
    for (const y of [0.022, 0.042, 0.084]) {
      const at = (h) => mm(0.0308 - 0.01 * (h / 0.092));
      g.add(cyl(at(y + 0.0035), at(y - 0.0035), 0.007, 6, K.paper, 0, y, 0, FLAT));
    }
  }
  const head = fuse(`accHead|${skin}|${felt}`, () => [P(G.sph(0.031, 7, 5), skin, 0, 0, 0), ...beret(felt, 0, 0.033, 0)]);
  head.position.set(0, 0.122, 0);
  g.add(head);

  const AY = 0.064;
  const AZ = 0.041;
  const X0 = -0.024;
  g.add(box(0.012, 0.036, 0.022, K.cream, X0 - 0.006, AY, AZ));
  g.add(box(0.006, 0.028, 0.002, K.night, X0 - 0.006, AY, AZ + 0.0115, FLAT));
  const bellows = fuse(`accBellows|${fold}`, () => [0, 1, 2, 3, 4].map((i) => (i % 2 ? box(0.2, 0.028, 0.016, K.night, (i - 2) * 0.2, 0, 0) : box(0.2, 0.034, 0.02, fold, (i - 2) * 0.2, 0, 0))));
  const end = live(box(0.012, 0.036, 0.022, K.night, 0, AY, AZ));
  g.add(bellows, end);

  const CX = 0.062;
  const CZ = 0.066;
  g.add(cyl(0.024, 0.017, 0.012, 7, felt === K.night ? NAVY : K.night, CX, 0.006, CZ));
  g.add(cyl(0.02, 0.02, 0.002, 7, '#6b5560', CX, 0.0125, CZ, FLAT));
  for (const [x, z] of [[-0.008, 0.004], [0.007, -0.006], [0.004, 0.009]]) g.add(P(G.cyl(0.004, 0.004, 0.002, 5), gold(), CX + x, 0.0142, CZ + z, FLAT));
  g.add(P(G.cyl(0.004, 0.004, 0.002, 5), gold(), CX - 0.034, 0.001, CZ + 0.012, FLAT));
  g.add(...pigeonParts(-0.066, 0.07, 2.3));

  const notes = [0, 1].map((i) => {
    const m = ghost(fuse('accNote', () => [ball(0.007, K.night, 0, 0, 0, { s: [1, 0.8, 0.5], noCast: true }, 5, 3), box(0.002, 0.022, 0.002, K.night, 0.006, 0.011, 0, FLAT), box(0.008, 0.004, 0.002, K.night, 0.01, 0.02, 0, FLAT)]));
    g.add(m);
    return [m, i];
  });
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const w = 0.026 + 0.024 * (0.5 + 0.5 * Math.sin(t * 2.4));
    bellows.position.set(X0 + w / 2, AY, AZ);
    bellows.scale.x = w;
    end.position.x = X0 + w + 0.006;
    head.rotation.z = Math.sin(t * 2.4) * 0.13;
    head.rotation.x = Math.sin(t * 1.2) * 0.05;
    for (const [m, i] of notes) {
      const u = (((t * 0.38 + i * 0.5) % 1) + 1) % 1;
      m.position.set((i ? 0.034 : -0.03) + Math.sin(u * 7 + i * 2) * 0.012, 0.115 + u * 0.14, 0.062);
      m.scale.setScalar(Math.max(0.001, smooth(u / 0.15) - smooth((u - 0.75) / 0.25)));
    }
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/** The little picture on the painter's canvas: flat patches on its near face, four subjects. */
function pictureParts(kind) {
  const z = -0.0026;
  const patch = (w, h, c, x, y, dz = 0) => box(w, h, 0.001, c, x, y, z - dz, FLAT);
  if (kind === 0) return [patch(0.058, 0.023, '#ffb35c', 0, 0.0115), patch(0.058, 0.023, K.blue, 0, -0.0115), cyl(0.008, 0.008, 0.001, 8, K.yellow, 0.006, 0.006, z - 0.0008, { r: [RIGHT, 0, 0], noCast: true })];
  if (kind === 1) return [patch(0.058, 0.046, '#9fd4f0', 0, 0), patch(0.058, 0.01, K.leaf, 0, -0.018, 0.0005), P(G.cone(0.01, 0.034, 4), K.iron, 0, 0.004, z - 0.001, { s: [1, 1, 0.06], noCast: true })];
  if (kind === 2) return [patch(0.058, 0.046, '#ffe9a8', 0, 0), patch(0.012, 0.014, K.blue, 0, -0.014, 0.0005), ...[[K.red, -0.008, 0.004], [K.pink, 0.007, 0.007], [K.orange, 0, 0.013]].map(([c, x, y]) => ball(0.006, c, x, y, z - 0.0008, { s: [1, 1, 0.1], noCast: true }, 5, 3))];
  return [patch(0.026, 0.022, K.red, -0.015, 0.011), patch(0.03, 0.022, K.paper, 0.014, 0.011), patch(0.02, 0.022, K.yellow, -0.018, -0.012), patch(0.036, 0.022, K.blue, 0.011, -0.012)];
}

/**
 * A painter on a three-legged stool at an easel, a little canvas in front of him and a box of
 * paints open at his feet. He dabs at the picture (the brush stops short of it), then sits
 * back to look at what he has done. The seed picks the picture.
 */
export function painter({ seed = 0 } = {}) {
  const g = group();
  const s = seed | 0;
  const Q = rng(seed);
  const rig = group();
  rig.rotation.y = -2.02 + (Q() - 0.5) * 0.3;
  const cs = Math.cos(rig.rotation.y);
  const sn = Math.sin(rig.rotation.y);
  rig.position.set(-(0.03 * cs + 0.018 * sn), 0, -(-0.03 * sn + 0.018 * cs));
  g.add(rig);
  const smock = pick(Q, [K.paper, '#9fd4f0', K.pink, '#f08a3c', K.teal]);
  const felt = pick(Q, [K.night, K.red, NAVY]);
  const SZ = -0.045;
  const SEAT = 0.039;
  rig.add(cyl(0.019, 0.019, 0.006, 6, K.wood, 0, SEAT - 0.003, SZ));
  for (let i = 0; i < 3; i++) {
    const a = 0.5 + (i / 3) * TAU;
    rig.add(rod([Math.sin(a) * 0.007, SEAT - 0.005, SZ + Math.cos(a) * 0.007], [Math.sin(a) * 0.023, 0, SZ + Math.cos(a) * 0.023], 0.004, K.woodDark));
  }
  const top = sitter(rig, 0, SEAT, SZ, 0, { body: smock, head: SKIN[s % 3], legs: pick(Q, [NAVY, K.night, '#6b5560']), hat: 'beret', hatColor: felt, key: 'painter' });
  const dab = BRIGHT[s % BRIGHT.length];
  const SX = 0.024;
  const arm = fuse(`painterArm|${smock}|${dab}`, () => [box(0.008, 0.008, 0.032, smock, 0, 0, 0.016), box(0.003, 0.003, 0.034, K.woodDark, 0, 0, 0.047, FLAT), box(0.004, 0.004, 0.006, dab, 0, 0, 0.066, FLAT)]);
  arm.rotation.order = 'YXZ';
  rig.add(arm);

  const E = 0.045;
  for (const sx of [-1, 1]) rig.add(rod([sx * 0.032, 0, E - 0.014], [sx * 0.005, 0.158, E + 0.012], 0.004, K.wood));
  rig.add(rod([0, 0, E + 0.062], [0, 0.152, E + 0.013], 0.004, K.woodDark));
  rig.add(box(0.016, 0.008, 0.008, K.woodDark, 0, 0.156, E + 0.012, FLAT));
  rig.add(box(0.074, 0.004, 0.01, K.woodDark, 0, 0.062, E - 0.009, FLAT));
  const canvas = group(0, 0.093, E - 0.0032, box(0.066, 0.054, 0.004, K.paper), ...pictureParts(s % 4));
  canvas.rotation.x = 0.163;
  rig.add(canvas);

  const BX = 0.058;
  const BZ = -0.03;
  rig.add(box(0.04, 0.01, 0.028, K.woodDark, BX, 0.005, BZ));
  rig.add(box(0.04, 0.026, 0.003, K.wood, BX, 0.021, BZ - 0.0175, { r: [-0.25, 0, 0] }));
  dealt(Q, BRIGHT).slice(0, 4).forEach((c, i) => rig.add(box(0.006, 0.002, 0.007, c, BX - 0.0135 + i * 0.009, 0.011, BZ + 0.002, FLAT)));
  rig.add(cyl(0.007, 0.006, 0.014, 5, ZINC, BX + 0.012, 0.007, BZ + 0.034));
  rig.add(rod([BX + 0.012, 0.004, BZ + 0.034], [BX + 0.018, 0.034, BZ + 0.03], 0.002, K.wood), rod([BX + 0.012, 0.004, BZ + 0.034], [BX + 0.007, 0.03, BZ + 0.038], 0.002, K.red));

  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    const c = ((t % 8) + 8) % 8;
    const look = smooth((c - 5.5) / 0.6) - smooth((c - 7.4) / 0.6);
    const lean = -0.14 * look;
    top.rotation.x = lean;
    arm.position.set(SX, SEAT + 0.045 * Math.cos(lean) - 0.008 * Math.sin(lean), SZ + 0.045 * Math.sin(lean) + 0.008 * Math.cos(lean));
    arm.rotation.x = -(0.12 + 0.1 * Math.sin(t * 3.1)) * (1 - look) + 0.32 * look;
    arm.rotation.y = (-0.26 + 0.22 * Math.sin(t * 1.3)) * (1 - look);
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

/**
 * A balloon seller under a bunch of balloons that sways on its strings (one of them a heart, on
 * even seeds), and the child who has just bought one and will not let go of it.
 */
export function balloonSeller({ seed = 0 } = {}) {
  const g = group();
  const s = seed | 0;
  const Q = rng(seed);
  const coat = pick(Q, COATS);
  const skin = SKIN[s % 3];
  g.add(...personParts(coat, { head: skin }), ...boater('#f3dfa0', pick(Q, [K.red, NAVY, K.green]), 0, 0.155, 0));
  const H = [0.04, 0.096, 0.012];
  g.add(rod([0.014, 0.08, 0.004], H, 0.007, coat, undefined), ball(0.006, skin, H[0], H[1], H[2], FLAT, 5, 3));
  const cols = dealt(Q, BRIGHT).slice(0, 3);
  const turn = Q() * TAU;
  const STRING = '#6b5560';
  const spots = [[0, 0.196, 0, cols[0]]];
  for (let i = 0; i < 3; i++) spots.push([Math.sin(turn + i * 2.094) * 0.031, 0.157, Math.cos(turn + i * 2.094) * 0.031, cols[(i + 1) % 3]]);
  for (let i = 0; i < 3; i++) spots.push([Math.sin(turn + 1.047 + i * 2.094) * 0.047, 0.115, Math.cos(turn + 1.047 + i * 2.094) * 0.047, cols[(i + 2) % 3]]);
  if (s % 3 === 1) spots.pop();
  const balloon = (x, y, z, c) => [P(G.sph(1, 6, 4), c, x, y, z, { s: [0.021, 0.026, 0.021] }), P(G.cone(0.005, 0.007, 4), c, x, y - 0.0275, z, { r: [Math.PI, 0, 0], noCast: true })];
  const bunch = fuse(`balloons|${s}`, () => spots.flatMap(([x, y, z, c], i) => [
    ...(i === 0 && s % 2 === 0 ? [P(heartGeo(), c, x, y + 0.002, z, { s: 0.046 }), P(G.cone(0.005, 0.007, 4), c, x, y - 0.0235, z, { r: [Math.PI, 0, 0], noCast: true })] : balloon(x, y, z, c)),
    rod([0, 0, 0], [x, y - 0.029, z], 0.0016, STRING),
  ]));
  bunch.position.set(H[0], H[1], H[2]);
  g.add(ghost(bunch));

  const KX = -0.11;
  const KZ = 0.04;
  const kid = group(KX, 0, KZ, ...personParts(pick(Q, [K.yellow, K.red, K.teal, K.pink]), { head: SKIN[(s + 1) % 3], hat: s % 2 ? K.blue : null }));
  kid.scale.setScalar(0.68);
  g.add(kid);
  const own = pick(Q, cols);
  const mine = fuse(`kidBalloon|${own}`, () => [...balloon(0, 0.1, 0, own), rod([0, 0, 0], [0, 0.071, 0], 0.0016, STRING)]);
  mine.position.set(KX + 0.022, 0.058, KZ);
  g.add(ghost(mine));
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph;
    bunch.rotation.z = Math.sin(t * 0.9) * 0.075 + Math.sin(t * 2.1 + 1) * 0.022;
    bunch.rotation.x = Math.sin(t * 0.7 + 2) * 0.06;
    mine.rotation.z = Math.sin(t * 1.4) * 0.17;
    mine.rotation.x = Math.sin(t * 1.1 + 1) * 0.08;
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

const FEATHERS = [[K.pigeon, K.pigeonDark], ['#b9bfd0', '#7d86a3'], ['#6f7791', '#4a5370'], ['#f4f1ea', '#cfc8bb'], ['#b58a6a', '#855f47']];

/** A pigeon for a moving figure: its bill takes the colour of its head, which is a mesh fewer. */
function plainPigeon(x, z, a, body, head, peck = false) {
  const parts = pigeonParts(x, z, a, { body, head, peck });
  parts[3].material = parts[1].material;
  return parts;
}

/**
 * Pigeons on the pavement round the end of a baguette: one pecks at the crumbs, one hops off
 * and comes back, the rest stand about, and every so often two or three of them go up
 * together, wheel round over the others and settle where they were. From six birds up three
 * fly, from three up two. Odd seeds are the mirror image.
 */
export function pigeons({ n = 6, seed = 0 } = {}) {
  const g = group();
  const s = seed | 0;
  const Q = rng(seed);
  const count = Math.max(1, Math.min(10, n | 0));
  const mx = s % 2 ? -1 : 1;
  const F = count >= 6 ? 3 : count >= 3 ? 2 : 0;
  let left = count - F - 1;

  const [pb, pd] = pick(Q, FEATHERS);
  const PX = 0.045 * mx;
  const PZ = 0.04;
  const PA = 1.1 * mx;
  const up = fuse(`pgUp|${pb}`, () => plainPigeon(0, 0, 0, pb, pd));
  const down = fuse(`pgDown|${pb}`, () => plainPigeon(0, 0, 0, pb, pd, true));
  for (const f of [up, down]) {
    f.position.set(PX, 0, PZ);
    f.rotation.y = PA;
    g.add(f);
  }
  const fx = Math.sin(PA);
  const fz = Math.cos(PA);
  for (const [d, o] of [[0.044, 0], [0.05, 0.008], [0.047, -0.009], [0.06, -0.016]]) g.add(box(0.004, 0.003, 0.004, '#f3dca4', PX + fx * d - fz * o, 0.0015, PZ + fz * d + fx * o, { r: [0, d * 90, 0], noCast: true }));
  g.add(cyl(0.007, 0.0075, 0.032, 5, '#e0aa5e', PX + fx * 0.066 - fz * 0.006, 0.0072, PZ + fz * 0.066 + 0.01, { r: [RIGHT, 0, 0.7 * mx] }));

  let hopper = null;
  const HB = [0.04 * mx, -0.064];
  const HD = [0.05 * mx, 0.012];
  const HA = Math.atan2(HD[0], HD[1]);
  if (left > 0) {
    const [b, d] = pick(Q, FEATHERS);
    hopper = fuse(`pgUp|${b}`, () => plainPigeon(0, 0, 0, b, d));
    g.add(hopper);
    left--;
  }
  const slots = dealt(Q, [[0.105, 0.012], [0, 0.098], [0.125, 0.088], [0.145, -0.085], [0.065, 0.114]]);
  for (let i = 0; i < left && i < slots.length; i++) {
    const [b, d] = pick(Q, FEATHERS);
    g.add(...pigeonParts(mx * slots[i][0] + (Q() - 0.5) * 0.012, slots[i][1] + (Q() - 0.5) * 0.012, Q() * TAU, { body: b, head: d, peck: Q() < 0.35 }));
  }

  const AX = -0.07 * mx;
  const R = 0.075;
  let flock = null;
  let wings = null;
  if (F) {
    const form = [[-0.028, 0.008], [0.03, 0.03], [0.002, -0.042]].slice(0, F);
    flock = ghost(fuse(`pgFlock|${F}`, () => form.flatMap(([x, z], i) => plainPigeon(x, z, (i - 1) * 0.3, K.pigeon, K.pigeonDark))));
    wings = ghost(fuse(`pgWings|${F}`, () => form.flatMap(([x, z]) => [-1, 1].map((sd) => box(0.028, 0.002, 0.016, K.pigeonDark, x + sd * 0.021, 0.006, z - 0.002, { r: [0, 0, sd * 0.42], noCast: true })))));
    g.add(flock, wings);
  }
  const off = (s * 3.7) % 11;
  g.userData.tick = (env, ph = 0) => {
    const t = env.t + ph + off;
    const c = ((t % 4) + 4) % 4;
    const dip = c < 2.5 && c % 0.5 < 0.2;
    up.visible = !dip;
    down.visible = dip;
    if (hopper) {
      const h = ((t % 6) + 6) % 6;
      const go = smooth(h / 1.2) - smooth((h - 3) / 1.2);
      const k = h < 1.2 ? h : h >= 3 && h < 4.2 ? h - 3 : -1;
      const turn = smooth((h - 1.8) / 0.9) - smooth((h - 4.8) / 0.9);
      hopper.position.set(HB[0] + HD[0] * go, k >= 0 ? Math.abs(Math.sin((k / 0.4) * Math.PI)) * 0.014 : 0, HB[1] + HD[1] * go);
      hopper.rotation.y = HA + turn * Math.PI;
    }
    if (flock) {
      const f = ((t % 11) + 11) % 11;
      const u = clamp01((f - 7) / 3.4);
      const th = TAU * smooth(u);
      const y = 0.11 * Math.sin(Math.PI * u);
      const x = AX + mx * R * (1 - Math.cos(th));
      const z = R * Math.sin(th);
      flock.position.set(x, y, z);
      flock.rotation.y = mx * th;
      wings.position.set(x, y + 0.022, z);
      wings.rotation.y = mx * th;
      wings.visible = u > 0 && u < 1;
      wings.scale.y = Math.sin(t * 19) || 0.01;
    }
  };
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}

const BENCH = 0.042;

/** A green park bench, 0.2 long, on dark iron ends; its seat is 0.042 up. */
function benchParts() {
  const parts = [];
  for (const z of [-0.016, 0, 0.016]) parts.push(box(0.2, 0.005, 0.013, K.green, 0, 0.0395, z));
  for (const y of [0.062, 0.08]) parts.push(box(0.2, 0.013, 0.004, K.green, 0, y, -0.0295, { r: [-0.05, 0, 0] }));
  for (const sx of [-1, 1]) {
    const x = sx * 0.09;
    parts.push(strut([0, 0.024], [0.04, 0.017], 0.005, K.iron, x), strut([0, -0.03], [0.092, -0.0345], 0.005, K.iron, x));
    parts.push(box(0.005, 0.004, 0.05, K.iron, x, 0.058, -0.006, FLAT), box(0.005, 0.02, 0.005, K.iron, x, 0.048, 0.0165, FLAT));
  }
  return parts;
}

/**
 * A green park bench with somebody on it, four ways (the seed picks, and dresses them): a man
 * behind his newspaper who lowers it now and then for a look round; someone feeding the
 * pigeons from a paper bag; an old couple, her head going to his shoulder; and a sleeper
 * stretched out with his hat over his face, his shoes under the bench.
 */
export function benchPeople({ seed = 0 } = {}) {
  const g = group();
  const s = seed | 0;
  const Q = rng(seed);
  const kind = ((s % 4) + 4) % 4;
  g.add(...benchParts());
  const coat = pick(Q, COATS);
  const skin = SKIN[(s >> 2) % 3];
  const trousers = pick(Q, [NAVY, K.night, '#6b5560', K.stoneDark]);
  let tick = () => {};

  if (kind === 0) {
    const X = -0.022;
    sitter(g, X, BENCH, 0, 0, { body: coat, head: skin, legs: trousers, hat: 'cap', hatColor: pick(Q, [K.night, NAVY, '#855f47']) });
    const paper = fuse('benchPaper', () => [-1, 1].flatMap((sd) => [
      box(0.03, 0.04, 0.0015, K.paper, sd * 0.0143, 0, 0.004, { r: [0, -sd * 0.3, 0] }),
      box(0.02, 0.005, 0.001, '#3d2b35', sd * 0.0143, 0.012, 0.0052, { r: [0, -sd * 0.3, 0], noCast: true }),
      box(0.02, 0.012, 0.001, '#9aa3b5', sd * 0.0143, -0.004, 0.0052, { r: [0, -sd * 0.3, 0], noCast: true }),
    ]));
    paper.rotation.order = 'YXZ';
    g.add(paper);
    g.add(box(0.024, 0.03, 0.014, '#d9a760', 0.05, BENCH + 0.015, 0.002, { r: [0, 0.3, 0] }));
    g.add(cyl(0.004, 0.004, 0.05, 5, '#e0aa5e', 0.052, BENCH + 0.04, 0.002, { r: [0.1, 0, -0.25], noCast: true }));
    g.add(...pigeonParts(0.074, -0.0305, -0.6, { y: 0.0865 }));
    tick = (t) => {
      const c = ((t % 9) + 9) % 9;
      const low = smooth((c - 6) / 0.5) - smooth((c - 8.2) / 0.5);
      paper.position.set(X, BENCH + 0.07 - low * 0.028, 0.052);
      paper.rotation.x = -0.25 - low * 0.6 + Math.sin(t * 5) * 0.012;
    };
  } else if (kind === 1) {
    sitter(g, 0.004, BENCH, 0, 0, { body: coat, head: skin, legs: trousers, hat: 'hair', hatColor: '#f1ece2' });
    g.add(box(0.018, 0.02, 0.014, '#d9a760', 0.004, BENCH + 0.0305, 0.034));
    const birds = [[-0.04, 0.105, 0.6], [0.034, 0.12, -0.5]].map(([x, z, a], i) => {
      const [b, d] = FEATHERS[(s + i) % 3];
      const pair = [fuse(`pgUp|${b}`, () => plainPigeon(0, 0, 0, b, d)), fuse(`pgDown|${b}`, () => plainPigeon(0, 0, 0, b, d, true))];
      for (const f of pair) {
        f.position.set(x, 0, z);
        f.rotation.y = a + Math.PI;
        g.add(f);
      }
      return pair;
    });
    g.add(...pigeonParts(0.082, 0.09, -2.2, { body: '#f4f1ea', head: '#cfc8bb' }));
    for (const [x, z] of [[-0.012, 0.085], [0.01, 0.094], [0.024, 0.08], [-0.03, 0.074]]) g.add(box(0.004, 0.003, 0.004, '#f3dca4', x, 0.0015, z, { r: [0, x * 70, 0], noCast: true }));
    const crumb = ghost(live(box(0.004, 0.004, 0.004, '#f3dca4', 0, 0, 0, FLAT)));
    g.add(crumb);
    tick = (t) => {
      birds.forEach(([a, b], i) => {
        const c = (((t + i * 1.7) % 3.4) + 3.4) % 3.4;
        const dip = c < 2.2 && c % 0.55 < 0.22;
        a.visible = !dip;
        b.visible = dip;
      });
      const u = (((t / 2.6) % 1) + 1) % 1;
      const k = clamp01(u / 0.3);
      crumb.visible = u < 0.3;
      crumb.position.set(0.004 + k * 0.004, BENCH + 0.045 + Math.sin(k * Math.PI) * 0.03 - k * (BENCH + 0.043), 0.04 + k * 0.05);
    };
  } else if (kind === 2) {
    sitter(g, -0.036, BENCH, 0, 0, { body: pick(Q, [NAVY, '#6b5560', '#855f47']), head: skin, legs: trousers, hat: 'cap', hatColor: pick(Q, [K.night, '#855f47']) });
    g.add(rod([-0.072, 0, 0.066], [-0.066, 0.078, 0.05], 0.003, K.woodDark), ball(0.005, K.woodDark, -0.066, 0.08, 0.05, FLAT, 5, 3));
    const her = sitter(g, 0.036, BENCH, 0, 0, { body: pick(Q, [K.pink, '#7a5cc9', K.teal, K.red]), head: skin, hat: 'hair', hatColor: '#f1ece2', key: 'benchHer' });
    g.add(box(0.022, 0.018, 0.012, pick(Q, [K.red, K.yellow, K.night]), 0.072, BENCH + 0.009, 0.006));
    const heart = ghost(fuse('benchHeart', () => [P(heartGeo(), K.pink, 0, 0, 0, { s: 0.024, noCast: true })]));
    g.add(heart);
    tick = (t) => {
      her.rotation.z = 0.105 * (0.5 + 0.5 * Math.sin(t * 0.5));
      const u = (((t / 7) % 1) + 1) % 1;
      const k = clamp01(u / 0.4);
      heart.visible = u < 0.4;
      heart.position.set(Math.sin(k * 9) * 0.006, 0.19 + k * 0.07, 0);
      heart.scale.setScalar(Math.max(0.001, smooth(k / 0.25) - smooth((k - 0.7) / 0.3)));
    };
  } else {
    const Z = 0.003;
    g.add(box(0.03, 0.01, 0.036, pick(Q, [K.red, NAVY, K.teal]), -0.07, BENCH + 0.005, Z));
    g.add(P(G.sph(0.03, 7, 5), skin, -0.07, BENCH + 0.04, Z));
    g.add(box(0.069, 0.02, 0.034, trousers, 0.0455, BENCH + 0.0105, Z));
    const chest = live(P(G.cyl(0.019, 0.026, 0.05, 6), coat, -0.014, BENCH + 0.026, Z, { r: [0, 0, RIGHT] }));
    const hat = fuse('benchHat', () => boater('#f3dfa0', K.red, 0, 0, 0, 0.9));
    hat.rotation.z = -0.22;
    g.add(chest, hat);
    g.add(box(0.012, 0.008, 0.022, K.night, 0.03, 0.004, 0.05, { r: [0, 0.3, 0] }), box(0.012, 0.008, 0.022, K.night, 0.052, 0.004, 0.058, { r: [0, -0.5, 0] }));
    tick = (t) => {
      const b = 0.5 + 0.5 * Math.sin(t * 1.5);
      const k = 1 + 0.07 * b;
      chest.scale.set(k, 1, k);
      chest.position.y = BENCH + 0.026 * k;
      hat.position.set(-0.066, BENCH + 0.077 + b * 0.003, Z);
    };
  }
  g.userData.tick = (env, ph = 0) => tick(env.t + ph);
  g.userData.tick({ t: 0, since: -1 }, 0);
  return g;
}
